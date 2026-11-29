import type { DocPageDef } from "../pages";

export const WELT: DocPageDef[] = [
  {
    id: "dimensionen",
    title: "Dimensionen",
    category: "Welt",
    order: 70,
    links: ["create/Oberwelt", "create/Nether", "create/End", "create/Schwebende Inseln", "create/Höhlenwelt", "create/Zerklüftet", "create/Flachland", "create/Leere", "dimension/Name (Englisch)", "dimension/ID"],
    body: `# Dimensionen

Eine Dimension ist eine eigene Welt – mit eigenem Gelände, Himmel, Biomen und einem Portal, durch das man hineinkommt.

## Vorlagen

| Vorlage | Gelände |
|---|---|
| Oberwelt | Berge, Wälder, Meere – mit deinen eigenen Blöcken |
| Nether | Höhlenwelt mit Decke, Lavameer und Nether-Himmel |
| End | Inseln im Nichts unter dunklem Himmel |
| Schwebende Inseln | Inseln am Himmel, darunter nichts |
| Höhlenwelt | Alles unter der Erde, mit Decke |
| Zerklüftet | Riesige Berge und tiefe Täler – braucht mehr Leistung |
| Flachland | Flache Schichten – ideal zum Bauen |
| Leere | Nur Luft – für Skyblock und Lobbys |

Die Vorlage ist nur der Start – alles lässt sich danach ändern.

## Die Bereiche im Dimensions-Editor

| Bereich | Inhalt | Mehr |
|---|---|---|
| Gelände | Blöcke, Flüssigkeit, Meeresspiegel, Form | [[dimension-gelaende]] |
| Biome | Welche Biome vorkommen und wie groß | [[dimension-gelaende]] |
| Himmel & Licht | Himmel, Farben, Helligkeit, Tageszeit, Wetter | [[dimension-himmel]] |
| Portal | Rahmen, Zünder, Farbe, Landeplatz | [[portale]] |
| Strukturen & Pflanzen | Was in der Welt verteilt wird | [[strukturen]] |

Rechts zeigt eine **Vorschau**, wie das Gelände ungefähr aussieht.

> [!warn] Gelände-Änderungen gelten nur für **neu erzeugte** Chunks. Schon besuchte Gebiete bleiben, wie sie sind – zum Testen eine neue Welt anlegen.`,
  },
  {
    id: "dimension-gelaende",
    title: "Gelände & Biome",
    category: "Welt",
    order: 71,
    links: ["dimension/Oberfläche", "dimension/Darunter", "dimension/Gestein", "dimension/Tiefes Gestein", "dimension/Flüssigkeit", "dimension/Meeresspiegel", "dimension/Biome", "dimension/Biomgröße"],
    body: `# Gelände & Biome

## Schichten

| Feld | Bedeutung | Oberwelt zum Vergleich |
|---|---|---|
| Oberfläche | Oberste Schicht | Gras |
| Darunter | Ein paar Blöcke unter der Oberfläche | Erde |
| Gestein | Füllt die Welt | Stein |
| Tiefes Gestein | Ganz unten | Tiefenschiefer |
| Flüssigkeit | Womit Meere und Seen gefüllt sind | Wasser |
| Meeresspiegel | Bis zu welcher Höhe die Flüssigkeit steht | 63 |

Für jede Schicht kannst du auch deine eigenen Blöcke nehmen – z. B. eine Welt aus Rubin-Gestein.

## Biome

**Biome** legt fest, welche Biome vorkommen – Minecraft-Biome oder deine eigenen. **Biomgröße** bestimmt, wie groß die einzelnen Gebiete werden.

> [!tip] Für eine einheitliche Welt (z. B. nur Wüste) wähle genau ein Biom.

## Gelände-Form

Für Fortgeschrittene gibt es den **Gelände-Baukasten**: Höhe, Hügel, Rauschen und Formen werden als Knoten kombiniert – ähnlich wie Blueprints. Die Vorschau zeigt sofort das Ergebnis.

> [!info] Erze deiner Mod erscheinen auch in eigenen Dimensionen, wenn du bei [[erze|Erz]] die passende Dimension wählst.`,
  },
  {
    id: "dimension-himmel",
    title: "Himmel, Licht & Wetter",
    category: "Welt",
    order: 72,
    links: ["dimension/Himmel", "dimension/Himmelsfarbe", "dimension/Nebelfarbe", "dimension/Wasserfarbe", "dimension/Grasfarbe", "dimension/Laubfarbe", "dimension/Grundhelligkeit", "dimension/Tageszeit", "dimension/Wetter"],
    body: `# Himmel, Licht & Wetter

## Himmel

| Feld | Bedeutung |
|---|---|
| Himmel | Oberwelt-Himmel mit Sonne und Mond, Nether-Nebel oder End-Himmel |
| Himmelsfarbe | Farbe des Himmels am Tag |
| Nebelfarbe | Farbe des Horizonts und des Nebels |
| Wasserfarbe | Farbe von Wasser |
| Grasfarbe / Laubfarbe | Färbt Gras, Pflanzen und Blätter |

## Licht und Zeit

| Feld | Bedeutung |
|---|---|
| Grundhelligkeit | Mindesthelligkeit überall. 0 = normal, höher macht auch Höhlen hell (Nether: 0,1). |
| Tageszeit | Normaler Tag-Nacht-Wechsel oder eine feste Uhrzeit |
| Wetter | Ob es regnen und gewittern kann |

> [!example] „Traumwelt“: Himmel Oberwelt, Himmelsfarbe Rosa, Nebel Lila, feste Tageszeit Sonnenuntergang, kein Wetter, Grundhelligkeit 0,2.

> [!info] Änderungen an einer Dimension brauchen einen Neustart des Spiels ({{Strg R}}).`,
  },
  {
    id: "portale",
    title: "Portale",
    category: "Welt",
    order: 73,
    links: ["dimension/Rahmen-Block", "dimension/Anzünden mit", "dimension/Farbe der Portalfläche", "dimension/Landeplatz", "dimension/Block für die Plattform"],
    body: `# Portale

Jede Dimension bekommt ein Portal – gebaut wie ein Nether-Portal, aber mit deinem Rahmen und Zünder.

| Feld | Bedeutung |
|---|---|
| Rahmen-Block | Aus diesem Block baut man den Rahmen (wie Obsidian beim Nether) |
| Anzünden mit | Mit welchem Item das Portal aktiviert wird (wie Feuerzeug) |
| Farbe der Portalfläche | Farbe des Wirbels |
| Landeplatz | Wo man ankommt: an der Oberfläche, auf einer Plattform oder an fester Höhe |
| Block für die Plattform | Aus welchem Block die Landeplattform besteht |

:::steps
**Rahmen bauen** – aus dem Rahmen-Block, aufgebaut wie ein Nether-Portal.
**Anzünden** – mit dem eingestellten Item auf den Rahmen klicken.
**Hindurchgehen** – kurz stehen bleiben, dann geht die Reise los.
:::

> [!tip] Für Welten ohne Boden (Leere, Schwebende Inseln) den Landeplatz auf **Plattform** stellen – sonst fällt man ins Nichts.

> [!warn] Wer den Rahmen-Block ändert, muss bestehende Portale neu bauen.

> [!info] Ohne Portal kommst du per Blueprint in die Dimension: Aktion **In Dimension reisen**.`,
  },
  {
    id: "strukturen",
    title: "Strukturen",
    category: "Welt",
    order: 74,
    links: ["create/Eigene Struktur", "structure/Platzierung", "structure/Anpassung ans Gelände"],
    body: `# Strukturen

Baue im Spiel etwas mit dem **Strukturblock** und lass es in der Welt verteilen – wie Dörfer, Tempel oder Ruinen.

## Struktur aufnehmen

:::steps
**Struktur anlegen** – Erstellen-Menü → Welt → Eigene Struktur.
**Testspiel starten** – mit ▶ oben.
**Bauen und speichern** – \`/give @p structure_block\`, Strukturblock in den Modus „Speichern“, Bereich festlegen, Namen eingeben, **Speichern**.
**Übernehmen** – im Struktur-Editor rechts unter „Aus dem Testspiel“ auf **Übernehmen** klicken.
:::

## Platzierung

| Feld | Bedeutung |
|---|---|
| In der Oberwelt automatisch generieren | Ein: erscheint von selbst. Aus: nur per Blueprint (**Struktur platzieren**) |
| Biome | Wo sie erscheint. Ohne Auswahl in allen. Schnellwahl: Ebene, Berge, Dschungel, Ozeane, Flüsse … |
| Mindestabstand | Wie weit zwei Exemplare auseinander liegen |
| Höhe (Y) | Bei schwebenden oder unterirdischen Strukturen |

## Anpassung ans Gelände

| Option | Wirkung |
|---|---|
| Keine | Steht genau so, wie gebaut |
| Boden darunter auffüllen (dünn / Kasten) | Füllt Lücken unter der Struktur |
| Einbetten (wie Antike Stätten) | Versinkt im Gelände |
| Komplett mit Gestein umschließen | Für unterirdische Räume |

## Mehrteilige Strukturen

Größere Bauwerke bestehen aus mehreren **Teilen**. Das Start-Teil wird zuerst gesetzt, weitere Teile docken über **Verbundblöcke (Jigsaw)** an – so entstehen zufällige Dörfer oder Verliese.

> [!info] Für eigene Dimensionen wählst du Strukturen im Dimensions-Editor unter „Strukturen & Pflanzen“ aus.`,
  },
];
