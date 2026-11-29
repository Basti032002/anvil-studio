import { useEffect, useMemo, useRef, useState } from "react";
import { confirmDialog } from "../components/Overlay";
import { t } from "../i18n";
import { BookIcon, CheckIcon, EyeIcon, ImageIcon, PlusIcon, SearchIcon, TrashIcon, UndoIcon, UploadIcon } from "../icons";
import { toast } from "../state";
import { useWorkshop } from "../workshop";
import DocMarkdown, { outline } from "./DocMarkdown";
import { resolveImage } from "./format";
import { DEFAULT_PAGES } from "./pages";
import RichEditor, { uploadDocImage } from "./RichEditor";
import { DOC_CATEGORIES, type DocPage, hidePage, knownAnchors, openDocs, saveTip, savePage, slugify, useDocs } from "./store";

const SCOPE_LABEL: Record<string, string> = { block: "Block", item: "Item", mob: "Kreatur", dimension: "Dimension", structure: "Struktur", blueprint: "Blueprint", gui: "Oberfläche", modsettings: "Mod-Einstellungen", "new-project": "Neues Projekt", create: "Erstellen" };
export const anchorLabel = (a: string) => {
  const [sc, ...rest] = a.split("/");
  return rest.length ? `${t(SCOPE_LABEL[sc] ?? sc)} › ${t(rest.join("/"))}` : t(a);
};

