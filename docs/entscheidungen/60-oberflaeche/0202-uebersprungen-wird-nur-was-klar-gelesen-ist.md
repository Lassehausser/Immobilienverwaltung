---
id: 0202
titel: Übersprungen wird nur, was klar gelesen oder selbst eingetragen ist
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/objektformular.tsx
  - components/upload.tsx
  - app/einrichtung/abschluss/vollstaendigkeit.ts
  - lib/server/stammdaten.ts
grundlage:
verwandt: [0021, 0091, 0094, 0113, 0117, 0173, 0188, 0198, 0200, 0201]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0201 überspringt den Mieterschritt, wenn an keinem Mietverhältnis mehr
etwas einzuholen ist. Gemessen wird dabei allein, **ob** die drei Pflichtangaben
dastehen — Name, Mietbeginn, Vorauszahlung —, nicht, woher sie kommen.

Der Projektinhaber fragt am 2026-09-24 nach: „Der mieter Schritt wird jetzt nur
übersprungen wenn alle Pflichtdaten als klar gelesen makiert sind oder?" Die
Antwort ist nein, und die Frage trifft eine echte Lücke.

**Was heute schützt.** Aus einem Mietvertrag kommt nichts in den Bestand, ohne
dass der Vermieter es gesehen hat: der einzige Weg dorthin ist „Übernehmen und
anlegen" auf dem Prüfbildschirm (`components/pruefbildschirm.tsx`, die einzige
Aufrufstelle von `vertragUebernehmen`). Und dort trägt jedes Feld seinen
Lesezustand — `klar`, `schwach`, `nicht_gefunden`, `ohne_aussage`
(`lesezustand()` ebenda, Schwelle in `lib/vertrag.ts`, ADR 0113). `klar` heißt:
sicher genug **und** auf dem Blatt wiedergefunden, oder wiedergefunden ohne
Sicherheitszahl. `ohne_aussage` heißt: weder das eine noch das andere.

**Was trotzdem durchfällt.** Ein `schwach` gelesenes Feld darf übernommen
werden; das ist richtig so, der Vermieter entscheidet. Danach steht im Bestand
nur noch der Wert. Die Warnung gab es einmal, und sie ist weg. Der
Mieterschritt wird übersprungen, und ausgerechnet die Angabe, bei der das
Modell unsicher war, bekommt der Vermieter nie wieder zu Gesicht.

Das ist die eine Stelle, an der ADR 0198 und 0201 gegen ADR 0021 laufen:
weniger Schritte gegen den Satz, den ADR 0021 trägt: eine Angabe zählt erst
nach ausdrücklicher Bestätigung, und ein gefülltes Feld aus einer Modelllesung
ist von einer Eingabe nicht zu unterscheiden.

## Entscheidung

**Ein Schritt wird nur übersprungen, wenn jede Pflichtangabe darin entweder
`klar` gelesen oder vom Vermieter selbst eingetragen wurde.** Eine einzige
Angabe in einem anderen Zustand hält den Schritt auf.

Das gilt für den Mieterschritt (ADR 0201) und für die Objektmaske (ADR 0198),
weil der Grund für beide derselbe ist.

Wird der Schritt deshalb gezeigt, sagt er auch, warum: die betroffene Angabe
ist markiert, mit dem Satz, der auf dem Prüfbildschirm daneben stand. Ein
Bildschirm, der ohne erkennbaren Grund erscheint, ist schlimmer als einer zu
viel — der Vermieter sucht dann, was er falsch gemacht hat.

**Selbst eingetragen ist nicht dasselbe wie klar gelesen.** Der
Projektinhaber hat das am 2026-09-24 ausdrücklich festgestellt, und er hat
recht: hier stand vorher ein Gleichheitszeichen, und es gehört nicht dorthin.
Beides lässt überspringen, aber aus verschiedenen Gründen. Wer tippt, hat
**entschieden** — eine Rückfrage an den eigenen Eintrag wäre eine
Bevormundung. Bei einer Lesung hat niemand entschieden, sondern eine Maschine
**gemessen**, und `klar` ist ihr Messwert.

**Selbst eingetragen zählt nur, wo es nachweisbar ist.** Das ist die Folge aus
dem Unterschied und der eigentliche Punkt. Trägt ein Mietverhältnis kein Blatt,
gibt es nichts, was gelesen worden sein könnte — dann ist die Angabe von Hand
erfasst, und zwar nachweislich. Trägt es eines, muss sich je Feld zeigen, was
daraus geworden ist: `klar` gelesen, oder vom Vermieter `korrigiert` oder
`ergaenzt`.

