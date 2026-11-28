import { useMemo, useState } from "react";
import { t } from "../../i18n";
import { BlockDef, Content, ItemDef } from "../../api";
import { CheckIcon, CopyIcon, RefreshIcon, SearchIcon, TrashIcon } from "../../icons";

type Kind = "block" | "item";
type FieldDef = { key: string; label: string; type: "select" | "number"; options?: [string, string][]; min?: number; max?: number; step?: number; group: string };

const BLOCK_FIELDS = (): FieldDef[] => [
  { key: "tab", label: t("Kreativ-Tab"), type: "select", group: t("Allgemein") },
  {
    key: "material",
    label: t("Material & Klang"),
    type: "select",
    group: t("Allgemein"),
    options: [
      ["stone", t("Stein")],
      ["wood", t("Holz")],
      ["metal", t("Metall")],
      ["glass", t("Glas (durchsichtig)")],
      ["grass", t("Gras/Pflanze")],
      ["sand", t("Sand")],
      ["gravel", t("Kies")],
      ["wool", t("Wolle")],
    ],
  },
  { key: "light", label: t("Leuchtkraft"), type: "number", min: 0, max: 15, step: 1, group: t("Allgemein") },
  { key: "hardness", label: t("Härte"), type: "number", min: 0, step: 0.5, group: t("Abbauen") },
  { key: "resistance", label: t("Explosionsresistenz"), type: "number", min: 0, step: 1, group: t("Abbauen") },
  {
    key: "tool",
    label: t("Werkzeug"),
    type: "select",
    group: t("Abbauen"),
    options: [
      ["none", t("Keins (mit der Hand)")],
      ["pickaxe", t("Spitzhacke")],
      ["axe", t("Axt")],
      ["shovel", t("Schaufel")],
      ["hoe", t("Hacke")],
    ],
  },
  {
    key: "tier",
    label: t("Mindeststufe"),
    type: "select",
    group: t("Abbauen"),
    options: [
      ["wood", t("Holz")],
      ["stone", t("Stein")],
      ["iron", t("Eisen")],
      ["diamond", t("Diamant")],
    ],
  },
];
const ITEM_FIELDS = (): FieldDef[] => [
  { key: "tab", label: t("Kreativ-Tab"), type: "select", group: t("Allgemein") },
  {
    key: "rarity",
    label: t("Seltenheit"),
    type: "select",
    group: t("Allgemein"),
    options: [
      ["common", t("Gewöhnlich (weiß)")],
      ["uncommon", t("Ungewöhnlich (gelb)")],
      ["rare", t("Selten (türkis)")],
      ["epic", t("Episch (lila)")],
    ],
  },
  {
    key: "stackSize",
    label: t("Stapelgröße"),
    type: "select",
    group: t("Allgemein"),
    options: [
      ["64", "64"],
      ["16", "16"],
      ["1", t("1 (nicht stapelbar)")],
    ],
  },
];

