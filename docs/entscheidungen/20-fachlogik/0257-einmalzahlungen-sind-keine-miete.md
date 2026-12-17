---
id: 0257
titel: Eine Einmalzahlung im Mietvertrag ist keine Miete, und eine Summe, die ohne genau eine Zeile aufgeht, ist eine Frage und kein Fehler
status: entschieden
datum: 2026-10-02
bereich: fachlogik
betrifft:
  - lib/beleg/pruefung.ts
  - lib/beleg/einmalzahlung.ts
  - lib/beleg/mietvertrag-schema.json
  - lib/beleg/hinweisantworten.ts
  - lib/server/vertragsvorschlag.ts
  - tests/einmalzahlung.test.ts
grundlage: []
verwandt: [0084, 0125, 0126, 0155, 0181, 0219, 0256]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-02 auf dem Prüfbildschirm, an einem echten Mietvertrag: Kaltmiete
780,00 €, Vorauszahlung Betriebskosten 160,00 €, Gesamtmiete 940,00 € und eine
Zeile „Elektrogeräte-Ablöse 600,00 €“. Das Modell trug die Ablöse als
mitvermietete Sache der Art `sonstiges` ein. Die Summenprobe (ADR 0084, seit
ADR 0125 mit den Sachen) rechnete sie als Monatsbetrag mit und meldete schwer,
1.540 € ergäben nicht 940 €. Ohne die Ablöse geht die Probe genau auf. Der
Hinweis stand rot unter der richtig gelesenen Kaltmiete. Nico: „sowas darf
nicht vorkommen in dem Screen, da brechen die Leute ab.“ Issue #590.

Schwerer als der Hinweis wiegt, was danach käme. Eine mitvermietete Sache geht
seit ADR 0126 mit ihrem Betrag in die Mietstufe und in den Abgleich der
Zahlungseingänge. Übernommen, erwartete die Software 1.540 € im Monat, und
jeder richtige Eingang sähe zu niedrig aus.

Die Frage an das Modell sagte schon „jede weitere monatliche Mietzeile“. Das
Modell hat die Ablöse trotzdem eingetragen. Ausgeschlossen waren nur
Kaltmiete, Kaution und Vorauszahlungen, und die Art `sonstiges` heißt „alles
andere“.

Was sonst nicht zur Monatsmiete gehört, hat eine Recherche am 2026-10-02
gesammelt (Mustertexte, Ratgeber, das Repository). Lasse hat am selben Tag
entschieden: ein fester Ausschluss mit den eindeutigen Wörtern, die
mehrdeutigen nur in der Frage an das Modell, und ein leiser Hinweis, wenn eine
Zeile herausgenommen wird.

## Entscheidung

1. **Die Frage an das Modell nennt, was nicht in `mietsachen` gehört**:
   einmalige Zahlungen wie Ablöse, Abstandszahlung, Kaufpreis oder
   Übernahmepreis für Küche oder Möbel, Kaution, Provision, Gebühren und
   Anteile, außerdem jährliche oder vierteljährliche Beträge und künftige
   Stufen einer Staffel.
2. **Eine Zeile mit einem dieser Wörter zählt nicht als Miete**: Ablöse,
   Abstandszahlung, Abstandssumme, Kaufpreis, Übernahmepreis, Zeitwert,
   Kaution, Mietsicherheit, Schlüsselpfand, Courtage, Provision,
   Vermittlungsgebühr, Bearbeitungsgebühr, Geschäftsanteil, Eintrittsgeld,
   Baukostenzuschuss, Mieterdarlehen, Mietvorauszahlung, Vorausmiete,
   Umzugskosten, Endreinigung, Nachzahlung, Rückstand. Auch als Teil eines
   Wortes, etwa „Küchenablöse“ oder „Garagenkaution“, und gleich in welcher
   Schreibweise der Umlaute. Gesucht wird in der Bezeichnung der Zeile und in
   ihrer Fundstelle. In der Fundstelle nur, wenn das Modell die Zeile als
   `sonstiges` eingeordnet hat und dort kein zweiter Betrag steht. Nicht in
   Nachbarzeilen, nicht im Absatz. Ein verneinendes Wort wie „provisionsfrei“
   zählt nicht. Bei einem Vertrag in Mark gilt der Ausschluss ebenso, nur ohne
   Summenprobe. Die Liste steht in `lib/beleg/einmalzahlung.ts`.
