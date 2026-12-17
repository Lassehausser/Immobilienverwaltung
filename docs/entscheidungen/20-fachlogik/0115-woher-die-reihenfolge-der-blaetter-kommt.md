---
id: 0115
titel: Die gedruckte Seitenangabe bestimmt den Platz eines Blattes im Dokument
status: entschieden
datum: 2026-09-18
bereich: fachlogik
betrifft:
  - lib/beleg/gruppierung.ts
  - lib/server/dokument.ts
  - lib/server/belege.ts
  - tests/dokumentreihenfolge.test.ts
grundlage:
verwandt: [0058, 0079, 0080, 0083, 0085, 0088, 0098]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-18 sind vier Dokumente in einem Zug hochgeladen worden — zwei
Mietverträge, zwei Mietanpassungen. Beim Markieren im Dateifenster ist der
Stapel einmal von unten nach oben ausgewählt worden. In der Liste standen
danach zwölf Verträge.

Das ist kein neuer Fehler, sondern ein vorhergesagter. ADR 0088 hat ihn am
2026-09-11 als offenen Punkt aufgeschrieben:

> **Die Reihenfolge hängt am Upload.** Der Vorgänger ist das Blatt mit der
> nächstkleineren Aufnahmezeit, ersatzweise Ablagezeit. Lädt jemand Seite 7 vor
> Seite 3 hoch, ist die Reihenfolge falsch und der Anschluss misslingt. Das ist
> beobachtbar, sobald ein Vermieter einen Ordner in einem Zug auswählt, und
> nicht gemessen.

**Warum der Fehler so groß ausfiel.** `gehoertDazu()` nahm die Seitenangabe
eines Blattes nicht als Platzangabe, sondern nur als Bestätigung: sie trug,
wenn sie genau die nächste erwartete war (`offenes.seiten.length + 1`). Eine
Seitenangabe, die nicht passte, galt ausdrücklich als Widerspruch — „das Blatt
weiß, wo es hingehört, und es ist nicht hier". Bei umgekehrtem Stapel traf das
jedes einzelne Blatt. Gemessen:

| Stapel | in Leserichtung | umgekehrt |
|---|---|---|
| ein Vertrag, elf Blätter | 1 Dokument | **10 Dokumente** |
| vier Dokumente zu je drei Blatt | 4 Dokumente | **8 Dokumente** |

Der Befund, den das System dabei ausgab, war wörtlich richtig: „Das Blatt nennt
sich Seite 10 von 11; erwartet war Seite 2 von 11. Die Blätter dazwischen fehlen
oder liegen anderswo." Das System wusste also genau, wo das Blatt hingehört. Es
benutzte diese Auskunft nur nicht, um es dorthin zu legen.

**Was nicht dazugehört.** Dass die zwei Mietanpassungen in derselben Liste
stehen, ist kein Fehler dieser Art. Sie liegen nach `lib/beleg/weiche.ts` in der
Uploadstufe `mietvertrag`, und ADR 0085 sagt selbst: „Was aus einer gelesenen
Anpassung wird, ist nicht gebaut." Sie erscheinen deshalb als eigene Einträge
und bleiben dort als Sackgasse stehen. Das ist eine fehlende Funktion und keine
falsche Gruppierung.

**Was vorher schon berichtigt war.** `reihenfolge()` bildete
`aufgenommen_am ?? erstellt_am` je Zeile und hielt damit zwei verschiedene Uhren
gegeneinander. Ein einzelnes Blatt ohne EXIF-Angabe rutschte ans Ende des
Stapels. Behoben mit `ordneBlaetter()`, eine Uhr für den ganzen Stapel. Am
Hauptfehler änderte das nichts.

## Entscheidung

