---
id: 0291
titel: Messdienstbeträge stehen je Wohnung oder je Nutzungszeitraum; je Zeitraum gehen sie an den Mieter, der dort wohnte, statt nach Tagen
status: entschieden
datum: 2026-10-05
bereich: datenmodell
betrifft:
  - supabase/migrations/0090_messdienst_je_nutzungszeitraum.sql
  - lib/abrechnung/zeit.ts
  - lib/abrechnung/abrechnung.ts
  - lib/server/abrechnung.ts
  - lib/server/bestaetigen.ts
  - lib/server/belege.ts
  - lib/belegentwurf.ts
  - lib/vertrag.ts
  - lib/mieterzeitraeume.ts
  - lib/server/belegentwurf.ts
grundlage:
  - "§ 9b HeizkostenV (Zwischenablesung bei Nutzerwechsel), laut Zweitquelle"
verwandt: [0008, 0020, 0025, 0026, 0272, 0290]
ersetzt:
geprueft: nein
---

## Kontext

Messdienstbeträge (`externe_abrechnung`) ließen sich nur je **Wohnung**
erfassen: `kostenposition_einheit` trug einen Betrag je Kostenzeile und
Wohnung. Zog im Jahr jemand aus, teilte der Rechenkern diesen Betrag nach
Tagen auf die Mietverhältnisse der Wohnung (`verteileAufZeiten`).

Der Messdienst rechnet nach einer Zwischenablesung aber je Nutzer ab. Zieht
ein Mieter am 30.06. aus und der Messdienst weist 700 Euro für ihn und 300
Euro für den Nachmieter aus, teilte das System die 1.000 Euro der Wohnung
nach Tagen: 495,89 und 504,10 Euro. Die Abrechnung stimmte nicht mit dem
Blatt überein, das der Vermieter beilegt. Im Winter ausgezogene Mieter
zahlten zu wenig, Nachmieter zu viel (Issue #668, aus Nicos Durchsicht vom
2026-10-05).

