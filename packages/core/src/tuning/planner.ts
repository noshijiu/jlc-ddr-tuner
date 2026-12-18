import { auditDdrPcb, type AuditOptions } from '../audit/auditor.js';
import { dist2D } from '../geometry/geom.js';
import { getDdrRuleProfile } from '../rules/presets.js';
import { extractDdrTopologies } from '../topology/extractor.js';
import type {
  DdrRuleProfile,
  DdrStandard,
  DdrTuningPlan,
  LayerPhysicsModel,
  NetTuningAction,
  PcbSnapshot,
  PcbTrackSegment,
  SerpentineReplacement,
} from '../types.js';
import { LayerObstacleMap } from './obstacles.js';
import { solveSerpentineForTrack } from './serpentine.js';

export interface TuningPlanOptions extends AuditOptions {
  /** Target safety margin buffer (fraction of skew limit, e.g. 0.55 means aim within 45% of limit) */
  safetyMarginFraction?: number;
  /** Optional whitelist of net names to tune (if provided & non-empty, all other nets are left untouched) */
  targetNets?: string[];
}

/**
 * Plan a complete, collision-free closed-loop DDR tuning solution:
 *  Stage 1: Differential intra-pair de-skew (CLK_P/N, DQS_P/N)
 *  Stage 2: Byte-lane alignment (DQ/DM <-> DQS, lifting DQS pair symmetrically if a DQ is longer than DQS)
 *  Stage 3: ADDR/CMD/CTRL <-> CLK alignment
 *  Stage 4: T-Branch arm symmetry balancing
 *  Stage 5: Native JLCEDA Pro Equal-Length Group & Differential Pair rule synchronization
 */
