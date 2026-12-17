---
id: 0323
titel: Nennt eine alte Abrechnung die Personenzahl einer Wohnung für ein ganzes Jahr, trägt der Server sie als Stufe ab Beginn dieses Jahres ein, vor der Zahl aus dem Vertrag, mit ihrer Herkunft und nur unter drei Bedingungen
status: ersetzt
datum: 2026-10-07
bereich: fachlogik
betrifft:
  - lib/personen-aus-abrechnung.ts
  - lib/server/personenzahl.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/stammdaten.ts
  - lib/server/reihe.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0098, 0206, 0288, 0300, 0305]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Personenzahl eines Mietverhältnisses steht in Stufen
(`personenzahl_zeitraum`) und kommt heute aus dem Vertrag: die gelesene Zahl
bei Einzug, sonst die Zahl der Mieter (#467). Lasse hat am 2026-09-29 zu #467
entschieden: nennt eine frühere Betriebskostenabrechnung eine andere
Personenzahl, gilt vorrangig deren Zahl, auch wenn sie sich über die Jahre
ändert (#485). ADR 0305 hat das als offenen Punkt stehen lassen; sie regelt
die Summe der Personen im Haus, nicht die Zahl der einzelnen Wohnung.

Die eigene Abrechnung nennt die Zahl der Wohnung in jeder Zeile, die nach
Personen verteilt ist, als Anteil der Bezugsgröße („1,00 Pers.“ von
„8,75 Pers.“). Diese Zahl ist zeitgewichtet: bei unterjähriger Nutzung ist
sie kleiner (ADR 0103, Legende der Objego-Blätter). Gilt die Abrechnung für
das ganze Jahr, ist sie die Personenzahl.

Am 2026-10-07 hat Lasse entschieden, dass die Zahl still eingetragen werden
darf, unter drei Bedingungen, die ihm vorgelegt wurden: die Wohnung ist
eindeutig und im ganzen Jahr lief genau ein Mietverhältnis; für das Jahr gibt
es noch keine erstellte oder verschickte Abrechnung; und am Mietverhältnis ist
sichtbar, woher die Zahl kommt. Personentage werden nicht umgerechnet.

## Entscheidung

Nach dem Übernehmen einer eigenen Abrechnung, mit oder ohne Karte, trägt der
Server die Personenzahl der Wohnung als Stufe ein, wenn alles zugleich gilt:

1. **Eine ganze Zahl für das ganze Jahr.** Jede Zeile der Abrechnung, die nach
   Personen verteilt ist, nennt für die Wohnung dieselbe Zahl, und sie ist
   ganz („1,00 Pers.“, „3 Personen“). Der Nutzungszeitraum ist der ganze
   Abrechnungszeitraum. Eine Zahl mit Nachkommastellen, Personentage oder ein
   kürzerer Nutzungszeitraum geben keine Stufe.
2. **Die Wohnung ist eindeutig, und genau ein Mietverhältnis lief das ganze
   Jahr.** Die Wohnung ist die gewählte, sonst die, die das Blatt nennt
   (`waehleEinheit`, nur wenn eindeutig). Ein Mieterwechsel im Jahr gibt keine
   Stufe.
3. **Das Jahr ist noch nicht abgerechnet.** Gibt es für das Haus eine
   Abrechnung, deren Zeitraum das Jahr berührt, gleich in welchem Zustand,
   wird nichts eingetragen.
4. **Keine Stufe beginnt im Jahr.** Beginnt im Abrechnungszeitraum schon eine
   Stufe (auch am ersten Tag), wird nichts eingetragen: eine Zahl, die jemand
   für einen Tag in diesem Jahr gesetzt hat, wird nicht still übergangen.
   Gilt am ersten Tag schon dieselbe Zahl, gibt es nichts zu tun.

Dann entsteht eine Stufe ab dem ersten Tag des Abrechnungszeitraums mit der
Zahl der Abrechnung. Sie gilt bis zur nächsten Stufe, also auch für die
Jahre danach, bis eine spätere Angabe kommt. Sie vor der Zahl aus dem Vertrag
zu setzen heißt: die Stufe aus dem Vertrag gilt bis zum Tag davor.

Die Stufe trägt ihre Herkunft, den Beleg der Abrechnung, und die Oberfläche
nennt ihn („aus Ihrer Abrechnung 2024“). Beim Speichern des Mietverhältnisses
bleibt die Herkunft an einer unveränderten Stufe erhalten. Jede eingetragene
Stufe steht im Protokoll.

Rechnen tut nur der Code: aus „1,00 Pers.“ werden 100 Hundertstel, gelesen
wie jede andere Zahl vom Blatt; kein Modell teilt oder rundet (AGENTS.md
Regel 3).

## Begründung

**Warum still.** Lasse, 2026-10-07: „Sie kann ein stiller Eintrag sein.“ Die
Zahl steht auf seinem eigenen Papier, und er hat sie damals selbst
abgerechnet. Eine Frage dazu wäre eine Bestätigung von etwas, das er schon
einmal bestätigt hat.

**Warum die Bedingungen.** Still darf nur heißen, dass er nicht gefragt wird,
nicht dass es falsch werden kann, ohne dass es jemand sieht. Die zweite
Bedingung verhindert, dass die Zahl beim falschen Mieter landet; die dritte,
dass sich eine schon gerechnete Abrechnung nachträglich ändert; die vierte,
dass eine Zahl, die der Vermieter selbst gesetzt hat, still übergangen wird.
Die Herkunft an der Stufe macht den Eintrag sichtbar und zurücknehmbar.

**Warum nur ganze Jahre und ganze Zahlen.** Die Zahl auf dem Blatt ist
zeitgewichtet. Für ein ganzes Jahr und eine ganze Zahl ist sie die
Personenzahl. Sonst wäre sie umzurechnen, und dieselbe Rechnung hat ADR 0305
für die Personen im Haus als zu unsicher für einen Vorschlag verworfen.

## Verworfene Alternativen

- **Ein Vorschlag mit Knopf, wie bei den Miteigentumsanteilen (ADR 0300).**
  So vorgeschlagen; Lasse hat den stillen Eintrag gewählt.
- **Personentage umrechnen.** Siehe Begründung und ADR 0305.
- **Eine bestehende Stufe im Jahr überschreiben.** „Vorrangig“ heißt vor der
  Zahl aus dem Vertrag, die ab Mietbeginn gilt; nicht vor einer Zahl, die für
  dieses Jahr jemand eigens gesetzt hat.
- **Die Herkunft beim Laden erraten** (eine Stufe am ersten Tag einer
  Abrechnung mit derselben Zahl). Fiele mit einer Zahl zusammen, die der
  Vermieter selbst gesetzt hat.

## Folgen

- Migration: `personenzahl_zeitraum` bekommt eine Spalte für den Beleg, aus
  dem die Stufe stammt (leer: Vertrag oder von Hand).
- Beim Speichern gleicht `gleicheAb` die Stufen ab (ADR 0191): eine Stufe mit
  demselben Beginn bleibt dieselbe Zeile und behält ihre Herkunft. Ändert sich
  ihre Zahl, fällt die Herkunft weg, denn dann stammt die Zahl nicht mehr aus
  der Abrechnung.
- Die Oberfläche (Nico) zeigt die Herkunft an der Stufe.
- Die Summe der Personen im Haus (ADR 0305) zählt die neue Stufe mit, sobald
  das Mietverhältnis geprüft ist.
- 2026-10-07, aus der Durchsicht des Codes: Bedingung 3 gilt für das Jahr
  **und jedes spätere**. Die neue Stufe gilt offen bis zur nächsten; eine
  schon entworfene oder verschickte Abrechnung eines späteren Jahres hätte
  sich sonst durch eine nachgereichte ältere Abrechnung geändert, und das ist
  genau, was die Bedingung verhindern soll.
- 2026-10-10: Ersetzt durch ADR 0338 (Issue #915). Eine alte Abrechnung
  belegt die Personenzahl jetzt für genau ihren Nutzungszeitraum, auch mit
  Nachkommastellen und für einen Teil des Jahres, und die Stufe gilt nicht
  mehr für die Jahre danach.

## Offene Punkte

- Ob die Personenzahl aus einer Messdienstabrechnung denselben Weg geht.
  Nicht Teil dieser Entscheidung.
- Ob Objego-Abrechnungen die Personenzahl im Kopf („Ihre Personen“) direkt
  nennen und der Fragebogen sie lesen soll. Der Fragebogen der eigenen
  Abrechnung wird gerade an anderer Stelle geändert (#685); diese
  Entscheidung kommt ohne ihn aus.
- Wird die Übernahme einer Abrechnung zurückgenommen oder einer anderen
  Wohnung zugeordnet, bleibt eine aus ihr eingetragene Stufe stehen. Die
  Herkunft macht sie sichtbar; zurückgenommen wird sie heute von Hand.
