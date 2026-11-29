import { Tooltips } from "./components/Tooltips";
import { installUndoKeys } from "./undo";
import { Tour } from "./components/Tour";
import AuthGate from "./components/AuthGate";
import ErrorBoundary from "./components/ErrorBoundary";
import ReportDialog from "./components/ReportDialog";
import { openReport, reportApi, sendCrashSilently } from "./report";
import PluginManager, { installPluginFile, openPluginManager } from "./components/PluginManager";
import { pluginCommands, refreshPlugins, runPluginCommand, usePlugins } from "./plugins";
import { whenTourIdle } from "./components/Tour";
import { studioAccount, useStudioAccount } from "./studioAccount";
import { t, takeReturnNav } from "./i18n";
import { ContextMenuHost, DialogHost } from "./components/Overlay";
import PatchNotesDialog from "./components/PatchNotes";
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { restoreSession, useAccount } from "./admin";
import { api, importProject, JavaStatus, pickFolder, Project } from "./api";
import { NavKey, Toasts } from "./components/Chrome";
import { HomeNav, ProjectBar, StatusBar, TitleBar } from "./components/Frame";
import { pluginEditors } from "./plugins";
import CommandPalette, { Command } from "./components/CommandPalette";
import { WorkshopIcon, BookIcon, CubeIcon, GearIcon, GridIcon, HammerIcon, PlayIcon, PlusIcon, RefreshIcon, RocketIcon, ShieldIcon, AlertIcon, PuzzleIcon, StopIcon } from "./icons";
import { checkForUpdate, settingsStore, toast, useSettings, useUpdate } from "./state";
import Admin from "./views/Admin";
import NewProject from "./views/NewProject";
import ProjectList from "./views/ProjectList";
import Settings from "./views/Settings";
import { MenuBar, type Menu } from "./components/MenuBar";
import { undo, redo } from "./undo";
import Workspace from "./views/Workspace";
import Docs, { type DocTarget } from "./views/Docs";
import { setDocsImageBase } from "./docs/format";
import { setEditMode, useDocs, loadDocs } from "./docs/store";
import Workshop from "./views/Workshop";
import { refreshWorkshop, useWorkshop } from "./workshop";
import { settingsApi } from "./api";

/** Befehle an den geöffneten Arbeitsbereich (Palette & Tastenkürzel). */
export function workspaceCommand(cmd: "run" | "stop" | "build") {
  window.dispatchEvent(new CustomEvent("anvil:workspace", { detail: cmd }));
}

const EDIT_LABELS = { cut: t("Ausschneiden"), copy: t("Kopieren"), paste: t("Einfügen"), selectAll: t("Alles markieren") };

/** Ohne Anvil-Studio-Konto kein Zugang: erst anmelden/registrieren, dann das Studio */
export default function App() {
  const status = useStudioAccount();
  const [error, setError] = useState("");
  useEffect(() => {
    studioAccount.refresh().catch((e) => setError(String(e)));
  }, []);
  const known = !!status || !!error;
  const gate = known && !status?.account;
  // Start-Bildschirm aus index.html weg, sobald klar ist, ob die Anmeldung kommt
  useEffect(() => {
    if (!gate) return;
    const splash = document.getElementById("splash");
    if (splash) {
      splash.classList.add("hide");
      setTimeout(() => splash.remove(), 500);
    }
  }, [gate]);
  if (!known) return null;
  if (gate) return <AuthGate offlineError={error || undefined} />;
  return (
    <>
      <ErrorBoundary>
        <Studio />
      </ErrorBoundary>
      <ReportDialog />
    </>
  );
}

