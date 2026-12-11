/** Types shared by the rules engine, the game server and the client. */

export const COLOURS = ["gold", "silver", "red", "sapphire", "emerald", "onyx", "amethyst"] as const;
export type Colour = (typeof COLOURS)[number];
export const SHAPES = ["fox", "cat", "owl", "plain"] as const;
export type Shape = (typeof SHAPES)[number];

export const TRIMS = ["pearls", "lace", "ribbons"] as const;
export type Trim = (typeof TRIMS)[number];
/** Feathers run 0 to this many, so they stay countable at about 48px. */
export const FEATHER_MAX = 3;

/** A mask is data: its traits. The client draws it; problem banks only pick traits. */
export interface Mask {
  colour: Colour;
  shape: Shape;
  /** In cream; null for none. */
  trim: Trim | null;
  /** 0 to FEATHER_MAX. */
  feathers: number;
}

export type GuestId = string;

/** A Duel takes exactly two guests. */
export const GUESTS_PER_GAME = 2;
/** A Salon seats three to eight guests. */
export const SALON_MIN_GUESTS = 3;
export const SALON_MAX_GUESTS = 8;
/** What a game is: a Duel or a Salon, chosen when it is created and never changed. */
export const GAME_KINDS = ["duel", "salon"] as const;
export type GameKind = (typeof GAME_KINDS)[number];
/** The seats a game of this kind holds. */
export const seatsOf = (kind: GameKind): number => (kind === "salon" ? SALON_MAX_GUESTS : GUESTS_PER_GAME);
export const MAX_NAME_LENGTH = 20;
/** Onlookers a game holds. */
export const MAX_ONLOOKERS = 20;
export const CODE_LENGTH = 5;

export interface GuestRecord {
  id: GuestId;
  name: string;
  mask: Mask;
  /** When the guest arrived; bookkeeping that is never shown to anyone. */
  joinedAt: number;
  /** "I'm with the Host in person": this phone shows captions and plays no narration or music. Set any time. */
  inPerson?: boolean;
}

/** How long a short announcement stays up as a caption. */
export const ANNOUNCEMENT_MS = 4_000;
/** A finished game deletes its storage this long after the end. */
export const DELETE_AFTER_MS = 30 * 24 * 60 * 60_000;

/** Ana and Ben: the made-up guests a Prelude's worked example is played by. */
export const PRELUDE_GUESTS: PublicGuest[] = [
  { id: "ana", name: "Ana", mask: { colour: "gold", shape: "fox", trim: "pearls", feathers: 2 }, disconnected: false },
  { id: "ben", name: "Ben", mask: { colour: "sapphire", shape: "owl", trim: null, feathers: 1 }, disconnected: false },
];

/** Ana, Ben, Cleo and Dev: the made-up guests a Salon match's Prelude is played by. */
export const PRELUDE_TABLE_GUESTS: PublicGuest[] = [
  ...PRELUDE_GUESTS,
  { id: "cleo", name: "Cleo", mask: { colour: "emerald", shape: "cat", trim: "lace", feathers: 3 }, disconnected: false },
  { id: "dev", name: "Dev", mask: { colour: "red", shape: "plain", trim: "ribbons", feathers: 0 }, disconnected: false },
];

/** One beat of a Prelude: a caption for some seconds. Captions are always on. */
export interface PreludeBeat {
  seconds: number;
  caption: string;
  /** What the match's real screen shows during the beat. */
  scene?: PreludeScene;
  /** The Weave's real match screen as it looks during the beat. */
  picture?: WeavePicture;
  /** The Quadrille's real match screen as it looks during the beat. */
  quadrille?: QuadrillePicture;
  /** The Vigil's real match screen as it looks during the beat. */
  vigil?: VigilPicture;
  /** The Masked Hand's real match screen as it looks during the beat. */
  maskedHand?: MaskedHandPicture;
}

/** A Masked Hand or Masked Table Prelude beat's picture: Ana's own screen, drawn by the real screen. Other guests' hidden cards show only at the showdown, as in play. Guests are keyed by the Prelude's ids (ana, ben, and for a table cleo, dev), in seat order. */
export interface MaskedHandPicture {
  step: "dealt" | "betting" | "turned" | "accusing" | "showdown";
  deal: number;
  /** Ana's two hidden cards. */
  mine: number[];
  /** The table cards turned up. */
  table: number[];
  /** Each guest's chips after the ante and their bets. */
  stacks: Record<string, number>;
  pot: number;
  cap: number;
  /** Each guest's total bet in the open betting round. */
  bets?: Record<string, number>;
  /** Whose turn it is. */
  turn?: string;
  /** Guests who have folded. */
  folded?: string[];
  /** A table: the chips that make a guest safe. */
  target?: number;
  /** Revealed Accusations, and whether each hit; showdown only. */
  accusations?: Record<string, MaskedHandAccusation | null>;
  accused?: Record<string, boolean>;
  /** The hidden hands in the showdown (folded guests' stay hidden). */
  shown?: Record<string, number[]>;
  /** Ana has sealed hers. */
  sealed?: boolean;
}

/** A Vigil Prelude beat's picture: Ana's own screen, drawn by the real Vigil screen. Ben is never shown, as in play. */
export interface VigilPicture {
  step: "countdown" | "burning" | "pause" | "result";
  lot: number;
  /** Ana is holding the Candle button. */
  holding?: boolean;
  /** Ana's Candle left, in seconds; the full Candle by default. */
  candleSeconds?: number;
  /** Past Lots' winners, in order (null: No Favour); the Favours shown are their tally. */
  results?: ("ana" | "ben" | null)[];
}

/**
 * A Quadrille Prelude beat's picture, played by Ana (the first player) and Ben, drawn by the real Quadrille screen.
 * It names a position: the engine builds the view, replaying the worked example's moves on the real rules.
 */
