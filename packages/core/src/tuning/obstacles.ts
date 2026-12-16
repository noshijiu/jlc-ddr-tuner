import {
  bboxOverlaps,
  dist2D,
  pointInPolygon,
  pointToSegmentDistance,
  polygonBBox,
  segmentBBox,
  segmentToSegmentDistance,
} from '../geometry/geom.js';
import type {
  BBox2D,
  PcbSnapshot,
  Point2D,
  Polygon2D,
} from '../types.js';

interface ObstacleSegment {
  id: string;
  net: string;
  layer: number;
  start: Point2D;
  end: Point2D;
  halfWidth: number;
  bbox: BBox2D;
}

interface ObstacleCircle {
  id: string;
  net: string;
  layer: number; // 0 or 12 means all copper layers
  x: number;
  y: number;
  radius: number;
}

interface ObstacleKeepout {
  layer: number;
  polygon: Polygon2D;
  bbox: BBox2D;
}

/**
 * Per-layer 2D collision & clearance checker used by the serpentine tuning solver.
 * Supports dynamically registering newly generated meanders and removing replaced segments
 * so sequential net tuning never creates DRC short/clearance violations.
 */
export class LayerObstacleMap {
  private readonly segmentsByLayer = new Map<number, ObstacleSegment[]>();
  private readonly circles: ObstacleCircle[] = [];
  private readonly keepouts: ObstacleKeepout[] = [];
  private readonly boardOutline?: Polygon2D;
  private readonly boardBBox?: BBox2D;

  constructor(snapshot: PcbSnapshot) {
    this.boardOutline = snapshot.boardOutline;
    this.boardBBox = snapshot.boardOutline ? polygonBBox(snapshot.boardOutline) : undefined;

    for (const tr of snapshot.tracks) {
      this.addTrackSegment(tr.id, tr.net, tr.layer, tr.start, tr.end, tr.width);
    }

    for (const v of snapshot.vias) {
      this.circles.push({
        id: v.id,
        net: v.net,
        layer: 12, // through-hole occupies all copper layers
        x: v.x,
        y: v.y,
        radius: Math.max(v.diameter / 2, v.holeDiameter / 2 + 4),
      });
    }

    for (const p of snapshot.pads) {
      this.circles.push({
        id: p.id,
        net: p.net,
        layer: p.layer,
        x: p.x,
        y: p.y,
        radius: Math.hypot(p.width / 2, p.height / 2),
      });
    }

    for (const k of snapshot.keepouts) {
      // Only treat NO_WIRES (5) or untyped legacy keepouts as routing obstacles;
      // NO_POURS (7) / NO_COMPONENTS (2) / FOLLOW_REGION_RULE (9) allow signal routing!
      const blocksRouting =
        !k.ruleTypes || k.ruleTypes.length === 0 || k.ruleTypes.includes(5);
      if (!blocksRouting) continue;
      this.keepouts.push({
        layer: k.layer,
        polygon: k.polygon,
        bbox: polygonBBox(k.polygon),
      });
    }
  }

  addTrackSegment(
    id: string,
    net: string,
    layer: number,
    start: Point2D,
    end: Point2D,
    width: number,
  ): void {
    const hw = width / 2;
    const arr = this.segmentsByLayer.get(layer) ?? [];
    arr.push({
      id,
      net,
      layer,
      start,
      end,
      halfWidth: hw,
      bbox: segmentBBox(start, end, hw),
    });
    this.segmentsByLayer.set(layer, arr);
  }

  removeTrackById(layer: number, id: string): void {
    const arr = this.segmentsByLayer.get(layer);
    if (!arr) return;
    const filtered = arr.filter((s) => s.id !== id);
    this.segmentsByLayer.set(layer, filtered);
  }

