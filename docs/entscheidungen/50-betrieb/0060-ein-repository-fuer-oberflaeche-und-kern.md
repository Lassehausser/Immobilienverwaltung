---
id: 0060
titel: Oberflaeche und Kern liegen in einem Repository, die Grenze zieht CODEOWNERS
status: entschieden
datum: 2026-09-08
bereich: betrieb
betrifft:
  - app/
  - components/
  - docs/oberflaeche/
  - .github/CODEOWNERS
  - scripts/pruefe-harte-regeln.mjs
grundlage: []
verwandt: [0043, 0045, 0048, 0053, 0059]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-09-02 hat ADR 0043 ein zweites Repository fuer die Oberflaeche
ausdruecklich verworfen: es zerreisse die Typen aus `lib/database.types.ts`,
den gemeinsamen Testlauf und die Moeglichkeit, eine Aenderung an Kern und
Oberflaeche in einem Commit zu sehen. Fuer zwei Personen sei das zu teuer.

Am Tag darauf ist es trotzdem entstanden. `Hausverwaltung-app/hausverwaltung-frontend`
hat zwischen dem 2026-09-03 und dem 2026-09-08 siebzehn Commits bekommen: die
Einrichtung in sechs Schritten, die vier Seiten der Anwendung, den
Abrechnungslauf, ein Designsystem und eine Anbindungsschicht hinter einem
Interface. Alles gegen einen Mock im Browser, keine Zeile echter Daten.

Die Kosten aus 0043 sind dabei genau so eingetreten, wie sie dort vorhergesagt
waren, und die Gegenmassnahmen sind im anderen Repository nachgebaut worden:
`scripts/abgleich-backend.ts` hielt die Typen ueber einen Nachbarordner
zusammen, `docs/abgleich-backend.md` fuehrte Feld fuer Feld, was kein
Gegenstueck hat, und `docs/api-onboarding-spec.md` beschrieb dreissig
Endpunkte, die es hier nie gab. Drei Dateien, die nur deshalb existierten, weil
zwei Baeume auseinanderliefen.

Wie weit sie auseinanderliefen, zeigt die Spezifikation selbst: sie ist am
Stand `2669d24` vom 2026-09-02 gemessen und behauptet `api_routen: 0`. Sechs
Tage spaeter waren es sechs, und die Empfehlung, die sie daraus ableitet — die
Oberflaeche solle unmittelbar mit Supabase sprechen — war zu dem Zeitpunkt
durch ADR 0045, 0047, 0051 und 0054 bereits ueberholt.

Der Anlass fuer diese Entscheidung ist die Anbindung. Sie ist die erste
Aufgabe, die beide Seiten in einem Schritt braucht.

## Entscheidung

Es gibt **ein** Repository. Die Oberflaeche zieht mit ihrer Historie hierher.

Die Trennung, um die es in 0043 ging, bleibt unveraendert bestehen: sie liegt
in `.github/CODEOWNERS` und wird vom Pruefstand `zustaendigkeit` gehalten.
Der Oberflaeche gehoeren `app/` ohne `app/api/`, `components/`, `public/`,
`docs/oberflaeche/` und `docs/entscheidungen/60-oberflaeche/`.

Beim Umzug aendern sich zwei Pfade:

- `lib/api/` wird `app/anbindung/`, weil `lib/` dem Kern gehoert.
- die Unterlagen der Oberflaeche werden `docs/oberflaeche/`.

Drei Dateien fallen weg, weil ihr Gegenstand wegfaellt: die Spezifikation der
Endpunkte, die Abgleichliste und das Abgleichskript.

`process.env` darf unter `app/` gelesen werden, **wenn jede Fundstelle einer
Datei das Praefix `NEXT_PUBLIC_` traegt**. Das ist eine Ausnahme zu Pruefung 1
aus ADR 0045.

## Begruendung

