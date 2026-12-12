import type { LanternsSettings } from "../../shared/types";
import { drawInt } from "../random";

/** The Lanterns' Garland rules: pure, for the engine and for the client's pad. */

/** Which rule a Garland breaks; the client words each in its own language. */
export const GARLAND_CODES = ["wrong length", "out of range", "goes down", "too many copies", "over the total"] as const;
export type GarlandReason = (typeof GARLAND_CODES)[number];

export type GarlandCheck = { ok: true } | { ok: false; code: GarlandReason };

type Rules = Pick<LanternsSettings, "glows" | "fortunes" | "copies" | "total">;

const inRange = (rules: Rules, f: unknown): f is number =>
  typeof f === "number" && Number.isInteger(f) && f >= rules.fortunes.min && f <= rules.fortunes.max;

/** Whether `garland` is a valid Garland: one Fortune per Lantern, each in range, never going down, none more than `copies` times, and `total` or less in all. */
export function checkGarland(rules: Rules, garland: unknown): GarlandCheck {
  if (!Array.isArray(garland) || garland.length !== rules.glows.length) return { ok: false, code: "wrong length" };
  if (!garland.every((f) => inRange(rules, f))) return { ok: false, code: "out of range" };
  const fortunes = garland as number[];
  if (fortunes.some((f, i) => i > 0 && f < fortunes[i - 1]!)) return { ok: false, code: "goes down" };
  if (fortunes.some((f) => fortunes.filter((x) => x === f).length > rules.copies)) return { ok: false, code: "too many copies" };
  if (fortunes.reduce((a, b) => a + b, 0) > rules.total) return { ok: false, code: "over the total" };
  return { ok: true };
}

/** Why the pad greys a Fortune in the chosen Lantern; the client words each in its own language. */
export const PAD_CODES = ["below the Lantern to its left", "above the Lantern to its right", "no copies left", "no way to stay within the total"] as const;
export type PadReason = (typeof PAD_CODES)[number];

export type PadCheck = { ok: true } | { ok: false; code: PadReason };

/** Every valid Garland under these rules, in order; computed once per set of rules. */
const valid = new Map<string, readonly number[][]>();

export function validGarlands(rules: Rules): readonly number[][] {
  const key = JSON.stringify([rules.glows.length, rules.fortunes, rules.copies, rules.total]);
  let all = valid.get(key);
  if (!all) {
    const out: number[][] = [];
    const n = rules.glows.length;
    const grow = (garland: number[], sum: number) => {
      if (garland.length === n) return void out.push([...garland]);
      const last = garland.at(-1) ?? rules.fortunes.min;
      for (let f = last; f <= rules.fortunes.max && sum + f * (n - garland.length) <= rules.total; f++) {
        if (garland.filter((x) => x === f).length >= rules.copies) continue;
        garland.push(f);
        grow(garland, sum + f);
        garland.pop();
      }
    };
    grow([], 0);
    all = out;
    valid.set(key, all);
  }
  return all;
}

/**
 * The pad for one Lantern of a Garland being built: for each Fortune from the lowest, whether it may go in `lantern`
 * (null marks a Lantern not filled yet), or why not. The order rules look at the nearest filled Lantern on each side;
 * the last says no valid Garland at all can be finished from there.
 */
export function padFor(rules: Rules, pending: readonly (number | null)[], lantern: number): PadCheck[] {
  const others = pending.map((f, i) => (i === lantern ? null : f));
  const left = others.slice(0, lantern).findLast((f) => f !== null) ?? null;
  const right = others.slice(lantern + 1).find((f) => f !== null) ?? null;
  const pad: PadCheck[] = [];
  for (let f = rules.fortunes.min; f <= rules.fortunes.max; f++) {
    const wanted = others.map((x, i) => (i === lantern ? f : x));
    if (left !== null && f < left) pad.push({ ok: false, code: "below the Lantern to its left" });
    else if (right !== null && f > right) pad.push({ ok: false, code: "above the Lantern to its right" });
    else if (others.filter((x) => x === f).length >= rules.copies) pad.push({ ok: false, code: "no copies left" });
    else if (!validGarlands(rules).some((g) => g.every((x, i) => wanted[i] === null || wanted[i] === x))) pad.push({ ok: false, code: "no way to stay within the total" });
    else pad.push({ ok: true });
  }
  return pad;
}

/** A random valid Garland, drawn uniformly from the seed; returns it and the advanced seed. */
export function drawGarland(rules: Rules, seed: number): [number[], number] {
  const all = validGarlands(rules);
  const [i, next] = drawInt(seed, 0, all.length - 1);
  return [[...all[i]!], next];
}