**Die gedruckte Seitenangabe eines Blattes bestimmt seinen Platz im Dokument.**
Sie ist ein Merkmal und kein Sollwert, gegen den ein Blatt abgewiesen wird:
kündigt das offene Dokument dieselbe Seitenzahl an und ist der genannte Platz
noch frei, kommt das Blatt dorthin — auch wenn es nicht das nächste in der
Ankunftsreihenfolge ist. An die Stelle des alten Widerspruchs tritt ein neuer:
ist der Platz bereits belegt, sind es zwei Dokumente.

**Ein Dokument wird nachträglich umgehängt.** Kommt Seite 1 zuletzt an, wird sie
der Kopf, und die bisherigen Blätter hängen sich an sie.

**Beides gilt nur für `mietvertrag` und `eigene_abrechnung`.** Für alle übrigen
Dokumentarten bleibt es bei „im Zweifel wird getrennt" aus ADR 0088,
unverändert, einschließlich der Regel, dass nur der unmittelbare Vorgänger als
Anschluss in Frage kommt.

**Die Reihenfolge wird inhaltlich beurteilt, nicht nur formal.** Die Merkmale,
die den Textfluss prüfen — abgebrochener Satz, fortlaufende Paragraphenfolge —
werden in den gelockerten Arten in beide Richtungen geprüft: gehört das Blatt
hinter das Dokument oder davor. **Ohne Modell.**

## Begründung

**Zur Seitenangabe als Platzangabe.** Die Zahl steht auf dem Blatt. Sie ist
keine Vermutung dieses Codes, sondern eine Angabe des Dokuments über sich
selbst, und ADR 0058 nennt sie aus gutem Grund das stärkste Merkmal. Sie zu
lesen, den Befund daraus richtig zu formulieren und das Blatt dann trotzdem
abzuweisen, war die teuerste Form, eine Auskunft zu haben und nicht zu nutzen.
ADR 0058 verbietet dabei nichts: sein Satz „Die Reihenfolge der Eingabe wird
übernommen und nicht umsortiert" wehrt eine *ausgedachte* Sortierung ab — die
nach Dateinamen, nach Ähnlichkeit, nach Aufnahmeabstand. Eine gedruckte
Seitenzahl ist keine ausgedachte Sortierung.

**Zur Beschränkung auf zwei Arten.** Der Maßstab ist die Fehlerrichtung, und den
gibt ADR 0058 vor: „eine zu große Gruppe erzeugt Kostenzeilen aus zwei Belegen
in einem und sieht dabei plausibel aus." Genau das kann bei diesen beiden Arten
nicht passieren. Ein Mietvertrag ist ein Sperrfach — aus ihm entsteht nie eine
Kostenzeile (ADR 0083) —, und die eigene Betriebskostenabrechnung ebenso
(ADR 0098). Ein zu groß geratenes Dokument kostet dort Aufmerksamkeit und kein
Geld.

Bei einer Rechnung ist es umgekehrt, und die Durchsicht am 2026-09-18 hat
gezeigt, wie weit: es gibt im ganzen Weg vom Blatt bis in die Abrechnung
**keine einzige Doppelzählungssperre.** `lib/server/bestaetigen.ts` prüft die
Positionssumme nur auf *größer* als den Bruttobetrag, nie auf Gleichheit; es
gibt keinen Abgleich über Rechnungsnummer, Lieferant und Betrag; und
`lib/server/abrechnung.ts` summiert alle Kostenpositionen eines Zeitraums ohne
Rücksicht darauf, aus welchem Beleg sie stammen. Zwei Blätter derselben Rechnung
mit je einem lesbaren Betrag ergeben zwei Kostenzeilen mit identischer
Bezeichnung, unauffällig nebeneinander. Die Lockerung dorthin auszudehnen hieße,
diesem Weg mehr Zusammenkleben zuzumuten, als er trägt.

Die eigene Abrechnung ist außerdem die Art mit dem schärfsten Riegel daneben:
`andere_wohnung` (ADR 0098) trennt sechs Blätter desselben Hauses zuverlässig,
auch wenn die Seitenangabe sie zusammenführen wollte.

