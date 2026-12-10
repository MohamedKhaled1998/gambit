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
  beat(11, "Welcome to The Masked Hand, played tonight by Ana and Ben. The cards run from one to ten, four of each, with no suits. Ana holds two hidden cards, nine and nine, and four table cards will turn up for both of you.", { ...HOLD, ...ANTE, step: "dealt", table: [9, 6] }),
  beat(12, "Your hand is the best five of your six cards. From strongest: four of a kind, full house, straight, three of a kind, two pair, pair, high card. With no suits there are no flushes, and a straight never wraps round.", { ...HOLD, ...ANTE, step: "dealt", table: [9, 6] }),
  beat(13, "Each Deal begins with an ante of one chip. There is no checking: you bet at least the minimum, or you fold. Ana bets three, and Ben may call, raise or fold. No bet may top the smaller stack, so here the cap is fifty-nine.", { ...HOLD, step: "betting", table: [9, 6], stacks: { ana: 56, ben: 59 }, pot: 5, cap: 59, bets: { ana: 3, ben: 0 }, turn: "ben" }),
  beat(11, "A raise must beat the current bet, and each round allows four raises. You have twenty seconds a turn, and a turn you miss is a fold.", { ...HOLD, step: "betting", table: [9, 6], stacks: { ana: 56, ben: 53 }, pot: 11, cap: 59, bets: { ana: 3, ben: 6 }, turn: "ana" }),
  beat(13, "Before the cards are shown, each of you may seal one Accusation: name a hand rank and a number. Both are revealed together. A hand that matches, even your own, falls to last. A miss costs nothing.", { ...HOLD, step: "accusing", table: [9, 6, 10, 4], stacks: { ana: 43, ben: 43 }, pot: 34, cap: 59, sealed: true }),
  beat(12, "At the showdown both hidden hands are shown, and the better hand takes the pot. Level hands split it, and an odd chip goes to the guest who acted second.", SHOWDOWN),
  beat(11, "To win, hold more chips after seven Deals, or be the one who can still pay the ante when the other can't. Equal chips is a tie: the match is played again, and never counts toward the best of three.", { ...HOLD, ...ANTE, step: "dealt", table: [9, 6] }),
  beat(10, "Now the worked example. Ana acts first. Both ante one, so the pot is two and the cap is fifty-nine. Ana holds nine nine, and Ben holds seven eight. The table turns up nine and six.", { ...HOLD, ...ANTE, step: "dealt", table: [9, 6] }),
  beat(10, "First round: Ana bets three, Ben raises to six, and Ana calls. The pot is fourteen.", { ...HOLD, step: "betting", table: [9, 6], stacks: { ana: 53, ben: 53 }, pot: 14, cap: 59, bets: { ana: 6, ben: 6 } }),
  beat(10, "The table turns up ten and four. Ana has three nines. Ben has a ten straight: six, seven, eight, nine, ten.", { ...HOLD, step: "turned", table: [9, 6, 10, 4], stacks: { ana: 53, ben: 53 }, pot: 14, cap: 59 }),
  beat(10, "Second round: Ana bets two, Ben raises to ten, and Ana calls. The pot is thirty-four.", { ...HOLD, step: "betting", table: [9, 6, 10, 4], stacks: { ana: 43, ben: 43 }, pot: 34, cap: 59, bets: { ana: 10, ben: 10 } }),
  beat(10, "Ana seals an Accusation of a ten straight, and Ben seals a pair of tens.", { ...HOLD, step: "accusing", table: [9, 6, 10, 4], stacks: { ana: 43, ben: 43 }, pot: 34, cap: 59, sealed: true }),
  beat(12, "Both are revealed together. Ana's hits: Ben's straight is turned up and falls to last, and Ben's misses. Ana's three nines take the pot, so Ana has seventy-seven chips and Ben forty-three. Now, a little time to think.", SHOWDOWN),
];

