import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CLUE_MARKS, type ExplainerView, type IntroView, type MatchSeen, type CipherView, type Clue, type ClientAction, type ClueRow, type GuestView, type FinishedMatchView, type PublicGuest, type OneMoreView, type RulesCard as RulesCardData } from "../shared/types";
import { explainerAudioRoute, introAudible, soundRole } from "../shared/sound";
import { checkSecret } from "../engine/cipher/secret";
import { canDelete, clearTiles, deleteTile, filledCount, filledTiles, moveOrSwapTile, placeTile, placedTiles, selectSlot, type TileRowState } from "../shared/cipher-tiles";
import { MaskIcon } from "./mask";
import { forgetSeat, rejoinLink } from "./connection";
import { Caption } from "./caption";
import { useSound } from "./audio";
import { ExplainerPlayer } from "./explainer";
import { WeaveScreen } from "./weave";
import { FigurePatterns, QuadrilleScreen } from "./quadrille";
import { VigilScreen, VigilUnmasked } from "./vigil";
import { BrimScreen, BrimUnmasked } from "./brim";
import { FollyScreen, FollyUnmasked } from "./folly";
import { MaskedHandScreen, MaskedHandUnmasked } from "./masked-hand";
import { PageantScoreStrip, PageantScreen, PageantUnmasked, usePageantFlags } from "./pageant";
import { LanternsScreen, LanternsUnmasked } from "./lanterns";
import { MurmurScreen, MurmurUnmasked, murmurHeaderPhase } from "./murmur";
import { FIGURES } from "../content/quadrille";
import { ConfirmAction, DockSlot, Shell, ShellHeader, Sheet } from "./shell";
import { LOCALES, LOCALE_NAMES } from "../i18n";
import { LanguageSwitch, useI18n, type I18n } from "./i18n";
import { RankingList, SalonTable, SoireeScoreboard, salonScore, winnersLine } from "./salon";

type Act = (action: ClientAction) => void;

/** Server time now, from this phone's clock and the offset measured at connect. */
function useServerNow(offset: number): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offset), 250);
    return () => clearInterval(t);
  }, [offset]);
  return now;
}

/** A guest as their mask and name. */
export function Name({ guest }: { guest: PublicGuest }) {
  return <><MaskIcon mask={guest.mask} /><span style={{ flex: 1 }}>{guest.name}</span></>;
}

