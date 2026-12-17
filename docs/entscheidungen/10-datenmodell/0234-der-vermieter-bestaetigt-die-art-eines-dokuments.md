---
id: 0234
titel: Der Vermieter bestätigt die Art eines Dokuments als dritte Angabe neben erklärter und gelesener Art, und wo sie steht, gilt sie
status: entschieden
datum: 2026-09-30
bereich: datenmodell
betrifft:
  - lib/server/belege.ts
  - lib/beleg/weiche.ts
  - lib/beleg/verarbeitung.ts
  - lib/beleg/feldverzeichnis.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/mietanpassung.ts
  - lib/server/abschluss.ts
  - lib/server/profil.ts
  - lib/server/protokoll.ts
  - lib/server/bestaetigte-art.ts
  - lib/server/dokument.ts
  - components/upload.tsx
  - components/pruefbildschirm.tsx
  - components/abrechnungspruefung.tsx
  - app/anbindung/typen.ts
  - supabase/migrations/0027_erklaerte_uploadstufe.sql
grundlage: []
verwandt: [0036, 0040, 0051, 0073, 0074, 0078, 0079, 0080, 0088, 0098, 0137, 0218]
ersetzt:
geprueft: entfaellt
---

## Kontext

Ein Dokument trägt heute zwei Angaben über seine Art, und keine überschreibt
die andere (ADR 0074):

- `erklaerte_art`: die Uploadstufe, in der der Vermieter es abgelegt hat. Vier
  Werte, Vorauswahl und nie Ergebnis.
- `dokumentart`: was die Einordnung gelesen hat (ADR 0073). Sechzehn Arten.

ADR 0137 ordnet ein gelesenes Dokument nach seiner gelesenen Art der
passenden Station zu und hält fest: „Am Server ändert sich nichts.“ Die
Umordnung ist eine Anzeige (`station()` in `components/upload.tsx`).

Liest die Einordnung falsch, ist das eine Sackgasse (Issue #431, eigene
Nutzung am 2026-09-25). Ein schlecht gescannter Mietvertrag, gelesen als
`sonstiges` oder gar nicht eingeordnet, zeigt „Kein Mietvertrag erkannt …
entfernen Sie es“ und nennt keine Art; gelesen als andere Art zeigt er „Ist
das wirklich ein Mietvertrag?“ ohne Handlung (`Einordnung` in
`components/pruefbildschirm.tsx`, entsprechend in
`components/abrechnungspruefung.tsx`). Der Vermieter weiß, was das Dokument
ist, und kann es der Software nicht sagen. Ihm bleibt, die Datei zu entfernen
und neu hochzuladen, und das hilft nur, wenn sie beim zweiten Mal anders
gelesen wird.

**Befund am Code, nachgelesen am 2026-09-30: Aus der gespeicherten Lesung
lässt sich der Vorschlag für eine andere Art nicht bilden.**

- **Die Feldauslese ist das Modell, nicht der Code.** Der zweite Durchgang
  (`leseMit` in `lib/beleg/verarbeitung.ts`) ruft
  `modell(z.daten, z.medientyp, bogen)`, und `modellaufruf` in
  `lib/server/modell.ts` schickt den Fragebogen der Art als
  `documentAnnotationFormat` an Mistral. Welche Felder gelesen werden, steht
  im Fragebogen (`lib/beleg/*-schema.json`); ein Rechnungsbogen liefert keine
  Mieter, kein Beginn, keine Vorauszahlung.
- **Bei `sonstiges`, `unlesbar` und den Sperrfächern ohne Feldliste läuft gar
  kein zweiter Durchgang.** `schemaFuer` in `lib/beleg/weiche.ts` gibt dann
  null, die Herkunft ist `nur-eingeordnet`, und `ohneZweiten` setzt
  `rohantwort: null`. Abgelegt wird damit nicht einmal der erkannte Text des
  ersten Durchgangs (`halteFest` in `lib/server/belege.ts` schreibt
  `verarbeitet.rohantwort`).
- **Der Vorschlag verlangt eine Lesung mit dem Vertragsbogen.**
  `vertragsvorschlag` weist alles ab, dessen `dokumentart` nicht
  `mietvertrag` ist, und `ladeVertragsfelder` alles, dessen jüngste Lesung
  nicht die Form `mietvertrag` hat (`lib/server/vertragsvorschlag.ts`).
