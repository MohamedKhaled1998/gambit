import { useEffect, useMemo, useRef, useState } from "react";
import type { ClientAction, Locale, MurmurUnmasking, MurmurView, MurmurWord, PublicGuest } from "../shared/types";
import { MaskIcon } from "./mask";
import { DockSlot, useShellKeyboard } from "./shell";
import { useI18n, type I18n } from "./i18n";

type Act = (action: ClientAction) => void;

const SUGGESTION_LIMIT = 5;

/** A short haptic tap on this phone only when acting or on shared Echo / Beat 2 reveals. */
const tap = () => { try { navigator.vibrate?.(15); } catch { /* no haptics here */ } };

interface IndexedWord extends MurmurWord {
  enNorm: string;
  arNorm: string;
  arNoAl: string;
}

interface VocabIndex {
  words: IndexedWord[];
  byId: Map<string, IndexedWord>;
}

let cachedIndex: VocabIndex | null = null;
let vocabFetch: Promise<VocabIndex> | null = null;

/** Normalises English and Arabic text for autocomplete and vocabulary resolution. */
export function normalizeMurmurText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .replace(/[\u064b-\u065f\u0670\p{M}]/gu, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

function stripAl(norm: string): string {
  return norm.startsWith("ال") && norm.length > 2 ? norm.slice(2) : norm;
}

function buildIndex(raw: MurmurWord[]): VocabIndex {
  const words: IndexedWord[] = raw.map((w) => {
    const enNorm = normalizeMurmurText(w.en);
    const arNorm = normalizeMurmurText(w.ar);
    return { ...w, enNorm, arNorm, arNoAl: stripAl(arNorm) };
  });
  return { words, byId: new Map(words.map((w) => [w.id, w])) };
}

function loadVocabulary(): Promise<VocabIndex> {
  if (cachedIndex) return Promise.resolve(cachedIndex);
  if (!vocabFetch) {
    vocabFetch = fetch("/murmur/vocabulary.json")
      .then((res) => (res.ok ? (res.json() as Promise<MurmurWord[]>) : Promise.reject(new Error(`vocab ${res.status}`))))
      .then((raw) => {
        cachedIndex = buildIndex(raw);
        return cachedIndex;
      })
      .catch(() => {
        vocabFetch = null;
        return buildIndex([]);
      });
  }
  return vocabFetch;
}

function useVocabulary(): VocabIndex | null {
  const [index, setIndex] = useState<VocabIndex | null>(cachedIndex);
  useEffect(() => {
    if (cachedIndex) {
      setIndex(cachedIndex);
      return;
    }
    let live = true;
    void loadVocabulary().then((loaded) => {
      if (live && loaded.words.length > 0) setIndex(loaded);
    });
    return () => { live = false; };
  }, []);
  return index;
}

function suggestionsFor(query: string, index: VocabIndex | null, locale: Locale): IndexedWord[] {
  if (!index) return [];
  const q = normalizeMurmurText(query);
  if (!q) return [];
  const qNoAl = stripAl(q);
  const primary = locale === "ar" ? "arNorm" : "enNorm";
  const secondary = locale === "ar" ? "enNorm" : "arNorm";

  const buckets: IndexedWord[][] = [[], [], [], [], [], []];
  for (const w of index.words) {
    const p = w[primary];
    const s = w[secondary];
    if (p === q) buckets[0]!.push(w);
    else if (s === q) buckets[1]!.push(w);
    else if (p.startsWith(q)) buckets[2]!.push(w);
    else if (s.startsWith(q)) buckets[3]!.push(w);
    else if (qNoAl && (w.arNoAl.startsWith(qNoAl) || (q !== qNoAl && w.arNorm.startsWith(qNoAl)))) buckets[4]!.push(w);
    else if (p.includes(q) || s.includes(q)) buckets[5]!.push(w);
  }
  const out: IndexedWord[] = [];
  for (const b of buckets) {
    for (const w of b) {
      out.push(w);
      if (out.length >= SUGGESTION_LIMIT) return out;
    }
  }
  return out;
}

function resolveVocabularyId(query: string, index: VocabIndex | null): string | null {
  if (!index) return null;
  const q = normalizeMurmurText(query);
  if (!q) return null;
  const exact = index.words.find((w) => w.enNorm === q || w.arNorm === q);
  if (exact) return exact.id;
  if (q.startsWith("ال")) {
    const qNoAl = stripAl(q);
    if (qNoAl) {
      const alMatch = index.words.find((w) => w.arNoAl === qNoAl);
      if (alMatch) return alMatch.id;
    }
  }
  return null;
}

function veilLabel(veil: number, { t }: Pick<I18n, "t">): string {
  if (veil === 1) return t("murmur.veil.1");
  if (veil === 2) return t("murmur.veil.2");
  if (veil === 3) return t("murmur.veil.3");
  return t("murmur.veilN", { n: veil });
}

/** Header phase title for The Murmur, e.g. "Ana keeps · second Veil" or "You keep · choosing". */
export function murmurHeaderPhase(
  view: MurmurView,
  guests: PublicGuest[],
  you: string,
  demo: boolean,
  matchTitle: string,
  i18n: Pick<I18n, "t">,
): string {
  const { t } = i18n;
  if (view.step === "done" || !view.keeper) return matchTitle;
  const keeperName = !demo && view.keeper === you ? null : guests.find((g) => g.id === view.keeper)?.name ?? "";
  const who = keeperName === null ? t("murmur.youKeep") : t("murmur.keeps", { name: keeperName });
  const what =
    view.step === "choose"
      ? t("murmur.step.choose")
      : view.step === "shown"
        ? t("murmur.step.shown")
        : veilLabel(view.veil || 1, i18n);
  return t("murmur.header", { who, what });
}

function wordIn(id: string, locale: Locale, index: VocabIndex | null): string {
  return index?.byId.get(id)?.[locale] ?? id;
}

function otherWordIn(id: string, locale: Locale, index: VocabIndex | null): string {
  const other: Locale = locale === "ar" ? "en" : "ar";
  return index?.byId.get(id)?.[other] ?? "";
}

/** The Murmur phone screen: seats strip, Password card, Rose stakes, Echoes trail, current Ladder, Hunches, and docked input. */
export function MurmurScreen({
  view,
  guests,
  you,
  act,
  demo = false,
}: {
  view: MurmurView;
  guests: PublicGuest[];
  you: string;
  act: Act;
  /** Onlooker mode: neutral view, no controls or private highlights. */
  demo?: boolean;
}) {
  const i18n = useI18n();
  const { t, n: count, rich, locale } = i18n;
  const otherLocale: Locale = locale === "ar" ? "en" : "ar";
  const index = useVocabulary();

  const [text, setText] = useState("");
  const [sel, setSel] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  const clearBlurTimer = () => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  };

  const nm = (id: string | null): string => {
    if (!id) return "";
    if (!demo && id === you) return t("common.you");
    return guests.find((g) => g.id === id)?.name ?? id;
  };

  const keeperGuest = view.keeper ? guests.find((g) => g.id === view.keeper) ?? null : null;
  const isKeeper = !demo && view.keeper === you;
  const hasLeft = !demo && view.left.includes(you);
  const canMurmur = !demo && view.step === "search" && isKeeper && !hasLeft;
  const canHunch = !demo && view.step === "guess" && !isKeeper && !hasLeft && !view.sealed;
  const canType = canMurmur || canHunch;
  const keyboardOpen = useShellKeyboard(canType && focused);

  // Clear pending input when phase, veil, keeping, or seal status changes.
  useEffect(() => {
    setText("");
    setSel(0);
    setMenuOpen(false);
  }, [view.keeping, view.veil, view.step, view.sealed]);

  // Restore the shell viewport immediately when leaving an input step or unmounting.
  useEffect(() => {
    if (!canType) {
      clearBlurTimer();
      setFocused(false);
    }
  }, [canType]);
  useEffect(() => clearBlurTimer, []);

  // Track seen murmur count per Keeping/Veil so only newly added rows ease/blur in.
  const ladderKey = `${view.keeping}-${view.veil}`;
  const seenRef = useRef<{ key: string; count: number }>({ key: ladderKey, count: view.murmurs.length });
  const seenCount = seenRef.current.key === ladderKey ? seenRef.current.count : 0;
  useEffect(() => {
    seenRef.current = { key: ladderKey, count: view.murmurs.length };
  }, [ladderKey, view.murmurs.length]);

  // Haptic tap on Echo landing and Beat 2 opening.
  const prevStateRef = useRef<{ key: string; echoIndex: number | null; step: MurmurView["step"] }>({
    key: ladderKey,
    echoIndex: view.echoIndex,
    step: view.step,
  });
  useEffect(() => {
    const prev = prevStateRef.current;
    const echoLanded = prev.key === ladderKey && prev.echoIndex === null && view.echoIndex !== null;
    const beat2Opened = view.step === "reveal2" && prev.step !== "reveal2";
    prevStateRef.current = { key: ladderKey, echoIndex: view.echoIndex, step: view.step };
    if (!demo && (echoLanded || beat2Opened)) tap();
  }, [demo, ladderKey, view.echoIndex, view.step]);

  const suggestions = useMemo(() => (canType && menuOpen ? suggestionsFor(text, index, locale) : []), [canType, menuOpen, text, index, locale]);
  const resolvedId = useMemo(() => (canType ? resolveVocabularyId(text, index) : null), [canType, text, index]);

  useEffect(() => {
    if (sel >= suggestions.length) setSel(0);
  }, [sel, suggestions.length]);

  const pickSuggestion = (wordObj: IndexedWord) => {
    setText(wordObj[locale]);
    setSel(0);
    setMenuOpen(false);
    inputRef.current?.focus();
  };

  const submitWord = (idOverride?: string | null) => {
    const targetId = idOverride ?? resolvedId;
    if (!targetId) return;
    tap();
    if (canMurmur) act({ type: "murmur", word: targetId });
    else if (canHunch) {
      act({ type: "hunch", word: targetId });
      inputRef.current?.blur();
    }
    setText("");
    setSel(0);
    setMenuOpen(false);
  };

  const word = (id: string) => wordIn(id, locale, index);
  const otherWord = (id: string) => otherWordIn(id, locale, index);
  const murmursLeft = Math.max(0, view.murmursPerVeil - view.murmurs.length);

  const stakesRow = (
    <div className="murmur-stakes" role="list" aria-label={t("murmur.stakesAria")}>
      {view.stakes.map((status, i) => {
        const value = view.keeperRoses[i] ?? i + 1;
        const statusText =
          status === "now"
            ? t("murmur.now")
            : status === "won"
              ? "✓"
              : status === "lost"
                ? "✕"
                : "";
        const statusAria =
          status === "now"
            ? t("murmur.now")
            : status === "won"
              ? t("murmur.stakeWon")
              : status === "lost"
                ? t("murmur.stakeLost")
                : t("murmur.stakeUpcoming");
        return (
          <div
            key={i}
            role="listitem"
            className={`murmur-pip ${status}`}
            aria-label={t("murmur.stakeAria", { veil: veilLabel(i + 1, i18n), n: value, status: statusAria })}
          >
            <span className="murmur-pip-rose" aria-hidden="true">❀</span>
            <span dir="ltr">+{value}</span>
            {statusText && <span className="murmur-pip-st">{statusText}</span>}
          </div>
        );
      })}
    </div>
  );

  const trailList = view.trail.length > 0 && (
    <ul className="murmur-trail" aria-label={t("murmur.trailAria")}>
      {view.trail.map((entry) => (
        <li key={entry.veil} className="murmur-trail-row">
          <span className="murmur-trail-veil">{veilLabel(entry.veil, i18n)}</span>
          {entry.echo ? (
            <>
              <span className="murmur-trail-word">
                {word(entry.echo.word)}{" "}
                <b className="murmur-near" dir="ltr">{entry.echo.nearness.toFixed(1)}%</b>
              </span>
              <span
                className={`murmur-trail-ok${entry.clearedBar ? " cleared" : ""}`}
                aria-label={keyboardOpen ? (entry.clearedBar ? t("murmur.overBar") : t("murmur.underBar")) : undefined}
              >
                {keyboardOpen
                  ? (entry.clearedBar ? "✓" : "✕")
                  : (entry.clearedBar ? t("murmur.overBar") : t("murmur.underBar"))}
              </span>
            </>
          ) : (
            <span className="murmur-trail-word muted">{t("murmur.noEcho")}</span>
          )}
        </li>
      ))}
    </ul>
  );

  // Current Veil's murmurs sorted nearest first, split around the bar.
  const indexedMurmurs = view.murmurs.map((m, i) => ({ ...m, i }));
  const sortedMurmurs = [...indexedMurmurs].sort((a, b) => b.nearness - a.nearness || a.i - b.i);
  const aboveBar = sortedMurmurs.filter((m) => m.nearness >= view.bar);
  const belowBar = sortedMurmurs.filter((m) => m.nearness < view.bar);

  const renderRung = (m: (typeof sortedMurmurs)[number]) => {
    const isEcho = m.i === view.echoIndex;
    const fresh = m.i >= seenCount;
    const miss = m.nearness < view.bar;
    return (
      <div
        key={`${view.keeping}-${view.veil}-${m.i}`}
        className={`murmur-rung${isEcho ? " echo" : ""}${miss ? " miss" : ""}${fresh ? " murmur-fresh" : ""}`}
      >
        <span className="murmur-rung-word">
          <span className="murmur-bar" style={{ width: `${Math.max(6, Math.min(100, m.nearness))}%` }} aria-hidden="true" />
          <span className="murmur-rung-label">{word(m.word)}</span>
        </span>
        <span className="murmur-near" dir="ltr">{m.nearness.toFixed(1)}%</span>
        <span className="murmur-tag2">{isEcho ? t("murmur.echo") : ""}</span>
      </div>
    );
  };

  const listeners = guests.filter((g) => g.id !== view.keeper && !view.left.includes(g.id));

  const verdictContent = (() => {
    if (view.step === "guess") {
      const echo = view.echoIndex !== null ? view.murmurs[view.echoIndex] : null;
      return (
        <>
          {echo ? (
            <>
              {rich("murmur.echoVerdict", { word: word(echo.word) })}
              {!view.clearedBar && (
                <span className="murmur-verdict-sub"> · {t("murmur.underBarNote", { bar: view.bar })}</span>
              )}
            </>
          ) : (
            t("murmur.noEcho")
          )}
          {demo && view.ready && (
            <span className="murmur-verdict-sub"> · {t("murmur.sealedCount", { ready: view.ready.ready, of: view.ready.of })}</span>
          )}
        </>
      );
    }
    if (view.step === "reveal1") return t("murmur.cardsTurn");
    if (view.step === "reveal2") {
      if (view.winners && view.winners.length > 0) return t("murmur.namedIt");
      const keeperGain = view.keeper ? view.veilRoses?.[view.keeper] ?? 0 : 0;
      if (keeperGain > 0) return t("murmur.keeperScores", { name: nm(view.keeper), n: keeperGain });
      if (view.echoIndex !== null && !view.clearedBar) return t("murmur.keeperMissed");
      return t("murmur.missed");
    }
    return null;
  })();

  const dockContent = (() => {
    if (demo || view.step === "done") return null;
    if (canType) {
      return (
        <>
          <div className="murmur-field">
            {suggestions.length > 0 && (
              <div className="murmur-sugg" role="listbox" aria-label={t("murmur.suggestionsAria")}>
                {suggestions.map((w, i) => (
                  <button
                    key={w.id}
                    type="button"
                    role="option"
                    aria-selected={i === sel}
                    className={`murmur-sugg-item${i === sel ? " on" : ""}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      pickSuggestion(w);
                    }}
                  >
                    <span>{w[locale]}</span>
                    <small lang={otherLocale}>{w[otherLocale]}</small>
                  </button>
                ))}
              </div>
            )}
            <input
              ref={inputRef}
              type="text"
              value={text}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={canMurmur ? t("murmur.typeMurmur") : t("murmur.typeHunch")}
              aria-label={canMurmur ? t("murmur.typeMurmur") : t("murmur.typeHunch")}
              onFocus={() => {
                clearBlurTimer();
                setFocused(true);
                setMenuOpen(true);
              }}
              onBlur={() => {
                setMenuOpen(false);
                clearBlurTimer();
                blurTimerRef.current = window.setTimeout(() => {
                  blurTimerRef.current = null;
                  setFocused(false);
                }, 120);
              }}
              onChange={(e) => {
                setText(e.target.value);
                setSel(0);
                setMenuOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && suggestions.length > 0) {
                  e.preventDefault();
                  setSel((prev) => (prev + 1) % suggestions.length);
                } else if (e.key === "ArrowUp" && suggestions.length > 0) {
                  e.preventDefault();
                  setSel((prev) => (prev - 1 + suggestions.length) % suggestions.length);
                } else if (e.key === "Tab" && suggestions[sel]) {
                  e.preventDefault();
                  pickSuggestion(suggestions[sel]!);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (resolvedId) submitWord(resolvedId);
                  else if (suggestions[sel]) pickSuggestion(suggestions[sel]!);
                } else if (e.key === "Escape") {
                  setMenuOpen(false);
                }
              }}
            />
          </div>
          <button
            type="button"
            className="primary"
            disabled={!resolvedId}
            onMouseDown={(e) => {
              if (resolvedId) e.preventDefault();
            }}
            onClick={() => submitWord()}
          >
            {canMurmur ? t("murmur.murmurBtn") : t("murmur.sealHunch")}
            {canMurmur && (
              <span className="murmur-btn-sub">
                {t("murmur.murmursLeft", { left: murmursLeft, total: view.murmursPerVeil, bar: view.bar })}
              </span>
            )}
            {canHunch && view.ready && (
              <span className="murmur-btn-sub">
                {t("murmur.sealedCount", { ready: view.ready.ready, of: view.ready.of })}
              </span>
            )}
          </button>
        </>
      );
    }

    if (view.step === "choose") {
      return (
        <button type="button" className="primary" disabled>
          {isKeeper ? t("murmur.pickOne") : t("murmur.waitingChoose", { name: nm(view.keeper) })}
        </button>
      );
    }
    if (view.step === "search") {
      return (
        <button type="button" className="primary" disabled>
          {t("murmur.keeperSearching", { name: nm(view.keeper) })}
          <span className="murmur-btn-sub">
            {t("murmur.murmursLeft", { left: murmursLeft, total: view.murmursPerVeil, bar: view.bar })}
          </span>
        </button>
      );
    }
    if (view.step === "guess") {
      const label = isKeeper
        ? t("murmur.listenersSealing")
        : view.myHunch
          ? t("murmur.sealedWord", { word: word(view.myHunch) })
          : t("murmur.sealed");
      return (
        <button type="button" className="primary" disabled>
          {label}
          {view.ready && (
            <span className="murmur-btn-sub">
              {t("murmur.sealedCount", { ready: view.ready.ready, of: view.ready.of })}
            </span>
          )}
        </button>
      );
    }
    return (
      <button type="button" className="primary" disabled>
        {view.step === "shown" ? t("murmur.nextKeeper") : t("murmur.revealing")}
      </button>
    );
  })();

  return (
    <div className={`fit murmur-fit${guests.length >= 5 ? " dense" : ""}${demo ? " watched" : ""}`}>
      <ul className="murmur-seats" aria-label={t("murmur.seatsAria")}>
        {guests.map((g) => {
          const keeper = view.step !== "done" && g.id === view.keeper;
          const isYou = !demo && g.id === you;
          const left = view.left.includes(g.id);
          const away = !left && (view.absent.includes(g.id) || g.disconnected);
          const roses = view.roses[g.id] ?? 0;
          const tag = keeper ? t("murmur.keeper") : left ? t("end.left") : away ? t("murmur.away") : "";
          return (
            <li
              key={g.id}
              className={`murmur-seat${keeper ? " keeper" : ""}${isYou ? " mine" : ""}${left ? " left" : away ? " away" : ""}`}
            >
              <MaskIcon mask={g.mask} size={keyboardOpen ? 14 : guests.length >= 5 ? 22 : 26} />
              <span className="murmur-seat-name">{isYou ? t("common.you") : g.name}</span>
              <span className="murmur-seat-roses" aria-label={count("murmur.roses", roses)}>
                <span aria-hidden="true">❀</span> {roses}
              </span>
              <span className="murmur-seat-tag">{tag}</span>
            </li>
          );
        })}
      </ul>

      <div className="murmur-stage">
        {view.step === "choose" && (
          isKeeper && view.choices ? (
            <div className="murmur-choose">
              <p className="murmur-hint">{t("murmur.chooseHint")}</p>
              <div className="murmur-cards">
                {view.choices.map((pwId) => (
                  <button
                    key={pwId}
                    type="button"
                    className="murmur-card"
                    onClick={() => {
                      tap();
                      act({ type: "choose", password: pwId });
                    }}
                  >
                    <span className="serif">{word(pwId)}</span>
                    <small lang={otherLocale}>{otherWord(pwId)}</small>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="murmur-choose">
              <div className="murmur-card waiting">
                {keeperGuest && <MaskIcon mask={keeperGuest.mask} size={34} />}
                <span>{t("murmur.waitingChoose", { name: nm(view.keeper) })}</span>
              </div>
            </div>
          )
        )}

        {view.step === "shown" && (
          <div className="murmur-shown">
            <div className="murmur-big-pw">
              <p className="murmur-hint">
                {isKeeper ? t("murmur.yourPasswordWas") : t("murmur.passwordWas", { name: nm(view.keeper) })}
              </p>
              <div className="murmur-pw-huge serif">{view.password ? word(view.password) : ""}</div>
              {view.password && otherWord(view.password) && (
                <div className="murmur-pw-pair" lang={otherLocale}>{otherWord(view.password)}</div>
              )}
              {view.keeper && view.left.includes(view.keeper) && (
                <p className="murmur-hint">{t("murmur.keeperLeftNote", { name: nm(view.keeper) })}</p>
              )}
            </div>
            {stakesRow}
            {trailList}
          </div>
        )}

        {(view.step === "search" || view.step === "guess" || view.step === "reveal1" || view.step === "reveal2") && (
          <>
            <div className="murmur-head-strip">
              <div className="murmur-pw-row">
                {keeperGuest && <MaskIcon mask={keeperGuest.mask} size={keyboardOpen ? 18 : 26} />}
                <div className={`murmur-pw-card${view.password ? " open" : ""}`}>
                  <small>{t("murmur.passwordLabel")}</small>
                  {view.password ? (
                    <b className="serif">{word(view.password)}</b>
                  ) : (
                    <span className="murmur-seal big" aria-label={t("murmur.passwordSealed")}>?</span>
                  )}
                </div>
              </div>

              {stakesRow}
            </div>
            {trailList}

            <div className="murmur-lad" aria-label={t("murmur.ladderAria")}>
              {aboveBar.map(renderRung)}
              <div className="murmur-thread">{t("murmur.barLine", { bar: view.bar })}</div>
              {belowBar.map(renderRung)}
              {view.step === "search" && murmursLeft > 0 && (
                <div className="murmur-dots">
                  <span className="murmur-dots-row" aria-hidden="true">
                    {Array.from({ length: murmursLeft }, (_, idx) => <i key={idx} />)}
                  </span>
                  <span>{t("murmur.murmursLeft", { left: murmursLeft, total: view.murmursPerVeil, bar: view.bar })}</span>
                </div>
              )}
            </div>

            {view.step === "search" && view.murmurs.length === 0 && (
              <p className="murmur-hint">
                {isKeeper ? t("murmur.searchHintKeeper") : t("murmur.keeperSearching", { name: nm(view.keeper) })}
              </p>
            )}

            {(view.step === "guess" || view.step === "reveal1" || view.step === "reveal2") && (
              <>
                <div className="murmur-verdict" role="status">{verdictContent}</div>
                <div className="murmur-hunches" role="list" aria-label={t("murmur.hunchesAria")}>
                  {listeners.map((g) => {
                    const isMine = !demo && g.id === you;
                    let cls = "";
                    let body: React.ReactNode = "…";
                    let mark: React.ReactNode = null;
                    if (view.step === "guess") {
                      if (isMine) {
                        if (view.sealed && view.myHunch) {
                          cls = "mine";
                          body = word(view.myHunch);
                        }
                      } else {
                        cls = "sealed";
                        body = <span className="murmur-seal sm" aria-label={t("murmur.hunchSealed")}>✦</span>;
                      }
                    } else {
                      const hunchId = view.hunches?.[g.id] ?? null;
                      const ok = view.step === "reveal2" && Boolean(view.winners?.includes(g.id));
                      body = hunchId ? word(hunchId) : <span className="muted" aria-label={t("murmur.hunchNone")}>—</span>;
                      if (ok) {
                        cls = "right";
                        const gain = view.veilRoses?.[g.id] ?? view.listenerRoses[view.veil - 1] ?? 0;
                        mark = (
                          <span className="murmur-hunch-mark" dir="ltr">
                            ✓ <span aria-hidden="true">❀</span> +{gain}
                          </span>
                        );
                      }
                    }
                    return (
                      <div key={g.id} role="listitem" className={`murmur-hunch${cls ? ` ${cls}` : ""}`}>
                        <MaskIcon mask={g.mask} size={22} />
                        <div className="murmur-hunch-txt">
                          <span className="murmur-hunch-who">{isMine ? t("common.you") : g.name}</span>
                          <div className="murmur-hunch-word">{body}</div>
                        </div>
                        {mark}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {!demo && dockContent && <DockSlot>{dockContent}</DockSlot>}
    </div>
  );
}

/** The Murmur's unmasking: each Keeping in seat order with Password, Murmurs, Echoes, Hunches, Roses, and 5 nearest words. */
export function MurmurUnmasked({
  unmasking,
  guests,
  you,
  demo,
}: {
  unmasking: MurmurUnmasking;
  guests: PublicGuest[];
  you: string;
  demo: boolean;
}) {
  const i18n = useI18n();
  const { t, n: count, locale } = i18n;
  const otherLocale: Locale = locale === "ar" ? "en" : "ar";
  const index = useVocabulary();
  const word = (id: string) => wordIn(id, locale, index);
  const otherWord = (id: string) => otherWordIn(id, locale, index);
  const nm = (id: string) => {
    if (!demo && id === you) return t("common.you");
    return guests.find((g) => g.id === id)?.name ?? id;
  };

  return (
    <div className="murmur-unmask">
      <p className="murmur-unmask-totals" role="status" aria-label={t("murmur.unmaskTotals")}>
        {guests.map((g, idx) => {
          const r = unmasking.roses[g.id] ?? 0;
          const rh = unmasking.rightHunches[g.id] ?? 0;
          return (
            <span key={g.id} className="murmur-unmask-total">
              {idx > 0 && <span aria-hidden="true"> · </span>}
              <MaskIcon mask={g.mask} size={16} /> {nm(g.id)} <span aria-hidden="true">❀</span> {r} ({count("murmur.unmaskRightHunches", rh)})
            </span>
          );
        })}
      </p>

      <ol className="murmur-unmask-list">
        {unmasking.keepings.map((k, kIdx) => {
          const keeperGuest = guests.find((g) => g.id === k.keeper);
          const isYou = !demo && k.keeper === you;
          return (
            <li key={`${k.keeper}-${kIdx}`} className="murmur-unmask-keeping">
              <div className="murmur-unmask-head">
                <span className="murmur-unmask-keeper">
                  {keeperGuest && <MaskIcon mask={keeperGuest.mask} size={22} />}
                  <span>{isYou ? t("murmur.unmaskYourKeeping") : t("murmur.unmaskKeeping", { name: nm(k.keeper) })}</span>
                  {k.keeperLeft && <span className="murmur-unmask-left">{t("end.left")}</span>}
                </span>
                <span className="murmur-unmask-pw">
                  <b className="serif">{word(k.password)}</b>
                  {otherWord(k.password) && <small lang={otherLocale}>{otherWord(k.password)}</small>}
                </span>
              </div>

              {k.veils.length === 0 ? (
                <p className="small muted murmur-unmask-empty">
                  {k.keeperLeft ? t("murmur.keeperLeftNote", { name: nm(k.keeper) }) : t("murmur.unmaskNoMurmurs")}
                </p>
              ) : (
                <div className="murmur-unmask-veils">
                  {k.veils.map((v) => {
                    const keeperRoses = v.roses[k.keeper] ?? 0;
                    const hunchEntries = Object.entries(v.hunches);
                    return (
                      <div key={v.veil} className="murmur-unmask-veil">
                        <div className="murmur-unmask-vhead">
                          <span>{veilLabel(v.veil, i18n)}</span>
                          {keeperRoses > 0 && (
                            <span className="murmur-unmask-gain" dir="ltr">
                              {nm(k.keeper)} ❀ +{keeperRoses}
                            </span>
                          )}
                        </div>
                        {v.murmurs.length > 0 ? (
                          <div className="murmur-chips">
                            {v.murmurs.map((m, mIdx) => {
                              const isEcho = v.echoIndex === mIdx;
                              return (
                                <span key={`${m.word}-${mIdx}`} className={`murmur-chip${isEcho ? " echo" : ""}`}>
                                  {isEcho && <span aria-hidden="true">◆ </span>}
                                  {word(m.word)} <b dir="ltr">{m.nearness.toFixed(1)}%</b>
                                  {isEcho && <span className="murmur-chip-tag"> · {t("murmur.echo")}</span>}
                                </span>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="small muted murmur-unmask-empty">{t("murmur.unmaskNoMurmurs")}</p>
                        )}
                        {hunchEntries.length > 0 && (
                          <div className="murmur-unmask-hunches">
                            {hunchEntries.map(([gId, h]) => {
                              const gain = v.roses[gId] ?? 0;
                              return (
                                <span key={gId} className={`murmur-unmask-hunch${h.right ? " right" : ""}`}>
                                  <span>{nm(gId)}: {h.word ? word(h.word) : "—"}</span>
                                  {h.right && <b dir="ltr"> ✓ ❀ +{gain}</b>}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {k.nearest.length > 0 && (
                <div className="murmur-unmask-nearest">
                  <span className="small muted">{t("murmur.unmaskFiveNearest")}:</span>
                  <div className="murmur-chips">
                    {k.nearest.map((n) => (
                      <span key={n.word} className="murmur-chip near">
                        {word(n.word)} <b dir="ltr">{n.nearness.toFixed(1)}%</b>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
