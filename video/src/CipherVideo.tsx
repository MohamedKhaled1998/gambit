import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BeatFade, LockGlyph, MaskMark, MasqueradeStage, TimerBadge } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

type ClueKind = "green" | "yellow" | "red";

const CLUE_STYLE: Record<ClueKind, { bg: string; fg: string; mark: string }> = {
  green: { bg: PALETTE.emerald, fg: "#ffffff", mark: "✓" },
  yellow: { bg: PALETTE.gold, fg: PALETTE.ink, mark: "↔" },
  red: { bg: PALETTE.red, fg: "#ffffff", mark: "✕" },
};

const SECRET_A = ["1", "2", "+", "3", "×", "4", "=", "2", "4"];
const SECRET_B = ["2", "^", "3", "+", "1", "0", "=", "1", "8"];

const GUESS_A = ["3", "×", "2", "+", "1", "8", "=", "2", "4"];
const CLUES_A: ClueKind[] = ["yellow", "red", "yellow", "green", "green", "yellow", "green", "red", "red"];

const GUESS_B = ["1", "4", "+", "2", "×", "5", "=", "2", "4"];
const CLUES_B: ClueKind[] = ["green", "yellow", "green", "yellow", "green", "red", "green", "green", "green"];

const WIN_CLUES: ClueKind[] = Array(9).fill("green");

function CipherTile({
  value,
  clue,
  hidden = false,
  highlight = false,
  error = false,
  size = 52,
  flipProgress = 1,
}: {
  value?: string;
  clue?: ClueKind;
  hidden?: boolean;
  highlight?: boolean;
  error?: boolean;
  size?: number;
  flipProgress?: number;
}) {
  const revealed = flipProgress >= 0.5;
  const scaleY = Math.abs(Math.cos(Math.min(1, Math.max(0, flipProgress)) * Math.PI));
  const bg = hidden
    ? PALETTE.hiddenTile
    : error
      ? PALETTE.red
      : clue && revealed
        ? CLUE_STYLE[clue].bg
        : value
          ? PALETTE.paper
          : "rgba(255,255,255,0.06)";
  const fg = error
    ? "#ffffff"
    : clue && revealed
      ? CLUE_STYLE[clue].fg
      : PALETTE.ink;

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: 4,
        backgroundColor: bg,
        color: fg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONTS.serif,
        fontWeight: 700,
        fontSize: Math.round(size * 0.54),
        transform: flipProgress < 1 ? `scaleY(${Math.max(0.08, scaleY)})` : undefined,
        boxShadow: highlight
          ? `inset 0 0 0 2.5px ${PALETTE.leaf}, 0 0 12px rgba(201,162,74,0.6)`
          : hidden
            ? "inset 0 0 0 1.5px rgba(201,162,74,0.42)"
            : value
              ? "inset 0 -3px 0 rgba(0,0,0,0.22)"
              : "inset 0 0 0 1.5px rgba(201,162,74,0.3)",
      }}
    >
      {hidden ? (
        <LockGlyph size={Math.round(size * 0.44)} color="rgba(201,162,74,0.65)" />
      ) : (
        <span>{value ?? ""}</span>
      )}
      {!hidden && clue && revealed && (
        <span
          style={{
            position: "absolute",
            top: 2,
            right: 4,
            fontFamily: FONTS.sans,
            fontSize: Math.round(size * 0.25),
            fontWeight: 700,
            lineHeight: 1,
          }}
        >
          {CLUE_STYLE[clue].mark}
        </span>
      )}
    </div>
  );
}

