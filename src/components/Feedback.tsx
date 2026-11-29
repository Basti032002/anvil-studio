// Feedback-Knopf je Bereich – nur sichtbar, wenn der eigene Update-Kanal in der zentralen
// Liste steht (Standard: Beta und Dev). Schickt Bereich, Version und Kanal automatisch mit.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "../i18n";
import { CheckIcon, CloseIcon } from "../icons";
import { type ReportExtra, reportApi } from "../report";
import { toast, useAppVersion, useSettings } from "../state";
import { logText } from "../store";

export function useFeedbackVisible() {
  const s = useSettings();
  if (!s) return false;
  return (s.feedbackChannels ?? ["beta", "dev"]).includes(s.updateChannel);
}

type FbType = NonNullable<ReportExtra["feedbackType"]>;

/** Kleiner Knopf „Feedback BETA“, z. B. rechts in der Brotkrumen-Leiste */
export function FeedbackButton({ area, projectId, compact }: { area: string; projectId?: string; compact?: boolean }) {
  const visible = useFeedbackVisible();
  const [shot, setShot] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!visible) return null;
  const start = async () => {
    if (busy) return;
    setBusy(true);
    // Screenshot vor dem Öffnen des Fensters aufnehmen
    let img: string | null = null;
    try {
      const { toJpeg } = await import("html-to-image");
      const root = document.querySelector(".shell") as HTMLElement | null;
      if (root)
        img = await Promise.race([
          toJpeg(root, {
          quality: 0.82,
          pixelRatio: 1,
          cacheBust: false,
          skipFonts: true,
          filter: (n) => !(n instanceof HTMLElement && n.classList.contains("app-tip")),
          }),
          new Promise<null>((r) => window.setTimeout(() => r(null), 5000)),
        ]);
    } catch {
      img = null;
    }
    setShot(img && img.length < 2_800_000 ? img : null);
    setBusy(false);
    setOpen(true);
  };
  return (
    <>
      <button className={compact ? "fb-btn compact" : "fb-btn"} onClick={start} disabled={busy} aria-busy={busy} data-tip={t("Fehler, Wunsch oder Lob zu diesem Bereich schicken")}>
        <span className="fb-ic">💬</span>
        {!compact && (busy ? t("Moment …") : t("Feedback"))}
        <span className="fb-beta">{t("BETA")}</span>
      </button>
      {open && createPortal(<FeedbackDialog area={area} projectId={projectId} screenshot={shot} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function FeedbackDialog({ area, projectId, screenshot, onClose }: { area: string; projectId?: string; screenshot: string | null; onClose: () => void }) {
  const version = useAppVersion();
  const s = useSettings();
  const [type, setType] = useState<FbType>("bug");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [withShot, setWithShot] = useState(!!screenshot);
  const [withLog, setWithLog] = useState(true);
  const [withProject, setWithProject] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const TYPES: { k: FbType; label: string }[] = [
    { k: "bug", label: t("🐞 Fehler") },
    { k: "wish", label: t("💡 Wunsch") },
    { k: "praise", label: t("👍 Lob") },
    { k: "question", label: t("❓ Frage") },
  ];
  const send = async () => {
    setBusy(true);
    try {
      const c = await reportApi.collect(withProject ? projectId ?? null : null, false, null).catch(() => ({ system: [] as [string, string][], logs: [] as { name: string; text: string }[] }));
      const logs = withLog ? [...c.logs] : [];
      if (withLog && projectId) {
        const con = logText(projectId);
        if (con.trim()) logs.push({ name: t("Konsole"), text: con });
      }
      const system: [string, string][] = [...c.system, [t("Bereich"), area]];
      await reportApi.send("feedback", title.trim() || TYPES.find((x) => x.k === type)!.label, desc, system, logs, { area, feedbackType: type, screenshot: withShot && screenshot ? screenshot : undefined });
      toast(t("Danke für dein Feedback!"), "success");
      onClose();
    } catch (e) {
      toast(String(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog fb-dialog" role="dialog" aria-label={t("Feedback")}>
        <div className="row">
          <span className="fb-ic big">💬</span>
          <b className="grow fb-title">{t("Feedback zu: {a}", { a: area.split(" › ")[0] })}</b>
          <button className="icon-btn" onClick={onClose} aria-label={t("Schließen")}>
            <CloseIcon size={14} />
          </button>
        </div>
        <div className="muted small">{t("Danke fürs Testen! Was ist dir aufgefallen? Wo du gerade bist, wird automatisch mitgeschickt.")}</div>
        <div className="fb-types" role="radiogroup">
          {TYPES.map((x) => (
            <button key={x.k} role="radio" aria-checked={type === x.k} className={type === x.k ? `fb-type ${x.k} active` : `fb-type ${x.k}`} onClick={() => setType(x.k)}>
              {x.label}
            </button>
          ))}
        </div>
        <label className="field">
          <span className="field-label">{t("Bereich")}</span>
          <input className="input" value={area} readOnly />
        </label>
        <label className="field">
          <span className="field-label">{t("Kurz in einem Satz")}</span>
          <input className="input" value={title} maxLength={120} autoFocus onChange={(e) => setTitle(e.target.value)} placeholder={type === "bug" ? t("z. B. Knoten lassen sich nach dem Zoomen nicht verbinden") : type === "wish" ? t("z. B. Ein Knoten „Spieler sitzt?“") : ""} />
        </label>
        <label className="field">
          <span className="field-label">{t("Beschreibung (freiwillig)")}</span>
          <textarea className="input fb-desc" value={desc} maxLength={8000} onChange={(e) => setDesc(e.target.value)} placeholder={type === "bug" ? t("Was hast du gemacht, was ist passiert, was hättest du erwartet?") : ""} />
        </label>
        <div className="fb-attach">
          <button className={withShot ? "fb-chip on" : "fb-chip"} disabled={!screenshot} onClick={() => setWithShot((v) => !v)}>
            {withShot && <CheckIcon size={11} />} {t("Screenshot anhängen")}
          </button>
          <button className={withLog ? "fb-chip on" : "fb-chip"} onClick={() => setWithLog((v) => !v)}>
            {withLog && <CheckIcon size={11} />} {t("Protokoll anhängen")}
          </button>
          {projectId && (
            <button className={withProject ? "fb-chip on" : "fb-chip"} onClick={() => setWithProject((v) => !v)}>
              {withProject && <CheckIcon size={11} />} {t("Projekt-Infos")}
            </button>
          )}
        </div>
        {withShot && screenshot && <img className="fb-shot" src={screenshot} alt={t("Screenshot")} />}
        <div className="row fb-foot">
          <span className="muted small grow">
            {t("Nur in Beta und Dev sichtbar")} · {t("Version")} {version} · {s?.updateChannel}
          </span>
          <button className="btn ghost" onClick={onClose}>
            {t("Abbrechen")}
          </button>
          <button className="btn primary" disabled={busy || (!title.trim() && !desc.trim())} onClick={send}>
            <CheckIcon size={13} /> {busy ? t("Wird gesendet …") : t("Senden")}
          </button>
        </div>
      </div>
    </div>
  );
}
