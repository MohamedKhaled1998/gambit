import type { ReactNode } from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CardRow, ChipBadge, DealTrack, PlayingCard, PotVessel, RaiseCapBar } from "./components/MaskedCards";
import { BeatFade, MaskMark, MasqueradeStage, TimerBadge } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

/** The Brim's deck: value and copies, 35 cards. */
const DECK: readonly [number, number][] = [[7, 1], [6, 2], [5, 3], [4, 4], [3, 5], [2, 6], [1, 7], [-1, 7]];

/** The felt: a portrait-free landscape oval with a gold rail, the table of the phone screen. */
function Felt({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        position: "relative",
        flex: 1,
        borderRadius: "50%",
        border: `6px solid ${PALETTE.leaf}`,
        boxShadow: "0 0 0 8px #3a2a14, inset 0 0 60px rgba(0,0,0,0.55)",
        background: "radial-gradient(ellipse at 50% 40%, #1f6b4c, #0f3c2a 70%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </div>
  );
}

/** The brim as a gold medallion that rises into place. */
function Medallion({ value, size = 96 }: { value: number | string; size?: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: `radial-gradient(circle at 35% 30%, #f3d36a, ${PALETTE.gold} 55%, #9a7414)`,
        border: `3px solid ${PALETTE.ink}`,
        boxShadow: "0 0 24px rgba(214,168,35,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONTS.serif,
        fontWeight: 700,
        fontSize: Math.round(size * 0.55),
        color: PALETTE.ink,
      }}
    >
      {value}
    </div>
  );
}

/** A goblet: cards in a row with a total beneath; the total turns red when it spills. */
function Goblet({ down = [], up = [], total, spilled = false, winner = false, flipFrom, frame = 0, width = 64 }: { down?: (number | null)[]; up?: number[]; total?: number | string; spilled?: boolean; winner?: boolean; flipFrom?: number; frame?: number; width?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <CardRow values={down} hidden={flipFrom === undefined} width={width} gap={6} flipStartFrame={flipFrom} frame={frame} />
        {up.length > 0 && <CardRow values={up} width={width} gap={6} highlights={winner ? new Set(up.map((_, i) => i)) : undefined} />}
      </div>
      {total !== undefined && (
        <div style={{ fontFamily: FONTS.serif, fontWeight: 700, fontSize: 34, color: spilled ? PALETTE.crimsonSoft : winner ? PALETTE.gold : PALETTE.paper, textDecoration: spilled ? "line-through" : "none" }}>
          {typeof total === "number" && total < 0 ? "\u2212" + -total : total}
        </div>
      )}
    </div>
  );
}

/** Beat 1 (0-8s): 35 cards, one 7 to seven 1s and seven -1s. */
function BeatDeck() {
  const frame = useCurrentFrame();
  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", gap: 22 }}>
        {DECK.map(([value, copies], i) => {
          const enter = interpolate(frame, [i * 14, i * 14 + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div key={value} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: enter, transform: `translateY(${(1 - enter) * 24}px)` }}>
              <PlayingCard value={value} width={104} highlight={value === -1 && frame > 150} />
              <div style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.leaf }}>×{copies}</div>
            </div>
          );
        })}
      </div>
    </BeatFade>
  );
}

