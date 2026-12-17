---
id: 0491
titel: Eine eigene Abrechnung ohne Objekt findet es bei einer Einheit an der Anschrift über die Anschrift, solange kein fremder Mietername dasteht, bei mehreren nur, wenn Mietername oder Lage eindeutig zu einer passen; sauber gelesen wird sie danach ohne Karte übernommen
status: entschieden
datum: 2026-11-11
bereich: fachlogik
betrifft:
  - lib/server/eigene-abrechnung.ts
  - lib/server/stapel-zuordnen.ts
  - lib/rueckfragen.ts
  - lib/meldungen.ts
grundlage: []
verwandt: [0204, 0226, 0294, 0324, 0346, 0485]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0485 hat am 2026-11-11 festgelegt, dass eine eigene Abrechnung aus dem
Stapel von „Objekt anlegen“ nur dann an ein Objekt geht, wenn die Anschrift
aus ihren Feldern `sicher` passt **und** der Name eines Mieters zu einem
Mietverhältnis dort (Punkt 1), und dass Abrechnungen danach zu prüfen bleiben
(Punkt 8, Satz 2).

Die beiden Durchsichten des Codes zu #1652 haben zwei Folgen dieser Regel
gezeigt, die Lasse nicht gefragt worden waren:

- Dieselbe Regel gilt auf dem zweiten Weg, auf dem eine Abrechnung ohne
  Objekt eines bekommt: beim Übernehmen ohne Karte nach dem Lesen (ADR 0204,
  ADR 0294). Dort bekäme eine Abrechnung ohne lesbaren Mieternamen, etwa bei
  Leerstand oder einem schlechten Foto, kein Objekt mehr, auch in einem Haus
  mit nur einer Wohnung, und statt der stillen Übernahme käme eine Rückfrage.
- Eine Abrechnung, die im Stapel ihr Objekt bekommen hat, wird beim Lesen des
  nächsten Dokuments der Station ohne Karte übernommen, wenn sie sauber
  gelesen ist. Das widerspricht Punkt 8, Satz 2.

