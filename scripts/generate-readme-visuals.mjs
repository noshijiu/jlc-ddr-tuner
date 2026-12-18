import fs from 'node:fs';
import path from 'node:path';
import { applyTuningPlanToSnapshot } from '../packages/core/dist/index.js';

const assetsDir = path.resolve('docs/assets');
fs.mkdirSync(assetsDir, { recursive: true });

function escXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layerColor(layer) {
  if (layer === 1) return '#ef4444';
  if (layer === 2) return '#3b82f6';
  if (layer === 15) return '#22c55e';
  if (layer === 16) return '#f59e0b';
  return '#94a3b8';
}

function renderMiniBoardGroup(snapshot, opts) {
  const { ox, oy, w, h, title, subtitle, serpIds, violations = [] } = opts;
  let minX = 100, minY = 100, maxX = 3100, maxY = 2700;
  if (snapshot.boardOutline?.points?.length) {
    minX = Math.min(...snapshot.boardOutline.points.map((p) => p.x));
    minY = Math.min(...snapshot.boardOutline.points.map((p) => p.y));
    maxX = Math.max(...snapshot.boardOutline.points.map((p) => p.x));
    maxY = Math.max(...snapshot.boardOutline.points.map((p) => p.y));
  }
  const bw = maxX - minX;
  const bh = maxY - minY;
  const pad = 28;
  const scale = Math.min((w - pad * 2) / bw, (h - 58 - pad) / bh);
  const tx = ox + (w - bw * scale) / 2 - minX * scale;
  const ty = oy + 46 + (h - 58 - bh * scale) / 2 - minY * scale;
  const X = (x) => (x * scale + tx).toFixed(1);
  const Y = (y) => (y * scale + ty).toFixed(1);

  const out = [];
  out.push(`<rect x="${ox}" y="${oy}" width="${w}" height="${h}" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.2"/>`);
  out.push(`<text x="${ox + 16}" y="${oy + 24}" fill="#f8fafc" font-size="14" font-weight="700" font-family="system-ui,sans-serif">${escXml(title)}</text>`);
  out.push(`<text x="${ox + 16}" y="${oy + 41}" fill="#94a3b8" font-size="11.5" font-family="monospace">${escXml(subtitle)}</text>`);

  // Board outline
  out.push(`<rect x="${X(minX)}" y="${Y(minY)}" width="${(bw * scale).toFixed(1)}" height="${(bh * scale).toFixed(1)}" fill="#020617" stroke="#eab308" stroke-width="1.2"/>`);

  // Pours
  for (const pr of snapshot.pours || []) {
    const pts = pr.polygon.points.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ');
    const fill = /^GND/i.test(pr.net) ? 'rgba(34,197,94,0.10)' : 'rgba(245,158,11,0.06)';
    const stroke = /^GND/i.test(pr.net) ? 'rgba(34,197,94,0.45)' : 'rgba(245,158,11,0.28)';
    out.push(`<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-dasharray="4 3" stroke-width="0.9"/>`);
  }

  // Tracks
  for (const t of snapshot.tracks || []) {
    const isSerp = serpIds?.has(t.id);
    const stroke = isSerp ? '#22d3ee' : layerColor(t.layer);
    const sw = isSerp ? 1.8 : 1.3;
    out.push(`<line x1="${X(t.start.x)}" y1="${Y(t.start.y)}" x2="${X(t.end.x)}" y2="${Y(t.end.y)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>`);
  }

  // Pads & vias
  for (const p of snapshot.pads || []) {
    out.push(`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="2.2" fill="#facc15"/>`);
  }
  for (const v of snapshot.vias || []) {
    out.push(`<circle cx="${X(v.x)}" cy="${Y(v.y)}" r="2.6" fill="#e2e8f0" stroke="#475569" stroke-width="0.8"/>`);
  }

  // Components
  for (const c of snapshot.components || []) {
    out.push(`<text x="${X(c.x)}" y="${(Number(Y(c.y)) - 4).toFixed(1)}" fill="#cbd5e1" font-size="9.5" font-family="monospace" font-weight="700" text-anchor="middle">${escXml(c.designator)}</text>`);
  }

  // Violation highlights
  for (const v of violations) {
    out.push(`<circle cx="${X(v.x)}" cy="${Y(v.y)}" r="9" fill="rgba(239,68,68,0.25)" stroke="${v.color}" stroke-width="1.8"/>`);
    out.push(`<text x="${(Number(X(v.x)) + 12).toFixed(1)}" y="${(Number(Y(v.y)) + 4).toFixed(1)}" fill="${v.color}" font-size="10" font-weight="700" font-family="system-ui,sans-serif">${escXml(v.label)}</text>`);
  }

  return out.join('\n');
}

