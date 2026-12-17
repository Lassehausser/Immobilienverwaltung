---
id: 0391
titel: Die Abrechnung eines fremden Hauses geht ins Archiv und ergibt nie eine Umlagepraxis; ein Haus gilt bei einer eigenen Abrechnung nur bei passender Anschrift als erkannt, und eine offene neuere Abrechnung löst eine offene ältere derselben Einheit ab
status: entschieden
datum: 2026-10-16
bereich: produkt
betrifft:
  - lib/server/eigene-abrechnung.ts
  - lib/fremde-abrechnung.ts
  - lib/server/abgeloest.ts
  - lib/abgeloest.ts
  - lib/server/belege.ts
  - lib/server/archiv.ts
  - lib/server/rueckfragen.ts
  - app/api/belege/[id]/abrechnung-archiv/route.ts
  - lib/anschrift.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0097, 0098, 0215, 0216, 0227, 0228, 0263, 0271, 0279, 0294, 0335, 0384, 0389]
ersetzt:
geprueft: entfaellt
---

## Kontext

**Issue #942 (Nico, Lauf vom 2026-10-08).** Hochgeladen war ein Bündel aus
dreizehn Mieterabrechnungen einer Verwaltung für ein Haus, das nicht im Konto
ist. Die Prüfseite meldete richtig, die Anschrift passe zu keinem Objekt, und
verlangte das Objekt als Pflichtangabe. Der Tester wählte Haus A, um
weiterzukommen. Die Abrechnung hing danach an Haus A, und die Übernahme legte
aus ihr die Umlagepraxis 2024 von Haus A an: zwölf Zeilen mit den Schlüsseln
eines fremden Hauses, die nach ADR 0097 die nächste Abrechnung von Haus A
vorbelegt hätten. Einen Weg „gehört zu keinem meiner Häuser“ gab es nicht.
Nico hat am 2026-10-09 entschieden: „gehört zu keinem Haus, Rest stimmt“.

Seit #1178 (2026-10-16) legt der Server die Praxis bei der Übernahme selbst an
(`praxisAusUebernahme` in lib/server/eigene-abrechnung.ts), ohne die Anschrift
zu prüfen.

**Issue #918 (Lasse, Lauf vom 2026-10-08).** In der Liste der
Betriebskostenabrechnungen der Einrichtung standen alle elf offenen
Abrechnungen unter „Ohne Objekt“, obwohl die Anschrift sicher gelesen war:
die Gruppen hängen an `beleg.objekt_id`, und die ist erst nach der Übernahme
gesetzt. Seit #794 liefert die Liste der Dokumente das erkannte Haus je
Rechnung, nicht aber je eigener Abrechnung (ADR 0294, Folgen 2026-10-07).
Offene Abrechnungen waren nie abgelöst, auch nicht die 2024er neben der
2025er derselben Wohnung, weil ADR 0271, Punkt 2, eine übernommene neuere
verlangt. Die Auswahl der Einheit zeigte nur die Bezeichnung, und der Mieter
zu einer Abrechnung muss der aus ihrem Nutzungszeitraum sein: in einer
Wohnung von Haus A gab es für 2025/26 drei Abrechnungen (Mietpartei,
Leerstand, Nachmieter).

Nico hat am 2026-10-09 die Grenze gesetzt: ein erkanntes Haus gilt nur bei
passender Anschrift, nie über Absender, Verwaltung, Kontoinhaber oder
Mieternamen. Lasse hat am 2026-10-09 zu #918 „ja“ gesagt (erkanntes Haus,
Einheit als „Mieter – Lage“) und offen gelassen, ob eine offene neuere eine
offene ältere ablöst.

Lasse hat am 2026-10-16 entschieden (Bündel C, Punkt C3): die fremde
Abrechnung ins Archiv, ohne Zeile in `eigene_abrechnung` und ohne Migration;
die Berichtigung „kein Objekt“ legt ins Archiv; nie eine Praxis aus einer
fremden Abrechnung; bei abweichender Anschrift ein eigenes Haus nur mit
ausdrücklicher Bestätigung; das Haus in der Liste nur bei passender
Anschrift; eine offene neuere löst eine offene ältere ab.

## Entscheidung

