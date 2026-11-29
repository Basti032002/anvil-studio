import { createContext, ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { keyOf, t } from "../i18n";
import { PencilIcon } from "../icons";
import { toast } from "../state";
import { useWorkshop } from "../workshop";
import { outline } from "./DocMarkdown";
import { noteAnchor, openDocs, pagesForAnchor, saveTip, setEditMode, useDocs } from "./store";

/** Bereich für Tipps: block, item, mob, dimension, new-project, … */
const ScopeCtx = createContext<string>("");
export function DocScope({ scope, children }: { scope: string; children: ReactNode }) {
  return <ScopeCtx.Provider value={scope}>{children}</ScopeCtx.Provider>;
}
export const useDocScope = () => useContext(ScopeCtx);

/** Anker aus Bereich + Feldname (übersetzte Namen werden auf den deutschen Schlüssel zurückgeführt) */
export function anchorFor(scope: string, label: string) {
  let k = keyOf(label);
  if (k.includes("{")) k = k.replace(/\s*·.*$/, "");
  k = k.replace(/[:\s]+$/, "").trim();
  return scope ? `${scope}/${k}` : k;
}

/** Feld-Überschrift mit „?“ – ersetzt <span className="field-label"> */
export function FieldLabel({ children, className }: { children: ReactNode; className?: string }) {
  const label = typeof children === "string" ? children : Array.isArray(children) && typeof children[0] === "string" ? children[0] : "";
  return (
    <span className={className ?? "field-label"}>
      {children}
      {label && <HelpTip label={label} />}
    </span>
  );
}

type Pos = { left: number; top: number; up: boolean };

/** „?“ neben einem Feld: Tipp beim Überfahren, Link in die Doku; im Bearbeiten-Modus ein Stift für Admins. */
export function HelpTip({ label, anchor: anchorProp }: { label?: string; anchor?: string }) {
  const scope = useDocScope();
  const anchor = anchorProp ?? anchorFor(scope, label ?? "");
  const docs = useDocs();
  const ws = useWorkshop();
  const canEdit = docs.editMode && !!ws.me?.admin;
  const tip = docs.tips[anchor];
  const linked = pagesForAnchor(docs.pages, anchor);
  const [open, setOpen] = useState<"hover" | "edit" | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const btn = useRef<HTMLSpanElement | null>(null);
  const hideT = useRef<number>();

  useEffect(() => {
    if (anchor) noteAnchor(anchor);
  }, [anchor]);

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const up = r.bottom + 220 > window.innerHeight;
    setPos({ left: Math.min(Math.max(8, r.left - 12), window.innerWidth - 340), top: up ? r.top - 8 : r.bottom + 8, up });
  };
  const show = (mode: "hover" | "edit") => {
    window.clearTimeout(hideT.current);
    place();
    setOpen(mode);
  };
  const hideSoon = () => {
    if (open !== "hover") return;
    window.clearTimeout(hideT.current);
    hideT.current = window.setTimeout(() => setOpen(null), 160);
  };

  if (!anchor || (!tip && linked.length === 0 && !canEdit)) return null;
  const target = tip?.page ? { page: tip.page, section: tip.section } : linked[0] ? { page: linked[0].id, section: undefined } : null;
  const targetPage = target ? docs.pages.find((p) => p.id === target.page) : undefined;
  const stop = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <>
      {(tip || linked.length > 0) && (
        <span
          ref={btn}
          role="button"
          tabIndex={-1}
          className="help-q"
          aria-label={t("Hilfe")}
          onMouseEnter={() => show("hover")}
          onMouseLeave={hideSoon}
          onClick={(e) => {
            stop(e);
            if (target) openDocs(target.page, target.section);
          }}
        >
          ?
        </span>
      )}
      {canEdit && (
        <span
          ref={tip || linked.length > 0 ? undefined : btn}
          role="button"
          tabIndex={-1}
          className={tip ? "help-pen has" : "help-pen"}
          aria-label={t("Tipp bearbeiten")}
          data-tip={anchor}
          onClick={(e) => {
            stop(e);
            if (!btn.current) btn.current = e.currentTarget as HTMLSpanElement;
            show("edit");
          }}
        >
          <PencilIcon size={10} />
        </span>
      )}
      {open &&
        pos &&
        createPortal(
          open === "hover" ? (
            <div
              className={pos.up ? "help-pop up" : "help-pop"}
              style={{ left: pos.left, top: pos.top }}
              onMouseEnter={() => window.clearTimeout(hideT.current)}
              onMouseLeave={() => setOpen(null)}
            >
              <b className="help-pop-title">{label ?? t(anchor.split("/").slice(1).join("/") || anchor)}</b>
              {tip && <div className="help-pop-text">{tip.text}</div>}
              {target && targetPage && (
                <button className="help-pop-link" onClick={() => (setOpen(null), openDocs(target.page, target.section))}>
                  {t("In der Doku:")} {targetPage.title}
                  {target.section ? ` › ${target.section}` : ""} →
                </button>
              )}
            </div>
          ) : (
            <TipEditor anchor={anchor} pos={pos} onClose={() => setOpen(null)} />
          ),
          document.body,
        )}
    </>
  );
}

