# The Murmur word build

Run by hand from the repository root. CI and deploy consume committed data and never run the manual TypeScript build.

## Local build

Use Node 24 or later and PowerShell. Set up the environment once. The two downloads pin the FP16 ONNX export of [BGE-M3](https://huggingface.co/BAAI/bge-m3) (MIT) and its tokenizer.

```powershell
npm --prefix scripts/murmur-words ci
New-Item -ItemType Directory -Force .venv
$base = "https://huggingface.co/Xenova/bge-m3/resolve/4de13258303883538bd53b696b452bf8099f0858"
curl.exe -fL "$base/onnx/model_fp16.onnx" -o .venv/model.onnx
curl.exe -fL "$base/tokenizer.json" -o .venv/tokenizer.json
```

After setup these commands run offline on CPU.

```powershell
npm --prefix scripts/murmur-words run typecheck
npm --prefix scripts/murmur-words test
node scripts/murmur-words/cli.mts build
```

The model, tokenizer and per-prompt vector caches (`*.json`) stay in the ignored environment. Use a fresh environment when changing the model revision. Set `MURMUR_MODEL_DIR` to reuse a different local model directory. On Unix use `curl` with the same URLs.

## Inputs and review

- `vocabulary.tsv` pairs English headwords with Modern Standard Arabic. The English headword is the stable ID. Reordering entries keeps IDs unchanged. Treat a spelling change as an ID migration, including references in the review. The frequency column records English Zipf frequency from `zipf_frequency(en, "en")` in [wordfreq 3.1.1](https://github.com/rspeer/wordfreq). The curated bilingual list is shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Nonempty `bans_en` or `bans_ar` makes an entry a Password. Use exact vocabulary forms separated by pipes. Both columns map to one set of IDs. An ID blocks both translations. Every Password bans itself.
- The build refreshes `review.tsv` with each Password's twenty closest neighbours. Edit `mark` and `reason`, then build again. A blank mark means there is no decision on that pair. Use `keep` for an accepted pair, `flag` for a questionable association to revisit, `ban` to disallow the clue for this Password, `drop` to remove the neighbour globally or `merge=target` to consolidate it into another retained ID and redirect bans. The build rejects unresolved flags. Retire a Password by clearing both ban columns before dropping it. Its historical decisions remain with blank ranks. Marks follow the pair even if the rank changes. A blank rank preserves a decision outside the current twenty.
- Inspect the replacements after removals. Commit the sheet alongside `src/content/murmur/{vocabulary,passwords,nearness}.json`. Nearness rows contain [ID, percentage] pairs in descending order, excluding only the Password itself. Bans apply separately. Then run `npm run build:nearness` (from the repo root) to pack `nearness.json` into `src/content/murmur/nearness-table.ts`, the copy the Worker bundles; a test fails until you do.

## Ranking

Embed each language separately using `Represent the semantic concept: {word}`. For BGE use the final CLS vector. Average the two within-language cosines and break exact ties by vocabulary order. Apply the phone prototype's `pctOf` curve through rank 300. Ranks 1, 15 and 300 score 99.9, 95.0 and 40.0. The prototype hashes unlisted words, which would let a lower rank beat a higher one. Beyond 300 we interpolate from 38.9 down to 5.0 across the remaining ranks to preserve its range and rank order. Rounding to tenths creates ties.

## Model decision

**BGE-M3 is the model (decided 2026-12-13).** It is MIT-licensed, runs locally on CPU at no cost and embeds English and Arabic in one space. The planned side-by-side with OpenAI text-embedding-3-large was dropped rather than run: it would need a paid API key and an upload of the whole vocabulary, and no single-word Arabic benchmark would settle it anyway. Its job, checking that the neighbour lists read as fair, is done by the top-20 review below, the native-speaker Arabic review and playtests.

The first pass through the local top twenties found useful links such as camera to lens and rain to umbrella, but also apparent sound matches such as gorilla to tortilla. The second pass dropped the flagged neighbours, retired 32 affected Passwords and reviewed their replacements. For example, otter ranked oyster and shutter first, so it stayed out of the bank. Storm ranked sandstorm, cyclone and rain. The first is banned as a compound. Some weak associations remain, especially among animal names. The review removes mercury because the Arabic noun names only the metal while the neighbours suggest the planet. It consolidates regional duplicates such as railway and railroad. The expanded list includes further food and profession names. The review discarded sound associations including cheetah to cheddar. The build uses the pinned Node runtime packages. Replaying the earlier vectors reproduced all 300 original ranking rows. Fresh inference may shift close ranks across runtime versions. This pass still needs a native Arabic playtest.

The comparison code is kept in case the choice is ever revisited. For a paid comparison, set `OPENAI_API_KEY` in the repository's ignored `.env`. The following command uploads prompts for **the entire vocabulary** to OpenAI so each sample Password can rank all candidates.

```powershell
node scripts/murmur-words/cli.mts compare --allow-upload
```

Inspect `comparison.tsv` side by side for thirty evenly spaced Passwords sorted by ID. Compare how many of the twenty clues read naturally in both languages, watching for homonyms, literal translations and unrelated word associations. Record the decision and examples here. If text-embedding-3-large wins, rerun the build with `build --openai --allow-upload` and review the changed rows.
