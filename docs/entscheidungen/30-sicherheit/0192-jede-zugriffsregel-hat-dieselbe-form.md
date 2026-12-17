---
id: 0192
titel: Jede Zugriffsregel hat dieselbe Form, und wessen Bestand eine Anfrage sieht, steht an einer Stelle
status: entschieden
datum: 2026-09-23
bereich: sicherheit
betrifft:
  - supabase/migrations/0058_geschichte_bleibt.sql
  - supabase/migrations/0059_zugriffsregeln_in_einer_form.sql
  - scripts/schema.mjs
  - tests/isolation.test.ts
grundlage: []
verwandt: [0003, 0007, 0010, 0035, 0045, 0088, 0111, 0193]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die 39 Zugriffsregeln des Schemas sind in 56 Migrationen von Hand entstanden,
jede nach dem Muster der vorigen abgeschrieben. Die Durchsicht vom 2026-09-23
und die Prüfung von Supabase selbst (`supabase db advisors` gegen die
Übungsdatenbank) haben an ihnen gefunden:

- 38 Regeln fragen `auth.uid()` für jede Zeile neu ab statt einmal je Abfrage.
  Supabase misst den Unterschied an einer großen Tabelle mit 179 ms gegen 9 ms.
- 49 Fremdschlüssel haben keinen Index, darunter 30 von 33 `benutzer_id`, also
  genau die Spalte, nach der jede Regel filtert. Gemessen von Supabase: 171 ms
  gegen weniger als 0,1 ms.
- Keine Regel nennt ihre Rolle. Jede wird auch für Unangemeldete ausgewertet,
  um dann nichts durchzulassen. ADR 0007 führt die Frage nach `anon` seit dem
  2026-08-06 unter Punkt 3 als offen.
- Sechs Verweise auf eigenen Bestand prüft keine Regel beim Schreiben, obwohl
  ADR 0035 es für jeden verlangt: `kostenposition.kostenart_id`,
  `mietverhaeltnis_kostenart.kostenart_id`, `mietanpassung.beleg_id`,
  `mietanpassung.ersetzt_durch`, `feldabgleich.extraktion_id`,
  `abrechnung.ersetzt_id`. Die Regeln sind auseinandergelaufen: dieselbe Prüfung
  auf `kostenart` stand in drei Tabellen und fehlte in zwei.
- `beleg_kopf_gehoert_mir` aus Migration 0035 ist `security definer` im Schema
  `public` und damit über `/rest/v1/rpc` ohne Anmeldung aufrufbar. Die Migration
  sagt das Gegenteil: `revoke ... from public` trifft das Recht nicht, das
  Supabase an `anon` einzeln vergibt.

Und eine Frage, die jede dieser Regeln berührt: der Satz „Mandant ist, wer
angemeldet ist" steckt als `auth.uid()` in allen 39. Ein zweiter Mensch auf
denselben Daten, etwa ein Miteigentümer oder ein Steuerberater, dem der
Vermieter Einsicht gibt, hieße heute, jede einzeln umzuschreiben.

## Entscheidung

Jede Zugriffsregel auf einer Tabelle in `public` hat diese Form:

1. **Wessen Bestand die Anfrage sieht, sagt `intern.mandant()`**, und nur diese
   Funktion fragt `auth.uid()`. Heute gibt sie die angemeldete Person zurück,
   wie seit ADR 0010.
2. **Abgefragt wird sie als `(select intern.mandant())`**, damit die Abfrage sie
   einmal auswertet und nicht je Zeile.
3. **Jede Regel gilt `to authenticated`.**
4. **Jeder Verweis auf eine Zeile mit Eigentümer wird beim Schreiben geprüft**,
   wie ADR 0035 es verlangt. Zeigt der Verweis auf dieselbe Tabelle, prüft eine
   Funktion in `intern`, die an der Regel vorbei liest und nur Ja oder Nein
   sagt, nach dem Muster von ADR 0088.
5. **Hilfsfunktionen der Regeln liegen im Schema `intern`**, das nicht nach
   außen freigegeben ist. `security definer` gibt es nur dort.
6. **Jeder Fremdschlüssel hat einen Index**, dessen erste Spalten seine sind.

Migration 0059 bringt alle 39 Regeln in diese Form, ohne eine inhaltlich zu
ändern, außer um die sechs fehlenden Prüfungen.

## Begründung

