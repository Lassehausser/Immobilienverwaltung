---
id: 0228
titel: Anschriften werden in der ganzen Anwendung nach einer Regel verglichen — Straße und Hausnummer entscheiden, Postleitzahl und Ort bestätigen, und fremd ist eine Anschrift nur bei klar anderer Straße
status: entschieden
datum: 2026-09-30
bereich: fachlogik
betrifft:
  - lib/anschrift.ts
  - lib/lesefehler.ts
  - lib/beleg/wiedererkennung.ts
  - lib/beleg/objektzuordnung.ts
  - lib/beleg/personen.ts
  - lib/mietanpassung.ts
  - lib/server/wiedererkennung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/mietanpassung.ts
  - lib/server/stammdaten.ts
  - lib/vertrag.ts
  - app/api/objekte/anschrift/route.ts
  - docs/fachwissen/anschrift.md
  - docs/fachwissen/wohnung-wiedererkennen.md
grundlage: []
verwandt: [0065, 0147, 0177, 0213, 0219, 0223, 0226]
ersetzt:
geprueft: entfaellt
---

## Kontext

Anschriften werden an fünf Stellen gegen die Objekte des Vermieters gehalten,
und bis zum 2026-09-30 hatte jede ihre eigene Regel:

| Stelle | Regel bis zum 2026-09-30 |
|---|---|
| Vertrag → Objekt (`schlageHausVor`, lib/beleg/wiedererkennung.ts) | ADR 0213, Punkt 1, und ADR 0223, Punkt 1: die Straße in Namensteil und Endung zerlegt, Lesefehler nach Länge des Namens (bis drei Buchstaben keiner, vier bis sechs einer, ab sieben zwei), eine bekannte Endung gilt als richtig gelesen, eine unbekannte wird auf eine häufige zurückgeführt, Formen ohne Endung und Zahlen nur buchstabengleich. Hausnummer genau. Postleitzahl genau, wenn gelesen, sonst der Ort nach der Staffel, ohne beides kein Vorschlag. Ein Ort mit Stadtteil: Straße und Hausnummer allein, als ungefähr. Mehrere Objekte: keines, außer genau eines buchstabengleich. |
| Mieterhöhung → Vertrag (`anschriftPasst`, lib/mietanpassung.ts) | ADR 0226: die Straße wie ADR 0213, die Hausnummer genau, Postleitzahl und Ort zählen nicht. |
| Rechnung → Objekt (`schlageObjektVor`, lib/beleg/objektzuordnung.ts) | ADR 0065: eine eigene Vergleichsform (Umlaute, ß, „strasse“ zu „str“, „platz“ zu „pl“), Straße und Hausnummer als ganze Wörter mit höchstens drei Wörtern dazwischen, kein Lesefehler. Mehrere Objekte: die Postleitzahl irgendwo im Text entscheidet. |
| Warnung beim Anlegen (lib/anschrift.ts, dazu eigene Kopien in der Oberfläche) | ADR 0147 und 0177: getrimmt und klein, buchstabengleich über Straße, Hausnummer und Postleitzahl. „Musterstrasse“ und „Musterstraße“ sind zwei Anschriften. |
| Archiv (Einreichung 5, #495, noch nicht auf `main`) | nimmt `anschriftPasst` umgekehrt: passt die Anschrift zu keinem Objekt, gehört das Schreiben zu keinem. |

**Der Auslöser.** Die Durchsicht von Einreichung 5 am 2026-09-30, Befund 1.
Weicht die gelesene Anschrift eines Mieterhöhungsschreibens um ein Zeichen ab,
hätte das Archiv das Schreiben von selbst abgelegt, mit dem Satz „Die
Anschrift gehört zu keinem Ihrer Objekte“. An den echten Lesungen vom
2026-09-29, ohne Personenbezug: wie gelesen lagen null von fünf Schreiben im
Archiv; mit einem an die Hausnummer angehängten Buchstaben, mit der
Hausnummer um eins versetzt oder mit einer anderen Anschrift derselben Straße
vier von fünf, darunter zwei, die die heutige Miete bestimmen. An erfundenen
Fällen genauso: „12“ statt „21“, „21a“, „21-23“, eine Straße ohne bekannte
Endung mit zwei vertauschten Buchstaben oder ohne die Punkte des Umlauts, und
ein Objekt, das Straße und Hausnummer in einem Feld trägt. Die Ursache war
keine falsche Schwelle, sondern eine weitere eigene Regel: dieselbe Abweichung,
die bei ADR 0226 nur die Vorbelegung kostete, entschied dort über das Archiv.

Lasse hat am 2026-09-30 festgelegt:

1. Die Regel zum Lesen und zur Fehlertoleranz von Anschriften aus ADR 0213
   und 0223 gilt in der ganzen Anwendung („Das sollte standard sein in der
   ganzen anwendung“).
2. Zwei Stufen: „passt“ so streng wie beim Vertrag; „fremd“ erst, wenn der
   Straßenname auch mit doppelt so vielen Lesefehlern zu keiner Straße des
   Vermieters passt, Hausnummer und Endung zählen dafür nicht; alles
   dazwischen ist eine Aufgabe für den Vermieter.
3. Postleitzahl und Ort bestätigen nur: Straße und Hausnummer entscheiden,
   Postleitzahl und Ort trennen zwei gleichnamige Häuser, eine Abweichung wird
   dem Vermieter genannt, und weichen beide ab, ist es ein anderer Ort.
4. Eine eigene Einreichung vor der des Archivs.

## Entscheidung

**Eine Anschrift wird überall nach derselben Regel gegen die Objekte des
Vermieters gehalten, an einer Stelle im Code (`lib/anschrift.ts`). Straße und
Hausnummer entscheiden, Postleitzahl und Ort bestätigen nur. Es gibt drei
Stufen: passt, unklar, fremd.**

Im Einzelnen:

**1. Lesen.** Straße, Hausnummer und Ort werden gelesen wie in ADR 0213,
Punkt 1, und ADR 0223, Punkt 1; die Tabellen stehen in
`docs/fachwissen/anschrift.md`. Die Hausnummer gleicht zusätzlich Striche an:
„14–16“ ist „14-16“; 14 bleibt nicht 14a und nicht 41.

**2. Postleitzahl und Ort** (Festlegung 3). Verglichen wird nur, was beide
Seiten tragen, die Postleitzahl genau, der Ort nach der Staffel:

- **bestätigt**: mindestens eines verglichen und gleich, keines abweichend;
- **abweichend**: genau eines abweichend, das andere gleich oder nicht da. Der
  Ort mit Stadtteil aus ADR 0223 ist ein Fall davon;
- **anderer Ort**: beide verglichen, beide abweichend;
- **nicht gelesen**: keines zu vergleichen.

**3. Die Stufen.**

- **passt**: die Straße ist gleich nach ADR 0213, die Hausnummer genau
  gleich, und es ist kein anderer Ort. Ohne Postleitzahl und Ort passt es
  ebenfalls — Folge aus „Straße und Hausnummer entscheiden“, nicht von Lasse
  eigens entschieden; bis dahin gab es beim Vertrag dann keinen Vorschlag.
  **Ungefähr** hat zwei Bedeutungen, und nur die erste geht an die
  Oberfläche. *Für den Vermieter* (`ungefaehr` im Vorschlag, wie in ADR 0213):
  die Straße ist nicht buchstabengleich, nur bis auf Lesefehler erkannt. Die
  Oberfläche begründet das Feld mit „Die Straße ist nur fast gleich“, und das
  muss stimmen: eine Abweichung von Postleitzahl oder Ort setzt es nicht, auch
  nicht der Ort mit Stadtteil aus ADR 0223 und nicht ein Ort, der ohne
  Postleitzahl nur bis auf Lesefehler bestätigt. Sie gehen allein über
  `plz_abweichend`, `ort_abweichend` und den Satz. *Innen*, für die Rangfolge
  unter mehreren Treffern (Punkt 4): in Straße, Postleitzahl oder Ort nicht
  Zeichen für Zeichen gleich.
- **fremd** (Festlegung 2): der Straßenname liegt bei keiner
  Gegenüberstellung innerhalb der doppelten Staffel. Gegenübergestellt werden
  die Namensteile ohne Endung, und wo keine Endung abtrennbar ist, die ganze
  Form und die Namensteile vor einer falsch gelesenen häufigen Endung; es zählt
  die nächste Paarung. Hausnummer, Endung, Postleitzahl und Ort zählen nicht.
  **Die doppelte Staffel ist mindestens zwei Lesefehler** — gesetzt beim Bau,
  nicht von Lasse entschieden: der Auftrag nannte mindestens einen, damit
  „Oststraße“ neben „Weststraße“ nicht fremd ist; „ost“ und „west“ liegen
  aber zwei auseinander. Im Zweifel nicht fremd, und das heißt: jede Lesart
  zählt, auf beiden Seiten. Eine Ziffer statt eines Buchstabens („L1ndenstraße“,
  „R0senweg“), ein Zusatz im Straßenfeld („Lindenstraße (Vorderhaus)“,
  „Lindenstraße Hinterhaus“, „Lindenstraße, Musterstadt“) und eine Hausnummer im
  Feld, vor oder hinter der Straße („14 Lindenstraße“), machen nichts fremd.
  **Ein Bruchstück ohne Namensteil ist unlesbar** — eine bloße Endung („Str.“),
  eine Zahl („14“) oder weniger als fünf Buchstaben —, und ohne lesbare Straße
  ist nichts fremd.
- **unklar**: alles dazwischen, eine Aufgabe für den Vermieter.

**4. Welches Objekt gemeint ist** (`findeHaus`). Kandidaten sind die Objekte,
zu denen die Anschrift passt. Bei mehreren **mit gleicher Straße und
Hausnummer** — zwei gleichnamige Häuser, wie Festlegung 3 sagt — entscheiden
zuerst Postleitzahl und Ort: gibt es bestätigte, bleiben nur sie. **Zwischen
verschiedenen Straßen entscheiden sie nie.** Dann ADR 0213: genau eines, das in
allen Merkmalen Zeichen für Zeichen passt (innen `ungefaehr`, Punkt 3). Sonst
keines; zwei Objekte an derselben Anschrift (ADR 0147) ergeben weiter keinen
Vorschlag, und ebenso zwei verschiedene Anschriften, die beide passen. Das
Ergebnis trägt den Satz, woran erkannt und was abweicht, und die abweichende
Postleitzahl oder den abweichenden Ort.

**5. Was jede Stelle damit tut.**

- **Vertrag**: das Objekt aus `findeHaus`; der Satz, `ungefaehr` (nur die
  Straße), `ort_abweichend` und neu `plz_abweichend` gehen im Objektvorschlag
  an die Oberfläche, die Messzeilen aus ADR 0213, Punkt 6, bleiben. `grund` ist
  `strasse_hausnummer_und_plz` nur bei übereinstimmender Postleitzahl.
- **Mieterhöhungsschreiben**: die Anschrift passt, wenn die Stufe `passt` ist.
  Postleitzahl und Ort des Empfängers und die des Objekts oder des gelesenen
  Vertrags gehen dafür mit. Neu ist nur: weichen beide ab, passt die Anschrift
  nicht.
- **Rechnung**: im freien Text werden die Stellen gesucht, an denen die
  Hausnummer eines Objekts als ganzes Wort steht, mit höchstens drei Wörtern
  Abstand zu einer Straßenfassung aus einem bis vier Wörtern davor, und
  entschieden wird über `findeHaus`. Eine Hausnummer hat höchstens drei Ziffern,
  ein Bereich sie auf beiden Seiten („12-14“); „14 - 70000“ ist keine Nummer
  und „14ab“ keine 14. „Str.“ und „Pl.“ werden auch vorn ausgeschrieben, wenn
  „des“ oder „der“ folgt. Stehen **unmittelbar** dahinter eine fünfstellige
  Postleitzahl und ein Wort, gelten sie als Postleitzahl und Ort dieser
  Anschrift. Steht die fünfstellige Zahl erst nach ein oder zwei anderen Wörtern
  („Kundennummer 12345 Rechnung“), darf sie bestätigen, aber keine Anschrift
  verwerfen. Sonst darf, wie bisher, eine Postleitzahl irgendwo im Text
  zwischen gleichnamigen Objekten entscheiden, nie zwischen verschiedenen
  Straßen. Der Vorschlag trägt `ungefaehr` (nur die Straße) und den Satz wie
  beim Vertrag, und `grund` nennt die Postleitzahl nur, wenn sie unmittelbar
  dahinter steht und stimmt, so wie es auch der Satz sagt.
- **Warnung beim Anlegen**: `POST /api/objekte/anschrift` nennt jedes
  vorhandene Objekt, zu dem eine neue Anschrift passt, als `gleich` (nach der
  Umformung Zeichen für Zeichen gleich) oder `ungefaehr`, mit Satz, nie das
  Objekt, das gerade bearbeitet wird. Die Anschrift steht im Rumpf.
- **Sperre und Unterscheidungsnummer** (ADR 0147, 0177) bleiben beim
  buchstabengleichen Schlüssel, bis das Formular die Warnung vom Server holt.
- **Archiv** (Einreichung 5): `gehoertZuKeinemHaus` ist nur wahr, wenn jedes
  Objekt `fremd` ist, und nie ohne lesbare Straße, ohne Objekte oder neben
  einem Objekt ohne Straße.

**6. Kein Modell entscheidet** (Regel 3). Verglichen werden Zeichenketten.

## Begründung

**Warum eine Regel und eine Stelle.** Jede eigene Regel ist eine Stelle, an der
dieselbe Anschrift anders ausgeht. Das Archiv hat gezeigt, dass das nicht nur
uneinheitlich ist, sondern gefährlich: eine Regel, die für eine Vorbelegung
richtig streng war, legte umgekehrt benutzt ein Schreiben still ab. Eine Regel
an einer Stelle lässt sich einmal prüfen, einmal messen und einmal berichtigen.

**Warum die beiden Richtungen verschieden streng sind.** Die Fehler kosten
ungleich. Ein falscher Treffer kostet einen Klick: er ist ein Vorschlag mit
Grund, und der Vermieter wählt ihn ab. Ein falsches „fremd“ legt eine
Mieterhöhung still ab, die die heutige Miete bestimmen kann, und der Vermieter
sieht es nie. Deshalb ist „passt“ so streng wie beim Vertrag und „fremd“ erst
bei klar anderer Straße; dazwischen entscheidet der Vermieter.

**Warum die Hausnummer genau.** Ein Lesefehler in der Hausnummer ist kein
Fehler im selben Haus, sondern ein anderes Haus: „Lindenstr. 14“ und
„Lindenstr. 41“ liegen einen Tausch auseinander (ADR 0213). Für „fremd“ zählt
sie aus demselben Grund nicht: eine andere Hausnummer derselben Straße ist ein
anderes Haus, aber kein Beweis, dass das Schreiben nicht zum Vermieter gehört —
ein Zeichen verlesen, die Absenderanschrift gelesen oder ein Zusatz, und genau
das war Befund 1.

**Warum Postleitzahl und Ort nur bestätigen.** Beide sind oft falsch gedruckt,
verlesen oder anders geschrieben: am 2026-09-29 standen auf einer Bestätigung
zwei Ziffern der Postleitzahl vertauscht, so auf dem Papier, und ein Ort mit
Stadtteil (ADR 0223, 0226). Straße und Hausnummer trennen die wenigen Objekte
eines Kleinvermieters schon; Postleitzahl und Ort trennen nur, was dort
gleich ist, zwei gleichnamige Straßen in zwei Orten. Weichen beide ab, ist
das kein Druckfehler mehr, sondern ein anderer Ort.

**Warum Postleitzahl und Ort nur gleichnamige Häuser trennen.** Im freien Text
einer Rechnung stehen mehrere Anschriften: der Empfängerblock, der Absender, die
Zeile mit dem Objekt („Kehrort: …“). „Bestätigt“ hieße dort nur, dass hinter
irgendeiner eine passende Postleitzahl steht, und der Empfängerblock hat sie
immer, die Objektzeile oft nicht. Wohnt der Vermieter in einem seiner Häuser,
bekäme die Rechnung dieses Haus, ganz gleich, welches sie meint, und der Grund
läse sich wie ein Beweis („Straße, Hausnummer und Postleitzahl stimmen
überein“). Festlegung 3 sagt es enger: die Postleitzahl trennt „zwei gleichnamige
Häuser“. Zwischen verschiedenen Straßen bleibt es mehrdeutig, zwei genaue
Treffer geben keinen Vorschlag, ein genauer sticht einen ungefähren.

**Warum „ungefähr“ an der Oberfläche nur die Straße meint.** Der Vertragsbildschirm
begründet das Feld mit „Die Straße ist nur fast gleich“ und nennt im Text
zweimal dieselbe Straße, wenn nur die Postleitzahl oder der Ort abwich. Was dort
abweicht, sagen `plz_abweichend`, `ort_abweichend` und der Satz. Die Rangfolge
braucht die weitere Bedeutung, und sie bleibt innen.

**Warum „fremd“ nur auf den Straßennamen sieht.** Was „gehört zu keinem Ihrer
Objekte“ belegt, ist eine Straße, die der Vermieter nicht hat. Eine andere
Endung („Lindenweg“ neben „Lindenstraße“) kann verlesen sein, eine andere
Hausnummer ist Befund 1, und Postleitzahl und Ort bestätigen nur.

## Verworfene Alternativen

**Eine eigene Regel je Stelle.** Der Zustand bis zum 2026-09-30; siehe
Kontext und Begründung.

**Eine Schwelle für beide Richtungen.** So stand es im Archiv: fremd war, was
nicht passt. Ein Zeichen in der Hausnummer machte eine Mieterhöhung fremd
(Befund 1).

**Nie wegen der Anschrift archivieren.** Von Lasse abgewählt: eine Anschrift,
die klar zu keinem Objekt gehört, ist ein guter Grund; nur muss sie klar sein.

**Die Postleitzahl bremst**, wie ADR 0213 bisher: eine gelesene Postleitzahl
musste genau passen, sonst kein Vorschlag. Ein Druckfehler in der
Postleitzahl kostete den Vorschlag, obwohl Straße und Hausnummer stimmten.

**Die Postleitzahl zählt nicht**, wie ADR 0226 bisher. Dann ist eine
Anschrift mit derselben Straße und Hausnummer in einem ganz anderen Ort ein
Treffer, und zwei gleichnamige Häuser sind nicht zu trennen.

**Bestätigt sticht genau, auch zwischen verschiedenen Straßen** — der erste Bau
dieser Einreichung: bei mehreren Treffern blieben zuerst nur die durch
Postleitzahl und Ort bestätigten, gleich welche Straße sie trugen. Im freien Text
einer Rechnung wählte das das Haus des Empfängerblocks statt das der
Objektzeile (Durchsicht, Befund 1).

**Die Regel im Archiv bauen** (Einreichung 5). Dann gälte sie dort und nicht
beim Vertrag, der Mieterhöhung und der Rechnung — eine sechste Regel statt
einer. Festlegung 4.

## Folgen

- 2026-09-30: Entscheidung und Code stehen in derselben Einreichung, entgegen
  `ABLAUF.md` („Eine Einreichung mit einer Entscheidung enthält keinen Code“).
  Ausdrücklich festgelegt von Lasse am 2026-09-29, nachdem auf die Regel und
  ihren Grund hingewiesen worden war; die Entscheidung liegt in seinem Bereich
  und braucht keine Freigabe.
- 2026-09-30: `lib/lesefehler.ts` ist neu: `abstand`, `erlaubteFehler` und
  `grundform`, bisher in lib/beleg/wiedererkennung.ts. Namen
  (lib/beleg/personen.ts) und Anschriften zählen damit an einer Stelle.
- 2026-09-30: `lib/anschrift.ts` führt das Lesen und Vergleichen: die Endungen,
  `zerlegeStrasse`, `vergleicheStrassen`, `vergleicheOrte`, `hausnummerform`
  und die Sätze, aus lib/beleg/wiedererkennung.ts gezogen, ohne Weiterleitung.
  Neu sind `vergleichePlzOrt`, `vergleicheAnschrift`, `findeHaus`,
  `gehoertZuKeinemHaus` und `aehnlicheAnschriften`. `schlageHausVor` und
  `ortMitStadtteil` entfallen: der Stadtteil ist ein Fall von „abweichend“
  und braucht keine eigene Erkennung. `anschriftsschluessel`,
  `gleicheAnschrift`, `anschriftBelegt` und `brauchtKennung` sind unverändert.
- 2026-09-30: Vertrag: `zuordnungAusBestand` nimmt `findeHaus`; der
  Objektvorschlag trägt `plz_abweichend`, und `grund` heißt nur noch mit
  übereinstimmender Postleitzahl `strasse_hausnummer_und_plz`.
- 2026-09-30: Mieterhöhung: `anschriftPasst` ist die Stufe `passt`, Signatur
  unverändert, Postleitzahl und Ort sind freiwillig. `schreibenAusLesung` gibt
  Postleitzahl und Ort des Empfängers mit, `zieleAusBestand` die des Objekts,
  `vertragszielAusLesung` die des gelesenen Vertrags — dessen Postleitzahl nur
  mit Stütze bei der Anschrift, wie im Vertragsvorschlag (ADR 0219; gesetzt
  beim Bau: am 2026-09-29 stand dort eine erfundene).
- 2026-09-30: Rechnung: `schlageObjektVor` sucht Kandidaten im Text und
  entscheidet über `findeHaus`; die eigene `vergleichsform` entfällt. Der
  Vorschlag trägt `ungefaehr`, `satz`, `ort_abweichend` und `plz_abweichend`.
  `grund` heißt nur noch bei einer Postleitzahl, die unmittelbar hinter der
  Anschrift steht und stimmt, `strasse_hausnummer_und_plz`; bis dahin genügte
  die Postleitzahl des Objekts irgendwo im Text, und der Satz daneben sagte,
  sie sei nicht gelesen.
- 2026-09-30: Warnung: `POST /api/objekte/anschrift`
  (`aehnlicheAnschriftenImBestand` in lib/server/stammdaten.ts, Typen
  `Anschriftsfrage`, `AehnlicheAnschrift`, `AnschriftGeprueft` und der Zugang
  `anschriftVergleichen` in lib/vertrag.ts). Eine Route mehr. Die
  Oberfläche ruft sie noch nicht. Ein Feld ist auf 200 Zeichen begrenzt
  (Straße, Ort), 20 (Hausnummer) oder 10 (Postleitzahl), sonst
  `rumpf_ungueltig`: `abstand` rechnet eine Matrix aus Zeichen mal Zeichen,
  gemessen 0,24 MB je 1 000 Zeichen.
- 2026-09-30: `docs/fachwissen/anschrift.md` ist neu; Abschnitt 1 von
  `wohnung-wiedererkennen.md` steht dort, mit Hausnummer (1.6), Ort (1.7),
  Postleitzahl und Ort, den Stufen und Beispielen.
- 2026-09-30: **Gekippte Erwartungen**, alle nach Festlegung 3 oder ihrer
  Folge, die Fälle aus lib/beleg/__tests__/wiedererkennung.test.ts jetzt in
  tests/anschrift.test.ts: ein Vertrag mit abweichender Postleitzahl, mit
  einem Ort außerhalb der Staffel ohne Postleitzahl oder mit einem anderen
  Ort ohne Stadtteil bekommt sein Objekt, mit Satz und der Abweichung, **nicht
  als ungefähr** (bisher keines); ein Vertrag ohne Postleitzahl und Ort
  bekommt es (bisher keines; Folge). Dazu nach Befund 4 der Durchsicht: der Ort
  mit Stadtteil setzt `ungefaehr` nicht mehr (tests/vertragsvorschlag.test.ts;
  bis dahin wahr nach ADR 0223), und ebenso wenig ein Ort, der ohne
  Postleitzahl nur bis auf Lesefehler bestätigt (bis dahin wahr nach ADR 0213).
  Erweitert, nicht gekippt: die Rechnung trägt `ungefaehr`, `satz`,
  `ort_abweichend` und `plz_abweichend`, der Objektvorschlag des Vertrags
  `plz_abweichend`. Entfallen mit ihren Funktionen: die vier Fälle der
  Vergleichsform der Rechnung und der Fall zu `ortMitStadtteil`.
- 2026-09-30: An den echten Lesungen vom 2026-09-29, vorher und nachher:
  fünf von fünf Verträgen finden ihr Objekt, keiner davon ungefähr; der Ort
  mit Stadtteil, bisher der eine ungefähre, steht als abweichender Ort.
  Fünf von fünf Mieterhöhungsschreiben passen zum Objekt, vorher wie nachher,
  jetzt mit Postleitzahl und Ort; zwölf von zwölf Dateien finden ihr Objekt im
  Belegeingang, keine ungefähr. Befund 1 der Durchsicht von Einreichung 5: mit
  angehängtem Buchstaben, um eins versetzter Hausnummer oder als Bereich war
  die Anschrift vorher bei fünf von fünf Schreiben fremd, jetzt bei keinem;
  von sechzehn erfundenen Fällen gingen vorher drei wie gewollt aus, jetzt
  alle.
- 2026-09-30: **Nach der Durchsicht dieser Einreichung berichtigt** (sieben
  Befunde): (1) Postleitzahl und Ort trennen nur Objekte mit gleicher Straße
  und Hausnummer, in `findeHaus` und beim Zweig „Postleitzahl im Text“; im
  ersten Bau stach „bestätigt“ die genaue Objektzeile, mit dem Haus des
  Empfängerblocks, an erzeugten Rechnungen bei doppelt so vielen falschen
  Häusern wie vorher. (2) Im Rechnungstext verschluckt ein Strich keine
  Hausnummer mehr („14 - 70000“), und eine fünfstellige Zahl, die nicht
  unmittelbar hinter der Nummer steht, verwirft keine Anschrift. (3) „Fremd“
  nimmt jede Lesart auf beiden Seiten (Ziffer statt Buchstabe, Zusatz im Feld,
  Hausnummer im Feld, Bruchstück unlesbar): 19 von 54 erfundenen Fällen waren
  falsch fremd, jetzt 2. (4) `ungefaehr` an der Oberfläche meint nur die
  Straße. (5) `grund` und `satz` der Rechnung stimmen überein. (6) Die Route
  begrenzt die Länge je Feld. (7) „Str.“ vorn vor „des“ und „der“, „14ab“ keine
  14, der Kommentar zum Objektvorschlag.

2026-10-05: **Die Stufen gehen in die drei Antworten aus ADR 0294** (sicher,
nicht sicher, mehrere), an jeder Stelle. Eine Abweichung, also nur Postleitzahl
oder nur Ort oder eine nur fast gleiche Straße, bleibt vorbelegt mit Hinweis
(Lasse: „A wie bisher“). Bei „anderer Ort“ und „unklar“ bleibt das Feld leer,
und die Seite nennt das Haus mit gleicher Straße und Hausnummer samt beiden
Werten und bietet an, es zu berichtigen (Testlauf vom 2026-10-05, Issue #729).
Der Satz mit beiden Werten, den `abweichungssatz` schon bildet, geht dafür an
die Oberfläche statt verloren.

2026-10-05: **Das Lesen nimmt mehr Formen, der Vergleich bleibt** (Issue #729,
Durchsicht; gesetzt beim Bau, nicht von Lasse entschieden). `sucheHaus` probiert
zu jeder gelesenen Anschrift Lesarten: die Hausnummer am Ende des Straßenfelds,
wenn das Nummernfeld leer ist oder dieselbe trägt, und das Straßenfeld ohne
Zusatz in Klammern oder hinter Komma, Semikolon oder Schrägstrich. Am Objekt
nur die Hausnummer, wenn sein Nummernfeld leer ist; ein Zusatz am Objekt
(„Vorderhaus“) trennt zwei Objekte an derselben Anschrift (ADR 0147) und
bleibt. Vor der Nummer bleiben mindestens drei Buchstaben stehen („P 7“ bleibt
eine Straße). Anlass: die Abrechnung sucht an den gelesenen Feldern statt im
freien Text, und der freie Text fand solche Anschriften, weil er jede
Wortfolge vor der Nummer probiert.

2026-10-14: Fehlende Umlautpunkte zählen beim Vergleich nicht, mit und ohne
Endung, und verbrauchen keinen Lesefehler (ADR 0364, Issue #1038).

2026-10-16: Punkt 2 geändert durch ADR 0390: dieselbe Stadt mit oder ohne
Ortsteil (`dieselbeStadt`) ist bei gleicher oder fehlender Postleitzahl kein
Fall von „abweichend“ mehr und auf keiner Seite ein Hinweis. Beim Mietvertrag
entscheiden die Stufen aus Punkt 3 ein ähnliches Haus: „passt“ mit
buchstabengleicher Straße (ADR 0364, Umlautpunkte eingeschlossen) ist
dasselbe Haus; eine Straße nur innerhalb der Staffel der Lesefehler, etwa
Berg- und Burgstraße, eine kurze Frage, ebenso „unklar“; „fremd“ oder eine
andere, sicher gelesene Hausnummer ein neues Haus (Lasses Antwort 38 a). Bei
der Abrechnung bleibt die Grenze, wie sie war.

2026-11-16: Punkt 2 und 3 für die Zuordnung eines Dokuments zu einem Haus
ergänzt durch ADR 0511: passt keines, kommen die fast passenden in Frage
(dieselbe Straße mit dem Stamm der Hausnummer, oder eine verlesene Straße an
Postleitzahl und Ort). Genau eines ist sicher, mehrere sind „prüfen“. Für
Vertrag, Mietanpassung und Abrechnung gilt die Regel unverändert.

## Offene Punkte

- 2026-09-30: **Die Sperre aus ADR 0147 und die Unterscheidungsnummer aus
  ADR 0177** folgen noch dem buchstabengleichen Schlüssel. Umgestellt wird,
  sobald das Formular die Warnung aus `POST /api/objekte/anschrift` holt;
  vorher sperrte der Server mehr, als der Browser warnt, und schickte eine
  Absage ohne Häkchen.
- 2026-09-30: **Hausnummern-Bereiche** („12-14“ gegen „12“) sind unklar und
  nicht passt. Ob ein Bereich die Nummern darin trägt, ist nicht entschieden.
- 2026-09-30: **Die Schwellen sind gesetzt, nicht gemessen** (ADR 0213,
  Punkt 6): die Staffel für „passt“, das Doppelte für „fremd“, die
  Mindestzahl von zwei Lesefehlern für „fremd“, die beim Bau statt der einen
  aus dem Auftrag gesetzt ist, dazu fünf Buchstaben, unter denen eine Straße
  unlesbar ist, und drei Ziffern, über denen im Rechnungstext keine Hausnummer
  mehr steht. Zu bestätigen von Lasse.
- 2026-09-30: **Die Oberfläche zeigt Abweichungen noch nicht.** Der
  Vertragsbildschirm liest `plz_abweichend` und `ort_abweichend` nirgends und
  sagt deshalb bei einem abweichenden Ort oder einer abweichenden
  Postleitzahl gar nichts, wo er bis zu dieser Einreichung fälschlich „Die
  Straße ist nur fast gleich“ sagte. Nico ergänzt einen eigenen Hinweis.
- 2026-09-30: **Der Empfängerblock im Suchtext der Rechnung.** Nennt die
  Rechnung sonst kein Objekt, bekommt das Haus, in dem der Vermieter selbst
  wohnt, den Vorschlag, wenn es zum Bestand gehört: die eigene Anschrift steht
  im Empfängerblock. In einem erzeugten Modell mit angenommenen Häufigkeiten
  ist das der größte Rest an falschen Vorschlägen. Ob der Empfängerblock aus
  dem Suchtext gehört, ist eine eigene Entscheidung.
- 2026-09-30: **Zwei Fälle bleiben falsch fremd**, obwohl ein Haus gemeint sein
  kann: „17.-Juni-Straße“ neben „Straße des 17. Juni“, und bei einem Eckhaus
  („Lindenstraße/Gartenweg“) die zweite der beiden Straßen. Umgekehrt ist eine
  Straße mit demselben ersten Wort nie fremd, sondern unklar („Am Bahnhof“
  neben „Am Markt“, „Zur Mühle“ neben „Zum Sonnenhof“): das erste Wort des
  Feldes zählt als Form, und ein Vorwort liegt nie weit vom anderen. Das ist
  die sichere Richtung, kostet aber dem Archiv ein Schreiben, das es sonst
  abgelegt hätte. Und im Rechnungstext zählt ein einzelner Buchstabe hinter
  der Nummer zu ihr („14 a)“ als 14a, „14 E-Mail“ als 14e).
- 2026-09-30: **Eine fremde Straße im Briefkopf** ist fremd: die Anschrift
  des Absenders, wo das Modell sie statt der des Empfängers gelesen hat,
  gehört zu keinem Objekt. Die Gegenprobe gegen die Anschrift des Vermieters
  im Profil ist Sache des Archivs (Einreichung 5).
