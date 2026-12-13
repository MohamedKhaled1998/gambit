import fs from "node:fs";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const build = process.env["BUILD_ID"] ?? "dev";
const vocabularySource = fileURLToPath(new URL("src/content/murmur/vocabulary.json", import.meta.url));

/** Copies only the bilingual vocabulary (never nearness.json or passwords.json) into the client assets. */
function murmurVocabularyAsset(): Plugin {
  return {
    name: "murmur-vocabulary-asset",
    configureServer(server) {
      server.middlewares.use("/murmur/vocabulary.json", (_req, res) => {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(fs.readFileSync(vocabularySource));
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "murmur/vocabulary.json",
        source: fs.readFileSync(vocabularySource, "utf8"),
      });
    },
  };
}

export default defineConfig({
  root: "src/client",
  plugins: [react(), murmurVocabularyAsset()],
  define: { __BUILD_ID__: JSON.stringify(build) },
  build: { outDir: "../../dist/client", emptyOutDir: true },
  server: { proxy: { "/api": "http://localhost:8787", "/parties": { target: "http://localhost:8787", ws: true } } },
});
