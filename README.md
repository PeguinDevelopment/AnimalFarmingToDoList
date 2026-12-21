# AnimalFarmingToDoList 🐾

Eine ruhige, übersichtliche To-do-App mit Babytieren zum Sammeln.
Wer Aufgaben abhakt, lässt Babytiere schlüpfen und gestaltet nach und nach eine eigene Landschaft.

AnimalFarmingToDoList ist eine **Progressive Web App (PWA)**: Sie läuft im Browser, lässt sich auf iPhone, iPad, Android und dem Desktop wie eine normale App installieren und funktioniert danach auch offline.
Es gibt keinen Account und keinen Server, alle Daten bleiben auf dem Gerät.

> Wie man die App veröffentlicht und auf Geräten installiert, steht in **[DEPLOY.md](DEPLOY.md)**.

## Zwei Editionen

Derselbe Code liefert zwei eigenständige Apps:

| | AnimalFarmingToDoList | FeenwaldToDoList |
|---|---|---|
| Adresse | `/` | `/feen/` |
| Stil | kräftiges Blau, Grün, Türkis und Herbstfarben auf Karopapier | Pastell (Lavendel, Mint, Himmelblau, Pfirsich, Rosé) mit Glitzer, Märchenbuch-Seiten statt Karo |
| Sammeln | 12 Babytiere | 12 Fabelwesen: Einhornfohlen, Drachenbaby, Feenkind, Greifenküken, Phönixküken, Pegasusfohlen, Fuchsgeistchen, Mondhäschen, Flügelkätzchen, Pilzwichtelchen, Büchereulchen, Pinguinhörnchen |
| Welt | Tierwiese mit 40 Gebieten | Feenwald mit 30 Gebieten in 10 Landschaften, z. B. Märchenwald, Rosengarten, Kristallhöhle, Bibliothek, Wolkenschloss |
| Währung | 🪨 Kiesel | 💎 Kristalle |
| Sternbilder | 12 echte + Premium | 8 Fantasie-, 16 echte (eigene Laden-Abteilung 🔭) + Premium |

Beide Editionen lassen sich nebeneinander installieren. Sie haben getrennte Speicherstände, und ein Backup der einen Edition wird von der anderen nicht geladen.

## Funktionen

**Aufgaben**
- Listen mit eigenen Kategorien, jede mit Farbe und eigenem Babytier
- **Wichtig** wird gelb hinterlegt, **erledigt** grün, wie mit einem Textmarker
- **Mini-Schritte:** Aufgaben lassen sich in kleine Schritte zerlegen, und jeder Schritt zählt
- **Für heute:** 1–3 Aufgaben auswählen statt die ganze Liste vor sich zu haben
- **Planen:** Aufgaben bekommen ein Datum und stehen an diesem Tag von selbst unter „Für heute“; auf Heute zeigt „Demnächst geplant“ die nächsten 7 Tage
- **Emotional anstrengend:** solche Aufgaben geben beim Abhaken 3 statt 1 Kiesel/Kristall, zählen doppelt fürs nächste Tier und werden extra gefeiert
- **Wiederholen:** täglich, wöchentlich, monatlich oder alle X Tage. Beim Abhaken bleibt die erledigte Aufgabe unter „geschafft“, und eine neue mit frischen Mini-Schritten wird eingetragen. Ihr Datum zählt ab dem Tag des Abhakens. Wer sie wieder öffnet, nimmt die noch unberührte nächste Runde wieder weg.
- **Wartet auf etwas (⏸):** solche Aufgaben stehen eingeklappt unter „⏸ wartet“ und tauchen nicht in „Für heute“, „Wichtig“ oder „Eine Sache“ auf. Optional mit „Worauf?“ und einem Tag, ab dem sie zum Nachschauen unter „Für heute“ stehen.
- **Vorlagen:** Unter Einstellen → Vorlagen anlegen und bearbeiten (Name, Mini-Schritte mit ▲ ▼, Liste, Markierungen, Wiederholen, Notiz), oder eine Aufgabe über „📋 Als Vorlage speichern“ übernehmen. Benutzen: in Listen das 📋 neben „+ Aufgabe hinzufügen“ (neue Aufgabe in dieser Liste), unter „＋ Aufgaben eintragen“ oder in einer Aufgabe „📋 Schritte aus einer Vorlage einfügen“ (vorhandene Schritte werden übersprungen).
- **Mini-Schritte sortieren:** ▲ ▼ neben jedem Schritt ändern die Reihenfolge.
- Jede Kategorie hat in **Listen** ein ⚙️ für ihre Einstellungen; die Reihenfolge lässt sich mit ▲ ▼ ändern
- **Eine Sache:** zeigt nur eine Aufgabe, mit „Kleiner machen“ und „Was anderes“
- **5-Minuten-Starthilfe:** ein sanfter Timer zum Anfangen
- „Rückgängig“ nach jedem Abhaken und Löschen
- Pro Liste sind höchstens 6 offene Aufgaben sichtbar, der Rest ist eingeklappt
- **Suchen:** Das Suchfeld oben in Listen findet Aufgaben in allen Listen, auch über Mini-Schritte, Notizen und „Worauf?“ (Groß/klein und Akzente egal)

