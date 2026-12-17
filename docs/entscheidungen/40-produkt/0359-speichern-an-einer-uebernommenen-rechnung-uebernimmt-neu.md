---
id: 0359
titel: Speichern an einer übernommenen Rechnung nimmt die Übernahme zurück und übernimmt neu, in einem Schritt und erst nach der Prüfung des neuen Stands; ändert sich nur der Kopf, bleiben die Kostenzeilen unberührt
status: entschieden
datum: 2026-10-14
bereich: produkt
betrifft:
  - lib/server/bestaetigen.ts
  - lib/server/feldabgleich.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
  - app/anbindung/http.ts
grundlage: []
verwandt: [0054, 0173, 0255, 0287, 0306, 0329, 0334]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-12 hat Lasse an einer schon übernommenen Rechnung die falsche
Rechnungsnummer entfernt und auf „Speichern“ gedrückt (Issue #1039, Punkt 3,
Notiz 15). Oben auf der Seite erschien: „Dieser Beleg ist bereits als geprüft
gespeichert. Ein zweites Bestätigen würde die vorhandenen Positionen
verdoppeln.“ Er wusste danach nicht, ob gespeichert war. Es war nicht
gespeichert: der Server weist ein zweites Bestätigen ab, bevor er etwas
schreibt (`bereits_bestaetigt`).

Einen Weg, eine übernommene Rechnung zu ändern, gibt es in der Maske nicht.
Bis ADR 0306 gab es das Häkchen „Geprüft“; wer es abwählte, speicherte über
den Entwurf, und der nimmt die Bestätigung zurück und schreibt neu
(ADR 0255). Mit dem Häkchen ist dieser Weg weggefallen, ohne dass eine
Entscheidung das wollte. Das Zurücknehmen selbst hat in der Oberfläche nur
noch einen Aufrufer, „Rechnung entfernen“.

Lasse hat am 2026-10-13 entschieden: „‚Speichern‘ nimmt die Übernahme zurück
und übernimmt neu, in einem Klick, mit Hinweis, falls eine freigegebene
Abrechnung betroffen ist.“ Am 2026-10-14, auf die Fragen dazu:

- Ändert sich nur Rechnungsnummer, Lieferant oder Notiz, wird ohne
  Zurücknehmen gespeichert: „ja“.
- Der Hinweis zur freigegebenen Abrechnung kommt nach dem Speichern, nicht als
  Rückfrage davor: „ja sollte aber ab heuet nie vorkommen weil die
  abrechnungen die gerade erstellt werden nur tests sind und nicht an den
  mierter gehen.“

## Entscheidung

**1. Speichern an einer übernommenen Rechnung übernimmt neu, in einem
Schritt.** Der Server nimmt den neuen Stand der Rechnung an und macht daraus,
in dieser Reihenfolge:

1. **Prüfen ohne zu schreiben.** Alle Mängel, die eine Übernahme abwiese,
   werden gegen den neuen Stand geprüft. Gibt es welche, bleibt der alte Stand
   unberührt, und die Mängel kommen zurück wie bei der ersten Übernahme.
2. **Zurücknehmen und neu übernehmen.** Erst dann nimmt der Server die
   Übernahme zurück und übernimmt den neuen Stand.
3. **Scheitert das Neuübernehmen trotzdem**, stellt der Server den alten Stand
   wieder her und sagt, dass nicht gespeichert ist.

Der Vermieter drückt einmal „Speichern“. Eine Absage „bereits bestätigt“ gibt
es auf diesem Weg nicht.

**2. Ändert sich nur der Kopf, bleiben die Kostenzeilen unberührt.** Sind
gegenüber dem gespeicherten Stand nur Rechnungsnummer, Lieferant oder Notiz
geändert, schreibt der Server diese Felder und nimmt nichts zurück. Jede andere
Änderung, auch am Rechnungsdatum oder an der Zahlungsangabe der Maske, geht den
Weg aus Punkt 1, weil sie Kostenzeilen oder ihre Einordnung ins Jahr berühren
kann. Die Zahlungsangabe über ihren eigenen Weg (ADR 0355, Punkt 7) bleibt, wie
sie ist.