/** Who is here: "disconnected" markers and, for the Host, a re-join link for each guest. */
export function Party({ view, code, links, act }: { view: GuestView; code: string; links: Record<string, string>; act: Act }) {
  const { t } = useI18n();
  const host = view.you === view.host;
  return (
    <section className="party" aria-label={t("party.title")}>
      <h3 className="sheet-title">{t("party.title")}</h3>
      <ul>
        {view.guests.map((g) => (
          <li key={g.id}>
            <Name guest={g} />
            {g.id === view.host && <span> {t("party.hostTag")}</span>}
            {g.disconnected && <span className="disconnected"> · {t("party.disconnected")}</span>}
            {host && <button onClick={() => act({ type: "rejoinLink", target: g.id })}>{t("party.rejoin")}</button>}
            {host && links[g.id] && <input readOnly value={rejoinLink(code, links[g.id]!)} onFocus={(e) => e.currentTarget.select()} aria-label={t("party.rejoinAria", { name: g.name })} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The Gallery as a strip of masks: in the Foyer and the guests' menu, never in the play area. */
export function GalleryStrip({ gallery, you }: { gallery: GuestView["gallery"]; you: string }) {
  const { t } = useI18n();
  if (gallery.length === 0) return null;
  return (
    <section className="gallery" aria-label={t("gallery.aria")}>
      <h3 className="sheet-title">{t("gallery.title", { n: gallery.length })}</h3>
      <ul className="gallery-strip">
        {gallery.map((o) => <li key={o.id} title={o.name}><MaskIcon mask={o.mask} size={28} /><span className="small">{o.id === you ? t("common.you") : o.name}</span></li>)}
      </ul>
    </section>
  );
}

/** The band an onlooker sees over the stage: they watch, and act on nothing. */
function WatchBand() {
  const { t } = useI18n();
  return <p className="watch-band" role="status">{t("gallery.watching")}</p>;
}

/** The Host's room speaker language: which language their phone speaks the explainers in, as two small pills on one line. */
function RoomLanguage({ view, act }: { view: GuestView; act: Act }) {
  const { t } = useI18n();
  return (
    <div className="room-language" role="radiogroup" aria-label={t("roomLanguage.label")}>
      <span className="small muted">{t("roomLanguage.label")}</span>
      {LOCALES.map((l) => (
        <button key={l} type="button" role="radio" lang={l} aria-checked={view.roomLanguage === l} className={`language-pill${view.roomLanguage === l ? " on" : ""}`} onClick={() => act({ type: "setRoomLanguage", language: l })}>{LOCALE_NAMES[l]}</button>
      ))}
    </div>
  );
}

/** "I'm with the Host in person": captions only here, with the Host's phone playing the narration and the music. The Host instead picks the room's language, and sees the full explanation in the menu (`compact` drops it in the Foyer). */
export function InPersonSwitch({ view, act, compact = false }: { view: GuestView; act: Act; compact?: boolean }) {
  const { t } = useI18n();
  if (view.you === view.host) {
    return (
      <>
        {!compact && <p className="hint">{t("inPerson.speaker")}</p>}
        <RoomLanguage view={view} act={act} />
      </>
    );
  }
  return (
    <label>
      <input type="checkbox" checked={view.inPerson} onChange={(e) => act({ type: "setInPerson", inPerson: e.target.checked })} /> {t("inPerson.switch")}
    </label>
  );
}

/** The Cipher's guests: you on the left, your opponent on the right. */
type Pair = { me: PublicGuest; them: PublicGuest; /** An onlooker is watching: no "You", no keypad. */ watching?: boolean };

/** The match header: both masks with their series pips. The phase and the clock are the shell's. */
function CipherHead({ pair, wins }: { pair: Pair; wins: Record<string, number> }) {
  const { t } = useI18n();
  return (
    <div className="weave-head cipher-head">
      {[pair.me, pair.them].map((g, i) => (
        <div key={g.id} className={`weave-who${i === 1 ? " right" : ""}`}>
          <MaskIcon mask={g.mask} size={34} />
          <div>
            <div>{i === 0 && !pair.watching ? t("common.you") : g.name}</div>
            <div className="weave-pips" aria-label={t("cipher.matchesAria", { n: wins[g.id] ?? 0 })}>
              {[0, 1].map((j) => <span key={j} className={`weave-pip${(wins[g.id] ?? 0) > j ? " on" : ""}`} />)}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

type RowEditor = {
  row: TileRowState;
  onSelect: (index: number) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
};

type DragState = {
  from: number;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  over: number | null;
};

/** Shared 9-slot row editing state and handlers for Secret building and Guess entry. */
function useTileRow(length: number) {
  const [row, setRow] = useState<TileRowState>(() => clearTiles(length));
  const reset = () => setRow(clearTiles(length));
  return {
    row,
    reset,
    onSelect: (index: number) => setRow((r) => selectSlot(r, index)),
    onMove: (from: number, to: number) => setRow((r) => moveOrSwapTile(r, from, to)),
    onType: (tile: string) => setRow((r) => placeTile(r, tile)),
    onDelete: () => setRow((r) => deleteTile(r)),
    onClear: reset,
  };
}

/** A row of paper tiles. A revealed row flips in, tile by tile; `cursor` outlines the selected slot, and editable rows support tap-to-select and drag-to-move/swap. */
function Tiles({ tiles, clues, length, hidden, flip, cursor, small, label, onSelect, onMove }: {
  tiles: readonly (string | null)[];
  clues?: readonly (Clue | null)[] | undefined;
  length: number;
  hidden?: boolean | undefined;
  flip?: boolean | undefined;
  cursor?: number | undefined;
  small?: boolean | undefined;
  label: string;
  onSelect?: ((index: number) => void) | undefined;
  onMove?: ((fromIndex: number, toIndex: number) => void) | undefined;
}) {
  const { t: tr } = useI18n();
  const rowRef = useRef<HTMLDivElement>(null);
  const wasDragged = useRef(false);
  const dragRef = useRef<DragState | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const editable = Boolean(onSelect || onMove);

  const updateDrag = (next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  useEffect(() => {
    if (!onMove || (dragRef.current && !tiles[dragRef.current.from])) updateDrag(null);
  }, [onMove, tiles]);

  const slotUnder = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest("[data-cipher-slot]");
    if (!el || !rowRef.current?.contains(el)) return null;
    const idx = Number(el.getAttribute("data-cipher-slot"));
    return Number.isInteger(idx) && idx >= 0 && idx < length ? idx : null;
  };

  const startDrag = (i: number) => (e: React.PointerEvent) => {
    if (!onMove || (e.pointerType === "mouse" && e.button !== 0)) return;
    wasDragged.current = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateDrag({ from: i, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, active: false, over: null });
  };

  const moveDrag = (e: React.PointerEvent) => {
    setDrag((prev) => {
      if (!prev || e.pointerId !== prev.pointerId) return prev;
      const dist = Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY);
      const active = prev.active || dist > 6;
      if (active) wasDragged.current = true;
      const over = active ? slotUnder(e.clientX, e.clientY) : null;
      const next = { ...prev, x: e.clientX, y: e.clientY, active, over };
      dragRef.current = next;
      return next;
    });
  };

  const endDrag = (e: React.PointerEvent) => {
    const current = dragRef.current;
    if (!current || e.pointerId !== current.pointerId) return;
    updateDrag(null);
    if (current.active) {
      const to = slotUnder(e.clientX, e.clientY);
      if (to !== null && to !== current.from) onMove?.(current.from, to);
    }
  };

  const draggedTile = drag?.active ? (tiles[drag.from] ?? null) : null;
  return (
    <div ref={rowRef} dir="ltr" className={`tiles${small ? " sm" : ""}${editable ? " editable" : ""}`} role="group" aria-label={label}>
      {Array.from({ length }, (_, i) => {
        const t = tiles[i] || null;
        const clue = clues?.[i] ?? null;
        const kind = t === null ? (hidden ? " hidden" : " blank") : clue ? ` ${clue}` : "";
        const isDragging = Boolean(drag?.active && drag.from === i);
        const isTarget = Boolean(drag?.active && drag.over === i && drag.from !== i);
        const cls = `t${kind}${flip && clue ? " flip" : ""}${cursor === i ? " cur" : ""}${editable && t !== null ? " placed" : ""}${isDragging ? " dragging" : ""}${isTarget ? " drop-target" : ""}`;
        if (!editable) {
          return (
            <span key={i} className={cls} style={flip && clue ? { animationDelay: `${i * 70}ms` } : undefined}>
              {t ?? ""}
              {t !== null && clue && <i aria-label={tr(`clue.${clue}`)}>{CLUE_MARKS[clue]}</i>}
            </span>
          );
        }
        return (
          <button
            key={i}
            type="button"
            data-cipher-slot={i}
            className={cls}
            aria-label={tr("cipher.slot", { n: i + 1, tile: t ?? tr("cipher.slotEmpty") })}
            aria-current={cursor === i ? "step" : undefined}
            onPointerDown={t !== null && onMove ? startDrag(i) : undefined}
            onPointerMove={t !== null && onMove ? moveDrag : undefined}
            onPointerUp={t !== null && onMove ? endDrag : undefined}
            onPointerCancel={t !== null && onMove ? () => updateDrag(null) : undefined}
            onLostPointerCapture={t !== null && onMove ? () => updateDrag(null) : undefined}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") wasDragged.current = false; }}
            onClick={() => { if (wasDragged.current) { wasDragged.current = false; return; } onSelect?.(i); }}
          >
            {t ?? ""}
          </button>
        );
      })}
      {draggedTile && drag && <span className="t t-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">{draggedTile}</span>}
    </div>
  );
}

/** The tile keypad at the foot of the stage; its Submit button goes on the shell's dock. */
function Keypad({ hasTiles, canDeleteTile, keys, status, statusClass, submit, canSubmit, onType, onDelete, onClear, onSubmit }: {
  hasTiles: boolean;
  canDeleteTile: boolean;
  keys: string[];
  status: string;
  statusClass?: string | undefined;
  submit: string;
  canSubmit: boolean;
  onType: (t: string) => void;
  onDelete: () => void;
  onClear: () => void;
  onSubmit: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="keypad">
      <p className={`check${statusClass ? ` ${statusClass}` : ""}`} role="status">{status}</p>
      <div className="kb" dir="ltr">
        {keys.map((t) => <button key={t} type="button" onClick={() => onType(t)}>{t}</button>)}
        <button type="button" className="wide half" disabled={!hasTiles} onClick={onClear}>{t("cipher.clear")}</button>
        <button type="button" className="wide half" disabled={!canDeleteTile} onClick={onDelete}>{t("cipher.delete")}</button>
      </div>
      <DockSlot><button className="primary" disabled={!canSubmit} onClick={onSubmit}>{submit}</button></DockSlot>
    </div>
  );
}

/** The secret phase: your secret as paper tiles, checked as you build it, with the keyboard docked below. */
function SecretPhase({ view, now, act, pair, wins }: { view: CipherView; now: number; act: Act; pair: Pair; wins: Record<string, number> }) {
  const { t, rich, secret: secretWords } = useI18n();
  const n = view.secretLength;
  const editor = useTileRow(n);
  const sealed = view.submitted && view.secret;
  useEffect(() => { if (!view.submitted) editor.reset(); }, [view.submitted, n]);
  const count = filledCount(editor.row);
  const full = filledTiles(editor.row);
  const check = checkSecret(full ?? placedTiles(editor.row));
  if (pair.watching) {
    return (
      <div className="fit cipher-fit">
        {[pair.me, pair.them].map((g) => (
          <div key={g.id} className="panel">
            <div className="panel-label"><MaskIcon mask={g.mask} size={24} /> {t(view.ready > 0 ? "cipher.secretBeingSealed" : "cipher.secretBuilding", { name: g.name })}</div>
            <Tiles tiles={[]} length={n} hidden label={t("cipher.secretOf", { name: g.name })} />
          </div>
        ))}
        <p className="ready">{rich("cipher.sealedCount", { n: view.ready })}</p>
      </div>
    );
  }
  return (
    <div className="fit cipher-fit">
      <div className="panel">
        <div className="panel-label"><MaskIcon mask={pair.them.mask} size={24} /> {t(view.ready > (sealed ? 1 : 0) ? "cipher.secretSealed" : "cipher.secretBuilding", { name: pair.them.name })}</div>
        <Tiles tiles={[]} length={n} hidden label={t("cipher.secretOf", { name: pair.them.name })} />
      </div>
      <div className="panel">
        <div className="panel-label">{t(sealed ? "cipher.yourSecretSealed" : "cipher.yourSecret")}</div>
        <Tiles
          tiles={sealed ? view.secret! : editor.row.slots}
          length={n}
          cursor={sealed ? undefined : editor.row.cursor}
          onSelect={sealed ? undefined : editor.onSelect}
          onMove={sealed ? undefined : editor.onMove}
          label={t("cipher.yourSecret")}
        />
      </div>
      {sealed && <p className="ready">{rich("cipher.sealedCount", { n: view.ready })}</p>}
      {!sealed && (
        <Keypad
          hasTiles={count > 0}
          canDeleteTile={canDelete(editor.row)}
          keys={view.tiles}
          submit={t("cipher.seal", { n: view.ready })}
          canSubmit={check.ok}
          status={count === 0 ? t("cipher.buildHint") : check.ok ? t("cipher.valid") : t("cipher.invalid", { reason: secretWords(check) })}
          statusClass={count === 0 ? undefined : check.ok ? "ok" : "bad"}
          onType={editor.onType}
          onDelete={editor.onDelete}
          onClear={editor.onClear}
          onSubmit={() => full && act({ type: "submitSecret", tiles: full })}
        />
      )}
    </div>
  );
}

/** What a board's secret row shows: the tiles pinned down as green, or the whole secret. */
function secretRow(rows: ClueRow[], full: string[] | null, length: number): string[] {
  if (full) return full;
  const pinned: string[] = Array(length).fill("");
  for (const r of rows) r.clues.forEach((c, i) => { if (c === "green") pinned[i] = r.tiles[i]!; });
  return pinned;
}

/**
 * A scrolling list that keeps its foot in view: it scrolls there whenever `deps` change, and stays there while its size changes
 * (the keypad docking, the phone turning), unless the guest has scrolled up to read earlier rows.
 */
function useFootScroll<T extends HTMLElement>(...deps: unknown[]) {
  const ref = useRef<T | null>(null);
  const atFoot = useRef(true);
  // Where this hook last scrolled to: the scroll event that move fires later is ours, not the guest's, and is ignored.
  const placed = useRef<number | null>(null);
  const toFoot = (el: HTMLElement) => { el.scrollTop = el.scrollHeight; placed.current = el.scrollTop; atFoot.current = true; };
  useLayoutEffect(() => { if (ref.current) toFoot(ref.current); }, deps);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      if (el.scrollTop === placed.current) return;
      placed.current = null;
      atFoot.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
    };
    const resized = new ResizeObserver(() => { if (atFoot.current) toFoot(el); });
    resized.observe(el);
    for (const child of Array.from(el.children)) resized.observe(child);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { resized.disconnect(); el.removeEventListener("scroll", onScroll); };
  }, deps);
  return ref;
}

/** One numbered line of a board: the turn number (or a lock for the secret), then the tiles. */
function Line({ n, children, className }: { n: string | number; children: React.ReactNode; className?: string }) {
  return <div className={`line${className ? ` ${className}` : ""}`}><span className="tn">{n}</span>{children}</div>;
}

/** Facing boards: your guesses against their secret on the left, theirs against yours on the right, every tile under its secret tile. */
function Boards({ view, editor, pair, flip }: {
  view: CipherView;
  editor: RowEditor | null;
  pair: Pair;
  flip: boolean;
}) {
  const { t } = useI18n();
  const n = view.secretLength;
  const mine = view.turns.map((turn) => turn.mine);
  const theirs = view.turns.map((turn) => turn.theirs);
  const current = view.step === "turns";
  const opponentSecret = secretRow(mine, view.opponentSecret, n);
  // Each board's rows scroll on their own; a newly revealed turn lands at their foot.
  const theirRows = useFootScroll<HTMLDivElement>(view.turns.length, current);
  const myRows = useFootScroll<HTMLDivElement>(view.turns.length, current);
  const row = (r: ClueRow | null, i: number, whose: PublicGuest | null) =>
    r && r.tiles.length ? <Tiles tiles={r.tiles} clues={r.clues} length={n} small={whose !== null} flip={flip} label={whose ? t("cipher.guessN", { name: whose.name, n: i + 1 }) : t("cipher.yourGuessN", { n: i + 1 })} /> : <div className="emptyrow">{t("cipher.noGuess")}</div>;
  const theirBoard = (
    <section className="board board-theirs" aria-label={t("cipher.theirGuesses", { name: pair.them.name })}>
      <h3 className="board-who"><MaskIcon mask={pair.them.mask} size={22} /> {t("cipher.theirGuesses", { name: pair.them.name })} <span className="board-sub">{pair.watching ? t("cipher.theirGuessesAtOwner", { name: pair.me.name }) : t("cipher.theirGuessesAtYours")}</span></h3>
      <Line n="🔒" className="secretline"><Tiles tiles={view.secret ?? []} length={n} small label={pair.watching ? t("cipher.secretOf", { name: pair.me.name }) : t("cipher.yourSecret")} /></Line>
      <div className="board-rows" ref={theirRows}>
        {theirs.map((r, i) => <Line key={i} n={i + 1}>{row(r, i, pair.them)}</Line>)}
        {current && (
          <Line n={theirs.length + 1}><Tiles tiles={[]} length={n} small hidden={view.opponentGuessed} label={t("cipher.guessOf", { name: pair.them.name })} /></Line>
        )}
      </div>
      {current && !pair.watching && <div className="board-note" role="status">{t(view.opponentGuessed ? "cipher.hasGuessed" : "cipher.isGuessing", { name: pair.them.name })}</div>}
    </section>
  );
  const myBoard = (
    <section className="board board-mine" aria-label={pair.watching ? t("cipher.ownerGuesses", { name: pair.me.name }) : t("cipher.myGuesses")}>
      <h3 className="board-who"><MaskIcon mask={pair.me.mask} size={22} /> {pair.watching ? t("cipher.ownerGuesses", { name: pair.me.name }) : t("cipher.myGuesses")} <span className="board-sub">{t("cipher.atTheirs", { name: pair.them.name })}</span></h3>
      <Line n="🔒" className="secretline">
        <Tiles tiles={opponentSecret} clues={view.opponentSecret ? undefined : opponentSecret.map((t) => (t ? "green" : null))} length={n} hidden label={t("cipher.secretOf", { name: pair.them.name })} />
      </Line>
      <div className="board-rows" ref={myRows}>
        {mine.map((r, i) => <Line key={i} n={i + 1}>{row(r, i, pair.watching ? pair.me : null)}</Line>)}
        {current && pair.watching && (
          <Line n={mine.length + 1}><Tiles tiles={[]} length={n} small hidden={false} label={t("cipher.guessOf", { name: pair.me.name })} /></Line>
        )}
        {current && !pair.watching && (
          <Line n={mine.length + 1} className={view.guess ? "locked" : "drafting"}>
            <Tiles
              tiles={view.guess ?? editor?.row.slots ?? []}
              length={n}
              cursor={view.guess || !editor ? undefined : editor.row.cursor}
              onSelect={view.guess || !editor ? undefined : editor.onSelect}
              onMove={view.guess || !editor ? undefined : editor.onMove}
              label={t("cipher.yourGuess")}
            />
          </Line>
        )}
      </div>
      {current && !pair.watching && <div className="board-note">{view.guess ? t("cipher.lockedIn", { name: pair.them.name }) : t("cipher.guessThisTurn")}</div>}
    </section>
  );
  return <div className={`boards${pair.watching ? " watching" : ""}`}>{theirBoard}{myBoard}</div>;
}

/** The turns: the header, the facing boards, and the tile keyboard docked below them. */
function TurnsPhase({ view, now, act, pair, wins, matchNo }: { view: CipherView; now: number; act: Act; pair: Pair; wins: Record<string, number>; matchNo: number }) {
  const { t } = useI18n();
  const n = view.secretLength;
  const editor = useTileRow(n);
  const guessing = view.step === "turns" && !view.guess && !pair.watching;
  // A new turn starts with an empty row.
  useEffect(() => { if (!view.guess) editor.reset(); }, [view.turns.length, view.guess, n]);
  const count = filledCount(editor.row);
  const full = filledTiles(editor.row);
  return (
    <div className="fit cipher-fit">
      <Boards view={view} editor={guessing ? editor : null} pair={pair} flip />
      {guessing && (
        <Keypad
          hasTiles={count > 0}
          canDeleteTile={canDelete(editor.row)}
          keys={view.tiles}
          submit={t("cipher.submit", { n: view.ready })}
          canSubmit={full !== null}
          status={full ? t("cipher.guessHint") : t("cipher.tilesCount", { count, n })}
          onType={editor.onType}
          onDelete={editor.onDelete}
          onClear={editor.onClear}
          onSubmit={() => full && act({ type: "submitGuess", tiles: full })}
        />
      )}
    </div>
  );
}

/** Shared on-demand explainer video replay used by both the think screen and the menu sheet. */
function ExplainerReplay({ match, paused, view, onClose }: {
  match: Pick<MatchSeen, "matchId" | "name" | "explainer">;
  paused: boolean;
  view: GuestView;
  onClose: () => void;
}) {
  const { matchName, locale } = useI18n();
  const route = explainerAudioRoute(soundRole(view), view.roomLanguage, locale);
  return (
    <ExplainerPlayer
      locale={route.voiceLocale}
      captionLocale={route.captionLocale}
      matchName={matchName(match.matchId, match.name)}
      explainer={match.explainer}
      mode="replay"
      paused={paused}
      audible={route.audible}
      onClose={onClose}
    />
  );
}

/** The synced explainer video intro, then think time before the match's own phases. */
function IntroPhase({ view, intro, explainer, now, act, name, matchNo, watching, salon, isHost }: {
  view: Extract<GuestView, { phase: "match" }>;
  intro: IntroView;
  explainer: ExplainerView;
  now: number;
  act: Act;
  name: string;
  matchNo: number;
  watching: boolean;
  salon: boolean;
  isHost: boolean;
}) {
  const { t, matchName, locale } = useI18n();
  const [watchingExplainer, setWatchingExplainer] = useState(false);
  const video = intro.step === "video";
  const role = soundRole(view);
  const route = explainerAudioRoute(role, view.roomLanguage, locale);
  useEffect(() => {
    if (video) setWatchingExplainer(false);
  }, [video, view.match.matchId]);

  if (video) {
    return (
      <section className="intro video-intro">
        <div className="intro-title compact">
          <p className="kicker">{t(salon ? "intro.matchOfSoiree" : "intro.matchOf", { n: matchNo })}</p>
          <h1>{matchName(view.match.matchId, name)}</h1>
        </div>
        <ExplainerPlayer
          matchName={matchName(view.match.matchId, name)}
          locale={route.voiceLocale}
          captionLocale={route.captionLocale}
          explainer={explainer}
          mode="intro"
          startedAt={intro.startedAt}
          now={now}
          paused={Boolean(view.paused)}
          audible={introAudible(role, view)}
        />
        {!watching && (
          <DockSlot>
            {isHost ? (
              <button className="primary" onClick={() => act({ type: "skipIntro" })}>{t("intro.skipHost")}</button>
            ) : (
              <button className="primary" disabled={intro.acted} onClick={() => act({ type: "skipIntro" })}>{t("intro.skip", { ready: intro.ready, of: intro.of })}</button>
            )}
          </DockSlot>
        )}
      </section>
    );
  }

  const tied = view.match.tied;
  return (
    <section className={`intro${tied ? " intro-tied" : ""}`}>
      {tied && <Unmasking view={view} match={tied} now={now} act={act} replayed />}
      <div className="intro-title">
        <p className="kicker">{t(salon ? "intro.matchOfSoiree" : "intro.matchOf", { n: matchNo })}</p>
        <h1>{matchName(view.match.matchId, name)}</h1>
        <p className="muted">{t(watching ? "intro.thinkWatching" : "intro.think")}</p>
      </div>
      {watchingExplainer && (
        <ExplainerReplay
          match={{ matchId: view.match.matchId, name, explainer }}
          paused={Boolean(view.paused)}
          view={view}
          onClose={() => setWatchingExplainer(false)}
        />
      )}
      {!watching && (
        <DockSlot>
          <button className="primary" disabled={intro.acted} onClick={() => act({ type: "ready" })}>{t("intro.ready", { ready: intro.ready, of: intro.of })}</button>
          {!watchingExplainer && (
            <button className="secondary" onClick={() => setWatchingExplainer(true)}>{t("intro.watchExplainer")}</button>
          )}
        </DockSlot>
      )}
    </section>
  );
}

/** The Rules card, as a panel of its own that scrolls inside itself. */
function RulesCard({ card: english, matchId }: { card: RulesCardData; matchId: string }) {
  const { t, matchCard } = useI18n();
  const card = matchCard(matchId, english);
  const list = (heading: string, items: string[]) => (
    <div className="rules-section">
      <h4>{heading}</h4>
      <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </div>
  );
  return (
    <section className="rules-card" aria-label={t("rules.aria")}>
      <div className="rules-section">
        <h4>{t("rules.goal")}</h4>
        <p>{card.goal}</p>
      </div>
      {list(t("rules.play"), card.play)}
      {list(t("rules.win"), card.win)}
      {list(t("rules.limits"), card.limits)}
      {matchId === "the-quadrille" && (
        <div className="rules-section">
          <h4>{t("rules.figures")}</h4>
          <FigurePatterns figures={FIGURES} />
        </div>
      )}
    </section>
  );
}

/** Leaving forfeits the series, so it asks first. */
function LeaveButton({ act, salon, onDone }: { act: Act; salon: boolean; onDone: () => void }) {
  const { t } = useI18n();
  return (
    <ConfirmAction
      label={t("common.leave")}
      dialogLabel={t(salon ? "leave.soiree" : "leave.series")}
      message={t(salon ? "leave.messageSoiree" : "leave.messageSeries")}
      confirmLabel={t("leave.confirm")}
      cancelLabel={t("common.stay")}
      onConfirm={() => { act({ type: "leave" }); onDone(); }}
    />
  );
}

/** Ending the game closes the series or Soirée for everyone with no winner declared. */
function EndGameButton({ act, salon, onDone }: { act: Act; salon: boolean; onDone: () => void }) {
  const { t } = useI18n();
  return (
    <ConfirmAction
      label={t("endGame.label")}
      dialogLabel={t("endGame.dialog")}
      message={t(salon ? "endGame.messageSoiree" : "endGame.messageSeries")}
      confirmLabel={t("endGame.confirm")}
      cancelLabel={t("endGame.keep")}
      onConfirm={() => { act({ type: "endGame" }); onDone(); }}
    />
  );
}

const isActiveHost = (view: InGame): boolean =>
  view.you === view.host && !view.series?.standings?.some((s) => s.guest === view.you && s.left);

/** The one menu sheet: the Rules card, Host pause/resume, the in-person switch, the guests, End game (Host) and Leave. */
function MenuSheet({ view, code, links, act, onClose }: { view: InGame; code: string; links: Record<string, string>; act: Act; onClose: () => void }) {
  const { t } = useI18n();
  const [rules, setRules] = useState(false);
  const [explainer, setExplainer] = useState(false);
  const rulesMatch = view.phase === "match" ? view.match : null;
  const canReplay = Boolean(rulesMatch && rulesMatch.intro?.step !== "video");
  const inSeries = view.phase !== "ended";
  const hasLeft = Boolean(view.series?.standings?.some((s) => s.guest === view.you && s.left));
  const isHost = isActiveHost(view);
  const role = soundRole(view);
  return (
    <Sheet label={t("common.menu")} onClose={onClose}>
      <LanguageSwitch />
      {rulesMatch && (
        <>
          <button className="secondary" aria-expanded={rules} onClick={() => { setRules(!rules); if (!rules) setExplainer(false); }}>{t(rules ? "rules.hide" : "rules.show")}</button>
          {rules && <RulesCard card={rulesMatch.rulesCard} matchId={rulesMatch.matchId} />}
          {canReplay && (
            <>
              <button className="secondary" aria-expanded={explainer} onClick={() => { setExplainer(!explainer); if (!explainer) setRules(false); }}>{t(explainer ? "intro.hideExplainer" : "intro.watchExplainer")}</button>
              {explainer && (
                <ExplainerReplay
                  match={rulesMatch}
                  paused={Boolean(view.paused)}
                  view={view}
                  onClose={() => setExplainer(false)}
                />
              )}
            </>
          )}
        </>
      )}
      {inSeries && isHost && (
        <button className="secondary" onClick={() => { act({ type: view.paused ? "resume" : "pause" }); onClose(); }}>
          {t(view.paused ? "menu.resume" : "menu.pause")}
        </button>
      )}
      <InPersonSwitch view={view} act={act} />
      <Party view={view} code={code} links={links} act={act} />
      <GalleryStrip gallery={view.gallery} you={view.you} />
      {inSeries && !isOnlooker(view) && !hasLeft ? (
        <>
          {isHost && <EndGameButton act={act} salon={view.kind === "salon"} onDone={onClose} />}
          <LeaveButton act={act} salon={view.kind === "salon"} onDone={onClose} />
        </>
      ) : (
        <button className="destructive" onClick={() => { forgetSeat(); location.href = "/"; }}>{t("common.leave")}</button>
      )}
    </Sheet>
  );
}

type InGame = Exclude<GuestView, { phase: "foyer" }>;

/** What the finished match was, in a line: "You cracked Ben's secret". */
function unmaskingHeadline(view: InGame, m: FinishedMatchView, i18n: I18n): string {
  const { t, matchName } = i18n;
  const { me, them } = pairOf(view);
  const tie = "tie" in m.result;
  const match = matchName(m.matchId, m.name);
  if (isOnlooker(view)) {
    const winner = "winner" in m.result ? view.guests.find((g) => g.id === (m.result as { winner: string }).winner)?.name ?? "" : "";
    if (m.view.type === "cipher") return tie ? t("unmask.cipherTieWatch", { a: me.name, b: them.name }) : t("unmask.cipherWinWatch", { name: winner });
    return tie ? t("unmask.tie", { match }) : t("unmask.theyWon", { name: winner, match });
  }
  const won = !tie && "winner" in m.result && m.result.winner === view.you;
  if (m.view.type === "cipher") return tie ? t("unmask.cipherTie") : won ? t("unmask.cipherYouWon", { name: them.name }) : t("unmask.cipherTheyWon", { name: them.name });
  return tie ? t("unmask.tie", { match }) : won ? t("unmask.youWon", { match }) : t("unmask.theyWon", { name: them.name, match });
}

/** The unmasking: the finished match as it ended, secrets and all, under a line saying how it went. */
function Unmasking({ view, match, now, act, replayed = false }: { view: InGame; match: FinishedMatchView; now: number; act: Act; /** A Duel tie, shown while its replay's think time runs. */ replayed?: boolean }) {
  const i18n = useI18n();
  const { t, matchName } = i18n;
  const v = match.view;
  const salon = view.kind === "salon";
  return (
    <section className={`panel unmasking fade-in${replayed ? " unmasking-tied" : ""}`} aria-label={t("unmask.aria")}>
      <p className="kicker">{t(replayed ? "tie.kicker" : "unmask.kicker", { name: matchName(match.matchId, match.name) })}</p>
      <h2 className="serif">{salon ? t("unmask.ranking", { name: matchName(match.matchId, match.name) }) : unmaskingHeadline(view, match, i18n)}</h2>
      {replayed && <p className="tie-note" role="status">{t("tie.replay")}</p>}
      {salon && <RankingList ranking={match.ranking} points={view.series?.soiree?.rankings[view.series.soiree.rankings.length - 1]?.points ?? []} name={(id) => (!isOnlooker(view) && id === view.you ? t("common.you") : nameOf(view, id))} />}
      {!v ? null : v.type === "quadrille" ? <QuadrilleScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={isOnlooker(view)} />
        : v.type === "weave" ? <WeaveScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={isOnlooker(view)} />
        : v.type === "vigil" ? (match.vigil ? <VigilUnmasked unmasking={match.vigil} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} /> : null)
        : v.type === "pageant" ? (match.pageant ? <PageantUnmasked unmasking={match.pageant} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} /> : null)
        : v.type === "lanterns" ? (match.lanterns ? <LanternsUnmasked unmasking={match.lanterns} view={v} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} /> : null)
        : v.type === "maskedHand" ? (match.maskedHand ? <MaskedHandUnmasked unmasking={match.maskedHand} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} table={salon} /> : null)
        : v.type === "murmur" ? (match.murmur ? <MurmurUnmasked unmasking={match.murmur} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} /> : null)
        : v.type === "brim" ? (match.brim ? <BrimUnmasked unmasking={match.brim} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} /> : null)
        : v.type === "folly" ? (match.folly ? <FollyUnmasked unmasking={match.folly} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} /> : null)
        : <TurnsPhase view={v} now={now} act={act} pair={pairOf(view)} wins={view.series?.wins ?? {}} matchNo={Math.max(1, matchNoOf(view) - (view.phase === "break" ? 1 : 0))} />}
    </section>
  );
}

