# [spec] The Lanterns: two guests show hidden Fortunes one Lantern at a time, seeing only the glow

ClickUp: [123u8tyuhyc](https://app.clickup.com/t/123u8tyuhyc)

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Rules: `match-library.md` (The Lanterns; Library-wide rules), `game-design.md` (The series; The clock and hidden information; Stack and architecture), `GLOSSARY.md` (Lantern, Glow, Garland, Fortune, Showing), `arabic-glossary.md`. Waits on 05 (one match-type interface ending in a Ranking), 11 (explainer videos) and 12 (Arabic).

## Problem

No match in the library is about reading a rival from a partial clue and spending a fixed budget across a match. The Vigil spends a budget, but blind; nothing lets a guest see part of what the rival committed and answer it.

## Solution

- A new match type, **Lanterns**, and its first match, **The Lanterns**: a Duel match drawn in the series like any allowed match. Settings (Lanterns, Fortune range, copies, total, timings, Showings) are match data.
- Each guest builds a secret **Garland**: seven **Lanterns**, each hiding a **Fortune** 0–9, never going down from left to right, none more than twice, 30 or less in all. Building is a 3-minute sealed step; a missed Garland is the pending one if valid, otherwise a random valid one drawn from the seed.
- Seven **Showings**. The leader shows a Lantern and the rival sees only its **glow** (dim, low, bright, brightest, fixed by position), then answers with one of theirs; both Fortunes are revealed and the higher wins, equal is Even. 20 s a play; a missed play shows the leftmost unshown Lantern. The first leader is drawn; then the winner leads, and an Even passes the lead. The result shows for 3 s.
- Most Showings won wins; the match ends early once a lead is greater than the Showings left; level after seven is a tie, replayed.
- A guest sees their own Garland, the rival's shown Lanterns in order with glow (and Fortune once revealed), and the rival's unshown Lanterns only as a cluster by glow, never by position. The unmasking shows both Garlands with each Lantern tagged by its Showing.
- Each glow carries 1–4 rays so it is never told by brightness alone.
- The design came from a grill session and a phone prototype (`prototypes/gradation/`, kept uncommitted as a playtest reference; the chosen play layout is its variant C, the Garland).

## Tickets

### 1. Lets two guests build and seal a Garland

- Settings from match data: 7 Lanterns, glow by position `dim low bright brightest bright low dim`, Fortunes 0–9, at most 2 copies, total 30 or less, 3 min to build.
- Action `sealGarland` with seven Fortunes; the engine rejects an invalid Garland with its reason (goes down, a Fortune three times, over 30, out of range, wrong length). Sealing is final; "1 of 2 ready"; the step ends once both have sealed or at its deadline.
- Pending Garlands: action `setGarland` (private, changeable). At the deadline a complete, valid pending Garland is sealed; anything else is replaced by a random valid Garland drawn uniformly from the seed.
- The Garland check is a pure engine function the client calls for the pad (as the Cipher's secret check): for a partial Garland and a chosen Lantern, each Fortune 0–9 is allowed or carries its reason (below the Lantern to its left, above the one to its right, already used twice, no way left to stay at 30 or less).
- Engine tests with scripted guests and a fixed seed for each of these, at the exact deadline, and a property test that every drawn Garland is valid.

### 2. Plays seven Showings, where the rival sees only the glow before answering

- The first leader is drawn from the seed and shown to both. Action `show` with a Lantern; a pending choice (`choose`) is private and changeable until `show`.
- The leader has 20 s; once they show, the glow is public and the follower has 20 s. A missed play shows the guest's leftmost unshown Lantern. Both Fortunes are revealed together; the higher wins the Showing, equal is Even; the result holds 3 s, then the next Showing.
- The winner leads the next Showing; after an Even the lead passes to the other guest.
- The engine rejects showing a shown Lantern, showing out of turn, and any play during the result.
- Engine tests for each, at exact deadlines, including a guest who misses every play.

### 3. Wins The Lanterns on Showings won and ends it early once a lead can't be caught

- After the seventh Showing, more Showings won wins; level is a tie, `[[a, b]]`, which the series replays with fresh Garlands. The match ends once a lead is greater than the Showings left; a lead equal to them doesn't end it.
- A guest's view: their own Garland and which Lanterns are shown; who leads; both scores; the clock; the rival's shown Lanterns in order with glow and Fortune once revealed; the rival's unshown Lanterns as counts per glow. Never the rival's Garland, a Fortune before its reveal, a pending choice, or a shown Lantern's position.
- Onlookers: who leads, the scores, each shown Lantern's glow, revealed Fortunes, both glow clusters.
- Unmasking: both Garlands in order with every Fortune, each Lantern tagged with its Showing, every Showing's two Fortunes and winner or Even, the settling Showing highlighted.
- Leak property (fast-check): changing only one guest's Garland or pending choice never changes the other's view, nor an onlooker's, before the unmasking; in particular a shown Lantern's position never reaches the rival's view.
- `presence` and `leave` do nothing.

### 4. Teaches The Lanterns with an Explainer and think time and draws it in a series

- The library entry in English and Arabic (`arabic-glossary.md` words: الفوانيس، فانوس، إكليل، نصيب، عرض، وهج): name, rules summary, Rules card (no worked example), think time 90 s / 30 s, Explainer script from the library's outline, with the Arabic script fitted to the video.
- The Explainer video (`video/`), language-neutral, ~45–60 s, in the match's own look.
- The entry passes the library entry check; the series draws The Lanterns from the allowed matches.
- Client, in the shell: building (seven Lanterns, 0–9 pad greyed with reasons, running total, Seal docked); play in the Garland layout (rival's shown Lanterns and glow cluster at the top, the Showing in a central spotlight, seven ✓/✕/= marks, your Garland hung as a curve at the bottom, Show docked); waiting messages per the library; a haptic tap on show and on each reveal; the unmasking; Arabic mirrored. Checked by playtest.
- `scripts/seat.mjs` can seat guests at the building step and at a Showing.

### 5. Marks every glow with 1 to 4 rays for colour-blind guests

- Each Lantern carries rays by glow: 1 dim, 2 low, 3 bright, 4 brightest, on every screen where a Lantern appears (building, play, the glow cluster, the unmasking, the Explainer).
- Game text names a glow with its rays where it matters ("a 3-ray Lantern"), in English and Arabic.
- A glow can be told apart in greyscale and under simulated protan, deutan and tritan vision. Checked by playtest.

## Acceptance criteria

- A best of three can draw The Lanterns, teach it once, and play it to a win or a replayed tie.
- Neither guest nor any onlooker can learn the other's Garland, a Fortune before its reveal, or a shown Lantern's position before the unmasking (fast-check).
- Every Garland in play is valid, including drawn ones.
- `npm run typecheck` and `npx vitest run` pass.

## After it lands (a person, not Sandcastle)

- Render the Explainer with `npm run build:videos` and generate its English and Arabic narration with `npm run build:narration` (needs the narration key), then commit the files. Until then the Explainer plays with captions only.

## Out of scope

- A Salon Lanterns (it needs its own library entry; a candidate: one guest leads, everyone else answers, the single highest Fortune wins).
- Any tie-break on level Showings.
