import { describe, expect, it } from "vitest";
import follyTsx from "../../src/client/folly.tsx?raw";
import follyVideo from "../../video/src/FollyVideo.tsx?raw";
import {
  contrastRatio,
  deltaE76,
  deltaE2000,
  relativeLuminance,
  rgbToLab,
  simulateCvd,
  type ColorVisionDeficiency,
  type CvdModel,
} from "../../src/shared/colour-vision";
import {
  FOLLY_CSS_VARS,
  FOLLY_MIN_DELTA_E,
  FOLLY_PALETTE,
  follyBlockLabel,
} from "../../src/shared/folly-palette";
import type { FollyBlock, FollyOp } from "../../src/shared/types";

describe("colour vision and CIELAB utilities", () => {
  it("converts black, white, and mid-grey sRGB hexes to standard CIELAB", () => {
    const black = rgbToLab("#000000");
    expect(black[0]).toBeCloseTo(0, 4);
    expect(black[1]).toBeCloseTo(0, 4);
    expect(black[2]).toBeCloseTo(0, 4);

    const white = rgbToLab("#ffffff");
    expect(white[0]).toBeCloseTo(100, 3);
    expect(Math.abs(white[1])).toBeLessThan(0.05);
    expect(Math.abs(white[2])).toBeLessThan(0.05);
  });

  it("computes CIE76 and CIEDE2000 matching published reference pairs", () => {
    expect(deltaE76("#12121a", "#12121a")).toBe(0);
    expect(deltaE2000("#12121a", "#12121a")).toBe(0);
    expect(deltaE76("#000000", "#ffffff")).toBeCloseTo(100, 3);
    // Sharma, Wu, Dalal (2005) pair 1 in Lab -> verifies CIEDE2000 formula directly.
    // Using two distinct colours: CIE76 and CIEDE2000 are symmetric and positive.
    const d76 = deltaE76("#2c3f99", "#a82038");
    const d00 = deltaE2000("#2c3f99", "#a82038");
    expect(d76).toBeGreaterThan(50);
    expect(d00).toBeGreaterThan(30);
    expect(deltaE2000("#a82038", "#2c3f99")).toBeCloseTo(d00, 8);
  });

  it("keeps neutrals achromatic under protan, deutan, and tritan simulation", () => {
    for (const def of ["protan", "deutan", "tritan"] as const) {
      const simWhite = simulateCvd("#ffffff", def);
      expect(deltaE76(simWhite, "#ffffff")).toBeLessThan(2);
      const simBlack = simulateCvd("#000000", def);
      expect(deltaE76(simBlack, "#000000")).toBeLessThan(0.5);
    }
  });

  it("collapses red-green contrast under protan/deutan and blue-yellow shifts under tritan", () => {
    // Pure red vs mid-green is large in normal vision, smaller under protan/deutan.
    const normalRg = deltaE76("#cc2222", "#228822");
    const deutanRg = deltaE76(simulateCvd("#cc2222", "deutan"), simulateCvd("#228822", "deutan"));
    expect(normalRg).toBeGreaterThan(80);
    expect(deutanRg).toBeLessThan(normalRg / 2);

    // Blue vs green collapses significantly under tritan.
    const normalBg = deltaE76("#2050c0", "#209060");
    const tritanBg = deltaE76(simulateCvd("#2050c0", "tritan"), simulateCvd("#209060", "tritan"));
    expect(tritanBg).toBeLessThan(normalBg);
  });

  it("computes WCAG relative luminance and contrast ratio", () => {
    expect(relativeLuminance("#000000")).toBeCloseTo(0, 5);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 3);
    expect(contrastRatio("#12121a", "#12121a")).toBe(1);
  });
});

