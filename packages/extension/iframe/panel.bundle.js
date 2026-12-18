"use strict";
(() => {
  // ../core/dist/types.js
  var MIL_TO_MM = 0.0254;
  var MM_TO_MIL = 1 / 0.0254;
  var C0_MIL_PER_PS = 11.802852677165355;

  // ../core/dist/rules/presets.js
  var DDR_RULE_PROFILES = {
    "DDR3-1333": {
      id: "DDR3-1333",
      name: "DDR3-1333 (667 MHz CK, 1333 MT/s)",
      dataRateMtps: 1333,
      clockFreqMhz: 666.7,
      bitPeriodPs: 750,
      defaultTopology: "t-branch",
      singleEndedImpedanceOhm: 50,
      diffImpedanceOhm: 100,
      impedanceTolerancePct: 10,
      maxDiffIntraPairSkewPs: 10,
      maxIntraByteSkewPs: 25,
      maxAddrCmdToClkSkewPs: 50,
      flyByClkMinusDqsWindowPs: [-100, 300],
      maxTBranchArmSkewPs: 15,
      maxFlyByTapStubMil: 250,
      crosstalkMinSpacingRatio: 3,
      crosstalkMaxParallelRunMil: 500,
      minViaStubResonanceGhz: 4,
      requireVttTerminationForFlyBy: true,
      vttResistorRangeOhm: [33, 56],
      maxVttDistanceFromLastDramMil: 600,
      tuning: {
        minClearanceMil: 7.5,
        meanderPitchMultiplier: 3,
        maxAmplitudeMil: 120,
        minAmplitudeMil: 18,
        chamferRatio: 0.25,
        preferredEndMarginMil: 25
      }
    },
    "DDR3-1600": {
      id: "DDR3-1600",
      name: "DDR3-1600 (800 MHz CK, 1600 MT/s)",
      dataRateMtps: 1600,
      clockFreqMhz: 800,
      bitPeriodPs: 625,
      defaultTopology: "fly-by",
      singleEndedImpedanceOhm: 50,
      diffImpedanceOhm: 100,
      impedanceTolerancePct: 10,
      maxDiffIntraPairSkewPs: 8,
      maxIntraByteSkewPs: 20,
      maxAddrCmdToClkSkewPs: 40,
      flyByClkMinusDqsWindowPs: [-80, 260],
      maxTBranchArmSkewPs: 12,
      maxFlyByTapStubMil: 200,
      crosstalkMinSpacingRatio: 3,
      crosstalkMaxParallelRunMil: 400,
      minViaStubResonanceGhz: 5,
      requireVttTerminationForFlyBy: true,
      vttResistorRangeOhm: [33, 56],
      maxVttDistanceFromLastDramMil: 500,
      tuning: {
        minClearanceMil: 7.5,
        meanderPitchMultiplier: 3,
        maxAmplitudeMil: 110,
        minAmplitudeMil: 16,
        chamferRatio: 0.25,
        preferredEndMarginMil: 22
      }
    },
    "DDR4-2400": {
      id: "DDR4-2400",
      name: "DDR4-2400 (1200 MHz CK, 2400 MT/s)",
      dataRateMtps: 2400,
      clockFreqMhz: 1200,
      bitPeriodPs: 416.7,
      defaultTopology: "fly-by",
      singleEndedImpedanceOhm: 40,
      diffImpedanceOhm: 80,
      impedanceTolerancePct: 10,
      maxDiffIntraPairSkewPs: 5,
      maxIntraByteSkewPs: 15,
      maxAddrCmdToClkSkewPs: 30,
      flyByClkMinusDqsWindowPs: [-50, 220],
      maxTBranchArmSkewPs: 8,
      maxFlyByTapStubMil: 150,
      crosstalkMinSpacingRatio: 3.5,
      crosstalkMaxParallelRunMil: 300,
      minViaStubResonanceGhz: 7.5,
      requireVttTerminationForFlyBy: true,
      vttResistorRangeOhm: [33, 47],
      maxVttDistanceFromLastDramMil: 400,
      tuning: {
        minClearanceMil: 7,
        meanderPitchMultiplier: 3.2,
        maxAmplitudeMil: 95,
        minAmplitudeMil: 14,
        chamferRatio: 0.28,
        preferredEndMarginMil: 20
      }
    },
    "DDR4-3200": {
      id: "DDR4-3200",
      name: "DDR4-3200 (1600 MHz CK, 3200 MT/s)",
      dataRateMtps: 3200,
      clockFreqMhz: 1600,
      bitPeriodPs: 312.5,
      defaultTopology: "fly-by",
      singleEndedImpedanceOhm: 40,
      diffImpedanceOhm: 80,
      impedanceTolerancePct: 8,
      maxDiffIntraPairSkewPs: 3.5,
      maxIntraByteSkewPs: 10,
      maxAddrCmdToClkSkewPs: 20,
      flyByClkMinusDqsWindowPs: [-40, 180],
      maxTBranchArmSkewPs: 6,
      maxFlyByTapStubMil: 120,
      crosstalkMinSpacingRatio: 4,
      crosstalkMaxParallelRunMil: 250,
      minViaStubResonanceGhz: 10,
      requireVttTerminationForFlyBy: true,
      vttResistorRangeOhm: [33, 45],
      maxVttDistanceFromLastDramMil: 350,
      tuning: {
        minClearanceMil: 4.5,
        meanderPitchMultiplier: 3.5,
        maxAmplitudeMil: 85,
        minAmplitudeMil: 12,
        chamferRatio: 0.3,
        preferredEndMarginMil: 18
      }
    },
    "LPDDR4-3200": {
      id: "LPDDR4-3200",
      name: "LPDDR4-3200 (1600 MHz CK, 3200 MT/s \xB7 Dual-Channel)",
      dataRateMtps: 3200,
      clockFreqMhz: 1600,
      bitPeriodPs: 312.5,
      defaultTopology: "point-to-point",
      singleEndedImpedanceOhm: 50,
      diffImpedanceOhm: 100,
      impedanceTolerancePct: 10,
      maxDiffIntraPairSkewPs: 3,
      maxIntraByteSkewPs: 8,
      maxAddrCmdToClkSkewPs: 15,
      flyByClkMinusDqsWindowPs: [-40, 150],
      maxTBranchArmSkewPs: 5,
      maxFlyByTapStubMil: 80,
      crosstalkMinSpacingRatio: 3.5,
      crosstalkMaxParallelRunMil: 250,
      minViaStubResonanceGhz: 10,
      requireVttTerminationForFlyBy: false,
      vttResistorRangeOhm: [40, 60],
      maxVttDistanceFromLastDramMil: 300,
      tuning: {
        minClearanceMil: 4,
        meanderPitchMultiplier: 3.2,
        maxAmplitudeMil: 75,
        minAmplitudeMil: 10,
        chamferRatio: 0.3,
        preferredEndMarginMil: 16
      }
    },
    "LPDDR4X-4266": {
      id: "LPDDR4X-4266",
      name: "LPDDR4X-4266 (2133 MHz CK, 4266 MT/s \xB7 RK3588 / i.MX8MP)",
      dataRateMtps: 4266,
      clockFreqMhz: 2133.3,
      bitPeriodPs: 234.4,
      defaultTopology: "point-to-point",
      singleEndedImpedanceOhm: 50,
      diffImpedanceOhm: 100,
      impedanceTolerancePct: 8,
      maxDiffIntraPairSkewPs: 2,
      maxIntraByteSkewPs: 5,
      maxAddrCmdToClkSkewPs: 10,
      flyByClkMinusDqsWindowPs: [-30, 120],
      maxTBranchArmSkewPs: 4,
      maxFlyByTapStubMil: 60,
      crosstalkMinSpacingRatio: 4,
      crosstalkMaxParallelRunMil: 200,
      minViaStubResonanceGhz: 12,
      requireVttTerminationForFlyBy: false,
      vttResistorRangeOhm: [40, 60],
      maxVttDistanceFromLastDramMil: 250,
      tuning: {
        minClearanceMil: 3.5,
        meanderPitchMultiplier: 3.5,
        maxAmplitudeMil: 65,
        minAmplitudeMil: 9,
        chamferRatio: 0.32,
        preferredEndMarginMil: 14
      }
    },
    "DDR5-4800": {
      id: "DDR5-4800",
      name: "DDR5-4800 (2400 MHz CK, 4800 MT/s \xB7 Dual Sub-Channel On-Die ODT)",
      dataRateMtps: 4800,
      clockFreqMhz: 2400,
      bitPeriodPs: 208.3,
      defaultTopology: "fly-by",
      singleEndedImpedanceOhm: 40,
      diffImpedanceOhm: 80,
      impedanceTolerancePct: 8,
      maxDiffIntraPairSkewPs: 2,
      maxIntraByteSkewPs: 5,
      maxAddrCmdToClkSkewPs: 12,
      flyByClkMinusDqsWindowPs: [-30, 140],
      maxTBranchArmSkewPs: 4,
      maxFlyByTapStubMil: 60,
      crosstalkMinSpacingRatio: 4,
      crosstalkMaxParallelRunMil: 180,
      minViaStubResonanceGhz: 14,
      requireVttTerminationForFlyBy: false,
      vttResistorRangeOhm: [34, 48],
      maxVttDistanceFromLastDramMil: 250,
      tuning: {
        minClearanceMil: 3.5,
        meanderPitchMultiplier: 3.5,
        maxAmplitudeMil: 60,
        minAmplitudeMil: 9,
        chamferRatio: 0.32,
        preferredEndMarginMil: 14
      }
    }
  };
  function getDdrRuleProfile(standard = "DDR3-1600", overrides) {
    const base = DDR_RULE_PROFILES[standard];
    if (!base) {
      throw new Error(`Unknown DDR standard: ${standard}`);
    }
    if (!overrides)
      return structuredClone(base);
    return {
      ...structuredClone(base),
      ...overrides,
      tuning: {
        ...base.tuning,
        ...overrides.tuning ?? {}
      }
    };
  }

  // ../core/dist/rules/packageDelayParser.js
  function convertToPs(value, unitHint) {
    const u = (unitHint ?? "").trim().toLowerCase();
    if (u === "ns")
      return value * 1e3;
    if (u === "mm")
      return value * 6.2;
    if (u === "mil")
      return value * 0.1575;
    if (u === "um" || u === "\xB5m")
      return value * 62e-4;
    return value;
  }
  function parseNumWithUnit(raw, fallbackUnit) {
    const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*(ps|ns|mm|mil|um|µm)?$/i);
    if (!m)
      return null;
    const val = Number(m[1]);
    if (!Number.isFinite(val))
      return null;
    return Number(convertToPs(val, m[2] ?? fallbackUnit).toFixed(3));
  }
  function parsePackageDelayTable(rawText, options) {
    const trimmed = rawText.trim();
    const warnings = [];
    const delaysPs = {};
    const defaultDes = options?.defaultDesignator?.trim();
    if (!trimmed) {
      return { delaysPs, entriesCount: 0, detectedFormat: "text", warnings: ["Empty input"] };
    }
    if (trimmed.startsWith("{")) {
      const parsed = JSON.parse(trimmed);
      for (const [k, v] of Object.entries(parsed)) {
        const key = k.trim();
        if (!key)
          continue;
        if (typeof v === "number" && Number.isFinite(v)) {
          delaysPs[key] = Number(v.toFixed(3));
        } else if (typeof v === "string") {
          const ps = parseNumWithUnit(v);
          if (ps !== null)
            delaysPs[key] = ps;
        }
      }
      return {
        delaysPs,
        entriesCount: Object.keys(delaysPs).length,
        detectedFormat: "json",
        warnings
      };
    }
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0 && !l.startsWith("#") && !l.startsWith("//"));
    if (lines.length === 0) {
      return { delaysPs, entriesCount: 0, detectedFormat: "text", warnings: ["No data lines found"] };
    }
    const headerIdx = lines.findIndex((l) => /min\s*trace\s*delay/i.test(l) || /pin\s*number/i.test(l));
    if (headerIdx >= 0 && lines[headerIdx].includes(",")) {
      const cols = lines[headerIdx].split(",").map((c) => c.trim().toLowerCase());
      const pinNumIdx = cols.findIndex((c) => c === "pin number" || c === "pin" || c === "ball");
      const sigIdx = cols.findIndex((c) => c === "signal name" || c === "net" || c === "net name");
      const pinNameIdx = cols.findIndex((c) => c === "pin name");
      const minIdx = cols.findIndex((c) => c.includes("min trace delay") || c.includes("min delay"));
      const maxIdx = cols.findIndex((c) => c.includes("max trace delay") || c.includes("max delay"));
      const singleIdx = cols.findIndex((c) => c.includes("delay"));
      const unitHint = cols[minIdx >= 0 ? minIdx : singleIdx]?.match(/\((ps|ns|mm|mil|um)\)/i)?.[1];
      for (let i = headerIdx + 1; i < lines.length; i++) {
        const parts = lines[i].split(",").map((s) => s.trim());
        if (parts.length < 2)
          continue;
        let ps = null;
        if (minIdx >= 0 && maxIdx >= 0 && parts[minIdx] && parts[maxIdx]) {
          const a = parseNumWithUnit(parts[minIdx], unitHint);
          const b = parseNumWithUnit(parts[maxIdx], unitHint);
          if (a !== null && b !== null)
            ps = Number(((a + b) / 2).toFixed(3));
        } else if (singleIdx >= 0 && parts[singleIdx]) {
          ps = parseNumWithUnit(parts[singleIdx], unitHint);
        }
        if (ps === null)
          continue;
        if (pinNumIdx >= 0 && parts[pinNumIdx] && defaultDes) {
          delaysPs[`${defaultDes}.${parts[pinNumIdx]}`] = ps;
        } else if (pinNumIdx >= 0 && parts[pinNumIdx] && parts[pinNumIdx].includes(".")) {
          delaysPs[parts[pinNumIdx]] = ps;
        }
        for (const idx of [sigIdx, pinNameIdx]) {
          if (idx >= 0 && parts[idx] && parts[idx] !== "NC" && parts[idx] !== "-") {
            delaysPs[parts[idx]] = ps;
          }
        }
      }
      return {
        delaysPs,
        entriesCount: Object.keys(delaysPs).length,
        detectedFormat: "vivado-csv",
        warnings
      };
    }
    const isCsv = lines.some((l) => l.includes(",") || l.includes("	"));
    let colUnitHint;
    let startRow = 0;
    if (/(?:net|pin|ball|designator|signal|delay|length|ps|ns|mm)/i.test(lines[0]) && !/\d/.test(lines[0].split(/[,\t\s]+/).pop() ?? "")) {
      const unitMatch = lines[0].match(/\((ps|ns|mm|mil|um)\)|\b(ps|ns|mm|mil|um)\b/i);
      colUnitHint = unitMatch?.[1] ?? unitMatch?.[2];
      startRow = 1;
    }
    for (let i = startRow; i < lines.length; i++) {
      const parts = isCsv ? lines[i].split(/[,\t]+/).map((s) => s.trim()).filter(Boolean) : lines[i].split(/\s+/).map((s) => s.trim()).filter(Boolean);
      if (parts.length < 2)
        continue;
      if (parts.length >= 3) {
        const ps2 = parseNumWithUnit(parts[2], colUnitHint);
        if (ps2 !== null) {
          const key2 = `${parts[0]}.${parts[1]}`;
          delaysPs[key2] = ps2;
          continue;
        }
      }
      const ps = parseNumWithUnit(parts[parts.length - 1], colUnitHint);
      if (ps === null) {
        warnings.push(`Line ${i + 1} skipped: could not parse delay "${parts[parts.length - 1]}"`);
        continue;
      }
      let key = parts[0];
      if (defaultDes && /^[A-Z]{1,2}\d{1,2}$/i.test(key) && !key.includes(".")) {
        key = `${defaultDes}.${key}`;
      }
      delaysPs[key] = ps;
    }
    return {
      delaysPs,
      entriesCount: Object.keys(delaysPs).length,
      detectedFormat: isCsv ? "csv" : "text",
      warnings
    };
  }

  // ../core/dist/geometry/geom.js
  function dist2D(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }
  function dot2D(ax, ay, bx, by) {
    return ax * bx + ay * by;
  }
  function cross2D(ax, ay, bx, by) {
    return ax * by - ay * bx;
  }
  function midpoint2D(a, b) {
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
  function pointToSegmentDistance(p, a, b) {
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
  function segmentsIntersect(a1, a2, b1, b2) {
    const d1 = cross2D(b2.x - b1.x, b2.y - b1.y, a1.x - b1.x, a1.y - b1.y);
    const d2 = cross2D(b2.x - b1.x, b2.y - b1.y, a2.x - b1.x, a2.y - b1.y);
    const d3 = cross2D(a2.x - a1.x, a2.y - a1.y, b1.x - a1.x, b1.y - a1.y);
    const d4 = cross2D(a2.x - a1.x, a2.y - a1.y, b2.x - a1.x, b2.y - a1.y);
    if ((d1 > 0 && d2 < 0 || d1 < 0 && d2 > 0) && (d3 > 0 && d4 < 0 || d3 < 0 && d4 > 0)) {
      return true;
    }
    const eps = 1e-6;
    if (Math.abs(d1) < eps && onSegment(a1, b1, b2))
      return true;
    if (Math.abs(d2) < eps && onSegment(a2, b1, b2))
      return true;
    if (Math.abs(d3) < eps && onSegment(b1, a1, a2))
      return true;
    if (Math.abs(d4) < eps && onSegment(b2, a1, a2))
      return true;
    return false;
  }
  function onSegment(p, a, b) {
    const eps = 1e-6;
    return p.x >= Math.min(a.x, b.x) - eps && p.x <= Math.max(a.x, b.x) + eps && p.y >= Math.min(a.y, b.y) - eps && p.y <= Math.max(a.y, b.y) + eps;
  }
  function segmentToSegmentDistance(a1, a2, b1, b2) {
    if (segmentsIntersect(a1, a2, b1, b2))
      return 0;
    return Math.min(pointToSegmentDistance(a1, b1, b2).distance, pointToSegmentDistance(a2, b1, b2).distance, pointToSegmentDistance(b1, a1, a2).distance, pointToSegmentDistance(b2, a1, a2).distance);
  }
  function parallelOverlapMetrics(a1, a2, b1, b2, maxAngleDeg = 12) {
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
    const minCos = Math.cos(maxAngleDeg * Math.PI / 180);
    if (cosTheta < minCos) {
      return { isParallel: false, parallelLengthMil: 0, centerSpacingMil: Infinity, overlapMidpoint: a1 };
    }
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
      overlapMidpoint: midpoint2D(ptOnA, dToB.closest)
    };
  }
  function pointInRing(pt, ring) {
    if (ring.length < 3)
      return false;
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i].x;
      const yi = ring[i].y;
      const xj = ring[j].x;
      const yj = ring[j].y;
      if (pointToSegmentDistance(pt, ring[j], ring[i]).distance < 0.05) {
        return true;
      }
      const intersect = yi > pt.y !== yj > pt.y && pt.x < (xj - xi) * (pt.y - yi) / (yj - yi + 1e-15) + xi;
      if (intersect)
        inside = !inside;
    }
    return inside;
  }
  function pointInPolygon(pt, poly) {
    if (!pointInRing(pt, poly.points))
      return false;
    if (poly.holes) {
      for (const hole of poly.holes) {
        if (pointInRing(pt, hole))
          return false;
      }
    }
    return true;
  }
  function polygonBBox(poly) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of poly.points) {
      if (p.x < minX)
        minX = p.x;
      if (p.y < minY)
        minY = p.y;
      if (p.x > maxX)
        maxX = p.x;
      if (p.y > maxY)
        maxY = p.y;
    }
    return { minX, minY, maxX, maxY };
  }
  function bboxOverlaps(a, b, pad = 0) {
    return !(a.maxX + pad < b.minX || a.minX - pad > b.maxX || a.maxY + pad < b.minY || a.minY - pad > b.maxY);
  }
  function segmentBBox(a, b, pad = 0) {
    return {
      minX: Math.min(a.x, b.x) - pad,
      minY: Math.min(a.y, b.y) - pad,
      maxX: Math.max(a.x, b.x) + pad,
      maxY: Math.max(a.y, b.y) + pad
    };
  }

  // ../core/dist/physics/stackup.js
  var DEFAULT_FR4_ER = 4.2;
  var DEFAULT_OUTER_COPPER_MIL = 1.378;
  var DEFAULT_INNER_COPPER_MIL = 0.689;
  var DEFAULT_PREPREG_MIL = 4.5;
  function calcMicrostrip(widthMil, heightMil, copperThicknessMil, er) {
    const w = Math.max(widthMil, 1);
    const h = Math.max(heightMil, 1);
    const t = Math.max(copperThicknessMil, 0.2);
    const wEff = w + t / Math.PI * (1 + Math.log(2 * h / t));
    const u = wEff / h;
    const a = 1 + 1 / 49 * Math.log((u ** 4 + (u / 52) ** 2) / (u ** 4 + 0.432)) + 1 / 18.7 * Math.log(1 + (u / 18.1) ** 3);
    const b = 0.564 * ((er - 0.9) / (er + 3)) ** 0.053;
    const erEff = (er + 1) / 2 + (er - 1) / 2 * (1 + 10 / u) ** (-a * b);
    const fu = 6 + (2 * Math.PI - 6) * Math.exp(-((30.666 / u) ** 0.7528));
    const z0FreeSpace = 60 * Math.log(fu / u + Math.sqrt(1 + (2 / u) ** 2));
    const z0Ohm = z0FreeSpace / Math.sqrt(erEff);
    const erEffWithMask = erEff + 0.12;
    const delayPsPerMil = Math.sqrt(erEffWithMask) / C0_MIL_PER_PS;
    return {
      z0Ohm: Number(z0Ohm.toFixed(2)),
      erEffective: Number(erEffWithMask.toFixed(3)),
      delayPsPerMil: Number(delayPsPerMil.toFixed(5))
    };
  }
  function calcStripline(widthMil, h1Mil, h2Mil, copperThicknessMil, er) {
    const w = Math.max(widthMil, 1);
    const h1 = Math.max(h1Mil, 1);
    const h2 = Math.max(h2Mil, 1);
    const t = Math.max(copperThicknessMil, 0.2);
    const b = h1 + h2 + t;
    const hMin = Math.min(h1, h2);
    const hMax = Math.max(h1, h2);
    const asymmetry = Math.min(0.45, Math.abs(hMax - hMin) / (2 * b));
    const bEff = b * (1 - 0.55 * asymmetry);
    const denom = 0.67 * Math.PI * (0.8 * w + t);
    const ratio = Math.max(1.15, 4 * bEff / denom);
    const z0Ohm = 60 / Math.sqrt(er) * Math.log(ratio);
    const delayPsPerMil = Math.sqrt(er) / C0_MIL_PER_PS;
    return {
      z0Ohm: Number(z0Ohm.toFixed(2)),
      erEffective: Number(er.toFixed(3)),
      delayPsPerMil: Number(delayPsPerMil.toFixed(5))
    };
  }
  function calcDifferentialImpedance(z0Ohm, spacingMil, structure, dielectricHeightMil, totalPlaneSpacingMil) {
    const s = Math.max(spacingMil, 1);
    if (structure === "microstrip") {
      const h = Math.max(dielectricHeightMil, 1);
      const zDiff2 = 2 * z0Ohm * (1 - 0.48 * Math.exp(-0.96 * (s / h)));
      return Number(zDiff2.toFixed(2));
    }
    const b = Math.max(totalPlaneSpacingMil ?? dielectricHeightMil * 2.2, 2);
    const zDiff = 2 * z0Ohm * (1 - 0.347 * Math.exp(-2.9 * (s / b)));
    return Number(zDiff.toFixed(2));
  }
  function calcViaDelayAndStub(stackup, activeLayers) {
    const sorted = [...stackup.layers].sort((a, b) => a.zIndex - b.zIndex);
    const layerZCenter = /* @__PURE__ */ new Map();
    let zCursor = 0;
    let erWeightedSum = 0;
    let dielectricSum = 0;
    for (const layer of sorted) {
      const mid = zCursor + layer.thicknessMil / 2;
      if (layer.kind === "copper") {
        layerZCenter.set(layer.layerId, mid);
      } else if (layer.kind === "dielectric") {
        erWeightedSum += (layer.permittivity || DEFAULT_FR4_ER) * layer.thicknessMil;
        dielectricSum += layer.thicknessMil;
      }
      zCursor += layer.thicknessMil;
    }
    const totalThickness = stackup.totalThicknessMil > 0 ? stackup.totalThicknessMil : Math.max(zCursor, 62.99);
    const avgEr = dielectricSum > 0 ? erWeightedSum / dielectricSum : DEFAULT_FR4_ER;
    const zs = activeLayers.map((id) => layerZCenter.get(id)).filter((z) => z !== void 0);
    if (zs.length < 2) {
      const zStart = zs[0] ?? 0;
      const approxSpan = totalThickness * 0.45;
      const stub = Math.max(0, totalThickness - (zStart + approxSpan));
      const barrelDelayPs2 = approxSpan * Math.sqrt(avgEr) / C0_MIL_PER_PS + 3.5;
      const resonanceGhz = stub > 1 ? C0_MIL_PER_PS * 1e3 / (4 * stub * Math.sqrt(avgEr)) : 99.9;
      return {
        delayPs: Number(barrelDelayPs2.toFixed(2)),
        stubLengthMil: Number(stub.toFixed(2)),
        stubResonanceGhz: Number(Math.min(99.9, resonanceGhz).toFixed(2))
      };
    }
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const signalSpanMil = Math.max(1, maxZ - minZ);
    const stubLengthMil = Math.max(minZ, Math.max(0, totalThickness - maxZ));
    const barrelDelayPs = signalSpanMil * Math.sqrt(avgEr) / C0_MIL_PER_PS + 3;
    const stubResonanceGhz = stubLengthMil > 2 ? C0_MIL_PER_PS * 1e3 / (4 * stubLengthMil * Math.sqrt(avgEr)) : 99.9;
    return {
      delayPs: Number(barrelDelayPs.toFixed(2)),
      stubLengthMil: Number(stubLengthMil.toFixed(2)),
      stubResonanceGhz: Number(Math.min(99.9, stubResonanceGhz).toFixed(2))
    };
  }
  function buildLayerPhysicsModels(stackup, nominalWidthByLayer, observedCopperLayers) {
    const sorted = [...stackup.layers].sort((a, b) => a.zIndex - b.zIndex);
    const copperLayers = sorted.filter((l) => l.kind === "copper");
    const models = /* @__PURE__ */ new Map();
    const hasObservedInner = (observedCopperLayers ?? []).some((id) => id >= 15 && id <= 44);
    const observedInnerCount = (observedCopperLayers ?? []).filter((id) => id >= 15 && id <= 44).length;
    const dielectricLayers = sorted.filter((l) => l.kind === "dielectric");
    const hasPlaceholderDielectric = copperLayers.length >= 4 && (dielectricLayers.length === 0 || dielectricLayers.every((d) => d.thicknessMil <= 0) || dielectricLayers.some((d) => d.thicknessMil > 0 && d.thicknessMil < 1.5));
    if (copperLayers.length === 0 || copperLayers.length <= 2 && hasObservedInner || hasPlaceholderDielectric) {
      const is8Layer = copperLayers.length >= 8 || observedInnerCount >= 5 || (observedCopperLayers ?? []).some((id) => id >= 19);
      const is6Layer = !is8Layer && (copperLayers.length >= 6 || observedInnerCount >= 3 || (observedCopperLayers ?? []).some((id) => id >= 17));
      const wTop = nominalWidthByLayer?.get(1) ?? (is8Layer ? 5.5 : is6Layer ? 8.5 : 7);
      const wBot = nominalWidthByLayer?.get(2) ?? (is8Layer ? 5.5 : is6Layer ? 8.5 : 7);
      const fallback = is8Layer ? [
        buildSingleModel(1, "TopLayer (JLC 8L-3313)", "microstrip", [15], 3.3, void 0, 1.378, 4.1, wTop),
        buildSingleModel(15, "InnerLayer1_GND", "stripline", [1, 16], 3.3, 6.5, 0.689, 4.1, nominalWidthByLayer?.get(15) ?? 4.7),
        buildSingleModel(16, "InnerLayer2_SIG/PWR", "stripline", [15, 17], 4.5, 9.5, 0.689, 4.1, nominalWidthByLayer?.get(16) ?? 4.7),
        buildSingleModel(17, "InnerLayer3_SIG", "stripline", [15, 18], 4.5, 10.5, 0.689, 4.1, nominalWidthByLayer?.get(17) ?? 4.7),
        buildSingleModel(18, "InnerLayer4_GND", "stripline", [17, 19], 4.5, 10.5, 0.689, 4.1, nominalWidthByLayer?.get(18) ?? 4.7),
        buildSingleModel(19, "InnerLayer5_SIG", "stripline", [18, 20], 4.5, 10.5, 0.689, 4.1, nominalWidthByLayer?.get(19) ?? 4.7),
        buildSingleModel(20, "InnerLayer6_GND", "stripline", [19, 2], 6.5, 3.3, 0.689, 4.1, nominalWidthByLayer?.get(20) ?? 4.7),
        buildSingleModel(2, "BottomLayer (JLC 8L-3313)", "microstrip", [20], 3.3, void 0, 1.378, 4.1, wBot)
      ] : is6Layer ? [
        buildSingleModel(1, "TopLayer (JLC 6L-3313)", "microstrip", [15], 3.8, void 0, 1.378, 4.1, wTop),
        buildSingleModel(15, "InnerLayer1_GND", "stripline", [1, 16], 3.8, 5.2, 0.689, 4.1, nominalWidthByLayer?.get(15) ?? 5.5),
        buildSingleModel(16, "InnerLayer2_SIG", "stripline", [15, 17], 4.5, 4.5, 0.689, 4.1, nominalWidthByLayer?.get(16) ?? 6),
        buildSingleModel(17, "InnerLayer3_GND", "stripline", [16, 18], 4.5, 5.2, 0.689, 4.1, nominalWidthByLayer?.get(17) ?? 5.5),
        buildSingleModel(18, "InnerLayer4_PWR", "stripline", [17, 2], 5.2, 3.8, 0.689, 4.1, nominalWidthByLayer?.get(18) ?? 5.5),
        buildSingleModel(2, "BottomLayer (JLC 6L-3313)", "microstrip", [18], 3.8, void 0, 1.378, 4.1, wBot)
      ] : [
        buildSingleModel(1, "TopLayer (JLC 4L-3313)", "microstrip", [15], 3.9, void 0, 1.378, 4.2, wTop),
        buildSingleModel(15, "InnerLayer1_GND", "stripline", [16], 3.9, 47, 0.689, 4.2, nominalWidthByLayer?.get(15) ?? 5.5),
        buildSingleModel(16, "InnerLayer2_PWR", "stripline", [15], 47, 3.9, 0.689, 4.2, nominalWidthByLayer?.get(16) ?? 5.5),
        buildSingleModel(2, "BottomLayer (JLC 4L-3313)", "microstrip", [16], 3.9, void 0, 1.378, 4.2, wBot)
      ];
      for (const m of fallback)
        models.set(m.layerId, m);
      return models;
    }
    const dielectricBetween = (idxA, idxB) => {
      const lo = Math.min(idxA, idxB);
      const hi = Math.max(idxA, idxB);
      let h = 0;
      let erSum = 0;
      for (let i = lo + 1; i < hi; i++) {
        const layer = sorted[i];
        if (layer.kind === "dielectric") {
          const thick = layer.thicknessMil > 0 ? layer.thicknessMil : DEFAULT_PREPREG_MIL;
          const er = layer.permittivity > 1 ? layer.permittivity : DEFAULT_FR4_ER;
          h += thick;
          erSum += thick * er;
        }
      }
      if (h <= 0) {
        return { hMil: DEFAULT_PREPREG_MIL, er: DEFAULT_FR4_ER };
      }
      return { hMil: h, er: erSum / h };
    };
    const copperIndices = copperLayers.map((c) => sorted.indexOf(c));
    for (let ci = 0; ci < copperLayers.length; ci++) {
      const layer = copperLayers[ci];
      const sIdx = copperIndices[ci];
      const isOuter = ci === 0 || ci === copperLayers.length - 1;
      const nominalWidth = nominalWidthByLayer?.get(layer.layerId) ?? (isOuter ? 6 : 5);
      const copperThick = layer.thicknessMil > 0 ? layer.thicknessMil : isOuter ? DEFAULT_OUTER_COPPER_MIL : DEFAULT_INNER_COPPER_MIL;
      if (isOuter) {
        const refCi = ci === 0 ? Math.min(1, copperLayers.length - 1) : Math.max(0, ci - 1);
        const refLayer = copperLayers[refCi];
        const d = refCi !== ci ? dielectricBetween(sIdx, copperIndices[refCi]) : { hMil: DEFAULT_PREPREG_MIL, er: DEFAULT_FR4_ER };
        models.set(layer.layerId, buildSingleModel(layer.layerId, layer.layerName, "microstrip", refCi !== ci ? [refLayer.layerId] : [], d.hMil, void 0, copperThick, d.er, nominalWidth));
      } else {
        const upperRef = copperLayers[ci - 1];
        const lowerRef = copperLayers[ci + 1];
        const dUp = dielectricBetween(copperIndices[ci - 1], sIdx);
        const dLo = dielectricBetween(sIdx, copperIndices[ci + 1]);
        const avgEr = (dUp.er * dUp.hMil + dLo.er * dLo.hMil) / Math.max(dUp.hMil + dLo.hMil, 1);
        models.set(layer.layerId, buildSingleModel(layer.layerId, layer.layerName, "stripline", [upperRef.layerId, lowerRef.layerId], dLo.hMil, dUp.hMil, copperThick, avgEr, nominalWidth));
      }
    }
    return models;
  }
  function buildSingleModel(layerId, layerName, structure, referenceLayerIds, h1Mil, h2Mil, copperThicknessMil, erBulk, nominalWidthMil) {
    const res = structure === "microstrip" ? calcMicrostrip(nominalWidthMil, h1Mil, copperThicknessMil, erBulk) : calcStripline(nominalWidthMil, h1Mil, h2Mil ?? h1Mil, copperThicknessMil, erBulk);
    return {
      layerId,
      layerName,
      structure,
      referenceLayerIds,
      dielectricHeightMil: Number(h1Mil.toFixed(3)),
      dielectricHeightUpperMil: h2Mil !== void 0 ? Number(h2Mil.toFixed(3)) : void 0,
      copperThicknessMil: Number(copperThicknessMil.toFixed(3)),
      erBulk: Number(erBulk.toFixed(3)),
      erEffective: res.erEffective,
      propagationDelayPsPerMil: res.delayPsPerMil,
      velocityMilPerPs: Number((1 / res.delayPsPerMil).toFixed(4)),
      nominalWidthMil: Number(nominalWidthMil.toFixed(2)),
      nominalZ0Ohm: res.z0Ohm
    };
  }
  function calcTraceImpedanceOnLayer(model, widthMil) {
    if (model.structure === "microstrip") {
      return calcMicrostrip(widthMil, model.dielectricHeightMil, model.copperThicknessMil, model.erBulk).z0Ohm;
    }
    return calcStripline(widthMil, model.dielectricHeightMil, model.dielectricHeightUpperMil ?? model.dielectricHeightMil, model.copperThicknessMil, model.erBulk).z0Ohm;
  }
  function solveTargetWidthForLayer(model, targetZ0Ohm) {
    let lo = 2.5;
    let hi = 32;
    for (let i = 0; i < 36; i++) {
      const mid = (lo + hi) / 2;
      const z0 = calcTraceImpedanceOnLayer(model, mid);
      if (z0 > targetZ0Ohm)
        lo = mid;
      else
        hi = mid;
    }
    const widthMil = Number(((lo + hi) / 2).toFixed(2));
    const actualZ0Ohm = calcTraceImpedanceOnLayer(model, widthMil);
    return {
      widthMil,
      widthMm: Number((widthMil * MIL_TO_MM).toFixed(3)),
      actualZ0Ohm
    };
  }
  function calcSegmentDelayPs(model, lengthMil, widthMil) {
    if (!model) {
      return lengthMil * 0.165;
    }
    if (model.structure === "microstrip" && widthMil && Math.abs(widthMil - model.nominalWidthMil) > 0.5) {
      const res = calcMicrostrip(widthMil, model.dielectricHeightMil, model.copperThicknessMil, model.erBulk);
      return lengthMil * res.delayPsPerMil;
    }
    return lengthMil * model.propagationDelayPsPerMil;
  }

  // ../core/dist/physics/jlcStackups.js
  var JLC_STACKUP_PRESETS = {
    "JLC04161H-7628": {
      id: "JLC04161H-7628",
      name: "\u5609\u7ACB\u521B 4 \u5C42 7628 \u7ECF\u6D4E\u963B\u6297\u53E0\u5C42 (1.6mm)",
      layers: 4,
      thicknessMm: 1.6,
      minTraceSpaceMil: 3.5,
      minViaHolePadMm: "0.15 / 0.30 mm",
      note: "\u6027\u4EF7\u6BD4\u6700\u9AD8\uFF0C7628 \u4ECB\u8D28\u8F83\u539A\uFF080.21mm\uFF09\uFF0C\u9002\u5408 DDR3-1333/1600 \u975E\u6781\u7AEF\u9AD8\u5BC6 BGA \u677F\u3002",
      signalLayers: [
        {
          layerName: "Top / Bottom (L1, L4)",
          structure: "microstrip",
          referenceLayers: "L2 GND / L3 PWR",
          h1Mil: 8.28,
          copperMil: 1.378,
          er: 4.6
        }
      ]
    },
    "JLC04161H-3313": {
      id: "JLC04161H-3313",
      name: "\u5609\u7ACB\u521B 4 \u5C42 3313 \u8584\u4ECB\u8D28\u963B\u6297\u53E0\u5C42 (1.6mm)",
      layers: 4,
      thicknessMm: 1.6,
      minTraceSpaceMil: 3.5,
      minViaHolePadMm: "0.15 / 0.30 mm",
      note: "\u5916\u5C42\u4ECB\u8D28\u4EC5 0.10mm\uFF0C50\u03A9 \u7EBF\u5BBD\u7EA6 5.5~6.0mil\uFF0C\u5927\u5E45\u8282\u7701 BGA \u6247\u51FA\u4E0E\u7ED5\u7EBF\u7A7A\u95F4\uFF01",
      signalLayers: [
        {
          layerName: "Top / Bottom (L1, L4)",
          structure: "microstrip",
          referenceLayers: "L2 GND / L3 PWR",
          h1Mil: 3.92,
          copperMil: 1.378,
          er: 4.05
        }
      ]
    },
    "JLC06161H-3313": {
      id: "JLC06161H-3313",
      name: "\u5609\u7ACB\u521B 6 \u5C42 3313 \u9AD8\u901F DDR4/LPDDR4X \u9996\u9009\u53E0\u5C42 (1.6mm)",
      layers: 6,
      thicknessMm: 1.6,
      minTraceSpaceMil: 3.5,
      minViaHolePadMm: "0.15 / 0.28 mm",
      note: "\u63A8\u8350 SIG-GND-SIG-SIG-GND-SIG \u7ED3\u6784\uFF0CL1/L6 \u5FAE\u5E26\u7EBF + L3/L4 \u5E26\u72B6\u7EBF\u53CC\u9AD8\u901F\u901A\u9053\uFF0CDDR4/LPDDR4X \u4E3B\u529B\u65B9\u6848\u3002",
      signalLayers: [
        {
          layerName: "Top / Bottom (L1, L6)",
          structure: "microstrip",
          referenceLayers: "L2 GND / L5 GND",
          h1Mil: 3.92,
          copperMil: 1.378,
          er: 4.05
        },
        {
          layerName: "Inner Sig (L3, L4)",
          structure: "stripline",
          referenceLayers: "L2 GND + L5 GND",
          h1Mil: 3.92,
          h2Mil: 15.75,
          copperMil: 0.689,
          er: 4.05
        }
      ]
    },
    "JLC08161H-3313": {
      id: "JLC08161H-3313",
      name: "\u5609\u7ACB\u521B 8 \u5C42 3313 \u9AD8\u5BC6 SoM \u53E0\u5C42 (1.6mm)",
      layers: 8,
      thicknessMm: 1.6,
      minTraceSpaceMil: 3.5,
      minViaHolePadMm: "0.15 / 0.28 mm",
      note: "\u9002\u5408 Zynq / RK3588 / i.MX8MP / DDR5 \u6838\u5FC3\u677F\uFF0C\u5185\u5C42\u5168\u5C4F\u853D\u5E26\u72B6\u7EBF\u4E32\u6270\u6781\u4F4E\u3001\u53C2\u8003\u5E73\u9762\u65E0\u8DE8\u5206\u5272\u3002",
      signalLayers: [
        {
          layerName: "Top / Bottom (L1, L8)",
          structure: "microstrip",
          referenceLayers: "L2 GND / L7 GND",
          h1Mil: 3.92,
          copperMil: 1.378,
          er: 4.05
        },
        {
          layerName: "Inner Sig (L3, L6)",
          structure: "stripline",
          referenceLayers: "L2 GND + L4/L5 PWR/GND",
          h1Mil: 3.92,
          h2Mil: 7.87,
          copperMil: 0.689,
          er: 4.05
        }
      ]
    }
  };
  function evalLayerZ0(layer, widthMil) {
    if (layer.structure === "microstrip") {
      return calcMicrostrip(widthMil, layer.h1Mil, layer.copperMil, layer.er);
    }
    return calcStripline(widthMil, layer.h1Mil, layer.h2Mil ?? layer.h1Mil * 2, layer.copperMil, layer.er);
  }
  function solveWidthForSingleEnded(layer, targetZ0Ohm) {
    let lo = 2.5;
    let hi = 32;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const { z0Ohm } = evalLayerZ0(layer, mid);
      if (z0Ohm > targetZ0Ohm)
        lo = mid;
      else
        hi = mid;
    }
    const widthMil = Number(((lo + hi) / 2).toFixed(2));
    const finalEval = evalLayerZ0(layer, widthMil);
    return {
      widthMil,
      actualZ0Ohm: finalEval.z0Ohm,
      delayPsPerMil: finalEval.delayPsPerMil
    };
  }
  function solveWidthForDifferential(layer, targetZdiffOhm, spacingMil) {
    const bTotal = layer.structure === "stripline" ? layer.h1Mil + (layer.h2Mil ?? layer.h1Mil * 2) + layer.copperMil : void 0;
    let lo = 2.5;
    let hi = 24;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const { z0Ohm } = evalLayerZ0(layer, mid);
      const zDiff = calcDifferentialImpedance(z0Ohm, spacingMil, layer.structure, layer.h1Mil, bTotal);
      if (zDiff > targetZdiffOhm)
        lo = mid;
      else
        hi = mid;
    }
    const widthMil = Number(((lo + hi) / 2).toFixed(2));
    const finalEval = evalLayerZ0(layer, widthMil);
    const actualZdiffOhm = calcDifferentialImpedance(finalEval.z0Ohm, spacingMil, layer.structure, layer.h1Mil, bTotal);
    return {
      widthMil,
      spacingMil: Number(spacingMil.toFixed(2)),
      actualZdiffOhm,
      delayPsPerMil: finalEval.delayPsPerMil
    };
  }
  function solveJlcImpedanceWidth(stackupId, targetZ0Ohm = 50, targetZdiffOhm = 100, preferredDiffSpacingMil = 5) {
    const stackup = JLC_STACKUP_PRESETS[stackupId];
    if (!stackup) {
      throw new Error(`Unknown JLCPCB stackup ID: ${stackupId}`);
    }
    const spacing = Math.max(stackup.minTraceSpaceMil, preferredDiffSpacingMil);
    const recommendations = stackup.signalLayers.map((layer) => {
      const se = solveWidthForSingleEnded(layer, targetZ0Ohm);
      const diff = solveWidthForDifferential(layer, targetZdiffOhm, spacing);
      return {
        layerName: layer.layerName,
        structure: layer.structure,
        referenceLayers: layer.referenceLayers,
        singleEnded: {
          targetZ0Ohm,
          widthMil: se.widthMil,
          widthMm: Number((se.widthMil * MIL_TO_MM).toFixed(3)),
          actualZ0Ohm: se.actualZ0Ohm,
          delayPsPerMil: se.delayPsPerMil
        },
        differential: {
          targetZdiffOhm,
          widthMil: diff.widthMil,
          widthMm: Number((diff.widthMil * MIL_TO_MM).toFixed(3)),
          spacingMil: diff.spacingMil,
          spacingMm: Number((diff.spacingMil * MIL_TO_MM).toFixed(3)),
          actualZdiffOhm: diff.actualZdiffOhm,
          delayPsPerMil: diff.delayPsPerMil
        }
      };
    });
    return { stackup, recommendations };
  }

  // ../core/dist/topology/extractor.js
  var SNAP_TOLERANCE_MIL = 2;
  function classifyDdrNet(rawNet) {
    const net = rawNet.trim();
    if (!net)
      return { net, groupKind: "OTHER", isDdr: false };
    const slashIdx = net.lastIndexOf("/");
    const sheetPath = slashIdx >= 0 ? net.slice(0, slashIdx).toUpperCase() : "";
    const leafRaw = slashIdx >= 0 ? net.slice(slashIdx + 1) : net;
    const sheetHasDdrContext = /(DDR[2345]?|LPDDR[345]?X?|DRAM\d*|SDRAM)/i.test(sheetPath);
    const leafNoAlias = leafRaw.replace(/\\+(?:AP|~?\{?BC\}?|~?\{?WE\}?|~?\{?CAS\}?|~?\{?RAS\}?|NC)$/i, "");
    const leafNorm = leafNoAlias.replace(/~\{([^}]+)\}/g, "$1_N");
    const upper = leafNorm.toUpperCase();
    if (/^(GND|AGND|DGND|PGND|VSS|VDD|VDDQ|VTT|VPP|VCC|3V3|5V|1V2|1V35|1V5|1V8|2V5|NC|N\/C)$/i.test(upper) || /(^|_)(GND|VSS|VDD|VDDQ|VPP|VCC|VTT|VRN|VRP|ZQ\d*|ZQPAD|PRESENCE)(_|$)/i.test(upper) || /^(IO_L\d+|SD\d+_|ETH_|USB_|SAI\d*_|ECSPI\d*_|UART\d*_|SPI\d*_|QSPI_|HR_|HDMI\d*_|PCIE_|RGMII_|FPDI_|JTAG_|FLASH_|I2C\d*_|PS_CLK|PS_MIO|NET-\(|UNCONNECTED-)/i.test(upper)) {
      return { net, groupKind: "OTHER", isDdr: false };
    }
    if (/_T$/i.test(upper) && !/(?:DQS\d*|CLK\d*|CK\d*)(?:[_-][AB01])?_T$/i.test(upper)) {
      return { net, groupKind: "OTHER", isDdr: false };
    }
    const hasExplicitDdrPrefix = sheetHasDdrContext || /(^|_)(DDR[2345]?|LPDDR[345]?X?|DRAM\d*|SDRAM|MEM)(_|\b)/i.test(upper);
    let stripped = upper.replace(/^(?:PS_)?(LPDDR[345]?X?|DDR[2345]?|DRAM\d*|SDRAM|MEM)[_-]?/i, "").replace(/^S(?=DQS\d*)/i, "").replace(/^SD(?=CLK\d*|CK\d*|BA\d|CKE\d*|WE)/i, "");
    let channel;
    const chPrefix = stripped.match(/^(?:CH|CHANNEL|SUB|SC)[_-]?([AB01])[_-](.+)$/i);
    if (chPrefix) {
      channel = chPrefix[1].toUpperCase();
      stripped = chPrefix[2];
    } else {
      const chMid = stripped.match(/^(.+?)[_-]([AB])([_-][PNTCB]|\+|-|#)?$/i);
      if (chMid && hasExplicitDdrPrefix && /^(?:DQ\d*|DQS\d*|DMI\d*|DM\d*|CA\d+|CK\d*|CLK\d*|CS\d*|CKE\d*)$/i.test(chMid[1])) {
        channel = chMid[2].toUpperCase();
        stripped = `${chMid[1]}${chMid[3] ?? ""}`;
      }
    }
    const chTag = channel ? `_CH${channel}` : "";
    const channelLaneOffset = channel === "B" || channel === "1" ? 2 : 0;
    const parseDiffPolarity = (s) => {
      if (/(?:_P|\+|_T|_DP)$/i.test(s)) {
        return { polarity: "P", base: s.replace(/(?:_P|\+|_T|_DP)$/i, "") };
      }
      if (/(?:_N|-|#|\b_C|_DN|_B)$/i.test(s) || /_C$/i.test(s) || /#$/.test(s)) {
        return { polarity: "N", base: s.replace(/(?:_N|-|#|_C|_DN|_B)$/i, "") };
      }
      return { base: s };
    };
    if (/^VREF(CA|DQ|\d*)?$/i.test(stripped) && hasExplicitDdrPrefix) {
      return { net, groupKind: "VREF", isDdr: true };
    }
    const dqsMatch = stripped.match(/^(?:([LU])?DQS(\d*))(_?[PNTCB]|\+|-|#)?$/i);
    if (dqsMatch) {
      const lu = dqsMatch[1]?.toUpperCase();
      const numStr = dqsMatch[2];
      let lane = 0;
      if (numStr && numStr.length > 0) {
        lane = parseInt(numStr, 10);
      } else if (lu === "U") {
        lane = 1;
      } else {
        lane = 0;
      }
      const { polarity } = parseDiffPolarity(stripped);
      const resolvedPol = polarity ?? "P";
      const effectiveLane = lane < 2 && channelLaneOffset > 0 ? lane + channelLaneOffset : lane;
      return {
        net,
        groupKind: "DQS",
        channel,
        byteLane: effectiveLane,
        diffPolarity: resolvedPol,
        diffPairName: `DDR${chTag}_DQS${lane}`,
        isDdr: true
      };
    }
    if (/^(?:CK_?E|CKE)(\d*)$/i.test(stripped) && (hasExplicitDdrPrefix || /^CKE\d*$/i.test(stripped))) {
      return { net, groupKind: "CTRL", channel, isDdr: true };
    }
    const clkMatch = stripped.match(/^(?:CLK|CK)(\d*)(_?[PNTCB]|\+|-|#)?$/i);
    if (clkMatch && (hasExplicitDdrPrefix || /^CK\d*(_?[PNTC]|\+|-|#)$/i.test(stripped))) {
      const idx = clkMatch[1] || "0";
      const { polarity } = parseDiffPolarity(stripped);
      const resolvedPol = polarity ?? "P";
      return {
        net,
        groupKind: "CLK",
        channel,
        bitIndex: parseInt(idx, 10),
        diffPolarity: resolvedPol,
        diffPairName: `DDR${chTag}_CLK${idx}`,
        isDdr: true
      };
    }
    const cbMatch = stripped.match(/^CB(\d)$/i);
    if (cbMatch) {
      const bit = parseInt(cbMatch[1], 10);
      return {
        net,
        groupKind: "DQ",
        channel,
        bitIndex: 64 + bit,
        byteLane: 8,
        isDdr: true
      };
    }
    const dqMatch = stripped.match(/^(?:DQ|DATA)(\d{1,2})$/i) || (hasExplicitDdrPrefix ? stripped.match(/^D(\d{1,2})$/i) : null);
    if (dqMatch) {
      const bit = parseInt(dqMatch[1], 10);
      if (bit >= 0 && bit <= 71) {
        const baseLane = Math.floor(bit / 8);
        const effectiveLane = baseLane < 2 && channelLaneOffset > 0 ? baseLane + channelLaneOffset : baseLane;
        return {
          net,
          groupKind: "DQ",
          channel,
          bitIndex: bit,
          byteLane: effectiveLane,
          isDdr: true
        };
      }
    }
    const dmMatch = stripped.match(/^(?:([LU])?DM|DMI|DQM|DBI)(\d*)(?:_?[NB]|#)?$/i);
    if (dmMatch && (hasExplicitDdrPrefix || /^(?:[LU]?DM|DMI|DQM|DBI)\d*/i.test(stripped))) {
      const lu = dmMatch[1]?.toUpperCase();
      const numStr = dmMatch[2];
      const lane = numStr ? parseInt(numStr, 10) : lu === "U" ? 1 : 0;
      const effectiveLane = lane < 2 && channelLaneOffset > 0 ? lane + channelLaneOffset : lane;
      return {
        net,
        groupKind: "DM",
        channel,
        byteLane: effectiveLane,
        isDdr: true
      };
    }
    const addrMatch = stripped.match(/^(?:A|ADDR|BA|BG|CA)(\d{1,2})$/i);
    if (addrMatch && (hasExplicitDdrPrefix || /^(?:BA|BG)\d$/i.test(stripped) || /^CA\d{1,2}$/i.test(stripped) && hasExplicitDdrPrefix)) {
      const bit = parseInt(addrMatch[1], 10);
      return {
        net,
        groupKind: "ADDR",
        channel,
        bitIndex: bit,
        isDdr: true
      };
    }
    const cmdMatch = /^(?:N_?)?(RAS|CAS|WE|ACT|PAR|PARITY|ALERT)(?:_?[NB]|#)?$/i.test(stripped);
    if (cmdMatch && (hasExplicitDdrPrefix || /^(?:N_?)?(RAS|CAS|ACT|PARITY)/i.test(stripped))) {
      return { net, groupKind: "CMD", channel, isDdr: true };
    }
    const ctrlMatch = /^(?:N_?)?(CS|CKE|ODT|RST|RESET)(\d*)(?:_?[NB]|#)?$/i.test(stripped);
    if (ctrlMatch && (hasExplicitDdrPrefix || /^(?:CKE|ODT)/i.test(stripped))) {
      return { net, groupKind: "CTRL", channel, isDdr: true };
    }
    return { net, groupKind: "OTHER", isDdr: false };
  }
  function classifyAllDdrNets(snapshot) {
    const netNames = /* @__PURE__ */ new Set();
    for (const t of snapshot.tracks)
      if (t.net)
        netNames.add(t.net);
    for (const p of snapshot.pads)
      if (p.net)
        netNames.add(p.net);
    for (const v of snapshot.vias)
      if (v.net)
        netNames.add(v.net);
    const map = /* @__PURE__ */ new Map();
    for (const name of netNames) {
      map.set(name, classifyDdrNet(name));
    }
    let dqCount = 0;
    let dqsOrBankCount = 0;
    for (const cls of map.values()) {
      if (cls.groupKind === "DQ")
        dqCount++;
      if (cls.groupKind === "DQS" || cls.groupKind === "CMD" || cls.groupKind === "ADDR")
        dqsOrBankCount++;
    }
    if (dqCount >= 4 && dqsOrBankCount >= 1) {
      for (const [name, cls] of map.entries()) {
        if (cls.isDdr)
          continue;
        const leaf = name.includes("/") ? name.slice(name.lastIndexOf("/") + 1) : name;
        const leafNoAlias = leaf.replace(/\\+(?:AP|~?\{?BC\}?|~?\{?WE\}?|~?\{?CAS\}?|~?\{?RAS\}?|NC)$/i, "");
        const m = leafNoAlias.match(/^A(\d{1,2})$/i);
        if (m) {
          const bit = parseInt(m[1], 10);
          if (bit >= 0 && bit <= 17) {
            map.set(name, { net: name, groupKind: "ADDR", bitIndex: bit, isDdr: true });
          }
        }
      }
    }
    if (snapshot.existingDiffPairs) {
      for (const dp of snapshot.existingDiffPairs) {
        const pCls = map.get(dp.positiveNet);
        const nCls = map.get(dp.negativeNet);
        if (pCls && nCls) {
          pCls.diffPolarity = "P";
          pCls.diffPairName = pCls.diffPairName ?? dp.name;
          pCls.diffPartnerNet = dp.negativeNet;
          nCls.diffPolarity = "N";
          nCls.diffPairName = nCls.diffPairName ?? dp.name;
          nCls.diffPartnerNet = dp.positiveNet;
        }
      }
    }
    const byPair = /* @__PURE__ */ new Map();
    for (const cls of map.values()) {
      if (cls.isDdr && cls.diffPairName) {
        const arr = byPair.get(cls.diffPairName) ?? [];
        arr.push(cls);
        byPair.set(cls.diffPairName, arr);
      }
    }
    for (const members of byPair.values()) {
      const pos = members.find((m) => m.diffPolarity === "P");
      const neg = members.find((m) => m.diffPolarity === "N");
      if (pos && neg) {
        pos.diffPartnerNet = neg.net;
        neg.diffPartnerNet = pos.net;
      }
    }
    return map;
  }
  function classifyComponents(snapshot, netClasses) {
    const roles = /* @__PURE__ */ new Map();
    const compDdrNets = /* @__PURE__ */ new Map();
    const compAllNets = /* @__PURE__ */ new Map();
    for (const pad of snapshot.pads) {
      const des = pad.componentDesignator;
      if (!des)
        continue;
      if (!compAllNets.has(des))
        compAllNets.set(des, /* @__PURE__ */ new Set());
      if (pad.net)
        compAllNets.get(des).add(pad.net);
      const cls = netClasses.get(pad.net);
      if (cls?.isDdr) {
        if (!compDdrNets.has(des))
          compDdrNets.set(des, /* @__PURE__ */ new Set());
        compDdrNets.get(des).add(pad.net);
      }
    }
    const icCandidates = [];
    for (const comp of snapshot.components) {
      if (comp.role) {
        roles.set(comp.designator, comp.role);
        continue;
      }
      const ddrSet = compDdrNets.get(comp.designator) ?? /* @__PURE__ */ new Set();
      const allSet = compAllNets.get(comp.designator) ?? /* @__PURE__ */ new Set();
      const upperDes = comp.designator.toUpperCase();
      const upperName = `${comp.name} ${comp.footprint ?? ""}`.toUpperCase();
      const isResistor = /^(R|RN|RP)\d+/i.test(upperDes) || /RES|ARRAY|VTT/i.test(upperName);
      if (isResistor && ddrSet.size > 0) {
        const touchesVtt = [...allSet].some((n) => /(VTT|0V75|0V6|VREF_TT|DDR_TT|TERM)/i.test(n));
        if (touchesVtt || ddrSet.size >= 1) {
          roles.set(comp.designator, "termination");
          continue;
        }
      }
      if (ddrSet.size >= 3 && !isResistor) {
        const dqLanes = /* @__PURE__ */ new Set();
        let hasAddr = false;
        for (const n of ddrSet) {
          const c = netClasses.get(n);
          if (c?.byteLane !== void 0)
            dqLanes.add(c.byteLane);
          if (c?.groupKind === "ADDR" || c?.groupKind === "CMD" || c?.groupKind === "CLK")
            hasAddr = true;
        }
        icCandidates.push({ comp, ddrCount: ddrSet.size, dqLanes, hasAddr });
      } else {
        roles.set(comp.designator, "other");
      }
    }
    if (icCandidates.length > 0) {
      let controllerPicked = [...roles.values()].includes("controller");
      for (const cand of icCandidates) {
        const text = `${cand.comp.name} ${cand.comp.designator} ${cand.comp.footprint ?? ""}`.toUpperCase();
        if (/(DDR[2345]|MT41|MT40|K4B|K4A|H5TC|H5AN|NT5C|W63|IS43|DRAM|SDRAM)/i.test(text)) {
          roles.set(cand.comp.designator, "dram");
        } else if (!controllerPicked && /(SOC|MCU|CPU|FPGA|MPU|STM32|IMX|RK35|ZYNQ|AM6|T113|H616|ALLWINNER|CONTROLLER)/i.test(text)) {
          roles.set(cand.comp.designator, "controller");
          controllerPicked = true;
        }
      }
      const unresolved = icCandidates.filter((c) => !roles.has(c.comp.designator));
      unresolved.sort((a, b) => b.ddrCount - a.ddrCount || b.dqLanes.size - a.dqLanes.size);
      for (const cand of unresolved) {
        if (!controllerPicked) {
          roles.set(cand.comp.designator, "controller");
          controllerPicked = true;
        } else {
          roles.set(cand.comp.designator, "dram");
        }
      }
    }
    return roles;
  }
  function buildNetGraph(tracks, vias, pads, layerModels, viaDelayPsPerVia) {
    const nodes = [];
    const adj = [];
    const getOrAddNode = (x, y, layer, pad, via) => {
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const sameLayer = n.layer === layer || n.layer === 0 || layer === 0;
        if (sameLayer && dist2D(n, { x, y }) <= SNAP_TOLERANCE_MIL) {
          if (pad && !n.pad)
            n.pad = pad;
          if (via && !n.via)
            n.via = via;
          if (layer === 0)
            n.layer = 0;
          return i;
        }
      }
      const id = nodes.length;
      nodes.push({ id, x, y, layer, pad, via });
      adj.push([]);
      return id;
    };
    const layerPoints = /* @__PURE__ */ new Map();
    const addLayerPt = (layer, pt) => {
      const arr = layerPoints.get(layer) ?? [];
      arr.push(pt);
      layerPoints.set(layer, arr);
    };
    for (const pad of pads) {
      const nodeLayer = pad.layer === 12 ? 0 : pad.layer;
      getOrAddNode(pad.x, pad.y, nodeLayer, pad, void 0);
      addLayerPt(pad.layer, { x: pad.x, y: pad.y });
    }
    for (const via of vias) {
      getOrAddNode(via.x, via.y, 0, void 0, via);
      addLayerPt(0, { x: via.x, y: via.y });
    }
    for (const tr of tracks) {
      addLayerPt(tr.layer, tr.start);
      addLayerPt(tr.layer, tr.end);
    }
    const addUndirectedEdge = (u, v, lengthMil, delayPs, layer, trackId, isVia) => {
      if (u === v)
        return;
      adj[u].push({ to: v, lengthMil, delayPs, layer, trackId, isVia });
      adj[v].push({ to: u, lengthMil, delayPs, layer, trackId, isVia });
    };
    for (const tr of tracks) {
      const rawLen = tr.isArc && tr.arcLengthMil ? tr.arcLengthMil : dist2D(tr.start, tr.end);
      if (rawLen < 1e-4)
        continue;
      const candidates = [
        ...layerPoints.get(tr.layer) ?? [],
        ...layerPoints.get(0) ?? [],
        ...layerPoints.get(12) ?? []
      ];
      const splitTs = [0, 1];
      if (!tr.isArc) {
        for (const pt of candidates) {
          const proj = pointToSegmentDistance(pt, tr.start, tr.end);
          if (proj.distance <= SNAP_TOLERANCE_MIL && proj.t > 0.01 && proj.t < 0.99) {
            splitTs.push(proj.t);
          }
        }
      }
      splitTs.sort((a, b) => a - b);
      const uniqueTs = [];
      for (const t of splitTs) {
        if (uniqueTs.length === 0 || t - uniqueTs[uniqueTs.length - 1] > 5e-3) {
          uniqueTs.push(t);
        }
      }
      const model = layerModels.get(tr.layer);
      for (let i = 0; i < uniqueTs.length - 1; i++) {
        const t0 = uniqueTs[i];
        const t1 = uniqueTs[i + 1];
        const p0 = {
          x: tr.start.x + (tr.end.x - tr.start.x) * t0,
          y: tr.start.y + (tr.end.y - tr.start.y) * t0
        };
        const p1 = {
          x: tr.start.x + (tr.end.x - tr.start.x) * t1,
          y: tr.start.y + (tr.end.y - tr.start.y) * t1
        };
        const segLen = tr.isArc && tr.arcLengthMil ? tr.arcLengthMil * (t1 - t0) : dist2D(p0, p1);
        const segDelay = calcSegmentDelayPs(model, segLen, tr.width);
        const u = getOrAddNode(p0.x, p0.y, tr.layer);
        const v = getOrAddNode(p1.x, p1.y, tr.layer);
        addUndirectedEdge(u, v, segLen, segDelay, tr.layer, tr.id, false);
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        if ((nodes[i].layer === 0 || nodes[j].layer === 0) && dist2D(nodes[i], nodes[j]) <= SNAP_TOLERANCE_MIL) {
          addUndirectedEdge(i, j, 0, viaDelayPsPerVia * 0.5, 0, void 0, true);
        }
      }
    }
    return { nodes, adj };
  }
  function shortestPath(graph, startIdx, endIdx, viaDelayPsPerVia) {
    const n = graph.nodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prevNode = new Int32Array(n).fill(-1);
    const prevEdge = new Array(n).fill(null);
    const visited = new Uint8Array(n);
    dist[startIdx] = 0;
    for (let iter = 0; iter < n; iter++) {
      let u = -1;
      let best = Infinity;
      for (let i = 0; i < n; i++) {
        if (!visited[i] && dist[i] < best) {
          best = dist[i];
          u = i;
        }
      }
      if (u === -1 || u === endIdx)
        break;
      visited[u] = 1;
      for (const edge of graph.adj[u]) {
        const viaPenalty = graph.nodes[edge.to].via ? viaDelayPsPerVia : 0;
        const cand = dist[u] + edge.delayPs + viaPenalty;
        if (cand < dist[edge.to]) {
          dist[edge.to] = cand;
          prevNode[edge.to] = u;
          prevEdge[edge.to] = edge;
        }
      }
    }
    if (!Number.isFinite(dist[endIdx])) {
      return {
        reachable: false,
        lengthMil: 0,
        delayPs: 0,
        viaCount: 0,
        viaDelayPs: 0,
        nodePath: [],
        trackIds: [],
        layerBreakdownMil: {}
      };
    }
    const nodePath = [];
    const trackIds = /* @__PURE__ */ new Set();
    const layerBreakdownMil = {};
    let lengthMil = 0;
    let traceDelayPs = 0;
    let viaCount = 0;
    let cur = endIdx;
    while (cur !== -1) {
      nodePath.push(cur);
      if (graph.nodes[cur].via && cur !== startIdx && cur !== endIdx) {
        viaCount++;
      }
      const edge = prevEdge[cur];
      if (edge) {
        lengthMil += edge.lengthMil;
        traceDelayPs += edge.delayPs;
        if (edge.trackId)
          trackIds.add(edge.trackId);
        if (edge.layer > 0) {
          layerBreakdownMil[edge.layer] = (layerBreakdownMil[edge.layer] ?? 0) + edge.lengthMil;
        }
      }
      cur = prevNode[cur];
    }
    nodePath.reverse();
    let layerTransitions = 0;
    let lastLayer = -1;
    for (let i = 0; i < nodePath.length - 1; i++) {
      const e = graph.adj[nodePath[i]].find((ed) => ed.to === nodePath[i + 1]);
      if (e && e.layer > 0) {
        if (lastLayer > 0 && e.layer !== lastLayer)
          layerTransitions++;
        lastLayer = e.layer;
      }
    }
    const effectiveViaCount = Math.max(viaCount, layerTransitions);
    const viaDelayPs = effectiveViaCount * viaDelayPsPerVia;
    return {
      reachable: true,
      lengthMil: Number(lengthMil.toFixed(2)),
      delayPs: Number(traceDelayPs.toFixed(2)),
      viaCount: effectiveViaCount,
      viaDelayPs: Number(viaDelayPs.toFixed(2)),
      nodePath,
      trackIds: [...trackIds],
      layerBreakdownMil
    };
  }
  function extractDdrTopologies(snapshot) {
    const netClasses = classifyAllDdrNets(snapshot);
    const componentRoles = classifyComponents(snapshot, netClasses);
    const widthsByLayer = /* @__PURE__ */ new Map();
    for (const t of snapshot.tracks) {
      if (netClasses.get(t.net)?.isDdr) {
        const arr = widthsByLayer.get(t.layer) ?? [];
        arr.push(t.width);
        widthsByLayer.set(t.layer, arr);
      }
    }
    const nominalWidthByLayer = /* @__PURE__ */ new Map();
    for (const [layer, ws] of widthsByLayer) {
      ws.sort((a, b) => a - b);
      nominalWidthByLayer.set(layer, ws[Math.floor(ws.length / 2)]);
    }
    const observedCopperLayers = [
      .../* @__PURE__ */ new Set([
        ...snapshot.tracks.map((t) => t.layer),
        ...snapshot.pours.map((p) => p.layer)
      ])
    ];
    const layerPhysics = buildLayerPhysicsModels(snapshot.stackup, nominalWidthByLayer, observedCopperLayers);
    const tracksByNet = /* @__PURE__ */ new Map();
    const viasByNet = /* @__PURE__ */ new Map();
    const padsByNet = /* @__PURE__ */ new Map();
    const padsByComp = /* @__PURE__ */ new Map();
    for (const t of snapshot.tracks) {
      if (!t.net)
        continue;
      const arr = tracksByNet.get(t.net) ?? [];
      arr.push(t);
      tracksByNet.set(t.net, arr);
    }
    for (const v of snapshot.vias) {
      if (!v.net)
        continue;
      const arr = viasByNet.get(v.net) ?? [];
      arr.push(v);
      viasByNet.set(v.net, arr);
    }
    for (const p of snapshot.pads) {
      if (p.net) {
        const arr = padsByNet.get(p.net) ?? [];
        arr.push(p);
        padsByNet.set(p.net, arr);
      }
      if (p.componentDesignator) {
        const arr = padsByComp.get(p.componentDesignator) ?? [];
        arr.push(p);
        padsByComp.set(p.componentDesignator, arr);
      }
    }
    const isPowerLikeNet = (n) => !n || /(^|[/_])(GND|AGND|DGND|PGND|VSS|VDD|VDDQ|VTT|VPP|VCC|3V3|5V|1V2|1V35|1V5|1V8|2V5|VREF)([/_]|$)/i.test(n);
    const xnetBridgesByNet = /* @__PURE__ */ new Map();
    for (const [des, compPads] of padsByComp) {
      if (!/^R\d+/i.test(des) || compPads.length !== 2)
        continue;
      const [p1, p2] = compPads;
      if (!p1.net || !p2.net || p1.net === p2.net)
        continue;
      if (isPowerLikeNet(p1.net) || isPowerLikeNet(p2.net))
        continue;
      const c1 = netClasses.get(p1.net);
      const c2 = netClasses.get(p2.net);
      if (c1?.isDdr && !c2?.isDdr) {
        const arr = xnetBridgesByNet.get(p1.net) ?? [];
        arr.push({ partnerNet: p2.net, padA: p1, padB: p2 });
        xnetBridgesByNet.set(p1.net, arr);
      } else if (c2?.isDdr && !c1?.isDdr) {
        const arr = xnetBridgesByNet.get(p2.net) ?? [];
        arr.push({ partnerNet: p1.net, padA: p2, padB: p1 });
        xnetBridgesByNet.set(p2.net, arr);
      }
    }
    const netAnalyses = [];
    let flyByVotes = 0;
    let tBranchVotes = 0;
    let p2pVotes = 0;
    for (const cls of netClasses.values()) {
      if (!cls.isDdr)
        continue;
      const bridges = xnetBridgesByNet.get(cls.net) ?? [];
      const partnerNets = [...new Set(bridges.map((b) => b.partnerNet))];
      const tracks = [
        ...tracksByNet.get(cls.net) ?? [],
        ...partnerNets.flatMap((pn) => tracksByNet.get(pn) ?? [])
      ];
      const vias = [
        ...viasByNet.get(cls.net) ?? [],
        ...partnerNets.flatMap((pn) => viasByNet.get(pn) ?? [])
      ];
      const pads = [
        ...padsByNet.get(cls.net) ?? [],
        ...partnerNets.flatMap((pn) => padsByNet.get(pn) ?? [])
      ];
      const activeLayers = [...new Set(tracks.map((t) => t.layer))];
      const viaPhysics = calcViaDelayAndStub(snapshot.stackup, activeLayers);
      let totalLengthMil = 0;
      let totalTraceDelayPs = 0;
      const lenByLayer = /* @__PURE__ */ new Map();
      let weightedWidthSum = 0;
      for (const tr of tracks) {
        const len = tr.isArc && tr.arcLengthMil ? tr.arcLengthMil : dist2D(tr.start, tr.end);
        totalLengthMil += len;
        weightedWidthSum += tr.width * len;
        totalTraceDelayPs += calcSegmentDelayPs(layerPhysics.get(tr.layer), len, tr.width);
        lenByLayer.set(tr.layer, (lenByLayer.get(tr.layer) ?? 0) + len);
      }
      const dominantWidthMil = totalLengthMil > 0 ? weightedWidthSum / totalLengthMil : 5;
      let dominantLayer = activeLayers[0] ?? 1;
      let maxLayerLen = -1;
      for (const [l, len] of lenByLayer) {
        if (len > maxLayerLen) {
          maxLayerLen = len;
          dominantLayer = l;
        }
      }
      const domModel = layerPhysics.get(dominantLayer);
      const estimatedZ0Ohm = domModel ? calcTraceImpedanceOnLayer(domModel, dominantWidthMil) : 50;
      const ctrlPads = [];
      const dramPads = [];
      const termPads = [];
      for (const pad of pads) {
        const role = pad.componentDesignator ? componentRoles.get(pad.componentDesignator) : void 0;
        if (role === "controller")
          ctrlPads.push(pad);
        else if (role === "dram")
          dramPads.push(pad);
        else if (role === "termination")
          termPads.push(pad);
      }
      const graph = buildNetGraph(tracks, vias, pads, layerPhysics, viaPhysics.delayPs);
      const findNodeForPad = (pad) => graph.nodes.findIndex((n) => n.pad?.id === pad.id || dist2D(n, pad) <= SNAP_TOLERANCE_MIL);
      for (const br of bridges) {
        const idxA = findNodeForPad(br.padA);
        const idxB = findNodeForPad(br.padB);
        if (idxA >= 0 && idxB >= 0 && idxA !== idxB) {
          graph.adj[idxA].push({ to: idxB, lengthMil: 0, delayPs: 1.5, layer: 0 });
          graph.adj[idxB].push({ to: idxA, lengthMil: 0, delayPs: 1.5, layer: 0 });
        }
      }
      const pinPairRoutes = [];
      const dramPaths = [];
      let disconnectedPads = 0;
      const getPkgDelay = (pad) => {
        if (pad.packageDelayPs !== void 0)
          return pad.packageDelayPs;
        const key = pad.componentDesignator ? `${pad.componentDesignator}.${pad.padNumber}` : "";
        return snapshot.packageDelaysPs?.[key] ?? snapshot.packageDelaysPs?.[cls.net] ?? 0;
      };
      const srcPad = ctrlPads[0];
      if (srcPad && dramPads.length > 0) {
        const srcIdx = findNodeForPad(srcPad);
        for (const dstPad of dramPads) {
          const dstIdx = findNodeForPad(dstPad);
          if (srcIdx === -1 || dstIdx === -1) {
            disconnectedPads++;
            continue;
          }
          const sp = shortestPath(graph, srcIdx, dstIdx, viaPhysics.delayPs);
          if (!sp.reachable) {
            disconnectedPads++;
            continue;
          }
          dramPaths.push(sp);
          const pkgPs = getPkgDelay(srcPad) + getPkgDelay(dstPad);
          pinPairRoutes.push({
            fromDesignator: srcPad.componentDesignator ?? "CTRL",
            fromPad: srcPad.padNumber,
            toDesignator: dstPad.componentDesignator ?? "DRAM",
            toPad: dstPad.padNumber,
            lengthMil: sp.lengthMil,
            delayPs: sp.delayPs,
            viaCount: sp.viaCount,
            viaDelayPs: sp.viaDelayPs,
            packageDelayPs: Number(pkgPs.toFixed(2)),
            totalDelayPs: Number((sp.delayPs + sp.viaDelayPs + pkgPs).toFixed(2)),
            trackIds: sp.trackIds,
            layerBreakdownMil: sp.layerBreakdownMil
          });
        }
      }
      pinPairRoutes.sort((a, b) => a.totalDelayPs - b.totalDelayPs);
      let topology = "unknown";
      let maxTapStubMil = 0;
      let tBranchArmSkewPs = 0;
      if (dramPads.length <= 1) {
        topology = "point-to-point";
        if (cls.groupKind === "DQ" || cls.groupKind === "DQS" || cls.groupKind === "DM") {
          p2pVotes++;
        }
      } else if (dramPaths.length >= 2) {
        const pA = dramPaths[0].nodePath;
        const pB = dramPaths[1].nodePath;
        let sharedCount = 0;
        while (sharedCount < pA.length && sharedCount < pB.length && pA[sharedCount] === pB[sharedCount]) {
          sharedCount++;
        }
        const splitNodeIdx = Math.max(0, sharedCount - 1);
        const branchStats = dramPaths.map((dp) => {
          let len = 0;
          let dly = 0;
          const splitPos = dp.nodePath.indexOf(pA[splitNodeIdx]);
          const startPos = splitPos >= 0 ? splitPos : 0;
          for (let i = startPos; i < dp.nodePath.length - 1; i++) {
            const e = graph.adj[dp.nodePath[i]].find((ed) => ed.to === dp.nodePath[i + 1]);
            if (e) {
              len += e.lengthMil;
              dly += e.delayPs;
            }
          }
          return { len, dly };
        });
        const minBranchLen = Math.min(...branchStats.map((b) => b.len));
        const maxBranchLen = Math.max(...branchStats.map((b) => b.len));
        const minBranchDly = Math.min(...branchStats.map((b) => b.dly));
        const maxBranchDly = Math.max(...branchStats.map((b) => b.dly));
        const branchRatio = maxBranchLen > 1 ? minBranchLen / maxBranchLen : 1;
        const hasVtt = termPads.length > 0;
        if (hasVtt || minBranchLen <= 260 || branchRatio < 0.45) {
          topology = "fly-by";
          maxTapStubMil = Number(minBranchLen.toFixed(2));
          if (cls.groupKind === "ADDR" || cls.groupKind === "CMD" || cls.groupKind === "CLK") {
            flyByVotes++;
          }
        } else {
          topology = "t-branch";
          tBranchArmSkewPs = Number((maxBranchDly - minBranchDly).toFixed(2));
          if (cls.groupKind === "ADDR" || cls.groupKind === "CMD" || cls.groupKind === "CLK") {
            tBranchVotes++;
          }
        }
      }
      const netPkgDelay = pinPairRoutes.length > 0 ? pinPairRoutes[pinPairRoutes.length - 1].packageDelayPs : snapshot.packageDelaysPs?.[cls.net] ?? 0;
      let flightTimePs;
      if (pinPairRoutes.length > 0) {
        flightTimePs = topology === "t-branch" ? pinPairRoutes.reduce((s, r) => s + r.totalDelayPs, 0) / pinPairRoutes.length : pinPairRoutes[pinPairRoutes.length - 1].totalDelayPs;
      } else {
        flightTimePs = totalTraceDelayPs + vias.length * viaPhysics.delayPs + netPkgDelay;
      }
      netAnalyses.push({
        classification: cls,
        topology,
        controllerDesignator: srcPad?.componentDesignator,
        dramDesignators: [...new Set(dramPads.map((p) => p.componentDesignator).filter((x) => Boolean(x)))],
        terminationDesignators: [...new Set(termPads.map((p) => p.componentDesignator).filter((x) => Boolean(x)))],
        totalRoutedLengthMil: Number(totalLengthMil.toFixed(2)),
        totalTraceDelayPs: Number(totalTraceDelayPs.toFixed(2)),
        viaCount: vias.length,
        viaDelayPs: Number((vias.length * viaPhysics.delayPs).toFixed(2)),
        maxViaStubMil: vias.length > 0 ? viaPhysics.stubLengthMil : 0,
        minViaStubResonanceGhz: vias.length > 0 ? viaPhysics.stubResonanceGhz : 99.9,
        packageDelayPs: Number(netPkgDelay.toFixed(2)),
        flightTimePs: Number(flightTimePs.toFixed(2)),
        pinPairRoutes,
        maxTapStubMil,
        tBranchArmSkewPs,
        dominantWidthMil: Number(dominantWidthMil.toFixed(2)),
        dominantLayer,
        estimatedZ0Ohm,
        trackIds: tracks.map((t) => t.id),
        disconnectedPads
      });
    }
    let detectedTopology = "unknown";
    if (flyByVotes > 0 && flyByVotes >= tBranchVotes)
      detectedTopology = "fly-by";
    else if (tBranchVotes > 0)
      detectedTopology = "t-branch";
    else if (p2pVotes > 0)
      detectedTopology = "point-to-point";
    netAnalyses.sort((a, b) => a.classification.net.localeCompare(b.classification.net));
    return {
      layerPhysics,
      netClasses,
      componentRoles,
      netAnalyses,
      detectedTopology
    };
  }
  function detectRecommendedDdrStandard(snapshot) {
    const allNames = [snapshot.projectName ?? "", snapshot.boardName ?? ""];
    for (const c of snapshot.components) {
      if (c.name)
        allNames.push(c.name);
      if (c.value)
        allNames.push(c.value);
    }
    const netSet = /* @__PURE__ */ new Set();
    for (const t of snapshot.tracks)
      if (t.net)
        netSet.add(t.net);
    for (const p of snapshot.pads)
      if (p.net)
        netSet.add(p.net);
    const nets = [...netSet];
    const corpus = [...allNames, ...nets].join(" ").toUpperCase();
    if (/DDR5|MT60B|H5CG|K3KL/i.test(corpus) || nets.some((n) => /CA1[0-3]\b/i.test(n))) {
      return { standard: "DDR5-4800", confidence: "high", reason: "\u68C0\u6D4B\u5230 DDR5 \u9897\u7C92/\u7F51\u7EDC\u6807\u8BC6\uFF08DDR5 / CA10..13\uFF09" };
    }
    if (/LPDDR4X|MT53E|K4UBE|H9HCNNN/i.test(corpus)) {
      return { standard: "LPDDR4X-4266", confidence: "high", reason: "\u68C0\u6D4B\u5230 LPDDR4X \u9897\u7C92\u6216\u7F51\u7EDC\u547D\u540D\u6807\u8BC6" };
    }
    if (/LPDDR4|MT53D|MT53B|K4F6E|K4F8E/i.test(corpus) || nets.some((n) => /(?:^|_|\/)DMI\d/i.test(n)) && nets.some((n) => /(?:^|_|\/)CA[0-5]\b/i.test(n))) {
      return { standard: "LPDDR4-3200", confidence: "high", reason: "\u68C0\u6D4B\u5230 LPDDR4 \u4E13\u5C5E\u4FE1\u53F7\uFF08DMI + CA0..5\uFF09" };
    }
    if (/DDR4|MT40A|K4A[48]G|H5AN/i.test(corpus) || nets.some((n) => /(?:^|_|\/)(?:BG\d|ACT_?N|PARITY)\b/i.test(n))) {
      const is3200 = /3200|RDIMM/i.test(corpus);
      return {
        standard: is3200 ? "DDR4-3200" : "DDR4-2400",
        confidence: "high",
        reason: "\u68C0\u6D4B\u5230 DDR4 \u4E13\u5C5E\u4FE1\u53F7\uFF08BG / ACT_N / PARITY\uFF09\u6216 DDR4 \u578B\u53F7"
      };
    }
    if (/DDR3L?|MT41[JK]|K4B[24]G|H5TC|IS43TR/i.test(corpus) || nets.some((n) => /(?:RAS|CAS|BA2)/i.test(n))) {
      const is1333 = /1333|T-?BRANCH/i.test(corpus);
      return {
        standard: is1333 ? "DDR3-1333" : "DDR3-1600",
        confidence: "medium",
        reason: "\u68C0\u6D4B\u5230 DDR3/DDR3L \u4FE1\u53F7\u7279\u5F81\uFF08RAS/CAS/BA\uFF09\u6216\u9897\u7C92\u578B\u53F7"
      };
    }
    return { standard: "DDR3-1600", confidence: "low", reason: "\u672A\u68C0\u6D4B\u5230\u660E\u786E\u4EE3\u9645\u540E\u7F00\uFF0C\u9ED8\u8BA4\u56DE\u9000 DDR3-1600" };
  }

  // ../core/dist/topology/pinSwap.js
  function lineIntersectionPoint(a1, a2, b1, b2) {
    const denom = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
    if (Math.abs(denom) < 1e-6)
      return void 0;
    const px = ((a1.x * a2.y - a1.y * a2.x) * (b1.x - b2.x) - (a1.x - a2.x) * (b1.x * b2.y - b1.y * b2.x)) / denom;
    const py = ((a1.x * a2.y - a1.y * a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x * b2.y - b1.y * b2.x)) / denom;
    return { x: Number(px.toFixed(1)), y: Number(py.toFixed(1)) };
  }
  function analyzePinSwapOpportunities(snapshot, netAnalyses) {
    const padsByNet = /* @__PURE__ */ new Map();
    for (const p of snapshot.pads) {
      if (!p.net)
        continue;
      const arr = padsByNet.get(p.net) ?? [];
      arr.push(p);
      padsByNet.set(p.net, arr);
    }
    const laneGroups = /* @__PURE__ */ new Map();
    for (const na of netAnalyses) {
      const cls = na.classification;
      if (cls.groupKind !== "DQ" || cls.byteLane === void 0)
        continue;
      if (!na.controllerDesignator || na.dramDesignators.length !== 1)
        continue;
      const dramDes = na.dramDesignators[0];
      const netPads = padsByNet.get(cls.net) ?? [];
      const ctrlPad = netPads.find((p) => p.componentDesignator === na.controllerDesignator);
      const dramPad = netPads.find((p) => p.componentDesignator === dramDes);
      if (!ctrlPad || !dramPad)
        continue;
      const groupKey = `${cls.channel ?? ""}::${cls.byteLane}::${na.controllerDesignator}::${dramDes}`;
      const arr = laneGroups.get(groupKey) ?? [];
      arr.push({
        net: cls.net,
        byteLane: cls.byteLane,
        channel: cls.channel,
        controllerDes: na.controllerDesignator,
        dramDes,
        ctrlPad,
        dramPad,
        viaCount: na.viaCount
      });
      laneGroups.set(groupKey, arr);
    }
    const swaps = [];
    let seq = 1;
    for (const group of laneGroups.values()) {
      if (group.length < 2)
        continue;
      const candidates = [];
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
            const crossPt = crosses ? lineIntersectionPoint(a1, a2, b1, b2) : void 0;
            const score = (crosses ? 1e3 : 0) + savedMil + (a.viaCount + b.viaCount) * 15;
            candidates.push({ i, j, crosses, curDist, swapDist, savedMil, crossPt, score });
          }
        }
      }
      candidates.sort((x, y) => y.score - x.score);
      const used = /* @__PURE__ */ new Set();
      for (const c of candidates) {
        if (used.has(c.i) || used.has(c.j))
          continue;
        used.add(c.i);
        used.add(c.j);
        const a = group[c.i];
        const b = group[c.j];
        const chLabel = a.channel ? `CH${a.channel} ` : "";
        const viasInvolved = a.viaCount + b.viaCount;
        swaps.push({
          id: `SWAP-${String(seq++).padStart(2, "0")}`,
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
          reason: c.crosses ? "crossing-flightlines" : "length-and-via-reduction",
          currentPairDistMil: Number(c.curDist.toFixed(1)),
          swappedPairDistMil: Number(c.swapDist.toFixed(1)),
          estimatedLengthSavedMil: Math.max(0, c.savedMil),
          crossingPoint: c.crossPt,
          viasInvolved,
          summary: c.crosses ? `[${chLabel}Byte${a.byteLane}] \u5EFA\u8BAE\u4E92\u6362 ${a.net} (${a.dramDes}.${a.dramPad.padNumber}) \u2194 ${b.net} (${b.dramDes}.${b.dramPad.padNumber})\uFF1A\u6D88\u9664\u98DE\u7EBF\u4EA4\u53C9${c.savedMil > 1 ? `\u5E76\u7F29\u77ED\u76F4\u8FDE\u8DEF\u5F84\u7EA6 ${c.savedMil} mil` : ""}${viasInvolved > 0 ? `\uFF08\u6D89\u53CA ${viasInvolved} \u4E2A\u6362\u5C42\u8FC7\u5B54\u53EF\u7B80\u5316\uFF09` : ""}\u3002` : `[${chLabel}Byte${a.byteLane}] \u5EFA\u8BAE\u4E92\u6362 ${a.net} \u2194 ${b.net}\uFF08\u540C\u5B57\u8282\u7EC4\u5408\u6CD5\uFF09\uFF1A\u53EF\u51CF\u5C11\u603B\u66FC\u54C8\u987F\u8DEF\u5F84\u7EA6 ${c.savedMil} mil\uFF0C\u663E\u8457\u964D\u4F4E\u7ED5\u7EBF\u62E5\u6324\u5EA6\u3002`
        });
      }
    }
    const totalEstimatedLengthSavedMil = Number(swaps.reduce((s, item) => s + item.estimatedLengthSavedMil, 0).toFixed(1));
    return {
      projectName: snapshot.projectName,
      totalByteLanesAnalyzed: laneGroups.size,
      totalSwapsSuggested: swaps.length,
      totalEstimatedLengthSavedMil,
      swaps
    };
  }

  // ../core/dist/audit/timing.js
  function statusFromMargin(marginPs, limitPs) {
    if (marginPs < 0)
      return "fail";
    if (marginPs < limitPs * 0.2)
      return "warn";
    return "pass";
  }
  function estimatePairSpacingMil(posTracks, negTracks) {
    let weightedSpacing = 0;
    let totalOverlap = 0;
    for (const a of posTracks) {
      for (const b of negTracks) {
        if (a.layer !== b.layer)
          continue;
        const m = parallelOverlapMetrics(a.start, a.end, b.start, b.end, 15);
        if (m.isParallel && m.parallelLengthMil > 10 && m.centerSpacingMil < 120) {
          const edgeSpace = Math.max(1, m.centerSpacingMil - (a.width + b.width) / 2);
          weightedSpacing += edgeSpace * m.parallelLengthMil;
          totalOverlap += m.parallelLengthMil;
        }
      }
    }
    return totalOverlap > 0 ? weightedSpacing / totalOverlap : void 0;
  }
  function auditDdrTiming(snapshot, netAnalyses, layerPhysics, profile) {
    const analysisByNet = /* @__PURE__ */ new Map();
    for (const na of netAnalyses)
      analysisByNet.set(na.classification.net, na);
    const tracksByNet = /* @__PURE__ */ new Map();
    for (const t of snapshot.tracks) {
      if (!analysisByNet.has(t.net))
        continue;
      const arr = tracksByNet.get(t.net) ?? [];
      arr.push(t);
      tracksByNet.set(t.net, arr);
    }
    const diffPairAudits = [];
    const visitedPairs = /* @__PURE__ */ new Set();
    for (const na of netAnalyses) {
      const cls = na.classification;
      if (cls.groupKind !== "CLK" && cls.groupKind !== "DQS" || !cls.diffPairName)
        continue;
      if (visitedPairs.has(cls.diffPairName))
        continue;
      const partner = cls.diffPartnerNet ? analysisByNet.get(cls.diffPartnerNet) : void 0;
      if (!partner)
        continue;
      visitedPairs.add(cls.diffPairName);
      const pos = cls.diffPolarity === "P" ? na : partner;
      const neg = cls.diffPolarity === "P" ? partner : na;
      const skewPs = Number(Math.abs(pos.flightTimePs - neg.flightTimePs).toFixed(2));
      const marginPs = Number((profile.maxDiffIntraPairSkewPs - skewPs).toFixed(2));
      const spacingMil = estimatePairSpacingMil(tracksByNet.get(pos.classification.net) ?? [], tracksByNet.get(neg.classification.net) ?? []);
      let estimatedZdiffOhm;
      const model = layerPhysics.get(pos.dominantLayer);
      if (spacingMil !== void 0 && model) {
        const totalPlaneSpacing = model.structure === "stripline" ? model.dielectricHeightMil + (model.dielectricHeightUpperMil ?? model.dielectricHeightMil) + model.copperThicknessMil : void 0;
        estimatedZdiffOhm = calcDifferentialImpedance(pos.estimatedZ0Ohm, spacingMil, model.structure, model.dielectricHeightMil, totalPlaneSpacing);
      }
      diffPairAudits.push({
        pairName: cls.diffPairName,
        kind: cls.groupKind,
        byteLane: cls.byteLane,
        positiveNet: pos.classification.net,
        negativeNet: neg.classification.net,
        positiveDelayPs: pos.flightTimePs,
        negativeDelayPs: neg.flightTimePs,
        intraPairSkewPs: skewPs,
        maxAllowedSkewPs: profile.maxDiffIntraPairSkewPs,
        marginPs,
        estimatedZdiffOhm,
        status: statusFromMargin(marginPs, profile.maxDiffIntraPairSkewPs)
      });
    }
    diffPairAudits.sort((a, b) => a.pairName.localeCompare(b.pairName));
    const lanes = /* @__PURE__ */ new Map();
    for (const na of netAnalyses) {
      const lane = na.classification.byteLane;
      if (lane === void 0)
        continue;
      const arr = lanes.get(lane) ?? [];
      arr.push(na);
      lanes.set(lane, arr);
    }
    const byteLaneAudits = [];
    for (const [lane, members] of [...lanes.entries()].sort((a, b) => a[0] - b[0])) {
      const dqsP = members.find((m) => m.classification.groupKind === "DQS" && m.classification.diffPolarity === "P");
      const dqsN = members.find((m) => m.classification.groupKind === "DQS" && m.classification.diffPolarity === "N");
      const dqsAny = dqsP ?? dqsN;
      let dqsRefDelayPs = 0;
      if (dqsP && dqsN) {
        dqsRefDelayPs = Number(((dqsP.flightTimePs + dqsN.flightTimePs) / 2).toFixed(2));
      } else if (dqsAny) {
        dqsRefDelayPs = dqsAny.flightTimePs;
      } else {
        const delays = members.map((m) => m.flightTimePs).sort((a, b) => a - b);
        dqsRefDelayPs = delays[Math.floor(delays.length / 2)] ?? 0;
      }
      const dataMembers = members.filter((m) => m.classification.groupKind === "DQ" || m.classification.groupKind === "DM").sort((a, b) => (a.classification.bitIndex ?? 99) - (b.classification.bitIndex ?? 99));
      const auditedMembers = dataMembers.map((m) => {
        const delta = Number((m.flightTimePs - dqsRefDelayPs).toFixed(2));
        const margin = Number((profile.maxIntraByteSkewPs - Math.abs(delta)).toFixed(2));
        return {
          net: m.classification.net,
          kind: m.classification.groupKind,
          flightTimePs: m.flightTimePs,
          deltaToDqsPs: delta,
          lengthMil: m.totalRoutedLengthMil,
          marginPs: margin,
          status: statusFromMargin(margin, profile.maxIntraByteSkewPs)
        };
      });
      const maxAbsSkewPs = auditedMembers.length > 0 ? Number(Math.max(...auditedMembers.map((m) => Math.abs(m.deltaToDqsPs))).toFixed(2)) : 0;
      const worstMarginPs = auditedMembers.length > 0 ? Number(Math.min(...auditedMembers.map((m) => m.marginPs)).toFixed(2)) : profile.maxIntraByteSkewPs;
      byteLaneAudits.push({
        byteLane: lane,
        dqsPositiveNet: dqsP?.classification.net,
        dqsNegativeNet: dqsN?.classification.net,
        dqsRefDelayPs,
        memberNets: auditedMembers,
        maxAbsSkewPs,
        maxAllowedSkewPs: profile.maxIntraByteSkewPs,
        worstMarginPs,
        status: statusFromMargin(worstMarginPs, profile.maxIntraByteSkewPs)
      });
    }
    const isAsyncResetNet = (netName) => {
      const leaf = netName.includes("/") ? netName.slice(netName.lastIndexOf("/") + 1) : netName;
      const norm = leaf.replace(/~\{([^}]+)\}/g, "$1_N");
      return /(?:^|[_-])(?:N_?)?(?:RST|RESET)(?:_?[NB]|#)?$/i.test(norm);
    };
    const clkPairs = diffPairAudits.filter((d) => d.kind === "CLK");
    const clkNets = netAnalyses.filter((n) => n.classification.groupKind === "CLK");
    const addrCmdMembers = netAnalyses.filter((n) => (n.classification.groupKind === "ADDR" || n.classification.groupKind === "CMD" || n.classification.groupKind === "CTRL") && !isAsyncResetNet(n.classification.net));
    let addrCmdAudit;
    if (addrCmdMembers.length > 0 && clkNets.length > 0) {
      const clkRefDelayPs = clkPairs.length > 0 ? Number(((clkPairs[0].positiveDelayPs + clkPairs[0].negativeDelayPs) / 2).toFixed(2)) : clkNets[0].flightTimePs;
      const clkRefNet = clkPairs.length > 0 ? clkPairs[0].pairName : clkNets[0].classification.net;
      const clkDelayByChannel = /* @__PURE__ */ new Map();
      for (const cp of clkPairs) {
        const ch = analysisByNet.get(cp.positiveNet)?.classification.channel;
        if (ch) {
          clkDelayByChannel.set(ch, Number(((cp.positiveDelayPs + cp.negativeDelayPs) / 2).toFixed(2)));
        }
      }
      for (const cn of clkNets) {
        const ch = cn.classification.channel;
        if (ch && !clkDelayByChannel.has(ch)) {
          clkDelayByChannel.set(ch, cn.flightTimePs);
        }
      }
      const members = addrCmdMembers.map((m) => {
        const ch = m.classification.channel;
        const refDelay = (ch ? clkDelayByChannel.get(ch) : void 0) ?? clkRefDelayPs;
        const delta = Number((m.flightTimePs - refDelay).toFixed(2));
        const margin = Number((profile.maxAddrCmdToClkSkewPs - Math.abs(delta)).toFixed(2));
        return {
          net: m.classification.net,
          kind: m.classification.groupKind,
          flightTimePs: m.flightTimePs,
          deltaToClkPs: delta,
          lengthMil: m.totalRoutedLengthMil,
          marginPs: margin,
          status: statusFromMargin(margin, profile.maxAddrCmdToClkSkewPs)
        };
      });
      const maxAbsSkewPs = Number(Math.max(...members.map((m) => Math.abs(m.deltaToClkPs))).toFixed(2));
      const worstMarginPs = Number(Math.min(...members.map((m) => m.marginPs)).toFixed(2));
      addrCmdAudit = {
        clkRefNet,
        clkFlightTimePs: clkRefDelayPs,
        members,
        maxAbsSkewPs,
        maxAllowedSkewPs: profile.maxAddrCmdToClkSkewPs,
        worstMarginPs,
        status: statusFromMargin(worstMarginPs, profile.maxAddrCmdToClkSkewPs)
      };
    }
    const flyByAudits = [];
    const primaryClk = clkNets.find((n) => n.classification.diffPolarity === "P") ?? clkNets[0];
    if (primaryClk && primaryClk.pinPairRoutes.length > 0) {
      const clkByDram = /* @__PURE__ */ new Map();
      for (const r of primaryClk.pinPairRoutes) {
        clkByDram.set(r.toDesignator, r.totalDelayPs);
      }
      const clkByChannelDram = /* @__PURE__ */ new Map();
      for (const cn of clkNets) {
        const ch = cn.classification.channel;
        if (!ch || cn.pinPairRoutes.length === 0)
          continue;
        if (cn.classification.diffPolarity !== "P" && clkByChannelDram.has(ch))
          continue;
        const m = /* @__PURE__ */ new Map();
        for (const r of cn.pinPairRoutes)
          m.set(r.toDesignator, r.totalDelayPs);
        clkByChannelDram.set(ch, m);
      }
      for (const laneAudit of byteLaneAudits) {
        const dqsNet = laneAudit.dqsPositiveNet ?? laneAudit.dqsNegativeNet;
        if (!dqsNet)
          continue;
        const dqsAnalysis = analysisByNet.get(dqsNet);
        if (!dqsAnalysis || dqsAnalysis.dramDesignators.length === 0)
          continue;
        const laneCh = dqsAnalysis.classification.channel;
        for (const dram of dqsAnalysis.dramDesignators) {
          const clkDelay = (laneCh ? clkByChannelDram.get(laneCh)?.get(dram) : void 0) ?? clkByDram.get(dram);
          if (clkDelay === void 0)
            continue;
          const dqsDelay = laneAudit.dqsRefDelayPs;
          const diff = Number((clkDelay - dqsDelay).toFixed(2));
          const [minW, maxW] = profile.flyByClkMinusDqsWindowPs;
          const margin = Number(Math.min(diff - minW, maxW - diff).toFixed(2));
          const span = maxW - minW;
          flyByAudits.push({
            dramDesignator: dram,
            byteLane: laneAudit.byteLane,
            clkDelayPs: clkDelay,
            dqsDelayPs: dqsDelay,
            clkMinusDqsPs: diff,
            allowedWindowPs: [minW, maxW],
            marginPs: margin,
            status: statusFromMargin(margin, span * 0.25)
          });
        }
      }
    }
    return {
      diffPairAudits,
      byteLaneAudits,
      addrCmdAudit,
      flyByAudits
    };
  }

  // ../core/dist/audit/crosstalk.js
  function auditDdrCrosstalk(snapshot, netClasses, layerPhysics, profile) {
    const byLayer = /* @__PURE__ */ new Map();
    for (const t of snapshot.tracks) {
      if (!t.net)
        continue;
      const arr = byLayer.get(t.layer) ?? [];
      arr.push(t);
      byLayer.set(t.layer, arr);
    }
    const pairMap = /* @__PURE__ */ new Map();
    for (const [layer, tracks] of byLayer) {
      const ddrTracks = tracks.filter((t) => netClasses.get(t.net)?.isDdr);
      if (ddrTracks.length === 0)
        continue;
      const searchPad = 80;
      const bboxes = tracks.map((t) => segmentBBox(t.start, t.end, searchPad));
      for (let i = 0; i < tracks.length; i++) {
        const a = tracks[i];
        const clsA = netClasses.get(a.net);
        for (let j = i + 1; j < tracks.length; j++) {
          const b = tracks[j];
          if (a.net === b.net)
            continue;
          const clsB = netClasses.get(b.net);
          if (!clsA?.isDdr && !clsB?.isDdr)
            continue;
          if (/^(GND|VSS|VDD|VDDQ|VTT|VCC|3V3|5V)/i.test(a.net) || /^(GND|VSS|VDD|VDDQ|VTT|VCC|3V3|5V)/i.test(b.net)) {
            continue;
          }
          if (clsA?.diffPartnerNet === b.net || clsB?.diffPartnerNet === a.net) {
            continue;
          }
          if (!bboxOverlaps(bboxes[i], bboxes[j], 0))
            continue;
          const m = parallelOverlapMetrics(a.start, a.end, b.start, b.end, 10);
          if (!m.isParallel || m.parallelLengthMil < 20)
            continue;
          const avgW = (a.width + b.width) / 2;
          const edgeSpacing = Math.max(0.1, m.centerSpacingMil - (a.width + b.width) / 2);
          const isClockOrStrobe = clsA?.groupKind === "CLK" || clsB?.groupKind === "CLK" || clsA?.groupKind === "DQS" || clsB?.groupKind === "DQS";
          const isDifferentByteLane = clsA?.byteLane !== void 0 && clsB?.byteLane !== void 0 && clsA.byteLane !== clsB.byteLane;
          const requiredRatio = isClockOrStrobe || isDifferentByteLane ? Math.max(profile.crosstalkMinSpacingRatio, 4) : profile.crosstalkMinSpacingRatio;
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
                worstLocation: m.overlapMidpoint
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
    const violations = [];
    let idx = 1;
    for (const acc of pairMap.values()) {
      const spacingRatioW = Number(((acc.minEdgeSpacingMil + acc.avgWidthMil) / acc.avgWidthMil).toFixed(2));
      if (acc.totalParallelMil < 80 && spacingRatioW >= 2.2)
        continue;
      const model = layerPhysics.get(acc.layer);
      const h = model?.dielectricHeightMil ?? 5;
      const centerSpacing = acc.minEdgeSpacingMil + acc.avgWidthMil;
      const saturationLength = 350;
      const satFactor = Math.min(1, acc.totalParallelMil / saturationLength);
      const rawCouplingPct = 1 / (1 + (centerSpacing / h) ** 2) * 100 * satFactor * 0.45;
      const estimatedCouplingPct = Number(Math.min(45, Math.max(0.5, rawCouplingPct)).toFixed(1));
      const isFail = acc.totalParallelMil >= profile.crosstalkMaxParallelRunMil || acc.minEdgeSpacingMil < acc.requiredSpacingMil * 0.65 || estimatedCouplingPct >= 5;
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
          y: Number(acc.worstLocation.y.toFixed(1))
        },
        severity: isFail ? "fail" : "warn",
        recommendation: `\u589E\u5927 ${acc.netA} \u4E0E ${acc.netB} \u5728\u5C42 ${acc.layer} \u7684\u8FB9\u6CBF\u95F4\u8DDD\u81F3 \u2265 ${acc.requiredSpacingMil.toFixed(1)} mil\uFF08\u5F53\u524D ${acc.minEdgeSpacingMil.toFixed(1)} mil\uFF0C\u5E73\u884C\u8026\u5408 ${acc.totalParallelMil.toFixed(0)} mil\uFF09\uFF0C\u6216\u7F29\u77ED\u5E73\u884C\u6BB5/\u9519\u5C42\u5E03\u7EBF\u3002`
      });
    }
    violations.sort((a, b) => {
      if (a.severity !== b.severity)
        return a.severity === "fail" ? -1 : 1;
      return b.estimatedCouplingPct - a.estimatedCouplingPct;
    });
    return violations;
  }

  // ../core/dist/audit/referencePlane.js
  function isGndNet(net) {
    return /^(GND|AGND|DGND|PGND|VSS)/i.test(net.trim());
  }
  function auditReferencePlanes(snapshot, netClasses, layerPhysics) {
    const poursByLayer = /* @__PURE__ */ new Map();
    for (const p of snapshot.pours) {
      const arr = poursByLayer.get(p.layer) ?? [];
      arr.push(p);
      poursByLayer.set(p.layer, arr);
    }
    const keepoutsByLayer = /* @__PURE__ */ new Map();
    for (const k of snapshot.keepouts) {
      const blocksPlane = !k.ruleTypes || k.ruleTypes.length === 0 || k.ruleTypes.includes(7) || k.ruleTypes.includes(8);
      if (!blocksPlane)
        continue;
      const arr = keepoutsByLayer.get(k.layer) ?? [];
      arr.push(k);
      keepoutsByLayer.set(k.layer, arr);
    }
    const rawViolations = [];
    let idx = 1;
    for (const tr of snapshot.tracks) {
      const cls = netClasses.get(tr.net);
      if (!cls?.isDdr || cls.groupKind === "VREF")
        continue;
      const len = tr.isArc && tr.arcLengthMil ? tr.arcLengthMil : dist2D(tr.start, tr.end);
      if (len < 10)
        continue;
      const model = layerPhysics.get(tr.layer);
      if (!model || model.referenceLayerIds.length === 0)
        continue;
      const innerCands = model.referenceLayerIds.filter((id) => id >= 15);
      const orderedCands = innerCands.length > 0 ? innerCands : model.referenceLayerIds;
      let refLayer = orderedCands[0];
      let pickedGnd = false;
      for (const cand of orderedCands) {
        const pours = poursByLayer.get(cand) ?? [];
        if (pours.some((p) => isGndNet(p.net))) {
          refLayer = cand;
          pickedGnd = true;
          break;
        }
      }
      if (!pickedGnd) {
        for (const cand of orderedCands) {
          if ((poursByLayer.get(cand) ?? []).length > 0) {
            refLayer = cand;
            break;
          }
        }
      }
      const refPours = poursByLayer.get(refLayer) ?? [];
      const refKeepouts = [
        ...keepoutsByLayer.get(refLayer) ?? [],
        ...keepoutsByLayer.get(12) ?? []
      ];
      if (refPours.length === 0 && snapshot.pours.length === 0) {
        continue;
      }
      const stepMil = 12;
      const samples = Math.max(8, Math.min(80, Math.ceil(len / stepMil)));
      let uncoveredSamples = 0;
      let keepoutSamples = 0;
      const uncoveredPoints = [];
      const seenPourIds = /* @__PURE__ */ new Set();
      for (let s = 0; s <= samples; s++) {
        const t = s / samples;
        const pt = {
          x: tr.start.x + (tr.end.x - tr.start.x) * t,
          y: tr.start.y + (tr.end.y - tr.start.y) * t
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
      if (uncoveredLengthMil >= 10 || crossedMultiplePours) {
        const midPt = uncoveredPoints.length > 0 ? uncoveredPoints[Math.floor(uncoveredPoints.length / 2)] : { x: (tr.start.x + tr.end.x) / 2, y: (tr.start.y + tr.end.y) / 2 };
        const reason = keepoutSamples > 0 ? "keepout-void" : refPours.length === 0 ? "no-reference-pour" : "plane-split";
        const isCritical = cls.groupKind === "CLK" || cls.groupKind === "DQS" || uncoveredLengthMil >= 35 || crossedMultiplePours;
        rawViolations.push({
          id: `SPLIT-${idx++}`,
          net: tr.net,
          signalLayer: tr.layer,
          referenceLayer: refLayer,
          trackId: tr.id,
          uncoveredLengthMil: Math.max(uncoveredLengthMil, crossedMultiplePours ? 10 : 0),
          totalTrackLengthMil: Number(len.toFixed(1)),
          crossingPoint: {
            x: Number(midPt.x.toFixed(1)),
            y: Number(midPt.y.toFixed(1))
          },
          reason,
          severity: isCritical ? "fail" : "warn",
          recommendation: reason === "plane-split" ? `\u7F51\u7EDC ${tr.net}\uFF08\u5C42 ${tr.layer}\uFF09\u5728 (${midPt.x.toFixed(0)}, ${midPt.y.toFixed(0)}) mil \u5904\u8DE8\u8D8A\u53C2\u8003\u5C42 ${refLayer} \u7684\u5E73\u9762\u5206\u5272\u69FD\uFF08\u7F3A\u53E3\u7EA6 ${uncoveredLengthMil.toFixed(1)} mil\uFF09\uFF0C\u5EFA\u8BAE\u6865\u63A5/\u5408\u5E76\u53C2\u8003\u5730\u5E73\u9762\u6216\u5C06\u8D70\u7EBF\u6539\u9053\u907F\u5F00\u5206\u5272\u533A\u3002` : reason === "keepout-void" ? `\u7F51\u7EDC ${tr.net} \u8DE8\u8D8A\u53C2\u8003\u5C42 ${refLayer} \u7684\u6316\u7A7A/\u7981\u94FA\u533A\uFF0C\u5BFC\u81F4\u56DE\u6D41\u8DEF\u5F84\u4E2D\u65AD\u4E0E\u963B\u6297\u7A81\u53D8\uFF0C\u5EFA\u8BAE\u91CD\u65B0\u89C4\u5212\u8D70\u7EBF\u8DEF\u5F84\u6216\u7F29\u5C0F\u53C2\u8003\u5C42\u6316\u7A7A\u533A\u3002` : `\u5C42 ${refLayer} \u7F3A\u5C11\u8FDE\u7EED\u53C2\u8003\u8986\u94DC\uFF0C\u5EFA\u8BAE\u4E3A\u9AD8\u901F DDR \u8D70\u7EBF\u63D0\u4F9B\u5B8C\u6574 GND \u53C2\u8003\u5E73\u9762\u3002`
        });
      }
    }
    const merged = /* @__PURE__ */ new Map();
    for (const v of rawViolations) {
      const key = `${v.net}::${v.signalLayer}::${v.referenceLayer}`;
      const prev = merged.get(key);
      if (!prev) {
        merged.set(key, { ...v });
      } else {
        prev.uncoveredLengthMil = Number((prev.uncoveredLengthMil + v.uncoveredLengthMil).toFixed(1));
        prev.totalTrackLengthMil = Number((prev.totalTrackLengthMil + v.totalTrackLengthMil).toFixed(1));
        if (v.severity === "fail")
          prev.severity = "fail";
      }
    }
    const violations = [...merged.values()].map((v, i) => ({
      ...v,
      id: `SPLIT-${i + 1}`,
      recommendation: v.reason === "plane-split" ? `\u7F51\u7EDC ${v.net}\uFF08\u5C42 ${v.signalLayer}\uFF09\u5728 (${v.crossingPoint.x.toFixed(0)}, ${v.crossingPoint.y.toFixed(0)}) mil \u5904\u8DE8\u8D8A\u53C2\u8003\u5C42 ${v.referenceLayer} \u7684\u5E73\u9762\u5206\u5272\u69FD\uFF08\u7D2F\u8BA1\u7F3A\u53E3\u7EA6 ${v.uncoveredLengthMil.toFixed(1)} mil\uFF09\uFF0C\u5EFA\u8BAE\u6865\u63A5/\u5408\u5E76\u53C2\u8003\u5730\u5E73\u9762\u6216\u5C06\u8D70\u7EBF\u6539\u9053\u907F\u5F00\u5206\u5272\u533A\u3002` : v.recommendation
    }));
    violations.sort((a, b) => {
      if (a.severity !== b.severity)
        return a.severity === "fail" ? -1 : 1;
      return b.uncoveredLengthMil - a.uncoveredLengthMil;
    });
    return violations;
  }

  // ../core/dist/audit/termination.js
  function parseResistanceOhm(raw) {
    if (!raw)
      return void 0;
    const s = raw.trim().toUpperCase().replace(/Ω|OHM|OHMS/g, "");
    const rMid = s.match(/^(\d+)R(\d+)$/);
    if (rMid)
      return parseFloat(`${rMid[1]}.${rMid[2]}`);
    const kMatch = s.match(/^(\d+(?:\.\d+)?)K$/);
    if (kMatch)
      return parseFloat(kMatch[1]) * 1e3;
    const plain = s.match(/^(\d+(?:\.\d+)?)R?$/);
    if (plain)
      return parseFloat(plain[1]);
    return void 0;
  }
  function auditDdrTerminationAndSI(snapshot, netAnalyses, profile, layerPhysics) {
    const findings = [];
    let idx = 1;
    const compByDesignator = new Map(snapshot.components.map((c) => [c.designator, c]));
    for (const na of netAnalyses) {
      const cls = na.classification;
      if (cls.groupKind === "VREF" || cls.groupKind === "OTHER")
        continue;
      const netPads = snapshot.pads.filter((p) => p.net === cls.net);
      const firstLoc = netPads[0] ? { x: netPads[0].x, y: netPads[0].y } : void 0;
      const needsVtt = profile.requireVttTerminationForFlyBy && na.topology === "fly-by" && (cls.groupKind === "ADDR" || cls.groupKind === "CMD" || cls.groupKind === "CTRL" || cls.groupKind === "CLK");
      if (needsVtt) {
        if (na.terminationDesignators.length === 0) {
          findings.push({
            id: `TERM-${idx++}`,
            net: cls.net,
            issue: "missing-vtt",
            measuredValue: 0,
            expectedRange: `${profile.vttResistorRangeOhm[0]}-${profile.vttResistorRangeOhm[1]}`,
            unit: "\u03A9",
            location: firstLoc,
            severity: "fail",
            recommendation: `Fly-by \u7F51\u7EDC ${cls.net} \u672B\u7AEF\u7F3A\u5C11 VTT \u7AEF\u63A5\u7535\u963B\uFF08\u63A8\u8350 ${profile.vttResistorRangeOhm[0]}\u2013${profile.vttResistorRangeOhm[1]} \u03A9 \u4E0A\u62C9\u81F3 VTT\uFF09\uFF0C\u5C06\u5BFC\u81F4\u672B\u7AEF\u5F3A\u53CD\u5C04\u4E0E\u773C\u56FE\u95ED\u5408\u3002`
          });
        } else {
          const termDes = na.terminationDesignators[0];
          const termComp = compByDesignator.get(termDes);
          const termVal = parseResistanceOhm(termComp?.value ?? termComp?.name);
          if (termVal !== void 0) {
            const [lo, hi] = profile.vttResistorRangeOhm;
            if (termVal < lo || termVal > hi) {
              findings.push({
                id: `TERM-${idx++}`,
                net: cls.net,
                issue: "vtt-value-mismatch",
                measuredValue: termVal,
                expectedRange: `${lo}-${hi}`,
                unit: "\u03A9",
                location: termComp ? { x: termComp.x, y: termComp.y } : firstLoc,
                severity: "warn",
                recommendation: `\u7AEF\u63A5\u7535\u963B ${termDes}\uFF08${cls.net}\uFF09\u963B\u503C\u4E3A ${termVal} \u03A9\uFF0C\u504F\u79BB\u63A8\u8350\u8303\u56F4 ${lo}\u2013${hi} \u03A9\uFF0C\u5EFA\u8BAE\u8C03\u6574\u4EE5\u5339\u914D\u8D70\u7EBF\u7279\u5F81\u963B\u6297\u3002`
              });
            }
          }
          const lastDramDes = na.pinPairRoutes.length > 0 ? na.pinPairRoutes[na.pinPairRoutes.length - 1].toDesignator : na.dramDesignators[na.dramDesignators.length - 1];
          const lastDramPad = netPads.find((p) => p.componentDesignator === lastDramDes);
          const termPad = netPads.find((p) => p.componentDesignator === termDes);
          if (lastDramPad && termPad) {
            const d = dist2D(lastDramPad, termPad);
            if (d > profile.maxVttDistanceFromLastDramMil) {
              findings.push({
                id: `TERM-${idx++}`,
                net: cls.net,
                issue: "vtt-too-far",
                measuredValue: Number(d.toFixed(1)),
                expectedRange: `<= ${profile.maxVttDistanceFromLastDramMil}`,
                unit: "mil",
                location: { x: termPad.x, y: termPad.y },
                severity: "warn",
                recommendation: `\u7AEF\u63A5\u7535\u963B ${termDes} \u8DDD\u672B\u9897\u9897\u7C92 ${lastDramDes} \u710A\u76D8 ${d.toFixed(0)} mil\uFF08\u8D85\u8FC7\u4E0A\u9650 ${profile.maxVttDistanceFromLastDramMil} mil\uFF09\uFF0C\u5EFA\u8BAE\u9760\u8FD1\u672B\u9897\u9897\u7C92\u6446\u653E\u4EE5\u7F29\u77ED\u672B\u7AEF Stub\u3002`
              });
            }
          }
        }
      }
      const targetZ0 = profile.singleEndedImpedanceOhm;
      const tolOhm = targetZ0 * profile.impedanceTolerancePct / 100;
      const zErr = Math.abs(na.estimatedZ0Ohm - targetZ0);
      if (na.totalRoutedLengthMil > 50 && zErr > tolOhm) {
        const layerModel = layerPhysics?.get(na.dominantLayer);
        const solved = layerModel ? solveTargetWidthForLayer(layerModel, targetZ0) : void 0;
        const widthHint = solved ? `\u6309\u5F53\u524D\u677F\u53E0\u5C42\u5EFA\u8BAE\u5C06 L${na.dominantLayer} \u7EBF\u5BBD\u4ECE ${na.dominantWidthMil.toFixed(1)} mil \u8C03\u6574\u4E3A ${solved.widthMil} mil (${solved.widthMm} mm\uFF0C\u5B9E\u7B97 ${solved.actualZ0Ohm} \u03A9)\u3002` : `\u5EFA\u8BAE\u4F9D\u636E\u5F53\u524D\u53E0\u5C42\u5FAE\u8C03\u7EBF\u5BBD\u3002`;
        findings.push({
          id: `IMP-${idx++}`,
          net: cls.net,
          issue: "impedance-mismatch",
          measuredValue: na.estimatedZ0Ohm,
          expectedRange: `${(targetZ0 - tolOhm).toFixed(1)}-${(targetZ0 + tolOhm).toFixed(1)}`,
          unit: "\u03A9",
          location: firstLoc,
          severity: zErr > tolOhm * 1.6 ? "fail" : "warn",
          recommendation: `\u7F51\u7EDC ${cls.net} \u5728\u5C42 L${na.dominantLayer} \u7EBF\u5BBD ${na.dominantWidthMil.toFixed(1)} mil \u4F30\u7B97\u7279\u5F81\u963B\u6297\u4E3A ${na.estimatedZ0Ohm} \u03A9\uFF08\u76EE\u6807 ${targetZ0} \xB1${profile.impedanceTolerancePct}% \u03A9\uFF09\uFF0C${widthHint}`
        });
      }
      if (na.topology === "fly-by" && na.maxTapStubMil > profile.maxFlyByTapStubMil) {
        findings.push({
          id: `STUB-${idx++}`,
          net: cls.net,
          issue: "stub-too-long",
          measuredValue: na.maxTapStubMil,
          expectedRange: `<= ${profile.maxFlyByTapStubMil}`,
          unit: "mil",
          location: firstLoc,
          severity: "warn",
          recommendation: `Fly-by \u5206\u652F\u62BD\u5934\u957F\u5EA6 ${na.maxTapStubMil.toFixed(1)} mil \u8D85\u8FC7\u4E0A\u9650 ${profile.maxFlyByTapStubMil} mil\uFF0C\u5EFA\u8BAE\u7F29\u77ED\u5206\u652F\u4EE5\u964D\u4F4E\u53CD\u5C04\u632F\u94C3\u3002`
        });
      }
      if (na.viaCount > 0 && na.minViaStubResonanceGhz < profile.minViaStubResonanceGhz) {
        findings.push({
          id: `VSTUB-${idx++}`,
          net: cls.net,
          issue: "via-stub-resonance",
          measuredValue: na.minViaStubResonanceGhz,
          expectedRange: `>= ${profile.minViaStubResonanceGhz}`,
          unit: "GHz",
          location: firstLoc,
          severity: "warn",
          recommendation: `\u7F51\u7EDC ${cls.net} \u8FC7\u5B54\u6B8B\u6869\u7EA6 ${na.maxViaStubMil.toFixed(1)} mil\uFF08\u8C10\u632F\u70B9 ${na.minViaStubResonanceGhz} GHz < \u76EE\u6807 ${profile.minViaStubResonanceGhz} GHz\uFF09\uFF0C\u5EFA\u8BAE\u4F18\u5148\u8D70\u4E0B\u5C42\u5185\u7535\u5C42\u51CF\u5C11\u6B8B\u6869\u6216\u8BC4\u4F30\u80CC\u94BB/\u76F2\u5B54\u3002`
        });
      }
    }
    return findings;
  }

  // ../core/dist/audit/auditor.js
  function auditDdrPcb(snapshot, options = {}) {
    const standard = options.standard ?? "DDR3-1600";
    const profile = getDdrRuleProfile(standard, options.profileOverrides);
    const { layerPhysics, netClasses, netAnalyses, detectedTopology } = extractDdrTopologies(snapshot);
    const { diffPairAudits, byteLaneAudits, addrCmdAudit, flyByAudits } = auditDdrTiming(snapshot, netAnalyses, layerPhysics, profile);
    const crosstalkViolations = auditDdrCrosstalk(snapshot, netClasses, layerPhysics, profile);
    const referencePlaneViolations = auditReferencePlanes(snapshot, netClasses, layerPhysics);
    const terminationFindings = auditDdrTerminationAndSI(snapshot, netAnalyses, profile, layerPhysics);
    const findings = [];
    let fid = 1;
    for (const dp of diffPairAudits) {
      if (dp.status !== "pass") {
        findings.push({
          id: `F-${fid++}`,
          category: "diff-skew",
          severity: dp.status,
          net: dp.positiveNet,
          title: `\u5DEE\u5206\u5BF9 ${dp.pairName} \u7EC4\u5185\u504F\u659C\u8D85\u9650 (${dp.intraPairSkewPs} ps)`,
          detail: `${dp.positiveNet}=${dp.positiveDelayPs} ps, ${dp.negativeNet}=${dp.negativeDelayPs} ps, \u504F\u659C ${dp.intraPairSkewPs} ps > \u9650\u503C ${dp.maxAllowedSkewPs} ps`,
          recommendation: `\u5BF9\u8F83\u77ED\u7AEF ${dp.positiveDelayPs < dp.negativeDelayPs ? dp.positiveNet : dp.negativeNet} \u5B9E\u65BD\u7EC4\u5185\u76F8\u4F4D\u8865\u507F\u7ED5\u7EBF\uFF08\u9700\u8865 ${dp.intraPairSkewPs.toFixed(1)} ps\uFF09\u3002`
        });
      }
    }
    for (const bl of byteLaneAudits) {
      for (const m of bl.memberNets) {
        if (m.status !== "pass") {
          findings.push({
            id: `F-${fid++}`,
            category: "timing",
            severity: m.status,
            net: m.net,
            title: `Byte Lane ${bl.byteLane} \u7EC4\u5185\u7B49\u957F\u8D85\u9650: ${m.net} (${m.deltaToDqsPs >= 0 ? "+" : ""}${m.deltaToDqsPs} ps)`,
            detail: `\u98DE\u884C\u65F6\u95F4 ${m.flightTimePs} ps vs DQS \u53C2\u8003 ${bl.dqsRefDelayPs} ps\uFF0C\u88D5\u91CF ${m.marginPs} ps\uFF08\u9650\u503C \xB1${bl.maxAllowedSkewPs} ps\uFF09`,
            recommendation: m.deltaToDqsPs < 0 ? `\u5BF9 ${m.net} \u589E\u52A0\u7EA6 ${Math.abs(m.deltaToDqsPs).toFixed(1)} ps \u86C7\u5F62\u7ED5\u7EBF\u4EE5\u5BF9\u9F50 DQS${bl.byteLane}\u3002` : `${m.net} \u504F\u957F ${m.deltaToDqsPs.toFixed(1)} ps\uFF0C\u5EFA\u8BAE\u62C9\u957F DQS${bl.byteLane} \u53CA\u540C\u7EC4\u5176\u4F59\u8F83\u77ED\u6570\u636E\u7EBF\uFF0C\u6216\u7F29\u77ED ${m.net} \u8DEF\u5F84\u3002`
          });
        }
      }
    }
    if (addrCmdAudit) {
      for (const m of addrCmdAudit.members) {
        if (m.status !== "pass") {
          findings.push({
            id: `F-${fid++}`,
            category: "timing",
            severity: m.status,
            net: m.net,
            title: `ADDR/CMD \u7B49\u957F\u8D85\u9650: ${m.net} (${m.deltaToClkPs >= 0 ? "+" : ""}${m.deltaToClkPs} ps)`,
            detail: `\u98DE\u884C\u65F6\u95F4 ${m.flightTimePs} ps vs CLK \u53C2\u8003 ${addrCmdAudit.clkFlightTimePs} ps\uFF0C\u88D5\u91CF ${m.marginPs} ps\uFF08\u9650\u503C \xB1${addrCmdAudit.maxAllowedSkewPs} ps\uFF09`,
            recommendation: m.deltaToClkPs < 0 ? `\u5BF9 ${m.net} \u8865\u5145\u7EA6 ${Math.abs(m.deltaToClkPs).toFixed(1)} ps \u86C7\u5F62\u7ED5\u7EBF\u5BF9\u9F50\u65F6\u949F\u3002` : `${m.net} \u8F83 CLK \u504F\u957F ${m.deltaToClkPs.toFixed(1)} ps\uFF0C\u5EFA\u8BAE\u9002\u5F53\u589E\u52A0 CLK \u5EF6\u65F6\u6216\u7F29\u77ED ${m.net}\u3002`
          });
        }
      }
    }
    for (const fb of flyByAudits) {
      if (fb.status !== "pass") {
        findings.push({
          id: `F-${fid++}`,
          category: "fly-by",
          severity: fb.status,
          title: `Fly-by Write-Leveling \u7A97\u53E3\u5F02\u5E38 (${fb.dramDesignator} / Lane ${fb.byteLane})`,
          detail: `t_CLK(${fb.clkDelayPs} ps) - t_DQS(${fb.dqsDelayPs} ps) = ${fb.clkMinusDqsPs} ps\uFF0C\u5141\u8BB8\u7A97\u53E3 [${fb.allowedWindowPs[0]}, ${fb.allowedWindowPs[1]}] ps`,
          recommendation: `\u8C03\u6574 CLK \u6216 Byte Lane ${fb.byteLane} \u6574\u4F53\u5EF6\u65F6\uFF0C\u4F7F t_CLK - t_DQS \u843D\u5165 Write-Leveling \u53EF\u8865\u507F\u7A97\u53E3\u3002`
        });
      }
    }
    for (const na of netAnalyses) {
      if (na.topology === "t-branch" && na.tBranchArmSkewPs > profile.maxTBranchArmSkewPs) {
        findings.push({
          id: `F-${fid++}`,
          category: "t-branch",
          severity: "fail",
          net: na.classification.net,
          title: `T \u578B\u62D3\u6251\u5206\u652F\u4E0D\u5BF9\u79F0: ${na.classification.net} (${na.tBranchArmSkewPs} ps)`,
          detail: `T \u578B\u5206\u53C9\u70B9\u81F3\u5404\u9897\u7C92\u81C2\u957F\u5EF6\u65F6\u5DEE ${na.tBranchArmSkewPs} ps > \u9650\u503C ${profile.maxTBranchArmSkewPs} ps`,
          recommendation: `\u5728 T \u578B\u8F83\u77ED\u5206\u652F\u81C2\u4E0A\u8865\u507F\u7EA6 ${na.tBranchArmSkewPs.toFixed(1)} ps \u86C7\u5F62\u7ED5\u7EBF\uFF0C\u4F7F\u5DE6\u53F3\u4E24\u81C2\u5BF9\u79F0\u3002`
        });
      }
    }
    for (const x of crosstalkViolations) {
      findings.push({
        id: `F-${fid++}`,
        category: "crosstalk",
        severity: x.severity,
        net: x.netA,
        layer: x.layer,
        location: x.location,
        title: `3W/4W \u4E32\u6270\u98CE\u9669: ${x.netA} \u2194 ${x.netB} (\u95F4\u8DDD ${x.spacingRatioW}W, \u8026\u5408 ~${x.estimatedCouplingPct}%)`,
        detail: `\u5C42 ${x.layer} \u8FB9\u6CBF\u95F4\u8DDD ${x.edgeToEdgeSpacingMil} mil < \u8981\u6C42 ${x.requiredSpacingMil} mil\uFF0C\u5E73\u884C\u8026\u5408\u957F\u5EA6 ${x.parallelLengthMil} mil`,
        recommendation: x.recommendation
      });
    }
    for (const sp of referencePlaneViolations) {
      findings.push({
        id: `F-${fid++}`,
        category: "reference-plane",
        severity: sp.severity,
        net: sp.net,
        layer: sp.signalLayer,
        location: sp.crossingPoint,
        title: `\u53C2\u8003\u5E73\u9762\u8DE8\u5206\u5272/\u56DE\u6D41\u4E2D\u65AD: ${sp.net} (\u5C42 ${sp.signalLayer} \u2192 \u53C2\u8003\u5C42 ${sp.referenceLayer})`,
        detail: `\u5728 (${sp.crossingPoint.x}, ${sp.crossingPoint.y}) mil \u5904\u7EA6 ${sp.uncoveredLengthMil} mil \u8D70\u7EBF\u4E0B\u65B9\u7F3A\u5C11\u8FDE\u7EED\u53C2\u8003\u94DC\u76AE (${sp.reason})`,
        recommendation: sp.recommendation
      });
    }
    for (const tf of terminationFindings) {
      findings.push({
        id: `F-${fid++}`,
        category: tf.issue === "impedance-mismatch" ? "impedance" : "termination",
        severity: tf.severity,
        net: tf.net,
        location: tf.location,
        title: `${tf.issue === "missing-vtt" ? "\u7F3A\u5C11 VTT \u7AEF\u63A5" : tf.issue === "impedance-mismatch" ? "\u7279\u5F81\u963B\u6297\u504F\u79BB" : "\u7AEF\u63A5/\u6B8B\u6869\u5F02\u5E38"}: ${tf.net}`,
        detail: `\u5B9E\u6D4B ${tf.measuredValue} ${tf.unit}\uFF0C\u76EE\u6807\u8303\u56F4 ${tf.expectedRange} ${tf.unit}`,
        recommendation: tf.recommendation
      });
    }
    const nativeDrcViolations = snapshot.existingDrcViolations ?? [];
    for (const drc of nativeDrcViolations) {
      findings.push({
        id: `F-${fid++}`,
        category: "drc",
        severity: drc.severity === "error" ? "fail" : "warn",
        net: drc.net,
        layer: drc.layer,
        location: drc.x !== void 0 && drc.y !== void 0 ? { x: drc.x, y: drc.y } : void 0,
        title: `\u539F\u751F DRC \u8FDD\u89C4: ${drc.ruleName}`,
        detail: drc.message,
        recommendation: `\u4FEE\u590D\u8BE5\u539F\u751F DRC \u8FDD\u89C4\u4EE5\u786E\u4FDD\u53EF\u5236\u9020\u6027\u4E0E\u7535\u6C14\u5B89\u5168\u3002`
      });
    }
    const allTimingMargins = [];
    let timingFailCount = 0;
    let timingWarnCount = 0;
    for (const dp of diffPairAudits) {
      allTimingMargins.push(dp.marginPs);
      if (dp.status === "fail")
        timingFailCount++;
      else if (dp.status === "warn")
        timingWarnCount++;
    }
    for (const bl of byteLaneAudits) {
      for (const m of bl.memberNets) {
        allTimingMargins.push(m.marginPs);
        if (m.status === "fail")
          timingFailCount++;
        else if (m.status === "warn")
          timingWarnCount++;
      }
    }
    if (addrCmdAudit) {
      for (const m of addrCmdAudit.members) {
        allTimingMargins.push(m.marginPs);
        if (m.status === "fail")
          timingFailCount++;
        else if (m.status === "warn")
          timingWarnCount++;
      }
    }
    for (const fb of flyByAudits) {
      allTimingMargins.push(fb.marginPs);
      if (fb.status === "fail")
        timingFailCount++;
      else if (fb.status === "warn")
        timingWarnCount++;
    }
    for (const na of netAnalyses) {
      if (na.topology === "t-branch" && na.tBranchArmSkewPs > profile.maxTBranchArmSkewPs) {
        timingFailCount++;
        allTimingMargins.push(Number((profile.maxTBranchArmSkewPs - na.tBranchArmSkewPs).toFixed(2)));
      }
    }
    const worstIntraByteSkewPs = byteLaneAudits.length > 0 ? Math.max(...byteLaneAudits.map((b) => b.maxAbsSkewPs)) : 0;
    const worstDiffSkewPs = diffPairAudits.length > 0 ? Math.max(...diffPairAudits.map((d) => d.intraPairSkewPs)) : 0;
    const worstAddrCmdSkewPs = addrCmdAudit?.maxAbsSkewPs ?? 0;
    const minTimingMarginPs = allTimingMargins.length > 0 ? Number(Math.min(...allTimingMargins).toFixed(2)) : 0;
    let penalty = 0;
    penalty += timingFailCount * 6.5 + timingWarnCount * 1.5;
    penalty += crosstalkViolations.filter((c) => c.severity === "fail").length * 5 + crosstalkViolations.filter((c) => c.severity === "warn").length * 2;
    penalty += referencePlaneViolations.filter((r) => r.severity === "fail").length * 8 + referencePlaneViolations.filter((r) => r.severity === "warn").length * 3;
    penalty += terminationFindings.filter((t) => t.severity === "fail").length * 6 + terminationFindings.filter((t) => t.severity === "warn").length * 2;
    penalty += nativeDrcViolations.filter((d) => d.severity === "error").length * 10;
    const score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
    const hasFail = findings.some((f) => f.severity === "fail");
    const hasWarn = findings.some((f) => f.severity === "warn");
    const status = hasFail ? "fail" : hasWarn ? "warn" : "pass";
    return {
      projectName: snapshot.projectName,
      standard,
      auditedAt: (/* @__PURE__ */ new Date()).toISOString(),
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
        minTimingMarginPs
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
      findings
    };
  }

  // ../core/dist/tuning/obstacles.js
  var LayerObstacleMap = class {
    segmentsByLayer = /* @__PURE__ */ new Map();
    circles = [];
    keepouts = [];
    boardOutline;
    boardBBox;
    constructor(snapshot) {
      this.boardOutline = snapshot.boardOutline;
      this.boardBBox = snapshot.boardOutline ? polygonBBox(snapshot.boardOutline) : void 0;
      for (const tr of snapshot.tracks) {
        this.addTrackSegment(tr.id, tr.net, tr.layer, tr.start, tr.end, tr.width);
      }
      for (const v of snapshot.vias) {
        this.circles.push({
          id: v.id,
          net: v.net,
          layer: 12,
          // through-hole occupies all copper layers
          x: v.x,
          y: v.y,
          radius: Math.max(v.diameter / 2, v.holeDiameter / 2 + 4)
        });
      }
      for (const p of snapshot.pads) {
        this.circles.push({
          id: p.id,
          net: p.net,
          layer: p.layer,
          x: p.x,
          y: p.y,
          radius: Math.hypot(p.width / 2, p.height / 2)
        });
      }
      for (const k of snapshot.keepouts) {
        const blocksRouting = !k.ruleTypes || k.ruleTypes.length === 0 || k.ruleTypes.includes(5);
        if (!blocksRouting)
          continue;
        this.keepouts.push({
          layer: k.layer,
          polygon: k.polygon,
          bbox: polygonBBox(k.polygon)
        });
      }
    }
    addTrackSegment(id, net, layer, start, end, width) {
      const hw = width / 2;
      const arr = this.segmentsByLayer.get(layer) ?? [];
      arr.push({
        id,
        net,
        layer,
        start,
        end,
        halfWidth: hw,
        bbox: segmentBBox(start, end, hw)
      });
      this.segmentsByLayer.set(layer, arr);
    }
    removeTrackById(layer, id) {
      const arr = this.segmentsByLayer.get(layer);
      if (!arr)
        return;
      const filtered = arr.filter((s) => s.id !== id);
      this.segmentsByLayer.set(layer, filtered);
    }
    /**
     * Verify whether a candidate polyline of trace segments for `net` on `layer`
     * satisfies clearance against all other-net tracks, pads, vias, keepouts, board outline,
     * AND does not violate self-clearance against non-adjacent segments of the same net.
     */
    isPolylineClear(net, layer, segments, lineWidth, minClearanceMil, ignoredTrackIds, originalTrack) {
      const hw = lineWidth / 2;
      const layerSegs = this.segmentsByLayer.get(layer) ?? [];
      const ignoredSet = typeof ignoredTrackIds === "string" ? /* @__PURE__ */ new Set([ignoredTrackIds]) : ignoredTrackIds;
      const isUnchangedBaselineStub = (seg) => {
        if (!originalTrack)
          return false;
        const d1 = pointToSegmentDistance(seg.start, originalTrack.start, originalTrack.end).distance;
        const d2 = pointToSegmentDistance(seg.end, originalTrack.start, originalTrack.end).distance;
        return d1 < 0.35 && d2 < 0.35;
      };
      for (let sIdx = 0; sIdx < segments.length; sIdx++) {
        const seg = segments[sIdx];
        if (segments.length >= 3 && (sIdx === 0 || sIdx === segments.length - 1) && isUnchangedBaselineStub(seg)) {
          continue;
        }
        const segBox = segmentBBox(seg.start, seg.end, hw + minClearanceMil);
        if (this.boardOutline && this.boardBBox) {
          const edgeMargin = 15;
          if (seg.start.x < this.boardBBox.minX + edgeMargin || seg.start.x > this.boardBBox.maxX - edgeMargin || seg.start.y < this.boardBBox.minY + edgeMargin || seg.start.y > this.boardBBox.maxY - edgeMargin || seg.end.x < this.boardBBox.minX + edgeMargin || seg.end.x > this.boardBBox.maxX - edgeMargin || seg.end.y < this.boardBBox.minY + edgeMargin || seg.end.y > this.boardBBox.maxY - edgeMargin) {
            return false;
          }
          const mid = { x: (seg.start.x + seg.end.x) / 2, y: (seg.start.y + seg.end.y) / 2 };
          if (!pointInPolygon(seg.start, this.boardOutline) || !pointInPolygon(seg.end, this.boardOutline) || !pointInPolygon(mid, this.boardOutline)) {
            return false;
          }
        }
        for (const k of this.keepouts) {
          if (k.layer !== layer && k.layer !== 12)
            continue;
          if (!bboxOverlaps(segBox, k.bbox, 0))
            continue;
          const mid = { x: (seg.start.x + seg.end.x) / 2, y: (seg.start.y + seg.end.y) / 2 };
          if (pointInPolygon(seg.start, k.polygon) || pointInPolygon(seg.end, k.polygon) || pointInPolygon(mid, k.polygon)) {
            return false;
          }
        }
        for (const c of this.circles) {
          if (c.layer !== layer && c.layer !== 12 && c.layer !== 0)
            continue;
          if (c.net === net) {
            if (sIdx === 0 || sIdx === segments.length - 1)
              continue;
            const d2 = pointToSegmentDistance(c, seg.start, seg.end).distance;
            if (d2 < c.radius + hw + 2)
              return false;
            continue;
          }
          const req = c.radius + hw + minClearanceMil;
          if (c.x + req < segBox.minX || c.x - req > segBox.maxX || c.y + req < segBox.minY || c.y - req > segBox.maxY) {
            continue;
          }
          const d = pointToSegmentDistance(c, seg.start, seg.end).distance;
          if (d < req)
            return false;
        }
        for (const obs of layerSegs) {
          if (ignoredSet?.has(obs.id))
            continue;
          if (obs.net === net) {
            const isEndpoint = sIdx === 0 && (dist2D(seg.start, obs.start) < 2 || dist2D(seg.start, obs.end) < 2) || sIdx === segments.length - 1 && (dist2D(seg.end, obs.start) < 2 || dist2D(seg.end, obs.end) < 2);
            if (isEndpoint)
              continue;
            if (!bboxOverlaps(segBox, obs.bbox, 0))
              continue;
            const d2 = segmentToSegmentDistance(seg.start, seg.end, obs.start, obs.end);
            if (d2 < hw + obs.halfWidth + minClearanceMil)
              return false;
            continue;
          }
          const req = hw + obs.halfWidth + minClearanceMil;
          if (!bboxOverlaps(segBox, obs.bbox, obs.halfWidth))
            continue;
          const d = segmentToSegmentDistance(seg.start, seg.end, obs.start, obs.end);
          if (d < req)
            return false;
        }
      }
      return true;
    }
  };

  // ../core/dist/tuning/serpentine.js
  function generateChamferedSerpentinePoints(start, end, meanderCount, amplitude, halfPitch, chamferRatio, mode, leadInMargin, offsetFraction = 0.5) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const segLen = Math.hypot(dx, dy);
    const ux = dx / segLen;
    const uy = dy / segLen;
    const nx = -uy;
    const ny = ux;
    const toWorld = (u, v) => ({
      x: Number((start.x + ux * u + nx * v).toFixed(3)),
      y: Number((start.y + uy * u + ny * v).toFixed(3))
    });
    const c = Math.min(amplitude * chamferRatio, halfPitch * 0.22, amplitude * 0.42);
    const spanUsed = meanderCount * halfPitch;
    const slack = Math.max(0, segLen - 2 * leadInMargin - spanUsed);
    const clampedOffset = Math.max(0, Math.min(1, offsetFraction));
    const startU = leadInMargin + slack * clampedOffset;
    const pts = [toWorld(0, 0)];
    if (startU > 0.5) {
      pts.push(toWorld(startU, 0));
    }
    for (let k = 0; k < meanderCount; k++) {
      const u0 = startU + k * halfPitch;
      const u1 = u0 + halfPitch;
      const dir = mode === "positive" ? 1 : mode === "negative" ? -1 : k % 2 === 0 ? 1 : -1;
      if (c > 0.25) {
        pts.push(toWorld(u0 + c, dir * c));
        if (amplitude > 2 * c + 0.25) {
          pts.push(toWorld(u0 + c, dir * (amplitude - c)));
        }
        pts.push(toWorld(u0 + 2 * c, dir * amplitude));
        pts.push(toWorld(u1 - 2 * c, dir * amplitude));
        if (amplitude > 2 * c + 0.25) {
          pts.push(toWorld(u1 - c, dir * (amplitude - c)));
        }
        pts.push(toWorld(u1 - c, dir * c));
        pts.push(toWorld(u1, 0));
      } else {
        pts.push(toWorld(u0, dir * amplitude));
        pts.push(toWorld(u1, dir * amplitude));
        pts.push(toWorld(u1, 0));
      }
    }
    const endU = startU + spanUsed;
    if (segLen - endU > 0.5) {
      pts.push(toWorld(segLen, 0));
    }
    const deduped = [];
    for (const p of pts) {
      if (deduped.length === 0 || dist2D(deduped[deduped.length - 1], p) > 0.25) {
        deduped.push(p);
      }
    }
    const cleaned = [];
    for (const p of deduped) {
      while (cleaned.length >= 2) {
        const a = cleaned[cleaned.length - 2];
        const b = cleaned[cleaned.length - 1];
        const v1x = b.x - a.x;
        const v1y = b.y - a.y;
        const v2x = p.x - b.x;
        const v2y = p.y - b.y;
        const len1 = Math.hypot(v1x, v1y);
        const len2 = Math.hypot(v2x, v2y);
        if (len1 > 1e-4 && len2 > 1e-4) {
          const cross = Math.abs(v1x * v2y - v1y * v2x) / (len1 * len2);
          const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
          if (cross < 1e-3 && dot > 0.999) {
            cleaned.pop();
            continue;
          }
        }
        break;
      }
      cleaned.push(p);
    }
    let totalLengthMil = 0;
    for (let i = 0; i < cleaned.length - 1; i++) {
      totalLengthMil += dist2D(cleaned[i], cleaned[i + 1]);
    }
    return {
      points: cleaned,
      totalLengthMil,
      addedLengthMil: Math.max(0, totalLengthMil - segLen)
    };
  }
  function solveSerpentineForTrack(track, obstacleMap, options) {
    if (track.isArc || track.locked)
      return null;
    const segLen = dist2D(track.start, track.end);
    const { tuning } = options.profile;
    const lineW = Math.max(track.width, 3);
    const delayPerMil = options.layerModel?.propagationDelayPsPerMil ?? 0.165;
    if (options.targetAddedLengthMil < 3) {
      return null;
    }
    const tightClearance = Math.max(4.5, Math.min(tuning.minClearanceMil, lineW * 0.9));
    const clearanceTiers = [
      {
        clearanceMil: tuning.minClearanceMil,
        pitchMult: tuning.meanderPitchMultiplier,
        minAmpMil: tuning.minAmplitudeMil,
        leadRatio: 0.15
      }
    ];
    if (tightClearance < tuning.minClearanceMil - 0.4) {
      clearanceTiers.push({
        clearanceMil: tightClearance,
        pitchMult: Math.max(2.3, tuning.meanderPitchMultiplier * 0.8),
        minAmpMil: Math.min(tuning.minAmplitudeMil, Math.max(6, lineW * 1.35)),
        leadRatio: 0.1
      });
    }
    const isDiffPhase = Boolean(options.isDiffPhaseMatch);
    const modes = isDiffPhase ? ["positive", "negative", "symmetric"] : ["symmetric", "positive", "negative"];
    let best = null;
    for (const tier of clearanceTiers) {
      const pitchMult = isDiffPhase ? Math.max(2.4, tier.pitchMult * 0.85) : tier.pitchMult;
      const minHalfPitch = Math.max(lineW * pitchMult, lineW + tier.clearanceMil * 2.1);
      const leadMargin = Math.min(tuning.preferredEndMarginMil, segLen * tier.leadRatio);
      const usableLen = segLen - 2 * leadMargin;
      if (usableLen < minHalfPitch * 1.02)
        continue;
      const maxBumps = Math.min(28, Math.floor(usableLen / minHalfPitch));
      if (maxBumps < 1)
        continue;
      for (const mode of modes) {
        for (let n = 1; n <= maxBumps; n++) {
          const widePitch = Math.min(minHalfPitch * 1.6, usableLen / n);
          const pitchCandidates = widePitch > minHalfPitch * 1.15 ? isDiffPhase ? [minHalfPitch, widePitch] : [widePitch, minHalfPitch] : [widePitch];
          for (const halfPitch of pitchCandidates) {
            if (halfPitch < minHalfPitch * 0.99)
              continue;
            const slack = Math.max(0, usableLen - n * halfPitch);
            const offsetCandidates = isDiffPhase ? slack > 18 ? [0.06, 0.94, 0.16, 0.84, 0.5] : slack > 6 ? [0.05, 0.95, 0.5] : [0.5] : slack > 18 ? [0.5, 0.08, 0.92, 0.28, 0.72] : slack > 6 ? [0.5, 0.05, 0.95] : [0.5];
            const kFactor = 2 - 4 * tuning.chamferRatio * (2 - Math.SQRT2);
            const exactAmp = options.targetAddedLengthMil / (n * Math.max(0.8, kFactor));
            const phaseMaxAmp = isDiffPhase ? Math.min(tuning.maxAmplitudeMil, Math.max(30, lineW * 4.8)) : tuning.maxAmplitudeMil;
            const ampCandidates = [];
            if (exactAmp >= tier.minAmpMil && exactAmp <= phaseMaxAmp) {
              ampCandidates.push(exactAmp);
            } else if (exactAmp > phaseMaxAmp && exactAmp <= tuning.maxAmplitudeMil) {
              ampCandidates.push(phaseMaxAmp, exactAmp);
            }
            if (exactAmp > tuning.maxAmplitudeMil) {
              ampCandidates.push(tuning.maxAmplitudeMil);
            }
            for (const scale of [0.85, 0.7, 0.55, 0.4, 0.25]) {
              const a = Math.min(exactAmp, tuning.maxAmplitudeMil) * scale;
              if (a >= tier.minAmpMil)
                ampCandidates.push(a);
            }
            if (ampCandidates.length === 0 && exactAmp >= tier.minAmpMil * 0.75) {
              ampCandidates.push(tier.minAmpMil);
            }
            for (const rawAmp of ampCandidates) {
              for (const offsetFrac of offsetCandidates) {
                let amp = rawAmp;
                let gen = generateChamferedSerpentinePoints(track.start, track.end, n, amp, halfPitch, tuning.chamferRatio, mode, leadMargin, offsetFrac);
                if (rawAmp === exactAmp && gen.addedLengthMil > 0.1) {
                  for (let it = 0; it < 3; it++) {
                    const err = options.targetAddedLengthMil - gen.addedLengthMil;
                    if (Math.abs(err) < 0.25)
                      break;
                    amp = Math.max(tier.minAmpMil, Math.min(tuning.maxAmplitudeMil, amp + err / (n * Math.max(0.8, kFactor))));
                    gen = generateChamferedSerpentinePoints(track.start, track.end, n, amp, halfPitch, tuning.chamferRatio, mode, leadMargin, offsetFrac);
                  }
                }
                if (gen.addedLengthMil < 2)
                  continue;
                if (gen.addedLengthMil > options.targetAddedLengthMil + 4)
                  continue;
                const segments = [];
                for (let i = 0; i < gen.points.length - 1; i++) {
                  segments.push({ start: gen.points[i], end: gen.points[i + 1] });
                }
                const clear = obstacleMap.isPolylineClear(track.net, track.layer, segments, lineW, tier.clearanceMil, options.ignoredTrackIds ?? track.id, { start: track.start, end: track.end });
                if (!clear)
                  continue;
                const deficit = Math.abs(options.targetAddedLengthMil - gen.addedLengthMil);
                const modeBonus = isDiffPhase ? mode === "symmetric" ? 1.2 : 0 : mode === "symmetric" ? 0 : 1.5;
                const offsetPenalty = isDiffPhase ? Math.min(offsetFrac, 1 - offsetFrac) * 0.8 : Math.abs(offsetFrac - 0.5) * 0.6;
                const couplingSpanPenalty = isDiffPhase ? n * halfPitch / Math.max(segLen, 1) * 2.5 : 0;
                const aspectPenalty = amp / Math.max(halfPitch, 1) > 2.2 ? 3 : 0;
                const compactPenalty = n * 0.08;
                const candidateScore = deficit + modeBonus + offsetPenalty + couplingSpanPenalty + aspectPenalty + compactPenalty;
                if (!best || candidateScore < best.score) {
                  best = {
                    mode,
                    meanderCount: n,
                    amplitude: amp,
                    halfPitch,
                    points: gen.points,
                    totalLengthMil: gen.totalLengthMil,
                    addedLengthMil: gen.addedLengthMil,
                    score: candidateScore
                  };
                }
                break;
              }
              const preferredModeMet3 = isDiffPhase ? best?.mode !== "symmetric" : best?.mode === "symmetric";
              if (best && Math.abs(options.targetAddedLengthMil - best.addedLengthMil) < 0.8 && preferredModeMet3) {
                break;
              }
            }
            const preferredModeMet2 = isDiffPhase ? best?.mode !== "symmetric" : best?.mode === "symmetric";
            if (best && Math.abs(options.targetAddedLengthMil - best.addedLengthMil) < 0.8 && preferredModeMet2) {
              break;
            }
          }
          const preferredModeMet = isDiffPhase ? best?.mode !== "symmetric" : best?.mode === "symmetric";
          if (best && Math.abs(options.targetAddedLengthMil - best.addedLengthMil) < 0.8 && preferredModeMet) {
            break;
          }
        }
      }
      if (best)
        break;
    }
    if (!best)
      return null;
    const newSegments = [];
    for (let i = 0; i < best.points.length - 1; i++) {
      newSegments.push({ start: best.points[i], end: best.points[i + 1] });
    }
    return {
      net: track.net,
      layer: track.layer,
      removedTrackId: track.id,
      originalLengthMil: Number(segLen.toFixed(2)),
      newLengthMil: Number(best.totalLengthMil.toFixed(2)),
      addedLengthMil: Number(best.addedLengthMil.toFixed(2)),
      addedDelayPs: Number((best.addedLengthMil * delayPerMil).toFixed(2)),
      lineWidthMil: lineW,
      meanderCount: best.meanderCount,
      amplitudeMil: Number(best.amplitude.toFixed(2)),
      pitchMil: Number((best.halfPitch * 2).toFixed(2)),
      newSegments
    };
  }

  // ../core/dist/tuning/planner.js
  function planDdrTuning(snapshot, options = {}) {
    const standard = options.standard ?? "DDR3-1600";
    const profile = getDdrRuleProfile(standard, options.profileOverrides);
    const audit = auditDdrPcb(snapshot, options);
    const { layerPhysics, netAnalyses } = extractDdrTopologies(snapshot);
    const obstacleMap = new LayerObstacleMap(snapshot);
    const usedTrackIds = /* @__PURE__ */ new Set();
    const allowedNetSet = options.targetNets && options.targetNets.length > 0 ? new Set(options.targetNets) : void 0;
    const analysisByNet = new Map(netAnalyses.map((n) => [n.classification.net, n]));
    const projectedDelayByNet = /* @__PURE__ */ new Map();
    for (const na of netAnalyses) {
      projectedDelayByNet.set(na.classification.net, na.flightTimePs);
    }
    const actions = [];
    const junctionsByNet = /* @__PURE__ */ new Map();
    for (const p of snapshot.pads) {
      if (!p.net)
        continue;
      const arr = junctionsByNet.get(p.net) ?? [];
      arr.push({ x: p.x, y: p.y });
      junctionsByNet.set(p.net, arr);
    }
    for (const v of snapshot.vias) {
      if (!v.net)
        continue;
      const arr = junctionsByNet.get(v.net) ?? [];
      arr.push({ x: v.x, y: v.y });
      junctionsByNet.set(v.net, arr);
    }
    const getCandidateTracksForNet = (net, allowedIds) => {
      const na = analysisByNet.get(net);
      const onRouteIds = /* @__PURE__ */ new Set();
      if (na) {
        for (const r of na.pinPairRoutes) {
          for (const id of r.trackIds)
            onRouteIds.add(id);
        }
      }
      const eligible = snapshot.tracks.filter((t) => {
        if (t.isArc || t.locked || usedTrackIds.has(t.id))
          return false;
        if (allowedIds && !allowedIds.has(t.id))
          return false;
        const belongsToNet = onRouteIds.size > 0 ? onRouteIds.has(t.id) : t.net === net;
        return belongsToNet && dist2D(t.start, t.end) >= 2;
      });
      const isSameDirCollinear = (ax, ay, bx, by, cx, cy) => {
        const v1x = bx - ax, v1y = by - ay;
        const v2x = cx - bx, v2y = cy - by;
        const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
        if (l1 < 0.5 || l2 < 0.5)
          return false;
        const cross = Math.abs(v1x * v2y - v1y * v2x) / (l1 * l2);
        const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
        return cross < 1e-4 && dot > 0.9999;
      };
      const allNetTracksByLayer = /* @__PURE__ */ new Map();
      for (const t of snapshot.tracks) {
        if (t.isArc)
          continue;
        const k = `${t.net}::${t.layer}`;
        const arr = allNetTracksByLayer.get(k) ?? [];
        arr.push(t);
        allNetTracksByLayer.set(k, arr);
      }
      const isCleanInteriorJunction = (tNet, layer, pt) => {
        const pv = junctionsByNet.get(tNet) ?? [];
        if (pv.some((q) => dist2D(q, pt) < 2.5))
          return false;
        const segs = allNetTracksByLayer.get(`${tNet}::${layer}`) ?? [];
        let touching = 0;
        for (const s of segs) {
          if (dist2D(s.start, pt) < 0.8 || dist2D(s.end, pt) < 0.8)
            touching++;
        }
        return touching === 2;
      };
      const consumed = /* @__PURE__ */ new Set();
      const chains = [];
      for (const seed of eligible) {
        if (consumed.has(seed.id))
          continue;
        consumed.add(seed.id);
        let curStart = { ...seed.start };
        let curEnd = { ...seed.end };
        const ids = [seed.id];
        if (dist2D(curStart, curEnd) < 35) {
          let grew = true;
          while (grew) {
            grew = false;
            for (const cand of eligible) {
              if (consumed.has(cand.id))
                continue;
              if (cand.net !== seed.net || cand.layer !== seed.layer)
                continue;
              if (Math.abs(cand.width - seed.width) > 0.2)
                continue;
              if (dist2D(cand.start, cand.end) >= 35)
                continue;
              if (dist2D(curEnd, cand.start) < 0.05 && isSameDirCollinear(curStart.x, curStart.y, curEnd.x, curEnd.y, cand.end.x, cand.end.y) && isCleanInteriorJunction(seed.net, seed.layer, curEnd)) {
                curEnd = { ...cand.end };
                ids.push(cand.id);
                consumed.add(cand.id);
                grew = true;
                break;
              }
              if (dist2D(curEnd, cand.end) < 0.05 && isSameDirCollinear(curStart.x, curStart.y, curEnd.x, curEnd.y, cand.start.x, cand.start.y) && isCleanInteriorJunction(seed.net, seed.layer, curEnd)) {
                curEnd = { ...cand.start };
                ids.push(cand.id);
                consumed.add(cand.id);
                grew = true;
                break;
              }
              if (dist2D(cand.end, curStart) < 0.05 && isSameDirCollinear(cand.start.x, cand.start.y, curStart.x, curStart.y, curEnd.x, curEnd.y) && isCleanInteriorJunction(seed.net, seed.layer, curStart)) {
                curStart = { ...cand.start };
                ids.unshift(cand.id);
                consumed.add(cand.id);
                grew = true;
                break;
              }
              if (dist2D(cand.start, curStart) < 0.05 && isSameDirCollinear(cand.end.x, cand.end.y, curStart.x, curStart.y, curEnd.x, curEnd.y) && isCleanInteriorJunction(seed.net, seed.layer, curStart)) {
                curStart = { ...cand.end };
                ids.unshift(cand.id);
                consumed.add(cand.id);
                grew = true;
                break;
              }
            }
          }
        }
        if (dist2D(curStart, curEnd) >= 35) {
          chains.push({
            track: {
              ...seed,
              id: ids[0],
              start: curStart,
              end: curEnd
            },
            constituentIds: ids
          });
        }
      }
      return chains.sort((a, b) => dist2D(b.track.start, b.track.end) - dist2D(a.track.start, a.track.end));
    };
    const trackById = new Map(snapshot.tracks.map((t) => [t.id, t]));
    const rollbackReplacement = (rep) => {
      const allRemoved = [rep.removedTrackId, ...rep.additionalRemovedTrackIds ?? []];
      rep.newSegments.forEach((_, idx) => {
        obstacleMap.removeTrackById(rep.layer, `${rep.removedTrackId}_serp_${idx}`);
      });
      for (const rid of allRemoved) {
        usedTrackIds.delete(rid);
        const originalTrack = trackById.get(rid);
        if (originalTrack) {
          obstacleMap.addTrackSegment(originalTrack.id, originalTrack.net, originalTrack.layer, originalTrack.start, originalTrack.end, originalTrack.width);
        }
      }
    };
    const commitReplacement = (rep) => {
      const allRemoved = [rep.removedTrackId, ...rep.additionalRemovedTrackIds ?? []];
      for (const rid of allRemoved) {
        usedTrackIds.add(rid);
        obstacleMap.removeTrackById(rep.layer, rid);
      }
      rep.newSegments.forEach((seg, idx) => {
        obstacleMap.addTrackSegment(`${rep.removedTrackId}_serp_${idx}`, rep.net, rep.layer, seg.start, seg.end, rep.lineWidthMil);
      });
    };
    const tuneSingleNet = (net, targetDelayPs, reason, allowedTrackIds) => {
      if (allowedNetSet && !allowedNetSet.has(net))
        return null;
      const curDelay = projectedDelayByNet.get(net);
      if (curDelay === void 0)
        return null;
      const reqDelay = Number((targetDelayPs - curDelay).toFixed(2));
      if (reqDelay <= 0.8)
        return null;
      const candidates = getCandidateTracksForNet(net, allowedTrackIds);
      const replacements = [];
      let remainingDelayPs = reqDelay;
      for (const { track: tr, constituentIds } of candidates) {
        if (remainingDelayPs <= 0.8)
          break;
        const model = layerPhysics.get(tr.layer);
        const psPerMil = model?.propagationDelayPsPerMil ?? 0.165;
        const targetLenMil = remainingDelayPs / psPerMil;
        const rep = solveSerpentineForTrack(tr, obstacleMap, {
          targetAddedLengthMil: targetLenMil,
          profile,
          layerModel: model,
          ignoredTrackIds: new Set(constituentIds),
          isDiffPhaseMatch: reason === "diff-intra-pair"
        });
        if (!rep)
          continue;
        if (constituentIds.length > 1) {
          rep.additionalRemovedTrackIds = constituentIds.slice(1);
        }
        commitReplacement(rep);
        replacements.push(rep);
        remainingDelayPs = Math.max(0, Number((remainingDelayPs - rep.addedDelayPs).toFixed(2)));
      }
      const achievedDelayPs = Number(replacements.reduce((s, r) => s + r.addedDelayPs, 0).toFixed(2));
      const residualErrorPs = Number(Math.max(0, reqDelay - achievedDelayPs).toFixed(2));
      projectedDelayByNet.set(net, Number((curDelay + achievedDelayPs).toFixed(2)));
      const status = replacements.length === 0 ? "blocked" : residualErrorPs <= Math.max(3, reqDelay * 0.15) ? "planned" : "partial";
      const action = {
        net,
        reason,
        targetDelayPs: Number(targetDelayPs.toFixed(2)),
        currentDelayPs: Number(curDelay.toFixed(2)),
        requiredAddedDelayPs: reqDelay,
        achievedAddedDelayPs: achievedDelayPs,
        residualErrorPs,
        replacements,
        status,
        note: status === "blocked" ? `\u672A\u627E\u5230\u6EE1\u8DB3 ${profile.tuning.minClearanceMil} mil \u5B89\u5168\u95F4\u8DDD\u7684\u53EF\u7528\u76F4\u7EBF\u6BB5\uFF0C\u5EFA\u8BAE\u624B\u5DE5\u817E\u51FA\u7ED5\u7EBF\u901A\u9053\u3002` : status === "partial" ? `\u53D7\u5468\u56F4\u5E03\u7EBF\u7A7A\u95F4\u9650\u5236\uFF0C\u5DF2\u5B89\u5168\u8865\u507F ${achievedDelayPs} ps\uFF08\u5269\u4F59 ${residualErrorPs} ps\uFF09\u3002` : void 0
      };
      actions.push(action);
      return action;
    };
    const tBranchSharedTrunkIds = /* @__PURE__ */ new Map();
    for (const na of netAnalyses) {
      if (na.topology !== "t-branch" || na.pinPairRoutes.length < 2)
        continue;
      const shortRoute = na.pinPairRoutes[0];
      const longRoute = na.pinPairRoutes[na.pinPairRoutes.length - 1];
      const longTrackSet = new Set(longRoute.trackIds);
      const sharedTrunk = new Set(shortRoute.trackIds.filter((id) => longTrackSet.has(id)));
      if (sharedTrunk.size > 0) {
        tBranchSharedTrunkIds.set(na.classification.net, sharedTrunk);
      }
      if (na.tBranchArmSkewPs > profile.maxTBranchArmSkewPs) {
        const shortOnlyTrackIds = new Set(shortRoute.trackIds.filter((id) => !longTrackSet.has(id)));
        if (shortOnlyTrackIds.size > 0) {
          const deltaNeeded = longRoute.totalDelayPs - shortRoute.totalDelayPs;
          const curNetDelay = projectedDelayByNet.get(na.classification.net) ?? na.flightTimePs;
          const act = tuneSingleNet(na.classification.net, curNetDelay + deltaNeeded, "t-branch-balance", shortOnlyTrackIds);
          if (act) {
            const newAvg = Number(((shortRoute.totalDelayPs + act.achievedAddedDelayPs + longRoute.totalDelayPs) / 2).toFixed(2));
            projectedDelayByNet.set(na.classification.net, newAvg);
          }
        }
      }
    }
    const liftedPairTargets = /* @__PURE__ */ new Map();
    if (audit.addrCmdAudit) {
      const clkPairs = audit.diffPairAudits.filter((d) => d.kind === "CLK");
      for (const clkPair of clkPairs) {
        const ch = analysisByNet.get(clkPair.positiveNet)?.classification.channel;
        const pD = projectedDelayByNet.get(clkPair.positiveNet) ?? clkPair.positiveDelayPs;
        const nD = projectedDelayByNet.get(clkPair.negativeNet) ?? clkPair.negativeDelayPs;
        let baseTarget = Math.max(pD, nD);
        const matchingMembers = audit.addrCmdAudit.members.filter((m) => {
          const mCh = analysisByNet.get(m.net)?.classification.channel;
          return ch ? mCh === ch : !mCh || clkPairs.length === 1;
        });
        if (matchingMembers.length === 0)
          continue;
        const memberDelays = matchingMembers.map((m) => projectedDelayByNet.get(m.net) ?? m.flightTimePs);
        const maxAddrDelay = Math.max(...memberDelays, baseTarget);
        const minAddrDelay = Math.min(...memberDelays, baseTarget);
        if (maxAddrDelay - baseTarget > profile.maxAddrCmdToClkSkewPs * 0.85) {
          let candidateTarget = maxAddrDelay - profile.maxAddrCmdToClkSkewPs * 0.25;
          if (minAddrDelay < baseTarget - profile.maxAddrCmdToClkSkewPs * 0.5) {
            candidateTarget = Math.min(candidateTarget, (minAddrDelay + maxAddrDelay) / 2);
          }
          baseTarget = Number(Math.max(baseTarget, candidateTarget).toFixed(2));
        }
        liftedPairTargets.set(clkPair.pairName, baseTarget);
      }
    }
    for (const lane of audit.byteLaneAudits) {
      if (!lane.dqsPositiveNet || !lane.dqsNegativeNet)
        continue;
      const dp = audit.diffPairAudits.find((d) => d.positiveNet === lane.dqsPositiveNet && d.negativeNet === lane.dqsNegativeNet);
      if (!dp)
        continue;
      const pD = projectedDelayByNet.get(dp.positiveNet) ?? dp.positiveDelayPs;
      const nD = projectedDelayByNet.get(dp.negativeNet) ?? dp.negativeDelayPs;
      let baseTarget = Math.max(pD, nD);
      const memberDelays = lane.memberNets.map((m) => projectedDelayByNet.get(m.net) ?? m.flightTimePs);
      const maxMemberDelay = Math.max(...memberDelays, baseTarget);
      const minMemberDelay = Math.min(...memberDelays, baseTarget);
      if (maxMemberDelay - baseTarget > profile.maxIntraByteSkewPs * 0.85) {
        let candidateTarget = maxMemberDelay - profile.maxIntraByteSkewPs * 0.25;
        if (minMemberDelay < baseTarget - profile.maxIntraByteSkewPs * 0.5) {
          candidateTarget = Math.min(candidateTarget, (minMemberDelay + maxMemberDelay) / 2);
        }
        baseTarget = Number(Math.max(baseTarget, candidateTarget).toFixed(2));
      }
      liftedPairTargets.set(dp.pairName, baseTarget);
    }
    for (const dp of audit.diffPairAudits) {
      const pDly = projectedDelayByNet.get(dp.positiveNet) ?? dp.positiveDelayPs;
      const nDly = projectedDelayByNet.get(dp.negativeNet) ?? dp.negativeDelayPs;
      const baselineSkew = Math.abs(pDly - nDly);
      const pureDeskewTarget = Math.max(pDly, nDly);
      const liftedTarget = liftedPairTargets.get(dp.pairName) ?? pureDeskewTarget;
      const skewTol = Math.min(profile.maxDiffIntraPairSkewPs * 0.5, 2.5);
      const isLiftingPair = liftedTarget > pureDeskewTarget + 1;
      const actionsStartLen = actions.length;
      const actP = liftedTarget - pDly > skewTol ? tuneSingleNet(dp.positiveNet, liftedTarget, "diff-intra-pair", tBranchSharedTrunkIds.get(dp.positiveNet)) : null;
      const actN = liftedTarget - nDly > skewTol ? tuneSingleNet(dp.negativeNet, liftedTarget, "diff-intra-pair", tBranchSharedTrunkIds.get(dp.negativeNet)) : null;
      if (isLiftingPair) {
        const newP = projectedDelayByNet.get(dp.positiveNet) ?? pDly;
        const newN = projectedDelayByNet.get(dp.negativeNet) ?? nDly;
        const newSkew = Math.abs(newP - newN);
        const maxAcceptableSkew = Math.max(baselineSkew + 0.5, profile.maxDiffIntraPairSkewPs * 0.65);
        if (newSkew > maxAcceptableSkew) {
          for (const act of [actP, actN]) {
            if (!act)
              continue;
            for (const rep of act.replacements) {
              rollbackReplacement(rep);
            }
          }
          actions.length = actionsStartLen;
          projectedDelayByNet.set(dp.positiveNet, pDly);
          projectedDelayByNet.set(dp.negativeNet, nDly);
          if (pureDeskewTarget - pDly > skewTol) {
            tuneSingleNet(dp.positiveNet, pureDeskewTarget, "diff-intra-pair", tBranchSharedTrunkIds.get(dp.positiveNet));
          }
          if (pureDeskewTarget - nDly > skewTol) {
            tuneSingleNet(dp.negativeNet, pureDeskewTarget, "diff-intra-pair", tBranchSharedTrunkIds.get(dp.negativeNet));
          }
        }
      }
    }
    for (const lane of audit.byteLaneAudits) {
      const dqsP = lane.dqsPositiveNet;
      const dqsN = lane.dqsNegativeNet;
      const dqsPDelay = dqsP ? projectedDelayByNet.get(dqsP) ?? lane.dqsRefDelayPs : lane.dqsRefDelayPs;
      const dqsNDelay = dqsN ? projectedDelayByNet.get(dqsN) ?? lane.dqsRefDelayPs : lane.dqsRefDelayPs;
      const laneTargetPs = (dqsPDelay + dqsNDelay) / 2;
      const triggerThreshold = profile.maxIntraByteSkewPs * 0.55;
      for (const m of lane.memberNets) {
        const cur = projectedDelayByNet.get(m.net) ?? m.flightTimePs;
        if (laneTargetPs - cur > triggerThreshold) {
          tuneSingleNet(m.net, laneTargetPs, "intra-byte-skew");
        }
      }
    }
    if (audit.addrCmdAudit) {
      const clkPairs = audit.diffPairAudits.filter((d) => d.kind === "CLK");
      let defaultClkTargetPs = audit.addrCmdAudit.clkFlightTimePs;
      const clkTargetByChannel = /* @__PURE__ */ new Map();
      for (const cp of clkPairs) {
        const pD = projectedDelayByNet.get(cp.positiveNet) ?? cp.positiveDelayPs;
        const nD = projectedDelayByNet.get(cp.negativeNet) ?? cp.negativeDelayPs;
        const avg = (pD + nD) / 2;
        const ch = analysisByNet.get(cp.positiveNet)?.classification.channel;
        if (ch)
          clkTargetByChannel.set(ch, avg);
        if (cp === clkPairs[0])
          defaultClkTargetPs = avg;
      }
      const triggerThreshold = profile.maxAddrCmdToClkSkewPs * 0.55;
      for (const m of audit.addrCmdAudit.members) {
        const ch = analysisByNet.get(m.net)?.classification.channel;
        const clkTargetPs = (ch ? clkTargetByChannel.get(ch) : void 0) ?? defaultClkTargetPs;
        const cur = projectedDelayByNet.get(m.net) ?? m.flightTimePs;
        if (clkTargetPs - cur > triggerThreshold) {
          tuneSingleNet(m.net, clkTargetPs, "addr-cmd-skew", tBranchSharedTrunkIds.get(m.net));
        }
      }
    }
    const existingPairSet = new Set((snapshot.existingDiffPairs ?? []).map((p) => `${p.positiveNet}::${p.negativeNet}`));
    const addedLenByNet = /* @__PURE__ */ new Map();
    for (const act of actions) {
      for (const rep of act.replacements) {
        addedLenByNet.set(rep.net, (addedLenByNet.get(rep.net) ?? 0) + rep.addedLengthMil);
      }
    }
    const diffPairsToCreate = audit.diffPairAudits.filter((dp) => {
      if (existingPairSet.has(`${dp.positiveNet}::${dp.negativeNet}`))
        return false;
      const pNa = analysisByNet.get(dp.positiveNet);
      const nNa = analysisByNet.get(dp.negativeNet);
      if (!pNa || !nNa || pNa.dominantLayer !== nNa.dominantLayer)
        return false;
      const pLen = pNa.totalRoutedLengthMil + (addedLenByNet.get(dp.positiveNet) ?? 0);
      const nLen = nNa.totalRoutedLengthMil + (addedLenByNet.get(dp.negativeNet) ?? 0);
      return Math.abs(pLen - nLen) <= 9.5;
    }).map((dp) => ({
      name: dp.pairName,
      positiveNet: dp.positiveNet,
      negativeNet: dp.negativeNet
    }));
    const existingGroupNames = new Set((snapshot.existingEqualLengthGroups ?? []).map((g) => g.name));
    const equalLengthGroupsToCreate = [];
    for (const bl of audit.byteLaneAudits) {
      const groupName = `DDR_BYTE_LANE_${bl.byteLane}`;
      if (!existingGroupNames.has(groupName)) {
        const nets = [
          ...bl.dqsPositiveNet ? [bl.dqsPositiveNet] : [],
          ...bl.dqsNegativeNet ? [bl.dqsNegativeNet] : [],
          ...bl.memberNets.map((m) => m.net)
        ];
        if (nets.length >= 2) {
          equalLengthGroupsToCreate.push({ name: groupName, nets });
        }
      }
    }
    if (audit.addrCmdAudit) {
      const channels = new Set(audit.addrCmdAudit.members.map((m) => analysisByNet.get(m.net)?.classification.channel).filter((c) => Boolean(c)));
      if (channels.size > 1) {
        for (const ch of [...channels].sort()) {
          const groupName = `DDR_CH${ch}_ADDR_CMD`;
          if (!existingGroupNames.has(groupName)) {
            const clkNets = netAnalyses.filter((n) => n.classification.groupKind === "CLK" && n.classification.channel === ch).map((n) => n.classification.net);
            const caNets = audit.addrCmdAudit.members.filter((m) => analysisByNet.get(m.net)?.classification.channel === ch).map((m) => m.net);
            const nets = [...clkNets, ...caNets];
            if (nets.length >= 2)
              equalLengthGroupsToCreate.push({ name: groupName, nets });
          }
        }
      } else {
        const groupName = "DDR_ADDR_CMD_CTRL";
        if (!existingGroupNames.has(groupName)) {
          const clkNets = netAnalyses.filter((n) => n.classification.groupKind === "CLK").map((n) => n.classification.net);
          const nets = [...clkNets, ...audit.addrCmdAudit.members.map((m) => m.net)];
          if (nets.length >= 2) {
            equalLengthGroupsToCreate.push({ name: groupName, nets });
          }
        }
      }
    }
    const manualRemediationItems = audit.findings.filter((f) => f.category === "reference-plane" || f.category === "termination" || f.category === "crosstalk" || f.category === "impedance");
    const totalAddedLengthMil = Number(actions.flatMap((a) => a.replacements).reduce((s, r) => s + r.addedLengthMil, 0).toFixed(2));
    const totalSegmentsAdded = actions.flatMap((a) => a.replacements).reduce((s, r) => s + r.newSegments.length, 0);
    const totalTracksReplaced = actions.reduce((s, a) => s + a.replacements.length, 0);
    return {
      projectName: snapshot.projectName,
      standard,
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      actions,
      edaRuleSync: {
        diffPairsToCreate,
        equalLengthGroupsToCreate
      },
      manualRemediationItems,
      summary: {
        totalNetsTargeted: actions.length,
        fullyTunedNets: actions.filter((a) => a.status === "planned").length,
        partiallyTunedNets: actions.filter((a) => a.status === "partial").length,
        blockedNets: actions.filter((a) => a.status === "blocked").length,
        totalAddedLengthMil,
        totalSegmentsAdded,
        totalTracksReplaced
      }
    };
  }
  function applyTuningPlanToSnapshot(snapshot, plan) {
    const removedIds = /* @__PURE__ */ new Set();
    const addedTracks = [];
    for (const act of plan.actions) {
      for (const rep of act.replacements) {
        removedIds.add(rep.removedTrackId);
        for (const extraId of rep.additionalRemovedTrackIds ?? []) {
          removedIds.add(extraId);
        }
        rep.newSegments.forEach((seg, idx) => {
          addedTracks.push({
            id: `${rep.removedTrackId}_serp_${idx}`,
            net: rep.net,
            layer: rep.layer,
            start: { ...seg.start },
            end: { ...seg.end },
            width: rep.lineWidthMil
          });
        });
      }
    }
    return {
      ...snapshot,
      extractedAt: (/* @__PURE__ */ new Date()).toISOString(),
      tracks: [...snapshot.tracks.filter((t) => !removedIds.has(t.id)), ...addedTracks],
      existingDiffPairs: [
        ...snapshot.existingDiffPairs ?? [],
        ...plan.edaRuleSync.diffPairsToCreate
      ],
      existingEqualLengthGroups: [
        ...snapshot.existingEqualLengthGroups ?? [],
        ...plan.edaRuleSync.equalLengthGroupsToCreate
      ]
    };
  }

  // ../core/dist/tuning/comparison.js
  function compareAuditReports(before, after) {
    const afterByNet = new Map(after.netAnalyses.map((n) => [n.classification.net, n]));
    const buildSkewMap = (rep) => {
      const m = /* @__PURE__ */ new Map();
      for (const bl of rep.byteLaneAudits) {
        for (const mem of bl.memberNets)
          m.set(mem.net, mem.deltaToDqsPs);
      }
      if (rep.addrCmdAudit) {
        for (const mem of rep.addrCmdAudit.members)
          m.set(mem.net, mem.deltaToClkPs);
      }
      for (const dp of rep.diffPairAudits) {
        m.set(dp.positiveNet, dp.intraPairSkewPs);
        m.set(dp.negativeNet, -dp.intraPairSkewPs);
      }
      return m;
    };
    const beforeSkew = buildSkewMap(before);
    const afterSkew = buildSkewMap(after);
    const perNetComparison = before.netAnalyses.map((bn) => {
      const net = bn.classification.net;
      const an = afterByNet.get(net);
      return {
        net,
        groupKind: bn.classification.groupKind,
        byteLane: bn.classification.byteLane,
        beforeLengthMil: bn.totalRoutedLengthMil,
        afterLengthMil: an?.totalRoutedLengthMil ?? bn.totalRoutedLengthMil,
        beforeDelayPs: bn.flightTimePs,
        afterDelayPs: an?.flightTimePs ?? bn.flightTimePs,
        beforeSkewPs: beforeSkew.get(net),
        afterSkewPs: afterSkew.get(net)
      };
    });
    return {
      before,
      after,
      scoreDelta: Number((after.score - before.score).toFixed(1)),
      worstIntraByteSkewDeltaPs: Number((after.summary.worstIntraByteSkewPs - before.summary.worstIntraByteSkewPs).toFixed(2)),
      worstDiffSkewDeltaPs: Number((after.summary.worstDiffSkewPs - before.summary.worstDiffSkewPs).toFixed(2)),
      worstAddrCmdSkewDeltaPs: Number((after.summary.worstAddrCmdSkewPs - before.summary.worstAddrCmdSkewPs).toFixed(2)),
      minTimingMarginDeltaPs: Number((after.summary.minTimingMarginPs - before.summary.minTimingMarginPs).toFixed(2)),
      timingFailDelta: after.summary.timingFailCount - before.summary.timingFailCount,
      drcViolationDelta: after.summary.nativeDrcViolationCount - before.summary.nativeDrcViolationCount,
      perNetComparison
    };
  }

  // ../core/dist/report/ecoChecklist.js
  function generateEcoChecklist(audit, plan) {
    const items = [];
    let seq = 1;
    const nextId = (p) => `ECO-${p}-${String(seq++).padStart(2, "0")}`;
    const psPerMilByLayer = new Map(audit.layerPhysics.map((m) => [m.layerId, m.propagationDelayPsPerMil]));
    const analysisByNet = new Map(audit.netAnalyses.map((n) => [n.classification.net, n]));
    const planActionByNet = new Map((plan?.actions ?? []).map((a) => [a.net, a]));
    for (const v of audit.referencePlaneViolations) {
      items.push({
        id: nextId("P0"),
        priority: "P0",
        category: "reference-plane",
        net: v.net,
        layer: v.signalLayer,
        location: v.crossingPoint,
        title: `[\u8DE8\u5206\u5272] ${v.net} \u5728 L${v.signalLayer} \u8DE8\u8D8A\u53C2\u8003\u5C42 L${v.referenceLayer} \u7A7A\u6D1E (${v.uncoveredLengthMil.toFixed(0)} mil)`,
        action: `\u5B9A\u4F4D\u81F3 (${v.crossingPoint.x.toFixed(0)}, ${v.crossingPoint.y.toFixed(0)}) mil\uFF1A\u8865\u9F50 L${v.referenceLayer} \u53C2\u8003\u94DC\u76AE\uFF0C\u6216\u5C06 ${v.net} \u7ED5\u907F\u5206\u5272\u69FD / \u79FB\u81F3\u5177\u5907\u5B8C\u6574 GND \u5E73\u9762\u7684\u5C42\u3002`,
        autoFixable: false
      });
    }
    for (const tf of audit.terminationFindings) {
      if (tf.issue === "impedance-mismatch")
        continue;
      const isP0 = tf.severity === "fail";
      items.push({
        id: nextId(isP0 ? "P0" : "P2"),
        priority: isP0 ? "P0" : "P2",
        category: "termination",
        net: tf.net,
        location: tf.location,
        title: `[\u7AEF\u63A5/\u8FC7\u5B54] ${tf.net}: ${tf.issue} (${tf.measuredValue} ${tf.unit}, \u8981\u6C42 ${tf.expectedRange})`,
        action: tf.recommendation,
        autoFixable: false
      });
    }
    if (audit.summary.nativeDrcViolationCount > 0) {
      items.push({
        id: nextId("P0"),
        priority: "P0",
        category: "drc",
        title: `[\u539F\u751F DRC] \u5B58\u5728 ${audit.summary.nativeDrcViolationCount} \u9879\u5609\u7ACB\u521BEDA\u539F\u751F DRC \u8FDD\u89C4`,
        action: "\u5148\u8FD0\u884C\u300C\u6821\u51C6\u591A\u5C42 DRC \u89C4\u5219\u300D\uFF08\u6392\u9664 2 \u5C42\u677F\u9ED8\u8BA4\u89C4\u5219\u8BEF\u62A5\uFF09\uFF0C\u82E5\u4ECD\u6709\u771F\u5B9E\u77ED\u8DEF/\u95F4\u8DDD\u8FDD\u89C4\uFF0C\u8BF7\u5728\u5609\u7ACB\u521BEDA DRC \u9762\u677F\u9010\u9879\u6E05\u96F6\u540E\u518D\u6253\u677F\u3002",
        autoFixable: false
      });
    }
    for (const dp of audit.diffPairAudits) {
      if (dp.status === "pass")
        continue;
      const shorterNet = dp.positiveDelayPs < dp.negativeDelayPs ? dp.positiveNet : dp.negativeNet;
      const na = analysisByNet.get(shorterNet);
      const psPerMil = (na ? psPerMilByLayer.get(na.dominantLayer) : void 0) ?? 0.165;
      const deltaPs = Number(dp.intraPairSkewPs.toFixed(2));
      const deltaMil = Number((deltaPs / psPerMil).toFixed(1));
      const planned = planActionByNet.get(shorterNet);
      const autoFixable = Boolean(planned && planned.status === "planned");
      items.push({
        id: nextId("P1"),
        priority: "P1",
        category: "timing",
        net: shorterNet,
        layer: na?.dominantLayer,
        deltaPs,
        deltaMil,
        title: `[\u5DEE\u5206\u5BF9\u5185\u504F\u659C] ${dp.pairName}: \u5F53\u524D ${deltaPs} ps\uFF08\u4E0A\u9650 ${dp.maxAllowedSkewPs} ps\uFF09`,
        action: autoFixable ? `\u53EF\u4E00\u952E\u81EA\u52A8\u5199\u56DE\uFF1A\u5BF9\u8F83\u77ED\u7EBF ${shorterNet} \u81EA\u52A8\u63D2\u5165 45\xB0 \u5012\u89D2\u86C7\u5F62\u8865\u507F +${deltaMil} mil (+${deltaPs} ps)\u3002` : `\u5728 ${shorterNet}\uFF08L${na?.dominantLayer ?? 1}\uFF09\u9760\u8FD1\u4E0D\u5BF9\u79F0\u62D0\u89D2\u5904\u624B\u5DE5\u8865\u7ED5 +${deltaMil} mil (+${deltaPs} ps)\uFF0C\u5C06\u5BF9\u5185\u504F\u659C\u538B\u81F3 \u2264 ${dp.maxAllowedSkewPs} ps\u3002`,
        autoFixable
      });
    }
    for (const lane of audit.byteLaneAudits) {
      for (const m of lane.memberNets) {
        if (m.status === "pass")
          continue;
        const na = analysisByNet.get(m.net);
        const psPerMil = (na ? psPerMilByLayer.get(na.dominantLayer) : void 0) ?? 0.165;
        const deltaPs = Number((-m.deltaToDqsPs).toFixed(2));
        const deltaMil = Number((Math.abs(deltaPs) / psPerMil).toFixed(1));
        const planned = planActionByNet.get(m.net);
        const autoFixable = Boolean(planned && planned.status === "planned");
        items.push({
          id: nextId("P1"),
          priority: "P1",
          category: "timing",
          net: m.net,
          layer: na?.dominantLayer,
          deltaPs,
          deltaMil: deltaPs >= 0 ? deltaMil : -deltaMil,
          title: `[Byte${lane.byteLane} \u504F\u659C] ${m.net} \u76F8\u5BF9 DQS \u504F\u5DEE ${m.deltaToDqsPs > 0 ? "+" : ""}${m.deltaToDqsPs} ps\uFF08\u9650 \xB1${lane.maxAllowedSkewPs} ps\uFF09`,
          action: deltaPs > 0 ? autoFixable ? `\u53EF\u4E00\u952E\u81EA\u52A8\u5199\u56DE\uFF1A\u5728 ${m.net} \u4E0A\u81EA\u52A8\u8865\u7ED5 +${deltaMil} mil (+${deltaPs} ps)\u3002` : `\u5728 ${m.net}\uFF08L${na?.dominantLayer ?? 1}\uFF09\u817E\u51FA \u2265 3W \u901A\u9053\u540E\u8865\u7ED5 +${deltaMil} mil (+${deltaPs} ps)\u3002` : `${m.net} \u6BD4 DQS \u957F ${Math.abs(deltaPs)} ps\uFF1A\u53EF\u7F29\u77ED ${m.net} \u7EA6 ${deltaMil} mil\uFF0C\u6216\u5C06\u540C\u7EC4 DQS \u5DEE\u5206\u5BF9\u540C\u6B65\u62C9\u957F\u3002`,
          autoFixable
        });
      }
    }
    if (audit.addrCmdAudit) {
      for (const m of audit.addrCmdAudit.members) {
        if (m.status === "pass")
          continue;
        const na = analysisByNet.get(m.net);
        const psPerMil = (na ? psPerMilByLayer.get(na.dominantLayer) : void 0) ?? 0.165;
        const deltaPs = Number((-m.deltaToClkPs).toFixed(2));
        const deltaMil = Number((Math.abs(deltaPs) / psPerMil).toFixed(1));
        const planned = planActionByNet.get(m.net);
        const autoFixable = Boolean(planned && planned.status === "planned");
        items.push({
          id: nextId("P1"),
          priority: "P1",
          category: "timing",
          net: m.net,
          layer: na?.dominantLayer,
          deltaPs,
          deltaMil: deltaPs >= 0 ? deltaMil : -deltaMil,
          title: `[ADDR/CMD \u504F\u659C] ${m.net} \u76F8\u5BF9 CLK \u504F\u5DEE ${m.deltaToClkPs > 0 ? "+" : ""}${m.deltaToClkPs} ps\uFF08\u9650 \xB1${audit.addrCmdAudit.maxAllowedSkewPs} ps\uFF09`,
          action: deltaPs > 0 ? autoFixable ? `\u53EF\u4E00\u952E\u81EA\u52A8\u5199\u56DE\uFF1A\u5728 ${m.net} \u4E0A\u81EA\u52A8\u8865\u7ED5 +${deltaMil} mil (+${deltaPs} ps)\u3002` : `\u5728 ${m.net}\uFF08L${na?.dominantLayer ?? 1}\uFF09\u8865\u7ED5 +${deltaMil} mil (+${deltaPs} ps)\u3002` : `${m.net} \u6BD4 CLK \u957F ${Math.abs(deltaPs)} ps\uFF1A\u53EF\u7F29\u77ED ${m.net} \u7EA6 ${deltaMil} mil\uFF0C\u6216\u5C06 CLK \u5DEE\u5206\u5BF9\u540C\u6B65\u62C9\u957F\u3002`,
          autoFixable
        });
      }
    }
    for (const x of audit.crosstalkViolations.slice(0, 12)) {
      items.push({
        id: nextId("P2"),
        priority: "P2",
        category: "crosstalk",
        net: x.netA,
        layer: x.layer,
        location: x.location,
        title: `[3W \u4E32\u6270] ${x.netA} \u2194 ${x.netB} (L${x.layer}) \u95F4\u8DDD\u4EC5 ${x.edgeToEdgeSpacingMil.toFixed(1)} mil (${x.spacingRatioW.toFixed(1)}W)\uFF0C\u5E76\u884C ${x.parallelLengthMil.toFixed(0)} mil`,
        action: `\u5B9A\u4F4D\u81F3 (${x.location.x.toFixed(0)}, ${x.location.y.toFixed(0)}) mil\uFF1A\u5C06\u4E24\u6761\u7EBF\u62C9\u5F00\u81F3 \u2265 ${x.requiredSpacingMil.toFixed(1)} mil\uFF0C\u6216\u7F29\u77ED\u5E76\u884C\u6BB5\u3002`,
        autoFixable: false
      });
    }
    for (const tf of audit.terminationFindings.filter((f) => f.issue === "impedance-mismatch").slice(0, 8)) {
      items.push({
        id: nextId("P2"),
        priority: "P2",
        category: "impedance",
        net: tf.net,
        title: `[\u963B\u6297\u504F\u5DEE] ${tf.net} \u4F30\u7B97\u963B\u6297 ${tf.measuredValue} \u03A9\uFF08\u76EE\u6807 ${tf.expectedRange} \u03A9\uFF09`,
        action: tf.recommendation,
        autoFixable: false
      });
    }
    const p0BlockingCount = items.filter((i) => i.priority === "P0").length;
    const p1TimingCount = items.filter((i) => i.priority === "P1").length;
    const p2OptimizationCount = items.filter((i) => i.priority === "P2").length;
    const autoFixableCount = items.filter((i) => i.autoFixable).length;
    return {
      projectName: audit.projectName,
      standard: audit.standard,
      score: audit.score,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      summary: {
        p0BlockingCount,
        p1TimingCount,
        p2OptimizationCount,
        autoFixableCount,
        manualRequiredCount: items.length - autoFixableCount
      },
      items
    };
  }
  function formatEcoChecklistMarkdown(eco) {
    const lines = [
      `# DDR \u5E03\u7EBF\u5DE5\u7A0B\u6574\u6539\u6E05\u5355 (ECO) \u2014 ${eco.projectName}`,
      "",
      `- **\u76EE\u6807\u534F\u8BAE**: \`${eco.standard}\` | **\u5F53\u524D\u8BC4\u5206**: \`${eco.score}/100\``,
      `- **\u95EE\u9898\u5206\u5E03**: P0 \u963B\u65AD \`${eco.summary.p0BlockingCount}\` \u9879 \xB7 P1 \u65F6\u5E8F \`${eco.summary.p1TimingCount}\` \u9879 \xB7 P2 \u4F18\u5316 \`${eco.summary.p2OptimizationCount}\` \u9879\uFF08\u5176\u4E2D \`${eco.summary.autoFixableCount}\` \u9879\u53EF\u4E00\u952E\u81EA\u52A8\u5199\u56DE\uFF09`,
      ""
    ];
    if (eco.items.length === 0) {
      lines.push("\u2705 \u5F53\u524D\u65E0\u5F85\u6574\u6539\u9879\uFF0C\u6240\u6709 DDR \u65F6\u5E8F\u3001\u4E32\u6270\u3001\u8DE8\u5206\u5272\u4E0E\u7AEF\u63A5\u5747\u5DF2\u8FBE\u6807\uFF01");
      return lines.join("\n");
    }
    lines.push("| \u7F16\u53F7 | \u7EA7\u522B | \u7F51\u7EDC | \u5C42 | \u5750\u6807 (mil) | \u8865\u507F\u91CF | \u6574\u6539\u63AA\u65BD | \u81EA\u52A8\u5199\u56DE |");
    lines.push("| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |");
    for (const it of eco.items) {
      const loc = it.location ? `(${it.location.x.toFixed(0)}, ${it.location.y.toFixed(0)})` : "-";
      const delta = it.deltaMil !== void 0 && it.deltaPs !== void 0 ? `${it.deltaMil >= 0 ? "+" : ""}${it.deltaMil} mil (${it.deltaPs >= 0 ? "+" : ""}${it.deltaPs} ps)` : "-";
      lines.push(`| ${it.id} | **${it.priority}** | ${it.net ?? "-"} | ${it.layer ? `L${it.layer}` : "-"} | ${loc} | ${delta} | ${it.action.replace(/\|/g, "/")} | ${it.autoFixable ? "\u2705 \u652F\u6301" : "\u624B\u5DE5"} |`);
    }
    return lines.join("\n");
  }
  function formatEcoChecklistCsv(eco) {
    const esc2 = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
    const header = ["ECO_ID", "Priority", "Category", "Net", "Layer", "X_mil", "Y_mil", "Delta_ps", "Delta_mil", "AutoFixable", "Title", "Action"];
    const rows = eco.items.map((it) => [
      it.id,
      it.priority,
      it.category,
      it.net ?? "",
      it.layer ?? "",
      it.location ? it.location.x.toFixed(1) : "",
      it.location ? it.location.y.toFixed(1) : "",
      it.deltaPs ?? "",
      it.deltaMil ?? "",
      it.autoFixable ? "YES" : "NO",
      it.title,
      it.action
    ].map(esc2).join(","));
    return [header.join(","), ...rows].join("\n");
  }

  // ../core/dist/report/htmlReport.js
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function layerColor(layerId) {
    if (layerId === 1)
      return "#ef4444";
    if (layerId === 2)
      return "#3b82f6";
    if (layerId === 15)
      return "#22c55e";
    if (layerId === 16)
      return "#f59e0b";
    if (layerId === 17)
      return "#a855f7";
    if (layerId === 18)
      return "#06b6d4";
    return "#94a3b8";
  }
  function renderPcbSvg(snapshot, audit, plan) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const expand = (x, y) => {
      if (x < minX)
        minX = x;
      if (y < minY)
        minY = y;
      if (x > maxX)
        maxX = x;
      if (y > maxY)
        maxY = y;
    };
    if (snapshot.boardOutline) {
      const b = polygonBBox(snapshot.boardOutline);
      expand(b.minX, b.minY);
      expand(b.maxX, b.maxY);
    }
    for (const t of snapshot.tracks) {
      expand(t.start.x, t.start.y);
      expand(t.end.x, t.end.y);
    }
    for (const p of snapshot.pads)
      expand(p.x, p.y);
    if (!Number.isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = 2e3;
      maxY = 1200;
    }
    const pad = Math.max(80, (maxX - minX) * 0.06);
    const vx = minX - pad;
    const vy = minY - pad;
    const vw = Math.max(200, maxX - minX + pad * 2);
    const vh = Math.max(200, maxY - minY + pad * 2);
    const parts = [];
    parts.push(`<svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" class="pcb-svg" xmlns="http://www.w3.org/2000/svg">`);
    if (snapshot.boardOutline) {
      const pts = snapshot.boardOutline.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      parts.push(`<polygon points="${pts}" fill="#0f172a" stroke="#eab308" stroke-width="${(vw * 25e-4).toFixed(2)}" />`);
    }
    for (const pour of snapshot.pours) {
      const pts = pour.polygon.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      const fill = /^GND/i.test(pour.net) ? "rgba(34,197,94,0.12)" : "rgba(245,158,11,0.12)";
      const stroke = /^GND/i.test(pour.net) ? "rgba(34,197,94,0.45)" : "rgba(245,158,11,0.45)";
      parts.push(`<polygon data-vis="pour" points="${pts}" fill="${fill}" stroke="${stroke}" stroke-dasharray="14 8" stroke-width="${(vw * 14e-4).toFixed(2)}"><title>Pour ${esc(pour.net)} (Layer ${pour.layer})</title></polygon>`);
    }
    for (const k of snapshot.keepouts) {
      const pts = k.polygon.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      parts.push(`<polygon data-vis="si" points="${pts}" fill="rgba(239,68,68,0.16)" stroke="#ef4444" stroke-dasharray="8 6" stroke-width="${(vw * 15e-4).toFixed(2)}"><title>Keepout ${esc(k.name ?? k.id)}</title></polygon>`);
    }
    const serpIds = /* @__PURE__ */ new Set();
    if (plan) {
      for (const a of plan.actions) {
        for (const r of a.replacements) {
          r.newSegments.forEach((_, idx) => serpIds.add(`${r.removedTrackId}_serp_${idx}`));
        }
      }
    }
    for (const t of snapshot.tracks) {
      const isSerp = serpIds.has(t.id) || t.id.includes("_serp_");
      const stroke = isSerp ? "#22d3ee" : layerColor(t.layer);
      const sw = Math.max(t.width, vw * 18e-4);
      const visGroup = isSerp ? "serp" : t.layer === 1 ? "top" : t.layer === 2 ? "bottom" : "inner";
      parts.push(`<line data-vis="${visGroup}" x1="${t.start.x.toFixed(1)}" y1="${t.start.y.toFixed(1)}" x2="${t.end.x.toFixed(1)}" y2="${t.end.y.toFixed(1)}" stroke="${stroke}" stroke-width="${sw.toFixed(2)}" stroke-linecap="round" opacity="${isSerp ? "1" : "0.88"}"><title>${esc(t.net)} | L${t.layer} | W=${t.width}mil${isSerp ? " (Serpentine Tuned)" : ""}</title></line>`);
    }
    for (const p of snapshot.pads) {
      const rx = Math.max(p.width / 2, vw * 28e-4);
      const ry = Math.max(p.height / 2, vw * 28e-4);
      parts.push(`<rect x="${(p.x - rx).toFixed(1)}" y="${(p.y - ry).toFixed(1)}" width="${(rx * 2).toFixed(1)}" height="${(ry * 2).toFixed(1)}" rx="2" fill="#facc15" stroke="#854d0e" stroke-width="1"><title>${esc(p.componentDesignator ?? "")}.${esc(p.padNumber)} (${esc(p.net)})</title></rect>`);
    }
    for (const v of snapshot.vias) {
      const r = Math.max(v.diameter / 2, vw * 3e-3);
      parts.push(`<circle cx="${v.x.toFixed(1)}" cy="${v.y.toFixed(1)}" r="${r.toFixed(1)}" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"><title>Via ${esc(v.net)} (${v.holeDiameter}/${v.diameter} mil)</title></circle>`);
    }
    for (const c of snapshot.components) {
      const fs = Math.max(26, vw * 0.015);
      parts.push(`<text x="${c.x.toFixed(1)}" y="${(c.y - 24).toFixed(1)}" fill="#f8fafc" font-size="${fs.toFixed(1)}" font-family="monospace" font-weight="700" text-anchor="middle">${esc(c.designator)}</text>`);
    }
    const mr = Math.max(18, vw * 85e-4);
    for (const sp of audit.referencePlaneViolations) {
      parts.push(`<g data-vis="si"><circle cx="${sp.crossingPoint.x}" cy="${sp.crossingPoint.y}" r="${mr.toFixed(1)}" fill="rgba(239,68,68,0.28)" stroke="#ef4444" stroke-width="${(mr * 0.2).toFixed(1)}"/><title>Split Crossing: ${esc(sp.net)} (${sp.uncoveredLengthMil} mil)</title></g>`);
    }
    for (const xt of audit.crosstalkViolations) {
      parts.push(`<g data-vis="si"><circle cx="${xt.location.x}" cy="${xt.location.y}" r="${(mr * 0.85).toFixed(1)}" fill="rgba(245,158,11,0.28)" stroke="#f59e0b" stroke-width="${(mr * 0.18).toFixed(1)}"/><title>Crosstalk: ${esc(xt.netA)} &lt;-&gt; ${esc(xt.netB)} (${xt.spacingRatioW}W)</title></g>`);
    }
    parts.push("</svg>");
    return parts.join("\n");
  }
  function renderSkewChart(before, after) {
    const rows = [];
    for (const dp of before.diffPairAudits) {
      const adp = after?.diffPairAudits.find((x) => x.pairName === dp.pairName);
      rows.push({
        label: `${dp.pairName} (Diff)`,
        limit: dp.maxAllowedSkewPs,
        beforeVal: dp.intraPairSkewPs,
        afterVal: adp?.intraPairSkewPs
      });
    }
    for (const bl of before.byteLaneAudits) {
      const abl = after?.byteLaneAudits.find((x) => x.byteLane === bl.byteLane);
      for (const m of bl.memberNets) {
        const am = abl?.memberNets.find((x) => x.net === m.net);
        rows.push({
          label: `${m.net} (L${bl.byteLane})`,
          limit: bl.maxAllowedSkewPs,
          beforeVal: m.deltaToDqsPs,
          afterVal: am?.deltaToDqsPs
        });
      }
    }
    if (before.addrCmdAudit) {
      for (const m of before.addrCmdAudit.members) {
        const am = after?.addrCmdAudit?.members.find((x) => x.net === m.net);
        rows.push({
          label: `${m.net} (CA)`,
          limit: before.addrCmdAudit.maxAllowedSkewPs,
          beforeVal: m.deltaToClkPs,
          afterVal: am?.deltaToClkPs
        });
      }
    }
    if (rows.length === 0)
      return '<p class="muted">No timing skew entries found.</p>';
    const maxAbs = Math.max(40, ...rows.map((r) => Math.max(Math.abs(r.beforeVal), Math.abs(r.afterVal ?? 0), r.limit * 1.25)));
    const rowH = 26;
    const labelW = 175;
    const chartW = 540;
    const totalW = labelW + chartW + 90;
    const totalH = rows.length * rowH + 36;
    const centerX = labelW + chartW / 2;
    const scale = (chartW / 2 - 16) / maxAbs;
    const lines = [];
    lines.push(`<svg viewBox="0 0 ${totalW} ${totalH}" class="chart-svg" xmlns="http://www.w3.org/2000/svg">`);
    lines.push(`<line x1="${centerX}" y1="12" x2="${centerX}" y2="${totalH - 12}" stroke="#64748b" stroke-width="1" />`);
    lines.push(`<text x="${centerX}" y="10" fill="#94a3b8" font-size="10" text-anchor="middle">0 ps</text>`);
    rows.forEach((r, idx) => {
      const y = 24 + idx * rowH;
      const limPx = r.limit * scale;
      lines.push(`<rect x="${(centerX - limPx).toFixed(1)}" y="${y - 9}" width="${(limPx * 2).toFixed(1)}" height="18" fill="rgba(34,197,94,0.10)" />`);
      lines.push(`<text x="${labelW - 8}" y="${y + 4}" fill="#e2e8f0" font-size="11" font-family="monospace" text-anchor="end">${esc(r.label)}</text>`);
      const drawBar = (val, yOff, h, color) => {
        const x0 = val >= 0 ? centerX : centerX + val * scale;
        const w = Math.max(2, Math.abs(val) * scale);
        lines.push(`<rect x="${x0.toFixed(1)}" y="${(y + yOff).toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="2" fill="${color}" />`);
      };
      const beforeColor = Math.abs(r.beforeVal) > r.limit ? "#ef4444" : "#f59e0b";
      drawBar(r.beforeVal, after ? -7 : -5, after ? 6 : 10, beforeColor);
      if (r.afterVal !== void 0) {
        const afterColor = Math.abs(r.afterVal) > r.limit ? "#fb7185" : "#22c55e";
        drawBar(r.afterVal, 1, 6, afterColor);
        lines.push(`<text x="${labelW + chartW + 8}" y="${y + 4}" fill="#cbd5e1" font-size="10" font-family="monospace">${r.beforeVal.toFixed(1)} \u2192 ${r.afterVal.toFixed(1)} ps</text>`);
      } else {
        lines.push(`<text x="${labelW + chartW + 8}" y="${y + 4}" fill="#cbd5e1" font-size="10" font-family="monospace">${r.beforeVal.toFixed(1)} ps</text>`);
      }
    });
    lines.push("</svg>");
    return lines.join("\n");
  }
  function generateHtmlReport(input) {
    const { beforeSnapshot, afterSnapshot, beforeAudit, afterAudit, tuningPlan, comparison } = input;
    const activeAudit = afterAudit ?? beforeAudit;
    const activeSnapshot = afterSnapshot ?? beforeSnapshot;
    const eco = generateEcoChecklist(activeAudit, afterAudit ? void 0 : tuningPlan);
    const pinSwaps = analyzePinSwapOpportunities(activeSnapshot, activeAudit.netAnalyses);
    const badge = (s) => `<span class="badge badge-${s}">${s.toUpperCase()}</span>`;
    const deltaTag = (val, unit, lowerIsBetter = true) => {
      const good = lowerIsBetter ? val <= 0 : val >= 0;
      const sign = val > 0 ? "+" : "";
      return `<span class="delta ${good ? "delta-good" : "delta-bad"}">${sign}${val.toFixed(1)}${unit}</span>`;
    };
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>JLC DDR \u5E03\u7EBF\u8C03\u4F18\u62A5\u544A \u2014 ${esc(beforeAudit.projectName)}</title>
<style>
  :root {
    --bg: #0b1120; --panel: #111827; --panel2: #1e293b; --border: #334155;
    --text: #f1f5f9; --muted: #94a3b8; --accent: #38bdf8;
    --pass: #22c55e; --warn: #f59e0b; --fail: #ef4444;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }
  .container { max-width: 1320px; margin: 0 auto; padding: 24px; }
  header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 16px; margin-bottom: 24px; flex-wrap: wrap; gap: 12px; }
  h1 { margin: 0; font-size: 22px; display: flex; align-items: center; gap: 10px; }
  h2 { font-size: 16px; margin: 0 0 12px; color: #e2e8f0; border-left: 3px solid var(--accent); padding-left: 10px; }
  .meta { color: var(--muted); font-size: 13px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 14px; margin-bottom: 24px; }
  .kpi { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
  .kpi-label { font-size: 12px; color: var(--muted); }
  .kpi-val { font-size: 24px; font-weight: 700; margin-top: 4px; display: flex; align-items: baseline; gap: 8px; }
  .delta { font-size: 12px; font-weight: 600; padding: 2px 6px; border-radius: 999px; }
  .delta-good { background: rgba(34,197,94,0.16); color: #4ade80; }
  .delta-bad { background: rgba(239,68,68,0.16); color: #f87171; }
  .grid-2 { display: grid; grid-template-columns: 1.15fr 1fr; gap: 18px; margin-bottom: 22px; }
  @media (max-width: 960px) { .grid-2 { grid-template-columns: 1fr; } }
  .card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 16px; margin-bottom: 20px; }
  .pcb-svg { width: 100%; height: 420px; background: #020617; border-radius: 8px; border: 1px solid #1e293b; }
  .chart-svg { width: 100%; height: auto; max-height: 440px; }
  .legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--muted); margin-top: 8px; }
  .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 5px; vertical-align: middle; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 8px 10px; border-bottom: 1px solid #1e293b; text-align: left; }
  th { color: var(--muted); font-weight: 600; background: #0f172a; position: sticky; top: 0; }
  tr:hover td { background: rgba(56,189,248,0.05); }
  .mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
  .badge-pass { background: rgba(34,197,94,0.18); color: #4ade80; }
  .badge-warn { background: rgba(245,158,11,0.2); color: #fbbf24; }
  .badge-fail { background: rgba(239,68,68,0.2); color: #f87171; }
  .badge-info { background: rgba(56,189,248,0.18); color: #38bdf8; }
  .tabs { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; align-items: center; }
  .tab-btn { background: var(--panel2); border: 1px solid var(--border); color: var(--text); padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; }
  .tab-btn.active { background: var(--accent); color: #0f172a; border-color: var(--accent); font-weight: 700; }
  .vis-bar { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; align-items: center; }
  .vis-chip { background: #0f172a; border: 1px solid #334155; color: #cbd5e1; padding: 3px 9px; border-radius: 999px; font-size: 11px; cursor: pointer; user-select: none; }
  .vis-chip.off { opacity: 0.4; text-decoration: line-through; }
  .pcb-svg { width: 100%; height: 420px; background: #020617; border-radius: 8px; border: 1px solid #1e293b; cursor: grab; }
  .pcb-svg:active { cursor: grabbing; }
  .muted { color: var(--muted); }
  @media print { .no-print { display: none !important; } body { background: #fff; color: #111; } .card, .kpi { border-color: #cbd5e1; background: #fff; } }
</style>
</head>
<body>
<div class="container">
  <header>
    <div>
      <h1>\u26A1 \u5609\u7ACB\u521BEDA DDR \u5E03\u7EBF\u8C03\u4F18\u5206\u6790\u62A5\u544A ${badge(activeAudit.status)}</h1>
      <div class="meta">\u5DE5\u7A0B\uFF1A<strong>${esc(beforeAudit.projectName)}</strong> &nbsp;|&nbsp; \u534F\u8BAE\u6807\u51C6\uFF1A<strong>${esc(beforeAudit.standard)}</strong> &nbsp;|&nbsp; \u68C0\u6D4B\u62D3\u6251\uFF1A<strong>${esc(beforeAudit.detectedTopology.toUpperCase())}</strong> &nbsp;|&nbsp; \u751F\u6210\u65F6\u95F4\uFF1A${esc(activeAudit.auditedAt)}</div>
    </div>
    <div class="meta" style="display:flex;align-items:center;gap:10px;">
      <span>Powered by <strong>@jlc-ddr-tuner v1.2</strong></span>
      <button class="tab-btn no-print" onclick="window.print()">\u6253\u5370 / \u5BFC\u51FA PDF</button>
    </div>
  </header>

  <section class="kpi-grid">
    <div class="kpi">
      <div class="kpi-label">DDR \u7EFC\u5408\u5065\u5EB7\u8BC4\u5206</div>
      <div class="kpi-val">${activeAudit.score}<span style="font-size:14px;color:var(--muted)">/100</span>${comparison ? deltaTag(comparison.scoreDelta, "\u5206", false) : ""}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">\u6700\u5927\u5B57\u8282\u7EC4\u5185\u504F\u659C (DQ-DQS)</div>
      <div class="kpi-val">${activeAudit.summary.worstIntraByteSkewPs} ps${comparison ? deltaTag(comparison.worstIntraByteSkewDeltaPs, " ps", true) : ""}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">\u6700\u5927\u5DEE\u5206\u5BF9\u5185\u504F\u659C (P/N)</div>
      <div class="kpi-val">${activeAudit.summary.worstDiffSkewPs} ps${comparison ? deltaTag(comparison.worstDiffSkewDeltaPs, " ps", true) : ""}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">\u6700\u5927 ADDR/CMD-CLK \u504F\u659C</div>
      <div class="kpi-val">${activeAudit.summary.worstAddrCmdSkewPs} ps${comparison ? deltaTag(comparison.worstAddrCmdSkewDeltaPs, " ps", true) : ""}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">\u6700\u5C0F\u7EFC\u5408\u65F6\u5E8F\u88D5\u91CF</div>
      <div class="kpi-val">${activeAudit.summary.minTimingMarginPs} ps${comparison ? deltaTag(comparison.minTimingMarginDeltaPs, " ps", false) : ""}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">\u8DE8\u5206\u5272 / \u4E32\u6270 / \u539F\u751F DRC</div>
      <div class="kpi-val">${activeAudit.summary.referencePlaneViolationCount} / ${activeAudit.summary.crosstalkViolationCount} / ${activeAudit.summary.nativeDrcViolationCount}</div>
    </div>
  </section>

  <section class="grid-2">
    <div class="card">
      <h2>PCB \u62D3\u6251\u3001\u86C7\u5F62\u7ED5\u7EBF\u4E0E SI \u98CE\u9669\u53EF\u89C6\u5316\uFF08\u652F\u6301\u6EDA\u8F6E\u7F29\u653E / \u62D6\u62FD\u5E73\u79FB / \u6309\u5C42\u663E\u9690\uFF09</h2>
      <div class="tabs no-print">
        ${afterSnapshot ? `<button class="tab-btn active" onclick="showPcb('after', this)">\u4F18\u5316\u540E PCB\uFF08\u542B\u86C7\u5F62\u7ED5\u7EBF\uFF09</button><button class="tab-btn" onclick="showPcb('before', this)">\u4F18\u5316\u524D\u539F\u59CB PCB</button>` : ""}
        <button class="tab-btn" onclick="zoomPcb(0.8)">\u653E\u5927 +</button>
        <button class="tab-btn" onclick="zoomPcb(1.25)">\u7F29\u5C0F -</button>
        <button class="tab-btn" onclick="resetPcbZoom()">\u91CD\u7F6E\u89C6\u56FE</button>
      </div>
      <div class="vis-bar no-print">
        <span class="vis-chip" onclick="toggleVis('top', this)">Top (L1)</span>
        <span class="vis-chip" onclick="toggleVis('bottom', this)">Bottom (L2)</span>
        <span class="vis-chip" onclick="toggleVis('inner', this)">\u5185\u5C42 (L15+)</span>
        <span class="vis-chip" onclick="toggleVis('serp', this)">45\xB0 \u86C7\u5F62\u7EBF</span>
        <span class="vis-chip" onclick="toggleVis('pour', this)">\u53C2\u8003\u94DC\u76AE</span>
        <span class="vis-chip" onclick="toggleVis('si', this)">SI \u98CE\u9669\u6807\u8BB0</span>
      </div>
      <div id="pcb-after">${renderPcbSvg(activeSnapshot, activeAudit, tuningPlan)}</div>
      ${afterSnapshot ? `<div id="pcb-before" style="display:none">${renderPcbSvg(beforeSnapshot, beforeAudit)}</div>` : ""}
      <div class="legend">
        <span><i class="dot" style="background:#ef4444"></i>Top \u8D70\u7EBF / \u8DE8\u5206\u5272\u544A\u8B66</span>
        <span><i class="dot" style="background:#3b82f6"></i>Bottom \u8D70\u7EBF</span>
        <span><i class="dot" style="background:#22c55e"></i>Inner1 / GND \u53C2\u8003\u94DC\u76AE</span>
        <span><i class="dot" style="background:#22d3ee"></i>\u81EA\u52A8\u751F\u6210 45\xB0 \u86C7\u5F62\u7ED5\u7EBF</span>
        <span><i class="dot" style="background:#f59e0b"></i>3W/4W \u4E32\u6270\u70ED\u70B9</span>
      </div>
    </div>

    <div class="card">
      <h2>\u65F6\u5E8F\u504F\u659C\u5BF9\u6BD4\uFF08\u4F18\u5316\u524D vs \u4F18\u5316\u540E\uFF0C\u5355\u4F4D ps\uFF09</h2>
      <div class="legend" style="margin-bottom:8px">
        <span><i class="dot" style="background:#ef4444"></i>\u4F18\u5316\u524D\u8D85\u9650</span>
        <span><i class="dot" style="background:#f59e0b"></i>\u4F18\u5316\u524D\u5408\u683C</span>
        <span><i class="dot" style="background:#22c55e"></i>\u4F18\u5316\u540E\u5408\u683C\uFF08\u7EFF\u533A\u4E3A\u89C4\u8303\u7A97\u53E3\uFF09</span>
      </div>
      ${renderSkewChart(beforeAudit, afterAudit)}
    </div>
  </section>

  <section class="card">
    <h2>\u7269\u7406\u53E0\u5C42\u4F20\u64AD\u6A21\u578B\uFF08Hammerstad-Jensen / IPC-2141\uFF09</h2>
    <table>
      <thead><tr><th>\u5C42 ID</th><th>\u5C42\u540D</th><th>\u4F20\u8F93\u7EBF\u7ED3\u6784</th><th>\u53C2\u8003\u5C42</th><th>\u4ECB\u8D28\u539A H (mil)</th><th>\u4ECB\u7535\u5E38\u6570 \u03B5r / \u03B5eff</th><th>\u4F20\u64AD\u5EF6\u65F6 (ps/mil)</th><th>\u5178\u578B\u7EBF\u5BBD (mil)</th><th>\u4F30\u7B97\u963B\u6297 Z0 (\u03A9)</th></tr></thead>
      <tbody>
        ${activeAudit.layerPhysics.map((l) => `<tr>
          <td class="mono">L${l.layerId}</td>
          <td>${esc(l.layerName)}</td>
          <td>${l.structure}</td>
          <td class="mono">${l.referenceLayerIds.map((r) => `L${r}`).join(", ") || "-"}</td>
          <td class="mono">${l.dielectricHeightMil}${l.dielectricHeightUpperMil ? ` / ${l.dielectricHeightUpperMil}` : ""}</td>
          <td class="mono">${l.erBulk} / ${l.erEffective}</td>
          <td class="mono"><strong>${l.propagationDelayPsPerMil}</strong></td>
          <td class="mono">${l.nominalWidthMil}</td>
          <td class="mono">${l.nominalZ0Ohm} \u03A9</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </section>

  ${tuningPlan ? `<section class="card">
    <h2>\u81EA\u52A8\u86C7\u5F62\u7ED5\u7EBF\u8C03\u4F18\u95ED\u73AF\u660E\u7EC6\uFF08\u5171\u76EE\u6807 ${tuningPlan.summary.totalNetsTargeted} \u6761\u7F51\u7EDC\uFF0C\u65B0\u589E\u603B\u957F ${tuningPlan.summary.totalAddedLengthMil} mil\uFF09</h2>
    <table>
      <thead><tr><th>\u7F51\u7EDC</th><th>\u8C03\u4F18\u76EE\u6807</th><th>\u539F\u5EF6\u65F6 (ps)</th><th>\u76EE\u6807\u5EF6\u65F6 (ps)</th><th>\u9700\u8865 (ps)</th><th>\u5B9E\u9645\u8865\u507F (ps)</th><th>\u6B8B\u4F59\u8BEF\u5DEE (ps)</th><th>\u7ED5\u7EBF\u6CE2\u5CF0/\u5E45\u503C</th><th>\u72B6\u6001</th></tr></thead>
      <tbody>
        ${tuningPlan.actions.map((a) => {
      const bumps = a.replacements.reduce((s, r) => s + r.meanderCount, 0);
      const amp = a.replacements[0]?.amplitudeMil ?? 0;
      const st = a.status === "planned" ? "pass" : a.status === "partial" ? "warn" : "fail";
      return `<tr>
              <td class="mono"><strong>${esc(a.net)}</strong></td>
              <td>${esc(a.reason)}</td>
              <td class="mono">${a.currentDelayPs}</td>
              <td class="mono">${a.targetDelayPs}</td>
              <td class="mono">+${a.requiredAddedDelayPs}</td>
              <td class="mono">+${a.achievedAddedDelayPs}</td>
              <td class="mono">${a.residualErrorPs}</td>
              <td class="mono">${bumps} \u5CF0 / ${amp} mil</td>
              <td>${badge(st)}</td>
            </tr>`;
    }).join("")}
      </tbody>
    </table>
  </section>` : ""}

  <section class="card">
    <h2>\u5DE5\u7A0B\u6574\u6539\u6E05\u5355 ECO\uFF08P0 \u963B\u65AD=${eco.summary.p0BlockingCount} \xB7 P1 \u65F6\u5E8F=${eco.summary.p1TimingCount} \xB7 P2 \u4F18\u5316=${eco.summary.p2OptimizationCount}\uFF09</h2>
    <table>
      <thead><tr><th>\u7F16\u53F7</th><th>\u7EA7\u522B</th><th>\u7F51\u7EDC</th><th>\u5C42 / \u5750\u6807 (mil)</th><th>\u8865\u507F\u91CF</th><th>\u53EF\u6267\u884C\u63AA\u65BD</th></tr></thead>
      <tbody>
        ${eco.items.length === 0 ? '<tr><td colspan="6" style="text-align:center;color:#4ade80;padding:18px">\u2713 \u5F53\u524D\u65E0\u5F85\u6574\u6539\u9879\uFF0C\u6240\u6709 DDR \u65F6\u5E8F\u3001\u4E32\u6270\u3001\u8DE8\u5206\u5272\u3001\u7AEF\u63A5\u4E0E DRC \u6307\u6807\u5747\u5DF2\u5168\u90E8\u901A\u8FC7\uFF01</td></tr>' : eco.items.map((it) => {
      const pBadge = it.priority === "P0" ? "fail" : it.priority === "P1" ? "warn" : "info";
      const loc = it.location ? `(${it.location.x.toFixed(0)}, ${it.location.y.toFixed(0)})` : "-";
      const delta = it.deltaMil !== void 0 && it.deltaPs !== void 0 ? `${it.deltaMil >= 0 ? "+" : ""}${it.deltaMil} mil (${it.deltaPs >= 0 ? "+" : ""}${it.deltaPs} ps)` : "-";
      return `<tr>
          <td class="mono">${esc(it.id)}</td>
          <td>${badge(pBadge)}</td>
          <td class="mono">${esc(it.net ?? "-")}</td>
          <td class="mono">${it.layer ? `L${it.layer}` : "-"} ${loc}</td>
          <td class="mono">${delta}</td>
          <td style="font-size:12px"><strong>${esc(it.title)}</strong><div class="muted">${esc(it.action)}</div></td>
        </tr>`;
    }).join("")}
      </tbody>
    </table>
  </section>

  ${pinSwaps.swaps.length > 0 ? `<section class="card">
    <h2>JEDEC \u540C\u5B57\u8282\u7EC4 DQ Pin-Swap \u7EBF\u5E8F\u4F18\u5316\u5EFA\u8BAE\uFF08\u53D1\u73B0 ${pinSwaps.totalSwapsSuggested} \u5BF9\u53EF\u4E92\u6362\uFF0C\u9884\u8BA1\u7F29\u77ED ${pinSwaps.totalEstimatedLengthSavedMil} mil\uFF09</h2>
    <table>
      <thead><tr><th>\u7F16\u53F7</th><th>\u5B57\u8282\u7EC4</th><th>\u5EFA\u8BAE\u4E92\u6362\u7F51\u7EDC</th><th>\u9897\u7C92\u5F15\u811A</th><th>\u9884\u8BA1\u7F29\u77ED</th><th>\u8BE6\u7EC6\u8BF4\u660E</th></tr></thead>
      <tbody>
        ${pinSwaps.swaps.map((s) => `<tr>
          <td class="mono">${esc(s.id)}</td>
          <td>${s.channel ? `CH${esc(s.channel)} ` : ""}Byte${s.byteLane}</td>
          <td class="mono">${esc(s.netA)} \u2194 ${esc(s.netB)}</td>
          <td class="mono">${esc(s.netADramPin)} \u2194 ${esc(s.netBDramPin)}</td>
          <td class="mono">${s.estimatedLengthSavedMil} mil</td>
          <td style="font-size:12px">${esc(s.summary)}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </section>` : ""}
</div>
<script>
var origViewBoxes = {};
document.querySelectorAll('.pcb-svg').forEach(function(svg, idx) {
  svg.dataset.svgIdx = String(idx);
  origViewBoxes[idx] = svg.getAttribute('viewBox');
  svg.addEventListener('wheel', function(e) {
    e.preventDefault();
    var factor = e.deltaY < 0 ? 0.85 : 1.18;
    scaleSvg(svg, factor);
  }, { passive: false });
  var dragging = false, sx = 0, sy = 0, vb0 = null;
  svg.addEventListener('mousedown', function(e) {
    dragging = true; sx = e.clientX; sy = e.clientY;
    vb0 = svg.getAttribute('viewBox').split(' ').map(Number);
  });
  window.addEventListener('mousemove', function(e) {
    if (!dragging || !vb0) return;
    var rect = svg.getBoundingClientRect();
    var dx = (e.clientX - sx) * (vb0[2] / Math.max(rect.width, 1));
    var dy = (e.clientY - sy) * (vb0[3] / Math.max(rect.height, 1));
    svg.setAttribute('viewBox', (vb0[0] - dx).toFixed(1) + ' ' + (vb0[1] - dy).toFixed(1) + ' ' + vb0[2].toFixed(1) + ' ' + vb0[3].toFixed(1));
  });
  window.addEventListener('mouseup', function() { dragging = false; });
});
function getActiveSvg() {
  var after = document.getElementById('pcb-after');
  if (after && after.style.display !== 'none') return after.querySelector('.pcb-svg');
  var bef = document.getElementById('pcb-before');
  return bef ? bef.querySelector('.pcb-svg') : document.querySelector('.pcb-svg');
}
function scaleSvg(svg, factor) {
  if (!svg) return;
  var vb = svg.getAttribute('viewBox').split(' ').map(Number);
  var nw = vb[2] * factor, nh = vb[3] * factor;
  var nx = vb[0] + (vb[2] - nw) / 2, ny = vb[1] + (vb[3] - nh) / 2;
  svg.setAttribute('viewBox', nx.toFixed(1) + ' ' + ny.toFixed(1) + ' ' + nw.toFixed(1) + ' ' + nh.toFixed(1));
}
function zoomPcb(factor) { scaleSvg(getActiveSvg(), factor); }
function resetPcbZoom() {
  var svg = getActiveSvg();
  if (svg && origViewBoxes[svg.dataset.svgIdx]) svg.setAttribute('viewBox', origViewBoxes[svg.dataset.svgIdx]);
}
function toggleVis(group, chip) {
  var off = chip.classList.toggle('off');
  document.querySelectorAll('[data-vis="' + group + '"]').forEach(function(el) {
    el.style.display = off ? 'none' : '';
  });
}
function showPcb(mode, btn) {
  document.getElementById('pcb-after').style.display = mode === 'after' ? 'block' : 'none';
  var bef = document.getElementById('pcb-before');
  if (bef) bef.style.display = mode === 'before' ? 'block' : 'none';
  btn.parentElement.querySelectorAll('.tab-btn').forEach(function(b) {
    if (b.textContent.indexOf('PCB') >= 0) b.classList.remove('active');
  });
  btn.classList.add('active');
}
<\/script>
</body>
</html>`;
  }

  // src/panelApp.ts
  var MM_TO_MIL2 = 1 / 0.0254;
  function polygonToPoints(polyObj) {
    if (!polyObj) return [];
    try {
      if (typeof polyObj.discretize === "function") {
        const d = polyObj.discretize();
        if (Array.isArray(d) && d.length >= 3) {
          if (typeof d[0] === "number") {
            const pts = [];
            for (let i = 0; i + 1 < d.length; i += 2) pts.push({ x: d[i], y: d[i + 1] });
            return pts;
          }
          if (Array.isArray(d[0]) && d[0].length >= 2) {
            return d.map((p) => ({ x: Number(p[0]), y: Number(p[1]) }));
          }
          if (typeof d[0] === "object" && d[0] !== null && "x" in d[0]) {
            return d.map((p) => ({ x: Number(p.x), y: Number(p.y) }));
          }
        }
      }
    } catch {
    }
    try {
      const src = typeof polyObj.getSource === "function" ? polyObj.getSource() : polyObj;
      const flat = Array.isArray(src) ? Array.isArray(src[0]) ? src[0] : src : [];
      if (flat[0] === "R" && flat.length >= 5) {
        const x = Number(flat[1]);
        const y = Number(flat[2]);
        const w = Number(flat[3]);
        const h = Number(flat[4]);
        return [
          { x, y },
          { x: x + w, y },
          { x: x + w, y: y + h },
          { x, y: y + h }
        ];
      }
      const pts = [];
      let i = 0;
      while (i < flat.length) {
        if (typeof flat[i] === "string") {
          i++;
          continue;
        }
        if (i + 1 < flat.length && typeof flat[i] === "number" && typeof flat[i + 1] === "number") {
          pts.push({ x: flat[i], y: flat[i + 1] });
          i += 2;
        } else {
          i++;
        }
      }
      return pts;
    } catch {
      return [];
    }
  }
  async function extractCurrentPcbSnapshot() {
    const projectInfo = await eda.dmt_Project.getCurrentProjectInfo().catch(() => null);
    const pcbInfo = await eda.dmt_Pcb.getCurrentPcbInfo().catch(() => null);
    let stackup = { layers: [], totalThicknessMil: 62.99 };
    try {
      const rawStack = await eda.pcb_Layer.getStackup();
      if (rawStack && Array.isArray(rawStack.layers) && rawStack.layers.length > 0) {
        const scale = String(rawStack.unit || "").toLowerCase() === "mm" ? MM_TO_MIL2 : 1;
        stackup = {
          totalThicknessMil: Number(((rawStack.totalThickness || 1.6) * scale).toFixed(3)),
          layers: rawStack.layers.map((l) => ({
            layerId: Number(l.layerId),
            layerName: String(l.layerName || `L${l.layerId}`),
            layerType: String(l.layerType || "SIGNAL"),
            kind: l.kind === "copper" || l.kind === "dielectric" ? l.kind : "other",
            material: String(l.material || ""),
            thicknessMil: Number(((Number(l.thickness) || 0) * scale).toFixed(3)),
            permittivity: Number(l.permittivity) || 4.2,
            lossTangent: Number(l.lossTangent) || 0.02,
            zIndex: Number(l.zIndex) || 0
          }))
        };
      }
    } catch {
    }
    let boardOutline;
    try {
      const polys = await eda.pcb_PrimitivePolyline.getAll(void 0, 11);
      if (Array.isArray(polys) && polys.length > 0) {
        const pts = polygonToPoints(polys[0].getState_Polygon());
        if (pts.length >= 3) boardOutline = { points: pts };
      }
    } catch {
    }
    const tracks = [];
    const rawLines = await eda.pcb_PrimitiveLine.getAll().catch(() => []);
    for (const l of rawLines || []) {
      const layer = Number(l.getState_Layer());
      if (layer !== 1 && layer !== 2 && !(layer >= 15 && layer <= 44)) continue;
      tracks.push({
        id: String(l.getState_PrimitiveId()),
        net: String(l.getState_Net() || ""),
        layer,
        start: { x: Number(l.getState_StartX()), y: Number(l.getState_StartY()) },
        end: { x: Number(l.getState_EndX()), y: Number(l.getState_EndY()) },
        width: Number(l.getState_LineWidth()) || 6,
        locked: Boolean(l.getState_PrimitiveLock())
      });
    }
    const vias = [];
    const rawVias = await eda.pcb_PrimitiveVia.getAll().catch(() => []);
    for (const v of rawVias || []) {
      vias.push({
        id: String(v.getState_PrimitiveId()),
        net: String(v.getState_Net() || ""),
        x: Number(v.getState_X()),
        y: Number(v.getState_Y()),
        holeDiameter: Number(v.getState_HoleDiameter()) || 12,
        diameter: Number(v.getState_Diameter()) || 24,
        locked: Boolean(v.getState_PrimitiveLock())
      });
    }
    const components = [];
    const padMap = /* @__PURE__ */ new Map();
    const rawComps = await eda.pcb_PrimitiveComponent.getAll().catch(() => []);
    for (const c of rawComps || []) {
      const cid = String(c.getState_PrimitiveId());
      const designator = String(c.getState_Designator() || cid);
      const props = c.getState_OtherProperty?.() || {};
      components.push({
        id: cid,
        designator,
        name: String(c.getState_Name() || designator),
        layer: Number(c.getState_Layer()) || 1,
        x: Number(c.getState_X()) || 0,
        y: Number(c.getState_Y()) || 0,
        rotation: Number(c.getState_Rotation()) || 0,
        value: props.Value ? String(props.Value) : void 0
      });
      try {
        const pins = await c.getAllPins();
        for (const p of pins || []) {
          const pid = String(p.getState_PrimitiveId());
          const shape = p.getState_Pad?.();
          padMap.set(pid, {
            id: pid,
            net: String(p.getState_Net() || ""),
            layer: Number(p.getState_Layer()) || 1,
            x: Number(p.getState_X()),
            y: Number(p.getState_Y()),
            width: Array.isArray(shape) ? Number(shape[1]) || 24 : 24,
            height: Array.isArray(shape) ? Number(shape[2]) || 24 : 24,
            padNumber: String(p.getState_PadNumber?.() || ""),
            componentId: cid,
            componentDesignator: designator
          });
        }
      } catch {
      }
    }
    const rawPads = await eda.pcb_PrimitivePad.getAll().catch(() => []);
    for (const p of rawPads || []) {
      const pid = String(p.getState_PrimitiveId());
      if (padMap.has(pid)) continue;
      const rawNum = String(p.getState_PadNumber?.() || "");
      const sep = rawNum.indexOf(":");
      const shape = p.getState_Pad?.();
      padMap.set(pid, {
        id: pid,
        net: String(p.getState_Net() || ""),
        layer: Number(p.getState_Layer()) || 1,
        x: Number(p.getState_X()),
        y: Number(p.getState_Y()),
        width: Array.isArray(shape) ? Number(shape[1]) || 24 : 24,
        height: Array.isArray(shape) ? Number(shape[2]) || 24 : 24,
        padNumber: sep >= 0 ? rawNum.slice(sep + 1) : rawNum,
        componentDesignator: sep >= 0 ? rawNum.slice(0, sep) : void 0
      });
    }
    const existingDes = new Set(components.map((c) => c.designator));
    const grouped = /* @__PURE__ */ new Map();
    for (const pad of padMap.values()) {
      if (!pad.componentDesignator || existingDes.has(pad.componentDesignator)) continue;
      const arr = grouped.get(pad.componentDesignator) ?? [];
      arr.push(pad);
      grouped.set(pad.componentDesignator, arr);
    }
    const metaMap = /* @__PURE__ */ new Map();
    const rawStrings = await eda.pcb_PrimitiveString.getAll().catch(() => []);
    for (const s of rawStrings || []) {
      const txt = String(s.getState_Text?.() || "");
      const m = txt.match(/^@DDR_COMP:([^=]+)=([^|]+)\|([^|]*)\|?(.*)$/);
      if (m) metaMap.set(m[1], { role: m[2], name: m[3], value: m[4] || void 0 });
    }
    for (const [des, list] of grouped.entries()) {
      const meta = metaMap.get(des);
      components.push({
        id: `vcomp_${des}`,
        designator: des,
        name: meta?.name || des,
        role: meta?.role,
        value: meta?.value,
        layer: list[0]?.layer || 1,
        x: list.reduce((s, p) => s + p.x, 0) / list.length,
        y: list.reduce((s, p) => s + p.y, 0) / list.length,
        rotation: 0
      });
    }
    const pours = [];
    const rawPours = await eda.pcb_PrimitivePour.getAll().catch(() => []);
    for (const pr of rawPours || []) {
      const pts = polygonToPoints(pr.getState_ComplexPolygon?.());
      if (pts.length >= 3) {
        pours.push({
          id: String(pr.getState_PrimitiveId()),
          net: String(pr.getState_Net() || ""),
          layer: Number(pr.getState_Layer()),
          name: String(pr.getState_PourName?.() || ""),
          polygon: { points: pts }
        });
      }
    }
    const keepouts = [];
    const rawRegs = await eda.pcb_PrimitiveRegion.getAll().catch(() => []);
    for (const r of rawRegs || []) {
      const pts = polygonToPoints(r.getState_ComplexPolygon?.());
      if (pts.length >= 3) {
        keepouts.push({
          id: String(r.getState_PrimitiveId()),
          layer: Number(r.getState_Layer()),
          name: String(r.getState_RegionName?.() || ""),
          ruleTypes: Array.isArray(r.getState_RuleType?.()) ? r.getState_RuleType() : [],
          polygon: { points: pts }
        });
      }
    }
    return {
      projectName: String(projectInfo?.friendlyName || pcbInfo?.name || "JLCEDA-PCB"),
      boardName: String(pcbInfo?.name || "PCB1"),
      extractedAt: (/* @__PURE__ */ new Date()).toISOString(),
      boardOutline,
      stackup,
      tracks,
      vias,
      pads: [...padMap.values()],
      components,
      pours,
      keepouts
    };
  }
  var RULES_STORAGE_KEY = "jlc_ddr_tuner_custom_rules_v12";
  var state = {
    activeStandard: "DDR3-1600",
    selectedNets: /* @__PURE__ */ new Set(),
    packageDelaysPs: {}
  };
  function readCustomRuleInputs() {
    const num = (id) => {
      const raw = el(id).value.trim();
      if (!raw) return void 0;
      const v = Number(raw);
      return Number.isFinite(v) && v > 0 ? v : void 0;
    };
    const byteSkew = num("ruleByteSkew");
    const diffSkew = num("ruleDiffSkew");
    const caSkew = num("ruleCaSkew");
    const clearance = num("ruleClearance");
    const pitchMult = num("rulePitchMult");
    const maxAmp = num("ruleMaxAmp");
    const out = {};
    if (byteSkew !== void 0) out.maxIntraByteSkewPs = byteSkew;
    if (diffSkew !== void 0) out.maxDiffIntraPairSkewPs = diffSkew;
    if (caSkew !== void 0) out.maxAddrCmdToClkSkewPs = caSkew;
    if (clearance !== void 0 || pitchMult !== void 0 || maxAmp !== void 0) {
      out.tuning = {
        ...clearance !== void 0 ? { minClearanceMil: clearance } : {},
        ...pitchMult !== void 0 ? { meanderPitchMultiplier: pitchMult } : {},
        ...maxAmp !== void 0 ? { maxAmplitudeMil: maxAmp } : {}
      };
    }
    return Object.keys(out).length > 0 ? out : void 0;
  }
  function loadSavedRulesFromStorage() {
    try {
      const raw = localStorage.getItem(RULES_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      state.profileOverrides = parsed;
      if (parsed.maxIntraByteSkewPs) el("ruleByteSkew").value = String(parsed.maxIntraByteSkewPs);
      if (parsed.maxDiffIntraPairSkewPs) el("ruleDiffSkew").value = String(parsed.maxDiffIntraPairSkewPs);
      if (parsed.maxAddrCmdToClkSkewPs) el("ruleCaSkew").value = String(parsed.maxAddrCmdToClkSkewPs);
      if (parsed.tuning?.minClearanceMil) el("ruleClearance").value = String(parsed.tuning.minClearanceMil);
      if (parsed.tuning?.meanderPitchMultiplier) el("rulePitchMult").value = String(parsed.tuning.meanderPitchMultiplier);
      if (parsed.tuning?.maxAmplitudeMil) el("ruleMaxAmp").value = String(parsed.tuning.maxAmplitudeMil);
      el("rulesBadge").textContent = "\u2713 \u5DF2\u81EA\u52A8\u52A0\u8F7D\u4E0A\u6B21\u4FDD\u5B58\u7684\u81EA\u5B9A\u4E49\u516C\u53F8\u89C4\u8303\u53C2\u6570\u3002";
      el("rulesBadge").style.color = "#4ade80";
    } catch {
    }
  }
  function renderPinSwaps() {
    const box = el("pinSwapList");
    const rep = state.pinSwaps;
    if (!rep) {
      box.innerHTML = `<div style="color:#94a3b8;font-size:11px;padding:8px;">\u70B9\u51FB\u300C1. \u626B\u63CF\u6838\u67E5\u300D\u540E\u81EA\u52A8\u68C0\u6D4B\u540C Byte Lane \u5185\u7684 DQ \u4EA4\u53C9\u8D70\u7EBF\u3002</div>`;
      return;
    }
    if (rep.swaps.length === 0) {
      box.innerHTML = `<div class="empty-ok" style="padding:10px;font-size:11px;">\u2713 \u5F53\u524D\u540C\u5B57\u8282\u7EC4 DQ \u8D70\u7EBF\u65E0\u4EA4\u53C9\uFF0C\u65E0\u9700 Pin-Swap\uFF01</div>`;
      return;
    }
    box.innerHTML = rep.swaps.map(
      (s) => `
    <div class="card p1">
      <div class="card-head"><span class="tag tag-p1">${s.id}</span><strong>${s.netA} \u2194 ${s.netB}</strong></div>
      <div class="card-rec">${s.summary}</div>
      <div class="card-actions">
        <button class="mini-btn" data-hl-net="${s.netA}">\u9AD8\u4EAE ${s.netA}</button>
        <button class="mini-btn" data-hl-net="${s.netB}">\u9AD8\u4EAE ${s.netB}</button>
        ${s.crossingPoint ? `<button class="mini-btn" data-nav-x="${s.crossingPoint.x}" data-nav-y="${s.crossingPoint.y}">\u5B9A\u4F4D\u4EA4\u53C9\u70B9</button>` : ""}
      </div>
    </div>`
    ).join("");
    box.querySelectorAll("[data-hl-net]").forEach((btn) => {
      btn.onclick = () => void highlightNetOnCanvas(btn.dataset.hlNet);
    });
    box.querySelectorAll("[data-nav-x]").forEach((btn) => {
      btn.onclick = async () => {
        const x = Number(btn.dataset.navX);
        const y = Number(btn.dataset.navY);
        await eda.pcb_Document.navigateToCoordinates(x, y).catch(() => {
        });
      };
    });
  }
  function el(id) {
    return document.getElementById(id);
  }
  function setStatus(msg, kind = "info") {
    const bar = el("statusBar");
    bar.textContent = msg;
    bar.className = `status status-${kind}`;
  }
  function resolveStandard(snap) {
    const val = el("stdSelect").value;
    if (val === "AUTO") {
      if (snap) {
        const det = detectRecommendedDdrStandard(snap);
        return { standard: det.standard, autoNote: `\u81EA\u52A8\u8BC6\u522B\u4E3A ${det.standard}\uFF08${det.reason}\uFF09` };
      }
      return { standard: state.activeStandard };
    }
    return { standard: val };
  }
  function applyPackageDelaysToSnapshot(snap) {
    if (Object.keys(state.packageDelaysPs).length === 0) return snap;
    return {
      ...snap,
      packageDelaysPs: { ...snap.packageDelaysPs ?? {}, ...state.packageDelaysPs }
    };
  }
  function getNetGroupLabel(kind, byteLane, channel) {
    const ch = channel ? `CH${channel} ` : "";
    if (kind === "DQ" || kind === "DM" || kind === "DQS") {
      return `${ch}Byte${byteLane ?? 0}${kind === "DQS" ? " (DQS)" : ""}`;
    }
    if (kind === "CLK") return `${ch}CLK`;
    if (kind === "ADDR" || kind === "CMD" || kind === "CTRL") return `${ch}ADDR/CMD`;
    return `${ch}${kind}`;
  }
  async function highlightNetOnCanvas(net) {
    try {
      await eda.pcb_Net.unhighlightAllNets();
      await eda.pcb_Net.highlightNet(net);
      setStatus(`\u5DF2\u5728\u753B\u5E03\u9AD8\u4EAE\u7F51\u7EDC: ${net}`, "ok");
    } catch (e) {
      setStatus(`\u9AD8\u4EAE\u5931\u8D25: ${String(e)}`, "err");
    }
  }
  function renderNetTable() {
    const report = state.afterAudit ?? state.beforeAudit;
    const tbody = el("netTableBody");
    const chipsEl = el("groupQuickChips");
    if (!report) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:18px;">\u8BF7\u5148\u70B9\u51FB\u300C1. \u626B\u63CF\u6838\u67E5\u300D\u8BFB\u53D6\u7F51\u7EDC\u957F\u5EA6\u4E0E\u65F6\u5E8F\u660E\u7EC6</td></tr>`;
      chipsEl.innerHTML = "";
      return;
    }
    const skewByNet = /* @__PURE__ */ new Map();
    for (const dp of report.diffPairAudits) {
      skewByNet.set(dp.positiveNet, { skewPs: dp.intraPairSkewPs, status: dp.status });
      skewByNet.set(dp.negativeNet, { skewPs: dp.intraPairSkewPs, status: dp.status });
    }
    for (const lane of report.byteLaneAudits) {
      for (const m of lane.memberNets) {
        skewByNet.set(m.net, { skewPs: m.deltaToDqsPs, status: m.status });
      }
    }
    if (report.addrCmdAudit) {
      for (const m of report.addrCmdAudit.members) {
        skewByNet.set(m.net, { skewPs: m.deltaToClkPs, status: m.status });
      }
    }
    const planByNet = new Map((state.plan?.actions ?? []).map((a) => [a.net, a]));
    const groupBuckets = /* @__PURE__ */ new Map();
    const rowsHtml = report.netAnalyses.map((na) => {
      const net = na.classification.net;
      const grp = getNetGroupLabel(na.classification.groupKind, na.classification.byteLane, na.classification.channel);
      const bucketKey = na.classification.groupKind === "CLK" || na.classification.groupKind === "DQS" ? "Diff Pairs" : na.classification.byteLane !== void 0 ? `Byte${na.classification.byteLane}` : "ADDR/CMD";
      const arr = groupBuckets.get(bucketKey) ?? [];
      arr.push(net);
      groupBuckets.set(bucketKey, arr);
      const sk = skewByNet.get(net);
      const act = planByNet.get(net);
      const addedMil = act ? act.replacements.reduce((s, r) => s + r.addedLengthMil, 0) : 0;
      const planText = act && addedMil > 0 ? `+${addedMil.toFixed(0)} mil` : act?.status === "blocked" ? "\u53D7\u963B" : "-";
      const st = sk?.status ?? "pass";
      const checked = state.selectedNets.has(net) ? "checked" : "";
      return `
        <tr>
          <td><input type="checkbox" class="net-chk" data-net="${net}" ${checked} /></td>
          <td><span class="clickable-net" data-hl-net="${net}">${net}</span></td>
          <td>${grp}</td>
          <td class="num">${na.totalRoutedLengthMil.toFixed(1)}</td>
          <td class="num">${na.flightTimePs.toFixed(2)}</td>
          <td class="num">${na.packageDelayPs > 0 ? na.packageDelayPs.toFixed(1) : "-"}</td>
          <td class="num">${sk ? (sk.skewPs > 0 ? "+" : "") + sk.skewPs.toFixed(2) : "-"}</td>
          <td class="num" style="color:${addedMil > 0 ? "#4ade80" : "#94a3b8"}">${planText}</td>
          <td><span class="tag tag-${st}">${st.toUpperCase()}</span></td>
        </tr>`;
    }).join("");
    tbody.innerHTML = rowsHtml || `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:16px;">\u672A\u68C0\u6D4B\u5230 DDR \u7F51\u7EDC</td></tr>`;
    chipsEl.innerHTML = [...groupBuckets.entries()].map(
      ([g, nets]) => `<button class="mini-btn" data-sel-group="${g}" title="\u4EC5\u52FE\u9009 ${g} (${nets.length}\u6761)">\u4EC5\u9009 ${g} (${nets.length})</button>`
    ).join("");
    chipsEl.querySelectorAll("[data-sel-group]").forEach((btn) => {
      btn.onclick = () => {
        const g = btn.dataset.selGroup;
        const nets = groupBuckets.get(g) ?? [];
        state.selectedNets = new Set(nets);
        replanForSelection();
        setStatus(`\u5DF2\u9009\u4E2D\u5206\u7EC4\u300C${g}\u300D\uFF08${nets.length} \u6761\u7F51\u7EDC\uFF09\uFF0C\u70B9\u51FB\u300C2. \u5199\u56DE\u6240\u9009\u7ED5\u7EBF\u300D\u4EC5\u8C03\u4F18\u8BE5\u7EC4\u3002`, "info");
      };
    });
    tbody.querySelectorAll(".net-chk").forEach((chk) => {
      chk.onchange = () => {
        const net = chk.dataset.net;
        if (chk.checked) state.selectedNets.add(net);
        else state.selectedNets.delete(net);
      };
    });
    tbody.querySelectorAll("[data-hl-net]").forEach((node) => {
      node.onclick = () => void highlightNetOnCanvas(node.dataset.hlNet);
    });
  }
  function replanForSelection() {
    if (!state.beforeSnapshot || !state.beforeAudit) return;
    const targetNets = [...state.selectedNets];
    if (targetNets.length === 0) {
      state.plan = void 0;
      state.comparison = void 0;
      state.eco = generateEcoChecklist(state.afterAudit ?? state.beforeAudit);
      renderResults();
      return;
    }
    const plan = planDdrTuning(state.beforeSnapshot, {
      standard: state.activeStandard,
      profileOverrides: state.profileOverrides,
      targetNets
    });
    const simSnap = applyTuningPlanToSnapshot(state.beforeSnapshot, plan);
    const simAudit = auditDdrPcb(simSnap, {
      standard: state.activeStandard,
      profileOverrides: state.profileOverrides
    });
    state.plan = plan;
    state.comparison = compareAuditReports(state.beforeAudit, simAudit);
    state.eco = generateEcoChecklist(state.afterAudit ?? state.beforeAudit, plan);
    renderResults();
  }
  function renderResults() {
    const report = state.afterAudit ?? state.beforeAudit;
    if (!report) return;
    el("kpiScore").textContent = `${report.score}/100`;
    el("kpiByteSkew").textContent = `${report.summary.worstIntraByteSkewPs} ps`;
    el("kpiDiffSkew").textContent = `${report.summary.worstDiffSkewPs} ps`;
    el("kpiSplitXtalk").textContent = `${report.summary.referencePlaneViolationCount} / ${report.summary.crosstalkViolationCount}`;
    const eco = state.eco ?? generateEcoChecklist(report, state.plan);
    const listEl = el("findingsList");
    if (eco.items.length === 0) {
      listEl.innerHTML = `<div class="empty-ok">\u2713 \u6240\u6709 DDR \u65F6\u5E8F\u3001\u4E32\u6270\u3001\u8DE8\u5206\u5272\u4E0E\u7AEF\u63A5\u6838\u67E5\u5168\u90E8\u901A\u8FC7\uFF01</div>`;
    } else {
      listEl.innerHTML = eco.items.map(
        (it) => `
      <div class="card ${it.priority.toLowerCase()}">
        <div class="card-head">
          <span class="tag tag-${it.priority.toLowerCase()}">${it.priority}</span>
          ${it.autoFixable ? `<span class="tag tag-auto">\u53EF\u4E00\u952E\u5199\u56DE</span>` : ""}
          <strong>${it.title}</strong>
        </div>
        <div class="card-rec">${it.action}</div>
        <div class="card-actions">
          ${it.net ? `<button class="mini-btn" data-hl-net="${it.net}">\u9AD8\u4EAE ${it.net}</button>` : ""}
          ${it.location ? `<button class="mini-btn" data-nav-x="${it.location.x}" data-nav-y="${it.location.y}">\u5B9A\u4F4D (${it.location.x.toFixed(0)}, ${it.location.y.toFixed(0)})</button>` : ""}
        </div>
      </div>`
      ).join("");
      listEl.querySelectorAll("[data-hl-net]").forEach((btn) => {
        btn.onclick = () => void highlightNetOnCanvas(btn.dataset.hlNet);
      });
      listEl.querySelectorAll("[data-nav-x]").forEach((btn) => {
        btn.onclick = async () => {
          const x = Number(btn.dataset.navX);
          const y = Number(btn.dataset.navY);
          try {
            await eda.pcb_Document.navigateToCoordinates(x, y);
            setStatus(`\u5DF2\u5B9A\u4F4D\u5230\u753B\u5E03\u5750\u6807 (${x}, ${y}) mil`, "ok");
          } catch (e) {
            setStatus(`\u5B9A\u4F4D\u5931\u8D25: ${String(e)}`, "err");
          }
        };
      });
    }
    const planEl = el("planSummary");
    if (state.plan) {
      const p = state.plan;
      const afterRef = state.afterAudit ?? state.comparison?.after;
      const cmpText = state.comparison && afterRef ? `\u9884\u8BA1/\u5B9E\u6D4B\u63D0\u5347\uFF1A\u8BC4\u5206 ${state.beforeAudit.score} \u2192 ${afterRef.score} (${state.comparison.scoreDelta >= 0 ? "+" : ""}${state.comparison.scoreDelta}) | \u5B57\u8282\u7EC4 ${state.beforeAudit.summary.worstIntraByteSkewPs} \u2192 ${afterRef.summary.worstIntraByteSkewPs} ps | \u5DEE\u5206 ${state.beforeAudit.summary.worstDiffSkewPs} \u2192 ${afterRef.summary.worstDiffSkewPs} ps` : "";
      planEl.innerHTML = `
      <div class="plan-box">
        <div><strong>\u7ED5\u7EBF\u65B9\u6848\u9884\u89C8\uFF08\u5DF2\u52FE\u9009 ${state.selectedNets.size} \u6761\u7F51\u7EDC\uFF09\uFF1A</strong>\u5C06\u8C03\u4F18 ${p.summary.totalNetsTargeted} \u6761\uFF08\u5B8C\u5168\u5BF9\u9F50 ${p.summary.fullyTunedNets}\uFF09\uFF0C\u66FF\u6362 ${p.summary.totalTracksReplaced} \u6BB5\uFF0C\u65B0\u589E ${p.summary.totalSegmentsAdded} \u6BB5 45\xB0 \u86C7\u5F62\u7EBF\uFF08+${p.summary.totalAddedLengthMil} mil\uFF09</div>
        <div style="margin-top:3px;color:#4ade80">${cmpText}</div>
      </div>`;
    } else {
      planEl.innerHTML = "";
    }
    renderNetTable();
    renderPinSwaps();
  }
  async function handleScan() {
    setStatus("\u6B63\u5728\u63D0\u53D6\u5F53\u524D PCB \u53E0\u5C42\u3001\u8D70\u7EBF\u3001\u8FC7\u5B54\u3001\u710A\u76D8\u4E0E\u53C2\u8003\u5E73\u9762...", "info");
    try {
      const rawSnap = await extractCurrentPcbSnapshot();
      const snap = applyPackageDelaysToSnapshot(rawSnap);
      const { standard: std, autoNote } = resolveStandard(snap);
      const audit = auditDdrPcb(snap, { standard: std, profileOverrides: state.profileOverrides });
      const allNets = new Set(audit.netAnalyses.map((n) => n.classification.net));
      const plan = planDdrTuning(snap, { standard: std, profileOverrides: state.profileOverrides });
      const simSnap = applyTuningPlanToSnapshot(snap, plan);
      const simAudit = auditDdrPcb(simSnap, { standard: std, profileOverrides: state.profileOverrides });
      const cmp = compareAuditReports(audit, simAudit);
      const eco = generateEcoChecklist(audit, plan);
      const pinSwaps = analyzePinSwapOpportunities(snap, audit.netAnalyses);
      state = {
        ...state,
        beforeSnapshot: snap,
        afterSnapshot: void 0,
        beforeAudit: audit,
        afterAudit: void 0,
        plan,
        comparison: cmp,
        eco,
        pinSwaps,
        activeStandard: std,
        selectedNets: allNets
      };
      renderResults();
      setStatus(
        `\u626B\u63CF\u5B8C\u6210\uFF1A${autoNote ? `${autoNote}\uFF1B` : ""}\u8BC6\u522B ${audit.summary.totalDdrNets} \u6761 DDR \u7F51\u7EDC (${audit.detectedTopology.toUpperCase()})\uFF0C\u8BC4\u5206 ${audit.score}/100\uFF0CECO \u5F85\u529E P0=${eco.summary.p0BlockingCount} / P1=${eco.summary.p1TimingCount}`,
        "ok"
      );
    } catch (err) {
      setStatus(`\u626B\u63CF\u5931\u8D25: ${err instanceof Error ? err.message : String(err)}`, "err");
    }
  }
  async function handleApply() {
    if (!state.plan || !state.beforeSnapshot) {
      await handleScan();
    }
    if (!state.plan || state.plan.summary.totalTracksReplaced === 0) {
      setStatus("\u5F53\u524D\u6CA1\u6709\u53EF\u6267\u884C\u7684\u86C7\u5F62\u7ED5\u7EBF\u66FF\u6362\u9879\u3002", "info");
      return;
    }
    setStatus("\u6B63\u5728\u901A\u8FC7\u539F\u5B50\u547D\u4EE4\u7EC4\u5199\u56DE\u86C7\u5F62\u7ED5\u7EBF\u5E76\u540C\u6B65\u5DEE\u5206\u5BF9/\u7B49\u957F\u7EC4\u89C4\u5219...", "info");
    let groupId = null;
    try {
      const allExistingLines = await eda.pcb_PrimitiveLine.getAll().catch(() => []);
      const plannedDeleteIds = /* @__PURE__ */ new Set();
      for (const act of state.plan.actions) {
        for (const rep of act.replacements) {
          plannedDeleteIds.add(rep.removedTrackId);
          for (const extraId of rep.additionalRemovedTrackIds ?? []) plannedDeleteIds.add(extraId);
        }
      }
      const existingByNetLayer = /* @__PURE__ */ new Map();
      for (const l of allExistingLines || []) {
        const id = String(l.getState_PrimitiveId());
        if (plannedDeleteIds.has(id)) continue;
        const key = `${String(l.getState_Net() || "")}::${Number(l.getState_Layer())}`;
        const arr = existingByNetLayer.get(key) ?? [];
        arr.push({
          id,
          sx: Number(l.getState_StartX()),
          sy: Number(l.getState_StartY()),
          ex: Number(l.getState_EndX()),
          ey: Number(l.getState_EndY()),
          w: Number(l.getState_LineWidth()),
          consumed: false
        });
        existingByNetLayer.set(key, arr);
      }
      const ptDist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
      const isSameDirCollinear = (ax, ay, bx, by, cx, cy) => {
        const v1x = bx - ax, v1y = by - ay, v2x = cx - bx, v2y = cy - by;
        const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
        if (l1 < 0.05 || l2 < 0.05) return false;
        return Math.abs(v1x * v2y - v1y * v2x) / (l1 * l2) < 2e-3 && (v1x * v2x + v1y * v2y) / (l1 * l2) > 0.998;
      };
      if (typeof eda.pcb_Document.beginCommandGroup === "function") {
        const res = await eda.pcb_Document.beginCommandGroup("DDR_TUNER_SERPENTINE_APPLY");
        groupId = typeof res === "string" ? res : res?.groupId ?? null;
      }
      for (const act of state.plan.actions) {
        for (const rep of act.replacements) {
          const toDelete = [rep.removedTrackId, ...rep.additionalRemovedTrackIds ?? []];
          await eda.pcb_PrimitiveLine.delete(toDelete);
          const segs = rep.newSegments.map((s) => ({ start: { ...s.start }, end: { ...s.end } }));
          const neighbors = existingByNetLayer.get(`${rep.net}::${rep.layer}`) ?? [];
          if (segs.length > 0 && neighbors.length > 0) {
            let extended = true;
            while (extended) {
              extended = false;
              const first = segs[0];
              for (const nb of neighbors) {
                if (nb.consumed || Math.abs(nb.w - rep.lineWidthMil) > 0.6) continue;
                if (ptDist(nb.ex, nb.ey, first.start.x, first.start.y) < 0.5 && isSameDirCollinear(nb.sx, nb.sy, first.start.x, first.start.y, first.end.x, first.end.y)) {
                  if (await eda.pcb_PrimitiveLine.delete([nb.id])) {
                    nb.consumed = true;
                    first.start = { x: nb.sx, y: nb.sy };
                    extended = true;
                    break;
                  }
                } else if (ptDist(nb.sx, nb.sy, first.start.x, first.start.y) < 0.5 && isSameDirCollinear(nb.ex, nb.ey, first.start.x, first.start.y, first.end.x, first.end.y)) {
                  if (await eda.pcb_PrimitiveLine.delete([nb.id])) {
                    nb.consumed = true;
                    first.start = { x: nb.ex, y: nb.ey };
                    extended = true;
                    break;
                  }
                }
              }
            }
            extended = true;
            while (extended) {
              extended = false;
              const last = segs[segs.length - 1];
              for (const nb of neighbors) {
                if (nb.consumed || Math.abs(nb.w - rep.lineWidthMil) > 0.6) continue;
                if (ptDist(nb.sx, nb.sy, last.end.x, last.end.y) < 0.5 && isSameDirCollinear(last.start.x, last.start.y, last.end.x, last.end.y, nb.ex, nb.ey)) {
                  if (await eda.pcb_PrimitiveLine.delete([nb.id])) {
                    nb.consumed = true;
                    last.end = { x: nb.ex, y: nb.ey };
                    extended = true;
                    break;
                  }
                } else if (ptDist(nb.ex, nb.ey, last.end.x, last.end.y) < 0.5 && isSameDirCollinear(last.start.x, last.start.y, last.end.x, last.end.y, nb.sx, nb.sy)) {
                  if (await eda.pcb_PrimitiveLine.delete([nb.id])) {
                    nb.consumed = true;
                    last.end = { x: nb.sx, y: nb.sy };
                    extended = true;
                    break;
                  }
                }
              }
            }
          }
          for (const seg of segs) {
            await eda.pcb_PrimitiveLine.create(
              rep.net,
              rep.layer,
              seg.start.x,
              seg.start.y,
              seg.end.x,
              seg.end.y,
              rep.lineWidthMil,
              false
            );
          }
        }
      }
      for (const dp of state.plan.edaRuleSync.diffPairsToCreate) {
        await eda.pcb_Drc.createDifferentialPair(dp.name, dp.positiveNet, dp.negativeNet).catch(() => {
        });
      }
      for (const eq of state.plan.edaRuleSync.equalLengthGroupsToCreate) {
        await eda.pcb_Drc.createEqualLengthNetGroup(eq.name, eq.nets, { r: 34, g: 211, b: 238, alpha: 1 }).catch(() => {
        });
      }
      if (groupId && typeof eda.pcb_Document.commitCommandGroup === "function") {
        await eda.pcb_Document.commitCommandGroup(groupId);
        groupId = null;
      }
      const outlinePrims = await eda.pcb_PrimitivePolyline.getAll(11).catch(() => []);
      const outlineLines = await eda.pcb_PrimitiveLine.getAll(11).catch(() => []);
      if (outlinePrims && outlinePrims.length > 0 || outlineLines && outlineLines.length > 0) {
        await eda.pcb_PrimitivePour.rebuildAllCopperRegions().catch(() => {
        });
      } else if (typeof eda.pcb_PrimitivePour.rebuildCopperRegionsByLayer === "function") {
        const touchedInnerLayers = /* @__PURE__ */ new Set();
        for (const act of state.plan.actions) {
          for (const rep of act.replacements) {
            if (rep.layer >= 15) touchedInnerLayers.add(rep.layer);
          }
        }
        for (const layerId of touchedInnerLayers) {
          await eda.pcb_PrimitivePour.rebuildCopperRegionsByLayer(layerId).catch(() => {
          });
        }
      }
      const afterSnap = applyPackageDelaysToSnapshot(await extractCurrentPcbSnapshot());
      const afterAudit = auditDdrPcb(afterSnap, { standard: state.activeStandard });
      state.afterSnapshot = afterSnap;
      state.afterAudit = afterAudit;
      state.comparison = compareAuditReports(state.beforeAudit, afterAudit);
      state.eco = generateEcoChecklist(afterAudit);
      renderResults();
      setStatus(
        `\u2713 \u5199\u56DE\u6210\u529F\uFF01\u8BC4\u5206 ${state.beforeAudit.score} \u2192 ${afterAudit.score}\uFF0C\u5B57\u8282\u7EC4\u6700\u5927\u504F\u659C ${state.beforeAudit.summary.worstIntraByteSkewPs} \u2192 ${afterAudit.summary.worstIntraByteSkewPs} ps`,
        "ok"
      );
    } catch (err) {
      if (groupId && typeof eda.pcb_Document.rollbackCommandGroup === "function") {
        await eda.pcb_Document.rollbackCommandGroup(groupId).catch(() => {
        });
      }
      setStatus(`\u5199\u56DE\u5931\u8D25\u5DF2\u81EA\u52A8\u56DE\u6EDA: ${err instanceof Error ? err.message : String(err)}`, "err");
    }
  }
  async function handleUndo() {
    try {
      await eda.pcb_Document.undoLastCommandGroup();
      setStatus("\u5DF2\u4E00\u952E\u64A4\u9500\u4E0A\u6B21\u86C7\u5F62\u7ED5\u7EBF\u64CD\u4F5C\uFF0C\u6B63\u5728\u91CD\u65B0\u6838\u67E5...", "ok");
      await handleScan();
    } catch (err) {
      setStatus(`\u64A4\u9500\u5931\u8D25: ${String(err)}`, "err");
    }
  }
  function handleExportHtml() {
    if (!state.beforeSnapshot || !state.beforeAudit) {
      setStatus("\u8BF7\u5148\u6267\u884C\u626B\u63CF\u540E\u518D\u5BFC\u51FA\u62A5\u544A\u3002", "err");
      return;
    }
    const html = generateHtmlReport({
      beforeSnapshot: state.beforeSnapshot,
      afterSnapshot: state.afterSnapshot,
      beforeAudit: state.beforeAudit,
      afterAudit: state.afterAudit,
      tuningPlan: state.plan,
      comparison: state.comparison
    });
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.beforeAudit.projectName}-ddr-report.html`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus("\u2713 \u5DF2\u5BFC\u51FA\u4EA4\u4E92\u5F0F HTML \u95ED\u73AF\u62A5\u544A", "ok");
  }
  async function handleCalibrateDrc() {
    const tier = el("tierSelect").value || "6layer-hdi";
    const limits = tier === "4layer-hdi" ? { w: 0.0889, s: 0.0889, hole: 0.15, outer: 0.3, edge: 0.2, h2h: 0.2, t2s: 0.15 } : { w: 0.0889, s: 0.0889, hole: 0.15, outer: 0.28, edge: 0.15, h2h: 0.15, t2s: 0.12 };
    setStatus(`\u6B63\u5728\u5C06\u5F53\u524D PCB \u539F\u751F DRC \u89C4\u5219\u6821\u51C6\u81F3\u5609\u7ACB\u521B ${tier} \u5DE5\u827A...`);
    try {
      const current = await eda.pcb_Drc.getCurrentRuleConfiguration();
      if (!current?.config) throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u5F53\u524D PCB \u8BBE\u8BA1\u89C4\u5219\u914D\u7F6E");
      const cfg = JSON.parse(JSON.stringify(current.config));
      const vf = cfg.Physics?.["Via Size"]?.viaSize?.form;
      if (vf) {
        vf.viaInnerdiameterMin = Math.min(vf.viaInnerdiameterMin ?? limits.hole, limits.hole);
        vf.viaOuterdiameterMin = Math.min(vf.viaOuterdiameterMin ?? limits.outer, limits.outer);
      }
      for (const key of Object.keys(cfg.Physics?.Track || {})) {
        const data = cfg.Physics.Track[key]?.form?.data;
        if (!data) continue;
        for (const k of Object.keys(data)) data[k].minValue = Math.min(data[k].minValue ?? limits.w, limits.w);
      }
      const dp = cfg.Physics?.["Differential Pair"]?.differentialPair?.form;
      for (const tbl of [dp?.strokeWidthTables?.data, dp?.diffPairSpacingTables?.data]) {
        if (!tbl) continue;
        for (const k of Object.keys(tbl)) tbl[k].minValue = Math.min(tbl[k].minValue ?? limits.w, limits.w);
      }
      for (const key of Object.keys(cfg.Spacing?.["Safe Spacing"] || {})) {
        const tables = cfg.Spacing["Safe Spacing"][key]?.tables;
        if (!tables) continue;
        for (const tk of Object.keys(tables)) {
          const content = tables[tk]?.content || [];
          for (let r = 0; r < content.length; r++) {
            for (let c = 0; c < content[r].length; c++) {
              const cap = r === 11 ? limits.edge : r === 12 ? limits.t2s : limits.s;
              content[r][c] = Math.min(content[r][c], cap);
            }
          }
        }
      }
      const of = cfg.Spacing?.["Other Spacing"]?.otherClearance?.form;
      if (of) {
        of.hole2Hole = Math.min(of.hole2Hole ?? limits.h2h, limits.h2h);
        of.thru2Smd = Math.min(of.thru2Smd ?? limits.t2s, limits.t2s);
      }
      await eda.pcb_Drc.overwriteCurrentRuleConfiguration(cfg);
      const outlinePrims = await eda.pcb_PrimitivePolyline.getAll(11).catch(() => []);
      const outlineLines = await eda.pcb_PrimitiveLine.getAll(11).catch(() => []);
      if (outlinePrims && outlinePrims.length > 0 || outlineLines && outlineLines.length > 0) {
        await eda.pcb_PrimitivePour.rebuildAllCopperRegions().catch(() => {
        });
      }
      setStatus(`\u2713 \u5DF2\u6821\u51C6\u81F3\u5609\u7ACB\u521B ${tier} \u5DE5\u827A\u89C4\u5219\uFF08\u7EBF\u5BBD/\u95F4\u8DDD 3.5mil\uFF0C\u8FC7\u5B54 ${limits.hole}/${limits.outer}mm\uFF09\uFF0C\u6B63\u5728\u91CD\u65B0\u626B\u63CF...`, "ok");
      await handleScan();
    } catch (err) {
      setStatus(`\u89C4\u5219\u6821\u51C6\u5931\u8D25: ${err instanceof Error ? err.message : String(err)}`, "err");
    }
  }
  function handleExportEcoCsv() {
    const report = state.afterAudit ?? state.beforeAudit;
    if (!report) {
      setStatus("\u8BF7\u5148\u6267\u884C\u626B\u63CF\u540E\u518D\u5BFC\u51FA ECO\u3002", "err");
      return;
    }
    const eco = state.eco ?? generateEcoChecklist(report, state.plan);
    const csv = "\uFEFF" + formatEcoChecklistCsv(eco);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${report.projectName}-ddr-eco.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`\u2713 \u5DF2\u5BFC\u51FA ${eco.items.length} \u6761 ECO \u6574\u6539\u6E05\u5355 (.csv)`, "ok");
  }
  async function handleCopyEcoMd() {
    const report = state.afterAudit ?? state.beforeAudit;
    if (!report) {
      setStatus("\u8BF7\u5148\u6267\u884C\u626B\u63CF\u540E\u518D\u590D\u5236 ECO\u3002", "err");
      return;
    }
    const eco = state.eco ?? generateEcoChecklist(report, state.plan);
    const md = formatEcoChecklistMarkdown(eco);
    try {
      await navigator.clipboard.writeText(md);
      setStatus(`\u2713 \u5DF2\u590D\u5236 ${eco.items.length} \u6761 Markdown ECO \u6E05\u5355\u5230\u526A\u8D34\u677F`, "ok");
    } catch {
      setStatus("\u526A\u8D34\u677F\u53D7\u9650\uFF0C\u5DF2\u6539\u4E3A\u5BFC\u51FA Markdown \u6587\u4EF6", "info");
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${report.projectName}-ddr-eco.md`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }
  function renderImpedanceCalc() {
    const stackupId = el("impStackupSelect").value;
    const targetZ0 = Number(el("impTargetZ0").value) || 50;
    const targetZdiff = Number(el("impTargetZdiff").value) || 100;
    const spacing = Number(el("impSpacing").value) || 5;
    const sol = solveJlcImpedanceWidth(stackupId, targetZ0, targetZdiff, spacing);
    const rows = sol.recommendations.map(
      (r) => `
      <tr>
        <td><strong>${r.layerName}</strong><br/><span style="color:#94a3b8;font-size:10px">${r.structure} \xB7 \u53C2\u8003 ${r.referenceLayers}</span></td>
        <td class="num"><strong>${r.singleEnded.widthMil} mil</strong><br/><span style="color:#94a3b8;font-size:10px">${r.singleEnded.widthMm} mm (${r.singleEnded.actualZ0Ohm}\u03A9)</span></td>
        <td class="num"><strong>${r.differential.widthMil} / ${r.differential.spacingMil} mil</strong><br/><span style="color:#94a3b8;font-size:10px">${r.differential.widthMm}/${r.differential.spacingMm} mm (${r.differential.actualZdiffOhm}\u03A9)</span></td>
        <td class="num">${r.singleEnded.delayPsPerMil.toFixed(4)}<br/><span style="color:#94a3b8;font-size:10px">ps/mil</span></td>
      </tr>`
    ).join("");
    el("impResultBox").innerHTML = `
    <div class="plan-box" style="margin-bottom:8px;">
      <div><strong>${sol.stackup.name}</strong></div>
      <div style="color:#94a3b8;font-size:11px;margin-top:2px;">\u6700\u5C0F\u7EBF\u5BBD/\u8DDD ${sol.stackup.minTraceSpaceMil} mil \xB7 \u6700\u5C0F\u8FC7\u5B54 ${sol.stackup.minViaHolePadMm}</div>
      <div style="color:#cbd5e1;font-size:11px;margin-top:3px;">${sol.stackup.note}</div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>\u4FE1\u53F7\u5C42</th><th class="num">\u5355\u7AEF ${targetZ0}\u03A9 \u7EBF\u5BBD</th><th class="num">\u5DEE\u5206 ${targetZdiff}\u03A9 (W/S)</th><th class="num">\u4F20\u64AD\u5EF6\u65F6</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }
  function wireTabs() {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.tab;
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `pane-${target}`));
      };
    });
  }
  window.addEventListener("DOMContentLoaded", () => {
    wireTabs();
    loadSavedRulesFromStorage();
    renderImpedanceCalc();
    el("btnSaveRules").onclick = () => {
      const ov = readCustomRuleInputs();
      state.profileOverrides = ov;
      try {
        if (ov) localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(ov));
        else localStorage.removeItem(RULES_STORAGE_KEY);
      } catch {
      }
      el("rulesBadge").textContent = ov ? "\u2713 \u5DF2\u4FDD\u5B58\u81EA\u5B9A\u4E49\u89C4\u8303\u5E76\u540C\u6B65\u5230\u672C\u5730\u8BB0\u5FC6\u3002" : "\u5DF2\u5207\u6362\u56DE\u534F\u8BAE\u9ED8\u8BA4\u89C4\u8303\u3002";
      el("rulesBadge").style.color = "#4ade80";
      setStatus("\u2713 \u5DF2\u66F4\u65B0\u81EA\u5B9A\u4E49\u7EA6\u675F\u53C2\u6570\uFF0C\u6B63\u5728\u91CD\u65B0\u626B\u63CF...", "ok");
      if (state.beforeSnapshot) void handleScan();
    };
    el("btnResetRules").onclick = () => {
      state.profileOverrides = void 0;
      for (const id of ["ruleByteSkew", "ruleDiffSkew", "ruleCaSkew", "ruleClearance", "rulePitchMult", "ruleMaxAmp"]) {
        el(id).value = "";
      }
      try {
        localStorage.removeItem(RULES_STORAGE_KEY);
      } catch {
      }
      el("rulesBadge").textContent = "\u5DF2\u6062\u590D JEDEC \u534F\u8BAE\u9ED8\u8BA4\u7EA6\u675F\u3002";
      el("rulesBadge").style.color = "#94a3b8";
      setStatus("\u5DF2\u6062\u590D\u534F\u8BAE\u9ED8\u8BA4\u7EA6\u675F\u3002", "info");
      if (state.beforeSnapshot) void handleScan();
    };
    el("btnExportRules").onclick = () => {
      const ov = readCustomRuleInputs() ?? {};
      const blob = new Blob([JSON.stringify(ov, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ddr-custom-rules.json";
      a.click();
      URL.revokeObjectURL(url);
      setStatus("\u2713 \u5DF2\u5BFC\u51FA\u81EA\u5B9A\u4E49\u89C4\u5219\u6587\u4EF6 ddr-custom-rules.json\uFF08\u53EF\u76F4\u63A5\u4F20\u7ED9 CLI --rules\uFF09", "ok");
    };
    el("btnScan").onclick = () => void handleScan();
    el("btnApply").onclick = () => {
      replanForSelection();
      void handleApply();
    };
    el("btnUndo").onclick = () => void handleUndo();
    el("btnExport").onclick = () => handleExportHtml();
    el("btnCalibrateDrc").onclick = () => void handleCalibrateDrc();
    el("btnExportEcoCsv").onclick = () => handleExportEcoCsv();
    el("btnCopyEcoMd").onclick = () => void handleCopyEcoMd();
    el("btnSelAll").onclick = () => {
      const rep = state.afterAudit ?? state.beforeAudit;
      if (!rep) return;
      state.selectedNets = new Set(rep.netAnalyses.map((n) => n.classification.net));
      replanForSelection();
    };
    el("btnSelNone").onclick = () => {
      state.selectedNets.clear();
      replanForSelection();
    };
    el("btnSelFail").onclick = () => {
      const rep = state.afterAudit ?? state.beforeAudit;
      if (!rep) return;
      const fails = /* @__PURE__ */ new Set();
      for (const dp of rep.diffPairAudits) {
        if (dp.status !== "pass") {
          fails.add(dp.positiveNet);
          fails.add(dp.negativeNet);
        }
      }
      for (const lane of rep.byteLaneAudits) {
        for (const m of lane.memberNets) if (m.status !== "pass") fails.add(m.net);
      }
      if (rep.addrCmdAudit) {
        for (const m of rep.addrCmdAudit.members) if (m.status !== "pass") fails.add(m.net);
      }
      state.selectedNets = fails;
      replanForSelection();
      setStatus(`\u5DF2\u81EA\u52A8\u52FE\u9009 ${fails.size} \u6761\u8D85\u9650/\u9884\u8B66\u7F51\u7EDC\u3002`, "info");
    };
    el("btnReplanSel").onclick = () => {
      replanForSelection();
      setStatus(`\u5DF2\u6309\u5F53\u524D\u52FE\u9009\u7684 ${state.selectedNets.size} \u6761\u7F51\u7EDC\u5237\u65B0\u86C7\u5F62\u7ED5\u7EBF\u9884\u89C8\u3002`, "ok");
    };
    el("chkMaster").onchange = (ev) => {
      const checked = ev.target.checked;
      const rep = state.afterAudit ?? state.beforeAudit;
      if (!rep) return;
      state.selectedNets = checked ? new Set(rep.netAnalyses.map((n) => n.classification.net)) : /* @__PURE__ */ new Set();
      replanForSelection();
    };
    el("pkgFileInput").onchange = async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      el("pkgTextInput").value = await file.text();
    };
    el("btnApplyPkg").onclick = () => {
      const text = el("pkgTextInput").value;
      const defaultDes = el("pkgDefaultDes").value.trim() || void 0;
      try {
        const res = parsePackageDelayTable(text, { defaultDesignator: defaultDes });
        state.packageDelaysPs = res.delaysPs;
        el("pkgBadge").textContent = `\u5DF2\u52A0\u8F7D ${res.entriesCount} \u6761\u5F15\u811A\u5EF6\u65F6 (${res.detectedFormat})`;
        el("pkgBadge").style.color = "#4ade80";
        setStatus(`\u2713 \u5DF2\u89E3\u6790 ${res.entriesCount} \u6761\u5C01\u88C5 Pin Delay (${res.detectedFormat})\uFF0C\u6B63\u5728\u91CD\u7B97\u98DE\u884C\u65F6\u95F4...`, "ok");
        if (state.beforeSnapshot) void handleScan();
      } catch (e) {
        setStatus(`\u5C01\u88C5\u5EF6\u65F6\u89E3\u6790\u5931\u8D25: ${String(e)}`, "err");
      }
    };
    el("btnClearPkg").onclick = () => {
      state.packageDelaysPs = {};
      el("pkgTextInput").value = "";
      el("pkgBadge").textContent = "\u5F53\u524D\u672A\u52A0\u8F7D\u5C01\u88C5\u5EF6\u65F6";
      el("pkgBadge").style.color = "#94a3b8";
      setStatus("\u5DF2\u6E05\u7A7A\u5C01\u88C5\u5EF6\u65F6\u8986\u5199\u3002", "info");
      if (state.beforeSnapshot) void handleScan();
    };
    el("btnCalcImp").onclick = () => renderImpedanceCalc();
    el("impStackupSelect").onchange = () => renderImpedanceCalc();
    el("btnImpPreset50").onclick = () => {
      el("impTargetZ0").value = "50";
      el("impTargetZdiff").value = "100";
      renderImpedanceCalc();
    };
    el("btnImpPreset40").onclick = () => {
      el("impTargetZ0").value = "40";
      el("impTargetZdiff").value = "80";
      renderImpedanceCalc();
    };
  });
})();
