import { Server, type Connection, type ConnectionContext, type WSMessage } from "partyserver";
import { apply, isDeleted, newGame, normalizeState, nextDeadline, viewFor } from "../engine/game";
import {
  CLOSE_FULL,
  CLOSE_NO_SEAT,
  CLOSE_REMOVED,
  CLOSE_TAKEN_OVER,
  CLOSE_WATCH_ONLY,
  type Action,
  type ClientMessage,
  type GameKind,
  type GameState,
  type Locale,
  type GuestId,
  isClientAction,
  type SeatGrant,
  type ServerMessage,
} from "../shared/types";
import { hashSeatToken, hashView, newSeatToken } from "./seats";

interface ConnState {
  /** Null until the connection has a seat. */
  guest: GuestId | null;
  /** Hash of the last view sent, so an unchanged view isn't sent again. */
  viewHash: string | null;
}

/** Whether `id` is a guest or an onlooker of this game. */
const isSeated = (state: GameState, id: GuestId): boolean => state.guests.some((g) => g.id === id) || state.onlookers.some((o) => o.id === id);

/**
 * One Durable Object per game: a thin shell that loads the state, applies the
 * action, saves, sends views and sets the alarm. No game rules live here, and
 * nothing is kept in memory between wakes.
 */
export class Game extends Server<Cloudflare.Env> {
  static options = { hibernate: true };

  onStart(): void {
    this.sql`CREATE TABLE IF NOT EXISTS game (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL, state TEXT NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS actions (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, guest TEXT NOT NULL, action TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (guest, id))`;
    // The seed the game began with: with the actions, enough to replay every series.
    this.sql`CREATE TABLE IF NOT EXISTS seed (id INTEGER PRIMARY KEY CHECK (id = 1), seed INTEGER NOT NULL)`;
    this.sql`CREATE TABLE IF NOT EXISTS seats (guest TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE)`;
  }

  // --- storage ---------------------------------------------------------

  private load(): { state: GameState; version: number } | null {
    const row = this.sql<{ version: number; state: string }>`SELECT version, state FROM game WHERE id = 1`[0];
    return row ? { state: normalizeState(JSON.parse(row.state) as GameState), version: row.version } : null;
  }

  private save(state: GameState, version: number): void {
    const json = JSON.stringify(state);
    this.sql`INSERT INTO game (id, version, state) VALUES (1, ${version}, ${json}) ON CONFLICT (id) DO UPDATE SET version = ${version}, state = ${json}`;
  }

  /** Makes a token and its hash up front, so nothing is awaited between loading and saving the state. */
  private async newSeat(): Promise<{ token: string; hash: string }> {
    const token = newSeatToken();
    return { token, hash: await hashSeatToken(token) };
  }

  private storeSeat(guest: GuestId, hash: string): void {
    this.sql`INSERT INTO seats (guest, token_hash) VALUES (${guest}, ${hash}) ON CONFLICT (guest) DO UPDATE SET token_hash = ${hash}`;
  }

  // --- creating a game -------------------------------------------------

