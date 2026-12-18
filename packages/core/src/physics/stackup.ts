import {
  C0_MIL_PER_PS,
  MIL_TO_MM,
  type LayerPhysicsModel,
  type PcbStackup,
  type StackupLayer,
} from '../types.js';

const DEFAULT_FR4_ER = 4.2;
const DEFAULT_OUTER_COPPER_MIL = 1.378; // 1 oz
const DEFAULT_INNER_COPPER_MIL = 0.689; // 0.5 oz
const DEFAULT_PREPREG_MIL = 4.5; // ~0.114 mm (JLC 7628/2116 4-layer/6-layer)

/**
 * Hammerstad-Jensen closed-form microstrip effective permittivity and Z0.
 * Accurate to <1% across 0.1 <= W/H <= 10.
 */
export function calcMicrostrip(
  widthMil: number,
  heightMil: number,
  copperThicknessMil: number,
  er: number,
): { z0Ohm: number; erEffective: number; delayPsPerMil: number } {
  const w = Math.max(widthMil, 1);
  const h = Math.max(heightMil, 1);
  const t = Math.max(copperThicknessMil, 0.2);

  // Effective width correction for finite conductor thickness (Wadell)
  const wEff =
    w + (t / Math.PI) * (1 + Math.log((2 * h) / t));
  const u = wEff / h;

  // Hammerstad-Jensen effective dielectric constant
  const a =
    1 +
    (1 / 49) * Math.log((u ** 4 + (u / 52) ** 2) / (u ** 4 + 0.432)) +
    (1 / 18.7) * Math.log(1 + (u / 18.1) ** 3);
  const b = 0.564 * ((er - 0.9) / (er + 3)) ** 0.053;
  const erEff = (er + 1) / 2 + ((er - 1) / 2) * (1 + 10 / u) ** (-a * b);

  // Characteristic impedance Z0
  const fu = 6 + (2 * Math.PI - 6) * Math.exp(-((30.666 / u) ** 0.7528));
  const z0FreeSpace = (60) * Math.log(fu / u + Math.sqrt(1 + (2 / u) ** 2));
  const z0Ohm = z0FreeSpace / Math.sqrt(erEff);

  // Solder mask slight increase on outer microstrip (+0.12 typical Er_eff bump)
  const erEffWithMask = erEff + 0.12;
  const delayPsPerMil = Math.sqrt(erEffWithMask) / C0_MIL_PER_PS;

  return {
    z0Ohm: Number(z0Ohm.toFixed(2)),
    erEffective: Number(erEffWithMask.toFixed(3)),
    delayPsPerMil: Number(delayPsPerMil.toFixed(5)),
  };
}

/**
 * Symmetric / Asymmetric Stripline impedance and propagation delay (Cohn / IPC-2141).
 */
export function calcStripline(
  widthMil: number,
  h1Mil: number,
  h2Mil: number,
  copperThicknessMil: number,
  er: number,
): { z0Ohm: number; erEffective: number; delayPsPerMil: number } {
  const w = Math.max(widthMil, 1);
  const h1 = Math.max(h1Mil, 1);
  const h2 = Math.max(h2Mil, 1);
  const t = Math.max(copperThicknessMil, 0.2);

  // Total plane-to-plane dielectric spacing b = h1 + h2 + t
  const b = h1 + h2 + t;
  // Asymmetric offset factor
  const hMin = Math.min(h1, h2);
  const hMax = Math.max(h1, h2);
  const asymmetry = Math.min(0.45, Math.abs(hMax - hMin) / (2 * b));
  const bEff = b * (1 - 0.55 * asymmetry);

  const denom = 0.67 * Math.PI * (0.8 * w + t);
  const ratio = Math.max(1.15, (4 * bEff) / denom);
  const z0Ohm = (60 / Math.sqrt(er)) * Math.log(ratio);

  const delayPsPerMil = Math.sqrt(er) / C0_MIL_PER_PS;
  return {
    z0Ohm: Number(z0Ohm.toFixed(2)),
    erEffective: Number(er.toFixed(3)),
    delayPsPerMil: Number(delayPsPerMil.toFixed(5)),
  };
}

/**
 * Edge-coupled differential impedance from single-ended Z0 and spacing S.
 */
