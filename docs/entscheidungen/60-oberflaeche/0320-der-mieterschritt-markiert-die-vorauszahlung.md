---
id: 0320
titel: Der Mieterschritt zeigt die Vorauszahlung vorn und markiert sie, wenn sie fehlt, statt sie zu verlangen; den Rest stellt er weiter zurück
status: entschieden
datum: 2026-10-07
bereich: oberflaeche
betrifft:
  - components/mietverhaeltnisse-erfassung.tsx
  - app/einrichtung/mietverhaeltnisse/page.tsx
  - app/einrichtung/abschluss/vollstaendigkeit.ts
grundlage:
verwandt: [0090, 0132, 0183, 0188, 0273, 0318]
ersetzt: 0200
geprueft: entfaellt
---

## Kontext

ADR 0200 hat am 2026-09-24 entschieden, dass der Mieterschritt der Einrichtung
zeigt, was die erste Abrechnung braucht, und den Rest zurückstellt. Die
Vorauszahlung der Betriebskosten wurde dort **Pflicht**, in der Maske und in
der Lückenliste des Abschlusses, mit der Begründung, eine Pflicht dort, wo die
Antwort in Reichweite ist, sei die kleinere Reibung.

ADR 0318 hat am 2026-10-07 einen anderen Maßstab gesetzt: angehalten wird nur,
was zum Speichern eines Dokuments oder zum Erstellen der Abrechnung fehlt, und
erst dort, wo es gebraucht wird. Die Vorauszahlung ist zum Speichern eines
Mietverhältnisses nicht nötig; die Abrechnung hält an ihr ohnehin an
(Hindernis `keine_vorauszahlung`). Der Abschluss der Einrichtung hält seit
ADR 0273 nicht mehr an ihr. ADR 0318 hat den Widerspruch zum Mieterschritt als
offenen Punkt festgehalten.

Lasse am 2026-10-07 auf die Frage, ob die Vorauszahlung im Mieterschritt nur
markiert statt verlangt werden soll: „ja“.

## Entscheidung

**1. Was sichtbar ist und was zurückgestellt bleibt, gilt unverändert aus
ADR 0200.** Sichtbar: die Mieter mit Rolle, die Laufzeit und die
Vorauszahlung. Zurückgestellt hinter „Weitere Angaben aus dem Vertrag“:
Kaution, Miete laut Vertrag, Personen. Eine Gruppe, in der schon ein Wert
steht, ist von selbst aufgeklappt.

**2. Die Vorauszahlung ist im Mieterschritt keine Pflicht mehr.** Fehlt sie,
steht sie markiert da, mit dem Hinweis, dass die Abrechnung sie braucht. Der
Schritt lässt weitergehen. `0,00` bleibt eine zulässige Antwort und heißt
„nichts vorausgezahlt“; leer heißt „unbekannt“.

**3. Angehalten wird an der Abrechnung.** Fehlt die Vorauszahlung, wenn die
Abrechnung erstellt werden soll, hält sie dort an (`keine_vorauszahlung`, ADR
0318 Punkt 2). Die Lückenliste des Abschlusses nennt sie als Hinweis, nicht als
Sperre (ADR 0273).

**4. In der Anwendung gilt nichts davon,** unverändert aus ADR 0200: unter
`/objekte/[id]/mietverhaeltnisse` zeigt derselbe Baustein alles offen, ohne
Pflicht.

## Begründung

**Ein Maßstab für alle Wege.** Lädt der Vermieter einen Vertrag hoch, wird die
Vorauszahlung seit ADR 0318 nur markiert. Legt er denselben Mieter von Hand
an, verlangte ADR 0200 sie. Dieselbe Angabe hielt also je nach Weg an oder
nicht. Mit dieser Entscheidung gilt überall dieselbe Regel: angehalten wird
dort, wo die Angabe wirkt.

**Die Reibung, die ADR 0200 vermeiden wollte, bleibt klein.** Die Angabe steht
weiter vorn und sichtbar, nicht zugeklappt, und der Hinweis sagt, wofür sie
gebraucht wird. Wer sie zur Hand hat, trägt sie ein. Wer sie nicht hat, kommt
weiter und wird an der Abrechnung gefragt, statt im Mieterschritt
festzustecken.

## Verworfene Alternativen

**ADR 0200 so lassen.** Dann gälte für dieselbe Angabe ein anderer Maßstab als
beim Hochladen eines Vertrags (ADR 0318). Lasse hat sich dagegen entschieden.

**Die Vorauszahlung ganz zurückstellen**, hinter „Weitere Angaben“. Sie ist die
eine Angabe des Schritts, die jede Abrechnung braucht; zugeklappt würde sie
übersehen, und der Halt an der Abrechnung käme häufiger.

## Folgen

- 2026-10-07: Umzusetzen in der Maske (`offeneFelder` im Umfang der
  Einrichtung) und in der Lückenliste des Abschlusses (Nico, CODEOWNERS). Bis
  dahin verlangt die Maske die Vorauszahlung weiter.
- 2026-10-07: Die Folgen und offenen Punkte aus ADR 0200 gelten für die
  Punkte 1 und 4 weiter; der offene Punkt zu `mietverhaeltnismaengel`
  entfällt, denn der Server soll die Vorauszahlung nach ADR 0318 gerade nicht
  verlangen.
- 2026-10-09: Umgesetzt in PR #926 (Issue #917). Ohne Stufe steht eine leere
  Vorauszahlungszeile da, damit das Feld von Anfang an sichtbar ist; eine
  Karte mit fehlender Vorauszahlung bleibt offen und klappt beim Tippen nicht
  zu.

## Offene Punkte

- [x] 2026-10-07: Maske und Lückenliste umstellen (Nico).
  2026-10-09: erledigt mit PR #926 (Issue #917). Die Maske markiert die
  fehlende Vorauszahlung und verlangt sie nicht; die Lückenliste des
  Abschlusses hielt seit ADR 0273 schon nicht mehr an.
