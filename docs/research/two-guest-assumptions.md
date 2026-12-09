# Where the engine, server and client assume exactly two guests

Research for the ClickUp ticket "Where do the engine, server and client assume exactly two guests?" (task `123u8tyu7xt`). It feeds the decision on how a multi-guest mode (3–8 guests) could sit beside the unchanged one-on-one series. It reports facts and seams only; it decides no design.

Source: the codebase at `a28368d` (main), plus `GLOSSARY.md`, `docs/design/game-design.md`, `docs/design/match-library.md` and ADR 0001. Every claim cites `path:line`.

## Depth scale

- **Constant**: the number 2 lives in one named value; changing it is a one-line edit, though callers may not cope.
- **Literal**: a bare `2`, `[0, 1]`, `"of 2"` or similar, not tied to the constant.
- **Type**: the shape of data is a pair (`[GuestId, GuestId]`, `[number, number]`, `"ana" | "ben"`), so more guests don't type-check.
- **Flow**: the logic is "the other guest" (`find(g => g !== me)`), "a wins / b wins", alternation between two, or mirrored sides; more guests need new rules, not a bigger number.

## Summary

| Area | Deepest assumption | Depth |
|---|---|---|
| Design docs and glossary | "exactly two", "opponent", "the other guest", "1 of 2 ready" throughout | Flow (the rules themselves) |
| Seat model (`GameState.guests`) | `guests: GuestRecord[]` capped by `GUESTS_PER_GAME = 2` | Constant |
| Start | `hasBothGuests` = `length === GUESTS_PER_GAME`; rejection text "need exactly 2 guests to start" | Constant + literal |
| Ready counters | intro, rematch and One more count to `GUESTS_PER_GAME`; the break counts present guests; Cipher counts `guests.length`; Quadrille Routine `=== 2` | Mixed: constant, generic, literal |
| Match-type interface | `start(def, guests: readonly [GuestId, GuestId], …)`; `MatchResult = { winner } \| { tie }` | Type |
| The three match types | pair-typed state, "the other guest", a-vs-b win checks, mirrored boards | Flow |
| Ranking | glossary term with no code; the code's result is one winner or a tie | Type (absent) |
| Series scoring | `wins` built from `guests[0]` and `guests[1]`; first to `MATCHES_TO_WIN` | Flow-light (generic record, pair-built) |
| Leaving | the forfeiter's single "other" wins the series at once | Flow |
| `viewFor` | generic over the seat list; match views are you-vs-opponent; onlookers see from `guests[0]` | Type + flow (in match types) |
| Durable Object seats and reconnects | none: seats, tokens, presence, take-over are per id, count-free | None |
| Client screens | `pairOf` me/them, "1 of 2" literals, two pips, "Your opponent wins", rival above / you below | Flow (layout) + literals |
| Prelude worked examples | Ana and Ben as types and data | Type |
| Tests | leak harness picks two guests from 2–3 joiners; library check is "one simulated two-guest run" | Flow |

## Design docs and glossary

The rule is stated, not incidental:

- "Guests: exactly two, plus up to 20 onlookers." `docs/design/game-design.md:9`. "Two-Faced is a one-on-one game … Two guests join a Foyer" `game-design.md:3`.
- Start is enabled "only when exactly two guests are in the Foyer" `game-design.md:20`.
- Ready counters: "Any phase that waits on both guests … a guest sees '1 of 2 ready'" `game-design.md:57`; think time repeats it `game-design.md:64`.
- Leaving: "their opponent wins it at once" `game-design.md:52`.
- Every match ends "in a strict ranking: a win for one guest, or a tie that is replayed" `game-design.md:53`; Ranking is defined as "the strict order of a match's guests, with no ties" `GLOSSARY.md:89-91`. This is the one place the vocabulary already speaks of an *order* of guests rather than a winner.
- Layout: "the rival above the stage and you below it" `game-design.md:87`; iPad landscape "puts the stage's two halves side by side" `game-design.md:91`.
- Leak property: "changing only the opponent's private data never changes a guest's view" `game-design.md:109`.
- Library entry check: "one simulated two-guest run" `game-design.md:114`, `docs/design/match-library.md:19`.
- Each match type is pairwise by rule: the Cipher "guess each other's secret", "Two guests" `match-library.md:29,91`, as are the Weave and Quadrille `match-library.md:99,157`; Weave Knot is answered by "the other guest" `GLOSSARY.md:143-145`, `match-library.md:129`; Quadrille's second guest's start is "the first's turned half a circle" `match-library.md:162`, and Crown/Throne are defined against "the other guest's Throne" `GLOSSARY.md:153-163`.
- Glossary entries Series, Rematch, Leaving are worded as pairs: "between the same two guests" `GLOSSARY.md:46`, "the same opponent" `GLOSSARY.md:70`, "their opponent wins at once" `GLOSSARY.md:78`. `GLOSSARY.md:3` opens "A one-on-one party game".
- ADR 0001 is count-free: one Durable Object per game, `viewFor(state, guest)` per guest `docs/adr/0001-durable-objects-over-colyseus.md:1-17`.

