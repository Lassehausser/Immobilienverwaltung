---
id: 0417
titel: Ein klar gelesener Mietvertrag zeigt eine ruhige Zusammenfassung mit „Anlegen“, auch bei neuem Haus, und wo die Prüfmaske bleibt, gibt es eine Zählung für Offenes, vom Server und ohne die Grenze
status: entschieden
datum: 2026-10-22
bereich: produkt
betrifft:
  - lib/rueckfragen.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
  - components/pruefbildschirm.tsx
  - app/einrichtung/upload/mietvertraege/pruefen/page.tsx
grundlage: []
verwandt: [0297, 0306, 0318, 0390, 0416]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1319, Testlauf vom 2026-10-22, Notizen 8, 9, 10 und 16. Am Vertrag der
Wohnung 15 hatte Lasse alle drei Rückfragen beantwortet und bekam danach die
volle Prüfmaske. Notiz 8: „Wenn alles Wichtige klar gelesen wurde, dann sollte
es nicht mehr den Prüfbildschirm geben. Sondern eine andere Art Bildschirm, bei
der die Informationen entweder als Fließtext oder in einem flächenmäßig ruhigen
und kleineren Space aufbereitet sind, sodass man nur noch ‚Anlegen‘ klicken
muss.“

Auf anderen Prüfmasken standen vier Zählungen nebeneinander: „Es sind 5
Angaben offen, mehr als 3.“ (Fragen je Feld, mit der Grenze aus ADR 0297),
„2 Pflichtangaben fehlen“ (leere Pflichtangaben der Seite), „10 von 12 Angaben
gefunden“ (Zeilen mit einem Wert, gleich wie sicher) und „prüfen“ an Zeilen
nach einer eigenen Regel der Seite. Notiz 9: „mehr als 3 ist intern, das geht
den Nutzer nichts an.“ Notiz 16: die Zahlen sollen einheitlich sein und dem
Nutzer helfen. Die Pflichtliste stand zweimal, im Server
(`pflichtfelderVertrag`) und in der Seite (`pflichtangaben`).

Lasse am 2026-10-22: eine Zählung statt vier, „mehr als 3“ weg: „ja“. Klar
gelesen heißt ruhige Zusammenfassung mit „Anlegen“ statt Prüfmaske, auch bei
neuem Haus: „ja“. Die Entscheidung wird als ADR mit dem Bau festgehalten.

Geschrieben hat sie Claude am 2026-10-26 nach dem Lösungsvorschlag im Issue.
Was über Lasses zwei Antworten hinausgeht, steht in den Punkten 2 (was die
Zusammenfassung im Einzelnen zeigt), 4 und 5 und ist **von Claude getroffen,
zur Bestätigung durch Lasse.**

## Entscheidung

**Ein Mietvertrag, dessen Wichtiges klar gelesen ist, zeigt keine Prüfmaske.**

1. **Wann die Zusammenfassung kommt.** Sagt der Server den Weg
   `ohne_pruefseite`, auch mit `objekt_neu`, zeigt die Seite keine Prüfmaske.
   Übernimmt sie den Vertrag nicht von selbst, steht an ihrer Stelle eine
   ruhige Zusammenfassung mit einem Knopf „Anlegen“. Die Prüfmaske kommt nur
   beim Weg `pruefseite`. Die Seite rechnet den Weg nicht selbst nach.
2. **Was die Zusammenfassung zeigt.** Das Gelesene als kurzen Text oder in
   einer kleinen Fläche: Objekt oder Anschrift des neuen Hauses, Lage der
   Einheit, Hauptmieter, Mietbeginn und, wenn gelesen, Mietende, Kaltmiete,
   Vorauszahlungen und Kaution. Kein „prüfen“, keine Zählung, keine Felder.
   „Anlegen“ ist die Übernahme. Ändern lässt sich über einen Weg zur
   Prüfmaske, der nicht im Vordergrund steht.
3. **Eine Zählung für Offenes, vom Server.** Wo die Prüfmaske bleibt, zeigt
   sie die offenen Punkte, die der Server nennt (`offene_punkte` am Stand der
   Fragen), und sonst keine Zahl: kein „x von 12“, kein eigenes „N
   Pflichtangaben fehlen“. „prüfen“ steht nur an den Zeilen dieser Liste.
   Die Pflichtliste gibt es nur im Server.