  /** POST /create {name}: the Host arrives. 409 when this object already holds a game. */
  async onRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== "POST" || !url.pathname.endsWith("/create")) return new Response("not found", { status: 404 });
    // Everything awaited comes first; nothing is awaited between the check and the save.
    const body = (await request.json().catch(() => ({}))) as { name?: string; kind?: GameKind; roomLanguage?: Locale };
    const name = String(body.name ?? "");
    const { token, hash } = await this.newSeat();
    if (this.load()) return Response.json({ error: "code taken" }, { status: 409 });
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const guest = crypto.randomUUID();
    const result = apply(newGame(seed, body.kind === "salon" ? "salon" : "duel", body.roomLanguage), { type: "join", guest, name }, Date.now());
    if (!result.ok) return Response.json({ error: result.reason }, { status: 400 });
    this.save(result.state, 1);
    this.sql`INSERT INTO seed (id, seed) VALUES (1, ${seed})`;
    this.logAction(guest, "join", { type: "join", guest, name: result.state.guests[0]!.name }, Date.now());
    this.storeSeat(guest, hash);
    const grant: SeatGrant = { code: this.name, guest, token };
    return Response.json(grant);
  }

  // --- connections -----------------------------------------------------

  private send(connection: Connection, message: ServerMessage): void {
    try {
      connection.send(JSON.stringify(message));
    } catch {
      // The socket closed under us; nothing to tell it.
    }
  }

  async onConnect(connection: Connection<ConnState>, ctx: ConnectionContext): Promise<void> {
    const loaded = this.load();
    if (!loaded) {
      this.send(connection, { type: "error", reason: "no such game" });
      connection.close(CLOSE_NO_SEAT, "no such game");
      return;
    }
    const token = new URL(ctx.request.url).searchParams.get("token");
    if (!token) {
      // No token, no seat; the connection may only ask to join. Once the doors close only Watch is accepted, and the join says so.
      connection.setState({ guest: null, viewHash: null });
      return;
    }
    const hash = await hashSeatToken(token);
    const seat = this.sql<{ guest: string }>`SELECT guest FROM seats WHERE token_hash = ${hash}`[0];
    if (!seat || !isSeated(loaded.state, seat.guest)) {
      this.send(connection, { type: "error", reason: "no seat for this token" });
      connection.close(CLOSE_NO_SEAT, "no seat");
      return;
    }
    this.takeOver(seat.guest, connection.id);
    connection.setState({ guest: seat.guest, viewHash: null });
    this.syncPresence(loaded);
    const now = this.load()!;
    this.sendViews(now.state, now.version);
  }

  async onClose(connection: Connection<ConnState>): Promise<void> {
    const loaded = this.load();
    if (loaded) this.syncPresence(loaded, connection.id);
  }

  /** Tells the game who is connected, so absent guests show as disconnected; the game itself never acts on it. */
  private syncPresence(loaded: { state: GameState; version: number }, except?: string): void {
    const present = [...new Set([...this.getConnections<ConnState>()].flatMap((c) => (c.id !== except && c.state?.guest ? [c.state.guest] : [])))];
    const result = apply(loaded.state, { type: "presence", present }, Date.now());
    if (!result.ok || JSON.stringify(result.state) === JSON.stringify(loaded.state)) return;
    this.commit(result.state, loaded.version + 1);
  }

  /** A second tab takes the seat and closes the old socket. */
  private takeOver(guest: GuestId, exceptId: string): void {
    for (const other of this.getConnections<ConnState>()) {
      if (other.id !== exceptId && other.state?.guest === guest) other.close(CLOSE_TAKEN_OVER, "seat taken over by another tab");
    }
  }

  async onMessage(connection: Connection<ConnState>, raw: WSMessage): Promise<void> {
    let message: ClientMessage;
    try {
      message = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw)) as ClientMessage;
    } catch {
      return this.send(connection, { type: "error", reason: "bad message" });
    }
    const guest = connection.state?.guest ?? null;
    // Hash a would-be seat's token before loading: no await between load and commit.
    const wantsSeat = message.type === "join" ? !guest : message.type === "action" && (message.action as { type?: string } | undefined)?.type === "rejoinLink";
    const seat = wantsSeat ? await this.newSeat() : null;
    const loaded = this.load();
    if (!loaded) return this.send(connection, { type: "error", reason: "no such game" });

    if (message.type === "join") {
      if (guest || !seat) return this.send(connection, { type: "error", reason: "already joined" });
      const id = crypto.randomUUID();
      const role = message.role === "watch" ? "watch" : "play";
      const result = apply(loaded.state, { type: "join", guest: id, name: String(message.name ?? ""), role }, Date.now());
      if (!result.ok) {
        this.send(connection, { type: "error", reason: result.reason });
        if (result.reason === "this game is full") connection.close(CLOSE_FULL, result.reason);
        else if (result.reason === "no seat is free" || result.reason === "doors are closed") connection.close(CLOSE_WATCH_ONLY, result.reason);
        else if (result.reason === "the game has ended") connection.close(CLOSE_NO_SEAT, result.reason);
        return;
      }
      this.logAction(id, "join", { type: "join", guest: id, name: [...result.state.guests, ...result.state.onlookers].find((g) => g.id === id)!.name, role }, Date.now());
      this.storeSeat(id, seat.hash);
      connection.setState({ guest: id, viewHash: null });
      this.send(connection, { type: "seat", guest: id, token: seat.token });
      this.commit(result.state, loaded.version + 1);
      return;
    }

    if (message.type === "action") {
      if (!guest) return this.send(connection, { type: "error", reason: "no seat" });
      if (typeof message.id !== "string" || message.id === "") return this.send(connection, { type: "error", reason: "bad message" });
      const seen = this.sql`SELECT 1 AS seen FROM actions WHERE guest = ${guest} AND id = ${message.id}`;
      if (seen.length > 0) return; // already applied; never twice
      if (!isClientAction(message.action)) return this.send(connection, { type: "error", reason: "unknown action" });
      const action: Action = { ...message.action, guest };
      const now = Date.now();
      const result = apply(loaded.state, action, now);
      if (!result.ok) return this.send(connection, { type: "error", reason: result.reason });
      this.logAction(guest, message.id, action, now);
      if (action.type === "rejoinLink" && seat) {
        // The target's old token stops working; the Host alone is told the new one.
        this.storeSeat(action.target, seat.hash);
        for (const c of this.getConnections<ConnState>()) if (c.state?.guest === action.target) c.close(CLOSE_NO_SEAT, "this seat has a new token");
        return this.send(connection, { type: "rejoin", guest: action.target, token: seat.token });
      }
      this.commit(result.state, loaded.version + 1);
    }
  }

  async onAlarm(): Promise<void> {
    const loaded = this.load();
    if (!loaded) return;
    const now = Date.now();
    const result = apply(loaded.state, { type: "tick" }, now);
    if (!result.ok) return;
    if (isDeleted(result.state)) return this.deleteGame();
    this.sql`INSERT INTO actions (id, guest, action, at) VALUES (${crypto.randomUUID()}, ${""}, ${JSON.stringify({ type: "tick" })}, ${now})`;
    this.commit(result.state, loaded.version + 1);
  }

  /** Appends to the log every series is replayed from. */
  private logAction(guest: GuestId, id: string, action: Action, at: number): void {
    this.sql`INSERT INTO actions (id, guest, action, at) VALUES (${id}, ${guest}, ${JSON.stringify(action)}, ${at})`;
  }

  /** A finished game's storage goes 30 days after the end: state, actions and seats. */
  private async deleteGame(): Promise<void> {
    for (const c of this.getConnections()) c.close(CLOSE_NO_SEAT, "this game has been deleted");
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    // The tables are gone with it; an empty set keeps a late visitor's "no such game" an answer rather than a crash.
    this.onStart();
  }

  // --- the loop: save, send views, set the alarm -------------------------

  private commit(state: GameState, version: number): void {
    this.save(state, version);
    this.dropRemovedSeats(state);
    this.sendViews(state, version);
    const deadline = nextDeadline(state);
    if (deadline === null) void this.ctx.storage.deleteAlarm();
    else void this.ctx.storage.setAlarm(deadline);
  }

  private dropRemovedSeats(state: GameState): void {
    const seated = new Set([...state.guests, ...state.onlookers].map((g) => g.id));
    for (const row of this.sql<{ guest: string }>`SELECT guest FROM seats`) {
      if (seated.has(row.guest)) continue;
      this.sql`DELETE FROM seats WHERE guest = ${row.guest}`;
      for (const c of this.getConnections<ConnState>()) {
        if (c.state?.guest === row.guest) c.close(CLOSE_REMOVED, "removed from the Foyer");
      }
    }
  }

  /** Each connected guest gets their own view, only when its hash changed. */
  private sendViews(state: GameState, version: number): void {
    for (const c of this.getConnections<ConnState>()) {
      const guest = c.state?.guest;
      if (!guest) continue;
      const view = viewFor(state, guest);
      if (!view) continue;
      const hash = hashView(JSON.stringify(view));
      if (c.state?.viewHash === hash) continue;
      c.setState({ guest, viewHash: hash });
      this.send(c, { type: "view", view, version, build: this.env.BUILD_ID, now: Date.now() });
    }
  }
}
