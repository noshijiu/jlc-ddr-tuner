import { polygonBBox } from '../geometry/geom.js';
import { analyzePinSwapOpportunities } from '../topology/pinSwap.js';
import { generateEcoChecklist } from './ecoChecklist.js';
import type {
  AuditComparison,
  DdrAuditReport,
  DdrTuningPlan,
  PcbSnapshot,
} from '../types.js';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layerColor(layerId: number): string {
  if (layerId === 1) return '#ef4444'; // TOP red
  if (layerId === 2) return '#3b82f6'; // BOTTOM blue
  if (layerId === 15) return '#22c55e'; // INNER_1 green
  if (layerId === 16) return '#f59e0b'; // INNER_2 amber
  if (layerId === 17) return '#a855f7'; // INNER_3 purple
  if (layerId === 18) return '#06b6d4'; // INNER_4 cyan
  return '#94a3b8';
}

function renderPcbSvg(
  snapshot: PcbSnapshot,
  audit: DdrAuditReport,
  plan?: DdrTuningPlan,
): string {
  // Compute viewport bounding box
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const expand = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  if (snapshot.boardOutline) {
    const b = polygonBBox(snapshot.boardOutline);
    expand(b.minX, b.minY);
    expand(b.maxX, b.maxY);
  }
  for (const t of snapshot.tracks) {
    expand(t.start.x, t.start.y);
    expand(t.end.x, t.end.y);
  }
  for (const p of snapshot.pads) expand(p.x, p.y);
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 2000;
    maxY = 1200;
  }

  const pad = Math.max(80, (maxX - minX) * 0.06);
  const vx = minX - pad;
  const vy = minY - pad;
  const vw = Math.max(200, maxX - minX + pad * 2);
  const vh = Math.max(200, maxY - minY + pad * 2);

  // Flip Y so PCB +Y up renders naturally if needed (standard viewBox)
  const parts: string[] = [];
  parts.push(
    `<svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" class="pcb-svg" xmlns="http://www.w3.org/2000/svg">`,
  );

  // Board outline
  if (snapshot.boardOutline) {
    const pts = snapshot.boardOutline.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    parts.push(
      `<polygon points="${pts}" fill="#0f172a" stroke="#eab308" stroke-width="${(vw * 0.0025).toFixed(2)}" />`,
    );
  }

  // Reference plane pours (translucent)
  for (const pour of snapshot.pours) {
    const pts = pour.polygon.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const fill = /^GND/i.test(pour.net) ? 'rgba(34,197,94,0.12)' : 'rgba(245,158,11,0.12)';
    const stroke = /^GND/i.test(pour.net) ? 'rgba(34,197,94,0.45)' : 'rgba(245,158,11,0.45)';
    parts.push(
      `<polygon data-vis="pour" points="${pts}" fill="${fill}" stroke="${stroke}" stroke-dasharray="14 8" stroke-width="${(vw * 0.0014).toFixed(2)}"><title>Pour ${esc(pour.net)} (Layer ${pour.layer})</title></polygon>`,
    );
  }

  // Keepouts
  for (const k of snapshot.keepouts) {
    const pts = k.polygon.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    parts.push(
      `<polygon data-vis="si" points="${pts}" fill="rgba(239,68,68,0.16)" stroke="#ef4444" stroke-dasharray="8 6" stroke-width="${(vw * 0.0015).toFixed(2)}"><title>Keepout ${esc(k.name ?? k.id)}</title></polygon>`,
    );
  }

  // Track segments (highlight serpentine segments distinctly!)
  const serpIds = new Set<string>();
  if (plan) {
    for (const a of plan.actions) {
      for (const r of a.replacements) {
        r.newSegments.forEach((_, idx) => serpIds.add(`${r.removedTrackId}_serp_${idx}`));
      }
    }
  }

  for (const t of snapshot.tracks) {
    const isSerp = serpIds.has(t.id) || t.id.includes('_serp_');
    const stroke = isSerp ? '#22d3ee' : layerColor(t.layer);
    const sw = Math.max(t.width, vw * 0.0018);
    const visGroup = isSerp ? 'serp' : t.layer === 1 ? 'top' : t.layer === 2 ? 'bottom' : 'inner';
    parts.push(
      `<line data-vis="${visGroup}" x1="${t.start.x.toFixed(1)}" y1="${t.start.y.toFixed(1)}" x2="${t.end.x.toFixed(1)}" y2="${t.end.y.toFixed(1)}" stroke="${stroke}" stroke-width="${sw.toFixed(2)}" stroke-linecap="round" opacity="${isSerp ? '1' : '0.88'}"><title>${esc(t.net)} | L${t.layer} | W=${t.width}mil${isSerp ? ' (Serpentine Tuned)' : ''}</title></line>`,
    );
  }

  // Pads & vias
  for (const p of snapshot.pads) {
    const rx = Math.max(p.width / 2, vw * 0.0028);
    const ry = Math.max(p.height / 2, vw * 0.0028);
    parts.push(
      `<rect x="${(p.x - rx).toFixed(1)}" y="${(p.y - ry).toFixed(1)}" width="${(rx * 2).toFixed(1)}" height="${(ry * 2).toFixed(1)}" rx="2" fill="#facc15" stroke="#854d0e" stroke-width="1"><title>${esc(p.componentDesignator ?? '')}.${esc(p.padNumber)} (${esc(p.net)})</title></rect>`,
    );
  }
  for (const v of snapshot.vias) {
    const r = Math.max(v.diameter / 2, vw * 0.003);
    parts.push(
      `<circle cx="${v.x.toFixed(1)}" cy="${v.y.toFixed(1)}" r="${r.toFixed(1)}" fill="#e2e8f0" stroke="#475569" stroke-width="1.5"><title>Via ${esc(v.net)} (${v.holeDiameter}/${v.diameter} mil)</title></circle>`,
    );
  }

  // Component labels
  for (const c of snapshot.components) {
    const fs = Math.max(26, vw * 0.015);
    parts.push(
      `<text x="${c.x.toFixed(1)}" y="${(c.y - 24).toFixed(1)}" fill="#f8fafc" font-size="${fs.toFixed(1)}" font-family="monospace" font-weight="700" text-anchor="middle">${esc(c.designator)}</text>`,
    );
  }

  // Violation markers (split plane & crosstalk)
  const mr = Math.max(18, vw * 0.0085);
  for (const sp of audit.referencePlaneViolations) {
    parts.push(
      `<g data-vis="si"><circle cx="${sp.crossingPoint.x}" cy="${sp.crossingPoint.y}" r="${mr.toFixed(1)}" fill="rgba(239,68,68,0.28)" stroke="#ef4444" stroke-width="${(mr * 0.2).toFixed(1)}"/><title>Split Crossing: ${esc(sp.net)} (${sp.uncoveredLengthMil} mil)</title></g>`,
    );
  }
  for (const xt of audit.crosstalkViolations) {
    parts.push(
      `<g data-vis="si"><circle cx="${xt.location.x}" cy="${xt.location.y}" r="${(mr * 0.85).toFixed(1)}" fill="rgba(245,158,11,0.28)" stroke="#f59e0b" stroke-width="${(mr * 0.18).toFixed(1)}"/><title>Crosstalk: ${esc(xt.netA)} &lt;-&gt; ${esc(xt.netB)} (${xt.spacingRatioW}W)</title></g>`,
    );
  }

  parts.push('</svg>');
  return parts.join('\n');
}

