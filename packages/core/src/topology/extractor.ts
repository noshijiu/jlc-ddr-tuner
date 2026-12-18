import { dist2D, pointToSegmentDistance } from '../geometry/geom.js';
import {
  buildLayerPhysicsModels,
  calcSegmentDelayPs,
  calcTraceImpedanceOnLayer,
  calcViaDelayAndStub,
} from '../physics/stackup.js';
import type {
  DdrSignalGroupKind,
  DdrStandard,
  DdrTopologyType,
  LayerPhysicsModel,
  NetClassification,
  NetTopologyAnalysis,
  PcbComponent,
  PcbPad,
  PcbSnapshot,
  PcbTrackSegment,
  PcbVia,
  PinPairRoute,
  Point2D,
} from '../types.js';

const SNAP_TOLERANCE_MIL = 2.0;

/**
 * Classify a single PCB net name into DDR signal group, byte lane, bit index, and diff polarity.
 */
export function classifyDdrNet(rawNet: string): NetClassification {
  const net = rawNet.trim();
  if (!net) return { net, groupKind: 'OTHER', isDdr: false };

  // Split hierarchical schematic sheet paths (e.g. "/DDR3/DRAM_DATA0", "/Zynq_B502_DDR/DDR_~{RAS}")
  const slashIdx = net.lastIndexOf('/');
  const sheetPath = slashIdx >= 0 ? net.slice(0, slashIdx).toUpperCase() : '';
  const leafRaw = slashIdx >= 0 ? net.slice(slashIdx + 1) : net;
  const sheetHasDdrContext = /(DDR[2345]?|LPDDR[345]?X?|DRAM\d*|SDRAM)/i.test(sheetPath);

  // Normalize KiCad overbar syntax "~{RAS}" -> "RAS_N", and DDR4 multiplexed pin aliases
  // like "A10\AP", "A12\~{BC}", "A14\~{WE}", "CKE1\NC", "ODT1\NC"
  const leafNoAlias = leafRaw.replace(/\\+(?:AP|~?\{?BC\}?|~?\{?WE\}?|~?\{?CAS\}?|~?\{?RAS\}?|NC)$/i, '');
  const leafNorm = leafNoAlias.replace(/~\{([^}]+)\}/g, '$1_N');
  const upper = leafNorm.toUpperCase();

  // Ignore obvious power/ground/reference/calibration/peripheral/FPGA-generic-IO nets
  if (
    /^(GND|AGND|DGND|PGND|VSS|VDD|VDDQ|VTT|VPP|VCC|3V3|5V|1V2|1V35|1V5|1V8|2V5|NC|N\/C)$/i.test(upper) ||
    /(^|_)(GND|VSS|VDD|VDDQ|VPP|VCC|VTT|VRN|VRP|ZQ\d*|ZQPAD|PRESENCE)(_|$)/i.test(upper) ||
    /^(IO_L\d+|SD\d+_|ETH_|USB_|SAI\d*_|ECSPI\d*_|UART\d*_|SPI\d*_|QSPI_|HR_|HDMI\d*_|PCIE_|RGMII_|FPDI_|JTAG_|FLASH_|I2C\d*_|PS_CLK|PS_MIO|NET-\(|UNCONNECTED-)/i.test(upper)
  ) {
    return { net, groupKind: 'OTHER', isDdr: false };
  }

  // Exclude post-series-resistor termination stub nets like "DDR_A0_T", "DDR_RAS_N_T", "DDR_ODT_T"
  // (they are automatically bridged into their parent XNET across the 2-pin series resistor!).
  // Keep genuine differential "_T" clocks/strobes like "CK_T" / "DQS0_T" / "DQS0_A_T".
  if (/_T$/i.test(upper) && !/(?:DQS\d*|CLK\d*|CK\d*)(?:[_-][AB01])?_T$/i.test(upper)) {
    return { net, groupKind: 'OTHER', isDdr: false };
  }

  // Strip optional DDR/DRAM prefix like DDR3_, DDR4_, DDR_, DRAM0_, LPDDR4_, LPDDR4X_, DDR5_, PS_DDR_
  const hasExplicitDdrPrefix =
    sheetHasDdrContext ||
    /(^|_)(DDR[2345]?|LPDDR[345]?X?|DRAM\d*|SDRAM|MEM)(_|\b)/i.test(upper);
  let stripped = upper
    .replace(/^(?:PS_)?(LPDDR[345]?X?|DDR[2345]?|DRAM\d*|SDRAM|MEM)[_-]?/i, '')
    .replace(/^S(?=DQS\d*)/i, '')
    .replace(/^SD(?=CLK\d*|CK\d*|BA\d|CKE\d*|WE)/i, '');

  // Extract optional dual-channel tag for LPDDR4/LPDDR4X/DDR5 (e.g. CHA_DQ0, CHB_CA2, CH0_DQS0_T, DQ0_A, DQS0_B_T)
  let channel: string | undefined;
  const chPrefix = stripped.match(/^(?:CH|CHANNEL)[_-]?([AB01])[_-](.+)$/i);
  if (chPrefix) {
    channel = chPrefix[1].toUpperCase();
    stripped = chPrefix[2];
  } else {
    const chMid = stripped.match(/^(.+?)[_-]([AB])([_-][PNTCB]|\+|-|#)?$/i);
    if (chMid && hasExplicitDdrPrefix && /^(?:DQ\d*|DQS\d*|DMI\d*|DM\d*|CA\d+|CK\d*|CLK\d*|CS\d*|CKE\d*)$/i.test(chMid[1])) {
      channel = chMid[2].toUpperCase();
      stripped = `${chMid[1]}${chMid[3] ?? ''}`;
    }
  }
  const chTag = channel ? `_CH${channel}` : '';
  const channelLaneOffset = channel === 'B' || channel === '1' ? 2 : 0;

  // Helper to extract differential polarity
  const parseDiffPolarity = (s: string): { polarity?: 'P' | 'N'; base: string } => {
    if (/(?:_P|\+|_T|_DP)$/i.test(s)) {
      return { polarity: 'P', base: s.replace(/(?:_P|\+|_T|_DP)$/i, '') };
    }
    if (/(?:_N|-|#|\b_C|_DN|_B)$/i.test(s) || /_C$/i.test(s) || /#$/.test(s)) {
      return { polarity: 'N', base: s.replace(/(?:_N|-|#|_C|_DN|_B)$/i, '') };
    }
    return { base: s };
  };

  // 1. VREF
  if (/^VREF(CA|DQ|\d*)?$/i.test(stripped) && hasExplicitDdrPrefix) {
    return { net, groupKind: 'VREF', isDdr: true };
  }

  // 2. DQS differential strobe (e.g. DQS0_P, DQS0_N, LDQS_P, UDQS_N, DQS1+, DQS1-, SDQS0_P, DQS0_T, DQS0_C)
  const dqsMatch = stripped.match(/^(?:([LU])?DQS(\d*))(_?[PNTCB]|\+|-|#)?$/i);
  if (dqsMatch) {
    const lu = dqsMatch[1]?.toUpperCase();
    const numStr = dqsMatch[2];
    let lane = 0;
    if (numStr && numStr.length > 0) {
      lane = parseInt(numStr, 10);
    } else if (lu === 'U') {
      lane = 1;
    } else {
      lane = 0;
    }
    const { polarity } = parseDiffPolarity(stripped);
    const resolvedPol: 'P' | 'N' = polarity ?? 'P';
    const effectiveLane = lane < 2 && channelLaneOffset > 0 ? lane + channelLaneOffset : lane;
    return {
      net,
      groupKind: 'DQS',
      channel,
      byteLane: effectiveLane,
      diffPolarity: resolvedPol,
      diffPairName: `DDR${chTag}_DQS${lane}`,
      isDdr: true,
    };
  }

  // 2.5 Clock Enable variant "CK_E" / "CKE" (must come BEFORE CLK match!)
  if (/^(?:CK_?E|CKE)(\d*)$/i.test(stripped) && (hasExplicitDdrPrefix || /^CKE\d*$/i.test(stripped))) {
    return { net, groupKind: 'CTRL', channel, isDdr: true };
  }

  // 3. CLK differential clock (e.g. CLK_P, CLK_N, CK0_P, CK0_N, CK_T, CK_C, CLK0+, CLK0-, SDCLK0_P)
  const clkMatch = stripped.match(/^(?:CLK|CK)(\d*)(_?[PNTCB]|\+|-|#)?$/i);
  if (clkMatch && (hasExplicitDdrPrefix || /^CK\d*(_?[PNTC]|\+|-|#)$/i.test(stripped))) {
    const idx = clkMatch[1] || '0';
    const { polarity } = parseDiffPolarity(stripped);
    const resolvedPol: 'P' | 'N' = polarity ?? 'P';
    return {
      net,
      groupKind: 'CLK',
      channel,
      bitIndex: parseInt(idx, 10),
      diffPolarity: resolvedPol,
      diffPairName: `DDR${chTag}_CLK${idx}`,
      isDdr: true,
    };
  }

  // 4. DQ data lines (DQ0..DQ63, D0..D63 with DDR prefix, DATA0..63) & ECC Check Bits (CB0..CB7 -> Byte Lane 8)
  const cbMatch = stripped.match(/^CB(\d)$/i);
  if (cbMatch) {
    const bit = parseInt(cbMatch[1], 10);
    return {
      net,
      groupKind: 'DQ',
      channel,
      bitIndex: 64 + bit,
      byteLane: 8,
      isDdr: true,
    };
  }
  const dqMatch = stripped.match(/^(?:DQ|DATA)(\d{1,2})$/i) || (hasExplicitDdrPrefix ? stripped.match(/^D(\d{1,2})$/i) : null);
  if (dqMatch) {
    const bit = parseInt(dqMatch[1], 10);
    if (bit >= 0 && bit <= 71) {
      const baseLane = Math.floor(bit / 8);
      const effectiveLane = baseLane < 2 && channelLaneOffset > 0 ? baseLane + channelLaneOffset : baseLane;
      return {
        net,
        groupKind: 'DQ',
        channel,
        bitIndex: bit,
        byteLane: effectiveLane,
        isDdr: true,
      };
    }
  }

  // 5. DM / DMI / DBI / DQM data mask lines (includes LPDDR4/4X DMI0..3)
  const dmMatch = stripped.match(/^(?:([LU])?DM|DMI|DQM|DBI)(\d*)(?:_?[NB]|#)?$/i);
  if (dmMatch && (hasExplicitDdrPrefix || /^(?:[LU]?DM|DMI|DQM|DBI)\d*/i.test(stripped))) {
    const lu = dmMatch[1]?.toUpperCase();
    const numStr = dmMatch[2];
    const lane = numStr ? parseInt(numStr, 10) : lu === 'U' ? 1 : 0;
    const effectiveLane = lane < 2 && channelLaneOffset > 0 ? lane + channelLaneOffset : lane;
    return {
      net,
      groupKind: 'DM',
      channel,
      byteLane: effectiveLane,
      isDdr: true,
    };
  }

  // 6. ADDR / BA / BG / CA address & multiplexed command-address lines (LPDDR4 CA0..5, DDR5 CA0..13)
  const addrMatch = stripped.match(/^(?:A|ADDR|BA|BG|CA)(\d{1,2})$/i);
  if (addrMatch && (hasExplicitDdrPrefix || /^(?:BA|BG)\d$/i.test(stripped) || /^CA\d{1,2}$/i.test(stripped) && hasExplicitDdrPrefix)) {
    const bit = parseInt(addrMatch[1], 10);
    return {
      net,
      groupKind: 'ADDR',
      channel,
      bitIndex: bit,
      isDdr: true,
    };
  }

  // 7. CMD / CTRL (RAS, CAS, WE, ACT, CS, CKE, ODT, RESET, PAR/PARITY, ALERT)
  // Supports active-low prefix "nRAS"/"N_RAS" as well as suffix "_N"/"_B"/"#"/"~{RAS}"
  const cmdMatch = /^(?:N_?)?(RAS|CAS|WE|ACT|PAR|PARITY|ALERT)(?:_?[NB]|#)?$/i.test(stripped);
  if (cmdMatch && (hasExplicitDdrPrefix || /^(?:N_?)?(RAS|CAS|ACT|PARITY)/i.test(stripped))) {
    return { net, groupKind: 'CMD', channel, isDdr: true };
  }

  const ctrlMatch = /^(?:N_?)?(CS|CKE|ODT|RST|RESET)(\d*)(?:_?[NB]|#)?$/i.test(stripped);
  if (ctrlMatch && (hasExplicitDdrPrefix || /^(?:CKE|ODT)/i.test(stripped))) {
    return { net, groupKind: 'CTRL', channel, isDdr: true };
  }

  return { net, groupKind: 'OTHER', isDdr: false };
}

/**
 * Classify all nets present in a PcbSnapshot and link differential partners.
 */
export function classifyAllDdrNets(snapshot: PcbSnapshot): Map<string, NetClassification> {
  const netNames = new Set<string>();
  for (const t of snapshot.tracks) if (t.net) netNames.add(t.net);
  for (const p of snapshot.pads) if (p.net) netNames.add(p.net);
  for (const v of snapshot.vias) if (v.net) netNames.add(v.net);

  const map = new Map<string, NetClassification>();
  for (const name of netNames) {
    map.set(name, classifyDdrNet(name));
  }

  // Context-aware DDR4/DDR3 bare address line promotion:
  // On boards with explicit DDR data/strobe/bank signals (e.g. Antmicro DDR4 RDIMM: DQ0..63, DQS0..17, BG0, BA0),
  // bare address nets like "A0".."A17", "A10\AP", "A12\~{BC}" are genuine DDR address lines.
  let dqCount = 0;
  let dqsOrBankCount = 0;
  for (const cls of map.values()) {
    if (cls.groupKind === 'DQ') dqCount++;
    if (cls.groupKind === 'DQS' || cls.groupKind === 'CMD' || cls.groupKind === 'ADDR') dqsOrBankCount++;
  }
  if (dqCount >= 4 && dqsOrBankCount >= 1) {
    for (const [name, cls] of map.entries()) {
      if (cls.isDdr) continue;
      const leaf = name.includes('/') ? name.slice(name.lastIndexOf('/') + 1) : name;
      const leafNoAlias = leaf.replace(/\\+(?:AP|~?\{?BC\}?|~?\{?WE\}?|~?\{?CAS\}?|~?\{?RAS\}?|NC)$/i, '');
      const m = leafNoAlias.match(/^A(\d{1,2})$/i);
      if (m) {
        const bit = parseInt(m[1], 10);
        if (bit >= 0 && bit <= 17) {
          map.set(name, { net: name, groupKind: 'ADDR', bitIndex: bit, isDdr: true });
        }
      }
    }
  }

  // Respect existing EDA differential pair declarations if present
  if (snapshot.existingDiffPairs) {
    for (const dp of snapshot.existingDiffPairs) {
      const pCls = map.get(dp.positiveNet);
      const nCls = map.get(dp.negativeNet);
      if (pCls && nCls) {
        pCls.diffPolarity = 'P';
        pCls.diffPairName = pCls.diffPairName ?? dp.name;
        pCls.diffPartnerNet = dp.negativeNet;
        nCls.diffPolarity = 'N';
        nCls.diffPairName = nCls.diffPairName ?? dp.name;
        nCls.diffPartnerNet = dp.positiveNet;
      }
    }
  }

  // Auto-link differential partners by diffPairName
  const byPair = new Map<string, NetClassification[]>();
  for (const cls of map.values()) {
    if (cls.isDdr && cls.diffPairName) {
      const arr = byPair.get(cls.diffPairName) ?? [];
      arr.push(cls);
      byPair.set(cls.diffPairName, arr);
    }
  }
  for (const members of byPair.values()) {
    const pos = members.find((m) => m.diffPolarity === 'P');
    const neg = members.find((m) => m.diffPolarity === 'N');
    if (pos && neg) {
      pos.diffPartnerNet = neg.net;
      neg.diffPartnerNet = pos.net;
    }
  }

  return map;
}

/**
 * Infer roles (controller, dram, termination, other) for PCB components based on
 * explicit metadata, naming heuristics, and DDR net connectivity.
 */
export function classifyComponents(
  snapshot: PcbSnapshot,
  netClasses: Map<string, NetClassification>,
): Map<string, 'controller' | 'dram' | 'termination' | 'other'> {
  const roles = new Map<string, 'controller' | 'dram' | 'termination' | 'other'>();
  const compDdrNets = new Map<string, Set<string>>();
  const compAllNets = new Map<string, Set<string>>();

  for (const pad of snapshot.pads) {
    const des = pad.componentDesignator;
    if (!des) continue;
    if (!compAllNets.has(des)) compAllNets.set(des, new Set());
    if (pad.net) compAllNets.get(des)!.add(pad.net);

    const cls = netClasses.get(pad.net);
    if (cls?.isDdr) {
      if (!compDdrNets.has(des)) compDdrNets.set(des, new Set());
      compDdrNets.get(des)!.add(pad.net);
    }
  }

  // First honor explicit roles or resistor/termination heuristics
  const icCandidates: Array<{ comp: PcbComponent; ddrCount: number; dqLanes: Set<number>; hasAddr: boolean }> = [];

  for (const comp of snapshot.components) {
    if (comp.role) {
      roles.set(comp.designator, comp.role);
      continue;
    }

    const ddrSet = compDdrNets.get(comp.designator) ?? new Set<string>();
    const allSet = compAllNets.get(comp.designator) ?? new Set<string>();
    const upperDes = comp.designator.toUpperCase();
    const upperName = `${comp.name} ${comp.footprint ?? ''}`.toUpperCase();

    // Termination resistor or resistor network touching DDR nets and VTT/GND
    const isResistor = /^(R|RN|RP)\d+/i.test(upperDes) || /RES|ARRAY|VTT/i.test(upperName);
    if (isResistor && ddrSet.size > 0) {
      const touchesVtt = [...allSet].some((n) => /(VTT|0V75|0V6|VREF_TT|DDR_TT|TERM)/i.test(n));
      if (touchesVtt || ddrSet.size >= 1) {
        roles.set(comp.designator, 'termination');
        continue;
      }
    }

    if (ddrSet.size >= 3 && !isResistor) {
      const dqLanes = new Set<number>();
      let hasAddr = false;
      for (const n of ddrSet) {
        const c = netClasses.get(n);
        if (c?.byteLane !== undefined) dqLanes.add(c.byteLane);
        if (c?.groupKind === 'ADDR' || c?.groupKind === 'CMD' || c?.groupKind === 'CLK') hasAddr = true;
      }
      icCandidates.push({ comp, ddrCount: ddrSet.size, dqLanes, hasAddr });
    } else {
      roles.set(comp.designator, 'other');
    }
  }

  // Distinguish controller vs DRAM among IC candidates
  if (icCandidates.length > 0) {
    // Explicit name hints first
    let controllerPicked = [...roles.values()].includes('controller');
    for (const cand of icCandidates) {
      const text = `${cand.comp.name} ${cand.comp.designator} ${cand.comp.footprint ?? ''}`.toUpperCase();
      if (/(DDR[2345]|MT41|MT40|K4B|K4A|H5TC|H5AN|NT5C|W63|IS43|DRAM|SDRAM)/i.test(text)) {
        roles.set(cand.comp.designator, 'dram');
      } else if (!controllerPicked && /(SOC|MCU|CPU|FPGA|MPU|STM32|IMX|RK35|ZYNQ|AM6|T113|H616|ALLWINNER|CONTROLLER)/i.test(text)) {
        roles.set(cand.comp.designator, 'controller');
        controllerPicked = true;
      }
    }

    // Fallback: IC connected to the most DDR nets (especially across most byte lanes) is the controller
    const unresolved = icCandidates.filter((c) => !roles.has(c.comp.designator));
    unresolved.sort((a, b) => b.ddrCount - a.ddrCount || b.dqLanes.size - a.dqLanes.size);
    for (const cand of unresolved) {
      if (!controllerPicked) {
        roles.set(cand.comp.designator, 'controller');
        controllerPicked = true;
      } else {
        roles.set(cand.comp.designator, 'dram');
      }
    }
  }

  return roles;
}

interface GraphNode {
  id: number;
  x: number;
  y: number;
  layer: number; // 0 = multi-layer via/thru-pad
  pad?: PcbPad;
  via?: PcbVia;
}

interface GraphEdge {
  to: number;
  lengthMil: number;
  delayPs: number;
  layer: number;
  trackId?: string;
  isVia?: boolean;
}

interface NetGraph {
  nodes: GraphNode[];
  adj: GraphEdge[][];
}

/**
 * Build a snapped electrical connectivity graph for a single net, including mid-segment T-junction splitting.
 */
function buildNetGraph(
  tracks: PcbTrackSegment[],
  vias: PcbVia[],
  pads: PcbPad[],
  layerModels: Map<number, LayerPhysicsModel>,
  viaDelayPsPerVia: number,
): NetGraph {
  const nodes: GraphNode[] = [];
  const adj: GraphEdge[][] = [];

  const getOrAddNode = (x: number, y: number, layer: number, pad?: PcbPad, via?: PcbVia): number => {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const sameLayer = n.layer === layer || n.layer === 0 || layer === 0;
      if (sameLayer && dist2D(n, { x, y }) <= SNAP_TOLERANCE_MIL) {
        if (pad && !n.pad) n.pad = pad;
        if (via && !n.via) n.via = via;
        if (layer === 0) n.layer = 0;
        return i;
      }
    }
    const id = nodes.length;
    nodes.push({ id, x, y, layer, pad, via });
    adj.push([]);
    return id;
  };

  // Pre-collect junction points (pads, vias, track endpoints) so we can split tracks tapped in the middle
  const layerPoints = new Map<number, Point2D[]>();
  const addLayerPt = (layer: number, pt: Point2D) => {
    const arr = layerPoints.get(layer) ?? [];
    arr.push(pt);
    layerPoints.set(layer, arr);
  };

  for (const pad of pads) {
    const nodeLayer = pad.layer === 12 ? 0 : pad.layer;
    getOrAddNode(pad.x, pad.y, nodeLayer, pad, undefined);
    addLayerPt(pad.layer, { x: pad.x, y: pad.y });
  }
  for (const via of vias) {
    getOrAddNode(via.x, via.y, 0, undefined, via);
    addLayerPt(0, { x: via.x, y: via.y });
  }
  for (const tr of tracks) {
    addLayerPt(tr.layer, tr.start);
    addLayerPt(tr.layer, tr.end);
  }

  const addUndirectedEdge = (
    u: number,
    v: number,
    lengthMil: number,
    delayPs: number,
    layer: number,
    trackId?: string,
    isVia?: boolean,
  ) => {
    if (u === v) return;
    adj[u].push({ to: v, lengthMil, delayPs, layer, trackId, isVia });
    adj[v].push({ to: u, lengthMil, delayPs, layer, trackId, isVia });
  };

  // Add tracks (splitting at any interior junction points on the same layer or multi-layer via/pad)
  for (const tr of tracks) {
    const rawLen = tr.isArc && tr.arcLengthMil ? tr.arcLengthMil : dist2D(tr.start, tr.end);
    if (rawLen < 1e-4) continue;

    const candidates: Point2D[] = [
      ...(layerPoints.get(tr.layer) ?? []),
      ...(layerPoints.get(0) ?? []),
      ...(layerPoints.get(12) ?? []),
    ];

    const splitTs: number[] = [0, 1];
    if (!tr.isArc) {
      for (const pt of candidates) {
        const proj = pointToSegmentDistance(pt, tr.start, tr.end);
        if (proj.distance <= SNAP_TOLERANCE_MIL && proj.t > 0.01 && proj.t < 0.99) {
          splitTs.push(proj.t);
        }
      }
    }
    splitTs.sort((a, b) => a - b);

    // Deduplicate close t values
    const uniqueTs: number[] = [];
    for (const t of splitTs) {
      if (uniqueTs.length === 0 || t - uniqueTs[uniqueTs.length - 1] > 0.005) {
        uniqueTs.push(t);
      }
    }

    const model = layerModels.get(tr.layer);
    for (let i = 0; i < uniqueTs.length - 1; i++) {
      const t0 = uniqueTs[i];
      const t1 = uniqueTs[i + 1];
      const p0: Point2D = {
        x: tr.start.x + (tr.end.x - tr.start.x) * t0,
        y: tr.start.y + (tr.end.y - tr.start.y) * t0,
      };
      const p1: Point2D = {
        x: tr.start.x + (tr.end.x - tr.start.x) * t1,
        y: tr.start.y + (tr.end.y - tr.start.y) * t1,
      };
      const segLen = tr.isArc && tr.arcLengthMil ? tr.arcLengthMil * (t1 - t0) : dist2D(p0, p1);
      const segDelay = calcSegmentDelayPs(model, segLen, tr.width);

      const u = getOrAddNode(p0.x, p0.y, tr.layer);
      const v = getOrAddNode(p1.x, p1.y, tr.layer);
      addUndirectedEdge(u, v, segLen, segDelay, tr.layer, tr.id, false);
    }
  }

  // Connect co-located via/multi-layer nodes across copper layers if separate nodes were created
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      if (
        (nodes[i].layer === 0 || nodes[j].layer === 0) &&
        dist2D(nodes[i], nodes[j]) <= SNAP_TOLERANCE_MIL
      ) {
        addUndirectedEdge(i, j, 0, viaDelayPsPerVia * 0.5, 0, undefined, true);
      }
    }
  }

  return { nodes, adj };
}

interface ShortestPathResult {
  reachable: boolean;
  lengthMil: number;
  delayPs: number;
  viaCount: number;
  viaDelayPs: number;
  nodePath: number[];
  trackIds: string[];
  layerBreakdownMil: Record<number, number>;
}

function shortestPath(
  graph: NetGraph,
  startIdx: number,
  endIdx: number,
  viaDelayPsPerVia: number,
): ShortestPathResult {
  const n = graph.nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prevNode = new Int32Array(n).fill(-1);
  const prevEdge: Array<GraphEdge | null> = new Array(n).fill(null);
  const visited = new Uint8Array(n);

  dist[startIdx] = 0;

  for (let iter = 0; iter < n; iter++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endIdx) break;
    visited[u] = 1;

    for (const edge of graph.adj[u]) {
      const viaPenalty = graph.nodes[edge.to].via ? viaDelayPsPerVia : 0;
      const cand = dist[u] + edge.delayPs + viaPenalty;
      if (cand < dist[edge.to]) {
        dist[edge.to] = cand;
        prevNode[edge.to] = u;
        prevEdge[edge.to] = edge;
      }
    }
  }

  if (!Number.isFinite(dist[endIdx])) {
    return {
      reachable: false,
      lengthMil: 0,
      delayPs: 0,
      viaCount: 0,
      viaDelayPs: 0,
      nodePath: [],
      trackIds: [],
      layerBreakdownMil: {},
    };
  }

  const nodePath: number[] = [];
  const trackIds = new Set<string>();
  const layerBreakdownMil: Record<number, number> = {};
  let lengthMil = 0;
  let traceDelayPs = 0;
  let viaCount = 0;
  let cur = endIdx;

  while (cur !== -1) {
    nodePath.push(cur);
    if (graph.nodes[cur].via && cur !== startIdx && cur !== endIdx) {
      viaCount++;
    }
    const edge = prevEdge[cur];
    if (edge) {
      lengthMil += edge.lengthMil;
      traceDelayPs += edge.delayPs;
      if (edge.trackId) trackIds.add(edge.trackId);
      if (edge.layer > 0) {
        layerBreakdownMil[edge.layer] = (layerBreakdownMil[edge.layer] ?? 0) + edge.lengthMil;
      }
    }
    cur = prevNode[cur];
  }
  nodePath.reverse();

  // Also count layer transitions along the path if vias weren't explicitly on intermediate nodes
  let layerTransitions = 0;
  let lastLayer = -1;
  for (let i = 0; i < nodePath.length - 1; i++) {
    const e = graph.adj[nodePath[i]].find((ed) => ed.to === nodePath[i + 1]);
    if (e && e.layer > 0) {
      if (lastLayer > 0 && e.layer !== lastLayer) layerTransitions++;
      lastLayer = e.layer;
    }
  }
  const effectiveViaCount = Math.max(viaCount, layerTransitions);
  const viaDelayPs = effectiveViaCount * viaDelayPsPerVia;

  return {
    reachable: true,
    lengthMil: Number(lengthMil.toFixed(2)),
    delayPs: Number(traceDelayPs.toFixed(2)),
    viaCount: effectiveViaCount,
    viaDelayPs: Number(viaDelayPs.toFixed(2)),
    nodePath,
    trackIds: [...trackIds],
    layerBreakdownMil,
  };
}

/**
 * Extract full DDR topology, pin-pair Time-of-Flight, stub lengths, T-branch symmetry,
 * and dominant impedance for every DDR net in the PCB snapshot.
 */
export function extractDdrTopologies(snapshot: PcbSnapshot): {
  layerPhysics: Map<number, LayerPhysicsModel>;
  netClasses: Map<string, NetClassification>;
  componentRoles: Map<string, 'controller' | 'dram' | 'termination' | 'other'>;
  netAnalyses: NetTopologyAnalysis[];
  detectedTopology: DdrTopologyType;
} {
  const netClasses = classifyAllDdrNets(snapshot);
  const componentRoles = classifyComponents(snapshot, netClasses);

  // Determine nominal trace width per layer from DDR tracks
  const widthsByLayer = new Map<number, number[]>();
  for (const t of snapshot.tracks) {
    if (netClasses.get(t.net)?.isDdr) {
      const arr = widthsByLayer.get(t.layer) ?? [];
      arr.push(t.width);
      widthsByLayer.set(t.layer, arr);
    }
  }
  const nominalWidthByLayer = new Map<number, number>();
  for (const [layer, ws] of widthsByLayer) {
    ws.sort((a, b) => a - b);
    nominalWidthByLayer.set(layer, ws[Math.floor(ws.length / 2)]);
  }

  const observedCopperLayers = [
    ...new Set([
      ...snapshot.tracks.map((t) => t.layer),
      ...snapshot.pours.map((p) => p.layer),
    ]),
  ];
  const layerPhysics = buildLayerPhysicsModels(
    snapshot.stackup,
    nominalWidthByLayer,
    observedCopperLayers,
  );

  // Index ALL primitives by net (needed so Series-Resistor XNETs can seamlessly bridge secondary nets like DDR_A0_T)
  const tracksByNet = new Map<string, PcbTrackSegment[]>();
  const viasByNet = new Map<string, PcbVia[]>();
  const padsByNet = new Map<string, PcbPad[]>();
  const padsByComp = new Map<string, PcbPad[]>();

  for (const t of snapshot.tracks) {
    if (!t.net) continue;
    const arr = tracksByNet.get(t.net) ?? [];
    arr.push(t);
    tracksByNet.set(t.net, arr);
  }
  for (const v of snapshot.vias) {
    if (!v.net) continue;
    const arr = viasByNet.get(v.net) ?? [];
    arr.push(v);
    viasByNet.set(v.net, arr);
  }
  for (const p of snapshot.pads) {
    if (p.net) {
      const arr = padsByNet.get(p.net) ?? [];
      arr.push(p);
      padsByNet.set(p.net, arr);
    }
    if (p.componentDesignator) {
      const arr = padsByComp.get(p.componentDesignator) ?? [];
      arr.push(p);
      padsByComp.set(p.componentDesignator, arr);
    }
  }

  // Automatic Series-Resistor XNET Detection:
  // If a DDR net touches a 2-pin resistor (R*) whose other pad connects to a non-power/non-GND/non-VTT
  // secondary net leading to a DRAM/Controller IC (e.g. "/Zynq_B502_DDR/DDR_A0" --[R53]--> "/Zynq_B502_DDR/DDR_A0_T"),
  // bridge both sides into a single XNET with a 1.5 ps resistor body delay!
  const isPowerLikeNet = (n: string): boolean =>
    !n || /(^|[/_])(GND|AGND|DGND|PGND|VSS|VDD|VDDQ|VTT|VPP|VCC|3V3|5V|1V2|1V35|1V5|1V8|2V5|VREF)([/_]|$)/i.test(n);

  const xnetBridgesByNet = new Map<string, Array<{ partnerNet: string; padA: PcbPad; padB: PcbPad }>>();
  for (const [des, compPads] of padsByComp) {
    if (!/^R\d+/i.test(des) || compPads.length !== 2) continue;
    const [p1, p2] = compPads;
    if (!p1.net || !p2.net || p1.net === p2.net) continue;
    if (isPowerLikeNet(p1.net) || isPowerLikeNet(p2.net)) continue;
    const c1 = netClasses.get(p1.net);
    const c2 = netClasses.get(p2.net);
    if (c1?.isDdr && !c2?.isDdr) {
      const arr = xnetBridgesByNet.get(p1.net) ?? [];
      arr.push({ partnerNet: p2.net, padA: p1, padB: p2 });
      xnetBridgesByNet.set(p1.net, arr);
    } else if (c2?.isDdr && !c1?.isDdr) {
      const arr = xnetBridgesByNet.get(p2.net) ?? [];
      arr.push({ partnerNet: p1.net, padA: p2, padB: p1 });
      xnetBridgesByNet.set(p2.net, arr);
    }
  }

  const netAnalyses: NetTopologyAnalysis[] = [];
  let flyByVotes = 0;
  let tBranchVotes = 0;
  let p2pVotes = 0;

  for (const cls of netClasses.values()) {
    if (!cls.isDdr) continue;
    const bridges = xnetBridgesByNet.get(cls.net) ?? [];
    const partnerNets = [...new Set(bridges.map((b) => b.partnerNet))];
    const tracks = [
      ...(tracksByNet.get(cls.net) ?? []),
      ...partnerNets.flatMap((pn) => tracksByNet.get(pn) ?? []),
    ];
    const vias = [
      ...(viasByNet.get(cls.net) ?? []),
      ...partnerNets.flatMap((pn) => viasByNet.get(pn) ?? []),
    ];
    const pads = [
      ...(padsByNet.get(cls.net) ?? []),
      ...partnerNets.flatMap((pn) => padsByNet.get(pn) ?? []),
    ];

    // Active layers used by this net
    const activeLayers = [...new Set(tracks.map((t) => t.layer))];
    const viaPhysics = calcViaDelayAndStub(snapshot.stackup, activeLayers);

    // Total routed length & delay across all segments
    let totalLengthMil = 0;
    let totalTraceDelayPs = 0;
    const lenByLayer = new Map<number, number>();
    let weightedWidthSum = 0;
    for (const tr of tracks) {
      const len = tr.isArc && tr.arcLengthMil ? tr.arcLengthMil : dist2D(tr.start, tr.end);
      totalLengthMil += len;
      weightedWidthSum += tr.width * len;
      totalTraceDelayPs += calcSegmentDelayPs(layerPhysics.get(tr.layer), len, tr.width);
      lenByLayer.set(tr.layer, (lenByLayer.get(tr.layer) ?? 0) + len);
    }

    const dominantWidthMil = totalLengthMil > 0 ? weightedWidthSum / totalLengthMil : 5;
    let dominantLayer = activeLayers[0] ?? 1;
    let maxLayerLen = -1;
    for (const [l, len] of lenByLayer) {
      if (len > maxLayerLen) {
        maxLayerLen = len;
        dominantLayer = l;
      }
    }
    const domModel = layerPhysics.get(dominantLayer);
    const estimatedZ0Ohm = domModel
      ? calcTraceImpedanceOnLayer(domModel, dominantWidthMil)
      : 50;

    // Identify controller, DRAM, and termination pads on this net
    const ctrlPads: PcbPad[] = [];
    const dramPads: PcbPad[] = [];
    const termPads: PcbPad[] = [];

    for (const pad of pads) {
      const role = pad.componentDesignator ? componentRoles.get(pad.componentDesignator) : undefined;
      if (role === 'controller') ctrlPads.push(pad);
      else if (role === 'dram') dramPads.push(pad);
      else if (role === 'termination') termPads.push(pad);
    }

    // Build connectivity graph & trace exact Controller -> DRAM pin-pair routes
    const graph = buildNetGraph(tracks, vias, pads, layerPhysics, viaPhysics.delayPs);
    const findNodeForPad = (pad: PcbPad): number =>
      graph.nodes.findIndex((n) => n.pad?.id === pad.id || dist2D(n, pad) <= SNAP_TOLERANCE_MIL);

    // Connect 2-pin series damping resistors across XNET segments (typical 1.5 ps SMD 0402 resistor delay)
    for (const br of bridges) {
      const idxA = findNodeForPad(br.padA);
      const idxB = findNodeForPad(br.padB);
      if (idxA >= 0 && idxB >= 0 && idxA !== idxB) {
        graph.adj[idxA].push({ to: idxB, lengthMil: 0, delayPs: 1.5, layer: 0 });
        graph.adj[idxB].push({ to: idxA, lengthMil: 0, delayPs: 1.5, layer: 0 });
      }
    }

    const pinPairRoutes: PinPairRoute[] = [];
    const dramPaths: ShortestPathResult[] = [];
    let disconnectedPads = 0;

    const getPkgDelay = (pad: PcbPad): number => {
      if (pad.packageDelayPs !== undefined) return pad.packageDelayPs;
      const key = pad.componentDesignator ? `${pad.componentDesignator}.${pad.padNumber}` : '';
      return (
        snapshot.packageDelaysPs?.[key] ??
        snapshot.packageDelaysPs?.[cls.net] ??
        0
      );
    };

    const srcPad = ctrlPads[0];
    if (srcPad && dramPads.length > 0) {
      const srcIdx = findNodeForPad(srcPad);
      for (const dstPad of dramPads) {
        const dstIdx = findNodeForPad(dstPad);
        if (srcIdx === -1 || dstIdx === -1) {
          disconnectedPads++;
          continue;
        }
        const sp = shortestPath(graph, srcIdx, dstIdx, viaPhysics.delayPs);
        if (!sp.reachable) {
          disconnectedPads++;
          continue;
        }
        dramPaths.push(sp);
        const pkgPs = getPkgDelay(srcPad) + getPkgDelay(dstPad);
        pinPairRoutes.push({
          fromDesignator: srcPad.componentDesignator ?? 'CTRL',
          fromPad: srcPad.padNumber,
          toDesignator: dstPad.componentDesignator ?? 'DRAM',
          toPad: dstPad.padNumber,
          lengthMil: sp.lengthMil,
          delayPs: sp.delayPs,
          viaCount: sp.viaCount,
          viaDelayPs: sp.viaDelayPs,
          packageDelayPs: Number(pkgPs.toFixed(2)),
          totalDelayPs: Number((sp.delayPs + sp.viaDelayPs + pkgPs).toFixed(2)),
          trackIds: sp.trackIds,
          layerBreakdownMil: sp.layerBreakdownMil,
        });
      }
    }

    // Sort pin pairs by increasing flight time (so DRAM0 -> DRAM1 -> ... order is natural in Fly-by)
    pinPairRoutes.sort((a, b) => a.totalDelayPs - b.totalDelayPs);

    // Infer net topology (point-to-point vs fly-by vs t-branch)
    let topology: DdrTopologyType = 'unknown';
    let maxTapStubMil = 0;
    let tBranchArmSkewPs = 0;

    if (dramPads.length <= 1) {
      topology = 'point-to-point';
      if (cls.groupKind === 'DQ' || cls.groupKind === 'DQS' || cls.groupKind === 'DM') {
        p2pVotes++;
      }
    } else if (dramPaths.length >= 2) {
      // Compare shared prefix of paths to DRAM1 and DRAM2
      const pA = dramPaths[0].nodePath;
      const pB = dramPaths[1].nodePath;
      let sharedCount = 0;
      while (sharedCount < pA.length && sharedCount < pB.length && pA[sharedCount] === pB[sharedCount]) {
        sharedCount++;
      }
      const splitNodeIdx = Math.max(0, sharedCount - 1);

      // Compute branch lengths/delays after the split node for each DRAM path
      const branchStats = dramPaths.map((dp) => {
        let len = 0;
        let dly = 0;
        const splitPos = dp.nodePath.indexOf(pA[splitNodeIdx]);
        const startPos = splitPos >= 0 ? splitPos : 0;
        for (let i = startPos; i < dp.nodePath.length - 1; i++) {
          const e = graph.adj[dp.nodePath[i]].find((ed) => ed.to === dp.nodePath[i + 1]);
          if (e) {
            len += e.lengthMil;
            dly += e.delayPs;
          }
        }
        return { len, dly };
      });

      const minBranchLen = Math.min(...branchStats.map((b) => b.len));
      const maxBranchLen = Math.max(...branchStats.map((b) => b.len));
      const minBranchDly = Math.min(...branchStats.map((b) => b.dly));
      const maxBranchDly = Math.max(...branchStats.map((b) => b.dly));

      // In Fly-by: the first DRAM is tapped with a short stub (or lies directly on the trunk),
      // while the second DRAM is much farther down the daisy chain (or there is VTT termination at the end).
      // In T-branch: both branches after the split node are substantial and comparable in length (ratio > 0.45) and no VTT daisy chain.
      const branchRatio = maxBranchLen > 1 ? minBranchLen / maxBranchLen : 1;
      const hasVtt = termPads.length > 0;

      if (hasVtt || minBranchLen <= 260 || branchRatio < 0.45) {
        topology = 'fly-by';
        maxTapStubMil = Number(minBranchLen.toFixed(2));
        if (cls.groupKind === 'ADDR' || cls.groupKind === 'CMD' || cls.groupKind === 'CLK') {
          flyByVotes++;
        }
      } else {
        topology = 't-branch';
        tBranchArmSkewPs = Number((maxBranchDly - minBranchDly).toFixed(2));
        if (cls.groupKind === 'ADDR' || cls.groupKind === 'CMD' || cls.groupKind === 'CLK') {
          tBranchVotes++;
        }
      }
    }

    const netPkgDelay =
      pinPairRoutes.length > 0
        ? pinPairRoutes[pinPairRoutes.length - 1].packageDelayPs
        : (snapshot.packageDelaysPs?.[cls.net] ?? 0);

    // Effective flight time:
    // - If pin-pair routes exist, use farthest DRAM route (or average for T-branch)
    // - Otherwise fall back to total routed trace delay + via delay + pkg delay
    let flightTimePs: number;
    if (pinPairRoutes.length > 0) {
      flightTimePs =
        topology === 't-branch'
          ? pinPairRoutes.reduce((s, r) => s + r.totalDelayPs, 0) / pinPairRoutes.length
          : pinPairRoutes[pinPairRoutes.length - 1].totalDelayPs;
    } else {
      flightTimePs = totalTraceDelayPs + vias.length * viaPhysics.delayPs + netPkgDelay;
    }

    netAnalyses.push({
      classification: cls,
      topology,
      controllerDesignator: srcPad?.componentDesignator,
      dramDesignators: [...new Set(dramPads.map((p) => p.componentDesignator).filter((x): x is string => Boolean(x)))],
      terminationDesignators: [...new Set(termPads.map((p) => p.componentDesignator).filter((x): x is string => Boolean(x)))],
      totalRoutedLengthMil: Number(totalLengthMil.toFixed(2)),
      totalTraceDelayPs: Number(totalTraceDelayPs.toFixed(2)),
      viaCount: vias.length,
      viaDelayPs: Number((vias.length * viaPhysics.delayPs).toFixed(2)),
      maxViaStubMil: vias.length > 0 ? viaPhysics.stubLengthMil : 0,
      minViaStubResonanceGhz: vias.length > 0 ? viaPhysics.stubResonanceGhz : 99.9,
      packageDelayPs: Number(netPkgDelay.toFixed(2)),
      flightTimePs: Number(flightTimePs.toFixed(2)),
      pinPairRoutes,
      maxTapStubMil,
      tBranchArmSkewPs,
      dominantWidthMil: Number(dominantWidthMil.toFixed(2)),
      dominantLayer,
      estimatedZ0Ohm,
      trackIds: tracks.map((t) => t.id),
      disconnectedPads,
    });
  }

  let detectedTopology: DdrTopologyType = 'unknown';
  if (flyByVotes > 0 && flyByVotes >= tBranchVotes) detectedTopology = 'fly-by';
  else if (tBranchVotes > 0) detectedTopology = 't-branch';
  else if (p2pVotes > 0) detectedTopology = 'point-to-point';

  netAnalyses.sort((a, b) => a.classification.net.localeCompare(b.classification.net));

  return {
    layerPhysics,
    netClasses,
    componentRoles,
    netAnalyses,
    detectedTopology,
  };
}

/**
 * Automatically infer the most likely JEDEC DDR standard from net names, component names, and project metadata.
 */
export function detectRecommendedDdrStandard(snapshot: PcbSnapshot): {
  standard: DdrStandard;
  confidence: 'high' | 'medium' | 'low';
  reason: string;
} {
  const allNames: string[] = [snapshot.projectName ?? '', snapshot.boardName ?? ''];
  for (const c of snapshot.components) {
    if (c.name) allNames.push(c.name);
    if (c.value) allNames.push(c.value);
  }
  const netSet = new Set<string>();
  for (const t of snapshot.tracks) if (t.net) netSet.add(t.net);
  for (const p of snapshot.pads) if (p.net) netSet.add(p.net);
  const nets = [...netSet];
  const corpus = [...allNames, ...nets].join(' ').toUpperCase();

  if (/DDR5|MT60B|H5CG|K3KL/i.test(corpus) || nets.some((n) => /CA1[0-3]\b/i.test(n))) {
    return { standard: 'DDR5-4800', confidence: 'high', reason: '检测到 DDR5 颗粒/网络标识（DDR5 / CA10..13）' };
  }
  if (/LPDDR4X|MT53E|K4UBE|H9HCNNN/i.test(corpus)) {
    return { standard: 'LPDDR4X-4266', confidence: 'high', reason: '检测到 LPDDR4X 颗粒或网络命名标识' };
  }
  if (
    /LPDDR4|MT53D|MT53B|K4F6E|K4F8E/i.test(corpus) ||
    (nets.some((n) => /(?:^|_|\/)DMI\d/i.test(n)) && nets.some((n) => /(?:^|_|\/)CA[0-5]\b/i.test(n)))
  ) {
    return { standard: 'LPDDR4-3200', confidence: 'high', reason: '检测到 LPDDR4 专属信号（DMI + CA0..5）' };
  }
  if (
    /DDR4|MT40A|K4A[48]G|H5AN/i.test(corpus) ||
    nets.some((n) => /(?:^|_|\/)(?:BG\d|ACT_?N|PARITY)\b/i.test(n))
  ) {
    const is3200 = /3200|RDIMM/i.test(corpus);
    return {
      standard: is3200 ? 'DDR4-3200' : 'DDR4-2400',
      confidence: 'high',
      reason: '检测到 DDR4 专属信号（BG / ACT_N / PARITY）或 DDR4 型号',
    };
  }
  if (/DDR3L?|MT41[JK]|K4B[24]G|H5TC|IS43TR/i.test(corpus) || nets.some((n) => /(?:RAS|CAS|BA2)/i.test(n))) {
    const is1333 = /1333|T-?BRANCH/i.test(corpus);
    return {
      standard: is1333 ? 'DDR3-1333' : 'DDR3-1600',
      confidence: 'medium',
      reason: '检测到 DDR3/DDR3L 信号特征（RAS/CAS/BA）或颗粒型号',
    };
  }
  return { standard: 'DDR3-1600', confidence: 'low', reason: '未检测到明确代际后缀，默认回退 DDR3-1600' };
}