export interface QuadrillePicture {
  /** The pieces on the board; omitted, both sides stand at their start. */
  pieces?: { owner: "ana" | "ben"; kind: PieceKind; row: number; column: number }[];
  /** The worked example's moves played so far (see `QuadrilleDef.example`); omitted, none. */
  played?: number;
  /** The worked example's re-order by Ben has been made (after 8 moves). */
  reordered?: boolean;
  /** The Routine screen, where Ana sets her order, instead of the board. */
  routine?: boolean;
  /** Ana's and Ben's Routines for a position not in the worked example. */
  ana?: string[];
  ben?: string[];
  /** The mover's piece, by its square, lit with the pattern of the mover's next Figure. */
  light?: { row: number; column: number };
  /** Ben ran out of time: Ana moves one of Ben's pieces with his Figure. */
  penalty?: boolean;
  /** Ana's turn is skipped for want of a legal square. */
  skipped?: boolean;
  /** The round ended by the cap or a win. */
  won?: { winner: "ana" | "ben"; why: "reached-throne" | "took-crown" | "more-pieces" | "nearer-throne" };
  cycle?: number;
  /** Rounds won by Ana and Ben. */
  points?: [number, number];
}

/** A Weave Prelude beat's picture: a board and what Ana and Ben have done on it, drawn by the real Weave screen. */
export interface WeavePicture {
  /** The id of one of the Weave's boards. */
  board: string;
  threads: Thread[];
  /** Whose turn it is, while the picture shows turns. */
  mover?: "ana" | "ben";
  /** How many Threads the turn places; 1 by default. */
  place?: number;
  /** Ben draws these paths in an Unravelling that Ana called; omitted, the picture shows turns. */
  paths?: WeavePaths;
  /** Rounds won by Ana and Ben. */
  points?: [number, number];
}

/** The Cipher Prelude's scenes, in order; each draws the match's own screens with Ana and Ben. */
export type PreludeScene = "title" | "tiles" | "rules" | "secrets" | "guesses" | "green" | "yellow" | "red" | "win";

/** The beat playing `elapsedMs` after a Prelude started; null before it or once it is over. Every phone reads the game's clock, so all show the same beat. */
export function preludeBeatAt(beats: readonly PreludeBeat[], elapsedMs: number): number | null {
  if (elapsedMs < 0) return null;
  let at = 0;
  for (let i = 0; i < beats.length; i++) {
    at += beats[i]!.seconds * 1000;
    if (elapsedMs < at) return i;
  }
  return null;
}

/** Short, scannable Rules card shown during think time and from the match menu. */
export interface RulesCard {
  goal: string;
  play: string[];
  win: string[];
  limits: string[];
}

export type MatchKind = "duel" | "salon";

/**
 * A match: data only. Each match type adds its own settings on top of these, and a new match on an existing
 * match type needs no code change.
 */
export interface MatchDef {
  id: string;
  name: string;
  /** The match type that plays it. */
  type: string;
  /** A Duel match (two guests) or a Salon match. */
  kind: MatchKind;
  /** The guest counts it allows: a Duel match's is [2]; a Salon match's are within 3 to 8. */
  guestCounts: number[];
  /** 1–2 crisp sentences for the break screen, speaking to the guest as "you". */
  rulesSummary: string;
  /** Structured, scannable rules (goal, how it plays, winning, key limits), opened from the rules button. */
  rulesCard: RulesCard;
  /** The worked example and rules, narrated and captioned. */
  prelude: PreludeBeat[];
  /** Think time after the Prelude: on a match's first play in a series, and on later plays. */
  thinkSeconds: { first: number; later: number };
}

/** The Cipher's match definition: the common fields plus its own settings. */
export interface CipherDef extends MatchDef {
  type: "cipher";
  /** The tiles on the keyboard. */
  tiles: string[];
  /** How many tiles a secret has. */
  secretLength: number;
  secretSeconds: number;
  turnSeconds: number;
  /** The Prelude's worked example: Ana's and Ben's secrets, and each one's guess at the other's. */
  example: { anaSecret: string; benSecret: string; anaGuess: string; benGuess: string };
}

/** The Weave's Thread colours, A to N, two Threads of each. */
export const WEAVE_COLOURS = [..."ABCDEFGHIJKLMN"] as const;
/** How many Threads of one colour there are. */
export const THREADS_PER_COLOUR = 2;

/** A Weave board: a name and grid rows, `.` playable, `#` blocked, any other letter an Anchor. */
export interface WeaveBoard {
  id: string;
  name: string;
  rows: string[];
}

/** The Weave's match definition: the common fields plus its own settings. */
export interface WeaveDef extends MatchDef {
  type: "weave";
  boards: WeaveBoard[];
  /** Rounds a guest must win to win the match. */
  roundsToWin: number;
  chooseSeconds: number;
  turnSeconds: number;
  unravelSeconds: number;
}

/** Paths drawn in the Unravelling: per colour, the squares (row * columns + column) from one end to the other, both ends included. */
export type WeavePaths = Record<string, number[]>;

/** One line of the Unravelling's checklist: a pair, and whether its path is valid yet (and if not, why). */
export interface WeaveCheck {
  colour: string;
  /** Only one Thread of the colour is down: its partner is placed where the path ends. */
  lone: boolean;
  ok: boolean;
  reason: string | null;
}

/** A Thread on a board: the square (row * columns + column) and its colour letter. */
export interface Thread {
  cell: number;
  colour: string;
}

/** The Quadrille's pieces: a guest leads one Crown and three Escorts. */
export type PieceKind = "crown" | "escort";

/** A Figure is data: its destination offsets (rows, columns) relative to the piece, and its emblem. Every Figure jumps. */
export interface QuadrilleFigure {
  id: string;
  name: string;
  offsets: [number, number][];
  emblem: string;
}

/** A square of the Quadrille board: row 0 is the first guest's back row, column 0 the left column. */
export interface Square {
  row: number;
  column: number;
}

/** A piece on the Quadrille board; a taken piece is gone from the board. */
export interface Piece extends Square {
  id: string;
  owner: GuestId;
  kind: PieceKind;
}

/** A legal move: a piece to a square, and the piece it takes, if any. */
export interface LegalMove extends Square {
  piece: string;
  takes: string | null;
}

/** The Quadrille's match definition: the common fields plus its own settings. */
export interface QuadrilleDef extends MatchDef {
  type: "quadrille";
  rows: number;
  columns: number;
  /** The first guest's pieces at the start; the second guest's are these turned half a circle. The Crown's square is its guest's Throne. */
  start: (Square & { kind: PieceKind })[];
  figures: QuadrilleFigure[];
  /** The Prelude's worked example: each guest's order, Ben's re-order, and the scripted moves by square, Ana first. */
  example: { ana: string[]; ben: string[]; benReordered: string[]; moves: { guest: "ana" | "ben"; from: [number, number]; to: [number, number] }[] };
  /** A round ends at the end of this many cycles. */
  cycleCap: number;
  /** Rounds a guest must win to win the match. */
  roundsToWin: number;
  routineSeconds: number;
  moveSeconds: number;
  penaltySeconds: number;
}

