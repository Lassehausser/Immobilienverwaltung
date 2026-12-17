---
id: 0128
titel: Der Verbrauchsanteil wandert aus der Einrichtung heraus — er ist eine Wahl und wird erst verlangt, wo er wirkt
status: entschieden
datum: 2026-09-19
bereich: fachlogik
betrifft:
  - supabase/migrations/0045_verbrauchsanteil_darf_fehlen.sql
  - lib/modell.ts
  - lib/vertrag.ts
  - lib/umlagepruefung.ts
  - lib/server/stammdaten.ts
  - docs/fachwissen/heizkosten.md
grundlage:
  - "§ 7 Abs. 1 HeizkostenV"
  - "§ 8 Abs. 1 HeizkostenV"
verwandt: [0090, 0100, 0123]
ersetzt:
geprueft: nein
---

## Kontext

Die Einrichtung fragt bei zentraler Heizung zwei Werte ab: welcher Anteil der
Heiz- und der Warmwasserkosten nach gemessenem Verbrauch verteilt wird. Beide
standen auf **70**, vorbelegt, und beide waren Pflicht — ohne sie kam der
Vermieter nicht weiter.

Aus dem Testdurchlauf vom 2026-09-18 kam die Frage, ob 70 richtig ist.
Nachgesehen am 2026-09-19 bei gesetze-im-internet.de, nicht aus dem Gedächtnis:

- **§ 7 Abs. 1 HeizkostenV**: mindestens 50, höchstens 70 vom Hundert nach
  erfasstem Wärmeverbrauch. Genau 70 sind **zwingend**, wenn drei Bedingungen
  zusammentreffen — das Gebäude verfehlt das Anforderungsniveau der
  Wärmeschutzverordnung 1994, es heizt mit Öl oder Gas, und die freiliegenden
  Wärmeverteilungsleitungen sind überwiegend gedämmt.
- **§ 8 Abs. 1 HeizkostenV**: dieselbe Spanne für Warmwasser, **ohne**
  zwingenden Satz.

70 ist damit immer zulässig — es ist das obere Ende. Ein gesetzlicher
Normalfall ist es nicht, und in der Maske sah es wie einer aus.

**Beim Nachsehen fiel das Schwerere auf: den Wert liest niemand.** In
`lib/abrechnung/`, `lib/rechnen.ts` und `lib/server/abrechnung.ts` steht zu
`objekt.verbrauchsanteil_heizung` und `verbrauchsanteil_warmwasser` kein
einziger Treffer. Die Software teilt Heizkosten heute nicht in Grund- und
Verbrauchsanteil auf; die Rechenwege der HeizkostenV sind nicht gebaut. Die
einzige Regel, die einen Verbrauchsanteil prüft
(`verbrauchsanteil_ausser_spanne`), liest ihn von einem **hochgeladenen Blatt**
und nicht aus dieser Spalte.

Ein Pflichtfeld, das die Arbeit aufhält, bevor es irgendetwas trägt — dasselbe
Muster wie die Wohnfläche vor ADR 0090 und wie die Gesamtfläche vor ADR 0123.

## Entscheidung

**Erstens: der Verbrauchsanteil ist in der Einrichtung kein Pflichtfeld mehr.**
`offenePunkteObjekt` meldet ihn nicht mehr als fehlend. Migration 0045 erlaubt
`null` in beiden Spalten und nimmt ihnen die Vorgabe 0,70. **`null` heißt „noch
nicht gewählt" und ausdrücklich nicht 0,70.**

**Zweitens: die Vorbelegung entfällt.** `neuesObjekt` setzt beide Felder auf
leer statt auf `'70'`.

**Drittens: die Spanne bleibt.** Steht ein Wert da, muss er zwischen 50 und 70
liegen — in der Maske, im Server und in der Datenbank. Migration 0045 hat die
Bedingung nicht angetastet.

**Viertens: die Wahl wird erklärt, und zwar im Fachwissen.**
`docs/fachwissen/heizkosten.md` nennt die Spanne, den einen zwingenden Fall,
was ein höherer oder niedrigerer Anteil für den Mieter bedeutet, und woher der
Wert kommt, wenn es schon eine Abrechnung gab. Der Meldungskatalog in
`lib/umlagepruefung.ts` zeigt für `verbrauchsanteil_ausser_spanne` jetzt dorthin
statt auf `null`.

