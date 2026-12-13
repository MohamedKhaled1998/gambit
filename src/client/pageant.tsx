import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FLAG_BANK, type FlagCode } from "../engine/pageant/flags";
import type { ClientAction, PageantReveal, PageantUnmasking, PageantView, PublicGuest } from "../shared/types";
import { useI18n } from "./i18n";
import { MaskIcon } from "./mask";
import { DockSlot } from "./shell";

const flagUrl = (code: string) => `/flags/${code.toLowerCase()}.svg`;
const loadedFlags = new Map<string, HTMLImageElement>();

/** Cache the entire public bank so the requests reveal no part of the sequence. */
export function usePageantFlags(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    for (const code of Object.keys(FLAG_BANK)) {
      if (loadedFlags.has(code)) continue;
      const image = new Image();
      image.onerror = () => loadedFlags.delete(code);
      image.src = flagUrl(code);
      loadedFlags.set(code, image);
    }
  }, [active]);
}

function Flag({ code }: { code: FlagCode }) {
  return <img className="pageant-flag" src={flagUrl(code)} alt="" draggable={false} />;
}

function GlidingFlag({ flag, now, paused }: { flag: NonNullable<PageantView["flag"]>; now: number; paused: boolean }) {
  const elapsed = useRef(Math.max(0, now - flag.startsAt));
  const style = {
    "--flag-duration": `${flag.durationMs}ms`,
    "--flag-elapsed": `-${elapsed.current}ms`,
    animationPlayState: paused ? "paused" : "running",
  } as CSSProperties;
  if (!paused && now >= flag.startsAt + flag.durationMs) return null;
  return <div className="pageant-glide" style={style}><Flag code={flag.code} /></div>;
}

type Act = (action: ClientAction) => void;
type GuestProps = { guests: PublicGuest[]; you: string; demo: boolean };
type Totals = PageantView["totals"];

export function PageantScoreStrip({ totals, guests }: { totals: Totals; guests: PublicGuest[] }) {
  const { t } = useI18n();
  return <ul className="pageant-scores" aria-label={t("pageant.sightings")}>
    {guests.map((guest) => <li key={guest.id} title={guest.name}>
      <MaskIcon mask={guest.mask} size={22} />
      <b aria-label={t("pageant.score", { name: guest.name, n: totals.find((s) => s.guest === guest.id)?.sightings ?? 0 })}>
        {totals.find((s) => s.guest === guest.id)?.sightings ?? 0}
      </b>
    </li>)}
  </ul>;
}

function Search({ search, act, demo }: { search: NonNullable<PageantView["search"]>; act: Act; demo: boolean }) {
  const { t } = useI18n();
  const [pulse, setPulse] = useState(0);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const sealButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const restoreSealFocus = useRef(false);
  const canMark = !demo && !search.sealed;
  const asking = canMark && confirmEmpty && search.marks.length === 0;
  useEffect(() => {
    if (asking) cancelButton.current?.focus();
    else if (restoreSealFocus.current) {
      restoreSealFocus.current = false;
      sealButton.current?.focus();
    }
  }, [asking]);

  const seal = () => {
    setConfirmEmpty(false);
    navigator.vibrate?.(18);
    act({ type: "seal" });
  };
  const keepLooking = () => {
    restoreSealFocus.current = true;
    setConfirmEmpty(false);
  };
  const pick = (cell: number) => {
    setConfirmEmpty(false);
    if (search.marks.includes(cell)) act({ type: "unmark", cell });
    else if (search.marks.length === search.trueCount) {
      setPulse((n) => n + 1);
      return;
    } else act({ type: "mark", cell });
    navigator.vibrate?.(12);
  };
  const ready = t("pageant.sealed", search.ready);
  return <>
    <div className="pageant-grid" style={{ "--pageant-grid-columns": search.gridColumns } as CSSProperties} role="group" aria-label={t("pageant.search")}>
      {search.grid.map((code, cell) => {
        const marked = search.marks.includes(cell);
        const face = <><Flag code={code} />{marked && <span className="pageant-badge" aria-hidden="true">✓</span>}</>;
        return canMark
          ? <button key={cell} type="button" className="pageant-cell" aria-label={t("pageant.flag", { n: cell + 1 })} aria-pressed={marked} onClick={() => pick(cell)}>{face}</button>
          : <div key={cell} className={`pageant-cell${marked ? " is-marked" : ""}`}>{face}</div>;
      })}
    </div>
    {!demo && <div key={pulse} className={`pageant-tray${pulse ? " pageant-pulse" : ""}`} role="group" aria-label={t("pageant.tray")}>
      {Array.from({ length: search.trueCount }, (_, slot) => {
        const cell = search.marks[slot];
        return cell !== undefined && canMark
          ? <button key={slot} type="button" className="pageant-cell" aria-label={t("pageant.clear", { n: slot + 1 })} onClick={() => pick(cell)}><Flag code={search.grid[cell]!} /></button>
          : <div key={slot} className="pageant-cell">{cell === undefined ? slot + 1 : <Flag code={search.grid[cell]!} />}</div>;
      })}
    </div>}
    {demo ? <p className="pageant-status" role="status">{ready}</p> : <DockSlot>
      {asking ? <div className="confirm-dialog pageant-empty-confirm" role="group" aria-label={t("pageant.sealEmpty")}
        onKeyDown={(event) => { if (event.key === "Escape") keepLooking(); }}>
        <p>{t("pageant.sealEmpty")}</p>
        <div className="row">
          <button ref={cancelButton} type="button" className="secondary" onClick={keepLooking}>{t("pageant.keepLooking")}</button>
          <button type="button" className="primary" onClick={seal}>{t("pageant.sealEmptyConfirm")}</button>
        </div>
      </div> : <button ref={sealButton} type="button" className="primary" disabled={search.sealed}
        onClick={() => { if (search.marks.length === 0) setConfirmEmpty(true); else seal(); }}>
        {search.sealed ? ready : t("pageant.seal")}
      </button>}
      {!search.sealed && <p className="pageant-status" role="status">{ready}</p>}
    </DockSlot>}
  </>;
}

