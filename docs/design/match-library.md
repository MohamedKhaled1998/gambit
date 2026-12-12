# Match library

Every match in Two-Faced, for a Duel's series or a Salon's Soirée. Terms follow `GLOSSARY.md`; the series rules are in [`game-design.md`](game-design.md). The spec is [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3).

## The library at a glance

| Match | Kind | Match type | Think time (first play / later plays) |
|---|---|---|---|
| The Cipher | Duel | Cipher | 90 s / 30 s |
| The Weave | Duel | Weave | 2 min / 30 s |
| The Quadrille | Duel | Quadrille | 2 min / 30 s |
| The Masked Hand | Duel | MaskedHand | 2 min / 30 s |
| The Masked Table | Salon, 3–6 guests | MaskedHand | 2 min / 30 s |
| The Vigil | Duel | Vigil | 90 s / 30 s |
| The Candlelit Vigil | Salon, 3–6 guests | Vigil | 90 s / 30 s |
| The Lanterns | Duel | Lanterns | 90 s / 30 s |
| The Brim | Duel | Brim | 2 min / 30 s |
| The Brimming Table | Salon, 3–6 guests | Brim | 2 min / 30 s |
| The Folly | Duel | Folly | 2 min / 30 s |
| The Follies | Salon, 3–6 guests | Folly | 2 min / 30 s |
| The Pageant | Duel | Pageant | 90 s / 30 s |
| The Cavalcade | Salon, 3–8 guests | Pageant | 90 s / 30 s |
| The Murmur | Salon, 3–6 guests | Murmur | 90 s / 30 s |

## Library-wide rules

- **A match is data.** A match definition holds its name, rules summary, structured Rules card (with no worked example), Explainer script, think time on first play and on later plays, phase timings and match-type settings. A new match on an existing match type needs no code change.
- **Every match ends in a Ranking.** A Duel match's is strict: a win for one guest, or a tie, which the series replays. A Salon match's may share places, by its own tie-breaks, and is never replayed ([ADR 0003](../adr/0003-soiree-scored-in-points.md)).
- **The clock never waits for anyone.** A guest who doesn't act gets the step's worst result.
- **Names and rules voice.** Masquerade names, playful and wry; rules summaries speak to the guest as "you" in 1–2 crisp sentences (under 30 words), and Rules cards hold short, scannable sections (Goal, How it plays, Winning, Key limits) with no worked examples.
- **Colour-blind guests.** A match never relies on hue alone.
- **Library entry checks** (CI): Explainer script, rules summary, and structured Rules card (with no worked example) present, think time set, and one simulated run (two guests for a Duel match; every guest count it allows for a Salon match).
- **Every match brings its own Explainer, Rules card and think time,** following The Cipher's template.
- **Every match type draws its unmasking:** the final state shown to both guests and the Gallery when the match ends, opening the break or the end screen.
- **Onlookers see the public view:** what every guest can see, never either guest's private data before its reveal.
- **Originality.** Names, Explainer scripts and look are our own and don't copy any show's title, script or tile style.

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

### Think time and Explainer

- **Think time:** 90 s on first play, 30 s on later plays.
- **Explainer outline:** a short video that covers:
  1. the tiles and building a secret, with a valid and an invalid example;
  2. the five secret rules and the precedence, with one worked sum;
  3. a turn: both guess at once, both revealed together;
  4. a guess and its clues, with green, yellow and red and their marks, and a repeated tile;
  5. winning: the only guest to guess exactly; a tie is replayed.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Build a hidden 9-tile Secret, then both guess at once each Turn. Be the only guest to crack your rival's Secret to win.

  The card holds the secret rules, the precedence (`^` right to left, then `× ÷`, then `+ −`), the clues, winning/tie rules, and the timings (5 minutes for the Secret, 5 minutes a Turn; a missed Secret is drawn at random, a missed Guess is an empty row).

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
| The Little Hall (placeholder name; the Explainer's example board) | 7×7 | one pair, X |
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
- **Explainer outline:** a short video that covers, in order:
  1. the board and the Threads;
  2. the goal;
  3. valid and invalid paths: a crossing, a path through a piece, and one shorter than 6;
  4. turns: 1 Thread, then 2 of different colours; 3 minutes; a timeout loses the round;
  5. lone Threads must stay joinable;
  6. calling a Knot and the Unravelling, including giving up;
  7. scoring: first to 2 rounds;
  8. a worked example on The Little Hall: a wall of seven Threads across the middle row splits the hall, Ana calls a Knot, and Ben can't join the two Xs and gives up.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. It holds the goal, the path rules, the turn rules (1, then 2 of different colours), the Knot and Unravelling rules, the timings (choose 60 s, turn 3 min, Unravelling 5 min) and first to 2 Rounds.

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
- **Explainer outline:** a short video that covers, in order:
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
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits) plus the five Figure patterns drawn as small grids, with no worked example. It holds the goal, the move rules (one piece, every Figure jumps, capture by landing, your own piece blocks), the Routine (5 against 4 in the opening, then 5 each, the next Figure public), the timings (2 min Routine, 90 s move, 30 s penalty), the 6-Cycle cap and its tie-breaks, and first to 2 Rounds.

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

### Think time and Explainer

- **Think time:** 2 minutes on first play, 30 s on later plays.
- **Explainer outline:** a short video that covers, in order:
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
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Make the best five-card Hand from two Hidden cards and four Table cards, bet with no checking, and seal one Accusation. Most Chips after seven Deals wins.

  The card holds the hand ranks, betting rules, Accusation rules, pot tie-breaks and splits, the 4-raise limit, and the timings (20 s betting turn, 20 s Accusation).

## The Masked Table

*Everyone at the table plays the Masked Hand at once. Reach the target and you're safe, and your surplus goes back to the table; run dry and you're out. Whoever is left at the table last is the one nobody wants to be.*

