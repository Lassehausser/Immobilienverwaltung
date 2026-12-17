---
id: 0486
titel: Versicherungen stehen als zwei Sammelarten in der Auswahl, umlegbar und nicht umlegbar; die Nutzerwechselgebühr ist eine eigene Kostenart, die der Vermieter trägt; der E-Check ist ein Suchwort der sonstigen Betriebskosten, und die Schornsteinreinigung heißt Schornsteinfegerarbeiten
status: entschieden
datum: 2026-11-11
bereich: fachlogik
betrifft:
  - supabase/migrations/0156_kostenart_versicherungen_nutzerwechsel.sql
  - lib/katalog.ts
  - lib/beleg/zuordnung-worte.json
  - lib/kostenart-suchwoerter.json
  - lib/ausgang/betriebskostenabrechnung.ts
  - lib/server/pruefung.ts
  - lib/belegvorbelegung.ts
  - components/kostenartwahl.tsx
  - docs/fachwissen/umlage.md
grundlage:
  - "§ 2 Nr. 13 BetrKV"
  - "§ 2 Nr. 17 BetrKV"
  - "§ 1 Abs. 1 BetrKV"
  - "§ 1 Abs. 2 Nr. 1 BetrKV"
  - "BGH, Urteil vom 14.11.2007 – VIII ZR 19/07"
  - "BGH VIII ZR 38/17"
verwandt: [0015, 0189, 0214, 0240, 0476, 0482, 0484]
ersetzt: 0189
geprueft: nein
---

## Kontext

