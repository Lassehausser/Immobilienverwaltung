---
id: 0319
titel: Eine Rechnung bringt ihre Abschnitte und Zwischensummen vom Blatt mit; Zeilen eines Abschnitts, den das Blatt nicht als umlegbar führt, werden als nicht umlagefähig vorgeschlagen und eingeklappt, geprüft wird zweimal, und der Katalog kennt Auslagenpauschale und Direktkosten Eigentümer
status: entschieden
datum: 2026-10-07
bereich: produkt
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/abschnitte.ts
  - lib/zeilensumme.ts
  - lib/belegvorbelegung.ts
  - lib/server/belegentwurf.ts
  - lib/server/bestaetigen.ts
  - lib/server/feldabgleich.ts
  - lib/vertrag.ts
  - lib/katalog.ts
  - lib/umlagepruefung.ts
  - lib/beleg/zuordnung-worte.json
  - lib/kostenart-suchwoerter.json
  - supabase/migrations/0104_kostenart_auslagen_direktkosten.sql
  - app/anbindung/typen.ts
  - app/anbindung/http.ts
grundlage:
  - "§ 1 Abs. 2 BetrKV"
verwandt: [0015, 0100, 0155, 0214, 0230, 0242, 0254, 0261, 0280, 0301, 0306, 0316, 0317]
ersetzt:
geprueft: nein
---

## Kontext

Im Testlauf vom 2026-10-06 hat Lasse eine Hausgeldabrechnung einer WEG
geprüft (Issue #789, Notizen 19 bis 21). Ihre Ausgaben stehen auf Seite 2 in
zwei Abschnitten:

| Abschnitt auf dem Blatt | Zeilen | Zwischensumme „Ihr Anteil“ |
|---|---:|---:|
| „1) Betriebskosten (auf Mieter umlegbar nach II. BV)“ | 12 | 4.374,79 |
| „2) Sonstige Kosten“ | 6 | 1.069,31 |
| „Summe einzelabrechnungsrelevanter Ausgaben“ | 18 | 5.444,10 |

Das System hat alle 18 Zeilen gleichrangig vorbelegt. Der Fragebogen kannte
weder Abschnitt noch Zwischensumme („Zwischensummen, Überträge und
Abschnittsüberschriften sind keine Positionen“). Lasse hat die sechs Zeilen
des zweiten Abschnitts von Hand entfernt und danach eine Summenwarnung
bekommen, die nicht stimmen konnte: sie hielt die umlagefähigen Zeilen gegen
die Summe **aller** Ausgaben. Nach dem Entfernen bleibt sie für immer stehen
(Lücke 1.069,31), obwohl nichts fehlt.

