import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzePinSwapOpportunities,
  applyTuningPlanToSnapshot,
  auditDdrPcb,
  buildLayerPhysicsModels,
  calcMicrostrip,
  calcStripline,
  classifyDdrNet,
  compareAuditReports,
  detectRecommendedDdrStandard,
  extractDdrTopologies,
  formatEcoChecklistCsv,
  formatEcoChecklistMarkdown,
  formatPinSwapMarkdown,
  generateEcoChecklist,
  generateHtmlReport,
  getDdrRuleProfile,
  listDdrRuleProfiles,
  makeRectPolygon,
  parsePackageDelayTable,
  planDdrTuning,
  solveJlcImpedanceWidth,
  solveTargetWidthForLayer,
  type PcbSnapshot,
} from '../src/index.js';

function createSyntheticFlyByBoard(): PcbSnapshot {
  const stackup = {
    totalThicknessMil: 62.99,
    layers: [
      { layerId: 1, layerName: 'TopLayer', layerType: 'SIGNAL', kind: 'copper' as const, material: 'Copper', thicknessMil: 1.38, permittivity: 1, lossTangent: 0, zIndex: 0 },
      { layerId: 101, layerName: 'Prepreg1', layerType: 'DIELECTRIC', kind: 'dielectric' as const, material: 'FR4-7628', thicknessMil: 4.5, permittivity: 4.2, lossTangent: 0.02, zIndex: 1 },
      { layerId: 15, layerName: 'InnerLayer1_GND', layerType: 'PLANE', kind: 'copper' as const, material: 'Copper', thicknessMil: 0.69, permittivity: 1, lossTangent: 0, zIndex: 2, planeNet: 'GND' },
      { layerId: 102, layerName: 'Core', layerType: 'DIELECTRIC', kind: 'dielectric' as const, material: 'FR4-Core', thicknessMil: 47.0, permittivity: 4.3, lossTangent: 0.02, zIndex: 3 },
      { layerId: 16, layerName: 'InnerLayer2_PWR', layerType: 'PLANE', kind: 'copper' as const, material: 'Copper', thicknessMil: 0.69, permittivity: 1, lossTangent: 0, zIndex: 4, planeNet: 'VDDQ_1V5' },
      { layerId: 103, layerName: 'Prepreg2', layerType: 'DIELECTRIC', kind: 'dielectric' as const, material: 'FR4-7628', thicknessMil: 4.5, permittivity: 4.2, lossTangent: 0.02, zIndex: 5 },
      { layerId: 2, layerName: 'BottomLayer', layerType: 'SIGNAL', kind: 'copper' as const, material: 'Copper', thicknessMil: 1.38, permittivity: 1, lossTangent: 0, zIndex: 6 },
    ],
  };

  const components = [
    { id: 'c_soc', designator: 'U1', name: 'STM32MP157_SOC', layer: 1, x: 400, y: 1200, rotation: 0, role: 'controller' as const },
    { id: 'c_d1', designator: 'U2', name: 'MT41K256M16_DDR3', layer: 1, x: 1600, y: 1500, rotation: 0, role: 'dram' as const },
    { id: 'c_d2', designator: 'U3', name: 'MT41K256M16_DDR3', layer: 1, x: 2400, y: 1500, rotation: 0, role: 'dram' as const },
    { id: 'c_r1', designator: 'R1', name: 'RES_39R', value: '39R', layer: 1, x: 2650, y: 1850, rotation: 0, role: 'termination' as const },
  ];

  const pads = [
    // Byte lane 0: DQS0_P/N + DQ0..DQ3
    { id: 'p_soc_dqsp', net: 'DDR_DQS0_P', layer: 1, x: 500, y: 600, width: 20, height: 20, padNumber: 'A1', componentDesignator: 'U1' },
    { id: 'p_d1_dqsp', net: 'DDR_DQS0_P', layer: 1, x: 1700, y: 600, width: 20, height: 20, padNumber: 'F3', componentDesignator: 'U2' },
    { id: 'p_soc_dqsn', net: 'DDR_DQS0_N', layer: 1, x: 500, y: 650, width: 20, height: 20, padNumber: 'A2', componentDesignator: 'U1' },
    { id: 'p_d1_dqsn', net: 'DDR_DQS0_N', layer: 1, x: 1600, y: 650, width: 20, height: 20, padNumber: 'G3', componentDesignator: 'U2' },

    { id: 'p_soc_dq0', net: 'DDR_DQ0', layer: 1, x: 500, y: 800, width: 20, height: 20, padNumber: 'B1', componentDesignator: 'U1' },
    { id: 'p_d1_dq0', net: 'DDR_DQ0', layer: 1, x: 1450, y: 800, width: 20, height: 20, padNumber: 'E3', componentDesignator: 'U2' },
    { id: 'p_soc_dq1', net: 'DDR_DQ1', layer: 1, x: 500, y: 950, width: 20, height: 20, padNumber: 'B2', componentDesignator: 'U1' },
    { id: 'p_d1_dq1', net: 'DDR_DQ1', layer: 1, x: 1420, y: 950, width: 20, height: 20, padNumber: 'F7', componentDesignator: 'U2' },

    // Fly-by CLK_P/N & A0, A1
    { id: 'p_soc_clkp', net: 'DDR_CLK_P', layer: 1, x: 500, y: 1400, width: 20, height: 20, padNumber: 'C1', componentDesignator: 'U1' },
    { id: 'p_d1_clkp', net: 'DDR_CLK_P', layer: 1, x: 1600, y: 1400, width: 20, height: 20, padNumber: 'J7', componentDesignator: 'U2' },
    { id: 'p_d2_clkp', net: 'DDR_CLK_P', layer: 1, x: 2400, y: 1400, width: 20, height: 20, padNumber: 'J7', componentDesignator: 'U3' },
    { id: 'p_r1_clkp', net: 'DDR_CLK_P', layer: 1, x: 2600, y: 1400, width: 20, height: 20, padNumber: '1', componentDesignator: 'R1' },

    { id: 'p_soc_clkn', net: 'DDR_CLK_N', layer: 1, x: 500, y: 1460, width: 20, height: 20, padNumber: 'C2', componentDesignator: 'U1' },
    { id: 'p_d1_clkn', net: 'DDR_CLK_N', layer: 1, x: 1600, y: 1460, width: 20, height: 20, padNumber: 'K7', componentDesignator: 'U2' },
    { id: 'p_d2_clkn', net: 'DDR_CLK_N', layer: 1, x: 2300, y: 1460, width: 20, height: 20, padNumber: 'K7', componentDesignator: 'U3' },
    { id: 'p_r1_clkn', net: 'DDR_CLK_N', layer: 1, x: 2600, y: 1460, width: 20, height: 20, padNumber: '2', componentDesignator: 'R1' },

    { id: 'p_soc_a0', net: 'DDR_A0', layer: 1, x: 500, y: 1650, width: 20, height: 20, padNumber: 'D1', componentDesignator: 'U1' },
    { id: 'p_d1_a0', net: 'DDR_A0', layer: 1, x: 1600, y: 1650, width: 20, height: 20, padNumber: 'N3', componentDesignator: 'U2' },
    { id: 'p_d2_a0', net: 'DDR_A0', layer: 1, x: 2150, y: 1650, width: 20, height: 20, padNumber: 'N3', componentDesignator: 'U3' },
  ];

  const tracks = [
    // DQS0_P (1200 mil) vs DQS0_N (1100 mil -> 100 mil / ~15ps intra-pair skew!)
    { id: 't_dqsp', net: 'DDR_DQS0_P', layer: 1, start: { x: 500, y: 600 }, end: { x: 1700, y: 600 }, width: 6 },
    { id: 't_dqsn', net: 'DDR_DQS0_N', layer: 1, start: { x: 500, y: 650 }, end: { x: 1600, y: 650 }, width: 6 },
    // DQ0 (950 mil -> 250 mil shorter than DQS0_P!) & DQ1 (920 mil)
    { id: 't_dq0', net: 'DDR_DQ0', layer: 1, start: { x: 500, y: 800 }, end: { x: 1450, y: 800 }, width: 6 },
    { id: 't_dq1', net: 'DDR_DQ1', layer: 1, start: { x: 500, y: 950 }, end: { x: 1420, y: 950 }, width: 6 },
    // CLK_P (1900 mil + VTT) vs CLK_N (1800 mil -> skew)
    { id: 't_clkp1', net: 'DDR_CLK_P', layer: 1, start: { x: 500, y: 1400 }, end: { x: 1600, y: 1400 }, width: 6 },
    { id: 't_clkp2', net: 'DDR_CLK_P', layer: 1, start: { x: 1600, y: 1400 }, end: { x: 2400, y: 1400 }, width: 6 },
    { id: 't_clkp3', net: 'DDR_CLK_P', layer: 1, start: { x: 2400, y: 1400 }, end: { x: 2600, y: 1400 }, width: 6 },
    { id: 't_clkn1', net: 'DDR_CLK_N', layer: 1, start: { x: 500, y: 1460 }, end: { x: 1600, y: 1460 }, width: 6 },
    { id: 't_clkn2', net: 'DDR_CLK_N', layer: 1, start: { x: 1600, y: 1460 }, end: { x: 2300, y: 1460 }, width: 6 },
    { id: 't_clkn3', net: 'DDR_CLK_N', layer: 1, start: { x: 2300, y: 1460 }, end: { x: 2600, y: 1460 }, width: 6 },
    // DDR_A0 (1650 mil -> shorter than CLK by 250 mil, AND missing VTT!)
    { id: 't_a0_1', net: 'DDR_A0', layer: 1, start: { x: 500, y: 1650 }, end: { x: 1600, y: 1650 }, width: 6 },
    { id: 't_a0_2', net: 'DDR_A0', layer: 1, start: { x: 1600, y: 1650 }, end: { x: 2150, y: 1650 }, width: 6 },
  ];

  // Reference plane on InnerLayer1 (15) with a deliberate split gap at x = 1100..1180 around y = 1550..1800 (hitting DDR_A0!)
  const pours = [
    { id: 'pour_gnd_left', net: 'GND', layer: 15, name: 'GND_MAIN', polygon: makeRectPolygon(100, 100, 1000, 2100) },
    { id: 'pour_gnd_right', net: 'GND', layer: 15, name: 'GND_RIGHT', polygon: makeRectPolygon(1180, 100, 1720, 2100) },
  ];

  return {
    projectName: 'Synthetic-DDR3-FlyBy',
    extractedAt: new Date().toISOString(),
    boardOutline: makeRectPolygon(50, 50, 2900, 2200),
    stackup,
    tracks,
    vias: [],
    pads,
    components,
    pours,
    keepouts: [],
  };
}