**Zum Umhängen.** Am Kopf liegt die vereinigte Lesung, an ihm hängt die
Belegliste, und `blattansicht` gibt seine Kennung zurück. Ein Dokument, dessen
Kopf die letzte Seite ist, wäre inhaltlich richtig und an jeder Anzeige falsch.
Das Umhängen kostet einige Schreibvorgänge und erspart eine zweite Bedeutung von
„Kopf".

**Zum Textfluss ohne Modell.** Vier der sechs vorhandenen Merkmale fragen
bereits, ob der Text weiterläuft. Sie fragten es nur in eine Richtung. Zwei
davon hängen an einer Kante und nicht an einer Richtung — der abgebrochene Satz
und die fortlaufende Paragraphenfolge — und lassen sich ohne weiteres umdrehen.
Das ist echte inhaltliche Beurteilung und bleibt deterministisch. Ein Modell zu
fragen wäre teurer und nach der Messung in ADR 0058 auch schlechter: 9,4 Prozent
vollständig richtig getrennte Dokumente ohne Nachtraining (arXiv:2408.11981).
Regel 3 bleibt unberührt.

## Verworfene Alternativen

**Ein zweiter Durchgang über den ganzen Stapel.** Sobald jedes Blatt einer
Station einmal gelesen ist, liegt der ganze Stapel als Text vor, und
`gruppiere()` gibt es bereits, nimmt einen ganzen Stapel und braucht keinen
Modellaufruf. Die Reihenfolge hörte damit ganz auf, eine Rolle zu spielen, und
`gruppiere()` und `gehoertDazu()` hörten auf, zwei halbe Antworten auf dieselbe
Frage zu sein. Verworfen, weil es den Leseweg aus ADR 0088 und ADR 0079
umbaut und den Vermieter zweimal warten lässt, während die gewählte Lösung den
gemessenen Fall bereits vollständig behebt. Der Weg bleibt offen, falls sich der
Rest der Blätter als zu groß erweist — siehe Offene Punkte.

**Den Vermieter die Reihenfolge bestätigen lassen.** Nach dem Hochladen die
Blätter zeigen und ihn die Grenzen setzen lassen. ADR 0058 hat das als *Ersatz*
für die Gruppierung verworfen — „es ist die Arbeit, die ihm abgenommen werden
soll". Als *Berichtigung* wäre es etwas anderes, aber es ist nachrangig: wer
falsch zugeordnete Angaben vorfindet, trägt sie ohnehin von Hand ein, und ein
falsch getrenntes Blatt wird dadurch schlicht nicht mehr berücksichtigt.

**Die Dateien vor dem Hochladen nach Namen sortieren.** Billigste Variante, in
`components/upload.tsx` erledigt. Ein Dateiname ist aber „eine Behauptung des
Absenders" — das steht so im Kopf von `sortierung.ts` und gilt hier genauso.
`Seite 10.pdf` sortiert vor `Seite 2.pdf`, und für Handyaufnahmen in beliebiger
Aufnahmefolge hilft es gar nicht.

**Ein Modell fragen, ob zwei Blätter zusammengehören.** Verworfen aus dem Grund,
der schon in ADR 0058 steht, und weil es je Blattpaar Geld kostet.

## Folgen

2026-09-18: `Offenes` trägt zwei neue Felder — `art` und `gedruckt`, die
gedruckten Seitenzahlen der bisherigen Blätter. Beide sind freiwillig; fehlen
sie, gilt die strenge Fassung. Das ist die sichere Seite: eine noch nicht
eingeordnete Art ist keine der beiden gelockerten.

2026-09-18: Neuer Trenngrund `seite_belegt`. Er tritt in den gelockerten Arten
an die Stelle von `eigener_anfang` und sagt etwas anderes: nicht „das Blatt ist
nicht das nächste", sondern „dieser Platz ist besetzt".

