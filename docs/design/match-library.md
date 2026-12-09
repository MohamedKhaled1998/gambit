# Match library

Every match in Two-Faced's one-on-one series. Terms follow `GLOSSARY.md`; the series rules are in [`game-design.md`](game-design.md). The spec is [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3).

## The library at a glance

| Match | Match type | Think time (first play / later plays) |
|---|---|---|
| The Cipher | Cipher | 90 s / 30 s |
| The Weave | Weave | 2 min / 30 s |
| The Masked Hand | MaskedHand | 2 min / 30 s |

## Library-wide rules

- **A match is data.** A match definition holds its name, rules summary, Rules card, worked example, Prelude script, think time on first play and on later plays, phase timings and match-type settings. A new match on an existing match type needs no code change.
- **Every match ends in a strict ranking:** a win for one guest, or a tie, which the series replays.
- **The clock never waits for anyone.** A guest who doesn't act gets the step's worst result.
- **Names and rules voice.** Masquerade names, playful and wry; rules summaries speak to the guest as "you", in about 40 words.
- **Colour-blind guests.** A match never relies on hue alone.
- **Library entry checks** (CI): Prelude script and worked example present, think time set, and one simulated two-guest run.
- **Every match brings its own Prelude, Rules card and think time,** following The Cipher's template.
- **Every match type draws its unmasking:** the final state shown to both guests and the Gallery when the match ends, opening the break or the end screen.
- **Onlookers see the public view:** what both guests can see, never either guest's private data before its reveal.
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

**Unmasking:** both secrets, the winning guess and each guest's closest guess, with their clues.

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

**Unmasking:** the final board of the deciding round, who won each round and how (a timeout, a Knot held, an Unravelling). No solution is shown after a failed Unravelling.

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

## The Quadrille

*Lead a Crown and three Escorts across a small board, moving them with five Figures that you dance in a secret order. Your next Figure is face up, so your rival can read your next move, but not which piece will make it.*

Match type **Quadrille**. Two guests, played in **rounds**: the first guest to win 2 rounds wins the match, so a match is at most 3 rounds and can't tie.

### The board and pieces

- The board is 6×5: 5 columns by 6 rows on a phone, each guest's own side at the bottom, so every guest reads it from their seat. Squares are named by row and column, counted from the first guest's back row (row 0) and left column (column 0).
- Each guest has one **Crown** and three **Escorts**. The Crown starts on the middle square of the guest's back row, its **Throne**; Escorts start on the two squares beside it and on the square in front of it. The second guest's start is the first's turned half a circle, so both sides are mirrored.
- Thrones are marked on the board. An Escort on a Throne does nothing.

### The Figures

The same five for both guests, each a set of destination offsets (rows, columns) relative to the piece, with an emblem. **Every Figure jumps**: pieces in between never block it.

| Figure | Destinations |
|---|---|
| Glide | one square straight, in any of the four directions |
| Turn | one square in any of the eight directions |
| Leap | exactly two squares straight, in any of the four directions |
| Sweep | one or two squares along a diagonal |
| Gallop | two squares one way and one to the side |

A **move** takes one of the guest's pieces to a square its current Figure reaches. The square must be on the board and not hold a piece of the guest's own side; landing on the rival's piece **takes** it. A guest with no legal move for their Figure has the turn skipped, with a banner saying why, and the Figure is spent.

### Winning a round

A round is won the moment a Crown lands on the other guest's Throne (empty or occupied), or a Crown is taken.

### Routine and turn order

1. **First player.** A seeded coin toss picks the first player in round 1; later rounds alternate.
2. **Setting the Routine: 2 minutes.** Each guest is dealt an order of the five Figures from the seed and may drag the cards into another order, then press Ready. It ends early once both are ready. On timeout each guest's current order is kept, which at the start is the dealt order.
3. **The opening.** The first player dances 5 Figures and the second player 4; the second player's fifth is marked as sitting out.
4. **Face up.** Both first Figures are revealed together. After each move the mover's next Figure turns face up.
5. **Second player's re-order.** Right after their 4th move, the second player re-orders all five Figures within 2 minutes (the current order is kept on timeout), leaving the new first Figure face up. The first player's move clock starts only when that re-order ends.
6. **First player's 5th and re-order.** The first player plays their 5th Figure, then re-orders in the same way.
7. **From then on** both guests dance all five Figures each cycle: the second player first, then alternately; after their 5th move the second player re-orders, the first player plays their 5th, and re-orders.
8. A **cycle** ends when the first player has danced five Figures. A round has a cap of 6 cycles: when the first player finishes cycle 6 with no winner, the round goes to the guest with more pieces left; if that's level, to the guest whose Crown is fewer Glide moves from the other Throne on an empty board; if that's level too, the round is played again with the same first player, and the replay doesn't count.
9. **Rounds.** After a round the next opens with a new Routine, and the other guest goes first, so round 3 starts as round 1 did; a round-end screen names the winner and why.