/** The Vigil's match definition: the common fields plus its own settings; a variant changes only these. */
export interface VigilDef extends MatchDef {
  type: "vigil";
  /** Each guest's Candle, in seconds. */
  candleSeconds: number;
  /** Lots, one Favour each. */
  lots: number;
  /** The countdown that opens a Lot, in seconds; holding when it ends enters the Lot. */
  countdownSeconds: number;
  /** A bid is the time held rounded down to this many seconds. */
  resolutionSeconds: number;
  /** The pause between a Lot closing and its result is drawn from the seed within this range, in seconds. */
  pauseSeconds: { min: number; max: number };
  /** How long a Lot's result shows, in seconds. */
  resultSeconds: number;
}

/** A Masked Hand match's settings: data, so a variant (more Deals, other stacks) changes only these. */
export interface MaskedHandSettings {
  /** Each number in the deck, and how many copies of each: 40 cards is four each of 1 to 10. */
  numbers: number;
  copies: number;
  hiddenCards: number;
  /** Table cards turned up in each betting round's turn: 2 then 2. */
  tableCards: number[];
  startingChips: number;
  ante: number;
  minimumBet: number[];
  raises: number;
  deals: number;
  dealShownSeconds: number;
  turnSeconds: number;
  accusationSeconds: number;
  showdownSeconds: number;
  /** A Masked Table: reaching the target (starting chips × guests ÷ (guests − 1), rounded down) makes a guest safe. */
  raceToSafe?: boolean;
  /** How long a safe or out announcement shows, in seconds. */
  safeShownSeconds?: number;
}

/** The Masked Hand's match definition: the common fields plus its own settings. */
export interface MaskedHandDef extends MatchDef, MaskedHandSettings {
  type: "maskedHand";
}

/** A sealed Accusation: a hand rank and the number it names. */
export interface MaskedHandAccusation {
  rank: "high-card" | "pair" | "two-pair" | "three-of-a-kind" | "straight" | "full-house" | "four-of-a-kind";
  number: number;
}

/** The lowest number an Accusation of each hand rank may name, up to 10: only hands that can exist (no "3 straight"). Shared so the picker offers exactly what the engine accepts. */
export const ACCUSATION_FIRST_NUMBER: Record<MaskedHandAccusation["rank"], number> = {
  "four-of-a-kind": 1,
  "full-house": 1,
  "three-of-a-kind": 1,
  pair: 1,
  "two-pair": 2,
  straight: 5,
  // The highest card of five distinct numbers that aren't a straight is at least 6.
  "high-card": 6,
};

/** A finished Deal as every guest and onlooker sees it: no hidden card unless a showdown showed it. */
export interface MaskedHandPastDeal {
  deal: number;
  /** Who took the pot; two guests when it was split. */
  winners: GuestId[];
  pot: number;
  /** Hidden cards the showdown turned up; null when a fold ended the Deal. */
  shown: Record<GuestId, number[]> | null;
  /** The Accusations revealed together; empty when a fold ended the Deal. */
  accusations: Record<GuestId, MaskedHandAccusation | null>;
}

/** The Masked Hand as a guest sees it: their own hidden cards, the table as it turns, bets and the pot. Never the other's hidden cards or Accusation before their reveal. */
export interface MaskedHandView {
  type: "maskedHand";
  /** The Deal now up, from 1, of `deals`. */
  deal: number;
  deals: number;
  step: "dealt" | "betting" | "turned" | "accusing" | "showdown" | "announced" | "ended";
  /** Your own hidden cards; empty for an onlooker. */
  mine: number[];
  /** The table cards turned up so far. */
  table: number[];
  /** Each guest's chips now: after the ante and what they have bet in the Deal. */
  stacks: Record<GuestId, number>;
  pot: number;
  /** What no guest's bets across the Deal may exceed; 0 between Deals. */
  cap: number;
  /** What a bet may reach in the open round: the cap less what each guest has committed in earlier rounds; 0 between Deals. */
  room: number;
  /** Each guest's total bet in the open betting round. */
  bets: Record<GuestId, number>;
  folded: GuestId[];
  raisesLeft: number;
  /** Whose turn it is and when it ends; null when nobody is betting. */
  turn: { guest: GuestId; deadline: number } | null;
  /** The guest who acted first in this Deal. */
  first: GuestId;
  /** While accusing: how many present guests have made theirs, and whether you have. */
  ready: { ready: number; of: number } | null;
  sealed: boolean;
  /** Once the Accusations are revealed: each showdown guest's Accusation. */
  accusations: Record<GuestId, MaskedHandAccusation | null> | null;
  /** Once the Accusations are revealed: whether each showdown guest's Accusation matched any hand in the showdown. */
  accusationHits: Record<GuestId, boolean> | null;
  /** Once the Accusations are revealed: whether each showdown guest's own hand was matched by an Accusation and falls to last. */
  accused: Record<GuestId, boolean> | null;
  /** In the showdown: every hidden card in it. */
  shown: Record<GuestId, number[]> | null;
  /** In the showdown: who takes the pot, how many chips it holds, and each showdown guest's best five-card hand. */
  showdown: { winners: GuestId[]; pot: number; hands: Record<GuestId, { rank: MaskedHandAccusation["rank"]; numbers: number[] }> } | null;
  past: MaskedHandPastDeal[];
  deadline: number | null;
  /** A Masked Table: the chips that make a guest safe; null in a Duel. */
  target: number | null;
  /** Guests who are safe, in the order they became safe. */
  safe: GuestId[];
  /** Guests who are out, in the order they went out. */
  out: GuestId[];
  /** While the safe or out announcement shows: who has just become safe or gone out. */
  announced: { safe: GuestId[]; out: GuestId[] } | null;
}

