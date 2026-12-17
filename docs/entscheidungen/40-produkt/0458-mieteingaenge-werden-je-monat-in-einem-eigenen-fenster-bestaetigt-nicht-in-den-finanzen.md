---
id: 0458
titel: Mieteingänge werden je Mietverhältnis und Monat in einem eigenen Fenster bestätigt, nicht in den Finanzen; was das Bankkonto zeigt, steht ohne Klick da, alles andere bestätigt ein Klick auf „bezahlt“ sofort
status: entschieden
datum: 2026-11-04
bereich: produkt
betrifft:
  - components/mieteingaenge-karte.tsx
  - components/start-uebersicht.tsx
  - components/finanzen-ansicht.tsx
  - components/miete-bestaetigen.tsx
  - lib/server/finanzen.ts
  - lib/finanzen/kennzahlen.ts
  - lib/server/pruefung.ts
  - lib/zahlungen.ts
  - app/api/
  - supabase/migrations/
  - tests/isolation.test.ts
grundlage: []
verwandt: [0061, 0109, 0157, 0171, 0303, 0353, 0393, 0399, 0457]
ersetzt: 0399
geprueft: entfaellt
---

## Kontext

ADR 0399 vom 2026-10-18 legt fest: ohne Bankanbindung fragen die Finanzen
dezent nach der gezahlten Miete, je Mietverhältnis und Abrechnungsjahr, mit
„vollständig gezahlt“ oder einem Betrag. Gespeichert wird das an der Zeile
`zahlung` mit `umfang = 'miete'` und `miete_bestaetigt_bis`, eine Zeile je
Mietverhältnis und Zeitraumende (Migration 0140). Offen blieb dort, ob die
Frage mit jedem neuen Monat wiederkommt.

Am 2026-11-03 und 2026-11-04 hat der Projektinhaber beim Entwurf der Zentrale
(ADR 0457) den Mieteingang neu bestimmt. Wörtlich:

- „Was fehlt bei der Zentrale ist Zahlungseingänge, das wird monatlich
  überprüft und der Vermieter möchte wissen, wenn das nicht passiert ist.
  Hier müssen wir ein Wording bauen, wenn der Vermieter seine Bank angebunden
  hat oder wenn er die Zahlungseingänge manuell überprüft.“
- „Ich glaube, es würde Sinn machen, einen dedicated Screen zu bauen, der die
  Mieteingänge überwacht und sie im manuellen Modus (oder in einem hybriden
  bei z. B. Kontentrennung) bestätigbar macht. Das könnte eine Art Pop-up
  sein mit entweder allen Objekten oder, wenn man vom Objektbildschirm zu den
  Mieten navigiert, nur für dieses Objekt. Das Objekt sollte oben filterbar
  sein.“
- „In Finanzen sollten sie meiner Meinung nach nicht sein, weil die
  Mieteingangsüberwachung eher eine admin- bzw. operative tagesgeschäftliche
  Sache ist als eine Finanzsache. Man kann es aber auch von der Finanzseite
  verlinken.“
- Zum Entwurf danach: „eingegangen sollte bezahlt heißen, und es sollte ein
  Button sein, rund, der grün wird, wenn man ihn klickt“; „Übernehmen gibt es
  nicht, sobald es geklickt wurde, ist bezahlt, und wenn es entklickt ist,
  wird wieder nicht bezahlt im System“; „Konto 01.10. sollte überwiesen 01.10.
  heißen“; „Bitte einen Zeitfilter bauen, alle offenen (Hierarchie Monat,
  Objekte)“; ein Kreuz oben zum Schließen; die Auswahllisten neben der
  Überschrift; Streifen statt Linien, „aber nicht neu anfangen, wenn sich das
  Objekt ändert“; die Knöpfe und die Beträge nach rechts.

