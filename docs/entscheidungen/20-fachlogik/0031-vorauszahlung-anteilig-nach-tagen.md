---
id: 0031
titel: Ein angebrochener Monat der Vorauszahlung wird nach Tagen geteilt und zugunsten des Mieters gerundet
status: entschieden
datum: 2026-08-31
bereich: fachlogik
betrifft:
  - lib/abrechnung/abrechnung.ts
grundlage: []
verwandt: [0025, 0026, 0030]
ersetzt:
geprueft: nein
---

## Kontext

Die Vorauszahlung ist ein Monatsbetrag. Der Abrechnungszeitraum besteht aus
ganzen Monaten, ein Mietverhaeltnis darin haeufig nicht: wer am 15. August
einzieht, hat im August keinen vollen Monat gezahlt.

Was tatsaechlich geflossen ist, weiss die Software nicht. Sie kennt den
vereinbarten Monatsbetrag und die Mietzeit, nicht die Kontobewegungen. Aus
diesen beiden Angaben muss sie einen Betrag herleiten, und der geht unmittelbar
in die Nachzahlung ein: eine um zehn Euro zu niedrig angesetzte Vorauszahlung
ergibt eine um zehn Euro zu hohe Nachzahlung.

## Entscheidung

Ein voller Monat zaehlt mit dem vollen Monatsbetrag, ohne jede Division.

Ein angebrochener Monat wird nach den Tagen dieses Monats geteilt: sechzehn von
einunddreissig Augusttagen ergeben sechzehn Einunddreissigstel des
Monatsbetrags.

Bleibt dabei ein Bruchteil eines Cents, wird **aufgerundet**, also zugunsten
des Mieters.

Aendert sich der Betrag mitten im Monat, zerfaellt der Monat an dieser Grenze
in zwei Abschnitte, die getrennt anteilig gerechnet werden.

## Begruendung

**Warum voller Monat ohne Division.** Das ist der Regelfall, und er ist exakt.
Wer stattdessen jeden Monat ueber Tage rechnet, erzeugt in zwoelf Monaten
zwoelf Rundungsfehler, wo keiner noetig war.

**Warum nach Tagen und nicht nach halben Monaten.** Ein halber Monat waere
einfacher und ist willkuerlich: der 15. Februar liegt anders im Monat als der
15. Juli. Nach Tagen zu teilen ist dieselbe Rechnung, mit der auch die Kosten
auf die Mietzeiten verteilt werden. Zwei verschiedene Zeitmasse in einer
Abrechnung waeren schwer erklaerbar.

**Warum aufgerundet.** Ueberall sonst im Rechenkern wird abgeschnitten, weil
der abgeschnittene Cent dann beim Vermieter bleibt. Bei der Vorauszahlung dreht
sich das Vorzeichen: sie wird abgezogen, also geht ein abgeschnittener Cent
zulasten des Mieters. Aufrunden stellt die Richtung wieder her, die ADR 0025
vorgibt. Es geht um hoechstens einen Cent je angebrochenem Monat.

## Verworfene Alternativen

**Den vollen Monatsbetrag auch fuer einen angebrochenen Monat ansetzen.**
Einfach und in der Praxis manchmal so vereinbart. Ohne Blick in den Vertrag ist
es aber eine Annahme, und sie faellt zulasten des Mieters aus, wenn sie falsch
ist.

**Die Vorauszahlung gar nicht rechnen, sondern als Jahressumme erfassen.** Am
genauesten, weil der Vermieter sie vom Konto ablesen kann. Verworfen als
alleiniger Weg: dann gibt es keine zweite Quelle mehr, gegen die sich ein
Zahlendreher pruefen liesse. Als zusaetzliche Korrekturmoeglichkeit bleibt es
offen.

**Die Vorauszahlung taggenau statt monatsweise rechnen**, also Jahresbetrag
durch 365. Verschiebt die Betraege gegenueber dem, was tatsaechlich monatlich
ueberwiesen wurde, und zwar in jedem Monat ein wenig.

## Folgen

Der errechnete Betrag ist eine Herleitung, keine Feststellung. Weicht er von
dem ab, was der Mieter wirklich ueberwiesen hat, gilt das Konto und nicht diese
Rechnung.

## Offene Punkte

2026-08-31: Es gibt noch keine Moeglichkeit, die errechnete Vorauszahlung durch
einen tatsaechlich gezahlten Betrag zu ersetzen. Solange nicht, ist die
Herleitung die einzige Quelle. Zu bauen, bevor die erste Abrechnung an einen
Mieter geht.

2026-08-31: Beim Leistungsprinzip wird eine Rechnung, deren Leistungszeitraum
ueber die Jahresgrenze laeuft, derzeit ganz in das Jahr genommen, das sie
beruehrt, statt anteilig abgegrenzt. Betrifft das Uebungsobjekt nicht, weil es
nach dem Abflussprinzip abrechnet.
