---
id: 0311
titel: Nach dem Abschicken liest der Server die Blätter selbst, die einer Station bis zu vier gleichzeitig, versucht ein gescheitertes Lesen nach 30, 60 und 120 Sekunden noch einmal und nimmt Liegengebliebenes beim nächsten Abruf wieder auf; die Oberfläche zeigt nur noch den Fortschritt
status: ersetzt
datum: 2026-10-06
bereich: betrieb
betrifft:
  - lib/server/belege.ts
  - lib/server/dokument.ts
  - lib/server/zusammenfuegen.ts
  - lib/server/upload.ts
  - lib/server/ungelesen.ts
  - lib/server/modell.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/auslesen/route.ts
  - app/api/einrichtung/upload/abschluss/route.ts
  - app/api/einrichtung/upload/lesestand/route.ts
grundlage: []
verwandt: [0005, 0079, 0080, 0088, 0163, 0168, 0278, 0279, 0299, 0310]
ersetzt:
geprueft: entfaellt
---

## Kontext

Gelesen wird auf Anstoß (ADR 0079), und ein Blatt mit Station erst, wenn seine
Station abgeschickt ist (ADR 0080). Den Anstoß gibt heute der Browser, Blatt
für Blatt der Reihe nach (`components/lesevorgang.tsx`, ADR 0168). Daraus
folgen drei Dinge.

**Ist der Browser zu, wird nicht gelesen.** Was nicht gelesen war, bleibt
liegen, bis der Vermieter dieselbe Station noch einmal abschickt. Issue #311
wünscht seit dem 2026-09-22 einen Auftragsstand auf dem Server, damit die
Zusage „Sie können weitermachen, wir melden uns“ eine ist.

