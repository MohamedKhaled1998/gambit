import { useEffect, useState } from "react";
import { bestHand } from "../engine/masked-hand/hands";
import type { ClientAction, MaskedHandAccusation, MaskedHandUnmasking, MaskedHandView, PublicGuest } from "../shared/types";
import { ACCUSATION_FIRST_NUMBER } from "../shared/types";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";
import { useI18n, type I18n } from "./i18n";

type Act = (action: ClientAction) => void;

/** Hand ranks, strongest first, as the picker and the Rules card name them. Text, never colour alone. */
const RANKS: MaskedHandAccusation["rank"][] = ["four-of-a-kind", "full-house", "straight", "three-of-a-kind", "two-pair", "pair", "high-card"];

/** "a pair of 10s": an Accusation in words. */
export function accusationText(a: MaskedHandAccusation | null, { t }: Pick<I18n, "t">): string {
  if (!a) return t("mh.accuseNone");
  return a.rank === "straight" ? t("mh.accuseStraight", { n: a.number }) : a.rank === "high-card" ? t("mh.accuseHigh", { n: a.number }) : t("mh.accuseRank", { rank: t(`mh.hand.${a.rank}`).toLowerCase(), n: a.number });
}

/** A five-card hand in plain words, e.g. "three of a kind, 9" or "full house, 9 over 7". */
export function handText(h: { rank: MaskedHandAccusation["rank"]; numbers: number[] }, i18n: Pick<I18n, "t">): string {
  if (h.rank === "full-house" && h.numbers.length >= 2) return i18n.t("mh.handFullHouse", { a: h.numbers[0]!, b: h.numbers[1]! });
  if (h.rank === "two-pair" && h.numbers.length >= 2) return i18n.t("mh.handTwoPair", { a: h.numbers[0]!, b: h.numbers[1]! });
  return accusationText({ rank: h.rank, number: h.numbers[0] ?? 0 }, i18n);
}

