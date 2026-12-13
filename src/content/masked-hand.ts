import type { MaskedHandDef } from "../shared/types";
import { MASKED_HAND_SETTINGS, MASKED_TABLE_SETTINGS } from "../engine/masked-hand/deal";
import { MATCH_TRANSLATIONS } from "./translations";

/** The Masked Hand: two guests bet on hands of hidden and table cards, and each may seal one Accusation that sinks a hand. */
export const THE_MASKED_HAND: MaskedHandDef = {
  id: "the-masked-hand",
  name: "The Masked Hand",
  type: "maskedHand",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Make the best five-card Hand from two Hidden cards and four Table cards, bet with no checking, and seal one Accusation. Most Chips after seven Deals wins.",
  rulesCard: {
    goal: "Finish 7 Deals with more Chips than your rival, or leave them unable to pay the ante.",
    play: [
      "40 cards (1–10, four each, no suits). Your Hand is the best 5 of 6 cards (2 Hidden cards + 4 Table cards).",
      "Hand ranks: four of a kind, full house, straight (top 5–10, no wrap), three of a kind, two pair, pair, high card.",
      "First actor alternates each Deal. Both ante 1 Chip (60 each to start); 2 Table cards turn up, bet (min 1), 2 more turn up, bet (min 2). No checking; cap is the smaller stack after the ante.",
      "Before showdown, each may seal 1 Accusation naming a rank and number: pair/three/four of a kind → repeated number; two pair → higher pair; full house → its three; straight → top number; high card → highest card.",
      "Any exact match, even your own, falls to last (a miss costs nothing).",
    ],
    win: [
      "A fold wins the Pot at once with no Accusation or showdown.",
      "At showdown, the best unaccused Hand takes the Pot (Hand rank → Hand numbers → Hidden cards; split if tied or all accused, odd Chip to second actor).",
      "Most Chips after 7 Deals wins (or rival cannot ante); equal Chips ties and is replayed.",
    ],
    limits: [
      "Deals: 7 max; 4 raises per betting pass.",
      "Betting turn: 20 s (missed → fold). Accusation: 20 s (missed → none).",
    ],
  },
  translations: MATCH_TRANSLATIONS["the-masked-hand"],
  explainer: {
    video: "masked-hand",
    durationSeconds: 55,
    script: {
      en: "Play up to seven Deals starting with sixty Chips each. Make the best five-card Hand from your two Hidden cards and four Table cards. Both ante one Chip, capped at the smaller stack. Two Table cards turn up for the first betting pass, then two more for the second, with no checking and up to four raises. Folding wins the Pot at once. Before showdown, each guest may seal one Accusation naming a Hand rank and number. Any exact match, even your own, drops below every unaccused Hand; a miss costs nothing. At showdown, the best unaccused Hand takes the Pot. If all Hands are accused or tied through hidden cards, the Pot splits. Hold more Chips after seven Deals to win, or leave your rival unable to ante. Equal Chips ties and is replayed.",
      ar: "العب حتى سبع توزيعات، ولكل ضيف ستون رقاقة. كوّن أفضل يد من خمس أوراق من ورقتيك المخفيتين وأوراق الطاولة الأربع. رهان الدخول رقاقة واحدة، والسقف هو الرصيد الأصغر. تُكشف ورقتا طاولة للرهان الأول، ثم ورقتان للثاني، بلا تمرير وبأربع رفعات على الأكثر. والطيّ يمنح الكومة فورًا. قبل المواجهة، يختم كل ضيف إن شاء اتهامًا واحدًا برتبة يد ورقمها. كل مطابقة تامة، ولو ليدك، تهبط دون كل يد غير متهمة؛ والخطأ بلا ثمن. في المواجهة تأخذ الكومة أفضل يد غير متهمة، وإن اتُّهمت الأيدي كلها أو تعادلت، قُسّمت الكومة. يفوز من يملك رقائق أكثر بعد سبع توزيعات، أو من يعجز خصمه عن رهان الدخول. وتساوي الرقائق تعادل يُعاد.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 11, text: "Play up to seven Deals starting with sixty Chips each. Make the best five-card Hand from your two Hidden cards and four Table cards." },
        { startSeconds: 11, endSeconds: 24, text: "Both ante one Chip, capped at the smaller stack. Two Table cards turn up for the first betting pass, then two more for the second, with no checking and up to four raises. Folding wins the Pot at once." },
        { startSeconds: 24, endSeconds: 36, text: "Before showdown, each guest may seal one Accusation naming a Hand rank and number. Any exact match, even your own, drops below every unaccused Hand; a miss costs nothing." },
        { startSeconds: 36, endSeconds: 46, text: "At showdown, the best unaccused Hand takes the Pot. If all Hands are accused or tied through hidden cards, the Pot splits." },
        { startSeconds: 46, endSeconds: 55, text: "Hold more Chips after seven Deals to win, or leave your rival unable to ante. Equal Chips ties and is replayed." },
      ],
      ar: [
        { startSeconds: 0, endSeconds: 11, text: "العب حتى سبع توزيعات، ولكل ضيف ستون رقاقة. كوّن أفضل يد من خمس أوراق من ورقتيك المخفيتين وأوراق الطاولة الأربع." },
        { startSeconds: 11, endSeconds: 24, text: "رهان الدخول رقاقة واحدة، والسقف هو الرصيد الأصغر. تُكشف ورقتا طاولة للرهان الأول، ثم ورقتان للثاني، بلا تمرير وبأربع رفعات على الأكثر. والطيّ يمنح الكومة فورًا." },
        { startSeconds: 24, endSeconds: 36, text: "قبل المواجهة، يختم كل ضيف إن شاء اتهامًا واحدًا برتبة يد ورقمها. كل مطابقة تامة، ولو ليدك، تهبط دون كل يد غير متهمة؛ والخطأ بلا ثمن." },
        { startSeconds: 36, endSeconds: 46, text: "في المواجهة تأخذ الكومة أفضل يد غير متهمة، وإن اتُّهمت الأيدي كلها أو تعادلت، قُسّمت الكومة." },
        { startSeconds: 46, endSeconds: 55, text: "يفوز من يملك رقائق أكثر بعد سبع توزيعات، أو من يعجز خصمه عن رهان الدخول. وتساوي الرقائق تعادل يُعاد." },
      ],
    },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...MASKED_HAND_SETTINGS,
};

