import { useEffect, useRef, useState, type CSSProperties } from "react";
import { applyMove, isCommissionMet } from "../engine/folly/board";
import { FOLLY_CSS_VARS, follyBlockCssClass, follyBlockLabel } from "../shared/folly-palette";
import { signedIsolated } from "../shared/signed";
import type { ClientAction, FollyBlock, FollyBoard, FollyMove, FollyUnmasking, FollyView, PublicGuest } from "../shared/types";
import { useI18n, type I18n } from "./i18n";
import { MaskIcon } from "./mask";
import { DockSlot, Sheet } from "./shell";

type Act = (action: ClientAction) => void;

const tap = () => { try { navigator.vibrate?.(12); } catch { /* no haptics here */ } };
const buzz = () => { try { navigator.vibrate?.([30, 40, 30]); } catch { /* no haptics here */ } };

function moveDescription(move: FollyMove, t: I18n["t"]): string {
  return move.type === "lift"
    ? t("folly.unmask.moveLift", { count: move.count, from: move.from + 1, to: move.to + 1 })
    : t("folly.unmask.moveFlip", { count: move.count, plinth: move.plinth + 1 });
}

function moveNotation(move: FollyMove): string {
  return move.type === "lift"
    ? `↑${move.count} ${move.from + 1}→${move.to + 1}`
    : `⟲${move.count} #${move.plinth + 1}`;
}

function guestName(guests: PublicGuest[], id: string, you: string, demo: boolean, t: I18n["t"]): string {
  const g = guests.find((x) => x.id === id);
  if (!g) return id;
  return !demo && g.id === you ? t("common.you") : g.name;
}

interface Selection {
  plinth: number;
  count: number;
}

interface MovedAnim {
  plinth: number;
  count: number;
  flip: boolean;
  key: number;
}

interface DragState {
  plinth: number;
  count: number;
  x0: number;
  y0: number;
  ox: number;
  oy: number;
  x: number;
  y: number;
  width: number;
  blockHeight: number;
  blocks: FollyBlock[];
  active: boolean;
  over: number | null;
}

/** A compact 4-stack board used in the unmasking and the house's way replay. */
function FollyMiniBoard({ board, moved }: { board: FollyBoard; moved?: { plinth: number; count: number; flip: boolean } | null }) {
  const { t } = useI18n();
  return (
    <div className="folly-mini" style={FOLLY_CSS_VARS as CSSProperties} dir="ltr" role="group" aria-label={t("folly.boardAria")}>
      {board.map((stack, s) => (
        <div key={s} className="folly-col">
          {stack.map((blk, i) => {
            const isMoved = moved && moved.plinth === s && i < moved.count;
            return (
              <div
                key={blk.id}
                className={`folly-blk ${follyBlockCssClass(blk)}${isMoved ? (moved.flip ? " flipped" : " moved") : ""}`}
                dir="ltr"
              >
                {follyBlockLabel(blk)}
              </div>
            );
          })}
          <div className="folly-floor" aria-hidden="true">=</div>
        </div>
      ))}
    </div>
  );
}