Lasse hat beide Fragen am 2026-11-11 beantwortet (Kommentar an #1652).

## Entscheidung

Diese Entscheidung ersetzt ADR 0485 in **Punkt 1** und in **Punkt 8, Satz 2**.
Die übrigen Punkte von ADR 0485 gelten weiter.

**1. Das Objekt einer eigenen Abrechnung ohne Objekt am Dokument.** Die
Anschrift aus ihren Feldern muss zu genau einem Objekt passen, mit der Grenze,
die auch sonst ohne Prüfseite gilt: `sicher`, und weder Postleitzahl noch
Straße weichen ab (ADR 0294). Dann:
- **Hat dieses Objekt genau eine Einheit** (ohne Garagen, ADR 0346), genügt
  die Anschrift, **solange auf der Abrechnung kein Mietername lesbar ist**.
  Steht dort ein lesbarer Name, der zu keinem Mieter dieses Hauses im
  Zeitraum passt, bekommt die Abrechnung kein Objekt.
- **Hat es mehrere**, muss der Mietername **oder** die Lage vom Blatt
  **eindeutig** zu einer Einheit passen (ADR 0324). Sonst bekommt die
  Abrechnung kein Objekt.

Bekommt sie keines, fragt das System: „Zu welchem Objekt gehört diese
Abrechnung?“. Ein Objekt schlägt die Frage nur vor, wenn die Anschrift dazu
passt und kein Name dagegen spricht; passt sie zu keinem Objekt, nur ungefähr
und weder Name noch Lage zu einer Einheit dort, oder steht ein fremder Name
da, nennt die Frage keines.

Die Regel ist eine und gilt an jeder Stelle: im Stapel nach dem letzten
Vertrag (ADR 0485), beim Übernehmen ohne Karte nach dem Lesen und auf der
Prüfseite der Abrechnung.

**2. Eine sauber gelesene eigene Abrechnung des Stapels wird nach dem
Zuordnen ohne Karte übernommen**, wie in der Einrichtung bisher (ADR 0204).
Ist sie nicht durchweg klar gelesen, bleibt sie zu prüfen.

**3. Für Mietanpassungen ändert sich nichts** (ADR 0485, Punkt 2; ADR 0226).

## Begründung

Lasse, 2026-11-11, zu Punkt 1: „wenn es nur eine einheit an der addresse gibt
dann brauchen wir den mieternamen nicht. Wenn es mehrere gibt dann muss der
Mietername oder die Lage eindeutig übereinstimmen“, und auf die Rückfrage, ob
ein lesbarer fremder Name die Zuordnung bei einer Einheit doch verhindert:
„ja so wie du es vorgeschlagen hast“. Bei einer einzigen Einheit sagt die
Anschrift schon, wohin die Abrechnung gehört; ein fehlender Name ist dort
keine Unterscheidung, sondern nur eine Hürde, die bei Leerstand und
unleserlichen Fotos grundlos anhält. Ein lesbarer Name, der zu keinem Mieter
des Hauses passt, ist dagegen ein Zeichen, dass das Blatt ein anderes Haus
meint. Bei mehreren Einheiten derselben Anschrift braucht es ein zweites
Zeichen, und die Lage ist so gut wie der Name: beide stehen auf dem Blatt und
zeigen auf eine Einheit.

Zu Punkt 2: „nein sie wird übernommen wenn sie sauber ausgelesen wurde“. Die
Übernahme ohne Karte ist in der Einrichtung gewollt (ADR 0204); was die
Zuordnung im Stapel prüft, ist dieselbe Grenze wie dort.

Damit bleibt der Fall gefangen, den ADR 0485 vor Augen hatte: Steht auf dem
Blatt die Anschrift eines Nachbarhauses mit nur einer Einheit, und ist dessen
Unternummer so verlesen, dass sie genau die des eigenen Hauses ist, hält der
Name der fremden Mieter die Zuordnung auf. Offen bleibt er nur, wenn auf dem
Blatt gar kein Name lesbar ist; dann ist die Anschrift das einzige Zeichen,
mit der Grenze `sicher` ohne abweichende Postleitzahl oder Straße.

## Verworfene Alternativen

**Anschrift und Mietername immer** (ADR 0485, Punkt 1). Hält jede Abrechnung
ohne lesbaren Namen an, auch dort, wo es nur eine Einheit gibt.

**Bei einer Einheit die Anschrift allein, auch gegen einen fremden Namen**
(Lasses erste Antwort, auf die Rückfrage hin verfeinert). Ließe die Abrechnung
eines Nachbarhauses mit verlesener Unternummer durch, obwohl ihr Mietername
dagegen spricht.

**Abrechnungen aus dem Stapel bleiben immer zu prüfen** (ADR 0485, Punkt 8,
Satz 2; empfohlen, von Lasse verworfen). Ein Blick auf die Zahlen, aus denen
die Umlagepraxis entsteht, wäre ein Klick mehr; Lasse will, dass eine sauber
gelesene Abrechnung wie in der Einrichtung durchgeht.

**Bei mehreren Einheiten nur der Name.** Die Lage steht so oft auf einer
Abrechnung wie der Name, und ADR 0324 behandelt beide schon als Zeichen für
die Wohnung.

## Folgen

- Gebaut mit dem Code zu #1652 (Zweig `nach-objekt-anlegen`), als eine reine
  Regel für Stapel, Übernahme ohne Karte und Prüfseite. ADR 0485 trägt unter
  Folgen den Vermerk, dass Punkt 1 und Punkt 8, Satz 2 hierdurch ersetzt
  sind.
- Sollwert 4 aus #1652 („Darf nicht: eine Abrechnung über die Anschrift
  allein dem Reihenhaus zugeordnet, obwohl der Mietername nicht passt“) gilt
  unverändert.
- Keine Migration.

## Offene Punkte

Keine.
