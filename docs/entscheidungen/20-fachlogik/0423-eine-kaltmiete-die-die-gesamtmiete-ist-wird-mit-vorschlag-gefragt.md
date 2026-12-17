---
id: 0423
titel: Ist die gelesene Kaltmiete die Gesamtmiete und eine Vorauszahlung gelesen, bleibt sie leer, der Server schlägt Gesamtmiete minus Vorauszahlung vor und fragt danach
status: entschieden
datum: 2026-10-26
bereich: fachlogik
betrifft:
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/pruefung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/rueckfragen.ts
  - lib/lesezustand.ts
  - lib/server/uebernahme.ts
  - lib/meldungen.ts
grundlage: []
verwandt: [0084, 0114, 0281, 0297, 0318, 0345]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1239, Testlauf vom 2026-10-16, Notiz 7. In einem Schreiben, das mit
dem Vertrag hochgeladen war, stand „… dass Ihre monatliche Zahlung € 470,00
(€ 410,00 Miete und € 60,00 Nebenkostenvorauszahlungen) beträgt.“ Übernommen
als Kaltmiete: 470,00 €. Die Summenprobe meldete einen schweren Widerspruch,
schlug aber die richtige Zahl nicht vor. Eine Kaltmiete wird nie gefragt; ist
sonst alles klar, geht der Vertrag ohne Prüfseite durch, mit der falschen
Zahl.

Lasse am 2026-10-26 (Wunschrunde): ist die gelesene Kaltmiete gleich der
Gesamtmiete und eine Vorauszahlung gelesen, gibt es eine Rückfrage mit dem
Vorschlag Gesamtmiete minus Vorauszahlung. Das rechnet der Code, nicht das
Modell (Regel 3). Die handschriftliche Kaution aus demselben Issue nur messen.

Die Einzelheiten unten hat Claude getroffen. **Von Claude getroffen, zur
Bestätigung durch Lasse.**

## Entscheidung

1. **Erkannt** wird der Fall in `bereinigeMietbetraege` (ADR 0281), als
   fünfte Regel: die gelesene Kaltmiete ist genau so groß wie die gelesene
   Gesamtmiete, die im Text steht, und daneben steht eine Vorauszahlung über
   null. Die Kaltmiete wird dann geleert; der gelesene Betrag bleibt für den
   Feldabgleich (`gelesen_vor_bereinigung`).
2. **Der Vorschlag** ist der rechnerische aus ADR 0084: Gesamtmiete minus
   Vorauszahlungen und mitvermietete Sachen, in Cent, in der Summenprobe. Bei
   Mehrwertsteuer gibt es keinen, wie dort.
3. **Der Hinweis** auf der Prüfseite sagt, was war: „Als Kaltmiete stand die
   Gesamtmiete von 470,00 Euro da. Abzüglich Vorauszahlung Betriebskosten
   (60,00 Euro) bleiben rechnerisch 410,00 Euro als Kaltmiete.“
4. **Die Rückfrage** ist eine Wertfrage an der Kaltmiete mit dem Vorschlag als
   Wert (`kaltmietefrage`): „Stimmt“ übernimmt ihn, „Anders“ nimmt einen
   eigenen Betrag. Sie zählt wie jede Frage. Gefragt wird nur in diesem Fall,
   nicht bei jeder fehlenden Kaltmiete.
5. **Die Übernahme ohne Blick** hält an, solange sie nicht beantwortet ist,
   und danach, wenn die Anfrage eine andere Kaltmiete trägt als die Antwort.

## Begründung

Die Kaltmiete leeren statt sie stehen zu lassen, weil ein falscher Betrag,
der vorbelegt ist, eher bestätigt wird als ein leerer mit Vorschlag; so steht
es für alle geleerten Beträge in ADR 0281. Dazu fragt keine Probe nach einem
geleerten Betrag, den jemand neu einträgt (ADR 0236).

Nur mit Vorauszahlung, weil eine Miete ohne Vorauszahlung eine Pauschal- oder
Inklusivmiete sein kann; dort ist Kaltmiete gleich Gesamtmiete richtig.

Nur in diesem Fall gefragt, weil eine fehlende Kaltmiete nach ADR 0318 nicht
anhält. Hier ist sie nicht fehlend, sondern nachweislich verlesen, und ohne
Frage ginge der Vertrag ohne sie durch.

## Verworfene Alternativen

**Die gelesene Kaltmiete stehen lassen und nur den Vorschlag zeigen.** Die
Übernahme ohne Blick nähme die falsche Zahl.

**Jede fehlende Kaltmiete mit Vorschlag fragen** (ADR 0084). Mehr Fragen, als
der Auftrag verlangt; offen für eine eigene Entscheidung.

**Die Zahl in Klammern aus dem Text nehmen** („€ 410,00 Miete“). Das wäre ein
Lesen am Satz, und ob es trägt, ist nicht gemessen; die Rechnung ist
dieselbe Zahl und braucht kein Lesen.

## Folgen

- Die Oberfläche (Nico, #1239): die Frage zeigen wie jede Wertfrage mit
  Betrag, und nach „Stimmt“ die Kaltmiete der Antwort mit dem Vertrag
  schicken. Bis dahin hält die Übernahme ohne Blick an diesem Vertrag an, und
  er geht über die Prüfseite.
- Tests in `tests/kaltmiete-statt-gesamtmiete.test.ts`.

## Offene Punkte

- Die handschriftliche Kaution (Notiz 3, 2.000 € gestrichen, 1.260 € daneben):
  nicht gemessen. Der Lauf ist nicht gesichert; nach #982 kommen Streichungen
  im Text der Erkennung nie an.
- Ob Lasse die Punkte 1 bis 5 so will: von Claude getroffen, zur Bestätigung
  durch Lasse.
