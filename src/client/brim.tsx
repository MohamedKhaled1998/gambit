import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BRIM_SETTINGS } from "../engine/brim/deal";
import type { BrimUnmasking, BrimView, ClientAction, GuestId, PublicGuest } from "../shared/types";
import { signed, signedIsolated } from "../shared/signed";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";
import { useI18n, type I18n } from "./i18n";

type Act = (action: ClientAction) => void;

/** A haptic tap on a reveal or your own act; quiet where the phone has none. */
const tap = () => { try { navigator.vibrate?.(15); } catch { /* no haptics here */ } };

/** A card's number as read: a minus sign, not a hyphen, for the −1. */
export const cardText = signed;

/**
 * One card of a goblet: a back when `value` is null, otherwise its face. It flips when a back turns up, and (given a `from`) is dealt in
 * from the centre when it first appears. Sized by `width`; the other tickets' faces (the −1's own face) change only this component.
 */
export function BrimCard({ value, width, from, delay = 0, className = "", children }: { value: number | null; width: number; /** Where the table's centre is from this card, in the stage's units. */ from?: { dx: string; dy: string }; delay?: number; className?: string; children?: ReactNode }) {
  const { t } = useI18n();
  const [flipping, setFlipping] = useState(false);
  const was = useRef(value);
  useEffect(() => {
    const turnedUp = was.current === null && value !== null;
    was.current = value;
    if (!turnedUp) return;
    setFlipping(true);
    const id = setTimeout(() => setFlipping(false), 700);
    return () => clearTimeout(id);
  }, [value]);
  const style = { "--w": `${width}px`, ...(from ? { "--dx": from.dx, "--dy": from.dy, animationDelay: `${delay}ms` } : {}) } as CSSProperties;
  return (
    <span className={`brim-card${value === null ? " back" : ""}${value !== null && value < 0 ? " neg" : ""}${from ? " deal" : ""}${flipping ? " flip" : ""} ${className}`} style={style} role="img" aria-label={value === null ? t("mh.hiddenCard") : t("mh.card", { n: signedIsolated(value) })}>
      {value !== null && (
        <>
          <span className="brim-ix" dir="ltr">{cardText(value)}</span>
          <span className="brim-num" dir="ltr">{value < 0 ? <><span className="brim-minus">−</span>{-value}</> : value}</span>
          <span className="brim-ix b" dir="ltr">{cardText(value)}</span>
          {value < 0 && <><i className="brim-chev" aria-hidden="true" /><i className="brim-chev b" aria-hidden="true" /></>}
        </>
      )}
      {children}
    </span>
  );
}

/** Side-view disc stacks, as chips: 25s blue, 10s gold, 5s plum, 1s paper. */
function ChipStack({ n, small = false, max = 10 }: { n: number; small?: boolean; max?: number }) {
  if (n <= 0) return null;
  const discs: string[] = [];
  let rest = n;
  for (const [d, c] of [[25, "#2f60cc"], [10, "#d6a823"], [5, "#a8324f"], [1, "#efe6d2"]] as const) while (rest >= d && discs.length < max) { discs.push(c); rest -= d; }
  const step = small ? 2.5 : 3;
  return (
    <span className={`brim-stack${small ? " sm" : ""}`} style={{ height: (small ? 6 : 8) + step * (discs.length - 1) }} aria-hidden="true">
      {discs.reverse().map((c, k) => <i key={k} style={{ background: c, bottom: k * step }} />)}
    </span>
  );
}