Lasse am 2026-10-05: Messdienste weisen beim Mieterwechsel getrennte Beträge
je Mieter aus, aber nur, wenn der Vermieter ihnen den Wechsel meldet. Ein
Betrag, den keinem Mieter zuzuordnen ist, etwa für einen Leerstand, trägt der
Vermieter. Dass das System die Beträge selbst aus dem Blatt überträgt statt
sie eintippen zu lassen, kommt später (Issue #685).

## Entscheidung

**Ein Betrag des Messdienstes steht je Wohnung, oder je Wohnung und
Nutzungszeitraum** (`kostenposition_einheit.nutzung_von`, `nutzung_bis`,
Migration 0090). Ohne Zeitraum gilt er für die ganze Wohnung. Mit Zeitraum
steht dieselbe Wohnung mehrmals da, und die Zeiträume einer Wohnung
überschneiden sich nicht. Beide Daten oder keines.

**Je Nutzungszeitraum geht der Betrag ganz an das Mietverhältnis, das diesen
Zeitraum berührt.** Berühren ihn mehrere, wird er unter ihnen nach den
gemeinsamen Tagen geteilt. Berührt ihn keines, stand die Wohnung leer, und der
Vermieter trägt ihn (ADR 0026). Tage innerhalb eines Nutzungszeitraums, an
denen kein Mietverhältnis lief, sind kein Leerstand: der Messdienst hat den
Zeitraum diesem Nutzer schon zugeordnet.

**Ohne Zeitraum bleibt es bei der Teilung nach Tagen**, und die Prüfung der
Abrechnung sagt es mit dem Hinweis `messdienst_nach_tagen`, wenn in der
Wohnung im Zeitraum der Messdienstabrechnung der Mieter gewechselt hat.

## Begründung

**Warum ein Zeitraum und kein Verweis auf das Mietverhältnis.** Der Zeitraum
steht so auf dem Blatt des Messdienstes, der Verweis nicht. Er bleibt
richtig, wenn ein Mietverhältnis neu angelegt oder sein Beginn berichtigt
wird. Ein Verweis fiele dann weg oder zeigte auf das falsche Mietverhältnis,
und der Betrag ginge still auf die Teilung nach Tagen zurück. Dieselbe Wahl
wie bei der eigenen Abrechnung je Nutzungszeitraum (ADR 0272, Migration
0086).

**Warum der ganze Betrag an den Mieter, auch wenn sein Zeitraum über das
Abrechnungsjahr hinausreicht.** Eine Heizperiode vom 01.10.2024 bis
30.09.2025 fällt ganz in die Abrechnung 2025 (ADR 0290). Der Betrag des
Mieters, der bis 30.06.2025 wohnte, gilt für seine ganze Zeit in dieser
Heizperiode. Nach Tagen im Abrechnungsjahr gekürzt, trüge der Vermieter den
Teil von Oktober bis Dezember 2024, den der Mieter verbraucht hat.

**Warum ohne Zeitraum nur ein Hinweis.** Ohne Meldung des Wechsels weist der
Messdienst nur einen Betrag je Wohnung aus. Dann gibt es nichts Besseres als
die Teilung nach Tagen, und ein Hindernis hielte die Abrechnung an, ohne dass
der Vermieter etwas tun könnte.

## Verworfene Alternativen

**Ein Verweis auf das Mietverhältnis (`mietverhaeltnis_id`).** Siehe oben.
Dazu käme die Frage, was beim Löschen eines Mietverhältnisses mit dem Betrag
geschieht: weglöschen verliert Geld, stehenlassen ohne Verweis teilt still
nach Tagen.

**Eine eigene Tabelle für Beträge je Mieter.** Zwei Orte für dieselbe Angabe,
und die Summenprobe gegen die Kostenzeile müsste beide lesen.

**Den Betrag je Zeitraum nur für die Tage im Abrechnungsjahr geben.** Siehe
oben: der Vermieter trüge den Verbrauch des Mieters im Vorjahr.

**Ein Hindernis, wenn bei einem Mieterwechsel nur ein Betrag vorliegt.**
Siehe oben.

## Folgen

`verteileNachNutzung()` im Rechenkern teilt den Anteil einer Wohnung nach den
Beträgen je Nutzungszeitraum; die Kostenzeile trägt sie als
`vorgabe.betraegeJeNutzung`. Ihre Summe muss den Betrag der Wohnung ergeben,
sonst weist der Kern ab. Der Server summiert je Wohnung über alle Zeilen und
reicht die Zeiträume durch.

Hinweg und Rückweg (`BetragJeEinheit` in `lib/vertrag.ts`), der Entwurf der
Rechnungsseite und `GET /api/belege` tragen `nutzung_von` und `nutzung_bis`.
Beim Bestätigen prüft `nutzungsmaengel()` die Zeiträume und sagt, was nicht
stimmt, bevor etwas geschrieben ist.

Die Eingabe je Mieter in der Oberfläche fehlt noch; sie gehört Nico.

2026-10-16: Die Zeiträume je Mieter, auf den Leistungszeitraum einer Position
beschnitten, rechnet `zeitraeumeJeMieter` in `lib/mieterzeitraeume.ts` mit
`zeitraumImRahmen` aus `lib/abrechnung/zeit.ts`. `belegEntwurfLesen` liefert
sie je Position als `mieterzeitraeume`; ändert der Vermieter den
Leistungszeitraum, ruft die Maske dieselbe Funktion über `lib/rechnen.ts`.
Bis dahin schnitt die Rechnungsmaske die Mietverhältnisse selbst zu (#1178,
Punkt 5).

## Offene Punkte

**Ein Mieter, dessen Mietverhältnis vor dem Abrechnungsjahr endete.** Fällt
eine Heizperiode, die er zum Teil bewohnte, ganz in das Folgejahr (ADR 0290),
steht er nicht unter den Mietverhältnissen dieser Abrechnung, und sein Betrag
bleibt beim Vermieter. Ob er nachträglich abgerechnet werden kann, ist eine
Rechtsfrage.

**Rechtlich ungeprüft.** § 9b HeizkostenV ist nur aus einer Zweitquelle
gelesen (Recherche vom 2026-10-05,
`~/Documents/hausverwaltung-testlaeufe/2026-10-05-recherche-leistungsprinzip.md`).

2026-10-05: **Die Oberfläche fasst heute je Wohnung zusammen.** Die
Anbindung (`app/anbindung/http.ts`) und die Belegseite wandeln die Liste der
Beträge je Einheit in einen Eintrag je Wohnung um. Zwei Einträge derselben
Wohnung überschreiben sich dort, und der Nutzungszeitraum entfällt, beim
Lesen wie beim erneuten Speichern. Solange es keine Eingabe je Mieter gibt,
entsteht kein solcher Eintrag; wer ihn über den Server anlegt und die Seite
neu speichert, scheitert laut an der Summenprobe, nicht still. Gehört zu
Nicos Hälfte. Gefunden in der Durchsicht vom 2026-10-05.

