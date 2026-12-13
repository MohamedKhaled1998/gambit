export type ColorVisionDeficiency = "protan" | "deutan" | "tritan";
export type CvdModel = "vienot" | "machado";

export type RgbTuple = readonly [number, number, number];
export type LabTuple = readonly [number, number, number];
export type Matrix3x3 = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
];

const RGB_TO_XYZ: Matrix3x3 = [
  0.4124564, 0.3575761, 0.1804375,
  0.2126729, 0.7151522, 0.0721750,
  0.0193339, 0.1191920, 0.9503041,
];

const XYZ_TO_RGB: Matrix3x3 = [
  3.2404542, -1.5371385, -0.4985314,
  -0.9692660, 1.8760108, 0.0415560,
  0.0556434, -0.2040259, 1.0572252,
];

// Hunt-Pointer-Estevez D65 XYZ -> LMS and inverse (Viénot, Brettel & Mollon 1999).
const XYZ_TO_LMS: Matrix3x3 = [
  0.4002, 0.7076, -0.0808,
  -0.2263, 1.1653, 0.0457,
  0.0, 0.0, 0.9182,
];

const LMS_TO_XYZ: Matrix3x3 = [
  1.8600666, -1.1294801, 0.2198974,
  0.3612229, 0.6388043, -0.0000071,
  0.0, 0.0, 1.0890873,
];

// Viénot / Brettel 3x3 dichromat projection matrices in LMS space preserving neutral D65 white.
const LMS_CVD: Record<ColorVisionDeficiency, Matrix3x3> = {
  protan: [0, 1.05118294, -0.05116099, 0, 1, 0, 0, 0, 1],
  deutan: [1, 0, 0, 0.9513092, 0, 0.04866992, 0, 0, 1],
  tritan: [1, 0, 0, 0, 1, 0, -0.86744736, 1.86727089, 0],
};

// Machado, Oliveira & Fernandes (2009) severity 1.0 linear sRGB 3x3 simulation matrices.
const MACHADO_CVD: Record<ColorVisionDeficiency, Matrix3x3> = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900],
};

// D65 reference white in CIE XYZ.
const D65_WHITE: RgbTuple = [0.95047, 1.0, 1.08883];

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

function mulMat3(m: Matrix3x3, v: RgbTuple): RgbTuple {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/** Parses a `#rrggbb` or `#rgb` hex colour into normalized `[0..1]` sRGB channels. */
export function parseHexColor(hex: string): RgbTuple {
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0]! + clean[0]!, 16) / 255,
      parseInt(clean[1]! + clean[1]!, 16) / 255,
      parseInt(clean[2]! + clean[2]!, 16) / 255,
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16) / 255,
      parseInt(clean.slice(2, 4), 16) / 255,
      parseInt(clean.slice(4, 6), 16) / 255,
    ];
  }
  throw new Error(`Invalid sRGB hex colour: "${hex}"`);
}

/** Formats `[0..1]` sRGB channels as `#rrggbb`. */
export function formatHexColor(rgb: RgbTuple): string {
  const byte = (c: number) => Math.round(clamp01(c) * 255).toString(16).padStart(2, "0");
  return `#${byte(rgb[0])}${byte(rgb[1])}${byte(rgb[2])}`;
}

