# Fachwissen

Domänenreferenz. Anders als `docs/entscheidungen/` wird hier **korrigiert**, nicht
angehängt. Diese Dateien beschreiben einen aktuellen Zustand, der sich mit neuer
Rechtsprechung oder Gesetzesänderung ändert.

Die Prüffrage bei jedem neuen Inhalt: würde sich das in zwei Jahren ändern, ohne
dass jemand eine Entscheidung trifft? Wenn ja, gehört es hierher. Wenn nein, ist es
eine Entscheidung.

## Dateien

Vorhanden sind zehn Dateien:

| Datei | Inhalt |
|---|---|
| `umlage.md` | **Ob** eine Kostenart umlagefähig ist, je Position mit Rechtsgrundlage |
| `verteilerschluessel.md` | **Nach welchem Maßstab** sie verteilt wird: Katalog nach § 2 BetrKV, Normenhierarchie, HeizkostenV, CO2KostAufG, vermietetes Wohnungseigentum, Leerstand, Vorwegabzug |
| `referenzfaelle.md` | Die manuell gerechneten Abrechnungen mit Ist-Werten, Grundlage der Golden Tests (ADR 0018) |
| `belege-messstrecke.md` | Wie gut das Modell die eigenen Rechnungen liest. Verfahren, Format der Sollwerte, Ergebnis (ADR 0036) |
| `belegarten.md` | Was ein Vermieter tatsächlich fotografiert: Dokumentarten, Häufigkeiten und was davon kein Feld hat |
| `heizkosten.md` | **Die Wahl des Verbrauchsanteils**: die Spanne von 50 bis 70 Prozent, der eine Fall mit zwingenden 70, und woher der Wert kommt, wenn es schon eine Abrechnung gab (ADR 0128) |
| `mitvermietetes.md` | **Was neben der Wohnung mitvermietet wird**: Garage, Keller, Garten, Einbauküche und die selteneren Fälle. Welche Rechtsfolge an welchem Merkmal hängt, und wie fremde Schemata und Vordrucke es führen (ADR 0181) |
| `mietanpassung.md` | **Welche Anpassung der Miete die Zustimmung des Mieters braucht**: sechs Anpassungsarten und ihre Form (ADR 0119) |
| `wohnung-wiedererkennen.md` | **Wann zwei Verträge dieselbe Wohnung meinen**: Schreibweisen von Geschoss, Seite, Gebäudeteil und Wohnungsnummer (ADR 0213) |
| `anschrift.md` | **Wann eine Anschrift ein Objekt meint**, überall in der Anwendung: Endungen der Straßennamen, Lesefehler, Hausnummer, Postleitzahl und Ort als Bestätigung, die Stufen passt, unklar und fremd (ADR 0228) |
| `lohnkosten-35a.md` | **Lohnkosten nach § 35a EStG in der Betriebskostenabrechnung**: was Mieter als Nachweis brauchen, was zu den Lohnkosten zählt, in welchem Jahr, mit Wortlaut aus dem BMF-Schreiben (ADR 0381) |
| `rohrreinigung-und-ersatzteile.md` | **Rohrreinigung, Ersatz von Rauchwarnmeldern und Ersatzteile**: wann sie umgelegt werden dürfen, mit den Erklärsätzen im Produkt (ADR 0476) |

Die ersten beiden beantworten zwei verschiedene Fragen zur selben Kostenart und
sind deshalb getrennt. Sie überschneiden sich trotzdem an den Positionen, die
beides tragen — Wasser, Heizung, Rauchwarnmelder, Kabel. Ein maschineller
Abgleich zwischen ihnen und dem Katalog in der Datenbank existiert nicht;
ADR 0015 führt das Fehlen bereits als Lücke, seit `verteilerschluessel.md`
über drei statt über zwei Stände.

