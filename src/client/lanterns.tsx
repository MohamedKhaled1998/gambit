import { useEffect, useRef, useState } from "react";
import type { ClientAction, Glow, GuestView, LanternsUnmasking, LanternsView, PublicGuest } from "../shared/types";
import { checkGarland, padFor, type PadReason } from "../engine/lanterns/garland";
import { raysOf } from "../engine/lanterns/glow";
import type { Params, UiKey } from "../i18n";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";
import { useI18n } from "./i18n";

type Act = (action: ClientAction) => void;

/** The match's own numbers that a refused Garland's rejection names; none outside a Lanterns match. */
export function garlandRuleParams(view: GuestView): Params | undefined {
  const match = view.phase === "match" ? view.match.view : null;
  if (match?.type !== "lanterns") return undefined;
  return { min: match.fortunes.min, max: match.fortunes.max, copies: match.copies, total: match.total };
}

/** A short tap on this phone only: on your own show and on each reveal, which both guests see at once. */
const tap = () => { try { navigator.vibrate?.(15); } catch { /* no haptics here */ } };

const GLOWS: readonly Glow[] = ["dim", "low", "bright", "brightest"];
const GLOW_KEY: Record<Glow, UiKey> = { dim: "lanterns.glow.dim", low: "lanterns.glow.low", bright: "lanterns.glow.bright", brightest: "lanterns.glow.brightest" };
const PAD_KEY: Record<PadReason, UiKey> = {
  "below the Lantern to its left": "lanterns.pad.below",
  "above the Lantern to its right": "lanterns.pad.above",
  "no copies left": "lanterns.pad.copies",
  "no way to stay within the total": "lanterns.pad.total",
};

/** Where each ray points, in degrees from straight up: a crown over the cap, the same for every Lantern of a glow. */
const RAY_ANGLES: Record<1 | 2 | 3 | 4, number[]> = { 1: [0], 2: [-26, 26], 3: [-44, 0, 44], 4: [-60, -20, 20, 60] };
/** One ray as a spike from just over the cap outward, so even a lone ray reads as a ray and not as a string. */
const rayPoints = (deg: number): string => {
  const r = (deg * Math.PI) / 180, sin = Math.sin(r), cos = Math.cos(r);
  const at = (d: number, w: number) => `${(22 + d * sin + w * cos).toFixed(2)},${(9 - d * cos + w * sin).toFixed(2)}`;
  return [at(5, -2.1), at(18, 0), at(5, 2.1)].join(" ");
};

/** A glow's rays, one colour on every glow, so the count, not the brightness, tells the glow apart. */
function Rays({ glow }: { glow: Glow }) {
  return (
    <g className="lantern-rays" fill="#fff1c9" stroke="#2a2018" strokeWidth=".8" strokeLinejoin="round">
      {RAY_ANGLES[raysOf(glow)].map((a) => <polygon key={a} points={rayPoints(a)} />)}
    </g>
  );
}

/** The gradients every Lantern fills from, once per screen. */
function LanternDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="lantern-dim" cx="50%" cy="55%" r="60%"><stop offset="0" stopColor="#7a5a2a" /><stop offset="1" stopColor="#2b2116" /></radialGradient>
        <radialGradient id="lantern-low" cx="50%" cy="55%" r="60%"><stop offset="0" stopColor="#c68a35" /><stop offset="1" stopColor="#4a3218" /></radialGradient>
        <radialGradient id="lantern-bright" cx="50%" cy="55%" r="60%"><stop offset="0" stopColor="#ffd27a" /><stop offset=".7" stopColor="#d9902f" /><stop offset="1" stopColor="#7a4c18" /></radialGradient>
        <radialGradient id="lantern-brightest" cx="50%" cy="55%" r="60%"><stop offset="0" stopColor="#fffbe8" /><stop offset=".5" stopColor="#ffe08a" /><stop offset="1" stopColor="#e0a03a" /></radialGradient>
        <radialGradient id="lantern-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ffd877" stopOpacity=".55" /><stop offset="1" stopColor="#ffd877" stopOpacity="0" /></radialGradient>
      </defs>
    </svg>
  );
}