### Timings

Routine 2 minutes; move 90 seconds; penalty move 30 seconds. A guest who runs out of move time gives the other guest 30 seconds to move one of the late guest's pieces with the late guest's current Figure (tap or drag, as usual); if that runs out too, the engine plays a random legal move from the seed. Both screens say what happened.

### What each guest sees

- The board and every piece taken: public.
- Each guest's next Figure and their used Figures (until they re-order): public. The rest of the order is hidden, and a Routine being set or re-ordered is private to its guest.
- The selected piece and the lit squares are in the mover's own client only until a move is confirmed.

**Unmasking:** the winning move, played again, and the final position of the deciding round, with why it ended (a Throne reached, a Crown taken, the cycle cap).

### Think time

- **Think time:** 2 minutes on first play, 30 s on later plays.
- **Prelude outline:** it plays on the match's real screens, with Ana (the first player) and Ben, and covers, in order:
  1. the board, the Crown and three Escorts, and the thrones;
  2. the goal: reach the other Throne or take the other Crown;
  3. the five Figures, one at a time, each pattern lit on the board;
  4. every Figure jumps;
  5. legal and illegal moves: your own piece in the way, off the board, a capture and a skipped turn;
  6. the Routine: a secret order, the next Figure face up, used Figures visible;
  7. the opening: the coin toss, 5 against 4, the second player re-ordering first, the first player seeing the new Figure;
  8. 90 s per move and the timeout penalty;
  9. the cap and its tie-breaks; first to 2 rounds;
  10. the worked example.
- **Worked example:** Ana dances Glide, Leap, Turn, Sweep, Gallop and Ben Leap, Sweep, Glide, Turn (his Gallop sits out). Squares are (row, column), row 0 being Ana's back row. Ana's front Escort (1,2)→(2,2); Ben (5,1)→(3,1); Ana (0,1)→(2,1); Ben (5,3)→(4,4); Ana's front Escort (2,2)→(3,2); Ben's front Escort (4,2)→(4,1); Ana (0,3)→(1,4); Ben (3,1)→(4,0). Ben re-orders, and his new first Figure, Leap, threatens Ana's Escort on (3,2); Ana Gallops (3,2)→(4,0), saving it and taking the Escort that just moved. The script is in `src/content/quadrille.ts`, and a test plays every move on the real engine.
- **Rules card:** text only. It holds the goal, the five Figure patterns (drawn as small grids on the card), the move rules (one piece, every Figure jumps, capture by landing, your own piece blocks), the Routine (5 against 4 in the opening, then 5 each, the next Figure public), the timings (2 min Routine, 90 s move, the penalty), the 6-cycle cap and its tie-breaks, and first to 2 rounds.

## The Masked Hand

*Two cards are yours alone; four more lie on the table for both of you. Bet on the best hand you can make, but before the cards are shown, each of you may accuse one hand by name, and a hand that is accused falls to last.*

Match type **MaskedHand**. A Duel match: two guests, betting in turn, then one sealed **Accusation** each, over up to 7 **Deals**.

### Settings

A Masked Hand match is data; a later variant (more Deals, other stacks) changes only these.

| Setting | Value |
|---|---|
| Cards | 40: four each of 1 to 10, no suits |
| Hidden cards | 2 per guest |
| Table cards | 4, turned up 2 then 2 |
| Starting chips | 60 per guest |
| Ante | 1 |
| Minimum bet | 1 in the first betting round, 2 in the second |
| Raises | 4 per betting round, both guests together |
| Deals | 7 at most |
| Deal and table cards shown | 3 s |
| Turn | 20 s |
| Accusation | 20 s |
| Showdown shown | 5 s |

### Hands

A guest's **hand** is the best five of their six cards (two hidden cards and four table cards). From strongest to weakest:

1. **Four of a kind**
2. **Full house** (three of one number and two of another)
3. **Straight** (five consecutive numbers, named by its top number, 5 to 10; no wrap-around)
4. **Three of a kind**
5. **Two pair**
6. **Pair**
7. **High card**

There are no suits, so no flushes.

### A Deal