**Fünftens: die Abfrage beim Rechnen wird noch nicht gebaut.** Die Absicht ist,
den Wert dort zu verlangen, wo er wirkt — beim Erstellen der Abrechnung, so wie
`keine_wohnflaeche` es für die Wohnfläche tut. Das geht heute nicht: es gibt
keine Kostenzeile, deren Ergebnis von ihm abhinge. Eine Sperre, die auf nichts
zeigt, hielte den Vermieter auf, ohne dass ein Ergebnis davon abhinge. Sie
gehört an den Tag, an dem der Heizkosten-Rechenweg entsteht.

**Sechstens: das Baujahr wird nicht verwendet und nicht entfernt.** Keine der
drei Bedingungen des § 7 Abs. 1 steht in den erhobenen Daten. Das Baujahr wäre
allenfalls ein Anhaltspunkt für die erste, und ein Signal, das nicht eindeutig
ist, ist zu schwach, um daran eine Rechtsfolge zu hängen: ein saniertes
Altbauhaus kann das Niveau erfüllen, ein unsanierter Neubau es verfehlen.
Entscheidung des Projektinhabers vom 2026-09-19.

## Begründung

Zwei Fehler steckten übereinander, und der obere hat den unteren verdeckt.

Der obere ist die Vorbelegung. Sie ist eine Aussage: steht dort 70, sagt die
Software, das sei der übliche Wert. Das stimmt nicht — die Verordnung kennt
eine Spanne und keinen Regelwert.

Der untere ist die Pflicht. Ein Pflichtfeld verspricht, dass ohne es etwas
nicht geht. Hier ging alles ohne es: kein Rechenweg liest den Wert. Der
Vermieter wurde aufgehalten und bekam dafür nichts. Die Reihenfolge war
außerdem verkehrt — gefragt wurde in der Einrichtung, also **bevor** eine
frühere Abrechnung hochgeladen ist, aus der die Antwort abzulesen wäre.

Die Antwort darauf steht schon im Repository. ADR 0090 hat sie für die
Wohnfläche formuliert: die Pflicht wandert dorthin, wo sie wirkt. Am Vertrag
ein `kann`, an der Wohnung erlaubt zu fehlen, beim Rechnen verlangt. Hier
dasselbe, mit einer Einschränkung — der letzte Schritt fehlt noch, weil es die
Stelle noch nicht gibt, an der er wirken würde. Das ist ehrlicher, als eine
Sperre zu bauen, die nichts schützt.

Die Erklärung gehört ins Fachwissen und nicht in einen Feldtext, weil sie eine
Fachaussage mit Rechtsgrundlage und Prüfstatus ist. Der Meldungskatalog führte
`§ 7 Abs. 1 HeizkostenV` schon und zeigte auf `null`, mit dem Vermerk, die
Datei sei „geplant und nicht vorhanden" — die Lücke war benannt, bevor sie
jemand gebraucht hat.

Zum Baujahr: der Reflex wäre gewesen, aus einem vorhandenen Feld eine Ableitung
zu bauen, weil es da ist. Die Bedingung des § 7 Abs. 1 ist dreiteilig, und
keiner ihrer Teile ist erhoben; aus dem Baujahr allein folgt keine der drei.
Eine Software, die aus einem schwachen Signal eine Rechtsfolge zieht, ist
schlechter als eine, die fragt.

## Verworfene Alternativen

**50 statt 70 vorbelegen.** Verschiebt nur, welche unbegründete Aussage
dasteht. Das untere Ende ist so wenig ein Normalfall wie das obere.

**Die Vorbelegung nehmen, die Pflicht lassen.** Der erste Entwurf dieser
Entscheidung, am selben Tag verworfen. Er hätte dem Vermieter zwei leere
Pflichtfelder hingestellt, ohne Erklärung in der Maske und ohne dass irgendetwas
von der Antwort abhinge — für ihn schlechter als vorher, weil er statt einer
falschen Vorgabe gar keinen Anhaltspunkt gehabt hätte.

**Die Abfrage schon jetzt an den Abrechnungslauf hängen.** Sähe nach der
richtigen Bewegung aus und wäre eine Sperre ohne Gegenstand: keine Kostenzeile
liest den Wert. Sie aufzustellen hieße, dem Vermieter eine Bedingung zu
nennen, die für das Ergebnis folgenlos ist.