3. **Eine herausgenommene Zeile verschwindet nicht still.** Ein leiser Hinweis
   (`vertrag_einmalzahlung`) nennt sie mit Betrag: „„Elektrogeräte-Ablöse“
   (600,00 Euro) ist eine einmalige Zahlung und zählt nicht zur Miete.“ Der
   Vermieter kann widersprechen. Dann zählt die Zeile wieder.
4. **Geht die Summenprobe ohne genau eine Zeile genau auf, ist das eine Frage
   und kein schwerer Befund**, sofern keine andere Zeile und keine
   Vorauszahlung denselben Betrag hat. Der leichte Hinweis
   `vertrag_einmalzahlung_frage` steht an dieser Zeile und nicht an der
   Gesamtmiete und nicht an der Kaltmiete: „Ohne „Elektrogeräte-Ablöse“
   (600,00 Euro) ergeben Kaltmiete und Vorauszahlung Betriebskosten genau die
   Gesamtmiete von 940,00 Euro. Gehört diese Zeile zur monatlichen Miete?“
   Vorgeschlagen ist Nein: die Zeile steht nicht unter den mitvermieteten
   Sachen des Vorschlags, solange der Vermieter nicht anders antwortet.
5. **Die Antwort liegt nach ADR 0256 am Dokument**, mit Zeile und Betrag als
   Bezug. „Monatlich“ nimmt die Zeile zurück in die Sachen und in die Summe,
   und die Summenprobe stellt zu ihr keine Frage mehr und meldet zu ihr keinen
   schweren Befund. „Einmalig“ bestätigt den Vorschlag.
6. **Das wirkt beim Vorschlag und nicht nur beim Lesen.** Auch ein schon
   gelesener Vertrag bekommt die neue Summenprobe, ohne neu gelesen zu werden.
   Vorschlag und Übernahme sehen dieselben Sachen.
7. **Die Einmalzahlung wird nicht gespeichert.** Sie steht im Hinweis und auf
   dem Dokument.

## Begründung

**Ein fester Ausschluss neben der Frage an das Modell**, weil die Frage das
schon verlangt hat und das Modell ihr nicht gefolgt ist. Ob ein Betrag zur
Miete zählt, entscheidet am Ende eine Summe, und die rechnet nach Regel 3 kein
Modell.

**Nur eindeutige Wörter**, weil der Ausschluss ohne Rückfrage wirkt. „Einmalig“,
„jährlich“, „Pauschale“, „Gebühr“, „Anteil“, „Küche“ und „Kabel“ kommen auch in
Monatszeilen vor: „Einbauküche 25 € monatlich“, „Kabelpauschale“,
„Gartenanteil“. „Abstand“ allein steht auch in „in regelmäßigen Abständen“.
„Index“ betrifft die Miete selbst und keine Nebenzeile. „Genossenschaft“ ist
zu breit, denn dort heißt die Monatsmiete oft Nutzungsgebühr der
Genossenschaft.

**Nur in der Zeile selbst, und die Fundstelle nur mit einem einzigen Betrag**,
weil ein Wort aus dem Nachbarabsatz eine echte Garagenmiete ausschließen
könnte. Eine Fundstelle aus einer Tabellenzeile kann zwei Posten tragen,
„Garage 50,00 | Kaution 1.500,00“. Dann gehört das Wort nicht sicher zu
dieser Zeile. Und hat das Modell eine Garage erkannt, ist „Garage 50,00 EUR
zzgl. Kaution“ eine Garagenmiete mit einem Nachsatz. Was der Ausschluss so
nicht fängt, fängt Punkt 4.

