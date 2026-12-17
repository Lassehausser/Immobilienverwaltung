---
id: 0272
titel: Eine Einheit hat im selben Abrechnungszeitraum eine eigene Abrechnung je Nutzungszeitraum
status: entschieden
datum: 2026-10-04
bereich: datenmodell
betrifft:
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/praxis.ts
  - lib/server/eigene-abrechnung.ts
  - lib/vertrag.ts
  - supabase/migrations/
grundlage:
verwandt: [0040, 0098, 0206, 0240, 0271]
ersetzt:
geprueft: nein
---

## Kontext

Eine übernommene eigene Abrechnung ist je Objekt, Einheit und
Abrechnungszeitraum eindeutig (`ea_je_wohnung_und_zeitraum_einmal`,
Migration 0039). Gedacht war das gegen eine doppelt hochgeladene oder eine
berichtigt nachgereichte Abrechnung: erst die alte zurücknehmen, dann die neue
übernehmen.

Bei einem Mieterwechsel im Jahr gibt es aber regelmäßig **zwei** Abrechnungen
für dieselbe Einheit und denselben Abrechnungszeitraum, eine je Mieter. Beide
nennen den Abrechnungszeitraum des Objekts, etwa 01.01.–31.12.2024, und
darunter den Zeitraum, für den dieser Mieter abgerechnet wird. Die zweite lässt
sich heute nicht übernehmen. Weil der Server vorher nicht nachsieht, lehnt die
Datenbank ab, und der Vermieter liest „Beim Server ist etwas schiefgegangen,
nicht bei Ihren Angaben“ (Issue #632).

Den Namen des Mieters liest das Schema der eigenen Abrechnung bewusst nicht
(ADR 0098, Datensparsamkeit). Er kommt als Merkmal deshalb nicht in Frage.

Dazu ein zweiter, seltener Fall: scheitert nach dem Anlegen der Abrechnung der
Vermerk am Beleg, bleibt die Abrechnung stehen, und jeder weitere Versuch
scheitert an `ea_je_beleg_einmal`.

Festlegung des Projektinhabers am 2026-10-04: zwei Abrechnungen einer Einheit
im selben Jahr sind erlaubt, wenn sie verschiedene Teile des Jahres abdecken.

## Entscheidung

**Je Einheit und Abrechnungszeitraum darf es mehrere eigene Abrechnungen
geben, solange sich ihre Nutzungszeiträume nicht überschneiden.**

1. **Gelesen wird der Nutzungszeitraum** des Mieters von der Abrechnung, mit
   Fundstelle, wie der Abrechnungszeitraum. Steht keiner auf dem Blatt, ist er
   leer.
2. **Leer heißt: der ganze Abrechnungszeitraum.** Eine Abrechnung ohne
   Nutzungszeitraum belegt das ganze Jahr, wie heute.
3. **Der Nutzungszeitraum liegt im Abrechnungszeitraum.** Sonst lehnt der
   Server mit Satz ab.
4. **Überschneiden sich zwei Abrechnungen derselben Einheit**, lehnt der Server
   vor dem Anlegen ab, mit eigenem Code und einem Satz, der die vorhandene
   Abrechnung nennt und beide Wege sagt: ist es eine berichtigte Fassung, die
   alte zurücknehmen; gehört sie zu einem anderen Mieter, dessen
   Nutzungszeitraum eintragen. Dasselbe gilt für die Berichtigung (ADR 0240).
5. **Die Datenbank hält dieselbe Regel**, als Ausschlussbedingung über den
   Nutzungszeitraum statt der Eindeutigkeit je Zeitraum. Eine Abrechnung ohne
   zugeordnete Einheit bleibt davon frei, wie heute.
6. **Anlegen und Vermerk am Beleg gelingen zusammen oder gar nicht.** Scheitert
   der Vermerk, wird die eben angelegte Abrechnung wieder entfernt.

## Begründung

**Warum der Nutzungszeitraum.** Er unterscheidet die beiden Abrechnungen eines
Mieterwechsels genau und ist kein personenbezogenes Merkmal. Eine doppelt
hochgeladene Abrechnung hat denselben Nutzungszeitraum und wird weiter
abgewiesen, jetzt mit einem Satz statt eines Serverfehlers.

**Warum leer als ganzes Jahr.** Die meisten Abrechnungen ohne Mieterwechsel
nennen keinen eigenen Nutzungszeitraum. Leer als „unbekannt, also frei“ zu
lesen, ließe zwei gleiche Abrechnungen nebeneinander zu.

**Warum vorher nachsehen.** Die Absage der Datenbank kommt als Serverfehler
an. Nur der Server kennt an dieser Stelle die vorhandene Abrechnung und kann
sie nennen.

## Verworfene Alternativen

**Nur eine klare Meldung, eine Abrechnung je Einheit und Jahr bleibt.** Der
Mieterwechsel ginge dann nie; der einzige Ausweg wäre, die Einheit leer zu
lassen.

**Zuordnung zum Mietverhältnis statt zum Nutzungszeitraum.** Bräuchte den
Namen des Mieters vom Blatt, und den liest das Schema nicht (ADR 0098).

**Die Eindeutigkeit ganz streichen.** Dann fiele eine doppelt hochgeladene
Abrechnung nicht mehr auf.

## Folgen

- Das Schema der eigenen Abrechnung bekommt `nutzungszeitraum_von`,
  `nutzungszeitraum_bis` und eine Fundstelle; `eigene_abrechnung` zwei
  Spalten, eine neue Migration ersetzt `ea_je_wohnung_und_zeitraum_einmal`.
- Vorschlag, Übernahme und Berichtigung tragen den Nutzungszeitraum; der
  Prüfbildschirm zeigt ihn als Feld, wenn er gelesen ist oder die Absage aus
  Punkt 4 kam.
- Wer eigene Abrechnungen je Einheit und Zeitraum liest, muss mit mehreren
  rechnen.
- Ein gelesener Nutzungszeitraum, der nicht aufgeht oder nicht im
  Abrechnungszeitraum liegt, wird verworfen und bekommt einen leichten Befund
  (`eigene_nutzungszeitraum_unstimmig`, nach ADR 0155 `werte_widersprechen`).
- Die Umlagepraxis zählt für ihre Vollständigkeit Einheiten statt Blätter
  (`fasseBlaetterZusammen`): zwei Blätter derselben Einheit decken eine
  Einheit, nicht zwei.
- 2026-10-07: Seit ADR 0324 liest das Schema der eigenen Abrechnung den Namen
  des Mieters. Der Grund aus dem Kontext und aus der verworfenen Alternative
  „Zuordnung zum Mietverhältnis statt zum Nutzungszeitraum“ ist damit
  entfallen. Ob der Name die zweite Abrechnung einer Wohnung dem richtigen
  Mietverhältnis zuordnet, ist nicht entschieden (ADR 0324, offener Punkt);
  bis dahin gilt der Nutzungszeitraum wie hier.

## Offene Punkte
