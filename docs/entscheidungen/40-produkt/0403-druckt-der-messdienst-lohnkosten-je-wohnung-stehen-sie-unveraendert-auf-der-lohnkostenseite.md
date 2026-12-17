---
id: 0403
titel: Druckt der Messdienst Lohnkosten nach § 35a je Wohnung, stehen sie unverändert auf der Lohnkostenseite des Briefs, mit ihrer Herkunft und in der Summe nur einmal; druckt er keine, bleibt der Satz, und das System verteilt nichts selbst
status: entschieden
datum: 2026-10-18
bereich: produkt
betrifft:
  - lib/beleg/messdienst-schema.json
  - lib/messdienstposten.ts
  - lib/lohnkosten.ts
  - lib/server/abrechnung.ts
  - lib/abrechnung/zusammenfassen.ts
  - lib/ausgang/betriebskostenabrechnung.ts
  - lib/vertrag.ts
  - supabase/migrations/
  - docs/fachwissen/lohnkosten-35a.md
grundlage:
  - "§ 35a EStG"
  - "BMF-Schreiben vom 09.11.2016, BStBl I S. 1213, geändert durch BMF-Schreiben vom 01.09.2021, BStBl I S. 1494, Rdnrn. 26 und 27"
verwandt: [0020, 0101, 0259, 0306, 0372, 0381]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0381 (2026-10-15) legt die Lohnkostenseite am Ende des Briefs fest.
Punkt 7 dort: „Der Messdienst bleibt beim Messdienst. Seine Lohnkosten liest
das System nicht; steht im Brief eine Gruppe des Messdienstes, sagt ein Satz,
dass dessen Lohnkosten, soweit er sie ausweist, in seiner Abrechnung für die
Wohnung stehen.“ Der Satz steht in `lib/ausgang/betriebskostenabrechnung.ts:615`
(`MESSDIENST_LOHNKOSTEN_SATZ`, am 2026-10-18 auf `origin/main` e6487840
nachgesehen).

Issue #1172, aus dem Testlauf vom 2026-10-15. Lasse: „Sollten diese Kosten
nicht vielleicht doch hier stehen? Das wäre doch ein guter Service an den
Mieter, oder dann muss er nur ein Dokument abgeben.“ Am 2026-10-15 belegt:

- **Promess** (Objekt mit 12 Wohnungen) druckt je Wohnung einen Block
  „Haushaltsnahe Dienstleistungen, Leistungsart 3 §35a Abs 3 EStG“ mit
  Kostenposition, Betrag, Kosten Nutzer, Anteil Nutzer %, Lohnanteil und
  Lohnanteil Nutzer. Beispiel einer Wohnung: Kaminreinigung 19,07 €, Wartung
  Heizung 30,01 €, Summe 49,08 €.
- **Minol** (Testhaus, 18 Seiten, Scan) druckt keine Angabe zu § 35a, weder je
  Wohnung noch für das Haus.

Das Issue schlug für den Fall ohne Angabe vor, die Lohnkosten der eigenen
Rechnungen (Schornsteinfeger, Wartung) im Verhältnis der Kosten des
Messdienstes auf die Wohnungen zu verteilen. Ob dieser Maßstab den
„individuell errechneten Anteil“ nach Rdnr. 26 des BMF-Schreibens trägt, ist
eine Rechtsfrage und ungeprüft.

Lasse am 2026-10-18 (Antworten 30 und 31): die Lohnkosten, die der Messdienst
je Wohnung druckt, unverändert auf die Lohnkostenseite übernehmen, in der
Summe nur einmal; wo nichts gedruckt ist, nichts selbst verteilen, der Satz
bleibt.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ändert ADR 0381 nur in
Punkt 7. Weil Kontext und Entscheidung von ADR 0381 unveränderlich sind und
ihre übrigen sieben Punkte weiter gelten, wird ADR 0381 nicht ersetzt: diese
Entscheidung tritt für den Messdienst an die Stelle von Punkt 7, und ADR 0381
trägt dazu eine Folge.

## Entscheidung

**Druckt der Messdienst die Lohnkosten nach § 35a je Wohnung aus, übernimmt
das System sie unverändert auf die Lohnkostenseite des Briefs dieser Wohnung.
Druckt er keine, bleibt es beim Satz aus ADR 0381, Punkt 7.**

1. **Gelesen von der Abrechnung des Messdienstes.** Das Lesen der
   Messdienstabrechnung nimmt je Wohnung die Zeilen zu § 35a: Kostenposition,
   Lohnanteil der Wohnung und den Paragraphen, den das Blatt nennt. Nennt das
   Blatt keine, gibt es keine (wie ADR 0381, Punkt 1: gelesen, nie
   geschätzt).
2. **Unverändert übernommen.** Die Beträge der Wohnung stehen so auf der
   Seite, wie der Messdienst sie druckt. Das System rechnet sie nicht nach und
   verteilt sie nicht neu.
3. **Mit Herkunft.** Die Zeilen tragen den Vermerk „aus der Abrechnung des
   Messdienstes“. Die Art (haushaltsnah oder Handwerk) folgt dem Paragraphen,
   den der Messdienst druckt.
