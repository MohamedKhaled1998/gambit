// Playtest helper: seats scripted guests in a game on the running dev server (npm run dev) and drives it to a step,
// so a browser can take one seat there without clicking through the Foyer. Prints a ?rejoin= link for the browser's
// seat, then stays connected so the scripted guests stay present (Ctrl+C to stop).
//
//   node scripts/seat.mjs [options]
//     --kind duel|salon     kind of game (default duel, or salon with --match the-cavalcade)
//     --guests N            guests seated, the browser's seat included (default 2 for a Duel, 4 for a Salon)
//     --match ID            the one match the series may draw, e.g. the-cipher, the-candlelit-vigil (default: any)
//     --to STEP             foyer | intro (explainer playing) | think | play (default play)
//     --turns N             the Cipher: wrong guesses each scripted guest plays first (default 0)
//     --tie                 the Cipher: both guests then crack each other on the same turn, so the match ties
//     --showing N           The Lanterns (--match the-lanterns): every guest, the browser's seat too, seals a Garland and
//                           plays the Showings before N, so the browser's seat is at Showing N (1–7). Without it,
//                           --to play leaves The Lanterns at the building step, nothing sealed
//     --pageant parade|search|reveal   The Pageant or The Cavalcade (--match): seat at a Procession step
//     --pageant-procession N         seat at Procession N (1–3; default 1, requires --pageant)
//     --browser host|last   the seat the browser takes: the Host or the last guest (default last)
//     --base URL            dev server (default http://localhost:8787)
//
// Two seats in one browser need two origins: open one at http://127.0.0.1:8787 and one at http://localhost:8787.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

