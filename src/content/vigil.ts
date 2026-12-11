import type { VigilDef } from "../shared/types";

/** The Vigil: two guests bid for Favours by keeping a hidden Candle lit. */
export const THE_VIGIL: VigilDef = {
  id: "the-vigil",
  name: "The Vigil",
  type: "vigil",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Hold your 3-minute Candle to bid in nine hidden Lots for Favours. Longer hold wins the Favour, both guests pay what they burned, and most Favours wins.",
  rulesCard: {
    goal: "Win the most Favours across 9 hidden Lots by bidding from your 3-minute Candle.",
    play: [
      "Each Lot opens with a 5 s countdown: hold the Candle button when it ends to enter, or sit out free by never pressing, letting go before the countdown ends, or with 0 s left.",
      "Your Candle burns only while you hold after the countdown; letting go is final for the Lot and hidden from your rival.",
      "Your Bid is your hold time rounded down to the half-second (0.5 s). Both guests lose all time they burned, won or not.",
      "Any Bid (even 0 s) beats sitting out; equal Bids void the Lot (no Favour, both still pay).",
    ],
    win: [
      "Most Favours after Lot 9 wins (ends early once a lead exceeds Lots left).",
      "Level Favours: more Candle left (to 0.5 s) wins; still level is a tie and replayed.",
    ],
    limits: [
      "Candle: 3 min total. Lots: 9. Countdown: 5 s.",
      "Bid resolution: 0.5 s rounded down. Pause before result: 0–5 s.",
    ],
  },
  explainer: {
    video: "vigil",
    durationSeconds: 50,
    script: {
      en: "Each guest holds a hidden three-minute Candle to bid across nine Lots for nine Favours. Each Lot opens with a five-second countdown. Hold the Candle button when it ends to enter, or stay off it to sit out free. Your Candle burns only while you hold, hidden from your rival. Letting go is final for the Lot, and burned time is gone. Bids round down to half a second. Higher Bid wins the Favour, any Bid beats sitting out, and equal Bids void the Lot. The match ends early once a lead beats the Lots left, or after nine Lots — with more Candle breaking a tie.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 10, text: "Each guest holds a hidden three-minute Candle to bid across nine Lots for nine Favours." },
        { startSeconds: 10, endSeconds: 21, text: "Each Lot opens with a five-second countdown. Hold the Candle button when it ends to enter, or stay off it to sit out free." },
        { startSeconds: 21, endSeconds: 32, text: "Your Candle burns only while you hold, hidden from your rival. Letting go is final for the Lot, and burned time is gone." },
        { startSeconds: 32, endSeconds: 42, text: "Bids round down to half a second. Higher Bid wins the Favour, any Bid beats sitting out, and equal Bids void the Lot." },
        { startSeconds: 42, endSeconds: 50, text: "The match ends early once a lead beats the Lots left, or after nine Lots — with more Candle breaking a tie." },
      ],
    },
  },
  thinkSeconds: { first: 90, later: 30 },
  candleSeconds: 180,
  lots: 9,
  countdownSeconds: 5,
  resolutionSeconds: 0.5,
  pauseSeconds: { min: 0, max: 5 },
  resultSeconds: 3,
};
