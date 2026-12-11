import type { QuadrilleDef, QuadrilleFigure } from "../shared/types";

const straight: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const diagonal: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/** The five Figures both guests dance: every one jumps. Offsets are (rows, columns). */
export const FIGURES: QuadrilleFigure[] = [
  { id: "glide", name: "Glide", emblem: "✚", offsets: straight },
  { id: "turn", name: "Turn", emblem: "✱", offsets: [...straight, ...diagonal] },
  { id: "leap", name: "Leap", emblem: "⇉", offsets: straight.map(([r, c]) => [r * 2, c * 2] as [number, number]) },
  { id: "sweep", name: "Sweep", emblem: "✖", offsets: [...diagonal, ...diagonal.map(([r, c]) => [r * 2, c * 2] as [number, number])] },
  { id: "gallop", name: "Gallop", emblem: "♞", offsets: [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]] },
];

/**
 * The Quadrille: each guest leads a Crown and three Escorts on a 6×5 board with five Figures danced in a secret Routine.
 */
export const THE_QUADRILLE: QuadrilleDef = {
  id: "the-quadrille",
  name: "The Quadrille",
  type: "quadrille",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Lead your Crown and three Escorts using five Figures danced in a secret Routine. Reach your rival's Throne or take their Crown; first to two Rounds wins.",
  rulesCard: {
    goal: "Land your Crown on your rival's Throne, or take their Crown.",
    play: [
      "Each guest leads 1 Crown and 3 Escorts on a 6×5 board. Guests alternate moving one piece (Crown or Escort) using their next Figure.",
      "Every Figure jumps over pieces in between, stays on the board, and cannot land on your own piece. Landing on a rival's piece takes it; no legal square skips your move and spends the Figure.",
      "Secretly order your 5 Figures into a Routine; your next Figure and used Figures are public. Coin toss decides Round 1's first guest; later Rounds alternate.",
      "Cycle 1: first guest dances 5 Figures, second dances 4 (5th sits out) and re-orders first; first guest then plays their 5th and re-orders. From Cycle 2, second guest moves first and both dance all 5.",
    ],
    win: [
      "Reaching the rival's Throne with your Crown, or taking their Crown, wins the Round at once.",
      "At the 6-Cycle cap: most pieces wins; then Crown fewer Glide moves from the rival's Throne on an empty board; still level replays the Round.",
      "First to 2 Rounds wins the match.",
    ],
    limits: [
      "Routine or re-order: 2 min (missed → current order kept).",
      "Move: 90 s (missed → rival gets 30 s to move one of your pieces with your Figure, or a random legal move plays).",
    ],
  },
  translations: {
    ar: {
      name: "الكوادريل",
      rulesSummary: "قُد تاجك وثلاثة مرافقين بخمس خطوات تؤدّيها في فقرة سرّية. بلوغ عرش خصمك أو أخذ تاجه يحسم الجولة؛ ومن يحرز جولتين أولًا يفز.",
      rulesCard: {
        goal: "أنزل تاجك على عرش خصمك، أو خذ تاجه.",
        play: [
          "يقود كل ضيف تاجًا واحدًا وثلاثة مرافقين على لوح \u20666×5\u2069. يتناوب الضيفان على تحريك قطعة واحدة (التاج أو أحد المرافقين) بخطوتها التالية.",
          "كل خطوة تثب فوق القطع التي في طريقها، وتبقى داخل اللوح، ولا تهبط على قطعة لك. والهبوط على قطعة الخصم يأخذها؛ وإن لم يوجد مربع مشروع سقطت حركتك وصُرفت الخطوة.",
          "رتّب خطواتك الخمس سرًّا في فقرة؛ وخطوتك التالية والخطوات المستعملة معلنة للجميع. تحدد القرعة من يبدأ الجولة 1، ثم يتناوب البدء في الجولات التالية.",
          "الدورة 1: يؤدّي الضيف الأول 5 خطوات، ويؤدّي الثاني 4 (وتبقى الخامسة جانبًا) ويعيد ترتيب فقرته أولًا؛ ثم يلعب الأول خطوته الخامسة ويعيد الترتيب. ابتداءً من الدورة 2 يتحرك الضيف الثاني أولًا، ويؤدّي كلاهما الخطوات الخمس.",
        ],
        win: [
          "بلوغ عرش الخصم بتاجك، أو أخذ تاجه، يحسم الجولة فورًا.",
          "عند سقف 6 دورات: الأكثر قطعًا يفوز؛ ثم من كان تاجه أقل عددًا من خطوات الانزلاق عن عرش الخصم على لوح فارغ؛ وإن بقيا متعادلين أُعيدت الجولة.",
          "ومن يحرز جولتين يفز بالمباراة.",
        ],
        limits: [
          "الفقرة أو إعادة الترتيب: دقيقتان (إن فات الوقت بقي الترتيب الحالي).",
          "الحركة: 90 ثانية (إن فات الوقت يُمنح الخصم 30 ثانية ليحرّك إحدى قطعك بخطوتك، أو تُلعب حركة مشروعة عشوائية).",
        ],
      },
    },
  },
  explainer: {
    video: "quadrille",
    durationSeconds: 54,
    script: {
      en: "Lead your Crown and three Escorts across a six-by-five board. Land your Crown on your rival's Throne or take theirs to win a Round. Secretly order your five Figures — Glide, Turn, Leap, Sweep, and Gallop — into a Routine. Only your next and used Figures are public. Every Figure jumps over pieces in between, stays on the board, and takes a rival piece it lands on. In Cycle one, the first guest dances five Figures and the second dances four before both re-order their Routines. At the six-Cycle cap, most pieces or a nearer Crown wins. First guest to win two Rounds wins the match.",
      ar: "قُد تاجك وثلاثة مرافقين على لوح ستة في خمسة. أنزل تاجك على عرش خصمك، أو خذ تاجه لتفوز بالجولة. رتّب خطواتك الخمس سرًّا في فقرة واحدة: الانزلاق والدوران والوثبة والاكتساح والخبب. ولا يُعلن إلا خطوتك التالية والخطوات المستعملة. كل خطوة تثب فوق ما في طريقها، وتبقى داخل اللوح، وتأخذ قطعة الخصم إن هبطت عليها. في الدورة الأولى يؤدّي الضيف الأول خمس خطوات والثاني أربعًا، ثم يعيد كلاهما ترتيب فقرته. عند سقف ست دورات، يفوز الأكثر قطعًا أو صاحب التاج الأقرب. ومن يحرز جولتين أولًا يفز بالمباراة.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 11, text: "Lead your Crown and three Escorts across a six-by-five board. Land your Crown on your rival's Throne or take theirs to win a Round." },
        { startSeconds: 11, endSeconds: 24, text: "Secretly order your five Figures — Glide, Turn, Leap, Sweep, and Gallop — into a Routine. Only your next and used Figures are public." },
        { startSeconds: 24, endSeconds: 35, text: "Every Figure jumps over pieces in between, stays on the board, and takes a rival piece it lands on." },
        { startSeconds: 35, endSeconds: 45, text: "In Cycle one, the first guest dances five Figures and the second dances four before both re-order their Routines." },
        { startSeconds: 45, endSeconds: 54, text: "At the six-Cycle cap, most pieces or a nearer Crown wins. First guest to win two Rounds wins the match." },
      ],
      ar: [
        { startSeconds: 0, endSeconds: 11, text: "قُد تاجك وثلاثة مرافقين على لوح ستة في خمسة. أنزل تاجك على عرش خصمك، أو خذ تاجه لتفوز بالجولة." },
        { startSeconds: 11, endSeconds: 24, text: "رتّب خطواتك الخمس سرًّا في فقرة واحدة: الانزلاق والدوران والوثبة والاكتساح والخبب. ولا يُعلن إلا خطوتك التالية والخطوات المستعملة." },
        { startSeconds: 24, endSeconds: 35, text: "كل خطوة تثب فوق ما في طريقها، وتبقى داخل اللوح، وتأخذ قطعة الخصم إن هبطت عليها." },
        { startSeconds: 35, endSeconds: 45, text: "في الدورة الأولى يؤدّي الضيف الأول خمس خطوات والثاني أربعًا، ثم يعيد كلاهما ترتيب فقرته." },
        { startSeconds: 45, endSeconds: 54, text: "عند سقف ست دورات، يفوز الأكثر قطعًا أو صاحب التاج الأقرب. ومن يحرز جولتين أولًا يفز بالمباراة." },
      ],
    },
  },
  thinkSeconds: { first: 120, later: 30 },
  rows: 6,
  columns: 5,
  // The first guest's side: the Crown on the middle square of the back row, Escorts beside it and in front of it.
  start: [
    { kind: "crown", row: 0, column: 2 },
    { kind: "escort", row: 0, column: 1 },
    { kind: "escort", row: 0, column: 3 },
    { kind: "escort", row: 1, column: 2 },
  ],
  figures: FIGURES,
  cycleCap: 6,
  roundsToWin: 2,
  routineSeconds: 120,
  moveSeconds: 90,
  penaltySeconds: 30,
};
