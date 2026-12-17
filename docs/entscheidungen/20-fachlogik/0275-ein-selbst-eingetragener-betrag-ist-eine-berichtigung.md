---
id: 0275
titel: Ein selbst eingetragener Betrag ist die Berichtigung eines Lesefehlers, ohne Rückfrage — nur die Angabe „geändert ab“ legt eine spätere Stufe an
status: entschieden
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/betragsherkunft.ts
  - lib/server/betragsherkunft.ts
  - lib/server/uebernahme.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/uebernahme/route.ts
  - components/betragsfragen.tsx
  - components/pruefbildschirm.tsx
grundlage:
  - "§ 556 Abs. 3 BGB"
  - "§ 560 Abs. 4 BGB"
verwandt: [0173, 0202, 0206, 0226, 0274]
ersetzt: [0236]
geprueft: nein
---

## Kontext

Seit ADR 0236 fragt die Übernahme eines Vertrags nach jedem gelesenen Betrag
(Kaltmiete, Betriebs- oder Heizkostenvorauszahlung), den der Vermieter durch
einen anderen ersetzt hat und den kein mitbestätigtes Schreiben erklärt:
„Lesefehler korrigiert“ oder „seitdem erhöht“. Ohne Antwort weist der Server
die Übernahme mit 409 `betrag_frage` ab, und der Vermieter muss antworten und
noch einmal übernehmen.

