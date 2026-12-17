---
id: 0079
titel: Gelesen wird auf Anstoß des Vermieters, nicht beim Annehmen der Datei
status: entschieden
datum: 2026-09-10
bereich: betrieb
betrifft:
  - lib/server/belege.ts
  - lib/vertrag.ts
  - app/api/belege/route.ts
  - app/api/belege/[id]/auslesen/route.ts
  - tests/belegroute.test.ts
grundlage: []
verwandt: [0002, 0021, 0037, 0050, 0051, 0052, 0073, 0074, 0078]
ersetzt:
geprueft: entfaellt
---

## Kontext

Bis zum 2026-09-10 waren Ablegen und Lesen ein Aufruf. `nimmBelegAn` legte die
Datei in den Bucket und fragte im selben Zug das Modell; die Antwort auf das
Hochladen trug bereits den gelesenen Vorschlag.

Der geführte Upload ist inzwischen anders gedacht, und zwar so:

Der Vermieter legt in einer Station ab, was er für Mietverträge hält, in der
nächsten seine früheren Betriebskostenabrechnungen, in der dritten seine
Rechnungen. **Er darf dabei alles ablegen, gleich ob es zur Station passt.** Er
kann eine Datei wieder wegnehmen, eine zweite dazulegen, es sich anders
überlegen. Erst wenn er die Station abschickt — „Weiter", „Abschicken" —, wird
gelesen. Danach bekommt er das Gelesene vorgelegt und prüft es nach; passt ein
Blatt nicht zur Station, wird gefragt: „Ist das wirklich ein Mietvertrag?", und
das Blatt dazu gezeigt.

Gegen den bisherigen Ablauf spricht daran dreierlei.

**Bezahlt wird, was danach weggenommen wird.** Wer eine Datei ablegt und sie vor
dem Abschicken wieder entfernt, hat einen Modellaufruf gekostet, der zu nichts
geführt hat.

**Zwölf Verträge sind zwölf wartende Anfragen.** Jede einzelne blockiert, bis
das Modell geantwortet hat. Der Vermieter wartet zwölfmal statt einmal, und er
wartet an der Stelle, an der er eigentlich nur ablegen wollte.

**Das Lesen ist der erste Schritt, der Geld kostet und Daten an einen Dritten
gibt.** Ihn an das Ablegen einer einzelnen Datei zu hängen heißt, ihn an eine
Handlung zu hängen, die der Vermieter nicht als Zusage versteht. Dieselbe Linie
zieht ADR 0002 für alles, was nach außen geht, und ADR 0052 für das Bestätigen:
was zählt, ist ein eigener Schritt.

## Entscheidung

Annehmen und Lesen sind zwei Aufrufe.

`belegAnnehmen` legt die Datei ab, schreibt die Zeile und fragt kein Modell. Der
Beleg steht danach im Zustand `abgelegt`.

`belegAuslesen` liest das Blatt. Er wird ausdrücklich angestoßen, wenn der
Vermieter seinen Teilschritt abschickt, und er gilt **je Beleg**, nicht je
Stapel.

Zweimal gerufen liest er nicht zweimal: liegt eine geglückte Extraktion vor,
kommt sie unverändert zurück. Nur ein gescheiterter Versuch darf wiederholt
werden.

## Begründung

**Geld und Zustimmung gehören zusammen.** Der Aufruf kostet, und er gibt die
Datei an den Auftragsverarbeiter. Beides soll an der Handlung hängen, mit der
der Vermieter sagt, dass er fertig ist — nicht an der, mit der er eine Datei
hinlegt.

**Wer eine Datei zurücknimmt, hat nichts bezahlt.** Das ist der unmittelbare
Gewinn und der Grund, warum die Trennung nicht nur Ordnung ist.

**Das Warten rückt an eine Stelle, an der es erklärbar ist.** Nach dem
Abschicken darf es dauern, und die Oberfläche kann zeigen, wie weit sie ist. Beim
Ablegen einer Datei darf es das nicht.

**Je Beleg und nicht je Stapel, weil eine Anfrage abläuft.** Zwölf Verträge sind
seit ADR 0073 vierundzwanzig Modellaufrufe — erst die Einordnung, dann der
Fragebogen. Hintereinander in einer Anfrage ist das sicher zu lang. Die
Oberfläche ruft der Reihe nach; damit ist jede Anfrage begrenzt, und der
Fortschritt ist ohnehin das, was angezeigt werden soll.

**Zweimal Lesen kauft nichts.** Ein zweiter Aufruf für dasselbe Blatt liefert
dasselbe und kostet noch einmal. Ein gescheiterter Versuch ist die Ausnahme:
sonst wäre ein Aussetzer beim Anbieter endgültig.

## Verworfene Alternativen

**Beim Annehmen lesen, wie bisher.** Der einfachste Weg, und er hat die
Anwendung bis hierher getragen. Verworfen aus den drei Gründen oben; der
schwerste ist, dass der Vermieter dann in dem Moment bezahlt, in dem er noch gar
nichts zugesagt hat.

**Den ganzen Stapel in einem Aufruf lesen.** Näher an der Vorstellung „ich
schicke die Station ab". Verworfen, weil die Anfrage abläuft, bevor der letzte
Aufruf zurück ist, und weil ein Abbruch in der Mitte einen halb gelesenen Stapel
hinterließe, über den niemand Auskunft geben kann.

