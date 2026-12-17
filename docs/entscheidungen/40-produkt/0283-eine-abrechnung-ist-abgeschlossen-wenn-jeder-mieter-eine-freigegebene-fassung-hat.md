---
id: 0283
titel: Eine Abrechnung ist abgeschlossen, wenn jeder Mieter eine freigegebene Fassung hat; der Versand zählt nicht
status: entschieden
datum: 2026-10-05
bereich: produkt
betrifft:
  - lib/server/pruefung.ts
  - lib/vertrag.ts
  - components/start-uebersicht.tsx
  - app/(anwendung)/abrechnungen/page.tsx
  - app/(anwendung)/abrechnungen/[id]/page.tsx
grundlage: []
verwandt: [0045, 0054, 0066, 0205, 0243, 0246, 0282]
ersetzt:
geprueft: entfaellt
---

## Kontext

Eine Abrechnung bleibt in der Liste und im Kopf auf „Entwurf“, auch nachdem
jeder Mieter seine verschickt hat. Die Startseite meldet weiter
„Betriebskostenabrechnung {Jahr} steht an“ und irgendwann „Frist abgelaufen“,
obwohl alles rechtzeitig draußen ist (Issue #643, Durchsicht des
Abrechnungsablaufs am 2026-10-04).

Am Code nachgesehen: Die Freigabe und der Versand gehen seit ADR 0243 je
Mietverhältnis an eine Fassung des Dokuments (`ausgangsfassung`). Der Zustand
der Abrechnung (`abrechnung.status`) ist der Zustand des Rechenstands aus
ADR 0054 und wird nie weitergesetzt. Die Route, die ihn auf `geprueft` setzen
würde, ruft niemand auf. Die Startseite filtert auf `status = 'entwurf'`, also
bleibt jede Abrechnung für immer offen. Die Seite „Abschluss“ zählt die
verschickten Mieter heute selbst.

In der Sitzung vom 2026-10-05 standen zwei Antworten zur Wahl: abgeschlossen,
sobald jede Fassung freigegeben ist, oder erst, wenn der Versand bei jedem
Mieter eingetragen ist. Vorgeschlagen war der Versand. Lasse hat anders
entschieden: „sobald für jeden Mieter eine Betriebskostenabrechnung erstellt
ist und abgeschlossen wurde. Der Versand und die Kontrolle darüber steht nicht
in unserer Macht und ist die Verantwortung des Vermieters.“

## Entscheidung

**Die Abrechnung eines Hauses für ein Jahr ist abgeschlossen, sobald jedes
Mietverhältnis des geltenden Rechenstands eine freigegebene Fassung hat und bei
keinem eine neue Fassung in Arbeit ist. Ob und wie verschickt wurde, zählt
dafür nicht.**

1. **Freigegeben heißt: Zustand `geprueft` oder `versendet`.** Eine abgelöste
   Fassung (`ersetzt`) zählt nicht. Daneben muss es zu diesem Mietverhältnis
   eine geltende geben.
2. **Eine Fassung in Arbeit öffnet wieder.** Liegt bei einem Mieter ein Entwurf
   (das ist eine erzeugte und noch nicht freigegebene Fassung), ist die
   Abrechnung nicht abgeschlossen, bis er freigegeben ist. So öffnet eine
   Berichtigung nach ADR 0282 die Abrechnung von selbst und schließt sie wieder.
3. **Ohne Rechenstand oder ohne Mietverhältnis ist nichts abgeschlossen.** Ein
   Haus ohne Mieter im Jahr hat keine Abrechnung, die man abschließen könnte.
4. **Der Server leitet es beim Lesen ab und gibt es als eigene Angabe heraus**,
   `abgeschlossen` an jedem Entwurf der Abrechnungsliste. Gespeichert wird
   nichts, und `status` bleibt der Zustand des Rechenstands.
5. **Der Versand bleibt ein freiwilliger Vermerk.** „Versand eintragen“ gibt es
   weiter, für den Nachweis des Vermieters. Es entscheidet nichts.

## Begründung

