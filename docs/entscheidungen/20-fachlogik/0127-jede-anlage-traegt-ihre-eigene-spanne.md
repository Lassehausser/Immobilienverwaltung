---
id: 0127
titel: Heizung und Warmwasser tragen je eine eigene Spanne, und die beiden Prozentsätze addieren sich nicht
status: entschieden
datum: 2026-09-19
bereich: fachlogik
betrifft:
  - supabase/migrations/0001_initial_schema.sql
  - lib/server/stammdaten.ts
  - lib/umlagepruefung.ts
  - components/objektformular.tsx
  - components/pruefbildschirm.tsx
  - app/erfassung.tsx
  - docs/fachwissen/verteilerschluessel.md
grundlage:
  - "§ 7 Abs. 1 HeizkostenV"
  - "§ 8 Abs. 1 HeizkostenV"
  - "§ 9 HeizkostenV"
verwandt: [0049, 0100, 0101, 0105, 0106]
ersetzt:
geprueft: nein
---

## Kontext

Das Objekt führt seit Migration 0001 zwei Felder mit derselben Bedingung:

    verbrauchsanteil_heizung      numeric(3,2) not null default 0.70
      check (verbrauchsanteil_heizung between 0.50 and 0.70),
    verbrauchsanteil_warmwasser   numeric(3,2) not null default 0.70
      check (verbrauchsanteil_warmwasser between 0.50 and 0.70),

Beide stehen vorbelegt auf 0,70, dem oberen Rand. Beim Testdurchlauf am
2026-09-18 kam die Frage auf, ob das überhaupt zulässig ist: zwei Positionen,
jede mit 70 Prozent verbrauchsabhängig. Die Vermutung dahinter war, die beiden
Prozentsätze könnten sich auf dieselbe Gesamtsumme beziehen und sich deshalb
gegenseitig begrenzen.

Die Frage ist nicht theoretisch. Sie entscheidet, ob die Software eine
Eingabe zulassen darf, die sie heute vorbelegt, und ob ein Hinweis fehlt.

Anlass war zugleich, dass Nico Infoblöcke an die beiden Felder baut. Ein
Erklärungstext, der die Bezugsgröße nicht nennt, verschiebt genau diese
Unklarheit in die Oberfläche.

## Entscheidung

Der Verbrauchsanteil ist ein Anteil an den Kosten **einer** Anlage. Heizung und
Warmwasser haben je einen eigenen Kostentopf und je eine eigene Spanne von 50
bis 70 Prozent. 70 Prozent bei der Heizung und 70 Prozent beim Warmwasser sind
nebeneinander zulässig.

Die Software führt die beiden Werte deshalb weiterhin als zwei voneinander
unabhängige Felder. Es gibt keine Prüfung über die Summe der beiden, weder in
der Datenbank noch im Servercode noch in der Oberfläche.

Jeder Erklärungstext an diesen Feldern nennt die Bezugsgröße ausdrücklich.

## Begründung

Die Verordnung bildet zwei getrennte Kostentöpfe, und das steht im ersten
Halbsatz beider Vorschriften.

§ 7 Abs. 1 S. 1 HeizkostenV beginnt mit „Von den Kosten des Betriebs der
zentralen Heizungsanlage“. § 8 Abs. 1 HeizkostenV beginnt mit „Von den Kosten
des Betriebs der zentralen Warmwasserversorgungsanlage“. Zwei Vorschriften,
zwei Bezugsgrößen, in jeder dieselbe Spanne von mindestens 50 und höchstens 70
vom Hundert.

Der Fall, in dem beide Kostenarten aus einer Quelle kommen, ist ausdrücklich
geregelt und bestätigt die Lesart. § 9 HeizkostenV teilt die einheitlich
entstandenen Kosten einer verbundenen Anlage zuerst in einen Wärmeanteil und
einen Warmwasseranteil auf; die auf das Warmwasser entfallende Wärmemenge wird
dafür mit einem Wärmemengenzähler gemessen. Erst danach greifen die
Prozentsätze: der Wärmeanteil wird nach § 7 Abs. 1 verteilt, der
Warmwasseranteil nach § 8 Abs. 1. Nach der Teilung ist jeder Anteil für sich
die volle Bezugsgröße.

