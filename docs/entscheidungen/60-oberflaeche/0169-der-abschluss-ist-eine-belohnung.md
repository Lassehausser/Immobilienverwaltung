---
id: 0169
titel: Der Abschluss ist eine Belohnung, kein Formular
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - app/einrichtung/abschluss/page.tsx
  - app/einrichtung/abschluss/vollstaendigkeit.ts
  - app/einrichtung/abschluss/naechste-abrechnung.ts
  - app/feld-fokus.ts
  - components/onboarding/drehendes-haus.tsx
  - components/fortschritt.tsx
  - components/seitenrahmen.tsx
verwandt: [0111, 0144, 0149, 0160, 0165, 0167]
ersetzt:
grundlage:
  - "§ 556 Abs. 3 BGB"
geprueft: nein
---

## Kontext

Der letzte Schritt der Einrichtung war ein Formular. Er zeigte den erfassten
Bestand als Liste, darunter ein Häkchen „Die Daten stimmen." und einen
gesperrten Knopf „Daten bestätigen". Wer eine halbe Stunde lang Objekte,
Einheiten und Mietverhältnisse eingetragen hatte, bekam am Ende eine weitere
Abfrage.

Das Ende einer Aufgabe ist der Teil, an den man sich erinnert. Hier war es der
Teil, der sich am wenigsten nach Ankunft anfühlte.

