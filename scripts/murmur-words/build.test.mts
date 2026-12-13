import { describe, expect, it } from "vitest";
import { build, compare } from "./build.mts";

const source = ["en\tar\tbans_en\tbans_ar\twordfreq", "sky\tسماء\tsky\tسماء\t5",
  "blue\tأزرق\t\t\t5", "air\tهواء\t\t\t5",
  ...Array.from({length:301}, (_, i) => `x${i}\ty${i}\t\t\t4`)].join("\n");
async function embed(prompts: string[]) {
  const vectors: Record<string, number[]> = {
    sky: [1,0], سماء: [1,0], blue: [1,0], أزرق: [-1,0], air: [3,4], هواء: [3,4],
  };
  return prompts.map(p => vectors[p.split("Represent the semantic concept: ")[1]!] ?? [-1,0]);
}

describe("manual word build", () => {
  it("ranks by mean bilingual cosine and follows the prototype curve", async () => {
    const {nearness} = await build(source, "", embed);
    const row = nearness.sky!;
    expect(row).toHaveLength(303);
    expect(row.slice(0,2)).toEqual([["air",99.9],["blue",98.6]]);
    expect([14,15,299,300].map(i => row[i]![1])).toEqual([95,94.8,40,38.9]);
  });

  it("replays review decisions before ranking and redirects merged bans", async () => {
    const marked = "password\tar\trank\tword\tmark\treason\tword_ar\nsky\tسماء\t1\tblue\tmerge=air\tduplicate\tأزرق\nsky\tسماء\t2\tx0\tdrop\tweak\ty0\nsky\tسماء\t3\tx1\tban\tform\ty1";
    const banned = source.replace("سماء\t5","سماء|أزرق\t5");
    const first = await build(banned, marked, embed);
    const next = await build(banned, first.review, embed);
    expect(next).toEqual(first);
    expect(next.passwords.sky).toEqual(["sky","air","x1"]);
    expect(next.nearness.sky).toHaveLength(301);
    expect(next.review.trim().split("\n")).toHaveLength(23);
  });

  it("shows the models side by side for the same Password", async () => {
    const sheet = await compare(source, "", async prompts => prompts.map(() => [1,0]), embed);
    expect(sheet.trim().split("\n")).toHaveLength(21);
    expect(sheet.split("\n")[1]).toBe("sky / سماء\t1\tblue / أزرق\tair / هواء");
  });

  it("rejects unresolved flags before producing final data", async () => {
    await expect(build(source, "password\tar\trank\tword\tmark\treason\tword_ar\nsky\tسماء\t1\tblue\tflag\tweak\tأزرق", embed)).rejects.toThrow(/flag/);
  });
});