Es gibt in der Verordnung keinen Satz, der die beiden Prozentsätze zueinander
in Beziehung setzt oder ihre Summe begrenzt.

Dazu kommt ein Gegenbeweis aus der Praxis. § 7 Abs. 1 S. 2 HeizkostenV
schreibt für eine ganze Gebäudegruppe 70 Prozent zwingend vor. Wären die beiden
Werte Anteile derselben Summe, bliebe für das Warmwasser in diesen Gebäuden
nichts übrig, und die Mindestvorgabe von 50 Prozent aus § 8 Abs. 1 wäre nicht
erfüllbar. Eine Auslegung, die zwei zwingende Vorschriften gegeneinander
stellt, scheidet aus.

**Prüfstatus dieser Begründung: `sekundaer`.** Der Wortlaut ist am 2026-09-19
über Gesetzestextspiegel gelesen worden. Die Primärquelle
`gesetze-im-internet.de` war aus der Arbeitsumgebung nicht erreichbar, die
Netzwerkregel hat den Zugriff abgelehnt. Was zum Heben auf `belegt` fehlt,
steht unter Offene Punkte.

## Verworfene Alternativen

**Eine gemeinsame Spanne über beide Positionen.** Das war die Vermutung, die
die Frage ausgelöst hat. Sie scheitert am Wortlaut beider Vorschriften und an
§ 9 HeizkostenV, der die Teilung der gemeinsamen Kosten eigens regelt. Eine
gemeinsame Spanne hätte auch kein Feld: die Datenbank kennt zwei Spalten, und
die Abrechnung des Messdienstes weist beide Töpfe getrennt aus.

**Ein Hinweis, sobald beide Werte auf 70 stehen.** Das wäre ein Fehlalarm bei
der häufigsten und zugleich vorbelegten Eingabe. Ein Hinweis, der beim
Normalfall erscheint, wird nach dem zweiten Mal weggeklickt und entwertet die
übrigen Hinweise gleich mit.

**Die Vorbelegung von 0,70 auf einen mittleren Wert ziehen.** Erwogen, weil
eine Vorbelegung am äußersten Rand der Spanne wie eine Empfehlung aussieht. Sie
bleibt trotzdem, denn 70 Prozent sind in einem Teil der Gebäude zwingend, und
jeder andere Vorschlag wäre genauso geraten. Der richtige Ort dafür ist der
Erklärungstext, der sagt, wo der Wert wirklich herkommt.

## Folgen

2026-09-19: **Am Code ändert sich nichts.** Datenbank, Servercode und
Oberfläche prüfen die beiden Felder schon heute einzeln. Diese Entscheidung
hält fest, dass das richtig ist, und schützt es vor einer gut gemeinten
Summenprüfung.

2026-09-19: **Die Infoblöcke bekommen eine Pflichtangabe.** Jeder Text an
diesen beiden Feldern nennt, worauf sich der Prozentsatz bezieht, und sagt, dass
der Wert aus der Heizkostenabrechnung kommt statt aus einer Schätzung. Die
fertigen Sätze gehen als Änderungswunsch an die Oberfläche; was dort steht,
entscheidet nach ADR 0049, wem der Bereich gehört.

2026-09-19: `docs/fachwissen/verteilerschluessel.md` Abschnitt 4 trägt die
Aussage als eigene Zeile mit ihrem Prüfstatus.

## Offene Punkte

2026-09-19: **Zum Heben auf `belegt` fehlt ein Blick in die Primärquelle.**
Zu lesen sind drei Stellen: der erste Halbsatz von § 7 Abs. 1 S. 1, der erste
Halbsatz von § 8 Abs. 1 und § 9 Abs. 4, der die geteilten Anteile an § 7 Abs. 1
und § 8 Abs. 1 zurückverweist. Solange das nicht geschehen ist, bleibt die
Prüfregel `verbrauchsanteil_ausser_spanne` stumm, denn scharf ist allein
`belegt` (ADR 0105).