4. **Ein Punkt ist eine Zeile der Prüfmaske**, mit deren Namen: die Anschrift
   ist ein Punkt und nicht Straße, Nummer, Postleitzahl und Ort; der
   Hauptmieter einer und nicht Vor- und Nachname; eine weitere Person heißt
   „Person 2“ wie ihr Rahmen. Jeder Punkt sagt, ob die Übernahme an ihm
   hängt.
5. **Die Grenze aus ADR 0297 bleibt innen.** Sie zählt weiter Felder und
   entscheidet nur den Weg. Kommt die Prüfmaske ihretwegen, nennt der Grund
   die Zahl der offenen Punkte, mit der Kennung `angaben_zu_pruefen` aus
   `lib/meldungen.ts`: „Im Mietvertrag sind 2 Angaben zu prüfen.“ Die Grenze
   steht in keinem Satz.

Regel 8 bleibt unberührt: „Anlegen“ legt im eigenen Bestand an und schickt
nichts nach außen.

## Begründung

Regel 9 und ADR 0306 sagen es schon für jeden Prüfbildschirm: klar Gelesenes
wird nicht einzeln bestätigt, und ist alles klar, kommt eine Erfolgsmeldung
statt einer Frage. Die volle Maske nach drei beantworteten Fragen widerspricht
dem; der Vermieter sieht zwölf Felder und weiß nicht, was er tun soll.

Eine Zählung aus einer Quelle kann sich nicht widersprechen. Die vier Zahlen
stimmten jede in sich und zählten jede etwas anderes; der Leser kann das nicht
auseinanderhalten. Der Server kennt, was offen ist; die Seite zeigt es.

Punkte nach Zeilen, weil der Vermieter Zeilen sieht. „5 Angaben“ für eine
Anschrift und eine Lage sind zwei Zeilen am Bildschirm.

Die Grenze bleibt, weil sie den Weg trägt (ADR 0297) und sich bewährt hat; nur
gehört sie nicht in den Satz an den Vermieter.

## Verworfene Alternativen

**Die Prüfmaske behalten und nur die Zahlen angleichen.** Löst Notiz 9 und 10,
nicht Notiz 8: bei klar Gelesenem gibt es nichts zu prüfen.

**Die Seite zählt selbst, nach einer gemeinsamen Regel.** Zwei Fassungen
derselben Pflichtliste waren die Ursache. Die Oberfläche rechnet nicht.

**Die Grenze in Punkten statt Feldern zählen.** Dann fragte die Kurzabfrage
öfter nach vier Feldern der Anschrift einzeln. Ob das besser ist, ist nicht
gemessen; die Frage gehört zu ADR 0297.

**Den Grund ganz weglassen.** Dann stünde auf der Prüfmaske nicht, warum sie
kommt. Der Satz trägt dieselbe Zahl wie die Liste, also keine zweite Zählung.

## Folgen

- Server: `standAus` liefert `offene_punkte` bei jedem Weg (`offenePunkte`,
  `PUNKTE_DER_MASKE` in `lib/rueckfragen.ts`), und der Satz mit „mehr als“
  ist ersetzt.
- Oberfläche (Nico): `vertragOhneBlick` folgt dem Weg des Servers; die
  Zusammenfassung ersetzt die Maske bei `ohne_pruefseite`; die Maske zeigt
  nur `offene_punkte`; der Bildschirm kommt in die Liste von
  `components/__tests__/klar-gelesen-fertig.test.ts`. Das Warndreieck aus
  Notiz 16 ist eine Sache der Gestaltung und gehört zum selben Bau.
- Die Namen der Punkte stehen im Server und müssen den Beschriftungen der
  Maske folgen. Ändert die Maske eine, ändert sie sich in `PUNKTE_DER_MASKE`
  mit.
- Der Nachbau `app/anbindung/mock.ts` trägt noch den alten Satz.
- 2026-11-09: Die Zusammenfassung nennt je Zeile die Seite des Vertrags, auf
  der die Angabe steht („Seite 1“), aus der Fundstelle, die der Server
  ohnehin liefert (Issue #1609, Notiz 10: „mir ist nicht ersichtlich, woraus
  die Infos kommen“). Punkt 2 bleibt: kein „prüfen“, keine Zählung, keine
  Sicherheit. Eine Zeile ohne Fundstelle bleibt ohne Seite.

## Offene Punkte

- Ob die Zusammenfassung „Anlegen“ oder „Übernehmen“ heißt: Lasses Notiz sagt
  „Anlegen“; die Prüfmaske sagt „Übernehmen“. Gesetzt ist „Anlegen“.
- Die Punkte 2 (Inhalt im Einzelnen), 4 und 5: von Claude getroffen, zur
  Bestätigung durch Lasse.
