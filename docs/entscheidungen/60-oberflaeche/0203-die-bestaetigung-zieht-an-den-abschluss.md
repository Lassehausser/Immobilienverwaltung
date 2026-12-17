---
id: 0203
titel: Bei durchweg klarer Lesung zieht die Bestätigung an den Abschluss
status: entschieden
datum: 2026-09-24
bereich: oberflaeche
betrifft:
  - components/pruefbildschirm.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
  - app/einrichtung/abschluss/page.tsx
  - lib/server/feldabgleich.ts
  - lib/server/uebernahme.ts
grundlage:
verwandt: [0021, 0072, 0094, 0117, 0173, 0198, 0201, 0202]
ersetzt:
geprueft: nein
---

## Kontext

Der Projektinhaber am 2026-09-24, nach den Entscheidungen 0201 und 0202: „das
gleiche soll auch für den Objektscreen gelten und den Prüfbildschirm. wenn alle
pflicht Felder klar gelesen sind können sie auch übersprungen werden weil dann
sind wir uns so sicher das alles passt das einmal bei Abschließen drüberschauen
schon reichen muss."

Für die Objektmaske ist das bereits entschieden: ADR 0202 nennt sie mit.

**Beim Prüfbildschirm liegt der Fall anders, und das ist kein Formalismus.** Er
ist kein Anzeigebildschirm, sondern die einzige Stelle, an der aus einer Lesung
Daten werden: `vertragUebernehmen` hat genau einen Aufrufer
(`components/pruefbildschirm.tsx`), und erst dieser Klick legt Haus, Wohnung und
Mietverhältnis an (ADR 0094). Ihn zu überspringen heißt nicht „ein Bildschirm
weniger", sondern **automatisch übernehmen**.

Drei Befunde aus der Durchsicht am selben Tag:

**Die Bestätigung ist ein Pflichtschritt.** ADR 0094 nennt ihn so, mit Verweis
auf ADR 0002 und 0072: aus einem Vorschlag wird erst dann ein Mietverhältnis,
wenn der Vermieter ihn gesehen und bestätigt hat.

**Eine automatische Übernahme verdirbt die Messung, auf der ADR 0202 steht.**
Bei jeder Übernahme hält der Server fest, was gelesen wurde und was der
Vermieter daraus gemacht hat (`halteFest` in `lib/server/feldabgleich.ts`,
gerufen aus `lib/server/uebernahme.ts`). Ist `eingegeben` gleich
`vorgeschlagen`, lautet der Ausgang `bestaetigt` (`lib/beleg/abgleich.ts`).
Übernähme die Software von selbst, stünde für jedes ungesehene Feld
`bestaetigt` in der Ablage — und genau aus dieser Spalte soll später abzulesen
sein, wie gut das Lesen ist. Die Zahl würde sich selbst schönrechnen, und die
Schwelle aus ADR 0202 stützte sich auf sie.

**Das „drüberschauen beim Abschließen" gibt es noch nicht.** Der Abschluss
zeigt unter „Details ansehen" die Werte je Objekt und je Einheit — von den
Mietverhältnissen aber nur ihre Anzahl (`app/einrichtung/abschluss/page.tsx`).
Kein Mietername, kein Mietbeginn, keine Vorauszahlung, keine Kaltmiete.

## Entscheidung

**Sind alle Pflichtfelder eines gelesenen Vertrags `klar`, entfällt der
Prüfbildschirm — und die Bestätigung verschwindet nicht, sie zieht an den
Abschluss.**

Dafür gilt alles Folgende zusammen; keines davon ist für sich zu haben:

1. **Der Abschluss zeigt die gelesenen Angaben je Mietverhältnis**, nicht nur
   ihre Zahl: Name des Hauptmieters, Mietbeginn, Vorauszahlung, Kaltmiete —
   dieselben Felder, die der Prüfbildschirm gezeigt hätte, und daneben, aus
   welchem Vertrag sie stammen.
