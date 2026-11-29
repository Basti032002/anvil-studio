import { t } from "../i18n";
// Kleine Bausteine: Toasts, Schalter, Segment-Auswahl. Der Fensterrahmen liegt in Frame.tsx.
import { AlertIcon, CheckIcon, CloseIcon, SparkIcon } from "../icons";
import { dismissToast, useToasts } from "../state";

export type NavKey = "workshop" | "projects" | "workspace" | "new" | "settings" | "admin" | "docs";

export function Toasts() {
  const toasts = useToasts();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((x) => (
        <div key={x.id} className={`toast ${x.kind} ${x.leaving ? "leaving" : ""}`}>
          <span className="toast-icon">{x.kind === "error" ? <AlertIcon size={15} /> : x.kind === "success" ? <CheckIcon size={15} /> : <SparkIcon size={15} />}</span>
          <span className="toast-text">{x.text}</span>
          <button aria-label={t("Schließen")} className="toast-close" onClick={() => dismissToast(x.id)}>
            <CloseIcon size={11} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={checked ? "toggle on" : "toggle"}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string; disabled?: boolean; title?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className="segmented" role="radiogroup" aria-label={label} style={{ "--count": options.length } as React.CSSProperties}>
      <span className="segmented-thumb" style={{ transform: `translateX(${index * 100}%)` }} />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? "segmented-item active" : "segmented-item"}
          disabled={o.disabled}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

