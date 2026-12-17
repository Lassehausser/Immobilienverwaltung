---
id: 0209
titel: „Miete anpassen" steht am Objekt je laufendem Mietverhältnis, und die Stufe von Hand bleibt für die Mietgeschichte
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/miete-anpassen.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - components/mietverhaeltnisse-erfassung.tsx
  - app/anbindung/client.ts
  - app/anbindung/http.ts
  - app/anbindung/mock.ts
verwandt: [0111, 0119, 0132, 0156]
ersetzt:
geprueft: nein
---

## Kontext

Eine Mietanpassung ließ sich bis zum 2026-09-22 nur aus einem hochgeladenen
Schreiben erzeugen. Seit PR #305 (Issue #209) gibt es den Serverweg ohne
Schreiben: `POST /api/objekte/[id]/mietanpassungen` hält eine Anpassung mit
Anlass und Stichtag fest, setzt die Stufen und stellt, wenn der Anlass es
verlangt, die Frage „Hat der Mieter zugestimmt?" (ADR 0119). Die Oberfläche
hatte dafür keinen Ort (Issue #288).

Daneben gibt es seit ADR 0132 in der Mietermaske „Erhöhung ab einem Stichtag":
eine weitere Kaltmietstufe von Hand, ohne Anlass und ohne Zustimmungsfrage.
Issue #288 fragt, ob beide Wege nebeneinander bleiben sollen: zwei Wege zum
selben Ziel, von denen einer den Anlass verliert.

## Entscheidung

**„Miete anpassen" steht auf der Seite des Objekts, unter „Mietverhältnisse",
je laufendem Mietverhältnis.** Ein Klick öffnet darunter das Formular: Anlass
als Auswahl, Stichtag und die neuen Beträge für Kaltmiete, Betriebs- und
Heizkostenvorauszahlung. Leer heißt: dieser Betrag bleibt. Mindestens einer
muss neu sein. Danach erscheint die Zustimmungsfrage am Haus, wenn der Anlass
sie braucht.

**Der alte Weg bleibt.** „Erhöhung ab einem Stichtag" in der Mietermaske ist
für das Nachtragen einer Mietgeschichte da, vor allem beim Einrichten. Ihr
Infotext verweist für eine neue Anpassung auf „Miete anpassen".
Entscheidung des Projektinhabers vom 2026-09-24.

## Begründung

**Am Objekt, weil dort die Zustimmungsfrage steht.** Der Projektinhaber hat
am 2026-09-19 entschieden, dass „Hat der Mieter zugestimmt?" am Haus unter den
Mietverhältnissen erscheint. Die Anpassung, die sie auslöst, steht direkt
darüber, und der Vermieter sieht beides auf einer Seite.

**Der alte Weg bleibt, weil er etwas anderes tut.** Wer ein Haus einrichtet,
dessen Miete sich 2015, 2019 und 2023 geändert hat, trägt Stufen ein, keine
Anpassungen: Anlass und Zustimmung von damals kennt er oft nicht mehr, und
eine Zustimmungsfrage zu 2015 wäre eine Frage ohne Nutzen. Eine neue Anpassung
dagegen hat einen Anlass, und der entscheidet, ob gefragt wird.

**Nur laufende Mietverhältnisse**, weil ein beendetes nicht mehr angepasst
wird.

## Verworfene Alternativen

**Nur noch „Miete anpassen", die Stufe von Hand entfällt.** Eine Mietgeschichte
ließe sich dann nur als Folge von Anpassungen nachtragen, jede mit einem
Anlass, den der Vermieter raten müsste. Vom Projektinhaber abgewählt.

**Das Formular in der Mietermaske.** Dort stehen die Stammdaten des Vertrags,
und die Maske speichert alles auf einmal; eine Anpassung ist ein einzelner
Vorgang mit eigener Rückmeldung.

**Das Schreiben an den Mieter gleich mit erzeugen.** Vorlage, Entwurf und
Versand sind ein eigener Bereich, den nur eine ausdrückliche Entscheidung
eröffnet (ADR 0111).

## Folgen

2026-09-24: `components/miete-anpassen.tsx` ist neu. Die Anbindung hat
`anpassungEintragen(objektId, eintrag)` mit dem Typ `Anpassungseintrag`; der
Mock bildet den Server nach, mit Stufen ab dem Stichtag und offener Zustimmung
nur bei `mieterhoehung`. `ANGEBUNDEN` führt den Aufruf, 50 von 59. Die
Objektseite lädt nach dem Eintragen den Bestand neu und die Zustimmungsfragen
darunter.

## Offene Punkte

2026-09-24: **Die bisherigen Beträge der Vorauszahlung** stehen im Formular
nicht daneben, nur die heutige Kaltmiete. Der Server liest sie am Stichtag
selbst; welche Stufe die Oberfläche als „heute" zeigen soll, wenn der Stichtag
in der Zukunft liegt, ist nicht entschieden.
