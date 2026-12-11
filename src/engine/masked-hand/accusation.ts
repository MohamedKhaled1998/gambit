import { ACCUSATION_FIRST_NUMBER as FIRST_NUMBER, type GuestId } from "../../shared/types";
import { openSealed, sealedPresence, sealedReady, sealedResult, submitSealed, tickSealed, type SealedStep } from "../sealed-step";
import type { MaskedHandSettings } from "./deal";
import { bestHand, compareGuests, type HandRank } from "./hands";

/** A sealed Accusation: a hand rank and the number it names. null is no Accusation. */
export interface Accusation {
  rank: HandRank;
  number: number;
}

const LAST_NUMBER = 10;

export function isAccusable(a: Accusation): boolean {
  return a.rank in FIRST_NUMBER && Number.isInteger(a.number) && a.number >= FIRST_NUMBER[a.rank] && a.number <= LAST_NUMBER;
}

export interface ShowdownResult {
  accusations: Record<GuestId, Accusation | null>;
  /** Whether each showdown guest's Accusation matched any showdown hand. */
  hits: Record<GuestId, boolean>;
  /** Whose hand an Accusation matched exactly, the accuser's own included. */
  accused: Record<GuestId, boolean>;
  /** Each showdown guest's best five-card hand. */
  hands: Record<GuestId, { rank: HandRank; numbers: number[] }>;
  winners: GuestId[];
  /** What each guest takes from the pot. */
  payouts: Record<GuestId, number>;
}

/** The Accusations then the showdown of a Deal that no guest folded, for any guests in the Deal. */
export interface AccusationPhase {
  status: "accusing" | "showdown" | "done";
  step: SealedStep<Accusation | null>;
  hidden: Record<GuestId, number[]>;
  table: number[];
  pot: number;
  /** Who takes an odd chip first: the guest who acted second in the Deal, then on in turn. */
  oddChipOrder: GuestId[];
  showdownMs: number;
  /** When the showdown's 5 s ends; set once the Accusations are revealed. */
  showdownEndsAt: number | null;
  showdown: ShowdownResult | null;
}

export function openAccusations(
  settings: MaskedHandSettings,
  guests: readonly GuestId[],
  hidden: Record<GuestId, number[]>,
  table: number[],
  pot: number,
  oddChipOrder: readonly GuestId[],
  isHere: (guest: GuestId) => boolean,
  now: number,
): AccusationPhase {
  const step = openSealed<Accusation | null>(guests, isHere, null, now, Math.round(settings.accusationSeconds * 1000));
  return reveal({
    status: "accusing", step, hidden, table, pot, oddChipOrder: [...oddChipOrder],
    showdownMs: Math.round(settings.showdownSeconds * 1000), showdownEndsAt: null, showdown: null,
  }, now);
}

/** Once the sealed step is revealed, the showdown starts at `now`. */
function reveal(p: AccusationPhase, now: number): AccusationPhase {
  if (p.status !== "accusing" || p.step.status !== "revealed") return p;
  return { ...p, status: "showdown", showdownEndsAt: now + p.showdownMs, showdown: settle(p, sealedResult(p.step)) };
}

export function accuse(
  p: AccusationPhase,
  guest: GuestId,
  accusation: Accusation | null,
  now = 0,
): { ok: true; state: AccusationPhase } | { ok: false; reason: "no such hand" | "the step is closed" | "not in this step" | "already acted" } {
  if (accusation && !isAccusable(accusation)) return { ok: false, reason: "no such hand" };
  const r = submitSealed(p.step, guest, accusation);
  if (!r.ok) return r;
  return { ok: true, state: reveal({ ...p, step: r.state }, now) };
}

export function accusationPresence(p: AccusationPhase, guest: GuestId, here: boolean, now = 0): AccusationPhase {
  return reveal({ ...p, step: sealedPresence(p.step, guest, here) }, now);
}

export const accusationReady = (p: AccusationPhase) => sealedReady(p.step);

export function accusationDeadline(p: AccusationPhase): number | null {
  if (p.status === "accusing") return p.step.endsAt;
  return p.status === "showdown" ? p.showdownEndsAt : null;
}

export function tickAccusations(p: AccusationPhase, now: number): AccusationPhase {
  if (p.status === "accusing") return reveal({ ...p, step: tickSealed(p.step, now) }, p.step.endsAt);
  if (p.status === "showdown" && now >= p.showdownEndsAt!) return { ...p, status: "done" };
  return p;
}

function settle(p: AccusationPhase, accusations: Record<GuestId, Accusation | null>): ShowdownResult {
  const guests = p.step.guests;
  const named = Object.values(accusations).filter((a): a is Accusation => a !== null);
  const hands = Object.fromEntries(guests.map((g) => [g, bestHand(p.hidden[g]!, p.table)]));
  const accused = Object.fromEntries(
    guests.map((g) => {
      const hand = hands[g]!;
      return [g, named.some((a) => a.rank === hand.rank && a.number === hand.numbers[0])];
    }),
  );
  const hits = Object.fromEntries(
    guests.map((g) => {
      const mine = accusations[g];
      return [g, !!mine && guests.some((h) => hands[h]!.rank === mine.rank && hands[h]!.numbers[0] === mine.number)];
    }),
  );
  // Accused hands fall below every unaccused hand; accused hands among themselves are level.
  const beats = (a: GuestId, b: GuestId) =>
    accused[a] !== accused[b] ? (accused[a] ? -1 : 1) : accused[a] ? 0 : compareGuests({ hidden: p.hidden[a]!, table: p.table }, { hidden: p.hidden[b]!, table: p.table });
  let winners: GuestId[] = [];
  for (const g of guests) {
    if (winners.length === 0) winners = [g];
    else {
      const c = beats(g, winners[0]!);
      if (c > 0) winners = [g];
      else if (c === 0) winners.push(g);
    }
  }
  const share = Math.floor(p.pot / winners.length);
  const payouts = Object.fromEntries(guests.map((g) => [g, winners.includes(g) ? share : 0]));
  const odd = p.oddChipOrder.filter((g) => winners.includes(g));
  for (let i = 0; i < p.pot - share * winners.length; i++) payouts[odd[i % odd.length]!]! += 1;
  return { accusations, hits, accused, hands, winners, payouts };
}
