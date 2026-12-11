import type { MaskedHandDef, MaskedHandPicture, PreludeBeat } from "../shared/types";
import { MASKED_HAND_SETTINGS, MASKED_TABLE_SETTINGS } from "../engine/masked-hand/deal";

const beat = (seconds: number, caption: string, maskedHand: MaskedHandPicture): PreludeBeat => ({ seconds, caption, maskedHand });

const HOLD = { deal: 1, mine: [9, 9] };
const ANTE = { stacks: { ana: 59, ben: 59 }, pot: 2, cap: 59 };
const SHOWDOWN: MaskedHandPicture = {
  ...HOLD,
  step: "showdown",
  table: [9, 6, 10, 4],
  stacks: { ana: 43, ben: 43 },
  pot: 34,
  cap: 59,
  accusations: { ana: { rank: "straight", number: 10 }, ben: { rank: "pair", number: 10 } },
  accused: { ana: false, ben: true },
  shown: { ana: [9, 9], ben: [7, 8] },
};

/** The Prelude's script: our own words, played by Ana and Ben, the real Masked Hand screen drawn at each beat from Ana's side. */
const PRELUDE: PreludeBeat[] = [
  beat(15, "Welcome to The Masked Hand, played tonight by Ana and Ben. The cards run from one to ten, four of each, with no suits. Ana holds two hidden cards, nine and nine, and four table cards will turn up for both of you.", { ...HOLD, ...ANTE, step: "dealt", table: [9, 6] }),
  beat(15, "Your hand is the best five of your six cards. From strongest: four of a kind, full house, straight, three of a kind, two pair, pair, high card. With no suits there are no flushes, and a straight never wraps round.", { ...HOLD, ...ANTE, step: "dealt", table: [9, 6] }),
  beat(15, "Each Deal begins with an ante of one chip. There is no checking: you bet at least the minimum, or you fold. Ana bets three, and Ben may call, raise or fold. No bet may top the smaller stack, so here the cap is fifty-nine.", { ...HOLD, step: "betting", table: [9, 6], stacks: { ana: 56, ben: 59 }, pot: 5, cap: 59, bets: { ana: 3, ben: 0 }, turn: "ben" }),
  beat(11, "A raise must beat the current bet, and each round allows four raises. You have twenty seconds a turn, and a turn you miss is a fold.", { ...HOLD, step: "betting", table: [9, 6], stacks: { ana: 56, ben: 53 }, pot: 11, cap: 59, bets: { ana: 3, ben: 6 }, turn: "ana" }),
  beat(14, "Before the cards are shown, each of you may seal one Accusation: name a hand rank and a number. Both are revealed together. A hand that matches, even your own, falls to last. A miss costs nothing.", { ...HOLD, step: "accusing", table: [9, 6, 10, 4], stacks: { ana: 43, ben: 43 }, pot: 34, cap: 59, sealed: true }),
  beat(12, "At the showdown both hidden hands are shown, and the better hand takes the pot. Level hands split it, and an odd chip goes to the guest who acted second.", SHOWDOWN),
  beat(15, "To win, hold more chips after seven Deals, or be the one who can still pay the ante when the other can't. Equal chips is a tie: the match is played again, and never counts toward the best of three.", { ...HOLD, ...ANTE, step: "dealt", table: [9, 6] }),
  beat(13, "Now the worked example. Ana acts first. Both ante one, so the pot is two and the cap is fifty-nine. Ana holds nine nine, and Ben holds seven eight. The table turns up nine and six.", { ...HOLD, ...ANTE, step: "dealt", table: [9, 6] }),
  beat(10, "First round: Ana bets three, Ben raises to six, and Ana calls. The pot is fourteen.", { ...HOLD, step: "betting", table: [9, 6], stacks: { ana: 53, ben: 53 }, pot: 14, cap: 59, bets: { ana: 6, ben: 6 } }),
  beat(10, "The table turns up ten and four. Ana has three nines. Ben has a ten straight: six, seven, eight, nine, ten.", { ...HOLD, step: "turned", table: [9, 6, 10, 4], stacks: { ana: 53, ben: 53 }, pot: 14, cap: 59 }),
  beat(10, "Second round: Ana bets two, Ben raises to ten, and Ana calls. The pot is thirty-four.", { ...HOLD, step: "betting", table: [9, 6, 10, 4], stacks: { ana: 43, ben: 43 }, pot: 34, cap: 59, bets: { ana: 10, ben: 10 } }),
  beat(10, "Ana seals an Accusation of a ten straight, and Ben seals a pair of tens.", { ...HOLD, step: "accusing", table: [9, 6, 10, 4], stacks: { ana: 43, ben: 43 }, pot: 34, cap: 59, sealed: true }),
  beat(15, "Both are revealed together. Ana's hits: Ben's straight is turned up and falls to last, and Ben's misses. Ana's three nines take the pot, so Ana has seventy-seven chips and Ben forty-three. Now, a little time to think.", SHOWDOWN),
];

