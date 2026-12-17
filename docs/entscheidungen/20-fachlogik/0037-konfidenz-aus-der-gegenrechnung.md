---
id: 0037
titel: Die Konfidenz eines Belegs entsteht aus der Gegenrechnung, nicht aus der Selbstauskunft des Modells
status: entschieden
datum: 2026-09-01
bereich: fachlogik
betrifft:
  - lib/beleg/pruefung.ts
  - lib/geld-text.ts
  - lib/beleg/messdienst-schema.json
  - tsconfig.json
grundlage: []
verwandt: [0015, 0021, 0032, 0036]
ersetzt:
geprueft: entfaellt
---

## Kontext

`beleg.ocr_konfidenz numeric(3,2)` steht seit Migration 0001 im Schema, ohne
dass festgelegt war, woher der Wert kommt. ADR 0032 haelt nur fest, dass er
gefuellt wird.

Zwei Quellen boten sich an. Mistral liefert Konfidenzwerte je Wort, Block oder
Seite mit; ein Sprachmodell laesst sich ausserdem direkt fragen, wie sicher es
sich ist.

Beim Bau der Extraktion wurde deutlich, dass beide dieselbe Schwaeche haben.
Ein Modell, das eine Ziffer verwechselt, hat keinen Anlass, sich unsicher zu
fuehlen: es hat einen klar lesbaren Beleg vor sich und liest ihn zuversichtlich
falsch. Der gefaehrliche Fall ist nicht das unscharfe Foto, das sich selbst
ankuendigt, sondern das fast scharfe.

## Entscheidung

`ocr_konfidenz` entsteht aus deterministischer Nachrechnung in
`lib/beleg/pruefung.ts` und nicht aus einer Angabe des Modells.

Geprueft wird, ob das Gelesene in sich stimmt:

- Addieren sich die Kostenpositionen auf den Gesamtbetrag.
- Passt die Differenz zwischen Netto und Brutto zum gelesenen Steuersatz.
- Ist jeder Betrag als ganze Cent lesbar.
- Stimmt jeder Leistungszeitraum in sich, liegt sein Ende nicht vor dem Anfang.
- Sind Lieferant, Nummer und Datum da, und ist das Datum ein Datum.

Jede Pruefung, die nicht besteht, erzeugt einen **Befund** mit einem Satz im
Klartext und einem Gewicht. Die Befunde sind das Ergebnis. Die Zahl fasst sie
zusammen: der Anteil bestandener Pruefungen, abgeschnitten auf zwei Stellen,
gedeckelt bei 0,49, sobald ein schwerer Befund dabei ist.

Ist die Dokumentart nicht `rechnung`, wird nichts weiter geprueft und nichts
weiter behauptet.

## Begruendung

Arithmetik luegt nicht. Ob sich Zeilen zu einer Summe addieren, haengt nicht
davon ab, wie zuversichtlich jemand ist.

Der Wert braucht ausserdem keine Sollwerte und funktioniert deshalb auch an
Belegen, die nie jemand von Hand nachgerechnet hat. Das ist der Unterschied
zwischen einer Messstrecke und einem Guetesignal im Betrieb: die Messstrecke
sagt vorher, wie oft die Gegenrechnung haelt, aber sie laeuft nur einmal.

Die Trennung fuegt sich in AGENTS.md Regel 3. Das Modell liest, dieser Code
rechnet. Waere die Konfidenz eine Modellausgabe, saesse die Bewertung des
Ergebnisses beim selben Verfahren, das das Ergebnis erzeugt hat.

Abgeschnitten und nicht gerundet, aus demselben Grund wie bei `anteil()` in
`lib/abrechnung/geld.ts`: nach oben zu runden hiesse, mehr Sicherheit zu
behaupten, als da ist.

Die Deckelung bei einem schweren Befund ist eine Setzung. Ob die Zahlen
zusammenpassen, ist keine Frage des Anteils: sie tun es oder nicht, und ein
Beleg, dessen Zeilen sich nicht aufaddieren, darf nicht durch viele bestandene
Nebenpruefungen nach oben getragen werden.

## Verworfene Alternativen

**Die Konfidenz des Anbieters uebernehmen.** Mistral liefert sie je Wort, Block
oder Seite. Sie sagt etwas ueber die Lesbarkeit der Zeichen und nichts darueber,
ob die richtige Zahl im richtigen Feld gelandet ist. Sie wird trotzdem
mitgemessen, weil sie beim Ausschluss unlesbarer Aufnahmen hilft, aber sie ist
nicht dieser Wert.

**Das Modell nach seiner Sicherheit fragen.** Kostet nichts und klingt gut.
Ausgefallen, weil eine Selbstauskunft dort am zuversichtlichsten ausfaellt, wo
sie am wenigsten traegt.

**Zwei Modelle lesen lassen und die Ergebnisse vergleichen.** Faengt mehr als
die Gegenrechnung, kostet das Doppelte und braucht einen zweiten Anbieter, was
ADR 0036 gerade vermeidet. Bleibt als Ausweichpfad, falls die Gegenrechnung
sich als zu grob erweist.

**Gar keine Zahl, nur die Befunde.** Ehrlicher, aber die Spalte existiert und
eine Liste von Belegen will sich nach Dringlichkeit sortieren lassen. Die Zahl
ist ausdruecklich eine Zusammenfassung und keine Wahrscheinlichkeit; das steht
so im Code.

