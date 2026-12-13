import type { BrimDef, CaptionCue } from "../shared/types";
import { BRIM_SETTINGS } from "../engine/brim/deal";
import { MATCH_TRANSLATIONS } from "./translations";

const EN: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 8, text: "Thirty-five cards: one 7, two 6s, three 5s, four 4s, five 3s, six 2s, seven 1s, and seven minus ones." },
  { startSeconds: 8, endSeconds: 14, text: "Each Deal draws a brim, from 5 to 12. Fill your goblet as close to it as you can without spilling over." },
  { startSeconds: 14, endSeconds: 20, text: "Both ante one Chip and get three cards face down. In the Pick, turn one of yours face up; the Picks are shown together." },
  { startSeconds: 20, endSeconds: 26, text: "Then bet, with no checking, capped at the smaller stack, and up to four raises. A fold hands your rival the Pot at once." },
  { startSeconds: 26, endSeconds: 34, text: "Then come Refills: each guest still in pours another card face up, or settles. Choices are shown together, and settling is final." },
  { startSeconds: 34, endSeconds: 38, text: "A second betting round follows, with a minimum bet of two." },
  { startSeconds: 38, endSeconds: 46, text: "At the showdown every card turns up, the face-down ones too. A goblet over the brim spills and loses. Closest wins, then more cards, then the Pot splits." },
  { startSeconds: 46, endSeconds: 52, text: "Hold more Chips after seven Deals to win, or leave your rival unable to ante. Equal Chips tie and are replayed." },
];

const AR: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 8, text: "35 ورقة: واحدة من 7، واثنتان من 6، وثلاث من 5، وأربع من 4، وخمس من 3، وست من 2، وسبع من 1، وسبع بقيمة ناقص 1." },
  { startSeconds: 8, endSeconds: 14, text: "في كل توزيعة تُسحب الحافّة، من 5 إلى 12. املأ كأسك أقرب ما تستطيع إليها دون أن يفيض." },
  { startSeconds: 14, endSeconds: 20, text: "يدفع الضيفان رهان دخول برقاقة واحدة، ويأخذ كل منهما ثلاث أوراق مكتومة. في الاختيار تكشف إحداها، وتُكشف الاختيارات معًا." },
  { startSeconds: 20, endSeconds: 26, text: "ثم الرهان بلا تمرير، والسقف هو الرصيد الأصغر، وبأربع رفعات على الأكثر. والطيّ يمنح الكومة لخصمك فورًا." },
  { startSeconds: 26, endSeconds: 34, text: "ثم التعبئة: يختار كل ضيف ما زال في اللعبة أن يسكب ورقة مكشوفة أخرى أو يكتفي. تُكشف الاختيارات معًا، والاكتفاء نهائي." },
  { startSeconds: 34, endSeconds: 38, text: "ثم رهان ثانٍ، حدّه الأدنى 2." },
  { startSeconds: 38, endSeconds: 46, text: "في المواجهة تُكشف كل الأوراق، المكتومة أيضًا. الكأس الذي فاض يخسر. ويفوز الأقرب إلى الحافّة، ثم الأكثر أوراقًا، وإلا قُسّمت الكومة." },
  { startSeconds: 46, endSeconds: 52, text: "يفوز من يملك رقائق أكثر بعد 7 توزيعات، أو من يعجز خصمه عن رهان الدخول. وتساوي الرقائق تعادل يُعاد." },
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
    durationSeconds: 52,
    script: { en: join(EN), ar: join(AR) },
    captions: { en: EN, ar: AR },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...BRIM_SETTINGS,
};
