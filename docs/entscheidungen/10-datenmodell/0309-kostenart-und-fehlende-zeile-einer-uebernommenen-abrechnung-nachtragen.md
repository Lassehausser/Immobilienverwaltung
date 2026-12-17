---
id: 0309
titel: An einer übernommenen eigenen Abrechnung berichtigt der Vermieter jederzeit auch Kostenart und Schlüssel einer Zeile und trägt eine fehlende Zeile von Hand nach, und was er dabei wählt, gilt als Umlagepraxis des Hauses
status: entschieden
datum: 2026-10-06
bereich: datenmodell
betrifft:
  - lib/server/eigene-abrechnung.ts
  - lib/server/feldabgleich.ts
  - lib/vertrag.ts
  - app/api/belege/[id]/abrechnung-uebernahme/route.ts
  - supabase/migrations/0097_zeile_von_hand.sql
grundlage: []
verwandt: [0015, 0039, 0097, 0099, 0206, 0215, 0240, 0263, 0271, 0286, 0293]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #732. Im Testlauf vom 2026-10-05 hat Lasse eine eigene Abrechnung
übernommen und bei einer Zeile keine Kostenart eingetragen. Es war „Kosten
Heizung / Warmwassererzeugung / Kaltwasser“ mit 2.803,63 €. Danach ließ sich
das nicht mehr nachholen: „Ich sollte die Möglichkeit haben, das wieder zu
öffnen und den fehlenden Eintrag nachzuholen.“

Was nach einer Übernahme heute geht, regeln ADR 0240 und ADR 0263: Haus,
Wohnung, Zeitraum, Nutzungszeitraum, Vorauszahlung, Ergebnis und die Beträge
vorhandener Zeilen. Kostenart und Schlüssel einer Zeile berichtigt dieser Weg
ausdrücklich nicht („bleiben bei der Praxis“, ADR 0240, Punkt 1). Eine Zeile,
die nicht auf dem Blatt gelesen wurde, weist der Server ab.

Seit ADR 0293 gibt es aber in der Einrichtung keinen Umlage-Bildschirm mehr,
auf dem Kostenart und Schlüssel einer Zeile beantwortet würden. „Abrechnung
übernehmen“ bestätigt die Praxis gleich mit. Eine Zeile ohne Kostenart fehlt
damit in der Praxis des Hauses, und der Vermieter kann es an der Abrechnung
nicht beheben.

Lasse hat am 2026-10-05 entschieden, dass sich eine übernommene Abrechnung
wieder öffnen lassen muss. Am 2026-10-06 hat er drei Fragen beantwortet, alle
wie empfohlen:

1. Auch eine ganz fehlende Zeile darf von Hand nachgetragen werden.
2. Eine nachgetragene Kostenart mit Schlüssel gilt sofort für die
   Verteilerschlüssel des Hauses, wie beim Übernehmen.
3. Wieder öffnen lässt sich eine übernommene Abrechnung immer, auch nach der
   Einrichtung.

## Entscheidung

**Eine übernommene eigene Abrechnung lässt sich jederzeit wieder öffnen. Je
Zeile berichtigt der Vermieter dann auch Kostenart und Schlüssel, und eine
Zeile, die beim Lesen gefehlt hat, trägt er von Hand nach. Was er dabei für
eine Zeile wählt, bestätigt für ihre Kostenarten die Umlagepraxis des Hauses,
wie beim Übernehmen.**

