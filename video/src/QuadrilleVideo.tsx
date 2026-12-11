import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { BeatFade, MaskAvatar, MasqueradeStage } from "./components/Stage";
import { FONTS, PALETTE, QUADRILLE_FIGURES, type FigureSpec } from "./theme";

const ROWS = 6;
const COLS = 5;

interface PiecePos {
  id: string;
  kind: "crown" | "escort";
  mine: boolean;
  row: number;
  col: number;
}

const START_PIECES: readonly PiecePos[] = [
  { id: "mc", kind: "crown", mine: true, row: 5, col: 2 },
  { id: "me1", kind: "escort", mine: true, row: 5, col: 1 },
  { id: "me2", kind: "escort", mine: true, row: 5, col: 3 },
  { id: "me3", kind: "escort", mine: true, row: 4, col: 2 },
  { id: "fc", kind: "crown", mine: false, row: 0, col: 2 },
  { id: "fe1", kind: "escort", mine: false, row: 0, col: 1 },
  { id: "fe2", kind: "escort", mine: false, row: 0, col: 3 },
  { id: "fe3", kind: "escort", mine: false, row: 1, col: 2 },
];

function PieceDisc({ kind, mine, size = 44 }: { kind: "crown" | "escort"; mine: boolean; size?: number }) {
  const bg = mine ? PALETTE.leaf : PALETTE.plum;
  const fg = mine ? PALETTE.ink : PALETTE.paper;
  if (kind === "crown") {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          backgroundColor: bg,
          color: fg,
          border: mine ? "2px solid rgba(255,255,255,0.4)" : `2px solid ${PALETTE.plumBorder}`,
          boxShadow: "0 3px 10px rgba(0,0,0,0.55), inset 0 0 0 3px rgba(0,0,0,0.16)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: Math.round(size * 0.62),
          fontWeight: 700,
        }}
      >
        ♛
      </div>
    );
  }
  const dSize = Math.round(size * 0.72);
  return (
    <div
      style={{
        width: dSize,
        height: dSize,
        borderRadius: 5,
        transform: "rotate(45deg)",
        backgroundColor: bg,
        border: mine ? "1.5px solid rgba(255,255,255,0.3)" : `1.5px solid ${PALETTE.plumBorder}`,
        boxShadow: "0 3px 8px rgba(0,0,0,0.5)",
      }}
    />
  );
}

