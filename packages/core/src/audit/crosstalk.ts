import { bboxOverlaps, parallelOverlapMetrics, segmentBBox } from '../geometry/geom.js';
import type {
  CrosstalkViolation,
  DdrRuleProfile,
  LayerPhysicsModel,
  NetClassification,
  PcbSnapshot,
  PcbTrackSegment,
} from '../types.js';

/**
 * Detect 3W/4W crosstalk parallel coupling violations among DDR signal nets (and between DDR and aggressor nets).
 * Differential pair partners (P/N) are excluded from crosstalk flagging.
 */
export function auditDdrCrosstalk(
  snapshot: PcbSnapshot,
  netClasses: Map<string, NetClassification>,
  layerPhysics: Map<number, LayerPhysicsModel>,
  profile: DdrRuleProfile,
): CrosstalkViolation[] {
  const byLayer = new Map<number, PcbTrackSegment[]>();
  for (const t of snapshot.tracks) {
    if (!t.net) continue;
    const arr = byLayer.get(t.layer) ?? [];
    arr.push(t);
    byLayer.set(t.layer, arr);
  }

  // Aggregate parallel runs per unordered net pair + layer so we don't emit duplicate fragments
  interface PairAccum {
    netA: string;
    netB: string;
    layer: number;
    minEdgeSpacingMil: number;
    requiredSpacingMil: number;
    avgWidthMil: number;
    totalParallelMil: number;
    worstLocation: { x: number; y: number };
  }

  const pairMap = new Map<string, PairAccum>();

  for (const [layer, tracks] of byLayer) {
    const ddrTracks = tracks.filter((t) => netClasses.get(t.net)?.isDdr);
    if (ddrTracks.length === 0) continue;

    // Precompute bounding boxes
    const searchPad = 80;
    const bboxes = tracks.map((t) => segmentBBox(t.start, t.end, searchPad));

    for (let i = 0; i < tracks.length; i++) {
      const a = tracks[i];
      const clsA = netClasses.get(a.net);
      for (let j = i + 1; j < tracks.length; j++) {
        const b = tracks[j];
        if (a.net === b.net) continue;

        const clsB = netClasses.get(b.net);
        // At least one track must be a DDR signal net
        if (!clsA?.isDdr && !clsB?.isDdr) continue;
        // Ignore GND/power rails in trace-to-trace crosstalk
        if (/^(GND|VSS|VDD|VDDQ|VTT|VCC|3V3|5V)/i.test(a.net) || /^(GND|VSS|VDD|VDDQ|VTT|VCC|3V3|5V)/i.test(b.net)) {
          continue;
        }
        // Differential pair partners are intentionally coupled
        if (clsA?.diffPartnerNet === b.net || clsB?.diffPartnerNet === a.net) {
          continue;
        }

        if (!bboxOverlaps(bboxes[i], bboxes[j], 0)) continue;

        const m = parallelOverlapMetrics(a.start, a.end, b.start, b.end, 10);
        if (!m.isParallel || m.parallelLengthMil < 20) continue;

        const avgW = (a.width + b.width) / 2;
        const edgeSpacing = Math.max(0.1, m.centerSpacingMil - (a.width + b.width) / 2);

        // Stricter 4W rule if either net is CLK or DQS, or cross-byte-lane coupling
        const isClockOrStrobe =
          clsA?.groupKind === 'CLK' ||
          clsB?.groupKind === 'CLK' ||
          clsA?.groupKind === 'DQS' ||
          clsB?.groupKind === 'DQS';
        const isDifferentByteLane =
          clsA?.byteLane !== undefined &&
          clsB?.byteLane !== undefined &&
          clsA.byteLane !== clsB.byteLane;
        const requiredRatio =
          isClockOrStrobe || isDifferentByteLane
            ? Math.max(profile.crosstalkMinSpacingRatio, 4.0)
            : profile.crosstalkMinSpacingRatio;

        // 3W rule = center-to-center 3W => edge-to-edge 2W; 4W rule => edge-to-edge 3W
        const requiredEdgeSpacing = Math.max(avgW * (requiredRatio - 1), profile.tuning.minClearanceMil * 1.5);

        if (edgeSpacing < requiredEdgeSpacing) {
          const [n1, n2] = a.net < b.net ? [a.net, b.net] : [b.net, a.net];
          const key = `${layer}:${n1}::${n2}`;
          const prev = pairMap.get(key);
          if (!prev) {
            pairMap.set(key, {
              netA: n1,
              netB: n2,
              layer,
              minEdgeSpacingMil: edgeSpacing,
              requiredSpacingMil: requiredEdgeSpacing,
              avgWidthMil: avgW,
              totalParallelMil: m.parallelLengthMil,
              worstLocation: m.overlapMidpoint,
            });
          } else {
            prev.totalParallelMil += m.parallelLengthMil;
            if (edgeSpacing < prev.minEdgeSpacingMil) {
              prev.minEdgeSpacingMil = edgeSpacing;
              prev.worstLocation = m.overlapMidpoint;
            }
          }
        }
      }
    }
  }

  const violations: CrosstalkViolation[] = [];
  let idx = 1;

  for (const acc of pairMap.values()) {
    // Only report if parallel run length is meaningful (>= 80 mil or severe spacing < 1.2W)
    const spacingRatioW = Number(((acc.minEdgeSpacingMil + acc.avgWidthMil) / acc.avgWidthMil).toFixed(2));
    if (acc.totalParallelMil < 80 && spacingRatioW >= 2.2) continue;

    const model = layerPhysics.get(acc.layer);
    const h = model?.dielectricHeightMil ?? 5.0;
    const centerSpacing = acc.minEdgeSpacingMil + acc.avgWidthMil;
    // First-order NEXT coupling approximation: Kb ≈ 1 / (1 + (D/H)^2) * saturation factor
    const saturationLength = 350; // mil (~50ps rise time saturation)
    const satFactor = Math.min(1, acc.totalParallelMil / saturationLength);
    const rawCouplingPct = (1 / (1 + (centerSpacing / h) ** 2)) * 100 * satFactor * 0.45;
    const estimatedCouplingPct = Number(Math.min(45, Math.max(0.5, rawCouplingPct)).toFixed(1));

    const isFail =
      acc.totalParallelMil >= profile.crosstalkMaxParallelRunMil ||
      acc.minEdgeSpacingMil < acc.requiredSpacingMil * 0.65 ||
      estimatedCouplingPct >= 5.0;

    violations.push({
      id: `XTALK-${idx++}`,
      netA: acc.netA,
      netB: acc.netB,
      layer: acc.layer,
      edgeToEdgeSpacingMil: Number(acc.minEdgeSpacingMil.toFixed(2)),
      requiredSpacingMil: Number(acc.requiredSpacingMil.toFixed(2)),
      spacingRatioW,
      parallelLengthMil: Number(acc.totalParallelMil.toFixed(1)),
      estimatedCouplingPct,
      location: {
        x: Number(acc.worstLocation.x.toFixed(1)),
        y: Number(acc.worstLocation.y.toFixed(1)),
      },
      severity: isFail ? 'fail' : 'warn',
      recommendation: `增大 ${acc.netA} 与 ${acc.netB} 在层 ${acc.layer} 的边沿间距至 ≥ ${acc.requiredSpacingMil.toFixed(1)} mil（当前 ${acc.minEdgeSpacingMil.toFixed(1)} mil，平行耦合 ${acc.totalParallelMil.toFixed(0)} mil），或缩短平行段/错层布线。`,
    });
  }

  violations.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'fail' ? -1 : 1;
    return b.estimatedCouplingPct - a.estimatedCouplingPct;
  });

  return violations;
}
