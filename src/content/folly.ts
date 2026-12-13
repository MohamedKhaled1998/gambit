import type { CaptionCue, FollyDef } from "../shared/types";
import { FOLLY_SETTINGS } from "../engine/folly/boards";
import { MATCH_TRANSLATIONS } from "./translations";

const EN: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 7, text: "Sixteen blocks stand on four Plinths: Capstones numbered two to seven, and Bricks marked plus, minus, or times." },
  { startSeconds: 7, endSeconds: 14, text: "A valid tower is one whole stack: a Capstone on top, only Bricks below, matching the Commission's height and number." },
  { startSeconds: 14, endSeconds: 22, text: "Read a tower from the top down, multiplying before adding or subtracting. A move lifts top blocks onto another Plinth, or flips top blocks in place." },
  { startSeconds: 22, endSeconds: 29, text: "For each Commission, pledge one to nine moves. The first Pledge starts the thirty-second Undercut, where only a strictly lower Pledge counts." },
  { startSeconds: 29, endSeconds: 39, text: "Suppose the Commission is twenty-five, four high. One stack tops times three, plus seven; another holds two, plus two. One guest pledges three; the other undercuts with two." },
  { startSeconds: 39, endSeconds: 49, text: "The lowest Pledge is the Mason, building live with Undo and Done: lift times three, plus seven onto two, plus two, then flip the top three to make twenty-five." },
  { startSeconds: 49, endSeconds: 58, text: "Stand the tower for one Laurel, or two from the Undercut; fall short and lose them. First to three Laurels wins, or most after eight builds; ties replay." },
];

const AR: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 7, text: "تقف 16 كتلة على 4 قواعد: أحجار الذروة بأرقام من 2 إلى 7، وطوب بإشارات الجمع والطرح والضرب." },
  { startSeconds: 7, endSeconds: 14, text: "البرج الصحيح عمود كامل: حجر الذروة في أعلاه، والطوب تحته، ويطابق ارتفاع التكليف وعدده." },
  { startSeconds: 14, endSeconds: 22, text: "اقرأ البرج من الأعلى إلى الأسفل، مع تقديم الضرب قبل الجمع والطرح. والنقلة ترفع أعلى الكتل إلى قاعدة أخرى، أو تقلبها في مكانها." },
  { startSeconds: 22, endSeconds: 29, text: "في كل تكليف تعهّدْ من 1 إلى 9 نقلات. التعهّد الأول يفتح المناقصة لمدّة 30 ثانية، ولا يُقبل فيها إلا تعهّد أقلّ." },
  { startSeconds: 29, endSeconds: 39, text: "لنفترض أن التكليف هو 25 بارتفاع 4. عمود في أعلاه ⁦×3⁩ ثم ⁦+7⁩، وآخر فيه ⁦2⁩ ثم ⁦+2⁩. يتعهّد ضيف بـ 3، ويدخل الآخر المناقصة بـ 2." },
  { startSeconds: 39, endSeconds: 49, text: "أقلّ تعهّد يصبح البنّاء ويبني أمام الجميع: ارفع ⁦×3 +7⁩ فوق ⁦2 +2⁩، ثم اقلب أعلى ثلاث كتل ليقوم البرج ⁦2 +7 ×3 +2 = 25⁩." },
  { startSeconds: 49, endSeconds: 58, text: "البرج القائم يمنح ورقة غار واحدة، أو ورقتين من المناقصة، والإخفاق يخسرهما. الأول إلى 3 من أوراق الغار يفوز، أو الأكثر بعد 8 تكليفات، وتُكشف طريقة الدار في الختام." },
];

const join = (cues: CaptionCue[]) => cues.map((c) => c.text).join(" ");

/** The Folly: two guests pledge how few moves they need to build the Commission's tower, and the lowest Pledge builds it live. */
export const THE_FOLLY: FollyDef = {
  id: "the-folly",
  name: "The Folly",
  type: "folly",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Pledge how few moves you need to build the Commission's tower, and undercut your rival. The lowest Pledge builds it live; first to 3 Laurels wins.",
  rulesCard: {
    goal: "Reach 3 Laurels first by pledging fewer moves than your rival and building the Commission's tower live.",
    play: [
      "4 Plinths hold 16 blocks: 4 Capstones (2 to 7, no sign) and 12 Bricks (+n, −n, ×n). The board carries over between Commissions.",
      "A valid tower is one whole stack: a Capstone on top, only Bricks below, matching the Commission's height and number (× before + and −).",
      "A move lifts the top 1+ blocks onto another stack or empty Plinth, or flips the top 2+ in place. Only the Mason moves blocks.",
      "Pledge 1 to 9 moves. The first Pledge starts the 30 s Undercut, where only a strictly lower Pledge counts. One Pledge each.",
      "The lowest Pledge makes you the Mason, who builds live on the real board with Undo and Reset, then taps Done.",
    ],
    win: [
      "A standing tower in at most your Pledge wins +1 Laurel; falling short loses −1. A Pledge made in the Undercut wins or loses ±2.",
      "First to 3 Laurels wins, or more Laurels after 8 Commissions with a Mason. Equal Laurels tie and are replayed on a fresh board.",
    ],
    limits: [
      "Opening window: 90 s (no Pledge skips the Commission). Undercut: 30 s. Build: 90 s (an absent Mason's build runs out).",
      "3 skipped Commissions in a row, or an unmakable Commission, ends the match at once. Laurels may go below 0.",
    ],
  },
  translations: MATCH_TRANSLATIONS["the-folly"],
  explainer: {
    video: "folly",
    durationSeconds: 58,
    script: { en: join(EN), ar: join(AR) },
    captions: { en: EN, ar: AR },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...FOLLY_SETTINGS,
};
