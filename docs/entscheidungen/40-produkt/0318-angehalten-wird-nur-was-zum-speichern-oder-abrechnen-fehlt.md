---
id: 0318
titel: Angehalten wird nur, was zum Speichern eines Dokuments oder zum Erstellen der Abrechnung fehlt, und erst dort, wo es gebraucht wird; eine fehlende Kaltmiete fehlt und ist nicht 0
status: entschieden
datum: 2026-10-07
bereich: produkt
betrifft:
  - lib/rueckfragen.ts
  - lib/lesezustand.ts
  - lib/vertrag.ts
  - lib/kaltmiete.ts
  - lib/server/stammdaten.ts
  - lib/server/feldabgleich.ts
  - lib/server/finanzen.ts
  - lib/finanzen/kennzahlen.ts
  - app/texte/kaltmiete-fehlt.ts
  - app/anbindung/mock.ts
  - components/pruefbildschirm.tsx
  - app/einrichtung/abschluss/ansehen.ts
  - app/(anwendung)/objekte/[id]/page.tsx
grundlage: []
verwandt: [0077, 0090, 0200, 0217, 0273, 0279, 0297]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0297 nennt der Server der Prüfseite die Felder, die dort eine
Eingabe brauchen (`felder`). Nico hat in Issue #744 gefragt, ob die Markierung
auf der Prüfseite aus `felder` kommen soll oder aus der eigenen Lesesicherheit
je Feld. Lasse hat am 2026-10-07 zuerst geantwortet, es gebe zwei Arten von
Markierung: die Felder aus `felder` als „prüfen“, von denen die kritischen die
Übernahme sperren dürfen, und die unsicher gelesenen außerhalb von `felder`
als bloßen Hinweis zur Konfidenz. Welche Felder kritisch sind, war offen.

Am selben Tag hat Lasse entschieden, was kritisch ist, und die Antwort fiel
kleiner aus als angekündigt. Sein Maßstab: **Hart ist, was gebraucht wird, um
eine Betriebskostenabrechnung zu erstellen oder ein Dokument richtig
zuzuordnen. Und es hält erst dort an, wo es gebraucht wird.**

Dazu in Issue #786, ebenfalls am 2026-10-06 und 2026-10-07: Die Wohnfläche
wird am Abschluss der Einrichtung und auf der Objektseite nicht mehr als
fehlend angesprochen, auch dann nicht, wenn irgendwo ein Schlüssel nach Fläche
gesetzt ist, und dieselbe Regel gilt für alle Angaben, die nur ein Schlüssel
braucht.

**Was heute anhält, nachgesehen am Code vor dieser Entscheidung** (`main`
586390a0):

- **Mietvertrag, Übernahme.** Der Server weist ab, wenn Objekt, Wohnung,
  Mietbeginn oder der Name des Hauptmieters fehlen (`uebernahmemaengel` mit
  `mietverhaeltnismaengel`). Eine fehlende Vorauszahlung oder Kaltmiete weist
  er nicht ab. Ohne Blick (`ohneBlickVertrag`) hält er nur an, was in
  `pflichtfelderVertrag` steht und nicht klar gelesen ist; die Beträge nur,
  wenn der Vermieter einen anderen eingetragen hat als gelesen (ADR 0236).
- **Mietvertrag, Prüfseite.** `felder` enthält die nicht klar gelesenen
  Pflichtfelder, jedes andere unsicher gelesene Feld und die Kaltmiete, wenn
  sie fehlt. Welche davon sperren, sagt der Server nicht. Die Seite selbst
  hält nach ADR 0297 nur an, wenn eine Pflichtangabe fehlt (`pflichtangaben`
  in `components/pruefbildschirm.tsx`, dieselbe Liste wie
  `pflichtfelderVertrag`).
- **Eigene Abrechnung, Übernahme.** Der Server weist ab ohne Objekt und ohne
  gültigen Abrechnungszeitraum (`abrechnungsmaengel`). Die Wohnung darf
  fehlen (`einheit_id` null ist erlaubt), die Kostenarten auch.
- **Eigene Abrechnung, Weg ohne Blick** (ADR 0279, „Fassung A“): Objekt,
  Anschrift, Zeitraum, eine gelesene Kostenart, die drei Zahlen des Satzes
  (Gesamtkosten, Vorauszahlungen, Ergebnis), soweit sie dastehen, und zwei
  Gegenproben. Was davon unsicher ist, wird nach ADR 0297 gefragt oder führt
  auf die Prüfseite.
