import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MaskIcon } from "./mask";
import { useI18n } from "./i18n";

/** The shell's dock, where a screen's one primary button lives; null until the shell has mounted it. */
const DockTarget = createContext<HTMLElement | null>(null);

interface KeyboardViewportState {
  setActive: (active: boolean) => void;
  compact: boolean;
}

const KeyboardViewportContext = createContext<KeyboardViewportState>({
  setActive: () => {},
  compact: false,
});

interface ViewportMetrics {
  height: number;
  offsetTop: number;
  compact: boolean;
}

function readViewportMetrics(baselineHeight: number): ViewportMetrics {
  const vv = window.visualViewport;
  const height = Math.round(vv?.height ?? window.innerHeight);
  const offsetTop = Math.max(0, Math.round((vv?.pageTop ?? (window.scrollY + (vv?.offsetTop ?? 0))) || 0));
  const compact = height <= 520 || baselineHeight - height > 100;
  return { height, offsetTop, compact };
}

function useVisualViewport(tracking: boolean): ViewportMetrics | null {
  const baselineRef = useRef<{ width: number; height: number } | null>(null);
  const [metrics, setMetrics] = useState<ViewportMetrics | null>(null);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!tracking) {
      setMetrics(null);
      const updateBaseline = () => {
        const width = Math.round(vv?.width ?? window.innerWidth);
        const height = Math.round(vv?.height ?? window.innerHeight);
        const prev = baselineRef.current;
        if (!prev || Math.abs(width - prev.width) > 10 || height > prev.height || prev.height - height < 80) {
          baselineRef.current = { width, height };
        }
      };
      updateBaseline();
      vv?.addEventListener("resize", updateBaseline);
      window.addEventListener("resize", updateBaseline);
      return () => {
        vv?.removeEventListener("resize", updateBaseline);
        window.removeEventListener("resize", updateBaseline);
      };
    }

    const sync = () => {
      const baselineHeight = baselineRef.current?.height ?? window.innerHeight;
      const next = readViewportMetrics(baselineHeight);
      setMetrics((prev) =>
        prev && prev.height === next.height && prev.offsetTop === next.offsetTop && prev.compact === next.compact
          ? prev
          : next,
      );
    };
    sync();
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [tracking]);

  return metrics;
}

/** Tells the enclosing Shell to follow `window.visualViewport` while an input has focus, and returns whether the keyboard has shrunk the viewport into compact mode. */
export function useShellKeyboard(active: boolean): boolean {
  const { setActive, compact } = useContext(KeyboardViewportContext);
  useEffect(() => {
    setActive(active);
    return () => setActive(false);
  }, [active, setActive]);
  return active && compact;
}

/** "m:ss" for a deadline, counted down from `now`. */
export function clockText(deadline: number, now: number): string {
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

/** The fixed header: the menu button, the phase with the running clock, the series score, and an optional right-side action. It stays put while the phases change under it. */
export function ShellHeader({ phase, deadline, now, score, lowMs = 30_000, paused = false, onMenu, action }: {
  phase: string;
  deadline: number | null;
  now: number;
  score: string | null;
  lowMs?: number | undefined;
  paused?: boolean | undefined;
  onMenu?: (() => void) | undefined;
  action?: ReactNode;
}) {
  const { t } = useI18n();
  const low = deadline !== null && lowMs > 0 && deadline - now < lowMs;
  return (
    <header className="shell-header">
      {onMenu ? <button className="quiet menu-button" aria-label={t("common.menu")} aria-haspopup="dialog" onClick={onMenu}>☰</button> : <span />}
      <div className="shell-phase">
        <div className="weave-phase">{phase}</div>
        {deadline !== null && <div className={`shell-clock${low ? " low" : ""}${paused ? " is-paused" : ""}`} role="timer">{clockText(deadline, now)}</div>}
      </div>
      <div className="shell-right">
        {score && <div className="shell-score" aria-label={t("shell.seriesScore", { score })}>{score}</div>}
        {action}
      </div>
    </header>
  );
}

/**
 * One scroll-free shell for every screen: a header that stays put, the stage that cross-fades
 * between phases (`phaseKey` changes), and the dock for the screen's one primary button.
 * An onlooker's shell has no dock: they act on nothing, so no screen's button reaches them.
 */
export function Shell({ header, phaseKey, watching = false, overlay, children }: { header: ReactNode; phaseKey: string; watching?: boolean; overlay?: ReactNode; children: ReactNode }) {
  const [dock, setDock] = useState<HTMLElement | null>(null);
  const [keyboardWanted, setKeyboardWanted] = useState(false);
  const obscured = Boolean(overlay);
  const metrics = useVisualViewport(keyboardWanted && !obscured);
  const keyboardContext = useMemo(
    () => ({ setActive: setKeyboardWanted, compact: Boolean(metrics?.compact) }),
    [metrics?.compact],
  );
  const shellStyle = metrics
    ? ({
        height: `${metrics.height}px`,
        "--vv-height": `${metrics.height}px`,
        ...(metrics.offsetTop > 0 ? { transform: `translateY(${metrics.offsetTop}px)` } : undefined),
      } as CSSProperties)
    : undefined;
  return (
    <KeyboardViewportContext.Provider value={keyboardContext}>
      <DockTarget.Provider value={watching ? null : dock}>
        <div className="shell" data-keyboard={metrics?.compact ? "open" : undefined} style={shellStyle}>
          {header}
          <div className="shell-body">
            <main className="shell-stage" aria-hidden={obscured || undefined} inert={obscured || undefined}>
              <div className="shell-phase-body" key={phaseKey}>{children}</div>
            </main>
            {!watching && <div className="shell-dock" ref={setDock} aria-hidden={obscured || undefined} inert={obscured || undefined} />}
            {overlay}
          </div>
        </div>
      </DockTarget.Provider>
    </KeyboardViewportContext.Provider>
  );
}

/** Puts a screen's primary button (and its ready counter) in the shell's dock. */
export function DockSlot({ children }: { children: ReactNode }) {
  const target = useContext(DockTarget);
  return target ? createPortal(children, target) : null;
}

/** A bottom sheet over the screen, closed by its backdrop, its Close button or Escape. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n();
  const sheet = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    // Escape closes the sheet wherever focus is; focus starts inside it, once.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    document.addEventListener("keydown", onKey);
    sheet.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        {children}
        <button className="quiet sheet-close" onClick={onClose}>{t("common.close")}</button>
      </div>
    </div>
  );
}

/** The frame shown while a seat is being taken, in place of a blank screen. */
export function Loading({ message }: { message?: string }) {
  const { t } = useI18n();
  return (
    <div className="loading fade-in" role="status" aria-live="polite">
      <div className="loading-mask"><MaskIcon mask={{ colour: "gold", shape: "plain", trim: null, feathers: 0 }} size={64} /></div>
      <p className="kicker">{t("app.name")}</p>
      <p>{message ?? t("app.loading")}</p>
    </div>
  );
}

/** A destructive button behind an inline confirmation dialog. */
export function ConfirmAction({ label, dialogLabel, message, confirmLabel, cancelLabel, onConfirm }: {
  label: string;
  dialogLabel: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button className="destructive" onClick={() => setAsking(true)}>{label}</button>;
  return (
    <div className="confirm-dialog" role="alertdialog" aria-label={dialogLabel}>
      <p>{message}</p>
      <div className="row">
        <button className="destructive" onClick={() => { setAsking(false); onConfirm(); }}>{confirmLabel}</button>
        <button className="secondary" onClick={() => setAsking(false)}>{cancelLabel}</button>
      </div>
    </div>
  );
}