/** The Masked Hand's unmasking: every Deal's hidden cards and table cards, folded hands included, its Accusations and who took each pot. */
export interface MaskedHandUnmasking {
  type: "maskedHand";
  deals: {
    deal: number;
    hidden: Record<GuestId, number[]>;
    table: number[];
    folded: GuestId[];
    /** Each Accusation made, and whether it matched a hand in the showdown; null for none, and for a Deal a fold ended. */
    accusations: Record<GuestId, (MaskedHandAccusation & { hit: boolean }) | null>;
    winners: GuestId[];
    pot: number;
    /** A Masked Table: guests who became safe, went out, or gave a Gift after this Deal. */
    safe: GuestId[];
    out: GuestId[];
    gifts: { from: GuestId; chips: number }[];
  }[];
  chips: Record<GuestId, number>;
  /** The match's winner; null for a tie. */
  winner: GuestId | null;
  /** What decided it: a guest who couldn't pay the ante, more chips after the last Deal, or equal chips (a tie, replayed). */
  why: "ante" | "chips" | "level";
}

/** A match in play: its definition, copied in when drawn so a deploy never changes it, and its type's own state. */
export interface MatchRun {
  def: MatchDef;
  /** The match type's state; null until play begins, while the Prelude and think time run. */
  state: unknown;
  /** The Prelude or think time before play; null once play has begun. */
  intro: Intro | null;
}

/** The Prelude, then think time, before a match's own phases. */
export interface Intro {
  step: "prelude" | "think";
  /** A later play in the series: no Prelude, and the shorter think time. */
  later: boolean;
  startedAt: number;
  /** Guests who skipped the Prelude (step prelude) or are ready (step think). */
  acted: GuestId[];
  /** When think time last had the Prelude replayed; the clock doesn't stop for it. */
  replayAt: number | null;
}

/** How a match ends: a win for one guest, or a tie, which the series replays. */
export type MatchResult = { winner: GuestId } | { tie: true };

/** How a match ends: places from the top, each a non-empty group of guests; a Duel win is `[[winner], [other]]`, a Duel tie `[[a, b]]`. */
export type Ranking = GuestId[][];

/** The Narrator's lines, keyed by id; a line plays in full the first time and as a short announcement after. */
export type LineId = string;

/** The Narrator's line for the phase that just opened. */
export interface Narration {
  id: LineId;
  /** The first time it plays this game: the full line; otherwise a short announcement. */
  first: boolean;
  startedAt: number;
  seconds: number;
}

/** A match that counted toward the series: a tie is replayed and never recorded. */
export interface SeriesResult {
  name: string;
  winner: GuestId;
}

/** The best of three, between the two guests in the game. */
export interface Series {
  /** Matches won, by guest. */
  wins: Record<GuestId, number>;
  /** Every counted match, in order. */
  results: SeriesResult[];
  /** The ids of the matches whose Prelude has played in this series. */
  taught: string[];
  /** The ids of the matches drawn since the library was last used up. */
  played: string[];
  /** The next match, drawn and copied in at the start of a break; null otherwise. */
  next: MatchDef | null;
  /** The series winner; null while it runs, and after the Host ends the game early. */
  winner: GuestId | null;
  /** The guest who left, forfeiting the series. */
  forfeitedBy: GuestId | null;
  /** The guests who have tapped Rematch on the end screen. */
  rematch: GuestId[];
  /** The guests who have tapped Ready in the break. */
  breakReady: GuestId[];
  /** A Salon's Soirée score; null in a Duel. */
  soiree?: SoireeScore | null;
  /** One more, on the end screen: the Host's pick (a match id) and the guests who have accepted it. */
  oneMore?: { pick: string | null; accepted: GuestId[] };
}

/** The break between matches. */
export const BREAK_MS = 30_000;
/** A series ends when a guest has won this many matches. */
export const MATCHES_TO_WIN = 2;

/** The Host's choice of series length: the best of three matches, or a single match. */
export type SeriesLength = "best-of-three" | "single";
export const SERIES_LENGTHS: readonly SeriesLength[] = ["best-of-three", "single"];

/** The Host's Soirée length: 3 matches (the default), 5 matches or a single match. */
export type SoireeLength = "three" | "five" | "single";
export const SOIREE_LENGTHS: readonly SoireeLength[] = ["three", "five", "single"];
/** How many matches a Soirée of each length plays. */
export const SOIREE_MATCHES: Record<SoireeLength, number> = { three: 3, five: 5, single: 1 };

/** A Salon match that counted toward the Soirée: its Ranking, places from the top. */
export interface SoireeResult {
  name: string;
  ranking: Ranking;
  /** The points each place of `ranking` scored, in the same order: N−1 for the first, a shared place the best place it covers. */
  points: number[];
}

/** A Soirée's running score; a Salon's counterpart of the series' wins. */
export interface SoireeScore {
  /** Points by guest, from every finished match. */
  points: Record<GuestId, number>;
  /** How many times each guest has finished 1st, 2nd, 3rd… (index 0 is first); a shared place counts for the best place it covers. */
  places: Record<GuestId, number[]>;
  /** Every finished match's Ranking, in order. */
  rankings: SoireeResult[];
  /** The winner or winners (several on a shared win), in seat order; empty while it runs and after the Host ends the game early. */
  winners: GuestId[];
}

export interface PauseState {
  by: GuestId;
  at: number;
  absent: GuestId[];
}

export interface GameState {
  /** Duel or Salon, fixed at creation. */
  kind: GameKind;
  /** A Salon's Soirée length, set in the Foyer and kept by a Rematch. */
  soireeLength: SoireeLength;
  /** The Host's series length, set in the Foyer and kept by a Rematch. */
  seriesLength: SeriesLength;
  /** The ids of the allowed matches, in library order; never empty, and kept by a Rematch. */
  allowed: string[];
  phase: "foyer" | "match" | "break" | "ended";
  /** Seed state for every random draw; advances as draws are made. */
  seed: number;
  host: GuestId | null;
  guests: GuestRecord[];
  /** The Gallery: who joined to watch, in arrival order. Their ids share the guests' id space. */
  onlookers: GuestRecord[];
  /** When the current phase ends; null in the Foyer and once the game is deleted. */
  deadline: number | null;
  /** Non-null while the Host has paused an active match, think time, or break. */
  paused?: PauseState | null;
  /** The guests not connected right now, as the server last reported; only a marker, never a rule. */
  absent: GuestId[];
  /** Guests who left the Soirée for good; they are always absent, and no longer count toward the minimum to continue. */
  left?: GuestId[];
  /** True when the Host cancelled the game in the Foyer before it started. */
  cancelled?: boolean;
  /** The match being played, or in the break and on the end screen the match just finished; null in the Foyer and after an early end. */
  match: MatchRun | null;
  /** The series being played, or just finished; null in the Foyer. */
  series: Series | null;
  /** The Narrator's lines already played in full this game. */
  told: LineId[];
  /** The line for the phase now running, if any. */
  narration: Narration | null;
}

