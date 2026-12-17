---
id: 0487
titel: Eine Einheit ohne Anschluss an die Zentralheizung fällt aus der Verteilung der Kosten der Zentralanlage, die angeschlossenen Einheiten tragen sie; Wartung und Schornsteinfeger ihrer eigenen Therme folgen einer Antwort je Mietverhältnis
status: entschieden
datum: 2026-11-11
bereich: fachlogik
betrifft:
  - supabase/migrations/0157_vorauszahlung_behalten.sql
  - lib/abrechnung/abrechnung.ts
  - lib/abrechnung/umlage.ts
  - lib/zentralanlage.ts
  - lib/heizung-im-vertrag.ts
  - lib/server/zentralheizung.ts
  - lib/server/abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/server/uebernahme.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/protokoll.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
  - app/api/mietverhaeltnisse/[id]/therme-wartung/route.ts
grundlage:
  - "§ 1 Abs. 1 HeizkostenV"
  - "§ 7 Abs. 1 und 2 HeizkostenV"
  - "§ 8 Abs. 1 HeizkostenV"
  - "§ 9 Abs. 2 und 4 HeizkostenV"
  - "§ 2 Nr. 4 a und d BetrKV"
  - "§ 2 Nr. 5 BetrKV"
  - "§ 2 Nr. 12 BetrKV"
  - "§ 305c Abs. 2 BGB"
  - "§ 6 Abs. 2 CO2KostAufG"
verwandt: [0026, 0149, 0259, 0334, 0344, 0433, 0488]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1651 aus dem Testlauf „Objekt anlegen“ vom 2026-11-10, Notiz 13. Im
Vertrag eines Reihenhauses mit einer Wohnung stehen Kaltmiete 1.100 €,
Vorauszahlung Betriebskosten 120 € und Heizkosten 0 €, weil die Mieter die
Heizung direkt mit dem Versorger abrechnen. Das System konnte das nirgends
festhalten; die 0 € sahen aus wie eine fehlende Vorauszahlung. Lasse am
2026-11-10: „kann das System sich merken, dass die Heizkosten direkt vom Mieter
mit dem Versorger beglichen werden.“ Auf die Frage „Heizkosten direkt am
Vertrag merken?“: „ja“.

Am 2026-11-11 hat Lasse vorläufig entschieden (Kommentar am Issue): Brennstoff,
Wärme und Warmwasser entfallen, Wartung und Schornsteinfeger bleiben; im
Mehrfamilienhaus fällt die Wohnung aus der Verteilung heraus, und die übrigen
tragen die Kosten; eine Vorauszahlung Heizkosten über 0 € daneben ist ein
Hinweis. Dazu hat er zwei Recherchen verlangt. Beide liegen im Laufordner
(`befunde/recht-heizkosten-direkt.md`, `befunde/recht-heizkosten-teilanschluss.md`),
recherchiert, nicht anwaltlich geprüft. Ihr Ergebnis:

- Die HeizkostenV verteilt nur auf die „Nutzer der mit Wärme oder Warmwasser
  versorgten Räume“ (§ 1 Abs. 1, § 6 Abs. 1, § 9 Abs. 2 Satz 5 Nr. 2; Wortlaut
  gelesen). Eine nicht angeschlossene Wohnung gehört nicht dazu. Die
  Folgerung für diesen Fall ist eine Auslegung; ein Urteil oder einen
  Kommentar genau dazu gibt es nicht, eine Gegenmeinung auch nicht.
- Zu den Kosten der Zentralanlage zählen Brennstoff, Betriebsstrom, Wartung,
  Schornsteinfeger der Anlage und Messdienst (§ 7 Abs. 2 HeizkostenV, § 2 Nr. 4 a
  BetrKV). Wartung und Schornsteinfeger einer **eigenen** Therme bleiben
  umlegbar (§ 2 Nr. 4 d und Nr. 12 BetrKV).
- Ob eine Wohnung angeschlossen ist, ist eine Eigenschaft der Wohnung. Eine
  leere, aber angeschlossene Wohnung bleibt im Nenner; ihren Anteil trägt der
  Vermieter.
