import { PRELUDE_GUESTS, type Piece, type QuadrilleDef, type QuadrillePicture, type QuadrilleView } from "../../shared/types";
import { legalMoves } from "./moves";
import { quadrille, startPieces, type QuadrilleState } from "./quadrille";

/**
 * A Quadrille Prelude beat's picture as the real match screen's view, played by Ana (the first player, and the viewer)
 * and Ben: the engine builds it, replaying the worked example's moves on the real move rules, so the client draws it
 * and holds no rules. `light` is the mover's piece that shows the pattern of their next Figure.
 */
export function preludeQuadrilleView(def: QuadrilleDef, picture: QuadrillePicture | undefined): { view: QuadrilleView; light: string | null } {
  if (!picture) throw new Error("every beat of the Quadrille's Prelude needs a picture");
  const [ana, ben] = PRELUDE_GUESTS.map((g) => g.id) as [string, string];
  const who = { ana, ben };
  const state: QuadrilleState = quadrille.start(def, [ana, ben], 0, 0).state;
  const ex = def.example;
  state.first = ana;
  state.routines = { [ana]: [...(picture.ana ?? ex.ana)], [ben]: [...(picture.ben ?? ex.ben)] };
  state.pos = { [ana]: 0, [ben]: 0 };
  state.limit = { [ana]: 5, [ben]: 4 };
  state.pieces = picture.pieces ? picture.pieces.map((p, i) => ({ id: `${p.owner}-${p.kind}${i}`, owner: who[p.owner], kind: p.kind, row: p.row, column: p.column })) : startPieces(def, [ana, ben]);

  let reordered = false;
  const reorder = () => {
    state.routines[ben] = [...ex.benReordered];
    state.pos[ben] = 0;
    state.limit[ben] = 5;
    reordered = true;
  };
  const played = picture.played ?? 0;
  for (let k = 0; k < played; k++) {
    if (k === 8) reorder();
    const m = ex.moves[k];
    if (!m) throw new Error(`the worked example has no move ${k + 1}`);
    const guest = who[m.guest];
    const figure = def.figures.find((f) => f.id === state.routines[guest]![state.pos[guest]!])!;
    const piece = state.pieces.find((p) => p.owner === guest && p.row === m.from[0] && p.column === m.from[1]);
    const move = piece && legalMoves(state.pieces, guest, figure, def.rows, def.columns).find((l) => l.piece === piece.id && l.row === m.to[0] && l.column === m.to[1]);
    if (!piece || !move) throw new Error(`worked example move ${k + 1} is not legal`);
    if (move.takes) {
      state.taken[guest]!.push(state.pieces.find((p) => p.id === move.takes)!.kind);
      state.pieces = state.pieces.filter((p) => p.id !== move.takes);
    }
    piece.row = m.to[0];
    piece.column = m.to[1];
    state.pos[guest]!++;
  }
  if (!reordered && (picture.reordered || played > 8)) reorder();

  const [anaPoints, benPoints] = picture.points ?? [0, 0];
  state.points = { [ana]: anaPoints, [ben]: benPoints };
  state.round = anaPoints + benPoints + 1;
  state.cycle = picture.cycle ?? 1;
  state.draft = { [ana]: [...state.routines[ana]!], [ben]: [...state.routines[ben]!] };
  state.step = "moves";
  state.mover = played % 2 === 0 ? ana : ben;
  if (picture.routine) {
    state.step = "routine";
    state.mover = null;
  } else if (picture.won) {
    state.step = "done";
    state.mover = null;
    state.won = { winner: who[picture.won.winner], why: picture.won.why };
  } else if (played <= 8 && state.pos[ana]! >= state.limit[ana]!) {
    state.step = "reorder";
    state.reorderer = ana;
    state.mover = null;
  } else if (played <= 8 && !reordered && state.pos[ben]! >= state.limit[ben]!) {
    state.step = "reorder";
    state.reorderer = ben;
    state.mover = null;
  } else if (picture.penalty) {
    state.penalty = ben;
    state.mover = ana;
  } else if (picture.skipped) {
    const figure = state.routines[ana]![state.pos[ana]!]!;
    state.last = { guest: ana, figure, skipped: true, timeout: null, piece: null, from: null, to: null, takes: null };
    state.pos[ana]!++;
    state.mover = ben;
  }

  const view = quadrille.viewFor(state, ana) as QuadrilleView;
  const lighter = picture.penalty ? ben : ana;
  const lit = picture.light && state.pieces.find((p) => p.owner === lighter && p.row === picture.light!.row && p.column === picture.light!.column);
  if (picture.light && !lit) throw new Error("the Prelude lights a square with no piece of the mover's on it");
  return { view, light: lit ? lit.id : null };
}