function TileRow({
  tiles,
  clues,
  hidden = false,
  size = 52,
  gap = 6,
  flipStartFrame,
  frame = 0,
  errorIndices,
}: {
  tiles: readonly (string | null)[];
  clues?: readonly ClueKind[];
  hidden?: boolean;
  size?: number;
  gap?: number;
  flipStartFrame?: number;
  frame?: number;
  errorIndices?: ReadonlySet<number>;
}) {
  return (
    <div style={{ display: "flex", gap }}>
      {tiles.map((t, i) => {
        const flip =
          flipStartFrame !== undefined
            ? interpolate(frame, [flipStartFrame + i * 5, flipStartFrame + i * 5 + 14], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 1;
        return (
          <CipherTile
            key={i}
            value={t ?? undefined}
            clue={clues?.[i]}
            hidden={hidden}
            error={errorIndices?.has(i)}
            size={size}
            flipProgress={flip}
          />
        );
      })}
    </div>
  );
}

/** Beat 1 (0-10s): Building 9-tile hidden Secrets */
function BeatBuildSecret() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const leftCount = Math.min(9, Math.floor(interpolate(frame, [20, 165], [0, 9.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const rightCount = Math.min(9, Math.floor(interpolate(frame, [32, 175], [0, 9.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const sealed = frame >= 205;
  const lockScale = sealed ? spring({ frame: frame - 205, fps, config: { damping: 12, stiffness: 180 } }) : 0;

  const leftTiles = SECRET_A.map((t, i) => (i < leftCount ? t : null));
  const rightTiles = SECRET_B.map((t, i) => (i < rightCount ? t : null));
  const activeKey = leftCount < 9 ? SECRET_A[leftCount] : null;
  const keys = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "−", "×", "÷", "^", "="];

  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", paddingInline: 28 }}>
          <MaskMark variant="gold" size={68} active />
          <TimerBadge label="5:00" progress={frame / 300} />
          <MaskMark variant="plum" size={68} active />
        </div>

        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", gap: 32 }}>
          {[
            { tiles: leftTiles, side: "left" },
            { tiles: rightTiles, side: "right" },
          ].map(({ tiles, side }) => (
            <div
              key={side}
              style={{
                flex: 1,
                padding: "24px 20px",
                borderRadius: 10,
                border: `1.5px solid ${sealed ? PALETTE.leaf : "rgba(201,162,74,0.35)"}`,
                backgroundColor: "rgba(255,255,255,0.03)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 18,
              }}
            >
              <TileRow tiles={tiles} hidden={sealed} size={52} gap={5} />
              <div style={{ height: 34, display: "flex", alignItems: "center", gap: 10 }}>
                {sealed ? (
                  <div
                    style={{
                      transform: `scale(${lockScale})`,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "6px 14px",
                      borderRadius: 999,
                      backgroundColor: "rgba(29,154,107,0.18)",
                      border: `1.5px solid ${PALETTE.emerald}`,
                    }}
                  >
                    <LockGlyph size={20} color={PALETTE.leaf} />
                    <span style={{ color: PALETTE.emerald, fontWeight: 700, fontSize: 20 }}>✓</span>
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 6, opacity: 0.55 }}>
                    {Array.from({ length: 9 }, (_, i) => (
                      <div key={i} style={{ width: 6, height: 6, borderRadius: "50%", backgroundColor: tiles[i] ? PALETTE.leaf : "rgba(255,255,255,0.2)" }} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Tile keyboard */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(8, 56px)",
            gap: 8,
            padding: "14px 20px",
            borderRadius: 10,
            border: "1px solid rgba(201,162,74,0.35)",
            backgroundColor: "rgba(18,18,26,0.9)",
          }}
        >
          {keys.map((k) => {
            const pressed = !sealed && activeKey === k;
            return (
              <div
                key={k}
                style={{
                  height: 46,
                  borderRadius: 4,
                  border: `1px solid ${pressed ? PALETTE.leaf : "rgba(201,162,74,0.45)"}`,
                  backgroundColor: pressed ? "rgba(201,162,74,0.28)" : "rgba(255,255,255,0.04)",
                  color: PALETTE.paper,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: FONTS.serif,
                  fontWeight: 700,
                  fontSize: 24,
                  transform: pressed ? "scale(1.08)" : undefined,
                }}
              >
                {k}
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 2 (10-22s): Validity checks & Precedence cascade */
function BeatValidityAndPrecedence() {
  const frame = useCurrentFrame();

  const checks: Array<{ tiles: string[]; mark: "✓" | "✕"; err?: Set<number>; delay: number }> = [
    { tiles: ["1", "0", "+", "3", "^", "2", "=", "1", "9"], mark: "✓", delay: 0 },
    { tiles: ["0", "5", "+", "1", "+", "0", "=", "0", "6"], mark: "✕", err: new Set([0, 7]), delay: 48 },
    { tiles: ["+", "1", "+", "×", "2", "1", "=", "2", "2"], mark: "✕", err: new Set([0, 2, 3]), delay: 96 },
    { tiles: ["8", "÷", "3", "+", "0", "^", "0", "=", "4"], mark: "✕", err: new Set([1, 4, 5, 6]), delay: 144 },
  ];

  const precStage = frame < 200 ? 0 : frame < 255 ? 1 : frame < 310 ? 2 : 3;

  return (
    <BeatFade durationInFrames={360}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center", paddingBlock: 10 }}>
        {/* Validity check rows */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            padding: "22px 28px",
            borderRadius: 12,
            border: "1.5px solid rgba(201,162,74,0.4)",
            backgroundColor: "rgba(255,255,255,0.03)",
          }}
        >
          {checks.map((c, idx) => {
            const opacity = interpolate(frame, [c.delay, c.delay + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const ok = c.mark === "✓";
            return (
              <div key={idx} style={{ display: "flex", alignItems: "center", gap: 22, opacity }}>
                <TileRow tiles={c.tiles} size={46} gap={6} errorIndices={c.err} />
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    backgroundColor: ok ? PALETTE.emerald : PALETTE.red,
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 24,
                    fontWeight: 800,
                    boxShadow: ok ? "0 0 14px rgba(29,154,107,0.5)" : "0 0 14px rgba(200,53,44,0.45)",
                  }}
                >
                  {c.mark}
                </div>
              </div>
            );
          })}
        </div>

        {/* Precedence cascade: ^ (RTL) -> × ÷ -> + − */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 28,
            padding: "20px 34px",
            borderRadius: 12,
            border: "1.5px solid rgba(201,162,74,0.45)",
            backgroundColor: "rgba(35,30,44,0.85)",
          }}
        >
          {[
            { step: 1, ops: ["^"], rtl: true },
            { step: 2, ops: ["×", "÷"], rtl: false },
            { step: 3, ops: ["+", "−"], rtl: false },
          ].map((grp, i) => {
            const lit = precStage === grp.step;
            return (
              <div key={grp.step} style={{ display: "flex", alignItems: "center", gap: 20 }}>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 8,
                    padding: "12px 22px",
                    borderRadius: 10,
                    border: `2px solid ${lit ? PALETTE.leaf : "rgba(201,162,74,0.28)"}`,
                    backgroundColor: lit ? "rgba(201,162,74,0.18)" : "rgba(255,255,255,0.02)",
                    boxShadow: lit ? "0 0 22px rgba(201,162,74,0.38)" : "none",
                    transform: lit ? "scale(1.06)" : undefined,
                  }}
                >
                  <div style={{ fontSize: 16, fontWeight: 700, color: PALETTE.leaf, opacity: 0.9 }}>
                    {grp.step} {grp.rtl ? "←" : ""}
                  </div>
                  <div style={{ display: "flex", gap: 10 }}>
                    {grp.ops.map((op) => (
                      <CipherTile key={op} value={op} size={50} highlight={lit} />
                    ))}
                  </div>
                </div>
                {i < 2 && <span style={{ fontSize: 28, color: PALETTE.leaf, opacity: 0.7 }}>→</span>}
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 3 (22-34s): Simultaneous Turn, Hidden Guess, Joint Flip Reveal */
function BeatSimultaneousTurn() {
  const frame = useCurrentFrame();

  const leftEntered = Math.min(9, Math.floor(interpolate(frame, [15, 85], [0, 9.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const rightEntered = Math.min(9, Math.floor(interpolate(frame, [20, 115], [0, 9.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })));
  const submittedCount = (leftEntered === 9 ? 1 : 0) + (rightEntered === 9 ? 1 : 0);
  const hiddenPhase = frame < 155;
  const flipStart = 165;

  return (
    <BeatFade durationInFrames={360}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", paddingInline: 24 }}>
          <MaskMark variant="gold" size={68} active={leftEntered < 9} />
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <TimerBadge label="5:00" progress={frame / 360} />
            <div
              style={{
                padding: "8px 18px",
                borderRadius: 999,
                border: `1.5px solid ${submittedCount === 2 ? PALETTE.emerald : PALETTE.leaf}`,
                backgroundColor: submittedCount === 2 ? "rgba(29,154,107,0.18)" : "rgba(201,162,74,0.12)",
                color: submittedCount === 2 ? PALETTE.emerald : PALETTE.leaf,
                fontFamily: FONTS.serif,
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              {submittedCount} / 2
            </div>
          </div>
          <MaskMark variant="plum" size={68} active={rightEntered < 9} />
        </div>

        <div style={{ display: "flex", width: "100%", gap: 36, alignItems: "center", marginBottom: 42 }}>
          {[
            { guess: GUESS_A, clues: CLUES_A, entered: leftEntered, variant: "gold" as const },
            { guess: GUESS_B, clues: CLUES_B, entered: rightEntered, variant: "plum" as const },
          ].map((col, idx) => (
            <div
              key={idx}
              style={{
                flex: 1,
                padding: "26px 20px",
                borderRadius: 12,
                border: "1.5px solid rgba(201,162,74,0.4)",
                backgroundColor: "rgba(255,255,255,0.03)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 20,
              }}
            >
              {/* Rival's sealed Secret */}
              <TileRow tiles={Array(9).fill(null)} hidden size={50} gap={5} />
              <div style={{ width: "100%", height: 1.5, backgroundColor: "rgba(201,162,74,0.35)" }} />

              {/* Guess row: fills hidden tiles first, then flips open together */}
              {hiddenPhase ? (
                <div style={{ display: "flex", gap: 5 }}>
                  {col.guess.map((t, i) => (
                    <CipherTile key={i} value={i < col.entered ? t : undefined} hidden={i < col.entered} size={50} />
                  ))}
                </div>
              ) : (
                <TileRow tiles={col.guess} clues={col.clues} size={50} gap={5} flipStartFrame={flipStart} frame={frame} />
              )}

              {/* Ready indicator */}
              <div
                style={{
                  height: 30,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  opacity: col.entered === 9 ? 1 : 0.35,
                }}
              >
                <span style={{ color: col.entered === 9 ? PALETTE.emerald : PALETTE.leaf, fontWeight: 700, fontSize: 22 }}>
                  {col.entered === 9 ? "✓" : "…"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (34-42s): Clue Legend + Repeated Tile Rule */
function BeatClueLegend() {
  const frame = useCurrentFrame();

  const items: Array<{ clue: ClueKind; tile: string; glyph: string; delay: number }> = [
    { clue: "green", tile: "1", glyph: "✓", delay: 0 },
    { clue: "yellow", tile: "3", glyph: "↔", delay: 45 },
    { clue: "red", tile: "5", glyph: "✕", delay: 90 },
  ];

  const dupOpacity = interpolate(frame, [130, 155], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <BeatFade durationInFrames={240}>
      <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "space-between", gap: 40 }}>
        {/* Left: 3 large Clue illustrations */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 22 }}>
          {items.map((item) => {
            const op = interpolate(frame, [item.delay, item.delay + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const st = CLUE_STYLE[item.clue];
            return (
              <div
                key={item.clue}
                style={{
                  opacity: op,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "18px 28px",
                  borderRadius: 12,
                  border: `1.5px solid ${st.bg}`,
                  backgroundColor: "rgba(255,255,255,0.03)",
                }}
              >
                <CipherTile value={item.tile} clue={item.clue} size={68} />
                <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                  {item.clue === "green" && (
                    <svg width="150" height="54" viewBox="0 0 150 54">
                      <rect x="8" y="6" width="36" height="36" rx="4" fill={PALETTE.paper} />
                      <text x="26" y="31" textAnchor="middle" fill={PALETTE.ink} fontFamily={FONTS.serif} fontWeight="700" fontSize="22">1</text>
                      <path d="M54 24 H136" stroke={PALETTE.emerald} strokeWidth="3" strokeLinecap="round" />
                      <circle cx="136" cy="24" r="6" fill={PALETTE.emerald} />
                    </svg>
                  )}
                  {item.clue === "yellow" && (
                    <svg width="150" height="54" viewBox="0 0 150 54">
                      <rect x="8" y="6" width="36" height="36" rx="4" fill="rgba(255,255,255,0.12)" />
                      <rect x="104" y="6" width="36" height="36" rx="4" fill={PALETTE.paper} />
                      <text x="122" y="31" textAnchor="middle" fill={PALETTE.ink} fontFamily={FONTS.serif} fontWeight="700" fontSize="22">3</text>
                      <path d="M26 45 Q74 56 122 45" fill="none" stroke={PALETTE.gold} strokeWidth="3" strokeDasharray="5 4" />
                    </svg>
                  )}
                  {item.clue === "red" && (
                    <svg width="150" height="54" viewBox="0 0 150 54">
                      <rect x="8" y="6" width="36" height="36" rx="4" fill="rgba(255,255,255,0.08)" />
                      <rect x="56" y="6" width="36" height="36" rx="4" fill="rgba(255,255,255,0.08)" />
                      <rect x="104" y="6" width="36" height="36" rx="4" fill="rgba(255,255,255,0.08)" />
                      <line x1="20" y1="12" x2="128" y2="36" stroke={PALETTE.red} strokeWidth="3.5" strokeLinecap="round" />
                    </svg>
                  )}
                  <span style={{ fontSize: 34, fontWeight: 800, color: st.bg, width: 38, textAlign: "center" }}>{item.glyph}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Repeated-tile rule (one 2 in Secret vs two 2s in Guess) */}
        <div
          style={{
            opacity: dupOpacity,
            width: 470,
            padding: "28px 26px",
            borderRadius: 12,
            border: "1.5px solid rgba(201,162,74,0.45)",
            backgroundColor: "rgba(35,30,44,0.85)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <LockGlyph size={24} />
            <div style={{ display: "flex", gap: 10 }}>
              <CipherTile value="2" size={58} highlight />
              <CipherTile value="+" size={58} />
              <CipherTile value="7" size={58} />
              <CipherTile value="=" size={58} />
              <CipherTile value="9" size={58} />
            </div>
          </div>

          <svg width="320" height="54" viewBox="0 0 320 54">
            <path d="M26 4 C26 26, 26 26, 26 48" stroke={PALETTE.emerald} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="26" cy="48" r="5" fill={PALETTE.emerald} />
            <path d="M160 4 C160 28, 294 20, 294 48" stroke={PALETTE.red} strokeWidth="3" strokeDasharray="5 5" />
            <text x="294" y="45" textAnchor="middle" fill={PALETTE.red} fontSize="20" fontWeight="800">✕</text>
          </svg>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ fontSize: 24, color: PALETTE.leaf }}>?</span>
            <div style={{ display: "flex", gap: 10 }}>
              <CipherTile value="2" clue="green" size={58} />
              <CipherTile value="+" size={58} clue="green" />
              <CipherTile value="7" clue="green" size={58} />
              <CipherTile value="=" clue="green" size={58} />
              <CipherTile value="2" clue="red" size={58} />
            </div>
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 5 (42-48s): Solo Win vs Simultaneous Tie & Replay */
function BeatWinAndTie() {
  const frame = useCurrentFrame();
  const isTiePhase = frame >= 92;

  return (
    <BeatFade durationInFrames={180} fadeOut={12}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", paddingInline: 28 }}>
          <MaskMark variant="gold" size={76} winner={!isTiePhase} pips={!isTiePhase ? 1 : 0} totalPips={2} />
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {isTiePhase ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  padding: "10px 24px",
                  borderRadius: 999,
                  border: `2px solid ${PALETTE.leaf}`,
                  backgroundColor: "rgba(201,162,74,0.16)",
                }}
              >
                <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.leaf }}>=</span>
                <span
                  style={{
                    display: "inline-block",
                    fontSize: 32,
                    color: PALETTE.paper,
                    transform: `rotate(${interpolate(frame, [95, 175], [0, -360])}deg)`,
                  }}
                >
                  ↺
                </span>
              </div>
            ) : (
              <div
                style={{
                  padding: "10px 24px",
                  borderRadius: 999,
                  border: `2px solid ${PALETTE.emerald}`,
                  backgroundColor: "rgba(29,154,107,0.2)",
                  fontSize: 32,
                  color: PALETTE.emerald,
                  fontWeight: 800,
                }}
              >
                ✓
              </div>
            )}
          </div>
          <MaskMark variant="plum" size={76} pips={0} totalPips={2} />
        </div>

        <div style={{ display: "flex", width: "100%", gap: 36, alignItems: "center", marginBottom: 40 }}>
          {!isTiePhase ? (
            <>
              <div style={{ flex: 1, padding: "28px 18px", borderRadius: 12, border: `2px solid ${PALETTE.emerald}`, backgroundColor: "rgba(29,154,107,0.08)", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
                <TileRow tiles={SECRET_B} clues={WIN_CLUES} size={50} gap={5} flipStartFrame={4} frame={frame} />
              </div>
              <div style={{ flex: 1, padding: "28px 18px", borderRadius: 12, border: "1.5px solid rgba(201,162,74,0.3)", backgroundColor: "rgba(255,255,255,0.03)", display: "flex", flexDirection: "column", alignItems: "center", gap: 16, opacity: 0.72 }}>
                <TileRow tiles={GUESS_B} clues={CLUES_B} size={50} gap={5} />
              </div>
            </>
          ) : (
            <>
              <div style={{ flex: 1, padding: "28px 18px", borderRadius: 12, border: `2px solid ${PALETTE.leaf}`, backgroundColor: "rgba(201,162,74,0.08)", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
                <TileRow tiles={SECRET_B} clues={WIN_CLUES} size={50} gap={5} />
                <TileRow tiles={Array(9).fill(null)} hidden size={50} gap={5} />
              </div>
              <div style={{ flex: 1, padding: "28px 18px", borderRadius: 12, border: `2px solid ${PALETTE.leaf}`, backgroundColor: "rgba(201,162,74,0.08)", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
                <TileRow tiles={SECRET_A} clues={WIN_CLUES} size={50} gap={5} />
                <TileRow tiles={Array(9).fill(null)} hidden size={50} gap={5} />
              </div>
            </>
          )}
        </div>
      </div>
    </BeatFade>
  );
}

/** 48s (1440 frames @ 30fps) language-neutral explainer for The Cipher. */
export function CipherVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={300}>
          <BeatBuildSecret />
        </Sequence>
        <Sequence from={300} durationInFrames={360}>
          <BeatValidityAndPrecedence />
        </Sequence>
        <Sequence from={660} durationInFrames={360}>
          <BeatSimultaneousTurn />
        </Sequence>
        <Sequence from={1020} durationInFrames={240}>
          <BeatClueLegend />
        </Sequence>
        <Sequence from={1260} durationInFrames={180}>
          <BeatWinAndTie />
        </Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
