---
id: 0046
titel: Testbestaende mit echter Sitzung ersetzen vorlaeufig die Anmeldung
status: entschieden
datum: 2026-09-05
bereich: sicherheit
betrifft:
  - scripts/lege-testnutzer-an.mjs
  - lib/server/supabase.ts
  - app/api/sitzung/route.ts
  - .env.example
grundlage: []
verwandt: [0010, 0016, 0017, 0019, 0045]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Speicherort der Erfassung soll von `localStorage` in die Datenbank wechseln.
Die Voraussetzungen aus ADR 0019 sind weggefallen: die Zugriffsregeln fuer
`einheit`, `beleg` und `kostenposition` kamen mit den Migrationen 0011 und 0012,
die Uebungsdatenbank laeuft.

Weggefallen ist damit die Begruendung, nicht das Hindernis. Es gibt **keine
Anmeldung**: in `app/` und `lib/` kommt `auth` nur in der erzeugten Typdatei vor.
Die Mandantentrennung nach ADR 0010 laeuft ueber
`benutzer_id -> profil(id) -> auth.users(id)`. Ohne Sitzung liefert jede Abfrage
null Zeilen, und zwar genau wie entworfen.

Zwei Personen arbeiten am Projekt, und beide wollen dieselben Daten sehen: der
eine, um den Belegweg zu pruefen, der andere, um die Oberflaeche daran zu bauen.
Eine Anmeldemaske ist dafuer nicht noetig, eine Sitzung schon.

## Entscheidung

Es gibt zwei Identitaeten in der Uebungsdatenbank, und sie sind **Bestaende, keine
Personen**:

- **`bestand-a`** ist der gemeinsame Arbeitsbestand. Beide Personen melden sich
  darauf an, sehen dieselben Daten und bedienen sie.
- **`bestand-b`** existiert allein, um die Trennung nachzuweisen. Wer als B
  angemeldet ist, sieht nichts von A.

Beide Personen koennen jede der beiden Identitaeten annehmen.

Die Sitzung ist eine **echte Supabase-Sitzung**. Kein Anmeldebildschirm, sondern
eine Route, die serverseitig mit Zugangsdaten aus `.env` anmeldet und ein Token
zurueckgibt. Die Route antwortet nur, wenn `TESTSITZUNG=ja` gesetzt ist **und**
`NODE_ENV !== 'production'`.

`SUPABASE_SERVICE_ROLE_KEY` kommt **nicht** in die Anwendung. Er wird
ausschliesslich von `scripts/lege-testnutzer-an.mjs` gelesen, das die beiden
Nutzer anlegt und nur vom Gruender ausgefuehrt wird.

## Begruendung

Eine echte Sitzung und kein Generalschluessel, weil sonst die Zugriffsregeln beim
Testen abgeschaltet waeren. Man wuerde eine Anwendung pruefen, deren
Mandantentrennung nicht laeuft, und am Tag der Scharfschaltung nicht wissen, was
davon jemals funktioniert hat. Regel 6 und ADR 0010 verlangen, dass die Sperre in
der Infrastruktur liegt und nicht in der Sorgfalt beim Zugriff; ein
Generalschluessel in `app/` hebt genau das auf.

Bestaende statt Personen, weil der Zweck des zweiten Nutzers verschieden ist. Je
eine Identitaet pro Person wuerde bedeuten, dass keiner die Daten des anderen
sieht — und damit koennte die Oberflaeche nicht an den Belegen gebaut werden, die
der andere eingelesen hat. Ein gemeinsamer Bestand und ein Beweisbestand loesen
beides, ohne eine einzige Zugriffsregel zu umgehen.

Zwei Bedingungen fuer die Route und nicht eine: `TESTSITZUNG=ja` ist eine
Absicht, `NODE_ENV !== 'production'` ist eine Tatsache. Eine vergessene
Umgebungsvariable in einer produktiven Umgebung waere sonst eine offene Tuer.

## Verworfene Alternativen

**Generalschluessel in der Anwendung.** Der kuerzeste Weg und der einzige, der
die Mandantentrennung wirklich beschaedigt. Siehe Begruendung.

**Je eine Identitaet pro Person.** Sauberer im Protokoll und untauglich fuer den
Zweck: der eine sieht die Daten des anderen nicht, und genau daran soll die
Oberflaeche gebaut werden.

**Eine richtige Anmeldemaske jetzt bauen.** Waere ehrlicher und ist verfrueht.
Zwei Personen, eine Uebungsdatenbank, keine fremden Nutzer. Die Maske entsteht,
wenn der erste fremde Vermieter kommt — das ist Stufe C aus ADR 0016, und dort
sind ohnehin weitere Bedingungen zu erfuellen.

**`@supabase/ssr` aufnehmen.** Die Bibliothek fuer Sitzungen in Next.js. Faellt
unter Regel 7 und ist nicht noetig: `supabase-js` kann einen Client mit
mitgegebenem `Authorization`-Kopf erzeugen, und der Bauplan dafuer steht seit
ADR 0024 in `tests/isolation.test.ts`.

**Anmeldung ganz weglassen und die Zugriffsregeln fuer die Uebungsdatenbank
lockern.** Haette die Regeln zu einer Fassade gemacht, die in der Echtdatenbank
zum ersten Mal ernst gemeint waere. Der Isolationstest waere dann der einzige
Ort, an dem sie je gegolten haetten.

## Folgen

Das Protokoll zeigt den **Bestand**, nicht die **Person**. Jede Zeile traegt
`benutzer_id`, und die ist bei gemeinsamer Arbeit fuer beide dieselbe. Wer die
Person braucht, haengt einen freiwilligen Kopf `X-Tester` an, den die Route
mitschreibt — eine Zeile, aber ein zweiter Begriff neben `benutzer_id`. Erst
bauen, wenn es fehlt.

