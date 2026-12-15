import fs from 'node:fs';
import type { PcbSnapshot } from '@jlc-ddr-tuner/core';
import { EdaCliDriver, normalizeEdaPath } from './cli.js';

/**
 * In-editor JavaScript payload that extracts a complete PcbSnapshot from the currently open
 * PCB document inside JLCEDA Pro (or opens the project's first PCB automatically if none is active).
 */
export const EXTRACT_PCB_SNAPSHOT_JS = `
const MM_TO_MIL = 1 / 0.0254;

function polygonToPoints(polyObj) {
  if (!polyObj) return [];
  try {
    if (typeof polyObj.discretize === 'function') {
      const d = polyObj.discretize();
      if (Array.isArray(d) && d.length >= 3) {
        if (typeof d[0] === 'number') {
          const pts = [];
          for (let i = 0; i + 1 < d.length; i += 2) pts.push({ x: d[i], y: d[i + 1] });
          return pts;
        }
        if (Array.isArray(d[0]) && d[0].length >= 2) {
          return d.map((p) => ({ x: Number(p[0]), y: Number(p[1]) }));
        }
        if (typeof d[0] === 'object' && d[0] !== null && 'x' in d[0]) {
          return d.map((p) => ({ x: Number(p.x), y: Number(p.y) }));
        }
      }
    }
  } catch {}
  try {
    const src = typeof polyObj.getSource === 'function' ? polyObj.getSource() : polyObj;
    const flat = Array.isArray(src) ? (Array.isArray(src[0]) ? src[0] : src) : [];
    if (flat[0] === 'R' && flat.length >= 5) {
      const x = Number(flat[1]), y = Number(flat[2]), w = Number(flat[3]), h = Number(flat[4]);
      return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
    }
    const pts = [];
    let i = 0;
    while (i < flat.length) {
      if (typeof flat[i] === 'string') { i++; continue; }
      if (i + 1 < flat.length && typeof flat[i] === 'number' && typeof flat[i + 1] === 'number') {
        pts.push({ x: flat[i], y: flat[i + 1] });
        i += 2;
      } else {
        i++;
      }
    }
    return pts;
  } catch {
    return [];
  }
}

// Wait for .eprj3 project mount after open --path, then ensure a PCB document is active
let pcbInfo = null;
try {
  pcbInfo = await eda.dmt_Pcb.getCurrentPcbInfo();
} catch {}

if (!pcbInfo) {
  let allPcbs = [];
  for (let i = 0; i < 25; i++) {
    await eda.dmt_Project.waitForReady(undefined, 3000).catch(() => {});
    allPcbs = (await eda.dmt_Pcb.getAllPcbsInfo().catch(() => [])) || [];
    if (allPcbs.length > 0) break;
    await new Promise((r) => eda.sys_Timer.setTimeoutTimer('wait-pcb-' + i, 800, r));
  }
  if (!allPcbs || allPcbs.length === 0) {
    throw new Error('NO_PCB_DOCUMENT_IN_PROJECT');
  }
  const targetPcb = allPcbs[0];
  const tabId = await eda.dmt_EditorControl.openDocument(targetPcb.uuid);
  if (tabId) {
    await eda.dmt_EditorControl.waitForDocumentReady(tabId, 30000).catch(() => {});
  }
  pcbInfo = await eda.dmt_Pcb.getCurrentPcbInfo().catch(() => targetPcb);
}

const projectInfo = await eda.dmt_Project.getCurrentProjectInfo().catch(() => null);
const editorVersion = (() => {
  try { return eda.sys_Environment.getEditorCurrentVersion(); } catch { return 'unknown'; }
})();

// 1. Physical stackup
let stackup = { layers: [], totalThicknessMil: 62.99 };
try {
  const rawStack = await eda.pcb_Layer.getStackup();
  if (rawStack && Array.isArray(rawStack.layers) && rawStack.layers.length > 0) {
    const scale = String(rawStack.unit || '').toLowerCase() === 'mm' ? MM_TO_MIL : 1;
    stackup = {
      totalThicknessMil: Number(((rawStack.totalThickness || 1.6) * scale).toFixed(3)),
      layers: rawStack.layers.map((l) => ({
        layerId: Number(l.layerId),
        layerName: String(l.layerName || ('L' + l.layerId)),
        layerType: String(l.layerType || 'SIGNAL'),
        kind: l.kind === 'copper' || l.kind === 'dielectric' ? l.kind : 'other',
        material: String(l.material || ''),
        thicknessMil: Number(((Number(l.thickness) || 0) * scale).toFixed(3)),
        permittivity: Number(l.permittivity) || 4.2,
        lossTangent: Number(l.lossTangent) || 0.02,
        zIndex: Number(l.zIndex) || 0,
      })),
    };
  }
} catch {}

// 2. Board outline (Layer 11 = BOARD_OUTLINE)
let boardOutline = undefined;
try {
  const outlinePolys = await eda.pcb_PrimitivePolyline.getAll(undefined, 11);
  if (Array.isArray(outlinePolys) && outlinePolys.length > 0) {
    const pts = polygonToPoints(outlinePolys[0].getState_Polygon());
    if (pts.length >= 3) boardOutline = { points: pts };
  }
} catch {}

// 3. Tracks (Lines + Arcs)
const tracks = [];
const rawLines = await eda.pcb_PrimitiveLine.getAll().catch(() => []);
for (const l of rawLines || []) {
  const layer = Number(l.getState_Layer());
  // Only include copper layers (TOP=1, BOTTOM=2, INNER_1..30 = 15..44)
  if (layer !== 1 && layer !== 2 && !(layer >= 15 && layer <= 44)) continue;
  tracks.push({
    id: String(l.getState_PrimitiveId()),
    net: String(l.getState_Net() || ''),
    layer,
    start: { x: Number(l.getState_StartX()), y: Number(l.getState_StartY()) },
    end: { x: Number(l.getState_EndX()), y: Number(l.getState_EndY()) },
    width: Number(l.getState_LineWidth()) || 6,
    locked: Boolean(l.getState_PrimitiveLock()),
  });
}

const rawArcs = await eda.pcb_PrimitiveArc.getAll().catch(() => []);
for (const a of rawArcs || []) {
  const layer = Number(a.getState_Layer());
  if (layer !== 1 && layer !== 2 && !(layer >= 15 && layer <= 44)) continue;
  const sx = Number(a.getState_StartX());
  const sy = Number(a.getState_StartY());
  const ex = Number(a.getState_EndX());
  const ey = Number(a.getState_EndY());
  const angleDeg = Math.abs(Number(a.getState_ArcAngle?.() || 0));
  const chord = Math.hypot(ex - sx, ey - sy);
  let arcLen = chord;
  if (angleDeg > 0.5 && angleDeg < 359.5) {
    const rad = (angleDeg * Math.PI) / 180;
    const sinHalf = Math.sin(rad / 2);
    if (sinHalf > 1e-4) arcLen = (chord / (2 * sinHalf)) * rad;
  }
  tracks.push({
    id: String(a.getState_PrimitiveId()),
    net: String(a.getState_Net() || ''),
    layer,
    start: { x: sx, y: sy },
    end: { x: ex, y: ey },
    width: Number(a.getState_LineWidth()) || 6,
    locked: Boolean(a.getState_PrimitiveLock()),
    isArc: true,
    arcLengthMil: Number(arcLen.toFixed(2)),
  });
}

// 4. Vias
const vias = [];
const rawVias = await eda.pcb_PrimitiveVia.getAll().catch(() => []);
for (const v of rawVias || []) {
  vias.push({
    id: String(v.getState_PrimitiveId()),
    net: String(v.getState_Net() || ''),
    x: Number(v.getState_X()),
    y: Number(v.getState_Y()),
    holeDiameter: Number(v.getState_HoleDiameter()) || 12,
    diameter: Number(v.getState_Diameter()) || 24,
    locked: Boolean(v.getState_PrimitiveLock()),
  });
}

// 5. Components & Pads (deduplicated)
const components = [];
const padMap = new Map();

const extractPadSize = (padShape) => {
  if (Array.isArray(padShape) && padShape.length >= 3) {
    return { w: Number(padShape[1]) || 24, h: Number(padShape[2]) || 24 };
  }
  return { w: 24, h: 24 };
};

const rawComps = await eda.pcb_PrimitiveComponent.getAll().catch(() => []);
for (const c of rawComps || []) {
  const cid = String(c.getState_PrimitiveId());
  const designator = String(c.getState_Designator() || cid);
  const otherProps = c.getState_OtherProperty?.() || {};
  const value = String(otherProps.Value || otherProps.value || otherProps['Resistance'] || '');
  components.push({
    id: cid,
    designator,
    name: String(c.getState_Name() || designator),
    layer: Number(c.getState_Layer()) || 1,
    x: Number(c.getState_X()) || 0,
    y: Number(c.getState_Y()) || 0,
    rotation: Number(c.getState_Rotation()) || 0,
    value: value || undefined,
  });

  try {
    const pins = await c.getAllPins();
    for (const p of pins || []) {
      const pid = String(p.getState_PrimitiveId());
      const sz = extractPadSize(p.getState_Pad?.());
      padMap.set(pid, {
        id: pid,
        net: String(p.getState_Net() || ''),
        layer: Number(p.getState_Layer()) || 1,
        x: Number(p.getState_X()),
        y: Number(p.getState_Y()),
        width: sz.w,
        height: sz.h,
        padNumber: String(p.getState_PadNumber?.() || ''),
        componentId: cid,
        componentDesignator: designator,
      });
    }
  } catch {}
}

// Also read standalone pads (used in benchmark boards or test points; infer designator from padNumber prefix like "U1:A1" if present)
const rawPads = await eda.pcb_PrimitivePad.getAll().catch(() => []);
for (const p of rawPads || []) {
  const pid = String(p.getState_PrimitiveId());
  if (padMap.has(pid)) continue;
  const rawNum = String(p.getState_PadNumber?.() || '');
  let compDes = undefined;
  let padNum = rawNum;
  if (rawNum.includes(':')) {
    const idx = rawNum.indexOf(':');
    compDes = rawNum.slice(0, idx);
    padNum = rawNum.slice(idx + 1);
  }
  const sz = extractPadSize(p.getState_Pad?.());
  padMap.set(pid, {
    id: pid,
    net: String(p.getState_Net() || ''),
    layer: Number(p.getState_Layer()) || 1,
    x: Number(p.getState_X()),
    y: Number(p.getState_Y()),
    width: sz.w,
    height: sz.h,
    padNumber: padNum,
    componentDesignator: compDes,
  });
}

// Reconstruct virtual component entries if standalone pads carry designator prefixes (e.g. U1:A1, R1:1)
const existingDes = new Set(components.map((c) => c.designator));
const groupedPads = new Map();
for (const pad of padMap.values()) {
  if (!pad.componentDesignator || existingDes.has(pad.componentDesignator)) continue;
  const arr = groupedPads.get(pad.componentDesignator) || [];
  arr.push(pad);
  groupedPads.set(pad.componentDesignator, arr);
}

// Check silkscreen annotations for optional component metadata like "@META:U1=controller|STM32MP157"
const metaMap = new Map();
const rawStrings = await eda.pcb_PrimitiveString.getAll().catch(() => []);
for (const s of rawStrings || []) {
  const txt = String(s.getState_Text?.() || '');
  const m = txt.match(/^@DDR_COMP:([^=]+)=([^|]+)\\|([^|]*)\\|?(.*)$/);
  if (m) {
    metaMap.set(m[1], { role: m[2], name: m[3], value: m[4] || undefined });
  }
}

for (const [des, list] of groupedPads.entries()) {
  const avgX = list.reduce((s, p) => s + p.x, 0) / list.length;
  const avgY = list.reduce((s, p) => s + p.y, 0) / list.length;
  const meta = metaMap.get(des);
  components.push({
    id: 'vcomp_' + des,
    designator: des,
    name: meta?.name || des,
    role: meta?.role || undefined,
    value: meta?.value || undefined,
    layer: list[0]?.layer || 1,
    x: Number(avgX.toFixed(1)),
    y: Number(avgY.toFixed(1)),
    rotation: 0,
  });
}

// 6. Copper pours & keepout regions
const pours = [];
const rawPours = await eda.pcb_PrimitivePour.getAll().catch(() => []);
for (const pr of rawPours || []) {
  const pts = polygonToPoints(pr.getState_ComplexPolygon?.());
  if (pts.length >= 3) {
    pours.push({
      id: String(pr.getState_PrimitiveId()),
      net: String(pr.getState_Net() || ''),
      layer: Number(pr.getState_Layer()),
      name: String(pr.getState_PourName?.() || ''),
      polygon: { points: pts },
    });
  }
}

const keepouts = [];
const rawRegions = await eda.pcb_PrimitiveRegion.getAll().catch(() => []);
for (const reg of rawRegions || []) {
  const pts = polygonToPoints(reg.getState_ComplexPolygon?.());
  if (pts.length >= 3) {
    keepouts.push({
      id: String(reg.getState_PrimitiveId()),
      layer: Number(reg.getState_Layer()),
      name: String(reg.getState_RegionName?.() || ''),
      ruleTypes: Array.isArray(reg.getState_RuleType?.()) ? reg.getState_RuleType() : [],
      polygon: { points: pts },
    });
  }
}

// 7. Existing Diff Pairs & Equal Length Groups
const existingDiffPairs = [];
try {
  const dps = await eda.pcb_Drc.getAllDifferentialPairs();
  for (const dp of dps || []) {
    existingDiffPairs.push({
      name: String(dp.name || dp.differentialPairName || ''),
      positiveNet: String(dp.positiveNet || dp.positive || ''),
      negativeNet: String(dp.negativeNet || dp.negative || ''),
    });
  }
} catch {}

const existingEqualLengthGroups = [];
try {
  const eqs = await eda.pcb_Drc.getAllEqualLengthNetGroups();
  for (const eq of eqs || []) {
    existingEqualLengthGroups.push({
      name: String(eq.name || eq.equalLengthNetGroupName || ''),
      nets: Array.isArray(eq.nets) ? eq.nets.map(String) : [],
    });
  }
} catch {}

// 8. Native DRC check via pcb_Drc.check(true, false, true) with 15s race guard
const existingDrcViolations = [];
try {
  const drcPromise = eda.pcb_Drc.check(true, false, true);
  const timeoutPromise = new Promise((r) => eda.sys_Timer.setTimeoutTimer('drc-guard-' + Math.random(), 15000, () => r(null)));
  const drcRes = await Promise.race([drcPromise, timeoutPromise]);
  const flatten = (arr) => {
    for (const item of arr || []) {
      if (!item) continue;
      if (Array.isArray(item.list) && item.list.length > 0) {
        flatten(item.list);
      } else if (Array.isArray(item.errors) && item.errors.length > 0) {
        flatten(item.errors);
      } else if (Array.isArray(item.children) && item.children.length > 0) {
        flatten(item.children);
      } else if (typeof item === 'object') {
        existingDrcViolations.push({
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
  }
} catch {}

return {
  projectName: String(projectInfo?.friendlyName || projectInfo?.name || pcbInfo?.name || 'JLCEDA-PCB'),
  boardName: String(pcbInfo?.name || 'PCB1'),
  extractedAt: new Date().toISOString(),
  editorVersion,
  boardOutline,
  stackup,
  tracks,
  vias,
  pads: Array.from(padMap.values()),
  components,
  pours,
  keepouts,
  existingDiffPairs,
  existingEqualLengthGroups,
  existingDrcViolations,
};
`;

