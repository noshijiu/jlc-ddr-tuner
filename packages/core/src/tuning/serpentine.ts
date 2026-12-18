import { dist2D } from '../geometry/geom.js';
import type {
  DdrRuleProfile,
  LayerPhysicsModel,
  PcbTrackSegment,
  Point2D,
  SerpentineReplacement,
} from '../types.js';
import type { LayerObstacleMap } from './obstacles.js';

type MeanderMode = 'symmetric' | 'positive' | 'negative';

export interface SerpentineCandidateOptions {
  targetAddedLengthMil: number;
  profile: DdrRuleProfile;
  layerModel?: LayerPhysicsModel;
  /** Additional collinear sub-segment IDs fused into `track` that should be ignored during collision check */
  ignoredTrackIds?: Set<string>;
  /** When true, prefer localized compact one-sided phase-matching bumps near mismatch ends to keep differential pairs tightly coupled */
  isDiffPhaseMatch?: boolean;
}

/**
 * Build a chamfered 45-degree trombone serpentine along a straight track segment A -> B.
 *
 * Geometry for one bump of height `amplitude` (measured from centerline), half-cycle pitch `halfPitch`,
 * and mitered 45-degree corner chamfer `c`:
 *
 * Baseline:    (u0, 0) --45°--> (u0+c, s*A) ---- (u1-c, s*A) --45°--> (u1, 0)
 * where `s in {+1, -1}` is the bump direction and `halfPitch = u1 - u0`.
 *
 * Exact extra length added per single bump vs straight run of `halfPitch`:
 *   - 2 vertical legs of length (A - c) each = 2*(A - c)
 *   - 4 diagonal 45° chamfers of length c*sqrt(2) each, replacing 4*c of horizontal+vertical projections:
 *     Exact bump path length:
 *       entry chamfer: c*sqrt(2)  (dx=c, dy=c)
 *       rise leg:      A - 2*c    (if A >= 2c; handled cleanly via clamped c = min(c, A*0.42, halfPitch*0.24))
 *       top-left 45°:  c*sqrt(2)  (dx=c, dy=c)
 *       flat top:      halfPitch - 4*c
 *       top-right 45°: c*sqrt(2)
 *       fall leg:      A - 2*c
 *       exit chamfer:  c*sqrt(2)
 *     Total bump path = halfPitch + 2*A - 4*c*(2 - sqrt(2))
 *     Extra length per bump = 2*A - 4*c*(2 - sqrt(2))!
 */
export function generateChamferedSerpentinePoints(
  start: Point2D,
  end: Point2D,
  meanderCount: number,
  amplitude: number,
  halfPitch: number,
  chamferRatio: number,
  mode: MeanderMode,
  leadInMargin: number,
  offsetFraction = 0.5,
): { points: Point2D[]; totalLengthMil: number; addedLengthMil: number } {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const segLen = Math.hypot(dx, dy);
  const ux = dx / segLen;
  const uy = dy / segLen;
  // Unit normal perpendicular to segment
  const nx = -uy;
  const ny = ux;

  const toWorld = (u: number, v: number): Point2D => ({
    x: Number((start.x + ux * u + nx * v).toFixed(3)),
    y: Number((start.y + uy * u + ny * v).toFixed(3)),
  });

  const c = Math.min(amplitude * chamferRatio, halfPitch * 0.22, amplitude * 0.42);
  const spanUsed = meanderCount * halfPitch;
  const slack = Math.max(0, segLen - 2 * leadInMargin - spanUsed);
  const clampedOffset = Math.max(0, Math.min(1, offsetFraction));
  const startU = leadInMargin + slack * clampedOffset;

  const pts: Point2D[] = [toWorld(0, 0)];
  if (startU > 0.5) {
    pts.push(toWorld(startU, 0));
  }

  for (let k = 0; k < meanderCount; k++) {
    const u0 = startU + k * halfPitch;
    const u1 = u0 + halfPitch;
    const dir =
      mode === 'positive' ? 1 : mode === 'negative' ? -1 : k % 2 === 0 ? 1 : -1;

    // Entry chamfer (u0, 0) -> (u0 + c, dir * c)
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

  // Deduplicate near-identical consecutive points AND merge consecutive collinear points
  // (Prevents JLCEDA Pro's collinear line-merge pass from dropping segments across save/reload!)
  const deduped: Point2D[] = [];
  for (const p of pts) {
    if (deduped.length === 0 || dist2D(deduped[deduped.length - 1], p) > 0.25) {
      deduped.push(p);
    }
  }

  const cleaned: Point2D[] = [];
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
        // Same direction collinear -> drop intermediate vertex `b`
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
    addedLengthMil: Math.max(0, totalLengthMil - segLen),
  };
}

/**
 * Given a straight PCB track segment and a desired extra length (mil), search over meander modes
 * (symmetric, +side, -side), bump counts, and amplitudes to find the highest-accuracy,
 * 100% obstacle-free chamfered serpentine replacement.
 */