/**
 * One Lantern, drawn the same way on every screen: its glow, and its Fortune when known. Every Lantern in the match is
 * drawn here, with its glow's 1 to 4 rays as a crown over the cap, so a glow is never told by brightness alone.
 */
export function Lantern({ glow, fortune = null, size = 44, faded = false, pending = false, selected = false, tag, label, onClick }: {
  glow: Glow;
  fortune?: number | null;
  /** Width in px; the height follows. */
  size?: number;
  /** Shown already: drawn faint. */
  faded?: boolean;
  /** Your pending choice. */
  pending?: boolean;
  /** The Lantern the building pad fills. */
  selected?: boolean;
  /** A small tag at the corner: the Showing a Lantern was shown in. */
  tag?: string | undefined;
  label: string;
  onClick?: (() => void) | undefined;
}) {
  const h = Math.round(size * 1.55);
  const cls = ["lantern", `lantern-${glow}`, faded && "faded", pending && "pending", selected && "selected", onClick && "tappable"].filter(Boolean).join(" ");
  const halo = glow === "bright" || glow === "brightest";
  const body = (
    <>
      <svg width={size} height={h} viewBox="0 0 44 68" aria-hidden="true" focusable="false">
        {halo && <ellipse cx="22" cy="40" rx={glow === "brightest" ? 34 : 26} ry={glow === "brightest" ? 40 : 30} fill="url(#lantern-halo)" opacity={glow === "brightest" ? 1 : 0.55} />}
        <Rays glow={glow} />
        <rect x="14" y="7" width="16" height="5" rx="1" fill="#2a2018" stroke="#c9a24a" strokeWidth="1" />
        <path d="M10 14 Q2 36 10 56 L34 56 Q42 36 34 14 Z" fill={`url(#lantern-${glow})`} stroke="#c9a24a" strokeWidth="1.1" />
        <path d="M16 14 Q11 36 16 56 M22 14 L22 56 M28 14 Q33 36 28 56" stroke="#00000033" strokeWidth=".8" fill="none" />
        <rect x="14" y="56" width="16" height="4" rx="1" fill="#2a2018" stroke="#c9a24a" strokeWidth="1" />
        <path d="M22 60 L22 67" stroke="#c8352c" strokeWidth="2" />
      </svg>
      {fortune !== null && <span className="lantern-fortune serif" style={{ top: h * 0.36, fontSize: size * 0.42 }} dir="ltr">{fortune}</span>}
      {tag && <span className="lantern-tag" dir="ltr">{tag}</span>}
    </>
  );
  return onClick
    ? <button type="button" className={cls} aria-label={label} aria-pressed={pending || selected} onClick={onClick}>{body}</button>
    : <span className={cls} role="img" aria-label={label}>{body}</span>;
}

/** A guest's unshown Lanterns counted by glow: never laid out by position. */
function Cluster({ counts }: { counts: Partial<Record<Glow, number>> }) {
  const { t, glow: glowText } = useI18n();
  return (
    <ul className="lanterns-cluster" aria-label={t("lanterns.clusterAria")}>
      {GLOWS.filter((g) => g in counts).map((g) => (
        <li key={g} className={counts[g] ? undefined : "zero"}>
          <Lantern glow={g} size={26} label={glowText(g)} />
          <span>{t("lanterns.cluster", { glow: t(GLOW_KEY[g]), n: counts[g] ?? 0 })}</span>
        </li>
      ))}
    </ul>
  );
}

/** The Lanterns as you see it: building your Garland, then the Showings in the Garland layout. */
export function LanternsScreen({ view, guests, you, now: _now, act, demo = false }: { view: LanternsView; guests: PublicGuest[]; you: string; now: number; act: Act; /** An onlooker's view: names instead of "You", no buttons. */ demo?: boolean }) {
  return (
    <div className={`fit lanterns-fit${view.step === "building" ? " lanterns-building" : ""}${demo ? " watched" : ""}`}>
      <LanternDefs />
      {view.step === "building" ? <Building view={view} act={act} demo={demo} /> : <Showings view={view} guests={guests} you={you} act={act} demo={demo} />}
    </div>
  );
}