Dass nicht umlagefähige Zeilen erfasst werden, ist gewollt: „Erfassen heißt
vollständig übernehmen, nicht vorsortieren“ (ADR 0159, mitgeführt von
ADR 0254 und ADR 0280), und was nicht umgelegt wird, trägt den Schlüssel
`nicht_umlagefaehig` und zählt in die Summe (`lib/zeilensumme.ts`, Issue
#137). Das Blatt hat seine Einteilung nur nie mitgeteilt bekommen.

Lasse hat am 2026-10-06 entschieden:

- Die Zwischensumme der umlagefähigen Kosten wird vom Blatt gelesen und
  dagegen geprüft.
- Die Zeilen aus dem zweiten Abschnitt bleiben erhalten, werden als nicht
  umlagefähig vorgeschlagen und stehen eingeklappt da. Wörtlich: „eigentlich
  sollten die auch eingeklappt sein und nicht betätigt werden müssen vom
  User.“
- Texte und Layout der Oberfläche sind Nicos Entscheidung.

Und am 2026-10-07: „Auslagenpauschale“ (23,80) und „Direktkosten Eigentümer“
(146,67) werden zwei eigene Kostenarten, beide nicht umlagefähig, beide
rechtlich ungeprüft. Die Auslagenpauschale ist ausdrücklich nicht die
Verwaltervergütung.

**Was das zu den bestehenden Entscheidungen ist.** Den Verteilerschlüssel
belegt heute nur vor, was ADR 0280 nennt (sie hat ADR 0254 ersetzt): die
bestätigte Praxis, die jüngste übernommene alte Abrechnung und der Messdienst
(ADR 0301); aus dem Katalog nie (Punkt 3). Diese Entscheidung nimmt eine
Quelle dazu, das Blatt selbst, und nur für einen Wert, `nicht_umlagefaehig`.
Keiner der Punkte von ADR 0280 schließt eine weitere Quelle aus, und Punkt 3
bleibt unberührt: auch bei den beiden neuen Kostenarten, deren Katalogwert
`nicht_umlagefaehig` ist, belegt der Katalog nichts vor. ADR 0261 sagt in
Punkt 3, ob eine Zeile umlagefähig ist, sage ihre Kostenart und nicht die
Vorbelegung. Das wird hier für einen Fall eingeschränkt, so wie ADR 0301
Punkt 7 von ADR 0261 für die Messdienstabrechnung eingeschränkt hat: als
Ergänzung mit einer Folgezeile dort, nicht als Ersatz. Beide Entscheidungen
gelten sonst unverändert weiter.

## Entscheidung

**Der Fragebogen einer Rechnung liest je Zeile den Abschnitt, unter dem sie
steht, und ob seine Überschrift ihn als umlegbar bezeichnet, und dazu die
Zwischensummen des Blattes. Zeilen eines Abschnitts, den das Blatt nicht als
umlegbar führt, sind mit dem Schlüssel `nicht_umlagefaehig` vorgeschlagen und
als eingeklappt gekennzeichnet. Geprüft wird zweimal: die umlagefähigen Zeilen
gegen die gelesene Zwischensumme und alle Zeilen gegen den Rechnungsbetrag.**

Im Einzelnen:

1. **Das Modell liest ab und entscheidet nichts.** Je Zeile: der Wortlaut der
   Überschrift (`abschnitt`), die Fundstelle und ob die Überschrift den
   Abschnitt ausdrücklich als umlegbar oder umlagefähig bezeichnet (ja, nein,
   oder null, wenn sie nichts dazu sagt). Dazu die Zwischensummen als Liste:
   Bezeichnung, Betrag in der Schreibweise des Blattes, Fundstelle und die
   Überschrift des Abschnitts, den sie abschließt. Die Beträge wandelt
   `betragVomBlattZuCent` um, nicht das Modell (Regel 1).
2. **Ob ein Abschnitt umlegbar ist, sagt die Überschrift, und das prüft eine
   reine Funktion nach.** Sie liest dieselbe Aussage noch einmal am Wortlaut
   (`umlegbar`, `umlagefähig`, mit oder ohne `nicht`). Widersprechen sich
   Modell und Wortlaut, oder die Zeilen desselben Abschnitts untereinander, ist
   der Abschnitt unklar.
3. **Nicht als umlegbar geführt** ist ein Abschnitt, dessen Überschrift ihn
   ausdrücklich nicht umlegbar nennt, oder einer ohne Aussage auf einem Blatt,
   das einen anderen Abschnitt ausdrücklich umlegbar nennt. Ein Blatt, das
   keinen Abschnitt umlegbar nennt, unterscheidet nicht, und dann wird nichts
   vorgeschlagen. Eine Zeile ohne Überschrift und eine Zeile eines unklaren
   Abschnitts bekommen ebenfalls keinen Vorschlag. Im Zweifel nichts.
4. **Vorbelegung.** Eine Zeile eines nicht als umlegbar geführten Abschnitts
   kommt herein wie jede andere (ADR 0261, Punkt 3), mit der Kostenart aus der
   Wortliste oder ohne (Punkt 4 dort), und dazu mit dem Schlüssel
   `nicht_umlagefaehig` und dem Kennzeichen „eingeklappt“. Trägt sie eine
   Kostenart mit Rückfrage zur Umlagefähigkeit (ADR 0317), ist die Antwort
   ebenso „nicht umlagefähig“ vorgeschlagen. Sonst müsste der Vermieter die
   eingeklappte Zeile öffnen, damit die Rechnung durchgeht.
5. **Ein Vorschlag, kein Urteil.** Ob eine Überschrift wie „umlegbar nach
   II. BV“ rechtlich trägt, ist nicht geprüft. Der Vermieter kann jede
   eingeklappte Zeile öffnen und Kostenart, Schlüssel und Antwort ändern.
   Bestätigt er die Rechnung, wie sie vorgeschlagen ist, hat er den Schlüssel
   gewählt (ADR 0280, Punkt 5): er stammt nicht aus der alten Abrechnung und
   braucht keine Durchsicht in der Abrechnung.
6. **Zwei Prüfwerte, rein und in ganzen Cent.**
   - Die Summe der umlagefähigen Zeilen gegen die Zwischensumme der umlegbaren
     Abschnitte. Umlagefähig heißt hier: jede Zeile, deren Schlüssel nicht
     `nicht_umlagefaehig` ist, auch eine ohne Schlüssel. Die Zwischensumme ist
     die eines umlegbaren Abschnitts; sind es mehrere, die Summe ihrer
     Zwischensummen. Fehlt einem umlegbaren Abschnitt seine Zwischensumme
     oder hat er mehrere, gibt es diesen Prüfwert nicht.
   - Die Summe aller Zeilen gegen den Rechnungsbetrag, wie bisher.
   - **Keine Zeile fällt still heraus.** Eine Zeile ohne Kostenart wird
     mitgezählt und als solche gezählt. Eine Zeile ohne Betrag kann nicht in
     die Summe und wird gezählt und genannt.
   - Beide Werte sind Hinweise und sperren nichts, wie die Zeilenlücke
     (ADR 0155). Die Gegenrichtung beim Rechnungsbetrag bleibt ein Mangel.
7. **Zwei neue Kostenarten**, beide `umlagefaehigkeit: 'nein'` mit dem
   Standardschlüssel `nicht_umlagefaehig`:
   - **„Auslagenpauschale“**, eine eigene Kostenart und nicht die
     Verwaltervergütung. Wörter: „Auslagen“, „Auslagenersatz“, „Porto und
     Kopien“.
   - **„Direktkosten Eigentümer“**. Wörter: „Direktbelastung“,
     „Einzelbelastung“.

   Ihre Grundlage (§ 1 Abs. 2 BetrKV, Verwaltungskosten bzw. Kosten nur dieses
   Eigentümers) ist ungeprüft und steht in der Fachaussage als `ungeprueft`.
   **Die Prüfregel `nicht_umlagefaehig_verteilt` schweigt deshalb für beide,
   und die Warnung beim Verteilen trägt für sie den Prüfstatus `ungeprueft`.**
   Das ist der Grundsatz aus ADR 0100, eine Regel ohne belegte Grundlage wird
   gerechnet und ihr Ergebnis verworfen, angewandt je Kostenart statt je
   Regel. Ohne das erbten sie die Schärfe der sieben belegten Positionen, und
   der Vermieter läse über sie eine Grundlage als belegt, die niemand gelesen
   hat.

Wie die eingeklappten Zeilen, der Summenblock und die Sätze aussehen, gehört
der Oberfläche (ADR 0053). Diese Entscheidung legt fest, was der Server
liefert.

## Begründung

**Das Blatt teilt selbst ein, und es weiß es besser als die Wortliste.** Die
Verwaltung hat die Zeilen schon getrennt. Die Wortliste kennt nur den
Wortlaut einer Zeile, und eine „Heizungs-Reparatur“ heißt unter „Sonstige
Kosten“ dasselbe wie unter „Betriebskosten“. Wer die Einteilung wegwirft und
sie den Vermieter von Hand nachbauen lässt, verlangt Arbeit, deren Ergebnis
schon auf dem Papier steht.

**Behalten statt löschen, weil sonst die Summe nie mehr stimmt.** Entfernt
der Vermieter die Zeilen, fehlen die nicht umlagefähigen Kosten im System, und
die Rechnung geht gegen ihren eigenen Betrag nie auf. Eine echte Lücke, eine
vergessene Zeile, sieht dann aus wie die falsche Warnung, und beide werden
übersehen.

**Eingeklappt, weil eine Pflichtentscheidung, die niemand treffen muss, eine
Formalie ist.** Das ist der Gedanke aus ADR 0097 und ADR 0059, und Lasse hat
ihn am Blatt bestätigt. Die Zeilen sind nicht versteckt: sie zählen, stehen
in der Summe und lassen sich öffnen.

**Der Schaden eines falschen Vorschlags ist einseitig.** ADR 0254 hat
`nicht_umlagefaehig` als Platzhalter verworfen, weil er die Abrechnung
verfälschte, ohne dass es jemand merkt. Hier steht er nur an Zeilen, die das
Blatt selbst absetzt, und nur, wo es einen anderen Abschnitt ausdrücklich
umlegbar nennt. Liegt das Blatt daneben, legt der Vermieter zu wenig um. Das
geht zu seinen Lasten und nie zu denen des Mieters, dieselbe Linie wie bei der
Zeilenlücke (ADR 0155). Umgekehrt schlägt diese Entscheidung für einen
umlegbaren Abschnitt nichts vor: dort gilt alles wie bisher.

**Zwei Prüfwerte, weil es zwei Aussagen auf dem Blatt sind.** Die
Zwischensumme sagt, was umgelegt werden kann, der Rechnungsbetrag, was bezahlt
wurde. Ein einziger Vergleich hält eines gegen das andere, und genau das hat
die falsche Warnung erzeugt.

**Die Überschrift doppelt gelesen, weil ein falscher Vorschlag schlechter ist
als keiner** (ADR 0214). Das Modell darf lesen (Regel 3); dass es richtig
gelesen hat, prüft der Wortlaut, den es selbst mitliefert. Die Probe ist
billig und fängt den Fall, in dem das Modell eine Bewertung statt einer
Lesung abgibt.

**Die beiden Kostenarten** sind Lasses Entscheidung. Ohne sie bleiben zwei der
sechs Zeilen ohne Kostenart, und eine Zeile ohne Kostenart lässt sich nicht
bestätigen (`maengel()`). Der Vermieter müsste sie öffnen.

## Verworfene Alternativen

**Die Zeilen eines nicht umlegbaren Abschnitts gar nicht vorbelegen.** Das
ist der Zustand vor dieser Entscheidung, und genau er hat zum Löschen geführt.

**Nur die Zwischensumme lesen, ohne Abschnitt je Zeile.** Dann wüsste der
Server, wie viel umlegbar ist, aber nicht welche Zeilen. Vorschlagen ließe
sich nichts, und die Prüfung könnte nur sagen, dass etwas nicht stimmt.

**Das Modell entscheiden lassen, ob eine Zeile umlagefähig ist.** Das wäre
eine Bewertung, keine Lesung, und es überginge den Katalog (ADR 0261,
verworfene Alternative „Die Kostenart von einem Modell zuordnen lassen“).

**Einen Abschnitt ohne Aussage immer als nicht umlegbar führen.** Dann wäre
jede Hausgeldabrechnung, die überhaupt Überschriften trägt, „nicht umlegbar“
vorgeschlagen, auch eine, die nur nach Gewerken gliedert. Erst ein Abschnitt,
den das Blatt ausdrücklich umlegbar nennt, macht den Rest zu „den anderen“.

**Die Abschnitte über die Zeilennummern zuordnen** („ab Position 13“). Die
Nummern stehen nicht auf jedem Blatt, und eine fehlende Zeile verschöbe alle
folgenden.

**Die beiden neuen Kostenarten scharf schalten wie die sieben übrigen.** Ihre
Grundlage ist nicht gelesen. Der Wächter in `tests/umlagepruefung.test.ts`
ist dafür gebaut, genau das zu verhindern: „Eine achte Position macht ihn rot,
und das ist der Zweck.“ Sie als belegt einzutragen, hieße eine Prüfung zu
behaupten, die es nicht gibt.

**Sie auf `klaerung_erforderlich` setzen**, um am Schalter vorbeizukommen.
Verworfen: Lasse hat `nein` entschieden, und eine Rückfrage, deren Antwort
feststeht, wäre die Formalie, die diese Entscheidung abschafft.

## Folgen

- Der Fragebogen (`lib/beleg/rechnung-schema.json`) bekommt je Position
  `abschnitt`, `abschnitt_fundstelle` und `abschnitt_umlegbar` und auf dem
  Blatt `zwischensummen`. Ältere Lesungen tragen sie nicht und bekommen keinen
  Vorschlag.
- Die Vorbelegung trägt je Zeile den Abschnitt und das Kennzeichen
  `eingeklappt`, dazu die Zwischensummen und beide Prüfwerte. Die Antwort des
  Bestätigens trägt den Prüfwert gegen die Zwischensumme neben der
  Zeilenlücke. Der Feldabgleich hält den vorgeschlagenen Schlüssel an den
  eingeklappten Zeilen fest, damit messbar wird, wie oft das Blatt recht hat
  (ADR 0261, Punkt 8).
- Migration 0104 legt die beiden Kostenarten im Systemkatalog an,
  `lib/katalog.ts` spiegelt sie, die Wortliste kennt ihre Wörter.
- Für die Oberfläche: die eingeklappten Zeilen, der Summenblock nach dem
  Speichern und die Meldung, die heute Zeilen ohne Kostenart still auslässt
  (`alsEingabe()`), sind Nicos Teil (Issue #789, Punkte 5 und 6).
- 2026-10-07: Punkt 3 gilt wörtlich in seinem letzten Satz: nennt das Blatt
  keinen Abschnitt umlegbar, wird gar nichts vorgeschlagen, auch nicht für
  einen Abschnitt, dessen Überschrift ihn ausdrücklich nicht umlegbar nennt.
  Ein solches Blatt ist bisher nicht gesehen; ob es dann doch einen Vorschlag
  geben soll, steht unter Offene Punkte.
- 2026-10-07: Zu Punkt 6: den Prüfwert gegen die Zwischensumme gibt es auch
  dann nicht, wenn eine Zeile ohne Überschrift dasteht oder ein Abschnitt
  unklar ist (Punkt 2). Dann ist nicht sicher, welche Zeilen in die
  Zwischensumme gehören, und der Vergleich meldete eine Lücke, die keine ist
  (`zwischensummeDerUmlegbaren` in `lib/abschnitte.ts`).
- 2026-10-07: Zu Punkt 5: belegt die alte Abrechnung des Objekts dieselbe
  Kostenart ebenfalls mit `nicht_umlagefaehig` vor, stammt der bestätigte
  Schlüssel nach ADR 0280, Punkt 5 von dort (`herkunftDesSchluessels`), und
  die Abrechnung hält bis zur gesammelten Durchsicht an. Das ist ein Klick in
  der Abrechnung, nicht an der Rechnung; die Rechnung geht ohne ihn durch.
  Punkt 5 dieser Entscheidung gilt nur, wo die alte Abrechnung nichts oder
  etwas anderes vorbelegt.
- 2026-10-07, Durchsicht: **Derselbe Abschnitt.** Fortsetzungen und
  Wiederholungen einer Überschrift sind ein Abschnitt: dieselbe Nummer am
  Anfang („1)“, „2.“, „A)“, „II.“), sonst derselbe Wortlaut ohne
  Klammerzusatz und ohne „Fortsetzung“, „Forts.“, „Übertrag“. Bis dahin war
  „1) Betriebskosten (Fortsetzung)“ ein eigener Abschnitt ohne Aussage und
  damit „nicht umlegbar“ (`abschnittsschluessel` in `lib/abschnitte.ts`).
