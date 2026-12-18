import fs from 'node:fs';
import path from 'node:path';
import type { DdrStandard } from '@jlc-ddr-tuner/core';
import { EdaCliDriver, normalizeEdaPath } from './cli.js';
import { EXTRACT_PCB_SNAPSHOT_JS, saveSnapshotToFile } from './extractor.js';

export interface BenchmarkSpec {
  id: string;
  projectFriendlyName: string;
  projectSlug: string;
  standard: DdrStandard;
  copperLayers: 4 | 6 | 8;
  boardWidthMil: number;
  boardHeightMil: number;
  description: string;
  components: Array<{
    designator: string;
    role: 'controller' | 'dram' | 'termination';
    name: string;
    value?: string;
    box: { x: number; y: number; w: number; h: number };
  }>;
  pads: Array<{
    comp: string;
    pin: string;
    net: string;
    layer: number;
    x: number;
    y: number;
    size?: number;
  }>;
  vias: Array<{
    net: string;
    x: number;
    y: number;
    hole?: number;
    diameter?: number;
  }>;
  tracks: Array<{
    net: string;
    layer: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    width: number;
  }>;
  pours: Array<{
    net: string;
    layer: number;
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }>;
}

/**
 * Benchmark 1: 4-Layer DDR3-1600 Fly-by Dual-DRAM board with intentional real-world DDR defects:
 * - Diff intra-pair skew on DQS0 and CLK
 * - Byte Lane 0 intra-byte skew across DQ0..DQ7 + DM0
 * - ADDR/CMD to CLK skew on A0..A3, RAS_N, CAS_N, WE_N
 * - L2 GND reference plane split crossing under DDR_A1
 * - 3W crosstalk violation between DDR_DQ6 and DDR_DQ7
 * - Missing VTT end termination on DDR_WE_N
 */
