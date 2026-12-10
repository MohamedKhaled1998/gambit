import { useState } from "react";
import type { ClientAction, MaskedHandAccusation, MaskedHandUnmasking, MaskedHandView, PublicGuest } from "../shared/types";
import { ACCUSATION_FIRST_NUMBER } from "../shared/types";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";

type Act = (action: ClientAction) => void;

/** Hand ranks, strongest first, as the picker and the Rules card name them. Text, never colour alone. */
const RANKS: { rank: MaskedHandAccusation["rank"]; label: string }[] = [
  { rank: "four-of-a-kind", label: "Four of a kind" },
  { rank: "full-house", label: "Full house" },
  { rank: "straight", label: "Straight" },
  { rank: "three-of-a-kind", label: "Three of a kind" },
  { rank: "two-pair", label: "Two pair" },
  { rank: "pair", label: "Pair" },
  { rank: "high-card", label: "High card" },
];

/** "a pair of 10s": an Accusation in words. */
export function accusationText(a: MaskedHandAccusation | null): string {
  if (!a) return "none";
  const label = RANKS.find((r) => r.rank === a.rank)!.label.toLowerCase();
  return a.rank === "straight" ? `${a.number} straight` : a.rank === "high-card" ? `${a.number} high` : `${label}, ${a.number}`;
}

/** A card: its number is the whole of it, so it never depends on hue. */
function Card({ n, hidden = false, label }: { n?: number; hidden?: boolean; label?: string }) {
  return <span className={`mh-card${hidden ? " back" : ""}`} aria-label={label ?? (hidden ? "hidden card" : `card ${n}`)}>{hidden ? "?" : n}</span>;
}

function Cards({ ns, label }: { ns: number[]; label: string }) {
  return <span className="mh-cards" role="group" aria-label={label}>{ns.map((n, i) => <Card key={i} n={n} />)}</span>;
}

/** The Masked Hand as you see it: the rival above, the table and pot on the stage, your cards below, and (docked) your bet or Accusation. */
export function MaskedHandScreen({ view, guests, you, act, demo = false }: { view: MaskedHandView; guests: PublicGuest[]; you: string; act: Act; /** The Prelude's example, or an onlooker's: names instead of "You", no controls. */ demo?: boolean }) {
  const me = guests.find((g) => g.id === you) ?? guests[0]!;
  // The other seats, above the stage in seat order: one rival in a Duel, up to five at a Masked Table.
  const others = guests.filter((g) => g.id !== me.id);
  const turnGuest = guests.find((g) => g.id === view.turn?.guest);
  const nm = (g: PublicGuest) => (demo || g.id !== me.id ? g.name : "You");
  const myTurn = !demo && view.step === "betting" && view.turn?.guest === me.id;
  const top = Math.max(0, ...Object.values(view.bets));
  const myBet = view.bets[me.id] ?? 0;
  const owe = Math.max(0, top - myBet);
  const room = view.room;
  // A raise needs a raise left; a first bet needs only room.
  const canBet = room > top && (top === 0 || view.raisesLeft > 0);
  // The round's minimum bet is by how many table cards are up: 1 in the first round, 2 in the second.
  const least = Math.max(top + 1, view.table.length > 2 ? 2 : 1);
  const [to, setTo] = useState<number | null>(null);
  const bet = Math.min(room, Math.max(least, to ?? least));
  const seat = (g: PublicGuest, below: boolean) => (
    <div className={`mh-seat${view.turn?.guest === g.id ? " turn" : ""}`} aria-label={`${g.name}'s seat`}>
      <MaskIcon mask={g.mask} size={28} /> <b>{nm(g)}</b>
      <span> · {view.stacks[g.id] ?? 0} chips</span>
      {view.safe.includes(g.id) && <span className="mh-tag"> · safe</span>}
      {view.out.includes(g.id) && <span className="mh-tag"> · out</span>}
      {g.disconnected && <span className="mh-tag"> · absent</span>}
      {view.folded.includes(g.id) && <span className="mh-tag"> · folded</span>}
      {view.turn?.guest === g.id && <span className="mh-tag"> · to act</span>}
      {(view.bets[g.id] ?? 0) > 0 && <span> · bet {view.bets[g.id]}</span>}
      {!below && !view.safe.includes(g.id) && !view.out.includes(g.id) && (view.shown ? <Cards ns={view.shown[g.id] ?? []} label={`${g.name}'s hidden cards`} /> : view.step !== "ended" ? <span className="mh-cards" aria-label={`${g.name}'s hidden cards`}><Card hidden /><Card hidden /></span> : null)}
    </div>
  );

  return (
    <div className="fit mh-fit" aria-label={`Deal ${view.deal} of ${view.deals}`}>
      <div className="mh-head serif">Deal {view.deal} of {view.deals}</div>
      <div className="mh-others" role="group" aria-label="The other guests, in seat order">{others.map((g) => <div key={g.id}>{seat(g, false)}</div>)}</div>
      <div className="mh-stage" aria-label="The table">
        <p className="mh-pot">Pot <b>{view.pot}</b>{view.target !== null && <span> · target {view.target}</span>}{view.room > 0 && <span> · cap {view.room}</span>}{top > 0 && view.step === "betting" && <span> · {view.raisesLeft} raises left</span>}</p>
        <span className="mh-cards" role="group" aria-label="Table cards">
          {view.table.map((n, i) => <Card key={i} n={n} />)}
          {Array.from({ length: Math.max(0, 4 - view.table.length) }, (_, i) => <Card key={`b${i}`} hidden label="table card not yet turned" />)}
        </span>
        {view.accusations && (
          <ul className="mh-accusations" aria-label="Accusations">
            {guests.map((g) => (
              <li key={g.id}>{nm(g)} accused {accusationText(view.accusations![g.id] ?? null)}{view.accused?.[g.id] ? " ✕ hit: falls to last" : view.accusations![g.id] ? " · missed" : ""}</li>
            ))}
          </ul>
        )}
        {view.announced && (
          <p className="mh-ready" role="status">
            {[...view.announced.safe.map((id) => `${guests.find((g) => g.id === id)?.name ?? id} is safe`), ...view.announced.out.map((id) => `${guests.find((g) => g.id === id)?.name ?? id} is out`)].join(" · ")}
          </p>
        )}
        {view.ready && view.step === "accusing" && <p className="mh-ready" role="status">{view.ready.ready} of {view.ready.of} ready</p>}
      </div>
      {seat(me, true)}
      {view.step !== "ended" && view.mine.length > 0 && <Cards ns={view.mine} label="Your hidden cards" />}
      {!demo && myTurn && (
        <DockSlot>
          <div className="mh-bet">
            <button onClick={() => act({ type: "fold" })}>Fold</button>
            {owe > 0 && <button onClick={() => act({ type: "call" })}>Call {owe}</button>}
            {canBet && (
              <span className="mh-stepper" role="group" aria-label="Bet to">
                <button aria-label="Less" disabled={bet <= least} onClick={() => setTo(bet - 1)}>−</button>
                <output aria-live="polite">{bet}</output>
                <button aria-label="More" disabled={bet >= room} onClick={() => setTo(bet + 1)}>+</button>
              </span>
            )}
            {canBet && <button className="primary" onClick={() => { act({ type: "bet", to: bet }); setTo(null); }}>{top > 0 ? `Raise to ${bet}` : `Bet ${bet}`}</button>}
          </div>
        </DockSlot>
      )}
      {!demo && view.step === "betting" && !myTurn && !view.safe.includes(me.id) && !view.out.includes(me.id) && <p className="mh-wait" role="status">Waiting for {turnGuest?.name ?? "the table"}…</p>}
      {!demo && view.step === "accusing" && <DockSlot><AccusationPicker sealed={view.sealed} act={act} /></DockSlot>}
    </div>
  );
}

