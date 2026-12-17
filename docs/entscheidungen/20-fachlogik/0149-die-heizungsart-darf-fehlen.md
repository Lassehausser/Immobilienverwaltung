---
id: 0149
titel: Die Heizungsart darf fehlen und kommt vom Messdienstblatt; die Eigentümergemeinschaft wird gefragt statt stillschweigend verneint
status: entschieden
datum: 2026-09-21
bereich: fachlogik
betrifft:
  - supabase/migrations/0049_heizungsart_darf_fehlen.sql
  - lib/modell.ts
  - lib/vertrag.ts
  - lib/server/stammdaten.ts
  - lib/beleg/pruefung.ts
  - lib/heizungsart-vorschlag.ts
  - components/pruefbildschirm.tsx
grundlage:
  - "§ 1 Abs. 1 HeizkostenV"
  - "§ 1 Abs. 2 Nr. 3 HeizkostenV"
verwandt: [0089, 0090, 0094, 0117, 0123, 0128]
ersetzt:
geprueft: nein
---

## Kontext

Das Mietvertrags-Onboarding legt aus einem hochgeladenen Vertrag ein Haus, eine
Wohnung und ein Mietverhältnis an. Weil ein Mietvertrag nicht alles nennt, fragt
der Prüfbildschirm nach dem Rest. Bei „neues Haus" sind das nach ADR 0094 drei
Angaben: Heizungsart, Wirtschaftsjahr, Verbrauchsanteil.

Aus der Frage vom 2026-09-21: warum wird die Heizungsart dort abgefragt? Sie
steht in keinem Mietvertrag, ein Vermieter kennt sie nicht zwingend auswendig,
und er sitzt in einem Ablauf, den er in einem Zug durchlaufen will. Eine Angabe,
für die er aufstehen und nachsehen muss, bricht genau diesen Zug.

Beim Nachsehen kamen drei Befunde dazu.

**Erstens, die Angabe steuert keinen Rechenweg.** In `lib/abrechnung/` steht zu
`heizungsart` kein einziger Treffer. Ihre einzige Wirkung ist, dass sie die
Frage nach dem Verbrauchsanteil an- und ausschaltet (`hatZentraleHeizung` in
`lib/modell.ts`) — und der Verbrauchsanteil ist seit ADR 0128 vom 2026-09-19
selbst keine Pflicht mehr, aus demselben Grund: ihn liest auch niemand. Die
Heizungsart steuerte damit eine Frage, die nichts trägt.

**Zweitens, sie war vorbelegt.** Der Prüfbildschirm stand auf
„Zentralheizung, Gas", das Formularmodell ebenso. Wer durchklickte, bekam eine
Gasheizung gespeichert, die er nie gewählt hat. Dasselbe Muster wie die 70 vor
ADR 0128: eine Vorbelegung ist eine Aussage, und diese war geraten.

**Drittens, und schwerer: derselbe Bildschirm setzt `ist_weg` fest auf `false`,
ohne zu fragen.** Das Merkmal „Das Haus liegt in einer Eigentümergemeinschaft"
gibt es am Haus seit Migration 0001, und die Erfassungsmaske fragt es. Das
Onboarding nicht — es behauptet für jedes neu angelegte Haus, es liege in keiner
WEG. Für einen Vermieter mit einer Eigentumswohnung ist das falsch, und er
bekommt es nie zu sehen. Nach § 1 Abs. 2 Nr. 3 HeizkostenV ist gerade das der
Fall, in dem nicht er abrechnet, sondern die Gemeinschaft gegenüber ihm und er
das Ergebnis an den Mieter weiterreicht.

Nachgesehen am 2026-09-21 bei gesetze-im-internet.de, nicht aus dem Gedächtnis:
§ 1 Abs. 1 HeizkostenV knüpft den Anwendungsbereich an **Zentralheizungen und
zentrale Warmwasseranlagen**. Eine Etagenheizung, die der Mieter selbst
bezahlt, fällt damit nicht darunter — die Unterscheidung, die das Feld trifft,
ist fachlich richtig. Sie wird heute nur von nichts gelesen.

## Entscheidung

**Erstens: die Heizungsart ist kein Pflichtfeld mehr.** Migration 0049 erlaubt
`null` in `objekt.heizungsart`. `offenePunkteObjekt` meldet sie als offenen
Punkt, wie die Wohnfläche und den Verbrauchsanteil, und das Onboarding läuft
ohne sie durch.

**Zweitens: `null` heißt „noch nicht gewählt" und ausdrücklich nicht „keine
gemeinsame Heizung".** Der Aufzählungswert `keine` bleibt, was er ist: eine
Aussage des Vermieters, dass es keine gemeinsame Heizung gibt. Beides zu
vermischen wäre derselbe Fehler wie die vorbelegte 70 — ein Wert, der aussieht
wie eine Wahl und keine ist. `hatZentraleHeizung` antwortet bei `null` deshalb
`false`: nicht, weil keine Heizung da wäre, sondern weil nichts bekannt ist und
eine Folgefrage auf einer unbekannten Grundlage nicht gestellt wird.

