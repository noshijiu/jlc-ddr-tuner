import { dist2D, segmentsIntersect } from '../geometry/geom.js';
import type { NetTopologyAnalysis, PcbPad, PcbSnapshot, Point2D } from '../types.js';

export interface PinSwapRecommendation {
  id: string;
  byteLane: number;
  channel?: string;
  netA: string;
  netB: string;
  controllerDesignator: string;
  dramDesignator: string;
  netAControllerPin: string;
  netADramPin: string;
  netBControllerPin: string;
  netBDramPin: string;
  reason: 'crossing-flightlines' | 'length-and-via-reduction';
  currentPairDistMil: number;
  swappedPairDistMil: number;
  estimatedLengthSavedMil: number;
  crossingPoint?: Point2D;
  viasInvolved: number;
  summary: string;
}

export interface PinSwapReport {
  projectName: string;
  totalByteLanesAnalyzed: number;
  totalSwapsSuggested: number;
  totalEstimatedLengthSavedMil: number;
  swaps: PinSwapRecommendation[];
}

interface DqEndpoint {
  net: string;
  byteLane: number;
  channel?: string;
  controllerDes: string;
  dramDes: string;
  ctrlPad: PcbPad;
  dramPad: PcbPad;
  viaCount: number;
}

function lineIntersectionPoint(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): Point2D | undefined {
  const denom = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
  if (Math.abs(denom) < 1e-6) return undefined;
  const px =
    ((a1.x * a2.y - a1.y * a2.x) * (b1.x - b2.x) - (a1.x - a2.x) * (b1.x * b2.y - b1.y * b2.x)) / denom;
  const py =
    ((a1.x * a2.y - a1.y * a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x * b2.y - b1.y * b2.x)) / denom;
  return { x: Number(px.toFixed(1)), y: Number(py.toFixed(1)) };
}

/**
 * Analyze JEDEC-legal intra-byte DQ pin-swap opportunities.
 * Per JEDEC DDR3/DDR4/LPDDR4X/DDR5 rules, DQ bits within the same Byte Lane (excluding DQS & DM/DMI)
 * can be freely swapped to eliminate trace crossovers, reduce via transitions, and equalize length.
 */
