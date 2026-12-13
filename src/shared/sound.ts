import type { GuestView, Locale } from "./types";

/**
 * Where sound plays: the rules for the Host's phone (the Speaker), an In-person guest's phone and a remote
 * guest's. Pure, so the client holds no sound rules of its own beyond playing what this says.
 */

/** A phone's part in the sound: the Host's plays aloud for the guests with them in person. */
export type SoundRole = "speaker" | "inPerson" | "remote";

/** The guest with the Host in person hears cues at about this fraction of full volume. */
export const IN_PERSON_CUE_VOLUME = 0.4;

export type CueId = string;

/** A public cue is for the whole table, so the Speaker plays it aloud; a private cue plays only on its own guest's phone; a visual cue makes no sound. */
export type CueKind = "public" | "private" | "visual";

/** The cues the game plays, by id. None yet: each match brings its own. */
export const CUES: Record<CueId, { kind: CueKind; onScreen: boolean }> = {
  /** The Vigil: one shared cue with each Lot's result, the same whoever won, so it gives nothing away. */
  "vigil-result": { kind: "public", onScreen: false },
  "pageant-search": { kind: "public", onScreen: false },
  /** The Lanterns: one shared cue as each Lantern is shown, whoever shows it, so it tells nothing but that a glow is out. */
  "lanterns-show": { kind: "public", onScreen: false },
  /** The Lanterns: one shared cue as both Fortunes are revealed, the same whoever won the Showing. */
  "lanterns-reveal": { kind: "public", onScreen: false },
  /** The Murmur: one soft shared cue when a Veil's Echo lands. */
  "murmur-echo": { kind: "public", onScreen: false },
  /** The Murmur: one shared cue when beat 2 opens and right Hunches are marked. */
  "murmur-reveal": { kind: "public", onScreen: false },
  /** The Brim: a chip clack as a bet goes in; the bets are in front of every guest, so it tells nothing hidden. */
  "brim-chip": { kind: "public", onScreen: false },
  /** The Brim: a card snap as cards are dealt, turned up or poured, all of them face up or dealt face down. */
  "brim-card": { kind: "public", onScreen: false },
  /** The Brim: a swish as a guest folds. */
  "brim-fold": { kind: "public", onScreen: false },
  /** The Brim: a rattle of chips as the pot is paid. */
  "brim-payout": { kind: "public", onScreen: false },
  /** The Folly: a soft clack as blocks drop onto a Plinth. */
  "folly-drop": { kind: "public", onScreen: false },
  /** The Folly: a turn as a group flips in place. */
  "folly-flip": { kind: "public", onScreen: false },
  /** The Folly: a sting when the Undercut opens or a guest undercuts. */
  "folly-undercut": { kind: "public", onScreen: false },
};

/** The Host's phone is always the Speaker; another guest with the switch on is In person; the rest are remote. */
export function soundRole(view: Pick<GuestView, "you" | "host" | "inPerson">): SoundRole {
  if (view.you === view.host) return "speaker";
  return view.inPerson ? "inPerson" : "remote";
}

/** How loud this phone plays a cue of this kind, 0 to 1. */
export function cueVolume(role: SoundRole, kind: CueKind): number {
  if (kind === "visual") return 0;
  if (role === "inPerson") return IN_PERSON_CUE_VOLUME;
  if (kind === "private" && role === "speaker") return 0;
  return 1;
}

/** Whether this phone plays the music: an In-person guest's does not, the Speaker's does for them. */
export const musicAudible = (role: SoundRole): boolean => role !== "inPerson";

/** Whether this phone speaks the Narrator's current line aloud. Captions are always on, whatever this says. */
export function narrationAudible(role: SoundRole, view: Pick<GuestView, "narrator">): boolean {
  return !!view.narrator && role !== "inPerson";
}

/** Whether this phone speaks the explainer video's voiceover during the first-play intro: whenever the video intro is showing, except on an In-person guest's phone (and onlookers, who default to inPerson). */
export function introAudible(role: SoundRole, view: GuestView): boolean {
  return view.phase === "match" && view.match.intro?.step === "video" && role !== "inPerson";
}