1. **Ante.** Each guest puts 1 chip into the **pot**. The **cap** for the Deal is the smaller stack after the ante: neither guest's bets across the whole Deal may exceed it.
2. **Dealing.** The cards are shuffled from the seed; each guest gets two hidden cards, and two table cards are turned up.
3. **First betting round.** The guest who acts first alternates each Deal (deal 1 is drawn from the seed). On their turn a guest may:
   - **bet or raise** to any total up to the cap, at least the round's minimum and at least 1 more than the current bet;
   - **call**, matching the current bet;
   - **fold**, giving up the pot.

   There is no checking: the first action of a round must be a bet of at least the minimum (or the guest's whole remaining stack under the cap, if that is less), or a fold. The round ends once bets are level and both guests have acted. After 4 raises in the round, a guest may only call or fold.
4. **Two more table cards** are turned up, and the **second betting round** follows the same rules, minimum 2.
5. **Accusations.** If neither guest folded, each guest may make one sealed **Accusation**: a hand rank and one number. Both are revealed together. Any hand, the accuser's own included, that matches an Accusation exactly is turned face up and ranks last. A miss costs nothing. A guest who doesn't accuse in time makes no Accusation.
6. **Showdown.** Both hidden cards are shown for 5 s, and the better hand takes the pot.

If a guest's whole stack under the cap is already in, any betting left is skipped: the remaining table cards are turned up, then the Accusations and the showdown.

### What an Accusation names

The picker offers only hands that can exist (no "3 straight").

| Hand rank | The number named |
|---|---|
| Four of a kind, three of a kind, pair | the repeated number |
| Full house | the number of the three |
| Straight | its top number |
| Two pair | the higher pair |
| High card | the highest card |

### Who wins a pot

- A fold hands the pot to the other guest, with no showdown.
- An accused hand loses to one that wasn't accused. If both are accused, the pot is split.
- Otherwise, compare in order: hand rank; then the hand's numbers (a full house by its three, then its pair; two pair by the higher pair, then the lower); then the higher hidden card; then the other hidden card. Still level, the pot is split, and an odd chip goes to the guest who acted second in the Deal.

### Timing and dropouts

- The clock never waits for anyone. A guest who doesn't act within their 20 s turn **folds**. A guest who doesn't accuse in time makes no Accusation.
- An absent guest keeps their seat and their chips; their turns fold, and they make no Accusation.
- A Deal has no ready counter.

### What each guest sees

- Their own two hidden cards; the table cards; both stacks, the pot, the cap, every bet, raise and fold; whose turn it is and its clock.
- Never the other guest's hidden cards before the showdown. After a fold, both hands stay hidden until the unmasking.
- Accusations only once both are revealed.

**Onlookers** see the public view: table cards, stacks, pot, bets and folds, both Accusations once revealed, and the showdown. Never a hidden card before the showdown.

**Unmasking:** every Deal's four hidden cards and table cards, every Accusation and whether it hit, and who took each pot.

### Win and tie

- **Ending.** The match ends at the start of a Deal when a guest has no chips to pay the ante: the other guest wins. Otherwise it ends after the 7th Deal.
- **Win:** more chips after the last Deal.
- **Tie:** equal chips (60 each). The series replays the match with fresh stacks; a tie doesn't count toward the best of three.

### Think time and Prelude

- **Think time:** 2 minutes on first play, 30 s on later plays.
- **Prelude outline:** it plays on the match's real screens, with Ana and Ben, and covers, in order:
  1. the cards (1 to 10, four of each, no suits), your two hidden cards and the four table cards;
  2. hands: best five of six, and their ranks;
  3. betting: the ante, no checking, bet, raise, call, fold, the cap of the smaller stack;
  4. the Accusation: name a hand rank and number; a matching hand, even your own, falls to last; a miss is free;
  5. the showdown and who takes the pot, splits included;
  6. winning: more chips after 7 Deals, or the other runs dry; a tie is replayed;
  7. the worked example.
- **Worked example:** Ana acts first. Both ante 1 (pot 2; the cap is 59).
  - Ana holds 9 9, Ben holds 7 8. The table turns up 9 6.
  - First round: Ana bets 3; Ben raises to 6; Ana calls. Pot 14.
  - The table turns up 10 4. Ana has three 9s; Ben has a 10 straight (6 7 8 9 10).
  - Second round: Ana bets 2; Ben raises to 10; Ana calls. Pot 34.
  - Accusations: Ana accuses a 10 straight; Ben accuses a pair of 10s. Ana's hits: Ben's straight is turned up and falls to last. Ben's misses.
  - Showdown: Ana's three 9s take the pot. Ana has 77 chips, Ben 43.
- **Rules card:** text only. Its summary:

  > Two cards are yours, four are shared. Bet, call or fold; there's no checking, and no bet beats the smaller stack. Before the showdown, accuse one hand by name: if it's there, even yours, it falls to last. Most chips after seven Deals wins.

  The card also holds the hand ranks, what an Accusation names, the tie-breaks and splits, the timings (20 s turn, 20 s Accusation), the 4-raise limit and the worked example.