**Eine Stelle für den Mandanten ist das, was ADR 0111 mit „nicht verbauen"
meint.** Das Kontenmodell für mehrere Menschen auf einem Bestand wird hier nicht
gebaut. Aber wenn es kommt, ändert sich eine Funktion und nicht 39 Regeln, und
der Weg dahin steht offen: eine Sitzung, die für einen Vermieter handelt, gibt
dessen Kennung zurück. Nebenbei hängt damit genau eine Stelle an Supabase Auth,
was den Ausweichpfad auf selbst gehostetes Postgres aus ADR 0003 kürzer macht.

**`(select ...)` statt eines Aufrufs mit der Zeile.** Eine Funktion
`gehoert_mir(benutzer_id)` wäre kürzer zu lesen. Sie nimmt aber die Zeile als
Eingabe und wird deshalb je Zeile aufgerufen; Supabase warnt davor ausdrücklich.
`intern.mandant()` nimmt nichts und wird einmal ausgewertet.

**`to authenticated`**, weil die Anwendung nur als angemeldete Person liest (ADR
0045). Für Unangemeldete gilt dann keine Regel, und Row Level Security ohne
Regel liefert null Zeilen, ohne etwas auszuwerten. Die Isolationstests prüfen
genau das und bleiben unverändert grün.

**Die sechs Prüfungen**, weil ADR 0035 sie schon verlangt hat und ohne sie ein
Vermieter eine eigene Zeile an fremden Bestand hängen kann. Lesen kann er dort
weiterhin nichts; die Grenze wäre aber ein Zufall der Leseregel und keine
Zusage, dasselbe Argument wie in ADR 0035.

**Die Form als Regel und nicht als Gewohnheit**, weil die Gewohnheit genau das
hervorgebracht hat, was die Durchsicht fand. Geprüft wird sie seit ADR 0193 an
der eingespielten Datenbank.

## Verworfene Alternativen

**Je Vorgang eine eigene Regel, wie die Anleitung von Supabase für KI-Agenten es
verlangt.** Aus 39 Regeln würden rund 150, und Handarbeit je Tabelle ist das
Problem, nicht die Lösung. Der Fall, für den ADR 0007 Punkt 2 die Aufteilung
vorsah, die unveränderliche Abrechnung, halten Auslöser besser (Migration 0015,
0020, 0058). Punkt 2 bleibt in ADR 0007 offen.

**`(select auth.uid())` in jeder Regel, ohne eigene Funktion.** Gleich schnell,
und der Satz „Mandant ist, wer angemeldet ist" stünde weiter 39-mal da.

**Ein Kontenmodell mit Mitgliedschaften jetzt**, wie es Vorlagen für
Team-Software tun. Das ist ein neuer Bereich im Sinne von ADR 0111 und braucht
seine eigene Entscheidung. Die Funktion verbaut es nicht.

**Die Hilfsfunktionen in `public` lassen und nur die Rechte entziehen.** So war
es gemeint und ist es nicht geworden. Ein Schema, das gar nicht freigegeben ist,
braucht keine Rechte, die jemand vergessen kann.

## Folgen

Migration 0058 legt das Schema `intern` an, Migration 0059 `intern.mandant()`,
drei Hilfsfunktionen für Verweise auf dieselbe Tabelle, die 39 Regeln in neuer
Form und 49 Indizes. `beleg_kopf_gehoert_mir` zieht nach `intern` um. Die drei
Auslöser aus 0015, 0016 und 0020 bekommen einen festen Suchpfad, und
`public.rls_auto_enable()`, das Supabase in der gehosteten Datenbank angelegt
hat, verliert das Aufrufrecht über die Schnittstelle.

ADR 0007 Punkt 3 ist damit zur Hälfte beantwortet: keine Regel wird mehr für
`anon` ausgewertet. Die Tabellenrechte, die Supabase `anon` vergibt, bleiben.

Die vier Regeln auf `storage.objects` aus Migration 0011 fragen weiter
`auth.uid()`. Sie gelten schon `to authenticated`, liegen außerhalb von `public`
und fallen nicht unter diese Form.

## Offene Punkte

Die Erweiterung `btree_gist` liegt seit Migration 0001 in `public`. Supabase
meldet das. Ihr Eigentümer ist `supabase_admin`, und das Verschieben verlangt
Rechte, die eine Migration nicht hat. Sie steht als begründete Ausnahme in
`scripts/schema.mjs`.
