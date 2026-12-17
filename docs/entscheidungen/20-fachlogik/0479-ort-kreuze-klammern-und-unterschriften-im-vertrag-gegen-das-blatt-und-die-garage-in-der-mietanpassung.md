---
id: 0479
titel: Im Mietvertrag gelten Ort, Kreuz und Betrag erst gegen die Postleitzahl, das Kästchen und die Summe auf dem Blatt, Unterschriften sind keine Mieter, und die Mietanpassung kennt die mitvermieteten Sachen
status: entschieden
datum: 2026-11-09
bereich: fachlogik
betrifft:
  - lib/beleg/vertragsangaben.ts
  - lib/beleg/zwei-betraege.ts
  - lib/beleg/pruefung.ts
  - lib/beleg/mietanpassung-schema.json
  - lib/server/vertragsvorschlag.ts
  - lib/server/plz-tabelle.ts
  - lib/beleg/verankerung.ts
  - lib/server/uebernahme.ts
  - lib/server/mietanpassung.ts
  - lib/server/vertragsanpassungen.ts
  - lib/mietanpassung.ts
grundlage: []
verwandt: [0219, 0228, 0281, 0339, 0390, 0401, 0417, 0427, 0437]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issue #1609, Testlauf „Objekt anlegen“ vom 2026-11-09 mit einem Sammel-Upload
echter Unterlagen. Am Vertrag einer Eigentumswohnung mit Garage musste der
Vermieter fünf von sieben Geldzeilen berichtigen, und eine falsche Zahl stand
als „sicher gelesen“ da. Gemessen am gesicherten Stand des Laufs:

- **Ort.** Handschriftlich „Ort - Ortsteil“; die Texterkennung las den
  Ortsteil mit falschem Anfangsbuchstaben (Wortsicherheit 0,78), das Modell
  übernahm ihn. Das Feld stand auf „prüfen“, ohne Grund und ohne Vorschlag.
  Die Tabelle der Postleitzahlen (`app/plz.ts`) kannte die Postleitzahl und
  wurde nur zum Füllen leerer Felder benutzt.
- **Klammer.** Eine geschweifte Klammer über zwei Zeilen las die
  Texterkennung als „2“. Angezeigt wurde „Vorauszahlung Heizkosten, sicher
  gelesen, 2,00 EUR“. Die Blattprobe aus ADR 0437 prüft nur, ob der Betrag im
  Text steht, und er stand dort.
- **Befristung.** Die Texterkennung hat „☒ unbestimmte Zeit“, das Modell gab
  „befristet“, mit einer Fundstelle, die ein Kreuz setzt, das im Text nicht
  steht.
- **Unterschrift.** Die Zeile „Name (Mieter/in)“ unter der Unterschrift auf
  der letzten Seite wurde als zweite Mieterin gelesen.
- **Summe als Berichtigung.** Die Vorauszahlung 190 € blieb leer:
  `betraegeAnDerStelle` (ADR 0427) fand in der Zeile darunter die gedruckte
  Gesamtmiete 1.165 € und hielt sie für eine Berichtigung. 900 + 75 + 190 sind
  genau 1.165.
- **Eigentumswohnung.** Das Kreuz „Es handelt sich um eine Eigentumswohnung“
  ging nirgends hin; das neue Haus stand ohne Antwort zur
  Eigentümergemeinschaft da.
- **Garage in der Mieterhöhung.** Der Fragebogen der Mietanpassung hat kein
  Feld für Garage oder Stellplatz. Die Summenprobe rechnete nur Kaltmiete und
  Vorauszahlungen und meldete zwei schwere Befunde, deren Differenz genau die
  Garage war, 75 € alt und 85 € neu. Die neue Stufe erbte 75 €.

Lasse am 2026-11-09: Frage 17 (Ort gegen die Tabelle prüfen) „ja“, Frage 18
(Mietanpassung kennt Garage und Stellplatz) „ja“; den Testfall mit
„Eigentumswohnung“ bestätigt.

Die Einzelheiten der Punkte unten hat Claude getroffen. **Von Claude
getroffen, zur Bestätigung durch Lasse.**

## Entscheidung