## Shared types (`src/shared/types.ts`)

- **Constant:** `GUESTS_PER_GAME = 2`, documented "A game takes exactly two guests" `src/shared/types.ts:25-26`. `MATCHES_TO_WIN = 2` `types.ts:315` (a series rule, not a guest count, but the client also hard-codes it, see below).
- **Seat list is already a list:** `GameState.guests: GuestRecord[]` `types.ts:330`; `onlookers` separate `types.ts:332`; `absent: GuestId[]` `types.ts:336`. Nothing in `GameState` is a pair.
- **Series is a record:** `Series.wins: Record<GuestId, number>`, `rematch`, `breakReady`, `oneMore.accepted` as `GuestId[]`, `winner` and `forfeitedBy` single ids `types.ts:289-310`. Comment says "between the two guests" `types.ts:288`.
- **Result is binary:** `MatchResult = { winner: GuestId } | { tie: true }` `types.ts:268`; `SeriesResult.winner` single id `types.ts:283-286`. No ranking/order type exists (grep for "ranking" in `src` finds nothing).
- **Views count "of two" only in comments:** `SeriesView.rematchReady` "how many of the two guests" `types.ts:461`; `OneMoreView.accepted` `types.ts:472`; `CipherView.ready` "1 of 2 ready" `types.ts:512`; `IntroView.ready` `types.ts:615`; break `ready` `types.ts:696`. The fields are numbers; the denominator 2 is the client's.
- **Match views are pairwise by field name:** `CipherView.opponentSecret`, `opponentGuessed`, `turns: { mine; theirs }[]` `types.ts:509,519,523`; `CipherUnmasking.secrets/closest` are records `types.ts:649,653`. Weave/Quadrille views use `Record<GuestId, …>` for `points`, `thrones`, `taken`, `routines` `types.ts:540-558,583` (shape-generic) but `unravel: { caller; prover }` `types.ts:593` and single `mover`, `first`, `reorderer`, `penalty` are two-party turn concepts.
- **Ana and Ben as types:** `PRELUDE_GUESTS` is two records `types.ts:48-51`; `QuadrillePicture` uses `owner: "ana" | "ben"`, `points?: [number, number]` `types.ts:71,88,91`; `WeavePicture.mover?: "ana" | "ben"`, `points?: [number, number]` `types.ts:100,106`; `CipherDef.example` has `anaSecret/benSecret/anaGuess/benGuess` `types.ts:153`; `QuadrilleDef.example` `types.ts:236`; `PreludeView.example.turn: { mine; theirs }` `types.ts:606`.
- **Rejection text:** `"need exactly 2 guests to start"` `types.ts:410`.
- **Actions:** `chooseFirst` with `first: "me" | "you"` `types.ts:364` assumes one other guest. `leave` documented "the opponent wins at once" `types.ts:390`. All other actions name only the acting guest.

## Rules engine (`src/engine/game.ts`)

### Seat model and Foyer

- `join` rejects "no seat is free" at `guests.length >= GUESTS_PER_GAME` `src/engine/game.ts:117`; `switchRole` to play the same `game.ts:134`. **Constant.**
- `hasBothGuests = guests.length === GUESTS_PER_GAME` `game.ts:241`, used by `start` `game.ts:169` and the Foyer's `canStart` `game.ts:433`. **Constant** (exact equality, not a minimum).
- Host, remove guest, series length and allowed matches are count-free `game.ts:143-164`.
- Masks: `drawMask` keeps colour/shape distinct, "24 guests' worth" `src/engine/masks.ts:27-28`; enough for 8 guests plus 16 onlookers, but not 8 guests plus the 20 onlookers `MAX_ONLOOKERS` allows `types.ts:29` (already true today: 2 + 20 = 22 ≤ 24).

