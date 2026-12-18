/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  analyzePinSwapOpportunities,
  applyTuningPlanToSnapshot,
  auditDdrPcb,
  compareAuditReports,
  detectRecommendedDdrStandard,
  formatEcoChecklistCsv,
  formatEcoChecklistMarkdown,
  generateEcoChecklist,
  generateHtmlReport,
  parsePackageDelayTable,
  planDdrTuning,
  solveJlcImpedanceWidth,
  type AuditComparison,
  type DdrAuditReport,
  type DdrRuleProfile,
  type DdrStandard,
  type DdrTuningPlan,
  type EcoChecklist,
  type JlcStackupId,
  type PcbSnapshot,
  type PinSwapReport,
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

const RULES_STORAGE_KEY = 'jlc_ddr_tuner_custom_rules_v12';

let state: {
  beforeSnapshot?: PcbSnapshot;
  afterSnapshot?: PcbSnapshot;
  beforeAudit?: DdrAuditReport;
  afterAudit?: DdrAuditReport;
  plan?: DdrTuningPlan;
  comparison?: AuditComparison;
  eco?: EcoChecklist;
  pinSwaps?: PinSwapReport;
  activeStandard: DdrStandard;
  selectedNets: Set<string>;
  packageDelaysPs: Record<string, number>;
  profileOverrides?: Partial<DdrRuleProfile>;
} = {
  activeStandard: 'DDR3-1600',
  selectedNets: new Set<string>(),
  packageDelaysPs: {},
};