const TABLE_SUMMARY =
  "Play The Masked Hand with three to six guests. Reach the Target to become Safe, sending Chips above it as a Gift; don't finish last.";

/** The Masked Table: the Masked Hand played by three to six guests at once, as a race to be safe. */
export const THE_MASKED_TABLE: MaskedHandDef = {
  id: "the-masked-table",
  name: "The Masked Table",
  type: "maskedHand",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary: TABLE_SUMMARY,
  rulesCard: {
    goal: "Reach the Target chip count to become Safe, and never finish last at the table.",
    play: [
      "3 to 6 guests, 60 Chips each, 40 cards (1–10, four each, no suits). Best 5 of 6 cards (2 Hidden cards + 4 Table cards).",
      "Hand ranks: four of a kind, full house, straight (top 5–10, no wrap), three of a kind, two pair, pair, high card.",
      "All at the table ante 1 Chip; 2 Table cards turn up, bet in seat order (min 1), 2 more turn up, bet (min 2). No checking; cap is smallest stack dealt in after the ante.",
      "Before showdown, each may seal 1 Accusation (same rank-number rule as The Masked Hand): any exact match, even yours, falls to last.",
      "Target: 90 (3 guests), 80 (4), 75 (5), or 72 (6). Reach it after a Pot to keep the Target and leave Safe; Chips above it become a Gift split among the table.",
      "Unable to pay the 1-Chip ante → Out (no comeback).",
    ],
    win: [
      "If all but one fold, that guest takes the Pot with no Accusations. Otherwise the best unaccused Hand wins (split if tied or all accused; odd Chip in seat order from the Deal's first actor).",
      "Ranking: Safe guests first (in order made Safe; same Pot: more Chips before Gift), then table guests by Chips, then Out guests (last Out, then more Chips at Deal start), then leavers.",
      "Odd Gift Chips go one each in seat order after the Safe or leaving guest; leavers' Chips also become a Gift. Ends at 1 or 0 table guests, or 10 Deals (never replayed).",
    ],
    limits: [
      "Deals: 10 max; 4 raises per betting pass.",
      "Betting turn: 20 s (5 s Grace if absent, missed → fold). Accusation: 20 s (missed → none).",
    ],
  },
  translations: MATCH_TRANSLATIONS["the-masked-table"],
  explainer: {
    video: "masked-table",
    durationSeconds: 56,
    script: {
      en: "Three to six guests play up to ten Deals starting with sixty Chips each, racing to reach the Target chip count. Everyone at the table antes one Chip, setting the cap at the smallest stack. Two Table cards turn up, then two more, with betting in seat order and no checking. Before showdown, everyone still in may seal one Accusation naming a Hand rank and number. Every exact match drops to last, and the best unaccused Hand takes the Pot. Reach the Target after a Pot to keep it and leave Safe, splitting Chips above it as a Gift around the table. Zero Chips puts you Out with no comeback, and a leaver's Chips become a Gift too. The match ends when one or no guest remains or after ten Deals. Final Ranking orders Safe guests first, then table guests by Chips, then Out guests — last out highest — and leavers last.",
      ar: "يلعب من ثلاثة إلى ستة ضيوف حتى عشر توزيعات، ولكل منهم ستون رقاقة، في سباق إلى الهدف. على الجميع رهان دخول برقاقة واحدة، والسقف أصغر رصيد. تُكشف ورقتا طاولة ثم ورقتان، والرهان بترتيب المقاعد بلا تمرير. قبل المواجهة، يختم كل من بقي اتهامًا واحدًا برتبة يد ورقمها. كل مطابقة تامة تهبط إلى الأخير، وأفضل يد غير متهمة تأخذ الكومة. من يبلغ الهدف بعد كومة يغادر آمنًا به، وما فوقه هدية لمن حول الطاولة. ومن نفدت رقائقه خرج بلا عودة، ورقائق المغادر هدية أيضًا. تنتهي المباراة حين يبقى ضيف واحد أو لا أحد، أو بعد عشر توزيعات. ثم الترتيب: الآمنون أولًا، فمن على الطاولة برقائقهم، فالخارجون وأعلاهم آخرهم خروجًا، ثم المغادرون.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 11, text: "Three to six guests play up to ten Deals starting with sixty Chips each, racing to reach the Target chip count." },
        { startSeconds: 11, endSeconds: 24, text: "Everyone at the table antes one Chip, setting the cap at the smallest stack. Two Table cards turn up, then two more, with betting in seat order and no checking." },
        { startSeconds: 24, endSeconds: 35, text: "Before showdown, everyone still in may seal one Accusation naming a Hand rank and number. Every exact match drops to last, and the best unaccused Hand takes the Pot." },
        { startSeconds: 35, endSeconds: 47, text: "Reach the Target after a Pot to keep it and leave Safe, splitting Chips above it as a Gift around the table. Zero Chips puts you Out with no comeback, and a leaver's Chips become a Gift too." },
        { startSeconds: 47, endSeconds: 56, text: "The match ends when one or no guest remains or after ten Deals. Final Ranking orders Safe guests first, then table guests by Chips, then Out guests — last out highest — and leavers last." },
      ],
      ar: [
        { startSeconds: 0, endSeconds: 11, text: "يلعب من ثلاثة إلى ستة ضيوف حتى عشر توزيعات، ولكل منهم ستون رقاقة، في سباق إلى الهدف." },
        { startSeconds: 11, endSeconds: 24, text: "على الجميع رهان دخول برقاقة واحدة، والسقف أصغر رصيد. تُكشف ورقتا طاولة ثم ورقتان، والرهان بترتيب المقاعد بلا تمرير." },
        { startSeconds: 24, endSeconds: 35, text: "قبل المواجهة، يختم كل من بقي اتهامًا واحدًا برتبة يد ورقمها. كل مطابقة تامة تهبط إلى الأخير، وأفضل يد غير متهمة تأخذ الكومة." },
        { startSeconds: 35, endSeconds: 47, text: "من يبلغ الهدف بعد كومة يغادر آمنًا به، وما فوقه هدية لمن حول الطاولة. ومن نفدت رقائقه خرج بلا عودة، ورقائق المغادر هدية أيضًا." },
        { startSeconds: 47, endSeconds: 56, text: "تنتهي المباراة حين يبقى ضيف واحد أو لا أحد، أو بعد عشر توزيعات. ثم الترتيب: الآمنون أولًا، فمن على الطاولة برقائقهم، فالخارجون وأعلاهم آخرهم خروجًا، ثم المغادرون." },
      ],
    },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...MASKED_TABLE_SETTINGS,
};
