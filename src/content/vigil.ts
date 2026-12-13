import type { VigilDef } from "../shared/types";
import { MATCH_TRANSLATIONS } from "./translations";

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
  translations: MATCH_TRANSLATIONS["the-vigil"],
  explainer: {
    video: "vigil",
    durationSeconds: 50,
    script: {
      en: "Each guest holds a hidden three-minute Candle to bid across nine Lots for nine Favours. Each Lot opens with a five-second countdown. Hold the Candle button when it ends to enter, or stay off it to sit out free. Your Candle burns only while you hold, hidden from your rival. Letting go is final for the Lot, and burned time is gone. Bids round down to half a second. Higher Bid wins the Favour, any Bid beats sitting out, and equal Bids void the Lot. The match ends early once a lead beats the Lots left, or after nine Lots — with more Candle breaking a tie.",
      ar: "يملك كل ضيف شمعة مخفية تدوم ثلاث دقائق، يزايد بها على تسعة مزادات طلبًا لتسع حظوات. يبدأ كل مزاد بعدّ تنازلي من خمس ثوانٍ. اضغط زر الشمعة حين ينتهي لتدخل، أو ابتعد عنه لتمتنع مجانًا. لا تحترق شمعتك إلا وأنت ضاغط، وخصمك لا يرى ذلك. وترك الزر نهائي في هذا المزاد، وما احترق من الوقت لا يعود. تُقرَّب المزايدة إلى أدنى نصف ثانية. المزايدة الأعلى تفوز بالحظوة، وأي مزايدة تتفوق على الامتناع، وتعادل المزايدتين يُبطل المزاد. تنتهي المباراة مبكرًا إذا زاد الفارق على عدد المزادات المتبقية، أو بعد تسعة مزادات، وعند التعادل يحسم الأطول وقتًا متبقيًا في الشمعة.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 10, text: "Each guest holds a hidden three-minute Candle to bid across nine Lots for nine Favours." },
        { startSeconds: 10, endSeconds: 21, text: "Each Lot opens with a five-second countdown. Hold the Candle button when it ends to enter, or stay off it to sit out free." },
        { startSeconds: 21, endSeconds: 32, text: "Your Candle burns only while you hold, hidden from your rival. Letting go is final for the Lot, and burned time is gone." },
        { startSeconds: 32, endSeconds: 42, text: "Bids round down to half a second. Higher Bid wins the Favour, any Bid beats sitting out, and equal Bids void the Lot." },
        { startSeconds: 42, endSeconds: 50, text: "The match ends early once a lead beats the Lots left, or after nine Lots — with more Candle breaking a tie." },
      ],
      ar: [
        { startSeconds: 0, endSeconds: 10, text: "يملك كل ضيف شمعة مخفية تدوم ثلاث دقائق، يزايد بها على تسعة مزادات طلبًا لتسع حظوات." },
        { startSeconds: 10, endSeconds: 21, text: "يبدأ كل مزاد بعدّ تنازلي من خمس ثوانٍ. اضغط زر الشمعة حين ينتهي لتدخل، أو ابتعد عنه لتمتنع مجانًا." },
        { startSeconds: 21, endSeconds: 32, text: "لا تحترق شمعتك إلا وأنت ضاغط، وخصمك لا يرى ذلك. وترك الزر نهائي في هذا المزاد، وما احترق من الوقت لا يعود." },
        { startSeconds: 32, endSeconds: 42, text: "تُقرَّب المزايدة إلى أدنى نصف ثانية. المزايدة الأعلى تفوز بالحظوة، وأي مزايدة تتفوق على الامتناع، وتعادل المزايدتين يُبطل المزاد." },
        { startSeconds: 42, endSeconds: 50, text: "تنتهي المباراة مبكرًا إذا زاد الفارق على عدد المزادات المتبقية، أو بعد تسعة مزادات، وعند التعادل يحسم الأطول وقتًا متبقيًا في الشمعة." },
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

/** The Candlelit Vigil: the Vigil played by a Salon's table, three to six guests bidding at once for each Favour. */
export const THE_CANDLELIT_VIGIL: VigilDef = {
  id: "the-candlelit-vigil",
  name: "The Candlelit Vigil",
  type: "vigil",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary:
    "Hold your 3-minute Candle to bid against the whole table in nine hidden Lots. The single longest hold wins each Favour, and everyone pays what they burned.",
  rulesCard: {
    goal: "Rank highest by winning Favours across 9 hidden Lots, bidding from your 3-minute Candle against every guest at the table.",
    play: [
      "Each Lot opens with a 5 s countdown: hold the Candle button when it ends to enter, or sit out free by never pressing, letting go before the countdown ends, or with 0 s left.",
      "Your Candle burns only while you hold after the countdown; letting go is final for the Lot and hidden from every other guest.",
      "Your Bid is your hold time rounded down to the half-second (0.5 s). Every guest loses all the time they burned, won or not.",
      "The single highest Bid wins the Favour, and any Bid (even 0 s) beats sitting out; a tie for the highest Bid voids the Lot (no Favour, everyone still pays).",
    ],
    win: [
      "All 9 Lots are played; most Favours ranks first.",
      "Level Favours: more Candle left (to 0.5 s) ranks higher; still level, you share the place.",
    ],
    limits: [
      "Guests: 3 to 6. Candle: 3 min total. Lots: 9. Countdown: 5 s.",
      "Bid resolution: 0.5 s rounded down. Pause before result: 0–5 s.",
    ],
  },
  translations: MATCH_TRANSLATIONS["the-candlelit-vigil"],
  explainer: {
    video: "candlelit-vigil",
    durationSeconds: 50,
    script: {
      en: "Every guest holds a hidden three-minute Candle to bid across nine Lots for nine Favours. Each Lot opens with a five-second countdown. Hold the Candle button when it ends to enter, or stay off it to sit out free. Your Candle burns only while you hold, hidden from every other guest. Letting go is final for the Lot, and burned time is gone. Bids round down to half a second. The single highest Bid wins the Favour; a tie at the top voids the Lot, and everyone pays. All nine Lots are played. Most Favours ranks first, then most Candle left, and guests still level share a place.",
      ar: "يملك كل ضيف شمعة مخفية تدوم ثلاث دقائق، يزايد بها على تسعة مزادات طلبًا لتسع حظوات. يبدأ كل مزاد بعدّ تنازلي من خمس ثوانٍ. اضغط زر الشمعة حين ينتهي لتدخل، أو ابتعد عنه لتمتنع مجانًا. لا تحترق شمعتك إلا وأنت ضاغط، ولا يرى ذلك أيّ ضيف آخر. وترك الزر نهائي في هذا المزاد، وما احترق من الوقت لا يعود. تُقرَّب المزايدة إلى أدنى نصف ثانية. أعلى مزايدة منفردة تفوز بالحظوة، وتعادل الأعلى يُبطل المزاد، ويدفع الجميع ما احترق. تُلعب المزادات التسعة كلها. الأكثر حظوات يتصدّر، ثم الأطول وقتًا متبقيًا في الشمعة، ومن بقوا متساوين يتقاسمون المركز.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 10, text: "Every guest holds a hidden three-minute Candle to bid across nine Lots for nine Favours." },
        { startSeconds: 10, endSeconds: 21, text: "Each Lot opens with a five-second countdown. Hold the Candle button when it ends to enter, or stay off it to sit out free." },
        { startSeconds: 21, endSeconds: 32, text: "Your Candle burns only while you hold, hidden from every other guest. Letting go is final for the Lot, and burned time is gone." },
        { startSeconds: 32, endSeconds: 42, text: "Bids round down to half a second. The single highest Bid wins the Favour; a tie at the top voids the Lot, and everyone pays." },
        { startSeconds: 42, endSeconds: 50, text: "All nine Lots are played. Most Favours ranks first, then most Candle left, and guests still level share a place." },
      ],
      ar: [
        { startSeconds: 0, endSeconds: 10, text: "يملك كل ضيف شمعة مخفية تدوم ثلاث دقائق، يزايد بها على تسعة مزادات طلبًا لتسع حظوات." },
        { startSeconds: 10, endSeconds: 21, text: "يبدأ كل مزاد بعدّ تنازلي من خمس ثوانٍ. اضغط زر الشمعة حين ينتهي لتدخل، أو ابتعد عنه لتمتنع مجانًا." },
        { startSeconds: 21, endSeconds: 32, text: "لا تحترق شمعتك إلا وأنت ضاغط، ولا يرى ذلك أيّ ضيف آخر. وترك الزر نهائي في هذا المزاد، وما احترق من الوقت لا يعود." },
        { startSeconds: 32, endSeconds: 42, text: "تُقرَّب المزايدة إلى أدنى نصف ثانية. أعلى مزايدة منفردة تفوز بالحظوة، وتعادل الأعلى يُبطل المزاد، ويدفع الجميع ما احترق." },
        { startSeconds: 42, endSeconds: 50, text: "تُلعب المزادات التسعة كلها. الأكثر حظوات يتصدّر، ثم الأطول وقتًا متبقيًا في الشمعة، ومن بقوا متساوين يتقاسمون المركز." },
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
