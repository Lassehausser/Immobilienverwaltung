---
id: 0369
titel: Der Abrechnungslauf lässt nichts bestätigen, was nichts bewirkt, prüft das Zahlungskonto schon in Schritt 1, heißt „2025/2026“, wenn das Jahr nicht am 1. Januar beginnt, und hält die Antwort zur Eigentümergemeinschaft als die des Vermieters fest
status: entschieden
datum: 2026-10-15
bereich: produkt
betrifft:
  - lib/server/pruefung.ts
  - lib/server/abrechnung.ts
  - lib/server/ausgang.ts
  - lib/ausgang/angaben.ts
  - lib/server/eigentuemergemeinschaft.ts
  - lib/server/stammdaten.ts
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/eigene-abrechnung-zusammenfassung.ts
  - lib/abfluss.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0066, 0246, 0253, 0307, 0334, 0337, 0338, 0368]
ersetzt: [0136]
geprueft: entfaellt
---

## Kontext

Im Testlauf vom 2026-10-12 hat Lasse die Betriebskostenabrechnung eines
Hauses mit drei Wohnungen bis zu den PDFs durchlaufen (Issue #1040, Notizen
27 bis 34). Außer dem Schlüssel, den ADR 0368 regelt, haben ihn fünf Dinge
aufgehalten:

- **„Stimmt“ je Mietverhältnis.** Schritt 1 zeigt je Mietverhältnis eine Zeile
  mit Knopf „Stimmt“. Gelesen wird nur, ob die Bestätigung da ist; nichts
  rechnet damit, nichts sperrt. Im Abschluss stand dann „Drei Mietverhältnisse
  nicht bestätigt“, obwohl alle drei Abrechnungen freigegeben waren: zwei
  verschiedene Dinge hießen „bestätigt“.
- **Der Abschluss.** Der Kasten „Vor der Freigabe nachsehen“ (eingeführt am
  2026-10-05 ohne Entscheidung) zählte fünf Arten von Punkten auf. Keiner ließ
  sich dort lösen. Die Zeile „Die Frist für den Versand ist abgelaufen“ sagt
  nur, dass man nicht mehr versenden dürfe, und das stimmt wahrscheinlich
  nicht.
- **Das Zahlungskonto.** Dass es fehlt, kam erst beim Erzeugen der PDFs, mit
  allen anderen fehlenden Angaben auf einmal. Lasse: „hätte viel früher kommen
  sollen“, und: „Dass mich das jetzt blockt, ist ärgerlich.“
- **Der Name.** Die Abrechnung 01.08.2025–31.07.2026 hieß „Wirtschaftsjahr
  2025“, und das laufende Jahr stand oben in der Liste.
- **Die Eigentümergemeinschaft.** Lasse wurde gefragt, obwohl er schon „nein“
  gesagt hatte. Die Migration zu ADR 0337 hatte jedes „nein“ auf „noch offen“
  gesetzt, weil sich ein bewusstes „nein“ von der Vorgabe nicht unterscheiden
  ließ.

Entschieden hat Lasse am 2026-10-13 (Fragen 24, 25, 27, 28):

- „‚Stimmt‘ je Mietverhältnis streichen. Der Abschluss zeigt nur, was man dort
  lösen kann, der 45-Tage-Hinweis steht nur im Prüfen.“
- „Zahlungskonto schon im Schritt Prüfen abfragen, mit dem Feld gleich dort.“
- „Name ‚2025/2026‘, wenn das Jahr nicht am 1. Januar beginnt, und ein
  laufendes Jahr steht nicht oben in der Liste.“
- Zur Eigentümergemeinschaft: „festhalten, dass die Antwort von dir kam, damit
  sie nie wieder zurückgesetzt wird.“

