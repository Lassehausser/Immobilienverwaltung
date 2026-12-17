---
id: 0233
titel: Die Startseite ist nach der Einrichtung eine Übersicht mit Aufgaben und Kennzahlen
status: ersetzt
datum: 2026-09-30
bereich: oberflaeche
betrifft:
  - app/(anwendung)/start/page.tsx
  - components/start-uebersicht.tsx
  - components/ausgaben-karte.tsx
  - components/lueckenkarten.tsx
grundlage: []
verwandt: [0082, 0109, 0207, 0225]
ersetzt: 0082
geprueft: entfaellt
---

## Kontext

ADR 0082 hat `/start` als Einstieg festgelegt und ihren Inhalt begrenzt: offene
Punkte der Einrichtung, „Aufgaben, keine Kennzahlen", keine Summen, keine
Zahl zum zweiten Mal. Das trägt, solange die Einrichtung läuft. Ist sie
abgeschlossen, bleibt die Seite fast leer, obwohl der Vermieter bei jedem
Aufruf dieselben Fragen hat: zahlen die Mieter, was nehme ich ein, was bleibt,
steht eine Abrechnung an, ist alles vermietet.

Seit ADR 0109 liegen die Zahlen dazu am Server (Finanzen je Jahr). Der
Projektinhaber hat am 2026-09-30 mehrere Entwürfe verworfen und den Maßstab
gesetzt: die Seite soll zeigen, was der Nutzer sehen will, alles auf einen
Blick, und sie muss bei hundert Einheiten so gut tragen wie bei einer. Eine
Durchsicht vergleichbarer Vermieter-Software am selben Tag zeigte Miete,
Leerstand und Cashflow auf der Startseite, den Stand der nächsten
Betriebskostenabrechnung aber bei keinem.

## Entscheidung

Solange Pflichtangaben der Einrichtung fehlen, bleibt `/start` die Liste der
offenen Punkte aus ADR 0082. Danach ist sie eine Übersicht: Erfassen, Aufgaben,
Antworten auf die Fragen des Vermieters mit den Zahlen vom Server, Ausgaben,
anstehende Termine, Objekte und zuletzt Erfasstes.

## Begründung

**Kennzahlen ja, aber als Antwort.** „Auf einen Blick" stellt die Frage und
antwortet in einem Satz mit der Zahl darin. Ein Raster gleich großer Kacheln
mit großer Zahl über kleiner Beschriftung zeigt keine Rangfolge; es ist vom
Projektinhaber am 2026-09-30 als „keine gute Startseite" verworfen worden.

**Jede Zahl kommt vom Server.** Die Seite rechnet nicht (ADR 0045). Was sie
zeigt, liefern `finanzenLaden`, `abrechnungPruefungLaden` und die Listen; sie
ordnet, zählt Einträge und kürzt, sonst nichts.

**Aufgaben bleiben oben.** Die Abrechnung ist der Kern des Produkts; was dafür
zu tun ist, steht vor den Zahlen. Das Prinzip „Jeder Punkt nennt Grund und
Ziel" aus ADR 0082 gilt weiter.

**Sie trägt ein Objekt wie hundert.** Gleiche Aufgaben werden ab vier zu
einer gebündelt. Aufgaben, Termine und Objekte zeigen höchstens sechs
Einträge, der Rest steht dahinter. Ein Satz nennt bis zu drei Namen, bei mehr
die ersten zwei und die Zahl der übrigen.

**Rechnungen sind keine Pflicht der Einrichtung.** Wer die Einrichtung
abschließt, hat oft noch keine Rechnung des Jahres. Sie erscheinen als Aufgabe
auf der Übersicht, nicht als Sperre davor.

**Was fehlt, wird auf der Seite ergänzt.** Fehlende Vorauszahlungen und
Personenzahlen öffnen dieselben Lückenkarten wie der Abschluss (ADR 0207),
statt auf eine andere Seite zu führen.

## Verworfene Alternativen

**Bei ADR 0082 bleiben.** Nach der Einrichtung stünde dann eine fast leere
Seite da, und die Fragen, die bei jedem Aufruf entstehen, beantwortete keine.

**Kacheln mit großen Zahlen nebeneinander.** Am 2026-09-30 gebaut und
verworfen, siehe Begründung.

**Ein Diagramm der Einnahmen je Monat.** Ohne Bankanbindung zeigt es jeden
Monat denselben Soll-Balken. Vom Projektinhaber als unnötig verworfen; es
bleibt auf der Seite Finanzen und erscheint dort nur mit Zahlungen je Monat.

**Blöcke nebeneinander in schmalen Spalten.** Für die Leiste „Neu erfassen"
verworfen („das muss wenn schon über die ganze Breite sein"). Nebeneinander
stehen nur Paare gleicher Höhe.

## Folgen

- `app/(anwendung)/start/page.tsx` entscheidet zwischen Einrichtung und
  Übersicht; die Übersicht steht in `components/start-uebersicht.tsx`, die
  Ausgaben in `components/ausgaben-karte.tsx`.
- `components/lueckenkarten.tsx` kennt die Art `personenzahl`.
- Die Abrechnungsfrist erscheint unter „Demnächst" und in „Steht eine
  Abrechnung an?". Sie kommt aus `abrechnungPruefungLaden`, die Oberfläche
  bildet sie nicht selbst.
- 2026-09-30: „Auf einen Blick" steht nicht mehr als Frage mit Antwortsatz in
  zwei Spalten, sondern als Liste wie Kontoumsätze: je Zeile Name und kurzer
  Zusatz links, die Zahl rechts, die ganze Zeile führt zum Genaueren
  (Kaltmiete im Monat, Cashflow, Vermietet, Nächste Abrechnung,
  Mietzahlungen). In der Frageform gingen die Zahlen im Text unter, und bei
  fünf Punkten blieb eine Zelle leer; Rückmeldung des Projektinhabers. Die
  Entscheidung bleibt: Rangfolge statt Kachelraster, jede Zahl vom Server.
  Die Frist steht jetzt in der Zeile „Nächste Abrechnung".

## Offene Punkte

- 2026-09-30: „Zahlen meine Mieter?" lässt sich ohne Bankanbindung nicht
  beantworten; die Seite sagt das und verweist auf die Bankverbindung.
- 2026-09-30: Die Aufgabenliste entsteht weiter in der Oberfläche, wie in
  ADR 0082 offen gelassen. Sie gehört vom Server, sobald er sie ohne
  Abrechnung liefern kann.
