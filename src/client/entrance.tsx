import { CODE_LENGTH, MAX_NAME_LENGTH, SALON_MIN_GUESTS, SOIREE_LENGTHS, SOIREE_MATCHES, type ClientAction, type GameKind, type GuestView, type SoireeLength } from "../shared/types";
import { MaskIcon } from "./mask";
import { GalleryStrip, InPersonSwitch, isOnlooker } from "./screens";
import { salonOpen } from "./salon";
import { useMusic } from "./audio";
import { ConfirmAction, DockSlot, Shell, ShellHeader, Sheet } from "./shell";
import { useState } from "react";
import { LanguageSwitch, LanguageToggle, useI18n } from "./i18n";

type Act = (action: ClientAction) => void;

/** The header Home, the Foyer and the full-game card share with the rest of the shell: no clock, no score, and an optional menu. */
const entranceHeader = (phase: string, onMenu?: () => void) => <ShellHeader phase={phase} deadline={null} now={0} score={null} onMenu={onMenu} action={<LanguageToggle />} />;

/** The house's opening card: your name, then Host a game (the primary button) or join with an Invitation code. */
export function Home({ name, setName, code, setCode, error, notice, host, join, watch }: {
  name: string; setName: (n: string) => void; code: string; setCode: (c: string) => void; error: string | null; notice?: string | null; host: (kind: GameKind) => void; join: () => void; watch: () => void;
}) {
  const { t } = useI18n();
  const [credits, setCredits] = useState(false);
  const named = name.trim().length > 0;
  // The Duel/Salon choice stays hidden until a Salon match is in the library.
  const choosable = salonOpen();
  const [kind, setKind] = useState<GameKind>("duel");
  const salon = choosable && kind === "salon";
  return (
    <Shell phaseKey="home" header={entranceHeader(t("home.phase"), () => setCredits(true))} overlay={credits && (
      <Sheet label={t("home.credits")} onClose={() => setCredits(false)}>
        <h2>{t("home.credits")}</h2>
        <p>
          {t("home.flagCredit")}{" "}
          <a className="muted" href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener noreferrer">flag-icons</a>
          {" · "}
          <a className="muted" href="https://github.com/hampusborgos/country-flags" target="_blank" rel="noopener noreferrer">country-flags</a>
        </p>
        <p>
          {t("home.flagNameCredit")}{" "}
          <a className="muted" href="https://cldr.unicode.org/" target="_blank" rel="noopener noreferrer">Unicode CLDR</a>
        </p>
        <p>{t("home.murmurCredit")}</p>
        <p>
          <a className="muted" href="https://pypi.org/project/wordfreq/3.1.1/" target="_blank" rel="noopener noreferrer">wordfreq 3.1.1</a>
          {" · "}
          <a className="muted" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>
        </p>
      </Sheet>
    )}>
      <section className="entrance">
        <p className="kicker">{salon ? t("home.kickerSalon") : t("home.kickerDuel")}</p>
        <h1>{t("app.name")}</h1>
        <p className="muted entrance-lede">{salon ? t("home.ledeSalon") : t("home.ledeDuel")}</p>
        <label className="panel entrance-field">
          <span className="small muted">{t("home.name")}</span>
          <input value={name} maxLength={MAX_NAME_LENGTH} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="panel entrance-field center">
          <span className="small muted">{t("home.code")}</span>
          <input className="entrance-code-input" value={code} maxLength={CODE_LENGTH} autoCapitalize="characters" autoComplete="off" spellCheck={false}
            placeholder={"·".repeat(CODE_LENGTH)} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        {choosable && (
          <div className="segmented" role="radiogroup" aria-label={t("home.kindLabel")}>
            {([["duel", t("home.kindDuel")], ["salon", t("home.kindSalon")]] as const).map(([k, label]) => (
              <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? "primary" : "secondary"} onClick={() => setKind(k)}>{label}</button>
            ))}
          </div>
        )}
        {!named && <p className="hint">{t("home.needName")}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="error">{error}</p>}
      </section>
      <DockSlot>
        <button className="primary" disabled={!named} onClick={() => host(choosable ? kind : "duel")}>{t("home.host")}</button>
        <button className="secondary" disabled={!named || code.length !== CODE_LENGTH} onClick={join}>{t("home.join")}</button>
        <button className="secondary" disabled={!named || code.length !== CODE_LENGTH} onClick={watch}>{t("home.watch")}</button>
      </DockSlot>
    </Shell>
  );
}

