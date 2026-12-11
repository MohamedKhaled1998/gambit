# [spec] Short rules and code-generated explainer videos

ClickUp: [123u8tyuf5y](https://app.clickup.com/t/123u8tyuf5y)

## Problem Statement

Playtesters consistently skip match explanations and ask the Host to explain the rules aloud instead:

1. **Match rules are confusing and too long**: The current rules text and 2–5 minute Preludes are wordy and overloaded with worked examples featuring demo guests (Ana & Ben).
2. **UI-rendered Preludes don't teach well**: Driving the live match UI passively for minutes on end feels slow and cluttered compared to a short, focused explainer video.

## Solution

1. **Short, Plain Rules (No Example Play)**: Remove Ana & Ben and all worked/example plays from both match intros and written Rules cards. Rewrite every match's Rules card and break summary into short, plain, scannable rules.
2. **Code-Generated Explainer Videos & Voiceover**: Replace the UI-rendered Prelude with 6 short (~45–60s), language-neutral 2D motion-graphics explainer videos generated in code with Remotion and rendered locally via FFmpeg, served from Cloudflare Workers Static Assets behind a URL helper (so migrating to Cloudflare R2 later is a one-line change). Pair each video with an English ElevenLabs (`eleven_multilingual_v2`) voiceover track and synced captions (designed so Arabic voiceover and captions drop in cleanly in the companion Arabic spec). Auto-play once on a match's first play with immediate Host skip (or unanimous guest skip), and make videos replayable on demand with play/pause/scrub controls from the Rules menu and think screen.

## User Stories

### Short, Clear Rules (No Example Play)
1. As a guest preparing for a match, I want all worked examples and demo guests (Ana & Ben) removed from both the intro and the Rules card, so that I don't sit through bloated walkthroughs.
2. As a guest opening the Rules card mid-match or during think time, I want concise, plain, scannable bullet-point rules (Goal, How a turn works, Winning, key limits), so that I can understand the match in seconds without asking someone to explain it.
3. As a guest on the break screen, I want the upcoming match's summary to be one or two crisp plain-language sentences, so that I immediately grasp what's next.

### Code-Generated Explainer Videos & Voiceover
4. As a guest playing a match for the first time in a series or Soirée, I want a short (~45–60s) visual explainer video instead of a multi-minute UI walkthrough, so that I learn the rules quickly and actually watch it instead of skipping.
5. As a Host, I want to skip the intro explainer video for everyone immediately with one tap, so that a group that already knows the match can jump straight into play without waiting for every guest to tap Skip.
6. As a group of guests, I want unanimous guest skip to still end the intro video early if everyone taps Skip, so that guests don't have to wait on the Host if everyone is ready.
7. As a guest during think time or mid-match, I want to replay the match's explainer video on demand from the Rules menu or think screen with play, pause, and scrub controls, so that I can revisit any rule at my own pace.
8. As a guest watching the explainer video, I want synced captions alongside the voiceover, so that I can follow along whether my phone is muted (in-person) or playing sound.
9. As an in-person guest, I want my phone to play the visual explainer video muted with synced captions while the Host's phone plays the room voiceover, so that room audio never echoes across phones.
10. As the game maintainer, I want all 6 explainer videos generated in code as language-neutral visual MP4s paired with separate ElevenLabs voiceover tracks, so that updating rules or adding Arabic voiceover later costs nothing in video production and requires no manual re-editing.

## Implementation Decisions

### 1. Short, Plain Rules & Removal of Example Play
- Remove worked-example fields and Ana & Ben demo scripts from all 6 match definitions in the match library (The Cipher, The Weave, The Quadrille, The Vigil, The Masked Hand, The Masked Table) and update library entry validation checks accordingly.
- Rewrite every match's `rulesSummary` (1–2 crisp sentences for the break screen) and `rulesCard` (short, scannable structured sections: Goal, How a turn works, Winning) in plain English.
- Update `GLOSSARY.md` and design docs where they reference the old UI-rendered Prelude and worked examples so docs remain the source of truth.

### 2. Video Intro Phase in Rules Engine
- Replace the multi-beat UI-rendered Prelude phase in the rules engine with a single **explainer video intro** phase per match (carrying video asset metadata and fixed duration deadline).
- Support immediate Host skip (`skipIntro` from Host transitions straight to think time for everyone) as well as unanimous present-guest skip.

### 3. Remotion Explainer Videos & Narration Pipeline
- Build a dedicated Remotion workspace/project (React + TypeScript, rendered locally via FFmpeg) producing 6 language-neutral 2D motion-graphics MP4 videos (~45–60s each, 1 per match) matching Two-Faced's masquerade visual palette and exact game visuals (tiles, threads, figures, candles, cards), with zero baked-in spoken text or demo player names.
- Store rendered videos under static client assets served by Cloudflare Workers Static Assets (each well under the 25 MiB per-file limit), accessed through a single media URL helper so migrating to Cloudflare R2 later requires changing one base URL.
- Update the existing ElevenLabs narration build pipeline (`eleven_multilingual_v2`) to generate timed voiceover audio tracks and caption cues for each of the 6 explainer videos (structured per-locale so Arabic drops straight in), retiring the old 97 Prelude beat clips.
- Build a synchronized explainer video player component that plays the muted visual MP4 synced to the voiceover audio track and captions; during first-play intro it auto-plays with Skip controls, and when replayed on demand from the Rules menu or think screen it exposes standard play/pause/scrub controls.

## Testing Decisions

A good test asserts observable external behavior through the highest public seam—given inputs, actions, and deterministic timestamps, verify the resulting views, deadlines, and content invariants without coupling to internal implementation details.

- **Rules engine seam (`apply`, `viewFor`, `nextDeadline`)** — Vitest (replacing/updating existing prelude tests):
  - Video intro phase: Host immediate skip vs unanimous guest skip, deadline expiry transitioning to think time, onlookers seeing the intro without counting toward unanimous skip.
  - Library entry checks: verify all 6 matches have concise `rulesSummary`, structured `rulesCard`, video duration/asset metadata, and no worked examples.
- **Narration content build seam** — Vitest (extending existing narration-build tests):
  - Pure script/manifest planner verified for the 6 explainer video voiceover tracks without making live ElevenLabs API calls.
- **Playtest verification**:
  - Video playback, caption sync, in-person mute behavior, and on-demand replay with scrub controls on mobile & desktop.

## Out of Scope

- Arabic translations, RTL layout, and Arabic voiceover generation (handled in the companion Arabic spec, which builds cleanly on the shortened rules and language-neutral videos created here).
- Cloudflare R2 bucket provisioning or CDN migration (videos start on Workers Static Assets behind a URL helper).
- Changes to core match gameplay or scoring rules.

## Further Notes

- **Build before Arabic**: Finishing the rewritten short rules and language-neutral videos first avoids translating old rules twice.
- **Remotion licensing**: Free for individuals and teams up to 3 people; if the team grows to 4+, switch to a paid Remotion Creator seat or migrate compositions to Motion Canvas (MIT).
- **Post-implementation manual step**: Render the 6 Remotion MP4s locally via FFmpeg and run the narration build script with `ELEVENLABS_API_KEY` before deploying.