export function buildDdr3FlyBySpec(): BenchmarkSpec {
  const pads: BenchmarkSpec['pads'] = [];
  const tracks: BenchmarkSpec['tracks'] = [];
  const vias: BenchmarkSpec['vias'] = [];

  const addSeg = (net: string, layer: number, x1: number, y1: number, x2: number, y2: number, width = 6) => {
    tracks.push({ net, layer, x1, y1, x2, y2, width });
  };

  // --- Byte Lane 0 (U1 -> U2, Top Layer L1, y = 400..1500) ---
  // DQS0_P (long reference: 1380 mil) & DQS0_N (1260 mil -> 120 mil / ~19 ps intra-pair skew)
  // Pad diameter = 12 mil, pair pitch = 24 mil => pad-to-pad clearance = 12 mil (> 6 mil JLC DRC!)
  const dqsY = 460;
  pads.push(
    { comp: 'U1', pin: 'A1', net: 'DDR3_DQS0_P', layer: 1, x: 520, y: dqsY, size: 12 },
    { comp: 'U2', pin: 'F3', net: 'DDR3_DQS0_P', layer: 1, x: 1900, y: dqsY, size: 12 },
    { comp: 'U1', pin: 'A2', net: 'DDR3_DQS0_N', layer: 1, x: 520, y: dqsY + 24, size: 12 },
    { comp: 'U2', pin: 'G3', net: 'DDR3_DQS0_N', layer: 1, x: 1820, y: dqsY + 24, size: 12 },
  );
  addSeg('DDR3_DQS0_P', 1, 520, dqsY, 1900, dqsY, 7);
  addSeg('DDR3_DQS0_N', 1, 520, dqsY + 24, 1820, dqsY + 24, 7);

  // DQ0..DQ5 & DM0 spaced cleanly by 120 mil so serpentines have generous clearance,
  // with varying lengths shorter than DQS0 (1020..1240 mil -> 20..55 ps skew!)
  const dqSpecs: Array<{ net: string; y: number; endX: number; pinSoc: string; pinDram: string; padSize?: number }> = [
    { net: 'DDR3_DQ0', y: 600, endX: 1620, pinSoc: 'B1', pinDram: 'E3' },
    { net: 'DDR3_DQ1', y: 720, endX: 1580, pinSoc: 'B2', pinDram: 'F7' },
    { net: 'DDR3_DQ2', y: 840, endX: 1680, pinSoc: 'B3', pinDram: 'F2' },
    { net: 'DDR3_DQ3', y: 960, endX: 1540, pinSoc: 'B4', pinDram: 'F8' },
    { net: 'DDR3_DQ4', y: 1080, endX: 1720, pinSoc: 'B5', pinDram: 'H3' },
    { net: 'DDR3_DQ5', y: 1200, endX: 1600, pinSoc: 'B6', pinDram: 'H8' },
    { net: 'DDR3_DM0', y: 1320, endX: 1640, pinSoc: 'B7', pinDram: 'E7' },
    // Intentional 3W crosstalk pair with 0 native DRC violations:
    // DQ6 (y=1440) and DQ7 (y=1456 -> center spacing=16 mil, W=7 mil -> edge spacing=9 mil > 6 mil DRC, yet < 14 mil 3W rule!)
    // Stagger X pads slightly so pad-to-pad clearance >= 10 mil!
    { net: 'DDR3_DQ6', y: 1440, endX: 1740, pinSoc: 'B8', pinDram: 'G2', padSize: 9 },
    { net: 'DDR3_DQ7', y: 1456, endX: 1660, pinSoc: 'B9', pinDram: 'H7', padSize: 9 },
  ];

  for (const dq of dqSpecs) {
    const startX = dq.net === 'DDR3_DQ7' ? 545 : 520;
    pads.push(
      { comp: 'U1', pin: dq.pinSoc, net: dq.net, layer: 1, x: startX, y: dq.y, size: dq.padSize ?? 12 },
      { comp: 'U2', pin: dq.pinDram, net: dq.net, layer: 1, x: dq.endX, y: dq.y, size: dq.padSize ?? 12 },
    );
    addSeg(dq.net, 1, startX, dq.y, dq.endX, dq.y, 7);
  }

  // --- Fly-by CLK + ADDR/CMD (U1 -> U2 -> U3 -> VTT resistors, y = 1660..2420) ---
  // CLK_P (total to U3 = 2380 mil) & CLK_N (total to U3 = 2280 mil -> ~16 ps diff skew)
  const clkY = 1660;
  pads.push(
    { comp: 'U1', pin: 'C1', net: 'DDR3_CLK_P', layer: 1, x: 520, y: clkY, size: 12 },
    { comp: 'U2', pin: 'J7', net: 'DDR3_CLK_P', layer: 1, x: 1850, y: clkY, size: 12 },
    { comp: 'U3', pin: 'J7', net: 'DDR3_CLK_P', layer: 1, x: 2900, y: clkY, size: 12 },
    { comp: 'R1', pin: '1', net: 'DDR3_CLK_P', layer: 1, x: 3120, y: clkY, size: 12 },
    { comp: 'R1', pin: '2', net: 'DDR_VTT', layer: 1, x: 3200, y: clkY, size: 12 },

    { comp: 'U1', pin: 'C2', net: 'DDR3_CLK_N', layer: 1, x: 520, y: clkY + 24, size: 12 },
    { comp: 'U2', pin: 'K7', net: 'DDR3_CLK_N', layer: 1, x: 1850, y: clkY + 24, size: 12 },
    { comp: 'U3', pin: 'K7', net: 'DDR3_CLK_N', layer: 1, x: 2830, y: clkY + 24, size: 12 },
    { comp: 'R2', pin: '1', net: 'DDR3_CLK_N', layer: 1, x: 3120, y: clkY + 24, size: 12 },
    { comp: 'R2', pin: '2', net: 'DDR_VTT', layer: 1, x: 3200, y: clkY + 24, size: 12 },
  );
  addSeg('DDR3_CLK_P', 1, 520, clkY, 1850, clkY, 7);
  addSeg('DDR3_CLK_P', 1, 1850, clkY, 2900, clkY, 7);
  addSeg('DDR3_CLK_P', 1, 2900, clkY, 3120, clkY, 7);

  addSeg('DDR3_CLK_N', 1, 520, clkY + 24, 1850, clkY + 24, 7);
  addSeg('DDR3_CLK_N', 1, 1850, clkY + 24, 2830, clkY + 24, 7);
  addSeg('DDR3_CLK_N', 1, 2830, clkY + 24, 3120, clkY + 24, 7);

  // Fly-by ADDR & CMD nets:
  const caSpecs: Array<{
    net: string;
    y: number;
    u3X: number;
    vttComp?: string;
    pinSoc: string;
    pinDram: string;
  }> = [
    { net: 'DDR3_A0', y: 1810, u3X: 2560, vttComp: 'R3', pinSoc: 'D1', pinDram: 'N3' },
    // DDR3_A1 crosses the deliberate L2 GND split slot at x=1220..1340, y=1900..2040!
    { net: 'DDR3_A1', y: 1960, u3X: 2520, vttComp: 'R4', pinSoc: 'D2', pinDram: 'P7' },
    { net: 'DDR3_A2', y: 2110, u3X: 2620, vttComp: 'R5', pinSoc: 'D3', pinDram: 'P3' },
    { net: 'DDR3_RAS_N', y: 2260, u3X: 2580, vttComp: 'R6', pinSoc: 'D4', pinDram: 'J3' },
    // DDR3_WE_N intentionally has NO VTT termination resistor!
    { net: 'DDR3_WE_N', y: 2410, u3X: 2540, vttComp: undefined, pinSoc: 'D5', pinDram: 'L3' },
  ];

  for (const ca of caSpecs) {
    pads.push(
      { comp: 'U1', pin: ca.pinSoc, net: ca.net, layer: 1, x: 520, y: ca.y, size: 12 },
      { comp: 'U2', pin: ca.pinDram, net: ca.net, layer: 1, x: 1850, y: ca.y, size: 12 },
      { comp: 'U3', pin: ca.pinDram, net: ca.net, layer: 1, x: ca.u3X, y: ca.y, size: 12 },
    );
    addSeg(ca.net, 1, 520, ca.y, 1850, ca.y, 7);
    addSeg(ca.net, 1, 1850, ca.y, ca.u3X, ca.y, 7);

    if (ca.vttComp) {
      pads.push(
        { comp: ca.vttComp, pin: '1', net: ca.net, layer: 1, x: 3120, y: ca.y, size: 12 },
        { comp: ca.vttComp, pin: '2', net: 'DDR_VTT', layer: 1, x: 3200, y: ca.y, size: 12 },
      );
      addSeg(ca.net, 1, ca.u3X, ca.y, 3120, ca.y, 7);
    }
  }

  // Connect all VTT termination resistor pin-2 pads along a clean DDR_VTT power rail (0 ratsnest errors!)
  addSeg('DDR_VTT', 1, 3200, clkY, 3200, 2260, 15);

  // Add GND & VDDQ return reference pads connected by a clean GND rail + stitching vias (0 unconnected ratsnest!)
  pads.push(
    { comp: 'U1', pin: 'GND1', net: 'GND', layer: 1, x: 380, y: 300, size: 12 },
    { comp: 'U2', pin: 'GND1', net: 'GND', layer: 1, x: 1800, y: 300, size: 12 },
    { comp: 'U3', pin: 'GND1', net: 'GND', layer: 1, x: 2850, y: 300, size: 12 },
    { comp: 'U1', pin: 'VDDQ1', net: 'VDDQ_1V5', layer: 1, x: 380, y: 400, size: 12 },
  );
  addSeg('GND', 1, 380, 300, 1800, 300, 12);
  addSeg('GND', 1, 1800, 300, 2850, 300, 12);
  vias.push(
    { net: 'GND', x: 430, y: 300, hole: 12, diameter: 24 },
    { net: 'GND', x: 1850, y: 300, hole: 12, diameter: 24 },
    { net: 'GND', x: 2800, y: 300, hole: 12, diameter: 24 },
    { net: 'VDDQ_1V5', x: 430, y: 400, hole: 12, diameter: 24 },
  );
  addSeg('VDDQ_1V5', 1, 380, 400, 430, 400, 12);

  return {
    id: 'ddr3-flyby-dual-dram',
    projectFriendlyName: 'DDR3_FlyBy_DualDRAM_Benchmark',
    projectSlug: 'ddr3-flyby-dual-dram',
    standard: 'DDR3-1600',
    copperLayers: 4,
    boardWidthMil: 3600,
    boardHeightMil: 2700,
    description: '4-Layer DDR3-1600 Fly-by Dual-DRAM benchmark with skew, GND split crossing, 3W crosstalk, and missing VTT.',
    components: [
      { designator: 'U1', role: 'controller', name: 'STM32MP157_SOC', box: { x: 260, y: 360, w: 300, h: 2140 } },
      { designator: 'U2', role: 'dram', name: 'MT41K256M16_DDR3', box: { x: 1500, y: 360, w: 460, h: 2140 } },
      { designator: 'U3', role: 'dram', name: 'MT41K256M16_DDR3', box: { x: 2480, y: 1580, w: 480, h: 920 } },
      { designator: 'R1', role: 'termination', name: 'RES_39R', value: '39R', box: { x: 3090, y: 1640, w: 140, h: 35 } },
      { designator: 'R2', role: 'termination', name: 'RES_39R', value: '39R', box: { x: 3090, y: 1676, w: 140, h: 35 } },
      { designator: 'R3', role: 'termination', name: 'RES_39R', value: '39R', box: { x: 3090, y: 1790, w: 140, h: 40 } },
      { designator: 'R4', role: 'termination', name: 'RES_39R', value: '39R', box: { x: 3090, y: 1940, w: 140, h: 40 } },
      { designator: 'R5', role: 'termination', name: 'RES_39R', value: '39R', box: { x: 3090, y: 2090, w: 140, h: 40 } },
      { designator: 'R6', role: 'termination', name: 'RES_39R', value: '39R', box: { x: 3090, y: 2240, w: 140, h: 40 } },
    ],
    pads,
    vias,
    tracks,
    pours: [
      // InnerLayer1 (15) GND reference plane with a deliberate split gap at x=1180..1300 for y=1880..2040 (directly under DDR3_A1!)
      { net: 'GND', layer: 15, name: 'GND_MAIN_TOP', x: 160, y: 200, w: 3280, h: 1680 },
      { net: 'GND', layer: 15, name: 'GND_SPLIT_LEFT', x: 160, y: 1880, w: 1020, h: 160 },
      { net: 'GND', layer: 15, name: 'GND_SPLIT_RIGHT', x: 1300, y: 1880, w: 2140, h: 160 },
      { net: 'GND', layer: 15, name: 'GND_MAIN_BOT', x: 160, y: 2040, w: 3280, h: 520 },
      // InnerLayer2 (16) continuous VDDQ power plane
      { net: 'VDDQ_1V5', layer: 16, name: 'VDDQ_PLANE', x: 160, y: 200, w: 3280, h: 2360 },
    ],
  };
}