/** Beat 2 (8-14s): the brim is drawn, 5 to 12, and a goblet fills toward it. */
function BeatBrim() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = spring({ frame: frame - 20, fps, config: { damping: 12, stiffness: 90 } });
  const shown = frame < 70 ? 5 + (Math.floor(frame / 4) % 8) : 9;
  return (
    <BeatFade durationInFrames={180}>
      <div style={{ display: "flex", height: "100%", alignItems: "stretch", padding: "10px 40px" }}>
        <Felt>
          <div style={{ transform: `translateY(${(1 - rise) * 60}px)`, opacity: Math.min(1, rise + 0.2), display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
            <Medallion value={shown} size={150} />
            <div style={{ display: "flex", gap: 12, opacity: interpolate(frame, [90, 120], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
              <PlayingCard value={4} width={78} />
              <PlayingCard value={3} width={78} />
              <PlayingCard value={2} width={78} dim />
            </div>
          </div>
        </Felt>
      </div>
    </BeatFade>
  );
}

/** Beat 3 (14-20s): the ante, three cards face down each, and the Pick turns one up. */
function BeatPick() {
  const frame = useCurrentFrame();
  const picked = frame > 90;
  const seat = (up: number | null, mask: "gold" | "plum") => (
    <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
      <MaskMark variant={mask} size={52} />
      <div style={{ display: "flex", gap: 8 }}>
        <PlayingCard hidden width={80} />
        {picked && up !== null ? <PlayingCard value={up} width={80} highlight /> : <PlayingCard hidden width={80} />}
        <PlayingCard hidden width={80} />
      </div>
    </div>
  );
  return (
    <BeatFade durationInFrames={180}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        {seat(3, "plum")}
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <ChipBadge amount={1} />
          <PotVessel amount={2} />
          <ChipBadge amount={1} tone="plum" />
        </div>
        {seat(4, "gold")}
      </div>
    </BeatFade>
  );
}

/** Beat 4 (20-26s): betting, no checking, four raises, a fold hands the pot over. */
function BeatBet() {
  const frame = useCurrentFrame();
  const raises = Math.min(4, Math.floor(frame / 30));
  const fold = frame > 130;
  return (
    <BeatFade durationInFrames={180}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, opacity: fold ? 0.3 : 1, transform: fold ? "translateY(-40px) rotate(-6deg)" : undefined }}>
          <MaskMark variant="plum" size={52} />
          <CardRow values={[null, 2]} hidden width={70} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <ChipBadge amount={3} label="3" />
          <PotVessel amount={fold ? 9 : 4 + raises * 2} highlight={fold} />
          <ChipBadge amount={5} label="5" tone="plum" />
        </div>
        <RaiseCapBar raisesLit={raises} />
      </div>
    </BeatFade>
  );
}

/** Beat 5 (26-34s): the Refill, pour or settle, shown together; settling is final. */
function BeatRefill() {
  const frame = useCurrentFrame();
  const shown = frame > 100;
  const btn = (label: string, on: boolean, tone: string) => (
    <div style={{ width: 200, height: 84, borderRadius: 18, border: `3px solid ${tone}`, background: on ? tone : "transparent", color: on ? PALETTE.ink : tone, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONTS.serif, fontSize: 52, fontWeight: 700 }}>{label}</div>
  );
  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 90, alignItems: "center" }}>
          <Goblet down={[null, null]} up={[4, ...(shown ? [2] : [])]} />
          <TimerBadge label="10" progress={shown ? 0.1 : 0.7} />
          <Goblet down={[null, null]} up={[3]} />
        </div>
        <div style={{ display: "flex", gap: 120 }}>
          {btn("+", shown, PALETTE.gold)}
          {btn("▮", shown, PALETTE.emerald)}
        </div>
        <div style={{ fontFamily: FONTS.serif, fontSize: 30, color: PALETTE.leaf, opacity: shown ? 1 : 0 }}>{"▮ = ✓ final"}</div>
      </div>
    </BeatFade>
  );
}

/** Beat 6 (34-38s): the second betting round, minimum 2. */
function BeatSecondBet() {
  return (
    <BeatFade durationInFrames={120}>
      <div style={{ display: "flex", height: "100%", justifyContent: "center", alignItems: "center", gap: 60 }}>
        <ChipBadge amount={2} label="≥ 1" />
        <PotVessel amount={12} />
        <ChipBadge amount={2} label="≥ 2" tone="emerald" />
      </div>
    </BeatFade>
  );
}

/** Beat 7 (38-46s): the showdown: a spilled goblet loses, the closest to the brim wins. */
function BeatShowdown() {
  const frame = useCurrentFrame();
  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Medallion value={9} size={78} />
          <div style={{ fontFamily: FONTS.serif, fontSize: 30, color: PALETTE.leaf }}>≤</div>
        </div>
        <div style={{ display: "flex", gap: 120, alignItems: "flex-start" }}>
          <Goblet down={[5, -1]} up={[7, 4]} total={frame > 100 ? 15 : undefined} spilled flipFrom={30} frame={frame} width={60} />
          <Goblet down={[2, 3]} up={[4]} total={frame > 100 ? 9 : undefined} winner flipFrom={30} frame={frame} width={60} />
          <Goblet down={[1, 1]} up={[6]} total={frame > 100 ? 8 : undefined} flipFrom={30} frame={frame} width={60} />
        </div>
        <div style={{ opacity: frame > 160 ? 1 : 0 }}>
          <PotVessel amount={14} highlight />
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 8 (46-52s): seven Deals, more Chips wins, level is replayed. */
function BeatWin() {
  const frame = useCurrentFrame();
  return (
    <BeatFade durationInFrames={180}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <DealTrack current={Math.min(7, 1 + Math.floor(frame / 12))} total={7} />
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          <MaskMark variant="gold" size={56} active />
          <ChipBadge amount={74} />
          <span style={{ fontFamily: FONTS.serif, fontSize: 36, color: PALETTE.leaf }}>{frame > 110 ? "=" : ">"}</span>
          <ChipBadge amount={frame > 110 ? 74 : 46} tone="plum" />
          <MaskMark variant="plum" size={56} />
        </div>
        <span style={{ fontSize: 52, color: PALETTE.paper, opacity: frame > 110 ? 1 : 0, transform: `rotate(${interpolate(frame, [110, 170], [0, -360], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}deg)` }}>↺</span>
      </div>
    </BeatFade>
  );
}

/** 52s (1560 frames @ 30fps) language-neutral explainer for The Brim: no worked example, only the felt, the goblets and the brim. */
export function BrimVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={240}><BeatDeck /></Sequence>
        <Sequence from={240} durationInFrames={180}><BeatBrim /></Sequence>
        <Sequence from={420} durationInFrames={180}><BeatPick /></Sequence>
        <Sequence from={600} durationInFrames={180}><BeatBet /></Sequence>
        <Sequence from={780} durationInFrames={240}><BeatRefill /></Sequence>
        <Sequence from={1020} durationInFrames={120}><BeatSecondBet /></Sequence>
        <Sequence from={1140} durationInFrames={240}><BeatShowdown /></Sequence>
        <Sequence from={1380} durationInFrames={180}><BeatWin /></Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}