const nameOf = (view: Exclude<GuestView, { phase: "foyer" }>, id: string) => view.guests.find((g) => g.id === id)?.name ?? "";

/** "1 – 0": your matches won, then the other guest's; in a Salon, your Soirée points. */
function seriesScore(view: Exclude<GuestView, { phase: "foyer" }>, i18n: I18n): string | null {
  if (view.kind === "salon") return salonScore(view, isOnlooker(view), i18n);
  const { me, them } = pairOf(view), wins = view.series?.wins ?? {};
  return `${wins[me.id] ?? 0} – ${wins[them.id] ?? 0}`;
}

/** The end screen: the series winner, the score, each match's result, then Rematch, One more and Leave. */
function EndScreen({ view, now, act }: { view: Extract<GuestView, { phase: "ended" }>; now: number; act: Act }) {
  const i18n = useI18n();
  const { t, n, matchName } = i18n;
  const series = view.series;
  if (view.kind === "salon") return <SalonEnd view={view} now={now} act={act} />;
  const name = (id: string) => nameOf(view, id);
  const watching = isOnlooker(view);
  const kicker = !series ? t("end.lastCurtain")
    : watching ? (series.forfeitedBy ? t("end.forfeitWatch", { name: name(series.forfeitedBy) }) : !series.winner ? t("end.hostEnded") : t("end.series"))
    : series.forfeitedBy ? (series.forfeitedBy === view.you ? t("end.youLeft", { name: name(series.winner ?? "") }) : t("end.theyLeft", { name: name(series.forfeitedBy) }))
    : !series.winner ? t("end.hostEnded")
    : t("end.series");
  return (
    <section className="series-end fade-in">
      {view.match && <Unmasking view={view} match={view.match} now={now} act={act} />}
      <div className="center">
        <p className="kicker">{kicker}</p>
        <h1>{!series?.winner ? t("end.over") : series.winner === view.you && !watching ? t("end.youWinSeries") : t("end.winsSeries", { name: name(series.winner) })}</h1>
        {series && <h2 className="serif series-score">{seriesScore(view, i18n)}</h2>}
      </div>
      {series?.standings?.map((row) => (
        <div key={row.guest} className="panel row spread">
          <b className="serif">{name(row.guest)}</b>
          <span className="small">{row.left ? t("end.left") : n("end.points", series.soiree!.points[row.guest] ?? 0)}</span>
        </div>
      ))}
      {series?.results.map((r, i) => (
        <div key={i} className="panel row spread">
          <b className="serif">{t("end.matchLine", { n: i + 1, name: matchName(r.matchId, r.name) })}</b>
          <span className="small">{r.winner === view.you && !watching ? t("end.youWon") : t("end.won", { name: name(r.winner) })}</span>
        </div>
      ))}
      {view.oneMore && <OneMore one={view.oneMore} act={act} watching={isOnlooker(view)} />}
      {series && !isOnlooker(view) && (
        <DockSlot>
          <button className="primary" disabled={series.rematched} onClick={() => act({ type: "rematch" })}>{t("end.rematchCount", { label: t(series.rematched ? "end.rematchDone" : "end.rematch"), ready: series.rematchReady, of: series.rematchOf })}</button>
        </DockSlot>
      )}
    </section>
  );
}

