---
id: 0317
titel: Die Antwort auf die Rückfrage zur Umlagefähigkeit liegt an der Kostenposition, ist beim Bestätigen Pflicht, und der Rückweg trägt weiter die Form des Hinwegs
status: entschieden
datum: 2026-10-07
bereich: datenmodell
betrifft:
  - supabase/migrations/0100_klaerung_antwort.sql
  - lib/vertrag.ts
  - lib/klaerung.ts
  - lib/belegentwurf.ts
  - lib/server/belege.ts
  - lib/server/bestaetigen.ts
  - lib/server/pruefung.ts
  - app/anbindung/http.ts
  - app/anbindung/mock.ts
grundlage: []
verwandt: [0015, 0045, 0052, 0078, 0097, 0254, 0255, 0288]
ersetzt: 0086
geprueft: entfaellt
---

## Kontext

Im Testlauf vom 2026-10-06 hat Lasse eine Hausgeldabrechnung geprüft und
bestätigt. Zwei ihrer Zeilen tragen Kostenarten, die der Katalog auf
`klaerung_erforderlich` führt: Hauswart und Abrechnungsdienst. Die
Rechnungsseite hat ihn dazu gefragt, umlagefähig oder nicht, und er hat
geantwortet. Danach stand die Rechnung in der Rechnungsübersicht weiter auf
„2 offen“, auf der Objektseite als „1 Rechnung ist noch zu prüfen“, und beim
Wiederöffnen kam dieselbe Frage noch einmal (Issue #790, Notizen 24 und 34).

Der Grund steht in ADR 0086: „Ein Feld ohne Spalte kommt nicht zurück, und es
bekommt auch keine.“ Gemeint war `klaerung_antwort`. Gespeichert wurde nur ihre
Wirkung: „nicht umlagefähig“ setzte den Schlüssel, „umlagefähig“ hinterließ
nichts. Die Oberfläche setzt beim Laden jede Antwort auf leer, und
`belegOffen` zählt eine Kostenart mit Rückfrage und leerer Antwort als offen.
Was ADR 0086 als Folge nannte — die Oberfläche müsse sich die Antwort selbst
merken —, kann sie nicht: sie hat keinen Ort dafür außer dem Server. ADR 0255
hat dasselbe für den Entwurf festgehalten: die Seite „fragt beim Wiederöffnen
noch einmal“.

Dazu kommt, dass niemand außer der Seite die Antwort kennt. Ob die Zeile des
Abrechnungsdienstes mit „umlagefähig“ beantwortet oder gar nicht beantwortet
wurde, ist im Datenstand nicht zu unterscheiden; beides hinterlässt dasselbe.
Die Abrechnung erfährt sie nie.

Lasse hat am 2026-10-07 entschieden:

1. Die Antwort bekommt einen festen Platz, eine Spalte an der Kostenposition,
   mit den Werten „umlagefähig“, „nicht umlagefähig“ und leer. Sie wird beim
   Bestätigen geschrieben und beim Laden gelesen.
2. „Nicht umlagefähig“ setzt wie bisher den Schlüssel; „umlagefähig“ hält die
   Antwort jetzt zusätzlich fest. Die Abrechnung kann die Antwort verwenden.
3. Bestätigen geht erst, wenn jede solche Rückfrage beantwortet ist. Fehlt
   eine Antwort, lehnt der Server mit einem Grund je Zeile ab.
4. Kein Nachtragen alter Daten: das Testkonto wird ohnehin geleert.

Ob der Abrechnungsdienst dieselbe Verbrauchserfassung ist wie beim Messdienst
(der Hinweis aus #790, Punkt 4), gehört nicht hierher und ist ein eigener
Wunsch.

ADR 0086 trifft zwei Festlegungen: die Form des Rückwegs und die fehlende
Spalte. Nur die zweite ändert sich. Weil eine Entscheidung gilt oder ersetzt
ist und es kein „teilweise ersetzt“ gibt (ADR 0097), führt diese die erste
unverändert mit.

## Entscheidung

**1. Was die Oberfläche hinschickt, kommt in derselben Form zurück.**
Unverändert aus ADR 0086. `PositionAusgang` in `lib/vertrag.ts` trägt dieselben
Felder wie `PositionEingang`, erweitert um `id` und `beleg_id`, und die Zusage
`PositionAusgangWieEingang` hält beide gegeneinander. Der Server löst auf, was
die Oberfläche nicht auflösen kann: die Kennung der Kostenart zu ihrem Code
und die Beträge je Wohnung aus ihrer eigenen Tabelle.

**2. Die Antwort auf die Rückfrage liegt an der Kostenposition**, in der Spalte
`kostenposition.klaerung_antwort`: `umlagefaehig`, `nicht_umlagefaehig` oder
leer. Leer heißt: zu dieser Kostenart gibt es keine Rückfrage, oder die Zeile
ist vor dieser Spalte bestätigt worden. Sie geht auf dem Hinweg mit
(`PositionEingang`), kommt auf dem Rückweg zurück (`PositionAusgang`, immer,
leer als `null`), steht im Entwurf (`PositionEntwurf`, ADR 0255) und an jeder
Zeile, die die Abrechnung zeigt (`Abrechnungsposition`).

**3. Bestätigen verlangt die Antwort.** An jeder Position, deren Kostenart der
Katalog auf `klaerung_erforderlich` führt, muss eine Antwort stehen. Fehlt
sie, weist der Server das Bestätigen ab, mit einem Mangel je Zeile, wie jeden
anderen Mangel der Bestätigung. Eine Antwort an einer Kostenart ohne
Rückfrage ist ebenfalls ein Mangel und wird nicht still verworfen.

**4. „Nicht umlagefähig“ ist der Schlüssel `nicht_umlagefaehig`.** Kommt mit
dieser Antwort kein Schlüssel, setzt der Server ihn. Kommt ein Schlüssel, der
auf die Mieter verteilt, ist das ein Widerspruch und ein Mangel. Die Datenbank
hält dieselbe Bedingung. „Umlagefähig“ lässt den Schlüssel, wie er ist, auch
leer (ADR 0254).

**5. Ein späterer Schlüssel ist die neue Antwort.** Ändert der Vermieter den
Schlüssel einer Zeile, deren Kostenart eine Rückfrage hat, in der Durchsicht
der Abrechnung (`aenderePosition`), schreibt der Server die Antwort im selben
Schreiben mit: `nicht_umlagefaehig` beim gleichnamigen Schlüssel, sonst
`umlagefaehig`. An einer Kostenart ohne Rückfrage bleibt sie leer.

**6. Der Bestand wird nicht nachgetragen.** Zeilen, die vor der Spalte
bestätigt wurden, tragen keine Antwort.

## Begründung

**Die Antwort ist eine Angabe über diese Zeile.** ADR 0086 sah es anders: die
Rückfrage folge aus der Kostenart (ADR 0015), die Antwort sei eine
Bedienentscheidung und gehöre zum Entwurf, nicht zum bestätigten Beleg. Die
Frage folgt aus der Kostenart, die Antwort nicht: „Hauswart“ ist bei der einen
Rechnung reine Hauswarttätigkeit und bei der nächsten zur Hälfte Reparatur. Der
Vermieter beantwortet sie mit dem Papier vor sich, für diese Zeile, und
bestätigt sie mit dem Haken „Geprüft“. Damit ist sie Teil dessen, was er
bestätigt hat, genau wie der Schlüssel, den ADR 0254 ebenfalls an der Zeile
führt.

**An der Kostenposition und nicht am Beleg oder an der Kostenart.** Eine
Rechnung kann zwei Zeilen mit Rückfrage tragen, im Fall aus #790 Hauswart und
Abrechnungsdienst mit verschiedenen Antworten. Eine Angabe am Beleg müsste je
Zeile unterscheiden und wäre eine Liste neben den Zeilen, die beim Löschen,
Zurücknehmen und Ersetzen der Zeilen mitgepflegt werden müsste. An der
Kostenart (oder an der bestätigten Praxis des Hauses, ADR 0097) gälte eine
Antwort für alle künftigen Rechnungen, und das ist gerade die Vorbelegung,
die ADR 0097 aus dem Katalog verbietet. Die Kostenposition ist die Zeile, auf
die sich die Frage bezieht, sie wird beim Bestätigen angelegt und beim
Zurücknehmen entfernt, und ihre Zugriffsregel gilt schon.

**Pflicht beim Bestätigen, damit „geprüft“ nie „offen“ heißt.** Ohne Pflicht
bliebe ein Beleg möglich, der als geprüft gilt und eine unbeantwortete Frage
trägt, und genau das war der Fall aus #790. Der Haken „Geprüft“ ist die
Erklärung des Vermieters, dass alles stimmt (ADR 0052); eine offene Frage
darunter macht die Erklärung unwahr.

**Der Widerspruch ist ein Mangel und keine stille Berichtigung.** Schickt eine
Seite „nicht umlagefähig“ und „Wohnfläche“ zugleich, ist unklar, was gemeint
war. Bisher hat die Oberfläche die Antwort vor dem Senden in den Schlüssel
übersetzt (`wirksamerSchluessel`); ein leerer Schlüssel neben der Antwort ist
deshalb keine Frage, sondern dieselbe Aussage, und der Server setzt ihn. Ein
anderer Schlüssel ist eine andere Aussage.

**Der spätere Schlüssel schreibt die Antwort mit**, weil er die jüngere Aussage
des Vermieters über dieselbe Zeile ist. Wer in der Durchsicht der Abrechnung
die Hauswartzeile auf „Wohnfläche“ stellt, hat entschieden, dass sie verteilt
wird. Bliebe die alte Antwort stehen, widersprächen sich Antwort und
Schlüssel, und der Vermieter müsste denselben Entschluss ein zweites Mal
fassen. Der Übungsbestand der Oberfläche (`app/anbindung/mock.ts`) verhält
sich schon so.

**Die Prüfregel `nicht_umlagefaehig_verteilt` bleibt, wie sie ist.** Sie hält
eine Kostenart an, die nach dem Katalog nie umlagefähig ist (ADR 0288). Eine
Kostenart mit Rückfrage kann nach Punkt 4 und 5 nicht mit „nicht umlagefähig“
beantwortet und zugleich verteilt sein; der Fall, den die Regel für sie
fangen könnte, entsteht nicht mehr. Die Abrechnung verwendet die Antwort
stattdessen dort, wo der Vermieter seine Zeilen durchsieht: jede Zeile trägt
sie, neben dem Prüfhinweis der Kostenart.

**Kein Nachtragen**, weil die Wirkung nur eine der beiden Antworten verrät:
eine Zeile auf `nicht_umlagefaehig` kann so beantwortet oder so gewählt sein,
eine verteilte kann „umlagefähig“ oder unbeantwortet sein. Eine Spalte, die
für den Bestand etwas behauptet, was niemand gesagt hat, wäre schlimmer als
eine leere.

Für Punkt 1 gilt die Begründung aus ADR 0086 unverändert: die Oberfläche
rechnet nicht und formt nicht um (ADR 0045), und beide Formen stehen von Hand
da, damit die Zusage zwischen ihnen etwas prüfen kann.

## Verworfene Alternativen

**Die Antwort bleibt ohne Spalte, und die Oberfläche merkt sich die Wirkung.**
Der Zustand nach ADR 0086. Verworfen: aus der Wirkung lässt sich „umlagefähig“
nicht von „nicht beantwortet“ unterscheiden, und das ist der Fehler aus #790.

**Die Oberfläche leitet die Antwort aus dem Schlüssel ab.** Ein Schlüssel, der
verteilt, hieße „umlagefähig“. Verworfen: seit ADR 0254 darf der Schlüssel
beim Bestätigen leer sein. Eine Hauswartzeile ohne Schlüssel sähe dann
unbeantwortet aus, auch wenn der Vermieter geantwortet hat. Und die Ableitung
stünde in der Oberfläche, die nicht rechnet.

**Die Antworten als Liste am Beleg**, etwa neben `hinweis_antworten`
(ADR 0256). Verworfen, siehe Begründung: eine Liste, die mit den Zeilen
mitgepflegt werden muss, ist an der nächsten Stelle falsch, die eine Zeile
anlegt oder entfernt.

**Fehlt die Antwort, nimmt der Server „umlagefähig“ an.** Spart dem Vermieter
einen Klick. Verworfen: das ist die Vorbelegung einer Entscheidung, die er
treffen muss (ADR 0097), und sie fiele bei der Kostenart, an der am häufigsten
ein nicht umlagefähiger Teil steckt, zu seinen Ungunsten aus, nicht zu
Gunsten des Mieters.

**Die Antwort hält die Abrechnung an**, als Hindernis, solange eine Zeile mit
Rückfrage keine trägt. Verworfen: neue Zeilen tragen sie nach Punkt 3 immer,
und für den Bestand ist nach Punkt 6 nichts nachzutragen. Das Hindernis
träfe nur alte Zeilen und verlangte dort eine Antwort, für die es keinen Weg
an der Abrechnung gibt.

**Ein späterer Schlüssel lässt die Antwort stehen, und ein Widerspruch wird
zum Hindernis `nicht_umlagefaehig_verteilt`.** Verworfen, siehe Begründung:
der Vermieter müsste dieselbe Entscheidung zweimal treffen.

**Ein Verbund in der Abfrage.** Unverändert aus ADR 0086 verworfen: der
Ergebnistyp eines Verbunds ist bei supabase-js nicht zuverlässig ableitbar.

## Folgen

- Migration 0100: die Spalte `kostenposition.klaerung_antwort` und zwei
  Bedingungen, die bekannten Werte und „nicht umlagefähig nur mit dem
  Schlüssel `nicht_umlagefaehig`“. Keine neue Tabelle, keine neue
  Zugriffsregel. Sie muss eingespielt sein, bevor der Code auf `main` kommt;
  sonst scheitert jedes Bestätigen und jedes Laden der Belege.
- Die Regel, welche Position eine Antwort braucht und welche keine haben darf,
  steht rein in `lib/klaerung.ts`. Der Server prüft damit in `maengel()`, der
  Übungsbestand der Oberfläche mit derselben Funktion.
- Die Oberfläche schickt die Antwort mit und liest sie zurück
  (`app/anbindung/http.ts`). Die Rechnungsübersicht eines geprüften Belegs und
  der Zähler `belegOffen` sind Nicos Teil; der Zähler stimmt, sobald die
  Antwort ankommt.
- Was ADR 0086 unter Folgen und Offene Punkte führt, gilt für Punkt 1 weiter.
  Ihre vierte Folge — die Oberfläche müsse sich die Antwort selbst merken —
  entfällt.
- Der offene Punkt in ADR 0255 zur Antwort im Entwurf ist damit erledigt.
- 2026-10-07, Durchsicht: Punkt 4 gilt in beiden Richtungen. „Umlagefähig“
  neben dem Schlüssel `nicht_umlagefaehig` ist ebenfalls ein Mangel
  (`klaerungsmaengel`), und Migration 0101 hält es in der Datenbank. Der
  offene Punkt in ADR 0255 ist nur für den Server erledigt: die Seite schickt
  die Antwort im Entwurf noch nicht mit (Nico).

## Offene Punkte

- Belege, die vor Migration 0100 bestätigt wurden, tragen keine Antwort. Eine
  Kostenart mit Rückfrage steht an ihnen weiter als offen, bis der Vermieter
  die Bestätigung zurücknimmt und neu bestätigt. Für das Testkonto ist das
  ohne Bedeutung, es wird geleert.
- Ob die gezielten Rückfragen (#744, ADR 0297) auch die Umlagefähigkeit einer
  Rechnungszeile fragen sollen, ist nicht entschieden. Täten sie es, schrieben
  sie in dieselbe Spalte.
