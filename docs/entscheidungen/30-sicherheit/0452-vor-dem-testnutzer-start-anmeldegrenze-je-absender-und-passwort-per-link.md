---
id: 0452
titel: Vor dem Testnutzer-Start kommen zwei Dinge aus der Liste für den Livegang, die Anmeldegrenze je Absender und das Passwort über einen Link, den Lasse selbst verschickt; das System schickt keine E-Mail
status: entschieden
datum: 2026-10-30
bereich: sicherheit
betrifft:
  - app/api/anmeldung/route.ts
  - lib/server/anmeldung.ts
  - lib/server/anmeldegrenze.ts
  - app/api/passwort/route.ts
  - lib/server/passwort.ts
  - scripts/lege-person-an.mjs
  - lib/meldungen.ts
grundlage: []
verwandt: [0067, 0334, 0396, 0438, 0439, 0451]
ersetzt: [0408]
geprueft: entfaellt
---

## Kontext

ADR 0396 hat am 2026-10-18 fünf Dinge bis vor den Livegang vertagt, darunter
„Passwort vergessen“ und eine Anmeldegrenze je Absender (Punkt 8). Damals lief
die Anwendung nur am eigenen Rechner.

Mit dem Testnutzer-Start läuft sie auf Fly und ist aus dem ganzen Internet zu
erreichen (ADR 0438, ADR 0439). Zwei der vertagten Dinge werden damit vor dem
ersten Tester gebraucht:

- **Die Anmeldegrenze.** Alle Anmeldungen gehen vom eigenen Server zu
  Supabase, und Supabase zählt seine Grenze je Absender, also für alle
  Vermieter gemeinsam (`lib/server/anmeldung.ts`, `voruebergehend`). Dreißig
  falsche Versuche in fünf Minuten, von wem auch immer, sperren jeden aus.
- **Ein Weg zum eigenen Passwort.** Die Tester arbeiten nach der begleiteten
  Sitzung allein weiter (ADR 0438). Heute vergibt der Betreiber das Passwort
  beim Anlegen (`scripts/lege-person-an.mjs`), und wer es vergisst, hat keinen
  Weg zurück.

Lasse am 2026-10-30: die Grenze jetzt bauen (Antwort 7). Zum Passwort
(Antwort 8): „ich schicke den link an meine nutzer raus oder vergebe sogar ihr
passwort, lieber ersteres als zweiteres“.

## Entscheidung

**Vor dem ersten Tester stehen eine Anmeldegrenze je Absender und ein Link zum
Passwort setzen. Den Link erzeugt der Betreiber und verschickt ihn selbst; das
System schickt keine E-Mail.**

1. **Grenze je Absender.** Nach fünf falschen Anmeldungen vom selben Absender
   in fünfzehn Minuten nimmt der Server von dort keine weitere an, bis die
   fünfzehn Minuten um sind. *(Zahlen von Claude festgelegt, zur
   Bestätigung.)*
2. **Grenze je Adresse.** Nach zehn falschen Anmeldungen für dieselbe Adresse
   in fünfzehn Minuten gilt dasselbe für diese Adresse, von jedem Absender.
   *(Von Claude festgelegt, zur Bestätigung.)*
3. **Die Absage sagt, dass es eine Grenze ist**, nicht „passen nicht
   zusammen“, und nennt die Wartezeit. Sie verrät nicht, ob es die Adresse
   gibt (Regel 10, ADR 0334).
4. **Passwort setzen über einen Link.** Der Betreiber legt das Konto ohne
   Passwort an, und das Skript gibt einen Link aus, der einmal gilt. Lasse
   schickt ihn selbst, per E-Mail oder Nachricht. Der Link führt auf die Seite
   „Passwort setzen“; danach ist der Tester angemeldet.
5. **Passwort vergessen geht denselben Weg.** Das Skript gibt für ein
   bestehendes Konto einen neuen Link aus. Auf der Anmeldeseite steht, an wen
   man sich wendet.
6. **Ein Passwort vergeben bleibt möglich**, wie heute, für den Fall, dass ein
   Link nicht ankommt.

## Begründung

Fünf Versuche je Absender lassen jemandem, der sich vertippt, genug Luft und
halten einen Fremden weit unter den dreißig, ab denen Supabase alle aussperrt.
Die Grenze je Adresse fängt den Fall, dass jemand von vielen Absendern aus ein
einzelnes Konto durchprobiert.

Der Link statt eines vergebenen Passworts, weil Lasse ihn vorzieht und weil
der Betreiber das Passwort dann nie kennt. Selbst verschickt statt vom System,
weil der kostenlose Versand von Supabase nur wenige E-Mails je Stunde schickt
(`supabase/config.toml`, `email_sent = 2`) und ein eigener Versanddienst ein
neuer Anbieter wäre (ADR 0005). Für höchstens fünfzehn Konten, die Lasse
persönlich kennt, ist der Weg von Hand der kürzere.

## Verworfene Alternativen

**Weiter vertagen, wie in ADR 0396.** Siehe Kontext: online wirkt die
gemeinsame Grenze sofort.

**Ein Knopf „Passwort vergessen“, der eine E-Mail schickt.** Braucht einen
Versanddienst. Kommt mit der echten Registrierung vor dem Livegang (ADR 0396,
Punkt 8, bleibt dort).

**Das Passwort beim Anlegen vergeben und übergeben.** Bleibt als Rückfall
(Punkt 6), Lasse zieht den Link vor.

## Folgen

ADR 0396 bleibt in Kraft. Von seiner Liste unter Punkt 8 sind die
Anmeldegrenze und ein Weg zum Passwort damit vorgezogen; Registrierung,
Zustimmung, Löschen und Herausgeben bleiben vertagt.

Die Grenze zählt im Speicher des Servers. Das genügt, solange genau eine
Maschine läuft (ADR 0439); ein Neustart setzt die Zählung zurück. Der Absender
ist die Adresse, die der Zugang von Fly mitschickt; am eigenen Rechner gibt es
nur einen.

Lasse stellt im Dashboard der Datenbank der Tester ein, wohin der Link führen
darf (die Adresse der Anwendung auf Fly), und wie lange er gilt. Beides lässt
sich vom Repository aus nicht prüfen.

Die Seite „Passwort setzen“ und der Satz auf der Anmeldeseite gehören zur
Oberfläche (Nico).

2026-11-04: `POST /api/passwort` nimmt nur noch ein Zeichen aus einem Link an
(Angabe `amr` im Zeichen, `ausEinemLink` in `lib/server/passwort.ts`). Vorher
setzte jedes gültige Zeichen ein neues Passwort, auch eines aus einer
gewöhnlichen Anmeldung; wer eines erbeutete, behielt das Konto (#699,
Durchsicht vom 2026-11-04, Befund 1). Wie der Dienst die Wege nennt, hält
`tests/passwort-link.test.ts` am lokalen Dienst fest. Am Dienst selbst gilt
derselbe Riegel erst mit „Secure password change“ im Dashboard
(`docs/betrieb/online-stellen.md`, Schritt 1).

2026-11-04: Ist die Zählung voll, fallen die ältesten Absender weg, und die
Zählung je Adresse bleibt. Vorher leerte sie sich ganz, und viele wechselnde
Absender hoben damit jede Sperre auf (Befund 7).

2026-11-04: ADR 0408 ist mit dieser Entscheidung ersetzt (Kandidat E).

## Offene Punkte

Ob die Grenze von Supabase im Dashboard angehoben wird. Sie zählt weiter alle
gemeinsam, und viele fremde Absender zugleich erreichen sie trotz Punkt 1.
