import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BeatFade, LockGlyph, MaskMark, MasqueradeStage, TimerBadge, type MaskVariant } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

/** Format milliseconds as m:ss.t (matching client candleText). */
export function formatCandle(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const s = Math.floor(tenths / 10);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${tenths % 10}`;
}

/** Sculpted wax taper Candle in a gold saucer matching src/client/vigil.tsx. */
export function CandleArt({
  ratio,
  burning = false,
  primed = false,
  flicker = 0,
  height = 170,
}: {
  ratio: number;
  burning?: boolean;
  primed?: boolean;
  flicker?: number;
  height?: number;
}) {
  const maxH = 74;
  const minH = 10;
  const waxH = minH + (maxH - minH) * Math.max(0, Math.min(1, ratio));
  const baseY = 122;
  const topY = baseY - waxH;
  const wickTop = topY - 7;
  const scaleX = 1 + Math.sin(flicker) * 0.05;
  const scaleY = 1 + Math.cos(flicker * 1.3) * 0.07;

  return (
    <svg width={Math.round(height * 0.86)} height={height} viewBox="0 0 120 140">
      <defs>
        <radialGradient id="v-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd77a" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#c9a24a" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#c9a24a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="v-wax" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#cfc4ab" />
          <stop offset="45%" stopColor="#f5ecd8" />
          <stop offset="100%" stopColor="#bfb296" />
        </linearGradient>
      </defs>
      {burning && <circle cx="60" cy={wickTop - 10} r="44" fill="url(#v-halo)" />}
      {primed && !burning && <circle cx="60" cy={wickTop - 2} r="18" fill="url(#v-halo)" opacity="0.65" />}
      {!burning && !primed && (
        <path
          d={`M60 ${wickTop - 2} C56 ${wickTop - 10}, 65 ${wickTop - 16}, 59 ${wickTop - 24}`}
          fill="none"
          stroke="rgba(239,230,210,0.3)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
      <rect x="46" y={topY} width="28" height={waxH} rx="3" fill="url(#v-wax)" stroke="rgba(201,162,74,0.35)" strokeWidth="0.8" />
      <ellipse cx="60" cy={topY} rx="14" ry="3.2" fill="#efe6d2" stroke="rgba(201,162,74,0.55)" strokeWidth="0.7" />
      <line x1="60" y1={topY} x2="60" y2={wickTop} stroke="#322820" strokeWidth="2.2" strokeLinecap="round" />
      {primed && !burning && <circle cx="60" cy={wickTop} r="2.8" fill="#f7b955" />}
      {burning && (
        <g transform={`translate(60 ${wickTop}) scale(${scaleX} ${scaleY}) translate(-60 ${-wickTop})`}>
          <path
            d={`M60 ${wickTop - 24} C68 ${wickTop - 13}, 67 ${wickTop - 2}, 60 ${wickTop} C53 ${wickTop - 2}, 52 ${wickTop - 13}, 60 ${wickTop - 24} Z`}
            fill="#f7b955"
          />
          <path
            d={`M60 ${wickTop - 15} C64 ${wickTop - 9}, 64 ${wickTop - 2}, 60 ${wickTop - 1} C56 ${wickTop - 2}, 56 ${wickTop - 9}, 60 ${wickTop - 15} Z`}
            fill="#fff4cf"
          />
        </g>
      )}
      <ellipse cx="60" cy={baseY + 2} rx="28" ry="5" fill="#1d1a24" stroke={PALETTE.leaf} strokeWidth="1.3" />
      <path d={`M32 ${baseY + 2} Q60 ${baseY + 11} 88 ${baseY + 2}`} fill="none" stroke="rgba(201,162,74,0.55)" strokeWidth="1.4" />
    </svg>
  );
}

export type LotState = "gold" | "plum" | "void" | "now" | "future";

export function LotDiamondTrack({ states }: { states: readonly LotState[] }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      {states.map((st, idx) => {
        const n = idx + 1;
        const bg =
          st === "gold"
            ? PALETTE.leaf
            : st === "plum"
              ? PALETTE.plum
              : st === "void"
                ? "rgba(255,255,255,0.08)"
                : "transparent";
        const border =
          st === "gold" || st === "now"
            ? PALETTE.leaf
            : st === "plum"
              ? PALETTE.plumBorder
              : "rgba(201,162,74,0.35)";
        const fg = st === "gold" ? PALETTE.ink : st === "now" ? PALETTE.leaf : PALETTE.paper;
        return (
          <div
            key={n}
            style={{
              width: 30,
              height: 30,
              transform: "rotate(45deg)",
              borderRadius: 4,
              border: st === "now" ? `2.5px solid ${border}` : `1.5px solid ${border}`,
              backgroundColor: bg,
              opacity: st === "future" ? 0.45 : 1,
              boxShadow: st === "now" ? "0 0 14px rgba(201,162,74,0.55)" : "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <span style={{ transform: "rotate(-45deg)", fontFamily: FONTS.serif, fontSize: 14, fontWeight: 700, color: fg }}>
              {st === "void" ? "×" : n}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Beat 1 (0-10s): Hidden 3:00 (180 s) Candle per guest + 9 Lots for 9 Favours (first to 5). */
function BeatHiddenCandles() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const entrance = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const trackStates: LotState[] = ["now", "future", "future", "future", "future", "future", "future", "future", "future"];

  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        {/* Header: Masks, 5-Favour pips, 9-Lot track */}
        <div style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-between", paddingInline: 16 }}>
          <MaskMark variant="gold" size={64} active pips={0} totalPips={5} />
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
            <LotDiamondTrack states={trackStates} />
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span style={{ fontFamily: FONTS.serif, fontSize: 22, color: PALETTE.leaf, fontWeight: 700 }}>9 ◆</span>
              <span style={{ color: "rgba(239,230,210,0.45)", fontSize: 20 }}>·</span>
              <span style={{ fontFamily: FONTS.serif, fontSize: 22, color: PALETTE.paper, fontWeight: 700 }}>5 ◆ ★</span>
            </div>
          </div>
          <MaskMark variant="plum" size={64} pips={0} totalPips={5} />
        </div>

        {/* Own visible Candle vs Rival's veiled Candle */}
        <div style={{ display: "flex", width: "100%", gap: 36, alignItems: "stretch", flex: 1, marginTop: 26, marginBottom: 14 }}>
          {/* Own Candle: 3:00 / 180 s */}
          <div
            style={{
              flex: 1,
              borderRadius: 16,
              border: `2px solid ${PALETTE.leaf}`,
              backgroundColor: "rgba(201,162,74,0.06)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
              transform: `scale(${0.92 + 0.08 * entrance})`,
            }}
          >
            <CandleArt ratio={1} primed flicker={frame * 0.15} height={190} />
            <div style={{ fontFamily: FONTS.serif, fontSize: 54, fontWeight: 700, color: PALETTE.paper, lineHeight: 1 }}>3:00.0</div>
            <div style={{ width: 280, height: 10, borderRadius: 999, border: `1px solid ${PALETTE.leaf}`, overflow: "hidden" }}>
              <div style={{ width: "100%", height: "100%", backgroundColor: PALETTE.leaf }} />
            </div>
            <div style={{ fontFamily: FONTS.serif, fontSize: 22, color: PALETTE.leaf, fontWeight: 600 }}>180 s</div>
          </div>

          {/* Rival Candle: masked */}
          <div
            style={{
              flex: 1,
              borderRadius: 16,
              border: "1.5px dashed rgba(201,162,74,0.4)",
              backgroundColor: PALETTE.hiddenTile,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 20,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <LockGlyph size={44} color={PALETTE.leaf} />
              <span style={{ fontFamily: FONTS.serif, fontSize: 64, fontWeight: 700, color: PALETTE.leaf }}>?</span>
            </div>
            <div style={{ fontFamily: FONTS.serif, fontSize: 54, fontWeight: 700, color: "rgba(239,230,210,0.45)", lineHeight: 1 }}>?:??.?</div>
            <div style={{ width: 280, height: 10, borderRadius: 999, border: "1.5px dashed rgba(201,162,74,0.35)" }} />
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 2 (10-21s): 5s Lot countdown -> Hold at 0 to enter vs Stay off / release to sit out free. */
export function BeatCountdownAndSitOut() {
  const frame = useCurrentFrame();
  // Countdown runs frames 0..240 (5 -> 1 -> 0)
  const countdownSec = Math.max(0, 5 - Math.floor(frame / 48));
  const progress = Math.min(1, frame / 240);
  const finished = frame >= 240;

  // Left side presses at frame 55 and holds through 0 -> enters burning!
  const leftHolding = frame >= 55;
  // Right side presses at frame 45, releases at frame 155 during countdown -> sits out free!
  const rightHolding = frame >= 45 && frame < 155;
  const rightReleasedEarly = frame >= 155;

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <TimerBadge label={`${countdownSec}`} progress={progress} urgent={countdownSec <= 1 && !finished} />

        <div style={{ display: "flex", width: "100%", gap: 36, flex: 1, marginTop: 22 }}>
          {/* Hold through countdown -> enter Lot */}
          <div
            style={{
              flex: 1,
              borderRadius: 16,
              border: `2px solid ${finished ? PALETTE.emerald : leftHolding ? PALETTE.leaf : "rgba(201,162,74,0.35)"}`,
              backgroundColor: finished ? "rgba(29,154,107,0.1)" : "rgba(255,255,255,0.03)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "26px 24px",
            }}
          >
            <CandleArt ratio={1} primed={leftHolding && !finished} burning={finished} flicker={frame * 0.22} height={175} />

            {/* Pedestal Hold button */}
            <div
              style={{
                width: 240,
                height: 70,
                borderRadius: 12,
                border: `2px solid ${finished ? PALETTE.gold : PALETTE.leaf}`,
                backgroundColor: finished ? PALETTE.gold : leftHolding ? "rgba(201,162,74,0.2)" : "rgba(255,255,255,0.05)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                boxShadow: leftHolding ? "0 0 22px rgba(201,162,74,0.4)" : "none",
              }}
            >
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  border: `3px solid ${finished ? PALETTE.ink : PALETTE.leaf}`,
                  backgroundColor: leftHolding ? (finished ? PALETTE.ink : PALETTE.leaf) : "transparent",
                }}
              />
              <span style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: finished ? PALETTE.ink : PALETTE.paper }}>
                {finished ? "✓" : leftHolding ? "●" : "○"}
              </span>
            </div>

            <div style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: finished ? PALETTE.emerald : PALETTE.leaf }}>
              {finished ? "✓  3:00.0" : "3:00.0"}
            </div>
          </div>

          {/* Release before 0 (or never press) -> Sit out free (0.0 s) */}
          <div
            style={{
              flex: 1,
              borderRadius: 16,
              border: `2px dashed ${rightReleasedEarly ? "rgba(239,230,210,0.4)" : "rgba(201,162,74,0.35)"}`,
              backgroundColor: "rgba(255,255,255,0.02)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "26px 24px",
              opacity: finished ? 0.72 : 1,
            }}
          >
            <CandleArt ratio={1} primed={rightHolding} flicker={frame * 0.2} height={175} />

            <div
              style={{
                width: 240,
                height: 70,
                borderRadius: 12,
                border: `2px dashed ${rightHolding ? PALETTE.leaf : "rgba(239,230,210,0.35)"}`,
                backgroundColor: rightHolding ? "rgba(201,162,74,0.16)" : "transparent",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
              }}
            >
              <span style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: rightReleasedEarly ? PALETTE.paper : PALETTE.leaf }}>
                {rightReleasedEarly ? "↗ —" : rightHolding ? "●" : "○"}
              </span>
            </div>

            <div style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: PALETTE.paper }}>
              {rightReleasedEarly ? "−0.0 s  ·  3:00.0" : "3:00.0"}
            </div>
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 3 (21-32s): Burning after countdown, 0.5 s Bid rounding, release locks Lot, rival hidden. */
export function BeatBurningAndHalfSecond({ hidden = ["plum"] }: { /** The other guests, every one veiled: one rival in a Duel, the table in a Salon. */ hidden?: MaskVariant[] }) {
  const frame = useCurrentFrame();
  const releaseFrame = 225;
  const burning = frame < releaseFrame;

  const startMs = 180_000;
  const maxBurnMs = 8_300;
  const burnedMs = burning
    ? interpolate(frame, [0, releaseFrame], [0, maxBurnMs], { extrapolateRight: "clamp" })
    : maxBurnMs;
  const candleLeftMs = startMs - burnedMs;
  const bidRoundedSec = Math.floor(burnedMs / 500) * 0.5;

  return (
    <BeatFade durationInFrames={330}>
      <div style={{ display: "flex", width: "100%", height: "100%", gap: 36, alignItems: "stretch" }}>
        {/* Left: Active burning -> Release locks Lot */}
        <div
          style={{
            flex: 1.2,
            borderRadius: 16,
            border: `2px solid ${burning ? PALETTE.gold : "rgba(201,162,74,0.45)"}`,
            backgroundColor: burning ? "rgba(247,185,85,0.08)" : "rgba(255,255,255,0.03)",
            padding: "28px 32px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18, width: "100%", justifyContent: "space-between" }}>
            <MaskMark variant="gold" size={56} active={burning} />
            <div
              style={{
                padding: "8px 18px",
                borderRadius: 999,
                border: `1.5px solid ${burning ? PALETTE.gold : PALETTE.crimsonSoft}`,
                backgroundColor: "rgba(18,18,26,0.92)",
                fontFamily: FONTS.serif,
                fontSize: 28,
                fontWeight: 700,
                color: burning ? PALETTE.gold : PALETTE.crimsonSoft,
              }}
            >
              {(burnedMs / 1000).toFixed(1)} s → {bidRoundedSec.toFixed(1)} s
            </div>
          </div>

          <CandleArt ratio={candleLeftMs / startMs} burning={burning} flicker={frame * 0.25} height={195} />

          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <div style={{ fontFamily: FONTS.serif, fontSize: 52, fontWeight: 700, color: PALETTE.paper, lineHeight: 1 }}>
              {formatCandle(candleLeftMs)}
            </div>
            <div style={{ width: 340, height: 10, borderRadius: 999, border: `1px solid ${PALETTE.leaf}`, overflow: "hidden" }}>
              <div style={{ width: `${(candleLeftMs / startMs) * 100}%`, height: "100%", backgroundColor: burning ? PALETTE.gold : PALETTE.leaf }} />
            </div>
          </div>

          {/* Lock badge once released: cannot re-press this Lot */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "10px 24px",
              borderRadius: 10,
              border: `1.5px solid ${burning ? PALETTE.gold : PALETTE.crimsonSoft}`,
              backgroundColor: burning ? PALETTE.gold : "rgba(200,53,44,0.16)",
              color: burning ? PALETTE.ink : PALETTE.crimsonSoft,
              fontFamily: FONTS.serif,
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            {burning ? (
              <span>● → 0.5 s</span>
            ) : (
              <>
                <LockGlyph size={24} color={PALETTE.crimsonSoft} />
                <span>✕  −8.3 s</span>
              </>
            )}
          </div>
        </div>

        {/* Right: Rival completely hidden throughout */}
        <div
          style={{
            flex: 0.85,
            borderRadius: 16,
            border: "1.5px dashed rgba(201,162,74,0.38)",
            backgroundColor: PALETTE.hiddenTile,
            padding: "28px 24px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", gap: 10 }}>
            {hidden.map((v) => <MaskMark key={v} variant={v} size={hidden.length > 1 ? 40 : 56} />)}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            <LockGlyph size={54} color={PALETTE.leaf} />
            <span style={{ fontFamily: FONTS.serif, fontSize: 72, fontWeight: 700, color: PALETTE.leaf }}>?</span>
          </div>
          <div style={{ fontFamily: FONTS.serif, fontSize: 38, color: "rgba(239,230,210,0.4)" }}>?:??.?</div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (32-42s): Higher Bid wins Favour (both pay), equal Bids void (= X, both pay), 0.0 s beats sit-out. */
function BeatOutcomes() {
  const frame = useCurrentFrame();

  const rows: Array<{
    delay: number;
    leftBid: string;
    rightBid: string;
    leftPay: string;
    rightPay: string;
    outcome: "gold" | "void";
    centerGlyph: string;
  }> = [
    { delay: 0, leftBid: "12.0 s", rightBid: "8.0 s", leftPay: "−12.0 s", rightPay: "−8.0 s", outcome: "gold", centerGlyph: ">" },
    { delay: 85, leftBid: "5.0 s", rightBid: "5.0 s", leftPay: "−5.0 s", rightPay: "−5.0 s", outcome: "void", centerGlyph: "= ✕" },
    { delay: 170, leftBid: "0.0 s", rightBid: "—", leftPay: "−0.0 s", rightPay: "0 s", outcome: "gold", centerGlyph: ">" },
  ];

  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", gap: 18 }}>
        {/* Rounding reminder pill */}
        <div style={{ display: "flex", justifyContent: "center" }}>
          <div
            style={{
              padding: "8px 24px",
              borderRadius: 999,
              border: `1.5px solid ${PALETTE.leaf}`,
              backgroundColor: "rgba(201,162,74,0.12)",
              fontFamily: FONTS.serif,
              fontSize: 26,
              fontWeight: 700,
              color: PALETTE.leaf,
            }}
          >
            8.4 s → 8.0 s  (0.5 s)
          </div>
        </div>

        {/* 3 comparison cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1, justifyContent: "center" }}>
          {rows.map((r, i) => {
            const op = interpolate(frame, [r.delay, r.delay + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <div
                key={i}
                style={{
                  opacity: op,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "18px 34px",
                  borderRadius: 14,
                  border: `1.5px solid ${r.outcome === "gold" ? PALETTE.leaf : "rgba(228,106,94,0.55)"}`,
                  backgroundColor: r.outcome === "gold" ? "rgba(201,162,74,0.08)" : "rgba(200,53,44,0.08)",
                }}
              >
                {/* Gold bid & cost */}
                <div style={{ display: "flex", alignItems: "center", gap: 20, minWidth: 320 }}>
                  <MaskMark variant="gold" size={48} winner={r.outcome === "gold"} />
                  <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.paper }}>{r.leftBid}</span>
                    <span style={{ fontFamily: FONTS.sans, fontSize: 18, fontWeight: 600, color: PALETTE.crimsonSoft }}>{r.leftPay}</span>
                  </div>
                </div>

                {/* Center operator + Favour badge */}
                <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                  <span
                    style={{
                      fontFamily: FONTS.serif,
                      fontSize: 38,
                      fontWeight: 700,
                      color: r.outcome === "void" ? PALETTE.crimsonSoft : PALETTE.gold,
                    }}
                  >
                    {r.centerGlyph}
                  </span>
                  <div
                    style={{
                      padding: "8px 18px",
                      borderRadius: 999,
                      border: `1.5px solid ${r.outcome === "gold" ? PALETTE.gold : PALETTE.crimsonSoft}`,
                      backgroundColor: r.outcome === "gold" ? "rgba(214,168,35,0.2)" : "rgba(200,53,44,0.2)",
                      fontFamily: FONTS.serif,
                      fontSize: 26,
                      fontWeight: 700,
                      color: r.outcome === "gold" ? PALETTE.gold : PALETTE.crimsonSoft,
                    }}
                  >
                    {r.outcome === "gold" ? "+1 ◆" : "0 ◆"}
                  </div>
                </div>

                {/* Plum bid & cost */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 20, minWidth: 320 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                    <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.paper }}>{r.rightBid}</span>
                    <span style={{ fontFamily: FONTS.sans, fontSize: 18, fontWeight: 600, color: r.rightPay === "0 s" ? PALETTE.emerald : PALETTE.crimsonSoft }}>
                      {r.rightPay}
                    </span>
                  </div>
                  <MaskMark variant="plum" size={48} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 5 (42-50s): First to 5 Favours wins early, or most after 9 Lots (tie-break: more Candle left). */
function BeatWinningAndTieBreak() {
  const frame = useCurrentFrame();
  const tieBreakPhase = frame >= 115;

  const earlyWinTrack: LotState[] = ["gold", "plum", "gold", "gold", "gold", "gold", "future", "future", "future"];
  const tieTrack: LotState[] = ["gold", "plum", "gold", "void", "plum", "gold", "plum", "gold", "plum"];

  return (
    <BeatFade durationInFrames={240} fadeOut={12}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center" }}>
        <LotDiamondTrack states={tieBreakPhase ? tieTrack : earlyWinTrack} />

        {!tieBreakPhase ? (
          <div style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-around", flex: 1 }}>
            <MaskMark variant="gold" size={96} winner pips={5} totalPips={5} />
            <div
              style={{
                padding: "16px 34px",
                borderRadius: 16,
                border: `2px solid ${PALETTE.gold}`,
                backgroundColor: "rgba(214,168,35,0.14)",
                display: "flex",
                alignItems: "center",
                gap: 20,
              }}
            >
              <span style={{ fontFamily: FONTS.serif, fontSize: 48, fontWeight: 700, color: PALETTE.gold }}>5 ◆</span>
              <span style={{ fontSize: 38, color: PALETTE.emerald, fontWeight: 800 }}>★</span>
            </div>
            <MaskMark variant="plum" size={82} pips={1} totalPips={5} />
          </div>
        ) : (
          <div style={{ display: "flex", width: "100%", alignItems: "center", justifyContent: "space-around", flex: 1 }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
              <MaskMark variant="gold" size={82} winner pips={4} totalPips={5} />
              <div
                style={{
                  padding: "12px 26px",
                  borderRadius: 12,
                  border: `2px solid ${PALETTE.gold}`,
                  backgroundColor: "rgba(214,168,35,0.14)",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <CandleArt ratio={0.42} height={70} />
                <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.gold }}>1:14.0</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
              <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.paper }}>4 ◆ = 4 ◆</span>
              <span style={{ fontFamily: FONTS.serif, fontSize: 44, fontWeight: 700, color: PALETTE.gold }}>&gt;</span>
              <span style={{ fontSize: 24, color: "rgba(239,230,210,0.55)" }}>= → ↺</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, opacity: 0.72 }}>
              <MaskMark variant="plum" size={82} pips={4} totalPips={5} />
              <div
                style={{
                  padding: "12px 26px",
                  borderRadius: 12,
                  border: "1.5px solid rgba(201,162,74,0.35)",
                  backgroundColor: "rgba(255,255,255,0.03)",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <CandleArt ratio={0.23} height={70} />
                <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.paper }}>0:42.5</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </BeatFade>
  );
}

/** 50s (1500 frames @ 30fps) language-neutral explainer for The Vigil. */
export function VigilVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={300}>
          <BeatHiddenCandles />
        </Sequence>
        <Sequence from={300} durationInFrames={330}>
          <BeatCountdownAndSitOut />
        </Sequence>
        <Sequence from={630} durationInFrames={330}>
          <BeatBurningAndHalfSecond />
        </Sequence>
        <Sequence from={960} durationInFrames={300}>
          <BeatOutcomes />
        </Sequence>
        <Sequence from={1260} durationInFrames={240}>
          <BeatWinningAndTieBreak />
        </Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