// 1. DDR4 6-layer Before vs After visual
const ddr4Snap = JSON.parse(fs.readFileSync('benchmarks/ddr4-p2p-x16-6layer/ddr4-p2p-x16-6layer.snapshot.json', 'utf8'));
const ddr4Closed = JSON.parse(fs.readFileSync('benchmarks/ddr4-p2p-x16-6layer/closed-loop.json', 'utf8'));
const ddr4After = applyTuningPlanToSnapshot(ddr4Snap, ddr4Closed.plan);
const ddr4SerpIds = new Set(ddr4After.tracks.filter((t) => t.id.includes('_serp_')).map((t) => t.id));

const svg1 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 470" width="1120" height="470">
  <rect width="1120" height="470" fill="#020617" rx="14"/>
  <text x="24" y="34" fill="#f8fafc" font-size="17" font-weight="700" font-family="system-ui,sans-serif">DDR4-2400 6-Layer Mixed Microstrip (L1) + Stripline (L16) — Live JLCEDA Pro Closed-Loop Tuning</text>
  <text x="24" y="54" fill="#38bdf8" font-size="12" font-family="monospace">${escXml('Score: 0 → 90/100 | Byte Skew: 46.08 → 0.12 ps (-99.7%) | Diff Skew: 12.36 → 0.07 ps | CA Skew: 41.71 → 0.02 ps | Cold-Reopen Native DRC: 0')}</text>
  ${renderMiniBoardGroup(ddr4Snap, { ox: 20, oy: 70, w: 530, h: 360, title: 'Before Tuning (Original PCB)', subtitle: 'Worst Byte Skew: 46.08 ps | Timing Failures: 15 | Min Margin: -31.08 ps' })}
  ${renderMiniBoardGroup(ddr4After, { ox: 570, oy: 70, w: 530, h: 360, title: 'After Tuning (472 Chamfered 45° Serpentine Segments)', subtitle: 'Worst Byte Skew: 0.12 ps | Timing Failures: 0 | Native DRC: 0 (PASS)', serpIds: ddr4SerpIds })}
  <g transform="translate(24,448)" font-family="system-ui,sans-serif" font-size="11.5" fill="#94a3b8">
    <circle cx="6" cy="-4" r="4.5" fill="#ef4444"/><text x="16" y="0">Top Microstrip (L1)</text>
    <circle cx="150" cy="-4" r="4.5" fill="#f59e0b"/><text x="160" y="0">Inner2 Stripline (L16)</text>
    <circle cx="315" cy="-4" r="4.5" fill="#22d3ee"/><text x="325" y="0">Auto 45° Chamfered Serpentine</text>
    <circle cx="530" cy="-4" r="4.5" fill="#22c55e"/><text x="540" y="0">GND Reference Plane</text>
    <circle cx="690" cy="-4" r="4.5" fill="#facc15"/><text x="700" y="0">Pads / Vias</text>
  </g>
