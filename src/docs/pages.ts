// Mitgelieferte Dokumentation. Admins können jede Seite im Entwicklerbereich ändern –
// die Änderung liegt dann auf dem Workshop-Server und gilt für alle. „Auf Original
// zurücksetzen“ holt diese Fassung zurück.
//
// Format: einfaches Markdown (# Überschriften, **fett**, *kursiv*, `Code`, Listen, Tabellen,
// > Hinweis, > ⚠ Warnung, > 💡 Tipp, [[seiten-id]] oder [[seiten-id#Abschnitt]] als Link).

export type DocPageDef = { id: string; title: string; category: string; order: number; links: string[]; body: string };

export const DOC_CATEGORIES = ["Los geht's", "Inhalte", "Logik", "Welt", "Mod", "Werkzeuge"];

export const DEFAULT_PAGES: DocPageDef[] = [
  {
    id: "erste-schritte",
    title: "Erste Schritte",
    category: "Los geht's",
    order: 1,
    links: [],
    body: `# Erste Schritte

Mit Anvil Studio baust du eigene Minecraft-Mods für **NeoForge** – ohne programmieren zu müssen. Blöcke, Items, Kreaturen, Welten und Logik legst du in Formularen und mit Blueprints an, Anvil Studio schreibt daraus den Java-Code.

## So läuft es ab

1. **Projekt anlegen** – Name, Minecraft-Version, fertig. Siehe [[projekt-anlegen]].
2. **Inhalte hinzufügen** – im Projekt-Baum links auf **+** oder mit **Strg N**.
3. **Testen** – oben auf ▶ klicken. Minecraft startet mit deiner Mod.
4. **Exportieren** – im Bereich „Export“ entsteht die fertige \`.jar\`-Datei.

## Der Aufbau

| Bereich | Wofür |
|---|---|
| Menüleiste | Alle Befehle mit Tastenkürzeln |
| Projekt-Baum (links) | Deine Inhalte: Blöcke, Items, Kreaturen, Welt, Logik |
| Bereichs-Leiste | Texturen, Variablen, Tags, Sprachen, Mods, Einstellungen, Code, Export |
| Tabs | Alles Geöffnete – mehrere Dinge gleichzeitig |
| Konsole (unten) | Was beim Bauen und im Spiel passiert – **Strg J** |

> 💡 Mit **Strg P** springst du zu jedem Inhalt, mit **Strg K** findest du jeden Befehl.

Weiter: [[bloecke]] · [[blueprints]] · [[testen]]`,
  },
  {
    id: "projekt-anlegen",
    title: "Projekt anlegen",
    category: "Los geht's",
    order: 2,
    links: ["new-project/Projektname", "new-project/Mod-ID", "new-project/Java-Paket", "new-project/Minecraft-Version", "new-project/Speicherort", "new-project/Mod-Loader"],
    body: `# Projekt anlegen

Ein Projekt ist eine Mod. Lege es über **Datei → Neues Projekt** an oder mit **Strg N** in der Projektliste.

## Die Felder

| Feld | Bedeutung |
|---|---|
| Projektname | So heißt die Mod im Spiel und in der Mod-Liste. |
| Mod-ID | Interner Name, nur Kleinbuchstaben, Ziffern und _. Steht vor jeder ID, z. B. \`rubinwerk:ruby\`. |
| Java-Paket | Ordner für den Code, z. B. \`de.name.rubinwerk\`. Wird automatisch vorgeschlagen. |
| Minecraft-Version | Für welche Version die Mod gebaut wird. Später änderbar. |
| Speicherort | Wo der Projektordner liegt. |

> ⚠ Die **Mod-ID** solltest du später nicht mehr ändern – Welten speichern Blöcke unter dieser ID.

## Danach

Anvil Studio lädt beim ersten Mal das passende NeoForge-Grundgerüst und Java herunter. Das dauert ein paar Minuten, danach geht alles schneller.`,
  },
  {
    id: "tastenkuerzel",
    title: "Tastenkürzel",
    category: "Los geht's",
    order: 3,
    links: [],
    body: `# Tastenkürzel

| Kürzel | Was passiert |
|---|---|
| Strg K | Befehl oder Projekt suchen |
| Strg P | Zu Inhalt springen |
| Strg Umschalt F | Suchen & Ersetzen |
| Strg N | Neuer Inhalt / neues Projekt |
| Strg S | Speichern |
| Strg Z / Strg Y | Rückgängig / Wiederholen |
| F5 | Starten (gewählter Start) |
| Strg R | Neu starten |
| Umschalt F5 | Stoppen |
| Strg B | Bauen |
| Strg J | Konsole ein/aus |
| Strg Umschalt E | Projekt-Baum ein/aus |
| F1 | Dokumentation |
| Strg 1 | Projekte |
| Strg , | Einstellungen |

Im Projekt-Baum: **Strg-Klick** wählt mehrere Einträge, **Umschalt-Klick** einen Bereich – siehe [[mehrere-bearbeiten]].`,
  },
  {
    id: "bloecke",
    title: "Blöcke",
    category: "Inhalte",
    order: 10,
    links: ["create/Block", "block/Name (Englisch)", "block/ID", "block/Vollständige ID", "block/Kreativ-Tab", "block/Material & Klang", "block/Härte", "block/Explosionsresistenz", "block/Abbauen mit", "block/Mindestens"],
    body: `# Blöcke

Ein Block ist alles, was man in der Welt platzieren kann – vom einfachen Baublock über Erze bis zur Maschine mit Strom. Neue Blöcke legst du im Projekt-Baum über **+ → Block** an.

## Allgemein

| Feld | Bedeutung |
|---|---|
| Name | Wird im Spiel angezeigt. Übersetzungen pflegst du im Bereich [[sprachen]]. |
| ID | Interner Name, nur Kleinbuchstaben und _. Ändern löscht die alten Dateien. |
| Kreativ-Tab | In welchem Tab der Block im Kreativ-Inventar erscheint – siehe [[kreativ-tabs]]. |
| Material & Klang | Bestimmt Geräusche, Partikel und ob der Block brennt. |

## Abbauen

**Härte** legt fest, wie lange das Abbauen dauert: Erde 0,5 · Stein 1,5 · Eisenerz 3 · Obsidian 50. Bei −1 ist der Block unzerstörbar.

**Explosionsresistenz** schützt vor Explosionen: Stein 6 · Obsidian 1200.

**Abbauen mit** und **Mindeststufe** legen fest, welches Werkzeug nötig ist, damit der Block etwas fallen lässt.

> ⚠ Ohne passendes Werkzeug und Mindeststufe droppt der Block nichts – genau wie Eisenerz mit einer Holzspitzhacke.

## Mehr

- [[formen]] – Treppen, Stufen, Zäune und eigene 3D-Modelle
- [[erze]] – Erz-Verteilung in der Welt
- [[faehigkeiten]] – Inventar, Strom, Tick-Logik, Zustände
- [[texturen]] – Seiten einzeln bemalen`,
  },
  {
    id: "formen",
    title: "Formen & Varianten",
    category: "Inhalte",
    order: 11,
    links: [],
    body: `# Formen & Varianten

Aus einem Block entstehen auf Wunsch weitere Formen – mit derselben Textur:

- **Treppe, Stufe, Wand, Zaun, Zauntor, Knopf, Druckplatte, Tür, Falltür**
- Jede Form bekommt ein passendes Rezept und eine eigene ID, z. B. \`ruby_block_stairs\`.

## Eigenes 3D-Modell

Im Tab **Modell** setzt du den Block aus Quadern zusammen. Jeder Quader hat eigene Texturen pro Seite. Mit **Drehen** richtet sich der Block beim Platzieren zum Spieler aus.

> 💡 Ein halber Block (Stufe) oder eine Platte geht schneller über die fertigen Formen als über ein eigenes Modell.`,
  },
  {
    id: "erze",
    title: "Erze",
    category: "Inhalte",
    order: 12,
    links: ["block/Höhe von (Y)", "block/Höhe bis (Y)", "block/Lässt fallen", "block/Anzahl min.", "block/Anzahl max.", "block/Erfahrung min.", "block/Erfahrung max."],
    body: `# Erze

Jeder Block kann ein Erz werden: Schalte bei **Erz** die Verteilung ein, dann erscheint er beim Erzeugen neuer Chunks in der Welt.

## Verteilung

| Feld | Bedeutung |
|---|---|
| Höhe von / bis (Y) | Zwischen welchen Höhen das Erz vorkommt. Diamanten: −64 bis 16. |
| Adern pro Chunk | Wie oft es vorkommt. |
| Adergröße | Wie viele Blöcke eine Ader hat. |
| Tiefenschiefer-Variante | Eigene Variante unter Y 0. |

## Was es fallen lässt

**Lässt fallen** ist das Item (z. B. dein Rubin), **Anzahl min./max.** wie viele, **Erfahrung min./max.** wie viele Erfahrungspunkte. Mit Behutsamkeit droppt immer der Block selbst.

> ⚠ Erze erscheinen nur in **neu erzeugten** Chunks. Zum Testen eine neue Welt anlegen oder weit weg fliegen.`,
  },
  {
    id: "faehigkeiten",
    title: "Fähigkeiten",
    category: "Inhalte",
    order: 13,
    links: ["block/Fähigkeiten", "block/Richtungen", "block/Seiten", "block/Verbindet sich mit", "block/Wann"],
    body: `# Fähigkeiten

Fähigkeiten geben einem Block Verhalten. Du kannst beliebig viele kombinieren.

| Fähigkeit | Was sie macht |
|---|---|
| Inventar | Der Block wird zur Truhe mit Slots. |
| Werkbank | Eigene Rezepte an einem eigenen Arbeitstisch. |
| Maschine | Verarbeitet Items – mit Brennstoff oder Strom. Siehe [[strom]]. |
| Energiespeicher | Speichert Strom (FE) und gibt ihn ab. |
| Kabel | Leitet Strom zu Nachbarn. |
| Leuchten | Gibt Licht ab, optional nur wenn aktiv. |
| Zustände | Eigene Zustände wie „an/aus“ mit eigener Textur. |
| Tick-Logik | Führt regelmäßig einen [[blueprints|Blueprint]] aus. |
| Rechtsklick | Blueprint beim Rechtsklick. |

> 💡 Plugins können weitere Fähigkeiten mitbringen – siehe [[plugins]].`,
  },
  {
    id: "strom",
    title: "Strom & Maschinen",
    category: "Inhalte",
    order: 14,
    links: ["block/Speicher (FE)", "block/Erzeugt (FE pro Tick)", "block/Aufnahme (FE pro Tick)", "block/Puffer (FE)", "block/Verbrauch beim Arbeiten (FE pro Tick)", "block/Energiequelle", "block/Dauer (Sekunden)", "block/Eingabe-Anzahl", "block/Ergebnis-Anzahl", "block/Oberfläche"],
    body: `# Strom & Maschinen

Strom wird in **FE** (Forge Energy) gemessen – kompatibel mit fast allen Tech-Mods.

## Bausteine

- **Generator** erzeugt FE pro Tick (z. B. aus Brennstoff oder Sonnenlicht per Blueprint).
- **Akku** speichert FE und gibt sie an Nachbarn ab.
- **Kabel** verbindet Blöcke.
- **Elektrische Maschine** verbraucht FE beim Arbeiten.

## Maschinen-Rezepte

Jedes Rezept hat Eingabe, Ergebnis und **Dauer**. Mit **Energiequelle** wählst du zwischen Brennstoff (wie ein Ofen) und Strom.

> 💡 20 Ticks sind eine Sekunde. 100 FE pro Tick sind also 2000 FE pro Sekunde.`,
  },
  {
    id: "items",
    title: "Items",
    category: "Inhalte",
    order: 20,
    links: ["create/Item", "item/Name (Englisch)", "item/ID", "item/Kreativ-Tab", "item/Seltenheit", "item/Stapelgröße", "item/Sättigung"],
    body: `# Items

Items sind alles, was man im Inventar hat, aber nicht platzieren kann – Rohstoffe, Werkzeuge, Rüstung, Essen.

## Allgemein

| Feld | Bedeutung |
|---|---|
| Stapelgröße | 64, 16 oder 1 (nicht stapelbar). |
| Seltenheit | Farbe des Namens: weiß, gelb, türkis, lila. |
| Kreativ-Tab | Siehe [[kreativ-tabs]]. |

## Essen

Mit **Essbar** wird das Item zu Nahrung. **Nährwert** füllt die Hungerleiste (2 = ein Keulensymbol), **Sättigung** bestimmt, wie lange sie voll bleibt.

Weiter: [[werkzeuge]]`,
  },
  {
    id: "werkzeuge",
    title: "Werkzeuge & Rüstung",
    category: "Inhalte",
    order: 21,
    links: ["item/Art", "item/Werkzeugstufe", "item/Haltbarkeit", "item/Angriffsschaden", "item/Angriffstempo", "item/Abbautempo", "item/Verzauberbarkeit", "item/Reparieren am Amboss mit", "item/Teil", "item/Material", "item/Rückstoßresistenz", "item/Haltbarkeits-Faktor"],
    body: `# Werkzeuge & Rüstung

## Werkzeuge

| Feld | Bedeutung | Eisen zum Vergleich |
|---|---|---|
| Art | Schwert, Spitzhacke, Axt, Schaufel, Hacke | – |
| Werkzeugstufe | Was es abbauen kann | Eisen |
| Haltbarkeit | Wie oft es benutzt werden kann | 250 |
| Angriffsschaden | Schaden pro Treffer | 6 (Schwert) |
| Angriffstempo | Schläge pro Sekunde | 1,6 |
| Abbautempo | Wie schnell es abbaut | 6 |
| Verzauberbarkeit | Wie gut die Verzauberungen werden | 14 |

**Reparieren am Amboss mit** – welches Item die Haltbarkeit wiederherstellt.

## Rüstung

Wähle das **Teil** (Helm, Brustpanzer, Hose, Stiefel). Mit **Rüstungsset anlegen** entstehen alle vier Teile auf einmal.

> 💡 Rüstung braucht eine eigene Textur für das Tragen am Körper – Anvil Studio erzeugt eine Vorlage.`,
  },
  {
    id: "kreaturen",
    title: "Kreaturen",
    category: "Inhalte",
    order: 30,
    links: ["create/Kreatur nach Vorlage", "mob/Körper & Verhalten wie", "mob/Tempo", "mob/Angriffsschaden", "mob/Wo", "mob/Häufigkeit", "mob/Gruppengröße", "mob/Spawn-Ei", "mob/Item", "mob/Anzahl min.", "mob/Anzahl max."],
    body: `# Kreaturen

Kreaturen entstehen aus einer **Vorlage** – Körper und Verhalten kommen von einem Minecraft-Tier oder -Monster, Textur, Werte und Drops sind deine.

## Werte

| Feld | Bedeutung |
|---|---|
| Körper & Verhalten wie | Modell und KI der Vorlage (z. B. Zombie, Kuh, Spinne). |
| Leben | Lebenspunkte (2 = ein Herz). |
| Tempo | Laufgeschwindigkeit. Zombie 0,23. |
| Angriffsschaden | Nur bei Monstern. |

## Spawnen

**Wo** wählt die Biome, **Häufigkeit** wie oft, **Gruppengröße** wie viele zusammen erscheinen. Mit **Spawn-Ei** gibt es ein Ei im Kreativ-Inventar.

## Drops

Wähle **Item** und **Anzahl min./max.** für das, was die Kreatur beim Tod fallen lässt.`,
  },
  {
    id: "blueprints",
    title: "Blueprints – Grundlagen",
    category: "Logik",
    order: 40,
    links: ["create/Blueprint"],
    body: `# Blueprints – Grundlagen

Blueprints sind Logik ohne Code: Du verbindest **Knoten** zu einem Ablauf.

1. Ein **Ereignis** startet den Ablauf – z. B. „Spieler betritt die Welt“ oder „Block-Tick“.
2. **Ablauf-Knoten** entscheiden: Wenn, Zufall, Abklingzeit, Wiederholen.
3. **Aktionen** tun etwas: Nachricht, Item geben, Effekt, Block setzen, Strom erzeugen.
4. **Werte-Knoten** liefern Zahlen, Texte und Ja/Nein an die Pins anderer Knoten.

## Bedienung

- Knoten aus der Bibliothek links in die Fläche ziehen oder doppelklicken.
- Vom Ausgang (rechts) zum Eingang (links) ziehen, um zu verbinden.
- Farbige Pins sind Werte: grün = Zahl, rot = Ja/Nein, lila = Text.
- **Ordnen** räumt die Fläche auf, **Kommentar** fasst Knoten in einen Rahmen.

> 💡 Rechts unten zeigt „Probleme“, was noch fehlt – z. B. ein nicht verbundener Pin.

Weiter: [[ereignisse]] · [[werte]]`,
  },
  {
    id: "ereignisse",
    title: "Ereignisse",
    category: "Logik",
    order: 41,
    links: [],
    body: `# Ereignisse

Jeder Blueprint beginnt mit mindestens einem Ereignis.

| Ereignis | Wann |
|---|---|
| Spieler betritt die Welt | Beim Einloggen |
| Spieler stirbt / Kreatur stirbt | Beim Tod |
| Block abgebaut / platziert | Durch einen Spieler |
| Rechtsklick auf Block / mit Item | Beim Benutzen |
| Chatnachricht | Wenn jemand schreibt – \`{message}\` ist der Text |
| Alle X Sekunden | Regelmäßig |
| Block-Tick | Bei Blöcken mit Tick-Logik |

> 💡 Plugins können eigene Ereignisse mitbringen, z. B. „Quest geschafft“.`,
  },
  {
    id: "werte",
    title: "Werte & Variablen",
    category: "Logik",
    order: 42,
    links: [],
    body: `# Werte & Variablen

## Werte

Werte-Knoten haben keinen Ablauf-Pin, sondern liefern etwas: Spielerleben, Tageszeit, Zufallszahl, „Hat Item?“, „Text enthält?“ … Verbinde sie mit einem Pin eines anderen Knotens.

## Texte mit Platzhaltern

In Texten kannst du einsetzen:

| Platzhalter | Ergebnis |
|---|---|
| \`{player}\` | Name des Spielers |
| \`{message}\` | Chatnachricht oder Ereignis-Text |
| \`{var:punkte}\` | Wert einer Variable |

## Variablen

Im Bereich **Variablen** legst du Zahlen, Texte oder Ja/Nein an – pro Spieler oder für die ganze Welt. Sie bleiben gespeichert, auch nach einem Neustart.`,
  },
  {
    id: "oberflaechen",
    title: "Oberflächen",
    category: "Logik",
    order: 43,
    links: ["create/Oberfläche"],
    body: `# Oberflächen

Eigene Fenster mit Slots, Fortschrittsbalken, Energieanzeige, Texten und Knöpfen. Ziehe Elemente aus der Leiste auf die Fläche.

- Maschinen und Akkus können eine eigene Oberfläche bekommen.
- Knöpfe lösen Blueprints aus.
- Balken zeigen Fortschritt, Strom oder Variablen.`,
  },
  {
    id: "dimensionen",
    title: "Dimensionen",
    category: "Welt",
    order: 50,
    links: ["create/Oberwelt", "create/Nether", "create/End", "create/Schwebende Inseln", "create/Höhlenwelt", "create/Zerklüftet", "create/Flachland", "create/Leere", "dimension/Oberfläche", "dimension/Darunter", "dimension/Gestein", "dimension/Tiefes Gestein", "dimension/Flüssigkeit", "dimension/Meeresspiegel", "dimension/Biome", "dimension/Biomgröße", "dimension/Himmel", "dimension/Himmelsfarbe", "dimension/Nebelfarbe", "dimension/Wasserfarbe", "dimension/Grasfarbe", "dimension/Laubfarbe", "dimension/Grundhelligkeit", "dimension/Tageszeit", "dimension/Wetter", "dimension/Rahmen-Block", "dimension/Anzünden mit", "dimension/Farbe der Portalfläche", "dimension/Landeplatz", "dimension/Block für die Plattform"],
    body: `# Dimensionen

Eine Dimension ist eine eigene Welt – mit eigenem Gelände, Himmel und Portal.

## Gelände

| Feld | Bedeutung |
|---|---|
| Oberfläche / Darunter | Oberste Schicht (z. B. Gras) und die Schicht darunter (z. B. Erde). |
| Gestein / Tiefes Gestein | Füllung der Welt, unten z. B. Tiefenschiefer. |
| Flüssigkeit & Meeresspiegel | Meere aus Wasser, Lava oder nichts. |
| Biome & Biomgröße | Welche Biome vorkommen und wie groß sie sind. |

## Himmel & Licht

**Himmel** wählt Oberwelt-, Nether- oder End-Himmel, dazu Farben für Himmel, Nebel, Wasser, Gras und Laub. **Grundhelligkeit** hellt auch Höhlen auf, **Tageszeit** kann feststehen.

## Portal

**Rahmen-Block** und **Anzünden mit** bestimmen, wie das Portal gebaut wird. **Landeplatz** legt fest, wo man ankommt – auf Wunsch mit Plattform.

> ⚠ Wer den Rahmen-Block ändert, muss bestehende Portale neu bauen.`,
  },
  {
    id: "strukturen",
    title: "Strukturen",
    category: "Welt",
    order: 51,
    links: ["create/Eigene Struktur", "structure/Platzierung", "structure/Anpassung ans Gelände"],
    body: `# Strukturen

Baue im Spiel etwas mit dem **Strukturblock** und lass es in der Welt verteilen – wie Dörfer oder Tempel.

1. Struktur anlegen, Testen starten.
2. Im Spiel den Strukturblock benutzen und speichern.
3. Unter **Platzierung** wählen, wo und wie oft sie erscheint.

**Anpassung ans Gelände** entscheidet, ob die Struktur auf dem Boden steht, im Boden versinkt oder schwebt.`,
  },
  {
    id: "texturen",
    title: "Texturen",
    category: "Mod",
    order: 60,
    links: [],
    body: `# Texturen

Der Bereich **Texturen** ist ein Malprogramm für Pixel-Texturen (16×16 und größer).

- Ebenen, Formen, Füllen, Farbpipette und Spiegeln
- Animationen mit mehreren Bildern
- Fertige Texturen weist du Blöcken (auch jeder Seite einzeln) und Items zu

> 💡 Rechtsklick in der Bibliothek → **Kopie bearbeiten**, um eine Minecraft-Textur als Vorlage zu nehmen.`,
  },
  {
    id: "sprachen",
    title: "Sprachen",
    category: "Mod",
    order: 61,
    links: [],
    body: `# Sprachen

Englisch ist die Grundsprache. Jede weitere Sprache – auch Deutsch – fügst du im Bereich **Sprachen** hinzu und übersetzt dort alle Namen und Texte.

- Fehlende Übersetzungen sind markiert.
- Ohne Übersetzung zeigt Minecraft den englischen Text.
- Auch Kreativ-Tabs und Plugin-Texte erscheinen hier.`,
  },
  {
    id: "kreativ-tabs",
    title: "Kreativ-Tabs",
    category: "Mod",
    order: 62,
    links: ["block/Kreativ-Tab", "item/Kreativ-Tab", "modsettings/Symbol"],
    body: `# Kreativ-Tabs

Jede Mod hat einen **Haupt-Tab** im Kreativ-Inventar. Unter **Mod-Einstellungen → Weitere Kreativ-Tabs** legst du zusätzliche Tabs mit Name und Symbol an.

Bei jedem Block und Item wählst du im Feld **Kreativ-Tab**, wo es erscheint:

- im Haupt-Tab,
- in einem deiner Tabs,
- oder **nicht im Kreativ-Inventar** (z. B. für technische Blöcke).

> 💡 Ein Tab ohne Inhalte erscheint im Spiel nicht. Die Namen übersetzt du im Bereich [[sprachen]].`,
  },
  {
    id: "mod-einstellungen",
    title: "Mod-Einstellungen",
    category: "Mod",
    order: 63,
    links: ["modsettings/Name", "modsettings/Mod-ID", "modsettings/Version", "modsettings/Autor(en)", "modsettings/Beschreibung", "modsettings/Lizenz", "modsettings/Loader"],
    body: `# Mod-Einstellungen

Hier stehen die Angaben, die in der Mod-Liste von Minecraft erscheinen: Name, Version, Autoren, Beschreibung, Lizenz und Symbol. Dazu der Haupt-Kreativ-Tab und [[kreativ-tabs|weitere Tabs]].

> 💡 Erhöhe die **Version**, bevor du eine neue Fassung veröffentlichst – so erkennen Spieler das Update.`,
  },
  {
    id: "testen",
    title: "Testen & Hot Reload",
    category: "Werkzeuge",
    order: 70,
    links: [],
    body: `# Testen & Hot Reload

Oben neben **▶** wählst du, wie gestartet wird:

| Start | Wofür |
|---|---|
| Client · Hauptmenü | Normales Minecraft mit deiner Mod |
| Client · direkt in eine Welt | Lädt sofort die Testwelt |
| Dedizierter Server | Prüft, ob die Mod auf Servern läuft |
| Datagen | Erzeugt Daten-Dateien neu |

## Hot Reload

Während Minecraft läuft, übernimmt **Neu laden** Texturen, Rezepte und viele Blueprint-Änderungen ohne Neustart. Größere Änderungen (neue Blöcke) brauchen **Strg R**.

> 💡 Fehler stehen unten in der Konsole unter **Probleme** – ein Klick springt zur Stelle.`,
  },
  {
    id: "export",
    title: "Export & Veröffentlichen",
    category: "Werkzeuge",
    order: 71,
    links: [],
    body: `# Export & Veröffentlichen

Im Bereich **Export** baust du die fertige \`.jar\`-Datei. Die kannst du weitergeben, in den \`mods\`-Ordner legen oder hochladen:

- im **Workshop** von Anvil Studio,
- auf Modrinth (mit dem Plugin „Modrinth-Export“),
- oder auf CurseForge.

> ⚠ Spieler brauchen dieselbe Minecraft- und NeoForge-Version wie im Projekt eingestellt.`,
  },
  {
    id: "suchen-ersetzen",
    title: "Suchen & Ersetzen",
    category: "Werkzeuge",
    order: 72,
    links: [],
    body: `# Suchen & Ersetzen

**Strg Umschalt F** durchsucht das ganze Projekt – Namen, Rezepte, Blueprints, Übersetzungen und Plugin-Einträge.

- Vor dem Ersetzen siehst du jeden Treffer: alt durchgestrichen, neu grün.
- Einzelne Treffer abwählen, ein Klick springt zur Stelle.
- Mit **IDs (benennt um)** werden Inhalte umbenannt; Rezepte, Drops, Blueprints, Übersetzungen und Texturen ziehen mit.

> ⚠ Welten, in denen der alte Block schon steht, verlieren ihn nach dem Umbenennen. Rückgängig mit **Strg Z**.`,
  },
  {
    id: "mehrere-bearbeiten",
    title: "Mehrere bearbeiten",
    category: "Werkzeuge",
    order: 73,
    links: [],
    body: `# Mehrere bearbeiten

Im Projekt-Baum mit **Strg-Klick** einzelne, mit **Umschalt-Klick** mehrere Blöcke oder Items auswählen. Rechts erscheint ein gemeinsames Formular:

- Gleiche Werte stehen normal da, unterschiedliche als *verschieden*.
- Übernommen wird nur, was du anfasst (grüner Punkt).
- Alle auf einmal duplizieren oder löschen.

**Esc** hebt die Auswahl auf.`,
  },
  {
    id: "plugins",
    title: "Plugins",
    category: "Werkzeuge",
    order: 74,
    links: [],
    body: `# Plugins

Plugins erweitern Anvil Studio um neue Blueprint-Knoten, Fähigkeiten, Editoren, Befehle und Export-Schritte.

- Installieren: **Bauen → Plugins verwalten** oder eine \`.anvilplugin\`-Datei ins Fenster ziehen.
- Vor dem Installieren siehst du, was ein Plugin darf.
- Skripte laufen abgeschottet – ohne Internet (außer angemeldeten Adressen) und ohne Dateien außerhalb des Projekts.

> ⚠ Installiere nur Plugins aus Quellen, denen du vertraust – ihr Code landet in deiner Mod.`,
  },
  {
    id: "workshop",
    title: "Workshop",
    category: "Werkzeuge",
    order: 75,
    links: [],
    body: `# Workshop

Im Workshop teilst du fertige Mods mit anderen und lädst Mods anderer herunter. Für das Hochladen brauchst du ein Minecraft- oder Xbox-Konto.

- Neue Uploads werden von einem Admin geprüft.
- Abonnierte Mods bekommen Updates automatisch.
- Mit **Melden** weist du auf Probleme hin.`,
  },
];