test('Hammerstad-Jensen microstrip & stripline physical models are within realistic FR4 bounds', () => {
  const ms = calcMicrostrip(7.5, 4.5, 1.38, 4.2);
  assert.ok(ms.z0Ohm > 44 && ms.z0Ohm < 58, `Expected ~50 ohm microstrip, got ${ms.z0Ohm}`);
  assert.ok(ms.delayPsPerMil > 0.14 && ms.delayPsPerMil < 0.175, `Unexpected microstrip delay: ${ms.delayPsPerMil}`);

  const sl = calcStripline(5, 5, 5, 0.7, 4.2);
  assert.ok(sl.z0Ohm > 40 && sl.z0Ohm < 65, `Expected ~50 ohm stripline, got ${sl.z0Ohm}`);
  assert.ok(sl.delayPsPerMil > ms.delayPsPerMil, 'Stripline propagation delay should be slower than microstrip');
});

test('DDR net classifier accurately groups DQ, DQS, DM, CLK, ADDR, CMD, CTRL', () => {
  assert.equal(classifyDdrNet('DDR3_DQ0').byteLane, 0);
  assert.equal(classifyDdrNet('DDR3_DQ15').byteLane, 1);
  assert.equal(classifyDdrNet('DDR4_DQS1_P').groupKind, 'DQS');
  assert.equal(classifyDdrNet('DDR4_DQS1_P').byteLane, 1);
  assert.equal(classifyDdrNet('DDR4_DQS1_N').diffPolarity, 'N');
  assert.equal(classifyDdrNet('DDR_CLK_P').groupKind, 'CLK');
  assert.equal(classifyDdrNet('DDR_RAS_N').groupKind, 'CMD');
  assert.equal(classifyDdrNet('DDR_A12').groupKind, 'ADDR');
  assert.equal(classifyDdrNet('GND').isDdr, false);
});