if (process.argv.includes("--help")) {
  const header = readFileSync(new URL(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//"));
  console.log(header.map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
  process.exit(0);
}

const { values: opt } = parseArgs({
  options: {
    kind: { type: "string" },
    guests: { type: "string" },
    match: { type: "string" },
    to: { type: "string", default: "play" },
    turns: { type: "string", default: "0" },
    tie: { type: "boolean", default: false },
    showing: { type: "string" },
    pageant: { type: "string" },
    "pageant-procession": { type: "string", default: "1" },
    browser: { type: "string", default: "last" },
    base: { type: "string", default: "http://localhost:8787" },
  },
});
const STEPS = ["foyer", "intro", "think", "play"];
if (!STEPS.includes(opt.to)) throw new Error(`--to must be one of ${STEPS.join(", ")}`);
if (opt.pageant && (!["parade", "search", "reveal"].includes(opt.pageant) || opt.to !== "play" || !["the-pageant", "the-cavalcade"].includes(opt.match))) {
  throw new Error("--pageant requires --to play and --match the-pageant or the-cavalcade, and must be parade, search or reveal");
}
const procession = Number(opt["pageant-procession"]);
if (![1, 2, 3].includes(procession) || (procession !== 1 && !opt.pageant)) {
  throw new Error("--pageant-procession requires --pageant and must be 1 to 3");
}
const kind = opt.kind ?? (opt.match === "the-cavalcade" ? "salon" : "duel");
const salon = kind === "salon";
const count = Number(opt.guests ?? (salon ? 4 : 2));
const NAMES = ["Ana", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hana"].slice(0, count);
const reach = (step) => STEPS.indexOf(opt.to) >= STEPS.indexOf(step);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const id = () => `seat-${Date.now()}-${n++}`;

function connect(code, token, name) {
  const url = new URL(`/parties/game/${code}`, opt.base.replace(/^http/, "ws"));
  if (token) url.searchParams.set("token", token);
  const ws = new WebSocket(url);
  const g = { name, ws, token, view: null };
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.type === "seat") g.token = m.token;
    if (m.type === "view") g.view = m.view;
    if (m.type === "error") console.error(`${name}: ${m.reason}`);
  };
  g.open = new Promise((r) => (ws.onopen = r));
  g.act = (action) => ws.send(JSON.stringify({ type: "action", id: id(), action }));
  return g;
}

const res = await fetch(new URL("/api/games", opt.base), { method: "POST", body: JSON.stringify({ name: NAMES[0], kind }) });
const grant = await res.json();
if (grant.error) throw new Error(grant.error);
const guests = [connect(grant.code, grant.token, NAMES[0])];
await guests[0].open;
for (const name of NAMES.slice(1)) {
  const g = connect(grant.code, null, name);
  await g.open;
  g.ws.send(JSON.stringify({ type: "join", name }));
  guests.push(g);
  await sleep(250);
}
await sleep(300);
const host = guests[0];
host.act(salon ? { type: "setSoireeLength", length: "single" } : { type: "setSeriesLength", length: "single" });
if (opt.match) host.act({ type: "setAllowedMatches", matches: [opt.match] });
await sleep(300);

// The browser takes over its seat when the requested step starts.
const browser = opt.browser === "host" ? host : guests.at(-1);
const link = (g) => `${opt.base.replace("localhost", "127.0.0.1")}/?rejoin=${grant.code}.${g.token}`;
const seat = { code: grant.code, browser: { name: browser.name, link: link(browser) } };

if (reach("intro")) {
  host.act({ type: "start" });
  await sleep(500);
}
if (reach("think")) {
  host.act({ type: "skipIntro" });
  await sleep(300);
}
if (reach("play")) {
  for (const g of guests) g.act({ type: "ready" });
  await sleep(600);
}
const step = () => host.view?.match?.view?.step;

// The Cipher: two valid secrets, then wrong guesses, then an optional tie.
const SECRETS = [["1", "2", "3", "+", "4", "=", "1", "2", "7"], ["5", "0", "+", "5", "0", "=", "1", "0", "0"]];
if (reach("play") && step() === "secret" && !salon) {
  guests.forEach((g, i) => g.act({ type: "submitSecret", tiles: SECRETS[i] }));
  await sleep(800);
  const wrong = [["1", "1", "1", "1", "1", "1", "1", "1", "1"], ["2", "2", "+", "4", "=", "1", "1", "1", "3"]];
  for (let t = 0; t < Number(opt.turns); t++) {
    guests.forEach((g, i) => g.act({ type: "submitGuess", tiles: wrong[i] }));
    await sleep(250);
  }
  if (opt.tie) {
    guests.forEach((g, i) => g.act({ type: "submitGuess", tiles: SECRETS[1 - i] }));
    await sleep(800);
  }
}

// The Lanterns: two valid Garlands, then each Showing before the one asked for, every guest showing their leftmost
// unshown Lantern. These Garlands never let a lead get out of reach before the seventh Showing.
const GARLANDS = [[0, 1, 3, 4, 5, 8, 9], [1, 1, 2, 4, 5, 7, 9]];
const lanterns = () => host.view?.match?.view?.type === "lanterns" ? host.view.match.view : null;
if (reach("play") && opt.showing && lanterns() && !salon) {
  const target = Number(opt.showing);
  if (!(target >= 1 && target <= lanterns().showings)) throw new Error(`--showing must be 1 to ${lanterns().showings}`);
  guests.forEach((g, i) => g.act({ type: "sealGarland", fortunes: GARLANDS[i] }));
  await sleep(800);
  while (lanterns()?.step === "showings" && lanterns().showing < target) {
    const v = lanterns();
    if (v.play === "result") { await sleep(500); continue; }
    const toPlay = v.play === "lead" ? v.leader : guests.map((g) => g.view.you).find((y) => y !== v.leader);
    const g = guests.find((x) => x.view.you === toPlay);
    const shown = g.view.match.view.shown;
    g.act({ type: "show", lantern: v.glows.findIndex((_, i) => !shown.includes(i)) });
    await sleep(400);
  }
}

// The Pageant: the public stage clock drives the Parades and the gap into the Search.
if (opt.pageant) {
  const pageant = () => host.view?.match?.view?.type === "pageant" ? host.view.match.view : null;
  const waitFor = async (predicate, message) => {
    const timeout = Date.now() + 75_000;
    while (!predicate()) {
      if (Date.now() >= timeout) {
        const latest = pageant();
        throw new Error(`${message} (last step: ${latest?.step ?? "none"}, Procession ${(latest?.procession ?? -1) + 1})`);
      }
      await sleep(50);
    }
  };
  for (let index = 0; index < procession; index++) {
    const final = index === procession - 1;
    const step = final && opt.pageant !== "reveal" ? opt.pageant : "search";
    await waitFor(() => pageant()?.procession === index && pageant()?.step === step,
      `The match did not reach ${step} in Procession ${index + 1}`);
    if (!final || opt.pageant === "reveal") {
      for (const [i, guest] of guests.entries()) {
        guest.act({ type: "mark", cell: i });
        guest.act({ type: "seal" });
      }
      await waitFor(() => pageant()?.step === "reveal", "The match did not reveal the marks");
    }
  }
}

browser.ws.close();
console.log(JSON.stringify({ ...seat, phase: host.view?.phase, step: step() ?? host.view?.match?.intro?.step ?? null }, null, 2));
setInterval(() => {}, 1 << 30);
