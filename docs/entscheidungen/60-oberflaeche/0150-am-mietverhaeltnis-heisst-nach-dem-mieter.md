---
id: 0150
titel: Was an einem Mietverhältnis hängt, heißt nach dem Mieter, jedes andere Blatt nach der Wohnung
status: entschieden
datum: 2026-09-21
bereich: oberflaeche
betrifft:
  - lib/beleg/benennung.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - components/blattpruefer.tsx
grundlage: []
verwandt: [0066, 0091]
ersetzt: 0113
geprueft: entfaellt
---

## Kontext

ADR 0113 hat am 2026-09-18 entschieden, dass ein abgelegtes Blatt seinen Namen
aus dem Gelesenen bekommt, und dabei festgelegt: an dritter Stelle steht die
Wohnung, die Wohnung ist das Geschoss, und nur wenn das Geschoss fehlt, tritt
der Hauptmieter an seine Stelle. Die Begründung stand unter der Überschrift
„Das Geschoss vor dem Mieternamen": es ändert sich nicht, wenn jemand auszieht,
und zwei Blätter derselben Wohnung gehören zusammen, auch wenn zwischen ihnen
ein Mieterwechsel liegt.

Am 2026-09-20 hat der Projektinhaber einen Mietvertrag hochgeladen und einen
anderen Namen erwartet. Wörtlich: „Ich will das, wenn irgendeine random
Foto-Datei mit random Namen hochgeladen wird, sie dann automatisch in
Mietvertrag, Straße …, Herr/Frau … genannt wird." Festgehalten als Issue #246.

Die Begründung aus 0113 ist damit nicht widerlegt — sie ist zu weit gefasst.
Sie gilt für Blätter, die am Haus hängen. Ein Mietvertrag hängt nicht am Haus,
er hängt an einem Menschen.

Beim Schreiben dieser Entscheidung ist aufgefallen, dass er nicht allein steht:
eine **Mietanpassung** ist dasselbe Blatt in einem späteren Jahr, an dieselbe
Person gerichtet. Issue #246 nennt sie nicht. Der Projektinhaber hat sie am
2026-09-21 auf Nachfrage ausdrücklich aufgenommen.

## Entscheidung

Jedes Blatt trägt einen Namen, der aus dem Gelesenen gebildet wird. Der Aufbau:

```
Mietvertrag – Grünleswiesen 21 – Anna Berger
Mietanpassung – Grünleswiesen 21 – Anna Berger
Rechnung 3 – Grünleswiesen 21
Betriebskostenabrechnung – Grünleswiesen 21 – W2 – 24/25
Mahnung – Grünleswiesen 21 – 1. OG
```

**Der Regelfall** ist `Dokumentart – Anschrift – Wohnung`.

**Was an einem Mietverhältnis hängt, trägt an dritter Stelle den Hauptmieter**
— mit Vor- und Nachnamen und ohne Anrede. Das sind **Mietvertrag und
Mietanpassung**. Fehlt der Mieter, tritt das Geschoss an seine Stelle.

**Bei jedem anderen Blatt steht dort das Geschoss.** Fehlt es, tritt der
Hauptmieter an seine Stelle. Das ist die Regel aus ADR 0113, unverändert.

**Fehlt Anschrift oder Wohnung**, bleibt das vorhandene Stück hinter der
Dokumentart stehen. **Fehlt beides**, trägt das Blatt eine laufende Nummer:
`Mietvertrag 1`, `Mietvertrag 2`.

**Rechnungen tragen immer eine Nummer**, auch mit Anschrift:
`Rechnung 1 – Anschrift`.

**Die Betriebskostenabrechnung trägt statt der Wohnung ihr Jahr.** Deckt sich
ihr Zeitraum mit dem Kalenderjahr, steht er vierstellig (`2024`), sonst
zweistellig über den Wechsel (`24/25`). Das Jahr wird **aus dem Zeitraum
abgeleitet** und nicht erfragt.

**Eine Einheitenkennung erscheint nur**, wenn dem Vermieter in diesem Haus mehr
als eine Wohnung gehört.

