---
id: 0020
titel: Eine Kostenposition kann Betraege je Einheit tragen, wenn der Messdienst bereits verteilt hat
status: entschieden
datum: 2026-08-21
bereich: datenmodell
betrifft:
  - lib/modell.ts
  - app/erfassung.tsx
  - supabase/migrations/
grundlage: []
verwandt: [0002, 0019]
ersetzt:
geprueft: entfaellt
---

## Kontext

Beim Erfassen der ersten echten Belege trat ein Fall auf, den das Schema nicht
abbildet.

Eine Heizkostenabrechnung eines Messdienstes rechnet nicht einen Gesamtbetrag
ab, den der Vermieter noch verteilen muesste. Sie liefert die Kosten bereits
fertig auf die Einheiten verteilt, je Einheit ein Betrag, ueber mehrere
Kostenarten hinweg: Heizung, Warmwasser, Kaltwasser.

Der Umlageschluessel `externe_abrechnung` ist dafuer vorgesehen und im
Kostenart-Katalog bei Heizung und Warmwasser bereits voreingestellt. Sein
Kommentar im Schema lautet: "Betrag kommt fertig verteilt vom Messdienst".

Nur hat `kostenposition` keinen Ort fuer diese Betraege. Die Tabelle traegt
genau ein `betrag_cent`. Ein `einheit_id` gibt es, aber ein Constraint bindet
es ausschliesslich an `direktzuordnung`:

    constraint kp_direktzuordnung_hat_einheit check (
      (umlageschluessel = 'direktzuordnung') = (einheit_id is not null)
    )

Damit ist der Schluessel `externe_abrechnung` heute benannt, aber nicht
benutzbar. Er beschreibt einen Zustand, den die Daten nicht aufnehmen koennen.

## Entscheidung

Eine Kostenposition mit Umlageschluessel `externe_abrechnung` traegt Betraege
je Einheit statt eines einzelnen Betrags.

In der Erfassungsoberflaeche liegt das als Zuordnung von Einheit auf Betrag an
der Position. Der Gesamtbetrag der Position wird daraus errechnet und ist nicht
eingebbar, damit Summe und Einzelbetraege nicht auseinanderlaufen koennen.

In der Datenbank wird daraus eine eigene Tabelle mit `kostenposition_id`,
`einheit_id`, `betrag_cent` und `benutzer_id`. Sie entsteht mit dem ersten
Zugriffspfad auf die Datenbank, nicht vorher.

## Begruendung

Der Fall ist kein Sonderfall, sondern der Normalfall bei Heizkosten. Nahezu
jeder Vermieter mit Zentralheizung bekommt eine Messdienstabrechnung in genau
dieser Form. Ohne diese Ebene liesse sich die haeufigste Kostenart des Produkts
nicht erfassen.

Die Alternative, die Verteilung des Messdienstes nachzurechnen, scheidet aus:
sie unterliegt der Heizkostenverordnung, beruht auf Zaehlerstaenden, die dem
Vermieter oft gar nicht vollstaendig vorliegen, und wuerde eine bereits
erbrachte und abgerechnete Leistung ein zweites Mal ermitteln. Das Produkt soll
die Zahlen des Messdienstes uebernehmen, nicht anzweifeln.

Der errechnete und gesperrte Gesamtbetrag folgt demselben Gedanken wie das
Pflicht-Gate `vom_nutzer_geprueft`: eine Zahl, die aus anderen Zahlen folgt,
wird nicht zusaetzlich von Hand eingetragen, weil sie dann abweichen kann.

## Verworfene Alternativen

**Je Einheit eine eigene Kostenposition mit `direktzuordnung`.** Waere ohne
Schemaaenderung moeglich und ist fachlich falsch. `direktzuordnung` bedeutet,
dass Kosten genau eine Einheit betreffen, etwa eine Reparatur in dieser
Wohnung. Hier betreffen die Kosten alle Einheiten und sind bereits verteilt.
Die Unterscheidung ginge verloren, und mit ihr die Moeglichkeit, spaeter zu
pruefen, ob eine Verteilung ueberhaupt stattgefunden hat.

**Die Betraege als jsonb an der Kostenposition.** Schneller zu bauen und
entzieht die Einheitenbezuege jeder Fremdschluesselpruefung. Eine geloeschte
Einheit hinterliesse verwaiste Betraege, die niemand bemerkt.

**Den Gesamtbetrag von Hand eintragen und die Einzelbetraege daneben.** Erzeugt
zwei Wahrheiten fuer dieselbe Zahl.

## Folgen

`lib/modell.ts` fuehrt das Feld ab sofort. Bereits erfasste Belege werden beim
Laden ergaenzt, nicht verworfen.

Die neue Tabelle ist eine neue Tabelle im Sinne von AGENTS.md Regel 6: sie
braucht eine Policy und einen Isolationstest im selben Commit. Sie hat keine
eigene fachliche Bedeutung ohne ihre Kostenposition, fuehrt aber nach ADR 0010
trotzdem `benutzer_id` direkt mit.

Der Constraint `kp_direktzuordnung_hat_einheit` bleibt unveraendert. Er betrifft
`einheit_id` an der Kostenposition selbst, nicht die neue Tabelle.

## Offene Punkte

Ob eine Position mit `externe_abrechnung` verlangen soll, dass fuer jede
vermietete Einheit ein Betrag vorliegt. Dagegen spricht, dass Leerstand und
selbstgenutzte Einheiten legitime Luecken erzeugen. Zu entscheiden, wenn die
Vollstaendigkeitspruefung gebaut wird.

Aus demselben Dokument aufgetaucht und hier **nicht** entschieden: der Katalog
kennt keine Position fuer die Miete von Zaehlern und Heizkostenverteilern.
Solche Positionen stehen auf jeder Messdienstabrechnung. Ob sie umlagefaehig
sind, ist eine Rechtsfrage und gehoert nach `docs/fachwissen/`, nicht in eine
Entscheidung.
