---
id: 0216
titel: Eine klar gelesene eigene Abrechnung wird in der Umlage bestätigt, nicht auf einem eigenen Prüfbildschirm
status: ersetzt
datum: 2026-09-29
bereich: oberflaeche
betrifft:
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/umlage/page.tsx
  - components/abrechnungspruefung.tsx
  - lib/server/eigene-abrechnung.ts
grundlage:
verwandt: [0097, 0098, 0099, 0107, 0173, 0202, 0203]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0203 hat am 2026-09-24 entschieden: Sind alle Pflichtfelder eines gelesenen
Mietvertrags `klar`, entfällt sein Prüfbildschirm, und die Bestätigung zieht an
den Abschluss. Für die eigene Abrechnung — die alte Betriebskostenabrechnung,
die der Vermieter hochlädt — hat sie ausdrücklich offengelassen, ob dieselbe
Regel gilt: ihre Felder sind andere, und aus ihr entsteht die Umlagepraxis und
kein Bestand.

Die eigene Abrechnung durchläuft heute **zwei** Prüfungen hintereinander:

1. den Schritt „Blätter" (ADR 0098): je Blatt eine Karte mit dem Blatt links
   und den gelesenen Werten rechts, darunter „Übernehmen";
2. den Schritt „Umlage" (ADR 0097, 0099, 0107): je Haus die Umlagepraxis, die
   der Server aus den übernommenen Blättern ableitet, und die der Vermieter
   ausdrücklich bestätigt.

Am 2026-09-29 hat der Projektinhaber gefragt, ob klar gelesene Mietverträge und
alte Abrechnungen ihren Prüfbildschirm überspringen. Sein Grund: sonst werde
dasselbe zweimal geprüft, und das will er nicht. Er hat entschieden, dass die
Regel aus ADR 0203 auch für die eigene Abrechnung gilt, und auf Nachfrage, wo
die Bestätigung dann hingehört: in den Schritt „Umlage".

## Entscheidung

**Ist eine eigene Abrechnung durchweg klar gelesen, entfällt ihre Karte im
Schritt „Blätter". Bestätigt wird sie im Schritt „Umlage" desselben Hauses.**

Durchweg klar heißt, ohne Ausnahme und ohne Mehrheitsrechnung (wie ADR 0202):

- die **Pflichtfelder der Karte** — Objekt und Abrechnungszeitraum von und bis —
  sind `klar` gelesen;
- **jede Position** hat eine eindeutige Kostenart, einen eindeutigen
  Umlageschlüssel und einen `klar` gelesenen Betrag. Eine mehrdeutige
  Kostenart oder ein mehrdeutiger Schlüssel ist eine Frage an den Vermieter
  und hält auf.

Jeder andere Zustand zeigt die Karte wie heute, und dort wird auch wie heute
übernommen.

Dafür gilt alles Folgende zusammen; keines davon ist für sich zu haben:

1. **Der Schritt „Umlage" zeigt je Haus die gelesenen Eckdaten** der
   übernommenen Blätter — Zeitraum, Positionen mit Kostenart, Schlüssel und
   Betrag, dazu das Blatt —, mit einem Weg zum Berichtigen.
2. **Seine Bestätigung gilt für beides:** für die Umlagepraxis wie bisher und
   für die gelesenen Werte, aus denen sie abgeleitet ist. Sie ist schon heute
   eine ausdrückliche Nutzerhandlung (ADR 0097) und trägt jetzt zusätzlich, was
   sie bestätigt.
3. **Eine automatische Übernahme wird als solche festgehalten.** Im
   Feldabgleich darf sie nicht wie eine Bestätigung aussehen (ADR 0173), und
   der Beleg darf nicht als vom Vermieter geprüft gelten, bevor er in der
   Umlage bestätigt hat. Wie das abgelegt wird, entscheidet der Kern.

## Begründung