**1. Die Abrechnung eines fremden Hauses geht ins Archiv.** Sie bekommt keine
Zeile in `eigene_abrechnung`; `eigene_abrechnung.objekt_id` bleibt Pflicht,
keine Migration. Das Archiv aus ADR 0227 nimmt damit neben Schreiben auch
eigene Abrechnungen auf, die nicht dem Vermieter gehören. Dorthin kommt sie
auf zwei Wegen:

- der Vermieter sagt beim Prüfen, in der Berichtigung oder auf die Rückfrage
  nach dem Objekt, dass sie zu keinem seiner Häuser gehört; die Antwort
  „keines“ in der Rückfrage legt sie direkt ins Archiv, ohne Umweg über die
  Prüfseite;
- der Absender ist als „jemand anderes“ bekannt (ADR 0389, Punkt 7).

Von selbst ordnet die Software keine eigene Abrechnung ins Archiv ein, auch
nicht bei fremder Anschrift (anders als ein Schreiben mit dem Grund
`fremde_anschrift`, ADR 0227). Im Archiv liegt sie ohne Haus, mit ihren
Dateien im Eingang, ohne Haken der Übernahme. Sie wird weder übernommen noch
gefragt, zählt in keinem Stand der Einrichtung, löst nichts ab und ist nicht
abgelöst. Zurückholen macht sie wieder zu einer offenen Abrechnung ohne
Haus.

**2. Die Berichtigung „kein Objekt“ wird nicht mehr abgewiesen.** Auf dem Weg
aus ADR 0263 legt sie eine schon übernommene Abrechnung ins Archiv. Die
Zeilen der Umlagepraxis, deren Quelle dieses Blatt ist, fallen beim bisherigen
Haus weg, und der Wegfall wird festgehalten wie in ADR 0263, Punkte 4 und 5,
ohne neues Haus. Die gespeicherte Abrechnung fällt mit ihren Zeilen weg.
Nennt dieselbe Berichtigung daneben noch etwas anderes, weist der Server sie
ab: es ginge mit dem Archiv verloren.

**3. Aus einer fremden Abrechnung entsteht nie eine Umlagepraxis.** Die
Übernahme prüft die Anschrift, bevor sie eine Praxis anlegt. Eine Praxis
entsteht nur an einem Haus, zu dem die Anschrift der Abrechnung passt, oder an
einem, das der Vermieter trotz abweichender Anschrift ausdrücklich bestätigt
hat (Punkt 4). Auch beim Bestätigen der Umlage nimmt der Server eine Zeile
aus einer Abrechnung nur, wenn diese bei genau diesem Haus übernommen ist.

**4. Bei abweichender Anschrift darf der Vermieter trotzdem eines seiner
Häuser wählen, mit ausdrücklicher Bestätigung.** Der Server verlangt dafür ein
eigenes Feld, `objekt_trotz_anschrift`, beim Übernehmen wie beim Berichtigen;
ohne die Bestätigung weist er die ganze Übernahme ab, bevor etwas angelegt
ist. Die Wahl eines Hauses allein ist keine Bestätigung. Abweichend heißt: es
ist eine Anschrift gelesen, und sie passt nicht sicher zu diesem Haus. Ohne
gelesene Anschrift wird keine Bestätigung verlangt. Ohne Karte gilt das
Feld nicht; dort hält die Grenze aus ADR 0294 das Haus an der Anschrift, und
passt die Anschrift zu keinem Haus, auch nicht ungefähr, gilt auch das Haus
nicht, bei dem die Abrechnung hochgeladen ist. Dann fragt die Rückfrage nach
dem Objekt (ADR 0297), und deren Antwort ist die Bestätigung.

**5. Die Liste der Betriebskostenabrechnungen nennt je Blatt das erkannte
Haus, nur bei passender Anschrift.** Erkannt ist ein Haus, wenn die gelesene
Anschrift der Abrechnung es nach ADR 0228 und ADR 0294 sicher trifft. Absender,
Verwaltung, Kontoinhaber und Mieternamen machen kein Haus. Passt keine
Anschrift, bleibt „Ohne Objekt“ richtig. Das gilt vor der Übernahme, wenn
`beleg.objekt_id` noch leer ist.

