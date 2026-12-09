# Time Auction (The Devil's Plan season 2): rules and fit for Two-Faced

Research for ClickUp task 123u8tyu7xh. Researched 2026-12-09.

## Source quality

Netflix has published no rulebook for this game; the show explains it in-episode (Season 2 "Death Room", day 2 prison match, episode 4). Netflix's own pages (Tudum) do not cover it. Every rule below therefore comes from fan or press write-ups of the episode. The two most detailed agree with each other, and they match the Namu Wiki page the simulator author cites. I could not open Namu Wiki directly (403), so its content is second-hand via the simulator README.

- [Dexerto: Season 2 winners and eliminations](https://www.dexerto.com/tv-movies/the-devils-plan-season-2-winners-eliminations-match-results-3190302/) (press; fullest rules text).
- [Yoshiki O, note.com: Day 2 prison match analysis](https://note.com/yoshiki_o/n/nec9f81977f38?hl=en) (fan analysis; rules plus final badge counts).
- [tilde.town: Time Auction Simulator README](https://tilde.town/~kind/post/time-auction-simulator/) (fan; says its rules come from Namu Wiki, day 2 page).
- [Sportskeeda: Season 2 rules and prison system](https://www.sportskeeda.com/us/k-pop/the-devil-s-plan-season-2-rules-games-prison-system-explained), reached only through a search summary (page returned 405); treat as weak.

Confidence: high on the core loop; medium on exact tie wording (see Contested).

## Rules (my summary)

- **Players:** six, the contestants then in the prison block. The game is multi-party.
- **Time bank:** 10 minutes each (600 s), measured to 0.1 s. Spent time is gone for the rest of the game.
- **Rounds:** 19 auctions. Each is for one victory token (also called a badge).
- **A round:**
  1. Every player starts holding their own concealed button.
  2. A 5-second countdown runs. Releasing during it means sitting the round out, at no cost.
  3. After it, each still-holding player's clock drains. Releasing stops the clock; the time spent is the bid. A bank that runs out forces the button up.
  4. The last holder is the highest bidder and wins the token, paying what they spent. This is a sealed-bid first-price auction played in real time. Losers pay what they spent before releasing, so a failed bid is a real loss.
- **What is visible:** a player's own remaining time is not shown to them (they must keep count themselves). It appears on the scoreboard only while an auction is running, and sources vary on how much (see Contested). After each round only the winner is named. Who entered, and what anyone bid, stays hidden.
- **Ties:** bids equal at 0.1 s resolution (Dexerto says "within a tenth of a second") award no token that round.
- **Scoring and end:** after round 19, most tokens wins a game piece (the show's meta-currency); fewest tokens is eliminated.
- **Tie-breaks:** for the piece, more remaining time wins; if still tied, no piece. For elimination, fewer remaining time is eliminated. The note.com author says no elimination tie-break is stated; Dexerto and the simulator say remaining time is used. Contested.
- **Actual result:** Ha-rin 5 tokens (piece), Se-dol 4, Justin 3, Hyung-jun 3, Won-yoo 3, Sang-yeon 1 (eliminated). That sums to 19, so no round was voided by a tie. Winning bids ran mostly about 1:00 to 2:30; the final round was won at 4:09 (note.com).

## Strategy notes (from the note.com author, opinion)

- Budget: 600 s over 19 rounds is about 32 s per round if spread evenly, but winning needs concentrating spend on a few rounds. With six players, 3 to 4 wins is a safe target.
- Rounds nobody wants are cheap, and late rounds are risky because others may have saved time. Bluffing and reading opponents' physical effort were reported, which is a room-only tell.

## Contested or uncertain

- **Round count:** one summary says 18; Dexerto, note.com, the simulator and the badge totals all say 19. Use 19.
- **Tie wording:** "exactly equal" (simulator) versus "within 0.1 s" (Dexerto). Same at 0.1 s resolution.
- **Visibility:** Dexerto and the simulator agree that remaining time shows only during an auction; note.com says the scoreboard timer runs until the last holder lets go. Whether players see others' banks, or just a running clock, is not settled. All agree that bids and participants are hidden.
- **Elimination tie-break:** see above.

## Room dependence and phone translation

| Show element | Needs one room? | On phones |
| --- | --- | --- |
| Concealed physical button, held down | Partly: concealment is physical (hidden hands) | Press-and-hold on a touch target; the server decides who released when. Hold is natural on a phone. |
| 5 s countdown, simultaneous start | No | Server-driven countdown; one start time for all. |
| Releasing without telling others | Yes, in the show an arm, face or sound can leak it | Phones remove these tells. Cue leaks are different: haptics, sound or a screen change on release must not tell the other guest. Shared audio in a room could. |
| Hidden participants and bids | No | Views must hide who is holding. `viewFor` can do this. |
| Own clock hidden, only a scoreboard | No | Show nothing, or a coarse bank. This is a design choice. |
| Timing precision, 0.1 s | Needs fair timing | Latency and jitter differ per phone. Server timestamps on press and release do not equalise network delay. Risk: a tie is decided by connection quality. Mitigation: coarser resolution (for example 0.5 or 1 s), or the guest's own client measures hold length and reports it (cheatable, so clamp to server elapsed time). |
| Pause, phone lock, dropout | n/a | Dropout while holding must count as release or keep their seat; the engine's rule "the clock never waits" applies. |

Engine fit: time passes only through `tick` actions, so a hold is a press action plus a release action with server-supplied `now`. That is compatible with the pure `apply(state, action, now)` design, but spend is then derived from timestamps, which the rules engine must take from the server shell, never from the client.

## Does the core survive with two players?

Verdict: yes in structure, but it changes character and needs re-tuning.

- The auction itself works: sealed first-price war of attrition with a finite budget. With two guests there are only two bids, so each round is a head-to-head: I bid t, you bid u, higher wins and both pay their own spend.
- What is lost: the show's tension came from hidden participation across six people (who even enters?) and from the chance that the field splits. With two guests, "who entered" is nearly always both, or the one guest skipping. Opting out becomes a pure "I concede this round" signal. Information is still hidden, but a guest can infer the other's spend from when the round ends: when a holder releases the other knows they were outbid only at the moment the last holder releases, but in a two-guest game the round ends as soon as the first releases (the other is then the last holder). That means the second holder never has to decide, and the first releaser's bid is visible as the round's duration. Fix: the round must not end on the first release; instead the last holder must also release (or the round runs to a fixed ceiling), so the winner's bid is hidden. The show's own design has this issue partly, but the other releasers there stay unknown. This matters most for fairness and is the main design question.
- A first-to-N token structure fits best of three: a Time Auction match with a smaller bank (for example 60 to 90 s over 7 to 9 rounds) ends in a win for one guest by tokens; ties on tokens need a rule (remaining time works, and a dead tie replays, as the game requires).
- Two-guest tie voiding is more painful (a voided round with only two bids is a large share of the match).
- Because the library needs every match to end in a win or a replayed tie, the show's "fewest tokens eliminated" maps to "fewer tokens loses".

This is analysis, not something the sources say; the match-library and game-design docs remain the authority on whether and how it enters the library.

## Open questions for the design

1. Hidden or shown bank? The show hides it; with two guests a visible bank makes the endgame trivial.
2. Timing resolution and fairness under network latency.
3. Should the round wait for the last holder to release, to hide the first releaser's spend?
4. Match length (rounds and bank) to fit a match inside the think-time and break budget set in `docs/design/game-design.md`.
