# The Murmur copies only its dealt Passwords' Nearness rows into match state

A running game copies a match's definition into its state when drawn so a deploy never changes an active match ([game-design.md](../design/game-design.md)). For The Murmur, the full Nearness table (about 300 Passwords across 2,000–3,000 vocabulary words, ~9.6 MB as JSON) is too large to embed in `MurmurDef`, serialize into every `GameState` SQLite row, or ship to phones.

Therefore:

- `MurmurDef` carries the match's settings, the vocabulary word ids, and the Password bank's ids, never the Nearness table or banned lists.
- `passwords.json` and `nearness.json` stay strictly server- and engine-only. Phones receive `vocabulary.json` (both languages, no Nearness) as a static asset for autocomplete, and views only reveal the Nearness of words actually murmured.
- When `start` opens a Murmur match, the engine deals every Keeping's three choices from the seed (`guests.length * dealtCount`, at most 18 Passwords, with no duplicate Password in a match) and copies only those dealt Passwords' banned lists and Nearness rows into `MurmurState`, stored compactly as index-aligned arrays over `def.vocabulary` (~165 KB at 6 guests).
- After `start`, all Nearness and banned-word lookups read exclusively from the state's copied rows, so a new table deployed later never alters a running match.

## Considered options

- **Embed the full Nearness table in `MurmurDef`.** Rejected: copies ~9.6 MB into every match definition and serialized Durable Object `GameState`.
- **Query the bundled table dynamically at action time.** Rejected: a deploy updating `nearness.json` or `passwords.json` mid-match would change Nearness scores or banned words during an active Keeping, breaking replay determinism and running-match isolation.
- **Copy only the chosen Password's row when a Keeper chooses.** Rejected: still requires reading the global table mid-match after `start`; dealing all Keepings' choices up front in `start` isolates the entire match at creation with at most 18 rows.

## Consequences

- `MurmurState` grows by at most 18 rows (~165 KB for 6 guests), small enough for Durable Object SQLite state while keeping the full ~9.6 MB table out of state and off clients.
- Engine tests can inject or swap a `MurmurTable` around `start` to prove a running match is isolated from subsequent table changes.
- Replays from stored initial state and action logs remain exact across deploys.

## Note (2026-12-13): the Worker bundles a packed copy

Bundled as JSON, the table made the Worker 11.2 MB (3.3 MB compressed, over the Workers Free plan's 3 MB) and slowed every cold start. `nearness.json` stays the source of truth, but the Worker now bundles `nearness-table.ts`, which `npm run build:nearness` packs from it: one 16-bit Nearness per Password and word, in tenths of a percent, as one base64 string (2.2 MB, 1.1 MB compressed). The engine decodes a Password's row only when a match deals it, so this decision stands as written; a test fails if the packed copy and `nearness.json` disagree.
