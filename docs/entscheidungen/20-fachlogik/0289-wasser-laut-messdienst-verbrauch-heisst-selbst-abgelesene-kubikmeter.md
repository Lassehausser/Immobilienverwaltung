---
id: 0289
titel: Wasser und Abwasser gehen laut Messdienst; „Verbrauch“ heißt selbst abgelesene Kubikmeter je Wohnung
status: entschieden
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/katalog.ts
  - supabase/migrations/0089_wasser_laut_messdienst.sql
  - lib/schluesselvorlage.ts
  - lib/umlagepraxis.ts
  - lib/server/abrechnung.ts
  - lib/abrechnung/umlage.ts
  - lib/abrechnung/abrechnung.ts
  - lib/abrechnung/zeit.ts
  - lib/server/verbrauchsmengen.ts
  - lib/menge.ts
  - lib/ausgang/angaben.ts
  - supabase/migrations/0092_verbrauchsmenge.sql
grundlage:
  - "§ 556a Abs. 1 S. 2 BGB (erfasster Verbrauch verdrängt jeden anderen Maßstab)"
  - "§ 2 Nr. 2 und Nr. 3 BetrKV"
  - "AG Rheine, 10 C 331/14, 26.01.2015 (Abweichung Hauptzähler über 20 %), laut Zweitquelle"
verwandt: [0020, 0026, 0254, 0280, 0290, 0291]
ersetzt:
geprueft: nein
---

## Kontext

Der Katalog schlug für Wasserversorgung und Entwässerung den Schlüssel
„Verbrauch“ vor. Der Server übergab dem Rechenkern aber nie Mengen, und
eintragen ließen sie sich nirgends: `zaehler` und `zaehlerstand` haben keine
Zugriffsregel (ADR 0007). Wer den Vorschlag übernahm, bekam eine Abrechnung,
die mit „Bei Verteilung nach Verbrauch muessen die abgelesenen Mengen
angegeben sein“ abbrach, und hatte keinen Weg weiter (Issue #671, aus Nicos
Durchsicht vom 2026-10-05).

Lasse am 2026-10-05: „Der Verbrauch wird doch in Euro eingetragen, also
einfach der Preis.“ Und auf den Einwand, dass ein Vermieter mit eigenen
Zwischenzählern Kubikmeter hat und keine Euro: Wasser rechnet in aller Regel
der Messdienst ab.

Recherche vom selben Tag: Heizung und Warmwasser laufen über den Messdienst,
und wo er im Haus ist, rechnet er das Kaltwasser meist mit ab. In Lasses
eigenem Bestand steht „Heizung, Warm- und Kaltwasser lt. Minol“ als eine
Zeile. Für Kaltwasser allein verlangt aber kein Gesetz einen Messdienst; die
HeizkostenV gilt dafür nicht. Ein Haus mit Gastherme je Wohnung hat keinen
Messdienst, und hat es trotzdem Wasserzähler je Wohnung, liest der Vermieter
selbst ab. Dann muss er nach dem erfassten Verbrauch verteilen (§ 556a Abs. 1
S. 2 BGB) und kann es mit diesem System nicht. Wie häufig dieser Fall ist,
war nicht zu messen.

## Entscheidung

**1. Für Wasserversorgung und Entwässerung schlägt der Katalog „laut
Messdienst“ vor** (`externe_abrechnung`), wie bei Heizung und Warmwasser.
Angeboten wird das, wie dort, nur auf einer Messdienstabrechnung mit
Beträgen je Einheit (ADR 0254, Punkt 3). Auf der Rechnung des
Wasserversorgers bietet der Katalog nichts an; der Vermieter wählt.

**2. „Verbrauch“ heißt: selbst abgelesene Kubikmeter je Wohnung**, bei einem
Mieterwechsel mit Zwischenablesung je Mieter. Das System verteilt die
Rechnung im Verhältnis dieser Mengen. Eingetragen werden Mengen, keine
Zählerstände.

**3. Dieselben Kubikmeter gelten für Wasser und Abwasser.** Der Vermieter
trägt sie einmal ein.

**4. Die Menge des Hauptzählers ist freiwillig.** Ist sie eingetragen und
weicht die Summe der Wohnungen um mehr als 20 % davon ab, gibt die Prüfung
der Abrechnung einen Hinweis. Kein Hindernis: verteilt wird die ganze
Rechnung im Verhältnis der Wohnungen.

**5. Die Grundgebühr des Versorgers geht mit in die Verteilung nach
Verbrauch.** Wer sie anders verteilen will, legt sie als eigene Kostenzeile
mit eigenem Schlüssel an.

**6. Fehlt bei einem Mieterwechsel die Zwischenablesung, wird die Menge der
Wohnung nach Tagen auf die Mieter aufgeteilt.** Die Prüfung der Abrechnung
sagt es mit dem Hinweis „Aufgeteilt nach Tagen“.

**7. Fehlen bei „Verbrauch“ die Mengen, hält die Abrechnung an und nennt die
Kostenzeile**, wie bei Messdienstbeträgen ohne Beträge
(`externe_ohne_betraege`). Der Rechenkern bekommt so eine Zeile nie.