1. **Jederzeit.** Wie ADR 0240, Punkt 2: in der Einrichtung, danach und auch
   nach bestätigter Umlage. Gezeigt wird, was gespeichert ist, nicht was
   gelesen wurde (Issue #621).

2. **Kostenart und Schlüssel einer Zeile sind berichtigbar.** Das ändert
   ADR 0240, Punkt 1 an dieser Stelle. Eine Zeile trägt eine Kostenart aus dem
   Katalog oder, als Sammelzeile, mehrere (ADR 0286). Geprüft wird wie beim
   Übernehmen: Jede Kostenart steht im Katalog und in der Zeile höchstens
   einmal. Der Text der Zeile bleibt, wie er auf dem Blatt steht (ADR 0015).

3. **Eine fehlende Zeile wird von Hand nachgetragen**, mit Bezeichnung,
   Betrag des Hauses oder der Wohnung (mindestens einer von beiden),
   Kostenart und Schlüssel. Die Bezeichnung ist der Text, den der Vermieter
   eingibt. Sie darf auf diesem Blatt noch nicht vorkommen
   (`eap_je_text_einmal`).
   - Die Zeile ist als **von Hand nachgetragen** vermerkt, an der Zeile
     selbst (Migration 0097). Sie ist von einer gelesenen zu unterscheiden,
     wie es ADR 0021 für jede vorbelegte Angabe verlangt.
   - **Eine von Hand nachgetragene Zeile lässt sich wieder entfernen, eine
     gelesene nicht.** Verworfen wird vom Blatt nie etwas (Migration 0039).
     Was der Vermieter selbst hinzugefügt hat, darf er auch selbst
     zurücknehmen.

4. **Was für eine Zeile gewählt wird, gilt für die Praxis.** Wer einer Zeile
   Kostenart und Schlüssel gibt, bestätigt damit die Umlagepraxis des Hauses
   für jede Kostenart dieser Zeile, für das Jahr des Blattes, mit diesem Blatt
   als Quelle und der Begründung „mit der Abrechnung berichtigt“. Das ist
   dieselbe Regel wie beim Übernehmen auf der Karte (ADR 0293): Je Kostenart
   gilt, was zuletzt bestätigt wurde.
   - Stand für die Kostenart schon ein anderer Schlüssel, sagt die Antwort,
     welcher vorher galt. Der Vermieter hat ihn eben gewählt. Bei einer
     Übernahme ohne Karte wäre er gefragt worden.
   - Verliert eine Zeile eine Kostenart, oder wird eine von Hand
     nachgetragene Zeile entfernt, **bleibt die bestätigte Praxis dieser
     Kostenart stehen.** Sie ist eine Aussage des Vermieters über das Objekt,
     nicht über die Zeile. Die Antwort nennt sie, und geändert wird sie unter
     Objekt → Umlagepraxis.
   - Eine Abrechnung, die von einer neueren derselben Einheit abgelöst ist
     (ADR 0271), bestätigt wie in ADR 0293 nur ihr eigenes Jahr.

5. **Eine Berichtigung bestätigt das Blatt nicht** (ADR 0240, Punkt 3). Ein
   ungeprüft übernommenes Blatt bleibt ungeprüft. Bestätigt wird nur die
   Praxis der Kostenarten, die der Vermieter eben gewählt hat.

6. **Die Rechenprobe läuft danach erneut**, über alle Zeilen, auch die von
   Hand nachgetragenen. Ihr Ergebnis steht in der Antwort. Sie bleibt ein
   Hinweis und sperrt nichts (ADR 0240, Punkt 6). Kein Wert zieht einen
   anderen nach: Wer eine Zeile nachträgt, ändert damit nicht das Ergebnis
   des Blattes.

7. **Der Feldabgleich hält alles fest** (ADR 0240, Punkt 4): je Zeile die
   geänderte Kostenart und den geänderten Schlüssel, und eine nachgetragene
   Zeile mit leerem gelesenem Wert.

## Begründung

**Kostenart und Schlüssel an der Abrechnung,** weil sie dort stehen, wo der
Vermieter sie sieht. ADR 0240 hat sie der Praxis überlassen, weil die Praxis
damals einen eigenen Bildschirm hatte, auf dem jede Zeile beantwortet wurde.
Den gibt es in der Einrichtung seit ADR 0293 nicht mehr. Die Karte ist jetzt
der Ort, an dem Kostenart und Schlüssel bestätigt werden, also muss sie es
auch nach dem Übernehmen bleiben.

**Die Praxis gleich mit,** weil Lasse es so entschieden hat und weil es
dieselbe Handlung ist wie beim Übernehmen. Eine Berichtigung, nach der die
Praxis noch einmal eigens bestätigt werden müsste, wäre die doppelte Arbeit,
die ADR 0293 abgeschafft hat.

**Eine fehlende Zeile von Hand,** weil die Lesung eine Zeile übersehen kann
und das Blatt dann neu hochzuladen mehr verwirft als richtet: Alle übrigen
Berichtigungen gingen dabei verloren. Der Vermerk „von Hand“ hält die Herkunft
fest. Ohne ihn sähe eine eingetippte Zeile aus wie eine gelesene.

**Entfernen nur, was von Hand kam,** weil eine gelesene Zeile auf dem Blatt
steht. Sie zu löschen, hieße, das Blatt anders wiederzugeben, als es ist.

**Jederzeit,** weil aus diesen Beträgen nichts rechnet (Migration 0039) und
ein Fehler in einer alten Abrechnung ein Fehler bleibt, auch wenn er erst
später auffällt.

## Verworfene Alternativen

**Nur die Kostenart, keine neue Zeile.** Kleiner zu bauen. Lasse hat die neue
Zeile gewollt.

**Kostenart und Schlüssel weiter nur über Objekt → Umlagepraxis.** Dort fehlt
das Blatt, und die Zeile ohne Kostenart erscheint dort gar nicht, weil sie
keiner Kostenart zugeordnet ist.

**Die Praxis nach der Berichtigung eigens bestätigen.** Lasse hat es
abgelehnt: Die Wahl an der Zeile ist die Bestätigung.

**Die Herkunft „von Hand“ nur im Feldabgleich führen.** Dort steht sie
ohnehin, aber nur als Verlauf. Jede Anzeige der Zeile müsste den Verlauf
lesen, um zu sagen, woher sie kommt. Eine Spalte an der Zeile ist dieselbe
Auskunft an der Stelle, an der sie gebraucht wird.

**Nur in der Einrichtung wieder öffnen.** Lasse hat „immer“ gewählt.

**Die Praxis mit wegfallen lassen, wie beim Wechsel des Objekts
(ADR 0263).** `umlagepraxis_wegfall` und der Hinweis daraus sprechen vom
Umzug des Blattes in ein anderes Objekt. Ein Wegfall ohne neues Objekt
bräuchte einen eigenen Grund und einen eigenen Satz. Und die Praxis kann
trotzdem richtig sein, etwa weil ein anderes Blatt desselben Jahres sie
trägt.

## Folgen

- `AbrechnungBerichtigung` bekommt je Zeile `kostenart_codes` und
  `schluessel`, dazu eine Liste neuer Zeilen und eine Liste zu entfernender
  von Hand nachgetragener Zeilen. Der vorhandene Zugang
  `PATCH /api/belege/[id]/abrechnung-uebernahme` trägt beides, und
  `berichtigeAbrechnung` bestätigt danach die Praxis der berührten
  Kostenarten.
- Migration 0097: `eigene_abrechnung_position.von_hand`, nicht null, Vorgabe
  falsch. Die Zugriffsregeln bleiben, wie sie sind, weil keine neue Tabelle
  und kein neuer Verweis entsteht.
- Die Oberfläche baut Nico (CODEOWNERS): auf der Karte einer übernommenen
  Abrechnung „Berichtigen“, je Zeile Kostenart und Schlüssel, „Zeile
  nachtragen“, den Vermerk „von Hand“ und die Sätze aus der Antwort.
- Hängt mit ADR 0308 zusammen (Issue #656, eigene Einreichung): Dort werden
  Zeilen ohne eindeutige Kostenart vor einer Übernahme ohne Karte gefragt.
  Hier werden sie nach jeder Übernahme berichtigt.
- 2026-10-06, beim Bau: Ohne gewählten Schlüssel leitet die Praxis ihn aus der
  Zeile ab wie `praxisvorschlag` (`schluesselFuerPraxis`, ADR 0280), also auch
  aus „Direktzuord.“. Eine Direktzuordnung braucht die Wohnung des Blattes,
  sonst geht die Kostenart nicht in die Praxis und die Antwort nennt sie
  (`ausgelassen`, `ohne_wohnung`). Herkunft `vermieter`, Begründung „mit der
  Abrechnung berichtigt“, rein in `praxisAusBerichtigung`.
- 2026-10-06, beim Bau: Die Kostenarten einer Zeile werden ganz ersetzt, und
  `kostenart_id` an der Zeile wird geleert. Sonst käme über den Rückfall aus
  ADR 0215, Punkt 8 eine alte Kostenart zurück, wenn die Liste leer ist.
- 2026-10-06, beim Bau: Eine Bestätigung der Praxis aus einer Berichtigung
  steht im Protokoll als `umlagepraxis.bestaetigt` am Objekt, mit dem Beleg
  daneben. Die Rechenprobe läuft über die Beträge der Wohnung, wie beim Lesen.
- 2026-10-06, Durchsicht 1: Jeder Lesezugang einer übernommenen Abrechnung
  liest `von_hand`. Migration 0097 muss deshalb **vor** dem Zusammenführen des
  Codes eingespielt sein, sonst scheitert jedes Öffnen einer übernommenen
  Abrechnung. 0097 liegt hinter einer Lücke (0094 bis 0096 auf anderen
  Zweigen); wer sie vorher einspielt, braucht danach für die kleineren
  Nummern `supabase db push --include-all` (ABLAUF.md).
- 2026-10-07: ADR 0308 (Issue #656), auf die der Punkt „Hängt mit ADR 0308
  zusammen“ verweist, ist nie eingereicht worden. Lasse hat ihre Zweige am
  2026-10-07 verworfen, nachdem ADR 0313 #656 anders gelöst hatte. Die
  Nummer 0308 bleibt frei. Zeilen ohne eindeutige Kostenart einer ohne Karte
  übernommenen Abrechnung werden nach dieser Entscheidung berichtigt, nicht
  vorher gefragt.

## Offene Punkte

- [ ] Die Bezugsgrößen des Blattes bleiben unberichtigbar wie in ADR 0240,
      Offene Punkte.
