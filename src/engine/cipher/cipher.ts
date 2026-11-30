import type { CipherDef, CipherView, GuestId, MatchResult } from "../../shared/types";
import type { MatchType } from "../match-type";
import { checkSecret, drawSecret } from "./secret";

/** What a Cipher match holds. For now it ends once the secrets are set: the turns come next. */
export interface CipherState {
  def: CipherDef;
  guests: [GuestId, GuestId];
  seed: number;
  step: "secret" | "done";
  /** Private: each guest's secret, null until submitted or drawn. */
  secrets: Record<GuestId, string[] | null>;
  /** Who submitted a secret of their own; the rest are drawn at the deadline. */
  submitted: GuestId[];
  deadline: number | null;
}

export type CipherAction = { type: "submitSecret"; tiles: string[] };

export const cipher: MatchType<CipherDef, CipherState, CipherAction> = {
  start(def, guests, seed, at) {
    return {
      state: {
        def: structuredClone(def),
        guests: [...guests],
        seed,
        step: "secret",
        secrets: { [guests[0]]: null, [guests[1]]: null },
        submitted: [],
        deadline: at + def.secretSeconds * 1000,
      },
      seed,
    };
  },

  apply(state, action, guest, now) {
    if (action.type !== "submitSecret" || !state.guests.includes(guest)) return { ok: false, reason: "no such step is running" };
    if (state.step !== "secret") return { ok: false, reason: "no such step is running" };
    if (state.submitted.includes(guest)) return { ok: false, reason: "you have already submitted" };
    if (state.deadline !== null && now >= state.deadline) return { ok: false, reason: "time is up" };
    const tiles = action.tiles;
    if (!Array.isArray(tiles) || tiles.some((t) => typeof t !== "string") || !checkSecret(tiles).ok) return { ok: false, reason: "that secret isn't valid" };
    const next = structuredClone(state);
    next.secrets[guest] = [...tiles];
    next.submitted.push(guest);
    if (next.submitted.length === next.guests.length) finish(next);
    return { ok: true, state: next };
  },

  tick(state, now) {
    if (state.step !== "secret" || state.deadline === null || now < state.deadline) return state;
    const next = structuredClone(state);
    // A guest who never submitted gets a random valid secret, drawn from the seed.
    for (const g of next.guests) {
      if (next.secrets[g] === null) [next.secrets[g], next.seed] = drawSecret(next.seed);
    }
    finish(next);
    return next;
  },

  nextDeadline: (state) => state.deadline,

  viewFor(state, guest): CipherView {
    const def = state.def;
    return {
      type: "cipher",
      step: state.step,
      secret: state.secrets[guest] ? [...state.secrets[guest]!] : null,
      submitted: state.submitted.includes(guest),
      ready: state.submitted.length,
      deadline: state.deadline,
      tiles: [...def.tiles],
      secretLength: def.secretLength,
    };
  },

  /** Until the turns exist, a match is over once the secrets are set, and counts as a tie. */
  result(state): MatchResult | null {
    return state.step === "done" ? { tie: true } : null;
  },
};

function finish(state: CipherState): void {
  state.step = "done";
  state.deadline = null;
}
