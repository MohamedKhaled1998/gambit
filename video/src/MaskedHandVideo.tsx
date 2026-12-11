import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CardRow, ChipBadge, DealTrack, PotVessel, RankPatternBadge, type HandRankId } from "./components/MaskedCards";
import { BeatFade, LockGlyph, MaskMark, MasqueradeStage, TimerBadge } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

const ALL_RANKS: readonly HandRankId[] = [
  "four-of-a-kind",
  "full-house",
  "straight",
  "three-of-a-kind",
  "two-pair",
  "pair",
  "high-card",
];

/** Beat 1 (0-11s): 60 Chips each, 7 Deals, 1-10 cards, best 5 of 6 (2 Hidden + 4 Table), 7 Hand ranks. */
function BeatSetupAndHands() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const highlightBest5 = frame >= 120;

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between" }}>
        {/* Header: Masks + 60 Chips + 7-Deal track */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <MaskMark variant="gold" size={56} active />
            <ChipBadge amount={60} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <DealTrack current={1} total={7} />
            <div
              style={{
                padding: "4px 14px",
                borderRadius: 999,
                border: "1px solid rgba(201,162,74,0.45)",
                fontFamily: FONTS.serif,
                fontSize: 18,
                color: PALETTE.leaf,
                fontWeight: 700,
              }}
            >
              1–10 ×4
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <ChipBadge amount={60} tone="plum" />
            <MaskMark variant="plum" size={56} />
          </div>
        </div>

        {/* Main stage: 2 Hidden + 4 Table -> Best 5 of 6 vs Rank Ladder */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 36, flex: 1, marginTop: 12 }}>
          <div
            style={{
              flex: 1.35,
              height: "92%",
              borderRadius: 16,
              border: "1.5px solid rgba(201,162,74,0.4)",
              backgroundColor: "rgba(255,255,255,0.03)",
              padding: "24px 28px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              transform: `scale(${0.94 + 0.06 * enter})`,
            }}
          >
            {/* Rival 2 hidden cards */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <LockGlyph size={22} />
              <CardRow values={[null, null]} hidden width={54} gap={8} />
            </div>

            {/* 4 Table cards: 9, 6, 10, 4 (best 5 uses 9, 6, 10 + 9, 9) */}
            <div
              style={{
                padding: "16px 24px",
                borderRadius: 14,
                border: "1.5px dashed rgba(201,162,74,0.45)",
                backgroundColor: "rgba(18,18,26,0.7)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
              }}
            >
              <CardRow
                values={[9, 6, 10, 4]}
                width={74}
                gap={12}
                highlights={highlightBest5 ? new Set([0, 1, 2]) : undefined}
                dimIndices={highlightBest5 ? new Set([3]) : undefined}
                flipStartFrame={35}
                frame={frame}
              />
            </div>

            {/* Own 2 Hidden cards + best-5 indicator */}
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <CardRow
                values={[9, 9]}
                width={74}
                gap={10}
                highlights={highlightBest5 ? new Set([0, 1]) : undefined}
                flipStartFrame={12}
                frame={frame}
              />
              {highlightBest5 && (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: PALETTE.gold }}>5 / 6 →</span>
                  <RankPatternBadge rank="three-of-a-kind" number={9} />
                </div>
              )}
            </div>
          </div>

          {/* Right: 7 Hand Ranks ladder */}
          <div style={{ flex: 0.65, display: "flex", flexDirection: "column", gap: 10 }}>
            {ALL_RANKS.map((rk, i) => {
              const op = interpolate(frame, [20 + i * 16, 40 + i * 16], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              });
              return (
                <div key={rk} style={{ opacity: op }}>
                  <RankPatternBadge rank={rk} compact />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 2 (11-24s): 1 ante, smaller-stack cap, 2+2 Table cards, two passes (min 1 then 2, 4 raises, no check), fold wins immediately. */
function BeatAnteAndBetting() {
  const frame = useCurrentFrame();
  const anteDone = frame >= 60;
  const pass2 = frame >= 185;
  const foldPhase = frame >= 285;

  const goldStack = foldPhase ? 59 : pass2 ? 50 : anteDone ? 56 : 60;
  const plumStack = foldPhase ? 33 : pass2 ? 32 : anteDone ? 38 : 42;
  const potAmount = foldPhase ? 14 : pass2 ? 20 : anteDone ? 8 : 2;
  const raisesLit = pass2 ? 2 : anteDone ? 1 : 0;

  return (
    <BeatFade durationInFrames={390}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        {/* Stacks, Ante, Pot, Smaller-Stack Cap */}
        <div style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <MaskMark variant="gold" size={56} active={!foldPhase} winner={foldPhase} />
            <ChipBadge amount={goldStack} delta={frame < 70 ? "−1" : undefined} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <PotVessel amount={potAmount} highlight={foldPhase} />
            <div
              style={{
                padding: "8px 16px",
                borderRadius: 999,
                border: `1.5px solid ${PALETTE.leaf}`,
                backgroundColor: "rgba(201,162,74,0.12)",
                fontFamily: FONTS.serif,
                fontSize: 22,
                fontWeight: 700,
                color: PALETTE.leaf,
              }}
            >
              ≤ 41
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <ChipBadge amount={plumStack} tone="plum" delta={frame < 70 ? "−1" : undefined} />
            <MaskMark variant="plum" size={56} active={pass2 && !foldPhase} />
          </div>
        </div>

        {/* Center: 2 + 2 Table cards */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <div style={{ display: "flex", gap: 16 }}>
            <CardRow values={[9, 6]} width={88} gap={14} flipStartFrame={55} frame={frame} />
            <CardRow
              values={pass2 ? [10, 4] : [null, null]}
              hidden={!pass2}
              width={88}
              gap={14}
              flipStartFrame={pass2 ? 185 : undefined}
              frame={frame}
            />
          </div>

          {/* Betting constraints bar: min 1 / min 2, 4 raises, no check */}
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <div
              style={{
                padding: "8px 20px",
                borderRadius: 10,
                border: `1.5px solid ${PALETTE.leaf}`,
                backgroundColor: "rgba(255,255,255,0.04)",
                fontFamily: FONTS.serif,
                fontSize: 26,
                fontWeight: 700,
                color: PALETTE.paper,
              }}
            >
              ≥ {pass2 ? 2 : 1}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 4,
                    border: `1.5px solid ${PALETTE.leaf}`,
                    backgroundColor: idx < raisesLit ? PALETTE.gold : "transparent",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: idx < raisesLit ? PALETTE.ink : PALETTE.leaf,
                    fontWeight: 800,
                    fontSize: 14,
                  }}
                >
                  ↑
                </div>
              ))}
              <span style={{ fontFamily: FONTS.serif, fontSize: 22, color: PALETTE.leaf, fontWeight: 700 }}>4</span>
            </div>

            <div
              style={{
                padding: "8px 16px",
                borderRadius: 10,
                border: `1.5px solid ${PALETTE.crimsonSoft}`,
                color: PALETTE.crimsonSoft,
                fontFamily: FONTS.serif,
                fontSize: 24,
                fontWeight: 700,
              }}
            >
              0 ✕
            </div>
          </div>
        </div>

        {/* Fold banner: folding immediately wins Pot without Accusation */}
        <div
          style={{
            height: 76,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: foldPhase ? 1 : 0.25,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              padding: "10px 28px",
              borderRadius: 999,
              border: `2px solid ${foldPhase ? PALETTE.emerald : "rgba(255,255,255,0.2)"}`,
              backgroundColor: foldPhase ? "rgba(29,154,107,0.16)" : "transparent",
            }}
          >
            <CardRow values={[null, null]} hidden width={30} gap={4} />
            <span style={{ fontSize: 26, color: PALETTE.crimsonSoft, fontWeight: 800 }}>↩ ✕</span>
            <span style={{ fontSize: 26, color: PALETTE.gold, fontWeight: 700 }}>→</span>
            <PotVessel amount={14} highlight={foldPhase} />
            <div style={{ display: "flex", alignItems: "center", gap: 6, opacity: 0.7 }}>
              <LockGlyph size={22} color={PALETTE.crimsonSoft} />
              <span style={{ fontSize: 24, color: PALETTE.crimsonSoft, fontWeight: 800 }}>✕</span>
            </div>
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 3 (24-36s): Sealed Accusations (rank + number), revealed together, exact match (even own) drops below unaccused, miss is free. */
function BeatAccusations() {
  const frame = useCurrentFrame();
  const revealed = frame >= 120;
  const dropProgress = interpolate(frame, [175, 235], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <BeatFade durationInFrames={360}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <TimerBadge label="0:20" progress={Math.min(1, frame / 120)} />

        {/* Both guests seal -> reveal together */}
        <div style={{ display: "flex", width: "100%", gap: 36, alignItems: "stretch", flex: 1, marginTop: 18, marginBottom: 14 }}>
          {/* Gold guest: Three 9s (misses Plum's pair-10 accusation) */}
          <div
            style={{
              flex: 1,
              borderRadius: 16,
              border: `1.5px solid ${PALETTE.leaf}`,
              backgroundColor: "rgba(255,255,255,0.03)",
              padding: "20px 24px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <MaskMark variant="gold" size={56} active />
              {revealed ? (
                <RankPatternBadge rank="straight" number={10} hit />
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: `1.5px solid ${PALETTE.leaf}`,
                    backgroundColor: PALETTE.hiddenTile,
                  }}
                >
                  <LockGlyph size={24} />
                  <RankPatternBadge rank="straight" number={10} sealed compact />
                </div>
              )}
            </div>

            <CardRow values={[9, 9, 9, 10, 6]} width={64} gap={8} highlights={new Set([0, 1, 2])} />
            <RankPatternBadge rank="three-of-a-kind" number={9} />
          </div>

          {/* Plum guest: 10 Straight (hit by Gold's Accusation -> drops!) */}
          <div
            style={{
              flex: 1,
              borderRadius: 16,
              border: `1.5px solid ${revealed ? PALETTE.red : "rgba(201,162,74,0.4)"}`,
              backgroundColor: revealed ? "rgba(200,53,44,0.09)" : "rgba(255,255,255,0.03)",
              padding: "20px 24px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              transform: `translateY(${dropProgress * 26}px)`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <MaskMark variant="plum" size={56} />
              {revealed ? (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <RankPatternBadge rank="pair" number={10} missed />
                  <ChipBadge amount={0} size={26} tone="emerald" />
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 18px",
                    borderRadius: 10,
                    border: "1.5px solid rgba(201,162,74,0.5)",
                    backgroundColor: PALETTE.hiddenTile,
                  }}
                >
                  <LockGlyph size={24} />
                  <span style={{ fontFamily: FONTS.serif, fontSize: 26, color: PALETTE.leaf }}>?</span>
                </div>
              )}
            </div>

            <CardRow values={[6, 7, 8, 9, 10]} width={64} gap={8} accused={revealed} />
            <RankPatternBadge rank="straight" number={10} hit={revealed ? true : undefined} />
          </div>
        </div>

        {/* Self-hit warning bar: even your own hand drops if matched */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            padding: "8px 22px",
            borderRadius: 999,
            border: "1.5px solid rgba(228,106,94,0.6)",
            backgroundColor: "rgba(200,53,44,0.12)",
            opacity: revealed ? 1 : 0.35,
          }}
        >
          <MaskMark variant="gold" size={30} />
          <span style={{ color: PALETTE.leaf, fontSize: 20, fontWeight: 700 }}>→</span>
          <RankPatternBadge rank="three-of-a-kind" number={9} hit compact />
          <span style={{ color: PALETTE.crimsonSoft, fontFamily: FONTS.serif, fontSize: 22, fontWeight: 700 }}>! ↓</span>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (36-46s): Showdown (best unaccused takes Pot) + All-accused / tie-break Pot splits. */
function BeatShowdownAndSplits() {
  const frame = useCurrentFrame();
  const splitPhase = frame >= 165;

  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        {!splitPhase ? (
          <>
            <div style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-around" }}>
              <MaskMark variant="gold" size={74} winner />
              <PotVessel amount={34} highlight />
              <MaskMark variant="plum" size={74} />
            </div>

            <div style={{ display: "flex", width: "100%", gap: 36, flex: 1, marginTop: 22, alignItems: "center" }}>
              {/* Winning unaccused Hand */}
              <div
                style={{
                  flex: 1,
                  padding: "26px 24px",
                  borderRadius: 16,
                  border: `2px solid ${PALETTE.emerald}`,
                  backgroundColor: "rgba(29,154,107,0.1)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 18,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <RankPatternBadge rank="three-of-a-kind" number={9} />
                  <span style={{ fontSize: 32, fontWeight: 800, color: PALETTE.emerald }}>✓</span>
                </div>
                <CardRow values={[9, 9]} width={78} gap={12} highlights={new Set([0, 1])} flipStartFrame={10} frame={frame} />
                <ChipBadge amount={77} delta="+34" tone="emerald" />
              </div>

              {/* Accused Hand pushed to last */}
              <div
                style={{
                  flex: 1,
                  padding: "26px 24px",
                  borderRadius: 16,
                  border: `1.5px solid ${PALETTE.red}`,
                  backgroundColor: "rgba(200,53,44,0.08)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 18,
                  opacity: 0.72,
                  transform: "translateY(16px)",
                }}
              >
                <RankPatternBadge rank="straight" number={10} hit />
                <CardRow values={[7, 8]} width={78} gap={12} accused flipStartFrame={10} frame={frame} />
                <ChipBadge amount={43} tone="plum" />
              </div>
            </div>
          </>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", justifyContent: "center", gap: 32 }}>
            {/* Both accused -> Pot / 2 */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "24px 36px",
                borderRadius: 16,
                border: `1.5px solid ${PALETTE.red}`,
                backgroundColor: "rgba(200,53,44,0.08)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <MaskMark variant="gold" size={50} />
                <span style={{ fontSize: 30, color: PALETTE.crimsonSoft, fontWeight: 800 }}>✕ ↓</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <PotVessel amount={20} />
                <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.gold }}>÷ 2 → 10 / 10</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span style={{ fontSize: 30, color: PALETTE.crimsonSoft, fontWeight: 800 }}>✕ ↓</span>
                <MaskMark variant="plum" size={50} />
              </div>
            </div>

            {/* Tie-break chain: Rank -> Hand numbers -> Hidden cards -> split */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "24px 36px",
                borderRadius: 16,
                border: `1.5px solid ${PALETTE.leaf}`,
                backgroundColor: "rgba(201,162,74,0.08)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <CardRow values={[9, 4]} width={52} gap={6} />
                <span style={{ fontFamily: FONTS.serif, fontSize: 34, color: PALETTE.gold, fontWeight: 700 }}>=</span>
                <CardRow values={[9, 4]} width={52} gap={6} />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <RankPatternBadge rank="pair" number={9} compact />
                <span style={{ color: PALETTE.leaf, fontSize: 24 }}>→</span>
                <CardRow values={[9, 4]} width={44} gap={4} />
                <span style={{ color: PALETTE.leaf, fontSize: 24 }}>→</span>
                <span style={{ fontFamily: FONTS.serif, fontSize: 32, fontWeight: 700, color: PALETTE.gold }}>÷ 2</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </BeatFade>
  );
}

/** Beat 5 (46-55s): Most Chips after 7 Deals wins, or rival at 0 unable to ante; equal Chips replays. */
function BeatWinAndReplay() {
  const frame = useCurrentFrame();
  const secondPhase = frame >= 145;

  return (
    <BeatFade durationInFrames={270} fadeOut={12}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <DealTrack current={7} total={7} />

        {!secondPhase ? (
          <div style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-around", flex: 1 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
              <MaskMark variant="gold" size={96} winner />
              <ChipBadge amount={77} size={42} tone="emerald" />
            </div>

            <span style={{ fontFamily: FONTS.serif, fontSize: 56, fontWeight: 700, color: PALETTE.gold }}>&gt;</span>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, opacity: 0.65 }}>
              <MaskMark variant="plum" size={84} />
              <ChipBadge amount={43} size={40} tone="plum" />
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", width: "100%", gap: 36, flex: 1, marginTop: 28, alignItems: "center" }}>
            {/* Rival at 0 unable to pay 1-Chip ante */}
            <div
              style={{
                flex: 1,
                height: "82%",
                borderRadius: 16,
                border: `2px solid ${PALETTE.emerald}`,
                backgroundColor: "rgba(29,154,107,0.08)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-around",
              }}
            >
              <MaskMark variant="gold" size={74} winner />
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                <ChipBadge amount={0} tone="red" />
                <span style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: PALETTE.crimsonSoft }}>0 &lt; 1 ✕</span>
              </div>
              <MaskMark variant="plum" size={62} />
            </div>

            {/* Tie at 60 = 60 -> Replay */}
            <div
              style={{
                flex: 0.9,
                height: "82%",
                borderRadius: 16,
                border: `2px solid ${PALETTE.leaf}`,
                backgroundColor: "rgba(201,162,74,0.08)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 20,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <ChipBadge amount={60} />
                <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.leaf }}>=</span>
                <ChipBadge amount={60} tone="plum" />
              </div>
              <span
                style={{
                  fontSize: 44,
                  color: PALETTE.paper,
                  transform: `rotate(${interpolate(frame, [150, 260], [0, -360])}deg)`,
                }}
              >
                ↺
              </span>
            </div>
          </div>
        )}
      </div>
    </BeatFade>
  );
}

/** 55s (1650 frames @ 30fps) language-neutral explainer for The Masked Hand. */
export function MaskedHandVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={330}>
          <BeatSetupAndHands />
        </Sequence>
        <Sequence from={330} durationInFrames={390}>
          <BeatAnteAndBetting />
        </Sequence>
        <Sequence from={720} durationInFrames={360}>
          <BeatAccusations />
        </Sequence>
        <Sequence from={1080} durationInFrames={300}>
          <BeatShowdownAndSplits />
        </Sequence>
        <Sequence from={1380} durationInFrames={270}>
          <BeatWinAndReplay />
        </Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
