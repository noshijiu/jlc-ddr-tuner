import { getDdrRuleProfile } from '../rules/presets.js';
import { extractDdrTopologies } from '../topology/extractor.js';
import type {
  AuditFinding,
  DdrAuditReport,
  DdrRuleProfile,
  DdrStandard,
  PcbSnapshot,
} from '../types.js';
import { auditDdrCrosstalk } from './crosstalk.js';
import { auditReferencePlanes } from './referencePlane.js';
import { auditDdrTerminationAndSI } from './termination.js';
import { auditDdrTiming } from './timing.js';

export interface AuditOptions {
  standard?: DdrStandard;
  profileOverrides?: Partial<DdrRuleProfile>;
}

/**
 * Run full multi-dimensional DDR routing & signal-integrity audit on a PCB snapshot.
 */
export function auditDdrPcb(
  snapshot: PcbSnapshot,
  options: AuditOptions = {},
): DdrAuditReport {
  const standard: DdrStandard = options.standard ?? 'DDR3-1600';
  const profile = getDdrRuleProfile(standard, options.profileOverrides);

  const { layerPhysics, netClasses, netAnalyses, detectedTopology } =
    extractDdrTopologies(snapshot);

  const { diffPairAudits, byteLaneAudits, addrCmdAudit, flyByAudits } = auditDdrTiming(
    snapshot,
    netAnalyses,
    layerPhysics,
    profile,
  );

  const crosstalkViolations = auditDdrCrosstalk(snapshot, netClasses, layerPhysics, profile);
  const referencePlaneViolations = auditReferencePlanes(snapshot, netClasses, layerPhysics);
  const terminationFindings = auditDdrTerminationAndSI(snapshot, netAnalyses, profile, layerPhysics);

  // Consolidate structured actionable findings
  const findings: AuditFinding[] = [];
  let fid = 1;

  for (const dp of diffPairAudits) {
    if (dp.status !== 'pass') {
      findings.push({
        id: `F-${fid++}`,
        category: 'diff-skew',
        severity: dp.status,
        net: dp.positiveNet,
        title: `差分对 ${dp.pairName} 组内偏斜超限 (${dp.intraPairSkewPs} ps)`,
        detail: `${dp.positiveNet}=${dp.positiveDelayPs} ps, ${dp.negativeNet}=${dp.negativeDelayPs} ps, 偏斜 ${dp.intraPairSkewPs} ps > 限值 ${dp.maxAllowedSkewPs} ps`,
        recommendation: `对较短端 ${dp.positiveDelayPs < dp.negativeDelayPs ? dp.positiveNet : dp.negativeNet} 实施组内相位补偿绕线（需补 ${dp.intraPairSkewPs.toFixed(1)} ps）。`,
      });
    }
  }

  for (const bl of byteLaneAudits) {
    for (const m of bl.memberNets) {
      if (m.status !== 'pass') {
        findings.push({
          id: `F-${fid++}`,
          category: 'timing',
          severity: m.status,
          net: m.net,
          title: `Byte Lane ${bl.byteLane} 组内等长超限: ${m.net} (${m.deltaToDqsPs >= 0 ? '+' : ''}${m.deltaToDqsPs} ps)`,
          detail: `飞行时间 ${m.flightTimePs} ps vs DQS 参考 ${bl.dqsRefDelayPs} ps，裕量 ${m.marginPs} ps（限值 ±${bl.maxAllowedSkewPs} ps）`,
          recommendation:
            m.deltaToDqsPs < 0
              ? `对 ${m.net} 增加约 ${Math.abs(m.deltaToDqsPs).toFixed(1)} ps 蛇形绕线以对齐 DQS${bl.byteLane}。`
              : `${m.net} 偏长 ${m.deltaToDqsPs.toFixed(1)} ps，建议拉长 DQS${bl.byteLane} 及同组其余较短数据线，或缩短 ${m.net} 路径。`,
        });
      }
    }
  }

  if (addrCmdAudit) {
    for (const m of addrCmdAudit.members) {
      if (m.status !== 'pass') {
        findings.push({
          id: `F-${fid++}`,
          category: 'timing',
          severity: m.status,
          net: m.net,
          title: `ADDR/CMD 等长超限: ${m.net} (${m.deltaToClkPs >= 0 ? '+' : ''}${m.deltaToClkPs} ps)`,
          detail: `飞行时间 ${m.flightTimePs} ps vs CLK 参考 ${addrCmdAudit.clkFlightTimePs} ps，裕量 ${m.marginPs} ps（限值 ±${addrCmdAudit.maxAllowedSkewPs} ps）`,
          recommendation:
            m.deltaToClkPs < 0
              ? `对 ${m.net} 补充约 ${Math.abs(m.deltaToClkPs).toFixed(1)} ps 蛇形绕线对齐时钟。`
              : `${m.net} 较 CLK 偏长 ${m.deltaToClkPs.toFixed(1)} ps，建议适当增加 CLK 延时或缩短 ${m.net}。`,
        });
      }
    }
  }

  for (const fb of flyByAudits) {
    if (fb.status !== 'pass') {
      findings.push({
        id: `F-${fid++}`,
        category: 'fly-by',
        severity: fb.status,
        title: `Fly-by Write-Leveling 窗口异常 (${fb.dramDesignator} / Lane ${fb.byteLane})`,
        detail: `t_CLK(${fb.clkDelayPs} ps) - t_DQS(${fb.dqsDelayPs} ps) = ${fb.clkMinusDqsPs} ps，允许窗口 [${fb.allowedWindowPs[0]}, ${fb.allowedWindowPs[1]}] ps`,
        recommendation: `调整 CLK 或 Byte Lane ${fb.byteLane} 整体延时，使 t_CLK - t_DQS 落入 Write-Leveling 可补偿窗口。`,
      });
    }
  }

  for (const na of netAnalyses) {
    if (na.topology === 't-branch' && na.tBranchArmSkewPs > profile.maxTBranchArmSkewPs) {
      findings.push({
        id: `F-${fid++}`,
        category: 't-branch',
        severity: 'fail',
        net: na.classification.net,
        title: `T 型拓扑分支不对称: ${na.classification.net} (${na.tBranchArmSkewPs} ps)`,
        detail: `T 型分叉点至各颗粒臂长延时差 ${na.tBranchArmSkewPs} ps > 限值 ${profile.maxTBranchArmSkewPs} ps`,
        recommendation: `在 T 型较短分支臂上补偿约 ${na.tBranchArmSkewPs.toFixed(1)} ps 蛇形绕线，使左右两臂对称。`,
      });
    }
  }

  for (const x of crosstalkViolations) {
    findings.push({
      id: `F-${fid++}`,
      category: 'crosstalk',
      severity: x.severity,
      net: x.netA,
      layer: x.layer,
      location: x.location,
      title: `3W/4W 串扰风险: ${x.netA} ↔ ${x.netB} (间距 ${x.spacingRatioW}W, 耦合 ~${x.estimatedCouplingPct}%)`,
      detail: `层 ${x.layer} 边沿间距 ${x.edgeToEdgeSpacingMil} mil < 要求 ${x.requiredSpacingMil} mil，平行耦合长度 ${x.parallelLengthMil} mil`,
      recommendation: x.recommendation,
    });
  }

  for (const sp of referencePlaneViolations) {
    findings.push({
      id: `F-${fid++}`,
      category: 'reference-plane',
      severity: sp.severity,
      net: sp.net,
      layer: sp.signalLayer,
      location: sp.crossingPoint,
      title: `参考平面跨分割/回流中断: ${sp.net} (层 ${sp.signalLayer} → 参考层 ${sp.referenceLayer})`,
      detail: `在 (${sp.crossingPoint.x}, ${sp.crossingPoint.y}) mil 处约 ${sp.uncoveredLengthMil} mil 走线下方缺少连续参考铜皮 (${sp.reason})`,
      recommendation: sp.recommendation,
    });
  }

  for (const tf of terminationFindings) {
    findings.push({
      id: `F-${fid++}`,
      category: tf.issue === 'impedance-mismatch' ? 'impedance' : 'termination',
      severity: tf.severity,
      net: tf.net,
      location: tf.location,
      title: `${tf.issue === 'missing-vtt' ? '缺少 VTT 端接' : tf.issue === 'impedance-mismatch' ? '特征阻抗偏离' : '端接/残桩异常'}: ${tf.net}`,
      detail: `实测 ${tf.measuredValue} ${tf.unit}，目标范围 ${tf.expectedRange} ${tf.unit}`,
      recommendation: tf.recommendation,
    });
  }

  const nativeDrcViolations = snapshot.existingDrcViolations ?? [];
  for (const drc of nativeDrcViolations) {
    findings.push({
      id: `F-${fid++}`,
      category: 'drc',
      severity: drc.severity === 'error' ? 'fail' : 'warn',
      net: drc.net,
      layer: drc.layer,
      location: drc.x !== undefined && drc.y !== undefined ? { x: drc.x, y: drc.y } : undefined,
      title: `原生 DRC 违规: ${drc.ruleName}`,
      detail: drc.message,
      recommendation: `修复该原生 DRC 违规以确保可制造性与电气安全。`,
    });
  }

  // Summary metrics
  const allTimingMargins: number[] = [];
  let timingFailCount = 0;
  let timingWarnCount = 0;

  for (const dp of diffPairAudits) {
    allTimingMargins.push(dp.marginPs);
    if (dp.status === 'fail') timingFailCount++;
    else if (dp.status === 'warn') timingWarnCount++;
  }
  for (const bl of byteLaneAudits) {
    for (const m of bl.memberNets) {
      allTimingMargins.push(m.marginPs);
      if (m.status === 'fail') timingFailCount++;
      else if (m.status === 'warn') timingWarnCount++;
    }
  }
  if (addrCmdAudit) {
    for (const m of addrCmdAudit.members) {
      allTimingMargins.push(m.marginPs);
      if (m.status === 'fail') timingFailCount++;
      else if (m.status === 'warn') timingWarnCount++;
    }
  }
  for (const fb of flyByAudits) {
    allTimingMargins.push(fb.marginPs);
    if (fb.status === 'fail') timingFailCount++;
    else if (fb.status === 'warn') timingWarnCount++;
  }
  for (const na of netAnalyses) {
    if (na.topology === 't-branch' && na.tBranchArmSkewPs > profile.maxTBranchArmSkewPs) {
      timingFailCount++;
      allTimingMargins.push(Number((profile.maxTBranchArmSkewPs - na.tBranchArmSkewPs).toFixed(2)));
    }
  }

  const worstIntraByteSkewPs =
    byteLaneAudits.length > 0
      ? Math.max(...byteLaneAudits.map((b) => b.maxAbsSkewPs))
      : 0;
  const worstDiffSkewPs =
    diffPairAudits.length > 0
      ? Math.max(...diffPairAudits.map((d) => d.intraPairSkewPs))
      : 0;
  const worstAddrCmdSkewPs = addrCmdAudit?.maxAbsSkewPs ?? 0;
  const minTimingMarginPs =
    allTimingMargins.length > 0 ? Number(Math.min(...allTimingMargins).toFixed(2)) : 0;

  // Weighted engineering health score (0..100)
  let penalty = 0;
  penalty += timingFailCount * 6.5 + timingWarnCount * 1.5;
  penalty +=
    crosstalkViolations.filter((c) => c.severity === 'fail').length * 5 +
    crosstalkViolations.filter((c) => c.severity === 'warn').length * 2;
  penalty +=
    referencePlaneViolations.filter((r) => r.severity === 'fail').length * 8 +
    referencePlaneViolations.filter((r) => r.severity === 'warn').length * 3;
  penalty +=
    terminationFindings.filter((t) => t.severity === 'fail').length * 6 +
    terminationFindings.filter((t) => t.severity === 'warn').length * 2;
  penalty += nativeDrcViolations.filter((d) => d.severity === 'error').length * 10;

  const score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  const hasFail = findings.some((f) => f.severity === 'fail');
  const hasWarn = findings.some((f) => f.severity === 'warn');
  const status: DdrAuditReport['status'] = hasFail ? 'fail' : hasWarn ? 'warn' : 'pass';

  return {
    projectName: snapshot.projectName,
    standard,
    auditedAt: new Date().toISOString(),
    detectedTopology,
    score,
    status,
    summary: {
      totalDdrNets: netAnalyses.length,
      byteLaneCount: byteLaneAudits.length,
      diffPairCount: diffPairAudits.length,
      timingFailCount,
      timingWarnCount,
      crosstalkViolationCount: crosstalkViolations.length,
      referencePlaneViolationCount: referencePlaneViolations.length,
      terminationFindingCount: terminationFindings.length,
      nativeDrcViolationCount: nativeDrcViolations.length,
      worstIntraByteSkewPs: Number(worstIntraByteSkewPs.toFixed(2)),
      worstDiffSkewPs: Number(worstDiffSkewPs.toFixed(2)),
      worstAddrCmdSkewPs: Number(worstAddrCmdSkewPs.toFixed(2)),
      minTimingMarginPs,
    },
    layerPhysics: [...layerPhysics.values()],
    netAnalyses,
    diffPairAudits,
    byteLaneAudits,
    addrCmdAudit,
    flyByAudits,
    crosstalkViolations,
    referencePlaneViolations,
    terminationFindings,
    findings,
  };
}
