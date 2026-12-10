import type { PreludeBeat, VigilDef, VigilPicture } from "../shared/types";

const beat = (seconds: number, caption: string, vigil: VigilPicture): PreludeBeat => ({ seconds, caption, vigil });

/** The Prelude's script: our own words, played by Ana and Ben, the real Vigil screen drawn at each beat from Ana's side. */
const PRELUDE: PreludeBeat[] = [
  beat(13, "Welcome to The Vigil, played tonight by Ana and Ben. Each of you has a Candle of three minutes, and nine Favours go up one at a time. You bid for each by keeping your Candle lit.", { step: "countdown", lot: 1 }),
  beat(14, "A Favour goes up as a Lot, and each Lot opens with a five second countdown. Ana's Lot 4 of 9 begins: while it runs, you may press and let go of the Candle button freely, and nothing burns.", { step: "countdown", lot: 4, results: ["ana", null, "ben"] }),
  beat(10, "Hold the Candle button when the countdown ends, and you are in. Ana is holding, so she is in.", { step: "countdown", lot: 4, holding: true, results: ["ana", null, "ben"] }),
  beat(9, "Let go during the countdown, and you sit out the Lot. That costs nothing and makes no bid.", { step: "countdown", lot: 4, results: ["ana", null, "ben"] }),
  beat(11, "Then your Candle burns only while you hold. Ana's burns down, second by second, and what burns is gone, won or not.", { step: "burning", lot: 4, holding: true, candleSeconds: 150, results: ["ana", null, "ben"] }),
  beat(10, "Letting go is final for the Lot: once Ana lets go, she can't press again. A Candle that burns out lets go on its own.", { step: "pause", lot: 4, candleSeconds: 138, results: ["ana", null, "ben"] }),
  beat(10, "You can't see the other guest. You never see whether Ben is holding, nor how much of his Candle is left.", { step: "burning", lot: 4, holding: true, candleSeconds: 144, results: ["ana", null, "ben"] }),
  beat(10, "Nor can you tell when he lets go. Letting go makes no sound, and the result comes after a short pause, so the wait gives nothing away.", { step: "pause", lot: 4, candleSeconds: 138, results: ["ana", null, "ben"] }),
  beat(10, "The longer hold is the higher bid, counted in half seconds, rounded down. The higher bid wins the Favour, and both of you pay what you burned.", { step: "result", lot: 4, candleSeconds: 138, results: ["ana", null, "ben", "ana"] }),
  beat(10, "Any bid, even nought, beats a guest who sat out. Equal bids win nothing: the Lot is void, and both of you still pay.", { step: "result", lot: 5, candleSeconds: 138, results: ["ana", null, "ben", "ana", null] }),
  beat(11, "To win, take the most Favours after the ninth Lot. If the Favours are level, the guest with more Candle left wins.", { step: "countdown", lot: 9, candleSeconds: 20, results: ["ana", null, "ben", "ana", null, "ben", "ana", "ben"] }),
  beat(14, "If both are level on Candle too, the match is played again with fresh Candles, and never counts toward the best of three. A match also ends early once a lead is greater than the Lots left.", { step: "result", lot: 7, candleSeconds: 60, results: ["ana", "ana", "ana", "ana", "ana", "ben", null] }),
  beat(11, "Now the worked example. In Lot 1, Ana holds twelve seconds and Ben eight. Ana wins the Favour and pays twelve seconds; Ben pays eight for nothing.", { step: "result", lot: 1, candleSeconds: 168, results: ["ana"] }),
  beat(10, "In Lot 2, Ben sits out. Ana taps, bids nought and takes the Favour for free.", { step: "result", lot: 2, candleSeconds: 168, results: ["ana", "ana"] }),
  beat(12, "In Lot 3, Ana holds fifteen point two seconds and Ben fifteen point four. Both bids count as fifteen, so the Lot is void, and both pay. Now, a little time to think.", { step: "result", lot: 3, candleSeconds: 152.8, results: ["ana", "ana", null] }),
];

/** The Vigil: two guests bid for Favours by keeping a hidden Candle lit. */
export const THE_VIGIL: VigilDef = {
  id: "the-vigil",
  name: "The Vigil",
  type: "vigil",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Your Candle holds three minutes. Nine Favours go up one at a time, and you bid for each by keeping your Candle lit. The longer hold wins the Favour, but you both pay what you burned. Most Favours wins.",
  workedExample:
    "In Lot 1, Ana holds 12 s and Ben 8 s: Ana wins the Favour and pays 12 s, and Ben pays 8 s for nothing. In Lot 2, Ben sits out; Ana taps, bids 0 s and takes the Favour for free. In Lot 3, Ana holds 15.2 s and Ben 15.4 s: both bids count as 15.0 s, so the Lot is void, and both pay.",
  rulesCard: [
    "Your Candle holds three minutes. Nine Lots, one Favour each: keep your Candle lit past the countdown, and it burns while you hold. The longer hold wins the Favour, but you both pay what you burned. Equal bids win nothing. Most Favours wins.",
    "Each Lot opens with a 5 s countdown. During it you may press and let go freely; nothing burns. Hold the Candle button when it ends and you are in; not holding, you sit the Lot out, which costs nothing and makes no bid.",
    "Letting go is final for the Lot. Your bid is the time you held after the countdown, rounded down to the half-second. A Candle that burns out lets go on its own. You never see whether the other guest is holding, nor their Candle.",
    "Any bid, even 0, beats a guest who sat out. Equal bids void the Lot: no Favour, and both pay.",
    "Favours level after the last Lot: more Candle left wins, to the half-second. Level on both is a tie and the match is played again. The match ends early once a lead is greater than the Lots left.",
    "Example: In Lot 1, Ana holds 12 s and Ben 8 s: Ana wins the Favour and pays 12 s, and Ben pays 8 s for nothing. In Lot 2, Ben sits out; Ana taps, bids 0 s and takes the Favour for free. In Lot 3, Ana holds 15.2 s and Ben 15.4 s: both bids count as 15.0 s, so the Lot is void, and both pay.",
  ].join("\n\n"),
  prelude: PRELUDE,
  thinkSeconds: { first: 90, later: 30 },
  candleSeconds: 180,
  lots: 9,
  countdownSeconds: 5,
  resolutionSeconds: 0.5,
  pauseSeconds: { min: 0, max: 5 },
  resultSeconds: 3,
};
