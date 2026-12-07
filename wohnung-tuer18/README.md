# Wohnung Tür 18: interaktiver Einrichtungsplan

Grundriss der Wohnung Tür 18 (An der Schanze, Simone-Veil-Gasse 9, 1210 Wien, B3, 3. Stock) im Maßstab. Man kann Möbel verschieben, drehen, die Größe wechseln und Varianten umschalten. Kollisionen und Abstände werden laufend geprüft.

Reines HTML, CSS und JavaScript (ES-Module) mit SVG-Zeichnung. Es gibt keinen Build-Schritt und keine Abhängigkeiten.

## Starten

```sh
cd wohnung-tuer18
python3 -m http.server
```

Dann im Browser `http://localhost:8000` öffnen. Direkt als Datei (`file://`) geht es nicht, weil der Browser dort die JSON-Dateien nicht lädt.

Beim Laden laufen die Abnahmetests (Kontrollsummen, Raumflächen, Fassade, Türen, Fenster). Das Ergebnis steht in der Browser-Konsole (F12) und in der Seitenleiste unter „Annahmen und Prüfbericht“.

## Bedienung

| Aktion | Maus / Tastatur | Handy |
| --- | --- | --- |
| Verschieben der Ansicht | auf leerer Fläche ziehen | ziehen |
| Zoomen | Mausrad, `+` / `−`, `0` = ganzer Plan | zwei Finger |
| Raum ansehen | Raumnamen anklicken oder Raum-Knopf in „Ansicht“ | antippen |
| Möbel auswählen | anklicken | antippen |
| Möbel ziehen | ziehen, 5-cm-Raster, mit Shift 1 cm | ziehen |
| Feinschieben | Pfeiltasten 5 cm, mit Shift 1 cm | Werte im Panel |
| Drehen | `R` +90°, `Shift+R` −90°, beliebig im Feld „Drehung“ | Knöpfe im Panel |
| Duplizieren, Löschen | `D`, `Entf` | Knöpfe im Panel |
| Rückgängig, Wiederholen | `Strg+Z`, `Strg+Y` (100 Schritte) | Knöpfe oben |
| Maßband | `M` oder Knopf, dann zwei Punkte anklicken, `Esc` beendet | Knopf |

Im Seitenpanel lassen sich Name, Größe (Preset), Breite, Tiefe, Mittelpunkt und Drehung direkt eintippen. Bei einem Preset-Wechsel bleibt die Rückseite des Möbels an ihrem Platz, also zum Beispiel die Sofalehne an derselben Linie.

Der Stand wird im Browser gespeichert (`localStorage`) und ist nach dem Neuladen wieder da. „Zurücksetzen“ stellt das Default-Layout her; auch das lässt sich rückgängig machen.

## Prüfungen

Farbig markiert, rot = Fehler, gelb = Warnung, blau = Hinweis:

- Möbel überlappen sich (Stühle und Hocker dürfen unter Tische) oder ragen in eine Wand
- Möbel kollidieren mit fester Ausstattung (Waschmaschine, Wanne, Waschtisch, WC, Heizkörper, Pflanztrog)
- Möbel im Schwenkbereich einer Tür
- Möbel vor dem Verteiler, im 30-cm-Abstand zum Heizkörper, auf dem Bodenablauf oder vor einem Wandluftdurchlass (WL)
- Schrank oder Regal mit weniger als 10 cm Abstand zu einer Außenwand
- Laufwege schmaler als 80 cm oder zugestellt, Freiraum vor der Balkontür zugestellt
- Durchgang nördlich vom Werktisch unter 100 cm (wird als Maßlinie angezeigt)
- Türen, die in denselben Bereich schwenken, und die Restbreite vor der offenen Badtür

## Export und Import