2026-09-19: **Die Spanne wird an drei Stellen hart erzwungen und an der vierten
stumm.** Die Datenbank lehnt eine Zeile außerhalb 0,50 bis 0,70 ab, der
Servercode nennt einen Satz dazu, die Oberfläche färbt das Feld rot. Die
Prüfregel dagegen schweigt, weil ihre Grundlage `ungeprueft` ist. Der Vermieter
kommt also gar nicht erst in die Lage, in der die Regel etwas zu sagen hätte,
solange er den Wert selbst eingibt. Sie hätte etwas zu sagen bei einem
übernommenen Blatt, denn dort kommt der Grundanteil aus der fremden Abrechnung
und läuft an der Datenbankbedingung vorbei. ADR 0100 nennt diese Ungleichheit
bereits in ihrem Kontext und entscheidet sie nicht. Drei Wege stehen offen: die
Grundlage prüfen und die Regel scharf schalten, die harte Bedingung auf das
Maß der stummen Regel zurücknehmen, oder den Unterschied als gewollt
festschreiben, weil eine eigene Eingabe und eine fremde Abrechnung verschieden
streng behandelt werden dürfen.

2026-09-19: **§ 8 Abs. 1 nennt für den Rest nur die Wohn- oder Nutzfläche.**
Der umbaute Raum steht allein in § 7 Abs. 1 S. 1. Zwei Stellen im Repository
sagen es weiter gefasst: `docs/fachwissen/verteilerschluessel.md` führt in
Abschnitt 4 eine gemeinsame Zeile für beide Vorschriften mit „Rest nach Wohn-
oder Nutzfläche oder umbautem Raum“, und ADR 0106 schreibt im Kontext, § 7
Abs. 1 S. 1 und § 8 Abs. 1 nennten „ausdrücklich drei Bezugsgrößen“. Der
Kontext einer Entscheidung ist unveränderlich, die Fachwissensdatei wird
berichtigt. Für die Software ist es heute ohne Wirkung, weil das Schema
`umbauter_raum` gar nicht kennt; ADR 0106 hält diese Lücke offen. Wirkung
bekäme es, sobald jener Wert aufgenommen wird.

2026-10-28: ADR 0426 ersetzt ADR 0106 und nimmt `umbauter_raum` nicht auf. Der
Punkt oben bleibt damit ohne Wirkung, solange der Messdienst die Heizkosten
verteilt.

2026-09-19: **Bei nicht verbundener Anlage blendet die Oberfläche den
Warmwasseranteil aus.** `components/objektformular.tsx` zeigt das Feld nur,
wenn „Warmwasser kommt aus derselben Anlage“ angehakt ist, mit der Begründung,
ohne verbundene Anlage werde nichts nach § 9 HeizkostenV herausgerechnet.
§ 8 Abs. 1 hängt aber an einer zentralen Warmwasserversorgungsanlage und nicht
an der Verbindung zur Heizung. Ein Haus mit getrennter zentraler
Warmwasserbereitung fällt damit durch. Ist das Warmwasser dezentral bereitet,
etwa über Durchlauferhitzer in der Wohnung, trifft das Ausblenden zu. Welcher
der beiden Fälle mit dem Haken gemeint ist, klärt das Schema nicht.

2026-09-19: **Bei einem Teil der Gebäude ist der Wert nicht frei wählbar.**
§ 7 Abs. 1 S. 2 HeizkostenV schreibt 70 Prozent zwingend vor, wenn das Gebäude
den Stand der Wärmeschutzverordnung vom 16.08.1994 nicht erfüllt, mit Öl oder
Gas beheizt wird und die freiliegenden Leitungen der Wärmeverteilung überwiegend
gedämmt sind. Das Produkt erhebt keines dieser drei Merkmale und kann die Pflicht
deshalb weder prüfen noch vorbelegen. Der Projektinhaber hat am 2026-09-19
entschieden, dass auch der Erklärungstext sie nicht nennt: ein Hinweis, den der
Vermieter mit den Mitteln des Produkts nicht nachprüfen kann, beunruhigt ihn
ohne ihm zu helfen. Der Text führt stattdessen auf die Heizkostenabrechnung
zurück, und dort steht der zwingende Wert bereits drin. Die Pflicht bleibt in
`docs/fachwissen/verteilerschluessel.md` Abschnitt 4 geführt.
