---
id: 0062
titel: Ob das Produkt jemals Zahlungen ausloest, ist nicht entschieden und nicht gebaut
status: offen
datum: 2026-09-08
bereich: produkt
betrifft: []
grundlage:
  - "§ 1 Abs. 1 Satz 2 Nr. 7 ZAG"
  - "§ 10 Abs. 1 ZAG"
  - "§ 12 ZAG"
  - "§ 63 Abs. 1 ZAG"
  - "§§ 675u ff. BGB"
verwandt: [0002, 0061]
ersetzt:
geprueft: nein
---

## Kontext

Beim Schreiben von ADR 0061 lag ein Entwurf vor, der Lesezugriff und
Zahlungsausloesung in einer Entscheidung zusammenfasste: Vorschlag durch uns,
Bestaetigung durch den Nutzer, Ausloesung ueber einen lizenzierten
Zahlungsausloesedienst mit starker Kundenauthentifizierung bei der Bank.

Das ist eine andere Entscheidung mit einer anderen Erlaubnislage, und sie darf
nicht als Nebensatz einer Entscheidung ueber den Lesezugriff mitlaufen. Sie
steht deshalb hier und ist offen.

Die Sperre stammt nicht aus dieser ADR. Die Arbeitsregeln der Oberflaeche
verbieten es ausdruecklich, Funktionen zu bauen, die Zahlungen ausloesen oder
Kontobewegungen veraendern, und benennen eine Zahlungsfunktion als grundlegende
Architekturaenderung, die mit dem Projektinhaber gesondert zu klaeren ist. Die
gesamte Konstruktion nach ADR 0061 beruht auf reinem Lesezugriff.

ADR 0002 nennt als Umfang die Betriebskostenabrechnung und als spaetere
Kandidaten Steuerunterlagen, Mieterkommunikation und Vertragsvorlagen. Zahlungen
kommen dort nicht vor.

## Warum offen

Der Unterschied ist nicht graduell. Der Kontoinformationsdienst verlangt eine
Registrierung nach § 34 ZAG, und in der Konstruktion nach ADR 0061 braucht sie
nicht einmal wir, sondern der Aggregator. Der Zahlungsausloesedienst nach § 1
Abs. 1 Satz 2 Nr. 7 ZAG verlangt eine echte Erlaubnis nach § 10 Abs. 1 ZAG mit
Anfangskapital. Fliesst Geld ueber eigene Konten, kommt Finanztransfergeschaeft
hinzu. Beides ist nach § 63 Abs. 1 ZAG strafbewehrt, wenn es ohne die jeweilige
Zulassung geschieht.

Zugleich gilt das Argument der Arbeitsteilung aus dem BaFin-Merkblatt fuer den
Zahlungsausloesedienst nicht in derselben Klarheit wie fuer den
Kontoinformationsdienst. Die Uebertragbarkeit ist eine anwaltliche Frage, keine
Annahme, die man beim Bauen trifft.

Fachlich kommt hinzu, dass sich mit der Ausloesung die Haftung verschiebt. Fuer
nicht autorisierte Zahlungsvorgaenge gilt das Regime der §§ 675u ff. BGB. Wer
eine falsche Zahlung vorschlaegt und ausloest, steht anders da als wer eine
Abrechnung erstellt, die der Vermieter freigibt.

## Kandidaten

**Nie.** Das Produkt bleibt lesend. Die Abrechnung sagt, was zu zahlen ist; der
Vermieter zahlt in seiner Bank-App. Guenstigste Variante, kein Erlaubnisrisiko,
keine Haftungsverschiebung.

**Ueber einen lizenzierten Zahlungsausloesedienst, mit Bestaetigung je
Vorgang.** Wir schlagen vor, der Nutzer bestaetigt mit starker
Kundenauthentifizierung bei seiner Bank, kein Geld fliesst ueber uns. Verlangt
eine eigene aufsichtsrechtliche Klaerung, eine Zustandsfuehrung fuer
Zahlungsauftraege, Idempotenz gegen Doppelausfuehrung und eine saubere Trennung
der Zustaende bestaetigt, angenommen und tatsaechlich ausgefuehrt.

**Eigene Erlaubnis.** Unternehmensentscheidung, keine Funktionsentscheidung.

## Blockiert

Nichts. Der gesamte Umfang nach ADR 0002 kommt ohne Zahlungen aus.

## Naechster Schritt

Keiner. Diese Entscheidung wird nicht getrieben. Sie wird aufgeschlagen, wenn
der Projektinhaber die Frage stellt, und dann mit anwaltlicher Klaerung, nicht
vorher. Bis dahin gilt A10 aus ADR 0061: kein Endpunkt, keine Berechtigung,
keine Bibliothek, die eine Zahlung ausloesen kann.

Was jetzt schon zaehlt, ist nur die Vermeidung: die Architektur nach ADR 0061
wird so gebaut, dass Geld strukturell nie durch uns fliesst. Das kostet heute
nichts und haelt die Tuer offen, ohne sie aufzustossen.

## Offene Punkte

- 2026-10-28: Lasse: vorerst nicht. Wenn überhaupt, dann in ein bis zwei
  Jahren als Wahl für Vermieter, die es wollen, über den Aggregator, der nach
  ADR 0061 die Kontobewegungen liest. Das trägt nur, wenn dieser Anbieter
  selbst als Zahlungsauslösedienst zugelassen ist; das Lesen allein ist eine
  andere Erlaubnis. Bei der Wahl des Anbieters mit prüfen, die
  aufsichtsrechtliche Frage bleibt anwaltlich.