**Eine fehlende Abgleichzeile ist kein Nachweis.** Sie hat viele Ursachen:
alles, was vor ADR 0173 entstanden ist; eine Übernahme, bei der das Ablegen
schiefging — es ist dort ausdrücklich die Nebensache und bricht nichts ab; ein
Weg in den Bestand, den es heute noch nicht gibt. Jede davon würde sonst als
„der Vermieter hat es getippt" durchgehen. Wo sich weder `klar` noch ein
eigener Eintrag zeigen lässt, bleibt der Schritt stehen: unbekannte Herkunft
ist kein Freibrief, sondern ein Grund zu fragen.

**Jeder andere Zustand hält auf, ohne Ausnahme.** `schwach`,
`nicht_gefunden` und `ohne_aussage` — es gibt keine Mehrheitsrechnung und
keinen Sonderfall. Der Projektinhaber hat das am 2026-09-24 ausdrücklich so
verlangt: „nur dann ein Screen übersprungen werden darf wenn alle und wirklich
ALLE Pflichtwerte ausgelesen wurden als klar gelesen. Wenn einzelne werte
fehlen bleibt der screen."

Das ist die einfachere Regel und die richtige. `ohne_aussage` sieht nach einer
fehlenden Messung aus und ist in Wahrheit die schwächste Beleglage von allen:
`lesezustand()` vergibt ihn nur, wenn **weder** eine Sicherheitszahl **noch**
eine Fundstelle auf dem Blatt vorliegt — ein Wert ohne Sicherheit, der
verankert ist, gilt bereits als `klar`. Ein Zustand, der so heißt, als sage er
nichts, sagt hier: nichts spricht für diesen Wert.

## Begründung

Der Maßstab aus ADR 0198 lautet: ein Schritt rechtfertigt sich, wenn er etwas
einholt, das die Einrichtung noch nicht hat. Bei einem schwach gelesenen Wert
hat die Einrichtung eine **Vermutung** und keine Angabe. Das ist genau der
Fall, für den der Schritt da ist.

Der Preis ist gering und fällt dort an, wo er hingehört: Wer einen sauber
eingescannten Vertrag hochlädt, läuft weiterhin durch. Wer ein schiefes Foto
hochlädt, bekommt einen Schritt mehr — und zwar den, der ihm zeigt, was daran
unsicher war.

**Warum nicht einfach nie überspringen.** Dann wäre ADR 0201 zurückgenommen,
und die Wiederholung, über die sich der Projektinhaber beschwert hat, wäre
zurück. Die Unterscheidung nach Lesegüte ist gerade das, was beides zugleich
erlaubt.

## Verworfene Alternativen

**Den Lesezustand beim Übernehmen im Browser merken.** Wäre ohne Serveränderung
zu haben und ist verworfen: eine zweite Wahrheit neben der Datenbank, die beim
Browserwechsel verschwindet und ohnehin nach zwei Stunden — so lange lebt ein
Entwurf (`HALTBARKEIT_MS` in `app/entwurf.ts`, ADR 0186). Ausgerechnet bei der
Frage „wie verlässlich ist dieser Wert" wäre eine unzuverlässige Quelle das
falsche Mittel.

**Das Mietverhältnis über Name und Mietbeginn dem Blatt zuordnen.** Ginge ohne
Serveränderung und ist verworfen: eine Vermutung, die am Bildschirm wie eine
Auskunft aussieht. Zwei Mietverhältnisse derselben Wohnung mit demselben
Mietbeginn gibt es nicht, aber zwei Verträge über dieselbe Person sehr wohl.

**Schwach gelesene Werte gar nicht erst übernehmen lassen.** Das verschöbe die
Entscheidung vom Vermieter zum Modell und widerspräche dem Prüfschritt, dessen
Zweck die Entscheidung des Menschen ist. Die Spalte `vorgeschlagen` im
Feldabgleich hält diesen Tag offen (ADR 0173), aber er ist nicht heute.

**Nur die Vorauszahlung prüfen** statt aller Pflichtangaben. Sie ist die
einzige, an der der Abrechnungslauf hart scheitert — aber ein falsch gelesener
Mietbeginn verschiebt jede Zeitanteilsrechnung, still und ohne Fehlermeldung.
Gerade der stille Fehler ist der teurere.

