import type { DocPageDef } from "../pages";

export const START: DocPageDef[] = [
  {
    id: "erste-schritte",
    title: "Erste Schritte",
    category: "Los geht's",
    order: 1,
    links: [],
    body: `# Erste Schritte

Mit Anvil Studio baust du eigene Minecraft-Mods für **NeoForge** – ohne eine Zeile Java schreiben zu müssen. Blöcke, Items, Kreaturen, Welten und Logik legst du in Formularen und mit Blueprints an. Anvil Studio erzeugt daraus den Java-Code, baut die Mod und startet Minecraft zum Testen.

## In fünf Minuten zur ersten Mod

:::steps
**Projekt anlegen** – auf der Startseite **Neues Projekt** wählen, Namen eingeben, fertig. Siehe [[projekt-anlegen]].
**Einen Block erstellen** – im Projekt-Baum auf **+** klicken (oder {{Strg N}}) und „Block“ wählen. Siehe [[dein-erster-block]].
**Textur malen** – rechts im Block-Editor oder im Bereich [[texturen|Texturen]].
**Speichern** – mit {{Strg S}}. Dabei wird der Code deiner Mod erzeugt.
**Im Spiel testen** – oben in der Titelleiste auf ▶ klicken. Minecraft startet mit deiner Mod.
:::

> [!tip] Beim allerersten Start lädt Anvil Studio das NeoForge-Grundgerüst, Gradle und Minecraft herunter. Das dauert einige Minuten – danach geht jeder Start deutlich schneller.

## Was du alles bauen kannst

| Bereich | Beispiele | Mehr dazu |
|---|---|---|
| Blöcke | Baublöcke, Erze, Lampen, Truhen, Maschinen, Kabel | [[bloecke]] |
| Items | Rohstoffe, Werkzeuge, Waffen, Rüstung, Essen | [[items]] |
| Kreaturen | Tiere und Monster nach Vorlage mit eigener Textur | [[kreaturen]] |
| Welten | Eigene Dimensionen mit Portal, Strukturen | [[dimensionen]] |
| Logik | Blueprints: Ereignis → Bedingung → Aktion | [[blueprints]] |
| Oberflächen | Eigene Fenster mit Slots, Balken und Knöpfen | [[oberflaechen]] |

## Wo finde ich was?

Einen Überblick über alle Leisten und Bereiche gibt [[die-oberflaeche]]. Die wichtigsten Tastenkürzel stehen unter [[tastenkuerzel]].

> [!info] Neben jedem Feld steht ein kleines **?**. Fahr mit der Maus darüber, um einen Tipp zu sehen – ein Klick öffnet die passende Stelle in dieser Dokumentation. Mit {{F1}} kommst du jederzeit hierher.`,
  },
  {
    id: "die-oberflaeche",
    title: "Die Oberfläche",
    category: "Los geht's",
    order: 2,
    links: [],
    body: `# Die Oberfläche

Anvil Studio ist wie eine Entwicklungsumgebung aufgebaut: oben die Titelleiste, links die Werkzeuge, in der Mitte der Editor und unten die Statusleiste.

![Der Arbeitsbereich mit geöffnetem Block](app:/docs/img/oberflaeche.png){wide left}

## Titelleiste (oben)

| Element | Wofür |
|---|---|
| Projekt-Auswahl „Name ▾“ | Zwischen Projekten wechseln, zur Startseite, Neues Projekt, Workshop, Entwicklerbereich |
| Menüs | Datei, Bearbeiten, Ansicht, Bauen, Testen, Hilfe – alle Befehle mit Tastenkürzeln |
| Alles durchsuchen | Projekte, Inhalte und Befehle finden – {{Strg K}} |
| Start-Auswahl | Wie getestet wird (Client, direkt in eine Welt, Server, Datagen) |
| ▶ ⟳ ■ 🔨 | Starten, Neu laden (ohne Neustart), Stoppen, Bauen |
| ⚠ und Konto | Probleme der Konsole öffnen, Konto und Einstellungen |

## Werkzeugleiste (links)

Solange ein Projekt offen ist, zeigt die Leiste links seine Werkzeuge:

- **Projekt** – der Projekt-Baum mit allen Inhalten. Nochmal klicken blendet ihn aus ({{Strg Umschalt E}}).
- **Dokumentation** – diese Seiten ({{F1}}).
- **Suchen & Ersetzen** – im ganzen Projekt ({{Strg Umschalt F}}), siehe [[suchen-ersetzen]].
- **Texturen**, **Mods & Bibliotheken**, **Plugins**, **Export**.
- Unten: **Konsole** ({{Strg J}}), **Probleme** und **Einstellungen**.

Auf der Startseite (kein Projekt offen) siehst du stattdessen Projekte, Workshop, Plugins, Lernen & Doku und Einstellungen.

## Bereichs-Leiste

Über dem Editor liegen die Bereiche deines Projekts: Texturen, Variablen, Tags, Sprachen, Plugins, Mods & Bibliotheken, Mod-Einstellungen, Code und Export. Ein Klick öffnet den Bereich als Tab, ein zweiter Klick schließt ihn.

## Tabs und Brotkrumen

Alles, was du öffnest, erscheint als Tab – so hast du zum Beispiel einen Block, seinen Blueprint und die Sprachen gleichzeitig offen. Die Brotkrumen darunter zeigen, wo du bist. Mit {{Strg P}} springst du direkt zu jedem Inhalt.

## Statusleiste (unten)

Links siehst du, ob alles gespeichert ist, wann zuletzt gebaut wurde (mit Dauer) und wie viele Hinweise die Konsole gesammelt hat. Rechts stehen Minecraft-, NeoForge- und Java-Version, **Problem melden** und die Version von Anvil Studio.

> [!tip] Unter **Ansicht** stellst du „Kompakt“ oder „Bequem“ ein – je nachdem, wie viel auf den Bildschirm passen soll.`,
  },
  {
    id: "projekt-anlegen",
    title: "Projekt anlegen",
    category: "Los geht's",
    order: 3,
    links: ["new-project/Projektname", "new-project/Mod-ID", "new-project/Java-Paket", "new-project/Minecraft-Version", "new-project/Speicherort", "new-project/Mod-Loader", "new-project/Autor", "new-project/Beschreibung"],
    body: `# Projekt anlegen

Ein Projekt ist genau eine Mod. Du legst es auf der Startseite über **Neues Projekt** an, über **Datei → Neues Projekt** oder mit {{Strg N}} in der Projektliste.

## Die Felder

| Feld | Bedeutung |
|---|---|
| Projektname | So heißt die Mod im Spiel und in der Mod-Liste. Später in den [[mod-einstellungen|Mod-Einstellungen]] änderbar. |
| Mod-ID | Interner Name, nur Kleinbuchstaben, Ziffern und _. Steht vor jeder ID, z. B. \`rubinwerk:ruby\`. Wird aus dem Namen vorgeschlagen. |
| Java-Paket | Ordner für den erzeugten Code, z. B. \`de.name.rubinwerk\`. Der Vorschlag passt fast immer. |
| Minecraft-Version | Für welche Version die Mod gebaut wird. **1.21.1** ist empfohlen und am besten getestet. |
| Autor, Beschreibung | Freiwillig – erscheinen in der Mod-Liste. |
| Speicherort | Ordner für das Projekt. Leer = \`Dokumente\\Anvil Studio\`. |

> [!danger] Ändere die **Mod-ID** nach dem ersten Veröffentlichen nicht mehr. Welten speichern Blöcke und Items unter dieser ID – nach einer Änderung sind sie aus bestehenden Welten verschwunden.

## Was beim Anlegen passiert

:::steps
**Grundgerüst laden** – Anvil Studio lädt das passende NeoForge-MDK (Mod Development Kit).
**Projekt einrichten** – Name, Mod-ID und Paket werden eingetragen.
**Java prüfen** – fehlt Java 21, bietet die Statusleiste unten die Installation an.
**Fertig** – das Projekt öffnet sich im Arbeitsbereich.
:::

> [!info] Ein bestehendes Projekt (z. B. von einem anderen PC) holst du über **Importieren** in der Projektliste dazu.

Weiter: [[dein-erster-block]]`,
  },
  {
    id: "dein-erster-block",
    title: "Dein erster Block",
    category: "Los geht's",
    order: 4,
    links: [],
    body: `# Dein erster Block

In dieser Anleitung baust du einen **Rubinblock**: einen einfachen Baublock mit eigener Textur, der mit einer Spitzhacke abgebaut wird.

## Block anlegen

:::steps
**Erstellen-Menü öffnen** – im Projekt-Baum auf das grüne **+** klicken oder {{Strg N}} drücken.
**„Block“ wählen** – das Menü sortiert alles nach Art. Für den Anfang nimmst du den leeren Block.
**Namen eingeben** – unter „Allgemein“ z. B. *Ruby Block*. Die ID \`ruby_block\` wird automatisch vorgeschlagen.
:::

![Das Erstellen-Menü](app:/docs/img/erstellen.png){medium left}

## Textur malen

Rechts im Block-Editor siehst du das Malfeld mit einer Vorschau in 3D. Wähle eine Farbe und male die 16 × 16 Pixel. Alternativ:

- **PNG importieren** – eine fertige Textur von der Festplatte laden.
- Im Bereich [[texturen|Texturen]] mit Ebenen, Formen und Animation malen und dem Block zuweisen.

## Abbauen einstellen

Wechsle in den Tab **Abbau & Erz**:

| Feld | Für einen Rubinblock |
|---|---|
| Härte | 5 (wie ein Eisenblock) |
| Explosionsresistenz | 6 |
| Abbauen mit | Spitzhacke |
| Mindestens | Eisen |

> [!warn] Mit Mindeststufe „Eisen“ droppt der Block nur, wenn er mit einer Eisen- oder besseren Spitzhacke abgebaut wird – genau wie Diamanterz.

## Speichern und testen

:::steps
**Speichern** – {{Strg S}} oder unten links im Projekt-Baum auf „Speichern & Code erzeugen“.
**Starten** – oben auf ▶. Beim ersten Start dauert es ein paar Minuten.
**Block finden** – im Kreativ-Inventar im Tab deiner Mod.
:::

> [!tip] Läuft das Spiel schon, übernimmt **Neu laden** (⟳ oben) neue Texturen, Namen und Rezepte ohne Neustart.

Weiter geht's mit [[bloecke]], [[faehigkeiten]] und [[rezepte]].`,
  },
  {
    id: "projekte-verwalten",
    title: "Projekte verwalten",
    category: "Los geht's",
    order: 5,
    links: [],
    body: `# Projekte verwalten

Auf der Startseite unter **Projekte** siehst du alle Mods: zuletzt geöffnete oben, mit Minecraft-Version und dem Ergebnis des letzten Testlaufs.

## Aktionen

| Aktion | Wo |
|---|---|
| Öffnen | Klick auf das Projekt |
| Direkt testen | **Testen** in der Zeile – öffnet das Projekt und startet Minecraft |
| Importieren | **Importieren** oben – bestehenden Projektordner hinzufügen |
| Entfernen | Papierkorb in der Zeile: nur aus der Liste, in den Papierkorb oder endgültig löschen |
| Wechseln | Im geöffneten Projekt oben links auf den Projektnamen |

## Im Code-Editor öffnen

Über **Datei** öffnest du den Projektordner, VS Code oder IntelliJ. Das ist nur nötig, wenn du selbst Java-Code ergänzen möchtest – siehe [[code]].

> [!warn] Anvil Studio erzeugt die Java-Dateien bei jedem Speichern neu. Eigene Änderungen an erzeugten Dateien gehen dabei verloren. Eigener Code gehört in die dafür vorgesehenen Dateien (siehe [[code]]).

## Sichern

Unter **Export → Quellcode sichern** packst du das ganze Projekt ohne Build- und Spielordner in eine ZIP – zum Weitergeben oder als Sicherung.`,
  },
  {
    id: "tastenkuerzel",
    title: "Tastenkürzel",
    category: "Los geht's",
    order: 6,
    links: [],
    body: `# Tastenkürzel

## Allgemein

| Kürzel | Was passiert |
|---|---|
| {{Strg K}} | Alles durchsuchen: Projekte, Inhalte, Befehle |
| {{Strg P}} | Zu Inhalt springen |
| {{Strg N}} | Neuer Inhalt (im Projekt) / Neues Projekt |
| {{Strg S}} | Speichern & Code erzeugen |
| {{Strg Z}} / {{Strg Y}} | Rückgängig / Wiederholen |
| {{F1}} | Dokumentation |
| {{Strg 1}} | Projekte |
| {{Strg ,}} | Einstellungen |

## Testen und Bauen

| Kürzel | Was passiert |
|---|---|
| {{F5}} | Starten (gewählte Start-Art) |
| {{Umschalt F5}} | Stoppen |
| {{Strg R}} | Spiel neu starten |
| {{Strg B}} | Mod bauen |
| {{Strg J}} | Konsole ein/aus |

## Projekt

| Kürzel | Was passiert |
|---|---|
| {{Strg Umschalt E}} | Projekt-Baum ein/aus |
| {{Strg Umschalt F}} | Suchen & Ersetzen |
| Strg-Klick | Mehrere Einträge im Baum wählen – siehe [[mehrere-bearbeiten]] |
| Umschalt-Klick | Bereich im Baum wählen |
| {{Esc}} | Auswahl aufheben, Fenster schließen |

## Texturen

| Kürzel | Was passiert |
|---|---|
| Rechtsklick | Mit der Zweitfarbe malen |
| {{X}} | Haupt- und Zweitfarbe tauschen |
| Strg + Mausrad | Zoomen |
| Umschalt-Klick (Füllen) | Farbe überall ersetzen |`,
  },
  {
    id: "haeufige-fragen",
    title: "Häufige Fragen",
    category: "Los geht's",
    order: 7,
    links: [],
    body: `# Häufige Fragen

## Der erste Start dauert ewig

Beim ersten Testlauf lädt Gradle Minecraft, NeoForge und alle Bibliotheken herunter – je nach Internet 3 bis 10 Minuten. Danach starten Tests deutlich schneller.

## Mein Block taucht im Spiel nicht auf

- Hast du gespeichert ({{Strg S}})? Erst dabei wird der Code erzeugt.
- Neue Blöcke und Items brauchen einen **Neustart** des Spiels ({{Strg R}}) – „Neu laden“ reicht dafür nicht.
- Steht der Kreativ-Tab auf „nicht im Kreativ-Inventar“? Siehe [[kreativ-tabs]].

## Mein Erz erscheint nicht

Erze werden nur in **neu erzeugten** Chunks verteilt. Lege eine neue Welt an oder fliege weit weg. Siehe [[erze]].

## Der Block droppt nichts

Prüfe **Abbauen mit** und **Mindestens** – ohne passendes Werkzeug droppt der Block nichts. Siehe [[bloecke-abbauen]].

## „Java fehlt“

Unten in der Statusleiste auf **Java fehlt – jetzt installieren** klicken. Anvil Studio installiert Java 21 für dich.

## Das Spiel stürzt ab

In der Konsole unter **Probleme** stehen die Fehler gesammelt. Bei einem Absturz bietet Anvil Studio an, den Absturzbericht zu öffnen oder zu melden. Siehe [[konsole]].

> [!info] Nicht gefunden, was du suchst? Unten rechts auf **Problem melden** – deine Nachricht geht direkt an das Anvil-Studio-Team.`,
  },
];