/** One guest strip: mask, name (plus Mason/away tag), Laurels, and Pledge chip. */
function GuestStrip({
  guest,
  view,
  you,
  demo,
  compact = false,
}: {
  guest: PublicGuest;
  view: FollyView;
  you: string;
  demo: boolean;
  compact?: boolean;
}) {
  const { t, n: plural } = useI18n();
  const id = guest.id;
  const name = !demo && id === you ? t("common.you") : guest.name;
  const pledge = view.pledges[id];
  const isLowest = view.lowest?.guest === id;
    const isMason = view.mason === id && view.step === "build";
  const hasLeft = view.left.includes(id);
  const away = !hasLeft && (view.absent.includes(id) || !!guest.disconnected);
  const laurels = view.laurels[id] ?? 0;
  const showPlaceholder = !pledge && !hasLeft && (view.step === "opening" || view.step === "undercut");

  return (
    <div className={`folly-guest${isMason ? " mason" : ""}${away ? " away" : ""}${hasLeft ? " left" : ""}${compact ? " compact" : ""}`}>
      <MaskIcon mask={guest.mask} size={compact ? 20 : 26} />
      <span className="folly-who">
        <span className="folly-name">
          <span className="folly-name-label">{name}</span>
          {isMason && <span className="folly-tag"> · {t("folly.mason")}</span>}
          {hasLeft ? <span className="folly-tag"> · {t("folly.left")}</span> : away && <span className="folly-tag"> · {t("folly.away")}</span>}
        </span>
        <span className="folly-pts">
          {plural("folly.laurels", Math.abs(laurels), { signed: signedIsolated(laurels) })}
        </span>
      </span>
      {pledge ? (
        <span className={`folly-pledge${isLowest ? " low" : ""}`} dir="ltr" aria-label={t("folly.pledgeAria", { n: pledge.moves })}>
          {pledge.moves}
          {pledge.undercut && <sup>{t("folly.undercutBadge")}</sup>}
        </span>
      ) : showPlaceholder ? (
        <span className="folly-pledge none" aria-hidden="true">·</span>
      ) : null}
    </div>
  );
}

