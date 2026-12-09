# Sniper Hold'em in The Devil's Plan

Research for ClickUp ticket 123u8tyu7xj. Written in the repo's words where they exist (guest, match, secret, guess), and in the show's words (snipe, chips) where describing the show.

## Confidence and sources

No primary source (the episode, Netflix's own rules text) could be read here; the show is the primary source. Netflix Tudum and the title page exist but did not surface a rules text. The rules below come from secondary sources that agree with each other on the core and disagree on details. Disagreements are marked **[contested]**. Anything inferred is marked **[inferred]**. Before building a match on this, someone should watch Season 2, Day 3 and settle the contested points.

- S1: Wikipedia, [The Devil's Plan](https://en.wikipedia.org/wiki/The_Devil's_Plan) (season facts, 60 to 75 chips, 14 contestants, Kim Ha-rin eliminated).
- S2: PuzzlThink, [The Devil's Plan & The Genius game rules](https://www.puzzlthink.com/en/games) (fullest rules summary: ante, minimum bets, no checking, ranking, tie-breaks).
- S3: Scripted Murder, [Sniper Hold'em](https://www.scriptedmurder.com/devils-plan/sniper-holdem) (a fan adaptation guide; differs on checking and tie-breaks).
- S4: Ayreon69, [holdem-sniper](https://github.com/Ayreon69/holdem-sniper) (a fan-built online game; gives the chip-target formula and exact-hand snipe).
- S5: Search-result summary of Yoshiki O., [Devil's Plan Season 2 Day 3 Prison Match "Sniper Hold'em" Analysis](https://medium.com/@yoshiki_o/devils-plan-season-2-day-3-prison-match-sniper-hold-em-analysis-fb81e75484b4) (page returned 403; only the search snippet was seen).
- S6: Coming Soon, [Season 2 Episode 9 who was eliminated](https://www.comingsoon.net/guides/news/1973182-the-devils-plan-season-2-episode-9-who-eliminated-left) and Sportskeeda's [season 2 rules explainer](https://www.sportskeeda.com/us/k-pop/the-devil-s-plan-season-2-rules-games-prison-system-explained) (seen only as search snippets).

## Where it sits

- Season 2 ("Death Room", Netflix, May 2025), a Day 3 prison match (S1, S5, S6).
- Contestants play for survival, not for a pot to keep: reach the target chip count and you are safe; the last one left is eliminated (S1, S2, S3).
- Table size: 5 players **[inferred]**. The fan guides scale chips with table size (S2 says 2 to 5 seats), and 60 start / 75 target is the 5-player pair under S4's formula (60 x 5 = 75 x 4). The show's own head-count at the table was not confirmed.
- Outcome: Wikipedia (S1) says Kim Ha-rin missed 75 and was eliminated; Coming Soon agrees. Sportskeeda's snippet names Tinno instead **[contested]**; Wikipedia lists Tinno as eliminated later. Immaterial to the rules.

## Rules

**Deck.** 40 number cards: four copies each of 1 to 10. No suits, no face cards, so no flushes (S1, S2, S3, S4, S5).

**Chips.** Everyone starts on 60. Reaching 75 makes you safe (S1, S2, S3, S5). Fan-adaptation formula for other table sizes: start x players = target x (players - 1) (S4); it is a fan rule, not shown on screen.

**Ante** 1 chip each round (S2). Not mentioned in S3 or S5 **[contested]**.

**Dealing.** Each player gets two private cards (S2, S3, S4). Two community cards are turned up, then a first betting round, then two more community cards (four in all), then a second betting round (S2, S3, S4, S5). A hand uses the private cards plus the community cards (S3 says best five of the six).

**Betting.**
- No bet may exceed the smallest chip stack among players in the round (S2, S3, S4, S5). This is what keeps a short stack from being wiped by one round.
- Minimum bet: 1 in the first round, 2 in the second (S2 only).
- Checking: S2 and S5 say there is no checking, so each player must bet at least the minimum or fold, until everyone remaining has put in the same amount. S3 says checking, calling and raising are all allowed **[contested]**.
- Folding exists in every source.

**Hand ranking** (strongest to weakest): four of a kind, full house, straight, three of a kind, two pair, pair, high card (S2, S3). A straight is five consecutive numbers, named by its top number.

**The snipe.** After the second betting round and before private cards are revealed, players take turns, from the first seat, naming a hand: its type and its top number (a "9 straight", a "7-high full house" meaning three sevens with a pair) (S2, S4, S5).
- Any hand that matches the call is revealed and ranked last, whatever it actually is (S2, S4). In S4's version it includes the caller's own hand if it matches. S5 phrases it as "that hand is revealed and automatically ranked last".
- Each player may call once (S3, S2). Whether a call that matches nothing costs the caller anything is unstated; no source describes a penalty (S4 explicitly has none), and it is likely a free miss **[inferred]**.
- Who is hit is a secret guess about someone's secret hand, informed by the community cards, the betting and the player's own cards. A strong hand is a target; a hand that stays unnamed is safe.
- Sniping can turn the best raw hand into the worst, so a weak hand that goes unsniped can win.

**Showdown.** Surviving players reveal their private cards. The best unsniped hand takes the pot (S2, S3, S5).
- Tie-breaks differ **[contested]**: S2 and S4 say compare the number in the combination, then the higher private card, then the other private card; S3 says number in the hand, then higher private cards, then higher sum of private cards. If every hand is sniped, or a tie survives, the pot is split (S2, S3, S4).

**Scoring, elimination, end.** The pot moves chips; there are no separate points. A player who reaches the target is safe, takes no further part, and (in S4's adaptation) hands their surplus to players who are out of chips, a minimum of 1 each; S5 says they can give surplus to others. Anyone at 0 is out. Play stops when one player remains, and that player is eliminated from the show (S1, S2, S3, S4, S5). Whether the show allows deals between players beyond that surplus gift is not confirmed.

## What is hidden from whom

| Step | Hidden from the others | Visible to all |
|---|---|---|
| Deal | Each guest's two private cards | Chip stacks, ante |
| Community cards | Nothing | The community cards (2 then 4) |
| Betting | Nothing about intent beyond cards | Bets, folds |
| Snipe | Nothing new; the call is public as spoken | The call, and whether it hit (the hit hand is revealed) |
| Showdown | Nothing | All remaining private cards |

Whether a snipe call is announced before later guests call (so later players see earlier calls) is not stated; the show plays it in turn, so later guests do see earlier calls **[inferred]**. The hit is revealed at once in S4 and S5.

## One room versus phones

Depends on the room:
- Private cards in hand at the table, with a dealer. On phones the server deals and each guest's view holds only their own two cards (fits the project's `viewFor` rule).
- Reading the table: a physical turn order, chips stacked visibly, other contestants' reactions and bluffs. On phones, show stacks and bets on screen; reactions are lost (voice/the Gallery of onlookers could stand in).
- Spoken snipe calls in turn: on phones, a numeric picker (type + top number), with a clock; a guest who does not call gets the worst result, which here is no snipe (matches "the clock never waits").
- The dealer collecting chips and surplus-gifting: pure bookkeeping, easy.
- The show's long think time and table talk. Per-step timers would replace them.

## Does it survive two players?

Mostly yes; one piece changes meaning.
- Chip pressure works: the target formula gives a two-player pair, 60 x 2 = target x 1, so target = 120 (all the chips). That means "reach the target" equals "win everything", so the survival target and the elimination collapse into a normal heads-up chip race **[inferred, S4 formula]**.
- Betting caps (smallest stack) still make sense and guarantee a finish.
- The snipe still works, and becomes sharper: with one opponent, every call is aimed at the only other hand, so it is a pure guess about one secret hand. Both guests can snipe, and a hit on the opponent's best hand flips the round. If both are hit, the pot is split. This is the heart of the mechanic and it survives.
- What is lost: the multi-way bluffing, the "who do I target" decision, and the surplus gift to the weak. A one-on-one match would also need a defined limit (rounds or hands), since a heads-up chip race to 120 could drag; each match must end in a win for one guest or a tie that is replayed.
- Verdict: the core (hidden hands, public cards, betting, a one-shot secret guess that demotes the named hand) survives with two guests; the elimination and surplus-gift layer does not and would need replacing with a fixed number of hands, or a chip lead, to finish.

## Open questions for a human watching the episode

1. Exact table size and whether the ante is 1.
2. Whether checking is allowed (S2/S5 vs S3).
3. Whether a snipe that misses has any cost, and whether all players can snipe the same target.
4. Exact tie-break order.
5. Whether a sniped caller's own matching hand is demoted.
