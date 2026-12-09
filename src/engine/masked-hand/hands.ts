/** The Masked Hand's hands: the best five of six cards, no suits, no flushes, no wrap-around straights. */

export const HAND_RANKS = ["high-card", "pair", "two-pair", "three-of-a-kind", "straight", "full-house", "four-of-a-kind"] as const;
export type HandRank = (typeof HAND_RANKS)[number];

/** A guest's hand: its rank and the numbers that order it among hands of that rank. */
export interface Hand {
  rank: HandRank;
  /** Most significant first: a full house by its three then its pair; two pair by the higher then the lower; a straight by its top, a high card by its highest; the rest are not counted. */
  numbers: number[];
}

const strength = (rank: HandRank) => HAND_RANKS.indexOf(rank);

/** The hand five cards make. */
export function handOf(five: readonly number[]): Hand {
  const counts = new Map<number, number>();
  for (const c of five) counts.set(c, (counts.get(c) ?? 0) + 1);
  // Numbers by how often they occur, then by size: the order that decides ties inside a rank.
  const numbers = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(([n]) => n);
  const shape = [...counts.values()].sort((a, b) => b - a).join("");
  // Kickers are not part of the hand's numbers: the hidden cards break those ties.
  if (shape === "41") return { rank: "four-of-a-kind", numbers: numbers.slice(0, 1) };
  if (shape === "32") return { rank: "full-house", numbers };
  if (shape === "311") return { rank: "three-of-a-kind", numbers: numbers.slice(0, 1) };
  if (shape === "221") return { rank: "two-pair", numbers: numbers.slice(0, 2) };
  if (shape === "2111") return { rank: "pair", numbers: numbers.slice(0, 1) };
  const sorted = [...five].sort((a, b) => b - a);
  if (sorted[0]! - sorted[4]! === 4) return { rank: "straight", numbers: [sorted[0]!] };
  return { rank: "high-card", numbers: [sorted[0]!] };
}

/** Positive when `a` is the stronger hand, negative when `b` is, 0 when level. Hidden cards are not looked at. */
export function compareHands(a: Hand, b: Hand): number {
  const byRank = strength(a.rank) - strength(b.rank);
  if (byRank !== 0) return byRank;
  for (let i = 0; i < Math.max(a.numbers.length, b.numbers.length); i++) {
    const d = (a.numbers[i] ?? 0) - (b.numbers[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** The best five of a guest's two hidden and the table cards (any number of cards, at least five). */
export function bestHand(hidden: readonly number[], table: readonly number[]): Hand {
  const cards = [...hidden, ...table];
  if (cards.length < 5) throw new Error("A hand needs at least five cards");
  let best: Hand | null = null;
  const pick = (from: number, chosen: number[]) => {
    if (chosen.length === 5) {
      const hand = handOf(chosen);
      if (!best || compareHands(hand, best) > 0) best = hand;
      return;
    }
    for (let i = from; i < cards.length; i++) pick(i + 1, [...chosen, cards[i]!]);
  };
  pick(0, []);
  return best!;
}

/**
 * Who takes a showdown between two guests, ignoring Accusations:
 * hand rank, the hand's numbers, the higher hidden card, the other hidden card, then a split (0).
 * Positive when the first guest wins, negative when the second does.
 */
export function compareGuests(
  a: { hidden: readonly number[]; table: readonly number[] },
  b: { hidden: readonly number[]; table: readonly number[] },
): number {
  const byHand = compareHands(bestHand(a.hidden, a.table), bestHand(b.hidden, b.table));
  if (byHand !== 0) return byHand;
  const ah = [...a.hidden].sort((x, y) => y - x);
  const bh = [...b.hidden].sort((x, y) => y - x);
  return ah[0]! - bh[0]! || ah[1]! - bh[1]!;
}
