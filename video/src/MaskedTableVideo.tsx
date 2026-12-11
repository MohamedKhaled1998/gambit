import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CardRow, ChipBadge, DealTrack, PotVessel, RaiseCapBar, RankPatternBadge, SealedAccusationBox } from "./components/MaskedCards";
import { BeatFade, MaskMark, MasqueradeStage, type MaskVariant } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

/** Progress bar toward Safe Target (e.g. 80). */
function TargetProgress({ chips, target, safe = false, out = false }: { chips: number; target: number; safe?: boolean; out?: boolean }) {
  const pct = safe ? 100 : out ? 0 : Math.max(0, Math.min(100, Math.round((chips / Math.max(1, target)) * 100)));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div
        style={{
          width: 112,
          height: 8,
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.1)",
          border: `1px solid ${safe ? PALETTE.emerald : "rgba(201,162,74,0.45)"}`,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            backgroundColor: safe ? PALETTE.emerald : PALETTE.gold,
          }}
        />
      </div>
      <span
        style={{
          fontFamily: FONTS.serif,
          fontSize: 16,
          fontWeight: 700,
          color: safe ? PALETTE.emerald : out ? PALETTE.crimsonSoft : PALETTE.paper,
        }}
      >
        {safe ? `${target} ★` : out ? "0 ✕" : `${chips}/${target}`}
      </span>
    </div>
  );
}

