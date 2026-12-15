import type { DdrTuningPlan, DrcViolationItem, PcbSnapshot } from '@jlc-ddr-tuner/core';
import { EdaCliDriver } from './cli.js';
import { EXTRACT_PCB_SNAPSHOT_JS } from './extractor.js';

export interface WritebackResult {
  appliedTracksDeleted: number;
  appliedSegmentsCreated: number;
  diffPairsCreated: number;
  equalLengthGroupsCreated: number;
  saved: boolean;
  postDrcPassed: boolean;
  postDrcViolations: DrcViolationItem[];
  afterSnapshot?: PcbSnapshot;
}

/**
 * In-editor transactional writeback script:
 * Uses `PCB_Document.beginCommandGroup` / `commitCommandGroup` / `rollbackCommandGroup`
 * so the entire serpentine tuning batch is atomic and undoable with a single Ctrl+Z!
 */
export const APPLY_TUNING_PLAN_JS = `
const { plan, syncRules, saveDoc, verifyDrc } = __CLI__.args;

let deletedCount = 0;
let createdCount = 0;
let diffPairsCreated = 0;
let eqGroupsCreated = 0;

let groupOpened = false;
try {
  if (typeof eda.pcb_Document.beginCommandGroup === 'function') {
    await eda.pcb_Document.beginCommandGroup('DDR_TUNER_SERPENTINE_APPLY');
    groupOpened = true;
  }

  for (const action of plan.actions || []) {
    for (const rep of action.replacements || []) {
      const delOk = await eda.pcb_PrimitiveLine.delete([rep.removedTrackId]);
      if (!delOk) {
        throw new Error('Failed to delete original track: ' + rep.removedTrackId);
      }
      deletedCount++;

      for (const seg of rep.newSegments || []) {
        const line = await eda.pcb_PrimitiveLine.create(
          rep.net,
          rep.layer,
          seg.start.x,
          seg.start.y,
          seg.end.x,
          seg.end.y,
          rep.lineWidthMil,
          false,
        );
        if (!line) {
          throw new Error('Failed to create serpentine segment on net ' + rep.net);
        }
        createdCount++;
      }
    }
  }

  if (syncRules && plan.edaRuleSync) {
    for (const dp of plan.edaRuleSync.diffPairsToCreate || []) {
      try {
        const ok = await eda.pcb_Drc.createDifferentialPair(dp.name, dp.positiveNet, dp.negativeNet);
        if (ok) diffPairsCreated++;
      } catch {}
    }
    const palette = [
      { r: 34, g: 211, b: 238, alpha: 1 },
      { r: 74, g: 222, b: 128, alpha: 1 },
      { r: 250, g: 204, b: 21, alpha: 1 },
      { r: 192, g: 132, b: 252, alpha: 1 },
    ];
    let cIdx = 0;
    for (const eq of plan.edaRuleSync.equalLengthGroupsToCreate || []) {
      try {
        const ok = await eda.pcb_Drc.createEqualLengthNetGroup(eq.name, eq.nets, palette[cIdx++ % palette.length]);
        if (ok) eqGroupsCreated++;
      } catch {}
    }
  }

  if (groupOpened && typeof eda.pcb_Document.commitCommandGroup === 'function') {
    await eda.pcb_Document.commitCommandGroup();
    groupOpened = false;
  }
} catch (err) {
  if (groupOpened && typeof eda.pcb_Document.rollbackCommandGroup === 'function') {
    await eda.pcb_Document.rollbackCommandGroup().catch(() => {});
  }
  throw err;
}

let saved = false;
if (saveDoc) {
  saved = Boolean(await eda.pcb_Document.save());
}

let postDrcPassed = true;
const postDrcViolations = [];
if (verifyDrc) {
  try {
    const drcRes = await eda.pcb_Drc.checkDetailed({ includeGroups: false });
    const items = drcRes?.violations || drcRes?.errors || [];
    for (const v of items) {
      postDrcViolations.push({
        ruleName: String(v.ruleName || v.type || 'DRC'),
        severity: String(v.severity || 'error').toLowerCase() === 'warning' ? 'warning' : 'error',
        message: String(v.message || v.description || JSON.stringify(v)),
        net: v.net ? String(v.net) : undefined,
        layer: v.layer !== undefined ? Number(v.layer) : undefined,
        x: v.x !== undefined ? Number(v.x) : undefined,
        y: v.y !== undefined ? Number(v.y) : undefined,
      });
    }
    postDrcPassed = postDrcViolations.filter((v) => v.severity === 'error').length === 0;
  } catch (e) {
    // Fallback to pcb_Drc.check() boolean check
    try {
      const ok = await eda.pcb_Drc.check(false, false);
      postDrcPassed = Boolean(ok);
    } catch {
      postDrcPassed = false;
    }
  }
}

return {
  appliedTracksDeleted: deletedCount,
  appliedSegmentsCreated: createdCount,
  diffPairsCreated,
  equalLengthGroupsCreated,
  saved,
  postDrcPassed,
  postDrcViolations,
};
`;

/**
 * Transactionally apply a DdrTuningPlan to a live JLCEDA Pro session or `.eprj3` project,
 * verify native DRC, and re-extract the post-tuning PcbSnapshot for closed-loop comparison.
 */
export async function applyTuningPlanToLivePcb(options: {
  plan: DdrTuningPlan;
  driver?: EdaCliDriver;
  sessionId?: string;
  projectPath?: string;
  headless?: boolean;
  syncRules?: boolean;
  saveDoc?: boolean;
  verifyDrc?: boolean;
  reExtractAfter?: boolean;
}): Promise<WritebackResult> {
  const driver = options.driver ?? (await EdaCliDriver.create());
  let sessionId = options.sessionId;
  let ownedSession = false;

  if (!sessionId) {
    if (!options.projectPath) {
      throw new Error('Either sessionId or projectPath must be provided for live writeback');
    }
    const opened = await driver.openSession(options.projectPath, options.headless ?? true);
    sessionId = opened.sessionId;
    ownedSession = true;
  }

  try {
    // Ensure PCB doc is open first (handled if already open; otherwise open first PCB)
    const result = await driver.invoke<WritebackResult>(
      sessionId,
      APPLY_TUNING_PLAN_JS,
      {
        plan: options.plan,
        syncRules: options.syncRules ?? true,
        saveDoc: options.saveDoc ?? true,
        verifyDrc: options.verifyDrc ?? true,
      },
      120000,
    );

    if (options.reExtractAfter ?? true) {
      result.afterSnapshot = await driver.invoke<PcbSnapshot>(
        sessionId,
        EXTRACT_PCB_SNAPSHOT_JS,
        undefined,
        90000,
      );
    }

    return result;
  } finally {
    if (ownedSession && sessionId) {
      await driver.closeSession(sessionId).catch(() => {});
    }
  }
}
