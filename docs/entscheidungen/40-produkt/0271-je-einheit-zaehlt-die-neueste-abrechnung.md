---
id: 0271
titel: Je Einheit zählt die neueste eigene Abrechnung, ältere müssen nicht geprüft werden
status: entschieden
datum: 2026-10-04
bereich: produkt
betrifft:
  - lib/abgeloest.ts
  - lib/server/abgeloest.ts
  - lib/server/profil.ts
  - lib/server/belege.ts
  - lib/server/eigene-abrechnung.ts
  - lib/vertrag.ts
grundlage:
verwandt: [0143, 0206, 0216, 0097, 0254]
ersetzt:
geprueft: nein
---

## Kontext

Ein Vermieter lädt oft die eigenen Abrechnungen mehrerer Jahre hoch, etwa 2023
und 2024. Heute will jede davon geprüft werden:

- Im Prüfbildschirm steht jede Abrechnung, die noch nicht übernommen ist, und
  solange eine offen ist, führt der Wiedereinstieg dorthin zurück.
- Eine ohne Prüfbildschirm übernommene ältere Abrechnung (ADR 0216) wird in der
  Umlagepraxis nicht gezeigt, weil diese nur das jüngste Jahr zeigt
  (ADR 0143). Bestätigt wird sie deshalb nie. Trotzdem führt der Wiedereinstieg
  bei jeder Anmeldung in die Umlagepraxis, solange irgendein Blatt ungeprüft
  übernommen ist (`ladeEinrichtungsstand`, `abrAutomatisch`) — und dort ist
  nichts mehr zu tun (Issue #633).

Das zweite widerspricht ADR 0143, die ältere Jahre ausdrücklich nicht prüfen
will.

Festlegung des Projektinhabers am 2026-10-04: für die Umlagepraxis ist immer
die des letzten Jahres maßgeblich, weil sie Einheitlichkeit über die Jahre
herstellt, und das ist ihre oberste Regel. Ältere Abrechnungen dürfen
ungeprüft bleiben, es soll aber zu sehen sein, dass das jüngere Jahr als
Grundlage gilt. Im Prüfbildschirm steht die neueste Abrechnung oben; ist sie
übernommen, müssen die der Vorjahre für dieselbe Einheit nicht mehr geprüft
werden.

## Entscheidung

**Je Einheit zählt die eigene Abrechnung mit dem jüngsten Abrechnungszeitraum.
Ist sie übernommen, gelten die älteren derselben Einheit als abgelöst.**

1. **Neueste** heißt: das späteste Ende des Abrechnungszeitraums. Liegen in
   diesem Zeitraum mehrere Abrechnungen derselben Einheit (Mieterwechsel,
   ADR 0272), zählen alle.
2. **Abgelöst** ist eine ältere Abrechnung, sobald eine neuere derselben
   Einheit übernommen ist, mit oder ohne Prüfbildschirm. Ohne bekannte
   Einheit kommt es darauf an, wo sie steht:
   - **Noch nicht übernommen** (Prüfbildschirm): Ist keine Einheit erkennbar,
     ist sie nie abgelöst und wird vorgelegt. Sonst könnte die einzige
     Abrechnung einer Einheit der einer anderen weichen.
   - **Ohne Prüfbildschirm übernommen**: Eine solche trägt nie eine Einheit,
     und bestätigt wird sie mit der Umlagepraxis des Objekts. Für die gilt das
     jüngste Jahr des Objekts, also löst jede neuere übernommene Abrechnung
     desselben Objekts sie ab.
3. **Eine abgelöste Abrechnung hält nichts auf.** Sie muss weder übernommen
   noch bestätigt werden; der Wiedereinstieg führt ihretwegen weder in den
   Prüfbildschirm noch in die Umlagepraxis.
4. **Sie behält ihren Zustand.** Abgelöst ist kein Haken: was ungeprüft war,
   bleibt ungeprüft (ADR 0206). Der Server nennt an ihr, durch welches Jahr sie
   abgelöst ist, und die Oberfläche zeigt es, etwa „Grundlage ist die
   Abrechnung 2024“.
5. **Wer will, prüft sie trotzdem.** Übernehmen und Bestätigen bleiben möglich.
6. **Im Prüfbildschirm steht die neueste Abrechnung oben.**

## Begründung

**Warum die neueste.** Die Umlagepraxis des Vermieters ist eine Gewohnheit, und
die jüngste Abrechnung zeigt sie so, wie sie heute ist. Wer seinen Schlüssel
gewechselt hat, hat es zum letzten Jahr getan; eine Abrechnung von vor drei
Jahren widerspricht dem nicht, sie ist nur älter. Die nächste Abrechnung folgt
der letzten (ADR 0254), und Einheitlichkeit über die Jahre ist, was der Mieter
erwarten darf.

**Warum je Einheit und nicht je Objekt.** Lädt der Vermieter für Einheit 1 nur
2023 hoch und für Einheit 2 nur 2024, ist 2023 für Einheit 1 die einzige und
damit die neueste. Sie je Objekt abzulösen hieße, die einzige Abrechnung einer
Einheit zu übergehen.

**Warum der Zustand bleibt.** „Geprüft“ ist eine Aussage über einen Blick eines
Menschen (Regel 8, ADR 0206). Ein Blatt, das niemand angesehen hat, als geprüft
zu führen, weil ein jüngeres geprüft ist, wäre eine falsche Aussage. Abgelöst
ist eine andere, wahre: es wird nicht mehr gebraucht.

## Verworfene Alternativen

**Die Bestätigung des jüngsten Jahres bestätigt die älteren mit**, sofern die
Umlagepraxis sie gezeigt hat (Vorschlag in #633). Ausgefallen: es setzt einen
Haken an Blätter, die für nichts mehr gebraucht werden, und verlangt dafür eine
Anzeige, die der Vermieter nur durchklickt.

**Jedes Jahr wird geprüft.** Der heutige Zustand. Ausgefallen, weil es Arbeit
verlangt, deren Ergebnis die Abrechnung nicht verwendet.

## Folgen

- `ladeEinrichtungsstand` zählt für `abrechnungUngeprueft` und für die
  ungeprüft übernommenen Blätter nur die nicht abgelösten.
- Die Belegliste und der Vorschlag einer eigenen Abrechnung tragen, durch
  welches Jahr eine Abrechnung abgelöst ist.
- Die Oberfläche ordnet den Prüfbildschirm nach dem Ende des
  Abrechnungszeitraums, das neueste zuerst, und zeigt „abgelöst“.
- 2026-10-10: Der Satz „Eine solche trägt nie eine Einheit“ in Punkt 2
  gilt nicht mehr. Eine ohne Prüfbildschirm übernommene Abrechnung trägt die
  Wohnung, wenn der Server sie aus der Bezeichnung sicher erkennt, in der
  strengen Lesart der Ablösung, und wird dann wie eine mit
  Prüfbildschirm übernommene von einer neueren derselben Wohnung abgelöst,
  und weiter von jeder neueren desselben Objekts ohne Wohnung. Ohne Wohnung
  gilt Punkt 2 unverändert (ADR 0335, Issue #919).
- 2026-10-16: Punkt 2 geändert durch ADR 0391: auch eine noch nicht
  übernommene neuere Abrechnung löst eine noch nicht übernommene ältere
  derselben Einheit ab, wenn bei beiden Haus und Einheit erkannt sind, das
  Haus nur bei passender Anschrift. Neuer heißt: das Ende des
  Abrechnungszeitraums liegt später, nicht das des Nutzungszeitraums. Eine
  Abrechnung im Archiv löst nichts ab und ist nicht abgelöst.

## Offene Punkte