/**
 * Extract a live PcbSnapshot from a running JLCEDA Pro session or a `.eprj3` / `.epro` project path.
 * Automatically opens & closes a headless CLI session when given a project path.
 */
export async function extractLivePcbSnapshot(options: {
  driver?: EdaCliDriver;
  sessionId?: string;
  projectPath?: string;
  headless?: boolean;
}): Promise<{ snapshot: PcbSnapshot; sessionId?: string }> {
  const driver = options.driver ?? (await EdaCliDriver.create());

  if (options.sessionId) {
    const snapshot = await driver.invoke<PcbSnapshot>(
      options.sessionId,
      EXTRACT_PCB_SNAPSHOT_JS,
    );
    return { snapshot, sessionId: options.sessionId };
  }

  if (!options.projectPath) {
    throw new Error('Either sessionId or projectPath must be provided');
  }

  const session = await driver.openSession(options.projectPath, options.headless ?? true);
  try {
    const snapshot = await driver.invoke<PcbSnapshot>(
      session.sessionId,
      EXTRACT_PCB_SNAPSHOT_JS,
    );
    snapshot.sourcePath = normalizeEdaPath(options.projectPath);
    return { snapshot };
  } finally {
    await driver.closeSession(session.sessionId).catch(() => {});
  }
}

export function loadSnapshotFromFile(filePath: string): PcbSnapshot {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as PcbSnapshot;
}

export function saveSnapshotToFile(filePath: string, snapshot: PcbSnapshot): void {
  fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), 'utf8');
}