- **Was danach kommt, ist Code.** Aus einer Lesung mit dem richtigen Bogen
  bilden `baueVorschlag`, die Verankerung und `findeFundstellen` den
  Vorschlag ohne Modell. Und ein Blatt mit einem anderen Bogen zu lesen, als
  seine Einordnung nennt, tut der Server schon: eine Folgeseite wird mit dem
  Bogen ihres Kopfes gelesen (`sucheAnschluss`, ADR 0088 und 0218).

Außerdem fragen heute mehrere Stellen die Datenbank unmittelbar nach der
gelesenen Art: `.eq('dokumentart', …)` in `lib/server/abschluss.ts`,
`lib/server/mietanpassung.ts` (Schreiben und offene Verträge) und
`lib/server/profil.ts` (erster offener Schritt), dazu der Filter auf
Mietvertrag und Mietanpassung in `listeBelege` (`lib/server/belege.ts`).

Lasse hat die Richtung am 2026-09-30 entschieden: eine dritte Angabe, vom
Vermieter, nach dem Lesen.

## Entscheidung

**Neben `erklaerte_art` und `dokumentart` gibt es eine dritte Angabe, die
bestätigte Art: gesetzt nach dem Lesen, ausdrücklich, vom Vermieter, mit
Zeitpunkt. Sie überschreibt keine der beiden anderen. Wo sie gesetzt ist, gilt
sie für alles, was von der Art eines Dokuments abhängt.**

Im Einzelnen:

**1. Drei Angaben, drei Spalten.** `erklaerte_art` bleibt die Aussage beim
Hochladen, `dokumentart` bleibt, was gelesen wurde — auch nach der
Bestätigung, denn an ihr wird gemessen, wie gut die Einordnung liest. Die
bestätigte Art und ihr Zeitpunkt stehen in eigenen Spalten am Beleg. Die
Zugriffsregeln von `beleg` gelten für sie unverändert (Regel 6), wie für
`erklaerte_art` (Migration 0027). Die Migration kommt mit dem Bau
(Einreichung B2), nicht mit dieser Entscheidung.

**2. Die geltende Art.** Geltend ist die bestätigte Art, wo sie gesetzt ist,
sonst die gelesene. Die geltende Art entscheidet:

- die Station im geführten Upload (ADR 0137);
- `kostenbeleg` (ADR 0078), über `istKostenbeleg` mit der geltenden statt der
  gelesenen Art;
- welcher Vorschlag gebildet wird: Vertragsvorschlag, Anpassungsvorschlag,
  Abrechnungsvorschlag;
- jede Abfrage, die heute nach `dokumentart` filtert (Kontext).

Gemessen wird weiter an `dokumentart`.

**3. Bestätigt wird in der Einrichtung und in der Belegprüfung.** An jedem
Kasten, der heute sagt, dass ein Dokument nicht zu seinem Schritt passt —
auf dem Prüfbildschirm der Mietverträge, dem der Abrechnung und in der
Belegprüfung. Das System nennt zuerst, was es gelesen hat, auch wenn es
nichts erkannt hat („gelesen als: nicht eingeordnet“). Dann entscheidet der
Vermieter: das ist, was dieser Schritt erwartet; das ist ein anderes
Dokument, mit Wahl der Art; oder entfernen. Zur Wahl stehen die vorhandenen
Dokumentarten aus `lib/beleg/feldverzeichnis.ts`.

**4. Neu gelesen wird genau dann, wenn der Fragebogen wechselt.** Ergibt die
bestätigte Art über `schemaFuer` einen anderen Fragebogen als den, mit dem die
jüngste fehlerfreie Lesung entstanden ist, liest der Server das Dokument
**einmal** mit dem neuen Fragebogen — nur den zweiten Durchgang, die Einordnung
nicht noch einmal. Ergibt sie denselben Fragebogen (etwa `rechnung` und
`abschlagsrechnung`) oder keinen (`sonstiges`, ein Sperrfach ohne Feldliste),
wird nichts gelesen. Der Aufruf läuft über dieselbe Stelle wie jedes Lesen
(ADR 0036), auf die Bestätigung als Anstoß (ADR 0079); die frühere Lesung
bleibt stehen (ADR 0051), die neue ist die jüngste.

**5. Zurücknehmen geht, solange aus dem Dokument nichts übernommen ist.** Also
solange es nicht als geprüft bestätigt ist, kein Mietverhältnis und keine
Mietanpassung auf es zeigt und keine Kostenzeile aus ihm entstanden ist.
Danach gilt, was übernommen ist, und die Art wird dort geändert, wo die Folge
steht.

