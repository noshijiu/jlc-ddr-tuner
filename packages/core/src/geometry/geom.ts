import type { BBox2D, Point2D, Polygon2D } from '../types.js';

export function dist2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function dot2D(ax: number, ay: number, bx: number, by: number): number {
  return ax * bx + ay * by;
}

export function cross2D(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

export function midpoint2D(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function pointToSegmentDistance(
  p: Point2D,
  a: Point2D,
  b: Point2D,
): { distance: number; t: number; closest: Point2D } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) {
    return { distance: dist2D(p, a), t: 0, closest: { ...a } };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const closest = { x: a.x + t * dx, y: a.y + t * dy };
  return { distance: dist2D(p, closest), t, closest };
}

export function segmentsIntersect(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
): boolean {
  const d1 = cross2D(b2.x - b1.x, b2.y - b1.y, a1.x - b1.x, a1.y - b1.y);
  const d2 = cross2D(b2.x - b1.x, b2.y - b1.y, a2.x - b1.x, a2.y - b1.y);
  const d3 = cross2D(a2.x - a1.x, a2.y - a1.y, b1.x - a1.x, b1.y - a1.y);
  const d4 = cross2D(a2.x - a1.x, a2.y - a1.y, b2.x - a1.x, b2.y - a1.y);

  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  const eps = 1e-6;
  if (Math.abs(d1) < eps && onSegment(a1, b1, b2)) return true;
  if (Math.abs(d2) < eps && onSegment(a2, b1, b2)) return true;
  if (Math.abs(d3) < eps && onSegment(b1, a1, a2)) return true;
  if (Math.abs(d4) < eps && onSegment(b2, a1, a2)) return true;
  return false;
}

function onSegment(p: Point2D, a: Point2D, b: Point2D): boolean {
  const eps = 1e-6;
  return (
    p.x >= Math.min(a.x, b.x) - eps &&
    p.x <= Math.max(a.x, b.x) + eps &&
    p.y >= Math.min(a.y, b.y) - eps &&
    p.y <= Math.max(a.y, b.y) + eps
  );
}

/**
 * Exact minimum Euclidean distance between two line segments A(a1,a2) and B(b1,b2).
 */
export function segmentToSegmentDistance(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
): number {
  if (segmentsIntersect(a1, a2, b1, b2)) return 0;
  return Math.min(
    pointToSegmentDistance(a1, b1, b2).distance,
    pointToSegmentDistance(a2, b1, b2).distance,
    pointToSegmentDistance(b1, a1, a2).distance,
    pointToSegmentDistance(b2, a1, a2).distance,
  );
}

/**
 * Check if two segments are approximately parallel and compute their overlapped parallel run length
 * and center-to-center perpendicular spacing.
 */
export function parallelOverlapMetrics(
  a1: Point2D,
  a2: Point2D,
  b1: Point2D,
  b2: Point2D,
  maxAngleDeg = 12,
): {
  isParallel: boolean;
  parallelLengthMil: number;
  centerSpacingMil: number;
  overlapMidpoint: Point2D;
} {
  const ax = a2.x - a1.x;
  const ay = a2.y - a1.y;
  const bx = b2.x - b1.x;
  const by = b2.y - b1.y;
  const lenA = Math.hypot(ax, ay);
  const lenB = Math.hypot(bx, by);
  if (lenA < 1e-4 || lenB < 1e-4) {
    return { isParallel: false, parallelLengthMil: 0, centerSpacingMil: Infinity, overlapMidpoint: a1 };
  }

  const uAx = ax / lenA;
  const uAy = ay / lenA;
  const uBx = bx / lenB;
  const uBy = by / lenB;

  const cosTheta = Math.abs(dot2D(uAx, uAy, uBx, uBy));
  const minCos = Math.cos((maxAngleDeg * Math.PI) / 180);
  if (cosTheta < minCos) {
    return { isParallel: false, parallelLengthMil: 0, centerSpacingMil: Infinity, overlapMidpoint: a1 };
  }

  // Project B endpoints onto A's axis (origin at a1)
  const p1 = (b1.x - a1.x) * uAx + (b1.y - a1.y) * uAy;
  const p2 = (b2.x - a1.x) * uAx + (b2.y - a1.y) * uAy;
  const lo = Math.max(0, Math.min(p1, p2));
  const hi = Math.min(lenA, Math.max(p1, p2));
  const overlap = Math.max(0, hi - lo);
  if (overlap <= 1e-3) {
    return { isParallel: false, parallelLengthMil: 0, centerSpacingMil: Infinity, overlapMidpoint: a1 };
  }

  const midProj = (lo + hi) / 2;
  const ptOnA = { x: a1.x + uAx * midProj, y: a1.y + uAy * midProj };
  const dToB = pointToSegmentDistance(ptOnA, b1, b2);

  return {
    isParallel: true,
    parallelLengthMil: overlap,
    centerSpacingMil: dToB.distance,
    overlapMidpoint: midpoint2D(ptOnA, dToB.closest),
  };
}

/**
 * Ray-casting point-in-ring test.
 */
export function pointInRing(pt: Point2D, ring: Point2D[]): boolean {
  if (ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const yi = ring[i].y;
    const xj = ring[j].x;
    const yj = ring[j].y;

    // Also count boundary points as inside
    if (pointToSegmentDistance(pt, ring[j], ring[i]).distance < 0.05) {
      return true;
    }

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Point-in-polygon with optional cutout holes.
 */
export function pointInPolygon(pt: Point2D, poly: Polygon2D): boolean {
  if (!pointInRing(pt, poly.points)) return false;
  if (poly.holes) {
    for (const hole of poly.holes) {
      if (pointInRing(pt, hole)) return false;
    }
  }
  return true;
}

export function polygonBBox(poly: Polygon2D): BBox2D {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly.points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

export function bboxOverlaps(a: BBox2D, b: BBox2D, pad = 0): boolean {
  return !(
    a.maxX + pad < b.minX ||
    a.minX - pad > b.maxX ||
    a.maxY + pad < b.minY ||
    a.minY - pad > b.maxY
  );
}

export function segmentBBox(a: Point2D, b: Point2D, pad = 0): BBox2D {
  return {
    minX: Math.min(a.x, b.x) - pad,
    minY: Math.min(a.y, b.y) - pad,
    maxX: Math.max(a.x, b.x) + pad,
    maxY: Math.max(a.y, b.y) + pad,
  };
}

export function makeRectPolygon(x: number, y: number, width: number, height: number): Polygon2D {
  return {
    points: [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ],
  };
}