</svg>`;
fs.writeFileSync(path.join(assetsDir, 'ddr4-6layer-before-after.svg'), svg1, 'utf8');

// 2. DDR3 Fly-by SI showcase (Split plane + 3W crosstalk + obstacle avoidance)
const flySnap = JSON.parse(fs.readFileSync('benchmarks/ddr3-flyby-dual-dram/ddr3-flyby-dual-dram.snapshot.json', 'utf8'));
const flyClosed = JSON.parse(fs.readFileSync('benchmarks/ddr3-flyby-dual-dram/closed-loop.json', 'utf8'));
const flyAfter = applyTuningPlanToSnapshot(flySnap, flyClosed.plan);
const flySerpIds = new Set(flyAfter.tracks.filter((t) => t.id.includes('_serp_')).map((t) => t.id));
const flyViolations = [
  ...flyClosed.comparison.before.referencePlaneViolations.map((v) => ({
    x: v.crossingPoint.x,
    y: v.crossingPoint.y,
    color: '#ef4444',
    label: `GND Split (${v.net})`,
  })),
  ...flyClosed.comparison.before.crosstalkViolations.map((v) => ({
    x: v.location.x,
    y: v.location.y,
    color: '#f59e0b',
    label: `3W Crosstalk (${v.netA}/${v.netB})`,
  })),
];

const svg2 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 470" width="1120" height="470">
  <rect width="1120" height="470" fill="#020617" rx="14"/>
  <text x="24" y="34" fill="#f8fafc" font-size="17" font-weight="700" font-family="system-ui,sans-serif">DDR3-1600 4-Layer Fly-by Dual-DRAM — SI Diagnostics (GND Split / 3W Crosstalk / VTT) + Collision-Free Tuning</text>
  <text x="24" y="54" fill="#38bdf8" font-size="12" font-family="monospace">${escXml('Diff Skew: 12.32 → 0.12 ps | CA Skew: 53.13 → 0.11 ps | Detected: L2 GND Split (DDR3_A1), 3W Crosstalk (DQ6/DQ7), Missing VTT (WE_N)')}</text>
  ${renderMiniBoardGroup(flySnap, { ox: 20, oy: 70, w: 530, h: 360, title: 'SI Defect Detection Overlay (Before)', subtitle: 'Pinpoints exact coordinates for L2 GND split slot & 3W crosstalk', violations: flyViolations })}
  ${renderMiniBoardGroup(flyAfter, { ox: 570, oy: 70, w: 530, h: 360, title: 'After Collision-Free Tuning (488 Segments)', subtitle: 'Diff 0.12 ps | CA 0.11 ps | Safely avoids tight DQ6/DQ7 corridor', serpIds: flySerpIds, violations: flyViolations })}
  <g transform="translate(24,448)" font-family="system-ui,sans-serif" font-size="11.5" fill="#94a3b8">
    <circle cx="6" cy="-4" r="4.5" fill="#ef4444"/><text x="16" y="0">Top Traces / L2 GND Split Alert</text>
    <circle cx="220" cy="-4" r="4.5" fill="#f59e0b"/><text x="230" y="0">3W Crosstalk Hotspot</text>
    <circle cx="385" cy="-4" r="4.5" fill="#22d3ee"/><text x="395" y="0">Auto 45° Serpentine (+4006.9 mil)</text>
    <circle cx="615" cy="-4" r="4.5" fill="#22c55e"/><text x="625" y="0">L2 GND Pour (with Split Gap)</text>
  </g>
</svg>`;
fs.writeFileSync(path.join(assetsDir, 'ddr3-flyby-si-showcase.svg'), svg2, 'utf8');

// 3. Multi-benchmark Skew Convergence Bar Chart (All 5 Live JLCEDA Pro Benchmarks: DDR3 / DDR4 / LPDDR4X / DDR5)
const tbClosed = JSON.parse(fs.readFileSync('benchmarks/ddr3-tbranch-dual-dram/closed-loop.json', 'utf8'));
const lpClosed = JSON.parse(fs.readFileSync('benchmarks/lpddr4x-dualch-6layer/closed-loop.json', 'utf8'));
const d5Closed = JSON.parse(fs.readFileSync('benchmarks/ddr5-subch-8layer/closed-loop.json', 'utf8'));
const bars = [
  { label: 'DDR3 Fly-by: Diff Skew (ps)', before: flyClosed.comparison.before.summary.worstDiffSkewPs, after: flyClosed.comparison.after.summary.worstDiffSkewPs, limit: 8 },
  { label: 'DDR3 Fly-by: CA-CLK Skew (ps)', before: flyClosed.comparison.before.summary.worstAddrCmdSkewPs, after: flyClosed.comparison.after.summary.worstAddrCmdSkewPs, limit: 40 },
  { label: 'DDR4 6L: Byte Lane Skew (ps)', before: ddr4Closed.comparison.before.summary.worstIntraByteSkewPs, after: ddr4Closed.comparison.after.summary.worstIntraByteSkewPs, limit: 15 },
  { label: 'DDR4 6L: Diff Skew (ps)', before: ddr4Closed.comparison.before.summary.worstDiffSkewPs, after: ddr4Closed.comparison.after.summary.worstDiffSkewPs, limit: 5 },
  { label: 'DDR4 6L: CA-CLK Skew (ps)', before: ddr4Closed.comparison.before.summary.worstAddrCmdSkewPs, after: ddr4Closed.comparison.after.summary.worstAddrCmdSkewPs, limit: 30 },
  { label: 'DDR3 T-Branch: Byte Skew (ps)', before: tbClosed.comparison.before.summary.worstIntraByteSkewPs, after: tbClosed.comparison.after.summary.worstIntraByteSkewPs, limit: 25 },
  { label: 'DDR3 T-Branch: Diff Skew (ps)', before: tbClosed.comparison.before.summary.worstDiffSkewPs, after: tbClosed.comparison.after.summary.worstDiffSkewPs, limit: 10 },
  { label: 'LPDDR4X 6L DualCh: Byte (ps)', before: lpClosed.comparison.before.summary.worstIntraByteSkewPs, after: lpClosed.comparison.after.summary.worstIntraByteSkewPs, limit: 5 },
  { label: 'LPDDR4X 6L DualCh: Diff (ps)', before: lpClosed.comparison.before.summary.worstDiffSkewPs, after: lpClosed.comparison.after.summary.worstDiffSkewPs, limit: 2 },
  { label: 'LPDDR4X 6L DualCh: CA (ps)', before: lpClosed.comparison.before.summary.worstAddrCmdSkewPs, after: lpClosed.comparison.after.summary.worstAddrCmdSkewPs, limit: 10 },
  { label: 'DDR5 8L SubCh: Byte (ps)', before: d5Closed.comparison.before.summary.worstIntraByteSkewPs, after: d5Closed.comparison.after.summary.worstIntraByteSkewPs, limit: 5 },
  { label: 'DDR5 8L SubCh: Diff (ps)', before: d5Closed.comparison.before.summary.worstDiffSkewPs, after: d5Closed.comparison.after.summary.worstDiffSkewPs, limit: 2 },
  { label: 'DDR5 8L SubCh: CA (ps)', before: d5Closed.comparison.before.summary.worstAddrCmdSkewPs, after: d5Closed.comparison.after.summary.worstAddrCmdSkewPs, limit: 12 },
];

