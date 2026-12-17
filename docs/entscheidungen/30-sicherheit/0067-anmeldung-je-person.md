---
id: 0067
titel: Jede Person meldet sich mit eigener Adresse und eigenem Passwort an
status: entschieden
datum: 2026-09-08
bereich: sicherheit
betrifft:
  - lib/server/anmeldung.ts
  - app/api/anmeldung/route.ts
  - app/anbindung/http.ts
  - scripts/lege-person-an.mjs
  - .env.example
grundlage: []
verwandt: [0010, 0016, 0019, 0045, 0046, 0068]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Oberfläche hat seit ihrem Bau eine Anmeldemaske mit zwei Feldern. Sie prüft
nichts. Was hinter `anmelden` stand, las die eingegebene Adresse als Hinweis auf
einen der beiden Testbestände aus ADR 0046: der örtliche Teil `b` oder etwas auf
`-b` nahm Bestand B, alles andere Bestand A. Das Passwort verließ den Browser
nicht, weil es nicht gebraucht wurde.

Für den Zweck von ADR 0046 war das richtig. Zwei Personen sollten **dieselben**
Daten sehen, damit die Oberfläche an den Belegen gebaut werden konnte, die der
andere eingelesen hatte. Die Entscheidung sagt es deutlich: es sind Bestände und
keine Personen.

Am 2026-09-08 hat sich der Zweck geändert. Der Gründer und der zweite
Mitarbeiter wollen **je eigene Objekte** einpflegen und einander nicht in die
Daten schreiben. Damit ist der gemeinsame Bestand nicht mehr die Lösung, sondern
das Problem, und die Ableitung aus der Adresse trägt es nicht: sie ordnet jede
Adresse, die nicht zufällig auf `-b` endet, demselben Bestand zu. Zwei echte
Adressen — `vermieter@example.invalid` und `zweiter@example.invalid` — landen beide
in A.

Hinzu kommt, was schon vorher galt und niemandem auffiel, weil es keine Rolle
spielte: wer die Adresse eines anderen eintippte, war er. Es gab kein Geheimnis,
das man hätte kennen müssen.

## Entscheidung

Die Anmeldung ist echt. `POST /api/anmeldung` nimmt Adresse und Passwort
entgegen und meldet damit bei Supabase an; das Token gehört dem angemeldeten
Menschen, und die Zugriffsregeln aus ADR 0010 trennen die beiden ohne eine
einzige zusätzliche Zeile.

Nutzer entstehen nicht durch Selbstregistrierung, sondern durch
`scripts/lege-person-an.mjs`, das der Gründer von Hand ausführt. Das Passwort
kommt dabei über die Umgebung und wird nirgends abgelegt — nicht in `.env`,
nicht in der Befehlszeile, nicht im Repository.

Die Absage nennt den Grund nicht. Unbekannte Adresse, falsches Passwort und
unbestätigte Adresse bekommen dieselbe Meldung und denselben Code
(`anmeldedaten_falsch`, 401).

## Begründung

Eine echte Sitzung war schon vorher die tragende Entscheidung — ADR 0046 hat sie
gegen den Generalschlüssel durchgesetzt, damit die Mandantentrennung beim Testen
nicht abgeschaltet ist. Was jetzt dazukommt, ist klein: dieselbe Sitzung, aber
mit den Zugangsdaten des Menschen statt mit denen aus `.env`. Der Weg von
`benutzer_id` über `profil` nach `auth.users` bleibt unverändert, und
`tests/isolation.test.ts` beweist ihn seit ADR 0024.

ADR 0046 hat eine richtige Anmeldemaske als "verfrüht" verworfen, mit der
Begründung: zwei Personen, eine Übungsdatenbank, keine fremden Nutzer. Zwei
Sätze davon stimmen weiter. Der dritte war nie der Punkt: die Maske entsteht
hier nicht, weil ein fremder Vermieter kommt, sondern weil **zwei Personen
getrennte Bestände brauchen**, und dafür ist die Ableitung aus dem Adresstext
das falsche Werkzeug.

Keine Selbstregistrierung, weil sie eine andere Entscheidung wäre. Wer sich
selbst anlegen kann, ist ein fremder Nutzer, und dann gilt Stufe C aus ADR 0016
mit allem, was dort steht — Zugriffsregeln je Tabelle vollständig, externes
Sicherheitsreview, Löschkonzept. Zwei Menschen, die der Gründer kennt und von
Hand anlegt, lösen das aus nicht.

Dieselbe Absage für alle drei Fälle, weil eine unterscheidende Meldung eine
Auskunft ist: wer sie liest, kann Adressen durchprobieren, bis eine davon anders
antwortet, und weiß dann, wer ein Konto hat.

## Verworfene Alternativen

**Die Adresse fest auf einen Bestand abbilden.** Zwei Zeilen in `.env`, etwa
`TESTBESTAND_A_ANMELDUNG`, und der Server schlägt nach, statt zu raten. Löst die
Vermischung der Objekte vollständig und lässt das Loch offen, das darunter
liegt: das Passwort wird weiterhin nicht geprüft. Das wäre die Abkürzung
gewesen, die genau die Hälfte des Problems behebt, die man sieht.

**Selbstregistrierung bauen, weil die Maske "Konto anlegen" schon dasteht.**
Sie steht da und wird aus dem Mock beantwortet; im Vertrag hat `kontoAnlegen`
kein Gegenstück. Sie zu verkabeln hieße, den ersten fremden Nutzer zu
ermöglichen, und das ist Stufe C. Die Maske bleibt vorerst eine Attrappe — ein
sichtbarer Widerspruch, der in den Offenen Punkten steht, statt still gelöst zu
werden.

