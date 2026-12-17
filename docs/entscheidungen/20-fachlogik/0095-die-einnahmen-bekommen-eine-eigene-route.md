---
id: 0095
titel: Die Einnahmen des Zeitraums bekommen eine eigene Route an der Abrechnung
status: entschieden
datum: 2026-09-13
bereich: fachlogik
betrifft:
  - lib/server/einnahmen.ts
  - lib/server/abrechnung.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
  - app/api/abrechnungen/[id]/einnahmen/route.ts
  - tests/einnahmen.test.ts
  - app/anbindung/http.ts
  - app/anbindung/index.ts
grundlage: []
verwandt: [0002, 0010, 0045, 0050, 0054, 0061, 0066, 0068, 0070, 0077, 0093]
geprueft: nein

---

## Kontext

ADR 0077 hat entschieden, dass der Vermieter am Ende des Laufs bestätigt,
seine Mieteinnahmen wie erwartet erhalten zu haben — und dass die Zahl davor
stehen muss, weil es sonst eine Bestätigungsabfrage wäre und Regel 8 genau die
verbietet. Migration 0030 hat die beiden Spalten dafür angelegt:
`einnahmen_bestaetigt_am` und `einnahmen_bestaetigt_soll_cent`, mit einer
Prüfregel, die beide zusammen oder keines verlangt.

ADR 0093 hat die Ansicht gebaut: der Abschnitt „Einnahmen im Zeitraum" im
Schritt Abschluss, je Mietverhältnis Kaltmiete und beide Vorauszahlungen
anteilig über die Stufen, die Summe, der Haken, und der Hinweis „Bestätigung
überholt", wenn sich seither eine Stufe geändert hat. Gebaut wurde sie gegen
den Mock, in einer Form, die im Issue vorgeschlagen war.

**Die Route fehlte.** Der Text von Issue #47 sagt „Die Route dazu gibt es noch
nicht"; ein Kommentar desselben Autors verweist dagegen auf
`GET`/`PUT /api/objekte/[id]/zahlungen/[jahr]` und sagt, serverseitig sei alles
da. Beides zusammen geht nicht: `Zahlungsmietverhaeltnis.soll_cent` ist „die
Vorauszahlung laut Vertrag für den Zeitraum" und kennt die Kaltmiete nicht, und
die zwei Spalten aus Migration 0030 bedient keine Route — sie kommen im ganzen
Baum nur in `lib/database.types.ts` vor. Die Bestätigung blieb deshalb im
Browserspeicher: ein anderes Gerät, ein geleerter Speicher, und sie war weg.

Entscheidung des Projektinhabers vom 2026-09-13: fertig bauen, einschließlich
der Serverseite.

## Entscheidung

**Eine eigene Route, `GET`/`PUT /api/abrechnungen/[id]/einnahmen`**, und nicht
ein zweiter Zweck an `zahlungen`.

**Sie hängt an der Abrechnung, nicht an Objekt und Jahr** — anders als Prüfung
und Zahlungen, die vor dem Rechnen kommen. Die zwei Spalten stehen an
`abrechnung`, und diese Zeile entsteht erst beim Festhalten (ADR 0054). Ohne
gerechneten Stand gibt es nichts zu bestätigen.

**Gerechnet wird im Kern.** `lib/server/einnahmen.ts` liest Zeilen, formt sie
in die Kerntypen und ruft `sollEinnahmenImZeitraum`. Die einzige Rechnung der
Datei ist die Summe der Zeilen in ganzen Cent. Eine zweite Fassung derselben
Kalenderarithmetik liefe auseinander, und die schlechtere merkt niemand
(ADR 0050).

**Der Server nennt die Summe, die Oberfläche addiert nicht** (ADR 0045). Und
beim Bestätigen wird genau diese Summe in die Spalte geschrieben — sonst stünde
dort eine andere Zahl als die, die der Vermieter gesehen hat, und die zweite
Spalte aus Migration 0030 hätte ihren Zweck verloren.

**Das Urteil „überholt" fällt die Oberfläche.** Der Server legt beide Zahlen
nebeneinander: `soll_cent`, wie es heute steht, und `bestaetigt_soll_cent`, wie
es beim Abhaken stand. Er sagt nicht, was das bedeutet — dieselbe Trennung wie
bei der Schwelle für „am Blatt nachsehen" (ADR 0091): der Server liefert
Zahlen, das Urteil gehört dorthin, wo der Satz steht.

**Kein Zustandsverbot.** Der Haken geht auch an einer freigegebenen Abrechnung.
Er gehört nicht zu dem Stand, den ADR 0054 einfriert: er ist eine Aussage über
eingegangenes Geld, und die fällt der Natur nach **nach** dem Versand. Der
Auslöser aus Migration 0015 sieht es genauso — er nennt `ergebnis_snapshot`,
`zeitraum_von`, `zeitraum_bis` und `objekt_id`, und diese zwei Spalten sind
nicht darunter.

