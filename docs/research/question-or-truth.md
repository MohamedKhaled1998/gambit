# Question or Truth (The Devil's Plan)

Ticket: ClickUp 123u8tyu7xk. Researched 2026-12-09.

## Identification

The ticket's "Question or Truth" is most likely **"Question and Truth"**, the third and deciding game of the best-of-three final in *The Devil's Plan: Death Room* (Netflix, Season 2, 2025). Only one game on the show matches (hidden card order, questions, a final guess). Wikipedia lists it under the Final Match, after Big Small and Bagh Chal, between Jeong Hyun-gyu and Yoon So-hui; Jeong won it and the series [1]. Confidence: high on identity, medium on exact rules (see Uncertainty).

## Sources and trust

- [1] Wikipedia, "The Devil's Plan", Final Match section. Brief and secondary, but consistent with [2] on the core. https://en.wikipedia.org/wiki/The_Devil%27s_Plan
- [2] Yoshiki O, note.com, "Season 2 Day 7 Final 3 'Question and Truth' Analysis". A single fan blog and the only source with full rules (setup, 11 questions, tie handling). No official Netflix rulebook was found. https://note.com/yoshiki_o/n/n0d78db52640a
- [3] Sportskeeda finale coverage (confirms it was the third game, 10 tokens, guess-the-order-by-questions). https://www.sportskeeda.com/us/k-pop/the-devil-s-plan-2-finale-who-won-grand-prize-money-amount

Details below come from [2] unless marked [1]/[3].

## Rules (summarised)

- **Season / players:** Season 2 (Death Room), final, game 3 of 3. Exactly two players, head to head.
- **Setup:** Each player has a 52-card deck (no jokers) and 10 tokens. Each secretly picks 8 cards and lays them in a row. Constraint: cards of the same suit must ascend left to right (they need not be adjacent); different suits are unconstrained. Card values are numbers plus A/J/Q/K. Play starts when both are laid out. [1] and [3] agree on 8 cards and 10 tokens (the card count is from [1]; [3] was not explicit).
- **Each round starts with a blind bid:** both players secretly commit any number of tokens within 30 seconds. The higher bid wins the right to act.
- **Tie:** equal bids collect the tokens, each player gets 2 fresh tokens, and bidding restarts. (Wording in [2] is terse; treat the exact refund as uncertain.)
- **Winner of the bid chooses one of two actions:**
  - **Question:** pick one of 11 fixed questions about the opponent's row; the opponent must answer truthfully. The 11 fall in three groups: sums (three chosen positions; one suit; all letter cards; all number cards), counts (number of letter cards; number of number cards; cards matching a given value), and positions (where a suit sits; where cards of the same value sit; where consecutive values sit; where the highest and lowest sit). The round ends once the answer is given.
  - **Truth:** name the opponent's full row in order (value only, suits not needed). A fully correct guess wins the game. A wrong guess ends the round, with no stated other penalty.
- **Token flow:** after each round both players get 2 tokens. Bid tokens are spent. Opponent's exact count is hidden, but when a player falls to 5 or fewer a public indicator (a red light) shows it, and it is announced again when they rise above 5 [1][2].
- **Hidden from whom:** each player's row is hidden from the opponent. Bids are hidden until both are in. Token counts are hidden except for the 5-or-fewer signal. The question menu and rules are public.
- **Scoring / end:** no points. First player to guess the opponent's whole row wins the game (and one point in the best-of-three). Reported length varies by source (about 18 to over 33 rounds, [3]); it ran long because guessing is a gamble and bids are costly.

## Room dependence and phone translation

| Room element | On phones |
|---|---|
| Physical cards arranged in a hidden rack | Row-builder UI. Enforcing the ascending-per-suit rule is trivial in code, and a leak-free view only ever shows a guest their own row. |
| Verbal question and answer, honour system ("must answer truthfully") | The engine computes the answer from the secret row, so cheating is impossible and the answerer does nothing. This is strictly better than the room. |
| Verbal Truth guess spoken aloud | A guess entry UI. |
| Simultaneous blind bid with tokens in hand and a 30 s timer | Simultaneous sealed commit, revealed together. Fits the engine's clock model: a guest who does not bid gets the worst result (bid 0). |
| Red light for 5 or fewer tokens | A public flag in the view. |
| Staff and cameras watching the room | Not needed. |

Nothing in the core needs a shared room. The only real change is that the engine, not the player, answers questions.

## Does it survive with two players?

**Yes.** It was designed and played as a strict one-on-one: all sealed bidding, deduction and a first-to-guess win are two-player. It also fits our shape: a match ends in a win for one guest (a tie is impossible once someone guesses right). Caveats for design: (1) a match can run very long (18 to 33+ rounds), so we would need a round cap or time limit with a defined winner at expiry, since the clock never waits; (2) the rules say nothing on what happens when both guess wrong forever, or when tokens run out (the 2 per round income may prevent it); (3) the first-to-bid-more advantage could snowball, which is probably why the 5-token signal exists.

## Uncertainty

- Rules rest on one fan analysis [2] plus brief confirmation in [1][3]. [2] names the players as "See-won and Ha-seok", which conflicts with [1] (Hyun-gyu and So-hui); [2] looks like a transcription slip, but I did not verify it against the episode.
- Tie bid handling and the exact meaning of "collected" are unclear.
- One search summary mentioned a related game "Tagiron" (a commercial number-deduction game) as inspiration. This comes from [2] only and I could not confirm it; I did not verify Tagiron's own rules.
- Not verified against the Netflix episode or any official rulebook; the Korean title and an official rule card were not found.