function Studio() {
  const [returnNav] = useState(() => takeReturnNav());
  const [nav, setNavRaw] = useState<NavKey>(() => (returnNav === "settings" ? "settings" : "projects"));
  const navigated = useRef(false);
  const setNav = useCallback((k: NavKey) => {
    navigated.current = true;
    setNavRaw(k);
  }, []);
  const ws = useWorkshop();
  const studio = useStudioAccount();
  const docs = useDocs();
  const [docTarget, setDocTarget] = useState<DocTarget | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ page?: string; section?: string }>).detail ?? {};
      setDocTarget((p) => ({ page: d.page, section: d.section, n: (p?.n ?? 0) + 1 }));
      setNav("docs");
    };
    window.addEventListener("anvil:docs-open", on);
    return () => window.removeEventListener("anvil:docs-open", on);
  }, [setNav]);
  useEffect(() => {
    if (ws.me?.admin) loadDocs(true);
    else if (docs.editMode) setEditMode(false);
  }, [ws.me?.admin]); // eslint-disable-line react-hooks/exhaustive-deps
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [autoRun, setAutoRun] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [java, setJava] = useState<JavaStatus | null>(null);
  const [javaProgress, setJavaProgress] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const update = useUpdate();
  const account = useAccount();
  const admin = account?.isAdmin ?? false;
  const settings = useSettings();
  useEffect(() => setDocsImageBase(settings?.workshopUrl ?? ""), [settings?.workshopUrl]);
  // Workshop ausgeschaltet: nur Admins sehen ihn noch
  const workshopVisible = settings?.workshopEnabled !== false || admin || !!ws.me?.admin;
  // Die Tour (und andere) können zu einem Bereich wechseln
  useEffect(() => {
    const on = (e: Event) => setNav((e as CustomEvent<NavKey>).detail);
    window.addEventListener("anvil:nav", on);
    return () => window.removeEventListener("anvil:nav", on);
  });
  useEffect(() => installUndoKeys(), []);
  useEffect(() => {
    refreshPlugins();
  }, []);
  const pluginList = usePlugins();
  // Letztes Mal abgestürzt? Nach Tour und Start-Fenstern nachfragen
  useEffect(() => {
    whenTourIdle(() =>
      reportApi
        .pendingCrash()
        .then((c) => {
          if (!c) return;
          const title = c.split("\n").find((l) => l.includes("panicked"))?.slice(0, 100);
          const s = settingsStore.get();
          const mode = s?.crashReports || s?.centralCrash || "ask";
          if (mode === "off") return reportApi.dismissCrash();
          if (mode === "always")
            return sendCrashSilently(title)
              .then(() => toast(t("Anvil Studio war abgestürzt – der Bericht wurde automatisch gesendet. Danke!"), "info"))
              .catch(() => openReport({ kind: "app_crash", ask: "app_crash", title }));
          openReport({ kind: "app_crash", ask: "app_crash", title });
        })
        .catch(() => {}),
    );
  }, []);
  useEffect(() => {
    if (!workshopVisible && nav === "workshop") setNavRaw("projects");
  }, [workshopVisible, nav]);

  const reload = useCallback(async () => {
    try {
      setProjects(await api.listProjects());
      setJava(await api.javaStatus());
    } catch (e) {
      toast(String(e), "error");
    }
  }, []);

  useEffect(() => {
    reload();
    restoreSession();
    refreshWorkshop();
    // Startseite aus den Einstellungen
    if (!returnNav)
      settingsApi
        .get()
        .then((s) => {
          if (!navigated.current && s.startPage === "workshop" && s.workshopEnabled !== false) setNavRaw("workshop");
        })
        .catch(() => {});
    // Startbildschirm ausblenden
    const splash = document.getElementById("splash");
    if (splash) {
      splash.classList.add("hide");
      setTimeout(() => splash.remove(), 500);
    }
    const a = listen("run-exit", () => reload());
    const b = listen<{ phase: string; downloaded: number; total: number | null }>("java-progress", (e) => {
      const { phase, downloaded, total } = e.payload;
      const mb = (n: number) => (n / 1024 / 1024).toFixed(0);
      if (phase === "download") setJavaProgress(total ? t("Java wird geladen … {v0} / {v1} MB", { v0: mb(downloaded), v1: mb(total) }) : t("Java wird geladen …"));
      else if (phase === "extract") setJavaProgress(t("Java wird entpackt …"));
    });
    return () => {
      a.then((f) => f());
      b.then((f) => f());
    };
  }, [reload]);

  // Globale Tastenkürzel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      } else if (mod && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setNav("new");
      } else if (mod && e.key === ",") {
        e.preventDefault();
        setNav("settings");
      } else if (e.key === "F1") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("anvil:docs-open", { detail: {} }));
      } else if (mod && e.key === "1") {
        e.preventDefault();
        setNav("projects");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function installJava() {
    setJavaProgress(t("Starte Download …"));
    try {
      setJava(await api.installJava());
      toast(t("Java 21 ist installiert."), "success");
    } catch (e) {
      toast(t("Java-Installation fehlgeschlagen: {e}", { e: e }), "error");
    } finally {
      setJavaProgress(null);
    }
  }

  async function importExisting() {
    const dir = await pickFolder(t("Ordner eines bestehenden NeoForge-Projekts wählen"));
    if (!dir) return;
    try {
      const p = await importProject(dir, true);
      await reload();
      toast(t("„{name}“ wurde importiert.", { name: p.name }), "success");
      openWorkspace(p.id);
    } catch (e) {
      toast(String(e), "error");
    }
  }

  function openWorkspace(id: string, run = false) {
    try {
      localStorage.setItem(`anvil.opened.${id}`, String(Math.floor(Date.now() / 1000)));
    } catch {
      /* egal */
    }
    setWorkspaceId(id);
    setAutoRun(run);
    setNav("workspace");
  }

  const current = workspaceId ? projects.find((p) => p.id === workspaceId) : undefined;
  const [projectMode, setProjectMode] = useState(false);
  useEffect(() => {
    if (nav === "workspace") setProjectMode(true);
    else if (nav === "projects" || nav === "workshop" || nav === "new" || nav === "admin") setProjectMode(false);
  }, [nav]);
  const inProject = !!current && projectMode && (nav === "workspace" || nav === "docs" || nav === "settings");

  const commands: Command[] = useMemo(() => {
    const inWs = nav === "workspace" && !!current;
    return [
      { id: "nav-workshop", label: t("Workshop öffnen"), group: t("Navigation"), icon: <WorkshopIcon size={15} />, run: () => setNav("workshop") },
      { id: "nav-projects", label: t("Projekte anzeigen"), group: t("Navigation"), icon: <GridIcon size={15} />, shortcut: t("Strg 1"), run: () => setNav("projects") },
      { id: "import", label: t("Bestehendes Projekt importieren"), group: t("Navigation"), icon: <PlusIcon size={15} />, run: () => importExisting() },
      { id: "nav-new", label: t("Neues Projekt erstellen"), group: t("Navigation"), icon: <PlusIcon size={15} />, shortcut: t("Strg N"), run: () => setNav("new") },
      { id: "nav-docs", label: t("Dokumentation öffnen"), group: t("Navigation"), icon: <BookIcon size={15} />, shortcut: "F1", run: () => window.dispatchEvent(new CustomEvent("anvil:docs-open", { detail: {} })) },
      { id: "nav-settings", label: t("Einstellungen öffnen"), group: t("Navigation"), icon: <GearIcon size={15} />, shortcut: t("Strg ,"), run: () => setNav("settings") },
      { id: "nav-admin", label: admin ? t("Entwicklerbereich öffnen") : t("Als Entwickler anmelden"), group: t("Navigation"), icon: <ShieldIcon size={15} />, run: () => setNav("admin") },
      { id: "ws-run", label: t("Starten"), group: t("Arbeitsbereich"), icon: <PlayIcon size={13} />, shortcut: "F5", disabled: !inWs, run: () => workspaceCommand("run") },
      { id: "ws-stop", label: t("Stoppen"), group: t("Arbeitsbereich"), icon: <StopIcon size={13} />, shortcut: t("Umschalt F5"), disabled: !inWs, run: () => workspaceCommand("stop") },
      { id: "ws-build", label: t("Bauen"), group: t("Arbeitsbereich"), icon: <HammerIcon size={15} />, shortcut: t("Strg B"), disabled: !inWs, run: () => workspaceCommand("build") },
      { id: "report", label: t("Problem melden"), group: t("Anvil Studio"), icon: <AlertIcon size={15} />, run: () => openReport({ kind: "manual", projectId: current?.id }) },
      { id: "plugins", label: t("Plugins verwalten"), group: t("Anvil Studio"), icon: <PuzzleIcon size={15} />, run: () => openPluginManager() },
      { id: "plugin-install", label: t("Plugin-Datei installieren …"), group: t("Anvil Studio"), icon: <PuzzleIcon size={15} />, run: () => installPluginFile() },
      ...pluginCommands().map((c) => ({
        id: `plugin-${c.plugin.id}-${c.id}`,
        label: c.label,
        group: t("Plugin: {p}", { p: c.plugin.manifest.name }),
        icon: <PuzzleIcon size={15} />,
        run: () => runPluginCommand(c.plugin, c.script, current ?? null),
      })),
      { id: "tour", label: t("Einführung starten"), group: t("Anvil Studio"), icon: <RocketIcon size={15} />, run: () => window.dispatchEvent(new Event("anvil:tour-start")) },
      { id: "upd", label: t("Nach Updates suchen"), group: t("Anvil Studio"), icon: <RefreshIcon size={15} />, run: () => checkForUpdate(true) },
      ...(admin
        ? [{ id: "publish", label: t("Neue Version veröffentlichen"), group: t("Entwickler"), icon: <RocketIcon size={15} />, run: () => setNav("admin") }]
        : []),
      ...projects.map((p) => ({
        id: `p-${p.id}`,
        label: p.name,
        group: t("Projekt öffnen"),
        icon: <CubeIcon size={15} />,
        run: () => openWorkspace(p.id),
      })),
      ...projects.map((p) => ({
        id: `t-${p.id}`,
        label: `${p.name} testen`,
        group: t("Projekt testen"),
        icon: <PlayIcon size={13} />,
        run: () => openWorkspace(p.id, true),
      })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav, current, projects, admin, pluginList]);

  const [density, setDensityState] = useState<string>(() => {
    try {
      return localStorage.getItem("anvil.density") || "compact";
    } catch {
      return "compact";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.density = density;
    try {
      localStorage.setItem("anvil.density", density);
    } catch {
      /* egal */
    }
  }, [density]);
  const inWs = nav === "workspace" && !!current;
  const wsEvent = (name: string, detail?: string) => window.dispatchEvent(new CustomEvent(name, { detail }));
  const recent = [...projects].sort((a, b) => Number(localStorage.getItem(`anvil.opened.${b.id}`) || 0) - Number(localStorage.getItem(`anvil.opened.${a.id}`) || 0)).slice(0, 5);
  const menus: Menu[] = [
    {
      label: t("Datei"),
      items: [
        { label: t("Neues Projekt …"), shortcut: t("Strg N"), run: () => setNav("new") },
        { label: t("Bestehendes Projekt importieren …"), run: () => importExisting() },
        "separator",
        { label: t("Zuletzt geöffnet"), heading: true },
        ...recent.map((p) => ({ label: p.name, run: () => openWorkspace(p.id) })),
        "separator",
        { label: t("Speichern"), shortcut: t("Strg S"), disabled: !inWs, run: () => wsEvent("anvil:save") },
        { label: t("Projektordner öffnen"), disabled: !current, run: () => current && api.openIn(current.id, "folder").catch((e) => toast(String(e), "error")) },
        { label: t("In VS Code öffnen"), disabled: !current, run: () => current && api.openIn(current.id, "code").catch((e) => toast(String(e), "error")) },
        { label: t("In IntelliJ öffnen"), disabled: !current, run: () => current && api.openIn(current.id, "idea").catch((e) => toast(String(e), "error")) },
        "separator",
        { label: t("Projekt schließen"), disabled: !inWs, run: () => setNav("projects") },
        { label: t("Einstellungen"), shortcut: t("Strg ,"), run: () => setNav("settings") },
      ],
    },
    {
      label: t("Bearbeiten"),
      items: [
        { label: t("Rückgängig"), shortcut: t("Strg Z"), run: () => undo() },
        { label: t("Wiederholen"), shortcut: t("Strg Y"), run: () => redo() },
        "separator",
        { label: t("Befehl oder Projekt suchen …"), shortcut: t("Strg K"), run: () => setPalette(true) },
        { label: t("Zu Inhalt springen …"), shortcut: t("Strg P"), disabled: !inWs, run: () => wsEvent("anvil:quick-open") },
        { label: t("Suchen & Ersetzen …"), shortcut: t("Strg Umschalt F"), disabled: !inWs, run: () => wsEvent("anvil:search") },
        { label: t("Neuer Inhalt …"), shortcut: t("Strg N"), disabled: !inWs, run: () => wsEvent("anvil:create") },
      ],
    },
    {
      label: t("Ansicht"),
      items: [
        { label: t("Konsole"), shortcut: t("Strg J"), disabled: !inWs, run: () => wsEvent("anvil:toggle-console") },
        { label: t("Projekt-Baum"), shortcut: t("Strg Umschalt E"), disabled: !inWs, run: () => wsEvent("anvil:toggle-tree") },
        "separator",
        { label: t("Kompakt"), checked: density === "compact", run: () => setDensityState("compact") },
        { label: t("Bequem"), checked: density === "comfortable", run: () => setDensityState("comfortable") },
        "separator",
        { label: t("Projekte"), shortcut: t("Strg 1"), run: () => setNav("projects") },
        ...(workshopVisible ? [{ label: t("Workshop"), run: () => setNav("workshop") }] : []),
        ...(admin || ws.me?.admin ? [{ label: t("Entwicklerbereich"), run: () => setNav("admin") }] : []),
      ],
    },
    {
      label: t("Bauen"),
      items: [
        { label: t("Bauen"), shortcut: t("Strg B"), disabled: !inWs, run: () => workspaceCommand("build") },
        { label: t("Export öffnen"), disabled: !inWs, run: () => wsEvent("anvil:open-tab", "export") },
        { label: t("Mod-Einstellungen"), disabled: !inWs, run: () => wsEvent("anvil:open-tab", "settings") },
        "separator",
        { label: t("Plugins verwalten"), run: () => openPluginManager() },
      ],
    },
    {
      label: t("Testen"),
      items: [
        { label: t("Starten"), shortcut: "F5", disabled: !inWs, run: () => workspaceCommand("run") },
        { label: t("Client · Hauptmenü"), disabled: !inWs, run: () => wsEvent("anvil:workspace", "task:runClient") },
        { label: t("Dedizierter Server"), disabled: !inWs, run: () => wsEvent("anvil:workspace", "task:runServer") },
        { label: t("Datagen"), disabled: !inWs, run: () => wsEvent("anvil:workspace", "task:runData") },
        "separator",
        { label: t("Neu starten"), shortcut: t("Strg R"), disabled: !inWs, run: () => wsEvent("anvil:workspace", "restart") },
        { label: t("Stoppen"), shortcut: t("Umschalt F5"), disabled: !inWs, run: () => workspaceCommand("stop") },
      ],
    },
    {
      label: t("Hilfe"),
      items: [
        { label: t("Dokumentation"), shortcut: "F1", run: () => window.dispatchEvent(new CustomEvent("anvil:docs-open", { detail: {} })) },
        ...(ws.me?.admin ? [{ label: t("Tipps bearbeiten"), checked: docs.editMode, run: () => setEditMode(!docs.editMode) }] : []),
        "separator" as const,
        { label: t("Einführung starten"), run: () => window.dispatchEvent(new Event("anvil:tour-start")) },
        { label: t("Problem melden"), run: () => openReport({ kind: "manual", projectId: current?.id }) },
        { label: t("Nach Updates suchen"), run: () => checkForUpdate(true) },
      ],
    },
  ];

  return (
    <div className="shell">
      <Tooltips />
      <TitleBar
        onSearch={() => setPalette(true)}
        menu={<MenuBar menus={menus} />}
        inProject={inProject}
        accountName={studio?.account?.name ?? ws.me?.name}
        onAccount={() => setNav("settings")}
        switcher={{ project: inProject ? current ?? null : null, projects, showAdmin: admin || !!ws.me?.admin, onOpen: (p) => openWorkspace(p.id), onNav: setNav }}
      />
      <div className={inProject ? "shell-body" : "shell-body home"}>
        {inProject ? (
          <ProjectBar nav={nav} onNav={setNav} onPlugins={() => openPluginManager()} hasPluginView={pluginEditors.length > 0} settingsBadge={update.phase === "available"} />
        ) : (
          <HomeNav nav={nav} onNav={setNav} showAdmin={admin || !!ws.me?.admin} onPlugins={() => openPluginManager()} accountName={studio?.account?.name ?? ws.me?.name} isAdmin={admin || !!ws.me?.admin} settingsBadge={update.phase === "available"} />
        )}
        <main className="main">
          <div className="view" key={inProject ? `ws-${current?.id}` : nav}>
            {nav === "docs" && <Docs target={docTarget} />}
            {nav === "workshop" && (
              <Workshop
                projects={projects}
                onOpenProject={async (p) => {
                  await reload();
                  openWorkspace(p.id);
                }}
              />
            )}
            {nav === "projects" && (
              <ProjectList
                projects={projects}
                java={java}
                javaProgress={javaProgress}
                onInstallJava={installJava}
                onOpen={(id) => openWorkspace(id)}
                onTest={(id) => openWorkspace(id, true)}
                onNew={() => setNav("new")}
                onRemove={async (id, mode) => {
                  try {
                    await api.removeProject(id, mode);
                    toast(mode === "list" ? t("Projekt aus der Liste entfernt.") : mode === "trash" ? t("Projekt in den Papierkorb verschoben.") : t("Projekt endgültig gelöscht."), "success");
                  } catch (e) {
                    toast(String(e), "error");
                  }
                  if (id === workspaceId) setWorkspaceId(null);
                  reload();
                }}
                onImport={importExisting}
              />
            )}
            {nav === "new" && (
              <NewProject
                onCancel={() => setNav("projects")}
                onCreated={async (p) => {
                  await reload();
                  toast(t("„{name}“ wurde erstellt.", { name: p.name }), "success");
                  openWorkspace(p.id);
                }}
              />
            )}
            {inProject && current && (
              <div className="ws-keep" style={nav !== "workspace" ? { display: "none" } : undefined}>
                <Workspace project={current} javaReady={!!java?.installed} autoRun={autoRun} onBack={() => setNav("projects")} onChanged={reload} />
              </div>
            )}
            {nav === "workspace" && !current && (
              <div className="page">
                <p className="muted">{t("Kein Projekt geöffnet.")}</p>
              </div>
            )}
            {nav === "settings" && <Settings onOpenAdmin={() => setNav("admin")} />}
            {nav === "admin" && <Admin />}
          </div>
        </main>
      </div>
      <StatusBar project={inProject ? current ?? null : null} java={java} javaProgress={javaProgress} onInstallJava={installJava} onOpenSettings={() => setNav("settings")} />
      <CommandPalette open={palette} onClose={() => setPalette(false)} commands={commands} />
      <Toasts />
      <DialogHost />
      <PluginManager />
      <PatchNotesDialog />
      <ContextMenuHost editLabels={EDIT_LABELS} />
      <Tour />
    </div>
  );
}
