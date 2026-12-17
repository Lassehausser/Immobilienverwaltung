---
id: 0051
titel: Ein Beleg wird zuerst abgelegt und dann gelesen, ueber eine Route fuer alle Aufrufer
status: entschieden
datum: 2026-09-05
bereich: betrieb
betrifft:
  - supabase/migrations/0013_beleg_extraktion.sql
  - lib/server/belege.ts
  - lib/server/modell.ts
  - app/api/belege/route.ts
  - scripts/lade-beleg-hoch.mjs
grundlage: []
verwandt: [0032, 0036, 0037, 0045, 0046, 0050]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Belegweg war bis hierher vollstaendig gebaut und hatte keinen Anschluss:
`lib/beleg/` liest Rechnungen, `pruefe()` rechnet gegen, der Bucket `belege`
steht mit vier Zugriffsregeln — und nichts davon war anders erreichbar als von
der Kommandozeile. Kein Byte ist je in der Datenbank gelandet.

Mit ADR 0046 gibt es eine Sitzung, mit ADR 0045 einen Ort fuer Servercode und
mit ADR 0050 eine Kette, die an einer Stelle steht. Damit fehlt nur noch das
Bindeglied.

## Entscheidung

**Erst in den Bucket, dann zum Modell.** Die Datei wird abgelegt, bevor
irgendetwas sie liest.

**Eine Route ist der einzige Schreibweg.** `app/api/belege/route.ts` nimmt
`multipart/form-data` entgegen; `scripts/lade-beleg-hoch.mjs` ruft dieselbe
Route auf, statt einen zweiten Weg in die Datenbank zu bauen.

**Die Extraktion bekommt eine eigene Tabelle.** `beleg_extraktion` haelt
Rohantwort, Vorschlag, Befunde, Konfidenz — und den Fehlertext, wenn der Aufruf
gescheitert ist.

**Ein hochgeladener Beleg ist noch nicht vollstaendig.**
`beleg.bruttobetrag_cent` wird nullbar, die Pflicht wandert an den
Freigabezustand: `check (not vom_nutzer_geprueft or bruttobetrag_cent is not null)`.

**Der Medientyp kommt aus den ersten Bytes**, nicht aus dem Kopf der Anfrage.

## Begruendung

Die Reihenfolge ist der Kern. Ein Modellaufruf kann scheitern — Netz, Guthaben,
Ueberlastung. Geschieht das nach dem Ablegen, liegt die Datei und der Nutzer
kann es noch einmal versuchen. Geschieht es davor, ist die Datei weg, und ein
Vermieter hat sein Handyfoto einer Rechnung unter Umstaenden nur einmal.

Deshalb muss die `beleg`-Zeile vor dem Lesen entstehen koennen, und deshalb
muss `bruttobetrag_cent` nullbar werden. Die neue Bedingung ist dabei
**strenger** als der alte Zustand, nicht lockerer: bisher konnte ein Beleg mit
`vom_nutzer_geprueft = true` jeden anderen Pflichtwert vermissen lassen.

Eine eigene Tabelle und kein Feld an `beleg`, weil ein Beleg mehrfach gelesen
werden kann — ein zweiter Versuch loescht den ersten nicht — und weil die
Rohantwort gross ist. Als Spalte an `beleg` haette sie jede Abfrage
mitgeschleppt.

Der Medientyp aus den Bytes, weil der Kopf der Anfrage eine Angabe des
Absenders ist. Eine Textdatei, die `getarnt.pdf` heisst, wird abgewiesen.

Route Handler und keine Server Action: die haben ein Rumpflimit von 1 MB, ein
Beleg darf 25 MiB gross sein.

Die Extraktionszeile entsteht **auch beim Fehlschlag**, mit dem Grund im Feld
`fehler`. Ein Beleg ohne jede Spur des Fehlversuchs saehe aus wie einer, den
niemand je zu lesen versucht hat.

`herkunft` ist `text` und traegt **keine** Bedingung mit der Liste der gueltigen
Werte. Die Liste steht in `lib/beleg/verarbeitung.ts` als Typ `Herkunft`. Zwei
Listen an zwei Orten laufen auseinander, und die Abweichung faellt genau dann
auf, wenn sie schadet — dasselbe Argument wie in ADR 0050.

