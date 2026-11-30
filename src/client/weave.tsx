import { useEffect, useRef, useState } from "react";
import { THREADS_PER_COLOUR, WEAVE_COLOURS, type ClientAction, type PublicGuest, type Thread, type WeaveView } from "../shared/types";
import { MaskIcon } from "./mask";

type Act = (action: ClientAction) => void;

/** Thread colours, each with a letter on it so the match never relies on hue alone. */
const HUES: Record<string, string> = { A: "#c8392e", B: "#e5832a", C: "#ecc935", D: "#a3c83c", E: "#2d8a4e", F: "#2bb7a3", G: "#43a0e6", H: "#2a4bb0", I: "#8a4fc2", J: "#d9408c", K: "#f2a6c8", L: "#8a2433", M: "#7a5230", N: "#cdbb8c" };
const LIGHT = new Set(["C", "D", "K", "N", "F"]);
const ANCHOR = "#4a4a58";
const ink = (k: string) => (LIGHT.has(k) ? "#12121a" : "#fff");
const clockText = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** The Weave's match screen: the board, the tray of 14 colours below it, and a header with the round points, phase and clock. */
export function WeaveScreen({ view, guests, you, now, act }: { view: WeaveView; guests: PublicGuest[]; you: string; now: number; act: Act }) {
  const mine = view.mover === you;
  const [pending, setPending] = useState<Thread[]>([]);
  const [drag, setDrag] = useState<{ colour: string; x: number; y: number } | null>(null);
  const board = useRef<SVGSVGElement>(null);
  const rows = view.board.rows;
  const cols = rows[0]!.length;

  // A new turn or a new round starts with nothing pending.
  useEffect(() => setPending([]), [view.round, view.threads.length, view.mover]);

  const left = (k: string) => THREADS_PER_COLOUR - view.threads.filter((t) => t.colour === k).length - pending.filter((t) => t.colour === k).length;
  const lone = (k: string) => view.threads.filter((t) => t.colour === k).length === 1;
  const taken = (cell: number) => view.threads.some((t) => t.cell === cell) || pending.some((t) => t.cell === cell);
  const canAdd = (k: string) => mine && pending.length < view.place && left(k) > 0 && !pending.some((t) => t.colour === k);
  const cellAt = (x: number, y: number): number | null => {
    const el = board.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const c = Math.floor((((x - r.left) / r.width) * (cols * 10 + 2) - 1) / 10);
    const rr = Math.floor((((y - r.top) / r.height) * (rows.length * 10 + 2) - 1) / 10);
    if (c < 0 || rr < 0 || c >= cols || rr >= rows.length) return null;
    return rows[rr]![c] === "." ? rr * cols + c : null;
  };

  const startDrag = (e: React.PointerEvent, colour: string) => {
    if (!canAdd(colour)) return;
    e.preventDefault();
    setDrag({ colour, x: e.clientX, y: e.clientY });
    const move = (m: PointerEvent) => setDrag({ colour, x: m.clientX, y: m.clientY });
    const up = (u: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setDrag(null);
      const cell = cellAt(u.clientX, u.clientY);
      if (cell !== null) setPending((p) => (p.some((t) => t.cell === cell) || view.threads.some((t) => t.cell === cell) ? p : [...p, { cell, colour }]));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const tap = (e: React.PointerEvent) => {
    const cell = cellAt(e.clientX, e.clientY);
    if (cell !== null && pending.some((t) => t.cell === cell)) setPending((p) => p.filter((t) => t.cell !== cell));
  };

  const guest = (id: string) => guests.find((g) => g.id === id);
  const phase = view.step === "choose" ? `Round ${view.round} · who goes first` : view.step === "turns" ? `Round ${view.round} · ${view.board.name}` : "The match is over";
  const ms = view.deadline === null ? null : view.deadline - now;
  const centre = (cell: number) => [(cell % cols) * 10 + 5, Math.floor(cell / cols) * 10 + 5] as const;
  const disc = (cell: number, k: string, anchor = false, faded = false) => {
    const [x, y] = centre(cell);
    return (
      <g key={`${cell}-${k}`} opacity={faded ? 0.8 : 1}>
        <circle cx={x} cy={y} r={3.7} fill={anchor ? ANCHOR : HUES[k]} stroke={anchor ? "#efe6d2" : "#12121a"} strokeWidth={anchor ? 0.8 : 0.5} />
        <text x={x} y={y + 0.2} fontSize={4.3} textAnchor="middle" dominantBaseline="central" fill={anchor ? "#fff" : ink(k)} style={{ fontFamily: '"Bodoni Moda", serif', fontWeight: 700, pointerEvents: "none" }}>{k}</text>
        {faded && <circle cx={x} cy={y} r={4.5} fill="none" stroke="#fff" strokeWidth={0.6} strokeDasharray="1.4 .9" />}
      </g>
    );
  };

  return (
    <section aria-label="The Weave">
      <div className="weave-head">
        {guests.map((g, i) => (
          <div key={g.id} className={`weave-who${i === 1 ? " right" : ""}${view.mover === g.id ? " turn" : ""}`}>
            <MaskIcon mask={g.mask} />
            <div>
              <div>{g.id === you ? "You" : g.name}</div>
              <div className="weave-pips" aria-label={`${view.points[g.id] ?? 0} of ${view.roundsToWin} rounds`}>
                {Array.from({ length: view.roundsToWin }, (_, j) => <span key={j} className={`weave-pip${(view.points[g.id] ?? 0) > j ? " on" : ""}`} />)}
              </div>
            </div>
          </div>
        ))}
        <div className="weave-mid">
          <div className="weave-phase">{phase}</div>
          {ms !== null && <div className={`weave-clock${ms < 30_000 ? " low" : ""}`} role="timer">{clockText(ms)}</div>}
        </div>
      </div>

      {view.step === "choose" && (
        view.chooser === you ? (
          <div className="weave-choose">
            <p role="status">You choose who goes first. If the clock runs out, you go first.</p>
            <button onClick={() => act({ type: "chooseFirst", first: "me" })}>I go first</button>
            <button onClick={() => act({ type: "chooseFirst", first: "you" })}>You go first</button>
          </div>
        ) : (
          <p role="status" className="weave-status">{guest(view.chooser ?? "")?.name ?? "They"} is choosing…</p>
        )
      )}
      {view.step === "turns" && (
        <p role="status" className="weave-status">
          {mine ? `Your turn: place ${view.place === 1 ? "one Thread" : "two Threads of different colours"} (${pending.length} of ${view.place})` : `${guest(view.mover ?? "")?.name ?? "They"} is placing…`}
        </p>
      )}

      <svg ref={board} className="weave-board" viewBox={`-1 -1 ${cols * 10 + 2} ${rows.length * 10 + 2}`} onPointerDown={tap} role="img" aria-label={`${view.board.name}, ${rows.length} by ${cols}`}>
        {rows.flatMap((row, r) => [...row].map((ch, c) => (ch === "#" ? null : <rect key={`${r}-${c}`} x={c * 10 + 0.25} y={r * 10 + 0.25} width={9.5} height={9.5} rx={0.6} fill="#ddd5c3" stroke="#12121a" strokeWidth={0.25} />)))}
        {rows.flatMap((row, r) => [...row].map((ch, c) => (ch === "." || ch === "#" ? null : disc(r * cols + c, ch, true))))}
        {view.threads.map((t) => disc(t.cell, t.colour))}
        {pending.map((t) => disc(t.cell, t.colour, false, true))}
      </svg>

      <div className="weave-tray" style={{ opacity: mine ? 1 : 0.55 }}>
        {WEAVE_COLOURS.map((k) => (
          <button key={k} className={`weave-chip${left(k) <= 0 ? " out" : ""}${lone(k) ? " lone" : ""}`} style={{ background: HUES[k], color: ink(k) }} disabled={!canAdd(k)} onPointerDown={(e) => startDrag(e, k)} aria-label={`${k}, ${Math.max(0, left(k))} left${lone(k) ? ", one is alone on the board" : ""}`}>
            {k}
            <sub>{Math.max(0, left(k))}</sub>
            {lone(k) && <span className="weave-lone" aria-hidden="true">●</span>}
          </button>
        ))}
      </div>
      {mine && <p className="hint">Drag a Thread onto the board. Tap a Thread you placed to take it back.</p>}
      {mine && (
        <div className="weave-actions">
          <button disabled={pending.length !== view.place} onClick={() => act({ type: "placeThreads", threads: pending })}>Place</button>
          <button disabled={pending.length === 0} onClick={() => setPending([])}>Clear</button>
        </div>
      )}
      {drag && <div className="weave-ghost" style={{ left: drag.x, top: drag.y, background: HUES[drag.colour], color: ink(drag.colour) }}>{drag.colour}</div>}
    </section>
  );
}
