---
id: 0265
titel: Was überschrieben, gelesen oder abgewiesen wird, bleibt nachvollziehbar
status: entschieden
datum: 2026-10-02
bereich: betrieb
betrifft:
  - supabase/migrations/0084_verlauf.sql
  - supabase/migrations/0103_zuordnung_vorbelegt.sql
  - lib/server/modell.ts
  - lib/server/belege.ts
  - lib/server/beiseite.ts
  - lib/server/supabase.ts
  - lib/server/protokoll.ts
  - lib/server/mietanpassung.ts
  - lib/server/stammdaten.ts
  - lib/server/bestaetigen.ts
  - lib/beleg/verarbeitung.ts
  - scripts/schema.mjs
  - scripts/laeufe.mjs
  - lib/server/einrichtungsvermerk.ts
  - app/api/einrichtung/vermerk/route.ts
  - app/api/
grundlage: []
verwandt: [0026, 0051, 0068, 0173, 0213, 0264]
ersetzt:
geprueft: entfaellt
---

## Kontext

Lasse und Nico messen an ihren Testläufen, wie gut die Software liest und
zuordnet und wo ein Vermieter hängen bleibt. ADR 0264 hebt einen Lauf vor dem
Zurücksetzen auf. Aufheben lässt sich aber nur, was die Anwendung vorher
gespeichert hat. Zwei Durchsichten am 2026-10-02 haben gezählt, was fehlt:
rund fünfunddreißig Stellen, die meisten in drei Mustern.

- **Überschrieben oder gelöscht ohne Spur.**
  - Ein entfernter oder abgespaltener Beleg nahm seine Lesungen, Abgleiche und
    seine Datei mit, und das sind meist die schlecht gelesenen.
  - Eine zurückgenommene Bestätigung nahm ihre Kostenzeilen mit.
  - Ein zweites Speichern von Profil, Mietverhältnissen, Mietern, Stufen,
    Umlagepraxis oder Finanzierung ersetzte den Wert davor.
  - Eine abgelehnte Zustimmung überschrieb die verlangte Miete.
- **Gelesen, aber nur halb festgehalten.**
  - Vom ersten Durchgang blieb nur die Art. Bei `nur-eingeordnet` blieb nicht
    einmal die Antwort, obwohl sie bezahlt war.
  - Mit welcher Fassung von Fragebogen und Code gelesen wurde, wie lange ein
    Aufruf dauerte und wie oft er wiederholt wurde, stand nirgends.
  - Welches Objekt einer Rechnung beim Lesen vorgeschlagen wurde, stand nur in
    der Antwort.
  - Beim Erhöhungsschreiben gab es weder Feld- noch Zuordnungsabgleich.
- **Abgewiesen ohne Spur.** Keine 4xx-Absage und keine Ursache eines
  Serverfehlers kam in die Datenbank. Die Ursache stand nur auf der Konsole des
  Rechners, auf dem der Server lief.

## Entscheidung

1. **Ein Verlauf hält den Stand jeder Zeile vor einer Änderung oder Löschung
   fest**, sobald dabei ein vorhandener Wert verschwindet. Wer nur leere
   Felder füllt, verliert nichts. Das übernimmt ein Auslöser auf jeder Tabelle
   in `public`, auch für alles, was per Kaskade geht. Beim Mietverhältnis kommen seine Zuordnungen
   mit. Nicht beim Löschen des Kontos. Lesen darf der Eigentümer, schreiben
   niemand außer dem Auslöser. `schema.mjs --pruefe` meldet jede Tabelle ohne
   ihn.
2. **Eine Lesung trägt außerdem**:
   - den ersten Durchgang samt seiner Rohantwort;
   - die Fassung: Modell, Endpunkt, Prüfsumme jedes Fragebogens und
     Code-Stand;
   - jeden Aufruf mit Dauer, Versuchen, Zustand, Fehler, Seiten und Größe;
   - das beim Lesen vorgeschlagene Objekt.
3. **Gemessen wird auch**:
   - ob ein Beleg aus dem Eingang dem vorgeschlagenen Objekt zugeordnet wurde,
     als Zuordnungsabgleich `haus`;
   - bei einem angewendeten Erhöhungsschreiben, was gelesen und was
     eingetragen wurde (Feldabgleich `mietanpassung`);
   - welches Mietverhältnis vorgeschlagen und welches gewählt war
     (Zuordnungsabgleich `mietverhaeltnis`).
4. **Die Datei eines entfernten Belegs wird beiseitegelegt**, unter
   `<konto>/entfernt/`, und nicht gelöscht. Ebenso die Dateien eines
   gelöschten Objekts.