**Im Hintergrund lesen und den Stand abfragen lassen.** Die übliche Antwort auf
lange Läufe. Verworfen, weil sie eine Ablaufsteuerung braucht, die es hier nicht
gibt: nach ADR 0005 kommen keine Supabase-Funktionen jenseits Auth, Storage und
RLS dazu, und ein eigener Dienst dafür wäre ein zweiter Ort mit eigenem Betrieb.

**Beim ersten Auflisten lesen, wenn noch nichts gelesen ist.** Käme ohne neue
Route aus. Verworfen, weil eine Leseabfrage dann Geld ausgibt — und weil
niemand, der eine Liste öffnet, damit rechnet.

**Das Lesen an das Setzen von `bestaetigt_am` hängen.** Läge nahe, weil das die
Handlung „Station abgeschlossen" ist. Verworfen, weil es diese Angabe am Server
noch nicht gibt (ADR 0074, Offene Punkte); die Entscheidung hier vorwegzunehmen
hieße, eine Ablage auf Vorrat zu bauen.

## Folgen

2026-09-10: `Belegstatus` bekommt `abgelegt` — abgelegt und noch nicht gelesen.
Vorher konnte es diesen Zustand nicht geben: das Annehmen legte immer eine
Extraktionszeile an, auch bei einem Fehlversuch. Die Abfrage steht deshalb vor
allen anderen, auch vor `im_eingang`: „noch nicht gelesen" ist die Auskunft, auf
die der Vermieter in diesem Moment wartet.

2026-09-10: `BelegAngenommen` trägt nur noch `beleg_id` und `erklaerte_art`. Was
das Blatt sagt, kommt mit `BelegGelesen` aus dem zweiten Aufruf — samt
`widerspruch`, dem Befund aus ADR 0074, aus dem die Rückfrage „Ist das wirklich
ein Mietvertrag?" wird.

2026-09-10: Der Objektvorschlag entsteht erst beim Lesen. Wer eine Datei in den
Eingang legt, bekommt den Vorschlag also nicht mehr sofort, sondern mit dem
Gelesenen. Bei einem zweiten Aufruf entsteht er nicht erneut: er hängt am
Bestand der Objekte, und der ändert sich.

2026-09-10: `erfassungsquelle` steht beim Annehmen auf `ocr` und wird beim Lesen
berichtigt — ein ZUGFeRD mit Zeilen im XML ist `import`. Zwischen beiden
Schritten steht dort eine Vermutung. `manuell` wäre falscher: von Hand ist an
einer hochgeladenen Datei nichts erfasst.

2026-09-10: Eine Datei, die die Sortierung abweist, wird nicht mehr weggeräumt.
Früher gab es noch keine Zeile, die auf sie zeigte; jetzt gibt es sie, und sie
bleibt samt einer Extraktionszeile mit dem Grund. Der Vermieter sieht, was er
abgelegt hat, und nimmt es selbst weg.

2026-09-10: Ein eigener Vermerk `beleg.gelesen` neben `beleg.hochgeladen`. Wer
wissen will, wofür bezahlt wurde, liest den zweiten.

2026-10-18: Für eine XML, die keine Rechnung ist, gilt das nicht mehr (ADR
0395, Punkt 3): sie wird vor dem Ablegen abgewiesen und liegt danach nirgends.
„Der Vermieter sieht, was er abgelegt hat“ gilt für ein Dokument, das er lesen
und wiedererkennen kann; eine solche XML zeigt die Anwendung ihm nicht, sie
öffnet sich nur über die signierte Adresse auf fremder Herkunft. Für jede
andere abgewiesene Datei bleibt es bei dieser Folge.

## Offene Punkte

2026-09-10: **Der Abschluss eines Teilschritts wird serverseitig nicht
festgehalten.** Diese Entscheidung baut den Anstoß, nicht die Aufzeichnung, dass
er von einem abgeschlossenen Schritt kam. Solange `bestaetigt_am` keinen Ort hat
(ADR 0074), ist „die Station wurde abgeschickt" allein eine Sache der
Oberfläche.

2026-09-10: **Ein ZUGFeRD mit Zeilen im XML trägt keine Dokumentart.** Der Weg
steigt vor der Weiche aus — die Zeilen stehen im XML, ein Modellaufruf wäre Geld
für eine Auskunft, die schon vorliegt (ADR 0050). Damit ist auf diesem Weg auch
kein Widerspruch zur Stufe zu melden: eine E-Rechnung in der Station
„Mietverträge" fällt nicht auf. Ob die Art dort nachgetragen werden soll,
entscheidet, wem `lib/beleg/` gehört.

2026-09-10: **Wer stößt das Lesen an, wenn der Vermieter die Station verlässt,
ohne abzuschicken?** Heute niemand, und die Dateien bleiben `abgelegt`. Das ist
der gewollte Zustand — bezahlt wird nur, was zugesagt wurde. Ob es dazu einen
Hinweis braucht, wenn er später zurückkommt, ist eine Frage der Oberfläche.

2026-09-10: An welcher Stelle der Oberfläche das Gelesene vorgelegt wird, steht
in Issue #40 und gehört dem, der die Oberfläche baut.

2026-09-11: **Gelesen wird weiterhin je Blatt, aber nicht mehr fuer sich
allein.** ADR 0088 fragt zwischen den beiden Durchgaengen, ob das Blatt an das
Dokument davor gehoert. Am Anstoss aendert sich nichts: eine Anfrage, ein
Blatt, hoechstens zwei Modellaufrufe.
