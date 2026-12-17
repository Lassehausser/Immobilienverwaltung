---
id: 0085
titel: Die Mietanpassung ist eine eigene Dokumentart mit eigenem Fragebogen, und jeder Betrag darauf wird zweimal gelesen, alt und neu
status: entschieden
datum: 2026-09-11
bereich: fachlogik
betrifft:
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/einordnung-schema.json
  - lib/beleg/rechnung-schema.json
  - lib/beleg/mietanpassung-schema.json
  - lib/beleg/weiche.ts
  - lib/beleg/schemata.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/verarbeitung.ts
  - lib/beleg/verankerung.ts
  - lib/vertrag.ts
  - supabase/migrations/0033_dokumentart_mietanpassung.sql
grundlage: []
verwandt: [0040, 0047, 0072, 0073, 0077, 0083, 0084]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-11 liefen zum ersten Mal alle zwölf Aufnahmen eines Vertragsordners
durch den Belegweg. Zwei davon waren kein Vertrag: ein Schreiben des
Vermieters vom 24.04.2025, „Mietzinserhöhung zum 01. Juli 2025“, mit einer
Tabelle „Monatliche Zahlung alt“ gegen „ab dem 01.07.2025“, und die
unterschriebene Zustimmung der Mieter vom 23.05.2025.

Die Einordnung kannte sechzehn Dokumentarten (ADR 0040), und keine davon war
ein Erhöhungs- oder Anpassungsschreiben. Das Modell nahm die nächstliegende:
**Mietvertrag**. Und las das Blatt als Vertrag: Kaltmiete 970,00,
Vorauszahlung 360,00, Wohnfläche 104, zwei Mieter, Konfidenz 1, sieben von
sieben Feldern verankert. Alles sauber, alles gefunden.

Nur ist 970,00 die **alte** Miete aus der linken Spalte. Die neue Miete von
1.160,00 ab dem 1. Juli, der einzige Grund, warum es dieses Blatt gibt, kam
nirgends an. Keine Gegenrechnung kann das fangen und keine Verankerung: beide
prüfen, ob gelesen wurde, was dasteht — und das wurde es. Falsch war die
Frage, die gestellt wurde, nicht die Antwort.

Der Schaden wäre beim Bestätigen entstanden. Der Server führt seit ADR 0077
Kaltmiete und Vorauszahlung als Stufenreihen mit Stichtag, und Issue #47
beschreibt, was passiert, wenn ein einzelner Betrag ohne Datum hereinkommt:
er wird zur Stufe ab Vertragsbeginn und ebnet die Mietgeschichte ein. Ein
bestätigtes Erhöhungsschreiben hätte genau das getan, mit dem alten Wert.

Der Vertragsfragebogen kann das nicht lösen. Er fragt jeden Betrag einmal ab,
weil ein Vertrag ihn einmal nennt. Ein Anpassungsschreiben nennt ihn zweimal,
und welcher der beiden gemeint ist, entscheidet sich nur an der Spalte.

## Entscheidung

**`mietanpassung` ist die siebzehnte Dokumentart.** Ein Schreiben oder eine
Vereinbarung zu einem bestehenden Mietverhältnis, das Miete oder Vorauszahlung
ab einem Stichtag ändert: Mieterhöhung, Zustimmungsverlangen, Anpassung der
Betriebskostenvorauszahlung, Modernisierungs-, Index- oder Staffelanpassung.
Sie steht in `feldverzeichnis.ts`, in beiden Einordnungsschemata mit
wortgleicher Beschreibung, und seit Migration 0033 in der Regel an
`beleg.dokumentart`.

**Sie ist ein Sperrfach**, wie der Vertrag: aus ihr entsteht nie eine
Kostenzeile, Miete ist keine Betriebskosten. Was aus ihr entsteht, sind Stufen
mit Stichtag nach ADR 0077.

**Sie hat einen eigenen Fragebogen**, `mietanpassung-schema.json`, den vierten
des zweiten Durchgangs. Er fragt **jeden Betrag zweimal** ab, `_alt` und
`_neu`, und keinen einzigen nur einmal. Dazu den Stichtag `gilt_ab`, das Datum
des Schreibens, den Anlass, ob Zustimmung erforderlich ist und wann sie
erteilt wurde, Mieter, Vermieter und Anschrift. Zu jedem Kopffeld die
wörtliche Fundstelle.

**Die Weiche stellt sie neben den Vertrag.** Die Uploadstufe „Mietvertrag“
erwartet seither zwei Arten: der Vermieter legt das Erhöhungsschreiben in
denselben Ordner wie den Vertrag, und die Stufe soll ihn nicht dafür rügen.

**Die Gegenrechnung** in `pruefeMietanpassung` führt fünf Proben: die
Summenprobe alt und neu getrennt, wo eine Gesamtzahlung dasteht; mindestens
ein neuer Betrag ist lesbar, sonst schwerer Befund — das ist der Fehler dieser
Entscheidung aus der anderen Richtung; alt und neu sind nicht dasselbe, wo
beide dastehen; der Stichtag ist ein Datum, und die Zustimmung liegt nicht vor
dem Schreiben; ein Mieter mit Nachnamen. Der Stichtag, der Mieter und die
Anschrift sind Pflichtfelder.