/** The Folly screen: Commission panels + Narrator caption, rival/your strips, Jewel block board, and Pledging/Building dock. */
export function FollyScreen({
  view,
  guests,
  you,
  now,
  act,
  demo = false,
}: {
  view: FollyView;
  guests: PublicGuest[];
  you: string;
  now?: number;
  act: Act;
  demo?: boolean;
}) {
  const { t, n: plural } = useI18n();
  const me = guests.find((g) => g.id === you) ?? guests[0]!;
  const rivals = guests.filter((g) => g.id !== me.id);
  const topSeats = demo ? guests : rivals;
  const hasLeftMe = !demo && view.left.includes(me.id);
  const isMason = !demo && !hasLeftMe && view.step === "build" && view.mason === me.id;
  const movesAllowed = view.movesAllowed ?? 0;
  const canMove = isMason && view.movesUsed < movesAllowed;

  const [pick, setPick] = useState<number | null>(null);
  const [sel, setSel] = useState<Selection | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [movedAnim, setMovedAnim] = useState<MovedAnim | null>(null);
  const [allUsedHint, setAllUsedHint] = useState(false);

  const boardRef = useRef<HTMLDivElement>(null);
  const [blockHeight, setBlockHeight] = useState(36);
  const lastTapRef = useRef<{ plinth: number; count: number; t: number }>({ plinth: -1, count: 0, t: 0 });
  const animCounterRef = useRef(0);
  const prevViewRef = useRef<{ commission: number; step: FollyView["step"]; movesLen: number; undercutCount: number } | null>(null);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  const nameOf = (id: string) => guestName(guests, id, you, demo, t);

  // Reset per-Commission and per-step local interaction state.
  useEffect(() => {
    setPick(null);
    setSel(null);
    setDrag(null);
    setAllUsedHint(false);
  }, [view.commissionNumber]);

  useEffect(() => {
    if (view.step !== "build") {
      setSel(null);
      setDrag(null);
      setAllUsedHint(false);
    }
  }, [view.step]);

  useEffect(() => {
    if (view.movesUsed < movesAllowed) setAllUsedHint(false);
  }, [view.movesUsed, movesAllowed]);

  // Trigger move settle/flip animations and Undercut haptic buzz on view transitions.
  useEffect(() => {
    const prev = prevViewRef.current;
    const undercutCount = Object.values(view.pledges).filter((p) => p.undercut).length;
    prevViewRef.current = {
      commission: view.commissionNumber,
      step: view.step,
      movesLen: view.moves.length,
      undercutCount,
    };
    if (!prev || prev.commission !== view.commissionNumber) return;

    if ((prev.step === "opening" && view.step === "undercut") || undercutCount > prev.undercutCount) {
      buzz();
    }

    if (prev.step === "build" && view.step === "build" && view.moves.length > prev.movesLen) {
      const last = view.moves[view.moves.length - 1]!;
      const plinth = last.type === "lift" ? last.to : last.plinth;
      const anim: MovedAnim = {
        plinth,
        count: last.count,
        flip: last.type === "flip",
        key: ++animCounterRef.current,
      };
      setMovedAnim(anim);
      const timer = setTimeout(() => {
        setMovedAnim((cur) => (cur?.key === anim.key ? null : cur));
      }, 580);
      return () => clearTimeout(timer);
    }
  }, [view]);

  // Responsive block height scaled to the tallest stack inside the board container.
  const maxStackLen = Math.max(5, ...view.board.map((s) => s.length));
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const update = () => {
      const h = el.clientHeight - 44 - 30;
      const next = Math.max(14, Math.min(52, Math.floor(h / maxStackLen) - 3));
      setBlockHeight(next);
    };
    update();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [maxStackLen]);

  const sendMove = (move: FollyMove) => {
    if (!canMove) {
      setSel(null);
      setAllUsedHint(true);
      return;
    }
    tap();
    setSel(null);
    act(move);
  };

  // Global pointer listeners during active block drag/tap tracking.
  const dragActive = drag !== null;
  useEffect(() => {
    if (!dragActive) return;
    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;
      if (!cur.active && Math.hypot(e.clientX - cur.x0, e.clientY - cur.y0) < 8) return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const colEl = under?.closest("[data-folly-col]") as HTMLElement | null;
      const over = colEl ? Number(colEl.dataset.follyCol) : null;
      if (!cur.active) setSel(null);
      setDrag({
        ...cur,
        active: true,
        x: e.clientX - cur.ox,
        y: e.clientY - cur.oy,
        over: over !== null && Number.isInteger(over) ? over : null,
      });
    };
    const onUp = () => {
      const cur = dragRef.current;
      setDrag(null);
      if (!cur) return;
      if (cur.active) {
        if (cur.over !== null && cur.over !== cur.plinth) {
          sendMove({ type: "lift", from: cur.plinth, to: cur.over, count: cur.count });
        }
        return;
      }
      // Tap or double-tap on block.
      const now = Date.now();
      const prevTap = lastTapRef.current;
      if (prevTap.plinth === cur.plinth && prevTap.count === cur.count && now - prevTap.t < 350 && cur.count >= 2) {
        lastTapRef.current = { plinth: -1, count: 0, t: 0 };
        sendMove({ type: "flip", plinth: cur.plinth, count: cur.count });
        return;
      }
      lastTapRef.current = { plinth: cur.plinth, count: cur.count, t: now };
      if (sel && sel.plinth !== cur.plinth) {
        sendMove({ type: "lift", from: sel.plinth, to: cur.plinth, count: sel.count });
        return;
      }
      setSel(sel && sel.plinth === cur.plinth && sel.count === cur.count ? null : { plinth: cur.plinth, count: cur.count });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  });

  const handleBlockPointerDown = (e: React.PointerEvent<HTMLDivElement>, plinth: number, index: number) => {
    if (!isMason) return;
    if ((e.target as HTMLElement).closest(".folly-flippill")) return;
    if (!canMove) {
      setSel(null);
      setAllUsedHint(true);
      return;
    }
    e.preventDefault();
    const colEl = e.currentTarget.parentElement;
    const blockEls = colEl ? [...colEl.querySelectorAll<HTMLElement>(".folly-blk")] : [];
    const topEl = blockEls[0] ?? e.currentTarget;
    const rect = topEl.getBoundingClientRect();
    const blocks = view.board[plinth]!.slice(0, index + 1);
    setDrag({
      plinth,
      count: index + 1,
      x0: e.clientX,
      y0: e.clientY,
      ox: e.clientX - rect.left,
      oy: e.clientY - rect.top,
      x: rect.left,
      y: rect.top,
      width: rect.width,
      blockHeight: e.currentTarget.offsetHeight,
      blocks,
      active: false,
      over: null,
    });
  };

  const handleColumnClick = (plinth: number) => {
    if (!canMove || !sel || sel.plinth === plinth) return;
    sendMove({ type: "lift", from: sel.plinth, to: plinth, count: sel.count });
  };

  const inGrace =
    view.step === "build" &&
    !!view.mason &&
    view.absent.includes(view.mason) &&
    !view.left.includes(view.mason);
  const graceSeconds =
    inGrace && view.deadline !== null && now !== undefined
      ? Math.max(0, Math.ceil((view.deadline - now) / 1000))
      : 5;

  // Narrator one-line caption below the Commission panels.
  const caption = (() => {
    if (view.step === "opening") return t("folly.caption.opening");
    if (view.step === "undercut" && view.lowest) {
      return t("folly.caption.undercut", { name: nameOf(view.lowest.guest), n: view.lowest.moves });
    }
    if (view.step === "build" && view.mason && view.movesAllowed !== null) {
      if (inGrace) {
        return t("folly.caption.buildGrace", { name: nameOf(view.mason), seconds: graceSeconds });
      }
      if (isMason) {
        return allUsedHint
          ? t("folly.caption.allUsed")
          : t("folly.caption.buildYou", { moves: plural("folly.movesCount", view.movesAllowed) });
      }
      return t("folly.caption.buildOther", { name: nameOf(view.mason), moves: plural("folly.movesCount", view.movesAllowed) });
    }
    if (view.step === "result" && view.lastResult) {
      if (view.lastResult.delta === 0 && !view.lastResult.stood) {
        return t("folly.caption.masonLeft", { name: nameOf(view.lastResult.mason) });
      }
      return t(view.lastResult.stood ? "folly.caption.resultStood" : "folly.caption.resultFell");
    }
    return "";
  })();

  const standing = view.commission ? isCommissionMet(view.board, view.commission) : false;
  const myPledge = view.pledges[me.id];
  const low = view.lowest;
  const pickValid = pick !== null && (!low || pick < low.moves);

  return (
    <div className={`fit folly-fit${demo ? " watched" : ""}`} aria-label={t("folly.aria", { n: view.commissionNumber })}>
      {/* Commission header */}
      <div className="folly-commission">
        <div className="folly-kick">
          {t("folly.commission", { n: view.commissionNumber })}
          {view.consecutiveSkips > 0 && ` · ${t("folly.skipsInRow", { n: view.consecutiveSkips })}`}
        </div>
        {view.commission && (
          <div className="folly-comm-cards" dir="ltr">
            <div className="folly-comm-card">
              <small>{t("folly.build")}</small>
              <b>{view.commission.number}</b>
            </div>
            <div className="folly-comm-card">
              <small>{t("folly.height")}</small>
              <b>{view.commission.height}</b>
            </div>
          </div>
        )}
        <div className={`folly-caption${inGrace ? " grace" : ""}`} role="status">{caption}</div>
      </div>

      {/* Rival strip(s) above board, or all seats in a neutral table layout for onlookers */}
      <div className={`folly-guests${topSeats.length > 2 ? " crowded" : ""}${topSeats.length === 4 ? " four" : ""}`}>
        {topSeats.map((r) => (
          <GuestStrip key={r.id} guest={r} view={view} you={you} demo={demo} compact={topSeats.length > 2} />
        ))}
      </div>

      {/* The 4-stack Jewel block board */}
      <div
        ref={boardRef}
        className={`folly-board${!isMason ? " locked" : ""}`}
        style={{ ...FOLLY_CSS_VARS, "--bh": `${blockHeight}px` } as CSSProperties}
        dir="ltr"
        role="group"
        aria-label={t("folly.boardAria")}
      >
        {view.board.map((stack, s) => {
          const isOver = drag?.active && drag.over === s && drag.plinth !== s;
          return (
            <div
              key={s}
              data-folly-col={s}
              className={`folly-col${isOver ? " over" : ""}`}
              aria-label={t("folly.plinthAria", { n: s + 1 })}
              onClick={() => handleColumnClick(s)}
            >
              {stack.map((blk, i) => {
                const isSel = isMason && sel?.plinth === s && i < sel.count;
                const isLifting = drag?.active && drag.plinth === s && i < drag.count;
                const isMoved = movedAnim && movedAnim.plinth === s && i < movedAnim.count;
                const showFlipPill = isMason && i === 0 && sel && sel.plinth === s && sel.count >= 2 && !drag?.active;
                return (
                  <div
                    key={movedAnim && isMoved ? `${blk.id}-${movedAnim.key}` : blk.id}
                    className={`folly-blk ${follyBlockCssClass(blk)}${isSel ? " sel" : ""}${isLifting ? " lifting" : ""}${isMoved ? (movedAnim.flip ? " flipped" : " moved") : ""}`}
                    dir="ltr"
                    onPointerDown={(e) => handleBlockPointerDown(e, s, i)}
                  >
                    {follyBlockLabel(blk)}
                    {showFlipPill && (
                      <button
                        type="button"
                        className="folly-flippill"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          sendMove({ type: "flip", plinth: s, count: sel.count });
                        }}
                      >
                        ⟲ {t("folly.flipPill", { n: sel.count })}
                      </button>
                    )}
                  </div>
                );
              })}
              <div className="folly-floor" aria-hidden="true">=</div>
            </div>
          );
        })}
      </div>

      {/* Hint line for Mason when nothing is selected */}
      {canMove && !sel && <div className="folly-hint">{t("folly.hint")}</div>}

      {/* Your strip below board (guests only; onlookers see all seats above in neutral table order) */}
      {!demo && (
        <div className="folly-guests">
          <GuestStrip guest={me} view={view} you={you} demo={demo} />
        </div>
      )}

      {/* Floating drag ghost */}
      {drag?.active && (
        <div
          className="folly-ghost"
          dir="ltr"
          style={{ ...FOLLY_CSS_VARS, left: `${drag.x}px`, top: `${drag.y}px`, width: `${drag.width}px` } as CSSProperties}
          aria-hidden="true"
        >
          {drag.blocks.map((blk) => (
            <div
              key={blk.id}
              className={`folly-blk ${follyBlockCssClass(blk)}`}
              style={{ height: `${drag.blockHeight}px` }}
            >
              {follyBlockLabel(blk)}
            </div>
          ))}
        </div>
      )}

      {/* Result banner */}
      {view.step === "result" && view.lastResult && (
        <div className="folly-banner" role="status">
          <h3>
            {view.lastResult.stood
              ? t("folly.builtTitle", { name: nameOf(view.lastResult.mason), number: view.commission?.number ?? "", height: view.commission?.height ?? "" })
              : t("folly.fellTitle", { name: nameOf(view.lastResult.mason) })}
          </h3>
          <div className={`folly-delta ${view.lastResult.delta > 0 ? "up" : view.lastResult.delta < 0 ? "down" : ""}`} dir="ltr">
            {view.lastResult.delta > 0 ? `+${view.lastResult.delta}` : signedIsolated(view.lastResult.delta)}
          </div>
          <div className="folly-banner-sub">
            {t("folly.resultSub", { moves: view.lastResult.moves, pledge: view.lastResult.pledge })}
            {view.lastResult.undercut && ` · ${t("folly.fromUndercut")}`}
          </div>
        </div>
      )}

      {/* Dock controls */}
      {!demo && !hasLeftMe && (view.step === "opening" || view.step === "undercut") && (
        <DockSlot>
          {myPledge ? (
            <>
              <p className="folly-note" role="status">
                {t(myPledge.undercut ? "folly.pledgedUndercutNote" : "folly.pledgedNote", { n: myPledge.moves })}
              </p>
              <button type="button" className="primary" disabled>
                {t("folly.pledgedButton")}
              </button>
            </>
          ) : (
            <>
              <div className="folly-nums" dir="ltr" role="group" aria-label={t("folly.pledgesAria")}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={pick === n ? "on" : undefined}
                    disabled={!!low && n >= low.moves}
                    aria-pressed={pick === n}
                    onClick={() => setPick(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="primary"
                disabled={!pickValid}
                onClick={() => {
                  if (!pickValid || pick === null) return;
                  tap();
                  act({ type: "pledge", moves: pick });
                }}
              >
                {pickValid && pick !== null
                  ? t("folly.pledgeConfirm", { n: pick })
                  : low
                    ? t("folly.undercutPrompt", { n: low.moves })
                    : t("folly.pickPrompt")}
              </button>
            </>
          )}
        </DockSlot>
      )}

      {!demo && view.step === "build" && (
        <DockSlot>
          {isMason ? (
            <>
              <div className="folly-tools">
                <span className="folly-count">
                  {t("folly.movesCounter", { used: view.movesUsed, allowed: movesAllowed })}
                  {view.movesUsed >= movesAllowed && ` · ${t("folly.allUsed")}`}
                  {standing && <b className="folly-standing"> · ✓ {t("folly.standing")}</b>}
                </span>
                <button type="button" className="secondary" disabled={view.movesUsed === 0} onClick={() => act({ type: "undo" })}>
                  ↶ {t("folly.undo")}
                </button>
                <button type="button" className="secondary" disabled={view.movesUsed === 0} onClick={() => act({ type: "reset" })}>
                  {t("folly.reset")}
                </button>
              </div>
              <p id="folly-submit-note" className="folly-note">{t("folly.submitNote")}</p>
              <button type="button" className="primary" aria-describedby="folly-submit-note" onClick={() => act({ type: "done" })}>
                {t("folly.done")}
              </button>
            </>
          ) : (
            <>
              <p className="folly-note" role="status">
                {t("folly.watchingBuild", {
                  name: view.mason ? nameOf(view.mason) : "",
                  used: view.movesUsed,
                  allowed: movesAllowed,
                })}
              </p>
              <button type="button" className="primary" disabled>
                {t("folly.watching")}
              </button>
            </>
          )}
        </DockSlot>
      )}

      {!demo && view.step === "result" && (
        <DockSlot>
          <button type="button" className="primary" disabled>
            {t("folly.nextCommission")}
          </button>
        </DockSlot>
      )}
    </div>
  );
}

