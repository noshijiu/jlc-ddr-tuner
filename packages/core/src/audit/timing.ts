import { parallelOverlapMetrics } from '../geometry/geom.js';
import { calcDifferentialImpedance } from '../physics/stackup.js';
import type {
  AddrCmdAudit,
  ByteLaneAudit,
  DdrRuleProfile,
  DifferentialPairAudit,
  FlyByWriteLevelingAudit,
  LayerPhysicsModel,
  NetTopologyAnalysis,
  PcbSnapshot,
  PcbTrackSegment,
} from '../types.js';

function statusFromMargin(marginPs: number, limitPs: number): 'pass' | 'warn' | 'fail' {
  if (marginPs < 0) return 'fail';
  if (marginPs < limitPs * 0.2) return 'warn';
  return 'pass';
}

function estimatePairSpacingMil(
  posTracks: PcbTrackSegment[],
  negTracks: PcbTrackSegment[],
): number | undefined {
  let weightedSpacing = 0;
  let totalOverlap = 0;
  for (const a of posTracks) {
    for (const b of negTracks) {
      if (a.layer !== b.layer) continue;
      const m = parallelOverlapMetrics(a.start, a.end, b.start, b.end, 15);
      if (m.isParallel && m.parallelLengthMil > 10 && m.centerSpacingMil < 120) {
        const edgeSpace = Math.max(1, m.centerSpacingMil - (a.width + b.width) / 2);
        weightedSpacing += edgeSpace * m.parallelLengthMil;
        totalOverlap += m.parallelLengthMil;
      }
    }
  }
  return totalOverlap > 0 ? weightedSpacing / totalOverlap : undefined;
}

