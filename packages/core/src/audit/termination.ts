import { dist2D } from '../geometry/geom.js';
import { solveTargetWidthForLayer } from '../physics/stackup.js';
import type {
  DdrRuleProfile,
  LayerPhysicsModel,
  NetTopologyAnalysis,
  PcbSnapshot,
  TerminationFinding,
} from '../types.js';

function parseResistanceOhm(raw?: string): number | undefined {
  if (!raw) return undefined;
  const s = raw.trim().toUpperCase().replace(/Ω|OHM|OHMS/g, '');
  // Matches formats like 39R, 49.9R, 49R9, 100, 1K, 4.7K
  const rMid = s.match(/^(\d+)R(\d+)$/);
  if (rMid) return parseFloat(`${rMid[1]}.${rMid[2]}`);

  const kMatch = s.match(/^(\d+(?:\.\d+)?)K$/);
  if (kMatch) return parseFloat(kMatch[1]) * 1000;

  const plain = s.match(/^(\d+(?:\.\d+)?)R?$/);
  if (plain) return parseFloat(plain[1]);

  return undefined;
}

/**
 * Audit termination (VTT presence, placement distance, value), characteristic impedance,
 * Fly-by tap stubs, and via stub resonance across all DDR nets.
 */
export function auditDdrTerminationAndSI(
  snapshot: PcbSnapshot,
  netAnalyses: NetTopologyAnalysis[],
  profile: DdrRuleProfile,
  layerPhysics?: Map<number, LayerPhysicsModel>,
): TerminationFinding[] {
  const findings: TerminationFinding[] = [];
  let idx = 1;

  const compByDesignator = new Map(snapshot.components.map((c) => [c.designator, c]));

  for (const na of netAnalyses) {
    const cls = na.classification;
    if (cls.groupKind === 'VREF' || cls.groupKind === 'OTHER') continue;

    const netPads = snapshot.pads.filter((p) => p.net === cls.net);
    const firstLoc = netPads[0] ? { x: netPads[0].x, y: netPads[0].y } : undefined;

    // 1. Fly-by VTT termination check for ADDR/CMD/CTRL/CLK
    const needsVtt =
      profile.requireVttTerminationForFlyBy &&
      na.topology === 'fly-by' &&
      (cls.groupKind === 'ADDR' || cls.groupKind === 'CMD' || cls.groupKind === 'CTRL' || cls.groupKind === 'CLK');

    if (needsVtt) {
      if (na.terminationDesignators.length === 0) {
        findings.push({
          id: `TERM-${idx++}`,
          net: cls.net,
          issue: 'missing-vtt',
          measuredValue: 0,
          expectedRange: `${profile.vttResistorRangeOhm[0]}-${profile.vttResistorRangeOhm[1]}`,
          unit: 'Ω',
          location: firstLoc,
          severity: 'fail',
          recommendation: `Fly-by 网络 ${cls.net} 末端缺少 VTT 端接电阻（推荐 ${profile.vttResistorRangeOhm[0]}–${profile.vttResistorRangeOhm[1]} Ω 上拉至 VTT），将导致末端强反射与眼图闭合。`,
        });
      } else {
        // Check value & distance from last DRAM pad
        const termDes = na.terminationDesignators[0];
        const termComp = compByDesignator.get(termDes);
        const termVal = parseResistanceOhm(termComp?.value ?? termComp?.name);

        if (termVal !== undefined) {
          const [lo, hi] = profile.vttResistorRangeOhm;
          if (termVal < lo || termVal > hi) {
            findings.push({
              id: `TERM-${idx++}`,
              net: cls.net,
              issue: 'vtt-value-mismatch',
              measuredValue: termVal,
              expectedRange: `${lo}-${hi}`,
              unit: 'Ω',
              location: termComp ? { x: termComp.x, y: termComp.y } : firstLoc,
              severity: 'warn',
              recommendation: `端接电阻 ${termDes}（${cls.net}）阻值为 ${termVal} Ω，偏离推荐范围 ${lo}–${hi} Ω，建议调整以匹配走线特征阻抗。`,
            });
          }
        }

        // Distance from last DRAM in pin-pair order to VTT pad
        const lastDramDes =
          na.pinPairRoutes.length > 0
            ? na.pinPairRoutes[na.pinPairRoutes.length - 1].toDesignator
            : na.dramDesignators[na.dramDesignators.length - 1];
        const lastDramPad = netPads.find((p) => p.componentDesignator === lastDramDes);
        const termPad = netPads.find((p) => p.componentDesignator === termDes);

        if (lastDramPad && termPad) {
          const d = dist2D(lastDramPad, termPad);
          if (d > profile.maxVttDistanceFromLastDramMil) {
            findings.push({
              id: `TERM-${idx++}`,
              net: cls.net,
              issue: 'vtt-too-far',
              measuredValue: Number(d.toFixed(1)),
              expectedRange: `<= ${profile.maxVttDistanceFromLastDramMil}`,
              unit: 'mil',
              location: { x: termPad.x, y: termPad.y },
              severity: 'warn',
              recommendation: `端接电阻 ${termDes} 距末颗颗粒 ${lastDramDes} 焊盘 ${d.toFixed(0)} mil（超过上限 ${profile.maxVttDistanceFromLastDramMil} mil），建议靠近末颗颗粒摆放以缩短末端 Stub。`,
            });
          }
        }
      }
    }

    // 2. Single-ended characteristic impedance audit (with exact solved target width from board stackup!)
    const targetZ0 = profile.singleEndedImpedanceOhm;
    const tolOhm = (targetZ0 * profile.impedanceTolerancePct) / 100;
    const zErr = Math.abs(na.estimatedZ0Ohm - targetZ0);
    if (na.totalRoutedLengthMil > 50 && zErr > tolOhm) {
      const layerModel = layerPhysics?.get(na.dominantLayer);
      const solved = layerModel ? solveTargetWidthForLayer(layerModel, targetZ0) : undefined;
      const widthHint = solved
        ? `按当前板叠层建议将 L${na.dominantLayer} 线宽从 ${na.dominantWidthMil.toFixed(1)} mil 调整为 ${solved.widthMil} mil (${solved.widthMm} mm，实算 ${solved.actualZ0Ohm} Ω)。`
        : `建议依据当前叠层微调线宽。`;
      findings.push({
        id: `IMP-${idx++}`,
        net: cls.net,
        issue: 'impedance-mismatch',
        measuredValue: na.estimatedZ0Ohm,
        expectedRange: `${(targetZ0 - tolOhm).toFixed(1)}-${(targetZ0 + tolOhm).toFixed(1)}`,
        unit: 'Ω',
        location: firstLoc,
        severity: zErr > tolOhm * 1.6 ? 'fail' : 'warn',
        recommendation: `网络 ${cls.net} 在层 L${na.dominantLayer} 线宽 ${na.dominantWidthMil.toFixed(1)} mil 估算特征阻抗为 ${na.estimatedZ0Ohm} Ω（目标 ${targetZ0} ±${profile.impedanceTolerancePct}% Ω），${widthHint}`,
      });
    }

    // 3. Fly-by tap stub length audit
    if (na.topology === 'fly-by' && na.maxTapStubMil > profile.maxFlyByTapStubMil) {
      findings.push({
        id: `STUB-${idx++}`,
        net: cls.net,
        issue: 'stub-too-long',
        measuredValue: na.maxTapStubMil,
        expectedRange: `<= ${profile.maxFlyByTapStubMil}`,
        unit: 'mil',
        location: firstLoc,
        severity: 'warn',
        recommendation: `Fly-by 分支抽头长度 ${na.maxTapStubMil.toFixed(1)} mil 超过上限 ${profile.maxFlyByTapStubMil} mil，建议缩短分支以降低反射振铃。`,
      });
    }

    // 4. Via stub resonance audit
    if (na.viaCount > 0 && na.minViaStubResonanceGhz < profile.minViaStubResonanceGhz) {
      findings.push({
        id: `VSTUB-${idx++}`,
        net: cls.net,
        issue: 'via-stub-resonance',
        measuredValue: na.minViaStubResonanceGhz,
        expectedRange: `>= ${profile.minViaStubResonanceGhz}`,
        unit: 'GHz',
        location: firstLoc,
        severity: 'warn',
        recommendation: `网络 ${cls.net} 过孔残桩约 ${na.maxViaStubMil.toFixed(1)} mil（谐振点 ${na.minViaStubResonanceGhz} GHz < 目标 ${profile.minViaStubResonanceGhz} GHz），建议优先走下层内电层减少残桩或评估背钻/盲孔。`,
      });
    }
  }

  return findings;
}
