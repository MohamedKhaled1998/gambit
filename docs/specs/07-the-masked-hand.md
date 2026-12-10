# [spec] The Masked Hand: one-on-one hold'em with a sealed Accusation

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Map: [Devil's Plan-style matches and a multi-guest mode](https://app.clickup.com/t/123u8tyu7xg). Rules: `match-library.md` (The Masked Hand; Library-wide rules), `docs/adr/0004-one-match-type-interface-ending-in-a-ranking.md` (shared engine pieces), `game-design.md` (Stack and architecture), `GLOSSARY.md` (Deal, Hand, Hidden cards, Table cards, Chips, Pot, Accusation, Sealed step, Grace). Waits on 05 (one match-type interface ending in a Ranking).

## Problem

The library has no match of bluff and chips. A card game where you can name the hand you think the other guest holds, and sink it, is the bluffing match groups ask for.

## Solution

- A new match type, **MaskedHand**, and its Duel match, **The Masked Hand**, drawn in the series like any allowed match. The Masked Table (09) is the same match type's Salon entry, so its rules are written for a guest list in seat order from the start.
- 40 suitless cards (four each of 1–10); two hidden cards each and four table cards turned up two then two; a hand is the best five of six, with no flushes and no wrap-around straights.
- 60 chips each, ante 1, no checking (minimum 1, then 2), bets capped across the Deal at the smaller stack after the ante, 4 raises per round, a missed 20 s turn folds. Who acts first alternates.
- One sealed **Accusation** each (hand rank and number), revealed together: any exact match, the accuser's own included, falls to last; a miss is free.
- Up to 7 Deals; a guest who can't pay the ante loses; otherwise more chips wins; equal chips is a tie, replayed.
- Two shared engine pieces are built here, where they are first used, for any number of guests: **turn order** (seat-order rotation, skipping guests no longer in, the turn deadline and the Grace) and the **sealed step** (everyone still in acts at once, waiting only for present guests, the absent given the worst result, revealed together, a "1 of 2" ready count).

## Tickets

### 1. Deals the Masked Hand and ranks every hand

- The deck from the seed; two hidden cards each, four table cards; settings (cards, stacks, ante, minimums, raises, Deals, timings) are match data.
- Hand evaluation: the best five of six; the ranks as the library lists them; no flushes; no wrap-around straights.
- Tie-breaks: rank, the hand's numbers, the higher hidden card, the other hidden card, then a split.
- Engine tests cover every rank and each tie-break with fixed hands.

### 2. Lets two guests bet in turn

- Shared **turn order**: rotation in seat order skipping guests no longer in the Deal, the turn deadline, and the Grace for an absent guest (5 s, then the turn's worst result); for a Duel, rotation between two.
- Betting: the ante; no checking; bet, raise, call, fold; minimum 1 in the first round and 2 in the second; the cap at the smaller stack after the ante, fixed for the Deal; 4 raises per round between both; the first actor alternates by Deal.
- A missed 20 s turn folds. Illegal bets are rejected with a reason.

### 3. Lets each guest make one sealed Accusation before the showdown

- Shared **sealed step**: every guest still in acts at once, the step closes once every present guest has acted or at its deadline, an absent guest gets its worst result, and all are revealed together; the view carries a ready count.
- The Accusation (hand rank and number, or none), 20 s; a missed Accusation is none.
- Showdown: every accused hand, the accuser's own included, falls below every unaccused hand; then the hand ranking; both accused is a split; a split's odd chip goes to the second actor. The 5 s showdown.

### 4. Wins the Masked Hand on chips after 7 Deals, or when a guest can't ante

- A guest who can't pay the ante loses at once; after 7 Deals, more chips wins; equal chips is a tie, `[[a, b]]`, replayed.
- Views: your own hidden cards; table cards as they turn; bets and pot; the other's hidden cards only at a showdown they reach; folded hands hidden; Accusations hidden until revealed together.
- Onlookers: the public view only. Unmasking: every Deal's cards, folded hands included, and its Accusations.
- Leak property: neither guest's hidden cards or sealed Accusation reach the other's view or an onlooker's before their reveal.

### 5. Teaches The Masked Hand with a Prelude and think time and draws it in a series

- The library entry: name, rules summary, Rules card (hand ranks, Accusation, tie-breaks, timings, raise limit), worked example, the Prelude script from the library's outline (Ana and Ben), think time 2 min / 30 s.
- The entry passes the library entry check; the series draws The Masked Hand from the allowed matches.
- Client: the Masked Hand screen in the shell (your cards below, the rival above, table cards and pot on the stage, bet controls on the docked button, the Accusation picker), every hand distinguishable without colour; the unmasking. Checked by playtest.

## Acceptance criteria

- A best of three can draw The Masked Hand, teach it once, and play it to a win or a replayed tie.
- An accused hand, even the accuser's own, loses the showdown to any unaccused hand.
- No guest or onlooker sees a hidden card or Accusation before its reveal (fast-check).
- Turn order and the sealed step are shared pieces that take any guest list, not two named guests.
- `npm run typecheck` and `npx vitest run` pass.

## After it lands (a person, not Sandcastle)

- Generate The Masked Hand's Prelude narration with `npm run build:narration` (needs `ELEVENLABS_API_KEY`) and commit it. Until then the Prelude plays with captions only.

## Out of scope

- The Masked Table (09) and side pots.
- Lifting chips and betting out of MaskedHand (waits for Equation Hi-Low).
