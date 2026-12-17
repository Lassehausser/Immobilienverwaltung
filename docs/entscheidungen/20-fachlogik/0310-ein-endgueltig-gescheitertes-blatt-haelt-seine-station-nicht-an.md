---
id: 0310
titel: Ein Blatt, dessen Lesen auch nach allen Wiederholungen gescheitert ist, hält seine Station nicht mehr an; der Rest wird zusammengefügt und übernommen, und das Blatt bleibt als offener Punkt für sich stehen
status: entschieden
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/server/upload.ts
  - lib/server/zusammenfuegen.ts
  - lib/server/station.ts
  - lib/server/ungelesen.ts
  - lib/server/profil.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/auslesen/route.ts
  - app/api/einrichtung/upload/lesestand/route.ts
grundlage: []
verwandt: [0079, 0088, 0278, 0279, 0297, 0302, 0311]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0278 wird eine Station erst zusammengefügt, wenn jedes ihrer Blätter
gelesen ist. Seit ADR 0279 wird eine sicher gelesene eigene Abrechnung erst
übernommen, wenn ihre Station fertig ist, und seit ADR 0297 wird an einem
Mietvertrag oder einer Abrechnung erst gefragt, wenn ihre Station fertig ist.
„Fertig“ heißt dort: kein Blatt ungelesen, keines gescheitert, alles
zusammengefügt und nachgelesen.