test('Full closed-loop audit -> serpentine tuning -> re-audit brings timing skew into compliance', () => {
  const board = createSyntheticFlyByBoard();
  const models = buildLayerPhysicsModels(board.stackup);
  assert.ok(models.has(1) && models.has(15));

  const before = auditDdrPcb(board, { standard: 'DDR3-1600' });
  assert.equal(before.detectedTopology, 'fly-by');
  assert.ok(before.summary.timingFailCount >= 3, `Expected initial timing failures, got ${before.summary.timingFailCount}`);
  assert.ok(before.summary.referencePlaneViolationCount >= 1, 'Expected GND plane split crossing detection');
  assert.ok(before.terminationFindings.some((f) => f.net === 'DDR_A0' && f.issue === 'missing-vtt'), 'Expected missing VTT on DDR_A0');

  const plan = planDdrTuning(board, { standard: 'DDR3-1600' });
  assert.ok(plan.actions.length >= 3, 'Expected serpentine tuning actions');
  assert.ok(plan.edaRuleSync.diffPairsToCreate.length >= 1, 'Expected diff pair sync for geometrically matched pairs');
  assert.ok(plan.edaRuleSync.equalLengthGroupsToCreate.length >= 2, 'Expected equal-length group sync');

  const tunedBoard = applyTuningPlanToSnapshot(board, plan);
  const after = auditDdrPcb(tunedBoard, { standard: 'DDR3-1600' });
  const cmp = compareAuditReports(before, after);

  assert.ok(after.summary.worstIntraByteSkewPs < before.summary.worstIntraByteSkewPs, 'Intra-byte skew must decrease');
  assert.ok(after.summary.worstDiffSkewPs < 3, `Diff skew should be < 3 ps after tuning, got ${after.summary.worstDiffSkewPs}`);
  assert.ok(after.summary.worstIntraByteSkewPs <= 5, `Intra-byte skew should be <= 5 ps after tuning, got ${after.summary.worstIntraByteSkewPs}`);
  assert.ok(after.summary.worstAddrCmdSkewPs <= 10, `ADDR/CMD skew should be <= 10 ps after tuning, got ${after.summary.worstAddrCmdSkewPs}`);
  assert.ok(cmp.scoreDelta > 0, `Health score must improve: before=${before.score}, after=${after.score}`);

  const html = generateHtmlReport({
    beforeSnapshot: board,
    afterSnapshot: tunedBoard,
    beforeAudit: before,
    afterAudit: after,
    tuningPlan: plan,
    comparison: cmp,
  });
  assert.ok(html.includes('嘉立创EDA DDR 布线调优分析报告'));
  assert.ok(html.includes('<svg'));
});

test('3W/4W crosstalk detector flags tightly coupled parallel DDR nets while ignoring diff pair partners', () => {
  const board = createSyntheticFlyByBoard();
  // Add an aggressor DDR_DQ2 running only 4 mil edge-to-edge from DDR_DQ1 for 800 mil
  board.pads.push(
    { id: 'p_soc_dq2', net: 'DDR_DQ2', layer: 1, x: 500, y: 960, width: 10, height: 10, padNumber: 'B3', componentDesignator: 'U1' },
    { id: 'p_d1_dq2', net: 'DDR_DQ2', layer: 1, x: 1420, y: 960, width: 10, height: 10, padNumber: 'G7', componentDesignator: 'U2' },
  );
  board.tracks.push({
    id: 't_dq2',
    net: 'DDR_DQ2',
    layer: 1,
    start: { x: 500, y: 960 }, // center spacing = 10 mil, width = 6 mil -> edge spacing = 4 mil (< 12 mil 3W!)
    end: { x: 1420, y: 960 },
    width: 6,
  });
  const rep = auditDdrPcb(board, { standard: 'DDR3-1600' });
  assert.ok(
    rep.crosstalkViolations.some((v) => v.netA === 'DDR_DQ1' && v.netB === 'DDR_DQ2'),
    'Expected 3W crosstalk violation between DDR_DQ1 and DDR_DQ2',
  );
  assert.ok(
    !rep.crosstalkViolations.some(
      (v) =>
        (v.netA === 'DDR_DQS0_N' && v.netB === 'DDR_DQS0_P') ||
        (v.netA === 'DDR_CLK_N' && v.netB === 'DDR_CLK_P'),
    ),
    'Diff pair partners should not be flagged as crosstalk violations',
  );
});