## Folgen

Die Zahl allein entscheidet nie etwas. Wer sie liest, liest die Befunde dazu.
Das gilt besonders fuer die Oberflaeche: ein gruener Haken bei 0,95 waere eine
Behauptung, die dieser Wert nicht deckt.

Die Gegenrechnung hat eine Grenze, und sie ist bekannt: eine falsch gelesene
Zahl, bei der die Summe trotzdem aufgeht, faellt nicht auf. Die Pruefung durch
den Vermieter bleibt deshalb der Pflichtschritt aus ADR 0002 und ADR 0021 und
wird durch diesen Wert nicht ersetzt.

`tsconfig.json` traegt seit dieser Entscheidung `allowImportingTsExtensions`.
Grund: die Messstrecke ist ein Node-Skript und muss dieselbe Pruefung aufrufen
wie die Anwendung, sonst misst sie etwas anderes, als spaeter laeuft. Der
Node-Lader verlangt dafuer Dateiendungen in den Importen. Neue Importe unter
`lib/beleg/` werden deshalb mit `.ts` geschrieben. Nachgewiesen, dass `tsc`,
Vitest und `next build` das unveraendert tragen.

2026-10-02: **Ein Betrag mit Euro-Zeichen gilt als gelesen** (Issue #586).
Ein Grundsteuerbescheid kam mit „118,51 EUR“ in Brutto, Netto, Zahlbetrag und
Position zurück und galt mit zwei schweren Befunden als unlesbar. Die
Gegenrechnung liest die Beträge einer Rechnung, einer Hausgeldabrechnung und
eines Messdienstpakets seither über `betragVomBlattZuCent` in
`lib/geld-text.ts`: das Zeichen davor oder dahinter wird abgestreift, und was
übrig bleibt, muss dieselbe strenge Probe bestehen wie bisher. `euroZuCent`
selbst bleibt unverändert, weil sie liest, was ein Mensch tippt.

2026-10-02: **Auf dem Blatt eines einzelnen Nutzers ist die Probe gegen die
Gesamtkosten keine Prüfung** (Issue #586). Eine Messdienstabrechnung für eine
Wohnung nennt die Gesamtkosten der Liegenschaft und nur die Beträge dieser
Wohnung; die Probe geht dort nie auf und meldete jedes Mal schwer „es fehlt
vermutlich eine Einheit“. Bei genau einer Einheit stehen die Proben jetzt als
Angabe da (`einzelblatt`) und zählen weder als Befund noch in die Konfidenz.
Als Einzelblatt gilt ein Blatt nur, wenn es sich selbst als Abrechnung
eines Nutzers zu erkennen gibt: ausdrücklich im Fragebogen
(`abrechnung_eines_nutzers`) oder, bei einer älteren Lesung, in der dieses
Feld fehlt, durch die Anrede in jeder Zeile („Ihre Heizkosten“). Ein „nicht
zu erkennen“ (`null`) gilt nicht als Einzelblatt. Ein Paket für alle Einheiten, aus
dem nur eine gelesen wurde, sieht in der Zahl genauso aus und bleibt eine
Prüfung mit schwerem Befund: beim Bestätigen fiele die Lücke nicht auf, denn
dort wird nur geprüft, dass die Beträge je Einheit die Position ergeben, und
was keiner Wohnung zugeordnet ist, trägt still der Vermieter.

2026-10-02: **Der CO2-Anteil der Wohnung wird gelesen und geprüft, nicht
abgezogen** (Issue #586, #576). Der Fragebogen des Messdienstes fragt seit
diesem Tag ausdrücklich nach dem Anteil der Einheit und getrennt nach dem der
Liegenschaft. Ist ein gelesener Anteil der Einheit größer als ihre Heiz- und
Warmwasserkosten, ist es der Wert der Liegenschaft: er wird nicht geliefert,
und ein leichter Befund sagt es (`messdienst_co2_ueber_kosten`).

## Offene Punkte

**Ab welchem Wert die Oberflaeche was tut**, ist nicht entschieden. Erst nach
der Messstrecke, an echten Zahlen, nicht vorher an geratenen.

**Die Gewichtung ist gesetzt, nicht gemessen.** Ob 0,49 die richtige Deckelung
ist und ob der Anteil bestandener Pruefungen die richtige Grundform, laesst sich
erst sagen, wenn genug Belege durchgelaufen sind.

**Die Steuerprobe laesst zwei Cent Spielraum.** `anteil()` schneidet ab, eine
Rechnung rundet kaufmaennisch, und viele runden je Zeile statt einmal am Ende.
Ob zwei Cent bei mehrzeiligen Rechnungen reichen, zeigt sich an echten Belegen.

2026-09-11: **Die zweite Zahl liegt jetzt vor.** Seit ADR 0083 steht neben
dieser Konfidenz die Sicherheit je Feld aus der Verankerung, für jeden
Fragebogen und in einer eigenen Spalte. Beide zusammen sagen mehr als jede für
sich: die eine, ob die Zahlen zusammenpassen, die andere, wie klar die Zeichen
zu lesen waren. **Die Schwelle für die Oberfläche bleibt offen** — daran ändert
die neue Zahl nichts, sie verdoppelt die Frage nur.
