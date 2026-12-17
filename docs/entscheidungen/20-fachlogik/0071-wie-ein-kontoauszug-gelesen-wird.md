---
id: 0071
titel: Ein Kontoauszug wird stufenweise gelesen, und was ein Modell daraus liest, ist ein Vorschlag
status: entschieden
datum: 2026-09-08
bereich: fachlogik
betrifft:
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/sortierung.ts
  - supabase/migrations/0025_umsatz_kennt_seinen_beleg.sql
grundlage: []
verwandt: [0036, 0037, 0038, 0040, 0052, 0061]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0061 laesst eine Frage ausdruecklich offen. Regel C10 sagt, eine
Auszugsdatei werde "geparst, nicht gedeutet", und fuegt an: "Eine eingescannte
oder als PDF gedruckte Auszugsseite ist etwas anderes als eine Datenexportdatei
und faellt nicht unter diese Regel; ob sie ueberhaupt angenommen wird, ist
offen."

Beim Review der Migrationen zur Bankanbindung wurde sie beantwortet: PDF-Auszuege
sollen angenommen werden, weil nicht jede Bank einen Datenexport anbietet. Der
Weg soll dem folgen, der fuer Rechnungen entsteht — erst die Textebene des PDF,
und nur wenn dort nichts zu holen ist, das Modell.

Damit trifft der Auszug auf drei Festlegungen, die bisher nebeneinander stehen
und fuer ihn nicht zusammengefuehrt sind.

ADR 0038 verlangt, dass strukturiert vorliegende Daten ausgelesen und **kein
Modell gefragt** wird, und dass ein gescheiterter Ausleser sich meldet, statt
still auf das Bild auszuweichen. Begruendet ist das mit dem schlechtesten
Ausgang: "exakte Zahlen liegen vor, werden nicht benutzt, und niemand erfaehrt
davon."

ADR 0040 fuehrt `kontoauszug` im **Sperrfach**. Das Feldverzeichnis gibt ihm
leere Pflicht- und Kannlisten, die Konfidenz ist null und heisst "keine
Aussage". Der Kommentar dort nennt ihn "das Dokument mit den meisten fremden
Personendaten je Blatt". Das Sperrfach heisst nach ADR 0040 nicht "nicht
lesen", sondern: eine Kostenzeile darf daraus nie entstehen.

ADR 0052 trennt Vorschlag und Bestaetigung: eine Modellantwort kann der
Uebergang zu Zahlen, mit denen gerechnet wird, nicht sein.

Ungeklaert war bisher, ob ein Auszug ueberhaupt etwas erzeugen darf, wenn er im
Sperrfach liegt, und woran man einer einzelnen Umsatzzeile spaeter ansieht, ob
sie ausgelesen oder gedeutet wurde.

## Entscheidung

Ein Kontoauszug wird in Stufen gelesen, und die Reihenfolge ist bindend:

1. **Strukturiert.** Liegt der Auszug als CAMT.053 oder als Datenexport vor,
   wird er ausgelesen. Kein Modell.
2. **Textebene.** Traegt ein PDF eine Textebene, wird aus ihr gelesen. Kein
   Modell.
3. **Modell.** Erst wenn beides nichts hergibt, geht die Datei an das Modell.

Nie andersherum, und nie am Vorhandenen vorbei. Scheitert eine Stufe, obwohl
ihre Voraussetzung erkennbar vorlag — eine Auszugsdatei, die sich nicht
auslesen laesst —, wird das gemeldet und nicht stillschweigend an die naechste
Stufe durchgereicht. Das ist ADR 0038, angewandt auf den Auszug.

**Das Sperrfach bleibt.** Aus einem Kontoauszug entsteht nie eine
Kostenposition. Er darf `kontoumsatz`-Zeilen erzeugen; das ist ein anderer Weg
und keine Aufweichung. Ein Auszug belegt eine Zahlung, keine Kosten — genau die
Unterscheidung, aus der das Sperrfach entstanden ist.

**Was ein Modell aus einem Auszug liest, ist ein Vorschlag.** Aus einer
Umsatzzeile wird erst durch die Bestaetigung des Vermieters eine Zahlung, nach
dem Muster von ADR 0052. Es gibt keine Konfidenzschwelle, ab der dieser Schritt
entfaellt.

**Jede Umsatzzeile aus einer Datei traegt die Kennung ihres Belegs.** Ueber sie
haengt sie an `beleg_extraktion` und damit an der Herkunft, die dort ohnehin
schon gefuehrt wird. Woran eine Zeile spaeter zu erkennen ist, ob sie
ausgelesen oder gedeutet wurde, ist damit beantwortet, ohne eine zweite
Werteliste anzulegen.

## Begruendung

Die Stufenfolge ist nicht Bequemlichkeit, sondern das Ergebnis aus ADR 0038.
Ein Auszug, den die Bank als Datei ausgibt, traegt exakte Zahlen. Sie durch ein
Modell zu schicken, ersetzt Gewissheit durch Wahrscheinlichkeit — und zwar
unbemerkt, weil das Ergebnis genauso aussieht. Das ist teurer als jeder
Erkennungsfehler, den man sieht.

Die Meldung bei gescheiterter Stufe steht hier aus demselben Grund. Der stille
Rueckfall ist die Fehlerrichtung, die niemandem auffaellt.