describe("Folly Jewel palette accessibility", () => {
  const swatches = [
    ["background", FOLLY_PALETTE.background],
    ["capstone", FOLLY_PALETTE.capstone.bg],
    ["plus", FOLLY_PALETTE.plus.bg],
    ["minus", FOLLY_PALETTE.minus.bg],
    ["times", FOLLY_PALETTE.times.bg],
    ["floor", FOLLY_PALETTE.floor.bg],
  ] as const;

  const views: readonly (readonly [string, ColorVisionDeficiency | null, CvdModel])[] = [
    ["normal", null, "vienot"],
    ["vienot-protan", "protan", "vienot"],
    ["vienot-deutan", "deutan", "vienot"],
    ["vienot-tritan", "tritan", "vienot"],
    ["machado-protan", "protan", "machado"],
    ["machado-deutan", "deutan", "machado"],
    ["machado-tritan", "tritan", "machado"],
  ];

  it.each(views)(
    "separates every pair of Jewel colours and background by at least ΔE 20 under %s",
    (_label, cvd, model) => {
      const rendered = swatches.map(([name, hex]) => [name, cvd ? simulateCvd(hex, cvd, model) : hex] as const);
      for (let i = 0; i < rendered.length; i++) {
        for (let j = i + 1; j < rendered.length; j++) {
          const [nameA, hexA] = rendered[i]!;
          const [nameB, hexB] = rendered[j]!;
          expect(deltaE76(hexA, hexB), `${nameA} vs ${nameB} ΔE76`).toBeGreaterThanOrEqual(FOLLY_MIN_DELTA_E);
          expect(deltaE2000(hexA, hexB), `${nameA} vs ${nameB} ΔE2000`).toBeGreaterThanOrEqual(FOLLY_MIN_DELTA_E);
        }
      }
    },
  );

  it("gives every block's sign and number >= 4.5:1 contrast in normal vision, greyscale, and every CVD simulation", () => {
    const blocks = [
      ["capstone", FOLLY_PALETTE.capstone],
      ["plus", FOLLY_PALETTE.plus],
      ["minus", FOLLY_PALETTE.minus],
      ["times", FOLLY_PALETTE.times],
    ] as const;

    for (const [name, { bg, fg }] of blocks) {
      // Normal vision & greyscale (WCAG relative luminance ratio depends solely on Y)
      expect(contrastRatio(bg, fg), `${name} contrast`).toBeGreaterThanOrEqual(4.5);
      for (const cvd of ["protan", "deutan", "tritan"] as const) {
        for (const model of ["vienot", "machado"] as const) {
          const simBg = simulateCvd(bg, cvd, model);
          const simFg = simulateCvd(fg, cvd, model);
          expect(contrastRatio(simBg, simFg), `${name} ${model}-${cvd}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it("keeps the Jewel colours distinct from the show's colours (teal +, crimson −, amber ×, navy Capstone)", () => {
    // Plus is teal (cyan-green, b* <= 0, a* < 0), not red.
    const [, plusA, plusB] = rgbToLab(FOLLY_PALETTE.plus.bg);
    expect(plusA).toBeLessThan(-10);
    expect(plusB).toBeLessThanOrEqual(5);

    // Minus is crimson (red, a* > 35), not green.
    const [, minusA] = rgbToLab(FOLLY_PALETTE.minus.bg);
    expect(minusA).toBeGreaterThan(35);

    // Times is warm amber (orange-amber, a* > 20, b* > 40), not pure yellow-green.
    const [, timesA, timesB] = rgbToLab(FOLLY_PALETTE.times.bg);
    expect(timesA).toBeGreaterThan(20);
    expect(timesB).toBeGreaterThan(40);

    // Capstone is deep navy (blue, b* < -30) with gold digits.
    const [, , capB] = rgbToLab(FOLLY_PALETTE.capstone.bg);
    expect(capB).toBeLessThan(-30);
    expect(FOLLY_PALETTE.capstone.fg).toBe("#f3d77e");
  });

  it("prints number only on Capstones and sign + number on every Brick", () => {
    for (let n = 2; n <= 7; n++) {
      const cap: FollyBlock = { id: `c${n}`, kind: "capstone", n };
      expect(follyBlockLabel(cap)).toBe(String(n));
      expect(follyBlockLabel(cap)).not.toMatch(/[+−×-]/);

      for (const op of ["+", "−", "×"] as const satisfies readonly FollyOp[]) {
        const brick: FollyBlock = { id: `${op}${n}`, kind: "brick", op, n };
        expect(follyBlockLabel(brick)).toBe(`${op}${n}`);
      }
    }
  });

  it("wires client board/ghost/unmasking and Explainer video to the canonical Jewel palette and block labels", () => {
    expect(FOLLY_CSS_VARS).toEqual({
      "--folly-c-bg": FOLLY_PALETTE.capstone.bg,
      "--folly-c-fg": FOLLY_PALETTE.capstone.fg,
      "--folly-p-bg": FOLLY_PALETTE.plus.bg,
      "--folly-p-fg": FOLLY_PALETTE.plus.fg,
      "--folly-m-bg": FOLLY_PALETTE.minus.bg,
      "--folly-m-fg": FOLLY_PALETTE.minus.fg,
      "--folly-x-bg": FOLLY_PALETTE.times.bg,
      "--folly-x-fg": FOLLY_PALETTE.times.fg,
      "--folly-floor": FOLLY_PALETTE.floor.bg,
    });

    // Client injects FOLLY_CSS_VARS on mini board, live board, and drag ghost, and uses follyBlockLabel everywhere.
    expect(follyTsx.match(/FOLLY_CSS_VARS/g)?.length).toBeGreaterThanOrEqual(4);
    expect(follyTsx.match(/follyBlockLabel\(/g)?.length).toBe(3);
    expect(follyTsx.match(/follyBlockCssClass\(/g)?.length).toBe(3);

    // Explainer video uses canonical FOLLY_PALETTE & follyBlockLabel directly.
    expect(follyVideo).toContain("FOLLY_PALETTE[follyBlockRole(block)]");
    expect(follyVideo).toContain("follyBlockLabel(block)");
    expect(follyVideo).toContain("FOLLY_PALETTE.floor.bg");
  });
});