function readCustomRuleInputs(): Partial<DdrRuleProfile> | undefined {
  const num = (id: string): number | undefined => {
    const raw = (el(id) as HTMLInputElement).value.trim();
    if (!raw) return undefined;
    const v = Number(raw);
    return Number.isFinite(v) && v > 0 ? v : undefined;
  };
  const byteSkew = num('ruleByteSkew');
  const diffSkew = num('ruleDiffSkew');
  const caSkew = num('ruleCaSkew');
  const clearance = num('ruleClearance');
  const pitchMult = num('rulePitchMult');
  const maxAmp = num('ruleMaxAmp');

  const out: Partial<DdrRuleProfile> = {};
  if (byteSkew !== undefined) out.maxIntraByteSkewPs = byteSkew;
  if (diffSkew !== undefined) out.maxDiffIntraPairSkewPs = diffSkew;
  if (caSkew !== undefined) out.maxAddrCmdToClkSkewPs = caSkew;
  if (clearance !== undefined || pitchMult !== undefined || maxAmp !== undefined) {
    out.tuning = {
      ...(clearance !== undefined ? { minClearanceMil: clearance } : {}),
      ...(pitchMult !== undefined ? { meanderPitchMultiplier: pitchMult } : {}),
      ...(maxAmp !== undefined ? { maxAmplitudeMil: maxAmp } : {}),
    } as DdrRuleProfile['tuning'];
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function loadSavedRulesFromStorage(): void {
  try {
    const raw = localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<DdrRuleProfile>;
    state.profileOverrides = parsed;
    if (parsed.maxIntraByteSkewPs) (el('ruleByteSkew') as HTMLInputElement).value = String(parsed.maxIntraByteSkewPs);
    if (parsed.maxDiffIntraPairSkewPs) (el('ruleDiffSkew') as HTMLInputElement).value = String(parsed.maxDiffIntraPairSkewPs);
    if (parsed.maxAddrCmdToClkSkewPs) (el('ruleCaSkew') as HTMLInputElement).value = String(parsed.maxAddrCmdToClkSkewPs);
    if (parsed.tuning?.minClearanceMil) (el('ruleClearance') as HTMLInputElement).value = String(parsed.tuning.minClearanceMil);
    if (parsed.tuning?.meanderPitchMultiplier) (el('rulePitchMult') as HTMLInputElement).value = String(parsed.tuning.meanderPitchMultiplier);
    if (parsed.tuning?.maxAmplitudeMil) (el('ruleMaxAmp') as HTMLInputElement).value = String(parsed.tuning.maxAmplitudeMil);
    el('rulesBadge').textContent = '✓ 已自动加载上次保存的自定义公司规范参数。';
    el('rulesBadge').style.color = '#4ade80';
  } catch {
    // ignore storage errors
  }
}

function renderPinSwaps(): void {
  const box = el('pinSwapList');
  const rep = state.pinSwaps;
  if (!rep) {
    box.innerHTML = `<div style="color:#94a3b8;font-size:11px;padding:8px;">点击「1. 扫描核查」后自动检测同 Byte Lane 内的 DQ 交叉走线。</div>`;
    return;
  }
  if (rep.swaps.length === 0) {
    box.innerHTML = `<div class="empty-ok" style="padding:10px;font-size:11px;">✓ 当前同字节组 DQ 走线无交叉，无需 Pin-Swap！</div>`;
    return;
  }
  box.innerHTML = rep.swaps
    .map(
      (s) => `
    <div class="card p1">
      <div class="card-head"><span class="tag tag-p1">${s.id}</span><strong>${s.netA} ↔ ${s.netB}</strong></div>
      <div class="card-rec">${s.summary}</div>
      <div class="card-actions">
        <button class="mini-btn" data-hl-net="${s.netA}">高亮 ${s.netA}</button>
        <button class="mini-btn" data-hl-net="${s.netB}">高亮 ${s.netB}</button>
        ${s.crossingPoint ? `<button class="mini-btn" data-nav-x="${s.crossingPoint.x}" data-nav-y="${s.crossingPoint.y}">定位交叉点</button>` : ''}
      </div>
    </div>`,
    )
    .join('');
  box.querySelectorAll<HTMLButtonElement>('[data-hl-net]').forEach((btn) => {
    btn.onclick = () => void highlightNetOnCanvas(btn.dataset.hlNet!);
  });
  box.querySelectorAll<HTMLButtonElement>('[data-nav-x]').forEach((btn) => {
    btn.onclick = async () => {
      const x = Number(btn.dataset.navX);
      const y = Number(btn.dataset.navY);
      await eda.pcb_Document.navigateToCoordinates(x, y).catch(() => {});
    };
  });
}

function el(id: string): HTMLElement {
  return document.getElementById(id)!;
}

function setStatus(msg: string, kind: 'info' | 'ok' | 'err' = 'info'): void {
  const bar = el('statusBar');
  bar.textContent = msg;
  bar.className = `status status-${kind}`;
}

function resolveStandard(snap?: PcbSnapshot): { standard: DdrStandard; autoNote?: string } {
  const val = (el('stdSelect') as HTMLSelectElement).value;
  if (val === 'AUTO') {
    if (snap) {
      const det = detectRecommendedDdrStandard(snap);
      return { standard: det.standard, autoNote: `自动识别为 ${det.standard}（${det.reason}）` };
    }
    return { standard: state.activeStandard };
  }
  return { standard: val as DdrStandard };
}

function applyPackageDelaysToSnapshot(snap: PcbSnapshot): PcbSnapshot {
  if (Object.keys(state.packageDelaysPs).length === 0) return snap;
  return {
    ...snap,
    packageDelaysPs: { ...(snap.packageDelaysPs ?? {}), ...state.packageDelaysPs },
  };
}

function getNetGroupLabel(kind: string, byteLane?: number, channel?: string): string {
  const ch = channel ? `CH${channel} ` : '';
  if (kind === 'DQ' || kind === 'DM' || kind === 'DQS') {
    return `${ch}Byte${byteLane ?? 0}${kind === 'DQS' ? ' (DQS)' : ''}`;
  }
  if (kind === 'CLK') return `${ch}CLK`;
  if (kind === 'ADDR' || kind === 'CMD' || kind === 'CTRL') return `${ch}ADDR/CMD`;
  return `${ch}${kind}`;
}

async function highlightNetOnCanvas(net: string): Promise<void> {
  try {
    await eda.pcb_Net.unhighlightAllNets();
    await eda.pcb_Net.highlightNet(net);
    setStatus(`已在画布高亮网络: ${net}`, 'ok');
  } catch (e) {
    setStatus(`高亮失败: ${String(e)}`, 'err');
  }
}

function renderNetTable(): void {
  const report = state.afterAudit ?? state.beforeAudit;
  const tbody = el('netTableBody');
  const chipsEl = el('groupQuickChips');
  if (!report) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:18px;">请先点击「1. 扫描核查」读取网络长度与时序明细</td></tr>`;
    chipsEl.innerHTML = '';
    return;
  }

  // Build quick skew & status lookup per net
  const skewByNet = new Map<string, { skewPs: number; status: 'pass' | 'warn' | 'fail' }>();
  for (const dp of report.diffPairAudits) {
    skewByNet.set(dp.positiveNet, { skewPs: dp.intraPairSkewPs, status: dp.status });
    skewByNet.set(dp.negativeNet, { skewPs: dp.intraPairSkewPs, status: dp.status });
  }
  for (const lane of report.byteLaneAudits) {
    for (const m of lane.memberNets) {
      skewByNet.set(m.net, { skewPs: m.deltaToDqsPs, status: m.status });
    }
  }
  if (report.addrCmdAudit) {
    for (const m of report.addrCmdAudit.members) {
      skewByNet.set(m.net, { skewPs: m.deltaToClkPs, status: m.status });
    }
  }

  const planByNet = new Map((state.plan?.actions ?? []).map((a) => [a.net, a]));
  const groupBuckets = new Map<string, string[]>();

  const rowsHtml = report.netAnalyses
    .map((na) => {
      const net = na.classification.net;
      const grp = getNetGroupLabel(na.classification.groupKind, na.classification.byteLane, na.classification.channel);
      const bucketKey =
        na.classification.groupKind === 'CLK' || na.classification.groupKind === 'DQS'
          ? 'Diff Pairs'
          : na.classification.byteLane !== undefined
            ? `Byte${na.classification.byteLane}`
            : 'ADDR/CMD';
      const arr = groupBuckets.get(bucketKey) ?? [];
      arr.push(net);
      groupBuckets.set(bucketKey, arr);

      const sk = skewByNet.get(net);
      const act = planByNet.get(net);
      const addedMil = act ? act.replacements.reduce((s, r) => s + r.addedLengthMil, 0) : 0;
      const planText =
        act && addedMil > 0
          ? `+${addedMil.toFixed(0)} mil`
          : act?.status === 'blocked'
            ? '受阻'
            : '-';
      const st = sk?.status ?? 'pass';
      const checked = state.selectedNets.has(net) ? 'checked' : '';
      return `
        <tr>
          <td><input type="checkbox" class="net-chk" data-net="${net}" ${checked} /></td>
          <td><span class="clickable-net" data-hl-net="${net}">${net}</span></td>
          <td>${grp}</td>
          <td class="num">${na.totalRoutedLengthMil.toFixed(1)}</td>
          <td class="num">${na.flightTimePs.toFixed(2)}</td>
          <td class="num">${na.packageDelayPs > 0 ? na.packageDelayPs.toFixed(1) : '-'}</td>
          <td class="num">${sk ? (sk.skewPs > 0 ? '+' : '') + sk.skewPs.toFixed(2) : '-'}</td>
          <td class="num" style="color:${addedMil > 0 ? '#4ade80' : '#94a3b8'}">${planText}</td>
          <td><span class="tag tag-${st}">${st.toUpperCase()}</span></td>
        </tr>`;
    })
    .join('');

  tbody.innerHTML = rowsHtml || `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:16px;">未检测到 DDR 网络</td></tr>`;

  // Group quick-select chips
  chipsEl.innerHTML = [...groupBuckets.entries()]
    .map(
      ([g, nets]) =>
        `<button class="mini-btn" data-sel-group="${g}" title="仅勾选 ${g} (${nets.length}条)">仅选 ${g} (${nets.length})</button>`,
    )
    .join('');

  chipsEl.querySelectorAll<HTMLButtonElement>('[data-sel-group]').forEach((btn) => {
    btn.onclick = () => {
      const g = btn.dataset.selGroup!;
      const nets = groupBuckets.get(g) ?? [];
      state.selectedNets = new Set(nets);
      replanForSelection();
      setStatus(`已选中分组「${g}」（${nets.length} 条网络），点击「2. 写回所选绕线」仅调优该组。`, 'info');
    };
  });

  tbody.querySelectorAll<HTMLInputElement>('.net-chk').forEach((chk) => {
    chk.onchange = () => {
      const net = chk.dataset.net!;
      if (chk.checked) state.selectedNets.add(net);
      else state.selectedNets.delete(net);
    };
  });

  tbody.querySelectorAll<HTMLElement>('[data-hl-net]').forEach((node) => {
    node.onclick = () => void highlightNetOnCanvas(node.dataset.hlNet!);
  });
}

function replanForSelection(): void {
  if (!state.beforeSnapshot || !state.beforeAudit) return;
  const targetNets = [...state.selectedNets];
  if (targetNets.length === 0) {
    state.plan = undefined;
    state.comparison = undefined;
    state.eco = generateEcoChecklist(state.afterAudit ?? state.beforeAudit);
    renderResults();
    return;
  }
  const plan = planDdrTuning(state.beforeSnapshot, {
    standard: state.activeStandard,
    profileOverrides: state.profileOverrides,
    targetNets,
  });
  const simSnap = applyTuningPlanToSnapshot(state.beforeSnapshot, plan);
  const simAudit = auditDdrPcb(simSnap, {
    standard: state.activeStandard,
    profileOverrides: state.profileOverrides,
  });
  state.plan = plan;
  state.comparison = compareAuditReports(state.beforeAudit, simAudit);
  state.eco = generateEcoChecklist(state.afterAudit ?? state.beforeAudit, plan);
  renderResults();
}

function renderResults(): void {
  const report = state.afterAudit ?? state.beforeAudit;
  if (!report) return;

  el('kpiScore').textContent = `${report.score}/100`;
  el('kpiByteSkew').textContent = `${report.summary.worstIntraByteSkewPs} ps`;
  el('kpiDiffSkew').textContent = `${report.summary.worstDiffSkewPs} ps`;
  el('kpiSplitXtalk').textContent = `${report.summary.referencePlaneViolationCount} / ${report.summary.crosstalkViolationCount}`;

  // ECO checklist cards with canvas navigation buttons
  const eco = state.eco ?? generateEcoChecklist(report, state.plan);
  const listEl = el('findingsList');
  if (eco.items.length === 0) {
    listEl.innerHTML = `<div class="empty-ok">✓ 所有 DDR 时序、串扰、跨分割与端接核查全部通过！</div>`;
  } else {
    listEl.innerHTML = eco.items
      .map(
        (it) => `
      <div class="card ${it.priority.toLowerCase()}">
        <div class="card-head">
          <span class="tag tag-${it.priority.toLowerCase()}">${it.priority}</span>
          ${it.autoFixable ? `<span class="tag tag-auto">可一键写回</span>` : ''}
          <strong>${it.title}</strong>
        </div>
        <div class="card-rec">${it.action}</div>
        <div class="card-actions">
          ${it.net ? `<button class="mini-btn" data-hl-net="${it.net}">高亮 ${it.net}</button>` : ''}
          ${it.location ? `<button class="mini-btn" data-nav-x="${it.location.x}" data-nav-y="${it.location.y}">定位 (${it.location.x.toFixed(0)}, ${it.location.y.toFixed(0)})</button>` : ''}
        </div>
      </div>`,
      )
      .join('');

    listEl.querySelectorAll<HTMLButtonElement>('[data-hl-net]').forEach((btn) => {
      btn.onclick = () => void highlightNetOnCanvas(btn.dataset.hlNet!);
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
    const afterRef = state.afterAudit ?? state.comparison?.after;
    const cmpText =
      state.comparison && afterRef
        ? `预计/实测提升：评分 ${state.beforeAudit!.score} → ${afterRef.score} (${state.comparison.scoreDelta >= 0 ? '+' : ''}${state.comparison.scoreDelta}) | 字节组 ${state.beforeAudit!.summary.worstIntraByteSkewPs} → ${afterRef.summary.worstIntraByteSkewPs} ps | 差分 ${state.beforeAudit!.summary.worstDiffSkewPs} → ${afterRef.summary.worstDiffSkewPs} ps`
        : '';
    planEl.innerHTML = `
      <div class="plan-box">
        <div><strong>绕线方案预览（已勾选 ${state.selectedNets.size} 条网络）：</strong>将调优 ${p.summary.totalNetsTargeted} 条（完全对齐 ${p.summary.fullyTunedNets}），替换 ${p.summary.totalTracksReplaced} 段，新增 ${p.summary.totalSegmentsAdded} 段 45° 蛇形线（+${p.summary.totalAddedLengthMil} mil）</div>
        <div style="margin-top:3px;color:#4ade80">${cmpText}</div>
      </div>`;
  } else {
    planEl.innerHTML = '';
  }

  renderNetTable();
  renderPinSwaps();
}

async function handleScan(): Promise<void> {
  setStatus('正在提取当前 PCB 叠层、走线、过孔、焊盘与参考平面...', 'info');
  try {
    const rawSnap = await extractCurrentPcbSnapshot();
    const snap = applyPackageDelaysToSnapshot(rawSnap);
    const { standard: std, autoNote } = resolveStandard(snap);
    const audit = auditDdrPcb(snap, { standard: std, profileOverrides: state.profileOverrides });
    const allNets = new Set(audit.netAnalyses.map((n) => n.classification.net));
    const plan = planDdrTuning(snap, { standard: std, profileOverrides: state.profileOverrides });
    const simSnap = applyTuningPlanToSnapshot(snap, plan);
    const simAudit = auditDdrPcb(simSnap, { standard: std, profileOverrides: state.profileOverrides });
    const cmp = compareAuditReports(audit, simAudit);
    const eco = generateEcoChecklist(audit, plan);
    const pinSwaps = analyzePinSwapOpportunities(snap, audit.netAnalyses);

    state = {
      ...state,
      beforeSnapshot: snap,
      afterSnapshot: undefined,
      beforeAudit: audit,
      afterAudit: undefined,
      plan,
      comparison: cmp,
      eco,
      pinSwaps,
      activeStandard: std,
      selectedNets: allNets,
    };
    renderResults();
    setStatus(
      `扫描完成：${autoNote ? `${autoNote}；` : ''}识别 ${audit.summary.totalDdrNets} 条 DDR 网络 (${audit.detectedTopology.toUpperCase()})，评分 ${audit.score}/100，ECO 待办 P0=${eco.summary.p0BlockingCount} / P1=${eco.summary.p1TimingCount}`,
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

    const afterSnap = applyPackageDelaysToSnapshot(await extractCurrentPcbSnapshot());
    const afterAudit = auditDdrPcb(afterSnap, { standard: state.activeStandard });
    state.afterSnapshot = afterSnap;
    state.afterAudit = afterAudit;
    state.comparison = compareAuditReports(state.beforeAudit!, afterAudit);
    state.eco = generateEcoChecklist(afterAudit);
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

function handleExportEcoCsv(): void {
  const report = state.afterAudit ?? state.beforeAudit;
  if (!report) {
    setStatus('请先执行扫描后再导出 ECO。', 'err');
    return;
  }
  const eco = state.eco ?? generateEcoChecklist(report, state.plan);
  const csv = '\uFEFF' + formatEcoChecklistCsv(eco);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${report.projectName}-ddr-eco.csv`;
  a.click();
  URL.revokeObjectURL(url);
  setStatus(`✓ 已导出 ${eco.items.length} 条 ECO 整改清单 (.csv)`, 'ok');
}

async function handleCopyEcoMd(): Promise<void> {
  const report = state.afterAudit ?? state.beforeAudit;
  if (!report) {
    setStatus('请先执行扫描后再复制 ECO。', 'err');
    return;
  }
  const eco = state.eco ?? generateEcoChecklist(report, state.plan);
  const md = formatEcoChecklistMarkdown(eco);
  try {
    await navigator.clipboard.writeText(md);
    setStatus(`✓ 已复制 ${eco.items.length} 条 Markdown ECO 清单到剪贴板`, 'ok');
  } catch {
    setStatus('剪贴板受限，已改为导出 Markdown 文件', 'info');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.projectName}-ddr-eco.md`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

function renderImpedanceCalc(): void {
  const stackupId = (el('impStackupSelect') as HTMLSelectElement).value as JlcStackupId;
  const targetZ0 = Number((el('impTargetZ0') as HTMLInputElement).value) || 50;
  const targetZdiff = Number((el('impTargetZdiff') as HTMLInputElement).value) || 100;
  const spacing = Number((el('impSpacing') as HTMLInputElement).value) || 5.0;
  const sol = solveJlcImpedanceWidth(stackupId, targetZ0, targetZdiff, spacing);

  const rows = sol.recommendations
    .map(
      (r) => `
      <tr>
        <td><strong>${r.layerName}</strong><br/><span style="color:#94a3b8;font-size:10px">${r.structure} · 参考 ${r.referenceLayers}</span></td>
        <td class="num"><strong>${r.singleEnded.widthMil} mil</strong><br/><span style="color:#94a3b8;font-size:10px">${r.singleEnded.widthMm} mm (${r.singleEnded.actualZ0Ohm}Ω)</span></td>
        <td class="num"><strong>${r.differential.widthMil} / ${r.differential.spacingMil} mil</strong><br/><span style="color:#94a3b8;font-size:10px">${r.differential.widthMm}/${r.differential.spacingMm} mm (${r.differential.actualZdiffOhm}Ω)</span></td>
        <td class="num">${r.singleEnded.delayPsPerMil.toFixed(4)}<br/><span style="color:#94a3b8;font-size:10px">ps/mil</span></td>
      </tr>`,
    )
    .join('');

  el('impResultBox').innerHTML = `
    <div class="plan-box" style="margin-bottom:8px;">
      <div><strong>${sol.stackup.name}</strong></div>
      <div style="color:#94a3b8;font-size:11px;margin-top:2px;">最小线宽/距 ${sol.stackup.minTraceSpaceMil} mil · 最小过孔 ${sol.stackup.minViaHolePadMm}</div>
      <div style="color:#cbd5e1;font-size:11px;margin-top:3px;">${sol.stackup.note}</div>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>信号层</th><th class="num">单端 ${targetZ0}Ω 线宽</th><th class="num">差分 ${targetZdiff}Ω (W/S)</th><th class="num">传播延时</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function wireTabs(): void {
  document.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.tab!;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.toggle('active', p.id === `pane-${target}`));
    };
  });
}

window.addEventListener('DOMContentLoaded', () => {
  wireTabs();
  loadSavedRulesFromStorage();
  renderImpedanceCalc();

  el('btnSaveRules').onclick = () => {
    const ov = readCustomRuleInputs();
    state.profileOverrides = ov;
    try {
      if (ov) localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(ov));
      else localStorage.removeItem(RULES_STORAGE_KEY);
    } catch {}
    el('rulesBadge').textContent = ov ? '✓ 已保存自定义规范并同步到本地记忆。' : '已切换回协议默认规范。';
    el('rulesBadge').style.color = '#4ade80';
    setStatus('✓ 已更新自定义约束参数，正在重新扫描...', 'ok');
    if (state.beforeSnapshot) void handleScan();
  };
  el('btnResetRules').onclick = () => {
    state.profileOverrides = undefined;
    for (const id of ['ruleByteSkew', 'ruleDiffSkew', 'ruleCaSkew', 'ruleClearance', 'rulePitchMult', 'ruleMaxAmp']) {
      (el(id) as HTMLInputElement).value = '';
    }
    try { localStorage.removeItem(RULES_STORAGE_KEY); } catch {}
    el('rulesBadge').textContent = '已恢复 JEDEC 协议默认约束。';
    el('rulesBadge').style.color = '#94a3b8';
    setStatus('已恢复协议默认约束。', 'info');
    if (state.beforeSnapshot) void handleScan();
  };
  el('btnExportRules').onclick = () => {
    const ov = readCustomRuleInputs() ?? {};
    const blob = new Blob([JSON.stringify(ov, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ddr-custom-rules.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatus('✓ 已导出自定义规则文件 ddr-custom-rules.json（可直接传给 CLI --rules）', 'ok');
  };

  el('btnScan').onclick = () => void handleScan();
  el('btnApply').onclick = () => {
    replanForSelection();
    void handleApply();
  };
  el('btnUndo').onclick = () => void handleUndo();
  el('btnExport').onclick = () => handleExportHtml();
  el('btnCalibrateDrc').onclick = () => void handleCalibrateDrc();
  el('btnExportEcoCsv').onclick = () => handleExportEcoCsv();
  el('btnCopyEcoMd').onclick = () => void handleCopyEcoMd();

  // Selective net tuning controls
  el('btnSelAll').onclick = () => {
    const rep = state.afterAudit ?? state.beforeAudit;
    if (!rep) return;
    state.selectedNets = new Set(rep.netAnalyses.map((n) => n.classification.net));
    replanForSelection();
  };
  el('btnSelNone').onclick = () => {
    state.selectedNets.clear();
    replanForSelection();
  };
  el('btnSelFail').onclick = () => {
    const rep = state.afterAudit ?? state.beforeAudit;
    if (!rep) return;
    const fails = new Set<string>();
    for (const dp of rep.diffPairAudits) {
      if (dp.status !== 'pass') { fails.add(dp.positiveNet); fails.add(dp.negativeNet); }
    }
    for (const lane of rep.byteLaneAudits) {
      for (const m of lane.memberNets) if (m.status !== 'pass') fails.add(m.net);
    }
    if (rep.addrCmdAudit) {
      for (const m of rep.addrCmdAudit.members) if (m.status !== 'pass') fails.add(m.net);
    }
    state.selectedNets = fails;
    replanForSelection();
    setStatus(`已自动勾选 ${fails.size} 条超限/预警网络。`, 'info');
  };
  el('btnReplanSel').onclick = () => {
    replanForSelection();
    setStatus(`已按当前勾选的 ${state.selectedNets.size} 条网络刷新蛇形绕线预览。`, 'ok');
  };
  (el('chkMaster') as HTMLInputElement).onchange = (ev) => {
    const checked = (ev.target as HTMLInputElement).checked;
    const rep = state.afterAudit ?? state.beforeAudit;
    if (!rep) return;
    state.selectedNets = checked ? new Set(rep.netAnalyses.map((n) => n.classification.net)) : new Set();
    replanForSelection();
  };

  // Package delay CSV/Vivado import
  (el('pkgFileInput') as HTMLInputElement).onchange = async (ev) => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    (el('pkgTextInput') as HTMLTextAreaElement).value = await file.text();
  };
  el('btnApplyPkg').onclick = () => {
    const text = (el('pkgTextInput') as HTMLTextAreaElement).value;
    const defaultDes = (el('pkgDefaultDes') as HTMLInputElement).value.trim() || undefined;
    try {
      const res = parsePackageDelayTable(text, { defaultDesignator: defaultDes });
      state.packageDelaysPs = res.delaysPs;
      el('pkgBadge').textContent = `已加载 ${res.entriesCount} 条引脚延时 (${res.detectedFormat})`;
      el('pkgBadge').style.color = '#4ade80';
      setStatus(`✓ 已解析 ${res.entriesCount} 条封装 Pin Delay (${res.detectedFormat})，正在重算飞行时间...`, 'ok');
      if (state.beforeSnapshot) void handleScan();
    } catch (e) {
      setStatus(`封装延时解析失败: ${String(e)}`, 'err');
    }
  };
  el('btnClearPkg').onclick = () => {
    state.packageDelaysPs = {};
    (el('pkgTextInput') as HTMLTextAreaElement).value = '';
    el('pkgBadge').textContent = '当前未加载封装延时';
    el('pkgBadge').style.color = '#94a3b8';
    setStatus('已清空封装延时覆写。', 'info');
    if (state.beforeSnapshot) void handleScan();
  };

  // Impedance calculator
  el('btnCalcImp').onclick = () => renderImpedanceCalc();
  el('impStackupSelect').onchange = () => renderImpedanceCalc();
  el('btnImpPreset50').onclick = () => {
    (el('impTargetZ0') as HTMLInputElement).value = '50';
    (el('impTargetZdiff') as HTMLInputElement).value = '100';
    renderImpedanceCalc();
  };
  el('btnImpPreset40').onclick = () => {
    (el('impTargetZ0') as HTMLInputElement).value = '40';
    (el('impTargetZdiff') as HTMLInputElement).value = '80';
    renderImpedanceCalc();
  };
});
