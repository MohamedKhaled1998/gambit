import { useEffect, useState } from "react";
import type { CipherView, ClientAction, GuestView, PublicGuest } from "../shared/types";
import { checkSecret } from "../engine/cipher/secret";
import { MaskIcon } from "./mask";
import { rejoinLink } from "./connection";
import { Caption } from "./caption";
import { useSound } from "./audio";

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

/** The screens once the Host has started. For now that is the end screen alone: the series comes next. */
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
            <SecretPhase view={view.match.view} now={now} act={act} />
          </>
        ) : (
          <>
            <p className="kicker">The last curtain</p>
            <h1>The game is over</h1>
            <ul>{view.guests.map((g) => <li key={g.id}><Name guest={g} /></li>)}</ul>
          </>
        )}
        <Party view={view} code={code} links={links} act={act} />
        {error && <p className="error">{error}</p>}
      </main>
    </div>
  );
}