- **Abrechnung erstellen.** `keine_vorauszahlung` immer; `keine_wohnflaeche`,
  `keine_personenzahl`, `keine_miteigentumsanteile` und
  `verbrauch_ohne_mengen` nur, wenn eine Kostenzeile im Zeitraum nach diesem
  Schlüssel verteilt wird (ADR 0090 und Nachfolger).
- **Abschluss der Einrichtung und Objektseite** (Nicos Bereich): eine Einheit
  ohne Wohnfläche ist „auffällig“ (`app/einrichtung/abschluss/ansehen.ts`)
  und ein offener Punkt (`objektLuecken` in
  `app/(anwendung)/objekte/[id]/page.tsx`), beides unbedingt. Festgehalten ist
  das in ADR 0217 unter „Offene Punkte“, Eintrag „Erledigt: auffällige Werte“,
  nicht im Abschnitt Entscheidung. Personenzahl und Miteigentumsanteile
  werden dort nur als unsicher gelesen markiert, nie als fehlend.
- **Rechnung und Mieterhöhungsschreiben** halten beim Hochladen nicht an. Eine
  nicht klar gelesene Rechnung bleibt zu prüfen und wird in der Abrechnung
  gewarnt (ADR 0315).

**Die Kaltmiete.** „Fehlt“ hat schon eine Form: keine Zeile in
`kaltmiete_zeitraum`. Migration 0028 legt für eine Miete von null keine Zeile
an, `kaltmietenAus` in `lib/server/stammdaten.ts` ebenso für den einzelnen
Betrag, und die Rechnungen kennen `mieteBekannt` (ADR 0077). Still als 0
erscheint sie trotzdem an vier Stellen:

1. Eine Stufe der Reihe `kaltmieten` ohne Betrag wird mit 0 geschrieben
   (`betrag_cent: s.betrag_cent ?? 0`), und die Spalte trägt
   `default 0`.
2. Der Feldabgleich vermerkt bei einem Vertrag ohne Kaltmiete 0 als
   übernommenen Wert (`mv.kaltmieten?.[0]?.betrag_cent ?? mv.kaltmiete_cent`,
   und der Notbehelf ist dort 0). Gelesen „nichts“, übernommen „0“ zählt dann
   als Berichtigung.
3. Die Leseform `Mietverhaeltnis.kaltmiete_cent` ist 0, wenn keine Stufe
   dasteht. Die Oberfläche zeigt sie an mehreren Stellen als 0,00 €.
4. Die Finanzen lassen ein Mietverhältnis ohne Stufe aus dem Soll und setzen
   `mieteBekannt` falsch. Welches es ist, sagen sie nicht, und die
   Verhältniszahlen (Renditen, Kaufpreisfaktor, Kostenquote) werden mit dem
   unvollständigen Soll gerechnet.

## Entscheidung

**Angehalten wird nur, was zum Speichern eines Dokuments oder zum Erstellen
der Abrechnung fehlt, und erst an der Stelle, an der es gebraucht wird. Alles
andere wird markiert und lässt sich übergehen.**

1. **Der Maßstab.** Hart ist, was gebraucht wird, um eine
   Betriebskostenabrechnung zu erstellen oder ein Dokument richtig
   zuzuordnen. Es hält erst dort an, wo es gebraucht wird.

2. **Erste Stufe: beim Hochladen** (Prüfseite, gezielte Rückfragen,
   Übernahme) hält nur an, was das System zum Speichern braucht.
   - **Mietvertrag:** das Objekt, die Wohnung, der Mietbeginn, Vor- und
     Nachname des Hauptmieters, dazu die Anschrift, wenn ein neues Objekt
     entsteht, und die Bezeichnung, wenn eine neue Wohnung entsteht. Das ist
     `pflichtfelderVertrag` mit Objekt und Wohnung, und das sind die Felder,
     die heute schon anhalten.
   - **Eigene Abrechnung:** das Objekt und der Abrechnungszeitraum. Die
     Wohnung nicht, sie darf fehlen. Gesamtkosten, Vorauszahlungen, Ergebnis,
     Kostenarten und Schlüssel sind Hinweise.
   - **Rechnung und Mieterhöhungsschreiben** halten beim Hochladen nicht an.
   - **Alles andere wird nur markiert**, auch eine fehlende Vorauszahlung und
     eine fehlende Kaltmiete.

