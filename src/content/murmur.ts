import type { CaptionCue, MurmurDef } from "../shared/types";
import passwordsJson from "./murmur/passwords.json";
import vocabularyJson from "./murmur/vocabulary.json";

/**
 * Structured worked example from Ticket 7 / match-library.md (kept off `THE_MURMUR` itself per library entry checks).
 *
 * Note on real `nearness.json` & `vocabulary.json` vs Ticket 7's example figures:
 * - Ticket 7 specifies: `bee` = 92.4% (نحلة), `hive` = 96.8% (خلية), `jar` = 95.6% (برطمان).
 * - In the offline `nearness.json["honey"]` table: `bee` is 96.7%, `hive` is 95.9% (Arabic in `vocabulary.json`: "خلية نحل"),
 *   and `jar` is 18.6% (Arabic in `vocabulary.json`: "مرطبان").
 * Per Ticket 7, the worked example's Nearness figures are preserved here as data and documented against the real table.
 */
export const MURMUR_WORKED_EXAMPLE = {
  password: { id: "honey", en: "honey", ar: "عسل" },
  veil1: {
    murmurs: [
      { id: "bee", en: "bee", ar: "نحلة", nearness: 92.4 },
      { id: "hive", en: "hive", ar: "خلية", nearness: 96.8 },
    ],
    hunches: [
      { id: "wax", en: "wax", ar: "شمع" },
      { id: "sugar", en: "sugar", ar: "سكر" },
      { id: "nectar", en: "nectar", ar: "رحيق" },
    ],
    keeperRoses: 1,
  },
  veil2: {
    echo: { id: "jar", en: "jar", ar: "برطمان", nearness: 95.6 },
    winningHunch: { id: "honey", en: "honey", ar: "عسل" },
    listenerRoses: 2,
  },
  /** Snapshot of the real `nearness.json["honey"]` entries for the worked-example Echo/Murmur words. */
  tableValues: {
    bee: 96.7,
    hive: 95.9,
    jar: 18.6,
  },
} as const;

const WE = MURMUR_WORKED_EXAMPLE;

