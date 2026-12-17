---
id: 0379
titel: Die Lohnkosten einer Rechnung werden gelesen, wenn die Rechnung sie nennt, und der Brief an den Mieter weist seinen Anteil daran auf einer eigenen Seite aus
status: ersetzt
datum: 2026-10-15
bereich: produkt
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/belegvorbelegung.ts
  - lib/lohnkosten.ts
  - lib/vertrag.ts
  - lib/server/bestaetigen.ts
  - lib/server/abrechnung.ts
  - lib/abrechnung/abrechnung.ts
  - lib/abrechnung/zusammenfassen.ts
  - lib/server/ausgang.ts
  - lib/server/belege.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/beleg/verankerung.ts
  - lib/katalog.ts
  - lib/meldungen.ts
  - lib/ausgang/betriebskostenabrechnung.ts
  - app/anbindung/
  - components/rechnungsmaske.tsx
  - supabase/migrations/0131_kostenposition_lohnkosten.sql
grundlage:
  - "§ 35a EStG"
verwandt: [0004, 0025, 0056, 0111, 0246, 0306, 0380]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0056 hat den Lohnkostenanteil nach § 35a EStG am Beleg ausdrücklich
nicht aufgenommen: „er gehört in die steuerliche Vorbereitung“, und die war
nicht in Arbeit. Neun von 49 Rechnungen wiesen ihn damals aus.

