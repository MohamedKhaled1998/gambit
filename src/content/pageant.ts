import { PAGEANT_PROCESSIONS } from "../engine/pageant/data";
import type { CaptionCue, PageantDef } from "../shared/types";

const CUES = [
  { startSeconds: 0, endSeconds: 9,
    en: "Watch four flags glide past: Canada, Nepal, Switzerland and Kenya. In each Procession you see the same flags again, quicker each Parade.",
    ar: "راقب أربعة أعلام تمرّ أمامك: كندا ونيبال وسويسرا وكينيا. وفي كل موكب ترى الأعلام نفسها مجددًا، أسرع مع كل مرور." },
  { startSeconds: 9, endSeconds: 20,
    en: "When the Search opens, tap the flags you remember. They go in the tray. You get one slot per true flag. Seal early, or keep your marks when time runs out.",
    ar: "حين يبدأ البحث، اضغط على الأعلام التي تتذكّرها لتضعها في الخانات. لكل علم حقيقي خانة. اختم مبكّرًا، أو تبقى علاماتك عند انتهاء الوقت." },
  { startSeconds: 20, endSeconds: 28,
    en: "Look closely. Peru looks like Canada, but it never went past. It's a lookalike, and a decoy.",
    ar: "دقّق النظر. علم بيرو يشبه علم كندا، لكنه لم يمرّ أمامك. إنه شبيه وعلم خادع." },
  { startSeconds: 28, endSeconds: 40,
    en: "One guest marks Canada and Peru and seals at twelve seconds: one Sighting. The other marks Canada and Switzerland at twenty: two Sightings and the lead.",
    ar: "اختار ضيف كندا وبيرو وختم بعد اثنتي عشرة ثانية، فله لمحة واحدة. واختار الآخر كندا وسويسرا وختم بعد عشرين ثانية، فله لمحتان ويتقدّم." },
  { startSeconds: 40, endSeconds: 46,
    en: "Three Processions get harder, with more flags to remember and more lookalikes in the grid.",
    ar: "تزداد صعوبة المواكب الثلاثة، فترى أعلامًا أكثر وتحار بين أشباه أكثر في الشبكة." },
  { startSeconds: 46, endSeconds: 56,
    en: "Most Sightings wins. If level, lower total seal time wins. Still level? Replay. The match ends early if the lead can't be caught.",
    ar: "يفوز صاحب أكثر اللمحات. وعند التساوي يفوز صاحب أقل زمن ختم إجمالي. وإن استمر التعادل تُعاد المباراة. وتنتهي مبكرًا حين يتعذّر اللحاق بالمتقدّم." },
];

const captions = (locale: "en" | "ar", cues = CUES): CaptionCue[] =>
  cues.map(({ startSeconds, endSeconds, [locale]: text }) => ({ startSeconds, endSeconds, text }));
const script = (locale: "en" | "ar", cues = CUES) => cues.map((cue) => cue[locale]).join(" ");

export const THE_PAGEANT: PageantDef = {
  id: "the-pageant",
  name: "The Pageant",
  type: "pageant",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "Watch real flags glide past, quicker each Parade, then find the ones you saw among lookalikes. Across three Processions, most Sightings wins, then the quicker seal.",
  rulesCard: {
    goal: "Find more true flags than your rival across three Processions.",
    play: [
      "Watch the same flags glide by one at a time, quicker each Parade.",
      "In the Search, tap to mark a flag or tap its slot to clear it. You get one slot per true flag.",
      "Seal to make your marks final. When time runs out, any marks still standing count.",
    ],
    win: [
      "Each true flag you mark earns one Sighting. Decoys cost nothing.",
      "Most Sightings wins. If level, the lower total seal time wins. A tie on both is replayed.",
      "The match ends early when the lead is greater than the number of true flags left.",
    ],
    limits: [
      "The Processions show 8, 10 and 12 flags, with 3, 4 and 5 true flags to find.",
      "Search time is 40, 50 and 60 seconds. Each reveal lasts 10 seconds.",
    ],
  },
  translations: {
    ar: {
      name: "الاستعراض",
      rulesSummary: "راقب أعلامًا حقيقية تمرّ أسرع مع كل مرور، ثم اعثر على ما رأيته بين الأشباه. ثلاثة مواكب، والفوز للأكثر لمحات، ثم للأسرع ختمًا.",
      rulesCard: {
        goal: "اعثر على أعلام حقيقية أكثر من خصمك عبر ثلاثة مواكب.",
        play: [
          "راقب الأعلام نفسها وهي تمرّ علمًا علمًا، أسرع مع كل مرور.",
          "في البحث، اضغط على العلم لتضع عليه علامة أو على خانته لإزالته. لك خانة لكل علم حقيقي.",
          "اختم لتثبّت اختياراتك. عند انتهاء الوقت تُحتسب العلامات الباقية.",
        ],
        win: [
          "لك لمحة عن كل علم حقيقي تختاره. اختيار علم خادع لا يكلّفك شيئًا.",
          "يفوز صاحب أكثر اللمحات. وعند التساوي يفوز صاحب أقل زمن ختم إجمالي. وإن استمر التعادل تُعاد المباراة.",
          "تنتهي المباراة مبكرًا حين يزيد الفارق على عدد الأعلام الحقيقية المتبقية.",
        ],
        limits: [
          "تعرض المواكب 8 و10 و12 علمًا. عليك العثور على 3 ثم 4 ثم 5 أعلام حقيقية.",
          "مهلة البحث 40 ثم 50 ثم 60 ثانية. ويستمرّ الكشف 10 ثوانٍ.",
        ],
      },
    },
  },
  explainer: {
    video: "pageant",
    durationSeconds: 56,
    script: { en: script("en"), ar: script("ar") },
    captions: { en: captions("en"), ar: captions("ar") },
  },
  thinkSeconds: { first: 90, later: 30 },
  processions: PAGEANT_PROCESSIONS,
};

