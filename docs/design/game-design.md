# Two-Faced: game design document

Two-Faced is a one-on-one game, set at a masquerade. Two guests join a Foyer and play a **series**: the best of three **matches**, with a 30-second **break** between them. Each match is taught by a narrated Prelude the first time it is played in a series, then given think time.

The spec is [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Terms follow [`GLOSSARY.md`](../../GLOSSARY.md); match specs are in [`match-library.md`](match-library.md); the server choice is [ADR 0001](../adr/0001-durable-objects-over-colyseus.md). "Gambit" is the repo codename only.

## At a glance

- **Guests:** exactly two. English only.
- **Joining:** a web link, a five-letter Invitation code and a display name. No install, no account.
- **Winning:** win the series, by winning two matches before your opponent does.
- **Mood:** a masquerade, playful and wry. Nothing is taken from any TV show; every match's name, Prelude script and look are our own.
- **Library:** more matches can be added later, each with its own Prelude, Rules card and think time. This document holds the rules of the series; each match's rules are in [`match-library.md`](match-library.md).

## Joining, the Host and in-person play

- **Foyer:** the Host creates a game from the web link and gets an **Invitation code** (5 letters, no look-alikes). A guest joins by opening the link and typing the code and a display name, and is given a mask. A third guest who tries to join is told the game is full.
- **Start:** the Host's start button is enabled only when exactly two guests are in the Foyer. Starting closes the doors.
- **Host:** the guest who created the game. Powers: remove a guest from the Foyer before the start, start, show a re-join link, end the game early. Nothing touches play. Ending early shows the end screen with no series winner.
- **In person:** each guest has a switch in the Foyer, "I'm with the Host in person". With it on, that guest's phone plays no music and no narration and plays cues at about 40%, and shows captions; the Host's phone is the speaker.
- **Masks:** guests are their masks on every screen.

## Seats and reconnecting

- **Seats:** joining issues a seat token kept in the browser. Reopening the link returns the guest to their seat. A second tab takes over the seat and closes the old tab's connection, so a guest never has two copies. A lost token is a lost seat unless the Host shows a re-join link.
- **Dropouts keep their seat.** The clock never waits for anyone. A guest who is away gets the worst result of each step, and their opponent sees a "disconnected" marker. Nobody, and no timer, declares them gone.
- **New versions:** a client that sees a new build id reloads itself.

## The series

- **Best of three.** The first guest to win two matches wins the series.
- **Drawing matches.** Each match is drawn at random from the library, without repeating a match until every match has been played in the series.
- **Ties.** A match that ends in a tie is replayed with fresh setup, and doesn't count toward the best of three. A replay skips the Prelude and uses the later-play think time.
- **Break.** Between matches, a 30-second break shows the series score and the next match.
- **End screen.** It names the series winner and shows each match's result. Two buttons: **Rematch** and **Leave**.
  - **Rematch** starts a new series with the same opponent once both guests have tapped it.
  - **Leave** takes the guest out of the game.
- **Leaving.** During a series, a guest can leave with a button behind a confirmation. Leaving forfeits the series: their opponent wins it at once, and the end screen shows it. Only the guest can leave; an absent guest never forfeits.
- **Every match ends in a strict ranking:** a win for one guest, or a tie that is replayed.

### Ready counters

Any phase that waits on both guests ends when both have acted, or at its deadline, whichever comes first. The phases are the Prelude skip, think time, a Cipher secret, a Cipher turn and the rematch. While waiting, a guest sees "1 of 2 ready". An action that waits on both is final once made.

## Learning a match

Teach less, just before it applies, in full only once.

- **Prelude.** Before a match is first played in a series, a narrated, captioned Prelude teaches it on the match's real screens: the rules, valid and invalid examples, and a worked example with made-up guests (Ana and Ben). Any guest can skip it; the match moves on early once both have.
- **Think time.** After the Prelude, think time lets guests plan a strategy before play starts. Its length is set by the match, one length for the first play and a shorter one for later plays. During think time a guest can replay the Prelude or open the **Rules card**. A "1 of 2 ready" counter shows, and play starts as soon as both guests are ready or think time ends.
- **Later plays.** A later play of the same match in the same series (a tie replay) skips the Prelude and gives the shorter think time.
- **Rules button.** A rules button, available all through a match, opens the Rules card.
- **The Narrator:** an unseen, unnamed voice of the house, playful and wry, speaking to the guest as "you". It teaches each match in its Prelude and announces phases after that. It never speaks a guest's name and never gives away hidden information; names appear only on screen and in captions.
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
- **Layout:** the Spotlight stage fills the screen, and guests are their masks everywhere.
- **Motion:** slow and inky; things blur in and out rather than slide or pop.

### Sound

- **Music and cues:** edited free sound effects and temporary music. Web Audio loop points, Opus with an AAC fallback, audio unlocked on a guest's first tap, the iOS silent switch respected.
- **Narrator's voice:** Fish Audio voice `c7cadd8beb3d405fa7e4dd2d94568b29` on Drama 3, with bracket directions in the script. Lossless WAV masters and a manifest (script, model, voice, settings) per file; the voice is credited as AI-generated.
- **In person:** see [Joining, the Host and in-person play](#joining-the-host-and-in-person-play).

## Stack and architecture

See [ADR 0001](../adr/0001-durable-objects-over-colyseus.md).

- **Client:** web-first React + TypeScript, built with Vite, served as Workers static assets. It draws views and sends actions.
- **Server:** one Cloudflare Durable Object per game, through PartyServer, TypeScript end to end, with types shared with the client. Nothing kept in memory between wakes.
- **Rules engine:** pure functions: `apply(state, action, now) → state | rejection`, `viewFor(state, guest) → view` and `nextDeadline(state)`. Randomness comes from a seed in the state, and timeouts are `tick` actions. The Durable Object is a thin shell: load, apply, save, send views, set the alarm. The same engine runs simulated guests for library checks, replays series and runs leak tests.
- **Actions:** join, set name, set in-person switch, remove guest, start, skip Prelude, ready (think time), submit secret, submit guess, rematch, leave, end early and `tick`. Each names the acting guest, and the engine rejects anything that guest can't do right now, with a reason.
- **Phase machine:** Foyer → for each match: [Prelude, on first play only] → think time (first-play or later-play length) → the match's own phases → break → … → end screen.
- **Hidden information:** each guest receives only `viewFor(state, guest)`. Leak tests are property tests: changing only the opponent's private data never changes a guest's view.
- **Storage:** per-object SQLite. `game` holds the whole state as one JSON row with a `stateVersion`; `actions` is append-only, so every series can be replayed.
- **Messages:** typed JSON envelopes. Client → server: `action`, with a client id so a resend isn't applied twice.
- **Clock:** absolute deadlines in the state, one alarm on the earliest. An action counts only if it arrives before the deadline by server time.
- **Content:** match definitions, Prelude scripts and generated narration are files in the repo, bundled into the Worker at deploy. A series copies a match's definition into its state when it is drawn, so a deploy never changes a running series.
- **Library entry checks** run in CI for every match: Prelude script and worked example present, think time set, and one simulated two-guest run.

## Before a public release

Out of scope for this design, recorded so they aren't lost:

- Accounts, monetisation, store builds, and other languages.
- Check the name Two-Faced for clashes.
- Commission an indie composer for the music, and confirm the Narrator's voice rights or recreate it as our own voice.