**Eine fehlende Abgleichzeile als eigenen Eintrag lesen.** Stand bis zum
2026-09-24 in der ersten Fassung dieser Entscheidung und war die größere der
beiden Lücken: sie hätte alles durchgelassen, dessen Herkunft sich nicht mehr
feststellen lässt — und zwar still, weil ein fehlender Datensatz keinen Alarm
auslöst. Ersetzt durch den umgekehrten Vorbehalt: unbekannt hält auf.

**`ohne_aussage` durchlassen.** Stand bis zum 2026-09-24 in der ersten Fassung
dieser Entscheidung, mit der Begründung, der Wert sei ja am Blatt verankert.
Das war am Code falsch abgelesen: verankert **und** ohne Sicherheitszahl ergibt
`klar`. `ohne_aussage` bleibt für den Fall, in dem beides fehlt. Die Ausnahme
ist ersatzlos gestrichen, bevor die Entscheidung zusammengeführt wurde.

## Blockiert

Die Regel ist entschieden und **nicht gebaut**. Ihr fehlt eine Angabe, die die
Oberfläche nicht bekommt: zu einem Mietverhältnis die Kennung des Blattes, aus
dem es entstanden ist. `alsMietverhaeltnis` in `lib/server/stammdaten.ts` gibt
`beleg_id` nicht heraus, obwohl die Spalte seit Migration 0038 steht und mit
`select('*')` gelesen wird. Ohne sie ist der Feldabgleich aus ADR 0173 nicht
erreichbar, und der trägt den Lesezustand.

Die Datei gehört nicht der Oberfläche. Gestellt als Issue #387.

## Nächster Schritt

Sobald `beleg_id` durchgereicht ist:

1. `Mietverhaeltnis` in `app/anbindung/typen.ts` um `beleg_id` erweitern.
2. Ein Mietverhältnis **ohne** Blatt (`beleg_id` null) ist von Hand erfasst —
   die Migration 0038 sagt es in ihrem Kommentar. Bei einem **mit** Blatt den
   Feldabgleich holen und je Pflichtangabe nachsehen: `klar` aus der Lesung,
   oder `korrigiert`/`ergaenzt` aus der Übernahme. **Fehlt die Zeile, ist die
   Herkunft unbekannt, und der Schritt bleibt stehen** — nicht „gilt als selbst
   eingetragen", wie es hier bis zum 2026-09-24 stand.
3. `mietverhaeltnisseVollstaendig` und `haeuserVollstaendig` um die Bedingung
   erweitern. Die Namen stimmen dann nicht mehr ganz; ein besserer wäre
   `nichtsMehrEinzuholen`.
4. Die Markierung am Feld, mit dem Satz vom Prüfbildschirm.

## Folgen

- 2026-09-24: Solange die Regel nicht gebaut ist, gilt ADR 0201 unverändert —
  übersprungen wird nach Vollständigkeit allein. Diese Entscheidung nimmt sie
  nicht zurück, sie verschärft sie.
- 2026-09-24: Ist sie gebaut, hängt die Zahl der Schritte an der Qualität des
  Scans. Zwei Vermieter mit demselben Vertrag sehen verschieden viele
  Bildschirme. Das ist gewollt und muss am Bildschirm erklärt werden, sonst
  liest es sich als Willkür.
- 2026-10-10: Für den Mieterschritt ändert ADR 0328 diese Entscheidung: eine
  auf dem Prüfbildschirm bestätigte Angabe gilt dort als erledigt, gleich wie
  sicher sie gelesen war, und die Vorauszahlung zählt nicht mehr zu den
  Angaben, die den Schritt aufhalten (ADR 0320: keine Pflicht). Aufhalten
  können ihn nur noch geleerte Angaben und solche ohne Abgleichzeile. Für die
  Objektmaske gilt diese Entscheidung unverändert.

## Offene Punkte

- 2026-09-24: Ob `SCHWELLE_KLAR` die richtige Grenze ist, ist nie gemessen
  worden — der offene Punkt steht seit ADR 0091 und wird durch diese
  Entscheidung wichtiger: bisher entschied die Schwelle über eine Markierung,
  künftig über einen ganzen Schritt.
- 2026-09-24: Für die Objektmaske ist der Weg derselbe, aber ihre Pflichtfelder
  kommen aus einem anderen Fragebogen. Ob dort dieselben Zustände anfallen, ist
  nicht nachgesehen.
