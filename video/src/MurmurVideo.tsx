import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { MURMUR_WORKED_EXAMPLE, THE_MURMUR } from "../../src/content/murmur";
import { BeatFade, LockGlyph, MaskMark, MasqueradeStage, TimerBadge, type MaskVariant } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

const FPS = 30;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const LISTENERS: MaskVariant[] = ["plum", "emerald", "sapphire"];
const BAR = THE_MURMUR.bar;

interface RungData {
  nearness: number;
  widthRatio: number;
  echo?: boolean;
}

/** Language-neutral stylized word mark inside cards and Ladder rungs (no prose baked into the video). */
function WordBar({ ratio = 0.65, tone = "paper", height = 12 }: { ratio?: number; tone?: "paper" | "gold" | "muted"; height?: number }) {
  const bg = tone === "gold" ? PALETTE.gold : tone === "muted" ? "rgba(239,230,210,0.38)" : PALETTE.paper;
  return (
    <div
      style={{
        width: Math.round(130 * ratio),
        height,
        borderRadius: 999,
        backgroundColor: bg,
        opacity: 0.9,
      }}
    />
  );
}

/** Rose stake pills (❀ +1, ❀ +2, ❀ +3) matching the Ladder layout. */
function StakePills({ states }: { states: readonly ("upcoming" | "now" | "won" | "lost")[] }) {
  return (
    <div style={{ display: "flex", gap: 12 }}>
      {THE_MURMUR.keeperRoses.map((r, i) => {
        const st = states[i] ?? "upcoming";
        const won = st === "won";
        const lost = st === "lost";
        const now = st === "now";
        return (
          <div
            key={r}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 16px",
              borderRadius: 999,
              border: `1.5px solid ${won || now ? PALETTE.gold : lost ? "rgba(228,106,94,0.6)" : "rgba(201,162,74,0.32)"}`,
              backgroundColor: won ? "rgba(214,168,35,0.22)" : lost ? "rgba(200,53,44,0.14)" : now ? "rgba(201,162,74,0.12)" : "rgba(255,255,255,0.03)",
              color: won ? PALETTE.gold : lost ? PALETTE.crimsonSoft : PALETTE.paper,
              fontFamily: FONTS.serif,
              fontSize: 22,
              fontWeight: 700,
              textDecoration: lost ? "line-through" : "none",
              boxShadow: now ? "0 0 14px rgba(201,162,74,0.3)" : "none",
            }}
          >
            <span>❀ +{r}</span>
            {won && <span>✓</span>}
            {lost && <span>✕</span>}
          </div>
        );
      })}
    </div>
  );
}

/** One row on the Ladder: proportional Nearness bar, word mark, tabular percentage, and ◆ for the Echo. */
function LadderRung({ rung, appear = 1 }: { rung: RungData; appear?: number }) {
  const over = rung.nearness >= BAR;
  return (
    <div
      style={{
        position: "relative",
        display: "grid",
        gridTemplateColumns: "1fr 110px 44px",
        alignItems: "center",
        padding: "12px 18px",
        borderRadius: 12,
        border: `1.5px solid ${rung.echo && over ? PALETTE.gold : rung.echo ? "rgba(201,162,74,0.55)" : "rgba(201,162,74,0.3)"}`,
        backgroundColor: "rgba(255,255,255,0.03)",
        overflow: "hidden",
        opacity: appear,
        transform: `translateY(${(1 - appear) * 14}px)`,
      }}
    >
      <div
        style={{
          position: "absolute",
          insetBlock: 0,
          left: 0,
          width: `${Math.max(6, Math.min(100, rung.nearness))}%`,
          background: over
            ? "linear-gradient(90deg, rgba(214,168,35,0.36), rgba(214,168,35,0.12))"
            : "linear-gradient(90deg, rgba(201,162,74,0.22), rgba(201,162,74,0.05))",
          pointerEvents: "none",
        }}
      />
      <div style={{ position: "relative" }}>
        <WordBar ratio={rung.widthRatio} tone={over ? "gold" : "paper"} height={13} />
      </div>
      <div
        style={{
          position: "relative",
          textAlign: "right",
          fontFamily: FONTS.serif,
          fontSize: 28,
          fontWeight: 700,
          color: over ? PALETTE.gold : PALETTE.paper,
        }}
      >
        {rung.nearness.toFixed(1)}%
      </div>
      <div
        style={{
          position: "relative",
          textAlign: "right",
          fontSize: 24,
          color: rung.echo ? (over ? PALETTE.gold : PALETTE.paper) : "transparent",
        }}
      >
        ◆
      </div>
    </div>
  );
}

