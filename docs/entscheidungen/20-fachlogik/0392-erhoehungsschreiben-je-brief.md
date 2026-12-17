---
id: 0392
titel: Jeder Brief einer Mieterhöhung bleibt eine eigene Mietanpassung — zwei Briefe mit verschiedenem Datum werden nie zusammengefügt, eine Datei mit zwei Briefen bleibt ganz, und die heutige Miete wird aus dem letzten Schreiben vorbelegt; eine Erhöhung ohne Stichtag fragt immer „Ab wann?“
status: entschieden
datum: 2026-10-16
bereich: fachlogik
betrifft:
  - lib/beleg/zusammenfuegen.ts
  - lib/beleg/seiten.ts
  - lib/beleg/briefe.ts
  - lib/beleg/mietanpassung-schema.json
  - lib/server/dokument.ts
  - lib/beleg/schreiben.ts
  - lib/mietanpassung.ts
  - lib/abrechnungsjahr.ts
  - lib/server/mietanpassung.ts
  - lib/server/vertragsanpassungen.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/uebernahme.ts
  - lib/rueckfragen.ts
  - supabase/migrations/0135_brief_der_mietanpassung.sql
grundlage: []
verwandt: [0218, 0226, 0227, 0236, 0275, 0278, 0281, 0336, 0362]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #905, aus Lasses Lauf vom 2026-10-08. Drei Wohnungen in Haus A hatten
Mieterhöhungsschreiben von 2009 und 2019, eine dazu eine Bestätigung von 2025.

- **Das Modell hat zwei Briefe zusammengefügt.** Im 2. OG lagen die Briefe vom
  02.09.2009 und vom 26.03.2019 in zwei Dateien. Die Regeln sagten „getrennt“,
  die Signale −4 (Anrede oben, anderes Briefdatum), das Modell „zusammen“.
  Zwei Erhöhungsschreiben mit verschiedenem Briefdatum sind keine harte Grenze
  (ADR 0362, Punkt 7, vorher ADR 0278). Im EG ging dabei der Brief von 2019
  verloren.
- **Der Gewinner hing an der Reihenfolge des Hochladens.** `verschmelzeSeiten`
  (lib/beleg/seiten.ts) lässt die frühere Seite gewinnen. Mit dem Brief von
  2009 vorn galt dessen Stichtag, mit dem von 2019 vorn eine Mischung aus
  beiden: der Betrag von 2019 mit der Erhöhung von 2009.
- **Eine Datei mit zwei Briefen wurde nie vorbelegt.** Im UG lagen der Brief
  von 2019 und eine Bestätigung von 2025 in einer Datei. ADR 0226, Punkt 2,
  schließt ein Schreiben „aus einer Datei, in der ein zweites Schreiben
  beginnt“, von der Vorbelegung aus, weil die Beträge aus beiden stammen
  können. Die Lesung hatte die beiden Blätter richtig getrennt.
- **Die heutige Miete musste eingetippt werden.** Ein Schreiben füllt nie das
  Feld des Vertrags, und wer die Miete aus den Briefen eintippte, schrieb sie
  ungewollt auf den Mietbeginn zurück (ADR 0275).
- **Die Bestätigung von 2025 nennt keinen Stichtag**, aber eine andere
  Vorauszahlung. Nach ADR 0226, Punkt 5, gilt dann das Datum des Schreibens.
  Lasse weiß nicht, seit wann der Betrag gilt.

Zwei Annahmen aus den Notizen hielten am Seitenbild nicht: die Briefe sagen
„zusätzlich Nebenkosten“, die Miete ist also keine Inklusivmiete; und dass
Notiz 21 und 22 Fehler seien (Lasse hatte die Beträge selbst getippt).

Lasse am 2026-10-09: „Es hätten eigentlcih die Zahlen aus den
Mieterhöhungsschreiben die Basis für das Feld sein.“ Und zu zwei Briefen in
einem Dokument: je Brief eine eigene Mieterhöhung; abgelöste und alte
Schreiben zugeklappt.

Lasse hat am 2026-10-16 entschieden (Bündel C, Punkt C4): verschiedenes
Briefdatum als harte Grenze; der Gewinner nie nach der Reihenfolge; je Brief
eine Mietanpassung bei ganzer Datei; Vorbelegung auch bei einer Datei mit
zwei Briefen; die heutige Miete aus dem letzten Schreiben, der Betrag des
Vertrags bleibt; die Reihe je Wohnung mit „abgelöst“ und „vor dem
Abrechnungsjahr“; und eine Regel für Schreiben ohne Stichtag.

## Entscheidung