**Die Anschrift nimmt das zugeordnete Haus**, nicht das Blatt. Erst ohne
Zuordnung zählt, was gelesen wurde.

**Ein gelesenes Feld zählt, solange es nicht nachweislich schwach ist**: liegt
die kleinste Wortsicherheit seiner Fundstelle unter `SCHWELLE_KLAR`, gibt es das
Feld für den Namen nicht. Ein Feld ganz ohne Verankerung wird genommen.

**Der Name wird nicht gespeichert**, sondern bei jeder Abfrage neu gebildet.
`original_dateiname` bleibt daneben stehen und bleibt, was der Vermieter
hochgeladen hat.

## Begründung

**Zwei Blätter gehören einem Menschen, alle anderen dem Haus.** Eine Rechnung,
ein Gebührenbescheid, eine Betriebskostenabrechnung hängen an der Immobilie und
überdauern jeden Mieter. Mietvertrag und Mietanpassung sind die Ausnahme: sie
sind Urkunden über ein Verhältnis zwischen zwei Menschen, und danach werden sie
auch gesucht. Die Regel aus 0113 war nicht falsch, sie kannte diese Ausnahme
nur nicht.

**Der Mieterwechsel ist hier kein Einwand, sondern der Zweck.** 0113
argumentierte, zwei Blätter derselben Wohnung fielen nach einem Mieterwechsel
auseinander, wenn sie den Mieternamen trügen. Für Vertrag und Anpassung ist
genau das richtig: der alte und der neue Vertrag sind zwei verschiedene Sachen,
und sie sollen im Namen auseinanderfallen. Zusammen gehören sie über die
Wohnung, und die steht im System, nicht im Dateinamen.

**Das Geschoss unterscheidet oft gar nichts.** In einem Haus mit zwei Wohnungen
im ersten Obergeschoss heißen beide Verträge „1. OG". Der Name soll
unterscheiden; das ist seine einzige Aufgabe.

**Keine Anrede.** Der Projektinhaber schrieb „Herr/Frau …". In keinem gelesenen
Feld steht eine Anrede — sie wäre aus dem Vornamen geraten. Ein geratenes
„Frau" an einem Dokument ist schlimmer als kein Wort: es sieht aus wie eine
Angabe vom Blatt. Aus demselben Grund steht der Name vollständig da, mit
Vornamen, und nicht nur mit Nachnamen.

**Ersetzen, nicht danebenstellen.** „Mietvertrag – Grünleswiesen 21 – 1. OG –
Anna Berger" bliebe auch nach einem Mieterwechsel sortierbar und ist die
sicherere Wahl. Sie ist aber nicht die gewünschte: die Vorgabe nennt drei
Stücke, nicht vier, und ein Name, der alles mitnimmt, hört auf, ein Name zu
sein. Wer die Wohnung sucht, hat die Wohnungsansicht.

**Die Grenze läuft am Mietverhältnis und nicht an einer Liste von Arten.** Der
Code fragt deshalb, ob eine Dokumentart an einem Mietverhältnis hängt, und
nicht, ob sie „Mietvertrag" heißt. Kommt eine dritte solche Art dazu — eine
Kündigung, ein Übergabeprotokoll —, steht die Frage schon richtig da.

## Verworfene Alternativen

**Nur den Mietvertrag umstellen.** Der Wortlaut von #246 nennt allein ihn, und
die erste Fassung dieser Entscheidung ist ihm gefolgt und hat die Mietanpassung
als offenen Punkt geführt. Verworfen auf Festlegung des Projektinhabers vom
2026-09-21: dieselbe Person, dieselbe Suche, dasselbe Argument. Ein offener
Punkt, dessen Antwort man schon kennt, ist kein offener Punkt, sondern eine
liegengelassene Hälfte.

**Geschoss und Mieter nebeneinander.** Der längere Name aus dem
Lösungsvorschlag in #246. Verworfen, siehe oben: vier Stücke sind kein Name
mehr. Er bleibt die Rückfalloption, falls sich zeigt, dass Verträge über die
Wohnung gesucht werden — dann ist es eine Zeile.

