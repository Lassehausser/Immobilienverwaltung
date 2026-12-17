---
id: 0314
titel: Das Kassenzeichen eines Bescheids ist ein eigenes Feld und zählt für den Doppelverdacht nie; der Verdacht kommt gebündelt mit dem Dokument
status: ersetzt
datum: 2026-10-07
bereich: fachlogik
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/verarbeitung.ts
  - lib/doppelerfassung.ts
  - lib/server/doppelverdacht.ts
  - lib/server/bestaetigen.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0040, 0088, 0130, 0173, 0234, 0307]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-10-06 (Issue #795, Notizen 27 und 28, Frage 8 und e) hat der
Vermieter zwei Gebührenbescheide der Stadt über Grundbesitzabgaben geprüft,
einen für 2024 und einen für 2025. Beide tragen dasselbe **Buchungszeichen**:
ein Kassenzeichen des Objekts, unter dem die Stadt die Zahlungen Jahr für Jahr
zuordnet, kein Zähler der Bescheide. Eine Rechnungsnummer steht auf keinem der
beiden.

Der Fragebogen sagte bis heute bei `rechnungsnummer`: „Bei einem
Gebührenbescheid das Kassenzeichen.“ Das Modell hat genau das getan, und
`doppelverdacht()` wertet eine gleiche Nummer allein als Verdacht (ADR 0130,
erste Regel). Folge: **jeder** Jahresbescheid derselben Stadt meldet den des
Vorjahres als mögliches Doppel. Es ist die Ablage, die falsch ist, nicht die
Lesung.

Dazu zwei Befunde über den Zeitpunkt und die Form:

- Der Verdacht entsteht nur beim **Bestätigen**. Wer ein Dokument öffnet, sieht
  ihn nicht, und in der Sammelprüfung verschwindet die Karte mit dem Speichern,
  bevor der Hinweis zu lesen ist.
- Er kommt **je früherem Beleg einzeln**. Bei zwei früheren Belegen stehen zwei
  fast gleiche Kästen untereinander.

Entschieden hat Lasse:

- 2026-10-06, Frage e: „Eleganter ist ein eigenes Feld ‚Buchungszeichen‘ oder
  ‚Kassenzeichen‘, das gelesen wird und für das Doppel nicht zählt.“
- 2026-10-06, Frage 8: „Das sollte mir eigentlich direkt ins Auge springen,
  wenn ich das Dokument öffne.“
- 2026-10-07, zur Einschränkung: „ja sollte nicht zählen aber nur bei
  schreiben die sowas verwenden vielleicht kann man das einschränken anstelle
  dass man das generisch macht die nummer kann sonst leicht verwechselt
  werden“. Das Risiko, das er nennt: ein Feld für jedes Dokument verleitet das
  Modell, eine echte Rechnungsnummer dort abzulegen, und die Doppelprüfung
  fiele still weg.

Offen blieb, woran der Server erkennt, dass ein Dokument ein solches Schreiben
ist.

## Entscheidung

**Erstens: ein eigenes Feld `kassenzeichen`, nur für den Bescheid einer
Behörde.** Der Fragebogen der Rechnung fragt `kassenzeichen` und
`kassenzeichen_fundstelle` ab. Gefüllt wird es nur bei der Dokumentart
`gebuehrenbescheid`; bei jeder anderen Art bleibt es leer. Die Beschreibung von
`rechnungsnummer` sagt umgekehrt, dass Kassenzeichen, Buchungszeichen und
Aktenzeichen eines Bescheids dort **nicht** hingehören.

**Zweitens: das Merkmal ist die Art des Dokuments, und es wird an zwei Stellen
geprüft, nicht nur in der Beschreibung.**

- **Beim Lesen.** Ist ein Dokument nicht als `gebuehrenbescheid` gelesen und
  steht trotzdem ein Wert im Kassenzeichen, gilt dieser Wert als
  Rechnungsnummer, sofern die leer ist; sonst entfällt er. Im Zweifel zählt
  die Nummer. Damit geht Lasses Risiko, eine echte Rechnungsnummer im falschen
  Feld, nicht still verloren.
- **Beim Vergleichen.** Gilt ein Dokument als `gebuehrenbescheid` — nach der
  geltenden Art, also der vom Vermieter bestätigten, sonst der gelesenen
  (ADR 0234) —, zählt an ihm **keine Nummer**. Das deckt, was die erste Stelle
  nicht sieht: ein Kassenzeichen, das trotz der Beschreibung in der
  Rechnungsnummer steht, die Bescheide, die vor dieser Entscheidung gelesen
  wurden, und ein Dokument, das der Vermieter erst nachträglich als Bescheid
  bestätigt.

**Drittens: das Kassenzeichen zählt für den Doppelverdacht nie**, auch nicht als
schwaches Zeichen neben anderen. Die zweite Regel aus ADR 0130 bleibt, wie sie
ist: ohne brauchbare Nummer müssen Lieferant, Betrag und Rechnungsdatum alle
drei stimmen. Sie findet denselben Bescheid zweimal, den Bescheid des
Folgejahres nicht.

**Viertens: der Verdacht kommt mit dem Dokument, einmal je Dokument.** Die
Liste der Dokumente, aus der die Rechnungsmaske und die Sammelprüfung ihre
Daten holen, trägt je Dokument höchstens **einen** Doppelverdacht, und in ihm
die Liste der früheren Dokumente, die wie dasselbe aussehen.

- Dieselbe Regel und derselbe Bestand wie beim Bestätigen: `doppelverdacht()`,
  nur Dokumente desselben Objekts (ADR 0130, „Viertens“), nur ihre Köpfe
  (ADR 0088), nur solche, an denen ein Betrag steht.
- Den Verdacht trägt das **spätere** Dokument, nach dem Zeitpunkt des
  Hochladens, wie bei derselben Datei (`dieselbe_datei`, Grund `hochgeladen`).
- Was dieselbe Datei ist, steht dort und nicht noch einmal im Doppelverdacht:
  ein Sachverhalt, ein Hinweis. `dieselbe_datei` bleibt, wie es ist.
- Ein Hinweis zur Kenntnis, keine Sperre und keine Prüfmarke (ADR 0130,
  ADR 0307, Stufe 3).

## Begründung

**Warum die Art und kein anderes Merkmal.** Der Server kennt an jedem Dokument
seine geltende Art, auch an einem ungeprüften, und der Vermieter kann sie
bestätigen und berichtigen. Sie ist dasselbe Merkmal, an dem schon hängt, ob
ein Dokument Kosten trägt (ADR 0040, ADR 0234), und das Feldverzeichnis führt
das Kassenzeichen seit jeher als mögliches Feld genau des Gebührenbescheids
und keiner anderen Art. Es ist das einfachste verlässliche Merkmal, weil es
nichts Neues erfindet.

**Warum zwei Stellen.** Lasses Einwand richtet sich gegen die eine Richtung:
eine echte Nummer im falschen Feld. Die schützt die Prüfung beim Lesen. Die
andere Richtung, ein Kassenzeichen im Feld der Rechnungsnummer, ist der Fehler
dieses Laufs; ihn darf die Beschreibung allein nicht tragen, denn sie hat ihn
bis heute selbst verlangt. Die Prüfung beim Vergleichen hängt an der geltenden
Art und gilt deshalb auch für alles, was schon im Bestand liegt.

**Warum an einem Bescheid gar keine Nummer zählt.** Was auf einem Bescheid an
Nummern steht — Kassenzeichen, Buchungszeichen, Aktenzeichen des Finanzamts —,
bezeichnet das Objekt oder den Vorgang und nicht das einzelne Schreiben. Eine
gleiche Nummer sagt dort nichts über ein Doppel. Was ein Doppel ausmacht,
derselbe Absender, derselbe Betrag, dasselbe Datum, fängt die zweite Regel.

**Warum in der Liste und nur am späteren.** Die Liste holen die Rechnungsmaske,
die Sammelprüfung und die Seite der Dokumente; sie trägt schon `dieselbe_datei`
nach demselben Muster. Ein Verdacht an beiden Dokumenten eines Paares wäre
derselbe Hinweis zweimal, und das ältere ist meist längst geprüft.

## Verworfene Alternativen

**Nur die Beschreibung im Fragebogen.** Das Modell entschiede allein, ob die
Doppelprüfung greift. Genau das ist Lasses Einwand, und die alte Beschreibung
hat den Fehler selbst erzeugt.

**Ein Feld für jedes Dokument** („Kunden-, Kassen- oder Vertragsnummer“).
Ausdrücklich verworfen von Lasse am 2026-10-07: die Nummer wird leicht
verwechselt.

**Die Kostenart des Katalogs** (Grundsteuer, Müllabfuhr, Straßenreinigung).
Sie steht erst nach dem Bestätigen fest; beim Öffnen eines ungeprüften
Dokuments, wo der Verdacht jetzt gebraucht wird, gibt es sie nicht. Abfall und
Entwässerung stellen außerdem auch private Entsorger und Stadtwerke mit einer
echten Rechnungsnummer in Rechnung, und ein Bescheid trägt oft mehrere
Kostenarten.

**Der Absender ist eine Behörde**, erkannt am Namen („Stadt“, „Gemeinde“,
„Landratsamt“). Ein Raten an einer Zeichenkette. Stadtwerke heißen wie die
Stadt und stellen gewöhnliche Rechnungen; ein Bescheid im Auftrag der Gemeinde
kommt vom Versorger.

**Das Kassenzeichen als schwaches Zeichen** zusammen mit Zeitraum, Betrag oder
Absender, die Frage aus dem Issue. Lasse: es zählt nicht. Und die drei anderen
Angaben genügen schon allein.

**Eine Spalte `beleg.kassenzeichen`.** Keine Regel rechnet und vergleicht damit;
gelesen und angezeigt wird es aus der Lesung, wie die Fundstellen. Erst wenn
der Vermieter es berichtigen soll, braucht es einen Ort, an dem es gespeichert
wird.

**Den Verdacht in der Vorbelegung der Rechnung liefern**, wie Nico es am
2026-10-06 vorgeschlagen hat. Die Vorbelegung holt die Oberfläche je Dokument
einzeln, und es gibt sie nur bei einer Rechnung mit Lesung. Die Liste trägt
alle Dokumente auf einmal und neben `dieselbe_datei`, das schon dort steht.

**Den Verdacht an beiden Dokumenten zeigen.** Derselbe Hinweis zweimal, und am
älteren, meist schon geprüften Dokument ohne Anlass.

**Je früherem Dokument ein eigener Verdacht**, wie beim Bestätigen. Das ist der
Befund aus Notiz 27: zwei fast gleiche Kästen, zu lang zum Lesen.

## Folgen

- Die Antwort auf das Bestätigen trägt `doppelverdacht` weiter als Liste je
  früherem Beleg, mit derselben Regel und demselben Bestand wie die Liste. Ob
  sie neben dem Verdacht beim Laden noch gebraucht wird, entscheidet die
  Oberfläche.
- Der Bestand, gegen den beim Bestätigen verglichen wird, sind jetzt nur Köpfe
  mit einem Betrag. Bis heute zählten auch Folgeseiten, und ein Dokument ohne
  Betrag galt als eines über null Euro.
- Kein Feldabgleich für das Kassenzeichen (ADR 0173): der Vermieter gibt es
  nicht ein, also gibt es nichts zu vergleichen.

- 2026-10-14: Ersetzt durch ADR 0365. Geändert ist nur „Viertens“: den
  Hinweis trägt jedes unbestätigte Exemplar, nicht nur das spätere.

## Offene Punkte

- [ ] „Beide behalten“ (Notiz 28, Vorschlag im Issue) hat am Server keinen
      Zustand. Der Verdacht steht am späteren Dokument, solange beide da sind.
      Soll ein Knopf ihn zum Schweigen bringen, braucht es dafür eine eigene
      Entscheidung und einen Ort, an dem das gemerkt wird.
- [ ] Ob ein Bescheid je eine Nummer trägt, die das einzelne Schreiben
      bezeichnet (eine Bescheidnummer), ist nicht gemessen. Bis dahin zählt an
      einem Bescheid keine.
      2026-10-07: Lasse ist damit einverstanden, bis ein Bescheid mit eigener
      Nummer auftaucht. Offen bleibt nur die Messung.
- [ ] Das Kassenzeichen ist nur zu sehen, nicht zu berichtigen.