**1. Zwei Erhöhungsschreiben mit verschiedenem Briefdatum werden nie
zusammengefügt.** Das ist eine harte Grenze (`verstossZwischen`,
lib/beleg/zusammenfuegen.ts): nie überstimmbar, gegen das Modell, gegen den
Vorschlag der Regeln und im Rückfall. Das ändert ADR 0362, Punkt 7, die
ADR 0278 ersetzt hat. Das Signal „anderes Datum im Briefkopf“ bleibt daneben
stehen.

Die Grenze steht nur zwischen Briefanfängen: zwei Blättern, beide als
Mietanpassung eingeordnet, die jedes ein Schreiben beginnen (oben Anrede oder
Betreff, keine Zustimmungsseite) und von denen keines auf das andere antwortet
(Zustimmung mit dessen Briefdatum). Eine Zustimmungsseite oder eine
Fortsetzungsseite trägt oft ihr eigenes Datum, etwa das der Unterschrift;
sie bleibt beim Brief, zu dem sie gehört.

**2. Der Gewinner hängt nie an der Reihenfolge des Hochladens**
(`verschmelzeSeiten`, lib/beleg/seiten.ts). Werte zweier Briefe kommen nach
Punkt 1 nicht mehr zusammen; es gilt der Stichtag des einen Briefs, aus dem
die Werte stammen. Innerhalb eines Briefs gewinnt die Seite mit dem
Briefkopf. Jede andere Seite gehört zu dem Brief, auf den sie antwortet,
sonst mit eigenem Datum zum jüngsten Brief, der nicht nach ihr liegt, sonst
zu dem Brief der Seite davor.

**3. Eine Datei mit zwei Briefen ergibt je Brief eine Mietanpassung, und die
Datei bleibt ganz.** Sie wird nicht getrennt. Das schreibt ADR 0281 fort
(dort „Ein zweites Schreiben in einer Datei wird genannt, nicht getrennt“,
aus ADR 0219, Punkt 10): genannt und nicht getrennt bleibt es, aber jeder
Brief wird als eigenes Schreiben gelesen, vorgeschlagen und bestätigt. Ein
Brief ohne Datum bleibt ein Brief. Derselbe Brief ist es nur bei gleichem
Briefdatum, gleichem Stichtag und gleichen neuen Beträgen.

Jede Mietanpassung trägt den Brief, aus dem sie stammt, damit kein Brief
zweimal angewendet wird und keiner als erledigt gilt, weil ein anderer
derselben Datei es ist. Eine Bestätigung muss bei einer Datei mit mehreren
Briefen den Brief nennen; ohne ihn wird sie abgewiesen, statt auf den ersten
zu raten. Die Datei gilt erst als geprüft, wenn jeder ihrer Briefe erledigt
ist: mit einer Mietanpassung, ausdrücklich abgewählt, bestätigt ohne Stufe
(er ändert nichts) oder ohne Wirkung nach der Archivregel aus ADR 0227. Ein
nur nicht angehakter Brief bleibt offen und erscheint wieder.

**4. Die Vorbelegung schließt eine Datei mit zweitem Schreiben nicht mehr
aus**, sobald die Briefe einzeln geführt werden (Punkt 3). Das ändert
ADR 0226, Punkt 2, im Absatz „Nicht vorbelegt wird“. Die übrigen Ausschlüsse
dort bleiben.

**5. Die heutige Miete wird aus dem letzten Schreiben der Reihe vorbelegt**,
als vorangehaktes Schreiben, aus dem eine Stufe ab dessen Stichtag wird. Nie
im Feld des Vertrags: der Betrag dort bleibt der des Vertrags am Mietbeginn,
sonst wäre er eine Berichtigung ab Mietbeginn (ADR 0275). Die Vorbelegung
wird nie mit „inklusive Nebenkosten“ begründet.

**6. Der Server liefert die Reihe je Wohnung**: alle Schreiben nach
Briefdatum geordnet, jedes mit zwei Kennzeichen:

- **abgelöst**: es gibt ein neueres Schreiben derselben Reihe, nach
  Briefdatum, ohne Briefdatum nach Stichtag;
- **vor dem Abrechnungsjahr**: es gilt vor dem Beginn des ältesten noch nicht
  abgerechneten Abrechnungszeitraums des Hauses; gibt es keinen, vor dem
  Beginn des zuletzt abgeschlossenen. Maßgeblich ist der Zeitraum des Hauses,
  nicht das Kalenderjahr. Gesucht wird vom ältesten abgerechneten Zeitraum an
  bis zum zuletzt abgeschlossenen, und eine Lücke zwischen zwei abgerechneten
  zählt als noch nicht abgerechnet; ohne jede Abrechnung gilt der zuletzt
  abgeschlossene. Abgerechnet ist ein Zeitraum, für den eine übernommene
  eigene Abrechnung vorliegt oder eine in der Anwendung, die geprüft,
  versendet oder ersetzt ist. Gemessen wird am Stichtag, ohne ihn am
  Briefdatum. Ein Brief, der noch nach dem Tag fragt, liegt nicht „vor dem
  Abrechnungsjahr“, bis er beantwortet ist.