/** Converts an sRGB channel `[0..1]` to linear sRGB. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Converts a linear sRGB channel `[0..1]` to gamma-encoded sRGB. */
export function linearToSrgb(c: number): number {
  const clamped = clamp01(c);
  return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function hexToLinear(hex: string): RgbTuple {
  const [r, g, b] = parseHexColor(hex);
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
}

/** Simulates protanopia, deuteranopia, or tritanopia on a hex colour, returning a clamped `#rrggbb` hex. */
export function simulateCvd(hex: string, deficiency: ColorVisionDeficiency, model: CvdModel = "vienot"): string {
  const lin = hexToLinear(hex);
  let simLin: RgbTuple;
  if (model === "machado") {
    simLin = mulMat3(MACHADO_CVD[deficiency], lin);
  } else {
    const xyz = mulMat3(RGB_TO_XYZ, lin);
    const lms = mulMat3(XYZ_TO_LMS, xyz);
    const simLms = mulMat3(LMS_CVD[deficiency], lms);
    const simXyz = mulMat3(LMS_TO_XYZ, simLms);
    simLin = mulMat3(XYZ_TO_RGB, simXyz);
  }
  return formatHexColor([linearToSrgb(simLin[0]), linearToSrgb(simLin[1]), linearToSrgb(simLin[2])]);
}

/** Converts an sRGB hex colour to CIELAB `[L*, a*, b*]` (D65/2°). */
export function rgbToLab(hex: string): LabTuple {
  const lin = hexToLinear(hex);
  const xyz = mulMat3(RGB_TO_XYZ, lin);
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27) * t / 116 + 16 / 116);
  const fx = f(xyz[0] / D65_WHITE[0]);
  const fy = f(xyz[1] / D65_WHITE[1]);
  const fz = f(xyz[2] / D65_WHITE[2]);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Computes CIE76 ΔE*ab between two sRGB hex colours (or CIELAB tuples). */
export function deltaE76(a: string | LabTuple, b: string | LabTuple): number {
  const [L1, a1, b1] = typeof a === "string" ? rgbToLab(a) : a;
  const [L2, a2, b2] = typeof b === "string" ? rgbToLab(b) : b;
  return Math.hypot(L1 - L2, a1 - a2, b1 - b2);
}

/** Computes CIEDE2000 ΔE₀₀ (Sharma et al. 2005) between two sRGB hex colours (or CIELAB tuples). */
export function deltaE2000(a: string | LabTuple, b: string | LabTuple): number {
  const [L1, a1, b1] = typeof a === "string" ? rgbToLab(a) : a;
  const [L2, a2, b2] = typeof b === "string" ? rgbToLab(b) : b;

  const deg2rad = Math.PI / 180;
  const rad2deg = 180 / Math.PI;
  const pow25_7 = 6103515625; // 25^7

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + pow25_7)));

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);

  const hue = (ap: number, bp: number): number =>
    ap === 0 && bp === 0 ? 0 : ((Math.atan2(bp, ap) * rad2deg) + 360) % 360;
  const h1p = hue(a1p, b1);
  const h2p = hue(a2p, b2);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    if (Math.abs(h2p - h1p) <= 180) dhp = h2p - h1p;
    else if (h2p - h1p > 180) dhp = h2p - h1p - 360;
    else dhp = h2p - h1p + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp * deg2rad) / 2);

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
    else hbarp = (h1p + h2p - 360) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos((hbarp - 30) * deg2rad) +
    0.24 * Math.cos(2 * hbarp * deg2rad) +
    0.32 * Math.cos((3 * hbarp + 6) * deg2rad) -
    0.20 * Math.cos((4 * hbarp - 63) * deg2rad);

  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + pow25_7));
  const LbarpDiffSq = Math.pow(Lbarp - 50, 2);
  const SL = 1 + (0.015 * LbarpDiffSq) / Math.sqrt(20 + LbarpDiffSq);
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(2 * dTheta * deg2rad) * RC;

  return Math.sqrt(
    Math.pow(dLp / SL, 2) +
      Math.pow(dCp / SC, 2) +
      Math.pow(dHp / SH, 2) +
      RT * (dCp / SC) * (dHp / SH),
  );
}

/** Computes WCAG 2.x relative luminance `[0..1]` for an sRGB hex colour. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToLinear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Computes WCAG 2.x contrast ratio `[1..21]` between two sRGB hex colours. */
export function contrastRatio(hexA: string, hexB: string): number {
  const lA = relativeLuminance(hexA);
  const lB = relativeLuminance(hexB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}
