import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { CLOSE_FULL, CLOSE_NO_SEAT, CLOSE_REMOVED, CLOSE_TAKEN_OVER, CLOSE_WATCH_ONLY, type GameKind, type GuestView, type SeatGrant } from "../shared/types";
import { claimRejoinLink, connect, forgetSeat, loadSeat, saveSeat } from "./connection";
import { Game } from "./screens";
import { garlandRuleParams } from "./lanterns";
import { Foyer, Full, Home, WatchOnly } from "./entrance";
import { unlockOnFirstTap } from "./audio";
import { Loading } from "./shell";
import { I18nProvider, useI18n } from "./i18n";
import type { UiKey } from "../i18n";

/**
 * The server clock's offset, kept steady across views. Each view measures it as server time minus arrival time, so it reads low
 * by that message's travel time: the highest reading is the truest, and a jumpy offset makes every clock and video on screen jump.
 * A reading more than a second lower means this phone's clock itself moved, so it is taken as it is.
 */
function steadyOffset(previous: number | null, reading: number): number {
  if (previous === null || reading > previous || previous - reading > 1000) return reading;
  return previous;
}

function App() {
  const { error: errorText, t, locale } = useI18n();
  const [seat, setSeat] = useState(() => { claimRejoinLink(); return loadSeat(); });
  const [links, setLinks] = useState<Record<string, string>>({});
  const [view, setView] = useState<GuestView | null>(null);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<UiKey | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState(new URLSearchParams(location.search).get("code") ?? "");
  const [pendingJoin, setPendingJoin] = useState<{ code: string; name: string; role: "play" | "watch" } | null>(null);
  const [full, setFull] = useState(false);
  /** The play join the server refused because no seat was free: offered again as a watch join. */
  const [watchOnly, setWatchOnly] = useState<{ code: string; name: string } | null>(null);
  const link = useRef<ReturnType<typeof connect> | null>(null);
  const measured = useRef(false);

  function returnHome({ clearError, clearCode, notice: nextNotice }: { clearError: boolean; clearCode: boolean; notice?: UiKey | null }) {
    forgetSeat();
    setPendingJoin(null);
    setSeat(null);
    setView(null);
    if (clearError) setError(null);
    if (clearCode) setCode("");
    if (location.search) history.replaceState(null, "", "/");
    if (nextNotice !== undefined) setNotice(nextNotice);
  }

  useEffect(() => {
    const target = seat ? { code: seat.code, token: seat.token, join: undefined, role: "play" as const } : pendingJoin ? { code: pendingJoin.code, token: null, join: pendingJoin.name, role: pendingJoin.role } : null;
    if (!target) return;
    const handlers = {
      onView: (v: GuestView, o: number) => {
        if (v.phase === "ended" && v.cancelled) {
          returnHome({ clearError: true, clearCode: true, notice: v.you === v.host ? "notice.youCancelled" : "notice.hostCancelled" });
          return;
        }
        setError(null); const first = !measured.current; measured.current = true; setOffset((prev) => steadyOffset(first ? null : prev, o)); setView(v);
      },
      onError: (reason: string) => {
        setError(reason);
        // Leave CLOSE_FULL / CLOSE_WATCH_ONLY sockets open so onClosed handles their transitions.
        if (!seat && reason !== "this game is full" && reason !== "no seat is free" && reason !== "doors are closed") setPendingJoin(null);
      },
      onRejoin: (guest: string, token: string) => setLinks((l) => ({ ...l, [guest]: token })),
      onClosed: (c: number) => {
        if (c === CLOSE_FULL) { setPendingJoin(null); setFull(true); }
        else if (c === CLOSE_WATCH_ONLY && pendingJoin) { setPendingJoin(null); setWatchOnly({ code: pendingJoin.code, name: pendingJoin.name }); }
        else if (c === CLOSE_REMOVED) returnHome({ clearError: true, clearCode: true });
        else if (c === CLOSE_NO_SEAT) returnHome({ clearError: false, clearCode: false });
        else if (c === CLOSE_TAKEN_OVER) setError("open in another tab");
      },
    };
    const conn = connect(target.code, target.token, handlers, target.join, target.role);
    link.current = conn;
    return () => conn.close();
  }, [seat, pendingJoin]);

  useEffect(() => {
    // After joining, the server's seat message saved the token; pick it up and clear the pending join.
    if (!seat && pendingJoin && view) {
      setSeat(loadSeat());
      setPendingJoin(null);
    }
  }, [seat, pendingJoin, view]);

  async function create(kind: GameKind) {
    setNotice(null);
    setPendingJoin(null);
    const res = await fetch("/api/games", { method: "POST", body: JSON.stringify({ name, kind, roomLanguage: locale }) });
    const grant = (await res.json()) as SeatGrant | { error: string };
    if ("error" in grant) return setError(grant.error);
    saveSeat({ code: grant.code, token: grant.token });
    setSeat({ code: grant.code, token: grant.token });
  }

  if (watchOnly) {
    return <WatchOnly watch={() => { setError(null); setWatchOnly(null); setPendingJoin({ ...watchOnly, role: "watch" }); }} back={() => { setError(null); setWatchOnly(null); }} />;
  }
  if (full) return <Full back={() => { setFull(false); setError(null); setPendingJoin(null); }} />;
  if (!seat && !view) {
    return <Home name={name} setName={setName} code={code} setCode={setCode} error={error && errorText(error)} notice={notice && t(notice)} host={create} join={() => { setNotice(null); setError(null); setPendingJoin({ code, name, role: "play" }); }} watch={() => { setNotice(null); setError(null); setPendingJoin({ code, name, role: "watch" }); }} />;
  }
  if (!view) return <><Loading />{error && <p className="error loading-error">{errorText(error)}</p>}</>;

  if (view.phase !== "foyer") return <Game view={view} offset={offset} code={seat?.code ?? ""} links={links} act={(a) => link.current?.act(a)} error={error && errorText(error, garlandRuleParams(view))} />;
  return <Foyer view={view} code={seat?.code ?? ""} act={(a) => link.current?.act(a)} error={error && errorText(error)} onLeave={() => returnHome({ clearError: true, clearCode: true })} />;
}

unlockOnFirstTap();
createRoot(document.getElementById("root")!).render(<StrictMode><I18nProvider><App /></I18nProvider></StrictMode>);