**Ausgegeben wird die Differenz der Kaltmiete in Cent**, nie eine Quote und
nie ein Urteil. Ob eine Erhöhung nach Höhe oder Frist zulässig ist, ist eine
Aussage zum Mietrecht, und die ist nach AGENTS.md vorher in `docs/fachwissen/`
zu prüfen. Hier steht sie nicht.

**Die Verankerung läuft für sie wie für jeden Fragebogen** (ADR 0083), mit
einer Feldtabelle, deren Schlüssel die Befundschlüssel sind. Die Synonymliste
(ADR 0084) hat für sie einen leeren Eintrag, der mit dem ersten gemessenen
Fehlgriff wächst.

## Begründung

**Warum eine eigene Art und nicht ein Feld am Vertrag.** Ein Vertrag und ein
Schreiben, das ihn ändert, sind zwei Dokumente mit zwei Absendern, zwei Daten
und zwei Zwecken. Ein Vertragsfragebogen mit einem Feld „ist eigentlich eine
Anpassung“ müsste trotzdem jeden Betrag zweimal abfragen, und dann wäre es
kein Vertragsfragebogen mehr. Die Einordnung ist genau dafür da, das vorher zu
entscheiden (ADR 0073).

**Warum jeder Betrag zweimal.** Das ist die Lehre aus dem gemessenen Fall. Ein
Fragebogen, der „die Kaltmiete“ abfragt, bekommt auf einem Blatt mit zwei
Spalten eine der beiden, und welche, entscheidet das Modell. Ein Fragebogen,
der „die bisherige“ und „die künftige“ abfragt, macht die Spalte zur Frage.
Der Unterschied ist kein Feinschliff: die eine Fassung ist zu 100 Prozent
sicher und falsch, die andere kann sich irren und sagt es.

**Warum die Probe „mindestens ein neuer Betrag“ schwer wiegt.** Ein
Anpassungsschreiben ohne neuen Betrag ist entweder keines oder falsch
gelesen. In beiden Fällen darf daraus keine Stufe entstehen. Die Probe ist
das Gegenstück zu ADR 0084: dort fängt die Summenprobe eine fehlende
Kaltmiete, hier fängt sie eine fehlende Spalte.

**Warum die Zustimmung ein Feld ist.** Eine Erhöhung, die Zustimmung
braucht, gilt erst mit ihr; eine Vorauszahlungsanpassung gilt mit dem
Schreiben. Wann die neue Stufe wirksam wird, hängt an dieser Auskunft, und
sie steht auf dem Blatt — als Kreuz, Unterschrift oder Datum.

**Warum keine Zulässigkeitsprüfung.** Kappungsgrenze, Sperrfrist,
Begründungspflicht: jede dieser Regeln hat eine Rechtsgrundlage, und keine
davon ist geprüft. Ein Befund „über der Kappungsgrenze“ wäre ein
Paragraphenverweis aus dem Gedächtnis, und genau das schließt AGENTS.md aus.
Die Differenz ist Arithmetik; die Bewertung kommt, wenn `fristen.md` und ein
Abschnitt zur Mieterhöhung im Fachwissen stehen.

**Warum die Stufe „Mietvertrag“ beide Arten erwartet.** Das Erhöhungsschreiben
lag im selben Ordner wie der Vertrag, als Blatt zwei und drei. Eine Stufe, die
es als „falsch abgelegt“ meldet, verlangt vom Vermieter eine Trennung, die er
in seinem Ordner nicht macht und nicht machen soll.

## Verworfene Alternativen

**Die Anpassung als `informationsblatt` einordnen und nicht lesen.** Das ist,
was die zweite Seite des Schreibens heute bekommt, die Zustimmung mit den
Unterschriften. Für das Schreiben selbst hieße es, den einzigen Weg
aufzugeben, auf dem eine Mieterhöhung je gelesen wird — und Issue #47 sagt,
dass die Oberfläche sie heute auch nicht eingeben kann.

**Zwei Arten, `mieterhoehung` und `vorauszahlungsanpassung`.** Beide Blätter
sehen gleich aus: ein Absender, ein Empfänger, eine Tabelle alt gegen neu, ein
Stichtag. Oft steht beides auf einem Blatt. Zwei Arten hießen zwei Fragebögen
mit denselben Feldern, und die Einordnung müsste raten, welcher — genau dort,
wo sie am wenigsten sieht. Der Anlass ist deshalb ein Feld und keine Art.

**Den Vertragsfragebogen um `_neu`-Felder ergänzen.** Dann trüge jeder
Vertrag vierzehn Felder, die auf keinem Vertrag stehen, und der Vertrag würde
zum Sammelbogen für alles, was mit Miete zu tun hat. Der Vertragsfragebogen
ist an 124 Aufnahmen gemessen (ADR 0072); ihn zu verdoppeln hieße, die
Messung wegzuwerfen.