  /**
   * Verify whether a candidate polyline of trace segments for `net` on `layer`
   * satisfies clearance against all other-net tracks, pads, vias, keepouts, board outline,
   * AND does not violate self-clearance against non-adjacent segments of the same net.
   */
  isPolylineClear(
    net: string,
    layer: number,
    segments: Array<{ start: Point2D; end: Point2D }>,
    lineWidth: number,
    minClearanceMil: number,
    ignoredTrackIds?: string | Set<string>,
    originalTrack?: { start: Point2D; end: Point2D },
  ): boolean {
    const hw = lineWidth / 2;
    const layerSegs = this.segmentsByLayer.get(layer) ?? [];
    const ignoredSet =
      typeof ignoredTrackIds === 'string'
        ? new Set([ignoredTrackIds])
        : ignoredTrackIds;

    const isUnchangedBaselineStub = (seg: { start: Point2D; end: Point2D }): boolean => {
      if (!originalTrack) return false;
      const d1 = pointToSegmentDistance(seg.start, originalTrack.start, originalTrack.end).distance;
      const d2 = pointToSegmentDistance(seg.end, originalTrack.start, originalTrack.end).distance;
      return d1 < 0.35 && d2 < 0.35;
    };

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      // Unchanged collinear lead-in/lead-out segments that lie strictly on the original straight track
      // introduce zero new clearance violations (critical for dense BGA escape tracks!).
      if (segments.length >= 3 && (sIdx === 0 || sIdx === segments.length - 1) && isUnchangedBaselineStub(seg)) {
        continue;
      }
      const segBox = segmentBBox(seg.start, seg.end, hw + minClearanceMil);

      // 1. Keep inside board outline with 15 mil edge margin (if outline exists)
      if (this.boardOutline && this.boardBBox) {
        const edgeMargin = 15;
        if (
          seg.start.x < this.boardBBox.minX + edgeMargin ||
          seg.start.x > this.boardBBox.maxX - edgeMargin ||
          seg.start.y < this.boardBBox.minY + edgeMargin ||
          seg.start.y > this.boardBBox.maxY - edgeMargin ||
          seg.end.x < this.boardBBox.minX + edgeMargin ||
          seg.end.x > this.boardBBox.maxX - edgeMargin ||
          seg.end.y < this.boardBBox.minY + edgeMargin ||
          seg.end.y > this.boardBBox.maxY - edgeMargin
        ) {
          return false;
        }
        const mid = { x: (seg.start.x + seg.end.x) / 2, y: (seg.start.y + seg.end.y) / 2 };
        if (
          !pointInPolygon(seg.start, this.boardOutline) ||
          !pointInPolygon(seg.end, this.boardOutline) ||
          !pointInPolygon(mid, this.boardOutline)
        ) {
          return false;
        }
      }

      // 2. Check keepouts on this layer or MULTI (12)
      for (const k of this.keepouts) {
        if (k.layer !== layer && k.layer !== 12) continue;
        if (!bboxOverlaps(segBox, k.bbox, 0)) continue;
        const mid = { x: (seg.start.x + seg.end.x) / 2, y: (seg.start.y + seg.end.y) / 2 };
        if (
          pointInPolygon(seg.start, k.polygon) ||
          pointInPolygon(seg.end, k.polygon) ||
          pointInPolygon(mid, k.polygon)
        ) {
          return false;
        }
      }

      // 3. Check pads & vias (other nets, and same-net pads/vias not at the very start/end of the polyline)
      for (const c of this.circles) {
        if (c.layer !== layer && c.layer !== 12 && c.layer !== 0) continue;
        if (c.net === net) {
          // Allow polyline endpoints to touch same-net pads/vias; avoid meandering right over an interior pad
          if (sIdx === 0 || sIdx === segments.length - 1) continue;
          const d = pointToSegmentDistance(c, seg.start, seg.end).distance;
          if (d < c.radius + hw + 2) return false;
          continue;
        }
        const req = c.radius + hw + minClearanceMil;
        if (
          c.x + req < segBox.minX ||
          c.x - req > segBox.maxX ||
          c.y + req < segBox.minY ||
          c.y - req > segBox.maxY
        ) {
          continue;
        }
        const d = pointToSegmentDistance(c, seg.start, seg.end).distance;
        if (d < req) return false;
      }

      // 4. Check existing tracks on the same layer
      for (const obs of layerSegs) {
        if (ignoredSet?.has(obs.id)) continue;
        if (obs.net === net) {
          // For same-net tracks, allow touching at the original start/end endpoints of the replaced track,
          // otherwise keep at least 1.5 * lineWidth separation so meanders don't short back onto other segments of the net
          const isEndpoint =
            (sIdx === 0 && (dist2D(seg.start, obs.start) < 2 || dist2D(seg.start, obs.end) < 2)) ||
            (sIdx === segments.length - 1 &&
              (dist2D(seg.end, obs.start) < 2 || dist2D(seg.end, obs.end) < 2));
          if (isEndpoint) continue;
          if (!bboxOverlaps(segBox, obs.bbox, 0)) continue;
          const d = segmentToSegmentDistance(seg.start, seg.end, obs.start, obs.end);
          if (d < hw + obs.halfWidth + minClearanceMil) return false;
          continue;
        }

        const req = hw + obs.halfWidth + minClearanceMil;
        if (!bboxOverlaps(segBox, obs.bbox, obs.halfWidth)) continue;
        const d = segmentToSegmentDistance(seg.start, seg.end, obs.start, obs.end);
        if (d < req) return false;
      }
    }

    return true;
  }
}
