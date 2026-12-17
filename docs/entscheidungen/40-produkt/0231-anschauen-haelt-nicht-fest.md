---
id: 0231
titel: Anschauen einer Abrechnung rechnet einmal und schreibt nichts; festgehalten wird mit der ersten Handlung, und nur an den Zahlen, die der Vermieter gesehen hat
status: entschieden
datum: 2026-09-30
bereich: produkt
betrifft:
  - lib/server/schnappschuss.ts
  - lib/server/fingerabdruck.ts
  - lib/server/einnahmen.ts
  - lib/vertrag.ts
  - app/api/objekte/[id]/abrechnung/[jahr]/route.ts
  - app/api/abrechnungen/
  - app/anbindung/http.ts
grundlage: []
verwandt: [0002, 0047, 0066, 0068, 0077, 0095, 0205]
ersetzt:
geprueft: entfaellt
---

## Kontext

Öffnet der Vermieter bei einer Betriebskostenabrechnung die Schritte
„Bestätigen“ oder „Abschluss“, ruft die Anbindung (`abrechnungRechnen` in
`app/anbindung/http.ts`) erst das Rechnen (`GET /api/objekte/[id]/abrechnung/[jahr]`)
und danach das Festhalten (`POST /api/abrechnungen`). Das Festhalten rechnet ein
zweites Mal und schreibt einen Stand. Nach jedem Haken läuft dasselbe noch
einmal. Jedes Festhalten steht im Protokoll, auch wenn der Entwurf mit gleichem
Ergebnis stehen blieb (ADR 0205).

Das hat drei Folgen: die Seiten rechnen doppelt und öffnen langsamer, das
Protokoll ist voll von Einträgen, hinter denen keine Handlung steht, und
Anschauen verändert die Datenbank.

ADR 0205 hat den Verlust der Haken beim Festhalten behoben: ein Entwurf mit
gleichem Ergebnis bleibt stehen. Sie hat es ausdrücklich erlaubt, beim Öffnen
festzuhalten: „Die Seiten dürfen weiter so oft festhalten, wie sie wollen.“
Ihr Grundsatz lautet: „Die Freigabe gilt einem Ergebnis, nicht einem
Datensatz.“

Lasse hat am 2026-09-30 aus drei Wegen gewählt: (a) beim Öffnen einmal rechnen
und weiter festhalten, (b) beim Öffnen einmal rechnen und nichts schreiben,
festgehalten wird mit der ersten Handlung, (c) so lassen. Er hat (b) gewählt.
Die Bedingung, dass jede Handlung den Fingerabdruck des gesehenen Ergebnisses
mitschickt, folgt aus dem Grundsatz von ADR 0205 und ist ihm zur Bestätigung
vorgelegt.

## Entscheidung

**Anschauen schreibt nicht.** Das Rechnen für die Schritte „Bestätigen“ und
„Abschluss“ rechnet einmal und legt keinen Stand an, ersetzt keinen und
vermerkt nichts. Seine Antwort nennt zusätzlich den **Fingerabdruck** des
Ergebnisses, die Haken eines gespeicherten Standes **mit gleichem Ergebnis**
(nur gelesen) und ob ein Entwurf mit **anderem** Ergebnis dasteht, dessen Haken
nicht mehr gelten.

**Die erste Handlung hält fest.** Ein Stand entsteht, wenn der Vermieter etwas
tut: ein Ergebnis abhaken, die Einnahmen bestätigen, die Abrechnung freigeben.
Nicht vorher.

**Jede Handlung nennt den Fingerabdruck.** Der Server rechnet beim Handeln neu
und vergleicht. Stimmt der Abdruck, hält er den Stand fest (nach ADR 0205: ein
Entwurf mit gleichem Ergebnis bleibt samt Haken stehen) und führt die Handlung
daran aus. Stimmt er nicht, lehnt er mit der eigenen Absage `stand_geaendert`
ab: „Die Zahlen haben sich seit dem Öffnen geändert.“ Gesetzt und gespeichert
wird dann nichts.