**Eine Frage statt eines schweren Befundes bei genau einer Zeile**, weil diese
Lage nicht sagt, dass etwas falsch gelesen ist, sondern nur, dass eine Zeile
vielleicht nicht dazugehört. Ein schwerer Befund ohne erkennbaren Fehler ist
eine Abbruchstelle. Bei zwei oder mehr Möglichkeiten bleibt es beim schweren
Befund, denn dann ist nicht zu sagen, welche Zeile gemeint wäre. Das gilt
auch, wenn eine Vorauszahlung denselben Betrag hat: am 2026-09-29 stand
dieselbe 50 als Vorauszahlung und als sonstige Miete da, und verlesen war die
zweite.

**Vorgeschlagen ist Nein**, weil eine Monatsmiete, die genau ohne diese Zeile
aufgeht, das stärkste Zeichen ist, das das Blatt gibt. Und der falsche
Vorschlag in die andere Richtung wäre der teurere: eine zu hohe Sollmiete in
jedem Monat.

**Beim Vorschlag**, weil die Gegenrechnung beim Lesen abgelegt wird und schon
gelesene Verträge sonst nichts davon merkten. Die Gegenproben aus ADR 0219
wirken aus demselben Grund dort.

## Verworfene Alternativen

**Nur die Frage an das Modell schärfen.** Sie hat „monatlich“ schon gesagt.

**Das Modell entscheiden lassen, ob eine Zeile einmalig ist.** Ob ein Betrag in
die Summe geht, wäre damit eine Rechnung durch ein Modell.

**Das Wort auch in Nachbarzeilen und Überschriften suchen**, etwa unter
„Einmalige Zahlungen:“. Siehe Begründung: die Grenze wäre nicht anzugeben, und
Punkt 4 fängt den Fall.

**„Abstand“, „einmalig“ und „Pauschale“ im festen Ausschluss.** Siehe
Begründung, jeweils mit Gegenbeispiel.

**Die Summenprobe in der Oberfläche ausblenden.** So steht es am 2026-10-02 als
Übergang auf dem Zweig `pruefbildschirm-ruhiger`. Damit fällt auch ein echter
Lesefehler bei Beträgen nicht mehr auf, den nur die Summe verrät.

**Die Zeile still herausnehmen.** Der Vermieter sähe nicht, dass etwas
herausgenommen wurde, und könnte nicht widersprechen.

**Die Ablöse speichern, etwa für die Finanzen.** Kein heutiger Leser braucht
sie. Siehe Offene Punkte.

## Folgen

`lib/beleg/einmalzahlung.ts` erkennt die Wörter. Die Summenprobe ist eine
eigene Funktion in `lib/beleg/pruefung.ts`, die die Gegenrechnung beim Lesen
und der Vorschlag gemeinsam benutzen. Der Vorschlag rechnet sie aus der
Rohfassung neu, mit den Antworten am Dokument. Er ersetzt dabei die
abgelegten Befunde `vertrag_gesamtmiete` und `vertrag_kaltmiete_gerechnet` und
setzt `sonstige_miete_cent`, `sonstige_miete_bezeichnung` und die gerechnete
Kaltmiete neu. Die Übernahme liest dieselben Felder über
`ladeVertragsfelder`.

Die Oberfläche kann die Summenprobe wieder zeigen, sobald dies auf `main`
liegt. Nico hat sie am 2026-10-02 bis dahin herausgenommen.

## Offene Punkte

- 2026-10-02: Die Liste ist an Ratgebern und Mustertexten gesammelt und nicht
  an Scans gemessen. Die Zeilenbeschriftungen echter Vordrucke sollten an
  einem Scan nachgesehen werden, wie `synonyme.json` es für den Vordruck von
  07/2009 tut.
- 2026-10-02: Ob eine Ablöse für die Finanzen festgehalten wird, ist nicht
  entschieden.
- 2026-10-02: Künftige Stufen einer Staffelmiete stehen nur in der Frage an das
  Modell. Ob eine Zeile mit einem künftigen Datum fest ausgeschlossen wird, ist
  offen.