**6. Eine offene neuere Abrechnung löst eine offene ältere derselben Einheit
ab.** Das ändert ADR 0271, Punkt 2, der eine übernommene neuere verlangte.
Haus und Einheit eines offenen Blattes müssen dafür bekannt sein, das Haus
nach Punkt 5, die Einheit in der strengen Lesart der Ablösung (ADR 0294,
Folgen 2026-10-07); ohne beides ist es nie abgelöst, wie bisher. Abgelöst
bleibt kein Haken (ADR 0271, Punkte 4 und 5). Neuer heißt: das Ende des
Abrechnungszeitraums liegt später, nicht das des Nutzungszeitraums; der
Vormieter bis 30.06. wird vom Nachmieter bis 31.12. desselben Jahres nicht
abgelöst. Eine offene löst keine übernommene ab.

**7. Die Einheit heißt „Mieter – Lage“, mit dem Mieter aus dem
Nutzungszeitraum der Abrechnung**, nicht dem heutigen; ohne
Nutzungszeitraum aus dem Abrechnungszeitraum, ohne beides ohne Mieter. Ohne
Mietverhältnis in diesem Zeitraum steht nur die Lage da. Für Leerstand gibt
es ein eigenes Wort; den Wortlaut setzt Nico. Der Server liefert den Namen
oder die Namen der Mieter und die Lage getrennt, je Einheit aller Häuser
(der Vermieter kann ein anderes Haus wählen), und er wählt den Mieter nach
Datum (die Oberfläche rechnet nicht). Laufen im Zeitraum mehrere
Mietverhältnisse und trifft der Name vom Blatt genau eines, steht nur dessen
Mieter da, sonst alle.

## Begründung

**Ins Archiv, weil das Blatt dort richtig liegt.** Der Vermieter hat es
hochgeladen, es ist kein Fehler und kein Duplikat, es hat nur für seinen
Bestand keine Wirkung. Genau dafür gibt es das Archiv (ADR 0227), und dort
lässt es sich zurückholen. Eine Zeile in `eigene_abrechnung` ohne Haus
bräuchte eine Migration und hätte überall Sonderfälle zur Folge, wo heute ein
Haus vorausgesetzt ist.

**Nie eine Praxis aus einem fremden Haus**, weil die Praxis die oberste Regel
der nächsten Abrechnung ist (ADR 0271, Begründung). Eine fremde Praxis rechnet
still mit fremden Schlüsseln; der Fehler fällt erst beim Mieter auf.

**Die ausdrückliche Bestätigung**, weil eine Pflichtangabe den Vermieter zur
falschen Wahl gedrängt hat. Wer wirklich sein Haus meint, obwohl die Anschrift
abweicht (ein Eckhaus, eine alte Anschrift), soll es können, aber nicht aus
Versehen.

**Nur die Anschrift erkennt ein Haus**, weil Absender und Kontoinhaber bei
fremden Häusern oft dieselben sind: im Lauf schrieb die Verwaltung für den
Vermieter. Mieternamen wiederholen sich zwischen Häusern.

**Offen löst offen ab**, weil der Vermieter sonst ältere Jahre prüft, deren
Ergebnis die Abrechnung nicht verwendet (ADR 0271, Begründung). Die Bedingung,
dass Haus und Einheit sicher erkannt sind, hält die Grenze aus ADR 0271,
Punkt 2: die einzige Abrechnung einer Einheit weicht nie der einer anderen.

**Der Mieter aus dem Zeitraum**, weil die Abrechnung des Vormieters sonst den
Namen des Nachmieters trägt.

## Verworfene Alternativen

**Eine eigene Abrechnung ohne Haus übernehmen** (`objekt_id` frei). Das
verlangt Nicos Sollwert maschinenlesbar („`eigene_abrechnung.objekt_id`
leer“). Es bräuchte eine Migration und gäbe ein Blatt, das in keiner
Abrechnung, keiner Praxis und keiner Ablösung vorkommt; das Archiv ist dafür
der vorhandene Ort.

**Das Haus über den Absender oder den Kontoinhaber erkennen.** Siehe
Begründung; genau das hätte im Lauf das fremde Haus Haus A zugeordnet.

**Ablösung weiter erst nach der Übernahme** (ADR 0271, Punkt 2). Der Zustand
aus #918.

## Folgen

- `lib/server/eigene-abrechnung.ts`: `legeAbrechnungInsArchiv` ist der eine
  Weg ins Archiv, aufgerufen von `POST /api/belege/[id]/abrechnung-archiv`
  (Prüfseite), von `PATCH /api/belege/[id]/abrechnung-uebernahme` mit
  `objekt_id: null` (Berichtigung) und von der Rückfrage zum Objekt mit
  „keines“ (`lib/server/rueckfragen.ts`). Jeder Schritt lässt sich wiederholen;
  ein abgebrochener Aufruf hinterlässt eine offene Abrechnung. Vermerkt wird im
  Protokoll als `beleg.archiviert`.