/** Building: the seven Lanterns side by side, the 0–9 pad greyed with reasons, the running total, and Seal docked. */
function Building({ view, act, demo }: { view: LanternsView; act: Act; demo: boolean }) {
  const { t, glow: glowText } = useI18n();
  const [pending, setPending] = useState<(number | null)[]>(() => view.garland ?? view.glows.map(() => null));
  const [selected, setSelected] = useState(() => Math.max(0, pending.findIndex((f) => f === null)));
  const [why, setWhy] = useState<string | null>(null);
  const garland = view.sealed ? view.garland ?? pending : pending;
  const sum = garland.reduce<number>((a, f) => a + (f ?? 0), 0);
  const ready = <p className="lanterns-ready muted small" role="status">{t("lanterns.ready", { ready: view.ready, of: view.of })}</p>;
  const hung = (onPick?: (i: number) => void) => (
    <div className="lanterns-line" dir="ltr">
      {garland.map((f, i) => {
        const glow = glowText(view.glows[i]!);
        return (
          <div key={i} className="lanterns-cell">
            <Lantern glow={view.glows[i]!} fortune={f} size={42} selected={!!onPick && i === selected} label={f === null ? t("lanterns.lanternAria", { n: i + 1, glow }) : t("lanterns.lanternFortuneAria", { n: i + 1, glow, fortune: f })} onClick={onPick && (() => onPick(i))} />
            <span className="lanterns-glow-name">{t(GLOW_KEY[view.glows[i]!])}</span>
          </div>
        );
      })}
    </div>
  );

  if (demo) return <div className="lanterns-wait"><p className="lanterns-msg">{t("lanterns.watchBuilding")}</p>{ready}</div>;
  if (view.sealed) {
    return (
      <div className="lanterns-wait">
        {hung()}
        <p className="lanterns-msg">{t("lanterns.sealedWait")}</p>
        {ready}
        <DockSlot><button className="primary" disabled>{t("lanterns.sealed")}</button></DockSlot>
      </div>
    );
  }

  const pad = padFor(view, pending, selected);
  const set = (next: (number | null)[]) => {
    setPending(next);
    act({ type: "setGarland", fortunes: next });
  };
  const put = (fortune: number) => {
    const check = pad[fortune - view.fortunes.min]!;
    if (!check.ok) return setWhy(t(PAD_KEY[check.code], { copies: view.copies, total: view.total }));
    setWhy(null);
    const next = pending.map((f, i) => (i === selected ? fortune : f));
    set(next);
    const empty = next.findIndex((f, i) => f === null && i > selected);
    const first = next.findIndex((f) => f === null);
    if (empty >= 0) setSelected(empty);
    else if (first >= 0) setSelected(first);
  };
  const valid = checkGarland(view, pending).ok;
  return (
    <>
      <p className="kicker center lanterns-rules">{t("lanterns.rules", { total: view.total })}</p>
      {hung((i) => { setSelected(i); setWhy(null); })}
      <p className={`lanterns-total${sum > view.total ? " over" : ""}`} aria-label={t("lanterns.totalAria", { sum, total: view.total })} dir="ltr"><b>{sum}</b> / {view.total}</p>
      <p className={`lanterns-why${why ? " reason" : ""}`} role="status">{why ?? t("lanterns.pickFortune")}</p>
      <div className="lanterns-pad" role="group" aria-label={t("lanterns.padAria")} dir="ltr">
        {pad.map((check, i) => {
          const fortune = view.fortunes.min + i;
          const reason = check.ok ? undefined : t(PAD_KEY[check.code], { copies: view.copies, total: view.total });
          return <button key={fortune} type="button" className={`serif${check.ok ? "" : " greyed"}`} aria-disabled={!check.ok} title={reason} aria-label={reason ? `${fortune}: ${reason}` : String(fortune)} onClick={() => put(fortune)}>{fortune}</button>;
        })}
      </div>
      <button type="button" className="secondary lanterns-clear" disabled={pending[selected] === null} onClick={() => { setWhy(null); set(pending.map((f, i) => (i === selected ? null : f))); }}>{t("lanterns.clear")}</button>
      {ready}
      <DockSlot><button className="primary" disabled={!valid} onClick={() => act({ type: "sealGarland", fortunes: pending as number[] })}>{t("lanterns.seal")}</button></DockSlot>
    </>
  );
}