/** Mehrere Blöcke oder Items gemeinsam ändern – nur angefasste Felder werden übernommen */
export default function MultiEdit({
  content,
  kind,
  indices,
  projectName,
  onApply,
  onDuplicate,
  onDelete,
  onSearch,
  onClear,
}: {
  content: Content;
  kind: Kind;
  indices: number[];
  projectName: string;
  onApply: (patch: Record<string, unknown>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onSearch: () => void;
  onClear: () => void;
}) {
  const [patch, setPatch] = useState<Record<string, string>>({});
  const list = (kind === "block" ? content.blocks : content.items) as (BlockDef | ItemDef)[];
  const picked = indices.map((i) => list[i]).filter(Boolean);
  const fields = useMemo(() => (kind === "block" ? BLOCK_FIELDS() : ITEM_FIELDS()), [kind]);
  const current = (key: string): string | null => {
    const vals = [...new Set(picked.map((x) => String((x as Record<string, unknown>)[key] ?? "")))];
    return vals.length === 1 ? vals[0] : null;
  };
  const tabOptions: [string, string][] = [["", `${content.tabName?.trim() || projectName} (${t("Haupt-Tab")})`], ...(content.tabs ?? []).map((x) => [x.id, x.name || x.id] as [string, string]), ["none", t("Nicht im Kreativ-Inventar")]];
  const label = (x: BlockDef | ItemDef) => x.nameEn || x.nameDe || x.id;
  const changes = Object.keys(patch);
  const what = kind === "block" ? t("{n} Blöcke", { n: picked.length }) : t("{n} Items", { n: picked.length });
  const groups = [...new Set(fields.map((f) => f.group))];

  const apply = () => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) {
      const f = fields.find((x) => x.key === k);
      out[k] = f?.type === "number" || k === "stackSize" ? Number(v) : v;
    }
    onApply(out);
    setPatch({});
  };

  return (
    <div className="multi">
      <div className="multi-main">
        <div className="multi-head">
          <div className="grow">
            <div className="multi-title">{t("{what} bearbeiten", { what })}</div>
            <div className="muted small ellipsis">{picked.map(label).join(", ")}</div>
          </div>
        </div>
        <div className="multi-hint">{t("Es ändert sich nur, was du anfasst (grüner Punkt). Felder mit „verschieden“ bleiben bei jedem Eintrag, wie sie sind.")}</div>
        {groups.map((g) => (
          <section key={g} className="panel multi-group">
            <b>{g}</b>
            {fields
              .filter((f) => f.group === g)
              .map((f) => {
                const changed = f.key in patch;
                const cur = current(f.key);
                const value = changed ? patch[f.key] : (cur ?? "");
                const opts = f.key === "tab" ? tabOptions : (f.options ?? []);
                return (
                  <div key={f.key} className={changed ? "multi-row changed" : "multi-row"}>
                    <span className="multi-label">
                      <span className="multi-dot" />
                      {f.label}
                    </span>
                    {f.type === "select" ? (
                      <select className="input" value={changed || cur !== null ? value : "__mixed"} onChange={(e) => setPatch((p) => ({ ...p, [f.key]: e.target.value }))}>
                        {!changed && cur === null && (
                          <option value="__mixed" disabled>
                            {t("verschieden")}
                          </option>
                        )}
                        {opts.map(([id, l]) => (
                          <option key={id} value={id}>
                            {l}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className="input"
                        type="number"
                        min={f.min}
                        max={f.max}
                        step={f.step}
                        value={value}
                        placeholder={cur === null ? t("verschieden") : ""}
                        onChange={(e) => setPatch((p) => ({ ...p, [f.key]: e.target.value }))}
                      />
                    )}
                    <span className="multi-reset">
                      {changed && (
                        <button
                          className="icon-btn tiny"
                          aria-label={t("Zurücksetzen")}
                          data-tip={t("Zurücksetzen")}
                          onClick={() =>
                            setPatch((p) => {
                              const n = { ...p };
                              delete n[f.key];
                              return n;
                            })
                          }
                        >
                          <RefreshIcon size={12} />
                        </button>
                      )}
                    </span>
                  </div>
                );
              })}
          </section>
        ))}
      </div>
      <aside className="multi-side">
        <b>{t("Was ändert sich?")}</b>
        {changes.length ? (
          changes.map((k) => {
            const f = fields.find((x) => x.key === k)!;
            const opts = k === "tab" ? tabOptions : (f.options ?? []);
            const shown = opts.find(([id]) => id === patch[k])?.[1] ?? patch[k];
            return (
              <div key={k} className="multi-change">
                <span className="multi-dot on" />
                <span className="grow">{f.label}</span>
                <span className="mono small">→ {shown}</span>
              </div>
            );
          })
        ) : (
          <span className="muted small">{t("Noch nichts geändert.")}</span>
        )}
        {changes.length > 0 && <span className="muted small">{t("bei allen {what}", { what })}</span>}
        <span className="grow" />
        <b>{t("Für alle")}</b>
        <button className="btn small" onClick={onDuplicate}>
          <CopyIcon size={13} /> {t("Alle duplizieren")}
        </button>
        <button className="btn small" onClick={onSearch}>
          <SearchIcon size={13} /> {t("In Suchen & Ersetzen öffnen")}
        </button>
        <button className="btn small danger" onClick={onDelete}>
          <TrashIcon size={13} /> {t("{what} löschen …", { what })}
        </button>
      </aside>
      <div className="multi-foot">
        <span className="muted">{changes.length ? t("{n} Änderungen", { n: changes.length }) : t("Strg-Klick: einzeln · Umschalt-Klick: Bereich · Esc: Auswahl aufheben")}</span>
        <span className="grow" />
        <button className="btn small" onClick={() => (changes.length ? setPatch({}) : onClear())}>
          {changes.length ? t("Verwerfen") : t("Auswahl aufheben")}
        </button>
        <button className="btn small primary" disabled={!changes.length} onClick={apply}>
          <CheckIcon size={13} /> {t("Auf {what} anwenden", { what })}
        </button>
      </div>
    </div>
  );
}