test('T-branch topology detection and asymmetric arm balancing', () => {
  const board = createSyntheticFlyByBoard();
  // Replace DDR_A0 with a symmetric-style T-branch whose left arm is 300 mil and right arm is 650 mil
  board.tracks = board.tracks.filter((t) => t.net !== 'DDR_A0');
  board.pads = board.pads.filter((p) => p.net !== 'DDR_A0');
  board.pads.push(
    { id: 'p_soc_a0', net: 'DDR_A0', layer: 1, x: 500, y: 1750, width: 20, height: 20, padNumber: 'D1', componentDesignator: 'U1' },
    { id: 'p_d1_a0', net: 'DDR_A0', layer: 1, x: 1400, y: 1550, width: 20, height: 20, padNumber: 'N3', componentDesignator: 'U2' },
    { id: 'p_d2_a0', net: 'DDR_A0', layer: 1, x: 1400, y: 2150, width: 20, height: 20, padNumber: 'N3', componentDesignator: 'U3' },
  );
  board.tracks.push(
    { id: 't_a0_trunk', net: 'DDR_A0', layer: 1, start: { x: 500, y: 1750 }, end: { x: 1100, y: 1750 }, width: 6 },
    // Short upper arm: (1100,1750)->(1100,1550)->(1400,1550) = 500 mil
    { id: 't_a0_arm1a', net: 'DDR_A0', layer: 1, start: { x: 1100, y: 1750 }, end: { x: 1100, y: 1550 }, width: 6 },
    { id: 't_a0_arm1b', net: 'DDR_A0', layer: 1, start: { x: 1100, y: 1550 }, end: { x: 1400, y: 1550 }, width: 6 },
    // Longer lower arm: (1100,1750)->(1100,2150)->(1400,2150) = 700 mil (200 mil / ~30ps mismatch)
    { id: 't_a0_arm2a', net: 'DDR_A0', layer: 1, start: { x: 1100, y: 1750 }, end: { x: 1100, y: 2150 }, width: 6 },
    { id: 't_a0_arm2b', net: 'DDR_A0', layer: 1, start: { x: 1100, y: 2150 }, end: { x: 1400, y: 2150 }, width: 6 },
  );

  const before = auditDdrPcb(board, { standard: 'DDR3-1333' });
  const a0Before = before.netAnalyses.find((n) => n.classification.net === 'DDR_A0')!;
  assert.equal(a0Before.topology, 't-branch');
  assert.ok(a0Before.tBranchArmSkewPs > 20, `Expected T-branch arm skew > 20ps, got ${a0Before.tBranchArmSkewPs}`);

  const plan = planDdrTuning(board, { standard: 'DDR3-1333' });
  const tuned = applyTuningPlanToSnapshot(board, plan);
  const after = auditDdrPcb(tuned, { standard: 'DDR3-1333' });
  const a0After = after.netAnalyses.find((n) => n.classification.net === 'DDR_A0')!;
  assert.ok(a0After.tBranchArmSkewPs < 5, `Expected balanced T-branch arm skew < 5ps, got ${a0After.tBranchArmSkewPs}`);
});

test('IC package pin delay (IBIS/datasheet) compensation & custom rule profile override', () => {
  const board = createSyntheticFlyByBoard();
  // Inject a +28 ps SoC package pin delay on U1.A1 (DDR_DQS0_P) & U1.A2 (DDR_DQS0_N),
  // simulating real BGA die-to-ball length skew!
  board.packageDelaysPs = {
    'U1.A1': 28.0,
    'U1.A2': 28.0,
    'U1.B1': 4.0, // DDR_DQ0 has a very short die bondwire -> needs extra PCB serpentine!
  };

  const before = auditDdrPcb(board, {
    standard: 'DDR3-1600',
    profileOverrides: { maxIntraByteSkewPs: 12 },
  });
  const dq0Before = before.netAnalyses.find((n) => n.classification.net === 'DDR_DQ0')!;
  const dqspBefore = before.netAnalyses.find((n) => n.classification.net === 'DDR_DQS0_P')!;
  assert.equal(dqspBefore.packageDelayPs, 28);
  assert.equal(dq0Before.packageDelayPs, 4);

  const plan = planDdrTuning(board, {
    standard: 'DDR3-1600',
    profileOverrides: { maxIntraByteSkewPs: 12 },
  });
  const tuned = applyTuningPlanToSnapshot(board, plan);
  const after = auditDdrPcb(tuned, {
    standard: 'DDR3-1600',
    profileOverrides: { maxIntraByteSkewPs: 12 },
  });
  assert.ok(
    after.summary.worstIntraByteSkewPs <= 4,
    `Expected pin-delay-compensated intra-byte skew <= 4ps, got ${after.summary.worstIntraByteSkewPs}`,
  );
});

test('Real-world vendor net naming, hierarchical paths, series-resistor XNET bridging, and NO_POURS keepout filtering', () => {
  // 1. Hierarchical sheet paths + KiCad overbar + NXP i.MX + Xilinx Zynq conventions
  assert.equal(classifyDdrNet('/DDR3/DRAM_DATA15').groupKind, 'DQ');
  assert.equal(classifyDdrNet('/DDR3/DRAM_DATA15').byteLane, 1);
  assert.equal(classifyDdrNet('/DDR3/DRAM_SDQS1_N').groupKind, 'DQS');
  assert.equal(classifyDdrNet('/DDR3/DRAM_SDQS1_N').diffPolarity, 'N');
  assert.equal(classifyDdrNet('/DDR3/DRAM_SDCLK0_P').groupKind, 'CLK');
  assert.equal(classifyDdrNet('/DDR3/DRAM_SDBA2').groupKind, 'ADDR');
  assert.equal(classifyDdrNet('/DDR3/DRAM_SDCKE0').groupKind, 'CTRL');
  assert.equal(classifyDdrNet('/Zynq_B502_DDR/DDR_~{RAS}').groupKind, 'CMD');
  assert.equal(classifyDdrNet('/Zynq_B502_DDR/DDR_CK_E').groupKind, 'CTRL');
  assert.equal(classifyDdrNet('DDR_nCAS').groupKind, 'CMD');
  assert.equal(classifyDdrNet('DDR_nCS').groupKind, 'CTRL');
  assert.equal(classifyDdrNet('/Zynq_B502_DDR/DDR_A0_T').isDdr, false); // bridged via XNET, not standalone
  assert.equal(classifyDdrNet('IO_L15_DQS_P_34').isDdr, false); // FPGA generic bank pin

  // 2. Series-resistor XNET bridging (U1 -> DDR_A0 -> R53 -> DDR_A0_T -> U2) + NO_POURS (7) region
  const board = createSyntheticFlyByBoard();
  // Replace DDR_A0 straight route with a 2-segment series-resistor XNET
  board.tracks = board.tracks.filter((t) => t.net !== 'DDR_A0');
  board.pads = board.pads.filter((p) => p.net !== 'DDR_A0');
  board.components.push({ designator: 'R53', name: '22R', layer: 1, x: 1000, y: 800, padCount: 2 });
  board.pads.push(
    { id: 'x1', net: 'DDR_A0', layer: 1, x: 400, y: 800, width: 20, height: 20, padNumber: 'A5', componentDesignator: 'U1' },
    { id: 'x2', net: 'DDR_A0', layer: 1, x: 980, y: 800, width: 20, height: 20, padNumber: '1', componentDesignator: 'R53' },
    { id: 'x3', net: 'DDR_A0_T', layer: 1, x: 1020, y: 800, width: 20, height: 20, padNumber: '2', componentDesignator: 'R53' },
    { id: 'x4', net: 'DDR_A0_T', layer: 1, x: 1700, y: 800, width: 20, height: 20, padNumber: 'A5', componentDesignator: 'U2' },
  );
  board.tracks.push(
    { id: 'tx1', net: 'DDR_A0', layer: 1, start: { x: 400, y: 800 }, end: { x: 980, y: 800 }, width: 6 },
    { id: 'tx2', net: 'DDR_A0_T', layer: 1, start: { x: 1020, y: 800 }, end: { x: 1700, y: 800 }, width: 6 },
  );
  // Add a NO_POURS (ruleType 7) keepout covering the entire routing region — must NOT block serpentine routing!
  board.keepouts.push({
    id: 'ko_nopour',
    layer: 1,
    ruleTypes: [7],
    polygon: { points: [{ x: 300, y: 200 }, { x: 2500, y: 200 }, { x: 2500, y: 1200 }, { x: 300, y: 1200 }] },
  });

  const before = auditDdrPcb(board, { standard: 'DDR3-1600' });
  const a0 = before.netAnalyses.find((n) => n.classification.net === 'DDR_A0')!;
  assert.ok(a0, 'DDR_A0 XNET should be analyzed');
  assert.equal(a0.controllerDesignator, 'U1');
  assert.deepEqual(a0.dramDesignators, ['U2']);
  assert.ok(a0.totalRoutedLengthMil > 1200, `Expected combined XNET length > 1200 mil, got ${a0.totalRoutedLengthMil}`);

  const plan = planDdrTuning(board, { standard: 'DDR3-1600' });
  assert.ok(plan.summary.fullyTunedNets >= 2, 'NO_POURS keepout [7] must not block DDR serpentine tuning');
});

