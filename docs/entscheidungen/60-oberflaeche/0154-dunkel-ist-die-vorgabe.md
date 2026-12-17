---
id: 0154
titel: Dunkel ist die Vorgabe, nicht das Gerät
status: ersetzt
datum: 2026-09-21
bereich: produkt
betrifft:
  - components/darstellung-skript.ts
  - components/darstellung.tsx
  - docs/oberflaeche/designsystem.md
verwandt: [0133, 0153]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0133 hat am 2026-09-19 zwei Darstellungen eingeführt und festgelegt: die
Darstellung folgt dem Gerät, solange niemand etwas anderes wählt. Das war
richtig, solange beide Darstellungen gleichrangig entworfen waren.

Mit ADR 0153 ist das nicht mehr so. Die Oberfläche ist seit dem 2026-09-21 für
Dunkel entworfen: der Grund ist fast schwarz, das Glas trägt dort über seine
Kante statt über seine Füllung, und das Leuchten ist das einzige Licht im Bild.
Auf Hell ist dieselbe Gestaltung deutlich zurückhaltender — sie funktioniert,
aber sie ist nicht das, was gemeint war.

Wer die Anwendung mit einem hell eingestellten Betriebssystem zum ersten Mal
öffnete, sah damit die schwächere von zwei Fassungen, ohne je die andere gesehen
zu haben.

## Entscheidung

**Wer nichts gewählt hat, bekommt Dunkel.** „Gerät" bleibt wählbar und tut
unverändert, was es sagt; es ist nur nicht mehr das, was ohne Wahl gilt.

## Begründung

Eine Vorgabe ist eine Empfehlung. Sie soll zeigen, wofür das Produkt entworfen
wurde, und nicht das Mittel aus zwei Möglichkeiten sein.

Die Alternative — Hell auf das Niveau von Dunkel heben — ist keine Entscheidung
über eine Vorgabe, sondern Gestaltungsarbeit, und sie war zum Zeitpunkt dieser
Entscheidung nicht verlangt.

## Verworfene Alternativen

**Beim Gerät bleiben.** Hätte bedeutet, dass die Mehrheit der Nutzer — die
meisten Betriebssysteme stehen hell — die zurückhaltendere Fassung als erstes
und oft als einzige sieht.

**Hell ganz entfernen.** Zu weit: ADR 0133 nennt Gründe für zwei Darstellungen,
die von dieser Entscheidung nicht berührt sind, und ein Test verlangt für jedes
helle Farbtoken ein dunkles.

## Folgen

2026-09-21 Die Vorgabe steht als `DARSTELLUNG_VORGABE` an einer Stelle, in
`components/darstellung-skript.ts`, und wird vom Skript im Kopf, von der
Einstellungsseite und vom Server-Fallback gleichermaßen gelesen.

2026-09-21 **„Gerät" wird jetzt geschrieben statt gelöscht.** Vorher entfernte
die Wahl „Gerät" den Eintrag im Browserspeicher — richtig, solange „Gerät" auch
das war, was ohne Eintrag galt. Seit dieser Entscheidung sind beide nicht mehr
dasselbe: ohne diese Änderung hätte eine Wahl sich beim nächsten Laden selbst
widerrufen und die Einstellungsseite etwas anderes angezeigt als die Anwendung.

## Offene Punkte

2026-09-21 Ob die helle Darstellung auf das Niveau der dunklen gehoben wird, ist
offen. Sie ist geprüft und lesbar — die gemessenen Kontraste stehen in
`docs/oberflaeche/designsystem.md` —, aber sie trägt die Gestaltungsabsicht aus
ADR 0153 schwächer.