- Kommt das Warmwasser doch zentral, zählt die Wohnung dort mit: zwei
  Gesamtflächen.
- Ein Vertragssatz „Heizkosten zahlen die Mieter direkt“ lässt sich auch so
  lesen, dass die Wartung mitgemeint ist; eine unklare Formularklausel geht zu
  Lasten des Vermieters (§ 305c Abs. 2 BGB).
- Wer selbst mit Gas heizt, kann vom Vermieter einen Teil der CO2-Kosten
  zurückverlangen, in Textform binnen zwölf Monaten; der Vermieter darf mit der
  nächsten Abrechnung verrechnen (§ 6 Abs. 2 CO2KostAufG).

Danach hat Lasse am 2026-11-11 entschieden (Kommentare am Issue, je „ja“): die
Wartungsfrage mit dem Satz, was im Zweifel anzugeben ist („ja aber sag dem
vermieter was er im zweifelsfall angeben soll“); die Angabe an der Wohnung und
nicht am Mietverhältnis; zur CO2-Erstattung jetzt nur ein Hinweis; den
gemischten Fall jetzt mitbauen („doch sollte jetzt gebaut werden“). Auf drei
Rückfragen vor dem Bau: die Antwort auf die Wartungsfrage am Mietverhältnis,
bei jedem neuen Mieter neu; Wartung, Schornsteinfeger und Messdienst in einem
solchen Haus als Kosten der Zentralanlage, eine Rechnung für die Therme einer
Wohnung dieser direkt zugeordnet, ohne neue Frage an der Rechnung; die Angaben
an der Wohnung ohne Datum („1. ja 2. ja 3. ja“).

Die Punkte, die mit **Von Claude getroffen** gekennzeichnet sind, sind beim
Bau entstanden. **Zur Bestätigung durch Lasse.**

## Entscheidung

**Ob eine Einheit an der Zentralheizung hängt und ob ihr Warmwasser zentral
kommt, steht an der Einheit, beides standardmäßig ja. Hängt sie an einem der
beiden nicht, fällt sie aus der Verteilung der Kosten dieses Kreises heraus,
und die Einheiten im Kreis tragen sie, nicht der Vermieter. Eine Rechnung für
die eigene Therme einer Einheit wird ihr direkt zugeordnet; ob ihre Mieter
Wartung und Schornsteinfeger selbst tragen, ist eine Antwort je
Mietverhältnis.**

1. **Zwei Angaben an der Einheit**, `einheit.an_zentralheizung` und
   `einheit.warmwasser_zentral` (Migration 0157), `not null default true`:
   für jedes bestehende Objekt ändert sich nichts. Gefragt wird nach dem
   Anschluss, nicht danach, ob der Mieter heizt. Sie gelten ohne Datum für den
   ganzen Abrechnungszeitraum. Geändert werden sie über die Stammdaten der
   Einheit (zusätzliche Felder der `Einheitseingabe`; fehlt ein Feld, bleibt
   der gespeicherte Wert).