export function solveSerpentineForTrack(
  track: PcbTrackSegment,
  obstacleMap: LayerObstacleMap,
  options: SerpentineCandidateOptions,
): SerpentineReplacement | null {
  if (track.isArc || track.locked) return null;

  const segLen = dist2D(track.start, track.end);
  const { tuning } = options.profile;
  const lineW = Math.max(track.width, 3);
  const delayPerMil = options.layerModel?.propagationDelayPsPerMil ?? 0.165;

  if (options.targetAddedLengthMil < 3) {
    return null;
  }

  // Two-tier search: first enforce full preferred low-crosstalk clearance;
  // on dense BGA boards where full clearance is completely blocked, gracefully fall back to DRC-safe tight spacing.
  const tightClearance = Math.max(4.5, Math.min(tuning.minClearanceMil, lineW * 0.9));
  const clearanceTiers: Array<{
    clearanceMil: number;
    pitchMult: number;
    minAmpMil: number;
    leadRatio: number;
  }> = [
    {
      clearanceMil: tuning.minClearanceMil,
      pitchMult: tuning.meanderPitchMultiplier,
      minAmpMil: tuning.minAmplitudeMil,
      leadRatio: 0.15,
    },
  ];
  if (tightClearance < tuning.minClearanceMil - 0.4) {
    clearanceTiers.push({
      clearanceMil: tightClearance,
      pitchMult: Math.max(2.3, tuning.meanderPitchMultiplier * 0.8),
      minAmpMil: Math.min(tuning.minAmplitudeMil, Math.max(6, lineW * 1.35)),
      leadRatio: 0.10,
    });
  }

  const isDiffPhase = Boolean(options.isDiffPhaseMatch);
  const modes: MeanderMode[] = isDiffPhase
    ? ['positive', 'negative', 'symmetric']
    : ['symmetric', 'positive', 'negative'];
  let best: {
    mode: MeanderMode;
    meanderCount: number;
    amplitude: number;
    halfPitch: number;
    points: Point2D[];
    totalLengthMil: number;
    addedLengthMil: number;
    score: number;
  } | null = null;

  for (const tier of clearanceTiers) {
    const pitchMult = isDiffPhase ? Math.max(2.4, tier.pitchMult * 0.85) : tier.pitchMult;
    const minHalfPitch = Math.max(lineW * pitchMult, lineW + tier.clearanceMil * 2.1);
    const leadMargin = Math.min(tuning.preferredEndMarginMil, segLen * tier.leadRatio);
    const usableLen = segLen - 2 * leadMargin;

    if (usableLen < minHalfPitch * 1.02) continue;

    const maxBumps = Math.min(28, Math.floor(usableLen / minHalfPitch));
    if (maxBumps < 1) continue;

    for (const mode of modes) {
      // Try bump counts from smallest feasible up to maxBumps
      for (let n = 1; n <= maxBumps; n++) {
        // Test both relaxed pitch and compact pitch so small meanders can squeeze between vias/obstacles
        const widePitch = Math.min(minHalfPitch * 1.6, usableLen / n);
        const pitchCandidates =
          widePitch > minHalfPitch * 1.15
            ? isDiffPhase
              ? [minHalfPitch, widePitch]
              : [widePitch, minHalfPitch]
            : [widePitch];

        for (const halfPitch of pitchCandidates) {
          if (halfPitch < minHalfPitch * 0.99) continue;

          // Compute longitudinal sliding-window offsets when there is slack along the straight segment
          const slack = Math.max(0, usableLen - n * halfPitch);
          const offsetCandidates = isDiffPhase
            ? slack > 18
              ? [0.06, 0.94, 0.16, 0.84, 0.5]
              : slack > 6
                ? [0.05, 0.95, 0.5]
                : [0.5]
            : slack > 18
              ? [0.5, 0.08, 0.92, 0.28, 0.72]
              : slack > 6
                ? [0.5, 0.05, 0.95]
                : [0.5];

          // Analytical initial guess for amplitude A:
          // added ≈ n * (2*A - 4*c*(2 - sqrt(2))) with c ≈ chamferRatio*A => added ≈ n * A * (2 - 4*r*(2 - sqrt(2)))
          const kFactor = 2 - 4 * tuning.chamferRatio * (2 - Math.SQRT2);
          const exactAmp = options.targetAddedLengthMil / (n * Math.max(0.8, kFactor));
          const phaseMaxAmp = isDiffPhase
            ? Math.min(tuning.maxAmplitudeMil, Math.max(30, lineW * 4.8))
            : tuning.maxAmplitudeMil;

          // Test exact amplitude (if within bounds) and clamped amplitudes down to tier.minAmpMil
          const ampCandidates: number[] = [];
          if (exactAmp >= tier.minAmpMil && exactAmp <= phaseMaxAmp) {
            ampCandidates.push(exactAmp);
          } else if (exactAmp > phaseMaxAmp && exactAmp <= tuning.maxAmplitudeMil) {
            ampCandidates.push(phaseMaxAmp, exactAmp);
          }
          if (exactAmp > tuning.maxAmplitudeMil) {
            ampCandidates.push(tuning.maxAmplitudeMil);
          }
          // Fallback smaller amplitudes in case obstacles constrain full height
          for (const scale of [0.85, 0.7, 0.55, 0.4, 0.25]) {
            const a = Math.min(exactAmp, tuning.maxAmplitudeMil) * scale;
            if (a >= tier.minAmpMil) ampCandidates.push(a);
          }
          if (ampCandidates.length === 0 && exactAmp >= tier.minAmpMil * 0.75) {
            ampCandidates.push(tier.minAmpMil);
          }

          for (const rawAmp of ampCandidates) {
            for (const offsetFrac of offsetCandidates) {
              // Refine amplitude with 3 Newton/secant iterations so geometric addedLength matches target within <0.2 mil
              let amp = rawAmp;
              let gen = generateChamferedSerpentinePoints(
                track.start,
                track.end,
                n,
                amp,
                halfPitch,
                tuning.chamferRatio,
                mode,
                leadMargin,
                offsetFrac,
              );

              if (rawAmp === exactAmp && gen.addedLengthMil > 0.1) {
                for (let it = 0; it < 3; it++) {
                  const err = options.targetAddedLengthMil - gen.addedLengthMil;
                  if (Math.abs(err) < 0.25) break;
                  amp = Math.max(
                    tier.minAmpMil,
                    Math.min(tuning.maxAmplitudeMil, amp + err / (n * Math.max(0.8, kFactor))),
                  );
                  gen = generateChamferedSerpentinePoints(
                    track.start,
                    track.end,
                    n,
                    amp,
                    halfPitch,
                    tuning.chamferRatio,
                    mode,
                    leadMargin,
                    offsetFrac,
                  );
                }
              }

              if (gen.addedLengthMil < 2) continue;
              // Never overshoot target by more than 4 mil
              if (gen.addedLengthMil > options.targetAddedLengthMil + 4) continue;

              const segments: Array<{ start: Point2D; end: Point2D }> = [];
              for (let i = 0; i < gen.points.length - 1; i++) {
                segments.push({ start: gen.points[i], end: gen.points[i + 1] });
              }

              const clear = obstacleMap.isPolylineClear(
                track.net,
                track.layer,
                segments,
                lineW,
                tier.clearanceMil,
                options.ignoredTrackIds ?? track.id,
                { start: track.start, end: track.end },
              );
              if (!clear) continue;

              // Score prefers:
              // 1. Closest match to targetAddedLengthMil (minimizing remaining deficit)
              // 2. Symmetric mode slight preference for balanced EMI
              // 3. Centered placement slight preference over off-center
              // 4. Moderate aspect ratio (avoid extreme tall thin spikes when fewer wider bumps work)
              const deficit = Math.abs(options.targetAddedLengthMil - gen.addedLengthMil);
              const modeBonus = isDiffPhase
                ? mode === 'symmetric'
                  ? 1.2
                  : 0
                : mode === 'symmetric'
                  ? 0
                  : 1.5;
              const offsetPenalty = isDiffPhase
                ? Math.min(offsetFrac, 1 - offsetFrac) * 0.8
                : Math.abs(offsetFrac - 0.5) * 0.6;
              const couplingSpanPenalty = isDiffPhase ? ((n * halfPitch) / Math.max(segLen, 1)) * 2.5 : 0;
              const aspectPenalty = amp / Math.max(halfPitch, 1) > 2.2 ? 3.0 : 0;
              const compactPenalty = n * 0.08;
              const candidateScore =
                deficit + modeBonus + offsetPenalty + couplingSpanPenalty + aspectPenalty + compactPenalty;

              if (!best || candidateScore < best.score) {
                best = {
                  mode,
                  meanderCount: n,
                  amplitude: amp,
                  halfPitch,
                  points: gen.points,
                  totalLengthMil: gen.totalLengthMil,
                  addedLengthMil: gen.addedLengthMil,
                  score: candidateScore,
                };
              }

              // Found a clear placement for this amplitude; no need to test other offsets for same (n, amp)
              break;
            }
            const preferredModeMet = isDiffPhase ? best?.mode !== 'symmetric' : best?.mode === 'symmetric';
            if (best && Math.abs(options.targetAddedLengthMil - best.addedLengthMil) < 0.8 && preferredModeMet) {
              break;
            }
          }
          const preferredModeMet = isDiffPhase ? best?.mode !== 'symmetric' : best?.mode === 'symmetric';
          if (best && Math.abs(options.targetAddedLengthMil - best.addedLengthMil) < 0.8 && preferredModeMet) {
            break;
          }
        }
        const preferredModeMet = isDiffPhase ? best?.mode !== 'symmetric' : best?.mode === 'symmetric';
        if (best && Math.abs(options.targetAddedLengthMil - best.addedLengthMil) < 0.8 && preferredModeMet) {
          break;
        }
      }
    }

    // If preferred clearance tier succeeded, do not degrade spacing to tight tier
    if (best) break;
  }

  if (!best) return null;

  const newSegments: Array<{ start: Point2D; end: Point2D }> = [];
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
    newSegments,
  };
}
