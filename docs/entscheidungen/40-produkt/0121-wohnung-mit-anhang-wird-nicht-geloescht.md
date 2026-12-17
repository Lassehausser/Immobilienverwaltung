---
id: 0121
titel: Eine Wohnung, an der etwas haengt, wird nicht geloescht
status: entschieden
datum: 2026-09-19
bereich: produkt
betrifft:
  - lib/server/stammdaten.ts
  - supabase/migrations/0001_initial_schema.sql
grundlage: []
verwandt: [0021, 0054, 0060, 0066]
ersetzt:
geprueft: entfaellt
---

## Kontext

`aendereObjekt` in `lib/server/stammdaten.ts` nimmt den ganzen Baum eines Hauses
entgegen und loescht jede Wohnung, die in der geschickten Liste fehlt. Eine
Rueckfrage gibt es nicht, eine Pruefung auch nicht.

Das Schema aus Migration 0001 haengt an `einheit` drei Kaskaden:
`mietverhaeltnis.einheit_id`, `kostenposition.einheit_id` und
`kostenposition_einheit.einheit_id`, alle `on delete cascade`. Mit der Wohnung
verschwinden deshalb ihre Mietverhaeltnisse samt Vorauszahlungen, Kaltmieten
und Personenzahlen, jede direkt zugeordnete Kostenposition und jeder Betrag je
Wohnung aus einer Messdienstabrechnung. Der Beleg darueber bleibt auf
`vom_nutzer_geprueft = true`, obwohl sein Inhalt ein anderer geworden ist.

Die alte Erfassungsmaske (`app/erfassung.tsx`, ADR 0019) hat denselben Fall
anders behandelt: das Mietverhaeltnis blieb stehen und verlor nur seine
Wohnung, und jede betroffene Rechnung verlor ihre Freigabe. Aufgefallen ist der
Unterschied am 2026-09-19 beim Abgleich der Maske gegen den Serverweg, bevor
sie nach ADR 0060 wegfaellt.

Fuer Mietverhaeltnisse gibt es die Wache schon: `ersetzeMietverhaeltnisse`
weist ab, sobald eine Abrechnungsposition daran haengt. Fuer Wohnungen fehlt
sie.

Der Vermieter loescht eine Wohnung aus zwei sehr verschiedenen Gruenden. Er hat
sich beim Anlegen vertan, dann haengt nichts an ihr. Oder er hat sie verkauft
oder zusammengelegt, dann haengt ihre ganze Geschichte an ihr, und die wird
fuer vergangene Abrechnungsjahre noch gebraucht.

## Entscheidung

Eine Wohnung wird nur geloescht, wenn nichts an ihr haengt: kein
Mietverhaeltnis, keine direkt zugeordnete Kostenposition, kein Betrag je
Wohnung. Haengt etwas an ihr, weist der Server die Aenderung ab und nennt, was
es ist. Geloescht wird in diesem Fall nichts, auch nicht der Rest der Aenderung.

Der Weg fuer die verkaufte oder aufgegebene Wohnung ist das **Stilllegen**, nicht
das Loeschen: sie bleibt mit ihrer Geschichte stehen und nimmt ab einem Stichtag
an nichts Neuem mehr teil. Dieser Weg ist mit dieser Entscheidung gewollt und
noch nicht gebaut; siehe Offene Punkte.

## Begruendung

Das Bild ist der Aktenschrank. Ein leerer laesst sich wegwerfen, ein voller
nicht, und wer es trotzdem will, muss erst sagen, was mit den Akten geschieht.

Abweisen und nicht nachfragen, weil eine Rueckfrage "sind Sie sicher?" den
Schaden nicht kleiner macht, sondern nur bestaetigt. Nach dem Ja waeren die
Mietverhaeltnisse trotzdem fort, und eine Abrechnung fuer das Vorjahr liesse
sich nicht mehr rechnen. Was der Vermieter in dem Moment braucht, ist nicht ein
zweiter Knopf, sondern ein Weg, der die Geschichte behaelt.

Abweisen und nicht die Freigabe verfallen lassen wie in der alten Maske, weil
der Server keine Transaktion hat (`supabase-js` kann keine, ADR 0005 schliesst
Datenbankfunktionen aus). Wohnung loeschen, Belege zuruecksetzen und Positionen
raeumen waeren drei Schritte, und nach dem ersten gescheiterten stuende ein
halber Zustand da. Die Absage ist ein einziger lesender Schritt vor dem
Schreiben.

