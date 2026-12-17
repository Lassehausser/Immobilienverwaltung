---
id: 0015
titel: Der Kostenart-Katalog wird ausgeliefert und enthält auch nicht umlagefähige Positionen
status: entschieden
datum: 2026-08-07
bereich: fachlogik
betrifft:
  - supabase/migrations/0002_kostenart_katalog.sql
  - docs/fachwissen/umlage.md
grundlage:
  - "§ 2 BetrKV"
  - "§ 1 Abs. 2 BetrKV"
verwandt: [0014]
ersetzt:
geprueft: nein
---

## Kontext

Die Zuordnung eines Belegs zu einer Kostenart entscheidet über Umlagefähigkeit
und Umlageschlüssel. Sie muss deshalb gegen eine feste Liste laufen, nicht gegen
freien Text. Verwalter benennen dieselbe Position unterschiedlich, teils mit
Tippfehlern, und diese Vielfalt darf nicht in die Datenbank durchschlagen.

Offen war, welche Positionen in die Liste gehören und wer sie pflegt.

## Entscheidung

Der Katalog wird als Migration ausgeliefert, mit `benutzer_id IS NULL`. Nutzer
können eigene Einträge ergänzen, den Systemkatalog aber nicht ändern.

**Aufnahmekriterium:** eine Position gehört in den Katalog, wenn sie in einer
realen Abrechnung auftauchen kann. Nicht die Umlagefähigkeit entscheidet über
die Aufnahme, sondern das Vorkommen.

Damit enthält der Katalog drei Gruppen:

| Gruppe | Anzahl | Zweck |
|---|---|---|
| `ja` | 20 | Umlage |
| `nein` | 7 | erkennen und aussondern |
| `klaerung_erforderlich` | 4 | Rückfrage an den Nutzer |

Jeder Eintrag trägt `rechtsgrundlage`. Wo der Kontoname allein nicht
entscheidet, trägt er zusätzlich `klaerungshinweis` mit der konkreten Frage.

## Begründung

Die zweite Gruppe ist der nicht offensichtliche Teil. Wären Verwaltervergütung,
Instandhaltungsrücklage und Bankgebühren nicht im Katalog, könnte das Produkt
sie nicht benennen und damit auch nicht begründet aussondern. Sie fielen
stattdessen unter "unbekannt", und der Nutzer müsste selbst entscheiden, was er
gerade nicht kann. Aussondern ist eine Leistung des Produkts, keine Leerstelle.

Die dritte Gruppe ist die eigentliche Wertschöpfung. `abrechnungsdienst` kann
Messdienst sein, dann umlagefähig nach § 7 Abs. 2 HeizkostenV, oder die Gebühr
für die WEG-Jahresabrechnung, dann Verwaltungskosten und ausgeschlossen nach
§ 1 Abs. 2 Nr. 1 BetrKV. Im Anlassfall ging es um 202,13 Euro. Ein Produkt, das
hier still entscheidet, produziert entweder eine angreifbare Abrechnung oder
einen Verlust beim Vermieter.

Ausgeliefert statt nutzergepflegt, weil ein Kleinvermieter den BetrKV-Katalog
nicht kennt und ihn auch nicht kennen muss.

## Verworfene Alternativen

**Nur umlagefähige Positionen aufnehmen.** Nimmt dem Produkt die Fähigkeit,
nicht umlagefähige Kosten zu benennen. Genau diese Fähigkeit unterscheidet es
von einer Tabellenkalkulation.

**Freier Text statt Katalog.** Macht deterministische Umlage unmöglich, weil
jede Rechenregel am Kostenart-Code hängt.

**Nutzer pflegen den Katalog selbst.** Verschiebt eine Rechtsfrage auf jemanden,
der sie nicht beantworten kann.

**Nur zwei Zustände, umlagefähig ja oder nein.** Zwingt zu einer Entscheidung an
der Stelle, wo genau die Mehrdeutigkeit das Problem ist. Der dritte Zustand ist
die Entscheidung, die Frage sichtbar zu machen.

## Folgen

Kein `code` aus dem Systemkatalog wird umbenannt, sobald echte Belege darauf
verweisen. Neue Positionen kommen als weitere Migration dazu.

`docs/fachwissen/umlage.md` und der Katalog müssen zusammenpassen. Derzeit gibt
es dafür keine maschinelle Prüfung, was eine Lücke ist.

Die Zuordnung eines Verwalter-Kontonamens auf einen Code läuft über ein
Sprachmodell und muss vom Nutzer bestätigt werden. Ab der Bestätigung rechnet
ausschließlich deterministischer Code mit dem festen Code.

## Offene Punkte

Alle Paragraphenbezüge sind **nicht anwaltlich geprüft**. Sie stehen in
`rechtsgrundlage`, damit sie prüfbar sind, nicht weil sie geprüft wären.

Beim Eintrag `rauchwarnmelder_miete` fehlt das BGH-Aktenzeichen.

Eine Prüfung, die `docs/fachwissen/umlage.md` gegen den Katalog in der Datenbank
abgleicht, fehlt. Solange sie fehlt, können die beiden auseinanderlaufen.
