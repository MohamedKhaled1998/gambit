import type { GuestId } from "../shared/types";

/** The Grace: how long an absent guest's turn waits before it takes its worst result. */
export const GRACE_MS = 5000;

/** The guest after `from` in seat order who is still in; `from` themself if nobody else is, null if nobody is. */
export function nextInTurn(seats: readonly GuestId[], from: GuestId, isIn: (guest: GuestId) => boolean): GuestId | null {
  const at = seats.indexOf(from);
  for (let i = 1; i <= seats.length; i++) {
    const guest = seats[(at + i) % seats.length]!;
    if (isIn(guest)) return guest;
  }
  return null;
}

/** One guest's turn: its full time, and the moment its guest was last seen leaving, if they are away. */
export interface Turn {
  guest: GuestId;
  /** The end of the turn's full time. */
  endsAt: number;
  /** When the guest went away during this turn; null while they are here. */
  absentSince: number | null;
}

export function startTurn(guest: GuestId, here: boolean, at: number, turnMs: number): Turn {
  return { guest, endsAt: at + turnMs, absentSince: here ? null : at };
}

/** The turn's guest dropped (`here` false) or came back. */
export function turnPresence(turn: Turn, here: boolean, now: number): Turn {
  if (here) return { ...turn, absentSince: null };
  return turn.absentSince === null ? { ...turn, absentSince: now } : turn;
}

export function turnDeadline(turn: Turn): number {
  return turn.absentSince === null ? turn.endsAt : Math.min(turn.endsAt, turn.absentSince + GRACE_MS);
}

export function turnExpired(turn: Turn, now: number): boolean {
  return now >= turnDeadline(turn);
}
