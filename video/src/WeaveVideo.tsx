import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { BeatFade, MaskMark, MasqueradeStage, TimerBadge } from "./components/Stage";
import { FONTS, PALETTE, WEAVE_ANCHORS, WEAVE_HUES, weaveTextInk } from "./theme";

const GRID = 7;
const ALL_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N"];
const ANCHOR_CELLS: Array<{ cell: number; letter: string }> = [
  { cell: 1 * GRID + 4, letter: "X" },
  { cell: 5 * GRID + 1, letter: "X" },
];

interface PlacedThread {
  cell: number;
  letter: string;
  pending?: boolean;
  ring?: boolean;
}

interface PathSegment {
  letter: string;
  cells: number[];
  errorCell?: number;
  colorOverride?: string;
}

function WeaveBoard({
  threads,
  paths = [],
  size = 430,
  numberedPath,
  loneTarget,
}: {
  threads: readonly PlacedThread[];
  paths?: readonly PathSegment[];
  size?: number;
  numberedPath?: readonly number[];
  loneTarget?: { cell: number; letter: string };
}) {
  const step = 10;
  const viewBox = `-1 -1 ${GRID * step + 2} ${GRID * step + 2}`;
  const center = (cell: number) => [(cell % GRID) * step + 5, Math.floor(cell / GRID) * step + 5] as const;

  const disc = ({
    cell,
    letter,
    anchor = false,
    pending = false,
    ring = false,
    key,
  }: {
    cell: number;
    letter: string;
    anchor?: boolean;
    pending?: boolean;
    ring?: boolean;
    key?: string;
  }) => {
    const [x, y] = center(cell);
    const fill = anchor ? WEAVE_ANCHORS[letter] ?? "#4a4a58" : WEAVE_HUES[letter] ?? PALETTE.leaf;
    return (
      <g key={key ?? `${cell}-${letter}`} opacity={pending ? 0.85 : 1}>
        {ring && <circle cx={x} cy={y} r={4.55} fill="none" stroke={PALETTE.leaf} strokeWidth={0.75} />}
        <circle
          cx={x}
          cy={y}
          r={3.65}
          fill={fill}
          stroke={anchor ? PALETTE.paper : PALETTE.ink}
          strokeWidth={anchor ? 0.75 : 0.45}
        />
        <text
          x={x}
          y={y + 0.15}
          fontSize={4.2}
          textAnchor="middle"
          dominantBaseline="central"
          fill={weaveTextInk(letter)}
          style={{ fontFamily: FONTS.serif, fontWeight: 700 }}
        >
          {letter}
        </text>
        {pending && (
          <circle cx={x} cy={y} r={4.5} fill="none" stroke="#ffffff" strokeWidth={0.6} strokeDasharray="1.3 0.9" />
        )}
      </g>
    );
  };

  return (
    <svg width={size} height={size} viewBox={viewBox}>
      {Array.from({ length: GRID * GRID }, (_, idx) => {
        const r = Math.floor(idx / GRID);
        const c = idx % GRID;
        return (
          <rect
            key={idx}
            x={c * step + 0.25}
            y={r * step + 0.25}
            width={9.5}
            height={9.5}
            rx={0.65}
            fill={PALETTE.weaveBoard}
            stroke={PALETTE.ink}
            strokeWidth={0.28}
          />
        );
      })}

      {/* Paths underneath discs */}
      {paths.map((p, idx) => (
        <polyline
          key={`${p.letter}-${idx}`}
          points={p.cells.map((c) => center(c).join(",")).join(" ")}
          fill="none"
          stroke={p.colorOverride ?? WEAVE_HUES[p.letter] ?? "#fff"}
          strokeWidth={3.3}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.92}
        />
      ))}

      {/* Optional step numbers 1..N inside path squares */}
      {numberedPath?.map((cell, idx) => {
        const [x, y] = center(cell);
        return (
          <text
            key={`num-${cell}`}
            x={x}
            y={y + 0.15}
            fontSize={3.2}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#ffffff"
            fontWeight={800}
          >
            {idx + 1}
          </text>
        );
      })}

      {ANCHOR_CELLS.map((a) => disc({ cell: a.cell, letter: a.letter, anchor: true, key: `anchor-${a.cell}` }))}
      {threads.map((t, i) =>
        disc({
          cell: t.cell,
          letter: t.letter,
          pending: Boolean(t.pending),
          ring: Boolean(t.ring),
          key: `t-${i}-${t.cell}`,
        }),
      )}
      {loneTarget && disc({ cell: loneTarget.cell, letter: loneTarget.letter, pending: true, key: `lone-${loneTarget.cell}` })}

      {paths.map((p, idx) => {
        if (p.errorCell === undefined) return null;
        const [x, y] = center(p.errorCell);
        return (
          <g key={`err-${idx}`}>
            <circle cx={x} cy={y} r={4.2} fill={PALETTE.red} opacity={0.92} />
            <text x={x} y={y + 0.2} fontSize={4.8} textAnchor="middle" dominantBaseline="central" fill="#fff" fontWeight={800}>
              ✕
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ThreadTray({ counts, highlight }: { counts: Record<string, number>; highlight?: ReadonlySet<string> }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 48px)", gap: 8 }}>
      {ALL_LETTERS.map((letter) => {
        const left = counts[letter] ?? 2;
        const lit = highlight?.has(letter) ?? false;
        return (
          <div
            key={letter}
            style={{
              position: "relative",
              width: 48,
              height: 48,
              borderRadius: "50%",
              backgroundColor: WEAVE_HUES[letter],
              color: weaveTextInk(letter),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONTS.serif,
              fontWeight: 700,
              fontSize: 22,
              opacity: left === 0 ? 0.25 : 1,
              border: lit ? `2.5px solid #ffffff` : "2px solid transparent",
              boxShadow: lit ? `0 0 14px ${WEAVE_HUES[letter]}` : "none",
            }}
          >
            {letter}
            <span
              style={{
                position: "absolute",
                bottom: -3,
                right: -3,
                fontFamily: FONTS.sans,
                fontSize: 11,
                fontWeight: 700,
                backgroundColor: PALETTE.ink,
                color: PALETTE.paper,
                border: `1px solid ${PALETTE.leaf}`,
                borderRadius: 999,
                padding: "0 5px",
              }}
            >
              {left}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function letterCounts(placed: readonly PlacedThread[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const l of ALL_LETTERS) counts[l] = 2 - placed.filter((t) => t.letter === l).length;
  return counts;
}

/** Beat 1 (0-11s): Shared 7x7 board with Anchors + Threads A-N */
function BeatBoardAndThreads() {
  const frame = useCurrentFrame();
  const placed: PlacedThread[] = [];
  if (frame > 45) placed.push({ cell: 1 * GRID + 1, letter: "A" });
  if (frame > 85) placed.push({ cell: 4 * GRID + 5, letter: "B" });
  if (frame > 125) placed.push({ cell: 0 * GRID + 5, letter: "B" });
  if (frame > 165) placed.push({ cell: 3 * GRID + 3, letter: "A" });
  if (frame > 205) placed.push({ cell: 6 * GRID + 2, letter: "C" });
  if (frame > 240) placed.push({ cell: 2 * GRID + 6, letter: "C" });

  const counts = letterCounts(placed);

  const previewPaths: PathSegment[] =
    frame > 250
      ? [
          { letter: "A", cells: [8, 9, 10, 17, 16, 23, 24] },
          { letter: "X", cells: [11, 18, 25, 32, 39, 38, 37, 36], colorOverride: "#7a7a8c" },
        ]
      : [];

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", gap: 36 }}>
        <MaskMark variant="gold" size={72} active={frame < 150} pips={0} totalPips={2} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <WeaveBoard threads={placed} paths={previewPaths} size={440} />
          <ThreadTray counts={counts} highlight={new Set(placed.slice(-1).map((t) => t.letter))} />
        </div>
        <MaskMark variant="plum" size={72} active={frame >= 150} pips={0} totalPips={2} />
      </div>
    </BeatFade>
  );
}

/** Beat 2 (11-23s): Valid path (>=6 squares, orthogonal) vs invalid crossing / through piece / <6 */
function BeatPathRules() {
  const frame = useCurrentFrame();
  const baseThreads: PlacedThread[] = [
    { cell: 1 * GRID + 1, letter: "A" },
    { cell: 4 * GRID + 3, letter: "A" },
    { cell: 3 * GRID + 0, letter: "B" },
    { cell: 2 * GRID + 5, letter: "B" },
  ];

  // Phase 0 (0-110): Valid 6-square path for A
  // Phase 1 (110-195): Invalid crossing B across A
  // Phase 2 (195-275): Invalid stepping through Anchor X (11)
  // Phase 3 (275-360): Short 4-square path (X) then extends to 6 squares (✓)
  const validA = [8, 15, 22, 29, 30, 31];
  let paths: PathSegment[] = [];
  let numbered: number[] | undefined;
  let badge: "✓" | "✕" = "✓";

  if (frame < 110) {
    const count = Math.max(1, Math.min(validA.length, Math.floor(interpolate(frame, [10, 75], [1, 6.4]))));
    paths = [{ letter: "A", cells: validA.slice(0, count) }];
    numbered = validA.slice(0, count);
    badge = "✓";
  } else if (frame < 195) {
    paths = [
      { letter: "A", cells: validA },
      { letter: "B", cells: [21, 22], errorCell: 22 },
    ];
    badge = "✕";
  } else if (frame < 275) {
    paths = [
      { letter: "A", cells: validA },
      { letter: "B", cells: [19, 12, 11], errorCell: 11 },
    ];
    badge = "✕";
  } else {
    const short = frame < 318;
    const cells = short ? [21, 14, 7, 8] : [21, 14, 7, 0, 1, 8];
    const threadsOverride: PlacedThread[] = [
      { cell: 3 * GRID + 0, letter: "C" },
      { cell: 1 * GRID + 1, letter: "C" },
      { cell: 4 * GRID + 3, letter: "B" },
      { cell: 2 * GRID + 5, letter: "B" },
    ];
    return (
      <BeatFade durationInFrames={360}>
        <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", gap: 48 }}>
          <WeaveBoard
            threads={threadsOverride}
            paths={[{ letter: "C", cells, errorCell: short ? 8 : undefined }]}
            numberedPath={cells}
            size={470}
          />
          <RuleBadge mark={short ? "✕" : "✓"} label={short ? "4 < 6" : "6 ≥ 6"} ok={!short} />
        </div>
      </BeatFade>
    );
  }

  return (
    <BeatFade durationInFrames={360}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", gap: 48 }}>
        <WeaveBoard threads={baseThreads} paths={paths} numberedPath={numbered} size={470} />
        <RuleBadge mark={badge} label={badge === "✓" ? "6" : undefined} ok={badge === "✓"} />
      </div>
    </BeatFade>
  );
}

function RuleBadge({ mark, label, ok }: { mark: string; label?: string; ok: boolean }) {
  return (
    <div
      style={{
        width: 190,
        padding: "28px 20px",
        borderRadius: 14,
        border: `2px solid ${ok ? PALETTE.emerald : PALETTE.red}`,
        backgroundColor: ok ? "rgba(29,154,107,0.14)" : "rgba(200,53,44,0.14)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 14,
      }}
    >
      <div
        style={{
          width: 72,
          height: 72,
          borderRadius: "50%",
          backgroundColor: ok ? PALETTE.emerald : PALETTE.red,
          color: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 40,
          fontWeight: 800,
        }}
      >
        {mark}
      </div>
      {label && <div style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.paper }}>{label}</div>}
    </div>
  );
}

/** Beat 3 (23-33s): Move cadence — 1st move places 1 Thread, later moves place 2 different colours */
function BeatMoveCadence() {
  const frame = useCurrentFrame();

  // 0-100: Move 1 (Left) places 1 Thread (A) pending then confirmed
  // 100-200: Move 2 (Right) places 2 Threads (B, C) pending then confirmed
  // 200-300: Move 3 (Left) places 2 Threads (A, D) pending then confirmed
  const move = frame < 100 ? 1 : frame < 200 ? 2 : 3;
  const threads: PlacedThread[] = [];
  if (frame > 20) threads.push({ cell: 2 * GRID + 3, letter: "A", pending: frame < 68, ring: frame >= 68 && frame < 100 });
  if (frame > 118) threads.push({ cell: 2 * GRID + 2, letter: "B", pending: frame < 170, ring: frame >= 170 && frame < 200 });
  if (frame > 136) threads.push({ cell: 2 * GRID + 4, letter: "C", pending: frame < 170, ring: frame >= 170 && frame < 200 });
  if (frame > 218) threads.push({ cell: 3 * GRID + 1, letter: "A", pending: frame < 268, ring: frame >= 268 });
  if (frame > 236) threads.push({ cell: 3 * GRID + 5, letter: "D", pending: frame < 268, ring: frame >= 268 });

  const counts = letterCounts(threads);

  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", paddingInline: 28 }}>
          <MaskMark variant="gold" size={68} active={move !== 2} />
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <TimerBadge label="3:00" progress={(frame % 100) / 100} />
            <div
              style={{
                padding: "8px 18px",
                borderRadius: 999,
                border: `1.5px solid ${PALETTE.leaf}`,
                backgroundColor: "rgba(201,162,74,0.16)",
                fontFamily: FONTS.serif,
                fontSize: 26,
                fontWeight: 700,
                color: PALETTE.leaf,
              }}
            >
              ×{move === 1 ? "1" : "2"}
            </div>
          </div>
          <MaskMark variant="plum" size={68} active={move === 2} />
        </div>

        <WeaveBoard threads={threads} size={420} />
        <ThreadTray counts={counts} />
      </div>
    </BeatFade>
  );
}

/** Beat 4 (33-44s): Calling a Knot & Entering Unravelling */
function BeatCallKnot() {
  const frame = useCurrentFrame();
  const threads: PlacedThread[] = [
    { cell: 2 * GRID + 3, letter: "A" },
    { cell: 2 * GRID + 2, letter: "B" },
    { cell: 2 * GRID + 4, letter: "C" },
    { cell: 3 * GRID + 1, letter: "A" },
    { cell: 3 * GRID + 5, letter: "D" },
    { cell: 0 * GRID + 4, letter: "B" },
    { cell: 4 * GRID + 4, letter: "C" },
  ];

  const knotTriggered = frame >= 60;
  const drawA = frame >= 155;
  const drawB = frame >= 230;
  const paths: PathSegment[] = [];
  if (drawA) {
    const aCells = [17, 24, 31, 30, 29, 22];
    const len = Math.max(1, Math.min(aCells.length, Math.floor(interpolate(frame, [155, 220], [1, 6.4]))));
    paths.push({ letter: "A", cells: aCells.slice(0, len) });
  }
  if (drawB) {
    const bCells = [16, 15, 8, 1, 2, 3, 4];
    const len = Math.max(1, Math.min(bCells.length, Math.floor(interpolate(frame, [230, 310], [1, 7.4]))));
    paths.push({ letter: "B", cells: bCells.slice(0, len) });
  }

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", gap: 30 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <MaskMark variant="gold" size={76} active={knotTriggered} />
          {knotTriggered && <TimerBadge label="5:00" progress={(frame - 60) / 270} />}
        </div>

        <WeaveBoard threads={threads} paths={paths} size={460} />

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, width: 220 }}>
          <MaskMark variant="plum" size={76} active={!knotTriggered} />
          {/* Knot emblem */}
          <div
            style={{
              padding: "12px 20px",
              borderRadius: 12,
              border: `2px solid ${knotTriggered ? PALETTE.crimsonSoft : "rgba(228,106,94,0.4)"}`,
              backgroundColor: knotTriggered ? "rgba(200,53,44,0.22)" : "rgba(255,255,255,0.03)",
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
              <path
                d="M10 18 C10 10, 26 10, 26 18 C26 26, 10 26, 10 18 Z M18 8 C24 14, 12 22, 18 28"
                stroke={PALETTE.crimsonSoft}
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
            <span style={{ fontSize: 28, fontWeight: 800, color: PALETTE.crimsonSoft }}>!</span>
          </div>

          {/* Checklist */}
          {knotTriggered && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
              {[
                { l: "X", ok: false },
                { l: "A", ok: frame >= 220 },
                { l: "B", ok: frame >= 310 },
                { l: "C", ok: false },
                { l: "D", ok: false },
              ].map((item) => (
                <div
                  key={item.l}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: `1.5px solid ${item.ok ? PALETTE.emerald : "rgba(255,255,255,0.2)"}`,
                    backgroundColor: "rgba(255,255,255,0.04)",
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      backgroundColor: item.l === "X" ? WEAVE_ANCHORS.X : WEAVE_HUES[item.l],
                      color: weaveTextInk(item.l),
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: FONTS.serif,
                      fontWeight: 700,
                      fontSize: 13,
                    }}
                  >
                    {item.l}
                  </span>
                  <span style={{ color: item.ok ? PALETTE.emerald : PALETTE.paper, fontWeight: 700 }}>
                    {item.ok ? "✓" : "…"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 5 (44-52s): Unravelling win vs fail + First to 2 Rounds */
function BeatUnravelOutcome() {
  const frame = useCurrentFrame();
  const secondPhase = frame >= 120;

  if (!secondPhase) {
    // Prover solves all pairs including lone D (26 -> 45: 6 squares)
    const threads: PlacedThread[] = [
      { cell: 2 * GRID + 3, letter: "A" },
      { cell: 3 * GRID + 1, letter: "A" },
      { cell: 2 * GRID + 4, letter: "C" },
      { cell: 4 * GRID + 4, letter: "C" },
      { cell: 3 * GRID + 5, letter: "D" },
    ];
    const paths: PathSegment[] = [
      { letter: "A", cells: [17, 10, 9, 8, 15, 22] },
      { letter: "C", cells: [18, 19, 20, 27, 34, 33, 32] },
      { letter: "D", cells: [26, 25, 24, 31, 38, 45] },
      { letter: "X", cells: [11, 12, 13, 6, 5, 4, 3, 2, 1, 0, 7, 14, 21, 28, 35, 36], colorOverride: "#7a7a8c" },
    ];
    return (
      <BeatFade durationInFrames={240}>
        <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", gap: 36 }}>
          <MaskMark variant="gold" size={80} winner pips={1} totalPips={2} />
          <WeaveBoard threads={threads} paths={paths} loneTarget={{ cell: 45, letter: "D" }} size={450} />
          <RuleBadge mark="✓" ok />
        </div>
      </BeatFade>
    );
  }

  // Second outcome: walled off, clock runs out -> Caller wins Round & reaches 2 pips
  const wallThreads: PlacedThread[] = [
    { cell: 3 * GRID + 0, letter: "A" },
    { cell: 3 * GRID + 1, letter: "B" },
    { cell: 3 * GRID + 2, letter: "C" },
    { cell: 3 * GRID + 3, letter: "D" },
    { cell: 3 * GRID + 4, letter: "E" },
    { cell: 3 * GRID + 5, letter: "F" },
    { cell: 3 * GRID + 6, letter: "G" },
  ];

  return (
    <BeatFade durationInFrames={240} fadeOut={12}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", gap: 36 }}>
        <MaskMark variant="gold" size={76} pips={1} totalPips={2} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <TimerBadge label="0:00" progress={1} urgent />
          <WeaveBoard threads={wallThreads} paths={[{ letter: "X", cells: [11, 18, 17, 24], errorCell: 24, colorOverride: PALETTE.red }]} size={410} />
        </div>
        <MaskMark variant="plum" size={84} winner pips={2} totalPips={2} />
      </div>
    </BeatFade>
  );
}

/** 52s (1560 frames @ 30fps) language-neutral explainer for The Weave. */
export function WeaveVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={330}>
          <BeatBoardAndThreads />
        </Sequence>
        <Sequence from={330} durationInFrames={360}>
          <BeatPathRules />
        </Sequence>
        <Sequence from={690} durationInFrames={300}>
          <BeatMoveCadence />
        </Sequence>
        <Sequence from={990} durationInFrames={330}>
          <BeatCallKnot />
        </Sequence>
        <Sequence from={1320} durationInFrames={240}>
          <BeatUnravelOutcome />
        </Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
