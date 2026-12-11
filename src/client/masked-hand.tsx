import { useEffect, useState } from "react";
import { bestHand } from "../engine/masked-hand/hands";
import type { ClientAction, MaskedHandAccusation, MaskedHandUnmasking, MaskedHandView, PublicGuest } from "../shared/types";
import { ACCUSATION_FIRST_NUMBER } from "../shared/types";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";

type Act = (action: ClientAction) => void;

/** Hand ranks, strongest first, as the picker and the Rules card name them. Text, never colour alone. */
const RANKS: { rank: MaskedHandAccusation["rank"]; label: string; short: string }[] = [
  { rank: "four-of-a-kind", label: "Four of a kind", short: "4 of a kind" },
  { rank: "full-house", label: "Full house", short: "Full house" },
  { rank: "straight", label: "Straight", short: "Straight" },
  { rank: "three-of-a-kind", label: "Three of a kind", short: "3 of a kind" },
  { rank: "two-pair", label: "Two pair", short: "Two pair" },
  { rank: "pair", label: "Pair", short: "Pair" },
  { rank: "high-card", label: "High card", short: "High card" },
];

/** "a pair of 10s": an Accusation in words. */
export function accusationText(a: MaskedHandAccusation | null): string {
  if (!a) return "none";
  const label = RANKS.find((r) => r.rank === a.rank)!.label.toLowerCase();
  return a.rank === "straight" ? `${a.number} straight` : a.rank === "high-card" ? `${a.number} high` : `${label}, ${a.number}`;
}

/** A five-card hand in plain words, e.g. "three of a kind, 9" or "full house, 9 over 7". */
export function handText(h: { rank: MaskedHandAccusation["rank"]; numbers: number[] }): string {
  if (h.rank === "full-house" && h.numbers.length >= 2) return `full house, ${h.numbers[0]} over ${h.numbers[1]}`;
  if (h.rank === "two-pair" && h.numbers.length >= 2) return `two pair, ${h.numbers[0]} & ${h.numbers[1]}`;
  return accusationText({ rank: h.rank, number: h.numbers[0] ?? 0 });
}

/** A masquerade playing card: warm paper stock with Bodoni numeral face up, patterned plum/gold face down. */
function Card({ n, hidden = false, small = false, flip = false, label }: { n?: number; hidden?: boolean; small?: boolean; flip?: boolean; label?: string }) {
  return (
    <span
      className={`mh-card${hidden ? " back" : ""}${small ? " sm" : ""}${flip ? " reveal" : ""}`}
      aria-label={label ?? (hidden ? "hidden card" : `card ${n}`)}
    >
      {hidden ? (
        <span className="mh-card-emblem" aria-hidden="true">◆</span>
      ) : (
        <>
          <i className="mh-pip tl" aria-hidden="true">{n}</i>
          <span className="mh-num">{n}</span>
          <i className="mh-pip br" aria-hidden="true">{n}</i>
        </>
      )}
    </span>
  );
}

function Cards({ ns, label, small = false, flip = false }: { ns: number[]; label: string; small?: boolean; flip?: boolean }) {
  return (
    <span className="mh-cards" role="group" aria-label={label}>
      {ns.map((n, i) => <Card key={i} n={n} small={small} flip={flip} />)}
    </span>
  );
}

