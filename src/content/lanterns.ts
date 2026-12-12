import type { CaptionCue, LanternsDef } from "../shared/types";

/** The Explainer's lines, in step: each cue's English and Arabic, which the narration speaks as written. */
const CUES: { startSeconds: number; endSeconds: number; en: string; ar: string }[] = [
  {
    startSeconds: 0,
    endSeconds: 9,
    en: "Each guest hangs seven Lanterns on a Garland. A Lantern's place sets its glow: dim at the ends, brightest in the middle, marked by one to four rays.",
    ar: "يعلّق كل ضيف سبعة فوانيس على إكليله. ومكان الفانوس يحدّد وهجه: خافت عند الطرفين، والأسطع في الوسط، ولكل وهج من شعاع إلى أربعة أشعة.",
  },
  {
    startSeconds: 9,
    endSeconds: 21,
    en: "Hide a Fortune from zero to nine in each Lantern. Fortunes never go down, none appears more than twice, and they add up to thirty or less. This Garland is fine; this one goes down, so it isn't.",
    ar: "أخفِ في كل فانوس نصيبًا من صفر إلى تسعة. لا تنزل الأنصبة أبدًا، ولا يتكرر نصيب أكثر من مرتين، ولا يزيد مجموعها على ثلاثين. هذا الإكليل سليم؛ أما هذا فينزل، فلا يصحّ.",
  },
  {
    startSeconds: 21,
    endSeconds: 31,
    en: "Each Showing, the leader shows one Lantern. The rival sees only its glow, never its place or its Fortune, then answers with one of their own.",
    ar: "في كل عرض، يعرض البادئ فانوسًا واحدًا. لا يرى خصمه إلا وهجه، لا مكانه ولا نصيبه، ثم يردّ بفانوس من فوانيسه.",
  },
  {
    startSeconds: 31,
    endSeconds: 38,
    en: "Both Fortunes are revealed together. The higher Fortune wins the Showing; equal Fortunes are Even.",
    ar: "يُكشف النصيبان معًا. النصيب الأعلى يفوز بالعرض، والنصيبان المتساويان تعادل.",
  },
  {
    startSeconds: 38,
    endSeconds: 47,
    en: "The winner leads the next Showing, and an Even passes the lead. Leading is the harder seat: your rival answers knowing your glow.",
    ar: "الفائز يبدأ العرض التالي، والتعادل ينقل البدء إلى الآخر. والبدء هو المقعد الأصعب: فخصمك يردّ وهو يعرف وهجك.",
  },
  {
    startSeconds: 47,
    endSeconds: 56,
    en: "Most Showings won after seven wins. The match ends early once a lead can't be caught, and a tie is played again.",
    ar: "الأكثر عروضًا بعد سبعة يفوز. وتنتهي المباراة مبكرًا حين يتعذّر اللحاق بالمتقدّم، والتعادل يُعاد.",
  },
];

const captions = (locale: "en" | "ar"): CaptionCue[] => CUES.map((c) => ({ startSeconds: c.startSeconds, endSeconds: c.endSeconds, text: c[locale] }));
const script = (locale: "en" | "ar"): string => CUES.map((c) => c[locale]).join(" ");

/** The Lanterns: two guests show the Lanterns of hidden Garlands one at a time, each answering the other's glow. */
export const THE_LANTERNS: LanternsDef = {
  id: "the-lanterns",
  name: "The Lanterns",
  type: "lanterns",
  kind: "duel",
  guestCounts: [2],
  rulesSummary: "Hide seven rising Fortunes, 30 or less in all, in your Lanterns. Show one each Showing: your rival sees only its glow; higher Fortune wins, most Showings wins.",
  rulesCard: {
    goal: "Win the most Showings with the Lanterns of your hidden Garland, though your rival sees only each one's glow before answering.",
    play: [
      "Build your Garland in 3 min: a Fortune 0–9 in each of 7 Lanterns, never going down left to right, none more than twice, 30 or less in all.",
      "A Lantern's glow is set by its place: dim at both ends, then low, bright, and brightest in the middle.",
      "Each Showing, the leader shows an unshown Lantern; the rival sees only its glow, then answers with one of theirs.",
      "Both Fortunes are revealed together: the higher wins the Showing, and equal Fortunes are Even.",
      "The winner leads the next Showing; after an Even, the lead passes to the other guest.",
    ],
    win: [
      "Most Showings won after 7 wins; the match ends early once a lead is greater than the Showings left.",
      "Showings level after 7 is a tie, replayed with fresh Garlands.",
    ],
    limits: [
      "Building: 3 min. Each play: 20 s. Showings: 7, so every Lantern is shown.",
      "A Garland not sealed in time is kept if valid, otherwise drawn at random; a missed play shows your leftmost unshown Lantern.",
    ],
  },
  translations: {
    ar: {
      name: "الفوانيس",
      rulesSummary: "أخفِ في فوانيسك سبعة أنصبة صاعدة، مجموعها 30 أو أقل. واعرض واحدًا في كل عرض: لا يرى خصمك إلا وهجه؛ النصيب الأعلى يفوز، والأكثر عروضًا يفوز.",
      rulesCard: {
        goal: "اكسب أكثر العروض بفوانيس إكليلك المخفي، وخصمك لا يرى من كل فانوس إلا وهجه قبل أن يردّ.",
        play: [
          "ابنِ إكليلك في 3 دقائق: نصيب من ⁦0–9⁩ في كل فانوس من الفوانيس السبعة، لا ينزل أبدًا من اليسار إلى اليمين، ولا يتكرر أكثر من مرتين، ومجموعه 30 أو أقل.",
          "مكان الفانوس يحدّد وهجه: خافت عند الطرفين، ثم هادئ، ثم ساطع، والأسطع في الوسط.",
          "في كل عرض، يعرض البادئ فانوسًا لم يُعرض بعد؛ ولا يرى خصمه إلا وهجه، ثم يردّ بفانوس من فوانيسه.",
          "يُكشف النصيبان معًا: الأعلى يفوز بالعرض، والنصيبان المتساويان تعادل.",
          "الفائز يبدأ العرض التالي؛ وبعد التعادل ينتقل البدء إلى الضيف الآخر.",
        ],
        win: [
          "الأكثر عروضًا بعد 7 عروض يفوز؛ وتنتهي المباراة مبكرًا حين يزيد الفارق على عدد العروض المتبقية.",
          "تساوي العروض بعد 7 تعادل، وتُعاد المباراة بأكاليل جديدة.",
        ],
        limits: [
          "البناء: 3 دقائق. مهلة عرض كل فانوس: 20 ثانية. العروض: 7، فيُعرض كل فانوس.",
          "الإكليل الذي لا يُختم في وقته يبقى إن كان سليمًا، وإلا سُحب عشوائيًا؛ ومن فاتته مهلته يُعرض عنه أقصى فوانيسه يسارًا مما لم يُعرض.",
        ],
      },
    },
  },
  explainer: {
    video: "lanterns",
    durationSeconds: 56,
    script: { en: script("en"), ar: script("ar") },
    captions: { en: captions("en"), ar: captions("ar") },
  },
  thinkSeconds: { first: 90, later: 30 },
  glows: ["dim", "low", "bright", "brightest", "bright", "low", "dim"],
  fortunes: { min: 0, max: 9 },
  copies: 2,
  total: 30,
  buildSeconds: 180,
  playSeconds: 20,
  resultSeconds: 3,
  showings: 7,
};
