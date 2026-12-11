import type { MaskedHandDef } from "../shared/types";
import { MASKED_HAND_SETTINGS, MASKED_TABLE_SETTINGS } from "../engine/masked-hand/deal";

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
  translations: {
    ar: {
      name: "اليد المقنّعة",
      rulesSummary: "كوّن أفضل يد من خمس أوراق من ورقتين مخفيتين وأربع أوراق طاولة، وراهن بلا تمرير، واختم اتهامًا واحدًا. من يملك أكثر الرقائق بعد 7 توزيعات يفوز.",
      rulesCard: {
        goal: "أنهِ 7 توزيعات برقائق أكثر من خصمك، أو اتركه عاجزًا عن دفع رهان الدخول.",
        play: [
          "40 ورقة (من 1 إلى 10، أربع من كل رقم، بلا أشكال). يدك هي أفضل 5 أوراق من 6 (ورقتان مخفيتان وأربع أوراق طاولة).",
          "رتب الأيدي: أربع متشابهة، ثلاثية وزوج، تسلسل (أعلاه من 5 إلى 10، بلا التفاف)، ثلاث متشابهة، زوجان، زوج، أعلى ورقة.",
          "يتناوب أول من يتصرف في كل توزيعة. يدفع الضيفان رهان دخول قدره رقاقة واحدة (ويبدأ كل منهما بـ 60)؛ تُكشف ورقتا طاولة، ثم مرحلة رهان (الحد الأدنى 1)، ثم تُكشف ورقتان أخريان، ثم رهان (الحد الأدنى 2). لا تمرير؛ والسقف هو أصغر رصيد بعد رهان الدخول.",
          "قبل المواجهة، يجوز لكل ضيف أن يختم اتهامًا واحدًا يسمّي فيه رتبة ورقمًا. الزوج أو الثلاث أو الأربع المتشابهة: الرقم المتكرر؛ الزوجان: الزوج الأعلى؛ ثلاثية وزوج: الثلاثية؛ تسلسل: أعلى رقم؛ أعلى ورقة: أعلى ورقة.",
          "أي مطابقة تامة، ولو ليدك أنت، تهبط إلى الأخير (والخطأ لا يكلّف شيئًا).",
        ],
        win: [
          "طيّ أحد الضيفين يمنح الكومة للآخر فورًا، بلا اتهامات ولا مواجهة.",
          "في المواجهة، تأخذ الكومة أفضل يد غير متهمة (رتبة اليد ثم أرقامها ثم الأوراق المخفية؛ وتُقسّم الكومة عند التعادل أو إذا اتُّهمت كل الأيدي، وتذهب الرقاقة الفردية إلى ثاني من يتصرف).",
          "من يملك أكثر الرقائق بعد 7 توزيعات يفوز (أو إذا عجز خصمه عن رهان الدخول)؛ وتساوي الرقائق تعادل وتُعاد.",
        ],
        limits: [
          "التوزيعات: 7 كحد أقصى؛ 4 رفعات في كل مرحلة رهان.",
          "دور الرهان: 20 ثانية (إن فات الوقت: طيّ). الاتهام: 20 ثانية (إن فات الوقت: لا اتهام).",
        ],
      },
    },
  },
  explainer: {
    video: "masked-hand",
    durationSeconds: 55,
    script: {
      en: "Play up to seven Deals starting with sixty Chips each. Make the best five-card Hand from your two Hidden cards and four Table cards. Both ante one Chip, capped at the smaller stack. Two Table cards turn up for the first betting pass, then two more for the second, with no checking and up to four raises. Folding wins the Pot at once. Before showdown, each guest may seal one Accusation naming a Hand rank and number. Any exact match, even your own, drops below every unaccused Hand; a miss costs nothing. At showdown, the best unaccused Hand takes the Pot. If all Hands are accused or tied through hidden cards, the Pot splits. Hold more Chips after seven Deals to win, or leave your rival unable to ante. Equal Chips ties and is replayed.",
      ar: "العب حتى سبع توزيعات، يبدأ فيها كل ضيف بستين رقاقة. كوّن أفضل يد من خمس أوراق من ورقتيك المخفيتين وأوراق الطاولة الأربع. يدفع الضيفان رهان دخول قدره رقاقة واحدة، والسقف هو الرصيد الأصغر. تُكشف ورقتا طاولة لمرحلة الرهان الأولى، ثم ورقتان أخريان للثانية، بلا تمرير وبما لا يزيد على أربع رفعات. والطيّ يمنح الكومة فورًا. قبل المواجهة، يجوز لكل ضيف أن يختم اتهامًا واحدًا يسمّي فيه رتبة اليد ورقمها. وكل مطابقة تامة، ولو ليدك أنت، تهبط دون كل يد غير متهمة؛ والخطأ لا يكلّف شيئًا. في المواجهة، تأخذ الكومة أفضل يد غير متهمة. وإذا اتُّهمت كل الأيدي أو تعادلت بالأوراق المخفية، قُسّمت الكومة. من يملك رقائق أكثر بعد سبع توزيعات يفوز، أو يترك خصمه عاجزًا عن رهان الدخول. وتساوي الرقائق تعادل تُعاد معه المباراة.",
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
        { startSeconds: 0, endSeconds: 11, text: "العب حتى سبع توزيعات، يبدأ فيها كل ضيف بستين رقاقة. كوّن أفضل يد من خمس أوراق من ورقتيك المخفيتين وأوراق الطاولة الأربع." },
        { startSeconds: 11, endSeconds: 24, text: "يدفع الضيفان رهان دخول قدره رقاقة واحدة، والسقف هو الرصيد الأصغر. تُكشف ورقتا طاولة لمرحلة الرهان الأولى، ثم ورقتان أخريان للثانية، بلا تمرير وبما لا يزيد على أربع رفعات. والطيّ يمنح الكومة فورًا." },
        { startSeconds: 24, endSeconds: 36, text: "قبل المواجهة، يجوز لكل ضيف أن يختم اتهامًا واحدًا يسمّي فيه رتبة اليد ورقمها. وكل مطابقة تامة، ولو ليدك أنت، تهبط دون كل يد غير متهمة؛ والخطأ لا يكلّف شيئًا." },
        { startSeconds: 36, endSeconds: 46, text: "في المواجهة، تأخذ الكومة أفضل يد غير متهمة. وإذا اتُّهمت كل الأيدي أو تعادلت بالأوراق المخفية، قُسّمت الكومة." },
        { startSeconds: 46, endSeconds: 55, text: "من يملك رقائق أكثر بعد سبع توزيعات يفوز، أو يترك خصمه عاجزًا عن رهان الدخول. وتساوي الرقائق تعادل تُعاد معه المباراة." },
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
  translations: {
    ar: {
      name: "الطاولة المقنّعة",
      rulesSummary: "العب اليد المقنّعة مع ثلاثة إلى ستة ضيوف. ابلغ الهدف لتصير آمنًا، وأرسل ما فوقه من رقائق هدية؛ ولا تنهِ في المركز الأخير.",
      rulesCard: {
        goal: "ابلغ عدد الرقائق المطلوب، أي الهدف، لتصير آمنًا، ولا تنهِ في المركز الأخير على الطاولة.",
        play: [
          "من 3 إلى 6 ضيوف، لكل منهم 60 رقاقة، واللعب بـ 40 ورقة (من 1 إلى 10، أربع من كل رقم، بلا أشكال). يدك هي أفضل 5 أوراق من 6 (ورقتان مخفيتان وأربع أوراق طاولة).",
          "رتب الأيدي: أربع متشابهة، ثلاثية وزوج، تسلسل (أعلاه من 5 إلى 10، بلا التفاف)، ثلاث متشابهة، زوجان، زوج، أعلى ورقة.",
          "يدفع كل من على الطاولة رهان دخول قدره رقاقة واحدة؛ تُكشف ورقتا طاولة، ثم يراهن الجميع بترتيب المقاعد (الحد الأدنى 1)، ثم تُكشف ورقتان أخريان ويُراهَن مجددًا (الحد الأدنى 2). لا تمرير؛ والسقف هو أصغر رصيد بين المشاركين في التوزيعة بعد رهان الدخول.",
          "قبل المواجهة، يجوز لكل ضيف أن يختم اتهامًا واحدًا (بقاعدة الرتبة والرقم نفسها في اليد المقنّعة): أي مطابقة تامة، ولو ليدك، تهبط إلى الأخير.",
          "الهدف: 90 لثلاثة ضيوف، و80 لأربعة، و75 لخمسة، و72 لستة. من يبلغه بعد كومة يحتفظ بالهدف ويغادر آمنًا؛ وما فوقه من رقائق يصير هدية تُقسّم على من بقي على الطاولة.",
          "العجز عن دفع رهان الدخول (رقاقة واحدة): خارج الطاولة، بلا عودة.",
        ],
        win: [
          "إذا طوى الجميع إلا ضيفًا واحدًا، أخذ هذا الضيف الكومة بلا اتهامات. وإلا فأفضل يد غير متهمة تفوز (وتُقسّم عند التعادل أو اتهام كل الأيدي؛ والرقاقة الفردية بترتيب المقاعد ابتداءً من أول من يتصرف في التوزيعة).",
          "الترتيب: الآمنون أولًا (بحسب ترتيب أمانهم؛ وفي الكومة نفسها من له رقائق أكثر قبل الهدية)، ثم ضيوف الطاولة بحسب الرقائق، ثم الخارجون (من خرج أخيرًا، ثم الأكثر رقائق عند بدء التوزيعة)، ثم المغادرون.",
          "رقائق الهدية الفردية تُوزّع واحدة لكل ضيف بترتيب المقاعد بعد الضيف الآمن أو المغادر؛ ورقائق المغادرين تصير هدية أيضًا. تنتهي المباراة عند بقاء ضيف واحد أو لا أحد على الطاولة، أو بعد 10 توزيعات (ولا تُعاد أبدًا).",
        ],
        limits: [
          "التوزيعات: 10 كحد أقصى؛ 4 رفعات في كل مرحلة رهان.",
          "دور الرهان: 20 ثانية (مع مهلة 5 ثوانٍ إن كان الضيف غائبًا؛ وإن فات الوقت: طيّ). الاتهام: 20 ثانية (إن فات الوقت: لا اتهام).",
        ],
      },
    },
  },
  explainer: {
    video: "masked-table",
    durationSeconds: 56,
    script: {
      en: "Three to six guests play up to ten Deals starting with sixty Chips each, racing to reach the Target chip count. Everyone at the table antes one Chip, setting the cap at the smallest stack. Two Table cards turn up, then two more, with betting in seat order and no checking. Before showdown, everyone still in may seal one Accusation naming a Hand rank and number. Every exact match drops to last, and the best unaccused Hand takes the Pot. Reach the Target after a Pot to keep it and leave Safe, splitting Chips above it as a Gift around the table. Zero Chips puts you Out with no comeback, and a leaver's Chips become a Gift too. The match ends when one or no guest remains or after ten Deals. Final Ranking orders Safe guests first, then table guests by Chips, then Out guests — last out highest — and leavers last.",
      ar: "يلعب من ثلاثة إلى ستة ضيوف حتى عشر توزيعات، يبدأ كل منهم بستين رقاقة، في سباق إلى بلوغ الهدف من الرقائق. يدفع كل من على الطاولة رهان دخول قدره رقاقة واحدة، فيكون السقف أصغر رصيد. تُكشف ورقتا طاولة، ثم ورقتان أخريان، والرهان بترتيب المقاعد وبلا تمرير. قبل المواجهة، يجوز لكل من بقي في التوزيعة أن يختم اتهامًا واحدًا يسمّي فيه رتبة اليد ورقمها. كل مطابقة تامة تهبط إلى الأخير، وتأخذ الكومة أفضل يد غير متهمة. من يبلغ الهدف بعد كومة يحتفظ به ويغادر آمنًا، وتُقسّم الرقائق التي فوقه هدية على من حول الطاولة. ومن نفدت رقائقه خرج من الطاولة بلا عودة، ورقائق المغادر تصير هدية أيضًا. تنتهي المباراة حين يبقى ضيف واحد أو لا يبقى أحد، أو بعد عشر توزيعات. ويقدّم الترتيب الأخير الآمنين أولًا، ثم ضيوف الطاولة بحسب رقائقهم، ثم الخارجين وأعلاهم من خرج أخيرًا، ثم المغادرين.",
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
        { startSeconds: 0, endSeconds: 11, text: "يلعب من ثلاثة إلى ستة ضيوف حتى عشر توزيعات، يبدأ كل منهم بستين رقاقة، في سباق إلى بلوغ الهدف من الرقائق." },
        { startSeconds: 11, endSeconds: 24, text: "يدفع كل من على الطاولة رهان دخول قدره رقاقة واحدة، فيكون السقف أصغر رصيد. تُكشف ورقتا طاولة، ثم ورقتان أخريان، والرهان بترتيب المقاعد وبلا تمرير." },
        { startSeconds: 24, endSeconds: 35, text: "قبل المواجهة، يجوز لكل من بقي في التوزيعة أن يختم اتهامًا واحدًا يسمّي فيه رتبة اليد ورقمها. كل مطابقة تامة تهبط إلى الأخير، وتأخذ الكومة أفضل يد غير متهمة." },
        { startSeconds: 35, endSeconds: 47, text: "من يبلغ الهدف بعد كومة يحتفظ به ويغادر آمنًا، وتُقسّم الرقائق التي فوقه هدية على من حول الطاولة. ومن نفدت رقائقه خرج من الطاولة بلا عودة، ورقائق المغادر تصير هدية أيضًا." },
        { startSeconds: 47, endSeconds: 56, text: "تنتهي المباراة حين يبقى ضيف واحد أو لا يبقى أحد، أو بعد عشر توزيعات. ويقدّم الترتيب الأخير الآمنين أولًا، ثم ضيوف الطاولة بحسب رقائقهم، ثم الخارجين وأعلاهم من خرج أخيرًا، ثم المغادرين." },
      ],
    },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...MASKED_TABLE_SETTINGS,
};
