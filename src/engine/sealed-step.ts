import type { GuestId } from "../shared/types";

/**
 * A sealed step: every guest still in acts at once and the acts stay hidden until all are revealed together.
 * It closes once every present guest has acted, or at its deadline; a guest who hasn't acted gets the step's worst result.
 * Pure, for any guest list.
 */
export interface SealedStep<T> {
  guests: GuestId[];
  here: Record<GuestId, boolean>;
  worst: T;
  endsAt: number;
  /** Hidden until the step is revealed. */
  acts: Record<GuestId, T>;
  status: "open" | "revealed";
}

export function openSealed<T>(guests: readonly GuestId[], isHere: (guest: GuestId) => boolean, worst: T, now: number, ms: number): SealedStep<T> {
  const step: SealedStep<T> = {
    guests: [...guests],
    here: Object.fromEntries(guests.map((g) => [g, isHere(g)])),
    worst,
    endsAt: now + ms,
    acts: {},
    status: "open",
  };
  return closeIfDone(step);
}

const waitingOn = <T>(s: SealedStep<T>) => s.guests.filter((g) => s.here[g]);

function closeIfDone<T>(s: SealedStep<T>): SealedStep<T> {
  const waiting = waitingOn(s);
  if (s.status === "open" && waiting.length > 0 && waiting.every((g) => g in s.acts)) return { ...s, status: "revealed" };
  return s;
}

export function submitSealed<T>(
  s: SealedStep<T>,
  guest: GuestId,
  value: T,
): { ok: true; state: SealedStep<T> } | { ok: false; reason: "the step is closed" | "not in this step" | "already acted" } {
  if (s.status !== "open") return { ok: false, reason: "the step is closed" };
  if (!s.guests.includes(guest)) return { ok: false, reason: "not in this step" };
  if (guest in s.acts) return { ok: false, reason: "already acted" };
  return { ok: true, state: closeIfDone({ ...s, acts: { ...s.acts, [guest]: value } }) };
}

export function sealedPresence<T>(s: SealedStep<T>, guest: GuestId, here: boolean): SealedStep<T> {
  if (!s.guests.includes(guest)) return s;
  return closeIfDone({ ...s, here: { ...s.here, [guest]: here } });
}

/** Marks a guest who left as absent and removes any pending act, closing if all remaining present guests have acted. */
export function sealedDrop<T>(s: SealedStep<T>, guest: GuestId): SealedStep<T> {
  if (!s.guests.includes(guest) || s.status !== "open") return s;
  const { [guest]: _, ...acts } = s.acts;
  return sealedPresence({ ...s, acts }, guest, false);
}

/** The ready count: present guests who have acted, of the present guests. */
export function sealedReady<T>(s: SealedStep<T>): { ready: number; of: number } {
  const waiting = waitingOn(s);
  return { ready: waiting.filter((g) => g in s.acts).length, of: waiting.length };
}

export function sealedDeadline<T>(s: SealedStep<T>): number | null {
  return s.status === "open" ? s.endsAt : null;
}

export function tickSealed<T>(s: SealedStep<T>, now: number): SealedStep<T> {
  return s.status === "open" && now >= s.endsAt ? { ...s, status: "revealed" } : s;
}

/** Every guest's act, the worst result for those who didn't act. Only once revealed. */
export function sealedResult<T>(s: SealedStep<T>): Record<GuestId, T> {
  if (s.status !== "revealed") throw new Error("A sealed step's acts are hidden until it is revealed");
  return Object.fromEntries(s.guests.map((g) => [g, g in s.acts ? s.acts[g]! : s.worst]));
}
