---
id: 0433
titel: Was der Mietvertrag zur Umlage vereinbart, steht am Mietverhältnis; eine Kostenart, die er nicht vereinbart, hält die Abrechnung an, bis der Vermieter sagt, ob sie umgelegt wird
status: entschieden
datum: 2026-10-28
bereich: fachlogik
betrifft:
  - supabase/migrations/0147_umlagevereinbarung.sql
  - lib/umlagevereinbarung.ts
  - lib/abrechnung/abrechnung.ts
  - lib/server/abrechnung.ts
  - lib/server/umlagevereinbarung.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/uebernahme.ts
  - lib/vertrag.ts
grundlage:
  - "§ 556 Abs. 1 BGB"
  - "§ 2 BetrKV"
verwandt: [0015, 0026, 0100, 0102, 0288, 0316, 0385]
ersetzt: 0102
geprueft: nein
---

## Kontext

ADR 0102 hat offen gelassen, ob die Tabelle `mietverhaeltnis_kostenart`
gefüllt oder gelöscht wird. Sie steht seit Migration 0001 leer im Schema.
Gemeint war mit ihr: Welche Kostenarten sind für ein Mietverhältnis als
umgelegt vereinbart? Umgelegt werden darf nach `docs/fachwissen/umlage.md` nur,
was im Katalog des § 2 BetrKV steht **und** was der Mietvertrag vereinbart. Die
Software prüft bisher nur das Erste.

Am 2026-10-28 in der Übungsdatenbank gezählt. Gezählt wurden alle gelesenen
Mietverträge, auch die archivierten Testläufe, nach `datei_sha256`
entdoppelt. 36 wurden sauber gelesen (Kaltmiete und Vorauszahlung gelesen):

- 24 verweisen pauschal auf die Betriebskostenverordnung,
- 9 zählen die Kostenarten einzeln auf, im Schnitt 13,
- 3 vereinbaren keine Umlage („einschließlich Nebenkosten“).

16 weitere Lesungen tragen gar nichts, weil das Lesen selbst gescheitert ist.

Lasse am 2026-10-28, auf die Frage, was bei fehlender Vereinbarung geschieht:
„Mein Vorschlag wäre dass wir warnen und dem Vermieter sagen, dass er keine
Kosten umlegen kann bzw. diese kosten nicht und er kann dann sagen trotzdem
umlegen und dann machen wir das.“ Auf den ausgearbeiteten Vorschlag mit vier
Arten der Vereinbarung, der Einzelliste in der vorhandenen Tabelle und der
Warnung beim Erstellen der Abrechnung: „ja“.

Die Einzelheiten unter Punkt 2 bis 6 hat Claude getroffen, auch die
Ausnahme für Heizung und Warmwasser. Gemessen an den zehn Einzellisten der
Übungsdatenbank: In neun fehlte die Heizung, und die vorhandene Wortliste
ordnete die Gesetzessprache der Verträge oft nicht zu.
**Von Claude getroffen, zur Bestätigung durch Lasse.**

## Entscheidung

**Jedes Mietverhältnis führt, wie sein Vertrag die Umlage vereinbart. Eine
Kostenart, die er nicht vereinbart, hält die Abrechnung an. Der Vermieter
sagt je Mietverhältnis und Kostenart „umlegen“ oder „nicht umlegen“. Bei
„nicht umlegen“ trägt der Vermieter den Anteil dieses Mieters, und die Anteile
der anderen bleiben, wie sie sind.**

1. **Vier Arten** an `mietverhaeltnis.umlagevereinbarung`: `pauschal` (Verweis
   auf die Betriebskostenverordnung oder die Anlage 3 zu § 27 II. BV),
   `einzeln` (der Vertrag zählt Kostenarten auf), `keine` (keine Umlage
   vereinbart) und `null` für unbekannt (kein Vertrag gelesen).
