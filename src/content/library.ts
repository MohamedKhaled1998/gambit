import type { CipherDef, MatchDef } from "../shared/types";
import { THE_MASKED_HAND, THE_MASKED_TABLE } from "./masked-hand";
import { THE_QUADRILLE } from "./quadrille";
import { THE_CAVALCADE, THE_PAGEANT } from "./pageant";
import { THE_LANTERNS } from "./lanterns";
import { THE_CANDLELIT_VIGIL, THE_VIGIL } from "./vigil";
import { THE_WEAVE } from "./weave";

/** The Cipher: each guest builds a secret equation of nine tiles, then they guess each other's. */
export const THE_CIPHER: CipherDef = {
  id: "the-cipher",
  name: "The Cipher",
  type: "cipher",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Build a hidden 9-tile Secret, then both guess at once each Turn. Be the only guest to crack your rival's Secret to win.",
  rulesCard: {
    goal: "Crack your rival's 9-tile Secret before they crack yours.",
    play: [
      "Build a valid 9-tile Secret (0–9 + − × ÷ ^ =): one =, equal sides, no adjacent or edge operators, no leading zeros, exact ÷, and no 0^0.",
      "Order of operations: ^ first (right to left), then × and ÷, then + and −.",
      "Each Turn, both guests submit a 9-tile Guess (need not be valid); both are revealed together.",
      "Clues: Green ✓ right place, Yellow ↔ elsewhere, Red ✕ not in it (repeated tiles never overstate).",
    ],
    win: [
      "Be the only guest to match your rival's Secret on a Turn.",
      "If both match on the same Turn, the match ties and is replayed with fresh Secrets.",
    ],
    limits: [
      "Secret: 5 min (missed → random valid Secret).",
      "Turn: 5 min, unlimited Turns (missed → empty row with no Clues).",
    ],
  },
  translations: {
    ar: {
      name: "الشيفرة",
      rulesSummary: "ابنِ سرًّا مخفيًا من 9 بلاطات، ثم يخمّن الضيفان معًا في كل دور. من ينفرد بكشف سرّ خصمه يفوز.",
      rulesCard: {
        goal: "اكشف سرّ خصمك المؤلف من 9 بلاطات قبل أن يكشف سرّك.",
        play: [
          "ابنِ سرًّا صحيحًا من 9 بلاطات (\u20660–9 + − × ÷ ^ =\u2069): علامة \u2066=\u2069 واحدة، وطرفان متساويان، ولا عمليتان متجاورتان ولا عملية على الحافة، ولا عدد يبدأ بصفر، وقسمة تامة، ولا \u20660^0\u2069.",
          "ترتيب العمليات: \u2066^\u2069 أولًا وتُحسب من نهاية المعادلة إلى بدايتها، ثم \u2066×\u2069 و\u2066÷\u2069، ثم \u2066+\u2069 و\u2066−\u2069.",
          "في كل دور يقدّم الضيفان تخمينًا من 9 بلاطات (لا يشترط أن يكون صحيحًا)، ويُكشف التخمينان معًا.",
          "الإشارات: أخضر ✓ المكان صحيح، أصفر ↔ في مكان آخر، أحمر ✕ غير موجودة (والبلاطة المكررة لا تُحتسب أكثر من عدد مرات ورودها في السرّ).",
        ],
        win: [
          "انفرد بمطابقة سرّ خصمك في دور ما.",
          "إن تطابق السرّان في الدور نفسه، تنتهي المباراة بالتعادل وتُعاد بأسرار جديدة.",
        ],
        limits: [
          "السرّ: 5 دقائق (إن فات الوقت: سرّ صحيح عشوائي).",
          "الدور: 5 دقائق، وعدد الأدوار غير محدود (إن فات الوقت: صف فارغ بلا إشارات).",
        ],
      },
    },
  },
  explainer: {
    video: "cipher",
    durationSeconds: 48,
    script: {
      en: "Build a hidden nine-tile Secret from digits zero to nine and six operators, with one equals sign. Both sides must match, with no leading zeros, no adjacent or edge operators, exact division, and no zero to the zero. Each Turn, both guests submit a nine-tile Guess at once, and both are revealed together. Green means right place, yellow means elsewhere, and red means no more copies in the Secret. Be the only guest to crack your rival's Secret to win. A tie is replayed with fresh Secrets.",
      ar: "ابنِ سرًّا مخفيًا من تسع بلاطات، من الأرقام صفر إلى تسعة وست عمليات حسابية، مع علامة مساواة واحدة. يجب أن يتساوى الطرفان، فلا عدد يبدأ بصفر، ولا عمليتان متجاورتان، ولا عملية على الحافة، والقسمة تامة، ولا صفر مرفوعًا إلى الصفر. في كل دور يقدّم الضيفان تخمينًا من تسع بلاطات في وقت واحد، ويُكشف التخمينان معًا. الأخضر يعني أن المكان صحيح، والأصفر أنها في مكان آخر، والأحمر أنه لم تبقَ منها نسخة في السرّ. من ينفرد بكشف سرّ خصمه يفوز. وإن تعادلا أُعيدت المباراة بأسرار جديدة.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 10, text: "Build a hidden nine-tile Secret from digits zero to nine and six operators, with one equals sign." },
        { startSeconds: 10, endSeconds: 22, text: "Both sides must match, with no leading zeros, no adjacent or edge operators, exact division, and no zero to the zero." },
        { startSeconds: 22, endSeconds: 34, text: "Each Turn, both guests submit a nine-tile Guess at once, and both are revealed together." },
        { startSeconds: 34, endSeconds: 42, text: "Green means right place, yellow means elsewhere, and red means no more copies in the Secret." },
        { startSeconds: 42, endSeconds: 48, text: "Be the only guest to crack your rival's Secret to win. A tie is replayed with fresh Secrets." },
      ],
      ar: [
        { startSeconds: 0, endSeconds: 10, text: "ابنِ سرًّا مخفيًا من تسع بلاطات، من الأرقام صفر إلى تسعة وست عمليات حسابية، مع علامة مساواة واحدة." },
        { startSeconds: 10, endSeconds: 22, text: "يجب أن يتساوى الطرفان، فلا عدد يبدأ بصفر، ولا عمليتان متجاورتان، ولا عملية على الحافة، والقسمة تامة، ولا صفر مرفوعًا إلى الصفر." },
        { startSeconds: 22, endSeconds: 34, text: "في كل دور يقدّم الضيفان تخمينًا من تسع بلاطات في وقت واحد، ويُكشف التخمينان معًا." },
        { startSeconds: 34, endSeconds: 42, text: "الأخضر يعني أن المكان صحيح، والأصفر أنها في مكان آخر، والأحمر أنه لم تبقَ منها نسخة في السرّ." },
        { startSeconds: 42, endSeconds: 48, text: "من ينفرد بكشف سرّ خصمه يفوز. وإن تعادلا أُعيدت المباراة بأسرار جديدة." },
      ],
    },
  },
  thinkSeconds: { first: 90, later: 30 },
  tiles: [..."0123456789", "+", "−", "×", "÷", "^", "="],
  secretLength: 9,
  secretSeconds: 300,
  turnSeconds: 300,
};

/** Every match the game can draw. */
export const LIBRARY: readonly MatchDef[] = [THE_CIPHER, THE_WEAVE, THE_QUADRILLE, THE_VIGIL, THE_MASKED_HAND, THE_MASKED_TABLE, THE_CANDLELIT_VIGIL, THE_LANTERNS, THE_PAGEANT, THE_CAVALCADE];
