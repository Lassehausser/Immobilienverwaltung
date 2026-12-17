---
id: 0050
titel: Der Belegweg steht an einer Stelle, und ohne Bildquelle laeuft kein Modell
status: entschieden
datum: 2026-09-05
bereich: betrieb
betrifft:
  - lib/beleg/verarbeitung.ts
  - scripts/messe-extraktion.mjs
grundlage: []
verwandt: [0036, 0037, 0038, 0045]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Kette `sortiere -> lieseERechnung -> [Modell + verschmelze] -> pruefe` stand
zweimal in `scripts/messe-extraktion.mjs`: einmal im Ordnerlauf, einmal im
Lesemodus. Sie sollte gleich sein und war es nicht.

Der Lesemodus brach bei einer XRechnung ohne Zeilen im XML ab, mit der
Begruendung, es gebe kein Bild. Der Ordnerlauf hatte diese Ausnahme nicht und
haette dieselbe Datei an das Modell geschickt.

**Erreicht hat den Unterschied nie jemand**, und zwar aus zwei unabhaengigen
Gruenden. Der Ordnerlauf nimmt nur Dateien auf, deren Endung in seiner
MIME-Tabelle steht, und `.xml` stand dort nicht. Und im Musterkorpus tragen alle
154 XRechnungen ihre Zeilen im XML; der Zweig ist auch inhaltlich leer.

Beim Nachzaehlen kam heraus, wie der Modellweg bei E-Rechnungen wirklich
aussieht:

| | Zahl |
|---|---|
| XRechnung mit Zeilen im XML | 154 |
| XRechnung ohne Zeilen | **0** |
| ZUGFeRD mit Zeilen im XML | 93 |
| ZUGFeRD ohne Zeilen | 11 |

Ein Modell laeuft also nur ueber die elf ZUGFeRD-Dateien mit reduziertem Profil,
und dort nur ueber die Aufteilung: Nummer, Datum und Summen stehen exakt im XML,
die Positionen stehen nur auf dem Blatt.

## Entscheidung

Die Kette steht in `lib/beleg/verarbeitung.ts`, in `verarbeiteBeleg()`, einmal.
Beide Aufrufwege des Skripts benutzen sie; was dort bleibt, ist Bilanz und
Anzeige.

Der Modellaufruf wird **uebergeben, nicht importiert**. Damit kennt die Datei
keinen Schluessel (ADR 0045, Pruefung 1) und ein Test kann sie ohne Anbieter
durchspielen.

Die Regel, die den Unterschied aufloest: **ohne Bildquelle kein Modellaufruf.**
Eine XRechnung ist reines XML; es gibt keine Seite, die ein Modell ansehen
koennte. Die Regel gilt unabhaengig davon, ob das XML lesbar war.

`.xml` kommt in die MIME-Tabelle des Ordnerlaufs.

## Begruendung

Zwei Fassungen derselben Entscheidung laufen auseinander. Hier war es schon
passiert, und niemand hat es gemerkt, weil die Stelle unerreichbar war. Eine
unerreichbare Abweichung ist keine harmlose: sie wird erreichbar, sobald jemand
eine Zeile am Filter aendert.

Die Regel am **Bild** und nicht am Format, weil das der Grund ist. „XRechnungen
gehen nicht ans Modell" waere richtig und nicht begruendet; „ohne Blatt kann ein
Blattleser nichts liefern" gilt auch fuer das naechste Format, das jemand
hinzufuegt.

Die Regel **vor** der Frage, ob das XML lesbar war. Ein unlesbares
XRechnungs-XML einem Modell vorzulegen kann nichts liefern — es gibt weiterhin
keine Seite. Der alte Lesemodus wich hier auf das Modell aus; das war die
naheliegende und falsche Reihenfolge.

`.xml` in die Tabelle, weil die Messstrecke sonst weiterhin 154 Dateien nicht
ansieht, die der Leser beherrscht. Das kostet nichts: eine XRechnung geht nach
der Regel oben nie ans Modell.