## Begründung

**Warum der Messdienst der Vorschlag ist.** Er ist der Normalfall, auch in
Lasses Bestand, und seine Beträge lassen sich heute schon eintragen, seit
ADR 0291 auch je Mieter. Ein Vorschlag, der in eine Sackgasse führt, ist
schlechter als keiner.

**Warum „Verbrauch“ trotzdem bleibt, mit Kubikmetern.** Ohne ihn kann ein
Vermieter mit Gastherme und Wasserzählern nicht richtig abrechnen, und das
Gesetz verlangt von ihm genau diesen Maßstab. Euro je Wohnung hätte er nicht:
er müsste Grundgebühr, Leerstand und Mieterwechsel selbst ausrechnen, und das
ist die Arbeit, die das System ihm abnehmen soll.

**Warum Mengen und keine Zählerstände.** Dieselbe Eingabe wie beim
Messdienst, nur in Kubikmetern. Zählerstände brauchten eine eigene
Zählerverwaltung samt Zählerwechsel und Eichfrist.

**Warum Wasser und Abwasser eine Menge teilen.** Die Abwassergebühr hängt an
der Frischwassermenge; zweimal dieselben Zahlen einzutippen lädt zu
Tippfehlern ein, die sich zwischen beiden Zeilen widersprechen.

**Warum die 20 % nur ein Hinweis sind.** Die Grenze stammt aus einem
einzelnen Urteil eines Amtsgerichts, gelesen aus einer Zweitquelle. Sie
taugt als Warnung, nicht als Regel, nach der das System Geld vom Mieter zum
Vermieter verschiebt.

## Verworfene Alternativen

**„Verbrauch“ als zweiter Name für die Euro-Eingabe des Messdienstes.** War
der erste Vorschlag (Weg a in Issue #671), und Lasse hatte zugestimmt, das
Wort verschwinden zu lassen. Mit Punkt 2 bekommt es eine eigene Bedeutung.
Hätte es bis dahin Euro bedeutet, hätte sich ein Eintrag aus der
Zwischenzeit später in Kubikmeter verwandelt, ohne dass jemand ihn anfasst.

**„Verbrauch“ ganz streichen.** Siehe Begründung.

**Zählerstände über `zaehler` und `zaehlerstand`.** Siehe Begründung.

**Die Differenz zum Hauptzähler über 20 % beim Vermieter lassen.** Rechnet
mit einer Rechtsregel, die nicht geprüft ist.

## Folgen

Der Katalog (`lib/katalog.ts`) schlägt für `wasserversorgung` und
`entwaesserung` `externe_abrechnung` vor, der Systemkatalog in der Datenbank
ebenso (Migration 0089, nur Daten). Eine Sammelzeile „Heizung, Warm-
und Kaltwasser“ bekommt damit einen gemeinsamen Vorschlag statt keinen.

Die Erfassung der Mengen (Punkte 2 bis 7) ist eine eigene Einreichung mit
eigener Migration. Bis sie auf `main` liegt, endet eine Abrechnung mit
„Verbrauch“ weiter mit der Meldung des Rechenkerns.

Auswahl und Text in der Oberfläche gehören Nico.

2026-10-05: **Die Erfassung der Mengen (Punkte 2 bis 7) ist gebaut.** Die
Mengen stehen in `verbrauchsmenge` (Migration 0092), **je Haus und
Abrechnungsjahr, nicht je Rechnung**: so gelten sie für Wasser und Abwasser
auch dann, wenn die Gemeinde das Abwasser mit einem eigenen Bescheid
abrechnet (Punkt 3). Gespeichert in Litern, eingegeben und angezeigt in
Kubikmetern (`lib/menge.ts`). Eingetragen über `PUT
/api/objekte/[id]/verbrauchsmengen/[jahr]`, das den ganzen Stand des Jahres
ersetzt. `ladeUndRechne` übergibt `verbrauchJeEinheit` und, bei
Zwischenablesung, `verbrauchJeNutzung`; der Kern teilt den Anteil der Wohnung
dann im Verhältnis der Mengen auf die Nutzungszeiträume
(`betraegeNachMengen`) und von dort wie die Beträge des Messdienstes.
Hindernis `verbrauch_ohne_mengen` für jede Einheit ohne Menge, und für eine
Einheit je Nutzungszeitraum, wenn ein Mieter im Zeitraum keine Menge hat: er
trüge sonst still nichts. Hinweise `verbrauch_nach_tagen` und
`hauptzaehler_abweichung`. Das Dokument an den Mieter nennt die Bezugsgröße
in Kubikmetern, nach einer Zwischenablesung die Menge des Mieters und keine
Tage (`nachZwischenablesung`). Die Eingabemaske gehört Nico.

## Offene Punkte

**Rechtlich ungeprüft.** Die 20-%-Grenze ist nur aus einer Zweitquelle
gelesen. Ob Fixkosten bei erheblichem Leerstand noch über den Verbrauch
gehen dürfen, steht in `docs/fachwissen/verteilerschluessel.md` als
`sekundaer`.