/** A Salon's end screen: the last unmasking, the winner or winners, the Soirée score with "Left" below, every match's Ranking, then Rematch and One more. */
function SalonEnd({ view, now, act }: { view: Extract<GuestView, { phase: "ended" }>; now: number; act: Act }) {
  const i18n = useI18n();
  const { t, matchName } = i18n;
  const series = view.series;
  const soiree = series?.soiree ?? null;
  const watching = isOnlooker(view);
  const name = (id: string) => (!watching && id === view.you ? t("common.you") : nameOf(view, id));
  return (
    <section className="series-end fade-in">
      {view.match && <Unmasking view={view} match={view.match} now={now} act={act} />}
      <div className="center">
        <p className="kicker">{soiree && soiree.winners.length > 0 ? t("end.soiree") : t("end.hostEnded")}</p>
        <h1>{soiree ? winnersLine(view, soiree, i18n) : t("end.over")}</h1>
      </div>
      {soiree && <SoireeScoreboard view={view} soiree={soiree} />}
      {soiree?.rankings.map((r, i) => (
        <div key={i} className="panel">
          <b className="serif">{t("end.matchLine", { n: i + 1, name: matchName(r.matchId, r.name) })}</b>
          <RankingList ranking={r.ranking} points={r.points} name={name} label={t("salon.matchRanking", { n: i + 1 })} />
        </div>
      ))}
      {view.oneMore && <OneMore one={view.oneMore} act={act} watching={watching} />}
      {series && !watching && (
        <DockSlot>
          <button className="primary" disabled={series.rematched} onClick={() => act({ type: "rematch" })}>{t("end.rematchCount", { label: t(series.rematched ? "end.rematchDone" : "end.rematch"), ready: series.rematchReady, of: series.rematchOf })}</button>
        </DockSlot>
      )}
    </section>
  );
}