**Eine Anrede raten.** Aus dem Vornamen ableitbar und für den gewünschten
Wortlaut nötig. Verworfen: das Produkt rät nicht an Stellen, an denen es wie
eine gelesene Angabe aussieht. Dieselbe Linie wie bei jedem anderen Feld, das
unter der Schwelle aus dem Namen fällt, statt geschätzt zu werden.

**Auch die Mahnung aufnehmen.** Sie ist die einzige weitere Art, die an einen
Mieter gehen kann. Verworfen, weil sie ebenso oft von einem Lieferanten kommt:
die Dokumentart sagt nicht, in welche Richtung sie läuft. Wo die Zuordnung
nicht feststeht, bleibt es beim Haus.

**ADR 0113 nur ergänzen.** Wäre billiger gewesen. Geht nicht: Entscheidung und
Begründung einer ADR sind unveränderlich und maschinell geschützt
(`scripts/adr-unveraendert.mjs`), und die geänderte Aussage steht in beiden.
Eine Ergänzung daneben hätte zwei widersprechende Regeln nebeneinander gestellt
— die Lage, die ADR 0105 im Prüfstatus gerade erst aufgelöst hat.

**Den Namen doch speichern**, damit der Vermieter ihn von Hand ändern kann.
Bleibt verworfen, mit derselben Begründung wie in 0113: ein gespeicherter Name
veraltet in dem Moment, in dem ein Blatt besser gelesen oder endlich einem Haus
zugeordnet wird.

## Folgen

- 2026-09-21: In `lib/beleg/benennung.ts` steht die Menge der Dokumentarten, die
  an einem Mietverhältnis hängen, unter eigenem Namen. Die Regel bleibt rein und
  ohne Datenbank prüfbar; der Server liefert `hauptmieter` und `geschoss`
  unverändert wie bisher.
- 2026-09-21: Wer ein solches Blatt hochlädt, dessen Mietername unter
  `SCHWELLE_KLAR` gelesen wurde, bekommt weiter das Geschoss zu sehen. Der Name
  wird also nicht schlechter, wenn das Lesen schlecht war — er fällt auf die
  alte Regel zurück.
- 2026-09-21: Bestehende Namen ändern sich rückwirkend, weil sie nicht
  gespeichert sind. Ein Vertrag, der gestern „1. OG" hieß, heißt ab dem
  Einspielen „Anna Berger". Das ist gewollt und die Kehrseite derselben
  Entscheidung, die Namen von selbst besser werden lässt.
- 2026-09-21: Zehn Kommentare in `app/` und `components/` verweisen auf
  ADR 0113, einer davon mit dem nun falschen Beispiel
  (`app/anbindung/typen.ts`). Sie liegen im Bereich der Oberfläche und sind hier
  nicht mitgezogen.
- 2026-09-21: Diese Entscheidung kommt zusammen mit ihrem Code in **einer**
  Einreichung, entgegen `ABLAUF.md` („Eine Einreichung mit einer Entscheidung
  enthält keinen Code"). Ausdrückliche Festlegung des Projektinhabers vom
  2026-09-21, nachdem auf die Regel und ihren Grund hingewiesen worden war. Die
  Folge ist bekannt und hingenommen: die wartende Freigabe für die Entscheidung
  sperrt auch den Code.

## Offene Punkte

Alle drei sind aus ADR 0113 übernommen und weiterhin offen.

- 2026-09-18: Ein Blatt lässt sich nicht von Hand umbenennen. Das ist die
  Kehrseite davon, den Namen nicht zu speichern, und trifft den Fall, in dem
  die Erkennung danebenliegt und der Vermieter es besser weiß.
- 2026-09-18: Beim Herunterladen trägt die Datei weiterhin ihren
  ursprünglichen Namen. Ob der abgeleitete Name dorthin durchschlagen soll, ist
  offen — er enthält Umlaute und Halbgeviertstriche, und was davon in einem
  Dateinamen tragbar ist, ist eine eigene Frage.
- 2026-09-18: `SCHWELLE_KLAR` bleibt gesetzt und nicht gemessen. Sie steht an
  einer Stelle, an der ihr Wert mehr entscheidet als zuvor — der offene Punkt
  in ADR 0091 wiegt damit schwerer.
