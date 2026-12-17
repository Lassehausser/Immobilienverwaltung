---
id: 0360
titel: Ergibt der Abrechnungsdienst einer Hausgeldabrechnung auf den Cent die Verbrauchserfassung der Messdienstabrechnung desselben Zeitraums, schlägt die Rückfrage vor, ihn nicht umzulegen, und nennt beide Beträge
status: entschieden
datum: 2026-10-14
bereich: fachlogik
betrifft:
  - lib/abrechnungsdienst.ts
  - lib/beleg/messdienst-schema.json
  - lib/klaerung.ts
  - lib/beleg/zuordnung.ts
  - lib/server/belegentwurf.ts
  - lib/server/bestaetigen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0101, 0230, 0259, 0301, 0317, 0334]
ersetzt:
geprueft: entfaellt
---

## Kontext

Eine Hausgeldabrechnung führte im Lauf vom 2026-10-06 eine Zeile
„Abrechnungsdienst“: 976,47 € für die Gemeinschaft, davon 202,13 € Anteil der
Wohnung (Issue #858). Der Katalog führt die Kostenart mit Rückfrage
(`klaerung_erforderlich`): ein Messdienst ist umlagefähig, die Gebühr für die
Jahresabrechnung der Gemeinschaft nicht. Seit ADR 0317 fragt die
Rechnungsseite an dieser Zeile, und die Antwort liegt an der Kostenposition.

Der Betrag war genau die Summe der beiden Posten „Verbrauchserfassung“ der
Messdienstabrechnung desselben Hauses, 864,51 € und 111,96 €. Dann ist es
dieselbe Leistung, die über die Messdienstabrechnung schon umgelegt wird.
Lasse am 2026-10-06: „nicht umlegen, wenn es die gleiche ist, sonst ist es eine
Doppelung.“ Erkennen muss das heute der Vermieter selbst.

Am 2026-10-14 hat Lasse entschieden, dass der Vorschlag nur bei Gleichheit auf
den Cent kommt und der Betrag der Gemeinschaft verglichen wird, nicht der
Anteil („ja“). Auf die Frage, ob die Bezeichnung der Kosten ein zweites Signal
sein kann: „ja“; auf den Vorschlag, bei ungleichem Betrag, aber passender
Bezeichnung einen schwächeren Hinweis zu geben: „nein wenn der Betrag nicht
gleich ist wird das nicht auftreten“. Und zum Wort: „Ich weiß nicht ob nicht
umlagefähig definiert genug ist dass der nutzer das vertseht“; auf den
Vorschlag, dass der Vorschlag sagt, was er meint und warum: „ja“.

## Entscheidung

**1. Wann der Vorschlag kommt.** An einer Zeile einer Hausgeldabrechnung mit
der Kostenart Abrechnungsdienst schlägt die Rückfrage „nicht umlegen“ vor,
wenn

- für dasselbe Haus eine Messdienstabrechnung vorliegt, deren Zeitraum den
  der Hausgeldabrechnung umfasst oder mit ihm übereinstimmt,
- und der Betrag der Zeile für die ganze Gemeinschaft (Spalte „Gesamt“) auf
  den Cent gleich ist einem Posten der Verbrauchserfassung dieser
  Messdienstabrechnung oder der Summe ihrer Posten der Verbrauchserfassung.

Posten der Verbrauchserfassung sind die Gesamtkosten der Liegenschaft, deren
Bezeichnung nach der Wortliste zum Abrechnungsdienst gehört
(„Verbrauchserfassung“, „Abrechnungsservice“, „Abrechnungsdienst“ und
ähnliche). Die Bezeichnung wählt aus, welche Posten verglichen werden; ob der
Vorschlag kommt, entscheidet allein der Betrag.

**2. Was er sagt.** Der Vorschlag sagt, was er meint, und warum, mit beiden
Beträgen: dass die Kosten nicht auf die Mieter umgelegt werden, weil dieselben
Kosten schon in der Abrechnung des Messdienstes stehen. Der Knopf heißt nach
seiner Wirkung („Nicht umlegen“), nicht nach dem Fachwort. Der Wortlaut geht
über die Meldungsdurchsicht (ADR 0334).

**3. Die Antwort gibt der Vermieter.** Der Vorschlag beantwortet die Rückfrage
nicht; sie bleibt beim Bestätigen Pflicht (ADR 0317). Ist der Betrag nicht
gleich, kommt kein Vorschlag und kein Hinweis.

## Begründung

Die Gleichheit auf den Cent ist ein Zeichen, das nicht zufällig entsteht: zwei
Verwalter, die unabhängig voneinander denselben Betrag auf den Cent abrechnen,
rechnen dieselbe Leistung ab. Eine Ähnlichkeit oder eine passende Bezeichnung
allein beweist das nicht, denn „Abrechnungsdienst“ heißt auch die Gebühr des
Verwalters für die Jahresabrechnung, und die ist eine andere Leistung. Nach
Lasses Einschätzung kommt der Fall mit ungleichem Betrag nicht vor; ein
Hinweis dafür wäre eine Warnung ohne Anlass.

Verglichen wird der Betrag der Gemeinschaft, weil die Messdienstabrechnung die
Kosten der ganzen Liegenschaft nennt; der Anteil der Wohnung ist nach einem
anderen Schlüssel geteilt und träfe den Betrag des Messdienstes nie.

Das Fachwort „nicht umlagefähig“ steht an vielen Stellen im System; es hier
zu ersetzen, gehört in die Meldungsdurchsicht. Für den Vorschlag reicht, dass
er die Wirkung nennt und den Grund mit Zahlen, damit der Vermieter ihn prüfen
kann, ohne das Wort zu kennen.

## Verworfene Alternativen

**Ein Hinweis auch bei ungleichem Betrag, wenn die Bezeichnung passt.** Von
Lasse abgelehnt; siehe Begründung.

**Den Abrechnungsdienst bei Gleichheit still auf „nicht umlegen“ setzen.** Die
Rückfrage ist eine Aussage des Vermieters über eine Rechtsfrage (ADR 0317),
und ein Zahlenzeichen ersetzt sie nicht.

**Den Anteil der Wohnung vergleichen.** Siehe Begründung.

## Folgen

- Der Server sucht beim Vorbelegen einer Hausgeldabrechnung die
  Messdienstabrechnung des Hauses für den Zeitraum und vergleicht die Beträge;
  der Vorschlag steht an der Position mit beiden Beträgen und der Kennung der
  Messdienstabrechnung.
- Der Vorschlag setzt voraus, dass die Lesung den Betrag der Spalte „Gesamt“
  führt (`gesamtbetrag`) und die Messdienstabrechnung ihre Gesamtkosten der
  Liegenschaft. Fehlt eins, kommt kein Vorschlag.
- Die Anzeige des Vorschlags mit Knopf und Satz ist Oberfläche (Nico), Text als
  Platzhalter.
- 2026-10-14: Die Lesung der Messdienstabrechnung führte die Gesamtkosten der
  Liegenschaft nur je Gruppe (Heiz-, Warmwasser-, Kaltwasserkosten); die
  Posten der Verbrauchserfassung stecken darin, im Lauf vom 2026-10-06 unter
  den Heiz- und den Kaltwasserkosten. Ohne sie kam der Vorschlag nie. Lasse
  auf die Frage, sie mitzulesen: „ja unterposten mitlesen aber in der
  kostenaufstellung zusammenlegen“. Der Fragebogen liest sie seither im
  eigenen Feld `gesamtkosten_posten`, mit ihrer Gruppe; `gesamtkosten` und die
  Probe der Einzelbeträge bleiben, wie sie waren. Der Vergleich nimmt die
  Unterposten zu den Posten der Gesamtkosten dazu. Kostenzeilen und Beträge je
  Wohnung bleiben bei den Gruppen; aus einem Unterposten entsteht keine.
  Wirksam erst mit dem nächsten Lesen eines Messdienstblatts, am Modell nicht
  gemessen.

## Offene Punkte

- Ob ein Abrechnungsdienst, der dieselbe Leistung wie der Messdienst ist,
  nicht umgelegt werden darf oder nur einmal umgelegt werden darf, ist
  Rechtsfrage und ungeprüft.
- Ob derselbe Vergleich für weitere Kostenarten gelten soll, die auf beiden
  Blättern stehen können (Gerätemiete, Wartung), ist nicht entschieden. Für die
  Heizkosten gilt ADR 0259.
