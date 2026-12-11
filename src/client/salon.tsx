import type { GuestView, PublicGuest, Ranking, SoireeScore } from "../shared/types";
import { LIBRARY } from "../content/library";
import { MaskIcon } from "./mask";

type InGame = Exclude<GuestView, { phase: "foyer" }>;

/** Whether the library holds a Salon match yet: until it does, the Host is not offered the Salon. */
export const salonOpen = (): boolean => LIBRARY.some((m) => m.kind === "salon");

/** A guest's points so far, or null in a Duel. */
export const pointsOf = (view: InGame, id: string): number | null => view.series?.soiree?.points[id] ?? null;

/** The shell header's score: your Soirée points; an onlooker has no "you", so no score. */
export function salonScore(view: InGame, onlooker: boolean): string | null {
  const mine = pointsOf(view, view.you);
  return onlooker || mine === null ? null : `${mine} pts`;
}

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : Math.min(n % 10, 4) % 4]}`;

/** One guest at the table: mask, name, points and the "disconnected" marker. `you` is null for an onlooker, where every seat is alike. */
function Seat({ guest, you, points, large }: { guest: PublicGuest; you: boolean; points: number | null; large?: boolean }) {
  return (
    <li className={`salon-seat${you ? " you" : ""}${guest.disconnected ? " away" : ""}`}>
      <MaskIcon mask={guest.mask} size={large ? 40 : 30} />
      <span className="salon-name">{you ? "You" : guest.name}</span>
      {points !== null && <span className="small muted">{points} pts</span>}
      {guest.disconnected && <span className="disconnected small"> · disconnected</span>}
    </li>
  );
}

/**
 * The Salon's table: the other guests above the stage in seat order, you below it.
 * An onlooker's table is neutral: every seat in seat order, alike, with no "you".
 */
export function SalonTable({ view, onlooker, children }: { view: InGame; onlooker: boolean; children: React.ReactNode }) {
  const me = onlooker ? null : view.guests.find((g) => g.id === view.you) ?? null;
  const others = view.guests.filter((g) => g.id !== me?.id);
  const left = new Set(view.series?.standings?.filter((s) => s.left).map((s) => s.guest));
  return (
    <section className="salon-table fit" aria-label={onlooker ? "The table" : "The table, you below"}>
      <ul className="salon-seats" aria-label={me ? "The other guests, in seat order" : "The guests, in seat order"}>
        {others.map((g) => <Seat key={g.id} guest={g} you={false} points={left.has(g.id) ? null : pointsOf(view, g.id)} />)}
      </ul>
      <div className="salon-stage">{children}</div>
      {me && <ul className="salon-seats you-row" aria-label="You"><Seat guest={me} you points={pointsOf(view, me.id)} large /></ul>}
    </section>
  );
}

/** A match's Ranking, place by place, with the points each place scored. */
export function RankingList({ ranking, points, name, label }: { ranking: Ranking; points: number[]; name: (id: string) => string; label?: string }) {
  return (
    <ol className="salon-ranking" aria-label={label ?? "Ranking"}>
      {ranking.map((guests, i) => {
        const place = ranking.slice(0, i).reduce((sum, p) => sum + p.length, 1);
        return (
          <li key={place}>
            <span className={`salon-place${place === 1 ? " first" : ""}`}>{ordinal(place)}{guests.length > 1 ? " (shared)" : ""}</span>
            <span className="salon-place-who">{guests.map(name).join(", ")}</span>
            <span className="muted small">+{points[i] ?? 0}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** The Soirée score: every guest who stayed by points, then those who left, marked "Left". Winners are marked once it ends. */
export function SoireeScoreboard({ view, soiree }: { view: InGame; soiree: SoireeScore }) {
  const name = (id: string) => view.guests.find((g) => g.id === id)?.name ?? "";
  const onlooker = !view.guests.some((g) => g.id === view.you);
  const rows = view.series?.standings ?? [...view.guests].sort((a, b) => (soiree.points[b.id] ?? 0) - (soiree.points[a.id] ?? 0)).map((g) => ({ guest: g.id, left: false }));
  const topPoints = rows.reduce((best, r) => (r.left ? best : Math.max(best, soiree.points[r.guest] ?? 0)), -1);
  return (
    <ol className="salon-score" aria-label="The Soirée score">
      {rows.map((row) => {
        const isYou = !onlooker && row.guest === view.you;
        const isWinner = soiree.winners.includes(row.guest);
        const pts = soiree.points[row.guest] ?? 0;
        const isLeader = !row.left && pts > 0 && pts === topPoints;
        return (
          <li key={row.guest} className={`panel row spread${isYou ? " is-you" : ""}${isWinner || isLeader ? " is-winner" : ""}`}>
            <b className="serif">{isYou ? "You" : name(row.guest)}{isWinner && <span aria-label="winner"> ★</span>}</b>
            <span className="small">{row.left ? "Left" : `${pts} points`}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Who won the Soirée, in a sentence. */
export function winnersLine(view: InGame, soiree: SoireeScore): string {
  const onlooker = !view.guests.some((g) => g.id === view.you);
  const names = soiree.winners.map((id) => (!onlooker && id === view.you ? "You" : view.guests.find((g) => g.id === id)?.name ?? ""));
  if (names.length === 0) return "The game is over";
  if (names.length === 1) return names[0] === "You" ? "You win the Soirée" : `${names[0]} wins the Soirée`;
  return `${names.join(" and ")} share the win`;
}