/** Which voiceover (if any) and which captions this phone plays for an explainer video. */
export interface ExplainerAudio {
  audible: boolean;
  /** The voiceover track's language; meaningless while muted. */
  voiceLocale: Locale;
  captionLocale: Locale;
}

/**
 * Routes an explainer's audio by role. The Host's phone speaks the room language aloud for the room, with captions in the
 * Host's own device language; an in-person guest or onlooker is muted with captions in their device language; a remote
 * guest hears and reads their own device language.
 */
export function explainerAudioRoute(role: SoundRole, roomLanguage: Locale, deviceLocale: Locale): ExplainerAudio {
  if (role === "speaker") return { audible: true, voiceLocale: roomLanguage, captionLocale: deviceLocale };
  if (role === "inPerson") return { audible: false, voiceLocale: deviceLocale, captionLocale: deviceLocale };
  return { audible: true, voiceLocale: deviceLocale, captionLocale: deviceLocale };
}

/** The cues this guest's phone may play for the move from one view to the next, before routing by role. */
export function cuesBetween(prev: GuestView | null, next: GuestView): CueId[] {
  if (!prev) return [];
  const before = prev.phase === "match" ? prev.match.view : null;
  const after = next.phase === "match" ? next.match.view : null;
  if (before?.type === "pageant" && after?.type === "pageant" && after.step === "search" && (before.step !== "search" || before.procession !== after.procession)) return ["pageant-search"];
  // One shared cue for each result shown, whoever won it. Letting go never has one.
  if (before?.type === "vigil" && after?.type === "vigil" && after.results.length > before.results.length) return ["vigil-result"];
  if (before?.type === "lanterns" && after?.type === "lanterns") {
    const shown = (v: typeof before) => v.record.reduce((n, s) => n + Object.keys(s.glows).length, 0);
    const revealed = (v: typeof before) => v.record.filter((s) => s.fortunes !== null).length;
    return [...(shown(after) > shown(before) ? ["lanterns-show"] : []), ...(revealed(after) > revealed(before) ? ["lanterns-reveal"] : [])];
  }
  if (before?.type === "murmur" && after?.type === "murmur") {
    const cues: CueId[] = [];
    const echoLanded = after.keeping === before.keeping && after.veil === before.veil && before.echoIndex === null && after.echoIndex !== null;
    if (echoLanded) cues.push("murmur-echo");
    if (after.step === "reveal2" && before.step !== "reveal2") cues.push("murmur-reveal");
    return cues;
  }
  if (before?.type === "brim" && after?.type === "brim") {
    const cues: CueId[] = [];
    const sameDeal = before.deal === after.deal;
    const ups = (v: typeof before) => Object.values(v.up).reduce((n, cards) => n + cards.length, 0);
    const bets = (v: typeof before) => Object.values(v.bets).reduce((n, b) => n + b, 0);
    if (sameDeal && bets(after) > bets(before)) cues.push("brim-chip");
    if (!sameDeal || ups(after) > ups(before)) cues.push("brim-card");
    // A Duel's fold ends the Deal at once, so the next Deal opening from a betting turn is that fold.
    if (sameDeal ? after.folded.length > before.folded.length : before.step === "betting") cues.push("brim-fold");
    // The pot is paid as the showdown opens, or at once when a fold ends a Deal; a Brimming Table showing a guest go out has paid it already.
    if (sameDeal ? after.step === "showdown" && before.step !== "showdown" : before.step !== "showdown" && before.step !== "announced") cues.push("brim-payout");
    return cues;
  }
  if (before?.type === "folly" && after?.type === "folly" && before.commissionNumber === after.commissionNumber) {
    const cues: CueId[] = [];
    const undercuts = (v: typeof before) => Object.values(v.pledges).filter((p) => p.undercut).length;
    if ((before.step === "opening" && after.step === "undercut") || undercuts(after) > undercuts(before)) cues.push("folly-undercut");
    if (before.step === "build" && after.step === "build" && after.moves.length > before.moves.length) {
      const last = after.moves[after.moves.length - 1]!;
      cues.push(last.type === "flip" ? "folly-flip" : "folly-drop");
    }
    return cues;
  }
  return [];
}