/** One more: the Host picks a match (unplayed first), then each guest accepts. */
function OneMore({ one, act, watching }: { one: OneMoreView; act: Act; watching: boolean }) {
  const { t, matchName } = useI18n();
  return (
    <div className="panel">
      <p className="kicker">{t("oneMore.title")}</p>
      <div className="row">
        {one.choices.map((c) => (
          <button key={c.id} disabled={!one.canPick} aria-pressed={one.picked === c.id} onClick={() => act({ type: "pickOneMore", match: c.id })}>{matchName(c.id, c.name)}{c.played ? t("oneMore.played") : ""}</button>
        ))}
      </div>
      {!one.canPick && !one.picked && !watching && <p className="small muted">{t("oneMore.hostPicks")}</p>}
      {one.picked && !watching && (
        <button disabled={one.acceptedByYou} onClick={() => act({ type: "acceptOneMore" })}>{t("oneMore.count", { label: t(one.acceptedByYou ? "oneMore.done" : "oneMore.title"), accepted: one.accepted, of: one.of })}</button>
      )}
    </div>
  );
}

/** The break: the series so far, in large type, and the next match. */
function BreakScreen({ view, now, act }: { view: Extract<GuestView, { phase: "break" }>; now: number; act: Act }) {
  const i18n = useI18n();
  const { t, rich, matchName, matchSummary } = i18n;
  if (view.kind === "salon") return <SalonBreak view={view} now={now} act={act} />;
  const results = view.series?.results ?? [];
  const last = results[results.length - 1];
  return (
    <section className="break fade-in">
      <CipherHead pair={pairOf(view)} wins={view.series?.wins ?? {}} />
      <Unmasking view={view} match={view.match} now={now} act={act} />
      <div className="center break-body">
        <p className="kicker">{t("break.soFar")}</p>
        <h1 className="break-score">{seriesScore(view, i18n)}</h1>
        {last && <p className="small muted">{last.winner === view.you && !isOnlooker(view) ? t("break.lastMatchYou", { n: results.length, name: matchName(last.matchId, last.name) }) : t("break.lastMatch", { n: results.length, name: matchName(last.matchId, last.name), who: nameOf(view, last.winner) })}</p>}
        <p>{rich("break.next", { n: matchNoOf(view), name: matchName(view.next.matchId, view.next.name) })}</p>
        <p className="muted small break-summary">{matchSummary(view.next.matchId, view.next.rulesSummary)}</p>
        <p className="small muted">{t("break.auto")}</p>
        {!isOnlooker(view) && (
          <DockSlot>
            <button className="primary" disabled={view.readied} onClick={() => act({ type: "ready" })}>{t("break.ready", { ready: view.ready, of: view.of })}</button>
          </DockSlot>
        )}
      </div>
    </section>
  );
}