2026-09-18: `Anschluss` trägt `vorne`. Ist es gesetzt, wird das Dokument
umgehängt (`haengeUm` in `lib/server/dokument.ts`).

2026-09-18: **Keine Migration.** Die gedruckte Seitenzahl wird aus den
abgelegten Texten zurückgelesen und nirgends gespeichert — eine Spalte daneben
wäre dieselbe Auskunft an einem zweiten Ort. Die Prüfregeln aus Migration 0034
bleiben eingehalten: der Kopf trägt `seite = 1`, jedes angeschlossene Blatt
`seite >= 2`, `seitenzahl` und `seiten_erwartet` stehen nur am Kopf.

2026-09-18: `sucheAnschluss` hält ein Blatt nicht mehr nur gegen den
unmittelbaren Vorgänger, sondern gegen die offenen Dokumente der Station — aber
nur, solange deren Art gelockert ist. Bei einer strengen Art bricht die Suche
nach dem ersten Nein ab, wie bisher.

2026-09-18: Gemessen nach dem Umbau — elf Blätter rückwärts ergeben ein Dokument
in der richtigen Reihenfolge statt zehn; vier Dokumente zu je drei Blatt ergeben
rückwärts vier statt acht. Bei `rechnung` bleibt es bei zehn, und das ist die
Zusage.

