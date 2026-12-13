import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FOLLY_PALETTE, follyBlockLabel, follyBlockRole } from "../../src/shared/folly-palette";
import type { FollyBlock } from "../../src/shared/types";
import { BeatFade, MaskMark, MasqueradeStage, TimerBadge } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

const cap = (n: number): FollyBlock => ({ id: `c${n}`, kind: "capstone", n });
const brick = (kind: "p" | "m" | "x", n: number): FollyBlock => ({
  id: `${kind}${n}`,
  kind: "brick",
  op: kind === "p" ? "+" : kind === "m" ? "−" : "×",
  n,
});

const START_BOARD: FollyBlock[][] = [
  [cap(4), brick("x", 3), brick("p", 6), brick("m", 2)],
  [brick("m", 5), cap(7), brick("x", 2), brick("p", 3)],
  [brick("p", 2), brick("x", 5), cap(2), brick("m", 4)],
  [brick("x", 4), brick("m", 3), brick("p", 5), cap(6)],
];

function JewelBlock({
  block,
  width = 96,
  height = 46,
  highlight = false,
  dim = false,
  rotateX = 0,
}: {
  block: FollyBlock;
  width?: number;
  height?: number;
  highlight?: boolean;
  dim?: boolean;
  rotateX?: number;
}) {
  const style = FOLLY_PALETTE[follyBlockRole(block)];
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 6,
        backgroundColor: style.bg,
        color: style.fg,
        border: highlight ? "2px solid #ffffff" : "1px solid rgba(0,0,0,0.45)",
        boxShadow: highlight
          ? "0 0 18px rgba(255,255,255,0.45), inset 0 -4px 0 rgba(0,0,0,0.3)"
          : "inset 0 -4px 0 rgba(0,0,0,0.3), inset 0 2px 0 rgba(255,255,255,0.25), 0 3px 6px rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONTS.sans,
        fontWeight: 800,
        fontSize: Math.round(height * 0.52),
        opacity: dim ? 0.35 : 1,
        transform: rotateX ? `perspective(400px) rotateX(${rotateX}deg)` : undefined,
        direction: "ltr",
      }}
    >
      {follyBlockLabel(block)}
    </div>
  );
}

function PlinthStack({
  blocks,
  width = 104,
  blockHeight = 46,
  highlightTop = 0,
  rotateTop = 0,
}: {
  blocks: FollyBlock[];
  width?: number;
  blockHeight?: number;
  highlightTop?: number;
  rotateTop?: number;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 4, width }}>
      {blocks.map((b, i) => (
        <JewelBlock
          key={i}
          block={b}
          width={width}
          height={blockHeight}
          highlight={i < highlightTop}
          rotateX={i < highlightTop ? rotateTop : 0}
        />
      ))}
      <div
        style={{
          width: width + 10,
          height: 26,
          marginTop: 2,
          borderTop: `3.5px solid ${FOLLY_PALETTE.floor.bg}`,
          textAlign: "center",
          fontFamily: FONTS.sans,
          fontWeight: 700,
          fontSize: 18,
          color: FOLLY_PALETTE.floor.fg,
          lineHeight: "24px",
        }}
      >
        =
      </div>
    </div>
  );
}

function CommissionPanels({ number, height }: { number: number; height: number }) {
  const panel = (top: string, value: number) => (
    <div
      style={{
        width: 118,
        padding: "10px 0 12px",
        borderRadius: 10,
        border: `2px solid ${PALETTE.leaf}`,
        backgroundColor: "rgba(201,162,74,0.1)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 4,
      }}
    >
      <span style={{ fontSize: 16, fontWeight: 700, color: PALETTE.leaf }}>{top}</span>
      <span style={{ fontSize: 42, fontWeight: 800, color: "#ffffff", lineHeight: 1 }}>{value}</span>
    </div>
  );
  return (
    <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
      {panel("=", number)}
      {panel("↕", height)}
    </div>
  );
}

