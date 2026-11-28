import { useEffect, useMemo, useState } from "react";
import { Segmented } from "../components/Chrome";
import { confirmDialog } from "../components/Overlay";
import { t } from "../i18n";
import { BookIcon, PlusIcon, SearchIcon, TrashIcon, UndoIcon } from "../icons";
import { toast } from "../state";
import { useWorkshop } from "../workshop";
import DocMarkdown, { outline } from "./DocMarkdown";
import { DEFAULT_PAGES } from "./pages";
import { DOC_CATEGORIES, type DocPage, hidePage, knownAnchors, openDocs, saveTip, savePage, slugify, useDocs } from "./store";

/** Editor für eine Seite – im Entwicklerbereich und direkt in der Dokumentation („Seite bearbeiten“) */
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
  useEffect(() => {
    setTitle(page?.title ?? "");
    setCategory(page?.category ?? DOC_CATEGORIES[0]);
    setOrder(page?.order ?? 900);
    setStatus(page?.status ?? "draft");
    setBody(page?.body ?? `# ${t("Neue Seite")}\n\n`);
    setLinks(page?.links ?? []);
  }, [page?.id, page?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const id = page?.id ?? slugify(title);
  const cats = [...new Set([...DOC_CATEGORIES, ...docs.pages.map((p) => p.category)])];
  const anchors = knownAnchors();
  const titleOf = (pid: string) => docs.pages.find((p) => p.id === pid)?.title;
  const taken = isNew && docs.pages.some((p) => p.id === id);

  const run = async (f: () => Promise<void>, ok: string, after?: string) => {
    setBusy(true);
    try {
      await f();
      toast(ok, "success");
      onDone(after);
    } catch (e) {
      toast(String(e), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dadm-editor">
      <div className="dadm-fields">
        <label className="field">
          <span className="field-label">{t("Titel")}</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">{t("Kategorie")}</span>
          <input className="input" list="doc-cats" value={category} onChange={(e) => setCategory(e.target.value)} />
          <datalist id="doc-cats">
            {cats.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="field narrow">
          <span className="field-label">{t("Reihenfolge")}</span>
          <input className="input" type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} />
        </label>
        <div className="field">
          <span className="field-label">{t("Status")}</span>
          <Segmented
            label={t("Status")}
            value={status}
            onChange={(v) => setStatus(v as "draft" | "published")}
            options={[
              { value: "draft", label: t("Entwurf") },
              { value: "published", label: t("Veröffentlicht") },
            ]}
          />
        </div>
      </div>
      <div className="small muted mono">
        {t("Seiten-ID")}: {id || "–"} {taken && <span className="error-text">· {t("schon vergeben")}</span>}
      </div>
      <div className="dadm-split">
        <div className="dadm-pane">
          <div className="dadm-pane-head">
            {t("Markdown")}
            <span className="muted small">{t("# Titel · ## Abschnitt · **fett** · | Tabelle | · > 💡 Tipp · > ⚠ Warnung · [[seiten-id#Abschnitt]]")}</span>
          </div>
          <textarea className="input mono dadm-md" value={body} spellCheck={false} onChange={(e) => setBody(e.target.value)} />
        </div>
        <div className="dadm-pane">
          <div className="dadm-pane-head">{t("Vorschau")}</div>
          <div className="dadm-preview">
            <DocMarkdown text={body} onLink={() => {}} titleOf={titleOf} />
          </div>
        </div>
      </div>
      <div className="dadm-links">
        <div className="dadm-pane-head">
          {t("Verknüpft mit")}
          <span className="muted small">{t("Felder und Auswahlmöglichkeiten, deren „?“ auf diese Seite zeigt")}</span>
        </div>
        <div className="dadm-chips">
          {links.length === 0 && <span className="muted small">{t("Noch keine Verknüpfung.")}</span>}
          {links.map((a) => (
            <span key={a} className="dadm-chip mono">
              {a}
              <button aria-label={t("Entfernen")} onClick={() => setLinks(links.filter((x) => x !== a))}>
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="dadm-addlink">
          <input className="input mono" list="doc-anchors" placeholder={t("z. B. block/Härte")} value={addLink} onChange={(e) => setAddLink(e.target.value)} />
          <datalist id="doc-anchors">
            {anchors.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          <button
            className="btn small"
            disabled={!addLink.trim() || links.includes(addLink.trim())}
            onClick={() => (setLinks([...links, addLink.trim()]), setAddLink(""))}
          >
            <PlusIcon size={13} /> {t("Verknüpfung hinzufügen")}
          </button>
        </div>
      </div>
      <div className="dadm-foot">
        {page && !isNew && page.builtin && page.edited && (
          <button className="btn ghost small" disabled={busy} onClick={async () => (await confirmDialog(t("Auf Original zurücksetzen?"), t("Deine Änderungen an dieser Seite gehen verloren."), t("Zurücksetzen"), t("Abbrechen"), true)) && run(() => savePage(page.id, null), t("Original wiederhergestellt."), page.id)}>
            <UndoIcon size={13} /> {t("Auf Original zurücksetzen")}
          </button>
        )}
        {page && !isNew && (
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
        )}
        <span className="grow muted small">{t("Gilt sofort für alle Nutzer")}</span>
        <button className="btn ghost small" disabled={busy} onClick={() => onDone(page?.id)}>
          {t("Abbrechen")}
        </button>
        <button className="btn primary small" disabled={busy || !title.trim() || !id || !!taken} onClick={() => run(() => savePage(id, { title: title.trim(), category: category.trim() || DOC_CATEGORIES[0], order, status, body, links }), t("Seite gespeichert."), id)}>
          {t("Speichern")}
        </button>
      </div>
    </div>
  );
}

/** Entwicklerbereich → Dokumentation */
export default function DocsAdmin() {
  const docs = useDocs();
  const ws = useWorkshop();
  const [tab, setTab] = useState<"pages" | "tips" | "links">("pages");
  const [selId, setSelId] = useState<string | null>(docs.pages[0]?.id ?? null);
  const [isNew, setIsNew] = useState(false);
  const sel = isNew ? null : docs.pages.find((p) => p.id === selId) ?? null;
  const hiddenBuiltins = useMemo(() => {
    const ids = new Set(docs.pages.map((p) => p.id));
    return DEFAULT_PAGES.map((p) => p.id).filter((i) => !ids.has(i));
  }, [docs.pages]);

  if (!ws.me?.admin)
    return (
      <div className="callout warn">
        <div>
          <div className="callout-title">{t("Workshop-Admin nötig")}</div>
          <div className="small">{t("Dokumentation und Tipps liegen auf dem Workshop-Server. Melde dich mit einem Minecraft-Konto an, das dort als Admin eingetragen ist (ADMIN_NAMES).")}</div>
        </div>
      </div>
    );

  return (
    <div className="dadm">
      <div className="dadm-top">
        <Segmented
          label={t("Dokumentation")}
          value={tab}
          onChange={(v) => setTab(v as typeof tab)}
          options={[
            { value: "pages", label: t("Seiten · {n}", { n: docs.pages.length }) },
            { value: "tips", label: t("Tipps · {n}", { n: Object.keys(docs.tips).length }) },
            { value: "links", label: t("Verknüpfungen") },
          ]}
        />
        <span className="grow" />
        {docs.error && <span className="small error-text">{t("Server nicht erreichbar – Änderungen werden nicht gespeichert.")}</span>}
        <button className="btn ghost small" onClick={() => openDocs()}>
          <BookIcon size={13} /> {t("Dokumentation öffnen")}
        </button>
      </div>
      {tab === "pages" && (
        <div className="dadm-pages">
          <aside className="dadm-list">
            <button className="btn small primary" onClick={() => (setIsNew(true), setSelId(null))}>
              <PlusIcon size={13} /> {t("Neue Seite")}
            </button>
            {[...new Set(docs.pages.map((p) => p.category))].map((c) => (
              <div key={c}>
                <div className="dadm-cat">{c}</div>
                {docs.pages
                  .filter((p) => p.category === c)
                  .map((p) => (
                    <button key={p.id} className={!isNew && selId === p.id ? "dadm-item active" : "dadm-item"} onClick={() => (setIsNew(false), setSelId(p.id))}>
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
                  <button key={id} className="dadm-item muted" onClick={() => savePage(id, null).then(() => toast(t("Seite wiederhergestellt."), "success")).catch((e) => toast(String(e), "error"))} data-tip={t("Wieder einblenden")}>
                    <span className="grow mono">{id}</span>
                    <UndoIcon size={12} />
                  </button>
                ))}
              </>
            )}
          </aside>
          {isNew || sel ? (
            <PageEditor
              page={sel}
              isNew={isNew}
              onDone={(id) => {
                setIsNew(false);
                if (id) setSelId(id);
              }}
            />
          ) : (
            <p className="muted">{t("Seite links auswählen.")}</p>
          )}
        </div>
      )}
      {tab === "tips" && <TipsList />}
      {tab === "links" && <LinksList onOpenPage={(id) => (setTab("pages"), setIsNew(false), setSelId(id))} />}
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
