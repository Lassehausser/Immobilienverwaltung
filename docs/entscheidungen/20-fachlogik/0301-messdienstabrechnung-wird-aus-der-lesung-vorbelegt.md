---
id: 0301
titel: Eine Messdienstabrechnung wird aus der Lesung vorbelegt, je Wohnung und Nutzungszeitraum, und eine Zeile, die keiner Wohnung sicher gehört, bleibt offen
status: entschieden
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/beleg/messdienst-schema.json
  - lib/beleg/pruefung.ts
  - lib/belegvorbelegung.ts
  - lib/server/belegentwurf.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0179, 0213, 0214, 0254, 0261, 0291, 0294]
ersetzt:
geprueft: entfaellt
---

## Kontext

Eine Messdienstabrechnung (Techem, ista, Minol …) weist die Beträge je Wohnung
aus, und das System liest sie schon (`einheitsbetraege`). Beim Prüfen tippt
der Vermieter sie trotzdem ab, ein Feld je Wohnung, und kann sich dabei
vertippen (Issue #685).

ADR 0261 belegt seit dem 2026-10-02 eine Rechnung aus ihrer Lesung vor, nimmt
die Messdienstabrechnung aber ausdrücklich aus (Punkt 7): sie habe ihren
eigenen Weg über das geprüfte Paket (ADR 0179). Dieser Weg zeigt das Paket
und seine Proben, belegt aber kein Formular vor.

Seit ADR 0291 kann ein Betrag des Messdienstes je Wohnung **und
Nutzungszeitraum** stehen. Zieht im Jahr ein Mieter aus und hat der Vermieter
den Wechsel gemeldet, weist der Messdienst je Nutzer einen eigenen Betrag aus.
Gelesen wird dieser Zeitraum bisher nicht. Lasse am 2026-10-05: das Übernehmen
„später“, #668 baut zuerst die Eingabe je Mieter.

## Entscheidung

1. **Der Fragebogen liest je Zeile den Nutzungszeitraum**, wenn der Messdienst
   einen ausweist, sonst bleibt er leer.
2. **Eine Messdienstabrechnung wird vorbelegt wie eine Rechnung**: je
   Kostenart des Blattes eine Position, mit dem Schlüssel
   `externe_abrechnung`, der Kostenart aus der Wortliste (ADR 0214) und als
   Betrag der Summe aller Zeilen dieser Kostenart.
3. **Die Wohnung einer Zeile kommt aus der Wohnungsregel** (ADR 0213, ADR 0294):
   die Bezeichnung vom Blatt gegen die Wohnungen des Hauses. Passt genau eine,
   steht der Betrag dort. Passt keine oder mehr als eine, bleibt die Zeile
   offen, und die Vorbelegung nennt sie mit Bezeichnung, Betrag und Zeitraum.
   Eine offene Zeile wird nie geschätzt und nie verteilt.
4. **Mit Nutzungszeitraum bleiben zwei Zeilen derselben Wohnung getrennt**,
   je mit ihrem Zeitraum, damit sie nach ADR 0291 an die richtigen Mieter
   gehen. **Ohne Zeitraum werden sie zusammengezählt**, wie bisher, und die
   Vorbelegung sagt, dass der Messdienst den Wechsel nicht getrennt ausweist.
5. **Vorbelegt heißt nicht geprüft** (ADR 0261, Punkt 8). Die Summe je
   Kostenart enthält auch die offenen Zeilen; solange eine offen ist, gehen
   die Beträge je Wohnung nicht auf, und der Server nimmt die Bestätigung
   nicht an.

ADR 0261, Punkt 7 gilt damit für die Messdienstabrechnung nicht mehr.

## Begründung

**Warum mit Schlüssel, obwohl ADR 0261 keinen vorbelegt.** Beträge je Wohnung
gibt es nur bei `externe_abrechnung`; ohne den Schlüssel nimmt der Server sie
gar nicht an. Auf einer Messdienstabrechnung mit Beträgen je Einheit ist er
auch bei der Abrechnung schon vorbelegt (ADR 0254, Punkt 2a). Hier gilt er nur
für die Positionen dieses Blattes.

**Warum die Summe aller Zeilen und nicht nur der zugeordneten.** Was keiner
Wohnung zugeordnet ist, trägt beim Rechnen still der Vermieter. Fehlte eine
offene Zeile schon in der Summe, ginge sie ohne jedes Zeichen verloren. Mit
ihr geht die Rechnung nicht auf, bis der Vermieter die Zeile einer Wohnung
gibt. Das ist die Rückfrage, die ADR 0294 will: lieber nachfragen als
falsch zuordnen.

**Warum ohne Zeitraum zusammengezählt.** Ohne Zeitraum lässt sich keiner der
beiden Beträge einem Mieter zuordnen. Getrennt und leer stünden zwei Zahlen
da, mit denen der Vermieter nichts anfangen kann. Zusammengezählt geht der
Betrag an die Wohnung und wird nach ADR 0291 nach Tagen geteilt, und der
Hinweis sagt, warum. Lasse am 2026-10-06.

**Warum dieselbe Wohnungsregel.** ADR 0294 verlangt eine Regel je Sache, an
jeder Stelle gleich. Eine eigene Regel für Messdienste würde dieselbe Wohnung
einmal erkennen und einmal nicht.

## Verworfene Alternativen

**Nur die erkannten Zeilen in die Summe.** Siehe Begründung.

**Ohne Zeitraum getrennt und leer lassen.** Siehe Begründung.

**Die Zuordnung über die Nutzernummer des Messdienstes merken.** Die Nummer
ist auf jedem Blatt desselben Messdienstes gleich und wäre ein gutes Zeichen.
Heute kennt das System sie nicht, und eine gemerkte Zuordnung je Messdienst
ist eine eigene Entscheidung (ADR 0294, Punkt 4).

## Folgen

- Die Rechnungsmaske zeigt Beträge je Wohnung heute ohne Zeitraum. Zwei
  Einträge derselben Wohnung fallen dort zu einem zusammen, und die Summe geht
  dann nicht auf. Die Bestätigung scheitert laut, nicht still. Bis die
  Eingabe je Mieter (#668) steht, ist das die Grenze.
- Eine Lesung von vor dieser Entscheidung kennt keinen Zeitraum je Zeile und
  wird behandelt wie ein Blatt ohne Zeitraum.
- 2026-10-06, aus der Durchsicht: Trägt der Beleg keinen Rechnungsbetrag,
  und ein Messdienstpaket trägt oft keinen, ist die Summe aller Zeilen
  vorbelegt. Ohne Betrag nähme die Bestätigung nichts an.
- 2026-10-06: Kostenarten werden ohne Rücksicht auf Groß- und Kleinschreibung
  zusammengefasst, wie in der Probe des Pakets.
- 2026-10-06: Ist die Datei als eine andere Art bestätigt, gibt es keine
  Vorbelegung aus der Messdienstlesung, wie umgekehrt bei einer als Rechnung
  gelesenen.

## Offene Punkte

- Ob ein Messdienst seine Nutzernummer verlässlich nennt und ob sie als
  gemerkte Zuordnung taugt.
- 2026-10-10: Die Nummer wird mit ADR 0340 gespeichert, je Wohnung und Firma,
  bei der Übernahme. Ob sie als gemerkte Zuordnung taugt, bleibt offen.
