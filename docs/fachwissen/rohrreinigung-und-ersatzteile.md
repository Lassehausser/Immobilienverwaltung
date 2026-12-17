# Rohrreinigung, Rauchwarnmelder und Ersatzteile

**Nichts in dieser Datei ist anwaltlich geprüft.** Recherchiert am
2026-11-09 für Issue #1603; gelesen sind die genannten Quellen, die
Gerichtsentscheidungen nur in Zusammenfassungen, nicht im Volltext. Die
Entscheidung dazu ist ADR 0476 (`geprueft: nein`).

Im Produkt stehen die Erklärsätze ohne den Zusatz „ungeprüft“ (Lasse,
2026-11-09). Hier und an der Entscheidung bleiben sie als recherchiert, nicht
anwaltlich geprüft geführt.

## Rohrreinigung

| Aussage | Grundlage | Prüfstatus | Datum |
|---|---|---|---|
| Eine Verstopfung zu beseitigen ist Instandsetzung und nicht umlegbar. | § 1 Abs. 2 Nr. 2 BetrKV (Wortlaut gelesen); einhellig in den gefundenen Fachquellen | sekundaer | 2026-11-09 |
| Regelmäßige, vorbeugende Rohrreinigung ist allenfalls sonstige Betriebskosten und nur umlegbar, wenn der Mietvertrag sie einzeln nennt; ob überhaupt, ist streitig. | § 2 Nr. 17 BetrKV, § 1 Abs. 1 BetrKV (Wortlaut gelesen); dagegen AG Gelsenkirchen, 21.05.2021, 202 C 181/20; Analogie BGH, 07.04.2004, VIII ZR 167/03 (Dachrinne) | sekundaer | 2026-11-09 |
| „Regelmäßig“ heißt wiederkehrend und nicht durch eine schon aufgetretene Störung veranlasst. | BGH, 05.10.2022, VIII ZR 117/21; BGH VIII ZR 123/06 | sekundaer | 2026-11-09 |
| Eine Entscheidung des BGH oder eines Landgerichts genau zur Rohrreinigung ist nicht gefunden. | — | ungeprueft | 2026-11-09 |

Erklärsatz im Produkt (Katalog, Migration 0152):

> Eine Verstopfung zu beseitigen ist eine Reparatur und wird nie umgelegt.
> Regelmäßige, vorbeugende Reinigung lässt sich nur umlegen, wenn der
> Mietvertrag die Rohrreinigung ausdrücklich nennt, und auch dann ist sie
> umstritten.

## Rauchwarnmelder

| Aussage | Grundlage | Prüfstatus | Datum |
|---|---|---|---|
| Die regelmäßige Prüfung ist als sonstige Betriebskosten umlegbar, wenn der Mietvertrag sie erfasst. | BGH, 05.10.2022, VIII ZR 117/21 | sekundaer | 2026-11-09 |
| Miete der Geräte ist nicht umlegbar, sie steht der Anschaffung gleich. | BGH, 11.05.2022, VIII ZR 379/20 | sekundaer | 2026-11-09 |
| Der Austausch eines defekten Melders, auch als „Gerätepauschale mit Ersatzgerät“, ist Instandsetzung und nicht umlegbar. | Fachquelle (Haus & Grund Berlin); Ableitung aus den beiden BGH-Entscheidungen; keine Entscheidung zu dieser Pauschale gefunden | ungeprueft | 2026-11-09 |

Erklärsatz im Produkt (Katalog an `rauchwarnmelder_wartung`, Migration 0152,
und an der Instandhaltung von Rauchwarnmeldern):

> Die jährliche Prüfung der Rauchwarnmelder kann umgelegt werden, wenn der
> Mietvertrag sie nennt. Kauf, Miete und Ersatz eines defekten Melders werden
> nie umgelegt.

## Ersatzteile

| Aussage | Grundlage | Prüfstatus | Datum |
|---|---|---|---|
| Ein Ersatzteil, das einen Defekt behebt, ist Instandsetzung und nie umlegbar, auch auf einer Wartungsrechnung. | § 1 Abs. 2 Nr. 2 BetrKV (Wortlaut gelesen); AG Lichtenberg, 30.01.2003, 10 C 281/02 | sekundaer | 2026-11-09 |
| Kleine Verschleißteile, die bei der Wartung regelmäßig getauscht werden (Dichtung, Filter, Düse, Elektrode), gelten überwiegend als Wartung; als grobe Grenze nennt ein Amtsgericht etwa 25 Euro je Teil. | AG Lichtenberg, 30.01.2003, 10 C 281/02; die Quellen widersprechen sich bei der Brennerdüse | sekundaer | 2026-11-09 |
| Auf einer reinen Reparaturrechnung ist alles Instandsetzung, auch Anfahrt und Kleinmaterial. | LG Duisburg, 02.03.2004, 13 S 265/03 (Vollwartung, Zusammenfassung) | sekundaer | 2026-11-09 |

Erklärsatz im Produkt (an einer Zeile, die der Fragebogen als Material
führt, `ersatzteil_nicht_umlegbar` in `lib/meldungen.ts`):

> Ersatzteile gehören zur Reparatur, und Reparaturen zahlt der Vermieter
> selbst. Umlegbar ist nur die Wartung, also Prüfen, Reinigen und Einstellen.

Die Software unterscheidet kein Verschleißteil vom Ersatzteil. Sie schlägt
jedes als Material gelesene Teil als Instandhaltung vor, mit „prüfen“; der
Vermieter stellt ein Verschleißteil einer Wartung selbst um.

## Quellen

- gesetze-im-internet.de, BetrKV §§ 1 und 2
- berliner-mieterverein.de (BGH VIII ZR 167/03 und VIII ZR 146/03, VIII ZR 117/21; AG Lichtenberg 10 C 281/02 und 7 C 303/02)
- haufe.de (Rohrverstopfung im Mietrecht; Rauchwarnmelder-Wartung; Vollwartung)
- hausverwaltung-gruenbeck.de (Kostentragung Abflussverstopfung)
- fuchsbriefe.de (AG Gelsenkirchen 202 C 181/20)
- anwaltonline.com (Entwässerungskosten; LG Duisburg 13 S 265/03)
- otto-schmidt.de, vdiv.de (BGH VIII ZR 379/20)