**Babytiere**
- 12 Tierarten mit je 5–8 Fellfarben (74 insgesamt), z. B. Pinguin-Küken, Steinböckchen, Highland-Kälbchen und Otterbaby
- Nach einer einstellbaren Zahl von Haken schlüpft ein Tier aus einem Ei
- Zubehör wie Häkelmütze, Häkelschal, Buch oder Schokolade in 16 Farben (Feen: 18); Name, Fell und Outfit sind frei änderbar
- Jedes Tier hat einen festen Platz auf der Wiese und kann versetzt werden (📍 Umziehen); Tiere stehen frei verstreut bis zur Baumgrenze (hinten etwas kleiner), überlappen sich aber nie; jedes Gebiet hat 8 Plätze, Gebiete mit Wasser hinten 6
- **Wohnen in Gebäuden:** Tiere können in Häuser, Hütten, Türme und Schlösser ziehen, die schon auf der Karte stehen (z. B. Leuchtturm, Passhütte, Iglu, Sternwarte; Feen: Feenschloss, Wolkenschloss, Rosenschloss …) oder im Laden gekauft wurden (Berghütte, Baumhaus, Leuchtturm, Sternwarte, Schokohäuschen, Schweizer Chalet, Alphütte; Feen: Türmchen, Hexenturm, Wolkenburg, Pilzhaus, Feen-Baumhaus, Schneckenhaus, Blütenkelch-Haus, Windmühle, Wassermühle). Jedes Gebäude hat **3 Plätze pro Fenster**; aus den Fenstern schauen ein paar Bewohner heraus (wechselt täglich), oben weht eine Fahne. Ein Köpfchen antippen zeigt alle Bewohner des Hauses und die Fahnenfarbe (frei wählbar, sonst die Kategoriefarbe des ersten Bewohners).
- **Wiese voll?** Beim Schlüpfen wird gefragt, wer in ein Haus zieht. Sind auch alle Häuser voll, kuschelt das Tier erst mal im **Tierhaus** (unter der Karte zu sehen). Kein Tier geht verloren.
- **Vollbild:** Tiere und Fundstücke antippen zeigt eine kleine Sprechblase direkt an der Stelle (dreht mit, wenn die Karte quer liegt).

**Tierwiese**
- Eine Landschaft zum Wischen mit **40 Gebieten** in 17 Landschaftstypen, z. B. Wald, Gletscher, Fjord, Moor oder Vulkaninsel
- Jeder Haken bringt 1 🪨 Kiesel. Damit werden Gebiete freigeschaltet und Dinge im **Wiesen-Laden** gekauft. Vor jedem Kauf zeigt ein Fenster eine Vorschau und den Preis.
- **Gebiete frei wählen:** im Laden unter „🗺️ Gebiete“ lässt sich jedes Gebiet aussuchen; besondere Gebiete (z. B. Gipfel der Welt, Wolkenschloss) sind mit 🔒 schon sichtbar und werden ab einer bestimmten Zahl offener Gebiete frei (4. Wert in der Gebietsliste)
- **Landschaft** (z. B. Nordlicht, Zauberlandschaft) zeigt vor dem Kauf eine echte Vorschau und lässt sich danach aus- und wieder einblenden
- **Vollbild:** ⛶ oben rechts auf der Karte zeigt sie im Querformat
- Über 120 Dinge im Laden, z. B. 45 Baum- und Straucharten, Brunnen, Flüsse, Sternbilder, Nordlicht und Bücherei
- 440 Deko-Plätze (am Boden und am Himmel), 294 Tierplätze (Feen: 232) und dazu die Fenster der Gebäude
- Tag und Nacht sowie die Jahreszeiten folgen der echten Uhrzeit und dem Datum; die Jahreszeit lässt sich unter Einstellen auch fest wählen
- Ab und zu liegt ein Fundstück auf der Wiese