**Drittens: die Vorbelegung entfällt.** Kein Formular schlägt „Zentralheizung,
Gas" mehr vor.

**Viertens: die Frage nach der Eigentümergemeinschaft kommt ins Onboarding.**
Das feste `ist_weg: false` entfällt. Gefragt wird dort, wo auch die übrigen
Angaben zum neuen Haus gefragt werden; sagt der Vermieter ja, folgt die Frage
nach den Miteigentumsanteilen, wie in der Erfassungsmaske.

**Fünftens: die Messdienstabrechnung schlägt die Heizungsart vor.** Das
Ausgabeschema `messdienst-schema.json` liest `brennstoff_art` bereits, wörtlich
vom Blatt. Daraus entsteht ein **Vorschlag** mit Fundstelle, den der Vermieter
bestätigt oder verwirft. Eingetragen wird nichts von selbst — Regel 8 und
dasselbe Muster wie beim Verteilerschlüssel (ADR 0089: aus dem Beleg wird ein
Vorschlag).

**Sechstens: das Fehlen eines Blattes beweist nichts.** Aus „es liegt keine
Heizkostenabrechnung vor" folgt nicht „es gibt keine Zentralheizung". Bei
Etagenheizung entsteht gar keine, aber ein noch nicht hochgeladenes Blatt sieht
genauso aus. Die Software zieht aus der Abwesenheit keinen Schluss.

## Begründung

Der Weg ist dreimal gegangen und heißt in ADR 0090: **die Pflicht wandert
dorthin, wo sie wirkt.** Wohnfläche, Gesamtfläche, Verbrauchsanteil — jedes Mal
ein Pflichtfeld, das die Arbeit aufhielt, bevor es etwas trug. Die Heizungsart
ist der letzte Fall dieser Familie und der offensichtlichste: sie hält den
Vermieter an einer Stelle auf, an der er ein fremdes Dokument vor sich hat,
und fragt ihn nach etwas, das darin nicht steht.

**Warum sie trotzdem nicht entfällt wie die Gesamtfläche.** Anders als jene ist
sie keine Zahl, die sich ausrechnen lässt. Sie ist eine Eigenschaft des
Gebäudes mit einer klaren Rechtsfolge — § 1 Abs. 1 HeizkostenV entscheidet an
ihr, ob die Verordnung überhaupt greift. Die Software wird sie sicher brauchen,
sobald sie Heizkosten selbst aufteilt. Zu löschen, was in Kürze wiederkommt,
kostet zwei Migrationen statt keiner (so schon ADR 0128 zum Verbrauchsanteil).

**Warum die WEG-Frage in dieselbe Entscheidung gehört.** Sie ist der Grund,
warum die Heizungsart für viele Vermieter nie gebraucht wird: wer eine
Eigentumswohnung vermietet, rechnet die Heizkosten nicht selbst ab, sondern
reicht weiter, was die Gemeinschaft ihm berechnet hat (§ 1 Abs. 2 Nr. 3
HeizkostenV). Im Katalog ist das längst abgebildet — `heizung` trägt als
Standardschlüssel `externe_abrechnung`, also „kommt fertig verteilt". Die beiden
Angaben hängen zusammen, und sie sitzen in derselben Maske. Sie getrennt zu
entscheiden hieße, denselben Bildschirm zweimal aufzumachen.

**Warum ein stiller Vorgabewert schlimmer ist als ein fehlender.** Ein fehlender
Wert meldet sich als offener Punkt und wird irgendwann beantwortet. Ein still
gesetzter sieht aus wie eine Antwort und wird nie wieder geprüft. `ist_weg:
false` war der schlimmere von beiden Fällen, weil er nicht einmal in der Maske
sichtbar war.

**Warum der Vorschlag an den Beleglauf gehört und nicht an die Einrichtung.**
ADR 0128 hat diesen Punkt für den Verbrauchsanteil offen gelassen und die
Richtung schon benannt: an den Beleglauf, nicht an die Einrichtung. Der Grund
ist die Reihenfolge. Gefragt wird heute, **bevor** irgendein Blatt hochgeladen
ist, aus dem die Antwort abzulesen wäre. Der Vorschlag dreht das um, statt die
Frage nur zu verschieben.

## Verworfene Alternativen

**Einen allgemeinen Knopf „Das trage ich später nach" bauen.** Der erste
Vorschlag aus dem Gespräch am 2026-09-21. Verworfen, weil es ihn schon gibt: die
offenen Punkte aus `lib/modell.ts` sind genau diese Einrichtung, dreimal
erprobt. Ein zweiter Ort für dieselbe Sache wäre der Fehler, den ADR 0050 beim
Messskript aufgeräumt hat.