2. **Der Vorschlag aus dem Vertrag** ist eine Textprobe über die Seitentexte
   (`lib/heizung-im-vertrag.ts`), ohne Modell und ohne neue Frage im
   Fragebogen. Sie kennt nur ein Nein und nur zwei starke Muster: im selben
   Satz Heizung, Gas oder Wärme und „direkt an den Versorger“ (oder „direkt
   mit dem Versorger“), nie in der Vordruckzeile „Soweit möglich, sind
   Betriebskosten … direkt mit den Versorgungsunternehmen abzurechnen“; und
   ein **angekreuztes** Kästchen vor Etagenheizung, Gastherme oder
   Nachtspeicher, beim Warmwasser vor Durchlauferhitzer, Boiler oder
   Kombitherme. Ein Wort ohne Kästchen zählt nie, eine Zeile über Reinigung,
   Wartung oder die BetrKV auch angekreuzt nicht. Die Probe schweigt ganz bei
   einer gelesenen Vorauszahlung Heizkosten über 0 € und bei einem
   angekreuzten Kästchen vor Zentral- oder Sammelheizung, auch in einer Zeile
   über Reparatur. Eine Zentral- oder Sammelheizung ohne Kästchen bringt sie
   ebenfalls zum Schweigen, außer in der Kleinreparaturklausel
   („Zentralheizungs- und Warmwasserversorgungsanlagen“) und außer in einer
   Vordruckzeile, die nichts über die Einheit sagt („Sammelheizung mit
   Gas-Zentralheizung, Heizkörpern …“), wenn das Dokument eine starke
   Versorgerklausel trägt. Eine Zeile, die es von der Einheit sagt („Die
   Wohnung hat eine Zentralheizung“), bringt sie immer zum Schweigen. Der Vorschlag steht in
   `felder.an_zentralheizung` und `felder.warmwasser_zentral` des
   Vertragsvorschlags, mit der Zeile vom Blatt, und trägt „prüfen“, nie „klar
   gelesen“ (Regel 9). Eine 0 bei den Heizkosten allein ist kein Nein.
3. **Mit der Übernahme des Vertrags** geht an die Einheit allein, was die
   Maske schickt. Der Vorschlag der Probe geht nie still an die Einheit; ohne
   Angabe der Maske bleibt die Einheit, wie sie ist.
4. **Der Kreis je Kostenart** steht in einer eigenen Liste
   (`lib/zentralanlage.ts`, nicht im Katalog), in den drei Gruppen der
   Recherche:
   - entfällt, Kreis Heizung: `heizung`, `messgeraetemiete_heizung`;
   - entfällt, Kreis Warmwasser: `warmwasser`, `messgeraetemiete_warmwasser`;
   - entfällt, verbunden: `heizung_warmwasser_verbunden`;
   - entfällt, Kreis Anlage (Heizung und Warmwasser zusammen):
     `heizung_wartung`, `schornsteinfeger`, `messdienst`;
   - bleibt: `wasserversorgung`, `entwaesserung`,
     `messgeraetemiete_kaltwasser` und alle übrigen;
   - unklar, verteilt wie bisher: `wartung_unbestimmt`; dazu Feuerstättenschau
     und Betriebsstrom der Therme, die keinen eigenen Code haben.
5. **Im Rechenkern** trägt eine Kostenzeile ihren Kreis (`Kostenzeile.kreis`),
   jede Einheit ihre beiden Angaben. Verteilt wird nur auf die Einheiten im
   Kreis, und die Bezugsgröße ist ihre Summe, die kleinere Gesamtfläche. Das
   gilt bei den Schlüsseln, die nach einer Größe verteilen (Wohnfläche,
   Einheiten, Miteigentumsanteile, Verbrauch, Personen). Eine
   Messdienstabrechnung (`externe_abrechnung`) gilt wie bisher; eine
   Direktzuordnung nennt ihre Einheiten selbst und umgeht den Kreis.
6. **Leerstand bleibt, wie er ist:** eine leere, angeschlossene Einheit bleibt
   im Kreis, ihren Anteil trägt der Vermieter (ADR 0026).
7. **Der gemischte Fall:** Heizung aus der eigenen Therme, Warmwasser zentral,
   oder umgekehrt. Die Einheit zählt beim Warmwasser mit und bei der Heizung
   nicht; der Messdienst geht über beide Kreise zusammen.
8. **Heiz- und Warmwasserkosten in einem Betrag** in einem Objekt mit einer
   Einheit, die nur an einem der beiden hängt, halten die Abrechnung an, mit
   dem Satz `heizkosten_verbunden_getrennt`: Heizung und Warmwasser sind
   getrennt anzugeben. Nach einer Größe verteilt, wird so ein Betrag nicht still
   verteilt. **Eigene Festlegung** (Auftrag vom 2026-11-11), nicht aus der
   Recherche.
