import { useEffect, useRef, useState } from "react";
import type { ClientAction, PublicGuest, VigilUnmasking, VigilView } from "../shared/types";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";
import { useI18n } from "./i18n";

type Act = (action: ClientAction) => void;

/** A short tap on this phone only, on your own press and release. Letting go has no sound, so a phone can't give it away. */
const tap = () => { try { navigator.vibrate?.(15); } catch { /* no haptics here */ } };

/** "m:ss.t": a Candle to the tenth of a second. */
export function candleText(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const s = Math.floor(tenths / 10);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${tenths % 10}`;
}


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
  return view.burning && view.burnFrom !== null ? Math.max(0, view.candleMs - (Math.max(local, now) - view.burnFrom)) : view.candleMs;
}

/** Sculpted SVG wax taper candle sitting in a gold saucer; wax height scales linearly with remaining Candle. */
function CandleGraphic({ ratio, burning, primed, spent }: { ratio: number; burning: boolean; primed: boolean; spent: boolean }) {
  const maxH = 74;
  const minH = spent ? 4 : 10;
  const waxH = minH + (maxH - minH) * Math.max(0, Math.min(1, ratio));
  const baseY = 122;
  const topY = baseY - waxH;
  const wickTop = topY - 7;
  return (
    <svg className={`vigil-svg${burning ? " is-burning" : primed ? " is-primed" : ""}`} viewBox="0 0 120 140" aria-hidden="true">
      <defs>
        <radialGradient id="vigil-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd77a" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#c9a24a" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#c9a24a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="vigil-wax" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#cfc4ab" />
          <stop offset="45%" stopColor="#f5ecd8" />
          <stop offset="100%" stopColor="#bfb296" />
        </linearGradient>
      </defs>
      {burning && <circle className="vigil-halo" cx="60" cy={wickTop - 10} r="44" fill="url(#vigil-halo)" />}
      {primed && !burning && <circle cx="60" cy={wickTop - 2} r="18" fill="url(#vigil-halo)" opacity="0.65" />}
      {/* Smoke wisp when unlit */}
      {!burning && !primed && !spent && (
        <path className="vigil-wisp" d={`M60 ${wickTop - 2} C56 ${wickTop - 10}, 65 ${wickTop - 16}, 59 ${wickTop - 24}`} fill="none" stroke="#efe6d244" strokeWidth="1.4" strokeLinecap="round" />
      )}
      {/* Wax body */}
      <rect x="46" y={topY} width="28" height={waxH} rx="3" fill="url(#vigil-wax)" stroke="#c9a24a55" strokeWidth="0.8" />
      {/* Wax rim highlight */}
      <ellipse cx="60" cy={topY} rx="14" ry="3.2" fill="#efe6d2" stroke="#c9a24a88" strokeWidth="0.7" />
      {/* Wick */}
      <line x1="60" y1={topY} x2="60" y2={wickTop} stroke="#322820" strokeWidth="2" strokeLinecap="round" />
      {primed && !burning && <circle cx="60" cy={wickTop} r="2.6" fill="#f7b955" />}
      {/* Flame */}
      {burning && (
        <g className="vigil-flame-g" style={{ transformOrigin: `60px ${wickTop}px` }}>
          <path d={`M60 ${wickTop - 24} C68 ${wickTop - 13}, 67 ${wickTop - 2}, 60 ${wickTop} C53 ${wickTop - 2}, 52 ${wickTop - 13}, 60 ${wickTop - 24} Z`} fill="#f7b955" />
          <path d={`M60 ${wickTop - 15} C64 ${wickTop - 9}, 64 ${wickTop - 2}, 60 ${wickTop - 1} C56 ${wickTop - 2}, 56 ${wickTop - 9}, 60 ${wickTop - 15} Z`} fill="#fff4cf" />
        </g>
      )}
      {/* Gold saucer holder */}
      <ellipse cx="60" cy={baseY + 2} rx="28" ry="5" fill="#1d1a24" stroke="#c9a24a" strokeWidth="1.2" />
      <path d={`M32 ${baseY + 2} Q60 ${baseY + 11} 88 ${baseY + 2}`} fill="none" stroke="#c9a24a88" strokeWidth="1.4" />
    </svg>
  );
}

/** The Vigil as you see it: your Candle burning live, the Lot track and Favours, and (docked) the Candle pedestal. Never the other guest's hold. */
export function VigilScreen({ view, guests, you, now, act, demo = false }: { view: VigilView; guests: PublicGuest[]; you: string; now: number; act: Act; /** An onlooker's view: names instead of "You", no button. */ demo?: boolean }) {
  const { t } = useI18n();
  const me = guests.find((g) => g.id === you);
  const them = guests.find((g) => g.id !== you);
  /** Three or more guests: the Candlelit Vigil's table. */
  const table = guests.length > 2;
  const candle = useCandle(view, now);
  const down = useRef(false);
  const name = (g: PublicGuest | undefined, yours: string) => (demo ? g?.name ?? "" : yours);
  const secs = (ms: number) => t("vigil.seconds", { n: (ms / 1000).toFixed(1) });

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
    view.step === "countdown"
      ? (view.candleMs <= 0 ? t("vigil.spent")
        : view.resuming ? t(view.holding ? "vigil.resumeHolding" : "vigil.resumeHold")
        : t(view.holding ? "vigil.holdingEnter" : "vigil.holdCandle"))
    : view.step === "burning" && view.burning ? t("vigil.burningLetGo")
    : view.satOut ? t("vigil.sitOut")
    : view.step === "pause" ? t("vigil.closing")
    : view.step === "result" ? t("vigil.result")
    : t("vigil.over");
  const max = Math.max(1, view.candleMaxMs || view.candleMs || 180_000);
  const bar = Math.max(0, Math.min(1, candle / max));
  const heldMs = view.burning ? (view.burnedMs ?? 0) + Math.max(0, view.candleMs - candle) : 0;
  const resolution = Math.max(1, view.resolutionMs || 500);
  const bidMs = Math.floor(heldMs / resolution) * resolution;
  const countdownLeft = view.step === "countdown" && view.deadline !== null ? Math.max(0, Math.ceil((view.deadline - now) / 1000)) : null;
  const majority = Math.floor(view.lots / 2) + 1;

  return (
    <div className="fit vigil-fit" aria-label={t("vigil.lotAria", { lot: view.lot, lots: view.lots })}>
      <div className="vigil-head">
        {demo && <div className="vigil-lot serif">{t("vigil.lot", { lot: view.lot, lots: view.lots })}</div>}
        {table ? (
          // A Salon's table: every guest's Favours, you first, then the others in seat order. Every Lot is played, so no "first to".
          <>
            <ul className="vigil-favours table" aria-label={t("vigil.favours")}>
              {[...(me ? [me] : []), ...guests.filter((g) => g.id !== me?.id)].map((g) => (
                <li key={g.id} className={`vigil-f-side${g.id === you && !demo ? " mine" : ""}`}>
                  <MaskIcon mask={g.mask} size={22} /> <span className="vigil-f-name">{g.id === you && !demo ? t("common.you") : g.name}</span> <b>{view.favours[g.id] ?? 0}</b>
                </li>
              ))}
            </ul>
            <p className="vigil-goal muted center">{t("vigil.everyLot", { n: view.lots })}</p>
          </>
        ) : (
          <div className="vigil-favours" aria-label={t("vigil.favours")}>
            <span className="vigil-f-side mine">{me && <MaskIcon mask={me.mask} size={24} />} {name(me, t("common.you"))} <b>{view.favours[you] ?? 0}</b></span>
            <span className="vigil-goal muted">{t("vigil.firstTo", { n: majority })}</span>
            <span className="vigil-f-side">{them && <MaskIcon mask={them.mask} size={24} />} {name(them, them?.name ?? "")} <b>{them ? view.favours[them.id] ?? 0 : 0}</b></span>
          </div>
        )}
        <ol className="vigil-track" aria-label={t("vigil.pastLots")}>
          {Array.from({ length: view.lots }, (_, idx) => {
            const lotNum = idx + 1;
            const res = view.results.find((r) => r.lot === lotNum);
            const isCurrent = lotNum === view.lot && view.step !== "done";
            const cls = res
              ? res.winner === null
                ? "void"
                : res.winner === you && !demo
                  ? "mine"
                  : "theirs"
              : isCurrent
                ? "now"
                : "future";
            const desc = res ? (res.winner ? guests.find((g) => g.id === res.winner)?.name ?? "" : t("vigil.noFavour")) : isCurrent ? t("vigil.currentLot") : t("vigil.upcoming");
            return (
              <li key={lotNum} className={`vigil-pip ${cls}`} aria-label={t("vigil.lotDesc", { n: lotNum, desc })} title={t("vigil.lotDesc", { n: lotNum, desc })}>
                <span>{res && res.winner === null ? "×" : lotNum}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className={`vigil-candle${view.burning ? " burning" : view.holding ? " primed" : ""}`} role="timer" aria-label={t("vigil.yourCandle")}>
        <CandleGraphic ratio={bar} burning={view.burning} primed={view.holding} spent={view.candleMs <= 0} />
        <div className="vigil-time serif" dir="ltr">{candleText(candle)}</div>
        <div className="vigil-bar" aria-hidden="true"><i style={{ width: `${Math.round(bar * 100)}%` }} /></div>
        {view.burning && !demo && (
          <div className="vigil-bid-pill" role="status">
            <span>{t("vigil.bidSoFar")}</span>
            <b>{secs(bidMs)}</b>
          </div>
        )}
        {view.step === "countdown" && countdownLeft !== null && (
          <div className={`vigil-countdown-pill${view.holding ? " on" : ""}`} role="status">
            <b className="serif">{countdownLeft}</b>
            <span>
              {view.resuming
                ? t(view.holding ? "vigil.resumingHolding" : "vigil.resumingHold")
                : t(view.holding ? "vigil.holdingEnter" : "vigil.holdToEnter")}
            </span>
          </div>
        )}
        {!view.burning && view.step !== "countdown" && (
          <p className="vigil-note">
            {view.satOut
              ? t("vigil.satOut")
              : view.step === "pause"
                ? t("vigil.awaiting")
                : demo ? t("vigil.candleOf", { name: me?.name ?? "" }) : t("vigil.yourCandleNote")}
          </p>
        )}
      </div>

      {view.step === "result" && (
        <div className="vigil-result fade-in" role="status">
          {winner
            ? <><MaskIcon mask={winner.mask} size={28} /> <span>{winner.id === you && !demo ? t("vigil.youTake") : t("vigil.takes", { name: winner.name })}</span></>
            : <span>{t("vigil.void")}</span>}
        </div>
      )}

      {!demo && (
        <DockSlot>
          <button
            className={`primary vigil-button${view.burning ? " is-burning" : view.holding ? " is-holding" : ""}`}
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

/** The unmasking: every Lot's bids with proportional bars, who won it, every Candle left, and what decided the match, highlighted. */
export function VigilUnmasked({ unmasking, guests, you, demo }: { unmasking: VigilUnmasking; guests: PublicGuest[]; you: string; demo: boolean }) {
  const { t } = useI18n();
  const seconds = (ms: number | null) => (ms === null ? t("vigil.satOutBid") : t("vigil.seconds", { n: (ms / 1000).toFixed(1) }));
  const me = guests.find((g) => g.id === you) ?? guests[0]!;
  // You first, then the other guests in seat order: one column each.
  const cols = [me, ...guests.filter((g) => g.id !== me.id)];
  const table = cols.length > 2;
  const nm = (g: PublicGuest) => (demo || g.id !== you ? g.name : t("common.you"));
  const { why } = unmasking;
  const maxBid = Math.max(1, ...unmasking.lots.flatMap((l) => cols.map((g) => l.bids[g.id] ?? 0)));
  const bidCell = (bid: number | null, won: boolean) => (
    <div className={`vigil-bid-cell${won ? " won" : ""}`}>
      <span>{seconds(bid)}</span>
      {bid !== null && (
        <span className="vigil-bid-bar" aria-hidden="true">
          <i style={{ width: `${Math.max(4, Math.round((bid / maxBid) * 100))}%` }} />
        </span>
      )}
    </div>
  );
  return (
    <div className={`vigil-unmask${table ? " table" : ""}`}>
      <p className="vigil-why" role="status">
        {t(why === "favours" ? "vigil.whyFavours" : why === "candle" ? "vigil.whyCandle" : why === "ranking" ? "vigil.whyRanking" : "vigil.whyLevel")}
      </p>
      <div className="vigil-unmask-scroll">
        <table>
          <thead>
            <tr>
              <th>{t("vigil.colLot")}</th>
              {/* A table of guests names each column by mask, with the name for screen readers and on hover. */}
              {cols.map((g) => <th key={g.id} title={nm(g)}>{table ? <><MaskIcon mask={g.mask} size={22} /><span className="vigil-col-name">{nm(g)}</span></> : nm(g)}</th>)}
              <th>{t("vigil.colFavour")}</th>
            </tr>
          </thead>
          <tbody>
            {unmasking.lots.map((l) => (
              <tr key={l.lot}>
                <td>{l.lot}</td>
                {cols.map((g) => <td key={g.id}>{bidCell(l.bids[g.id] ?? null, l.winner === g.id)}</td>)}
                <td className={l.winner ? "vigil-won-who" : "muted"}>{l.winner ? nm(guests.find((g) => g.id === l.winner)!) : t("vigil.none")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table ? (
        <div className="vigil-left decided">
          <span>{t("vigil.candleLeftTitle")}</span>
          <ul>{cols.map((g) => <li key={g.id}><MaskIcon mask={g.mask} size={18} /> {nm(g)} <b dir="ltr">{candleText(unmasking.candleMs[g.id] ?? 0)}</b></li>)}</ul>
        </div>
      ) : (
        <p className={`vigil-left${why === "candle" ? " decided" : ""}`}>{t("vigil.candleLeft", { a: nm(me), aTime: candleText(unmasking.candleMs[me.id] ?? 0), b: nm(cols[1]!), bTime: candleText(unmasking.candleMs[cols[1]!.id] ?? 0) })}</p>
      )}
    </div>
  );
}