3. **Auf der Prüfseite gibt es zwei Arten von Markierung.**
   - Die Felder aus `felder` (der Server nennt sie offen) stehen als „prüfen“
     da. **Sperren dürfen davon nur die Speicher-Pflichtfelder aus Punkt 2**,
     und nur, solange sie leer sind. Der Server sagt je Dokument, welche das
     sind, in einer Liste neben `felder` (`sperrend`, eine Teilmenge von
     `felder`).
   - Felder, deren eigene Lesesicherheit unter `SCHWELLE_KLAR` liegt, die aber
     nicht in `felder` stehen, sind ein Hinweis zur Konfidenz. Sie sperren
     nie.
   - Alle übrigen Felder stehen vorbelegt da und müssen nicht angefasst
     werden.

4. **Zweite Stufe: beim Erstellen der Abrechnung** hält an, was die
   Abrechnung braucht: die Vorauszahlung immer, die Wohnfläche, die
   Personenzahl, die Miteigentumsanteile und die Verbrauchsmengen nur, wenn
   eine Kostenzeile im Zeitraum nach diesem Schlüssel verteilt wird. Das sind
   die bestehenden Hindernisse `keine_vorauszahlung`, `keine_wohnflaeche`,
   `keine_personenzahl`, `keine_miteigentumsanteile` und
   `verbrauch_ohne_mengen`.

5. **Angaben, die nur ein Schlüssel braucht, werden vor der Abrechnung nicht
   als fehlend angesprochen.** Wohnfläche, Personenzahl, Miteigentumsanteile
   und Verbrauch fehlen weder am Abschluss der Einrichtung noch auf der
   Objektseite, auch dann nicht, wenn ein Schlüssel nach ihnen gesetzt ist.
   Gefragt werden sie am Hindernis der Abrechnung. Unsicher gelesen markiert
   werden dürfen sie weiterhin. Das ersetzt für die Wohnfläche den Eintrag
   „Erledigt: auffällige Werte“ in ADR 0217, der jede Einheit ohne Wohnfläche
   als auffällig zählt; die beiden anderen auffälligen Werte dort (keine
   Vorauszahlung, ein Mietbeginn nach heute) bleiben.

6. **Eine fehlende Kaltmiete fehlt, sie ist nicht 0.** Gespeichert heißt das:
   keine Stufe in `kaltmiete_zeitraum` für die Zeit, in der sie fehlt, und nie
   eine Stufe mit 0, die niemand angegeben hat. Eine angegebene 0 bleibt eine
   Angabe. Die Kaltmiete hält nirgends an, weder beim Hochladen noch bei der
   Abrechnung, die sie nicht braucht (ADR 0077). **Die Finanzen fragen nach
   ihr**: der Server nennt je Haus die Mietverhältnisse, denen im Zeitraum die
   Kaltmiete fehlt, und eine Verhältniszahl, die aus der Kaltmiete folgt, gibt
   es nicht, solange eine fehlt.

**Gesetzt beim Bau, nicht eigens entschieden:**

- `sperrend` nennt die Speicher-Pflichtfelder nach der Wahl, die der Server
  kennt. Wählt der Vermieter auf der Prüfseite ein neues Objekt oder eine neue
  Wohnung, kommen Anschrift oder Bezeichnung dazu; das weiß nur die Seite,
  und dort gilt weiter `pflichtangaben`, dieselbe Liste wie
  `pflichtfelderVertrag`.
- `sperrend` ist außerhalb des Wegs `pruefseite` leer, wie `felder`.
- **Der Weg ohne Blick bleibt, wie er ist.** Die drei Zahlen der eigenen
  Abrechnung und ihre Gegenproben halten weiter die Übernahme an, die der
  Server ohne den Vermieter vornimmt (ADR 0279, Fassung A), und werden nach
  ADR 0297 gefragt. Auf der Prüfseite sperren sie nicht. Unterschieden wird
  also zwischen dem, was der Server nicht ungesehen speichert, und dem, was
  den Vermieter aufhält: aufgehalten wird er nur von der Speicherpflicht.
  Siehe Offene Punkte.
- Eine Stufe ohne Betrag wird nicht geschrieben, auch wenn eine sonstige
  Miete an ihr steht. Ohne Kaltmiete gibt es keine Stufe, an der die sonstige
  Miete und die mitvermieteten Sachen hängen könnten (ADR 0126, ADR 0181).
- Der Feldabgleich liest die übernommene Kaltmiete nach derselben Regel wie
  `eingegebeneBetraege` (ADR 0236): aus der Reihe, wenn sie dasteht, sonst
  aus dem Einzelbetrag, und 0 im Einzelbetrag ist dort keine Angabe.