- 2026-10-07, Durchsicht: **Punkt 3 enger.** Ein Abschnitt ohne eigene
  Aussage auf einem Blatt mit umlegbarem Abschnitt schlägt
  `nicht_umlagefaehig` nur für Zeilen vor, deren Kostenart der Katalog nicht
  auf „ja“ führt (nein, Rückfrage, oder keine Kostenart). Eine Zeile mit
  umlagefähiger Kostenart, etwa „Heizkosten“ oder „Wasser“ als eigener
  Abschnitt neben den umlegbaren Betriebskosten, bekommt dort keinen
  Vorschlag. Nur ein ausdrücklich verneinter Abschnitt schlägt für alle seine
  Zeilen vor. Am Blatt des Testlaufs ändert das nichts: alle sechs Zeilen
  unter „Sonstige Kosten“ tragen Kostenarten auf „nein“.
- 2026-10-07, Durchsicht: **Punkt 6, welche Zeilen gegen die Zwischensumme
  stehen.** Nicht die Zeilen ohne `nicht_umlagefaehig`, sondern die Zeilen,
  die im umlegbaren Abschnitt stehen, unabhängig von ihrem Schlüssel. Sonst
  meldete eine Antwort „nicht umlagefähig“ beim Abrechnungsdienst (202,13,
  Abschnitt 1) eine Lücke von 4.172,66 gegen 4.374,79, wo nichts fehlt. Beim
  Bestätigen ordnet der Server die bestätigten Zeilen den gelesenen über den
  Betrag zu, jeden gelesenen Betrag einmal; bleibt eine bestätigte Zeile
  ohne gelesene, gibt es den Prüfwert nicht. Im Vertrag heißt der Wert
  deshalb `summen.umlegbar`.
