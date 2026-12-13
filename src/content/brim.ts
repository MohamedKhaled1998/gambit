import type { BrimDef, CaptionCue } from "../shared/types";
import { BRIM_SETTINGS, BRIMMING_TABLE_SETTINGS } from "../engine/brim/deal";
import { MATCH_TRANSLATIONS } from "./translations";

const EN: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 8.8, text: "Thirty-five cards: one 7, two 6s, three 5s, four 4s, five 3s, six 2s, seven 1s, and seven minus ones." },
  { startSeconds: 8.8, endSeconds: 15.1, text: "Each Deal draws a brim, from 5 to 12. Fill your goblet as close to it as you can without spilling over." },
  { startSeconds: 15.1, endSeconds: 22.6, text: "Both ante one Chip and get three cards face down. In the Pick, turn one of yours face up; the Picks are shown together." },
  { startSeconds: 22.6, endSeconds: 30.5, text: "Then bet, with no checking, capped at the smaller stack, and up to four raises. A fold hands your rival the Pot at once." },
  { startSeconds: 30.5, endSeconds: 39.1, text: "Then come Refills: each guest still in pours another card face up, or settles. Choices are shown together, and settling is final." },
  { startSeconds: 39.1, endSeconds: 42.8, text: "A second betting round follows, with a minimum bet of two." },
  { startSeconds: 42.8, endSeconds: 53.5, text: "At the showdown every card turns up, the face-down ones too. A goblet over the brim spills and loses. Closest wins, then more cards, then the Pot splits." },
  { startSeconds: 53.5, endSeconds: 64, text: "Hold more Chips after seven Deals to win, or leave your rival unable to ante. Equal Chips tie and are replayed." },
];

const AR: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 8.8, text: "35 ورقة: واحدة من 7، واثنتان من 6، وثلاث من 5، وأربع من 4، وخمس من 3، وست من 2، وسبع من 1، وسبع بقيمة ناقص 1." },
  { startSeconds: 8.8, endSeconds: 15.1, text: "في كل توزيعة تُسحب الحافّة، من 5 إلى 12. املأ كأسك أقرب ما تستطيع إليها دون أن يفيض." },
  { startSeconds: 15.1, endSeconds: 22.6, text: "يدفع الضيفان رهان دخول برقاقة واحدة، ويأخذ كل منهما ثلاث أوراق مكتومة. في الاختيار تكشف إحداها، وتُكشف الاختيارات معًا." },
  { startSeconds: 22.6, endSeconds: 30.5, text: "ثم الرهان بلا تمرير، والسقف هو الرصيد الأصغر، وبأربع رفعات على الأكثر. والطيّ يمنح الكومة لخصمك فورًا." },
  { startSeconds: 30.5, endSeconds: 39.1, text: "ثم التعبئة: يختار كل ضيف ما زال في اللعبة أن يسكب ورقة مكشوفة أخرى أو يكتفي. تُكشف الاختيارات معًا، والاكتفاء نهائي." },
  { startSeconds: 39.1, endSeconds: 42.8, text: "ثم رهان ثانٍ، حدّه الأدنى 2." },
  { startSeconds: 42.8, endSeconds: 53.5, text: "في المواجهة تُكشف كل الأوراق، المكتومة أيضًا. الكأس الذي فاض يخسر. ويفوز الأقرب إلى الحافّة، ثم الأكثر أوراقًا، وإلا قُسّمت الكومة." },
  { startSeconds: 53.5, endSeconds: 64, text: "يفوز من يملك رقائق أكثر بعد 7 توزيعات، أو من يعجز خصمه عن رهان الدخول. وتساوي الرقائق تعادل يُعاد." },
];

const join = (cues: CaptionCue[]) => cues.map((c) => c.text).join(" ");

/** The Brim: two guests turn up one of three cards, bet, then pour or settle; the goblet closest to the brim without spilling takes the Pot. Its Explainer has no worked example, on purpose. */
export const THE_BRIM: BrimDef = {
  id: "the-brim",
  name: "The Brim",
  type: "brim",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "Turn up one of three cards, bet, then pour or settle. Closest to the brim without spilling takes the Pot; most Chips after seven Deals wins.",
  rulesCard: {
    goal: "Finish 7 Deals with more Chips than your rival, or leave them unable to pay the ante.",
    play: [
      "35 cards: one 7, two 6s, three 5s, four 4s, five 3s, six 2s, seven 1s and seven −1s. Each Deal draws a brim from 5 to 12, shown before any card.",
      "Both ante 1 Chip (60 each to start); the cap is the smaller stack after the ante. Each gets 3 cards face down: your goblet's total counts all of them.",
      "Pick: turn one of your cards face up. Both Picks are shown together.",
      "Bet (min 1), no checking, 4 raises per betting round. The first actor alternates each Deal.",
      "Refills: each guest still in chooses Pour (another card, face up) or Settle (final), shown together. Then a second betting round (min 2).",
    ],
    win: [
      "A fold wins the Pot at once, with no more Refills and no showdown.",
      "At the showdown every goblet turns up. A spilled goblet loses to one that didn't; else closest to the brim wins, then more cards, then the Pot splits. All spilled: split. The odd Chip goes to the second actor.",
      "Most Chips after 7 Deals wins (or rival cannot ante); equal Chips tie and are replayed.",
    ],
    limits: [
      "Deals: 7 max; 4 raises per betting round. If the deck runs short, cards go from the first actor.",
      "Pick: 15 s (missed → your first card turns up). Betting turn: 20 s (missed → fold). Refill: 10 s (missed → settle).",
    ],
  },
  translations: MATCH_TRANSLATIONS["the-brim"],
  explainer: {
    video: "brim",
    durationSeconds: 64,
    script: { en: join(EN), ar: join(AR) },
    captions: { en: EN, ar: AR },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...BRIM_SETTINGS,
};

const TABLE_EN: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 9.4, text: "Thirty-five cards: one 7, two 6s, three 5s, four 4s, five 3s, six 2s, seven 1s, and seven minus ones." },
  { startSeconds: 9.4, endSeconds: 15.7, text: "Each Deal draws a brim, from 5 to 12. Fill your goblet as close to it as you can without spilling over." },
  { startSeconds: 15.7, endSeconds: 23.8, text: "Three to six guests each ante one Chip and get three cards face down. In the Pick, turn one of yours face up; the Picks are shown together." },
  { startSeconds: 23.8, endSeconds: 33, text: "Then bet in seat order, with no checking. The cap is the smallest stack, with up to four raises. If all but one fold, that guest takes the Pot." },
  { startSeconds: 33, endSeconds: 41.7, text: "Then come Refills: each guest still in pours another card face up, or settles. Choices are shown together, and settling is final." },
  { startSeconds: 41.7, endSeconds: 45.3, text: "A second betting round follows, with a minimum bet of two." },
  { startSeconds: 45.3, endSeconds: 55.4, text: "At the showdown every card turns up. A spilled goblet loses. Closest wins, then more cards, then the Pot splits, odd Chips in seat order." },
  { startSeconds: 55.4, endSeconds: 71, text: "Can't pay the ante and you are out, for good. After eight Deals Chips rank the table, then out guests, last out highest, then leavers." },
];