**`keine` als Platzhalter benutzen, statt `null` zu erlauben.** Spart die
Migration und ist falsch: „keine gemeinsame Heizung" ist eine Aussage über das
Gebäude. Wer sie ungefragt einträgt, behauptet im Namen des Vermieters etwas,
das die Heizkostenabrechnung für dieses Haus dauerhaft abschaltet — und zwar
lautlos.

**Die Heizungsart aus der Anschrift oder dem Baujahr schätzen.** Dieselbe
Ablehnung wie in ADR 0128 zum Baujahr: aus einem schwachen Signal eine
Rechtsfolge zu ziehen, ist schlechter, als zu fragen.

**Aus dem Fehlen einer Heizkostenabrechnung auf `dezentral_etagenheizung`
schließen.** Verlockend, weil es den häufigsten Fall automatisch träfe, und
nicht haltbar: ein nicht hochgeladenes Blatt ist von einem nicht existierenden
nicht zu unterscheiden. Die Software hätte in beiden Fällen dieselbe Sicht und
zöge nur in einem den richtigen Schluss.

**Den Mietvertrag auf die Heizungsart lesen.** Manche Verträge nennen sie
(„beheizt durch Gas-Zentralheizung"). Verworfen als Anlass für diese
Entscheidung, nicht als Möglichkeit: das Feld gehört zum Haus und nicht zum
Vertrag, eine einzelne Klausel belegt nicht, was heute im Keller steht, und die
Messdienstabrechnung ist die bessere Quelle. Als offener Punkt aufgenommen.

**Die Heizungsart erst beim Abrechnungslauf verlangen.** Fachlich richtig und
heute gegenstandslos: es gibt keine Kostenzeile, deren Ergebnis von ihr
abhinge. Eine Sperre, die auf nichts zeigt, hält den Vermieter auf, ohne dass
etwas davon abhinge (so ADR 0128, fünftens). Sie gehört an den Tag, an dem der
Heizkosten-Rechenweg entsteht.

## Folgen

- **2026-09-21** `objekt.heizungsart` erlaubt `null` (Migration 0049). Der
  Aufzählungstyp bleibt unverändert; `keine` behält seine Bedeutung.
- **2026-09-21** Das Onboarding läuft ohne Heizungsart durch. Sie erscheint
  danach als offener Punkt am Haus.
- **2026-09-21** `hatZentraleHeizung` antwortet bei `null` mit `false`. Die
  Frage nach dem Verbrauchsanteil bleibt damit aus, solange die Heizungsart
  unbekannt ist.
- **2026-09-21** `lib/server/stammdaten.ts` führt die Heizungsart nicht mehr
  unter den Mängeln. `tests/stammdaten.test.ts` prüfte, dass sie die zweite
  Pflichtangabe ist; diese Zusicherung fällt. Das ist eine neue Entscheidung
  und keine Testanpassung (Regel 5).
- **2026-09-21** Der Prüfbildschirm fragt nach der Eigentümergemeinschaft. Das
  feste `ist_weg: false` ist fort.
- **2026-09-21** `brennstoff_art` wird aus dem Messdienstblatt durchgereicht
  und zu einem Vorschlag mit Fundstelle.
- 2026-10-10: Punkt 4 gilt nicht mehr. Die Frage nach der
  Eigentümergemeinschaft steht nicht mehr im Onboarding, sondern bei der
  Abrechnung; bis zur Antwort ist die Angabe „noch offen“, und vorgeschlagen
  wird nur aus einer Hausgeldabrechnung (ADR 0337, Lasse am 2026-10-09 zu
  Issue #914, „weg 1“). Die Punkte 1 bis 3, 5 und 6 gelten unverändert.

## Offene Punkte

- **2026-09-21** Der Vorschlag deckt nur ab, was auf dem Blatt steht.
  `waermepumpe` kommt in `brennstoff_art` praktisch nicht vor — dort steht dann
  „Strom" oder nichts. Was sich nicht sicher zuordnen lässt, bleibt ohne
  Vorschlag; geraten wird nicht.
- **2026-09-21** Dieselbe Bewegung steht für den Verbrauchsanteil noch aus. Sie
  ist in ADR 0128 als offener Punkt notiert und wäre hier billig mitzunehmen,
  sobald der Weg vom Blatt zum Vorschlag einmal steht: `grundanteil_prozent`
  liegt im selben Schema.
- **2026-09-21** Ob der Mietvertrag auf die Heizungsart gelesen werden soll,
  ist offen. Dagegen spricht, dass eine Vertragsklausel den heutigen Zustand
  des Gebäudes nicht belegt.
- **2026-09-21** Die Rechenwege der HeizkostenV fehlen weiterhin (§ 9, § 9a,
  § 9b). Solange sie fehlen, bleibt die Heizungsart eine Angabe, die erhoben
  werden **kann** und nie verlangt wird — wie der Verbrauchsanteil.