**Ein gescheitertes Lesen wird nicht von selbst wiederholt.** Der Lesedienst
wiederholt innerhalb eines Aufrufs bei 429, 5xx und Netzabbruch (#658). Ist
der Aufruf vorbei, versucht es niemand mehr. Wie das eine Station für immer
anhielt, steht in ADR 0310.

**Es dauert.** Ein Blatt braucht bis zu einer Minute; im Testlauf vom
2026-10-04 waren es 55 Sekunden für eine Abrechnung (ADR 0279). Ein Stapel von
zwanzig Fotos braucht der Reihe nach eine Viertelstunde und mehr.

Lasse am 2026-10-06: „wenn das bild hochgeladen ist sollte es eigentlich auf
dem server liegen und unabhängig davon ob der laptop oder so netz hat zum
auslesen geschickt werden“. Und zum gleichzeitigen Lesen: „Das warten auf das
lesen ist gerade schon ziemlich langweilig und zieht viel zeit, es wäre sehr
wertvoll, wenn wir das verkürzen könnten.“

Der Reihe nach wurde bisher gelesen, weil ein Blatt beim Lesen an das Dokument
davor angeschlossen wird (ADR 0088, `sucheAnschluss`). Das geht nur, wenn das
Blatt davor schon gelesen ist. Für Blätter mit Station entscheidet seit
ADR 0278 aber das Zusammenfügen nach dem letzten Blatt über den ganzen Stapel.
Was dabei mit einem anderen Fragebogen gelesen werden muss, liest das
Nachlesen nach (ADR 0278, Entscheidung 9).

## Entscheidung

1. **Der Anstoß bleibt, der Leser wechselt.** Angestoßen wird wie bisher:
   eine Station mit ihrem Abschicken (ADR 0080), ein Blatt ohne Station, wenn
   die Oberfläche es lesen lässt. Danach liest der **Server** selbst, nach
   seiner Antwort und ohne den Browser. Die Oberfläche fragt den Fortschritt
   ab, statt jedes Blatt selbst anzustoßen.
2. **Die Blätter einer Station werden gleichzeitig gelesen, bis zu vier auf
   einmal.** Vier ist ein Startwert, als benannte Größe an einer Stelle. Ein
   Blatt mit Station sucht beim Lesen keinen Anschluss mehr an das Blatt
   davor. Wie die Blätter zu Dokumenten gehören, entscheidet allein das
   Zusammenfügen nach dem letzten Blatt (ADR 0278). Blätter ohne Station
   werden wie bisher der Reihe nach gelesen und schließen beim Lesen an
   (ADR 0088), denn für sie gibt es kein Zusammenfügen.
3. **Ein gescheitertes Lesen versucht der Server selbst noch dreimal,** nach
   30, 60 und 120 Sekunden. Danach ist das Blatt endgültig gescheitert
   (ADR 0310). Solange er wartet, nennt der Lesestand für das Blatt den
   Zeitpunkt des nächsten Versuchs. Daraus wird der Satz für den Vermieter,
   etwa „Der Lesedienst ist gerade nicht erreichbar, wir versuchen es in einer
   Minute noch einmal“.
4. **Kein Blatt wird zweimal zugleich gelesen.** Der Server vermerkt am Blatt,
   seit wann er es liest. Ein zweiter Anstoß an einem Blatt, das gerade
   gelesen wird, liest nicht noch einmal, sondern wartet auf das Ergebnis und
   gibt es zurück. So bleibt auch die heutige Oberfläche richtig, die jedes
   Blatt selbst anstößt, bis sie umgestellt ist. Ein Vermerk, der älter ist,
   als ein Lesen samt Wiederholungen dauern kann, gilt als verwaist.
5. **Wiederaufnahme.** Bricht die Arbeit ab, etwa weil der Server neu startet
   oder der Rechner zugeklappt wird, liegt ein abgeschicktes Blatt ungelesen
   und ohne laufenden Vermerk da. Fragt die Oberfläche den Lesestand ab, nimmt
   der Server solche Blätter wieder auf, ebenso Blätter, deren nächster Versuch
   fällig ist. Ein nie gelesenes Blatt wird so gelesen und nicht aufgegeben.
6. **Nach dem letzten Blatt einer Station** folgen im selben Hintergrund
   einmal Zusammenfügen, Nachlesen und Übernahme, wie bisher nach dem Lesen
   des letzten Blattes. Das Nachlesen liest ebenfalls gleichzeitig.
7. **Der Lesestand sagt je Blatt**, ob es gelesen ist, gerade gelesen wird,
   auf einen weiteren Versuch wartet (mit Zeitpunkt), endgültig gescheitert
   ist oder noch nicht dran war, und je Station, ob sie fertig ist.

## Begründung

Das Bild liegt nach dem Hochladen auf dem Server. Ob danach gelesen wird, darf
nicht davon abhängen, ob ein Browserreiter offen bleibt. Erst damit wird die
Zusage aus #311 haltbar, und erst damit kann der Server das Wiederholen
übernehmen, das ADR 0310 braucht.

Gleichzeitig zu lesen ist jetzt billig zu haben. Die einzige Abhängigkeit von
der Reihenfolge war das Anschließen beim Lesen, und das trägt bei Blättern mit
Station nichts mehr, was das Zusammenfügen nicht ohnehin neu entscheidet. Vier
auf einmal machen aus einer Viertelstunde für zwanzig Fotos rund vier Minuten.

Der Preis: eine Folgeseite, etwa Seite 7 eines Mietvertrags, wird zunächst mit
dem Fragebogen ihrer eigenen Einordnung gelesen, nicht mit dem des Vertrags.
Das Nachlesen liest sie nach dem Zusammenfügen noch einmal, mit einem zweiten
Aufruf für den zweiten Durchgang. Das ist ein Aufruf mehr je Folgeseite, eine
Sache von Cent je Stapel, gegen eine Viertelstunde Warten.

Die Abstände sind kurz, weil es keinen Wecker gibt. Eine Pause von fünfzehn
Minuten bräuchte einen Zeitgeber außerhalb der Anfrage, und den gibt es nicht
(ADR 0005: keine Supabase-Funktionen jenseits Auth, Storage und RLS). Rund vier
Minuten passen in eine Arbeit nach der Antwort; die Lese-Route ist auf 300
Sekunden eingestellt (`maxDuration`).

## Verworfene Alternativen

**Im Browser wiederholen.** Zuerst vorgeschlagen und von Lasse verworfen:
dann hinge das Wiederholen wieder am offenen Reiter.

**Erst nur das Wiederholen auf dem Server, #311 später.** Lasse: „wieso
sollten wir 1 bauen wenn wir 311 lösen?“ Die Zwischenlösung wäre mit #311
wieder ausgebaut worden.

**Weiter der Reihe nach lesen, gleichzeitig später.** So vorgeschlagen, um das
Risiko klein zu halten. Lasse wollte die Wartezeit jetzt verkürzen, und das
Risiko, ein Anschluss beim Lesen in falscher Reihenfolge, gibt es bei Blättern
mit Station nach ADR 0278 nicht mehr.

**Alle Blätter einer Station auf einmal.** Der Lesedienst begrenzt die Zahl
der Anfragen. Bei zwanzig zugleich liefe ein großer Teil in Absagen und
Wartezeiten, die dann jeder Aufruf für sich abwartet.

**Ein eigener Dienst für die Warteschlange, Datenbankfunktionen oder ein
Zeitgeber beim Hoster.** Neue Abhängigkeit oder Supabase-Funktion jenseits
Auth, Storage und RLS (ADR 0005). Was hier gebraucht wird, trägt eine
Arbeit nach der Antwort mit Wiederaufnahme beim nächsten Abruf.

**Längere Abstände zwischen den Versuchen, etwa 1, 5 und 15 Minuten.** Ohne
Zeitgeber nicht zu halten, siehe Begründung.

## Folgen

2026-10-06: Der Vermerk aus Punkt 4 ist eine Spalte am Blatt, Migration 0098.
Eine neue Tabelle entsteht nicht, eine neue Regel deshalb auch nicht.

2026-10-06: Das Zusammenfügen läuft für eine im Hintergrund gelesene Station
nur noch aus dieser Arbeit. Ein Anstoß an einem einzelnen Blatt fügt dann
nicht zusätzlich zusammen. Sonst fügten zwei Wege zugleich dieselbe Station
zusammen.

2026-10-06: Die Oberfläche (Nico) stellt `components/lesevorgang.tsx` auf das
Abfragen des Lesestands um und zeigt wartende und gescheiterte Blätter. Bis
dahin bleibt sie nach Punkt 4 richtig. Schneller wird sie aber erst, wenn sie
nicht mehr auf jedes Blatt einzeln wartet.

2026-10-06: Gebaut in `lib/server/lesen.ts`, der Zustand je Blatt in
`lib/beleg/lesezustand.ts`. Ein Vermerk gilt nach 30 Minuten als verwaist
(`VERWAIST_NACH_MINUTEN`), länger, als eine ganze Reihe dauern kann (knapp
zwanzig Minuten im schlechtesten Fall). Freigegeben wird nur das eigene
Nehmen.

2026-10-06: Endet eine Reihe ohne Lesung, steht das am Blatt
(`lesen_aufgegeben_am`, ebenfalls Migration 0098), gleich woran sie
scheiterte. Die gescheiterten Lesungen allein reichten nicht: nur ein
Fehlschlag beim Lesedienst legt eine ab, eine nicht zu holende Datei nicht.
Gefunden in der Durchsicht vom 2026-10-06. Ein neuer Anstoß leert den
Vermerk und beginnt eine ganze neue Reihe.

2026-10-06: Ein Blatt ohne Station, dessen erster Versuch scheitert,
übernimmt am Ende seiner Reihe selbst (`nachDemLesenVermerkt`). Eine
Wiederaufnahme gibt es für Blätter ohne Station nicht; bricht ihre Reihe ab,
liest der nächste Anstoß.

2026-10-06: Welche Station gerade im Hintergrund gelesen wird, merkt sich der
Prozess im Speicher, je Konto und Station. Das trägt, solange die Anwendung
als ein Prozess läuft. In mehreren Instanzen könnte dieselbe Station
zweimal zugleich zusammengefügt werden; dann braucht es dafür einen Vermerk
in der Datenbank. Ein Blatt wird trotzdem nie zweimal zugleich gelesen
(`lesen_seit`).

2026-10-06: Die Wiederaufnahme hängt an zwei Abrufen, dem Lesestand und dem
Stand der Einrichtung (`GET /api/einrichtung/abschluss`), weil die Oberfläche
heute nur den zweiten abfragt. Je Konto sieht sie höchstens alle 15 Sekunden
nach.

2026-10-06: Die Lese-Route fügt nicht mehr zusammen. Ihre Antwort trägt
kein `zusammenfuegung` mehr und bei einem Blatt mit Station kein
`eigene_abrechnung`; die Oberfläche las beides nicht.

2026-10-06: Außerhalb einer Anfrage (Tests, Skripte) läuft keine Arbeit im
Hintergrund; sie wird dort nicht ersatzweise sofort erledigt. Sonst hielte
schon das Abschicken einer Station die Anfrage über alle Wiederholungen fest
(rote CI an #819, `tests/belegroute.test.ts`). Ein Blatt, dessen
Wiederholung niemand annimmt, wird freigegeben, und die Antwort sagt keinen
nächsten Versuch zu.

2026-10-09: Die Zahl der gleichzeitigen Leser bleibt bei vier. Gegen das
Kontingent des Kontos gehalten (Issue #944, Punkt 7): für das Lesen gilt dort
nur „Document OCR, 1.250 Seiten je Minute“, in der Region EU wie global. Die
zwei Absagen „Rate limit exceeded“ im Lauf vom 2026-10-08 erklärt das nicht.
Solange der Server ein gescheitertes Blatt noch selbst liest, nennt die
Belegliste es nicht mehr gescheitert, sondern wie ungelesen, mit dem
nächsten Versuch (`naechster_versuch` am Beleg).

2026-10-14: Ersetzt durch ADR 0362. Geändert sind Punkt 2 (auch Blätter ohne
Station werden gleichzeitig gelesen und schließen beim Lesen nicht an) und
Punkt 3 (nach einer Zeitüberschreitung nur ein weiterer Versuch, ADR 0361).
Die Folge „Eine Wiederaufnahme gibt es für Blätter ohne Station nicht“ gilt
nicht mehr: ADR 0362, Punkt 8.

2026-10-26: Für einen Ausfall des Lesedienstes geändert durch ADR 0420: keine
Wiederholung nach 30, 60 und 120 Sekunden (Punkt 3), keine Wiederaufnahme beim
Abruf (Punkt 5). Punkt 4 gilt nur noch für einen Versuch, der gerade läuft:
wartet eine Reihe auf ihren nächsten Versuch, antwortet ein zweiter Anstoß
sofort mit dem Zeitpunkt, statt bis zu 240 Sekunden zu warten.

## Offene Punkte

- 2026-10-06: Wie lange ein Hoster eine Arbeit nach der Antwort laufen lässt,
  ist nicht nachgesehen. Auf dem Rechner, unter `next dev`, gibt es keine
  Grenze. Wo die App künftig läuft, ist offen (ADR 0299). Ein großer Stapel
  bräuchte dort, dass der Server sich für den Rest selbst wieder anstößt oder
  die Wiederaufnahme aus Punkt 5 beim nächsten Abruf weitermacht.
- 2026-10-06: Wie viele gleichzeitige Anfragen der Tarif beim Lesedienst
  zulässt, ist nicht nachgesehen. Die vier sind geschätzt, und die Absagen bei
  zu vielen Anfragen (429) sind am Protokoll zu messen.
- 2026-10-06: Ob Wiederaufnahme und nächster Versuch auch ohne einen Abruf der
  Oberfläche fällig werden sollen, hängt am Hoster (siehe oben).