/** The Explainer's lines, in step: each cue's English and Arabic, which the narration speaks as written. */
const CUES: { startSeconds: number; endSeconds: number; en: string; ar: string }[] = [
  {
    startSeconds: 0,
    endSeconds: 8,
    en: "In each Keeping, one guest is Keeper and picks one Password from three sealed cards, while the rest of the table are Listeners.",
    ar: "في كل حراسة من الهمس، يتولّى أحد الضيوف دور الحارس ويختار كلمة سرّ من ثلاث بطاقات مختومة، بينما يكون الباقون منصتين.",
  },
  {
    startSeconds: 8,
    endSeconds: 17,
    en: `In each Veil, the Keeper murmurs up to six words in forty-five seconds, and every Murmur shows its Nearness percentage. Suppose the Password is ${WE.password.en}: ${WE.veil1.murmurs[0].en} reads ${WE.veil1.murmurs[0].nearness}%.`,
    ar: `في كل ستار، يهمس الحارس بست همسات على الأكثر خلال 45 ثانية، وتظهر نسبة القُرب لكل همسة. إن كانت كلمة السرّ ${WE.password.ar}، فكلمة ${WE.veil1.murmurs[0].ar} تسجّل القُرب ${WE.veil1.murmurs[0].nearness}%.`,
  },
  {
    startSeconds: 17,
    endSeconds: 27,
    en: `The bar sits at 95%. The first Murmur to reach it — like ${WE.veil1.murmurs[1].en} at ${WE.veil1.murmurs[1].nearness}% — becomes the Echo and ends the search; six Murmurs or time running out picks the nearest.`,
    ar: `تقف العتبة عند 95%. أول همسة تبلغها، مثل ${WE.veil1.murmurs[1].ar} عند ${WE.veil1.murmurs[1].nearness}%، تصير صدى وتنهي البحث؛ وإن نفدت الهمسات الست أو الوقت صار الأقرب هو الصدى.`,
  },
  {
    startSeconds: 27,
    endSeconds: 36,
    en: `Each Listener seals one Hunch in twenty-five seconds — say ${WE.veil1.hunches[0].en}, ${WE.veil1.hunches[1].en}, and ${WE.veil1.hunches[2].en}. All words turn up first, then two seconds later right Hunches light up.`,
    ar: `يختم كل منصت حَدْسًا واحدًا خلال 25 ثانية، مثل ${WE.veil1.hunches[0].ar} و${WE.veil1.hunches[1].ar} و${WE.veil1.hunches[2].ar}. تُكشف الكلمات أولًا، وبعد ثانيتين تضيء الإصابات وتتحرّك الورود.`,
  },
  {
    startSeconds: 36,
    endSeconds: 46,
    en: `Nobody named ${WE.password.en}, so the Keeper takes +${WE.veil1.keeperRoses} Rose and opens a second Veil. There, ${WE.veil2.echo.en} hits ${WE.veil2.echo.nearness}% as the Echo; one Listener seals ${WE.veil2.winningHunch.en}, takes ${WE.veil2.listenerRoses} Roses, and ends the Keeping.`,
    ar: `لم يذكر أحد ${WE.password.ar}، فيأخذ الحارس +${WE.veil1.keeperRoses} من الورود ويفتح ستارًا ثانيًا. فيه يبلغ ${WE.veil2.echo.ar} نسبة ${WE.veil2.echo.nearness}% كصدى، فيختم منصت ${WE.veil2.winningHunch.ar} ويأخذ ${WE.veil2.listenerRoses} ورود وتنتهي الحراسة.`,
  },
  {
    startSeconds: 46,
    endSeconds: 54,
    en: "Listeners take 3, 2, or 1 Rose across three Veils; an unnamed Keeper clearing the bar takes +1, +2, or +3, or nothing if short. Every guest keeps once, and most Roses wins, then right Hunches.",
    ar: "يأخذ المنصتون 3 أو 2 أو 1 من الورود عبر ثلاث ستائر، ويأخذ الحارس إن بلغ العتبة بلا كشف +1 أو +2 أو +3، ولا شيء إن قصّر. يحرس كل ضيف مرة، والأكثر ورودًا يتصدّر ثم الأكثر حَدْسًا صائبًا.",
  },
];

const captions = (locale: "en" | "ar"): CaptionCue[] =>
  CUES.map((c) => ({ startSeconds: c.startSeconds, endSeconds: c.endSeconds, text: c[locale] }));
const script = (locale: "en" | "ar"): string => CUES.map((c) => c[locale]).join(" ");