Weil die Trennung nie am Repository hing. ADR 0043 haelt selbst fest, dass
GitHub-Rechte keine Ordner kennen und die Grenze deshalb in einer Datei stehen
muss. Diese Datei gibt es, sie ist maschinell geprueft, und seit ADR 0059 wird
eine Freigabe genau dann faellig, wenn ein Diff die Grenze ueberschreitet.
Damit leistet ein zweites Repository nichts, was `CODEOWNERS` nicht leistet,
und kostet, was 0043 aufgezaehlt hat.

Weil ein Vertrag zwischen zwei Baeumen nur beschrieben, in einem Baum aber
uebersetzt werden kann. Drei Dateien beschrieben, was zusammenpassen sollte,
und keine von ihnen wurde rot, als es nicht mehr zusammenpasste. `tsc` wird
rot. Das ist derselbe Gedanke wie in ADR 0041 ueber Aussagen, die eine
Abwesenheit beschreiben.

Weil die Anbindung Aenderungen an beiden Seiten braucht, die zusammen richtig
sind oder gar nicht. Eine neue Route und der Aufruf dazu gehoeren in einen
Commit; ueber zwei Repositories verteilt sind sie zwei Commits, von denen einer
immer der aeltere ist.

`NEXT_PUBLIC_` ist ausgenommen, weil die Regel dort nichts schuetzt. Next.js
setzt den Wert beim Bauen in das ausgelieferte Buendel ein; er steht dort im
Klartext, ob die Pruefung ihn durchlaesst oder nicht. Was sie schuetzen soll —
den Dienstschluessel, den Modellschluessel, die Zugangsdaten der Testbestaende
— traegt dieses Praefix nicht. Die Ausnahme gilt **je Datei nur, wenn jede
Fundstelle sie erfuellt**, sonst genuegte eine oeffentliche Variable, um einen
Schluessel danebenzulegen. Ein zusammengesetzter Name gilt als nicht lesbar
und faellt durch.

Die Historie wird uebernommen und nicht abgeschnitten, weil siebzehn Commits
mit ausfuehrlichen Botschaften der einzige Ort sind, an dem steht, warum die
Oberflaeche so aussieht, wie sie aussieht.

## Verworfene Alternativen

**Bei zwei Repositories bleiben und den Vertrag ausbauen.** Der Weg, der
zunaechst geplant war: eine Typdatei hier, ein Abgleichskript dort, eine
Weiterleitung zwischen zwei Servern. Er traegt, kostet aber dauerhaft eine
Schicht Werkzeug, die nur die Trennung verwaltet — und die Trennung ist bei
zwei Personen mit einer Datei billiger zu haben.

**Die Oberflaeche neu schreiben statt zu uebernehmen.** Waere sauberer im
Verlauf und wirft siebzehn Commits Arbeit weg. Nicht ernsthaft erwogen, steht
hier nur, damit die Frage nicht noch einmal gestellt wird.

**Die Anbindungsschicht nach `lib/api/` legen, wie sie hiess.** Haette
bedeutet, dass jede neue Methode der Oberflaeche eine Freigabe des Gruenders
braucht, weil `lib/` ihm gehoert. Genau der Fall, den ADR 0048 fuer
`lib/modell.ts` schon einmal geloest hat, und mit derselben Antwort: der Ort
entscheidet den Besitz, also zieht die Datei.

**`process.env` unter `app/` weiterhin ganz verbieten** und die
Schalterstellung ueber eine Route holen. Waere die strengere Regel und
schuetzte nichts: der Wert stuende trotzdem im Buendel, nur mit einem Umweg
davor. Eine Regel, die nichts verhindert, aber Arbeit macht, wird umgangen.

**Die Ausnahme als Liste erlaubter Variablennamen fuehren.** Praeziser und eine
zweite Liste, die jemand vergisst. Das Praefix ist die Regel, die Next.js
selbst benutzt; eine eigene daneben liefe auseinander.

## Folgen

Das zweite Repository ist erledigt. Es bleibt als Archiv bestehen, nimmt aber
keine Commits mehr auf.

Die Oberflaeche laeuft ab jetzt auf Port 3000, im selben Server wie die Routen.
Damit gibt es keine zwei Herkuenfte und keinen Grund fuer CORS-Code.

