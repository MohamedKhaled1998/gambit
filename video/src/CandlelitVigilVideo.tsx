import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BeatFade, LockGlyph, MaskMark, MasqueradeStage, type MaskVariant } from "./components/Stage";
import { FONTS, PALETTE } from "./theme";
import { BeatBurningAndHalfSecond, BeatCountdownAndSitOut, CandleArt, LotDiamondTrack, type LotState } from "./VigilVideo";

/** The table of four: you (gold), then the others. */
const TABLE: MaskVariant[] = ["gold", "plum", "emerald", "sapphire"];
const OTHERS: MaskVariant[] = ["plum", "emerald", "sapphire"];

/** Beat 1 (0-10s): every guest has a hidden 3:00 Candle; 9 Lots for 9 Favours. You see only your own. */
function BeatTableOfCandles() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const entrance = spring({ frame, fps, config: { damping: 14, stiffness: 120 } });
  const track: LotState[] = ["now", "future", "future", "future", "future", "future", "future", "future", "future"];
  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", alignItems: "center", gap: 22 }}>
        <LotDiamondTrack states={track} />
        <span style={{ fontFamily: FONTS.serif, fontSize: 24, color: PALETTE.leaf, fontWeight: 700 }}>9 ◆</span>
        <div style={{ display: "flex", width: "100%", gap: 22, flex: 1 }}>
          {TABLE.map((v, i) => {
            const op = interpolate(frame, [i * 14, i * 14 + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const mine = i === 0;
            return (
              <div
                key={v}
                style={{
                  flex: mine ? 1.4 : 1,
                  opacity: op,
                  borderRadius: 16,
                  border: mine ? `2px solid ${PALETTE.leaf}` : "1.5px dashed rgba(201,162,74,0.4)",
                  backgroundColor: mine ? "rgba(201,162,74,0.06)" : PALETTE.hiddenTile,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "space-around",
                  padding: "18px 10px",
                  transform: mine ? `scale(${0.92 + 0.08 * entrance})` : undefined,
                }}
              >
                <MaskMark variant={v} size={mine ? 56 : 44} active={mine} />
                {mine ? <CandleArt ratio={1} primed flicker={frame * 0.15} height={170} /> : (
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <LockGlyph size={34} color={PALETTE.leaf} />
                    <span style={{ fontFamily: FONTS.serif, fontSize: 52, fontWeight: 700, color: PALETTE.leaf }}>?</span>
                  </div>
                )}
                <div style={{ fontFamily: FONTS.serif, fontSize: mine ? 44 : 30, fontWeight: 700, color: mine ? PALETTE.paper : "rgba(239,230,210,0.45)" }}>
                  {mine ? "3:00.0" : "?:??.?"}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** Beat 4 (32-42s): the single highest Bid wins; a tie at the top voids the Lot; everyone pays; any Bid beats sitting out. */
function BeatTableOutcomes() {
  const frame = useCurrentFrame();
  const rows: { delay: number; bids: string[]; winner: number | null }[] = [
    { delay: 0, bids: ["9.0 s", "4.5 s", "—", "6.0 s"], winner: 0 },
    { delay: 95, bids: ["6.0 s", "6.0 s", "2.0 s", "—"], winner: null },
    { delay: 190, bids: ["—", "0.0 s", "—", "—"], winner: 1 },
  ];
  return (
    <BeatFade durationInFrames={300}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "center", gap: 22 }}>
        {rows.map((r, i) => {
          const op = interpolate(frame, [r.delay, r.delay + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const won = r.winner !== null;
          return (
            <div
              key={i}
              style={{
                opacity: op,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 28px",
                borderRadius: 14,
                border: `1.5px solid ${won ? PALETTE.leaf : "rgba(228,106,94,0.55)"}`,
                backgroundColor: won ? "rgba(201,162,74,0.08)" : "rgba(200,53,44,0.08)",
              }}
            >
              {TABLE.map((v, g) => (
                <div key={v} style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 190 }}>
                  <MaskMark variant={v} size={40} winner={r.winner === g} />
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <span style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.paper }}>{r.bids[g]}</span>
                    <span style={{ fontFamily: FONTS.sans, fontSize: 16, fontWeight: 600, color: r.bids[g] === "—" ? PALETTE.emerald : PALETTE.crimsonSoft }}>
                      {r.bids[g] === "—" ? "0 s" : `−${r.bids[g]}`}
                    </span>
                  </div>
                </div>
              ))}
              <div
                style={{
                  padding: "8px 18px",
                  borderRadius: 999,
                  border: `1.5px solid ${won ? PALETTE.gold : PALETTE.crimsonSoft}`,
                  backgroundColor: won ? "rgba(214,168,35,0.2)" : "rgba(200,53,44,0.2)",
                  fontFamily: FONTS.serif,
                  fontSize: 26,
                  fontWeight: 700,
                  color: won ? PALETTE.gold : PALETTE.crimsonSoft,
                }}
              >
                {won ? "+1 ◆" : "= ✕"}
              </div>
            </div>
          );
        })}
      </div>
    </BeatFade>
  );
}

/** Beat 5 (42-50s): all nine Lots are played; Favours rank the table, then Candle left; guests still level share a place. */
function BeatTableRanking() {
  const frame = useCurrentFrame();
  const track: LotState[] = ["gold", "plum", "void", "gold", "plum", "gold", "void", "plum", "gold"];
  const places: { place: string; seats: { v: MaskVariant; favours: number; candle: string }[] }[] = [
    { place: "1", seats: [{ v: "gold", favours: 4, candle: "1:02.5" }] },
    { place: "2", seats: [{ v: "plum", favours: 3, candle: "0:48.0" }] },
    { place: "3 =", seats: [{ v: "emerald", favours: 0, candle: "2:10.5" }, { v: "sapphire", favours: 0, candle: "2:10.5" }] },
  ];
  return (
    <BeatFade durationInFrames={240} fadeOut={12}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", alignItems: "center", gap: 26 }}>
        <LotDiamondTrack states={track} />
        <div style={{ display: "flex", flexDirection: "column", gap: 16, width: "80%", flex: 1, justifyContent: "center" }}>
          {places.map((p, i) => {
            const op = interpolate(frame, [i * 30, i * 30 + 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return (
              <div
                key={p.place}
                style={{
                  opacity: op,
                  display: "flex",
                  alignItems: "center",
                  gap: 28,
                  padding: "12px 28px",
                  borderRadius: 14,
                  border: `1.5px solid ${i === 0 ? PALETTE.gold : "rgba(201,162,74,0.4)"}`,
                  backgroundColor: i === 0 ? "rgba(214,168,35,0.14)" : "rgba(255,255,255,0.03)",
                }}
              >
                <span style={{ fontFamily: FONTS.serif, fontSize: 40, fontWeight: 700, color: i === 0 ? PALETTE.gold : PALETTE.paper, minWidth: 80 }}>{p.place}</span>
                {p.seats.map((s) => (
                  <div key={s.v} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <MaskMark variant={s.v} size={44} winner={i === 0} />
                    <span style={{ fontFamily: FONTS.serif, fontSize: 30, fontWeight: 700, color: PALETTE.leaf }}>{s.favours} ◆</span>
                    <CandleArt ratio={0.4} height={50} />
                    <span style={{ fontFamily: FONTS.serif, fontSize: 26, color: PALETTE.paper }}>{s.candle}</span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </BeatFade>
  );
}

/** 50s (1500 frames @ 30fps) language-neutral explainer for The Candlelit Vigil: the Vigil at a table of four. */
export function CandlelitVigilVideo() {
  return (
    <MasqueradeStage>
      <AbsoluteFill>
        <Sequence from={0} durationInFrames={300}>
          <BeatTableOfCandles />
        </Sequence>
        <Sequence from={300} durationInFrames={330}>
          <BeatCountdownAndSitOut />
        </Sequence>
        <Sequence from={630} durationInFrames={330}>
          <BeatBurningAndHalfSecond hidden={OTHERS} />
        </Sequence>
        <Sequence from={960} durationInFrames={300}>
          <BeatTableOutcomes />
        </Sequence>
        <Sequence from={1260} durationInFrames={240}>
          <BeatTableRanking />
        </Sequence>
      </AbsoluteFill>
    </MasqueradeStage>
  );
}