**Gleich heißt, was ADR 0205 gleich nennt:** dasselbe Ergebnis und dieselbe
Fassung des Rechenkerns, verglichen nach dem Inhalt und nicht nach der
Schreibweise.

**Im Protokoll steht nur, was getan wurde.** Die Handlung selbst, und das
Festhalten nur, wenn dabei wirklich ein neuer Entwurf geschrieben wurde.

**Übergang.** Eine Handlung ohne Fingerabdruck wirkt wie bisher an dem
gespeicherten Stand, den sie nennt, und das Festhalten beim Öffnen bleibt
möglich, bis die Anbindung umgestellt ist. Danach wird der Weg ohne
Fingerabdruck abgeschaltet.

## Begründung

**Die Freigabe gilt einem Ergebnis (ADR 0205), also muss die Handlung sagen,
welchem.** Hält der Server erst beim Handeln fest, rechnet er in diesem Moment
neu. Ohne Vergleich stünde der Haken an dem Ergebnis, das jetzt herauskommt,
und nicht an dem, das der Vermieter vor sich hatte. Hat sich dazwischen ein
Beleg, eine Mietstufe oder ein Schlüssel geändert, wäre das ein Haken an
Zahlen, die niemand gesehen hat. Der Fingerabdruck schließt genau das aus,
ohne den Stand beim Anschauen zu schreiben.

**Anschauen ist keine Handlung.** Regel 8 verlangt, dass der Übergang zu
`geprueft` eine Nutzerhandlung ist. Ein Stand, der beim Öffnen einer Seite
entsteht, ist keine; er ist Nebenwirkung. Ein Protokoll, in dem jedes Öffnen
steht, verdeckt die Einträge, auf die es ankommt (ADR 0068: Handlungen, nicht
Zeilenänderungen).

**Einmal rechnen statt zweimal.** Das Festhalten beim Öffnen hat dasselbe
Ergebnis ein zweites Mal gerechnet, nur um es zu speichern.

**Die Kennung des Standes wird für eine Handlung nicht mehr gebraucht.** Die
Seiten führen einen Entwurf als `objekt:jahr`; mit Fingerabdruck nimmt der
Server diese Form an, statt dass die Anbindung vorher festhalten muss, um an
eine Kennung zu kommen.

## Verworfene Alternativen

**(a) Einmal rechnen und beim Öffnen weiter festhalten.** Spart das doppelte
Rechnen, lässt aber das Schreiben beim Anschauen und die Protokolleinträge ohne
Handlung stehen. Gerade die will der Vermieter nicht sehen.

**(c) So lassen.** Doppeltes Rechnen bei jedem Öffnen und nach jedem Haken, und
ein Protokoll, das aufzählt, wie oft jemand hingesehen hat.

**Handeln ohne Fingerabdruck, der Server hält einfach beim Handeln fest.** Am
einfachsten für die Anbindung, aber es setzt den Haken an das Ergebnis, das
beim Handeln herauskommt. Ändert sich zwischen Anschauen und Haken etwas,
bestätigt der Vermieter Zahlen, die er nicht gesehen hat. Das widerspricht
ADR 0205 an der Stelle, an der sie begründet ist.

**Den Fingerabdruck in einer eigenen Spalte speichern.** Bräuchte eine
Migration für etwas, das sich aus `ergebnis_snapshot` und `engine_version`
jederzeit neu bilden lässt. Aus demselben Grund hat ADR 0205 den Hash in einer
Spalte verworfen.

## Folgen

2026-09-30: **Serverhälfte gebaut**, rückwärtsverträglich. Das Rechnen
antwortet mit `Rechenansicht` (`fingerabdruck`, `freigegeben`,
`entwurf_abweichend`, `festgehalten`) und schreibt nichts. Das Abhaken eines
Ergebnisses, die Freigabe und das Bestätigen der Einnahmen nehmen einen
freiwilligen `fingerabdruck`; mit ihm darf `[id]` auch `objekt:jahr` sein, und
der Server hält selbst fest (`standFuerHandlung` in
`lib/server/schnappschuss.ts`). Die Einnahmen lassen sich über `objekt:jahr`
auch ohne gespeicherten Stand lesen und sind dann nicht bestätigt.
`POST /api/abrechnungen` nimmt den Abdruck ebenfalls an und vermerkt nur noch,
wenn ein neuer Entwurf entstanden ist. Die neue Absage `stand_geaendert`
antwortet mit 409.