function renderSkewChart(
  before: DdrAuditReport,
  after?: DdrAuditReport,
): string {
  // Collect all byte-lane and addr/cmd skew bars
  interface Row {
    label: string;
    limit: number;
    beforeVal: number;
    afterVal?: number;
  }
  const rows: Row[] = [];

  for (const dp of before.diffPairAudits) {
    const adp = after?.diffPairAudits.find((x) => x.pairName === dp.pairName);
    rows.push({
      label: `${dp.pairName} (Diff)`,
      limit: dp.maxAllowedSkewPs,
      beforeVal: dp.intraPairSkewPs,
      afterVal: adp?.intraPairSkewPs,
    });
  }
  for (const bl of before.byteLaneAudits) {
    const abl = after?.byteLaneAudits.find((x) => x.byteLane === bl.byteLane);
    for (const m of bl.memberNets) {
      const am = abl?.memberNets.find((x) => x.net === m.net);
      rows.push({
        label: `${m.net} (L${bl.byteLane})`,
        limit: bl.maxAllowedSkewPs,
        beforeVal: m.deltaToDqsPs,
        afterVal: am?.deltaToDqsPs,
      });
    }
  }
  if (before.addrCmdAudit) {
    for (const m of before.addrCmdAudit.members) {
      const am = after?.addrCmdAudit?.members.find((x) => x.net === m.net);
      rows.push({
        label: `${m.net} (CA)`,
        limit: before.addrCmdAudit.maxAllowedSkewPs,
        beforeVal: m.deltaToClkPs,
        afterVal: am?.deltaToClkPs,
      });
    }
  }

  if (rows.length === 0) return '<p class="muted">No timing skew entries found.</p>';

  const maxAbs = Math.max(
    40,
    ...rows.map((r) => Math.max(Math.abs(r.beforeVal), Math.abs(r.afterVal ?? 0), r.limit * 1.25)),
  );
  const rowH = 26;
  const labelW = 175;
  const chartW = 540;
  const totalW = labelW + chartW + 90;
  const totalH = rows.length * rowH + 36;
  const centerX = labelW + chartW / 2;
  const scale = (chartW / 2 - 16) / maxAbs;

  const lines: string[] = [];
  lines.push(`<svg viewBox="0 0 ${totalW} ${totalH}" class="chart-svg" xmlns="http://www.w3.org/2000/svg">`);
  lines.push(`<line x1="${centerX}" y1="12" x2="${centerX}" y2="${totalH - 12}" stroke="#64748b" stroke-width="1" />`);
  lines.push(`<text x="${centerX}" y="10" fill="#94a3b8" font-size="10" text-anchor="middle">0 ps</text>`);

  rows.forEach((r, idx) => {
    const y = 24 + idx * rowH;
    const limPx = r.limit * scale;
    // Allowed window shading
    lines.push(
      `<rect x="${(centerX - limPx).toFixed(1)}" y="${y - 9}" width="${(limPx * 2).toFixed(1)}" height="18" fill="rgba(34,197,94,0.10)" />`,
    );
    lines.push(
      `<text x="${labelW - 8}" y="${y + 4}" fill="#e2e8f0" font-size="11" font-family="monospace" text-anchor="end">${esc(r.label)}</text>`,
    );

    const drawBar = (val: number, yOff: number, h: number, color: string) => {
      const x0 = val >= 0 ? centerX : centerX + val * scale;
      const w = Math.max(2, Math.abs(val) * scale);
      lines.push(`<rect x="${x0.toFixed(1)}" y="${(y + yOff).toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="2" fill="${color}" />`);
    };

    const beforeColor = Math.abs(r.beforeVal) > r.limit ? '#ef4444' : '#f59e0b';
    drawBar(r.beforeVal, after ? -7 : -5, after ? 6 : 10, beforeColor);

    if (r.afterVal !== undefined) {
      const afterColor = Math.abs(r.afterVal) > r.limit ? '#fb7185' : '#22c55e';
      drawBar(r.afterVal, 1, 6, afterColor);
      lines.push(
        `<text x="${labelW + chartW + 8}" y="${y + 4}" fill="#cbd5e1" font-size="10" font-family="monospace">${r.beforeVal.toFixed(1)} → ${r.afterVal.toFixed(1)} ps</text>`,
      );
    } else {
      lines.push(
        `<text x="${labelW + chartW + 8}" y="${y + 4}" fill="#cbd5e1" font-size="10" font-family="monospace">${r.beforeVal.toFixed(1)} ps</text>`,
      );
    }
  });

  lines.push('</svg>');
  return lines.join('\n');
}