- 2026-10-07, Durchsicht: **Nicht ohne Karte.** Solange der Fragebogen nicht
  am Blatt gemessen ist (erster offener Punkt), gilt eine Rechnung mit
  Abschnitten nicht als durchweg klar (ADR 0306), wenn an einer Zeile ein
  Schlüssel aus dem Abschnitt vorgeschlagen ist oder einer der beiden
  Prüfwerte nicht aufgeht. Sie geht dann nicht ohne Karte (ADR 0315); der
  Server führt dafür in `unklar` die Schlüssel `position.n.umlageschluessel`,
  `summe.umlegbar` und `summe.gesamt`. Ohne diese Sperre schriebe die
  Übernahme ohne Karte einen Schlüssel, den kein Mensch gesehen hat, als vom
  Vermieter gewählt.
- 2026-10-07, Durchsicht: **Was zu Punkt 7 genau schweigt.** Die
  Beanstandung `nicht_umlagefaehig_verteilt` (`beanstande()`, gerufen aus
  `lib/server/eigene-abrechnung.ts`) schweigt für beide neuen Kostenarten.
  Das Hindernis gleichen Namens in der Abrechnung (`lib/server/abrechnung.ts`)
  hält dagegen weiter an, wenn eine von beiden verteilt wird, und warnt; die
  Grundlage trägt dort den Status `ungeprueft`.
