import { useEffect, useState } from "react";
import type { ClientAction, GuestView, PublicGuest } from "../shared/types";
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

/** The screens once the Host has started. For now that is the end screen alone: the series comes next. */
export function Game({ view, offset, act, error, code, links }: { view: Exclude<GuestView, { phase: "foyer" }>; offset: number; act: Act; error: string | null; code: string; links: Record<string, string> }) {
  const now = useServerNow(offset);
  const notice = useSound(view, now);
  return (
    <div className="stage">
      <main className="stage-main">
        <Caption narrator={view.narrator} now={now} />
        {notice && <p className="notice" role="status">{notice}</p>}
        <p className="kicker">The last curtain</p>
        <h1>The game is over</h1>
        <ul>{view.guests.map((g) => <li key={g.id}><Name guest={g} /></li>)}</ul>
        <Party view={view} code={code} links={links} act={act} />
        {error && <p className="error">{error}</p>}
      </main>
    </div>
  );
}
