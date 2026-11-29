import type { DocPageDef } from "../pages";

export const INHALTE: DocPageDef[] = [
  {
    id: "bloecke",
    title: "Blöcke",
    category: "Inhalte",
    order: 10,
    links: ["create/Block", "block/Name (Englisch)", "block/ID", "block/Vollständige ID", "block/Kreativ-Tab", "block/Material & Klang", "block/Leuchtkraft"],
    body: `# Blöcke

Ein Block ist alles, was man in der Welt platzieren kann – vom einfachen Baublock über Erze bis zur Maschine mit Strom. Jeder Block beginnt leer und bekommt sein Verhalten über [[faehigkeiten|Fähigkeiten]].

## Einen Block anlegen

:::steps
**Projekt-Baum → +** – oder {{Strg N}}, dann „Block“.
**Namen eingeben** – die ID wird automatisch vorgeschlagen.
**Textur malen** – rechts im Editor oder im Bereich [[texturen|Texturen]].
**Speichern** – {{Strg S}} erzeugt den Code.
:::

## Die Tabs im Block-Editor

| Tab | Inhalt |
|---|---|
| Allgemein | Name, ID, Kreativ-Tab, Material & Klang, Leuchtkraft |
| Abbau & Erz | Härte, Explosionsresistenz, Werkzeug, Drops, Erz-Verteilung – siehe [[bloecke-abbauen]] und [[erze]] |
| Fähigkeiten | Inventar, Strom, Tick-Logik, Redstone, Zustände … – siehe [[faehigkeiten]] |
| 3D-Form | Eigenes Modell aus Quadern – siehe [[modelle]] |
| Formen | Treppe, Stufe, Mauer, Zaun, Knopf, Druckplatte – siehe [[formen]] |
| Rezept | Wie man den Block herstellt – siehe [[rezepte]] |

## Allgemein

| Feld | Bedeutung |
|---|---|
| Name (Englisch) | Wird im Spiel angezeigt. Weitere Sprachen – auch Deutsch – pflegst du unter [[sprachen|Sprachen]]. |
| ID | Interner Name, nur Kleinbuchstaben, Ziffern und _. |
| Vollständige ID | Mod-ID und ID zusammen, z. B. \`rubinwerk:ruby_block\` – so heißt der Block in Befehlen wie \`/give\`. |
| Kreativ-Tab | Wo der Block im Kreativ-Inventar erscheint – siehe [[kreativ-tabs]]. |
| Material & Klang | Geräusche beim Laufen und Abbauen, Partikel und ob der Block brennt. |
| Leuchtkraft | 0 bis 15. Fackel 14, Glowstone 15. |

> [!warn] Wer die **ID** eines Blocks ändert, benennt seine Dateien um. In bestehenden Welten verschwindet der alte Block. Zum Umbenennen mit allen Verweisen gibt es [[suchen-ersetzen]].

## Textur

Unter **Textur** malst du direkt im Block-Editor. Jede Seite einzeln (oben, unten, Seiten, vorne …) stellst du dort ebenfalls ein. Fertige Texturen aus der Bibliothek wählst du mit **Textur aus der Bibliothek**.

## Rechts: Vorschau und „Verwendet in“

Die 3D-Vorschau zeigt den Block so, wie er im Spiel aussieht. Darunter listet **Verwendet in**, welche Blueprints, Rezepte oder Welten den Block benutzen – ein Klick öffnet die Stelle.

Siehe auch: [[bloecke-abbauen]] · [[faehigkeiten]] · [[texturen]]`,
  },
  {
    id: "bloecke-abbauen",
    title: "Abbauen & Drops",
    category: "Inhalte",
    order: 11,
    links: ["block/Härte", "block/Explosionsresistenz", "block/Abbauen mit", "block/Mindestens"],
    body: `# Abbauen & Drops

Im Tab **Abbau & Erz** legst du fest, wie schwer ein Block abzubauen ist und was er dabei fallen lässt.

## Härte und Explosionsresistenz

| Block | Härte | Explosion | Werkzeug |
|---|---|---|---|
| Erde | 0,5 | 0,5 | Schaufel |
| Holz | 2 | 3 | Axt |
| Stein | 1,5 | 6 | Spitzhacke · Holz |
| Eisenerz | 3 | 3 | Spitzhacke · Stein |
| Diamanterz | 3 | 3 | Spitzhacke · Eisen |
| Obsidian | 50 | 1200 | Spitzhacke · Diamant |

- **Härte** bestimmt, wie lange das Abbauen dauert. **−1** macht den Block unzerstörbar (wie Grundgestein).
- **Explosionsresistenz** schützt vor Creepern und TNT. Ab etwa 1200 übersteht der Block jede normale Explosion.

## Werkzeug und Mindeststufe

**Abbauen mit** legt fest, welches Werkzeug den Block schneller abbaut: Spitzhacke, Axt, Schaufel, Hacke oder keins. **Mindestens** bestimmt die Werkzeugstufe, ab der der Block etwas fallen lässt.

> [!warn] Ist eine Mindeststufe gesetzt, droppt der Block mit einem schwächeren Werkzeug **nichts** – genau wie Eisenerz mit einer Holzspitzhacke.

> [!info] Anvil Studio trägt deine Blöcke automatisch in die passenden Minecraft-Tags ein (z. B. „mit Spitzhacke abbaubar“, „braucht Eisenwerkzeug“). Im Bereich [[tags|Tags]] siehst du das.

## Was der Block fallen lässt

Normale Blöcke droppen sich selbst. Bei Erzen stellst du unter **Lässt fallen** ein anderes Item ein, dazu Anzahl und Erfahrung – siehe [[erze]]. Für Kreaturen gibt es eigene Drops unter [[kreaturen]].`,
  },
  {
    id: "erze",
    title: "Erze",
    category: "Inhalte",
    order: 12,
    links: ["block/Lässt fallen", "block/Anzahl min.", "block/Anzahl max.", "block/Erfahrung min.", "block/Erfahrung max.", "block/Dimension", "block/Tiefenschiefer-Variante", "block/Adergröße", "block/Adern pro Chunk", "block/Höhe von (Y)", "block/Höhe bis (Y)"],
    body: `# Erze

Jeder normale Block kann ein Erz werden. Schalte im Tab **Abbau & Erz** den Schalter **Erz** ein – dann wird der Block beim Erzeugen neuer Chunks in der Welt verteilt.

![Erz-Höhen im Vergleich](app:/docs/img/erz-hoehen.svg){medium left}

## Verteilung

| Feld | Bedeutung | Vergleich |
|---|---|---|
| Dimension | Oberwelt, Nether oder Ende | – |
| Höhe von / bis (Y) | Zwischen welchen Höhen das Erz vorkommt | Diamant −64 bis 16 |
| Adergröße | Wie viele Blöcke eine Ader hat | Diamant 8 · Eisen 9 · Kohle 17 |
| Adern pro Chunk | Wie oft es vorkommt | Diamant 7 · Eisen 10 |
| Tiefenschiefer-Variante | Eigene Variante in Tiefenschiefer (unter Y 0) | wie Tiefenschiefer-Diamanterz |

## Was es fallen lässt

| Feld | Bedeutung |
|---|---|
| Lässt fallen | Item, z. B. dein Rubin. Leer = der Erzblock selbst. |
| Anzahl min. / max. | Wie viele Items. Glück erhöht zusätzlich. |
| Erfahrung min. / max. | Erfahrungspunkte beim Abbauen. Diamant 3–7. |

Mit **Behutsamkeit** droppt immer der Erzblock selbst.

> [!warn] Erze erscheinen nur in **neu erzeugten** Chunks. Zum Testen am besten eine neue Welt anlegen oder weit weg fliegen.

> [!example] Ein Rubin-Erz wie Diamant: Höhe −64 bis 16, Adergröße 6, Adern pro Chunk 4, lässt 1 Rubin fallen, Erfahrung 3–7, Abbauen mit Spitzhacke, mindestens Eisen.

> [!info] Erze sind immer volle Würfel – eine eigene 3D-Form ist für Erze nicht möglich.`,
  },
  {
    id: "faehigkeiten",
    title: "Fähigkeiten",
    category: "Inhalte",
    order: 13,
    links: ["block/Fähigkeiten", "block/Wann"],
    body: `# Fähigkeiten

Fähigkeiten geben einem Block Verhalten. Du findest sie im Tab **Fähigkeiten** und kannst beliebig viele kombinieren – ein Solarpanel ist zum Beispiel Energiespeicher + Tick-Logik + An/Aus-Zustand.

## Alle Fähigkeiten

| Gruppe | Fähigkeit | Was sie macht | Mehr |
|---|---|---|---|
| Speichern | Inventar | Slots für Items, wie eine Truhe | [[inventar]] |
| Speichern | Energiespeicher | Strom (FE) speichern – auch mit anderen Mods | [[strom]] |
| Verhalten | Tick-Logik | Ein Blueprint läuft regelmäßig für jeden Block | [[block-logik]] |
| Verhalten | Redstone | Auf Redstone reagieren oder ein Signal senden | [[zustaende]] |
| Verhalten | Rezepte verarbeiten | Wie Ofen oder Presse: Eingang → Ausgang | [[maschinen]] |
| Verhalten | Oberfläche | Eigenes Fenster beim Rechtsklick | [[oberflaechen]] |
| Aussehen | Ausrichtung | Vorderseite zeigt beim Setzen zum Spieler | [[zustaende]] |
| Aussehen | An/Aus-Zustand | Eigene Textur, wenn der Block an ist | [[zustaende]] |
| Aussehen | Leuchten | Immer oder nur im Zustand „an“ | [[zustaende]] |
| Aussehen | Verbindet sich | Form wie ein Kabel – verbindet sich mit Nachbarn | [[strom]] |
| Aussehen | Formen | Treppe, Stufe, Mauer … aus demselben Material | [[formen]] |
| Welt | Erz-Vorkommen | Erscheint unter der Erde in neuen Chunks | [[erze]] |

## Fähigkeit hinzufügen

:::steps
**Tab „Fähigkeiten“ öffnen** – im Block-Editor.
**„Fähigkeit hinzufügen“** – aus der Liste wählen.
**Einstellen** – ein Klick auf die Fähigkeit klappt ihre Einstellungen auf.
:::

> [!tip] Fertige Kombinationen zum Anschauen findest du im Erstellen-Menü unter **Beispiele**: Generator, Solarpanel, Akku, Kabel, Elektrische Maschine, Lager-Truhe und Lampe.

> [!info] Plugins können weitere Fähigkeiten mitbringen – siehe [[plugins]].`,
  },
  {
    id: "inventar",
    title: "Inventar & Truhen",
    category: "Inhalte",
    order: 14,
    links: ["block/Slots", "block/Seiten"],
    body: `# Inventar & Truhen

Mit der Fähigkeit **Inventar** bekommt ein Block Slots für Items – wie eine Truhe.

## Einstellungen

| Feld | Bedeutung |
|---|---|
| Slots | Anzahl der Plätze. Truhe 27, Doppeltruhe 54. |
| Seiten | Von welchen Seiten Trichter und Rohre Items hinein- oder herausholen dürfen. |
| Oberfläche | Welches Fenster beim Rechtsklick öffnet – siehe [[oberflaechen]]. |

> [!info] Was im Inventar liegt, bleibt beim Neustart erhalten. Wird der Block abgebaut, fallen die Items heraus.

## Im Blueprint benutzen

Mit [[block-logik|Block-Logik]] liest und verändert ein Blueprint die Slots: **Item aus Slot nehmen**, **Item in Slot legen**, **Anzahl im Slot**, **Item im Slot** und **Brennwert im Slot**.

> [!example] Eine „Geschenk-Truhe“: Tick-Logik alle 1200 Ticks (eine Minute) → **Item in Slot legen** Slot 0, 1 Diamant. Wer die Truhe öffnet, findet regelmäßig ein Geschenk.`,
  },
  {
    id: "zustaende",
    title: "Leuchten, Zustände & Redstone",
    category: "Inhalte",
    order: 15,
    links: ["block/Richtungen", "block/Verbindet sich mit"],
    body: `# Leuchten, Zustände & Redstone

## An/Aus-Zustand

Der Block hat zwei Zustände: **aus** und **an**. Für „an“ malst du nach dem Speichern eine eigene Textur. Umgeschaltet wird per Blueprint (**An/Aus setzen**) oder automatisch durch Redstone bzw. eine laufende Maschine.

## Leuchten

| Wann | Verhalten |
|---|---|
| Immer | Leuchtet dauerhaft mit der eingestellten Leuchtkraft. |
| Nur wenn an | Leuchtet nur im Zustand „an“ – z. B. eine Lampe mit Redstone. |

Leuchtkraft geht von 0 bis 15. Fackel 14, Glowstone 15.

## Ausrichtung

Mit **Ausrichtung** zeigt die Vorderseite beim Platzieren zum Spieler – wie bei einem Ofen. **Richtungen** legt fest, ob nur waagerecht (4 Richtungen) oder auch nach oben/unten gedreht wird.

## Redstone

- **Reagieren**: Der Block schaltet sich bei Redstone-Strom ein. Im Blueprint gibt es dazu das Ereignis **Redstone geändert** und den Wert **Redstone-Stärke**.
- **Senden**: Mit **Redstone-Signal senden** gibt der Block selbst ein Signal ab – z. B. wenn ein Akku voll ist.

> [!example] Lampe: An/Aus-Zustand + Leuchten „nur wenn an“ + Redstone „reagieren“. Fertig als Beispiel „Lampe“ im Erstellen-Menü.`,
  },
  {
    id: "strom",
    title: "Strom (FE)",
    category: "Inhalte",
    order: 16,
    links: ["block/Speicher (FE)", "block/Erzeugt (FE pro Tick)", "block/Aufnahme (FE pro Tick)", "block/Puffer (FE)", "block/Energiequelle"],
    body: `# Strom (FE)

Strom wird in **FE** (Forge Energy) gemessen. Damit funktionieren deine Blöcke mit fast allen Tech-Mods – Kabel aus Mekanism oder Thermal können deinen Akku laden.

## Bausteine

| Baustein | Fähigkeiten | Beispiel im Erstellen-Menü |
|---|---|---|
| Generator | Energiespeicher (erzeugt FE) + Tick-Logik | Generator, Solarpanel |
| Akku | Energiespeicher (speichert und gibt ab) | Akku / Batteriezelle |
| Kabel | Energiespeicher + Verbindet sich | Kabel |
| Verbraucher | Energiespeicher + Rezepte verarbeiten | Elektrische Maschine |

## Werte

| Feld | Bedeutung | Richtwert |
|---|---|---|
| Speicher (FE) | Wie viel Strom der Block fasst | Akku 100 000 |
| Erzeugt (FE pro Tick) | Erzeugung pro Tick | Generator 40, Solar 10 |
| Aufnahme (FE pro Tick) | Wie viel pro Tick hinein/heraus fließen darf | 200–1000 |
| Energiequelle | Wodurch ein Generator Strom erzeugt: Brennstoff, Sonne, Redstone oder immer | – |

> [!tip] 20 Ticks sind eine Sekunde. 100 FE pro Tick sind also 2 000 FE pro Sekunde.

## Strom per Blueprint

In [[block-logik|Block-Logik]] gibt es **Strom erzeugen**, **Strom verbrauchen** (mit „Genug Strom“ / „Zu wenig“), **Strom an Nachbarn abgeben** sowie die Werte **Gespeicherter Strom** und **Strom-Speichergröße**.

> [!example] Solarpanel: Tick-Logik → **Ist Tag?** und **Himmel sichtbar?** → **Strom erzeugen** 10 → **Strom an Nachbarn abgeben**. Im Erstellen-Menü unter Beispiele → Solarpanel.

Siehe auch: [[maschinen]]`,
  },
  {
    id: "maschinen",
    title: "Maschinen & Verarbeitung",
    category: "Inhalte",
    order: 17,
    links: ["block/Verbrauch beim Arbeiten (FE pro Tick)", "block/Dauer (Sekunden)", "block/Eingabe-Anzahl", "block/Ergebnis-Anzahl", "block/Oberfläche"],
    body: `# Maschinen & Verarbeitung

Mit der Fähigkeit **Rezepte verarbeiten** wird ein Block zur Maschine: Items kommen hinein, nach einer Weile kommt etwas anderes heraus – wie bei einem Ofen oder einer Presse.

## Maschinen-Rezepte

| Feld | Bedeutung |
|---|---|
| Eingabe + Eingabe-Anzahl | Welches Item und wie viele pro Durchgang |
| Ergebnis + Ergebnis-Anzahl | Was entsteht |
| Dauer (Sekunden) | Wie lange ein Durchgang dauert |
| Energiequelle | **Brennstoff** (wie ein Ofen, mit Brennstoff-Slot) oder **Strom** (FE) |
| Verbrauch beim Arbeiten | Bei Strom: FE pro Tick, solange gearbeitet wird |

:::steps
**Block anlegen** und die Fähigkeit **Rezepte verarbeiten** hinzufügen.
**Rezept eintragen** – z. B. 1 Bruchstein → 1 Kies in 4 Sekunden.
**Oberfläche wählen** – die Ofen-Oberfläche oder eine eigene aus [[oberflaechen]].
**Speichern und testen.**
:::

> [!tip] Für eine elektrische Maschine zusätzlich **Energiespeicher** hinzufügen und die Energiequelle auf „Strom“ stellen. Fertig zum Anschauen: Beispiel „Elektrische Maschine“.

> [!info] Während die Maschine arbeitet, ist sie automatisch im Zustand „an“. Mit [[zustaende|An/Aus-Zustand]] bekommt sie dann eine leuchtende Textur.`,
  },
  {
    id: "formen",
    title: "Formen: Treppen, Stufen & Co.",
    category: "Inhalte",
    order: 18,
    links: [],
    body: `# Formen: Treppen, Stufen & Co.

Aus einem Block entstehen auf Wunsch weitere Formen – mit derselben Textur. Wähle sie im Tab **Formen** oder über die Fähigkeit **Formen**.

| Form | ID-Beispiel | Rezept |
|---|---|---|
| Treppe | \`ruby_block_stairs\` | 6 Blöcke → 4 Treppen |
| Stufe | \`ruby_block_slab\` | 3 Blöcke → 6 Stufen |
| Mauer | \`ruby_block_wall\` | 6 Blöcke → 6 Mauern |
| Zaun | \`ruby_block_fence\` | 4 Blöcke + 2 Stöcke → 3 Zäune |
| Knopf | \`ruby_block_button\` | 1 Block → 1 Knopf |
| Druckplatte | \`ruby_block_pressure_plate\` | 2 Blöcke → 1 Platte |

Die Rezepte werden automatisch angelegt, ebenso die Namen in allen Sprachen („Ruby Block Stairs“).

> [!tip] Eine Stufe oder Platte geht über die fertigen Formen schneller als über ein eigenes [[modelle|3D-Modell]].`,
  },
  {
    id: "modelle",
    title: "Eigene 3D-Modelle",
    category: "Inhalte",
    order: 19,
    links: [],
    body: `# Eigene 3D-Modelle

Im Tab **3D-Form** baust du einen Block aus Quadern statt eines vollen Würfels – für Tische, Säulen, Laternen und alles, was kein voller Block ist.

:::steps
**„3D-Modell erstellen“** im Tab 3D-Form.
**Quader hinzufügen** – Größe und Position in Pixeln (0–16 pro Achse).
**Texturen pro Seite** – jeder Quader bekommt eigene Texturen.
**„Dreht sich zum Spieler“** einschalten, wenn die Vorderseite zum Spieler zeigen soll.
:::

> [!info] Eigene 3D-Formen gibt es für normale Blöcke. Truhen, Lampen, Werkbänke, Maschinen und Erze sind immer volle Würfel.

Mit **Zurück zum Würfel** wird der Block wieder ein normaler Würfel.`,
  },
  {
    id: "rezepte",
    title: "Rezepte",
    category: "Inhalte",
    order: 20,
    links: ["block/Anzahl", "block/Erfahrung", "item/Anzahl", "item/Erfahrung", "item/Dauer (Sekunden)"],
    body: `# Rezepte

Im Tab **Rezept** legst du fest, wie Spieler einen Block oder ein Item herstellen.

## Rezeptarten

| Rezeptart | Wie | Zusätzliche Felder |
|---|---|---|
| Werkbank | 3 × 3-Raster mit fester Form | Anzahl |
| Werkbank ohne Form | Zutaten in beliebiger Anordnung | Anzahl |
| Ofen | Ein Item schmelzen | Erfahrung, Dauer |
| Schmelzofen | Wie Ofen, doppelt so schnell (Erze, Metall) | Erfahrung, Dauer |
| Räucherofen | Wie Ofen, für Essen | Erfahrung, Dauer |
| Lagerfeuer | Essen braten | Dauer |
| Steinsäge | Ein Item → Ergebnis | Anzahl |
| Schmiedetisch | Vorlage + Item + Material | – |

:::steps
**Rezeptart wählen.**
**Zutaten eintragen** – in die Felder klicken und Item suchen, auch Items anderer Mods.
**Anzahl einstellen** – wie viele Items entstehen.
:::

> [!tip] Ofen-Standard: 10 Sekunden, Erfahrung 0,7 (wie Eisen). Der Schmelzofen braucht automatisch nur die Hälfte.

> [!info] Rezepte werden beim **Neu laden** im laufenden Spiel übernommen – ohne Neustart.`,
  },
  {
    id: "items",
    title: "Items",
    category: "Inhalte",
    order: 30,
    links: ["create/Item", "item/Name (Englisch)", "item/ID", "item/Vollständige ID", "item/Kreativ-Tab", "item/Seltenheit", "item/Stapelgröße", "item/Fähigkeiten"],
    body: `# Items

Items sind alles, was man im Inventar hat, aber nicht platzieren kann – Rohstoffe, Werkzeuge, Waffen, Rüstung und Essen. Jedes Item beginnt leer; über **Fähigkeiten** wird es zu Werkzeug, Rüstung oder Essen.

## Allgemein

| Feld | Bedeutung |
|---|---|
| Name (Englisch) | Name im Spiel. Übersetzungen unter [[sprachen]]. |
| Stapelgröße | 64, 16 oder 1 (nicht stapelbar). |
| Seltenheit | Farbe des Namens: Gewöhnlich (weiß), Ungewöhnlich (gelb), Selten (türkis), Episch (lila). |
| Kreativ-Tab | Wo das Item erscheint – [[kreativ-tabs]]. |

## Fähigkeiten

| Fähigkeit | Was sie macht | Mehr |
|---|---|---|
| Essbar | Hunger und Sättigung | [[essen]] |
| Werkzeug / Waffe | Schaden, Abbau, Haltbarkeit | [[werkzeuge]] |
| Rüstung | Schutz, Rüstungs-Set | [[ruestung]] |

> [!info] Werkzeug und Rüstung schließen sich gegenseitig aus. Eigene Wirkungen – etwa „Rechtsklick schießt Feuer“ – baust du mit [[blueprints|Blueprints]] und dem Ereignis **Rechtsklick mit Item**.

## Textur

Items haben eine flache 16 × 16-Textur. Male sie rechts im Editor oder wähle eine aus der Bibliothek.

> [!example] Ein „Feuerstab“: Item mit Stapelgröße 1 + Blueprint „Rechtsklick mit Item“ → **Partikel** + **Explosion** an der Blickrichtung. Fertige Vorlage: Blueprint-Vorlage „Feuerstab“.`,
  },
  {
    id: "essen",
    title: "Essen",
    category: "Inhalte",
    order: 31,
    links: ["item/Hunger", "item/Sättigung"],
    body: `# Essen

Mit der Fähigkeit **Essbar** wird ein Item zu Nahrung.

| Feld | Bedeutung | Vergleich |
|---|---|---|
| Hunger | Wie viel die Hungerleiste füllt (2 = eine Keule) | Brot 5 · Steak 8 · Goldene Karotte 6 |
| Sättigung | Wie lange der Hunger gestillt bleibt | Keks 0,1 · Brot 0,6 · Steak 0,8 |

> [!tip] Effekte beim Essen (z. B. Regeneration) baust du mit einem Blueprint: Ereignis **Item benutzt/gegessen** → **Trankeffekt geben**.

> [!example] „Rubin-Apfel“: Hunger 4, Sättigung 1,2 + Blueprint: Item benutzt/gegessen → Trankeffekt „Absorption“ 30 Sekunden.`,
  },
  {
    id: "werkzeuge",
    title: "Werkzeuge & Waffen",
    category: "Inhalte",
    order: 32,
    links: ["item/Art", "item/Werkzeugstufe", "item/Haltbarkeit", "item/Angriffsschaden", "item/Angriffstempo", "item/Abbautempo", "item/Verzauberbarkeit", "item/Reparieren am Amboss mit"],
    body: `# Werkzeuge & Waffen

Mit der Fähigkeit **Werkzeug / Waffe** wird ein Item zu Schwert, Spitzhacke, Axt, Schaufel oder Hacke. Die Werte entsprechen dem, was Minecraft im Tooltip anzeigt.

## Werte

| Feld | Bedeutung | Eisen | Diamant |
|---|---|---|---|
| Art | Schwert, Spitzhacke, Axt, Schaufel, Hacke | – | – |
| Werkzeugstufe | Setzt alle Werte wie bei Vanilla | Eisen | Diamant |
| Angriffsschaden | Schaden pro Treffer (Herzen × 2) | Schwert 6 | Schwert 7 |
| Angriffstempo | Schläge pro Sekunde | Schwert 1,6 | Schwert 1,6 |
| Haltbarkeit | Benutzungen bis zum Kaputtgehen | 250 | 1561 |
| Abbautempo | Wie schnell passende Blöcke abgebaut werden | 6 | 8 |
| Verzauberbarkeit | Höher = bessere Verzauberungen | 14 | 10 |

**Werkzeugstufe** bestimmt außerdem, was abgebaut werden kann: Holz < Stein < Eisen < Diamant < Netherit.

## Reparieren

**Reparieren am Amboss mit** – welches Item die Haltbarkeit am Amboss wiederherstellt, z. B. dein Rubin.

> [!tip] Erst die **Werkzeugstufe** wählen – sie setzt alle Werte auf sinnvolle Vanilla-Werte. Danach einzelne Werte anpassen.`,
  },
  {
    id: "ruestung",
    title: "Rüstung",
    category: "Inhalte",
    order: 33,
    links: ["item/Teil", "item/Material", "item/Vorlage", "item/Härte", "item/Rückstoßresistenz", "item/Haltbarkeits-Faktor"],
    body: `# Rüstung

Mit der Fähigkeit **Rüstung** wird ein Item zu Helm, Brustpanzer, Hose oder Stiefeln.

| Feld | Bedeutung | Vergleich |
|---|---|---|
| Teil | Helm, Brustpanzer, Hose, Stiefel | – |
| Material | ID des Rüstungsmaterials, z. B. \`ruby\`. Teile mit gleichem Material bilden ein Set. | – |
| Vorlage | Startwerte wie Eisen, Diamant oder Netherit | – |
| Härte | Rüstungshärte – mindert starke Treffer | Diamant 2 · Netherit 3 |
| Rückstoßresistenz | 0 bis 1 | Netherit 0,1 pro Teil |
| Haltbarkeits-Faktor | Multipliziert die Haltbarkeit jedes Teils | Eisen 15 · Diamant 33 |

:::steps
**Item anlegen** und die Fähigkeit **Rüstung** hinzufügen.
**Teil und Material wählen** – für ein Set alle vier Teile mit demselben Material anlegen.
**Texturen** – das Item-Symbol und die Textur am Körper malen.
:::

> [!info] Rüstung braucht zwei Texturen: das Symbol im Inventar und die Textur, die der Spieler trägt. Anvil Studio legt für die Körper-Textur eine Vorlage an.`,
  },
  {
    id: "kreaturen",
    title: "Kreaturen",
    category: "Inhalte",
    order: 40,
    links: ["create/Kuh", "create/Schwein", "create/Huhn", "create/Zombie", "create/Spinne", "create/Creeper", "mob/Name (Englisch)", "mob/ID", "mob/Körper & Verhalten wie", "mob/Tempo", "mob/Angriffsschaden", "mob/Wo", "mob/Häufigkeit", "mob/Gruppengröße", "mob/Spawn-Ei", "mob/Item", "mob/Anzahl min.", "mob/Anzahl max."],
    body: `# Kreaturen

Kreaturen entstehen aus einer **Vorlage**: Körper, Animationen und Verhalten kommen von einem Minecraft-Tier oder -Monster – Textur, Werte, Spawnen und Beute sind deine.

## Vorlagen

| Vorlage | Art | Verhalten |
|---|---|---|
| Kuh, Schwein, Huhn | Friedlich | Läuft herum, lässt sich mit Futter anlocken und vermehren |
| Zombie, Spinne, Creeper | Feindlich | Greift Spieler an und erscheint im Dunkeln |

## Werte

| Feld | Bedeutung | Vergleich |
|---|---|---|
| Körper & Verhalten wie | Modell und KI der Vorlage | – |
| Tempo | Laufgeschwindigkeit | Kuh 0,2 · Spinne 0,3 |
| Angriffsschaden | Schaden pro Treffer, nur bei feindlichen | Zombie 3 |

## Spawnen

Schalte **Erscheint von selbst in der Welt** ein, damit die Kreatur natürlich spawnt.

| Feld | Bedeutung | Vergleich |
|---|---|---|
| Wo | In welchen Biomen | – |
| Häufigkeit | Gewicht beim Spawnen | Kuh 8 · Zombie 95 |
| Gruppengröße | Wie viele zusammen erscheinen | – |
| Spawn-Ei | Ei im Kreativ-Inventar mit Grund- und Fleckenfarbe | – |

## Beute

Was die Kreatur beim Tod fallen lässt: **Item** und **Anzahl min./max.** Plünderung erhöht die Anzahl.

## Textur

Mit **Minecraft-Textur als Vorlage** übernimmst du die Textur der Vorlage und malst sie um – so passt sie genau auf das Modell.

> [!tip] Eigenes Verhalten (z. B. „lässt beim Rechtsklick einen Rubin fallen“) baust du mit Blueprints: **Rechtsklick auf Kreatur** oder **Kreatur getötet**.`,
  },
];
