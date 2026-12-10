import type { CipherDef, MatchDef } from "../shared/types";
import { THE_MASKED_HAND, THE_MASKED_TABLE } from "./masked-hand";
import { THE_QUADRILLE } from "./quadrille";
import { THE_VIGIL } from "./vigil";
import { THE_WEAVE } from "./weave";

/** The Cipher: each guest builds a secret equation of nine tiles, then they guess each other's. */
export const THE_CIPHER: CipherDef = {
  id: "the-cipher",
  name: "The Cipher",
  type: "cipher",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Build a secret equation of nine tiles, using 0–9 + − × ÷ ^ =: one =, both sides equal, no operators side by side or at an end, no leading zeros, every ÷ exact, no 0^0. Then guess each other's secret. Only one of you cracking it wins.",
  workedExample: "Ana can't use 08+73=9^2, which starts with a zero. She builds 18+63=9^2 instead: 18 plus 63 is 81, and 9 squared is 81.",
  rulesCard: [
    "Build a secret equation of nine tiles, using 0–9 + − × ÷ ^ =: one =, both sides equal, no operators side by side or at an end, no leading zeros, every ÷ exact, no 0^0. Then guess each other's secret.",
    "Green ✓: right place. Yellow ↔: elsewhere. Red ✕: not in it. Only one of you cracking it wins; if you both crack it on the same turn, it is a tie and is played again.",
    "Precedence: ^ first, right to left; then × and ÷; then + and −.",
    "Timings: 5 minutes to build your secret, 5 minutes a turn. A secret you miss is drawn at random; a guess you miss is an empty row.",
    "Example: Ana can't use 08+73=9^2, which starts with a zero. She builds 18+63=9^2 instead: 18 plus 63 is 81, and 9 squared is 81.",
  ].join("\n\n"),
  prelude: [
    { seconds: 7, scene: "title", caption: "Welcome to The Cipher: a duel of secret equations, played tonight by Ana and Ben." },
    { seconds: 8, scene: "tiles", caption: "Everything is built from sixteen tiles: the digits nought to nine, plus, minus, times, divide, power and equals." },
    { seconds: 9, scene: "tiles", caption: "Each of you builds a secret of nine tiles. Tiles may repeat, and you have five minutes to build it." },
    { seconds: 16, scene: "rules", caption: "A secret must have exactly one equals, with both sides equal. No two operators side by side, none at either end, no number with a leading zero, and every divide exact. Power goes first, right to left, then times and divide, then plus and minus." },
    { seconds: 14, scene: "rules", caption: "Ana's 18+63=9^2 is valid: eighteen plus sixty-three is eighty-one, and nine squared is eighty-one. Her 08+73=9^2 is not, for the leading zero." },
    { seconds: 12, scene: "secrets", caption: "Now the worked example. Ana keeps 18+63=9^2. Ben keeps 2\u00d73^2=9\u00d72. Each sees only their own." },
    { seconds: 10, scene: "guesses", caption: "Then you take turns at once. Ana guesses Ben's secret; Ben guesses Ana's. Neither can copy the other, for both guesses are revealed together." },
    { seconds: 11, scene: "green", caption: "Every tile of a guess earns a clue. Green, with a tick, means the secret has that tile in that very place. Ana's first 2, her times and her power are all green." },
    { seconds: 10, scene: "yellow", caption: "Yellow, with a two-way arrow, means the secret has the tile, but elsewhere. Ana's 9 and 3 are yellow: both are in Ben's secret, in other places." },
    { seconds: 13, scene: "red", caption: "Red, with a cross, means the secret has no more of that tile. Ana's plus and her 8 are red. A repeated tile never overstates: a second copy turns red once the secret's copies are used up." },
    { seconds: 9, scene: "win", caption: "To win, be the only one to guess the other's secret exactly. Guess exactly on the same turn as your rival, and it is a tie." },
    { seconds: 8, scene: "win", caption: "A tie is played again with fresh secrets, and never counts toward the best of three. Now, a little time to think." },
  ],
  thinkSeconds: { first: 90, later: 30 },
  tiles: [..."0123456789", "+", "−", "×", "÷", "^", "="],
  secretLength: 9,
  secretSeconds: 300,
  turnSeconds: 300,
  example: { anaSecret: "18+63=9^2", benSecret: "2×3^2=9×2", anaGuess: "2×9^2=3+8", benGuess: "81−63=9×2" },
};

/** Every match the game can draw. */
export const LIBRARY: readonly MatchDef[] = [THE_CIPHER, THE_WEAVE, THE_QUADRILLE, THE_VIGIL, THE_MASKED_HAND, THE_MASKED_TABLE];