test('DDR4 RDIMM multiplexed pins, ECC CB0..7, bare A0..A17 promotion, and collinear straight-chain fusion', () => {
  // 1. DDR4 RDIMM naming (Antmicro/Google data-center RDIMM conventions)
  assert.equal(classifyDdrNet('CB0').groupKind, 'DQ');
  assert.equal(classifyDdrNet('CB7').byteLane, 8);
  assert.equal(classifyDdrNet('PARITY').groupKind, 'CMD');
  assert.equal(classifyDdrNet('CKE1\\NC').groupKind, 'CTRL');
  assert.equal(classifyDdrNet('ODT1\\NC').groupKind, 'CTRL');
  assert.equal(classifyDdrNet('DDR4_A10\\AP').groupKind, 'ADDR');
  assert.equal(classifyDdrNet('DDR4_A12\\~{BC}').groupKind, 'ADDR');
  assert.equal(classifyDdrNet('QSPI_DQ0').isDdr, false);
  assert.equal(classifyDdrNet('HDMI0_CLK_P').isDdr, false);
  assert.equal(classifyDdrNet('PCIe_CLK_N').isDdr, false);

  // 2. Fragmented collinear track chain fusion (split DDR_DQ0's straight 800 mil run into 25-mil fragments!)
  const board = createSyntheticFlyByBoard();
  const dq0Orig = board.tracks.find((t) => t.net === 'DDR_DQ0')!;
  board.tracks = board.tracks.filter((t) => t.id !== dq0Orig.id);
  const segCount = 30; // ~30 mil fragments each (below the 35 mil single-segment threshold!)
  for (let i = 0; i < segCount; i++) {
    const t0 = i / segCount;
    const t1 = (i + 1) / segCount;
    board.tracks.push({
      id: `frag_dq0_${i}`,
      net: 'DDR_DQ0',
      layer: dq0Orig.layer,
      start: {
        x: dq0Orig.start.x + (dq0Orig.end.x - dq0Orig.start.x) * t0,
        y: dq0Orig.start.y + (dq0Orig.end.y - dq0Orig.start.y) * t0,
      },
      end: {
        x: dq0Orig.start.x + (dq0Orig.end.x - dq0Orig.start.x) * t1,
        y: dq0Orig.start.y + (dq0Orig.end.y - dq0Orig.start.y) * t1,
      },
      width: dq0Orig.width,
    });
  }

  const plan = planDdrTuning(board, { standard: 'DDR3-1600' });
  const dq0Action = plan.actions.find((a) => a.net === 'DDR_DQ0');
  assert.ok(dq0Action && dq0Action.status === 'planned', 'Fragmented collinear DDR_DQ0 chain must fuse and tune cleanly');
  assert.ok(
    (dq0Action.replacements[0].additionalRemovedTrackIds?.length ?? 0) >= 10,
    'Replacement must record fused collinear sub-segment IDs',
  );

  const after = auditDdrPcb(applyTuningPlanToSnapshot(board, plan), { standard: 'DDR3-1600' });
  assert.ok(after.summary.worstIntraByteSkewPs <= 5, `Fused chain tuned skew should be <= 5 ps, got ${after.summary.worstIntraByteSkewPs}`);
});

