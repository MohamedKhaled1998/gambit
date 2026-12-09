# Equation Pyramid in The Devil's Plan

Research for ClickUp ticket 123u8tyu7xn. Written 2026-12-09.

**Source quality warning.** Netflix publishes no rulebook. Every rule below comes from fan analysis and wikis describing the broadcast, so none is first-party. The core is consistent across three independent write-ups; details marked *uncertain* rest on one source or are contradicted. A later pass should watch the episode to settle them.

## Facts

- **Show and season.** Season 2 of the Korean Netflix series *The Devil's Plan* (subtitle *Death Room*), released 6 May 2025, with 14 players ([Wikipedia](https://en.wikipedia.org/wiki/The_Devil%27s_Plan)).
- **Where it sits.** A "prison match" (a Death Room duel) after the sixth main match, Day 6. Two players, Jeong Hyun-gyu and Choi Hyun-joon, played for the last place in the final. Jeong won and Choi was eliminated ([Wikipedia](https://en.wikipedia.org/wiki/The_Devil%27s_Plan), [Dexerto](https://www.dexerto.com/tv-movies/the-devils-plan-season-2-winners-eliminations-match-results-3190302/)). The episode number is not given by either source; one fan remake lists it as episode 11, unverified.
- **Player count.** Exactly two. It is a head-to-head duel, not a group game.
- **The board.** A pyramid of 10 squares, each showing a digit 0 to 9 and an arithmetic operator (+, −, ×, ÷). A target number is shown each round ([Dexerto](https://www.dexerto.com/tv-movies/the-devils-plan-season-2-winners-eliminations-match-results-3190302/), [Medium analysis](https://medium.com/@yoshiki_o/devils-plan-season-2-day-6-prison-match-equation-pyramid-analysis-23ba79fc956e), via search summary only: the page returned 403 to direct fetch).
- **Forming an equation.** A player picks three of the ten squares, each used at most once, and combines them into an expression that hits the target. Dexerto adds that the first picked square's operator is ignored, which is what makes three squares yield two numbers and one operator... *uncertain*: the order of picking, whether the picked squares must touch in the pyramid, and whether the second operator applies between the first and second digit or the second and third are not stated in any source I could read.
- **Claiming.** A player who has found an equation buzzes in, then has 10 seconds to state it (Dexerto). First to buzz gets the turn to answer. *Uncertain*: what happens to the other player during that window (a Korean wiki is said to cover repeated and first-declared answers, but its page returned 403 and the machine-translated summary was vague).
- **Scoring.** Correct answer +1. Wrong answer −1. Repeating an answer already given −1. Missing the 10-second window −1 (Dexerto; the Medium analysis agrees on +1/−1 and the duplicate penalty).
- **Round end.** When every valid equation has been found, or after 3 minutes.
- **Match end.** 10 rounds; the higher total wins and is safe, the loser is eliminated. Final score was 16 to 11, which implies several valid answers per round, since a round with one answer could not yield 16 points. Tie handling is not described.
- **Contradiction.** Wikipedia says only that points depend on accuracy and efficiency. This is vaguer than, and does not match, the +1/−1 scheme of two other sources; I treat the +1/−1 scheme as right.
- **Not trusted.** Grokipedia describes "hierarchical" equations and peer challenges, contradicting everything else. Ignored. The itch.io fan remake ([page](https://adam-banks.itch.io/equation-pyramid)) says only that players combine 3 tiles to hit a target, up to 8 players; it is a remake, not evidence for the show.

## What depends on one room

| Show mechanic | Why it needs the room | On phones |
|---|---|---|
| Buzzer, first to press | Physical buzzers give a clear winner within a hair | Server orders buzz actions; latency differs by phone, so "first" is unfair by tens to hundreds of ms. Needs a tie-break and a latency policy, or drop the buzzer. |
| Stating the answer aloud, 10 s | A judge hears it and checks it | Replace with picking three tiles on screen; the engine checks it. No spoken word, no judge. |
| Shared screen with the pyramid | Both players see the same board | Each phone shows the same pyramid; fine. |
| "Already answered" penalty | Judges track what was said | The engine keeps a set of claimed equations; easy. |
| Hidden thinking | Players watch each other's faces and pencils | Not a factor on phones. |

Buzzing is the one mechanic that does not translate cleanly. It also clashes with the project rules: "The clock never waits for anyone" is fine, but the engine takes time only through `tick` actions and orders actions by arrival, so a buzz race is decided by network order. A simultaneous-submission variant avoids this (see below).

## Does it survive with two players?

Yes. The show itself played it with two players, so the core was designed for two. Points are zero-sum in practice, since claiming an equation removes it from the other player's reach. Round count and the +1/−1 scheme work unchanged. Nothing in it needs a third guest.

The one change a two-guest phone version wants is replacing the buzz race with a form that does not rely on millisecond latency, for example both guests submit a claim during a round window, and ties on the same equation split or are resolved by the engine's order.

## Overlap with The Cipher

Little. Both are equation puzzles over digits and operators, and they could share an expression evaluator (exact arithmetic, precedence, divides exactly). But the play differs:

- Cipher: hidden information, turn-based, a 9-tile equation, per-tile clues, win by guessing the other's secret.
- Equation Pyramid: open information, real-time race, 3 tiles, a target, win by points over 10 rounds.

Equation Pyramid uses the same vocabulary of tiles and equations, but it has no secret and no guess, so it would be a separate match type, not another Cipher match. It also needs a puzzle bank (a pyramid plus target with all valid answers precomputed), which fits "matches and problem banks are data". Needing all valid answers listed is also what ends a round early.

## Open questions for a watch-through

1. Exact pyramid layout (rows of 1, 2, 3, 4?) and whether adjacency limits the selection.
2. Precisely how three squares become an equation and what "first operator ignored" means.
3. Which of the 10 rounds, if any, are special, and what happens on a tied total after 10 rounds.
4. What the non-buzzing player may do while the buzzer holder has the 10 seconds.

## Sources

- Wikipedia, [The Devil's Plan](https://en.wikipedia.org/wiki/The_Devil%27s_Plan): season, date, players, outcome.
- Dexerto, [Season 2 winners and eliminations](https://www.dexerto.com/tv-movies/the-devils-plan-season-2-winners-eliminations-match-results-3190302/): main rules and scoring.
- Medium (yoshiki_o), [Equation Pyramid analysis](https://medium.com/@yoshiki_o/devils-plan-season-2-day-6-prison-match-equation-pyramid-analysis-23ba79fc956e): corroborating scoring and round end; read only through search summary.
- NamuWiki, [Death Room Day 6](https://en.namu.wiki/w/%EB%8D%B0%EB%B8%94%EC%8A%A4%20%ED%94%8C%EB%9E%9C:%20%EB%8D%B0%EC%8A%A4%EB%A3%B8/6%EC%9D%BC%EC%B0%A8): buzzer detail; not readable directly (403).
- itch.io fan remake: [Equation Pyramid by Adam Banks](https://adam-banks.itch.io/equation-pyramid): context only.
- Repo: `docs/design/match-library.md`, The Cipher section.
