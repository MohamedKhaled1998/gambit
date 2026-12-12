# [spec] The Murmur: one guest keeps a Password and murmurs words near it, while the table names it in sealed Hunches

ClickUp: [123u8tyujqt](https://app.clickup.com/t/123u8tyujqt)

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Rules: `match-library.md` (The Murmur; Library-wide rules), `game-design.md` (Salon seats and the clock; The Soirée; The clock and hidden information; Stack and architecture), `GLOSSARY.md` (Keeper, Keeping, Listener, Password, Password bank, Murmur, Nearness, The bar, Veil, Echo, Hunch, Roses), `arabic-glossary.md`, [ADR 0002](../adr/0002-salon-beside-the-duel.md), [ADR 0004](../adr/0004-one-match-type-interface-ending-in-a-ranking.md). Waits on 05 (one match-type interface ending in a Ranking), 08 (The Salon and the Soirée), 11 (explainer videos) and 12 (Arabic). Built last of 13–17: its word data and the Arabic review come first.

## Problem

Every match in the library is about numbers, cards, tiles, time or memory; none is played with words. And no Salon match lets one guest perform for the whole table: give away just enough for the others to reach an answer, without giving it away so fast that they score instead.

## Solution

- A new match type, **Murmur**, with one library entry: **The Murmur**, a Salon match for 3–6 guests. There is no Duel entry. Settings (Veils, the bar, Murmurs per Veil, timings, Roses) are match data. The vocabulary, the Password bank and the Nearness table are data built offline.
- **Keepings:** every guest is the **Keeper** once, in seat order. A Keeper picks a **Password** from three dealt from the **Password bank**. The other guests are **Listeners**.
- **Up to three Veils a Keeping.** In each, the Keeper makes up to 6 **Murmurs** in 45 s. Each is public at once with its **Nearness**, a percentage. The first to reach **the bar** (95.0%) is the **Echo** and ends the search. If none reaches it, the nearest Murmur is the Echo and the Keeper scores nothing for that Veil.
- **Hunches:** each Listener seals one word in 25 s. All are revealed in two beats: first the words alone, then 2 s later the Password opens and any right Hunch is marked.
- **Roses:** a right Hunch takes 3 / 2 / 1 in the first / second / third Veil and ends the Keeping. A Keeper who cleared the bar while nobody named the Password takes +1 / +2 / +3. The Ranking goes by Roses, then right Hunches; guests still level share a place.
- **Nearness is stored data, never a live model.** It is ranked per Password over a bilingual English / Modern Standard Arabic vocabulary, and shown as a percentage derived from rank: 99.9% is the nearest word and 95.0% the 15th. The table stays on the server; a match copies only its dealt Passwords' rows into its state (ADR 0005, ticket 2).
- **Our own layout:** the Ladder. Three rose stakes, a trail of earlier Echoes, the current Veil nearest first with the bar as a gold thread, and Hunches in a list. Nothing is copied from the TV show whose hidden-word round inspired the mechanics: not its board with three side-by-side columns, its two percentage bands, its stakes under the columns, its answer cards over the contestants, or its words.
- **Colour-blind guests:** the Murmur needs no colour-blind ticket, because it is all words and numbers. Nothing on its screen relies on gold alone: every Nearness is written, a stake taken carries ✓ and one lost ✕ (and is struck through), the Echo is labelled "Echo", and a right Hunch carries ✓, a rose and its Roses.
- The design came from a grill session and a phone prototype (`prototypes/hidden-word/`, kept uncommitted as a playtest reference). The chosen layout is its variant C, "Ladder %"; variants A, the show-like board, and B are rejected.

## Tickets

### 1. Builds The Murmur's word data offline: a bilingual vocabulary, a Password bank and a Nearness table

- An offline script, run by hand and never in CI or at deploy, under `scripts/murmur-words/`, writes committed data files under `src/content/`. Its README says how to run it again.
- **Vocabulary:** about 2,000–3,000 concrete-ish nouns.
  - The English comes from **`wordfreq`**, whose data is CC BY-SA 4.0. Credit it where the game credits third-party assets, and record that the derived word list is shared alike.
  - Each entry is an English / Modern Standard Arabic pair with a stable id: a bare singular with no vowel marks. The Arabic is drafted by the script or seeded from Wiktionary (also CC BY-SA). MUSE's dictionary is non-commercial and must not be used.
  - Pairs whose main senses differ (date, bank, عين) are dropped or sense-tagged.
- **Password bank:** about 300 entries of the vocabulary, concrete and nameable. Each has a **banned list**: its own forms, compounds and direct translations (for *sunflower*: sun, flower).
- **Nearness:**
  - Each word is embedded in a concept template ("Represent the semantic concept: {word}").
  - A pair's closeness to a Password is the mean of its English and its Arabic cosine similarity.
  - The whole vocabulary is ranked per Password, and the percentage is derived from rank: 99.9% for rank 1, 95.0% for rank 15, about 40% for rank 300, and under 40% beyond. The exact curve is in the prototype's `pctOf`.
  - Each value is stored to one decimal and is never computed at play time.
- **The model hand-check:** compare **BGE-M3** (MIT, run locally) with **OpenAI text-embedding-3-large** on about 30 sample Passwords. The script writes both models' top 20 for each, side by side, in a review sheet. Keep the model whose neighbour lists read better, and record the choice and why in the README. This needs the OpenAI key in `.env`; no single-word Arabic benchmark exists, hence the hand check.
- **The top-20 review:** the script writes every Password's top 20 to a review file. The review flags odd neighbours (words with several senses, quirks of the source text), merges near-duplicates and fills the banned lists. The file is committed with its review marks; the script reads them back and drops or merges what was flagged.
- **Arabic normalisation** for matching typed text: أ/إ/آ → ا, ة → ه, ى → ي, vowel marks stripped. CI checks that no two entries normalise to the same form in a language.
- **CI data checks:**
  - every Password is in the vocabulary;
  - every word on a banned list is in the vocabulary;
  - every Password ranks every other vocabulary entry exactly once;
  - Nearness falls as rank rises;
  - exactly 15 entries per Password are at or over the bar.

### 2. Copies only the dealt Passwords' Nearness rows into a match's state, and keeps the table off every phone

- **The tension:** `game-design.md` (Stack and architecture: Content) says "a series copies a match's definition into its state when it is drawn, so a deploy never changes a running series". But the Nearness table, about 300 Passwords × 3,000 words, is far too big to copy into every state.
- **The decision**, recorded as a short **ADR 0005**, `docs/adr/0005-murmur-copies-only-dealt-nearness-rows.md` (`match-library.md` already links it):
  - The Murmur's definition carries the vocabulary and the Password bank's ids, but not the Nearness table.
  - When the match starts, the engine deals every Keeping's three choices from the seed. It copies into the match state only those Passwords' rows (one Nearness per vocabulary entry, stored compactly) and their banned lists: at most 18 rows, about 150 KB.
  - A deploy never changes a running match.
- A note on that `game-design.md` line points to ADR 0005.
- **Off the phones:** no view, message or static asset carries a Nearness the table doesn't already show in a Murmur. Clients get the vocabulary (both languages, no Nearness) as a static asset for autocomplete.
- Engine tests:
  - the state after `start` holds exactly the dealt Passwords' rows;
  - a different bundled table after `start` changes nothing in the match;
  - the same seed deals the same choices.

### 3. Plays a Keeping of The Murmur: choosing, the Veils' searches, the Hunches, the two-beat reveal and the Roses

- Settings as match data:

  | Setting | Value |
  |---|---|
  | Guests | 3 to 6 |
  | Keepings | one per guest, in seat order from the first seat |
  | Passwords dealt | 3, from the seed; no Password is dealt twice in a match |
  | Choosing | 10 s |
  | Veils a Keeping | 3 at most |
  | The bar | 95.0% Nearness |
  | Murmurs a Veil | 6 at most |
  | Search | 45 s a Veil |
  | Hunches | 25 s, a sealed step |
  | Reveal | 5 s: the words for 2 s, then the right Hunches for 3 s |
  | Password shown at the Keeping's end | 4 s |
  | Keeper's Roses | +1 / +2 / +3 for clearing the bar unnamed in Veil 1 / 2 / 3 (6 at most) |
  | Listeners' Roses | 3 / 2 / 1 for a right Hunch in Veil 1 / 2 / 3 |

- **Choosing:** action `choose` with one of the three dealt. If no choice is made in time, the Password is the first one dealt (the worst result).
- **The search:** action `murmur` with a vocabulary id, from the Keeper only.
  - It is refused, without using up a Murmur, for an unknown word, the Password itself, a word on its banned list, or a word already murmured this Keeping.
  - The first Murmur at or over the bar is the Echo and ends the search at once.
  - If 6 Murmurs or 45 s run out first, the nearest Murmur is the Echo, and the Keeper scores nothing for the Veil.
  - With no Murmur at all there is no Echo, the Keeper scores nothing, and the Hunches still happen.
- **Hunches:** a sealed step (the shared engine piece). Action `hunch` with a vocabulary id, from a Listener; it is final.
  - The step ends once every Listener who is here has sealed, or at 25 s.
  - A Listener who sealed nothing has a wrong Hunch (the worst result).
  - A Hunch matches the Password by vocabulary entry, never by spelling, so an English Hunch and its Arabic pair are the same Hunch.
- **Reveal, beat 1** (2 s): every Hunch shown as a word, with no sign of which is right.
- **Reveal, beat 2** (3 s): the right Hunches, the Password if anyone named it, and the Roses move.
- **Scoring a Veil:**
  - Every Listener who named the Password takes the Veil's Roses, and the Keeping ends.
  - If nobody did and the Keeper cleared the bar, the Keeper takes +1/+2/+3, and the next Veil starts. Roses already taken are kept.
  - If nobody did and the Keeper missed the bar, nobody scores, and the next Veil starts.
- **Keeping end:** after a right Hunch or the third Veil, the Password is shown to everyone for 4 s, then the next Keeper in seat order chooses.
- Engine tests with scripted guests and a fixed seed, at exact deadlines:
  - each refusal;
  - an Echo on the first Murmur;
  - the sixth Murmur under the bar;
  - a search with no Murmur;
  - a Listener who never seals;
  - a right Hunch in each Veil;
  - two right Hunches at once;
  - the Keeper's Roses kept after a later right Hunch.

### 4. Ranks The Murmur by Roses, then right Hunches, with Passwords and Hunches hidden until their reveal

- **Ending:** after every guest still in has kept once.
- **Ranking:** more Roses; on equal Roses, more right Hunches; still level, a shared place. Guests who left are below everyone. It is never replayed.
- **Absent guests:**
  - A Keeper absent when a search opens gets the 5 s Grace; then the search ends with no Murmur.
  - A Keeper absent at choosing gets the first Password dealt.
  - An absent Listener has a wrong Hunch, and the sealed step waits only for guests who are here.
- **Leaving:**
  - Placed last, as the Soirée rules.
  - Leaving during one's own Keeping ends it at once: the Password is shown, and nobody scores for that Keeping.
  - A guest who has left takes no Keeping and seals no Hunch.
- **Views:**
  - **The Keeper** sees their three dealt choices while choosing, then their Password.
  - **Everyone**, guests and onlookers alike, sees:
    - whose Keeping it is, which Veil, and the clock;
    - every Murmur with its Nearness as it is made, each Echo, and the bar;
    - every guest's Roses and right Hunches, and absent markers;
    - the sealed count ("Sealed · 2 of 3", never who).
  - A Listener sees their own Hunch once sealed. Every other Hunch reaches anyone only at beat 1, and whether it is right only at beat 2.
  - The Password reaches Listeners and onlookers only at beat 2 when named, or at the Keeping's end.
  - The choices not picked are never shown to anyone, not even at the unmasking.
- **Unmasking:** for each Keeper in seat order:
  - their Password;
  - every Murmur with its Nearness, and each Echo;
  - every Hunch, right or wrong;
  - who took which Roses;
  - the Password's five nearest words.
- **Leak property** (fast-check, 3 to 6 guests):
  - changing the Password, or the choices not picked, never changes a Listener's or an onlooker's view before its reveal;
  - changing one Listener's Hunch never changes another guest's view, or an onlooker's, before beat 1;
  - no view ever holds a Nearness for a word that hasn't been murmured.
- `presence` sets absent markers. `leave` applies the Leaving rule above.

### 5. Draws The Murmur on a phone: the Ladder, the Password card and the Hunches

- In the shell, top to bottom:
  - the header ("Ana keeps · second Veil", the clock);
  - the seats with their Roses, the Keeper tagged;
  - the stage;
  - one docked primary button.
- **The Password card** beside the Keeper's mask: open for the Keeper, sealed with wax for everyone else until beat 2 or the Keeping's end.
- **The Ladder** (the prototype's variant C):
  - **Three rose stakes:** ❀+1, ❀+2, ❀+3. The current one is outlined and marked "now"; one taken is gold with ✓; one lost is struck through with ✕.
  - **A trail of earlier Echoes**, one line each: the Veil, the word, its Nearness, and "✓ over the bar" or "✕ under the bar".
  - **The current Veil:** its Murmurs nearest first, each a row with the word, a bar as wide as its Nearness, and the percentage written. Above the gold thread "the bar · 95%" sits the Echo only, labelled "Echo"; an Echo under the bar is labelled where it falls. Dashed dots count the Murmurs left.
- **Hunches:** a two-column list of the Listeners (mask, name, Hunch).
  - While sealing: wax-sealed, except your own, which only you see.
  - Beat 1: every word turns up at once.
  - Beat 2: a right one turns gold, with ✓, a rose and "+3" (+2, +1).
- **Input:** an autocomplete field over the vocabulary in the device language, with normalised Arabic, docked above the primary button. **Murmur** for the Keeper, with "4 of 6 Murmurs left · the bar is 95%"; **Seal Hunch** for Listeners. Only listed words can be sent.
- **Choosing:** three sealed cards that only the Keeper sees, each with its other-language pair underneath.
- **Motion and sound:** a Murmur's row eases into place. A soft cue sounds when an Echo lands and when beat 2 opens. A haptic tap on Murmur and on Seal Hunch.
- Arabic mirrored. Every word is shown in the device language, so English and Arabic guests share a table.
- `scripts/seat.mjs` can seat guests at choosing, mid-search, during the Hunches and at each reveal beat.
- Checked by playtest at 3 and 6 guests on a 375×667 phone.

### 6. Keeps the Ladder on screen while the keyboard is up, an exception to "nothing scrolls"

- `game-design.md` (Screens: "nothing scrolls during play") gains one exception. While the on-screen keyboard is up for the Murmur's field, the visible viewport shrinks, so:
  - the stage reflows into what is left;
  - the current Veil's Ladder and the field stay visible;
  - the seats and the trail may collapse to one line;
  - nothing scrolls under the guest's finger.
- In the client, follow `visualViewport` (or `interactive-widget=resizes-content`, where supported) to size the shell to the visible height while the field has focus, and restore it on blur.
- Checked by playtest on iOS Safari and Android Chrome at 375×667: with the keyboard up, the Keeper sees every Murmur of the current Veil and the field together.

### 7. Teaches The Murmur with an Explainer, a worked example in English and Arabic, and think time

- The library entry in English and Arabic, using the `arabic-glossary.md` words (الهمس، الحارس، حراسة، منصت، كلمة السرّ، همسة، القُرب، العتبة، ستار، صدى، حَدْس، ورود). It holds:
  - the name and rules summary;
  - the Rules card, with no worked example;
  - think time of 90 s / 30 s;
  - the Explainer script from the library's outline.
- **The worked example**, written in both languages and the same in each:
  - Ana keeps *honey* (عسل). Her first Murmur, *bee* (نحلة), is 92.4%, under the bar; her second, *hive* (خلية), is 96.8%, the Echo.
  - Ben seals *wax* (شمع), Cleo *sugar* (سكر) and Dev *nectar* (رحيق). Nobody named it, so Ana takes +1.
  - In the second Veil, *jar* (برطمان) is the Echo at 95.6%. Ben seals *honey* and takes 2 Roses, and the Keeping ends.
  - Its Nearness values are written into the script as data, and the review checks them against the real table once it exists.
- The Arabic narration is fitted to the video, as spec 11 does.
- The Explainer video (`video/`): language-neutral, about 45–60 s, in the Ladder's look. Its words appear as captions in the room language.
- The entry passes the library entry check, with a simulated run at 3, 4, 5 and 6 guests, and the Soirée draws The Murmur from the allowed matches when 3–6 guests are seated.

## Acceptance criteria

- A Soirée of 3 to 6 guests can draw The Murmur, teach it once, and play every Keeping to a Ranking.
- No guest or onlooker can learn a Password, the choices not picked, a Hunch before beat 1, or a Nearness for a word nobody murmured (fast-check).
- Only the dealt Passwords' Nearness rows are ever in a match's state; the table never reaches a phone.
- The word data passes its CI checks, and wordfreq is credited.
- `npm run typecheck` and `npx vitest run` pass.

## Before it ships (a person, not Sandcastle)

- **Name who does the native-speaker Arabic review**, then have them review:
  - every vocabulary pair, its Modern Standard Arabic form and its sense;
  - the Arabic side of the top-20 review for each Password;
  - the Arabic worked example;
  - the Arabic Rules card and captions, in the register of `arabic-glossary.md`.
  
  The Murmur doesn't ship until it's done.
- **Sign off the model hand-check and the top-20 review** (ticket 1): that the neighbour lists read as fair to a person in both languages.
- **Playtest tuning:** the bar (95.0%), Murmurs a Veil (6), the search (45 s), Hunches (25 s), Roses 3/2/1 and +1/+2/+3. Also whether the Ladder and the keyboard fit at 6 guests on a 375×667 phone.

## After it lands (a person, not Sandcastle)

- Render the Explainer with `npm run build:videos`, generate its English and Arabic narration with `npm run build:narration` (needs the narration key), and commit the files. Until then, it plays with captions only.
- Generate the Murmur's sound cues (Echo, beat 2) and commit them in place of any placeholders.

## Out of scope

- A Duel entry.
- A live embedding model or any network call at play time.
- Free typing of words outside the vocabulary, or other languages.
- Showing a Hunch's Nearness, before or after the reveal.
