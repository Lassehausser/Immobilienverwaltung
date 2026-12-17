---
id: 0260
titel: Ein Bescheid oder eine Rechnung über 0,00 € ist eine Unterlage und kein Kostenbeleg
status: entschieden
datum: 2026-10-02
bereich: fachlogik
betrifft:
  - lib/server/belege.ts
  - lib/server/bestaetigen.ts
  - lib/server/abrechnung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0040, 0052, 0078, 0122, 0234]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf vom 2026-10-02 (Issue #586) lag ein Gebührenbescheid über
Schmutzwasser mit 0,00 € vor: Brutto 0,00, zu zahlen 0,00, Verbrauch 0 m³,
sauber gelesen. Lasse notierte dazu, es könne nichts überwiesen werden, und
„bezahlt am“ werde hinfällig.

Der Server behandelte den Bescheid wie jede Rechnung. Bestätigen ging nur mit
einer Kostenposition samt Kostenart, Leistungszeitraum und
Verteilerschlüssel; ohne Schlüssel kam „es ist nicht gewählt, wie verteilt
wird“. Und solange er ungeprüft war, hielt er nach ADR 0122 die Abrechnung des
Jahres an, als wäre er eine unbekannte Gasrechnung.

Die Rechtsrecherche zum 0-€-Bescheid hat nichts ergeben. Abgeleitet und nicht
belegt: es fielen keine Kosten an, also gibt es keine Position, und der
Bescheid belegt nur, dass nichts anfiel.

Lasse hat am selben Tag entschieden (Entscheidung 4): „ja“, nur als
Unterlage.

## Entscheidung

**Ein Beleg der Art Rechnung oder Gebührenbescheid mit einem Betrag von
genau 0,00 € ist eine Unterlage und kein Kostenbeleg. Aus ihm entsteht keine
Kostenzeile, er braucht keine Kostenart, keinen Verteilerschlüssel und kein
Zahlungsdatum, und er hält keine Abrechnung an.**

Im Einzelnen:

1. **Vor dem Bestätigen muss die Lesung stimmig null sein**: Brutto 0;
   Netto, bereits Gezahltes und Zahlbetrag 0 oder nicht gelesen; jede
   gelesene Position 0; keine Steuerzeile mit einem Betrag; und kein schwerer
   Befund. Sonst bleibt das Blatt eine normale Rechnung, die zu prüfen ist
   und die Abrechnung anhält. Nach dem Bestätigen zählt der bestätigte
   Betrag, und beim Bestätigen der, den der Vermieter schickt: hat er einen
   falsch gelesenen Betrag berichtigt, gilt seine Zahl.
2. **Genau null, nicht „kein Betrag“.** Ein Betrag, der nicht zu lesen war,
   bleibt eine unbekannte Zahl und hält weiter an (ADR 0122).
3. **Nur Rechnung und Gebührenbescheid.** Eine Hausgeldabrechnung, ein
   Messdienstpaket, eine Abschlagsrechnung oder ein Versicherungsbeitrag über
   null wäre eher ein Lesefehler als ein Blatt ohne Kosten; dort bleibt alles,
   wie es ist.
4. **Bestätigen bleibt möglich und bleibt eine Handlung des Vermieters**
   (ADR 0052): mit dem Betrag 0 und ohne Positionen wird der Beleg geprüft,
   ohne dass eine Kostenzeile entsteht. Eine mitgeschickte Position ist ein
   Widerspruch und wird abgewiesen.

## Begründung

**Eine Kostenzeile über null verteilt nichts**, verlangt aber einen
Schlüssel, eine Kostenart und einen Zeitraum, nach denen der Vermieter
gefragt wird, ohne dass seine Antwort irgendeine Zahl ändert. Die Frage hält
ihn auf und lehrt ihn, Fragen wegzuklicken.

**Anhalten ist für das Unbekannte gedacht.** ADR 0122 hält an, weil eine
unbestätigte Rechnung eine unbekannte Zahl ist. Ein sauber gelesener
Bescheid über null ist keine unbekannte Zahl.

**Am Betrag und nicht an einer neuen Art.** Ein Bescheid über null ist ein
Bescheid; eine eigene Art hieße, die Einordnung nach dem Betrag raten zu
lassen. Der Betrag steht ohnehin in der Zeile.

**Nur zwei Arten**, weil nur dort ein Blatt über null vorkommt, das kein
Fehler ist: ein Bescheid, der eine Gebühr auf null festsetzt, oder eine
Rechnung über eine Leistung, die nichts gekostet hat. Bei einer
Abschlagsrechnung ist null nicht zu erklären.

**Keine Unterlage ist die Endabrechnung, die mit den Abschlägen aufgeht.**
„Kosten 368,36 €, Abschläge 368,36 €, zu zahlen 0,00 €“: dort fielen
Kosten an, null ist nur der Zahlbetrag. Liest das Modell die 0,00 € ins
Brutto, und diese Verwechslung von Brutto und Zahlbetrag ist im Bestand
belegt (ADR 0037), stehen die Positionen oder die Gegenrechnung dagegen.
Deshalb verlangt Punkt 1 vor dem Bestätigen eine Lesung, die **in sich**
null ist, und nicht nur ein Brutto von null.

## Verworfene Alternativen

**Eine Kostenzeile über null anlegen, mit einem vorgegebenen Schlüssel.**
Erfindet eine Angabe, die niemand gemacht hat (ADR 0021).

**Den Bescheid nur von der Pflicht zum Zahlungsdatum befreien.** Löst
Notiz 8 und lässt den Rest stehen: der Schlüssel wird weiter verlangt, und
die Abrechnung hält weiter an.

**Erst nach dem Bestätigen als Unterlage behandeln, bis dahin anhalten.**
Sicherer gegen einen falsch gelesenen Betrag, aber dann hält ein Bescheid,
den niemand zu bestätigen braucht, die Abrechnung an, bis jemand ihn
bestätigt. Lasse hat entschieden, dass er nicht aufhält.

**Vor dem Bestätigen allein am gelesenen Brutto entscheiden.** So stand es
im ersten Entwurf dieser Einreichung. Die Durchsicht hat gezeigt, dass dann
eine aufgehende Endabrechnung, deren Zahlbetrag als Brutto gelesen wurde,
still aus Rechnungsliste, Prüfbedarf und Abrechnung fällt.

## Folgen

- `istKostenbeleg` in `lib/server/belege.ts` kennt die Unterlage
  (`istNullbetragsunterlage`, vor dem Bestätigen mit `liestStimmigNull` aus
  `lib/beleg/pruefung.ts` an der jüngsten Lesung). Die Belegliste meldet einen solchen Bescheid
  mit `kostenbeleg: false`; die Oberfläche führt ihn damit nicht mehr als
  Rechnung, sondern als Dokument (`app/(anwendung)/dokumente/page.tsx` richtet
  sich danach).
- `bestaetigeBeleg` nimmt den Betrag 0 ohne Positionen an und setzt den
  Beleg auf geprüft, ohne Kostenzeile (`unterlagenmaengel`).
- `ladeUndRechne` lässt einen ungeprüften Bescheid über null nicht mehr als
  `beleg_ungeprueft` anhalten, wenn seine jüngste Lesung stimmig null ist; es
  liest die Lesung dafür nur bei Rechnung oder Bescheid mit Betrag null.
- Entscheidung und Code stehen in derselben Einreichung, als Ausnahme von
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen
  Code“), die Lasse am 2026-10-02 für diese Runde festgelegt hat.