- Der Vermerk steht am Kopf in `beleg.hinweis_antworten` unter
  `abrechnung_archiv`, mit dem Grund `kein_objekt` (`lib/fremde-abrechnung.ts`);
  keine Migration.
- `uebernimmAbrechnung` und `berichtigeAbrechnung` verlangen bei abweichender
  Anschrift `objekt_trotz_anschrift` (Absage `anschrift_weicht_ab`);
  `uebernimmPraxis` weist eine Zeile aus einer Abrechnung ab, die nicht bei
  diesem Haus übernommen ist (`praxis_aus_fremder_abrechnung`).
- `lib/server/archiv.ts`: das Archiv kennt die eigene Abrechnung, die nicht
  dem Vermieter gehört, mit dem Grund `von_ihnen_keinem_objekt`, und holt sie
  zurück.
- `lib/server/belege.ts` und `lib/vertrag.ts`: die Belegliste liefert für eine
  eigene Abrechnung das erkannte Haus nach Punkt 5 (`erkanntes_objekt_id`)
  und ob sie im Archiv liegt; die Ausnahme der eigenen Abrechnung dort fällt.
  Der Abrechnungsvorschlag nennt dazu, zu welchen Häusern die Anschrift passt
  (`anschrift_passt_zu`).
- `lib/server/abgeloest.ts`: offene Blätter mit erkanntem Haus und Einheit
  gehen in die Ablösung ein, archivierte nicht.
- Die Beschriftung der Einheit aus Punkt 7 liefert der Server je Abrechnung
  (`einheiten_im_zeitraum`, Stand `vermietet`, `leerstand`,
  `ohne_mietverhaeltnis` oder `ohne_zeitraum`). Leerstand heißt beim Bau: ein
  Mietverhältnis endet vor dem Zeitraum und eines beginnt nach ihm; das ist
  nicht eigens entschieden.
- `umlagepraxis_wegfall.neues_objekt_id` darf schon heute leer sein (Migration
  0082); Punkt 2 braucht dafür keine Migration.
- Den zunächst offenen Punkt, ob die Software selbst ins Archiv einordnet,
  hat Claude am 2026-10-16 für Lasse im Rahmen seiner Antworten festgelegt
  (Punkt 1: nein).
- In ADR 0227, 0263, 0271 und 0294 steht unter „Folgen“ ein datierter Verweis
  hierher.
- 2026-10-16: Der zweite Weg aus Punkt 1, der Absender „jemand anderes“
  (ADR 0389), ist noch nicht angedockt: die Liste bekannter Namen liegt in
  einer anderen Einreichung. `legeAbrechnungInsArchiv` trägt dafür schon den
  Grund als Parameter.
- 2026-10-18: Der zweite Weg aus Punkt 1 ist angedockt
  (`legeFremdeAbrechnungenAb`, an der Antwort auf die Absenderfrage und nach
  dem Lesen). ADR 0394 nimmt die nachträgliche Rolle „jemand anderes“ in der
  Liste bekannter Namen dazu; bekommt der Name wieder eine eigene Rolle,
  fragt die Software, ob die Abrechnungen dieses Absenders aus dem Archiv
  zurückkommen.

## Offene Punkte

- 2026-10-16: **Was eine übernommene fremde Abrechnung eingetragen hat, bleibt
  beim Archivieren stehen**: Personenzahl (ADR 0338), Wohnfläche (ADR 0356),
  Auszug (ADR 0336) und bestätigte Vorauszahlung (ADR 0325). Lasses Antwort
  39 a vom 2026-10-16: sie bleiben stehen; ein Zurücknehmen ist bewusst nicht
  gebaut. Festgehalten, weil ein Wert aus einem fremden Haus so im eigenen
  Bestand bleiben kann.
- 2026-10-16: **Die Berichtigung „kein Objekt“ verwirft auch berichtigte
  Zeilen.** Mit der gespeicherten Abrechnung fallen ihre Zeilen weg, samt
  allem, was der Vermieter vorher an ihnen berichtigt hatte. Ob das so
  bleiben soll, ist nicht entschieden.