export type Action =
  /** Joins to play (the default) or to watch; Watch is the only choice once both seats are taken or the doors have closed. */
  | { type: "join"; guest: GuestId; name: string; role?: "play" | "watch" }
  /** Foyer only: an onlooker takes a free seat, or a guest (not the Host) gives theirs up to watch. */
  | { type: "switchRole"; guest: GuestId; role: "play" | "watch" }
  | { type: "removeGuest"; guest: GuestId; target: GuestId }
  | { type: "start"; guest: GuestId }
  /** The Host's series length; Foyer only. */
  | { type: "setSeriesLength"; guest: GuestId; length: SeriesLength }
  /** The Host's Soirée length; Foyer only, in a Salon. */
  | { type: "setSoireeLength"; guest: GuestId; length: SoireeLength }
  /** The Host's allowed matches (ids from the library, at least one); Foyer only. */
  | { type: "setAllowedMatches"; guest: GuestId; matches: string[] }
  | { type: "setInPerson"; guest: GuestId; inPerson: boolean }
  /** A Cipher secret, final once accepted. */
  | { type: "submitSecret"; guest: GuestId; tiles: string[] }
  /** A Cipher guess of any 9 tiles, final once accepted. */
  | { type: "submitGuess"; guest: GuestId; tiles: string[] }
  /** The Weave's chooser picks who goes first: "me" or "you". */
  | { type: "chooseFirst"; guest: GuestId; first: "me" | "you" }
  /** The Weave's turn: 1 Thread on a round's first turn, then 2 of different colours, final once accepted. */
  | { type: "placeThreads"; guest: GuestId; threads: Thread[] }
  /** The Weave's turn, instead of placing: claims the board can't be untangled. Rejected before the opponent has moved. */
  | { type: "callKnot"; guest: GuestId }
  /** The Weave's Unravelling: the prover's whole drawing so far, a path per colour (squares in order); a lone Thread's partner is a path's last square. */
  | { type: "setPaths"; guest: GuestId; paths: WeavePaths }
  /** The Weave's prover gives up the Unravelling: the caller scores the round. */
  | { type: "giveUp"; guest: GuestId }
  /** The Quadrille's Routine, or a re-order: the whole order of the five Figures (ids), kept as the guest's draft until they are ready. */
  | { type: "submitRoutine"; guest: GuestId; order: string[] }
  /** The Quadrille's move: one of the guest's pieces to a square their Figure reaches, final once accepted. */
  | { type: "move"; guest: GuestId; piece: string; row: number; column: number }
  /** The Vigil's Candle button pressed: during the countdown it can be pressed and let go freely; after it, never. */
  | { type: "press"; guest: GuestId }
  /** The Vigil's Candle button let go; after the countdown it is final for the Lot. */
  | { type: "release"; guest: GuestId }
  /** The Masked Hand's turn: bet or raise to a total for the round, call, or fold. There is no checking. */
  | { type: "bet"; guest: GuestId; to: number }
  | { type: "call"; guest: GuestId }
  | { type: "fold"; guest: GuestId }
  /** The Masked Hand's sealed Accusation: a hand rank and number, or null for none. Final once made. */
  | { type: "accuse"; guest: GuestId; accusation: MaskedHandAccusation | null }
  | { type: "endGame"; guest: GuestId }
  /** Pauses an active match, Prelude, think time, or break; Host only. */
  | { type: "pause"; guest: GuestId }
  /** Resumes a paused game; Host only. */
  | { type: "resume"; guest: GuestId }
  /** Cancels the Foyer before the game starts; Host only. */
  | { type: "cancelGame"; guest: GuestId }
  /** Skips the Prelude; it ends early once both guests have. Final once made. */
  | { type: "skipPrelude"; guest: GuestId }
  /** Ready in think time, or with a Quadrille Routine; it ends early once both guests are. Final once made. */
  | { type: "ready"; guest: GuestId }
  /** Plays the Prelude again during think time; the clock goes on. */
  | { type: "replayPrelude"; guest: GuestId }
  /** Starts a new series with the same guests, once both have tapped it. */
  | { type: "rematch"; guest: GuestId }
  /** The Host's pick for One more: any match of the library; end screen only. */
  | { type: "pickOneMore"; guest: GuestId; match: string }
  /** A guest accepts the picked One more; it starts once both have. */
  | { type: "acceptOneMore"; guest: GuestId }
  /** Forfeits the series: the opponent wins at once. */
  | { type: "leave"; guest: GuestId }
  /** The Host asks for a re-join link for a guest; the state doesn't change, the server issues the seat. */
  | { type: "rejoinLink"; guest: GuestId; target: GuestId }
  /** Who is connected right now; only the server sends it. */
  | { type: "presence"; present: GuestId[] }
  | { type: "tick" };

export type Rejection =
  | "doors are closed"
  | "this game is full"
  | "onlookers can't act on play"
  | "the Host keeps their seat"
  | "no seat is free"
  | "name needed"
  | "name too long"
  | "already joined"
  | "no such guest"
  | "only the Host can do that"
  | "the Host can't be removed"
  | "need exactly 2 guests to start"
  | "need at least 3 guests to start"
  | "no allowed match fits these guests"
  | "the game has started"
  | "the game hasn't started"
  | "the game hasn't ended"
  | "no such step is running"
  | "you have already submitted"
  | "that secret isn't valid"
  | "that guess isn't 9 tiles"
  | "time is up"
  | "it isn't your turn"
  | "that square can't take a Thread"
  | "that colour already has both Threads down"
  | "that turn places the wrong number of Threads"
  | "a turn's Threads must be different colours"
  | "the opponent hasn't moved yet"
  | "those paths aren't valid squares"
  | "a Routine holds each of the five Figures once"
  | "that move isn't legal for your Figure"
  | "the game has ended"
  | "no such series length"
  | "no such Soirée length"
  | "a Duel has no Soirée"
  | "no such match"
  | "allow at least one match"
  | "no checking: bet or fold"
  | "nothing to call"
  | "below the minimum bet"
  | "above the cap"
  | "a raise must beat the current bet"
  | "no raises left"
  | "no such hand"
  | "you have left"
  | "not enough guests remain"
  | "the Host cancels the game in the Foyer"
  | "the game is paused"
  | "the game isn't paused";

