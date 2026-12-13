const TOP = 20;
type Embed = (prompts: string[]) => Promise<number[][]>;
type Word = { id: string; en: string; ar: string };

function rows(text: string) {
  return text.split(/\r?\n/).slice(1).filter(Boolean).map(line => line.split("\t"));
}

function read(source: string, review: string) {
  const words = new Map<string, Word>();
  const arabic = new Map<string, string>();
  const passwords: Record<string, string[]> = {};
  const entries = rows(source);
  for (const [en, ar] of entries) {
    if (!en || !ar || words.has(en) || arabic.has(ar)) throw Error("Missing or duplicate entry: " + en);
    words.set(en, { id: en, en, ar });
    arabic.set(ar, en);
  }
  for (const [id, , en, ar] of entries) {
    if (!en && !ar) continue;
    const bans = [id!, ...(en || "").split("|").filter(Boolean)];
    for (const name of (ar || "").split("|").filter(Boolean)) bans.push(arabic.get(name) ?? "");
    if (bans.some(key => !words.has(key))) throw Error("Unknown ban for " + id);
    passwords[id!] = bans;
  }

  const removed = new Map<string, string | null>();
  const marks = new Map<string, string[]>();
  for (const [key, , , word, mark = "", reason = ""] of rows(review)) {
    if (!mark && !reason) continue;
    if (!key || !word || !words.has(key) || !words.has(word)) throw Error("Stale review: " + key);
    marks.set(key + "\t" + word, [mark, reason]);
    if (mark === "drop" || mark.startsWith("merge=")) {
      // A retired Password can still document why another word was removed.
      const target = mark === "drop" ? null : mark.slice(6);
      if (passwords[word] || (target !== null && !words.has(target))) throw Error("Cannot " + mark + " " + word);
      if (removed.has(word) && removed.get(word) !== target) throw Error("Conflicting review: " + word);
      removed.set(word, target);
    } else if (mark === "ban") {
      if (passwords[key]) passwords[key].push(word);
    } else if (mark && mark !== "keep") {
      throw Error("Unresolved review mark " + mark + " for " + key + " / " + word);
    }
  }
  for (const target of removed.values()) {
    if (target && removed.has(target)) throw Error("Merge directly into a retained entry");
  }
  for (const [key, bans] of Object.entries(passwords)) {
    const redirected = bans.map(id => removed.has(id) ? removed.get(id) : id);
    passwords[key] = [...new Set(redirected.filter((id): id is string => !!id))];
  }
  const vocabulary = [...words.values()].filter(w => !removed.has(w.id));
  return { words, vocabulary, passwords, marks };
}

function percentage(rank: number, total: number) {
  if (rank <= 15) return 99.9 - Math.log(rank) / Math.log(15) * 4.9;
  if (rank <= 300) return 94.9 - (Math.log(rank / 15) / Math.log(20)) ** 1.6 * 54.9;
  return 38.9 - 33.9 * (rank - 301) / Math.max(1, total - 301);
}

function dot(a: Float64Array, b: Float64Array) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i]! * b[i]!;
  return sum;
}

async function rank(words: Word[], keys: string[], embed: Embed) {
  const prompts = words.flatMap(w => [w.en, w.ar]).map(w => "Represent the semantic concept: " + w);
  const vectors = await embed(prompts);
  if (vectors.length !== prompts.length) throw Error("Missing embeddings");
  const unit = vectors.map(v => {
    const norm = Math.hypot(...v);
    if (!Number.isFinite(norm) || !norm || v.length !== vectors[0]!.length) throw Error("Invalid embeddings");
    return Float64Array.from(v, x => x / norm);
  });
  const rankings: Record<string, string[]> = {};
  for (const key of keys) {
    const i = 2 * words.findIndex(w => w.id === key);
    const scores = words.map(({ id }, j) => ({
      id, score: (dot(unit[i]!, unit[2*j]!) + dot(unit[i+1]!, unit[2*j+1]!)) / 2,
    }));
    rankings[key] = scores.filter(w => w.id !== key).sort((a,b) => b.score - a.score).map(w => w.id);
  }
  return rankings;
}

export async function build(source: string, sheet: string, embed: Embed) {
  const { words, vocabulary, passwords, marks } = read(source, sheet);
  const rankings = await rank(vocabulary, Object.keys(passwords), embed);
  const nearness: Record<string, [string, number][]> = {};
  const review = ["password\tar\trank\tword\tmark\treason\tword_ar"];
  function record(key: string, word: string, position: number | string) {
    const pair = key + "\t" + word;
    const decision = marks.get(pair) ?? ["", ""];
    review.push([key, words.get(key)!.ar, position, word, ...decision, words.get(word)!.ar].join("\t"));
    marks.delete(pair);
  }
  for (const [key, order] of Object.entries(rankings)) {
    order.slice(0, TOP).forEach((id, i) => record(key, id, i+1));
    nearness[key] = order.map((id, i) => [id, Number(percentage(i+1, order.length).toFixed(1))]);
  }
  for (const pair of marks.keys()) {
    const [key, word] = pair.split("\t");
    record(key!, word!, "");
  }
  return { vocabulary, passwords, nearness, review: review.join("\n") + "\n" };
}

export async function compare(source: string, sheet: string, local: Embed, remote: Embed) {
  const { words, vocabulary, passwords } = read(source, sheet);
  const all = Object.keys(passwords).sort();
  const count = Math.min(30, all.length);
  const sample = Array.from({length: count}, (_, i) => all[Math.floor(i*(all.length-1)/Math.max(1,count-1))]!);
  const left = await rank(vocabulary, sample, local);
  const right = await rank(vocabulary, sample, remote);
  const label = (id: string) => id + " / " + words.get(id)!.ar;
  const lines = ["Password\trank\tBGE-M3\ttext-embedding-3-large"];
  for (const key of sample) {
    left[key]!.slice(0, TOP).forEach((id, i) => {
      lines.push([label(key), i+1, label(id), label(right[key]![i]!)].join("\t"));
    });
  }
  return lines.join("\n") + "\n";
}