/** The Murmur: one guest keeps a Password and murmurs words near it, while the table names it in sealed Hunches. */
export const THE_MURMUR: MurmurDef = {
  id: "the-murmur",
  name: "The Murmur",
  type: "murmur",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary:
    "Keep your Password through three Veils, or name another Keeper's in a sealed Hunch. Every Murmur shows how near it is; the first to reach 95% is the Echo.",
  rulesCard: {
    goal: "Take the most Roses across every guest's Keeping, by keeping your Password unnamed or naming others' in sealed Hunches.",
    play: [
      "3 to 6 guests; each is Keeper once in seat order. Pick 1 of 3 dealt Passwords in 10 s (missed → first dealt).",
      "Up to 3 Veils a Keeping: in 45 s, make up to 6 Murmurs from the vocabulary, each public with its Nearness (%).",
      "Unknown words, the Password, its banned list, and words already murmured this Keeping are refused without using a Murmur.",
      "The first Murmur at 95.0% or higher is the Echo and ends the search; otherwise the nearest Murmur is the Echo.",
      "Listeners have 25 s to seal 1 Hunch (missed → wrong). Reveal in 2 beats: all words (2 s), then right Hunches and Roses (3 s); Password shown 4 s at end.",
    ],
    win: [
      "A right Hunch takes 3, 2, or 1 Rose in Veil 1, 2, or 3 and ends the Keeping.",
      "If nobody names it and the Echo reached 95.0%, the Keeper takes +1, +2, or +3 Roses and the next Veil opens (Roses already won stay).",
      "Ranking: most Roses, then more right Hunches; still level share the place (never replayed; leavers last).",
    ],
    limits: [
      "Choose: 10 s. Search: 45 s (6 Murmurs max, bar 95.0%). Hunches: 25 s (waits only for present Listeners).",
      "Absent Keeper gets 5 s Grace at search start, then no Murmur; leaving mid-Keeping ends it with no Roses.",
    ],
  },
  translations: {
    ar: {
      name: "الهمس",
      rulesSummary:
        "احتفظ بكلمة السرّ عبر ثلاث ستائر، أو سمِّها في حَدْسٍ مختوم. كل همسة تُظهر القُرب، وأول همسة تبلغ العتبة 95% تصبح صدى.",
      rulesCard: {
        goal: "اجمع أكبر عدد من الورود عبر حراسات الهمس كلها، بالاحتفاظ بكلمة السرّ أو بتسمية غيرها في حَدْس مختوم.",
        play: [
          "من 3 إلى 6 ضيوف؛ يتولّى كل ضيف الحراسة مرة بترتيب المقاعد. اختر 1 من 3 كلمات موزّعة في 10 ثوانٍ (إن فات الوقت: الأولى).",
          "لكل حراسة حتى 3 ستائر: في كل ستار 45 ثانية لهمس ما يصل إلى 6 همسات من المعجم، وتُعرض كل همسة مع القُرب (%).",
          "الكلمات غير المدرجة وكلمة السرّ وقائمتها الممنوعة وما هُمِس به في هذه الحراسة تُرفض دون احتساب همسة.",
          "أول همسة تبلغ العتبة 95.0% أو أكثر تصير صدى وتنهي البحث؛ وإلا صار أقربها هو الصدى.",
          "للمنصتين 25 ثانية لختم حَدْس واحد (إن فات الوقت: خاطئ). الكشف على دفعتين: الكلمات (ثانيتان)، ثم الإصابات والورود (3 ثوانٍ)؛ وتظهر كلمة السرّ 4 ثوانٍ في الختام.",
        ],
        win: [
          "كل حَدْس صائب يأخذ 3 أو 2 أو 1 من الورود في الستار 1 أو 2 أو 3 وينهي الحراسة.",
          "إن لم يسمِّها أحد وبلغ الصدى العتبة 95.0%، يأخذ الحارس +1 أو +2 أو +3 من الورود ويُفتح الستار التالي (الورود المكتسبة تبقى).",
          "الترتيب: الأكثر ورودًا، ثم الأكثر حَدْسًا صائبًا؛ وعند التساوي يتقاسمون المركز (لا إعادة؛ والمغادرون في الأخير).",
        ],
        limits: [
          "الاختيار: 10 ثوانٍ. البحث: 45 ثانية (6 همسات كحد أقصى، العتبة 95.0%). الحَدْس: 25 ثانية (ينتظر المنصتين الحاضرين فقط).",
          "الحارس الغائب ينال مهلة 5 ثوانٍ عند بدء البحث ثم بلا همسة؛ والمغادرة أثناء حراسته تنهيها بلا ورود.",
        ],
      },
    },
  },
  explainer: {
    video: "murmur",
    durationSeconds: 54,
    script: { en: script("en"), ar: script("ar") },
    captions: { en: captions("en"), ar: captions("ar") },
  },
  thinkSeconds: { first: 90, later: 30 },
  dealtCount: 3,
  chooseSeconds: 10,
  veils: 3,
  bar: 95,
  murmursPerVeil: 6,
  searchSeconds: 45,
  guessSeconds: 25,
  revealBeat1Seconds: 2,
  revealBeat2Seconds: 3,
  shownSeconds: 4,
  keeperRoses: [1, 2, 3],
  listenerRoses: [3, 2, 1],
  vocabulary: vocabularyJson.map((entry) => entry.id),
  passwordBank: Object.keys(passwordsJson),
};