1. **Der Ort folgt der Postleitzahl.** Sind Postleitzahl und Ort gelesen und
   nennt die Tabelle zur Postleitzahl genau einen Ort, wird verglichen, ohne
   Groß- und Kleinschreibung und mit einfachen Leerzeichen.
   - Gleich: nichts geschieht.
   - Der gelesene Ort beginnt mit dem Ort der Tabelle, und danach folgt ein
     Rest (Ortsteil, abgetrennt durch Leerzeichen, Bindestrich, Komma oder
     „OT“): ist der Ort klar gelesen, bleibt er. Sonst gilt der Ort der
     Tabelle ohne Ortsteil, klar, und ein leichter Hinweis nennt den
     weggelassenen Ortsteil.
   - Der gelesene Ort ist ein anderer: er bleibt stehen, gilt als nicht klar
     gelesen, und der Ort der Tabelle steht als Vorschlag am Feld, mit einem
     Hinweis, der beide nennt.
   Kennt die Tabelle die Postleitzahl nicht oder mehrere Orte zu ihr, bleibt
   alles wie gelesen.
2. **Ein Name aus einer Unterschriftszeile ist kein Mieter**, wenn der
   Vertrag an anderer Stelle einen Mieter nennt. Unterschriftszeile heißt:
   die Fundstelle des Namens trägt die Rolle in Klammern („(Mieter)“,
   „(Mieter/in)“, „(Mieterin)“) oder das Wort „Unterschrift“. Ist er der
   einzige gelesene Name, bleibt er.
3. **Eine einzelne Ziffer ist kein sicherer Betrag.** Ein Mietbetrag unter
   10 €, der im Ausschnitt nur als ganze Zahl ohne Komma und Nachkommastellen
   steht, wird nicht vorbelegt, und ein leichter Hinweis sagt, dass dort ein
   Zeichen des Blattes stehen kann. Ist es eine der beiden Vorauszahlungen und
   steht bei der anderen ein Betrag, gilt die Vorauszahlung als ein Betrag für
   beide (ADR 0281): so liest sich die Klammer über zwei Zeilen.
4. **Bei der Mietzeit entscheidet das Kästchen der Texterkennung.** Steht im
   Text der Seiten vor „unbestimmte Zeit“ und vor der befristeten Wahl („auf
   bestimmte Zeit“, „auf die Dauer“, „befristet“) je ein Kästchen und ist genau
   eines angekreuzt, gilt es. Sagt das Modell etwas anderes, gilt das
   Kästchen, das Feld gilt als nicht klar gelesen, und ein leichter Hinweis
   sagt es. Wird so aus „befristet“ „unbefristet“, fällt ein gelesenes Ende
   weg. Sind beide oder keines angekreuzt, bleibt die Lesung.
5. **Ein angekreuztes „Eigentumswohnung“ macht das neue Haus zur
   Eigentümergemeinschaft.** Das Kästchen wird wie in Punkt 4 im Text der
   Seiten gesucht und steht als Feld `eigentumswohnung` am Vorschlag. Legt die
   Übernahme mit diesem Vertrag ein neues Haus an, entsteht es mit `ist_weg`
   ja. Ein leeres Kästchen oder das gedruckte Wort allein sagt nichts, und ein
   Haus im Bestand wird nicht geändert.
6. **Ist von zwei Beträgen an einer Stelle einer die Summe, ist es keine
   Berichtigung** (zu ADR 0427, Punkt 1). Ergibt der andere Betrag zusammen mit
   den übrigen gelesenen Mietbeträgen (Kaltmiete, Sachen, Vorauszahlungen)
   genau den einen, steht dort die gedruckte Gesamtmiete als Probe: der andere
   gilt, und gefragt wird nicht.
7. **Die Mietanpassung kennt die mitvermieteten Sachen.** Der Fragebogen
   fragt je Sache neben der Wohnung (Garage, Stellplatz und die übrigen Arten
   des Vertrags) die Art und den Betrag alt und neu, mit Fundstelle. Die
   Summenprobe alt und neu rechnet sie mit. Beim Anwenden bekommt die neue
   Stufe für jede gelesene Sache den neuen Betrag, wenn das Mietverhältnis
   genau eine Sache dieser Art hat; sonst erbt sie den bisherigen Betrag wie
   vor dieser Entscheidung. Ändert ein Schreiben nur die Sache, entsteht die
   Stufe mit der Kaltmiete, die am Stichtag gilt.

