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
  const analysisByNet = new Map(netAnalyses.map((n) => [n.classification.net, n]));

  // Track live projected delay as we plan actions across stages
  const projectedDelayByNet = new Map<string, number>();
  for (const na of netAnalyses) {
    projectedDelayByNet.set(na.classification.net, na.flightTimePs);
  }

  const actions: NetTuningAction[] = [];

  const getCandidateTracksForNet = (net: string, allowedIds?: Set<string>): PcbTrackSegment[] => {
    const na = analysisByNet.get(net);
    // Prefer tracks that lie on the actual controller->DRAM flight-time route so tuning directly affects ToF
    const onRouteIds = new Set<string>();
    if (na) {
      for (const r of na.pinPairRoutes) {
        for (const id of r.trackIds) onRouteIds.add(id);
      }
    }

    return snapshot.tracks
      .filter((t) => {
        if (t.isArc || t.locked || usedTrackIds.has(t.id)) return false;
        if (allowedIds && !allowedIds.has(t.id)) return false;
        // Support XNET tracks whose physical segment belongs to a bridged series-resistor net
        const belongsToNet = onRouteIds.size > 0 ? onRouteIds.has(t.id) : t.net === net;
        if (!belongsToNet) return false;
        return dist2D(t.start, t.end) >= 35;
      })
      .sort((a, b) => dist2D(b.start, b.end) - dist2D(a.start, a.end));
  };

  const rollbackReplacement = (rep: SerpentineReplacement, originalTrack?: PcbTrackSegment) => {
    usedTrackIds.delete(rep.removedTrackId);
    rep.newSegments.forEach((_, idx) => {
      obstacleMap.removeTrackById(rep.layer, `${rep.removedTrackId}_serp_${idx}`);
    });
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
  };
  const trackById = new Map(snapshot.tracks.map((t) => [t.id, t]));
  const commitReplacement = (rep: SerpentineReplacement) => {
    usedTrackIds.add(rep.removedTrackId);
    obstacleMap.removeTrackById(rep.layer, rep.removedTrackId);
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
    const curDelay = projectedDelayByNet.get(net);
    if (curDelay === undefined) return null;
    const reqDelay = Number((targetDelayPs - curDelay).toFixed(2));
    if (reqDelay <= 0.8) return null;

    const candidates = getCandidateTracksForNet(net, allowedTrackIds);
    const replacements: SerpentineReplacement[] = [];
    let remainingDelayPs = reqDelay;

    for (const tr of candidates) {
      if (remainingDelayPs <= 0.8) break;
      const model: LayerPhysicsModel | undefined = layerPhysics.get(tr.layer);
      const psPerMil = model?.propagationDelayPsPerMil ?? 0.165;
      const targetLenMil = remainingDelayPs / psPerMil;

      const rep = solveSerpentineForTrack(tr, obstacleMap, {
        targetAddedLengthMil: targetLenMil,
        profile,
        layerModel: model,
      });
      if (!rep) continue;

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
    const clkPair = audit.diffPairAudits.find((d) => d.kind === 'CLK');
    if (clkPair) {
      const pD = projectedDelayByNet.get(clkPair.positiveNet) ?? clkPair.positiveDelayPs;
      const nD = projectedDelayByNet.get(clkPair.negativeNet) ?? clkPair.negativeDelayPs;
      let baseTarget = Math.max(pD, nD);
      const memberDelays = audit.addrCmdAudit.members.map((m) => projectedDelayByNet.get(m.net) ?? m.flightTimePs);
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
            rollbackReplacement(rep, trackById.get(rep.removedTrackId));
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

  // --- STAGE 3: ADDR / CMD / CTRL <-> CLK Alignment ---
  if (audit.addrCmdAudit) {
    const clkPair = audit.diffPairAudits.find((d) => d.kind === 'CLK');
    let clkTargetPs = audit.addrCmdAudit.clkFlightTimePs;
    if (clkPair) {
      const pD = projectedDelayByNet.get(clkPair.positiveNet) ?? clkPair.positiveDelayPs;
      const nD = projectedDelayByNet.get(clkPair.negativeNet) ?? clkPair.negativeDelayPs;
      clkTargetPs = (pD + nD) / 2;
    }

    const triggerThreshold = profile.maxAddrCmdToClkSkewPs * 0.55;
    for (const m of audit.addrCmdAudit.members) {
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