Am Stand von `main` bc9bb45e nachgesehen: Ein einzelner Monat lässt sich
heute nicht als bezahlt oder fehlend speichern; `miete_bestaetigt_bis` hält
nur, bis wann ein Jahr lückenlos bestätigt ist. Ein Bankkonto ist nicht
angebunden (#1509), und `bankkonto` kennt kein Objekt (Migration 0023).

## Entscheidung

**Ob die Miete eines Monats bezahlt ist, sieht und bestätigt der Vermieter im
Fenster „Mieteingänge“, je Mietverhältnis und Monat. Was das Bankkonto als
Überweisung zeigt, steht ohne Klick da; alles andere bestätigt ein Klick auf
„bezahlt“, und der gilt sofort.**

1. **Der Ort ist ein eigenes Fenster über der Seite, nicht die Finanzen.** Es
   öffnet aus der Kachel „Mieteingang“ der Zentrale mit allen Objekten und
   von der Objektseite mit diesem Objekt vorgewählt. Die Finanzen dürfen
   dorthin verweisen. Die Frage „Miete ‹Jahr› noch nicht bestätigt“ in den
   Finanzen entfällt, sobald das Fenster Daten hat.
2. **Je Mietverhältnis und Monat**, nicht mehr je Abrechnungsjahr. „Bezahlt“
   heißt: die vereinbarte Miete dieses Monats, Kaltmiete und Vorauszahlung,
   ist eingegangen.
3. **Beide Wege in einer Liste, ohne Einstellung.** Steht die Zahlung auf dem
   verbundenen Bankkonto, steht in der Zeile „überwiesen ‹TT.MM.›“ und es
   gibt nichts zu klicken. Jede andere Zeile trägt den Knopf „bezahlt“. Wer
   getrennte Konten hat und nur eines verbindet, braucht dafür nichts
   einzustellen.
4. **Ein Klick gilt sofort**, ein zweiter nimmt ihn zurück. Es gibt kein
   „Übernehmen“. Je Monat setzt „Alle bezahlt“ alle Knöpfe dieses Monats,
   „Alle zurücksetzen“ nimmt sie zurück. Ein Knopf, der nicht gesetzt ist,
   heißt: nicht bezahlt.
5. **Aufbau.** In einer Zeile die Überschrift „Mieteingänge“, die Liste der
   Zeit („Alle offenen Monate“ zuerst, dann jeder Monat), die Liste der
   Objekte („Alle Objekte“ zuerst) und ein Kreuz zum Schließen. Gegliedert
   wird Monat, darin Objekt, darin Mieter; zuerst alle Objekte im neuesten
   offenen Monat, dann im Monat davor. Je Monat stehen „x von n bezahlt“ und
   „Alle bezahlt“. Drei Spalten: Mieter (Name und Einheit), Gesamtmiete,
   Bezahlt; die Zeilen getrennt durch Streifen, gezählt durch den ganzen
   Monat; Gesamtmiete und Bezahlt rechtsbündig und nah beieinander.
   Welche Monate „offen“ sind, steht beim Öffnen fest, damit ein gerade
   bezahlter Monat nicht unter der Hand verschwindet.
6. **„bezahlt“ ist ein runder Knopf, der grün wird, wenn er gesetzt ist.**
   Das weicht vom Designsystem ab, das gewählte Bedienelemente in Navy zeigt;
   Grün sagt hier dasselbe wie die Marke „überwiesen“ daneben.
7. **Was gegen das Soll steht, und was vorgeht**, bleibt wie in ADR 0399,
   Punkte 4 bis 6, je Monat gelesen:
   - ein bezahlter Monat steht mit der vereinbarten Gesamtmiete als Eingang
     gegen Kaltmiete und Vorauszahlung dieses Monats;
   - ein bezahlter Monat gilt auch für die Vorauszahlung dieses Monats im
     Schritt Kosten der Abrechnung; umgekehrt sagt eine dort bestätigte
     Vorauszahlung nichts über die Kaltmiete;
   - ist nichts bekannt, ist das Eingegangene unbekannt und nicht null
     (ADR 0157, Punkt 4);
   - Einzelzahlungen vom Bankkonto gehen vor und werden mit einer Bestätigung
     von Hand nie addiert (ADR 0157, Punkt 3).

## Begründung

**Tagesgeschäft, nicht Auswertung.** Die Finanzen beantworten, was ein Haus
einbringt (ADR 0109). Ob die Miete von gestern da ist, ist eine Frage des
laufenden Betriebs, die jeden Monat kommt und eine Handlung verlangt. Ein
Fenster über der Zentrale und der Objektseite hält sie dort, wo der
Vermieter ohnehin anfängt, und verlangt keinen Wechsel des Bereichs
(Projektinhaber).

**Je Monat, weil so geprüft wird.** Der Vermieter sieht sein Konto monatlich
an und will wissen, wenn eine Miete ausbleibt. Eine Bestätigung je Jahr
sagt im März nichts darüber, ob der Februar fehlt; ADR 0399 ließ genau das
offen.

**Ein Klick ohne „Übernehmen“**, weil jede Zeile für sich wahr oder falsch ist
und nichts zusammen gespeichert werden muss. Ein vergessenes „Übernehmen“
hätte stillschweigend nichts gespeichert.

**Beide Wege in einer Liste**, weil die Frage dieselbe ist und nur die
Antwort woanders herkommt. Eine Einstellung je Objekt oder Konto müsste der
Vermieter pflegen, und das Bankkonto kennt sein Objekt nicht.

## Verworfene Alternativen

- **Die Bestätigung in den Finanzen, je Jahr** (ADR 0399). Siehe Begründung.
- **Ein „Übernehmen“ unten im Fenster** (erste Fassung des Entwurfs).
  Verworfen vom Projektinhaber.
- **Ein Kontrollkästchen „eingegangen“.** Ersetzt durch den Knopf „bezahlt“.
- **„Konto ‹TT.MM.›“** als Marke der Bankzeile. Ersetzt durch „überwiesen“.
- **Linien zwischen den Spalten, jede Zeile als Karte, nur Abstand.** Alle
  drei im Entwurf gezeigt; gewählt wurden Streifen.
- **Ein Schalter oder Segment-Umschalter für „alle Objekte“.** Das
  Designsystem kennt keinen Segment-Umschalter, und ein Schalter ist für
  Ja/Nein-Einstellungen, die sofort gelten. Die Objekte stehen wie auf der
  Seite Dokumente in einer Liste mit „Alle Objekte“ als erstem Eintrag.

## Folgen

- Das Fenster ist gebaut (`components/mieteingaenge-karte.tsx`), aber ohne
  Daten: der Server kennt keinen Monat. Bis dahin ist es nirgends
  erreichbar, die Kachel der Zentrale steht nicht da (ADR 0457), und die
  Finanzen fragen weiter je Jahr wie nach ADR 0399.
- Am Server braucht es: einen Platz für „bezahlt“ je Mietverhältnis und
  Monat, mit Zugriffsregel und Isolationstest im selben Commit (Regel 6);
  eine Route zum Setzen und Zurücknehmen, auch für mehrere auf einmal; die
  Zeilen des Fensters und den Wert der Kachel mit Monat, Soll, Bankeingang
  und Bestätigung; und die Übernahme der bisherigen Jahresbestätigungen.
  Beschrieben im Issue zu dieser Entscheidung.
- Die Rechnungen gegen das Soll (`lib/finanzen/kennzahlen.ts`) und der
  Schritt Kosten (`lib/server/pruefung.ts`) lesen dann Monate statt einer
  Jahressumme.

## Offene Punkte

- Ein Betrag statt „bezahlt“, wenn nur ein Teil eingegangen ist. ADR 0399
  ließ ihn zu; das Fenster hat dafür heute keinen Weg. Nicht entschieden.
- Ab welchem Tag ein Monat fällig und damit „offen“ ist. Die
  Rechtsgrundlage dafür ist nicht geprüft.
- Wie eine Überweisung vom Bankkonto einem Mietverhältnis zugeordnet wird,
  und wie eine Gesamtzahlung auf Kaltmiete und Vorauszahlung aufgeteilt
  wird, bleibt bei #1509, #502 und ADR 0303.
- Die Annahme „seit der letzten Bestätigung alles bezahlt“ (#1234, ADR 0399,
  Folgen vom 2026-10-18) muss je Monat neu gelesen werden.
- Der Einstieg auf der Objektseite und der Verweis aus den Finanzen sind
  noch nicht gebaut.
- Die Monatsentscheidung ist aus dem Entwurf des Projektinhabers abgeleitet
  („das wird monatlich überprüft“, Zeitfilter nach Monaten); die Frage, ob
  „vollständig gezahlt“ künftig nur noch einen Monat gilt, hat er nicht
  eigens beantwortet. Zur Bestätigung.
- 2026-11-04: Entschieden in ADR 0466: die Fälligkeit (nach dem dritten
  Werktag), dass „bezahlt“ genau einen Monat meint, wie die
  Jahresbestätigungen als Monate gelten, und wie die Annahme aus #1234 je
  Monat gelesen wird. Ein Betrag bei Teilzahlung bleibt offen.