- Verhältniszahlen, die aus der Kaltmiete folgen: Brutto- und
  Nettomietrendite, Eigenkapital- und Gesamtrendite, Kaufpreisfaktor,
  Schuldendienstdeckung, Kostenquote und Miete je Quadratmeter. Sie sind
  schon heute null, wenn ein Kaufpreis fehlt. Die Summen (Soll,
  Nettomietertrag, Cashflow) bleiben Zahlen, `mieteBekannt` sagt, dass sie
  unvollständig sind.
- Die Leseform `Mietverhaeltnis.kaltmiete_cent` bleibt eine Zahl, weil die
  Oberfläche sie so liest. Ob die Kaltmiete fehlt, sagt die Reihe
  `kaltmieten`: leer heißt fehlt.

## Begründung

**Warum der Maßstab an der Verwendung hängt.** Jede Pflicht vor der Stelle,
an der eine Angabe gebraucht wird, hält den Vermieter an einer Zahl auf, die
er gerade nicht zur Hand hat und die vielleicht nie gebraucht wird. Das ist
die Linie aus ADR 0090 (Wohnfläche) und ADR 0273 (Abschluss der
Einrichtung), hier für alle Angaben gezogen.

**Warum beim Hochladen genau die Speicherpflicht.** Ohne Objekt, Wohnung,
Beginn und Name lässt sich ein Mietvertrag nicht ablegen, ohne Objekt und
Zeitraum keine Abrechnung. Alles andere lässt sich später nachtragen, und die
Abrechnung fragt danach, wenn sie es braucht.

**Warum der Server sagt, was sperrt.** Bisher rechnete die Seite im Browser
ihre Pflichtangaben selbst aus, und der Server nannte nur, was offen ist.
Dieselbe Begründung wie in ADR 0297 und `lib/lesezustand.ts`: entschiede der
Browser allein, wäre die Regel eine Eigenschaft des Browsers.

