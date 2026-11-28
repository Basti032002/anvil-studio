import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "../../i18n";
import { Content, contentApi, Project } from "../../api";
import { AlertIcon, BlueprintIcon, BoxIcon, CheckIcon, ChevronIcon, CubeIcon, FlaskIcon, GemIcon, GlobeIcon, GuiIcon, LightningIcon, PawIcon, PuzzleIcon, SearchIcon, SwapIcon, TagIcon, TranslateIcon } from "../../icons";
import { nodeSpec } from "./blueprints";
import { toast } from "../../state";

type Cat = "names" | "ids" | "values" | "lang";
type Path = (string | number)[];
type Hit = { key: string; group: string; cat: Cat; label: string; path: Path; before: string };
export type OpenTarget = { kind: string; index: number } | { view: string };

const ENTRY_LISTS: { key: keyof Content; kind: string; icon: React.ReactNode; label: string }[] = [
  { key: "blocks", kind: "block", icon: <CubeIcon size={13} />, label: "Block" },
  { key: "items", kind: "item", icon: <GemIcon size={13} />, label: "Item" },
  { key: "mobs", kind: "mob", icon: <PawIcon size={13} />, label: "Kreatur" },
  { key: "blueprints", kind: "blueprint", icon: <BlueprintIcon size={13} />, label: "Blueprint" },
  { key: "guis", kind: "gui", icon: <GuiIcon size={13} />, label: "Oberfläche" },
  { key: "dimensions", kind: "dimension", icon: <GlobeIcon size={13} />, label: "Dimension" },
  { key: "structures", kind: "structure", icon: <BoxIcon size={13} />, label: "Struktur" },
  { key: "events", kind: "event", icon: <LightningIcon size={13} />, label: "Ereignis" },
  { key: "brewing", kind: "brew", icon: <FlaskIcon size={13} />, label: "Brauen" },
];
const NAME_KEYS = new Set(["nameEn", "nameDe", "name", "title"]);
/** interne Felder, die nie ersetzt werden (Verknüpfungen, Arten, Koordinaten …) */
const SKIP_KEYS = new Set(["id", "from", "to", "kind", "out", "pin", "type", "owner", "shape", "tex", "texture", "faces", "model", "pixels", "png", "x", "y", "group", "cat"]);
const ID_KINDS = new Set(["block", "item", "mob"]);

const looksLikeId = (s: string) => /^#?[a-z0-9_.-]+:[a-z0-9_/.-]+$/.test(s);
const dedupe = (parts: string[]) => parts.filter((x, i) => x && x !== parts[i - 1]);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function setAt(obj: unknown, path: Path, v: string): unknown {
  if (!path.length) return v;
  const [h, ...rest] = path;
  if (Array.isArray(obj)) {
    const copy = obj.slice();
    copy[h as number] = setAt(copy[h as number], rest, v);
    return copy;
  }
  const o = (obj ?? {}) as Record<string, unknown>;
  return { ...o, [h]: setAt(o[h as string], rest, v) };
}