Am 2026-10-14: die Zeile je Mietverhältnis bleibt als Anzeige, mit der im
Zeitraum geltenden Stufe (gebaut mit #1080).

Am 2026-10-15 auf die Auslegungsfragen:

- Abschluss: „Die Zeile hilft dem Nutzer so nicht … Grundsätzlich ist der
  Gedanke dazu gut, aber nicht in der Ausführung.“ Der Hinweis zur Frist geht
  als Rechtsfrage nach Issue #1065.
- Konto: ein Hinweis in Schritt 1, „idealerweise übernehmen wir die
  Kontonummer auch aus der vorherigen BKA“; übernommen mit einem Klick.
- Laufendes Jahr in der Liste: das entscheidet die Oberfläche.
- Auch die Finanzen sagen „2025/2026“.

## Entscheidung

**Der Abrechnungslauf lässt nichts bestätigen, was nichts bewirkt, und sagt
so früh wie möglich, was für den Versand fehlt.**

1. **Kein „Stimmt“ je Mietverhältnis.** Die Zeile je Mietverhältnis in
   Schritt 1 ist eine Anzeige: Zeitraum der Nutzung, die im Abrechnungszeitraum
   geltende Vorauszahlung und Personenzahl, bei einem Wechsel jede Stufe mit
   Datum. Es gibt dort keinen Knopf, und der Server führt keine Bestätigung je
   Mietverhältnis mehr.
2. **Der Abschluss zeigt nur, was sich dort lösen lässt.** Der Kasten „Vor der
   Freigabe nachsehen“ entfällt, mit allen seinen Zeilen, auch der zur Frist.
   Ein Hinweis zur Frist kommt erst zurück, wenn geprüft ist, was sie für die
   einzelne Abrechnung bedeutet (Issue #1065). Der Hinweis zur Zahlung in den
   letzten 45 Tagen steht nur im Schritt Prüfen. Ist nichts offen, ist der
   Abschluss kurz.
3. **Das Zahlungskonto wird in Schritt 1 geprüft.** Fehlt es, steht in
   Schritt 1 ein Hinweis mit dem Feld dafür. Er hält die Abrechnung nicht an;
   gesperrt wird weiter erst beim Erzeugen der Dokumente. Mit dem Konto prüft
   Schritt 1 alles, was beim Erzeugen fehlen kann (Profil, Empfänger), mit
   derselben Prüfung wie das Erzeugen. Gespeichert wird das Konto als
   Standardkonto im Profil, wie über die Einstellungen.
4. **Das Konto kommt aus der alten Abrechnung, mit einem Klick.** Das Lesen
   der eigenen Abrechnung liest das Konto, auf das die Mieter zahlen. Fehlt im
   Profil ein Konto und kennt eine übernommene alte Abrechnung des Hauses
   eines, steht es in Schritt 1 vorbelegt, mit Herkunft. Gespeichert wird es
   erst auf den Klick des Vermieters, nie still. Aus dem Mietvertrag wird das
   Konto des Vermieters weiter nicht gelesen.
5. **Der Name nennt beide Jahre, wenn das Jahr nicht am 1. Januar beginnt.**
   Eine Abrechnung über 01.08.2025–31.07.2026 heißt „2025/2026“, eine über
   das Kalenderjahr „2025“. Den Namen liefert der Server, die Oberfläche
   rechnet ihn nicht. Er gilt in den Abrechnungen, auf der Seite des Objekts
   und in den Finanzen. Die Kennung im Link, das gespeicherte Abrechnungsjahr
   und die Zuordnung der Umlagepraxis bleiben, wie sie sind. Wo das laufende
   Jahr in der Liste steht, entscheidet die Oberfläche.
6. **Die Antwort zur Eigentümergemeinschaft ist die des Vermieters.** Mit ihr
   wird festgehalten, dass und wann er sie gegeben hat. Nichts setzt eine
   gegebene Antwort zurück: keine Migration und kein Speichern des Objekts,
   das die Angabe nicht ändert. Gefragt wird in der Abrechnung nur, solange
   der Vermieter nicht geantwortet hat. Ein neues Haus ist „noch offen“
   (ADR 0337, Punkt 1, unverändert); ändern kann er die Antwort am Haus
   jederzeit.

## Begründung

**Eine Bestätigung, die nichts bewirkt, ist ein Knopf zum Wegklicken.** Der
Vermieter liest „Stimmt“ als Pflicht und sucht, was passiert, wenn er es
nicht drückt. Es passiert nichts. Die Zeile als Anzeige behält den Zweck, den
Stand vor dem Rechnen zu zeigen.

**Der Abschluss ist der Ort für das Erfolgserlebnis**, nicht für eine zweite
Liste. Was offen ist, gehört dorthin, wo es sich lösen lässt; im Abschluss
noch einmal aufgezählt, verdoppelt es nur die Sorge.

**Die Frist-Zeile war inhaltlich falsch.** Nach Ablauf der Frist kann der
Vermieter in der Regel keine Nachzahlung mehr verlangen; abrechnen muss er
trotzdem, und ein Guthaben steht dem Mieter weiter zu (rechtlich ungeprüft).
„Abgelaufen“ allein sagt keines davon. Bis das geprüft ist, sagt das Produkt
lieber nichts als etwas Falsches.

**Das Konto früh, aber ohne Sperre.** Ohne Konto lässt sich alles rechnen; es
fehlt erst dem Brief. Früh gesagt, kann der Vermieter es eintragen, während er
ohnehin bei den Angaben ist. Gesperrt erst beim Erzeugen, weil er die
Abrechnung bis dahin ansehen und prüfen können soll. Alle Angaben auf einmal,
damit er nicht nach dem Konto am Profil hängt.

**Das Konto aus der alten Abrechnung, aber nicht still.** Auf der alten
Abrechnung steht das Konto, auf das die Mieter zahlen; es ist die beste Quelle
im Konto. Eine falsch gelesene IBAN schickt aber das Geld der Mieter auf ein
fremdes Konto. Ein Klick kostet wenig und schließt das aus.

**„2025/2026“, weil das Jahr so heißt.** Eine Abrechnung über zwei
Kalenderjahre nach dem ersten zu benennen, verwechselt man mit der des
Kalenderjahres. Die Funktion dafür gibt es schon für die eigenen Abrechnungen.

**Eine Antwort des Vermieters ist ein Aktenvermerk** (ADR 0066). Ohne Herkunft
lässt sie sich von einer Vorgabe nicht unterscheiden, und dann setzt die
nächste Bereinigung sie zurück, wie am 2026-10-10 geschehen.

## Verworfene Alternativen

**„Stimmt“ behalten und eine Wirkung geben**, etwa als Sperre vor der
Freigabe. Die Freigabe je Mietverhältnis in Schritt 3 ist schon die Handlung,
mit der der Vermieter sagt, dass es stimmt (ADR 0066, Regel 8).

**Die Frist-Zeile umformulieren statt streichen.** Ohne geprüfte
Rechtsgrundlage wäre jeder Satz eine Vermutung. Verschoben nach Issue #1065.

**Das fehlende Konto in Schritt 1 als Sperre.** Verworfen von Lasse
(„ärgerlich“): es hält eine Abrechnung an, die sich schon ganz prüfen ließe.

**Das Konto still aus der alten Abrechnung übernehmen**, nach der Regel „klar
gelesen ist fertig“ (Regel 9). Verworfen am 2026-10-15: der Schaden einer
falschen IBAN trifft die Mieter, und die Abrechnung ist nicht der Ort, an dem
der Vermieter ein Konto prüfen würde.

## Folgen

- 2026-10-15: Die Bestätigung je Mietverhältnis (`abrechnung_pruefung`, Art
  `mietverhaeltnis`) wird nicht mehr gelesen; das Feld `bestaetigt` am
  Mietverhältnis der Prüfung entfällt.
- 2026-10-15: Der Fragebogen der eigenen Abrechnung fragt das Konto des
  Vermieters ab. Es greift nur bei neu gelesenen Abrechnungen.
- 2026-10-15: Am Haus steht neben der Angabe zur Eigentümergemeinschaft, wann
  der Vermieter sie gesetzt hat (Migration). Bestand bekommt keinen Wert, er
  wird vor dem nächsten Lauf geleert.
- 2026-10-15: Oberfläche (Nico): Knopf „Stimmt“ und Kasten im Abschluss
  streichen, Feld für das Konto in Schritt 1 mit Vorbelegung, Name vom Server
  an allen Stellen, Platz des laufenden Jahres in der Liste.

- 2026-11-11: Punkt 4 griff nur, wenn weder im Profil noch am Haus ein Konto
  stand. Wer beim ersten Haus das gelesene Konto übernahm, bekam beim zweiten
  keinen Vorschlag mehr, auch wenn dessen alte Abrechnung ein anderes Konto
  nennt, und die Briefe des zweiten Hauses trugen still das Konto des ersten
  (Issue #1568). Entschieden von Lasse: der Vorschlag kommt auch, wenn das
  Haus kein eigenes Konto hat und das gelesene von dem in den Profildaten
  abweicht; dann gespeichert am Haus, nicht im Profil. Gleicht es dem in den
  Profildaten, kommt keiner. Gefragt wird einmal je Haus, gespeichert weiter
  nur auf den Klick des Vermieters.
- 2026-11-12: Gebaut. `zahlungskonto_vorschlag` trägt `ziel`: `profil`
  oder `objekt` (`kontovorschlagMitZiel` in `lib/server/zahlungskonto.ts`,
  verglichen wird die IBAN). Bei `objekt` steht kein Hinweis
  `kein_zahlungskonto`; die heutige Anzeige zeigt den Vorschlag nur neben
  diesem Hinweis und speichert ihn deshalb nie ins Profil. Die Frage fürs
  Haus baut Nico. Getestet in `tests/abrechnungslauf-fragt-frueh.test.ts`.
- 2026-11-12: Die Frage „Zahlen die Mieter auf dieses Bankkonto?“ beim Haus
  (Vorschlag mit `ziel: objekt`) bekommt drei Antworten statt Ja und Nein:
  „Dieses Konto“, „Mein Konto aus den Profildaten“ (mit den letzten Ziffern)
  und „Anderes Konto eingeben“. Jede Antwort speichert das Konto fest am Haus,
  danach kommt die Frage nicht wieder. Folge: ändert sich später das Konto in
  den Profildaten, gilt das für dieses Haus nicht mehr. Entschieden von Lasse
  (Issue #1568): auf die Frage, was Nein bewirken soll, „dann lass uns die
  antwortmöglichkeit ändern“, auf die Frage nach den Knöpfen „Drei Knöpfe“.
  Am Server ist nichts dazu zu bauen: alle drei speichern über `PUT
  /api/objekte/[id]/zahlungskonto`, das Konto aus den Profildaten kommt mit
  `GET /api/profil`. Die Knöpfe baut Nico.

## Offene Punkte

- 2026-10-15: Was die Frist für eine einzelne Abrechnung bedeutet und wie der
  Hinweis lautet, ist eine Rechtsfrage (Issue #1065).
