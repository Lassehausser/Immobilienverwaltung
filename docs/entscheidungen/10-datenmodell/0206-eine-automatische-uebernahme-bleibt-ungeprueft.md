---
id: 0206
titel: Eine automatische Übernahme bleibt ungeprüft, bis ein Mensch sie bestätigt
status: entschieden
datum: 2026-09-24
bereich: datenmodell
betrifft:
  - supabase/migrations/0055_feldabgleich.sql
  - supabase/migrations/0064_ungepruefte_uebernahme.sql
  - lib/lesezustand.ts
  - lib/server/uebernahme.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/feldabgleich.ts
  - lib/server/profil.ts
  - lib/server/abschluss.ts
  - lib/server/abrechnung.ts
  - lib/server/schnappschuss.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0002, 0072, 0091, 0094, 0173, 0202, 0203, 0205]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0203 lässt den Prüfbildschirm aus, wenn jedes Pflichtfeld eines gelesenen
Vertrags `klar` gelesen ist. Die Software übernimmt dann selbst: Haus, Wohnung
und Mietverhältnis entstehen, bevor ein Mensch die Werte gesehen hat, und die
Bestätigung zieht an den Abschluss. Wie eine solche Übernahme abgelegt wird,
hat 0203 dem Kern überlassen (Issue #390).

Die Ablage kennt heute nur Übernahmen durch einen Menschen. An zwei Stellen
stünde nach einer automatischen Übernahme eine falsche Behauptung.

**Am Feldabgleich.** `halteFest` legt je Feld einen Ausgang ab. Ist der
übernommene Wert gleich dem vorgeschlagenen, lautet er `bestaetigt`
(ADR 0173). Für jedes ungesehene Feld stünde `bestaetigt`. Aus dieser Tabelle
soll `SCHWELLE_KLAR` einmal gemessen werden, und die Trefferquote stiege
ausgerechnet dort, wo der Wert schon als sicher galt.

**Am Blatt.** Die Übernahme setzt `beleg.vom_nutzer_geprueft`. Auf dieses
Merkmal verlassen sich der Wiedereinstieg (steht der Prüfschritt noch aus),
die Sperre gegen eine zweite Übernahme desselben Vertrags und der Status in
der Belegliste. Eine automatische Übernahme würde es ebenfalls setzen. Issue
#390 nennt diese Stelle nicht; sie fiel bei der Durchsicht am 2026-09-24 auf.

Dazu die Regel aus ADR 0072, Folgen: „Ein Mietverhältnis entsteht erst, wenn
der Vermieter die Werte bestätigt hat.“ Nach 0203 entsteht es früher. Das ist
hinzunehmen, weil die Abrechnung im nächsten Schritt ein Haus braucht (0203,
Begründung). Es verlangt aber, dass ein so entstandenes Mietverhältnis als
unbestätigt erkennbar bleibt.

Der Gründer hat am 2026-09-24 vier Fragen entschieden:

1. Ein automatisch übernommenes Mietverhältnis gilt als ungeprüft.
2. Verlässt der Vermieter die Einrichtung vor dem Abschluss, werden ihm die
   ungeprüften Verträge beim Wiedereinstieg auf dem Prüfbildschirm erneut
   vorgelegt.
3. Eine Betriebskostenabrechnung, in die ein ungeprüftes Mietverhältnis
   eingeht, wird nicht berechnet.
4. `SCHWELLE_KLAR` bleibt bei 0,9. Gemessen wird sie noch nicht, weil zu
   wenige Verträge vorliegen.

## Entscheidung

**Eine Übernahme, bei der kein Mensch die Werte gesehen hat, wird als
ungeprüft abgelegt: am Blatt und an jeder Zeile des Feldabgleichs. Ungeprüft
bleibt sie, bis ein Mensch sie bestätigt.**

1. **Das Blatt trägt einen eigenen Vermerk für die automatische Übernahme**,
   mit Zeitpunkt. `vom_nutzer_geprueft` bleibt dabei falsch und behält seine
   Bedeutung. Ein gelesener Vertrag hat damit drei Zustände: nicht
   übernommen; übernommen und ungeprüft; übernommen und geprüft. Das
   Mietverhältnis erreicht seinen Zustand über `beleg_id` (Issue #387). Ein
   von Hand angelegtes Mietverhältnis hat kein Blatt und gilt als geprüft,
   weil ein Mensch es eingetragen hat.
2. **Der Feldabgleich erhält die Spalte `angesehen`**, wahr oder falsch. Der
   Ausgang bleibt das Ergebnis des Vergleichs. `angesehen` sagt, ob ein Mensch
   dabei war. Alle bestehenden Zeilen stammen vom Prüfbildschirm und gelten
   als angesehen.
3. **Wer übernimmt, sagt ausdrücklich, ob die Werte angesehen wurden.** Fehlt
   die Angabe, lehnt der Server ab. Eine vergessene Angabe darf nicht als
   „angesehen“ durchgehen.
4. **Eine automatische Übernahme nimmt der Server nur an, wenn er selbst
   feststellt, dass jedes Pflichtfeld klar gelesen ist**, an der gespeicherten
   Lesung und nach `SCHWELLE_KLAR`. Sonst lehnt er ab, und der Prüfbildschirm
   erscheint wie bisher.
5. **Ein Vertrag wird höchstens einmal übernommen.** Die Sperre gilt für beide
   übernommenen Zustände.
6. **Bestätigt wird an zwei Orten.**
   - Am **Prüfbildschirm beim Wiedereinstieg**. Solange ein Vertrag ungeprüft
     ist und die Einrichtung nicht abgeschlossen, führt der Wiedereinstieg
     zuerst dorthin. Gezeigt werden die übernommenen Werte. Bestätigt oder
     berichtigt wird das bestehende Mietverhältnis; ein zweites entsteht
     dabei nie.
   - Am **Abschluss**. Das Abschließen bestätigt jeden Vertrag, der dann noch
     ungeprüft ist (0203).

   Beide Orte setzen `vom_nutzer_geprueft` und schreiben einen zweiten
   Feldabgleich mit `angesehen` wahr. Gelesen und vorgeschlagen sind dieselben
   wie beim ersten; eingegeben ist, was zum Zeitpunkt der Bestätigung am
   Mietverhältnis steht.
7. **Eine Betriebskostenabrechnung wird nicht berechnet, solange ein
   ungeprüftes Mietverhältnis in ihren Zeitraum fällt.** Die Antwort nennt das
   Mietverhältnis und den Weg zur Prüfung. Die Sperre steht im Server vor der
   Rechnung. `lib/abrechnung/` bleibt unberührt.

## Begründung

**Zwei Fragen, zwei Spalten.** Der Ausgang sagt, was aus dem Wert wurde.
`angesehen` sagt, wer darüber entschieden hat. Ein fünfter Ausgang hätte beides
in eine Spalte gelegt: jede Auswertung müsste ihn herausrechnen, und über den
Vergleich selbst sagte er nichts mehr.

**Das Blatt ist die Einheit der Bestätigung.** So steht es seit ADR 0002 und
0094, und ein Vertrag ergibt genau ein Mietverhältnis. Bleibt
`vom_nutzer_geprueft` bis zur Bestätigung falsch, tun die Stellen, die es
lesen, ohne Änderung das Richtige: die Belegliste zeigt den Vertrag als nicht
geprüft, und der Wiedereinstieg führt auf den Prüfbildschirm. Das ist genau
Antwort 2.

**Ohne zweiten Abgleich bliebe die Schwelle unmessbar.** Nach 0203 laufen nur
durchweg klar gelesene Verträge am Prüfbildschirm vorbei. Trügen sie für immer
„nicht angesehen“, gäbe es für genau diese Verträge nie ein menschliches
Urteil, und ob `klar` die Einstufung verdient, ließe sich nicht mehr
feststellen. Der zweite Abgleich zum Zeitpunkt der Bestätigung liefert es.
Er erfasst auch eine Berichtigung dazwischen, etwa über die Lückenliste, die
heute keinen Abgleich schreibt. Die Tabelle nimmt nur neue Zeilen auf, und
mehrere Abgleiche je Lesung sind in Migration 0055 bereits vorgesehen.

**Die Bedingung aus 0203 prüft der Server.** Heute stellt allein die
Oberfläche fest, ob ein Feld klar gelesen ist. Entschiede sie auch über die
automatische Übernahme, wäre die Zusicherung eine Eigenschaft des Browsers.
Aus demselben Grund prüft `schliesseEinrichtungAb` die Bestätigung selbst.

**Die Abrechnung hält an.** Ein falsch gelesener Mietbeginn verschiebt jede
Zeitanteilsrechnung, ohne dass eine Meldung erscheint (0203). Ein Hinweis
neben einem fertigen Ergebnis lässt sich übersehen; ein Ergebnis aus
ungeprüften Werten sähe aus wie jedes andere. Die Abrechnung hält heute schon
auf dieselbe Weise an, wenn im Zeitraum ein unbestätigter Kostenbeleg liegt.
Dazu kommt: die Bereiche außerhalb der Einrichtung sind nicht gesperrt,
solange sie läuft.

## Verworfene Alternativen

**Ein fünfter Ausgang `ungeprueft`.** Legt zwei Fragen in eine Spalte, siehe
Begründung.

**Bei automatischer Übernahme keinen Abgleich schreiben.** Dann fehlte gerade
der Fall, an dem sich zeigen ließe, ob das Vertrauen in `klar` berechtigt war.
So schon in #390 ausgeschlossen.

**`vom_nutzer_geprueft` setzen und den Unterschied nur im Feldabgleich
führen.** Das Merkmal behauptete dann eine Prüfung, die es nicht gab, und
Wiedereinstieg, Belegliste und Sperre verließen sich darauf.

**Den Zustand am Mietverhältnis führen.** Eine zweite Stelle für dieselbe
Aussage, die mit dem Blatt auseinanderlaufen kann. Das Mietverhältnis erreicht
den Zustand seines Blattes über `beleg_id`.

**Die ungeprüften Verträge erst am Abschluss gesammelt vorlegen**, auch nach
einer Unterbrechung. Erwogen und am 2026-09-24 vom Gründer zugunsten des
Prüfbildschirms beim Wiedereinstieg verworfen.

**Die Abrechnung rechnen lassen und einen Hinweis zeigen.** Erwogen und am
2026-09-24 vom Gründer verworfen, siehe Begründung.

**Die Übernahme bis zum Abschluss aufschieben.** Bereits in 0203 verworfen:
ohne Übernahme gibt es kein Haus, und die Abrechnung wird je Haus hochgeladen.

## Nächster Schritt

Die Schritte 1 bis 3 sind gebaut (Folgen vom 2026-09-30), für den Vertrag und
für die eigene Abrechnung. Die Oberfläche schickt `angesehen` an jeder Stelle,
und die Pflicht ist seit dem 2026-10-10 scharf (Folgen). Offen ist noch:

1. Beim Wiedereinstieg zeigt der Prüfbildschirm einen ungeprüften Vertrag mit
   den übernommenen Werten und bestätigt ihn über `uebernahmeBestaetigen`,
   statt ihn neu zu übernehmen.
2. Danach die Schritte 1 und 2 aus 0203 und aus 0216.

## Folgen

- 2026-09-24: Die Regel, wann ein Feld klar gelesen ist, steht heute nur in
  der Oberfläche (`components/blattpruefer.tsx`, eine zweite Fassung in
  `components/feldabgleich.tsx`; darauf baut seit ADR 0202 die Lesegüte am
  Feld auf). Sie muss nach `lib/`, damit Server und Oberfläche dieselbe Regel
  anwenden. Die Oberfläche bezieht sie dann von dort.
- 2026-09-24: Für den zweiten Abgleich muss der Server die Werte eines
  Mietverhältnisses in die Felder des Vorschlags zurückübersetzen. Die
  Zuordnung stand bisher zweimal (0173, Folgen); dies ist die dritte Stelle,
  und `tests/feldabgleich.test.ts` muss sie mithalten.
- 2026-09-24: Ob der Abschluss die Werte tatsächlich zeigt, bevor er sie
  bestätigt, kann der Server nicht prüfen. Das bleibt eine Pflicht der
  Oberfläche nach 0203, Punkt 1.
- 2026-09-24: **Zusammen mit ADR 0205 reicht die Sperre der Berechnung
  nicht.** Nach 0205 bleibt ein Entwurf stehen, bis ein neues Festhalten ein
  anderes Ergebnis bringt. Verweigert Punkt 7 das Festhalten, bliebe ein
  älterer Entwurf ohne das ungeprüfte Mietverhältnis stehen und ließe sich mit
  seinen Haken nach `geprueft` bringen. Die Sperre aus Punkt 7 gilt deshalb
  auch für diesen Übergang: solange ein ungeprüftes Mietverhältnis in den
  Zeitraum fällt, geht kein Entwurf nach `geprueft`. Das berührt den offenen
  Punkt aus 0205, dass der Freigabeschritt keine Vorbedingung außer dem
  Zustand hat.
- 2026-09-24: ADR 0203 zieht nach: ihr Abschnitt „Blockiert“ und der Ort der
  erneuten Vorlage. Die Datei liegt in `60-oberflaeche/`.
- 2026-09-30: Gebaut, Serverhälfte von #390, #475 und #476. Migration 0064
  legt `beleg.automatisch_uebernommen_am` und `feldabgleich.angesehen` an, die
  zweite mit „wahr“ für den Bestand und danach ohne Vorgabewert. Die Regel,
  wann ein Feld und wann ein ganzes Blatt klar gelesen ist, steht in
  `lib/lesezustand.ts`; `tests/lesezustand.test.ts` hält sie gegen die Fassung
  in `components/blattpruefer.tsx`, bis die Oberfläche von dort bezieht.
  `uebernimmVertrag` und `uebernimmAbrechnung` nehmen `angesehen: false` nur an,
  wenn jedes Pflichtfeld der gespeicherten Lesung klar ist und die Anfrage
  davon nicht abweicht, sonst antworten sie mit `nicht_klar_gelesen`. Die
  Sperre gegen eine zweite Übernahme erkennt beide Zustände.
  `uebernahmeBestaetigen` (`POST /api/belege/[id]/uebernahme/bestaetigung`)
  bestätigt ein einzelnes Blatt, der Abschluss jeden noch ungeprüften Vertrag
  (`lib/server/abschluss.ts`), die Umlage die ungeprüften Blätter ihres Hauses
  und Jahres. `ladeUndRechne` nennt ein ungeprüftes Mietverhältnis als
  `mietverhaeltnis_ungeprueft`, und `gibFrei` lässt einen Entwurf dann nicht
  nach `geprueft`.
- 2026-09-30: **Übergang, abweichend von Punkt 3.** Fehlt `angesehen`, gilt die
  Übernahme vorerst als angesehen, statt abgelehnt zu werden. Die heutige
  Oberfläche schickt die Angabe nicht, und ihre beiden Übernahmeknöpfe stehen
  auf dem Prüfbildschirm; eine sofort scharfe Pflicht hätte jede Übernahme
  abgelehnt, bis sie nachzieht (der Nächste Schritt wollte beides deshalb in
  einer Einreichung). Eine Übernahme ohne Blick entsteht nur mit ausdrücklichem
  `angesehen: false`. Sobald die Oberfläche die Angabe schickt, wird
  `ANGESEHEN_PFLICHT` auf wahr gesetzt. Ob dieser Übergang gilt, entscheidet
  Lasse.
- 2026-09-30: Lasse hat den Übergang bestätigt. Er gilt, bis die Oberfläche
  `angesehen` an beiden Knöpfen schickt; dann wird `ANGESEHEN_PFLICHT` scharf
  gestellt.
- 2026-09-30: Welche Felder Pflicht sind, kommt beim Vertrag aus
  `pflichtangaben` des Prüfbildschirms (Mietbeginn, Name des Hauptmieters, die
  Anschrift bei neuem Haus, die Bezeichnung bei neuer Wohnung). Die
  Lesegüteprüfung aus ADR 0202 führt eine andere Liste
  (`PFLICHTFELDER_MIETVERHAELTNIS` in `components/leseguete.ts`, mit der
  Vorauszahlung und ohne Anschrift). Bei der eigenen Abrechnung gilt die Liste
  aus ADR 0216; eine Zeile hat eine Messung für Kostenart, Schlüssel und
  Betrag zusammen, an ihrem wörtlichen Text.
- 2026-09-30: Was ohne Blick eines Menschen nicht in einer Übernahme stehen
  darf, weil nur er es sagen kann: eine bestätigte Zusammenlegung, ein zweites
  Haus an einer belegten Anschrift, ein Auszug und die Antwort danach,
  mitbestätigte Erhöhungen, bei der eigenen Abrechnung eine gewählte Wohnung
  oder ein anderes Haus als das des Hochladens.
- 2026-09-30: Der Zuordnungsabgleich (Migration 0060) wird bei einer Übernahme
  ohne Blick nicht geschrieben. Er kennt keine Spalte `angesehen`, und eine
  Wahl, die niemand getroffen hat, stünde dort als bestätigt.
- 2026-09-30: Bei der eigenen Abrechnung führt der Wiedereinstieg mit einem
  ungeprüften Blatt in den Schritt „Umlage“, nicht auf die Karte: dort wird es
  nach ADR 0216 bestätigt. Beim Vertrag bleibt es bei Antwort 2.
- 2026-09-30: Nach der Durchsicht von #509 bestätigt die Umlage nur noch die
  Blätter, die die Anfrage als gesehen nennt (`gesehene_blaetter` in
  `PraxisUebernahmeeingabe`, die `beleg_id` aus `eckdaten`). Ohne die Liste
  wird keines bestätigt; bis dahin bestätigte sie jedes ungeprüfte Blatt des
  Hauses und Jahres, auch eines, das erst nach dem Öffnen dazugekommen war.
  Eine genannte Kennung, die dort nicht offen ist, wird übergangen und nicht
  abgelehnt: die Schnittmenge bestätigt nie mehr als genannt, und eine Absage
  ließe die Umlage scheitern, sobald ein Blatt inzwischen anderswo bestätigt
  ist. Heute bricht dadurch nichts, weil die Oberfläche eine eigene
  Abrechnung noch nicht ohne Blick übernimmt; schickt sie `angesehen: false`,
  muss sie die Liste mitschicken.
- 2026-09-30: Ebenfalls nach der Durchsicht von #509: ein Vertrag geht ohne
  Blick nur an das Haus und die Wohnung, die der Server selbst vorschlägt
  (`zuordnungAusBestand`, derselbe Vorschlag wie am Bildschirm); schlägt er
  keines vor, nur an ein neues. Und eine Bestätigung setzt den Haken nur, wo
  er noch fehlt, und schreibt den zweiten Feldabgleich nur dann: zwei
  gleichzeitige ergeben einen Abgleich und einen Vermerk, die zweite
  antwortet wie auf ein schon bestätigtes Dokument.
- 2026-10-06: **Eine Übernahme nach gezielten Rückfragen bleibt ungeprüft**
  (ADR 0297, Punkt 8): der Vermieter hat nur den gefragten Punkt gesehen.
  `ohneBlickVertrag` und die Übernahme der Abrechnung ohne Karte nehmen die
  Antworten an, wenn die Anfrage genau ihre Werte trägt; der Feldabgleich
  vergleicht weiter mit der Lesung.
- 2026-10-09: Für den Mietvertrag gelten Punkt 1 („`vom_nutzer_geprueft`
  bleibt dabei falsch“), Punkt 6 und Punkt 7 nicht mehr für neue Übernahmen
  (ADR 0329, Lasse am 2026-10-09 zu #934, Punkt 7, Weg a): ein Vertrag, den
  der Server ohne Blick annimmt, ist mit der Übernahme geprüft. Der Vermerk
  und der Abgleich mit `angesehen` falsch bleiben, ein zweiter Abgleich
  entsteht nicht. Verträge aus dem Bestand bleiben ungeprüft und werden wie
  hier beschrieben bestätigt. Eigene Abrechnung und Rechnung unverändert.

2026-10-10 Die Pflicht aus Punkt 3 ist scharf (Issue #617):
`ANGESEHEN_PFLICHT` steht auf `true`, und eine Übernahme ohne die Angabe
`angesehen` weist der Server mit `rumpf_ungueltig` ab. Vorher nachgesehen:
Die Oberfläche schickt sie an allen drei Stellen, am Prüfbildschirm des
Vertrags, an der Prüfung der eigenen Abrechnung und bei der Übernahme ohne
Blick in der Einrichtung (`vertragOhneBlick`); der Server selbst schickt sie
in `eingabeOhneKarte`. Die Datenbanktests schicken sie seither ebenfalls.

## Offene Punkte

- 2026-09-24: `SCHWELLE_KLAR` ist nicht gemessen. Gemessen wird, sobald genug
  Verträge vorliegen; eine Zahl dafür ist bewusst nicht festgelegt.
- 2026-09-24: Ob der Bereich Finanzen ein ungeprüftes Mietverhältnis ebenso
  zurückweist wie die Betriebskostenabrechnung, ist nicht entschieden.
- 2026-09-24: Gilt die Regel aus 0203 später auch für die eigene Abrechnung
  (0203, Offene Punkte), gilt diese Entscheidung dort entsprechend. Ihre
  Übernahme schreibt denselben Feldabgleich.