Dazu drei kleinere Mängel: das Abrechnungsprinzip stand zweimal auf demselben
Bildschirm, die Zählzeile brach mitten im Wort ab („1 Objekt · 1 Einheit · 1"),
und es gab keine Prüfung, ob die Einrichtung überhaupt trägt — der Erfolg
wurde behauptet, nicht festgestellt.

Auftrag des Projektinhabers vom 2026-09-22, mit einer ausgeschriebenen
Gestaltung: ein ruhiges, sich drehendes Haus, der Übergang in die Anwendung,
kein Konfetti.

## Entscheidung

**Der Abschluss zeigt einen Erfolgszustand — aber nur, wenn er einer ist.**

`vollstaendigkeit.ts` prüft sechs Angaben, ohne die keine Abrechnung entstehen
kann: je Objekt die vollständige Anschrift und die Heizungsart, je Einheit die
Wohnfläche, je Mietverhältnis Vor- und Nachname des Hauptmieters, den
Mietbeginn und die Personenzahl. Fehlt etwas, steht statt des Erfolges eine
ruhige Liste mit einem Verweis je Lücke, der in das betroffene Feld springt.

**Steht alles, ist der Bildschirm eine Ankunft:** die Fortschrittsleiste hakt
auch den letzten Schritt ab, darüber baut sich ein Haus auf und dreht sich
langsam, darunter stehen „Alles eingerichtet.", der Name des Objekts, die
Zählzeile und die nächste Frist je Objekt. Die alte Liste bleibt — zugeklappt
hinter „Details ansehen".

**Das Häkchen entfällt.** Der Knopf heißt „Zum Start" und ist sofort klickbar,
auch während das Haus sich noch aufbaut.

**Die Frist rechnet `naechste-abrechnung.ts`**, rein und mit übergebenem Heute:
Abrechnungszeitraum sind zwölf Monate ab dem Beginn des Wirtschaftsjahres, die
Frist zwölf Monate nach dessen Ende. Genommen wird der zuletzt abgelaufene
Zeitraum, solange seine Frist offen ist, sonst der laufende. **Der Fristtag
selbst zählt als offen.**

## Begründung

**Regel 8 gilt hier nicht.** Der Kommentar am alten Bildschirm berief sich auf
sie: „Die Freigabe ist ein Pflichtschritt, keine wegklickbare Abfrage
(Backend-Regel 8)." Regel 8 lautet aber „Kein **Dokument** verlässt das System
ohne Freigabe" und meint den Weg entwurf → geprüft → versendet für einen nach
außen gehenden Artefakt. Die Einrichtung schickt nichts hinaus. Die Freigabe
der Abrechnung bleibt unberührt.

**Ein Häkchen, das nichts prüft, ist keine Prüfung.** „Die Daten stimmen."
konnte jeder setzen, ohne hinzusehen — und es hinderte niemanden, dessen Daten
nicht trugen. Die Prüfung, die dahinter fehlte, steht jetzt da und heißt
`vollstaendigkeit.ts`.

**Sechs Angaben und nicht alle.** `offenePunkteObjekt` und seine Geschwister in
`lib/modell.ts` kennen mehr — Baujahr, Wirtschaftsjahr, Verbrauchsanteil. Sie
melden, ohne aufzuhalten, und das ist seit ADR 0149 gewollt. Hier steht die
kleinere Frage: ohne was kann die **erste Abrechnung** gar nicht entstehen. Die
Liste ist ein Ausschnitt derselben Wahrheit und keine zweite.

**Das Haus ist aus CSS und nicht aus einer Bibliothek.** Acht Flächen brauchen
kein WebGL. Eine Abhängigkeit für ein Schmuckstück wäre teuer bezahlt
(ADR 0005), und `transform-style: preserve-3d` trägt die Form.

**Es sagt nichts.** `aria-hidden`, keine Farbe mit Bedeutung. Was der
Bildschirm mitteilt, steht daneben in Worten — dasselbe Verhältnis wie beim
flachen Haus auf der Objektkarte.

**Die Frist ist neutral formuliert.** Unter acht Wochen wird sie hervorgehoben,
und zwar im Navy des Produkts und nicht in Rot: eine Frist ist eine
Verabredung mit dem Kalender, kein Fehler des Vermieters.

## Verworfene Alternativen

**Konfetti oder ein Erfolgston.** Ausdrücklich nicht gewollt und zur
Gestaltung des Produkts im Widerspruch. Ein Haus, das sich langsam dreht, sagt
dasselbe leiser.

**Die reinen Funktionen nach `lib/onboarding/` und `lib/billing/`**, wie im
Auftrag vorgeschlagen. `.github/CODEOWNERS` weist `/lib/` einem anderen
Eigentümer zu; ein Zweig von hier hätte dort auf eine Freigabe gewartet und
den Bildschirm blockiert. Sie liegen deshalb neben dem Bildschirm, der sie
braucht, und heißen deutsch wie alles andere.

**`/dashboard` als Ziel**, wie im Auftrag genannt. Diese Route gibt es nicht;
die Anwendung beginnt bei `/start`, und die Navigation nennt den Ort „Start".
Ein Knopf, der anders heißt als sein Ziel, widerspricht ADR 0145.

**Das Häkchen behalten und nur den Rest umbauen.** Dann stünde die Belohnung
neben einer Abfrage, und der letzte Eindruck wäre wieder das Formular.

**Den Erfolg immer zeigen und die Lücken daneben.** Ein „Alles eingerichtet."
über einer Liste von Lücken ist eine Unwahrheit mit Fußnote.

## Folgen

- `components/fortschritt.tsx` bekommt `fertig`, `components/seitenrahmen.tsx`
  reicht es durch und nimmt eine `ueberschriftRef` — der Abschluss setzt den
  Fokus dorthin, wenn der Erfolg steht.
- `app/feld-fokus.ts`: `?feld=<name>` an einem Verweis, und die Zielseite
  springt hin. Drei Felder haben dafür einen `name` bekommen (Heizungsart,
  Wohnfläche, Anzahl Personen).
- **Am Bildschirm geprüft, nicht hergeleitet:** der erste Aufbau hat die
  Dachflächen an der Traufe aufgehängt — daraus wurden zwei Flügel neben dem
  Haus. Sie hängen jetzt am First. Und die Maße werden auf drei Stellen
  gerundet, weil React sonst einen Hydration-Mismatch meldet.
- Die Einrichtung endet nicht mehr auf `/einrichtung/fertig`. Die Seite bleibt
  stehen und ist über „Später weitermachen" erreichbar.
- **2026-10-21, berichtigt:** Über „Später weitermachen“ war die Seite nie
  erreichbar. Sie hing nicht am Seitenrahmen und schrieb deshalb nie die
  zuletzt besuchte Seite, auf die der Knopf zeigt. Ihr einziger Verweis,
  „Einrichtung erneut durchlaufen“, führte auf `/einrichtung/konto`, und das
  leitet Angemeldete weiter. Die Seite ist entfernt (#1283).
- **2026-09-22, nachgetragen:** Beide Sprungverweise landeten ins Leere. Das
  gesuchte Feld lag jeweils in einem **zugeklappten** Abschnitt — die
  Einheiten des Bestandes stehen auf `/einrichtung/objekt` zu (Zeile 98), und
  ein vollständiges Mietverhältnis klappt seit ADR 0167 zu. `scrollIntoView`
  und `focus` auf einem Element, das gar nicht im Dokument steht, tun nichts.
  `useFeldFokus` gibt den gesuchten Namen jetzt zurück, und beide Seiten
  machen damit auf, bevor gesprungen wird. Nur die Seite weiß, was bei ihr
  zugeklappt ist.
- **2026-09-22, nachgetragen:** Eine fehlende Personenzahl fällt jetzt auch im
  Schritt „Mieter" auf (`plausibilitaet`). Vorher beanstandete sie nur der
  Abschluss — die Karte war deshalb dort eingeklappt, und der Vermieter suchte
  die Angabe in einem Abschnitt, der zu war. Die beiden Bildschirme sagen jetzt
  dasselbe.
- **2026-09-22, nachgetragen:** „Später weitermachen" stand trotzdem noch in
  der Fußzeile — es kommt nicht als Eigenschaft, sondern aus einem Kontext,
  den `Seitenrahmen` für jeden Schritt setzt. `Fusszeile` nimmt jetzt
  `ohneAusgang`. Aufgefallen ist es erst am Bildschirm, nachdem die Änderung
  schon zusammengeführt war.

- **2026-09-22, nachgetragen:** Die Sprungverweise führten in eine Sackgasse.
  Der Schritt „Objekt" speichert **erst beim Druck auf „Weiter"** und schickt
  danach weiter in den Ablauf. Wer aus der Lückenliste kam, die Wohnfläche
  eintrug und zurückging, hatte nichts gespeichert — die Lücke stand
  unverändert da, und der Erfolgszustand war für ihn unerreichbar. Genau das
  hat der Projektinhaber dreimal gemeldet („ich kann es immer noch nicht
  sehen"), und ich habe zweimal auf die Daten verwiesen statt auf den Weg.
  Die Verweise tragen jetzt `&zurueck=abschluss`; beide Zielseiten kehren nach
  dem Speichern dorthin zurück, und ihr Knopf heißt dann „Speichern und zurück
  zum Abschluss".

- **2026-09-23:** Der **erste Absatz** der Entscheidung oben gilt nicht mehr.
  `vollstaendigkeit.ts` prüft **drei** Angaben statt sechs: Anschrift, Name
  des Hauptmieters, Mietbeginn. Heizungsart, Wohnfläche und Personenzahl
  sind im Lauf des Tages aus der Einrichtung herausgenommen worden
  (ADR 0183, ADR 0184, Durchsicht von #362), und diese Datei war die letzte
  Stelle, die sie noch verlangte — der Vermieter kam durch die Einrichtung
  und stand am Ende trotzdem vor der Lückenliste. → ADR 0188

  Alles Übrige an dieser Entscheidung steht unverändert: der Erfolgszustand,
  das Haus, die zugeklappten Details, der Knopf und die Fristrechnung.

- **2026-09-29:** Der Erfolgszustand, das Haus, die zugeklappten Details und
  der Knopf „Zum Start" gelten am Abschluss nicht mehr. Der Abschluss ist
  jetzt eine Prüfseite, und Haus und „Zum Start" stehen auf einem eigenen
  Ankunftsbildschirm danach. Weiter gelten die Vollständigkeitsprüfung, der
  Verzicht auf das Häkchen und die Fristrechnung. → ADR 0217

## Offene Punkte

- **2026-09-22:** Die Frist beruht auf § 556 Abs. 3 BGB und ist **nicht
  anwaltlich geprüft**. Sie steht als Datum auf dem Bildschirm, ohne den
  Paragraphen zu nennen.
- **2026-09-22:** `naechste-abrechnung.ts` rechnet Kalenderarithmetik, die
  `lib/abrechnung/zeit.ts` in Teilen schon kann. Zusammenzulegen hieße, in
  einen fremden Eigentumsbereich zu schreiben; wenn die Frist einmal am Server
  gebraucht wird, gehört sie dorthin und nicht hierher.
- **2026-09-22:** Der Erfolgszustand ist mit echten Daten noch nicht gesehen
  worden — die Sitzung im Vorführbaum war abgelaufen. Geprüft sind die
  Bausteine einzeln: das Haus am Bildschirm, beide Funktionen über 29 Tests.