Lasses Grund trägt: Die App sieht nicht, ob ein Brief angekommen ist. Was sie
sieht, ist, dass der Vermieter jede Abrechnung gelesen und freigegeben hat. Das
ist der letzte Schritt, für den sie zuständig ist. Eine Erinnerung, die erst
schweigt, wenn ein freiwilliger Vermerk gesetzt ist, mahnt jeden Vermieter, der
den Vermerk nicht setzt, für immer.

Abgeleitet und nicht gespeichert, weil es sonst zwei Quellen gäbe, die
auseinanderlaufen können: die Fassungen und ein Merker daneben. Abgeleitet
öffnet und schließt eine Berichtigung die Abrechnung von selbst, und es braucht
keine Migration.

Eine eigene Angabe und nicht `status`, weil `status` den Rechenstand meint und
ab `geprueft` einfriert (ADR 0054). Würde der Abschluss dort eingetragen, ließe
sich eine Berichtigung erst nach dem Ersetzen des Stands rechnen, und der
Rechenstand trüge eine Aussage über Dokumente, die er nicht kennt.

Am Server, weil die Oberfläche nicht rechnet (ADR 0045). Sie zählt die
verschickten Mieter auf der Seite „Abschluss“ heute selbst. Startseite, Liste
und Kopf brauchen dieselbe Antwort, und sie soll von einer Stelle kommen.

## Verworfene Alternativen

**Abgeschlossen erst, wenn bei jedem Mieter der Versand eingetragen ist.** Das
war der Vorschlag in der Sitzung. Lasse hat ihn verworfen: Der Versand liegt
außerhalb dessen, was die App weiß, und der Vermieter verantwortet ihn.

**`abrechnung.status` auf `geprueft` setzen, sobald alle Fassungen freigegeben
sind (die vorhandene Route `freigabe`).** Damit friert der Rechenstand ein
(ADR 0054), und jede Berichtigung müsste den Stand erst ersetzen. Außerdem
hieße `geprueft` dann zweierlei.

**Ein gespeicherter Zeitpunkt `abgeschlossen_am`.** Er müsste bei jeder
Berichtigung zurückgesetzt werden, von jedem Schreibweg, der eine Fassung
anlegt. Das ist genau die Anwendungsregel, die der nächste Schreibweg
vergisst.

## Folgen

Die Startseite meldet eine Abrechnung nicht mehr als anstehend, sobald sie
abgeschlossen ist, auch wenn kein Versand eingetragen ist. Den Fristhinweis
sieht der Vermieter dann nur noch, solange er nicht alles freigegeben hat. Ob er
danach rechtzeitig verschickt, verantwortet er.

In der Oberfläche liest die Startseite `abgeschlossen` statt `status`. Liste und
Kopf zeigen den Abschluss, und die Seite „Abschluss“ nimmt dieselbe Angabe,
statt selbst zu zählen.

2026-10-05: Gezählt werden nur Fassungen, die aus dem geltenden Rechenstand
erzeugt sind. Ändert sich das Ergebnis nach der Freigabe, entsteht ein neuer
Stand, und die bisherigen Fassungen tragen Zahlen, die nicht mehr gelten. Die
Abrechnung ist dann wieder offen, bis jeder Mieter eine Fassung aus dem neuen
Stand freigegeben hat. Gefunden in der Durchsicht vor dem Einreichen.

2026-10-05: Die offenen Punkte der Startseite (ADR 0273) fragen dieselbe
Regel. Liste und Startseite rufen dafür eine Funktion,
`abgeschlosseneStaende` in `lib/abschluss.ts`; vorher fragte die Startseite
`status` und zeigte ein abgeschlossenes Jahr weiter als fällig (Issue #664).

## Offene Punkte

- Die Route `POST /api/abrechnungen/[id]/freigabe` ruft niemand auf. Ob sie
  bleibt, entscheidet diese ADR nicht.
- Der Knopf „Entwurf exportieren“ ist gesperrt („Kommt mit der Freigabe“). Was
  er nach dem Abschluss anbietet, regelt diese ADR nicht.
