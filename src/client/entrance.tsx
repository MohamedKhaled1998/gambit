import { CODE_LENGTH, MAX_NAME_LENGTH, SALON_MIN_GUESTS, SOIREE_LENGTHS, SOIREE_MATCHES, type ClientAction, type GameKind, type GuestView, type SoireeLength } from "../shared/types";
import { MaskIcon } from "./mask";
import { GalleryStrip, InPersonSwitch, isOnlooker } from "./screens";
import { salonOpen } from "./salon";
import { useMusic } from "./audio";
import { ConfirmAction, DockSlot, Shell, ShellHeader, Sheet } from "./shell";
import { useState } from "react";

type Act = (action: ClientAction) => void;

/** The header Home, the Foyer and the full-game card share with the rest of the shell: no clock, no score, and an optional menu. */
const entranceHeader = (phase: string, onMenu?: () => void) => <ShellHeader phase={phase} deadline={null} now={0} score={null} onMenu={onMenu} />;

/** The house's opening card: your name, then Host a game (the primary button) or join with an Invitation code. */
export function Home({ name, setName, code, setCode, error, notice, host, join, watch }: {
  name: string; setName: (n: string) => void; code: string; setCode: (c: string) => void; error: string | null; notice?: string | null; host: (kind: GameKind) => void; join: () => void; watch: () => void;
}) {
  const named = name.trim().length > 0;
  // The Duel/Salon choice stays hidden until a Salon match is in the library.
  const choosable = salonOpen();
  const [kind, setKind] = useState<GameKind>("duel");
  const salon = choosable && kind === "salon";
  return (
    <Shell phaseKey="home" header={entranceHeader("Welcome")}>
      <section className="entrance">
        <p className="kicker">{salon ? "A masquerade for three to eight" : "A masquerade for two"}</p>
        <h1>Two-Faced</h1>
        <p className="muted entrance-lede">{salon ? "Three to eight guests, a mask each, and a Soirée for points." : "Two guests, a mask each, and a series: the best of three matches."}</p>
        <label className="panel entrance-field">
          <span className="small muted">Your name</span>
          <input value={name} maxLength={MAX_NAME_LENGTH} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="panel entrance-field center">
          <span className="small muted">Invitation code, if you were sent one</span>
          <input className="entrance-code-input" value={code} maxLength={CODE_LENGTH} autoCapitalize="characters" autoComplete="off" spellCheck={false}
            placeholder={"·".repeat(CODE_LENGTH)} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        {choosable && (
          <div className="segmented" role="radiogroup" aria-label="Kind of game">
            {([["duel", "Duel · two guests"], ["salon", "Salon · three to eight"]] as const).map(([k, label]) => (
              <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? "primary" : "secondary"} onClick={() => setKind(k)}>{label}</button>
            ))}
          </div>
        )}
        {!named && <p className="hint">Give a name to host or join.</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="error">{error}</p>}
      </section>
      <DockSlot>
        <button className="primary" disabled={!named} onClick={() => host(choosable ? kind : "duel")}>Host a game</button>
        <button className="secondary" disabled={!named || code.length !== CODE_LENGTH} onClick={join}>Join with an Invitation code</button>
        <button className="secondary" disabled={!named || code.length !== CODE_LENGTH} onClick={watch}>Watch with an Invitation code</button>
      </DockSlot>
    </Shell>
  );
}

/** Someone at the door of a game with no room left, not even in the Gallery. */
export function Full({ back }: { back: () => void }) {
  return (
    <Shell phaseKey="full" header={entranceHeader("Two-Faced")}>
      <section className="entrance">
        <h1>This game is full</h1>
        <div className="panel">Every seat is taken and the Gallery is full. Ask the Host for a new Invitation code.</div>
      </section>
      <DockSlot><button className="primary" onClick={back}>Back</button></DockSlot>
    </Shell>
  );
}

/** Someone who asked to play once both seats were taken or the doors had closed: Watch is the only choice. */
export function WatchOnly({ watch, back }: { watch: () => void; back: () => void }) {
  return (
    <Shell phaseKey="watch-only" header={entranceHeader("Two-Faced")}>
      <section className="entrance">
        <h1>No seat is free</h1>
        <div className="panel">Every seat is taken or the doors have closed, but you can still watch from the Gallery.</div>
      </section>
      <DockSlot>
        <button className="primary" onClick={watch}>Watch from the Gallery</button>
        <button className="secondary" onClick={back}>Back</button>
      </DockSlot>
    </Shell>
  );
}

/** Shares the Invitation code as a link: the phone's share sheet where there is one, else the clipboard. */
function useShare(code: string): { share: () => void; copied: boolean } {
  const [copied, setCopied] = useState(false);
  const share = () => {
    const url = `${location.origin}/?code=${code}`;
    if (navigator.share) void navigator.share({ title: "Two-Faced", text: `Join my game of Two-Faced with the Invitation code ${code}`, url }).catch(() => {});
    else void navigator.clipboard?.writeText(url).then(() => setCopied(true), () => {});
  };
  return { share, copied };
}

