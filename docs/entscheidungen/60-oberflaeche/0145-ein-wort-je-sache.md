---
id: 0145
titel: Ein Wort je Sache — die Wortliste des Produkts
status: entschieden
datum: 2026-09-20
bereich: oberflaeche
betrifft:
  - app
  - components
  - scripts/pruefe-woerter.mjs
  - .githooks/pre-commit
  - .github/workflows/pruefe.yml
  - docs/oberflaeche/ARBEITSWEISE.md
  - docs/oberflaeche/onboarding-texte.md
  - components/__tests__/erklaerungen.test.ts
grundlage: []
verwandt: [0113, 0120]
ersetzt:
geprueft: entfaellt
---

## Kontext

Dieselbe Sache hieß im Produkt an verschiedenen Stellen verschieden. Gezählt
am 2026-09-20 über alle Nutzertexte in `app/` und `components/`:

| Sache | Wörter im Einsatz |
|---|---|
| das Gebäude | **Haus** (91) · **Objekt** (72) |
| die vermietete Fläche darin | **Wohnung** (109) · **Einheit** (18) |
| der Schlüssel, nach dem verteilt wird | **Umlageschlüssel** (6) · **Verteilerschlüssel** (5) |
| die Miete ohne Kosten | **Kaltmiete** (22) · **Grundmiete** (1) |
| die umzulegenden Kosten | **Betriebskosten** (20) · **Nebenkosten** (15) |
| die Zahl der Menschen in der Einheit | **Personen** · **Bewohner** (2) |

Der Projektinhaber hat das am 2026-09-20 beanstandet: „Alle Wörter gleich,
keine Synonyme benutzen, Beispiel Kaltmiete/Grundmiete … Kannst du das
einheitlich machen in jedem Flow und in jedem View der gesamten Anwendung."

Eine Wortliste gab es bis dahin nicht. `ARBEITSWEISE.md` regelt Ansprache, Ton
und Zahlenformat, aber nicht, wie die Dinge heißen.

## Entscheidung

Es gilt genau ein Wort je Sache. Der Projektinhaber hat am 2026-09-20 gewählt:

| Sache | Wort | Nicht mehr |
|---|---|---|
| das Gebäude | **Objekt** | Haus, Gebäude, Immobilie |
| die vermietete Fläche darin | **Einheit** | Wohnung |
| der Schlüssel | **Verteilerschlüssel** | Umlageschlüssel |
| die Miete ohne Kosten | **Kaltmiete** | Grundmiete, Nettomiete |
| die umzulegenden Kosten | **Betriebskosten** | Nebenkosten |
| die Menschen in der Einheit | **Personen** | Bewohner |

**Zwei Ausnahmen, ausdrücklich:**

- **Die Wortmarke bleibt „Nebenkostenabrechnung".** Sie steht oben links, auf
  der Startseite und im Seitentitel. Das ist der Name des Produkts, kein
  Fachbegriff im Fließtext.
- **Zusammensetzungen bleiben, wo das Wort ein anderes ist:** Hausnummer,
  Hausmeister, Hauswart, Hausbank, Wohnfläche, Wohngebäude, Nutzungsart
  „Wohnen". Eine Wohnfläche heißt nicht „Einheitsfläche".

## Begründung

**Zwei Wörter für eine Sache sind zwei Sachen.** Wer „Haus" liest und
„Objekt" wiederfindet, fragt sich, ob er etwas übersehen hat. Der
Projektinhaber ist beim eigenen Durchgang darüber gestolpert; ein Vermieter,
der die Software zum ersten Mal sieht, hat keinen Grund, es besser zu wissen.

**Die Wahl fiel auf die Wörter des Datenmodells.** `objekt` und `einheit`
heißen die Tabellen seit der ersten Migration, und die Oberfläche sagte
daneben Haus und Wohnung. Jetzt sagen beide dasselbe — das erspart die
Übersetzung im Kopf bei jeder Fehlersuche.

**Objekt und Einheit tragen auch das Gewerbe.** Eine Gewerbeeinheit ist keine
Wohnung; ein reines Geschäftshaus ist kein Wohnhaus. Die gewählten Wörter
gelten für beides, ohne dass ein zweites Wort dazukommen muss.

**Das Geschlecht bleibt gleich.** Haus und Objekt sind sächlich, Wohnung und
Einheit weiblich — die Artikel und Endungen der Sätze ringsum ändern sich
nicht. Das hat die Umstellung auf eine Wortersetzung reduziert statt auf eine
Neuformulierung von 221 Sätzen.

## Verworfene Alternativen

