import { useEffect, useRef, useState } from "react";
import type { ClientAction, PublicGuest, VigilUnmasking, VigilView } from "../shared/types";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";

type Act = (action: ClientAction) => void;

/** A short tap on this phone only, on your own press and release. Letting go has no sound, so a phone can't give it away. */
const tap = () => { try { navigator.vibrate?.(15); } catch { /* no haptics here */ } };

/** "m:ss.t": a Candle to the tenth of a second. */
export function candleText(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const s = Math.floor(tenths / 10);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${tenths % 10}`;
}

const seconds = (ms: number | null) => (ms === null ? "sat out" : `${(ms / 1000).toFixed(1)} s`);

/** Your Candle's time left now: burning from `burnFrom` while you hold. The clock runs here only to draw; the server times every bid. */
function useCandle(view: VigilView, now: number): number {
  const skew = useRef(0);
  skew.current = now - Date.now();
  const [local, setLocal] = useState(now);
  useEffect(() => {
    if (!view.burning) return;
    const t = setInterval(() => setLocal(Date.now() + skew.current), 100);
    return () => clearInterval(t);
  }, [view.burning]);
  return view.burning ? Math.max(0, view.candleMs - (Math.max(local, now) - view.burnFrom)) : view.candleMs;
}

/** The Vigil as you see it: your Candle burning live, the Lot and the Favours, and (docked) the Candle button. Never the other guest's hold. */
export function VigilScreen({ view, guests, you, now, act, demo = false }: { view: VigilView; guests: PublicGuest[]; you: string; now: number; act: Act; /** The Prelude's example, or an onlooker's: names instead of "You", no button. */ demo?: boolean }) {
  const me = guests.find((g) => g.id === you);
  const them = guests.find((g) => g.id !== you);
  const candle = useCandle(view, now);
  const down = useRef(false);
  const name = (g: PublicGuest | undefined, yours: string) => (demo ? g?.name ?? "" : yours);

  const canPress = view.step === "countdown" && view.candleMs > 0;
  const canRelease = view.step === "countdown" || (view.step === "burning" && view.burning);
  const press = (e: React.PointerEvent) => {
    if (!canPress || down.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    down.current = true;
    tap();
    act({ type: "press" });
  };
  const release = () => {
    if (!down.current) return;
    down.current = false;
    if (!canRelease) return;
    tap();
    act({ type: "release" });
  };
  // A press that outlives its Lot (the Candle burned out, or the result came) is not a press any more.
  useEffect(() => { if (!view.holding && !view.burning) down.current = false; }, [view.holding, view.burning]);

  const last = view.results[view.results.length - 1];
  const winner = view.step === "result" && last ? guests.find((g) => g.id === last.winner) ?? null : null;
  const label =
    view.step === "countdown" ? (view.candleMs <= 0 ? "Your Candle is spent" : view.holding ? "Holding · keep holding to enter" : "Hold the Candle")
    : view.step === "burning" && view.burning ? "Burning · let go to bid"
    : view.satOut ? "You sit this Lot out"
    : view.step === "pause" ? "The Lot is closing…"
    : view.step === "result" ? "Result"
    : "Match over";
  const max = Math.max(1, view.candleMaxMs || view.candleMs || 180_000);
  const bar = Math.max(0, Math.min(1, candle / max));
  const heldMs = view.burning ? Math.max(0, view.candleMs - candle) : 0;
  const resolution = Math.max(1, view.resolutionMs || 500);
  const bidMs = Math.floor(heldMs / resolution) * resolution;
  const countdownLeft = view.step === "countdown" && view.deadline !== null ? Math.max(0, Math.ceil((view.deadline - now) / 1000)) : null;

  return (
    <div className="fit vigil-fit" aria-label={`Lot ${view.lot} of ${view.lots}`}>
      <div className="vigil-head">
        {demo && <div className="vigil-lot serif">Lot {view.lot} of {view.lots}</div>}
        <div className="vigil-favours" aria-label="Favours">
          <span>{me && <MaskIcon mask={me.mask} size={24} />} {name(me, "You")} <b>{view.favours[you] ?? 0}</b></span>
          <span>{them && <MaskIcon mask={them.mask} size={24} />} {name(them, them?.name ?? "")} <b>{them ? view.favours[them.id] ?? 0 : 0}</b></span>
        </div>
      </div>
      <div className={`vigil-candle${view.burning ? " burning" : ""}`} role="timer" aria-label="Your Candle">
        <div className="vigil-flame" aria-hidden="true">{view.burning ? "🕯" : "◦"}</div>
        <div className="vigil-time serif">{candleText(candle)}</div>
        <div className="vigil-bar" aria-hidden="true"><i style={{ width: `${Math.round(bar * 100)}%` }} /></div>
        <p className="vigil-note">
          {view.burning && !demo
            ? <>Bid so far: <b>{(bidMs / 1000).toFixed(1)} s</b></>
            : <>{name(me, "Your")} Candle{countdownLeft !== null ? ` · countdown ${countdownLeft}` : view.satOut ? " · sitting this Lot out" : ""}</>}
        </p>
      </div>
      {view.step === "result" && (
        <p className="vigil-result fade-in" role="status">
          {winner ? <><MaskIcon mask={winner.mask} size={28} /> {demo ? winner.name : winner.id === you ? "You take" : `${winner.name} takes`} the Favour</> : "No Favour"}
        </p>
      )}
      {view.results.length > 0 && (
        <ol className="vigil-results" aria-label="Past Lots">
          {view.results.map((r) => <li key={r.lot} aria-label={`Lot ${r.lot}: ${r.winner ? guests.find((g) => g.id === r.winner)?.name ?? "" : "No Favour"}`}>{r.winner ? (r.winner === you && !demo ? "●" : "○") : "–"}</li>)}
        </ol>
      )}
      {!demo && (
        <DockSlot>
          <button
            className="primary vigil-button"
            disabled={!canPress && !(view.burning && view.step === "burning") && !view.holding}
            aria-pressed={view.holding || view.burning}
            onPointerDown={press}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat && canPress) { down.current = true; tap(); act({ type: "press" }); } }}
            onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") release(); }}
          >{label}</button>
        </DockSlot>
      )}
    </div>
  );
}

/** The unmasking: every Lot's bids, who won it, both Candles left, and what decided the match, highlighted. */
export function VigilUnmasked({ unmasking, guests, you, demo }: { unmasking: VigilUnmasking; guests: PublicGuest[]; you: string; demo: boolean }) {
  const me = guests.find((g) => g.id === you) ?? guests[0]!;
  const them = guests.find((g) => g.id !== me.id)!;
  const nm = (g: PublicGuest) => (demo || g.id !== you ? g.name : "You");
  const { why } = unmasking;
  return (
    <div className="vigil-unmask">
      <p className="vigil-why" role="status">
        {why === "favours" ? "Decided by the Favours" : why === "candle" ? "Favours level: decided by the Candle left" : "Favours and Candles level: a tie, played again"}
      </p>
      <table>
        <thead><tr><th>Lot</th><th>{nm(me)}</th><th>{nm(them)}</th><th>Favour</th></tr></thead>
        <tbody>
          {unmasking.lots.map((l) => (
            <tr key={l.lot}>
              <td>{l.lot}</td>
              <td>{seconds(l.bids[me.id] ?? null)}</td>
              <td>{seconds(l.bids[them.id] ?? null)}</td>
              <td>{l.winner ? nm(guests.find((g) => g.id === l.winner)!) : "None"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`vigil-left${why === "candle" ? " decided" : ""}`}>Candle left: {nm(me)} {candleText(unmasking.candleMs[me.id] ?? 0)} · {nm(them)} {candleText(unmasking.candleMs[them.id] ?? 0)}</p>
    </div>
  );
}
