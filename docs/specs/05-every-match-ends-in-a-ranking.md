# [spec] Every match ends in a Ranking, through one match-type interface for both kinds of game

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Map: [Devil's Plan-style matches and a multi-guest mode](https://app.clickup.com/t/123u8tyu7xg). Rules: `docs/adr/0004-one-match-type-interface-ending-in-a-ranking.md`, `game-design.md` (Stack and architecture: Match types, Shared engine pieces, Hidden information, Library entry checks), `GLOSSARY.md` (Ranking, Match, Duel, Salon). The first spec of the batch; 06, 07 and 08 wait on it.

## Problem

The match-type interface takes exactly two guests and ends in one winner or a tie. The Vigil and the Masked Hand fit it, but the Masked Table and every Salon match need a guest list in seat order, a **Ranking** that may share places, and a way to hear that a guest dropped, returned or left. The leak tests and library entry checks also assume two guests.

## Solution

- One interface for Duel and Salon match types: `start(def, guests, seed, at)` with the guests as a list in seat order, `apply`, `tick`, `nextDeadline`, `viewFor`, `unmasking`, `presence(state, guest, here, now)`, `leave(state, guest, now)` and `result(state)`, a **Ranking** or null while the match runs.
- A Ranking is places from the top, each a non-empty group of guests (`GuestId[][]`): a Duel win is `[[winner], [other]]`, a Duel tie `[[a, b]]`. The shared engine piece builds one from scores and tie-breaks.
- The Cipher, the Weave and the Quadrille move to the new signature mechanically: two guests, a two-place Ranking, `presence` and `leave` doing nothing. No rule changes.
- `settle`, the one path from a match's end into the contest, reads a Ranking: the series replays a shared first place, as it replays a tie today.
- Each library entry names its kind and the guest counts it allows (two for a Duel match). The leak property and the library entry check cover every count.

Nothing a guest sees changes.

## Tickets

### 1. Ends every match in a Ranking, and the series reads it

- Shared types: the Ranking (`GuestId[][]`), and a builder that turns scores and an ordered list of tie-breaks into places, sharing a place only when every tie-break is level.
- The match-type interface takes the guest list in seat order and returns a Ranking; it gains `presence` and `leave`.
- The Cipher, the Weave and the Quadrille return `[[winner], [other]]` or `[[a, b]]`, and their `presence` and `leave` return the state unchanged.
- `settle` reads the Ranking: a single first place wins the match for the series; a shared first place is a tie and is replayed.
- Every existing engine and Durable Object test passes unchanged in behaviour.

### 2. Checks leaks and library entries at every guest count

- A match definition names its kind (Duel or Salon) and the guest counts it allows; every Duel entry allows two.
- The leak harness takes N guests: for any two different guests X and Y, changing only X's private data never changes Y's view, and changing any guest's private data never changes an onlooker's view (`fast-check`).
- The library entry check runs one simulated run at every guest count an entry allows, and fails an entry with no counts or with a count outside its kind (Duel: 2; Salon: 3–8).

## Acceptance criteria

- A series of the Cipher, the Weave and the Quadrille plays exactly as before, ties replayed included.
- A tied match's Ranking is one shared place; a won match's is two places.
- The leak property and the library checks run over a guest list, not a pair.
- `npm run typecheck` and `npx vitest run` pass.

## Out of scope

- The sealed step and turn order (built in 07, where they are first used).
- The Salon itself (08) and any new match.
- Moving the Cipher, Weave or Quadrille internals onto the shared pieces.