**Den Wert aus der alten Betriebskostenabrechnung vorschlagen.** Fachlich der
beste Weg, und die Zutaten liegen da: beide Abrechnungsfragebögen lesen den
Verteilerschlüssel wörtlich, daraus entsteht `grundanteilHundertstel`, und
`lib/umlagepruefung.ts` rechnet den Verbrauchsanteil bereits daraus. Nicht hier
gebaut, weil es eine eigene Bewegung ist — der Vorschlag muss an den Beleglauf
und nicht an die Einrichtung. Als offener Punkt aufgenommen.

**Die Spalten ganz entfernen, wie die Gesamtfläche.** Naheliegend, weil
dasselbe Muster. Verworfen: anders als die Gesamtfläche ist der
Verbrauchsanteil eine Angabe, die die Software sicher brauchen wird, sobald sie
Heizkosten aufteilt. Zu löschen, was in Kürze wiederkommt, kostet zwei
Migrationen statt keiner.

**Das Baujahr entfernen.** Dasselbe Argument: es hat einen absehbaren Zweck —
Mietspiegel und ortsübliche Vergleichsmiete nach § 558 BGB, sobald die Software
eine Kappungsgrenze rechnet.

## Folgen

- **2026-09-19** Die Einrichtung geht ohne Verbrauchsanteil weiter. Vorher hielt
  sie an, und zwar für eine Angabe, die kein Rechenweg liest.
- **2026-09-19** Beide Felder sind leer statt auf 70 vorbelegt.
- **2026-09-19** `objekt.verbrauchsanteil_heizung` und
  `verbrauchsanteil_warmwasser` sind `null` erlaubt und ohne Vorgabe
  (Migration 0045). Die Bedingung 0,50 bis 0,70 gilt unverändert.
- **2026-09-19** `docs/fachwissen/heizkosten.md` existiert, mit drei Aussagen in
  der Tabelle, alle `ungeprueft`.
- **2026-09-19** Die Regel `verbrauchsanteil_ausser_spanne` nennt eine
  Fundstelle. `tests/umlagepruefung.test.ts` zählt die Regeln ohne Fachaussage
  ab; die Liste ist von zwei auf eine geschrumpft. Das ist eine neue
  Entscheidung und keine Testanpassung (Regel 5).
- **2026-09-19** `offenePunkteObjekt` hat erstmals Tests
  (`tests/erfassungsmodell.test.ts`, neun Fälle). Sie hatte bis dahin keinen,
  obwohl sie entscheidet, ob die Einrichtung weitergeht.
- **2026-09-19** Die Oberfläche kennt die Änderung nicht. Sie zeigt weiterhin
  zwei Felder, jetzt leer und ohne Erklärung. Eigenes Issue.

## Offene Punkte

- **2026-09-19** Den Wert beim Rechnen verlangen, sobald es einen Rechenweg
  gibt, der ihn liest. Vorbild ist `keine_wohnflaeche` in
  `lib/server/abrechnung.ts`. Ohne diesen Schritt bleibt der Verbrauchsanteil
  eine Angabe, die erhoben werden **kann** und nie verlangt wird.
- ~~**2026-09-19** Den Wert aus einer früheren Abrechnung vorschlagen, statt ihn
  zu erfragen. Empfehlung: an den Beleglauf hängen, nicht an die Einrichtung —
  und einen Hinweis geben, wenn der eingetragene Wert dem widerspricht, was auf
  dem Blatt steht.~~ **Erledigt am 2026-10-01** mit ADR 0241 (Issue #354): der
  Server schlägt den Anteil aus Messdienst- und eigener Abrechnung vor, und
  eine Abweichung am Objekt ist ein offener Punkt.
- **2026-09-19** Die Rechenwege der HeizkostenV fehlen: § 9 verbundene Anlage,
  § 9a Ersatzverfahren, § 9b Nutzerwechsel. `docs/fachwissen/heizkosten.md`
  sagt das am Ende selbst.
- **2026-09-19** Das Baujahr bleibt Pflichtfeld ohne Verwendung. Nachgesehen
  wird hier, sobald die Software eine Kappungsgrenze nach § 558 BGB rechnet.
