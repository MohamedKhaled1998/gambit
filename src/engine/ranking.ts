import type { GuestId, MatchResult, Ranking } from "../shared/types";

/**
 * Builds a Ranking from scores (higher is better) and an ordered list of tie-breaks (each higher is better).
 * Guests share a place only when the score and every tie-break are level; each place lists its guests in seat order.
 */
export function rankingOf(guests: readonly GuestId[], scores: Record<GuestId, number>, tieBreaks: readonly Record<GuestId, number>[] = []): Ranking {
  const key = (g: GuestId) => [scores[g] ?? 0, ...tieBreaks.map((t) => t[g] ?? 0)];
  const compare = (a: GuestId, b: GuestId) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i]! - ka[i]!;
    return 0;
  };
  const sorted = [...guests].sort(compare); // stable, so level guests keep seat order
  const places: Ranking = [];
  for (const g of sorted) {
    const last = places[places.length - 1];
    if (last && compare(last[0]!, g) === 0) last.push(g);
    else places.push([g]);
  }
  return places;
}

/** A Duel match's Ranking from how it ended: a win is `[[winner], [other]]`, a tie one shared place; null while it runs. */
export function duelRanking(guests: readonly GuestId[], outcome: MatchResult | null): Ranking | null {
  if (!outcome) return null;
  if ("tie" in outcome) return [[...guests]];
  return [[outcome.winner], guests.filter((g) => g !== outcome.winner)];
}

/** The two guests of a Duel match, from the guest list it was started with. */
export function duelGuests(guests: readonly GuestId[]): [GuestId, GuestId] {
  if (guests.length !== 2) throw new Error(`a Duel match plays exactly two guests, not ${guests.length}`);
  return [guests[0]!, guests[1]!];
}