export function planDdrTuning(
  snapshot: PcbSnapshot,
  options: TuningPlanOptions = {},
): DdrTuningPlan {
  const standard: DdrStandard = options.standard ?? 'DDR3-1600';
  const profile = getDdrRuleProfile(standard, options.profileOverrides);
  const audit = auditDdrPcb(snapshot, options);
  const { layerPhysics, netAnalyses } = extractDdrTopologies(snapshot);

  const obstacleMap = new LayerObstacleMap(snapshot);
  const usedTrackIds = new Set<string>();
  const allowedNetSet =
    options.targetNets && options.targetNets.length > 0 ? new Set(options.targetNets) : undefined;
  const analysisByNet = new Map(netAnalyses.map((n) => [n.classification.net, n]));

  // Track live projected delay as we plan actions across stages
  const projectedDelayByNet = new Map<string, number>();
  for (const na of netAnalyses) {
    projectedDelayByNet.set(na.classification.net, na.flightTimePs);
  }

  const actions: NetTuningAction[] = [];

  // Pre-index pads & vias per net so collinear chain fusion never absorbs a junction touching a pad or via
  const junctionsByNet = new Map<string, Array<{ x: number; y: number }>>();
  for (const p of snapshot.pads) {
    if (!p.net) continue;
    const arr = junctionsByNet.get(p.net) ?? [];
    arr.push({ x: p.x, y: p.y });
    junctionsByNet.set(p.net, arr);
  }
  for (const v of snapshot.vias) {
    if (!v.net) continue;
    const arr = junctionsByNet.get(v.net) ?? [];
    arr.push({ x: v.x, y: v.y });
    junctionsByNet.set(v.net, arr);
  }

  interface CandidateChain {
    track: PcbTrackSegment;
    constituentIds: string[];
  }

  const getCandidateTracksForNet = (net: string, allowedIds?: Set<string>): CandidateChain[] => {
    const na = analysisByNet.get(net);
    // Prefer tracks that lie on the actual controller->DRAM flight-time route so tuning directly affects ToF
    const onRouteIds = new Set<string>();
    if (na) {
      for (const r of na.pinPairRoutes) {
        for (const id of r.trackIds) onRouteIds.add(id);
      }
    }

    const eligible = snapshot.tracks.filter((t) => {
      if (t.isArc || t.locked || usedTrackIds.has(t.id)) return false;
      if (allowedIds && !allowedIds.has(t.id)) return false;
      // Support XNET tracks whose physical segment belongs to a bridged series-resistor net
      const belongsToNet = onRouteIds.size > 0 ? onRouteIds.has(t.id) : t.net === net;
      return belongsToNet && dist2D(t.start, t.end) >= 2;
    });

    // Collinear Straight-Chain Fusion:
    // Merge consecutive collinear sub-segments (common in KiCad/Altium imports) into a single
    // virtual straight run as long as the shared interior vertex has degree 2 and no pad/via!
    const isSameDirCollinear = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): boolean => {
      const v1x = bx - ax, v1y = by - ay;
      const v2x = cx - bx, v2y = cy - by;
      const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
      if (l1 < 0.5 || l2 < 0.5) return false;
      const cross = Math.abs(v1x * v2y - v1y * v2x) / (l1 * l2);
      const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
      return cross < 1e-4 && dot > 0.9999;
    };

    const allNetTracksByLayer = new Map<string, PcbTrackSegment[]>();
    for (const t of snapshot.tracks) {
      if (t.isArc) continue;
      const k = `${t.net}::${t.layer}`;
      const arr = allNetTracksByLayer.get(k) ?? [];
      arr.push(t);
      allNetTracksByLayer.set(k, arr);
    }

    const isCleanInteriorJunction = (tNet: string, layer: number, pt: { x: number; y: number }): boolean => {
      const pv = junctionsByNet.get(tNet) ?? [];
      if (pv.some((q) => dist2D(q, pt) < 2.5)) return false;
      const segs = allNetTracksByLayer.get(`${tNet}::${layer}`) ?? [];
      let touching = 0;
      for (const s of segs) {
        if (dist2D(s.start, pt) < 0.8 || dist2D(s.end, pt) < 0.8) touching++;
      }
      return touching === 2;
    };

    const consumed = new Set<string>();
    const chains: CandidateChain[] = [];

    for (const seed of eligible) {
      if (consumed.has(seed.id)) continue;
      consumed.add(seed.id);
      let curStart = { ...seed.start };
      let curEnd = { ...seed.end };
      const ids = [seed.id];

      // Only fuse genuinely fragmented short sub-segments (< 35 mil) across exact collinear vertices (< 0.05 mil)
      // so already-long tracks keep their exact original coordinates with zero lateral drift!
      if (dist2D(curStart, curEnd) < 35) {
        let grew = true;
        while (grew) {
          grew = false;
          for (const cand of eligible) {
            if (consumed.has(cand.id)) continue;
            if (cand.net !== seed.net || cand.layer !== seed.layer) continue;
            if (Math.abs(cand.width - seed.width) > 0.2) continue;
            if (dist2D(cand.start, cand.end) >= 35) continue;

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
            end: curEnd,
          },
          constituentIds: ids,
        });
      }
    }

    return chains.sort((a, b) => dist2D(b.track.start, b.track.end) - dist2D(a.track.start, a.track.end));
  };

  const trackById = new Map(snapshot.tracks.map((t) => [t.id, t]));
  const rollbackReplacement = (rep: SerpentineReplacement) => {
    const allRemoved = [rep.removedTrackId, ...(rep.additionalRemovedTrackIds ?? [])];
    rep.newSegments.forEach((_, idx) => {
      obstacleMap.removeTrackById(rep.layer, `${rep.removedTrackId}_serp_${idx}`);
    });
    for (const rid of allRemoved) {
      usedTrackIds.delete(rid);
      const originalTrack = trackById.get(rid);
      if (originalTrack) {
        obstacleMap.addTrackSegment(
          originalTrack.id,
          originalTrack.net,
          originalTrack.layer,
          originalTrack.start,
          originalTrack.end,
          originalTrack.width,
        );
      }
    }
  };
  const commitReplacement = (rep: SerpentineReplacement) => {
    const allRemoved = [rep.removedTrackId, ...(rep.additionalRemovedTrackIds ?? [])];
    for (const rid of allRemoved) {
      usedTrackIds.add(rid);
      obstacleMap.removeTrackById(rep.layer, rid);
    }
    rep.newSegments.forEach((seg, idx) => {
      obstacleMap.addTrackSegment(
        `${rep.removedTrackId}_serp_${idx}`,
        rep.net,
        rep.layer,
        seg.start,
        seg.end,
        rep.lineWidthMil,
      );
    });
  };

  const tuneSingleNet = (
    net: string,
    targetDelayPs: number,
    reason: NetTuningAction['reason'],
    allowedTrackIds?: Set<string>,
  ): NetTuningAction | null => {
    if (allowedNetSet && !allowedNetSet.has(net)) return null;
    const curDelay = projectedDelayByNet.get(net);
    if (curDelay === undefined) return null;
    const reqDelay = Number((targetDelayPs - curDelay).toFixed(2));
    if (reqDelay <= 0.8) return null;

    const candidates = getCandidateTracksForNet(net, allowedTrackIds);
    const replacements: SerpentineReplacement[] = [];
    let remainingDelayPs = reqDelay;

    for (const { track: tr, constituentIds } of candidates) {
      if (remainingDelayPs <= 0.8) break;
      const model: LayerPhysicsModel | undefined = layerPhysics.get(tr.layer);
      const psPerMil = model?.propagationDelayPsPerMil ?? 0.165;
      const targetLenMil = remainingDelayPs / psPerMil;

      const rep = solveSerpentineForTrack(tr, obstacleMap, {
        targetAddedLengthMil: targetLenMil,
        profile,
        layerModel: model,
        ignoredTrackIds: new Set(constituentIds),
        isDiffPhaseMatch: reason === 'diff-intra-pair',
      });
      if (!rep) continue;
      if (constituentIds.length > 1) {
        rep.additionalRemovedTrackIds = constituentIds.slice(1);
      }

      commitReplacement(rep);
      replacements.push(rep);
      remainingDelayPs = Math.max(0, Number((remainingDelayPs - rep.addedDelayPs).toFixed(2)));
    }

    const achievedDelayPs = Number(
      replacements.reduce((s, r) => s + r.addedDelayPs, 0).toFixed(2),
    );
    const residualErrorPs = Number(Math.max(0, reqDelay - achievedDelayPs).toFixed(2));
    projectedDelayByNet.set(net, Number((curDelay + achievedDelayPs).toFixed(2)));

    const status: NetTuningAction['status'] =
      replacements.length === 0
        ? 'blocked'
        : residualErrorPs <= Math.max(3.0, reqDelay * 0.15)
          ? 'planned'
          : 'partial';

    const action: NetTuningAction = {
      net,
      reason,
      targetDelayPs: Number(targetDelayPs.toFixed(2)),
      currentDelayPs: Number(curDelay.toFixed(2)),
      requiredAddedDelayPs: reqDelay,
      achievedAddedDelayPs: achievedDelayPs,
      residualErrorPs,
      replacements,
      status,
      note:
        status === 'blocked'
          ? `未找到满足 ${profile.tuning.minClearanceMil} mil 安全间距的可用直线段，建议手工腾出绕线通道。`
          : status === 'partial'
            ? `受周围布线空间限制，已安全补偿 ${achievedDelayPs} ps（剩余 ${residualErrorPs} ps）。`
            : undefined,
    };
    actions.push(action);
    return action;
  };

  // --- STAGE 0: T-Branch Arm Balancing FIRST (so arm symmetry locks in before diff/CA matching!) ---
  const tBranchSharedTrunkIds = new Map<string, Set<string>>();
  for (const na of netAnalyses) {
    if (na.topology !== 't-branch' || na.pinPairRoutes.length < 2) continue;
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
        const act = tuneSingleNet(
          na.classification.net,
          curNetDelay + deltaNeeded,
          't-branch-balance',
          shortOnlyTrackIds,
        );
        // After balancing the short arm up to longRoute, average flight time shifts by +achieved/2!
        if (act) {
          const newAvg = Number(
            ((shortRoute.totalDelayPs + act.achievedAddedDelayPs + longRoute.totalDelayPs) / 2).toFixed(2),
          );
          projectedDelayByNet.set(na.classification.net, newAvg);
        }
      }
    }
  }

  // --- STAGE 1: Differential Pair & Reference Clock Unified Target Planning ---
  // Compute whether CLK / DQS pairs also need to be lifted to cover longer ADDR/CMD or DQ nets,
  // so each diff pair polarity is tuned ONCE on its fresh straight track instead of twice!
  const liftedPairTargets = new Map<string, number>();

  if (audit.addrCmdAudit) {
    const clkPairs = audit.diffPairAudits.filter((d) => d.kind === 'CLK');
    for (const clkPair of clkPairs) {
      const ch = analysisByNet.get(clkPair.positiveNet)?.classification.channel;
      const pD = projectedDelayByNet.get(clkPair.positiveNet) ?? clkPair.positiveDelayPs;
      const nD = projectedDelayByNet.get(clkPair.negativeNet) ?? clkPair.negativeDelayPs;
      let baseTarget = Math.max(pD, nD);
      const matchingMembers = audit.addrCmdAudit.members.filter((m) => {
        const mCh = analysisByNet.get(m.net)?.classification.channel;
        return ch ? mCh === ch : !mCh || clkPairs.length === 1;
      });
      if (matchingMembers.length === 0) continue;
      const memberDelays = matchingMembers.map((m) => projectedDelayByNet.get(m.net) ?? m.flightTimePs);
      const maxAddrDelay = Math.max(...memberDelays, baseTarget);
      const minAddrDelay = Math.min(...memberDelays, baseTarget);
      // Only lift CLK upward if a member actually approaches/exceeds +limit, and avoid stranding shorter members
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
    if (!lane.dqsPositiveNet || !lane.dqsNegativeNet) continue;
    const dp = audit.diffPairAudits.find(
      (d) => d.positiveNet === lane.dqsPositiveNet && d.negativeNet === lane.dqsNegativeNet,
    );
    if (!dp) continue;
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
    const isLiftingPair = liftedTarget > pureDeskewTarget + 1.0;

    const actionsStartLen = actions.length;
    const actP =
      liftedTarget - pDly > skewTol
        ? tuneSingleNet(dp.positiveNet, liftedTarget, 'diff-intra-pair', tBranchSharedTrunkIds.get(dp.positiveNet))
        : null;
    const actN =
      liftedTarget - nDly > skewTol
        ? tuneSingleNet(dp.negativeNet, liftedTarget, 'diff-intra-pair', tBranchSharedTrunkIds.get(dp.negativeNet))
        : null;

    // Atomic Differential Pair Invariant:
    // If a symmetric pair lift succeeded on one leg but was blocked on the partner leg (worsening intra-pair skew!),
    // roll back the asymmetric lift and fall back to pure intra-pair de-skew so diff skew NEVER degrades.
    if (isLiftingPair) {
      const newP = projectedDelayByNet.get(dp.positiveNet) ?? pDly;
      const newN = projectedDelayByNet.get(dp.negativeNet) ?? nDly;
      const newSkew = Math.abs(newP - newN);
      const maxAcceptableSkew = Math.max(baselineSkew + 0.5, profile.maxDiffIntraPairSkewPs * 0.65);
      if (newSkew > maxAcceptableSkew) {
        for (const act of [actP, actN]) {
          if (!act) continue;
          for (const rep of act.replacements) {
            rollbackReplacement(rep);
          }
        }
        actions.length = actionsStartLen;
        projectedDelayByNet.set(dp.positiveNet, pDly);
        projectedDelayByNet.set(dp.negativeNet, nDly);

        // Retry pure intra-pair de-skew ONLY (match shorter leg up to longer leg)
        if (pureDeskewTarget - pDly > skewTol) {
          tuneSingleNet(dp.positiveNet, pureDeskewTarget, 'diff-intra-pair', tBranchSharedTrunkIds.get(dp.positiveNet));
        }
        if (pureDeskewTarget - nDly > skewTol) {
          tuneSingleNet(dp.negativeNet, pureDeskewTarget, 'diff-intra-pair', tBranchSharedTrunkIds.get(dp.negativeNet));
        }
      }
    }
  }

  // --- STAGE 2: Byte Lane Alignment (DQ / DM <-> DQS) ---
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
        tuneSingleNet(m.net, laneTargetPs, 'intra-byte-skew');
      }
    }
  }

  // --- STAGE 3: ADDR / CMD / CTRL <-> CLK Alignment (Channel-Aware) ---
  if (audit.addrCmdAudit) {
    const clkPairs = audit.diffPairAudits.filter((d) => d.kind === 'CLK');
    let defaultClkTargetPs = audit.addrCmdAudit.clkFlightTimePs;
    const clkTargetByChannel = new Map<string, number>();

    for (const cp of clkPairs) {
      const pD = projectedDelayByNet.get(cp.positiveNet) ?? cp.positiveDelayPs;
      const nD = projectedDelayByNet.get(cp.negativeNet) ?? cp.negativeDelayPs;
      const avg = (pD + nD) / 2;
      const ch = analysisByNet.get(cp.positiveNet)?.classification.channel;
      if (ch) clkTargetByChannel.set(ch, avg);
      if (cp === clkPairs[0]) defaultClkTargetPs = avg;
    }

    const triggerThreshold = profile.maxAddrCmdToClkSkewPs * 0.55;
    for (const m of audit.addrCmdAudit.members) {
      const ch = analysisByNet.get(m.net)?.classification.channel;
      const clkTargetPs = (ch ? clkTargetByChannel.get(ch) : undefined) ?? defaultClkTargetPs;
      const cur = projectedDelayByNet.get(m.net) ?? m.flightTimePs;
      if (clkTargetPs - cur > triggerThreshold) {
        tuneSingleNet(m.net, clkTargetPs, 'addr-cmd-skew', tBranchSharedTrunkIds.get(m.net));
      }
    }
  }

  // --- STAGE 5: Native JLCEDA Pro Rule Sync Plan ---
  const existingPairSet = new Set(
    (snapshot.existingDiffPairs ?? []).map((p) => `${p.positiveNet}::${p.negativeNet}`),
  );
  const addedLenByNet = new Map<string, number>();
  for (const act of actions) {
    for (const rep of act.replacements) {
      addedLenByNet.set(rep.net, (addedLenByNet.get(rep.net) ?? 0) + rep.addedLengthMil);
    }
  }
  const diffPairsToCreate = audit.diffPairAudits
    .filter((dp) => {
      if (existingPairSet.has(`${dp.positiveNet}::${dp.negativeNet}`)) return false;
      const pNa = analysisByNet.get(dp.positiveNet);
      const nNa = analysisByNet.get(dp.negativeNet);
      if (!pNa || !nNa || pNa.dominantLayer !== nNa.dominantLayer) return false;
      // Only auto-register native EDA diff-pair rule when projected total copper length delta
      // also satisfies JLCEDA Pro's default 10 mil geometric diff-pair length tolerance
      // (avoids false native length DRC on stubbed or mixed-layer ToF-matched pairs).
      const pLen = pNa.totalRoutedLengthMil + (addedLenByNet.get(dp.positiveNet) ?? 0);
      const nLen = nNa.totalRoutedLengthMil + (addedLenByNet.get(dp.negativeNet) ?? 0);
      return Math.abs(pLen - nLen) <= 9.5;
    })
    .map((dp) => ({
      name: dp.pairName,
      positiveNet: dp.positiveNet,
      negativeNet: dp.negativeNet,
    }));

  const existingGroupNames = new Set((snapshot.existingEqualLengthGroups ?? []).map((g) => g.name));
  const equalLengthGroupsToCreate: Array<{ name: string; nets: string[] }> = [];

  for (const bl of audit.byteLaneAudits) {
    const groupName = `DDR_BYTE_LANE_${bl.byteLane}`;
    if (!existingGroupNames.has(groupName)) {
      const nets = [
        ...(bl.dqsPositiveNet ? [bl.dqsPositiveNet] : []),
        ...(bl.dqsNegativeNet ? [bl.dqsNegativeNet] : []),
        ...bl.memberNets.map((m) => m.net),
      ];
      if (nets.length >= 2) {
        equalLengthGroupsToCreate.push({ name: groupName, nets });
      }
    }
  }
  if (audit.addrCmdAudit) {
    const channels = new Set(
      audit.addrCmdAudit.members
        .map((m) => analysisByNet.get(m.net)?.classification.channel)
        .filter((c): c is string => Boolean(c)),
    );
    if (channels.size > 1) {
      for (const ch of [...channels].sort()) {
        const groupName = `DDR_CH${ch}_ADDR_CMD`;
        if (!existingGroupNames.has(groupName)) {
          const clkNets = netAnalyses
            .filter((n) => n.classification.groupKind === 'CLK' && n.classification.channel === ch)
            .map((n) => n.classification.net);
          const caNets = audit.addrCmdAudit.members
            .filter((m) => analysisByNet.get(m.net)?.classification.channel === ch)
            .map((m) => m.net);
          const nets = [...clkNets, ...caNets];
          if (nets.length >= 2) equalLengthGroupsToCreate.push({ name: groupName, nets });
        }
      }
    } else {
      const groupName = 'DDR_ADDR_CMD_CTRL';
      if (!existingGroupNames.has(groupName)) {
        const clkNets = netAnalyses
          .filter((n) => n.classification.groupKind === 'CLK')
          .map((n) => n.classification.net);
        const nets = [...clkNets, ...audit.addrCmdAudit.members.map((m) => m.net)];
        if (nets.length >= 2) {
          equalLengthGroupsToCreate.push({ name: groupName, nets });
        }
      }
    }
  }

  // Non-serpentine manual remediation items (plane splits, VTT, crosstalk, impedance)
  const manualRemediationItems = audit.findings.filter(
    (f) =>
      f.category === 'reference-plane' ||
      f.category === 'termination' ||
      f.category === 'crosstalk' ||
      f.category === 'impedance',
  );

  const totalAddedLengthMil = Number(
    actions
      .flatMap((a) => a.replacements)
      .reduce((s, r) => s + r.addedLengthMil, 0)
      .toFixed(2),
  );
  const totalSegmentsAdded = actions
    .flatMap((a) => a.replacements)
    .reduce((s, r) => s + r.newSegments.length, 0);
  const totalTracksReplaced = actions.reduce((s, a) => s + a.replacements.length, 0);

  return {
    projectName: snapshot.projectName,
    standard,
    createdAt: new Date().toISOString(),
    actions,
    edaRuleSync: {
      diffPairsToCreate,
      equalLengthGroupsToCreate,
    },
    manualRemediationItems,
    summary: {
      totalNetsTargeted: actions.length,
      fullyTunedNets: actions.filter((a) => a.status === 'planned').length,
      partiallyTunedNets: actions.filter((a) => a.status === 'partial').length,
      blockedNets: actions.filter((a) => a.status === 'blocked').length,
      totalAddedLengthMil,
      totalSegmentsAdded,
      totalTracksReplaced,
    },
  };
}

/**
 * Pure functional simulation: apply a DdrTuningPlan to a PcbSnapshot in memory,
 * returning a new PcbSnapshot with replaced serpentine tracks and synchronized rules.
 */
export function applyTuningPlanToSnapshot(
  snapshot: PcbSnapshot,
  plan: DdrTuningPlan,
): PcbSnapshot {
  const removedIds = new Set<string>();
  const addedTracks: PcbTrackSegment[] = [];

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
          width: rep.lineWidthMil,
        });
      });
    }
  }

  return {
    ...snapshot,
    extractedAt: new Date().toISOString(),
    tracks: [...snapshot.tracks.filter((t) => !removedIds.has(t.id)), ...addedTracks],
    existingDiffPairs: [
      ...(snapshot.existingDiffPairs ?? []),
      ...plan.edaRuleSync.diffPairsToCreate,
    ],
    existingEqualLengthGroups: [
      ...(snapshot.existingEqualLengthGroups ?? []),
      ...plan.edaRuleSync.equalLengthGroupsToCreate,
    ],
  };
}