const EXAMPLE =
  "Ana acts first. Both ante 1 (pot 2; the cap is 59). Ana holds 9 9, Ben holds 7 8. The table turns up 9 6. First round: Ana bets 3; Ben raises to 6; Ana calls. Pot 14. The table turns up 10 4. Ana has three 9s; Ben has a 10 straight (6 7 8 9 10). Second round: Ana bets 2; Ben raises to 10; Ana calls. Pot 34. Accusations: Ana accuses a 10 straight; Ben accuses a pair of 10s. Ana's hits: Ben's straight is turned up and falls to last. Ben's misses. Showdown: Ana's three 9s take the pot. Ana has 77 chips, Ben 43.";

/** The Masked Hand: two guests bet on hands of hidden and table cards, and each may seal one Accusation that sinks a hand. */
export const THE_MASKED_HAND: MaskedHandDef = {
  id: "the-masked-hand",
  name: "The Masked Hand",
  type: "maskedHand",
  kind: "duel",
  guestCounts: [2],
  rulesSummary:
    "Two cards are yours, four are shared. Bet, call or fold; there's no checking, and no bet beats the smaller stack. Before the showdown, accuse one hand by name: if it's there, even yours, it falls to last. Most chips after seven Deals wins.",
  workedExample: EXAMPLE,
  rulesCard: [
    "Two cards are yours, four are shared. Bet, call or fold; there's no checking, and no bet beats the smaller stack. Before the showdown, accuse one hand by name: if it's there, even yours, it falls to last. Most chips after seven Deals wins.",
    "Cards: 40, four each of 1 to 10, no suits. Your hand is the best five of your six cards (two hidden, four on the table). From strongest: four of a kind, full house, straight (named by its top number, 5 to 10, no wrap-around), three of a kind, two pair, pair, high card. No flushes.",
    "A Deal: each antes 1 chip (60 chips each to start). Two table cards turn up, you bet, two more turn up, you bet again. No checking: your first action in a round is a bet of at least the minimum (1, then 2) or a fold. Your bets across a Deal never top the smaller stack after the ante. Four raises a round, both of you together; after that, call or fold. Who acts first alternates each Deal.",
    "Accusation: each of you may name one hand, a rank and a number, sealed and revealed together. A four of a kind, three of a kind or pair names its repeated number; a full house, the number of its three; a straight, its top number; two pair, the higher pair; a high card, the highest card. Any hand that matches exactly, even your own, falls below every hand that wasn't accused. A miss is free. If both hands are accused, the pot is split.",
    "Who takes the pot: a fold gives it to the other guest. Otherwise the better hand: rank, then its numbers (a full house by its three, then its pair; two pair by the higher pair, then the lower), then your higher hidden card, then the other. Still level, the pot is split, and an odd chip goes to the guest who acted second.",
    "Timings: 20 s a turn, and a turn you miss is a fold; 20 s for your Accusation, and one you miss is none; 5 s of showdown. Seven Deals at most. A guest who can't pay the ante loses at once; otherwise more chips wins. Equal chips is a tie and the match is played again.",
    `Example: ${EXAMPLE}`,
  ].join("\n\n"),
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
  beat(12, "Welcome to The Masked Table, played tonight by Ana, Ben, Cleo and Dev. The cards run from one to ten, four of each, with no suits. Ana holds two hidden cards, nine and nine, and four table cards will turn up for everyone.", { ...T_HOLD, ...T_ANTE, step: "dealt", table: [9, 6] }),
  beat(12, "Your hand is the best five of your six cards. From strongest: four of a kind, full house, straight, three of a kind, two pair, pair, high card. There are no flushes, and a straight never wraps round.", { ...T_HOLD, ...T_ANTE, step: "dealt", table: [9, 6] }),
  beat(14, "Each Deal begins with an ante of one chip, and you go round the table in seat order. There is no checking: you bet at least the minimum, or you fold. You may raise, call or fold. No bet may top the smallest stack at the table, so here the cap is fifty-nine.", { ...T_HOLD, step: "betting", table: [9, 6], stacks: { ana: 56, ben: 59, cleo: 59, dev: 59 }, pot: 7, cap: 59, bets: { ana: 3, ben: 0, cleo: 0, dev: 0 }, turn: "ben" }),
  beat(14, "Before the cards are shown, everyone still in may seal one Accusation: name a hand rank and a number. All are revealed together. A hand that matches, even your own, falls to last. Two of you may name the same hand, and a miss costs nothing.", { ...T_HOLD, step: "accusing", table: [9, 6, 10, 4], stacks: { ana: 45, ben: 45, cleo: 45, dev: 59 }, pot: 46, cap: 59, folded: ["dev"], sealed: true }),
  beat(12, "At the showdown the hidden hands still in are shown, and the best hand that wasn't accused takes the pot. Level hands split it, and an odd chip goes to the first of them after the guest who acted first.", T_SHOWDOWN),
  beat(13, "Here is the target: sixty chips times the guests, divided by one fewer, so eighty for four of you. Reach it and you are safe: you keep exactly the target and leave the table. Your surplus is a Gift, shared among those still playing.", { ...T_HOLD, step: "dealt", table: [9, 6], stacks: { ana: 59, ben: 59, cleo: 59, dev: 59 }, pot: 4, cap: 59 }),
  beat(12, "Run out of chips and you're out, with no way back. When the match ends, the safe guests rank first, in the order they got there, then the table by chips. The last one left at the table ranks below everyone safe, and is the one nobody wants to be.", { ...T_HOLD, step: "dealt", table: [9, 6], stacks: { ana: 59, ben: 59, cleo: 59, dev: 59 }, pot: 4, cap: 59 }),
  beat(11, "Now the worked example. Four guests, so the target is eighty. Ana acts first. Everyone antes one, so the pot is four and the cap is fifty-nine. Ana holds nine nine, Ben seven eight, Cleo ten two, Dev three four. The table turns up nine and six.", { ...T_HOLD, ...T_ANTE, step: "dealt", table: [9, 6] }),
  beat(11, "First round: Ana bets three and Ben calls. Cleo raises to six, and Dev folds. Ana and Ben call. The pot is twenty-two.", { ...T_HOLD, step: "betting", table: [9, 6], stacks: { ana: 53, ben: 53, cleo: 53, dev: 59 }, pot: 22, cap: 59, folded: ["dev"], bets: { ana: 6, ben: 6, cleo: 6, dev: 0 } }),
  beat(11, "The table turns up ten and four. Ana has three nines. Ben has a ten straight. Cleo has a pair of tens. Second round: Ana bets two, Ben raises to eight, and Cleo and Ana call. The pot is forty-six.", { ...T_HOLD, step: "betting", table: [9, 6, 10, 4], stacks: { ana: 45, ben: 45, cleo: 45, dev: 59 }, pot: 46, cap: 59, folded: ["dev"], bets: { ana: 8, ben: 8, cleo: 8, dev: 0 } }),
  beat(11, "Ana accuses a ten straight, Ben a pair of tens, and Cleo a nine straight. Ana's hits Ben's straight, and Ben's hits Cleo's pair: both fall to last. Cleo's misses.", { ...T_HOLD, step: "accusing", table: [9, 6, 10, 4], stacks: { ana: 45, ben: 45, cleo: 45, dev: 59 }, pot: 46, cap: 59, folded: ["dev"], sealed: true }),
  beat(14, "Ana's three nines take the pot of ninety-one chips. She is safe, keeps eighty, and her Gift of eleven goes to the table: three each to Ben, Cleo and Dev, and the odd two to Ben and Cleo. Ben has forty-nine, Cleo forty-nine, Dev sixty-two, and they play on. Now, a little time to think.", T_SHOWDOWN),
];