### Ready counters (inconsistent today)

- Prelude skip and think time: `acted.length < GUESTS_PER_GAME` `game.ts:312`. **Constant.**
- Rematch: `rematch.length < GUESTS_PER_GAME` `game.ts:80`. **Constant.**
- One more: `accepted.length < GUESTS_PER_GAME` `game.ts:97`. **Constant.**
- Break: generic, "every guest who is here" `present.every(...)` `game.ts:208-215`, so absent guests never hold it up. **None.** (The other counters wait for all seats, absent or not, until the deadline.)
- Cipher secret and turn: `submitted.length === guests.length`, `guests.every(...)` `src/engine/cipher/cipher.ts:130,141`. **Generic over the pair.**
- Quadrille Routine: `ready.length === 2` `src/engine/quadrille/quadrille.ts:106`. **Literal.**

### Series scoring

- `startSeries` builds `wins` from `state.guests[0]` and `state.guests[1]` `game.ts:250`; `startOneMore` destructures `[a, b] = state.guests` `game.ts:257-258`. **Flow-light**: a two-key record literal, otherwise generic.
- `finishMatch` takes one `winner`, increments `wins[winner]`, ends at `MATCHES_TO_WIN` or on a single match `game.ts:342-352`. Generic in count, but binary in result: it only knows a winner.
- `settle` reads `type.result()`: a tie re-opens the intro; a win goes to `finishMatch` `game.ts:329-339`. This is where a ranking (rather than a winner) would have to be consumed.
- Match draw, Prelude/think time, `taught`/`played` are count-free `game.ts:271-296`.

### Leaving

- `leave` picks `other = state.guests.find((g) => g.id !== action.guest)!` and ends the series with that guest as winner `game.ts:69-74`. **Flow**: with three or more guests "the other" is ambiguous, and ending the whole series on one departure is a two-guest rule (`game-design.md:52`).
- `end()` stores one `winner` and one `forfeitedBy` `game.ts:355-367`.

### Handing guests to a match type

- `advanceIntro` calls `type.start(def, [state.guests[0]!.id, state.guests[1]!.id], …)` `game.ts:324`. **Type + flow**: exactly the first two seats are passed; a third seat would silently not play.

### `viewFor`

- The game-level `viewFor` maps the whole seat list into `guests: PublicGuest[]` and the series into a view `game.ts:389-439`. It is count-free; the only "two" is `canStart` via `hasBothGuests` `game.ts:433`.
- The match part is delegated: `matchOf(...).type.viewFor(state.match.state, guest)` `game.ts:407`, and the unmasking is the match type's `viewFor` of the finished state `game.ts:442-448` (the `MatchType.unmasking()` method `src/engine/match-type.ts:22` is not called from `game.ts`).
- Prelude views build Ana-vs-Ben examples `game.ts:450-482` (`anaSecret`, `benSecret`, `mine/theirs`).

## Match-type interface (`src/engine/match-type.ts`)

- `start(def, guests: readonly [GuestId, GuestId], seed, at)` `src/engine/match-type.ts:13`. **Type**: the tuple is the narrowest point of the whole engine.
- `apply(state, action, guest, now)`, `tick`, `nextDeadline`, `viewFor(state, guest)` `match-type.ts:15-20` are per-guest and count-free.
- `result(state): MatchResult | null` `match-type.ts:24`: one winner or a tie. **Type.**
- `MATCH_TYPES` is a registry by `def.type` `match-type.ts:28-32`; a new match type plugs in here without touching the series code. **Seam.**

## The three match types

All three store `guests: [GuestId, GuestId]` and are two-party by rule, not just by type.

- **Cipher** `src/engine/cipher/cipher.ts`
  - State `guests: [GuestId, GuestId]` `cipher.ts:9`; secrets/current seeded from `guests[0]`, `guests[1]` `cipher.ts:34,37,151`.
  - Each guest guesses "the other's" secret; `endTurn` checks `exact(a, b)` and `exact(b, a)` and decides win/tie `cipher.ts:155-171`. **Flow.**
  - `viewFor`: `other = guests.find(g => g !== guest)`; onlookers see "from the first guest's side" by substituting `guests[0]` `cipher.ts:69-93`. **Flow.**
  - `unmasking` destructures `[a, b]` `cipher.ts:97-116`.