5. **Jede Absage einer angemeldeten Anfrage steht im Protokoll**, als
   `anfrage.abgewiesen` oder `anfrage.gescheitert`, mit Methode, Pfad, Code,
   Feld und Meldung. Geschrieben wird sie an einer Stelle, `antwortFehler`.
   Bei einem Serverfehler steht die Ursache im Wortlaut da. Auf dem
   Bildschirm bleibt der allgemeine Satz aus Issue #348. Das Protokoll zeigt
   die Oberfläche nicht, und lesen kann es nur der Eigentümer selbst.
6. **Die beiden Handlungen ohne Vermerk bekommen einen**: die Mietanpassung von
   Hand und die Antwort auf die Zustimmung.
7. **Nicht gemessen wird die Wahl zwischen Hochladen und Selbsteingeben.**
   Lasse und Nico testen beide Wege, die Zahl sagte über ihre Konten nichts.

## Begründung

**Der Verlauf steht neben dem Protokoll, nicht an seiner Stelle.** Migration
0026 hat einen Auslöser als Protokoll verworfen, weil er „mehr fängt und
weniger sagt“: Aus zwanzig Zeilenänderungen geht die Handlung nicht hervor.
Das gilt weiter. Das Protokoll sagt, was getan wurde. Der Verlauf sagt, was
vorher dastand. Diese zweite Frage kann das Protokoll nicht beantworten, und
genau sie fehlt bei jedem der gefundenen Fälle.

**Ein Auslöser statt zwanzig Stellen in der Anwendung.** Die Verluste kamen
über Kaskaden und über Ersetzen statt Abgleichen. Die Anwendung sieht davon
nur den Anfang. Eine Regel in der Anwendung hätte an jedem Schreibweg
nachgezogen werden müssen. Dieselbe Begründung trägt Migration 0058.

**Die Messung bleibt die Nebensache** (ADR 0068, ADR 0173). Kein neuer Vermerk
und kein neuer Abgleich kann eine Handlung kippen. Nur der Auslöser läuft in
derselben Transaktion, denn ein Verlauf, der neben der Änderung herläuft,
könnte sie verpassen.

**Nicht beim Löschen des Kontos.** Wer sein Konto löscht, will nichts
zurücklassen. Ein Testkonto wird vorher archiviert (ADR 0264). Deshalb
verträgt sich der Verlauf auch mit der Zählung beim Zurücksetzen.

**Die Wahl des Wegs bleibt ungemessen** (Lasse am 2026-10-02). An zwei
Testkonten, die beide Wege absichtlich gehen, misst sie das Testen und nicht
den Vermieter.

## Verworfene Alternativen

**Den Verlauf in der Anwendung schreiben, je Schreibweg.** Verworfen, weil
die Kaskaden an ihr vorbeigehen und jede neue Route ihn vergessen könnte.

**Einen Auslöser nach dem Schreiben (`after`).** Verworfen, weil beim Löschen
eines Mietverhältnisses die Kaskade auf seine Zuordnungen vorher läuft. Die
Mieter eines gelöschten Vertrags wären verloren.

**Das Protokoll um Vorher-Werte erweitern.** Verworfen, weil jede Route sie
selbst zusammenstellen müsste. Die Kaskaden blieben trotzdem unsichtbar.

**Entfernte Dateien in einen eigenen Eimer verschieben.** Verworfen, weil ein
Ordner im Konto dieselbe Zugriffsregel trägt, beim Zurücksetzen mitarchiviert
wird und mit dem Konto geht, ohne dass eine neue Regel nötig ist.

**Absagen über `instrumentation.ts` oder eine Middleware.** Verworfen, weil
beide die Absage nicht kennen. Die erste sieht nur geworfene Fehler, die
zweite nur die Anfrage.

## Folgen

- Gespeichert wird mehr, auch echte Mieterdaten, die gelöscht wurden. Für die
  Testkonten ist das der Zweck.
- Jede Tabelle in `public` braucht den Auslöser. Eine neue Migration mit einer
  neuen Tabelle legt ihn mit an, sonst ist `schema.mjs --pruefe` rot.
- `antwortFehler` nimmt die Anfrage als zweiten Wert. Alle Routen geben sie
  mit; eine Absage ohne sie wird nicht vermerkt.
- Der Vermerk einer Absage wird nicht abgewartet. Endet ein Prozess sofort nach
  der Antwort, kann er fehlen. Das betrifft die Serverumgebung, nicht `next dev`.
- Der Code-Stand ist der des Servers beim Start, auf Vercel aus der Umgebung.
  Ein Wechsel des Zweigs unter einem laufenden `next dev` bleibt unbemerkt.