export type ApplyResult = { ok: true; state: GameState } | { ok: false; reason: Rejection };

export interface PublicGuest {
  id: GuestId;
  name: string;
  mask: Mask;
  /** Not connected right now; they play on as "no answer". */
  disconnected: boolean;
}

/** The Narrator's line as a guest hears it: a caption at `startedAt`, for `seconds`. */
export interface NarratorLine {
  id: LineId;
  first: boolean;
  text: string;
  startedAt: number;
  seconds: number;
}

/** The series as a guest sees it. */
export interface SeriesView {
  /** Matches won, by guest. */
  wins: Record<GuestId, number>;
  results: SeriesResult[];
  /** The series winner; null while it runs or after an early end. */
  winner: GuestId | null;
  /** The series ended because a guest left. */
  forfeitedBy: GuestId | null;
  /** Rematch taps: how many of the two guests, and whether you are one. */
  rematchReady: number;
  rematched: boolean;
  /** How many guests must tap Rematch: those still in the game. */
  rematchOf: number;
  /** A Salon's end-screen order: guests who stayed by points, then those who left (marked "Left"), later leavers above earlier ones; null in a Duel. */
  standings: { guest: GuestId; left: boolean }[] | null;
  /** A Salon's Soirée score, with the winner or winners once it ends; null in a Duel. */
  soiree: SoireeScore | null;
}

/** One more as a guest sees it on the end screen. */
export interface OneMoreView {
  /** Every match of the library, those not played in the series first. */
  choices: { id: string; name: string; played: boolean }[];
  /** The Host's pick, or null. */
  picked: string | null;
  /** How many of the two guests have accepted, and whether you have. */
  accepted: number;
  acceptedByYou: boolean;
  /** How many guests must accept: those still in the game. */
  of: number;
  /** You may pick (the Host). */
  canPick: boolean;
}

interface Seated {
  kind: GameKind;
  /** The seats this game holds: two in a Duel, eight in a Salon. */
  seats: number;
  series: SeriesView | null;
  you: GuestId;
  /** Your own in-person switch; never anyone else's. */
  inPerson: boolean;
  host: GuestId;
  guests: PublicGuest[];
  /** The Gallery: the onlookers' masks and names. */
  gallery: { id: GuestId; name: string; mask: Mask }[];
  /** The Narrator's line for this phase. */
  narrator: NarratorLine | null;
  /** Non-null while paused by the Host. */
  paused: { at: number } | null;
}

/** A clue for one tile of a guess: right place, in the secret elsewhere, or not (left) in it. Shown with a mark too: ✓ ↔ ✕. */
export type Clue = "green" | "yellow" | "red";
export const CLUE_MARKS: Record<Clue, string> = { green: "✓", yellow: "↔", red: "✕" };

/** One guess with its clues; an empty row (no tiles, no clues) when the guest didn't guess. */
export interface ClueRow {
  tiles: string[];
  clues: Clue[];
}

/** The Cipher as a guest sees it. Never the opponent's secret before the match ends, nor their guess before the turn's reveal. */
export interface CipherView {
  type: "cipher";
  step: "secret" | "turns" | "done";
  /** Your own secret once you have submitted (or been given one); null before. */
  secret: string[] | null;
  /** The opponent's secret, once the match is done; null before. */
  opponentSecret: string[] | null;
  /** Whether you have submitted (a secret in the secret step, a guess in a turn). */
  submitted: boolean;
  /** How many of the two guests are ready: "1 of 2 ready". */
  ready: number;
  /** When the step ends, by server time; null once it is over. */
  deadline: number | null;
  tiles: string[];
  secretLength: number;
  /** Every revealed turn: `mine` is your guess against the opponent's secret, `theirs` the opponent's against yours. */
  turns: { mine: ClueRow; theirs: ClueRow }[];
  /** Your guess this turn, once made; null before. */
  guess: string[] | null;
  /** Whether the opponent has guessed this turn: only that, never what. */
  opponentGuessed: boolean;
}

/** One slot of a Routine as a guest sees it: its Figure (null when hidden from them) and where it stands. */
export interface RoutineSlot {
  figure: string | null;
  /** Danced, the next to dance, still to dance, or the second guest's fifth in the opening, which sits out. */
  status: "used" | "next" | "waiting" | "out";
}

/** The Quadrille as a guest sees it. The board is public; a rival's Routine shows only its used and next Figures. */
export interface QuadrilleView {
  type: "quadrille";
  step: "routine" | "reorder" | "moves" | "done";
  rows: number;
  columns: number;
  /** Each guest's Throne. */
  thrones: Record<GuestId, Square>;
  figures: QuadrilleFigure[];
  pieces: Piece[];
  /** What each guest has taken, in order. */
  taken: Record<GuestId, PieceKind[]>;
  round: number;
  points: Record<GuestId, number>;
  roundsToWin: number;
  cycle: number;
  cycleCap: number;
  first: GuestId;
  /** Whose move it is, while step is moves; null otherwise. */
  mover: GuestId | null;
  /** Who is re-ordering, while step is reorder; null otherwise. */
  reorderer: GuestId | null;
  /** The clock now showing: the Routine's, a re-order's, or a move's (which starts only when the turn does); null when none runs. */
  deadline: number | null;
  /** Each guest's Routine, as you may see it: yours whole, theirs only used and next Figures. */
  routines: Record<GuestId, RoutineSlot[]>;
  /** Your own order being set or re-ordered, while you are; null otherwise. Never the rival's. */
  draft: string[] | null;
  /** Whether each guest is ready in the Routine or re-order. */
  ready: GuestId[];
  /** Your legal moves with the current Figure, while it is your move; empty otherwise. */
  legal: LegalMove[];
  /** The latest play: a move, or a turn skipped because the Figure had no legal square. */
  last: { guest: GuestId; figure: string; skipped: boolean; timeout: "penalty" | "random" | null; piece: string | null; from: Square | null; to: Square | null; takes: PieceKind | null } | null;
  /** The guest who ran out of time while the other makes the penalty move with their Figure; null otherwise. */
  penalty: GuestId | null;
  /** How the latest round ended, kept through the next Routine; a null winner is a level cap, replayed without counting. */
  won: { winner: GuestId | null; why: "reached-throne" | "took-crown" | "more-pieces" | "nearer-throne" | "level" } | null;
}

