// Reusable pixel UI pieces.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { WEEKDAY_SHORT, weekdayShort } from "../../shared/dates";
import { t } from "../i18n";
import { EMOJI_SUGGEST } from "../util";

export function Panel({
  title,
  right,
  children,
  className = "",
  id,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section className={`panel ${className}`} id={id}>
      {(title || right) && (
        <div className="panel-title">
          {title ? <h2>{title}</h2> : <span />}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Bar({
  value,
  max,
  kind = "",
  thin,
  seg = true,
  label,
}: {
  value: number;
  max: number;
  kind?: string;
  thin?: boolean;
  seg?: boolean;
  label?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (100 * value) / max)) : 0;
  return (
    <div
      className={`bar ${kind} ${thin ? "thin" : ""} ${seg ? "seg" : ""} ${kind === "hp" && pct < 30 ? "low" : ""}`}
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={label}
    >
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide,
  actions,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  actions?: ReactNode;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`panel modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true">
        <div className="modal-title">
          <span>{title}</span>
          <button className="btn xs" onClick={onClose} aria-label={t("Close")}>
            ✕
          </button>
        </div>
        {children}
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: ReactNode; badge?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => (
        <button key={tab.id} role="tab" aria-selected={value === tab.id} className={value === tab.id ? "on" : ""} onClick={() => onChange(tab.id)}>
          {tab.label}
          {!!tab.badge && <span className="badge-dot">{tab.badge}</span>}
        </button>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ options, value, onChange }: { options: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="seg-ctl">
      {options.map((o) => (
        <button key={o.id} className={o.id === value ? "on" : ""} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A small "?" that opens the in-game guide at a chapter (src/pages/Guide.tsx). */
export function HelpLink({ to }: { to: string }) {
  return (
    <a className="help-q" href={`#/guide/${to}`} title={t("How this works")} aria-label={t("How this works")}>
      ?
    </a>
  );
}

export function Empty({ emoji, children }: { emoji: string; children: ReactNode }) {
  return (
    <div className="empty">
      <div className="e">{emoji}</div>
      {children}
    </div>
  );
}

/**
 * A labelled form field. `group` = it holds several buttons or boxes: tapping the label of a normal field
 * goes to its input, but here it would press the first button.
 */
export function Field({ label, help, group = false, children }: { label: ReactNode; help?: ReactNode; group?: boolean; children: ReactNode }) {
  const inside = (
    <>
      <span>{label}</span>
      {children}
      {help && <span className="help">{help}</span>}
    </>
  );
  return group ? (
    <div className="field" role="group" aria-label={typeof label === "string" ? label : undefined}>
      {inside}
    </div>
  ) : (
    <label className="field">{inside}</label>
  );
}

/** Does one thing at a time: a double tap or a second Enter while it's still busy is ignored. */
export function useSolo() {
  const on = useRef(false);
  return useCallback(async (fn: () => Promise<unknown>) => {
    if (on.current) return;
    on.current = true;
    try {
      await fn();
    } catch {
      /* the error is already on screen */
    } finally {
      on.current = false;
    }
  }, []);
}

/** A clock time that saves once you're done with it (the picker reports every turn of the wheel). */
export function TimeInput({ value, onSave, label }: { value: string; onSave: (v: string) => void; label: string }) {
  const [v, setV] = useState(value);
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = useRef(() => {});
  save.current = () => {
    clearTimeout(wait.current);
    wait.current = undefined;
    if (v && v !== value) onSave(v);
  };
  useEffect(() => setV(value), [value]);
  useEffect(() => () => void (wait.current && save.current()), []);
  return (
    <input
      className="input day-pick"
      type="time"
      value={v}
      onChange={(e) => {
        setV(e.target.value);
        clearTimeout(wait.current);
        wait.current = setTimeout(() => save.current(), 1500);
      }}
      onBlur={() => (save.current(), !v && setV(value))}
      aria-label={label}
    />
  );
}

export function EmojiInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <input className="input" value={value ?? ""} onChange={(e) => onChange(e.target.value)} style={{ fontSize: 22, width: 90 }} />
      <div className="emoji-row">
        {EMOJI_SUGGEST.map((e) => (
          <button type="button" key={e} onClick={() => onChange(e)} aria-label={t("Use {emoji}", { emoji: e })}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}

export function DaysInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const v = (value || "1111111").padEnd(7, "1");
  return (
    <div className="days-picker">
      {WEEKDAY_SHORT.map((d, i) => (
        <button
          type="button"
          key={d}
          className={v[i] === "1" ? "on" : ""}
          onClick={() => onChange(v.slice(0, i) + (v[i] === "1" ? "0" : "1") + v.slice(i + 1))}
        >
          {weekdayShort(i)}
        </button>
      ))}
    </div>
  );
}

export function RewardChips({ ap, xp, hp, bad }: { ap?: number; xp?: number; hp?: number; bad?: boolean }) {
  return (
    <>
      {!!ap && <span className={`chip ${bad ? "bad" : "ap"}`}>{bad ? "−" : "+"}{ap} AP</span>}
      {!!xp && <span className="chip xp">+{xp} XP</span>}
      {!!hp && <span className="chip hp">−{hp} HP</span>}
    </>
  );
}
