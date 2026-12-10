# [spec] The Masked Table: a race to be safe round a table of three to six

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Map: [Devil's Plan-style matches and a multi-guest mode](https://app.clickup.com/t/123u8tyu7xg). Rules: `match-library.md` (The Masked Table; The Masked Hand; Library-wide rules), `game-design.md` (Salon seats and the clock; The Soirée), `GLOSSARY.md` (Target, Safe, Out, Gift, Deal, Accusation, Grace, Sealed step). Waits on 07 (The Masked Hand) and 08 (The Salon and the Soirée).

## Problem

The Salon has no match to play. Until one is in the library, no Salon can start and the Host can't choose one.

## Solution

- **The Masked Table**: the MaskedHand match type's Salon entry, for 3–6 guests. Cards, hands, ante, no checking, minimums and 4 raises as in the Masked Hand.
- Turns go in seat order and the first actor moves one seat each Deal. The cap is the smallest stack dealt in, after the ante, fixed for the Deal: no side pots. Sealed Accusations from everyone still in; two may name the same hand; every match falls below every unaccused hand.
- 60 chips each; a **target** of 60 × guests ÷ (guests − 1), rounded down. After each pot a guest at the target is **safe**, keeps exactly the target and leaves the table, and the surplus is a **Gift** split evenly among those still there. No chips and you're **out**. A leaver's chips are a Gift.
- The match ends when one guest or none is left at the table, or after 10 Deals. Ranking: safe guests in order, then the table by chips (the last one left), then out guests (last out highest), then leavers.
- Absent guests pay the ante and are dealt in, get the Grace then fold, and make no Accusation.
- With the Masked Table in the library, the Host can create a Salon.

## Tickets

### 1. Plays the MaskedHand round a table of three to six

- The Masked Table's settings as match data (stacks, target formula, Deals at most 10, timings); the match type reads the guest list in seat order.
- Only guests at the table (neither safe nor out) are dealt in. Turn order in seat order; the first actor is the first seat in Deal 1, then the next guest at the table after the previous first actor; folded guests are skipped.
- The cap: the smallest stack among guests dealt in, absent guests included, after the ante, fixed for the Deal. Once every guest still in has put the cap in, the remaining betting is skipped; if all but one fold, that guest takes the pot with no Accusations.
- Sealed Accusations by every guest still in the Deal; two may name the same hand; every accused hand falls below every unaccused one; all accused is a split.
- Splits: guests still level share the pot; an odd chip goes to the first of them in seat order from the Deal's first actor.

### 2. Makes a guest who reaches the target safe, and gives their surplus to the table

- After each pot: a guest at or over the target is safe, keeps exactly the target, leaves the table; the surplus is split evenly among those still at the table, odd chips one each in seat order from the guest after the safe one; guests made safe by the same pot are placed by chips after the pot, before the Gift. Gifts never reach a guest who is out.
- A guest with no chips is out, with no comeback.
- `leave`: a leaver's chips are a Gift to the table.
- Ends with one guest or none left at the table, or after 10 Deals. Ranking: safe in order, the table by chips, out guests (last out highest), leavers; same-Deal ties go to chips, then shared places.
- The 3 s safe/out announcement.

### 3. Deals absent guests in and folds them after the Grace

- `presence`: an absent guest pays the ante and is dealt in; on their turn, a 5 s Grace, then a fold; no Accusation.
- A guest who returns plays their next turn with its full time.
- Views: your own hidden cards; every seat's chips, bets and safe/out state in seat order; onlookers' neutral table; leak property at 3, 4, 5 and 6 guests.
- Unmasking: every Deal's cards and Accusations, and the Ranking.

### 4. Teaches The Masked Table and opens the Salon

- The library entry: name, rules summary, Rules card (targets per table size, hand ranks, Accusation, tie-breaks, the Ranking, timings, raise limit), worked example, the Prelude script from the library's outline (Ana, Ben, Cleo and Dev), think time 2 min / 30 s.
- The entry passes the library entry check at 3, 4, 5 and 6 guests; a Soirée of 3–6 guests can draw it, and a Soirée of 7 or 8 never does.
- Client: the Masked Table screen (your cards below, the other seats above in seat order with chips and safe/out marks, table cards, pot and target on the stage, bet controls and the Accusation picker); the Duel/Salon choice at creation is shown. Checked by playtest.

## Acceptance criteria

- Five guests can create a Salon, play a Soirée of The Masked Table to the end screen, and every match ends in a Ranking.
- The worked example in the library plays out move for move in an engine test.
- An absent guest never holds up a Deal.
- No guest or onlooker sees another's hidden cards or Accusation before its reveal (fast-check, 3–6 guests).
- `npm run typecheck` and `npx vitest run` pass.

## After it lands (a person, not Sandcastle)

- Generate The Masked Table's Prelude narration with `npm run build:narration` (needs `ELEVENLABS_API_KEY`) and commit it. Until then the Prelude plays with captions only.

## Out of scope

- Seven or eight guests at the table, side pots, Accusations in turn, a chosen Gift (rejected in its design).
- Further Salon matches (the six later games wait on their designs).