/** Someone at the door of a game with no room left, not even in the Gallery. */
export function Full({ back }: { back: () => void }) {
  const { t } = useI18n();
  return (
    <Shell phaseKey="full" header={entranceHeader(t("app.name"))}>
      <section className="entrance">
        <h1>{t("full.title")}</h1>
        <div className="panel">{t("full.body")}</div>
      </section>
      <DockSlot><button className="primary" onClick={back}>{t("common.back")}</button></DockSlot>
    </Shell>
  );
}

/** Someone who asked to play once both seats were taken or the doors had closed: Watch is the only choice. */
export function WatchOnly({ watch, back }: { watch: () => void; back: () => void }) {
  const { t } = useI18n();
  return (
    <Shell phaseKey="watch-only" header={entranceHeader(t("app.name"))}>
      <section className="entrance">
        <h1>{t("watchOnly.title")}</h1>
        <div className="panel">{t("watchOnly.body")}</div>
      </section>
      <DockSlot>
        <button className="primary" onClick={watch}>{t("watchOnly.watch")}</button>
        <button className="secondary" onClick={back}>{t("common.back")}</button>
      </DockSlot>
    </Shell>
  );
}

/** Shares the Invitation code as a link: the phone's share sheet where there is one, else the clipboard. */
function useShare(code: string): { share: () => void; copied: boolean } {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const share = () => {
    const url = `${location.origin}/?code=${code}`;
    if (navigator.share) void navigator.share({ title: t("app.name"), text: t("foyer.shareText", { code }), url }).catch(() => {});
    else void navigator.clipboard?.writeText(url).then(() => setCopied(true), () => {});
  };
  return { share, copied };
}

