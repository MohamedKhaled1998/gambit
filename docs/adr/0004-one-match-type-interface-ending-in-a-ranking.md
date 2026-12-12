# One match-type interface serves both kinds of game, and every match ends in a Ranking

Duel and Salon match types share one interface. `start(def, guests, seed, at)` takes the match's guests as a list in seat order. `result(state)` returns a **Ranking**: places from the top, each a non-empty group of guests (`GuestId[][]`), or null while the match runs. A Duel win is `[[winner], [other]]` and a Duel tie is `[[a, b]]`. The kind of game, not the match type, decides what a Ranking means: the series replays a shared first place, and the Soirée turns places into points. The interface also gains `presence(state, guest, here, now)`, so a match can apply the Grace and let sealed steps wait only for present guests, and `leave(state, guest, now)`, for a match's own Leaving rule such as the Masked Table's Gift.

Only three mechanics become shared engine pieces, each already needed by two or more match types: the **Ranking** (its type, and building one from scores and tie-breaks), the **sealed step** (every guest still in acts at once, waiting only for present guests, revealed together, with absent guests given the worst result) and **turn order** (seat-order rotation, skipping guests no longer in, the turn deadline and the Grace). Everything else stays inside its match type: seeded decks beyond `shuffle`, hand evaluation, chips and betting, the Vigil's hidden Candle and server-timed holds.

We chose this because ADR 0002 lets one game be two library entries that share match-type code, and the Masked Hand and the Masked Table already do. With an interface per kind, that one match type would need two adapters, and the game would have two registries and two paths from a match's end into the contest. A Ranking covers both a Duel's win-or-tie and a Salon's shared places. We share a mechanic only once two match types use it, because a seam with one user is a guess.

## Considered options

- **An interface per kind**, as ADR 0002's Consequences first said: the Duel interface unchanged, a new Salon interface for 3 to 8 guests. Rejected because of the MaskedHand double adapter and the duplicated registry and settle path.
- **A Ranking as a place number per guest**, or a strict order with a separate list of ties. Rejected: a list of places makes shared places explicit and can't encode gaps.
- **A read-only `absent` set passed to every `apply` and `tick`** instead of a presence event. Rejected: a guest who drops mid-turn must have their turn cut to the Grace at once, and recording the event in the match's state keeps replays exact.
- **Shared chips and betting, decks, time banks or hidden counters.** Rejected for now. Betting has one user (MaskedHand) until Equation Hi-Low is designed, when it is lifted out of MaskedHand. Decks share nothing beyond `shuffle`. The Candle has one user. Hidden counters are a number in private state, which the leak tests already cover.

## Consequences

- This amends ADR 0002's "the match-type interface splits by kind".
- The Cipher, Weave and Quadrille move to the new signature mechanically: each still plays exactly two guests, returns a two-place Ranking, and treats `presence` and `leave` as no-ops (a Duel has no Grace, and Leaving ends the series before the match sees it). Their rules don't change, and their internals move onto the shared pieces only when a later change touches them.
- The game's one path from a match's end (`settle`) reads a Ranking for both kinds.
- The leak property becomes: for any two different guests X and Y, changing only X's private data never changes Y's view, and changing anyone's private data never changes an onlooker's view. The library entry check runs one simulated run at every guest count an entry allows.

## Note (2026-12-12): betting's second user is The Brim

The Brim ([spec 14](../specs/14-the-brim.md)) is the second match type to bet with chips, ahead of the Equation Hi-Low this ADR expected. As planned here, betting is lifted out of MaskedHand into a shared engine piece that both match types use, beside the sealed step and turn order. The rule for sharing is unchanged: a mechanic becomes shared once two match types use it, and this decision stands as written.
