import type { CaptionCue, FollyDef } from "../shared/types";
import { FOLLIES_SETTINGS, FOLLY_SETTINGS } from "../engine/folly/boards";
import { MATCH_TRANSLATIONS } from "./translations";

const EN: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 7.7, text: "Sixteen blocks stand on four Plinths: Capstones numbered two to seven, and Bricks marked plus, minus, or times." },
  { startSeconds: 7.7, endSeconds: 12.7, text: "Read a tower from the top down, multiplying before adding or subtracting." },
  { startSeconds: 12.7, endSeconds: 20.2, text: "A valid tower is one whole stack: a Capstone on top, only Bricks below, matching the Commission's height and number." },
  { startSeconds: 20.2, endSeconds: 25.1, text: "A move lifts top blocks onto another Plinth, or flips top blocks in place." },
  { startSeconds: 25.1, endSeconds: 34.1, text: "For each Commission, pledge one to nine moves. The first Pledge starts the thirty-second Undercut, where only a strictly lower Pledge counts." },
  { startSeconds: 34.1, endSeconds: 47.5, text: "Suppose the Commission is twenty-five, four high. One stack tops times three, plus seven; another holds two, plus two. One guest pledges three; the other undercuts with two." },
  { startSeconds: 47.5, endSeconds: 58.6, text: "The lowest Pledge is the Mason, building live with Undo and Submit tower: lift times three, plus seven onto two, plus two, then flip the top three to make twenty-five." },
  { startSeconds: 58.6, endSeconds: 71, text: "Stand the tower for one Laurel, or two from the Undercut; fall short and lose them. First to three Laurels wins, or most after eight builds; ties replay." },
];

const AR: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 7.7, text: "تقف 16 كتلة على 4 قواعد: أحجار الذروة بأرقام من 2 إلى 7، وطوب بإشارات الجمع والطرح والضرب." },
  { startSeconds: 7.7, endSeconds: 12.7, text: "اقرأ البرج من الأعلى إلى الأسفل، مع تقديم الضرب قبل الجمع والطرح." },
  { startSeconds: 12.7, endSeconds: 20.2, text: "البرج الصحيح عمود كامل: حجر الذروة في أعلاه، والطوب تحته، ويطابق ارتفاع التكليف وعدده." },
  { startSeconds: 20.2, endSeconds: 25.1, text: "النقلة ترفع أعلى الكتل إلى قاعدة أخرى، أو تقلبها في مكانها." },
  { startSeconds: 25.1, endSeconds: 34.1, text: "في كل تكليف تعهّدْ من 1 إلى 9 نقلات. التعهّد الأول يفتح المناقصة لمدّة 30 ثانية، ولا يُقبل فيها إلا تعهّد أقلّ." },
  { startSeconds: 34.1, endSeconds: 47.5, text: "لنفترض أن التكليف هو 25 بارتفاع 4. عمود في أعلاه ⁦×3⁩ ثم ⁦+7⁩، وآخر فيه ⁦2⁩ ثم ⁦+2⁩. يتعهّد ضيف بـ 3، ويدخل الآخر المناقصة بـ 2." },
  { startSeconds: 47.5, endSeconds: 58.6, text: "أقلّ تعهّد يصبح البنّاء ويبني أمام الجميع: ارفع ⁦×3 +7⁩ فوق ⁦2 +2⁩، ثم اقلب أعلى ثلاث كتل ليقوم البرج ⁦2 +7 ×3 +2 = 25⁩." },
  { startSeconds: 58.6, endSeconds: 71, text: "البرج القائم يمنح ورقة غار واحدة، أو ورقتين من المناقصة، والإخفاق يخسرهما. الأول إلى 3 من أوراق الغار يفوز، أو الأكثر بعد 8 تكليفات، وتُكشف طريقة الدار في الختام." },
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
      "The lowest Pledge makes you the Mason, who builds live on the real board with Undo and Reset, then taps Submit tower.",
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
    durationSeconds: 71,
    script: { en: join(EN), ar: join(AR) },
    captions: { en: EN, ar: AR },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...FOLLY_SETTINGS,
};

