import { MIL_TO_MM } from '../types.js';
import { calcDifferentialImpedance, calcMicrostrip, calcStripline } from './stackup.js';

export type JlcStackupId =
  | 'JLC04161H-7628'
  | 'JLC04161H-3313'
  | 'JLC06161H-3313'
  | 'JLC08161H-3313';

export interface JlcSignalLayerSpec {
  layerName: string;
  structure: 'microstrip' | 'stripline';
  referenceLayers: string;
  h1Mil: number;
  h2Mil?: number;
  copperMil: number;
  er: number;
}

export interface JlcStackupPreset {
  id: JlcStackupId;
  name: string;
  layers: number;
  thicknessMm: number;
  minTraceSpaceMil: number;
  minViaHolePadMm: string;
  note: string;
  signalLayers: JlcSignalLayerSpec[];
}

export const JLC_STACKUP_PRESETS: Record<JlcStackupId, JlcStackupPreset> = {
  'JLC04161H-7628': {
    id: 'JLC04161H-7628',
    name: '嘉立创 4 层 7628 经济阻抗叠层 (1.6mm)',
    layers: 4,
    thicknessMm: 1.6,
    minTraceSpaceMil: 3.5,
    minViaHolePadMm: '0.15 / 0.30 mm',
    note: '性价比最高，7628 介质较厚（0.21mm），适合 DDR3-1333/1600 非极端高密 BGA 板。',
    signalLayers: [
      {
        layerName: 'Top / Bottom (L1, L4)',
        structure: 'microstrip',
        referenceLayers: 'L2 GND / L3 PWR',
        h1Mil: 8.28,
        copperMil: 1.378,
        er: 4.6,
      },
    ],
  },
  'JLC04161H-3313': {
    id: 'JLC04161H-3313',
    name: '嘉立创 4 层 3313 薄介质阻抗叠层 (1.6mm)',
    layers: 4,
    thicknessMm: 1.6,
    minTraceSpaceMil: 3.5,
    minViaHolePadMm: '0.15 / 0.30 mm',
    note: '外层介质仅 0.10mm，50Ω 线宽约 5.5~6.0mil，大幅节省 BGA 扇出与绕线空间！',
    signalLayers: [
      {
        layerName: 'Top / Bottom (L1, L4)',
        structure: 'microstrip',
        referenceLayers: 'L2 GND / L3 PWR',
        h1Mil: 3.92,
        copperMil: 1.378,
        er: 4.05,
      },
    ],
  },
  'JLC06161H-3313': {
    id: 'JLC06161H-3313',
    name: '嘉立创 6 层 3313 高速 DDR4/LPDDR4X 首选叠层 (1.6mm)',
    layers: 6,
    thicknessMm: 1.6,
    minTraceSpaceMil: 3.5,
    minViaHolePadMm: '0.15 / 0.28 mm',
    note: '推荐 SIG-GND-SIG-SIG-GND-SIG 结构，L1/L6 微带线 + L3/L4 带状线双高速通道，DDR4/LPDDR4X 主力方案。',
    signalLayers: [
      {
        layerName: 'Top / Bottom (L1, L6)',
        structure: 'microstrip',
        referenceLayers: 'L2 GND / L5 GND',
        h1Mil: 3.92,
        copperMil: 1.378,
        er: 4.05,
      },
      {
        layerName: 'Inner Sig (L3, L4)',
        structure: 'stripline',
        referenceLayers: 'L2 GND + L5 GND',
        h1Mil: 3.92,
        h2Mil: 15.75,
        copperMil: 0.689,
        er: 4.05,
      },
    ],
  },
  'JLC08161H-3313': {
    id: 'JLC08161H-3313',
    name: '嘉立创 8 层 3313 高密 SoM 叠层 (1.6mm)',
    layers: 8,
    thicknessMm: 1.6,
    minTraceSpaceMil: 3.5,
    minViaHolePadMm: '0.15 / 0.28 mm',
    note: '适合 Zynq / RK3588 / i.MX8MP / DDR5 核心板，内层全屏蔽带状线串扰极低、参考平面无跨分割。',
    signalLayers: [
      {
        layerName: 'Top / Bottom (L1, L8)',
        structure: 'microstrip',
        referenceLayers: 'L2 GND / L7 GND',
        h1Mil: 3.92,
        copperMil: 1.378,
        er: 4.05,
      },
      {
        layerName: 'Inner Sig (L3, L6)',
        structure: 'stripline',
        referenceLayers: 'L2 GND + L4/L5 PWR/GND',
        h1Mil: 3.92,
        h2Mil: 7.87,
        copperMil: 0.689,
        er: 4.05,
      },
    ],
  },
};