/** Mini progress bar toward the Safe target in The Masked Table. */
function TargetBar({ chips, target, safe }: { chips: number; target: number; safe: boolean }) {
  const pct = safe ? 100 : Math.max(0, Math.min(100, Math.round((chips / Math.max(1, target)) * 100)));
  return (
    <span className={`mh-target-bar${safe ? " safe" : ""}`} aria-label={`${chips} of ${target} toward safe`}>
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}

/** Quick-bet preset amounts for one-thumb betting, deduplicated and clamped to [least, room]. */
function quickBets(least: number, room: number, pot: number): { label: string; to: number }[] {
  const candidates: { label: string; to: number }[] = [
    { label: "Min", to: least },
    { label: "+2", to: least + 2 },
    { label: "+5", to: least + 5 },
    { label: "Pot", to: Math.max(least, pot) },
    { label: "Cap", to: room },
  ];
  const seen = new Set<number>();
  const out: { label: string; to: number }[] = [];
  for (const c of candidates) {
    const clamped = Math.min(room, Math.max(least, c.to));
    if (seen.has(clamped)) continue;
    seen.add(clamped);
    out.push({ label: clamped === room && c.label !== "Min" ? "Cap" : c.label, to: clamped });
  }
  return out;
}

/** The Masked Hand as you see it: the rival above, the table and pot on the stage, your cards below, and (docked) your bet or Accusation. */
export function MaskedHandScreen({ view, guests, you, act, demo = false }: { view: MaskedHandView; guests: PublicGuest[]; you: string; act: Act; /** The Prelude's example, or an onlooker's: names instead of "You", no controls. */ demo?: boolean }) {
  const me = guests.find((g) => g.id === you) ?? guests[0]!;
  // The other seats, above the stage in seat order: one rival in a Duel, up to five at a Masked Table.
  const others = guests.filter((g) => g.id !== me.id);
  const salon = others.length > 1 || view.target !== null;
  const turnGuest = guests.find((g) => g.id === view.turn?.guest);
  const nm = (g: PublicGuest) => (demo || g.id !== me.id ? g.name : "You");
  const nameById = (id: string) => {
    const g = guests.find((x) => x.id === id);
    return g ? nm(g) : id;
  };
  const myTurn = !demo && view.step === "betting" && view.turn?.guest === me.id;
  const canAccuse = !view.folded.includes(me.id) && !view.safe.includes(me.id) && !view.out.includes(me.id);
  const top = Math.max(0, ...Object.values(view.bets));
  const myBet = view.bets[me.id] ?? 0;
  const owe = Math.max(0, top - myBet);
  const room = view.room;
  // A raise needs a raise left; a first bet needs only room.
  const canBet = room > top && (top === 0 || view.raisesLeft > 0);
  // The round's minimum bet is by how many table cards are up: 1 in the first round, 2 in the second.
  const least = Math.max(top + 1, view.table.length > 2 ? 2 : 1);
  const [to, setTo] = useState<number | null>(null);
  // Reset any unsubmitted bet stepper pick whenever the Deal, betting round, or active turn changes.
  useEffect(() => { setTo(null); }, [view.deal, view.table.length, myTurn]);
  const bet = Math.min(room, Math.max(least, to ?? least));
  // Live hand helper once at least 5 cards are visible (2 hidden + 3 or 4 table).
  const myHand = view.mine.length >= 2 && view.table.length >= 3 ? bestHand(view.mine, view.table) : null;
  const showdownGuests = view.accusations ? guests.filter((g) => g.id in view.accusations!) : [];
  const showdownSummary = view.showdown
    ? view.showdown.winners.length > 1
      ? `${view.showdown.winners.map(nameById).join(" & ")} split the pot of ${view.showdown.pot}`
      : view.showdown.winners[0]
        ? `${nameById(view.showdown.winners[0])} ${!demo && view.showdown.winners[0] === me.id ? "take" : "takes"} the pot of ${view.showdown.pot}`
        : null
    : null;

  const opponentSeat = (g: PublicGuest) => {
    const isSafe = view.safe.includes(g.id);
    const isOut = view.out.includes(g.id);
    const isFolded = view.folded.includes(g.id);
    const isTurn = view.turn?.guest === g.id;
    const isWinner = view.showdown?.winners.includes(g.id) === true;
    const hand = view.showdown?.hands[g.id];
    const handAccused = view.accused?.[g.id] === true;
    const chips = view.stacks[g.id] ?? 0;
    const gBet = view.bets[g.id] ?? 0;
    const cards = !isSafe && !isOut && (
      view.shown
        ? (view.shown[g.id] ? <Cards ns={view.shown[g.id]!} small flip label={`${g.name}'s hidden cards`} /> : null)
        : view.step !== "ended" && !isFolded
          ? <span className="mh-cards" aria-label={`${g.name}'s hidden cards`}><Card hidden small /><Card hidden small /></span>
          : null
    );
    return (
      <div
        key={g.id}
        className={`mh-seat${isTurn ? " turn" : ""}${isWinner ? " winner" : ""}${handAccused ? " accused" : ""}${isSafe ? " safe" : ""}${isOut || isFolded ? " dim" : ""}`}
        aria-label={`${g.name}'s seat`}
      >
        <div className="mh-seat-main">
          <div className="mh-seat-id">
            <MaskIcon mask={g.mask} size={salon ? 24 : 28} />
            <div className="mh-seat-meta">
              <div className="mh-seat-name">
                <b>{nm(g)}</b>
                {isTurn && <span className="mh-pill gold">to act</span>}
                {isWinner && <span className="mh-pill gold">★ won</span>}
                {isSafe && <span className="mh-pill emerald">safe ★</span>}
                {isOut && <span className="mh-pill muted">out</span>}
                {isFolded && <span className="mh-pill muted">folded</span>}
                {g.disconnected && <span className="mh-pill muted">absent</span>}
              </div>
              <div className="mh-seat-chips">
                <span>{chips} chips</span>
                {gBet > 0 && <span className="mh-bet-chip">bet {gBet}</span>}
              </div>
            </div>
          </div>
          {cards}
        </div>
        {view.target !== null && !isOut && <TargetBar chips={chips} target={view.target} safe={isSafe} />}
        {hand && (
          <div className="mh-seat-hand">
            <span>{handText(hand)}</span>
            {handAccused && <span className="mh-stamp">ACCUSED ✕</span>}
          </div>
        )}
      </div>
    );
  };

  const mySafe = view.safe.includes(me.id);
  const myOut = view.out.includes(me.id);
  const myFolded = view.folded.includes(me.id);
  const myWinner = view.showdown?.winners.includes(me.id) === true;
  const myAccused = view.accused?.[me.id] === true;
  const myChips = view.stacks[me.id] ?? 0;
  const myShowdownHand = view.showdown?.hands[me.id] ?? myHand;
  const presets = canBet ? quickBets(least, room, view.pot) : [];

  return (
    <div className="fit mh-fit" aria-label={`Deal ${view.deal} of ${view.deals}`}>
      {demo && <div className="mh-head serif">Deal {view.deal} of {view.deals}</div>}
      <div className={`mh-others${others.length >= 4 ? " dense" : others.length >= 2 ? " multi" : ""}`} role="group" aria-label="The other guests, in seat order">
        {others.map(opponentSeat)}
      </div>
      <div className="mh-stage" aria-label="The table">
        <div className="mh-pot-row">
          <span className="mh-pot-label">Pot</span>
          <b className="mh-pot-num serif">{view.pot}</b>
        </div>
        <div className="mh-meta">
          {view.target !== null && <span className="mh-meta-pill">Target {view.target}</span>}
          {view.room > 0 && <span className="mh-meta-pill">Cap {view.room}</span>}
          {top > 0 && view.step === "betting" && <span className="mh-meta-pill">{view.raisesLeft} {view.raisesLeft === 1 ? "raise" : "raises"} left</span>}
        </div>
        <span className="mh-cards mh-table-cards" role="group" aria-label="Table cards">
          {view.table.map((n, i) => <Card key={`${view.deal}-${i}`} n={n} flip={i >= 2} />)}
          {Array.from({ length: Math.max(0, 4 - view.table.length) }, (_, i) => <Card key={`b${i}`} hidden label="table card not yet turned" />)}
        </span>
        {showdownSummary && <p className="mh-winner" role="status">{showdownSummary}</p>}
        {view.accusations && showdownGuests.length > 0 && (
          <ul className="mh-accusations" aria-label="Accusations">
            {showdownGuests.map((g) => {
              const acc = view.accusations![g.id] ?? null;
              const hit = view.accusationHits?.[g.id] === true;
              return (
                <li key={g.id} className={hit ? "hit" : undefined}>
                  <b>{nm(g)}</b> accused {accusationText(acc)}
                  {acc ? (hit ? <span className="mh-hit"> · HIT ✓</span> : <span className="muted"> · missed</span>) : ""}
                </li>
              );
            })}
          </ul>
        )}
        {view.announced && (
          <div className="mh-announced" role="status">
            {view.announced.safe.length > 0 && (
              <p><b>{view.announced.safe.map(nameById).join(" & ")}</b> {view.announced.safe.length > 1 ? "are safe ★" : "is safe ★"} · surplus gifted to the table</p>
            )}
            {view.announced.out.length > 0 && (
              <p><b>{view.announced.out.map(nameById).join(" & ")}</b> {view.announced.out.length > 1 ? "are out" : "is out"}</p>
            )}
          </div>
        )}
        {view.ready && view.step === "accusing" && <p className="mh-ready" role="status">{view.ready.ready} of {view.ready.of} ready</p>}
      </div>
      <div className={`mh-me${myTurn ? " turn" : ""}${myWinner ? " winner" : ""}${myAccused ? " accused" : ""}${mySafe ? " safe" : ""}${myOut || myFolded ? " dim" : ""}`} aria-label={`${me.name}'s seat`}>
        <div className="mh-me-top">
          <div className="mh-seat-id">
            <MaskIcon mask={me.mask} size={30} />
            <div className="mh-seat-meta">
              <div className="mh-seat-name">
                <b>{nm(me)}</b>
                {myTurn && <span className="mh-pill gold">your turn</span>}
                {myWinner && <span className="mh-pill gold">★ won</span>}
                {mySafe && <span className="mh-pill emerald">safe ★</span>}
                {myOut && <span className="mh-pill muted">out</span>}
                {myFolded && <span className="mh-pill muted">folded</span>}
                {myAccused && <span className="mh-stamp">ACCUSED ✕</span>}
              </div>
              <div className="mh-seat-chips">
                <span>{myChips} chips</span>
                {myBet > 0 && <span className="mh-bet-chip">bet {myBet}</span>}
              </div>
            </div>
          </div>
          {view.step !== "ended" && view.mine.length > 0 && <Cards ns={view.mine} label="Your hidden cards" />}
        </div>
        {view.target !== null && !myOut && <TargetBar chips={myChips} target={view.target} safe={mySafe} />}
        {myShowdownHand && !myFolded && !mySafe && !myOut && (
          <div className="mh-hand-badge" aria-label="Your best hand">
            <span className="muted">{demo ? `${me.name}'s hand` : "Your hand"}:</span> <b>{handText(myShowdownHand)}</b>
          </div>
        )}
      </div>
      {!demo && myTurn && (
        <DockSlot>
          <div className="mh-bet-dock">
            {canBet && (
              <div className="mh-bet-presets">
                <div className="mh-presets-row" role="group" aria-label="Quick bet amounts">
                  {presets.map((p) => (
                    <button key={p.to} type="button" className={`mh-preset${bet === p.to ? " active" : ""}`} onClick={() => setTo(p.to)}>{p.label}</button>
                  ))}
                </div>
                <span className="mh-stepper" role="group" aria-label="Bet to">
                  <button type="button" aria-label="Less" disabled={bet <= least} onClick={() => setTo(bet - 1)}>−</button>
                  <output aria-live="polite">{bet}</output>
                  <button type="button" aria-label="More" disabled={bet >= room} onClick={() => setTo(bet + 1)}>+</button>
                </span>
              </div>
            )}
            <div className="mh-bet-actions">
              <button type="button" className="destructive" onClick={() => act({ type: "fold" })}>Fold</button>
              {owe > 0 && <button type="button" className="secondary" onClick={() => act({ type: "call" })}>Call {owe}</button>}
              {canBet && <button type="button" className="primary" onClick={() => { act({ type: "bet", to: bet }); setTo(null); }}>{top > 0 ? `Raise to ${bet}` : `Bet ${bet}`}</button>}
            </div>
          </div>
        </DockSlot>
      )}
      {!demo && view.step === "betting" && !myTurn && !mySafe && !myOut && <p className="mh-wait" role="status">Waiting for {turnGuest?.name ?? "the table"}…</p>}
      {!demo && view.step === "accusing" && canAccuse && <DockSlot><AccusationPicker sealed={view.sealed} myHand={myHand} act={act} /></DockSlot>}
      {!demo && view.step === "accusing" && !canAccuse && (
        <p className="mh-wait" role="status">
          {mySafe ? "You are safe — watching Accusations…" : myOut ? "You are out — watching Accusations…" : "You folded — waiting for Accusations…"}
        </p>
      )}
    </div>
  );
}

/** Custom masquerade Accusation picker: rank pills + 1–10 number tiles, with a self-accusation warning. */
function AccusationPicker({ sealed, myHand, act }: { sealed: boolean; myHand: { rank: MaskedHandAccusation["rank"]; numbers: number[] } | null; act: Act }) {
  const [rank, setRank] = useState<MaskedHandAccusation["rank"]>("pair");
  const first = ACCUSATION_FIRST_NUMBER[rank];
  const [number, setNumber] = useState(10);
  const n = Math.max(first, number);
  const hitsOwn = myHand !== null && myHand.rank === rank && myHand.numbers[0] === n;
  if (sealed) return <p className="mh-sealed" role="status">Your Accusation is sealed.</p>;
  const chosen: MaskedHandAccusation = { rank, number: n };
  return (
    <div className="mh-accuse-dock">
      <div className="mh-rank-pills" role="radiogroup" aria-label="Hand rank">
        {RANKS.map((r) => (
          <button
            key={r.rank}
            type="button"
            role="radio"
            aria-checked={rank === r.rank}
            className={`mh-rank-pill${rank === r.rank ? " active" : ""}`}
            onClick={() => setRank(r.rank)}
          >{r.short}</button>
        ))}
      </div>
      <div className="mh-num-tiles" role="radiogroup" aria-label="Number">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => {
          const disabled = v < first;
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={n === v}
              disabled={disabled}
              className={`mh-num-tile${n === v ? " active" : ""}`}
              onClick={() => setNumber(v)}
            >{v}</button>
          );
        })}
      </div>
      {hitsOwn && <p className="mh-self-warn" role="alert">⚠ Matches your own hand — it would fall to last!</p>}
      <div className="mh-accuse-actions">
        <button type="button" className="secondary" onClick={() => act({ type: "accuse", accusation: null })}>Pass</button>
        <button type="button" className="primary" onClick={() => act({ type: "accuse", accusation: chosen })}>Accuse: {accusationText(chosen)}</button>
      </div>
    </div>
  );
}

