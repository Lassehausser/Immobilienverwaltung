---
id: 0401
titel: Ein sichtbar leeres Kästchen vor einer mitvermieteten Sache schlägt den Betrag daneben — die Sache wird nicht angelegt, und ein leichter Hinweis sagt es
status: entschieden
datum: 2026-10-18
bereich: datenmodell
betrifft:
  - lib/server/vertragsvorschlag.ts
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/pruefung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0181, 0219, 0281, 0306, 0339, 0343, 0344]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1145, aus der Nachprüfung von #909 am 2026-10-15 an den gesicherten
Lesungen des Laufs vom 2026-10-08: ein Mietvertrag in Mark (Vordruck 10/97).
In § 3 „Mietzins“ stehen die Zeilen untereinander, die Beträge getrennt
darunter: „1.130,00 / 700,00 DM / DM / DM / DM / 150,00 DM / 850,00 DM“. Das
Modell verrutscht um eine Zeile: 1.130 wird die Wohnung, 700 DM die Garage.
Vorgeschlagen wird eine Garage mit dem Umrechnungsvorschlag 357,90 €.

Auf dem Papier gibt es keine Garage. In § 1 steht „Garage(n) ☐ Einstellplatz
Garten“, also ein leeres Kästchen bei „Garage“; „Einstellplatz“ ist
durchgestrichen. Die 700 DM sind die Miete der Wohnung.

Am Code auf `origin/main` e6487840 nachgesehen:

- ADR 0339, Punkt 4: vorgeschlagen wird eine Sache nur mit einer Marke
  unmittelbar vor dem Wort im Text der Erkennung. Das prüft heute nur die
  Vermerke ohne Betrag; eine Sache **mit** Betrag geht in `baueVorschlag`
  (`lib/server/vertragsvorschlag.ts`) ohne diese Gegenprobe durch (ADR 0339,
  Punkt 5: „Eine Sache mit eigenem Betrag aus den Mietzeilen bleibt eine Sache
  mit Betrag“).
- `bereinigeMietbetraege` (`lib/beleg/vertragsangaben.ts:603`) prüft, ob der
  Betrag im Text steht, ob zwei Zeilen dieselbe Stelle belegen und ob er eine
  Summe ist, nicht aber, ob er in der Zeile seiner Sache steht.
- In Mark entfällt die Summenprobe (ADR 0343, Offene Punkte: „Eine
  Summenprobe in Pfennig gibt es nicht“). Deshalb fällt die Verrutschung auch
  nicht über „Summe geht nicht auf“ auf.
- Kästchen liefert die Erkennung verlässlich: an zehn Seiten 181 von 184
  richtig (Messung 2026-10-10, ADR 0219, Offene Punkte).

In den übrigen 31 Verträgen beider Läufe tritt der Fall nicht auf.

Lasse am 2026-10-18 (Antwort 26): sichtbar leeres Kästchen, dann wird die Sache
nicht angelegt, mit einem leichten Hinweis.

## Entscheidung

**Steht im Text der Erkennung vor oder hinter dem Wort einer mitvermieteten
Sache ein leeres Kästchen und nirgends eine Marke für sie, wird die Sache nicht
vorgeschlagen, auch wenn daneben ein Betrag gelesen ist.**

1. **Das leere Kästchen gilt vor dem Betrag.** Geprüft wird nach festen Regeln
   am Text der Erkennung, wie in ADR 0339, Punkt 4, und ohne Modell. Ein
   Kästchen gilt als leer, wenn die Erkennung es als leeres Kästchen (☐)
   liefert; ein fehlendes Kästchen ist nicht leer.
2. **Ein leichter Hinweis statt eines Vorschlags.** Die Prüfseite nennt, dass
   zu dieser Sache ein Betrag gelesen ist, das Kästchen aber leer ist. Der
   Hinweis sperrt nichts (ADR 0318) und verlangt keine Antwort (ADR 0306).
   Gibt es die Sache doch, legt der Vermieter sie mit einem Klick an.
3. **Der Betrag wandert nicht von selbst.** Das System schiebt den Betrag
   nicht auf eine andere Zeile, etwa die Wohnung. Was in die Zeile der
   Wohnung gehört, liest weiter die Lesung; die Verrutschung selbst wird hier
   nicht behoben.
4. **Ohne Kästchen bleibt es bei ADR 0339.** Wo das Blatt kein Kästchen für die
   Sache hat, gilt eine Sache mit Betrag weiter als Sache mit Betrag.

## Begründung

**Das Kästchen ist die verlässlichere Angabe.** Die Erkennung liefert Kästchen
zu 98 Prozent richtig; die Zuordnung eines Betrags zu seiner Zeile macht das
Modell, und gerade sie ist hier verrutscht. Ein leeres Kästchen ist eine
Aussage des Blattes, ein Betrag in der falschen Zeile ein Fehler des Lesens.

**Nicht anlegen, aber nennen (Lasse, Antwort 26).** Eine angelegte falsche
Garage geht in die Sollmiete und in die Finanzen, und der Vermieter muss sie
erst finden, dann löschen. Ein Hinweis kostet ihn einen Blick, und wo die
Sache doch besteht, einen Klick.

**Nur das leere Kästchen, nicht jede fehlende Marke.** Viele Vordrucke führen
Garage oder Stellplatz nur als Zeile mit Betrag, ohne Kästchen; dort ist der
Betrag die einzige Angabe, und ADR 0339, Punkt 5, gilt weiter.

## Verworfene Alternativen

**Keine Sache, wenn ihr Betrag dem einer anderen Zeile desselben Blocks
gleicht** (zweiter Vorschlag in #1145). Fängt diesen Fall, aber auch eine
Garage, die zufällig so viel kostet wie die Heizkostenvorauszahlung, und lässt
eine Verrutschung auf einen neuen Betrag durch.

**Die Sache mit Betrag anlegen und „prüfen“ setzen.** Der Vermieter müsste sie
dann löschen statt sie bei Bedarf anzulegen; der häufigere Fall ist, dass es
sie nicht gibt.

**Die Verrutschung der Beträge beheben.** Lagen liefert die Erkennung nur je
Block, nicht je Zahl (ADR 0344); die Zuordnung zur Zeile lässt sich damit
heute nicht nachprüfen.

## Folgen

- Der Filter der Sachen in `baueVorschlag` (`lib/server/vertragsvorschlag.ts:837`)
  prüft das leere Kästchen auch bei einer Sache mit Betrag, nach derselben
  Regel wie `ohnePreisAus` (`lib/beleg/pruefung.ts:1944`) für die Vermerke. Ein neuer Hinweis im Vertrag (`lib/vertrag.ts`); sein Satz ist ein
  Platzhalter für Nico.
- Sollwert aus dem lokalen Testfall der Nachprüfung (#1145): keine Garage
  angelegt, der Kellerraum vermerkt.
- Die Beträge daneben bleiben falsch gelesen: im Fall aus #1145 stehen für
  Betriebs- und Heizkosten weiter 850 DM und 150 DM als Vorschlag. Das fängt
  diese Entscheidung nicht.

## Offene Punkte

- 2026-10-18: Die Summenprobe in Pfennig für Verträge in Mark bleibt offen
  (ADR 0343, Offene Punkte). Sie hätte die Verrutschung gefangen.
- 2026-10-18: Streichungen („Einstellplatz“ durchgestrichen) erkennt das Lesen
  nicht (#982); die Messung vom 2026-10-18 steht als Folge in ADR 0219.
