---
id: 0056
titel: Ein Beleg fuehrt vier Betraege und eine Steueraufteilung, nicht einen Betrag und einen Satz
status: entschieden
datum: 2026-09-02
bereich: fachlogik
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/pruefung.ts
grundlage:
  - "EN 16931"
verwandt: [0004, 0011, 0020, 0037, 0038, 0040, 0042]
ersetzt:
geprueft: nein
---

## Kontext

Das Extraktionsschema kannte genau ein Betragsfeld, den Endbetrag, und genau
einen Steuersatz.

Die Durchsicht von 124 echten Aufnahmen am 2026-09-01 hat beides widerlegt.
`docs/fachwissen/belegarten.md` haelt es fest:

**Auf mindestens acht von 49 Kostenbelegen ist der auffaelligste Betrag nicht
der Kostenbetrag.**

| Beleg | Kostenbetrag | Was daneben steht |
|---|---|---|
| Schmutzwasser | 368,36 € | 38,36 € Zahlbetrag nach Vorauszahlung |
| Fassade | 46.779,35 € | 7.091,91 € Restbetrag nach zwei Abschlaegen |
| Kipptor | 1.523,15 € | 1.477,46 € nach Skonto |

Der Schmutzwasserfall ist der gefaehrlichste: **Faktor zehn**, und beide Zahlen
sind fuer sich stimmig. Die Gegenrechnung aus ADR 0037 geht auf, gleich welche
von beiden gegriffen wird. Der Kipptorfall ist im eigenen Bestand tatsaechlich
falsch gelesen worden: das Modell hat 1.477,46 als Rechnungsbetrag eingetragen.

Dazu kommen **vier Steuerregime in einem einzigen Jahrgang**: 19 % bei
Handwerkern, 7 % bei Wasser, 0 % bei Grundsteuer, Abfall und Schmutzwasser, und
Versicherungsteuer bei fuenf Belegen. Die Steuerprobe kannte eines davon und
haette bei den anderen dreien einen Fehler gemeldet, der keiner ist.

Und ein Widerspruch im Schema selbst, seit seiner ersten Fassung: die
Beschreibung von `ust_satz` versprach, dass bei mehreren Saetzen "jede Position
ihren eigenen traegt" — das Feld an der Position gab es nicht.

## Entscheidung

Der Beleg fuehrt die Betraege nach **EN 16931**, der europaeischen
Rechnungsnorm:

| Feld | EN 16931 | Was es ist |
|---|---|---|
| `bruttobetrag` | BT-112 | der Rechnungsbetrag einschliesslich Steuer, **vor** jedem Abzug |
| `bereits_gezahlt` | BT-113 | Abschlaege, Anzahlungen, Teilzahlungen, geleistete Vorauszahlungen |
| `zahlbetrag` | BT-115 | was noch zu ueberweisen ist |
| `skonto_betrag` | — | der bedingte, ermaessigte Betrag; weder das eine noch das andere |

Geprueft wird die Kette: **BT-112 minus BT-113 ergibt BT-115.** Stehen alle drei
da und geht sie nicht auf, ist eine der drei Zahlen falsch gelesen, und das ist
ein schwerer Befund.

Die Steuer steht als **Liste, eine Zeile je Satz**, mit Satz, Art,
Bemessungsgrundlage und Steuerbetrag. Die Art ist eine Aufzaehlung:
`umsatzsteuer`, `versicherungsteuer`, `steuerfrei`, `reverse_charge`,
`unbekannt`. Gerechnet wird nur gegen `umsatzsteuer` und `unbekannt`.

Die Position traegt einen eigenen `ust_satz`. Damit ist der Widerspruch behoben.

## Begruendung

**Warum die Norm und nicht eigene Namen.** EN 16931 zaehlt die schweren Faelle
bereits auf, liefert die Rechenproben mit, und `lib/beleg/erechnung.ts` liest
sie ohnehin schon. Dieselben Groessen auf beiden Wegen heisst: der Modellweg und
der E-Rechnungsweg lassen sich gegeneinanderhalten, ohne zu uebersetzen. Eine
eigene Benennung haette denselben Aufwand gekostet und diesen Vorteil nicht
gehabt.

**Warum eine Kette und nicht ein Feld mehr.** Ein zusaetzliches Feld allein
haette den Faktor-Zehn-Fall nicht gefangen: das Modell haette den Zahlbetrag
weiterhin in beide Felder schreiben koennen. Erst die Probe macht die
Verwechslung sichtbar, und sie ist reine Subtraktion ganzer Cent.

**Warum Skonto ein eigenes Feld ist.** Der ermaessigte Betrag ist bedingt: er
gilt nur bei Zahlung innerhalb der Frist. Er ist deshalb weder der
Rechnungsbetrag noch der Zahlbetrag, und ohne eigenes Fach landet er in einem
der beiden. Genau das ist am Kipptorbeleg passiert.

**Warum die Steuerart und nicht nur der Satz.** Ein Nullsatz bei Grundsteuer ist
richtig, Versicherungsteuer ist keine Umsatzsteuer, und beim Uebergang der
Steuerschuld steht null Steuer bei einer Bemessungsgrundlage ungleich null. Ohne
die Art meldet die Probe in allen drei Faellen einen Fehler, der keiner ist —
und eine Pruefung, die regelmaessig falsch anschlaegt, wird nicht gelesen.