- **Export → Layout als JSON:** enthält die Liste `moebel` im selben Format wie `data/layout-default.json` und zusätzlich `zustand` (Varianten und Änderungen). Der Import stellt damit genau diesen Stand wieder her.
- **Neues Default-Layout:** alle Varianten auf die erste Option stellen, exportieren und die Datei als `data/layout-default.json` speichern. Sonst sind die Varianten schon eingerechnet und würden beim Umschalten doppelt wirken. Das Feld `zustand` darf drinbleiben; es wird beim Laden des Default-Layouts ignoriert.
- **Export → SVG / PNG:** die aktuelle Ansicht mit den eingeschalteten Ebenen.
- **Drucken:** A3 quer, wahlweise Maßstab 1:50 (im Druckdialog Skalierung 100 % wählen) oder auf die Seite eingepasst. `Strg+P` druckt eingepasst.

In der eingebetteten Ansicht auf claude.ai sind Downloads und Drucken gesperrt. Dort zeigt der Export den Inhalt zum Kopieren an bzw. das PNG zum Sichern mit Rechtsklick oder langem Antippen.

## Dateien

```
index.html                Seite
css/style.css             Gestaltung, Druck A3
js/main.js                Laden der Daten, Zustand, Verlauf, Seitenpanel, Export/Import
js/render.js              SVG-Zeichnung
js/interact.js            Zoom, Ziehen, Drehen, Auswahl, Tastatur, Maßband
js/variants.js            Möbel normalisieren, Varianten anwenden
js/checks.js              Geometrie der Wohnung, Prüfungen
js/tests.js               Abnahmetests (Konsole)
js/geom.js                Geometrie-Hilfen
js/io.js                  Dateien, Dialoge
data/apartment.json       Räume, Wände, Türen, Fenster, Haustechnik, feste Ausstattung, Maßketten
data/furniture-catalog.json  Möbeltypen, Kategorien, Farben, Größen-Presets
data/layout-default.json  geplante Einrichtung
data/variants.json        Varianten als Änderungen am Default-Layout
```

## Koordinaten

- Einheit überall **cm**. Ursprung (0, 0) ist die Innenecke Nordwest von Zimmer 1.
- **x nach Osten** (rechts), **y nach Süden** (unten). Norden ist oben, Balkon und Nordfassade haben negative y.
- Raummaße sind Innenmaße Rohbau.

## Maße ändern (nach dem Nachmessen)

Alles in `data/apartment.json`. Nach dem Speichern die Seite neu laden und den Prüfbericht ansehen.

- **Räume:** `raeume[].kontur` ist die Innenkontur als Punktliste `[x, y]`. `flaechePlan` ist die Fläche laut Plan; der Test erlaubt 3 % Abweichung. `label` ist die Position der Beschriftung.
- **Wände:** `waende[].kontur`, Art `innen`, `trennwand` oder `aussen`. Die Außenwand ist ein Polygon um die ganze Nord-, West- und Ostseite.
- **Ostfassade:** `fassadeOst` (Linie von–bis). Fenster an der Ostseite werden mit ihrem y-Bereich (`von`, `bis`) auf diese Linie gelegt.
- **Türen:** `tueren[]` mit `lage` (horizontal = Wand verläuft in x-Richtung), `wand` (die beiden Wandflächen), `von`–`bis` (Öffnung), `band` (Seite des Drehpunkts: nord, sued, ost, west) und `oeffnetNach`.
- **Fenster:** `fenster[]` mit `wand` (`nord` oder `ost`) und `von`–`bis`.
- **Haustechnik:** `haustechnik[]` mit `rect` oder `punkt`, optional `sperrzone` (`rect` oder `kontur`, `stufe` fehler/warnung, `text`) und `hindernis: true`.
- **Feste Ausstattung:** `ausstattung[]` mit `rect`.
- **Maßketten und Kontrollsummen:** `massketten[]`. `teile` sind die Planmaße; für Teile mit `raum` prüft der Test, ob der Raum an der Linie `linie` genau dort beginnt und so breit ist.

## Möbel ändern

**Ein Möbel im Layout** (`data/layout-default.json`, Liste `moebel`):

```json
{ "id": "kommode", "typ": "kommode", "preset": "160x45", "rect": [312, 40, 357, 200], "drehung": 270 }
```