Am 2026-10-04 hat Lasse die Einrichtung mit echten Unterlagen durchlaufen
(Issue #654). Ein Mietvertrag führte die Beträge in einer eigenen Spalte neben
den Zeilen; gelesen wurde die Summe der Spalte als Heizkostenvorauszahlung
(Issue #653). Der Vermieter setzte sie auf 0, also auf den Betrag des
Vertrags. Die Übernahme fragte daraufhin, ob seitdem erhöht wurde. Seine Notiz
dazu: der Text sei zu lang und unverständlich. Die Frage hatte mit dem, was
er getan hatte, nichts zu tun: er hatte einen Lesefehler berichtigt, und das
tut, wer im Prüfschritt einen Betrag ändert, fast immer.

Lasse hat am 2026-10-04 entschieden: was der Nutzer aktiv einträgt, gilt als
Berichtigung eines Lesefehlers, ohne Rückfrage; nur ein Häkchen „Betrag hat
sich seit Vertragsbeginn geändert“ fragt nach dem Datum.

Dagegen stand der Fall, für den ADR 0236 die Frage eingeführt hatte (Issue
#523): trägt der Vermieter die heutige Vorauszahlung statt der aus dem Vertrag
ein und vergisst das Häkchen, gilt sie seit dem Einzug, und die Abrechnung
rechnet dem Mieter zu viel Vorauszahlung an — die Nachzahlung ist zu klein,
und niemand merkt es. Im Lauf war das zu sehen: der Vertrag nennt 160 € im
Monat, eine Abrechnung desselben Mietverhältnisses für 2024 3.000 € im Jahr.
Vorgeschlagen war, wenigstens einen Hinweis zu zeigen, wenn ein anderes
Dokument im Konto dem eingetragenen Betrag widerspricht. Lasse hat am
2026-10-05 nach diesem Einwand entschieden: ohne Rückfrage **und ohne
Hinweis**.

## Entscheidung

**Ersetzt der Vermieter im Prüfschritt einen gelesenen Betrag, gilt der
eingetragene als Berichtigung eines Lesefehlers, ab Vertragsbeginn, ohne
Rückfrage und ohne Hinweis. Eine spätere Stufe entsteht nur, wenn er zu
diesem Betrag ausdrücklich angibt, dass er sich seit Vertragsbeginn geändert
hat, und ab wann („geändert ab“, ein Datum oder „weiß ich nicht“).**

Im Einzelnen:

**1. Ohne Angabe ein Lesefehler.** Der eingetragene Betrag ist der des
Vertrags und gilt ab Beginn. Er steht im Feldabgleich als Korrektur (ADR
0173), und seine Herkunft heißt „als Lesefehler korrigiert“ — wie in ADR 0236
Punkt 2.

**2. Mit der Angabe „geändert ab“ eine spätere Stufe.** Der gelesene Betrag
bleibt ab Beginn stehen, der eingetragene gilt ab dem genannten Tag, als
Mietanpassung von Hand — wie in ADR 0236 Punkt 3, ausgelöst durch die Angabe
statt durch die Antwort auf eine Rückfrage. „Weiß ich nicht“ ist erlaubt, mit
denselben Festlegungen wie in ADR 0236 (spätester Tag, die Abrechnung fragt,
wo er zählt).

**3. Die Angabe gilt nur für einen ersetzten Betrag.** Wo nichts gelesen ist,
der eingetragene Betrag dem gelesenen gleicht oder ein mitbestätigtes
Schreiben den Betrag ändert (ADR 0226), gibt es keine spätere Stufe, die
entstehen könnte; eine Angabe dazu bleibt ohne Wirkung.

**4. Kein Hinweis aus anderen Dokumenten.** Auch wenn eine Abrechnung oder
ein anderes Dokument im Konto einen anderen Betrag nennt, wird bei der
Übernahme weder gefragt noch hingewiesen.

**Weiter gilt aus ADR 0236**, unverändert:

- **Jeder Betrag trägt und zeigt seine Herkunft**: laut Vertrag, laut
  Mieterhöhung vom …, von Hand eingetragen am …, als Lesefehler korrigiert.
  Gezeigt wird sie an jeder Stufe, in der Einrichtung und danach.
- **Ein Schreiben, das später kommt, wird als Quelle vorgeschlagen**, wenn es
  zu einer Stufe von Hand passt. Nie still.
- **Ändern ohne Schreiben bleibt erlaubt**, auf allen drei Wegen.
- **Kein Modell** (Regel 3). Gerechnet und verglichen wird im Code.
- Die Festlegungen zu „weiß ich nicht“, zur Frage der Abrechnung je
  Zeitraum, zum Anlass ohne Frage und zu zwei Beträgen mit demselben
  Stichtag.

## Begründung

**Wer im Prüfschritt einen Betrag ändert, berichtigt fast immer einen
Lesefehler.** Der Prüfschritt ist dafür da, das Gelesene mit dem Blatt zu
vergleichen. Eine Frage, die jede Berichtigung unterbricht, um den seltenen
anderen Fall abzufangen, trifft die Falschen, und sie wird nach dem zweiten
Mal ohne Lesen beantwortet — dann schützt sie auch den seltenen Fall nicht
mehr.

**Wer weiß, dass sich ein Betrag geändert hat, sagt es von sich aus.** Der
Weg dafür bleibt, er ist nur keine Rückfrage mehr, sondern eine Angabe, die
der Vermieter macht, wenn sie zutrifft.

**Das Risiko ist bekannt und gewählt.** Trägt der Vermieter die heutige
Vorauszahlung ein und gibt nicht an, seit wann sie gilt, rechnet die
Abrechnung sie seit dem Einzug, und eine Nachzahlung fällt still zu klein
aus. Lasse hat diesen Fall am 2026-10-05 gesehen und sich trotzdem gegen
Rückfrage und Hinweis entschieden. Auffangen lässt sich der Fall danach nur
noch bei der Durchsicht der Abrechnung, bevor sie als geprüft gilt (Regel 8).

## Verworfene Alternativen

**Die Rückfrage behalten (ADR 0236).** Sie unterbricht jede Berichtigung,
und ihr Text war im Lauf zu lang und unverständlich. Das war der Anlass.

**Ohne Rückfrage, aber mit Hinweis, wenn ein anderes Dokument widerspricht**
— etwa eine alte Abrechnung mit höherer Vorauszahlung. Vorgeschlagen im
Einwand vom 2026-10-05 als Schutz für den Fall aus Issue #523. Von Lasse
verworfen: ohne Rückfrage und ohne Hinweis. Der Fall bleibt damit ungeschützt;
das ist die bewusst gewählte Folge.

## Folgen

- 2026-10-05: Entscheidung und Code stehen in derselben Einreichung, als
  Ausnahme von `ABLAUF.md`, die Lasse für Einreichungen aus einem Testlauf
  festgelegt hat.
- 2026-10-05: Die Übernahme antwortet nicht mehr mit 409 `betrag_frage`.
  Die Angabe „geändert ab“ kommt in `ueberschrieben`, je Betrag
  `{ geaendert_ab: JJJJ-MM-TT | null }`. Die Antwortform aus ADR 0236
  (`{ art: 'lesefehler' }`, `{ art: 'erhoeht', gilt_ab }`) bleibt als
  Eingang erlaubt, damit die heutige Oberfläche nicht bricht, bis sie auf
  das Häkchen umgestellt ist (Nico).

## Offene Punkte

- 2026-10-05: **Die Mietermaske** (offener Punkt aus ADR 0236) fragt
  weiterhin nicht. Mit dieser Entscheidung ist das die Regel und keine
  Lücke mehr; wer dort einen Betrag ändert, hat ihn „von Hand eingetragen
  am“ dem Tag der Änderung.
- 2026-10-05: **Rechtlich ungeprüft**, wie in ADR 0236: dass die
  Betriebskostenabrechnung die vereinbarten Vorauszahlungen abzieht und nicht
  die geleisteten. Die Frage selbst steht seit dem 2026-10-05 als offene
  ADR 0284.
