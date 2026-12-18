/**
 * Production IC package pin-delay parser supporting:
 * 1. JSON map: { "U1.A1": 42.5, "DDR_DQ0": 38.2 }
 * 2. Xilinx Vivado CSV pin-delay exports (Min Trace Delay + Max Trace Delay -> midpoint in ps)
 * 3. Generic CSV/TSV tables: "Designator,Pin,Delay_ps" or "Net,Delay_ps" or "U1.A1,42.5"
 * 4. Datasheet whitespace-separated paste: "DDR_DQ0 38.5ps" or "A12 41.2" (with optional defaultDesignator)
 *
 * Units supported: ps (default), ns (x1000), mm (~6.2 ps/mm FR4/BT substrate), mil (~0.158 ps/mil), um (~0.0062 ps/um).
 */

export interface PackageDelayParseResult {
  delaysPs: Record<string, number>;
  entriesCount: number;
  detectedFormat: 'json' | 'vivado-csv' | 'csv' | 'text';
  warnings: string[];
}

function convertToPs(value: number, unitHint?: string): number {
  const u = (unitHint ?? '').trim().toLowerCase();
  if (u === 'ns') return value * 1000;
  if (u === 'mm') return value * 6.2; // typical BGA organic substrate ~161 mm/ns
  if (u === 'mil') return value * 0.1575;
  if (u === 'um' || u === 'µm') return value * 0.0062;
  return value; // ps
}

function parseNumWithUnit(raw: string, fallbackUnit?: string): number | null {
  const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*(ps|ns|mm|mil|um|µm)?$/i);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val)) return null;
  return Number(convertToPs(val, m[2] ?? fallbackUnit).toFixed(3));
}

export function parsePackageDelayTable(
  rawText: string,
  options?: { defaultDesignator?: string },
): PackageDelayParseResult {
  const trimmed = rawText.trim();
  const warnings: string[] = [];
  const delaysPs: Record<string, number> = {};
  const defaultDes = options?.defaultDesignator?.trim();

  if (!trimmed) {
    return { delaysPs, entriesCount: 0, detectedFormat: 'text', warnings: ['Empty input'] };
  }

  // 1. JSON map
  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    for (const [k, v] of Object.entries(parsed)) {
      const key = k.trim();
      if (!key) continue;
      if (typeof v === 'number' && Number.isFinite(v)) {
        delaysPs[key] = Number(v.toFixed(3));
      } else if (typeof v === 'string') {
        const ps = parseNumWithUnit(v);
        if (ps !== null) delaysPs[key] = ps;
      }
    }
    return {
      delaysPs,
      entriesCount: Object.keys(delaysPs).length,
      detectedFormat: 'json',
      warnings,
    };
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('//'));

  if (lines.length === 0) {
    return { delaysPs, entriesCount: 0, detectedFormat: 'text', warnings: ['No data lines found'] };
  }

  // Detect Vivado Pin Delay CSV header
  const headerIdx = lines.findIndex((l) => /min\s*trace\s*delay/i.test(l) || /pin\s*number/i.test(l));
  if (headerIdx >= 0 && lines[headerIdx].includes(',')) {
    const cols = lines[headerIdx].split(',').map((c) => c.trim().toLowerCase());
    const pinNumIdx = cols.findIndex((c) => c === 'pin number' || c === 'pin' || c === 'ball');
    const sigIdx = cols.findIndex((c) => c === 'signal name' || c === 'net' || c === 'net name');
    const pinNameIdx = cols.findIndex((c) => c === 'pin name');
    const minIdx = cols.findIndex((c) => c.includes('min trace delay') || c.includes('min delay'));
    const maxIdx = cols.findIndex((c) => c.includes('max trace delay') || c.includes('max delay'));
    const singleIdx = cols.findIndex((c) => c.includes('delay'));
    const unitHint = cols[minIdx >= 0 ? minIdx : singleIdx]?.match(/\((ps|ns|mm|mil|um)\)/i)?.[1];

    for (let i = headerIdx + 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map((s) => s.trim());
      if (parts.length < 2) continue;
      let ps: number | null = null;
      if (minIdx >= 0 && maxIdx >= 0 && parts[minIdx] && parts[maxIdx]) {
        const a = parseNumWithUnit(parts[minIdx], unitHint);
        const b = parseNumWithUnit(parts[maxIdx], unitHint);
        if (a !== null && b !== null) ps = Number(((a + b) / 2).toFixed(3));
      } else if (singleIdx >= 0 && parts[singleIdx]) {
        ps = parseNumWithUnit(parts[singleIdx], unitHint);
      }
      if (ps === null) continue;
      if (pinNumIdx >= 0 && parts[pinNumIdx] && defaultDes) {
        delaysPs[`${defaultDes}.${parts[pinNumIdx]}`] = ps;
      } else if (pinNumIdx >= 0 && parts[pinNumIdx] && parts[pinNumIdx].includes('.')) {
        delaysPs[parts[pinNumIdx]] = ps;
      }
      for (const idx of [sigIdx, pinNameIdx]) {
        if (idx >= 0 && parts[idx] && parts[idx] !== 'NC' && parts[idx] !== '-') {
          delaysPs[parts[idx]] = ps;
        }
      }
    }
    return {
      delaysPs,
      entriesCount: Object.keys(delaysPs).length,
      detectedFormat: 'vivado-csv',
      warnings,
    };
  }

  // Generic CSV/TSV or whitespace table
  const isCsv = lines.some((l) => l.includes(',') || l.includes('\t'));
  let colUnitHint: string | undefined;
  let startRow = 0;

  // Check if first row is a header
  if (/(?:net|pin|ball|designator|signal|delay|length|ps|ns|mm)/i.test(lines[0]) && !/\d/.test(lines[0].split(/[,\t\s]+/).pop() ?? '')) {
    const unitMatch = lines[0].match(/\((ps|ns|mm|mil|um)\)|\b(ps|ns|mm|mil|um)\b/i);
    colUnitHint = unitMatch?.[1] ?? unitMatch?.[2];
    startRow = 1;
  }

  for (let i = startRow; i < lines.length; i++) {
    const parts = isCsv
      ? lines[i].split(/[,\t]+/).map((s) => s.trim()).filter(Boolean)
      : lines[i].split(/\s+/).map((s) => s.trim()).filter(Boolean);
    if (parts.length < 2) continue;

    if (parts.length >= 3) {
      // Try "Designator, Pin, Delay" (e.g. U1, A12, 42.5)
      const ps = parseNumWithUnit(parts[2], colUnitHint);
      if (ps !== null) {
        const key = `${parts[0]}.${parts[1]}`;
        delaysPs[key] = ps;
        continue;
      }
    }

    const ps = parseNumWithUnit(parts[parts.length - 1], colUnitHint);
    if (ps === null) {
      warnings.push(`Line ${i + 1} skipped: could not parse delay "${parts[parts.length - 1]}"`);
      continue;
    }
    let key = parts[0];
    if (defaultDes && /^[A-Z]{1,2}\d{1,2}$/i.test(key) && !key.includes('.')) {
      key = `${defaultDes}.${key}`;
    }
    delaysPs[key] = ps;
  }

  return {
    delaysPs,
    entriesCount: Object.keys(delaysPs).length,
    detectedFormat: isCsv ? 'csv' : 'text',
    warnings,
  };
}