- `rect` = `[x1, y1, x2, y2]`, das Rechteck im Plan.
- `drehung` sagt, wo die **Rückseite** ist: `0` Süd, `90` West, `180` Nord, `270` Ost. Breite ist die Länge entlang der Vorderseite, Tiefe von vorne nach hinten. Bei 90° und 270° liegt die Breite also in y-Richtung.
- Schräg gestellte Möbel (an der Ostfassade) stattdessen mit Mittelpunkt: `"x": 1171.3, "y": 709.2, "breite": 150, "tiefe": 70, "drehung": 278.72`. Parallel zur Ostfassade mit der Rückseite zur Wand ist `278.72`.
- Optional: `name` (Beschriftung), `annahme` (Hinweistext, ergibt ein * im Plan).

**Ein neuer Möbeltyp** (`data/furniture-catalog.json`, `typen`):

```json
"hochbett": { "name": "Hochbett", "kategorie": "kinder", "darstellung": "etagenbett",
  "presets": [ { "id": "90x200", "name": "90 × 200", "breite": 90, "tiefe": 200 } ] }
```

Felder: `kategorie` (bestimmt die Farbe, siehe `kategorien`), `darstellung` (sofa, sessel, bett, etagenbett, daybed, tisch, stuhl, buerostuhl, kreis, bank, kueche, regal, schrank, kasten, teppich, pflanzen, zone), Presets mit `breite`, `tiefe`, optional `hoehe` und `form` (`kreis` oder `L` mit `sitztiefe`). Schalter: `laengeFrei` (Länge frei, Preset legt nur die Tiefe fest), `flach` (Teppich, wird nicht auf Kollision geprüft), `ueberKopf` (hängt oben), `unterschiebbar` (Stuhl, darf unter einen Tisch), `tisch`, `wandabstand` (10-cm-Regel an Außenwänden), `annahme` (Maß noch offen), `freiraum` (cm vor dem Möbel, wird bei Auswahl gezeigt).

## Varianten

`data/variants.json`: Gruppen mit Optionen, die erste Option ist der Standard. Eine Option ist eine Liste von Änderungen am Default-Layout:

```json
{ "aktion": "ausblenden", "id": "sessel-2" }
{ "aktion": "hinzufuegen", "moebel": { "id": "kueche-l", "typ": "kuechenblock", "rect": [712, 0, 905, 60], "drehung": 180 } }
{ "aktion": "aendern", "id": "sofa", "werte": { "preset": "eck", "rect": [962.5, 100, 1132.5, 350], "drehung": 90 } }
```

Die Gruppen sind kombinierbar. Beim Umschalten einer Gruppe springen ihre Möbel an die Position der Variante; eine im Panel gewählte Größe bleibt erhalten, außer die Variante legt selbst eine fest.

## Annahmen und Abweichungen vom Handover

- **Wohnküche:** Westkante bei 652 statt 651,5. So geht die Nord-Kontrollsumme auf (357 + 10 + 275 + 10 = 652).
- **Schrankraum:** Die Fläche enthält die Vorhangöffnung (120,5 × 10). Nur damit ergibt sich die Planfläche 3,76 m².
- **Balkon:** 624,5 breit wie im Plan. Die Tiefe ist auf 176 statt 187 cm gesetzt, damit die Planfläche 10,98 m² stimmt. Pflanztrog und Möbel am Balkon sind entsprechend nachgerückt.
- **Südwand:** als Wohnungstrennwand ca. 25 cm angenommen, die Westwand als Außenwand 50 cm.
- **Lesesessel Zimmer 3:** bei (1110, 530)–(1195, 615), damit er nicht vor dem Wandluftdurchlass steht.
- **Tisch 2 und Regal im Kinderbereich** stehen parallel zur Ostfassade (Drehung 278,72°, also 8,72° aus der Achse).
- **Sitzgruppe B:** Direkt an der Südwand ist kein Platz für das Sofa, ohne den Laufweg oder den Kinderbereich zu blockieren. Darum steht es mit dem Rücken nach Süden als Raumteiler vor dem Kinderbereich.
- **Wandluftdurchlässe:** Möbel davor ergeben eine Warnung (zum Beispiel Kinderbett 1 unter dem Fenster und der L-Schenkel der Küche).
- Offene Maße (Sofa, Sessel, Sofatisch, Esstisch, Kinderbetten) sind Presets und im Plan mit * markiert.
