import type { VigilDef, VigilPicture, VigilView } from "../../shared/types";

/**
 * A Vigil Prelude beat's picture as the real match screen's view, from Ana's side: the engine builds it, so the client
 * holds no rules. Like a real view it never shows Ben's hold, bid or Candle.
 */
export function preludeVigilView(def: VigilDef, picture: VigilPicture | undefined): VigilView {
  if (!picture) throw new Error("every beat of the Vigil's Prelude needs a picture");
  const countdown = Math.round(def.countdownSeconds * 1000);
  const results = picture.results ?? [];
  const won = (who: "ana" | "ben") => results.filter((r) => r === who).length;
  const burning = picture.step === "burning" && picture.holding === true;
  const candleMs = Math.round((picture.candleSeconds ?? def.candleSeconds) * 1000);
  const candleMaxMs = Math.round(def.candleSeconds * 1000);
  const resolutionMs = Math.round(def.resolutionSeconds * 1000);
  return {
    type: "vigil",
    step: picture.step,
    lot: picture.lot,
    lots: def.lots,
    favours: { ana: won("ana"), ben: won("ben") },
    candleMs,
    candleMaxMs,
    resolutionMs,
    holding: picture.holding === true,
    burning,
    satOut: false,
    // A still picture: nothing is burning from a clock, so the Candle shows exactly `candleMs`.
    burnFrom: 0,
    results: results.map((winner, i) => ({ lot: i + 1, winner })),
    deadline: picture.step === "countdown" ? countdown : burning ? countdown + candleMs : null,
  };
}
