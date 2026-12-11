import type { WeaveDef } from "../shared/types";

/**
 * The Weave: guests take turns placing coloured Threads on a shared board.
 */
export const THE_WEAVE: WeaveDef = {
  id: "the-weave",
  name: "The Weave",
  type: "weave",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Take turns placing coloured Threads on a shared board while keeping every pair joinable. Call a Knot when the board can't be untangled; first to two Rounds wins.",
  rulesCard: {
    goal: "Keep every pair of Threads and grey Anchors joinable by its own path — or trap your rival with a Knot.",
    play: [
      "14 colours (A–N), 2 Threads of each, shared by both guests; grey Anchors are fixed pairs.",
      "Round 1's chooser is picked at random; later Rounds, the previous Round's loser chooses who goes first.",
      "First move places 1 Thread; every later move places 2 Threads of different colours on empty squares.",
      "A valid path steps orthogonally through empty squares, never visits a square twice, never passes through any piece or shares a square with another path, and is at least 6 squares long (counting both ends).",
      "After your rival moves, call a Knot instead of placing to trigger the Unravelling: your rival must draw valid paths for every pair, placing any lone Thread's partner at its path end.",
    ],
    win: [
      "In the Unravelling, joining every pair scores 1 Round for the prover; giving up or running out of time scores 1 Round for the caller.",
      "Failing to place in time loses the Round. First to 2 Rounds wins the match.",
    ],
    limits: [
      "Choose who goes first: 60 s (missed → chooser goes first).",
      "Place or call a Knot: 3 min (missed → loses the Round). Unravelling: 5 min.",
    ],
  },
  translations: {
    ar: {
      name: "النسيج",
      rulesSummary: "تناوبا على وضع خيوط ملوّنة على لوح مشترك مع إبقاء كل زوج قابلًا للوصل. أعلن عقدة حين يستحيل فكّ اللوح؛ ومن يحرز جولتين أولًا يفز.",
      rulesCard: {
        goal: "أبقِ كل زوج من الخيوط والمراسي الرمادية قابلًا للوصل بمساره الخاص، أو أوقع خصمك في عقدة.",
        play: [
          "14 لونًا (\u2066A–N\u2069)، في كل لون خيطان، يشترك فيهما الضيفان؛ والمراسي الرمادية أزواج ثابتة.",
          "في الجولة 1 يُختار من يقرّر البادئ عشوائيًا؛ وفي الجولات التالية يقرّر خاسر الجولة السابقة من يبدأ.",
          "الحركة الأولى تضع خيطًا واحدًا؛ وكل حركة بعدها تضع خيطين مختلفي اللون في مربعين فارغين.",
          "المسار الصحيح يتقدم عموديًا أو أفقيًا عبر مربعات فارغة، ولا يمرّ بمربع مرتين، ولا يخترق أي قطعة ولا يشاركه مسار آخر في مربع، وطوله 6 مربعات على الأقل (بحساب الطرفين).",
          "بعد حركة خصمك، يمكنك أن تعلن عقدة بدل الوضع، فيبدأ الفكّ: على خصمك أن يرسم مسارًا صحيحًا لكل زوج، ويضع شريك أي خيط وحيد عند نهاية مساره.",
        ],
        win: [
          "في الفكّ، إن وصل كل الأزواج فالجولة 1 لمن يفكّ؛ وإن استسلم أو نفد وقته فالجولة 1 لمن أعلن العقدة.",
          "من تأخر عن الوضع في الوقت خسر الجولة. ومن يحرز جولتين أولًا يفز بالمباراة.",
        ],
        limits: [
          "اختيار من يبدأ: 60 ثانية (إن فات الوقت يبدأ من يختار).",
          "الوضع أو إعلان العقدة: 3 دقائق (إن فات الوقت: خسارة الجولة). الفكّ: 5 دقائق.",
        ],
      },
    },
  },
  explainer: {
    video: "weave",
    durationSeconds: 52,
    script: {
      en: "Alternate placing coloured Threads A to N on a shared board, keeping every matching pair and grey Anchor joinable. A valid path steps orthogonally through empty squares, never crosses another path or piece, and spans at least six squares. The first move of a Round places one Thread; every later move places two Threads of different colours. After your rival moves, call a Knot instead of placing to challenge them in the Unravelling to draw every path. If they join every path, they win the Round; if they give up or run out of time, you win it. First to two Rounds wins.",
      ar: "تناوب مع خصمك على وضع الخيوط الملوّنة، أربعة عشر لونًا، على لوح مشترك، وأبقِ كل زوج متطابق وكل مرساة رمادية قابلًا للوصل. المسار الصحيح يتقدم عبر مربعات فارغة بخطوات مستقيمة، ولا يقطع مسارًا آخر ولا قطعة، ويمتد ستة مربعات على الأقل. الحركة الأولى في الجولة تضع خيطًا واحدًا، وكل حركة بعدها تضع خيطين مختلفي اللون. بعد حركة خصمك، أعلن عقدة بدل الوضع، لتتحداه في الفكّ أن يرسم كل المسارات. إن وصل كل المسارات فالجولة له، وإن استسلم أو نفد وقته فالجولة لك. ومن يحرز جولتين أولًا يفز بالمباراة.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 11, text: "Alternate placing coloured Threads A to N on a shared board, keeping every matching pair and grey Anchor joinable." },
        { startSeconds: 11, endSeconds: 23, text: "A valid path steps orthogonally through empty squares, never crosses another path or piece, and spans at least six squares." },
        { startSeconds: 23, endSeconds: 33, text: "The first move of a Round places one Thread; every later move places two Threads of different colours." },
        { startSeconds: 33, endSeconds: 44, text: "After your rival moves, call a Knot instead of placing to challenge them in the Unravelling to draw every path." },
        { startSeconds: 44, endSeconds: 52, text: "If they join every path, they win the Round; if they give up or run out of time, you win it. First to two Rounds wins." },
      ],
      ar: [
        { startSeconds: 0, endSeconds: 11, text: "تناوب مع خصمك على وضع الخيوط الملوّنة، أربعة عشر لونًا، على لوح مشترك، وأبقِ كل زوج متطابق وكل مرساة رمادية قابلًا للوصل." },
        { startSeconds: 11, endSeconds: 23, text: "المسار الصحيح يتقدم عبر مربعات فارغة بخطوات مستقيمة، ولا يقطع مسارًا آخر ولا قطعة، ويمتد ستة مربعات على الأقل." },
        { startSeconds: 23, endSeconds: 33, text: "الحركة الأولى في الجولة تضع خيطًا واحدًا، وكل حركة بعدها تضع خيطين مختلفي اللون." },
        { startSeconds: 33, endSeconds: 44, text: "بعد حركة خصمك، أعلن عقدة بدل الوضع، لتتحداه في الفكّ أن يرسم كل المسارات." },
        { startSeconds: 44, endSeconds: 52, text: "إن وصل كل المسارات فالجولة له، وإن استسلم أو نفد وقته فالجولة لك. ومن يحرز جولتين أولًا يفز بالمباراة." },
      ],
    },
  },
  thinkSeconds: { first: 120, later: 30 },
  roundsToWin: 2,
  chooseSeconds: 60,
  turnSeconds: 180,
  unravelSeconds: 300,
  boards: [
    {
      id: "the-staircase",
      name: "The Staircase",
      rows: ["####......X", "#####......", "######.....", "#####......", "####.......", "###.....#..", "##.....###.", "#.....#####", ".....######", "....#######", "X..########"],
    },
    {
      id: "the-rings",
      name: "The Rings",
      rows: ["...........", ".#########.", ".#.......#.", ".#.##.##.#.", ".#.#...#.#.", ".#.#.#.#.#.", ".#.#...#.#.", ".#.#####.#.", ".#.......#.", ".####.####.", "..........."],
    },
    {
      id: "the-open-floor",
      name: "The Open Floor",
      rows: [".........", ".X....Y..", ".........", ".Y.......", ".........", ".........", "..X......", ".........", "........."],
    },
    { id: "the-little-hall", name: "The Little Hall", rows: [".......", "....X..", ".......", ".......", ".......", ".X.....", "......."] },
    { id: "the-empty-room", name: "The Empty Room", rows: [".......", ".......", ".......", ".......", ".......", ".......", "......."] },
  ],
};
