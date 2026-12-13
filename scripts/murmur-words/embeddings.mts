import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import { InferenceSession, Tensor } from "onnxruntime-node";

export async function bge(folder: string, prompts: string[]) {
  const tokenizer = new Tokenizer(JSON.parse(readFileSync(join(folder, "tokenizer.json"), "utf8")), {});
  const model = await InferenceSession.create(join(folder, "model.onnx"), { intraOpNumThreads: 4 });
  const vectors: number[][] = [];
  try {
    for (let i = 0; i < prompts.length; i += 32) {
      const batch = prompts.slice(i, i + 32).map(p => tokenizer.encode(p).ids);
      const width = Math.max(16, ...batch.map(ids => ids.length));
      const ids = batch.flatMap(row => row.concat(Array(width - row.length).fill(1)));
      const tensor = (values: number[]) => new Tensor("int64", BigInt64Array.from(values, BigInt), [batch.length, width]);
      const outputs = await model.run({ input_ids: tensor(ids), attention_mask: tensor(ids.map(id => Number(id !== 1))) }, ["last_hidden_state"]);
      const hidden = outputs.last_hidden_state!;
      const size = hidden.dims[2]!;
      const data = hidden.data as Float32Array;
      for (let j = 0; j < batch.length; j++) {
        const start = j * width * size;
        vectors.push(Array.from(data.subarray(start, start + size)));
      }
    }
    return vectors;
  } finally {
    await model.release();
  }
}


export async function openai(prompts: string[]) {
  const vectors: number[][] = [];
  for (let i = 0; i < prompts.length; i += 128) {
    const input = prompts.slice(i, i + 128);
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: { Authorization: "Bearer " + process.env.OPENAI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "text-embedding-3-large", input }),
      signal: AbortSignal.timeout(120000),
    });
    if (!response.ok) throw Error("Embedding request failed: " + response.status);
    const { data } = await response.json() as { data: { index: number; embedding: number[] }[] };
    vectors.push(...data.sort((a,b) => a.index - b.index).map(row => row.embedding));
  }
  return vectors;
}