Wie die Oberfläche sie zeigt, etwa zugeklappt, entscheidet sie. Das Haus ist
beim übernommenen Vertrag das seines Mietverhältnisses, sonst das erkannte;
ohne Haus gilt das Kalenderjahr.

**7. Ein Schreiben ohne lesbaren Stichtag bekommt nie ein geratenes Datum.**

- **Eine Erhöhung** fragt immer „Ab wann?“, gleich wie alt sie ist (Lasses
  Antwort 30).
- **Eine reine Bestätigung** mit abweichendem Betrag gilt spätestens ab dem
  Briefdatum, ohne Frage, wenn das Briefdatum vor dem Abrechnungsjahr liegt
  (Punkt 6). Sonst fragt sie „Seit wann?“.
- **Auf „Seit wann?“ gibt es eine dritte Antwort, den Knopf „Ab
  Briefdatum“** (Lasses Antwort 37, 2026-10-16), nur bei einer Bestätigung mit
  gelesenem Briefdatum und nie auf „Ab wann?“. Sie und die Bestätigung vor dem
  Abrechnungsjahr gelten „spätestens seit“ dem Briefdatum: die Stufe steht am
  Briefdatum, und an ihr steht der früheste mögliche Beginn in der Form aus
  ADR 0236 (`gueltig_ab_fruehestens`), der Tag nach dem Beginn der Stufe
  davor. So lässt sich der genaue Tag später nachtragen.

Das ändert ADR 0226, Punkt 5, wo bisher ohne eigenen Stichtag das Datum des
Schreibens galt.

## Begründung

**Eine harte Grenze statt eines Gewichts**, weil das Modell die Signale
gesehen und trotzdem zusammengefügt hat. Zwei Briefe mit verschiedenem Datum
sind zwei Erklärungen des Vermieters, auch wenn sie dieselben Mieter nennen.
ADR 0362 hält genau solche Fälle außerhalb der Reichweite des Modells.

**Nicht die Reihenfolge**, weil sie dem Ordner auf dem Rechner folgt und über
die Briefe nichts sagt. Dieselben Dateien in anderer Reihenfolge dürfen kein
anderes Ergebnis geben.

**Je Brief, nicht je Datei**, weil eine Mieterhöhung eine Erklärung ist und
keine Datei. Die Datei zu trennen, ist nie entschieden worden (ADR 0218,
Offene Punkte), und wird hier nicht gebraucht.

**Die heutige Miete aus dem letzten Schreiben**, weil sie dort steht und der
Vermieter sie sonst abtippt. Lasse am 2026-10-09: die Zahlen aus den
Schreiben hätten „die Basis für das Feld sein“ sollen; am 2026-10-16 genauer:
die heutige Miete, nicht der Betrag des Vertrags. Der Betrag des Vertrags
bleibt, weil er der
Anfang der Reihe ist; ein Betrag aus einem Brief am Mietbeginn wäre eine
Berichtigung, die niemand gemeint hat (ADR 0275).

**Ohne Stichtag kein geratenes Datum.** Belegt ist bei einer Bestätigung nur,
dass der Betrag am Briefdatum galt; ein früheres Datum belegt kein Blatt
(ADR 0226, Punkt 5). Für eine Bestätigung vor dem Abrechnungsjahr reicht
dieses „spätestens“, und eine Frage, die niemand beantworten kann („weiß ich
nicht“, Lasse zur Bestätigung von 2025), kostet nur. Eine Erhöhung gilt
dagegen meist erst nach dem Brief; „spätestens ab Briefdatum“ legte sie zu
früh. Deshalb fragt sie immer.

## Verworfene Alternativen

**Die Briefe zusammenhalten und nur die Werte je Brief führen.** Dann bleibt
das Modell an einer Stelle, an der es sich schon geirrt hat, und jedes Feld
braucht eine Zuordnung zu seinem Brief.

**Die Datei an der Briefgrenze trennen.** Möglich, aber nie entschieden
(ADR 0218), und Punkt 3 erreicht dasselbe, ohne dass der Vermieter zwei
Dateien sieht, wo er eine abgelegt hat.

**Das Feld des Vertrags mit der heutigen Miete füllen.** Dann ist der Betrag
am Mietbeginn falsch, und jede Abrechnung vor dem letzten Brief rechnet mit
der heutigen Miete.

**Ohne Stichtag immer das Briefdatum nehmen** (ADR 0226, Punkt 5, bisher).
Für eine Erhöhung legt das Datum sie zu früh, und für eine Bestätigung
im Abrechnungsjahr ist es geraten.

## Folgen

