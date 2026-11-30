import { useEffect, useState } from "react";
import { type ClientAction, type LegalMove, type Piece, type PublicGuest, type QuadrilleFigure, type QuadrilleView, type RoutineSlot, type Square } from "../shared/types";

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

function FigureCard({ figure, status, drag, ...rest }: { figure: QuadrilleFigure | null; status?: RoutineSlot["status"]; drag?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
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
function RoutineEditor({ view, you, act, title }: { view: QuadrilleView; you: string; act: Act; title: string }) {
  const [order, setOrder] = useState<string[]>(view.draft ?? []);
  const [held, setHeld] = useState<number | null>(null);
  useEffect(() => setOrder(view.draft ?? []), [view.step, view.reorderer, view.round]);
  const ready = view.ready.includes(you);
  const start = (i: number) => (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setHeld(i);
  };
  const drop = (i: number) => (e: React.PointerEvent) => {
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
  const clock = view.deadline;
  return (
    <section aria-label={title}>
      <p className="kicker">{title}</p>
      <p>Drag the Figure cards into the order you will dance them. The first is face up for your rival.</p>
      <div className="quad-figrow" style={{ touchAction: "none" }}>
        {order.map((id, i) => (
          <div key={id} data-slot={i} onPointerDown={start(i)} onPointerUp={drop(i)} onPointerCancel={() => setHeld(null)}>
            <div className="slotnum">{i + 1}</div>
            <FigureCard figure={view.figures.find((f) => f.id === id)!} drag={held === i} />
          </div>
        ))}
      </div>
      {clock !== null && <p role="timer"><Countdown to={clock} /></p>}
      <button disabled={ready} onClick={() => act({ type: "ready" })}>Ready</button>
    </section>
  );
}

function Countdown({ to }: { to: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  return <>{clockText(to - now)}</>;
}

const GLYPH = { crown: "♔", escort: "◆" } as const;

/** The Quadrille's match screen, as the prototype's variant B: your side at the bottom, tap or drag a piece, then Confirm. */
export function QuadrilleScreen({ view, guests, you, now, act, lit: preview = null }: { view: QuadrilleView; guests: PublicGuest[]; you: string; now: number; act: Act; /** A piece shown selected, for the Prelude. */ lit?: string | null }) {
  const foe = guests.find((g) => g.id !== you)!.id;
  const name = (id: string) => guests.find((g) => g.id === id)?.name ?? "";
  const [selected, setSelected] = useState<string | null>(preview);
  const [pending, setPending] = useState<Square | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const mine = view.step === "moves" && view.mover === you;
  useEffect(() => { setSelected(preview); setPending(null); }, [view.mover, view.step, view.pieces.length]);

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
  const up = (e: React.PointerEvent) => {
    if (!ghost) return;
    setGhost(null);
    const s = squareUnder(e.clientX, e.clientY);
    if (s) choose(s.row, s.column);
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
  const status =
    view.step === "done" ? (roundEnd ?? "")
    : view.step === "routine" ? "Set your Routine."
    : view.step === "reorder" ? (view.reorderer === you ? "Re-order your Routine." : `${name(view.reorderer!)} is re-ordering…`)
    : mine ? (view.penalty ? "Your penalty move." : "Your move.") : `${name(view.mover!)} to move.`;

  if (view.step === "routine" || (view.step === "reorder" && view.reorderer === you)) {
    return (
      <>
        <QuadHeader view={view} you={you} foe={foe} name={name} ms={ms} />
        <RoutineEditor view={view} you={you} act={act} title={view.step === "routine" ? "Set your Routine" : "Re-order your Routine"} />
        {view.step === "routine" && roundEnd && <p className="banner" role="status">{[banner, roundEnd].filter(Boolean).join(" ")}</p>}
        {view.step === "routine" && <p role="status">{view.ready.length} of 2 ready</p>}
      </>
    );
  }

  const squares = [];
  for (let r = 0; r < view.rows; r++) {
    for (let c = 0; c < view.columns; c++) {
      const s = show({ row: r, column: c });
      const p = at(r, c);
      const isLit = lit.find((m) => m.row === r && m.column === c);
      const isPending = pending?.row === r && pending?.column === c;
      const throne = Object.values(view.thrones).some((t) => t.row === r && t.column === c);
      squares.push(
        <div key={`${r},${c}`} data-sq={`${r},${c}`} style={{ gridRow: s.row + 1, gridColumn: s.column + 1 }}
          className={`quad-sq${throne ? " throne" : ""}${isLit ? (isLit.takes ? " cap" : " lit") : ""}${isPending ? " dest" : ""}`}
          onClick={() => choose(r, c)}>
          {p && (
            <span className={`quad-pc ${p.owner === you ? "mine" : "foe"} ${p.kind}${selected === p.id ? " sel" : ""}${mine && p.owner === (view.penalty ?? you) && movesOf(p.id).length ? " movable" : ""}`}
              onPointerDown={down(p)} onPointerUp={up} onClick={() => pick(p)} aria-label={`${p.owner === you ? "your" : "their"} ${p.kind}`}>{GLYPH[p.kind]}</span>
          )}
        </div>,
      );
    }
  }

  return (
    <>
      <QuadHeader view={view} you={you} foe={foe} name={name} ms={ms} />
      <FigureRow slots={view.routines[foe]!} figures={view.figures} />
      <p className="caps">Taken: {view.taken[you]!.map((k) => GLYPH[k]).join(" ") || "none"}</p>
      <div className="quad-board" style={{ gridTemplateColumns: `repeat(${view.columns}, 1fr)`, touchAction: "none" }} aria-label="the board">{squares}</div>
      <p className="caps">Taken by them: {view.taken[foe]!.map((k) => GLYPH[k]).join(" ") || "none"}</p>
      <FigureRow slots={view.routines[you]!} figures={view.figures} />
      {banner && <p className="banner" role="status">{banner}</p>}
      <p role="status">{status}</p>
      {mine && (
        <p>
          <button disabled={!selected || !pending} onClick={() => { act({ type: "move", piece: selected!, row: pending!.row, column: pending!.column }); }}>Confirm move</button>{" "}
          <button disabled={!selected && !pending} onClick={() => { setSelected(null); setPending(null); }}>Undo</button>
          {piece && !pending && <span> Tap a lit square, or drag the piece there.</span>}
        </p>
      )}
      {ghost && <div className="quad-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true">{piece ? GLYPH[piece.kind] : ""}</div>}
    </>
  );
}

function QuadHeader({ view, you, foe, name, ms }: { view: QuadrilleView; you: string; foe: string; name: (id: string) => string; ms: number | null }) {
  return (
    <header className="quad-hdr">
      <span>{name(you)} {view.points[you]}</span>
      <span>Cycle {Math.min(view.cycle, view.cycleCap)} of {view.cycleCap}</span>
      <span>{view.points[foe]} {name(foe)}</span>
      {ms !== null && <div className={`quad-clock${ms < 30_000 ? " low" : ""}`} role="timer">{clockText(ms)}</div>}
    </header>
  );
}
