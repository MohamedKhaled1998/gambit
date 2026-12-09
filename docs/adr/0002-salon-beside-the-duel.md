# The Salon is a second kind of game beside the Duel, in the same app

Games for three to eight guests (such as Sniper Hold'em and Time Auction) are played in a **Salon**, a second kind of game in Two-Faced beside the one-on-one **Duel**. The Host picks Duel or Salon when creating the game, and it never changes after that. Both kinds share the Invitation code, Foyer, masks, Gallery and onlookers, Narrator, Prelude, think time, the Durable Object and the engine's `apply`/`viewFor`/`nextDeadline` seams. The Duel's series, its match-type interface and the Cipher, Weave and Quadrille stay unchanged. Each match belongs to one kind; a game playable both ways is two library entries, which may share match-type code.

We chose this because the code audit (`docs/research/two-guest-assumptions.md` on `research/two-guest-assumptions`) found the two-guest assumption deep exactly where the Duel lives, and absent from everything around it. The existing match types are two-guest by rule (each guest guesses "the other's" secret, turns alternate, the board has two mirrored sides). Meanwhile the seats, reconnects, `GameState.guests` and the outer `viewFor` already work for any number of guests.

## Considered options

- **Grow Two-Faced to N guests** (one kind of game, 2–8 seats). Rejected: every existing match would need a guest count it allows, and the series rules would have to be rewritten for N guests and lose their one-on-one sharpness. Those rules include Leaving handing the series to "the opponent", "1 of 2 ready", the series score and the rival-above/you-below layout.
- **A separate game** (its own app, Durable Object class and client). Rejected: it duplicates the Foyer, masks, Narrator, Prelude, onlookers and Gallery that are already built and count-free, or forces them into a shared package before a second game exists.

## Consequences

- The match-type interface splits by kind: Duel match types keep `start(def, [GuestId, GuestId], …)` and a winner-or-tie result, and Salon match types get their own interface for three to eight guests (amended by [ADR 0004](0004-one-match-type-interface-ending-in-a-ranking.md): one interface serves both kinds, ending in a Ranking). Neither kind's matches are drawn by the other.
- A Salon's contest is a **Soirée**, not a series, and needs its own rules for scoring, ending, ready counters, Leaving, Rematch and One more. Those are decided in their own design tickets, not inherited from the series.
- `GUESTS_PER_GAME` stops being one constant: the seat count follows the kind of game, fixed at creation.
- Switching kind means creating a new game: an Invitation code always means one kind.
