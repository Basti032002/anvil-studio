import type { DocPageDef } from "../pages";

export const WERKZEUGE: DocPageDef[] = [
  {
    id: "testen",
    title: "Testen & Neu laden",
    category: "Werkzeuge",
    order: 90,
    links: [],
    body: `# Testen & Neu laden

Oben in der Titelleiste wählst du, **wie** gestartet wird, und startest mit ▶ oder {{F5}}.

## Start-Arten

| Start | Wofür |
|---|---|
| Client · Hauptmenü | Normales Minecraft mit deiner Mod |
| Client · Direkt in Welt | Lädt sofort die Testwelt – spart Klicks |
| Dedizierter Server | Prüft, ob die Mod auf Servern läuft |
| Datagen | Erzeugt Daten-Dateien neu (nur selten nötig) |

## Die Knöpfe

| Knopf | Kürzel | Wirkung |
|---|---|---|
| ▶ Starten | {{F5}} | Baut und startet |
| ⟳ Neu laden | – | Texturen, Namen und Rezepte im laufenden Spiel übernehmen – ohne Neustart |
| ■ Stoppen | {{Umschalt F5}} | Beendet das Spiel |
| 🔨 Bauen | {{Strg B}} | Nur bauen, nicht starten |
| Neu starten | {{Strg R}} | Stoppen und gleich wieder starten |

## Was braucht einen Neustart?

| Änderung | Neu laden reicht | Neustart nötig |
|---|---|---|
| Texturen, Namen, Rezepte | ✓ | |
| Neue Blöcke, Items, Kreaturen | | ✓ |
| Fähigkeiten, Blueprints | | ✓ |
| Dimensionen, Strukturen, Erze | | ✓ (plus neue Chunks) |

> [!tip] Die Laufzeit steht oben neben den Knöpfen. In der Statusleiste siehst du, wann zuletzt gebaut wurde und wie lange es gedauert hat.

> [!info] Über **Mods & Bibliotheken** lädst du Helfer wie JEI beim Testen mit – siehe [[mods-bibliotheken]].`,
  },
  {
    id: "konsole",
    title: "Konsole & Probleme",
    category: "Werkzeuge",
    order: 91,
    links: [],
    body: `# Konsole & Probleme

Die Konsole zeigt alles, was beim Bauen, Starten und im Spiel passiert. Du öffnest sie links unten in der Werkzeugleiste oder mit {{Strg J}}.

## Tabs

| Tab | Inhalt |
|---|---|
| Ausgabe | Alle Zeilen, filterbar nach Fehler, Warnungen, Spiel, Gradle, Anvil |
| Probleme | Fehler und Warnungen gesammelt – gleiche Meldungen nur einmal mit Anzahl |
| Blueprint-Ausgabe | Was deine Blueprints mit **In Konsole schreiben** ausgeben |
| Absturz | Nach einem Absturz: der Absturzbericht |

Rechts daneben liegt der **Schnellstart** für Client, Server und Datagen.

> [!tip] Das ⚠-Symbol oben rechts und die Zahl in der Statusleiste zeigen, wie viele Hinweise es gibt – ein Klick öffnet direkt die Probleme.

## Häufige Meldungen

| Meldung | Bedeutung |
|---|---|
| BUILD SUCCESSFUL | Bauen hat geklappt |
| BUILD FAILED | In den Zeilen darüber steht, warum – meist ein fehlendes Item in einem Rezept |
| Missing texture | Eine Textur fehlt – Block oder Item ohne Bild |
| Mixin / Crash | Das Spiel ist abgestürzt – Absturzbericht ansehen und ggf. melden |

> [!info] Bei einem Absturz bietet Anvil Studio an, den Bericht zu öffnen oder direkt an das Team zu melden.`,
  },
  {
    id: "export",
    title: "Export & Veröffentlichen",
    category: "Werkzeuge",
    order: 92,
    links: [],
    body: `# Export & Veröffentlichen

Im Bereich **Export** baust du die fertige \`.jar\`-Datei – die Mod, die andere einfach in ihren \`mods\`-Ordner legen.

:::steps
**Angaben prüfen** – Name, Version, Autoren, Beschreibung, Lizenz und Logo (änderbar in den [[mod-einstellungen|Mod-Einstellungen]]).
**Mod-Datei bauen** – Gradle baut die .jar. Beim ersten Mal dauert das etwas länger.
**Speichern unter …** – die Datei an einen Ort deiner Wahl kopieren, oder **Im Ordner zeigen**.
:::

## Weitergeben

- im **Workshop** von Anvil Studio – siehe [[workshop]],
- auf **Modrinth** oder **CurseForge** hochladen,
- oder die Datei direkt an Freunde schicken.

## Quellcode sichern

**Quellcode sichern** packt das ganze Projekt ohne Build- und Spielordner in eine ZIP – zum Weitergeben oder als Sicherung.

> [!warn] Spieler brauchen dieselbe Minecraft-Version und NeoForge wie in deinem Projekt. Die Versionen stehen unten rechts in der Statusleiste.

> [!tip] Vor jeder neuen Fassung die **Version** erhöhen – so sehen Spieler, dass es ein Update gibt.`,
  },
  {
    id: "suchen-ersetzen",
    title: "Suchen & Ersetzen",
    category: "Werkzeuge",
    order: 93,
    links: [],
    body: `# Suchen & Ersetzen

{{Strg Umschalt F}} (oder die Lupe links) durchsucht das ganze Projekt – Namen, Rezepte, Blueprints, Übersetzungen und Plugin-Einträge.

## Ersetzen mit Vorschau

:::steps
**Suchen** – Text eingeben, optional **Aa · Groß/klein** oder **Ganzes Wort**. Unter „In:“ grenzt du ein, z. B. nur Namen oder Rezepte.
**Ersetzen durch** – neuen Text eingeben.
**Prüfen** – jeder Treffer zeigt alt (durchgestrichen) und neu (grün). Einzelne Treffer abwählen, ein Klick springt zur Stelle.
**Ersetzen** – alle gewählten Treffer auf einmal.
:::

## IDs umbenennen

Mit der Kategorie **IDs (benennt um)** werden Inhalte richtig umbenannt: Rezepte, Drops, Blueprints, Übersetzungen und Texturen ziehen automatisch mit.

> [!danger] Welten, in denen der alte Block schon steht, verlieren ihn nach dem Umbenennen. Vor der Veröffentlichung umbenennen ist unproblematisch.

> [!tip] Rückgängig mit {{Strg Z}} – auch nach einem großen Ersetzen.`,
  },
  {
    id: "mehrere-bearbeiten",
    title: "Mehrere bearbeiten",
    category: "Werkzeuge",
    order: 94,
    links: [],
    body: `# Mehrere bearbeiten

Im Projekt-Baum mit **Strg-Klick** einzelne, mit **Umschalt-Klick** mehrere Blöcke oder Items hintereinander auswählen. Rechts erscheint ein gemeinsames Formular.

- Gleiche Werte stehen normal da, unterschiedliche als *verschieden*.
- Übernommen wird nur, was du anfasst – ein grüner Punkt markiert geänderte Felder.
- Alle auf einmal **duplizieren** oder **löschen**.
- **Suchen & Ersetzen** nur in der Auswahl.

> [!example] Alle Rubin-Blöcke in den Tab „Rubin-Deko“ verschieben und ihre Härte auf 3 setzen – in einem Schritt.

{{Esc}} hebt die Auswahl auf.`,
  },
  {
    id: "plugins",
    title: "Plugins",
    category: "Werkzeuge",
    order: 95,
    links: [],
    body: `# Plugins

Plugins erweitern Anvil Studio um neue Blueprint-Knoten, Fähigkeiten, Editoren, Befehle und Export-Schritte.

## Installieren

:::steps
**Plugins verwalten** – über **Bauen → Plugins verwalten**, die Startseite oder die Plugin-Taste links.
**.anvilplugin-Datei wählen** – oder die Datei einfach ins Fenster ziehen.
**Berechtigungen prüfen** – vor dem Installieren siehst du, was das Plugin darf.
**Einschalten** – Plugins lassen sich jederzeit aus- und wieder einschalten.
:::

## Wo erscheint ein Plugin?

| Was es mitbringt | Wo du es findest |
|---|---|
| Blueprint-Knoten | Ganz oben in der Blueprint-Bibliothek als eigene Gruppe |
| Editoren | Im Bereich **Plugins** über dem Editor |
| Fähigkeiten | Im Tab Fähigkeiten von Blöcken |
| Befehle | In der Suche ({{Strg K}}) |

> [!warn] Installiere nur Plugins aus Quellen, denen du vertraust – ihr Code landet in deiner Mod. Skripte laufen abgeschottet, ohne Zugriff auf Dateien außerhalb des Projekts.

> [!tip] Ein Beispiel ist das [[quest-buch|Quest-Buch]].`,
  },
  {
    id: "quest-buch",
    title: "Plugin: Quest-Buch",
    category: "Werkzeuge",
    order: 96,
    links: [],
    body: `# Plugin: Quest-Buch

Das Plugin **Quest-Buch** bringt Quests mit einem eigenen Fenster im Spiel: Spieler öffnen das Quest-Buch, sehen ihre Aufgaben und holen sich Belohnungen ab.

## Quests anlegen

Nach dem Installieren erscheint im Bereich **Plugins** der Editor **Quests**.

| Feld | Bedeutung |
|---|---|
| Titel, Kapitel, Symbol, Beschreibung | Was im Quest-Buch steht und wo |
| Aufgaben | Items sammeln/abgeben, Kreaturen besiegen, Blöcke abbauen/bauen, Orte erreichen – mit Anzahl |
| Belohnung | Items und Erfahrung, optional ein Befehl. Mit „Belohnung abholen“ holt der Spieler sie selbst ab |
| Freischaltung | Erst frei, wenn bestimmte Quests geschafft sind – so entstehen Quest-Ketten |
| Wiederholbar / Versteckt bis frei | Quest mehrmals erfüllen bzw. erst zeigen, wenn sie frei ist |

Der Fortschritt wird für **jeden Spieler einzeln** gespeichert.

## Mit Blueprints verbinden

Das Plugin bringt eigene Knoten mit, z. B. das Ereignis „Quest geschafft“ – damit lassen sich Belohnungen, Nachrichten oder neue Gebiete freischalten.

> [!info] Das Quest-Buch ist ein Plugin – es wird nicht mit Anvil Studio mitgeliefert, sondern als \`.anvilplugin\`-Datei installiert. Siehe [[plugins]].`,
  },
  {
    id: "workshop",
    title: "Workshop",
    category: "Werkzeuge",
    order: 97,
    links: [],
    body: `# Workshop

Im Workshop teilst du fertige Mods mit anderen und lädst Mods anderer herunter – direkt in Anvil Studio.

| Aktion | So geht's |
|---|---|
| Stöbern | Startseite → **Workshop**, nach Kategorie oder Suche |
| Herunterladen | Direkt spielen – oder in Anvil Studio öffnen und selbst weiterbauen |
| Abonnieren | Neue Versionen lädt Anvil Studio automatisch – beim Start und vor dem Spielen |
| Hochladen | Eigene Mod mit Bildern, Beschreibung und Quellcode |
| Melden | Auf Probleme oder unpassende Inhalte hinweisen |

> [!info] Zum Hochladen brauchst du ein Minecraft-Konto (Einstellungen → Minecraft-Konto). Neue Uploads werden von einem Admin geprüft, bevor sie öffentlich sind.`,
  },
  {
    id: "einstellungen",
    title: "Einstellungen & Updates",
    category: "Werkzeuge",
    order: 98,
    links: [],
    body: `# Einstellungen & Updates

Die Einstellungen öffnest du unten links ({{Strg ,}}).

| Bereich | Was du einstellst |
|---|---|
| Allgemein | Sprache, Speicherort für Projekte, Code-Editor (VS Code / IntelliJ) |
| Darstellung | Hell, dunkel oder wie Windows · Akzentfarbe · Animationen reduzieren |
| Spielen | Arbeitsspeicher beim Spielen |
| Konto | Anvil-Studio-Konto, Minecraft-Konto (für den Workshop), Abmelden, Konto löschen |
| Updates | Automatisch installieren oder nur manuell, Kanal |
| Einführung | Die Tour noch einmal starten |

## Update-Kanäle

| Kanal | Für wen |
|---|---|
| Stabil | Alle – getestete Versionen |
| Beta | Neue Funktionen früher ausprobieren. Du bekommst auch alle stabilen Versionen. |
| Dev | Experimentelle Funktionen für eingeladene Tester mit GitHub-Anmeldung |

> [!info] Läuft gerade ein Spiel oder ein Build, wartet ein Update, bis nichts mehr läuft.`,
  },
];