**`heizkosten.md` ist am 2026-09-19 angelegt worden und deckt erst einen Teil
dessen ab, was hier als geplant stand:** die Wahl des Verbrauchsanteils. Die
Rechenwege fehlen weiter — Aufteilung der Wärmemenge bei verbundener Anlage
nach § 9, Ersatzverfahren nach § 9a, Abgrenzung des Brennstoffvorrats,
Nutzerwechsel im Abrechnungszeitraum nach § 9b. Die Datei sagt das am Ende
selbst.

**Geplant und nicht vorhanden:**
`weg.md` (Übersetzung der WEG-Jahresabrechnung in die Mieterabrechnung:
Hausgeld, Rücklage, Abrechnungsspitze), `fristen.md` (Abrechnungsfrist,
Anpassung der Vorauszahlung).

Die ersten beiden waren weiter geplant und sind durch `verteilerschluessel.md`
enger geworden, nicht erledigt. **Welcher** Maßstab bei Heizung, Warmwasser,
CO2 und vermietetem Wohnungseigentum gilt, steht dort in den Abschnitten 4
bis 6. Offen bleibt, **wie** gerechnet wird — und bei der WEG die
Positionsprüfung, die `verteilerschluessel.md` am Ende von Abschnitt 6
ausdrücklich bei sich ausschließt.

Diese drei stehen hier als geplant und nicht als vorhanden, weil eine
angekündigte fehlende Datei schlechter ist als eine, die nicht angekündigt ist:
wer sie sucht, hält ihr Fehlen für einen eigenen Fehler. Umgekehrt gilt
dasselbe: eine vorhandene Datei, die hier nicht steht, findet niemand.

## Pflicht bei jedem Eintrag

Jede fachliche Aussage braucht drei Angaben:

- **Grundlage**: Paragraph, Urteil oder Quelle
- **Prüfstatus**: `belegt` | `sekundaer` | `ungeprueft`
- **Datum** der letzten Prüfung

| Wert | Bedeutung |
|---|---|
| `belegt` | Gesetzestext im Wortlaut gelesen oder Entscheidung in einer Rechtsprechungsdatenbank beziehungsweise im Volltext nachgewiesen |
| `sekundaer` | nur über eine Fachquelle belegt, Primärquelle nicht gelesen |
| `ungeprueft` | aus Kommentarliteratur oder verbreiteter Praxis übernommen, keine Fundstelle geprüft |

**Diese Skala ist die einzige hier**, und sie steht nur an dieser Stelle. Sie
sagt, wie eine Datei zu ihrer Aussage gekommen ist. Der mittlere Wert ist der
Grund für sie: eine Aussage aus einer Fachquelle, deren Primärquelle niemand
gelesen hat, ist weder belegt noch ungeprüft, und die frühere dreiwertige
Skala hatte für diesen Fall keinen Platz. → ADR 0105

**Der Schalter im Code kennt dieselben drei Wörter.**
`lib/umlagepruefung.ts` spiegelt die Skala seit ADR 0100 als Schalter an den
Prüfregeln, und `tests/umlagepruefung.test.ts` hält die dort genannten Zeilen
dagegen. **Scharf ist allein `belegt`.** `sekundaer` schweigt wie `ungeprueft`:
eine Aussage, deren Primärquelle niemand gelesen hat, sagt dem Vermieter nicht,
er habe etwas nicht umlegen dürfen. → ADR 0105, Folgen

**Anwaltlich geprüft ist kein Wert der Skala.** Nichts hier ist anwaltlich
geprüft; das steht als eigener Satz im Kopf jeder Datei. Ebenfalls unberührt
ist das Feld `geprueft` im Kopf einer Entscheidung: es beantwortet genau diese
Ja-Nein-Frage und nicht die Frage nach der Herkunft einer Aussage.

Aussagen mit Status `ungeprueft` werden im Code **nicht** gesondert markiert.
Welche Entscheidungen auf ungeprüftem Recht aufsetzen und welchen Code das
betrifft, steht in `docs/entscheidungen/KARTE.md` im Abschnitt "Rechtlich
ungeprüft". → ADR 0034