const TABLE_EXAMPLE =
  "Four guests, so the target is 80. Ana acts first. Everyone antes 1 (pot 4; each has 59, so the cap is 59). Ana holds 9 9, Ben 7 8, Cleo 10 2, Dev 3 4. The table turns up 9 6. First round: Ana bets 3; Ben calls; Cleo raises to 6; Dev folds; Ana and Ben call. Pot 22. The table turns up 10 4. Ana has three 9s; Ben has a 10 straight (6 7 8 9 10); Cleo has a pair of 10s. Second round: Ana bets 2; Ben raises to 8; Cleo and Ana call. Pot 46. Accusations: Ana accuses a 10 straight; Ben accuses a pair of 10s; Cleo accuses a 9 straight. Ana's hits Ben's straight and Ben's hits Cleo's pair: both fall to last. Cleo's misses. Showdown: Ana's three 9s take the pot: 91 chips. She is safe, keeps 80, and her Gift of 11 goes to the table: 3 each to Ben, Cleo and Dev, and the odd 2 to Ben and Cleo. Ben has 49, Cleo 49, Dev 62. Ben, Cleo and Dev play on, and Ben acts first in the next Deal.";

const TABLE_SUMMARY =
  "Two cards are yours, four are shared. Bet, call or fold; no bet beats the smallest stack. Accuse one hand by name: if it's there, even yours, it falls to last. Reach the target to be safe; your surplus goes to the table. Run dry and you're out; don't be the last one left.";