Die ganze Aenderung abweisen und nicht nur die eine Wohnung stehenlassen, aus
demselben Grund wie in `ersetzeMietverhaeltnisse`: eine Aenderung, die zur
Haelfte wirkt, sieht von aussen aus wie eine, die ganz gewirkt hat.

## Verworfene Alternativen

**Loeschen und die Freigabe der betroffenen Belege zuruecknehmen.** Das
Verhalten der alten Maske. Dort lag alles in einem Browserbestand und aenderte
sich in einem Zug. Auf dem Server sind es mehrere Schreibschritte ohne
Transaktion, und die Mietverhaeltnisse gingen ueber die Kaskade trotzdem mit.

**Eine Rueckfrage, dann loeschen.** Siehe Begruendung. Sie schuetzt vor dem
Vertippen und nicht vor dem Verlust, und vor dem Vertippen schuetzt die Absage
ebenso.

**Die Kaskaden im Schema auf `restrict` umstellen.** Waere die haertere
Absicherung und kaeme als rohe Datenbankmeldung beim Vermieter an. Ausserdem
haengt `loescheObjekt` an denselben Kaskaden und soll weiter das ganze Haus
raeumen koennen. Nicht ausgeschlossen, aber eine eigene Entscheidung.

**Das Stilllegen jetzt gleich bauen.** Es braucht eine Spalte, eine Migration
und eine Antwort an jeder Stelle, die Wohnungen liest: Umlage, Finanzen,
Formulare, Vertragsvorschlag. Das ist ein eigener Bauteil. Die Absage schliesst
die Luecke heute und verbaut ihn nicht.

## Folgen

`aendereObjekt` liest vor dem Loeschen, was an den wegfallenden Wohnungen
haengt, und antwortet mit einem eigenen Fehlercode und einem Satz je Wohnung.
Der Code kommt in den Vertrag, damit die Oberflaeche ihn in ihren Worten sagen
kann.

Eine Wohnung mit beendetem Mietverhaeltnis laesst sich damit vorerst gar nicht
entfernen. Das ist der Preis, bis das Stilllegen gebaut ist, und er ist
niedriger als der stille Verlust.

`loescheObjekt` bleibt unberuehrt. Wer ein ganzes Haus loescht, loescht seine
Geschichte mit, und das ist dort die erklaerte Absicht.

Gebaut wird in einer eigenen Einreichung; diese hier enthaelt nach `ABLAUF.md`
keinen Code.

2026-09-23: Dieselbe Wache jetzt für das Mietverhältnis beim Speichern und für
das Objekt beim Löschen, und in beiden Fällen zusätzlich in der Datenbank.
→ ADR 0191

2026-11-11: Ein Mietverhältnis an der Wohnung sperrt das Entfernen nicht mehr
von selbst: nach einer Bestätigung, die die Mieter nennt, gehen Wohnung und
Mietverhältnis zusammen, solange am Mietverhältnis keine Geschichte nach
ADR 0191 hängt (Issue #1554, Lasse: Weg A). Ersetzt diese Entscheidung in
diesem Punkt; was sonst an der Wohnung hängt, sperrt weiter. → ADR 0493

## Offene Punkte

**Das Stilllegen ist nicht entworfen.** Offen sind: der Stichtag und ob er
rueckwirkend gesetzt werden darf; ob eine stillgelegte Wohnung bei der Umlage
nach Wohnflaeche fuer Zeitraeume vor dem Stichtag weiter mitzaehlt (sie muss,
sonst aendern sich alte Abrechnungen); wie die Gesamtflaeche des Hauses sich
dazu verhaelt; und ob dasselbe fuer ein ganzes Haus gilt. Braucht eine eigene
Entscheidung und eine Migration.

**Ob `loescheObjekt` dieselbe Wache braucht.** Ein Haus mit festgehaltener
Abrechnung zu loeschen ist derselbe Verlust in gross. Hier nicht angefasst.

2026-09-23: **Erledigt.** `loescheObjekt` fragt seit ADR 0191 vorher nach
freigegebenen Abrechnungen, erfassten Zahlungen und Mietanpassungen und löscht
dann nichts, auch keine Belegdatei. Die Datenbank verweigert es seit Migration
0058 selbst.