export function calcDifferentialImpedance(
  z0Ohm: number,
  spacingMil: number,
  structure: 'microstrip' | 'stripline',
  dielectricHeightMil: number,
  totalPlaneSpacingMil?: number,
): number {
  const s = Math.max(spacingMil, 1);
  if (structure === 'microstrip') {
    const h = Math.max(dielectricHeightMil, 1);
    const zDiff = 2 * z0Ohm * (1 - 0.48 * Math.exp(-0.96 * (s / h)));
    return Number(zDiff.toFixed(2));
  }
  const b = Math.max(totalPlaneSpacingMil ?? dielectricHeightMil * 2.2, 2);
  const zDiff = 2 * z0Ohm * (1 - 0.347 * Math.exp(-2.9 * (s / b)));
  return Number(zDiff.toFixed(2));
}

/**
 * Compute Z-axis via propagation delay (ps) and quarter-wave stub resonance frequency (GHz).
 */
export function calcViaDelayAndStub(
  stackup: PcbStackup,
  activeLayers: number[],
): { delayPs: number; stubLengthMil: number; stubResonanceGhz: number } {
  const sorted = [...stackup.layers].sort((a, b) => a.zIndex - b.zIndex);
  const layerZCenter = new Map<number, number>();
  let zCursor = 0;
  let erWeightedSum = 0;
  let dielectricSum = 0;

  for (const layer of sorted) {
    const mid = zCursor + layer.thicknessMil / 2;
    if (layer.kind === 'copper') {
      layerZCenter.set(layer.layerId, mid);
    } else if (layer.kind === 'dielectric') {
      erWeightedSum += (layer.permittivity || DEFAULT_FR4_ER) * layer.thicknessMil;
      dielectricSum += layer.thicknessMil;
    }
    zCursor += layer.thicknessMil;
  }

  const totalThickness = stackup.totalThicknessMil > 0 ? stackup.totalThicknessMil : Math.max(zCursor, 62.99);
  const avgEr = dielectricSum > 0 ? erWeightedSum / dielectricSum : DEFAULT_FR4_ER;

  const zs = activeLayers
    .map((id) => layerZCenter.get(id))
    .filter((z): z is number => z !== undefined);

  if (zs.length < 2) {
    // Single-layer pad/via transition (e.g. fanout via from TOP to INNER or BOTTOM)
    const zStart = zs[0] ?? 0;
    const approxSpan = totalThickness * 0.45;
    const stub = Math.max(0, totalThickness - (zStart + approxSpan));
    const barrelDelayPs = (approxSpan * Math.sqrt(avgEr)) / C0_MIL_PER_PS + 3.5;
    const resonanceGhz = stub > 1 ? (C0_MIL_PER_PS * 1000) / (4 * stub * Math.sqrt(avgEr)) : 99.9;
    return {
      delayPs: Number(barrelDelayPs.toFixed(2)),
      stubLengthMil: Number(stub.toFixed(2)),
      stubResonanceGhz: Number(Math.min(99.9, resonanceGhz).toFixed(2)),
    };
  }

  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const signalSpanMil = Math.max(1, maxZ - minZ);
  // For through-hole vias, both top overhang (minZ) and bottom overhang (totalThickness - maxZ) act as stubs
  const stubLengthMil = Math.max(minZ, Math.max(0, totalThickness - maxZ));

  // Barrel delay + lumped pad/antipad capacitive delay (~3.0 ps typical)
  const barrelDelayPs = (signalSpanMil * Math.sqrt(avgEr)) / C0_MIL_PER_PS + 3.0;
  // c0 in mil/ns = C0_MIL_PER_PS * 1000 => GHz = mil/ns / (4 * stubMil * sqrt(Er))
  const stubResonanceGhz =
    stubLengthMil > 2
      ? (C0_MIL_PER_PS * 1000) / (4 * stubLengthMil * Math.sqrt(avgEr))
      : 99.9;

  return {
    delayPs: Number(barrelDelayPs.toFixed(2)),
    stubLengthMil: Number(stubLengthMil.toFixed(2)),
    stubResonanceGhz: Number(Math.min(99.9, stubResonanceGhz).toFixed(2)),
  };
}