/**
 * Benchmark 2: 6-Layer DDR4-2400 Point-to-Point x16 board showcasing mixed Microstrip (L1) &
 * Stripline (L16) propagation velocity compensation + strict +/-5ps diff & +/-15ps intra-byte skew!
 */
export function buildDdr4P2PX16Spec(): BenchmarkSpec {
  const pads: BenchmarkSpec['pads'] = [];
  const tracks: BenchmarkSpec['tracks'] = [];
  const vias: BenchmarkSpec['vias'] = [];

  const addSeg = (net: string, layer: number, x1: number, y1: number, x2: number, y2: number, width = 5) => {
    tracks.push({ net, layer, x1, y1, x2, y2, width });
  };

  // Byte Lane 0 on Top Layer (L1, Microstrip — W=8.5mil for ~40 ohm on JLC 6L 3.8mil prepreg!)
  pads.push(
    { comp: 'U1', pin: 'A1', net: 'DDR4_DQS0_P', layer: 1, x: 520, y: 420, size: 12 },
    { comp: 'U2', pin: 'G3', net: 'DDR4_DQS0_P', layer: 1, x: 2120, y: 420, size: 12 },
    { comp: 'U1', pin: 'A2', net: 'DDR4_DQS0_N', layer: 1, x: 520, y: 446, size: 12 },
    { comp: 'U2', pin: 'F3', net: 'DDR4_DQS0_N', layer: 1, x: 2040, y: 446, size: 12 },
  );
  addSeg('DDR4_DQS0_P', 1, 520, 420, 2120, 420, 8.5);
  addSeg('DDR4_DQS0_N', 1, 520, 446, 2040, 446, 8.5);

  const lane0 = [
    { net: 'DDR4_DQ0', y: 560, endX: 1860, pin: 'B1' },
    { net: 'DDR4_DQ1', y: 680, endX: 1900, pin: 'B2' },
    { net: 'DDR4_DQ2', y: 800, endX: 1820, pin: 'B3' },
    { net: 'DDR4_DQ3', y: 920, endX: 1940, pin: 'B4' },
    { net: 'DDR4_DM0', y: 1040, endX: 1880, pin: 'B5' },
  ];
  for (const item of lane0) {
    pads.push(
      { comp: 'U1', pin: item.pin, net: item.net, layer: 1, x: 520, y: item.y, size: 12 },
      { comp: 'U2', pin: item.pin, net: item.net, layer: 1, x: item.endX, y: item.y, size: 12 },
    );
    addSeg(item.net, 1, 520, item.y, item.endX, item.y, 8.5);
  }

  // Byte Lane 1: DQS1 on InnerLayer2 (L16 Stripline via staggered fanout vias 12/24mil) while DQ8..DQ11 mix L16 & L1!
  const addViaRouted = (net: string, y: number, endX: number, innerLayer: number, pin: string, viaShiftX = 0) => {
    const v1x = 640 + viaShiftX;
    const v2x = endX - 120 - viaShiftX;
    pads.push(
      { comp: 'U1', pin, net, layer: 1, x: 520, y, size: 12 },
      { comp: 'U2', pin, net, layer: 1, x: endX, y, size: 12 },
    );
    vias.push(
      { net, x: v1x, y, hole: 12, diameter: 24 },
      { net, x: v2x, y, hole: 12, diameter: 24 },
    );
    addSeg(net, 1, 520, y, v1x, y, 8.5);
    addSeg(net, innerLayer, v1x, y, v2x, y, 6);
    addSeg(net, 1, v2x, y, endX, y, 8.5);
  };

  addViaRouted('DDR4_DQS1_P', 1240, 2120, 16, 'C1', 0);
  addViaRouted('DDR4_DQS1_N', 1276, 2060, 16, 'C2', 40);
  addViaRouted('DDR4_DQ8', 1400, 1920, 16, 'C3', 0);
  // DQ9 stays on Top Layer L1 with the SAME geometric length (1600 mil) as DQS1_P,
  // yet because L1 microstrip is faster than L16 stripline + 2 vias, DQ9 arrives ~35ps EARLY!
  pads.push(
    { comp: 'U1', pin: 'C4', net: 'DDR4_DQ9', layer: 1, x: 520, y: 1520, size: 12 },
    { comp: 'U2', pin: 'C4', net: 'DDR4_DQ9', layer: 1, x: 2120, y: 1520, size: 12 },
  );
  addSeg('DDR4_DQ9', 1, 520, 1520, 2120, 1520, 8.5);
  addViaRouted('DDR4_DQ10', 1640, 1860, 16, 'C5', 0);
  addViaRouted('DDR4_DQ11', 1760, 1900, 16, 'C6', 0);

  // CLK & ADDR/CMD on Top Layer (L1)
  pads.push(
    { comp: 'U1', pin: 'D1', net: 'DDR4_CLK_P', layer: 1, x: 520, y: 1940, size: 12 },
    { comp: 'U2', pin: 'K7', net: 'DDR4_CLK_P', layer: 1, x: 2220, y: 1940, size: 12 },
    { comp: 'U1', pin: 'D2', net: 'DDR4_CLK_N', layer: 1, x: 520, y: 1966, size: 12 },
    { comp: 'U2', pin: 'K8', net: 'DDR4_CLK_N', layer: 1, x: 2160, y: 1966, size: 12 },
  );
  addSeg('DDR4_CLK_P', 1, 520, 1940, 2220, 1940, 8.5);
  addSeg('DDR4_CLK_N', 1, 520, 1966, 2160, 1966, 8.5);

  const ca = [
    { net: 'DDR4_A0', y: 2080, endX: 1960, pin: 'E1' },
    { net: 'DDR4_A1', y: 2200, endX: 1920, pin: 'E2' },
    { net: 'DDR4_ACT_N', y: 2320, endX: 1980, pin: 'E3' },
  ];
  for (const item of ca) {
    pads.push(
      { comp: 'U1', pin: item.pin, net: item.net, layer: 1, x: 520, y: item.y, size: 12 },
      { comp: 'U2', pin: item.pin, net: item.net, layer: 1, x: item.endX, y: item.y, size: 12 },
    );
    addSeg(item.net, 1, 520, item.y, item.endX, item.y, 8.5);
  }

  pads.push(
    { comp: 'U1', pin: 'GND1', net: 'GND', layer: 1, x: 380, y: 290, size: 12 },
    { comp: 'U2', pin: 'GND1', net: 'GND', layer: 1, x: 2250, y: 290, size: 12 },
    { comp: 'U1', pin: 'VDD1', net: 'VDDQ_1V2', layer: 1, x: 380, y: 370, size: 12 },
  );
  addSeg('GND', 1, 380, 290, 2250, 290, 12);
  addSeg('VDDQ_1V2', 1, 380, 370, 430, 370, 12);
  vias.push(
    { net: 'GND', x: 430, y: 290, hole: 12, diameter: 24 },
    { net: 'GND', x: 2200, y: 290, hole: 12, diameter: 24 },
    { net: 'VDDQ_1V2', x: 430, y: 370, hole: 12, diameter: 24 },
  );

  return {
    id: 'ddr4-p2p-x16-6layer',
    projectFriendlyName: 'DDR4_2400_x16_6Layer_Benchmark',
    projectSlug: 'ddr4-p2p-x16-6layer',
    standard: 'DDR4-2400',
    copperLayers: 6,
    boardWidthMil: 3000,
    boardHeightMil: 2600,
    description: '6-Layer DDR4-2400 x16 Point-to-Point benchmark featuring mixed microstrip (L1) + stripline (L16) Time-of-Flight skew.',
    components: [
      { designator: 'U1', role: 'controller', name: 'RK3568_SOC', box: { x: 260, y: 340, w: 300, h: 2080 } },
      { designator: 'U2', role: 'dram', name: 'MT40A512M16_DDR4', box: { x: 1800, y: 340, w: 520, h: 2080 } },
    ],
    pads,
    vias,
    tracks,
    pours: [
      { net: 'GND', layer: 15, name: 'GND_L2', x: 160, y: 200, w: 2680, h: 2260 },
      { net: 'GND', layer: 17, name: 'GND_L4', x: 160, y: 200, w: 2680, h: 2260 },
      { net: 'VDDQ_1V2', layer: 18, name: 'VDDQ_L5', x: 160, y: 200, w: 2680, h: 2260 },
    ],
  };
}