**6. Der Widerspruch zur Uploadstufe ist mit der Bestätigung beantwortet.**
Der Befund aus ADR 0074 wird gegen die geltende Art gebildet. Bestätigt der
Vermieter eine Art, die seine Stufe nicht erwartet, steht kein Befund mehr da:
er hat ihn gesehen und entschieden. Das ist die nicht stille Auflösung, die
ADR 0074 offen lässt.

**7. Kein Modell entscheidet die Art.** Das Modell liest, der Vermieter
bestätigt. Welche Folge eine Art hat, bleibt Code (Regel 3).

Festgelegt beim Festhalten, zur Durchsicht durch Lasse:

- **Die bestätigte Art steht am Kopf des Dokuments**, wie das Häkchen der
  Prüfung; eine Folgeseite trägt sie nicht.
- **`unlesbar` ist nicht wählbar.** Es sagt etwas über die Aufnahme, nicht
  über die Art; der Weg dafür bleibt „neu aufnehmen“.
- **Die geltende Art wird als generierte Spalte geführt**, damit die
  Abfragen aus dem Kontext auf eine Spalte umziehen, statt die Regel „bestätigt
  vor gelesen“ je Stelle nachzubauen. Dasselbe Muster wie
  `abrechnung.frist_ende`.
- **Aus einer Sperrfachart in eine kostentragende Art** — etwa eine als eigene
  Abrechnung gelesene Datei als Rechnung — bestätigt der Vermieter mit dem
  Satz aus `stelleWeiche`, dass aus der eigenen Abrechnung nie Kostenzeilen
  entstehen dürfen, vor Augen. Die Sperre hängt weiter an der Kategorie der
  geltenden Art (ADR 0040, 0098).
- **Jede Bestätigung und jede Rücknahme steht im Protokoll**, mit gelesener
  und bestätigter Art.
- **Scheitert das neue Lesen,** bleibt die Bestätigung stehen, und das
  Dokument zeigt den Lesefehler wie jedes andere; gelesen wird beim nächsten
  Anstoß.

## Begründung

**Warum eine dritte Angabe und keine der beiden umgeschrieben.** ADR 0074 hat
begründet, warum Aussage und Lesung zwei Tatsachen sind. Die Bestätigung ist
eine dritte, und sie hat andere Eigenschaften als beide: sie kommt vom
Vermieter wie die Stufe, aber nach dem Lesen, zu genau diesem Dokument und
mit Blick auf das Blatt. Die Stufe galt für einen Stapel, bevor jemand hinsah;
darum durfte sie nie Ergebnis werden. Die Bestätigung ist eine
Nutzerhandlung über ein einzelnes Dokument und darf es.

**Warum `dokumentart` stehen bleibt.** Die Einordnung wird gemessen, und ihre
Fehler sind genau die Fälle, die bestätigt werden. Überschrieben, wäre jeder
Lesefehler aus der Messung verschwunden, sobald der Vermieter ihn behebt, und
die Einordnung sähe besser aus, als sie liest.

**Warum neu gelesen wird.** Weil es anders nicht geht: die Werte, die ein
Vorschlag braucht, stehen nach einer Lesung mit einem anderen Fragebogen
nirgends, und nach `sonstiges` nicht einmal der Text (Kontext). Den Vertrag
aus einem Text im Code herauszulesen, wäre ein zweiter Leseweg neben dem
Modell, mit eigener Fehlerquote und ohne Verankerung. Ein Aufruf je
Bestätigung ist der Preis, und er fällt nur an, wo der Fragebogen wechselt.
Kein zweiter Durchgang im Sinn von ADR 0036: es ist derselbe Aufruf an
derselben Stelle, den der Server bei einer Folgeseite schon heute mit einem
anderen als dem eingeordneten Bogen macht.

**Warum die geltende Art überall gilt.** Eine Bestätigung, die nur die
Station verschiebt, aber keinen Vorschlag auslöst, wäre dieselbe Sackgasse an
anderer Stelle: der Vertrag stünde bei den Verträgen und hätte nichts zu
übernehmen. Und eine Abfrage, die weiter nach der gelesenen Art filtert, sähe
einen bestätigten Vertrag im Abschluss nicht als offen an.

## Verworfene Alternativen

