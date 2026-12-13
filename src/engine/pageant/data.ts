import type { FlagCode } from "./flags";
export { FLAG_BANK, type FlagCode } from "./flags";

export type ProcessionSettings = {
  readonly sequenceSize: number;
  readonly paradeFlagMs: readonly number[];
  readonly paradePauseMs: number;
  readonly searchGapMs: number;
  readonly gridSize: number;
  readonly gridColumns: number;
  readonly trueFlagCount: number;
  readonly lookalikeShare: number;
  readonly searchMs: number;
  readonly revealMs: number;
};

export const PAGEANT_PROCESSIONS: readonly ProcessionSettings[] = [
  {
    sequenceSize: 8, paradeFlagMs: [1200, 1000, 800], paradePauseMs: 500, searchGapMs: 3000,
    gridSize: 12, gridColumns: 4, trueFlagCount: 3, lookalikeShare: 1 / 3, searchMs: 40_000, revealMs: 10_000,
  },
  {
    sequenceSize: 10, paradeFlagMs: [1000, 800, 600], paradePauseMs: 500, searchGapMs: 3000,
    gridSize: 16, gridColumns: 4, trueFlagCount: 4, lookalikeShare: 1 / 2, searchMs: 50_000, revealMs: 10_000,
  },
  {
    sequenceSize: 12, paradeFlagMs: [900, 600], paradePauseMs: 500, searchGapMs: 3000,
    gridSize: 20, gridColumns: 4, trueFlagCount: 5, lookalikeShare: 2 / 3, searchMs: 60_000, revealMs: 10_000,
  },
];

export type LookalikeGroup = {
  readonly kind: "hue-only" | "shape";
  readonly flags: readonly FlagCode[];
};

export const LOOKALIKE_GROUPS: readonly LookalikeGroup[] = [
  { kind: "hue-only", flags: ["IE", "CI", "IT", "FR", "NG"] },
  { kind: "hue-only", flags: ["ML", "GN", "TD", "RO", "BE"] },
  { kind: "hue-only", flags: ["ID", "MC"] },
  { kind: "hue-only", flags: ["PL", "UA"] },
  { kind: "hue-only", flags: ["NL", "LU", "RU", "YE", "HU", "BG", "SL", "DE", "LT", "EE", "GA", "AM"] },
  { kind: "hue-only", flags: ["AT", "LV"] },
  { kind: "hue-only", flags: ["JP", "BD", "PW"] },
  { kind: "hue-only", flags: ["FI", "SE", "DK"] },
  { kind: "hue-only", flags: ["NO", "IS"] },
  { kind: "shape", flags: ["ID", "PL"] },
  { kind: "shape", flags: ["RU", "SK", "SI", "HR", "RS"] },
  { kind: "shape", flags: ["EG", "SY", "IQ", "YE"] },
  { kind: "shape", flags: ["NI", "SV", "HN"] },
  { kind: "shape", flags: ["PS", "JO", "SD", "KW", "AE"] },
  { kind: "shape", flags: ["BH", "QA"] },
  { kind: "shape", flags: ["AU", "NZ", "FJ", "TV"] },
  { kind: "shape", flags: ["US", "LR", "MY"] },
  { kind: "shape", flags: ["GR", "UY"] },
  { kind: "shape", flags: ["CN", "VN"] },
  { kind: "shape", flags: ["CU", "CZ"] },
  { kind: "shape", flags: ["EC", "VE"] },
  { kind: "shape", flags: ["CA", "PE"] },
  { kind: "shape", flags: ["IT", "MX"] },
  { kind: "shape", flags: ["ML", "SN", "CM"] },
  { kind: "shape", flags: ["GN", "SN", "GH"] },
  { kind: "shape", flags: ["DZ", "PK"] },
  { kind: "shape", flags: ["TN", "TR"] },
  { kind: "shape", flags: ["SG", "ID"] },
  { kind: "shape", flags: ["SG", "MC"] },
  { kind: "shape", flags: ["DK", "NO"] },
  { kind: "shape", flags: ["DK", "IS"] },
  { kind: "shape", flags: ["CH", "DK"] },
  { kind: "shape", flags: ["UY", "AR"] },
  { kind: "shape", flags: ["MT", "PL"] },
  { kind: "shape", flags: ["GB", "AU", "NZ"] },
  { kind: "shape", flags: ["GM", "BW"] },
  { kind: "shape", flags: ["IN", "NE"] },
  { kind: "shape", flags: ["RW", "GA"] },
  { kind: "shape", flags: ["GT", "SV", "NI"] },
  { kind: "shape", flags: ["MA", "VN"] },
  { kind: "shape", flags: ["BG", "IR", "TJ"] },
  { kind: "shape", flags: ["TH", "CR"] },
  { kind: "shape", flags: ["HT", "LI"] },
];
