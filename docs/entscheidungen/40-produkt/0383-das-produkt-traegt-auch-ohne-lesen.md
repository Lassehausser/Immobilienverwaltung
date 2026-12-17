---
id: 0383
titel: Das Produkt trägt auch ohne Lesen — jede Angabe, die ein Dokument liefert, lässt sich von Hand erfassen, eine Rechnung auch ganz ohne Datei
status: entschieden
datum: 2026-10-16
bereich: produkt
betrifft:
  - lib/server/belege.ts
  - app/api/belege/route.ts
  - app/anbindung/http.ts
  - lib/server/rechnung-ohne-datei.ts
  - app/api/belege/ohne-datei/route.ts
grundlage: []
verwandt: [0036, 0111, 0117, 0218, 0306, 0315]
ersetzt:
geprueft: entfaellt
---

## Kontext

In der Nachprüfung vom 2026-10-15 (Issue #1153, Punkt 2) bot die
Rechnungserfassung den Weg „Ich gebe die Rechnung selbst ein“ an. Wer ihn ging,
alle Felder ausfüllte und speicherte, las: „Ein Beleg entsteht durch das
Hochladen einer Datei, nicht durch Speichern.“ Die Sperre steht seit dem
2026-09-08 in der Anbindung (`belegSpeichern` mit `id === null`, Commit
fcb9de95). Am Server gibt es keinen Weg, der einen Beleg ohne Datei anlegt:
`POST /api/belege` lehnt eine leere Datei ab (`datei_leer`). Das Datenmodell
lässt es seit der ersten Migration zu (`beleg.datei_pfad` darf leer sein), und
ADR 0117 sieht den Prüfbildschirm ohne Datei schon vor.

Vorgeschlagen war, den Weg aus der Oberfläche zu nehmen: der Mieter darf die
Belege einsehen, und ohne Datei gibt es nichts zu zeigen; Doppelerkennung und
Lesen hängen an der Datei; ein Handyfoto genüge.

Lasse am 2026-10-16: „Nein es sollte Rechnungen ohne Datei geben das ist eine
Grundsatz entscheidung. Wir wollen zwar dass die Nutzer die Lesefähigkeiten des
Produktes nutzen da es ihnen die arbeit leichter macht aber das tool soll
genausogut sein im traditionellen Betrieb wie bestehende Software lösungen die
kein OCR modell nutzen.“ Auf die Rückfrage, ob das nur für Rechnungen oder für
alle Dokumentarten gilt: für alle, gebaut wird zuerst die Rechnung.

## Entscheidung

**1. Lesen ist ein Angebot, keine Voraussetzung.** Jede Angabe, die das
Produkt aus einem Dokument liest, lässt sich auch von Hand erfassen, ohne dass
ein Dokument hochgeladen wird. Wer so arbeitet, kommt bis zur fertigen
Abrechnung und zu jeder anderen Leistung des Produkts, so wie mit einer
herkömmlichen Verwaltungssoftware ohne Texterkennung.

**2. Eine Rechnung lässt sich ganz ohne Datei erfassen.** Sie entsteht mit den
eingegebenen Angaben als Beleg ohne Datei, zählt nach dem Übernehmen wie jede
andere bestätigte Rechnung und trägt sichtbar, dass keine Datei dazu vorliegt.
Eine Datei lässt sich später anhängen.

**3. Was am Lesen hängt, entfällt ohne Datei, und nur das.** Ohne Datei gibt
es keine Lesung, keine Fundstelle und keine Lesemarke; die Angaben gelten als
vom Vermieter eingetragen. Die Prüfungen, die ohne Datei möglich sind, laufen
weiter: Pflichtangaben, Summenprobe, Doppelverdacht über Lieferant, Datum und
Betrag (ADR 0130). Die Prüfung auf dieselbe Datei entfällt.

**4. Für die übrigen Dokumentarten** gilt Punkt 1 als Maßstab. Wo heute ein
Weg von Hand fehlt, ist das eine Lücke, kein Entwurf. Die Lücken stehen in
einem eigenen Wunsch und werden einzeln gebaut.

## Begründung

**Die Zielgruppe arbeitet heute ohne Texterkennung.** Wer von Word, Excel oder
einer herkömmlichen Verwaltungssoftware kommt, gibt Rechnungen von Hand ein und
legt das Papier in den Ordner. Ein Produkt, das ihn an der Stelle abweist, ist
für ihn schlechter als das, was er hat. Das Lesen soll ihn überzeugen, weil es
Arbeit spart, nicht weil es der einzige Weg ist.

**Die Belegeinsicht bleibt erfüllbar.** Der Mieter sieht dann das Papier beim
Vermieter, wie es ohne Software immer war. Das Produkt bietet die
Belegeinsicht heute ohnehin nicht über die Datei an.

**Ohne Lesung ist nichts ungeprüft.** Regel 8 und Regel 9 handeln vom
Gelesenen. Eine eingetippte Angabe ist die Angabe des Vermieters; sie braucht
keine Lesemarke und keine zweite Bestätigung.

## Verworfene Alternativen

**Den Weg aus der Oberfläche nehmen und auf das Handyfoto verweisen.** Das war
der Vorschlag. Verworfen, siehe Kontext: der traditionelle Betrieb soll
gleichwertig sein.

**Ein leeres Platzhalterbild als Datei anlegen.** Hielte die Annahme „jeder
Beleg hat eine Datei“ formal aufrecht, täuschte aber eine Datei vor, die
angezeigt, gelesen und auf Doppel geprüft würde.

## Folgen

- 2026-10-16: Am Server ein Weg, der eine Rechnung ohne Datei anlegt und mit
  den eingegebenen Angaben übernimmt; die Sperre in `belegSpeichern` fällt.
  Die Maske braucht dafür keinen neuen Bildschirm (Nico).
- 2026-10-16: Die Serverhälfte steht (Issue #1153): `POST /api/belege/ohne-datei`
  (`ZUGANG.belegOhneDatei`, `lib/server/rechnung-ohne-datei.ts`) nimmt
  denselben Rumpf wie das Bestätigen einer Rechnung, mit dem Objekt als
  Pflicht, legt den Beleg ohne Datei an (Art Rechnung bestätigt, erfasst von
  Hand) und übernimmt ihn über denselben Weg wie
  jede bestätigte Rechnung: Pflichtangaben, Summenprobe und Doppelverdacht
  laufen, Lesung und Feldabgleich entstehen nicht. Ein Mangel hinterlässt
  keinen Beleg. Erkennbar ist er an `datei_pfad` leer, die Liste sagt
  `ohne_datei`; keine Migration. Die Blattansicht liefert keine Seite, das
  Lesen sagt mit der Kennung `keine_datei` ab.
- 2026-10-16: Nach der Durchsicht der Serverhälfte fünf Festlegungen.
  (1) Die Maske schickt die Kennung des neuen Belegs mit (`beleg_id`,
  Pflicht, eine uuid, einmal beim Öffnen erzeugt); dieselbe Kennung zweimal
  bucht und vermerkt einmal, die Wiederholung antwortet mit
  `schon_erfasst`. Gehört die Kennung einem Dokument mit Datei:
  `kennung_vergeben`. (2) Eine Rechnung ohne Datei ist nie „abgelegt“:
  ungeprüft ist sie zu prüfen (`gelesen`), und beim Zurücknehmen der
  Übernahme geht ihr Stand als Entwurf an den Beleg. (3) Scheitert die
  Übernahme nach dem Anlegen, auch mit einer Ausnahme, wird die Zeile
  weggenommen; scheitert das, steht es im Protokoll
  (`beleg.ohne_datei_nicht_weggeraeumt`). (4) Die Reihenfolge der Fotos
  nimmt nur Zeilen mit Datei. (5) Eine Rechnung ohne Datei liegt in keiner
  Station (`erklaerte_art` leer) und in keinem Stapel ohne Station; als
  Rechnung erscheint sie über die bestätigte Art (`geltende_art`,
  `kostenbeleg`).

## Offene Punkte

- 2026-10-16: Welche Dokumentarten heute keinen Weg von Hand haben, ist nicht
  vollständig erhoben. Bestandsaufnahme im eigenen Wunsch (Punkt 4).
- 2026-10-16: Eine Datei an eine Rechnung ohne Datei später anzuhängen
  (Punkt 2) ist nicht gebaut. Das Lesen der Station Rechnungen griffe eine
  angehängte Datei auf; ob sie gelesen wird und was die Lesung an den schon
  übernommenen Angaben ändern darf, ist nicht entschieden.
