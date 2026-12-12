import type { ReactNode } from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { THE_LANTERNS } from "../../src/content/lanterns";
import { raysOf } from "../../src/engine/lanterns/glow";
import type { Glow } from "../../src/shared/types";
import { BeatFade, LockGlyph, MaskMark, MasqueradeStage, TimerBadge } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";

const FPS = 30;
const GLOWS = THE_LANTERNS.glows;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** The gradient stops of each glow, matching src/client/lanterns.tsx. */
const FILL: Record<Glow, [number, string][]> = {
  dim: [[0, "#7a5a2a"], [1, "#2b2116"]],
  low: [[0, "#c68a35"], [1, "#4a3218"]],
  bright: [[0, "#ffd27a"], [0.7, "#d9902f"], [1, "#7a4c18"]],
  brightest: [[0, "#fffbe8"], [0.5, "#ffe08a"], [1, "#e0a03a"]],
};

/** Where each ray points, in degrees from straight up, matching src/client/lanterns.tsx: 1 dim, 2 low, 3 bright, 4 brightest. */
const RAY_ANGLES: Record<1 | 2 | 3 | 4, number[]> = { 1: [0], 2: [-26, 26], 3: [-44, 0, 44], 4: [-60, -20, 20, 60] };
/** One ray as a spike from just over the cap outward, so even a lone ray reads as a ray and not as a string. */
const rayPoints = (deg: number): string => {
  const r = (deg * Math.PI) / 180, sin = Math.sin(r), cos = Math.cos(r);
  const at = (d: number, w: number) => `${(22 + d * sin + w * cos).toFixed(2)},${(9 - d * cos + w * sin).toFixed(2)}`;
  return [at(5, -2.1), at(18, 0), at(5, 2.1)].join(" ");
};