2. **Aus dem Mietvertrag** setzt die Übernahme die Art. Verweist ein Eintrag
   der gelesenen `umlagevereinbarung` auf die Verordnung, gilt `pauschal`.
   Sonst gilt `einzeln`, und jeder Eintrag geht über `deuteKostenart`,
   `sammelzeile` und eine eigene kleine Liste für die Gesetzessprache der
   Verträge („Kosten des Personen- oder Lastenaufzugs“) in den Katalog. Nennt
   ein Eintrag mehrere Kostenarten oder ein Wort mit mehreren Lesarten, zählen
   alle als vereinbart. Eine leere Liste gilt als **unbekannt**, nicht als
   `keine`: Ein Lesefehler soll nicht jede Zeile warnen lassen. `keine` setzt
   nur der Vermieter selbst.
3. **Die Einzelliste** steht in `mietverhaeltnis_kostenart`, eine Zeile je
   vereinbarter Kostenart, mit `quelle = 'vertrag'` und dem Wortlaut vom
   Blatt. Ein Eintrag, der keiner Kostenart zugeordnet werden kann, wird nicht
   geraten. Eine genannte Kostenart deckt alles, was der Katalog unter
   derselben Ziffer des § 2 BetrKV führt, außer bei den sonstigen
   Betriebskosten (Nr. 17): dort gilt nur, was genannt ist.
4. **Die Antwort des Vermieters** steht in derselben Tabelle, mit
   `quelle = 'vermieter'` und `umlegen` wahr oder falsch. Eine Zeile je
   Mietverhältnis und Kostenart, wie bisher. Ändert sich die Vereinbarung,
   die Art oder die Einzelliste aus einem neuen Vertrag, entfallen die
   Antworten des Vermieters an diesem Mietverhältnis.
5. **Das Hindernis** `umlage_nicht_vereinbart` steht je Mietverhältnis einmal
   und nennt die Kostenarten. Es entsteht bei `einzeln` und `keine` für jede
   Kostenart einer Zeile im Zeitraum, die an die Mieter verteilt wird und dieses
   Mietverhältnis trifft, ohne dass eine Zeile mit `umlegen` dazu steht. Bei
   `pauschal` und bei unbekannt entsteht keines. Nicht gefragt werden
   Heizung und Warmwasser (§ 2 Nr. 4 bis 6 BetrKV), weil viele Verträge sie
   in einem eigenen Absatz nach der HeizkostenV regeln, und Kostenarten, die
   nie umlagefähig sind, weil ADR 0316 sie schon fragt.
6. **Bei unbekannt** steht einmal je Abrechnung ein Hinweis, der nicht anhält:
   Für diese Mietverhältnisse prüft das System nicht, was vereinbart ist. Nur
   für Mietverhältnisse, deren Vertrag übernommen wurde; eines, das ohne
   Vertrag angelegt ist, nennt der Hinweis nicht.
7. **Im Rechenkern** trägt ein Mietverhältnis eine Liste der Kostenzeilen,
   die es nicht trägt (`nichtUmgelegt`). Sein Anteil daran geht zum
   Vermieter, wie Leerstand nach ADR 0026. Die Zeile steht im Ergebnis des
   Mieters mit 0,00 € und dem Vermerk, dass sie nicht vereinbart ist.

## Begründung

**Die vorhandene Tabelle passt genau zur Einzelliste.** Sie wurde für diesen
Zweck angelegt, und ihre Zugriffsregel steht seit Migration 0059 in der Form
aus ADR 0192. Die Antwort des Vermieters ist dieselbe Aussage über dasselbe
Paar, nur aus einer anderen Quelle. Deshalb steht sie dort und nicht in einer
zweiten Tabelle.

**Anhalten statt still weiterrechnen.** Das Muster ist ADR 0288 und für einen
Ausweg mit Warnung ADR 0316. Eine Abrechnung mit einer nicht vereinbarten
Kostenart geht sonst ohne jedes Zeichen hinaus. Der Ausweg „umlegen“ bleibt,
wie Lasse ihn will.

**Abweichung von ADR 0100.** Dort schweigt eine Prüfregel, solange ihre
Rechtsgrundlage ungeprüft ist, und § 556 Abs. 1 BGB ist ungeprüft. Hier fragt
das System aber nur und behauptet nichts. Die Antwort „umlegen“ ist immer
möglich. Das ist dieselbe Form wie die Sammelposition Versicherung
(ADR 0189). Die Regel `umlage_ohne_vereinbarung` in `lib/umlagepruefung.ts`
bleibt davon unberührt und schweigt weiter.

