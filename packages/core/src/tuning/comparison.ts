import type { AuditComparison, DdrAuditReport } from '../types.js';

/**
 * Compute structured before-vs-after closed-loop timing margin & compliance comparison.
 */
export function compareAuditReports(
  before: DdrAuditReport,
  after: DdrAuditReport,
): AuditComparison {
  const afterByNet = new Map(after.netAnalyses.map((n) => [n.classification.net, n]));

  // Collect per-net skew values from byte lanes and addr/cmd
  const buildSkewMap = (rep: DdrAuditReport): Map<string, number> => {
    const m = new Map<string, number>();
    for (const bl of rep.byteLaneAudits) {
      for (const mem of bl.memberNets) m.set(mem.net, mem.deltaToDqsPs);
    }
    if (rep.addrCmdAudit) {
      for (const mem of rep.addrCmdAudit.members) m.set(mem.net, mem.deltaToClkPs);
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
      afterSkewPs: afterSkew.get(net),
    };
  });

  return {
    before,
    after,
    scoreDelta: Number((after.score - before.score).toFixed(1)),
    worstIntraByteSkewDeltaPs: Number(
      (after.summary.worstIntraByteSkewPs - before.summary.worstIntraByteSkewPs).toFixed(2),
    ),
    worstDiffSkewDeltaPs: Number(
      (after.summary.worstDiffSkewPs - before.summary.worstDiffSkewPs).toFixed(2),
    ),
    worstAddrCmdSkewDeltaPs: Number(
      (after.summary.worstAddrCmdSkewPs - before.summary.worstAddrCmdSkewPs).toFixed(2),
    ),
    minTimingMarginDeltaPs: Number(
      (after.summary.minTimingMarginPs - before.summary.minTimingMarginPs).toFixed(2),
    ),
    timingFailDelta: after.summary.timingFailCount - before.summary.timingFailCount,
    drcViolationDelta:
      after.summary.nativeDrcViolationCount - before.summary.nativeDrcViolationCount,
    perNetComparison,
  };
}