/** Table beat 3 (14-22s): three to six guests each ante a chip and get three cards face down round the oval; the Picks turn one up each. */
function BeatTablePick() {
  const frame = useCurrentFrame();
  const picked = frame > 120;
  const masks = ["gold", "plum", "gold", "plum", "gold", "plum"] as const;
  const seat = (i: number, up: number) => (
    <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <MaskMark variant={masks[i]!} size={44} />
      <div style={{ display: "flex", gap: 5 }}>
        <PlayingCard hidden width={52} />
        {picked ? <PlayingCard value={up} width={52} highlight /> : <PlayingCard hidden width={52} />}
        <PlayingCard hidden width={52} />
      </div>
    </div>
  );
  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 56 }}>{[3, 1, 4].map((v, i) => seat(i, v))}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <ChipBadge amount={1} />
          <PotVessel amount={Math.min(6, 3 + Math.floor(frame / 30))} />
          <ChipBadge amount={1} tone="plum" />
        </div>
        <div style={{ display: "flex", gap: 56 }}>{[2, 6, 5].map((v, i) => seat(i + 3, v))}</div>
      </div>
    </BeatFade>
  );
}

/** Table beat 4 (22-30s): betting passes round the table in seat order, the cap is the smallest stack, and a fold-out leaves one guest the pot. */
function BeatTableBet() {
  const frame = useCurrentFrame();
  const turn = Math.min(4, Math.floor(frame / 40));
  const masks = ["gold", "plum", "gold", "plum", "gold"] as const;
  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 44, alignItems: "flex-end" }}>
          {masks.map((m, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, opacity: i === 3 && frame > 160 ? 0.3 : 1 }}>
              <MaskMark variant={m} size={52} active={i === turn} />
              <ChipBadge amount={[22, 9, 31, 14, 40][i]!} label={String([22, 9, 31, 14, 40][i])} tone={i % 2 ? "plum" : undefined} />
            </div>
          ))}
        </div>
        <RaiseCapBar raisesLit={Math.min(4, Math.floor(frame / 50))} />
        <PotVessel amount={5 + turn * 3} highlight={frame > 200} />
      </div>
    </BeatFade>
  );
}

/** Table beat 8 (50-58s): a guest with no chip for the ante goes out and dims; after eight Deals the chips rank the table. */
function BeatTableEnd() {
  const frame = useCurrentFrame();
  const out = frame > 60;
  const ranked = frame > 140;
  const rows: { mask: "gold" | "plum"; chips: number; out?: boolean }[] = [
    { mask: "gold", chips: 91 },
    { mask: "plum", chips: 62 },
    { mask: "gold", chips: 27 },
    { mask: "plum", chips: 0, out: true },
  ];
  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <DealTrack current={Math.min(8, 1 + Math.floor(frame / 14))} total={8} />
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {rows.map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 28, opacity: r.out && out ? 0.3 : 1, transform: ranked ? "none" : `translateX(${(i % 2 ? 1 : -1) * 30}px)`, transition: "none" }}>
              <span style={{ fontFamily: FONTS.serif, fontSize: 34, color: PALETTE.leaf, width: 30 }}>{ranked ? i + 1 : ""}</span>
              <MaskMark variant={r.mask} size={48} />
              <ChipBadge amount={r.chips} label={r.out && out ? "✕" : String(r.chips)} />
            </div>
          ))}
        </div>
      </div>
    </BeatFade>
  );
}

/** 58s (1740 frames @ 30fps) language-neutral explainer for The Brimming Table: no worked example, three to six goblets round the felt. */
export function BrimmingTableVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={240}><BeatDeck /></Sequence>
        <Sequence from={240} durationInFrames={180}><BeatBrim /></Sequence>
        <Sequence from={420} durationInFrames={240}><BeatTablePick /></Sequence>
        <Sequence from={660} durationInFrames={240}><BeatTableBet /></Sequence>
        <Sequence from={900} durationInFrames={240}><BeatRefill /></Sequence>
        <Sequence from={1140} durationInFrames={120}><BeatSecondBet /></Sequence>
        <Sequence from={1260} durationInFrames={240}><BeatShowdown /></Sequence>
        <Sequence from={1500} durationInFrames={240}><BeatTableEnd /></Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