/**
 * Benchmark 3: 4-Layer DDR3-1333 T-Branch Dual-DRAM board with asymmetric T-branch arm lengths
 * and intra-byte skew.
 */
export function buildDdr3TBranchSpec(): BenchmarkSpec {
  const pads: BenchmarkSpec['pads'] = [];
  const tracks: BenchmarkSpec['tracks'] = [];
  const vias: BenchmarkSpec['vias'] = [];

  const addSeg = (net: string, layer: number, x1: number, y1: number, x2: number, y2: number, width = 7) => {
    tracks.push({ net, layer, x1, y1, x2, y2, width });
  };

  // Byte Lane 0 (U1 -> U2 upper DRAM)
  pads.push(
    { comp: 'U1', pin: 'A1', net: 'DDR_DQS0_P', layer: 1, x: 500, y: 420, size: 12 },
    { comp: 'U2', pin: 'F3', net: 'DDR_DQS0_P', layer: 1, x: 1900, y: 420, size: 12 },
    { comp: 'U1', pin: 'A2', net: 'DDR_DQS0_N', layer: 1, x: 500, y: 444, size: 12 },
    { comp: 'U2', pin: 'G3', net: 'DDR_DQS0_N', layer: 1, x: 1810, y: 444, size: 12 },
  );
  addSeg('DDR_DQS0_P', 1, 500, 420, 1900, 420, 7);
  addSeg('DDR_DQS0_N', 1, 500, 444, 1810, 444, 7);

  for (const dq of [
    { net: 'DDR_DQ0', y: 560, endX: 1640, pin: 'B1' },
    { net: 'DDR_DQ1', y: 680, endX: 1580, pin: 'B2' },
    { net: 'DDR_DQ2', y: 800, endX: 1660, pin: 'B3' },
  ]) {
    pads.push(
      { comp: 'U1', pin: dq.pin, net: dq.net, layer: 1, x: 500, y: dq.y, size: 12 },
      { comp: 'U2', pin: dq.pin, net: dq.net, layer: 1, x: dq.endX, y: dq.y, size: 12 },
    );
    addSeg(dq.net, 1, 500, dq.y, dq.endX, dq.y, 7);
  }

  // Non-crossing T-Branches with generous tuning corridors & ZERO native DRC:
  // - DDR_CLK_P: Layer 1 (Top), splits at x=1260 -> U2 (short upper arm) & U3 (long lower arm)
  // - DDR_CLK_N: Layer 2 (Bottom, via fanout), identical clean corridor -> ZERO crossings with CLK_P!
  // - DDR_A0: Layer 1 (Top), trunk uses a clean Layer 2 via-bridge under CLK_P's lower arm at x=1160..1360 -> ZERO crossings!
  // - DDR_A1: Layer 2 (Bottom), trunk uses a clean Layer 1 via-bridge over CLK_N's lower arm at x=1160..1360 -> ZERO crossings!
  const addCleanTBranch = (
    net: string,
    routeLayer: 1 | 2,
    trunkY: number,
    splitX: number,
    u2Y: number,
    u2X: number,
    u3Y: number,
    u3X: number,
    pin: string,
    bridgeXRange?: [number, number],
  ) => {
    const otherLayer: 1 | 2 = routeLayer === 1 ? 2 : 1;
    pads.push(
      { comp: 'U1', pin, net, layer: 1, x: 500, y: trunkY, size: 12 },
      { comp: 'U2', pin, net, layer: 1, x: u2X, y: u2Y, size: 12 },
      { comp: 'U3', pin, net, layer: 1, x: u3X, y: u3Y, size: 12 },
    );

    const startX = routeLayer === 2 ? 580 : 500;
    const endU2X = routeLayer === 2 ? u2X - 80 : u2X;
    const endU3X = routeLayer === 2 ? u3X - 80 : u3X;

    if (routeLayer === 2) {
      vias.push(
        { net, x: startX, y: trunkY, hole: 12, diameter: 24 },
        { net, x: endU2X, y: u2Y, hole: 12, diameter: 24 },
        { net, x: endU3X, y: u3Y, hole: 12, diameter: 24 },
      );
      addSeg(net, 1, 500, trunkY, startX, trunkY, 7);
      addSeg(net, 1, endU2X, u2Y, u2X, u2Y, 7);
      addSeg(net, 1, endU3X, u3Y, u3X, u3Y, 7);
    }

    // Trunk from startX -> splitX (with optional clean via bridge over/under the other net's vertical arm)
    if (bridgeXRange) {
      const [bx1, bx2] = bridgeXRange;
      vias.push(
        { net, x: bx1, y: trunkY, hole: 12, diameter: 24 },
        { net, x: bx2, y: trunkY, hole: 12, diameter: 24 },
      );
      addSeg(net, routeLayer, startX, trunkY, bx1, trunkY, 7);
      addSeg(net, otherLayer, bx1, trunkY, bx2, trunkY, 7);
      addSeg(net, routeLayer, bx2, trunkY, splitX, trunkY, 7);
    } else {
      addSeg(net, routeLayer, startX, trunkY, splitX, trunkY, 7);
    }

    // Upper arm (short arm -> will be balanced by serpentine!)
    addSeg(net, routeLayer, splitX, trunkY, splitX, u2Y, 7);
    addSeg(net, routeLayer, splitX, u2Y, endU2X, u2Y, 7);
    // Lower arm (longer arm)
    addSeg(net, routeLayer, splitX, trunkY, splitX, u3Y, 7);
    addSeg(net, routeLayer, splitX, u3Y, endU3X, u3Y, 7);
  };

  // CLK_P on L1 (outer span y=1000..2160, splitX=1220), A0 on L1 (inner span y=1160..1920, splitX=1460) -> ZERO crossings!
  // CLK_N on L2 (outer span y=1080..2260, splitX=1320), A1 on L2 (inner span y=1260..2020, splitX=1560) -> ZERO crossings!
  addCleanTBranch('DDR_CLK_P', 1, 1440, 1220, 1000, 1940, 2160, 2180, 'C1');
  addCleanTBranch('DDR_CLK_N', 2, 1540, 1320, 1080, 1940, 2260, 2180, 'C2');
  addCleanTBranch('DDR_A0', 1, 1660, 1460, 1160, 2020, 1920, 2240, 'D1', [1140, 1280]);
  addCleanTBranch('DDR_A1', 2, 1780, 1560, 1260, 2020, 2020, 2240, 'D2', [1260, 1390]);

  pads.push(
    { comp: 'U1', pin: 'GND1', net: 'GND', layer: 1, x: 380, y: 290, size: 12 },
    { comp: 'U2', pin: 'GND1', net: 'GND', layer: 1, x: 2050, y: 290, size: 12 },
    { comp: 'U3', pin: 'GND1', net: 'GND', layer: 1, x: 2440, y: 2360, size: 12 },
  );
  addSeg('GND', 1, 380, 290, 2440, 290, 12);
  addSeg('GND', 1, 2440, 290, 2440, 2360, 12);
  vias.push(
    { net: 'GND', x: 430, y: 290, hole: 12, diameter: 24 },
    { net: 'GND', x: 2100, y: 290, hole: 12, diameter: 24 },
    { net: 'GND', x: 2440, y: 2310, hole: 12, diameter: 24 },
  );

  return {
    id: 'ddr3-tbranch-dual-dram',
    projectFriendlyName: 'DDR3_TBranch_DualDRAM_Benchmark',
    projectSlug: 'ddr3-tbranch-dual-dram',
    standard: 'DDR3-1333',
    copperLayers: 4,
    boardWidthMil: 2800,
    boardHeightMil: 2600,
    description: '4-Layer DDR3-1333 T-Branch Dual-DRAM benchmark with asymmetric T-branch arms and DQ skew.',
    components: [
      { designator: 'U1', role: 'controller', name: 'IMX6ULL_SOC', box: { x: 260, y: 340, w: 280, h: 1600 } },
      { designator: 'U2', role: 'dram', name: 'MT41K128M16_DDR3', box: { x: 1620, y: 340, w: 560, h: 1020 } },
      { designator: 'U3', role: 'dram', name: 'MT41K128M16_DDR3', box: { x: 1960, y: 1860, w: 520, h: 560 } },
    ],
    pads,
    vias,
    tracks,
    pours: [
      { net: 'GND', layer: 15, name: 'GND_PLANE', x: 160, y: 200, w: 2480, h: 2260 },
      { net: 'VDDQ_1V5', layer: 16, name: 'VDDQ_PLANE', x: 160, y: 200, w: 2480, h: 2260 },
    ],
  };
}