**Die Anlässe als Enum mit Null.** Die strikte Drahtform des Anbieters ist
bei einem Enum mit Null nicht sicher; eine Beschreibung, die die Wörter nennt,
und eine Prüfung, die fremde Wörter zu `sonstiges` macht, tun dasselbe ohne
das Risiko.

## Folgen

2026-09-11: Migration 0033 ersetzt die Regel `beleg_dokumentart_bekannt` aus
0019 durch eine mit siebzehn Werten. Ersetzt und nicht ergänzt, weil Postgres
kein „alter constraint“ kennt; 0019 bleibt unverändert (Regel 4). Angewendet
auf die Übungsdatenbank am selben Tag.

2026-09-11: Die Dokumentart-Beschreibung in `einordnung-schema.json` und
`rechnung-schema.json` ist geändert — wortgleich in beiden, wie der Test es
verlangt. Damit ist die an 124 Aufnahmen gemessene Einordnung (ADR 0073) an
einer Stelle anders als bei der Messung. Ob sie sich verschiebt, zeigt erst
ein neuer Lauf. Vorhergesagt: keine Verschiebung bei den sechzehn alten
Arten, weil der neue Absatz nur sagt, was ein Vertrag *nicht* ist.

2026-09-11: Nach dem Einbau las das Modell das Schreiben vom 24.04.2025 als
`mietanpassung`, mit alt und neu getrennt und dem Stichtag. Eine Beobachtung
an einem Blatt, keine Messung.

2026-09-11: `lib/vertrag.ts` nennt siebzehn Arten; die Zusage gegen
`feldverzeichnis.ts` hält beide gleich. `app/anbindung/typen.ts` führt keine
eigene Liste der Dokumentarten und ist nicht berührt.

2026-09-11: Eine neue Testdatei, `lib/beleg/__tests__/mietanpassung.test.ts`,
mit den Zahlen des gemessenen Schreibens.

2026-09-29: Mit ADR 0226 fragt der Fragebogen einen Betrag nur einmal ab: den
Erhöhungsbetrag („um 50 € auf 590 €“). Der Grund dieser Entscheidung bleibt
unberührt — er ist eine Differenz und keine Spalte, und mehrdeutig wird er
nicht; aus ihm entsteht keine Stufe. Dazu die Angabe, ob ein Schreiben die
Miete nur bestätigt, und zwei Regeln der Gegenrechnung: ein Betrag
„zuzüglich Nebenkosten“ ist die Kaltmiete, auch unter der Gesamtmiete
gelesen, und eine Mark ist nie ein Euro.

## Offene Punkte

2026-09-11: **Was aus einer gelesenen Anpassung wird, ist nicht gebaut.** Das
Ergebnis liegt in `vorschlag` und geht an die Oberfläche; eine Stufe nach
ADR 0077 entsteht daraus erst, wenn der Vermieter bestätigt — und den
Bildschirm dafür gibt es nicht (Issue #40, #47). Bis dahin ist die Anpassung
gelesen, geprüft und nicht wirksam.

2026-09-11: **Die Gegenprobe gegen den Bestand fehlt.** `kaltmiete_alt` ist
dafür da: passt der alte Wert nicht zur letzten Stufe im Bestand, ist etwas
verlesen oder es fehlt eine Anpassung dazwischen. Am gemessenen Fall wäre sie
angeschlagen: der Vertrag von 2010 sagt 900,00 und 160,00, das Schreiben 2025
sagt alt 970,00 und 360,00 — dazwischen liegen mindestens zwei Anpassungen,
die nicht im Ordner waren. Diese Probe braucht den Bestand und gehört deshalb
in `lib/server/`, nicht in die reine Prüfung.

2026-09-11: **Keine Zulässigkeitsprüfung.** Kappungsgrenze, Sperrfrist,
Begründung, Zustimmungsfrist: alles Mietrecht, alles ungeprüft. Wenn
`docs/fachwissen/` einen Abschnitt zur Mieterhöhung hat, bekommt die Prüfung
Proben mit `grundlage` und `geprueft: nein`, wie ADR 0034 es vorsieht.

2026-09-11: **Die Zustimmungsseite bleibt ein Informationsblatt.** Sie trägt
Unterschriften und ein Datum und sonst nichts; als eigenes Blatt ist sie
`informationsblatt`, und das Datum der Zustimmung kommt nur an, wenn es auf
der Seite mit der Tabelle steht. Das ist wieder „jedes Foto ein Beleg“ (ADR
0084, Offene Punkte).

2026-09-11: **Die Messstrecke kennt noch keine Sollwerte für Anpassungen.** Im
Korpus der 124 Aufnahmen liegt kein einziges Erhöhungsschreiben. Die
Einordnung ist für diese Art an einem Blatt beobachtet und an keinem gemessen.