2. **Von dort führt ein Weg zum Berichtigen**, je Angabe, wie aus der
   Lückenliste (ADR 0169).
3. **Das Abschließen ist die Bestätigung.** Es ist ohnehin eine ausdrückliche
   Nutzerhandlung; sie trägt jetzt zusätzlich, was sie bestätigt.
4. **Eine ungeprüfte Übernahme wird als solche festgehalten.** Sie darf im
   Feldabgleich nicht wie eine Bestätigung aussehen. Wie das abgelegt wird,
   entscheidet der Kern; gestellt als Issue #390.

**Bei schwacher Lesung bleibt alles, wie es ist.** Dann erscheint der
Prüfbildschirm wie bisher, und dort wird auch wie bisher bestätigt.

## Begründung

Der Vorschlag des Projektinhabers trägt, sobald die Bestätigung einen Ort hat.
Sein Argument ist richtig: wenn die Software sich bei jedem Pflichtfeld sicher
ist, ist es Verschwendung, den Vermieter durch einen Bildschirm je Vertrag zu
schicken, auf dem er nur nickt. Bei zwölf Verträgen sind das zwölf Bildschirme.

Falsch wäre nur, aus „ein Bildschirm weniger" ein „keine Prüfung mehr" zu
machen. Der Unterschied liegt nicht in der Zahl der Klicks, sondern darin, ob
der Vermieter die Werte **einmal gesehen** hat, bevor sie gelten. Einmal am
Ende statt einmal je Vertrag ist genau das, was er vorschlägt, und es erfüllt
ADR 0021.

**Warum nicht die Übernahme selbst an den Abschluss verlegen** und die Werte
bis dahin als Vorschlag liegen lassen — das wäre die sauberste Form, denn dann
bliebe „Übernahme heißt Bestätigung" unberührt. Es geht nicht: zwischen dem
Lesen und dem Abschluss liegt der Schritt „Abrechnung", und die wird **je Haus**
hochgeladen. Ohne Übernahme gibt es kein Haus. Die Übernahme muss früh
geschehen; also muss die Ablage sie als ungeprüft kennzeichnen können.

**Warum alle Pflichtfelder und nicht die meisten.** Ein einziges schwach
gelesenes Feld ist der Fall, für den der Prüfbildschirm da ist. Eine Mehrheit
zu zählen hieße, den Ausreißer zu übergehen — und der Ausreißer ist der Fehler.

## Verworfene Alternativen

**Überspringen ohne Ersatz**, wie zuerst vorgeschlagen. Ausdrücklich erwogen
und vom Projektinhaber selbst verworfen, nachdem die drei Befunde oben
vorlagen. Der Preis wäre: `bestaetigt` im Feldabgleich für Ungesehenes, und ein
falsch gelesener Mietbeginn verschiebt jede Zeitanteilsrechnung — still, ohne
Fehlermeldung.

**Den Prüfbildschirm nur verkürzen**, auf eine Zusammenfassung mit einem
Knopf. Spart den Blick auf die Felder, nicht den Bildschirm; bei zwölf
Verträgen bleiben zwölf Bildschirme. Erwogen und verworfen.

**Die Schwelle heraufsetzen**, statt zu überspringen. Ändert nichts am
Grundfall: auch ein sehr sicher gelesener Vertrag läuft dann durch denselben
Bildschirm.

**Am Abschluss nur die Zahl zeigen und darauf vertrauen**, dass der Vermieter
bei Bedarf in die Objekte geht. Das ist der heutige Zustand und genau der, der
die Bestätigung unsichtbar machen würde.

## Blockiert

Nichts mehr. Beide Sperren sind aufgehoben: der Lesezustand im Bestand mit
Issue #387, die ungeprüfte Übernahme mit #509 (ADR 0206, Issue #390).

## Nächster Schritt