4. **In der Summe nur einmal.** Die Summe der Seite zählt diese Beträge
   einmal. Sind dieselben Kosten auch als Lohnkosten einer eigenen Rechnung
   erfasst, deren Kosten in die Abrechnung des Messdienstes eingehen, zählen
   sie nicht ein zweites Mal.
5. **Druckt der Messdienst nichts, verteilt das System nichts.** Der Satz aus
   ADR 0381, Punkt 7, bleibt. Die Lohnkosten der eigenen Rechnungen werden
   nicht im Verhältnis der Kosten des Messdienstes auf die Wohnungen
   umgelegt.

## Begründung

**Ein Dokument für den Mieter (Lasse, Antwort 30).** Wer die Seite für sein
Finanzamt braucht, soll nicht zwei Blätter verschiedener Absender
zusammenlegen. Die Angaben, die Rdnr. 26 verlangt, druckt Promess schon je
Wohnung, individuell errechnet vom Messdienst selbst; das System gibt sie nur
weiter.

**Unverändert**, weil der Messdienst die Kosten verteilt hat und das System
seine Verteilung nicht nachrechnet (ADR 0101: eine fremde Verteilung wird
übernommen, nicht nachgerechnet). Weicht die Seite des Briefs vom Blatt des
Messdienstes ab, hat der Mieter zwei Zahlen für dieselbe Sache.

**Nur einmal**, weil der Mieter das Blatt des Messdienstes auch bekommt und
dieselben Kosten sonst zweimal ansetzen könnte. Der Vermerk sagt ihm, dass es
dieselben sind.

**Nichts selbst verteilen (Lasse, Antwort 31)**, weil ein eigener Maßstab für
den Anteil des Mieters an Kosten, die ein anderer verteilt hat, eine
Rechtsfrage ist (Rdnr. 26, „individuell errechnet“), und weil eine falsche
Zahl auf einem Nachweis fürs Finanzamt schwerer wiegt als eine fehlende. Der
Satz verweist den Mieter dorthin, wo die Zahl steht, wenn es sie gibt.

## Verworfene Alternativen

**Die Lohnkosten der eigenen Rechnungen nach dem Verhältnis der Kosten des
Messdienstes verteilen, wo der Messdienst nichts druckt** (Vorschlag 2 in
#1172). Siehe Begründung; offen als Rechtsfrage.

**Beim Satz für alle Messdienste bleiben** (ADR 0381, Punkt 7). Der Mieter
müsste bei Promess zwei Dokumente abgeben, obwohl die Zahlen vorliegen.

**Die gedruckten Beträge nachrechnen** (Anteil Nutzer × Lohnanteil). Siehe
Begründung: übernommen, nicht nachgerechnet.

## Folgen

- `messdienst-schema.json` liest die Zeilen zu § 35a je Wohnung mit
  Fundstelle; gespeichert werden sie neben den Posten der Messdienstabrechnung
  (ADR 0372, `lib/messdienstposten.ts`, vermutet), dafür eine Migration
  (Strang c-promess, Migration 0141) mit Zugriffsregel und Isolationstest im selben
  Commit, wenn eine Tabelle dazukommt (Regel 6).
- Die Lohnkostenseite (`lib/ausgang/betriebskostenabrechnung.ts`) nimmt die
  Zeilen des Messdienstes in die Gruppe ihrer Art, mit dem Vermerk, und lässt
  `MESSDIENST_LOHNKOSTEN_SATZ` weg, wenn der Messdienst Lohnkosten für diese
  Wohnung druckt.
- Die Summe je Art kommt weiter aus dem Rechenkern; die Zeilen des
  Messdienstes gehen ein, die Lohnkosten eigener Rechnungen, deren Kosten der
  Messdienst schon verteilt, nicht.
- Sollwert aus #1172: im Objekt mit Promess erscheinen die gedruckten Beträge
  je Wohnung unverändert auf der Seite; im Testhaus mit Minol bleibt der Satz.
- Ein festgehaltener Stand und eine schon erzeugte Fassung tragen die alte
  Seite; erst eine neue Fassung zeigt die neue (wie in ADR 0381).

## Offene Punkte

- 2026-10-18: **Rechtsfrage, ungeprüft:** ob ein vom System errechneter Anteil
  an den Lohnkosten eigener Rechnungen, die in die Abrechnung des Messdienstes
  eingehen, als „individuell errechneter Anteil“ nach Rdnr. 26 gilt. Bis zur
  Prüfung wird nichts selbst verteilt.
- 2026-10-18: Druckt der Messdienst „haushaltsnahe Dienstleistungen“ als
  Überschrift und § 35a Abs. 3 (Handwerkerleistungen) daneben, wie Promess,
  folgt die Art dem Paragraphen. Das ist der Vorschlag aus #1172; eigens
  entschieden hat Lasse es nicht.
- 2026-10-18: Ob Punkt 4 (in der Summe nur einmal) auch die Lohnkosten eigener
  Rechnungen ausschließen muss, ist eine Auslegung von „nur einmal“; der Fall
  ist an keinem Objekt gemessen.
- 2026-10-18: Ob die eigene Leistung des Messdienstes (Abrechnungsservice,
  Gerätemiete) unter § 35a fällt, steht in Anlage 1 des BMF-Schreibens, die
  noch nicht gelesen ist (ADR 0381, Offene Punkte; #1065, Punkt 3).