/** One Lantern as the client draws it: its glow with its 1 to 4 rays, and its Fortune when shown. Every Lantern in the video is drawn here. */
export function LanternArt({ glow, fortune = null, width = 64, faded = false, ring = null }: { glow: Glow; fortune?: number | null; width?: number; faded?: boolean; ring?: string | null }) {
  const h = Math.round(width * 1.55);
  const id = `lv-${glow}`;
  const halo = glow === "bright" || glow === "brightest";
  return (
    <div style={{ position: "relative", width, height: h, opacity: faded ? 0.28 : 1, filter: ring ? `drop-shadow(0 0 12px ${ring})` : undefined }}>
      <svg width={width} height={h} viewBox="0 0 44 68" style={{ overflow: "visible", display: "block" }}>
        <defs>
          <radialGradient id={id} cx="50%" cy="55%" r="60%">{FILL[glow].map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</radialGradient>
          <radialGradient id="lv-halo" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#ffd877" stopOpacity=".55" /><stop offset="1" stopColor="#ffd877" stopOpacity="0" /></radialGradient>
        </defs>
        {halo && <ellipse cx="22" cy="40" rx={glow === "brightest" ? 34 : 26} ry={glow === "brightest" ? 40 : 30} fill="url(#lv-halo)" opacity={glow === "brightest" ? 1 : 0.55} />}
        <g fill="#fff1c9" stroke="#2a2018" strokeWidth=".8" strokeLinejoin="round">
          {RAY_ANGLES[raysOf(glow)].map((a) => <polygon key={a} points={rayPoints(a)} />)}
        </g>
        <rect x="14" y="7" width="16" height="5" rx="1" fill="#2a2018" stroke={PALETTE.leaf} strokeWidth="1" />
        <path d="M10 14 Q2 36 10 56 L34 56 Q42 36 34 14 Z" fill={`url(#${id})`} stroke={PALETTE.leaf} strokeWidth="1.1" />
        <path d="M16 14 Q11 36 16 56 M22 14 L22 56 M28 14 Q33 36 28 56" stroke="#00000033" strokeWidth=".8" fill="none" />
        <rect x="14" y="56" width="16" height="4" rx="1" fill="#2a2018" stroke={PALETTE.leaf} strokeWidth="1" />
        <path d="M22 60 L22 67" stroke={PALETTE.red} strokeWidth="2" />
      </svg>
      {fortune !== null && (
        <span style={{ position: "absolute", left: 0, right: 0, top: h * 0.36, textAlign: "center", fontFamily: FONTS.serif, fontWeight: 700, fontSize: width * 0.42, color: glow === "dim" || glow === "low" ? "#f3e6c4" : "#2a1a05", textShadow: glow === "dim" || glow === "low" ? "0 0 4px #000" : "0 0 6px #fff6" }}>
          {fortune}
        </span>
      )}
    </div>
  );
}

/** Seven Lanterns on a wire, in position order. */
function GarlandRow({ fortunes, width = 64, gap = 22, faded = [], appear = 1, ring = null }: { fortunes: (number | null)[]; width?: number; gap?: number; faded?: number[]; appear?: number; ring?: number | null }) {
  return (
    <div style={{ position: "relative", display: "flex", gap, alignItems: "flex-end", justifyContent: "center" }}>
      <div style={{ position: "absolute", left: -10, right: -10, top: 1, borderTop: `1.5px solid rgba(201,162,74,0.6)` }} />
      {fortunes.map((f, i) => (
        <div key={i} style={{ opacity: interpolate(appear * 7 - i, [0, 1], [0, 1], clamp), transform: `translateY(${interpolate(appear * 7 - i, [0, 1], [-18, 0], clamp)}px)` }}>
          <LanternArt glow={GLOWS[i]!} fortune={f} width={width} faded={faded.includes(i)} ring={ring === i ? "#ffd877" : null} />
        </div>
      ))}
    </div>
  );
}

/** A large ✓ or ✕ badge. */
function Verdict({ ok, show }: { ok: boolean; show: number }) {
  return (
    <div style={{ width: 64, height: 64, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 38, fontWeight: 700, opacity: show, transform: `scale(${0.6 + 0.4 * show})`, backgroundColor: ok ? PALETTE.leaf : "#5a2a26", color: ok ? PALETTE.ink : "#fff", border: ok ? "none" : `2px solid ${PALETTE.crimsonSoft}` }}>
      {ok ? "✓" : "✕"}
    </div>
  );
}

/** The seven marks for past Showings: ✓ won, ✕ lost, = Even. */
function Marks({ marks }: { marks: ("w" | "l" | "e" | null)[] }) {
  return (
    <div style={{ display: "flex", gap: 12 }}>
      {marks.map((m, i) => (
        <div key={i} style={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 18, fontWeight: 700, border: "1.5px solid rgba(201,162,74,0.45)", backgroundColor: m === "w" ? PALETTE.leaf : m === "l" ? "#5a2a26" : m === "e" ? "#3a3d46" : "transparent", color: m === "w" ? PALETTE.ink : m ? "#fff" : "rgba(239,230,210,0.5)" }}>
          {m === "w" ? "✓" : m === "l" ? "✕" : m === "e" ? "=" : i + 1}
        </div>
      ))}
    </div>
  );
}

/** A guest's side of the spotlight: their mask over their Lantern, or an empty frame. */
function Side({ mask, lead, children }: { mask: "gold" | "plum"; lead: boolean; children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, minWidth: 220 }}>
      <MaskMark variant={mask} size={56} active={lead} />
      <div style={{ height: 190, display: "flex", alignItems: "flex-end" }}>{children}</div>
    </div>
  );
}

const Empty = ({ hidden = false }: { hidden?: boolean }) => (
  <div style={{ width: 118, height: 182, border: "2px dashed rgba(201,162,74,0.35)", borderRadius: "48px 48px 30px 30px", display: "grid", placeItems: "center", backgroundColor: hidden ? PALETTE.hiddenTile : "transparent" }}>
    {hidden && <LockGlyph size={34} />}
  </div>
);

/** Beat 1 (0–9 s): seven Lanterns hang on a Garland, dim at the ends and brightest in the middle. */
function BeatGarland({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const appear = interpolate(frame, [10, 120], [0, 1], clamp);
  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", alignItems: "center", justifyContent: "center", gap: 46 }}>
        <MaskMark variant="gold" size={64} active />
        <GarlandRow fortunes={GLOWS.map(() => null)} width={96} gap={34} appear={appear} />
      </div>
    </BeatFade>
  );
}