**Haus und Wohnung.** Die Sprache eines privaten Vermieters und mein
Vorschlag. Der Projektinhaber hat anders entschieden: „Nein Objekt ist gut",
„Einheit passt auch".

**Nur die schlimmsten Fälle angleichen.** Kaltmiete/Grundmiete war der Fall,
den er genannt hat. Ihn allein zu beheben hieße, die Liste beim nächsten
Durchgang wieder aufzumachen — und die übrigen Paare stehen an mehr Stellen.

**Eine maschinelle Prüfung, die verbotene Wörter sucht.** Erwogen und nicht
gebaut: die Wörter stehen auch in Zusammensetzungen, in Kommentaren und in
Texten, die vom Server kommen. Eine Prüfung, die dort anschlägt, wird
abgeschaltet. Die Liste in `ARBEITSWEISE.md` ist eine Absprache, kein Riegel —
und als solche gekennzeichnet.

## Folgen

- 221 Nutzertexte in `app/` und `components/` geändert, dazu 14 Stellen von
  Hand, die in Vorlagen mit Einsetzungen (`${…}`) oder über Zeilenumbrüche
  standen. Nur Zeichenketten und JSX-Text, keine Bezeichner: das Datenmodell
  hieß ohnehin schon `objekt` und `einheit`.
- `docs/oberflaeche/ARBEITSWEISE.md` führt die Wortliste im Abschnitt „Sprache
  im Produkt".
- `docs/oberflaeche/onboarding-texte.md` an 94 Zeilen nachgezogen.
- `components/__tests__/erklaerungen.test.ts`: ein Eintrag der Ausnahmeliste
  nannte eine Überschrift mit „Haus" und traf nach der Umstellung auf nichts
  mehr. Mitgezogen; die Prüfung läuft wieder grün.

2026-09-21: **Die Prüfung gibt es doch** — `scripts/pruefe-woerter.mjs`, im
pre-commit über die vorgemerkten Dateien und in der CI über den ganzen Baum.
Die Begründung, mit der sie oben verworfen wurde, trägt nur für eine Suche über
den rohen Text. Diese hier liest den **Syntaxbaum von TypeScript** und sieht
genau Zeichenketten und JSX-Text — Kommentare, Bezeichner und
Zusammensetzungen kommen gar nicht erst vor. Zwei Ausnahmen stehen mit Grund
im Skript: der nachgebildete Kopf einer fremden Abrechnung im Mock und die
Wortmarke in der Leiste. Anstoß: Lasse im Review von #250.

