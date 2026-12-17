---
id: 0025
titel: Die Rundungsdifferenz traegt der Vermieter, nicht die Mieter
status: entschieden
datum: 2026-08-24
bereich: fachlogik
betrifft:
  - lib/abrechnung/geld.ts
grundlage: []
verwandt: [0004, 0011]
ersetzt: 0011
geprueft: nein
---

## Kontext

Wird ein Betrag auf mehrere Einheiten verteilt und jeder Anteil auf ganze Cent
gebracht, weicht die Summe der Anteile vom Gesamtbetrag ab. Die Differenz liegt
typischerweise bei ein bis fuenf Cent und tritt bei fast jeder Kostenart auf.

ADR 0011 hat diese Frage als offen festgehalten und vier Kandidaten benannt.
Sie blieb offen, weil eine rechtliche Seite vermutet wurde.

Eine Recherche am 2026-08-24 hat dazu nichts Verbindliches gefunden: weder ein
Urteil noch eine Empfehlung eines Verbandes dazu, wer die Restcent traegt.
Fachliteratur behandelt Rundungsdifferenzen buchhalterisch, nicht juristisch.
Gefunden wurde stattdessen die Unterscheidung des BGH zwischen formellen und
inhaltlichen Fehlern: ein formeller Fehler macht die ganze Abrechnung
unwirksam, ein inhaltlicher korrigiert nur die betroffene Position. Eine
Abweichung von wenigen Cent waere bestenfalls inhaltlich.

Damit ist die Frage keine Rechtsfrage mit einer richtigen Antwort, sondern eine
Produktentscheidung mit geringem Risiko.

## Entscheidung

Die Rundungsdifferenz traegt der Vermieter. Sie wird nicht auf die Mieter
verteilt.

**Wer traegt was.** Jede Einheit traegt ihren rechnerischen Anteil, auf ganze
Cent **abgeschnitten**. Was danach zum Gesamtbetrag fehlt, traegt der
Vermieter.

**Wann das auftritt.** Bei jeder Verteilung, deren Ergebnis nicht ohne Rest
aufgeht. Der Betrag liegt zwischen null Cent und einem Cent weniger als die
Zahl der beteiligten Einheiten. Bei drei Einheiten also hoechstens zwei Cent je
Kostenart.

**Warum abgeschnitten und nicht gerundet.** Kaufmaennisches Runden kann die
Summe der Anteile ueber den Gesamtbetrag heben. Dann zahlten die Mieter
zusammen mehr, als die Leistung gekostet hat, und ein einzelner Mieter traege
mehr als seinen rechnerischen Anteil. Abschneiden laesst nur eine Richtung zu:
zulasten des Vermieters, nie zulasten eines Mieters.

**Wie es in der Abrechnung erscheint.** Die Differenz wird ausgewiesen, nicht
verschwiegen. Ohne Ausweis ergaebe die Summe der Mieteranteile nicht den
Gesamtbetrag und die Abrechnung saehe aus, als enthielte sie einen
Rechenfehler.

## Begruendung

Kein Mieter kann sich benachteiligt fuehlen, weil kein Mieter mehr traegt als
seinen abgeschnittenen Anteil. Das ist der Grund, aus dem ADR 0011 diese
Variante als rechtlich sicherste benannt hat, und die Recherche hat nichts
gefunden, was dagegen spricht.

Die Regel ist die einfachste der vier. Sie braucht keine Rangfolge, keinen
Gleichstandsfall und keinen Zaehler ueber Kostenarten hinweg. Jede Verteilung
laesst sich fuer sich allein nachrechnen, unabhaengig von der Reihenfolge der
Kostenarten und unabhaengig von jeder anderen Abrechnung. Fuer ein Produkt,
dessen Ergebnisse ein Mensch ohne Codekenntnis nachvollziehen soll, wiegt das
schwer.

Die Kosten fuer den Vermieter sind gering: hoechstens ein Cent weniger als die
Zahl der Einheiten, je Kostenart und Jahr. Bei drei Wohnungen und zwoelf
Kostenarten sind das im schlechtesten Fall vierundzwanzig Cent.

## Verworfene Alternativen

**Verteilung nach groesstem abgeschnittenem Anteil.** Die Summe ginge damit
immer genau auf, und der Cent traefe die Einheit, die durch das Abschneiden am
meisten verloren hat. Ausgefallen, weil sie bei gleichen Anteilen, also bei
jeder Kostenart mit gleichen Teilen je Wohnung, einen Gleichstand erzeugt, der
seinerseits eine Regel braucht. Der Gruender hat sich nach Abwaegung dieser
Zusatzregel dagegen entschieden.

**Die groesste Einheit traegt.** In einem Satz erklaert und systematisch
einseitig: dieselbe Einheit bei jeder Kostenart und in jedem Jahr.

**Rotierend ueber Jahre.** Ueber die Zeit am ausgeglichensten und aufwaendig:
verlangt gespeicherten Zustand ueber Abrechnungsperioden hinweg und wird bei
einem Mieterwechsel sinnlos.

## Folgen

**ADR 0004 verliert eine Zusage.** Dort steht unter Folgen, `verteile()`
garantiere, "dass die Summe der Ergebnisse dem Gesamtbetrag entspricht". Das
gilt mit dieser Entscheidung nicht mehr. Die Funktion liefert die Anteile und
den beim Vermieter verbleibenden Rest getrennt zurueck, und die Zusage lautet
ab jetzt: Summe der Anteile plus Rest ergibt den Gesamtbetrag. Die Folgen von
ADR 0004 sind entsprechend fortgeschrieben.

Der Rest ist ein eigener Wert und wird nicht weggeworfen. Wer ihn wegwirft,
kann spaeter nicht mehr zeigen, dass die Abrechnung aufgeht.

Die Abrechnung braucht eine Stelle, an der die Differenz sichtbar wird. Wie sie
dort heisst und wo sie steht, ist mit dem Abrechnungsformular zu entscheiden.

Die Regel gehoert als Golden Test in die Testsuite, mit mindestens diesen
Faellen: Verteilung ohne Rest, Verteilung mit einem Cent Rest, Verteilung mit
dem groesstmoeglichen Rest bei n Einheiten, und der Nachweis, dass kein Anteil
groesser ist als der rechnerische.

2026-10-13: Seit ADR 0347 werden Kostenpositionen derselben Kostenart und
desselben Lieferanten vor dem Verteilen addiert, und abgeschnitten wird je
zusammengefasster Zeile statt je Position. Die Regel hier gilt unveraendert;
es wird nur seltener abgeschnitten, und der Anteil laesst sich an der Zeile
nachrechnen (856,80 / 3 = 285,60 statt 9 x 31,73 = 285,57).

2026-11-11: Die getragene Differenz kommt als eigene Zahl neben dem Leerstand,
nicht mehr nur im Betrag beim Vermieter (Issue #1563, Lasse). Gerechnet wird
unverändert. → Folge vom selben Tag an ADR 0026

## Offene Punkte

Ob die Abrechnung die Differenz ausdruecklich benennen muss oder ob es genuegt,
dass die Summe sichtbar unter dem Gesamtbetrag liegt. Die Recherche sagt dazu
nichts.

Ob der Vermieter die getragene Differenz steuerlich geltend machen kann. Nicht
geprueft, betrifft die spaetere steuerliche Vorbereitung.

Die Paragraphenlage ist wie im gesamten Repository nicht anwaltlich geprueft.
Die Recherche stuetzt sich auf Fachportale, nicht auf den Gesetzestext oder ein
Urteil im Volltext.