/** The Masked Hand: two guests bet on hands of hidden and table cards, and each may seal one Accusation that sinks a hand. */
export const THE_MASKED_HAND: MaskedHandDef = {
  id: "the-masked-hand",
  name: "The Masked Hand",
  type: "maskedHand",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Make the best five-card Hand from two Hidden cards and four Table cards, bet with no checking, and seal one Accusation. Most Chips after seven Deals wins.",
  rulesCard: {
    goal: "Finish 7 Deals with more Chips than your rival, or leave them unable to pay the ante.",
    play: [
      "40 cards (1–10, four each, no suits). Your Hand is the best 5 of 6 cards (2 Hidden cards + 4 Table cards).",
      "Hand ranks: four of a kind, full house, straight (top 5–10, no wrap), three of a kind, two pair, pair, high card.",
      "First actor alternates each Deal. Both ante 1 Chip (60 each to start); 2 Table cards turn up, bet (min 1), 2 more turn up, bet (min 2). No checking; cap is the smaller stack after the ante.",
      "Before showdown, each may seal 1 Accusation naming a rank and number: pair/three/four of a kind → repeated number; two pair → higher pair; full house → its three; straight → top number; high card → highest card.",
      "Any exact match, even your own, falls to last (a miss costs nothing).",
    ],
    win: [
      "A fold wins the Pot at once with no Accusation or showdown.",
      "At showdown, the best unaccused Hand takes the Pot (Hand rank → Hand numbers → Hidden cards; split if tied or all accused, odd Chip to second actor).",
      "Most Chips after 7 Deals wins (or rival cannot ante); equal Chips ties and is replayed.",
    ],
    limits: [
      "Deals: 7 max; 4 raises per betting pass.",
      "Betting turn: 20 s (missed → fold). Accusation: 20 s (missed → none).",
    ],
  },
  prelude: PRELUDE,
  thinkSeconds: { first: 120, later: 30 },
  ...MASKED_HAND_SETTINGS,
};

const T_HOLD = { deal: 1, mine: [9, 9], target: 80 };
const T_ANTE = { stacks: { ana: 59, ben: 59, cleo: 59, dev: 59 }, pot: 4, cap: 59 };
const T_SHOWDOWN: MaskedHandPicture = {
  ...T_HOLD,
  step: "showdown",
  table: [9, 6, 10, 4],
  stacks: { ana: 45, ben: 45, cleo: 45, dev: 59 },
  pot: 46,
  cap: 59,
  folded: ["dev"],
  accusations: { ana: { rank: "straight", number: 10 }, ben: { rank: "pair", number: 10 }, cleo: { rank: "straight", number: 9 }, dev: null },
  accused: { ana: false, ben: true, cleo: true, dev: false },
  shown: { ana: [9, 9], ben: [7, 8], cleo: [10, 2] },
};