/** Beat 1 (0–6s): 16 blocks on 4 Plinths — Capstones 2–7 and +, −, × Bricks. */
function BeatBoard() {
  const frame = useCurrentFrame();
  return (
    <BeatFade durationInFrames={180}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "center", alignItems: "center", gap: 38 }}>
        <div style={{ display: "flex", gap: 36, alignItems: "flex-end", height: 280 }}>
          {START_BOARD.map((stack, s) => {
            const enter = interpolate(frame, [s * 12, s * 12 + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <div key={s} style={{ opacity: enter, transform: `translateY(${(1 - enter) * 28}px)` }}>
                <PlinthStack blocks={stack} width={116} blockHeight={48} highlightTop={frame > 80 && stack[0]?.kind === "capstone" ? 1 : 0} />
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 22, opacity: interpolate(frame, [70, 95], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          <JewelBlock block={cap(7)} width={84} height={42} highlight={frame > 90 && frame < 115} />
          <JewelBlock block={brick("p", 6)} width={84} height={42} highlight={frame >= 115 && frame < 135} />
          <JewelBlock block={brick("m", 5)} width={84} height={42} highlight={frame >= 135 && frame < 155} />
          <JewelBlock block={brick("x", 3)} width={84} height={42} highlight={frame >= 155} />
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 2 (6–11s): reading a tower from the top down, × before + and −. */
function BeatReadTower() {
  const frame = useCurrentFrame();
  const mulStep = frame > 45;
  const fullStep = frame > 95;
  return (
    <BeatFade durationInFrames={150}>
      <div style={{ display: "flex", height: "100%", justifyContent: "center", alignItems: "center", gap: 90 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ fontFamily: FONTS.serif, fontSize: 44, fontWeight: 700, color: PALETTE.leaf }}>↓</div>
          <PlinthStack
            blocks={[cap(2), brick("p", 7), brick("x", 3), brick("p", 2)]}
            width={116}
            blockHeight={48}
            highlightTop={fullStep ? 4 : mulStep ? 3 : 1}
          />
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 20, minWidth: 320 }}>
          <div style={{ fontFamily: FONTS.serif, fontSize: 32, color: PALETTE.leaf }}>× → + / −</div>
          <div style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.gold, opacity: mulStep ? 1 : 0.25 }}>
            7 × 3 = 21
          </div>
          <div style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.emerald, opacity: fullStep ? 1 : 0 }}>
            2 + 21 + 2 = 25
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 3 (11–16s): a valid tower has a Capstone on top, Bricks below, matching height and number. */
function BeatValidTower() {
  const frame = useCurrentFrame();
  const check = frame > 65;
  return (
    <BeatFade durationInFrames={150}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <CommissionPanels number={25} height={4} />
        <div style={{ display: "flex", gap: 140, alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <PlinthStack blocks={[brick("x", 3), cap(2), brick("p", 7), brick("p", 2)]} width={112} blockHeight={44} />
            <div style={{ fontSize: 36, fontWeight: 800, color: PALETTE.crimsonSoft, opacity: check ? 1 : 0 }}>✕</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <PlinthStack blocks={[cap(2), brick("p", 7), brick("x", 3), brick("p", 2)]} width={112} blockHeight={44} highlightTop={check ? 4 : 0} />
            <div style={{ fontSize: 36, fontWeight: 800, color: PALETTE.emerald, opacity: check ? 1 : 0 }}>✓ 25</div>
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (16–22s): Lift and Flip, one move each. */
function BeatMoves() {
  const frame = useCurrentFrame();
  const liftT = interpolate(frame, [40, 85], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const flipAngle = interpolate(frame, [100, 145], [0, 180], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const flipped = frame > 122;
  return (
    <BeatFade durationInFrames={180}>
      <div style={{ display: "flex", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        {/* Left: Lift */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <div style={{ fontFamily: FONTS.serif, fontSize: 30, color: PALETTE.leaf }}>→</div>
          <div style={{ display: "flex", gap: 38, alignItems: "flex-end", height: 260, position: "relative" }}>
            <PlinthStack blocks={liftT > 0.5 ? [brick("m", 2)] : [cap(4), brick("x", 3), brick("m", 2)]} width={104} blockHeight={46} highlightTop={liftT < 0.5 ? 2 : 0} />
            <PlinthStack blocks={liftT > 0.5 ? [cap(4), brick("x", 3), brick("p", 6)] : [brick("p", 6)]} width={104} blockHeight={46} highlightTop={liftT > 0.5 ? 2 : 0} />
          </div>
        </div>
        {/* Right: Flip */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <div style={{ fontFamily: FONTS.serif, fontSize: 30, color: PALETTE.leaf }}>⟲</div>
          <div style={{ display: "flex", alignItems: "flex-end", height: 260 }}>
            <PlinthStack
              blocks={flipped ? [cap(7), brick("x", 2), brick("p", 3)] : [brick("x", 2), cap(7), brick("p", 3)]}
              width={104}
              blockHeight={46}
              highlightTop={2}
              rotateTop={flipAngle <= 90 ? flipAngle : 180 - flipAngle}
            />
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (22–29s): Pledging 1–9 and the 30 s Undercut. */
function BeatPledge() {
  const frame = useCurrentFrame();
  const firstPledge = frame > 45;
  const undercut = frame > 130;
  return (
    <BeatFade durationInFrames={210}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 80 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <MaskMark variant="gold" size={62} active={firstPledge && !undercut} />
            <div style={{ fontFamily: FONTS.serif, fontSize: 32, fontWeight: 700, color: firstPledge ? PALETTE.gold : "transparent" }}>5</div>
          </div>
          <TimerBadge label={undercut ? "0:24" : firstPledge ? "0:30" : "1:30"} progress={firstPledge ? 0.2 : 0.7} urgent={firstPledge} />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <MaskMark variant="plum" size={62} active={undercut} />
            <div style={{ fontFamily: FONTS.serif, fontSize: 32, fontWeight: 700, color: undercut ? PALETTE.gold : "transparent" }}>3</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 14 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
            const disabled = firstPledge && n >= 5;
            const chosen = (undercut && n === 3) || (!undercut && firstPledge && n === 5);
            return (
              <div
                key={n}
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: 10,
                  border: `2px solid ${chosen ? PALETTE.gold : "rgba(201,162,74,0.45)"}`,
                  backgroundColor: chosen ? PALETTE.leaf : "rgba(255,255,255,0.04)",
                  color: chosen ? PALETTE.ink : PALETTE.paper,
                  opacity: disabled ? 0.25 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: FONTS.serif,
                  fontSize: 32,
                  fontWeight: 700,
                }}
              >
                {n}
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 5 (29–39s): Worked example setup: 25, 4 high; ×3 +7 and 2 +2; 3 vs Undercut 2. */
function BeatWorkedSetup() {
  const frame = useCurrentFrame();
  const p1 = frame > 130;
  const p2 = frame > 210;
  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <CommissionPanels number={25} height={4} />
        <div style={{ display: "flex", gap: 70, alignItems: "flex-end", height: 220 }}>
          <PlinthStack blocks={[brick("x", 3), brick("p", 7), brick("m", 4)]} width={104} blockHeight={44} highlightTop={2} />
          <PlinthStack blocks={[cap(2), brick("p", 2)]} width={104} blockHeight={44} highlightTop={2} />
          <PlinthStack blocks={[cap(5), brick("m", 3), brick("p", 6)]} width={104} blockHeight={44} />
          <PlinthStack blocks={[brick("x", 4), cap(6)]} width={104} blockHeight={44} />
        </div>
        <div style={{ display: "flex", gap: 110, alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: p1 ? 1 : 0.35 }}>
            <MaskMark variant="gold" size={48} />
            <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: p1 ? PALETTE.paper : "transparent" }}>3</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, opacity: p2 ? 1 : 0.35 }}>
            <MaskMark variant="plum" size={48} active={p2} />
            <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: p2 ? PALETTE.gold : "transparent" }}>{p2 ? "2 U" : ""}</span>
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 6 (39–49s): The Mason lifts ×3 +7 onto 2 +2, then flips the top three -> 2 +7 ×3 +2 = 25. */
function BeatWorkedBuild() {
  const frame = useCurrentFrame();
  const moved = frame > 75;
  const flipped = frame > 175;
  const flipAngle = interpolate(frame, [155, 195], [0, 180], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const done = frame > 235;
  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <MaskMark variant="plum" size={50} active />
          <CommissionPanels number={25} height={4} />
          <div style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.gold }}>
            {flipped ? "2 / 2" : moved ? "1 / 2" : "0 / 2"}
          </div>
        </div>
        <div style={{ display: "flex", gap: 60, alignItems: "flex-end", height: 250 }}>
          <PlinthStack
            blocks={moved ? [brick("m", 4)] : [brick("x", 3), brick("p", 7), brick("m", 4)]}
            width={112}
            blockHeight={46}
            highlightTop={!moved ? 2 : 0}
          />
          <PlinthStack
            blocks={
              flipped
                ? [cap(2), brick("p", 7), brick("x", 3), brick("p", 2)]
                : moved
                  ? [brick("x", 3), brick("p", 7), cap(2), brick("p", 2)]
                  : [cap(2), brick("p", 2)]
            }
            width={112}
            blockHeight={46}
            highlightTop={flipped ? 4 : moved ? 3 : 0}
            rotateTop={moved && !done ? (flipAngle <= 90 ? flipAngle : 180 - flipAngle) : 0}
          />
        </div>
        <div style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.emerald, opacity: done ? 1 : 0 }}>
          2 + 7 × 3 + 2 = 25 ✓
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 7 (49–58s): Laurels (±1, ±2 Undercut), first to 3 Laurels or most after 8 builds, ties replay. */
function BeatWin() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - 30, fps, config: { damping: 12, stiffness: 100 } });
  const tie = frame > 175;
  return (
    <BeatFade durationInFrames={270}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 70, alignItems: "center", transform: `scale(${0.85 + 0.15 * pop})` }}>
          <div style={{ padding: "10px 24px", borderRadius: 999, border: `2px solid ${PALETTE.leaf}`, fontFamily: FONTS.serif, fontSize: 32, color: PALETTE.paper }}>±1</div>
          <div style={{ padding: "10px 24px", borderRadius: 999, border: `2px solid ${PALETTE.gold}`, backgroundColor: "rgba(214,168,35,0.18)", fontFamily: FONTS.serif, fontSize: 32, color: PALETTE.gold }}>±2 U</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 50 }}>
          <MaskMark variant="plum" size={64} pips={tie ? 2 : 3} totalPips={3} winner={!tie} />
          <span style={{ fontFamily: FONTS.serif, fontSize: 40, color: PALETTE.leaf }}>{tie ? "=" : ">"}</span>
          <MaskMark variant="gold" size={64} pips={tie ? 2 : 1} totalPips={3} />
        </div>
        <div style={{ fontSize: 48, color: PALETTE.paper, opacity: tie ? 1 : 0 }}>↺</div>
      </div>
    </BeatFade>
  );
}

/** 58s (1740 frames @ 30fps) language-neutral explainer for The Folly in the match's Jewel block look. */
export function FollyVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={180}><BeatBoard /></Sequence>
        <Sequence from={180} durationInFrames={150}><BeatReadTower /></Sequence>
        <Sequence from={330} durationInFrames={150}><BeatValidTower /></Sequence>
        <Sequence from={480} durationInFrames={180}><BeatMoves /></Sequence>
        <Sequence from={660} durationInFrames={210}><BeatPledge /></Sequence>
        <Sequence from={870} durationInFrames={300}><BeatWorkedSetup /></Sequence>
        <Sequence from={1170} durationInFrames={300}><BeatWorkedBuild /></Sequence>
        <Sequence from={1470} durationInFrames={270}><BeatWin /></Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}