const FOLLIES_EN: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 7.8, text: EN[0]!.text },
  { startSeconds: 7.8, endSeconds: 12.9, text: EN[1]!.text },
  { startSeconds: 12.9, endSeconds: 20.5, text: EN[2]!.text },
  { startSeconds: 20.5, endSeconds: 25.4, text: EN[3]!.text },
  { startSeconds: 25.4, endSeconds: 36.4, text: "Three to six guests round one table pledge one to nine moves. The first Pledge starts the thirty-second Undercut, ending once everyone here has pledged or lowest is one." },
  { startSeconds: 36.4, endSeconds: 46.7, text: "Suppose the Commission is twenty-five, four high. One guest pledges four; another undercuts with three, and a third with two. The fourth lets it stand." },
  { startSeconds: 46.7, endSeconds: 60.9, text: "The lowest Pledge is the Mason, building live with Undo and Submit tower: lift times three, plus seven onto two, plus two, then flip the top three. An absent Mason gets a five-second Grace." },
  { startSeconds: 60.9, endSeconds: 74, text: "Stand the tower for one Laurel, or two from the Undercut; fall short and lose them. First to five Laurels wins, or ten builds end it, ranked by Laurels then towers stood." },
];

const FOLLIES_AR: CaptionCue[] = [
  { startSeconds: 0, endSeconds: 7.8, text: AR[0]!.text },
  { startSeconds: 7.8, endSeconds: 12.9, text: AR[1]!.text },
  { startSeconds: 12.9, endSeconds: 20.5, text: AR[2]!.text },
  { startSeconds: 20.5, endSeconds: 25.4, text: AR[3]!.text },
  { startSeconds: 25.4, endSeconds: 36.4, text: "من 3 إلى 6 ضيوف حول طاولة واحدة يتعهّدون من 1 إلى 9 نقلات. التعهّد الأول يفتح المناقصة لمدّة 30 ثانية، وتنتهي حين يتعهّد كل الحاضرين أو يبلغ أقلّ تعهّد 1." },
  { startSeconds: 36.4, endSeconds: 46.7, text: "لنفترض أن التكليف هو 25 بارتفاع 4. يتعهّد ضيف بـ 4، ويناقصه ثانٍ بـ 3، وثالث بـ 2، ويتركه الرابع." },
  { startSeconds: 46.7, endSeconds: 60.9, text: "أقلّ تعهّد يصبح البنّاء ويبني أمام الجميع: ارفع ⁦×3 +7⁩ فوق ⁦2 +2⁩، ثم اقلب أعلى ثلاث كتل. والبنّاء الغائب ينال مهلة 5 ثوانٍ." },
  { startSeconds: 60.9, endSeconds: 74, text: "البرج القائم يمنح ورقة غار، أو ورقتين من المناقصة، والإخفاق يخسرهما. الأول إلى 5 من أوراق الغار يفوز، أو تنتهي بعد 10 أبراج، والترتيب بأوراق الغار ثم الأبراج القائمة، وتُكشف طريقة الدار في الختام." },
];

/** The Follies: three to six guests round one table pledge how few moves they need to build the Commission's tower, and the lowest Pledge builds it live. */
export const THE_FOLLIES: FollyDef = {
  id: "the-follies",
  name: "The Follies",
  type: "folly",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary:
    "Pledge against the whole table how few moves you need to build the Commission's tower. The lowest Pledge builds it live; first to 5 Laurels wins.",
  rulesCard: {
    goal: "Reach 5 Laurels first by pledging fewer moves than the table and building the Commission's tower live.",
    play: [
      "3 to 6 guests round one table. 4 Plinths hold 16 blocks: 4 Capstones (2 to 7, no sign) and 12 Bricks (+n, −n, ×n). The board carries over.",
      THE_FOLLY.rulesCard.play[1]!,
      THE_FOLLY.rulesCard.play[2]!,
      "Pledge 1 to 9 moves. The first Pledge starts the 30 s Undercut, where any unpledged guest may pledge strictly lower. One Pledge each.",
      "The lowest Pledge makes its guest the Mason, who builds live on the real board with Undo and Reset, then taps Submit tower.",
    ],
    win: [
      THE_FOLLY.rulesCard.win[0]!,
      "First to 5 Laurels wins, or play ends after 10 Commissions with a Mason.",
      "Ranking: more Laurels, then more towers that stood; still level share a place. Guests who left rank below everyone, never pledge again.",
    ],
    limits: [
      "Opening: 90 s (no Pledge skips). Undercut: 30 s (ends early once everyone here pledges or lowest is 1). Pledge windows wait only for guests here.",
      "Build: 90 s. An absent Mason gets a 5 s Grace before checking the board as it stands; leaving mid-build fails with 0 Laurels.",
      "3 skipped Commissions in a row, or an unmakable Commission, ends the match at once. Laurels may go below 0. Never replayed.",
    ],
  },
  translations: MATCH_TRANSLATIONS["the-follies"],
  explainer: {
    video: "follies",
    durationSeconds: 74,
    script: { en: join(FOLLIES_EN), ar: join(FOLLIES_AR) },
    captions: { en: FOLLIES_EN, ar: FOLLIES_AR },
  },
  thinkSeconds: { first: 120, later: 30 },
  ...FOLLIES_SETTINGS,
};
