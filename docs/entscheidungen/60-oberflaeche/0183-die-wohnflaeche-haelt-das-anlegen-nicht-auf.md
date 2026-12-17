---
id: 0183
titel: Wohnfläche und Personenzahl halten das Anlegen nicht auf — verlangt werden sie, wo nach ihnen verteilt wird
status: entschieden
datum: 2026-09-23
bereich: oberflaeche
betrifft:
  - components/objektformular.tsx
  - components/pruefbildschirm.tsx
  - components/mietverhaeltnisse-erfassung.tsx
  - lib/server/abrechnung.ts
  - lib/rechnen.ts
  - app/anbindung/mock.ts
verwandt: [0090, 0149, 0166, 0169, 0184]
ersetzt: 0170
geprueft: nein
---

## Kontext

ADR 0170 hat am 2026-09-22 zwei Angaben in der Einrichtung zur Pflicht
gemacht: die Wohnfläche an der Einheit, im Objektformular und auf dem
Prüfbildschirm der Vertragsübernahme, und die Personenzahl bei Einzug, im
Schritt „Mieter" und bei der Übernahme. Der Grund war der Abschluss: er sagt
„Alles eingerichtet.", und das sollte nicht über einer Einheit ohne Fläche oder
einem Mietverhältnis ohne Personenzahl stehen.