**3. Freigegebene Abrechnungen werden nach dem Speichern genannt.** Trifft die
Änderung ein Jahr, für das eine Abrechnung freigegeben ist, hält das nichts auf
(ADR 0287). Die Antwort nennt die freigegebenen Fassungen, und die Maske zeigt
den Hinweis am Knopf.

**4. Der Feldabgleich hält die neue Fassung fest**, wie bei der ersten
Übernahme (ADR 0173): der vorgeschlagene Wert bleibt der der Lesung, der
eingegebene ist der neue.

## Begründung

Eine Korrektur nach der Übernahme ist der Normalfall, nicht der Randfall: wer
eine Rechnung später noch einmal ansieht, findet etwas. Der Vermieter will
dann speichern und nicht wissen, dass dahinter eine Bestätigung zurückgenommen
und neu gesetzt wird.

Erst prüfen, dann zurücknehmen ist die Reihenfolge aus ADR 0255 für den
Entwurf. Ohne sie stünde nach einem abgewiesenen Speichern eine zurückgenommene
Rechnung da, die in keiner Abrechnung mehr zählt, und der Vermieter hätte durch
eine kleine Korrektur eine ganze Rechnung verloren. Das Speichern über mehrere
Tabellen ist nicht atomar (Issue #700); deshalb sichert Punkt 1.3 den Fall,
den die Prüfung nicht vorhersieht, in der Reihenfolge des Codes.

Nur der Kopf berührt keine Kostenzeile und keine Abrechnung. Ihn über
Zurücknehmen und Neuübernehmen zu speichern, wäre ein Umweg mit einem Risiko
ohne Anlass.

Der Hinweis zur freigegebenen Abrechnung kommt danach, weil eine Freigabe
seit ADR 0287 keinen Beleg sperrt; eine Rückfrage davor wäre die Sperre in
anderer Gestalt. Im Testkonto kommt er nicht vor, solange keine Abrechnung an
einen Mieter geht.

## Verworfene Alternativen

**Ein eigener Knopf „Übernahme zurücknehmen“ neben „Speichern“**, wie der
Meldungskatalog ihn vorsieht. Zwei Klicks für eine Korrektur, und wer ihn nicht
findet, steht wieder vor der Absage.

**Das Häkchen „Geprüft“ zurück.** ADR 0306 hat es abgeschafft; bestätigt wird
mit dem Übernehmen.

**Zurücknehmen und neu übernehmen ohne vorherige Prüfung.** Siehe Begründung.

**Eine Rückfrage vor dem Speichern, wenn eine Abrechnung freigegeben ist.**
Lasse hat den Hinweis danach gewählt.

## Folgen

- Der Server bekommt einen Weg, eine übernommene Rechnung mit neuem Stand zu
  speichern, und unterscheidet dabei den Kopf von allem anderen. Der bisherige
  Weg des Bestätigens weist ein zweites Bestätigen weiter ab.
- Die Anbindung ruft für eine übernommene Rechnung diesen Weg und gibt die
  freigegebenen Fassungen weiter, statt sie zu verwerfen.
- Die Maske: „Speichern“ an der übernommenen Rechnung, Fehler und Hinweis am
  Knopf statt oben über dem Blatt (Nico). Texte als Platzhalter, Wörter nach
  ADR 0334 („Übernahme“).
- Im lokalen Testfall gilt Ablauf C3: Nummer leeren und speichern, gespeichert
  in einem Klick, keine Meldung „würde verdoppeln“.

## Offene Punkte

- Ob eine Korrektur nach der Übernahme im Verlauf der Rechnung als Berichtigung
  sichtbar sein soll, ist nicht entschieden.
