import { interpolate } from "remotion";
import { FONTS, PALETTE } from "../theme";
import { LockGlyph } from "./Stage";

/** A card's number as read: a true minus sign, not a hyphen, for the -1. */
const signed = (n: number): string => (n < 0 ? "\u2212" + -n : String(n));

export type HandRankId =
  | "four-of-a-kind"
  | "full-house"
  | "straight"
  | "three-of-a-kind"
  | "two-pair"
  | "pair"
  | "high-card";

/** Language-neutral pattern glyph for each of the 7 Hand ranks, strongest first. */
export const RANK_GLYPHS: Record<HandRankId, { badge: string; pips: readonly number[] }> = {
  "four-of-a-kind": { badge: "4×", pips: [1, 1, 1, 1, 0] },
  "full-house": { badge: "3+2", pips: [1, 1, 1, 2, 2] },
  straight: { badge: "5→", pips: [1, 2, 3, 4, 5] },
  "three-of-a-kind": { badge: "3×", pips: [1, 1, 1, 0, 0] },
  "two-pair": { badge: "2+2", pips: [1, 1, 2, 2, 0] },
  pair: { badge: "2×", pips: [1, 1, 0, 0, 0] },
  "high-card": { badge: "1↑", pips: [1, 0, 0, 0, 0] },
};

/** Masquerade playing card (1-10, no suits): warm paper stock face-up, plum/gold hatch face-down. */
export function PlayingCard({
  value,
  hidden = false,
  width = 64,
  highlight = false,
  accused = false,
  dim = false,
  flipProgress = 1,
}: {
  value?: number;
  hidden?: boolean;
  width?: number;
  highlight?: boolean;
  accused?: boolean;
  dim?: boolean;
  flipProgress?: number;
}) {
  const height = Math.round(width * 1.38);
  /** The Brim's -1 has a face of its own: light ink on a dark card, a large minus sign and a downward chevron in the other corners. */
  const neg = value !== undefined && value < 0;
  const clampedFlip = Math.max(0, Math.min(1, flipProgress));
  const showBack = hidden || clampedFlip < 0.5;
  const scaleX = clampedFlip < 1 ? Math.max(0.06, Math.abs(Math.cos(clampedFlip * Math.PI))) : 1;

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: Math.max(5, Math.round(width * 0.11)),
        background: showBack
          ? "repeating-linear-gradient(45deg, #3a2240, #3a2240 5px, #26162c 5px, #26162c 10px)"
          : neg
            ? "linear-gradient(160deg, #2a2c3c, #12121a)"
            : PALETTE.paper,
        color: showBack ? PALETTE.leaf : neg ? "#f4ead2" : PALETTE.ink,
        border: accused
          ? `2px solid ${PALETTE.red}`
          : highlight
            ? `2.5px solid ${PALETTE.gold}`
            : showBack
              ? "1.5px solid rgba(201,162,74,0.6)"
              : `1.5px solid ${PALETTE.leaf}`,
        boxShadow: accused
          ? "0 0 18px rgba(200,53,44,0.55)"
          : highlight
            ? "0 0 18px rgba(214,168,35,0.55), inset 0 0 0 2px rgba(214,168,35,0.28)"
            : "inset 0 0 0 2px rgba(201,162,74,0.22), 0 4px 12px rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONTS.serif,
        fontWeight: 700,
        opacity: dim ? 0.36 : 1,
        transform: clampedFlip < 1 ? `scaleX(${scaleX})` : undefined,
        flexShrink: 0,
      }}
    >
      {showBack ? (
        <span style={{ fontSize: Math.round(width * 0.36), opacity: 0.88 }}>◆</span>
      ) : (
        <>
          {width >= 48 && (
            <span
              style={{
                position: "absolute",
                top: Math.round(width * 0.08),
                left: Math.round(width * 0.11),
                fontSize: Math.round(width * 0.22),
                lineHeight: 1,
                opacity: 0.72,
              }}
            >
              {value !== undefined && signed(value)}
            </span>
          )}
          <span style={{ fontSize: Math.round(width * 0.5), lineHeight: 1 }}>
            {neg ? (
              <>
                <span style={{ fontSize: "1.15em" }}>{"\u2212"}</span>
                {-value}
              </>
            ) : (
              value
            )}
          </span>
          {neg && width >= 48 && (
            <>
              <Chevron width={width} top />
              <Chevron width={width} />
            </>
          )}
          {width >= 48 && (
            <span
              style={{
                position: "absolute",
                bottom: Math.round(width * 0.08),
                right: Math.round(width * 0.11),
                fontSize: Math.round(width * 0.22),
                lineHeight: 1,
                opacity: 0.72,
                transform: "rotate(180deg)",
              }}
            >
              {value !== undefined && signed(value)}
            </span>
          )}
        </>
      )}
    </div>
  );
}

