# [spec] Onlookers watch from the Gallery

Parent: [Two-Faced: one-on-one equation duel](https://app.clickup.com/t/1241uyj69h3). Rules: `game-design.md` (Joining; Onlookers; Hidden information), `GLOSSARY.md` (Onlooker, Gallery). Depends on the shell spec, so onlooker screens are drawn once.

## Problem

In a group, two people play and everyone else wants to watch. Today a third person who joins is told the game is full.

## Solution

- Anyone with the Invitation code can join as an **onlooker** (Watch), before the start or during the series, up to 20.
- Onlookers see only the public view during play, and everything at the unmasking. They never act on play or count toward a ready counter.
- They get a mask and appear in the **Gallery**: in the Foyer, and in the guests' menu.
- Their in-person switch starts on: quiet cues and captions.

## Tickets

### 1. Lets anyone join a game to watch, before or during the series

- Join gains Play or Watch; once both seats are taken or the doors have closed, Watch is the only choice; the 21st onlooker is told the game is full.
- In the Foyer, an onlooker can take a free seat and a guest can switch to Watch.
- Onlookers get masks from the seed and a token that returns them to the Gallery on reload.
- Every play action from an onlooker is rejected with a reason.

### 2. Shows onlookers only the public view, and everything at the unmasking

- `viewFor` gives onlookers the public view: no secrets, pending guesses, pending Threads or Routines before their reveal.
- Leak property test: changing either guest's private data never changes an onlooker's view.
- Onlookers see the Prelude and think time, can't skip, and never count in "1 of 2 ready".

### 3. Seats onlookers on the Durable Object, and shows them the Gallery

- Durable Object tests (`@cloudflare/vitest-pool-workers`): an onlooker connects and receives views; the 21st is refused; a reload returns them to the Gallery; a second tab takes over.
- Client: the onlooker screens as in the prototype's *Onlooker, watching the Cipher*: both guests' boards stacked, a "watching from the Gallery" band, captions, no primary button.
- The Gallery in the Foyer and in the guests' menu.

## Acceptance criteria

- A third person can join a full Foyer, or a running series, to watch, and sees the match as it plays.
- No onlooker view holds a guest's hidden data before its reveal (fast-check).
- Onlookers stay through Rematch and One more.
- An onlooker's phone starts with sound off and captions on.
- `npm run typecheck` and `npx vitest run` pass.

## Out of scope

- "Winner stays on": an onlooker taking the loser's seat at Rematch. A follow-up spec once onlookers exist.
- Reactions, chat or votes from onlookers.