/** The series length as a segmented control and the allowed matches as a checklist: the Host's to change, everyone's to see. */
function SeriesChoice({ view, act }: { view: Extract<GuestView, { phase: "foyer" }>; act: Act }) {
  const { t, matchName } = useI18n();
  const lengths = [["best-of-three", t("foyer.lengthBestOfThree")], ["single", t("foyer.lengthSingle")]] as const;
  const salon = view.kind === "salon";
  const soireeLabel: Record<SoireeLength, string> = { three: t("foyer.lengthMatches", { n: 3 }), five: t("foyer.lengthMatches", { n: 5 }), single: t("foyer.lengthSingle") };
  const allowed = view.matches.filter((m) => m.allowed).map((m) => m.id);
  return (
    <div className="panel series-choice">
      {salon ? (
        <div className="segmented" role="radiogroup" aria-label={t("foyer.soireeLength")}>
          {SOIREE_LENGTHS.map((length) => (
            <button key={length} role="radio" aria-checked={view.soireeLength === length} className={view.soireeLength === length ? "primary" : "secondary"} disabled={!view.canChoose} onClick={() => act({ type: "setSoireeLength", length })}>{soireeLabel[length]}</button>
          ))}
        </div>
      ) : (
        <div className="segmented" role="radiogroup" aria-label={t("foyer.seriesLength")}>
          {lengths.map(([length, label]) => (
            <button key={length} role="radio" aria-checked={view.seriesLength === length} className={view.seriesLength === length ? "primary" : "secondary"} disabled={!view.canChoose} onClick={() => act({ type: "setSeriesLength", length })}>{label}</button>
          ))}
        </div>
      )}
      <ul className="match-checklist" aria-label={t("foyer.allowedMatches")}>
        {view.matches.map((m) => (
          <li key={m.id}>
            <label>
              <input type="checkbox" checked={m.allowed} disabled={!view.canChoose || (m.allowed && allowed.length === 1)} onChange={() => act({ type: "setAllowedMatches", matches: m.allowed ? allowed.filter((id) => id !== m.id) : [...allowed, m.id] })} />
              {" "}{matchName(m.id, m.name)}{m.needs && <span className="muted small"> · {m.needs.min === m.needs.max ? t("need.exact", { n: m.needs.min }) : t("need.range", { lo: m.needs.min, hi: m.needs.max })}</span>}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cancelling or leaving the Foyer asks for confirmation first. */
function FoyerExitButton({ isHost, act, onDone }: { isHost: boolean; act: Act; onDone: () => void }) {
  const { t } = useI18n();
  return (
    <ConfirmAction
      label={t(isHost ? "foyer.cancel" : "foyer.leave")}
      dialogLabel={t(isHost ? "foyer.cancelDialog" : "foyer.leaveDialog")}
      message={t(isHost ? "foyer.cancelMessage" : "foyer.leaveMessage")}
      confirmLabel={t(isHost ? "foyer.cancelConfirm" : "foyer.leaveConfirm")}
      cancelLabel={t("common.stay")}
      onConfirm={() => { act({ type: isHost ? "cancelGame" : "leave" }); onDone(); }}
    />
  );
}

/** The Foyer: the Invitation code with Share, the two seats as masks, and the Host's start button docked. */
export function Foyer({ view, code, act, error, onLeave }: { view: Extract<GuestView, { phase: "foyer" }>; code: string; act: Act; error: string | null; onLeave: () => void }) {
  useMusic(view);
  const { t, rich, error: errorText } = useI18n();
  const { share, copied } = useShare(code);
  const [menu, setMenu] = useState(false);
  const isHost = view.you === view.host;
  const seats = view.guests.length;
  const salon = view.kind === "salon";
  const total = view.seats;
  return (
    <>
      <Shell phaseKey="foyer" header={entranceHeader(t("foyer.phase"), () => setMenu(true))}>
        <section className="entrance">
          <div className="panel center foyer-code-row">
            <div className="small muted">{t("foyer.code")}</div>
            <div className="foyer-code" aria-label={t("foyer.codeAria", { code: code.split("").join(" ") })}>{code}</div>
            <button className="secondary" onClick={share}>{copied ? t("foyer.copied") : t("foyer.share")}</button>
          </div>
          <div className="entrance-seats">
            {view.guests.map((g) => (
              <div key={g.id} className="panel seat">
                <MaskIcon mask={g.mask} size={salon ? 42 : 52} />
                <span>{g.id === view.you ? t("common.you") : g.name}{g.id === view.host && <span className="muted small"> · {t("foyer.hostTag")}</span>}</span>
                {view.canRemove && g.id !== view.host && <button className="small" onClick={() => act({ type: "removeGuest", target: g.id })}>{t("foyer.remove")}</button>}
              </div>
            ))}
            {salon
              ? seats < total && (
                <div className="panel seat empty"><span className="seat-empty-mask" aria-hidden="true" /><span className="muted small">{t("foyer.waitMore", { seats, total })}</span></div>
              )
              : Array.from({ length: Math.max(0, total - seats) }, (_, i) => (
                <div key={`empty-${i}`} className="panel seat empty"><span className="seat-empty-mask" aria-hidden="true" /><span className="muted small">{t("foyer.waitOther")}</span></div>
              ))}
          </div>
          <p className="muted small center">{t("foyer.seatsTaken", { seats, total })}{isHost && salon && seats < SALON_MIN_GUESTS ? ` ${t("foyer.salonNeeds", { min: SALON_MIN_GUESTS })}` : isHost && !salon && seats < total ? ` ${t("foyer.shareCode")}` : ""}</p>
          <GalleryStrip gallery={view.gallery} you={view.you} />
          <SeriesChoice view={view} act={act} />
          <InPersonSwitch view={view} act={act} compact />
          {!isHost && <p className="ready">{rich(salon ? "foyer.waitHostSoiree" : "foyer.waitHostSeries")}</p>}
          {isHost && view.startReason && <p className="hint" role="status">{view.startReason === "no allowed match fits these guests" ? t("start.noFit", { n: seats }) : errorText(view.startReason)}</p>}
          {error && <p className="error">{error}</p>}
        </section>
        {isHost && (
          <DockSlot><button className="primary" disabled={!view.canStart} onClick={() => act({ type: "start" })}>{salon ? t("foyer.startSoiree", { length: view.soireeLength === "single" ? t("foyer.lengthSingleLower") : t("foyer.lengthMatches", { n: SOIREE_MATCHES[view.soireeLength] }) }) : t("foyer.startSeries", { length: view.seriesLength === "single" ? t("foyer.lengthSingleLower") : t("foyer.lengthBestOfThreeLower") })}</button></DockSlot>
        )}
      </Shell>
      {menu && (
        <Sheet label={t("common.menu")} onClose={() => setMenu(false)}>
          <LanguageSwitch />
          <InPersonSwitch view={view} act={act} />
          {!isOnlooker(view)
            ? <FoyerExitButton isHost={isHost} act={act} onDone={() => setMenu(false)} />
            : <button className="destructive" onClick={() => { setMenu(false); onLeave(); }}>{t("foyer.leave")}</button>}
        </Sheet>
      )}
    </>
  );
}
