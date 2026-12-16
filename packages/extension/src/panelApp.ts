/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  applyTuningPlanToSnapshot,
  auditDdrPcb,
  compareAuditReports,
  generateHtmlReport,
  planDdrTuning,
  type AuditComparison,
  type DdrAuditReport,
  type DdrStandard,
  type DdrTuningPlan,
  type PcbSnapshot,
} from '@jlc-ddr-tuner/core';

declare const eda: any;

const MM_TO_MIL = 1 / 0.0254;

function polygonToPoints(polyObj: any): Array<{ x: number; y: number }> {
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
          return d.map((p: any) => ({ x: Number(p[0]), y: Number(p[1]) }));
        }
        if (typeof d[0] === 'object' && d[0] !== null && 'x' in d[0]) {
          return d.map((p: any) => ({ x: Number(p.x), y: Number(p.y) }));
        }
      }
    }
  } catch {
    // ignore
  }
  try {
    const src = typeof polyObj.getSource === 'function' ? polyObj.getSource() : polyObj;
    const flat = Array.isArray(src) ? (Array.isArray(src[0]) ? src[0] : src) : [];
    if (flat[0] === 'R' && flat.length >= 5) {
      const x = Number(flat[1]);
      const y = Number(flat[2]);
      const w = Number(flat[3]);
      const h = Number(flat[4]);
      return [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x, y: y + h },
      ];
    }
    const pts = [];
    let i = 0;
    while (i < flat.length) {
      if (typeof flat[i] === 'string') {
        i++;
        continue;
      }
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

async function extractCurrentPcbSnapshot(): Promise<PcbSnapshot> {
  const projectInfo = await eda.dmt_Project.getCurrentProjectInfo().catch(() => null);
  const pcbInfo = await eda.dmt_Pcb.getCurrentPcbInfo().catch(() => null);

  let stackup: PcbSnapshot['stackup'] = { layers: [], totalThicknessMil: 62.99 };
  try {
    const rawStack = await eda.pcb_Layer.getStackup();
    if (rawStack && Array.isArray(rawStack.layers) && rawStack.layers.length > 0) {
      const scale = String(rawStack.unit || '').toLowerCase() === 'mm' ? MM_TO_MIL : 1;
      stackup = {
        totalThicknessMil: Number(((rawStack.totalThickness || 1.6) * scale).toFixed(3)),
        layers: rawStack.layers.map((l: any) => ({
          layerId: Number(l.layerId),
          layerName: String(l.layerName || `L${l.layerId}`),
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
  } catch {
    // fallback defaults handled by core
  }

  let boardOutline: PcbSnapshot['boardOutline'];
  try {
    const polys = await eda.pcb_PrimitivePolyline.getAll(undefined, 11);
    if (Array.isArray(polys) && polys.length > 0) {
      const pts = polygonToPoints(polys[0].getState_Polygon());
      if (pts.length >= 3) boardOutline = { points: pts };
    }
  } catch {
    // optional
  }

  const tracks: PcbSnapshot['tracks'] = [];
  const rawLines = await eda.pcb_PrimitiveLine.getAll().catch(() => []);
  for (const l of rawLines || []) {
    const layer = Number(l.getState_Layer());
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

  const vias: PcbSnapshot['vias'] = [];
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

  const components: PcbSnapshot['components'] = [];
  const padMap = new Map<string, PcbSnapshot['pads'][number]>();
  const rawComps = await eda.pcb_PrimitiveComponent.getAll().catch(() => []);
  for (const c of rawComps || []) {
    const cid = String(c.getState_PrimitiveId());
    const designator = String(c.getState_Designator() || cid);
    const props = c.getState_OtherProperty?.() || {};
    components.push({
      id: cid,
      designator,
      name: String(c.getState_Name() || designator),
      layer: Number(c.getState_Layer()) || 1,
      x: Number(c.getState_X()) || 0,
      y: Number(c.getState_Y()) || 0,
      rotation: Number(c.getState_Rotation()) || 0,
      value: props.Value ? String(props.Value) : undefined,
    });
    try {
      const pins = await c.getAllPins();
      for (const p of pins || []) {
        const pid = String(p.getState_PrimitiveId());
        const shape = p.getState_Pad?.();
        padMap.set(pid, {
          id: pid,
          net: String(p.getState_Net() || ''),
          layer: Number(p.getState_Layer()) || 1,
          x: Number(p.getState_X()),
          y: Number(p.getState_Y()),
          width: Array.isArray(shape) ? Number(shape[1]) || 24 : 24,
          height: Array.isArray(shape) ? Number(shape[2]) || 24 : 24,
          padNumber: String(p.getState_PadNumber?.() || ''),
          componentId: cid,
          componentDesignator: designator,
        });
      }
    } catch {
      // ignore
    }
  }

  const rawPads = await eda.pcb_PrimitivePad.getAll().catch(() => []);
  for (const p of rawPads || []) {
    const pid = String(p.getState_PrimitiveId());
    if (padMap.has(pid)) continue;
    const rawNum = String(p.getState_PadNumber?.() || '');
    const sep = rawNum.indexOf(':');
    const shape = p.getState_Pad?.();
    padMap.set(pid, {
      id: pid,
      net: String(p.getState_Net() || ''),
      layer: Number(p.getState_Layer()) || 1,
      x: Number(p.getState_X()),
      y: Number(p.getState_Y()),
      width: Array.isArray(shape) ? Number(shape[1]) || 24 : 24,
      height: Array.isArray(shape) ? Number(shape[2]) || 24 : 24,
      padNumber: sep >= 0 ? rawNum.slice(sep + 1) : rawNum,
      componentDesignator: sep >= 0 ? rawNum.slice(0, sep) : undefined,
    });
  }

  // Reconstruct virtual component entries for standalone benchmark pads
  const existingDes = new Set(components.map((c) => c.designator));
  const grouped = new Map<string, PcbSnapshot['pads']>();
  for (const pad of padMap.values()) {
    if (!pad.componentDesignator || existingDes.has(pad.componentDesignator)) continue;
    const arr = grouped.get(pad.componentDesignator) ?? [];
    arr.push(pad);
    grouped.set(pad.componentDesignator, arr);
  }
  const metaMap = new Map<string, { role?: any; name?: string; value?: string }>();
  const rawStrings = await eda.pcb_PrimitiveString.getAll().catch(() => []);
  for (const s of rawStrings || []) {
    const txt = String(s.getState_Text?.() || '');
    const m = txt.match(/^@DDR_COMP:([^=]+)=([^|]+)\|([^|]*)\|?(.*)$/);
    if (m) metaMap.set(m[1], { role: m[2], name: m[3], value: m[4] || undefined });
  }
  for (const [des, list] of grouped.entries()) {
    const meta = metaMap.get(des);
    components.push({
      id: `vcomp_${des}`,
      designator: des,
      name: meta?.name || des,
      role: meta?.role,
      value: meta?.value,
      layer: list[0]?.layer || 1,
      x: list.reduce((s, p) => s + p.x, 0) / list.length,
      y: list.reduce((s, p) => s + p.y, 0) / list.length,
      rotation: 0,
    });
  }

  const pours: PcbSnapshot['pours'] = [];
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

  const keepouts: PcbSnapshot['keepouts'] = [];
  const rawRegs = await eda.pcb_PrimitiveRegion.getAll().catch(() => []);
  for (const r of rawRegs || []) {
    const pts = polygonToPoints(r.getState_ComplexPolygon?.());
    if (pts.length >= 3) {
      keepouts.push({
        id: String(r.getState_PrimitiveId()),
        layer: Number(r.getState_Layer()),
        name: String(r.getState_RegionName?.() || ''),
        ruleTypes: Array.isArray(r.getState_RuleType?.()) ? r.getState_RuleType() : [],
        polygon: { points: pts },
      });
    }
  }

  return {
    projectName: String(projectInfo?.friendlyName || pcbInfo?.name || 'JLCEDA-PCB'),
    boardName: String(pcbInfo?.name || 'PCB1'),
    extractedAt: new Date().toISOString(),
    boardOutline,
    stackup,
    tracks,
    vias,
    pads: [...padMap.values()],
    components,
    pours,
    keepouts,
  };
}

let state: {
  beforeSnapshot?: PcbSnapshot;
  afterSnapshot?: PcbSnapshot;
  beforeAudit?: DdrAuditReport;
  afterAudit?: DdrAuditReport;
  plan?: DdrTuningPlan;
  comparison?: AuditComparison;
} = {};

function el(id: string): HTMLElement {
  return document.getElementById(id)!;
}

function setStatus(msg: string, kind: 'info' | 'ok' | 'err' = 'info'): void {
  const bar = el('statusBar');
  bar.textContent = msg;
  bar.className = `status status-${kind}`;
}

function getSelectedStandard(): DdrStandard {
  return (el('stdSelect') as HTMLSelectElement).value as DdrStandard;
}

function renderResults(): void {
  const report = state.afterAudit ?? state.beforeAudit;
  if (!report) return;

  el('kpiScore').textContent = `${report.score}/100`;
  el('kpiByteSkew').textContent = `${report.summary.worstIntraByteSkewPs} ps`;
  el('kpiDiffSkew').textContent = `${report.summary.worstDiffSkewPs} ps`;
  el('kpiSplitXtalk').textContent = `${report.summary.referencePlaneViolationCount} / ${report.summary.crosstalkViolationCount}`;

  // Findings list with canvas navigation buttons
  const listEl = el('findingsList');
  if (report.findings.length === 0) {
    listEl.innerHTML = `<div class="empty-ok">✓ 所有 DDR 时序、串扰、跨分割与端接核查全部通过！</div>`;
  } else {
    listEl.innerHTML = report.findings
      .map(
        (f, i) => `
      <div class="finding-card sev-${f.severity}">
        <div class="finding-head">
          <span class="tag tag-${f.severity}">${f.severity.toUpperCase()}</span>
          <strong>${f.title}</strong>
        </div>
        <div class="finding-detail">${f.detail}</div>
        <div class="finding-rec">${f.recommendation}</div>
        <div class="finding-actions">
          ${f.net ? `<button class="mini-btn" data-hl-net="${f.net}">高亮网络 ${f.net}</button>` : ''}
          ${f.location ? `<button class="mini-btn" data-nav-x="${f.location.x}" data-nav-y="${f.location.y}">定位坐标 (${f.location.x.toFixed(0)}, ${f.location.y.toFixed(0)})</button>` : ''}
        </div>
      </div>`,
      )
      .join('');

    listEl.querySelectorAll<HTMLButtonElement>('[data-hl-net]').forEach((btn) => {
      btn.onclick = async () => {
        const net = btn.dataset.hlNet!;
        try {
          await eda.pcb_Net.unhighlightAllNets();
          await eda.pcb_Net.highlightNet(net);
          setStatus(`已在画布高亮网络: ${net}`, 'ok');
        } catch (e) {
          setStatus(`高亮失败: ${String(e)}`, 'err');
        }
      };
    });

    listEl.querySelectorAll<HTMLButtonElement>('[data-nav-x]').forEach((btn) => {
      btn.onclick = async () => {
        const x = Number(btn.dataset.navX);
        const y = Number(btn.dataset.navY);
        try {
          await eda.pcb_Document.navigateToCoordinates(x, y);
          setStatus(`已定位到画布坐标 (${x}, ${y}) mil`, 'ok');
        } catch (e) {
          setStatus(`定位失败: ${String(e)}`, 'err');
        }
      };
    });
  }

  // Tuning plan summary
  const planEl = el('planSummary');
  if (state.plan) {
    const p = state.plan;
    const cmpText = state.comparison
      ? `评分 ${state.beforeAudit!.score} → ${state.afterAudit!.score} (${state.comparison.scoreDelta >= 0 ? '+' : ''}${state.comparison.scoreDelta}) | 字节组偏斜 ${state.beforeAudit!.summary.worstIntraByteSkewPs} → ${state.afterAudit!.summary.worstIntraByteSkewPs} ps`
      : '';
    planEl.innerHTML = `
      <div class="plan-box">
        <div><strong>调优计划：</strong>目标 ${p.summary.totalNetsTargeted} 条网络（完全对齐 ${p.summary.fullyTunedNets}），替换 ${p.summary.totalTracksReplaced} 段，新增 ${p.summary.totalSegmentsAdded} 段 45° 蛇形走线（+${p.summary.totalAddedLengthMil} mil）</div>
        <div style="margin-top:4px;color:#4ade80">${cmpText}</div>
      </div>`;
  } else {
    planEl.innerHTML = '';
  }
}

async function handleScan(): Promise<void> {
  setStatus('正在提取当前 PCB 叠层、走线、过孔、焊盘与参考平面...', 'info');
  try {
    const snap = await extractCurrentPcbSnapshot();
    const std = getSelectedStandard();
    const audit = auditDdrPcb(snap, { standard: std });
    const plan = planDdrTuning(snap, { standard: std });
    const simSnap = applyTuningPlanToSnapshot(snap, plan);
    const simAudit = auditDdrPcb(simSnap, { standard: std });
    const cmp = compareAuditReports(audit, simAudit);

    state = {
      beforeSnapshot: snap,
      afterSnapshot: undefined,
      beforeAudit: audit,
      afterAudit: undefined,
      plan,
      comparison: cmp,
    };
    renderResults();
    setStatus(
      `扫描完成：识别 ${audit.summary.totalDdrNets} 条 DDR 网络 (${audit.detectedTopology.toUpperCase()})，综合评分 ${audit.score}/100，可自动调优 ${plan.summary.totalNetsTargeted} 条网络`,
      'ok',
    );
  } catch (err) {
    setStatus(`扫描失败: ${err instanceof Error ? err.message : String(err)}`, 'err');
  }
}

async function handleApply(): Promise<void> {
  if (!state.plan || !state.beforeSnapshot) {
    await handleScan();
  }
  if (!state.plan || state.plan.summary.totalTracksReplaced === 0) {
    setStatus('当前没有可执行的蛇形绕线替换项。', 'info');
    return;
  }

  setStatus('正在通过原子命令组写回蛇形绕线并同步差分对/等长组规则...', 'info');
  let groupId: string | null = null;
  try {
    // Pre-index existing lines so collinear touching neighbor lines are cleanly merged
    // (prevents JLCEDA Pro's collinear merge pass from dropping segments across save/reload)
    const allExistingLines = await eda.pcb_PrimitiveLine.getAll().catch(() => []);
    const plannedDeleteIds = new Set<string>();
    for (const act of state.plan.actions) {
      for (const rep of act.replacements) {
        plannedDeleteIds.add(rep.removedTrackId);
        for (const extraId of rep.additionalRemovedTrackIds ?? []) plannedDeleteIds.add(extraId);
      }
    }
    const existingByNetLayer = new Map<string, Array<{ id: string; sx: number; sy: number; ex: number; ey: number; w: number; consumed: boolean }>>();
    for (const l of allExistingLines || []) {
      const id = String(l.getState_PrimitiveId());
      if (plannedDeleteIds.has(id)) continue;
      const key = `${String(l.getState_Net() || '')}::${Number(l.getState_Layer())}`;
      const arr = existingByNetLayer.get(key) ?? [];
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
    const ptDist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
    const isSameDirCollinear = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
      const v1x = bx - ax, v1y = by - ay, v2x = cx - bx, v2y = cy - by;
      const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
      if (l1 < 0.05 || l2 < 0.05) return false;
      return Math.abs(v1x * v2y - v1y * v2x) / (l1 * l2) < 2e-3 && (v1x * v2x + v1y * v2y) / (l1 * l2) > 0.998;
    };

    if (typeof eda.pcb_Document.beginCommandGroup === 'function') {
      const res = await eda.pcb_Document.beginCommandGroup('DDR_TUNER_SERPENTINE_APPLY');
      groupId = typeof res === 'string' ? res : res?.groupId ?? null;
    }

    for (const act of state.plan.actions) {
      for (const rep of act.replacements) {
        const toDelete = [rep.removedTrackId, ...(rep.additionalRemovedTrackIds ?? [])];
        await eda.pcb_PrimitiveLine.delete(toDelete);
        const segs = rep.newSegments.map((s) => ({ start: { ...s.start }, end: { ...s.end } }));
        const neighbors = existingByNetLayer.get(`${rep.net}::${rep.layer}`) ?? [];
        if (segs.length > 0 && neighbors.length > 0) {
          let extended = true;
          while (extended) {
            extended = false;
            const first = segs[0];
            for (const nb of neighbors) {
              if (nb.consumed || Math.abs(nb.w - rep.lineWidthMil) > 0.6) continue;
              if (ptDist(nb.ex, nb.ey, first.start.x, first.start.y) < 0.5 && isSameDirCollinear(nb.sx, nb.sy, first.start.x, first.start.y, first.end.x, first.end.y)) {
                if (await eda.pcb_PrimitiveLine.delete([nb.id])) {
                  nb.consumed = true;
                  first.start = { x: nb.sx, y: nb.sy };
                  extended = true;
                  break;
                }
              } else if (ptDist(nb.sx, nb.sy, first.start.x, first.start.y) < 0.5 && isSameDirCollinear(nb.ex, nb.ey, first.start.x, first.start.y, first.end.x, first.end.y)) {
                if (await eda.pcb_PrimitiveLine.delete([nb.id])) {
                  nb.consumed = true;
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
                if (await eda.pcb_PrimitiveLine.delete([nb.id])) {
                  nb.consumed = true;
                  last.end = { x: nb.ex, y: nb.ey };
                  extended = true;
                  break;
                }
              } else if (ptDist(nb.ex, nb.ey, last.end.x, last.end.y) < 0.5 && isSameDirCollinear(last.start.x, last.start.y, last.end.x, last.end.y, nb.sx, nb.sy)) {
                if (await eda.pcb_PrimitiveLine.delete([nb.id])) {
                  nb.consumed = true;
                  last.end = { x: nb.sx, y: nb.sy };
                  extended = true;
                  break;
                }
              }
            }
          }
        }
        for (const seg of segs) {
          await eda.pcb_PrimitiveLine.create(
            rep.net,
            rep.layer,
            seg.start.x,
            seg.start.y,
            seg.end.x,
            seg.end.y,
            rep.lineWidthMil,
            false,
          );
        }
      }
    }

    for (const dp of state.plan.edaRuleSync.diffPairsToCreate) {
      await eda.pcb_Drc.createDifferentialPair(dp.name, dp.positiveNet, dp.negativeNet).catch(() => {});
    }
    for (const eq of state.plan.edaRuleSync.equalLengthGroupsToCreate) {
      await eda.pcb_Drc
        .createEqualLengthNetGroup(eq.name, eq.nets, { r: 34, g: 211, b: 238, alpha: 1 })
        .catch(() => {});
    }

    if (groupId && typeof eda.pcb_Document.commitCommandGroup === 'function') {
      await eda.pcb_Document.commitCommandGroup(groupId);
      groupId = null;
    }

    const outlinePrims = await eda.pcb_PrimitivePolyline.getAll(11).catch(() => []);
    const outlineLines = await eda.pcb_PrimitiveLine.getAll(11).catch(() => []);
    if ((outlinePrims && outlinePrims.length > 0) || (outlineLines && outlineLines.length > 0)) {
      await eda.pcb_PrimitivePour.rebuildAllCopperRegions().catch(() => {});
    } else if (typeof eda.pcb_PrimitivePour.rebuildCopperRegionsByLayer === 'function') {
      const touchedInnerLayers = new Set<number>();
      for (const act of state.plan.actions) {
        for (const rep of act.replacements) {
          if (rep.layer >= 15) touchedInnerLayers.add(rep.layer);
        }
      }
      for (const layerId of touchedInnerLayers) {
        await eda.pcb_PrimitivePour.rebuildCopperRegionsByLayer(layerId).catch(() => {});
      }
    }

    const afterSnap = await extractCurrentPcbSnapshot();
    const afterAudit = auditDdrPcb(afterSnap, { standard: getSelectedStandard() });
    state.afterSnapshot = afterSnap;
    state.afterAudit = afterAudit;
    state.comparison = compareAuditReports(state.beforeAudit!, afterAudit);
    renderResults();
    setStatus(
      `✓ 写回成功！评分 ${state.beforeAudit!.score} → ${afterAudit.score}，字节组最大偏斜 ${state.beforeAudit!.summary.worstIntraByteSkewPs} → ${afterAudit.summary.worstIntraByteSkewPs} ps`,
      'ok',
    );
  } catch (err) {
    if (groupId && typeof eda.pcb_Document.rollbackCommandGroup === 'function') {
      await eda.pcb_Document.rollbackCommandGroup(groupId).catch(() => {});
    }
    setStatus(`写回失败已自动回滚: ${err instanceof Error ? err.message : String(err)}`, 'err');
  }
}

async function handleUndo(): Promise<void> {
  try {
    await eda.pcb_Document.undoLastCommandGroup();
    setStatus('已一键撤销上次蛇形绕线操作，正在重新核查...', 'ok');
    await handleScan();
  } catch (err) {
    setStatus(`撤销失败: ${String(err)}`, 'err');
  }
}

function handleExportHtml(): void {
  if (!state.beforeSnapshot || !state.beforeAudit) {
    setStatus('请先执行扫描后再导出报告。', 'err');
    return;
  }
  const html = generateHtmlReport({
    beforeSnapshot: state.beforeSnapshot,
    afterSnapshot: state.afterSnapshot,
    beforeAudit: state.beforeAudit,
    afterAudit: state.afterAudit,
    tuningPlan: state.plan,
    comparison: state.comparison,
  });
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${state.beforeAudit.projectName}-ddr-report.html`;
  a.click();
  URL.revokeObjectURL(url);
  setStatus('✓ 已导出交互式 HTML 闭环报告', 'ok');
}

async function handleCalibrateDrc(): Promise<void> {
  const tier = (el('tierSelect') as HTMLSelectElement).value || '6layer-hdi';
  const limits =
    tier === '4layer-hdi'
      ? { w: 0.0889, s: 0.0889, hole: 0.15, outer: 0.30, edge: 0.20, h2h: 0.20, t2s: 0.15 }
      : { w: 0.0889, s: 0.0889, hole: 0.15, outer: 0.28, edge: 0.15, h2h: 0.15, t2s: 0.12 };
  setStatus(`正在将当前 PCB 原生 DRC 规则校准至嘉立创 ${tier} 工艺...`);
  try {
    const current = await eda.pcb_Drc.getCurrentRuleConfiguration();
    if (!current?.config) throw new Error('无法读取当前 PCB 设计规则配置');
    const cfg = JSON.parse(JSON.stringify(current.config));

    const vf = cfg.Physics?.['Via Size']?.viaSize?.form;
    if (vf) {
      vf.viaInnerdiameterMin = Math.min(vf.viaInnerdiameterMin ?? limits.hole, limits.hole);
      vf.viaOuterdiameterMin = Math.min(vf.viaOuterdiameterMin ?? limits.outer, limits.outer);
    }
    for (const key of Object.keys(cfg.Physics?.Track || {})) {
      const data = cfg.Physics.Track[key]?.form?.data;
      if (!data) continue;
      for (const k of Object.keys(data)) data[k].minValue = Math.min(data[k].minValue ?? limits.w, limits.w);
    }
    const dp = cfg.Physics?.['Differential Pair']?.differentialPair?.form;
    for (const tbl of [dp?.strokeWidthTables?.data, dp?.diffPairSpacingTables?.data]) {
      if (!tbl) continue;
      for (const k of Object.keys(tbl)) tbl[k].minValue = Math.min(tbl[k].minValue ?? limits.w, limits.w);
    }
    for (const key of Object.keys(cfg.Spacing?.['Safe Spacing'] || {})) {
      const tables = cfg.Spacing['Safe Spacing'][key]?.tables;
      if (!tables) continue;
      for (const tk of Object.keys(tables)) {
        const content = tables[tk]?.content || [];
        for (let r = 0; r < content.length; r++) {
          for (let c = 0; c < content[r].length; c++) {
            const cap = r === 11 ? limits.edge : r === 12 ? limits.t2s : limits.s;
            content[r][c] = Math.min(content[r][c], cap);
          }
        }
      }
    }
    const of = cfg.Spacing?.['Other Spacing']?.otherClearance?.form;
    if (of) {
      of.hole2Hole = Math.min(of.hole2Hole ?? limits.h2h, limits.h2h);
      of.thru2Smd = Math.min(of.thru2Smd ?? limits.t2s, limits.t2s);
    }

    await eda.pcb_Drc.overwriteCurrentRuleConfiguration(cfg);
    const outlinePrims = await eda.pcb_PrimitivePolyline.getAll(11).catch(() => []);
    const outlineLines = await eda.pcb_PrimitiveLine.getAll(11).catch(() => []);
    if ((outlinePrims && outlinePrims.length > 0) || (outlineLines && outlineLines.length > 0)) {
      await eda.pcb_PrimitivePour.rebuildAllCopperRegions().catch(() => {});
    }
    setStatus(`✓ 已校准至嘉立创 ${tier} 工艺规则（线宽/间距 3.5mil，过孔 ${limits.hole}/${limits.outer}mm），正在重新扫描...`, 'ok');
    await handleScan();
  } catch (err) {
    setStatus(`规则校准失败: ${err instanceof Error ? err.message : String(err)}`, 'err');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  el('btnScan').onclick = () => void handleScan();
  el('btnApply').onclick = () => void handleApply();
  el('btnUndo').onclick = () => void handleUndo();
  el('btnExport').onclick = () => handleExportHtml();
  el('btnCalibrateDrc').onclick = () => void handleCalibrateDrc();
});
