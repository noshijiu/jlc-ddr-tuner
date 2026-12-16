import { EdaCliDriver } from './cli.js';

export type JlcProcessTier = '4layer-hdi' | '6layer-hdi' | '8layer-hdi';

export interface DrcCalibrationOptions {
  driver?: EdaCliDriver;
  sessionId?: string;
  projectPath?: string;
  tier?: JlcProcessTier;
  headless?: boolean;
  saveDoc?: boolean;
  rebuildPours?: boolean;
}

export interface DrcCalibrationResult {
  tier: JlcProcessTier;
  overwritten: boolean;
  saved: boolean;
  appliedLimitsMm: {
    minTrackWidthMm: number;
    minSpacingMm: number;
    minViaHoleMm: number;
    minViaOuterMm: number;
    boardEdgeSpacingMm: number;
  };
  beforeDrcCount: number;
  afterDrcCount: number;
}

const PROCESS_TIERS: Record<
  JlcProcessTier,
  {
    minTrackWidthMm: number;
    minSpacingMm: number;
    minViaHoleMm: number;
    minViaOuterMm: number;
    boardEdgeSpacingMm: number;
    hole2HoleMm: number;
    thru2SmdMm: number;
  }
> = {
  // JLCPCB 4-layer / 6-layer / 8-layer controlled-impedance HDI capabilities
  '4layer-hdi': {
    minTrackWidthMm: 0.0889, // 3.5 mil
    minSpacingMm: 0.0889, // 3.5 mil
    minViaHoleMm: 0.15, // 5.9 mil (0.15/0.20 mm drill)
    minViaOuterMm: 0.30, // 11.8 mil
    boardEdgeSpacingMm: 0.20,
    hole2HoleMm: 0.20,
    thru2SmdMm: 0.15,
  },
  '6layer-hdi': {
    minTrackWidthMm: 0.0889, // 3.5 mil
    minSpacingMm: 0.0889, // 3.5 mil
    minViaHoleMm: 0.15, // 5.9 mil
    minViaOuterMm: 0.28, // 11.0 mil
    boardEdgeSpacingMm: 0.15,
    hole2HoleMm: 0.15,
    thru2SmdMm: 0.12,
  },
  '8layer-hdi': {
    minTrackWidthMm: 0.0889, // 3.5 mil
    minSpacingMm: 0.0889, // 3.5 mil
    minViaHoleMm: 0.15, // 5.9 mil
    minViaOuterMm: 0.28, // 11.0 mil
    boardEdgeSpacingMm: 0.15,
    hole2HoleMm: 0.15,
    thru2SmdMm: 0.12,
  },
};