test('LPDDR4 / LPDDR4X / DDR5 profiles, dual-channel CHA/CHB classification, and AUTO standard detection', () => {
  const profiles = listDdrRuleProfiles();
  assert.equal(profiles.length, 7);
  assert.equal(getDdrRuleProfile('LPDDR4X-4266').requireVttTerminationForFlyBy, false);
  assert.equal(getDdrRuleProfile('DDR5-4800').maxIntraByteSkewPs, 5.0);

  // Dual-channel LPDDR4X nets must separate Channel A and Channel B byte lanes & diff pairs
  const dqA = classifyDdrNet('LPDDR4_CHA_DQ0');
  const dqB = classifyDdrNet('LPDDR4_CHB_DQ0');
  assert.equal(dqA.groupKind, 'DQ');
  assert.equal(dqA.channel, 'A');
  assert.equal(dqA.byteLane, 0);
  assert.equal(dqB.groupKind, 'DQ');
  assert.equal(dqB.channel, 'B');
  assert.equal(dqB.byteLane, 2);

  const dqsA = classifyDdrNet('LPDDR4X_DQS0_A_T');
  const dqsB = classifyDdrNet('LPDDR4X_DQS0_B_C');
  assert.equal(dqsA.groupKind, 'DQS');
  assert.equal(dqsA.diffPolarity, 'P');
  assert.equal(dqsA.diffPairName, 'DDR_CHA_DQS0');
  assert.equal(dqsB.groupKind, 'DQS');
  assert.equal(dqsB.diffPolarity, 'N');
  assert.equal(dqsB.diffPairName, 'DDR_CHB_DQS0');

  assert.equal(classifyDdrNet('LPDDR4_DMI0_A').groupKind, 'DM');
  assert.equal(classifyDdrNet('LPDDR4_CA4_B').groupKind, 'ADDR');
  assert.equal(classifyDdrNet('DDR5_CA12').groupKind, 'ADDR');

  // Auto-detect DDR standard
  const board = createSyntheticFlyByBoard();
  assert.equal(detectRecommendedDdrStandard(board).standard, 'DDR3-1600');
  const lpBoard: PcbSnapshot = {
    ...board,
    projectName: 'RK3588_LPDDR4X_Carrier',
    tracks: [
      { id: 'l1', net: 'LPDDR4X_DMI0_A', layer: 1, start: { x: 0, y: 0 }, end: { x: 100, y: 0 }, width: 4 },
      { id: 'l2', net: 'LPDDR4X_CA0_A', layer: 1, start: { x: 0, y: 20 }, end: { x: 100, y: 20 }, width: 4 },
    ],
  };
  assert.equal(detectRecommendedDdrStandard(lpBoard).standard, 'LPDDR4X-4266');
});

test('Package Pin Delay parser handles Vivado CSV, generic CSV, JSON, and unit conversion', () => {
  const vivadoCsv = [
    'Pin Number,Pin Name,Signal Name,Min Trace Delay (ps),Max Trace Delay (ps)',
    'A12,PS_DDR_DQ0,DDR_DQ0,34.0,42.0',
    'B14,PS_DDR_DQS0_P,DDR_DQS0_P,40.0,46.0',
  ].join('\n');
  const vRes = parsePackageDelayTable(vivadoCsv, { defaultDesignator: 'U1' });
  assert.equal(vRes.detectedFormat, 'vivado-csv');
  assert.equal(vRes.delaysPs['U1.A12'], 38);
  assert.equal(vRes.delaysPs['DDR_DQ0'], 38);
  assert.equal(vRes.delaysPs['DDR_DQS0_P'], 43);

  const genericCsv = 'Net,Delay\nDDR_DQ0,0.035ns\nDDR_DQ1,5mm\nU1,C4,22.5ps';
  const gRes = parsePackageDelayTable(genericCsv);
  assert.equal(gRes.delaysPs['DDR_DQ0'], 35);
  assert.equal(gRes.delaysPs['DDR_DQ1'], 31);
  assert.equal(gRes.delaysPs['U1.C4'], 22.5);

  const jsonRes = parsePackageDelayTable('{"U1.A1": 28.4, "DDR_CLK_P": "19.2ps"}');
  assert.equal(jsonRes.detectedFormat, 'json');
  assert.equal(jsonRes.delaysPs['U1.A1'], 28.4);
  assert.equal(jsonRes.delaysPs['DDR_CLK_P'], 19.2);
});

test('Selective tuning (targetNets) tunes only whitelisted nets and leaves others untouched', () => {
  const board = createSyntheticFlyByBoard();
  const plan = planDdrTuning(board, {
    standard: 'DDR3-1600',
    targetNets: ['DDR_DQ0'],
  });
  assert.ok(plan.actions.length >= 1, 'Whitelisted DDR_DQ0 should be planned');
  for (const act of plan.actions) {
    assert.equal(act.net, 'DDR_DQ0', `Only DDR_DQ0 should be tuned, got ${act.net}`);
  }
});

test('JLCPCB 4/6/8-layer impedance width solver and prioritized ECO checklist generation', () => {
  const sol6L = solveJlcImpedanceWidth('JLC06161H-3313', 50, 100, 5.0);
  assert.equal(sol6L.recommendations.length, 2);
  const outer = sol6L.recommendations[0];
  assert.ok(
    Math.abs(outer.singleEnded.actualZ0Ohm - 50) <= 1.0,
    `Expected solved 6L outer Z0 near 50Ω, got ${outer.singleEnded.actualZ0Ohm}`,
  );
  assert.ok(
    Math.abs(outer.differential.actualZdiffOhm - 100) <= 1.5,
    `Expected solved 6L outer Zdiff near 100Ω, got ${outer.differential.actualZdiffOhm}`,
  );
  assert.ok(outer.singleEnded.widthMil >= 4.0 && outer.singleEnded.widthMil <= 8.5);

  const board = createSyntheticFlyByBoard();
  const audit = auditDdrPcb(board, { standard: 'DDR3-1600' });
  const plan = planDdrTuning(board, { standard: 'DDR3-1600' });
  const eco = generateEcoChecklist(audit, plan);
  assert.ok(eco.summary.p0BlockingCount >= 1, 'Expected P0 blocking ECO items (GND split / VTT)');
  assert.ok(eco.summary.p1TimingCount >= 1, 'Expected P1 timing ECO items');
  assert.ok(eco.summary.autoFixableCount >= 1, 'Expected auto-fixable ECO items');

  const md = formatEcoChecklistMarkdown(eco);
  assert.ok(md.includes('| 编号 | 级别 |'));
  const csv = formatEcoChecklistCsv(eco);
  assert.ok(csv.startsWith('ECO_ID,Priority,Category'));
});