**Zurück kommt, was gespeichert wurde.** Nach dem Schreiben wird die Zeile
gelesen und ihr Inhalt geantwortet, nicht der geschickte Wert. Postgres
schreibt den Zeitstempel in seiner eigenen Schreibweise (`+00:00` statt `Z`);
gäbe die Antwort die eigene zurück, stünde derselbe Augenblick je nach Aufruf
verschieden da.

**Die Zeile trägt Wohnung und Hauptmieter als Beschriftung**, nie eine Kennung.
`sollEinnahmenImZeitraum` übernimmt `bezeichnung` aus der Eingabe, und
`ladeUndRechne` setzt dort die uuid — was ungeprüft am Bildschirm stünde.

**Zwei Vermerke im Protokoll**, `abrechnung.einnahmen_bestaetigt` und
`…_zurueckgenommen`, mit dem genannten Sollbetrag in den Einzelheiten. Eine
eigene Handlung neben `abrechnung.zahlung_gesetzt`: dort trägt der Vermieter
eine Summe je Mietverhältnis ein, hier gibt er eine Aussage über den ganzen
Zeitraum ab.

## Begründung

Eine eigene Route statt eines zweiten Zwecks an `zahlungen`, weil es zwei
verschiedene Fragen sind. Dort steht die **Vorauszahlung** je Mietverhältnis
gegen den eingetragenen Eingang; hier steht, was im Zeitraum insgesamt
hereinkommen sollte — Kaltmiete **und** beide Vorauszahlungen, anteilig über
die Stufen. Die Kaltmiete geht in keine Betriebskostenabrechnung ein; sie
gehört allein in diesen Abgleich. Und die Spalten hängen an `abrechnung`, die
Zahlungsroute an Objekt und Jahr — eine Route für beides müsste die Kennung
zweimal deuten.

Die Summe vom Server, weil die Oberfläche nie rechnet (ADR 0045) und weil das,
was in die Spalte geht, dasselbe sein muss wie das, was auf dem Bildschirm
stand. Ließe die Oberfläche addieren, wären es zwei Rechnungen, die
übereinstimmen müssten — und die zweite Spalte aus Migration 0030 gäbe es
genau deshalb, weil niemand sich darauf verlassen soll.

Kein Zustandsverbot, weil die Sperre den wirklichen Ablauf träfe: Abschluss ist
der letzte Schritt, und die Abrechnung ist dort in aller Regel schon `geprueft`
oder `versendet`. Ein Verbot hieße, dass der Vermieter seine Einnahmen nie
bestätigen kann.

Der Fehler wird weitergegeben und nicht verpackt: weist der Kern ein
Mietverhältnis ohne hinterlegte Vorauszahlung ab, geht sein Satz als
`nicht_rechenbar` hinaus. Ein `serverfehler` würde behaupten, etwas sei kaputt,
wo etwas fehlt.

## Verworfene Alternativen

**`zahlungen` um die Kaltmiete erweitern.** Machte aus einer Frage zwei an
einem Ort, und die zwei Spalten aus Migration 0030 blieben trotzdem unbedient —
sie hängen an `abrechnung` und nicht an Objekt und Jahr.

**Die Summe in der Oberfläche addieren.** Verstößt gegen ADR 0045 und macht
aus einer Zahl zwei, die auseinanderlaufen können.

**Nur einen Zeitstempel schreiben, ohne den Betrag.** Migration 0030 verbietet
es mit einer Prüfregel, und aus gutem Grund: eine Bestätigung ohne das, was
bestätigt wurde, sagt nichts.

**Den Haken nur im Entwurf zulassen**, wie `gibErgebnisFrei` es für die
Freigabe je Mietverhältnis tut. Dort geht es um das Ergebnis, das dem Mieter
zugeht; hier um Geld, das danach eingeht.

**Eine überholte Bestätigung selbst zurücknehmen.** Der Server weiß, dass die
Zahl sich geändert hat, und könnte den Haken löschen. Er tut es nicht: eine
Aussage des Vermieters wird nicht von der Software widerrufen. Sie wird als
überholt gezeigt, und er entscheidet.

## Folgen

2026-09-13: `lib/server/einnahmen.ts` ist neu, dazu die Route und
`tests/einnahmen.test.ts` mit neun Fällen — darunter die anteilige Erhöhung zum
1. Juli, die fehlende Mietstufe als *unbekannt*, das Überholtwerden und zwei
Fälle Mandantentrennung.