**Warum eine Liste und kein Satz.** EN 16931 verlangt je Satz eine eigene
Bemessungsgrundlage. Eine einzelne Nettozahl ueber 19 % und 7 % hinweg ist
normwidrig und zugleich ein sicheres Zeichen fuer eine misslungene Extraktion.

## Verworfene Alternativen

**Ein Betragsfeld behalten und den Rest in die Anmerkung schreiben.** Billig und
haette den Fall sichtbar gemacht. Ausgefallen, weil eine Anmerkung Fliesstext
ist: sie laesst sich lesen, aber nicht nachrechnen, und die Probe ist hier der
ganze Wert.

**Das Modell die Differenz ausrechnen lassen.** Naheliegend, weil es die Zahlen
ohnehin vor sich hat. Ausgefallen an AGENTS.md Regel 3: das Modell liest, dieser
Code rechnet. Und die Probe waere wertlos, wenn dieselbe Stelle beide Seiten
erzeugt.

**Den Zahlbetrag als Kostenbetrag nehmen.** Waere fuer die Zahlung richtig und
fuer die Abrechnung falsch. Umgelegt wird, was die Leistung gekostet hat, nicht
was diesmal ueberwiesen wurde. Der Unterschied ist beim Schmutzwasserbeleg
Faktor zehn.

**Nachlaesse und Zuschlaege auf Belegebene gleich mitmodellieren.** EN 16931
kennt sie, und der E-Rechnungsweg behandelt sie bereits. Ausgefallen fuer diesen
Zug, weil sie im eigenen Bestand nicht belegt sind: die dort vorkommenden
Abzuege sind Abschlaege und Skonto, und beide haben jetzt ihr Fach. Siehe Offene
Punkte.

## Folgen

`RohBeleg` traegt die neuen Felder **optional**. Die 124 bereits abgelegten
Antworten bleiben lesbar, und der skalare `ust_satz` wird als Rueckfall
weiterhin ausgewertet, wenn keine Steueraufteilung vorliegt.

Das Ausgabeschema ist damit deutlich groesser geworden. Das ist die Gegenrichtung
zu einem gemessenen Befund, wonach flache und knappe Schemata besser extrahiert
werden. Ob es sich rechnet, ist am naechsten Lauf zu sehen und nicht vorher zu
behaupten.

Der Lohnkostenanteil nach § 35a EStG ist **nicht** aufgenommen worden, obwohl
neun Rechnungen ihn ausweisen. Er steht im Feldverzeichnis als Kannfeld und hat
noch kein Fach im Schema. Grund: er gehoert in die steuerliche Vorbereitung, und
die ist nach ADR 0002 ausdruecklich nicht in Arbeit.

- 2026-10-15: Seit ADR 0379 hat der Lohnkostenanteil ein Fach im Schema, je
  Zeile und fuer die ganze Rechnung, und geht als Angabe an den Mieter in den
  Brief. Der Grund oben gilt dafuer nicht mehr.

## Offene Punkte

**Nachlaesse und Zuschlaege auf Belegebene fehlen im Modellweg.** Der
E-Rechnungsweg kennt sie seit dem Lauf gegen die Musterdateien, wo 37 Rechnungen
ohne sie nicht aufgingen. Taucht ein solcher Beleg als Foto auf, geht die
Zeilensumme nicht auf und der Nutzer bekommt einen Befund — die Fehlerrichtung
ist also die sichere.

**Die Versicherungsteuer wird gelesen und nicht gerechnet.** Ihre Saetze sind
andere als die der Umsatzsteuer, und ob sie ueberhaupt zu pruefen ist, ist eine
Fachfrage.

**EN 16931 ist nicht anwaltlich geprueft**, ebenso wenig die Zuordnung der
deutschen Auslaesewoerter (Abschlag, Anzahlung, bereits gezahlt, Teilzahlung,
abzueglich) zu BT-113. Beides ist aus der technischen Anleitung der Kommission
uebernommen und gehoert gegengelesen.

**Ob die Kette in der Praxis oft genug vollstaendig dasteht**, war offen. Sie
greift nur, wenn Rechnungsbetrag und Zahlbetrag beide gelesen wurden.

2026-09-02: **Der erste Lauf hat sofort einen Fall gezeigt, und einen
Beschreibungsfehler dazu.** Auf dem Kipptorbeleg liest das Modell den
Rechnungsbetrag jetzt richtig als 1.523,15 statt der 1.477,46 nach Skonto — das
war der Zweck. Es legte die 1.477,46 aber in `zahlbetrag` statt in
`skonto_betrag`, worauf die Kette nicht aufging und einen schweren Befund
meldete, der keiner war. Beide Feldbeschreibungen nennen den Fall seither beim
Namen; danach geht die Kette auf und die Konfidenz steigt von 0,46 auf 0,53.

Das ist die Art Fehler, die eine Beschreibung macht und keine Rechnung: das
Schema war richtig, die Anleitung dazu nicht scharf genug.
