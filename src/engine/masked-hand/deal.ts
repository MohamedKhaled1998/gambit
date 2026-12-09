import { shuffle } from "../random";

/** A Masked Hand match's settings: data, so a variant (more Deals, other stacks) changes only these. */
export interface MaskedHandSettings {
  /** Each number in the deck, and how many copies of each: 40 cards is four each of 1 to 10. */
  numbers: number;
  copies: number;
  hiddenCards: number;
  /** Table cards turned up in each betting round's turn: 2 then 2. */
  tableCards: number[];
  startingChips: number;
  ante: number;
  minimumBet: number[];
  raises: number;
  deals: number;
  dealShownSeconds: number;
  turnSeconds: number;
  accusationSeconds: number;
  showdownSeconds: number;
}

export const MASKED_HAND_SETTINGS: MaskedHandSettings = {
  numbers: 10,
  copies: 4,
  hiddenCards: 2,
  tableCards: [2, 2],
  startingChips: 60,
  ante: 1,
  minimumBet: [1, 2],
  raises: 4,
  deals: 7,
  dealShownSeconds: 3,
  turnSeconds: 20,
  accusationSeconds: 20,
  showdownSeconds: 5,
};

export interface DealtCards {
  /** Each guest's hidden cards, in seat order. */
  hidden: number[][];
  /** The table cards, in the order they are turned up. */
  table: number[];
  seed: number;
}

/** The deck from the seed: dealt hidden cards to each of `guests` in seat order, then the table cards. */
export function dealCards(settings: MaskedHandSettings, guests: number, seed: number): DealtCards {
  const deck: number[] = [];
  for (let n = 1; n <= settings.numbers; n++) for (let c = 0; c < settings.copies; c++) deck.push(n);
  const [shuffled, next] = shuffle(seed, deck);
  const hidden = Array.from({ length: guests }, (_, g) => shuffled.slice(g * settings.hiddenCards, (g + 1) * settings.hiddenCards));
  const start = guests * settings.hiddenCards;
  const table = shuffled.slice(start, start + settings.tableCards.reduce((a, b) => a + b, 0));
  return { hidden, table, seed: next };
}
