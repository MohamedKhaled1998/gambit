import { useEffect, useRef, useState } from "react";
import { THREADS_PER_COLOUR, WEAVE_COLOURS, type ClientAction, type PublicGuest, type Thread, type WeavePaths, type WeaveView } from "../shared/types";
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

const ROUND_END: Record<NonNullable<WeaveView["lastRound"]>["why"], string> = {
  proved: "the Knot was unravelled",
  "gave-up": "the Knot's answer was given up",
  "unravel-timeout": "the Unravelling ran out of time",
  "turn-timeout": "a turn ran out of time",
};

/** The Weave's match screen: the board, the tray of 14 colours below it, and a header with the round points, phase and clock. */
export function WeaveScreen({ view, guests, you, now, act }: { view: WeaveView; guests: PublicGuest[]; you: string; now: number; act: Act }) {
  const mine = view.mover === you;
  const proving = view.step === "unravel" && view.unravel?.prover === you;
  const [giveUpAsk, setGiveUpAsk] = useState(false);
  // The path being drawn right now (squares in order), before it is released into the drawing.
  const [live, setLive] = useState<{ colour: string; cells: number[] } | null>(null);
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
  const squareAt = (x: number, y: number): number | null => {
    const el = board.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const c = Math.floor((((x - r.left) / r.width) * (cols * 10 + 2) - 1) / 10);
    const rr = Math.floor((((y - r.top) / r.height) * (rows.length * 10 + 2) - 1) / 10);
    if (c < 0 || rr < 0 || c >= cols || rr >= rows.length || rows[rr]![c] === "#") return null;
    return rr * cols + c;
  };
  const pieceColour = (cell: number): string | null => view.threads.find((t) => t.cell === cell)?.colour ?? (rows[Math.floor(cell / cols)]![cell % cols] !== "." ? rows[Math.floor(cell / cols)]![cell % cols]! : null);
  const drawn: WeavePaths = view.unravel?.paths ?? {};
  const send = (paths: WeavePaths) => act({ type: "setPaths", paths });

  /** Unravelling: drag from a piece to draw its path; tap a path to erase it. */
  const startPath = (e: React.PointerEvent) => {
    const from = squareAt(e.clientX, e.clientY);
    if (from === null) return;
    const hit = Object.entries(drawn).find(([, path]) => path.includes(from));
    const colour = pieceColour(from);
    if (colour === null) {
      if (hit) send(Object.fromEntries(Object.entries(drawn).filter(([k]) => k !== hit[0])));
      return;
    }
    e.preventDefault();
    const partners = [...view.threads.filter((t) => t.colour === colour).map((t) => t.cell), ...[...rows.join("")].flatMap((ch, i) => (ch === colour ? [i] : []))];
    const lone = partners.length === 1;
    let cells = [from];
    setLive({ colour, cells });
    const move = (m: PointerEvent) => {
      const c = squareAt(m.clientX, m.clientY);
      const last = cells[cells.length - 1]!;
      if (c === null || c === last) return;
      if (cells.length > 1 && c === cells[cells.length - 2]) cells = cells.slice(0, -1);
      else {
        const near = Math.abs(c - last) === cols || (Math.abs(c - last) === 1 && Math.floor(c / cols) === Math.floor(last / cols));
        const partner = !lone && partners.includes(c) && c !== from;
        const blocked = pieceColour(c) !== null && !partner;
        if (!near || cells.includes(c) || blocked || Object.entries(drawn).some(([k, p]) => k !== colour && p.includes(c))) return;
        cells = [...cells, c];
      }
      setLive({ colour, cells });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setLive(null);
      const end = cells[cells.length - 1]!;
      const joined = lone ? cells.length >= 6 : partners.includes(end) && end !== from;
      if (joined) send({ ...drawn, [colour]: cells });
      else if (hit && cells.length === 1) send(Object.fromEntries(Object.entries(drawn).filter(([k]) => k !== colour)));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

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
  const phase = view.step === "choose" ? `Round ${view.round} · who goes first` : view.step === "unravel" ? `Round ${view.round} · the Unravelling` : view.step === "turns" ? `Round ${view.round} · ${view.board.name}` : "The match is over";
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

      {view.lastRound && view.step !== "unravel" && view.step !== "turns" && (
        <p role="status" className="weave-status">
          {`${view.lastRound.winner === you ? "You win" : `${guest(view.lastRound.winner)?.name ?? "They"} wins`} the round: ${ROUND_END[view.lastRound.why]}.`}
        </p>
      )}
      {view.step === "unravel" && view.unravel && (
        <div className="weave-unravel">
          <p role="status" className="weave-status">
            {proving ? "Draw a path for every pair. Drag from a Thread; a lone Thread's partner goes where you stop (at least 5 squares). Tap a path to erase it." : `${guest(view.unravel.prover)?.name ?? "They"} is unravelling your Knot…`}
          </p>
          <ul className="weave-checklist" aria-label="Pairs joined">
            {view.unravel.checklist.map((c) => (
              <li key={c.colour} className={c.ok ? "ok" : ""}>
                <span style={{ background: HUES[c.colour] ?? ANCHOR, color: ink(c.colour) }} className="weave-chip-mini">{c.colour}</span> {c.ok ? "✓ joined" : `✕ ${c.reason}`}
              </li>
            ))}
          </ul>
          {proving && (giveUpAsk ? (
            <div className="weave-actions">
              <span>Give up and lose the round?</span>
              <button onClick={() => { setGiveUpAsk(false); act({ type: "giveUp" }); }}>Yes, give up</button>
              <button onClick={() => setGiveUpAsk(false)}>Keep going</button>
            </div>
          ) : (
            <div className="weave-actions"><button onClick={() => setGiveUpAsk(true)}>Give up</button></div>
          ))}
        </div>
      )}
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

      <svg ref={board} className="weave-board" viewBox={`-1 -1 ${cols * 10 + 2} ${rows.length * 10 + 2}`} onPointerDown={proving ? startPath : tap} style={{ touchAction: proving ? "none" : undefined }} role="img" aria-label={`${view.board.name}, ${rows.length} by ${cols}`}>
        {rows.flatMap((row, r) => [...row].map((ch, c) => (ch === "#" ? null : <rect key={`${r}-${c}`} x={c * 10 + 0.25} y={r * 10 + 0.25} width={9.5} height={9.5} rx={0.6} fill="#ddd5c3" stroke="#12121a" strokeWidth={0.25} />)))}
        {rows.flatMap((row, r) => [...row].map((ch, c) => (ch === "." || ch === "#" ? null : disc(r * cols + c, ch, true))))}
        {view.threads.map((t) => disc(t.cell, t.colour))}
        {pending.map((t) => disc(t.cell, t.colour, false, true))}
        {[...Object.entries(drawn).filter(([k]) => k !== live?.colour), ...(live ? [[live.colour, live.cells] as const] : [])].map(([k, cells]) => (
          <polyline key={`path-${k}`} points={cells.map((c) => centre(c).join(",")).join(" ")} fill="none" stroke={HUES[k] ?? "#fff"} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} style={{ pointerEvents: "none" }} />
        ))}
        {Object.entries(drawn).map(([k, cells]) => (view.threads.filter((t) => t.colour === k).length === 1 && cells.length > 0 ? disc(cells[cells.length - 1]!, k, false, true) : null))}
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
          <button disabled={view.place === 1} title="Claim the board can't be untangled" onClick={() => act({ type: "callKnot" })}>Call a Knot</button>
          <button disabled={pending.length !== view.place} onClick={() => act({ type: "placeThreads", threads: pending })}>Place</button>
          <button disabled={pending.length === 0} onClick={() => setPending([])}>Clear</button>
        </div>
      )}
      {drag && <div className="weave-ghost" style={{ left: drag.x, top: drag.y, background: HUES[drag.colour], color: ink(drag.colour) }}>{drag.colour}</div>}
    </section>
  );
}