- **Weave** `src/engine/weave/weave.ts`
  - `guests: [GuestId, GuestId]` `weave.ts:9`; points from `guests[0..1]`, coin toss `guests[toss as 0 | 1]` `weave.ts:49-59`.
  - Alternating turns: next mover is `guests.find(g => g !== guest)` `weave.ts:189,215`; Knot's prover is "the other" `weave.ts:231`; the round loser's opponent scores `weave.ts:165-167`. **Flow.**
- **Quadrille** `src/engine/quadrille/quadrille.ts`
  - `guests: [GuestId, GuestId]` `quadrille.ts:9`; `otherOf` helper `quadrille.ts:52`; every per-guest record built from `[a, b]` `quadrille.ts:66-75,312-326`.
  - Two mirrored sides: `throneOf(def, side: 0 | 1)` and `startPieces(def, guests: readonly [GuestId, GuestId])` place the second side "turned half a circle" `quadrille.ts:220-244`; win by reaching the foe's Throne `quadrille.ts:285-287`.
  - Alternation, penalty move by the other, re-order order, cycle cap comparing `count(a)` vs `count(b)` `quadrille.ts:130-132,292-306,333-354`. **Flow.**
  - Routine ready `=== 2` `quadrille.ts:106`. **Literal.**
- **Preludes:** `src/engine/weave/prelude.ts` and `src/engine/quadrille/prelude.ts` replay Ana-vs-Ben worked examples on the real rules (`quadrille/prelude.ts:6-16`).

## Durable Object seats and reconnects (`src/server`)

No two-guest assumption. The server is the thin shell ADR 0001 describes.

- Seats are a `seats (guest, token_hash)` table keyed by guest id `src/server/game-server.ts:42,63-65`; `isSeated` checks guests or onlookers by id `game-server.ts:27`.
- Reconnect by token, second-tab take-over, presence sync and `absent` are per connection and per id `game-server.ts:100-145`.
- `join` passes the engine's rejection through and maps "no seat is free" / "doors are closed" to `CLOSE_WATCH_ONLY` `game-server.ts:161-171`; the count itself lives in the engine.
- `sendViews` sends `viewFor(state, guest)` to every connection, hashed `game-server.ts:249-260`; `dropRemovedSeats` diffs the seat list `game-server.ts:237-246`; repeated action ids are deduplicated per guest `game-server.ts:183-184`.
- `create.ts` and `worker.ts` are count-free `src/server/create.ts:1-20`, `src/server/worker.ts:1-17`.
- The only pair in the server is incidental: `result.state.guests[0]!.name` for the Host's own join log `game-server.ts:84`.

## Client screens (`src/client`)

The client draws a duel: "me" and "them".

- **Entrance and Foyer:** "A masquerade for two" `src/client/entrance.tsx:21`; "Both seats are taken" `entrance.tsx:58-63`; empty seats as `GUESTS_PER_GAME - seats` with "Waiting for the other guest…" and "{seats} of {GUESTS_PER_GAME} seats taken" `entrance.tsx:115-136`. **Constant**, but copy says "the other guest".
- **Pair helpers:** `Pair = { me; them }` and `pairOf` (`them = guests.find(g => g.id !== me.id)`) `src/client/screens.tsx:79-80,475-480`; `viewpoint` puts onlookers on `guests[0]` `screens.tsx:483-486`; `seriesScore` is `"{mine} – {theirs}"` `screens.tsx:393-396`, shown in the shell header `screens.tsx:530`, end screen `screens.tsx:414` and break `screens.tsx:460`. **Flow.**
- **Ready counters as literals:** "of 2" on Seal my secret and Submit guess `screens.tsx:149,163,165,240`, Skip the Prelude / I'm ready `screens.tsx:305,308`, Rematch `screens.tsx:425`, One more `screens.tsx:444`, break Ready `screens.tsx:467`, Quadrille Routine Ready and status `src/client/quadrille.tsx:74,198`. **Literal**, not `GUESTS_PER_GAME`.
- **Series pips:** two pips `[0, 1]` and "of 2 matches" `screens.tsx:91-92` (that is `MATCHES_TO_WIN`, hard-coded).
- **Leave confirmation:** "Your opponent wins at once." `screens.tsx:328`; end-screen kickers "the series goes to the other guest / to you" `screens.tsx:403-407`.
- **Cipher boards:** the rival's guesses on top, yours below `src/client/style.css:287`; "{them}'s guess", "{them}'s secret" `screens.tsx:203-213`.
- **Weave:** score `you – the other` `src/client/weave.tsx:167`; otherwise draws `mover`/`chooser` by id `weave.tsx:129,213`.
- **Quadrille:** `foe = guests.find(g => g.id !== you)` `quadrille.tsx:118`; your side at the bottom by turning the board when your Throne is row 0 `quadrille.tsx:130-132`; rival's Routine above `style.css:309`.
- **Shell:** header holds one score string `src/client/shell.tsx:14-24`; layout is rival above / you below per `game-design.md:87`.
- **Connection** (`src/client/connection.ts`, `main.tsx`) stores one seat token per browser and is count-free.

