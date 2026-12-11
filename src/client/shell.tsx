import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MaskIcon } from "./mask";

/** The shell's dock, where a screen's one primary button lives; null until the shell has mounted it. */
const DockTarget = createContext<HTMLElement | null>(null);

/** "m:ss" for a deadline, counted down from `now`. */
export function clockText(deadline: number, now: number): string {
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
}

/** The fixed header: the menu button, the phase with the running clock, and the series score. It stays put while the phases change under it. */
export function ShellHeader({ phase, deadline, now, score, lowMs = 30_000, onMenu }: { phase: string; deadline: number | null; now: number; score: string | null; lowMs?: number | undefined; onMenu?: (() => void) | undefined }) {
  const low = deadline !== null && lowMs > 0 && deadline - now < lowMs;
  return (
    <header className="shell-header">
      {onMenu ? <button className="quiet menu-button" aria-label="Menu" aria-haspopup="dialog" onClick={onMenu}>☰</button> : <span />}
      <div className="shell-phase">
        <div className="weave-phase">{phase}</div>
        {deadline !== null && <div className={`shell-clock${low ? " low" : ""}`} role="timer">{clockText(deadline, now)}</div>}
      </div>
      <div className="shell-score" aria-label={score ? `Series score ${score}` : undefined}>{score}</div>
    </header>
  );
}

/**
 * One scroll-free shell for every screen: a header that stays put, the stage that cross-fades
 * between phases (`phaseKey` changes), and the dock for the screen's one primary button.
 * An onlooker's shell has no dock: they act on nothing, so no screen's button reaches them.
 */
export function Shell({ header, phaseKey, watching = false, children }: { header: ReactNode; phaseKey: string; watching?: boolean; children: ReactNode }) {
  const [dock, setDock] = useState<HTMLElement | null>(null);
  return (
    <DockTarget.Provider value={watching ? null : dock}>
      <div className="shell">
        {header}
        <main className="shell-stage"><div className="shell-phase-body" key={phaseKey}>{children}</div></main>
        {!watching && <div className="shell-dock" ref={setDock} />}
      </div>
    </DockTarget.Provider>
  );
}

/** Puts a screen's primary button (and its ready counter) in the shell's dock. */
export function DockSlot({ children }: { children: ReactNode }) {
  const target = useContext(DockTarget);
  return target ? createPortal(children, target) : null;
}

/** A bottom sheet over the screen, closed by its backdrop, its Close button or Escape. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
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
        <button className="quiet sheet-close" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

/** The frame shown while a seat is being taken, in place of a blank screen. */
export function Loading({ message = "Taking your seat…" }: { message?: string }) {
  return (
    <div className="loading fade-in" role="status" aria-live="polite">
      <div className="loading-mask"><MaskIcon mask={{ colour: "gold", shape: "plain", trim: null, feathers: 0 }} size={64} /></div>
      <p className="kicker">Two-Faced</p>
      <p>{message}</p>
    </div>
  );
}

/** A destructive button behind an inline confirmation dialog. */
export function ConfirmAction({ label, dialogLabel, message, confirmLabel, cancelLabel, className, dialogClassName, onConfirm }: {
  label: string;
  dialogLabel: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  className?: string;
  dialogClassName?: string;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button className={`destructive${className ? ` ${className}` : ""}`} onClick={() => setAsking(true)}>{label}</button>;
  return (
    <div className={dialogClassName} role="alertdialog" aria-label={dialogLabel}>
      <p>{message}</p>
      <div className="row">
        <button className="destructive" onClick={() => { setAsking(false); onConfirm(); }}>{confirmLabel}</button>
        <button className="secondary" onClick={() => setAsking(false)}>{cancelLabel}</button>
      </div>
    </div>
  );
}