function QuadrilleBoard({
  pieces,
  litSquares = [],
  capSquares = [],
  blockedSquares = [],
  pathLine,
  sqSize = 72,
  jumpPiece,
}: {
  pieces: readonly PiecePos[];
  litSquares?: ReadonlyArray<readonly [number, number]>;
  capSquares?: ReadonlyArray<readonly [number, number]>;
  blockedSquares?: ReadonlyArray<readonly [number, number]>;
  pathLine?: ReadonlyArray<readonly [number, number]>;
  sqSize?: number;
  jumpPiece?: { kind: "crown" | "escort"; mine: boolean; from: readonly [number, number]; to: readonly [number, number]; progress: number };
}) {
  const has = (list: ReadonlyArray<readonly [number, number]>, r: number, c: number) =>
    list.some(([rr, cc]) => rr === r && cc === c);
  const gap = 4;
  const totalW = COLS * sqSize + (COLS - 1) * gap;
  const totalH = ROWS * sqSize + (ROWS - 1) * gap;
  const centerOf = (r: number, c: number) => [c * (sqSize + gap) + sqSize / 2, r * (sqSize + gap) + sqSize / 2] as const;

  return (
    <div style={{ position: "relative", width: totalW, height: totalH }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${COLS}, ${sqSize}px)`,
          gridTemplateRows: `repeat(${ROWS}, ${sqSize}px)`,
          gap,
        }}
      >
        {Array.from({ length: ROWS * COLS }, (_, idx) => {
          const r = Math.floor(idx / COLS);
          const c = idx % COLS;
          const throne = (r === 0 || r === ROWS - 1) && c === 2;
          const lit = has(litSquares, r, c);
          const cap = has(capSquares, r, c);
          const blocked = has(blockedSquares, r, c);
          const pc = pieces.find((p) => p.row === r && p.col === c);

          return (
            <div
              key={`${r}-${c}`}
              style={{
                position: "relative",
                backgroundColor: cap
                  ? "rgba(228,106,94,0.22)"
                  : lit
                    ? "rgba(201,162,74,0.2)"
                    : PALETTE.quadSquare,
                border: cap
                  ? `2.5px solid ${PALETTE.crimsonSoft}`
                  : lit
                    ? `2.5px solid ${PALETTE.leaf}`
                    : "1px solid rgba(201,162,74,0.25)",
                borderRadius: 4,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {throne && (
                <span style={{ position: "absolute", fontSize: Math.round(sqSize * 0.56), opacity: 0.2, color: PALETTE.paper }}>
                  ♔
                </span>
              )}
              {pc && <PieceDisc kind={pc.kind} mine={pc.mine} size={Math.round(sqSize * 0.72)} />}
              {blocked && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "rgba(200,53,44,0.35)",
                    color: "#fff",
                    fontSize: 28,
                    fontWeight: 800,
                  }}
                >
                  ✕
                </div>
              )}
            </div>
          );
        })}
      </div>

      {pathLine && pathLine.length > 1 && (
        <svg width={totalW} height={totalH} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <polyline
            points={pathLine.map(([r, c]) => centerOf(r, c).join(",")).join(" ")}
            fill="none"
            stroke={PALETTE.leaf}
            strokeWidth={5}
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
        </svg>
      )}

      {jumpPiece && (
        <div
          style={{
            position: "absolute",
            left: interpolate(jumpPiece.progress, [0, 1], [centerOf(...jumpPiece.from)[0], centerOf(...jumpPiece.to)[0]]),
            top:
              interpolate(jumpPiece.progress, [0, 1], [centerOf(...jumpPiece.from)[1], centerOf(...jumpPiece.to)[1]]) -
              Math.sin(jumpPiece.progress * Math.PI) * 34,
            transform: `translate(-50%, -50%) scale(${1 + Math.sin(jumpPiece.progress * Math.PI) * 0.26})`,
            zIndex: 10,
          }}
        >
          <PieceDisc kind={jumpPiece.kind} mine={jumpPiece.mine} size={Math.round(sqSize * 0.74)} />
        </div>
      )}
    </div>
  );
}

function FigureCard({
  figure,
  status = "normal",
  size = 96,
}: {
  figure: FigureSpec | null;
  status?: "normal" | "next" | "used" | "down" | "out";
  size?: number;
}) {
  const height = Math.round(size * 1.24);
  if (!figure || status === "down" || status === "out") {
    return (
      <div
        style={{
          width: size,
          height,
          borderRadius: 6,
          border: `2px solid ${PALETTE.leaf}`,
          background: "repeating-linear-gradient(45deg, #3a2240, #3a2240 6px, #2a1830 6px, #2a1830 12px)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          opacity: status === "out" ? 0.35 : 1,
          color: PALETTE.leaf,
          fontSize: Math.round(size * 0.36),
        }}
      >
        {status === "out" ? "⊘" : "◆"}
      </div>
    );
  }

  const lit = new Set(figure.offsets.map(([r, c]) => `${r},${c}`));
  return (
    <div
      style={{
        width: size,
        height,
        borderRadius: 6,
        padding: 7,
        backgroundColor: PALETTE.paper,
        color: PALETTE.ink,
        border: status === "next" ? `3px solid ${PALETTE.leaf}` : "1.5px solid rgba(201,162,74,0.7)",
        boxShadow: status === "next" ? "0 0 18px rgba(201,162,74,0.6)" : "none",
        transform: status === "next" ? "translateY(-8px)" : undefined,
        opacity: status === "used" ? 0.38 : 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 2, width: "100%" }}>
        {Array.from({ length: 25 }, (_, i) => {
          const r = Math.floor(i / 5) - 2;
          const c = (i % 5) - 2;
          const isCenter = r === 0 && c === 0;
          const isLit = lit.has(`${r},${c}`);
          return (
            <div
              key={i}
              style={{
                aspectRatio: "1",
                borderRadius: 1.5,
                backgroundColor: isCenter ? PALETTE.plum : isLit ? "#6d6d78" : "#ffffff",
              }}
            />
          );
        })}
      </div>
      <div style={{ fontSize: Math.round(size * 0.24), fontWeight: 700, color: PALETTE.ink }}>{figure.emblem}</div>
    </div>
  );
}

/** Beat 1 (0-11s): 6x5 board, Thrones, Crown + 3 Escorts, both instant Round wins */
function BeatBoardAndGoals() {
  const frame = useCurrentFrame();

  // 0-120: Setup board; 120-225: Crown reaches rival Throne; 225-330: Escort takes rival Crown
  if (frame < 120) {
    return (
      <BeatFade durationInFrames={330}>
        <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", paddingInline: 48 }}>
          <MaskAvatar variant="gold" size={76} active />
          <QuadrilleBoard pieces={START_PIECES} litSquares={[[0, 2], [5, 2]]} sqSize={82} />
          <MaskAvatar variant="plum" size={76} />
        </div>
      </BeatFade>
    );
  }

  if (frame < 225) {
    const p = interpolate(frame, [130, 175], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const pieces = START_PIECES.filter((x) => x.id !== "mc" && (p < 0.95 || x.id !== "fc"));
    return (
      <BeatFade durationInFrames={330}>
        <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", paddingInline: 48 }}>
          <MaskAvatar variant="gold" size={80} winner={p >= 1} pips={p >= 1 ? 1 : 0} totalPips={2} />
          <QuadrilleBoard
            pieces={pieces}
            litSquares={[[0, 2]]}
            sqSize={82}
            jumpPiece={{ kind: "crown", mine: true, from: [2, 2], to: [0, 2], progress: p }}
          />
          <div style={{ width: 110, display: "flex", justifyContent: "center", fontSize: 52, color: PALETTE.emerald, opacity: p >= 1 ? 1 : 0 }}>
            ✓
          </div>
        </div>
      </BeatFade>
    );
  }

  const p = interpolate(frame, [235, 280], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const rawPieces: PiecePos[] = [
    { id: "mc", kind: "crown", mine: true, row: 5, col: 2 },
    { id: "fc", kind: "crown", mine: false, row: 1, col: 3 },
    { id: "fe1", kind: "escort", mine: false, row: 0, col: 1 },
  ];
  const pieces = rawPieces.filter((x) => p < 0.95 || x.id !== "fc");

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", paddingInline: 48 }}>
        <MaskAvatar variant="gold" size={80} winner={p >= 1} pips={p >= 1 ? 1 : 0} totalPips={2} />
        <QuadrilleBoard
          pieces={pieces}
          capSquares={[[1, 3]]}
          sqSize={82}
          jumpPiece={{ kind: "escort", mine: true, from: [2, 1], to: [1, 3], progress: p }}
        />
        <div style={{ width: 110, display: "flex", justifyContent: "center", fontSize: 52, color: PALETTE.emerald, opacity: p >= 1 ? 1 : 0 }}>
          ✓
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 2 (11-24s): The 5 Figures & Secret Routine Visibility */
function BeatFiguresAndRoutine() {
  const frame = useCurrentFrame();
  const activeIdx = Math.min(4, Math.floor(frame / 34));
  const inRoutinePhase = frame >= 175;

  // Swap cards 1 and 3 smoothly around frame 210..260, then hide slots 3-5 around frame 285
  const swapped = frame >= 225;
  const hiddenPhase = frame >= 285;

  const order = swapped ? [0, 3, 2, 1, 4] : [0, 1, 2, 3, 4];

  return (
    <BeatFade durationInFrames={390}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "center", alignItems: "center", gap: 46 }}>
        <div style={{ display: "flex", gap: 28, alignItems: "flex-end" }}>
          {order.map((figIdx, slotIdx) => {
            const fig = QUADRILLE_FIGURES[figIdx]!;
            let status: "normal" | "next" | "used" | "down" = "normal";
            if (!inRoutinePhase) {
              status = slotIdx === activeIdx ? "next" : "normal";
            } else if (hiddenPhase) {
              status = slotIdx === 0 ? "used" : slotIdx === 1 ? "next" : "down";
            } else if (swapped && (slotIdx === 1 || slotIdx === 3)) {
              status = "next";
            }
            return (
              <div key={slotIdx} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                <FigureCard figure={status === "down" ? null : fig} status={status} size={146} />
                <span style={{ fontFamily: FONTS.serif, fontSize: 24, color: PALETTE.leaf, opacity: 0.85 }}>
                  {slotIdx + 1}
                </span>
              </div>
            );
          })}
        </div>

        {/* Public vs hidden indicator icons */}
        {hiddenPhase && (
          <div style={{ display: "flex", gap: 42, alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: PALETTE.emerald, fontSize: 26, fontWeight: 700 }}>
              <span>1–2</span>
              <span>✓</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, color: PALETTE.leaf, fontSize: 26, fontWeight: 700 }}>
              <span>3–5</span>
              <span>◆</span>
            </div>
          </div>
        )}
      </div>
    </BeatFade>
  );
}

/** Beat 3 (24-35s): Jumping over pieces, own-piece blocking, taking rival pieces */
function BeatJumpAndCapture() {
  const frame = useCurrentFrame();
  const leapPhase = frame < 170;

  if (leapPhase) {
    const p = interpolate(frame, [45, 115], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    const pieces: PiecePos[] = [
      { id: "mc", kind: "crown", mine: true, row: 5, col: 2 },
      { id: "fe3", kind: "escort", mine: false, row: 3, col: 2 },
      ...(p === 0 ? [{ id: "me3", kind: "escort" as const, mine: true, row: 4, col: 2 }] : []),
    ];
    return (
      <BeatFade durationInFrames={330}>
        <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-evenly" }}>
          <FigureCard figure={QUADRILLE_FIGURES[2]!} status="next" size={140} />
          <QuadrilleBoard
            pieces={pieces}
            litSquares={[[2, 2]]}
            sqSize={82}
            jumpPiece={p > 0 ? { kind: "escort", mine: true, from: [4, 2], to: [2, 2], progress: p } : undefined}
          />
        </div>
      </BeatFade>
    );
  }

  // Phase 2: Turn (1 step any direction): own piece at (2,1) blocked ✕, rival Escort at (1,2) captured!
  const p = interpolate(frame, [210, 270], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const pieces: PiecePos[] = [
    { id: "mc", kind: "crown", mine: true, row: 5, col: 2 },
    { id: "me1", kind: "escort", mine: true, row: 2, col: 1 },
    ...(p === 0 ? [{ id: "me3", kind: "escort" as const, mine: true, row: 2, col: 2 }] : []),
    ...(p < 0.95 ? [{ id: "fe3", kind: "escort" as const, mine: false, row: 1, col: 2 }] : []),
  ];

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-evenly" }}>
        <FigureCard figure={QUADRILLE_FIGURES[1]!} status="next" size={140} />
        <QuadrilleBoard
          pieces={pieces}
          capSquares={[[1, 2]]}
          blockedSquares={[[2, 1]]}
          sqSize={82}
          jumpPiece={p > 0 ? { kind: "escort", mine: true, from: [2, 2], to: [1, 2], progress: p } : undefined}
        />
        <div style={{ width: 90, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, opacity: p >= 1 ? 1 : 0.2 }}>
          <PieceDisc kind="escort" mine={false} size={48} />
          <span style={{ color: PALETTE.crimsonSoft, fontSize: 28, fontWeight: 800 }}>✕</span>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (35-45s): Cycle 1 (5 vs 4) & Re-order -> Cycle 2 */
function BeatCyclesAndReorder() {
  const frame = useCurrentFrame();
  const cycle2 = frame >= 215;
  const reorderRight = frame >= 110 && frame < 185;
  const reorderLeft = frame >= 160 && frame < 215;

  const firstOrder = reorderLeft ? [2, 0, 4, 1, 3] : [0, 1, 2, 3, 4];
  const secondOrder = reorderRight ? [4, 2, 0, 3, 1] : [1, 3, 0, 4, 2];

  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-evenly", alignItems: "center", paddingBlock: 16 }}>
        {/* Cycle badge */}
        <div
          style={{
            padding: "8px 26px",
            borderRadius: 999,
            border: `2px solid ${PALETTE.leaf}`,
            backgroundColor: "rgba(201,162,74,0.14)",
            fontFamily: FONTS.serif,
            fontSize: 30,
            fontWeight: 700,
            color: PALETTE.leaf,
          }}
        >
          {cycle2 ? "2 / 6" : "1 / 6"}
        </div>

        {/* First guest (5 Figures) */}
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <MaskAvatar variant="plum" size={68} active={!cycle2 && frame < 105} />
          <div style={{ display: "flex", gap: 14 }}>
            {firstOrder.map((figIdx, i) => (
              <FigureCard
                key={i}
                figure={QUADRILLE_FIGURES[figIdx]!}
                status={!cycle2 && i < 4 ? "used" : !cycle2 && i === 4 ? "next" : cycle2 && i === 0 ? "next" : "normal"}
                size={104}
              />
            ))}
          </div>
          <span style={{ fontFamily: FONTS.serif, fontSize: 32, color: PALETTE.leaf, width: 42 }}>5</span>
        </div>

        {/* Second guest (4 in Cycle 1, 5 in Cycle 2) */}
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <MaskAvatar variant="gold" size={68} active={reorderRight || cycle2} />
          <div style={{ display: "flex", gap: 14 }}>
            {secondOrder.map((figIdx, i) => {
              const sitsOut = !cycle2 && i === 4;
              return (
                <FigureCard
                  key={i}
                  figure={sitsOut ? null : QUADRILLE_FIGURES[figIdx]!}
                  status={sitsOut ? "out" : !cycle2 && i < 3 ? "used" : !cycle2 && i === 3 ? "next" : cycle2 && i === 0 ? "next" : "normal"}
                  size={104}
                />
              );
            })}
          </div>
          <span style={{ fontFamily: FONTS.serif, fontSize: 32, color: PALETTE.leaf, width: 42 }}>{cycle2 ? "5" : "4"}</span>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 5 (45-54s): 6-Cycle Cap Tie-Break (Most pieces -> Empty-board Glide distance) & Best of 3 Rounds */
function BeatCapAndRounds() {
  const frame = useCurrentFrame();
  const tieBreakGlide = frame >= 95 && frame < 200;
  const finalVictory = frame >= 200;

  if (!tieBreakGlide && !finalVictory) {
    return (
      <BeatFade durationInFrames={270}>
        <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ padding: "8px 26px", borderRadius: 999, border: `2px solid ${PALETTE.leaf}`, fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.leaf }}>
            6 / 6
          </div>
          <div style={{ display: "flex", gap: 64, alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
              <MaskAvatar variant="gold" size={76} winner />
              <div style={{ display: "flex", gap: 10 }}>
                <PieceDisc kind="crown" mine size={44} />
                <PieceDisc kind="escort" mine size={44} />
                <PieceDisc kind="escort" mine size={44} />
                <PieceDisc kind="escort" mine size={44} />
              </div>
              <span style={{ fontFamily: FONTS.serif, fontSize: 38, color: PALETTE.emerald, fontWeight: 700 }}>4 ✓</span>
            </div>
            <span style={{ fontFamily: FONTS.serif, fontSize: 40, color: PALETTE.leaf }}>&gt;</span>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, opacity: 0.7 }}>
              <MaskAvatar variant="plum" size={76} />
              <div style={{ display: "flex", gap: 10 }}>
                <PieceDisc kind="crown" mine={false} size={44} />
                <PieceDisc kind="escort" mine={false} size={44} />
              </div>
              <span style={{ fontFamily: FONTS.serif, fontSize: 38, color: PALETTE.paper, fontWeight: 700 }}>2</span>
            </div>
          </div>
          <div />
        </div>
      </BeatFade>
    );
  }

  if (tieBreakGlide) {
    // Equal pieces (3 = 3) -> empty-board Glide distance from Crown to rival Throne (2 vs 4)
    const pieces: PiecePos[] = [
      { id: "mc", kind: "crown", mine: true, row: 2, col: 2 },
      { id: "fc", kind: "crown", mine: false, row: 2, col: 0 },
    ];
    return (
      <BeatFade durationInFrames={270}>
        <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-evenly" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <FigureCard figure={QUADRILLE_FIGURES[0]!} status="next" size={120} />
            <span style={{ fontFamily: FONTS.serif, fontSize: 34, color: PALETTE.emerald, fontWeight: 700 }}>2 &lt; 5 ✓</span>
          </div>
          <QuadrilleBoard
            pieces={pieces}
            litSquares={[[0, 2]]}
            pathLine={[[2, 2], [1, 2], [0, 2]]}
            sqSize={82}
          />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
            <MaskAvatar variant="gold" size={76} winner />
            <span style={{ fontFamily: FONTS.serif, fontSize: 28, color: PALETTE.leaf }}>3 = 3</span>
          </div>
        </div>
      </BeatFade>
    );
  }

  return (
    <BeatFade durationInFrames={270} fadeOut={12}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", gap: 120 }}>
        <MaskAvatar variant="gold" size={110} winner pips={2} totalPips={2} />
        <span style={{ fontSize: 64, color: PALETTE.emerald, fontWeight: 800 }}>✓</span>
        <MaskAvatar variant="plum" size={96} pips={1} totalPips={2} />
      </div>
    </BeatFade>
  );
}

/** 54s (1620 frames @ 30fps) language-neutral explainer for The Quadrille. */
export function QuadrilleVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={330}>
          <BeatBoardAndGoals />
        </Sequence>
        <Sequence from={330} durationInFrames={390}>
          <BeatFiguresAndRoutine />
        </Sequence>
        <Sequence from={720} durationInFrames={330}>
          <BeatJumpAndCapture />
        </Sequence>
        <Sequence from={1050} durationInFrames={300}>
          <BeatCyclesAndReorder />
        </Sequence>
        <Sequence from={1350} durationInFrames={270}>
          <BeatCapAndRounds />
        </Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
