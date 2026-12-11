import type { ClientAction, ClientMessage, GuestView, ServerMessage } from "../shared/types";

const STORAGE_KEY = "two-faced-seat";

export interface Stored {
  code: string;
  token: string;
}
export const loadSeat = (): Stored | null => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Stored | null;
  } catch {
    return null;
  }
};
export const saveSeat = (seat: Stored): void => localStorage.setItem(STORAGE_KEY, JSON.stringify(seat));
/** A re-join link the Host showed carries a seat: `?rejoin=CODE.TOKEN`. Taking it saves the seat and cleans the address. */
export function claimRejoinLink(): void {
  const params = new URLSearchParams(location.search);
  const [code, token] = (params.get("rejoin") ?? "").split(".");
  if (!code || !token) return;
  saveSeat({ code, token });
  history.replaceState(null, "", location.pathname);
}
export const rejoinLink = (code: string, token: string): string => `${location.origin}/?rejoin=${encodeURIComponent(code)}.${encodeURIComponent(token)}`;
export const forgetSeat = (): void => localStorage.removeItem(STORAGE_KEY);

export interface Handlers {
  /** `offset` is server time minus this phone's time, measured when the view arrived. */
  onView(view: GuestView, offset: number): void;
  onError(reason: string): void;
  /** The Host asked for a re-join link: this guest's fresh token. */
  onRejoin(guest: string, token: string): void;
  onClosed(code: number): void;
}

/** One socket to the game; draws nothing, decides nothing. */
export function connect(code: string, token: string | null, handlers: Handlers, joinName?: string, role: "play" | "watch" = "play") {
  const scheme = location.protocol === "https:" ? "wss" : "ws";
  const query = token ? `?token=${encodeURIComponent(token)}` : "";
  const ws = new WebSocket(`${scheme}://${location.host}/parties/game/${code}${query}`);
  ws.onopen = () => {
    if (!token && joinName !== undefined) send({ type: "join", name: joinName, role });
  };
  ws.onmessage = (event) => {
    const message = JSON.parse(String(event.data)) as ServerMessage;
    if (message.type === "view") {
      if (message.build !== __BUILD_ID__ && sessionStorage.getItem("reloaded-for") !== message.build) {
        sessionStorage.setItem("reloaded-for", message.build);
        location.reload();
        return;
      }
      handlers.onView(message.view, message.now - Date.now());
    } else if (message.type === "seat") saveSeat({ code, token: message.token });
    else if (message.type === "rejoin") handlers.onRejoin(message.guest, message.token);
    else handlers.onError(message.reason);
  };
  ws.onclose = (event) => handlers.onClosed(event.code);
  const send = (m: ClientMessage) => ws.send(JSON.stringify(m));
  return {
    act: (action: ClientAction) => send({ type: "action", id: actionId(), action }),
    close: () => ws.close(),
  };
}

/** Generates a unique action id; falls back to `getRandomValues` on non-HTTPS LAN origins where `randomUUID` is unavailable. */
function actionId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