/** A Salon's break: the unmasking, the Soirée score so far and the next match; "2 of 5 ready" on the docked button. */
function SalonBreak({ view, now, act }: { view: Extract<GuestView, { phase: "break" }>; now: number; act: Act }) {
  const { t, rich, matchName, matchSummary } = useI18n();
  const soiree = view.series?.soiree ?? null;
  const done = soiree?.rankings.length ?? 0;
  return (
    <section className="break fade-in">
      <Unmasking view={view} match={view.match} now={now} act={act} />
      <div className="center break-body">
        <p className="kicker">{t("break.soireeSoFar")}</p>
        {soiree && <SoireeScoreboard view={view} soiree={soiree} />}
        <p>{rich("break.next", { n: done + 1, name: matchName(view.next.matchId, view.next.name) })}</p>
        <p className="muted small break-summary">{matchSummary(view.next.matchId, view.next.rulesSummary)}</p>
        <p className="small muted">{t("break.auto")}</p>
        {!isOnlooker(view) && (
          <DockSlot>
            <button className="primary" disabled={view.readied} onClick={() => act({ type: "ready" })}>{t("break.ready", { ready: view.ready, of: view.of })}</button>
          </DockSlot>
        )}
      </div>
    </section>
  );
}

/** You and your opponent, as the Cipher's header and boards draw them. */
function pairOf(view: Exclude<GuestView, { phase: "foyer" }>): Pair {
  const watching = isOnlooker(view);
  const me = view.guests.find((g) => g.id === view.you) ?? view.guests[0]!;
  return { me, them: view.guests.find((g) => g.id !== me.id) ?? me, watching };
}

