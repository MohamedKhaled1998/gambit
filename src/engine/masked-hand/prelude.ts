import type { MaskedHandDef, MaskedHandPicture, MaskedHandView } from "../../shared/types";
import { bestHand, compareGuests } from "./hands";

/**
 * A Masked Hand Prelude beat's picture as the real match screen's view, from Ana's side: the engine builds it, so the
 * client holds no rules. Like a real view it shows Ben's hidden cards only in the showdown.
 */
export function preludeMaskedHandView(def: MaskedHandDef, picture: MaskedHandPicture | undefined): MaskedHandView {
  if (!picture) throw new Error("every beat of the Masked Hand's Prelude needs a picture");
  const showdown = picture.step === "showdown";
  const ids = Object.keys(picture.stacks);
  const folded = picture.folded ?? [];
  const bets = picture.bets ?? Object.fromEntries(ids.map((id) => [id, 0]));
  const turn = picture.step === "betting" && picture.turn ? { guest: picture.turn, deadline: def.turnSeconds * 1000 } : null;
  const shown = showdown && picture.shown ? Object.fromEntries(Object.entries(picture.shown).map(([id, cards]) => [id, [...cards]])) : null;
  const showdownIds = shown ? Object.keys(shown) : [];
  const hands = shown && picture.table.length >= 3 ? Object.fromEntries(showdownIds.map((id) => [id, bestHand(shown[id]!, picture.table)])) : null;
  const accused = showdown && picture.accused ? { ...picture.accused } : null;
  const accusations = showdown && picture.accusations ? Object.fromEntries(showdownIds.map((id) => [id, picture.accusations![id] ?? null])) : null;
  const accusationHits =
    accusations && hands
      ? Object.fromEntries(
          showdownIds.map((id) => {
            const mine = accusations[id];
            return [id, !!mine && showdownIds.some((h) => hands[h]!.rank === mine.rank && hands[h]!.numbers[0] === mine.number)];
          }),
        )
      : null;
  let winners: string[] = [];
  if (shown && hands && accused) {
    const beats = (a: string, b: string) =>
      accused[a] !== accused[b] ? (accused[a] ? -1 : 1) : accused[a] ? 0 : compareGuests({ hidden: shown[a]!, table: picture.table }, { hidden: shown[b]!, table: picture.table });
    for (const g of showdownIds) {
      if (winners.length === 0) winners = [g];
      else {
        const c = beats(g, winners[0]!);
        if (c > 0) winners = [g];
        else if (c === 0) winners.push(g);
      }
    }
  }
  return {
    type: "maskedHand",
    deal: picture.deal,
    deals: def.deals,
    step: picture.step,
    mine: [...picture.mine],
    table: [...picture.table],
    stacks: { ...picture.stacks },
    pot: picture.pot,
    cap: picture.cap,
    room: picture.cap,
    bets: { ...bets },
    folded: [...folded],
    raisesLeft: def.raises,
    turn,
    first: "ana",
    ready: picture.step === "accusing" ? { ready: picture.sealed ? 1 : 0, of: ids.length - folded.length } : null,
    sealed: picture.sealed === true,
    accusations,
    accusationHits,
    accused,
    shown,
    showdown: hands ? { winners, pot: picture.pot, hands } : null,
    past: [],
    deadline: null,
    target: picture.target ?? null,
    safe: [],
    out: [],
    announced: null,
  };
}
