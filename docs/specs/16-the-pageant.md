# [spec] The Pageant: real flags glide past, quicker each Parade, and guests find the ones they saw among lookalikes

ClickUp: [123u8tyuj0t](https://app.clickup.com/t/123u8tyuj0t)

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Rules: `match-library.md` (The Pageant; The Cavalcade; Library-wide rules), `game-design.md` (The series; Salon seats and the clock; The Soirée; The clock and hidden information; Stack and architecture), `GLOSSARY.md` (Procession, Parade, Search, True flag, Decoy, Lookalike, Sightings, Seal time), `arabic-glossary.md`, [ADR 0004](../adr/0004-one-match-type-interface-ending-in-a-ranking.md). Waits on 05 (one match-type interface ending in a Ranking), 08 (The Salon and the Soirée), 11 (explainer videos) and 12 (Arabic).

## Problem

No match in the library tests memory. Every match asks a guest to reason, bluff or bid; none asks them simply to remember what they saw and pick it out from things that look almost the same, which anyone at a party can play at once without learning a system.

## Solution

- A new match type, **Pageant**, with two library entries: **The Pageant**, a Duel match, and **The Cavalcade**, its Salon entry for 3–8 guests. Settings (sequence lengths, Parades and their speeds, grids, true flags, lookalike shares, timings) are match data; the flag bank and its lookalike groups are data.
- **Real flags:** 195 (the 193 UN members, Palestine and the Vatican), each with an English and an Arabic name, an open-licensed image, and **lookalike groups**, each marked as differing only in hue, shade or proportions (**hue-only**) or in shape or emblem.
- **Three Processions, each harder.** A **Procession** is a sequence of flags (8, 10, 12) shown in **Parades**, each quicker than the last (1.2 / 1 / 0.8 s a flag; 1 / 0.8 / 0.6 s; 0.9 / 0.6 s). Each flag glides across the stage, alone; the server sends each flag as it shows. Then the **Search**: a sealed step on a four-column grid (12, 16, 20 flags) holding 3, 4 or 5 **true flags** among **decoys**, a growing share of them **lookalikes** (⅓, ½, ⅔). 40 s, 50 s, 60 s.
- **Marking:** a guest marks at most as many flags as there are true flags, into a tray of slots under the grid; **Seal** makes them final early; marks standing at the deadline count. Then a 10 s reveal.
- **Sightings:** 1 per true flag marked, 0–12 a match. Ties go to the lower total **seal time**. The Pageant: still level is a tie, replayed; the match ends early once a lead is greater than the true flags left. The Cavalcade: all three Processions, Ranking by Sightings then seal time, still level share a place.
- **Hidden information:** the sequence is public as it shows but never sent ahead of the screen; each guest's marks and which cells are true flags stay hidden from every guest and onlooker until the reveal.
- **Colour-blind guests:** two flags of a hue-only lookalike group never appear in the same Procession, checked in CI; groups that differ in shape or emblem stay. Nothing is copied from the show's flag set or order.
- **Our own structure:** quickening Parades, gliding flags, four-column grids, Processions that grow, the tray of slots and the seal-time tie-break.
- The design came from a grill session and a phone prototype (`prototypes/flags/`, kept uncommitted as a playtest reference; the chosen Search layout is its variant B, the slot tray; it predates the quickening Parades, gliding flags and four-column grids).

## Tickets

### 1. Draws each Procession from a bank of 195 real flags and their lookalike groups

- The flag bank as data: the 193 UN members, Palestine and the Vatican, each with a stable code (ISO 3166-1 alpha-2), an English and an Arabic name, its image's true proportions, and an SVG from **`flag-icons`** (MIT). Confirm the licence: commit its notice beside the images and credit it where the game credits third-party assets. Arabic names start from Unicode CLDR's Arabic territory names (Unicode licence) and are reviewed later (see the spec's *Before it ships*).
- **Lookalike groups** as data: each group lists its flags and is marked `hue-only` (differ only in hue, shade or proportions: Ireland / Côte d'Ivoire / Italy, Chad / Romania, Indonesia / Monaco, Netherlands / Luxembourg…) or `shape` (differ in layout, emblem or charge: Indonesia / Poland, Russia / Slovakia / Slovenia, Egypt / Syria / Iraq / Yemen, Nicaragua / El Salvador / Honduras…). A flag may be in several groups.
- The Pageant's Procession settings as match data:

  | | Procession 1 | Procession 2 | Procession 3 |
  |---|---|---|---|
  | Flags in the sequence | 8 | 10 | 12 |
  | Parades, time per flag | 1.2 s, 1 s, 0.8 s | 1 s, 0.8 s, 0.6 s | 0.9 s, 0.6 s |
  | Grid (4 columns) | 12 | 16 | 20 |
  | True flags | 3 | 4 | 5 |
  | Lookalike share of the decoys | ⅓ | ½ | ⅔ |
  | Search | 40 s | 50 s | 60 s |

- **Drawing a Procession from the seed:** draw the sequence; pick the true flags from it (the rest of the sequence is left out of the grid); fill the decoys with lookalikes (from `shape` groups of the sequence's flags) at the share above, rounded down, and unrelated flags for the rest; shuffle the grid. Every flag in a Procession is distinct; no flag appears in two Processions of a match; and the colour-blind rule of ticket 5 holds. When too few lookalikes are left, unrelated flags fill the gap.
- Engine tests: the same seed gives the same three Processions; each Procession's counts match its settings; true flags are always in the sequence and decoys never are; no flag repeats in a match; a tie replay draws fresh Processions.

### 2. Plays a Procession of The Pageant: the Parades flag by flag, the Search and the reveal

- Timings as match data: Parades as ticket 1; 0.5 s empty pause between Parades; 3 s gap before the Search; 10 s reveal.
- **The Parades** run on the server's clock: one `tick` per flag, so a guest's view holds only the flag on screen now (its code and where it is in the Parade, never the sequence). The view carries the flag's start time so phones glide it in step. During the empty pause and the gap the view holds no flag. The clock never pauses for anyone; a guest who drops returns to the flag showing now.
- **The Search** is a sealed step (the shared engine piece): every guest still in the match acts at once.
  - Action `mark` with a grid cell and `unmark` with a cell: private, changeable, rejected outside the Search, after Seal, on an unknown cell, or past the limit (as many marks as true flags).
  - Action `seal`: final; records the server's seal time from the Search's opening.
  - The Search ends at its deadline or once every guest who is here has sealed. Marks standing then count, sealed or not; a guest with no marks scores 0 (the step's worst result). A guest who didn't seal counts the full Search time.
- **The reveal** (10 s): the true flags, every guest's marks and Sightings for the Procession, then the next Procession; no ready counter.
- Engine tests with scripted guests and a fixed seed for each rule, at exact deadlines: a mark at the limit, a mark after Seal, a guest who never acts, a guest away for the whole Search, early end when both seal.

### 3. Wins The Pageant on Sightings, then seal time, with marks hidden until each reveal

- **Sightings:** 1 per true flag marked, no penalty for a decoy. **Seal time:** the sum over Processions.
- **Ending early:** the match ends after a reveal once a guest leads by more Sightings than the true flags left in the remaining Processions (more than 9 after Procession 1, more than 5 after Procession 2); a lead equal to them doesn't end it.
- **Win:** more Sightings; on equal Sightings, the lower total seal time (to the tenth of a second as the server measured it). **Tie:** both level, `[[a, b]]`, which the series replays with fresh Processions.
- **A guest's view:** during a Parade, the flag showing now; in the Search, the grid, their own marks and whether they have sealed, the count of guests here who have sealed ("Sealed · 1 of 2", never who), and the clock; at each reveal, the true flags with names, both guests' marks, Sightings and seal times; both guests' Sightings so far. Never the sequence ahead of the screen or after the Parades end, which cells are true flags before the reveal, or the rival's marks or seal before the reveal.
- **Onlookers** see the public view: the flag showing now, the grid, the sealed count and every reveal; never a guest's marks or the true flags before the reveal.
- **Unmasking:** for each Procession, its sequence in order, its grid with the true flags highlighted and named, and each guest's marks right or wrong; each guest's Sightings per Procession and total seal time; whether Sightings or seal time decided it, highlighted.
- Leak property (fast-check): changing only one guest's marks or seal never changes the other's view, nor an onlooker's, before the reveal; changing a Procession's true flags or unshown sequence never changes any view before it is shown or revealed.
- `presence` and `leave` do nothing.

### 4. Teaches The Pageant with an Explainer and think time and draws it in a series

- The library entry in English and Arabic, using the `arabic-glossary.md` words (الاستعراض، موكب، مرور، البحث، علم حقيقي، علم خادع، شبيه، لمحات، زمن الختم): name, rules summary, Rules card (no worked example), think time 90 s / 30 s, and an Explainer script from the library's outline with its worked example, the Arabic script fitted to the video.
- The Explainer video (`video/`): language-neutral, about 45–60 s, in the match's own look, its flags none of the show's.
- The entry passes the library entry check, and the series draws The Pageant from the allowed matches.
- Client, in the shell:
  - **A Parade:** one flag at a time, gliding in from the reading side and out the other, fully on screen for its time, in a fixed 3:2 frame at the flag's true proportions (Nepal stays a pennant, Switzerland square). Nothing else on the stage: no Parade counter, no progress track; the empty pause is blank and silent. Every flag's image preloads when the match starts.
  - **The Search:** the four-column grid fills the stage (flags about 80×53 px on a 375 px phone); under it a tray of slots, one per true flag, numbered when empty. Tapping a flag marks it into the next slot (a gold frame and a ✓ badge); tapping it or its slot clears it; at the limit the tray pulses. **Seal** docked, becoming "Sealed · 1 of 2". One soft cue as the Search opens; a haptic tap on each mark and on Seal.
  - **The reveal:** ✓ on true flags marked, ✕ on decoys marked, a dashed ○ on true flags missed, the true flags' names, and a small table of Sightings, seal time and totals.
  - **The unmasking** with a tab per Procession; Arabic mirrored, each flag's name in the device language.
  - Checked by playtest, including the spec's *Before it ships* playtest items.
- `scripts/seat.mjs` can seat guests in a Parade, in a Search, and at a reveal.

### 5. Keeps hue-only lookalikes out of the same Procession for colour-blind guests, and copies nothing from the show

- **The rule:** two flags of the same `hue-only` lookalike group never appear in the same Procession, whether in the sequence, in the grid, or one in each. `shape` groups are kept, as lookalikes.
- **CI check against the lookalike data:** over at least 10,000 seeds, every drawn Procession, at every stage of the match, contains no two flags of any `hue-only` group; and every Procession still meets its counts (ticket 1), so the rule never starves a grid.
- **CI data check:** every lookalike group is marked `hue-only` or `shape`; every flag code in a group is in the bank; no group has fewer than two flags.
- **Nothing from the show:** the one round of the show's flags that is known (its ten flags in order and its 25-flag grid) is kept as a test fixture. CI checks that the Explainer's worked example (the only fixed sequence and grid; every other is drawn from the seed) shares none of those flags, and that over 10,000 seeds no Procession's sequence holds five or more of the show's ten.
- A colour-blind guest can tell every pair of flags in a Procession apart, in greyscale and under simulated protan, deutan and tritan vision. Checked by playtest.

### 6. Plays The Cavalcade round a table of three to eight

- The Cavalcade's entry as match data on the Pageant match type, for 3–8 guests, with The Pageant's settings. Its English and Arabic name (استعراض الفرسان), rules summary, Rules card, think time 90 s / 30 s, an Explainer script (with the four-guest worked example) and video, and the library entry check at 3 to 8 guests.
- **The Search** waits only for guests who are here: it ends at its deadline or once every guest who is here has sealed; the sealed count counts guests here ("Sealed · 3 of 5").
- **All three Processions are played;** no ending early.
- **Leaving:** placed last as the Soirée rules; from then on treated as absent, with no marks, and left out of the sealed count.
- **Ranking:** more Sightings; on equal Sightings, the lower total seal time; still level share a place; leavers below everyone. Never replayed.
- **Views:** every guest's Sightings in seat order; onlookers see a neutral table. Leak property at 3 to 8 guests. The reveal and the unmasking list every guest; in the unmasking a tap on a mask switches whose marks the grids show.
- The client's header strip and reveal table fit eight guests, and `scripts/seat.mjs` can seat The Cavalcade. Checked by playtest, at 8 guests on a 375×667 phone.

## Acceptance criteria

- A best of three can draw The Pageant, teach it once, and play it to a win or a replayed tie.
- A Soirée of 3 to 8 guests can draw The Cavalcade and play it to a Ranking.
- No guest or onlooker can learn the sequence ahead of the screen, which cells are true flags, or another guest's marks before the reveal (fast-check).
- No Procession ever holds two flags of a hue-only lookalike group, and none copies the show's flags, checked in CI.
- `npm run typecheck` and `npx vitest run` pass.

## Before it ships (a person, not Sandcastle)

- **Review the lookalike groups:** that every group is a real lookalike, and every `hue-only` / `shape` mark is right, with someone colour-blind or a simulator.
- **Review the Arabic flag names** with a native speaker, in the register of `arabic-glossary.md`.
- **Playtest:** whether 0.6 s per flag (the quickest Parades) is fair on slower phones and networks, given server ticks; whether 80×53 px flags in a 20-flag grid are readable on a 375×667 phone; the glide's speed.

## After it lands (a person, not Sandcastle)

- Render both Explainers with `npm run build:videos`, generate their English and Arabic narration with `npm run build:narration` (needs the narration key), and commit the files. Until then the Explainers play with captions only.
- Generate the Pageant's sound cue (the Search opening) and commit it in place of any placeholder.

## Out of scope

- Original or generated symbols instead of real flags (decision 3 keeps real flags).
- Flags beyond the 195: territories, regions, historical flags.
- Showing flag names during play.
- A penalty for marking a decoy, or not telling guests how many true flags there are.
