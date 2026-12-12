import { describe, expect, it } from "vitest";
import { raysOf } from "../../src/engine/lanterns/glow";
import { glowText, text } from "../../src/i18n";

describe("every glow carries 1 to 4 rays", () => {
  it("gives a dim Lantern 1 ray, a low one 2, a bright one 3 and the brightest 4", () => {
    expect(raysOf("dim")).toBe(1);
    expect(raysOf("low")).toBe(2);
    expect(raysOf("bright")).toBe(3);
    expect(raysOf("brightest")).toBe(4);
  });
});

describe("game text names a glow with its rays", () => {
  const plain = (s: string) => s.replace(/[\u2066-\u2069]/g, "");

  it("names each glow with its rays in English", () => {
    expect(glowText("en", "dim")).toBe("dim, 1-ray");
    expect(glowText("en", "low")).toBe("low, 2-ray");
    expect(glowText("en", "bright")).toBe("bright, 3-ray");
    expect(glowText("en", "brightest")).toBe("brightest, 4-ray");
  });

  it("names each glow with its rays in Arabic", () => {
    expect(plain(glowText("ar", "dim"))).toBe("خافت بشعاع واحد");
    expect(plain(glowText("ar", "low"))).toBe("هادئ بشعاعين");
    expect(plain(glowText("ar", "bright"))).toBe("ساطع بـ3 أشعة");
    expect(plain(glowText("ar", "brightest"))).toBe("الأسطع بـ4 أشعة");
  });

  it("tells the follower the rays of the Lantern they answer", () => {
    expect(text("en", "lanterns.answerGlow", { glow: glowText("en", "bright") })).toBe("A bright, 3-ray Lantern. Show one of yours.");
    expect(plain(text("ar", "lanterns.answerGlow", { glow: glowText("ar", "bright") }))).toBe("فانوس ساطع بـ3 أشعة. اعرض واحدًا من فوانيسك.");
  });
});