/** The unmasking: every Deal's cards, folded hands included, its Accusations and who took each pot. */
export function MaskedHandUnmasked({ unmasking, guests, you, demo, table = false }: { unmasking: MaskedHandUnmasking; guests: PublicGuest[]; you: string; demo: boolean; /** A Masked Table: the Ranking above says how it ended, so no Duel verdict. */ table?: boolean }) {
  const nm = (g: PublicGuest) => (demo || g.id !== you ? g.name : "You");
  const nameById = (id: string) => {
    const g = guests.find((x) => x.id === id);
    return g ? nm(g) : id;
  };
  const why = unmasking.why === "ante" ? "Decided: a guest couldn't pay the ante" : unmasking.why === "chips" ? "Decided by chips after the last Deal" : "Chips level: a tie, played again";
  return (
    <div className="mh-unmask">
      <p className="mh-why" role="status">{table ? "Chips at the end" : why} · {guests.map((g) => `${nm(g)} ${unmasking.chips[g.id] ?? 0}`).join(" · ")}</p>
      <ol className="mh-unmask-list">
        {unmasking.deals.map((d) => {
          const dealt = guests.filter((g) => (d.hidden[g.id]?.length ?? 0) > 0);
          const events = [
            ...(d.safe ?? []).map((id) => `${nameById(id)} safe ★`),
            ...(d.out ?? []).map((id) => `${nameById(id)} out`),
            ...(d.gifts ?? []).map((gf) => `${nameById(gf.from)} gifted ${gf.chips}`),
          ];
          return (
            <li key={d.deal} className="mh-unmask-deal">
              <div className="mh-unmask-top">
                <b className="serif">Deal {d.deal}</b>
                <span className="mh-pill gold">{d.winners.length > 1 ? `Split (${d.winners.map(nameById).join(" & ")})` : `${nameById(d.winners[0]!)} took`} · {d.pot}</span>
              </div>
              <div className="mh-unmask-table">
                <span className="small muted">Table</span>
                <Cards ns={d.table} small label="table cards" />
              </div>
              <div className="mh-unmask-guests">
                {dealt.map((g) => {
                  const acc = d.accusations[g.id] ?? null;
                  return (
                    <div key={g.id} className="mh-unmask-guest">
                      <span className="mh-unmask-name">{nm(g)}</span>
                      <Cards ns={d.hidden[g.id] ?? []} small label={`${g.name}'s hidden cards`} />
                      <span className="small">
                        {d.folded.includes(g.id) && <span className="muted">folded</span>}
                        {acc && <>accused {accusationText(acc)}{acc.hit ? <span className="mh-hit"> · hit ✓</span> : <span className="muted"> · missed</span>}</>}
                      </span>
                    </div>
                  );
                })}
              </div>
              {events.length > 0 && <div className="mh-unmask-events small muted">{events.join(" · ")}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
