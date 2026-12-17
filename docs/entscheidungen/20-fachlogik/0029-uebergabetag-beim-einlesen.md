---
id: 0029
titel: Beim Einlesen von Vertraegen bleibt das alte Mietverhaeltnis stehen, der neue Mieter zieht am Folgetag ein
status: entschieden
datum: 2026-08-24
bereich: fachlogik
grundlage: []
betrifft:
  - lib/abrechnung/zeit.ts
verwandt: [0026]
ersetzt:
geprueft: nein
---

## Kontext

Zwei Mietverhaeltnisse derselben Wohnung duerfen sich nicht ueberschneiden.
Das Schema erzwingt es seit der ersten Migration ueber einen
Exclusion-Constraint, und der Rechenkern weist es seit dem 2026-08-24 ebenso
ab. Schon ein einziger Tag ist zu viel, weil die Wohnung dann rechnerisch
zweimal belegt waere.

In der Praxis entsteht genau dieser eine Tag regelmaessig. Mietvertraege nennen
haeufig denselben Uebergabetag: der alte Vertrag endet am 30.06., der neue
beginnt am 30.06. Fuer Menschen ist klar gemeint, dass die Wohnung an diesem
Tag den Besitzer wechselt. Fuer eine Datumsrechnung ist es ein Tag mit zwei
Mietern.

Beim Erfassen von Hand kann der Nutzer entscheiden, wie er das aufloest. Beim
spaeteren Einlesen aus eingescannten Vertraegen entscheidet niemand, und dann
braucht es eine feste Regel.

## Entscheidung

Wird eine Ueberschneidung von Hand erfasst, weist das System sie ab und nennt
**beide** Auswege als gleichwertig: die frueheren Angabe endet einen Tag
frueher, oder die spaetere beginnt einen Tag spaeter. Der Nutzer waehlt.

Wird sie beim **Einlesen aus Vertraegen** erzeugt, gilt ohne Rueckfrage: das
aeltere Mietverhaeltnis bleibt unveraendert stehen, das neuere beginnt am
Folgetag.

## Begruendung

Beide Auswege verschieben denselben einen Tag, nur in verschiedene Richtungen.
Fachlich sind sie gleichwertig, deshalb ist die Wahl beim Erfassen von Hand
dem Nutzer ueberlassen.

Fuer das automatische Einlesen braucht es dennoch eine Festlegung, sonst
entstuenden aus derselben Vorlage verschiedene Ergebnisse. Die Wahl faellt
zugunsten des aelteren Vertrags, weil dessen Daten zum Zeitpunkt des Einlesens
bereits im System stehen und moeglicherweise schon in einer Abrechnung
verwendet wurden. Ein bestehendes Mietverhaeltnis nachtraeglich zu verkuerzen
wuerde eine bereits erstellte Abrechnung ruehren; das neue spaeter beginnen zu
lassen beruehrt nichts Vorhandenes.

Der Tag faellt damit dem aelteren Mietverhaeltnis zu. Bei einer Umlage nach
Tagen geht es um einen von 365, also um Bruchteile eines Euro.

## Verworfene Alternativen

**Das aeltere Mietverhaeltnis verkuerzen.** Ebenso richtig und gefaehrlicher:
es aendert Daten, die schon abgerechnet sein koennen.

**Den Uebergabetag halb und halb teilen.** Waere am genauesten und macht aus
einem ganzzahligen Tageszaehler eine Bruchrechnung, fuer einen Tag im Jahr.

**Die Ueberschneidung zulassen und beim Rechnen ignorieren.** Widerspricht dem
Constraint im Schema und verschoebe das Problem auf den Zeitpunkt, an dem die
Daten in die Datenbank gehen.

## Folgen

Die Fehlermeldung bei einer Ueberschneidung nennt beide Wege und weist auf
diese Regel hin, damit die Handerfassung und das spaetere Einlesen
nachvollziehbar zusammenpassen.

Das Einlesen von Vertraegen gibt es noch nicht. Diese Entscheidung gilt fuer
den Zeitpunkt, an dem es gebaut wird.

## Offene Punkte

Ob der Nutzer nach einem automatischen Einlesen sehen soll, dass ein
Uebergabetag verschoben wurde. Vermutlich ja, gehoert aber zur Gestaltung des
Einlesens.