/** A small downward chevron in a card's corner, the -1's second mark beside its colour. */
function Chevron({ width, top = false }: { width: number; top?: boolean }) {
  const size = Math.round(width * 0.16);
  const edge = Math.round(width * 0.11);
  const stroke = Math.max(2, Math.round(width * 0.05));
  return (
    <span
      style={{
        position: "absolute",
        width: size,
        height: size,
        boxSizing: "border-box",
        border: "solid currentColor",
        borderWidth: "0 " + stroke + "px " + stroke + "px 0",
        transform: "rotate(45deg)",
        opacity: 0.85,
        ...(top ? { top: edge, right: edge } : { bottom: edge, left: edge }),
      }}
    />
  );
}

/** Row of cards with optional staggered flip-in starting at `flipStartFrame`. */
export function CardRow({
  values,
  hidden = false,
  width = 64,
  gap = 8,
  highlights,
  accused = false,
  dimIndices,
  flipStartFrame,
  frame = 0,
}: {
  values: readonly (number | null)[];
  hidden?: boolean;
  width?: number;
  gap?: number;
  highlights?: ReadonlySet<number>;
  accused?: boolean;
  dimIndices?: ReadonlySet<number>;
  flipStartFrame?: number;
  frame?: number;
}) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap }}>
      {values.map((v, i) => {
        const flip =
          flipStartFrame !== undefined
            ? interpolate(frame, [flipStartFrame + i * 5, flipStartFrame + i * 5 + 14], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 1;
        return (
          <PlayingCard
            key={i}
            value={v ?? undefined}
            hidden={hidden || v === null}
            width={width}
            highlight={highlights?.has(i)}
            accused={accused}
            dim={dimIndices?.has(i)}
            flipProgress={flip}
          />
        );
      })}
    </div>
  );
}

/** Single masquerade Chip coin icon with numeric count or custom label pill. */
export function ChipBadge({
  amount,
  label,
  size = 34,
  tone = "gold",
  delta,
}: {
  amount: number;
  label?: string;
  size?: number;
  tone?: "gold" | "emerald" | "red" | "plum";
  delta?: string;
}) {
  const accent =
    tone === "emerald"
      ? PALETTE.emerald
      : tone === "red"
        ? PALETTE.crimsonSoft
        : tone === "plum"
          ? PALETTE.plumBorder
          : PALETTE.gold;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "5px 12px 5px 7px",
        borderRadius: 999,
        border: `1.5px solid ${accent}`,
        backgroundColor: "rgba(18,18,26,0.92)",
      }}
    >
      <svg width={size} height={size} viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="15" fill={accent} stroke={PALETTE.ink} strokeWidth="2" />
        <circle cx="18" cy="18" r="10.5" fill="none" stroke={PALETTE.ink} strokeWidth="1.6" strokeDasharray="4 3" />
        <polygon points="18,12 23,18 18,24 13,18" fill={PALETTE.ink} />
      </svg>
      <span
        style={{
          fontFamily: FONTS.serif,
          fontSize: Math.round(size * 0.72),
          fontWeight: 700,
          color: PALETTE.paper,
          lineHeight: 1,
        }}
      >
        {label ?? amount}
      </span>
      {delta && (
        <span
          style={{
            fontFamily: FONTS.sans,
            fontSize: Math.round(size * 0.48),
            fontWeight: 700,
            color: accent,
          }}
        >
          {delta}
        </span>
      )}
    </div>
  );
}

/** Central Pot vessel showing stacked chips + Pot numeral without English words. */
export function PotVessel({ amount, highlight = false }: { amount: number; highlight?: boolean }) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 12,
        padding: "10px 22px",
        borderRadius: 999,
        border: `2px solid ${highlight ? PALETTE.gold : "rgba(201,162,74,0.6)"}`,
        backgroundColor: highlight ? "rgba(214,168,35,0.16)" : "rgba(18,18,26,0.9)",
        boxShadow: highlight ? "0 0 24px rgba(214,168,35,0.35)" : "0 4px 14px rgba(0,0,0,0.45)",
      }}
    >
      <svg width="38" height="32" viewBox="0 0 38 32">
        <ellipse cx="13" cy="23" rx="10" ry="4" fill={PALETTE.leaf} stroke={PALETTE.ink} strokeWidth="1.4" />
        <ellipse cx="13" cy="18" rx="10" ry="4" fill={PALETTE.gold} stroke={PALETTE.ink} strokeWidth="1.4" />
        <ellipse cx="13" cy="13" rx="10" ry="4" fill={PALETTE.paper} stroke={PALETTE.ink} strokeWidth="1.4" />
        <ellipse cx="25" cy="25" rx="10" ry="4" fill={PALETTE.leaf} stroke={PALETTE.ink} strokeWidth="1.4" />
        <ellipse cx="25" cy="20" rx="10" ry="4" fill={PALETTE.gold} stroke={PALETTE.ink} strokeWidth="1.4" />
      </svg>
      <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.gold, lineHeight: 1 }}>
        {amount}
      </span>
    </div>
  );
}