/** Suchen & Ersetzen im ganzen Projekt – mit Vorschau vor dem Ersetzen */
export default function SearchReplace({
  project,
  content,
  setContent,
  initial,
  onOpen,
}: {
  project: Project;
  content: Content;
  setContent: (c: Content) => void;
  initial: string;
  onOpen: (t: OpenTarget) => void;
}) {
  const [q, setQ] = useState(initial);
  const [rep, setRep] = useState("");
  const [cs, setCs] = useState(false);
  const [word, setWord] = useState(false);
  const [cats, setCats] = useState<Record<Cat, boolean>>({ names: true, ids: false, values: true, lang: true });
  const [off, setOff] = useState<Set<string>>(new Set());
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (initial) setQ(initial);
    input.current?.focus();
  }, [initial]);

  const re = useMemo(() => {
    if (!q) return null;
    try {
      return new RegExp(word ? `\\b${escapeRe(q)}\\b` : escapeRe(q), cs ? "g" : "gi");
    } catch {
      return null;
    }
  }, [q, cs, word]);

  const { hits, groups } = useMemo(() => {
    const hits: Hit[] = [];
    const groups = new Map<string, { label: string; sub: string; icon: React.ReactNode; target: OpenTarget }>();
    if (!re) return { hits, groups };
    const test = (s: string) => {
      re.lastIndex = 0;
      return re.test(s);
    };
    const add = (group: string, cat: Cat, label: string, path: Path, before: string) => {
      if (hits.length >= 600) return;
      hits.push({ key: path.join("/"), group, cat, label, path, before });
    };
    const walk = (v: unknown, path: Path, group: string, labelOf: (p: Path) => string, depth: number) => {
      if (depth > 12) return;
      if (typeof v === "string") {
        if (v.length > 2000 || !test(v)) return;
        // Verweise wie „modid:ruby“ nur über „IDs“ ändern – sonst gingen sie kaputt
        if (looksLikeId(v)) return;
        const last = path[path.length - 1];
        const rel = path.length;
        const cat: Cat = NAME_KEYS.has(String(last)) && rel <= 3 ? "names" : "values";
        add(group, cat, labelOf(path), path, v);
        return;
      }
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, [...path, i], group, labelOf, depth + 1));
      else if (v && typeof v === "object")
        for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
          if (SKIP_KEYS.has(k)) continue;
          walk(x, [...path, k], group, labelOf, depth + 1);
        }
    };
    const fieldLabel = (k: string) =>
      (
        ({
          nameEn: t("Name"),
          nameDe: t("Name (Deutsch)"),
          name: t("Name"),
          title: t("Titel"),
          recipe: t("Rezept"),
          grid: t("Rezept"),
          result: t("Ergebnis"),
          drops: t("Drops"),
          ore: t("Erz"),
          repairItem: t("Reparatur-Item"),
          workbenchRecipes: t("Werkbank-Rezepte"),
          machine: t("Maschine"),
          description: t("Beschreibung"),
          text: t("Text"),
        }) as Record<string, string>
      )[k] ?? k;

    for (const L of ENTRY_LISTS) {
      const list = (content[L.key] as unknown[] | undefined) ?? [];
      list.forEach((entry, i) => {
        const e = entry as Record<string, unknown>;
        const group = `${L.kind}:${i}`;
        const name = String(e.nameEn || e.nameDe || e.name || e.id || L.label);
        groups.set(group, { label: name, sub: t(L.label), icon: L.icon, target: { kind: L.kind, index: i } });
        const base: Path = [L.key as string, i];
        if (ID_KINDS.has(L.kind) && typeof e.id === "string" && test(e.id)) add(group, "ids", t("ID"), [...base, "id"], e.id);
        const labelOf = (p: Path) => {
          const rel = p.slice(2);
          if (L.kind === "blueprint" && rel[0] === "nodes") {
            const node = (e.nodes as { kind: string; props?: Record<string, string> }[])[rel[1] as number];
            const spec = node ? nodeSpec(node.kind) : undefined;
            const prop = spec?.props.find((x) => x.key === rel[3]);
            return `${t("Knoten")} „${spec?.label ?? node?.kind ?? "?"}“${prop ? ` · ${prop.label}` : ""}`;
          }
          return dedupe(rel.filter((x) => typeof x === "string").map((x) => fieldLabel(String(x)))).join(" › ");
        };
        for (const [k, x] of Object.entries(e)) if (!SKIP_KEYS.has(k)) walk(x, [...base, k], group, labelOf, 0);
      });
    }
    // Sprachen
    for (const [code, m] of Object.entries(content.translations ?? {})) {
      const group = `lang:${code}`;
      groups.set(group, { label: `${t("Sprachen")} · ${code}`, sub: t("Übersetzung"), icon: <TranslateIcon size={13} />, target: { view: "loc" } });
      for (const [k, v] of Object.entries(m)) if (test(v)) add(group, "lang", k, ["translations", code, k], v);
    }
    // Plugins (z. B. Quests)
    for (const [pid, d] of Object.entries((content.pluginData ?? {}) as Record<string, Record<string, unknown>>)) {
      for (const [ed, list] of Object.entries(d ?? {})) {
        if (!Array.isArray(list)) continue;
        list.forEach((entry, j) => {
          const e = entry as Record<string, unknown>;
          const group = `plugin:${pid}:${ed}:${j}`;
          groups.set(group, { label: String(e.title || e.name || e.id || ed), sub: `${t("Plugin")} · ${ed}`, icon: <PuzzleIcon size={13} />, target: { view: "plugins" } });
          for (const [k, x] of Object.entries(e)) if (k !== "id") walk(x, ["pluginData", pid, ed, j, k], group, (p) => dedupe(p.slice(4).filter((x) => typeof x === "string").map((x) => fieldLabel(String(x)))).join(" › "), 0);
        });
      }
    }
    // Kreativ-Tabs
    {
      const group = "tabs";
      groups.set(group, { label: t("Kreativ-Tabs"), sub: t("Mod-Einstellungen"), icon: <TagIcon size={13} />, target: { view: "settings" } });
      if (content.tabName && test(content.tabName)) add(group, "names", t("Haupt-Tab"), ["tabName"], content.tabName);
      (content.tabs ?? []).forEach((x, j) => x.name && test(x.name) && add(group, "names", x.id, ["tabs", j, "name"], x.name));
    }
    return { hits, groups };
  }, [content, re]);

  const shown = hits.filter((h) => cats[h.cat]);
  const chosen = shown.filter((h) => !off.has(h.key));
  const replaceIn = (s: string) => {
    if (!re) return s;
    re.lastIndex = 0;
    return s.replace(re, rep);
  };
  const preview = (s: string) => {
    if (!re) return s;
    const parts: React.ReactNode[] = [];
    let last = 0;
    re.lastIndex = 0;
    for (const m of s.matchAll(re)) {
      const i = m.index ?? 0;
      parts.push(s.slice(last, i));
      parts.push(
        <span key={i} className="sr-old">
          {m[0]}
        </span>,
      );
      if (rep)
        parts.push(
          <span key={`n${i}`} className="sr-new">
            {rep}
          </span>,
        );
      last = i + m[0].length;
    }
    parts.push(s.slice(last));
    return parts;
  };

  async function apply() {
    if (!re || !chosen.length) return;
    let c: Content = content;
    const renames: { kind: string; from: string; to: string }[] = [];
    for (const h of chosen) {
      const after = replaceIn(h.before);
      if (h.cat === "ids") {
        const to = after.toLowerCase().replace(/[^a-z0-9_]/g, "_");
        if (!to || to === h.before) continue;
        renames.push({ kind: h.group.split(":")[0], from: h.before, to });
        c = setAt(c, h.path, to) as Content;
      } else c = setAt(c, h.path, after) as Content;
    }
    // Verweise auf umbenannte IDs nachziehen (Rezepte, Drops, Blueprints, Quests, Sprachschlüssel)
    if (renames.length) {
      const mod = project.modId;
      const fix = (v: unknown, key?: string): unknown => {
        if (typeof v === "string") {
          let s = v;
          for (const r of renames) {
            s = s.split(`${mod}:${r.from}`).join(`${mod}:${r.to}`);
            if (s === r.from && key !== "nameEn" && key !== "nameDe") s = r.to;
          }
          return s;
        }
        if (Array.isArray(v)) return v.map((x) => fix(x));
        if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, k === "id" ? x : fix(x, k)]));
        return v;
      };
      c = {
        ...c,
        blocks: c.blocks.map((x) => fix(x) as typeof x),
        items: c.items.map((x) => fix(x) as typeof x),
        mobs: c.mobs.map((x) => fix(x) as typeof x),
        blueprints: c.blueprints.map((x) => fix(x) as typeof x),
        guis: (c.guis ?? []).map((x) => fix(x) as typeof x),
        dimensions: c.dimensions.map((x) => fix(x) as typeof x),
        structures: (c.structures ?? []).map((x) => fix(x) as typeof x),
        events: c.events.map((x) => fix(x) as typeof x),
        brewing: c.brewing.map((x) => fix(x) as typeof x),
        pluginData: fix(c.pluginData ?? {}) as Content["pluginData"],
        tabIcon: renames.find((r) => r.from === c.tabIcon)?.to ?? c.tabIcon,
        translations: Object.fromEntries(
          Object.entries(c.translations ?? {}).map(([code, m]) => [
            code,
            Object.fromEntries(
              Object.entries(m).map(([k, v]) => {
                let nk = k;
                for (const r of renames) nk = nk.replace(new RegExp(`^((?:block|item|entity)\\.${escapeRe(mod)}\\.)${escapeRe(r.from)}$`), `$1${r.to}`);
                return [nk, v];
              }),
            ),
          ]),
        ),
      };
      // eigene Texturen mitnehmen
      for (const r of renames) {
        if (r.kind !== "block" && r.kind !== "item") continue;
        const png = await contentApi.textureGet(project.id, r.kind, r.from).catch(() => null);
        if (png) await contentApi.textureSave(project.id, r.kind, r.to, png).catch(() => {});
      }
    }
    setContent(c);
    setOff(new Set());
    toast(t("{n} Stellen ersetzt – rückgängig mit Strg Z.", { n: chosen.length }), "success");
  }

  const byGroup = new Map<string, Hit[]>();
  for (const h of shown) byGroup.set(h.group, [...(byGroup.get(h.group) ?? []), h]);
  const chip = (on: boolean, label: string, set: () => void) => (
    <button className={on ? "sr-chip on" : "sr-chip"} onClick={set} aria-pressed={on}>
      {on && <CheckIcon size={11} />}
      {label}
    </button>
  );

  return (
    <div className="sr">
      <div className="sr-top">
        <div className="sr-inputs">
          <label className="sr-input">
            <SearchIcon size={13} />
            <input ref={input} value={q} placeholder={t("Suchen …")} onChange={(e) => (setQ(e.target.value), setOff(new Set()))} />
          </label>
          <label className="sr-input">
            <SwapIcon size={13} />
            <input value={rep} placeholder={t("Ersetzen durch …")} onChange={(e) => setRep(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (e.ctrlKey || e.metaKey) && apply()} />
          </label>
        </div>
        <div className="sr-opts">
          {chip(cs, t("Aa · Groß/klein"), () => setCs(!cs))}
          {chip(word, t("Ganzes Wort"), () => setWord(!word))}
          <span className="sr-sep" />
          <span className="muted small">{t("In:")}</span>
          {chip(cats.names, t("Namen"), () => setCats({ ...cats, names: !cats.names }))}
          {chip(cats.values, t("Rezepte, Blueprints & Werte"), () => setCats({ ...cats, values: !cats.values }))}
          {chip(cats.lang, t("Sprachen"), () => setCats({ ...cats, lang: !cats.lang }))}
          {chip(cats.ids, t("IDs (benennt um)"), () => setCats({ ...cats, ids: !cats.ids }))}
        </div>
      </div>
      <div className="sr-bar">
        <b>{q ? t("{n} Treffer", { n: shown.length }) : t("Suchbegriff eingeben")}</b>
        {q && <span className="muted">{t("in {g} Einträgen · {c} ausgewählt", { g: byGroup.size, c: chosen.length })}</span>}
        <span className="grow" />
        {shown.length > 0 && (
          <button className="btn small" onClick={() => setOff(off.size ? new Set() : new Set(shown.map((h) => h.key)))}>
            {off.size ? t("Alle auswählen") : t("Alle abwählen")}
          </button>
        )}
        <button className="btn small primary" disabled={!chosen.length} onClick={apply} data-tip={t("Strg Enter")}>
          <SwapIcon size={13} /> {t("{n} ersetzen", { n: chosen.length })}
        </button>
      </div>
      <div className="sr-list">
        {[...byGroup.entries()].map(([g, hs]) => {
          const info = groups.get(g);
          const isClosed = closed.has(g);
          return (
            <div key={g} className="sr-group">
              <button
                className="sr-group-head"
                onClick={() =>
                  setClosed((s) => {
                    const n = new Set(s);
                    if (n.has(g)) n.delete(g);
                    else n.add(g);
                    return n;
                  })
                }
              >
                <span className={isClosed ? "sr-caret" : "sr-caret open"}>
                  <ChevronIcon size={11} />
                </span>
                {info?.icon}
                <b>{info?.label}</b>
                <span className="muted small">{info?.sub}</span>
                <span className="grow" />
                <span className="muted small">{hs.length}</span>
              </button>
              {!isClosed &&
                hs.map((h) => {
                  const on = !off.has(h.key);
                  return (
                    <div key={h.key} className={on ? "sr-hit" : "sr-hit off"}>
                      <input
                        type="checkbox"
                        checked={on}
                        aria-label={t("Ersetzen")}
                        onChange={() =>
                          setOff((s) => {
                            const n = new Set(s);
                            if (n.has(h.key)) n.delete(h.key);
                            else n.add(h.key);
                            return n;
                          })
                        }
                      />
                      <span className="sr-label muted ellipsis">{h.label}</span>
                      <span className={h.cat === "ids" || h.cat === "lang" ? "sr-text mono" : "sr-text"}>{preview(h.before)}</span>
                      <button className="icon-btn tiny" aria-label={t("Öffnen")} data-tip={t("Öffnen")} onClick={() => info && onOpen(info.target)}>
                        <ChevronIcon size={11} />
                      </button>
                    </div>
                  );
                })}
            </div>
          );
        })}
        {q && !shown.length && <div className="muted sr-empty">{t("Nichts gefunden.")}</div>}
        {hits.length >= 600 && <div className="muted small sr-empty">{t("Es werden höchstens 600 Treffer gezeigt – such genauer.")}</div>}
      </div>
      {cats.ids && shown.some((h) => h.cat === "ids") && (
        <div className="sr-warn">
          <AlertIcon size={14} />
          <span>
            <b>{t("IDs werden mit umbenannt.")}</b> {t("Texturen, Rezepte, Drops, Blueprints und Übersetzungen ziehen mit. Welten, in denen der alte Block schon steht, verlieren ihn. Rückgängig machen geht mit Strg Z.")}
          </span>
        </div>
      )}
    </div>
  );
}