**Belohnungen ohne Druck**
- **Tagesgeschenk:** Kiesel beim ersten Öffnen am Tag, ein neuer Tag beginnt um 6 Uhr
- **Schatztruhe** nach 7 gesammelten Tagen. Die Tage müssen nicht aufeinander folgen. In der Truhe wählt man einen Wunsch-Gutschein oder ein exklusives Premium-Sternbild.
- Keine Fristen, keine Streaks, nichts geht verloren

**Bedienung**
- Beim ersten Öffnen erklärt eine kurze Einführung in 5 Seiten die wichtigsten Funktionen
- 8 Farbthemen, darunter ein Nachtmodus
- 3 Textgrößen
- Ruhemodus ohne Animationen; die Einstellung „Bewegung reduzieren“ des Systems wird automatisch beachtet
- Große Tippflächen und eine vorhersehbare Navigation

## Technik

- Reines HTML, CSS und JavaScript, **ohne Abhängigkeiten und ohne Build-Schritt**
- Alle Grafiken werden als SVG im Code gezeichnet, es gibt keine Bilddateien außer den App-Icons
- Daten liegen im `localStorage` des Browsers; ein Service Worker sorgt für den Offline-Betrieb
- Gesamtgröße etwa 300 KB

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst der Seite |
| `app.js` | App-Logik: Aufgaben, Belohnungen, Ansichten, Speicherstand und Migrationen |
| `animals.js` | Babytiere, Zubehör und Namen |
| `world.js` | Tierwiese: Gebiete, Landschaft, Gadgets, Sternbilder und Fundstücke |
| `styles.css` | Gestaltung und Farbthemen |
| `sw.js` | Service Worker für den Offline-Betrieb (für beide Editionen) |
| `manifest.webmanifest`, `icons/` | Angaben und Icons für die Installation |
| `edition-feen.js` | Feen-Edition: Fabelwesen, Feenwald, Texte, Farbthemen, Einführung |
| `feen.css` | Gestaltung der Feen-Edition (wird nach `styles.css` geladen) |
| `feen/` | Startseite, Manifest und Icons der Feen-Edition |
| `release-notes/`, `tools/`, `.github/` | Release-Logs, Bau-Skript für die Pakete und die GitHub Action für automatische Releases (siehe DEPLOY.md) |

### Wie eine Edition funktioniert

Eine Edition ist eine Datei, die **vor** `animals.js`, `world.js` und `app.js` geladen wird und `window.EDITION` setzt. Ohne sie läuft die Tier-Edition.
Alles, was die Edition nicht angibt, bleibt beim Standard. Sie kann ersetzen:

- `animals(H)`: Arten, Zubehör, Namen und das Ei
- `world(H)`: Gebiete, Landschaften, Himmel, Gadgets, Sternbilder und Fundstücke
- `intro(I)`: die Einführungsseiten
- `text`: Begriffe wie Währung, Tierhaus oder Wiese
- `themes`, `colors`, `cheers`, `taglines`, `categories`, `starter`
- `storageKey`, `appName`, `backupPrefix`, `swPath`

Für eine weitere Edition: `edition-feen.js` und den Ordner `feen/` kopieren, `id` und `storageKey` neu vergeben und die Dateien in `sw.js` eintragen.
Die `storageKey` einer veröffentlichten Edition nie ändern, sonst sind die Daten nicht mehr auffindbar.

## Lokal starten

Im Projektordner einen einfachen Webserver starten, zum Beispiel:

```bash
python -m http.server 8000
```

Danach `http://localhost:8000` öffnen, die Feen-Edition unter `http://localhost:8000/feen/`. Ein Doppelklick auf `index.html` funktioniert auch, dann allerdings ohne Offline-Modus.

In den Einstellungen gibt es einen versteckten Debug-Bereich: Tippt man fünfmal schnell auf „Mit 💛 gemacht“, erscheint er. Dort kann man
- die Einführung sofort zeigen,
- sie beim nächsten Start erneut anzeigen lassen,
- alle Daten löschen, vorher wird automatisch ein Backup gespeichert.

## Daten, Backup und Import

