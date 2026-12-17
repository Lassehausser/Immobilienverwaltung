---
id: 0394
titel: Wird ein Absender in der Liste bekannter Namen nachträglich „jemand anderes“, gehen seine offenen Abrechnungen sofort ins Archiv, und wird er es wieder nicht, fragt die Software, ob sie zurückkommen; die Antwort „Ab Briefdatum“ gibt es auch auf der Belegseite
status: entschieden
datum: 2026-10-18
bereich: produkt
betrifft:
  - lib/server/hinweisantworten.ts
  - lib/server/eigene-abrechnung.ts
  - app/api/bekannte-namen/[id]/route.ts
  - app/api/bekannte-namen/[id]/zurueckholen/route.ts
  - lib/server/mietanpassung.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0227, 0236, 0389, 0391, 0392]
ersetzt:
geprueft: entfaellt
---

## Kontext

Zwei Nachträge zu Bündel C vom 2026-10-16, beide aus dem Bau von ADR 0389
bis 0392.

**Der Absender, der später fremd wird.** ADR 0389, Punkt 7, und ADR 0391,
Punkt 1: ist der Absender einer eigenen Abrechnung als „jemand anderes“
bekannt, geht sie ins Archiv. Gebaut ist das an zwei Stellen: an der Antwort
auf die Absenderfrage (`beantworteHinweis`, lib/server/hinweisantworten.ts),
die diese und alle anderen offenen Abrechnungen desselben Absenders ablegt,
und nach dem Lesen einer neuen Abrechnung. Der Vermieter kann die Rolle eines
Namens aber auch später in der Liste ändern (ADR 0389, Punkt 3,
`PUT /api/bekannte-namen/[id]`). Setzt er sie dort auf „jemand anderes“,
bleiben schon hochgeladene, noch offene Abrechnungen dieses Absenders in der
Liste stehen, bis eine neue gelesen wird. Lasse am 2026-10-18 (Frage 40): ja,
sie gehen in dem Moment ins Archiv.

Umgekehrt bleibt heute im Archiv, was wegen dieses Absenders dort liegt, wenn
der Vermieter ihm später wieder eine eigene Rolle gibt: der Vermerk steht am
Dokument, nicht an der Liste, und zurück kommt jede Abrechnung nur einzeln
über das Archiv. Lasse am 2026-10-18: dann soll ein Fenster fragen, etwa „Im
Archiv liegen 23 Dokumente dieses Absenders. Zurückholen, damit sie im System
berücksichtigt werden?“, mit Bestätigen oder Ablehnen.

**„Ab Briefdatum“ nur in der Einrichtung.** ADR 0392, Punkt 7, gibt auf die
Frage „Seit wann?“ einer Bestätigung ohne Stichtag die dritte Antwort „Ab
Briefdatum“ (Lasses Antwort 37). Gebaut ist sie nur auf dem Weg, auf dem ein
Schreiben mit dem Mietvertrag übernommen wird
(lib/server/vertragsanpassungen.ts). Die Belegseite, auf der ein Schreiben
im laufenden Betrieb einem Mietverhältnis zugeordnet wird
(`anpassungsvorschlag` und `wendeAnpassungAn`, lib/server/mietanpassung.ts),
stellt dieselbe Frage, kennt die Antwort aber nicht: dort muss der Vermieter
ein Datum angeben. Lasse am 2026-10-18: ja, dieselbe Antwort auch dort.

## Entscheidung

**1. Setzt der Vermieter einen Namen in der Liste bekannter Namen auf
„jemand anderes“, gehen die offenen eigenen Abrechnungen dieses Absenders im
selben Schritt ins Archiv**, genau so wie bei der ersten Antwort auf die
Absenderfrage: derselbe Weg ins Archiv (ADR 0391), dieselben Bedingungen.
Offen heißt: nicht übernommen, nicht im Archiv und nicht vom Vermieter
zurückgeholt. Der Absender muss den gleichen Schlüssel tragen; ein nur
ähnlicher Name genügt nicht (ADR 0389, Punkt 2). Eine übernommene Abrechnung
bleibt, wo sie ist. Die Software ordnet weiterhin nichts von selbst ein: der
Anlass ist die Rolle, die der Vermieter gesetzt hat.

**2. Bekommt ein Name, der „jemand anderes“ war, wieder eine eigene Rolle,
fragt die Software, ob die Abrechnungen dieses Absenders aus dem Archiv
zurückkommen**, mit ihrer Anzahl. Still zurückgeholt wird nichts.

- **Zurückholen** holt genau die Abrechnungen zurück, die wegen dieses
  Absenders im Archiv liegen, gleich ob sie bei der ersten Antwort oder beim
  Rollenwechsel dorthin gingen. Nicht, was aus einem anderen Grund dort
  liegt, etwa nach der Antwort „keines“ auf die Frage nach dem Objekt.
- Zurückgeholte stehen wieder da wie vor dem Archiv: als offene Abrechnung,
  zu prüfen und zu übernehmen. Ein Haus bekommen sie wie jede offene
  Abrechnung über ihre Anschrift (ADR 0391, Punkt 5).
