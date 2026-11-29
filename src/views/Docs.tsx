import { FeedbackButton } from "../components/Feedback";
import { useEffect, useMemo, useRef, useState } from "react";
import DocMarkdown, { headingId, outline } from "../docs/DocMarkdown";
import { anchorLabel, PageEditor } from "../docs/DocsAdmin";
import { readMinutes } from "../docs/format";
import { setEditMode, useDocs } from "../docs/store";
import { t } from "../i18n";
import { BookIcon, PencilIcon, PlusIcon, SearchIcon } from "../icons";
import { useWorkshop } from "../workshop";

export type DocTarget = { page?: string; section?: string; n: number };



export default function Docs({ target }: { target: DocTarget | null }) {
  const docs = useDocs();
  const ws = useWorkshop();
  const admin = !!ws.me?.admin;
  const visible = docs.pages.filter((p) => p.status === "published" || admin);
  const [pageId, setPageId] = useState<string>(target?.page ?? visible[0]?.id ?? "");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<"edit" | "new" | null>(null);
  const [activeSec, setActiveSec] = useState("");
  const article = useRef<HTMLDivElement>(null);
  const pendingSection = useRef<string | undefined>(target?.section);

  useEffect(() => {
    if (!target) return;
    if (target.page) setPageId(target.page);
    pendingSection.current = target.section;
    setEditing(null);
    setQ("");
  }, [target?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const page = visible.find((p) => p.id === pageId) ?? visible[0];
  const out = useMemo(() => outline(page?.body ?? ""), [page?.body]);

  // Zum Abschnitt springen, sobald die Seite gerendert ist
  useEffect(() => {
    const sec = pendingSection.current;
    pendingSection.current = undefined;
    const el = article.current;
    if (!el) return;
    if (sec) {
      const h = el.querySelector(`#${CSS.escape(headingId(sec))}`) as HTMLElement | null;
      if (h) {
        lockScroll.current = Date.now() + 900;
        el.scrollTo({ top: h.offsetTop - 16, behavior: "smooth" });
        h.classList.add("doc-flash");
        window.setTimeout(() => h.classList.remove("doc-flash"), 1600);
        setActiveSec(headingId(sec));
        return;
      }
    }
    el.scrollTo({ top: 0 });
    setActiveSec("");
  }, [page?.id, target?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const lockScroll = useRef(0);
  const onScroll = () => {
    const el = article.current;
    if (!el || Date.now() < lockScroll.current) return;
    let cur = "";
    for (const o of out) {
      const h = el.querySelector(`#${CSS.escape(o.id)}`) as HTMLElement | null;
      if (h && h.offsetTop - el.scrollTop < 80) cur = o.id;
    }
    setActiveSec(cur);
  };

  const go = (id: string, section?: string) => {
    pendingSection.current = section;
    setEditing(null);
    setQ("");
    if (id === page?.id && section) {
      const el = article.current?.querySelector(`#${CSS.escape(headingId(section))}`) as HTMLElement | null;
      if (el && article.current) {
        lockScroll.current = Date.now() + 900;
        article.current.scrollTo({ top: el.offsetTop - 16, behavior: "smooth" });
        setActiveSec(headingId(section));
      }
      return;
    }
    setPageId(id);
  };
  const titleOf = (id: string) => docs.pages.find((p) => p.id === id)?.title;

  const qq = q.trim().toLowerCase();
  const hits = qq
    ? visible
        .map((p) => {
          const ti = p.title.toLowerCase().includes(qq);
          const at = p.body.toLowerCase().indexOf(qq);
          if (!ti && at < 0) return null;
          const snip = at >= 0 ? p.body.slice(Math.max(0, at - 40), at + 80).replace(/[#*|`>[\]]/g, "").replace(/\s+/g, " ") : "";
          return { p, ti, snip };
        })
        .filter((x): x is NonNullable<typeof x> => !!x)
        .sort((a, b) => Number(b.ti) - Number(a.ti))
    : [];
  const cats = [...new Set(visible.map((p) => p.category))];
  const see = page
    ? [...new Set([...page.body.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()))]
        .filter((id) => id !== page.id)
        .map((id) => visible.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => !!p)
        .slice(0, 5)
    : [];


  return (
    <div className="docs">
      <aside className="docs-nav">
        <div className="docs-nav-head">
          <BookIcon size={16} /> {t("Dokumentation")}
        </div>
        <label className="docs-search">
          <SearchIcon size={13} />
          <input placeholder={t("Doku durchsuchen …")} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQ("")} />
        </label>
        <div className="docs-nav-list">
          {qq ? (
            hits.length === 0 ? (
              <p className="muted small docs-empty">{t("Nichts gefunden.")}</p>
            ) : (
              hits.map(({ p, snip }) => (
                <button key={p.id} className="docs-hit" onClick={() => go(p.id)}>
                  <span className="docs-hit-title">{p.title}</span>
                  {snip && <span className="docs-hit-snip">…{snip}…</span>}
                </button>
              ))
            )
          ) : (
            cats.map((c) => (
              <div key={c} className="docs-cat">
                <div className="docs-cat-title">{c}</div>
                {visible
                  .filter((p) => p.category === c)
                  .map((p) => (
                    <button key={p.id} className={p.id === page?.id && editing !== "new" ? "docs-link active" : "docs-link"} onClick={() => go(p.id)}>
                      {p.title}
                      {p.status === "draft" && <span className="dadm-badge draft">{t("Entwurf")}</span>}
                    </button>
                  ))}
              </div>
            ))
          )}
        </div>
        {admin && (
          <div className="docs-nav-foot">
            <button className="btn ghost small" onClick={() => setEditing("new")}>
              <PlusIcon size={13} /> {t("Neue Seite")}
            </button>
            <button className={docs.editMode ? "btn small primary" : "btn ghost small"} onClick={() => setEditMode(!docs.editMode)} data-tip={t("Zeigt an jedem Feld einen Stift zum Bearbeiten der Tipps")}>
              <PencilIcon size={12} /> {t("Tipps bearbeiten")}
            </button>
          </div>
        )}
      </aside>

      {editing ? (
        <div className="docs-edit">
          <div className="docs-edit-head">{editing === "new" ? t("Neue Seite") : t("Seite bearbeiten · {n}", { n: page?.title ?? "" })}</div>
          <PageEditor
            page={editing === "new" ? null : page ?? null}
            isNew={editing === "new"}
            onDone={(id) => {
              setEditing(null);
              if (id) setPageId(id);
            }}
          />
        </div>
      ) : (
        <>
          <article className="docs-article" ref={article} onScroll={onScroll}>
            {!page ? (
              <p className="muted">{docs.loaded ? t("Keine Seiten vorhanden.") : t("Lädt …")}</p>
            ) : (
              <div className="docs-article-inner">
                <div className="docs-crumbs">
                  {t("Dokumentation")} › {page.category}
                </div>
                <div className="docs-title-row">
                  <h1>{page.title}</h1>
                  <span className="grow" />
                  <FeedbackButton area={`${t("Dokumentation")} › ${page.title}`} />
                  {admin && (
                    <button className="btn ghost small" onClick={() => setEditing("edit")}>
                      <PencilIcon size={12} /> {t("Seite bearbeiten")}
                    </button>
                  )}
                </div>
                <div className="docs-meta">
                  <span className="docs-chip">{page.category}</span>
                  {page.status === "draft" && <span className="dadm-badge draft">{t("Entwurf")}</span>}
                  <span>
                    · {t("{n} Min. Lesezeit", { n: readMinutes(page.body) })}
                    {page.updatedBy ? ` · ${t("zuletzt geändert von {n} am {d}", { n: page.updatedBy, d: new Date((page.updatedAt ?? 0) * 1000).toLocaleDateString(undefined, { day: "2-digit", month: "2-digit" }) })}` : ""}
                  </span>
                </div>
                <DocMarkdown text={page.body} onLink={go} titleOf={titleOf} skipTitle />
              </div>
            )}
          </article>
          <aside className="docs-side">
            {out.length > 0 && (
              <>
                <div className="docs-side-title">{t("Auf dieser Seite")}</div>
                {out.map((o) => (
                  <button key={o.id} className={(activeSec === o.id ? "docs-toc active" : "docs-toc") + (o.level === 3 ? " sub" : "")} onClick={() => go(page!.id, o.text)}>
                    {o.text}
                  </button>
                ))}
              </>
            )}
            {see.length > 0 && (
              <>
                <div className="docs-side-title">{t("Siehe auch")}</div>
                {see.map((p) => (
                  <button key={p.id} className="docs-see" onClick={() => go(p.id)}>
                    <b>{p.title}</b>
                    <span>{p.category}</span>
                  </button>
                ))}
              </>
            )}
            {page && page.links.length > 0 && (
              <>
                <div className="docs-side-title">{t("Verknüpft mit")}</div>
                {page.links.map((a) => (
                  <span key={a} className="docs-linked" data-tip={t("An diesem Feld führt das „?“ hierher.")}>
                    <span className="docs-linked-ic">↗</span>
                    {anchorLabel(a)}
                  </span>
                ))}
              </>
            )}
          </aside>
        </>
      )}
    </div>
  );
}