- 2026-10-07, Durchsicht: **Verweise berichtigt.** Wo diese Entscheidung
  „ADR 0280, Punkt 3“ und „ADR 0280, Punkt 5“ sagt, sind Punkt 3 und Punkt 5
  von ADR 0254 gemeint, die ADR 0280 mitführt. ADR 0254 und ADR 0280 tragen
  dazu je eine Folgezeile.

## Offene Punkte

- 2026-10-07: **Gemessen ist der neue Fragebogen noch nicht.** Ob das Modell
  Abschnitt, Umlegbarkeit und Zwischensummen am Blatt des Testlaufs richtig
  liest, zeigt erst ein Lauf mit Zugang zum Modell, wie bei ADR 0261.
- 2026-10-07: **Eine Zeile eines nicht umlegbaren Abschnitts, die die
  Wortliste nicht kennt**, bleibt ohne Kostenart, und ohne Kostenart lässt
  sich die Rechnung nicht bestätigen. Dann muss der Vermieter die Zeile doch
  öffnen. Ob eine solche Zeile ohne Kostenart bestätigt werden darf, ist nicht
  entschieden.
- 2026-10-07: **Widerspricht die bestätigte Praxis oder die alte Abrechnung
  dem Blatt**, etwa eine Kostenart, die das Haus bisher umgelegt hat, unter
  „Sonstige Kosten“: die Vorbelegung trägt den Vorschlag des Blattes, die
  Vorlage aus Praxis und alter Abrechnung kommt wie bisher daneben. Welcher
  Vorschlag auf der Seite gilt, ist nicht entschieden.
- 2026-10-07: **Ein Blatt, das nur „nicht umlagefähig“ sagt**, ohne einen
  Abschnitt umlegbar zu nennen, bekommt nach Punkt 3 keinen Vorschlag. Ob die
  ausdrückliche Verneinung allein genügen soll, ist nicht entschieden.
- 2026-10-07: **Die Prüfregel für die beiden neuen Kostenarten** wird scharf,
  sobald ihre Fachaussage in `docs/fachwissen/umlage.md` belegt ist. Dann
  fallen sie aus der Ausnahme heraus.