/** An onlooker's id is in no seat: they watch from the Gallery, from the first guest's side. */
export const isOnlooker = (view: { you: string; guests: PublicGuest[] }): boolean => !view.guests.some((g) => g.id === view.you);

/** The id whose side the stage is drawn from: yours, or the first guest's for an onlooker. */
const viewpoint = (view: { you: string; guests: PublicGuest[] }): string => (isOnlooker(view) ? view.guests[0]!.id : view.you);

/** Which match of the series this is: one more than those already won. */
const matchNoOf = (view: Exclude<GuestView, { phase: "foyer" }>) => (view.kind === "salon" ? view.series?.soiree?.rankings.length ?? 0 : view.series?.results.length ?? 0) + 1;

/** The running match's own screen, by match type. */
function MatchScreen({ view, now, act }: { view: Extract<GuestView, { phase: "match" }>; now: number; act: Act }) {
  const { t, matchName } = useI18n();
  const v = view.match.view;
  const demo = isOnlooker(view);
  if (view.kind === "salon" && v?.type !== "maskedHand" && v?.type !== "vigil" && v?.type !== "pageant" && v?.type !== "murmur" && v?.type !== "brim" && v?.type !== "folly") {
    // The Salon's table: the other guests above the stage in seat order, you below it, the onlookers' table neutral.
    return <SalonTable view={view} onlooker={demo}>{v ? <p className="muted center">{matchName(view.match.matchId, view.match.name)}</p> : <p className="muted center">{t("salon.underWay", { name: matchName(view.match.matchId, view.match.name) })}</p>}</SalonTable>;
  }
  if (!v) return null;
  if (v.type === "quadrille") return <div className={demo ? "watched" : undefined}><QuadrilleScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={demo} /></div>;
  if (v.type === "weave") return <div className={demo ? "watched" : undefined}><WeaveScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={demo} /></div>;
  if (v.type === "vigil") return <div className={demo ? "watched" : undefined}><VigilScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={demo} /></div>;
  if (v.type === "maskedHand") return <div className={demo ? "watched" : undefined}><MaskedHandScreen view={v} guests={view.guests} you={viewpoint(view)} act={act} demo={demo} /></div>;
  // The Pageant's, The Lanterns' and The Murmur's screens are one-screen matches, so they sit directly in the stage and mark themselves watched.
  if (v.type === "pageant") return <PageantScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} paused={Boolean(view.paused)} act={act} demo={demo} />;
  if (v.type === "lanterns") return <LanternsScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={demo} />;
  if (v.type === "murmur") return <MurmurScreen view={v} guests={view.guests} you={viewpoint(view)} act={act} demo={demo} />;
  // The Brim's is a one-screen match too: it sits directly in the stage and marks itself watched.
  if (v.type === "brim") return <BrimScreen view={v} guests={view.guests} you={viewpoint(view)} act={act} demo={demo} />;
  if (v.type === "folly") return <FollyScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={demo} />;
  const wins = view.series?.wins ?? {};
  return v.step === "secret"
    ? <SecretPhase view={v} now={now} act={act} pair={pairOf(view)} wins={wins} />
    : <TurnsPhase view={v} now={now} act={act} pair={pairOf(view)} wins={wins} matchNo={matchNoOf(view)} />;
}

