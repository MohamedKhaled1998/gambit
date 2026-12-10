# [spec] The Vigil: two guests bid for Favours by keeping a hidden Candle lit

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Map: [Devil's Plan-style matches and a multi-guest mode](https://app.clickup.com/t/123u8tyu7xg). Rules: `match-library.md` (The Vigil; Library-wide rules), `game-design.md` (The series; The clock and hidden information; Stack and architecture), `GLOSSARY.md` (Candle, Lot, Bid, Favour). Waits on 05 (one match-type interface ending in a Ranking).

## Problem

Every match in the library is a puzzle of tiles, threads or figures. Nothing tests nerve: how long you'll hold on when you can't see what the other guest is doing.

## Solution

- A new match type, **Vigil**, and its first match, **The Vigil**: a Duel match drawn in the series like any allowed match.
- Each guest has a hidden 180 s **Candle**. Nine **Lots** go up, one **Favour** each. A Lot opens with a 5 s countdown; holding the Candle button when it ends enters the Lot, and the Candle then burns while held. Letting go is final. The Lot closes once both have let go, and after a pause of 0–5 s drawn from the seed, the result shows for 3 s.
- Bids are timed by the server from press and release actions, compared at 0.5 s rounded down; the Candle loses the exact time held. Higher bid wins, both pay; any bid beats sitting out; equal bids void the Lot.
- Most Favours wins, then more Candle left, then a tie, replayed. The match ends early once a lead is greater than the Lots left.
- A guest sees their own Candle and never anything of the rival's hold. Onlookers see the Lot number, Favours and results. The unmasking shows every Lot's two bids and both Candles left.
- A guest who drops while holding has let go when the server sees it: the Vigil's `presence` does this.

## Tickets

### 1. Lets two guests bid for a Lot by keeping their Candle lit

- Actions `press` and `release`; settings (Candle, Lots, countdown, resolution, pause range, result time) are match data.
- During the countdown, press and release freely and nothing burns; a guest holding when it ends is in, any other guest sits out for free; a spent Candle sits out.
- After the countdown, a holder's Candle burns by server time; a release is final for the Lot; a Candle that burns out lets go on its own.
- The Lot closes once both have let go or sat out; a pause drawn from the seed, then the 3 s result.
- Bid = time held rounded down to 0.5 s; the Candle loses the exact time. Higher bid takes the Favour; any bid, 0 included, beats sitting out; equal bids void the Lot; both sitting out gives no Favour.
- Engine tests with scripted guests and a fixed seed for each of these, at exact deadlines.

### 2. Wins the Vigil on Favours, then Candle left, and ends it early once a lead can't be caught

- After the last Lot: more Favours wins; level Favours go to more Candle left; level Candles (to the half-second) are a tie, `[[a, b]]`, which the series replays with fresh Candles.
- The match ends once a lead is greater than the Lots left; a lead equal to them doesn't end it.
- A guest's view: their own Candle and bid so far, the Lot number, both Favours, past results. Never the rival's holding, entering, letting go, Candle or burn; no ready counter in a Lot.
- Onlookers: Lot number, Favours, results only.
- Unmasking: every Lot's two bids (or "sat out") and winner, both Candles left, and what decided the match.
- Leak property: neither guest's hold, bid or Candle ever reaches the other's view or an onlooker's before the unmasking.

### 3. Lets a guest who drops while holding let go when the server sees it

- The Vigil's `presence(state, guest, false, now)` releases a held Candle at `now`; a guest away at the end of the countdown sits out.
- Durable Object test (`@cloudflare/vitest-pool-workers`): a guest presses, their socket closes, and their bid is the time until the server saw the close.

### 4. Teaches The Vigil with a Prelude and think time and draws it in a series

- The library entry: name, rules summary, Rules card, worked example, the Prelude script from the library's outline (Ana and Ben), think time 90 s / 30 s.
- The entry passes the library entry check; the series draws The Vigil from the allowed matches.
- Client: the Vigil screen in the shell (your Candle burning live, the Candle button docked as the primary button, Lot and Favours in the header area), a haptic tap on your own press and release, no sound on letting go, one shared cue on each result; the unmasking. Checked by playtest.

## Acceptance criteria

- A best of three can draw The Vigil, teach it once, and play it to a win or a replayed tie.
- Neither guest nor any onlooker can learn the other's hold, bid or Candle before the unmasking (fast-check).
- A bid is the server's measured hold, never a time the client reports.
- `npm run typecheck` and `npx vitest run` pass.

## After it lands (a person, not Sandcastle)

- Generate The Vigil's Prelude narration with `npm run build:narration` (needs `ELEVENLABS_API_KEY`) and commit the masters and encoded files. Until then the Prelude plays with captions only.

## Out of scope

- A Salon Vigil (it needs its own library entry).
- Sharing the Candle as an engine piece.