- **Backup speichern** (Einstellungen) erstellt eine JSON-Datei mit allen Aufgaben, Tieren, Kieseln, der Wiese und den Einstellungen.
- **Backup laden** bietet zwei Möglichkeiten: „Alles übernehmen“, z. B. für ein neues Gerät, oder „Nur die Tiere dazuholen“.
- Über denselben Knopf lassen sich auch **Aufgabenlisten importieren**. Das Format sieht so aus:

```json
{
  "type": "pfoetchenplan-liste",
  "lists": [
    {
      "name": "Uni",
      "tasks": [
        { "title": "Hausarbeit gliedern", "important": true },
        { "title": "Literatur suchen", "done": true },
        { "title": "Umzug", "subtasks": ["Kisten holen", "Ummelden"] },
        { "title": "Pflanzen gießen", "repeat": { "unit": "day", "every": 3 } }
      ]
    }
  ]
}
```

Der Import **fügt nur hinzu**, er löscht und überschreibt nie etwas.
- Fehlt eine Kategorie in der App, wird sie angelegt. Ohne Angabe von `animal` und `color` bekommt sie ein Tier und eine Farbe, die noch frei sind.
- Aufgaben, die es in derselben Kategorie schon gibt, werden übersprungen. Man kann dieselbe Datei also gefahrlos mehrfach laden.
- Bereits erledigte Aufgaben zählen gleich für die Babytiere.

Beim ersten Start gibt es nur die Kategorien **Allgemein** (Pinguin) und **Uni** (Highland-Kälbchen). Alle weiteren legt man selbst an oder importiert sie.
Persönliche Listen gehören in den Ordner `import/`, der per `.gitignore` aus dem Repository herausgehalten wird.

## Erweitern, ohne etwas kaputt zu machen

Alle gespeicherten Daten hängen an **festen IDs** (Tiere, Gadgets, Gebiete, Plätze) und nie an Positionen in Listen. Deshalb gilt:

1. **IDs nie ändern oder wiederverwenden.** Namen und Aussehen dürfen sich ändern, die `id` nicht.
2. **Jedes Gebiet soll unverwechselbar sein.** Teilen sich Gebiete einen Landschaftstyp, bekommen sie eigene Merkmale über ihre ID: in `world.js` im Objekt `SIG`, in der Feen-Edition in `SIGNATURES` (`edition-feen.js`). Möglich sind zusätzliche Teile (`sky`, `back`, `mid`, `shore`, `front`, `glow`), ersetzte Teile (`replace`), eigene Berghöhen (`heights`) und Schalter wie `noGlacier`. `ctx.lvl` (0–3) sagt, wie besonders ein Gebiet ist; teurere Gebiete dürfen prächtiger sein. Den Landschaftstyp eines Gebiets nicht tauschen, sonst verschieben sich die Tierplätze.
   Landschafts-Dinge im Laden zeigen mit `art` ein eigenes kleines Bild (`landCard` in `world.js`).
3. **Neues immer anhängen:**

   | Neues … | Datei | Stelle |
   |---|---|---|
   | Tier | `animals.js` | `KINDS` |
   | Gadget | `world.js` | Liste `G` (mit `group`, `price`, `d`; Himmels-Gadgets mit `sky: true`) |
   | Gebäude zum Wohnen (Laden) | `world.js` / `edition-feen.js` | beim Gadget `home: { win: [[x, y], …], ws, flag: [x, y] }`, Koordinaten wie in `d()` (Feen: Tabelle `HOME_G`) |
   | Gebäude zum Wohnen (fest im Gebiet) | `world.js` / `edition-feen.js` | `HOMES` bzw. `homes` (Gebiets-ID → `{ name, ws, win, flag }`, x relativ zum Gebiet; Dorf-Gebiete: `BIOME_HOMES`) |
   | Premium-Sternbild | `world.js` | `PREMIUM` |
   | Gebiet | `world.js` | `REGIONS`; es erscheint als nächstes Gebiet zum Freischalten |
   | Landschaftstyp | `world.js` | `BIOME` und `region()` |
   | Fundstück | `world.js` | `FINDS` |

4. **Datenformat geändert?** In `app.js` `SCHEMA` um 1 erhöhen und in `MIGRATIONS` einen Schritt ergänzen. Alte Speicherstände und Backups werden dann beim Laden Schritt für Schritt umgestellt.
5. **Nichts wird stillschweigend gelöscht.** Unbekannte IDs, z. B. aus einem Backup einer neueren Version, bleiben gespeichert und werden nur nicht angezeigt.
6. **Nach jeder Änderung** die Versionsnummer `VERSION` in `sw.js` erhöhen, damit installierte Apps die neue Fassung laden.