/** Where a seat sits on the oval, in percent of the stage: seat 0 (you) at the bottom, the rest clockwise in seat order. */
export function seatXY(i: number, n: number): [number, number] {
  const th = (2 * Math.PI * i) / n;
  return [50 - 43 * Math.sin(th), 50 + 45 * Math.cos(th)];
}
/** The size of a card on the felt, by how many seats share it. */
export function cardWidth(n: number): number { return n <= 2 ? 34 : n <= 3 ? 30 : n <= 4 ? 26 : 23; }
const lerp = (a: [number, number], b: [number, number], k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const CENTRE: [number, number] = [50, 47];

/** The guests in seat order from you: the seats round the table, you at the bottom. */
export function seatsFrom(guests: PublicGuest[], you: string): PublicGuest[] {
  const i = Math.max(0, guests.findIndex((g) => g.id === you));
  return [...guests.slice(i), ...guests.slice(0, i)];
}

type ActKind = "bet" | "raise" | "call" | "fold" | "pour" | "settle";
interface Bubble { kind: ActKind; text: string; sub?: string; key: number }
interface Flight { key: number; from: [number, number]; to: [number, number]; amount: number; delay: number; ms: number }

/** What changed between two views of the same table: each guest's latest action, and the chips in flight. Drives the bubbles, the sweeps into the pot and the pot's slide to the winner. */
function useTableMotion(view: BrimView, seats: PublicGuest[], t: I18n["t"]) {
  const prev = useRef<BrimView | null>(null);
  const counter = useRef(0);
  const [bubbles, setBubbles] = useState<Record<GuestId, Bubble>>({});
  const [flights, setFlights] = useState<Flight[]>([]);
  useEffect(() => {
    const p = prev.current;
    prev.current = view;
    if (!p) return;
    const n = seats.length;
    const at = (id: GuestId) => Math.max(0, seats.findIndex((s) => s.id === id));
    const seatAt = (id: GuestId) => seatXY(at(id), n);
    const betsAt = (id: GuestId) => lerp(seatXY(at(id), n), [50, 50], n <= 3 ? 0.6 : 0.55);
    const key = () => ++counter.current;
    let fresh: Flight[] = [];
    if (p.deal !== view.deal) {
      setBubbles({});
      // A fold ended the Deal at once: the bets sweep in and the pot slides to the guest who didn't fold.
      if (p.step === "betting") {
        const folder = p.turn?.guest;
        const taker = seats.map((s) => s.id).find((id) => id !== folder && !p.folded.includes(id));
        fresh = seats.filter((s) => (p.bets[s.id] ?? 0) > 0).map((s) => ({ key: key(), from: betsAt(s.id), to: CENTRE, amount: p.bets[s.id]!, delay: 0, ms: 600 }));
        if (taker) fresh.push({ key: key(), from: CENTRE, to: seatAt(taker), amount: p.pot, delay: 650, ms: 750 });
        if (folder) setBubbles({ [folder]: { kind: "fold", text: t("brim.act.fold"), key: key() } });
      }
    } else {
      const next: Record<GuestId, Bubble> = {};
      const top = Math.max(0, ...Object.values(p.bets));
      for (const s of seats) {
        const id = s.id;
        const before = p.bets[id] ?? 0;
        const now = view.bets[id] ?? 0;
        if (view.folded.includes(id) && !p.folded.includes(id)) next[id] = { kind: "fold", text: t("brim.act.fold"), key: key() };
        else if (p.step === "betting" && view.step === "betting" && now > before) {
          next[id] = top === 0 ? { kind: "bet", text: t("brim.act.bet", { n: now }), key: key() } : now > top ? { kind: "raise", text: t("brim.act.raise", { n: now }), sub: `+${now - top}`, key: key() } : { kind: "call", text: t("brim.act.call", { n: now }), key: key() };
        } else if (p.step === "betting" && view.step !== "betting" && now > before) {
          // The call that closed the round.
          next[id] = { kind: "call", text: t("brim.act.call", { n: now }), key: key() };
        } else if (p.step === "refilling") {
          if (view.settled.includes(id) && !p.settled.includes(id)) next[id] = { kind: "settle", text: t("brim.act.settle"), key: key() };
          else if ((view.up[id]?.length ?? 0) > (p.up[id]?.length ?? 0)) next[id] = { kind: "pour", text: t("brim.act.pour"), key: key() };
        }
      }
      // A new betting round clears the bubbles but the folds.
      const newRound = view.step === "betting" && p.step !== "betting";
      setBubbles((old) => {
        const kept = newRound ? Object.fromEntries(Object.entries(old).filter(([, b]) => b.kind === "fold")) : old;
        return { ...kept, ...next };
      });
      if (p.step === "betting" && view.step !== "betting") {
        fresh = seats.filter((s) => (p.bets[s.id] ?? 0) > 0).map((s) => ({ key: key(), from: betsAt(s.id), to: CENTRE, amount: p.bets[s.id]!, delay: 0, ms: 600 }));
      }
      if (view.step === "showdown" && p.step !== "showdown" && view.winners.length > 0) {
        const share = Math.max(1, Math.floor(view.pot / view.winners.length));
        fresh.push(...view.winners.map((w) => ({ key: key(), from: CENTRE, to: seatAt(w), amount: share, delay: 650, ms: 750 })));
      }
    }
    // A haptic tap on each reveal: the Picks, a Refill's pours and the showdown.
    const upCards = (v: BrimView) => Object.values(v.up).reduce((sum, c) => sum + c.length, 0);
    if (p.deal === view.deal && (upCards(view) > upCards(p) || (view.step === "showdown" && p.step !== "showdown"))) tap();
    if (fresh.length === 0) return;
    setFlights((f) => [...f, ...fresh]);
    const keys = new Set(fresh.map((f) => f.key));
    const id = setTimeout(() => setFlights((f) => f.filter((x) => !keys.has(x.key))), Math.max(...fresh.map((f) => f.delay + f.ms)) + 100);
    return () => clearTimeout(id);
  }, [view]);
  return { bubbles, flights };
}

/** The table: the felt, the brim, the pot and deck, each seat with its goblet's cards, bets and last action. Shared by The Brim and The Brimming Table: seats come in order from the viewer's. */
export function BrimTable({ view, seats, you, demo }: { view: BrimView; seats: PublicGuest[]; you: string; demo: boolean }) {
  const { t } = useI18n();
  const n = seats.length;
  const { bubbles, flights } = useTableMotion(view, seats, t);
  const nm = (g: PublicGuest) => (demo || g.id !== you ? g.name : t("common.you"));
  const w = cardWidth(n);
  const front = Object.values(view.bets).reduce((sum, b) => sum + b, 0);
  const inFront = view.step === "betting";
  const potLeft = inFront ? view.pot - front : view.pot;
  const top = Math.max(0, ...Object.values(view.bets));
  const winners = view.winners.map((id) => seats.find((s) => s.id === id)).filter((g): g is PublicGuest => !!g);
  const verdict = view.step === "showdown" && winners.length > 0
    ? winners.length > 1 ? t("brim.split", { names: winners.map(nm).join(t("mh.and")), pot: view.pot }) : !demo && winners[0]!.id === you ? t("brim.takeYou", { pot: view.pot }) : t("brim.takes", { name: nm(winners[0]!), pot: view.pot })
    : null;

  return (
    <div className={`brim-stage${n >= 5 ? " crowded" : ""}`} role="group" aria-label={t("brim.tableAria")}>
      <div className="brim-table">
        <div className="brim-felt" />
        <div className="brim-centre">
          <div className="brim-medal rise" key={view.deal} aria-label={`${t("brim.brim")} ${view.brim}`}>
            <small>{t("brim.brim")}</small>
            <b>{view.brim}</b>
          </div>
          <div className="brim-potrow">
            <div className="brim-pot"><ChipStack n={Math.ceil(potLeft / 2)} max={14} /><ChipStack n={Math.floor(potLeft / 2)} max={14} /></div>
            <div>
              <div className="brim-lbl">{t("brim.pot")}</div>
              <div className="brim-potnum">{potLeft}</div>
            </div>
            <div className="brim-deck" role="img" aria-label={t("brim.deckAria", { n: view.deck })}>
              <span className="brim-deckpile"><i /><i /><i /></span>
              <span className="brim-lbl">{view.deck}</span>
            </div>
          </div>
          {view.step === "betting" && (
            <div className="brim-curbet" role="status">
              {top > 0 ? t("brim.toCall", { n: top }) : t("brim.noBet")}
              {top > 0 && <> · {t("brim.raises", { k: BRIM_SETTINGS.raises - view.raisesLeft, max: BRIM_SETTINGS.raises })}</>}
            </div>
          )}
          {verdict && <div className="brim-curbet" role="status">{verdict}</div>}
          {view.announced && view.announced.length > 0 && (
            <div className="brim-curbet out" role="status">{t("brim.outAnnounce", { names: view.announced.map((id) => { const g = seats.find((s) => s.id === id); return g ? nm(g) : id; }).join(t("mh.and")) })}</div>
          )}
        </div>
        {seats.map((g, i) => <Goblet key={g.id} view={view} guest={g} i={i} n={n} w={w} firstSeat={Math.max(0, seats.findIndex((x) => x.id === view.first))} />)}
        {inFront && seats.map((g, i) => {
          const bet = view.bets[g.id] ?? 0;
          if (bet <= 0 || view.folded.includes(g.id)) return null;
          const [sx, sy] = seatXY(i, n);
          const [bx, by] = lerp([sx, sy], [50, 50], n <= 3 ? 0.6 : 0.55);
          return (
            <div key={`${view.deal}-${view.betRound}-${g.id}-${bet}`} className="brim-bet fly" style={{ left: `${bx}%`, top: `${by}%`, "--dx": `${sx - bx}cqw`, "--dy": `${sy - by}cqh` } as CSSProperties}>
              <ChipStack n={bet} small />
              <span className="brim-chipnum">{bet}</span>
            </div>
          );
        })}
        {seats.map((g, i) => <BrimSeat key={g.id} view={view} guest={g} i={i} n={n} nm={nm(g)} bubble={bubbles[g.id]} />)}
        {flights.map((f) => (
          <div key={f.key} className="brim-mover" style={{ left: `${f.from[0]}%`, top: `${f.from[1]}%`, "--tx": `${f.to[0] - f.from[0]}cqw`, "--ty": `${f.to[1] - f.from[1]}cqh`, "--dur": `${f.ms}ms`, animationDelay: `${f.delay}ms` } as CSSProperties} aria-hidden="true">
            <ChipStack n={f.amount} small />
          </div>
        ))}
      </div>
    </div>
  );
}

/** One guest's goblet in front of their seat: backs and the face-up card on the first row (the face-up card rightmost), pours on a second; at the showdown the backs flip and a total appears. */
function Goblet({ view, guest, i, n, w, firstSeat }: { view: BrimView; guest: PublicGuest; i: number; n: number; w: number; /** The seat of the guest who acts first: cards are dealt from there. */ firstSeat: number }) {
  const { t } = useI18n();
  const id = guest.id;
  const folded = view.folded.includes(id);
  const sd = view.showdown?.[id];
  const ups = view.up[id] ?? [];
  const downs = view.downs[id] ?? 0;
  const [sx, sy] = seatXY(i, n);
  const [x, y] = lerp([sx, sy], [50, 50], n <= 3 ? 0.36 : 0.33);
  if (downs + ups.length === 0 && !sd) return null;
  const from = { dx: `${50 - x}cqw`, dy: `${50 - y}cqh` };
  const order = (i - firstSeat + n) % n;
  const down: (number | null)[] = sd ? sd.down : Array.from({ length: Math.max(0, ups.length > 0 ? downs : downs - 1) }, () => null);
  // Before the Pick shows, the last back is the card that will turn up: the same card, so it flips in place.
  const first = ups.length > 0 ? ups[0]! : null;
  const pours = ups.slice(1);
  const base = `${view.deal}-${id}`;
  return (
    <div className={`brim-cluster${folded ? " muck" : ""}`} style={{ left: `${x}%`, top: `${y}%`, "--w": `${w}px`, "--tx": `${50 - x}cqw`, "--ty": `${50 - y}cqh`, "--rot": `${x < 50 ? 160 : -160}deg` } as CSSProperties} role="group" aria-label={t("brim.goblet", { name: guest.name })}>
      <div className="brim-row">
        {down.map((v, k) => <BrimCard key={`${base}-d${k}`} value={v} width={w} from={from} delay={(k * n + order) * 70} />)}
        <BrimCard key={`${base}-pk`} value={first} width={w} from={from} delay={(down.length * n + order) * 70} />
      </div>
      {pours.length > 0 && (
        <div className="brim-row pours">
          {pours.map((v, k) => <BrimCard key={`${base}-p${k}`} value={v} width={w} from={from} />)}
        </div>
      )}
      {sd && <span className={`brim-badge${sd.spilled ? " spill" : ""}`}>{sd.spilled ? `${signedIsolated(sd.total)} · ${t("brim.spilled")}` : signedIsolated(sd.total)}</span>}
    </div>
  );
}

/** A seat on the rail: mask, name, chip stack, tags, the "1st" marker, and the guest's latest action as a bubble. */
function BrimSeat({ view, guest, i, n, nm, bubble }: { view: BrimView; guest: PublicGuest; i: number; n: number; nm: string; bubble: Bubble | undefined }) {
  const { t } = useI18n();
  const id = guest.id;
  const [x, y] = seatXY(i, n);
  const folded = view.folded.includes(id);
  const out = view.out.includes(id);
  const away = view.absent.includes(id) || !!guest.disconnected;
  const turn = view.turn?.guest === id && view.step === "betting";
  const won = view.winners.includes(id);
  const settled = view.settled.includes(id) && view.step !== "showdown";
  const [fx, fy] = lerp([x, y], [50, 50], 0.2);
  return (
    <>
      {bubble && !(view.step === "picking" || view.step === "dealt") && (
        <div key={bubble.key} className={`brim-act ${bubble.kind} ${y < 30 ? "up" : "down"} pop`} style={{ left: `${Math.min(84, Math.max(16, x))}%`, top: `${y}%` }}>
          {bubble.text}{bubble.sub && <small>{bubble.sub}</small>}
        </div>
      )}
      <div className={`brim-seat${turn ? " turn" : ""}${folded || out ? " dim" : ""}${won ? " win" : ""}`} style={{ left: `${x}%`, top: `${y}%` }} aria-label={nm}>
        <div className="brim-plate">
          <MaskIcon mask={guest.mask} size={26} />
          <div>
            <div className="brim-nm">{nm}</div>
            <div className="brim-money"><ChipStack n={view.stacks[id] ?? 0} small max={8} /><span>{view.stacks[id] ?? 0}</span></div>
          </div>
        </div>
        <div className="brim-tags">
          {out && <span className="brim-tag out">{t("brim.out")}</span>}
          {folded && !out && <span className="brim-tag">{t("brim.folded")}</span>}
          {settled && !folded && !out && <span className="brim-tag">{t("brim.settled")}</span>}
          {away && !out && <span className="brim-tag">{t("brim.absent")}</span>}
        </div>
      </div>
      {id === view.first && !folded && !out && <div className="brim-first" style={{ left: `${fx + (x < 50 ? 9 : -9)}%`, top: `${fy}%` }} role="img" aria-label={t("brim.firstAria")}>{t("brim.first")}</div>}
    </>
  );
}

/** The Brim as you see it: the table with every goblet, your hand docked below it (face up to you), and your Pick, bet or Refill in the shell's dock. */
export function BrimScreen({ view, guests, you, act, demo = false }: { view: BrimView; guests: PublicGuest[]; you: string; act: Act; /** An onlooker's view: names instead of "You", no hand, no controls. */ demo?: boolean }) {
  const i18n = useI18n();
  const { t } = i18n;
  const seats = seatsFrom(guests, you);
  const me = seats[0]!;
  const folded = view.folded.includes(me.id);
  const isOut = view.out.includes(me.id);
  const settled = view.settled.includes(me.id);
  const turnGuest = guests.find((g) => g.id === view.turn?.guest);
  const myTurn = !demo && view.step === "betting" && view.turn?.guest === me.id;
  const [sel, setSel] = useState<number | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [choice, setChoice] = useState<"pour" | "settle" | null>(null);
  const [to, setTo] = useState<number | null>(null);
  useEffect(() => { setSel(null); setSent(null); setChoice(null); }, [view.deal]);
  useEffect(() => { setChoice(null); }, [view.step, view.ready?.of]);
  useEffect(() => { setTo(null); }, [view.deal, view.betRound, myTurn]);

  const total = [...view.mine.down, ...view.mine.up].reduce((sum, c) => sum + c, 0);
  const top = Math.max(0, ...Object.values(view.bets));
  const myBet = view.bets[me.id] ?? 0;
  const owe = Math.max(0, top - myBet);
  const room = view.room;
  const canBet = room > top && (top === 0 || view.raisesLeft > 0);
  const least = Math.min(room, Math.max(top + 1, view.betRound === 2 ? 2 : 1));
  const bet = Math.min(room, Math.max(least, to ?? least));
  const picking = view.step === "picking" && !view.sealed && !demo && !folded;
  const dealtIn = view.mine.down.length + view.mine.up.length > 0;

  // Your cards: before the Pick shows, the card you chose (if any) sits last to show it will turn up; after, the face-up card is rightmost. The order is CSS, so a card is never moved in the DOM (which would restart its animation).
  const downs = view.mine.down.map((v, k) => ({ v, k }));
  const chosen = view.step === "picking" ? (view.sealed ? sent : null) : null;
  const ordered = downs;
  const cardNote = (k: number, up: boolean, pour: boolean) => (pour ? t("brim.note.poured") : up ? t("brim.note.turnedUp") : chosen === k ? t("brim.note.toTurnUp") : view.step === "picking" && !view.sealed ? "" : t("brim.note.onlyYou"));

  return (
    <div className={`fit brim-fit${demo ? " watched" : ""}`} aria-label={t("brim.aria", { deal: view.deal, deals: view.deals })}>
      <BrimTable view={view} seats={seats} you={you} demo={demo} />
      {!demo && dealtIn && (
        <div className={`brim-dock${folded ? " folded" : ""}`} aria-label={t("brim.yourCards")}>
          <div className="brim-hand">
            {ordered.map(({ v, k }) => (
              <button
                type="button"
                key={`${view.deal}-h${k}`}
                className={`brim-slot${picking ? " pickable" : ""}${picking && sel === k ? " sel" : ""}${chosen === k ? " chosen" : ""}`}
                style={{ order: chosen === k ? 9 : k }}
                disabled={!picking}
                aria-pressed={picking ? sel === k : undefined}
                onClick={() => setSel(k)}
              >
                <BrimCard value={v} width={54} from={{ dx: "0px", dy: "-180px" }} delay={k * 90} />
                <span className={`brim-note${chosen === k ? "" : " hid"}`}>{cardNote(k, false, false)}</span>
              </button>
            ))}
            {view.mine.up.map((v, k) => (
              <span key={`${view.deal}-u${k}`} className="brim-slot" style={{ order: 10 + k }}>
                <BrimCard value={v} width={k === 0 ? 54 : 44} />
                <span className="brim-note">{cardNote(k, k === 0, k > 0)}</span>
              </span>
            ))}
          </div>
          <div className="brim-meter" role="status">
            <span>{t("brim.meter", { n: signedIsolated(total), brim: view.brim })}</span>
            {total > view.brim ? <b className="spill"> · {t("brim.meterSpilled")}</b> : total === view.brim ? <b> · {t("brim.meterFull")}</b> : null}
          </div>
        </div>
      )}
      {!demo && isOut && <p className="brim-wait" role="status">{t("brim.youOut")}</p>}
      {!demo && !isOut && view.step === "dealt" && <p className="brim-wait" role="status">{t("brim.dealing")}</p>}
      {!demo && view.step === "betting" && !myTurn && !folded && !isOut && <p className="brim-wait" role="status">{t("brim.waiting", { name: turnGuest?.name ?? "" })}</p>}
      {!demo && view.step === "refilling" && folded && <p className="brim-wait" role="status">{t("brim.youFolded")}</p>}
      {!demo && view.step === "refilling" && !folded && settled && <p className="brim-wait" role="status">{t("brim.youSettled")}</p>}
      {!demo && picking && (
        <DockSlot>
          <button type="button" className="primary" disabled={sel === null} onClick={() => { if (sel === null) return; tap(); setSent(sel); act({ type: "pick", card: sel }); }}>{sel === null ? t("brim.tapCard") : t("brim.turnUp")}</button>
          {view.ready && <p className="brim-ready" role="status">{t("brim.chosenCount", view.ready)}</p>}
        </DockSlot>
      )}
      {!demo && view.step === "picking" && view.sealed && view.ready && (
        <DockSlot><p className="brim-ready" role="status">{t("brim.chosen")} {t("brim.chosenCount", view.ready)}</p></DockSlot>
      )}
      {myTurn && (
        <DockSlot>
          <div className="brim-line" role="status">
            <span>{t("brim.line.call", { n: top })}</span>
            <span>{t("brim.line.in", { n: myBet })}</span>
            {owe > 0 && <span>{t("brim.line.owe", { n: owe })}</span>}
          </div>
          {canBet && (
            <span className="brim-stepper" role="group" aria-label={t("brim.betTo")} dir="ltr">
              <button type="button" aria-label={t("brim.less")} disabled={bet <= least} onClick={() => setTo(bet - 1)}>−</button>
              <output aria-live="polite">{bet}</output>
              <button type="button" aria-label={t("brim.more")} disabled={bet >= room} onClick={() => setTo(bet + 1)}>+</button>
            </span>
          )}
          <div className="brim-actions">
            <button type="button" className="destructive" onClick={() => { tap(); act({ type: "fold" }); }}>{t("brim.fold")}</button>
            {owe > 0 && <button type="button" className="secondary" onClick={() => { tap(); act({ type: "call" }); }}>{t("brim.callN", { n: owe })}</button>}
            {canBet && <button type="button" className="primary" onClick={() => { tap(); act({ type: "bet", to: bet }); setTo(null); }}>{top > 0 ? t("brim.raiseTo", { n: bet }) : t("brim.betN", { n: bet })}</button>}
          </div>
        </DockSlot>
      )}
      {!demo && view.step === "refilling" && !folded && !settled && (
        <DockSlot>
          {view.sealed ? (
            <p className="brim-ready" role="status">{choice ? `${t(choice === "pour" ? "brim.pour" : "brim.settle")} · ` : ""}{view.ready ? t("brim.sealed", view.ready) : ""}</p>
          ) : (
            <>
              <div className="brim-refill" role="group" aria-label={t("brim.refillAria")}>
                <button type="button" className="brim-pour" onClick={() => { tap(); setChoice("pour"); act({ type: "refill", choice: "pour" }); }}>{t("brim.pour")}</button>
                <button type="button" className="brim-settle" onClick={() => { tap(); setChoice("settle"); act({ type: "refill", choice: "settle" }); }}>{t("brim.settle")}</button>
              </div>
              {view.ready && <p className="brim-ready" role="status">{t("brim.readyCount", view.ready)}</p>}
            </>
          )}
        </DockSlot>
      )}
    </div>
  );
}

/** The unmasking: every Deal's goblets, folded ones too, their totals, who took the pot, and the chips at the end. */
export function BrimUnmasked({ unmasking, guests, you, demo = false }: { unmasking: BrimUnmasking; guests: PublicGuest[]; you: string; demo?: boolean }) {
  const { t, n: count } = useI18n();
  const nm = (id: string) => {
    const g = guests.find((x) => x.id === id);
    return g ? (!demo && id === you ? t("common.you") : g.name) : id;
  };
  return (
    <div className="brim-unmask">
      <ol className="brim-unmask-list">
        {unmasking.deals.map((d) => (
          <li key={d.deal}>
            <div className="brim-unmask-head">
              <b>{t("brim.unmask.deal", { n: d.deal })}</b>
              <span className="muted">{t("brim.unmask.brim", { n: d.brim })}</span>
            </div>
            {Object.entries(d.goblets).map(([id, gob]) => (
              <div key={id} className={`brim-unmask-goblet${d.folded.includes(id) ? " dim" : ""}`}>
                <span className="brim-unmask-who">{nm(id)}</span>
                <span className="brim-unmask-cards">
                  {gob.down.map((v, k) => <BrimCard key={`d${k}`} value={v} width={26} />)}
                  {gob.up.map((v, k) => <BrimCard key={`u${k}`} value={v} width={26} />)}
                </span>
                <span className={`brim-unmask-total${gob.spilled ? " spill" : ""}`}>{signedIsolated(gob.total)}{gob.spilled ? ` · ${t("brim.spilled")}` : ""}</span>
                {d.folded.includes(id) && <span className="brim-tag">{t("brim.unmask.folded")}</span>}
              </div>
            ))}
            <p className="brim-unmask-took">
              {d.winners.length > 1 ? t("brim.unmask.split", { names: d.winners.map(nm).join(t("mh.and")) }) : t("brim.unmask.took", { name: nm(d.winners[0]!), n: d.payouts[d.winners[0]!] ?? d.pot })}
              {!d.showdown && <span className="muted"> · {t("brim.unmask.foldWin")}</span>}
            </p>
          </li>
        ))}
      </ol>
      {unmasking.out.length > 0 && (
        <p className="brim-unmask-out muted">{t("brim.unmask.out", { names: unmasking.out.map((o) => nm(o.guest)).join(t("mh.and")) })}</p>
      )}
      <p className="brim-unmask-why muted">{t(unmasking.why === "ante" ? "brim.unmask.whyAnte" : unmasking.why === "chips" ? "brim.unmask.whyChips" : "brim.unmask.whyLevel")}</p>
      <ul className="brim-unmask-chips" aria-label={t("brim.unmask.chips")}>
        {Object.entries(unmasking.chips).map(([id, chips]) => <li key={id}><b>{nm(id)}</b> {count("mh.chips", chips)}</li>)}
      </ul>
    </div>
  );
}