const TABLE_AR: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 9.4, text: AR[0]!.text },
  { startSeconds: 9.4, endSeconds: 15.7, text: AR[1]!.text },
  { startSeconds: 15.7, endSeconds: 23.8, text: "يدفع كل ضيف، من ثلاثة إلى ستة، رهان دخول برقاقة واحدة، ويأخذ ثلاث أوراق مكتومة. في الاختيار تكشف إحداها، وتُكشف الاختيارات معًا." },
  { startSeconds: 23.8, endSeconds: 33, text: "ثم الرهان بترتيب المقاعد وبلا تمرير، والسقف هو الرصيد الأصغر، وبأربع رفعات على الأكثر. وإذا طوى الجميع إلا ضيفًا واحدًا أخذ الكومة." },
  { startSeconds: 33, endSeconds: 41.7, text: AR[4]!.text },
  { startSeconds: 41.7, endSeconds: 45.3, text: AR[5]!.text },
  { startSeconds: 45.3, endSeconds: 55.4, text: "في المواجهة تُكشف كل الأوراق. الكأس الذي فاض يخسر. ويفوز الأقرب إلى الحافّة، ثم الأكثر أوراقًا، وإلا قُسّمت الكومة، والرقاقة الفردية بترتيب المقاعد." },
  { startSeconds: 55.4, endSeconds: 71, text: "من عجز عن رهان الدخول خرج بلا عودة. وبعد 8 توزيعات تحدد الرقائق ترتيب الطاولة، ثم الخارجون وأعلاهم آخرهم خروجًا، ثم المغادرون." },
];

/** The Brimming Table: three to six guests fill goblets round one table for eight Deals; a guest who can't pay the ante goes out, and the Chips rank the table. Like The Brim, its Explainer has no worked example. */
export const THE_BRIMMING_TABLE: BrimDef = {
  id: "the-brimming-table",
  name: "The Brimming Table",
  type: "brim",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary: "Fill a goblet with three to six guests over eight Deals. Closest to the brim without spilling takes the Pot; most Chips ranks highest.",
  rulesCard: {
    goal: "End 8 Deals ahead of the table in Chips; a guest who can't pay the ante goes out and ranks below everyone still playing.",
    play: [
      "3 to 6 guests, 60 Chips each, 35 cards: one 7, two 6s, three 5s, four 4s, five 3s, six 2s, seven 1s and seven −1s. Each Deal draws a brim from 5 to 12, shown before any card.",
      "Every guest at the table antes 1 Chip and gets 3 cards face down: your goblet's total counts all of them. The cap is the smallest stack after the ante, absent guests included: no side pots.",
      "Pick: turn one of your cards face up. The Picks are shown together.",
      "Bet in seat order (min 1), no checking, 4 raises per betting round. The first seat acts first in Deal 1; then the next guest at the table.",
      "Refills: each guest still in chooses Pour (another card, face up) or Settle (final), shown together. Then a second betting round (min 2).",
    ],
    win: [
      "If all but one fold, that guest takes the Pot at once. At the showdown every goblet turns up: a spilled goblet loses; closest to the brim wins, then more cards, then the Pot splits. All spilled: split.",
      "Odd Chips go one each in seat order from the guest who acted first.",
      "Ranking: guests at the table by Chips, equal Chips sharing a place; then out guests, last out highest (more Chips at that Deal's start if level); then guests who left, later leavers above earlier ones.",
    ],
    limits: [
      "Unable to pay the ante: out for good, shown for 3 s. Ends after 8 Deals, or when one guest or none is left at the table. Never replayed.",
      "Pick: 15 s (missed → your first card turns up). Betting turn: 20 s (missed → fold; a 5 s Grace if you're absent). Refill: 10 s (missed → settle). Leaving folds you at once.",
    ],
  },
  translations: MATCH_TRANSLATIONS["the-brimming-table"],
  explainer: {
    video: "brimming-table",
    durationSeconds: 71,
    script: { en: join(TABLE_EN), ar: join(TABLE_AR) },
    captions: { en: TABLE_EN, ar: TABLE_AR },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...BRIMMING_TABLE_SETTINGS,
};