/** Mini 5-card-slot rank emblem showing rank shape + optional target number (zero English words). */
export function RankPatternBadge({
  rank,
  number,
  hit,
  missed,
  sealed = false,
  compact = false,
}: {
  rank: HandRankId;
  number?: number;
  hit?: boolean;
  missed?: boolean;
  sealed?: boolean;
  compact?: boolean;
}) {
  const { badge, pips } = RANK_GLYPHS[rank];
  const borderColor = hit
    ? PALETTE.red
    : missed
      ? "rgba(255,255,255,0.2)"
      : PALETTE.leaf;
  const bg = hit
    ? "rgba(200,53,44,0.18)"
    : sealed
      ? "rgba(42,42,56,0.9)"
      : "rgba(255,255,255,0.04)";

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: compact ? 8 : 12,
        padding: compact ? "6px 11px" : "9px 15px",
        borderRadius: 10,
        border: `1.5px solid ${borderColor}`,
        backgroundColor: bg,
        opacity: missed ? 0.48 : 1,
      }}
    >
      <span
        style={{
          fontFamily: FONTS.serif,
          fontSize: compact ? 17 : 21,
          fontWeight: 700,
          color: hit ? PALETTE.crimsonSoft : PALETTE.leaf,
          minWidth: compact ? 28 : 34,
        }}
      >
        {badge}
      </span>
      <div style={{ display: "flex", gap: 3, alignItems: "center" }}>
        {pips.map((kind, i) => {
          const isSecondaryGroup = rank !== "straight" && kind === 2;
          return (
            <div
              key={i}
              style={{
                width: compact ? 10 : 12,
                height: compact ? 14 : 17,
                borderRadius: 2,
                backgroundColor:
                  kind === 0
                    ? "rgba(255,255,255,0.08)"
                    : isSecondaryGroup
                      ? PALETTE.plumBorder
                      : PALETTE.paper,
                border: kind === 0 ? "1px solid rgba(255,255,255,0.18)" : `1px solid ${PALETTE.leaf}`,
              }}
            />
          );
        })}
      </div>
      {number !== undefined && (
        <span
          style={{
            padding: compact ? "2px 7px" : "3px 9px",
            borderRadius: 6,
            backgroundColor: PALETTE.paper,
            color: PALETTE.ink,
            fontFamily: FONTS.serif,
            fontWeight: 700,
            fontSize: compact ? 17 : 20,
            lineHeight: 1.1,
          }}
        >
          {number}
        </span>
      )}
      {hit !== undefined && (
        <span style={{ fontSize: compact ? 18 : 22, fontWeight: 800, color: hit ? PALETTE.crimsonSoft : "rgba(239,230,210,0.5)" }}>
          {hit ? "✓ ↓" : "✕"}
        </span>
      )}
    </div>
  );
}

/** Shared 4-raise limit pips and no-checking (`0 ✕`) indicator bar. */
export function RaiseCapBar({ raisesLit, compact = false }: { raisesLit: number; compact?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: compact ? 22 : 24 }}>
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
          padding: compact ? "6px 16px" : "8px 16px",
          borderRadius: 10,
          border: `1.5px solid ${PALETTE.crimsonSoft}`,
          color: PALETTE.crimsonSoft,
          fontFamily: FONTS.serif,
          fontSize: compact ? 22 : 24,
          fontWeight: 700,
        }}
      >
        0 ✕
      </div>
    </div>
  );
}

/** Sealed Accusation tile shown before simultaneous reveal (shows own choice or `?` when hidden). */
export function SealedAccusationBox({
  rank,
  number,
  compact = false,
}: {
  rank?: HandRankId;
  number?: number;
  compact?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: compact ? 8 : 10,
        padding: compact ? "8px 14px" : "10px 18px",
        borderRadius: 10,
        border: `1.5px solid ${rank ? PALETTE.leaf : "rgba(201,162,74,0.5)"}`,
        backgroundColor: PALETTE.hiddenTile,
      }}
    >
      <LockGlyph size={compact ? 20 : 24} />
      {rank ? (
        <RankPatternBadge rank={rank} number={number} sealed compact />
      ) : (
        <span style={{ fontFamily: FONTS.serif, fontSize: 26, color: PALETTE.leaf }}>?</span>
      )}
    </div>
  );
}

/** Deal counter diamonds (1..total) matching Two-Faced's diamond track motif. */
export function DealTrack({ current, total }: { current: number; total: number }) {
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const active = n === current;
        const done = n < current;
        return (
          <div
            key={n}
            style={{
              width: 22,
              height: 22,
              transform: "rotate(45deg)",
              border: `1.5px solid ${active || done ? PALETTE.leaf : "rgba(201,162,74,0.35)"}`,
              backgroundColor: done ? "rgba(201,162,74,0.28)" : active ? PALETTE.leaf : "transparent",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: active ? "0 0 12px rgba(201,162,74,0.55)" : "none",
            }}
          >
            <span
              style={{
                transform: "rotate(-45deg)",
                fontFamily: FONTS.serif,
                fontSize: 12,
                fontWeight: 700,
                color: active ? PALETTE.ink : PALETTE.paper,
              }}
            >
              {n}
            </span>
          </div>
        );
      })}
    </div>
  );
}
