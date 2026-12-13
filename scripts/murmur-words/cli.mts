import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { build, compare } from "./build.mts";
import { bge, openai } from "./embeddings.mts";

const [command, ...options] = process.argv.slice(2);
if (!["build", "compare"].includes(command ?? "") || options.some(o => !["--openai", "--allow-upload"].includes(o))) {
  throw Error("Run cli.mts build [--openai --allow-upload] or cli.mts compare --allow-upload");
}

const here = import.meta.dirname;
const root = resolve(here, "../..");
const folder = process.env.MURMUR_MODEL_DIR ?? join(root, ".venv");
const content = join(root, "src/content/murmur");
const review = join(here, "review.tsv");
const source = readFileSync(join(here, "vocabulary.tsv"), "utf8");
const sheet = existsSync(review) ? readFileSync(review, "utf8") : "";

function cached(name: string, run: (prompts: string[]) => Promise<number[][]>) {
  return async (prompts: string[]) => {
    const file = join(folder, name + ".json");
    const vectors: Record<string, number[]> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
    const missing = [...new Set(prompts.filter(p => !vectors[p]))];
    if (missing.length) {
      const results = await run(missing);
      if (results.length !== missing.length) throw Error("Incomplete embedding batch");
      missing.forEach((p, i) => vectors[p] = results[i]!);
      writeFileSync(file, JSON.stringify(vectors));
    }
    return prompts.map(p => vectors[p]!);
  };
}

const local = cached("bge", prompts => bge(folder, prompts));
const remote = cached("text-embedding-3-large", openai);
if (command === "compare" || options.includes("--openai")) {
  if (!options.includes("--allow-upload")) throw Error("OpenAI requires explicit --allow-upload");
  const env = join(root, ".env");
  if (existsSync(env)) process.loadEnvFile(env);
  if (!process.env.OPENAI_API_KEY) throw Error("Set OPENAI_API_KEY in .env");
}

if (command === "compare") {
  writeFileSync(join(here, "comparison.tsv"), await compare(source, sheet, local, remote));
} else {
  const result = await build(source, sheet, options.includes("--openai") ? remote : local);
  writeFileSync(review, result.review);
  for (const key of ["vocabulary", "passwords", "nearness"] as const) {
    writeFileSync(join(content, key + ".json"), JSON.stringify(result[key]) + "\n");
  }
}