**Karten:** Die Wiese ist als „Karte“ gespeichert (`state.world.maps`). Eine Karte enthält die freigeschalteten Gebiete, die Deko-Plätze, die Tierplätze und die Fundstücke.
Wer in einem Gebäude wohnt, steht in `map.homes` (`{ Tier-ID: { w: Platz-ID, at: Zeit } }`), eigene Fahnenfarben in `map.flags` (`{ Gebäude-ID: Farbe }`). Gebäude-IDs sind `r:<Gebiet>` (festes Gebäude) und `s:<Deko-Platz>` (gekauftes Gebäude), Platz-IDs `<Gebäude-ID>:<n>`. Ein Gebäude hat `SEATS_PER_WIN` (3) Plätze pro Fenster; neue Fenster nur **hinten** anhängen, dann bleiben alle Plätze gültig. Zeigt ein Eintrag auf einen Platz, den es (noch) nicht gibt, bleibt er gespeichert und das Tier steht so lange auf der Wiese bzw. im Tierhaus. Ältere Versionen kennen diese Felder nicht und lassen sie einfach liegen.
Die Tierplätze werden pro Gebiet immer gleich erzeugt und dann ausgedünnt (`KEEP` in `world.js`), damit verbliebene Plätze ihre ID und Lage behalten. Beim ersten Start nach dem Update (`settings.homesV`) werden Tiere ohne Platz in freie Fenster gesetzt, der Rest kommt ins Tierhaus. Dabei haben Plätze und Häuser im **eigenen Gebiet** Vorrang. Über „Backup laden → 🏡 Nur die Plätze zurückholen“ lassen sich die Plätze aus einem älteren Backup zurückholen, ohne sonst etwas zu ändern.
Wer im Tierhaus/Feenhaus ist, steht in `map.away` (`{ Tier-ID: Zeit }`) und bleibt dort, bis man es selbst umzieht (Knopf „🔀 Tiere umziehen“ neben „Gestalten“, oder „Ins Tierhaus setzen“ im Tier-Fenster). Nur neu geschlüpfte Tiere bekommen automatisch einen freien Platz. Ältere Versionen kennen `away` nicht und stellen solche Tiere einfach auf einen freien Platz. Ist ein Zielplatz besetzt, wird gefragt: tauschen oder das andere Tier ins Tierhaus.
In der Liste „Deine Babytiere“ steht unter jedem Tier, wo es wohnt (Gebiet, Haus oder Tierhaus), und Filter zeigen „Auf der Karte“, „Im Haus“ und „Im Tierhaus“ getrennt.

**Neuigkeiten nach einem Update:** In `app.js` steht `NEWS`, eine Liste von Einträgen `{ n, ver, slides }`. Für ein neues Update einen Eintrag mit der nächsten Nummer `n` **hinten** anhängen. Beim Start sieht jede Person einmal die Einträge mit `n > settings.newsSeen` (neue Nutzer überspringen sie nach der Einführung). Im Debug-Modus lassen sich alle Einträge nochmal abspielen. Reine Fehlerbehebungen bekommen keinen Eintrag – die passieren leise.

**Übergänge zwischen Gebieten:** Jedes Gebiet ist ein eigenes SVG. An beiden Rändern (`EDGE` in `world.js`) blendet es vom Bergfuß abwärts weich in dieselbe Grundlandschaft über (`edgeBase`, hängt nur von x und Jahreszeit ab). Neue Gebiete brauchen dafür nichts Eigenes.

**Reihenfolge auf der Karte:** Erst die Boden-Deko, dann die Tiere – Tiere stehen immer vor den Dingen.
Eine volle Karte lässt sich später archivieren (`archived: true`) und durch eine neue ersetzen.
Gekaufte Gadgets (`state.inv`), Kiesel und Tiere gehören dabei nicht der Karte, sondern der Person, und ziehen deshalb mit um.

**Belohnungen:** Jede Aufgabe und jeder Mini-Schritt bringt nur beim **ersten** Abhaken einen Punkt.
Neue Tiere tragen `welcomed: false`, bis ihr Schlüpf-Fenster bestätigt wurde. Dadurch geht auch nach einem Neuladen kein Schlüpfen verloren.