- Die Route `/api/konto/zuruecksetzen` (#421) ist entfernt. Zurückgesetzt wird
  nur noch mit dem Befehl aus ADR 0264. Damit ist ihr offener Punkt dort
  erledigt.
- 2026-10-07, Issue #794, Lasse: **Der Zuordnungsabgleich `haus` unterscheidet
  „vorbelegt“ von „gesehen und genommen“.** Im Lauf vom 2026-10-06 stand
  `bestaetigt` bei vier Rechnungen, deren Vorschlag nie gezeigt war: das
  einzige Objekt des Kontos stand schon im Feld. Die Spalte `vorbelegt`
  (Migration 0103) sagt, ob das gewaehlte Objekt beim Oeffnen schon im Feld
  stand. Nur die Seite weiss das; sie meldet es beim Zuordnen und Bestaetigen
  (`objekt_vorbelegt`), sonst bleibt die Spalte leer. Verglichen wird weiter
  mit dem Vorschlag beim Lesen; nach „Haus anlegen“ steht dort deshalb
  `ohne_vorschlag_gewaehlt`, auch wenn die Liste das neue Haus sicher erkannt
  hat.

- 2026-10-09: Der Verlauf ist seit ADR 0330 auch ein Weg zurück. Ein
  entferntes Dokument wird aus ihm und aus `entfernt/` zurückgeholt, eine
  Viertelstunde lang. Eine Frist zum wirklichen Löschen (offener Punkt
  Aufbewahrung) muss diese Viertelstunde abwarten.

2026-10-10 Was in der Einrichtung nur im Browser lag, kann jetzt auf den
Server (Issue #617, Punkte 3 und 4): `POST /api/einrichtung/vermerk` schreibt
ins Protokoll, dass eine Seite der Einrichtung besucht, eine Prüfseite ohne
Übernahme verlassen oder „Später weitermachen“ gewählt wurde
(`einrichtung.seite_besucht`, `einrichtung.pruefseite_verlassen`,
`einrichtung.spaeter_weitermachen`). Aus der Folge der Vermerke ergeben sich
die Reihenfolge der Schritte und die Verweildauer. Lasse hat das am
2026-10-10 entschieden, auch damit sich mit externen Testern nachvollziehen
lässt, wo ein Vermieter hängen bleibt. Ein Vermerk enthält nur die Seite aus
einer festen Liste und höchstens die Kennung eines Dokuments, nie Eingaben,
Parameter oder freien Text; alles andere weist der Server ab
(`lib/server/einrichtungsvermerk.ts`). Abgesichert durch
`lib/server/__tests__/einrichtungsvermerk.test.ts`, die auch prüft, dass die
Liste jede Seite unter `app/einrichtung/` kennt.

## Offene Punkte

- **Aufbewahrung.** Der Verlauf und die beiseitegelegten Dateien halten auch
  fest, was ein Vermieter löscht. Bevor das Produkt Vermieter außer Lasse und
  Nico hat, braucht es eine Frist und einen Weg, Gelöschtes wirklich zu
  löschen. Rechtlich ist das ungeprüft.
- **Was nur im Browser liegt**, bleibt ungemessen, bis die Oberfläche es
  schickt. Dazu gehören:
  - die Antwort auf den Vermieter-Hinweis (die Route `hinweisantwort` gibt es,
    die Oberfläche ruft sie nicht);
  - die Reihenfolge der Schritte und die Verweildauer;
  - abgebrochene Prüfbildschirme;
  - Tour und Entwürfe.
  Das geht als Wunsch an die Oberfläche.
- **Halb gelesene Dokumente.** Beim Lesen nach bestätigter Art werden die
  Lesungen bezahlter Blätter verworfen, wenn ein späteres scheitert. Ihre
  Aufrufe stehen jetzt an der Fehllesung des Kopfes, ihre Ergebnisse nicht.
- **Eine neue Tabelle ohne `benutzer_id` und ohne `mietverhaeltnis_id`**
  bekommt den Auslöser, aber der Auslöser findet kein Konto und lässt sie
  still aus. `schema.mjs --pruefe` prüft nur, dass er hängt, nicht dass er
  etwas erfasst. Heute trifft das allein den Katalog `mietsache_art`.
- **Absagen ohne Anmeldung** (abgelaufene Sitzung, falsches Passwort) haben
  kein Konto, an dem sie hängen könnten, und bleiben ungezählt (ADR 0068).
- **Fachlich offen:** Ob eine abgelehnte Zustimmung die verlangte Miete
  überschreiben soll, statt sie neben der vereinbarten zu führen. Der Verlauf
  hält sie jetzt fest. Ob die Abrechnung sie braucht, ist nicht geprüft.
- 2026-10-10: **Reihenfolge und abgebrochene Prüfbildschirme** aus dem
  zweiten Punkt: die Serverhälfte steht (Folgen vom 2026-10-10), die
  Oberfläche ruft sie noch nicht.
- 2026-10-10: **Externe Tester.** Die Vermerke aus der Einrichtung sind
  Nutzungsdaten. Bevor andere als Lasse und Nico die Einrichtung
  durchlaufen, gehören sie in die Datenschutzhinweise, und die Frist aus dem
  ersten Punkt gilt auch für das Protokoll (#698). Rechtlich ungeprüft.