Die Startseite gehoert der Oberflaeche. Die alte Erfassungsmaske ist unter
`/erfassung` erreichbar; ihre Gestaltung liegt als `app/erfassung/erfassung.css`
daneben, weil `app/globals.css` jetzt die Gestaltung der Oberflaeche traegt.
Nicht verschoben wurden `app/erfassung.tsx`, `app/speicher.ts`,
`app/sitzung.ts`, `app/bestandswaehler.tsx` und `app/texte/`: sie sind keine
Routen, und ein Umzug haette die Pfadangaben in acht Entscheidungen ungueltig
gemacht.

`.github/CODEOWNERS` traegt zwei Zeilen mehr, `/components/` und
`/docs/oberflaeche/`. Beide stehen nach `/docs/` beziehungsweise nach der
Auffangzeile, weil die letzte zutreffende Zeile gewinnt.

`docs/oberflaeche/ARBEITSWEISE.md` ist die frueher als `CLAUDE.md` gefuehrte
Absprache ueber Sprache, Gestaltung und Vorgehen an der Oberflaeche. Sie gilt
weiter, aber nur fuer `app/` und `components/`, und `AGENTS.md` geht ihr vor:
dessen harte Regeln sind maschinell geprueft, jene ist eine Absprache.

`scripts/pruefe-harte-regeln.mjs` nennt in der Meldung jetzt die gefundenen
Variablennamen. Vier neue Faelle in `tests/harte-regeln.test.ts` halten die
Ausnahme fest, darunter der Fall, in dem neben einer oeffentlichen Variable ein
Schluessel steht.

Die Momentaufnahme misst nicht mehr `seiten: 1`, sondern `seiten: 29`. Die
Zeile war eine der drei, die eine **Abwesenheit** behaupteten; sie hat damit
aufgehoert zu gelten, und das steht in `docs/STAND.md`.

## Offene Punkte

**Die Naht ist noch nicht genaeht.** Beide Haelften liegen jetzt nebeneinander
und beruehren sich an keiner Stelle: die Oberflaeche holt alles aus
`app/anbindung/mock.ts`, und `app/sitzung.ts` fuehrt mit `fetchMitSitzung()`
eine gebaute Bruecke ohne einen einzigen Aufrufer. Das Zusammenfuehren
beseitigt das Hindernis, nicht die Arbeit.

**Der Datenvertrag fehlt.** Vorgesehen ist `lib/vertrag.ts`: Pfade, Anfrage-
und Antwortformen, eine einheitliche Fehlerform, dazu ein Test, der die
vorhandenen Routen gegen die Pfadliste haelt. Bis er steht, kennen die beiden
Haelften zwei verschiedene Fehlerformen — `{ok: false, grund}` hier,
`{code, meldung, feld}` dort.

**Die Erfassungsmaske ist doppelt.** Sie und die Stammdatenseiten der
Oberflaeche erheben dieselben Angaben auf zwei Wegen. Sobald die Seiten am
Server haengen, faellt sie weg, mit `lib/rechnen.ts` und `lib/modell.ts`. Das
ist eine eigene Entscheidung und kein Nebenprodukt.

**`geprueft` heisst zweierlei.** An einem Beleg meint es, dass der Nutzer ihn
mit dem Papier verglichen hat (`vom_nutzer_geprueft`), an einer Abrechnung den
Freigabezustand (ADR 0054). Vor dem Zusammenfuehren lagen die beiden Woerter in
verschiedenen Repositories, jetzt im selben Baum.

**Die Bankanbindung steht nur auf einer Seite.** `docs/oberflaeche/` fuehrt
einen lizenzierten Open-Banking-Anbieter als Architektur, die Entscheidungen
dieses Repositories kennen ihn nicht, und ADR 0002 sagt, dass kein Bereich
ausserhalb der Abrechnung gebaut wird, bevor sie an zwei echten Objekten
traegt. Die Oberflaeche zeigt dazu Beispieldaten aus dem Mock. Zu klaeren,
bevor daran gebaut wird.