**`dokumentart` mit der Wahl des Vermieters überschreiben.** Keine
Migration. Verworfen, weil die Messung der Einordnung damit genau ihre Fehler
verliert, und weil hinterher nicht mehr zu sagen ist, welche von zwei
Tatsachen in der Spalte steht — das Argument aus ADR 0074.

**`erklaerte_art` umschreiben.** Vier Stufen gegen sechzehn Arten; eine
bestätigte Mietanpassung oder ein Gebührenbescheid hat keine Stufe. Und die
Aussage beim Hochladen ginge verloren (ADR 0137, Verworfene Alternativen).

**Neu hochladen lassen.** Der heutige Ausweg. Er kostet einen Lesevorgang wie
das neue Lesen hier, hilft aber nur, wenn die Einordnung beim zweiten Mal
zufällig anders liest, und nimmt die Messung des ersten Versuchs mit.

**Nur „entfernen“.** Der heutige Stand. Dem Vermieter fehlen danach genau die
Daten, die er einrichten wollte.

**Nur die Station verschieben, ohne neu zu lesen.** Billiger, aber ohne
Vorschlag (Begründung).

**Aus dem gespeicherten Text im Code lesen.** Nach `sonstiges` gibt es keinen
gespeicherten Text, und ein zweiter Leseweg neben dem Modell wäre eine eigene
Entscheidung gegen ADR 0036 und 0073.

## Folgen

- 2026-09-30: Gebaut wird in Einreichung B2: Migration mit den Spalten am
  Beleg, die geltende Art in `lib/server/belege.ts` (`listeBelege`,
  `lieseBeleg`, `istKostenbeleg`) und an den Abfragen aus dem Kontext, eine
  Route für Bestätigung und Rücknahme, das neue Lesen über den zweiten
  Durchgang. Danach die Kästen in der Oberfläche (Nico).
- 2026-09-30: `station()` in `components/upload.tsx` rechnet mit der geltenden
  Art, die der Server mitgibt; die Regel „bestätigt vor gelesen“ steht nicht
  in der Oberfläche.
- 2026-09-30: Gebaut (Einreichung B2, Server). Migration 0066:
  `beleg.bestaetigte_art` und `beleg.art_bestaetigt_am` (nur zusammen, nur am
  Kopf, ohne `unlesbar`), `beleg.geltende_art` als generierte Spalte. Route
  `POST` und `DELETE /api/belege/[id]/art` (`lib/server/bestaetigte-art.ts`),
  Protokoll `beleg.art_bestaetigt` und `beleg.art_zurueckgenommen` mit
  gelesener, bestätigter und vorheriger Art. Liste, Lesen, Vorschläge,
  Übernahme, Abschluss, Profil, Abrechnung und Anschluss fragen
  `geltende_art`. `Beleg` und `BelegGelesen` tragen `bestaetigte_art` und
  `geltende_art`, `dokumentart` bleibt die gelesene.
- 2026-09-30: Beim Bauen festgelegt, nicht von Lasse entschieden:
  - **Das neue Lesen läuft in derselben Anfrage wie die Bestätigung**; die
    Antwort sagt mit `lesen`, ob unverändert, neu gelesen oder gescheitert.
    Derselbe Weg (`leseNachGeltenderArt`) liest beim nächsten Anstoß über
    `/auslesen`, für jedes Dokument mit bestätigter Art.
  - **Die Rücknahme liest ebenso neu**, wenn mit der gelesenen Art der
    Fragebogen wechselt: sonst stünde an einer wieder als Rechnung geltenden
    Datei der Vorschlag eines Mietvertrags (Punkt 2, „welcher Vorschlag
    gebildet wird“).
  - **Neu gelesen wird auch, wenn die jüngste Lesung ein Fehlversuch ist**,
    nicht nur, wenn die jüngste fehlerfreie einen anderen Fragebogen hat: sonst
    bliebe der Fehlversuch die jüngste Lesung, und das Dokument stünde für
    immer als nicht lesbar da. Ist nichts zu lesen (kein Fragebogen) und die
    jüngste Lesung ein Fehlversuch, wird ohne Modell eine Lesung
    `nur-eingeordnet` festgehalten.
  - **Mehrere Blätter: erst lesen, dann schreiben.** Scheitert ein Blatt, wird
    keine der neuen Lesungen abgelegt, und der Fehlversuch steht am Kopf.
  - **Bestätigt wird erst nach einer fehlerfreien Lesung**, und Bestätigen,
    Ändern und Zurücknehmen stehen unter derselben Bedingung wie Punkt 5.
    Übernommen heißt dabei auch: eine eigene Abrechnung ist aus dem Dokument
    entstanden, oder es ist als früherer Vertrag abgelegt (ADR 0213).
  - **Aus einem Sperrfach in eine Art, die Kosten trägt,** verlangt der Server
    `sperrfach_gesehen: true`; ohne kommt `sperrfach_verlassen` (409) mit dem
    Satz aus der Weiche (`sperrfachSatz`) als Meldung, wie bei
    `auszug_frage`.
  - **Beim Umhängen wandert die bestätigte Art an den neuen Kopf**, und wo die
    vereinigte Lesung neu gebildet wird, bleibt an einem bestätigten Kopf die
    gelesene Art stehen: die Gegenprobe des Fragebogens ist keine Einordnung.
  - **Die Liste zeigt ein bestätigtes Dokument als `abgelegt`**, solange seine
    jüngste Lesung zum alten Fragebogen gehört: das Lesen nach der
    Bestätigung brach ab, bevor es etwas ablegen konnte.