- `lib/beleg/zusammenfuegen.ts`: die harte Grenze `brief` zwischen zwei
  Briefanfängen mit verschiedenem Briefdatum, dazu ein Satz in der Anweisung
  an das Modell („Zwei Schreiben mit verschiedenem Datum sind zwei
  Dokumente“); ein Test mit vertauschter Reihenfolge der Dateien an den
  gesicherten Lesungen der drei Wohnungen (#905,
  `tests/erhoehungsbriefe-905.test.ts`): das Ergebnis bleibt gleich.
- `lib/beleg/seiten.ts` und `lib/server/dokument.ts`: die Seiten je Brief, der
  jüngste Brief vorn, jeder weitere unter `weitere_schreiben`; dafür bekommt
  jede Seite ihren Text mit. `lib/beleg/briefe.ts` zerlegt die Lesung in
  Briefe; der Fragebogen der Mietanpassung fragt weitere Briefe derselben
  Datei als Liste ab (`lib/beleg/mietanpassung-schema.json`).
- `lib/beleg/schreiben.ts`, `lib/server/mietanpassung.ts` und
  `lib/server/vertragsanpassungen.ts`: je Brief ein Schreiben mit eigenem
  Vorschlag und eigener Kennung (`schreiben_id`); `vorbelegbar` ohne den
  Ausschluss der Datei mit zweitem Schreiben, solange der Text nicht mehr
  Briefe nennt als gelesen; die Reihe mit beiden Kennzeichen (`alsReihe`),
  die Grenze in `grenzeDerSchreiben` (`lib/abrechnungsjahr.ts`), die Frage in
  `stichtagNachGrenze` und der früheste Beginn in `fruehestensVor`
  (`lib/mietanpassung.ts`).
- Migration 0135 gibt `mietanpassung` die Spalte `brief`: Briefdatum,
  Stichtag und neue Beträge des Briefes, aus dem die Anpassung stammt. Eine
  Zeile von vor 0135 ordnet der Server einem Brief nur zu, wo die Datei einen
  trägt oder das Datum eindeutig ist; sonst bleiben die Briefe der Datei offen,
  lassen sich nicht anwenden und tragen einen Hinweis
  (`brief_angewendet_unklar`). So entsteht keine Stufe zweimal.
- Ein ohne Mietanpassung erledigter Brief (abgewählt oder ohne Stufe) steht am
  Kopf seiner Datei in `beleg.hinweis_antworten`. Abgewählt wird bei der
  Übernahme des Vertrags über `abgewaehlt`, je `schreiben_id`, nur mit Blick
  auf den Vertrag.
- Neue Kennungen im Katalog (ADR 0334): `ab_wann_frage`, `seit_wann_frage`,
  `ab_briefdatum_nur_seit_wann`, `brief_nicht_genannt`,
  `brief_angewendet_unklar`, `abgewaehlt_nicht_offen`; der Knopf
  `KNOPF_AB_BRIEFDATUM`.
- Die zunächst offenen Punkte zum Abrechnungsjahr, zur Ordnung der Reihe,
  zum gewinnenden Datum, zur Form der Vorbelegung und zur Erhöhung ohne
  Stichtag hat Claude am 2026-10-16 für Lasse im Rahmen seiner Antworten
  festgelegt (Punkte 2, 5, 6 und 7).
- In ADR 0226, 0236, 0281 und 0362 steht unter „Folgen“ ein datierter
  Verweis hierher.
- 2026-10-16: Beim Bau in der Durchsicht nachgeschärft, nicht eigens von
  Lasse entschieden: die Grenze nur zwischen Briefanfängen und die
  Zustimmungsseite beim Brief (Punkt 1), die Zuteilung der übrigen Seiten
  (Punkt 2), der Brief an der Mietanpassung, die Absage ohne genannten Brief
  und wann ein Brief erledigt ist (Punkt 3), die Suche der Grenze mit Lücken
  (Punkt 6).
- 2026-10-18: Die Antwort „Ab Briefdatum“ aus Punkt 7 gibt es nach ADR 0394
  auch auf der Belegseite (`anpassungsvorschlag`, `wendeAnpassungAn`), mit
  denselben Regeln.

## Offene Punkte

- 2026-10-16: **Die Reihe ist je Vertrag gebaut, nicht je Wohnung.** Punkt 6
  sagt „je Wohnung“; der Server liefert die Schreiben eines Vertrags
  (`anpassungenZumVertrag`). Bei einem Mieterwechsel stehen die Schreiben an
  den Vormieter damit nicht in der Reihe des Nachmieters. Ob das so gemeint
  war, ist nicht geklärt.

- 2026-10-16: **Kontobewegungen als Quelle des Datums.** Wann ein Betrag ohne
  Stichtag zu gelten begann, ließe sich an den Zahlungen ablesen. Die Tabelle
  `kontoumsatz` gibt es, aber nichts füllt sie.
