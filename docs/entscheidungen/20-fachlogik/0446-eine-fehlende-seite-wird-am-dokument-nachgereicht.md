---
id: 0446
titel: Eine fehlende Seite wird am Dokument selbst nachgereicht, auch an einer bestätigten Rechnung; der Hinweis auf eine fehlende Seite bleibt nach der Übernahme stehen, lässt sich wegklicken und erkennt auch einen Sprung in den Paragraphen
status: entschieden
datum: 2026-10-30
bereich: fachlogik
betrifft:
  - lib/beleg/zusammenfuegen.ts
  - lib/server/zusammenfuegen.ts
  - lib/server/nachreichen.ts
  - lib/server/fehlende-seiten.ts
  - lib/server/nachtrag.ts
  - lib/server/belege.ts
  - lib/server/bestaetigen.ts
  - app/api/belege/[id]/nachreichen/route.ts
  - app/api/belege/[id]/fehlende-seiten/route.ts
  - app/api/belege/[id]/rechnungsnachtrag/route.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0218, 0278, 0287, 0302, 0359, 0418]
ersetzt: 0435
geprueft: entfaellt
---

## Kontext

ADR 0435 erlaubt, eine nachgereichte Seite an einen übernommenen Mietvertrag
zu hängen. Der Weg dorthin hat drei Lücken, alle am Code von `main` 9a6085cd:

- **Die Seite findet ihr Dokument nicht.** Hochgeladen wird sie im
  allgemeinen Upload. Von selbst hängt sie sich nie an: das Anhängen beim
  Lesen sucht nur in derselben Station und nie an einem geprüften Kopf, und
  eine PDF sucht gar keinen Anschluss. Der Vermieter verbindet sie danach von
  Hand und wählt sie dafür aus einer Liste. Kommt sie aus einem anderen
  Schritt, lehnt der Server das ab (#1461). Hängt eine falsche Seite einmal
  an einem übernommenen Vertrag, lässt sie sich nicht mehr abtrennen.
- **Der Hinweis verschwindet.** Die fehlende Seite erkennt der Server an den
  Seitenzahlen (ADR 0278, Entscheidung 9). Gezeigt wird das nur im
  Prüfbildschirm des Mietvertrags vor der Übernahme, ohne einen Weg, etwas
  damit zu tun.
- **Nur der Mietvertrag nimmt eine Seite nach.** Jedes andere geprüfte
  Dokument weist ADR 0435 ab (Punkt 2).

Lasse am 2026-10-30, Issue #1464: ein Knopf „Nachreichen“ am Dokument, im
Prüfbildschirm und in der Dokumentensammlung, auch wenn der Server keine
Lücke vermutet; der Hinweis mit demselben Knopf und einem kleinen Kreuz zum
Wegklicken; der Sprung in den Paragraphen als weiteres Zeichen. An einem
bestätigten Dokument: Liefert die Seite etwas Neues oder tippt der Vermieter
etwas, ist es wieder zu prüfen und wird mit „Speichern“ wieder bestätigt;
liefert sie nichts Neues, hängt sie einfach am Dokument. Die alte
Bestätigung gilt dabei bis zum Speichern.

## Entscheidung

Die Punkte 1, 3, 4, 5, 6, 7 und 10 aus ADR 0435 gelten weiter. Punkt 2 und
Punkt 9 sind neu gefasst, die Punkte 11 bis 16 kommen dazu.

2. **Höchstens eines ist übernommen.** Das übernommene ist immer der Kopf.
   Übernommen sein darf ein Mietvertrag mit Mietverhältnis und, neu, ein
   Dokument mit dem Fragebogen der Rechnung, bestätigt oder ohne Karte
   übernommen. Jedes andere übernommene Dokument wird wie bisher abgewiesen.
   Das andere Dokument ist ungeprüft und trägt keine Angabe des Vermieters.
9. **Eingetragen wird nur, was der Vermieter übernimmt.** Am Mietvertrag nur
   in eine Lücke, wie bisher. Offen ist ein Nachtrag nur, solange die
   nachgereichte Seite etwas Neues liefert (Punkt 15). Liefert sie nichts,
   steht keine Frage da.
11. **Nachgereicht wird am Dokument.** „Nachreichen“ lädt eine Datei für genau
    dieses Dokument hoch, mit oder ohne Hinweis. Der Server ordnet nichts zu:
    die Seite kommt in den Schritt und zum Haus des Dokuments, wird mit
    dessen Fragebogen gelesen und erst danach angehängt, damit sie nach
    ihrer Seitenzahl einsortiert wird (Punkt 3). Bis dahin fasst sie kein
    Zusammenfügen an.
12. **Der Hinweis auf eine fehlende Seite gilt für das ganze Dokument**, vor
    und nach der Übernahme, und steht im Prüfbildschirm und auf der Seite des
    Dokuments. Er sperrt nichts (ADR 0278).
13. **Weggeklickt bleibt er weg, solange dieselbe Lücke besteht.** Ändert sich
    die Lücke, etwa weil nach dem Nachreichen eine andere Seite fehlt, steht
    der Hinweis wieder da.
14. **Drei Zeichen für eine fehlende Seite.** „Seite x von y“ und die Lücke in
    fortlaufenden Seitenzahlen wie bisher, und neu, am Mietvertrag, der
    Sprung in den Paragraphen: endet eine Seite mit § n und beginnt die
    nächste mit § m, wobei m größer als n + 1 ist, fehlt dazwischen
    vermutlich eine Seite. Er gilt nur, wo keine Seite eine Seitenzahl trägt;
    die Seitenzahl ist das stärkere Zeichen.
15. **Neu ist jeder Wert der Maske, den die nachgereichte Seite anders oder
    zusätzlich liefert** als die bestätigte Fassung. Ein Urteil, was davon
    erheblich ist, gibt es nicht.
16. **Eine bestätigte Rechnung bleibt bestätigt, bis der Vermieter
    speichert.** Liefert die Seite etwas Neues, ist sie wieder zu prüfen: die
    neuen Werte stehen in der Maske mit „prüfen“. „Speichern“ nimmt die
    Übernahme zurück und übernimmt neu, in einem Schritt (ADR 0359). Bis
    dahin zählen die alten Kostenzeilen; ohne Speichern bleiben sie. Nach
    dem Speichern ist der Nachtrag erledigt; lässt der Vermieter die neuen
    Werte liegen, ebenso.

Von Claude festgelegt, zur Bestätigung: die Fassung von Punkt 2 (welche
übernommenen Dokumente), der Mietvertrag ohne frei beschreibbare Maske
(Punkt 9 statt Lasses „tippt etwas in die Maske“), Punkt 13 und die
Bedingungen „keine Seitenzahl“ und „am Mietvertrag“ in Punkt 14.

## Begründung

**Warum am Dokument und nicht über den allgemeinen Upload.** Dort müsste der
Server raten, wohin die Seite gehört, über Namen, Wohnung oder Seitenzahl.
Ein falscher Treffer bliebe an einem übernommenen Dokument hängen. Am
Dokument steht das Ziel fest, und die Schrittgrenze aus #1461 stellt sich
nicht.

**Warum erst lesen, dann anhängen.** Die Reihenfolge der Blätter folgt der
gedruckten Seitenzahl (ADR 0435, Punkt 3), und die kennt der Server erst
nach dem Lesen. Eine fehlende Seite 4 gehört zwischen 3 und 5, nicht ans
Ende.

**Warum die Rechnung, und warum erst beim Speichern.** Eine Rechnung, der
eine Seite fehlte, hat oft Zeilen oder einen Betrag zu wenig. Das Zurücknehmen
einer Bestätigung entfernt ihre Kostenzeilen. Sofort zurückgenommen zählte die
Rechnung bis zum Speichern in keiner Abrechnung, und wer die Seite verlässt,
verlöre die Kosten still. ADR 0359 macht Zurücknehmen und neu Übernehmen
schon zu einem Schritt; hier wird er nur von der Seite aus angestoßen.

**Warum am Mietvertrag weiter nur der Nachtrag.** Am übernommenen Vertrag
hängt das Mietverhältnis mit Mietern, Stufen und später Zahlungen (ADR 0191).
Eine frei beschreibbare Maske legte es beim Speichern neu an. Der Nachtrag
füllt Lücken und zeigt Abweichungen; geändert wird in der Maske des
Mietverhältnisses (ADR 0435, Begründung).

**Warum der Hinweis an der Lücke hängt.** Weggeklickt heißt: diese Lücke ist
keine. Eine andere Lücke ist eine neue Aussage und soll gesehen werden.

**Warum der Paragraphensprung nur ohne Seitenzahl und am Mietvertrag.** Alte
Vordrucke tragen oft keine Seitenzahl, aber eine fortlaufende Gliederung. Wo
Seitenzahlen stehen, sagen sie mehr: ein Vordruck kann einen Paragraphen
auslassen, eine Seitenzählung kaum. Andere Dokumente tragen Paragraphen nur in
Anhängen wie Geschäftsbedingungen einer Rechnung; dort hieße ein Sprung
nichts über eine fehlende Seite.

## Verworfene Alternativen

**Die Seite aus dem allgemeinen Upload zuordnen lassen.** Siehe Begründung.
Lasse am 2026-10-30: unsicher, ob das zuverlässig trifft.

**Die Bestätigung sofort zurücknehmen.** Lasses erste Fassung. Für den
Vermieter dasselbe, aber mit einem Zwischenstand, in dem die Kosten fehlen.

**Den Hinweis auch in der Liste „Was fehlt“.** Lasse hat Prüfbildschirm und
Dokumentensammlung genannt.

**Satzabbruch, fehlende Unterschrift und leere Pflichtwerte als Zeichen.**
Lasse am 2026-10-30: nein.

**Die Schrittgrenze beim Nachreichen von Hand aufheben (#1461).** Bleibt für
den Randfall offen, dass die Seite schon anderswo liegt; mit Punkt 11 ist er
selten.

## Folgen

- 2026-10-30: Das Wegklicken liegt in `beleg.hinweis_antworten` am Kopf, unter
  einem Schlüssel aus der Lücke. Keine Migration.
- 2026-10-30: Bis zum Anhängen trägt die nachgereichte Seite den Vermerk
  `von_hand_geloest`; so fasst sie kein Zusammenfügen und kein Anhängen beim
  Lesen an.
- 2026-10-30: Wird die vereinigte Lesung eines übernommenen Dokuments neu
  gebildet, bleiben Art, Lieferant, Rechnungsnummer, Datum und Beträge am Kopf
  stehen (`bildeKopfNeu`). Vorher schrieb der Server sie aus der Lesung
  zurück; an einer bestätigten Rechnung hätte das die bestätigten Werte still
  ersetzt, während die Kostenzeilen blieben (Punkt 16).
- 2026-10-30: Die Oberfläche (Knopf, Kreuz, die neuen Werte in der Maske der
  Rechnung) ist Nicos Hälfte, Issue #1464.

## Offene Punkte

- [ ] Die eigene Abrechnung, die Messdienstabrechnung und die Mietanpassung
      nach der Übernahme. Heute weist der Server dort ab.
- [ ] Weitere Mieter, Sachen und das Mietende als Ergänzung am Mietvertrag
      (aus ADR 0435).