**Supabase-Client im Browser statt einer eigenen Route.** Der kürzeste Weg zu
einer echten Anmeldung. Verworfen aus demselben Grund wie in ADR 0045 und in
`app/anbindung/index.ts`: zwei Schreibwege nebeneinander sind zwei Stellen, an
denen dieselbe Regel stimmen muss. Und die Anmeldung ist die Stelle, an der ein
Vermerk entstehen soll (ADR 0068) — im Browser gäbe es keinen.

**Die Testsitzung aus ADR 0046 abschaffen.** Sie bleibt. `tests/sitzung.test.ts`
steht darauf, `app/erfassung.tsx` benutzt sie über den Bestandswähler, und sie
beweist weiterhin die Trennung mit zwei Kennungen, die niemandem gehören. Zwei
Wege in dieselbe Anwendung sind ein Preis; er ist niedriger als der Umbau von
Erfassung und Test in derselben Änderung.

## Folgen

`app/anbindung/http.ts` ruft nicht mehr `POST /api/sitzung`, sondern
`POST /api/anmeldung`. Die Ableitung aus dem örtlichen Teil der Adresse ist
ersatzlos weg.

Ein neuer Fehlercode `anmeldedaten_falsch` mit Status 401. Er unterscheidet sich
von `anmeldung_gescheitert` (502): der eine sagt, dass die Angaben nicht
stimmen, der andere, dass der Server sie nicht prüfen konnte.

Die Route hängt an keiner Umgebungsvariablen. Anders als `/api/sitzung`, die
`TESTSITZUNG=ja` und `NODE_ENV !== 'production'` verlangt, soll diese auch in
einer produktiven Umgebung antworten.

2026-09-08: **gebaut.** Die Anmeldelogik liegt in `lib/server/anmeldung.ts`, die
Durchreiche in `app/api/anmeldung/route.ts`, das Anlegen in
`scripts/lege-person-an.mjs`.

2026-10-18: Die Begrenzung aus dem offenen Punkt vom 2026-09-08 („ein so
entstandener Nutzer hat keine `profil`-Zeile“) trägt nicht mehr, seit das
Profil beim ersten Speichern per `upsert` entsteht (Issue #1175). ADR 0396
schließt das an der Datenbank: eine Profilzeile entsteht nur für ein Konto,
das `scripts/lege-person-an.mjs` gekennzeichnet hat. Dazu: zehn Zeichen
überall, Abmelden widerruft die Sitzung am Server (`local`), die Seiten
schicken Schutz-Kopfzeilen. Die Selbstregistrierung im gehosteten Projekt ist
seit dem 2026-10-18 aus (Lasse; `disable_signup: true`). Registrierung,
„Passwort vergessen“ und Löschen sind bis vor den Livegang vertagt.

## Offene Punkte

**Das Token liegt weiter im `localStorage`.** `app/sitzung.ts` sagt selbst, dass
derselbe Ort mit einer echten Anmeldung die falsche Wahl wäre — geschrieben, als
es noch keine gab. Jetzt gibt es eine. Ein Cookie mit `httpOnly` wäre der
richtige Ort; es ist in dieser Änderung nicht mitgemacht worden, weil es die
Anbindungsschicht auf beiden Seiten betrifft.

**"Konto anlegen" ist weiterhin eine Attrappe.** Die Maske steht in der
Einrichtung an erster Stelle und wird aus dem Mock beantwortet. Solange Nutzer
von Hand entstehen, führt sie in die Irre. Zu entscheiden ist nicht, ob sie
verkabelt wird, sondern ob sie bis dahin sichtbar bleiben soll.

**Kein Abmelden, kein Passwortwechsel, keine Wiederherstellung.** Wer sein
Passwort vergisst, braucht den Gründer und das Supabase-Dashboard.

**Eine abgelehnte Anmeldung wird nicht vermerkt.** Siehe ADR 0068, Offene
Punkte: ohne Sitzung gibt es keine Zeile, unter der sie stehen könnte.

2026-09-08: **Die Selbstregistrierung ist im Supabase-Projekt offen, obwohl
diese Entscheidung sie ausschließt.** Gemessen mit nichts als der Projekt-URL
und dem anon-Schlüssel: `auth.signUp` legt einen Nutzer an. Was diese
Entscheidung im Code verweigert, steht am Dienst daneben offen.

Der Schaden ist begrenzt und die Lücke trotzdem echt. Ein so entstandener
Nutzer hat keine `profil`-Zeile, und weil die Zugriffsregeln über
`benutzer_id -> profil(id)` laufen, sieht er null Zeilen in jeder Tabelle —
dieselbe Messung zeigt das für `objekt`, `beleg`, `mietverhaeltnis`, `mieter`,
`protokoll` und `profil`. Er ist aber ein Nutzer im Projekt, und der Dienst
verschickt an die angegebene Adresse eine Bestätigungsmail.

Zu schließen im Dashboard unter Authentication, „Allow new users to sign up"
aus. Bricht nichts: Nutzer entstehen nach dieser Entscheidung ohnehin von Hand
über `scripts/lege-person-an.mjs`, und das geht am Schalter vorbei. Gehört
danach als Zeile in ADR 0008, die die Projekteinstellungen führt.

Es ist eine Einstellung am Dienst und nicht im Repository. Sie lässt sich von
hier aus nicht prüfen, nur messen — deshalb steht sie hier und nicht in einem
Skript.
