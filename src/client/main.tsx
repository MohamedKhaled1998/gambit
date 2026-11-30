import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { CODE_LENGTH, GUESTS_PER_GAME, MAX_NAME_LENGTH, CLOSE_FULL, CLOSE_NO_SEAT, CLOSE_REMOVED, CLOSE_TAKEN_OVER, type GuestView, type SeatGrant } from "../shared/types";
import { claimRejoinLink, connect, forgetSeat, loadSeat, saveSeat } from "./connection";
import { MaskIcon } from "./mask";
import { Game, InPersonSwitch } from "./screens";
import { unlockOnFirstTap } from "./audio";

function App() {
  const [seat, setSeat] = useState(() => { claimRejoinLink(); return loadSeat(); });
  const [links, setLinks] = useState<Record<string, string>>({});
  const [view, setView] = useState<GuestView | null>(null);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState(new URLSearchParams(location.search).get("code") ?? "");
  const [pendingJoin, setPendingJoin] = useState<{ code: string; name: string } | null>(null);
  const [full, setFull] = useState(false);
  const link = useRef<ReturnType<typeof connect> | null>(null);

  useEffect(() => {
    const target = seat ? { code: seat.code, token: seat.token, join: undefined } : pendingJoin ? { code: pendingJoin.code, token: null, join: pendingJoin.name } : null;
    if (!target) return;
    const handlers = {
      onView: (v: GuestView, o: number) => { setError(null); setOffset(o); setView(v); },
      onError: setError,
      onRejoin: (guest: string, token: string) => setLinks((l) => ({ ...l, [guest]: token })),
      onClosed: (c: number) => {
        if (c === CLOSE_FULL) { setPendingJoin(null); setFull(true); }
        else if (c === CLOSE_NO_SEAT || c === CLOSE_REMOVED) { forgetSeat(); setSeat(null); setView(null); }
        else if (c === CLOSE_TAKEN_OVER) setError("This game is open in another tab.");
      },
    };
    const conn = connect(target.code, target.token, handlers, target.join);
    link.current = conn;
    return () => conn.close();
  }, [seat, pendingJoin]);

  useEffect(() => {
    // After joining, the server's seat message saved the token; pick it up.
    if (!seat && pendingJoin && view) setSeat(loadSeat());
  }, [seat, pendingJoin, view]);

  async function create() {
    const res = await fetch("/api/games", { method: "POST", body: JSON.stringify({ name }) });
    const grant = (await res.json()) as SeatGrant | { error: string };
    if ("error" in grant) return setError(grant.error);
    saveSeat({ code: grant.code, token: grant.token });
    setSeat({ code: grant.code, token: grant.token });
  }

  if (full) {
    return (
      <main>
        <h1>This game is full</h1>
        <p>Two guests have already taken their seats. Ask the Host for a new Invitation code.</p>
        <p><button onClick={() => { setFull(false); setError(null); setPendingJoin(null); }}>Back</button></p>
      </main>
    );
  }
  if (!seat && !view) {
    return (
      <main>
        <h1>Two-Faced</h1>
        <label>Your name<br /><input value={name} maxLength={MAX_NAME_LENGTH} onChange={(e) => setName(e.target.value)} /></label>
        <p><button disabled={!name.trim()} onClick={create}>Host a game</button></p>
        <label>Invitation code<br /><input value={code} maxLength={CODE_LENGTH} onChange={(e) => setCode(e.target.value.toUpperCase())} /></label>
        <p><button disabled={!name.trim() || code.length !== CODE_LENGTH} onClick={() => { setError(null); setPendingJoin({ code, name }); }}>Join</button></p>
        {error && <p className="error">{error}</p>}
      </main>
    );
  }
  if (!view) return <main><p>Taking your seat…</p>{error && <p className="error">{error}</p>}</main>;

  if (view.phase !== "foyer") return <Game view={view} offset={offset} code={seat?.code ?? ""} links={links} act={(a) => link.current?.act(a)} error={error} />;
  return (
    <main>
      <h1>The Foyer</h1>
      <p>Invitation code: <strong>{seat?.code}</strong></p>
      <ul>
        {view.guests.map((g) => (
          <li key={g.id}>
            <MaskIcon mask={g.mask} />
            <span style={{ flex: 1 }}>{g.name}{g.id === view.host ? " (Host)" : ""}</span>
            {view.canRemove && g.id !== view.host && <button onClick={() => link.current?.act({ type: "removeGuest", target: g.id })}>Remove</button>}
          </li>
        ))}
      </ul>
      <p><InPersonSwitch view={view} act={(a) => link.current?.act(a)} /></p>
      {view.canRemove && <button disabled={!view.canStart} onClick={() => link.current?.act({ type: "start" })}>Start (needs {GUESTS_PER_GAME} guests)</button>}
      {error && <p className="error">{error}</p>}
    </main>
  );
}

unlockOnFirstTap();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
