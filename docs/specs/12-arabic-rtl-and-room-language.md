# [spec] Bilingual Arabic (RTL) support and Host room speaker language

ClickUp: [123u8tyuf5z](https://app.clickup.com/t/123u8tyuf5z)

## Problem Statement

Arabic-speaking guests cannot play Two-Faced in Arabic, and the current in-person speaker model assumes every guest in the room uses the same language. Mixed-language groups (e.g., some guests reading Arabic while the Host's phone speaks English, or vice versa) have no way to play together comfortably.

## Solution

1. **Per-Device Bilingual Toggle (English / العربية) & Full RTL**: Add a per-device language switcher saved locally, with full RTL layout mirroring, an Arabic typeface, and natural Modern Standard Arabic (الفصحى) copy adapted to Two-Faced's masquerade tone across all UI chrome, match rules, validation messages, and captions.
2. **Strict LTR Math in The Cipher**: Keep Cipher's 9-tile equation row and keypad strictly left-to-right with Western digits (`0–9`) so mathematical equations remain unambiguous in Arabic mode.
3. **Decoupled Host Room Speaker Language**: Keep UI, Rules cards, and video captions tied to each guest's own device language, while letting the Host choose a **room speaker language** (`en` | `ar`, defaulting to the Host's device language) in the Foyer or menu for in-person games. Remote guests always hear voiceover in their own device language.
4. **Arabic ElevenLabs Voiceover Tracks**: Generate Arabic (`ar`) voiceover tracks and synced captions via the existing ElevenLabs (`eleven_multilingual_v2`) narration pipeline to pair with the 6 language-neutral explainer videos.

## User Stories

1. As an Arabic-speaking guest, I want to switch my device between English and العربية at any time (home, Foyer, or in-game menu), so that I can read all screens, buttons, alerts, and rules in my preferred language.
2. As an Arabic-speaking guest, I want my language preference saved on my device, so that I don't have to switch back to Arabic every time I join a game.
3. As an Arabic-speaking guest, I want the entire interface to mirror cleanly to RTL with a legible Arabic typeface, so that the game feels native rather than translated as an afterthought.
4. As an Arabic-speaking guest playing The Cipher, I want the 9-tile equation row and keypad math to stay strictly left-to-right with Western digits (`0–9`), so that mathematical equations remain unambiguous and readable.
5. As an Arabic-speaking guest, I want all match rules, break summaries, phase announcements, Cipher validation messages, and engine rejections written in clear, natural Modern Standard Arabic (الفصحى) that fits the masquerade atmosphere, so that nothing reads like awkward machine translation.
6. As an in-person guest whose device is set to Arabic while the Host's phone speaks English (or vice versa), I want my phone to show UI, Rules cards, and video captions in Arabic while staying muted as an in-person guest, so that mixed-language groups can play together seamlessly.
7. As a Host running an in-person game, I want to pick the room speaker language in the Foyer or menu (defaulting to my own device language), so that my phone plays the explainer voiceover in the language the room prefers even if my own UI is in the other language.
8. As a remote guest (not in person), I want my phone to play the explainer video's voiceover in my own device language, so that remote Duel or Salon guests each hear the language they chose.
9. As an Arabic-speaking onlooker in the Gallery, I want to view the game, unmasking, and captions in Arabic without affecting any guest's language, so that onlookers can follow along in their own language.

## Implementation Decisions

### 1. Typed i18n Layer & Translations
- Add a lightweight typed i18n dictionary module supporting `en` and `ar` (Modern Standard Arabic / الفصحى) with locale persistence in local storage and a language toggle accessible from home, Foyer, and the in-game menu.
- Translate all UI chrome, match names, short rules summaries, Rules cards, explainer video captions, Cipher validation errors, and engine rejection reasons (replacing raw English rejection strings in UI display with typed translation lookup).

### 2. RTL Layout & Typography
- Set document `lang` and `dir` (`ltr` / `rtl`) dynamically based on the device locale.
- Load an Arabic Google Font paired with the existing display/body typography.
- Convert directional CSS rules to CSS logical properties (`margin-inline`, `padding-inline`, `inset-inline`, `text-align: start/end`) while explicitly forcing `dir="ltr"` and Western numerals (`0–9`) on Cipher equation tiles and math keypad display.

### 3. Host Room Speaker Language
- Add a Host-controlled `roomLanguage` (`en` | `ar`) setting in rules engine state (defaulting to the Host's device language on game creation, changeable by the Host in the Foyer or in-game menu via a Host-only action).
- Expose `roomLanguage` in `viewFor` for all guests and onlookers.
- Audio selection rules:
  - In-person guests and onlookers: muted voiceover, localized captions in device language.
  - Host: plays room voiceover in `roomLanguage`, displays UI and captions in Host's own device language.
  - Remote guests: play voiceover and display UI and captions in their own device language.

### 4. Arabic Voiceover Generation
- Extend the ElevenLabs narration build pipeline (`eleven_multilingual_v2`) with Arabic (`ar`) scripts and manifest generation for all 6 explainer videos, outputting Arabic `.opus` and `.m4a` tracks alongside English so the video player swaps audio tracks seamlessly by language.

## Testing Decisions

A good test asserts observable external behavior through the highest public seam without coupling to internal implementation details.

- **Rules engine seam (`apply`, `viewFor`)** — Vitest:
  - Host-only `setRoomLanguage` action allowed in Foyer and active game, rejected from non-Host guests, reflected in views for all guests and onlookers.
- **Localization & library checks** — Vitest:
  - Automated key-parity test verifying every English UI key, rejection key, Cipher validation reason, match `rulesSummary`, `rulesCard`, and video caption has a non-empty Arabic translation (zero missing keys).
- **Narration content build seam** — Vitest (extending existing narration-build tests):
  - Pure script/manifest planner verified for both `en` and `ar` voiceover tracks without making live ElevenLabs API calls.
- **Playtest verification (no React/DOM test harness, matching project standards)**:
  - Full Arabic RTL visual pass across every screen (Home, Foyer, all 6 matches, Pause overlay, Unmasking, Break, End screen), verifying LTR Western-digit Cipher equations and mixed-language in-person vs remote audio/captions.

## Out of Scope

- Languages beyond English and Modern Standard Arabic, or regional Arabic dialects.
- Translating the old UI-rendered Prelude (depends on the companion Short Rules & Explainer Videos spec landing first so only the final short rules and video scripts are translated).

## Further Notes

- **Dependency**: Best built right after `[spec] Short rules and code-generated explainer videos` so translations and Arabic voiceovers are generated once against the final concise rules.
- **Post-implementation manual step**: Run the narration build script with `ELEVENLABS_API_KEY` to generate the Arabic voiceover tracks before deploying.
