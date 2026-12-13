import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BeatFade, MaskMark, MasqueradeStage, TimerBadge } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

type BlockSpec = { kind: "c"; n: number } | { kind: "p" | "m" | "x"; n: number };

const JEWEL: Record<BlockSpec["kind"], { bg: string; fg: string; sign: string }> = {
  c: { bg: "#26306b", fg: "#f3d77e", sign: "" },
  p: { bg: "#138a8a", fg: "#ffffff", sign: "+" },
  m: { bg: "#b3303f", fg: "#ffffff", sign: "−" },
  x: { bg: "#d4901c", fg: "#ffffff", sign: "×" },
};

const cap = (n: number): BlockSpec => ({ kind: "c", n });
const brick = (kind: "p" | "m" | "x", n: number): BlockSpec => ({ kind, n });

const START_BOARD: BlockSpec[][] = [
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
  block: BlockSpec;
  width?: number;
  height?: number;
  highlight?: boolean;
  dim?: boolean;
  rotateX?: number;
}) {
  const style = JEWEL[block.kind];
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
      {style.sign}
      {block.n}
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
  blocks: BlockSpec[];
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
          borderTop: `3.5px solid ${PALETTE.leaf}`,
          textAlign: "center",
          fontFamily: FONTS.sans,
          fontWeight: 700,
          fontSize: 18,
          color: PALETTE.leaf,
          lineHeight: "24px",
        }}
      >
        =
      </div>
    </div>
  );
}

function CommissionTiles({ number, height }: { number: number; height: number }) {
  const tile = (top: string, value: number) => (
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
      {tile("=", number)}
      {tile("↕", height)}
    </div>
  );
}

/** Beat 1 (0–7s): 16 blocks on 4 Plinths — Capstones 2–7 and +, −, × Bricks. */
function BeatBoard() {
  const frame = useCurrentFrame();
  return (
    <BeatFade durationInFrames={210}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "center", alignItems: "center", gap: 38 }}>
        <div style={{ display: "flex", gap: 36, alignItems: "flex-end", height: 280 }}>
          {START_BOARD.map((stack, s) => {
            const enter = interpolate(frame, [s * 14, s * 14 + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <div key={s} style={{ opacity: enter, transform: `translateY(${(1 - enter) * 28}px)` }}>
                <PlinthStack blocks={stack} width={116} blockHeight={48} highlightTop={frame > 100 && stack[0]?.kind === "c" ? 1 : 0} />
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 22, opacity: interpolate(frame, [85, 115], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
          <JewelBlock block={cap(7)} width={84} height={42} highlight={frame > 105 && frame < 145} />
          <JewelBlock block={brick("p", 6)} width={84} height={42} highlight={frame >= 145 && frame < 170} />
          <JewelBlock block={brick("m", 5)} width={84} height={42} highlight={frame >= 170 && frame < 190} />
          <JewelBlock block={brick("x", 3)} width={84} height={42} highlight={frame >= 190} />
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 2 (7–14s): a valid tower has a Capstone on top, Bricks below, matching height and number. */
function BeatValidTower() {
  const frame = useCurrentFrame();
  const check = frame > 95;
  return (
    <BeatFade durationInFrames={210}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <CommissionTiles number={25} height={4} />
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

/** Beat 3 (14–22s): top-down × before + and −, then Lift and Flip moves. */
function BeatMoves() {
  const frame = useCurrentFrame();
  const liftT = interpolate(frame, [60, 115], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const flipAngle = interpolate(frame, [145, 200], [0, 180], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const flipped = frame > 172;
  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        {/* Left: Lift */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <div style={{ fontFamily: FONTS.serif, fontSize: 30, color: PALETTE.leaf }}>× → + / −</div>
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
        <CommissionTiles number={25} height={4} />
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
          <CommissionTiles number={25} height={4} />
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
        <Sequence from={0} durationInFrames={210}><BeatBoard /></Sequence>
        <Sequence from={210} durationInFrames={210}><BeatValidTower /></Sequence>
        <Sequence from={420} durationInFrames={240}><BeatMoves /></Sequence>
        <Sequence from={660} durationInFrames={210}><BeatPledge /></Sequence>
        <Sequence from={870} durationInFrames={300}><BeatWorkedSetup /></Sequence>
        <Sequence from={1170} durationInFrames={300}><BeatWorkedBuild /></Sequence>
        <Sequence from={1470} durationInFrames={270}><BeatWin /></Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