/** Seite bearbeiten: visueller Editor in der Mitte, Eigenschaften rechts. Im Entwicklerbereich und in der Doku („Seite bearbeiten“). */
export function PageEditor({ page, isNew, onDone }: { page: DocPage | null; isNew?: boolean; onDone: (id?: string) => void }) {
  const docs = useDocs();
  const [title, setTitle] = useState(page?.title ?? "");
  const [category, setCategory] = useState(page?.category ?? DOC_CATEGORIES[0]);
  const [order, setOrder] = useState(page?.order ?? 900);
  const [status, setStatus] = useState<"draft" | "published">(page?.status ?? "draft");
  const [body, setBody] = useState(page?.body ?? `# ${t("Neue Seite")}\n\n`);
  const [links, setLinks] = useState<string[]>(page?.links ?? []);
  const [addLink, setAddLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const base = useRef("");
  useEffect(() => {
    setTitle(page?.title ?? "");
    setCategory(page?.category ?? DOC_CATEGORIES[0]);
    setOrder(page?.order ?? 900);
    setStatus(page?.status ?? "draft");
    setBody(page?.body ?? `# ${t("Neue Seite")}\n\n`);
    setLinks(page?.links ?? []);
    setPreview(false);
    base.current = JSON.stringify([page?.title, page?.category, page?.order, page?.status, page?.body, page?.links]);
  }, [page?.id, page?.updatedAt, isNew]); // eslint-disable-line react-hooks/exhaustive-deps

  const id = page?.id ?? slugify(title);
  const cats = [...new Set([...DOC_CATEGORIES, ...docs.pages.map((p) => p.category)])];
  const anchors = knownAnchors();
  const titleOf = (pid: string) => docs.pages.find((p) => p.id === pid)?.title;
  const taken = isNew && docs.pages.some((p) => p.id === id);
  const dirty = isNew || JSON.stringify([title, category, order, status, body, links]) !== base.current;
  // Titel aus der ersten Überschrift übernehmen, solange keiner gesetzt ist
  useEffect(() => {
    const h = /^#\s+(.+)$/m.exec(body);
    if (isNew && h && (!title || title === t("Neue Seite"))) setTitle(h[1].replace(/[*`]/g, "").trim());
  }, [body]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (f: () => Promise<void>, ok: string, after?: string, close = true) => {
    setBusy(true);
    try {
      await f();
      toast(ok, "success");
      setSavedAt(Date.now());
      base.current = JSON.stringify([title, category, order, status, body, links]);
      if (close) onDone(after);
    } catch (e) {
      toast(String(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const save = () => run(() => savePage(id, { title: title.trim(), category: category.trim() || DOC_CATEGORIES[0], order, status, body, links }), t("Seite gespeichert."), id, false);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        e.stopPropagation();
        if (!busy && title.trim() && id && !taken) save();
      }
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  });

  return (
    <div className="dped">
      <div className="dped-main">
        <div className="dped-head">
          <b className="dped-title">{title || t("Neue Seite")}</b>
          {status === "draft" ? <span className="dadm-badge draft">{t("Entwurf")}</span> : <span className="dadm-badge pub">{t("Veröffentlicht")}</span>}
          <span className="grow" />
          <span className="muted small">{dirty ? t("Nicht gespeichert") : savedAt ? t("Gespeichert") : ""}</span>
          <button className={preview ? "btn small" : "btn ghost small"} onClick={() => setPreview((v) => !v)}>
            <EyeIcon size={13} /> {t("Vorschau")}
          </button>
          <button className="btn primary small" disabled={busy || !title.trim() || !id || !!taken || !dirty} onClick={save} data-tip={t("Speichern · Strg S")}>
            <CheckIcon size={13} /> {t("Speichern")}
          </button>
        </div>
        {preview ? (
          <div className="dped-preview">
            <div className="docs-article-inner">
              <DocMarkdown text={body} onLink={() => {}} titleOf={titleOf} />
            </div>
          </div>
        ) : (
          <RichEditor value={body} onChange={setBody} pages={docs.pages} resetKey={(page?.id ?? "new") + String(isNew)} />
        )}
      </div>
      <aside className="dped-side">
        <b>{t("Seite")}</b>
        <label className="field">
          <span className="field-label">{t("Titel")}</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="dped-row">
          <label className="field">
            <span className="field-label">{t("Kategorie")}</span>
            <input className="input" list="doc-cats" value={category} onChange={(e) => setCategory(e.target.value)} />
            <datalist id="doc-cats">
              {cats.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span className="field-label">{t("Reihenfolge")}</span>
            <input className="input" type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} />
          </label>
        </div>
        <div className="field">
          <span className="field-label">{t("Status")}</span>
          <div className="dped-seg">
            <button className={status === "draft" ? "active" : ""} onClick={() => setStatus("draft")}>
              {t("Entwurf")}
            </button>
            <button className={status === "published" ? "active" : ""} onClick={() => setStatus("published")}>
              {t("Veröffentlicht")}
            </button>
          </div>
        </div>
        <div className="small muted mono">
          {t("Seiten-ID")}: {id || "–"} {taken && <span className="error-text">· {t("schon vergeben")}</span>}
        </div>
        <div className="dped-sep" />
        <b>{t("Verknüpft mit")}</b>
        <span className="muted small">{t("Felder und Auswahlmöglichkeiten, deren „?“ auf diese Seite zeigt")}</span>
        <div className="dped-links">
          {links.length === 0 && <span className="muted small">{t("Noch keine Verknüpfung.")}</span>}
          {links.map((a) => (
            <div key={a} className="dped-link">
              <span className="dped-link-ic">↗</span>
              <span className="grow" title={a}>
                {anchorLabel(a)}
              </span>
              <button aria-label={t("Entfernen")} onClick={() => setLinks(links.filter((x) => x !== a))}>
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="dped-addlink">
          <input className="input" list="doc-anchors" placeholder={t("z. B. block/Härte")} value={addLink} onChange={(e) => setAddLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addLink.trim() && !links.includes(addLink.trim()) && (setLinks([...links, addLink.trim()]), setAddLink(""))} />
          <datalist id="doc-anchors">
            {anchors.map((a) => (
              <option key={a} value={a} label={anchorLabel(a)} />
            ))}
          </datalist>
          <button className="btn small" disabled={!addLink.trim() || links.includes(addLink.trim())} onClick={() => (setLinks([...links, addLink.trim()]), setAddLink(""))}>
            <PlusIcon size={13} /> {t("Verknüpfung hinzufügen")}
          </button>
        </div>
        <span className="grow" />
        {page && !isNew && (
          <div className="dped-origin">
            {page.builtin ? (page.edited ? t("Mitgeliefert · von dir geändert") : t("Mitgeliefert mit Anvil Studio")) : t("Eigene Seite")}
            <div className="row gap-6">
              {page.builtin && page.edited && (
                <button className="btn ghost small" disabled={busy} onClick={async () => (await confirmDialog(t("Auf Original zurücksetzen?"), t("Deine Änderungen an dieser Seite gehen verloren."), t("Zurücksetzen"), t("Abbrechen"), true)) && run(() => savePage(page.id, null), t("Original wiederhergestellt."), page.id)}>
                  <UndoIcon size={13} /> {t("Auf Original zurücksetzen")}
                </button>
              )}
              <button
                className="btn ghost small danger"
                disabled={busy}
                onClick={async () =>
                  (await confirmDialog(page.builtin ? t("Seite ausblenden?") : t("Seite löschen?"), page.builtin ? t("Die mitgelieferte Seite wird für alle ausgeblendet. „Auf Original“ holt sie im Tab Seiten zurück.") : t("Die Seite wird für alle gelöscht."), page.builtin ? t("Ausblenden") : t("Löschen"), t("Abbrechen"), true)) &&
                  run(() => (page.builtin ? hidePage(page.id) : savePage(page.id, null)), page.builtin ? t("Seite ausgeblendet.") : t("Seite gelöscht."))
                }
              >
                <TrashIcon size={13} /> {page.builtin ? t("Ausblenden") : t("Löschen")}
              </button>
            </div>
          </div>
        )}
        <span className="muted small">{t("Gilt sofort für alle Nutzer")}</span>
      </aside>
    </div>
  );
}

/** Entwicklerbereich → Dokumentation (volle Breite wie im Entwurf) */
export default function DocsAdmin() {
  const docs = useDocs();
  const ws = useWorkshop();
  const [tab, setTab] = useState<"pages" | "tips" | "links" | "images">("pages");
  const [selId, setSelId] = useState<string | null>(docs.pages[0]?.id ?? null);
  const [isNew, setIsNew] = useState(false);
  const [q, setQ] = useState("");
  const sel = isNew ? null : docs.pages.find((p) => p.id === selId) ?? null;
  const hiddenBuiltins = useMemo(() => {
    const ids = new Set(docs.pages.map((p) => p.id));
    return DEFAULT_PAGES.map((p) => p.id).filter((i) => !ids.has(i));
  }, [docs.pages]);

  if (!ws.me?.admin)
    return (
      <div className="page admin">
        <div className="callout warn">
          <div>
            <div className="callout-title">{t("Workshop-Admin nötig")}</div>
            <div className="small">{t("Dokumentation und Tipps liegen auf dem Workshop-Server. Melde dich mit einem Minecraft-Konto an, das dort als Admin eingetragen ist (ADMIN_NAMES).")}</div>
          </div>
        </div>
      </div>
    );

  const qq = q.trim().toLowerCase();
  const shown = docs.pages.filter((p) => !qq || p.title.toLowerCase().includes(qq) || p.category.toLowerCase().includes(qq));
  return (
    <div className="dadm2">
      <aside className="dadm2-list">
        <div className="dadm2-tabs">
          {(
            [
              ["pages", t("Seiten")],
              ["tips", t("Tipps")],
              ["links", t("Links")],
              ["images", t("Bilder")],
            ] as const
          ).map(([k, l]) => (
            <button key={k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </div>
        {tab === "pages" ? (
          <>
            <div className="dadm2-search">
              <label className="dadm-search">
                <SearchIcon size={12} />
                <input className="input" placeholder={t("Seiten suchen …")} value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
              <button className="btn primary small icon-only" aria-label={t("Neue Seite")} data-tip={t("Neue Seite")} onClick={() => (setIsNew(true), setSelId(null))}>
                <PlusIcon size={14} />
              </button>
            </div>
            <div className="dadm2-items">
              {[...new Set(shown.map((p) => p.category))].map((c) => (
                <div key={c}>
                  <div className="dadm-cat">{c}</div>
                  {shown
                    .filter((p) => p.category === c)
                    .map((p) => (
                      <button key={p.id} className={!isNew && selId === p.id ? "dadm2-item active" : "dadm2-item"} onClick={() => (setIsNew(false), setSelId(p.id))}>
                        <span className="grow">{p.title}</span>
                        {p.status === "draft" && <span className="dadm-badge draft">{t("Entwurf")}</span>}
                        {!p.builtin && <span className="dadm-badge own">{t("eigene")}</span>}
                        {p.builtin && p.edited && <span className="dadm-badge edited">{t("geändert")}</span>}
                      </button>
                    ))}
                </div>
              ))}
              {hiddenBuiltins.length > 0 && (
                <>
                  <div className="dadm-cat">{t("Ausgeblendet")}</div>
                  {hiddenBuiltins.map((id) => (
                    <button key={id} className="dadm2-item muted" onClick={() => savePage(id, null).then(() => toast(t("Seite wiederhergestellt."), "success")).catch((e) => toast(String(e), "error"))} data-tip={t("Wieder einblenden")}>
                      <span className="grow mono">{id}</span>
                      <UndoIcon size={12} />
                    </button>
                  ))}
                </>
              )}
            </div>
          </>
        ) : (
          <div className="dadm2-note muted small">
            {tab === "tips" ? t("Tipp: Hilfe → „Tipps bearbeiten“ zeigt an jedem Feld einen Stift.") : tab === "links" ? t("Jedes Feld, das im Programm angezeigt wurde. Grün = hat einen Tipp, Seiten rechts sind verknüpft. Verknüpfungen fügst du im Tab Seiten hinzu.") : t("Alle Bilder der Dokumentation. „Bitte prüfen“ sind mitgelieferte Bilder – tausche sie bei Bedarf gegen eigene Screenshots aus.")}
            {docs.error && <div className="error-text">{t("Server nicht erreichbar – Änderungen werden nicht gespeichert.")}</div>}
            <button className="btn ghost small" onClick={() => openDocs()}>
              <BookIcon size={13} /> {t("Dokumentation öffnen")}
            </button>
          </div>
        )}
      </aside>
      <div className="dadm2-body">
        {tab === "pages" &&
          (isNew || sel ? (
            <PageEditor
              page={sel}
              isNew={isNew}
              onDone={(id) => {
                setIsNew(false);
                if (id) setSelId(id);
              }}
            />
          ) : (
            <p className="muted dadm2-empty">{t("Seite links auswählen.")}</p>
          ))}
        {tab === "tips" && (
          <div className="dadm2-pad">
            <TipsList />
          </div>
        )}
        {tab === "links" && (
          <div className="dadm2-pad">
            <LinksList onOpenPage={(id) => (setTab("pages"), setIsNew(false), setSelId(id))} />
          </div>
        )}
        {tab === "images" && (
          <div className="dadm2-pad">
            <ImagesList onOpenPage={(id) => (setTab("pages"), setIsNew(false), setSelId(id))} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Alle Bilder der Doku – prüfen und austauschen */
function ImagesList({ onOpenPage }: { onOpenPage: (id: string) => void }) {
  const docs = useDocs();
  const [busy, setBusy] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const target = useRef("");
  const images = useMemo(() => {
    const map = new Map<string, { src: string; caption: string; pages: DocPage[] }>();
    for (const p of docs.pages)
      for (const m of p.body.matchAll(/^!\[([^\]]*)\]\(([^)\s]+)\)/gm)) {
        const e = map.get(m[2]) ?? { src: m[2], caption: m[1], pages: [] };
        if (!e.pages.includes(p)) e.pages.push(p);
        map.set(m[2], e);
      }
    return [...map.values()];
  }, [docs.pages]);
  const replace = async (f: File | undefined) => {
    const old = target.current;
    if (!f || !old) return;
    if (f.size > 4 * 1024 * 1024) return toast(t("Bild ist größer als 4 MB."), "error");
    setBusy(old);
    try {
      const data = await new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = () => rej(r.error);
        r.readAsDataURL(f);
      });
      const src = await uploadDocImage(data);
      const esc = old.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      for (const p of docs.pages.filter((p) => p.body.includes(`](${old})`)))
        await savePage(p.id, { ...p, body: p.body.replace(new RegExp(`\\]\\(${esc}\\)`, "g"), `](${src})`) });
      toast(t("Bild ausgetauscht."), "success");
    } catch (e) {
      toast(String(e), "error");
    } finally {
      setBusy("");
      if (file.current) file.current.value = "";
    }
  };
  if (!images.length) return <p className="muted">{t("Noch keine Bilder in der Dokumentation.")}</p>;
  return (
    <div className="dimg-grid">
      <input ref={file} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => replace(e.target.files?.[0])} />
      {images.map((im) => {
        const url = resolveImage(im.src);
        const builtin = im.src.startsWith("app:");
        return (
          <div key={im.src} className="dimg">
            <div className="dimg-thumb">{url ? <img src={url} alt={im.caption} /> : <ImageIcon size={22} />}</div>
            <div className="dimg-info">
              <div className="dimg-cap">{im.caption || <span className="muted">{t("ohne Bildunterschrift")}</span>}</div>
              <div className="dimg-pages">
                {im.pages.map((p) => (
                  <button key={p.id} className="dadm-chip" onClick={() => onOpenPage(p.id)}>
                    {p.title}
                  </button>
                ))}
              </div>
              <div className="row gap-6">
                {builtin && <span className="dadm-badge draft">{t("Bitte prüfen")}</span>}
                <span className="grow" />
                <button
                  className="btn small"
                  disabled={!!busy}
                  onClick={() => {
                    target.current = im.src;
                    file.current?.click();
                  }}
                >
                  <UploadIcon size={12} /> {busy === im.src ? t("Wird hochgeladen …") : t("Austauschen")}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TipsList() {
  const docs = useDocs();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [anchor, setAnchor] = useState("");
  const [text, setText] = useState("");
  const [page, setPage] = useState("");
  const [section, setSection] = useState("");
  const begin = (a: string) => {
    const tip = docs.tips[a];
    setEdit(a);
    setAnchor(a);
    setText(tip?.text ?? "");
    setPage(tip?.page ?? "");
    setSection(tip?.section ?? "");
  };
  const qq = q.trim().toLowerCase();
  const rows = Object.entries(docs.tips)
    .filter(([a, tp]) => !qq || a.toLowerCase().includes(qq) || tp.text.toLowerCase().includes(qq))
    .sort((a, b) => a[0].localeCompare(b[0]));
  const sections = page ? outline(docs.pages.find((p) => p.id === page)?.body ?? "") : [];
  const save = () =>
    saveTip(anchor.trim(), { text: text.trim(), page: page || undefined, section: section || undefined })
      .then(() => (toast(t("Tipp gespeichert."), "success"), setEdit(null)))
      .catch((e) => toast(String(e), "error"));
  return (
    <div className="dadm-tips">
      <div className="dadm-tips-bar">
        <label className="dadm-search">
          <SearchIcon size={13} />
          <input className="input" placeholder={t("Feld oder Text suchen …")} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button className="btn small primary" onClick={() => begin("")}>
          <PlusIcon size={13} /> {t("Neuer Tipp")}
        </button>
        <span className="muted small">{t("Tipp: Hilfe → „Tipps bearbeiten“ zeigt an jedem Feld einen Stift.")}</span>
      </div>
      {edit !== null && (
        <div className="dadm-tip-edit">
          <input className="input mono" list="doc-anchors-t" placeholder={t("Feld, z. B. block/Härte")} value={anchor} disabled={edit !== ""} onChange={(e) => setAnchor(e.target.value)} />
          <datalist id="doc-anchors-t">
            {knownAnchors().map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          <textarea className="input" rows={2} placeholder={t("Kurzer Tipp …")} value={text} onChange={(e) => setText(e.target.value)} />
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
                  {s.text}
                </option>
              ))}
            </select>
          </div>
          <div className="help-edit-foot">
            <span className="grow" />
            <button className="btn ghost small" onClick={() => setEdit(null)}>
              {t("Abbrechen")}
            </button>
            <button className="btn primary small" disabled={!anchor.trim() || !text.trim()} onClick={save}>
              {t("Speichern")}
            </button>
          </div>
        </div>
      )}
      <div className="dadm-table">
        {rows.map(([a, tp]) => (
          <div key={a} className="dadm-row">
            <span className="mono small dadm-row-anchor">{a}</span>
            <span className="grow small">{tp.text}</span>
            <span className="muted small">{tp.page ? docs.pages.find((p) => p.id === tp.page)?.title ?? tp.page : ""}</span>
            {tp.edited && <span className="dadm-badge edited">{tp.builtin ? t("geändert") : t("eigene")}</span>}
            <button className="btn ghost small" onClick={() => begin(a)}>
              {t("Bearbeiten")}
            </button>
            {tp.builtin && tp.edited && (
              <button className="btn ghost small" data-tip={t("Auf Original zurücksetzen")} onClick={() => saveTip(a, null).catch((e) => toast(String(e), "error"))}>
                <UndoIcon size={12} />
              </button>
            )}
            <button className="btn ghost small danger" data-tip={t("Entfernen")} onClick={() => saveTip(a, { text: "", deleted: true }).catch((e) => toast(String(e), "error"))}>
              <TrashIcon size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function LinksList({ onOpenPage }: { onOpenPage: (id: string) => void }) {
  const docs = useDocs();
  const all = knownAnchors();
  const scopes = [...new Set(all.map((a) => (a.includes("/") ? a.split("/")[0] : "")))];
  const label: Record<string, string> = { block: t("Blöcke"), item: t("Items"), mob: t("Kreaturen"), dimension: t("Dimensionen"), structure: t("Strukturen"), blueprint: t("Blueprints"), gui: t("Oberflächen"), modsettings: t("Mod-Einstellungen"), "new-project": t("Neues Projekt"), create: t("Erstellen-Menü") };
  return (
    <div className="dadm-linkmap">
      <p className="muted small">{t("Jedes Feld, das im Programm angezeigt wurde. Grün = hat einen Tipp, Seiten rechts sind verknüpft. Verknüpfungen fügst du im Tab Seiten hinzu.")}</p>
      {scopes.map((sc) => (
        <section key={sc}>
          <div className="dadm-cat">{label[sc] ?? sc}</div>
          {all
            .filter((a) => (a.includes("/") ? a.split("/")[0] : "") === sc)
            .map((a) => {
              const pages = docs.pages.filter((p) => p.links.includes(a) || docs.tips[a]?.page === p.id);
              return (
                <div key={a} className="dadm-row">
                  <span className={docs.tips[a] ? "dadm-dot on" : "dadm-dot"} />
                  <span className="small grow">{a.slice(sc.length + (sc ? 1 : 0))}</span>
                  {pages.map((p) => (
                    <button key={p.id} className="dadm-chip" onClick={() => onOpenPage(p.id)}>
                      {p.title}
                    </button>
                  ))}
                </div>
              );
            })}
        </section>
      ))}
    </div>
  );
}
