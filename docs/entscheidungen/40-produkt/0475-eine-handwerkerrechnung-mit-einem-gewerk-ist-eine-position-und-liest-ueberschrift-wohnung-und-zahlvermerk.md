---
id: 0475
titel: Eine Handwerkerrechnung mit einem Gewerk ist eine Position; die Kostenart kommt aus der Zeile, sonst aus der gekennzeichneten Überschrift, sonst aus dem Gewerk im Briefkopf; Null-, Kulanz-, Hinweis-, Zahlungs- und Steuerzeilen werden keine Position; Wohnung, Lohnkosten und Zahlvermerk werden aus der Rechnung gelesen
status: entschieden
datum: 2026-11-09
bereich: produkt
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/zeilen.ts
  - lib/beleg/verankerung.ts
  - lib/beleg/zuordnung-worte.json
  - lib/belegvorbelegung.ts
  - lib/lohnkosten.ts
  - lib/lesezustand.ts
  - lib/server/belegentwurf.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
  - components/rechnungsmaske.tsx
  - components/positionswerkzeuge.ts
grundlage:
verwandt: [0015, 0214, 0306, 0324, 0334, 0358, 0363, 0379, 0402, 0476]
ersetzt:
geprueft: nein
---

## Kontext

Testlauf vom 2026-11-09, „Objekt anlegen“ mit Sammel-Upload (Issues #1600,
#1601, #1602, #1607). In der Sammelprüfung stand bei fast jeder Rechnung
„Kostenart nicht gefunden“, und jede Handwerkerrechnung kam in so vielen
Karten an, wie das Dokument Zeilen hat. Nachgebaut über 63 offene
Kostendokumente des Laufs: 240 Positionen, 189 davon ohne Kostenart, bei Art
`rechnung` 64 von 70.

Die Gründe lagen in drei Festlegungen:

- ADR 0363, Punkt 2, und ADR 0214: die Kostenart kommt allein aus dem
  Wortlaut der Zeile, nie aus dem Lieferanten. Teilleistungen wie
  „Anfahrtpauschale“, „Gerätefahrzeug“ oder „Kehr- und
  Überprüfungstätigkeiten“ nennen ihr Gewerk nicht; es steht in der
  Überschrift oder im Briefkopf.
- ADR 0358, Punkt 6: je gelesener Zeile eine Position.
- Nichts filterte Zeilen über 0,00 Euro, Kulanz, Hinweissätze des Monteurs,
  an die das Modell den Betrag der Folgezeile gehängt hatte, Hausgeldzahlungen
  oder den Nettobetrag einer Steuertabelle.

Dazu kamen: keine Rechnung las die Wohnung oder den Mieter, für den
gearbeitet wurde; Lohnkosten, die brutto an Netto-Zeilen gedruckt sind,
fielen weg, und an einer Zeile „Monteurstunden“ standen Lohnkosten, die das
Dokument nicht nennt; ein handschriftlicher Zahlvermerk nach Skonto wurde
nicht gelesen; eine Rabattspalte machte jede Zeile negativ.

Lasse hat am 2026-11-09 entschieden: Fragen 10 bis 15 der Rekonstruktion je
„ja“, Frage 13 mit „aber die Lage muss nicht passen, wenn der Mietername
passt“, zur Sanitärrechnung „ja zu deinen Punkten“ (Kosten sind der gezahlte
Betrag, keine erfundenen Lohnkosten), und auf die Rückfrage zur Rohrreinigung
„ja“ zum Gewerk aus dem Briefkopf als zweiter Quelle.

## Entscheidung

1. **Zeilen, die keine Position werden** (`lib/beleg/zeilen.ts`,
   `wegfallendeZeilen`): eine Zeile über 0,00 Euro (mit „Kulanz“ als Kulanz),
   eine Zahlung (auf einer Hausgeldabrechnung das Hausgeld je Monat, seine
   Nachberechnung, die Umbuchung des Vorschusses; auf jeder Rechnung ein neuer
   Abschlag oder eine schon geleistete Zahlung), ein Hinweissatz, dessen Betrag
   nicht in seinem eigenen Ausschnitt, aber in dem der Folgezeile steht, und
   eine Steuerzeile oder eine Zeile, die der Fragebogen als Hinweis, Zahlung
   oder Steuer führt, nur wenn die Zeilen ohne sie aufgehen und mit ihr nicht.
   Fiele jede Zeile weg, fällt keine. Die Zeilen bleiben in der Lesung und
   sind sichtbar (aufklappbar unter der Position oder als „Nicht übernommen“).
   Die Prüfung rechnet die Zeilensumme ohne sie; die Vorbelegung wendet
   dieselbe Regel auch auf schon abgelegte Lesungen an.
2. **Die Kostenart** einer Zeile kommt aus ihrem Wortlaut (Wortliste, ADR
   0214). Nennt die Zeile kein Gewerk, kommt sie aus der **gekennzeichneten
   Überschrift** des Dokuments (neues Feld `ueberschrift`), sonst aus dem
   **Gewerk, das der Briefkopf nennt** (neues Feld `gewerk_briefkopf`), nie
   aus dem Firmennamen. Beides ist ein Vorschlag mit „prüfen“ und einem Satz,
   woher die Kostenart kommt. Gedeutet wird über dieselbe Wortliste; ein Modell
   deutet nichts. Das ersetzt ADR 0363, Punkt 2, und ADR 0214 in diesem Teil.
3. **Eine Position je Handwerkerrechnung.** Eine Rechnung der Art `rechnung`
   mit mindestens zwei Positionen wird eine Position, wenn keine Zeile einen
   Abschnitt, einen Rabatt oder mehrere mögliche Kostenarten trägt, alle
   dieselbe Kostenart tragen oder keine, alle dieselbe Einheit tragen oder
   keine, und höchstens eine Zeile eigene Lohnkosten vom Dokument nennt. Die
   Position trägt den Rechnungsbetrag, den Zeitraum vom ersten bis zum letzten
   Tag und die Lohnkosten der Rechnung; die gelesenen Zeilen stehen an ihr zum
   Aufklappen. Verschiedene Wohnungen bleiben getrennt (Schornsteinfeger), und
   druckt das Dokument den Lohn je Zeile, bleibt die Aufteilung stehen
   (Rauchwarnmelder, zwei Positionen nach dem bestätigten Testfall). Das
   ersetzt ADR 0358, Punkt 6, in diesem Teil.
4. **Wohnung und Mieter.** Der Fragebogen liest je Zeile und für die ganze
   Rechnung, für wen gearbeitet wurde, wie gedruckt (Feld `wohnung`). Steht
   darin der Familienname eines Mieters, dessen Mietverhältnis im
   Leistungszeitraum läuft, und gehören alle so getroffenen Mietverhältnisse
   zu genau einer Einheit, ist die Position ihr direkt zugeordnet, auch wenn
   die Lage anders heißt (Lasse). Ohne Namen die Lage, wenn sie nach der einen
   Wohnungsregel sicher ist (ADR 0294). Trifft der Name zwei Einheiten, wird
   nichts vorbelegt. An einer abgelegten Lesung ohne das Feld zählen Abschnitt
   und Ausschnitt der Zeile, dort nur über den Namen. Die Liste der Einheiten
   zeigt „Name (Lage)“ aus dem aktuellen Mietverhältnis, das der Server
   kennzeichnet.
5. **Lohnkosten.** Eine Zeile, die netto dasteht, darf Lohnkosten bis zu
   ihrem Betrag mit Umsatzsteuer tragen. Lohnkosten zählen nur mit einem
   Lohnwort (Lohn, Arbeitskosten, § 35a, haushaltsnah, Dienstleistung) an der
   Zeile oder beim Lohn der Rechnung; „Monteurstunden“ allein sind keine.
   Nennt das Dokument Lohnkosten in Höhe der ganzen Summe der Positionen, ist
   jede Position ganz Lohn. „Entfernen“ gibt Leistungsdatum und Lohnkosten
   der entfernten Karte an die erste verbleibende, wo dort nichts steht.
6. **Der gezahlte Betrag.** Der Fragebogen liest einen Zahlvermerk, auch
   handschriftlich (`gezahlt_betrag`, `gezahlt_datum`). Liegt der Betrag unter
   dem Rechnungsbetrag, tragen die Positionen ihn als Kosten, im Verhältnis
   ihrer Beträge ohne Rest, mit „prüfen“ und dem Rechnungsbetrag im Satz
   daneben; das Zahlungsdatum kommt aus dem Vermerk, wenn keines steht. Der
   Rechnungsbetrag am Kopf bleibt.
7. **Eine Rabattspalte ist kein Nachlass**: ein Prozentsatz an einer Zeile,
   deren Wortlaut weder Rabatt noch Nachlass noch einen Abzug nennt, und ein
   positiver Betrag lassen die Zeile, wie sie ist (gegen ADR 0402 nur in
   diesem Fall).
8. **Die Umrechnung wird gesagt**: unter jedem von netto auf den
   Rechnungsbetrag gebrachten Betrag steht, was auf dem Dokument steht und was
   daraus wird (`betrag_netto_auf_brutto`). Die Zahlen kommen vom Server.

## Begründung

Die Zeile allein trägt das Gewerk bei Teilleistungen nicht, und ein
Vermieter, der jede Karte von Hand zuordnet, verliert dabei Lohnkosten und
Leistungsdatum, ohne es zu merken. Überschrift und Gewerk im Briefkopf sind
Text auf dem Dokument, wie die Zeile; der Firmenname ist es nicht, weil er
oft ein anderes Gewerk nennt als die Leistung („Heizung Sanitär“ bei einer
Duscharmatur, „Messtechnik“ bei einem Rauchwarnmelder). Der Vorschlag trägt
„prüfen“, weil die Überschrift eine ganze Rechnung meint und nicht jede Zeile.

Eine Position je Gewerk ist, wie der Vermieter die Rechnung denkt; die
Einzelzeilen bleiben sichtbar. Wo das Dokument selbst trennt (Wohnung,
Lohnkosten je Zeile), wird nicht zusammengefasst, weil sonst eine Angabe des
Dokuments verloren ginge.

Die Regeln zum Wegfall rechnen nichts außer Addition ganzer Cent (Regel 1)
und behalten eine Zeile mit Geld im Zweifel. Ein Satz ohne Betrag mit dem
Betrag der Folgezeile ist an der Fundstelle erkennbar, nicht an einer
Deutung.

Der Name des Mieters ist auf Handwerkerrechnungen verlässlicher als die Lage,
weil die Lage dort anders heißt als im Bestand („1. Obergeschoss“ und „1.
Geschoss mitte“).

## Verworfene Alternativen

- **Kostenart aus dem Lieferanten.** Verworfen wie in ADR 0363: der
  Firmenname nennt zu oft ein anderes Gewerk.
- **Das Modell ordnet die Kostenart zu.** Regel 3 erlaubt es für die
  Zuordnung, aber eine Wortliste ist wiederholbar und prüfbar, und dieselbe
  Liste deutet die Zeilen schon (ADR 0214).
- **Jede Rechnung zusammenfassen.** Verworfen: Gebührenbescheide und
  Hausgeldabrechnungen tragen mehrere Kostenarten, und Zeilen für
  verschiedene Wohnungen gehören getrennt.
- **Zeilen mit Geld still entfernen, wenn ein Wort passt.** Verworfen bis auf
  die Zahlungswörter: eine Zeile fällt sonst nur, wenn die Rechnung ohne sie
  aufgeht.
- **Den gezahlten Betrag als Rechnungsbetrag führen.** Verworfen: der
  Rechnungsbetrag ist, was das Dokument ausweist; gezahlt ist eine Tatsache
  daneben.

## Folgen

- 2026-11-09: Nachbau an den gesicherten Lesungen des Laufs: 170 statt 240
  Positionen, 107 statt 189 ohne Kostenart, keine Position über 0 Cent, keine
  Hausgeldzahlung als Position. Die Sollwerte der Issues #1600 bis #1602 sind
  mit den echten Funktionen nachgestellt; die neuen Felder sind dabei von den
  Seitenbildern abgelesen eingesetzt.
- 2026-11-09: Der Fragebogen der Rechnung ändert sich und mit ihm seine
  Prüfsumme in der Fassung jeder Lesung (ADR 0265). Lesungen von vorher
  tragen Überschrift, Wohnung und Zahlvermerk nicht; Wegfall, Rabattspalte,
  Zusammenfassen und die Wohnung über den Namen wirken auch an ihnen.
- 2026-11-09: Zwei Fälle in `tests/belegvorbelegung.test.ts` zur Umrechnung
  von netto nennen jetzt zwei Gewerke, damit sie weiter je Zeile rechnen;
  Beträge und Sollwerte sind unverändert.
- 2026-11-09: Die Oberfläche zeigt ein Feld „Leistungstag“ mit „Zeitraum
  angeben“, wenn von gleich bis ist, und den Hinweis auf fehlende Seiten
  rechts über den Angaben (#1607; ändert #1198, Punkt 4). Gebaut im Auftrag
  von Lasse in Nicos Bereich; Nico sieht durch.
- 2026-11-10: Nachprüfung des Laufs vom 2026-11-09, zu Punkt 1 und 3: das
  Leistungsdatum einer weggefallenen Zeile über 0,00 Euro, einer Kulanz oder
  eines Hinweises zählt zum Zeitraum der Position, ihr Betrag nicht. Nur an
  einer Rechnung der Art `rechnung` mit einer Position, zusammengefasst oder
  weil nur eine Zeile blieb; bei mehreren Positionen ist nicht zu sagen, zu
  welcher der Tag gehört. Eine Zahlung oder Steuerzeile trägt kein
  Leistungsdatum. Testfall Sanitär: 03.07. bis 17.07.2026 statt bis 10.07.;
  an den übrigen 60 Rechnungslesungen der Sicherung ändert sich nichts.
- 2026-11-11: Punkt 2 ist durch ADR 0484 ersetzt: das Gewerk im Briefkopf
  zählt nur über eine kurze Liste, eine Leistung in Überschrift oder Betreff
  gilt ohne „prüfen“, und ein bekannter Messdienst als Absender schlägt den
  Messdienst vor. Aus Punkt 3 entfällt „eine ohne nimmt die der anderen“:
  zusammengefasst wird nur, wenn jede Zeile eine Kostenart trägt. Der Rest
  dieser Entscheidung gilt weiter.

## Offene Punkte

- Die Einzelzeilen kommen nur aus der Vorbelegung. Ist ein Entwurf
  gespeichert und wird neu geladen, fehlen sie; nachladen hieße, Positionen
  eines Entwurfs wieder den Zeilen der Lesung zuzuordnen.
- Ob ein Verschleißteil auf einer Wartungsrechnung zur Wartung gehört, sagt
  die Software nicht (ADR 0476).
- Ob die Kosten einer Rechnung nach Skonto der gezahlte Betrag sind, ist
  rechtlich nicht geprüft; Lasse hat es für den Testfall festgelegt.
- Der Fragebogen ist an den fünf Testfällen gemessen, nicht an einem Bestand;
  ob das Modell `ueberschrift`, `wohnung` und `zeilenart` zuverlässig füllt,
  zeigt der nächste Lauf.
