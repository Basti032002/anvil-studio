// Entwicklerbereich → Meldungen: Problem melden, Abstürze und Feedback an einem Ort.
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useMemo, useState } from "react";
import { t } from "../i18n";
import { CheckIcon, RefreshIcon, SearchIcon, TrashIcon } from "../icons";
import { confirmDialog } from "../components/Overlay";
import { toast } from "../state";
import { type ReportDetail, type ReportList, type ReportStatus, useWorkshop, wsApi } from "../workshop";

const KIND_COLOR: Record<string, string> = { app_crash: "var(--error-text, #e5534b)", mc_crash: "var(--warn)", build: "var(--warn)", feedback: "var(--dev, #a98bf5)", manual: "var(--info)", problem: "var(--info)" };
const STATUS_LABEL = (): Record<ReportStatus, string> => ({ open: t("Offen"), progress: t("In Arbeit"), done: t("Erledigt") });
const CHANNEL_LABEL = (): Record<string, string> => ({ stable: t("Stabil"), beta: t("Beta"), dev: t("Dev"), "": t("unbekannt") });

function ago(sec: number) {
  const d = Date.now() / 1000 - sec;
  if (d < 60) return t("gerade eben");
  if (d < 3600) return t("vor {n} Min.", { n: Math.floor(d / 60) });
  if (d < 86400) return t("vor {n} Std.", { n: Math.floor(d / 3600) });
  if (d < 172800) return t("gestern");
  return new Date(sec * 1000).toLocaleDateString();
}

