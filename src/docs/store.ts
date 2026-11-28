// Dokumentation: mitgelieferte Seiten/Tipps + Änderungen vom Workshop-Server.
// Der Server gewinnt; { deleted: true } blendet eine Seite/einen Tipp aus.
import { useSyncExternalStore } from "react";
import { wsApi } from "../workshop";
import { DEFAULT_PAGES, DOC_CATEGORIES, type DocPageDef } from "./pages";
import { DEFAULT_TIPS, type TipDef } from "./tips";

export type DocPage = DocPageDef & { status: "draft" | "published"; builtin: boolean; edited: boolean; updatedBy?: string; updatedAt?: number };
export type Tip = TipDef & { builtin: boolean; edited: boolean };

type ServerPage = Partial<DocPageDef> & { id: string; status?: string; deleted?: boolean; updatedAt?: number; updatedBy?: string };
type ServerTip = Partial<TipDef> & { deleted?: boolean };

type State = { pages: DocPage[]; tips: Record<string, Tip>; loaded: boolean; error: string; editMode: boolean };

const builtinPages = new Map(DEFAULT_PAGES.map((p) => [p.id, p]));
let server: { pages: ServerPage[]; tips: Record<string, ServerTip> } = { pages: [], tips: {} };
let state: State = { ...merge(), loaded: false, error: "", editMode: false };
const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((l) => l());
}

function merge(): Pick<State, "pages" | "tips"> {
  const byId = new Map<string, DocPage>();
  for (const p of DEFAULT_PAGES) byId.set(p.id, { ...p, status: "published", builtin: true, edited: false });
  for (const sp of server.pages) {
    const base = byId.get(sp.id);
    if (sp.deleted) {
      byId.delete(sp.id);
      continue;
    }
    byId.set(sp.id, {
      id: sp.id,
      title: sp.title ?? base?.title ?? sp.id,
      category: sp.category ?? base?.category ?? DOC_CATEGORIES[0],
      order: typeof sp.order === "number" ? sp.order : base?.order ?? 999,
      links: Array.isArray(sp.links) ? sp.links : base?.links ?? [],
      body: sp.body ?? base?.body ?? "",
      status: sp.status === "draft" ? "draft" : "published",
      builtin: builtinPages.has(sp.id),
      edited: true,
      updatedAt: sp.updatedAt,
      updatedBy: sp.updatedBy,
    });
  }
  const pages = [...byId.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  const tips: Record<string, Tip> = {};
  for (const [k, v] of Object.entries(DEFAULT_TIPS)) tips[k] = { ...v, builtin: true, edited: false };
  for (const [k, v] of Object.entries(server.tips)) {
    if (v.deleted) {
      delete tips[k];
      continue;
    }
    if (!v.text) continue;
    tips[k] = { text: v.text, page: v.page || undefined, section: v.section || undefined, builtin: k in DEFAULT_TIPS, edited: true };
  }
  // Verknüpfungen von Seiten → Tipps: Felder ohne eigenen Tipp-Link zeigen auf die Seite
  return { pages, tips };
}

let loading: Promise<void> | null = null;
export function loadDocs(force = false) {
  if (loading && !force) return loading;
  loading = wsApi
    .docsGet()
    .then((r) => {
      server = { pages: (r.pages ?? []) as ServerPage[], tips: (r.tips ?? {}) as Record<string, ServerTip> };
      state = { ...state, ...merge(), loaded: true, error: "" };
      emit();
    })
    .catch((e) => {
      state = { ...state, loaded: true, error: String(e) };
      emit();
    });
  return loading;
}

export function useDocs(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      if (!state.loaded) loadDocs();
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export function setEditMode(on: boolean) {
  state = { ...state, editMode: on };
  emit();
}
export const getDocsState = () => state;

/** Seite auf dem Server speichern (null = auf Original zurücksetzen bzw. eigene Seite löschen) */
export async function savePage(id: string, page: Partial<DocPage> | null) {
  const body = page ? { title: page.title, category: page.category, order: page.order, status: page.status, body: page.body, links: page.links ?? [] } : null;
  await wsApi.adminDocsPage(id, body);
  server = { ...server, pages: [...server.pages.filter((p) => p.id !== id), ...(body ? [{ id, ...body } as ServerPage] : [])] };
  state = { ...state, ...merge() };
  emit();
  loadDocs(true);
}

/** Mitgelieferte Seite ausblenden */
export async function hidePage(id: string) {
  await wsApi.adminDocsPage(id, { deleted: true });
  server = { ...server, pages: [...server.pages.filter((p) => p.id !== id), { id, deleted: true }] };
  state = { ...state, ...merge() };
  emit();
}

/** Tipp speichern; tip=null setzt auf Original zurück, { deleted: true } entfernt ihn */
export async function saveTip(anchor: string, tip: (TipDef & { deleted?: boolean }) | null) {
  await wsApi.adminDocsTip(anchor, tip ? { ...tip } : null);
  const tips = { ...server.tips };
  if (tip) tips[anchor] = tip;
  else delete tips[anchor];
  server = { ...server, tips };
  state = { ...state, ...merge() };
  emit();
}

export const isServerTip = (anchor: string) => anchor in server.tips;

/** Alle Felder, die im Programm schon einmal angezeigt wurden (für die Auswahl im Admin-Bereich) */
const seen = new Set<string>([...Object.keys(DEFAULT_TIPS), ...DEFAULT_PAGES.flatMap((p) => p.links)]);
export function noteAnchor(a: string) {
  seen.add(a);
}
export const knownAnchors = () => [...seen].sort();

/** Seiten, die mit einem Feld verknüpft sind */
export function pagesForAnchor(pages: DocPage[], anchor: string) {
  return pages.filter((p) => p.links.includes(anchor));
}

export function slugify(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "seite"
  );
}

/** Dokumentation öffnen (optional an einem Abschnitt) */
export function openDocs(page?: string, section?: string) {
  window.dispatchEvent(new CustomEvent("anvil:docs-open", { detail: { page, section } }));
}

export { DOC_CATEGORIES };