/**
 * Benchmark 4: 6-Layer Dual-Channel LPDDR4X-4266 (RK3588 + MT53E1G32D2FW, JLC06161H-3313 stackup)
 * Showcases dual-channel CHA/CHB independent CLK/CA/ByteLane matching, mixed L1 microstrip +
 * L16 stripline velocity compensation, ultra-tight +/-5ps byte & <=2ps diff skew, and no external VTT!
 */
export function buildLpddr4xDualChSpec(): BenchmarkSpec {
  const pads: BenchmarkSpec['pads'] = [];
  const tracks: BenchmarkSpec['tracks'] = [];
  const vias: BenchmarkSpec['vias'] = [];

  const addSeg = (net: string, layer: number, x1: number, y1: number, x2: number, y2: number, width = 6) => {
    tracks.push({ net, layer, x1, y1, x2, y2, width });
  };

  const addViaRouted = (net: string, y: number, endX: number, innerLayer: number, pin: string, viaShiftX = 0) => {
    const v1x = 640 + viaShiftX;
    const v2x = endX - 120 - viaShiftX;
    pads.push(
      { comp: 'U1', pin, net, layer: 1, x: 520, y, size: 12 },
      { comp: 'U2', pin, net, layer: 1, x: endX, y, size: 12 },
    );
    vias.push(
      { net, x: v1x, y, hole: 12, diameter: 24 },
      { net, x: v2x, y, hole: 12, diameter: 24 },
    );
    addSeg(net, 1, 520, y, v1x, y, 6);
    addSeg(net, innerLayer, v1x, y, v2x, y, 3.5);
    addSeg(net, 1, v2x, y, endX, y, 6);
  };

  // --- CHANNEL A (Top L1 Microstrip, W=6.0 mil ~50 ohm on JLC 6L 3313) ---
  pads.push(
    { comp: 'U1', pin: 'A1', net: 'LPDDR4X_CHA_DQS0_T', layer: 1, x: 520, y: 400, size: 12 },
    { comp: 'U2', pin: 'D3', net: 'LPDDR4X_CHA_DQS0_T', layer: 1, x: 2120, y: 400, size: 12 },
    { comp: 'U1', pin: 'A2', net: 'LPDDR4X_CHA_DQS0_C', layer: 1, x: 520, y: 426, size: 12 },
    { comp: 'U2', pin: 'E3', net: 'LPDDR4X_CHA_DQS0_C', layer: 1, x: 2060, y: 426, size: 12 },
  );
  addSeg('LPDDR4X_CHA_DQS0_T', 1, 520, 400, 2120, 400, 6);
  addSeg('LPDDR4X_CHA_DQS0_C', 1, 520, 426, 2060, 426, 6);

  const chAData = [
    { net: 'LPDDR4X_CHA_DQ0', y: 520, endX: 1920, pin: 'B1' },
    { net: 'LPDDR4X_CHA_DQ1', y: 620, endX: 1960, pin: 'B2' },
    { net: 'LPDDR4X_CHA_DQ2', y: 720, endX: 1880, pin: 'B3' },
    { net: 'LPDDR4X_CHA_DQ3', y: 820, endX: 2000, pin: 'B4' },
    { net: 'LPDDR4X_CHA_DMI0', y: 920, endX: 1940, pin: 'B5' },
  ];
  for (const item of chAData) {
    pads.push(
      { comp: 'U1', pin: item.pin, net: item.net, layer: 1, x: 520, y: item.y, size: 12 },
      { comp: 'U2', pin: item.pin, net: item.net, layer: 1, x: item.endX, y: item.y, size: 12 },
    );
    addSeg(item.net, 1, 520, item.y, item.endX, item.y, 6);
  }

  // Channel A CLK + CA0..CA2 + CS0
  pads.push(
    { comp: 'U1', pin: 'C1', net: 'LPDDR4X_CHA_CLK_T', layer: 1, x: 520, y: 1040, size: 12 },
    { comp: 'U2', pin: 'J8', net: 'LPDDR4X_CHA_CLK_T', layer: 1, x: 2180, y: 1040, size: 12 },
    { comp: 'U1', pin: 'C2', net: 'LPDDR4X_CHA_CLK_C', layer: 1, x: 520, y: 1066, size: 12 },
    { comp: 'U2', pin: 'J9', net: 'LPDDR4X_CHA_CLK_C', layer: 1, x: 2120, y: 1066, size: 12 },
  );
  addSeg('LPDDR4X_CHA_CLK_T', 1, 520, 1040, 2180, 1040, 6);
  addSeg('LPDDR4X_CHA_CLK_C', 1, 520, 1066, 2120, 1066, 6);

  const chACa = [
    { net: 'LPDDR4X_CHA_CA0', y: 1170, endX: 1980, pin: 'C3' },
    { net: 'LPDDR4X_CHA_CA1', y: 1270, endX: 1940, pin: 'C4' },
    { net: 'LPDDR4X_CHA_CA2', y: 1370, endX: 2010, pin: 'C5' },
    { net: 'LPDDR4X_CHA_CS0', y: 1470, endX: 1960, pin: 'C6' },
  ];
  for (const item of chACa) {
    pads.push(
      { comp: 'U1', pin: item.pin, net: item.net, layer: 1, x: 520, y: item.y, size: 12 },
      { comp: 'U2', pin: item.pin, net: item.net, layer: 1, x: item.endX, y: item.y, size: 12 },
    );
    addSeg(item.net, 1, 520, item.y, item.endX, item.y, 6);
  }

  // --- CHANNEL B (Mixed Inner L16 Stripline W=5.0mil + L1 Microstrip W=6.0mil, longer CHB_CLK!) ---
  addViaRouted('LPDDR4X_CHB_DQS0_T', 1620, 2220, 16, 'D1', 0);
  addViaRouted('LPDDR4X_CHB_DQS0_C', 1656, 2160, 16, 'D2', 40);
  addViaRouted('LPDDR4X_CHB_DQ0', 1760, 2040, 16, 'D3', 0);
  // CHB_DQ1 stays on L1 microstrip with the SAME geometric length as CHB_DQS0_T on L16 -> wave-velocity skew!
  pads.push(
    { comp: 'U1', pin: 'D4', net: 'LPDDR4X_CHB_DQ1', layer: 1, x: 520, y: 1860, size: 12 },
    { comp: 'U2', pin: 'D4', net: 'LPDDR4X_CHB_DQ1', layer: 1, x: 2220, y: 1860, size: 12 },
  );
  addSeg('LPDDR4X_CHB_DQ1', 1, 520, 1860, 2220, 1860, 6);
  addViaRouted('LPDDR4X_CHB_DQ2', 1960, 2000, 16, 'D5', 0);
  addViaRouted('LPDDR4X_CHB_DQ3', 2060, 2060, 16, 'D6', 0);
  addViaRouted('LPDDR4X_CHB_DMI0', 2160, 2020, 16, 'D7', 0);

  // Channel B independent CLK (significantly longer delay than CHA_CLK to test channel-aware CLK<->CA!)
  addViaRouted('LPDDR4X_CHB_CLK_T', 2280, 2320, 16, 'E1', 0);
  addViaRouted('LPDDR4X_CHB_CLK_C', 2316, 2270, 16, 'E2', 40);
  addViaRouted('LPDDR4X_CHB_CA0', 2420, 2140, 16, 'E3', 0);
  addViaRouted('LPDDR4X_CHB_CA1', 2520, 2100, 16, 'E4', 0);
  addViaRouted('LPDDR4X_CHB_CA2', 2620, 2160, 16, 'E5', 0);
  addViaRouted('LPDDR4X_CHB_CS0', 2720, 2120, 16, 'E6', 0);

  // GND & VDDQ_0V6 reference stitching
  pads.push(
    { comp: 'U1', pin: 'GND1', net: 'GND', layer: 1, x: 380, y: 290, size: 12 },
    { comp: 'U2', pin: 'GND1', net: 'GND', layer: 1, x: 2380, y: 290, size: 12 },
    { comp: 'U1', pin: 'VDDQ1', net: 'VDDQ_0V6', layer: 1, x: 380, y: 350, size: 12 },
  );
  addSeg('GND', 1, 380, 290, 2380, 290, 12);
  addSeg('VDDQ_0V6', 1, 380, 350, 430, 350, 12);
  vias.push(
    { net: 'GND', x: 430, y: 290, hole: 12, diameter: 24 },
    { net: 'GND', x: 2330, y: 290, hole: 12, diameter: 24 },
    { net: 'VDDQ_0V6', x: 430, y: 350, hole: 12, diameter: 24 },
  );

  return {
    id: 'lpddr4x-dualch-6layer',
    projectFriendlyName: 'LPDDR4X_4266_DualCh_6Layer_Benchmark',
    projectSlug: 'lpddr4x-dualch-6layer',
    standard: 'LPDDR4X-4266',
    copperLayers: 6,
    boardWidthMil: 3000,
    boardHeightMil: 3000,
    description:
      '6-Layer Dual-Channel LPDDR4X-4266 (RK3588 + MT53E1G32D2FW, JLC06161H-3313) board with independent CHA/CHB clocks, mixed L1+L16 velocity skew, and BGA package pin delays.',
    components: [
      { designator: 'U1', role: 'controller', name: 'RK3588_SOC', box: { x: 260, y: 340, w: 300, h: 2460 } },
      { designator: 'U2', role: 'dram', name: 'MT53E1G32D2FW_LPDDR4X', box: { x: 1820, y: 340, w: 620, h: 2460 } },
    ],
    pads,
    vias,
    tracks,
    pours: [
      { net: 'GND', layer: 15, name: 'L2_GND_PLANE', x: 160, y: 200, w: 2680, h: 2660 },
      { net: 'GND', layer: 17, name: 'L4_GND_PLANE', x: 160, y: 200, w: 2680, h: 2660 },
      { net: 'VDDQ_0V6', layer: 18, name: 'L5_VDDQ_0V6_PLANE', x: 160, y: 200, w: 2680, h: 2660 },
    ],
  };
}