Fuenf Werte in `.env`, alle leer in `.env.example`: `TESTBESTAND_A_EMAIL`,
`TESTBESTAND_A_PASSWORT`, `TESTBESTAND_B_EMAIL`, `TESTBESTAND_B_PASSWORT`,
`TESTSITZUNG`.

Beide arbeiten gegen dieselbe gehostete Uebungsdatenbank nach ADR 0017. Wer
stattdessen ein lokales `supabase start` benutzt, hat einen eigenen, leeren
Bestand — erlaubt, aber dann sieht er die Daten des anderen nicht.

Der Mitarbeiter bekommt URL, anon-Schluessel und die beiden Testpasswoerter, nie
den `service_role`-Schluessel. Dass der nicht in die Anwendung geraet, prueft ab
ADR 0045 eine Maschine und nicht mehr die Aufmerksamkeit.

2026-09-05: **gebaut.** Die Sitzungslogik liegt in `lib/server/sitzung.ts`, der
Zugang in `lib/server/supabase.ts`, die Durchreiche in `app/api/sitzung/route.ts`.

Zwei Abweichungen vom urspruenglichen Zuschnitt, beide aus ADR 0048:

Die Browserseite heisst `app/sitzung.ts` und nicht `lib/sitzung.ts`. Sie ist
Mechanik der Oberflaeche wie `app/speicher.ts`, und der Ort entscheidet den
Besitz. Dazu `app/bestandswaehler.tsx`, der sich nur zeigt, wenn die Route ihn
anbietet: ein `GET` ohne Token beantwortet zwei Fragen auf einmal, 404 heisst
nicht freigegeben, 401 heisst freigegeben und nicht angemeldet.

`tests/sitzung.test.ts` legt **eigene** Nutzer an und setzt die
Umgebungsvariablen selbst, statt die beiden Dauerbestaende aus `.env` zu
benutzen. Die stehen dort fuer den Betrieb, nicht fuer die Pruefung; ein Test,
der von einer Datei abhaengt, die es in der CI nicht gibt, ist keiner.

Der Nachweis, auf den es ankommt, ist der dritte Fall: als Bestand B ist ein
Objekt von Bestand A **nicht sichtbar**. Waere die Sitzung nur vorgetaeuscht,
etwa ueber den Dienstschluessel, saehe man es an keiner Stelle der Oberflaeche.

`.env` ist unberuehrt geblieben. Der Werkzeug-Hook verbietet den Zugriff zu
Recht; die vier Werte traegt der Gruender selbst ein, `.env.example` nennt sie
und `node scripts/lege-testnutzer-an.mjs --pruefe` sagt, welche fehlen.

2026-09-08: **Die Route antwortet mit `benutzer_id` und `email`.** Seit die
Oberflaeche im selben Repository liegt (ADR 0060), benutzt sie diese Route als
Anmeldung und zeigt an, wer angemeldet ist; ohne die beiden Felder braeuchte sie
dafuer einen zweiten Aufruf. `GET /api/sitzung` fuehrt zusaetzlich `ok`, damit
die Antwort dieselbe Form hat wie jede andere. Siehe ADR 0063.

2026-09-08: **Beide Bestaende sind jetzt Arbeitsbestaende.** Die Entscheidung
fuehrt A als gemeinsamen Bestand und B allein als Nachweis der Trennung.
Praktisch nimmt der Gruender A und der zweite Mitarbeiter B, damit zwei Personen
gleichzeitig arbeiten koennen, ohne einander die Daten zu ueberschreiben. Am
Aufbau aendert das nichts: es sind weiterhin Bestaende und keine Personen, und
beide koennen beide annehmen.

2026-09-08: **Die Oberflaeche meldet sich nicht mehr hier an.** ADR 0067 gibt
jeder Person eine eigene Adresse und ein eigenes Passwort; `app/anbindung/http.ts`
ruft seither `POST /api/anmeldung`. Der Grund ist derselbe, aus dem diese
Entscheidung "je eine Identitaet pro Person" verworfen hat — nur hat er sich
umgedreht: damals sollten beide dieselben Daten sehen, damit die Oberflaeche an
den Belegen des anderen gebaut werden kann; seit dem 2026-09-08 pflegen beide
eigene Objekte ein, und der gemeinsame Bestand ist nicht mehr die Loesung,
sondern das Problem.

Diese Entscheidung faellt damit **nicht** weg. `tests/sitzung.test.ts` steht
weiter darauf, `app/erfassung.tsx` benutzt den Bestandswaehler, und die beiden
Bestaende beweisen die Trennung weiterhin mit Kennungen, die niemandem gehoeren.
Was weg ist, ist die Ableitung des Bestands aus dem oertlichen Teil der Adresse.

## Offene Punkte

**Diese Entscheidung ist vorlaeufig wie ADR 0019.** Sie faellt weg, sobald es
fremde Nutzer gibt. Ein Termin steht nicht fest; die Bedingung ist Stufe C aus
ADR 0016.

**Wie die Testbestaende zurueckgesetzt werden**, ist nicht geregelt. ADR 0017
erlaubt es jederzeit, aber wer es tut und wann, steht nirgends. Wird relevant,
sobald zwei Personen gleichzeitig auf `bestand-a` arbeiten.

**Ob `bestand-b` gepflegt wird**, ist offen. Er beweist die Trennung nur, solange
ueberhaupt etwas darin liegt. Ein leerer Bestand beweist nichts.
