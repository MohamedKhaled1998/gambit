# Match library

Every match in Two-Faced's one-on-one series. Terms follow `GLOSSARY.md`; the series rules are in [`game-design.md`](game-design.md). The spec is [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3).

## The library at a glance

| Match | Match type | Think time (first play / later plays) |
|---|---|---|
| The Cipher | Cipher | 90 s / 30 s |
| The Weave | Weave | 2 min / 30 s |

## Library-wide rules

- **A match is data.** A match definition holds its name, rules summary, Rules card, worked example, Prelude script, think time on first play and on later plays, phase timings and match-type settings. A new match on an existing match type needs no code change.
- **Every match ends in a strict ranking:** a win for one guest, or a tie, which the series replays.
- **The clock never waits for anyone.** A guest who doesn't act gets the step's worst result.
- **Names and rules voice.** Masquerade names, playful and wry; rules summaries speak to the guest as "you", in about 40 words.
- **Colour-blind guests.** A match never relies on hue alone.
- **Library entry checks** (CI): Prelude script and worked example present, think time set, and one simulated two-guest run.
- **Every match brings its own Prelude, Rules card and think time,** following The Cipher's template.
- **Originality.** Names, Prelude scripts and look are our own and don't copy any show's title, script or tile style.

## The Cipher

*Each of you builds a secret equation out of nine tiles. Then you take turns at once to guess the other's, and every tile of a guess tells you how close it is.*

Match type **Cipher**. Two guests, played in turns; one guess per guest per turn.

### Tiles and the secret

- **Tiles:** `0 1 2 3 4 5 6 7 8 9 + − × ÷ ^ =`.
- **Length:** 9 tiles. Tiles may repeat.
- **A secret is valid** only if all of these hold:
  - it is exactly 9 tiles with exactly one `=`;
  - both sides are equal;
  - no two operators sit side by side (`=` counts as an operator);
  - no operator is at either end;
  - no number has a leading zero (a lone `0` is fine);
  - every `÷` divides exactly;
  - there is no `0^0`.
- **Precedence:** `^` first, right to left; then `×` and `÷`; then `+` and `−`. Negative values are allowed along the way.
- **Checking.** A secret is checked as the guest builds it, and they are told why it is invalid. Values are evaluated exactly, with no rounding, and a guard on exponent size stops an equation such as `9^9^9…` from hanging the game.

### Phases and timings

1. **Secret phase: 5 minutes.** Each guest builds a secret and submits it. A submitted secret is final. A "1 of 2 ready" counter shows after a guest submits, and play starts as soon as both have. A guest who has not submitted a valid secret when time runs out is given a random valid secret, drawn from the seed.
2. **Turns: 5 minutes each,** with no limit on the number of turns. In a turn each guest guesses the other's secret with any 9 tiles, valid or not. A submitted guess is final. A turn ends as soon as both guests have guessed, with a "1 of 2 ready" counter until then, or at its deadline. A guest who hasn't guessed by the deadline gets an **empty row** for that turn: no tiles, no clues.
3. **Reveal.** Both guesses are revealed together at the end of a turn, so neither guest can copy the other.

### Clues

Each tile of a guess gets a clue against the secret:

| Clue | Mark | Meaning |
|---|---|---|
| Green | ✓ | The secret has this tile in this place. |
| Yellow | ↔ | The secret has this tile, elsewhere. |
| Red | ✕ | The secret has no more of this tile. |

- **The Wordle rule for repeated tiles:** greens first, then yellows while unmatched copies of the tile remain in the secret, and the rest red. So a clue never overstates how many copies there are: a guess of `77` against a secret with one `7` gets one green or yellow and one red.
- Every clue carries its mark as well as its colour, so the match is playable without telling colours apart.
- An empty row has no clues.

### What each guest sees

- Their own secret, all match.
- Their own pending guess during a turn, and only whether their opponent has submitted, never what.
- After each turn's reveal, both guesses with their clues against the secrets, turn by turn.
- Their opponent's secret only when the match ends.

### Win and tie

- **Win:** be the only guest to guess the other's secret exactly on a turn.
- **Tie:** both guests guess exactly on the same turn. The series replays the match with fresh secrets; a tie doesn't count toward the best of three.

### Think time and Prelude

- **Think time:** 90 s on first play, 30 s on later plays.
- **Prelude outline:** it plays on the match's real screens, with Ana and Ben, and covers:
  1. the tiles and building a secret, with a valid and an invalid example;
  2. the five secret rules and the precedence, with one worked sum;
  3. a turn: both guess at once, both revealed together;
  4. a guess and its clues, with green, yellow and red and their marks, and a repeated tile;
  5. winning: the only guest to guess exactly; a tie is replayed.