## Tests that encode two

- Leak harness: joins 2–3 guests but only starts with two, and the property picks an observer `a` and a different guest `b` `test/engine/leak-harness.ts:50-95`; the design states it as "the opponent's private data" `game-design.md:109`.
- Library check "plays one simulated two-guest run to a win or a tie" `test/engine/library.test.ts:11,72`.
- Onlooker test "never counts an onlooker in '1 of 2 ready'" `test/engine/onlooker-view.test.ts:20`.

## Seams

Places where a multi-guest mode could attach without disturbing the one-on-one series, as the code stands. These are observations, not a recommendation.

1. **`GameState.guests` is already a list**, and the Durable Object, seats, reconnects, presence, Gallery and `viewFor`'s outer shell are count-free. The server needs no change for more seats.
2. **`GUESTS_PER_GAME` is the single count** for seats, start, Prelude/think time, rematch and One more `game.ts:80,97,117,134,241,312`. Making it per-game (a mode or seat count in state) would move these together. Exceptions to gather first: `quadrille.ts:106` (`=== 2`) and every client "of 2" literal.
3. **The break's "every present guest" rule** `game.ts:208-215` is already count-free and is a ready-counter pattern that would work for any number.
4. **`MATCH_TYPES` registry by `def.type`** `match-type.ts:28-32`: a multi-guest match type could be registered beside the pairwise ones. The blockers are in the interface: `start`'s `[GuestId, GuestId]` tuple and `result`'s single `winner`.
5. **`settle` → `finishMatch`** `game.ts:329-352` is the one place a match's outcome enters the series. It is where a Ranking (the glossary's "strict order", `GLOSSARY.md:89-91`) rather than a winner would be consumed, and where series scoring for many guests would differ.
6. **`advanceIntro`'s `[guests[0], guests[1]]`** `game.ts:324` is the one call that hands guests to a match.
7. **`leave`** `game.ts:69-74` and `end()` are the one place a departure decides the series.
8. **Client:** `pairOf`/`viewpoint`/`seriesScore` `screens.tsx:393-396,475-486` and `QuadrilleScreen`'s `foe` `quadrille.tsx:118` concentrate the "me vs them" drawing; the "of 2" literals are scattered across `screens.tsx` and `quadrille.tsx`.

## Not seams (deep, pairwise by rule)

- The Cipher, Weave and Quadrille rules themselves: guessing *the other's* secret, alternating turns and Knot/Unravelling between two, two mirrored sides of one board. Their states, views and unmaskings are written against "the other guest" throughout. Fitting them to 3–8 guests would be new rules, not new numbers.
- The Prelude worked examples are Ana vs Ben in types and data (`types.ts:48-51,71-106,153,236`), so every existing match's teaching is two-party.
- The one-on-one series rules in the design docs ("exactly two", Leaving hands the series to the opponent, "1 of 2 ready", rival above / you below).

## Open questions for the design decision

These are gaps the sources leave, not answers:

- The glossary defines Ranking as a strict order of a match's guests, but no code holds one; is a multi-guest match's outcome a full order, a winner, or something else?
- Should multi-guest ready counters wait for all seats (as intro, rematch, One more do) or only present guests (as the break does)?
- What does Leaving do when more than one guest remains?
- Does onlooker viewpoint ("from the first guest's side", `cipher.ts:71-73`, `screens.tsx:483-486`) have a meaning with many guests?