/** The unmasking: final Laurels, final board, every Commission's Pledges/Mason/result, and "The house's ways" stepper sheet. */
export function FollyUnmasked({
  unmasking,
  guests,
  you,
  demo = false,
}: {
  unmasking: FollyUnmasking;
  guests: PublicGuest[];
  you: string;
  demo?: boolean;
}) {
  const { t, n: plural } = useI18n();
  const [wayIndex, setWayIndex] = useState<number | null>(null);
  const [wayStep, setWayStep] = useState(0);

  const nameOf = (id: string) => guestName(guests, id, you, demo, t);

  const ordered = [...guests].sort(
    (a, b) => (unmasking.laurels[b.id] ?? 0) - (unmasking.laurels[a.id] ?? 0) || (unmasking.stoodCount[b.id] ?? 0) - (unmasking.stoodCount[a.id] ?? 0),
  );

  const activeEntry = wayIndex !== null ? unmasking.commissions[wayIndex] ?? null : null;
  const wayBoard = (() => {
    if (!activeEntry) return null;
    let cur = activeEntry.startBoard;
    for (let i = 0; i < wayStep && i < activeEntry.house.length; i++) {
      const res = applyMove(cur, activeEntry.house[i]!);
      if (res.ok) cur = res.board;
    }
    return cur;
  })();
  const wayLastMove = activeEntry && wayStep > 0 ? activeEntry.house[wayStep - 1] ?? null : null;
  const wayMoved = wayLastMove
    ? {
        plinth: wayLastMove.type === "lift" ? wayLastMove.to : wayLastMove.plinth,
        count: wayLastMove.count,
        flip: wayLastMove.type === "flip",
      }
    : null;

  return (
    <div className="folly-unmask">
      <ul className="folly-unmask-ranks">
        {ordered.map((g) => {
          const laurels = unmasking.laurels[g.id] ?? 0;
          const built = unmasking.stoodCount[g.id] ?? 0;
          return (
            <li key={g.id} className="folly-unmask-rank">
              <MaskIcon mask={g.mask} size={24} />
              <span>{nameOf(g.id)}</span>
              <small className="muted">{plural("folly.unmask.builtCount", built)}</small>
              <b className="folly-unmask-pts" dir="ltr">
                {plural("folly.laurels", Math.abs(laurels), { signed: signedIsolated(laurels) })}
              </b>
            </li>
          );
        })}
      </ul>

      <h4 className="folly-unmask-heading">{t("folly.unmask.finalBoard")}</h4>
      <FollyMiniBoard board={unmasking.board} />

      <h4 className="folly-unmask-heading">{t("folly.unmask.housesWay")} · {t("folly.unmask.commissions")}</h4>
      <div className="folly-unmask-list">
        {unmasking.commissions.map((entry, idx) => (
          <button
            key={entry.commissionNumber}
            type="button"
            className="folly-hist"
            onClick={() => {
              setWayIndex(idx);
              setWayStep(0);
            }}
          >
            <span className="folly-hist-top">
              <span className="folly-hist-commission" dir="ltr">
                {t("folly.unmask.commLine", { number: entry.commission.number, height: entry.commission.height })}
              </span>
              <span>
                {entry.skipped || !entry.mason
                  ? t("folly.unmask.skipped")
                  : (
                    <>
                      {t(entry.stood ? "folly.unmask.builtIt" : "folly.unmask.fellShort", { name: nameOf(entry.mason) })}{" "}
                      <b className={entry.laurelDelta > 0 ? "up" : entry.laurelDelta < 0 ? "down" : ""} dir="ltr">
                        {entry.laurelDelta > 0 ? `+${entry.laurelDelta}` : signedIsolated(entry.laurelDelta)}
                      </b>
                    </>
                  )}
              </span>
            </span>
            <span className="folly-hist-sub">
              {entry.pledges.length > 0
                ? entry.pledges.map((p) => `${nameOf(p.guest)} ${p.moves}${p.undercut ? t("folly.undercutBadge") : ""}`).join(" · ")
                : t("folly.unmask.noPledge")}
              {" — "}
              {t("folly.unmask.housesWayCount", { n: plural("folly.movesCount", entry.house.length) })} ›
            </span>
            {!entry.skipped && entry.mason && (
              <span className="folly-hist-moves">
                {t("folly.unmask.masonMovesLabel")}{" "}
                {entry.moves.length === 0
                  ? t("folly.unmask.noMoves")
                  : (
                    <>
                      {plural("folly.movesCount", entry.moves.length)}
                      {" · "}
                      <span dir="ltr">{entry.moves.map(moveNotation).join(", ")}</span>
                    </>
                  )}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeEntry && wayBoard && (
        <Sheet label={t("folly.unmask.wayTitle", { n: activeEntry.commissionNumber })} onClose={() => setWayIndex(null)}>
          <h3 className="sheet-title">{t("folly.unmask.wayTitle", { n: activeEntry.commissionNumber })}</h3>
          <p className="small muted">
            {t("folly.unmask.wayMeta", {
              number: activeEntry.commission.number,
              height: activeEntry.commission.height,
              moves: plural("folly.movesCount", activeEntry.house.length),
            })}
          </p>
          <FollyMiniBoard board={wayBoard} moved={wayMoved} />
          <p className="folly-way-step" role="status">
            {wayStep === 0
              ? t("folly.unmask.wayStart")
              : `${wayStep}. ${moveDescription(activeEntry.house[wayStep - 1]!, t)}${wayStep === activeEntry.house.length && isCommissionMet(wayBoard, activeEntry.commission) ? " ✓" : ""}`}
          </p>
          <div className="folly-way-nav">
            <button type="button" className="secondary" disabled={wayStep === 0} onClick={() => setWayStep((s) => Math.max(0, s - 1))}>
              ‹ {t("folly.unmask.back")}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={wayStep >= activeEntry.house.length}
              onClick={() => setWayStep((s) => Math.min(activeEntry.house.length, s + 1))}
            >
              {t("folly.unmask.next")} ›
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