export interface HtmlReportInput {
  beforeSnapshot: PcbSnapshot;
  afterSnapshot?: PcbSnapshot;
  beforeAudit: DdrAuditReport;
  afterAudit?: DdrAuditReport;
  tuningPlan?: DdrTuningPlan;
  comparison?: AuditComparison;
}

/**
 * Generate a completely self-contained interactive HTML engineering report (zero CDN dependencies).
 */
export function generateHtmlReport(input: HtmlReportInput): string {
  const { beforeSnapshot, afterSnapshot, beforeAudit, afterAudit, tuningPlan, comparison } = input;
  const activeAudit = afterAudit ?? beforeAudit;
  const activeSnapshot = afterSnapshot ?? beforeSnapshot;
  const eco = generateEcoChecklist(activeAudit, afterAudit ? undefined : tuningPlan);
  const pinSwaps = analyzePinSwapOpportunities(activeSnapshot, activeAudit.netAnalyses);

  const badge = (s: 'pass' | 'warn' | 'fail' | 'info') =>
    `<span class="badge badge-${s}">${s.toUpperCase()}</span>`;

  const deltaTag = (val: number, unit: string, lowerIsBetter = true) => {
    const good = lowerIsBetter ? val <= 0 : val >= 0;
    const sign = val > 0 ? '+' : '';
    return `<span class="delta ${good ? 'delta-good' : 'delta-bad'}">${sign}${val.toFixed(1)}${unit}</span>`;
  };

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>JLC DDR 布线调优报告 — ${esc(beforeAudit.projectName)}</title>
<style>
  :root {
    --bg: #0b1120; --panel: #111827; --panel2: #1e293b; --border: #334155;
    --text: #f1f5f9; --muted: #94a3b8; --accent: #38bdf8;
    --pass: #22c55e; --warn: #f59e0b; --fail: #ef4444;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }
  .container { max-width: 1320px; margin: 0 auto; padding: 24px; }
  header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 16px; margin-bottom: 24px; flex-wrap: wrap; gap: 12px; }
  h1 { margin: 0; font-size: 22px; display: flex; align-items: center; gap: 10px; }
  h2 { font-size: 16px; margin: 0 0 12px; color: #e2e8f0; border-left: 3px solid var(--accent); padding-left: 10px; }
  .meta { color: var(--muted); font-size: 13px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr)); gap: 14px; margin-bottom: 24px; }
  .kpi { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }
  .kpi-label { font-size: 12px; color: var(--muted); }
  .kpi-val { font-size: 24px; font-weight: 700; margin-top: 4px; display: flex; align-items: baseline; gap: 8px; }
  .delta { font-size: 12px; font-weight: 600; padding: 2px 6px; border-radius: 999px; }
  .delta-good { background: rgba(34,197,94,0.16); color: #4ade80; }
  .delta-bad { background: rgba(239,68,68,0.16); color: #f87171; }
  .grid-2 { display: grid; grid-template-columns: 1.15fr 1fr; gap: 18px; margin-bottom: 22px; }
  @media (max-width: 960px) { .grid-2 { grid-template-columns: 1fr; } }
  .card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 16px; margin-bottom: 20px; }
  .pcb-svg { width: 100%; height: 420px; background: #020617; border-radius: 8px; border: 1px solid #1e293b; }
  .chart-svg { width: 100%; height: auto; max-height: 440px; }
  .legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: var(--muted); margin-top: 8px; }
  .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 5px; vertical-align: middle; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 8px 10px; border-bottom: 1px solid #1e293b; text-align: left; }
  th { color: var(--muted); font-weight: 600; background: #0f172a; position: sticky; top: 0; }
  tr:hover td { background: rgba(56,189,248,0.05); }
  .mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
  .badge-pass { background: rgba(34,197,94,0.18); color: #4ade80; }
  .badge-warn { background: rgba(245,158,11,0.2); color: #fbbf24; }
  .badge-fail { background: rgba(239,68,68,0.2); color: #f87171; }
  .badge-info { background: rgba(56,189,248,0.18); color: #38bdf8; }
  .tabs { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; align-items: center; }
  .tab-btn { background: var(--panel2); border: 1px solid var(--border); color: var(--text); padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; }
  .tab-btn.active { background: var(--accent); color: #0f172a; border-color: var(--accent); font-weight: 700; }
  .vis-bar { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 8px; align-items: center; }
  .vis-chip { background: #0f172a; border: 1px solid #334155; color: #cbd5e1; padding: 3px 9px; border-radius: 999px; font-size: 11px; cursor: pointer; user-select: none; }
  .vis-chip.off { opacity: 0.4; text-decoration: line-through; }
  .pcb-svg { width: 100%; height: 420px; background: #020617; border-radius: 8px; border: 1px solid #1e293b; cursor: grab; }
  .pcb-svg:active { cursor: grabbing; }
  .muted { color: var(--muted); }
  @media print { .no-print { display: none !important; } body { background: #fff; color: #111; } .card, .kpi { border-color: #cbd5e1; background: #fff; } }
</style>
</head>
<body>
<div class="container">
  <header>
    <div>
      <h1>⚡ 嘉立创EDA DDR 布线调优分析报告 ${badge(activeAudit.status)}</h1>
      <div class="meta">工程：<strong>${esc(beforeAudit.projectName)}</strong> &nbsp;|&nbsp; 协议标准：<strong>${esc(beforeAudit.standard)}</strong> &nbsp;|&nbsp; 检测拓扑：<strong>${esc(beforeAudit.detectedTopology.toUpperCase())}</strong> &nbsp;|&nbsp; 生成时间：${esc(activeAudit.auditedAt)}</div>
    </div>
    <div class="meta" style="display:flex;align-items:center;gap:10px;">
      <span>Powered by <strong>@jlc-ddr-tuner v1.2</strong></span>
      <button class="tab-btn no-print" onclick="window.print()">打印 / 导出 PDF</button>
    </div>
  </header>

  <section class="kpi-grid">
    <div class="kpi">
      <div class="kpi-label">DDR 综合健康评分</div>
      <div class="kpi-val">${activeAudit.score}<span style="font-size:14px;color:var(--muted)">/100</span>${comparison ? deltaTag(comparison.scoreDelta, '分', false) : ''}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">最大字节组内偏斜 (DQ-DQS)</div>
      <div class="kpi-val">${activeAudit.summary.worstIntraByteSkewPs} ps${comparison ? deltaTag(comparison.worstIntraByteSkewDeltaPs, ' ps', true) : ''}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">最大差分对内偏斜 (P/N)</div>
      <div class="kpi-val">${activeAudit.summary.worstDiffSkewPs} ps${comparison ? deltaTag(comparison.worstDiffSkewDeltaPs, ' ps', true) : ''}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">最大 ADDR/CMD-CLK 偏斜</div>
      <div class="kpi-val">${activeAudit.summary.worstAddrCmdSkewPs} ps${comparison ? deltaTag(comparison.worstAddrCmdSkewDeltaPs, ' ps', true) : ''}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">最小综合时序裕量</div>
      <div class="kpi-val">${activeAudit.summary.minTimingMarginPs} ps${comparison ? deltaTag(comparison.minTimingMarginDeltaPs, ' ps', false) : ''}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">跨分割 / 串扰 / 原生 DRC</div>
      <div class="kpi-val">${activeAudit.summary.referencePlaneViolationCount} / ${activeAudit.summary.crosstalkViolationCount} / ${activeAudit.summary.nativeDrcViolationCount}</div>
    </div>
  </section>

  <section class="grid-2">
    <div class="card">
      <h2>PCB 拓扑、蛇形绕线与 SI 风险可视化（支持滚轮缩放 / 拖拽平移 / 按层显隐）</h2>
      <div class="tabs no-print">
        ${afterSnapshot ? `<button class="tab-btn active" onclick="showPcb('after', this)">优化后 PCB（含蛇形绕线）</button><button class="tab-btn" onclick="showPcb('before', this)">优化前原始 PCB</button>` : ''}
        <button class="tab-btn" onclick="zoomPcb(0.8)">放大 +</button>
        <button class="tab-btn" onclick="zoomPcb(1.25)">缩小 -</button>
        <button class="tab-btn" onclick="resetPcbZoom()">重置视图</button>
      </div>
      <div class="vis-bar no-print">
        <span class="vis-chip" onclick="toggleVis('top', this)">Top (L1)</span>
        <span class="vis-chip" onclick="toggleVis('bottom', this)">Bottom (L2)</span>
        <span class="vis-chip" onclick="toggleVis('inner', this)">内层 (L15+)</span>
        <span class="vis-chip" onclick="toggleVis('serp', this)">45° 蛇形线</span>
        <span class="vis-chip" onclick="toggleVis('pour', this)">参考铜皮</span>
        <span class="vis-chip" onclick="toggleVis('si', this)">SI 风险标记</span>
      </div>
      <div id="pcb-after">${renderPcbSvg(activeSnapshot, activeAudit, tuningPlan)}</div>
      ${afterSnapshot ? `<div id="pcb-before" style="display:none">${renderPcbSvg(beforeSnapshot, beforeAudit)}</div>` : ''}
      <div class="legend">
        <span><i class="dot" style="background:#ef4444"></i>Top 走线 / 跨分割告警</span>
        <span><i class="dot" style="background:#3b82f6"></i>Bottom 走线</span>
        <span><i class="dot" style="background:#22c55e"></i>Inner1 / GND 参考铜皮</span>
        <span><i class="dot" style="background:#22d3ee"></i>自动生成 45° 蛇形绕线</span>
        <span><i class="dot" style="background:#f59e0b"></i>3W/4W 串扰热点</span>
      </div>
    </div>

    <div class="card">
      <h2>时序偏斜对比（优化前 vs 优化后，单位 ps）</h2>
      <div class="legend" style="margin-bottom:8px">
        <span><i class="dot" style="background:#ef4444"></i>优化前超限</span>
        <span><i class="dot" style="background:#f59e0b"></i>优化前合格</span>
        <span><i class="dot" style="background:#22c55e"></i>优化后合格（绿区为规范窗口）</span>
      </div>
      ${renderSkewChart(beforeAudit, afterAudit)}
    </div>
  </section>

  <section class="card">
    <h2>物理叠层传播模型（Hammerstad-Jensen / IPC-2141）</h2>
    <table>
      <thead><tr><th>层 ID</th><th>层名</th><th>传输线结构</th><th>参考层</th><th>介质厚 H (mil)</th><th>介电常数 εr / εeff</th><th>传播延时 (ps/mil)</th><th>典型线宽 (mil)</th><th>估算阻抗 Z0 (Ω)</th></tr></thead>
      <tbody>
        ${activeAudit.layerPhysics
          .map(
            (l) => `<tr>
          <td class="mono">L${l.layerId}</td>
          <td>${esc(l.layerName)}</td>
          <td>${l.structure}</td>
          <td class="mono">${l.referenceLayerIds.map((r) => `L${r}`).join(', ') || '-'}</td>
          <td class="mono">${l.dielectricHeightMil}${l.dielectricHeightUpperMil ? ` / ${l.dielectricHeightUpperMil}` : ''}</td>
          <td class="mono">${l.erBulk} / ${l.erEffective}</td>
          <td class="mono"><strong>${l.propagationDelayPsPerMil}</strong></td>
          <td class="mono">${l.nominalWidthMil}</td>
          <td class="mono">${l.nominalZ0Ohm} Ω</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </section>

  ${
    tuningPlan
      ? `<section class="card">
    <h2>自动蛇形绕线调优闭环明细（共目标 ${tuningPlan.summary.totalNetsTargeted} 条网络，新增总长 ${tuningPlan.summary.totalAddedLengthMil} mil）</h2>
    <table>
      <thead><tr><th>网络</th><th>调优目标</th><th>原延时 (ps)</th><th>目标延时 (ps)</th><th>需补 (ps)</th><th>实际补偿 (ps)</th><th>残余误差 (ps)</th><th>绕线波峰/幅值</th><th>状态</th></tr></thead>
      <tbody>
        ${tuningPlan.actions
          .map((a) => {
            const bumps = a.replacements.reduce((s, r) => s + r.meanderCount, 0);
            const amp = a.replacements[0]?.amplitudeMil ?? 0;
            const st = a.status === 'planned' ? 'pass' : a.status === 'partial' ? 'warn' : 'fail';
            return `<tr>
              <td class="mono"><strong>${esc(a.net)}</strong></td>
              <td>${esc(a.reason)}</td>
              <td class="mono">${a.currentDelayPs}</td>
              <td class="mono">${a.targetDelayPs}</td>
              <td class="mono">+${a.requiredAddedDelayPs}</td>
              <td class="mono">+${a.achievedAddedDelayPs}</td>
              <td class="mono">${a.residualErrorPs}</td>
              <td class="mono">${bumps} 峰 / ${amp} mil</td>
              <td>${badge(st)}</td>
            </tr>`;
          })
          .join('')}
      </tbody>
    </table>
  </section>`
      : ''
  }

  <section class="card">
    <h2>工程整改清单 ECO（P0 阻断=${eco.summary.p0BlockingCount} · P1 时序=${eco.summary.p1TimingCount} · P2 优化=${eco.summary.p2OptimizationCount}）</h2>
    <table>
      <thead><tr><th>编号</th><th>级别</th><th>网络</th><th>层 / 坐标 (mil)</th><th>补偿量</th><th>可执行措施</th></tr></thead>
      <tbody>
        ${
          eco.items.length === 0
            ? '<tr><td colspan="6" style="text-align:center;color:#4ade80;padding:18px">✓ 当前无待整改项，所有 DDR 时序、串扰、跨分割、端接与 DRC 指标均已全部通过！</td></tr>'
            : eco.items
                .map((it) => {
                  const pBadge = it.priority === 'P0' ? 'fail' : it.priority === 'P1' ? 'warn' : 'info';
                  const loc = it.location ? `(${it.location.x.toFixed(0)}, ${it.location.y.toFixed(0)})` : '-';
                  const delta =
                    it.deltaMil !== undefined && it.deltaPs !== undefined
                      ? `${it.deltaMil >= 0 ? '+' : ''}${it.deltaMil} mil (${it.deltaPs >= 0 ? '+' : ''}${it.deltaPs} ps)`
                      : '-';
                  return `<tr>
          <td class="mono">${esc(it.id)}</td>
          <td>${badge(pBadge)}</td>
          <td class="mono">${esc(it.net ?? '-')}</td>
          <td class="mono">${it.layer ? `L${it.layer}` : '-'} ${loc}</td>
          <td class="mono">${delta}</td>
          <td style="font-size:12px"><strong>${esc(it.title)}</strong><div class="muted">${esc(it.action)}</div></td>
        </tr>`;
                })
                .join('')
        }
      </tbody>
    </table>
  </section>

  ${
    pinSwaps.swaps.length > 0
      ? `<section class="card">
    <h2>JEDEC 同字节组 DQ Pin-Swap 线序优化建议（发现 ${pinSwaps.totalSwapsSuggested} 对可互换，预计缩短 ${pinSwaps.totalEstimatedLengthSavedMil} mil）</h2>
    <table>
      <thead><tr><th>编号</th><th>字节组</th><th>建议互换网络</th><th>颗粒引脚</th><th>预计缩短</th><th>详细说明</th></tr></thead>
      <tbody>
        ${pinSwaps.swaps
          .map(
            (s) => `<tr>
          <td class="mono">${esc(s.id)}</td>
          <td>${s.channel ? `CH${esc(s.channel)} ` : ''}Byte${s.byteLane}</td>
          <td class="mono">${esc(s.netA)} ↔ ${esc(s.netB)}</td>
          <td class="mono">${esc(s.netADramPin)} ↔ ${esc(s.netBDramPin)}</td>
          <td class="mono">${s.estimatedLengthSavedMil} mil</td>
          <td style="font-size:12px">${esc(s.summary)}</td>
        </tr>`,
          )
          .join('')}
      </tbody>
    </table>
  </section>`
      : ''
  }
</div>
<script>
var origViewBoxes = {};
document.querySelectorAll('.pcb-svg').forEach(function(svg, idx) {
  svg.dataset.svgIdx = String(idx);
  origViewBoxes[idx] = svg.getAttribute('viewBox');
  svg.addEventListener('wheel', function(e) {
    e.preventDefault();
    var factor = e.deltaY < 0 ? 0.85 : 1.18;
    scaleSvg(svg, factor);
  }, { passive: false });
  var dragging = false, sx = 0, sy = 0, vb0 = null;
  svg.addEventListener('mousedown', function(e) {
    dragging = true; sx = e.clientX; sy = e.clientY;
    vb0 = svg.getAttribute('viewBox').split(' ').map(Number);
  });
  window.addEventListener('mousemove', function(e) {
    if (!dragging || !vb0) return;
    var rect = svg.getBoundingClientRect();
    var dx = (e.clientX - sx) * (vb0[2] / Math.max(rect.width, 1));
    var dy = (e.clientY - sy) * (vb0[3] / Math.max(rect.height, 1));
    svg.setAttribute('viewBox', (vb0[0] - dx).toFixed(1) + ' ' + (vb0[1] - dy).toFixed(1) + ' ' + vb0[2].toFixed(1) + ' ' + vb0[3].toFixed(1));
  });
  window.addEventListener('mouseup', function() { dragging = false; });
});
function getActiveSvg() {
  var after = document.getElementById('pcb-after');
  if (after && after.style.display !== 'none') return after.querySelector('.pcb-svg');
  var bef = document.getElementById('pcb-before');
  return bef ? bef.querySelector('.pcb-svg') : document.querySelector('.pcb-svg');
}
function scaleSvg(svg, factor) {
  if (!svg) return;
  var vb = svg.getAttribute('viewBox').split(' ').map(Number);
  var nw = vb[2] * factor, nh = vb[3] * factor;
  var nx = vb[0] + (vb[2] - nw) / 2, ny = vb[1] + (vb[3] - nh) / 2;
  svg.setAttribute('viewBox', nx.toFixed(1) + ' ' + ny.toFixed(1) + ' ' + nw.toFixed(1) + ' ' + nh.toFixed(1));
}
function zoomPcb(factor) { scaleSvg(getActiveSvg(), factor); }
function resetPcbZoom() {
  var svg = getActiveSvg();
  if (svg && origViewBoxes[svg.dataset.svgIdx]) svg.setAttribute('viewBox', origViewBoxes[svg.dataset.svgIdx]);
}
function toggleVis(group, chip) {
  var off = chip.classList.toggle('off');
  document.querySelectorAll('[data-vis="' + group + '"]').forEach(function(el) {
    el.style.display = off ? 'none' : '';
  });
}
function showPcb(mode, btn) {
  document.getElementById('pcb-after').style.display = mode === 'after' ? 'block' : 'none';
  var bef = document.getElementById('pcb-before');
  if (bef) bef.style.display = mode === 'before' ? 'block' : 'none';
  btn.parentElement.querySelectorAll('.tab-btn').forEach(function(b) {
    if (b.textContent.indexOf('PCB') >= 0) b.classList.remove('active');
  });
  btn.classList.add('active');
}
</script>
</body>
</html>`;
}