/** Beat 2 (9–21 s): Fortunes 0–9 fill the Garland, rising, each at most twice, 30 or less; a valid Garland and one that goes down. */
function BeatBuilding({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const good = [0, 1, 3, 4, 5, 8, 9];
  const bad = [0, 1, 5, 4, 5, 8, 7];
  const filled = Math.floor(interpolate(frame, [20, 170], [0, 7], clamp));
  const sum = good.slice(0, filled).reduce((a, b) => a + b, 0);
  const verdict = interpolate(frame, [190, 210], [0, 1], clamp);
  const second = interpolate(frame, [230, 260], [0, 1], clamp);
  const badVerdict = interpolate(frame, [280, 300], [0, 1], clamp);
  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", alignItems: "center", justifyContent: "center", gap: 36 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <TimerBadge label="3:00" progress={interpolate(frame, [0, d], [0, 0.15], clamp)} />
          <div style={{ fontFamily: FONTS.serif, fontSize: 34, color: PALETTE.paper }}>
            <b style={{ color: sum > 30 ? PALETTE.crimsonSoft : PALETTE.gold, fontSize: 46 }}>{sum}</b> / 30
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
          <GarlandRow fortunes={good.map((f, i) => (i < filled ? f : null))} width={70} gap={20} />
          <Verdict ok show={verdict} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 30, opacity: second }}>
          <GarlandRow fortunes={bad} width={70} gap={20} ring={badVerdict > 0.5 ? 3 : null} />
          <Verdict ok={false} show={badVerdict} />
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 3 (21–31 s): the leader shows a Lantern; the rival sees only its glow, then answers. */
function BeatShowing({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const led = spring({ frame: frame - 40, fps, config: { damping: 14 } });
  const answered = spring({ frame: frame - 190, fps, config: { damping: 14 } });
  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", alignItems: "center", justifyContent: "center", gap: 30 }}>
        <TimerBadge label="0:20" progress={interpolate(frame % 150, [0, 150], [0, 0.6], clamp)} />
        <div style={{ display: "flex", gap: 120, alignItems: "flex-end", padding: "28px 60px", borderRadius: 24, background: "radial-gradient(ellipse at 50% 60%, rgba(247,185,85,0.14), transparent 70%)" }}>
          <Side mask="gold" lead>
            {led > 0.05 ? <div style={{ transform: `translateY(${(1 - led) * 40}px)`, opacity: led }}><LanternArt glow="bright" fortune={5} width={118} /></div> : <Empty />}
          </Side>
          <div style={{ alignSelf: "center", fontFamily: FONTS.serif, fontSize: 40, color: "rgba(239,230,210,0.5)" }}>⟷</div>
          <Side mask="plum" lead={false}>
            {answered > 0.05 ? <div style={{ transform: `translateY(${(1 - answered) * 40}px)`, opacity: answered }}><LanternArt glow="low" width={118} /></div> : <Empty />}
          </Side>
        </div>
        {/* What the rival sees of the leader's Lantern: its glow alone. */}
        <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: interpolate(frame, [70, 90], [0, 1], clamp), padding: "10px 22px", border: "1.5px dashed rgba(201,162,74,0.5)", borderRadius: 999 }}>
          <MaskMark variant="plum" size={32} />
          <span style={{ fontSize: 30, color: PALETTE.paper }}>→</span>
          <LanternArt glow="bright" width={40} />
          <span style={{ fontFamily: FONTS.serif, fontSize: 36, fontWeight: 700, color: PALETTE.leaf }}>?</span>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (31–38 s): both Fortunes revealed together; the higher wins, equal is Even. */
