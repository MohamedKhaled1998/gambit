# [spec] One shell on every screen: a premium, scroll-free UI

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Research: `docs/design/ui-research.md`. Prototypes: [Two-Faced UI prototypes](https://claude.ai/artifact/7wHTjDKM1SF3da5gAUgZfa). Rules: `game-design.md` (Look and sound: Layout, Motion).

## Problem

Playtesters find the UI dated and the buttons oddly placed. On a phone the Prelude (1,099 px) and the Quadrille's Routine step (1,190 px) scroll past a 667 px screen, so Skip, Ready and the Routine sit below the fold. Rules, Leave and "The guests" are full outlined buttons under every play area, styled like the main action. Every button looks the same, and the header changes from phase to phase.

## Solution

One shell for every screen, as the prototypes draw it:

- a fixed header: the menu button, the phase and the running clock, and the series score;
- the rival above the stage and you below; the stage holds the match;
- one full-width primary button docked above the home bar, carrying the ready counter;
- one menu sheet for the Rules card, the in-person switch, the Gallery and Leave;
- nothing scrolls during play, from 375×667 up; iPad landscape puts the stage's halves side by side.

The client only: no engine or server change.

## Tickets

### 1. Draws every screen in one scroll-free shell, with a docked primary button and a menu sheet

- Shell component: header, stage, dock; `100dvh`, safe-area insets, `overflow: hidden`.
- Design tokens: one type scale, spacing, radii, the primary / secondary / quiet / destructive button styles (primary ≥ 52 px tall).
- The menu sheet replaces the stacked Rules, Leave and "The guests" buttons; Leave keeps its confirmation.
- Phases cross-fade under a header that stays put; a loading state replaces the blank frame seen after joining.

### 2. Redraws Home, the Foyer, think time, the break and the end screen in the shell

- Home: name, then "Host a game" (primary) and "Join with an Invitation code" (secondary).
- Foyer: the Invitation code with Share, the two seats as masks, the start button docked.
- Think time: the coming match named on the stage, Ready on the dock, Replay the Prelude as a secondary action.

### 3. Fits the Cipher, the Weave and the Quadrille on one phone screen

- Cipher: the rival's guesses at your secret on top (small tiles), your guesses large, the keypad, Submit on the dock.
- Weave: the board scaled to the width left, the Thread tray below, Place on the dock and Call a Knot beside it.
- Quadrille: the rival's Routine on top, the board, your Routine below, Confirm move on the dock; the coin toss and banners become one status line.
- The Prelude plays inside the same shell, with Skip on the dock.

### 4. Uses the iPad's width in landscape

- At landscape widths ≥ 1024 px the stage splits into two columns: the Cipher's two boards; a board with its tray or Routine.
- Portrait iPads use the phone layout, scaled up.

## Acceptance criteria

- On a 375×667 viewport, no screen during play scrolls, and every primary action is visible without scrolling (playtest checklist; the client has no automated tests).
- Each screen has at most one primary button, in the dock.
- Rules, the in-person switch and Leave are reachable from the menu on every screen in the series.
- iPad landscape shows the Cipher's two boards side by side.
- `npm run typecheck` passes.