2026-09-13: `lib/vertrag.ts` trägt `Solleinnahme`, `Einnahmenansicht`,
`Einnahmenantwort` und `Einnahmenbestaetigung`; `ZUGANG` bekommt
`einnahmenLesen` und `einnahmenBestaetigen`. `Solleinnahme` ist per
`SolleinnahmeWieImKern` gegen `SollEinnahmen` des Rechenkerns gehalten — läuft
eines der beiden weg, wird es rot.

2026-09-13: `cent()` ist aus `lib/server/abrechnung.ts` ausgeführt. Die Wache
zu Regel 1 steht damit weiter an einer Stelle.

2026-09-13: `lib/server/protokoll.ts` kennt zwei Handlungen mehr.

2026-09-13: In der Oberfläche gehen `abrechnungEinnahmenLaden` und
`…Bestaetigen` über `pfad(ZUGANG…)` und stehen in `ANGEBUNDEN`. Der Abschnitt
aus ADR 0093 arbeitet damit gegen den Server; am Bildschirm ändert sich nichts.

2026-09-13: Ein NUL-Byte in `app/anbindung/mock.ts` ist weg. Es stammte aus
einer Zeichenklasse, in der statt eines Leerzeichens ein rohes NUL stand
(PR #81), und machte die Datei für `grep` und `git` zu einer Binärdatei — eine
Suche darin blieb still, ohne zu sagen, warum.

## Offene Punkte

2026-09-13: **Der Ist-Wert fehlt weiter.** Was tatsächlich eingegangen ist,
weiß das System ohne Bankanbindung nicht (ADR 0061). Der Haken ist die Aussage
des Vermieters, keine Messung — und bleibt es, bis `kontoumsatz` einen Weg zur
Miete hat.

2026-09-13: **Eine Mietanpassung wird noch nicht übernommen.** Der
Prüfbildschirm zeigt ein Erhöhungsschreiben, kann daraus aber keine Stufe
machen; dafür fehlt ein Vorschlags-Endpunkt nach dem Muster von
`vertragsvorschlag` (in Issue #47 bestellt). Bis dahin trägt der Vermieter die
Stufe im Schritt „Mieter" ein, und erst danach stimmt die Zahl vor dem Haken.

2026-09-13: **Die Bestätigung hängt am festgehaltenen Stand, nicht am
Zeitraum.** Wird ein Entwurf ersetzt und neu gerechnet, entsteht eine neue
Zeile in `abrechnung` — und die Bestätigung des alten Standes geht mit ihm.
Das ist folgerichtig (bestätigt wurde eine bestimmte Zahl), fällt dem Vermieter
aber nicht auf. Zu prüfen, wenn es das Ersetzen in der Oberfläche gibt.

2026-09-15: **Das Ende einer Stufe wird verworfen.** `kaltmiete_zeitraum` und
`vorauszahlung_zeitraum` führen beide ein `gueltig_bis` (Migrationen 0028 und
0010). Gelesen wird nur `gueltig_ab`: Der Kerntyp `Betragsstufe` kennt kein
Ende, und `lib/server/einnahmen.ts` reicht entsprechend keines weiter. Eine
Lücke zwischen zwei Stufen füllt `betragImZeitraum` deshalb mit dem vorherigen
Betrag weiter, statt sie als unbekannt zu behandeln — die Ausschlussregel der
beiden Tabellen verbietet Überlappungen, nicht Lücken.

Der Fall ist heute eng: Das Ende des Mietverhältnisses schneidet der Kern
selbst zu, betroffen ist allein eine Lücke **innerhalb** eines laufenden
Mietverhältnisses. Eine lückenlose Kette, wie sie beim Eintragen einer
Erhöhung entsteht, ist harmlos. Gefährlich wird erst die abgeschlossene Stufe
ohne Nachfolger — etwa wenn eine Erhöhung angelegt und später wieder gelöscht
wird. Dann steht vor dem Haken eine zu hohe Zahl, und nichts sagt es.

Vorbestehend und nicht mit dieser Entscheidung entstanden: `ladeUndRechne`
verwirft `gueltig_bis` seit jeher genauso, der Umlageweg trägt denselben Punkt.
Zu lösen wäre es dort, wo es herkommt — im Kerntyp —, und das ist eine eigene
Entscheidung.

2026-09-15: **Zwei Wünsche aus der Durchsicht von PR #99.** #102: Weist der
Kern ein Mietverhältnis ohne Vorauszahlung ab, geht sein Satz samt uuid bis auf
den Bildschirm, und die ganze Ansicht fällt mit aus. #103: Der Haken lässt sich
über einer Summe setzen, in der die Kaltmiete fehlt; wird die Stufe später
nachgetragen, heißt das auf dem Bildschirm „Bestätigung überholt, seitdem hat
sich eine Stufe geändert" — was dann nicht stimmt. Beides betrifft die
Ausführung, nicht die Entscheidung.