2026-10-02: Lasse hat die Regel aus Punkt 1 (Unterlage nur, wenn die Lesung
stimmig null ist) bestätigt: „beide Empfehlungen ja“.

2026-10-02: Nach der zweiten Durchsicht (Befund N1) gehören Netto, bereits
Gezahltes und die Steuerzeilen dazu: steht dort ein Betrag, fielen Kosten an.
Die Steuerzeilen stehen nur in der Rohfassung der Lesung; Liste und
Abrechnung lesen sie dafür mit (`liestStimmigNull(vorschlag, gelesen)`).

2026-10-10 Beim Bestätigen verlangt der Server jetzt bei jeder Rechnung und
jeder Unterlage über 0,00 € den Absender und das Rechnungsdatum, wie es die
Oberfläche schon tat (`belegOffen`). Den Betrag verlangt er weiter nur bei der
Rechnung. Anlass ist Issue #863: Eine Rechnung stand als geprüft da, obwohl
Absender, Datum und Betrag fehlten, und zugleich zählte die Oberfläche sie als
offen. Wie sie dorthin kam, ließ sich nicht mehr klären, weil das Konto
inzwischen geleert war. Lasse hat am 2026-10-10 entschieden: alle drei Angaben
sind Pflicht. Der Mieter muss bei der Belegeinsicht sehen, von wem die Kosten
stammen, und ohne Zahlungsdatum wird nach dem Rechnungsdatum ins Jahr sortiert
(ADR 0253). Das Zahlungsdatum bleibt freiwillig. Gebaut in `kopfmaengel`
(`lib/server/bestaetigen.ts`), abgesichert durch
`tests/bestaetigen-eingang.test.ts`.

## Offene Punkte

- **Ein Blatt, auf dem alles stimmig als null gelesen ist, obwohl Kosten
  anfielen**, fiele bis zum Bestätigen weiter heraus. Dafür müssten Brutto,
  Netto, bereits Gezahltes, Zahlbetrag, jede Position und jede Steuer
  zugleich falsch als null oder gar nicht gelesen sein, etwa eine
  Endabrechnung, deren einzige gelesene Zeile die Saldozeile „0,00“ ist;
  gemessen ist das nicht.
- **Die Gegenrichtung ist der Preis**: Ein Bescheid über 0,00 € ohne jede
  gelesene Zeile bekommt den schweren Befund „keine Zeilen“ und gilt nicht
  als Unterlage. Er hält die Abrechnung an, bis er bestätigt ist. Gewollt
  vorsichtig, obwohl ein Bescheid über null oft keine Zeile hat.
- **Die Antwort beim Bestätigen einer Art** (`ArtBestaetigt.kostenbeleg`)
  kennt den Betrag nicht und sagt bei einem Bescheid über null weiter `true`.
  Maßgeblich ist die Liste, die die Oberfläche danach ohnehin neu holt.
- **Der Absender**: Der Bescheid ist von der Stadt, abgerechnet hat der
  Versorger im Auftrag. Lasse wünscht „Stadt (über den Versorger)“. Gelesen
  wird heute, was das Modell als Absender nimmt; die Schreibweise gehört zu
  #584.
- Ob eine solche Unterlage im Dokument an den Mieter erscheinen soll, als
  Beleg dafür, dass nichts anfiel, ist nicht entschieden.