/** The Vigil as a guest sees it: their own Candle and hold, the Lot and Favours, and past results. Never the rival's hold, bid or Candle. */
export interface VigilView {
  type: "vigil";
  step: "countdown" | "burning" | "pause" | "result" | "done";
  /** The Lot now up, from 1. */
  lot: number;
  lots: number;
  favours: Record<GuestId, number>;
  /** Your Candle left, in milliseconds, as of the last time it was settled (a Candle burning now is shown by the client from `burnFrom`). */
  candleMs: number;
  /** The full Candle each guest begins the match with, in milliseconds. */
  candleMaxMs: number;
  /** How finely bids are rounded down, in milliseconds (500 ms for The Vigil). */
  resolutionMs: number;
  /** You are holding the Candle button. */
  holding: boolean;
  /** The Lot's burn has begun for you: you entered and haven't let go. */
  burning: boolean;
  /** You did not hold through the countdown, so you sit this Lot out. */
  satOut: boolean;
  /** True during the 3-second resume countdown after a pause during a live Lot. */
  resuming?: boolean;
  /** Milliseconds you burned in the current Lot prior to a pause; omitted otherwise. Never exposed for another guest. */
  burnedMs?: number;
  /** When the countdown ends and burning begins, or null when not applicable or hidden. */
  burnFrom: number | null;
  /** Past Lots' results: the winner, or null for No Favour. */
  results: { lot: number; winner: GuestId | null }[];
  deadline: number | null;
}

/** The Weave as a guest sees it: the board and every confirmed Thread are public. A pending Thread lives only in its placer's client until Place. */
export interface WeaveView {
  type: "weave";
  step: "choose" | "turns" | "unravel" | "done";
  board: WeaveBoard;
  /** Every confirmed Thread. */
  threads: Thread[];
  /** The round now being played, from 1. */
  round: number;
  /** Rounds won, by guest. */
  points: Record<GuestId, number>;
  roundsToWin: number;
  /** Who is choosing who goes first, while step is choose; null after. */
  chooser: GuestId | null;
  /** Whose turn it is to place, while step is turns; null otherwise. */
  mover: GuestId | null;
  /** How many Threads the turn places: 1 on a round's first turn, then 2. */
  place: number;
  deadline: number | null;
  /** The Unravelling, while step is unravel; null otherwise. Both guests watch the prover's paths live. */
  unravel: { caller: GuestId; prover: GuestId; paths: WeavePaths; checklist: WeaveCheck[] } | null;
  /** How the previous round ended, shown while the next begins; never a solution. */
  lastRound: { winner: GuestId; why: WeaveRoundEnd } | null;
}

/** Why a Weave round ended. */
export type WeaveRoundEnd = "proved" | "gave-up" | "unravel-timeout" | "turn-timeout";

/** The Prelude as a guest sees it: the beats and when they began, by server time. */
export interface PreludeView {
  beats: PreludeBeat[];
  startedAt: number;
  /** The worked example's tiles, for the match's real screens. */
  example: { anaSecret: string[]; benSecret: string[]; /** The one pair of guesses, with their clues against the secrets, as in a revealed turn. */ turn: { mine: ClueRow; theirs: ClueRow } } | null;
  tiles: string[];
  secretLength: number;
  /** A Weave Prelude's real screen for each beat, built by the engine so the client holds no path rules; empty for other matches. */
  pictures: WeaveView[];
  /** A Quadrille Prelude's real screen for each beat, with the piece lit on it; empty for other matches. */
  quadrilles: { view: QuadrilleView; light: string | null }[];
  /** A Vigil Prelude's real screen for each beat; empty for other matches. */
  vigils: VigilView[];
  /** A Masked Hand Prelude's real screen for each beat; empty for other matches. */
  maskedHands: MaskedHandView[];
}

/** The Prelude or think time before play. `ready` counts the two guests who have skipped or are ready: "1 of 2 ready". */
export interface IntroView {
  step: "prelude" | "think";
  deadline: number;
  ready: number;
  /** How many guests are here: "2 of 5 ready". */
  of: number;
  /** You have skipped (Prelude) or are ready (think time). */
  acted: boolean;
  /** The Prelude now playing: from the start, or from its latest replay in think time; null otherwise. */
  prelude: PreludeView | null;
}

/** What every match screen carries, with the Rules card for the rules button. */
export interface MatchSeen {
  /** The match's id: its narration files are named by it. */
  matchId: string;
  name: string;
  rulesSummary: string;
  rulesCard: RulesCard;
  /** Before play; null once it has begun. */
  intro: IntroView | null;
  /** The match type's view; null before play begins. */
  view: CipherView | WeaveView | QuadrilleView | VigilView | MaskedHandView | null;
}

/** A guess shown at the unmasking: the guest who made it, the turn (from 1) and the guess with its clues. */
export interface UnmaskedGuess {
  guest: GuestId;
  turn: number;
  row: ClueRow;
}

/** The Cipher's unmasking: both secrets, the winning guess(es) and each guest's closest guess, with clues. */
export interface CipherUnmasking {
  type: "cipher";
  secrets: Record<GuestId, string[]>;
  /** The guess that cracked the other's secret; both guests' when it ended in a tie. */
  winning: UnmaskedGuess[];
  /** Each guest's closest guess (most greens, then most yellows, then the earliest); null if they never guessed. */
  closest: Record<GuestId, UnmaskedGuess | null>;
}

/** The Weave's unmasking: the deciding round's final board, and who won each round and how. Never a solution. */
export interface WeaveUnmasking {
  type: "weave";
  board: WeaveBoard;
  /** Every confirmed Thread of the deciding round. */
  threads: Thread[];
  /** Every round in order: who won it and how. */
  rounds: { round: number; winner: GuestId; why: WeaveRoundEnd }[];
}

/** The Quadrille's unmasking: the winning move and the final position of the deciding round, with why it ended. */
export interface QuadrilleUnmasking {
  type: "quadrille";
  rows: number;
  columns: number;
  thrones: Record<GuestId, Square>;
  /** The final position. */
  pieces: Piece[];
  taken: Record<GuestId, PieceKind[]>;
  winner: GuestId;
  /** Why the deciding round ended: a Crown on the Throne, a Crown taken, or the cycle cap (more pieces, a nearer Crown). */
  why: "reached-throne" | "took-crown" | "more-pieces" | "nearer-throne";
  /** The winning move, for playing again; null when the cycle cap ended the round. */
  move: { guest: GuestId; figure: string; piece: string; from: Square; to: Square; takes: PieceKind | null } | null;
}