**Eine Prüfung statt zwei, und zwar dort, wo die Werte wirken.** Der Schritt
„Umlage" folgt unmittelbar auf „Blätter", betrifft dasselbe Haus und zeigt, was
aus den Blättern abgeleitet wird. Wer dort bestätigt, bestätigt ohnehin schon
die Folge der gelesenen Werte. Die Werte selbst danebenzustellen, macht aus
zwei Prüfungen eine, ohne dass eine wegfällt, die etwas sieht.

**Nicht am Abschluss, anders als beim Vertrag.** Beim Mietvertrag ist der
Abschluss der erste Ort, an dem die gelesenen Werte wieder auftauchen. Bei der
eigenen Abrechnung ist es der Schritt direkt danach — und der baut schon auf
ihnen auf. Am Abschluss bestätigte der Vermieter Werte, auf denen er eine
Umlagepraxis bereits bestätigt hätte.

**Je Feld und nicht über die Gesamtsicherheit.** Der Vorschlag trägt heute eine
`konfidenz` für das ganze Blatt. Sie kann hoch sein, während ein einzelnes
Pflichtfeld schwach gelesen ist — genau der Fall, in dem die Karte gezeigt
werden muss. ADR 0202 hat dieselbe Frage für den Vertrag so beantwortet, und
der Grund gilt hier unverändert.

**Mehrdeutig ist keine schwache Lesung, sondern eine offene Wahl.** Findet der
Server zu einer Kostenart zwei passende Einträge im Katalog oder zu einem
Schlüssel zwei Deutungen, hat nicht die Maschine schlecht gelesen, sondern das
Blatt lässt es offen. Die Wahl gehört dem Vermieter, und die Karte ist der Ort
dafür.

## Verworfene Alternativen

**Die Bestätigung an den Abschluss, wie in ADR 0203.** Einheitlicher, aber weit
weg vom Haus und nach der Umlage, die schon auf den Werten aufbaut. Vom
Projektinhaber am 2026-09-29 verworfen.

**Den Prüfbildschirm immer zeigen.** Der Stand heute, und genau die doppelte
Prüfung, die der Projektinhaber nicht will.

**Die Gesamtsicherheit `konfidenz` als Schwelle.** Einfacher, weil sie schon
vorliegt, aber sie lässt ein schwaches Pflichtfeld durch, solange der Rest gut
ist.

**Die Umlage-Bestätigung weglassen, wenn schon die Blätter klar sind.** Dann
bliebe überhaupt keine menschliche Prüfung. Die Umlagepraxis ist eine
Entscheidung des Vermieters (ADR 0097) und keine Lesung.

## Folgen

2026-09-29 Der Schritt „Umlage" wird mehr als eine Bestätigung der Praxis: er
ist die letzte Stelle, an der die gelesenen Werte einer eigenen Abrechnung vor
dem Vermieter stehen.

2026-09-29 ADR 0203 bekommt ihren offenen Punkt zur eigenen Abrechnung
abgehakt, mit Verweis hierher.

2026-09-30 Übernommen wird von selbst beim Öffnen des Schritts „Blätter“,
nicht auf Knopfdruck, wie beim Mietvertrag (ADR 0203, Folge vom selben Tag).
Entscheidung des Projektinhabers. Ohne Karte nur ohne gewählte Wohnung; eine
Wohnung wählt nur, wer das Blatt gesehen hat.

2026-10-04 Den Verteilerschlüssel fragt nur noch die Umlagepraxis
(ADR 0268). Ein mehrdeutiger Schlüssel lässt die Karte weiterhin erscheinen,
beantwortet wird er aber erst in der Umlage. Dort lässt sich jetzt auch die
Kostenart jeder Zeile berichtigen.

2026-10-05 Ersetzt durch ADR 0293: Der Verteilerschlüssel wird am Blatt geprüft und mit „Abrechnung übernehmen“ bestätigt; die Einrichtung hat keinen Umlage-Bildschirm mehr.

## Offene Punkte

2026-09-29 Ob der Schritt „Umlage" die gelesenen Eckdaten mehrerer Blätter je
Haus übersichtlich tragen kann, ist nicht gemessen. Ein Haus mit zwei oder drei
Jahren Abrechnungen hat entsprechend viele Blätter.
