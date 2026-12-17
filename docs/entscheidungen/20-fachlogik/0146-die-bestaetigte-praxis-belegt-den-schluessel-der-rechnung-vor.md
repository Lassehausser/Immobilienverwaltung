---
id: 0146
titel: Die bestätigte Praxis belegt den Schlüssel der Rechnung vor, und der Vermieter kann sie überstimmen
status: entschieden
datum: 2026-09-20
bereich: fachlogik
betrifft:
  - lib/vertrag.ts
  - lib/server/abrechnung.ts
  - lib/server/eigene-abrechnung.ts
  - lib/umlagepraxis.ts
  - supabase/migrations/0046_bezugsgroesse_gesamt.sql
grundlage: []
verwandt: [0021, 0045, 0097, 0099, 0101, 0111]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0097 sagt seit dem 2026-09-14: „Aus der bestätigten Praxis des Hauses wird
vorbelegt. Liegt für Haus, Kostenart und Jahr eine bestätigte Entscheidung des
Vermieters vor, steht sie im Feld." **Gebaut ist davon nichts.**

Gemessen an `main`: der Schlüssel, mit dem gerechnet wird, kommt
ausschließlich aus `kostenposition.umlageschluessel` am einzelnen Beleg
(`lib/server/abrechnung.ts`). Die Tabelle `umlagepraxis` wird im ganzen
Abrechnungslauf **an einer einzigen Stelle** gelesen, und dort nur nach ihren
Kostenart-Codes für die Vollständigkeitsliste; ihr `schluessel` geht in keine
Rechnung ein.

Der Vermieter bestätigt also eine Entscheidung mit Begründung, und sie bleibt
folgenlos. Das ist der Kern von Issue #110.

Drei weitere Befunde am selben Weg, alle aus dem Bau von PR #111:

- **Der Server gibt zu wenig heraus** (#115). `Vorlage` trägt keine
  Belegkennung, `Praxisvorschlag` kein Bestätigungsdatum, und es gibt keinen
  Zugang für die **geltende** Praxis eines Hauses — `geltendePraxis()` steht,
  ist aber nicht über HTTP erreichbar. Ohne Herkunft, Datum und Weg zum Beleg
  gilt die Vorbelegung nach ADR 0097 nicht.
- **Zwei Bezugsgrößen im Vorschlag, eine im Eingang** (#113). Der Vorschlag
  liefert die des Hauses und die der Wohnung, gespeichert wird eine, und
  welche gemeint ist, sagt weder Typ noch Kommentar.
- **Die Typen sind für die Oberfläche nicht importierbar** (#112). Sie liegen
  in `lib/server/`, und `app/**` darf von dort nichts holen (ADR 0045). Die
  Oberfläche führt deshalb rund ein Dutzend Typen von Hand nach; ihr eigener
  Kommentar sagt: „Was hier abweicht, fällt erst am Bildschirm auf."

Dazu ein vierter, der bisher wie eine Randnotiz gelesen wurde: **der Wechsel
des Schlüssels an einer Position wird an zwei Stellen angeboten und
funktioniert an keiner.** Es gibt keine Route; der Browser baut die Adresse
von Hand, und bedient wird sie nur vom Übungsbestand. In der echten Stellung
bricht sie mit „Diese Position gibt es nicht." ab.

Wahl des Projektinhabers vom 2026-09-20: **Weg A** aus #110.

## Entscheidung

**Erstens: die Praxis belegt vor, der Beleg rechnet.** Liegt für Haus,
Kostenart und Jahr eine bestätigte Praxis vor, steht ihr Schlüssel im Feld der
Rechnung. Gerechnet wird weiterhin mit dem, was an der Kostenposition steht —
die Praxis füllt es, sie ersetzt es nicht. Damit bleibt ADR 0097 in Kraft und
der Rechenkern unberührt.

**Zweitens: die Vorbelegung trägt ihre Herkunft.** Der Server gibt zu jeder
vorbelegten Zeile die Herkunft, das Bestätigungsdatum und die Kennung des
Belegs heraus, aus dem sie stammt. Dafür wird die geltende Praxis eines Hauses
über einen eigenen Lesezugang erreichbar. **Ohne diese Angaben wird nicht
vorbelegt** — das ist die Bedingung aus ADR 0097 und keine Ausschmückung.

**Drittens: der Vermieter kann überstimmen, und das kostet keine Begründung.**
Der Wechsel des Schlüssels an einer Position bekommt seinen Zugang. Eine
Begründung wird dabei **nicht** verlangt: ADR 0097 fordert sie für die
*Praxis* des Hauses, nicht für die Berichtigung einer einzelnen Rechnung. Wer
an einer Rechnung etwas richtigstellt, trifft keine Grundsatzentscheidung.

**Viertens: beide Bezugsgrößen werden gespeichert.** `eigene_abrechnung_position`
bekommt eine Spalte für die Bezugsgröße des Hauses neben der der Wohnung
(Migration 0046). Bisher ging die Gesamtgröße beim Speichern verloren, sobald
eine Einheitsgröße vorlag.

**Fünftens: die Typen der vier Zugänge wandern in `lib/vertrag.ts`.** Damit
hält der Übersetzer beide Seiten gegeneinander, statt dass eine Umbenennung
still als „—" auf dem Bildschirm endet.

## Begründung

**Warum Weg A und nicht Weg B.** Weg B — die Praxis rechnet unmittelbar — ist
der gerade Weg, und er hat etwas für sich: was der Vermieter begründet hat,
wäre dann auch das Wirksame. Er ersetzt aber ADR 0097, fasst
`lib/server/abrechnung.ts` an und nimmt dem Beleg die Rolle, die er seit
ADR 0021 hat. Weg A baut eine Entscheidung, die schon getroffen ist; Weg B
träfe eine neue.

**Warum die Herkunft die Bedingung ist und nicht die Zierde.** Eine
Vorbelegung ohne sichtbare Quelle ist von einer Modelllesung nicht zu
unterscheiden — und genau die hat ADR 0021 aus den Feldern verbannt. Der
Vermieter muss sehen können, dass **er selbst** das entschieden hat, wann, und
auf welchem Blatt es stand. Sonst ist ADR 0021 nicht verengt, sondern still
umgedreht.

**Warum das Überstimmen keine Begründung kostet.** Eine Begründung, die man
für jede Korrektur an jeder Rechnung tippen muss, wird nach dem dritten Mal
eine Formalie — und eine Formalie ist keine Begründung. Die Stelle, an der
eine Begründung etwas wert ist, ist die Praxis des Hauses, weil sie für alle
kommenden Abrechnungen gilt. Dort verlangt ADR 0097 sie, und dort bleibt sie.

**Warum beide Bezugsgrößen.** „76,00 m² von 435,00 m²" ist **eine** Aussage,
und die Hälfte davon ist keine halbe Aussage, sondern eine andere. Wer später
nachvollziehen will, wie der Betrag zustande kam, braucht das Verhältnis und
nicht einen seiner beiden Teile. Die Oberfläche zeigt heute schon beide; dass
nur einer ankommt, ist ein Verlust ohne Gegenwert.

**Warum die Typen wandern.** ADR 0045 verspricht, dass der Vertrag der Ort
ist, an dem sich Oberfläche und Kern gegenhalten lassen. Für diese vier
Zugänge ist das Versprechen heute nicht eingelöst. Besonders sticht die Liste
der Probe-Arten heraus: ihr Kommentar in `lib/beleg/praxis.ts` sagt
ausdrücklich, eine neue Art falle der Oberfläche als Übersetzerfehler auf.
**Das stimmt nicht** — sie spiegelt die Liste von Hand. Ein Versprechen im
Kommentar, das der Code nicht hält, ist schlechter als kein Versprechen.

## Verworfene Alternativen

**Weg B: die Praxis rechnet.** Siehe oben. Bleibt der Kandidat, falls sich die
Vorbelegung als zu schwach erweist — dann aber als eigene Entscheidung, die
0097 ersetzt.

**Die Schlüsselspalte der Positionstabelle zur Anzeige machen**, statt ihr
einen Zugang zu geben. Billiger, und es macht den toten Knopf ehrlich. Es
nimmt dem Vermieter aber die Möglichkeit, eine falsche Vorbelegung
richtigzustellen — und eine Vorbelegung, die man nicht überstimmen kann, ist
keine Vorbelegung, sondern eine Vorschrift.

**Nur die Bezugsgröße der Wohnung speichern**, wie es die Oberfläche heute
annimmt. Kein Schemaschritt, und es schriebe nur auf, was ohnehin gilt. Der
Nenner wäre dann aber dauerhaft verloren, und er steht auf dem Blatt.

**Nur die Probe-Arten in den Vertrag holen.** Löst den einen Fall, in dem der
Kommentar ausdrücklich lügt, und lässt die übrigen elf Typen abgeschrieben.
Verworfen, weil der nächste stille Auseinanderlauf dann eben woanders
passiert.

## Folgen

Ein Lesezugang für die geltende Praxis je Haus kommt hinzu. `Vorlage` und
`Praxisvorschlag` wachsen um Belegkennung und Bestätigungsdatum; `GeltendePraxis`
führt sie mit, statt sie beim Lesen fallen zu lassen.

`abrechnungPositionAendern` bekommt seine Route und seinen Eintrag im Vertrag.
Der Client kann aufhören, die Adresse von Hand zu bauen.

Migration 0046 ist **unveränderlich** wie jede andere. Die neue Spalte ist
nullable: die Zeilen, die vor ihr entstanden sind, haben die Gesamtgröße nie
gespeichert, und sie nachträglich zu erfinden wäre schlimmer als sie leer zu
lassen.

Die Oberfläche kann ihre Handabschriften streichen, sobald die Typen im
Vertrag stehen — und `app/texte/proben.ts` hält seinen Katalog dann gegen den
Kern statt gegen den Spiegel. Das ist Nicos Seite und braucht keinen eigenen
Wunsch.

Die Sätze der Übernahme nennen künftig Beschriftungen statt Spaltennamen
(#114), und Befund und Fundstelle des Abrechnungszeitraums heißen gleich
(#116). Beides ist Umsetzung und keine Wahl; es steht hier, weil es im selben
Zug geschieht.

## Offene Punkte

Was gilt, wenn die bestätigte Praxis und der am Beleg gelesene Schlüssel
auseinandergehen. Heute gewinnt beim Vorbelegen die Praxis; ob der Widerspruch
dem Vermieter angezeigt werden sollte, ist nicht entschieden und gehört zur
Oberfläche.

Ob eine Änderung an einer Position, die vom Vorjahr abweicht, später eine
eigene Auffälligkeit bekommt. `lib/umlagepraxis.ts` führt dafür bereits eine
Art; sie wird hier nicht angefasst.