function TipEditor({ anchor, pos, onClose }: { anchor: string; pos: Pos; onClose: () => void }) {
  const docs = useDocs();
  const cur = docs.tips[anchor];
  const [text, setText] = useState(cur?.text ?? "");
  const [page, setPage] = useState(cur?.page ?? "");
  const [section, setSection] = useState(cur?.section ?? "");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(pos.top);
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 0;
    setTop(pos.up ? Math.max(8, pos.top - h) : Math.min(pos.top, window.innerHeight - h - 8));
  }, [pos]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && onClose();
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown, true);
    };
  }, [onClose]);
  const sections = page ? outline(docs.pages.find((p) => p.id === page)?.body ?? "") : [];
  const run = async (f: () => Promise<void>, ok: string) => {
    setBusy(true);
    try {
      await f();
      toast(ok, "success");
      onClose();
    } catch (e) {
      toast(String(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div ref={ref} className="help-pop edit" style={{ left: pos.left, top }} onClick={(e) => e.stopPropagation()}>
      <div className="help-edit-head">
        <PencilIcon size={12} /> {t("Tipp bearbeiten")}
        <span className="mono muted small help-edit-anchor">{anchor}</span>
      </div>
      <textarea className="input" rows={3} autoFocus value={text} placeholder={t("Kurzer Tipp für dieses Feld …")} onChange={(e) => setText(e.target.value)} />
      <div className="help-edit-row">
        <select className="input" value={page} onChange={(e) => (setPage(e.target.value), setSection(""))}>
          <option value="">{t("– keine Doku-Seite –")}</option>
          {docs.pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.category} › {p.title}
            </option>
          ))}
        </select>
        <select className="input" value={section} disabled={!page} onChange={(e) => setSection(e.target.value)}>
          <option value="">{t("ganze Seite")}</option>
          {sections.map((s) => (
            <option key={s.id} value={s.text}>
              {s.level === 3 ? "  " : ""}
              {s.text}
            </option>
          ))}
        </select>
      </div>
      <div className="help-edit-foot">
        {cur && (
          <button className="btn ghost small danger" disabled={busy} onClick={() => run(() => saveTip(anchor, { text: "", deleted: true }), t("Tipp entfernt."))}>
            {t("Entfernen")}
          </button>
        )}
        {cur?.builtin && cur.edited && (
          <button className="btn ghost small" disabled={busy} onClick={() => run(() => saveTip(anchor, null), t("Original wiederhergestellt."))}>
            {t("Original")}
          </button>
        )}
        <span className="grow muted small">{t("Gilt sofort für alle Nutzer")}</span>
        <button className="btn primary small" disabled={busy || !text.trim()} onClick={() => run(() => saveTip(anchor, { text: text.trim(), page: page || undefined, section: section || undefined }), t("Tipp gespeichert."))}>
          {t("Speichern")}
        </button>
      </div>
    </div>
  );
}

/** Hinweisbalken, solange „Tipps bearbeiten“ aktiv ist */
export function TipsBanner() {
  const docs = useDocs();
  const ws = useWorkshop();
  if (!docs.editMode || !ws.me?.admin) return null;
  return (
    <div className="tips-banner">
      <PencilIcon size={14} />
      <b>{t("Tipps bearbeiten")}</b>
      <span className="grow">{t("Klick auf den Stift neben einem Feld, um den Tipp zu ändern oder eine Doku-Seite zu verknüpfen.")}</span>
      <button className="btn small" onClick={() => setEditMode(false)}>
        {t("Fertig")}
      </button>
    </div>
  );
}