/**
 * Build per-copper-layer electromagnetic propagation models directly from the PCB stackup.
 * Handles 2-layer, 4-layer, 6-layer, 8+ layer boards gracefully, with sensible JLC defaults
 * if a stackup omits dielectric layers.
 */
export function buildLayerPhysicsModels(
  stackup: PcbStackup,
  nominalWidthByLayer?: Map<number, number>,
  observedCopperLayers?: number[],
): Map<number, LayerPhysicsModel> {
  const sorted = [...stackup.layers].sort((a, b) => a.zIndex - b.zIndex);
  const copperLayers = sorted.filter((l) => l.kind === 'copper');

  const models = new Map<number, LayerPhysicsModel>();
  const hasObservedInner = (observedCopperLayers ?? []).some((id) => id >= 15 && id <= 44);
  const observedInnerCount = (observedCopperLayers ?? []).filter((id) => id >= 15 && id <= 44).length;

  // Detect unconfigured placeholder or zero-thickness dielectric stackups returned by
  // freshly switched 4L/6L/8L JLCEDA Pro boards or KiCad-imported projects.
  const dielectricLayers = sorted.filter((l) => l.kind === 'dielectric');
  const hasPlaceholderDielectric =
    copperLayers.length >= 4 &&
    (dielectricLayers.length === 0 ||
      dielectricLayers.every((d) => d.thicknessMil <= 0) ||
      dielectricLayers.some((d) => d.thicknessMil > 0 && d.thicknessMil < 1.5));

  if (
    copperLayers.length === 0 ||
    (copperLayers.length <= 2 && hasObservedInner) ||
    hasPlaceholderDielectric
  ) {
    const is8Layer =
      copperLayers.length >= 8 ||
      observedInnerCount >= 5 ||
      (observedCopperLayers ?? []).some((id) => id >= 19);
    const is6Layer =
      !is8Layer &&
      (copperLayers.length >= 6 ||
        observedInnerCount >= 3 ||
        (observedCopperLayers ?? []).some((id) => id >= 17));
    const wTop = nominalWidthByLayer?.get(1) ?? (is8Layer ? 5.5 : is6Layer ? 8.5 : 7.0);
    const wBot = nominalWidthByLayer?.get(2) ?? (is8Layer ? 5.5 : is6Layer ? 8.5 : 7.0);
    const fallback: LayerPhysicsModel[] = is8Layer
      ? [
          buildSingleModel(1, 'TopLayer (JLC 8L-3313)', 'microstrip', [15], 3.3, undefined, 1.378, 4.1, wTop),
          buildSingleModel(15, 'InnerLayer1_GND', 'stripline', [1, 16], 3.3, 6.5, 0.689, 4.1, nominalWidthByLayer?.get(15) ?? 4.7),
          buildSingleModel(16, 'InnerLayer2_SIG/PWR', 'stripline', [15, 17], 4.5, 9.5, 0.689, 4.1, nominalWidthByLayer?.get(16) ?? 4.7),
          buildSingleModel(17, 'InnerLayer3_SIG', 'stripline', [15, 18], 4.5, 10.5, 0.689, 4.1, nominalWidthByLayer?.get(17) ?? 4.7),
          buildSingleModel(18, 'InnerLayer4_GND', 'stripline', [17, 19], 4.5, 10.5, 0.689, 4.1, nominalWidthByLayer?.get(18) ?? 4.7),
          buildSingleModel(19, 'InnerLayer5_SIG', 'stripline', [18, 20], 4.5, 10.5, 0.689, 4.1, nominalWidthByLayer?.get(19) ?? 4.7),
          buildSingleModel(20, 'InnerLayer6_GND', 'stripline', [19, 2], 6.5, 3.3, 0.689, 4.1, nominalWidthByLayer?.get(20) ?? 4.7),
          buildSingleModel(2, 'BottomLayer (JLC 8L-3313)', 'microstrip', [20], 3.3, undefined, 1.378, 4.1, wBot),
        ]
      : is6Layer
        ? [
            buildSingleModel(1, 'TopLayer (JLC 6L-3313)', 'microstrip', [15], 3.8, undefined, 1.378, 4.1, wTop),
            buildSingleModel(15, 'InnerLayer1_GND', 'stripline', [1, 16], 3.8, 5.2, 0.689, 4.1, nominalWidthByLayer?.get(15) ?? 5.5),
            buildSingleModel(16, 'InnerLayer2_SIG', 'stripline', [15, 17], 4.5, 4.5, 0.689, 4.1, nominalWidthByLayer?.get(16) ?? 6.0),
            buildSingleModel(17, 'InnerLayer3_GND', 'stripline', [16, 18], 4.5, 5.2, 0.689, 4.1, nominalWidthByLayer?.get(17) ?? 5.5),
            buildSingleModel(18, 'InnerLayer4_PWR', 'stripline', [17, 2], 5.2, 3.8, 0.689, 4.1, nominalWidthByLayer?.get(18) ?? 5.5),
            buildSingleModel(2, 'BottomLayer (JLC 6L-3313)', 'microstrip', [18], 3.8, undefined, 1.378, 4.1, wBot),
          ]
        : [
            buildSingleModel(1, 'TopLayer (JLC 4L-3313)', 'microstrip', [15], 3.9, undefined, 1.378, 4.2, wTop),
            buildSingleModel(15, 'InnerLayer1_GND', 'stripline', [16], 3.9, 47.0, 0.689, 4.2, nominalWidthByLayer?.get(15) ?? 5.5),
            buildSingleModel(16, 'InnerLayer2_PWR', 'stripline', [15], 47.0, 3.9, 0.689, 4.2, nominalWidthByLayer?.get(16) ?? 5.5),
            buildSingleModel(2, 'BottomLayer (JLC 4L-3313)', 'microstrip', [16], 3.9, undefined, 1.378, 4.2, wBot),
          ];
    for (const m of fallback) models.set(m.layerId, m);
    return models;
  }

  // Helper to measure dielectric thickness and weighted Er between two copper layer indices in `sorted`
  const dielectricBetween = (idxA: number, idxB: number): { hMil: number; er: number } => {
    const lo = Math.min(idxA, idxB);
    const hi = Math.max(idxA, idxB);
    let h = 0;
    let erSum = 0;
    for (let i = lo + 1; i < hi; i++) {
      const layer = sorted[i];
      if (layer.kind === 'dielectric') {
        const thick = layer.thicknessMil > 0 ? layer.thicknessMil : DEFAULT_PREPREG_MIL;
        const er = layer.permittivity > 1 ? layer.permittivity : DEFAULT_FR4_ER;
        h += thick;
        erSum += thick * er;
      }
    }
    if (h <= 0) {
      return { hMil: DEFAULT_PREPREG_MIL, er: DEFAULT_FR4_ER };
    }
    return { hMil: h, er: erSum / h };
  };

  const copperIndices = copperLayers.map((c) => sorted.indexOf(c));

  for (let ci = 0; ci < copperLayers.length; ci++) {
    const layer: StackupLayer = copperLayers[ci];
    const sIdx = copperIndices[ci];
    const isOuter = ci === 0 || ci === copperLayers.length - 1;
    const nominalWidth = nominalWidthByLayer?.get(layer.layerId) ?? (isOuter ? 6 : 5);
    const copperThick =
      layer.thicknessMil > 0
        ? layer.thicknessMil
        : isOuter
          ? DEFAULT_OUTER_COPPER_MIL
          : DEFAULT_INNER_COPPER_MIL;

    if (isOuter) {
      const refCi = ci === 0 ? Math.min(1, copperLayers.length - 1) : Math.max(0, ci - 1);
      const refLayer = copperLayers[refCi];
      const d =
        refCi !== ci
          ? dielectricBetween(sIdx, copperIndices[refCi])
          : { hMil: DEFAULT_PREPREG_MIL, er: DEFAULT_FR4_ER };

      models.set(
        layer.layerId,
        buildSingleModel(
          layer.layerId,
          layer.layerName,
          'microstrip',
          refCi !== ci ? [refLayer.layerId] : [],
          d.hMil,
          undefined,
          copperThick,
          d.er,
          nominalWidth,
        ),
      );
    } else {
      const upperRef = copperLayers[ci - 1];
      const lowerRef = copperLayers[ci + 1];
      const dUp = dielectricBetween(copperIndices[ci - 1], sIdx);
      const dLo = dielectricBetween(sIdx, copperIndices[ci + 1]);
      const avgEr =
        (dUp.er * dUp.hMil + dLo.er * dLo.hMil) / Math.max(dUp.hMil + dLo.hMil, 1);

      models.set(
        layer.layerId,
        buildSingleModel(
          layer.layerId,
          layer.layerName,
          'stripline',
          [upperRef.layerId, lowerRef.layerId],
          dLo.hMil,
          dUp.hMil,
          copperThick,
          avgEr,
          nominalWidth,
        ),
      );
    }
  }

  return models;
}

