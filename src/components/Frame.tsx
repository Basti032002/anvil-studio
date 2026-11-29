// Fensterrahmen im Profi-Design: Titelleiste mit Projekt-Auswahl und Start-Knöpfen,
// Werkzeugleiste links (im Projekt) bzw. Startseiten-Navigation, Statusleiste unten.
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ReactNode, useEffect, useRef, useState } from "react";
import { JavaStatus, Project } from "../api";
import { t } from "../i18n";
import {
  AlertIcon,
  AnvilLogo,
  BookIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CoffeeIcon,
  DownloadIcon,
  GearIcon,
  GridIcon,
  HammerIcon,
  ImageIcon,
  LayersIcon,
  MaximizeIcon,
  MinimizeIcon,
  PackageIcon,
  PlusIcon,
  PuzzleIcon,
  SearchIcon,
  ShieldIcon,
  TerminalIcon,
  UserIcon,
  WorkshopIcon,
} from "../icons";
import { openReport } from "../report";
import { FeedbackButton } from "./Feedback";
import { openArea, setShell, useShell } from "../shell";
import { useAppVersion, useUpdate } from "../state";
import { useAllRunning, useLastBuild, useRunning } from "../store";
import type { NavKey } from "./Chrome";

function useMaximized() {
  const win = getCurrentWindow();
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    win.isMaximized().then(setMaximized).catch(() => {});
    const un = win.onResized(() => win.isMaximized().then(setMaximized).catch(() => {}));
    return () => {
      un.then((f) => f()).catch(() => {});
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return maximized;
}

function ChannelBadge() {
  const v = useAppVersion();
  if (v.includes("-dev")) return <span className="build-badge dev">DEV</span>;
  if (v.includes("-")) return <span className="build-badge beta">BETA</span>;
  return null;
}

type SwitcherProps = {
  project: Project | null;
  projects: Project[];
  showAdmin: boolean;
  onOpen: (p: Project) => void;
  onNav: (k: NavKey) => void;
};

function ProjectSwitcher({ project, projects, showAdmin, onOpen, onNav }: SwitcherProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  const recent = [...projects]
    .sort((a, b) => Number(localStorage.getItem(`anvil.opened.${b.id}`) ?? 0) - Number(localStorage.getItem(`anvil.opened.${a.id}`) ?? 0))
    .slice(0, 6);
  const go = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <div className="tb-switch" ref={ref}>
      <button className={open ? "tb-switch-btn open" : "tb-switch-btn"} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} data-tour="project-switch">
        <span className="tb-switch-name">{project ? project.name : t("Anvil Studio")}</span>
        <ChevronIcon size={11} />
      </button>
      {open && (
        <div className="tb-switch-menu" role="menu">
          {recent.length > 0 && <div className="tb-switch-head">{t("Zuletzt geöffnet")}</div>}
          {recent.map((p) => (
            <button key={p.id} role="menuitem" className={project?.id === p.id ? "tb-switch-item active" : "tb-switch-item"} onClick={go(() => onOpen(p))}>
              <span className="tb-switch-av" style={{ background: avColor(p.name) }}>
                {p.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="grow">
                <span className="tb-switch-title">{p.name}</span>
                <span className="tb-switch-sub">{p.mcVersion}</span>
              </span>
              {project?.id === p.id && <CheckIcon size={13} />}
            </button>
          ))}
          <div className="tb-switch-sep" />
          <button role="menuitem" className="tb-switch-item" onClick={go(() => onNav("projects"))}>
            <GridIcon size={14} /> <span className="grow">{t("Alle Projekte")}</span>
            <kbd>{t("Strg 1")}</kbd>
          </button>
          <button role="menuitem" className="tb-switch-item" onClick={go(() => onNav("new"))}>
            <PlusIcon size={14} /> <span className="grow">{t("Neues Projekt")}</span>
          </button>
          <button role="menuitem" className="tb-switch-item" onClick={go(() => onNav("workshop"))}>
            <WorkshopIcon size={14} /> <span className="grow">{t("Workshop")}</span>
          </button>
          {showAdmin && (
            <button role="menuitem" className="tb-switch-item" onClick={go(() => onNav("admin"))}>
              <ShieldIcon size={14} /> <span className="grow">{t("Entwicklerbereich")}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const AV = ["#c0507a", "#7a62c9", "#c98a3c", "#2f9e8f", "#4a7fd0", "#6aa84f"];
const avColor = (s: string) => AV[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length] + "40";

export function TitleBar({
  menu,
  onSearch,
  switcher,
  inProject,
  onAccount,
  accountName,
}: {
  menu?: ReactNode;
  onSearch: () => void;
  switcher: SwitcherProps;
  inProject: boolean;
  onAccount: () => void;
  accountName?: string;
}) {
  const win = getCurrentWindow();
  const maximized = useMaximized();
  const shell = useShell();
  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="titlebar-brand" data-tauri-drag-region>
        <span className="titlebar-logo">
          <AnvilLogo size={13} />
        </span>
        <ProjectSwitcher {...switcher} />
        <ChannelBadge />
      </div>
      {menu}
      <span className="grow" data-tauri-drag-region />
      <button className="command-center" data-tour="search" onClick={onSearch} aria-label={t("Befehlspalette öffnen")}>
        <SearchIcon size={13} />
        <span>{t("Alles durchsuchen")}</span>
        <kbd>{t("Strg K")}</kbd>
      </button>
      <span className="grow" data-tauri-drag-region />
      {/* Hier hängt der Arbeitsbereich seine Start-Knöpfe ein */}
      <div id="titlebar-run" className="titlebar-run" style={inProject ? undefined : { display: "none" }} />
      <div className="titlebar-tools">
        {inProject && (
          <button
            className={shell.problems > 0 ? "tb-icon warn" : "tb-icon"}
            aria-label={t("Probleme")}
            data-tip={shell.problems > 0 ? t("{n} Hinweise", { n: shell.problems }) : t("Keine Probleme")}
            onClick={() => {
              window.dispatchEvent(new CustomEvent("anvil:open-tab", { detail: "console" }));
              window.dispatchEvent(new CustomEvent("anvil:console-tab", { detail: "problems" }));
            }}
          >
            <AlertIcon size={15} />
            {shell.problems > 0 && <span className="tb-dot" />}
          </button>
        )}
        <button className="tb-icon" aria-label={t("Konto")} data-tip={accountName ? t("Angemeldet als {n}", { n: accountName }) : t("Konto")} onClick={onAccount}>
          <UserIcon size={15} />
        </button>
      </div>
      <div className="window-controls">
        <button aria-label={t("Minimieren")} onClick={() => win.minimize()}>
          <MinimizeIcon />
        </button>
        <button aria-label={maximized ? t("Wiederherstellen") : t("Maximieren")} onClick={() => win.toggleMaximize()}>
          <MaximizeIcon />
        </button>
        <button aria-label={t("Schließen")} className="close" onClick={() => win.close()}>
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}

/** Werkzeugleiste links, solange ein Projekt offen ist */
export function ProjectBar({ nav, onNav, onPlugins, hasPluginView, settingsBadge }: { nav: NavKey; onNav: (k: NavKey) => void; onPlugins: () => void; hasPluginView: boolean; settingsBadge: boolean }) {
  const shell = useShell();
  const inWs = nav === "workspace";
  const area = (id: string) => () => {
    if (!inWs) onNav("workspace");
    window.setTimeout(() => openArea(shell.view === id && inWs ? "content" : id), inWs ? 0 : 30);
  };
  type Item = { key: string; label: string; icon: ReactNode; active: boolean; run: () => void; badge?: ReactNode };
  const top: Item[] = [
    {
      key: "project",
      label: t("Projekt  ·  Strg Umschalt E"),
      icon: <LayersIcon size={18} />,
      active: inWs && (shell.view === "" || shell.view === "content"),
      run: () => {
        if (!inWs) onNav("workspace");
        else if (shell.view === "" || shell.view === "content") window.dispatchEvent(new CustomEvent("anvil:toggle-tree"));
        else openArea("content");
      },
    },
    { key: "docs", label: t("Dokumentation  ·  F1"), icon: <BookIcon size={18} />, active: nav === "docs", run: () => onNav("docs") },
    { key: "search", label: t("Suchen & Ersetzen  ·  Strg Umschalt F"), icon: <SearchIcon size={18} />, active: inWs && shell.view === "search", run: area("search") },
    { key: "textures", label: t("Texturen"), icon: <ImageIcon size={18} />, active: inWs && shell.view === "textures", run: area("textures") },
    { key: "mods", label: t("Mods & Bibliotheken"), icon: <PackageIcon size={18} />, active: inWs && shell.view === "mods", run: area("mods") },
    { key: "plugins", label: t("Plugins"), icon: <PuzzleIcon size={18} />, active: inWs && shell.view === "plugins", run: hasPluginView ? area("plugins") : onPlugins },
    { key: "export", label: t("Export & Veröffentlichen"), icon: <DownloadIcon size={18} />, active: inWs && shell.view === "export", run: area("export") },
  ];
  const bottom: Item[] = [
    {
      key: "console",
      label: t("Konsole  ·  Strg J"),
      icon: <TerminalIcon size={18} />,
      active: inWs && shell.consoleOpen,
      run: () => {
        if (!inWs) {
          onNav("workspace");
          window.setTimeout(() => window.dispatchEvent(new CustomEvent("anvil:open-tab", { detail: "console" })), 30);
        } else window.dispatchEvent(new CustomEvent("anvil:toggle-console"));
      },
    },
    {
      key: "problems",
      label: t("Probleme"),
      icon: <AlertIcon size={18} />,
      active: false,
      badge: shell.problems > 0 ? <span className="activity-count">{shell.problems > 99 ? "99+" : shell.problems}</span> : null,
      run: () => {
        if (!inWs) onNav("workspace");
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent("anvil:open-tab", { detail: "console" }));
          window.dispatchEvent(new CustomEvent("anvil:console-tab", { detail: "problems" }));
        }, inWs ? 0 : 30);
      },
    },
    { key: "settings", label: t("Einstellungen  ·  Strg ,"), icon: <GearIcon size={18} />, active: nav === "settings", run: () => onNav("settings"), badge: settingsBadge ? <span className="activity-badge" /> : null },
  ];
  const btn = (i: Item) => (
    <button key={i.key} className={i.active ? "activity-item active" : "activity-item"} data-tour={`nav-${i.key}`} aria-label={i.label} data-tip={i.label} onClick={i.run}>
      {i.icon}
      {i.badge}
    </button>
  );
  return (
    <nav className="activitybar pbar" aria-label={t("Werkzeugfenster")} data-tour="activitybar">
      <div className="activity-group">{top.map(btn)}</div>
      <div className="activity-group bottom">{bottom.map(btn)}</div>
    </nav>
  );
}

/** Navigation der Startseite (kein Projekt offen) */
export function HomeNav({ nav, onNav, showAdmin, onPlugins, accountName, isAdmin, settingsBadge }: { nav: NavKey; onNav: (k: NavKey) => void; showAdmin: boolean; onPlugins: () => void; accountName?: string; isAdmin: boolean; settingsBadge: boolean }) {
  const version = useAppVersion();
  const items: { key: NavKey | "plugins"; label: string; icon: ReactNode }[] = [
    { key: "projects", label: t("Projekte"), icon: <GridIcon size={16} /> },
    { key: "workshop", label: t("Workshop"), icon: <WorkshopIcon size={16} /> },
    { key: "plugins", label: t("Plugins"), icon: <PuzzleIcon size={16} /> },
    { key: "docs", label: t("Lernen & Doku"), icon: <BookIcon size={16} /> },
    ...(showAdmin ? [{ key: "admin" as NavKey, label: t("Entwicklerbereich"), icon: <ShieldIcon size={16} /> }] : []),
    { key: "settings", label: t("Einstellungen"), icon: <GearIcon size={16} /> },
  ];
  return (
    <nav className="homenav" aria-label={t("Hauptnavigation")} data-tour="activitybar">
      <div className="homenav-brand">
        <span className="homenav-logo">
          <AnvilLogo size={18} />
        </span>
        <span>
          <b>{t("Anvil Studio")}</b>
          <span className="homenav-ver">{version}</span>
        </span>
      </div>
      <div className="homenav-list">
        {items.map((i) => (
          <button
            key={i.key}
            data-tour={`nav-${i.key}`}
            className={nav === i.key || (i.key === "projects" && nav === "new") ? "homenav-item active" : "homenav-item"}
            onClick={() => (i.key === "plugins" ? onPlugins() : onNav(i.key as NavKey))}
          >
            {i.icon}
            <span className="grow">{i.label}</span>
            {i.key === "settings" && settingsBadge && <span className="homenav-badge" />}
          </button>
        ))}
      </div>
      <div className="homenav-fb">
        <FeedbackButton area={items.find((i) => i.key === nav)?.label ?? (nav === "new" ? t("Neues Projekt") : t("Startseite"))} />
      </div>
      <button className="homenav-account" onClick={() => onNav("settings")}>
        <UserIcon size={14} />
        <span className="grow">{accountName ?? t("Nicht angemeldet")}</span>
        {isAdmin && <span className="homenav-admin">{t("Admin")}</span>}
      </button>
    </nav>
  );
}

function ago(at: number) {
  const d = new Date(at * 1000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function StatusBar({
  project,
  java,
  javaProgress,
  onInstallJava,
  onOpenSettings,
}: {
  project: Project | null;
  java: JavaStatus | null;
  javaProgress: string | null;
  onInstallJava: () => void;
  onOpenSettings: () => void;
}) {
  const running = Object.values(useAllRunning());
  const update = useUpdate();
  const version = useAppVersion();
  const shell = useShell();
  const build = useLastBuild(project?.id);
  const run = useRunning(project?.id ?? "");
  const [vers, setVers] = useState<{ mc: string; neoforge: string } | null>(null);
  useEffect(() => {
    setVers(null);
    if (!project) return;
    invoke<{ mc: string; neoforge: string }>("project_versions", { projectId: project.id })
      .then(setVers)
      .catch(() => setVers({ mc: project.mcVersion, neoforge: "" }));
  }, [project?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <footer className="statusbar">
      <div className="status-left">
        {project && (
          <span className={shell.dirty ? "status-item warn" : "status-item ok"}>
            {shell.dirty ? <span className="status-dot" /> : <CheckIcon size={12} />}
            {shell.dirty ? t("Nicht gespeichert") : t("Alles gespeichert")}
          </span>
        )}
        {project && build && (
          <span className={build.success ? "status-item" : "status-item err"} data-tip={build.success ? t("Letzter Build erfolgreich") : t("Letzter Build fehlgeschlagen")}>
            <HammerIcon size={12} /> {t("Build")} {ago(build.at)}
            {build.secs !== undefined ? ` · ${build.secs} s` : ""}
          </span>
        )}
        {project && shell.problems > 0 && (
          <button
            className="status-item warn"
            onClick={() => {
              window.dispatchEvent(new CustomEvent("anvil:open-tab", { detail: "console" }));
              window.dispatchEvent(new CustomEvent("anvil:console-tab", { detail: "problems" }));
            }}
          >
            <AlertIcon size={12} /> {shell.problems === 1 ? t("1 Hinweis") : t("{n} Hinweise", { n: shell.problems })}
          </button>
        )}
        {(run || running.length > 0) && (
          <span className="status-item live">
            <span className="pulse-dot" /> {running.length === 1 ? t("{task} läuft", { task: running[0].task }) : t("{length} Prozesse laufen", { length: running.length })}
          </span>
        )}
      </div>
      <div className="status-right">
        {update.phase === "available" && (
          <button className="status-item accent" onClick={onOpenSettings}>
            <DownloadIcon size={12} /> {t("Update")} {update.info?.version}
            {update.waitingForIdle ? t(" · wartet bis nichts mehr läuft") : ""}
          </button>
        )}
        {update.phase === "downloading" && (
          <span className="status-item accent">
            <DownloadIcon size={12} /> {t("Update wird geladen")} {update.progress !== undefined ? `${Math.round(update.progress * 100)} %` : "…"}
          </span>
        )}
        {update.phase === "installing" && <span className="status-item accent">{t("Wird installiert – Neustart …")}</span>}
        {project && vers?.mc && <span className="status-item">MC {vers.mc}</span>}
        {project && <span className="status-item">{vers?.neoforge ? `NeoForge ${vers.neoforge}` : t("NeoForge")}</span>}
        {java?.installed ? (
          <span className="status-item">
            <CoffeeIcon size={12} /> {t("Java")} {java.version}
          </span>
        ) : (
          <button className="status-item warn" onClick={onInstallJava} disabled={!!javaProgress}>
            <AlertIcon size={12} /> {javaProgress ?? (java?.broken ? t("Java beschädigt – reparieren") : t("Java fehlt – jetzt installieren"))}
          </button>
        )}
        <button className="status-item" onClick={() => openReport({ kind: "manual" })} data-tip={t("Fehler oder Wunsch an das Anvil-Studio-Team schicken")}>
          <AlertIcon size={12} /> {t("Problem melden")}
        </button>
        <span className="status-item">v{version}</span>
      </div>
    </footer>
  );
}

export { setShell };

/** Schlichte Titelleiste (Anmeldung): nur Logo und Fenster-Knöpfe */
export function PlainTitleBar() {
  const win = getCurrentWindow();
  const maximized = useMaximized();
  return (
    <header className="titlebar" data-tauri-drag-region>
      <div className="titlebar-brand" data-tauri-drag-region>
        <span className="titlebar-logo">
          <AnvilLogo size={13} />
        </span>
        <span data-tauri-drag-region>{t("Anvil Studio")}</span>
        <ChannelBadge />
      </div>
      <span className="grow" data-tauri-drag-region />
      <div className="window-controls">
        <button aria-label={t("Minimieren")} onClick={() => win.minimize()}>
          <MinimizeIcon />
        </button>
        <button aria-label={maximized ? t("Wiederherstellen") : t("Maximieren")} onClick={() => win.toggleMaximize()}>
          <MaximizeIcon />
        </button>
        <button aria-label={t("Schließen")} className="close" onClick={() => win.close()}>
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}