ADR 0278, Entscheidung 1, sagt dazu: „ein gescheitertes Lesen ist nicht
fertig, es wird wiederholt“. Wiederholt hat es aber niemand von selbst. Die
Oberfläche liest ein gescheitertes Blatt erst, wenn der Vermieter dieselbe
Station noch einmal abschickt. Ein einziges Foto, das der Lesedienst nicht
lesen konnte, hielt damit die ganze Station für immer an: nichts wurde
zusammengefügt, nichts von selbst übernommen, und seit ADR 0297 kam an keinem
Dokument der Station eine Rückfrage. Gesehen hat der Vermieter davon nichts
(Issue #686, nachgestellt in der Prüfung der Einreichung zu #656).

Die Lesefrist aus ADR 0279, Punkt 6, half dabei nicht. Sie gilt nur dem Warten
der Einrichtung, nicht dem Zusammenfügen und der Übernahme.

Am 2026-10-06 hat Lasse über drei Varianten entschieden: sofort ohne das Blatt
weiter (A), erst nach einer Wartezeit ohne es weiter (B), oder der Vermieter
entscheidet je Fall (C). Er wählte A. Auf die Frage nach den nie gelesenen
Blättern antwortete er: „kann mans bei denen nicht einfach nochmal versuchen“,
und auf den Vorschlag, im Browser zu wiederholen: „wenn das bild hochgeladen
ist sollte es eigentlich auf dem server liegen und unabhängig davon ob der
laptop oder so netz hat zum auslesen geschickt werden“. Daraus wurde ADR 0311:
der Server liest selbst und wiederholt selbst. Damit hat die Wartezeit aus B
einen Inhalt, und diese Entscheidung verbindet beides.

## Entscheidung

1. **Endgültig gescheitert** ist ein Blatt, dessen Lesen beim ersten Versuch
   und bei jeder Wiederholung aus ADR 0311 gescheitert ist. Gescheitert heißt
   wie bisher: der Lesedienst hat kein Ergebnis geliefert. Ein Blatt, das als
   nicht in Frage kommend abgelehnt wurde, ist gelesen und nicht gescheitert.
2. **Solange für ein Blatt noch ein Versuch aussteht oder es noch nicht
   gelesen ist, wartet die Station.** Nichts wird zusammengefügt, nichts
   übernommen, nicht gefragt. Eine kurze Störung des Lesedienstes zerlegt so
   kein Dokument.
3. **Ein endgültig gescheitertes Blatt hält die Station nicht an.** Sie ist
   fertig, sobald alle anderen Blätter gelesen, zusammengefügt und nachgelesen
   sind. Zusammengefügt wird ohne das Blatt. Es bekommt keinen Vermerk
   `zusammengefuegt` und bleibt ein Dokument für sich.
4. **Übernommen und gefragt wird an den übrigen Dokumenten, als wäre das
   Blatt nicht da**: der Mietvertrag ohne Prüfseite (ADR 0206), die eigene
   Abrechnung (ADR 0279), die gezielten Rückfragen (ADR 0297). Fehlt einem
   Dokument dadurch eine Angabe, fangen Rückfragen oder Prüfseite sie ab. Das
   gescheiterte Blatt selbst wird nie übernommen.
5. **Das Blatt ist ein offener Punkt.** Der Server nennt je Station die
   endgültig gescheiterten Blätter. Die Oberfläche zeigt sie mit „Noch einmal
   lesen“ und „Entfernen“. „Noch einmal lesen“ beginnt dieselbe Reihe von
   Versuchen wie das erste Lesen.
6. **Gelingt ein späterer Versuch,** ist das Blatt ein eigenes Dokument. Mit
   anderen Nachzüglern derselben Station wird es zusammengefügt, wie ADR 0278
   ein unterbrochenes Zusammenfügen fortsetzt. An ein schon zusammengefügtes
   Dokument hängt es sich nicht von selbst. Gehört es dazu, verbindet der
   Vermieter beide von Hand (ADR 0302).
7. **Ein nie gelesenes Blatt ist nicht gescheitert.** Es wird gelesen, nicht
   aufgegeben (ADR 0311, Wiederaufnahme). Bis dahin wartet die Station
   darauf. Die Lesefrist aus ADR 0279, Punkt 6, bleibt, was sie ist: eine
   Grenze für das Warten der Einrichtung.

Für ADR 0278, Entscheidung 1, heißt das: „ein gescheitertes Lesen ist nicht
fertig, es wird wiederholt“ gilt bis zum letzten Versuch. Danach gilt das
Blatt für das Zusammenfügen als erledigt.

## Begründung

Wie ein Postkorb, in dem ein Brief nicht zustellbar ist: die Post versucht es
noch einige Male, und erst dann trägt sie den Rest aus und schickt den einen
Brief mit einem Vermerk zurück. Der Korb bleibt nicht für immer stehen, und
ein kurzer Aussetzer kostet keinen Brief seinen Platz.

Der Nachteil von A, dass ein Blatt, das zwei Minuten später lesbar gewesen
wäre, allein dasteht, entsteht damit nur noch bei einem Blatt, das wirklich
nicht zu lesen ist. Dort ist er hinzunehmen: verloren geht nichts, die Datei
liegt, und Verbinden von Hand gibt es seit ADR 0302.

Ein Dokument, dem eine Seite fehlt, wird nicht still falsch übernommen. Was die
Übernahme ohne Prüfseite trägt, steht in ADR 0206 und ADR 0279 und ist an den
gelesenen Werten festgemacht. Fehlt ein Wert, hält sie an, und ADR 0297 fragt
danach.

## Verworfene Alternativen

**Sofort ohne das Blatt weiter, ohne Wiederholung (A allein).** Lasses erste
Wahl, bevor die Wiederholung auf dem Server dazukam. Ein kurzer Netzabbruch
hätte eine Seite für immer von ihrem Dokument getrennt.

**Eine Frist ohne Wiederholung (B allein).** In der Frist hätte niemand das
Blatt noch einmal gelesen. Gewartet worden wäre auf nichts, und nach der Frist
hätte erst noch etwas das Zusammenfügen anstoßen müssen.

**Der Vermieter entscheidet je Fall (C).** Ein Klick für etwas, das die
Anwendung selbst entscheiden kann, und bis die Oberfläche ihn anbietet, hinge
die Station wie bisher.

**Ein endgültig gescheitertes Blatt als zusammengefügt vermerken.** Scheitern
bei einem Ausfall des Lesedienstes alle Blätter, wären sie alle vermerkt, und
gelesen würde danach jedes für sich bleiben. Ein Ausfall hätte jeden Vertrag in
Einzelseiten zerlegt.

**Ein nie gelesenes Blatt nach einer Frist wie ein gescheitertes behandeln.**
Es ist lesbar, nur noch nicht gelesen. Es aufzugeben hieße, eine Seite ohne
Not von ihrem Dokument zu trennen.

## Folgen

2026-10-06: Wann eine Station fertig ist, steht heute an drei Stellen:
`ladeLesestand` (lib/server/upload.ts), die Bedingung beim Einsammeln in
`fuegeZusammen` (lib/server/zusammenfuegen.ts) und `stationsstand`
(lib/server/station.ts) über `ungeleseneBlaetter`. Alle drei zählen ein
endgültig gescheitertes Blatt als erledigt. Ob es endgültig ist, folgt aus
seinen Leseversuchen in `beleg_extraktion`. Für diese Regel braucht es keine
Migration.

2026-10-06: Der Einrichtungsstand meldet die gescheiterten Blätter der
Abrechnung schon heute als offenen Punkt (`abrechnung_nicht_gelesen`). Für die
übrigen Stationen nennt sie der Lesestand.

2026-10-06: Dazu ein Verhaltenstest von Lesen über Zusammenfügen bis zur
Übernahme. Bisher prüfen die Tests die Reihenfolge nur am Quelltext (#686).

2026-10-06: Gebaut. Der Zustand eines Blattes steht an einer Stelle,
`lesezustand` in `lib/beleg/lesezustand.ts`; ihn fragen das Zusammenfügen,
`ladeLesestand` und `lesestandDerStation`. Der Lesestand nennt je Station
`nicht_lesbar` (die endgültig gescheiterten Blätter) und `offene_blaetter`
mit Zustand und nächstem Versuch.

2026-10-06: Was als gescheiterter Versuch zählt, ist beim Bau weiter
geworden als Punkt 1 sagt: jeder Versuch, der keine Lesung gebracht hat,
gleich woran -- der Lesedienst, eine Datei, die nicht zu holen war, ein
Fehler der Datenbank. Sonst wäre ein Blatt, dessen Datei dauerhaft nicht zu
holen ist, nie endgültig gescheitert und hätte die Station wieder für immer
angehalten (Durchsicht vom 2026-10-06). Festgehalten wird es am Blatt
(`lesen_aufgegeben_am`, Migration 0098, ADR 0311 Folgen).

- 2026-10-26: **Ein Ausfall des Lesedienstes ist sofort endgültig gescheitert**
  (ADR 0420, Issue #1321): 401, 402, 403 oder kein Schlüssel beenden die Reihe
  mit dem ersten Versuch, und das Blatt hält seine Station nicht an. Statt des
  Rats „noch einmal lesen oder entfernen“ steht der Satz
  `lesedienst_ausgefallen`. Das Blatt bleibt ein offener Punkt wie jedes
  aufgegebene.

## Offene Punkte

- 2026-10-06: Wie oft ein so übernommenes Dokument später doch eine Seite von
  Hand verbunden bekommt, ist nicht gemessen. Wird es häufig, ist die Grenze
  aus Punkt 3 zu eng.
