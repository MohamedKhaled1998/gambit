import fs from "node:fs";
import path from "node:path";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig, type Plugin } from "vitest/config";

const exclude = ["**/node_modules/**", "**/dist/**", ".worktrees/**", ".wrangler/**"];

/**
 * Splits `nearness.json` (~9.6 MB) into ~640 KB virtual chunks during Vitest server runs so
 * `@cloudflare/vitest-plugin`'s WebSocket module runner never exceeds `workerd`'s frame limit.
 */
function chunkNearnessForWorkerd(): Plugin {
  const nearnessPath = path.resolve(import.meta.dirname, "src/content/murmur/nearness.json");
  let chunks: string[] | null = null;
  return {
    name: "murmur-nearness-chunks",
    enforce: "pre",
    resolveId(source) {
      if (source.endsWith("/nearness.json") || source.endsWith("\\nearness.json")) {
        return "\0virtual:nearness-index";
      }
      if (source.startsWith("virtual:nearness-chunk-")) return "\0" + source;
    },
    load(id) {
      if (id === "\0virtual:nearness-index") {
        if (!chunks) {
          const obj = JSON.parse(fs.readFileSync(nearnessPath, "utf8")) as Record<string, unknown>;
          const entries = Object.entries(obj);
          chunks = [];
          for (let i = 0; i < entries.length; i += 20) {
            chunks.push(JSON.stringify(Object.fromEntries(entries.slice(i, i + 20))));
          }
        }
        const imports = chunks.map((_, i) => `import c${i} from "virtual:nearness-chunk-${i}";`).join("\n");
        const merged = chunks.map((_, i) => `...c${i}`).join(", ");
        return `${imports}\nexport default { ${merged} };`;
      }
      if (id.startsWith("\0virtual:nearness-chunk-")) {
        const idx = Number(id.slice("\0virtual:nearness-chunk-".length));
        return `export default JSON.parse(${JSON.stringify(chunks![idx]!)});`;
      }
    },
  };
}

export default defineConfig({
  test: {
    exclude,
    projects: [
      { test: { name: "engine", include: ["test/engine/**/*.test.ts"], exclude, environment: "node" } },
      {
        plugins: [
          chunkNearnessForWorkerd(),
          cloudflareTest({
            wrangler: { configPath: "./wrangler.jsonc" },
            miniflare: { bindings: { BUILD_ID: "test-build" } },
          }),
        ],
        test: { name: "server", fileParallelism: false, include: ["test/server/**/*.test.ts"], exclude },
      },
    ],
  },
});