export default function ReportsAdmin() {
  const ws = useWorkshop();
  const [status, setStatus] = useState<ReportStatus | "">("open");
  const [group, setGroup] = useState(true);
  const [data, setData] = useState<ReportList | null>(null);
  const [kind, setKind] = useState("");
  const [area, setArea] = useState("");
  const [channel, setChannel] = useState("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<number | null>(null);
  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [openLog, setOpenLog] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    wsApi
      .adminAppReports(status, group)
      .then(setData)
      .catch((e) => toast(String(e), "error"))
      .finally(() => setLoading(false));
  };
  useEffect(load, [status, group]); // eslint-disable-line react-hooks/exhaustive-deps
  // Beim Öffnen mit GitHub abgleichen: gelöschte Issues verschwinden, geschlossene werden „Erledigt“
  const sync = (manual = false) =>
    wsApi
      .adminAppReportsSync()
      .then((r) => {
        if (r.removed || r.closed) {
          toast(t("Mit GitHub abgeglichen: {r} entfernt, {c} erledigt.", { r: r.removed, c: r.closed }), "info");
          load();
        } else if (manual) toast(r.github ? t("Mit GitHub abgeglichen – alles aktuell.") : t("GitHub ist auf dem Server nicht eingerichtet (GITHUB_ISSUES_REPO / Token)."), "info");
      })
      .catch((e) => manual && toast(String(e), "error"));
  useEffect(() => {
    sync();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setDetail(null);
    setOpenLog(null);
    if (sel !== null) wsApi.adminAppReport(sel).then(setDetail).catch((e) => toast(String(e), "error"));
  }, [sel]);

  const qq = q.trim().toLowerCase();
  const rows = useMemo(
    () => (data?.reports ?? []).filter((r) => (!kind || r.kind === kind) && (!area || r.area.split(" › ")[0] === area) && (!channel || r.channel === channel) && (!qq || r.title.toLowerCase().includes(qq) || r.area.toLowerCase().includes(qq) || r.reporters.join(" ").toLowerCase().includes(qq))),
    [data, kind, area, channel, qq],
  );
  const areas = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of data?.reports ?? []) {
      const a = r.area.split(" › ")[0] || t("Sonstiges");
      m.set(a, (m.get(a) ?? 0) + r.count);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [data]);

  if (!ws.me?.admin)
    return (
      <div className="page admin">
        <div className="callout warn">
          <div>
            <div className="callout-title">{t("Workshop-Admin nötig")}</div>
            <div className="small">{t("Meldungen liegen auf dem Workshop-Server. Melde dich mit einem Minecraft-Konto an, das dort als Admin eingetragen ist (ADMIN_NAMES).")}</div>
          </div>
        </div>
      </div>
    );

  const kindLabel = (k: string, fb?: string) => (data?.kinds[k] ?? k) + (fb && data?.feedback[fb] ? ` · ${data.feedback[fb]}` : "");
  const setSt = (id: number, st: ReportStatus) =>
    wsApi
      .adminAppReportStatus(id, st, group)
      .then((r) => {
        toast(r.changed > 1 ? t("{n} Meldungen: {s}", { n: r.changed, s: STATUS_LABEL()[st] }) : STATUS_LABEL()[st], "success");
        load();
        if (detail) setDetail({ ...detail, status: st });
      })
      .catch((e) => toast(String(e), "error"));
  const f = (label: string, n: number | undefined, active: boolean, onClick: () => void, color?: string) => (
    <button key={label} className={active ? "rep-filter active" : "rep-filter"} onClick={onClick}>
      {color && <span className="rep-dot" style={{ background: color }} />}
      <span className="grow">{label}</span>
      <span className="rep-n">{n ?? 0}</span>
    </button>
  );
  const sc = data?.counts.status ?? {};
  return (
    <div className="rep">
      <aside className="rep-side">
        <div className="rep-head">{t("Status")}</div>
        {f(t("Offen"), sc.open, status === "open", () => setStatus("open"))}
        {f(t("In Arbeit"), sc.progress, status === "progress", () => setStatus("progress"))}
        {f(t("Erledigt"), sc.done, status === "done", () => setStatus("done"))}
        {f(t("Alle"), Object.values(sc).reduce((a, b) => a + b, 0), status === "", () => setStatus(""))}
        <div className="rep-head">{t("Art")}</div>
        {Object.entries(data?.counts.kind ?? {}).map(([k, n]) => f(data?.kinds[k] ?? k, n, kind === k, () => setKind(kind === k ? "" : k), KIND_COLOR[k]))}
        <div className="rep-head">{t("Bereich")}</div>
        {areas.map(([a, n]) => f(a, n, area === a, () => setArea(area === a ? "" : a)))}
        <div className="rep-head">{t("Kanal")}</div>
        {Object.entries(data?.counts.channel ?? {}).map(([c, n]) => f(CHANNEL_LABEL()[c] ?? c, n, channel === c, () => setChannel(channel === c ? "" : c)))}
      </aside>
      <div className="rep-main">
        <div className="rep-bar">
          <label className="dadm-search rep-search">
            <SearchIcon size={12} />
            <input className="input" placeholder={t("Meldungen durchsuchen …")} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <span className="grow" />
          <button className={group ? "fb-chip on" : "fb-chip"} onClick={() => setGroup((g) => !g)}>
            {group && <CheckIcon size={11} />} {t("Gleiche zusammenfassen")}
          </button>
          <button className="icon-btn" onClick={() => (load(), sync(true))} disabled={loading} aria-label={t("Aktualisieren")} data-tip={t("Aktualisieren und mit GitHub abgleichen")}>
            <span className={loading ? "spin-icon" : ""}>
              <RefreshIcon size={14} />
            </span>
          </button>
        </div>
        <div className="rep-cols">
          <span>{t("Meldung")}</span>
          <span>{t("Bereich")}</span>
          <span>{t("Status")}</span>
          <span>{t("Anzahl")}</span>
          <span className="right">{t("Zeit")}</span>
        </div>
        <div className="rep-list">
          {!data ? (
            <p className="muted rep-empty">{t("Lade …")}</p>
          ) : rows.length === 0 ? (
            <p className="muted rep-empty">{t("Keine Meldungen.")}</p>
          ) : (
            rows.map((r) => (
              <button key={r.id} className={sel === r.id ? "rep-row active" : "rep-row"} onClick={() => setSel(r.id)}>
                <span className="rep-t">
                  <span className="rep-title">{r.title}</span>
                  <span className="rep-sub">
                    <span className="rep-dot" style={{ background: KIND_COLOR[r.kind] ?? "var(--muted)" }} />
                    {kindLabel(r.kind, r.feedbackType)}
                    {r.version ? ` · ${r.version}` : ""}
                  </span>
                </span>
                <span className="rep-area">{r.area.split(" › ")[0] || "–"}</span>
                <span>
                  <span className={`rep-st ${r.status}`}>{STATUS_LABEL()[r.status] ?? r.status}</span>
                </span>
                <span className="muted">{r.count > 1 ? `×${r.count}` : ""}</span>
                <span className="muted small right">{ago(r.createdAt)}</span>
              </button>
            ))
          )}
        </div>
      </div>
      <aside className="rep-detail">
        {!detail ? (
          <p className="muted">{t("Links eine Meldung auswählen.")}</p>
        ) : (
          <>
            <div className="row gap-6">
              <span className="rep-kind" style={{ color: KIND_COLOR[detail.kind], borderColor: KIND_COLOR[detail.kind] }}>
                {kindLabel(detail.kind, detail.feedbackType)}
              </span>
              <span className="grow" />
              {detail.same.length > 1 && <span className="muted small">{t("{n} gleiche Meldungen", { n: detail.same.length })}</span>}
            </div>
            <b className="rep-dtitle">{detail.title}</b>
            <div className="rep-kv">
              {detail.area && (
                <div>
                  <span>{t("Bereich")}</span>
                  <span>{detail.area}</span>
                </div>
              )}
              <div>
                <span>{t("Version")}</span>
                <span>
                  {detail.version || "–"}
                  {detail.channel ? ` · ${CHANNEL_LABEL()[detail.channel] ?? detail.channel}` : ""}
                </span>
              </div>
              <div>
                <span>{t("Von")}</span>
                <span>{[...new Set([detail.reporter, ...detail.same.map((x) => x.reporter)])].slice(0, 6).join(", ")}</span>
              </div>
              <div>
                <span>{t("Gemeldet")}</span>
                <span>{new Date(detail.createdAt * 1000).toLocaleString()}</span>
              </div>
              {detail.issue > 0 && (
                <div>
                  <span>{t("GitHub")}</span>
                  <span>#{detail.issue}</span>
                </div>
              )}
              {Object.entries(detail.system).map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <span>{v}</span>
                </div>
              ))}
            </div>
            {detail.description && <div className="rep-desc">{detail.description}</div>}
            {detail.body && <pre className="rep-log">{detail.body}</pre>}
            {detail.screenshot && (
              <a className="rep-shot" href="#" onClick={(e) => (e.preventDefault(), setOpenLog(openLog === "__shot" ? null : "__shot"))}>
                <img src={detail.screenshot} alt={t("Screenshot")} className={openLog === "__shot" ? "big" : ""} />
              </a>
            )}
            {detail.logs.map((l) => (
              <div key={l.name} className="rep-logbox">
                <button className="rep-logname" onClick={() => setOpenLog(openLog === l.name ? null : l.name)}>
                  📄 <span className="grow mono">{l.name}</span> {openLog === l.name ? "▴" : "▾"}
                </button>
                {openLog === l.name && <pre className="rep-log">{l.text.slice(-60000)}</pre>}
              </div>
            ))}
            <span className="grow" />
            <div className="row gap-6 rep-actions">
              <button className="btn small" disabled={detail.status === "progress"} onClick={() => setSt(detail.id, "progress")}>
                {t("In Arbeit")}
              </button>
              <button className="btn small primary" disabled={detail.status === "done"} onClick={() => setSt(detail.id, "done")}>
                <CheckIcon size={12} /> {t("Erledigt")}
              </button>
              {detail.status !== "open" && (
                <button className="btn small ghost" onClick={() => setSt(detail.id, "open")}>
                  {t("Wieder öffnen")}
                </button>
              )}
              <button
                className="btn small ghost danger"
                onClick={async () => {
                  const n = detail.same.length;
                  if (!(await confirmDialog(t("Meldung löschen?"), n > 1 && group ? t("Alle {n} gleichen Meldungen werden gelöscht.", { n }) : t("Die Meldung wird endgültig gelöscht."), t("Löschen"), t("Abbrechen"), true))) return;
                  wsApi
                    .adminAppReportDelete(detail.id, group)
                    .then(() => {
                      setSel(null);
                      load();
                    })
                    .catch((e) => toast(String(e), "error"));
                }}
              >
                <TrashIcon size={12} /> {t("Löschen")}
              </button>
              {detail.issueUrl && (
                <button className="btn small ghost" onClick={() => invoke("open_url", { url: detail.issueUrl }).catch((e) => toast(String(e), "error"))}>
                  {t("Issue öffnen")}
                </button>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
