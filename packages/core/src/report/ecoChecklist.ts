import type { DdrAuditReport, DdrTuningPlan, Point2D } from '../types.js';

export type EcoPriority = 'P0' | 'P1' | 'P2';

export interface EcoActionItem {
  id: string;
  priority: EcoPriority;
  category: 'reference-plane' | 'termination' | 'drc' | 'timing' | 'crosstalk' | 'impedance';
  net?: string;
  layer?: number;
  location?: Point2D;
  deltaPs?: number;
  deltaMil?: number;
  title: string;
  action: string;
  autoFixable: boolean;
}

export interface EcoChecklist {
  projectName: string;
  standard: string;
  score: number;
  generatedAt: string;
  summary: {
    p0BlockingCount: number;
    p1TimingCount: number;
    p2OptimizationCount: number;
    autoFixableCount: number;
    manualRequiredCount: number;
  };
  items: EcoActionItem[];
}

export function generateEcoChecklist(
  audit: DdrAuditReport,
  plan?: DdrTuningPlan,
): EcoChecklist {
  const items: EcoActionItem[] = [];
  let seq = 1;
  const nextId = (p: EcoPriority) => `ECO-${p}-${String(seq++).padStart(2, '0')}`;

  const psPerMilByLayer = new Map(audit.layerPhysics.map((m) => [m.layerId, m.propagationDelayPsPerMil]));
  const analysisByNet = new Map(audit.netAnalyses.map((n) => [n.classification.net, n]));
  const planActionByNet = new Map((plan?.actions ?? []).map((a) => [a.net, a]));

  // 1. P0: Reference plane split crossings (blocking SI return path)
  for (const v of audit.referencePlaneViolations) {
    items.push({
      id: nextId('P0'),
      priority: 'P0',
      category: 'reference-plane',
      net: v.net,
      layer: v.signalLayer,
      location: v.crossingPoint,
      title: `[跨分割] ${v.net} 在 L${v.signalLayer} 跨越参考层 L${v.referenceLayer} 空洞 (${v.uncoveredLengthMil.toFixed(0)} mil)`,
      action: `定位至 (${v.crossingPoint.x.toFixed(0)}, ${v.crossingPoint.y.toFixed(0)}) mil：补齐 L${v.referenceLayer} 参考铜皮，或将 ${v.net} 绕避分割槽 / 移至具备完整 GND 平面的层。`,
      autoFixable: false,
    });
  }

  // 2. P0: Missing VTT / severe termination issues
  for (const tf of audit.terminationFindings) {
    if (tf.issue === 'impedance-mismatch') continue;
    const isP0 = tf.severity === 'fail';
    items.push({
      id: nextId(isP0 ? 'P0' : 'P2'),
      priority: isP0 ? 'P0' : 'P2',
      category: 'termination',
      net: tf.net,
      location: tf.location,
      title: `[端接/过孔] ${tf.net}: ${tf.issue} (${tf.measuredValue} ${tf.unit}, 要求 ${tf.expectedRange})`,
      action: tf.recommendation,
      autoFixable: false,
    });
  }

  // 3. P0: Native DRC errors
  if (audit.summary.nativeDrcViolationCount > 0) {
    items.push({
      id: nextId('P0'),
      priority: 'P0',
      category: 'drc',
      title: `[原生 DRC] 存在 ${audit.summary.nativeDrcViolationCount} 项嘉立创EDA原生 DRC 违规`,
      action: '先运行「校准多层 DRC 规则」（排除 2 层板默认规则误报），若仍有真实短路/间距违规，请在嘉立创EDA DRC 面板逐项清零后再打板。',
      autoFixable: false,
    });
  }

  // 4. P1: Differential pair & Byte-lane & ADDR/CMD skew
  for (const dp of audit.diffPairAudits) {
    if (dp.status === 'pass') continue;
    const shorterNet = dp.positiveDelayPs < dp.negativeDelayPs ? dp.positiveNet : dp.negativeNet;
    const na = analysisByNet.get(shorterNet);
    const psPerMil = (na ? psPerMilByLayer.get(na.dominantLayer) : undefined) ?? 0.165;
    const deltaPs = Number(dp.intraPairSkewPs.toFixed(2));
    const deltaMil = Number((deltaPs / psPerMil).toFixed(1));
    const planned = planActionByNet.get(shorterNet);
    const autoFixable = Boolean(planned && planned.status === 'planned');

    items.push({
      id: nextId('P1'),
      priority: 'P1',
      category: 'timing',
      net: shorterNet,
      layer: na?.dominantLayer,
      deltaPs,
      deltaMil,
      title: `[差分对内偏斜] ${dp.pairName}: 当前 ${deltaPs} ps（上限 ${dp.maxAllowedSkewPs} ps）`,
      action: autoFixable
        ? `可一键自动写回：对较短线 ${shorterNet} 自动插入 45° 倒角蛇形补偿 +${deltaMil} mil (+${deltaPs} ps)。`
        : `在 ${shorterNet}（L${na?.dominantLayer ?? 1}）靠近不对称拐角处手工补绕 +${deltaMil} mil (+${deltaPs} ps)，将对内偏斜压至 ≤ ${dp.maxAllowedSkewPs} ps。`,
      autoFixable,
    });
  }

  for (const lane of audit.byteLaneAudits) {
    for (const m of lane.memberNets) {
      if (m.status === 'pass') continue;
      const na = analysisByNet.get(m.net);
      const psPerMil = (na ? psPerMilByLayer.get(na.dominantLayer) : undefined) ?? 0.165;
      const deltaPs = Number((-m.deltaToDqsPs).toFixed(2));
      const deltaMil = Number((Math.abs(deltaPs) / psPerMil).toFixed(1));
      const planned = planActionByNet.get(m.net);
      const autoFixable = Boolean(planned && planned.status === 'planned');

      items.push({
        id: nextId('P1'),
        priority: 'P1',
        category: 'timing',
        net: m.net,
        layer: na?.dominantLayer,
        deltaPs,
        deltaMil: deltaPs >= 0 ? deltaMil : -deltaMil,
        title: `[Byte${lane.byteLane} 偏斜] ${m.net} 相对 DQS 偏差 ${m.deltaToDqsPs > 0 ? '+' : ''}${m.deltaToDqsPs} ps（限 ±${lane.maxAllowedSkewPs} ps）`,
        action:
          deltaPs > 0
            ? autoFixable
              ? `可一键自动写回：在 ${m.net} 上自动补绕 +${deltaMil} mil (+${deltaPs} ps)。`
              : `在 ${m.net}（L${na?.dominantLayer ?? 1}）腾出 ≥ 3W 通道后补绕 +${deltaMil} mil (+${deltaPs} ps)。`
            : `${m.net} 比 DQS 长 ${Math.abs(deltaPs)} ps：可缩短 ${m.net} 约 ${deltaMil} mil，或将同组 DQS 差分对同步拉长。`,
        autoFixable,
      });
    }
  }

  if (audit.addrCmdAudit) {
    for (const m of audit.addrCmdAudit.members) {
      if (m.status === 'pass') continue;
      const na = analysisByNet.get(m.net);
      const psPerMil = (na ? psPerMilByLayer.get(na.dominantLayer) : undefined) ?? 0.165;
      const deltaPs = Number((-m.deltaToClkPs).toFixed(2));
      const deltaMil = Number((Math.abs(deltaPs) / psPerMil).toFixed(1));
      const planned = planActionByNet.get(m.net);
      const autoFixable = Boolean(planned && planned.status === 'planned');

      items.push({
        id: nextId('P1'),
        priority: 'P1',
        category: 'timing',
        net: m.net,
        layer: na?.dominantLayer,
        deltaPs,
        deltaMil: deltaPs >= 0 ? deltaMil : -deltaMil,
        title: `[ADDR/CMD 偏斜] ${m.net} 相对 CLK 偏差 ${m.deltaToClkPs > 0 ? '+' : ''}${m.deltaToClkPs} ps（限 ±${audit.addrCmdAudit.maxAllowedSkewPs} ps）`,
        action:
          deltaPs > 0
            ? autoFixable
              ? `可一键自动写回：在 ${m.net} 上自动补绕 +${deltaMil} mil (+${deltaPs} ps)。`
              : `在 ${m.net}（L${na?.dominantLayer ?? 1}）补绕 +${deltaMil} mil (+${deltaPs} ps)。`
            : `${m.net} 比 CLK 长 ${Math.abs(deltaPs)} ps：可缩短 ${m.net} 约 ${deltaMil} mil，或将 CLK 差分对同步拉长。`,
        autoFixable,
      });
    }
  }

  // 5. P2: 3W/4W Crosstalk hotspots & Impedance mismatches (capped to top 15 so list stays actionable)
  for (const x of audit.crosstalkViolations.slice(0, 12)) {
    items.push({
      id: nextId('P2'),
      priority: 'P2',
      category: 'crosstalk',
      net: x.netA,
      layer: x.layer,
      location: x.location,
      title: `[3W 串扰] ${x.netA} ↔ ${x.netB} (L${x.layer}) 间距仅 ${x.edgeToEdgeSpacingMil.toFixed(1)} mil (${x.spacingRatioW.toFixed(1)}W)，并行 ${x.parallelLengthMil.toFixed(0)} mil`,
      action: `定位至 (${x.location.x.toFixed(0)}, ${x.location.y.toFixed(0)}) mil：将两条线拉开至 ≥ ${x.requiredSpacingMil.toFixed(1)} mil，或缩短并行段。`,
      autoFixable: false,
    });
  }

  for (const tf of audit.terminationFindings.filter((f) => f.issue === 'impedance-mismatch').slice(0, 8)) {
    items.push({
      id: nextId('P2'),
      priority: 'P2',
      category: 'impedance',
      net: tf.net,
      title: `[阻抗偏差] ${tf.net} 估算阻抗 ${tf.measuredValue} Ω（目标 ${tf.expectedRange} Ω）`,
      action: tf.recommendation,
      autoFixable: false,
    });
  }

  const p0BlockingCount = items.filter((i) => i.priority === 'P0').length;
  const p1TimingCount = items.filter((i) => i.priority === 'P1').length;
  const p2OptimizationCount = items.filter((i) => i.priority === 'P2').length;
  const autoFixableCount = items.filter((i) => i.autoFixable).length;

  return {
    projectName: audit.projectName,
    standard: audit.standard,
    score: audit.score,
    generatedAt: new Date().toISOString(),
    summary: {
      p0BlockingCount,
      p1TimingCount,
      p2OptimizationCount,
      autoFixableCount,
      manualRequiredCount: items.length - autoFixableCount,
    },
    items,
  };
}

