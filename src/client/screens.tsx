import { useEffect, useRef, useState } from "react";
import { CLUE_MARKS, PRELUDE_GUESTS, PRELUDE_TABLE_GUESTS, preludeBeatAt, type IntroView, type MatchSeen, type PreludeScene, type PreludeView, type CipherView, type Clue, type ClientAction, type ClueRow, type GuestView, type FinishedMatchView, type PublicGuest, type OneMoreView, type RulesCard as RulesCardData } from "../shared/types";
import { checkSecret } from "../engine/cipher/secret";
import { canDelete, clearTiles, deleteTile, filledCount, filledTiles, moveOrSwapTile, placeTile, placedTiles, selectSlot, type TileRowState } from "../shared/cipher-tiles";
import { MaskIcon } from "./mask";
import { forgetSeat, rejoinLink } from "./connection";
import { Caption } from "./caption";
import { useSound } from "./audio";
import { WeaveScreen } from "./weave";
import { FigurePatterns, QuadrilleScreen } from "./quadrille";
import { VigilScreen, VigilUnmasked } from "./vigil";
import { MaskedHandScreen, MaskedHandUnmasked } from "./masked-hand";
import { FIGURES } from "../content/quadrille";
import { ConfirmAction, DockSlot, Shell, ShellHeader, Sheet } from "./shell";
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
  const host = view.you === view.host;
  return (
    <section className="party" aria-label="The guests">
      <h3 className="sheet-title">The guests</h3>
      <ul>
        {view.guests.map((g) => (
          <li key={g.id}>
            <Name guest={g} />
            {g.id === view.host && <span> (Host)</span>}
            {g.disconnected && <span className="disconnected"> · disconnected</span>}
            {host && <button onClick={() => act({ type: "rejoinLink", target: g.id })}>Show re-join link</button>}
            {host && links[g.id] && <input readOnly value={rejoinLink(code, links[g.id]!)} onFocus={(e) => e.currentTarget.select()} aria-label={`Re-join link for ${g.name}`} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The Gallery as a strip of masks: in the Foyer and the guests' menu, never in the play area. */
export function GalleryStrip({ gallery, you }: { gallery: GuestView["gallery"]; you: string }) {
  if (gallery.length === 0) return null;
  return (
    <section className="gallery" aria-label="The Gallery">
      <h3 className="sheet-title">The Gallery · {gallery.length}</h3>
      <ul className="gallery-strip">
        {gallery.map((o) => <li key={o.id} title={o.name}><MaskIcon mask={o.mask} size={28} /><span className="small">{o.id === you ? "You" : o.name}</span></li>)}
      </ul>
    </section>
  );
}

/** The band an onlooker sees over the stage: they watch, and act on nothing. */
function WatchBand() {
  return <p className="watch-band" role="status">Watching from the Gallery</p>;
}

/** "I'm with the Host in person": captions only here, with the Host's phone playing the narration and the music. */
export function InPersonSwitch({ view, act }: { view: GuestView; act: Act }) {
  if (view.you === view.host) return <p className="hint">Your phone plays the narration and the music for guests with you in person.</p>;
  return (
    <label>
      <input type="checkbox" checked={view.inPerson} onChange={(e) => act({ type: "setInPerson", inPerson: e.target.checked })} /> I'm with the Host in person
    </label>
  );
}

/** The Cipher's guests: you on the left, your opponent on the right. Outside a game (the Prelude), Ana and Ben. */
type Pair = { me: PublicGuest; them: PublicGuest; /** An onlooker is watching: no "You", no keypad. */ watching?: boolean };

/** The match header: both masks with their series pips. The phase and the clock are the shell's. */
function CipherHead({ pair, wins }: { pair: Pair; wins: Record<string, number> }) {
  return (
    <div className="weave-head cipher-head">
      {[pair.me, pair.them].map((g, i) => (
        <div key={g.id} className={`weave-who${i === 1 ? " right" : ""}`}>
          <MaskIcon mask={g.mask} size={34} />
          <div>
            <div>{i === 0 && !pair.watching ? "You" : g.name}</div>
            <div className="weave-pips" aria-label={`${wins[g.id] ?? 0} of 2 matches`}>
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
    <div ref={rowRef} className={`tiles${small ? " sm" : ""}${editable ? " editable" : ""}`} role="group" aria-label={label}>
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
              {t !== null && clue && <i aria-label={clue}>{CLUE_MARKS[clue]}</i>}
            </span>
          );
        }
        return (
          <button
            key={i}
            type="button"
            data-cipher-slot={i}
            className={cls}
            aria-label={`Slot ${i + 1}: ${t ?? "empty"}`}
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
  return (
    <div className="keypad">
      <p className={`check${statusClass ? ` ${statusClass}` : ""}`} role="status">{status}</p>
      <div className="kb">
        {keys.map((t) => <button key={t} type="button" onClick={() => onType(t)}>{t}</button>)}
        <button type="button" className="wide half" disabled={!hasTiles} onClick={onClear}>Clear</button>
        <button type="button" className="wide half" disabled={!canDeleteTile} onClick={onDelete}>⌫ Delete</button>
      </div>
      <DockSlot><button className="primary" disabled={!canSubmit} onClick={onSubmit}>{submit}</button></DockSlot>
    </div>
  );
}

/** The secret phase: your secret as paper tiles, checked as you build it, with the keyboard docked below. */
function SecretPhase({ view, now, act, pair, wins }: { view: CipherView; now: number; act: Act; pair: Pair; wins: Record<string, number> }) {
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
            <div className="panel-label"><MaskIcon mask={g.mask} size={24} /> {g.name}'s secret · {view.ready > 0 ? "being sealed" : "building…"}</div>
            <Tiles tiles={[]} length={n} hidden label={`${g.name}'s secret`} />
          </div>
        ))}
        <p className="ready"><b>{view.ready} of 2</b> secrets sealed</p>
      </div>
    );
  }
  return (
    <div className="fit cipher-fit">
      <div className="panel">
        <div className="panel-label"><MaskIcon mask={pair.them.mask} size={24} /> {pair.them.name}'s secret · {view.ready > (sealed ? 1 : 0) ? "sealed" : "building…"}</div>
        <Tiles tiles={[]} length={n} hidden label={`${pair.them.name}'s secret`} />
      </div>
      <div className="panel">
        <div className="panel-label">{sealed ? "Your secret · sealed" : "Your secret"}</div>
        <Tiles
          tiles={sealed ? view.secret! : editor.row.slots}
          length={n}
          cursor={sealed ? undefined : editor.row.cursor}
          onSelect={sealed ? undefined : editor.onSelect}
          onMove={sealed ? undefined : editor.onMove}
          label="Your secret"
        />
      </div>
      {sealed && <p className="ready"><b>{view.ready} of 2</b> secrets sealed</p>}
      {!sealed && (
        <Keypad
          hasTiles={count > 0}
          canDeleteTile={canDelete(editor.row)}
          keys={view.tiles}
          submit={`Seal my secret · ${view.ready} of 2`}
          canSubmit={check.ok}
          status={count === 0 ? "Build a true 9-tile equation." : check.ok ? "✓ A valid secret" : `✕ ${check.reason}`}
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
  const n = view.secretLength;
  const mine = view.turns.map((t) => t.mine);
  const theirs = view.turns.map((t) => t.theirs);
  const current = view.step === "turns";
  const opponentSecret = secretRow(mine, view.opponentSecret, n);
  const row = (r: ClueRow | null, i: number, who: string) =>
    r && r.tiles.length ? <Tiles tiles={r.tiles} clues={r.clues} length={n} small={who !== "Your"} flip={flip} label={`${who} guess ${i + 1}`} /> : <div className="emptyrow">No guess</div>;
  const theirBoard = (
    <section className="board board-theirs" aria-label={`${pair.them.name}'s guesses`}>
      <h3 className="board-who"><MaskIcon mask={pair.them.mask} size={22} /> {pair.them.name}'s guesses <span className="board-sub">at {pair.watching ? `${pair.me.name}'s` : "your"} secret</span></h3>
      <Line n="🔒" className="secretline"><Tiles tiles={view.secret ?? []} length={n} small label={pair.watching ? `${pair.me.name}'s secret` : "Your secret"} /></Line>
      <div className="board-rows">
        {theirs.map((r, i) => <Line key={i} n={i + 1}>{row(r, i, `${pair.them.name}'s`)}</Line>)}
        {current && (
          <Line n={theirs.length + 1}><Tiles tiles={[]} length={n} small hidden={view.opponentGuessed} label={`${pair.them.name}'s guess`} /></Line>
        )}
      </div>
      {current && !pair.watching && <div className="board-note" role="status">{view.opponentGuessed ? `${pair.them.name} has guessed.` : `${pair.them.name} is guessing…`}</div>}
    </section>
  );
  const myBoard = (
    <section className="board board-mine" aria-label="Your guesses">
      <h3 className="board-who"><MaskIcon mask={pair.me.mask} size={22} /> {pair.watching ? `${pair.me.name}'s` : "Your"} guesses <span className="board-sub">at {pair.them.name}'s secret</span></h3>
      <Line n="🔒" className="secretline">
        <Tiles tiles={opponentSecret} clues={view.opponentSecret ? undefined : opponentSecret.map((t) => (t ? "green" : null))} length={n} hidden label={`${pair.them.name}'s secret`} />
      </Line>
      <div className="board-rows">
        {mine.map((r, i) => <Line key={i} n={i + 1}>{row(r, i, pair.watching ? `${pair.me.name}'s` : "Your")}</Line>)}
        {current && (
          <Line n={mine.length + 1} className={view.guess ? "locked" : "drafting"}>
            <Tiles
              tiles={view.guess ?? editor?.row.slots ?? []}
              length={n}
              cursor={view.guess || !editor ? undefined : editor.row.cursor}
              onSelect={view.guess || !editor ? undefined : editor.onSelect}
              onMove={view.guess || !editor ? undefined : editor.onMove}
              label="Your guess"
            />
          </Line>
        )}
      </div>
      {current && !pair.watching && <div className="board-note">{view.guess ? `Locked in. Waiting for ${pair.them.name}.` : "Your guess for this turn"}</div>}
    </section>
  );
  return <div className="boards">{theirBoard}{myBoard}</div>;
}

/** The turns: the header, the facing boards, and the tile keyboard docked below them. */
function TurnsPhase({ view, now, act, pair, wins, matchNo }: { view: CipherView; now: number; act: Act; pair: Pair; wins: Record<string, number>; matchNo: number }) {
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
          submit={`Submit guess · ${view.ready} of 2`}
          canSubmit={full !== null}
          status={full ? "Any 9 tiles. It doesn't have to be true." : `${count} of ${n} tiles`}
          onType={editor.onType}
          onDelete={editor.onDelete}
          onClear={editor.onClear}
          onSubmit={() => full && act({ type: "submitGuess", tiles: full })}
        />
      )}
    </div>
  );
}

const SCENE_CLUES: Partial<Record<PreludeScene, Clue[]>> = { green: ["green"], yellow: ["green", "yellow"], red: ["green", "yellow", "red"] };

/** The Prelude's picture for a scene, drawn with the match's real tiles and boards, played by Ana and Ben. */
function PreludeScreen({ prelude, scene, beat }: { prelude: PreludeView; scene: PreludeScene | undefined; beat: number }) {
  const picture = prelude.pictures[beat];
  const quad = prelude.quadrilles[beat];
  const vigil = prelude.vigils[beat];
  const hand = prelude.maskedHands[beat];
  if (hand) return <div className="prelude-masked-hand" style={{ pointerEvents: "none" }} aria-live="off"><MaskedHandScreen view={hand} guests={PRELUDE_TABLE_GUESTS.filter((g) => g.id in hand.stacks)} you="ana" act={() => {}} demo /></div>;
  if (vigil) return <div className="prelude-vigil" style={{ pointerEvents: "none" }} aria-live="off"><VigilScreen view={vigil} guests={PRELUDE_GUESTS} you="ana" now={0} act={() => {}} demo /></div>;
  if (quad) return <div className="prelude-quadrille" style={{ pointerEvents: "none" }} aria-live="off"><QuadrilleScreen view={quad.view} guests={PRELUDE_GUESTS} you="ana" now={0} act={() => {}} lit={quad.light} demo /></div>;
  // The Weave's Prelude draws the match's real screen from the picture the engine built, for Ana to watch Ben.
  if (picture) return <div className="prelude-weave" style={{ pointerEvents: "none" }} aria-live="off"><WeaveScreen view={picture} guests={PRELUDE_GUESTS} you="ana" now={0} act={() => {}} demo /></div>;
  const ex = prelude.example;
  if (!ex) return null;
  const n = prelude.secretLength;
  if (scene === "title") return <p className="prelude-cast">{PRELUDE_GUESTS.map((g) => <span key={g.id}><MaskIcon mask={g.mask} size={44} /> {g.name}</span>)}</p>;
  if (scene === "tiles" || scene === "rules") {
    return (
      <>
        <div className="symbols" aria-label="The tiles">{prelude.tiles.map((t, i) => <span key={t} className="t" style={{ animationDelay: `${i * 80}ms` }}>{t}</span>)}</div>
        {scene === "rules" && <Tiles tiles={ex.anaSecret} length={n} label="Ana's secret" />}
      </>
    );
  }
  const shown = SCENE_CLUES[scene ?? "win"];
  // A clue not yet taught is drawn as a plain tile.
  const row = (r: ClueRow): ClueRow => ({ tiles: r.tiles, clues: r.clues.map((c) => (!shown || shown.includes(c) ? c : null)) as unknown as Clue[] });
  const guessed = scene !== "secrets";
  const view: CipherView = {
    type: "cipher", step: "turns", secret: ex.anaSecret, opponentSecret: null, submitted: false, ready: 0, deadline: null, tiles: prelude.tiles, secretLength: n,
    turns: scene === "guesses" || !guessed ? [] : [{ mine: row(ex.turn.mine), theirs: row(ex.turn.theirs) }],
    guess: null, opponentGuessed: false,
  };
  return <Boards view={{ ...view, step: "done" }} editor={null} pair={{ me: PRELUDE_GUESTS[0]!, them: PRELUDE_GUESTS[1]! }} flip />;
}

/** The Prelude, then think time: a full-screen card, with both phones reading the same beat off the game's clock. */
function IntroPhase({ intro, now, act, name, matchNo, watching, salon }: { intro: IntroView; now: number; act: Act; name: string; matchNo: number; watching: boolean; salon: boolean }) {
  const p = intro.prelude;
  const beat = p ? preludeBeatAt(p.beats, now - p.startedAt) : null;
  const current = p && beat !== null ? p.beats[beat]! : null;
  const prelude = intro.step === "prelude";
  return (
    <section className={`intro${prelude ? " prelude" : ""}`}>
      {p && <div className="stepbar" aria-hidden="true">{p.beats.map((_, i) => <span key={i} className={beat !== null && i <= beat ? "on" : ""} />)}</div>}
      {(!current || current.scene === "title" || !prelude) && (
        <div className="intro-title">
          <p className="kicker">{`Match ${matchNo} of the ${salon ? "Soirée" : "series"}`}</p>
          <h1>{name}</h1>
          {!prelude && <p className="muted">{watching ? "Think time: the guests plan their strategy." : "Think time: plan your strategy."}</p>}
        </div>
      )}
      {p && current && (
        <div className="intro-stage" key={beat}>
          <PreludeScreen prelude={p} scene={current.scene} beat={beat!} />
          <p className="prelude-caption" role="status">{current.caption}</p>
        </div>
      )}
      {!watching && <DockSlot>
        {prelude ? (
          <button className="primary" disabled={intro.acted} onClick={() => act({ type: "skipPrelude" })}>Skip the Prelude · {intro.ready} of {intro.of}</button>
        ) : (
          <>
            <button className="primary" disabled={intro.acted} onClick={() => act({ type: "ready" })}>I'm ready · {intro.ready} of {intro.of}</button>
            <button className="secondary" onClick={() => act({ type: "replayPrelude" })}>▶ Replay the Prelude</button>
          </>
        )}
      </DockSlot>}
    </section>
  );
}

/** The Rules card, as a panel of its own that scrolls inside itself. */
function RulesCard({ card, matchId }: { card: RulesCardData; matchId: string }) {
  const list = (heading: string, items: string[]) => (
    <div className="rules-section">
      <h4>{heading}</h4>
      <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
    </div>
  );
  return (
    <section className="rules-card" aria-label="Rules card">
      <div className="rules-section">
        <h4>Goal</h4>
        <p>{card.goal}</p>
      </div>
      {list("How it plays", card.play)}
      {list("Winning", card.win)}
      {list("Key limits", card.limits)}
      {matchId === "the-quadrille" && (
        <div className="rules-section">
          <h4>The five Figures</h4>
          <FigurePatterns figures={FIGURES} />
        </div>
      )}
    </section>
  );
}

/** Leaving forfeits the series, so it asks first. */
function LeaveButton({ act, salon, onDone }: { act: Act; salon: boolean; onDone: () => void }) {
  return (
    <ConfirmAction
      label="Leave"
      dialogLabel={salon ? "Leave the Soirée" : "Leave the series"}
      message={salon ? "Leave the Soirée? You finish last from now on, below every guest who stays; the others play on." : "Leave and forfeit the series? Your opponent wins at once."}
      confirmLabel="Yes, leave"
      cancelLabel="Stay"
      onConfirm={() => { act({ type: "leave" }); onDone(); }}
    />
  );
}

/** Ending the game closes the series or Soirée for everyone with no winner declared. */
function EndGameButton({ act, salon, onDone }: { act: Act; salon: boolean; onDone: () => void }) {
  return (
    <ConfirmAction
      label="End game"
      dialogLabel="End the game"
      message={salon ? "End the Soirée for everyone? No winner will be declared." : "End the series for everyone? No winner will be declared."}
      confirmLabel="Yes, end game"
      cancelLabel="Keep playing"
      onConfirm={() => { act({ type: "endGame" }); onDone(); }}
    />
  );
}

const isActiveHost = (view: InGame): boolean =>
  view.you === view.host && !view.series?.standings?.some((s) => s.guest === view.you && s.left);

/** The one menu sheet: the Rules card, Host pause/resume, the in-person switch, the guests, End game (Host) and Leave. */
function MenuSheet({ view, code, links, act, onClose }: { view: InGame; code: string; links: Record<string, string>; act: Act; onClose: () => void }) {
  const [rules, setRules] = useState(false);
  const rulesMatch = view.phase === "match" ? view.match : null;
  const inSeries = view.phase !== "ended";
  const hasLeft = Boolean(view.series?.standings?.some((s) => s.guest === view.you && s.left));
  const isHost = isActiveHost(view);
  return (
    <Sheet label="Menu" onClose={onClose}>
      {rulesMatch && (
        <>
          <button className="secondary" aria-expanded={rules} onClick={() => setRules(!rules)}>{rules ? "Hide the rules" : "Rules"}</button>
          {rules && <RulesCard card={rulesMatch.rulesCard} matchId={rulesMatch.matchId} />}
        </>
      )}
      {inSeries && isHost && (
        <button className="secondary" onClick={() => { act({ type: view.paused ? "resume" : "pause" }); onClose(); }}>
          {view.paused ? "▶ Resume game" : "⏸ Pause game"}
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
        <button className="destructive" onClick={() => { forgetSeat(); location.href = "/"; }}>Leave</button>
      )}
    </Sheet>
  );
}

type InGame = Exclude<GuestView, { phase: "foyer" }>;

/** What the finished match was, in a line: "You cracked Ben's secret". */
function unmaskingHeadline(view: InGame, m: FinishedMatchView): string {
  const { me, them } = pairOf(view);
  const tie = "tie" in m.result;
  if (isOnlooker(view)) {
    const winner = "winner" in m.result ? view.guests.find((g) => g.id === (m.result as { winner: string }).winner)?.name : null;
    if (m.view.type === "cipher") return tie ? `${me.name} and ${them.name} cracked each other's secrets` : `${winner} cracked the other's secret`;
    return tie ? `${m.name} ended in a tie` : `${winner} won ${m.name}`;
  }
  const won = !tie && "winner" in m.result && m.result.winner === view.you;
  if (m.view.type === "cipher") return tie ? "You cracked each other's secrets" : won ? `You cracked ${them.name}'s secret` : `${them.name} cracked your secret`;
  return tie ? `${m.name} ended in a tie` : won ? `You won ${m.name}` : `${them.name} won ${m.name}`;
}

/** The unmasking: the finished match as it ended, secrets and all, under a line saying how it went. */
function Unmasking({ view, match, now, act }: { view: InGame; match: FinishedMatchView; now: number; act: Act }) {
  const v = match.view;
  const salon = view.kind === "salon";
  return (
    <section className="panel unmasking fade-in" aria-label="The unmasking">
      <p className="kicker">The unmasking · {match.name}</p>
      <h2 className="serif">{salon ? `${match.name}: the Ranking` : unmaskingHeadline(view, match)}</h2>
      {salon && <RankingList ranking={match.ranking} points={view.series?.soiree?.rankings[view.series.soiree.rankings.length - 1]?.points ?? []} name={(id) => (!isOnlooker(view) && id === view.you ? "You" : nameOf(view, id))} />}
      {!v ? null : v.type === "quadrille" ? <QuadrilleScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={isOnlooker(view)} />
        : v.type === "weave" ? <WeaveScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={isOnlooker(view)} />
        : v.type === "vigil" ? (match.vigil ? <VigilUnmasked unmasking={match.vigil} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} /> : null)
        : v.type === "maskedHand" ? (match.maskedHand ? <MaskedHandUnmasked unmasking={match.maskedHand} guests={view.guests} you={viewpoint(view)} demo={isOnlooker(view)} table={salon} /> : null)
        : <TurnsPhase view={v} now={now} act={act} pair={pairOf(view)} wins={view.series?.wins ?? {}} matchNo={Math.max(1, matchNoOf(view) - (view.phase === "break" ? 1 : 0))} />}
    </section>
  );
}

const nameOf = (view: Exclude<GuestView, { phase: "foyer" }>, id: string) => view.guests.find((g) => g.id === id)?.name ?? "";

/** "1 – 0": your matches won, then the other guest's; in a Salon, your Soirée points. */
function seriesScore(view: Exclude<GuestView, { phase: "foyer" }>): string | null {
  if (view.kind === "salon") return salonScore(view, isOnlooker(view));
  const { me, them } = pairOf(view), wins = view.series?.wins ?? {};
  return `${wins[me.id] ?? 0} – ${wins[them.id] ?? 0}`;
}

/** The end screen: the series winner, the score, each match's result, then Rematch, One more and Leave. */
function EndScreen({ view, now, act }: { view: Extract<GuestView, { phase: "ended" }>; now: number; act: Act }) {
  const series = view.series;
  if (view.kind === "salon") return <SalonEnd view={view} now={now} act={act} />;
  const name = (id: string) => nameOf(view, id);
  const watching = isOnlooker(view);
  const kicker = !series ? "The last curtain"
    : watching ? (series.forfeitedBy ? `${name(series.forfeitedBy)} left, so the series goes to the other guest` : !series.winner ? "The Host ended the game early" : "The series")
    : series.forfeitedBy ? (series.forfeitedBy === view.you ? `You left, so the series goes to ${name(series.winner ?? "")}` : `${name(series.forfeitedBy)} left, so the series goes to you`)
    : !series.winner ? "The Host ended the game early"
    : "The series";
  return (
    <section className="series-end fade-in">
      {view.match && <Unmasking view={view} match={view.match} now={now} act={act} />}
      <div className="center">
        <p className="kicker">{kicker}</p>
        <h1>{!series?.winner ? "The game is over" : series.winner === view.you && !watching ? "You win the series" : `${name(series.winner)} wins the series`}</h1>
        {series && <h2 className="serif series-score">{seriesScore(view)}</h2>}
      </div>
      {series?.standings?.map((row) => (
        <div key={row.guest} className="panel row spread">
          <b className="serif">{name(row.guest)}</b>
          <span className="small">{row.left ? "Left" : `${series.soiree!.points[row.guest] ?? 0} points`}</span>
        </div>
      ))}
      {series?.results.map((r, i) => (
        <div key={i} className="panel row spread">
          <b className="serif">Match {i + 1} · {r.name}</b>
          <span className="small">{r.winner === view.you && !watching ? "You won" : `${name(r.winner)} won`}</span>
        </div>
      ))}
      {view.oneMore && <OneMore one={view.oneMore} act={act} watching={isOnlooker(view)} />}
      {series && !isOnlooker(view) && (
        <DockSlot>
          <button className="primary" disabled={series.rematched} onClick={() => act({ type: "rematch" })}>{series.rematched ? "Rematch ✓" : "Rematch"} · {series.rematchReady} of {series.rematchOf}</button>
        </DockSlot>
      )}
    </section>
  );
}

/** A Salon's end screen: the last unmasking, the winner or winners, the Soirée score with "Left" below, every match's Ranking, then Rematch and One more. */
function SalonEnd({ view, now, act }: { view: Extract<GuestView, { phase: "ended" }>; now: number; act: Act }) {
  const series = view.series;
  const soiree = series?.soiree ?? null;
  const watching = isOnlooker(view);
  const name = (id: string) => (!watching && id === view.you ? "You" : nameOf(view, id));
  return (
    <section className="series-end fade-in">
      {view.match && <Unmasking view={view} match={view.match} now={now} act={act} />}
      <div className="center">
        <p className="kicker">{soiree && soiree.winners.length > 0 ? "The Soirée" : "The Host ended the game early"}</p>
        <h1>{soiree ? winnersLine(view, soiree) : "The game is over"}</h1>
      </div>
      {soiree && <SoireeScoreboard view={view} soiree={soiree} />}
      {soiree?.rankings.map((r, i) => (
        <div key={i} className="panel">
          <b className="serif">Match {i + 1} · {r.name}</b>
          <RankingList ranking={r.ranking} points={r.points} name={name} label={`Match ${i + 1} Ranking`} />
        </div>
      ))}
      {view.oneMore && <OneMore one={view.oneMore} act={act} watching={watching} />}
      {series && !watching && (
        <DockSlot>
          <button className="primary" disabled={series.rematched} onClick={() => act({ type: "rematch" })}>{series.rematched ? "Rematch ✓" : "Rematch"} · {series.rematchReady} of {series.rematchOf}</button>
        </DockSlot>
      )}
    </section>
  );
}

/** One more: the Host picks a match (unplayed first), then each guest accepts. */
function OneMore({ one, act, watching }: { one: OneMoreView; act: Act; watching: boolean }) {
  return (
    <div className="panel">
      <p className="kicker">One more</p>
      <div className="row">
        {one.choices.map((c) => (
          <button key={c.id} disabled={!one.canPick} aria-pressed={one.picked === c.id} onClick={() => act({ type: "pickOneMore", match: c.id })}>{c.name}{c.played ? " (played)" : ""}</button>
        ))}
      </div>
      {!one.canPick && !one.picked && !watching && <p className="small muted">The Host picks a match.</p>}
      {one.picked && !watching && (
        <button disabled={one.acceptedByYou} onClick={() => act({ type: "acceptOneMore" })}>{one.acceptedByYou ? "One more ✓" : "One more"} · {one.accepted} of {one.of}</button>
      )}
    </div>
  );
}

/** The break: the series so far, in large type, and the next match. */
function BreakScreen({ view, now, act }: { view: Extract<GuestView, { phase: "break" }>; now: number; act: Act }) {
  if (view.kind === "salon") return <SalonBreak view={view} now={now} act={act} />;
  const results = view.series?.results ?? [];
  const last = results[results.length - 1];
  return (
    <section className="break fade-in">
      <CipherHead pair={pairOf(view)} wins={view.series?.wins ?? {}} />
      <Unmasking view={view} match={view.match} now={now} act={act} />
      <div className="center break-body">
        <p className="kicker">The series so far</p>
        <h1 className="break-score">{seriesScore(view)}</h1>
        {last && <p className="small muted">Match {results.length}, {last.name}, went to {last.winner === view.you && !isOnlooker(view) ? "you" : nameOf(view, last.winner)}.</p>}
        <p>Next: match {matchNoOf(view)}, <b className="serif break-next">{view.next.name}</b></p>
        <p className="muted small break-summary">{view.next.rulesSummary}</p>
        <p className="small muted">The break carries on by itself.</p>
        {!isOnlooker(view) && (
          <DockSlot>
            <button className="primary" disabled={view.readied} onClick={() => act({ type: "ready" })}>Ready · {view.ready} of {view.of}</button>
          </DockSlot>
        )}
      </div>
    </section>
  );
}

/** A Salon's break: the unmasking, the Soirée score so far and the next match; "2 of 5 ready" on the docked button. */
function SalonBreak({ view, now, act }: { view: Extract<GuestView, { phase: "break" }>; now: number; act: Act }) {
  const soiree = view.series?.soiree ?? null;
  const done = soiree?.rankings.length ?? 0;
  return (
    <section className="break fade-in">
      <Unmasking view={view} match={view.match} now={now} act={act} />
      <div className="center break-body">
        <p className="kicker">The Soirée so far</p>
        {soiree && <SoireeScoreboard view={view} soiree={soiree} />}
        <p>Next: match {done + 1}, <b className="serif break-next">{view.next.name}</b></p>
        <p className="muted small break-summary">{view.next.rulesSummary}</p>
        <p className="small muted">The break carries on by itself.</p>
        {!isOnlooker(view) && (
          <DockSlot>
            <button className="primary" disabled={view.readied} onClick={() => act({ type: "ready" })}>Ready · {view.ready} of {view.of}</button>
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
  const v = view.match.view;
  const demo = isOnlooker(view);
  if (view.kind === "salon" && v?.type !== "maskedHand") {
    // The Salon's table: the other guests above the stage in seat order, you below it, the onlookers' table neutral.
    return <SalonTable view={view} onlooker={demo}>{v ? <p className="muted center">{view.match.name}</p> : <p className="muted center">{view.match.name} is under way.</p>}</SalonTable>;
  }
  if (!v) return null;
  if (v.type === "quadrille") return <div className={demo ? "watched" : undefined}><QuadrilleScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={demo} /></div>;
  if (v.type === "weave") return <div className={demo ? "watched" : undefined}><WeaveScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={demo} /></div>;
  if (v.type === "vigil") return <div className={demo ? "watched" : undefined}><VigilScreen view={v} guests={view.guests} you={viewpoint(view)} now={now} act={act} demo={demo} /></div>;
  if (v.type === "maskedHand") return <div className={demo ? "watched" : undefined}><MaskedHandScreen view={v} guests={view.guests} you={viewpoint(view)} act={act} demo={demo} /></div>;
  const wins = view.series?.wins ?? {};
  return v.step === "secret"
    ? <SecretPhase view={v} now={now} act={act} pair={pairOf(view)} wins={wins} />
    : <TurnsPhase view={v} now={now} act={act} pair={pairOf(view)} wins={wins} matchNo={matchNoOf(view)} />;
}

/** The header's phase label and the clock it runs, for the screen being shown. */
function headerFor(view: InGame): { phase: string; deadline: number | null; lowMs?: number } {
  if (view.phase === "break") return { phase: "Break", deadline: view.deadline, lowMs: 10_000 };
  if (view.phase === "ended") return { phase: view.kind === "salon" ? "The Soirée" : "The series", deadline: null };
  const m = view.match;
  if (m.intro) return { phase: m.intro.step === "prelude" ? "Prelude" : "Think time", deadline: m.intro.deadline, lowMs: m.intro.step === "prelude" ? 0 : 10_000 };
  const v = m.view;
  if (!v) return { phase: `Match ${matchNoOf(view)} · ${m.name}`, deadline: null };
  if (v.type === "quadrille") return { phase: `Round ${v.round}`, deadline: v.deadline, lowMs: v.penalty ? 10_000 : 30_000 };
  if (v.type === "vigil") return { phase: `Lot ${v.lot} of ${v.lots}`, deadline: v.step === "burning" ? null : v.deadline, lowMs: 0 };
  if (v.type === "maskedHand") {
    const active = v.step === "betting" || v.step === "accusing";
    return { phase: `Deal ${v.deal} of ${v.deals}`, deadline: v.turn?.deadline ?? v.deadline, lowMs: active ? 5_000 : 0 };
  }
  if (v.type === "weave") return { phase: m.name, deadline: v.deadline };
  return { phase: v.step === "secret" ? "Build your secret" : `Match ${matchNoOf(view)} · Turn ${v.turns.length + 1}`, deadline: v.deadline };
}

/** The key that changes when the screen does, so the phases cross-fade under the header. */
function phaseKeyOf(view: InGame): string {
  if (view.phase !== "match") return view.phase;
  return view.match.intro ? `intro-${view.match.intro.step}-${matchNoOf(view)}` : `play-${matchNoOf(view)}`;
}

/** Opaque overlay covering the play area while the Host has paused the game, hiding all boards, hands, clues, and cards. */
function PauseOverlay({ view, act, error }: { view: InGame; act: Act; error: string | null }) {
  const isHost = isActiveHost(view);
  const vigilBurning = view.phase === "match" && view.match.view?.type === "vigil" && view.match.view.step === "burning";
  return (
    <div className="pause-overlay fade-in" role="dialog" aria-modal="true" aria-label="Paused by Host">
      <div className="pause-badge" aria-hidden="true">⏸</div>
      <p className="kicker">Play paused</p>
      <h2>Paused by Host</h2>
      <p className="muted small pause-note">
        {vigilBurning
          ? "Your Candle is safe. Resuming starts a 3-second countdown before Candles burn."
          : "The clock is frozen and play is hidden until the Host resumes."}
      </p>
      {isHost ? (
        <button className="primary pause-resume" onClick={() => act({ type: "resume" })}>▶ Resume</button>
      ) : (
        <p className="ready">Waiting for the <b>Host</b> to resume.</p>
      )}
      {error && <p className="error pause-error" role="alert">{error}</p>}
    </div>
  );
}

/** The screens once the Host has started: the match, then the end screen, all in one shell. */
export function Game({ view, offset, act, error, code, links }: { view: InGame; offset: number; act: Act; error: string | null; code: string; links: Record<string, string> }) {
  const now = useServerNow(offset);
  const displayNow = view.paused ? view.paused.at : now;
  const notice = useSound(view, displayNow);
  const [menu, setMenu] = useState(false);
  const head = headerFor(view);
  const isHost = isActiveHost(view);
  const canPause = isHost && (view.phase === "match" || view.phase === "break") && !view.paused;
  const pauseBtn = canPause ? (
    <button className="secondary small pause-button" aria-label="Pause game" onClick={() => act({ type: "pause" })}>
      <span aria-hidden="true">⏸</span> Pause
    </button>
  ) : undefined;
  return (
    <>
      <Shell
        phaseKey={phaseKeyOf(view)}
        watching={isOnlooker(view)}
        overlay={view.paused ? <PauseOverlay view={view} act={act} error={error} /> : undefined}
        header={
          <ShellHeader
            phase={head.phase}
            deadline={head.deadline}
            now={displayNow}
            score={view.series ? seriesScore(view) : null}
            lowMs={head.lowMs}
            paused={Boolean(view.paused)}
            onMenu={() => setMenu(true)}
            action={pauseBtn}
          />
        }
      >
        {isOnlooker(view) && <WatchBand />}
        <Caption narrator={view.narrator} now={displayNow} />
        {notice && <p className="notice" role="status">{notice}</p>}
        {view.phase === "match" ? (
          view.match.intro
            ? <IntroPhase intro={view.match.intro} now={displayNow} act={act} name={view.match.name} matchNo={matchNoOf(view)} watching={isOnlooker(view)} salon={view.kind === "salon"} />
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