function RevealGrid({ reveal, selected }: { reveal: PageantReveal; selected: string | undefined }) {
  const { t, locale } = useI18n();
  const marks = reveal.guests.find((g) => g.guest === selected)?.marks ?? [];
  return <div className="pageant-grid pageant-revealed" style={{ "--pageant-grid-columns": reveal.gridColumns } as CSSProperties}>
    {reveal.grid.map((code, cell) => {
      const truth = reveal.trueFlags.find((entry) => entry.cell === cell);
      const marked = marks.includes(cell);
      const status = truth ? marked ? "correct" : selected ? "missed" : null : marked ? "wrong" : null;
      return <div key={cell} className="pageant-result">
        <div className={`pageant-cell${truth ? " pageant-truth" : ""}${status ? ` pageant-${status}` : ""}`}>
          <Flag code={code} />
          {status && <span className="pageant-badge" role="img" aria-label={t(`pageant.${status}`)}>{status === "correct" ? "✓" : status === "wrong" ? "✕" : "○"}</span>}
        </div>
        {truth && <span>{truth.name[locale]}</span>}
      </div>;
    })}
  </div>;
}

function ScoreTable({ reveal, totals, guests }: { reveal: PageantReveal; totals: Totals; guests: PublicGuest[] }) {
  const { t, locale } = useI18n();
  const seconds = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return <table className="pageant-table">
    <thead><tr>
      <th scope="col">{t("pageant.guest")}</th>
      <th scope="col">{t("pageant.sightings")}</th>
      <th scope="col">{t("pageant.time")}</th>
      <th scope="col">{t("pageant.total")}</th>
    </tr></thead>
    <tbody>{reveal.guests.map((row) => {
      const total = totals.find((s) => s.guest === row.guest);
      return <tr key={row.guest}>
        <th scope="row">{guests.find((g) => g.id === row.guest)?.name ?? row.guest}</th>
        <td>{row.sightings}</td>
        <td>{t("pageant.seconds", { n: seconds.format(row.sealTimeMs / 1000) })}</td>
        <td>{total?.sightings ?? 0} · {t("pageant.seconds", { n: seconds.format((total?.sealTimeMs ?? 0) / 1000) })}</td>
      </tr>;
    })}</tbody>
  </table>;
}

function Reveal({ reveal, totals, guests, you, demo, sequence }: GuestProps & { reveal: PageantReveal; totals: Totals; sequence?: readonly FlagCode[] }) {
  const { t, locale } = useI18n();
  const [choice, setChoice] = useState<string | undefined>();
  const selected = choice ?? (demo ? undefined : you);
  return <>
    {sequence && <ol className="pageant-sequence" aria-label={t("pageant.sequence")}>
      {sequence.map((code, i) => <li key={i}><div><Flag code={code} /></div><span>{FLAG_BANK[code].names[locale]}</span></li>)}
    </ol>}
    <div className="pageant-perspectives" role="group" aria-label={t("pageant.marks")}>
      {guests.filter((g) => reveal.guests.some((row) => row.guest === g.id)).map((guest) => <button
        key={guest.id} type="button" className="secondary" aria-label={guest.name} title={guest.name}
        aria-pressed={selected === guest.id} onClick={() => setChoice(guest.id)}>
        <MaskIcon mask={guest.mask} size={21} />
      </button>)}
    </div>
    <RevealGrid reveal={reveal} selected={selected} />
    <ScoreTable reveal={reveal} totals={totals} guests={guests} />
  </>;
}

export function PageantScreen({ view, now, paused, act, ...guestProps }: GuestProps & { view: PageantView; now: number; paused: boolean; act: Act }) {
  if (view.step === "parade" || view.step === "pause" || view.step === "gap") return <div className="fit pageant-stage">
    {view.flag && <GlidingFlag key={`${view.procession}-${view.flag.parade}-${view.flag.index}`} flag={view.flag} now={now} paused={paused} />}
  </div>;

  return <div className="fit pageant-play">
    {view.step === "search" && view.search && <Search key={view.procession} search={view.search} act={act} demo={guestProps.demo} />}
    {view.reveal && <Reveal key={view.procession} reveal={view.reveal} totals={view.totals} {...guestProps} />}
  </div>;
}

export function PageantUnmasked({ unmasking, ...guestProps }: GuestProps & { unmasking: PageantUnmasking }) {
  const { t } = useI18n();
  const [tab, setTab] = useState(0);
  const procession = unmasking.processions[tab];
  return <div className="pageant-play pageant-unmasked">
    <p className="pageant-decision">{t(`pageant.decided.${unmasking.decidedBy}`)}</p>
    <div className="segmented" role="group" aria-label={t("pageant.processions")}>
      {unmasking.processions.map((_, i) => <button key={i} type="button" className={i === tab ? "primary" : "secondary"} aria-pressed={i === tab} onClick={() => setTab(i)}>{t("pageant.procession", { n: i + 1 })}</button>)}
    </div>
    {procession && <Reveal reveal={procession} sequence={procession.sequence} totals={unmasking.totals} {...guestProps} />}
  </div>;
}
