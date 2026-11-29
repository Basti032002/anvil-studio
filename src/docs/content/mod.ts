import type { DocPageDef } from "../pages";

export const MOD: DocPageDef[] = [
  {
    id: "texturen",
    title: "Texturen",
    category: "Mod",
    order: 80,
    links: [],
    body: `# Texturen

Der Bereich **Texturen** ist ein Malprogramm für Pixel-Texturen. Fertige Texturen liegen in der Bibliothek des Projekts und werden Blöcken (jede Seite einzeln) und Items zugewiesen.

## Neue Textur

:::steps
**Neue Textur** – Name, Art (Block oder Item) und Größe wählen.
**Start mit** – leer, gefüllt, mit Rauschen (leichte Helligkeits-Unterschiede wie bei Minecraft-Steinen) oder einer **Minecraft-Vorlage** zum Abwandeln.
**Malen** – mit den Werkzeugen links.
**Speichern** – Blöcke und Items nutzen die Textur sofort.
:::

## Werkzeuge

| Werkzeug | Wofür |
|---|---|
| Stift / Pinsel | Pixel malen. Rechtsklick malt mit der Zweitfarbe, {{X}} tauscht die Farben |
| Radierer | Pixel durchsichtig machen |
| Füllen | Fläche füllen. Umschalt-Klick ersetzt die Farbe überall |
| Pipette | Farbe aufnehmen |
| Linie, Rechteck, Kreis | Formen – gefüllt oder als Umriss |
| Farbverlauf | Weicher Übergang zwischen zwei Farben |
| Auswahl | Bereich aufziehen, {{Strg C}} / {{Strg V}} kopieren, {{Entf}} löscht |
| Verschieben | Auswahl oder ganze Ebene verschieben |
| Spiegeln | Links/rechts oder oben/unten |

## Ebenen

Wie in einem Bildprogramm: neue Ebene, Deckkraft, sichtbar/unsichtbar, nach oben/unten, mit unterer zusammenfügen. So malst du z. B. Erz-Flecken auf eine eigene Ebene über dem Stein.

## Animation

Unter **Frames** legst du mehrere Bilder an. **Ticks/Frame** bestimmt das Tempo, **Weich überblenden** sorgt für sanfte Übergänge – wie bei Lava oder Portalen.

> [!tip] Beim Import werden höhere Bilder (z. B. 16 × 64) automatisch als Animation mit mehreren Frames geladen.

## Vorschau

Die Vorschau zeigt die Textur **gekachelt wie in der Welt**, auf einem Block oder **als Item im Inventar**.`,
  },
  {
    id: "sprachen",
    title: "Sprachen",
    category: "Mod",
    order: 81,
    links: [],
    body: `# Sprachen

Alle Texte deiner Mod an einem Ort. **Englisch ist die Grundsprache** – jede weitere Sprache, auch Deutsch, fügst du im Bereich **Sprachen** hinzu und übersetzt sie dort.

:::steps
**Sprache hinzufügen** – z. B. Deutsch.
**Übersetzen** – jede Zeile ist ein Name: Blöcke, Items, Kreaturen, Spawn-Eier, Kreativ-Tabs, Block-Formen.
**Speichern** – die Sprachdateien werden erzeugt.
:::

## Hilfen

- **Nur fehlende** zeigt, was noch nicht übersetzt ist („Fehlt – übersetzen“).
- **Filter** nach Art: Blöcke, Items, Kreaturen …
- **Exportieren / Importieren** – zum Übersetzen in einem anderen Programm oder durch Freunde.

> [!info] Ohne Übersetzung zeigt Minecraft den englischen Text. Namen von Block-Formen („Rubinblock-Treppe“) werden automatisch gebildet.`,
  },
  {
    id: "kreativ-tabs",
    title: "Kreativ-Tabs",
    category: "Mod",
    order: 82,
    links: ["block/Kreativ-Tab", "item/Kreativ-Tab", "modsettings/Symbol"],
    body: `# Kreativ-Tabs

Jede Mod hat einen **Haupt-Tab** im Kreativ-Inventar. Unter **Mod-Einstellungen → Weitere Kreativ-Tabs** legst du zusätzliche Tabs mit Name und Symbol an – z. B. „Rubin-Werkzeuge“ und „Rubin-Deko“.

## Wo ein Inhalt erscheint

Bei jedem Block und Item wählst du im Feld **Kreativ-Tab**:

| Auswahl | Wirkung |
|---|---|
| Haupt-Tab | Erscheint im Tab deiner Mod |
| Einer deiner Tabs | Erscheint dort |
| Nicht im Kreativ-Inventar | Für technische Blöcke, die Spieler nicht direkt bekommen sollen |

> [!tip] Mehrere Blöcke auf einmal verschieben: im Projekt-Baum mit Strg-Klick auswählen und gemeinsam den Kreativ-Tab ändern – siehe [[mehrere-bearbeiten]].

> [!info] Ein Tab ohne Inhalte erscheint im Spiel nicht. Die Namen übersetzt du unter [[sprachen]].`,
  },
  {
    id: "mod-einstellungen",
    title: "Mod-Einstellungen",
    category: "Mod",
    order: 83,
    links: ["modsettings/Name", "modsettings/Mod-ID", "modsettings/Version", "modsettings/Autor(en)", "modsettings/Beschreibung", "modsettings/Lizenz", "modsettings/Loader"],
    body: `# Mod-Einstellungen

Hier stehen die Angaben, die in der Mod-Liste von Minecraft erscheinen, und die Kreativ-Tabs.

| Feld | Bedeutung |
|---|---|
| Name | Name der Mod in der Mod-Liste |
| Mod-ID | Steht vor jeder ID – nach dem Veröffentlichen nicht mehr ändern |
| Version | z. B. 1.0.0 – bei jeder neuen Fassung erhöhen |
| Autor(en) | Mehrere mit Komma trennen |
| Beschreibung | Kurzer Text für die Mod-Liste |
| Lizenz | Z. B. MIT oder All Rights Reserved |
| Logo | Bild in der Mod-Liste |
| Weitere Kreativ-Tabs | Siehe [[kreativ-tabs]] |

## Versionen richtig zählen

| Änderung | Neue Version |
|---|---|
| Fehler behoben | 1.0.0 → 1.0.1 |
| Neue Inhalte | 1.0.1 → 1.1.0 |
| Große Umbauten, alte Welten passen nicht mehr | 1.1.0 → 2.0.0 |

> [!danger] Eine geänderte **Mod-ID** macht alle Blöcke und Items in bestehenden Welten unbrauchbar.`,
  },
  {
    id: "tags",
    title: "Tags",
    category: "Mod",
    order: 84,
    links: [],
    body: `# Tags

Tags sind Gruppen, die Minecraft und andere Mods verstehen: „mit Spitzhacke abbaubar“, „Erze“, „Barren“, „Bezahlung für Leuchtfeuer“ … Ein Block in einem Tag verhält sich wie alle anderen darin.

## Automatisch

Anvil Studio trägt deine Inhalte schon in die wichtigsten Tags ein – z. B. Blöcke mit Werkzeug „Spitzhacke“ in *mineable/pickaxe*, Blöcke mit Mindeststufe in *needs_iron_tool*, deine Erze in die Erz-Tags.

## Eigene Einträge

Im Bereich **Tags** fügst du Blöcke, Items oder Biome zu weiteren Tags hinzu – aus deiner Mod, von Minecraft oder aus anderen Namensräumen.

> [!example] Damit andere Mods deinen Rubin als Edelstein erkennen: Item \`ruby\` in den Tag \`c:gems\` und \`c:gems/ruby\` eintragen.

> [!tip] In Rezepten verwendest du Tags mit \`#\`, z. B. \`#c:gems/ruby\` – dann passt jeder Rubin aus jeder Mod.`,
  },
  {
    id: "mods-bibliotheken",
    title: "Mods & Bibliotheken",
    category: "Mod",
    order: 85,
    links: [],
    body: `# Mods & Bibliotheken

Im Bereich **Mods & Bibliotheken** lädst du andere Mods beim Testen mit – z. B. **JEI** (Rezepte ansehen), **Jade** (Infos zum angeschauten Block) oder **JourneyMap**.

:::steps
**Mods auf Modrinth suchen** – rechts den Namen eingeben.
**Hinzufügen** – die Mod erscheint unter „Mitgeladene Mods“.
**Testen** – sie wird vor jedem Testlauf nach \`run/mods\` kopiert.
:::

- **Deaktivieren** lädt eine Mod vorübergehend nicht.
- **Alle aktualisieren** holt neue Versionen.
- Markierungen zeigen „nur Client“, „nur Server“ oder „Abhängigkeit“.

> [!info] Deine eigenen Mod-Dateien bleiben unberührt. Die mitgeladenen Mods landen nicht in deiner fertigen .jar.`,
  },
  {
    id: "code",
    title: "Code",
    category: "Mod",
    order: 86,
    links: [],
    body: `# Code

Der Bereich **Code** zeigt alle Dateien des Projekts in einem Editor – zum Nachschauen oder für eigene Ergänzungen in Java.

## Erzeugte Dateien

Anvil Studio erzeugt beim Speichern unter anderem \`AnvilContent.java\`, \`AnvilClient.java\` sowie die Blockstates, Modelle, Rezepte, Tags und Sprachdateien.

> [!warn] Erzeugte Dateien werden bei jedem Speichern neu geschrieben. Eigene Änderungen daran gehen verloren.

## Eigener Code

Eigene Klassen legst du mit **Neue Datei …** an, z. B. \`MeinEffekt.java\` im Paket deiner Mod. Diese Dateien fasst Anvil Studio nicht an.

> [!tip] Für größere Java-Arbeiten: **Datei → In VS Code öffnen** oder **In IntelliJ öffnen**.

> [!info] Meistens brauchst du keinen Code: Fast alles geht mit [[faehigkeiten|Fähigkeiten]] und [[blueprints|Blueprints]]. Was fehlt, können [[plugins]] ergänzen.`,
  },
];
