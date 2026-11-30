import { PRELUDE_GUESTS, type WeaveDef, type WeavePicture, type WeaveView } from "../../shared/types";
import { checklistFor } from "./paths";

/**
 * A Weave Prelude beat's picture as the real match screen's view, played by Ana and Ben: the engine builds it,
 * so the client draws it and holds no path rules. Ana is the viewer; when paths are drawn, Ben is proving her Knot.
 */
export function preludeWeaveView(def: WeaveDef, picture: WeavePicture | undefined): WeaveView {
  if (!picture) throw new Error("every beat of the Weave's Prelude needs a picture");
  const board = def.boards.find((b) => b.id === picture.board);
  if (!board) throw new Error(`the Prelude names a board the Weave doesn't have: ${picture.board}`);
  const [ana, ben] = PRELUDE_GUESTS.map((g) => g.id) as [string, string];
  const [anaPoints, benPoints] = picture.points ?? [0, 0];
  const drawing = picture.paths !== undefined;
  return {
    type: "weave",
    step: drawing ? "unravel" : "turns",
    board: structuredClone(board),
    threads: picture.threads.map((t) => ({ ...t })),
    round: 1,
    points: { [ana]: anaPoints, [ben]: benPoints },
    roundsToWin: def.roundsToWin,
    chooser: null,
    mover: drawing ? null : picture.mover === "ben" ? ben : picture.mover === "ana" ? ana : null,
    place: picture.place ?? 1,
    deadline: null,
    unravel: drawing ? { caller: ana, prover: ben, paths: structuredClone(picture.paths!), checklist: checklistFor(board, picture.threads, picture.paths!) } : null,
    lastRound: null,
  };
}
