import { useEffect, useState } from "react";
import { CLUE_MARKS, PRELUDE_GUESTS, preludeBeatAt, type IntroView, type MatchSeen, type PreludeScene, type PreludeView, type CipherView, type Clue, type ClientAction, type ClueRow, type GuestView, type PublicGuest } from "../shared/types";
import { checkSecret } from "../engine/cipher/secret";
import { MaskIcon } from "./mask";
import { rejoinLink } from "./connection";
import { Caption } from "./caption";
import { useSound } from "./audio";
import { WeaveScreen } from "./weave";
import { FigurePatterns, QuadrilleScreen } from "./quadrille";
import { FIGURES } from "../content/quadrille";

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
    <details className="party">
      <summary>The guests</summary>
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
      <p><InPersonSwitch view={view} act={act} /></p>
    </details>
  );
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

/** The secret phase: a tile keyboard that says why a secret is invalid before it can be submitted. */
function SecretPhase({ view, now, act }: { view: CipherView; now: number; act: Act }) {
  const [tiles, setTiles] = useState<string[]>([]);
  if (view.submitted && view.secret) {
    return (
      <>
        <p className="kicker">Your secret</p>
        <p className="secret" aria-label="Your secret">{view.secret.join(" ")}</p>
        <p role="status">{view.ready} of 2 ready</p>
      </>
    );
  }
  const check = checkSecret(tiles);
  const left = view.deadline === null ? 0 : Math.max(0, Math.ceil((view.deadline - now) / 1000));
  return (
    <>
      <p className="kicker">Build your secret · {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      <p className="secret" aria-label="Your tiles">{tiles.length ? tiles.join(" ") : "…"}</p>
      <p role="status" className={check.ok ? "valid" : "invalid"}>{check.ok ? "✓ A valid secret" : `✕ ${check.reason}`}</p>
      <div className="keyboard">
        {view.tiles.map((t) => (
          <button key={t} disabled={tiles.length >= view.secretLength} onClick={() => setTiles([...tiles, t])}>{t}</button>
        ))}
      </div>
      <p>
        <button disabled={tiles.length === 0} onClick={() => setTiles(tiles.slice(0, -1))}>Undo</button>{" "}
        <button disabled={!check.ok} onClick={() => act({ type: "submitSecret", tiles })}>Submit (final)</button>
      </p>
      {view.ready > 0 && <p role="status">{view.ready} of 2 ready</p>}
    </>
  );
}

const clock = (view: CipherView, now: number) => {
  const left = view.deadline === null ? 0 : Math.max(0, Math.ceil((view.deadline - now) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
};

/** One row of a board: every tile sits under the matching secret tile, with its clue as colour and mark. */
function BoardRow({ row, length, typing, label }: { row: ClueRow | null; length: number; typing?: string[]; label: string }) {
  const tiles = row ? row.tiles : typing ?? [];
  return (
    <div className={`row${typing ? " typing" : ""}`} role="row" aria-label={label}>
      {Array.from({ length }, (_, i) => {
        const clue: Clue | undefined = row?.clues[i];
        return (
          <span key={i} role="cell" className={`tile${clue ? ` ${clue}` : ""}`}>
            {tiles[i] ?? ""}
            {clue && <small aria-label={clue}>{CLUE_MARKS[clue]}</small>}
          </span>
        );
      })}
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

/** Facing boards: your guesses against their secret on the left, theirs against yours on the right. */
function Boards({ view, typing }: { view: CipherView; typing: string[] | null }) {
  const n = view.secretLength;
  const mine = view.turns.map((t) => t.mine);
  const theirs = view.turns.map((t) => t.theirs);
  const current = view.step === "turns";
  const opponentSecret = secretRow(mine, view.opponentSecret, n);
  return (
    <div className="boards">
      <section className="board" aria-label="Your guesses">
        <p className="kicker">Your guesses</p>
        <div className="row secret-row" role="row" aria-label="Their secret">
          {opponentSecret.map((t, i) => <span key={i} role="cell" className={`tile secret${t ? " green" : ""}`}>{t || "?"}</span>)}
        </div>
        {mine.map((r, i) => <BoardRow key={i} row={r} length={n} label={`Your guess ${i + 1}`} />)}
        {current && (view.guess ? <BoardRow row={{ tiles: view.guess, clues: [] }} length={n} label="Your guess, waiting" /> : <BoardRow row={null} length={n} typing={typing ?? []} label="Your guess" />)}
      </section>
      <section className="board" aria-label="Their guesses">
        <p className="kicker">Their guesses</p>
        <div className="row secret-row" role="row" aria-label="Your secret">
          {(view.secret ?? []).map((t, i) => <span key={i} role="cell" className="tile secret">{t}</span>)}
        </div>
        {theirs.map((r, i) => <BoardRow key={i} row={r} length={n} label={`Their guess ${i + 1}`} />)}
        {current && <p className="hint" role="status">{view.opponentGuessed ? "They have guessed" : "They haven't guessed yet"}</p>}
      </section>
    </div>
  );
}

/** The turns: the boards, with the tile keyboard below them. */
function TurnsPhase({ view, now, act }: { view: CipherView; now: number; act: Act }) {
  const [tiles, setTiles] = useState<string[]>([]);
  const guessing = view.step === "turns" && !view.guess;
  // A new turn starts with an empty row.
  useEffect(() => { if (!view.guess) setTiles([]); }, [view.turns.length, view.guess]);
  return (
    <>
      {view.step === "turns" && <p className="kicker">Turn {view.turns.length + 1} · {clock(view, now)} · {view.ready} of 2 ready</p>}
      <Boards view={view} typing={guessing ? tiles : null} />
      {guessing && (
        <>
          <div className="keyboard">
            {view.tiles.map((t) => (
              <button key={t} disabled={tiles.length >= view.secretLength} onClick={() => setTiles([...tiles, t])}>{t}</button>
            ))}
          </div>
          <p>
            <button disabled={tiles.length === 0} onClick={() => setTiles(tiles.slice(0, -1))}>Undo</button>{" "}
            <button disabled={tiles.length !== view.secretLength} onClick={() => act({ type: "submitGuess", tiles })}>Guess (final)</button>
          </p>
        </>
      )}
    </>
  );
}

const SCENE_CLUES: Partial<Record<PreludeScene, Clue[]>> = { green: ["green"], yellow: ["green", "yellow"], red: ["green", "yellow", "red"] };

/** The Prelude's picture for a scene, drawn with the match's real tiles and boards, played by Ana and Ben. */
function PreludeScreen({ prelude, scene, beat }: { prelude: PreludeView; scene: PreludeScene | undefined; beat: number }) {
  const picture = prelude.pictures[beat];
  const quad = prelude.quadrilles[beat];
  if (quad) return <div className="prelude-quadrille" style={{ pointerEvents: "none" }} aria-live="off"><QuadrilleScreen view={quad.view} guests={PRELUDE_GUESTS} you="ana" now={0} act={() => {}} lit={quad.light} /></div>;
  // The Weave's Prelude draws the match's real screen from the picture the engine built, for Ana to watch Ben.
  if (picture) return <div className="prelude-weave" style={{ pointerEvents: "none" }} aria-live="off"><WeaveScreen view={picture} guests={PRELUDE_GUESTS} you="ana" now={0} act={() => {}} /></div>;
  const ex = prelude.example;
  if (!ex) return null;
  const n = prelude.secretLength;
  if (scene === "title") return <h1>{PRELUDE_GUESTS.map((g) => g.name).join(" and ")} play…</h1>;
  if (scene === "tiles" || scene === "rules") {
    return (
      <>
        <div className="keyboard" aria-label="The tiles">{prelude.tiles.map((t) => <button key={t} disabled>{t}</button>)}</div>
        {scene === "rules" && <p className="secret" aria-label="Ana's secret">{ex.anaSecret.join(" ")}</p>}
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
  return <Boards view={{ ...view, step: "done" }} typing={null} />;
}

/** The Prelude, then think time: both phones read the same beat off the game's clock. */
function IntroPhase({ intro, now, act }: { intro: IntroView; now: number; act: Act }) {
  const left = Math.max(0, Math.ceil((intro.deadline - now) / 1000));
  const p = intro.prelude;
  const beat = p ? preludeBeatAt(p.beats, now - p.startedAt) : null;
  const current = p && beat !== null ? p.beats[beat]! : null;
  return (
    <>
      <p className="kicker">{intro.step === "prelude" ? "The Prelude" : "Think time"} · {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      {p && current && <><PreludeScreen prelude={p} scene={current.scene} beat={beat!} /><p className="caption" role="status">{current.caption}</p></>}
      {intro.step === "prelude" ? (
        <p><button disabled={intro.acted} onClick={() => act({ type: "skipPrelude" })}>Skip the Prelude</button> {intro.ready} of 2 ready</p>
      ) : (
        <p>
          <button disabled={intro.acted} onClick={() => act({ type: "ready" })}>I'm ready</button>{" "}
          <button onClick={() => act({ type: "replayPrelude" })}>Replay the Prelude</button> {intro.ready} of 2 ready
        </p>
      )}
    </>
  );
}

/** The rules button, there all match: opens the Rules card. */
function RulesButton({ card, matchId }: { card: string; matchId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p><button aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close the rules" : "Rules"}</button></p>
      {open && <section className="rules-card" aria-label="Rules card">{card.split("\n\n").map((t, i) => <p key={i}>{t}</p>)}{matchId === "the-quadrille" && <FigurePatterns figures={FIGURES} />}</section>}
    </>
  );
}

/** The series score, by guest. */
function Score({ view }: { view: Exclude<GuestView, { phase: "foyer" }> }) {
  if (!view.series) return null;
  const { wins } = view.series;
  return <p className="kicker">Series: {view.guests.map((g) => `${g.name} ${wins[g.id] ?? 0}`).join(" · ")}</p>;
}

/** Leaving forfeits the series, so it asks first. */
function LeaveButton({ act }: { act: Act }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <p><button onClick={() => setAsking(true)}>Leave</button></p>;
  return (
    <p role="alertdialog">
      Leave and forfeit the series? Your opponent wins at once.{" "}
      <button onClick={() => act({ type: "leave" })}>Yes, leave</button> <button onClick={() => setAsking(false)}>Stay</button>
    </p>
  );
}

function EndScreen({ view, now, act }: { view: Extract<GuestView, { phase: "ended" }>; now: number; act: Act }) {
  const series = view.series;
  const name = (id: string) => view.guests.find((g) => g.id === id)?.name ?? "";
  return (
    <>
      <p className="kicker">The last curtain</p>
      <h1>{!series?.winner ? "The game is over" : series.winner === view.you ? "You win the series" : `${name(series.winner)} wins the series`}</h1>
      {series?.forfeitedBy && <p role="status">{series.forfeitedBy === view.you ? "You left, forfeiting the series." : `${name(series.forfeitedBy)} left, forfeiting the series.`}</p>}
      <Score view={view} />
      {series && series.results.length > 0 && (
        <ol>{series.results.map((r, i) => <li key={i}>{r.name}: {r.winner === view.you ? "you won" : `${name(r.winner)} won`}</li>)}</ol>
      )}
      {view.match && (
        <>
          {view.match.view.type === "quadrille" ? (
            <>
              <p role="status">{"tie" in view.match.result ? "A tie" : view.match.result.winner === view.you ? "You won the match" : "You lost the match"}</p>
              <QuadrilleScreen view={view.match.view} guests={view.guests} you={view.you} now={now} act={act} />
            </>
          ) : view.match.view.type === "weave" ? (
            <>
              <p role="status">{"tie" in view.match.result ? "A tie" : view.match.result.winner === view.you ? "You won the match" : "You lost the match"}</p>
              <WeaveScreen view={view.match.view} guests={view.guests} you={view.you} now={now} act={act} />
            </>
          ) : (
            <>
              <p role="status">{"tie" in view.match.result ? "A tie" : view.match.result.winner === view.you ? "You cracked it: you win" : "They cracked it first: you lose"}</p>
              <TurnsPhase view={view.match.view} now={now} act={act} />
            </>
          )}
        </>
      )}
      <ul>{view.guests.map((g) => <li key={g.id}><Name guest={g} /></li>)}</ul>
      {series && (
        <p>
          <button disabled={series.rematched} onClick={() => act({ type: "rematch" })}>Rematch</button> {series.rematchReady} of 2 ready
        </p>
      )}
    </>
  );
}

/** The running match's own screen, by match type. */
function MatchScreen({ view, now, act }: { view: Extract<GuestView, { phase: "match" }>; now: number; act: Act }) {
  const v = view.match.view!;
  if (v.type === "quadrille") return <QuadrilleScreen view={v} guests={view.guests} you={view.you} now={now} act={act} />;
  if (v.type === "weave") return <WeaveScreen view={v} guests={view.guests} you={view.you} now={now} act={act} />;
  return v.step === "secret" ? <SecretPhase view={v} now={now} act={act} /> : <TurnsPhase view={v} now={now} act={act} />;
}

/** The screens once the Host has started: the match, then the end screen. */
export function Game({ view, offset, act, error, code, links }: { view: Exclude<GuestView, { phase: "foyer" }>; offset: number; act: Act; error: string | null; code: string; links: Record<string, string> }) {
  const now = useServerNow(offset);
  const notice = useSound(view, now);
  return (
    <div className="stage">
      <main className="stage-main">
        <Caption narrator={view.narrator} now={now} />
        {notice && <p className="notice" role="status">{notice}</p>}
        {view.phase === "match" ? (
          <>
            <h1>{view.match.name}</h1>
            <Score view={view} />
            {view.match.intro ? <IntroPhase intro={view.match.intro} now={now} act={act} /> : <MatchScreen view={view} now={now} act={act} />}
            <RulesButton card={view.match.rulesCard} matchId={view.match.matchId} />
            <LeaveButton act={act} />
          </>
        ) : view.phase === "break" ? (
          <>
            <p className="kicker">Break · {Math.max(0, Math.ceil((view.deadline - now) / 1000))} s</p>
            <h1>Next: {view.next.name}</h1>
            <Score view={view} />
            <p>{view.next.rulesSummary}</p>
            <LeaveButton act={act} />
          </>
        ) : (
          <EndScreen view={view} now={now} act={act} />
        )}
        <Party view={view} code={code} links={links} act={act} />
        {error && <p className="error">{error}</p>}
      </main>
    </div>
  );
}