test('Dual-channel LPDDR4X-4266 channel-aware CLK<->CA and CLK<->DQS Write-Leveling matching', () => {
  const base = createSyntheticFlyByBoard();
  // Construct a dual-channel board where Channel B is 100 ps longer than Channel A;
  // Channel B CA and DQS must match CHB_CLK (NOT CHA_CLK)!
  const dualBoard: PcbSnapshot = {
    ...base,
    projectName: 'DualCh_LPDDR4X_Test',
    components: [
      { id: 'u1', designator: 'U1', name: 'RK3588_SOC', role: 'controller', layer: 1, x: 200, y: 500, rotation: 0 },
      { id: 'u2', designator: 'U2', name: 'MT53E1G32_LPDDR4X', role: 'dram', layer: 1, x: 2000, y: 500, rotation: 0 },
    ],
    pads: [
      { id: 'p1', net: 'LPDDR4X_CHA_CLK_T', layer: 1, x: 400, y: 400, width: 12, height: 12, padNumber: 'A1', componentDesignator: 'U1' },
      { id: 'p2', net: 'LPDDR4X_CHA_CLK_T', layer: 1, x: 1400, y: 400, width: 12, height: 12, padNumber: 'A1', componentDesignator: 'U2' },
      { id: 'p3', net: 'LPDDR4X_CHA_CLK_C', layer: 1, x: 400, y: 425, width: 12, height: 12, padNumber: 'A2', componentDesignator: 'U1' },
      { id: 'p4', net: 'LPDDR4X_CHA_CLK_C', layer: 1, x: 1400, y: 425, width: 12, height: 12, padNumber: 'A2', componentDesignator: 'U2' },
      { id: 'p5', net: 'LPDDR4X_CHA_CA0', layer: 1, x: 400, y: 500, width: 12, height: 12, padNumber: 'A3', componentDesignator: 'U1' },
      { id: 'p6', net: 'LPDDR4X_CHA_CA0', layer: 1, x: 1400, y: 500, width: 12, height: 12, padNumber: 'A3', componentDesignator: 'U2' },
      { id: 'p7', net: 'LPDDR4X_CHB_CLK_T', layer: 1, x: 400, y: 700, width: 12, height: 12, padNumber: 'B1', componentDesignator: 'U1' },
      { id: 'p8', net: 'LPDDR4X_CHB_CLK_T', layer: 1, x: 2100, y: 700, width: 12, height: 12, padNumber: 'B1', componentDesignator: 'U2' },
      { id: 'p9', net: 'LPDDR4X_CHB_CLK_C', layer: 1, x: 400, y: 725, width: 12, height: 12, padNumber: 'B2', componentDesignator: 'U1' },
      { id: 'p10', net: 'LPDDR4X_CHB_CLK_C', layer: 1, x: 2100, y: 725, width: 12, height: 12, padNumber: 'B2', componentDesignator: 'U2' },
      { id: 'p11', net: 'LPDDR4X_CHB_CA0', layer: 1, x: 400, y: 800, width: 12, height: 12, padNumber: 'B3', componentDesignator: 'U1' },
      { id: 'p12', net: 'LPDDR4X_CHB_CA0', layer: 1, x: 2100, y: 800, width: 12, height: 12, padNumber: 'B3', componentDesignator: 'U2' },
      { id: 'p13', net: 'LPDDR4X_CHB_DQS0_T', layer: 1, x: 400, y: 900, width: 12, height: 12, padNumber: 'B4', componentDesignator: 'U1' },
      { id: 'p14', net: 'LPDDR4X_CHB_DQS0_T', layer: 1, x: 2100, y: 900, width: 12, height: 12, padNumber: 'B4', componentDesignator: 'U2' },
      { id: 'p15', net: 'LPDDR4X_CHB_DQS0_C', layer: 1, x: 400, y: 925, width: 12, height: 12, padNumber: 'B5', componentDesignator: 'U1' },
      { id: 'p16', net: 'LPDDR4X_CHB_DQS0_C', layer: 1, x: 2100, y: 925, width: 12, height: 12, padNumber: 'B5', componentDesignator: 'U2' },
    ],
    vias: [],
    tracks: [
      { id: 't1', net: 'LPDDR4X_CHA_CLK_T', layer: 1, start: { x: 400, y: 400 }, end: { x: 1400, y: 400 }, width: 6 },
      { id: 't2', net: 'LPDDR4X_CHA_CLK_C', layer: 1, start: { x: 400, y: 425 }, end: { x: 1400, y: 425 }, width: 6 },
      { id: 't3', net: 'LPDDR4X_CHA_CA0', layer: 1, start: { x: 400, y: 500 }, end: { x: 1400, y: 500 }, width: 6 },
      { id: 't4', net: 'LPDDR4X_CHB_CLK_T', layer: 1, start: { x: 400, y: 700 }, end: { x: 2100, y: 700 }, width: 6 },
      { id: 't5', net: 'LPDDR4X_CHB_CLK_C', layer: 1, start: { x: 400, y: 725 }, end: { x: 2100, y: 725 }, width: 6 },
      { id: 't6', net: 'LPDDR4X_CHB_CA0', layer: 1, start: { x: 400, y: 800 }, end: { x: 2100, y: 800 }, width: 6 },
      { id: 't7', net: 'LPDDR4X_CHB_DQS0_T', layer: 1, start: { x: 400, y: 900 }, end: { x: 2100, y: 900 }, width: 6 },
      { id: 't8', net: 'LPDDR4X_CHB_DQS0_C', layer: 1, start: { x: 400, y: 925 }, end: { x: 2100, y: 925 }, width: 6 },
    ],
    pours: [{ id: 'gnd', net: 'GND', layer: 15, polygon: makeRectPolygon(200, 200, 2200, 900) }],
    keepouts: [],
  };
  const rep = auditDdrPcb(dualBoard, { standard: 'LPDDR4X-4266' });
  assert.equal(rep.summary.worstAddrCmdSkewPs, 0, 'Both CHA_CA0 and CHB_CA0 match their own channel CLK');
  assert.equal(rep.summary.timingFailCount, 0, 'Channel-aware Write-Leveling must compare CHB_CLK - CHB_DQS0');
});