Umgesetzt. Schritt 3 und 4 mit der Prüfseite am Abschluss (ADR 0217), Schritt
1 und 2 mit der Übernahme ohne Prüfbildschirm auf der Seite „Aus den
Verträgen gelesen“ (Issue #390). Offen bleibt nur, was unter „Folgen“ vom
2026-09-30 steht.

## Folgen

- 2026-09-24: Der Abschluss wird länger und trägt mehr Gewicht. Er war seit
  ADR 0169 die Belohnung; er wird zusätzlich die letzte Prüfung. Ob beides auf
  einem Bildschirm zusammengeht, ist offen.
- 2026-09-24: Wer einen sauber gelesenen Vertrag hochlädt, sieht die gelesenen
  Werte zum ersten Mal am Abschluss. Steht dort etwas falsch, ist der Weg
  zurück länger als vom Prüfbildschirm aus.
- 2026-09-29: Belohnung und Prüfung stehen nicht mehr auf einem Bildschirm.
  Der Abschluss ist eine Prüfseite, und die Ankunft folgt danach. Die
  Kaltmiete steht dort im aufklappbaren Teil und nicht offen, anders als in
  Punkt 1 oben. → ADR 0217
- 2026-09-30: Ohne Prüfbildschirm nur, wenn der Vertrag an ein vorhandenes,
  vom Server vorgeschlagenes Objekt geht. Legt er ein neues Objekt an, zeigt
  die Seite den Bildschirm wie bisher: nur dort wird gefragt, ob das Objekt in
  einer Eigentümergemeinschaft liegt, und ohne die Frage stünde es still als
  „keine" da (ADR 0149). Entscheidung des Projektinhabers. In der Einrichtung
  wird damit der erste Vertrag jedes neuen Objekts geprüft, alle weiteren im
  selben Objekt nicht. Übernommen wird von selbst beim Öffnen der Seite, nicht
  auf Knopfdruck, ebenfalls seine Entscheidung. → Issue #390
- 2026-10-12: Der Grund aus der Folge vom 2026-09-30 ist weggefallen. Seit
  ADR 0337 fragt die Prüfseite nicht mehr nach der Eigentümergemeinschaft;
  ein Objekt aus einem Vertrag ist „noch offen“, und die Abrechnung fragt
  danach (#1010, Issue #914). Ob ein Vertrag für ein neues Objekt trotzdem
  auf die Prüfseite geht, entscheidet der Server, wenn er den Weg bestimmt;
  das ist Issue #936, Punkt 4. Auf der Prüfseite selbst ist die Wahl des
  Objekts seit #1015 eine Liste mit dem Eintrag „Neues Objekt“ statt zweier
  Knöpfe (Issue #936, Punkt 6).

## Offene Punkte

- 2026-09-29: **Erledigt: für die eigene Abrechnung entschieden.** Dieselbe
  Regel gilt dort, nur zieht die Bestätigung nicht an den Abschluss, sondern
  in den Schritt „Umlage", der direkt danach kommt und schon auf den gelesenen
  Werten aufbaut. Entscheidung des Projektinhabers. Der Punkt darunter
  beschreibt den Stand davor. → ADR 0216
- 2026-09-24: Für die eigene Abrechnung gibt es einen zweiten Prüfschritt
  („Übernehmen", ADR 0098). Ob dieselbe Regel dort gilt, ist nicht entschieden
  — ihre Felder sind andere, und aus ihr entsteht die Umlagepraxis und kein
  Bestand.
- 2026-09-29: **Erledigt: Belohnung und Prüfung werden getrennt.** Der
  Abschluss ist eine Prüfseite, und die Ankunft folgt auf einem eigenen
  Bildschirm. Entscheidung des Projektinhabers. Der Punkt darunter beschreibt
  den Stand davor. → ADR 0217
- 2026-09-24: Ob der Abschluss die Belohnung und die letzte Prüfung zugleich
  tragen kann, ohne dass eines von beidem verliert, ist nicht gemessen.
