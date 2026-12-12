// Local dev server: builds the client once, then rebuilds it on every save while wrangler dev serves it on :8787.
// A client edit needs only a reload; a change to wrangler.jsonc still needs a restart.
import { execFileSync, spawn } from "node:child_process";
// On Windows npx is npx.cmd, which only a shell can start.
const shell = process.platform === "win32";
execFileSync("npx", ["vite", "build"], { stdio: "inherit", shell });
const children = [
  spawn("npx", ["vite", "build", "--watch"], { stdio: "inherit", shell }),
  spawn("npx", ["wrangler", "dev"], { stdio: "inherit", shell }),
];
const stop = () => { for (const c of children) c.kill(); process.exit(); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const c of children) c.on("exit", stop);
