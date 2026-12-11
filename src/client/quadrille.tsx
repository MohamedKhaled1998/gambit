import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type ClientAction, type LegalMove, type Piece, type PieceKind, type PublicGuest, type QuadrilleFigure, type QuadrilleView, type RoutineSlot, type Square } from "../shared/types";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";
import { useI18n } from "./i18n";

type Act = (action: ClientAction) => void;


/** A Figure's pattern on a 5×5 grid around its piece, so a card never relies on its name alone. */
function Pattern({ figure }: { figure: QuadrilleFigure }) {
  const lit = new Set(figure.offsets.map(([r, c]) => `${r},${c}`));
  const cells = [];
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) cells.push(<i key={`${r},${c}`} className={r === 0 && c === 0 ? "c" : lit.has(`${r},${c}`) ? "on" : ""} />);
  return <div className="g" dir="ltr" aria-hidden="true">{cells}</div>;
}

/** The five Figures' patterns as small grids, for the Rules card. */
export function FigurePatterns({ figures }: { figures: QuadrilleFigure[] }) {
  const { t } = useI18n();
  return <div className="quad-figrow" aria-label={t("quad.figuresAria")}>{figures.map((f) => <FigureCard key={f.id} figure={f} />)}</div>;
}

function FigureCard({ figure, status, drag, ...rest }: { figure: QuadrilleFigure | null; status?: RoutineSlot["status"] | undefined; drag?: boolean | undefined } & React.HTMLAttributes<HTMLDivElement>) {
  const { t, named } = useI18n();
  const figureName = figure ? named("figure", figure.id, figure.name) : "";
  const label = figure ? `${figureName}${status ? `, ${status === "next" ? t("quad.next") : status === "used" ? t("quad.used") : ""}` : ""}` : status === "out" ? t("quad.sitsOut") : t("quad.faceDown");
  return (
    <div {...rest} data-out={t("quad.sitsOut")} className={`quad-fig${figure ? "" : " down"}${status === "used" ? " used" : ""}${status === "next" ? " next" : ""}${status === "out" ? " out" : ""}${drag ? " drag" : ""}`} aria-label={label}>
      {figure ? <><Pattern figure={figure} /><div className="nm">{figure.emblem} {figureName}</div></> : <div className="nm">{status === "out" ? t("quad.sitsOut") : "◆"}</div>}
    </div>
  );
}

/** A row of five Figure slots: used face up, the next one highlighted, the rest face down for the rival. */
function FigureRow({ slots, figures }: { slots: RoutineSlot[]; figures: QuadrilleFigure[] }) {
  return (
    <div className="quad-figrow">
      {slots.map((s, i) => <FigureCard key={i} figure={figures.find((f) => f.id === s.figure) ?? null} status={s.status} />)}
    </div>
  );
}

/** Drag Figure cards to new slots, then Ready; each change is saved so a timeout keeps the order shown. */
function RoutineEditor({ view, you, act, title, opening }: { view: QuadrilleView; you: string; act: Act; title: string; opening: boolean }) {
  const { t } = useI18n();
  const [order, setOrder] = useState<string[]>(view.draft ?? []);
  const [held, setHeld] = useState<{ from: number; x: number; y: number } | null>(null);
  useEffect(() => setOrder(view.draft ?? []), [view.step, view.reorderer, view.round]);
  const ready = view.ready.includes(you);
  const start = (i: number) => (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setHeld({ from: i, x: e.clientX, y: e.clientY });
  };
  const drop = (e: React.PointerEvent) => {
    if (!held) return;
    const i = held.from;
    setHeld(null);
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-slot]");
    const to = el ? Number(el.getAttribute("data-slot")) : i;
    if (to === i || Number.isNaN(to)) return;
    const next = [...order];
    const [moved] = next.splice(i, 1);
    next.splice(to, 0, moved!);
    setOrder(next);
    act({ type: "submitRoutine", order: next });
  };
  const heldFigure = held ? view.figures.find((f) => f.id === order[held.from]) ?? null : null;
  return (
    <section className="quad-editor" aria-label={title}>
      <div className="quad-figrow">
        {order.map((id, i) => (
          <div key={id} className="slot" data-slot={i} onPointerDown={start(i)} onPointerMove={(e) => held && setHeld({ ...held, x: e.clientX, y: e.clientY })} onPointerUp={drop} onPointerCancel={() => setHeld(null)}>
            <FigureCard figure={view.figures.find((f) => f.id === id)!} drag={held?.from === i} status={opening && i === 4 ? "out" : undefined} />
            <div className="slotnum">{i + 1}</div>
          </div>
        ))}
      </div>
      <DockSlot><button className="primary" disabled={ready} onClick={() => act({ type: "ready" })}>{t("quad.readyCount", { label: t(ready ? "quad.readyDone" : "quad.ready"), n: view.ready.length })}</button></DockSlot>
      {held && heldFigure && <div className="quad-ghost card" style={{ left: held.x, top: held.y }} aria-hidden="true"><FigureCard figure={heldFigure} /></div>}
    </section>
  );
}

