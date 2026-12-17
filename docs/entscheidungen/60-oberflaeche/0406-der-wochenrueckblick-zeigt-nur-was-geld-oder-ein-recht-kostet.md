---
id: 0406
titel: Der Wochenrückblick zeigt nur, was Geld oder ein Recht kostet, wenn es vier Wochen liegen bleibt — Fristen der Abrechnung, Vertragsenden, Zinsbindungen, eine Abrechnung, die erstellt werden kann, und Mietverträge, die auf eine Antwort warten
status: entschieden
datum: 2026-10-20
bereich: oberflaeche
betrifft:
  - components/rueckblick.ts
  - components/tagesgruss.tsx
  - components/termine.ts
grundlage: []
verwandt: [0247, 0377, 0407, 0273, 0283]
ersetzt: 0377
geprueft: entfaellt
---

## Kontext

ADR 0377 hat den Wochenrückblick auf drei Abschnitte gebracht: Fristen der
nächsten vierzehn Tage, was die fällige Abrechnung anhält, und was auf eine
Entscheidung wartet. Lasse hat den Bildschirm am 2026-10-19 durchgesehen und
neun Einwände gemacht. Der schwerste: der Rückblick zeigte einen Ausschnitt
der Aufgaben des Starts, schlechter geordnet und mit schlechteren Wegen.
Seine Zeilen sagten nicht, was zu tun ist („2 offene Punkte“), die Wege
führten nicht dorthin, wo es zu tun war, und ein Mieterhöhungsschreiben von
2010 stand neben der Frist dieses Jahres.

Am 2026-10-20 hat Lasse den Maßstab gesetzt, Zeile für Zeile.

## Entscheidung

**Eine Zeile steht im Wochenrückblick nur, wenn es Geld oder ein Recht
kostet, sie vier Wochen liegen zu lassen.** Alles andere steht auf dem Start.
Ohne eine solche Zeile kommt kein Rückblick, wie bisher.

Er zeigt:

1. **Die Frist der Betriebskostenabrechnung**, je Abrechnung, ab acht Wochen
   vor ihrem Ende bis einen Monat danach. Länger nur, solange der Vermieter
   seit dem Ablauf nicht da war: Er sieht sie einmal.
2. **Eine Abrechnung, die erstellt werden kann**, einmal je Objekt und
   Abrechnungsjahr: wenn das Abrechnungsjahr vorbei ist und zu jeder
   Kostenart der letzten Abrechnung des Objekts eine Rechnung für das neue
   Jahr da ist, spätestens drei Monate nach dem Ende des Abrechnungsjahres.
3. **Ein Vertragsende**, ab sechs Wochen vorher.
4. **Das Ende einer Zinsbindung**, ab sechs Monaten vorher.
5. **Ein Mietvertrag, der auf eine Antwort wartet**: Bis dahin ist sein
   Mietverhältnis nicht angelegt.

Er zeigt nicht mehr: die offenen Punkte einer Abrechnung (sie werden beim
Erstellen geprüft), Rechnungen, Zustimmungen zu Mieterhöhungen und
„Mieterhöhung wirksam“, Mieterhöhungsschreiben, neue Vorauszahlungen und
Rückfragen zu eigenen Abrechnungen. Die Zustimmung gilt nach ADR 0407 als
erteilt, und klar gelesene Schreiben und Vorauszahlungen werden dort
übernommen; was unklar bleibt, steht auf dem Start und hält spätestens die
Abrechnung an.

Jede Zeile hat einen Titel, darunter klein, worum es geht, und rechts den
Knopf „Öffnen“, der für jede Zeile gleich heißt. Der Weg führt dorthin, wo
die Sache zu erledigen ist. Die Unterzeile unter dem Gruß ist das Datum,
„Montag, 19. Oktober“.

## Begründung

Ein Bildschirm, der vor der Arbeit steht, ist nur gerechtfertigt, wenn er
etwas sagt, das der Start nicht ebenso sagt. Der Start sagt alles, was offen
ist. Der Rückblick sagt, was diese Woche drängt, und das ist eine kleine
Menge: Er kommt danach in den meisten Wochen gar nicht, und wenn er kommt,
geht es um Geld oder eine Frist.

Die Vorläufe folgen der Arbeit, die vor dem Termin liegt. Eine Frist von
dreißig Tagen ist knapp, weil die Rechnungen erst beim Erstellen geprüft
werden. Ein Vertragsende von vierzehn Tagen lässt keine Zeit für Übergabe,
Zählerstände und Nachmieter, eine Zinsbindung von vierzehn Tagen keine für
Angebote anderer Banken. Nach dem Ablauf einer Frist ist eine Nachzahlung in
der Regel verloren; die Abrechnung bleibt geschuldet, sie steht dann auf dem
Start.

## Verworfene Alternativen

- **Die offenen Punkte je Abrechnung in kurzen Worten** („2 Rechnungen ohne
  Zahlungsangabe“), am 2026-10-19 gebaut. Verworfen von Lasse am 2026-10-20:
  Sie werden beim Erstellen der Abrechnung geprüft und kosten nichts, solange
  die Frist weit ist.
- **„Abrechnung kann erstellt werden“ drei Monate nach dem Ende des
  Abrechnungsjahres, fest.** Lasses erste Schätzung. Die Rechnungen kommen
  je Objekt verschieden spät, die des Messdienstes oft zuletzt; die Kostenarten
  der letzten Abrechnung sagen, worauf zu warten ist. Die drei Monate bleiben
  als spätester Tag.
- **Die Zustimmung zur Mieterhöhung mit ihrer Frist im Rückblick.** Entfällt
  mit ADR 0407.
- **Den Rückblick abschaffen und alles auf den Start.** Am 2026-10-19
  vorgeschlagen, offen gelassen; mit diesem Maßstab hat er einen eigenen Zweck.
- **Für jede Zeile ein eigener Knopftext** („Beginnen“, „Fortsetzen“,
  „Ansehen“, „Entscheiden“, „Erledigen“). Lasse hat „Öffnen“ gewählt: gleich
  für jede Zeile und immer wahr.

## Folgen

- `components/rueckblick.ts` wählt aus; `components/termine.ts` nennt je
  Termin seine Art, damit der Rückblick je Art seinen Vorlauf nimmt. Der Start
  zeigt alle Arten wie bisher.
- Der Rückblick lädt die offenen Punkte, die Einstufung der Schreiben und die
  Vorauszahlungsänderungen nicht mehr.
- Für „kann erstellt werden“ sagt der Server je fälliger Abrechnung, ob zu
  jeder Kostenart der letzten Abrechnung eine Rechnung da ist; die Oberfläche
  vergleicht nur.
- Der letzte Besuch steht im Browser (app/tagesgruss.ts). Wer den Browser
  wechselt, sieht eine abgelaufene Frist bis zu einen Monat lang erneut.

## Offene Punkte

- Der Wortlaut der Überschriften und Zeilen ist Platzhalter bis zur
  Meldungsdurchsicht (ADR 0334).
- „Miete nicht eingegangen“ und „Nachzahlung nicht bezahlt“ gehören nach
  diesem Maßstab hierher, sobald es die Bankanbindung gibt.
