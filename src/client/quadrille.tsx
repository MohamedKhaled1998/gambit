import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type ClientAction, type LegalMove, type Piece, type PieceKind, type PublicGuest, type QuadrilleFigure, type QuadrilleView, type RoutineSlot, type Square } from "../shared/types";
import { MaskIcon } from "./mask";

type Act = (action: ClientAction) => void;

const clockText = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A Figure's pattern on a 5×5 grid around its piece, so a card never relies on its name alone. */
function Pattern({ figure }: { figure: QuadrilleFigure }) {
  const lit = new Set(figure.offsets.map(([r, c]) => `${r},${c}`));
  const cells = [];
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) cells.push(<i key={`${r},${c}`} className={r === 0 && c === 0 ? "c" : lit.has(`${r},${c}`) ? "on" : ""} />);
  return <div className="g" aria-hidden="true">{cells}</div>;
}

/** The five Figures' patterns as small grids, for the Rules card. */
export function FigurePatterns({ figures }: { figures: QuadrilleFigure[] }) {
  return <div className="quad-figrow" aria-label="The five Figures">{figures.map((f) => <FigureCard key={f.id} figure={f} />)}</div>;
}

function FigureCard({ figure, status, drag, ...rest }: { figure: QuadrilleFigure | null; status?: RoutineSlot["status"] | undefined; drag?: boolean | undefined } & React.HTMLAttributes<HTMLDivElement>) {
  const label = figure ? `${figure.name}${status ? `, ${status === "next" ? "next" : status === "used" ? "used" : ""}` : ""}` : status === "out" ? "sits out" : "face down";
  return (
    <div {...rest} className={`quad-fig${figure ? "" : " down"}${status === "used" ? " used" : ""}${status === "next" ? " next" : ""}${status === "out" ? " out" : ""}${drag ? " drag" : ""}`} aria-label={label}>
      {figure ? <><Pattern figure={figure} /><div className="nm">{figure.emblem} {figure.name}</div></> : <div className="nm">{status === "out" ? "sits out" : "◆"}</div>}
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
    <section className="panel" aria-label={title}>
      <div className="rowlbl">{title} · drag a Figure to a new slot</div>
      <div className="quad-figrow">
        {order.map((id, i) => (
          <div key={id} className="slot" data-slot={i} onPointerDown={start(i)} onPointerMove={(e) => held && setHeld({ ...held, x: e.clientX, y: e.clientY })} onPointerUp={drop} onPointerCancel={() => setHeld(null)}>
            <FigureCard figure={view.figures.find((f) => f.id === id)!} drag={held?.from === i} status={opening && i === 4 ? "out" : undefined} />
            <div className="slotnum">{i + 1}</div>
          </div>
        ))}
      </div>
      {opening && <p className="rowlbl">You go second: only slots 1–4 are danced before you re-order. Slot 5 sits out.</p>}
      <div className="quad-actions"><button className="primary" disabled={ready} onClick={() => act({ type: "ready" })}>{ready ? "Ready ✓" : "Ready"}</button></div>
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
export function QuadrilleScreen({ view, guests, you, now, act, lit: preview = null, demo = false }: { view: QuadrilleView; guests: PublicGuest[]; you: string; now: number; act: Act; /** A piece shown selected, for the Prelude. */ lit?: string | null; /** The Prelude's worked example: names instead of "You", and no Confirm. */ demo?: boolean }) {
  const foe = guests.find((g) => g.id !== you)!.id;
  const name = (id: string) => guests.find((g) => g.id === id)?.name ?? "";
  const [selected, setSelected] = useState<string | null>(preview);
  const [pending, setPending] = useState<Square | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const skipSlide = usePieceSlides(boardRef);
  const mine = view.step === "moves" && view.mover === you;
  // A new turn clears the last pick: a change of mover or step, a take, or any move landing (a penalty move leaves the same mover).
  const landed = view.last ? `${view.last.piece}:${view.last.to?.row},${view.last.to?.column}:${view.last.guest}` : "";
  useEffect(() => { setSelected(preview); setPending(null); }, [view.mover, view.step, view.pieces.length, landed, view.cycle, view.round]);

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
  const figureName = (id: string) => view.figures.find((f) => f.id === id)?.name;
  const who = (g: string) => (g === you ? "You" : name(g));
  const why: Record<string, string> = {
    "took-crown": "the Crown was taken",
    "reached-throne": "the Crown reached the Throne",
    "more-pieces": "more pieces left at the cap",
    "nearer-throne": "pieces level at the cap, and the Crown is nearer the Throne",
  };
  const roundEnd = view.won ? (view.won.winner === null ? "The round ended level at the cap: it is played again and doesn't count." : `${who(view.won.winner)} won the round: ${why[view.won.why]}.`) : null;
  const banner =
    view.penalty ? `${who(view.penalty)} ran out of time: ${view.mover === you ? "you move" : `${name(view.mover!)} moves`} one of ${view.penalty === you ? "your" : `${name(view.penalty)}'s`} pieces with ${view.penalty === you ? "your" : "their"} ${figureName(view.routines[view.penalty]!.find((x) => x.status === "next")?.figure ?? "") ?? "Figure"}.`
    : last?.timeout ? `${who(last.guest)} ran out of time${last.timeout === "random" ? " twice, so a random legal move was played" : ", so the other guest made the move"}.`
    : last?.skipped ? `${last.guest === you ? "You have" : `${name(last.guest)} has`} no legal square for ${figureName(last.figure)}: the turn is skipped and the Figure spent.` : null;
  const ms = view.deadline === null ? null : view.deadline - now;
  const mover = view.penalty ?? you;
  const fig = mine ? figureName(view.routines[mover]!.find((x) => x.status === "next")?.figure ?? "") : null;
  // A penalty move is made with the late guest's Figure, not the mover's.
  const moverFig = view.mover ? figureName(view.routines[view.penalty ?? view.mover]!.find((x) => x.status === "next")?.figure ?? "") : null;
  const editing = view.step === "routine" || (view.step === "reorder" && view.reorderer === you);
  const status: React.ReactNode =
    view.step === "done" ? (roundEnd ?? "")
    : view.step === "routine" ? (view.ready.includes(you) ? (view.ready.length === 2 ? "" : `Waiting for ${name(foe)}… (1 of 2 ready)`) : view.ready.length ? `${name(foe)} is ready (1 of 2).` : "")
    : view.step === "reorder" ? (view.reorderer === you ? "" : `${name(view.reorderer!)} is re-ordering…`)
    : mine ? (pending ? "Confirm, or pick again." : view.penalty ? <><b>{name(view.penalty)}'s</b> Figure is <b>{fig}</b>. Move one of their pieces.</> : <>Tap or drag a piece to use <b>{fig}</b>.</>)
    : view.penalty ? <>{name(view.mover!)} is moving one of your pieces with your <b>{moverFig}</b>…</> : <>{name(view.mover!)} is moving with <b>{moverFig}</b>…</>;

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
            <PieceMark kind={p.kind} mine={p.owner === you} data-pid={moving?.id === p.id ? undefined : p.id} aria-label={`${p.owner === you ? "your" : "their"} ${p.kind}`}
              className={`${selected === p.id ? "sel" : ""}${moving?.id === p.id ? " ghosted" : ""}${canMove ? " movable" : ""}${canMove && !selected ? " pulse" : ""}`}
              onPointerDown={down(p)} onPointerMove={(e) => ghost && setGhost({ x: e.clientX, y: e.clientY })} onPointerUp={up} onPointerCancel={() => setGhost(null)} onClick={() => tap(p)} />
          )}
        </div>,
      );
    }
  }
  const tookLine = (g: string, label: string) => (view.taken[g]!.length ? `${label}: ${view.taken[g]!.map((k) => TAKEN[k]).join(" ")}` : "");
  // Round 1 opens with the coin toss; later rounds alternate who goes first.
  const opening = view.step === "routine" ? (
    <>
      {view.round === 1 && !view.won && <div className="coin" aria-hidden="true">toss</div>}
      <p className="banner" role="status">
        {view.round === 1 && !view.won ? "The coin says: " : "You take turns going first: "}<b>{view.first === you ? "you go first" : `${name(view.first)} goes first`}</b>.
      </p>
    </>
  ) : null;

  return (
    <>
      <QuadHeader view={view} you={you} foe={foe} guests={guests} ms={ms} demo={demo} />
      {view.step === "routine" && roundEnd && <p className="banner" role="status">{[banner, roundEnd].filter(Boolean).join(" ")}</p>}
      {opening}
      <div className="rowlbl">{name(foe)}'s Routine{view.reorderer === foe ? " · re-ordering…" : ""}</div>
      <FigureRow slots={view.routines[foe]!} figures={view.figures} />
      <p className="caps">{tookLine(foe, `${name(foe)} took`)}</p>
      <div ref={boardRef} className="quad-board" style={{ gridTemplateColumns: `repeat(${view.columns}, 1fr)` }} aria-label="the board">{squares}</div>
      <p className="caps">{tookLine(you, "You took")}</p>
      {banner && view.step !== "routine" && <p className="banner" role="status">{banner}</p>}
      {/* The status and Confirm sit right under the board, where the finger already is, so a move never needs a scroll. */}
      {!demo && <p className="quad-status" role="status">{status}</p>}
      {mine && !demo && (
        <div className="quad-actions">
          <button className="primary" disabled={!selected || !pending} onClick={() => act({ type: "move", piece: selected!, row: pending!.row, column: pending!.column })}>Confirm move</button>
          {(selected || pending) && <button onClick={() => { setSelected(null); setPending(null); }}>Undo</button>}
        </div>
      )}
      {editing ? (
        <RoutineEditor view={view} you={you} act={act} title={view.step === "routine" ? "Set your Routine" : "Re-order your Routine"} opening={view.step === "routine" && view.first !== you} />
      ) : (
        <>
          <FigureRow slots={view.routines[you]!} figures={view.figures} />
          <div className="rowlbl">{demo ? `${name(you)}'s` : "Your"} Routine{view.routines[you]!.some((x) => x.status === "out") ? " · slot 5 sits out this cycle" : ""}</div>
        </>
      )}
      {ghost && piece && <div className="quad-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true"><PieceMark kind={piece.kind} mine={piece.owner === you} /></div>}
    </>
  );
}