/** A piece: the Crown as a coin with its crown, an Escort as a diamond. */
function PieceMark({ kind, mine, className = "", ...rest }: { kind: PieceKind; mine: boolean; className?: string } & React.HTMLAttributes<HTMLSpanElement>) {
  return <span {...rest} className={`quad-pc ${mine ? "mine" : "foe"} ${kind} ${className}`}><span>{kind === "crown" ? "♛" : ""}</span></span>;
}

const TAKEN = { crown: "♛", escort: "◆" } as const;

/**
 * Slides each piece from where it was drawn last to where it is drawn now (FLIP): after every render, a piece whose
 * square changed starts at its old spot and glides to the new one. Positions are kept relative to the board, so a
 * scroll never looks like a move. A drag-and-drop asks to skip the next slide, since the finger already carried it.
 */
function usePieceSlides(board: React.RefObject<HTMLDivElement | null>) {
  const was = useRef(new Map<string, { x: number; y: number }>());
  const skip = useRef(false);
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    const origin = el.getBoundingClientRect();
    const still = skip.current || matchMedia("(prefers-reduced-motion: reduce)").matches;
    skip.current = false;
    const now = new Map<string, { x: number; y: number }>();
    for (const pc of el.querySelectorAll<HTMLElement>("[data-pid]")) {
      // The square, not the piece: a piece mid-slide is drawn off its square, and measuring it would start another slide.
      const r = (pc.closest("[data-sq]") ?? pc).getBoundingClientRect();
      const at = { x: r.left - origin.left, y: r.top - origin.top };
      now.set(pc.dataset.pid!, at);
      const before = was.current.get(pc.dataset.pid!);
      if (still || !before || (Math.abs(before.x - at.x) < 1 && Math.abs(before.y - at.y) < 1)) continue;
      pc.animate([{ translate: `${before.x - at.x}px ${before.y - at.y}px`, zIndex: 3 }, { translate: "0 0", zIndex: 3 }], { duration: 420, easing: "cubic-bezier(.4,0,.2,1)" });
    }
    was.current = now;
  });
  return () => { skip.current = true; };
}

