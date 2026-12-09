# Equation Hi-Low in The Devil's Plan

Research for ClickUp ticket 123u8tyu7xq. Confidence is marked per claim: **[firm]** means two or more sources agree, **[single]** means one source, **[unverified]** means I could not confirm it.

## Sources and trust

No first-party rulebook is public. The nearest to primary are the on-screen game as described by recaps, plus one student paper (S1) that reads the rules off the broadcast.

- S1: Rinaldi Munir course paper, ITB, "Analytical Framework of Hi-Lo Equation Strategy" (Dec 2023). Has the most complete rule text. Secondary: it cites Netflix screenshots and a Medium analysis. https://informatika.stei.itb.ac.id/~rinaldi.munir/Matdis/2023-2024/Makalah2023/Makalah-Matdis-2023%20(139).pdf
- S2: Dexerto, "The Devil's Plan games explained". https://www.dexerto.com/tv-movies/the-devils-plan-games-explained-2310672/
- S3: Epicstream, "The Devil's Plan games explained". https://epicstream.com/article/the-devils-plan-games-explained
- S4: Search-result summaries of NamuWiki (Season 1, Day 6), TV Tropes and Grokipedia. I could not open these pages (HTTP 403), so everything from them is **[single, unverified]**.
  - https://en.namu.wiki/w/%EB%8D%B0%EB%B8%94%EC%8A%A4%20%ED%94%8C%EB%9E%9C(%EC%8B%9C%EC%A6%8C%201)/6%EC%9D%BC%EC%B0%A8
  - https://tvtropes.org/pmwiki/pmwiki.php/Series/TheDevilsPlan
- Not read (403): the Medium design analysis cited by S1, and mdwiki.

## Season and players

- Season 1 (Netflix, 2023), the sixth and last Main Match, on Day 6. [firm: S2, S3, S4]. I found nothing placing it in Season 2; Season 2 match lists did not mention it.
- It is played by the contestants still in the running, as one table. Reports say it ran about 25 rounds and seven hours with four left, and ended with three remaining. [S4 only, unverified]. Exact starting table size: not confirmed.

## Cards

- Number cards: four suits, called Gold, Silver, Bronze and Dirt (S2 says black for the last), numbered 0 to 10 in S1 (44 cards), 1 to 10 in S2. **Discrepancy**; treat the range as unconfirmed. The colour is only a tiebreaker (Gold > Silver > Bronze > Dirt) [S1; S2 says colour affects final scoring].
- Operator cards: each player holds a personal set of addition, subtraction and division [S1, S2]. Extra square root and multiplication cards, four of each, sit in the shared deck [S1]. S1 calls it a 52-card deck (44 numbers plus 8 specials).

## Deal and hidden card

1. Each player pays an ante of one chip [S1, S2].
2. Each player gets one face-down number card (the hidden card). A square root or multiplication card dealt here is returned and redrawn until it is a number [S1].
3. Each player then gets two face-up cards. Special cases [S1 only]:
   - Square root dealt face-up: the player also gets an extra number card.
   - Multiplication dealt face-up: the player must discard one of their addition, subtraction or multiplication cards and draw one more number card. Division cannot be discarded.
   - A further operator dealt after one of those is discarded and redrawn until a number arrives.
4. First betting round.
5. One more face-up number card each.

## Betting and chips

- Start: each contestant exchanges pieces for chips, reported as 5 chips per piece [S2, S4]. Whether the stake is "five chips total" or "per piece" is ambiguous in sources; **unverified**.
- Bets cannot exceed the chip count of the player with the fewest chips [S1, S2, S4]. Players can fold [S1, S2].
- A round of betting continues until everyone has matched the bet or folded [S1].
- After all cards are out, players build an equation with their number and operator cards, then a final betting round starts [S1].

## Targets and selection

- High means the equation result nearest 20; low means nearest 1 [S1, S2, S3].
- Each player secretly picks a marker, 1 or 20, after the final bet. A square root card applies to a single number only [S1].
- A player who can build two separate equations, one near 20 and one near 1, may declare a swing bet and wins only if they win both sides [S1, S4]. In S4's summary, a failed swing hands the whole pot to the player who beat them. **[single, unverified]**. Swing wins were rare.
- S4 reports that after round 25 the high/low choices became simultaneous. **[single, unverified]**.

## Showdown and scoring

- Markers and equations are revealed together; players with the same marker compete [S1].
- Each winner (high and low) takes half the pot; an odd chip is discarded [S1].
- Ties: for high, the highest number card wins; for low, the lowest. If those tie, colour rank breaks it [S1].
- A player with 0 chips is eliminated. The match continues until the field is cut down; the exact stop rule was not confirmed [S1, S4].

## What depends on being in one room

| Element | In the room | On phones |
|---|---|---|
| Hidden card | Held physically, seen only by the owner | Per-guest view; easy |
| Face-up cards | Everyone sees them on the table | Shared public view; easy |
| Betting | Spoken, with players reading each other's faces and hesitation | Bet buttons with a timer; the table talk is lost. This is the main loss, since a bluff game depends on it |
| Building the equation | Cards laid out on a table | Tap-to-compose expression; needs an expression validator and evaluator, with a clear precedence rule (S1 notes human and computer precedence can differ) |
| Simultaneous reveal | Markers turned over together | Both choices committed, then revealed; trivially fair on a server |
| Waiting on a slow player | Social pressure | A think-time timer with a worst-result default (fits the "clock never waits" rule) |

## Does the core survive with two players?

**Yes, with changes.** Hidden card, common face-up cards, chip betting, equation-building and the hi/lo choice all work for two.

Two-player effects:
- "Half the pot to each of high and low" collapses. With two players, either they pick different markers (each wins their own side, so a split or a fold decides) or the same marker (a head-to-head). Needs a defined rule.
- The swing bet has a clear meaning (win both against one opponent), but the "beaten swing player" penalty is simpler.
- The "bets can't exceed the shortest stack" rule is just the smaller of two stacks.
- Tiebreaks via colours and card values still work.
- Without a table, the bluff is thinner, so equation skill matters more. That suits a short best-of-three match with a clock.
- The 25-round length must be cut sharply for a few-minute match.

## Open questions

- Exact number range of the number cards (0-10 or 1-10) and the deck size.
- Starting chip total and exact pot split rules at the table.
- Whether the swing penalty described in S4 is accurate.
- Number of players at the table and the stop rule.