Der Modellaufruf injiziert, weil sonst entweder `lib/beleg/` einen Schluessel
kennen muesste oder die Tests einen Anbieter braeuchten. Beides ist
ausgeschlossen — das erste durch ADR 0045, das zweite durch die Erfahrung, dass
Tests mit Netz nicht ueberall laufen.

## Verworfene Alternativen

**Den Unterschied bestehen lassen und `verarbeiteBeleg` einen Schalter geben.**
Ehrlich, aber dann ist es nicht eine Kette, sondern zwei mit gemeinsamem Rumpf.
Der Schalter haette keinen Namen gehabt, den man begruenden kann.

**Den Lesemodus an den Ordnerlauf angleichen**, also XRechnungen kuenftig auch
dort ans Modell schicken. Vereinheitlicht ebenfalls und verbrennt Geld fuer
Aufrufe, die nichts liefern koennen.

**Die Kette in `lib/server/` ablegen.** Sie wird spaeter von der Route gebraucht.
Faellt aus, weil sie kein Geheimnis kennt: nach ADR 0045 ist `lib/server/` fuer
Code mit Schluessel oder Client, nicht fuer alles Serverseitige.

**Die Anzeige mitnehmen.** Haette den Lesemodus fast leer gemacht und
`lib/beleg/` eine Konsole gegeben. Die Trennung verlaeuft zwischen Entscheidung
und Darstellung, nicht zwischen viel und wenig Code.

## Folgen

`scripts/messe-extraktion.mjs` verliert beide Ketten und behaelt Bilanz,
Anzeige, `_roh/`-Ablage und den `sips`-Umweg fuer HEIC. `frageModell` gibt jetzt
Rohantwort **und** Beleg zurueck, weil `verarbeiteBeleg` beides weiterreicht.

Der Modellaufruf des Skripts bleibt pfadgebunden: `alsDokument()` muss HEIC ueber
`sips` wandeln und braucht dafuer eine Datei. `modellFuer(pfad)` kapselt das. Die
Route unter `app/api/` wird stattdessen die Bytes benutzen, die sie ohnehin hat.

Acht Testfaelle in `lib/beleg/__tests__/verarbeitung.test.ts`. Sie zaehlen die
Modellaufrufe, statt sie zu stellen: die Zusicherung „hier wird nicht gefragt"
ist der Zweck dieser Datei, und jeder Verstoss kostet Geld und eine
Uebermittlung an einen Dritten.

Nachweis, dass der Umbau nichts verschoben hat:
`node scripts/pruefe-musterrechnungen.mjs` liefert unveraendert **258/258
gelesen** und **242/247 Summenprobe**.

## Offene Punkte

**Zwischen XML und Modell fehlt eine Stufe.** Ein PDF, das kein E-Rechnungs-XML
traegt, geht heute unmittelbar an das Modell — auch dann, wenn es eine
einwandfreie Textschicht hat und lokal zu lesen waere. Die Leiter muesste
lauten: eingebettetes XML, dann Textschicht des PDF, und erst wenn dort nichts
steht, das Modell.

Das ist dasselbe Prinzip wie ADR 0038, eine Stufe weiter: was lokal exakt
vorliegt, wird nicht geraten. Der Gewinn ist nicht in erster Linie Genauigkeit,
sondern **dass die Datei den Rechner nicht verlaesst** — solange der AV-Vertrag
aus ADR 0036 nicht geschlossen ist, wiegt das schwer.

Nicht gebaut, weil es eine Bibliothek zum Lesen der Textschicht braucht und
damit eine Aenderung an `package.json`. Das ist nach Regel 7 eine
Nutzerentscheidung und gehoert nicht in einen Umbau.

**Der Fall `ohne-bildquelle` ist im Korpus leer.** Er ist gebaut und getestet,
aber nie eingetreten. Ob es XRechnungen ohne Zeilen im XML ueberhaupt gibt, ist
nicht geklaert.

**Die Messstrecke hat XRechnungen nie gemessen.** Mit `.xml` in der Tabelle
aendert sich das beim naechsten Lauf. Die Zahlen in
`docs/fachwissen/belege-messstrecke.md` stammen aus einem Lauf ohne sie und
sind bis zum naechsten Lauf entsprechend zu lesen.