/** Where each of seven Lanterns hangs on the curve, in % across and px down. */
function curve(count: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const x = 7 + (86 * i) / Math.max(1, count - 1);
    return { x, y: 4 + 40 * (1 - Math.pow((x - 50) / 50, 2)) };
  });
}

/** The Showings, in the Garland layout: the rival's shown Lanterns and glow cluster at the top, the Showing in a spotlight, seven marks, your Garland hung as a curve at the bottom. */
function Showings({ view, guests, you, act, demo }: { view: LanternsView; guests: PublicGuest[]; you: string; act: Act; demo: boolean }) {
  const { t, glow: glowName } = useI18n();
  const me = guests.find((g) => g.id === you) ?? guests[0]!;
  const them = guests.find((g) => g.id !== me.id) ?? me;
  const nameOf = (id: string | null) => guests.find((g) => g.id === id)?.name ?? "";
  const mine = (id: string | null) => !demo && id === me.id;
  const now = view.record[view.record.length - 1];
  const result = view.play === "result" ? now?.result ?? null : null;
  const leader = view.leader;
  const follower = leader === me.id ? them.id : me.id;
  const toPlay = view.play === "lead" ? leader : view.play === "answer" ? follower : null;
  const myPlay = !demo && toPlay === me.id;
  const shownNow = !!now && me.id in now.glows;
  const canChoose = !demo && view.step === "showings" && view.play !== "result" && !shownNow;

  // A tap on each reveal, which both guests see at the same moment.
  const revealed = view.record.filter((s) => s.fortunes !== null).length;
  const seen = useRef(revealed);
  useEffect(() => {
    if (revealed > seen.current && !demo) tap();
    seen.current = revealed;
  }, [revealed, demo]);

  // My Lantern in the Showing now up: the one I showed, else my pending choice.
  const myShownAt = shownNow ? view.shown[view.record.length - 1] ?? null : null;
  const garland = view.garland;
  const spotlit = (id: string) => {
    if (!now) return null;
    const glow = now.glows[id];
    const fortune = now.fortunes?.[id] ?? null;
    if (id === me.id && !demo && garland) {
      const at = myShownAt ?? view.choice;
      if (at === null) return <div className="lanterns-empty">{myPlay ? t("lanterns.tapLantern") : ""}</div>;
      return <Lantern glow={view.glows[at]!} fortune={garland[at] ?? null} size={76} pending={myShownAt === null} label={t("lanterns.lanternFortuneAria", { n: at + 1, glow: glowName(view.glows[at]!), fortune: garland[at] ?? 0 })} />;
    }
    if (!glow) return <div className="lanterns-empty">{toPlay === id ? t("lanterns.choosing") : leader === id ? "" : t("lanterns.toAnswer")}</div>;
    return <Lantern glow={glow} fortune={fortune} size={76} label={fortune === null ? t("lanterns.shownAria", { glow: glowName(glow) }) : t("lanterns.shownFortuneAria", { glow: glowName(glow), fortune })} />;
  };
  const side = (g: PublicGuest) => (
    <div className="lanterns-side">
      <span className="lanterns-who"><MaskIcon mask={g.mask} size={18} /> {mine(g.id) ? t("common.you") : g.name}{leader === g.id && <span className="lanterns-lead">{t("lanterns.leads")}</span>}</span>
      {spotlit(g.id)}
    </div>
  );

  const first = view.record.length === 1 && view.play === "lead";
  const leaderGlow = now && leader ? now.glows[leader] : undefined;
  const message = (() => {
    if (view.play === "result" && now) {
      const next = result === "even" ? t("lanterns.leadPasses") : mine(result) ? t("lanterns.youLeadNext") : t("lanterns.theyLeadNext", { name: nameOf(result) });
      return { line: result === "even" ? t("lanterns.even") : mine(result) ? t("lanterns.youWin") : t("lanterns.theyWin", { name: nameOf(result) }), sub: view.step === "done" ? null : next, cls: result === "even" ? "even" : mine(result) || demo ? "won" : "lost" };
    }
    const drawn = first && leader ? (mine(leader) ? t("lanterns.drawnYou") : t("lanterns.drawnThem", { name: nameOf(leader) })) : null;
    if (demo) {
      if (view.play === "lead") return { line: t("lanterns.watchChoosing", { name: nameOf(leader) }), sub: drawn };
      if (view.play === "answer" && leaderGlow) return { line: t("lanterns.watchAnswer", { name: nameOf(follower), glow: glowName(leaderGlow) }), sub: null };
      return null;
    }
    if (view.play === "lead") return myPlay ? { line: t("lanterns.lead"), sub: drawn ?? t("lanterns.leadHint") } : { line: t("lanterns.rivalChoosing"), sub: drawn };
    if (view.play === "answer") return myPlay && leaderGlow ? { line: t("lanterns.answer"), sub: t("lanterns.answerGlow", { glow: glowName(leaderGlow) }) } : { line: t("lanterns.waitAnswer"), sub: null };
    return null;
  })();

  // The rival's shown Lanterns in the order shown, with glow, and Fortune once revealed; never where they hang.
  const shownBy = (id: string, size: number) => {
    const items = view.record.filter((s) => s.glows[id]).map((s, i) => {
      const glow = s.glows[id]!, fortune = s.fortunes?.[id] ?? null;
      return <Lantern key={i} glow={glow} fortune={fortune} size={size} label={fortune === null ? t("lanterns.shownAria", { glow: glowName(glow) }) : t("lanterns.shownFortuneAria", { glow: glowName(glow), fortune })} />;
    });
    return <div className="lanterns-shown" aria-label={t("lanterns.shownBy", { name: mine(id) ? t("common.you") : nameOf(id) })}>{items.length ? items : <span className="kicker">{t("lanterns.noneShown")}</span>}</div>;
  };
  const rival = (g: PublicGuest) => (
    <div className="lanterns-rival">
      {shownBy(g.id, 22)}
      <Cluster counts={view.unshown[g.id] ?? {}} />
    </div>
  );

  const points = curve(view.glows.length);
  const show = () => {
    if (!myPlay || view.choice === null) return;
    tap();
    act({ type: "show", lantern: view.choice });
  };
  return (
    <>
      <div className="lanterns-score" aria-label={t("lanterns.scoreAria")}>
        <span className="mine"><MaskIcon mask={me.mask} size={20} /> {demo ? me.name : t("common.you")} <b>{view.showingsWon[me.id] ?? 0}</b></span>
        <span className="kicker">{t("lanterns.scoreAria")}</span>
        <span><b>{view.showingsWon[them.id] ?? 0}</b> {them.name} <MaskIcon mask={them.mask} size={20} /></span>
      </div>
      {rival(them)}
      <div className="lanterns-spot">
        <div className="lanterns-duel">{side(them)}{side(me)}</div>
        <div className={`lanterns-msg${message && "cls" in message ? ` ${message.cls}` : ""}`} role="status">
          {message?.line}
          {message?.sub && <small>{message.sub}</small>}
        </div>
      </div>
      <ol className="lanterns-marks" aria-label={t("lanterns.marksAria")}>
        {Array.from({ length: view.showings }, (_, i) => {
          const s = view.record[i];
          const r = s?.result ?? null;
          const cls = r === null ? "" : r === "even" ? "even" : mine(r) || (demo && r === me.id) ? "won" : "lost";
          const label = r === null ? t("lanterns.markNext", { n: i + 1 }) : r === "even" ? t("lanterns.markEven", { n: i + 1 }) : t("lanterns.markWon", { n: i + 1, name: mine(r) ? t("common.you") : nameOf(r) });
          return <li key={i} className={cls} aria-label={label} title={label}>{r === null ? i + 1 : r === "even" ? "=" : cls === "won" ? "✓" : "✕"}</li>;
        })}
      </ol>
      {demo || !garland ? rival(me) : (
        <div className="lanterns-garland" dir="ltr">
          <svg className="lanterns-wire" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 4 Q50 90 100 4" stroke="#c9a24a" strokeWidth=".5" fill="none" vectorEffect="non-scaling-stroke" /></svg>
          {garland.map((f, i) => {
            const shown = view.shown.includes(i);
            const glow = view.glows[i]!;
            return (
              <div key={i} className="lanterns-hang" style={{ left: `${points[i]!.x}%`, top: points[i]!.y }}>
                <Lantern glow={glow} fortune={f} size={40} faded={shown} pending={view.choice === i && !shown} tag={shown ? String(view.shown.indexOf(i) + 1) : undefined} label={t("lanterns.lanternFortuneAria", { n: i + 1, glow: glowName(glow), fortune: f ?? 0 })} onClick={canChoose && !shown ? () => act({ type: "choose", lantern: view.choice === i ? null : i }) : undefined} />
              </div>
            );
          })}
        </div>
      )}
      {!demo && (
        <DockSlot>
          <button className="primary" disabled={!myPlay || view.choice === null} onClick={show}>
            {myPlay ? (view.choice === null ? t("lanterns.tapLantern") : t("lanterns.show")) : t(view.play === "result" ? "lanterns.revealed" : "lanterns.waiting")}
          </button>
        </DockSlot>
      )}
    </>
  );
}

