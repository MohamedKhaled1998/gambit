import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const videoRoot = path.resolve(__dirname, "..");
const outDir = path.resolve(videoRoot, "..", "src", "client", "public", "video");

const ALL_IDS = ["cipher", "weave", "quadrille", "vigil", "masked-hand", "masked-table", "candlelit-vigil", "lanterns", "pageant", "cavalcade", "murmur", "brim", "brimming-table", "folly", "follies"];
const requested = process.argv.slice(2);
const targets = requested.length > 0 ? requested : ALL_IDS;

for (const id of targets) {
  if (!ALL_IDS.includes(id)) {
    console.error(`Unknown composition "${id}". Valid compositions: ${ALL_IDS.join(", ")}`);
    process.exit(1);
  }
}

fs.mkdirSync(outDir, { recursive: true });
const remotionBin = path.resolve(videoRoot, "node_modules", ".bin", process.platform === "win32" ? "remotion.cmd" : "remotion");

for (const id of targets) {
  const tmpFile = path.join(outDir, `${id}.tmp.mp4`);
  const finalFile = path.join(outDir, `${id}.mp4`);
  console.log(`\n=== Rendering ${id} ===`);
  const remotionArgs = [
    "render",
    "src/index.ts",
    id,
    tmpFile,
    "--public-dir=../src/client/public",
    "--codec=h264",
    "--pixel-format=yuv420p",
    "--image-format=png",
    "--crf=26",
    "--muted",
  ];
  if (process.platform === "win32") {
    execFileSync("cmd.exe", ["/c", remotionBin, ...remotionArgs], { cwd: videoRoot, stdio: "inherit" });
  } else {
    execFileSync(remotionBin, remotionArgs, { cwd: videoRoot, stdio: "inherit" });
  }

  console.log(`=== Applying +faststart to ${id}.mp4 ===`);
  execFileSync(
    "ffmpeg",
    ["-y", "-i", tmpFile, "-c", "copy", "-an", "-movflags", "+faststart", finalFile],
    { cwd: videoRoot, stdio: "inherit" },
  );
  fs.unlinkSync(tmpFile);

  const bytes = fs.statSync(finalFile).size;
  const mb = (bytes / (1024 * 1024)).toFixed(2);
  console.log(`Rendered ${finalFile} (${bytes} bytes / ${mb} MiB)`);
}
