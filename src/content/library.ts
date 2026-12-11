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
    "Build a hidden 9-tile Secret, then both guess at once each Turn. Be the only guest to crack your rival's Secret to win.",
  rulesCard: {
    goal: "Crack your rival's 9-tile Secret before they crack yours.",
    play: [
      "Build a valid 9-tile Secret (0–9 + − × ÷ ^ =): one =, equal sides, no adjacent or edge operators, no leading zeros, exact ÷, and no 0^0.",
      "Order of operations: ^ first (right to left), then × and ÷, then + and −.",
      "Each Turn, both guests submit a 9-tile Guess (need not be valid); both are revealed together.",
      "Clues: Green ✓ right place, Yellow ↔ elsewhere, Red ✕ not in it (repeated tiles never overstate).",
    ],
    win: [
      "Be the only guest to match your rival's Secret on a Turn.",
      "If both match on the same Turn, the match ties and is replayed with fresh Secrets.",
    ],
    limits: [
      "Secret: 5 min (missed → random valid Secret).",
      "Turn: 5 min, unlimited Turns (missed → empty row with no Clues).",
    ],
  },
  explainer: {
    video: "cipher",
    durationSeconds: 48,
    script: {
      en: "Build a hidden nine-tile Secret from digits zero to nine and six operators, with one equals sign. Both sides must match, with no leading zeros, no adjacent or edge operators, exact division, and no zero to the zero. Each Turn, both guests submit a nine-tile Guess at once, and both are revealed together. Green means right place, yellow means elsewhere, and red means no more copies in the Secret. Be the only guest to crack your rival's Secret to win. A tie is replayed with fresh Secrets.",
    },
    captions: {
      en: [
        { startSeconds: 0, endSeconds: 10, text: "Build a hidden nine-tile Secret from digits zero to nine and six operators, with one equals sign." },
        { startSeconds: 10, endSeconds: 22, text: "Both sides must match, with no leading zeros, no adjacent or edge operators, exact division, and no zero to the zero." },
        { startSeconds: 22, endSeconds: 34, text: "Each Turn, both guests submit a nine-tile Guess at once, and both are revealed together." },
        { startSeconds: 34, endSeconds: 42, text: "Green means right place, yellow means elsewhere, and red means no more copies in the Secret." },
        { startSeconds: 42, endSeconds: 48, text: "Be the only guest to crack your rival's Secret to win. A tie is replayed with fresh Secrets." },
      ],
    },
  },
  thinkSeconds: { first: 90, later: 30 },
  tiles: [..."0123456789", "+", "−", "×", "÷", "^", "="],
  secretLength: 9,
  secretSeconds: 300,
  turnSeconds: 300,
};

/** Every match the game can draw. */
export const LIBRARY: readonly MatchDef[] = [THE_CIPHER, THE_WEAVE, THE_QUADRILLE, THE_VIGIL, THE_MASKED_HAND, THE_MASKED_TABLE];
