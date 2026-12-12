# [spec] The Folly: guests pledge how few moves they need to build a tower of blocks, and the lowest Pledge builds it live

ClickUp: [123u8tyuj07](https://app.clickup.com/t/123u8tyuj07)

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Rules: `match-library.md` (The Folly; The Follies; Library-wide rules), `game-design.md` (The series; Salon seats and the clock; The Soirée; The clock and hidden information; Stack and architecture), `GLOSSARY.md` (Commission, Pledge, Undercut, Mason, Capstone, Brick, Plinth, Laurels, House's way), `arabic-glossary.md`, [ADR 0004](../adr/0004-one-match-type-interface-ending-in-a-ranking.md). Waits on 05 (one match-type interface ending in a Ranking), 08 (The Salon and the Soirée), 11 (explainer videos) and 12 (Arabic).

## Problem

Every match in the library is played in secret: a hidden secret, hidden cards, a hidden Candle or Garland. Nothing is a race of open calculation, where everyone sees the same board, and the tension comes from how boldly a guest dares to claim they can solve it, in front of a rival who can call the bluff by claiming better.

## Solution

- A new match type, **Folly**, with two library entries: **The Folly**, a Duel match, and **The Follies**, its Salon entry for 3–6 guests. Settings (blocks, starting boards, walk lengths, Pledge range, timings, Laurels to win, the most Commissions) are match data.
- **The board:** four **Plinths** holding 16 blocks in stacks: 4 **Capstones** (numbers 2–7) and 12 **Bricks** (`+n`, `−n`, `×n`). It starts from a seeded starting board and carries over for the whole match.
- **A valid tower** is one whole stack: a Capstone on top, only Bricks below, the exact height, read from the top down with `×` before `+` and `−`. **A move** lifts the top group of a stack onto another stack or an empty Plinth, or flips the top group in place.
- **A Commission:** a number and a height, made from the seed by a random walk of 2–6 moves on a copy of the board (longer as the match goes on), so it can always be built; the walk is **the house's way**, the match's only secret.
  - **Pledging:** a 90 s opening window in which any guest may **Pledge** 1–9 moves, publicly and finally. The first Pledge starts the 30 s **Undercut**, when only a strictly lower Pledge counts. Each guest pledges once per Commission. No Pledge skips the Commission.
  - **The build:** the lowest Pledge makes its guest the **Mason**, who builds live on the real board in 90 s, in at most their Pledge, with Undo and Reset, and taps Done.
  - **Laurels:** ±1 for a tower that stands or doesn't, ±2 from the Undercut.
- **The Folly:** first to 3 Laurels, or more Laurels after 8 Commissions with a Mason; level is a tie, replayed. An absent Mason's build clock runs out: the Duel has no Grace (ADR 0004).
- **The Follies:** 3–6 guests, first to 5 Laurels or after 10 Commissions with a Mason, ranked by Laurels, then towers that stood. An absent Mason gets the 5 s Grace.
- Both end after 3 skipped Commissions in a row, or if no Commission can be made.
- **Hidden information:** none but the house's way, which the unmasking replays in an optional panel.
- **The look:** plain, even rectangular blocks in the Jewel colours (navy Capstones with gold digits, teal `+`, crimson `−`, amber `×`) on a gold floor line. The Mason drags to move and taps a Flip pill or double-taps to flip; everyone else watches.
- **Colour-blind guests:** every block prints its number and every Brick its sign, and the palette is checked under simulated colour-vision deficiency.
- The design came from a grill session and a phone prototype (`prototypes/arithmetic-blocks/`, kept uncommitted as a playtest reference).

## Tickets

### 1. Plays the Folly's board: blocks, valid towers, lifts and flips

- The Folly's board as match data: 4 Plinths, 16 blocks (4 Capstones, four each of `+n`, `−n`, `×n`, n from 2 to 7), each block with a stable id.
- Pure engine functions for the board: apply a lift (top 1 or more blocks of a stack, order kept, onto another stack or an empty Plinth) and a flip (reverse the top 2 or more in place), rejecting anything else with its reason (an empty stack, a lift onto its own stack, a flip of 1).
- The tower check: a stack is a valid tower only if its top is a Capstone and every block below is a Brick; its value is computed with `×` before `+` and `−`, left to right otherwise, exactly, with no `÷`. A Commission is met when any stack is a valid tower with the Commission's number and height.
- Engine tests for each rule (a Capstone below the top, an empty stack, a lone Capstone, negative values along the way, `2 +7 ×3 +2` = 25), and a property test that lifts and flips never create, lose or duplicate a block.

### 2. Makes each Commission from a seeded walk, from a bank of starting boards checked in CI

- Five starting boards, each 4 stacks of 4 using every block once, as match data (the prototype's `4 ×3 +6 −2 · −5 7 ×2 +3 · +2 ×5 2 −4 · ×4 −3 +5 6` is one). The match draws one from the seed, and a tie replay draws again.
- A Commission is made from the seed: a random walk of moves on a copy of the board, its length drawn from the setting for that Commission (1st–2nd: 2–3 moves; 3rd–5th: 3–4; 6th on: 4–6). It picks, uniformly from the seed, a valid tower in the result at least 3 high and worth at least 1 whose number and height don't already stand on the real board. The walk is kept as the house's way.
- **When the walk keeps failing:** the engine tries the next walk from the seed, up to 200 at each length from the setting's shortest up to 8 moves. If none yields a tower, no Commission can be made and the match ends at once, ranked as it stands (as after 3 skipped Commissions).
- **CI check:** for every starting board, simulated matches over many seeds (random Masons playing random legal moves between Commissions) always make a Commission within the settings' walk lengths, and every Commission's house's way, replayed on its starting board, meets it.
- Engine tests: the same seed gives the same starting board and Commissions; a Commission never already stands; the failure path ends the match.

### 3. Plays a Commission of The Folly: Pledges, the Undercut and the Mason's build

- The Folly's settings as match data: Pledges 1–9; opening window 90 s; Undercut 30 s; build 90 s; result shown 3 s; 3 Laurels to win; 8 Commissions with a Mason at most; 3 skipped in a row end the match.
- Action `pledge` with a number: rejected outside the Pledge windows, a second time in a Commission, outside 1–9, or in the Undercut if not strictly lower than the lowest Pledge. The first Pledge starts the Undercut; the Undercut ends at its deadline, once both guests have pledged, or once the Pledge is 1.
- No Pledge by the end of the opening window skips the Commission; a new one is made on the same board.
- The Mason (the lowest Pledge) builds: actions `lift`, `flip`, `undo`, `reset` and `done`, only from the Mason, only during the build. A move beyond the Pledge (counting moves standing after undos) is rejected; `undo` takes back the last move, `reset` restores the board as the build began.
- The build is checked on `done` or at the build's deadline. Laurels to the Mason: +1 or −1 for a Pledge from the opening window, +2 or −2 from the Undercut; no floor. The result shows for 3 s, then the next Commission is made from the board as left.
- Engine tests with scripted guests and a fixed seed for each rule, at exact deadlines.

### 4. Wins The Folly on Laurels, with the house's way its only secret

- **Ending:** a guest reaches 3 Laurels, the 8th Commission with a Mason ends, 3 Commissions in a row are skipped, or no Commission can be made. More Laurels wins; equal Laurels is a tie, `[[a, b]]`, which the series replays on a fresh starting board.
- **Absent guests:** an absent guest makes no Pledge. An absent Mason makes no moves; the build runs to its deadline and is checked as it stands. The Duel has no Grace; `presence` and `leave` do nothing.
- **A guest's view and onlookers':** the board, the Commission, every Pledge and whether it came in the Undercut, the Mason and each move and undo as it happens, both guests' Laurels, the count of Commissions with a Mason, skipped Commissions in a row, and the clock. Never the house's way before the match ends.
- **Unmasking:** the final board; for every Commission its number, height, Pledges, Mason, moves and result; and the house's way of each, which the client replays step by step.
- Leak property (fast-check): changing only a Commission's house's way never changes any guest's or onlooker's view before the unmasking.

### 5. Teaches The Folly with an Explainer and think time and draws it in a series

- The library entry in English and Arabic, using the `arabic-glossary.md` words (النزوة، التكليف، تعهّد، المناقصة، البنّاء، حجر الذروة، طوبة، القاعدة، أوراق الغار، طريقة الدار): name, rules summary, Rules card (no worked example), think time 2 min / 30 s, and an Explainer script from the library's outline with its worked example, the Arabic script fitted to the video.
- The Explainer video (`video/`): language-neutral, about 45–60 s, in the match's own look.
- The entry passes the library entry check, and the series draws The Folly from the allowed matches.
- Client, in the shell, as in the prototype:
  - **The Commission:** two framed tiles under the header, **Build** and **Height**, and the Narrator's one-line caption below.
  - **Guests:** the rival above the board and you below, each with their mask, name, Laurels and Pledge chip (the lowest in gold, "U" on an Undercut Pledge); the Mason's strip glows.
  - **The board:** four stacks on a gold floor line marked "=", plain rectangular blocks scaled to the tallest stack, nothing scrolling down to 375×667.
  - **Pledging:** the board read-only, buttons 1–9 (those at or above the lowest Pledge disabled in the Undercut) and one primary **"I can do it in N"** button.
  - **Building:** the Mason drags a block to lift it with everything above it onto the stack under the finger (it lights up; a drop anywhere else springs back); a tap picks up the group and shows a **⟲ Flip N** pill above it; a double-tap flips at once. **Undo**, **Reset**, "Moves 1 of 3" and **Done** in the dock. Everyone else sees the same moves animate.
  - **Motion and sound:** moved blocks settle with a short blur, a flipped group turns over, "Undercut!" from the Narrator with a cue and a haptic tap; cues quiet for in-person guests.
  - **The unmasking** with its "The house's ways" panel, stepping through each walk on a small board; Arabic mirrored, with every block, tower and number kept left to right.
  - Checked by playtest.
- `scripts/seat.mjs` can seat guests in the opening window, the Undercut, and a build with you as the Mason.

### 6. Prints every block's sign and number, and checks the Jewel palette under colour-blind vision

- Every block shows its number, and every Brick its sign (`+`, `−`, `×`), on every screen where a block appears (the board, a drag, the unmasking's small boards, the Explainer). Capstones carry no sign, so a block's kind is always readable without colour.
- The Jewel colours (navy Capstone, teal `+`, crimson `−`, amber `×`, and the gold floor) pass the house's palette rule: every pair, and each against the background, at least ΔE 20 under simulated protan, deutan and tritan vision, checked by a script in CI; any colour that fails is adjusted, staying our own (never the show's red `+`, green `−`, yellow `×` and purple numbers).
- In greyscale and under each simulation, a guest can read a tower aloud correctly. Checked by playtest.

### 7. Plays The Follies round a table of three to six

- The Follies' entry as match data on the Folly match type, for 3–6 guests: 5 Laurels to win, 10 Commissions with a Mason at most, otherwise The Folly's settings. Its English and Arabic name (النزوات), rules summary, Rules card, think time 2 min / 30 s, an Explainer script (with the four-guest worked example) and video, and the library entry check at 3, 4, 5 and 6 guests.
- **Pledging:** any guest at the table pledges; the Undercut takes any strictly lower Pledge from a guest who hasn't pledged, and ends at its deadline, once every guest who is here has pledged, or once the lowest is 1. The Pledge windows wait only for guests who are here.
- **Absent Mason:** the 5 s Grace when the build starts or when they drop; still away at its end, the build is checked as it stands at once.
- **Leaving:** placed last as the Soirée rules; a leaver never pledges again; a Mason who leaves mid-build fails at once, the board left as it is, with no change to their Laurels.
- **Ending and Ranking:** a guest reaches 5 Laurels, the 10th Commission with a Mason ends, 3 skipped in a row, or no Commission can be made. Ranking by Laurels, then towers that stood; still level share a place; leavers below everyone.
- **Views:** every guest's Laurels and Pledge in seat order; onlookers see a neutral table. Leak property at 3, 4, 5 and 6 guests. The unmasking lists every guest's Laurels.
- The client's rival strips fit 5 rivals above the board, and `scripts/seat.mjs` can seat The Follies. Checked by playtest, at 6 guests on a 375×667 phone.

## Acceptance criteria

- A best of three can draw The Folly, teach it once, and play it to a win or a replayed tie.
- A Soirée of 3 to 6 guests can draw The Follies and play it to a Ranking.
- Every Commission can be built in its house's way, and no guest or onlooker can learn a house's way before the unmasking (fast-check).
- Every starting board passes the CI check, and the palette passes the colour-vision check.
- `npm run typecheck` and `npx vitest run` pass.

## After it lands (a person, not Sandcastle)

- Render both Explainers with `npm run build:videos`, generate their English and Arabic narration with `npm run build:narration` (needs the narration key), and commit the files. Until then the Explainers play with captions only.
- Generate the Folly's sound cues (a block's soft clack on a drop, a flip's turn, the Undercut sting) and commit them in place of any placeholders.

## Out of scope

- A practice board: guests study the board and only the Mason moves blocks (the user's choice).
- A solver at play time, or showing the fewest possible moves.
- `÷` blocks, or blocks above 7.
- Pledges above 9.