/** The series length as a segmented control and the allowed matches as a checklist: the Host's to change, everyone's to see. */
function SeriesChoice({ view, act }: { view: Extract<GuestView, { phase: "foyer" }>; act: Act }) {
  const lengths = [["best-of-three", "Best of three"], ["single", "Single match"]] as const;
  const salon = view.kind === "salon";
  const soireeLabel: Record<SoireeLength, string> = { three: "3 matches", five: "5 matches", single: "Single match" };
  const allowed = view.matches.filter((m) => m.allowed).map((m) => m.id);
  return (
    <div className="panel series-choice">
      {salon ? (
        <div className="segmented" role="radiogroup" aria-label="Soirée length">
          {SOIREE_LENGTHS.map((length) => (
            <button key={length} role="radio" aria-checked={view.soireeLength === length} className={view.soireeLength === length ? "primary" : "secondary"} disabled={!view.canChoose} onClick={() => act({ type: "setSoireeLength", length })}>{soireeLabel[length]}</button>
          ))}
        </div>
      ) : (
        <div className="segmented" role="radiogroup" aria-label="Series length">
          {lengths.map(([length, label]) => (
            <button key={length} role="radio" aria-checked={view.seriesLength === length} className={view.seriesLength === length ? "primary" : "secondary"} disabled={!view.canChoose} onClick={() => act({ type: "setSeriesLength", length })}>{label}</button>
          ))}
        </div>
      )}
      <ul className="match-checklist" aria-label="Allowed matches">
        {view.matches.map((m) => (
          <li key={m.id}>
            <label>
              <input type="checkbox" checked={m.allowed} disabled={!view.canChoose || (m.allowed && allowed.length === 1)} onChange={() => act({ type: "setAllowedMatches", matches: m.allowed ? allowed.filter((id) => id !== m.id) : [...allowed, m.id] })} />
              {" "}{m.name}{m.needs && <span className="muted small"> · {m.needs}</span>}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cancelling or leaving the Foyer asks for confirmation first. */
function FoyerExitButton({ isHost, act, onDone }: { isHost: boolean; act: Act; onDone: () => void }) {
  return (
    <ConfirmAction
      label={isHost ? "Cancel game" : "Leave Foyer"}
      dialogLabel={isHost ? "Cancel the game" : "Leave the Foyer"}
      message={isHost ? "Cancel the game and close the Foyer for everyone?" : "Leave the Foyer? Your seat will be freed for another guest."}
      confirmLabel={isHost ? "Yes, cancel game" : "Yes, leave Foyer"}
      cancelLabel="Stay"
      onConfirm={() => { act({ type: isHost ? "cancelGame" : "leave" }); onDone(); }}
    />
  );
}

/** The Foyer: the Invitation code with Share, the two seats as masks, and the Host's start button docked. */
export function Foyer({ view, code, act, error, onLeave }: { view: Extract<GuestView, { phase: "foyer" }>; code: string; act: Act; error: string | null; onLeave: () => void }) {
  useMusic(view);
  const { share, copied } = useShare(code);
  const [menu, setMenu] = useState(false);
  const isHost = view.you === view.host;
  const seats = view.guests.length;
  const salon = view.kind === "salon";
  const total = view.seats;
  return (
    <>
      <Shell phaseKey="foyer" header={entranceHeader("The Foyer", () => setMenu(true))}>
        <section className="entrance">
          <div className="panel center foyer-code-row">
            <div className="small muted">Invitation code</div>
            <div className="foyer-code" aria-label={`Invitation code ${code.split("").join(" ")}`}>{code}</div>
            <button className="secondary" onClick={share}>{copied ? "Link copied" : "Share"}</button>
          </div>
          <div className="entrance-seats">
            {view.guests.map((g) => (
              <div key={g.id} className="panel seat">
                <MaskIcon mask={g.mask} size={salon ? 42 : 52} />
                <span>{g.id === view.you ? "You" : g.name}{g.id === view.host && <span className="muted small"> · Host</span>}</span>
                {view.canRemove && g.id !== view.host && <button className="small" onClick={() => act({ type: "removeGuest", target: g.id })}>Remove</button>}
              </div>
            ))}
            {salon
              ? seats < total && (
                <div className="panel seat empty"><span className="seat-empty-mask" aria-hidden="true" /><span className="muted small">Waiting for more guests… ({seats} of {total})</span></div>
              )
              : Array.from({ length: Math.max(0, total - seats) }, (_, i) => (
                <div key={`empty-${i}`} className="panel seat empty"><span className="seat-empty-mask" aria-hidden="true" /><span className="muted small">Waiting for the other guest…</span></div>
              ))}
          </div>
          <p className="muted small center">{seats} of {total} seats taken.{isHost && salon && seats < SALON_MIN_GUESTS ? ` A Salon needs at least ${SALON_MIN_GUESTS} guests.` : isHost && !salon && seats < total ? " Share the code with the other guest." : ""}</p>
          <GalleryStrip gallery={view.gallery} you={view.you} />
          <SeriesChoice view={view} act={act} />
          <InPersonSwitch view={view} act={act} />
          {!isHost && <p className="ready">Waiting for the <b>Host</b> to start the {salon ? "Soirée" : "series"}.</p>}
          {isHost && view.startReason && <p className="hint" role="status">{`${view.startReason[0]!.toUpperCase()}${view.startReason.slice(1)}.`}</p>}
          {error && <p className="error">{error}</p>}
        </section>
        {isHost && (
          <DockSlot><button className="primary" disabled={!view.canStart} onClick={() => act({ type: "start" })}>{salon ? `Start the Soirée · ${view.soireeLength === "single" ? "single match" : `${SOIREE_MATCHES[view.soireeLength]} matches`}` : `Start the series · ${view.seriesLength === "single" ? "single match" : "best of three"}`}</button></DockSlot>
        )}
      </Shell>
      {menu && (
        <Sheet label="Menu" onClose={() => setMenu(false)}>
          <InPersonSwitch view={view} act={act} />
          {!isOnlooker(view)
            ? <FoyerExitButton isHost={isHost} act={act} onDone={() => setMenu(false)} />
            : <button className="destructive" onClick={() => { setMenu(false); onLeave(); }}>Leave Foyer</button>}
        </Sheet>
      )}
    </>
  );
}