Match type **MaskedHand**, under the Salon interface: the Masked Hand's cards, hands, betting and Accusations, played by **3 to 6 guests** as a race to be **safe** ([ADR 0002](../adr/0002-salon-beside-the-duel.md) makes it its own entry; it shares the Duel's code). Everything in [The Masked Hand](#the-masked-hand) holds except as below.

### Settings

| Setting | Value |
|---|---|
| Guests | 3 to 6 |
| Cards | 40: four each of 1 to 10, no suits |
| Hidden cards | 2 per guest |
| Table cards | 4, turned up 2 then 2 |
| Starting chips | 60 per guest |
| Target | 60 × guests ÷ (guests − 1), rounded down: 90 for 3, 80 for 4, 75 for 5, 72 for 6 |
| Ante | 1 |
| Minimum bet | 1 in the first betting round, 2 in the second |
| Raises | 4 per betting round, all guests together |
| Deals | 10 at most |
| Deal and table cards shown | 3 s |
| Turn | 20 s |
| Accusation | 20 s |
| Showdown shown | 5 s |
| Safe or out shown | 3 s |

The target leaves exactly enough chips at the table for every guest but one to be safe.

### At the table

- **Seats.** Guests sit in the Soirée's seat order. Only guests **at the table** (neither safe nor out) are dealt in.
- **Who acts first.** In Deal 1, the first seat in seat order. Each later Deal, the next guest at the table in seat order after the one who acted first in the previous Deal. Turns go round in seat order.
- **The cap.** After the ante, the cap for the Deal is the smallest stack among the guests dealt in, absent guests included. No guest's bets across the whole Deal may exceed it, so every guest can always cover every bet, and there are **no side pots**.

### A Deal

1. **Ante.** Each guest at the table puts 1 chip into the pot; the cap is set.
2. **Dealing.** The cards are shuffled from the seed; each guest gets two hidden cards, and two table cards are turned up.
3. **First betting round,** starting with the guest who acts first. On their turn a guest may **bet or raise** (to any total up to the cap, at least the round's minimum and at least 1 more than the current bet), **call** or **fold**. There is no checking: until someone bets, a guest must bet at least the minimum or fold. The round ends once every guest still in has acted since the last bet or raise and all their bets are level. After 4 raises in the round, guests may only call or fold. Once the bet is the cap, guests may only call or fold.
4. **Two more table cards** are turned up, and the **second betting round** follows the same rules, minimum 2, starting with the first guest still in from the one who acts first.
5. **Accusations.** Every guest still in the Deal may make one sealed **Accusation**, as in the Masked Hand; folded guests make none. All are revealed together. Two guests may name the same hand; it falls once. Every hand that matches an Accusation exactly, the accuser's own included, is turned face up and ranks below every hand that wasn't accused.
6. **Showdown.** The hidden cards of every guest still in are shown for 5 s, and the best hand takes the pot.

If every guest but one folds, that guest takes the pot at once, with no Accusations and no showdown. Once every guest still in has put the cap in, any betting left is skipped: the remaining table cards are turned up, then the Accusations and the showdown.

### Who wins a pot

- Accused hands rank below every hand that wasn't accused. If every hand in the showdown was accused, the pot is split among all of them.
- Otherwise, the best hand that wasn't accused wins, compared as in the Masked Hand: hand rank, then the hand's numbers, then the higher hidden card, then the other hidden card.
- Guests still level split the pot. An odd chip goes to the first of them in seat order from the guest who acted first in the Deal.

### Safe, out and the Gift

After each pot is paid:

- **Safe.** A guest with at least the target is **safe**: they keep exactly the target and leave the table for the rest of the match. Their chips above the target are their **Gift**: split evenly among the guests still at the table, any odd chips one each in seat order from the guest after the safe one.
- **Out.** A guest with no chips left can't pay the next ante: they are **out** and leave the table, with no comeback. Gifts never reach a guest who is out.
- **Leaving.** A guest who leaves during the match is placed last, as the Soirée rules. Their chips are a Gift to the guests still at the table, and they leave it at once.

### Ending and the Ranking

- **Ending.** The match ends once one guest or none is left at the table, or after the 10th Deal.
- **Ranking,** from the top:
  1. **Safe guests,** in the order they became safe. Guests made safe by the same pot: more chips after the pot (before the Gift) ranks higher; still level, they share the place.
  2. **Guests still at the table** when the match ends, by chips, more ranking higher; equal chips share the place. When the match ends with one guest left, that guest is **the last one left** and is here, alone.
  3. **Out guests,** in reverse order of going out: the last to go out ranks highest. Guests out after the same Deal: more chips at the start of that Deal ranks higher; still level, they share the place.
  4. Guests who left, below everyone (as the Soirée rules).
- The Soirée turns the Ranking into points. A Masked Table is never replayed.

### Timing, absent guests and worst results

- The clock never waits for anyone. A guest who doesn't act within their 20 s turn **folds**; a guest who doesn't accuse in time makes no Accusation.
- An **absent guest** keeps their seat and their chips: they pay the ante and are dealt in, and their stack counts for the cap. When it is their turn they get the 5 s Grace, then they fold. They make no Accusation.
- **Worst results:** a turn's is a fold; the Accusation's is none.
- The Accusations are a step everyone acts in at once: they end once every guest still in who is here has accused, or at 20 s.

### What each guest sees

- Their own two hidden cards; the table cards; every guest's stack, the target, the pot, the cap, every bet, raise and fold; who is safe, out or absent; whose turn it is and its clock.
- Never another guest's hidden cards before the showdown. A folded hand stays hidden until the unmasking.
- Accusations only once all of them are revealed.

**Onlookers** see a neutral table with the public view: table cards, stacks, pot, cap, bets and folds, safe and out markers, the Accusations once revealed, and the showdown. Never a hidden card before the showdown.

**Unmasking:** every Deal's hidden cards for every guest and its table cards, every Accusation and whether it hit, who took each pot, every Gift, and the order guests became safe or went out.

### Think time and Explainer

- **Think time:** 2 minutes on first play in a Soirée, 30 s on later plays.
- **Explainer outline:** a short video that covers, in order:
  1. the cards (1 to 10, four of each, no suits), your two hidden cards and the four table cards;
  2. hands: best five of six, and their ranks;
  3. betting round the table: the ante, no checking, bet, raise, call, fold, the cap of the smallest stack;
  4. the Accusation: name a hand rank and number; every matching hand, even your own, falls to last; a miss is free;
  5. the showdown and who takes the pot, splits included;
  6. the target: reach it and you're safe, and your surplus is a Gift to the table;
  7. out of chips and you're out; the last one left at the table ranks below everyone safe;
  8. the worked example.
- **Worked example:** four guests, so the target is 80. Ana acts first. Everyone antes 1 (pot 4; each has 59, so the cap is 59).
  - Ana holds 9 9, Ben 7 8, Cleo 10 2, Dev 3 4. The table turns up 9 6.
  - First round: Ana bets 3; Ben calls; Cleo raises to 6; Dev folds; Ana and Ben call. Pot 22.
  - The table turns up 10 4. Ana has three 9s; Ben has a 10 straight (6 7 8 9 10); Cleo has a pair of 10s.
  - Second round: Ana bets 2; Ben raises to 8; Cleo and Ana call. Pot 46.
  - Accusations: Ana accuses a 10 straight; Ben accuses a pair of 10s; Cleo accuses a 9 straight. Ana's hits Ben's straight and Ben's hits Cleo's pair: both fall to last. Cleo's misses.
  - Showdown: Ana's three 9s take the pot: 91 chips. She is **safe**, keeps 80, and her Gift of 11 goes to the table: 3 each to Ben, Cleo and Dev, and the odd 2 to Ben and Cleo. Ben has 49, Cleo 49, Dev 62.
  - Ben, Cleo and Dev play on, and Ben acts first in the next Deal.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Play The Masked Hand with three to six guests. Reach the Target to become Safe, sending Chips above it as a Gift; don't finish last.

  The card holds the Target for each table size, the hand ranks, betting and Accusation rules, Safe/Out/Gift rules, the Ranking, the 4-raise limit, and the timings (20 s betting turn with 5 s Grace if absent, 20 s Accusation).

## The Vigil

*Each of you has a Candle of three minutes. Nine Favours go up one at a time, and you bid for each by keeping your Candle lit. The longer flame wins, but every second you burn is gone, won or not.*

Match type **Vigil**. Two guests, playing at once, in **Lots**: a sealed, first-price auction held in real time.

### Settings

A Vigil match is data. These settings are The Vigil's; a later variant (more guests, a longer Candle) changes only them, as [The Candlelit Vigil](#the-candlelit-vigil) does.

| Setting | Value |
|---|---|
| Candle | 180 s per guest |
| Lots | 9 |
| Countdown | 5 s |
| Bid resolution | 0.5 s, rounded down |
| Pause before the result | 0–5 s, drawn from the seed for each Lot |
| Result shown | 3 s |

### A Lot

1. **Opening.** The Lot opens with "Lot 4 of 9" and the Candle button, and the 5 s **countdown** runs. During it a guest may press and let go freely; nothing burns.
2. **Entering.** A guest holding the Candle button when the countdown ends is in; a guest not holding sits the Lot out, which costs nothing and makes no bid. A guest whose Candle is spent sits out.
3. **Burning.** From the end of the countdown, each holder's Candle burns while they hold. Letting go is final for the Lot: a guest who lets go can't press again. A Candle that burns out lets go on its own.
4. **Closing.** The Lot closes once both guests have let go (or sat out). Neither guest is told when the other lets go.
5. **Bids.** A guest's **bid** is the time they held after the countdown, rounded down to the half-second. What they burned leaves their Candle whether they win or not, to the tenth of a second as the server measured it.
6. **Result.** After the pause drawn from the seed, the result shows for 3 s: the winner's mask, or **No Favour**.
   - The higher bid wins the Favour. Both guests pay what they burned.
   - Any bid, even 0, beats a guest who sat out.
   - Equal bids (two bids of 0 included) void the Lot: no Favour, and both pay.
   - Both sitting out: no Favour.

The pause hides the winning bid from the guest who let go first: without it, the time until the result would tell them exactly how long the winner held.

### Timing and dropouts

- Bids are timed by the server, from the press and release actions as they arrive; a client never reports its own hold time.
- The clock never waits for anyone. A guest who loses their connection while holding has let go at the moment the server sees it. A guest who is away when the countdown ends sits the Lot out.

### What each guest sees

- Their own Candle, all match, burning down live while they hold, and their own bid so far in the Lot.
- The Lot number, both guests' Favours, and each past Lot's result (the winner or No Favour).
- Never whether the other guest is holding, entered, let go, or how much Candle they have or burned. A Lot has no ready counter.
- A haptic tap on their own press and release, on their own phone only. Letting go plays **no sound**, so an in-person guest's phone can't give it away; one shared cue plays with each result.

**Onlookers** see the public view: the Lot number, both guests' Favours and each Lot's result. Never a hold, a bid or a Candle before the unmasking.

**Unmasking:** every Lot's two bids (or "sat out") and who won it, both Candles left at the end, and what decided the match (the Favours, or the Candles left), highlighted.

### Win and tie

- **Win:** more Favours after the last Lot.
- **Ending early:** the match ends once a guest leads by more Favours than there are Lots left. A lead equal to the Lots left doesn't end it: the trailing guest could still draw level and win on Candle.
- **Favours level:** the guest with more Candle left wins.
- **Tie:** Favours level and Candles level to the half-second. The series replays the match with fresh Candles; a tie doesn't count toward the best of three.

### Think time and Explainer

- **Think time:** 90 s on first play, 30 s on later plays.
- **Explainer outline:** a short video that covers, in order:
  1. your Candle and the Favours;
  2. a Lot: the countdown, holding to enter, letting go during it to sit out;
  3. burning: your Candle burns only while you hold, and letting go is final;
  4. you can't see the other guest, nor tell when they let go;
  5. the higher bid wins, both pay, equal bids void the Lot;
  6. winning: most Favours, then more Candle left, then a replay; ending early;
  7. the worked example.
- **Worked example:**
  - Lot 1: Ana holds 12 s and Ben 8 s. Ana wins the Favour and pays 12 s; Ben pays 8 s for nothing.
  - Lot 2: Ben sits out; Ana taps, bids 0 s and takes the Favour for free.
  - Lot 3: Ana holds 15.2 s and Ben 15.4 s; both bids count as 15.0 s, so the Lot is void, and both pay.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Hold your 3-minute Candle to bid in nine hidden Lots for Favours. Longer hold wins the Favour, both guests pay what they burned, and most Favours wins.

  The card holds the half-second rounding, sitting out during the countdown, the tie-break on Candle left, ending early, and the timings (5 s countdown, 3-minute Candle, 9 Lots, 0–5 s pause).

## The Candlelit Vigil

*Everyone at the table has a Candle of three minutes, and nine Favours go up one at a time. The single longest flame takes each one, and every second anyone burns is gone, won or not.*

Match type **Vigil**, played by **3 to 6 guests** at once in a Salon ([ADR 0002](../adr/0002-salon-beside-the-duel.md) makes it its own entry; it shares the Duel's code). Everything in [The Vigil](#the-vigil) holds except as below.

### Settings

The Vigil's settings: a 180 s Candle per guest, 9 Lots, a 5 s countdown, bids rounded down to 0.5 s, a 0–5 s pause before each result drawn from the seed, and the result shown for 3 s.

### A Lot

- Every guest at the table plays every Lot, entering by holding through the countdown or sitting out, as in The Vigil.
- The Lot closes once every guest who entered has let go. No guest is told when any other lets go.
- **Result.** The single highest bid wins the Favour, and every guest pays what they burned. Any bid, even 0, beats sitting out. When two or more guests tie for the highest bid, the Lot is void: no Favour, and everyone still pays. Nobody bidding: no Favour.

### Absent guests and Leaving

- An absent guest sits out every Lot whose countdown ends while they are away, and a guest who drops while holding lets go when the server sees it, as in The Vigil.
- A guest who leaves is placed last, as the Soirée rules, and sits out every Lot from then on.

### Ending and the Ranking

- **All 9 Lots are played.** The match never ends early, since places can change until the last Lot.
- **Ranking:** more Favours ranks higher; on equal Favours, more Candle left, counted in half-seconds rounded down; guests still level share the place. The Soirée turns the Ranking into points. A Candlelit Vigil is never replayed.

### What each guest sees

- Their own Candle and bid, as in The Vigil; the Lot number, every guest's Favours, and each past Lot's result (the winner or No Favour).
- Never whether any other guest is holding, entered, let go, or how much Candle they have or burned.

**Onlookers** see the public view: the Lot number, every guest's Favours and each Lot's result.

**Unmasking:** every Lot's bids for every guest (or "sat out") and who won it, every Candle left at the end, and that the Ranking was decided by Favours, then Candle left.

### Think time and Explainer

- **Think time:** 90 s on first play in a Soirée, 30 s on later plays.
- **Explainer outline:** as The Vigil's, covering the single highest bid, the void on a tie for the top, all nine Lots played, and the Ranking by Favours then Candle left.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Hold your 3-minute Candle to bid against the whole table in nine hidden Lots. The single longest hold wins each Favour, and everyone pays what they burned.

## The Lanterns

*Each of you hides a Fortune in each of seven Lanterns on your Garland, rising from left to right and adding up to no more than 30. Then you show them one at a time: your rival sees only how brightly yours glows before answering, and the higher Fortune wins.*

Match type **Lanterns**. Two guests, played in **Showings**: the leader shows one Lantern, then the follower answers with one.

### Settings

A Lanterns match is data; a variant changes only these.

| Setting | Value |
|---|---|
| Lanterns per Garland | 7 |
| Glow by position | dim, low, bright, brightest, bright, low, dim (positions 1 and 7, 2 and 6, 3 and 5 share a glow; 4 alone) |
| Fortunes | whole numbers 0–9 |
| Copies of a Fortune | at most 2 per Garland |
| Total | 30 or less |
| Building the Garland | 3 min |
| Each play in a Showing | 20 s |
| Result shown | 3 s |
| Showings | 7 (every Lantern is shown) |

### The Garland

- **A Garland is valid** only if every Lantern holds a Fortune 0–9, Fortunes never go down from left to right (equal is fine), no Fortune appears more than twice, and the total is 30 or less. Example: `0 1 3 4 5 8 9` = 30.
- **Building** is a sealed step after think time: 3 minutes, a "1 of 2 ready" counter, ending once both guests have sealed. Sealing is final.
- **Checking.** As a guest builds, the pad greys out every Fortune that would break a rule in the chosen Lantern, with its reason (below the Lantern to its left, above the one to its right, already used twice, or one that leaves no way to stay at 30 or less), and a running total shows.
- **Missed deadline:** a guest whose pending Garland is complete and valid has it sealed as it is; otherwise they're given a random valid Garland, drawn uniformly from the seed.

### A Showing

1. **Who leads.** The first Showing's leader is drawn from the seed and announced. After that, the winner of a Showing leads the next; after an Even Showing the lead passes to the other guest.
2. **The leader shows.** The leader has 20 s to choose one unshown Lantern and confirm it. A pending choice is private and can be changed until confirmed.
3. **The glow.** At once both guests and the Gallery see the shown Lantern's **glow**: never its position, nor its Fortune.
4. **The follower answers.** The follower has 20 s to show one of their own unshown Lanterns, the same way.
5. **Reveal.** Both Fortunes are revealed together. The higher Fortune wins the Showing; equal Fortunes are **Even**, and nobody wins it. The result shows for 3 s: the winner's mask, or "Even".
6. **A missed play** shows the guest's leftmost unshown Lantern, their lowest Fortune left: the play's worst result.

Leading is the harder seat: the follower answers knowing the glow, so the winner pays for the win by leading next.

### What each guest sees

- Their own Garland in its real order, with every Fortune, all match, and which of their Lanterns are shown.
- Who leads, both guests' Showings won, and the 20 s clock.
- The rival's **unshown Lanterns as a cluster grouped by glow** (dim ×2 · low ×1 · bright ×2 · brightest ×1), never laid out by position, so the position of a shown Lantern never shows.
- The rival's shown Lanterns in the order shown, each with its glow, and its Fortune once revealed.
- While the leader chooses, the follower sees "Your rival is choosing a Lantern…"; once the leader has shown, the follower sees its glow and "Your turn: answer it"; the leader then sees "Waiting for your rival's answer…".
- Never the rival's Garland, a Fortune before its reveal, a pending choice, or a shown Lantern's position before the unmasking.

**Onlookers** see the public view: who leads, the Showings won, each shown Lantern's glow, each Fortune once revealed, and both guests' unshown Lanterns as glow clusters.

**Unmasking:** both Garlands in their real order with every Fortune, each Lantern tagged with the Showing it was shown in; every Showing's two Fortunes with its winner or Even; the Showing that settled the match highlighted.

### Win and tie

- **Win:** more Showings won after the seventh.
- **Ending early:** the match ends once a guest leads by more Showings than remain. A lead equal to the Showings left doesn't end it.
- **Tie:** Showings won level after the seventh, with no tie-break. The series replays the match with fresh Garlands; a tie doesn't count toward the best of three.

### Dropouts

An absent guest keeps their seat and takes the worst results above: their pending Garland if it is valid, or a random one; their leftmost unshown Lantern at each play they miss. The match type's `presence` and `leave` do nothing.

### Screen

- **Building:** the seven Lanterns in a row with their glows, a 0–9 pad below, the running "23 / 30" total, and **Seal** as the docked primary button, enabled only for a valid Garland.
- **Play, the Garland layout:** at the top, the rival's shown Lanterns in order and their glow cluster; in the middle, a spotlight holding this Showing (the leader's Lantern and the answer side by side, then the reveal); a row of seven marks for past Showings (✓ won, ✕ lost, = Even); at the bottom, your Garland hung as a curve, in real order with your Fortunes, shown Lanterns faded. Tap a Lantern to choose it; **Show** (docked) confirms.
- **Colour-blind guests:** each glow also carries 1 to 4 rays (1 for dim, 4 for brightest), on the Lantern and in game text ("a 3-ray Lantern"), so a glow is never told by brightness alone.

### Think time and Explainer

- **Think time:** 90 s on first play, 30 s on later plays.
- **Explainer outline:** a short video that covers, in order:
  1. seven Lanterns on your Garland, dim at the ends and brightest in the middle, with their rays;
  2. building a Garland: Fortunes 0–9, never going down, each at most twice, 30 or less in all; a valid and an invalid Garland;
  3. a Showing: the leader shows a Lantern, the rival sees only its glow, then answers;
  4. both Fortunes revealed: the higher wins, equal is Even;
  5. the winner leads the next Showing, an Even passes the lead, and why leading is the harder seat;
  6. winning: most Showings won; ending early; a tie is replayed.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Hide seven rising Fortunes, 30 or less in all, in your Lanterns. Show one each Showing: your rival sees only its glow. Higher Fortune wins; most Showings wins.

  The card holds the Garland rules, the lead rule (the winner leads, an Even passes it), ending early, the tie replay, and the timings (3 min to build, 20 s a play, 7 Showings; a missed Garland is drawn at random, a missed play shows your leftmost Lantern).

## The Brim

*The house sets how high your goblet may be filled. Turn up one of your three cards, bet, then pour or settle. The goblet closest to the brim without spilling takes the pot.*

Match type **Brim**. A Duel match: two guests, a Pick, betting in turn, sealed Refills, then more betting, over up to 7 **Deals**. The Brim's betting is the Masked Hand's, from the shared betting piece ([ADR 0004](../adr/0004-one-match-type-interface-ending-in-a-ranking.md)).

### Settings

A Brim match is data; a variant changes only these.

| Setting | Value |
|---|---|
| Cards | 35: one 7, two 6, three 5, four 4, five 3, six 2, seven 1, seven −1 |
| Shuffle | fresh from the seed every Deal |
| Brim | a whole number 5–12, uniform from the seed, every Deal |
| Cards dealt | 3 face down per guest |
| Starting chips | 60 per guest |
| Ante | 1, never rises |
| Minimum bet | 1 in the first betting round, 2 in the second |
| Raises | 4 per betting round, both guests together |
| Deals | 7 at most |
| Deal and brim shown | 3 s |
| Pick | 15 s |
| Turn | 20 s |
| Refill | 10 s |
| Showdown shown | 5 s |

### A Deal

1. **Ante.** Each guest puts 1 chip into the **pot**. The **cap** for the Deal is the smaller stack after the ante: neither guest's bets across the whole Deal may exceed it.
2. **Brim.** The Deal's **brim** (5–12) is drawn from the seed and shown before any card.
3. **Dealing.** The deck is shuffled from the seed; each guest gets 3 cards face down, which only they see.
4. **Pick** (sealed step, 15 s). Each guest turns one of their three cards face up. All picks are revealed together once both have picked, or at the deadline. A missed Pick turns up the first card dealt to that guest.
5. **First betting round,** as in the Masked Hand: bet or raise (to any total up to the cap, at least the minimum, at least 1 more than the current bet), call, or fold; no checking; 4 raises per round; the round ends once bets are level and both guests have acted. The guest who acts first alternates each Deal (Deal 1 is drawn from the seed).
6. **Refills** (sealed steps, 10 s each). Each guest still in who hasn't settled chooses **Pour** or **Settle**; the choices are revealed together, then each pourer gets one card face up.
   - Settle is final for the Deal. A missed Refill settles.
   - There's no limit on cards but the deck. A guest whose goblet has spilled may keep pouring; nothing is shown automatically, because a face-down −1 may still bring it back.
   - If the deck has fewer cards than this Refill's pourers, cards go in seat order from the guest who acts first; a pourer left without a card settles. Once the deck is empty, everyone settles.
   - Refills end once every guest still in has settled.
7. **Second betting round,** the same rules, minimum 2.
8. **Showdown.** Both goblets are shown for 5 s and the pot is paid.

If a guest folds, the other takes the pot at once, with no more Refills and no showdown. If a guest's whole stack under the cap is already in, the betting left is skipped; Refills still happen.

### Who wins a pot

- A **goblet**'s total is the sum of all its cards, face-down ones included; it can go below 0.
- A goblet over the brim **spills** and loses to one that didn't.
- Otherwise the total closest to the brim wins; on equal totals, more cards wins; still level, the pot is split.
- If both goblets spilled, the pot is split.
- An odd chip goes to the guest who acted second in the Deal.

### Timing and dropouts

- The clock never waits for anyone. Worst results: a missed **Pick** turns up the first card dealt; a missed betting **turn** folds; a missed **Refill** settles.
- An absent guest keeps their seat and chips and takes each step's worst result at its deadline. The Duel has no Grace. The match type's `presence` and `leave` do nothing in a Duel.

### What each guest sees

- Their own three cards and their goblet's total; both guests' face-up cards and pours; the brim, both stacks, the pot, the cap, every bet, raise, fold and settle; whose turn it is and its clock.
- Picks and Refill choices only once the step reveals them together.
- Never the rival's face-down cards before the showdown. After a fold, both goblets stay hidden until the unmasking.

**Onlookers** see the public view: the brim, face-up cards and pours, stacks, pot, bets, folds and settles, and the showdown. Never a face-down card before the showdown.

**Unmasking:** for every Deal, the brim, both goblets' cards (folded ones included), each total, who spilled, and who took the pot or how it split.

### Win and tie

- **Ending.** The match ends at the start of a Deal when a guest has no chips to pay the ante: the other guest wins. Otherwise it ends after the 7th Deal.
- **Win:** more chips after the last Deal.
- **Tie:** equal chips (60 each). The series replays the match with fresh stacks; a tie doesn't count toward the best of three.

### Screen

- **The table:** a portrait oval felt table with a gold rail fills the stage. Every guest sits on the rail in seat order, you at the bottom, as their mask, name and chip stack; a "1st" marker sits by the guest who acts first. The centre holds the brim as a gold medallion that rises each Deal (no die), the pot's chips and number, the deck with its count, and "Bet to call N · k of 4 raises" while betting. The table carries no log text.
- **Cards on the felt:** each goblet lies in front of its seat as real cards: backs for face-down cards, flipping when turned up. The face-up card is always the rightmost, the face-down cards to its left; pours go on a second row. Rivals' goblets carry no sums: you read them from the cards. At the showdown the face-down cards flip, and each goblet shows its total, marked "spilled" when over.
- **Your hand:** docked big below the table, face up to you only. In the Pick, tap a card (it lifts) and confirm with **Turn this card up**; your cards then read "to turn up", "turned up" and "only you". A line shows "Your goblet 7 / brim 9". After a fold your hand greys out.
- **Actions at the seats:** each guest's latest action shows as a bubble at their seat (Bet 3, Call 5, Raise to 6 +2, Fold, Pour, Settle) until they act again in that betting round; bets lie as chips in front of the seat with their amount. Your betting line reads "Bet to call 5 · You're in for 3 · To call +2", with **Fold**, **Call +2** and **Raise to 6**. In a Refill, **Pour** and **Settle** are two large buttons with the ready counter.
- **Motion and sound:** cards are dealt from the centre; a bet's chips slide from the seat to the felt with a chip clack; each betting round's bets sweep into the pot; the pot slides to the winner (split between seats if shared); a fold throws that guest's cards spinning into the centre with a swish. A haptic tap on each reveal.
- **Colour-blind guests:** the −1 card has its own face (light ink on a dark card, a large "−", a small downward chevron), so it is never told from a 1 by colour alone.

### Think time and Explainer

- **Think time:** 2 minutes on first play, 30 s on later plays.
- **Explainer outline:** a short video that covers, in order:
  1. the 35 cards and the −1;
  2. the brim, drawn each Deal;
  3. three cards each, one turned up in the Pick;
  4. the first betting round (as the Masked Hand: ante, no checking, the cap);
  5. Refills: pour or settle, and settle is final;
  6. the second betting round;
  7. the showdown: spilled goblets lose, closest to the brim wins, equal totals go to more cards, then split;
  8. winning: more chips after 7 Deals, or the rival runs dry; a tie is replayed.
- **No worked example.** Unlike the other matches' Explainers, The Brim's deliberately has no worked example with made-up guests; this was the user's choice for this match.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Turn up one of three cards, bet, then pour or settle. Closest to the brim without spilling takes the Pot; most Chips after seven Deals wins.

  The card holds the deck, the brim range, the Deal's order, the betting rules, the pot rules and splits, the 4-raise limit, and the timings (15 s Pick, 20 s betting turn, 10 s Refill; a missed Pick turns up your first card, a missed turn folds, a missed Refill settles).

## The Brimming Table

*Everyone at the table fills a goblet at once. Run dry and you're out; when the eighth Deal is done, the chips rank the table.*

Match type **Brim**, under the Salon interface: The Brim's deck, brim, Pick, betting and Refills, played by **3 to 6 guests** ([ADR 0002](../adr/0002-salon-beside-the-duel.md) makes it its own entry; it shares the Duel's code). Everything in [The Brim](#the-brim) holds except as below.

### Settings

| Setting | Value |
|---|---|
| Guests | 3 to 6 |
| Cards | 35: one 7, two 6, three 5, four 4, five 3, six 2, seven 1, seven −1 |
| Brim | a whole number 5–12, uniform from the seed, every Deal |
| Starting chips | 60 per guest |
| Ante | 1, never rises |
| Minimum bet | 1 in the first betting round, 2 in the second |
| Raises | 4 per betting round, all guests together |
| Deals | 8 at most |
| Deal and brim shown | 3 s |
| Pick | 15 s |
| Turn | 20 s |
| Refill | 10 s |
| Showdown shown | 5 s |
| Out shown | 3 s |

Six guests take 18 cards at the deal and leave 17 for pours; this is why the table stops at six.

### At the table

- **Seats.** Guests sit in the Soirée's seat order. Only guests **at the table** (not out) are dealt in.
- **Who acts first.** In Deal 1, the first seat in seat order. Each later Deal, the next guest at the table in seat order after the one who acted first in the previous Deal. Turns go round in seat order; the guest who acts first opens both betting rounds and gets the first card when the deck runs short.
- **The cap.** After the ante, the cap is the smallest stack among the guests dealt in, absent guests included, fixed for the Deal: there are **no side pots**.

### Who wins a pot

- As in The Brim: spilled goblets lose to every goblet that didn't; the total closest to the brim wins; equal totals go to more cards; guests still level split the pot; if every goblet in the showdown spilled, they all split it.
- If every guest but one folds, that guest takes the pot at once.
- An odd chip goes, one each, to the splitters in seat order from the guest who acted first in the Deal.

### Ending and the Ranking

- **Out.** A guest who can't pay the ante is **out**: they leave the table, with no comeback.
- **Ending.** The match ends after the 8th Deal, or once one guest or none is left at the table.
- **Ranking,** from the top:
  1. **Guests still at the table,** by chips, more ranking higher; equal chips share the place.
  2. **Out guests,** in reverse order of going out: the last to go out ranks highest. Guests out at the same Deal: more chips at the start of that Deal ranks higher; still level, they share the place.
  3. Guests who left, below everyone (as the Soirée rules, later leavers above earlier ones).
- There is no target, no safe and no Gift. The Soirée turns the Ranking into points; a Brimming Table is never replayed.

### Timing, absent guests and worst results

- The clock never waits for anyone. Worst results: a missed **Pick** turns up the first card dealt; a missed betting **turn** folds; a missed **Refill** settles.
- An **absent guest** keeps their seat and their chips: they pay the ante and are dealt in, and their stack counts for the cap. On their betting turn they get the 5 s Grace, then they fold.
- The Pick and each Refill are steps everyone acts in at once: they end once every guest still in who is here has chosen, or at the deadline.
- **Leaving.** A guest who leaves mid-Deal folds at once (their bets stay in the pot), is placed last as the Soirée rules, and their stack leaves with them: no Gift. In later matches they play as an absent guest.

### What each guest sees

- Their own three cards and total; every guest's face-up card and pours; every guest's stack, the brim, the pot, the cap, every bet, raise, fold and settle; who is out or absent; whose turn it is and its clock.
- Never another guest's face-down cards before the showdown. A folded goblet stays hidden until the unmasking.
- Picks and Refill choices only once all of them are revealed.

**Onlookers** see a neutral table with the public view: the brim, face-up cards and pours, stacks, pot, cap, bets, folds and settles, out markers, and the showdown.

**Unmasking:** for every Deal, the brim, every goblet's cards (folded ones included), each total, who spilled, who took the pot or how it split; and the order guests went out.

### Screen

As The Brim's, with 3 to 6 seats round the oval in seat order, you at the bottom; out guests' seats dim with an "out" marker.

### Think time and Explainer

- **Think time:** 2 minutes on first play in a Soirée, 30 s on later plays.
- **Explainer outline:** a short video that covers, in order:
  1. the 35 cards and the −1;
  2. the brim, drawn each Deal;
  3. three cards each, one turned up in the Pick;
  4. betting round the table: the ante, no checking, the cap of the smallest stack;
  5. Refills: pour or settle, and settle is final;
  6. the second betting round;
  7. the showdown: spilled goblets lose, closest to the brim wins, equal totals go to more cards, then split;
  8. out of chips and you're out; after eight Deals, chips rank the table.
- **No worked example,** as The Brim, deliberately.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Play The Brim with three to six guests over eight Deals. Closest to the brim without spilling takes the Pot; most Chips ranks highest.

  The card holds what The Brim's does, plus the seat order, the cap of the smallest stack, going out, the Ranking, and the 5 s Grace for an absent guest's betting turn.

## The Folly

*Sixteen blocks stand in four stacks. Each Commission names a number and a height: pledge how few moves you need to build that tower, and undercut anyone who pledged more. The lowest Pledge builds it, live, while everyone watches.*

Match type **Folly**. A Duel match: two guests, one shared board for the whole match, played in **Commissions**: both guests may Pledge, then the Mason builds. Nothing is hidden from either guest but the house's way.

### Settings

A Folly match is data; a variant changes only these.

| Setting | Value |
|---|---|
| Plinths | 4 |
| Blocks | 16: 4 Capstones and 12 Bricks (four `+n`, four `−n`, four `×n`), each n from 2 to 7 |
| Starting board | drawn from the seed from a bank of 5, each 4 stacks of 4 |
| House's walk length, by Commission | 1st–2nd: 2–3 moves · 3rd–5th: 3–4 · 6th on: 4–6 |
| Pledges | 1 to 9 moves |
| Opening window | 90 s |
| The Undercut | 30 s |
| Build | 90 s |
| Result shown | 3 s |
| Win at | 3 Laurels |
| Commissions with a Mason | 8 at most |
| Skipped Commissions in a row that end the match | 3 |

### The board

- Four **Plinths**, each holding a stack; a Plinth may be empty. Blocks are only ever taken from the top of a stack.
- A **Capstone** is a number block (2 to 7, no sign). A **Brick** is an operator block: `+n`, `−n` or `×n`. There is no `÷`, so every value is a whole number; values may go below 0 along the way.
- The board is set up from the starting board when the match starts (and when a tie is replayed) and **carries over** between Commissions: blocks stay where the last Mason left them.

**A valid tower** is one whole stack, read from the top down to its Plinth:

- its top block is a Capstone;
- every block below the top is a Brick (a Capstone anywhere else makes the stack invalid);
- its height (every block in the stack) equals the Commission's height exactly;
- its value, with `×` before `+` and `−` and otherwise left to right, equals the Commission's number.

`2 +7 ×3 +2` reads `2 + 7 × 3 + 2` = 25, 4 high. Any one of the four stacks may be the tower; the others don't matter.

**A move** is one of:

- **Lift:** take the top 1 or more blocks of a stack, keeping their order, and set them on top of another stack or on an empty Plinth.
- **Flip:** reverse the order of the top 2 or more blocks of a stack, in place.

Lifting and flipping is two moves.

### A Commission

1. **The Commission.** The engine makes it from the seed: it plays a random walk of moves (its length from the settings) on a copy of the board, then picks a valid tower in the result, at least 3 high and worth at least 1, whose number and height don't already stand on the real board. That tower's number and height are the **Commission**, shown to both guests; the walk is **the house's way**, hidden until the unmasking. A Commission can always be built in that many moves, so the game needs no solver.
   - If a walk finds no such tower, the engine tries the next walk from the seed, up to 200 walks at each length from the setting's shortest to 8 moves. If none is found, no Commission can be made and the match ends at once, as after 3 skipped Commissions.
2. **Opening window: 90 s.** Both guests study the Commission and the board; nobody touches the blocks. Either guest may **Pledge** a number of moves, 1 to 9. A Pledge is public the moment it's made, and final.
3. **The Undercut: 30 s,** from the first Pledge. The other guest may pledge a **strictly lower** number. Each guest pledges at most once per Commission. The Undercut ends early once both guests have pledged, or the Pledge is 1.
4. **No Pledge** in the opening window: the Commission is **skipped**, and a new one is made on the same board.
5. **The Mason** is the guest with the lowest Pledge (a strictly lower Pledge means there is never a tie).
6. **The build: 90 s,** live on the real board; both guests and the Gallery see every move as it's made, and a counter ("Moves 1 of 3").
   - The Mason may **Undo** a move, or **Reset** to the board as the build began; an undone move no longer counts, and everyone sees it undone.
   - Once the moves standing equal the Pledge, further moves are refused until the Mason undoes one.
   - The build is checked when the Mason taps **Done**, or at the build's deadline: it succeeds if any stack is a valid tower with the Commission's number and height, made in at most the pledged moves.
7. **Laurels** (the Mason only): a Pledge made in the opening window wins **+1** Laurel on success and **−1** on failure; a Pledge made in the Undercut wins **+2** or **−2**. Laurels may go below 0.
8. The result shows for 3 s; then the next Commission is made from the board as the Mason left it.

### Timing and dropouts

- The clock never waits for anyone. A guest who doesn't pledge has no Pledge, the worst result of the Pledge windows.
- An absent guest keeps their seat. An absent Mason makes no moves: the build clock runs out and the build is checked as it stands, which fails unless the tower already stood. **The Duel has no Grace** ([ADR 0004](../adr/0004-one-match-type-interface-ending-in-a-ranking.md)). The match type's `presence` and `leave` do nothing in a Duel.

### What each guest sees

- The board, the Commission, every Pledge as it's made (and which were made in the Undercut), who the Mason is and each of their moves and undos live, both guests' Laurels, the number of Commissions with a Mason, skipped Commissions in a row, and the clock.
- Never the house's way before the unmasking. Nothing else is hidden: the house's way is the match's only secret.

**Onlookers** see the same public view.

**Unmasking:** the final board and, for every Commission, its number and height, every Pledge, the Mason, the moves they made and whether it stood, and the Laurels won or lost. An optional **"The house's ways"** panel lists every Commission and replays the house's moves one at a time on a small board. It never claims to be the fewest moves.

### Win and tie

- **Ending.** The match ends once a guest reaches 3 Laurels, after the 8th Commission with a Mason, after 3 skipped Commissions in a row, or when no Commission can be made.
- **Win:** more Laurels.
- **Tie:** equal Laurels. The series replays the match on a fresh starting board; a tie doesn't count toward the best of three.

### Screen

- **The Commission** sits under the header as two framed tiles, **Build 25** and **Height 4**, with a one-line caption from the Narrator below ("Study the board. How few moves would you need?", "Undercut!").
- **Guests:** the rival above the board, you below, each a mask, a name, their Laurels and their Pledge as a chip (the lowest in gold, a small "U" on an Undercut Pledge); the Mason's strip glows.
- **The board** fills the stage: four stacks side by side on a gold floor line, a small "=" under each. Blocks are plain, even rectangles with bold numbers and signs, scaled to the tallest stack. Nothing scrolls.
- **Colours (Jewel):** Capstones navy with gold digits; `+` Bricks teal, `−` crimson, `×` amber. Every block prints its number, and every Brick its sign.
- **Pledging:** the board is read-only. A row of buttons 1–9 and a primary **"I can do it in 3"** button (one tap; a Pledge is final). In the Undercut, numbers at or above the lowest Pledge are disabled.
- **Building (the Mason):** drag any block and it lifts with everything above it; the stack under the finger lights up, and dropping there is the move; dropping anywhere else springs it back. Tap a block to pick up it and everything above it: a **⟲ Flip N** pill appears above the group; a double-tap flips at once. A flipped group visibly turns over. **Undo**, **Reset**, the "Moves 1 of 3" counter and **Done** sit in the dock. Everyone else watches the same board move.
- **Motion:** moved blocks settle in with a short blur; a haptic tap on each Pledge and each move.

### Think time and Explainer

- **Think time:** 2 minutes on first play, 30 s on later plays.
- **Explainer outline:** a short video that covers, in order:
  1. the board: four Plinths, Capstones and Bricks;
  2. reading a tower from the top down, `×` before `+` and `−`;
  3. a valid tower: a Capstone on top, only Bricks below, the exact height;
  4. lift and flip, one move each;
  5. the Commission, Pledging and the Undercut;
  6. the Mason builds in at most the Pledge, with Undo, and taps Done;
  7. Laurels: ±1, or ±2 from the Undercut;
  8. first to 3 Laurels, or most after 8 builds; a tie is replayed.
- **Worked example:** Commission 25, 4 high. One stack is topped `×3 +7`, another is `2 +2`. Ana pledges 3; Ben undercuts with 2. Ben lifts `×3 +7` onto `2 +2` (`×3 +7 2 +2`), then flips the top three to make `2 +7 ×3 +2` = 25 in two moves, and wins 2 Laurels.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Pledge how few moves you need to build the Commission's tower, and undercut your rival. The lowest Pledge builds it live; first to 3 Laurels wins.

  The card holds the tower rules, lift and flip, the Pledge and Undercut rules, Laurels, the ending, and the timings (90 s to pledge, 30 s Undercut, 90 s build; an absent Mason's build runs out).

## The Follies

*Everyone round the table pledges against everyone. The lowest Pledge builds while the table watches; first to 5 Laurels, or the most when the building stops.*

Match type **Folly**, under the Salon interface: The Folly's board, Commissions, Pledges and builds, played by **3 to 6 guests** ([ADR 0002](../adr/0002-salon-beside-the-duel.md) makes it its own entry; it shares the Duel's code). Everything in [The Folly](#the-folly) holds except as below.

### Settings

| Setting | Value |
|---|---|
| Guests | 3 to 6 |
| Board, blocks, starting boards, walk lengths, Pledges | as The Folly |
| Opening window / Undercut / Build / Result shown | 90 s / 30 s / 90 s / 3 s |
| Win at | 5 Laurels |
| Commissions with a Mason | 10 at most |
| Skipped Commissions in a row that end the match | 3 |

### At the table

- **Pledging.** Any guest at the table may Pledge in the opening window; the first Pledge starts the Undercut, in which any guest who hasn't pledged may pledge strictly lower than the lowest so far. The Undercut ends early once every guest who is here has pledged, or the lowest Pledge is 1.
- **The Mason** is the guest with the lowest Pledge.
- Every guest's Pledge shows beside their mask in seat order, the lowest in gold.

### Absent guests, Leaving and worst results

- An absent guest makes no Pledge; the Pledge windows wait only for guests who are here, as a step everyone acts in at once.
- **The build is a step one guest takes in turn.** A Mason who is absent when the build starts, or drops during it, gets the 5 s **Grace**; if they're still away when it ends, the build is checked as it stands at once, and fails unless the tower already stood.
- **Leaving.** A guest who leaves is placed last, as the Soirée rules, and never pledges again. A Mason who leaves mid-build fails at once; the board stays as it is, with no change to their Laurels.

### Ending and the Ranking

- **Ending.** The match ends once a guest reaches 5 Laurels, after the 10th Commission with a Mason, after 3 skipped Commissions in a row, or when no Commission can be made.
- **Ranking,** from the top: more Laurels; on equal Laurels, more towers that stood; guests still level share the place. Guests who left are placed below everyone, as the Soirée rules. The Soirée turns the Ranking into points; The Follies is never replayed.

### What each guest sees

As The Folly: everything but the house's way, with every guest's Laurels and Pledge in seat order. **Onlookers** see a neutral table with the same public view. The unmasking is The Folly's, with every guest's Laurels.

### Screen

As The Folly's, with the rivals as a row of compact strips above the board in seat order and you below it.

### Think time and Explainer

- **Think time:** 2 minutes on first play in a Soirée, 30 s on later plays.
- **Explainer outline:** as The Folly's, with Ana, Ben, Cleo and Dev pledging round the table, a Mason who drops getting the 5 s Grace, and the ending at 5 Laurels or 10 builds, ranked by Laurels, then towers that stood.
- **Worked example:** as The Folly's, with Cleo pledging 4 first, Ana undercutting with 3 and Ben with 2; Ben builds it and wins 2 Laurels.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Pledge against the whole table how few moves you need to build the Commission's tower. The lowest Pledge builds it live; first to 5 Laurels wins.

  The card holds what The Folly's does, plus the Ranking and the 5 s Grace for an absent Mason.

## The Pageant

*Real flags glide past you, one at a time, each Parade quicker than the last. Then a grid appears, full of lookalikes: find the ones you saw before time runs out, and seal them faster than your rival.*

Match type **Pageant**. A Duel match: two guests, playing at once, in three **Processions**, each harder than the last. The sequence is the same for both guests; what each marks stays hidden until the reveal.

### Settings

A Pageant match is data; a variant changes only these. The flag bank and its lookalike groups are data too.

| | Procession 1 | Procession 2 | Procession 3 |
|---|---|---|---|
| Flags in the sequence | 8 | 10 | 12 |
| Parades, time per flag | 1.2 s, 1 s, 0.8 s | 1 s, 0.8 s, 0.6 s | 0.9 s, 0.6 s |
| Empty pause between Parades | 0.5 s | 0.5 s | 0.5 s |
| Gap before the Search | 3 s | 3 s | 3 s |
| Grid (4 columns) | 12 (4×3) | 16 (4×4) | 20 (4×5) |
| True flags | 3 | 4 | 5 |
| Lookalike share of the decoys | ⅓ | ½ | ⅔ |
| Search | 40 s | 50 s | 60 s |
| Reveal | 10 s | 10 s | 10 s |

### The flags

- **The bank:** 195 real flags, the 193 UN members, Palestine and the Vatican, each with an English and an Arabic name and its true proportions. Images from `flag-icons` (MIT).
- **Lookalike groups**, each marked **hue-only** (its flags differ only in hue, shade or proportions: Ireland, Côte d'Ivoire and Italy; Chad and Romania; Indonesia and Monaco) or **shape** (they differ in layout, emblem or charge: Indonesia and Poland; Russia, Slovakia and Slovenia; Egypt, Syria, Iraq and Yemen; Nicaragua, El Salvador and Honduras).
- **Colour-blind guests:** two flags of a hue-only group never appear in the same Procession, in the sequence, the grid, or one in each. Shape groups are the lookalikes that make the Search hard.
- **Building a Procession** (from the seed): draw the sequence; pick the true flags from it (the rest of the sequence is left out of the grid on purpose); fill the decoys with lookalikes of the sequence's flags at the share above and unrelated flags for the rest; shuffle the grid. Every flag in a Procession is distinct, and no flag appears in two Processions of a match.

### A Procession

1. **The Parades.** The flags glide past one at a time, each alone on the stage for its time per flag, the whole sequence in the same order each Parade, each Parade quicker than the last, with an empty, silent 0.5 s pause between Parades. The server sends each flag as it shows.
2. **The gap.** 3 s, then the Search opens with one soft cue.
3. **The Search** (a sealed step). The grid appears for both guests at once.
   - A guest may mark **at most as many flags as there are true flags**; marking fills the next slot of the tray under the grid; tapping a flag or its slot again clears it.
   - **Seal** makes a guest's marks final. It's optional, and final.
   - The Search ends at its deadline, or once both guests who are here have sealed. Marks standing then count, sealed or not.
4. **The reveal (10 s).** The true flags, named; each guest's marks, right or wrong; both guests' Sightings for the Procession and in all. The next Procession starts straight after.

### Timing and dropouts

- The clock never waits for anyone. A guest who drops during a Parade returns to the flag showing now; nothing is replayed or paused.
- A guest away during the Search may mark on returning, until its deadline. No marks is the step's worst result: no Sightings. A guest who didn't seal counts the whole Search as their seal time.
- The match type's `presence` and `leave` do nothing in a Duel.

### What each guest sees

- **In a Parade:** only the flag showing now, and both guests' Sightings in the header. No Parade counter and no progress track.
- **In the Search:** the grid, their own marks in the tray, and **Seal**, which becomes "Sealed · 1 of 2" (never who). Never which cells are true flags, never the sequence, never the rival's marks.
- **At the reveal:** the true flags, named; both guests' marks, Sightings and seal times.

**Onlookers** see the public view: the flag showing now, the grid, the sealed count and every reveal; never a guest's marks or the true flags before the reveal.

**Unmasking:** for each Procession, its sequence in order, its grid with the true flags highlighted and named, and each guest's marks right or wrong; each guest's Sightings per Procession and total seal time; and whether Sightings or seal time decided the match, highlighted.

### Win and tie

- **Sightings:** one for each true flag marked; a decoy marked costs nothing. A match totals 0–12.
- **Ending early.** After a reveal, the match ends once a guest leads by more Sightings than the true flags left (more than 9 after Procession 1, more than 5 after Procession 2). A lead equal to them doesn't end it: the other guest could draw level and win on seal time.
- **Win:** more Sightings; on equal Sightings, the lower total seal time.
- **Tie:** equal Sightings and equal seal time, to the tenth of a second. The series replays the match with fresh Processions; a tie doesn't count toward the best of three.

### Screen

- **A Parade:** one flag at a time glides in from the reading side and out the other, in a fixed 3:2 frame at the flag's true proportions (Nepal stays a pennant, Switzerland square). Nothing else is on the stage.
- **The Search:** the four-column grid fills the stage (flags about 80×53 px on a 375 px phone); under it the tray of slots, one per true flag, numbered when empty. A marked flag has a gold frame **and** a ✓ badge. At the limit, tapping an unmarked flag does nothing and the tray pulses. **Seal** is the docked primary button.
- **The reveal:** ✓ on true flags marked, ✕ on decoys marked, a dashed ○ on true flags missed, the true flags' names, and a small table of Sightings, seal time and totals.
- Flag names never show during play; only at the reveal and the unmasking, in the device language.
- **Motion and sound:** one soft cue as the Search opens; a haptic tap on each mark and on Seal; no sound per flag.

### Think time and Explainer

- **Think time:** 90 s on first play, 30 s on later plays.
- **Explainer outline:** a short video that covers, in order:
  1. a short Procession: four flags gliding past, two Parades, the second quicker;
  2. the Search: tap to mark into the tray, as many as there are true flags, Seal early;
  3. lookalikes: a flag that looks almost like one you saw;
  4. the reveal and Sightings;
  5. three Processions, each harder;
  6. winning: most Sightings, then the lower seal time, then a replay; ending early.
- **Worked example:** Canada, Nepal, Switzerland and Kenya glide past. The grid holds Canada and Switzerland among Peru, Denmark and four others. Ana marks Canada and Peru, and seals at 12 s: one Sighting. Ben marks Canada and Switzerland at 20 s: two Sightings, and he leads.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Watch real flags glide past, quicker each Parade, then find the ones you saw among lookalikes. Three Processions; most Sightings wins, then the quicker seal.

  The card holds the mark limit, Seal, the seal-time tie-break, ending early, and the timings (8, 10 and 12 flags; 40 s, 50 s and 60 s to search).

## The Cavalcade

*The whole table watches the same flags glide past, quicker each Parade, then hunts for them among lookalikes. Most Sightings after three Processions takes first.*

Match type **Pageant**, played by **3 to 8 guests** at once in a Salon ([ADR 0002](../adr/0002-salon-beside-the-duel.md) makes it its own entry; it shares the Duel's code). Everything in [The Pageant](#the-pageant) holds except as below.

### Settings

The Pageant's: the same flags, Processions, Parades, grids, Search times and reveal.

### At the table

- Every guest plays every Procession at once. The Search ends at its deadline, or once every guest who is here has sealed; "Sealed · 3 of 5" counts guests who are here.
- **All three Processions are played;** the match never ends early.

### Absent guests and Leaving

- An absent guest keeps the marks they made; none is the worst result. A guest who drops in a Parade returns to the flag showing now.
- A guest who leaves is placed last, as the Soirée rules; from then on they are treated as absent with no marks, and left out of the sealed count.

### Ending and the Ranking

- **Ranking,** from the top: more Sightings; on equal Sightings, the lower total seal time; guests still level share the place. Guests who left are placed below everyone, as the Soirée rules. The Soirée turns the Ranking into points; The Cavalcade is never replayed.

### What each guest sees

As The Pageant, with every guest's Sightings in seat order. **Onlookers** see a neutral table with the same public view. The reveal lists every guest; in the unmasking, a tap on a mask switches whose marks the grids show.

### Screen

As The Pageant's, with every guest's mask and Sightings in a strip under the header, fitting eight guests on a 375 px phone.

### Think time and Explainer

- **Think time:** 90 s on first play in a Soirée, 30 s on later plays.
- **Explainer outline:** as The Pageant's, with Ana, Ben, Cleo and Dev, covering the Search waiting only for guests who are here, all three Processions played, and the Ranking by Sightings then seal time.
- **Worked example:** as The Pageant's, with Cleo marking Switzerland and Denmark at 9 s and Dev never sealing; Ben ranks first with two Sightings; Cleo and Ana have one each, and Cleo sealed quicker, so she is second and Ana third; Dev, with none, is last.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Watch real flags glide past with the whole table, then find the ones you saw among lookalikes. Three Processions; most Sightings wins, then the quicker seal.

  The card holds what The Pageant's does, plus the Ranking.

## The Murmur

*One guest keeps a Password and murmurs words near it; the house says how near, out loud for everyone. Name the Password in a sealed Hunch and you take Roses; keep it through three Veils and the Keeper does.*

Match type **Murmur**. A Salon match only, for **3 to 6 guests** (there is no Duel entry). Every guest is the **Keeper** once, in seat order; in each **Keeping** the other guests are **Listeners**.

### Settings

A Murmur match is data; a variant changes only these. The vocabulary, the Password bank and the Nearness table are data built offline.

| Setting | Value |
|---|---|
| Guests | 3 to 6 |
| Keepings | one per guest, in seat order from the first seat |
| Passwords dealt | 3, from the seed, out of the Password bank; none dealt twice in a match |
| Choosing | 10 s |
| Veils a Keeping | 3 at most |
| The bar | 95.0% Nearness |
| Murmurs a Veil | 6 at most |
| Search | 45 s a Veil |
| Hunches | 25 s, a sealed step |
| Reveal | 5 s: the words for 2 s, then the right Hunches for 3 s |
| Password shown at the Keeping's end | 4 s |
| Keeper's Roses | +1 / +2 / +3 for reaching the bar unnamed in Veil 1 / 2 / 3 |
| Listeners' Roses | 3 / 2 / 1 for a right Hunch in Veil 1 / 2 / 3 |

Worst case is about 75 s a Veil and 4 minutes a Keeping; most Keepings end sooner. Every number is for tuning in playtests.

### Words and Nearness

- **Vocabulary:** about 2,000–3,000 concrete nouns, each an English / Modern Standard Arabic pair that is one entry; a guest types and reads in their device language, so English and Arabic guests share a table. Typed Arabic is normalised (أ/إ/آ, ة/ه, ى/ي, no vowel marks).
- **Password bank:** about 300 entries, each with a banned list (its own forms, compounds, direct translations).
- **Nearness:** stored, never computed at play time: per Password, the vocabulary ranked by the mean of English and Arabic embedding similarity, shown as a percentage from rank (99.9% the nearest, 95.0% the 15th, about 40% the 300th, under 40% beyond). The table stays on the server; a match copies only its dealt Passwords' rows into its state ([ADR 0005](../adr/0005-murmur-copies-only-dealt-nearness-rows.md)). The English words come from `wordfreq` (CC BY-SA 4.0, credited).

### A Keeping

1. **Choosing.** The Keeper picks one of three dealt Passwords in 10 s; none picked is the first dealt.
2. **A Veil: the search.** For up to 45 s the Keeper makes Murmurs, up to 6, each public at once with its Nearness.
   - Refused, without using a Murmur: a word not in the vocabulary, the Password, a word on its banned list, a word already murmured this Keeping.
   - The first Murmur at or over the bar is the **Echo** and ends the search.
   - If 6 Murmurs or 45 s run out first, the nearest Murmur is the Echo and the Keeper scores nothing for this Veil. No Murmur at all: no Echo, nothing for the Keeper.
3. **A Veil: the Hunches** (a sealed step). Every Listener seals one word in 25 s; it is matched to the Password by vocabulary entry. The reveal has two beats: every Hunch turns up as a word, with no sign of which is right; 2 s later the right ones are marked and the Roses move.
4. **Scoring the Veil.** Every Listener who named the Password takes 3, 2 or 1 Roses and the Keeping ends. Otherwise a Keeper who reached the bar takes +1, +2 or +3 and the next Veil starts; one who missed it takes nothing. Roses taken are kept.
5. **The Keeping's end.** After a right Hunch or the third Veil, the Password is shown for 4 s; the next Keeper chooses.

### Absent guests, Leaving and worst results

- A Keeper absent at a search's start gets the Grace, then the search ends with no Murmur. Absent at choosing: the first Password dealt.
- A Listener who seals nothing has a wrong Hunch; the Hunches wait only for guests who are here.
- A guest who leaves is placed last, as the Soirée rules; leaving during one's own Keeping ends it with the Password shown and nobody scoring for it. They take no later Keeping and seal no Hunch.

### Ending and the Ranking

- The match ends once every guest still in has kept once.
- **Ranking,** from the top: more Roses; on equal Roses, more right Hunches; still level share the place. Guests who left are below everyone. The Murmur is never replayed.

### What each guest sees

- **The Keeper:** their three dealt choices while choosing, then their Password.
- **Everyone:** whose Keeping, which Veil, the clock, every Murmur and its Nearness as made, each Echo, the bar, every guest's Roses, the sealed count ("Sealed · 2 of 3", never who).
- **Hunches** stay sealed until the first beat (a Listener sees their own); whether one is right, only at the second. A Hunch is never shown a Nearness.
- **The Password** reaches Listeners and onlookers at the second beat when named, or at the Keeping's end. Choices not picked are never shown.

**Onlookers** see the public view. **Unmasking:** for each Keeper in seat order, their Password, every Murmur with its Nearness, each Echo, every Hunch, who took which Roses, and the Password's five nearest words.

### Screen

- **The Password card** beside the Keeper's mask: open for the Keeper, wax-sealed for everyone else until it is named or the Keeping ends.
- **The Ladder:** three rose stakes (❀+1, ❀+2, ❀+3; the current marked "now", one taken gold with ✓, one lost struck through with ✕); a trail of earlier Echoes, each with its Nearness and "over the bar" or "under the bar"; the current Veil's Murmurs nearest first, each with a bar as wide as its Nearness and the percentage written, the Echo alone above a gold thread "the bar · 95%", and dashed dots for the Murmurs left.
- **Hunches:** a two-column list of the Listeners, wax-sealed while sealing, words at the first beat, a right one gold with ✓, a rose and its Roses at the second.
- **Input:** an autocomplete field over the vocabulary, docked above **Murmur** or **Seal Hunch**. While the keyboard is up the Ladder reflows to stay visible: the one exception to "nothing scrolls".
- Never hue alone: every Nearness written, stakes and Hunches marked with ✓ or ✕. Nothing copies the TV round that inspired the mechanics: no side-by-side Veil columns, percentage bands or answer cards over the guests.

### Think time and Explainer

- **Think time:** 90 s on first play in a Soirée, 30 s on later plays.
- **Explainer outline,** with Ana, Ben, Cleo and Dev:
  1. the Keeper and the three sealed cards;
  2. Murmurs and Nearness, the percentage written;
  3. the bar at 95% and the Echo;
  4. sealed Hunches and the two-beat reveal;
  5. three Veils and the Roses (Listeners 3/2/1, the Keeper +1/+2/+3); missing the bar scores the Keeper nothing;
  6. every guest keeps once; most Roses wins, then right Hunches.
- **Worked example:** Ana keeps *honey*. Her Murmur *bee* is 92.4%, under the bar; *hive* is 96.8%, the Echo. Ben seals *wax*, Cleo *sugar*, Dev *nectar*: nobody named it, so Ana takes +1. In the second Veil *jar* is the Echo at 95.6%; Ben seals *honey* and takes 2 Roses, and Ana's Keeping ends.
- **Rules card:** structured sections (Goal, How it plays, Winning, Key limits), with no worked example. Its summary:

  > Keep your Password through three Veils, or name another Keeper's in a sealed Hunch. Every Murmur shows how near it is; the first to reach 95% is the Echo.

  The card holds the bar, 6 Murmurs and 45 s a Veil, 25 s for Hunches, the Roses, the refusals and the Ranking.