9. **Die Wartungsfrage.** Hängt eine Einheit nicht an der Zentralheizung,
   fragt das System je Mietverhältnis, ob die Mieter Wartung und
   Schornsteinfeger ihrer eigenen Therme selbst tragen (`therme_wartung_frage`).
   Der Satz sagt dazu, was im Zweifel anzugeben ist: steht im Vertrag nur, dass
   die Mieter die Heizkosten direkt zahlen, tragen sie sie selbst. Die Antwort
   steht in `mietverhaeltnis.wartung_eigene_therme`: `vermieter_legt_um`, dann
   geht eine Rechnung für Wartung (`heizung_wartung`) oder Schornsteinfeger,
   die der Einheit direkt zugeordnet ist, an diese Mieter; `mieter_selbst`,
   dann wird sie nicht umgelegt und geht an den Vermieter, wie eine nicht
   vereinbarte Kostenart (ADR 0433, `nichtUmgelegt`). Beantwortet wird über
   `PUT /api/mietverhaeltnisse/[id]/therme-wartung`, bei der Übernahme oder in
   den Stammdaten des Mietverhältnisses.
10. **Widerspruch zur Vorauszahlung:** bekommt die Einheit weder Heizung noch
    Warmwasser aus der Zentralanlage und nennt der Vertrag oder das
    Mietverhältnis eine Vorauszahlung Heizkosten über 0 €, steht ein Hinweis
    (`heizkosten_vorauszahlung_ohne_zentralheizung`): im Vertragsvorschlag als
    Befund, am Mietverhältnis in den Stammdaten, in der Abrechnung je
    Mietverhältnis. Nichts wird auf 0 gesetzt; gutgeschrieben wird die
    Vorauszahlung immer. Ohne Betrag fällt im Vertragsvorschlag das „fehlt“ an
    der Vorauszahlung Heizkosten weg. Im Vertragsvorschlag gilt beides nur für
    eine vorgeschlagene Einheit, die gespeichert an keinem der beiden hängt,
    nicht schon für den Vorschlag der Probe. Im gemischten Fall (eigene
    Heizung, zentrales Warmwasser, oder umgekehrt) kommt kein Hinweis: die
    Vorauszahlung kann den zentralen Teil decken (Lasse, 2026-11-11: „ja“).
11. **CO2:** einmal je Abrechnung ein Hinweis (`co2_selbstversorger`), dass
    Mieter, die ihre Heizung selbst bezahlen, einen Teil der CO2-Kosten ihrer
    Rechnung zurückverlangen können, in Textform binnen zwölf Monaten, und dass
    der Vermieter mit der nächsten Abrechnung verrechnen darf. Keine Rechnung,
    keine Gutschrift.
12. **Lasse, 2026-11-11: „ja“.** Wartung und Schornsteinfeger der
    Zentralanlage gehen wie der Messdienst über beide Kreise zusammen (Kreis
    Anlage). Eine Einheit, die nur zentrales Warmwasser bekommt, zahlt sie voll
    mit, eine, die an keinem hängt, nicht. In genau diesem Fall steht in der
    Abrechnung ein Hinweis zur Kenntnis (`anlage_nur_warmwasser`): diese
    Einheit trägt womöglich zu viel, weil die Kosten auch die Heizung
    betreffen. Welche Kostenart zu welchem Kreis gehört, steht an einer Stelle
    (`ENTFAELLT` in `lib/zentralanlage.ts`); eine Aufteilung in einen
    Heizungs- und einen Warmwasserteil bliebe dort.
13. **Lasse, 2026-11-11: „ja“.** Liegt keine Einheit im Kreis einer Rechnung, etwa
    eine Schornsteinfegerrechnung nach Wohnfläche im Reihenhaus mit eigener
    Therme, gibt es niemanden, der sie trägt: sie geht an den Vermieter, und ein
    Hinweis (`zentralanlage_ohne_einheit`) nennt den Weg, die Rechnung der
    Einheit direkt zuzuordnen. Ein Hinweis, keine Sperre.