/** Beat 1 (0-11s): 3-6 seats, 60 Chips each, up to 10 Deals, Target = 60*N/(N-1). */
function BeatTableAndTarget() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });

  const targets = [
    { n: 3, target: 90 },
    { n: 4, target: 80 },
    { n: 5, target: 75 },
    { n: 6, target: 72 },
  ];

  const seats: Array<{ variant: MaskVariant; x: number; y: number }> = [
    { variant: "gold", x: 0, y: -155 },
    { variant: "plum", x: 320, y: 0 },
    { variant: "emerald", x: 0, y: 155 },
    { variant: "sapphire", x: -320, y: 0 },
  ];

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        {/* Top: 10-Deal track + 3-6 guest Target pills */}
        <div style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between" }}>
          <DealTrack current={1} total={10} />
          <div style={{ display: "flex", gap: 10 }}>
            {targets.map((t) => {
              const active = t.n === 4;
              return (
                <div
                  key={t.n}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 999,
                    border: `1.5px solid ${active ? PALETTE.emerald : "rgba(201,162,74,0.4)"}`,
                    backgroundColor: active ? "rgba(29,154,107,0.18)" : "rgba(255,255,255,0.03)",
                    fontFamily: FONTS.serif,
                    fontSize: 20,
                    fontWeight: 700,
                    color: active ? PALETTE.emerald : PALETTE.paper,
                  }}
                >
                  {t.n} → {t.target} ★
                </div>
              );
            })}
          </div>
        </div>

        {/* Center oval table with 4 seats */}
        <div style={{ position: "relative", width: 920, height: 470, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {/* Felt oval table */}
          <div
            style={{
              width: 520,
              height: 240,
              borderRadius: "50%",
              border: `2.5px solid ${PALETTE.leaf}`,
              background: "radial-gradient(circle at 50% 45%, rgba(29,154,107,0.18), rgba(18,18,26,0.92) 75%)",
              boxShadow: "0 0 40px rgba(0,0,0,0.6), inset 0 0 28px rgba(201,162,74,0.12)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              transform: `scale(${0.92 + 0.08 * enter})`,
            }}
          >
            <div style={{ fontFamily: FONTS.serif, fontSize: 24, color: PALETTE.leaf, fontWeight: 700 }}>
              60 × N ÷ (N − 1)
            </div>
            <div
              style={{
                padding: "8px 24px",
                borderRadius: 999,
                border: `2px solid ${PALETTE.emerald}`,
                backgroundColor: "rgba(29,154,107,0.2)",
                fontFamily: FONTS.serif,
                fontSize: 34,
                fontWeight: 700,
                color: PALETTE.emerald,
              }}
            >
              ★ 80
            </div>
          </div>

          {seats.map((s, idx) => {
            const op = interpolate(frame, [idx * 16, idx * 16 + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <div
                key={s.variant}
                style={{
                  position: "absolute",
                  transform: `translate(${s.x}px, ${s.y}px)`,
                  opacity: op,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 6,
                  padding: "10px 16px",
                  borderRadius: 14,
                  border: "1.5px solid rgba(201,162,74,0.45)",
                  backgroundColor: "rgba(18,18,26,0.94)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <MaskMark variant={s.variant} size={42} />
                  <ChipBadge amount={60} size={26} />
                </div>
                <TargetProgress chips={60} target={80} />
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 2 (11-24s): All ante 1, fixed cap = smallest stack, 2+2 Table cards, seat-order betting (min 1, min 2, 4 raises). */
function BeatTableBettingAndCap() {
  const frame = useCurrentFrame();
  const preAnte = frame < 40;
  const anteStep = frame >= 40 && frame < 70;
  const pass1Bet = frame >= 70 && frame < 195;
  const pass2 = frame >= 195;
  const activeSeat = preAnte || anteStep ? -1 : pass2 ? (frame < 290 ? 0 : 1) : frame < 115 ? 0 : frame < 155 ? 1 : 2;
  const pot = pass2 ? 46 : pass1Bet ? 22 : anteStep ? 4 : 0;

  // Strict 240-chip conservation (4 * 60) across every frame, continuous into Beat 3 & Beat 4.
  const seatData: Array<{ variant: MaskVariant; chips: number; isCap?: boolean; folded?: boolean }> = [
    { variant: "gold", chips: pass2 ? 45 : pass1Bet ? 53 : anteStep ? 59 : 60 },
    { variant: "plum", chips: pass2 ? 50 : pass1Bet ? 58 : anteStep ? 64 : 65 },
    { variant: "emerald", chips: pass2 ? 25 : pass1Bet ? 33 : anteStep ? 39 : 40, isCap: true },
    { variant: "sapphire", chips: preAnte ? 75 : 74, folded: frame >= 165 },
  ];

  return (
    <BeatFade durationInFrames={390}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        {/* 4 seats in seat order */}
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 16 }}>
          {seatData.map((s, idx) => (
            <div
              key={s.variant}
              style={{
                flex: 1,
                padding: "12px 14px",
                borderRadius: 14,
                border: s.isCap
                  ? `2px solid ${PALETTE.gold}`
                  : activeSeat === idx && !s.folded
                    ? `2px solid ${PALETTE.leaf}`
                    : "1.5px solid rgba(201,162,74,0.35)",
                backgroundColor: s.folded ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.04)",
                opacity: s.folded ? 0.45 : 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <MaskMark variant={s.variant} size={42} active={activeSeat === idx && !s.folded} />
                <ChipBadge amount={s.chips} size={26} tone={s.isCap ? "gold" : "plum"} delta={anteStep ? "−1" : undefined} />
              </div>
              {s.isCap && (
                <span style={{ fontFamily: FONTS.serif, fontSize: 18, fontWeight: 700, color: PALETTE.gold, opacity: preAnte ? 0.35 : 1 }}>
                  ↓ ≤ 39
                </span>
              )}
              {s.folded && <span style={{ fontSize: 20, color: PALETTE.crimsonSoft, fontWeight: 800 }}>↩ ✕</span>}
            </div>
          ))}
        </div>

        {/* Center stage: Pot + Cap pill + 2+2 Table cards */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <PotVessel amount={pot} />
            <div
              style={{
                padding: "10px 20px",
                borderRadius: 999,
                border: `2px solid ${PALETTE.gold}`,
                backgroundColor: "rgba(214,168,35,0.12)",
                fontFamily: FONTS.serif,
                fontSize: 24,
                fontWeight: 700,
                color: PALETTE.gold,
                opacity: preAnte ? 0.35 : 1,
              }}
            >
              ≤ 39
            </div>
            <div
              style={{
                padding: "10px 18px",
                borderRadius: 999,
                border: `1.5px solid ${PALETTE.leaf}`,
                fontFamily: FONTS.serif,
                fontSize: 24,
                fontWeight: 700,
                color: PALETTE.paper,
              }}
            >
              ↻  {pass2 ? "≥ 2" : "≥ 1"}
            </div>
          </div>

          <div style={{ display: "flex", gap: 16 }}>
            <CardRow values={[9, 6]} width={88} gap={14} flipStartFrame={70} frame={frame} />
            <CardRow
              values={pass2 ? [10, 4] : [null, null]}
              hidden={!pass2}
              width={88}
              gap={14}
              flipStartFrame={pass2 ? 195 : undefined}
              frame={frame}
            />
          </div>
        </div>

        {/* Raise pips & no checking */}
        <RaiseCapBar raisesLit={pass2 ? 2 : pass1Bet ? 1 : 0} compact />
      </div>
    </BeatFade>
  );
}

/** Beat 3 (24-35s): Sealed Accusations from everyone still in + Showdown to best unaccused Hand. */
function BeatTableAccusationsAndShowdown() {
  const frame = useCurrentFrame();
  const revealed = frame >= 105;
  const showdown = frame >= 185;

  const seats: Array<{
    variant: MaskVariant;
    cards: readonly number[];
    rank: "three-of-a-kind" | "straight" | "pair";
    num: number;
    accRank: "straight" | "pair";
    accNum: number;
    hit: boolean;
    accused: boolean;
  }> = [
    { variant: "gold", cards: [9, 9], rank: "three-of-a-kind", num: 9, accRank: "straight", accNum: 10, hit: true, accused: false },
    { variant: "plum", cards: [7, 8], rank: "straight", num: 10, accRank: "pair", accNum: 10, hit: true, accused: true },
    { variant: "emerald", cards: [10, 2], rank: "pair", num: 10, accRank: "straight", accNum: 9, hit: false, accused: true },
  ];

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <PotVessel amount={46} highlight={showdown} />
          <div style={{ display: "flex", alignItems: "center", gap: 8, opacity: 0.45 }}>
            <MaskMark variant="sapphire" size={30} />
            <span style={{ color: PALETTE.crimsonSoft, fontWeight: 800, fontSize: 20 }}>↩ ✕</span>
          </div>
        </div>

        <div style={{ display: "flex", width: "100%", gap: 24, flex: 1, marginTop: 20, marginBottom: 12 }}>
          {seats.map((s) => {
            const won = showdown && !s.accused;
            const dropped = revealed && s.accused;
            return (
              <div
                key={s.variant}
                style={{
                  flex: 1,
                  borderRadius: 16,
                  border: won
                    ? `2.5px solid ${PALETTE.emerald}`
                    : dropped
                      ? `1.5px solid ${PALETTE.red}`
                      : `1.5px solid ${PALETTE.leaf}`,
                  backgroundColor: won
                    ? "rgba(29,154,107,0.12)"
                    : dropped
                      ? "rgba(200,53,44,0.08)"
                      : "rgba(255,255,255,0.03)",
                  padding: "20px 18px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "space-between",
                  transform: dropped ? "translateY(18px)" : undefined,
                  opacity: dropped && showdown ? 0.72 : 1,
                }}
              >
                <MaskMark variant={s.variant} size={56} winner={won} />

                {/* Sealed -> Revealed Accusation */}
                {!revealed ? (
                  <SealedAccusationBox rank={s.accRank} number={s.accNum} compact />
                ) : (
                  <RankPatternBadge rank={s.accRank} number={s.accNum} hit={s.hit} compact />
                )}

                {/* Hand cards */}
                <CardRow
                  values={s.cards}
                  hidden={!showdown}
                  width={68}
                  gap={10}
                  highlights={won ? new Set([0, 1]) : undefined}
                  accused={dropped}
                  flipStartFrame={showdown ? 185 : undefined}
                  frame={frame}
                />

                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <RankPatternBadge rank={s.rank} number={s.num} hit={dropped ? true : undefined} compact />
                  {won && <ChipBadge amount={91} delta="+46" tone="emerald" size={28} />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (35-47s): Reach Target -> Safe (80) + Gift split in seat order; 0 Chips -> Out; Leaver's Chips -> Gift. */
function BeatSafeGiftAndOut() {
  const frame = useCurrentFrame();
  const giftFlow = frame >= 100;
  const bottomPhase = frame >= 205;

  return (
    <BeatFade durationInFrames={360}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", gap: 20 }}>
        {/* Top panel: Safe (91 -> 80 ★ + 11 Gift split +4, +4, +3 in seat order) */}
        <div
          style={{
            flex: 1.25,
            borderRadius: 16,
            border: `2px solid ${PALETTE.emerald}`,
            backgroundColor: "rgba(29,154,107,0.08)",
            padding: "22px 30px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          {/* Safe guest */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <MaskMark variant="gold" size={68} winner />
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <ChipBadge amount={91} tone="emerald" />
              <span style={{ fontFamily: FONTS.serif, fontSize: 26, fontWeight: 700, color: PALETTE.emerald }}>≥ 80</span>
            </div>
            <div
              style={{
                padding: "6px 18px",
                borderRadius: 999,
                backgroundColor: PALETTE.emerald,
                color: "#ffffff",
                fontFamily: FONTS.serif,
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              ★ 80
            </div>
          </div>

          {/* Gift arrow: 91 - 80 = 11 -> 4 + 4 + 3 in seat order */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <ChipBadge amount={11} label="91 − 80 = 11" size={28} tone="gold" />
            <span style={{ fontSize: 34, color: PALETTE.gold, fontWeight: 800 }}>→</span>
            <span style={{ fontFamily: FONTS.serif, fontSize: 22, fontWeight: 700, color: PALETTE.paper }}>
              11 ÷ 3 → 4 · 4 · 3
            </span>
          </div>

          {/* Remaining 3 seats receiving Gift in seat order */}
          <div style={{ display: "flex", gap: 18 }}>
            {[
              { variant: "plum" as const, before: 50, add: "+4", after: 54 },
              { variant: "emerald" as const, before: 25, add: "+4", after: 29 },
              { variant: "sapphire" as const, before: 74, add: "+3", after: 77 },
            ].map((seat) => (
              <div
                key={seat.variant}
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: `1.5px solid ${giftFlow ? PALETTE.gold : "rgba(201,162,74,0.35)"}`,
                  backgroundColor: "rgba(18,18,26,0.86)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <MaskMark variant={seat.variant} size={46} />
                <ChipBadge amount={giftFlow ? seat.after : seat.before} size={26} delta={giftFlow ? seat.add : undefined} />
              </div>
            ))}
          </div>
        </div>

        {/* Bottom row: 0 Chips = Out (no comeback) + Leaver's Chips = Gift */}
        <div style={{ flex: 0.8, display: "flex", gap: 28, opacity: bottomPhase ? 1 : 0.4 }}>
          <div
            style={{
              flex: 1,
              borderRadius: 16,
              border: `1.5px solid ${PALETTE.red}`,
              backgroundColor: "rgba(200,53,44,0.08)",
              padding: "16px 26px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-around",
            }}
          >
            <div style={{ opacity: 0.5 }}>
              <MaskMark variant="sapphire" size={54} />
            </div>
            <ChipBadge amount={0} tone="red" />
            <span style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.crimsonSoft }}>0 &lt; 1 → ✕</span>
          </div>

          <div
            style={{
              flex: 1,
              borderRadius: 16,
              border: `1.5px solid ${PALETTE.leaf}`,
              backgroundColor: "rgba(201,162,74,0.07)",
              padding: "16px 26px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-around",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, opacity: 0.55 }}>
              <MaskMark variant="red" size={50} />
              <span style={{ fontSize: 26, color: PALETTE.crimsonSoft }}>↪</span>
            </div>
            <ChipBadge amount={24} />
            <span style={{ fontFamily: FONTS.serif, fontSize: 26, fontWeight: 700, color: PALETTE.gold }}>→ ÷ 2 (+12)</span>
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

type RankingTone = "emerald" | "gold" | "red" | "muted";

const RANKING_TONE_STYLE: Record<RankingTone, { border: string; bg: string; text: string }> = {
  emerald: { border: PALETTE.emerald, bg: "rgba(29,154,107,0.12)", text: PALETTE.emerald },
  gold: { border: PALETTE.leaf, bg: "rgba(201,162,74,0.08)", text: PALETTE.gold },
  red: { border: PALETTE.red, bg: "rgba(200,53,44,0.08)", text: PALETTE.crimsonSoft },
  muted: { border: "rgba(255,255,255,0.22)", bg: "rgba(255,255,255,0.02)", text: "rgba(239,230,210,0.5)" },
};

/** Beat 5 (47-56s): Ends at <=1 table guest or 10 Deals; Final Ranking order (Safe -> Table -> Out -> Leavers). */
function BeatFinalRanking() {
  const frame = useCurrentFrame();

  // Consistent 4-guest table (Target 80, 4 * 60 = 240 total Chips: 80 + 80 + 52 + 28 = 240).
  const ranks: Array<{ place: number; variant: MaskVariant; badge: string; tone: RankingTone }> = [
    { place: 1, variant: "gold", badge: "★ 80  (#1)", tone: "emerald" },
    { place: 2, variant: "emerald", badge: "★ 80  (#2)", tone: "emerald" },
    { place: 3, variant: "plum", badge: "52", tone: "gold" },
    { place: 4, variant: "sapphire", badge: "28", tone: "gold" },
  ];

  const orderTiers: Array<{ glyph: string; tone: RankingTone }> = [
    { glyph: "★", tone: "emerald" },
    { glyph: "●", tone: "gold" },
    { glyph: "0 ✕ (↑)", tone: "red" },
    { glyph: "↪ ✕", tone: "muted" },
  ];

  return (
    <BeatFade durationInFrames={270} fadeOut={12}>
      <div style={{ display: "flex", width: "100%", height: "100%", gap: 36, alignItems: "center" }}>
        {/* Left: End conditions (<=1 at table or 10 Deals, no replay) */}
        <div style={{ flex: 0.72, display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
          <DealTrack current={10} total={10} />
          <div
            style={{
              width: "100%",
              padding: "24px 22px",
              borderRadius: 16,
              border: `1.5px solid ${PALETTE.leaf}`,
              backgroundColor: "rgba(255,255,255,0.03)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 18,
            }}
          >
            <div style={{ fontFamily: FONTS.serif, fontSize: 38, fontWeight: 700, color: PALETTE.paper }}>≤ 1  |  10</div>
            <div style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.crimsonSoft }}>↺ ✕</div>
          </div>
        </div>

        {/* Right: Ordered 4-Guest Final Ranking + 4-tier priority legend */}
        <div style={{ flex: 1.28, display: "flex", flexDirection: "column", gap: 14 }}>
          {ranks.map((r, i) => {
            const op = interpolate(frame, [i * 18, i * 18 + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const style = RANKING_TONE_STYLE[r.tone];
            return (
              <div
                key={r.place}
                style={{
                  opacity: op,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 26px",
                  borderRadius: 14,
                  border: `1.5px solid ${style.border}`,
                  backgroundColor: style.bg,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                  <span style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.leaf, minWidth: 42 }}>
                    #{r.place}
                  </span>
                  <MaskMark variant={r.variant} size={46} winner={r.place === 1} />
                </div>
                <span style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: style.text }}>
                  {r.badge}
                </span>
              </div>
            );
          })}

          {/* 4-tier Final Ranking order: Safe > Table > Out (last out highest) > Leavers */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 6 }}>
            {orderTiers.map((tier, idx) => {
              const style = RANKING_TONE_STYLE[tier.tone];
              return (
                <div key={tier.glyph} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {idx > 0 && <span style={{ fontFamily: FONTS.serif, fontSize: 22, fontWeight: 700, color: PALETTE.leaf }}>&gt;</span>}
                  <div
                    style={{
                      padding: "6px 14px",
                      borderRadius: 999,
                      border: `1.5px solid ${style.border}`,
                      backgroundColor: style.bg,
                      fontFamily: FONTS.serif,
                      fontSize: 20,
                      fontWeight: 700,
                      color: style.text,
                    }}
                  >
                    {tier.glyph}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** 56s (1680 frames @ 30fps) language-neutral explainer for The Masked Table. */
export function MaskedTableVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={330}>
          <BeatTableAndTarget />
        </Sequence>
        <Sequence from={330} durationInFrames={390}>
          <BeatTableBettingAndCap />
        </Sequence>
        <Sequence from={720} durationInFrames={330}>
          <BeatTableAccusationsAndShowdown />
        </Sequence>
        <Sequence from={1050} durationInFrames={360}>
          <BeatSafeGiftAndOut />
        </Sequence>
        <Sequence from={1410} durationInFrames={270}>
          <BeatFinalRanking />
        </Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