- 2026-09-30: **Entschieden von Lasse: eine bestätigte Art gilt für
  `kostenbeleg` ohne Rückfall auf die Stufe.** Trägt sie Kosten, ist das
  Dokument ein Kostenbeleg, sonst nicht — auch eine als `sonstiges`
  bestätigte Datei aus der Stufe „Rechnungen“. Der Rückfall auf die Stufe
  bleibt nur für eine Lesung, die nichts behauptet (`sonstiges`, `unlesbar`,
  keine). Gebaut: `istKostenbeleg(art, stufe, bestaetigt)` in
  `lib/server/belege.ts`, benutzt von Liste, Antwort der Bestätigung und
  Prüfschritt der Abrechnung (`beleg_ungeprueft`). Dazu, beim Bauen
  festgelegt: **`POST /api/belege/[id]/bestaetigen` legt Kostenzeilen nur
  noch aus einem Kostenbeleg an**, sonst `falsche_art` — bis dahin sperrte
  das allein die Oberfläche. **Migration 0067** entscheidet die Pflicht zum
  Bruttobetrag eines geprüften Belegs (0047) an der geltenden statt der
  gelesenen Art; ohne sie scheiterte die Übernahme eines als Mietvertrag
  bestätigten, gar nicht oder als Rechnung gelesenen Blattes an der
  Datenbank. **Ein schon geprüfter Kostenbeleg, oder einer mit
  Kostenzeilen, lässt sich nicht auf eine andere Art umbestätigen**: das ist
  „übernommen“ nach Punkt 5 und kommt als `bereits_bestaetigt`; erst die
  Bestätigung zurücknehmen, dann die Art ändern.

## Offene Punkte

- 2026-09-30: **Mehrseitige Dokumente.** Hängen an einem Kopf weitere Blätter
  (ADR 0088), wird jedes mit dem neuen Bogen gelesen und die vereinigte Lesung
  neu gebildet — ein Aufruf je Blatt. Ob sich dabei auch die Seitenzuordnung
  ändern soll (ADR 0218: ein Blatt, das sich als Mietvertrag zu erkennen gibt,
  setzt kein Dokument anderer Art fort), ist nicht entschieden. Vorschlag: die
  Kette bleibt, wie sie ist; trennen geht über „Aufteilen“.
- 2026-09-30: **Die Wortwahl der Kästen** und ob die Wahl der Art eine Liste
  aller Arten oder nur der naheliegenden zeigt, entscheidet die Oberfläche.
- 2026-09-30: **Die Auswertung** der Paare aus gelesener und bestätigter Art
  als Messung der Einordnung ist nicht gebaut.
- 2026-09-30: ~~**Eine als `sonstiges` bestätigte Datei in der Stufe
  „Rechnungen“ bleibt `kostenbeleg`.** `istKostenbeleg` fällt bei der
  Kategorie `unklar` auf die Stufe zurück, und das gilt nach Punkt 2 auch für
  die geltende Art. Ob eine Bestätigung als `sonstiges` — anders als eine
  Lesung — eine Aussage ist, die aus den Rechnungen herausnimmt, ist nicht
  entschieden.~~ **Entschieden von Lasse am 2026-09-30:** die bestätigte Art
  gilt ohne Rückfall auf die Stufe, siehe Folgen.
