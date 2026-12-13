# Two-Faced: game design document

Two-Faced is a one-on-one game, set at a masquerade. Two guests join a Foyer and play a **series**: the best of three **matches**, or a single match, as the Host chooses, with a 30-second **break** between matches that opens on the **unmasking** of the one just played. **Onlookers** can join to watch, before the start or during the series. Each match is taught by a short narrated Explainer video the first time it is played in a series or Soirée, then given think time.

The spec is [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Terms follow [`GLOSSARY.md`](../../GLOSSARY.md); match specs are in [`match-library.md`](match-library.md); the server choice is [ADR 0001](../adr/0001-durable-objects-over-colyseus.md). "Gambit" is the repo codename only.

## At a glance

- **Guests:** exactly two, plus up to 20 onlookers. English only.
- **Devices:** phones (portrait) and iPads (portrait and landscape). Larger screens work but aren't designed for.
- **Joining:** a web link, a five-letter Invitation code and a display name. No install, no account.
- **Winning:** win the series: two matches before your opponent in a best of three, or the one match in a single match. In a Salon, score the most points over the Soirée.
- **Mood:** a masquerade, playful and wry. A match's mechanics may be inspired by other games, but its name, Explainer script, layout, art and look are always our own.
- **Library:** more matches can be added later, each with its own Explainer, Rules card and think time. This document holds the rules of the series; each match's rules are in [`match-library.md`](match-library.md).

## Joining, the Host and in-person play

- **Foyer:** the Host creates a game from the web link and gets an **Invitation code** (5 letters, no look-alikes). Anyone joins by opening the link and typing the code and a display name, choosing **Play** or **Watch**, and is given a mask. Once both seats are taken, or the doors have closed, Watch is the only choice; once 20 onlookers are in, the game is full.
- **Series length and allowed matches:** in the Foyer the Host chooses **Best of three** (the default) or **Single match**, and ticks the allowed matches from the library (all by default, at least one). Both guests and the Gallery see the choice as it changes.
- **Start:** the Host's start button is enabled only when exactly two guests are in the Foyer; onlookers don't count. Starting closes the doors to guests; onlookers can still come in.
- **Host:** the guest who created the game. Powers: choose the series length (in a Salon, the Soirée length) and allowed matches, remove a guest from the Foyer before the start, start, show a re-join link, pick the match for One more, end the game early. Nothing touches play, and the Host has no power over onlookers. Ending early shows the end screen with no series winner.
- **In person:** each guest and onlooker has a switch, "I'm with the Host in person", in the Foyer and in the menu. It starts off for guests and on for onlookers. With it on, that guest's phone plays no music and no narration and plays cues at about 40%, and shows captions; the Host's phone is the speaker.
- **Language:** the game is in English or Modern Standard Arabic (العربية), per device. A guest or onlooker switches their **device language** on Home, in the Foyer and in any menu; it is saved on that device, and Arabic mirrors the layout right to left. It sets their UI, Rules cards and captions, and never changes what anyone else sees. The Cipher's equations stay left to right with Western digits (0-9) in both languages.
- **Room language:** the game also has one **room language**, English or Arabic: the language the Host's phone speaks the Explainers in. It starts as the Host's device language when the game is created, and everyone can see it. Only the Host changes it, in the Foyer, during think time, a match, the break, and while paused, not once the game has ended.
- **Explainer audio and captions:** the Host's phone plays the voiceover in the room language, with captions in the Host's device language. An in-person guest or onlooker stays muted, with captions in their own device language, whatever the room language. A remote guest hears the voiceover and reads the captions in their own device language. If an Arabic voiceover track isn't available, that phone plays the English audio with its captions still in the chosen language.
- **Masks:** guests and onlookers are their masks on every screen.

### Onlookers

- **What they see:** only what both guests can see: the public view of the match, never a secret, a pending guess, pending Threads or a Routine before its reveal. They see everything at the unmasking.
- **What they do:** nothing that touches play. They see the Explainer and think time but can't skip them and don't count in any ready counter. They can't tap Rematch or One more.
- **Seats:** in the Foyer only, an onlooker can take a free seat (switching to Play) and a guest can switch to Watch. Once the doors close, seats are fixed.
- **The Gallery:** the onlookers' masks show in the Foyer and, as a small strip, in the guests' menu; never in the play area.
- **Reconnecting:** an onlooker gets a token like a guest's seat token; reopening the link returns them to the Gallery.
- **Staying:** onlookers stay through Rematch and One more.

## Seats and reconnecting

- **Seats:** joining issues a seat token kept in the browser. Reopening the link returns the guest to their seat. A second tab takes over the seat and closes the old tab's connection, so a guest never has two copies. A lost token is a lost seat unless the Host shows a re-join link.
- **Dropouts keep their seat.** The clock never waits for anyone. A guest who is away gets the worst result of each step, and their opponent sees a "disconnected" marker. Nobody, and no timer, declares them gone.
- **New versions:** a client that sees a new build id reloads itself.

## Salon seats and the clock

A **Salon** ([ADR 0002](../adr/0002-salon-beside-the-duel.md)) is played by three to eight guests. Everything in [Joining](#joining-the-host-and-in-person-play), [Onlookers](#onlookers) and [Seats and reconnecting](#seats-and-reconnecting) holds for it too, except as below. A Duel is unchanged. How a Soirée is scored and ended, and what Leaving, the break, Rematch and One more do in it, are in [The Soirée](#the-soirée).

- **Seats:** up to eight guests can take a seat in the Foyer; once eight are in, or the doors have closed, Watch is the only choice. There is no seat-count setting: the Soirée's seats are the guests in the Foyer when the Host starts it, fixed from then on.
- **Start:** the Host's start button is enabled once three or more guests are in the Foyer and at least one allowed match fits that many guests; onlookers don't count. Otherwise it stays disabled with its reason. Starting closes the doors to guests, as in a Duel; onlookers can still come in.
- **Matches that narrow the range:** a Salon match may allow fewer guest counts than three to eight (four to six, say). The Foyer marks an allowed match that doesn't fit the guests present ("needs 4–6 guests"), and the Soirée never draws a match that doesn't fit its guests. The Host's ticks stay as they chose.
- **Seat order:** when the doors close, the guests' order around the table is drawn from the seed, and it stays fixed for the whole Soirée. Matches that go in turn follow it (each match decides who goes first); every screen lists guests in it.
- **Dropouts keep their seat,** as in a Duel: nobody, no timer and no vote declares an absent guest gone, and the Host has no power to remove one once the doors have closed. Every guest and the Gallery see a "disconnected" marker on an absent guest. An absent guest never lowers the guest count.
- **Steps everyone acts in at once** (the Explainer skip, think time, sealed actions such as bids or Accusations, and any Soirée-wide ready step) end once every guest who is here has acted, or at the deadline, whichever comes first: an absent guest never holds them up, as with the break. An absent guest who hasn't acted when the step closes gets its worst result. The ready counter counts present guests only ("2 of 5 ready"). If nobody is here, the step runs to its deadline.
- **Steps one guest takes in turn** (a bet, a move): if the guest whose turn it is is absent, they get a grace of 5 seconds, the same in every Salon match; if they're still absent when it ends, the turn takes its worst result at once and play moves on. A guest who is here has the turn's full time.
- **Worst results are named per match:** every Salon library entry names the worst result of each of its steps (fold, sit out, an empty row…).
- **The minimum to continue:** if fewer guests remain in the Soirée than three, or than every allowed match allows, the match in play is finished first, with the guest who is no longer in it taking the worst result of each of their steps; then the Soirée ends.
- **Onlookers' view:** onlookers see a neutral table: every seat shown alike, in seat order, with no seat in the "you" place. They see only what every guest can see.
- **Masks:** the mask set grows so that eight guests and 20 onlookers can all wear distinct masks (at least 28 colour-and-shape pairs); the onlooker limit stays 20.

## The series

- **Best of three.** The first guest to win two matches wins the series.
- **Single match.** A series of one match; its winner wins the series.
- **Drawing matches.** Each match is drawn at random from the allowed matches, without repeating a match until every allowed match has been played in the series. With one allowed match, every match is that one: its Explainer plays only the first time, and later plays get the later-play think time.
- **Ties.** A match that ends in a tie is replayed with fresh setup, and doesn't count toward the best of three. A replay skips the Explainer and uses the later-play think time. This holds for a single match too.
- **Unmasking.** When a match ends, its final state is revealed to both guests and the Gallery: both Cipher secrets with the winning turn, the final Weave board, the winning Quadrille move and final position.
- **Break.** After a match won mid-series, a 30-second break opens on the unmasking, then shows the series score and the next match. It ends early once both guests have tapped Ready.
- **End screen.** It opens on the last match's unmasking, names the series winner and shows each match's result. Three buttons: **Rematch**, **One more** and **Leave**.
  - **Rematch** starts a new series with the same opponent, series length and allowed matches once both guests have tapped it.
  - **One more** lets the Host pick any one match from the library, matches not yet played in the series listed first; it starts as a single-match series once both guests have tapped it, and never changes the series that ended. Its own end screen offers the same three buttons.
  - **Leave** takes the guest out of the game.
- **Leaving.** During a series, a guest can leave with a button behind a confirmation. Leaving forfeits the series: their opponent wins it at once, and the end screen shows it. Only the guest can leave; an absent guest never forfeits.
- **Every match ends in a strict ranking:** a win for one guest, or a tie that is replayed.

### Ready counters

Any phase that waits on both guests ends when both have acted, or at its deadline, whichever comes first. The phases are the Explainer skip, think time, a Cipher secret, a Cipher turn, the break, the rematch and One more. Onlookers never count. While waiting, a guest sees "1 of 2 ready". An action that waits on both is final once made.

## The Soirée

A Salon's guests play a **Soirée**: a fixed number of matches, scored in points ([ADR 0003](../adr/0003-soiree-scored-in-points.md)). [The series](#the-series) holds for a Duel only; [Salon seats and the clock](#salon-seats-and-the-clock) covers seats, absent guests and ready counters.

- **Soirée length:** in the Foyer the Host chooses **3 matches** (the default), **5 matches** or **Single match**, and ticks the allowed matches as in a Duel. Every guest and the Gallery see the choice as it changes.
- **Drawing matches:** as in a series: at random from the allowed matches that fit the guests, without repeating a match until every one of them has been played in the Soirée. A Explainer plays only on a match's first play in the Soirée.
- **Every match is played.** A Soirée never ends early because the leader can no longer be caught.
- **Ranking:** every Salon match ends in a Ranking of all its guests. The match breaks ties by its own rules (in its library entry); guests it still can't separate share a place. A Salon match is never replayed.
- **Points:** with N guests (the Soirée's seats, absent guests included), first place scores N−1, second N−2, down to 0 for last. Guests sharing a place each score the best of the places they cover: with five guests, two tied for second both score 3, and the next guest is fourth and scores 1.
- **Winning:** the most points after the last match wins the Soirée. On equal points, more first places wins, then more second places, and so on; guests still equal share the win, and the end screen names each of them.
- **Break:** after every match but the last, a 30-second break opens on the unmasking, then shows the **Soirée score** (every guest's points, in order) and the next match. It ends early once every guest who is here has tapped Ready ("2 of 5 ready").
- **End screen.** It opens on the last match's unmasking, names the winner (or winners) and shows the Soirée score and each match's Ranking. Three buttons: **Rematch**, **One more** and **Leave**.
  - **Rematch** starts a new Soirée with the same guests, Soirée length and allowed matches once every guest still in the game has tapped it.
  - **One more** lets the Host pick one Salon match that fits the guests, matches not yet played in the Soirée listed first; it starts as a single-match Soirée once every guest still in the game has tapped it, and never changes the Soirée that ended.
  - **Leave** takes the guest out of the game. Whether enough guests remain for a Rematch or One more follows the minimum to continue.
- **Leaving.** During a Soirée, a guest can leave with a button behind a confirmation. Leaving forfeits: they take last place in the match in play (if several leave during one match, a later leaver is placed above an earlier one). In every later match they play as an absent guest, taking the worst result of each step, and are placed last. The end screen lists them below every guest who stayed, whatever their points, marked "Left", later leavers above earlier ones. The other guests play on. Only the guest can leave; an absent guest never forfeits.
- **Ending early.** If the Soirée ends below the minimum to continue, the Soirée score after the last finished match decides it, with the same tie-breaks, and the end screen names a winner. When the Host ends the game early, the end screen names no winner, as in a Duel.

## Learning a match

Teach less, just before it applies, in full only once.

- **Explainer.** Before a match is first played in a series or Soirée, a short (~45–60 s, longer only when its narration needs it, at most 80 s), language-neutral, captioned Explainer video with localized voiceover teaches its rules, with no worked example. The Host can skip it at once for everyone; otherwise it ends early once every present guest has skipped.
- **Think time.** After the Explainer, think time lets guests plan a strategy before play starts. Its length is set by the match, one length for the first play and a shorter one for later plays. During think time a guest can watch the Explainer on demand or open the **Rules card**. A "1 of 2 ready" counter shows, and play starts as soon as both guests are ready or think time ends.
- **Later plays.** A later play of the same match in the same series (a tie replay) skips the Explainer and gives the shorter think time.
- **Rules button.** A rules button, available all through a match, opens the Rules card.
- **The Narrator:** an unseen, unnamed voice of the house, playful and wry, speaking to the guest as "you". It teaches each match in its Explainer and announces phases after that. It never speaks a guest's name and never gives away hidden information; names appear only on screen and in captions.
- **Captions** are always on.

## The clock and hidden information

- **The clock never waits for anyone.** A guest who doesn't act gets the step's worst result.
- **A guest only ever receives their own view.** It never holds the opponent's hidden data before its reveal.
- **Randomness** comes only from the seed in the state: match draws, a random secret for a guest who missed the deadline, and mask assignment. Time passes only through `tick` actions.

## Look and sound

### Art direction: Etched invitation

- **Type:** Bodoni Moda for headings (italic for kickers); Inter for everything else, with tabular figures.
- **Masks:** one shared generator drawn as an engraving: flat trait colour, ink outline in the colour's own shade, fine diagonal hatching. Traits are colour, shape (fox, cat, owl, plain…), trim and feather count.
- **Palette:** gold `#d6a823`, silver `#c3c9d6`, red `#c8352c`, sapphire `#2f60cc`, emerald `#1d9a6b`, onyx `#45454f`, one palette for everyone. Every pair, and each colour against the background, at least ΔE 20 under simulated protan, deutan and tritan vision.
- **Colour-blind guests:** every match is playable without telling colours apart by hue alone. Each match gives colour a second cue.
- **Surface:** warm paper grain over midnight ink, an antique-gold hairline frame and accent (`#c9a24a`), a candle glow from the timer's corner.
- **Layout:** one shell on every screen, researched in [`ui-research.md`](ui-research.md) and drawn in the [UI prototypes](https://claude.ai/artifact/7wHTjDKM1SF3da5gAUgZfa):
  - a fixed header: the menu button, the phase and the running clock (the brightest thing on screen), and the series score;
  - the rival above the stage and you below it; the stage holds the match;
  - one primary button, full width and at least 52 px tall, docked above the home bar, carrying the ready counter;
  - one menu sheet for the Rules card, the in-person switch, the Gallery and Leave (behind its confirmation);
  - nothing scrolls during play: the screen is `100dvh` with the safe-area insets, down to 375×667, and the stage shrinks to fit; only the Rules card, the end screen's results and the Foyer's match list may scroll, inside their own panel. **One exception — The Murmur:** while the on-screen keyboard is up for its autocomplete field, the visible viewport shrinks and the stage reflows (the seats strip and earlier Echoes trail may collapse to one line) so the current Veil's Ladder and the field stay visible with nothing scrolling under the guest's finger;
  - phones are portrait; an iPad in landscape puts the stage's two halves side by side (the Cipher's boards; a board and its tray or Routine).
- **Motion:** slow and inky; things blur in and out rather than slide or pop. Phases cross-fade under a header that stays put. A short haptic tap (where the device supports it) on submitting, and on each reveal.

### Sound

- **Music and cues:** edited free sound effects and temporary music. Web Audio loop points, Opus with an AAC fallback, audio unlocked on a guest's first tap, the iOS silent switch respected.
- **Narrator's voice:** ElevenLabs voice `yxZuzyJawMRIjA3cs4TF` on Multilingual v2, spoken with fixed settings and a fixed seed, each Explainer beat with the beats either side as context. Lossless WAV masters and a manifest (script, model, voice, settings) per file; the voice is credited as AI-generated.
- **In person:** see [Joining, the Host and in-person play](#joining-the-host-and-in-person-play).

## Stack and architecture

See [ADR 0001](../adr/0001-durable-objects-over-colyseus.md) and [ADR 0004](../adr/0004-one-match-type-interface-ending-in-a-ranking.md).

- **Client:** web-first React + TypeScript, built with Vite, served as Workers static assets. It draws views and sends actions.
- **Server:** one Cloudflare Durable Object per game, through PartyServer, TypeScript end to end, with types shared with the client. Nothing kept in memory between wakes.
- **Rules engine:** pure functions: `apply(state, action, now) → state | rejection`, `viewFor(state, guest) → view` and `nextDeadline(state)`. Randomness comes from a seed in the state, and timeouts are `tick` actions. The Durable Object is a thin shell: load, apply, save, send views, set the alarm. The same engine runs simulated guests for library checks, replays series and runs leak tests.
- **Match types:** one interface for Duel and Salon match types alike: `start(def, guests, seed, at)` with the guests in seat order, `apply`, `tick`, `nextDeadline`, `viewFor`, `unmasking`, `presence(state, guest, here, now)` when a guest drops or returns, `leave(state, guest, now)` for the match's own Leaving rule, and `result(state)`, a **Ranking** or null while the match runs. A Ranking is places from the top, each a non-empty group of guests: a Duel win is `[[winner], [other]]` and a Duel tie `[[a, b]]`. The kind of game decides what it means: the series replays a shared first place, the Soirée turns places into points. A match type that serves both kinds (MaskedHand, Vigil) is one match type behind two library entries. Duel match types play exactly two guests. The Cipher's, the Weave's and the Quadrille's `presence` and `leave` do nothing; the Vigil's `presence` lets a guest who drops while holding their Candle let go when the server sees it.
- **Shared engine pieces:** only what two or more match types use. The **Ranking** (its type, and building one from scores and tie-breaks). The **sealed step** (every guest still in acts at once, it waits only for present guests, an absent guest gets the step's worst result, and all are revealed together, with a ready count such as "2 of 5"). **Turn order** (seat-order rotation, skipping guests no longer in, the turn's deadline and the Grace). **Betting** (`src/engine/betting.ts`: ante handled by the caller, cap fixed for the Deal, a minimum per round, a raise limit, no checking, call, fold, a missed turn folds, and presence cutting an absent guest's turn to the Grace; its settings come in as plain options). Everything else is the match type's own: decks beyond the seeded `shuffle`, hand evaluation, chips and the pot, and the Vigil's Candle and server-timed holds.
- **Actions:** join (to play or to watch), switch between play and watch (Foyer only), set name, set in-person switch, set series length or Soirée length, set allowed matches, remove guest, start, skip Explainer, ready (think time and break), submit secret, submit guess, rematch, pick One more, accept One more, leave, end early and `tick`. Each names the acting guest, and the engine rejects anything that guest can't do right now, with a reason.
- **Phase machine:** Foyer → for each match: [Explainer, on first play only] → think time (first-play or later-play length) → the match's own phases → break (opening on the unmasking) → … → end screen (opening on the unmasking) → Rematch or One more → think time or Explainer….
- **Hidden information:** each guest receives only `viewFor(state, guest)`, and each onlooker only the public view, which holds no guest's private data before its reveal. Leak tests are property tests: for any two different guests, changing only one's private data never changes the other's view, and changing any guest's private data never changes an onlooker's.
- **Storage:** per-object SQLite. `game` holds the whole state as one JSON row with a `stateVersion`; `actions` is append-only, so every series can be replayed.
- **Messages:** typed JSON envelopes. Client → server: `action`, with a client id so a resend isn't applied twice.
- **Clock:** absolute deadlines in the state, one alarm on the earliest. An action counts only if it arrives before the deadline by server time.
- **Content:** match definitions, Explainer scripts and generated narration are files in the repo, bundled into the Worker at deploy. A series copies a match's definition into its state when it is drawn, so a deploy never changes a running series (for The Murmur, the definition omits the Nearness table and the match state copies only its dealt Passwords' rows; see [ADR 0005](../adr/0005-murmur-copies-only-dealt-nearness-rows.md)).
- **Library entry checks** run in CI for every match: Explainer script, rules summary, and structured Rules card (with no worked example) present, think time set, and one simulated run at every guest count the match allows (two for a Duel match).

## Before a public release

Out of scope for this design, recorded so they aren't lost:

- Accounts, monetisation, store builds, and other languages.
- Check the name Two-Faced for clashes.
- Commission an indie composer for the music, and confirm the Narrator's voice rights or recreate it as our own voice.