/** The Quadrille's match screen, as the prototype's variant B: your side at the bottom, tap or drag a piece, then Confirm. */
export function QuadrilleScreen({ view, guests, you, now, act, demo = false }: { view: QuadrilleView; guests: PublicGuest[]; you: string; now: number; act: Act; /** An onlooker's view: names instead of "You", and no Confirm. */ demo?: boolean }) {
  const { t, rich, named } = useI18n();
  const foe = guests.find((g) => g.id !== you)!.id;
  const name = (id: string) => guests.find((g) => g.id === id)?.name ?? "";
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<Square | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const skipSlide = usePieceSlides(boardRef);
  const mine = view.step === "moves" && view.mover === you;
  // A new turn clears the last pick: a change of mover or step, a take, or any move landing (a penalty move leaves the same mover).
  const landed = view.last ? `${view.last.piece}:${view.last.to?.row},${view.last.to?.column}:${view.last.guest}` : "";
  useEffect(() => { setSelected(null); setPending(null); }, [view.mover, view.step, view.pieces.length, landed, view.cycle, view.round]);

  // Your own side is at the bottom: when your Throne is on row 0, the board is turned half a circle.
  const turned = view.thrones[you]!.row === 0;
  const show = (s: Square): Square => (turned ? { row: view.rows - 1 - s.row, column: view.columns - 1 - s.column } : s);
  const at = (row: number, column: number) => view.pieces.find((p) => p.row === row && p.column === column);
  const movesOf = (id: string): LegalMove[] => view.legal.filter((m) => m.piece === id);
  const lit = selected ? movesOf(selected) : [];
  const piece = selected ? view.pieces.find((p) => p.id === selected) : null;
  const pick = (p: Piece) => {
    if (!mine || p.owner !== (view.penalty ?? you) || movesOf(p.id).length === 0) return false;
    setSelected(p.id);
    setPending(null);
    return true;
  };
  const choose = (row: number, column: number) => {
    if (selected && lit.some((m) => m.row === row && m.column === column)) setPending({ row, column });
  };
  const squareUnder = (x: number, y: number): Square | null => {
    const el = document.elementFromPoint(x, y)?.closest("[data-sq]");
    if (!el) return null;
    const [row, column] = el.getAttribute("data-sq")!.split(",").map(Number) as [number, number];
    return { row, column };
  };
  const down = (p: Piece) => (e: React.PointerEvent) => {
    if (!pick(p)) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setGhost({ x: e.clientX, y: e.clientY });
  };
  // The piece holds the pointer while dragged, so letting go also clicks it; that click must not undo the drop.
  const dropped = useRef(false);
  const up = (e: React.PointerEvent) => {
    if (!ghost) return;
    setGhost(null);
    const s = squareUnder(e.clientX, e.clientY);
    if (s && selected && lit.some((m) => m.row === s.row && m.column === s.column)) {
      dropped.current = true;
      skipSlide();
      choose(s.row, s.column);
    }
  };
  const tap = (p: Piece) => {
    if (dropped.current) { dropped.current = false; return; }
    pick(p);
  };

  const last = view.last;
  const figureName = (id: string) => { const f = view.figures.find((x) => x.id === id); return f ? named("figure", f.id, f.name) : undefined; };
  const fallbackFigure = t("quad.fallbackFigure");
  // Who the words speak to: you, or no one when the screen is watched by an onlooker, so every guest is named.
  const me = demo ? null : you;
  const pieceLabel = (p: Piece) => {
    const crown = p.kind === "crown";
    return p.owner === me ? t(crown ? "quad.crownMine" : "quad.escortMine") : me === null ? t(crown ? "quad.crownOf" : "quad.escortOf", { name: name(p.owner) }) : t(crown ? "quad.crownTheirs" : "quad.escortTheirs");
  };
    const why: Record<string, string> = {
    "took-crown": t("quad.crownTaken"),
    "reached-throne": t("quad.crownReached"),
    "more-pieces": t("quad.morePieces"),
    "nearer-throne": t("quad.nearer"),
  };
  const roundEnd = view.won ? (view.won.winner === null ? t("quad.levelCap") : view.won.winner === me ? t("quad.youWonRound", { why: why[view.won.why]! }) : t("quad.roundWon", { name: name(view.won.winner), why: why[view.won.why]! })) : null;
  const nextFigure = (g: string) => figureName(view.routines[g]!.find((x) => x.status === "next")?.figure ?? "") ?? fallbackFigure;
  const banner =
    view.penalty ? (view.penalty === me ? t("quad.penaltyYou", { mover: name(view.mover!), figure: nextFigure(view.penalty) })
      : view.mover === me ? t("quad.penaltyOpp", { name: name(view.penalty), figure: nextFigure(view.penalty) })
      : t("quad.penaltyWatch", { name: name(view.penalty), mover: name(view.mover!), figure: nextFigure(view.penalty) }))
    : last?.timeout ? (last.timeout === "random" ? (last.guest === me ? t("quad.timeoutTwiceYou") : t("quad.timeoutTwice", { name: name(last.guest) })) : (last.guest === me ? t("quad.timeoutOnceYou") : t("quad.timeoutOnce", { name: name(last.guest) })))
    : last?.skipped ? (last.guest === me ? t("quad.skippedYou", { figure: figureName(last.figure) ?? fallbackFigure }) : t("quad.skipped", { name: name(last.guest), figure: figureName(last.figure) ?? fallbackFigure }))
    : null;
  const ms = view.deadline === null ? null : view.deadline - now;
  const mover = view.penalty ?? you;
  const fig = mine ? figureName(view.routines[mover]!.find((x) => x.status === "next")?.figure ?? "") ?? fallbackFigure : null;
  // A penalty move is made with the late guest's Figure, not the mover's.
  const moverFig = view.mover ? nextFigure(view.penalty ?? view.mover) : null;
  const editing = view.step === "routine" || (view.step === "reorder" && view.reorderer === you);
  const status: React.ReactNode =
    view.step === "done" ? (roundEnd ?? "")
    : view.step === "routine" ? (view.ready.includes(you) ? (view.ready.length === 2 ? "" : t("quad.waitingFoe", { name: name(foe) })) : view.ready.length ? t("quad.foeReady", { name: name(foe) }) : "")
    : view.step === "reorder" ? (view.reorderer === you ? "" : t("quad.reordering", { name: name(view.reorderer!) }))
    : mine ? (pending ? t("quad.confirmOrPick") : view.penalty ? rich("quad.penaltyMove", { name: name(view.penalty), figure: fig! }) : rich("quad.tapOrDrag", { figure: fig! }))
    : view.penalty ? rich("quad.movingYours", { name: name(view.mover!), figure: moverFig! }) : rich("quad.moving", { name: name(view.mover!), figure: moverFig! });

  // While a move waits for Confirm, the piece is drawn faded where it stands and whole on its new square.
  const moving = pending && selected ? view.pieces.find((p) => p.id === selected) ?? null : null;
  const squares = [];
  for (let r = 0; r < view.rows; r++) {
    for (let c = 0; c < view.columns; c++) {
      const s = show({ row: r, column: c });
      const p = at(r, c);
      const isLit = lit.find((m) => m.row === r && m.column === c);
      const isPending = pending?.row === r && pending?.column === c;
      const throne = Object.values(view.thrones).some((t) => t.row === r && t.column === c);
      const from = last?.from && last.from.row === r && last.from.column === c;
      const took = last?.takes && last.to?.row === r && last.to?.column === c;
      const canMove = mine && p && p.owner === mover && movesOf(p.id).length > 0;
      squares.push(
        <div key={`${r},${c}`} data-sq={`${r},${c}`} style={{ gridRow: s.row + 1, gridColumn: s.column + 1 }}
          className={`quad-sq${throne ? " throne" : ""}${isLit ? (isLit.takes ? " cap" : " lit") : ""}${isPending ? " dest" : ""}${from ? " from" : ""}${took ? " took" : ""}`}
          onClick={() => choose(r, c)}>
          {isPending && moving ? (
            <PieceMark kind={moving.kind} mine={moving.owner === you} className="sel" data-pid={moving.id} />
          ) : p && (
            <PieceMark kind={p.kind} mine={p.owner === you} data-pid={moving?.id === p.id ? undefined : p.id} aria-label={pieceLabel(p)}
              className={`${selected === p.id ? "sel" : ""}${moving?.id === p.id ? " ghosted" : ""}${canMove ? " movable" : ""}${canMove && !selected ? " pulse" : ""}`}
              onPointerDown={down(p)} onPointerMove={(e) => ghost && setGhost({ x: e.clientX, y: e.clientY })} onPointerUp={up} onPointerCancel={() => setGhost(null)} onClick={() => tap(p)} />
          )}
        </div>,
      );
    }
  }
  const tookLine = (g: string) => (view.taken[g]!.length ? t("quad.took", { pieces: view.taken[g]!.map((k) => TAKEN[k]).join(" ") }) : "");
  // Round 1 opens with the coin toss; later rounds alternate who goes first.
  const opening = view.step === "routine"
    ? t(view.round === 1 && !view.won ? "quad.coinSays" : me === null ? "quad.turnsWatch" : "quad.turnsYou", { line: view.first === me ? t("quad.youFirst") : t("quad.theyFirst", { name: name(view.first) }) })
    : null;
  // The coin toss, the banners and the move prompt are one status line.
  const line = [opening, view.step === "routine" ? roundEnd : null, banner, demo ? null : status].filter((x): x is NonNullable<typeof x> => x !== null && x !== "");
  const pips = (id: string) => (
    <span className="weave-pips" aria-label={t("weave.roundsAria", { n: view.points[id] ?? 0, total: view.roundsToWin })}>
      {Array.from({ length: view.roundsToWin }, (_, j) => <span key={j} className={`weave-pip${(view.points[id] ?? 0) > j ? " on" : ""}`} />)}
    </span>
  );
  const label = (id: string, text: string) => {
    const g = guests.find((x) => x.id === id)!;
    return (
      <div className={`rowlbl quad-lbl${view.mover === id || view.reorderer === id ? " turn" : ""}`}>
        <MaskIcon mask={g.mask} size={20} /> <span>{text}{view.first === id ? t("quad.first") : ""}{tookLine(id)}</span> {pips(id)}
        {id === foe && <span className="quad-cycle">{t("quad.cycle", { n: Math.min(view.cycle, view.cycleCap), cap: view.cycleCap })}</span>}
      </div>
    );
  };

  return (
    <section className="fit quad-fit">
      {label(foe, `${t("quad.routineOf", { name: name(foe) })}${view.reorderer === foe ? t("quad.reorderingTag") : ""}`)}
      <FigureRow slots={view.routines[foe]!} figures={view.figures} />
      <div className="quad-boardwrap">
        <div ref={boardRef} className="quad-board" dir="ltr" style={{ gridTemplateColumns: `repeat(${view.columns}, 1fr)`, gridTemplateRows: `repeat(${view.rows}, 1fr)`, aspectRatio: `${view.columns} / ${view.rows}` }} aria-label={t("quad.stageAria")}>{squares}</div>
      </div>
      <p className="quad-status" role="status">{line.map((x, i) => <span key={i}>{i > 0 ? " " : ""}{x}</span>)}</p>
      {mine && !demo && (
        <DockSlot>
          <div className="dock-row">
            <button className="primary" disabled={!selected || !pending} onClick={() => act({ type: "move", piece: selected!, row: pending!.row, column: pending!.column })}>{t("quad.confirm")}</button>
            {(selected || pending) && <button className="secondary" onClick={() => { setSelected(null); setPending(null); }}>{t("quad.undo")}</button>}
          </div>
        </DockSlot>
      )}
      {editing ? (
        <RoutineEditor view={view} you={you} act={act} title={t(view.step === "routine" ? "quad.setRoutine" : "quad.reorderRoutine")} opening={view.step === "routine" && view.first !== you} />
      ) : (
        <FigureRow slots={view.routines[you]!} figures={view.figures} />
      )}
      {label(you, editing
        ? `${demo ? t(view.step === "routine" ? "quad.setLabelWatch" : "quad.reorderLabelWatch", { name: name(you) }) : t("quad.dragHint", { title: t(view.step === "routine" ? "quad.setRoutine" : "quad.reorderRoutine") })}${view.step === "routine" && view.first !== you ? t("quad.slot5") : ""}`
        : `${demo ? t("quad.routineOf", { name: name(you) }) : t("quad.yourRoutine")}${view.routines[you]!.some((x) => x.status === "out") ? t("quad.slot5") : ""}`)}
      {ghost && piece && <div className="quad-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true"><PieceMark kind={piece.kind} mine={piece.owner === you} /></div>}
    </section>
  );
}