function BeatReveal({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const flip = interpolate(frame, [15, 35], [0, 1], clamp);
  const won = interpolate(frame, [45, 60], [0, 1], clamp);
  const even = interpolate(frame, [120, 140], [0, 1], clamp);
  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "space-around" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
          <div style={{ display: "flex", gap: 60, alignItems: "flex-end" }}>
            <Side mask="gold" lead={won > 0.5}><LanternArt glow="bright" fortune={flip > 0.5 ? 5 : null} width={110} ring={won > 0.5 ? "#ffd877" : null} /></Side>
            <Side mask="plum" lead={false}><LanternArt glow="low" fortune={flip > 0.5 ? 3 : null} width={110} /></Side>
          </div>
          <div style={{ fontFamily: FONTS.serif, fontSize: 52, fontWeight: 700, color: PALETTE.gold, opacity: won }}>5 &gt; 3</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26, opacity: even }}>
          <div style={{ display: "flex", gap: 40, alignItems: "flex-end" }}>
            <LanternArt glow="dim" fortune={1} width={90} />
            <LanternArt glow="dim" fortune={1} width={90} />
          </div>
          <div style={{ fontFamily: FONTS.serif, fontSize: 52, fontWeight: 700, color: "#c3c9d6" }}>=</div>
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 5 (38–47 s): the winner leads the next Showing; an Even passes the lead; the leader shows first, so the follower answers knowing the glow. */
function BeatLead({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const evenAt = 130;
  const crownOnGold = frame < evenAt;
  const shift = interpolate(frame, [evenAt, evenAt + 20], [0, 1], clamp);
  return (
    <BeatFade durationInFrames={d}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", alignItems: "center", justifyContent: "center", gap: 48 }}>
        <Marks marks={["w", crownOnGold ? null : "e", null, null, null, null, null]} />
        <div style={{ display: "flex", gap: 200, alignItems: "center" }}>
          {(["gold", "plum"] as const).map((m) => {
            const leads = m === "gold" ? crownOnGold : !crownOnGold;
            return (
              <div key={m} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
                <div style={{ fontSize: 40, color: PALETTE.gold, opacity: leads ? (m === "plum" ? shift : 1) : 0 }}>♛</div>
                <MaskMark variant={m} size={80} active={leads} />
                <div style={{ height: 110, display: "flex", alignItems: "flex-end" }}>
                  {leads ? <LanternArt glow="brightest" width={70} /> : <div style={{ display: "flex", alignItems: "center", gap: 10 }}><LanternArt glow="brightest" width={34} /><span style={{ fontFamily: FONTS.serif, fontSize: 30, color: PALETTE.leaf }}>→ ?</span></div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 6 (47–56 s): most Showings won wins; ending early once a lead can't be caught; a tie is played again. */
function BeatWinning({ d }: { d: number }) {
  const frame = useCurrentFrame();
  const early = interpolate(frame, [20, 40], [0, 1], clamp);
  const tie = interpolate(frame, [150, 170], [0, 1], clamp);
  return (
    <BeatFade durationInFrames={d} fadeOut={0}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", alignItems: "center", justifyContent: "center", gap: 56 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 40, opacity: early }}>
          <MaskMark variant="gold" size={64} winner />
          <Marks marks={["w", "w", "e", "w", "w", null, null]} />
          <div style={{ fontFamily: FONTS.serif, fontSize: 44, fontWeight: 700, color: PALETTE.gold }}>4 – 0</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 40, opacity: tie }}>
          <MaskMark variant="gold" size={52} />
          <Marks marks={["w", "l", "e", "w", "l", "e", "e"]} />
          <MaskMark variant="plum" size={52} />
          <div style={{ fontFamily: FONTS.serif, fontSize: 48, color: "#c3c9d6" }}>= ↻</div>
        </div>
      </div>
    </BeatFade>
  );
}

/** The beats, each as long as its caption. */
const BEATS = [BeatGarland, BeatBuilding, BeatShowing, BeatReveal, BeatLead, BeatWinning];

export function LanternsVideo() {
  const cues = THE_LANTERNS.explainer.captions.en;
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        {cues.map((cue, i) => {
          const Beat = BEATS[i]!;
          const from = Math.round(cue.startSeconds * FPS);
          const d = Math.round((cue.endSeconds - cue.startSeconds) * FPS);
          return <Sequence key={i} from={from} durationInFrames={d}><Beat d={d} /></Sequence>;
        })}
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
