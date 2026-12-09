# Balance Mancala in The Devil's Plan

Ticket: [How does Balance Mancala play in The Devil's Plan?](https://app.clickup.com/t/123u8tyu7xm)

## Confidence and sources

No official rulebook is public. The show (Netflix) is the primary source, but I could not watch it. Everything below comes from fan analyses and wikis that transcribe the on-screen rules. Several of them 403'd or were read through search summaries, so treat details marked *(uncertain)* as unconfirmed.

- Season 2 recap and analysis, Yoshiki O (Medium / note.com): <https://note.com/yoshiki_o/n/n82b392022990?hl=en> (fullest English rule list; read directly)
- Korean fan post "메메5 리뷰. 만칼라 룰 & 기본", DCInside Devil's Plan 2 gallery: <https://gall.dcinside.com/mgallery/board/view/?id=devilsplan2&no=34526> (read directly; independently agrees on board, pieces, 30-point end and the final-score formula)
- NamuWiki, Death Room Day 5: <https://namu.wiki/w/%EB%8D%B0%EB%B8%94%EC%8A%A4%20%ED%94%8C%EB%9E%9C:%20%EB%8D%B0%EC%8A%A4%EB%A3%B8/5%EC%9D%BC%EC%B0%A8> (page itself returned 403; only seen via search summary)
- NamuWiki, Mancala (notes the show borrowed only the sowing movement, with no extra turns or captures): <https://namu.wiki/w/%EB%A7%8C%EC%B9%BC%EB%9D%BC> (search summary only)
- Wikipedia, The Devil's Plan: <https://en.wikipedia.org/wiki/The_Devil%27s_Plan> (brief; mentions the three colour scores, the Piece penalty and transfer)
- Dexerto, season 2 results: <https://www.dexerto.com/tv-movies/the-devils-plan-season-2-winners-eliminations-match-results-3190302/> (not fetched; search summary says devil points go to the lowest colour, which contradicts the two sources that were read, so I discount it)

## Context

- Season: **The Devil's Plan: Death Room** (season 2, 2025). Main match of Day 5.
- Player count: not stated in the sources I read. The Medium piece mentions alliances of five and four, so at least nine contestants were still in. *(uncertain; the match is a free-for-all of many players, not a duel)*
- Stakes are in Pieces (the show's currency, which also fund the prize pool). The Day 5 outcome: nobody reached the threshold, everyone lost half their Pieces, and the lowest scorer gave 4 to the top scorer and was eliminated.

## Rules

**Board.** A ring of 14 plates: 4 red, 4 blue, 4 green, 1 white "Angel" plate, 1 black "Devil" plate. Colours repeat around the ring (red, green, blue in sequence per the DCInside post). Exact positions of Angel and Devil: *(uncertain)*.

**Stones.** Each player owns 4 personal pieces, distinguishable by owner. Pieces on a plate can belong to several players.

**Setup.** Turn order is drawn by lot. Players take turns placing one piece at a time until all are down (four rounds). During setup a plate holds at most 2 pieces (DCInside post).

**A turn.** Choose a plate that holds at least one of *your own* pieces. Pick up *every* piece there, including other players' pieces, and drop them one per plate going clockwise. No extra turns, no captures (NamuWiki, Mancala).

**Scoring.** Whoever dropped the *last* piece scores, based on the plate it lands on:
- Coloured plate: points in that colour equal to the number of pieces now on the plate (including the one just dropped, whoever owns them). Example: landing on a red plate that already had 3 gives 4 red.
- Angel plate: the piece count is added to the scorer's *lowest* colour (they choose on a tie).
- Devil plate: the piece count is added to the scorer's *highest* colour (the last dropper picks on a tie, which can matter for others' scores).

Each player thus keeps three running colour totals. The Devil plate lets a player hurt someone else: dropping another player's piece last there pushes their top colour up and unbalances them.

**Public information.** Scores are shown live. The board is fully visible and piece ownership is visible, so the match itself is perfect information.

**End.** The match ends immediately when any player reaches 30 in any single colour.

**Final score.** `2 x lowest colour - highest colour` (equivalently lowest minus the gap between highest and lowest). Example from the Medium piece: totals 19/10/15 give 10 - 9 = 1. This is the "balance" twist: racing one colour is penalised.

**Consequences.** A final score of 15 or less loses half your Pieces. The top scorer takes 4 or 5 Pieces from the lowest scorer (the sources disagree on 4 vs 5; Day 5's recorded transfer was 4). A side prize mission announced after round 5: if you drop another player's piece onto the Devil plate so that their highest colour jumps by 5 or more, it counts; five successes add 100 million won to the prize pool.

**Hidden from whom.** The match has no secret board state. The only hidden element was the season's "hidden stage" advantages, which a contestant may hold privately (one used his to avoid elimination). That is season meta, not part of the mancala rules.

## Disagreements between sources

- Devil plate: highest colour (Medium, DCInside) vs lowest (Dexerto summary). Two direct reads agree on highest, and highest fits the "punish imbalance" design.
- Whether coloured plates score pieces x colour value (DCInside) or just the piece count (Medium). Piece count matches the Medium example; DCInside admits it is loose.
- Transfer size 4 vs 5 Pieces.
- Wikipedia's summary says the lowest *colour* is the final score, which omits the balance penalty formula that the other two sources give.

## What depends on being in one room

- Physical board and pieces: everyone watches sowing and counts plates by eye. On phones the server shows the board and animates the sowing.
- Simultaneous placement and table talk: setup is turn-based, so it translates directly. Negotiation, alliances and bluffing across the table do not; they would need chat or be dropped.
- Live score display: translates trivially.
- Counting errors and disputes are impossible on phones, which is an improvement.

## Does the core survive with two players?

Mostly, with changes. The balance twist (final score 2 x lowest - highest) is independent of player count, so racing one colour stays bad. What weakens:

- The Devil plate sabotage and the "mission" rely on a third party's piece sitting on the plate. With two players it reduces to hurting the one opponent, which is fine but more direct.
- Scoring by the last dropper over a shared ring with only 8 pieces on 14 plates is thin; each player's choices are limited to plates containing their own pieces, so positions could deadlock or become forced. Needs simulation to check (not done here).
- The multiplayer parts (Pieces transfer, elimination by lowest score, alliances) vanish. A two-guest match is simply "higher final score wins; equal is a tie, replayed", which suits the one-on-one design rule.

Verdict: the core (clockwise sowing, last-dropper scoring, three colours, balance formula, angel/devil plates) works with two players on a phone, but the piece count and 30-point threshold should be re-tuned by simulation, and it is the show's table talk, not its rules, that is lost.