Das Sperrfach ausdruecklich zu bestaetigen, statt es zu uebergehen, ist noetig,
weil die naheliegende Lesart falsch waere: dass ein Dokument im Sperrfach eben
nichts erzeugen darf. ADR 0040 sagt etwas anderes, und ohne diesen Satz haette
der naechste Leser die Wahl zwischen zwei Auslegungen.

Die Belegkennung an der Umsatzzeile statt eines feineren Herkunftsmerkmals
folgt Migration 0013. Dort steht, warum die gueltige Liste der Herkuenfte
**nicht** in der Datenbank wiederholt wird: "zwei Listen an zwei Orten laufen
auseinander, und die Abweichung faellt genau dann auf, wenn sie schadet." Die
Herkunft steht schon an `beleg_extraktion`; sie ein zweites Mal an
`kontoumsatz` zu fuehren, hiesse sie zweimal pflegen.

## Verworfene Alternativen

**PDF-Auszuege gar nicht annehmen.** Waere die einfachste Regel und haette C10
in seiner strengen Lesart bestaetigt. Verworfen, weil nicht jede Bank einen
Datenexport anbietet und der Vermieter dann ohne Weg dasteht — und weil der
Dateiweg nach ADR 0061 gerade der ist, der ohne Aggregator funktioniert.

**Ein eigenes Herkunftsmerkmal an `kontoumsatz`**, das zwischen ausgelesen,
aus der Textebene gelesen und gedeutet unterscheidet. Naheliegend und
ausdruecklich verworfen: dieselbe Unterscheidung steht bereits an
`beleg_extraktion.herkunft`, und ihre gueltigen Werte stehen in TypeScript.
Eine zweite Liste in der Datenbank waere die Doppelpflege, vor der Migration
0013 warnt.

**Das Sperrfach fuer Kontoauszuege aufheben.** Haette die Modellantwort
unmittelbar zu Kostenzeilen werden lassen. Verworfen, weil ein Auszug keine
Kosten belegt, sondern eine Zahlung. Die beiden zu vermischen waere ein
Fachfehler und kein Bequemlichkeitsgewinn.

**Eine Konfidenzschwelle, ab der die Bestaetigung entfaellt.** Dieselbe
Alternative hat ADR 0052 schon verworfen: "Regel 8 kennt keine Schwelle, ab der
die Freigabe entfaellt." Hier gilt sie unveraendert.

## Folgen

2026-09-08: `kontoumsatz` bekommt eine Spalte fuer die Belegkennung,
Migration 0025, mit Elternpruefung in der Zugriffsregel.

2026-09-08: `lib/beleg/sortierung.ts` braucht einen Zweig fuer Auszugsdateien.
Heute kennt es nur E-Rechnung, abgelehnt und den Modellweg; eine `text/csv`
wuerde von `medientyp()` abgewiesen, obwohl Migration 0022 sie im Bucket
zulaesst. Die Pruefung laeuft vor dem Hochladen, es entsteht also keine
verwaiste Datei — der Bucketeintrag ist bis zum Einleser wirkungslos.

2026-09-08: `kontoauszug` hat im Feldverzeichnis leere Pflicht- und Kannlisten.
Wer den Auszug ans Modell gibt, braucht ein eigenes Ausgabeschema; das
vorhandene beschreibt Rechnungen.

## Offene Punkte

2026-09-08: **Blockierend — die Uebermittlung an das Modell.** ADR 0036 haelt
fest, dass der Auftragsverarbeitungsvertrag mit Mistral nicht geschlossen und
nicht gelesen ist. Ein Kontoauszug traegt Namen und Kontoverbindungen von
Mietern, die weder unser Vertragspartner sind noch eingewilligt haben; ADR 0061
B3 verlangt dafuer Rechtsgrundlage und Information nach Art. 14 DSGVO vor dem
ersten echten Abruf. Beides zusammen heisst: **kein echter Kontoauszug geht an
das Modell, bevor beides geklaert ist.** Die Stufen 1 und 2 sind davon nicht
beruehrt, sie verlassen das System nicht.

2026-09-08: **Keine Gegenrechnung.** Fuer Rechnungen entsteht die Konfidenz
nach ADR 0037 aus deterministischer Nachrechnung. Fuer einen Auszug gibt es
keine; die naheliegende — Anfangssaldo plus Summe der Umsaetze ergibt den
Endsaldo — ist nirgends beschrieben und setzt voraus, dass beide Salden gelesen
werden. Ohne sie ist die Konfidenz nach ADR 0040 null und heisst "keine
Aussage".

2026-09-08: **Keine Messstrecke.** `docs/fachwissen/belege-messstrecke.md`
beschraenkt sich ausdruecklich auf Rechnungen. Nach dem Muster von ADR 0036
gehoert gemessen und nicht angenommen, ob das Modell einen Auszug brauchbar
liest. Fuer CAMT.053 gibt es oeffentliche Musterdateien; fuer einen gedruckten
Auszug muessten Sollwerte von Hand entstehen.

2026-09-08: **Welche Auszugsformate angenommen werden**, ist nicht entschieden.
CAMT.053 geht durch den Bucket, seit E-Rechnungen XML zulassen; `text/csv` kam
mit Migration 0022 dazu. Die CSV-Spalten unterscheiden sich je Institut, MT940
ist gar nicht zugelassen. Das entscheidet, wie zuverlaessig Stufe 1 traegt.