function buildSingleModel(
  layerId: number,
  layerName: string,
  structure: 'microstrip' | 'stripline',
  referenceLayerIds: number[],
  h1Mil: number,
  h2Mil: number | undefined,
  copperThicknessMil: number,
  erBulk: number,
  nominalWidthMil: number,
): LayerPhysicsModel {
  const res =
    structure === 'microstrip'
      ? calcMicrostrip(nominalWidthMil, h1Mil, copperThicknessMil, erBulk)
      : calcStripline(nominalWidthMil, h1Mil, h2Mil ?? h1Mil, copperThicknessMil, erBulk);

  return {
    layerId,
    layerName,
    structure,
    referenceLayerIds,
    dielectricHeightMil: Number(h1Mil.toFixed(3)),
    dielectricHeightUpperMil: h2Mil !== undefined ? Number(h2Mil.toFixed(3)) : undefined,
    copperThicknessMil: Number(copperThicknessMil.toFixed(3)),
    erBulk: Number(erBulk.toFixed(3)),
    erEffective: res.erEffective,
    propagationDelayPsPerMil: res.delayPsPerMil,
    velocityMilPerPs: Number((1 / res.delayPsPerMil).toFixed(4)),
    nominalWidthMil: Number(nominalWidthMil.toFixed(2)),
    nominalZ0Ohm: res.z0Ohm,
  };
}