2026-09-21: **Zehn Stellen waren beim Anlegen der Liste nicht eingehalten** —
Lasse hat sie im Review von Hand gezählt, darunter drei, bei denen Überschrift
und Text im selben Kasten Verschiedenes sagten („Noch kein Objekt angelegt" über
„Ohne Haus lässt sich keine Abrechnung zuordnen."). Der Grund war ein
handgeschriebener Abtaster, der an `=>`, an einer unpaarigen `{` und an
Kommentaren hinter einem `>` vorbeilief. Alle sind behoben; die Prüfung oben
findet sie heute in einem Lauf.

2026-09-21: **Die Begründung trägt bei „Verteilerschlüssel" nicht.** Oben steht,
gewählt seien die Wörter des Datenmodells, damit die Übersetzung im Kopf
entfällt. Im Modell heißt das Feld `umlageschluessel`; an dieser einen Stelle
erzeugt die Entscheidung also genau die Übersetzung, die sie abschaffen will.
Das Wort bleibt — der Projektinhaber hat es gewählt, und für den Vermieter sind
beide gleich gut —, aber die Begründung gilt für fünf der sechs Paare und nicht
für alle sechs. Festgehalten statt stillschweigend gelassen, weil die
Begründung unveränderlich ist. Anstoß: Lasse im Review von #250.

2026-09-21: **Drei Sätze waren nach der Ersetzung doppelt.** Das Synonym hatte
einen zweiten Zweck: Wiederholung vermeiden. „Ohne Objekt gibt es nichts zu
verteilen" direkt hinter „Sie haben noch kein Objekt angelegt" liest sich nach
Maschine. Umformuliert in `components/tour/schritte.ts`,
`app/(anwendung)/start/page.tsx` und `app/(anwendung)/hilfe/page.tsx`.

- **2026-09-22:** „Blatt" und „Blätter" sind in die Wortliste aufgenommen und
  aus dem Nutzertext entfernt — 34 Stellen in acht Dateien, fast alle im
  Ablauf der Abrechnungsprüfung (`app/texte/proben.ts`,
  `app/texte/auffaelligkeiten.ts`, `components/umlagepraxis.tsx`,
  `components/abrechnungspruefung.tsx` und die drei Seiten unter
  `app/einrichtung/upload/abrechnung/`). Das Wort meinte eine hochgeladene
  eigene Abrechnung; es heißt jetzt **Abrechnung**. Der Teilschritt „Blätter"
  heißt **„Übernehmen"** — „Abrechnungen" ginge dort nicht, weil in derselben
  Zeile schon „Abrechnung" steht, und ein zweites „Prüfen" war der Grund, aus
  dem „Blätter" seinerzeit gewählt worden war. Nicht erfasst: `app/anbindung/mock.ts`
  (acht Stellen, spiegelt den Server) und ein Satz in `lib/server/`. Beide
  liegen außerhalb dieses Eigentumsbereichs und sind als Issue gestellt.
  **Maschinell geprüft ist das Wort noch nicht**: `scripts/pruefe-woerter.mjs`
  gehört nicht hierher, der Eintrag ist beantragt.
- 2026-09-23: **„Blatt" ist maschinell geprüft, und die Prüfung reicht bis
  `lib/server`** (Issues #309 und #303). `scripts/pruefe-woerter.mjs` kennt
  `Blatt`, `Blattes`, `Blätter` und `Blättern` und läuft über `app`,
  `components` und `lib/server`. Das Muster kann die Bedeutung nicht
  unterscheiden: für die hochgeladene eigene Abrechnung gilt nach der Liste
  „Abrechnung", an den übrigen neun Stellen meinte „Blatt" ein beliebiges
  hochgeladenes Dokument und heißt jetzt „Dokument" — das Wort, das die
  Dokumentseite (ADR 0141) ohnehin führt. Dazu 57 Stellen mit „Haus" und
  „Wohnung" in `lib/server`, die meisten Protokolltexte hinter `serverfehler`,
  und die Umlaute in rund hundert Sätzen dort. Wie „Dokument" gegen „Beleg",
  „Datei" und „Unterlage" abzugrenzen ist, bleibt offen, siehe unten.
- 2026-10-14: **Die Wortmarke in der Navigation ist nicht mehr „Nebenkosten“.**
  Das Produkt heißt Tectum; in Seitenleiste und Kopfzeile steht die Dachlinie
  (ADR 0366). Die Ausnahme oben gilt dort nicht mehr; für die Kopfzeile der
  Einrichtung und den Seitentitel bleibt sie, bis ADR 0366 das klärt.
- 2026-10-14: **Auch die Kopfzeile der Einrichtung zeigt die Wortmarke Tectum**
  (ADR 0366, Offene Punkte). Die Ausnahme oben gilt nur noch für den
  Seitentitel im Browser.

## Offene Punkte

- 2026-09-20: **„Blatt" steht noch an 15 Stellen** — im Namen des Teilschritts
  „Blätter", in der Umlagepraxis und in den Probentexten. Es ist das Wort für
  die eingescannte Seite und konkurriert mit „Dokument", „Beleg", „Datei" und
  „Unterlage". Die fünf gegeneinander abzugrenzen ist eine eigene Entscheidung;
  der Schrittname hängt mit daran.
- 2026-09-20: **„Mietverhältnis" und „Mietvertrag"** stehen nebeneinander (78
  zu 7) und sind **keine** Synonyme: der Vertrag ist das Blatt, das
  Mietverhältnis die Sache. Nicht angefasst, hier nur festgehalten, damit
  niemand sie beim nächsten Durchgang für ein Paar hält.
- 2026-09-20: **Keine maschinelle Prüfung.** Ob die Liste eingehalten wird,
  sieht nur, wer hinsieht.

- 2026-09-21: **Die Wortmarke sagt „Nebenkostenabrechnung", innen heißt alles
  Betriebskosten.** Das Wort auf dem Schild kommt im Haus nicht mehr vor.
  Rechtlich ist Betriebskosten richtig; gesucht und gesagt wird Nebenkosten.
  Vorschlag von Lasse: die Brücke einmal schlagen, beim ersten Auftreten —
  „Betriebskosten (auch Nebenkosten genannt)". Eine eigene Entscheidung, hier
  nur vermerkt.
- 2026-09-21: **Weitere Sätze, die nach der Ersetzung doppeln.** Drei sind
  umformuliert; Lasse schätzt zehn bis fünfzehn. Wer einen findet, formuliert
  ihn um — eine Prüfung dafür gibt es nicht und kann es nicht geben.
