---
id: 0122
titel: Ein ungepruefter Beleg im Zeitraum haelt die Abrechnung an
status: ersetzt
datum: 2026-09-19
bereich: betrieb
betrifft:
  - lib/server/abrechnung.ts
  - lib/vertrag.ts
  - lib/rechnen.ts
grundlage: []
verwandt: [0021, 0047, 0049, 0052, 0066]
ersetzt:
geprueft: entfaellt
---

## Kontext

`ladeUndRechne` in `lib/server/abrechnung.ts` liest nur Belege mit
`vom_nutzer_geprueft = true`. Das ist Regel 8 von der richtigen Seite: mit
einem Vorschlag wird nicht gerechnet. Ein Beleg, der noch nicht bestaetigt ist,
faellt dabei aber **still** heraus, und die Abrechnung laeuft mit dem Rest
durch.

Die alte Erfassungsmaske hat denselben Fall als Hindernis gefuehrt
(`beleg_ungeprueft` in `lib/rechnen.ts`): liegt im Zeitraum eine Rechnung, die
nicht bestaetigt ist, wird nicht gerechnet. ADR 0047 hat unter den offenen
Punkten vermerkt, dass die beiden Hindernislisten auseinanderlaufen koennen.
Hier sind sie es. Aufgefallen am 2026-09-19 beim Abgleich der Maske gegen den
Serverweg.

Der Schritt Pruefen (ADR 0066) zeigt je Beleg, ob er geprueft ist. Er sperrt
nicht.

## Entscheidung

Liegt im Abrechnungszeitraum ein Beleg, der Kosten traegt und nicht als geprueft
bestaetigt ist, rechnet der Server nicht und nennt den Beleg als Grund.

Ob ein unbestaetigter Beleg in den Zeitraum faellt, wird an dem gemessen, was
ueber ihn bekannt ist: beim Abflussprinzip am Zahlungsdatum, ersatzweise am
Rechnungsdatum. Ein unbestaetigter Beleg hat noch keine Kostenpositionen und
damit keinen Leistungszeitraum; beim Leistungsprinzip zaehlt deshalb ebenfalls
das Rechnungsdatum. Ist gar kein Datum gelesen, zaehlt er als im Zeitraum
liegend.

Blaetter, die keine Kosten tragen oder ein eigenes Schema haben (Mietvertrag,
Anpassungsschreiben, Informationsblatt), halten nichts an.

## Begruendung

Eine Abrechnung ohne die Gasrechnung ist eine zu niedrige Abrechnung, und ihr
ist nicht anzusehen, dass etwas fehlt. Der Vermieter merkt es, wenn ueberhaupt,
nach dem Versand, und eine Nachforderung ist dann an Fristen gebunden. Anhalten
kostet ihn zwei Klicks, Durchlaufen kostet ihn Geld.

Es ist dieselbe Regel, die der Rechenkern ueberall haelt: unbekannt ist nicht
null. Ein Beleg im Eingang ist eine unbekannte Zahl.

Im Zweifel anhalten, also auch ohne jedes Datum, weil die Alternative dieselbe
stille Luecke waere, nur seltener. Der Ausweg fuer den Vermieter ist immer
derselbe und immer kurz: bestaetigen oder loeschen.

## Verworfene Alternativen

**Rechnen und laut warnen.** Der Befund nennt, welche Rechnungen fehlen, und
der Vermieter entscheidet. Weicher, und eine Warnung auf dem Weg zu einem
Dokument, das an den Mieter geht, wird ueberlesen. Lasse hat am 2026-09-19 das
Anhalten gewaehlt.

**Nur im Schritt Pruefen sperren.** Dann hinge die Regel an einer Seite der
Oberflaeche und nicht am Rechnen. ADR 0066 sagt selbst, warum das falsch ist:
die Hindernisse kommen aus `ladeUndRechne`, damit es sie nur einmal gibt.

**Unbestaetigte Belege ohne Datum durchlassen.** Siehe Begruendung.

## Folgen

`Serverhindernis` im Vertrag bekommt die Art `beleg_ungeprueft` mit Kennung und
Lieferant des Belegs. Die Oberflaeche braucht einen Satz dafuer; bis er da ist,
zeigt sie den Grund nach ihrer Regel fuer unbekannte Arten.

Ein falsch hochgeladenes Blatt, das als Kostenbeleg erkannt wurde, haelt die
Abrechnung an, bis es geloescht ist. Das ist gewollt.

Gebaut wird in einer eigenen Einreichung; diese hier enthaelt nach `ABLAUF.md`
keinen Code.

2026-10-02: **Ein Bescheid oder eine Rechnung über 0,00 € hält nicht an**
(ADR 0260). Er ist eine Unterlage und kein Kostenbeleg; ein Betrag, der nicht
zu lesen war, hält weiter an.

## Offene Punkte

**Der Rueckfall vom Zahlungsdatum auf das Rechnungsdatum** steht in
`ladeUndRechne` auch fuer bestaetigte Belege und in keiner Entscheidung. Die
alte Maske hat das Zahlungsdatum beim Abflussprinzip verlangt. Eine Rechnung
kann damit still in das falsche Jahr fallen. Hier uebernommen und nicht
entschieden.

2026-10-02: **Erledigt durch ADR 0253.** Der Rückfall ist entschieden und gilt
jetzt an allen Stellen gleich: Zahlungsdatum, sonst das angegebene Jahr
(`bezahlt_im_jahr`), sonst bei Hausgeld- und Messdienstabrechnungen der
Leistungszeitraum (vor dem Bestätigen der aus der Lesung), sonst das
Rechnungsdatum (`lib/abfluss.ts`). Ein
bestätigter Kostenbeleg ohne jede Angabe hält beim Abflussprinzip an
(`zahlungsangabe_fehlt`), und ein ungeprüfter wird nach derselben Regel
gemessen.

**Ein Beleg im Eingang ohne Haus haelt nichts an.** Seit Migration 0019 darf
ein Beleg ohne `objekt_id` hereinkommen. Gefragt wird hier je Haus, und ein
Blatt ohne Haus gehoert zu keinem. Die Gasrechnung, die noch niemand zugeordnet
hat, faellt deshalb weiter still heraus. Bei einem einzigen Haus waere die
Zuordnung eindeutig, bei mehreren nicht; ob der Eingang als Ganzes anhalten
soll, ist offen.