2026-09-30: **Die Anbindung ist nicht umgestellt.** Sie hält beim Öffnen
weiter fest und schickt keinen Fingerabdruck. Solange das so ist, gilt der
Übergang, und die Seiten verhalten sich wie vorher, nur mit weniger
Protokolleinträgen.

2026-09-30: **Lasse hat die Bedingung bestätigt:** jede Handlung schickt den
Fingerabdruck des gesehenen Ergebnisses mit, und bei Abweichung lehnt der
Server ab.

2026-09-30: **Nach der Durchsicht von #509 zwei Nachträge in der
Serverhälfte.** Erstens liest das Rechnen jede Liste fest sortiert, zuletzt
nach `id` (`ladeUndRechne`): der Rechenkern übernimmt die Reihenfolge seiner
Eingaben ins Ergebnis, und ohne `order` hätte derselbe Stand zwei Abdrücke
haben können, mit `stand_geaendert` oder einem ersetzten Entwurf als Folge
(ADR 0205). An den Beträgen ändert die Reihenfolge nichts. Ein Stand, der
vorher gespeichert wurde, kann einmal als abweichend gelten, wenn seine Listen
anders geordnet waren. Zweitens nennt die Rechenansicht in
`festgehalten.fingerabdruck` den Abdruck des **gespeicherten** Ergebnisses.
Mit ihm und der Kennung des Standes lässt sich ein Stand, der kein Entwurf
mehr ist, auch nach einer Änderung der Daten noch versenden oder ersetzen;
`fingerabdruck` oben bleibt der Abdruck der frisch gerechneten Zahlen.

## Offene Punkte

2026-09-30: **Die Liste der Abrechnungen zeigt den gespeicherten Entwurf.**
`GET /api/abrechnungen` nennt je Zeitraum den Zustand des gespeicherten
Standes, ohne neu zu rechnen. Ändern sich danach die Daten, steht dort ein
Entwurf mit Haken, die beim nächsten Handeln wegfallen. Das war vor dieser
Entscheidung auch so: die Liste hat nie gerechnet, und ein Stand wurde erst
beim Öffnen ersetzt. Es ist hinnehmbar, weil die Liste nur zeigt, wo man
weitermacht, und nichts auf ihr freigegeben wird; beim Öffnen sagt
`entwurf_abweichend`, dass die Haken nicht mehr gelten. Soll die Liste es
selbst sagen, müsste sie für jeden Zeitraum rechnen — das ist eine eigene
Entscheidung über ihre Ladezeit.

2026-09-30: **Die Einnahmen tragen ihren eigenen Abgleich.** Der Fingerabdruck
deckt das Abrechnungsergebnis, nicht den Sollbetrag der Einnahmen. Ändert sich
nur eine Kaltmiete, bleibt der Abdruck gleich; der bestätigte Betrag steht
dann in `einnahmen_bestaetigt_soll_cent` neben dem neuen, wie seit ADR 0095.
Ob die Bestätigung selbst den gesehenen Sollbetrag mitschicken soll, ist nicht
entschieden.

2026-09-30: **Wann der Übergang abgeschaltet wird**, hängt an der Umstellung
der Anbindung. Abgeschaltet heißt: eine Handlung ohne Fingerabdruck wird
abgelehnt.

2026-10-06: **Erledigt.** Die Anbindung schickt den Fingerabdruck bei jeder
Handlung mit (`app/anbindung/http.ts`). Seitdem lehnen `standFuerHandlung` und
`POST /api/abrechnungen` eine Handlung ohne ihn mit `rumpf_ungueltig` ab
(Issue #701). Dazu rechnet die Freigabe eines PDF nach, ob sein Entwurfsstand
noch trägt, was herauskommt (ADR 0246, `entwurfGiltNoch`).