**Warum die Wohnfläche am Abschluss nicht fehlt.** Der Abschluss weiß nicht,
wie verteilt wird; die Schlüssel entstehen erst mit der Abrechnung
(ADR 0254). Eine Warnung zu einer Angabe, die nicht gebraucht wird, lässt den
Vermieter die Seite durchklicken, und genau das wollte ADR 0217 vermeiden. Im
Testlauf vom 2026-10-06 stand die Wohnfläche in keiner Unterlage, und
verteilt wurde nichts nach Fläche (#786).

**Warum die Kaltmiete fehlt und nicht 0 ist.** Eine 0 sieht aus wie eine
Angabe. In den Finanzen hieße sie „die Wohnung bringt nichts ein“, und eine
Rendite daraus wäre falsch, ohne dass es jemand sieht. Dieselbe Falle wie bei
der Vorauszahlung, deshalb `mieteBekannt` (ADR 0077).

## Verworfene Alternativen

**Alle Felder aus `felder` sperren lassen.** Das ist, was Nicos Frage nahelegte.
Dann hielte eine leere Kaution oder eine unsicher gelesene Kaltmiete die
Übernahme auf, und die Prüfseite würde strenger als der Server selbst.

**Kritisch nach Wichtigkeit statt nach Verwendung.** Die Vorauszahlung ist
für die Abrechnung unverzichtbar und läge damit beim Hochladen nahe. Sie
wird aber erst beim Erstellen der Abrechnung gebraucht, und dort hält sie an.

**Die Wohnfläche am Abschluss nur bei gesetztem Flächenschlüssel ansprechen**
(Vorschlag in #786). Lasse hat sich dagegen entschieden: auch dann nicht. Die
Abrechnung fragt sie ohnehin, wenn danach verteilt wird.

**Eine Kaltmiete von 0 als „fehlt“ lesen.** Dann ließe sich eine wirklich
vereinbarte 0 (etwa eine mietfreie Überlassung) nicht mehr ausdrücken.
„Fehlt“ ist deshalb das Fehlen der Stufe, nicht ihr Betrag.

**Eine eigene Spalte oder ein Kennzeichen „Kaltmiete fehlt“.** Braucht eine
Migration und sagt dasselbe wie eine fehlende Stufe, an einem zweiten Ort.

**Die Leseform `kaltmiete_cent` auf null umstellen.** Richtiger, aber jede
Seite, die sie liest, bräche. Die Reihe sagt es schon.

## Folgen

- `Rueckfragestand` trägt neben `felder` die Liste `sperrend`
  (`lib/vertrag.ts`, `lib/rueckfragen.ts`), für Mietvertrag und eigene
  Abrechnung aus derselben Regel. Die Oberfläche sperrt auf der Prüfseite
  nur diese Felder, solange sie leer sind.
- `kaltmietenAus` schreibt keine Stufe ohne Betrag mehr. Der Feldabgleich
  vermerkt eine fehlende Kaltmiete als fehlend. Keine Migration: die
  Spalte behält ihren Vorgabewert, schreiben tut ihn keine Stelle mehr.
- Die Finanzen nennen je Haus die Mietverhältnisse ohne Kaltmiete im Zeitraum,
  und die Verhältniszahlen aus der Kaltmiete sind dann null. Den Satz dazu
  schreibt Nico; bis dahin steht ein Platzhalter in
  `app/texte/kaltmiete-fehlt.ts`.
- Bei Nico (CODEOWNERS): der Abschluss der Einrichtung zählt die Wohnfläche
  nicht mehr als auffällig (`ansehen.ts`), die Objektseite meldet sie nicht
  mehr als fehlend (`objektLuecken`), und der Hilfetext „Mit Lage und Fläche
  von oben“ nennt die Fläche nur, wenn eine gelesen ist (#786). Dazu die
  Sperre auf der Prüfseite nach `sperrend` und der Hinweis in den Finanzen.

- 2026-10-10: **Für die Übernahme ohne Blick halten zusätzlich ein unsicher
  gelesenes Ende und eine unsicher gelesene weitere Person an**, als
  Rückfrage (ADR 0345). Auf der Prüfseite sperren sie nicht; Punkt 3 gilt
  unverändert.

## Offene Punkte

- [x] **Der Weg ohne Blick der eigenen Abrechnung.** Lasses Satz „beim
      Hochladen (Prüfseite, gezielte Rückfragen, Übernahme) hält nur an, was
      das System zum Speichern braucht“ spricht dafür, auch die gezielten
      Fragen zu Gesamtkosten, Vorauszahlungen und Ergebnis zu streichen und
      die Abrechnung mit markierten Zahlen ungeprüft zu übernehmen. Das hebt
      Fassung A aus ADR 0279 auf, die Lasse am 2026-10-05 gewählt hat, und
      die Gegenproben mit ihr. Hier nicht umgesetzt (siehe „Gesetzt beim
      Bau“). Braucht eine Entscheidung, die ADR 0279 und ADR 0297 ersetzt.
      2026-10-07: Entschieden (Lasse): die gezielten Fragen zu unsicher
      gelesenen Summen bleiben als Gegenprobe vor der Übernahme ohne Blick.
      Eine kurze Frage ist kein Anhalten. ADR 0279 und ADR 0297 gelten
      unverändert.
- [x] **Der Mieterschritt der Einrichtung** verlangt die Vorauszahlung als
      Pflicht (ADR 0200, Nicos Bereich). Nach dem Maßstab hier hält sie erst
      beim Erstellen der Abrechnung an; der Abschluss der Einrichtung hält
      seit ADR 0273 schon nicht mehr an ihr. Ob ADR 0200 für die Maske
      bleibt, ist nicht entschieden. Sie ist kein Hochladen, und die
      Begründung dort („eine Pflicht dort, wo die Antwort in Reichweite ist“)
      ist die Gegenposition zu diesem Maßstab.
      2026-10-07: Entschieden (Lasse) mit ADR 0320, die ADR 0200 ersetzt:
      die Vorauszahlung wird im Mieterschritt markiert, nicht verlangt.
- [ ] **Stufen mit 0 aus der Zeit vor dieser Entscheidung** lassen sich nicht
      von einer angegebenen 0 unterscheiden und bleiben stehen.
- [ ] 2026-10-07: **Die Einrichtung schreibt bei fehlender Kaltmiete weiter
      eine 0** (Nico, Einrichtung). Der Mieterschritt schickt einen Betrag,
      der sich nicht lesen lässt, als `centAus(s.a) ?? 0`
      (`components/mietverhaeltnisse-erfassung.tsx`), und daraus entsteht
      eine echte Stufe mit 0. Punkt 6 gilt dort erst, wenn die Maske die
      Stufe weglässt oder `betrag_cent: null` schickt. Der Server nimmt
      `null` seit der Einreichung zu #744 an und schreibt dann keine Stufe
      (`Kaltmieteneingabe.betrag_cent` ist dort `number | null`, die Leseform
      `Kaltmiete.betrag_cent` bleibt eine Zahl).
- [ ] 2026-10-07: **Die Oberfläche ist noch nicht umgestellt** (Nico). Bis
      dahin meldet der Abschluss der Einrichtung die Wohnfläche weiter als
      fehlend, die Objektseite ebenso, die Prüfseite sperrt nach
      `pflichtangaben` statt nach `sperrend`, und die Finanzen zeigen eine
      leere Rendite ohne Erklärung, wenn eine Kaltmiete fehlt.
