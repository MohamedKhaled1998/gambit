import { CODE_LENGTH, GUESTS_PER_GAME, MAX_NAME_LENGTH, type ClientAction, type GuestView } from "../shared/types";
import { MaskIcon } from "./mask";
import { InPersonSwitch } from "./screens";
import { useMusic } from "./audio";

type Act = (action: ClientAction) => void;

/** The house's opening card: host a game, or join one with an Invitation code. */
export function Home({ name, setName, code, setCode, error, host, join }: {
  name: string; setName: (n: string) => void; code: string; setCode: (c: string) => void; error: string | null; host: () => void; join: () => void;
}) {
  const named = name.trim().length > 0;
  return (
    <main className="entrance fade-in">
      <p className="kicker">A masquerade for two</p>
      <h1>Two-Faced</h1>
      <p className="muted entrance-lede">Two guests, a mask each, and a series: the best of three matches.</p>
      <label className="panel entrance-field">
        <span className="small muted">Your name</span>
        <input value={name} maxLength={MAX_NAME_LENGTH} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="panel">
        <p className="small muted entrance-step">Open a Foyer and invite the other guest</p>
        <button className="primary entrance-wide" disabled={!named} onClick={host}>Host a game</button>
      </div>
      <div className="entrance-or"><span>or</span></div>
      <label className="panel entrance-field center">
        <span className="small muted">Invitation code</span>
        <input className="entrance-code-input" value={code} maxLength={CODE_LENGTH} autoCapitalize="characters" autoComplete="off" spellCheck={false}
          placeholder={"·".repeat(CODE_LENGTH)} onChange={(e) => setCode(e.target.value.toUpperCase())} />
      </label>
      <button className="primary entrance-wide" disabled={!named || code.length !== CODE_LENGTH} onClick={join}>Join</button>
      {!named && <p className="hint">Give a name to host or join.</p>}
      {error && <p className="error">{error}</p>}
    </main>
  );
}

/** A third guest at the door. */
export function Full({ back }: { back: () => void }) {
  return (
    <main className="entrance fade-in">
      <p className="kicker">Two-Faced</p>
      <h1>This game is full</h1>
      <div className="panel">Two guests have already taken their seats. Ask the Host for a new Invitation code.</div>
      <button onClick={back}>Back</button>
    </main>
  );
}

/** The Foyer: the Invitation code in its frame, the guests with their masks, and the Host's start button. */
export function Foyer({ view, code, act, error }: { view: Extract<GuestView, { phase: "foyer" }>; code: string; act: Act; error: string | null }) {
  useMusic(view);
  const isHost = view.you === view.host;
  const seats = view.guests.length;
  return (
    <main className="entrance fade-in">
      <p className="kicker">Two-Faced</p>
      <h1>The Foyer</h1>
      <div className="panel center">
        <div className="small muted">Invitation code</div>
        <div className="foyer-code" aria-label={`Invitation code ${code.split("").join(" ")}`}>{code}</div>
      </div>
      <div className="panel foyer-guests">
        {view.guests.map((g) => (
          <div key={g.id} className="row spread foyer-guest">
            <div className="row">
              <MaskIcon mask={g.mask} size={34} />
              <span>{g.id === view.you ? "You" : g.name}</span>
              {g.id === view.host && <span className="muted small">· Host</span>}
            </div>
            {view.canRemove && g.id !== view.host && <button className="small" onClick={() => act({ type: "removeGuest", target: g.id })}>Remove</button>}
          </div>
        ))}
        {seats < GUESTS_PER_GAME && <div className="muted foyer-guest">Waiting for the other guest…</div>}
      </div>
      <p className="muted small">{seats} of {GUESTS_PER_GAME} seats taken.{isHost && seats < GUESTS_PER_GAME ? " Share the code with the other guest." : ""}</p>
      <InPersonSwitch view={view} act={act} />
      {isHost ? (
        <button className="primary foyer-start" disabled={!view.canStart} onClick={() => act({ type: "start" })}>Start the series · best of three</button>
      ) : (
        <p className="ready">Waiting for the <b>Host</b> to start the series.</p>
      )}
      {error && <p className="error">{error}</p>}
    </main>
  );
}