Einen Tag später hat der Projektinhaber beim Testen das Gegenteil für die
Fläche festgelegt (Issue #337): sie soll das Anlegen eines Objekts nicht
aufhalten. Der verbreitete Vordruck fragt sie nicht ab, und wer einen Vertrag
ohne Fläche vor sich hat, kam nicht weiter, bis er sie nachgeschlagen hatte —
für eine Angabe, die er erst bei der ersten Abrechnung braucht, Monate später.

In der Durchsicht der Einreichung (#362) hat der Gründer dasselbe für die
Personenzahl verlangt. Sein Beispiel: bei einem Mietverhältnis von 2013 können
damals zwei Personen eingezogen sein, und nach einer Trennung wohnt heute nur
noch eine dort. Die Zahl beim Einzug sagt dann nichts über den
Abrechnungszeitraum. Der aktuelle Stand steht meist in der letzten
Betriebskostenabrechnung.

Zwei weitere Meldungen vom selben Tag gehören dazu:

- **Issue #338:** Auf dem Prüfbildschirm sperrten Wohnfläche und Personenzahl
  den Knopf, trugen aber kein Sternchen. Die Bedingung und die Markierung
  standen an zwei Stellen derselben Datei und waren auseinandergelaufen.
- **Issue #349:** Wer dort „Das Objekt liegt in einer Eigentümergemeinschaft"
  ankreuzte, bekam ein Pflichtfeld für die Miteigentumsanteile insgesamt.
  Die Zahl steht in keinem Mietvertrag, sondern in der Teilungserklärung.

## Entscheidung

**Beim Anlegen wird verlangt, was ein Mietverhältnis und seine Einheit
ausmacht.** Was erst zum Verteilen gebraucht wird, wird dort verlangt, wo
verteilt wird.

- **Die Wohnfläche ist kein Pflichtfeld mehr**, weder an der Einheit im
  Objektformular noch bei der Übernahme eines Vertrags. ADR 0090 gilt wieder
  ungeschmälert auch für den geführten Ablauf.
- **Die Personenzahl ist kein Pflichtfeld mehr**, weder im Schritt „Mieter"
  noch bei der Übernahme. Eingetragen werden kann sie weiter, als Stufe mit
  Stichtag.
- **Die Abrechnung verlangt die Personenzahl nur, wenn nach Personen verteilt
  wird**, also wenn eine Kostenzeile im Zeitraum den Schlüssel `personen`
  trägt. Dasselbe Muster gilt schon für die Wohnfläche. Bisher hielt eine
  fehlende Personenzahl jede Abrechnung an.
- **Die Miteigentumsanteile insgesamt werden bei der Übernahme nicht mehr
  gefragt.** Das Kästchen zur Eigentümergemeinschaft bleibt (ADR 0149); darunter
  steht ein Satz, wo die Zahl später eingetragen wird.
- **Auf dem Prüfbildschirm kommen Sperre und Sternchen aus einer Liste.** Jede
  Angabe, die die Übernahme sperrt, trägt das Sternchen, und keine andere.
- **Die Liste am Abschluss bleibt**, als Netz und nicht als Tor: sie nennt eine
  fehlende Fläche und eine fehlende Personenzahl weiter, und der Knopf „Zum
  Start" bleibt trotzdem frei.

## Begründung

**Der Vertrag ist die Unterlage, die beim Anlegen vor dem Vermieter liegt.**
Was darin steht und ein Mietverhältnis ausmacht — Mieter, Beginn, Einheit —,
kann er in dem Moment eintragen. Was darin nicht steht oder heute nicht mehr
gilt, zwingt ihn aufzustehen und zu suchen, oder etwas einzutragen, damit es
weitergeht. Eine geratene Zahl verschiebt still jeden Umlageanteil; eine
fehlende fällt beim Rechnen auf.

**Verteilerschlüssel gehören zum Zeitraum, nicht zum Einzug.** Fläche und
Personenzahl werden gebraucht, um die Kosten eines bestimmten Jahres zu
verteilen. Die Personenzahl ist dafür als Zeitreihe mit Stichtagen gebaut;
die Zahl vom Einzugstag ist nur ihr erster Punkt und kann für jedes spätere
Jahr falsch sein. Sie am Anfang zu erzwingen, hätte eine Angabe erzwungen, die
für die Abrechnung oft nicht die richtige ist.

**Das Versprechen des Abschlusses ist mit der Liste gehalten.** ADR 0170 wollte
nicht, dass „Alles eingerichtet." über einer Lücke steht. Das tut es auch
weiterhin nicht: der Erfolgszustand erscheint erst, wenn die Liste leer ist
(ADR 0169). Nur hält der Abschluss den Vermieter nicht fest, und das tat er
schon vorher nicht.

**Eine Quelle für Sperre und Sternchen**, weil zwei Quellen nachweislich
auseinanderlaufen. Das Sternchen ist ein Versprechen darüber, was der Knopf
verlangen wird.

## Verworfene Alternativen

**Wohnfläche oder Personenzahl beim Anlegen weiter verlangen, aber mit „weiß
ich nicht" überspringbar machen.** Ein Pflichtfeld mit Ausweg ist kein
Pflichtfeld, sondern ein zusätzlicher Klick.

**Die Personenzahl als Pflicht behalten, weil sie meist im Vertrag steht.** So
stand es im ersten Entwurf dieser Entscheidung. Dass sie im Vertrag steht,
macht sie nicht zur richtigen Zahl für den Abrechnungszeitraum; die Durchsicht
von #362 hat das an einem alltäglichen Fall gezeigt.

**Die Miteigentumsanteile beim Ankreuzen weiter anbieten, nur ohne Pflicht.**
Ein leeres Feld direkt unter dem Kästchen liest sich als Aufforderung. Der Satz
sagt dasselbe, ohne eine Eingabe zu verlangen, die in dieser Unterlage nicht
zu finden ist.

## Folgen

2026-09-23 `components/objektformular.tsx`: `Einheitspflichtfeld` kennt nur
noch die Bezeichnung; die Wohnfläche trägt kein Sternchen und keinen
Pflichtfehler mehr. Der Hinweis zu unsinnigen Flächen (`flaechenhinweis`)
bleibt.

2026-09-23 `components/pruefbildschirm.tsx`: `pflichtangaben` ist die eine
Liste, aus der `fehltVorher` und das Sternchen (`istPflicht`) kommen. Darin
stehen Mietbeginn, Name des Hauptmieters, die Anschrift eines neuen Objekts
und die Bezeichnung einer neuen Einheit. Die Übernahme schickt
`miteigentumsanteile_gesamt: null` und, ohne eingetragene Personenzahl, keine
Personenstufe; der Server nimmt beides an.

2026-09-23 `components/mietverhaeltnisse-erfassung.tsx`: Das Feld „Anzahl
Personen" trägt kein Sternchen mehr, und „Weiter" hält ohne Personenstufe nicht
mehr an. Eine leere Stufe wird wie bisher nicht mitgeschickt.

2026-09-23 `lib/server/abrechnung.ts`: `keine_personenzahl` steht nicht mehr
bei den Vorauszahlungen, sondern neben `keine_wohnflaeche` und greift nur, wenn
eine Position im Zeitraum nach `personen` verteilt. Ohne diese Prüfung gäbe
`personengewichte()` einem Mietverhältnis ohne Stufe still den
Hausdurchschnitt. `lib/rechnen.ts` und die Nachbildung in
`app/anbindung/mock.ts` folgen derselben Regel. Die Sätze in
`app/texte/serverhindernisse.ts` und `app/texte/hindernisse.ts` nennen jetzt
den Grund: es wird nach Personen verteilt. Getestet in
`tests/abrechnung-server.test.ts` für beide Fälle, gegen die Datenbank, und in
`tests/rechnen.test.ts`.
- 2026-10-10: Zwei Punkte gelten nicht mehr. Die Personenzahl wird in der
  Einrichtung gar nicht mehr gefragt, weder bei der Übernahme noch im Schritt
  „Mieter“, und der Abschluss nennt sie nicht; die Abrechnung fragt sie, wenn
  sie nach Personen verteilt (ADR 0338, Issue #915). Das Kästchen zur
  Eigentümergemeinschaft entfällt (ADR 0337, Issue #914). Die Punkte zur
  Wohnfläche und zu den Miteigentumsanteilen gelten unverändert.

## Offene Punkte

2026-09-23 **Die Liste am Abschluss der Einrichtung** nennt eine fehlende
Personenzahl weiter als offene Angabe, ohne aufzuhalten, wie die Wohnfläche.
Sie weiß nicht, ob später nach Personen verteilt wird. Ob sie die Personenzahl
deshalb gar nicht mehr nennen soll, ist nicht entschieden.

2026-09-23 **Den aktuellen Stand aus der letzten Betriebskostenabrechnung zu
übernehmen**, wie die Durchsicht vorschlägt, ist nicht gebaut. Die Prüfseite
der eigenen Abrechnung zeigt die Bezugsgrößen der Einheit bisher nur an.

2026-09-23 **Die Miteigentumsanteile werden am Objekt eingetragen**, im
Objektformular. Dass die WEG-Abrechnung sie vorschlägt, wie das Messdienstpaket
die Heizungsart (ADR 0179), ist nicht gebaut.
