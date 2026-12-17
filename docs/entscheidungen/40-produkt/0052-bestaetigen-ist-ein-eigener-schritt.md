---
id: 0052
titel: Aus einem gelesenen Beleg werden Zahlen erst durch eine ausdrueckliche Bestaetigung
status: entschieden
datum: 2026-09-05
bereich: produkt
betrifft:
  - lib/server/bestaetigen.ts
  - app/api/belege/[id]/bestaetigen/route.ts
grundlage: []
verwandt: [0021, 0027, 0028, 0037, 0051]
ersetzt:
geprueft: entfaellt
---

## Kontext

Nach ADR 0051 liegt ein hochgeladener Beleg in der Datenbank, gelesen und
gegengerechnet, mit `vom_nutzer_geprueft = false`. Was fehlt, ist der Uebergang:
aus einem Vorschlag werden Zahlen, mit denen gerechnet wird.

Eine Modellantwort kann dieser Uebergang nicht sein. `kostenposition` verlangt
`kostenart_id`, `umlageschluessel` und einen Leistungszeitraum, alle drei
`not null` — und alle drei sind Nutzerentscheidungen. Welche Kostenart ein
Beleg trifft, entscheidet nach ADR 0028 der Nutzer, wo es mehrdeutig ist; wie
verteilt wird, nach ADR 0021.

## Entscheidung

`POST /api/belege/{id}/bestaetigen` nimmt die bestaetigten Kopfdaten und die
Positionen entgegen, schreibt `kostenposition` und setzt
`vom_nutzer_geprueft = true`.

Geprueft wird mit derselben Strenge wie in `hindernisse()`: jede Position
braucht einen Schluessel, eine Direktzuordnung ihre Wohnung, eine externe
Abrechnung ihre Betraege je Wohnung, und die Positionssumme darf den
Rechnungsbetrag nicht uebersteigen. **Alle Maengel auf einmal**, nicht der
erste.

Ein zweites Bestaetigen wird mit 409 abgewiesen.

Ohne Transaktion. Scheitert ein Schritt, werden die bereits geschriebenen
Zeilen wieder entfernt.

## Begruendung

Regel 8 sagt: kein Dokument verlaesst das System ohne Freigabe, und der
Uebergang zu geprueft ist immer eine Nutzerhandlung. Waere das ein Feld, das
beim Hochladen mitgesetzt wird, waere die Regel eine Beschriftung.

Die Pruefung wiederholt bewusst, was `hindernisse()` spaeter ohnehin prueft.
Das ist keine doppelte Buchfuehrung, sondern ein anderer Zeitpunkt: `hindernisse()`
meldet beim Rechnen, dass etwas fehlt, hier wird verhindert, dass es
ueberhaupt hineinkommt. Ein Beleg, der als geprueft gespeichert ist und
trotzdem die Abrechnung blockiert, waere die schlechteste Kombination.

Alle Maengel auf einmal, weil ein Formular sonst siebenmal hintereinander eine
einzelne Absage bekommt.

409 beim zweiten Mal, weil ein wiederholtes Bestaetigen die Positionen
verdoppeln wuerde. Ein Beleg zu aendern, der schon geprueft ist, ist eine
andere Handlung und braucht eine andere Entscheidung.

Die Summenprobe prueft nur **nach oben**. Positionen, die weniger ergeben als
die Rechnung, sind ueblich: nicht jede Zeile einer Rechnung ist umlagefaehig.
Mehr als die Rechnung koennen sie nie sein.

Bei externer Abrechnung wird die Summe der Betraege je Wohnung gegen die
Position geprueft, aber **nichts nachgerechnet**. Der Messdienst hat verteilt;
das steht so im Kommentar an `kostenposition_einheit` seit Migration 0008.

## Verworfene Alternativen

**Beim Hochladen gleich bestaetigen, wenn die Konfidenz hoch genug ist.**
Bequem und regelwidrig. Regel 8 kennt keine Schwelle, ab der die Freigabe
entfaellt, und ADR 0037 sagt ausdruecklich, eine Konfidenz unter 1,00 heisse
nachsehen und nicht falsch.

**Eine Postgres-Funktion fuer eine echte Transaktion.** Waere sauberer.
AGENTS.md verbietet „Supabase-Funktionen jenseits Auth, Storage und RLS"; das
meint Plattformfunktionen und nicht SQL, aber der Punkt ist eine eigene
Entscheidung und kein Nebenbei. Erst ohne, mit Aufraeumen bei Fehlschlag.

**Beim ersten Mangel abbrechen.** Weniger Code und in der Benutzung
unertraeglich.

**Die Kostenart ueber ihre Kennung statt ueber den Code annehmen.** Haette der
Oberflaeche eine Kennung aufgezwungen, die sie sonst nirgends braucht. Der Code
steht im Katalog und ist lesbar.

## Folgen

Die Umlageschluessel stehen als Liste in `lib/server/bestaetigen.ts`, weil das
Enum aus der Datenbank in TypeScript nicht unmittelbar verfuegbar ist. Zweite
Liste, zweiter Ort — mit demselben Risiko, das ADR 0050 und 0051 anderswo
vermeiden. Hier ist sie in Kauf genommen, weil ein falscher Wert von der
Datenbank abgewiesen wird und der Fehler damit nicht still bleibt.

Siebzehn Testfaelle, davon neun ohne Datenbank: die Maengelliste ist eine reine
Funktion und laesst sich einzeln pruefen. Die uebrigen acht laufen gegen die
Uebungsdatenbank, darunter zwei, die nachweisen, dass ein Fehlschlag keine
halb bestaetigte Zeile hinterlaesst.

`api_routen` steht bei drei.

2026-09-08: **Die Bestaetigung laesst sich zuruecknehmen.** Sie war hier
einmalig und ohne Rueckweg gebaut, und damit waere ein Tippfehler im Betrag
dauerhaft gewesen. ADR 0021 verlangt ausdruecklich, dass erneutes Oeffnen die
Bestaetigung zuruecknimmt; dieser Weg fehlte. `DELETE` an derselben Route
loescht die Kostenpositionen und setzt `vom_nutzer_geprueft` zurueck. Die
Grenze ist ADR 0054: steht fuer das Haus ein Rechenstand ueber dem Entwurf,
bleibt der Beleg, wie er ist. Siehe ADR 0065.

2026-09-08: **Ein Beleg im Eingang laesst sich nicht bestaetigen.** Seit
Migration 0019 darf `beleg.objekt_id` leer sein; `kostenposition.objekt_id` ist
es nicht. Die Absage nennt den Schritt, der fehlt, statt einer Verletzung eines
Constraints.

## Offene Punkte

**Einen bestaetigten Beleg zu aendern ist nicht vorgesehen.** Wer sich vertan
hat, hat heute keinen Weg zurueck ausser ueber die Datenbank. Das ist die
naechste Frage, die ein echter Nutzer stellt.

**Die Wohnungen werden nicht gegen das Objekt des Belegs geprueft.** Eine
Einheit aus einem anderen eigenen Objekt wuerde durchgehen; die Zugriffsregel
faengt nur fremde. Die Datenbank hat dafuer keine Bedingung, und `hindernisse()`
merkt es spaeter. Zu schliessen, wenn es das erste Mal vorkommt.

**Der Leistungszeitraum wird nicht gegen das Wirtschaftsjahr geprueft.** Eine
Position kann in einem Jahr liegen, das nie abgerechnet wird. Das ist zulaessig
und faellt beim Rechnen auf.