export interface ImpedanceWidthRecommendation {
  layerName: string;
  structure: 'microstrip' | 'stripline';
  referenceLayers: string;
  singleEnded: {
    targetZ0Ohm: number;
    widthMil: number;
    widthMm: number;
    actualZ0Ohm: number;
    delayPsPerMil: number;
  };
  differential: {
    targetZdiffOhm: number;
    widthMil: number;
    widthMm: number;
    spacingMil: number;
    spacingMm: number;
    actualZdiffOhm: number;
    delayPsPerMil: number;
  };
}

export interface JlcImpedanceSolution {
  stackup: JlcStackupPreset;
  recommendations: ImpedanceWidthRecommendation[];
}

function evalLayerZ0(layer: JlcSignalLayerSpec, widthMil: number): { z0Ohm: number; delayPsPerMil: number } {
  if (layer.structure === 'microstrip') {
    return calcMicrostrip(widthMil, layer.h1Mil, layer.copperMil, layer.er);
  }
  return calcStripline(widthMil, layer.h1Mil, layer.h2Mil ?? layer.h1Mil * 2, layer.copperMil, layer.er);
}

function solveWidthForSingleEnded(layer: JlcSignalLayerSpec, targetZ0Ohm: number): {
  widthMil: number;
  actualZ0Ohm: number;
  delayPsPerMil: number;
} {
  let lo = 2.5;
  let hi = 32.0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const { z0Ohm } = evalLayerZ0(layer, mid);
    // Wider trace -> lower impedance
    if (z0Ohm > targetZ0Ohm) lo = mid;
    else hi = mid;
  }
  const widthMil = Number(((lo + hi) / 2).toFixed(2));
  const finalEval = evalLayerZ0(layer, widthMil);
  return {
    widthMil,
    actualZ0Ohm: finalEval.z0Ohm,
    delayPsPerMil: finalEval.delayPsPerMil,
  };
}

function solveWidthForDifferential(
  layer: JlcSignalLayerSpec,
  targetZdiffOhm: number,
  spacingMil: number,
): {
  widthMil: number;
  spacingMil: number;
  actualZdiffOhm: number;
  delayPsPerMil: number;
} {
  const bTotal =
    layer.structure === 'stripline' ? layer.h1Mil + (layer.h2Mil ?? layer.h1Mil * 2) + layer.copperMil : undefined;
  let lo = 2.5;
  let hi = 24.0;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const { z0Ohm } = evalLayerZ0(layer, mid);
    const zDiff = calcDifferentialImpedance(z0Ohm, spacingMil, layer.structure, layer.h1Mil, bTotal);
    if (zDiff > targetZdiffOhm) lo = mid;
    else hi = mid;
  }
  const widthMil = Number(((lo + hi) / 2).toFixed(2));
  const finalEval = evalLayerZ0(layer, widthMil);
  const actualZdiffOhm = calcDifferentialImpedance(
    finalEval.z0Ohm,
    spacingMil,
    layer.structure,
    layer.h1Mil,
    bTotal,
  );
  return {
    widthMil,
    spacingMil: Number(spacingMil.toFixed(2)),
    actualZdiffOhm,
    delayPsPerMil: finalEval.delayPsPerMil,
  };
}

export function listJlcStackups(): JlcStackupPreset[] {
  return Object.values(JLC_STACKUP_PRESETS);
}

export function solveJlcImpedanceWidth(
  stackupId: JlcStackupId,
  targetZ0Ohm = 50,
  targetZdiffOhm = 100,
  preferredDiffSpacingMil = 5.0,
): JlcImpedanceSolution {
  const stackup = JLC_STACKUP_PRESETS[stackupId];
  if (!stackup) {
    throw new Error(`Unknown JLCPCB stackup ID: ${stackupId}`);
  }
  const spacing = Math.max(stackup.minTraceSpaceMil, preferredDiffSpacingMil);

  const recommendations: ImpedanceWidthRecommendation[] = stackup.signalLayers.map((layer) => {
    const se = solveWidthForSingleEnded(layer, targetZ0Ohm);
    const diff = solveWidthForDifferential(layer, targetZdiffOhm, spacing);
    return {
      layerName: layer.layerName,
      structure: layer.structure,
      referenceLayers: layer.referenceLayers,
      singleEnded: {
        targetZ0Ohm,
        widthMil: se.widthMil,
        widthMm: Number((se.widthMil * MIL_TO_MM).toFixed(3)),
        actualZ0Ohm: se.actualZ0Ohm,
        delayPsPerMil: se.delayPsPerMil,
      },
      differential: {
        targetZdiffOhm,
        widthMil: diff.widthMil,
        widthMm: Number((diff.widthMil * MIL_TO_MM).toFixed(3)),
        spacingMil: diff.spacingMil,
        spacingMm: Number((diff.spacingMil * MIL_TO_MM).toFixed(3)),
        actualZdiffOhm: diff.actualZdiffOhm,
        delayPsPerMil: diff.delayPsPerMil,
      },
    };
  });

  return { stackup, recommendations };
}
