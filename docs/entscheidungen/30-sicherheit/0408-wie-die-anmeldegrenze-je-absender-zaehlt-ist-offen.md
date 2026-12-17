---
id: 0408
titel: Wie die Anmeldegrenze je Absender zählt, ist offen; wann sie kommt und wie hoch sie ist, bleibt nach ADR 0396 und ADR 0397 vertagt
status: ersetzt
datum: 2026-10-21
bereich: sicherheit
betrifft:
  - lib/server/anmeldung.ts
  - supabase/config.toml
grundlage: []
verwandt: [0045, 0067, 0299, 0396, 0397]
ersetzt:
geprueft: entfaellt
---

## Kontext

**Für Supabase sind alle Vermieter ein Absender.** Anmelden und Erneuern
laufen vom Server zum Anmeldedienst (`meldeMitPasswortAn` und
`erneuereSitzung` in `lib/server/anmeldung.ts`), nicht vom Browser. Supabase
zählt seine Grenzen je IP-Adresse (`[auth.rate_limit]` in
`supabase/config.toml`: lokal `sign_in_sign_ups = 30` und
`token_refresh = 150` je fünf Minuten). Es sieht also nur die Adresse des
Servers. Daraus folgen zwei Dinge:

- Eine Grenze **je Angreifer** gibt es nicht. Wer Passwörter rät, wird nur
  von der gemeinsamen Grenze gebremst, die alle Vermieter zusammen teilen.
- Wer die gemeinsame Grenze ausschöpft, sperrt alle anderen aus. Bis zum
  2026-10-21 meldete das jeden ab, dessen Token gerade ablief; seitdem gilt
  429 beim Anmelden und Erneuern als vorübergehend (Zweig
  `anmeldung-429-voruebergehend`). Die Anmeldung bleibt trotzdem gesperrt,
  solange die Grenze ausgeschöpft ist.

Befund M2 der Sicherheitsprüfung vom 2026-10-20.

**Was schon entschieden ist.** ADR 0396, Punkt 8, vertagt die
„Anmeldegrenze je Absender“ bis vor den Livegang. ADR 0397, Punkt 5: erst
zählen, Grenzen später, wenn echte Monate gezählt sind (Lasse, Antwort 15
vom 2026-10-18). Wann die Grenze kommt und wie hoch sie ist, ist damit
beantwortet und wird hier nicht neu gestellt.

**Was nicht entschieden ist: wo gezählt wird.** Eine Anmeldung kommt ohne
Sitzung an. Damit gilt keiner der Wege, die das System sonst zum Zählen hat:

- `anon` hat seit Migration 0136 kein Recht in `public` (ADR 0396, Punkt 4).
  Eine Zählertabelle, in die der nicht angemeldete Absender schreibt, gibt es
  so nicht.
- Der Zähler aus ADR 0397 zählt für `intern.mandant()`, also für ein
  angemeldetes Konto. Vor der Anmeldung gibt es keines.
- Der Dienstschlüssel steht nicht im Weg der Anfragen (ADR 0045); ADR 0397
  hat ihn für das Zählen ausdrücklich verworfen.

Und wo die Anwendung läuft, ist selbst offen (ADR 0299). Davon hängt ab, ob
vor der Anwendung eine Grenze stehen kann und welche Absenderadresse
vertrauenswürdig ist.

## Warum offen

Nicht mehr offen. ADR 0452 hat am 2026-10-30 entschieden: gezählt wird im
Speicher des Servers (Kandidat E), weil die Anwendung auf genau einer Maschine
bei Fly läuft (ADR 0439). Diese Datei ist damit ersetzt (berichtigt am
2026-11-04, Sicherheitsdurchsicht zu #699).

## Kandidaten

Gewählt wurde E (ADR 0452). Die übrigen stehen hier, wie sie erwogen
wurden.

**A. Ein Zähler in der Datenbank, über eine Funktion in `intern`.** Eine
Funktion mit `security definer` und `search_path = ''`, für `anon`
ausführbar, die nur aufwärts zählt und nur `wahr` oder `falsch` antwortet:
je Absenderadresse und je Zieladresse, beide als Hash, in einem Zeitfenster.
Der Server fragt sie vor `signInWithPassword`. Bleibt in Postgres (ADR 0397,
Punkt 1). Kostet: die erste Funktion, die `anon` ausführen darf, gegen die
Richtung von ADR 0396, Punkt 4. Und eine Absenderadresse, die der Server aus
einer Kopfzeile liest, ist nur so vertrauenswürdig wie der, der die Kopfzeile
setzt.

**B. Eine Grenze vor der Anwendung.** Beim Hoster oder in einem
vorgeschalteten Dienst, je Absender und Pfad (`/api/anmeldung`,
`/api/anmeldung/erneuern`). Kein Code und keine Tabelle. Hängt an ADR 0299
und daran, was der gewählte Hoster anbietet.

**C. Die Absenderadresse an Supabase weiterreichen**, damit dessen eigene
Grenze je Absender zählt. Der kleinste Eingriff, wenn Supabase das kann.
**Nicht nachgesehen**, ob und unter welchen Bedingungen der Anmeldedienst
eine weitergereichte Adresse annimmt.

**D. Eine Aufgabe vor der Anmeldung (Captcha)**, die Supabase selbst prüft
(`[auth.captcha]` in `supabase/config.toml`, heute auskommentiert). Bremst
Raten zuverlässig, bringt aber einen weiteren Empfänger von Daten der Nutzer
und eine Hürde für jeden Vermieter.

**E. Ein Zähler im Speicher des Servers.** Ohne Tabelle und ohne Dienst.
Trägt nur, wenn alle Anfragen bei demselben, lange laufenden Prozess
ankommen; bei einem Hoster, der je Anfrage Funktionen startet, zählt jede für
sich.

## Nächster Schritt

Keiner. Es gilt ADR 0452.

## Offene Punkte

- 2026-10-21: Welche Werte das gehostete Projekt unter `[auth.rate_limit]`
  hat. Aus dem Repository nicht prüfbar; `supabase/config.toml` gilt nur für
  die lokale Datenbank und die der CI.
- 2026-10-21: Ob fehlgeschlagene Anmeldungen aufgezeichnet werden (Befund N1
  der Sicherheitsprüfung). Heute schreibt `vermerkeAbsage` in
  `lib/server/supabase.ts` nur für angemeldete Anfragen; die Frage, wo
  gezählt wird, ist dieselbe wie oben.