/**
 * Benchmark 5: 8-Layer Dual Sub-Channel DDR5-4800 (JLC08161H-3313 stackup)
 * Showcases DDR5 Sub-Channel A (L1 Microstrip) & Sub-Channel B (L17 Inner Stripline),
 * CA0..CA12 multiplexed address bus, 40 ohm Z0 / 80 ohm Zdiff, on-die CA ODT (no external VTT),
 * and ultra-tight +/-5ps intra-byte & <=2ps differential skew!
 */
export function buildDdr5SubCh8LayerSpec(): BenchmarkSpec {
  const pads: BenchmarkSpec['pads'] = [];
  const tracks: BenchmarkSpec['tracks'] = [];
  const vias: BenchmarkSpec['vias'] = [];

  const addSeg = (net: string, layer: number, x1: number, y1: number, x2: number, y2: number, width = 8.5) => {
    tracks.push({ net, layer, x1, y1, x2, y2, width });
  };

  const addViaRouted = (net: string, y: number, endX: number, innerLayer: number, pin: string, viaShiftX = 0) => {
    const v1x = 640 + viaShiftX;
    const v2x = endX - 120 - viaShiftX;
    pads.push(
      { comp: 'U1', pin, net, layer: 1, x: 520, y, size: 12 },
      { comp: 'U3', pin, net, layer: 1, x: endX, y, size: 12 },
    );
    vias.push(
      { net, x: v1x, y, hole: 10, diameter: 20 },
      { net, x: v2x, y, hole: 10, diameter: 20 },
    );
    addSeg(net, 1, 520, y, v1x, y, 8.5);
    addSeg(net, innerLayer, v1x, y, v2x, y, 7.8);
    addSeg(net, 1, v2x, y, endX, y, 8.5);
  };

  // --- SUB-CHANNEL A (Top L1 Microstrip, W=8.5 mil ~41 ohm on 8L 3313 -> U2) ---
  pads.push(
    { comp: 'U1', pin: 'A1', net: 'DDR5_SUBA_DQS0_T', layer: 1, x: 520, y: 400, size: 12 },
    { comp: 'U2', pin: 'G3', net: 'DDR5_SUBA_DQS0_T', layer: 1, x: 2140, y: 400, size: 12 },
    { comp: 'U1', pin: 'A2', net: 'DDR5_SUBA_DQS0_C', layer: 1, x: 520, y: 428, size: 12 },
    { comp: 'U2', pin: 'F3', net: 'DDR5_SUBA_DQS0_C', layer: 1, x: 2085, y: 428, size: 12 },
  );
  addSeg('DDR5_SUBA_DQS0_T', 1, 520, 400, 2140, 400, 8.5);
  addSeg('DDR5_SUBA_DQS0_C', 1, 520, 428, 2085, 428, 8.5);

  const subADq = [
    { net: 'DDR5_SUBA_DQ0', y: 520, endX: 1940, pin: 'B1' },
    { net: 'DDR5_SUBA_DQ1', y: 620, endX: 1980, pin: 'B2' },
    { net: 'DDR5_SUBA_DQ2', y: 720, endX: 1900, pin: 'B3' },
    { net: 'DDR5_SUBA_DQ3', y: 820, endX: 2010, pin: 'B4' },
    { net: 'DDR5_SUBA_DM0', y: 920, endX: 1960, pin: 'B5' },
  ];
  for (const item of subADq) {
    pads.push(
      { comp: 'U1', pin: item.pin, net: item.net, layer: 1, x: 520, y: item.y, size: 12 },
      { comp: 'U2', pin: item.pin, net: item.net, layer: 1, x: item.endX, y: item.y, size: 12 },
    );
    addSeg(item.net, 1, 520, item.y, item.endX, item.y, 8.5);
  }

  pads.push(
    { comp: 'U1', pin: 'C1', net: 'DDR5_SUBA_CLK_T', layer: 1, x: 520, y: 1040, size: 12 },
    { comp: 'U2', pin: 'K7', net: 'DDR5_SUBA_CLK_T', layer: 1, x: 2200, y: 1040, size: 12 },
    { comp: 'U1', pin: 'C2', net: 'DDR5_SUBA_CLK_C', layer: 1, x: 520, y: 1068, size: 12 },
    { comp: 'U2', pin: 'K8', net: 'DDR5_SUBA_CLK_C', layer: 1, x: 2145, y: 1068, size: 12 },
  );
  addSeg('DDR5_SUBA_CLK_T', 1, 520, 1040, 2200, 1040, 8.5);
  addSeg('DDR5_SUBA_CLK_C', 1, 520, 1068, 2145, 1068, 8.5);

  const subACa = [
    { net: 'DDR5_SUBA_CA0', y: 1170, endX: 2000, pin: 'C3' },
    { net: 'DDR5_SUBA_CA6', y: 1270, endX: 1960, pin: 'C4' },
    { net: 'DDR5_SUBA_CA12', y: 1370, endX: 2020, pin: 'C5' },
    { net: 'DDR5_SUBA_CS0_N', y: 1470, endX: 1980, pin: 'C6' },
  ];
  for (const item of subACa) {
    pads.push(
      { comp: 'U1', pin: item.pin, net: item.net, layer: 1, x: 520, y: item.y, size: 12 },
      { comp: 'U2', pin: item.pin, net: item.net, layer: 1, x: item.endX, y: item.y, size: 12 },
    );
    addSeg(item.net, 1, 520, item.y, item.endX, item.y, 8.5);
  }

  // --- SUB-CHANNEL B (Inner L17 Stripline W=5.2 mil ~40 ohm on 8L 3313 -> U3) ---
  addViaRouted('DDR5_SUBB_DQS0_T', 1640, 2240, 17, 'D1', 0);
  addViaRouted('DDR5_SUBB_DQS0_C', 1676, 2185, 17, 'D2', 36);
  addViaRouted('DDR5_SUBB_DQ0', 1780, 2060, 17, 'D3', 0);
  addViaRouted('DDR5_SUBB_DQ1', 1880, 2020, 17, 'D4', 0);
  addViaRouted('DDR5_SUBB_DQ2', 1980, 2080, 17, 'D5', 0);
  addViaRouted('DDR5_SUBB_DQ3', 2080, 2040, 17, 'D6', 0);

  addViaRouted('DDR5_SUBB_CLK_T', 2220, 2320, 17, 'E1', 0);
  addViaRouted('DDR5_SUBB_CLK_C', 2256, 2270, 17, 'E2', 36);
  addViaRouted('DDR5_SUBB_CA0', 2380, 2140, 17, 'E3', 0);
  addViaRouted('DDR5_SUBB_CA11', 2480, 2100, 17, 'E4', 0);
  addViaRouted('DDR5_SUBB_CA13', 2580, 2160, 17, 'E5', 0);
  addViaRouted('DDR5_SUBB_CS0_N', 2680, 2120, 17, 'E6', 0);

  // GND & VDD_1V1 stitching
  pads.push(
    { comp: 'U1', pin: 'GND1', net: 'GND', layer: 1, x: 380, y: 290, size: 12 },
    { comp: 'U2', pin: 'GND1', net: 'GND', layer: 1, x: 2350, y: 290, size: 12 },
    { comp: 'U3', pin: 'GND1', net: 'GND', layer: 1, x: 2350, y: 2780, size: 12 },
    { comp: 'U1', pin: 'VDD1', net: 'VDD_1V1', layer: 1, x: 380, y: 350, size: 12 },
  );
  addSeg('GND', 1, 380, 290, 2350, 290, 12);
  addSeg('GND', 1, 2350, 290, 2350, 2780, 12);
  addSeg('GND', 1, 2300, 2780, 2350, 2780, 12);
  addSeg('VDD_1V1', 1, 380, 350, 430, 350, 12);
  vias.push(
    { net: 'GND', x: 430, y: 290, hole: 10, diameter: 20 },
    { net: 'GND', x: 2300, y: 290, hole: 10, diameter: 20 },
    { net: 'GND', x: 2300, y: 2780, hole: 10, diameter: 20 },
    { net: 'VDD_1V1', x: 430, y: 350, hole: 10, diameter: 20 },
  );

  return {
    id: 'ddr5-subch-8layer',
    projectFriendlyName: 'DDR5_4800_DualSubCh_8Layer_Benchmark',
    projectSlug: 'ddr5-subch-8layer',
    standard: 'DDR5-4800',
    copperLayers: 8,
    boardWidthMil: 3000,
    boardHeightMil: 3000,
    description:
      '8-Layer Dual Sub-Channel DDR5-4800 (JLC08161H-3313) board with independent SUBA/SUBB clocks, CA0..CA13, L1+L17 stripline, and on-die ODT.',
    components: [
      { designator: 'U1', role: 'controller', name: 'EPYC_HOST_SOC', box: { x: 260, y: 340, w: 300, h: 2460 } },
      { designator: 'U2', role: 'dram', name: 'MT60B2G8_DDR5_SUBA', box: { x: 1840, y: 340, w: 580, h: 1200 } },
      { designator: 'U3', role: 'dram', name: 'MT60B2G8_DDR5_SUBB', box: { x: 1840, y: 1580, w: 580, h: 1220 } },
    ],
    pads,
    vias,
    tracks,
    pours: [
      // 8-layer JLC08161H-3313 reference planes: L15(GND), L16(PWR), L18(GND), L20(GND)
      { net: 'GND', layer: 15, name: 'L2_GND_PLANE', x: 160, y: 200, w: 2680, h: 2660 },
      { net: 'VDD_1V1', layer: 16, name: 'L3_VDD1V1_PLANE', x: 160, y: 200, w: 2680, h: 2660 },
      { net: 'GND', layer: 18, name: 'L5_GND_PLANE', x: 160, y: 200, w: 2680, h: 2660 },
      { net: 'GND', layer: 20, name: 'L7_GND_PLANE', x: 160, y: 200, w: 2680, h: 2660 },
    ],
  };
}