const CAVALCADE_CUES = [
  ...CUES.slice(0, 1),
  { startSeconds: 9, endSeconds: 21,
    en: "When the Search opens, tap flags to mark them. There is one slot per true flag. Seal to lock your marks, or keep the marks you have when time runs out.",
    ar: "عند بدء البحث، اضغط على الأعلام لتضع عليها علامات. لكل علم حقيقي خانة. اختم لتثبّت اختياراتك، أو تُحتسب العلامات الباقية عند انتهاء الوقت." },
  { startSeconds: 21, endSeconds: 29,
    en: "The Search ends at its deadline or when everyone who is here has sealed. Watch out for lookalikes: Peru looks like Canada, but it's a decoy.",
    ar: "ينتهي البحث عند انتهاء المهلة أو حين يختم كل الحاضرين. احذر الأشباه: علم بيرو يشبه علم كندا، لكنه علم خادع." },
  { startSeconds: 29, endSeconds: 40,
    en: "The first guest marks Canada and Peru and seals at twelve seconds. The second marks Canada and Switzerland and seals at twenty seconds.",
    ar: "يختار الضيف الأول كندا وبيرو ويختم بعد اثنتي عشرة ثانية. ويختار الثاني كندا وسويسرا ويختم بعد عشرين ثانية." },
  { startSeconds: 40, endSeconds: 51,
    en: "The third guest marks Switzerland and Denmark and seals at nine seconds. The fourth leaves the tray empty and never seals.",
    ar: "يختار الضيف الثالث سويسرا والدنمارك ويختم بعد تسع ثوانٍ. ويترك الرابع خاناته فارغة من دون أن يختم." },
  { startSeconds: 51, endSeconds: 63,
    en: "The second guest ranks first with two Sightings. The third and first guests have one each. The third sealed quicker and takes second. The fourth comes last with zero.",
    ar: "يتصدّر الضيف الثاني بلمحتين. وللثالث والأول لمحة لكل منهما. ختم الثالث أسرع فحلّ ثانيًا، وحلّ الأول ثالثًا. أما الرابع ففي المركز الأخير بلا لمحات." },
  { startSeconds: 63, endSeconds: 76,
    en: "Play all three Processions, each harder than the last. Most Sightings ranks highest, then the lower total seal time. Still level? Share the place.",
    ar: "العب المواكب الثلاثة، وكل موكب أصعب من سابقه. يتقدّم الأكثر لمحات، ثم صاحب أقل زمن ختم إجمالي. ومن تساووا في الاثنين يتشاركون المركز." },
];

export const THE_CAVALCADE: PageantDef = {
  id: "the-cavalcade",
  name: "The Cavalcade",
  type: "pageant",
  kind: "salon",
  guestCounts: [3, 4, 5, 6, 7, 8],
  rulesSummary: "Watch flags glide past with the whole table, then find them among lookalikes. Rank by Sightings across three Processions, then by quicker seal time.",
  rulesCard: {
    goal: "Find as many true flags as you can across all three Processions.",
    play: [
      ...THE_PAGEANT.rulesCard.play,
      "The Search ends at the deadline or once everyone who is here has sealed.",
    ],
    win: [
      THE_PAGEANT.rulesCard.win[0]!,
      "Rank by most Sightings, then by the lowest total seal time. Guests still level share a place.",
      "Guests who leave go below everyone who stays. Later leavers rank above earlier leavers.",
    ],
    limits: THE_PAGEANT.rulesCard.limits,
  },
  translations: {
    ar: {
      name: "استعراض الفرسان",
      rulesSummary: "راقبوا الأعلام وهي تمرّ أمامكم، ثم اعثروا عليها بين الأشباه. الترتيب حسب اللمحات في ثلاثة مواكب، ثم حسب سرعة الختم.",
      rulesCard: {
        goal: "اعثر على أكبر عدد من الأعلام الحقيقية عبر المواكب الثلاثة.",
        play: [
          ...THE_PAGEANT.translations!.ar!.rulesCard.play,
          "ينتهي البحث عند انقضاء المهلة أو حين يختم كل الحاضرين.",
        ],
        win: [
          THE_PAGEANT.translations!.ar!.rulesCard.win[0]!,
          "الترتيب للأكثر لمحات، ثم للأقل زمن ختم إجمالي. ومن تساووا في الاثنين يتشاركون المركز.",
          "يأتي المغادرون بعد كل من بقي، ويتقدّم من غادر لاحقًا على من غادر قبله.",
        ],
        limits: THE_PAGEANT.translations!.ar!.rulesCard.limits,
      },
    },
  },
  explainer: {
    video: "cavalcade",
    durationSeconds: 76,
    script: { en: script("en", CAVALCADE_CUES), ar: script("ar", CAVALCADE_CUES) },
    captions: { en: captions("en", CAVALCADE_CUES), ar: captions("ar", CAVALCADE_CUES) },
  },
  thinkSeconds: THE_PAGEANT.thinkSeconds,
  processions: PAGEANT_PROCESSIONS,
};