/** The Vigil's unmasking: every Lot's two bids (null: sat out) and winner, both Candles left, and what decided the match. */
export interface VigilUnmasking {
  type: "vigil";
  lots: { lot: number; bids: Record<GuestId, number | null>; winner: GuestId | null }[];
  /** Each guest's Candle left at the end, in milliseconds. */
  candleMs: Record<GuestId, number>;
  /** The match's winner; null for a tie. */
  winner: GuestId | null;
  /** What decided it: more Favours, more Candle left, or nothing (a tie, replayed). */
  why: "favours" | "candle" | "level";
}

/** What a match type draws when its match has ended. */
export type Unmasking = CipherUnmasking | WeaveUnmasking | QuadrilleUnmasking | VigilUnmasking | MaskedHandUnmasking;

/** A match that has ended, with its unmasking: the match type's view of the final state, secrets and all. */
export interface FinishedMatchView {
  name: string;
  /** A Duel match's result; in a Salon read `ranking`. */
  result: MatchResult;
  /** The match's Ranking, places from the top. */
  ranking: Ranking;
  view: CipherView | WeaveView | QuadrilleView | VigilView | MaskedHandView;
  /** The Masked Hand's unmasking: every Deal's cards, folded hands included. Absent for other matches. */
  maskedHand?: MaskedHandUnmasking;
  /** The Vigil's unmasking: every Lot's bids and the Candles left, which its view alone never carries. Absent for other matches. */
  vigil?: VigilUnmasking;
}

export type GuestView =
  | (Seated & { phase: "foyer"; canStart: boolean; canRemove: boolean; /** What the Host has chosen; both guests see it as it changes. */ seriesLength: SeriesLength; /** A Salon's Soirée length, as chosen. */ soireeLength: SoireeLength; /** Every match of the library of this game's kind, ticked or not, in library order; `needs` marks an allowed-or-not match that doesn't fit the guests present ("needs 4–6 guests"). */ matches: { id: string; name: string; allowed: boolean; needs: string | null }[]; /** Why start is disabled, or null when it isn't. */ startReason: string | null; /** You may change the length and the allowed matches. */ canChoose: boolean })
  | (Seated & { phase: "match"; match: MatchSeen })
  /** The break: the score and the next match, until `deadline`. */
  | (Seated & { phase: "break"; next: { name: string; rulesSummary: string }; deadline: number; match: FinishedMatchView; /** How many of the two guests have tapped Ready: "1 of 2 ready". */ ready: number; /** The guests who are here, the counter's total. */ of: number; /** You have tapped Ready. */ readied: boolean })
  /** The end screen; `match` is the match just finished, null if the Host ended the game early. */
  | (Seated & { phase: "ended"; cancelled: boolean; match: FinishedMatchView | null; /** One more; null when no series ran. */ oneMore: OneMoreView | null });

/** Message envelope. */
export type ServerMessage =
  | { type: "view"; view: GuestView; version: number; build: string; /** Server time when sent, for the client's clock offset. */ now: number }
  | { type: "seat"; guest: GuestId; token: string }
  /** To the Host only: a fresh seat token for `guest`, to share as a re-join link. */
  | { type: "rejoin"; guest: GuestId; token: string }
  | { type: "error"; reason: string };

export type ClientMessage =
  | { type: "join"; name: string; role?: "play" | "watch" }
  | { type: "action"; id: string; action: ClientAction };

/** An action as a client sends it; the server fills in the acting guest. */
export type ClientAction =
  | { type: "removeGuest"; target: GuestId }
  | { type: "switchRole"; role: "play" | "watch" }
  | { type: "start" }
  | { type: "setSeriesLength"; length: SeriesLength }
  | { type: "setSoireeLength"; length: SoireeLength }
  | { type: "setAllowedMatches"; matches: string[] }
  | { type: "setInPerson"; inPerson: boolean }
  | { type: "submitSecret"; tiles: string[] }
  | { type: "submitGuess"; tiles: string[] }
  | { type: "chooseFirst"; first: "me" | "you" }
  | { type: "placeThreads"; threads: Thread[] }
  | { type: "callKnot" }
  | { type: "setPaths"; paths: WeavePaths }
  | { type: "giveUp" }
  | { type: "submitRoutine"; order: string[] }
  | { type: "move"; piece: string; row: number; column: number }
  | { type: "press" }
  | { type: "release" }
  | { type: "bet"; to: number }
  | { type: "call" }
  | { type: "fold" }
  | { type: "accuse"; accusation: MaskedHandAccusation | null }
  | { type: "endGame" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "cancelGame" }
  | { type: "skipPrelude" }
  | { type: "ready" }
  | { type: "replayPrelude" }
  | { type: "rematch" }
  | { type: "pickOneMore"; match: string }
  | { type: "acceptOneMore" }
  | { type: "leave" }
  | { type: "rejoinLink"; target: GuestId };

const CLIENT_ACTION_TYPES: readonly string[] = ["removeGuest", "switchRole", "start", "setSeriesLength", "setSoireeLength", "setAllowedMatches", "setInPerson", "submitSecret", "submitGuess", "chooseFirst", "placeThreads", "callKnot", "setPaths", "giveUp", "submitRoutine", "move", "press", "release", "bet", "call", "fold", "accuse", "endGame", "pause", "resume", "cancelGame", "skipPrelude", "ready", "replayPrelude", "rematch", "pickOneMore", "acceptOneMore", "leave", "rejoinLink"] satisfies ClientAction["type"][];

/** True only for the actions a client may send; never `tick`, which only the alarm sends. */
export function isClientAction(value: unknown): value is ClientAction {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && CLIENT_ACTION_TYPES.includes(type);
}

/** WebSocket close codes the server uses. */
export const CLOSE_TAKEN_OVER = 4001;
export const CLOSE_NO_SEAT = 4002;
export const CLOSE_REMOVED = 4003;
/** Someone tried to watch a game whose Gallery is full. */
export const CLOSE_FULL = 4004;
/** Someone tried to play, but both seats are taken or the doors have closed: they may still watch. */
export const CLOSE_WATCH_ONLY = 4005;

/** Response of POST /api/games and of the join route. */
export interface SeatGrant {
  code: string;
  guest: GuestId;
  token: string;
}
