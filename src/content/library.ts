import type { CipherDef, MatchDef } from "../shared/types";

/** The Cipher: each guest builds a secret equation of nine tiles, then they guess each other's. */
export const THE_CIPHER: CipherDef = {
  id: "the-cipher",
  name: "The Cipher",
  type: "cipher",
  rulesSummary:
    "Build a secret equation of nine tiles, using 0–9 + − × ÷ ^ =: one =, both sides equal, no operators side by side or at an end, no leading zeros, every ÷ exact, no 0^0. Then guess each other's secret. Only one of you cracking it wins.",
  workedExample: "Ana can't use 08+73=9^2, which starts with a zero. She builds 18+63=9^2 instead: 18 plus 63 is 81, and 9 squared is 81.",
  prelude: [
    { seconds: 8, caption: "Each of you builds a secret equation from nine tiles: the digits, plus, minus, times, divide, power and one equals." },
    { seconds: 10, caption: "Both sides must be equal, with no leading zeros, no operators side by side or at an end, and every divide exact. Power goes first, right to left, then times and divide, then plus and minus." },
    { seconds: 8, caption: "Ana's 18+63=9^2 is a valid secret. Her 08+73=9^2 is not, for the leading zero." },
    { seconds: 8, caption: "Then you take turns at once: each guesses the other's secret, and both guesses are revealed together." },
    { seconds: 8, caption: "A green tick is the right place, a yellow arrow is elsewhere, a red cross is not in it. Only one of you cracking it wins; a tie is played again." },
  ],
  thinkSeconds: { first: 90, later: 30 },
  tiles: [..."0123456789", "+", "−", "×", "÷", "^", "="],
  secretLength: 9,
  secretSeconds: 300,
  turnSeconds: 300,
};

/** Every match the game can draw. */
export const LIBRARY: readonly MatchDef[] = [THE_CIPHER];
