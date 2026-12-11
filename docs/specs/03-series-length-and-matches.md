# [spec] The Host chooses the series length and the matches, and anyone can ask for one more

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Rules: `game-design.md` (Series length and allowed matches; The series; End screen), `GLOSSARY.md` (Series length, Allowed matches, One more).

## Problem

Every series is a best of three drawn from the whole library. Playtesters who went 2–0 wanted to play the Quadrille anyway and couldn't. Hosts can't pick which matches their group plays.

## Solution

- In the Foyer the Host chooses **Best of three** or **Single match**, and ticks the **allowed matches** (all by default, at least one). The series draws only from those.
- The end screen gains **One more**: the Host picks one match, unplayed ones first, and it starts as a single-match series once both guests tap it.
- **Rematch** keeps the same series length and allowed matches.

## Tickets

### 1. Lets the Host choose a single match or the best of three, and which matches are allowed

- Actions `set series length` and `set allowed matches`, Host only, Foyer only; rejected with a reason otherwise, and for an empty set.
- Both guests' views carry the choice; the Foyer draws the segmented control and the match checklist as in the prototype's *2 · Foyer*.
- The draw uses only the allowed matches; one allowed match plays every time, its Prelude only the first time.
- A single match: its winner wins the series; a tie is replayed.
- Rematch keeps the length and allowed matches.

### 2. Lets the Host offer one more match on the end screen

- Action `pick One more` (Host only, end screen only) names a match from the library; action `accept One more` from each guest; it starts once both have accepted, as a single-match series with the same guests.
- The pick lists matches not played in the series first.
- The finished series' result stays as it was; the new one has its own end screen with Rematch, One more and Leave.
- Engine tests: a 2–0 series, One more picks The Quadrille, both accept, a Quadrille match is played and its end screen names its winner.

## Acceptance criteria

- With only The Cipher allowed, a best of three plays the Cipher every match, with one Prelude.
- A single-match series ends after one won match.
- After a 2–0 series, the Host can start The Quadrille as one more match, once both guests accept.
- A guest who isn't the Host can't change the length, the allowed matches or the One more pick.
- `npm run typecheck` and `npx vitest run` pass.

## Open questions

- Should **Rematch** let the Host change the length and matches first, or only repeat them? The docs say it repeats them, and One more covers a different match.
- Does One more get a deadline on the end screen, or does it wait as long as the game lives?