- **Rules card:** text only. Its summary:

  > Build a secret equation of nine tiles, using `0–9 + − × ÷ ^ =`: one `=`, both sides equal, no operators side by side or at an end, no leading zeros, every `÷` exact, no `0^0`. Then guess each other's secret. Green ✓: right place. Yellow ↔: elsewhere. Red ✕: not in it. Only one of you cracking it wins.

  The card also holds the precedence (`^` right to left, then `× ÷`, then `+ −`), the timings (5 minutes for the secret, 5 minutes a turn; a missed secret is drawn at random, a missed guess is an empty row) and the worked example.

## The Weave

*Take turns placing coloured Threads on a shared board, two at a time, so that every pair can still be joined by its own path. Think the board has tangled beyond repair? Call a Knot.*

Match type **Weave**. Two guests, played in turns, in **rounds**: the first guest to win 2 rounds wins the match, so a match is at most 3 rounds and can't tie.

### Boards

A board is data: a name and grid rows, where `.` is playable, `#` is blocked and a letter is an **Anchor**. A board is up to 11×11 and is scaled to the phone's width. Anchors are grey, fixed from the start, and come in pairs. Blocked squares are not part of the board.

| Board | Size | Anchors |
|---|---|---|
| The Staircase | 11×11 | one pair, X |
| The Rings | 11×11 | none |
| The Open Floor | 9×9 | two pairs, X and Y |
| The Little Hall (placeholder name; the Prelude's worked-example board) | 7×7 | one pair, X |
| The Empty Room (placeholder name) | 7×7 | none |

The rows are in `src/content/weave.ts`. **CI check:** a one-off solver, in tests only, joins every board's starting Anchors with paths that obey the path rules below. The game has no solver at play time.

### Threads

- 14 colours, lettered A to N, **two Threads of each**, shared by both guests: either may place any colour.
- Every Thread shows its letter, so the match is playable without telling colours apart.
- A **path** counts only if it joins a pair through orthogonally adjacent empty squares, never visits a square twice, shares no square with another path, never passes through any piece (Anchors included) and is at least 6 squares long counting both ends. (Paths are drawn in the Unravelling, a later ticket.)

### A round

1. **The board.** The round draws a board from the seed, never one already used in the match. Both guests see it.
2. **Choosing: 60 s.** The **chooser** picks "I go first" or "You go first". In round 1 the chooser is the winner of a seeded coin toss; in later rounds it is the loser of the previous round. If the chooser doesn't pick in time, they go first. The other guest sees the board and "choosing…".
3. **Turns: 3 minutes each,** with no limit on their number. The first turn of a round places **1 Thread**; every later turn places **exactly 2 Threads of different colours**. Each Thread goes on an **empty playable square** (not blocked, not an Anchor, not already holding a Thread), and only while its colour has fewer than 2 Threads down. A placement may complete a pair. Nothing else is checked: the board may already be tangled.
4. **Pending and confirmed.** A guest drags Threads onto the board, taps a pending Thread to take it back, and confirms with **Place**. Pending Threads are private to the placer; confirmed Threads are final and public.
5. **Timeout.** A guest who doesn't place within their 3 minutes loses the round. The clock never waits for anyone.
6. **Next round.** The winner of a round scores 1 point. The loser chooses the next round, on a new board.
7. Instead of placing, a guest may call a **Knot**, unless the opponent hasn't moved yet in the round. The guest who just moved then has the **Unravelling**, 5 minutes, to draw a valid path for every pair, Anchors included, placing the partner of every lone Thread on the last square of its path. The round ends the moment every pair is joined, and the prover scores. Giving up (behind a confirmation) or running out of time scores the round for the caller. No solution is shown after a failed Unravelling.

### What each guest sees

- The board, the round, both guests' round points and every confirmed Thread.
- Who is choosing, or whose turn it is, and the clock.
- Their own pending Threads, in their own client only; never the opponent's.

### Think time

- **Think time:** 2 minutes on first play, 30 s on later plays.
- **Prelude outline:** it plays on the match's real screens, with Ana and Ben, and covers, in order:
  1. the board and the Threads;
  2. the goal;
  3. valid and invalid paths: a crossing, a path through a piece, and one shorter than 6;
  4. turns: 1 Thread, then 2 of different colours; 3 minutes; a timeout loses the round;
  5. lone Threads must stay joinable;
  6. calling a Knot and the Unravelling, including giving up;
  7. scoring: first to 2 rounds;
  8. a worked example on The Little Hall: a wall of seven Threads across the middle row splits the hall, Ana calls a Knot, and Ben can't join the two Xs and gives up.
- **Rules card:** text only. It holds the goal, the path rules, the turn rules (1, then 2 of different colours), the Knot and Unravelling rules, the timings (choose 60 s, turn 3 min, Unravelling 5 min) and first to 2 rounds.
