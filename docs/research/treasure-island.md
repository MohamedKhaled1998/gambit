# Treasure Island in The Devil's Plan

Research for ClickUp task 123u8tyu7xp. Question: what are the exact rules of Treasure Island as played in The Devil's Plan, which parts need one room, how would they translate to phones, and does the core survive with two guests?

## Confidence and sources

No official rulebook is public. Netflix has not published the rules, and I could not watch the episode. The rules below come from fan and press write-ups of the broadcast, so treat every number as "as reported", not verified. Where sources disagree I say so.

- [Dexerto, season 2 match results](https://www.dexerto.com/tv-movies/the-devils-plan-season-2-winners-eliminations-match-results-3190302/): the most detailed English account, read in full. Main source for the rules and result.
- [NamuWiki, Death Room Day 4](https://namu.wiki/w/%EB%8D%B0%EB%B8%94%EC%8A%A4%20%ED%94%8C%EB%9E%9C:%20%EB%8D%B0%EC%8A%A4%EB%A3%B8/4%EC%9D%BC%EC%B0%A8): Korean fan wiki, usually transcribes the on-screen rules. The site blocked my fetches (403), so I only saw its text through search-engine excerpts. Second-hand.
- [Yoshiki O on Medium, Day 4 analysis](https://medium.com/@yoshiki_o/devils-plan-season-2-day-4-main-match-treasure-island-analysis-b242b70184f7): fan analysis. Blocked (403); only seen via search excerpts. Its [Day 7 note](https://note.com/yoshiki_o/n/n0d78db52640a?hl=en) confirms the blind auction and the "more pieces wins ties" rule.
- [Wikipedia, The Devil's Plan](https://en.wikipedia.org/wiki/The_Devil%27s_Plan): confirms season 2 (Death Room), streaming from 6 May 2025, 14 contestants, winner Jeong Hyun-gyu. It has no Treasure Island detail.

## The facts

**Season and players.** Season 2, "Death Room", Day 4 main match. The season started with 14 contestants. Dexerto's results list nine names for this match, so it was played by nine, not the whole cast (the article does not state the count; I infer nine from the ranking).

**Map and treasure.** A 9 x 9 board (81 squares) of land, water, fences and walls. Ten of the land squares hold a box, and exactly one box is the treasure chest. Boxes have colours, and a colour sets what the box is worth when opened: green and sky blue 5, yellow, white and brown 8, pink and blue 12, red, orange and purple 15 (NamuWiki via search excerpt). Dexerto says a box is worth 5 to anyone who opens it after the first opener; NamuWiki says a box opened once has its value fixed at 5. Sources conflict, so I can't say whether the colour values or a flat 5 applied after the first opening. The first opener evidently gets the full colour value.

**Resources.** Each guest starts with 20 auction chips and one basic arrow. Chips cannot be given away. Arrows cannot be traded or altered. Guests also hold Pieces (the season's life/currency), which matter at the end.

**Auctions.** The game runs nine rounds. Dexerto says auctions are rounds 1, 3, 5, 7, 9 and exploration is 2, 4, 6, 8. NamuWiki (via search) says auctions are rounds 1, 2, 3, 5, 7 and exploration 4, 6, 8, 9. Not resolved. Either way, a round is either an auction or an exploration. In an auction, 11 to 13 arrows are offered. Each guest secretly commits chips to a booth, and a dealer takes them. Highest bids pick arrows first, in descending order. A tie goes to whoever has more Pieces, then to a draw of lots.

**Exploration.** Each exploration round lasts 40 minutes. Guests visit a dealer room any time, for up to 3 minutes, to lay out arrows. Rules reported by Dexerto:
- An arrow starts from the fixed start square and begins and ends on red dots, giving straight lines or right angles.
- Arrows chain end to end and may only touch at endpoints, never overlap or sit mid-line.
- On reaching a box a guest either opens it (points plus a clue) or goes on.
- Spent arrows come back only next round.
- One arrow may be borrowed per round by mutual agreement. This is the only negotiation the rules allow.
- Paying 1 Piece reveals the clues in an already-opened box but earns no points.
- Dexerto reports that guests found a hidden freedom in the rules: arrows can go diagonally and even in 3D, which reached boxes otherwise out of range.

**What each guest knows.** Bids are blind. What a guest has laid out, found and learned from clues is private to them (inferred from the dealer-room setup and the clue-for-a-Piece rule; no source states the visibility model outright). The treasure chest's position is hidden, and clues from boxes point toward it. What the clues said is not in any source I could read. Uncertain.

**Deception and negotiation.** Reported sources describe only the arrow loan and the Piece price of clues. I found no account of bluffing, though blind bidding invites guessing the others' bids. Treat the rest as open.

**Scoring and end.** The game ends at once when someone finds the chest (they get a special Piece reward: steal 4 Pieces from others), or after round 9. Points convert to Pieces: Dexerto says 41+ points gives two Pieces, 31 to 40 gives one, 10 to 20 loses one, under 10 loses two. The 21 to 30 band is not stated (presumably zero). Actual result: Yoon So-hui found the chest. Three guests scored 45 and gained two Pieces; So-hui had 40; Justin H. Min scored 20, lost his only Piece and was eliminated, which added 100 million won to the prize pool.

**Reception.** NamuWiki's Seven High page (search excerpt only, uncertain) says the production admitted the rules were poorly designed. I couldn't verify it.

## One room versus phones

| Part | Depends on the room | Phone translation |
| --- | --- | --- |
| Blind auction | Booth and dealer hand-over | Easy: each guest submits a bid privately, reveal together. |
| Arrow building | Physical arrows laid on a real board in a dealer room, 3-minute visits | Easy: a grid editor with snapping. The 3D and diagonal trick was a loophole of physical pieces and would need a ruling. |
| Exploration timer | 40-minute rounds | Far too long. Shrink to one or two minutes to fit think time. |
| Loaning an arrow | Talking face to face | Needs a chat or offer action. The clock never waits, so it needs a short window. |
| Clue Pieces | Pieces as a shared currency | Not in a one-on-one series; would need a stand-in. |
| Hidden board and boxes | Fixed physical layout | Server holds the board; views reveal only what a guest has opened. |

## Does it survive with two guests?

Verdict: a reduced core survives; the full game does not.

What survives: spend a limited budget on a blind auction for tools, then use them to race over a hidden map to a treasure. With two guests the auction becomes a pure guess of the other's bid, which is a fine duel. The search is a race, so it stays a contest.

What breaks or weakens:
- Tie-breaks by Pieces and lots need replacing, since Pieces don't exist in the series.
- The end-of-game point-to-Pieces ladder and stealing 4 Pieces mean nothing; replace with a direct win condition (the chest finder wins, else most points).
- The arrow loan only helps a rival, so with two guests it's almost never agreed. Drop it or make it a real trade.
- Bluff-by-crowd effects vanish; the nine-guest social layer was where most variety came from.
- A match could end in a tie (equal points, no chest), so it needs a tie-break or replay per the series rules.

Open questions for design (not decided here): clue content, whether boxes are visible to both, and how long a phone round should be.
