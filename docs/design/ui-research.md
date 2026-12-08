# UI research: a premium, seamless Two-Faced

Research for the UI revamp, onlookers and match selection. Decisions come from the grilling session of 2026-12-08; prototypes follow from this note. Terms follow [`GLOSSARY.md`](../../GLOSSARY.md).

## What playtesters hit: an audit of the current build

Run locally at iPhone SE size (375×667) and iPad portrait (768×1024), two guests, a Quadrille drawn first.

| Screen | What's wrong |
|---|---|
| Every screen | **The page scrolls.** The Prelude is 1,099 px tall on a 667 px screen; the Quadrille's Routine step is 1,190 px. Skip, Ready and the Routine cards sit below the fold: the "had to scroll to press it" complaint. |
| Every screen | **Rules, Leave and "The guests" are full outlined buttons stacked under the play area**, at the same weight as the primary action. They read as debug controls and push the primary button further down. |
| Every screen | **One button style for everything.** Primary, secondary and destructive buttons are the same thin gold outline; "primary" is a 20% gold tint. No size hierarchy, odd widths, left-aligned. Tap targets are ~40 px. |
| Every screen | **The header changes per screen**: "PRELUDE 4:35" on the Prelude, masks and a centred title in the Quadrille, nothing in the Foyer. Guests lose their bearings at each phase change. |
| Home | A form, not an entrance: two disabled grey buttons until a name is typed, "Host a game" and "Join" with equal weight in separate boxes. |
| Foyer | The Start button is left-aligned and content-width; "Remove" is a boxed button beside a name; the in-person note is plain body text. No sense of the series about to start. |
| Join | The joining guest's screen was blank for a moment after Join: no loading or transition state. |
| Think time | A large empty screen with two small side-by-side buttons; nothing shows the match that's coming. |
| Quadrille | The coin, a banner, the rival's Routine, the board and your Routine are five stacked layers; on the phone the board alone fills the screen. "sits out" overlaps the Routine label. |
| iPad | Everything stays in a narrow column with big empty margins; in the Routine step the page still scrolls. |
| Match end (code) | `finishMatch` goes straight to the break with `match: null`, so the last reveal (the Cipher's secrets, the final board, the winning move) is never shown. |

## What comparable games do

**Fixed shell, no scrolling.** Mobile game UIs are a fixed, full-height stage: a full-height app shell with `overflow: hidden`, sized with `100dvh` (with a `100vh` fallback), and bottom-anchored controls offset by `env(safe-area-inset-bottom)` so they sit above the iPhone home bar and Android gesture bar ([web.dev on viewport units](https://web.dev/blog/viewport-units), [Chrome edge-to-edge guide](https://developer.chrome.com/docs/css-ui/edge-to-edge)). `dvh` changes as the browser toolbar retracts, so the stage must reflow gracefully, not jump.

**Thumb zone.** Primary actions live at the bottom of the screen, within thumb reach; secondary or destructive actions go to harder-to-reach areas or behind a confirmation ([Smashing: the thumb zone](https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users), [Smashing: one-hand usage](https://smashingmagazine.com/2020/02/design-mobile-apps-one-hand-usage/)). Epic's Fortnite mobile guidance says the same for games and adds a context-adaptive HUD that shows what matters for what the player is doing now ([Designing for mobile in Fortnite](https://dev.epicgames.com/documentation/fortnite/designing-for-mobile-in-fortnite)). Keep the thumb zone uncrowded: one primary action, not five.

**Chess apps: the board-and-two-bars layout.** chess.com and Lichess draw the rival's bar (avatar, name, clock) above the board and yours below it, with the board as large as the width allows and the move controls in a bottom bar ([chess.com v4 redesign](https://www.chess.com/news/view/chesscom-v4-ios-android?page=2)). Whose clock is running is the loudest thing on screen. Spectators get the same board with both bars and no controls ([chess.com: how to watch a game](https://support.chess.com/article/789-how-can-i-watch-a-game)).

**Poker apps: portrait tables.** GGPoker and partypoker moved to portrait, one-handed tables: your hand large at the bottom, shared cards centred, rivals around the top, actions in a bottom bar ([PokerNews on vertical clients](https://www.pokernews.com/news/2020/03/vertical-poker-clients-36721.htm), [partypoker's portrait app](https://pokerfuse.com/news/poker-room-news/211022-exclusive-partypokers-new-mobile-app-switches-portrait-mode/)). On tablets the table widens and controls move beside it rather than stretching the phone layout ([BC Poker](https://www.deucescracked.com/poker/bc-poker-mobile)). This is the same "you at the bottom, rival at the top, stage in the middle" grammar as chess, so one shell can serve both future betting matches and today's boards.

**Party games: an audience by the same code.** Jackbox audiences join at jackbox.tv with the same room code as players, once the player seats are full or the game has started; hosts hide the code so the audience doesn't take player seats ([Jackbox streamer's guide](https://jackboxgames.com/the-jackbox-party-pack-5-streamers-guide/), [Jackbox Party Pack 8 streaming features](https://www.jackboxgames.com/streaming-moderation-accessibility-features-jackbox-party-pack-eight/)). Two-Faced's version: a joiner chooses Play or Watch, and Watch is the only choice once two guests sit or the doors close.

## Principles for the revamp

1. **One shell for every screen.** A fixed header (your mask and the rival's, series pips, the clock, the phase), a stage that each match type fills, and a dock pinned above the home bar. Nothing about the shell is Cipher-shaped; a future card table fits the same stage.
2. **No scrolling during play.** Everything fits `100dvh` down to 375×667; the board scales into whatever space is left. Only the Rules card, the end-screen history and the Foyer's match list scroll, inside their own sheet.
3. **One primary button, docked.** Full width, at least 52 px tall, solid gold on ink, at the bottom. A ready counter sits on it ("Ready · 1 of 2"). Secondary actions are text or icon buttons.
4. **One menu.** Rules card, in-person switch, the Gallery, and Leave (behind its confirmation) live in a single bottom sheet opened from the header. The Host's controls have their own sheet.
5. **Your side at the bottom, the rival's at the top**, as chess and poker do. The clock that's running is the brightest thing on screen.
6. **Seamless phase changes.** Phases cross-fade with the house's slow, inky blur rather than cutting; the header stays put so the eye has an anchor. Haptic taps on submit and reveal (`navigator.vibrate`, where supported).
7. **A reveal before every break.** The break opens on the match's final state, then settles into the score and the next match, in one 30 s pause that ends early once both guests are ready.
8. **iPad uses its width.** In landscape, the Cipher's two boards sit side by side; the Weave and Quadrille boards take the left and their trays or Routines the right. Phones are portrait only.
9. **Premium is restraint plus finish.** Keep the Etched invitation identity (Bodoni Moda, Inter, gold on midnight ink, masks), but with a clear type scale, generous spacing, real depth on cards and tiles, and consistent radii.

## Sources

- [The large, small, and dynamic viewport units (web.dev)](https://web.dev/blog/viewport-units)
- [Chrome on Android edge-to-edge migration guide](https://developer.chrome.com/docs/css-ui/edge-to-edge)
- [The Thumb Zone: Designing For Mobile Users (Smashing Magazine)](https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users)
- [How To Design Mobile Apps For One-Hand Usage (Smashing Magazine)](https://smashingmagazine.com/2020/02/design-mobile-apps-one-hand-usage/)
- [Designing for mobile in Fortnite (Epic Games)](https://dev.epicgames.com/documentation/fortnite/designing-for-mobile-in-fortnite)
- [Try Out The New Chess.com v4 on iOS and Android](https://www.chess.com/news/view/chesscom-v4-ios-android?page=2)
- [How can I watch a game? (chess.com support)](https://support.chess.com/article/789-how-can-i-watch-a-game)
- [Latest App Updates Show Big Bets on Vertical Poker Clients (PokerNews)](https://www.pokernews.com/news/2020/03/vertical-poker-clients-36721.htm)
- [partypoker's new mobile app switches to portrait mode (pokerfuse)](https://pokerfuse.com/news/poker-room-news/211022-exclusive-partypokers-new-mobile-app-switches-portrait-mode/)
- [BC Poker mobile (DeucesCracked)](https://www.deucescracked.com/poker/bc-poker-mobile)
- [The Jackbox Party Pack 5 Streamer's Guide](https://jackboxgames.com/the-jackbox-party-pack-5-streamers-guide/)
- [Streaming, moderation and accessibility features in The Jackbox Party Pack 8](https://www.jackboxgames.com/streaming-moderation-accessibility-features-jackbox-party-pack-eight/)
