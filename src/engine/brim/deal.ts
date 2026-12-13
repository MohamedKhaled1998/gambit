import type { BrimSettings } from "../../shared/types";
import { drawInt, shuffle } from "../random";

export type { BrimSettings };

/** The Brim's settings: 35 cards, a brim of 5 to 12, three cards each, 60 chips, up to 7 Deals. */
export const BRIM_SETTINGS: BrimSettings = {
  deck: [
    { value: 7, copies: 1 },
    { value: 6, copies: 2 },
    { value: 5, copies: 3 },
    { value: 4, copies: 4 },
    { value: 3, copies: 5 },
    { value: 2, copies: 6 },
    { value: 1, copies: 7 },
    { value: -1, copies: 7 },
  ],
  brim: { min: 5, max: 12 },
  cardsDealt: 3,
  startingChips: 60,
  ante: 1,
  minimumBet: [1, 2],
  raises: 4,
  deals: 7,
  dealShownSeconds: 3,
  pickSeconds: 15,
  turnSeconds: 20,
  refillSeconds: 10,
  showdownSeconds: 5,
};

/** The Brimming Table's settings: The Brim's, with 8 Deals at most and 3 s to show a guest going out. */
export const BRIMMING_TABLE_SETTINGS: BrimSettings = {
  ...BRIM_SETTINGS,
  deals: 8,
  outShownSeconds: 3,
};

export interface DealtBrim {
  brim: number;
  /** Each guest's dealt cards, in seat order and the order they were dealt. */
  goblets: number[][];
  /** What is left of the deck, in the order it is poured. */
  deck: number[];
  seed: number;
}

/** A Deal from the seed: the brim first, then a freshly shuffled full deck dealt to `guests` in seat order. */
export function dealBrim(settings: BrimSettings, guests: number, seed: number): DealtBrim {
  const [brim, afterBrim] = drawInt(seed, settings.brim.min, settings.brim.max);
  const full = settings.deck.flatMap(({ value, copies }) => Array.from({ length: copies }, () => value));
  const [shuffled, next] = shuffle(afterBrim, full);
  const goblets = Array.from({ length: guests }, (_, g) => shuffled.slice(g * settings.cardsDealt, (g + 1) * settings.cardsDealt));
  return { brim, goblets, deck: shuffled.slice(guests * settings.cardsDealt), seed: next };
}
