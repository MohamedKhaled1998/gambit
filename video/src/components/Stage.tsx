import type { ReactNode } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { FONTS, PALETTE } from "../theme";

/** Full 1280x720 Two-Faced dark velvet + antique-gold masquerade frame. */
export function MasqueradeStage({
  children,
  accentColor = PALETTE.leaf,
}: {
  children: ReactNode;
  accentColor?: string;
}) {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: PALETTE.ink,
        backgroundImage: `radial-gradient(circle at 50% 24%, rgba(201,162,74,0.16), transparent 55%), radial-gradient(circle at 88% 8%, rgba(201,162,74,0.12), transparent 36%)`,
        color: PALETTE.paper,
        fontFamily: FONTS.sans,
        fontVariantNumeric: "tabular-nums",
        overflow: "hidden",
      }}
    >
      {/* Outer antique-gold hairline border */}
      <div
        style={{
          position: "absolute",
          inset: 16,
          border: `1.5px solid ${accentColor}`,
          opacity: 0.65,
          pointerEvents: "none",
        }}
      />
      {/* Corner diamond flourishes */}
      {[
        { top: 11, left: 11 },
        { top: 11, right: 11 },
        { bottom: 11, left: 11 },
        { bottom: 11, right: 11 },
      ].map((pos, idx) => (
        <div
          key={idx}
          style={{
            position: "absolute",
            ...pos,
            width: 10,
            height: 10,
            backgroundColor: accentColor,
            transform: "rotate(45deg)",
            opacity: 0.85,
            pointerEvents: "none",
          }}
        />
      ))}
      <AbsoluteFill style={{ padding: "36px 52px" }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
}

/** Anonymous masquerade mask matching Two-Faced's MaskIcon style (zero names). */
export function MaskAvatar({
  variant,
  size = 72,
  active = false,
  pips = 0,
  totalPips = 0,
  winner = false,
}: {
  variant: "gold" | "plum" | "sapphire";
  size?: number;
  active?: boolean;
  pips?: number;
  totalPips?: number;
  winner?: boolean;
}) {
  const fill =
    variant === "gold" ? PALETTE.gold : variant === "plum" ? "#9d4572" : PALETTE.sapphire;
  const stroke = variant === "plum" ? PALETTE.plumBorder : PALETTE.ink;
  const isFox = variant === "gold";
  const feathers = variant === "gold" ? [30] : [22, 38];
  const tilts = variant === "gold" ? [0] : [-12, 12];

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <div
        style={{
          position: "relative",
          width: size + 16,
          height: size + 16,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: active || winner ? `2.5px solid ${PALETTE.leaf}` : "2px solid rgba(201,162,74,0.28)",
          backgroundColor: winner
            ? "rgba(214, 168, 35, 0.18)"
            : active
              ? "rgba(201, 162, 74, 0.12)"
              : "rgba(255, 255, 255, 0.03)",
          boxShadow: winner
            ? "0 0 28px rgba(214, 168, 35, 0.5)"
            : active
              ? "0 0 18px rgba(201, 162, 74, 0.35)"
              : "none",
        }}
      >
        <svg width={size} height={size} viewBox="0 0 60 60">
          {feathers.map((x, i) => (
            <ellipse
              key={i}
              cx={x}
              cy={9}
              rx={3.6}
              ry={9}
              transform={`rotate(${tilts[i]} ${x} 16)`}
              fill={fill}
              stroke={stroke}
              strokeWidth="1.6"
            />
          ))}
          {isFox ? (
            <path d="M10 30 L8 12 L22 22 L38 22 L52 12 L50 30 Z" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          ) : (
            <>
              <circle cx="16" cy="22" r="7" fill={fill} stroke={stroke} strokeWidth="2" />
              <circle cx="44" cy="22" r="7" fill={fill} stroke={stroke} strokeWidth="2" />
            </>
          )}
          <path
            d="M8 28 Q30 20 52 28 Q52 48 40 50 Q34 46 30 46 Q26 46 20 50 Q8 48 8 28 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {!isFox && <path d="M22 28 Q30 24 38 28" fill="none" stroke={stroke} strokeWidth="1.6" />}
          <ellipse cx="21" cy="35" rx="4.5" ry="3.2" fill={PALETTE.ink} />
          <ellipse cx="39" cy="35" rx="4.5" ry="3.2" fill={PALETTE.ink} />
        </svg>
      </div>
      {totalPips > 0 && (
        <div style={{ display: "flex", gap: 8 }}>
          {Array.from({ length: totalPips }, (_, i) => {
            const on = i < pips;
            return (
              <div
                key={i}
                style={{
                  width: 14,
                  height: 14,
                  transform: "rotate(45deg)",
                  border: `2px solid ${PALETTE.leaf}`,
                  backgroundColor: on ? PALETTE.leaf : "transparent",
                  boxShadow: on ? "0 0 10px rgba(201,162,74,0.6)" : "none",
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Smooth beat fade-in/out wrapper inside a Sequence. */
export function BeatFade({
  durationInFrames,
  fadeIn = 10,
  fadeOut = 10,
  children,
}: {
  durationInFrames: number;
  fadeIn?: number;
  fadeOut?: number;
  children: ReactNode;
}) {
  const frame = useCurrentFrame();
  const inOpacity = fadeIn > 0 ? interpolate(frame, [0, fadeIn], [0, 1], { extrapolateRight: "clamp" }) : 1;
  const outOpacity =
    fadeOut > 0
      ? interpolate(frame, [durationInFrames - fadeOut, durationInFrames], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  return <AbsoluteFill style={{ opacity: Math.min(inOpacity, outOpacity) }}>{children}</AbsoluteFill>;
}

/** Smooth pop-in scale helper using Remotion spring. */
export function usePop(delayFrames = 0) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { damping: 14, stiffness: 170, mass: 0.8 },
  });
}

/** Language-neutral clock pill (`5:00`, `3:00`, `2:00`, etc.) with animated arc. */
export function TimerBadge({
  label,
  progress = 0.25,
  urgent = false,
  size = 54,
}: {
  label: string;
  progress?: number;
  urgent?: boolean;
  size?: number;
}) {
  const strokeColor = urgent ? PALETTE.crimsonSoft : PALETTE.leaf;
  const r = 18;
  const circ = 2 * Math.PI * r;
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 16px",
        borderRadius: 999,
        border: `1.5px solid ${urgent ? PALETTE.crimsonSoft : "rgba(201,162,74,0.55)"}`,
        backgroundColor: "rgba(18,18,26,0.92)",
      }}
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 44 44">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="3.5" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth="3.5"
          strokeDasharray={circ}
          strokeDashoffset={circ * Math.max(0, Math.min(1, progress))}
          transform="rotate(-90 22 22)"
          strokeLinecap="round"
        />
      </svg>
      <span
        style={{
          fontFamily: FONTS.serif,
          fontSize: 24,
          fontWeight: 600,
          color: urgent ? PALETTE.crimsonSoft : PALETTE.paper,
          letterSpacing: "0.02em",
        }}
      >
        {label}
      </span>
    </div>
  );
}

/** Simple SVG padlock icon for sealed/hidden choices. */
export function LockGlyph({ size = 24, color = PALETTE.leaf }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <rect x="5" y="10" width="14" height="10" rx="2" stroke={color} strokeWidth="2" fill="rgba(201,162,74,0.14)" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