export function formatEcoChecklistMarkdown(eco: EcoChecklist): string {
  const lines: string[] = [
    `# DDR 布线工程整改清单 (ECO) — ${eco.projectName}`,
    '',
    `- **目标协议**: \`${eco.standard}\` | **当前评分**: \`${eco.score}/100\``,
    `- **问题分布**: P0 阻断 \`${eco.summary.p0BlockingCount}\` 项 · P1 时序 \`${eco.summary.p1TimingCount}\` 项 · P2 优化 \`${eco.summary.p2OptimizationCount}\` 项（其中 \`${eco.summary.autoFixableCount}\` 项可一键自动写回）`,
    '',
  ];
  if (eco.items.length === 0) {
    lines.push('✅ 当前无待整改项，所有 DDR 时序、串扰、跨分割与端接均已达标！');
    return lines.join('\n');
  }
  lines.push('| 编号 | 级别 | 网络 | 层 | 坐标 (mil) | 补偿量 | 整改措施 | 自动写回 |');
  lines.push('| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |');
  for (const it of eco.items) {
    const loc = it.location ? `(${it.location.x.toFixed(0)}, ${it.location.y.toFixed(0)})` : '-';
    const delta =
      it.deltaMil !== undefined && it.deltaPs !== undefined
        ? `${it.deltaMil >= 0 ? '+' : ''}${it.deltaMil} mil (${it.deltaPs >= 0 ? '+' : ''}${it.deltaPs} ps)`
        : '-';
    lines.push(
      `| ${it.id} | **${it.priority}** | ${it.net ?? '-'} | ${it.layer ? `L${it.layer}` : '-'} | ${loc} | ${delta} | ${it.action.replace(/\|/g, '/')} | ${it.autoFixable ? '✅ 支持' : '手工'} |`,
    );
  }
  return lines.join('\n');
}

export function formatEcoChecklistCsv(eco: EcoChecklist): string {
  const esc = (s: string | number | undefined) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const header = ['ECO_ID', 'Priority', 'Category', 'Net', 'Layer', 'X_mil', 'Y_mil', 'Delta_ps', 'Delta_mil', 'AutoFixable', 'Title', 'Action'];
  const rows = eco.items.map((it) =>
    [
      it.id,
      it.priority,
      it.category,
      it.net ?? '',
      it.layer ?? '',
      it.location ? it.location.x.toFixed(1) : '',
      it.location ? it.location.y.toFixed(1) : '',
      it.deltaPs ?? '',
      it.deltaMil ?? '',
      it.autoFixable ? 'YES' : 'NO',
      it.title,
      it.action,
    ]
      .map(esc)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}
