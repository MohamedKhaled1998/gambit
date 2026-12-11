# [spec] The unmasking: every match ends on its final state

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Rules: `game-design.md` (The series: Unmasking, Break) and `match-library.md` (each match type's Unmasking).

## Problem

When a match is won mid-series, the engine goes straight to the break and drops the match (`finishMatch` in `src/engine/game.ts` sets `match: null`). Guests never see the last turn's reveal, the opponent's Cipher secret, the final Weave board or the winning Quadrille move. Playtesters called the Cipher's ending sudden and upsetting.

## Solution

Keep the finished match in the state through the break. The break opens on the match type's **unmasking**, then settles into the series score and the next match. It lasts 30 s and ends early once both guests tap Ready. The end screen also opens on the last match's unmasking.

## Tickets

### 1. Keeps a finished match through the break, and ends the break once both guests are ready

- The break's state keeps the finished match; `viewFor` gives each guest the match's unmasking view in the break.
- The break's deadline stays 30 s; a `ready` action in the break counts toward "1 of 2 ready", and the break ends as soon as both have tapped it.
- A guest who doesn't tap waits for the deadline; an absent guest never holds the break up.
- The end screen's view already holds the last match; it now carries the unmasking view too.
- **Leak test:** before the match ends, no view holds the opponent's secret, pending guess or Routine; in the break, both views hold the full unmasking.

### 2. Each match type draws its unmasking

- `MatchType` gains an unmasking view, built from the finished match state only.
- **Cipher:** both secrets, the winning guess and each guest's closest guess, with clues.
- **Weave:** the final board of the deciding round, and who won each round and how. No solution after a failed Unravelling.
- **Quadrille:** the winning move and the final position of the deciding round, and why it ended.
- Library entry check: every match's simulated run ends with an unmasking view.

### 3. Draws the break as the unmasking, then the score

- Client: the break opens on the unmasking ("You cracked Ben's secret", the revealed rows), with the score and next match below, as in the prototype's *4 · Reveal, then break*.
- The primary button is "Ready · n of 2"; the line under it says the break carries on by itself.
- The end screen opens on the same unmasking before the series result.

## Acceptance criteria

- A Cipher match won mid-series shows both secrets and the winning guess to both guests for up to 30 s before the next match.
- The break ends at 30 s, or as soon as both guests have tapped Ready.
- The Weave and the Quadrille each show their final board in the break.
- No guest view holds the other guest's hidden data before the match ends (fast-check leak test).
- `npm run typecheck` and `npx vitest run` pass.

## Open question

- Does a **tie** get an unmasking too, before the replay's think time? A tie is replayed with fresh secrets, so showing the old ones costs nothing, but it lengthens the replay by up to 30 s. The design docs don't say yet.
