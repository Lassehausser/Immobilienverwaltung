---
id: 0325
titel: Spricht die eigene Abrechnung eine Änderung der Vorauszahlung aus, wird sie gelesen und als neue Stufe am Mietverhältnis der Abrechnung vorgeschlagen, die der Vermieter mit einem Klick bestätigt; ohne passendes Mietverhältnis ist sie eine Aufgabe, und der Monatsbetrag ist nie die Vorauszahlung des Zeitraums
status: entschieden
datum: 2026-10-07
bereich: fachlogik
betrifft:
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/art.ts
  - lib/vorauszahlungsaenderung.ts
  - lib/server/vorauszahlungsaenderung.ts
  - lib/mietername.ts
  - app/api/belege/[id]/vorauszahlungsaenderung/route.ts
  - app/api/vorauszahlungsaenderungen/route.ts
  - app/anbindung/http.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/mietanpassung.ts
  - lib/vertrag.ts
  - supabase/migrations/0106_vorauszahlung_aus_abrechnung_einmal.sql
grundlage:
  - "§ 560 Abs. 4 BGB"
verwandt: [0098, 0119, 0209, 0226, 0227, 0279, 0321, 0324]
ersetzt:
geprueft: nein
---

## Kontext

Eine eigene Betriebskostenabrechnung des Vermieters, erstellt mit Objego, vier
Seiten, Abrechnungszeitraum 01.03.2024 bis 28.02.2025, trägt auf Seite 2 den
Satz: „Wir bitten Sie daher um eine Anpassung Ihrer
Nebenkostenvorauszahlung ab der Mietzahlung für August 2025 von derzeit
200 € auf neu 240 €.“ (Issue #865.)

Die App liest das Blatt richtig als eigene Abrechnung. Die Anpassung liest sie
nicht: der Fragebogen der eigenen Abrechnung hat dafür kein Feld, und der
Fragebogen der Mietanpassung (ADR 0226) liest nur Blätter, die als
Mietanpassung eingeordnet sind. Die Erhöhung, die der Vermieter mit der
Abrechnung ausgesprochen hat, steht danach nirgends am Mietverhältnis; die
nächste Abrechnung rechnet mit der alten Vorauszahlung als Soll, bis er die
Stufe von Hand nachträgt.

Seit ADR 0321 sagt das Textmodell zu jedem Blatt, ob es Miete oder
Vorauszahlung ab einem Stichtag ändert (`aenderung_ab_stichtag`). In der
Messung vom 2026-10-07 trugen drei von 24 Objego-Abrechnungen eine Erhöhung
der Vorauszahlung im Anschreiben; das Textmodell meldete dort jedes Mal die
Änderung und blieb, weil eine Kostenaufstellung dasteht, richtig bei
`eigene_abrechnung`. ADR 0321 hat das Lesen der Beträge ausdrücklich
hierher verschoben.

Verwandt, aber nicht dasselbe: #785, ein Erhöhungsschreiben **ohne**
Kostenaufstellung. Das macht seit ADR 0321 die feste Regel zur Mietanpassung.
Hier ist die Einordnung richtig, und die Änderung steckt **in** der
Abrechnung. Daraus folgt auch die Gefahr aus #785, Punkt 4: der monatliche
Betrag der Änderung kann als Vorauszahlung des Zeitraums gelesen werden.

Lasse hat am 2026-10-07 entschieden: „Ja, das können wir als eigenen Wunsch
machen“, und dazu: die neue Stufe wird als **Vorschlag** angelegt, den der
Vermieter mit einem Klick bestätigt, wie bei einem Mieterhöhungsschreiben.
Ohne passendes Mietverhältnis eine Aufgabe (ADR 0227, #741).

ADR 0226 trägt das nicht allein. Sie ordnet ein **Schreiben** über
Anschrift, Empfänger und Datum einem Mietverhältnis oder Vertrag zu, und das
Schreiben gilt danach als geprüft. Hier ist das Dokument eine Abrechnung, die
ihr Mietverhältnis schon über ihre Wohnung und ihren Zeitraum kennt, die
ihren eigenen Prüfweg hat (ADR 0098, ADR 0279), und deren Haken von der
Vorauszahlung nicht berührt werden darf.

## Entscheidung

**1. Gelesen wird die Änderung im Fragebogen der eigenen Abrechnung**, nur wenn
das Blatt eine ausspricht, sonst bleibt das Feld leer: ab wann sie gilt, die
monatliche Vorauszahlung bisher und neu, getrennt nach Betriebs- und
Heizkosten, wo das Blatt sie trennt, und je eine Fundstelle. Die Feldnamen
sind die aus dem Fragebogen der Mietanpassung, wo es dieselbe Sache ist; eine
„Nebenkostenvorauszahlung“ ohne Trennung ist dort wie hier die Vorauszahlung
auf die Betriebskosten. „Ab der Mietzahlung für August 2025“ ist der
1. August 2025. Gelesen, nie gerechnet.

**2. Auslöser ist das Merkmal des Textmodells** (ADR 0321): eine Änderung
wird nur vorgeschlagen, wenn das Textmodell für das Dokument
`aenderung_ab_stichtag` gemeldet hat **und** der Fragebogen einen neuen Betrag
und den Tag gelesen hat. Sagt das Textmodell ausdrücklich, es ändere sich
nichts, gibt es keinen Vorschlag. Hat es nicht geantwortet (Rückfall, ADR 0321
Punkt 4), genügt der Fragebogen.

**3. Der Monatsbetrag ist nie die Vorauszahlung des Zeitraums.** Das Feld der
Abrechnung für die im Zeitraum geleistete Vorauszahlung nimmt nie einen
Betrag aus der Änderung. Gleicht der gelesene Wert dort einem der
Monatsbeträge der Änderung, gilt er als nicht gelesen, und ein Befund sagt es.

**4. Das Ziel ist das Mietverhältnis der Abrechnung**: in ihrer Wohnung — der
gespeicherten, sonst der sicher erkannten, auch über den Namen (ADR 0324) —
das Mietverhältnis, das im Zeitraum der Abrechnung läuft, bei einem
Mieterwechsel das des Nutzungszeitraums. Es muss am Tag der Änderung noch
laufen und vor ihm begonnen haben, wie jede Stufe einer Anpassung (ADR 0226,
Punkt 7).

**5. Vorgeschlagen, nicht eingetragen.** Der Vorschlag nennt das
Mietverhältnis, den Tag, die neuen Beträge, die bisherigen laut Blatt und, wo
sie von dem abweichen, was am Mietverhältnis an diesem Tag gilt, beide Werte.
Eine Stufe entsteht erst, wenn der Vermieter bestätigt — ein Klick, wie das
Anwenden eines Mieterhöhungsschreibens auf der Belegseite. Er kann dabei den
Tag und die Beträge ändern. Was er bestätigt, wird eine Anpassung mit dem
Anlass `vorauszahlungsanpassung` über dieselbe Stelle wie auf der Belegseite,
beim Vertrag und von Hand (`trageAnpassungEin`), mit der Abrechnung als
Herkunft. Die Kaltmiete bleibt, wie sie ist, und die Abrechnung selbst — ihr
Haken, ihr Objekt, ihre Zahlen — bleibt unberührt.

**6. Ohne Zustimmung.** Eine Anpassung der Vorauszahlung fragt nicht nach der
Zustimmung des Mieters, wie jede andere dieses Anlasses (ADR 0119,
`brauchtZustimmung`). Die Grundlage dafür, § 560 Abs. 4 BGB, ist nicht
geprüft.

**7. Ohne passendes Mietverhältnis eine Aufgabe**, mit dem Satz, warum: keine
Wohnung erkannt, kein Mietverhältnis im Zeitraum, zwei im Zeitraum, oder das
Mietverhältnis endet vor dem Tag der Änderung. Der Vermieter wählt dann
ausdrücklich ein Mietverhältnis des Hauses der Abrechnung, wie bei einem
Schreiben ohne Mietverhältnis (ADR 0227, Festlegung 14); ein Mietverhältnis
außerhalb dieses Hauses nimmt der Server nicht an.

**8. Berechnet, nicht gespeichert** (wie ADR 0227, Festlegung 9). Offen ist
eine Änderung, solange aus dieser Abrechnung keine Anpassung entstanden ist
und am Mietverhältnis am Tag der Änderung nicht schon genau die neuen Beträge
gelten. Eine Liste nennt alle offenen, Vorschläge und Aufgaben, damit eine
Abrechnung, die ohne Karte übernommen wurde (ADR 0279), ihre Änderung nicht
verliert. Keine Migration.

**9. Kein Modell entscheidet** (Regel 3). Das Textmodell erkennt, dass sich
etwas ändert; ob, wo und ab wann eine Stufe vorgeschlagen wird, entscheidet
der Code, und die Stufe entsteht nur auf die Bestätigung des Vermieters.

## Begründung

**Warum im Fragebogen der Abrechnung und kein zweiter Durchgang mit dem der
Mietanpassung.** Das Blatt ist eine Abrechnung und wird als eine gelesen. Ein
zweiter Fragebogen hieße ein zweiter bezahlter Aufruf je Blatt für eine
Angabe, die in drei von 24 steht, und zwei Lesungen desselben Blattes, die
sich widersprechen können. Dieselben Feldnamen halten die Bedeutung gleich.

**Warum das Merkmal des Textmodells als Auslöser.** Es ist das Urteil über
das ganze Schreiben, gemessen an genau diesem Fall. Ein Feld im Fragebogen
kann einen Betrag aus der Aufstellung der Abrechnung greifen, etwa die
Vorauszahlung je Monat aus der Tabelle; das Merkmal sagt, dass das Schreiben
wirklich etwas ab einem Tag ändert. Beides zusammen ist schwerer zu
täuschen als jedes allein.

**Warum der Monatsbetrag eigens ausgeschlossen wird.** 240 € als
Vorauszahlung eines Jahres statt 2.400 € verschöbe den Saldo der Abrechnung
und jede Probe daran, ohne dass ein einzelnes Wort unklar gelesen wäre. Ein
Gleichstand mit einem Monatsbetrag ist bei einem Zeitraum von mehr als einem
Monat kein Zufall.

**Warum das Mietverhältnis der Abrechnung und nicht die drei Zeichen aus
ADR 0226.** Eine Abrechnung geht an den Mieter ihrer Wohnung in ihrem
Zeitraum; das weiß das System schon, oder es fragt danach. Die drei Zeichen
lösen die Frage, wohin ein Schreiben ohne diesen Zusammenhang gehört.

**Warum ein Klick und kein stilles Eintragen.** Eine Stufe ändert das Soll
der nächsten Abrechnung. Wie bei jedem Schreiben entsteht sie nur, wenn der
Vermieter sie bestätigt hat (harte Regel 8, ADR 0226 Punkt 4).

**Warum berechnet.** Wie beim Archiv der Schreiben ist ein gespeicherter
Zustand eine zweite Wahrheit neben dem Bestand. Trägt der Vermieter die
Stufe von Hand ein, ist die Aufgabe ohne weiteres erledigt.

## Verworfene Alternativen

**Die neue Stufe sofort eintragen.** Verworfen durch Lasse: ein Vorschlag mit
einem Klick.

**Das Blatt zusätzlich als Mietanpassung lesen.** Siehe Begründung.

**Die Abrechnung erst nach der Bestätigung der Vorauszahlung übernehmen.**
Würde die Übernahme ohne Karte (ADR 0279) an eine Angabe binden, die mit der
Abrechnung selbst nichts zu tun hat.

**Den Vorschlag nur auf der Prüfseite der Abrechnung zeigen.** Eine
Abrechnung, die ohne Karte übernommen wird, öffnet niemand; die Änderung
ginge still verloren. Deshalb die Liste aus Punkt 8.

**Die drei Zeichen aus ADR 0226 anwenden.** Siehe Begründung.

## Folgen

- Der Fragebogen der eigenen Abrechnung bekommt ein Feld für die Änderung,
  leer, wenn das Blatt keine ausspricht. Die Beschreibung der Vorauszahlung
  des Zeitraums sagt dazu, dass der Monatsbetrag einer Anpassung dort nicht
  hingehört.
- Der Vorschlag steht am Vorschlag der Abrechnung und in einer eigenen
  Liste; das Bestätigen hat eine eigene Route. Die Oberfläche zeigt beides
  (Nico).
- Die Abrechnung bekommt keine Spalte und keine neue Tabelle. Die Anpassung
  trägt sie als Herkunft (`mietanpassung.beleg_id`), wie ein Schreiben.
- 2026-10-07, beim Bauen: Gelesen in `vorauszahlungsaenderung` des
  Fragebogens; der Befund zum Monatsbetrag heißt
  `eigene_vorauszahlung_monatsbetrag` (ADR 0155: `werte_widersprechen`,
  leicht). Der Vorschlag steht in `Abrechnungsvorschlag.vorauszahlungsaenderung`,
  die Liste unter `GET /api/vorauszahlungsaenderungen`, das Bestätigen unter
  `POST /api/belege/[id]/vorauszahlungsaenderung`; im Protokoll als
  `mietanpassung.eingetragen` mit `aus: 'eigene_abrechnung'`.
- 2026-10-07, beim Bauen: Das Objekt ist das der gespeicherten Abrechnung,
  sonst das am Dokument, nicht ein nur erkanntes. Vor der Übernahme einer
  Abrechnung ohne Objekt ist die Änderung deshalb eine Aufgabe („steht noch
  kein Objekt fest“); mit der Übernahme wird sie zum Vorschlag. So rechnen
  Vorschlag und Bestätigen gegen dasselbe Objekt.
- 2026-10-07, Durchsicht: Zwei Bestätigungen zugleich mit verschiedenem Tag
  liefen an der Prüfung des Servers vorbei. Migration 0106 sperrt es in der
  Datenbank: ein eindeutiger Teilindex, je Beleg höchstens eine geltende
  Anpassung mit dem Anlass `vorauszahlungsanpassung`. Das ist kein
  gespeicherter Zustand im Sinn von Punkt 8, sondern eine Bedingung; Punkt 8
  gilt weiter. Scheitert die zweite am Index, antwortet der Server
  `bereits_bestaetigt`.
- 2026-10-07, Durchsicht: Ist der neue Monatsbetrag mehr als dreimal so hoch
  oder kleiner als ein Drittel des bisherigen (am Mietverhältnis, sonst laut
  Blatt), steht am Vorschlag ein Hinweis, dass vielleicht ein Jahresbetrag
  gelesen ist. Keine Sperre.
- 2026-10-20: ADR 0407 aendert die Punkte 5 und 9 fuer eine klar gelesene
  Aenderung: die Uebernahme der Abrechnung traegt sie gleich ein. Der Klick
  bleibt fuer alles, was nicht klar ist.

## Offene Punkte

- Eine Änderung, die der Vermieter nicht übernehmen will, ohne Stufe zu
  erledigen. Ohne gespeicherten Zustand bleibt sie offen, bis die neuen
  Beträge am Mietverhältnis stehen. Ob es dafür einen Knopf braucht, ist nicht
  entschieden.
- Messsatz: die Objego-Abrechnung aus #865, ohne Personenbezug, als Probe.