/**
 * Compute Z0 for a specific trace width on a given layer model.
 */
export function calcTraceImpedanceOnLayer(
  model: LayerPhysicsModel,
  widthMil: number,
): number {
  if (model.structure === 'microstrip') {
    return calcMicrostrip(
      widthMil,
      model.dielectricHeightMil,
      model.copperThicknessMil,
      model.erBulk,
    ).z0Ohm;
  }
  return calcStripline(
    widthMil,
    model.dielectricHeightMil,
    model.dielectricHeightUpperMil ?? model.dielectricHeightMil,
    model.copperThicknessMil,
    model.erBulk,
  ).z0Ohm;
}

/**
 * Inverse-solve the exact trace width (mil & mm) on a specific extracted PCB layer model
 * needed to achieve `targetZ0Ohm`. Used for actionable ECO impedance recommendations.
 */
export function solveTargetWidthForLayer(
  model: LayerPhysicsModel,
  targetZ0Ohm: number,
): { widthMil: number; widthMm: number; actualZ0Ohm: number } {
  let lo = 2.5;
  let hi = 32.0;
  for (let i = 0; i < 36; i++) {
    const mid = (lo + hi) / 2;
    const z0 = calcTraceImpedanceOnLayer(model, mid);
    if (z0 > targetZ0Ohm) lo = mid;
    else hi = mid;
  }
  const widthMil = Number(((lo + hi) / 2).toFixed(2));
  const actualZ0Ohm = calcTraceImpedanceOnLayer(model, widthMil);
  return {
    widthMil,
    widthMm: Number((widthMil * MIL_TO_MM).toFixed(3)),
    actualZ0Ohm,
  };
}

/**
 * Compute delay (ps) for a trace segment of lengthMil and widthMil on a given layer model.
 */
export function calcSegmentDelayPs(
  model: LayerPhysicsModel | undefined,
  lengthMil: number,
  widthMil?: number,
): number {
  if (!model) {
    // Conservative FR4 fallback (~0.165 ps/mil = 6.5 ps/mm)
    return lengthMil * 0.165;
  }
  if (model.structure === 'microstrip' && widthMil && Math.abs(widthMil - model.nominalWidthMil) > 0.5) {
    const res = calcMicrostrip(
      widthMil,
      model.dielectricHeightMil,
      model.copperThicknessMil,
      model.erBulk,
    );
    return lengthMil * res.delayPsPerMil;
  }
  return lengthMil * model.propagationDelayPsPerMil;
}
