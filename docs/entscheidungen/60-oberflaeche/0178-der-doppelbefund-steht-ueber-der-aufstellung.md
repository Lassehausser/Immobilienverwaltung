---
id: 0178
titel: Der Doppelbefund der Abrechnung steht über der Positionstabelle, als Verdacht mit einem Weg heraus, und geht von selbst, sobald eine Position nicht mehr umgelegt wird
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/doppelbefunde.tsx
  - app/texte/doppelbefund.ts
  - app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx
  - app/(anwendung)/abrechnungen/[id]/page.tsx
  - app/anbindung/typen.ts
  - app/anbindung/http.ts
  - app/anbindung/mock.ts
grundlage: []
verwandt: [0049, 0114, 0130, 0146, 0155]
ersetzt:
geprueft: nein
---

## Kontext

Der Kern erkennt seit ADR 0130, wenn zwei Kostenpositionen einer Abrechnung
dieselbe Rechnung sein könnten: gleiche Kostenart, gleicher Betrag auf den
Cent, überlappender Leistungszeitraum, und verschiedene Belege
(`doppelteKostenpositionen()` in `lib/doppelerfassung.ts`). Der Befund hatte
keinen Ort in der Oberfläche, und der Server ruft die Regel für die
Abrechnung noch nicht auf (Issue #137, Punkt 3). Ohne beides legt der
Vermieter eine zu hohe Abrechnung, und in der Aufstellung stehen zweimal
dieselbe Bezeichnung mit zweimal einem plausiblen Betrag (Issue #285).

Das Issue trennt drei Fragen: wo der Befund steht, wie scharf er ist, und was
der Vermieter dagegen tun kann.

## Entscheidung

**Wo: einmal über der Positionstabelle, nicht an den Zeilen.** Ein Kasten je
Befund, an beiden Orten, an denen die Tabelle steht — im Schritt Kosten des
Laufs und auf der Abrechnungsseite. Der Kasten nennt die beteiligten
Positionen mit Absender, Zeitraum und Betrag, damit man sie in der Tabelle
darunter findet.

**Wie scharf: ein Verdacht in der Sorte „prüfen".** Nach den Werten aus
ADR 0155 ist es `nur_auffaellig`: Zwei gleiche Beträge derselben Kostenart im
selben Zeitraum kommen vor, ohne dass etwas doppelt wäre. Der Satz behauptet
nicht, es sei dieselbe Rechnung, und er sperrt nichts — die Abrechnung rechnet
weiter.

**Der Weg heraus: je Position „nicht umlegen".** Derselbe Zugang, den die
Tabelle darunter benutzt (`abrechnungPositionAendern` mit `umlagefaehig:
false`, ADR 0146). Bleibt von einem Befund nur eine umgelegte Position, ist
nichts mehr doppelt, und der Kasten geht von selbst. Kein Wegklicken, kein
gespeichertes „abgetan".

**Die Anbindung trägt den Befund an der Abrechnung** (`doppelbefunde`, Typ aus
dem Kern, nicht abgeschrieben). Bis der Server ihn mitschickt, kommt vom
Server eine leere Liste an; der Mock rechnet ihn mit der Regel des Kerns aus,
wie beim Doppelverdacht am Beleg.

## Begründung

Über der Tabelle statt an zwei Zeilen, weil ein Befund zwei Positionen
zusammen meint. Zwei Markierungen an zwei Zeilen sagen jede für sich „hier
stimmt etwas nicht" und keine, was mit was zusammengehört. Der Kasten sagt
es in einem Satz und zeigt beide darunter.

Kein Wegklicken, weil ein weggeklickter Verdacht gespeichert werden müsste,
und dafür gibt es keine Spalte und keine Entscheidung. Der Weg über „nicht
umlegen" braucht nichts Neues und ist die Handlung, um die es geht: Ist es
dieselbe Rechnung, gehört eine der beiden heraus. Sind es zwei, bleibt der
Kasten stehen — und sagt, dass das in Ordnung ist.

Die Sorte „prüfen" und nicht „fehler", weil Rot dem Fehler vorbehalten bleibt
(ADR 0091) und ein Verdacht keiner ist.

## Verworfene Alternativen

**Ein eigener Schritt vor der Freigabe.** Ein fünfter Schritt für einen
Befund, der meist nicht auftritt. Ausgefallen; der Befund steht dort, wo die
Positionen sind.

**Die beiden Zeilen in der Tabelle markieren.** Siehe Begründung: zwei
Markierungen ohne Verbindung.

**Ein Häkchen „beide sind gemeint".** Bräuchte eine Spalte und eine
Entscheidung des Kerns, ob ein abgetaner Verdacht beim nächsten Rechnen
wiederkommt. Ausgefallen, als offener Punkt vermerkt.

**Warten, bis der Server den Befund liefert.** Ausgefallen wie bei ADR 0093:
Der Vertrag der Oberfläche ist die Bestellung an den Server, und die Regel
hat ihre Form schon.

## Folgen

`Abrechnung` in `app/anbindung/typen.ts` trägt `doppelbefunde`. `http.ts`
liest das Feld, wenn es kommt, sonst leer; `mock.ts` rechnet es aus
`positionen`. Nach „nicht umlegen" liefert die Datenquelle die Abrechnung neu,
und der Befund verschwindet mit der zweiten Position.

Der Server-Anschluss läuft unter Issue #137 (Punkt 3). Trägt er das Feld
unter dem Namen `doppelbefunde` an `Abrechnungsentwurf`, ist hier nichts zu
ändern.

2026-09-24 Der Server trägt das Feld jetzt: `ladeEntwuerfe` in
`lib/server/pruefung.ts` rechnet `doppelbefunde` mit
`doppelteKostenpositionen()` über alle Positionen eines Entwurfs, auch die
nicht umgelegten, und `Abrechnungsentwurf` in `lib/vertrag.ts` führt es. Die
Anbindung reicht es ohne Ersatzwert durch. Geprüft gegen die Datenbank in
`tests/abrechnungslauf.test.ts`. Issue #137, Punkt 3.

## Offene Punkte

2026-09-22: **Zwei gleiche Positionen, die beide gemeint sind**, lassen den
Kasten stehen. Ob der Vermieter das einmal bestätigen soll und die Software
es sich merkt, ist nicht entschieden; es bräuchte eine Spalte.

2026-09-22: **Ob der Doppelbefund die Freigabe anhält** (ADR 0114, wann ein
Befund den Vermieter erreicht), ist Sache des Servers und hier nicht
entschieden. Heute hält er nichts an.