**Leer heißt unbekannt.** Im Bestand trägt fast jeder sauber gelesene Vertrag
eine Vereinbarung (33 von 36). Eine leere Liste ist darum eher ein
Lesefehler als ein Vertrag ohne Umlage.

**Pauschal warnt nicht.** Ob ein Pauschalverweis die sonstigen
Betriebskosten (§ 2 Nr. 17 BetrKV) deckt, ist eine Rechtsfrage, die hier
niemand geprüft hat. Bis dahin wird nicht gewarnt, statt zu raten.

**Die anderen Mieter zahlen nicht mehr.** Was ein Mieter mangels Vereinbarung
nicht trägt, kann nicht auf die übrigen verteilt werden. Für die gilt ihr
eigener Vertrag, und ihr Anteil ist nach dem Schlüssel bestimmt.

## Verworfene Alternativen

**Die Tabelle löschen und nur die Art führen.** So hatte Claude es am
2026-10-28 zuerst vorgeschlagen. Ohne die Einzelliste gäbe es aber bei
`einzeln` nichts zu prüfen, und genau dort liegt die Lücke.

**Eine eigene Tabelle für die Antworten.** Das wäre eine zweite Stelle für
dieselbe Aussage über dasselbe Paar, mit eigener Zugriffsregel und eigenem
Isolationstest.

**Nur warnen, nicht anhalten.** Ein Hinweis, der nicht anhält, wird
weggeklickt, und die Abrechnung ginge mit der Kostenart hinaus.

**Eine leere Liste als `keine`.** Bei 16 gescheiterten Lesungen im Bestand
hätte das reihenweise falsche Warnungen erzeugt.

**Den Anteil auf die übrigen Mieter verteilen.** Siehe Begründung.

## Folgen

2026-10-28: ADR 0102 steht auf `ersetzt`. Der dort blockierte Schritt aus
ADR 0100 ist frei: `vereinbartJeKostenart` kann aus dieser Tabelle gefüllt
werden. Die Regel bleibt trotzdem stumm, bis § 556 Abs. 1 BGB geprüft ist.

2026-10-28: Setzt der Vermieter die Art auf etwas anderes als `einzeln`,
entfällt mit seinen Antworten auch die Einzelliste aus dem Vertrag: eine Zeile
je Mietverhältnis und Kostenart lässt keine Antwort neben ihr zu. Eine Antwort
auf eine Kostenart der Einzelliste wird abgewiesen.

2026-10-28: Die Anzeige baut Nico: das Hindernis mit den beiden Antworten,
die Art der Vereinbarung am Mietverhältnis zum Ansehen und Ändern, die
Einzelliste auf dem Prüfbildschirm des Mietvertrags (Regel 9). Bis dahin steht
in `app/texte/` ein Platzhalter.

## Offene Punkte

- 2026-10-28: Anwaltlich zu klären: ob ein Pauschalverweis auf die
  Betriebskostenverordnung die sonstigen Betriebskosten (§ 2 Nr. 17 BetrKV)
  deckt, und ob Heizkosten nach der HeizkostenV ohne Vereinbarung umgelegt
  werden dürfen.
- 2026-10-28: Anwaltlich zu klären: ob der Satz zur Antwort „umlegen“ sagen
  muss, dass der Mieter nicht vereinbarte Kosten zurückfordern kann.
- 2026-10-28: Ein Eintrag der Einzelliste, der keiner Kostenart zugeordnet
  wird, geht heute verloren. Ob er auf dem Prüfbildschirm „prüfen“ trägt,
  entscheidet die Anzeige.
- 2026-10-28: Aus der Durchsicht: Die Lohnkosten nach § 35a, die ein
  Messdienst je Wohnung druckt, stehen auch bei „nicht umlegen“ weiter beim
  Mieter. Das betrifft nur Wasser über den Messdienst, denn Heizung und
  Warmwasser werden nicht gefragt.
- 2026-10-28: Aus der Durchsicht: Gefragt wird auch ein Mietverhältnis, das
  an einer Zeile nichts trägt, etwa bei einer Direktzuordnung an mehrere
  Wohnungen oder einem Leistungszeitraum außerhalb des Mietverhältnisses. Das
  ergibt eine Frage zu viel, nie eine falsche Zahl.