14. **Von Claude getroffen:** Die Wartungsfrage hält die Abrechnung an, aber nur,
    wenn eine solche Rechnung der Einheit direkt zugeordnet ist und in diesem
    Lauf zählt. Ohne Rechnung bleibt sie in den Stammdaten stehen und hält
    nichts an.
15. *(Gestrichen in der Durchsicht vom 2026-11-11, vor dem Zusammenführen:
    das Nein aus dem Vertrag ging still an die Einheit. Siehe Punkt 3 und
    Verworfene Alternativen.)*
16. **Eigene Festlegung aus der Durchsicht vom 2026-11-11:** Hat das Objekt
    genau eine Einheit (ohne Garagen) und hängt sie nicht an der
    Zentralheizung, gilt eine Rechnung für Wartung (`heizung_wartung`) oder
    Schornsteinfeger, die nach einer Größe verteilt ist, als dieser Einheit
    direkt zugeordnet. Dann gilt die Wartungsfrage (Punkt 9), und die
    Abrechnung hält an, bis sie beantwortet ist. Im Reihenhaus mit eigener
    Therme betrifft eine solche Rechnung nur dessen Therme; ohne diese Regel
    ging sie still an den Vermieter (Punkt 13).

## Begründung

**An der Einheit, weil es eine Eigenschaft der Wohnung ist.** Am
Mietverhältnis fiele eine leere Wohnung bei Leerstand wieder in die
Heizkosten, und jeder neue Mieter bräuchte den Haken neu. Der vertragliche Teil,
wer Wartung und Schornsteinfeger der Therme trägt, gehört dagegen zum Vertrag
und steht deshalb am Mietverhältnis.

**Die angeschlossenen tragen, nicht der Vermieter.** Die HeizkostenV verteilt
das Ganze auf die Nutzer der versorgten Räume. Für die nicht angeschlossene
Wohnung entstehen keine Kosten der Anlage, also bleibt auch kein Anteil übrig,
den der Vermieter tragen müsste. Bei Leerstand ist das anders, weil die leere
Wohnung versorgt bleibt.

**Der Kreis im Kern, die Liste daneben.** Der Rechenkern kennt keine
Kostenart, nur Schlüssel; er bekommt je Zeile den Kreis, wie er den Schlüssel
bekommt. Welche Kostenart zu welchem Kreis gehört, ist eine Aussage über den
Katalog und steht deshalb in einer eigenen Liste. Der Katalog bleibt
unberührt.

**Zwei Kreise statt einer Ausnahme.** Mit einem Kreis je Versorgung ergeben
sich die zwei Gesamtflächen des gemischten Falls von selbst, und ein Objekt, in
dem alle Einheiten angeschlossen sind, rechnet genau wie vorher.

**Anhalten bei verbundenen Kosten im gemischten Fall.** Teilen ließe sich der
Betrag nur nach § 9 HeizkostenV, und dafür fehlt die Angabe. Still über einen
der beiden Kreise verteilt, zahlte entweder die Einheit mit Warmwasser zu wenig
oder sie zahlte die Heizung mit.

**Die Wartungsfrage sagt, was im Zweifel gilt.** So wollte es Lasse. Der
sichere Weg bei einer unklaren Klausel ist, nicht umzulegen; der Satz nennt
ihn, statt ihn still anzunehmen.

**Eine Textprobe statt einer neuen Frage an das Lesemodell.** Das Wort steht
fast immer wörtlich im Vertrag. Eine neue Frage änderte den Fragebogen, an
dem gerade ein anderer Strang arbeitet, und kein Modell rechnet hier etwas
(Regel 3).

**Nur ein Nein.** Ein falscher Vorschlag wird bestätigt, ohne geprüft zu
werden (ADR 0149). Ein Ja ist die Vorgabe und braucht keinen Vorschlag.

## Verworfene Alternativen

**Ein Haken am Mietverhältnis „Heizkosten direkt an den Versorger“**, wie im
Lösungsvorschlag des Issues. Verworfen von Lasse nach Recherche 2: siehe
Begründung.

