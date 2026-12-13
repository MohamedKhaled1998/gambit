import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CAVALCADE_EXAMPLE, PAGEANT_EXAMPLE as example } from "../../src/content/pageant-examples";
import { LockGlyph, MaskMark, MasqueradeStage, TimerBadge } from "./components/Stage";
import { PALETTE } from "./theme";

function Flag({ code, size = 120, mark, chosen }: { code: string; size?: number; mark?: string; chosen?: boolean }) {
  return <div style={{
    position: "relative", width: size, height: size * 2 / 3, display: "grid", placeItems: "center",
    border: `2px solid ${chosen ? PALETTE.gold : "#7f6940"}`, borderRadius: 8,
    background: "#20202c", padding: 3, boxSizing: "border-box",
  }}>
    <Img src={staticFile(`flags/${code.toLowerCase()}.svg`)} style={{ width: "100%", height: "100%", objectFit: "contain", minHeight: 0 }} />
    {mark && <b style={{ position: "absolute", right: 5, top: 5, borderRadius: 20, background: "#25202a", color: PALETTE.paper, padding: "2px 8px", fontSize: 24 }}>{mark}</b>}
  </div>;
}

function Parade({ time }: { time: number }) {
  const second = time >= 5;
  const elapsed = second ? time - 5 : time;
  const duration = second ? .83 : 1.12;
  const code = example.sequence[Math.floor(elapsed / duration)];
  const progress = (elapsed % duration) / duration;
  const opacity = interpolate(progress, [0, .12, .88, 1], [0, 1, 1, 0]);
  return <div style={{ flex: 1, display: "grid", placeItems: "center" }}>
    {code && <div style={{ transform: `translateX(${interpolate(progress, [0, 1], [-355, 355])}px)`, opacity }}>
      <Flag code={code} size={400} />
    </div>}
  </div>;
}

const MASKS = ["plum", "emerald", "sapphire", "red"] as const;

function ExampleSearch({ time, salon }: { time: number; salon: boolean }) {
  const contrast = salon ? time >= 24 && time < 29 : time >= 20 && time < 28;
  const reveal = time >= (salon ? 29 : 28);
  const choice = salon ? time >= 46 ? 3 : time >= 40 ? 2 : time >= 34 ? 1 : 0 : time >= 34 ? 1 : 0;
  const data = salon ? CAVALCADE_EXAMPLE : example;
  const recorded = data.marks[choice]!;
  const seconds = data.seconds[choice];
  const sightings = recorded.filter((cell) => example.truth.some((truth) => truth === cell)).length;
  const marks: readonly number[] = reveal ? recorded : recorded.slice(0, time >= 15 ? 2 : time >= 12 ? 1 : 0);
  const sealed = time >= 17;
  return <div style={{ flex: 1, display: "flex", gap: 32, flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
    {reveal && <div style={{ display: "flex", alignItems: "center", gap: 25 }}>
      <MaskMark variant={MASKS[choice]!} size={52} active />
      <TimerBadge label={seconds == null ? "—" : `0:${String(seconds).padStart(2, "0")}`} />
      <b style={{ fontSize: 44, color: PALETTE.leaf }}>{sightings} ✓</b>
    </div>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 145px)", gap: 10 }}>
      {example.grid.map((code, cell) => {
        const marked = marks.includes(cell);
        const truth = example.truth.some((i) => i === cell);
        const mark = reveal ? marked ? truth ? "✓" : "✕" : truth ? "○" : undefined : marked ? "✓" : undefined;
        return <div key={code} style={{ opacity: contrast && cell !== 1 && cell !== 2 ? .28 : 1 }}>
          <Flag code={code} size={145} mark={mark} chosen={marked || (reveal && truth)} />
        </div>;
      })}
    </div>
    {contrast ? <div style={{ display: "flex", alignItems: "center", gap: 23, fontSize: 40 }}><Flag code="CA" size={156} /> ≠ <Flag code="PE" size={156} /></div>
      : !reveal && <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {recorded.map((_, slot) => {
          const cell = marks[slot];
          return cell !== undefined ? <Flag key={slot} code={example.grid[cell]!} size={90} /> :
            <div key={slot} style={{ width: 90, height: 60, border: "2px solid #7f6940", display: "grid", placeItems: "center", borderRadius: 8, fontSize: 26 }}>{slot + 1}</div>;
        })}
        <span style={{ opacity: sealed ? 1 : .42 }}><LockGlyph size={58} /></span>
      </div>}
  </div>;
}

function Processions({ time }: { time: number }) {
  return <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 28 }}>
    {[12, 16, 20].map((cells, i) => <div key={cells} style={{ opacity: time >= i * 1.7 ? 1 : .2, textAlign: "center", fontSize: 36 }}>
      <p style={{ margin: 12 }}>{i + 1}</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 40px)", gap: 5, padding: 12, border: "1px solid #7f6940", borderRadius: 8 }}>
        {Array.from({ length: cells }, (_, j) => <div key={j} style={{ width: 40, height: 26, borderRadius: 3, background: j < i + 3 ? PALETTE.gold : "#333342" }} />)}
      </div>
    </div>)}
  </div>;

}

function Finish({ time }: { time: number }) {
  if (time < 46) return <Processions time={time - 40} />;

  const scores = time < 49 ? [1, 2] : [2, 2];
  const clocks = time < 52.5 ? ["0:12", "0:20"] : ["0:12", "0:12"];
  return <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 90, fontSize: 54 }}>
    {scores.map((score, i) => <div key={i} style={{ textAlign: "center", opacity: time < 49 && i === 0 || time >= 49 && time < 52.5 && i === 1 ? .5 : 1 }}>
      <MaskMark variant={i === 0 ? "plum" : "emerald"} size={100} />
      <p style={{ margin: "15px 0" }}>{score} ✓</p>
      <TimerBadge label={clocks[i]!} />
    </div>)}
    {time >= 52.5 && <b style={{ color: PALETTE.leaf, fontSize: 86 }}>{time >= 54.4 ? "⏩" : "↻"}</b>}
  </div>;
}

function CavalcadeRanking() {
  return <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 58 }}>
    {[1, 2, 0, 3].map((guest, i) => {
      const seconds = CAVALCADE_EXAMPLE.seconds[guest];
      const sightings = CAVALCADE_EXAMPLE.marks[guest]!.filter((cell) => example.truth.some((truth) => truth === cell)).length;
      return <div key={guest} style={{ textAlign: "center", fontSize: 38 }}>
        <p style={{ margin: "12px 0", color: PALETTE.leaf }}>{i + 1}</p>
        <MaskMark variant={MASKS[guest]!} size={84} winner={i === 0} />
        <p style={{ margin: "12px 0" }}>{sightings} ✓</p>
        <TimerBadge label={seconds == null ? "—" : `0:${String(seconds).padStart(2, "0")}`} />
      </div>;
    })}
  </div>;
}

/** The voice and captions are separate tracks. The same visual story works in either language. */
export function PageantVideo() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;
  return <MasqueradeStage>
    {time < 9 ? <Parade time={time} /> : time < 40 ? <ExampleSearch time={time} salon={false} /> : <Finish time={time} />}
  </MasqueradeStage>;
}

export function CavalcadeVideo() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;
  return <MasqueradeStage>
    {time < 9 ? <Parade time={time} />
      : time < 51 ? <ExampleSearch time={time} salon />
      : time < 63 ? <CavalcadeRanking />
      : <Processions time={time - 63} />}
  </MasqueradeStage>;
}
