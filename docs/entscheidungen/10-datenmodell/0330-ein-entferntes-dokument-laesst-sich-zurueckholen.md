---
id: 0330
titel: Ein entferntes Dokument lässt sich eine Viertelstunde lang vollständig zurückholen, und Entfernen fragt deshalb nicht mehr nach
status: entschieden
datum: 2026-10-09
bereich: datenmodell
betrifft:
  - lib/server/belege.ts
  - lib/server/beiseite.ts
  - app/api/belege/[id]/route.ts
  - app/api/belege/[id]/aufteilen/route.ts
grundlage: []
verwandt: [0005, 0187, 0191, 0218, 0265]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Einrichtungslauf vom 2026-10-08 hat Lasse 36 Verträge und Schreiben
hochgeladen und dabei mehrere Dokumente wieder entfernt (#921). Drei Befunde:

- Ein entferntes Dokument ist endgültig weg, mit allem, was daraus gelesen
  wurde. Wer sich verklickt, lädt neu hoch und bezahlt das Lesen ein zweites
  Mal. Seit #359 (PR #362) fragt die Seite deshalb zweimal nach: „Das lässt
  sich nicht rückgängig machen.“
- Ein Dokument aus zwei richtig zusammengelegten Schreiben ließ sich nur Datei
  für Datei entfernen, jedes Mal mit Rückfrage. Lasse: „Wenn ein Dokument
  entfernt ist sollte unten links oder rechts für 7 bis 10 sekunden stehen xy
  entfernt zurückholen.“
- Das Entfernen selbst dauerte 3,4 Sekunden, sieben Netzaufrufe nacheinander.

Technisch ist das meiste für ein Zurückholen schon da. Seit ADR 0265 hält der
Verlauf jede gelöschte Zeile fest, auch was per Kaskade mitgeht, und die Datei
eines entfernten Belegs liegt unter `<konto>/entfernt/`. Gedacht war beides als
Spur für die Messung, nicht als Weg zurück.

Nico hat am 2026-10-09 entschieden, dass das Zurückholen über den Server läuft
und nicht allein in der Oberfläche: Ein Entfernen, das beim Neuladen der Seite
doch nicht abgeschickt wird, verwirrt mehr als eines, das sich sicher
zurückholen lässt. Lasse hat am selben Tag die Fragen dazu beantwortet.

## Entscheidung

**1. Jedes Entfernen eines nicht bestätigten Dokuments oder einer Datei daraus
lässt sich 15 Minuten lang zurückholen.** Das gilt für jeden Weg, der entfernt:
das Entfernen einer Datei und das Aufteilen mit `entfernen`, also auch
„Ganzes Dokument entfernen“. Die Antwort nennt die Kennung zum Zurückholen und
bis wann es geht. Der Hinweis auf dem Bildschirm steht nur einige Sekunden; die
Viertelstunde ist ein Puffer für ein langsames Netz und ein zweites Fenster,
kein Papierkorb.

**2. Zurückholen stellt den Stand vor dem Entfernen her.** Es kommen zurück:
- jede entfernte Datei mit ihrer Zeile und allem, was mit ihr gelöscht wurde,
  also Lesungen und Abgleiche;
- ihre Datei aus `entfernt/`;
- die Verweise anderer Zeilen auf sie, die beim Entfernen geleert wurden;
- Seiten, die beim Entfernen ihres Kopfes zu eigenen Dokumenten wurden: Sie
  hängen wieder am Dokument und tragen wieder ihre alte Lesung. Was seitdem neu
  aus ihnen gelesen wurde, wird verworfen.

**3. Was der Vermieter seitdem selbst getan hat, bleibt.** Hat er eine
freigewordene Seite bestätigt, zugeordnet oder berichtigt, bleibt sie ein
eigenes Dokument mit seinen Angaben, und nur der Rest kommt zurück. Was in
derselben Handlung abgespalten wurde, bleibt abgespalten.

**4. Das Dokument wird wirklich entfernt und nicht nur versteckt.**
Zurückgeholt wird aus dem Verlauf (ADR 0265) und aus `entfernt/`.

**5. Abgesagt wird nur, wenn die 15 Minuten um sind.** Ein zweites Zurückholen
derselben Entfernung ist kein Fehler; es antwortet mit Erfolg und ändert nichts.

**6. Die Rückfrage beim Entfernen eines nicht bestätigten Dokuments
entfällt**, an jeder Stelle. An ihre Stelle tritt der Hinweis mit
„zurückholen“. Das ersetzt die Rückfrage aus #359. Bestätigte Dokumente werden
wie bisher nicht entfernt (ADR 0218, Punkt 7).

**7. Entfernen antwortet, sobald die Zeilen gelöscht sind.** Die Datei
beiseitezulegen und die Anzeigefassungen zu löschen läuft danach.

## Begründung

**Ein Verklicken soll nichts kosten.** Die Rückfrage schützt nur vor einem
Klick, den man gar nicht machen wollte, und sie kostet bei jedem gewollten
Klick Zeit. Bei 36 Dokumenten in einer Einrichtung ist das gewollte Entfernen
der Normalfall. Zurückholen schützt auch vor dem Fall, den eine Rückfrage nicht
fängt: dass man erst danach merkt, das falsche Dokument erwischt zu haben.

**Aus dem Verlauf und nicht durch Verstecken.** Ein verstecktes Dokument müsste
jede Stelle überspringen, die Dokumente zeigt, liest oder zählt. Vergisst eine
Stelle das, zeigt sie ein Dokument, das es nicht mehr gibt. Das ist dieselbe
Falle wie beim Kopfblatt, an dem jede Abfrage `teil_von is null` braucht. Der
Verlauf dagegen ändert nichts an den Wegen, die lesen; er fängt über den
Auslöser auch alles ein, was per Kaskade mitgeht.

**Die Arbeit des Vermieters geht vor dem Zurückholen.** Ein Zurückholen, das
eine bestätigte Seite wieder unter ein Dokument hängt und ihre alte Lesung
zurückschreibt, würde verwerfen, was er geprüft hat. Lasse am 2026-10-09: was
bestätigt oder eingetippt wurde, soll stehen bleiben. Neu Gelesenes dagegen ist
nur eine Maschinenlesung derselben Seite. Es zu verwerfen kostet einen bezahlten
Aufruf und nichts, was ein Mensch getan hat.

**Eine Viertelstunde und nicht länger.** Länger, als der Hinweis steht, kommt
niemand an den Knopf. Je länger das Fenster ist, desto öfter ist inzwischen
etwas auf dem Dokument aufgebaut. Ein Papierkorb mit „zuletzt entfernt“ wäre
eine eigene Entscheidung.

**Die Antwort wartet nicht auf das Aufräumen.** Der Hinweis soll erscheinen,
sobald das Dokument weg ist, nicht nach dem Verschieben der Datei. Die Regel aus
ADR 0218, erst die Zeile und dann die Dateien, bleibt: An der Reihenfolge ändert
sich nichts, nur wartet die Antwort nicht mehr auf den zweiten Teil.

## Verworfene Alternativen

**Zurückholen nur in der Oberfläche:** Der Entfernen-Aufruf geht erst nach den
Sekunden des Hinweises ab, und „zurückholen“ bricht ihn ab. Verworfen von Nico:
Beim Neuladen oder Verlassen der Seite in dieser Zeit ist offen, ob entfernt
wurde, und Prüfseite und Dokumentseite bräuchten je einen eigenen Weg.

**Verstecken und nach 15 Minuten wirklich löschen.** Verworfen aus dem Grund
oben. Dazu kommt: Es gibt keinen Dienst, der nach 15 Minuten von selbst löscht
(ADR 0005), also müsste jemand anderes es nebenbei tun.

**Die Rückfrage behalten und zusätzlich zurückholen.** Verworfen: Die Rückfrage
sagt „lässt sich nicht rückgängig machen“, und das stimmt dann nicht mehr. Zwei
Sicherungen hintereinander machen das gewollte Entfernen langsamer, ohne vor
etwas Weiterem zu schützen.

**Bei jeder Änderung seit dem Entfernen absagen.** Das war der erste Entwurf.
Verworfen von Lasse: Was der Vermieter getan hat, soll stehen bleiben, und der
Rest soll trotzdem zurückkommen.

## Folgen

- Der Verlauf aus ADR 0265 ist nicht mehr nur Spur, eine Funktion hängt an ihm.
  Eine spätere Löschfrist (offener Punkt dort) muss die Viertelstunde abwarten.
- Die Antworten von Entfernen und Aufteilen tragen die Kennung zum Zurückholen
  und die Frist. Die Oberfläche zeigt je Entfernung einen eigenen Hinweis mit
  dem Namen des Dokuments; mehrere stehen übereinander (Lasse zu Frage M in
  #921).
- Die Datei kann beim Zurückholen noch an ihrem alten Ort liegen, wenn das
  Aufräumen nach der Antwort noch nicht durch ist. Das Zurückholen rechnet
  damit.
- Die Anzeigefassungen kommen nicht zurück. Sie entstehen beim ersten Abruf
  des Blattes neu (ADR 0187).

## Offene Punkte

- **Ein bestätigtes Dokument** lässt sich weiterhin nicht entfernen, ohne vorher
  die Bestätigung zurückzunehmen. Ob auch das zurückzuholen sein soll, ist nicht
  gefragt.
