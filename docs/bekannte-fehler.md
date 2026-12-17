# Bekannte Fehler in der Rechnung

Fünf Fehler, die bei Projektende bekannt und nicht behoben waren. Alle Beispiele
sind erfunden. Wer Bausteine aus `lib/abrechnung/` oder `lib/server/`
übernimmt, sollte diese Stellen zuerst beheben.

## 1. Personenschlüssel innerhalb einer Wohnung

**Was passiert.** Wird nach Personen umgelegt, bekommt jede Wohnung ihren Anteil
richtig nach Personentagen. Wechselt in der Wohnung aber der Mieter oder steht
sie zeitweise leer, teilt der Code diesen Anteil nach Tagen auf die
Mietverhältnisse. Ändert sich dabei die Personenzahl, stimmt das Ergebnis nicht.

**Beispiel.** Auf eine Wohnung entfallen 600,00 €. Vom 01.01. bis 30.06. wohnt
dort eine Person (181 Tage), ab 01.07. eine Familie mit fünf Personen (184
Tage).

| | Soll nach Personentagen | Ist nach Tagen |
|---|---:|---:|
| Vormieter (181 Personentage) | 98,63 € | 297,53 € |
| Nachmieter (920 Personentage) | 501,36 € | 302,46 € |

**Stelle.** `lib/abrechnung/abrechnung.ts`, Aufruf
`verteileAufZeiten(anteilWohnungCent, zeitraum, zeiten)`. Die Funktion in
`lib/abrechnung/zeit.ts` teilt nach Tagen. Die Gewichte aus `personengewichte`
in derselben Datei kennen die Personentage je Abschnitt bereits.

**Gewollte Regel.** ADR 0026: Für die bewohnte Zeit zählt die tatsächliche
Personenzahl.

**Behebung.** Beim Personenschlüssel innerhalb der Wohnung nach den
Personentagen der Abschnitte teilen, Leerstand weiter beim Vermieter. Dazu
einen Test mit dem Beispiel oben. Kein vorhandener Test deckt den Fall ab.

## 2. Messdienstbeträge bei Mieterwechsel

**Was passiert.** Schreibt der Messdienst bei einem Mieterwechsel je Mieter eine
eigene Abrechnung, sollten die Beträge unverändert beim jeweiligen Mieter
landen. Fehlt am gespeicherten Betrag der Nutzungszeitraum, teilt der Code ihn
nach Tagen auf beide Mietverhältnisse. Der Zeitraum fehlt immer dann, wenn der
Vermieter die Wohnung einer Zeile in der Prüfmaske von Hand gewählt hat.

**Beispiel.** Vormieter 182 Tage, Nachmieter 183 Tage. Der Messdienst weist dem
Nachmieter 200,00 € Heizkosten zu. Soll: Nachmieter 200,00 €, Vormieter 0,00 €.
Ist: Vormieter 99,72 €, Nachmieter 100,27 €.

**Stelle.** `lib/abrechnung/abrechnung.ts`, Kommentar „wird ihr Betrag wie
bisher nach Tagen geteilt“ und die Anwendung von `betraegeJeNutzung`. Die
Prüfmaske `components/rechnungsmaske.tsx` speichert bei der Wahl der Einheit nur
Betrag und Bezeichnung, nicht den Zeitraum der Zeile.

**Gewollte Regel.** ADR 0291: Übernommen wird, was der Messdienst je Nutzer
ausweist. Nach Tagen geteilt wird nur, was niemand zugeteilt hat, etwa
Grundsteuer oder Versicherung.

**Behebung.** Liegt der Leistungszeitraum einer Messdienstposition ganz in einem
Mietverhältnis, geht der Betrag ganz dorthin. Die Prüfmaske gibt den Zeitraum
mit. Als Probe muss die Summe je Mietverhältnis der Summe der
Messdienstabrechnungen entsprechen.

## 3. Doppelt umgelegte Heiznebenkosten

**Was passiert.** Die Heizkostenabrechnung des Messdienstes enthält oft schon
Schornsteinfeger, Heizungswartung oder Legionellenprüfung und verteilt sie auf
die Wohnungen. Lädt der Vermieter dieselbe Rechnung zusätzlich hoch, legt die
Software sie ein zweites Mal um. Nichts warnt.

**Beispiel.** Schornsteinfeger 140,00 € steht in der Heizkostenabrechnung und
wird zusätzlich nach Wohnfläche umgelegt. Die Mieter zahlen ihn zweimal.

**Stelle.** Das Auslesen der Messdienstabrechnung (`lib/beleg/`) liest Gesamtkosten,
Schlüssel und Beträge je Einheit, aber nicht die einzelnen Positionen der
Kostenaufstellung. Die Prüfung auf Doppel vergleicht nur Rechnungen
untereinander.

**Behebung.** Die Positionen der Kostenaufstellung mitlesen. Beim Bestätigen
einer Rechnung mit gleichem Betrag und Datum wie eine dieser Positionen einen
Hinweis zeigen: „steht schon in der Heizkostenabrechnung“.

## 4. Lohnkosten nach § 35a an Positionen ohne Lohn

**Was passiert.** Widersprechen sich die Lohnkosten an den einzelnen Zeilen einer
Rechnung und die Lohnsumme auf dem Blatt, gilt die Summe. Sie wird dann nach dem
Betrag auf alle Positionen verteilt, auch auf solche ohne Lohnanteil. Die Summe
je Kostenart und damit die Bescheinigung für die Mieter bleiben richtig. Falsch
ist die Aufteilung an den Zeilen.

**Beispiel.** Arbeit 200,00 € mit 50,00 € Lohn, Material 50,00 € ohne Lohn,
Lohnsumme auf dem Blatt 55,00 €. Ergebnis: 44,00 € an der Arbeit, 11,00 € am
Material.

**Stelle.** `lib/lohnkosten.ts`, Funktion `ausSumme`.

**Behebung.** Positionen ohne Lohn bekommen aus der Summe nichts, solange eine
andere Zeile Lohn trägt. Oder die Zeilen bleiben und tragen „prüfen“.

## 5. Freigabe gilt nach Änderung weiter

**Was passiert.** Eine freigegebene Abrechnung bleibt freigegeben, solange die
gerechneten Beträge gleich bleiben. Ändert der Vermieter danach etwas, das nur
im Dokument anders aussähe, etwa den Verteilerschlüssel bei gleichem Betrag oder
die Lohnkostenseite, merkt die Software das nicht. Verschickt wird dann ein
Dokument, das nicht mehr dem Stand entspricht.

**Stelle.** `lib/server/schnappschuss.ts`, Funktion `traegt`. Sie vergleicht das
gerechnete Ergebnis, nicht den Inhalt des Dokuments. Die Oberfläche liest die
vorhandenen Felder `gleiches_ergebnis` und `entwurf_abweichend` nicht aus.

**Behebung.** Zusätzlich vergleichen, was das Dokument druckt. Bei einer
Abweichung „Seit der Freigabe geändert“ anzeigen und eine neue Fassung zur
Freigabe anbieten.
