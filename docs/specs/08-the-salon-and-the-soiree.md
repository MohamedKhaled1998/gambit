# [spec] The Salon: three to eight guests play a Soirée scored in points

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Map: [Devil's Plan-style matches and a multi-guest mode](https://app.clickup.com/t/123u8tyu7xg). Rules: `docs/adr/0002-salon-beside-the-duel.md`, `docs/adr/0003-soiree-scored-in-points.md`, `game-design.md` (Salon seats and the clock; The Soirée; Joining, the Host and in-person play), `GLOSSARY.md` (Duel, Salon, Soirée, Soirée length, Points, Soirée score, Seat order, Grace, Leaving). Waits on 05 (one match-type interface ending in a Ranking).

## Problem

Two-Faced seats exactly two guests. A group of five can only take turns or watch from the Gallery.

## Solution

- The Host chooses **Duel** or **Salon** when creating the game; it never changes, and an Invitation code always means one kind. A Duel is unchanged.
- A Salon seats three to eight guests. The Host starts once three or more are in the Foyer and an allowed match fits that many; the doors close, the seats are fixed, and **seat order** is drawn from the seed. Matches that don't fit the guests are marked in the Foyer and never drawn. The Foyer's allowed matches list only matches of the game's kind. Masks grow to at least 28.
- A Salon plays a **Soirée**: 3 matches (default), 5 or Single match, every one played. Each match's Ranking gives **points**, N−1 for first down to 0 for last; shared places score the best they cover. Most points wins, then more 1st places, more 2nd places…, then a shared win.
- Dropouts keep their seat. Steps everyone acts in at once wait only for present guests ("2 of 5 ready"); an absent guest gets the worst result. Below the minimum to continue, the match in play finishes and the Soirée ends on its score so far.
- Leaving forfeits: last in the match in play and every later one, listed below every guest who stayed; the others play on. Rematch and One more need every guest still in the game.
- No Salon match exists until 09, so the engine tests use a small test-only Salon match type, and the client keeps the Salon choice hidden until 09 opens it.

## Tickets

### 1. Lets the Host create a Salon and seats three to eight guests

- Creating a game names its kind; Duel stays the default and keeps two seats.
- A Salon: up to eight seats in the Foyer, then Watch only; start enabled at 3+ guests with an allowed match that fits, otherwise disabled with its reason; starting closes the doors.
- Seat order drawn from the seed when the doors close, fixed for the Soirée; the guests reach the match in seat order.
- The allowed matches are the game's kind only; an allowed match that doesn't fit the guests present is marked ("needs 4–6 guests") and never drawn; the Host's ticks stay.
- The mask set holds at least 28 distinct masks: eight guests and 20 onlookers all wear different ones.
- Engine tests use a test-only Salon match type with simulated guests; it is never in the library.

### 2. Scores a Soirée in points

- Action `set Soirée length` (Host only, Foyer only): 3 matches, 5 matches or Single match.
- Drawing as in a series, from the allowed matches that fit; a Prelude only on a match's first play in the Soirée; every match is played; a Salon match is never replayed.
- Points from each Ranking: N−1 down to 0, N being the seats; shared places score the best place they cover.
- The winner: most points, then more 1st places, more 2nd places…, then a shared win naming every winner.
- The break: 30 s, opening on the unmasking, then the Soirée score and the next match. The end screen: the last unmasking, the winner or winners, the Soirée score and every match's Ranking.

### 3. Tells matches who is here, and waits only for present guests

- The Durable Object reports a guest dropping and returning to the engine, which passes it to the match's `presence`; every guest and the Gallery see a "disconnected" marker.
- The Prelude skip, think time and the break end once every present guest has acted, or at the deadline; the counter reads "2 of 5 ready"; with nobody here the step runs to its deadline.
- Minimum to continue: once fewer guests remain than three, or than every allowed match allows, the match in play finishes with the missing guests taking worst results, then the Soirée ends and its score so far names a winner.
- Durable Object test (`@cloudflare/vitest-pool-workers`): a guest's socket closes mid-think-time and the counter drops them; they reconnect to their seat.

### 4. Lets a guest leave a Soirée while the rest play on

- Leave (behind its confirmation): last place in the match in play, a later leaver above an earlier one; in later matches they play as absent and are placed last; the match's `leave` is called.
- The end screen lists leavers below every guest who stayed, marked "Left", later leavers above earlier ones.
- Rematch starts a new Soirée with the same guests, length and allowed matches once every guest still in the game has tapped it; One more lists Salon matches that fit, unplayed first, and starts a single-match Soirée the same way; both follow the minimum to continue.
- The Host ending early shows the end screen with no winner.

### 5. Draws the Salon on the phone

- The Foyer: up to eight seats, the Soirée length control, matches that don't fit marked.
- Play: you below the stage and the other guests above it in seat order; the onlookers' neutral table, every seat alike with no "you"; the "disconnected" marker; "2 of 5 ready" on the docked button.
- The break and end screen with the Soirée score, the winner or winners, every Ranking and "Left".
- The Duel/Salon choice at creation stays hidden until a Salon match is in the library (09). Checked by playtest with the test match type in a dev build.

## Acceptance criteria

- With the test Salon match type, five simulated guests play a 3-match Soirée to a winner, with shared places scored as the design says.
- A Salon can't start with two guests, nor with only matches that don't fit.
- An absent guest never holds up a step everyone acts in at once.
- A guest who leaves is placed last from then on and the others play on.
- A Duel plays exactly as before.
- `npm run typecheck` and `npx vitest run` pass.

## Out of scope

- Any Salon match in the library (09 brings the first).
- Elimination, points targets, replaying Salon ties (rejected in ADR 0003).
- Removing an absent guest after the doors close.
