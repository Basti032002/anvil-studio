import type { DocPageDef } from "../pages";

export const LOGIK: DocPageDef[] = [
  {
    id: "blueprints",
    title: "Blueprints – Grundlagen",
    category: "Logik",
    order: 50,
    links: ["create/Blueprint"],
    body: `# Blueprints – Grundlagen

Blueprints sind Logik ohne Code: Du verbindest **Knoten** zu einem Ablauf. Anvil Studio macht daraus Java-Code, der im Spiel läuft.

## Wie ein Blueprint aufgebaut ist

| Knoten-Art | Farbe/Platz | Aufgabe | Beispiele |
|---|---|---|---|
| Ereignis | ganz links | Startet den Ablauf | Spieler betritt die Welt, Block abgebaut, Alle X Sekunden |
| Ablauf | Mitte | Entscheidet, wiederholt, wartet | Wenn, Zufall, Abklingzeit, Wiederholen, Warten |
| Aktion | Mitte/rechts | Tut etwas im Spiel | Nachricht im Chat, Item geben, Block setzen |
| Wert | ohne Ablauf-Pfeil | Liefert eine Zahl, Text oder Ja/Nein | Leben des Spielers, Ist Tag?, Zufallszahl |

Der Ablauf läuft vom Ereignis entlang der Pfeile von links nach rechts. **Werte** hängen an den farbigen Punkten links an den Feldern anderer Knoten.

## Dein erster Blueprint

:::steps
**Blueprint anlegen** – Erstellen-Menü → Logik → Blueprint.
**Ereignis wählen** – „Spieler betritt die Welt“ aus der Bibliothek in die Fläche ziehen.
**Aktion anhängen** – „Nachricht im Chat“ dahinter ziehen und den Ausgang des Ereignisses mit dem Eingang verbinden.
**Text eintragen** – z. B. \`Willkommen, {player}!\`
**Speichern und testen.**
:::

> [!tip] Ziehe von einem Punkt ins Leere – dann erscheint gleich eine Liste passender Knoten zum Anhängen.

## Vorlagen

Beim Anlegen kannst du mit einer Vorlage starten: **Leer**, **Eigener Befehl**, **Feuerstab**, **Wetter per Chat**, **Magischer Block**, **Punkte sammeln** oder **Regelmäßiges Geschenk**.

Weiter: [[blueprint-editor]] · [[ereignisse]] · [[ablauf]] · [[aktionen]] · [[werte]]`,
  },
  {
    id: "blueprint-editor",
    title: "Der Blueprint-Editor",
    category: "Logik",
    order: 51,
    links: [],
    body: `# Der Blueprint-Editor

![Der Blueprint-Editor mit Bibliothek, Fläche und Details](app:/docs/img/blueprint-editor.png){wide left}

## Bereiche

| Bereich | Wofür |
|---|---|
| Bibliothek (links) | Alle Knoten nach Gruppen: Ereignisse, Logik & Schleifen, Werte & Rechnen, Variablen, Block & Strom, Welt, Spieler & Kreaturen, Sonstiges – und ganz oben die Knoten deiner Plugins |
| Fläche (Mitte) | Hier verbindest du die Knoten |
| Details (rechts) | Einstellungen des gewählten Knotens |
| Probleme (unten rechts) | Was noch fehlt, z. B. ein nicht verbundener Pin |
| Übersichtskarte | Springen in großen Blueprints |

## Bedienung

| Aktion | So geht's |
|---|---|
| Knoten hinzufügen | Aus der Bibliothek ziehen, anklicken, oder {{Leertaste}} / Doppelklick auf die Fläche |
| Verbinden | Vom Ausgang (rechts) zum Eingang (links) ziehen |
| Verbindung lösen | Verbindung anklicken |
| Mehrere auswählen | {{Umschalt}} + Ziehen |
| Kopieren / Duplizieren | {{Strg C}} / {{Strg D}} |
| Löschen | {{Entf}} |
| Aufräumen | **Ordnen** – Knoten ordentlich in Spalten |
| Gruppieren | **Kommentar um Auswahl** – Rahmen mit Überschrift |
| Rückgängig | {{Strg Z}} / {{Strg Y}} |

> [!info] Block-Knoten (z. B. **Strom erzeugen**) wirken auf den Block an der Stelle des Ereignisses. Nimm dafür ein Block-Ereignis wie **Block-Tick** – siehe [[block-logik]].

> [!tip] „Alles in Ordnung – der Blueprint wird so gebaut.“ unter **Probleme** heißt: Der Blueprint ist vollständig.`,
  },
  {
    id: "ereignisse",
    title: "Ereignisse",
    category: "Logik",
    order: 52,
    links: [],
    body: `# Ereignisse

Jeder Blueprint beginnt mit mindestens einem Ereignis. Es legt fest, **wann** der Ablauf startet – und welche Werte zur Verfügung stehen (z. B. „Item des Ereignisses“).

## Spieler

| Ereignis | Wann |
|---|---|
| Spieler betritt die Welt | Beim Einloggen |
| Spieler verlässt die Welt | Beim Ausloggen |
| Spieler wiederbelebt | Nach dem Tod |
| Spieler stirbt | Beim Tod |
| Spieler erleidet Schaden | Bei jedem Treffer |
| Spieler springt | Bei jedem Sprung |
| Level aufgestiegen | Neues Erfahrungslevel |
| Dimension gewechselt | Nach einer Reise durch ein Portal |

## Blöcke und Items

| Ereignis | Wann |
|---|---|
| Rechtsklick auf Block / Linksklick auf Block | Spieler klickt einen Block an |
| Block abgebaut / Block platziert | Durch einen Spieler |
| Rechtsklick mit Item | Spieler benutzt ein Item |
| Item benutzt/gegessen | Nach dem Essen oder Trinken |
| Item hergestellt | An der Werkbank oder im Ofen |
| Item aufgehoben / Item weggeworfen | – |
| Etwas geangelt | Fang mit der Angel |

## Kreaturen

| Ereignis | Wann |
|---|---|
| Kreatur getroffen | Spieler trifft eine Kreatur |
| Kreatur getötet | Spieler tötet eine Kreatur |
| Rechtsklick auf Kreatur | – |

## Welt, Chat und Zeit

| Ereignis | Wann |
|---|---|
| Welt gestartet | Beim Laden der Welt |
| Alle X Sekunden | Regelmäßig |
| Chatnachricht | Jemand schreibt im Chat – der Text steht in \`{message}\` |
| Chat-Befehl | Eigener Befehl wie \`/punkte\` |
| Eigene Funktion | Wird von **Funktion aufrufen** gestartet – siehe [[funktionen-befehle]] |

## Block-Ereignisse

**Block-Tick**, **Block wird benutzt** und **Redstone geändert** gehören zu Blöcken mit Fähigkeiten – siehe [[block-logik]].

> [!info] Mit **Handlung verhindern** brichst du das Ereignis ab – z. B. damit ein bestimmter Block nicht abgebaut werden kann.

> [!tip] Plugins können eigene Ereignisse mitbringen, z. B. „Quest geschafft“ beim [[quest-buch|Quest-Buch]].`,
  },
  {
    id: "ablauf",
    title: "Bedingungen & Schleifen",
    category: "Logik",
    order: 53,
    links: [],
    body: `# Bedingungen & Schleifen

Ablauf-Knoten entscheiden, **ob** und **wie oft** etwas passiert. Sie haben mehrere Ausgänge.

## Entscheiden

| Knoten | Ausgänge | Wofür |
|---|---|---|
| Wenn | Ja · Nein · Danach | Bedingung prüfen, z. B. „Leben des Spielers < 6“ |
| Zufall | Ja · Nein · Danach | Mit einer Wahrscheinlichkeit in Prozent |
| Abklingzeit | Bereit · Noch nicht · Danach | Höchstens alle X Sekunden pro Spieler |
| Nur einmal pro Spieler | Erstes Mal · Schon passiert · Danach | Willkommensgeschenk, erste Belohnung |

## Wiederholen

| Knoten | Wofür |
|---|---|
| Wiederholen / Mehrmals | Eine feste Anzahl lang |
| Solange | Solange eine Bedingung gilt |
| Für jeden Spieler | Für alle Spieler auf dem Server |
| Für jede Kreatur im Umkreis | Kreaturen in der Nähe, optional nur eine Art |
| Warten | Kurz warten, dann weiter |
| Stoppen | Den Ablauf hier beenden |

**Danach** läuft immer weiter, wenn der Knoten fertig ist – egal welcher Zweig genommen wurde.

## Bedingungen bauen

Für **Wenn** und **Solange** verbindest du einen Ja/Nein-Wert mit „Bedingung“:

- **Vergleichen** (=, ≠, <, >) für Zahlen und Texte
- **UND**, **ODER**, **NICHT** zum Kombinieren
- fertige Prüfungen wie **Hat Item?**, **Hält Item?**, **In Dimension?**, **Spieler schleicht?**, **Ist Tag?**, **Regnet es?**

> [!example] Heilbrunnen: Rechtsklick auf Block → **Abklingzeit** 30 s → Bereit: **Heilen** 10 + **Partikel** · Noch nicht: **Text über der Leiste** „Noch nicht bereit“.

> [!warn] Schleifen ohne Ende („Solange“ mit immer wahrer Bedingung) lassen das Spiel hängen. „Solange“ hat deshalb eine Höchstzahl an Durchläufen (Standard 100) – trotzdem sparsam einsetzen.`,
  },
  {
    id: "aktionen",
    title: "Aktionen",
    category: "Logik",
    order: 54,
    links: [],
    body: `# Aktionen

Aktionen tun etwas im Spiel. Die meisten wirken auf den **Spieler** des Ereignisses oder auf das **Ziel** (z. B. die getroffene Kreatur) – das stellst du im Feld **Wer** ein.

## Nachrichten und Anzeigen

| Aktion | Wofür |
|---|---|
| Nachricht im Chat | Text an den Spieler oder alle |
| Großer Titel | Titel mitten auf dem Bildschirm |
| Text über der Leiste | Kurzer Hinweis über der Schnellleiste |
| Bossleiste | Leiste oben mit Text und Prozent |
| Geräusch abspielen | Jedes Minecraft-Geräusch |
| In Konsole schreiben | Zum Testen – erscheint in der [[konsole|Konsole]] |

## Spieler

| Aktion | Wofür |
|---|---|
| Item geben / Item wegnehmen | Ins Inventar oder heraus |
| Ausrüsten | Rüstung oder Item in die Hand |
| Trankeffekt geben / Effekte entfernen | Tempo, Stärke, Regeneration … |
| Heilen / Schaden zufügen / Leben setzen | – |
| Sättigen / Hunger setzen | – |
| Erfahrung geben / Level setzen | – |
| Teleportieren / Zufällig teleportieren / In die Luft schleudern | – |
| Fliegen erlauben / Spielmodus ändern | – |
| Item in der Hand verzaubern / reparieren | – |
| Wiederbelebungspunkt setzen | – |
| Inventar leeren / Töten / Spieler rauswerfen | Mit Vorsicht |

## Welt

| Aktion | Wofür |
|---|---|
| Block setzen / Block abbauen / Fläche füllen | Bauen per Blueprint |
| Item fallen lassen / Erfahrungskugel erzeugen | – |
| Kreatur erscheinen lassen | Auch deine eigenen Kreaturen |
| Struktur platzieren | Eine deiner [[strukturen]] |
| Explosion / Blitz einschlagen / Feuerwerk / Partikel | Effekte |
| Wetter ändern / Uhrzeit setzen / Zeit vorspulen | – |
| In Dimension reisen | Auch in deine eigenen [[dimensionen]] |
| Spielregel ändern / Weltbarriere setzen | – |
| Oberfläche öffnen / schließen | Eine deiner [[oberflaechen]] |
| Befehl ausführen | Jeder Minecraft-Befehl – siehe [[funktionen-befehle]] |

## Kreaturen

**Namen geben**, **Leuchten (durch Wände sichtbar)**, **Unsichtbar machen**, **Kreatur einfrieren (keine KI)**, **Ziel wegstoßen**, **Anzünden**, **Feuer löschen**, **Ziel entfernen**, **Eigenschaft ändern** (z. B. Tempo, Größe) und **Markierung (Tag) setzen/entfernen**.

> [!tip] Mit **Markierung (Tag)** merkst du dir etwas an einer Kreatur oder einem Spieler – später prüfst du es mit **Hat Markierung?**.`,
  },
  {
    id: "werte",
    title: "Werte & Rechnen",
    category: "Logik",
    order: 55,
    links: [],
    body: `# Werte & Rechnen

Werte-Knoten haben keinen Ablauf-Pfeil, sondern liefern etwas: eine Zahl, einen Text, Ja/Nein, ein Item, einen Block oder eine Position. Du verbindest sie mit den farbigen Punkten links an den Feldern anderer Knoten.

## Spielwerte

Der Knoten **Spielwert** liefert unter anderem:

| Spielwert | Typ |
|---|---|
| Leben, Hunger, Level des Spielers | Zahl |
| Anzahl Items in der Hand | Zahl |
| Position X / Y / Z, Position des Spielers / Ziels / Ereignisses | Zahl / Position |
| Spieler online, Uhrzeit (0–24000), Zufallszahl 0–1 | Zahl |
| Name des Spielers / Ziels, Chatnachricht / Befehl | Text |
| Aktuelle Dimension, Biom, Blickrichtung | Text / Richtung |
| Item in der Hand, Item des Ereignisses | Item |
| Block unter dem Spieler, Block des Ereignisses | Block |
| Strom im Block (FE), Licht (0–15) | Zahl |

## Prüfungen (Ja/Nein)

**Hat Item?**, **Anzahl im Inventar**, **Hält Item?**, **Hat Markierung?**, **In Dimension?**, **Spieler schleicht?**, **Text enthält?**, **Ist Tag?**, **Regnet es?**, **Himmel sichtbar?**, **Ist an?**

## Rechnen

| Knoten | Wofür |
|---|---|
| Zahl / Text / Ja/Nein | Fester Wert |
| Rechnen | +, −, ×, ÷ |
| Runden / Begrenzen | Ganze Zahl, Wert zwischen Minimum und Maximum |
| Zufallszahl | Zufällige Zahl in einem Bereich |
| Vergleichen | =, ≠, <, > |
| UND / ODER / NICHT | Ja/Nein kombinieren |
| Text verbinden | Texte zusammensetzen |

> [!example] „Du hast {n} Diamanten“: **Anzahl im Inventar** (Diamant) → **Text verbinden** („Du hast “ + Zahl + „ Diamanten“) → **Nachricht im Chat**.

Siehe auch: [[variablen]] · [[platzhalter]]`,
  },
  {
    id: "variablen",
    title: "Variablen",
    category: "Logik",
    order: 56,
    links: [],
    body: `# Variablen

Variablen merken sich Werte – auch nach einem Neustart. Du legst sie im Bereich **Variablen** an und benutzt sie in Blueprints und Texten.

## Variable anlegen

| Feld | Bedeutung |
|---|---|
| Name | Kleinbuchstaben und _, z. B. \`punkte\` |
| Typ | Zahl, Wahr/Falsch, Text, Item, Block, Richtung oder Position |
| Gültigkeit | **Jeden Spieler einzeln** (jeder hat seinen eigenen Wert) oder **Die ganze Welt** (ein Wert für alle) |
| Startwert | Wert, bevor zum ersten Mal etwas gesetzt wurde |
| Beschreibung | Für dich – wofür ist die Variable? |

## Im Blueprint

| Knoten | Wofür |
|---|---|
| Variable setzen | Wert setzen, erhöhen, verringern, malnehmen, teilen |
| Mit Variablen rechnen | Zwei Variablen miteinander verrechnen |
| Variable lesen | Wert als Werte-Knoten |
| Variable anzeigen / Anzeige ausblenden | Wert dauerhaft am Bildschirmrand zeigen |
| Zu Position-Variable teleportieren | Gespeicherten Ort anspringen |
| Item / Block aus Variable | Gespeichertes Item geben oder Block setzen |

## In Texten

Schreibe \`{var:name}\` (Spieler-Variable) oder \`{global:name}\` (Welt-Variable) in eine Nachricht oder einen Befehl – dann wird der aktuelle Wert eingesetzt. Siehe [[platzhalter]].

> [!tip] Unter **Verwendungen suchen** zeigt der Variablen-Bereich, in welchen Blueprints eine Variable benutzt wird. Variablen, die in Blueprints benutzt, aber nicht angelegt sind, werden dort markiert.

> [!example] Punkte sammeln: Variable \`punkte\` (Zahl, jeder Spieler einzeln). Kreatur getötet → **Variable setzen** punkte erhöhen um 1 → **Variable anzeigen** punkte. Fertige Vorlage: „Punkte sammeln“.`,
  },
  {
    id: "platzhalter",
    title: "Texte & Platzhalter",
    category: "Logik",
    order: 57,
    links: [],
    body: `# Texte & Platzhalter

In allen Text-Feldern von Blueprints (Nachrichten, Titel, Befehle …) kannst du Platzhalter einsetzen:

| Platzhalter | Wird ersetzt durch |
|---|---|
| \`{player}\` | Name des Spielers |
| \`{message}\` | Chatnachricht bzw. Text des Ereignisses |
| \`{var:name}\` | Wert der Spieler-Variable *name* |
| \`{global:name}\` | Wert der Welt-Variable *name* |

> [!example] \`{player} hat {var:punkte} Punkte!\` → „Steve hat 12 Punkte!“

> [!info] Für längere Texte mit Übersetzungen lohnt sich der Bereich [[sprachen|Sprachen]] – dort pflegst du die Namen deiner Inhalte in allen Sprachen.`,
  },
  {
    id: "funktionen-befehle",
    title: "Eigene Befehle & Funktionen",
    category: "Logik",
    order: 58,
    links: [],
    body: `# Eigene Befehle & Funktionen

## Eigener Chat-Befehl

Mit dem Ereignis **Chat-Befehl** baust du Befehle wie \`/punkte\` oder \`/heimweg\`.

:::steps
**Blueprint mit der Vorlage „Eigener Befehl“ anlegen** – oder das Ereignis **Chat-Befehl** hineinziehen.
**Namen eintragen** – ohne Schrägstrich, z. B. \`punkte\`.
**Ablauf bauen** – z. B. **Nachricht im Chat** „Du hast {var:punkte} Punkte“.
:::

Was hinter dem Befehl steht, liefert der Wert **Chatnachricht / Befehl**.

## Minecraft-Befehle ausführen

**Befehl ausführen** führt jeden Minecraft-Befehl aus – ohne Schrägstrich, mit Platzhaltern: \`give {player} minecraft:diamond 1\`.

> [!warn] Befehle laufen mit Server-Rechten. Achte darauf, dass Spieler über \`{message}\` keine eigenen Befehle einschleusen können – prüfe Eingaben vorher mit **Text enthält?**.

## Eigene Funktionen

Wiederkehrende Abläufe packst du in eine **Eigene Funktion**: ein Blueprint mit diesem Ereignis und einem Namen. Andere Blueprints starten sie mit **Funktion aufrufen**.

> [!tip] So baust du z. B. eine Funktion „belohnung“ einmal und rufst sie aus mehreren Ereignissen auf.`,
  },
  {
    id: "block-logik",
    title: "Block-Logik",
    category: "Logik",
    order: 59,
    links: ["block/Oberfläche"],
    body: `# Block-Logik

Blöcke mit der Fähigkeit **Tick-Logik** führen regelmäßig einen Blueprint aus – für jeden Block in der Welt einzeln. Dazu gibt es eigene Ereignisse und Knoten.

## Ereignisse

| Ereignis | Wann |
|---|---|
| Block-Tick | Regelmäßig (Takt in der Fähigkeit Tick-Logik) |
| Block wird benutzt | Rechtsklick auf den Block |
| Redstone geändert | Redstone-Signal wechselt |

Bei „Block“ wählst du den Block – leer bedeutet: jeder Block mit Fähigkeiten.

## Knoten für Blöcke

| Knoten | Wofür |
|---|---|
| Strom erzeugen / verbrauchen | FE im Block ändern – „Genug Strom“ / „Zu wenig“ |
| Strom an Nachbarn abgeben | In Kabel und Akkus daneben |
| An/Aus setzen | Zustand umschalten (eigene Textur, Leuchten) |
| Redstone-Signal senden | Signal an Nachbarn |
| Block-Variable setzen / lesen | Wert, der an *diesem* Block gespeichert ist |
| Item aus Slot nehmen / in Slot legen | Inventar des Blocks |

## Werte

**Gespeicherter Strom**, **Strom-Speichergröße**, **Anzahl im Slot**, **Item im Slot**, **Brennwert im Slot**, **Lichtstärke**, **Himmel sichtbar?**, **Ist Tag?**, **Regnet es?**, **Redstone-Stärke**, **Ist an?**

> [!example] Solarpanel: Block-Tick → **Wenn** (Ist Tag? UND Himmel sichtbar?) → Ja: **Strom erzeugen** 10, **An/Aus setzen** an · Nein: **An/Aus setzen** aus → Danach: **Strom an Nachbarn abgeben**.

> [!warn] Tick-Logik läuft für jeden Block. Hunderte Blöcke mit Takt 1 kosten Leistung – nimm lieber 10 oder 20 Ticks.`,
  },
  {
    id: "oberflaechen",
    title: "Oberflächen",
    category: "Logik",
    order: 60,
    links: ["create/Oberfläche"],
    body: `# Oberflächen

Eigene Fenster mit Slots, Fortschrittsbalken, Energieanzeige, Texten und Knöpfen. Du ziehst die Elemente aus der Leiste auf die Fläche.

## Elemente

| Element | Wofür |
|---|---|
| Eingabe-Slot / Ausgabe-Slot / Brennstoff-Slot | Slots des Block-Inventars |
| Spieler-Inventar | Das Inventar des Spielers unten |
| Fortschrittspfeil / Flamme | Fortschritt einer Maschine, Brennzeit |
| Energieanzeige | Gespeicherter Strom |
| Flüssigkeitstank | Füllstand |
| Wert-Anzeige | Eine Zahl oder Variable |
| Text / Item-Bild / Fläche | Beschriftung und Gestaltung |
| Knopf / Schalter | Lösen einen Blueprint aus |

Als Hintergrund wählst du **Minecraft (hell)**, **Dunkel**, **Stein** oder **Holz**.

## Benutzen

- Als Fenster eines Blocks: Fähigkeit **Oberfläche** oder bei Maschinen und Inventaren unter „Oberfläche“.
- Per Blueprint: **Oberfläche öffnen** / **Oberfläche schließen**.

> [!tip] Mit **Vorschau** siehst du das Fenster so, wie es im Spiel aussieht.`,
  },
  {
    id: "brauen",
    title: "Brau-Rezepte",
    category: "Logik",
    order: 61,
    links: ["create/Brau-Rezept"],
    body: `# Brau-Rezepte

Ein Brau-Rezept erweitert den **Braustand**: Trank + Zutat → neuer Trank.

:::steps
**Erstellen-Menü → Logik → Brau-Rezept.**
**Ausgangstrank wählen** – z. B. „Seltsamer Trank“ (awkward).
**Zutat wählen** – z. B. dein Rubin.
**Ergebnis-Trank wählen** – z. B. Trank der Schnelligkeit.
:::

Im Projekt-Baum erscheint das Rezept unter **Brauen**, z. B. „awkward → swiftness“.

> [!info] Eigene Trankwirkungen baust du mit Blueprints: Ereignis **Item benutzt/gegessen** → **Trankeffekt geben**.`,
  },
];