Testlauf „Objekt anlegen“ vom 2026-11-10 (Issues #1644 und #1642). Im Stapel
lagen Beitragsrechnungen für Wohngebäude, Haus- und Grundbesitzerhaftpflicht
und zwei Elektronikversicherungen einer Solaranlage. Dreimal blieb die
Kostenart leer, obwohl „Haftpfl.“ auf dem Blatt stand. Für die
Elektronikversicherung gab es keine Art; der Vermieter griff zu „Gesammelte
Versicherungen“, die eine Rückfrage verlangt. Eine Recherche fand 24
Versicherungsarten rund um vermietete Häuser und schlug zwölf Kostenarten vor.

Lasse, Notiz 22: „12 neue kostenarten dem nutzer zuzumuten ist zu viel besser
wenn man sie bündeln kann. in z.b. umlagefähig nicht umlagefähig und das vom
system erkannt wird auch wenn man die art der versicherung oder ihre synonyme
eintippt“.

Dazu: ein Elektromeister berechnete sechs E-Checks, und der Katalog hatte
keine passende Art; die Bezeichnung „Schornsteinreinigung“ las sich wie eine
einzelne Leistung (Notiz 33); und die Dienstleistungsrechnung eines
Messdienstes führte eine Nutzerwechselgebühr über 214,19 Euro und 10,71 Euro
für die Verarbeitung von Zwischenwerten, für die es keine Kostenart gab.

Entschieden hat Lasse am 2026-11-10: zwei Sammelarten, die bisherigen
Versicherungsarten und die gesammelte werden nicht mehr angeboten, im Brief an
den Mieter eine Zeile „Versicherungen“; der E-Check ohne eigene Kostenart, als
Suchwort bei den sonstigen Betriebskosten, umlegbar nur mit Nennung im
Mietvertrag; „Schornsteinfegerarbeiten“; die Nutzerwechselgebühr trägt der
Vermieter, auch wenn der Vertrag sie nennt. Am 2026-11-11: alte Einträge
dürfen umbenannt oder umgehängt werden, der einfachste Weg gilt, weil im
System nur getestet wird; die Nutzerwechselgebühr wird eine eigene Kostenart;
„Versicherung“ allein auf einer Hausgeldabrechnung ist umlegbar ohne
„prüfen“; der Erklärsatz der sonstigen Betriebskosten wird neu gefasst, ohne
Beispiel.

## Entscheidung

1. **Zwei Sammelarten für Versicherungen** kommen in den Katalog:
   - `versicherung_umlegbar`, „Versicherung umlegbar“, § 2 Nr. 13 BetrKV,
     umlagefähig, nach Wohnfläche. Gemeint sind die Sach- und
     Haftpflichtversicherungen, die das Haus, seine Bewohner und Besucher
     schützen: Wohngebäude mit Feuer, Leitungswasser, Sturm und Hagel,
     Elementar, Glas, Haus- und Grundbesitzer-, Gewässerschaden-, Öltank- und
     Aufzugshaftpflicht, Hausschwamm, und der Mietausfall als Teil der
     Gebäudepolice.
   - `versicherung_nicht_umlegbar`, „Versicherung nicht umlegbar“, nicht
     umlagefähig. Gemeint sind Policen, die vor allem das Vermögen des
     Vermieters schützen: eigenständige Mietausfall- und
     Mietnomadenversicherung, Vermieter- und Eigentümerrechtsschutz,
     Reparatur- und Garantieversicherung, Photovoltaik-, Solar- und
     Elektronikversicherung der Solaranlage, Bauherrenhaftpflicht,
     Bauleistung, Feuer-Rohbau, Hausrat des Vermieters.

2. **Die bisherigen Versicherungsarten werden nicht mehr angeboten.**
   „Sachversicherung Gebäude“, „Feuerversicherung“,
   „Haftpflichtversicherung“ und „Gesammelte Versicherungen“ bleiben im
   Katalog, damit abgelegte Positionen, Abrechnungen und die Rechentests
   weiter stimmen, stehen aber nicht mehr in der Auswahl, und kein Wort der
   Wortliste führt mehr zu ihnen. Die Lückenprüfung (ADR 0189, Punkt 3)
   erwartet nur Arten, die angeboten werden. Was mit ihnen abgelegt ist,
   bleibt unverändert; umgehängt wird nichts, weil es nicht nötig ist.

3. **Die Wörter.** Die Versicherungsarten und ihre Abkürzungen stehen als
   Wörter bei ihrer Sammelart, am Blatt und beim Tippen („Haftpflicht“,
   „Haftpfl.“, „Wohngebäude“, „VGB“, „Mietausfall“, „Rechtsschutz“, …). Am
   Blatt zählt „Haftpflicht“ nur mit Haus, Gebäude, Grundbesitz, Gewässer,
   Öltank oder Aufzug, weil die private Haftpflicht des Vermieters nicht
   umlegbar ist; beim Tippen darf das kurze Wort treffen (ADR 0214). Eine
   Elektronikversicherung ohne Hinweis auf die Solaranlage ist nicht
   umlegbar, aber mit „prüfen“, weil eine Elektronikversicherung der
   Haustechnik allen Mietern dienen kann. Umstrittene Arten (Terror,
   Vandalismus, Technikversicherung des Aufzugs, Schutzbrief) bekommen kein
   Wort; der Vermieter wählt.

4. **„Versicherung“ allein**, ohne Art: auf einer Hausgeldabrechnung ist das
   „Versicherung umlegbar“ ohne „prüfen“ (Lasse, 2026-11-11). Auf jedem
   anderen Dokument ist es derselbe Vorschlag mit „prüfen“ und dem Satz, dass
   eine Rechtsschutzversicherung nicht umgelegt wird. Das ersetzt ADR 0189:
   die Sammelzeile einer Hausgeldabrechnung fragt nicht mehr nach.

5. **Im Brief an den Mieter** heißt „Versicherung umlegbar“ „Versicherungen“
   (`BRIEFNAME`). Neu gelesene Rechnungen für Gebäude und Haftpflicht stehen
   dort als eine Zeile.

6. **Die Nutzerwechselgebühr** ist eine eigene Kostenart,
   `nutzerwechselgebuehr`, „Nutzerwechselgebühr“, nicht umlagefähig, mit
   § 1 Abs. 2 Nr. 1 BetrKV und BGH VIII ZR 19/07 als Grundlage. Dazu gehören
   der Nutzerwechsel und die Verarbeitung von Zwischenwerten auf der Rechnung
   eines Messdienstes. Der Vermieter trägt sie, auch wenn der Mietvertrag sie
   nennt; sie erscheint nie in einer Abrechnung. Ob er sie vom ausziehenden
   Mieter verlangen kann, ist eine Frage an den einzelnen Vertrag und keine
   der Umlage.

7. **Der E-Check** bekommt keine eigene Kostenart. „E-Check“ und „Überprüfung
   der Elektroinstallation“ sind Wörter der sonstigen Betriebskosten. Ihr
   Erklärsatz lautet: „Sonstige Betriebskosten lassen sich nur umlegen, wenn
   der Mietvertrag sie einzeln nennt. Steht nur eine Summe ohne Aufschlüsselung
   da, ist keine Umlage möglich.“

8. **„Schornsteinreinigung“ heißt „Schornsteinfegerarbeiten“.** Der Code
   `schornsteinfeger` bleibt (ADR 0015).

Die Rechtsgrundlagen sind recherchiert und nicht anwaltlich geprüft.

## Begründung

Der Vermieter unterscheidet bei einer Versicherung vor allem eines: darf ich
sie umlegen oder nicht. Welche Police es genau ist, steht auf dem Blatt und
bleibt im Dokument; im Katalog braucht er die Antwort, nicht die Sorte. Zwei
Arten mit allen Sorten als Suchwort sind kürzer als vier fast gleiche und
finden trotzdem jede Police.

Die alten Arten aus dem Katalog zu löschen hätte geheißen, jede Tabelle mit
einem Verweis auf sie umzuhängen und die festen Rechentests, die sie als Daten
führen, zu ändern. Sie nicht mehr anzubieten reicht für das Ziel.

Auf der Hausgeldabrechnung meint „Versicherung“ fast immer die Sach- und
Haftpflichtversicherung der Gemeinschaft. Eine Rückfrage an jeder Abrechnung
kostet mehr, als sie in den wenigen Fällen mit Rechtsschutzanteil bringt
(Lasse). Auf einer Beitragsrechnung eines Versicherers ist das Wort ohne Art
dagegen ein Zeichen, dass die Sorte nicht gelesen ist.

Die Nutzerwechselgebühr ist nach BGH VIII ZR 19/07 Verwaltungskosten. Eine
eigene Art macht sichtbar, dass sie beim Vermieter bleibt, und verhindert,
dass sie als Messdienst mit allen Mietern abgerechnet wird.

## Verworfene Alternativen

- **Zwölf Versicherungsarten nach der Recherche.** Verworfen von Lasse: zu
  viel für den Vermieter.
- **Die alten Arten umbenennen oder löschen und alles umhängen.** Erlaubt,
  aber nicht nötig. Das Ausblenden ist einfacher und lässt den Bestand stehen.
- **Die Nutzerwechselgebühr als Messdienst mit „nicht umlagefähig“.**
  Verworfen: dieselbe Art stünde einmal umlegbar und einmal nicht da.
- **Eine eigene Kostenart „E-Check“.** Verworfen von Lasse: kommt kaum vor,
  der Katalog ist schon fein genug.
- **„Versicherung“ allein auf der Hausgeldabrechnung mit Rückfrage**, wie ADR
  0189. Verworfen von Lasse am 2026-11-11.

## Folgen

- 2026-11-11: Migration 0156 legt die drei neuen Arten an, benennt den
  Schornsteinfeger um und setzt den Erklärsatz der sonstigen
  Betriebskosten; `lib/katalog.ts` spiegelt sie. Keine neue Tabelle.
- 2026-11-11: Die Auswahl der Oberfläche blendet die alten
  Versicherungsarten aus. Das ist eine Zeile in Nicos Bereich, gebaut im
  Auftrag von Lasse; Nico sieht durch.
- 2026-11-11: Der Testfall Abrechnung Grünleswiesen 2025/26 führt neu
  gelesene Versicherungen als eine Zeile „Versicherungen“ (Lasse,
  2026-11-11); was dort schon abgelegt ist, behält die alten Arten.
- 2026-11-11: Die Entscheidung kommt als eigene Einreichung vor dem Code, wie
  ADR 0482.
- 2026-11-11: Präzisierung von Punkt 3 (Lasse, beim Bau): „Haftpflicht“,
  „Haftpflichtversicherung“, „haftpflichtvers.“ und „Versicherung
  Haftpflicht“ ohne Haus, Gebäude, Grundbesitz, Gewässer, Öltank oder Aufzug
  verhalten sich wie „Versicherung“ allein nach Punkt 4: auf der
  Hausgeldabrechnung „Versicherung umlegbar“ ohne „prüfen“, sonst derselbe
  Vorschlag mit „prüfen“ und dem Satz, dass die private Haftpflicht des
  Vermieters nicht umgelegt wird (`kostenart_haftpflicht_ohne_art`).
- 2026-11-11: „erscheint nie in einer Abrechnung“ in Punkt 6 heißt „nie von
  selbst“: vorbelegt ist „nicht umlagefähig“, und das System schlägt nie eine
  Verteilung vor. Verteilt der Vermieter sie ausdrücklich, gilt ADR 0316: die
  Abrechnung hält an (`nicht_umlagefaehig_verteilt`) und warnt, die Grundlage
  steht dort als ungeprüft (`NEIN_UNGEPRUEFT`), und er entscheidet (Lasse,
  2026-11-11). Dasselbe gilt für „Versicherung nicht umlegbar“.

## Offene Punkte

- 2026-11-11: Ob die Elektronikversicherung einer Solaranlage umgelegt werden
  darf, ist nicht entschieden; ein Urteil ist nicht gefunden. Hier gilt sie
  als nicht umlegbar.
- 2026-11-11: Eine Beitragsrechnung mit mehreren Bausteinen wird je Baustein
  zugeordnet, wenn das Blatt die Bausteine mit Betrag nennt; sonst wählt der
  Vermieter. Wie oft das vorkommt, zeigt der nächste Lauf.