export function getAllBenchmarkSpecs(): BenchmarkSpec[] {
  return [
    buildDdr3FlyBySpec(),
    buildDdr4P2PX16Spec(),
    buildDdr3TBranchSpec(),
    buildLpddr4xDualChSpec(),
    buildDdr5SubCh8LayerSpec(),
  ];
}

const CREATE_BENCHMARK_IN_EDA_JS = `
const { spec } = __CLI__.args;

const suffix = Date.now().toString(36).slice(-5);
const projectSlug = spec.projectSlug + '-' + suffix;
const projectUuid = await eda.dmt_Project.createProject(
  spec.projectFriendlyName + '_' + suffix,
  projectSlug,
  undefined,
  undefined,
  spec.description,
  undefined,
  'eprj3',
);
if (!projectUuid) {
  throw new Error('dmt_Project.createProject failed for ' + spec.projectSlug);
}

await new Promise((r) => eda.sys_Timer.setTimeoutTimer('wait-create-' + Math.random(), 800, r));
const opened = await eda.dmt_Project.openProject(projectUuid);
if (!opened) {
  throw new Error('dmt_Project.openProject failed for ' + projectUuid);
}
await eda.dmt_Project.waitForReady(projectUuid, 20000).catch(() => {});

let pcbs = (await eda.dmt_Pcb.getAllPcbsInfo().catch(() => [])) || [];
if (pcbs.length === 0) {
  const boardName = await eda.dmt_Board.createBoard();
  if (!boardName) {
    throw new Error('dmt_Board.createBoard failed');
  }
  await eda.dmt_Project.waitForReady(projectUuid, 20000).catch(() => {});
  pcbs = (await eda.dmt_Pcb.getAllPcbsInfo().catch(() => [])) || [];
}
if (!pcbs || pcbs.length === 0) {
  throw new Error('No PCB created with board');
}
const pcbUuid = pcbs[0].uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pcbUuid);
if (tabId) {
  await eda.dmt_EditorControl.waitForDocumentReady(tabId, 45000).catch(() => {});
}

// Configure copper layer count (4 or 6)
if (spec.copperLayers > 2) {
  await eda.pcb_Layer.setTheNumberOfCopperLayers(spec.copperLayers);
}

// Draw Board Outline on layer 11 (BOARD_OUTLINE)
const bw = spec.boardWidthMil;
const bh = spec.boardHeightMil;
const outlinePoly = eda.pcb_MathPolygon.createPolygon([100, 100, 'L', 100 + bw, 100, 100 + bw, 100 + bh, 100, 100 + bh, 100, 100]);
await eda.pcb_PrimitivePolyline.create('', 11, outlinePoly, 10, false);

// Draw component silkscreen outlines & metadata annotations
for (const comp of spec.components) {
  const b = comp.box;
  const silk = eda.pcb_MathPolygon.createPolygon([b.x, b.y, 'L', b.x + b.w, b.y, b.x + b.w, b.y + b.h, b.x, b.y + b.h, b.x, b.y]);
  await eda.pcb_PrimitivePolyline.create('', 3, silk, 6, false);
  await eda.pcb_PrimitiveString.create(3, b.x + 12, b.y + 12, comp.designator + ' ' + comp.name, 'default', 40, 6, 1, 0, false, 0, false, false);
  const metaTxt = '@DDR_COMP:' + comp.designator + '=' + comp.role + '|' + comp.name + '|' + (comp.value || '');
  await eda.pcb_PrimitiveString.create(3, b.x + 12, b.y + b.h - 24, metaTxt, 'default', 16, 3, 1, 0, false, 0, false, false);
}

// Place pads
for (const p of spec.pads) {
  const sz = p.size || 14;
  await eda.pcb_PrimitivePad.create(
    p.layer,
    p.comp + ':' + p.pin,
    p.x,
    p.y,
    0,
    ['ELLIPSE', sz, sz],
    p.net,
    null,
    0,
    0,
    0,
    false,
    0,
  );
}

// Place vias
for (const v of spec.vias) {
  await eda.pcb_PrimitiveVia.create(v.net, v.x, v.y, v.hole || 10, v.diameter || 20);
}

// Route tracks
for (const t of spec.tracks) {
  await eda.pcb_PrimitiveLine.create(t.net, t.layer, t.x1, t.y1, t.x2, t.y2, t.width, false);
}

// Create reference copper pours
let prio = 0;
for (const pr of spec.pours) {
  const poly = eda.pcb_MathPolygon.createPolygon(['R', pr.x, pr.y, pr.w, pr.h, 0, 0]);
  await eda.pcb_PrimitivePour.create(pr.net, pr.layer, poly, 'solid', false, pr.name, prio++, 10, false);
}
await eda.pcb_PrimitivePour.rebuildAllCopperRegions().catch(() => {});

await eda.pcb_Document.save();
await new Promise((r) => eda.sys_Timer.setTimeoutTimer('wait-save-' + Math.random(), 1200, r));

const projectsPaths = await eda.sys_FileSystem.getProjectsPaths();
const projInfo = await eda.dmt_Project.getCurrentProjectInfo();

return {
  projectUuid,
  projectSlug,
  projectFriendlyName: spec.projectFriendlyName + '_' + suffix,
  projInfo,
  projectsPaths,
};
`;

