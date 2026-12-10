import type { MaskedHandDef, MaskedHandPicture, MaskedHandView } from "../../shared/types";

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
    ready: picture.step === "accusing" ? { ready: picture.sealed ? 1 : 0, of: 2 } : null,
    sealed: picture.sealed === true,
    accusations: showdown && picture.accusations ? { ...picture.accusations } : null,
    accused: showdown && picture.accused ? { ...picture.accused } : null,
    shown: showdown && picture.shown ? Object.fromEntries(Object.entries(picture.shown).map(([id, cards]) => [id, [...cards]])) : null,
    past: [],
    deadline: null,
    target: picture.target ?? null,
    safe: [],
    out: [],
    announced: null,
  };
}