/** A masquerade playing card: warm paper stock with Bodoni numeral face up, patterned plum/gold face down. */
function Card({ n, hidden = false, small = false, flip = false, label }: { n?: number; hidden?: boolean; small?: boolean; flip?: boolean; label?: string }) {
  const { t } = useI18n();
  return (
    <span
      className={`mh-card${hidden ? " back" : ""}${small ? " sm" : ""}${flip ? " reveal" : ""}`}
      aria-label={label ?? (hidden ? t("mh.hiddenCard") : t("mh.card", { n: n! }))}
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
  const { t } = useI18n();
  const pct = safe ? 100 : Math.max(0, Math.min(100, Math.round((chips / Math.max(1, target)) * 100)));
  return (
    <span className={`mh-target-bar${safe ? " safe" : ""}`} aria-label={t("mh.towardSafe", { chips, target })}>
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}

/** Quick-bet preset amounts for one-thumb betting, deduplicated and clamped to [least, room]. */
type QuickLabel = "min" | "+2" | "+5" | "pot" | "cap";
function quickBets(least: number, room: number, pot: number): { label: QuickLabel; to: number }[] {
  const candidates: { label: QuickLabel; to: number }[] = [
    { label: "min", to: least },
    { label: "+2", to: least + 2 },
    { label: "+5", to: least + 5 },
    { label: "pot", to: Math.max(least, pot) },
    { label: "cap", to: room },
  ];
  const seen = new Set<number>();
  const out: { label: QuickLabel; to: number }[] = [];
  for (const c of candidates) {
    const clamped = Math.min(room, Math.max(least, c.to));
    if (seen.has(clamped)) continue;
    seen.add(clamped);
    out.push({ label: clamped === room && c.label !== "min" ? "cap" : c.label, to: clamped });
  }
  return out;
}

/** The Masked Hand as you see it: the rival above, the table and pot on the stage, your cards below, and (docked) your bet or Accusation. */
export function MaskedHandScreen({ view, guests, you, act, demo = false }: { view: MaskedHandView; guests: PublicGuest[]; you: string; act: Act; /** An onlooker's view: names instead of "You", no controls. */ demo?: boolean }) {
  const i18n = useI18n();
  const { t, n: count, rich } = i18n;
  const me = guests.find((g) => g.id === you) ?? guests[0]!;
  // The other seats, above the stage in seat order: one rival in a Duel, up to five at a Masked Table.
  const others = guests.filter((g) => g.id !== me.id);
  const salon = others.length > 1 || view.target !== null;
  const turnGuest = guests.find((g) => g.id === view.turn?.guest);
  const nm = (g: PublicGuest) => (demo || g.id !== me.id ? g.name : t("common.you"));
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
      ? t("mh.split", { names: view.showdown.winners.map(nameById).join(t("mh.and")), pot: view.showdown.pot })
      : view.showdown.winners[0]
        ? (!demo && view.showdown.winners[0] === me.id ? t("mh.takeYou", { pot: view.showdown.pot }) : t("mh.takes", { name: nameById(view.showdown.winners[0]), pot: view.showdown.pot }))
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
        ? (view.shown[g.id] ? <Cards ns={view.shown[g.id]!} small flip label={t("mh.hiddenCardsOf", { name: g.name })} /> : null)
        : view.step !== "ended" && !isFolded
          ? <span className="mh-cards" aria-label={t("mh.hiddenCardsOf", { name: g.name })}><Card hidden small /><Card hidden small /></span>
          : null
    );
    return (
      <div
        key={g.id}
        className={`mh-seat${isTurn ? " turn" : ""}${isWinner ? " winner" : ""}${handAccused ? " accused" : ""}${isSafe ? " safe" : ""}${isOut || isFolded ? " dim" : ""}`}
        aria-label={t("mh.seatOf", { name: g.name })}
      >
        <div className="mh-seat-main">
          <div className="mh-seat-id">
            <MaskIcon mask={g.mask} size={salon ? 24 : 28} />
            <div className="mh-seat-meta">
              <div className="mh-seat-name">
                <b>{nm(g)}</b>
                {isTurn && <span className="mh-pill gold">{t("mh.toAct")}</span>}
                {isWinner && <span className="mh-pill gold">{t("mh.won")}</span>}
                {isSafe && <span className="mh-pill emerald">{t("mh.safe")}</span>}
                {isOut && <span className="mh-pill muted">{t("mh.out")}</span>}
                {isFolded && <span className="mh-pill muted">{t("mh.folded")}</span>}
                {g.disconnected && <span className="mh-pill muted">{t("mh.absent")}</span>}
              </div>
              <div className="mh-seat-chips">
                <span>{count("mh.chips", chips)}</span>
                {gBet > 0 && <span className="mh-bet-chip">{t("mh.bet", { n: gBet })}</span>}
              </div>
            </div>
          </div>
          {cards}
        </div>
        {view.target !== null && !isOut && <TargetBar chips={chips} target={view.target} safe={isSafe} />}
        {hand && (
          <div className="mh-seat-hand">
            <span>{handText(hand, i18n)}</span>
            {handAccused && <span className="mh-stamp">{t("mh.accused")}</span>}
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
    <div className="fit mh-fit" aria-label={t("mh.dealAria", { deal: view.deal, deals: view.deals })}>
      {demo && <div className="mh-head serif">{t("mh.dealAria", { deal: view.deal, deals: view.deals })}</div>}
      <div className={`mh-others${others.length >= 4 ? " dense" : others.length >= 2 ? " multi" : ""}`} role="group" aria-label={t("mh.othersAria")}>
        {others.map(opponentSeat)}
      </div>
      <div className="mh-stage" aria-label={t("mh.tableAria")}>
        <div className="mh-pot-row">
          <span className="mh-pot-label">{t("mh.pot")}</span>
          <b className="mh-pot-num serif">{view.pot}</b>
        </div>
        <div className="mh-meta">
          {view.target !== null && <span className="mh-meta-pill">{t("mh.target", { n: view.target })}</span>}
          {view.room > 0 && <span className="mh-meta-pill">{t("mh.cap", { n: view.room })}</span>}
          {top > 0 && view.step === "betting" && <span className="mh-meta-pill">{count("mh.raisesLeft", view.raisesLeft)}</span>}
        </div>
        <span className="mh-cards mh-table-cards" role="group" aria-label={t("mh.tableCards")}>
          {view.table.map((n, i) => <Card key={`${view.deal}-${i}`} n={n} flip={i >= 2} />)}
          {Array.from({ length: Math.max(0, 4 - view.table.length) }, (_, i) => <Card key={`b${i}`} hidden label={t("mh.cardNotTurned")} />)}
        </span>
        {showdownSummary && <p className="mh-winner" role="status">{showdownSummary}</p>}
        {view.accusations && showdownGuests.length > 0 && (
          <ul className="mh-accusations" aria-label={t("mh.accusationsAria")}>
            {showdownGuests.map((g) => {
              const acc = view.accusations![g.id] ?? null;
              const hit = view.accusationHits?.[g.id] === true;
              return (
                <li key={g.id} className={hit ? "hit" : undefined}>
                  {rich("mh.accusedLine", { name: nm(g), what: accusationText(acc, i18n) })}
                  {acc ? (hit ? <span className="mh-hit">{t("mh.hit")}</span> : <span className="muted">{t("mh.missed")}</span>) : ""}
                </li>
              );
            })}
          </ul>
        )}
        {view.announced && (
          <div className="mh-announced" role="status">
            {view.announced.safe.length > 0 && (
              <p>{rich(view.announced.safe.length > 1 ? "mh.areSafe" : "mh.isSafe", { names: view.announced.safe.map(nameById).join(t("mh.and")) })}</p>
            )}
            {view.announced.out.length > 0 && (
              <p>{rich(view.announced.out.length > 1 ? "mh.areOut" : "mh.isOut", { names: view.announced.out.map(nameById).join(t("mh.and")) })}</p>
            )}
          </div>
        )}
        {view.ready && view.step === "accusing" && <p className="mh-ready" role="status">{t("mh.readyCount", { ready: view.ready.ready, of: view.ready.of })}</p>}
      </div>
      <div className={`mh-me${myTurn ? " turn" : ""}${myWinner ? " winner" : ""}${myAccused ? " accused" : ""}${mySafe ? " safe" : ""}${myOut || myFolded ? " dim" : ""}`} aria-label={t("mh.seatOf", { name: me.name })}>
        <div className="mh-me-top">
          <div className="mh-seat-id">
            <MaskIcon mask={me.mask} size={30} />
            <div className="mh-seat-meta">
              <div className="mh-seat-name">
                <b>{nm(me)}</b>
                {myTurn && <span className="mh-pill gold">{t("mh.yourTurn")}</span>}
                {myWinner && <span className="mh-pill gold">{t("mh.won")}</span>}
                {mySafe && <span className="mh-pill emerald">{t("mh.safe")}</span>}
                {myOut && <span className="mh-pill muted">{t("mh.out")}</span>}
                {myFolded && <span className="mh-pill muted">{t("mh.folded")}</span>}
                {myAccused && <span className="mh-stamp">{t("mh.accused")}</span>}
              </div>
              <div className="mh-seat-chips">
                <span>{count("mh.chips", myChips)}</span>
                {myBet > 0 && <span className="mh-bet-chip">{t("mh.bet", { n: myBet })}</span>}
              </div>
            </div>
          </div>
          {view.step !== "ended" && view.mine.length > 0 && <Cards ns={view.mine} label={t("mh.yourHiddenCards")} />}
        </div>
        {view.target !== null && !myOut && <TargetBar chips={myChips} target={view.target} safe={mySafe} />}
        {myShowdownHand && !myFolded && !mySafe && !myOut && (
          <div className="mh-hand-badge" aria-label={t("mh.bestHandAria")}>
            <span className="muted">{demo ? t("mh.handOf", { name: me.name }) : t("mh.yourHand")}:</span> <b>{handText(myShowdownHand, i18n)}</b>
          </div>
        )}
      </div>
      {!demo && myTurn && (
        <DockSlot>
          <div className="mh-bet-dock">
            {canBet && (
              <div className="mh-bet-presets">
                <div className="mh-presets-row" role="group" aria-label={t("mh.quickBetAria")}>
                  {presets.map((p) => (
                    <button key={p.to} type="button" className={`mh-preset${bet === p.to ? " active" : ""}`} onClick={() => setTo(p.to)}>{p.label === "min" ? t("mh.quickMin") : p.label === "pot" ? t("mh.quickPot") : p.label === "cap" ? t("mh.quickCap") : p.label}</button>
                  ))}
                </div>
                <span className="mh-stepper" role="group" aria-label={t("mh.betTo")} dir="ltr">
                  <button type="button" aria-label={t("mh.less")} disabled={bet <= least} onClick={() => setTo(bet - 1)}>−</button>
                  <output aria-live="polite">{bet}</output>
                  <button type="button" aria-label={t("mh.more")} disabled={bet >= room} onClick={() => setTo(bet + 1)}>+</button>
                </span>
              </div>
            )}
            <div className="mh-bet-actions">
              <button type="button" className="destructive" onClick={() => act({ type: "fold" })}>{t("mh.fold")}</button>
              {owe > 0 && <button type="button" className="secondary" onClick={() => act({ type: "call" })}>{t("mh.call", { n: owe })}</button>}
              {canBet && <button type="button" className="primary" onClick={() => { act({ type: "bet", to: bet }); setTo(null); }}>{top > 0 ? t("mh.raiseTo", { n: bet }) : t("mh.betN", { n: bet })}</button>}
            </div>
          </div>
        </DockSlot>
      )}
      {!demo && view.step === "betting" && !myTurn && !mySafe && !myOut && <p className="mh-wait" role="status">{t("mh.waiting", { name: turnGuest?.name ?? t("mh.theTable") })}</p>}
      {!demo && view.step === "accusing" && canAccuse && <DockSlot><AccusationPicker sealed={view.sealed} myHand={myHand} act={act} /></DockSlot>}
      {!demo && view.step === "accusing" && !canAccuse && (
        <p className="mh-wait" role="status">
          {t(mySafe ? "mh.watchSafe" : myOut ? "mh.watchOut" : "mh.watchFolded")}
        </p>
      )}
    </div>
  );
}

/** Custom masquerade Accusation picker: rank pills + 1–10 number tiles, with a self-accusation warning. */
function AccusationPicker({ sealed, myHand, act }: { sealed: boolean; myHand: { rank: MaskedHandAccusation["rank"]; numbers: number[] } | null; act: Act }) {
  const i18n = useI18n();
  const { t } = i18n;
  const [rank, setRank] = useState<MaskedHandAccusation["rank"]>("pair");
  const first = ACCUSATION_FIRST_NUMBER[rank];
  const [number, setNumber] = useState(10);
  const n = Math.max(first, number);
  const hitsOwn = myHand !== null && myHand.rank === rank && myHand.numbers[0] === n;
  if (sealed) return <p className="mh-sealed" role="status">{t("mh.sealed")}</p>;
  const chosen: MaskedHandAccusation = { rank, number: n };
  return (
    <div className="mh-accuse-dock">
      <div className="mh-rank-pills" role="radiogroup" aria-label={t("mh.rankAria")}>
        {RANKS.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={rank === r}
            className={`mh-rank-pill${rank === r ? " active" : ""}`}
            onClick={() => setRank(r)}
          >{t(`mh.short.${r}`)}</button>
        ))}
      </div>
      <div className="mh-num-tiles" role="radiogroup" aria-label={t("mh.numberAria")} dir="ltr">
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
      {hitsOwn && <p className="mh-self-warn" role="alert">{t("mh.selfWarn")}</p>}
      <div className="mh-accuse-actions">
        <button type="button" className="secondary" onClick={() => act({ type: "accuse", accusation: null })}>{t("mh.pass")}</button>
        <button type="button" className="primary" onClick={() => act({ type: "accuse", accusation: chosen })}>{t("mh.accuse", { what: accusationText(chosen, i18n) })}</button>
      </div>
    </div>
  );
}

/** The unmasking: every Deal's cards, folded hands included, its Accusations and who took each pot. */
export function MaskedHandUnmasked({ unmasking, guests, you, demo, table = false }: { unmasking: MaskedHandUnmasking; guests: PublicGuest[]; you: string; demo: boolean; /** A Masked Table: the Ranking above says how it ended, so no Duel verdict. */ table?: boolean }) {
  const i18n = useI18n();
  const { t } = i18n;
  const nm = (g: PublicGuest) => (demo || g.id !== you ? g.name : t("common.you"));
  const nameById = (id: string) => {
    const g = guests.find((x) => x.id === id);
    return g ? nm(g) : id;
  };
  const why = t(unmasking.why === "ante" ? "mh.whyAnte" : unmasking.why === "chips" ? "mh.whyChips" : "mh.whyLevel");
  return (
    <div className="mh-unmask">
      <p className="mh-why" role="status">{table ? t("mh.chipsAtEnd") : why} · {guests.map((g) => `${nm(g)} ${unmasking.chips[g.id] ?? 0}`).join(" · ")}</p>
      <ol className="mh-unmask-list">
        {unmasking.deals.map((d) => {
          const dealt = guests.filter((g) => (d.hidden[g.id]?.length ?? 0) > 0);
          const events = [
            ...(d.safe ?? []).map((id) => t("mh.eventSafe", { name: nameById(id) })),
            ...(d.out ?? []).map((id) => t("mh.eventOut", { name: nameById(id) })),
            ...(d.gifts ?? []).map((gf) => t("mh.eventGift", { name: nameById(gf.from), n: gf.chips })),
          ];
          return (
            <li key={d.deal} className="mh-unmask-deal">
              <div className="mh-unmask-top">
                <b className="serif">{t("mh.dealTitle", { n: d.deal })}</b>
                <span className="mh-pill gold">{d.winners.length > 1 ? t("mh.dealSplit", { names: d.winners.map(nameById).join(t("mh.and")) }) : t("mh.dealTook", { name: nameById(d.winners[0]!) })} · {d.pot}</span>
              </div>
              <div className="mh-unmask-table">
                <span className="small muted">{t("mh.tableLabel")}</span>
                <Cards ns={d.table} small label={t("mh.tableCardsLower")} />
              </div>
              <div className="mh-unmask-guests">
                {dealt.map((g) => {
                  const acc = d.accusations[g.id] ?? null;
                  return (
                    <div key={g.id} className="mh-unmask-guest">
                      <span className="mh-unmask-name">{nm(g)}</span>
                      <Cards ns={d.hidden[g.id] ?? []} small label={t("mh.hiddenCardsOf", { name: g.name })} />
                      <span className="small">
                        {d.folded.includes(g.id) && <span className="muted">{t("mh.folded")}</span>}
                        {acc && <>{t("mh.accusedWhat", { what: accusationText(acc, i18n) })}{acc.hit ? <span className="mh-hit">{t("mh.hitLower")}</span> : <span className="muted">{t("mh.missed")}</span>}</>}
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