/** The header's phase label and the clock it runs, for the screen being shown. */
function headerFor(view: InGame, i18n: I18n): { phase: string; deadline: number | null; lowMs?: number } {
  const { t, matchName } = i18n;
  if (view.phase === "break") return { phase: t("phase.break"), deadline: view.deadline, lowMs: 10_000 };
  if (view.phase === "ended") return { phase: t(view.kind === "salon" ? "phase.soiree" : "phase.series"), deadline: null };
  const m = view.match;
  if (m.intro) return { phase: t(m.intro.step === "video" ? "phase.explainer" : "phase.think"), deadline: m.intro.deadline, lowMs: m.intro.step === "video" ? 0 : 10_000 };
  const v = m.view;
  if (!v) return { phase: t("phase.match", { match: matchNoOf(view), name: matchName(m.matchId, m.name) }), deadline: null };
  if (v.type === "quadrille") return { phase: t("phase.round", { n: v.round }), deadline: v.deadline, lowMs: v.penalty ? 10_000 : 30_000 };
  if (v.type === "vigil") return { phase: t("phase.lot", { lot: v.lot, lots: v.lots }), deadline: v.step === "burning" ? null : v.deadline, lowMs: 0 };
  if (v.type === "maskedHand") {
    const active = v.step === "betting" || v.step === "accusing";
    return { phase: t("phase.deal", { deal: v.deal, deals: v.deals }), deadline: v.turn?.deadline ?? v.deadline, lowMs: active ? 5_000 : 0 };
  }
  if (v.type === "lanterns") return v.step === "building" ? { phase: t("phase.buildGarland"), deadline: v.deadline } : { phase: t("phase.showing", { n: Math.max(1, v.showing), showings: v.showings }), deadline: v.deadline, lowMs: 5_000 };
  if (v.type === "pageant") {
    if (v.step === "search") return { phase: t("pageant.search"), deadline: v.deadline, lowMs: 5_000 };
    if (v.step === "reveal") return { phase: t("pageant.reveal"), deadline: v.deadline, lowMs: 0 };
    return { phase: matchName(m.matchId, m.name), deadline: null };
  }
  if (v.type === "weave") return { phase: matchName(m.matchId, m.name), deadline: v.deadline };
  if (v.type === "brim") return { phase: t("phase.deal", { deal: v.deal, deals: v.deals }), deadline: v.turn?.deadline ?? v.deadline, lowMs: v.step === "picking" || v.step === "betting" || v.step === "refilling" ? 5_000 : 0 };
  if (v.type === "murmur") {
    return {
      phase: murmurHeaderPhase(v, view.guests, viewpoint(view), isOnlooker(view), matchName(m.matchId, m.name), i18n),
      deadline: v.deadline,
      lowMs: 5_000,
    };
  }
  if (v.type === "folly") return { phase: t(`folly.phase.${v.step}`), deadline: v.deadline, lowMs: v.step === "result" || v.step === "done" ? 0 : 10_000 };
  return { phase: v.step === "secret" ? t("phase.buildSecret") : t("phase.turn", { match: matchNoOf(view), turn: v.turns.length + 1 }), deadline: v.deadline };
}

/** The key that changes when the screen does, so the phases cross-fade under the header. */
function phaseKeyOf(view: InGame): string {
  if (view.phase !== "match") return view.phase;
  return view.match.intro ? `intro-${view.match.intro.step}-${matchNoOf(view)}` : `play-${matchNoOf(view)}`;
}

/** Opaque overlay covering the play area while the Host has paused the game, hiding all boards, hands, clues, and cards. */
function PauseOverlay({ view, act, error }: { view: InGame; act: Act; error: string | null }) {
  const { t, rich } = useI18n();
  const isHost = isActiveHost(view);
  const vigilBurning = view.phase === "match" && view.match.view?.type === "vigil" && view.match.view.step === "burning";
  return (
    <div className="pause-overlay fade-in" role="dialog" aria-modal="true" aria-label={t("pause.dialog")}>
      <div className="pause-badge" aria-hidden="true">⏸</div>
      <p className="kicker">{t("pause.kicker")}</p>
      <h2>{t("pause.title")}</h2>
      <p className="muted small pause-note">
        {vigilBurning
          ? t("pause.candle")
          : t("pause.frozen")}
      </p>
      {isHost ? (
        <button className="primary pause-resume" onClick={() => act({ type: "resume" })}>{t("pause.resume")}</button>
      ) : (
        <p className="ready">{rich("pause.waitHost")}</p>
      )}
      {error && <p className="error pause-error" role="alert">{error}</p>}
    </div>
  );
}

/** The screens once the Host has started: the match, then the end screen, all in one shell. */
export function Game({ view, offset, act, error, code, links }: { view: InGame; offset: number; act: Act; error: string | null; code: string; links: Record<string, string> }) {
  const i18n = useI18n();
  const { t } = i18n;
  const now = useServerNow(offset);
  const displayNow = view.paused ? view.paused.at : now;
  const notice = useSound(view, displayNow);
  const matchView = view.phase === "match" ? view.match.view : null;
  const isPageant = view.phase === "match" && (matchView?.type === "pageant" || view.match.explainer.video === "pageant" || view.match.explainer.video === "cavalcade");
  usePageantFlags(isPageant);
  const [menu, setMenu] = useState(false);
  const head = headerFor(view, i18n);
  const isHost = isActiveHost(view);
  const canPause = isHost && (view.phase === "match" || view.phase === "break") && !view.paused;
  const pauseBtn = canPause ? (
    <button className="secondary small pause-button" aria-label={t("pause.buttonAria")} onClick={() => act({ type: "pause" })}>
      <span aria-hidden="true">⏸</span> {t("pause.button")}
    </button>
  ) : undefined;
  return (
    <>
      <Shell
        phaseKey={phaseKeyOf(view)}
        watching={isOnlooker(view)}
        overlay={view.paused ? <PauseOverlay view={view} act={act} error={error} /> : undefined}
        header={<>
          <ShellHeader
            phase={head.phase}
            deadline={head.deadline}
            now={displayNow}
            score={view.series ? seriesScore(view, i18n) : null}
            lowMs={head.lowMs}
            paused={Boolean(view.paused)}
            onMenu={() => setMenu(true)}
            action={pauseBtn}
          />
          {matchView?.type === "pageant" && <PageantScoreStrip totals={matchView.totals} guests={view.guests} />}
        </>}
      >
        {isOnlooker(view) && <WatchBand />}
        <Caption narrator={view.narrator} now={displayNow} />
        {notice && <p className="notice" role="status">{notice}</p>}
        {view.phase === "match" ? (
          view.match.intro
            ? <IntroPhase view={view} intro={view.match.intro} explainer={view.match.explainer} now={displayNow} act={act} name={view.match.name} matchNo={matchNoOf(view)} watching={isOnlooker(view)} salon={view.kind === "salon"} isHost={isHost} />
            : <MatchScreen view={view} now={displayNow} act={act} />
        ) : view.phase === "break" ? (
          <BreakScreen view={view} now={displayNow} act={act} />
        ) : (
          <EndScreen view={view} now={displayNow} act={act} />
        )}
        {error && !view.paused && <p className="error">{error}</p>}
      </Shell>
      {menu && <MenuSheet view={view} code={code} links={links} act={act} onClose={() => setMenu(false)} />}
    </>
  );
}
