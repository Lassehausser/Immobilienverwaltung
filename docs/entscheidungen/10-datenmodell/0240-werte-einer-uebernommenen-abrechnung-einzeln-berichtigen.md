---
id: 0240
titel: Die Werte einer übernommenen eigenen Abrechnung berichtigt der Vermieter einzeln, jederzeit, und jede Berichtigung steht im Feldabgleich
status: entschieden
datum: 2026-10-01
bereich: datenmodell
betrifft:
  - lib/server/eigene-abrechnung.ts
  - lib/server/feldabgleich.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/abrechnung-uebernahme/route.ts
grundlage: []
verwandt: [0040, 0098, 0173, 0206, 0216]
ersetzt:
geprueft: nein
---

## Kontext

Seit ADR 0216 und Issue #476 zeigt der Schritt „Umlage" je übernommener eigener
Abrechnung die gespeicherten Werte: Zeitraum, Vorauszahlungen, Nachzahlung oder
Guthaben und je Position Kostenart, Schlüssel und Betrag. ADR 0216, Punkt 1
verlangt dazu „einen Weg zum Berichtigen". Für Kostenart und Schlüssel gibt es
ihn, über die Praxis. Für Beträge und Zeitraum gibt es keinen: eine zweite
Übernahme weist der Server mit `bereits_bestaetigt` ab, und das Zurücknehmen
der Bestätigung lässt die Zeile in `eigene_abrechnung` stehen (Issue #529).

Seit dem 2026-09-30 (PR #534) übernimmt die Software eine durchweg klar
gelesene Abrechnung ganz ohne Karte. Die Umlage ist damit oft der erste Ort,
an dem der Vermieter die gelesenen Zahlen überhaupt sieht.

Issue #529 bot zwei Wege an: die ganze Übernahme zurücknehmen und neu
übernehmen, oder einzelne Felder berichtigen. Lasse hat am 2026-10-01 den
zweiten gewählt: einzelne Zahlen direkt in der Umlage.

Am Code geprüft, ebenfalls am 2026-10-01: die Beträge einer eigenen Abrechnung
liest außer der Anzeige in der Umlage niemand. Migration 0039 nennt die Tabelle
ausdrücklich „Beleglage, nie Rechengrundlage", aus ihr entsteht keine
`kostenposition` (ADR 0040, ADR 0098), und die Umlagepraxis hängt an Schlüssel
und Grundanteil, nicht an Beträgen.

## Entscheidung

**Der Vermieter berichtigt die gespeicherten Werte einer übernommenen eigenen
Abrechnung einzeln, an jedem Blatt und zu jeder Zeit. Jede Berichtigung legt im
Feldabgleich je geändertem Feld eine Zeile ab.**

Im Einzelnen:

1. **Berichtigbar sind** der Zeitraum (von und bis), die Vorauszahlungen, die
   Nachzahlung oder das Guthaben und je Position der Betrag des ganzen Hauses
   und der Betrag der Wohnung. Kostenart und Schlüssel bleiben bei der Praxis,
   wie heute. Der Text der Kostenart bleibt, wie er auf dem Blatt steht
   (ADR 0015).
2. **Jederzeit, auch nach bestätigter Umlage.** Eine Sperre schützte nichts,
   weil nichts aus diesen Beträgen rechnet. Ein Zeitraum, dessen Ende in ein
   anderes Jahr fällt, nimmt das Blatt in die Umlage dieses Jahres mit. Die
   bestätigte Praxis des bisherigen Jahres bleibt stehen.
3. **Eine Berichtigung bestätigt das Blatt nicht.** Ein ungeprüft übernommenes
   Blatt bleibt ungeprüft, bis der Vermieter die Umlage des Hauses bestätigt
   (ADR 0216, Punkt 2). Wer eine Zahl berichtigt, hat diese eine angesehen,
   nicht alle anderen.
4. **Der Feldabgleich hält jede Berichtigung fest**, mit `angesehen` wahr: als
   vorgeschlagen den bisher gespeicherten Wert, als eingegeben den neuen, als
   gelesen den Wert der Lesung, soweit der erste Abgleich das Feld kennt. Es
   entsteht nur für geänderte Felder eine Zeile. Anders als bei einer
   Übernahme (ADR 0173, Punkt 1) ist ein nicht angefasstes Feld hier kein
   Messpunkt: es wurde nicht geprüft, nur nicht geändert.
5. **Der Server ändert nur, was die Anfrage nennt.** Ein fehlendes Feld bleibt,
   wie es ist, `null` leert es. Der Zeitraum muss gültig bleiben. Fiele er mit
   einer anderen Abrechnung derselben Wohnung und desselben Zeitraums zusammen,
   wird die Berichtigung abgewiesen.
6. **Kein Wert zieht einen anderen nach.** Wer einen Positionsbetrag berichtigt,
   ändert damit nicht die Nachzahlung. Jede Zahl steht für das, was auf dem
   Blatt steht, und die Summenprobe bleibt ein Hinweis.

## Begründung

**Eine Zahl, ein Handgriff.** Der Fall aus #529 ist eine vertippte oder falsch
gelesene Zahl. Dafür die ganze Übernahme zurückzunehmen und das Blatt noch
einmal auf der Karte durchzugehen, prüft alles ein zweites Mal, um eines zu
ändern — genau die doppelte Prüfung, die ADR 0216 abgeschafft hat.

**Keine Sperre ohne Folge, die sie schützt.** Sperren kennt dieses Repository
dort, wo auf einem Wert etwas aufbaut: ein freigegebener Stand, eine
Kostenposition. Auf den Beträgen einer eigenen Abrechnung baut nichts auf.

**Der Abgleich ist der Grund, warum es überhaupt einen eigenen Weg gibt.** Ein
stilles Überschreiben der Zeile ginge schneller, aber dann verschwände die
wertvollste Auskunft über das Lesen: dass ein Wert falsch war und wie sicher
das Modell sich dabei war (ADR 0173).

## Verworfene Alternativen

**Die Übernahme zurücknehmen und neu übernehmen.** Der erste Vorschlag aus
#529. Von Lasse am 2026-10-01 verworfen, weil für eine Zahl das ganze Blatt neu
durchgegangen werden müsste.

**Berichtigen nur bis zur Bestätigung der Umlage.** Gleicht dem Muster
„geprüft heißt gesperrt", schützt hier aber nichts und ließe einen Tippfehler,
der erst später auffällt, für immer stehen.

**Die Berichtigung als Bestätigung des Blattes werten.** Bequemer, weil ein
Handgriff weniger. Aber dann bestätigte eine einzelne Zahl alle anderen Werte
mit, die niemand angesehen hat.

## Folgen

- Ein neuer Weg am Server berichtigt die Werte einer übernommenen eigenen
  Abrechnung und schreibt den Feldabgleich. `uebernimmAbrechnung` bleibt, wie
  es ist, und weist eine zweite Übernahme weiter ab.
- Der Feldabgleich der eigenen Abrechnung kennt danach mehr Felder als den
  Zeitraum: Vorauszahlung, Saldo und je Position die beiden Beträge.
- Die Anzeige in der Umlage gehört der Oberfläche und folgt in einem Auftrag an
  sie.
- 2026-10-06: ADR 0309 (Issue #732): Kostenart und Schlüssel einer Zeile sind
  jetzt doch über diesen Weg berichtigbar, und eine fehlende Zeile wird von
  Hand nachgetragen. Punkt 1 gilt an dieser Stelle nicht mehr. Die Wahl
  bestätigt die Praxis der Kostenarten der Zeile.

## Offene Punkte

- Die Bezugsgrößen des Blattes (Gesamtfläche, Personen, Fläche der Wohnung)
  zeigt die Umlage heute nicht, also sind sie hier nicht berichtigbar. Kommen
  sie in die Anzeige, gehören sie in denselben Weg.
