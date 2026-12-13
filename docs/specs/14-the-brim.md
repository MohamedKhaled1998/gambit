# [spec] The Brim: guests bet on goblets of cards, closest to a rolled brim without spilling

ClickUp: [123u8tyuhzn](https://app.clickup.com/t/123u8tyuhzn)

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Rules: `match-library.md` (The Brim; The Brimming Table; The Masked Hand; Library-wide rules), `game-design.md` (The series; Salon seats and the clock; The Soirée; The clock and hidden information; Stack and architecture), `GLOSSARY.md` (Brim, Goblet, Pick, Pour, Settle, Spill, Refill, Deal, Chips, Pot, Out), `arabic-glossary.md`, [ADR 0004](../adr/0004-one-match-type-interface-ending-in-a-ranking.md). Waits on 07 (The Masked Hand), 09 (The Masked Table), 11 (explainer videos) and 12 (Arabic).

## Problem

The library's only chip matches are poker-shaped: the Masked Hand and the Masked Table reward hand ranks and Accusations. Nothing plays push-your-luck: drawing toward a limit you can overshoot while the others watch what you draw. And the betting code still lives inside MaskedHand, which ADR 0004 said should move out once a second match type needs it.

## Solution

- A new match type, **Brim**, with two library entries: **The Brim**, a Duel match, and **The Brimming Table**, its Salon entry for 3–6 guests. Settings (deck, brim range, chips, ante, minimums, raises, Deals, timings) are match data.
- **Betting moves out of MaskedHand** into a shared engine piece that both MaskedHand and Brim use, as ADR 0004 foresaw, with no change to the Masked Hand or the Masked Table. A note on ADR 0004 records that The Brim, not Equation Hi-Low, is the second user.
- **A Deal:**
  - Ante 1 and set the cap, the smallest stack after the ante.
  - The **brim** (5–12) is drawn from the seed and shown before any card.
  - The 35-card deck (one 7, two 6, three 5, four 4, five 3, six 2, seven 1, seven −1) is shuffled from the seed, and each guest gets 3 cards face down.
  - The **Pick**: a sealed step in which everyone turns one card face up.
  - The first betting round, exactly as the Masked Hand (no checking, minimum 1, 4 raises, cap).
  - **Refills**: sealed steps in which each guest still in chooses **Pour** (one more face-up card) or **Settle** (stop for the Deal, final). They repeat until all have settled or the deck is empty.
  - The second betting round (minimum 2), then the showdown.
- **Who wins the pot:** the sum of a guest's cards is their **goblet** total. Over the brim **spills** and loses to every goblet that didn't. Closest to the brim wins; equal totals go to more cards, then the goblets split the pot. If every goblet spilled, they all split. A lone guest left after folds takes the pot at once.
- **The Brim:** 60 chips each, up to 7 Deals. More chips wins; a guest who can't pay the ante loses; equal chips is a tie, replayed.
- **The Brimming Table:** 3–6 guests, up to 8 Deals, played to the end. A guest who can't pay the ante is **out**. Ranking: guests at the table by chips, then out guests (last out highest), then leavers. There is no target, safe or Gift.
- **Worst results:** a missed Pick turns up the first card dealt; a missed betting turn folds (after the 5 s Grace for an absent guest at the Brimming Table); a missed Refill settles.
- **Hidden information:** each guest sees their own three cards. The rivals see a goblet's face-up card and pours, never its face-down cards before the showdown, and a folded goblet stays hidden until the unmasking.
- **The look:** a portrait oval felt table with seats on the rail and real cards on the felt. The face-up card is always the rightmost, and each seat shows its last action as a bubble. Chips slide to the felt, sweep into the pot and go to the winner, and folded cards are thrown into the centre.
- **Colour-blind guests:** the −1 card has its own card face.
- **No worked example:** the Explainer deliberately has none, the user's choice for this match; the library entry check doesn't require one.
- The design came from a grill session and a phone prototype (`prototypes/hit-stay/`, kept uncommitted as a playtest reference).

## Tickets

### 1. Lifts betting out of the Masked Hand into a shared engine piece

- `src/engine/masked-hand/betting.ts` moves to a shared engine piece (beside `sealed-step.ts` and `turn-order.ts`) with the same rules: ante handled by the caller, cap fixed for the Deal, minimum per betting round, raise limit, no checking, call, fold, a missed turn folds after the turn or the Grace, presence cuts an absent guest's turn to the Grace.
- Its settings come in as plain options (minimums, raises, turn length), not as `MaskedHandSettings`.
- MaskedHand uses the shared piece; the Masked Hand and the Masked Table behave exactly as before, and their existing tests pass unchanged.
- The shared piece's own tests, through its public functions, for each rule, at exact deadlines.
- One deliberate fix: a guest who bets in a round and then folds leaves that bet in the pot (the Masked Hand's old loop over the guests still in refunded it), so the Masked Table changes in that one case; the Masked Table's play tests cover it.
- A note at the end of ADR 0004 records that betting was lifted when The Brim became its second user, in place of the Equation Hi-Low the ADR expected; the decision itself is unchanged. `game-design.md` (Stack and architecture: shared engine pieces) lists betting among the shared pieces instead of "inside MaskedHand until a second match type, such as Equation Hi-Low, needs them".

### 2. Deals a Deal of The Brim to two guests: the brim, three cards each, the Pick and the first betting round

- The Brim's settings as match data: the 35-card deck, brim 5–12, 3 cards each, 60 chips, ante 1, minimums 1 and 2, 4 raises, up to 7 Deals; deal and brim shown 3 s, Pick 15 s, betting turn 20 s, Refill 10 s, showdown shown 5 s.
- Each Deal: both ante 1 and the cap is set. The brim is drawn uniformly from the seed and shown before any card. The deck is shuffled fresh from the seed, and each guest gets 3 face-down cards.
- The first Deal's first guest is drawn from the seed; then it alternates.
- The Pick: action `pick` with one of the guest's three cards. It's a sealed step: "1 of 2 ready", final once made, and every pick is revealed together once both have picked or at the 15 s deadline. A missed Pick turns up the first card dealt to that guest.
- The first betting round on the shared betting piece, from the guest who acts first. A fold leaving one guest gives them the pot at once, with no Refills and no showdown.
- Engine tests with a fixed seed for each of these, at exact deadlines, and a property test that every brim is 5–12 and every Deal starts from the full 35-card deck.

### 3. Plays Refills and pays the pot to the goblet closest to the brim

- Refills: sealed steps, 10 s each, among guests still in who haven't settled. Action `refill` with `pour` or `settle`; every choice is revealed together, then each pourer gets one face-up card.
- Settle is final for the Deal; a missed Refill settles. There's no limit on cards other than the deck, and a guest whose goblet has spilled may keep pouring; nothing is shown automatically.
- If the deck holds fewer cards than this Refill's pourers, cards go in seat order from the guest who acts first, and a pourer left without a card settles. Once the deck is empty, everyone settles.
- Refills end once every guest still in has settled. Then comes the second betting round (minimum 2), starting with the first guest still in from the one who acts first. Betting already at the cap is skipped, but Refills still happen.
- The showdown: every goblet still in is shown for 5 s. A goblet's total is all its cards, face-down included, and totals can be below 0.
  - A goblet over the brim spills and loses to every goblet that didn't.
  - Among the goblets that didn't spill, the total closest to the brim wins; on equal totals more cards wins; still level, those goblets split the pot.
  - If every goblet spilled, they all split the pot.
  - In The Brim, an odd chip goes to the guest who acted second in the Deal.
- Engine tests for each rule: a short deck, an empty deck, equal totals broken by card count, a split, every goblet spilled, and negative totals.

### 4. Wins The Brim on chips after seven Deals, keeping face-down cards hidden

- The match ends at the start of a Deal when a guest can't pay the ante, and the other wins. Otherwise it ends after the 7th Deal, and more chips wins. Equal chips is a tie, `[[a, b]]`, which the series replays with fresh stacks.
- An absent guest keeps their seat and chips and takes each step's worst result at its deadline (the Duel has no Grace). `presence` and `leave` do nothing.
- A guest's view:
  - their own three cards and total, every guest's face-up card and pours, the brim, both stacks, the pot, the cap, every bet, raise, fold and settle, whose turn it is and its clock;
  - Pick and Refill choices only once the step reveals them all;
  - never the rival's face-down cards before the showdown, and never a folded goblet's cards.
- Onlookers see the public view only.
- The unmasking shows, for every Deal: the brim, both goblets' cards (folded ones included), each total, who spilled, and who took the pot or how it split.
- Leak property (fast-check): changing only one guest's face-down cards, or their pending Pick or Refill choice, never changes the other's view, nor an onlooker's, before its reveal.

### 5. Teaches The Brim with an Explainer and think time and draws it in a series

- The library entry in English and Arabic, using the `arabic-glossary.md` words (الحافّة، كأس، الاختيار، اسكب، اكتفِ، فيض، تعبئة): name, rules summary, Rules card (no worked example), think time 2 min / 30 s, and an Explainer script from the library's outline, with the Arabic script fitted to the video. The entry has no worked example on purpose; the library entry check must not demand one.
- The Explainer video (`video/`): language-neutral, about 45–60 s, in the match's own look.
- The entry passes the library entry check, and the series draws The Brim from the allowed matches.
- Client, in the shell, as in the prototype's table:
  - **The table:** a portrait oval felt table with a gold rail. Seats on the rail in seat order, you at the bottom, each a mask, a name and a chip stack, and a "1st" marker on the guest who acts first. In the centre: the brim medallion rising each Deal, the pot's chips and number, the deck and its count, and "Bet to call N · k of 4 raises" while betting. No log text on the table.
  - **Cards:** each goblet lies as real cards in front of its seat. The face-up card is always rightmost, with the face-down cards to its left, and pours go on a second row. At the showdown the face-down cards flip, and each goblet shows its total, marked "spilled" when over.
  - **Your hand:** docked below the table, face up to you. Pick by tapping a card, then **Turn this card up**; until the reveal, your cards read "to turn up" and "only you". Your hand also shows "Your goblet 7 / brim 9".
  - **Actions:** each guest's latest action shows as a bubble at their seat (Bet 3, Call 5, Raise to 6 +2, Fold, Pour, Settle) until they act again. Your betting line reads "Bet to call · You're in for · To call +n", with **Fold**, **Call +n** and **Raise to n**. Refills use two large buttons, **Pour** and **Settle**, with the ready counter.
  - **Motion:** cards are dealt from the centre. A bet's chips slide from the seat to the felt, every bet sweeps into the pot when a betting round ends, and the pot slides to the winner. A fold throws that guest's cards into the centre.
  - **Sound:** chip, card and fold cues through the existing cue system (quiet for in-person guests). A haptic tap on each reveal.
  - **The rest:** the unmasking, and Arabic mirrored.
  - Checked by playtest.
- `scripts/seat.mjs` can seat guests at the Pick, a betting turn and a Refill.

### 6. Gives the −1 card its own card face for colour-blind guests

- The −1 card has a face of its own on every screen where a card appears (your hand, the felt, the showdown, the unmasking, the Explainer): an inverted face (light ink on a dark card), a large "−" sign, and a small downward chevron in its corners. It's never told apart only by colour.
- A goblet total that includes a −1 shows its sign plainly ("−1", never just a red 1), in English and Arabic.
- In greyscale and under simulated protan, deutan and tritan vision, a −1 is told from a 1 at a glance. Checked by playtest.

### 7. Plays The Brimming Table round a table of three to six

- The Brimming Table's entry as match data on the Brim match type, for 3–6 guests: up to 8 Deals, with the Brim's deck, brim, chips, ante, minimums, raises and timings, plus 3 s to show a guest going out. Its English and Arabic name, rules summary, Rules card, think time 2 min / 30 s, an Explainer script (no worked example) and video, and the library entry check at 3, 4, 5 and 6 guests.
- **Seats:** guests play in seat order. The first guest is the first seat in Deal 1, then the next guest at the table after the previous Deal's first.
- **The cap:** the smallest stack among guests dealt in after the ante, absent guests included, so there are no side pots.
- **Odd chips:** a split's odd chips go one each in seat order from the guest who acts first.
- **Absent guests:** they pay the ante and are dealt in. On their betting turn they get the 5 s Grace, then fold. The Pick and the Refills wait only for guests who are here, and an absent guest gets the worst result (the first card dealt, settle).
- **Out:** a guest who can't pay the ante is out, with no comeback, shown for 3 s.
- **Ending:** the match ends after the 8th Deal, or once one guest or none is left at the table.
- **Ranking:**
  - guests at the table by chips, equal chips sharing a place;
  - then out guests, last out highest; guests out after the same Deal are placed by chips at the start of that Deal, still level sharing a place;
  - then leavers, as the Soirée rules.
- **Leaving:** `leave` folds the leaver at once, so what they bet stays in the pot. They're placed last, and their stack leaves with them (no Gift).
- **Views:** every seat's stack, bet, face-up cards and pours, folded, settled, out and absent markers, all in seat order. Onlookers see a neutral table. Leak property at 3, 4, 5 and 6 guests. The unmasking adds the order guests went out.
- The client's table seats 3–6 around the oval, and `scripts/seat.mjs` can seat a Brimming Table. Checked by playtest, at 6 guests on a 375×667 phone.

## Acceptance criteria

- A best of three can draw The Brim, teach it once, and play it to a win or a replayed tie.
- A Soirée of 3 to 6 guests can draw The Brimming Table and play it to a Ranking.
- The Masked Hand and The Masked Table play exactly as before on the shared betting piece.
- No guest or onlooker can learn another guest's face-down cards, or a pending Pick or Refill choice, before its reveal, nor a folded goblet before the unmasking (fast-check).
- `npm run typecheck` and `npx vitest run` pass.

## After it lands (a person, not Sandcastle)

- Render both Explainers with `npm run build:videos`, generate their English and Arabic narration with `npm run build:narration` (needs the narration key), and commit the files. Until then the Explainers play with captions only.
- Generate the Brim's sound cues (chip clacks, the pot sweep and payout, card flicks, the fold) with Higgsfield, softer than the prototype's synthesized placeholders, and commit them in place of the placeholder cues.

## Out of scope

- Side pots, or any cap other than the smallest stack.
- A rising ante.
- A target, safe or Gift at the Brimming Table.
- A worked example in either Explainer (deliberately left out).