const TABLE_MASKS = ["gold", "plum", "emerald", "sapphire"] as const;

/** Beat 4 for The Follies (22–30s): 3–6 guests pledge 1–9 round one table; Undercut closes early when everyone here pledges or lowest is 1. */
function BeatTablePledge() {
  const frame = useCurrentFrame();
  const p1 = frame > 45;
  const p2 = frame > 110;
  const p3 = frame > 165;
  const values = [p1 ? "6" : "·", p2 ? "4 U" : "·", p3 ? "1 U" : "·", "·"];
  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <TimerBadge label={p3 ? "0:00" : p1 ? "0:30" : "1:30"} progress={p3 ? 1 : p1 ? 0.25 : 0.7} urgent={p1} />
        <div style={{ display: "flex", gap: 48, alignItems: "center" }}>
          {TABLE_MASKS.map((variant, i) => {
            const active = (i === 0 && p1 && !p2) || (i === 1 && p2 && !p3) || (i === 2 && p3);
            return (
              <div key={variant} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                <MaskMark variant={variant} size={56} active={active} />
                <div style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: active ? PALETTE.gold : PALETTE.paper }}>{values[i]}</div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
            const disabled = (p2 && n >= 4) || (p1 && n >= 6);
            const chosen = (p3 && n === 1) || (!p3 && p2 && n === 4) || (!p2 && p1 && n === 6);
            return (
              <div
                key={n}
                style={{
                  width: 62,
                  height: 62,
                  borderRadius: 10,
                  border: `2px solid ${chosen ? PALETTE.gold : "rgba(201,162,74,0.45)"}`,
                  backgroundColor: chosen ? PALETTE.leaf : "rgba(255,255,255,0.04)",
                  color: chosen ? PALETTE.ink : PALETTE.paper,
                  opacity: disabled ? 0.25 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: FONTS.serif,
                  fontSize: 30,
                  fontWeight: 700,
                }}
              >
                {n}
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 5 for The Follies (30–40s): 4 guests round the table — 4, then 3 U, then 2 U, fourth lets it stand. */
function BeatTableWorkedSetup() {
  const frame = useCurrentFrame();
  const p1 = frame > 75;
  const p2 = frame > 140;
  const p3 = frame > 205;
  const chips = [p1 ? "4" : "·", p2 ? "3 U" : "·", p3 ? "2 U" : "·", "·"];
  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <CommissionPanels number={25} height={4} />
        <div style={{ display: "flex", gap: 70, alignItems: "flex-end", height: 210 }}>
          <PlinthStack blocks={[brick("x", 3), brick("p", 7), brick("m", 4)]} width={100} blockHeight={42} highlightTop={2} />
          <PlinthStack blocks={[cap(2), brick("p", 2)]} width={100} blockHeight={42} highlightTop={2} />
          <PlinthStack blocks={[cap(5), brick("m", 3), brick("p", 6)]} width={100} blockHeight={42} />
          <PlinthStack blocks={[brick("x", 4), cap(6)]} width={100} blockHeight={42} />
        </div>
        <div style={{ display: "flex", gap: 58, alignItems: "center" }}>
          {TABLE_MASKS.map((variant, i) => {
            const shown = (i === 0 && p1) || (i === 1 && p2) || (i === 2 && p3);
            const lowest = i === 2 && p3;
            return (
              <div key={variant} style={{ display: "flex", alignItems: "center", gap: 12, opacity: shown ? 1 : 0.4 }}>
                <MaskMark variant={variant} size={44} active={lowest} />
                <span style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: lowest ? PALETTE.gold : PALETTE.paper }}>{chips[i]}</span>
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 6 for The Follies (40–50s): Mason builds 2 + 7 × 3 + 2 = 25, plus 5 s Grace indicator for an absent Mason. */
function BeatTableWorkedBuild() {
  const frame = useCurrentFrame();
  const moved = frame > 60;
  const flipped = frame > 135;
  const flipAngle = interpolate(frame, [115, 155], [0, 180], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const done = frame > 175;
  const grace = frame > 210;
  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <MaskMark variant="emerald" size={50} active />
          <CommissionPanels number={25} height={4} />
          <div style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.gold }}>
            {flipped ? "2 / 2" : moved ? "1 / 2" : "0 / 2"}
          </div>
          <div style={{ opacity: grace ? 1 : 0 }}>
            <TimerBadge label="0:05" progress={0.15} urgent />
          </div>
        </div>
        <div style={{ display: "flex", gap: 60, alignItems: "flex-end", height: 240 }}>
          <PlinthStack
            blocks={moved ? [brick("m", 4)] : [brick("x", 3), brick("p", 7), brick("m", 4)]}
            width={110}
            blockHeight={44}
            highlightTop={!moved ? 2 : 0}
          />
          <PlinthStack
            blocks={
              flipped
                ? [cap(2), brick("p", 7), brick("x", 3), brick("p", 2)]
                : moved
                  ? [brick("x", 3), brick("p", 7), cap(2), brick("p", 2)]
                  : [cap(2), brick("p", 2)]
            }
            width={110}
            blockHeight={44}
            highlightTop={flipped ? 4 : moved ? 3 : 0}
            rotateTop={moved && !done ? (flipAngle <= 90 ? flipAngle : 180 - flipAngle) : 0}
          />
        </div>
        <div style={{ fontFamily: FONTS.serif, fontSize: 32, fontWeight: 700, color: PALETTE.emerald, opacity: done ? 1 : 0 }}>
          2 + 7 × 3 + 2 = 25 ✓
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 7 for The Follies (50–60s): ±1 / ±2 U Laurels, 5 Laurels or 10 builds, Ranking by Laurels then towers stood. */
function BeatTableWin() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - 25, fps, config: { damping: 12, stiffness: 100 } });
  const ranked = [
    { variant: "emerald" as const, laurels: 5, stood: 3 },
    { variant: "plum" as const, laurels: 3, stood: 2 },
    { variant: "gold" as const, laurels: 3, stood: 1 },
    { variant: "sapphire" as const, laurels: 1, stood: 1 },
  ];
  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 50, alignItems: "center", transform: `scale(${0.85 + 0.15 * pop})` }}>
          <div style={{ padding: "8px 22px", borderRadius: 999, border: `2px solid ${PALETTE.leaf}`, fontFamily: FONTS.serif, fontSize: 30, color: PALETTE.paper }}>±1</div>
          <div style={{ padding: "8px 22px", borderRadius: 999, border: `2px solid ${PALETTE.gold}`, backgroundColor: "rgba(214,168,35,0.18)", fontFamily: FONTS.serif, fontSize: 30, color: PALETTE.gold }}>±2 U</div>
          <div style={{ padding: "8px 22px", borderRadius: 999, border: `2px solid ${PALETTE.leaf}`, fontFamily: FONTS.serif, fontSize: 28, color: PALETTE.paper }}>5 / 10</div>
        </div>
        <div style={{ display: "flex", gap: 48, alignItems: "flex-end" }}>
          {ranked.map((entry, i) => (
            <div key={entry.variant} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              <span style={{ fontFamily: FONTS.serif, fontSize: 28, color: PALETTE.leaf }}>{i + 1}</span>
              <MaskMark variant={entry.variant} size={60} winner={i === 0} />
              <span style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: PALETTE.paper }}>{entry.laurels}</span>
              <span style={{ fontFamily: FONTS.sans, fontSize: 20, color: PALETTE.leaf }}>{entry.stood} ✓</span>
            </div>
          ))}
        </div>
      </div>
    </BeatFade>
  );
}

/** 60s (1800 frames @ 30fps) language-neutral explainer for The Follies in the match's Jewel block look. */
export function FolliesVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={180}><BeatBoard /></Sequence>
        <Sequence from={180} durationInFrames={150}><BeatReadTower /></Sequence>
        <Sequence from={330} durationInFrames={150}><BeatValidTower /></Sequence>
        <Sequence from={480} durationInFrames={180}><BeatMoves /></Sequence>
        <Sequence from={660} durationInFrames={240}><BeatTablePledge /></Sequence>
        <Sequence from={900} durationInFrames={300}><BeatTableWorkedSetup /></Sequence>
        <Sequence from={1200} durationInFrames={300}><BeatTableWorkedBuild /></Sequence>
        <Sequence from={1500} durationInFrames={300}><BeatTableWin /></Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