/** The gold thread at 95% dividing Echoes over the bar from Murmurs beneath it. */
function BarThread() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", margin: "4px 0" }}>
      <div style={{ flex: 1, height: 2, background: `linear-gradient(90deg, transparent, ${PALETTE.gold})` }} />
      <div
        style={{
          padding: "4px 14px",
          borderRadius: 999,
          border: `1.5px solid ${PALETTE.gold}`,
          backgroundColor: "rgba(214,168,35,0.14)",
          fontFamily: FONTS.serif,
          fontSize: 22,
          fontWeight: 700,
          color: PALETTE.gold,
        }}
      >
        {BAR}%
      </div>
      <div style={{ flex: 1, height: 2, background: `linear-gradient(90deg, ${PALETTE.gold}, transparent)` }} />
    </div>
  );
}

/** Dashed dots for remaining Murmurs out of 6. */
function MurmurDots({ used, total = THE_MURMUR.murmursPerVeil }: { used: number; total?: number }) {
  return (
    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
      {Array.from({ length: total }, (_, i) => {
        const spent = i < used;
        return (
          <div
            key={i}
            style={{
              width: 16,
              height: 16,
              borderRadius: "50%",
              border: `1.5px ${spent ? "solid" : "dashed"} ${spent ? PALETTE.leaf : "rgba(201,162,74,0.45)"}`,
              backgroundColor: spent ? PALETTE.leaf : "transparent",
            }}
          />
        );
      })}
    </div>
  );
}

/** Compact earlier Echo trail badge. */
function TrailPill({ veil, nearness, cleared }: { veil: number; nearness: number; cleared: boolean }) {
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 14,
        padding: "8px 18px",
        borderRadius: 999,
        border: `1.5px solid ${cleared ? PALETTE.gold : "rgba(228,106,94,0.55)"}`,
        backgroundColor: "rgba(255,255,255,0.03)",
        fontFamily: FONTS.serif,
        fontSize: 22,
        fontWeight: 700,
      }}
    >
      <span style={{ color: "rgba(239,230,210,0.65)" }}>{veil}</span>
      <WordBar ratio={0.5} tone={cleared ? "gold" : "paper"} height={10} />
      <span style={{ color: cleared ? PALETTE.gold : PALETTE.paper }}>{nearness.toFixed(1)}%</span>
      <span style={{ color: cleared ? PALETTE.gold : PALETTE.crimsonSoft }}>{cleared ? "◆ ✓" : "◆ ✕"}</span>
    </div>
  );
}

/** Sealed or revealed Password card. */
function PasswordCard({ open, glow = false }: { open: boolean; glow?: boolean }) {
  return (
    <div
      style={{
        width: 170,
        height: 82,
        borderRadius: 14,
        border: `2px solid ${open ? PALETTE.gold : "rgba(201,162,74,0.42)"}`,
        backgroundColor: open ? "rgba(214,168,35,0.14)" : PALETTE.hiddenTile,
        boxShadow: glow ? "0 0 26px rgba(214,168,35,0.4)" : "none",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
      }}
    >
      {open ? (
        <>
          <span style={{ fontSize: 22, color: PALETTE.gold }}>✦</span>
          <WordBar ratio={0.72} tone="gold" height={14} />
        </>
      ) : (
        <>
          <LockGlyph size={24} color={PALETTE.leaf} />
          <span style={{ fontFamily: FONTS.serif, fontSize: 34, fontWeight: 700, color: PALETTE.leaf }}>?</span>
        </>
      )}
    </div>
  );
}

