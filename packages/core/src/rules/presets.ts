import type { DdrRuleProfile, DdrStandard } from '../types.js';

/**
 * Industry-standard JEDEC / SoC high-speed DDR3 & DDR4 routing constraint presets.
 * Values follow conservative production-grade rules (TI / NXP / Intel / Micron TN-41-13 & TN-40-40).
 */
export const DDR_RULE_PROFILES: Record<DdrStandard, DdrRuleProfile> = {
  'DDR3-1333': {
    id: 'DDR3-1333',
    name: 'DDR3-1333 (667 MHz CK, 1333 MT/s)',
    dataRateMtps: 1333,
    clockFreqMhz: 666.7,
    bitPeriodPs: 750,
    defaultTopology: 't-branch',
    singleEndedImpedanceOhm: 50,
    diffImpedanceOhm: 100,
    impedanceTolerancePct: 10,
    maxDiffIntraPairSkewPs: 10,
    maxIntraByteSkewPs: 25,
    maxAddrCmdToClkSkewPs: 50,
    flyByClkMinusDqsWindowPs: [-100, 300],
    maxTBranchArmSkewPs: 15,
    maxFlyByTapStubMil: 250,
    crosstalkMinSpacingRatio: 3.0,
    crosstalkMaxParallelRunMil: 500,
    minViaStubResonanceGhz: 4.0,
    requireVttTerminationForFlyBy: true,
    vttResistorRangeOhm: [33, 56],
    maxVttDistanceFromLastDramMil: 600,
    tuning: {
      minClearanceMil: 7.5,
      meanderPitchMultiplier: 3.0,
      maxAmplitudeMil: 120,
      minAmplitudeMil: 18,
      chamferRatio: 0.25,
      preferredEndMarginMil: 25,
    },
  },
  'DDR3-1600': {
    id: 'DDR3-1600',
    name: 'DDR3-1600 (800 MHz CK, 1600 MT/s)',
    dataRateMtps: 1600,
    clockFreqMhz: 800,
    bitPeriodPs: 625,
    defaultTopology: 'fly-by',
    singleEndedImpedanceOhm: 50,
    diffImpedanceOhm: 100,
    impedanceTolerancePct: 10,
    maxDiffIntraPairSkewPs: 8,
    maxIntraByteSkewPs: 20,
    maxAddrCmdToClkSkewPs: 40,
    flyByClkMinusDqsWindowPs: [-80, 260],
    maxTBranchArmSkewPs: 12,
    maxFlyByTapStubMil: 200,
    crosstalkMinSpacingRatio: 3.0,
    crosstalkMaxParallelRunMil: 400,
    minViaStubResonanceGhz: 5.0,
    requireVttTerminationForFlyBy: true,
    vttResistorRangeOhm: [33, 56],
    maxVttDistanceFromLastDramMil: 500,
    tuning: {
      minClearanceMil: 7.5,
      meanderPitchMultiplier: 3.0,
      maxAmplitudeMil: 110,
      minAmplitudeMil: 16,
      chamferRatio: 0.25,
      preferredEndMarginMil: 22,
    },
  },
  'DDR4-2400': {
    id: 'DDR4-2400',
    name: 'DDR4-2400 (1200 MHz CK, 2400 MT/s)',
    dataRateMtps: 2400,
    clockFreqMhz: 1200,
    bitPeriodPs: 416.7,
    defaultTopology: 'fly-by',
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
      minClearanceMil: 7.0,
      meanderPitchMultiplier: 3.2,
      maxAmplitudeMil: 95,
      minAmplitudeMil: 14,
      chamferRatio: 0.28,
      preferredEndMarginMil: 20,
    },
  },
  'DDR4-3200': {
    id: 'DDR4-3200',
    name: 'DDR4-3200 (1600 MHz CK, 3200 MT/s)',
    dataRateMtps: 3200,
    clockFreqMhz: 1600,
    bitPeriodPs: 312.5,
    defaultTopology: 'fly-by',
    singleEndedImpedanceOhm: 40,
    diffImpedanceOhm: 80,
    impedanceTolerancePct: 8,
    maxDiffIntraPairSkewPs: 3.5,
    maxIntraByteSkewPs: 10,
    maxAddrCmdToClkSkewPs: 20,
    flyByClkMinusDqsWindowPs: [-40, 180],
    maxTBranchArmSkewPs: 6,
    maxFlyByTapStubMil: 120,
    crosstalkMinSpacingRatio: 4.0,
    crosstalkMaxParallelRunMil: 250,
    minViaStubResonanceGhz: 10.0,
    requireVttTerminationForFlyBy: true,
    vttResistorRangeOhm: [33, 45],
    maxVttDistanceFromLastDramMil: 350,
    tuning: {
      minClearanceMil: 4.5,
      meanderPitchMultiplier: 3.5,
      maxAmplitudeMil: 85,
      minAmplitudeMil: 12,
      chamferRatio: 0.3,
      preferredEndMarginMil: 18,
    },
  },
};

export function getDdrRuleProfile(
  standard: DdrStandard = 'DDR3-1600',
  overrides?: Partial<DdrRuleProfile>,
): DdrRuleProfile {
  const base = DDR_RULE_PROFILES[standard];
  if (!base) {
    throw new Error(`Unknown DDR standard: ${standard}`);
  }
  if (!overrides) return structuredClone(base);
  return {
    ...structuredClone(base),
    ...overrides,
    tuning: {
      ...base.tuning,
      ...(overrides.tuning ?? {}),
    },
  };
}

export function listDdrRuleProfiles(): DdrRuleProfile[] {
  return Object.values(DDR_RULE_PROFILES).map((p) => structuredClone(p));
}