## Verworfene Alternativen

**Erst lesen, dann ablegen.** Spart bei einer abgewiesenen Datei einen
Schreibvorgang und verliert bei jedem gescheiterten Aufruf die Datei. Der
gesparte Schreibvorgang ist nichts wert, die verlorene Datei viel.

**Die Extraktion als `jsonb`-Spalte an `beleg`.** Weniger Migration, und
falsch: ein Beleg kann mehrfach gelesen werden, und die Rohantwort waere bei
jeder Abfrage dabei.

**Den Kommandozeilenweg unmittelbar in die Datenbank schreiben lassen.** Waere
schneller gebaut und haette zwei Wege ergeben, die nach kurzer Zeit verschieden
viel koennen. Ausserdem haette die Oberflaeche dann keinen Endpunkt, gegen den
sie vom ersten Tag an gebaut werden kann.

**Den Modellvorschlag gleich als `kostenposition` schreiben.** Naheliegend und
regelwidrig. `kostenart_id`, `umlageschluessel` und der Leistungszeitraum sind
`not null`, und alle drei sind Nutzerentscheidungen (ADR 0021, ADR 0028). Das
Bestaetigen ist ein eigener Schritt mit einer eigenen Route.

**Eine Bedingung auf `herkunft` in der Datenbank.** Siehe Begruendung.

## Folgen

Migration `0013_beleg_extraktion.sql`, angewendet auf die Uebungsdatenbank.
19 Tabellen, 19 mit Zugriffsschutz, 12 mit mindestens einer Regel.

`tests/isolation.test.ts` deckt `beleg_extraktion` mit ab, im selben Commit
(Regel 6): eigene Zeile sichtbar, fremde nicht, und zwei Versuche, eine
Extraktion an einen fremden Beleg oder unter fremder Kennung zu haengen.

`tests/belegroute.test.ts` prueft den Weg vom Byte in die Datenbank **ohne Netz
zum Anbieter**: der Beleg ist ein ZUGFeRD mit vollstaendigen Zeilen im XML, und
dafuer laeuft nach ADR 0050 kein Modell. Zwoelf Faelle, darunter der Ablagepfad
`{benutzer_id}/{objekt_id}/{beleg_id}.{ext}`, die Trennung gegen Bestand B und
die Datei, die `getarnt.pdf` heisst.

`lib/server/modell.ts` haelt den Mistral-Aufruf. Er stand bis hierher nur in
`scripts/messe-extraktion.mjs`, pfadgebunden wegen der HEIC-Wandlung; hier
kommen Bytes, weil die Route sie ohnehin hat.

**Die Momentaufnahme verliert zwei weitere Abwesenheiten.** „Kein Upload" gilt
nicht mehr, und `api_routen` steht bei zwei.

## Offene Punkte

**HEIC wird angenommen und nicht gewandelt.** Der Bucket laesst `image/heic` zu,
und ein Handyfoto von einem iPhone kommt so an. `scripts/messe-extraktion.mjs`
wandelt vorher ueber `sips`; das gibt es auf dem Server nicht. Was das Modell
mit einer HEIC-Datei anfaengt, ist nicht gemessen.

**Es gibt keine Transaktion.** Scheitert `beleg_extraktion` nach `beleg`, bleibt
ein Beleg ohne Extraktion stehen. Er ist nicht kaputt, nur unvollstaendig
gelesen, und ein zweiter Versuch legt eine neue Zeile an. Sauber waere eine
Postgres-Funktion; das ist eine eigene Entscheidung.

**Eine abgewiesene Datei wird aus dem Bucket geraeumt, eine gescheiterte
nicht.** Das ist Absicht — bei der abgewiesenen entsteht keine `beleg`-Zeile,
die auf sie zeigen wuerde. Ob im Bucket ueber die Zeit verwaiste Dateien
auflaufen, ist zu beobachten.

**Der Weg ist nur mit ZUGFeRD durchgespielt.** Der Modellweg ist in
`lib/beleg/__tests__/verarbeitung.test.ts` mit einem Stub geprueft, aber noch
nie gegen den echten Anbieter durch diese Route gelaufen. Vor echten Belegen
steht ohnehin der AV-Vertrag aus ADR 0036.