test('solveTargetWidthForLayer inverse-solves exact board stackup width and populates actionable impedance ECO', () => {
  const board = createSyntheticFlyByBoard();
  const models = buildLayerPhysicsModels(board.stackup);
  const topModel = models.get(1)!;
  const solved50 = solveTargetWidthForLayer(topModel, 50);
  assert.ok(Math.abs(solved50.actualZ0Ohm - 50) <= 0.6, `Expected solved Z0 ~50Ω, got ${solved50.actualZ0Ohm}`);
  assert.ok(solved50.widthMil >= 4 && solved50.widthMil <= 12);

  // Force DDR_DQ0 to an intentionally wide 15 mil trace (low Z0) -> impedance finding must quote exact mil & mm fix
  const dq0 = board.tracks.find((t) => t.net === 'DDR_DQ0')!;
  dq0.width = 15;
  const rep = auditDdrPcb(board, { standard: 'DDR3-1600' });
  const impFinding = rep.terminationFindings.find((f) => f.net === 'DDR_DQ0' && f.issue === 'impedance-mismatch');
  assert.ok(impFinding, 'Wide 15 mil trace must trigger impedance-mismatch finding');
  assert.ok(impFinding.recommendation.includes('mil') && impFinding.recommendation.includes('mm'), 'Impedance recommendation must provide exact solved mil & mm width');
});

test('Differential localized phase-bump solver keeps differential pair skew < 0.5 ps with compact localized bump', () => {
  const board = createSyntheticFlyByBoard();
  const plan = planDdrTuning(board, { standard: 'DDR3-1600' });
  const dqsAction = plan.actions.find((a) => a.reason === 'diff-intra-pair');
  assert.ok(dqsAction && dqsAction.replacements.length > 0, 'Expected differential intra-pair phase-bump action');
  const after = auditDdrPcb(applyTuningPlanToSnapshot(board, plan), { standard: 'DDR3-1600' });
  assert.ok(after.summary.worstDiffSkewPs <= 0.5, `Expected diff skew <= 0.5ps, got ${after.summary.worstDiffSkewPs}`);
});

test('DDR5 SUBA/SUBB dual sub-channel naming and AUTO standard detection', () => {
  const subADq = classifyDdrNet('DDR5_SUBA_DQ0');
  const subBDq = classifyDdrNet('DDR5_SUBB_DQ0');
  const subBCa = classifyDdrNet('DDR5_SUBB_CA13');
  assert.equal(subADq.channel, 'A');
  assert.equal(subADq.byteLane, 0);
  assert.equal(subBDq.channel, 'B');
  assert.equal(subBDq.byteLane, 2);
  assert.equal(subBCa.groupKind, 'ADDR');
  assert.equal(subBCa.channel, 'B');

  const base = createSyntheticFlyByBoard();
  const ddr5Snap: PcbSnapshot = {
    ...base,
    projectName: 'Server_DDR5_4800',
    tracks: [{ id: 'd5', net: 'DDR5_SUBB_CA12', layer: 1, start: { x: 0, y: 0 }, end: { x: 200, y: 0 }, width: 6 }],
  };
  assert.equal(detectRecommendedDdrStandard(ddr5Snap).standard, 'DDR5-4800');
});

test('JEDEC intra-byte DQ Pin-Swap advisor detects crossing DQ pairs while strictly excluding DQS/DM', () => {
  const board = createSyntheticFlyByBoard();
  // Cross DDR_DQ0 and DDR_DQ1 pads on U2 (both in Byte0) -> flightlines strictly intersect!
  const dq0U2 = board.pads.find((p) => p.net === 'DDR_DQ0' && p.componentDesignator === 'U2')!;
  const dq1U2 = board.pads.find((p) => p.net === 'DDR_DQ1' && p.componentDesignator === 'U2')!;
  const tmpY = dq0U2.y;
  dq0U2.y = dq1U2.y;
  dq1U2.y = tmpY;

  const topo = extractDdrTopologies(board);
  const swapRep = analyzePinSwapOpportunities(board, topo.netAnalyses);
  assert.ok(swapRep.totalSwapsSuggested >= 1, 'Expected at least 1 crossing DQ pin-swap suggestion');
  const first = swapRep.swaps[0];
  assert.equal(first.reason, 'crossing-flightlines');
  assert.ok(
    (first.netA === 'DDR_DQ0' && first.netB === 'DDR_DQ1') ||
      (first.netA === 'DDR_DQ1' && first.netB === 'DDR_DQ0'),
  );
  // Ensure DQS / DM are NEVER suggested for swap
  for (const s of swapRep.swaps) {
    assert.ok(!/DQS|DM/i.test(s.netA) && !/DQS|DM/i.test(s.netB));
  }
  const md = formatPinSwapMarkdown(swapRep);
  assert.ok(md.includes('消除交叉'));
});

test('HTML Report v2.0 includes interactive SVG zoom/pan, layer toggles, ECO table, and Pin-Swap section', () => {
  const board = createSyntheticFlyByBoard();
  const dq0U2 = board.pads.find((p) => p.net === 'DDR_DQ0' && p.componentDesignator === 'U2')!;
  const dq1U2 = board.pads.find((p) => p.net === 'DDR_DQ1' && p.componentDesignator === 'U2')!;
  const tmpY = dq0U2.y;
  dq0U2.y = dq1U2.y;
  dq1U2.y = tmpY;

  const before = auditDdrPcb(board, { standard: 'DDR3-1600' });
  const plan = planDdrTuning(board, { standard: 'DDR3-1600' });
  const afterSnap = applyTuningPlanToSnapshot(board, plan);
  const after = auditDdrPcb(afterSnap, { standard: 'DDR3-1600' });
  const cmp = compareAuditReports(before, after);
  const html = generateHtmlReport({
    beforeSnapshot: board,
    afterSnapshot: afterSnap,
    beforeAudit: before,
    afterAudit: after,
    tuningPlan: plan,
    comparison: cmp,
  });

  assert.ok(html.includes('toggleVis('), 'HTML v2 must contain layer visibility toggles');
  assert.ok(html.includes('zoomPcb('), 'HTML v2 must contain SVG zoom controls');
  assert.ok(html.includes('工程整改清单 ECO'), 'HTML v2 must contain prioritized ECO table');
  assert.ok(html.includes('DQ Pin-Swap'), 'HTML v2 must contain DQ Pin-Swap section when crossings exist');
});