const maxVal = 92;
const chartX = 270;
const chartW = 680;
const rowH = 36;
const svg3Rows = bars.map((b, i) => {
  const y = 78 + i * rowH;
  const bw = Math.max(4, (b.before / maxVal) * chartW);
  const aw = Math.max(4, (b.after / maxVal) * chartW);
  const lx = chartX + (b.limit / maxVal) * chartW;
  return `
    <text x="${chartX - 12}" y="${y + 15}" fill="#e2e8f0" font-size="12" font-family="monospace" text-anchor="end">${escXml(b.label)}</text>
    <rect x="${chartX}" y="${y}" width="${bw.toFixed(1)}" height="11" rx="3" fill="#ef4444"/>
    <text x="${(chartX + bw + 6).toFixed(1)}" y="${y + 10}" fill="#fca5a5" font-size="11" font-family="monospace">${b.before.toFixed(2)} ps</text>
    <rect x="${chartX}" y="${y + 14}" width="${aw.toFixed(1)}" height="11" rx="3" fill="#22c55e"/>
    <text x="${(chartX + aw + 6).toFixed(1)}" y="${y + 24}" fill="#86efac" font-size="11" font-family="monospace" font-weight="700">${escXml(`${b.after.toFixed(2)} ps (limit ≤ ${b.limit} ps)`)}</text>
    <line x1="${lx.toFixed(1)}" y1="${y - 3}" x2="${lx.toFixed(1)}" y2="${y + 28}" stroke="#38bdf8" stroke-dasharray="3 2" stroke-width="1.2"/>
  `;
}).join('\n');

const svg3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 ${98 + bars.length * rowH}" width="1120" height="${98 + bars.length * rowH}">
  <rect width="1120" height="${98 + bars.length * rowH}" fill="#0f172a" rx="14"/>
  <text x="24" y="34" fill="#f8fafc" font-size="16" font-weight="700" font-family="system-ui,sans-serif">Measured Timing Skew Convergence Across All 5 Live JLCEDA Pro (.eprj3) Benchmarks (DDR3–DDR5)</text>
  <g transform="translate(24,56)" font-family="system-ui,sans-serif" font-size="11.5" fill="#94a3b8">
    <rect x="0" y="-10" width="12" height="10" rx="2" fill="#ef4444"/><text x="18" y="-1">Before Tuning</text>
    <rect x="120" y="-10" width="12" height="10" rx="2" fill="#22c55e"/><text x="138" y="-1">After Live JLCEDA Pro Serpentine Writeback</text>
    <line x1="420" y1="-5" x2="442" y2="-5" stroke="#38bdf8" stroke-dasharray="3 2" stroke-width="1.8"/><text x="450" y="-1">JEDEC Spec Limit</text>
  </g>
  ${svg3Rows}
</svg>`;
fs.writeFileSync(path.join(assetsDir, 'skew-convergence-chart.svg'), svg3, 'utf8');

console.log('✓ Generated 3 SVG visuals in docs/assets/');