/** The header: both masks with their round pips, the round and phase, the clock, and the cycle. */
function QuadHeader({ view, you, foe, guests, ms, demo }: { view: QuadrilleView; you: string; foe: string; guests: PublicGuest[]; ms: number | null; demo: boolean }) {
  const phase = { routine: "Set your Routines", reorder: "Re-ordering", moves: view.penalty ? "Out of time" : "Move", done: "Round over" }[view.step];
  const turn = (g: string) => view.mover === g || view.reorderer === g;
  return (
    <div className="weave-head quad-head">
      {[you, foe].map((id, i) => {
        const g = guests.find((x) => x.id === id)!;
        return (
          <div key={id} className={`weave-who${i === 1 ? " right" : ""}${turn(id) ? " turn" : ""}`}>
            <MaskIcon mask={g.mask} size={34} />
            <div>
              <div>{i === 0 && !demo ? "You" : g.name}{view.first === id ? <span className="first"> · first</span> : null}</div>
              <div className="weave-pips" aria-label={`${view.points[id] ?? 0} of ${view.roundsToWin} rounds`}>
                {Array.from({ length: view.roundsToWin }, (_, j) => <span key={j} className={`weave-pip${(view.points[id] ?? 0) > j ? " on" : ""}`} />)}
              </div>
            </div>
          </div>
        );
      })}
      <div className="weave-mid">
        <div className="weave-phase">Round {view.round} · {phase}</div>
        {ms !== null && <div className={`weave-clock${ms < 30_000 ? " low" : ""}`} role="timer">{clockText(ms)}</div>}
        <div className="weave-phase dim">Cycle {Math.min(view.cycle, view.cycleCap)} of {view.cycleCap}</div>
      </div>
    </div>
  );
}