/** The Masked Table's Prelude: our own words, played by Ana, Ben, Cleo and Dev, the real screen drawn at each beat from Ana's seat. */
const TABLE_PRELUDE: PreludeBeat[] = [
  beat(16, "Welcome to The Masked Table, played tonight by Ana, Ben, Cleo and Dev. The cards run from one to ten, four of each, with no suits. Ana holds two hidden cards, nine and nine, and four table cards will turn up for everyone.", { ...T_HOLD, ...T_ANTE, step: "dealt", table: [9, 6] }),
  beat(14, "Your hand is the best five of your six cards. From strongest: four of a kind, full house, straight, three of a kind, two pair, pair, high card. There are no flushes, and a straight never wraps round.", { ...T_HOLD, ...T_ANTE, step: "dealt", table: [9, 6] }),
  beat(18, "Each Deal begins with an ante of one chip, and you go round the table in seat order. There is no checking: you bet at least the minimum, or you fold. You may raise, call or fold. No bet may top the smallest stack at the table, so here the cap is fifty-nine.", { ...T_HOLD, step: "betting", table: [9, 6], stacks: { ana: 56, ben: 59, cleo: 59, dev: 59 }, pot: 7, cap: 59, bets: { ana: 3, ben: 0, cleo: 0, dev: 0 }, turn: "ben" }),
  beat(17, "Before the cards are shown, everyone still in may seal one Accusation: name a hand rank and a number. All are revealed together. A hand that matches, even your own, falls to last. Two of you may name the same hand, and a miss costs nothing.", { ...T_HOLD, step: "accusing", table: [9, 6, 10, 4], stacks: { ana: 45, ben: 45, cleo: 45, dev: 59 }, pot: 46, cap: 59, folded: ["dev"], sealed: true }),
  beat(15, "At the showdown the hidden hands still in are shown, and the best hand that wasn't accused takes the pot. Level hands split it, and an odd chip goes to the first of them after the guest who acted first.", T_SHOWDOWN),
  beat(17, "Here is the target: sixty chips times the guests, divided by one fewer, so eighty for four of you. Reach it and you are safe: you keep exactly the target and leave the table. Your surplus is a Gift, shared among those still playing.", { ...T_HOLD, step: "dealt", table: [9, 6], stacks: { ana: 59, ben: 59, cleo: 59, dev: 59 }, pot: 4, cap: 59 }),
  beat(17, "Run out of chips and you're out, with no way back. When the match ends, the safe guests rank first, in the order they got there, then the table by chips. The last one left at the table ranks below everyone safe, and is the one nobody wants to be.", { ...T_HOLD, step: "dealt", table: [9, 6], stacks: { ana: 59, ben: 59, cleo: 59, dev: 59 }, pot: 4, cap: 59 }),
  beat(17, "Now the worked example. Four guests, so the target is eighty. Ana acts first. Everyone antes one, so the pot is four and the cap is fifty-nine. Ana holds nine nine, Ben seven eight, Cleo ten two, Dev three four. The table turns up nine and six.", { ...T_HOLD, ...T_ANTE, step: "dealt", table: [9, 6] }),
  beat(11, "First round: Ana bets three and Ben calls. Cleo raises to six, and Dev folds. Ana and Ben call. The pot is twenty-two.", { ...T_HOLD, step: "betting", table: [9, 6], stacks: { ana: 53, ben: 53, cleo: 53, dev: 59 }, pot: 22, cap: 59, folded: ["dev"], bets: { ana: 6, ben: 6, cleo: 6, dev: 0 } }),
  beat(14, "The table turns up ten and four. Ana has three nines. Ben has a ten straight. Cleo has a pair of tens. Second round: Ana bets two, Ben raises to eight, and Cleo and Ana call. The pot is forty-six.", { ...T_HOLD, step: "betting", table: [9, 6, 10, 4], stacks: { ana: 45, ben: 45, cleo: 45, dev: 59 }, pot: 46, cap: 59, folded: ["dev"], bets: { ana: 8, ben: 8, cleo: 8, dev: 0 } }),
  beat(11, "Ana accuses a ten straight, Ben a pair of tens, and Cleo a nine straight. Ana's hits Ben's straight, and Ben's hits Cleo's pair: both fall to last. Cleo's misses.", { ...T_HOLD, step: "accusing", table: [9, 6, 10, 4], stacks: { ana: 45, ben: 45, cleo: 45, dev: 59 }, pot: 46, cap: 59, folded: ["dev"], sealed: true }),
  beat(19, "Ana's three nines take the pot of ninety-one chips. She is safe, keeps eighty, and her Gift of eleven goes to the table: three each to Ben, Cleo and Dev, and the odd two to Ben and Cleo. Ben has forty-nine, Cleo forty-nine, Dev sixty-two, and they play on. Now, a little time to think.", T_SHOWDOWN),
];

const TABLE_SUMMARY =
  "Play The Masked Hand with three to six guests. Reach the Target to become Safe, sending Chips above it as a Gift; don't finish last.";

/** The Masked Table: the Masked Hand played by three to six guests at once, as a race to be safe. */
export const THE_MASKED_TABLE: MaskedHandDef = {
  id: "the-masked-table",
  name: "The Masked Table",
  type: "maskedHand",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary: TABLE_SUMMARY,
  rulesCard: {
    goal: "Reach the Target chip count to become Safe, and never finish last at the table.",
    play: [
      "3 to 6 guests, 60 Chips each, 40 cards (1–10, four each, no suits). Best 5 of 6 cards (2 Hidden cards + 4 Table cards).",
      "Hand ranks: four of a kind, full house, straight (top 5–10, no wrap), three of a kind, two pair, pair, high card.",
      "All at the table ante 1 Chip; 2 Table cards turn up, bet in seat order (min 1), 2 more turn up, bet (min 2). No checking; cap is smallest stack dealt in after the ante.",
      "Before showdown, each may seal 1 Accusation (same rank-number rule as The Masked Hand): any exact match, even yours, falls to last.",
      "Target: 90 (3 guests), 80 (4), 75 (5), or 72 (6). Reach it after a Pot to keep the Target and leave Safe; Chips above it become a Gift split among the table.",
      "Unable to pay the 1-Chip ante → Out (no comeback).",
    ],
    win: [
      "If all but one fold, that guest takes the Pot with no Accusations. Otherwise the best unaccused Hand wins (split if tied or all accused; odd Chip in seat order from the Deal's first actor).",
      "Ranking: Safe guests first (in order made Safe; same Pot: more Chips before Gift), then table guests by Chips, then Out guests (last Out, then more Chips at Deal start), then leavers.",
      "Odd Gift Chips go one each in seat order after the Safe or leaving guest; leavers' Chips also become a Gift. Ends at 1 or 0 table guests, or 10 Deals (never replayed).",
    ],
    limits: [
      "Deals: 10 max; 4 raises per betting pass.",
      "Betting turn: 20 s (5 s Grace if absent, missed → fold). Accusation: 20 s (missed → none).",
    ],
  },
  prelude: TABLE_PRELUDE,
  thinkSeconds: { first: 120, later: 30 },
  ...MASKED_TABLE_SETTINGS,
};
