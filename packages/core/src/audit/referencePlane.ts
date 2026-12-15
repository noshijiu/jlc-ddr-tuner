import { dist2D, pointInPolygon } from '../geometry/geom.js';
import type {
  LayerPhysicsModel,
  NetClassification,
  PcbCopperPour,
  PcbKeepoutRegion,
  PcbSnapshot,
  Point2D,
  ReferencePlaneViolation,
} from '../types.js';

function isGndNet(net: string): boolean {
  return /^(GND|AGND|DGND|PGND|VSS)/i.test(net.trim());
}

/**
 * Detect DDR high-speed signal traces crossing reference plane splits, plane voids,
 * or keepout cutouts on their adjacent reference layer(s).
 */
export function auditReferencePlanes(
  snapshot: PcbSnapshot,
  netClasses: Map<string, NetClassification>,
  layerPhysics: Map<number, LayerPhysicsModel>,
): ReferencePlaneViolation[] {
  // Group pours & keepouts by layer
  const poursByLayer = new Map<number, PcbCopperPour[]>();
  for (const p of snapshot.pours) {
    const arr = poursByLayer.get(p.layer) ?? [];
    arr.push(p);
    poursByLayer.set(p.layer, arr);
  }

  const keepoutsByLayer = new Map<number, PcbKeepoutRegion[]>();
  for (const k of snapshot.keepouts) {
    const arr = keepoutsByLayer.get(k.layer) ?? [];
    arr.push(k);
    keepoutsByLayer.set(k.layer, arr);
  }

  const violations: ReferencePlaneViolation[] = [];
  let idx = 1;

  for (const tr of snapshot.tracks) {
    const cls = netClasses.get(tr.net);
    if (!cls?.isDdr || cls.groupKind === 'VREF') continue;

    const len = tr.isArc && tr.arcLengthMil ? tr.arcLengthMil : dist2D(tr.start, tr.end);
    if (len < 15) continue;

    const model = layerPhysics.get(tr.layer);
    if (!model || model.referenceLayerIds.length === 0) continue;

    // Pick best reference layer: prefer an adjacent reference layer that actually has GND pours or any pours
    let refLayer = model.referenceLayerIds[0];
    for (const cand of model.referenceLayerIds) {
      const pours = poursByLayer.get(cand) ?? [];
      if (pours.some((p) => isGndNet(p.net))) {
        refLayer = cand;
        break;
      }
    }

    const refPours = poursByLayer.get(refLayer) ?? [];
    const refKeepouts = [
      ...(keepoutsByLayer.get(refLayer) ?? []),
      ...(keepoutsByLayer.get(12) ?? []),
    ];

    // If the board has pours on at least one reference layer, check coverage along the track
    if (refPours.length === 0 && snapshot.pours.length === 0) {
      continue;
    }

    const stepMil = 12;
    const samples = Math.max(8, Math.min(80, Math.ceil(len / stepMil)));
    let uncoveredSamples = 0;
    let keepoutSamples = 0;
    const uncoveredPoints: Point2D[] = [];
    const seenPourIds = new Set<string>();

    for (let s = 0; s <= samples; s++) {
      const t = s / samples;
      const pt: Point2D = {
        x: tr.start.x + (tr.end.x - tr.start.x) * t,
        y: tr.start.y + (tr.end.y - tr.start.y) * t,
      };

      const inKeepout = refKeepouts.some((k) => pointInPolygon(pt, k.polygon));
      if (inKeepout) {
        keepoutSamples++;
        uncoveredSamples++;
        uncoveredPoints.push(pt);
        continue;
      }

      const coveringPour = refPours.find((p) => pointInPolygon(pt, p.polygon));
      if (!coveringPour) {
        uncoveredSamples++;
        uncoveredPoints.push(pt);
      } else {
        seenPourIds.add(coveringPour.id);
      }
    }

    const uncoveredRatio = uncoveredSamples / (samples + 1);
    const uncoveredLengthMil = Number((len * uncoveredRatio).toFixed(1));
    const crossedMultiplePours = seenPourIds.size >= 2;

    if (uncoveredLengthMil >= 12 || crossedMultiplePours) {
      const midPt =
        uncoveredPoints.length > 0
          ? uncoveredPoints[Math.floor(uncoveredPoints.length / 2)]
          : { x: (tr.start.x + tr.end.x) / 2, y: (tr.start.y + tr.end.y) / 2 };

      const reason: ReferencePlaneViolation['reason'] =
        keepoutSamples > 0
          ? 'keepout-void'
          : refPours.length === 0
            ? 'no-reference-pour'
            : 'plane-split';

      const isCritical =
        cls.groupKind === 'CLK' ||
        cls.groupKind === 'DQS' ||
        uncoveredLengthMil >= 35 ||
        crossedMultiplePours;

      violations.push({
        id: `SPLIT-${idx++}`,
        net: tr.net,
        signalLayer: tr.layer,
        referenceLayer: refLayer,
        trackId: tr.id,
        uncoveredLengthMil: Math.max(uncoveredLengthMil, crossedMultiplePours ? 10 : 0),
        totalTrackLengthMil: Number(len.toFixed(1)),
        crossingPoint: {
          x: Number(midPt.x.toFixed(1)),
          y: Number(midPt.y.toFixed(1)),
        },
        reason,
        severity: isCritical ? 'fail' : 'warn',
        recommendation:
          reason === 'plane-split'
            ? `网络 ${tr.net}（层 ${tr.layer}）在 (${midPt.x.toFixed(0)}, ${midPt.y.toFixed(0)}) mil 处跨越参考层 ${refLayer} 的平面分割槽（缺口约 ${uncoveredLengthMil.toFixed(1)} mil），建议桥接/合并参考地平面或将走线改道避开分割区。`
            : reason === 'keepout-void'
              ? `网络 ${tr.net} 跨越参考层 ${refLayer} 的挖空/禁铺区，导致回流路径中断与阻抗突变，建议重新规划走线路径或缩小参考层挖空区。`
              : `层 ${refLayer} 缺少连续参考覆铜，建议为高速 DDR 走线提供完整 GND 参考平面。`,
      });
    }
  }

  violations.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'fail' ? -1 : 1;
    return b.uncoveredLengthMil - a.uncoveredLengthMil;
  });

  return violations;
}