**Der Anteil der nicht angeschlossenen Einheit bleibt beim Vermieter.**
Verworfen von Lasse am 2026-11-11. Nicht rechtswidrig, aber nicht geschuldet.

**Alle Heizkostenarten für ein solches Mietverhältnis streichen, auch die
Wartung der eigenen Therme.** Im Reihenhaus wäre das zu viel: Wartung und
Schornsteinfeger der Therme sind umlegbar, wenn der Vermieter sie bezahlt und
der Vertrag die Betriebskosten überträgt.

**Eine neue Frage an jeder Rechnung „Zentrale oder eigene Therme?“.** Verworfen
von Lasse (Rückfrage 2): die Direktzuordnung je Einheit gibt es schon.

**Ein Datum an den beiden Angaben.** Verworfen von Lasse (Rückfrage 3) für
jetzt; der Wechsel im Lauf des Jahres steht unter Offene Punkte.

**Das Nein aus dem Vertrag setzt die Übernahme still an die Einheit**, wie das
angekreuzte „Eigentumswohnung“ (ADR 0479). So gebaut und in der Durchsicht vom
2026-11-11 verworfen: Die erste Fassung der Textprobe schlug bei elf der
echten Mietverträge des Testlaufs an, vier davon mit angekreuzter
Zentralheizung, und eine Wohnung an der Zentralheizung fiele still aus den
Heizkosten, die anderen zahlten mit. Jetzt schlägt die Probe an den dreizehn
Mietverträgen des Testlaufs, als ganze Verträge mit allen Seiten, nur beim
Reihenhaus an, an der Versorgerklausel, und auch dort entscheidet die Maske.

**Eine Rechnung der Anlage ohne versorgte Einheit hält an.** Verworfen von
Lasse am 2026-11-11 („ja“ zum Hinweis ohne Sperre): eine Gasrechnung im
Reihenhaus mit eigener Therme soll im Rechenweg „nicht umgelegt“ heißen und
einen Grund nennen (Sollwert 3 im Issue), nicht die Abrechnung sperren.

**Der Hinweis zur Vorauszahlung auch im gemischten Fall**, wie Punkt 10 zuerst
lautete („hängt nicht an der Zentralheizung“). Verworfen von Lasse am
2026-11-11: eine Vorauszahlung Heizkosten kann das zentrale Warmwasser
decken.

## Folgen

2026-11-11: Migration 0157 trägt die beiden Spalten an `einheit` und
`wartung_eigene_therme` an `mietverhaeltnis`, ohne neue Zugriffsregel. Ein
Objekt, an dem niemand etwas einträgt, rechnet wie bisher; die Golden Tests von
vorher sind unverändert, neue stehen in
`lib/abrechnung/__tests__/zentralanlage.test.ts`.

2026-11-11: Die Hindernisse dieser Entscheidung kommen als `art: 'rechenkern'`
mit Kennung, Werten und `mietverhaeltnis_id`, `einheit_id` oder `position_id`.
Eine neue Art hätte die vollständige Liste der Sätze in `app/texte/`
gebrochen, die der Oberfläche gehört. Die Hinweise sind neue Arten von
`Abrechnungshinweis` mit `meldung`; sie erscheinen unter „Zur Kenntnis“, bis
die Oberfläche sie eigens zeigt.

2026-11-11: In der Durchsicht vor dem Zusammenführen geändert: Punkt 2 auf
starke Muster begrenzt und „prüfen“ statt klar gelesen, Punkt 3 ohne stilles
Setzen, Punkt 10 an der gespeicherten Einheit, Punkt 15 gestrichen, Punkt 16
neu; nach Lasses Antworten Punkt 10 nur ohne Heizung und Warmwasser der
Zentralanlage, Punkt 12 und 13 bestätigt, Punkt 12 mit Hinweis. In der zweiten Durchsicht Punkt 2
berichtigt: eine Zentral- oder Sammelheizung ohne Kästchen in einer
Vordruckzeile schweigt nicht neben einer starken Versorgerklausel, ausgenommen
ist nur die Kleinreparaturklausel. Gemessen an den dreizehn Mietverträgen des
Testlaufs als ganze Verträge: Die Probe schlägt nur noch beim Reihenhaus an.

