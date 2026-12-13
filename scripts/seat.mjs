// Playtest helper: seats scripted guests in a game on the running dev server (npm run dev) and drives it to a step,
// so a browser can take one seat there without clicking through the Foyer. Prints a ?rejoin= link for the browser's
// seat, then stays connected so the scripted guests stay present (Ctrl+C to stop).
//
//   node scripts/seat.mjs [options]
//     --kind duel|salon     kind of game (default duel)
//     --guests N            guests seated, the browser's seat included (default 2 for a Duel, 4 for a Salon)
//     --match ID            the one match the series may draw, e.g. the-cipher, the-candlelit-vigil (default: any)
//     --to STEP             foyer | intro (explainer playing) | think | play (default play)
//     --turns N             the Cipher: wrong guesses each scripted guest plays first (default 0)
//     --tie                 the Cipher: both guests then crack each other on the same turn, so the match ties
//     --showing N           The Lanterns (--match the-lanterns): every guest, the browser's seat too, seals a Garland and
//                           plays the Showings before N, so the browser's seat is at Showing N (1–7). Without it,
//                           --to play leaves The Lanterns at the building step, nothing sealed
//     --step STEP           The Murmur (--match the-murmur): choosing | search | guess | reveal1 | reveal2 (default: choosing)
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
    step: { type: "string" },
    browser: { type: "string", default: "last" },
    base: { type: "string", default: "http://localhost:8787" },
  },
});
const STEPS = ["foyer", "intro", "think", "play"];
if (!STEPS.includes(opt.to)) throw new Error(`--to must be one of ${STEPS.join(", ")}`);
const kind = opt.kind ?? (opt.match === "the-murmur" ? "salon" : "duel");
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

// The browser's seat leaves the script before play starts; the clock gives it the worst result if it never acts.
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

// The Murmur: choose a Password, optionally murmur words, seal Hunches, and advance to choosing | search | guess | reveal1 | reveal2.
const murmurView = () => (host.view?.match?.view?.type === "murmur" ? host.view.match.view : null);
const waitFor = async (pred, timeoutMs = 6000) => {
  const start = Date.now();
  while (!pred() && Date.now() - start < timeoutMs) await sleep(100);
};
const MURMUR_STEPS = ["choosing", "choose", "search", "guess", "reveal1", "reveal2"];
if (reach("play") && opt.step && murmurView()) {
  if (!MURMUR_STEPS.includes(opt.step)) throw new Error(`--step must be one of ${MURMUR_STEPS.join(", ")}`);
  const targetStep = opt.step === "choose" ? "choosing" : opt.step;
  if (targetStep !== "choosing") {
    const nearness = JSON.parse(readFileSync(new URL("../src/content/murmur/nearness.json", import.meta.url), "utf8"));
    const passwords = JSON.parse(readFileSync(new URL("../src/content/murmur/passwords.json", import.meta.url), "utf8"));
    const keeperGuest = guests.find((g) => g.view?.you === murmurView()?.keeper) ?? host;
    const pw = keeperGuest.view?.match?.view?.choices?.[0];
    if (!pw) throw new Error("No dealt Passwords on Keeper view");
    keeperGuest.act({ type: "choose", password: pw });
    await waitFor(() => murmurView()?.step === "search");

    const banned = new Set(passwords[pw] ?? [pw]);
    const row = (nearness[pw] ?? []).filter(([id]) => !banned.has(id));
    const under = row.filter(([, pct]) => pct < 95);
    const over = row.filter(([, pct]) => pct >= 95);
    // Pick representative under-bar murmurs (e.g. near 91%, 78%, 55%) and an over-bar Echo.
    const midSearchWords = [under[10]?.[0], under[35]?.[0], under[90]?.[0]].filter(Boolean);
    const echoWord = over[3]?.[0] ?? row[0]?.[0];

    if (targetStep === "search") {
      for (const w of midSearchWords) {
        keeperGuest.act({ type: "murmur", word: w });
        await sleep(180);
      }
    } else {
      for (const w of [midSearchWords[0], midSearchWords[1]].filter(Boolean)) {
        keeperGuest.act({ type: "murmur", word: w });
        await sleep(150);
      }
      if (echoWord) keeperGuest.act({ type: "murmur", word: echoWord });
      await waitFor(() => murmurView()?.step === "guess");

      const listeners = guests.filter((g) => g.view?.you !== murmurView()?.keeper);
      if (targetStep === "guess") {
        // Seal one non-browser Listener so the "Sealed · 1 of N" counter is populated while the browser can still seal.
        const helper = listeners.find((g) => g !== browser);
        const decoy = under[2]?.[0] ?? over[0]?.[0];
        if (helper && decoy) {
          helper.act({ type: "hunch", word: decoy });
          await sleep(250);
        }
      } else {
        // Seal every Listener (one with the Password, others with near words) to open reveal1 and optionally reveal2.
        listeners.forEach((g, idx) => {
          const w = idx === 0 ? pw : (under[idx + 1]?.[0] ?? over[idx]?.[0] ?? pw);
          g.act({ type: "hunch", word: w });
        });
        await waitFor(() => murmurView()?.step === "reveal1" || murmurView()?.step === "reveal2");
        if (targetStep === "reveal2") await waitFor(() => murmurView()?.step === "reveal2", 4000);
      }
    }
  }
}

browser.ws.close();
console.log(JSON.stringify({ ...seat, phase: host.view?.phase, step: step() ?? host.view?.match?.intro?.step ?? null }, null, 2));
setInterval(() => {}, 1 << 30);
