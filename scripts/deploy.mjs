// One command to deploy: builds the client with a fresh build id and ships the Worker with the same id.
import { execFileSync } from "node:child_process";
const build = process.env.BUILD_ID ?? `${Date.now().toString(36)}`;
const env = { ...process.env, BUILD_ID: build };
// On Windows npx is npx.cmd, which only a shell can start.
const shell = process.platform === "win32";
execFileSync("npx", ["vite", "build"], { stdio: "inherit", env, shell });
execFileSync("npx", ["wrangler", "deploy", "--var", `BUILD_ID:${build}`], { stdio: "inherit", env, shell });