/** The unmasking: both Garlands in their real order with every Fortune, each Lantern tagged with its Showing, then every Showing with the one that settled the match highlighted. */
export function LanternsUnmasked({ unmasking, view, guests, you, demo }: { unmasking: LanternsUnmasking; view: LanternsView; guests: PublicGuest[]; you: string; demo: boolean }) {
  const { t, glow: glowText } = useI18n();
  const me = guests.find((g) => g.id === you) ?? guests[0]!;
  const them = guests.find((g) => g.id !== me.id) ?? me;
  const nm = (g: PublicGuest) => (demo || g.id !== you ? g.name : t("common.you"));
  const garland = (g: PublicGuest) => (
    <div className="lanterns-unmask-garland">
      <p className="kicker">{!demo && g.id === you ? t("lanterns.yourGarland") : t("lanterns.garlandOf", { name: g.name })}</p>
      <div className="lanterns-line" dir="ltr">
        {(unmasking.garlands[g.id] ?? []).map((l, i) => {
          const glow = view.glows[i]!;
          const label = `${t("lanterns.lanternFortuneAria", { n: i + 1, glow: glowText(glow), fortune: l.fortune })}, ${l.showing === null ? t("lanterns.notShown") : t("lanterns.tagAria", { n: l.showing })}`;
          return <div key={i} className="lanterns-cell"><Lantern glow={glow} fortune={l.fortune} size={36} faded={l.showing === null} tag={l.showing === null ? "—" : String(l.showing)} label={label} /></div>;
        })}
      </div>
    </div>
  );
  return (
    <div className="lanterns-unmask">
      <LanternDefs />
      {garland(them)}
      {garland(me)}
      <p className="kicker">{t("lanterns.everyShowing")}</p>
      <div className="lanterns-unmask-scroll">
        <table>
          <thead>
            <tr>
              <th>{t("lanterns.colShowing")}</th>
              <th>{nm(me)}</th>
              <th>{nm(them)}</th>
              <th>{t("lanterns.colWinner")}</th>
            </tr>
          </thead>
          <tbody>
            {unmasking.showings.map((s) => {
              const settled = s.showing === unmasking.settling;
              const winner = guests.find((g) => g.id === s.winner);
              return (
                <tr key={s.showing} className={settled ? "settled" : undefined}>
                  <td>{s.showing}{settled && <span role="img" aria-label={t("lanterns.settled")} title={t("lanterns.settled")}> ★</span>}</td>
                  {[me, them].map((g) => <td key={g.id} className={s.winner === g.id ? "won" : undefined}><span dir="ltr">{s.fortunes[g.id]}</span>{s.leader === g.id && <span className="lanterns-lead">{t("lanterns.led")}</span>}</td>)}
                  <td>{winner ? nm(winner) : t("lanterns.even")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