/** The Accusation picker: only hands that can exist, a rank then a number, sealed once sent. */
function AccusationPicker({ sealed, act }: { sealed: boolean; act: Act }) {
  const [rank, setRank] = useState<MaskedHandAccusation["rank"]>("pair");
  const first = ACCUSATION_FIRST_NUMBER[rank];
  const [number, setNumber] = useState(10);
  const n = Math.max(first, number);
  if (sealed) return <p className="mh-sealed" role="status">Your Accusation is sealed.</p>;
  return (
    <div className="mh-accuse">
      <select aria-label="Hand rank" value={rank} onChange={(e) => setRank(e.target.value as MaskedHandAccusation["rank"])}>
        {RANKS.map((r) => <option key={r.rank} value={r.rank}>{r.label}</option>)}
      </select>
      <select aria-label="Number" value={n} onChange={(e) => setNumber(Number(e.target.value))}>
        {Array.from({ length: 10 - first + 1 }, (_, i) => first + i).map((v) => <option key={v} value={v}>{v}</option>)}
      </select>
      <button className="primary" onClick={() => act({ type: "accuse", accusation: { rank, number: n } })}>Accuse</button>
      <button onClick={() => act({ type: "accuse", accusation: null })}>No Accusation</button>
    </div>
  );
}

/** The unmasking: every Deal's cards, folded hands included, its Accusations and who took each pot. */
export function MaskedHandUnmasked({ unmasking, guests, you, demo, table = false }: { unmasking: MaskedHandUnmasking; guests: PublicGuest[]; you: string; demo: boolean; /** A Masked Table: the Ranking above says how it ended, so no Duel verdict. */ table?: boolean }) {
  const nm = (g: PublicGuest) => (demo || g.id !== you ? g.name : "You");
  const why = unmasking.why === "ante" ? "Decided: a guest couldn't pay the ante" : unmasking.why === "chips" ? "Decided by chips after the last Deal" : "Chips level: a tie, played again";
  return (
    <div className="mh-unmask">
      <p className="mh-why" role="status">{table ? "Chips at the end" : why} · {guests.map((g) => `${nm(g)} ${unmasking.chips[g.id] ?? 0}`).join(" · ")}</p>
      <ol>
        {unmasking.deals.map((d) => (
          <li key={d.deal}>
            <b>Deal {d.deal}</b> · table <Cards ns={d.table} label="table cards" />
            {guests.map((g) => (
              <div key={g.id}>
                {nm(g)} <Cards ns={d.hidden[g.id] ?? []} label={`${g.name}'s hidden cards`} />
                {d.folded.includes(g.id) && " folded"}
                {d.accusations[g.id] && <> · accused {accusationText(d.accusations[g.id] ?? null)}{d.accusations[g.id]!.hit ? " ✕ hit" : " · missed"}</>}
              </div>
            ))}
            <div>{d.winners.length > 1 ? "Split" : `${nm(guests.find((g) => g.id === d.winners[0])!)} took`} the pot of {d.pot}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