- **Im Archiv lassen** ändert nichts, und dieselbe Frage kommt nicht wieder.
  Gefragt wird nur beim Wechsel weg von „jemand anderes“.

**3. Die Antwort „Ab Briefdatum“ gibt es auch auf der Belegseite**, mit
denselben Regeln wie in der Einrichtung (ADR 0392, Punkt 7): nur auf „Seit
wann?“, also nur bei einer Bestätigung, und nur mit gelesenem Briefdatum; nie
auf „Ab wann?“. Die Stufe steht dann am Briefdatum, und an ihr der früheste
mögliche Beginn in der Form aus ADR 0236.

## Begründung

**Sofort ins Archiv**, weil die Rolle für den Namen gilt und nicht für das
Dokument, an dem sie zuerst gesetzt wurde (ADR 0389, Punkt 2). Wer die Rolle
in der Liste ändert, gibt dieselbe Antwort wie im Fenster; sie soll dieselbe
Wirkung haben, sonst hinge das Ergebnis am Ort der Antwort.

**Fragen statt still zurückholen**, weil der Vermieter mit der neuen Rolle
etwas über den Namen sagt und nicht unbedingt über jedes Blatt im Archiv. Ob
dreiundzwanzig Abrechnungen wieder in die Prüfung kommen, ist eine eigene
Entscheidung; ohne Frage müsste er sie einzeln suchen, mit stiller Rückkehr
stünden sie unverhofft wieder in seiner Liste.

**Nur, was wegen dieses Absenders dort liegt**, weil eine Abrechnung, die er
aus einem anderen Grund ins Archiv gelegt hat, mit der Rolle des Absenders
nichts zu tun hat.

**Dieselbe Antwort auf beiden Wegen**, weil es dieselbe Frage zum selben
Schreiben ist. Wer ein altes Schreiben erst im laufenden Betrieb hochlädt,
weiß den Tag so wenig wie in der Einrichtung.

## Verworfene Alternativen

**Nur beim nächsten Lesen ablegen** (der Stand vor dieser Entscheidung). Die
Abrechnungen bleiben dann bis zum nächsten Hochladen in der Liste, obwohl die
Antwort längst gegeben ist.

**Beim Rückweg still wieder einordnen**, wie beim Vertrag eines anderen
(ADR 0389, Punkt 9, dort berechnet und nicht gespeichert). Siehe Begründung.

**Kein Rückweg außer dem einzelnen Zurückholen** (der Stand vor dieser
Entscheidung). Bei vielen Abrechnungen eines Absenders sucht der Vermieter
jede einzeln im Archiv.

**Auf der Belegseite weiter ein Datum verlangen.** Siehe Begründung.

## Folgen

- `lib/server/hinweisantworten.ts`: nach der Rolle „jemand anderes“ über die
  Liste läuft derselbe Weg wie nach der Antwort im Fenster
  (`legeFremdeAbrechnungenAb` in `lib/server/eigene-abrechnung.ts`), und die
  Antwort der Route nennt, was ins Archiv ging (`abrechnungen_archiviert`),
  mit je einem Vermerk `beleg.archiviert` im Protokoll wie bei der Antwort im
  Fenster.
- `lib/server/mietanpassung.ts`: der Vorschlag der Belegseite trägt
  `ab_briefdatum`, die Anwendung nimmt `gilt_ab_briefdatum`, mit derselben
  Absage `ab_briefdatum_nur_seit_wann` wie in der Einrichtung.
- Punkt 2: die Antwort auf den Rollenwechsel nennt beim Wechsel weg von
  „jemand anderes“ die Anzahl (`im_archiv_wegen_absender`); zurückgeholt wird
  über eine eigene Route je Namen, wie das einzelne Zurückholen aus dem
  Archiv. Woran zu erkennen ist, dass eine Abrechnung wegen des Absenders im
  Archiv liegt, steht schon am Dokument: der Vermerk mit dem Grund
  `absender_fremd` und der gelesene Absender. Keine Migration.
- Punkt 2 im Einzelnen nach Claudes Empfehlung vom 2026-10-18, Lasse
  informiert: genau die wegen des Absenders, nicht die aus anderem Grund;
  „Im Archiv lassen“ ohne erneute Frage. Den Wortlaut des Fensters setzt Nico.
- In ADR 0389, 0391 und 0392 steht unter „Folgen“ ein datierter Verweis
  hierher.

## Offene Punkte

- 2026-10-18: **Das Haus beim Hochladen kommt nicht zurück.** Beim Ablegen
  fällt das Objekt am Dokument weg (ADR 0391, Punkt 1), und es ist nirgends
  gemerkt. Eine zurückgeholte Abrechnung hat deshalb nur das Haus, das ihre
  Anschrift erkennt, nicht das, bei dem sie hochgeladen war.
- 2026-10-18: **Entfernen fragt nicht.** Wird ein Name, der „jemand anderes“
  war, aus der Liste entfernt statt umgestellt, kommt keine Frage; seine
  Abrechnungen bleiben im Archiv und lassen sich einzeln zurückholen.
