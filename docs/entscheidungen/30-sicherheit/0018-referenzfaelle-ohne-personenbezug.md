---
id: 0018
titel: Referenzfaelle im Repository enthalten Zahlen, aber keinen Personenbezug
status: entschieden
datum: 2026-08-21
bereich: sicherheit
betrifft:
  - docs/fachwissen/referenzfaelle.md
  - lib/abrechnung/__tests__/
grundlage:
  - "Art. 4 Nr. 1 DSGVO"
verwandt: [0013, 0016]
ersetzt:
geprueft: nein
---

## Kontext

Das Abnahmekriterium des Produkts lautet: die berechneten Betraege je Einheit
stimmen mit einer real erstellten Abrechnung ueberein. Als Golden Test
funktioniert das nur, wenn die erwarteten Werte im Repository liegen, weil die
automatische Pruefung sie sonst nicht vergleichen kann.

Die Quelle dieser Werte ist eine echte Abrechnung eines echten Objekts mit
echten Mietern. Das Repository liegt bei GitHub, derzeit auf privat gestellt.

`docs/fachwissen/README.md` sieht dafuer die Datei `referenzfaelle.md` vor. Sie
fehlt bis heute.

## Entscheidung

Ein Referenzfall im Repository enthaelt ausschliesslich:

Betraege, Flaechen, Miteigentumsanteile, Zeitraeume, Umlageschluessel und
Kostenarten.

Er enthaelt nicht: Namen, Anschriften, Kontodaten, Aktenzeichen,
Objektbezeichnungen oder sonstige Angaben, die auf ein bestimmtes Objekt oder
eine bestimmte Person zeigen. Einheiten werden durchnummeriert.

Diese Regel gilt fuer `docs/fachwissen/referenzfaelle.md`, fuer jede Testdatei
und fuer jede Migration. Sie gilt unabhaengig davon, ob das Repository privat
oder oeffentlich steht.

## Begruendung

Die Zahlen sind der Teil, der den Test traegt. Der Personenbezug ist der Teil,
der ihn gefaehrlich macht. Beide lassen sich trennen, ohne dass der Test an
Wert verliert: eine Umlage rechnet an Flaechen und Anteilen, nicht an Namen.

Die Regel steht ausdruecklich unabhaengig vom Sichtbarkeitsstatus des
Repositories. Ein privates Repository kann oeffentlich gestellt werden, geforkt
werden oder in ein Backup geraten. Eine Regel, die an einer Einstellung haengt,
die sich mit zwei Klicks aendern laesst, ist keine.

## Verworfene Alternativen

**Echte Namen im Test, weil das Repository privat ist.** Verlaesst sich auf eine
Einstellung statt auf den Inhalt. Ausserdem laeuft die automatische Pruefung bei
jedem Hochladen und verarbeitet den Inhalt mit.

**Den Golden Test ausserhalb des Repositories halten.** Damit liefe er nicht in
der CI mit, und Regel 5 aus AGENTS.md haette weiterhin keine Absicherung. Genau
diese Luecke soll der Referenzfall schliessen.

**Vollstaendig erfundene Zahlen.** Trennt sauber und prueft nichts. Siehe
ADR 0016.

## Folgen

`docs/fachwissen/referenzfaelle.md` kann angelegt werden, sobald die erste
Abrechnung von Hand nachgerechnet ist.

Der Referenzfall in `docs/schema-README.md` Abschnitt "Referenzfall fuer den
Golden Test" entspricht dieser Regel bereits: er nennt Betraege und einen
Miteigentumsanteil, aber keinen Namen und keine Adresse.

Eine maschinelle Pruefung auf Personenbezug gibt es nicht und ist auch schwer zu
bauen. Der `pre-commit`-Hook erkennt Schluessel, keine Personennamen. Diese
Regel haengt damit an der Sorgfalt beim Schreiben.

2026-09-29: Eine Ausnahme fuer den Namen des eigenen Vermieters in
Testdateien steht in ADR 0224. Fuer Mieter und alle uebrigen Namen gilt diese
Regel unveraendert.

## Offene Punkte

**Restrisiko der Wiedererkennbarkeit, bewusst hingenommen.** Betraege und
Miteigentumsanteil sind fuer einen fremden Leser nicht identifizierend: von
"207 von 1000" und "4.374,79" fuehrt kein Weg zu einer Adresse. Fuer jemanden,
der die passende WEG-Jahresabrechnung bereits besitzt, ist die Zuordnung
dagegen moeglich. Der Miteigentumsanteil ist innerhalb einer Gemeinschaft nahezu
eindeutig, und die Paarung aus Vorauszahlung und Nachforderung ist eine Aussage
ueber die finanzielle Lage eines bestimmten Haushalts. Der Kreis derer, die
diesen Abgleich fuehren koennten, ist klein und hat die Daten ohnehin.

Ob mehrere Referenzfaelle desselben Objekts ueber Jahre hinweg in Summe mehr
preisgeben als jeder einzelne. Zu pruefen, wenn der zweite dazukommt.

`.gitignore` schliesst `*.pdf` und `/testdaten/` aus, aber keine Bilddateien.
Ein abfotografierter Mietvertrag als `.jpg` faellt heute durch kein Netz.
