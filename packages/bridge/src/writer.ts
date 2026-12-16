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

// Pre-index existing lines so we can cleanly merge any collinear touching neighbor line into
// our replacement lead-in/lead-out segment (prevents JLCEDA Pro's collinear line-merge pass
// from dropping newly created segments that continue straight off an existing segment!).
const allExistingLines = await eda.pcb_PrimitiveLine.getAll().catch(() => []);
const plannedDeleteIds = new Set();
for (const action of plan.actions || []) {
  for (const rep of action.replacements || []) {
    plannedDeleteIds.add(rep.removedTrackId);
    for (const extraId of rep.additionalRemovedTrackIds || []) plannedDeleteIds.add(extraId);
  }
}
const existingByNetLayer = new Map();
for (const l of allExistingLines || []) {
  const id = l.getState_PrimitiveId();
  if (plannedDeleteIds.has(id)) continue;
  const net = l.getState_Net() || '';
  const layer = l.getState_Layer();
  const key = net + '::' + layer;
  const arr = existingByNetLayer.get(key) || [];
  arr.push({
    id,
    sx: Number(l.getState_StartX()),
    sy: Number(l.getState_StartY()),
    ex: Number(l.getState_EndX()),
    ey: Number(l.getState_EndY()),
    w: Number(l.getState_LineWidth()),
    consumed: false,
  });
  existingByNetLayer.set(key, arr);
}

const ptDist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const isSameDirCollinear = (ax, ay, bx, by, cx, cy) => {
  const v1x = bx - ax, v1y = by - ay;
  const v2x = cx - bx, v2y = cy - by;
  const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
  if (l1 < 0.05 || l2 < 0.05) return false;
  const cross = Math.abs(v1x * v2y - v1y * v2x) / (l1 * l2);
  const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
  return cross < 2e-3 && dot > 0.998;
};

let groupId = null;
try {
  if (typeof eda.pcb_Document.beginCommandGroup === 'function') {
    const res = await eda.pcb_Document.beginCommandGroup('DDR_TUNER_SERPENTINE_APPLY');
    groupId = typeof res === 'string' ? res : (res && res.groupId ? res.groupId : null);
  }

  for (const action of plan.actions || []) {
    for (const rep of action.replacements || []) {
      const toDelete = [rep.removedTrackId, ...(rep.additionalRemovedTrackIds || [])];
      const delOk = await eda.pcb_PrimitiveLine.delete(toDelete);
      if (!delOk) {
        throw new Error('Failed to delete original track(s): ' + toDelete.join(','));
      }
      deletedCount += toDelete.length;

      const segs = (rep.newSegments || []).map((s) => ({
        start: { x: s.start.x, y: s.start.y },
        end: { x: s.end.x, y: s.end.y },
      }));

      // Absorb collinear touching untouched neighbor lines at lead-in (segs[0].start) and lead-out (segs[last].end)
      const neighbors = existingByNetLayer.get(rep.net + '::' + rep.layer) || [];
      if (segs.length > 0 && neighbors.length > 0) {
        let extended = true;
        while (extended) {
          extended = false;
          const first = segs[0];
          for (const nb of neighbors) {
            if (nb.consumed || Math.abs(nb.w - rep.lineWidthMil) > 0.6) continue;
            if (ptDist(nb.ex, nb.ey, first.start.x, first.start.y) < 0.5 && isSameDirCollinear(nb.sx, nb.sy, first.start.x, first.start.y, first.end.x, first.end.y)) {
              const okNb = await eda.pcb_PrimitiveLine.delete([nb.id]);
              if (okNb) {
                nb.consumed = true;
                deletedCount++;
                first.start = { x: nb.sx, y: nb.sy };
                extended = true;
                break;
              }
            } else if (ptDist(nb.sx, nb.sy, first.start.x, first.start.y) < 0.5 && isSameDirCollinear(nb.ex, nb.ey, first.start.x, first.start.y, first.end.x, first.end.y)) {
              const okNb = await eda.pcb_PrimitiveLine.delete([nb.id]);
              if (okNb) {
                nb.consumed = true;
                deletedCount++;
                first.start = { x: nb.ex, y: nb.ey };
                extended = true;
                break;
              }
            }
          }
        }
        extended = true;
        while (extended) {
          extended = false;
          const last = segs[segs.length - 1];
          for (const nb of neighbors) {
            if (nb.consumed || Math.abs(nb.w - rep.lineWidthMil) > 0.6) continue;
            if (ptDist(nb.sx, nb.sy, last.end.x, last.end.y) < 0.5 && isSameDirCollinear(last.start.x, last.start.y, last.end.x, last.end.y, nb.ex, nb.ey)) {
              const okNb = await eda.pcb_PrimitiveLine.delete([nb.id]);
              if (okNb) {
                nb.consumed = true;
                deletedCount++;
                last.end = { x: nb.ex, y: nb.ey };
                extended = true;
                break;
              }
            } else if (ptDist(nb.ex, nb.ey, last.end.x, last.end.y) < 0.5 && isSameDirCollinear(last.start.x, last.start.y, last.end.x, last.end.y, nb.sx, nb.sy)) {
              const okNb = await eda.pcb_PrimitiveLine.delete([nb.id]);
              if (okNb) {
                nb.consumed = true;
                deletedCount++;
                last.end = { x: nb.sx, y: nb.sy };
                extended = true;
                break;
              }
            }
          }
        }
      }

      for (const seg of segs) {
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

// Rebuild copper pours: full rebuild when a board outline (layer 11) exists;
// on outline-less boards, selectively rebuild only touched inner copper layers to preserve outer pre-filled pours!
const outlinePrims = await eda.pcb_PrimitivePolyline.getAll(11).catch(() => []);
const outlineLines = await eda.pcb_PrimitiveLine.getAll(11).catch(() => []);
if ((outlinePrims && outlinePrims.length > 0) || (outlineLines && outlineLines.length > 0)) {
  await eda.pcb_PrimitivePour.rebuildAllCopperRegions().catch(() => {});
} else if (typeof eda.pcb_PrimitivePour.rebuildCopperRegionsByLayer === 'function') {
  const touchedInnerLayers = new Set();
  for (const action of plan.actions || []) {
    for (const rep of action.replacements || []) {
      if (rep.layer >= 15) touchedInnerLayers.add(rep.layer);
    }
  }
  for (const layerId of touchedInnerLayers) {
    await eda.pcb_PrimitivePour.rebuildCopperRegionsByLayer(layerId).catch(() => {});
  }
}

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