2026-11-11: Die Anzeige baut Nico: die beiden Angaben an der Einheit, der
Vorschlag am Prüfbildschirm des Vertrags (Regel 9), die Wartungsfrage mit zwei
Knöpfen in den Stammdaten und an der Abrechnung.

## Offene Punkte

- 2026-11-11: Ein Wechsel im Lauf des Jahres (eine Einheit wird ab- oder
  angeklemmt) ist nicht gebaut. Die Angaben gelten für den ganzen Zeitraum.
  Nach Recherche 2 sollte die Software dann nach dem Datum fragen und anhalten;
  § 6 Abs. 4 Satz 3 HeizkostenV erlaubt einen neuen Maßstab nur zum Beginn eines
  Abrechnungszeitraums.
- 2026-11-11: Unklar und verteilt wie bisher: `wartung_unbestimmt`, die
  Feuerstättenschau (unter `schornsteinfeger`) und der Betriebsstrom der
  Therme (unter `heizung`). Nach einer Größe verteilt, folgen die beiden
  letzten dem Kreis ihrer Kostenart.
- 2026-11-11: Die Aufteilung von Wartung und Schornsteinfeger der
  Zentralanlage nach dem Warmwasseranteil, für eine Einheit, die nur das
  Warmwasser zentral bekommt (Punkt 12). Kommt als eigenes Issue, das die
  Planungssitzung anlegt; bis dahin steht der Hinweis `anlage_nur_warmwasser`.
- 2026-11-11: Ein Messdienst, der auch Kaltwasserzähler abliest, geht in einem
  solchen Objekt ganz an die angeschlossenen Einheiten. Der Kaltwasserteil
  gehörte nach Recherche 2 an alle. Eine Rechnung, die Zentrale und Therme
  zugleich enthält (Schornsteinfeger), teilt der Vermieter heute selbst in zwei
  Positionen; das System fragt nicht danach.
- 2026-11-11: Brennstoff einer verbundenen Anlage unter `heizung` statt
  `heizung_warmwasser_verbunden` trifft im gemischten Fall nur den Kreis
  Heizung; die Einheit mit zentralem Warmwasser zahlt dann ihren Teil nicht.
- 2026-11-11: Das Dokument an die angeschlossenen Mieter nennt die kleinere
  Gesamtfläche. Den empfohlenen Satz, welche Einheit fehlt, schreibt es noch
  nicht; die Angabe steht am Ergebnis (`versorgung.ohneEinheiten`). Ebenso
  offen: ob die Fläche einer Messdienstabrechnung zu den angeschlossenen
  Einheiten passt.
- 2026-11-11: Eine Gutschrift der CO2-Erstattung in der Abrechnung kommt als
  eigenes Issue. Offen auch, wie weit die Hinweispflicht bei Vertragsschluss
  nach § 6 Abs. 2 Satz 6 CO2KostAufG reicht.
- 2026-11-11: #1334 (Heizkosten ohne Messdienst) soll die beiden Angaben
  kennen: verteilt nach Wohnfläche geht ein Heizkostenbetrag nach dieser
  Entscheidung nur noch über den Kreis, im gemischten Fall über zwei
  Gesamtflächen.
- 2026-11-11: Anwaltlich zu klären: dass § 1 Abs. 1 HeizkostenV die nicht
  angeschlossene Einheit auch unter dem Maßstab „Wohn- oder Nutzfläche“ aus
  dem Nenner nimmt; wo die Grenze zwischen „nicht angeschlossen“ und
  „abgesperrt“ liegt (BGH VIII ZR 137/03); ob ein nachträgliches Abklemmen die
  übrigen Mieter mit den festen Kosten belasten darf; wie § 305c Abs. 2 BGB eine
  Klausel „Heizkosten zahlt der Mieter direkt“ für die Wartung liest.