Der Abgleich mit der Objego-Abrechnung desselben Hauses (Testlauf vom
2026-10-12, Issue #1065, Punkt 3) zeigt: Objego druckt je Mieter eine Seite
„Ihre anteilige Lohnkostenabrechnung“, getrennt nach haushaltsnahen
Dienstleistungen und Handwerkerleistungen, mit Gesamtkosten, Anteil in Prozent
und Betrag. Die Rechnungen des Testhauses nennen die Lohnkosten selbst
(Hausmeisterdienst 71,40 € je Einsatz, Rauchmelder-Wartung „Im
Rechnungsbetrag sind folgende Lohnkosten enthalten: 23,74 €“).

Lasse am 2026-10-15: „Die Lohnkosten nach Paragraph 35a sollten wir machen.
Lass uns das doch jetzt erledigen.“ Auf die drei Fragen dazu:

1. Herkunft: „Nur von der Rechnung“ — gelesen, wenn die Rechnung sie nennt,
   nie geschätzt.
2. Messdienst: „Bleiben beim Messdienst aber wir könnten einen Hinweis auf
   die Lohnkosten in der Messdienstabrechnung reinschreiben“.
3. Im Brief: „Eigene Seite am Ende“.

## Entscheidung

**Nennt eine Rechnung Lohnkosten, liest das System sie, legt sie an die
Kostenzeile, und der Brief an den Mieter weist auf einer eigenen Seite aus,
welcher Teil davon auf ihn fällt.**

1. **Gelesen, nie geschätzt.** Das Lesen einer Rechnung nimmt die Lohnkosten
   je Zeile, wenn das Blatt sie je Zeile nennt, und die Summe für die ganze
   Rechnung, wenn es nur sie nennt. Nennt das Blatt keine, gibt es keine.
2. **An die Kostenzeile.** Jede Kostenzeile einer Rechnung trägt ihre
   Lohnkosten in Cent oder keine (`kostenposition.lohnkosten_cent`). Nennt das
   Blatt nur die Summe, bekommt sie die einzige Zeile, oder bei mehreren
   Zeilen derselben Kostenart werden sie im Verhältnis der Beträge ohne Rest
   verteilt (`verteileOhneRest`). Bei Zeilen verschiedener Kostenarten wird
   nichts verteilt: welche Arbeit in welcher steckt, sagt das Blatt nicht.
3. **Der Vermieter sieht und ändert sie.** Die Prüfmaske der Rechnung zeigt
   gelesene Lohnkosten je Zeile als Zeile mit Haken und Stift (ADR 0306) und
   lässt sie ändern oder eintragen. Sie sind nie Pflicht. Die Zeile steht bei
   Kostenarten, auf deren Rechnungen Lohnkosten üblich sind
   (`LOHNKOSTEN_UEBLICH`), auch leer da, bei jeder anderen nur mit Betrag.
   Kommt eine Bestätigung ohne das Feld, trägt die Zeile keine; eine ohne
   Blick übernommene Rechnung bringt die gelesenen mit.
4. **Haushaltsnah oder Handwerk** folgt der Kostenart (`lib/lohnkosten.ts`):
   Gebäudereinigung, Gartenpflege, Hausmeister, Straßenreinigung und
   Winterdienst sind haushaltsnahe Dienstleistungen; alles andere mit
   Lohnkosten steht als Handwerkerleistung da. Rechtlich ungeprüft.
5. **Der Anteil des Mieters** ist der Teil der Lohnkosten, der seinem Anteil
   an der Kostenart entspricht: Lohnkosten × Ihr Anteil ÷ Gesamtkosten,
   abgeschnitten im Rechenkern über `anteil()` (Regel 1, ADR 0025). Bei
   mehreren Rechnungen derselben Kostenart werden die Lohnkosten wie die
   Beträge vor dem Verteilen addiert (ADR 0371).
6. **Eine eigene Seite am Ende des Briefs**, „Ihre Lohnkosten nach § 35a
   EStG“, nur wenn auf den Mieter Lohnkosten fallen: je Art eine Gruppe, je
   Kostenart Lohnkosten gesamt und Ihr Anteil, darunter die Summe. Ein Satz
   sagt, dass die Lohnkosten in der Abrechnung schon enthalten sind und nicht
   zusätzlich gezahlt werden.
7. **Der Messdienst bleibt beim Messdienst.** Lohnkosten aus seiner Abrechnung
   (Wartung, Schornsteinfeger in den Heiznebenkosten) liest das System nicht.
   Steht im Brief eine Gruppe des Messdienstes, sagt die Seite, dass dessen
   Lohnkosten, soweit er sie ausweist, in seiner Abrechnung für die Wohnung
   stehen. Hat der Mieter keine eigenen Lohnkosten aus Rechnungen, aber
   Kosten des Messdienstes, gibt es keine eigene Seite; der Satz steht dann
   unter der Aufteilung.

## Begründung

**Gelesen statt geschätzt**, weil der Mieter den Betrag in seine
Steuererklärung schreibt. Eine Schätzung, die das Finanzamt nicht anerkennt,
fällt auf den Vermieter zurück; ein Betrag vom Blatt lässt sich belegen.

**Je Kostenzeile, nicht je Rechnung**, weil der Rechenkern je Kostenart
verteilt. Eine Summe für die ganze Rechnung lässt sich nur dann einer
Kostenart zuordnen, wenn die Rechnung nur eine trägt.

**Der Anteil über den Anteil an den Kosten**, weil die Lohnkosten ein Teil der
Kosten sind und der Mieter genau den Teil trägt, den er von den Kosten trägt.
So rechnet auch Objego (33,33 % von 642,60 € = 214,20 €), und es braucht
keine zweite Verteilung mit eigenem Schlüssel.

**Die Art nach der Kostenart**, weil sie der Vermieter beim Zuordnen schon
festlegt und keine zweite Frage braucht. Ob eine Leistung haushaltsnah oder
Handwerk ist, ist eine Rechtsfrage und hier nicht geprüft.

**Der Messdienst nur als Satz**, weil er die Lohnkosten auf seinem Blatt je
Wohnung meist selbst ausweist und der Mieter dieses Blatt bekommt. Zweimal
genannt, setzt der Mieter sie womöglich zweimal an.

## Verworfene Alternativen

**Lohnkosten schätzen**, wenn die Rechnung keine nennt. Von Lasse verworfen.

**Eine vierte Spalte in der Aufteilung.** Von Lasse zugunsten der eigenen
Seite verworfen; die Tabelle würde breiter, und die Lohnkosten sind keine
Kosten, sondern ein Teil davon.

**Die Lohnkosten am Beleg statt an der Kostenzeile.** Eine Rechnung mit
Treppenhausreinigung und Gartenpflege hätte eine Summe, die keiner Kostenart
gehört.

**Die Lohnkosten auch aus der Messdienstabrechnung lesen.** Von Lasse
verworfen, siehe Punkt 7.

**Auf die steuerliche Vorbereitung warten** (ADR 0056). Die Seite gehört zur
Abrechnung, nicht zur Steuer des Vermieters: sie ist eine Angabe an den
Mieter, die andere Abrechnungsprogramme mitliefern.

## Folgen

- 2026-10-15: Rechnungen, die vor dieser Entscheidung gelesen wurden, tragen
  keine Lohnkosten. Erneutes Lesen oder Eintragen in der Prüfmaske holt sie.
- 2026-10-15: Ein festgehaltener Stand von vorher trägt keine Lohnkosten; erst
  ein neuer Stand und eine neue Fassung zeigen die Seite.
- 2026-10-15: Zahlen ändern sich dadurch keine: die Lohnkosten sind ein Teil
  der Kosten, nicht zusätzliche. Golden Tests bleiben unberührt.

## Offene Punkte

- 2026-10-15: Ob der Vermieter die Lohnkosten ausweisen muss oder nur auf
  Verlangen bescheinigt, und ob die Zuordnung zu haushaltsnah oder Handwerk
  stimmt (Issue #1065, Punkt 3). Rechtlich ungeprüft.
- 2026-10-15: Ob Material- und Fahrtkosten auf einer Rechnung, die nur eine
  Gesamtsumme nennt, je zu trennen sind. Heute zählt nur, was das Blatt als
  Lohnkosten nennt.