export function auditDdrTiming(
  snapshot: PcbSnapshot,
  netAnalyses: NetTopologyAnalysis[],
  layerPhysics: Map<number, LayerPhysicsModel>,
  profile: DdrRuleProfile,
): {
  diffPairAudits: DifferentialPairAudit[];
  byteLaneAudits: ByteLaneAudit[];
  addrCmdAudit?: AddrCmdAudit;
  flyByAudits: FlyByWriteLevelingAudit[];
} {
  const analysisByNet = new Map<string, NetTopologyAnalysis>();
  for (const na of netAnalyses) analysisByNet.set(na.classification.net, na);

  const tracksByNet = new Map<string, PcbTrackSegment[]>();
  for (const t of snapshot.tracks) {
    if (!analysisByNet.has(t.net)) continue;
    const arr = tracksByNet.get(t.net) ?? [];
    arr.push(t);
    tracksByNet.set(t.net, arr);
  }

  // 1. Differential Pair Audits (CLK, DQS)
  const diffPairAudits: DifferentialPairAudit[] = [];
  const visitedPairs = new Set<string>();

  for (const na of netAnalyses) {
    const cls = na.classification;
    if ((cls.groupKind !== 'CLK' && cls.groupKind !== 'DQS') || !cls.diffPairName) continue;
    if (visitedPairs.has(cls.diffPairName)) continue;

    const partner = cls.diffPartnerNet ? analysisByNet.get(cls.diffPartnerNet) : undefined;
    if (!partner) continue;
    visitedPairs.add(cls.diffPairName);

    const pos = cls.diffPolarity === 'P' ? na : partner;
    const neg = cls.diffPolarity === 'P' ? partner : na;
    const skewPs = Number(Math.abs(pos.flightTimePs - neg.flightTimePs).toFixed(2));
    const marginPs = Number((profile.maxDiffIntraPairSkewPs - skewPs).toFixed(2));

    // Estimate Zdiff from actual edge-to-edge parallel spacing
    const spacingMil = estimatePairSpacingMil(
      tracksByNet.get(pos.classification.net) ?? [],
      tracksByNet.get(neg.classification.net) ?? [],
    );
    let estimatedZdiffOhm: number | undefined;
    const model = layerPhysics.get(pos.dominantLayer);
    if (spacingMil !== undefined && model) {
      const totalPlaneSpacing =
        model.structure === 'stripline'
          ? model.dielectricHeightMil + (model.dielectricHeightUpperMil ?? model.dielectricHeightMil) + model.copperThicknessMil
          : undefined;
      estimatedZdiffOhm = calcDifferentialImpedance(
        pos.estimatedZ0Ohm,
        spacingMil,
        model.structure,
        model.dielectricHeightMil,
        totalPlaneSpacing,
      );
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
      status: statusFromMargin(marginPs, profile.maxDiffIntraPairSkewPs),
    });
  }

  diffPairAudits.sort((a, b) => a.pairName.localeCompare(b.pairName));

  // 2. Byte Lane Intra-Byte Audits (DQ + DM vs DQS)
  const lanes = new Map<number, NetTopologyAnalysis[]>();
  for (const na of netAnalyses) {
    const lane = na.classification.byteLane;
    if (lane === undefined) continue;
    const arr = lanes.get(lane) ?? [];
    arr.push(na);
    lanes.set(lane, arr);
  }

  const byteLaneAudits: ByteLaneAudit[] = [];
  for (const [lane, members] of [...lanes.entries()].sort((a, b) => a[0] - b[0])) {
    const dqsP = members.find((m) => m.classification.groupKind === 'DQS' && m.classification.diffPolarity === 'P');
    const dqsN = members.find((m) => m.classification.groupKind === 'DQS' && m.classification.diffPolarity === 'N');
    const dqsAny = dqsP ?? dqsN;

    // Reference delay = average of DQS_P and DQS_N (or median of DQ if DQS absent)
    let dqsRefDelayPs = 0;
    if (dqsP && dqsN) {
      dqsRefDelayPs = Number(((dqsP.flightTimePs + dqsN.flightTimePs) / 2).toFixed(2));
    } else if (dqsAny) {
      dqsRefDelayPs = dqsAny.flightTimePs;
    } else {
      const delays = members.map((m) => m.flightTimePs).sort((a, b) => a - b);
      dqsRefDelayPs = delays[Math.floor(delays.length / 2)] ?? 0;
    }

    const dataMembers = members
      .filter((m) => m.classification.groupKind === 'DQ' || m.classification.groupKind === 'DM')
      .sort((a, b) => (a.classification.bitIndex ?? 99) - (b.classification.bitIndex ?? 99));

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
        status: statusFromMargin(margin, profile.maxIntraByteSkewPs),
      };
    });

    const maxAbsSkewPs =
      auditedMembers.length > 0
        ? Number(Math.max(...auditedMembers.map((m) => Math.abs(m.deltaToDqsPs))).toFixed(2))
        : 0;
    const worstMarginPs =
      auditedMembers.length > 0
        ? Number(Math.min(...auditedMembers.map((m) => m.marginPs)).toFixed(2))
        : profile.maxIntraByteSkewPs;

    byteLaneAudits.push({
      byteLane: lane,
      dqsPositiveNet: dqsP?.classification.net,
      dqsNegativeNet: dqsN?.classification.net,
      dqsRefDelayPs,
      memberNets: auditedMembers,
      maxAbsSkewPs,
      maxAllowedSkewPs: profile.maxIntraByteSkewPs,
      worstMarginPs,
      status: statusFromMargin(worstMarginPs, profile.maxIntraByteSkewPs),
    });
  }

  // 3. ADDR / CMD / CTRL vs CLK Audit
  // Exclude asynchronous DDR3/DDR4 RESET# (per JEDEC JESD79-3F/4, RESET_n is async CMOS with no CLK skew spec)
  const isAsyncResetNet = (netName: string): boolean => {
    const leaf = netName.includes('/') ? netName.slice(netName.lastIndexOf('/') + 1) : netName;
    const norm = leaf.replace(/~\{([^}]+)\}/g, '$1_N');
    return /(?:^|[_-])(?:N_?)?(?:RST|RESET)(?:_?[NB]|#)?$/i.test(norm);
  };
  const clkPairs = diffPairAudits.filter((d) => d.kind === 'CLK');
  const clkNets = netAnalyses.filter((n) => n.classification.groupKind === 'CLK');
  const addrCmdMembers = netAnalyses.filter(
    (n) =>
      (n.classification.groupKind === 'ADDR' ||
        n.classification.groupKind === 'CMD' ||
        n.classification.groupKind === 'CTRL') &&
      !isAsyncResetNet(n.classification.net),
  );

  let addrCmdAudit: AddrCmdAudit | undefined;
  if (addrCmdMembers.length > 0 && clkNets.length > 0) {
    const clkRefDelayPs =
      clkPairs.length > 0
        ? Number(((clkPairs[0].positiveDelayPs + clkPairs[0].negativeDelayPs) / 2).toFixed(2))
        : clkNets[0].flightTimePs;
    const clkRefNet = clkPairs.length > 0 ? clkPairs[0].pairName : clkNets[0].classification.net;

    // Channel-aware CLK reference lookup for dual-channel LPDDR4/LPDDR4X/DDR5 boards
    const clkDelayByChannel = new Map<string, number>();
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
      const refDelay = (ch ? clkDelayByChannel.get(ch) : undefined) ?? clkRefDelayPs;
      const delta = Number((m.flightTimePs - refDelay).toFixed(2));
      const margin = Number((profile.maxAddrCmdToClkSkewPs - Math.abs(delta)).toFixed(2));
      return {
        net: m.classification.net,
        kind: m.classification.groupKind,
        flightTimePs: m.flightTimePs,
        deltaToClkPs: delta,
        lengthMil: m.totalRoutedLengthMil,
        marginPs: margin,
        status: statusFromMargin(margin, profile.maxAddrCmdToClkSkewPs),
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
      status: statusFromMargin(worstMarginPs, profile.maxAddrCmdToClkSkewPs),
    };
  }

  // 4. Fly-by Write-Leveling Check (Channel-Aware): verify t_CLK(DRAM_i) - t_DQS(DRAM_i) within JEDEC window
  const flyByAudits: FlyByWriteLevelingAudit[] = [];
  const primaryClk = clkNets.find((n) => n.classification.diffPolarity === 'P') ?? clkNets[0];
  if (primaryClk && primaryClk.pinPairRoutes.length > 0) {
    const clkByDram = new Map<string, number>();
    for (const r of primaryClk.pinPairRoutes) {
      clkByDram.set(r.toDesignator, r.totalDelayPs);
    }
    const clkByChannelDram = new Map<string, Map<string, number>>();
    for (const cn of clkNets) {
      const ch = cn.classification.channel;
      if (!ch || cn.pinPairRoutes.length === 0) continue;
      if (cn.classification.diffPolarity !== 'P' && clkByChannelDram.has(ch)) continue;
      const m = new Map<string, number>();
      for (const r of cn.pinPairRoutes) m.set(r.toDesignator, r.totalDelayPs);
      clkByChannelDram.set(ch, m);
    }

    for (const laneAudit of byteLaneAudits) {
      const dqsNet = laneAudit.dqsPositiveNet ?? laneAudit.dqsNegativeNet;
      if (!dqsNet) continue;
      const dqsAnalysis = analysisByNet.get(dqsNet);
      if (!dqsAnalysis || dqsAnalysis.dramDesignators.length === 0) continue;
      const laneCh = dqsAnalysis.classification.channel;

      for (const dram of dqsAnalysis.dramDesignators) {
        const clkDelay = (laneCh ? clkByChannelDram.get(laneCh)?.get(dram) : undefined) ?? clkByDram.get(dram);
        if (clkDelay === undefined) continue;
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
          status: statusFromMargin(margin, span * 0.25),
        });
      }
    }
  }

  return {
    diffPairAudits,
    byteLaneAudits,
    addrCmdAudit,
    flyByAudits,
  };
}