/** The Masked Table: the Masked Hand played by three to six guests at once, as a race to be safe. */
export const THE_MASKED_TABLE: MaskedHandDef = {
  id: "the-masked-table",
  name: "The Masked Table",
  type: "maskedHand",
  kind: "salon",
  guestCounts: [3, 4, 5, 6],
  rulesSummary: TABLE_SUMMARY,
  workedExample: TABLE_EXAMPLE,
  rulesCard: [
    TABLE_SUMMARY,
    "Cards: 40, four each of 1 to 10, no suits. Your hand is the best five of your six cards (two hidden, four on the table). From strongest: four of a kind, full house, straight (named by its top number, 5 to 10, no wrap-around), three of a kind, two pair, pair, high card. No flushes.",
    "A Deal: every guest at the table antes 1 chip (60 chips each to start). Two table cards turn up, you bet, two more turn up, you bet again. Turns go round in seat order; the first to act moves one seat each Deal. No checking: your first action in a round is a bet of at least the minimum (1, then 2) or a fold. Your bets across a Deal never top the smallest stack after the ante, so there are no side pots. Four raises a round, all guests together; after that, call or fold.",
    "Accusation: each guest still in may name one hand, a rank and a number, sealed and revealed together. A four of a kind, three of a kind or pair names its repeated number; a full house, the number of its three; a straight, its top number; two pair, the higher pair; a high card, the highest card. Two guests may name the same hand. Any hand that matches exactly, even your own, falls below every hand that wasn't accused. A miss is free.",
    "Who takes the pot: if all but one fold, that guest takes it. Otherwise the best hand that wasn't accused: rank, then its numbers (a full house by its three, then its pair; two pair by the higher pair, then the lower), then your higher hidden card, then the other. If every hand was accused, or hands are still level, the pot is split, and an odd chip goes to the first of them in seat order from the guest who acted first.",
    "Target: 60 × guests ÷ (guests − 1), rounded down: 90 for 3 guests, 80 for 4, 75 for 5, 72 for 6. After each pot, a guest with at least the target is safe: they keep exactly the target and leave the table, and their surplus is a Gift split evenly among the guests still at the table. A guest with no chips is out, with no comeback. A guest who leaves is placed last, and their chips are a Gift.",
    "The Ranking: safe guests first, in the order they became safe (same pot: more chips ranks higher); then the guests still at the table by chips, and the last one left is here, alone; then out guests, the last to go out ranking highest; leavers last. The match ends when one guest or none is left at the table, or after 10 Deals. A Masked Table is never replayed.",
    "Timings: 20 s a turn, and a turn you miss is a fold; 20 s for your Accusation, and one you miss is none; 5 s of showdown; 3 s for who is safe or out. An absent guest pays the ante, is dealt in, and folds after the Grace.",
    `Example: ${TABLE_EXAMPLE}`,
  ].join("\n\n"),
  prelude: TABLE_PRELUDE,
  thinkSeconds: { first: 120, later: 30 },
  ...MASKED_TABLE_SETTINGS,
};