## Begründung

Jede Regel stützt sich auf etwas, das die Lesung liefert und das Modell nicht
gedeutet hat: die Tabelle der Postleitzahlen, die Kästchen und Ziffern im Text
der Erkennung, die Summe der eigenen Beträge. Das Modell erkennt, der Code
entscheidet (Regel 3). Gerechnet wird nur zum Vergleich in Cent; kein
Betrag entsteht aus einer Rechnung, außer dass eine Stufe ihre Kaltmiete von
der geltenden erbt, wie bisher.

Der Ort der Tabelle ist die Postanschrift. Ein Ortsteil, der nicht klar
gelesen ist, schadet mehr als er nützt: im Lauf hätte er ein Haus mit falschem
Ortsteil angelegt, und der Vergleich mit dem Bestand (ADR 0228) behandelt den
Ortsteil ohnehin nicht als Unterschied.

## Verworfene Alternativen

- **Den Ortsteil aus einem anderen Dokument desselben Mietverhältnisses im
  Stapel übernehmen** (im Issue vorgeschlagen; die Mieterhöhung las ihn
  richtig). Nicht gebaut: welche Dokumente im Stapel zum selben
  Mietverhältnis gehören, steht beim Lesen des Vertrags noch nicht fest, und
  der Ort der Tabelle reicht für die Anschrift.
- **Ein Feld „Eigentumswohnung“ im Fragebogen.** Das Kreuz ist eine Sache der
  Texterkennung, wie das Kreuz der Mietzeit; am Text gilt die Regel auch für
  Verträge, die schon gelesen sind, ohne neuen Aufruf.
- **Die Garage der Mieterhöhung aus der Differenz der Summenprobe ableiten.**
  Eine Differenz kann vieles sein; erst ein gelesener Betrag mit Fundstelle
  ist einer.
- **Bei der Klammer das Modell fragen, ob dort eine Klammer steht.** Ein
  weiterer Aufruf für einen Fall, den eine Ziffer ohne Komma schon verrät.

## Folgen

- `lib/beleg/vertragsangaben.ts` bekommt die reinen Regeln zu Punkt 1 bis 5,
  `lib/beleg/zwei-betraege.ts` die zu Punkt 6. Sie wirken in `baueVorschlag`
  und damit auch für Verträge, die schon gelesen sind.
- Punkt 1 braucht die Tabelle am Server; `lib/server/plz-tabelle.ts` liest
  dieselbe Datei wie die Oberfläche (`app/plz-orte.json`).
- Punkt 7 gilt erst für Schreiben, die nach dieser Entscheidung gelesen oder
  neu gelesen werden; eine ältere Lesung trägt die Liste nicht.
- 2026-11-09: Gebaut ist Punkt 1 im dritten Fall ohne eigenen Vorschlag am
  Feld: der Hinweis nennt beide Orte, und der Vermieter berichtigt das Feld.
  Ein Vorschlag bräuchte ein zweites Vorschlagsfeld neben dem der
  Postleitzahl (`vorschlag_aus_dokument`) und Anzeige dazu.
- 2026-11-10: Nachprüfung des Laufs vom 2026-11-09. Zu Punkt 4: das Kästchen
  darf allein am Ende seiner Zeile stehen und die Wahl auf der nächsten Zeile
  mit Text; die Texterkennung setzt Kästchen oft als eigenen Absatz. Steht
  hinter dem Kästchen auf seiner Zeile noch Text, gilt es nur für diesen.
  Zu Punkt 2: Unterschriftszeile ist auch ein Name, unter dem im Text der
  Seiten die nächste Zeile allein die Rolle trägt („(Mieter/in)“, „Mieter“,
  „Mieterin“, „Unterschrift“, „Unterschrift des Mieters“). An den 198
  Lesungen der Sicherung ändert das genau den Vertrag des Testfalls:
  unbefristet, und eine Mieterin aus dem Vertragskopf.

## Offene Punkte

- Ob ein Ortsteil, der klar gelesen ist, im Objekt stehen soll oder immer der
  Ort der Tabelle gilt.