export function analyzePinSwapOpportunities(
  snapshot: PcbSnapshot,
  netAnalyses: NetTopologyAnalysis[],
): PinSwapReport {
  const padsByNet = new Map<string, PcbPad[]>();
  for (const p of snapshot.pads) {
    if (!p.net) continue;
    const arr = padsByNet.get(p.net) ?? [];
    arr.push(p);
    padsByNet.set(p.net, arr);
  }

  // Group point-to-point DQ endpoints by (channel, byteLane, controller, dram)
  const laneGroups = new Map<string, DqEndpoint[]>();
  for (const na of netAnalyses) {
    const cls = na.classification;
    // Strictly DQ only! Never swap DQS, DM/DBI/DMI, CLK, or ADDR/CMD.
    if (cls.groupKind !== 'DQ' || cls.byteLane === undefined) continue;
    if (!na.controllerDesignator || na.dramDesignators.length !== 1) continue;

    const dramDes = na.dramDesignators[0];
    const netPads = padsByNet.get(cls.net) ?? [];
    const ctrlPad = netPads.find((p) => p.componentDesignator === na.controllerDesignator);
    const dramPad = netPads.find((p) => p.componentDesignator === dramDes);
    if (!ctrlPad || !dramPad) continue;

    const groupKey = `${cls.channel ?? ''}::${cls.byteLane}::${na.controllerDesignator}::${dramDes}`;
    const arr = laneGroups.get(groupKey) ?? [];
    arr.push({
      net: cls.net,
      byteLane: cls.byteLane,
      channel: cls.channel,
      controllerDes: na.controllerDesignator,
      dramDes,
      ctrlPad,
      dramPad,
      viaCount: na.viaCount,
    });
    laneGroups.set(groupKey, arr);
  }

  const swaps: PinSwapRecommendation[] = [];
  let seq = 1;

  for (const group of laneGroups.values()) {
    if (group.length < 2) continue;
    // Track greedy disjoint pairs so each net appears in at most one swap recommendation per pass
    const candidates: Array<{
      i: number;
      j: number;
      crosses: boolean;
      curDist: number;
      swapDist: number;
      savedMil: number;
      crossPt?: Point2D;
      score: number;
    }> = [];

    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i];
        const b = group[j];
        const a1 = { x: a.ctrlPad.x, y: a.ctrlPad.y };
        const a2 = { x: a.dramPad.x, y: a.dramPad.y };
        const b1 = { x: b.ctrlPad.x, y: b.ctrlPad.y };
        const b2 = { x: b.dramPad.x, y: b.dramPad.y };

        const curDist = dist2D(a1, a2) + dist2D(b1, b2);
        const swapDist = dist2D(a1, b2) + dist2D(b1, a2);
        const savedMil = Number((curDist - swapDist).toFixed(1));
        const crosses = segmentsIntersect(a1, a2, b1, b2);

        if (crosses || savedMil >= 45) {
          const crossPt = crosses ? lineIntersectionPoint(a1, a2, b1, b2) : undefined;
          const score = (crosses ? 1000 : 0) + savedMil + (a.viaCount + b.viaCount) * 15;
          candidates.push({ i, j, crosses, curDist, swapDist, savedMil, crossPt, score });
        }
      }
    }

    candidates.sort((x, y) => y.score - x.score);
    const used = new Set<number>();

    for (const c of candidates) {
      if (used.has(c.i) || used.has(c.j)) continue;
      used.add(c.i);
      used.add(c.j);
      const a = group[c.i];
      const b = group[c.j];
      const chLabel = a.channel ? `CH${a.channel} ` : '';
      const viasInvolved = a.viaCount + b.viaCount;
      swaps.push({
        id: `SWAP-${String(seq++).padStart(2, '0')}`,
        byteLane: a.byteLane,
        channel: a.channel,
        netA: a.net,
        netB: b.net,
        controllerDesignator: a.controllerDes,
        dramDesignator: a.dramDes,
        netAControllerPin: `${a.controllerDes}.${a.ctrlPad.padNumber}`,
        netADramPin: `${a.dramDes}.${a.dramPad.padNumber}`,
        netBControllerPin: `${b.controllerDes}.${b.ctrlPad.padNumber}`,
        netBDramPin: `${b.dramDes}.${b.dramPad.padNumber}`,
        reason: c.crosses ? 'crossing-flightlines' : 'length-and-via-reduction',
        currentPairDistMil: Number(c.curDist.toFixed(1)),
        swappedPairDistMil: Number(c.swapDist.toFixed(1)),
        estimatedLengthSavedMil: Math.max(0, c.savedMil),
        crossingPoint: c.crossPt,
        viasInvolved,
        summary: c.crosses
          ? `[${chLabel}Byte${a.byteLane}] 建议互换 ${a.net} (${a.dramDes}.${a.dramPad.padNumber}) ↔ ${b.net} (${b.dramDes}.${b.dramPad.padNumber})：消除飞线交叉${c.savedMil > 1 ? `并缩短直连路径约 ${c.savedMil} mil` : ''}${viasInvolved > 0 ? `（涉及 ${viasInvolved} 个换层过孔可简化）` : ''}。`
          : `[${chLabel}Byte${a.byteLane}] 建议互换 ${a.net} ↔ ${b.net}（同字节组合法）：可减少总曼哈顿路径约 ${c.savedMil} mil，显著降低绕线拥挤度。`,
      });
    }
  }

  const totalEstimatedLengthSavedMil = Number(
    swaps.reduce((s, item) => s + item.estimatedLengthSavedMil, 0).toFixed(1),
  );

  return {
    projectName: snapshot.projectName,
    totalByteLanesAnalyzed: laneGroups.size,
    totalSwapsSuggested: swaps.length,
    totalEstimatedLengthSavedMil,
    swaps,
  };
}

export function formatPinSwapMarkdown(report: PinSwapReport): string {
  const lines: string[] = [
    `# DDR 同字节组 DQ Pin-Swap 线序优化建议 — ${report.projectName}`,
    '',
    `- **已分析字节组数**: \`${report.totalByteLanesAnalyzed}\` | **建议互换对数**: \`${report.totalSwapsSuggested}\` | **预计节省直连总长**: \`${report.totalEstimatedLengthSavedMil} mil\``,
    '- **合规说明**: 按 JEDEC DDR3/DDR4/LPDDR4X/DDR5 规范，同一 Byte Lane 内的 `DQ` 数据位可自由互换（已自动排除 `DQS` / `DM` / `DMI`）。',
    '',
  ];
  if (report.swaps.length === 0) {
    lines.push('✅ 当前各 Byte Lane 内 DQ 飞线无明显交叉，线序排布已较优！');
    return lines.join('\n');
  }
  lines.push('| 编号 | 字节组 | 建议互换网络 | 颗粒引脚互换 | 原因 | 预计缩短 | 说明 |');
  lines.push('| :--- | :--- | :--- | :--- | :--- | :---: | :--- |');
  for (const s of report.swaps) {
    const grp = `${s.channel ? `CH${s.channel} ` : ''}Byte${s.byteLane}`;
    lines.push(
      `| ${s.id} | ${grp} | \`${s.netA}\` ↔ \`${s.netB}\` | ${s.netADramPin} ↔ ${s.netBDramPin} | ${s.reason === 'crossing-flightlines' ? '消除交叉' : '减长去孔'} | ${s.estimatedLengthSavedMil} mil | ${s.summary} |`,
    );
  }
  return lines.join('\n');
}