function findGeneratedProjectDir(projectsPaths: string[], friendlyName: string, slug: string): { dir: string; eprj3File: string } | null {
  for (const root of projectsPaths) {
    if (!fs.existsSync(root)) continue;
    const entries = fs.readdirSync(root);
    for (const ent of entries) {
      if (ent === friendlyName || ent.includes(friendlyName) || ent.includes(slug)) {
        const full = path.join(root, ent);
        if (fs.statSync(full).isDirectory()) {
          const eprj3 = fs.readdirSync(full).find((x) => x.endsWith('.eprj3'));
          if (eprj3) {
            return { dir: full, eprj3File: eprj3 };
          }
        }
      }
    }
  }
  return null;
}

/**
 * Generate a real `.eprj3` DDR benchmark project inside JLCEDA Pro, extract its snapshot,
 * and copy the entire project folder into `outputDir/<spec.id>/project/`.
 */
export async function generateLiveBenchmarkProject(
  spec: BenchmarkSpec,
  outputDir: string,
  driver?: EdaCliDriver,
): Promise<{ eprj3Path: string; snapshotPath: string }> {
  const drv = driver ?? (await EdaCliDriver.create());
  const session = await drv.openSession(undefined, true);

  try {
    const created = await drv.invoke<{
      projectUuid: string;
      projectSlug: string;
      projectFriendlyName: string;
      projectsPaths: string[];
    }>(session.sessionId, CREATE_BENCHMARK_IN_EDA_JS, { spec }, 120000);

    const snapshot = await drv.invoke<import('@jlc-ddr-tuner/core').PcbSnapshot>(
      session.sessionId,
      EXTRACT_PCB_SNAPSHOT_JS,
      undefined,
      90000,
    );

    const targetDir = path.resolve(outputDir, spec.id);
    fs.mkdirSync(targetDir, { recursive: true });

    const snapshotPath = path.join(targetDir, `${spec.id}.snapshot.json`);
    saveSnapshotToFile(snapshotPath, snapshot);

    // Copy the generated `.eprj3` project directory from JLCEDA Pro root into benchmarks/<id>/project/
    const found = findGeneratedProjectDir(
      created.projectsPaths || [],
      created.projectFriendlyName || spec.projectFriendlyName,
      created.projectSlug,
    );
    const dstProjDir = path.join(targetDir, 'project');
    let finalEprj3 = path.join(dstProjDir, `${spec.id}.eprj3`);
    if (found) {
      fs.rmSync(dstProjDir, { recursive: true, force: true });
      fs.cpSync(found.dir, dstProjDir, { recursive: true });
      finalEprj3 = path.join(dstProjDir, found.eprj3File);
    }

    return {
      eprj3Path: normalizeEdaPath(finalEprj3),
      snapshotPath: normalizeEdaPath(snapshotPath),
    };
  } finally {
    await drv.closeSession(session.sessionId).catch(() => {});
  }
}