2026-09-29: **Das Umhängen konnte mit einem Serverfehler enden** (Issue #461).
`lieseBeleg` nahm an, das neue Blatt sei nach dem Umhängen der Kopf; trug der
alte Kopf „Seite 1 von N“ und das neue Blatt keine Seitenzahl, blieb aber der
alte Kopf, und die vereinigte Lesung landete an einem angehängten Blatt.
Seither gibt `haengeUm` den Kopf zurück, den es hinterlässt, kennt den Text des
neuen Blattes schon beim Sortieren und nimmt die angekündigte Seitenzahl aus
der ersten gedruckten Angabe statt aus dem neuen Blatt allein. → ADR 0218

## Offene Punkte

2026-09-18: **Blätter ohne gedruckte Seitenangabe.** ADR 0058 hat gemessen, dass
49 von 124 Aufnahmen eine führen, ADR 0088 nennt 73 Prozent für den
Vertragsordner. Für den Rest tragen nur die Flussmerkmale, und die sind
schwächer. Ein rückwärts hochgeladener Vertrag ohne gedruckte Seitenzahlen wird
weiterhin nicht zuverlässig zusammengeführt. Falls sich das als der häufigere
Fall erweist, ist der zweite Durchgang über den ganzen Stapel der nächste
Schritt — er ist oben verworfen, aber nicht verbaut.

2026-09-18: **Doppelzählung bei Rechnungen.** Der Grund, aus dem die Lockerung
dort nicht gilt, ist selbst ein offener Befund und größer als diese
Entscheidung: `bestaetigen.ts` prüft die Positionssumme nur auf *größer* als den
genannten Bruttobetrag und nicht auf Gleichheit; es gibt keinen Abgleich über
Rechnungsnummer, Lieferant und Betrag; `abrechnung.ts` summiert ungefiltert. Der
schlimmere Fall ist nicht „derselbe Betrag zweimal", sondern ein Blatt mit
Zwischensumme neben einem mit Endsumme — dann zählt der überlappende Teil
doppelt und keine Zahl sieht auffällig aus. Gehört gemessen und eigens
entschieden.

2026-09-18: **Die Wortliste `GRUSS` hat Löcher.** Sie erkennt „Mit freundlichem
Gruß" nicht, und wegen des abschließenden `\b` hinter „gr" trägt sie überhaupt
nur, wenn das nächste Zeichen kein ASCII-Buchstabe ist: „Grüßen" wird erkannt,
„Gruessen" nicht. Das Merkmal `briefschluss` ist damit schwächer, als ADR 0088
annimmt. Nicht in dieser Entscheidung geändert, weil es die Zusammenführung
weitet und die Wirkung erst gemessen gehört.

2026-09-29: **Erledigt durch ADR 0218.** „Mit freundlichem Gruß“, „Mit den
besten Grüßen“ und die Umschrift mit ue und ss werden erkannt, „einverstanden“
nicht mehr — es stand in fast jedem Vertragsvordruck und hat am 2026-09-29
einen Vertrag an ein fremdes Schreiben gehängt. Die Weitung ist durch zwei
Einschränkungen aufgewogen: der Gruß zählt nur auf der letzten Seite, und ein
Brief, der schon schließt, bekommt keinen zweiten Schluss. Gemessen am Bestand
aus ADR 0058: die Textregeln zusammen ändern dort keinen einzigen Anschluss.

2026-09-18: **Zwei Dokumente von Hand verbinden** ist weiterhin nicht gebaut
(offener Punkt aus ADR 0088). Nachrangig, mit Begründung: wer falsch zugeordnete
Angaben vorfindet, trägt sie ohnehin von Hand ein. Der Preis bleibt, dass ein
Gruppierungsfehler endgültig ist.

2026-09-18: **Die Merkmale schließen aus, sie wählen nicht — reicht das?** Die
Grenze des Verfahrens liegt dort, wo mehrere Kandidaten übrig bleiben. Liegen
sechs Blätter vor und hören vier davon mitten im Satz auf, sagt „bricht ab"
nichts mehr: das Merkmal trennt die vier von den zwei, aber es zeigt nicht auf
eines. Ausgewählt wird dann über Seitenangabe, Paragraphenfolge, Fußzeile und
Kennung — und wie oft diese vier einen Kandidaten übrig lassen statt vier, ist
nicht gemessen. Bei einem Stapel gleichartiger Blätter desselben Vordrucks ist
gerade die Fußzeile bei allen dieselbe.

Daraus folgt die offene Frage, ob an dieser Stelle ein Textmodell sinnvoll wäre
— **nicht als Trenner, sondern als Schiedsrichter**: hier ist eine bekannte
Bruchstelle und hier sind vier Kandidaten, welcher setzt den Text fort. Das ist
eine andere Aufgabe als die, die ADR 0058 gemessen hat; dort sollte ein Modell
einen ganzen Stapel ohne Vorgaben zerlegen, und das Ergebnis waren 9,4 Prozent
vollständig richtig getrennte Dokumente. Eine Wahl unter wenigen vorgelegten
Kandidaten ist die leichtere Aufgabe, und harte Regel 3 lässt sie ausdrücklich
zu: Extraktion und **Zuordnung** dürfen ein Modell nutzen, nur Umlage,
Abgrenzung, HeizkostenV und CO2 nie. Entschieden ist davon nichts.

**Nächster Schritt ist eine Messung, kein Bau:** wie oft bleibt nach den
Zeichenmerkmalen überhaupt mehr als ein Kandidat übrig? Bleibt meist genau
einer, erübrigt sich die Frage. Bleiben oft vier, lohnt sie sich. Die Zahl ist
billiger zu haben, als sie klingt — `scripts/messe-extraktion.mjs` legt jede
Anbieterantwort unter `<ordner>/_roh/` ab und benutzt sie beim nächsten Lauf
wieder, statt erneut zu fragen. Darin steht `pages[].markdown`, also genau der
Seitentext, aus dem `gehoertDazu` seine Merkmale zieht. Was fehlt, ist ein
Zähldurchgang über diese abgelegten Antworten: je Blatt die Kandidaten
auszählen, die nach den Zeichenmerkmalen übrig bleiben. Kein Modellaufruf, kein
Geld, und der Bestand von 124 Aufnahmen liegt bereits da.

Lasses Einschätzung dazu: das lässt sich erst nach ein paar Durchläufen an
echten Dokumenten entscheiden.
