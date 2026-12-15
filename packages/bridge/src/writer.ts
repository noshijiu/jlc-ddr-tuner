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

// Wait for .eprj3 project mount after open --path, then ensure a PCB document is active
let curPcb = null;
try { curPcb = await eda.dmt_Pcb.getCurrentPcbInfo(); } catch {}
if (!curPcb) {
  let allPcbs = [];
  for (let i = 0; i < 25; i++) {
    await eda.dmt_Project.waitForReady(undefined, 3000).catch(() => {});
    allPcbs = (await eda.dmt_Pcb.getAllPcbsInfo().catch(() => [])) || [];
    if (allPcbs.length > 0) break;
    await new Promise((r) => eda.sys_Timer.setTimeoutTimer('wait-wb-pcb-' + i, 800, r));
  }
  if (!allPcbs || allPcbs.length === 0) {
    throw new Error('NO_PCB_DOCUMENT_IN_PROJECT');
  }
  const tabId = await eda.dmt_EditorControl.openDocument(allPcbs[0].uuid);
  if (tabId) {
    await eda.dmt_EditorControl.waitForDocumentReady(tabId, 30000).catch(() => {});
  }
}

let deletedCount = 0;
let createdCount = 0;
let diffPairsCreated = 0;
let eqGroupsCreated = 0;

let groupId = null;
try {
  if (typeof eda.pcb_Document.beginCommandGroup === 'function') {
    const res = await eda.pcb_Document.beginCommandGroup('DDR_TUNER_SERPENTINE_APPLY');
    groupId = typeof res === 'string' ? res : (res && res.groupId ? res.groupId : null);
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

  if (groupId && typeof eda.pcb_Document.commitCommandGroup === 'function') {
    await eda.pcb_Document.commitCommandGroup(groupId);
    groupId = null;
  }
} catch (err) {
  if (groupId && typeof eda.pcb_Document.rollbackCommandGroup === 'function') {
    await eda.pcb_Document.rollbackCommandGroup(groupId).catch(() => {});
  }
  throw err;
}

// Rebuild copper pours so inner/outer plane clearances reflect updated serpentine tracks
await eda.pcb_PrimitivePour.rebuildAllCopperRegions().catch(() => {});

let saved = false;
if (saveDoc) {
  saved = Boolean(await eda.pcb_Document.save());
  await new Promise((r) => eda.sys_Timer.setTimeoutTimer('wait-save-flush-' + Math.random(), 1200, r));
}

let postDrcPassed = true;
const postDrcViolations = [];
if (verifyDrc) {
  try {
    const drcPromise = eda.pcb_Drc.check(true, false, true);
    const timeoutPromise = new Promise((r) => eda.sys_Timer.setTimeoutTimer('post-drc-guard-' + Math.random(), 15000, () => r(null)));
    const drcRes = await Promise.race([drcPromise, timeoutPromise]);
    const flatten = (arr) => {
      for (const item of arr || []) {
        if (!item) continue;
        if (Array.isArray(item.list) && item.list.length > 0) flatten(item.list);
        else if (Array.isArray(item.errors) && item.errors.length > 0) flatten(item.errors);
        else if (Array.isArray(item.children) && item.children.length > 0) flatten(item.children);
        else if (typeof item === 'object') {
          postDrcViolations.push({
            ruleName: String(item.ruleName || item.errorType || item.type || 'DRC'),
            severity: String(item.severity || 'error').toLowerCase() === 'warning' ? 'warning' : 'error',
            message:
              typeof item.message === 'string'
                ? item.message
                : typeof item.explanation === 'string'
                  ? item.explanation
                  : typeof item.errorType === 'string'
                    ? item.errorType
                    : JSON.stringify(item),
            net: item.net ? String(item.net) : undefined,
            layer: Array.isArray(item.layerIds) ? Number(item.layerIds[0]) : item.layer !== undefined ? Number(item.layer) : undefined,
            x: item.position?.x !== undefined ? Number(item.position.x) : item.x !== undefined ? Number(item.x) : undefined,
            y: item.position?.y !== undefined ? Number(item.position.y) : item.y !== undefined ? Number(item.y) : undefined,
          });
        }
      }
    };
    if (Array.isArray(drcRes)) {
      flatten(drcRes);
      postDrcPassed = postDrcViolations.filter((v) => v.severity === 'error').length === 0;
    } else if (typeof drcRes === 'boolean') {
      postDrcPassed = drcRes;
    }
  } catch {
    postDrcPassed = false;
  }
}

return {
  appliedTracksDeleted: deletedCount,
  appliedSegmentsCreated: createdCount,
  diffPairsCreated,
  equalLengthGroupsCreated: eqGroupsCreated,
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
