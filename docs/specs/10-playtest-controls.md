# [spec] Playtest controls: Cipher tile editing, Host pause, and Foyer cancel/leave

ClickUp: [123u8tyuf5w](https://app.clickup.com/t/123u8tyuf5w)

## Problem Statement

Playtesting Two-Faced revealed three immediate session-breaking UX issues:

1. **The Cipher equation entry is frustrating**: Guests building a Secret or entering a Guess can only append tiles to the end and backspace from the end. Fixing a mistake near the start forces them to delete and re-enter the rest of the equation.
2. **Games cannot be paused**: Clocks run continuously with no way to pause when someone steps away, gets a phone call, or needs a brief break mid-match.
3. **The Host gets trapped in the Foyer**: Once a Host creates a Duel or Salon, there is no way to cancel or leave the Foyer, and refreshing the page reconnects straight back into it. Non-Host guests also have no way to leave a Foyer before it starts, and the Host has no UI to cleanly end a live game for everyone.

## Solution

1. **The Cipher — Flexible Tile Repositioning**: Allow guests to drag any placed tile onto another slot (swapping if occupied, moving if empty), tap any slot to select and replace it in place via the keypad without shifting neighboring tiles, clear a selected slot with backspace, or wipe the row with a Clear button—for both Secret building and Guess entry.
2. **Host-Controlled Pause & Resume**: Allow the Host to pause and resume any active match phase, think time, or break with no auto-unpause timeout. Pausing freezes all server deadlines (preserving exact remaining time), covers the play area with a "Paused by Host" overlay for all guests and onlookers so no one gains free think time, and uses a 3-second resume countdown in The Vigil before Candles resume burning.
3. **Foyer Cancel / Leave & Live Game End**: Add a Host-only **Cancel game** action in the Foyer (closing the Foyer for all guests and onlookers and returning everyone home), a **Leave Foyer** action for non-Host guests, and a Host-only **End game** action in the in-game menu alongside individual **Leave** (forfeit)—each behind a confirmation prompt.

## User Stories

### The Cipher — Tile Repositioning
1. As a guest building my Secret in The Cipher, I want to drag a placed tile onto an empty slot, so that I can move it without deleting and re-entering the equation.
2. As a guest building my Secret in The Cipher, I want to drag a placed tile onto an occupied slot to swap the two tiles, so that I can fix transposed digits or operators in one motion without losing either tile.
3. As a guest entering a Guess in The Cipher, I want to drag placed tiles to move or swap them, so that editing a Guess is just as effortless as editing my Secret.
4. As a guest in The Cipher, I want to tap any slot in the 9-tile row to select it, so that the next keypad press replaces that slot's tile in place without shifting neighboring tiles.
5. As a guest in The Cipher, I want the cursor to advance to the next empty slot after I replace or enter a tile, so that typing flows naturally without extra taps.
6. As a guest in The Cipher, I want pressing delete on an occupied selected slot to clear only that slot (and pressing delete on an empty slot to clear the previous slot), so that I can surgically remove one tile without disturbing the rest.
7. As a guest in The Cipher, I want a Clear button on the keypad, so that I can wipe all 9 slots at once and start fresh.
8. As a guest on a phone in The Cipher, I want drag-and-drop and tap-to-select to feel responsive with touch gestures, so that repositioning tiles works reliably on mobile screens.

### Pause & Resume
9. As a Host, I want to pause the game from the header or menu during any active match phase, think time, or break, so that everyone can step away without losing time on the clock.
10. As a Host, I want a paused game to stay paused indefinitely until I tap Resume, so that a real-world interruption never causes an unexpected timeout.
11. As a Host, I want resuming a paused game to restore the exact remaining time on the current phase's clock, so that no guest loses or gains seconds from pausing.
12. As a guest, I want the play area to be covered by a "Paused by Host" overlay while the game is paused, so that no one can study hidden boards, hands, or clues for free think time.
13. As an onlooker in the Gallery, I want to see a clear "Paused by Host" overlay while the game is paused, so that I know why play has stopped.
14. As a guest in The Vigil, I want a 3-second countdown when the Host resumes from a pause during a live Lot, so that I have time to put my finger back on my Candle before it resumes burning.
15. As a non-Host guest, I want pause and resume controls to be unavailable to me, so that only the Host controls the pace of the room.
16. As a Host in the Foyer or on the end screen, I want pause to be hidden or disabled, so that I only see pause when a match clock is active.

### Host Cancel / Leave & Guest Foyer Exit
17. As a Host waiting in the Foyer, I want a Cancel game button behind a confirmation prompt, so that I can close an unstarted game and return home instead of getting trapped.
18. As a Host who cancels a Foyer, I want my saved seat to be cleared immediately, so that refreshing the page does not pull me back into the cancelled Foyer.
19. As a guest or onlooker in a Foyer that the Host cancels, I want to be returned to the home screen with a brief notice that the Host cancelled the game, so that I am not left staring at a dead screen.
20. As a non-Host guest waiting in the Foyer, I want a Leave Foyer button behind a confirmation prompt, so that I can exit before the game starts without asking the Host to remove me.
21. As a Host during a live Duel or Salon match or break, I want an End game option in the menu behind a confirmation prompt, so that I can cleanly cancel an abandoned or stuck series/Soirée for everyone with no winner declared.
22. As a Host during a live match or break, I want to still have a separate Leave (forfeit) option in the menu, so that in a Salon I can forfeit my own seat while letting the other guests finish the Soirée.

## Implementation Decisions

### 1. The Cipher — Tile Repositioning
- Introduce pure tile-editing state operations (select slot, place/replace at selected slot and advance cursor to next empty slot, drag-move to empty slot, drag-swap with occupied slot, delete at selected slot or previous slot if empty, clear all) shared by both Secret building and Guess entry.
- Upgrade the 9-slot tile row from static cells to interactive pointer/touch-draggable and tappable slots, with visual focus for the selected slot and drag target feedback.
- Add a Clear button to the keypad alongside Delete. No changes to the rules engine or wire protocol are needed since Secret and Guess submission still send a 9-tile array.

### 2. Pause & Resume
- Extend the pure rules engine state with a pause record holding who paused, when it was paused, and the frozen remaining milliseconds of the active deadline (and, for The Vigil during an active Lot, the frozen burn state plus a 3-second resume countdown phase before Candles resume burning).
- Add Host-only `pause` and `resume` actions to the engine interface:
  - Allowed only in active match phases, think time, and break; rejected in Foyer and Ended, and rejected from non-Host guests.
  - While paused, `nextDeadline` returns `null`, and the Durable Object cancels its scheduled alarm (`deleteAlarm`).
  - While paused, no gameplay actions are accepted (except `resume`, `endGame`, `leave`, and presence updates).
  - On `resume`, the engine restores `deadline = now + remainingMs` (or starts the 3-second Vigil resume countdown), and the Durable Object reschedules its alarm.
- Expose pause state in `viewFor` for all guests and onlookers without exposing any hidden match data; the client renders a full play-area pause overlay ("Paused by Host") with a Host-only Resume button.

### 3. Host Cancel / Leave & Guest Foyer Exit
- Extend the rules engine with:
  - Host-only `cancelGame` action allowed in Foyer: transitions the game to a cancelled/closed terminal state so all connected guests and onlookers receive the closure and clear their saved seat.
  - Non-Host `leave` action allowed in Foyer: removes that guest's seat cleanly before doors close.
  - Existing Host-only `endGame` action wired into the client's in-game menu alongside `leave`, cleanly ending the series or Soirée with no winner declared.
- Add a header/menu action in the Foyer for both Host (**Cancel game**) and non-Host guests (**Leave Foyer**), each behind a confirmation dialog that clears the local seat token and navigates home.

## Testing Decisions

A good test asserts observable external behavior through the highest public seam—given inputs, actions, and deterministic timestamps, verify the resulting views, deadlines, and leak invariants without coupling to internal state shapes or React component internals.

- **Rules engine seam (`apply`, `viewFor`, `nextDeadline`)** — Vitest (following prior art in the existing engine, foyer, presence, vigil, and leak-harness test suites):
  - Pause & resume: Host-only enforcement, rejection in Foyer/Ended, `nextDeadline` returning `null` while paused, exact `remainingMs` restoration on resume, rejection of gameplay actions while paused, Vigil 3-second resume countdown behavior, and `fast-check` leak property tests verifying no hidden data leaks during pause.
  - Foyer cancel/leave & live game end: Host `cancelGame` closing the Foyer for all seated guests and onlookers, non-Host `leave` in Foyer freeing the seat, Host `endGame` ending a live series/Soirée with no winner vs `leave` forfeiting only that guest.
- **Durable Object seam (WebSockets via `@cloudflare/vitest-pool-workers`)** — following existing server host-powers and game test suites:
  - Alarm cancelled on `pause` and rescheduled accurately on `resume`.
  - Foyer `cancelGame` notifying all connected guests and onlookers and closing the Foyer cleanly.
- **Pure tile-editing helpers** — Vitest:
  - Unit tests for pure 9-slot tile array operations (drag-move, drag-swap, tap-replace + cursor advance, delete selected/previous, clear).
- **Playtest verification (no React/DOM test harness, matching project standards)**:
  - Mobile touch drag-and-drop feel in The Cipher, pause overlay visuals, and Foyer cancel/leave confirmations.

## Out of Scope

- Physical desktop keyboard shortcuts for The Cipher.
- Automated React/DOM or browser E2E test harnesses.
- Rules rewrites, explainer videos, and Arabic localization (covered in companion specs).

## Further Notes

- Independent of the explainer-video and Arabic specs; ship this first for immediate playtest relief.