/** Beat 1 (0–8 s): Keeper picks 1 of 3 sealed Password cards while Listeners watch. */
function BeatChoosing({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pick = interpolate(frame, [95, 130], [0, 1], clamp);
  const rise = spring({ frame: frame - 20, fps, config: { damping: 14 } });

  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <MaskMark variant="gold" size={74} active />
          <TimerBadge label="0:10" progress={interpolate(frame, [0, d], [0, 0.55], clamp)} />
        </div>

        <div style={{ display: "flex", gap: 28, transform: `scale(${0.92 + 0.08 * rise})` }}>
          {[0, 1, 2].map((i) => {
            const chosen = i === 1 && pick > 0.5;
            const dimmed = i !== 1 && pick > 0.5;
            return (
              <div key={i} style={{ opacity: dimmed ? 0.3 : 1, transform: chosen ? "translateY(-10px)" : "none" }}>
                <PasswordCard open={chosen} glow={chosen} />
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex", gap: 48, alignItems: "center" }}>
          {LISTENERS.map((m) => (
            <div key={m} style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <MaskMark variant={m} size={50} />
              <div style={{ width: 64, height: 42, borderRadius: 10, border: "1.5px dashed rgba(201,162,74,0.4)", backgroundColor: PALETTE.hiddenTile, display: "grid", placeItems: "center" }}>
                <LockGlyph size={18} color={PALETTE.leaf} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 2 (8–17 s): Veil 1 search — 45 s, up to 6 Murmurs, first Murmur (92.4%) lands under the 95% bar. */
function BeatMurmurs({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rungIn = spring({ frame: frame - 70, fps, config: { damping: 15 } });
  const bee = MURMUR_WORKED_EXAMPLE.veil1.murmurs[0];

  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", alignItems: "center", paddingBlock: 10 }}>
        <div style={{ display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <MaskMark variant="gold" size={52} active />
            <PasswordCard open />
          </div>
          <StakePills states={["now", "upcoming", "upcoming"]} />
          <TimerBadge label="0:45" progress={interpolate(frame, [0, d], [0, 0.32], clamp)} />
        </div>

        <div style={{ width: 780, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ height: 64 }} />
          <BarThread />
          <LadderRung rung={{ nearness: bee.nearness, widthRatio: 0.45 }} appear={rungIn} />
        </div>

        <MurmurDots used={rungIn > 0.3 ? 1 : 0} />
      </div>
    </BeatFade>
  );
}

/** Beat 3 (17–27 s): 96.8% crosses 95% as the Echo (◆); or 6 Murmurs/timeout crowns the nearest beneath it. */
function BeatEcho({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const echoIn = spring({ frame: frame - 35, fps, config: { damping: 14 } });
  const fallbackIn = interpolate(frame, [165, 200], [0, 1], clamp);
  const [bee, hive] = MURMUR_WORKED_EXAMPLE.veil1.murmurs;

  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", gap: 36 }}>
        {/* Primary: 96.8% crosses the 95% bar and becomes the Echo */}
        <div style={{ flex: 1.25, display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <StakePills states={["now", "upcoming", "upcoming"]} />
            <MurmurDots used={2} />
          </div>
          <LadderRung rung={{ nearness: hive.nearness, widthRatio: 0.52, echo: true }} appear={echoIn} />
          <BarThread />
          <LadderRung rung={{ nearness: bee.nearness, widthRatio: 0.45 }} />
        </div>

        {/* Fallback: 6 Murmurs or clock out under 95% -> nearest is Echo, stake lost */}
        <div
          style={{
            flex: 0.85,
            opacity: fallbackIn,
            padding: 20,
            borderRadius: 16,
            border: "1.5px dashed rgba(228,106,94,0.5)",
            backgroundColor: "rgba(200,53,44,0.06)",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <MurmurDots used={6} />
            <span style={{ fontFamily: FONTS.serif, fontSize: 22, fontWeight: 700, color: PALETTE.crimsonSoft }}>❀ +1 ✕</span>
          </div>
          <BarThread />
          <LadderRung rung={{ nearness: 91.2, widthRatio: 0.56, echo: true }} />
          <LadderRung rung={{ nearness: 78.4, widthRatio: 0.42 }} />
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (27–36 s): 25 s sealed Hunches, then two-beat reveal (words first, right marks 2 s later). */
function BeatHunches({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const beat1 = frame >= 115;
  const beat2 = frame >= 185;
  const widths = [0.46, 0.56, 0.68];

  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-around", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <TimerBadge label={beat1 ? (beat2 ? "0:03" : "0:02") : "0:25"} progress={interpolate(frame, [0, d], [0, 0.85], clamp)} />
          <div style={{ fontFamily: FONTS.serif, fontSize: 26, fontWeight: 700, color: PALETTE.leaf }}>
            {beat2 ? "2 / 2" : beat1 ? "1 / 2" : "3 / 3 ✦"}
          </div>
        </div>

        <div style={{ display: "flex", gap: 34 }}>
          {LISTENERS.map((m, i) => (
            <div
              key={m}
              style={{
                width: 260,
                padding: "22px 24px",
                borderRadius: 16,
                border: `2px solid ${beat2 ? "rgba(228,106,94,0.55)" : beat1 ? PALETTE.leaf : "rgba(201,162,74,0.4)"}`,
                backgroundColor: beat1 ? "rgba(255,255,255,0.04)" : PALETTE.hiddenTile,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 18,
              }}
            >
              <MaskMark variant={m} size={58} />
              {beat1 ? (
                <WordBar ratio={widths[i]} tone="paper" height={14} />
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <LockGlyph size={22} color={PALETTE.leaf} />
                  <span style={{ fontFamily: FONTS.serif, fontSize: 28, color: PALETTE.leaf }}>✦</span>
                </div>
              )}
              <div style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: beat2 ? PALETTE.crimsonSoft : "transparent" }}>✕</div>
            </div>
          ))}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 5 (36–46 s): Nobody named it -> Keeper takes +1; Veil 2 Echo at 95.6%, Listener seals Password for 2 Roses. */
function BeatSecondVeil({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const echo2In = spring({ frame: frame - 75, fps, config: { damping: 14 } });
  const winIn = interpolate(frame, [175, 210], [0, 1], clamp);
  const veil1Echo = MURMUR_WORKED_EXAMPLE.veil1.murmurs[1];
  const veil2Echo = MURMUR_WORKED_EXAMPLE.veil2.echo;

  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "space-between", paddingBlock: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <MaskMark variant="gold" size={52} pips={1} totalPips={3} />
            <TrailPill veil={1} nearness={veil1Echo.nearness} cleared />
          </div>
          <StakePills states={["won", "now", "upcoming"]} />
        </div>

        <div style={{ display: "flex", gap: 36, alignItems: "center" }}>
          <div style={{ flex: 1.1, display: "flex", flexDirection: "column", gap: 14 }}>
            <LadderRung rung={{ nearness: veil2Echo.nearness, widthRatio: 0.42, echo: true }} appear={echo2In} />
            <BarThread />
            <div style={{ height: 48 }} />
          </div>

          <div
            style={{
              flex: 0.9,
              opacity: winIn,
              padding: "20px 24px",
              borderRadius: 16,
              border: `2px solid ${PALETTE.gold}`,
              backgroundColor: "rgba(214,168,35,0.14)",
              boxShadow: "0 0 28px rgba(214,168,35,0.28)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <MaskMark variant="plum" size={60} winner />
              <span style={{ fontFamily: FONTS.serif, fontSize: 38, fontWeight: 700, color: PALETTE.gold }}>
                ✓ ❀ +{MURMUR_WORKED_EXAMPLE.veil2.listenerRoses}
              </span>
            </div>
            <PasswordCard open glow />
          </div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 6 (46–54 s): Roses across 3 Veils (+1/+2/+3 vs 3/2/1), everyone keeps once, Ranking by Roses then right Hunches. */
function BeatRanking({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const rows: { mask: MaskVariant; roses: number; right: number; place: number }[] = [
    { mask: "plum", roses: 5, right: 2, place: 1 },
    { mask: "gold", roses: 3, right: 1, place: 2 },
    { mask: "emerald", roses: 3, right: 0, place: 3 },
    { mask: "sapphire", roses: 1, right: 0, place: 4 },
  ];

  return (
    <BeatFade durationInFrames={d} fadeOut={0}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-between", gap: 40 }}>
        {/* Veil Rose table: Veils 1, 2, 3 */}
        <div style={{ flex: 0.9, display: "flex", flexDirection: "column", gap: 18 }}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 22px",
                borderRadius: 14,
                border: "1.5px solid rgba(201,162,74,0.4)",
                backgroundColor: "rgba(255,255,255,0.03)",
                fontFamily: FONTS.serif,
                fontSize: 28,
                fontWeight: 700,
              }}
            >
              <span style={{ color: "rgba(239,230,210,0.65)" }}>{i + 1}</span>
              <span style={{ color: PALETTE.gold }}>❀ +{THE_MURMUR.keeperRoses[i]}</span>
              <span style={{ color: "rgba(239,230,210,0.35)" }}>·</span>
              <span style={{ color: PALETTE.emerald }}>✓ ❀ {THE_MURMUR.listenerRoses[i]}</span>
            </div>
          ))}
        </div>

        {/* Final Ranking: Roses, then right Hunches */}
        <div style={{ flex: 1.1, display: "flex", flexDirection: "column", gap: 14 }}>
          {rows.map((r, idx) => {
            const op = interpolate(frame, [idx * 22, idx * 22 + 24], [0, 1], clamp);
            return (
              <div
                key={r.mask}
                style={{
                  opacity: op,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 20px",
                  borderRadius: 14,
                  border: `1.5px solid ${idx === 0 ? PALETTE.gold : "rgba(201,162,74,0.35)"}`,
                  backgroundColor: idx === 0 ? "rgba(214,168,35,0.14)" : "rgba(255,255,255,0.03)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <span style={{ fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700, color: idx === 0 ? PALETTE.gold : PALETTE.paper }}>{r.place}</span>
                  <MaskMark variant={r.mask} size={42} winner={idx === 0} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 22, fontFamily: FONTS.serif, fontSize: 28, fontWeight: 700 }}>
                  <span style={{ color: PALETTE.gold }}>❀ {r.roses}</span>
                  <span style={{ color: PALETTE.emerald }}>✓ {r.right}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** The beats, each as long as its caption cue. */
const BEATS = [BeatChoosing, BeatMurmurs, BeatEcho, BeatHunches, BeatSecondVeil, BeatRanking];

export function MurmurVideo() {
  const cues = THE_MURMUR.explainer.captions.en;
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        {cues.map((cue, i) => {
          const Beat = BEATS[i]!;
          const from = Math.round(cue.startSeconds * FPS);
          const d = Math.round((cue.endSeconds - cue.startSeconds) * FPS);
          return (
            <Sequence key={i} from={from} durationInFrames={d}>
              <Beat d={d} />
            </Sequence>
          );
        })}
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
