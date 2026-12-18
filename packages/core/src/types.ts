/**
 * Canonical data model for @jlc-ddr-tuner/core.
 * All geometric coordinates and lengths use JLCEDA Pro native PCB units: mil (1 mil = 0.0254 mm).
 * All timing quantities use picoseconds (ps).
 */

export const MIL_TO_MM = 0.0254;
export const MM_TO_MIL = 1 / 0.0254;
export const C0_MIL_PER_PS = 11.802852677165355; // 299.792458 mm/ns in mil/ps

export type DdrStandard =
  | 'DDR3-1333'
  | 'DDR3-1600'
  | 'DDR4-2400'
  | 'DDR4-3200'
  | 'LPDDR4-3200'
  | 'LPDDR4X-4266'
  | 'DDR5-4800';

export type DdrTopologyType = 'fly-by' | 't-branch' | 'point-to-point' | 'unknown';

export type DdrSignalGroupKind =
  | 'CLK'
  | 'DQS'
  | 'DQ'
  | 'DM'
  | 'ADDR'
  | 'CMD'
  | 'CTRL'
  | 'VREF'
  | 'OTHER';

export interface Point2D {
  x: number; // mil
  y: number; // mil
}

export interface BBox2D {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface Polygon2D {
  /** Closed outer ring vertices in mil */
  points: Point2D[];
  /** Optional cutout / void holes */
  holes?: Point2D[][];
}

export interface StackupLayer {
  layerId: number; // EPCB_LayerId (1=TOP, 2=BOTTOM, 15=INNER_1, 16=INNER_2, ...)
  layerName: string;
  layerType: 'SIGNAL' | 'PLANE' | 'DIELECTRIC' | 'OTHER' | string;
  kind: 'copper' | 'dielectric' | 'other';
  material: string;
  thicknessMil: number; // mil
  permittivity: number; // Er
  lossTangent: number;
  zIndex: number; // 0 = top, increasing downward
  /** Net assigned if this is a dedicated plane layer or dominant pour net */
  planeNet?: string;
}

export interface PcbStackup {
  layers: StackupLayer[];
  totalThicknessMil: number;
}

export interface PcbTrackSegment {
  id: string;
  net: string;
  layer: number;
  start: Point2D;
  end: Point2D;
  width: number; // mil
  locked?: boolean;
  /** Optional arc metadata if originating from PCB_PrimitiveArc */
  isArc?: boolean;
  arcLengthMil?: number;
}

export interface PcbVia {
  id: string;
  net: string;
  x: number;
  y: number;
  holeDiameter: number; // mil
  diameter: number; // mil
  /** Layers connected by this via; empty/omitted implies through-hole across all copper layers */
  spanLayers?: number[];
  locked?: boolean;
}

export interface PcbPad {
  id: string;
  net: string;
  layer: number; // 1=TOP, 2=BOTTOM, 12=MULTI
  x: number;
  y: number;
  width: number; // mil
  height: number; // mil
  padNumber: string;
  componentId?: string;
  componentDesignator?: string;
  /** Optional IC package pin delay in ps (from IBIS/datasheet or user override) */
  packageDelayPs?: number;
}

export interface PcbComponent {
  id: string;
  designator: string;
  name: string;
  footprint?: string;
  layer: number;
  x: number;
  y: number;
  rotation: number;
  /** Optional parsed value for resistors/capacitors (e.g., "39R", "49.9ohm") */
  value?: string;
  role?: 'controller' | 'dram' | 'termination' | 'other';
}

export interface PcbCopperPour {
  id: string;
  net: string;
  layer: number;
  name?: string;
  polygon: Polygon2D;
  isPlane?: boolean;
}

export interface PcbKeepoutRegion {
  id: string;
  layer: number; // 12 = MULTI
  name?: string;
  ruleTypes: number[];
  polygon: Polygon2D;
}

export interface DrcViolationItem {
  ruleName: string;
  severity: 'error' | 'warning';
  message: string;
  net?: string;
  layer?: number;
  x?: number;
  y?: number;
}

export interface PcbSnapshot {
  projectName: string;
  boardName?: string;
  sourcePath?: string;
  extractedAt: string;
  editorVersion?: string;
  boardOutline?: Polygon2D;
  stackup: PcbStackup;
  tracks: PcbTrackSegment[];
  vias: PcbVia[];
  pads: PcbPad[];
  components: PcbComponent[];
  pours: PcbCopperPour[];
  keepouts: PcbKeepoutRegion[];
  existingDiffPairs?: Array<{ name: string; positiveNet: string; negativeNet: string }>;
  existingEqualLengthGroups?: Array<{ name: string; nets: string[] }>;
  existingDrcViolations?: DrcViolationItem[];
  /** Optional per-pin package delay table: key = `${designator}.${padNumber}` or net name -> ps */
  packageDelaysPs?: Record<string, number>;
}

export interface DdrRuleProfile {
  id: DdrStandard;
  name: string;
  dataRateMtps: number; // MT/s
  clockFreqMhz: number; // MHz
  bitPeriodPs: number; // UI in ps
  defaultTopology: DdrTopologyType;
  /** Target single-ended impedance (ohm) & tolerance (%) */
  singleEndedImpedanceOhm: number;
  diffImpedanceOhm: number;
  impedanceTolerancePct: number;
  /** Intra-pair differential skew max (ps) for CLK and DQS */
  maxDiffIntraPairSkewPs: number;
  /** Intra-byte DQ/DM to DQS skew max (+/- ps) */
  maxIntraByteSkewPs: number;
  /** ADDR/CMD/CTRL to CLK skew max (+/- ps) */
  maxAddrCmdToClkSkewPs: number;
  /** Write-leveling fly-by constraint: t_CLK(i) - t_DQS(i) window [min, max] in ps */
  flyByClkMinusDqsWindowPs: [number, number];
  /** Max allowed T-branch arm length mismatch in ps */
  maxTBranchArmSkewPs: number;
  /** Max allowed stub length on fly-by tap in mil */
  maxFlyByTapStubMil: number;
  /** Minimum trace-to-trace spacing ratio (e.g. 3 for 3W rule) within/between groups */
  crosstalkMinSpacingRatio: number;
  /** Max parallel run length (mil) when closer than 3W/4W */
  crosstalkMaxParallelRunMil: number;
  /** Minimum via stub resonance frequency required (GHz) */
  minViaStubResonanceGhz: number;
  /** Fly-by requires end-of-line VTT termination on ADDR/CMD/CTRL */
  requireVttTerminationForFlyBy: boolean;
  /** Expected VTT termination resistor range (ohm) */
  vttResistorRangeOhm: [number, number];
  /** Max distance from last DRAM pad to VTT termination pad (mil) */
  maxVttDistanceFromLastDramMil: number;
  /** Serpentine tuning defaults */
  tuning: {
    minClearanceMil: number;
    meanderPitchMultiplier: number; // >= 3.0 * traceWidth to prevent self-coupling
    maxAmplitudeMil: number;
    minAmplitudeMil: number;
    chamferRatio: number; // 0..0.45 for 45-degree mitered corners
    preferredEndMarginMil: number;
  };
}

export interface LayerPhysicsModel {
  layerId: number;
  layerName: string;
  structure: 'microstrip' | 'stripline';
  referenceLayerIds: number[];
  dielectricHeightMil: number; // H (microstrip) or H1 (stripline)
  dielectricHeightUpperMil?: number; // H2 for stripline
  copperThicknessMil: number;
  erBulk: number;
  erEffective: number;
  propagationDelayPsPerMil: number;
  velocityMilPerPs: number;
  nominalWidthMil: number;
  nominalZ0Ohm: number;
}

export interface NetClassification {
  net: string;
  groupKind: DdrSignalGroupKind;
  /** Optional memory channel identifier for dual-channel LPDDR4/LPDDR4X/DDR5 (e.g. 'A', 'B', '0', '1') */
  channel?: string;
  byteLane?: number; // 0, 1, 2, 3...
  bitIndex?: number;
  diffPolarity?: 'P' | 'N';
  diffPairName?: string;
  diffPartnerNet?: string;
  isDdr: boolean;
}

export interface PinPairRoute {
  fromDesignator: string;
  fromPad: string;
  toDesignator: string;
  toPad: string;
  lengthMil: number;
  delayPs: number;
  viaCount: number;
  viaDelayPs: number;
  packageDelayPs: number;
  totalDelayPs: number;
  trackIds: string[];
  layerBreakdownMil: Record<number, number>;
}

export interface NetTopologyAnalysis {
  classification: NetClassification;
  topology: DdrTopologyType;
  controllerDesignator?: string;
  dramDesignators: string[];
  terminationDesignators: string[];
  totalRoutedLengthMil: number;
  totalTraceDelayPs: number;
  viaCount: number;
  viaDelayPs: number;
  maxViaStubMil: number;
  minViaStubResonanceGhz: number;
  packageDelayPs: number;
  /** Effective flight time from controller to primary/farthest DRAM pin */
  flightTimePs: number;
  /** Individual controller -> DRAM pin-pair routes (critical for Fly-by / T-branch) */
  pinPairRoutes: PinPairRoute[];
  /** Stub lengths at Fly-by taps or T-branch split mismatch */
  maxTapStubMil: number;
  tBranchArmSkewPs: number;
  dominantWidthMil: number;
  dominantLayer: number;
  estimatedZ0Ohm: number;
  trackIds: string[];
  disconnectedPads: number;
}

export interface DifferentialPairAudit {
  pairName: string;
  kind: 'CLK' | 'DQS';
  byteLane?: number;
  positiveNet: string;
  negativeNet: string;
  positiveDelayPs: number;
  negativeDelayPs: number;
  intraPairSkewPs: number;
  maxAllowedSkewPs: number;
  marginPs: number;
  estimatedZdiffOhm?: number;
  status: 'pass' | 'warn' | 'fail';
}

export interface ByteLaneAudit {
  byteLane: number;
  dqsPositiveNet?: string;
  dqsNegativeNet?: string;
  dqsRefDelayPs: number;
  memberNets: Array<{
    net: string;
    kind: DdrSignalGroupKind;
    flightTimePs: number;
    deltaToDqsPs: number;
    lengthMil: number;
    marginPs: number;
    status: 'pass' | 'warn' | 'fail';
  }>;
  maxAbsSkewPs: number;
  maxAllowedSkewPs: number;
  worstMarginPs: number;
  status: 'pass' | 'warn' | 'fail';
}

export interface AddrCmdAudit {
  clkRefNet: string;
  clkFlightTimePs: number;
  members: Array<{
    net: string;
    kind: DdrSignalGroupKind;
    flightTimePs: number;
    deltaToClkPs: number;
    lengthMil: number;
    marginPs: number;
    status: 'pass' | 'warn' | 'fail';
  }>;
  maxAbsSkewPs: number;
  maxAllowedSkewPs: number;
  worstMarginPs: number;
  status: 'pass' | 'warn' | 'fail';
}

export interface FlyByWriteLevelingAudit {
  dramDesignator: string;
  byteLane: number;
  clkDelayPs: number;
  dqsDelayPs: number;
  clkMinusDqsPs: number;
  allowedWindowPs: [number, number];
  marginPs: number;
  status: 'pass' | 'warn' | 'fail';
}

export interface CrosstalkViolation {
  id: string;
  netA: string;
  netB: string;
  layer: number;
  edgeToEdgeSpacingMil: number;
  requiredSpacingMil: number;
  spacingRatioW: number;
  parallelLengthMil: number;
  estimatedCouplingPct: number;
  location: Point2D;
  severity: 'warn' | 'fail';
  recommendation: string;
}

export interface ReferencePlaneViolation {
  id: string;
  net: string;
  signalLayer: number;
  referenceLayer: number;
  trackId: string;
  uncoveredLengthMil: number;
  totalTrackLengthMil: number;
  crossingPoint: Point2D;
  reason: 'plane-split' | 'no-reference-pour' | 'keepout-void';
  severity: 'warn' | 'fail';
  recommendation: string;
}

export interface TerminationFinding {
  id: string;
  net: string;
  issue: 'missing-vtt' | 'vtt-too-far' | 'vtt-value-mismatch' | 'impedance-mismatch' | 'stub-too-long' | 'via-stub-resonance';
  measuredValue: number;
  expectedRange: string;
  unit: string;
  location?: Point2D;
  severity: 'warn' | 'fail';
  recommendation: string;
}

export interface AuditFinding {
  id: string;
  category: 'timing' | 'diff-skew' | 'fly-by' | 't-branch' | 'crosstalk' | 'reference-plane' | 'termination' | 'impedance' | 'drc';
  severity: 'info' | 'warn' | 'fail';
  net?: string;
  layer?: number;
  location?: Point2D;
  title: string;
  detail: string;
  recommendation: string;
}

export interface DdrAuditReport {
  projectName: string;
  standard: DdrStandard;
  auditedAt: string;
  detectedTopology: DdrTopologyType;
  score: number; // 0..100
  status: 'pass' | 'warn' | 'fail';
  summary: {
    totalDdrNets: number;
    byteLaneCount: number;
    diffPairCount: number;
    timingFailCount: number;
    timingWarnCount: number;
    crosstalkViolationCount: number;
    referencePlaneViolationCount: number;
    terminationFindingCount: number;
    nativeDrcViolationCount: number;
    worstIntraByteSkewPs: number;
    worstDiffSkewPs: number;
    worstAddrCmdSkewPs: number;
    minTimingMarginPs: number;
  };
  layerPhysics: LayerPhysicsModel[];
  netAnalyses: NetTopologyAnalysis[];
  diffPairAudits: DifferentialPairAudit[];
  byteLaneAudits: ByteLaneAudit[];
  addrCmdAudit?: AddrCmdAudit;
  flyByAudits: FlyByWriteLevelingAudit[];
  crosstalkViolations: CrosstalkViolation[];
  referencePlaneViolations: ReferencePlaneViolation[];
  terminationFindings: TerminationFinding[];
  findings: AuditFinding[];
}

export interface SerpentineReplacement {
  net: string;
  layer: number;
  removedTrackId: string;
  /** Additional collinear sub-segment track IDs fused into this replacement (for fragmented KiCad/AD tracks) */
  additionalRemovedTrackIds?: string[];
  originalLengthMil: number;
  newLengthMil: number;
  addedLengthMil: number;
  addedDelayPs: number;
  lineWidthMil: number;
  meanderCount: number;
  amplitudeMil: number;
  pitchMil: number;
  newSegments: Array<{ start: Point2D; end: Point2D }>;
}

export interface NetTuningAction {
  net: string;
  reason: 'diff-intra-pair' | 'intra-byte-skew' | 'addr-cmd-skew' | 't-branch-balance';
  targetDelayPs: number;
  currentDelayPs: number;
  requiredAddedDelayPs: number;
  achievedAddedDelayPs: number;
  residualErrorPs: number;
  replacements: SerpentineReplacement[];
  status: 'planned' | 'partial' | 'blocked';
  note?: string;
}

export interface EdaRuleSyncPlan {
  diffPairsToCreate: Array<{ name: string; positiveNet: string; negativeNet: string }>;
  equalLengthGroupsToCreate: Array<{ name: string; nets: string[] }>;
}

export interface DdrTuningPlan {
  projectName: string;
  standard: DdrStandard;
  createdAt: string;
  actions: NetTuningAction[];
  edaRuleSync: EdaRuleSyncPlan;
  manualRemediationItems: AuditFinding[];
  summary: {
    totalNetsTargeted: number;
    fullyTunedNets: number;
    partiallyTunedNets: number;
    blockedNets: number;
    totalAddedLengthMil: number;
    totalSegmentsAdded: number;
    totalTracksReplaced: number;
  };
}

export interface AuditComparison {
  before: DdrAuditReport;
  after: DdrAuditReport;
  scoreDelta: number;
  worstIntraByteSkewDeltaPs: number;
  worstDiffSkewDeltaPs: number;
  worstAddrCmdSkewDeltaPs: number;
  minTimingMarginDeltaPs: number;
  timingFailDelta: number;
  drcViolationDelta: number;
  perNetComparison: Array<{
    net: string;
    groupKind: DdrSignalGroupKind;
    byteLane?: number;
    beforeLengthMil: number;
    afterLengthMil: number;
    beforeDelayPs: number;
    afterDelayPs: number;
    beforeSkewPs?: number;
    afterSkewPs?: number;
  }>;
}