export const CALIBRATE_JLC_DRC_JS = `
const { limits, saveDoc, rebuildPours } = __CLI__.args;

let pcbInfo = null;
for (let attempt = 0; attempt < 40; attempt++) {
  try {
    pcbInfo = await eda.dmt_Pcb.getCurrentPcbInfo();
    if (pcbInfo && pcbInfo.uuid) break;
  } catch {}
  try {
    const allPcbs = await eda.dmt_Pcb.getAllPcbsInfo();
    if (allPcbs && allPcbs.length > 0) {
      const tabId = await eda.dmt_EditorControl.openDocument(allPcbs[0].uuid);
      if (tabId) await eda.dmt_EditorControl.waitForDocumentReady(tabId, 30000).catch(() => {});
      await new Promise((r) => eda.sys_Timer.setTimeoutTimer('wait-cal-canvas-' + attempt, 1000, r));
      pcbInfo = allPcbs[0];
      break;
    }
  } catch {}
  await new Promise((r) => eda.sys_Timer.setTimeoutTimer('wait-cal-' + attempt, 500, r));
}
if (!pcbInfo) {
  throw new Error('NO_PCB_DOCUMENT_IN_PROJECT');
}

const countDrc = async () => {
  for (let tries = 0; tries < 2; tries++) {
    try {
      const drcPromise = eda.pcb_Drc.check(true, false, true);
      const timeoutPromise = new Promise((r) => eda.sys_Timer.setTimeoutTimer('drc-cal-guard-' + Math.random(), 25000, () => r(null)));
      const drc = await Promise.race([drcPromise, timeoutPromise]);
      if (!Array.isArray(drc)) return 0;
      let total = 0;
      const walk = (arr) => {
        for (const item of arr || []) {
          if (!item) continue;
          if (Array.isArray(item.list) && item.list.length > 0) walk(item.list);
          else if (Array.isArray(item.errors) && item.errors.length > 0) walk(item.errors);
          else if (Array.isArray(item.children) && item.children.length > 0) walk(item.children);
          else if (typeof item === 'object') total++;
        }
      };
      walk(drc);
      return total;
    } catch (e) {
      if (tries === 0) {
        await new Promise((r) => eda.sys_Timer.setTimeoutTimer('retry-cal-drc-' + Math.random(), 1200, r));
        continue;
      }
      throw e;
    }
  }
  return 0;
};

const beforeDrcCount = await countDrc();
const current = await eda.pcb_Drc.getCurrentRuleConfiguration();
if (!current || !current.config) {
  throw new Error('Unable to read current DRC rule configuration from JLCEDA Pro');
}
const cfg = JSON.parse(JSON.stringify(current.config));

// 1. Calibrate Via Size (viaInnerdiameterMin = drill hole, viaOuterdiameterMin = outer pad)
if (cfg.Physics && cfg.Physics['Via Size'] && cfg.Physics['Via Size'].viaSize && cfg.Physics['Via Size'].viaSize.form) {
  const vf = cfg.Physics['Via Size'].viaSize.form;
  vf.viaInnerdiameterMin = Math.min(vf.viaInnerdiameterMin ?? limits.minViaHoleMm, limits.minViaHoleMm);
  vf.viaOuterdiameterMin = Math.min(vf.viaOuterdiameterMin ?? limits.minViaOuterMm, limits.minViaOuterMm);
}

// 2. Calibrate all Track width classes
if (cfg.Physics && cfg.Physics.Track) {
  for (const key of Object.keys(cfg.Physics.Track)) {
    const data = cfg.Physics.Track[key]?.form?.data;
    if (!data) continue;
    for (const k of Object.keys(data)) {
      data[k].minValue = Math.min(data[k].minValue ?? limits.minTrackWidthMm, limits.minTrackWidthMm);
    }
  }
}

// 3. Calibrate Differential Pair min width & spacing
if (cfg.Physics && cfg.Physics['Differential Pair'] && cfg.Physics['Differential Pair'].differentialPair?.form) {
  const dp = cfg.Physics['Differential Pair'].differentialPair.form;
  for (const tbl of [dp.strokeWidthTables?.data, dp.diffPairSpacingTables?.data]) {
    if (!tbl) continue;
    for (const k of Object.keys(tbl)) {
      tbl[k].minValue = Math.min(tbl[k].minValue ?? limits.minTrackWidthMm, limits.minTrackWidthMm);
    }
  }
}

// 4. Calibrate all Safe Spacing matrices
if (cfg.Spacing && cfg.Spacing['Safe Spacing']) {
  for (const key of Object.keys(cfg.Spacing['Safe Spacing'])) {
    const tables = cfg.Spacing['Safe Spacing'][key]?.tables;
    if (!tables) continue;
    for (const tk of Object.keys(tables)) {
      const content = tables[tk]?.content || [];
      for (let r = 0; r < content.length; r++) {
        for (let c = 0; c < content[r].length; c++) {
          const cap = r === 11 ? limits.boardEdgeSpacingMm : r === 12 ? limits.thru2SmdMm : limits.minSpacingMm;
          content[r][c] = Math.min(content[r][c], cap);
        }
      }
    }
  }
}

// 5. Calibrate Other Spacing (hole2Hole / thru2Smd)
if (cfg.Spacing && cfg.Spacing['Other Spacing'] && cfg.Spacing['Other Spacing'].otherClearance?.form) {
  const of = cfg.Spacing['Other Spacing'].otherClearance.form;
  of.hole2Hole = Math.min(of.hole2Hole ?? limits.hole2HoleMm, limits.hole2HoleMm);
  of.thru2Smd = Math.min(of.thru2Smd ?? limits.thru2SmdMm, limits.thru2SmdMm);
}

const overwritten = Boolean(await eda.pcb_Drc.overwriteCurrentRuleConfiguration(cfg));

if (rebuildPours) {
  const outlinePrims = await eda.pcb_PrimitivePolyline.getAll(11).catch(() => []);
  const outlineLines = await eda.pcb_PrimitiveLine.getAll(11).catch(() => []);
  if ((outlinePrims && outlinePrims.length > 0) || (outlineLines && outlineLines.length > 0)) {
    await eda.pcb_PrimitivePour.rebuildAllCopperRegions().catch(() => {});
  }
}

let saved = false;
if (saveDoc) {
  saved = Boolean(await eda.pcb_Document.save());
  await new Promise((r) => eda.sys_Timer.setTimeoutTimer('wait-cal-save-' + Math.random(), 1200, r));
}

const afterDrcCount = await countDrc();
return { overwritten, saved, beforeDrcCount, afterDrcCount };
`;

/**
 * Calibrate a JLCEDA Pro PCB's native DRC rules (via drill/outer pad, min track width,
 * safe spacing matrix, and hole clearance) to JLCPCB 4/6/8-layer HDI manufacturing specs.
 * Ideal for KiCad/Altium imported high-density DDR boards that inherit coarse 2-layer defaults.
 */
export async function calibrateJlcDrcRules(
  options: DrcCalibrationOptions,
): Promise<DrcCalibrationResult> {
  const tier: JlcProcessTier = options.tier ?? '6layer-hdi';
  const limits = PROCESS_TIERS[tier];
  const driver = options.driver ?? (await EdaCliDriver.create());

  let sessionId = options.sessionId;
  let owned = false;
  if (!sessionId) {
    if (!options.projectPath) {
      throw new Error('Either sessionId or projectPath must be provided for DRC calibration');
    }
    const opened = await driver.openSession(options.projectPath, options.headless ?? true);
    sessionId = opened.sessionId;
    owned = true;
  }

  try {
    const res = await driver.invoke<{
      overwritten: boolean;
      saved: boolean;
      beforeDrcCount: number;
      afterDrcCount: number;
    }>(
      sessionId,
      CALIBRATE_JLC_DRC_JS,
      {
        limits,
        saveDoc: options.saveDoc ?? true,
        rebuildPours: options.rebuildPours ?? true,
      },
      120000,
    );
    return {
      tier,
      overwritten: res.overwritten,
      saved: res.saved,
      appliedLimitsMm: {
        minTrackWidthMm: limits.minTrackWidthMm,
        minSpacingMm: limits.minSpacingMm,
        minViaHoleMm: limits.minViaHoleMm,
        minViaOuterMm: limits.minViaOuterMm,
        boardEdgeSpacingMm: limits.boardEdgeSpacingMm,
      },
      beforeDrcCount: res.beforeDrcCount,
      afterDrcCount: res.afterDrcCount,
    };
  } finally {
    if (owned && sessionId) {
      await driver.closeSession(sessionId).catch(() => {});
    }
  }
}
