---
id: 0075
titel: Die Kaltmiete ist eine Zeitreihe, und der Mieter trägt seine IBAN
status: entschieden
datum: 2026-09-09
bereich: datenmodell
betrifft:
  - supabase/migrations/0028_kaltmiete_als_zeitreihe_und_iban.sql
  - lib/server/stammdaten.ts
  - tests/isolation.test.ts
grundlage:
  - "§ 558 BGB"
  - "§ 551 BGB"
  - "Art. 5 Abs. 1 lit. c DSGVO"
verwandt: [0010, 0016, 0047, 0072]
ersetzt:
geprueft: nein
---

## Kontext

Beim Lesen des Mietvertrags (ADR 0072) sind zwei Abweichungen zwischen Schema
und Wirklichkeit aufgefallen.

`mietverhaeltnis.kaltmiete_cent` ist eine einzelne Spalte. Eine Mieterhöhung
während eines laufenden Mietverhältnisses überschreibt sie, und der neue Betrag
gilt damit rückwirkend für die ganze Zeit. Das ist derselbe Fehler, den
Migration 0010 bei der Vorauszahlung behoben hat, mit demselben Satz in der
Begründung: die Rechnung wäre still falsch.

Und es gibt nirgends ein Konto. Ein Zahlungseingang trägt einen Betrag, ein
Datum und die IBAN des Absenders; ohne sie ist er keinem Mietverhältnis
zuzuordnen. Die Tabelle `zahlung` führt seit Migration 0001 einen
`verwendungszweck`, und der taugt dafür nicht — ihn schreibt der Mieter.

## Entscheidung

Die Kaltmiete wird eine Zeitreihe in der eigenen Tabelle `kaltmiete_zeitraum`,
im Aufbau wie `vorauszahlung_zeitraum` aus Migration 0010. Die Spalte
`mietverhaeltnis.kaltmiete_cent` entfällt, ihre Werte wandern vorher hinüber.

`mieter` bekommt eine Spalte `iban`. Sie führt das Konto des **Mieters**, von
dem die Miete kommt, nicht das des Vermieters, auf das sie geht.

`kaution_cent` bleibt, wo sie ist.

## Begründung

**Warum eine Zeitreihe.** Wortgleich mit Migration 0010: ein Betrag, der sich
während der Laufzeit ändert, gehört nicht in eine Spalte am Vertrag. Nach
§ 558 BGB kann die Miete erhöht werden, und eine Staffelmiete steigt nach
Plan — beides ist der Normalfall und keine Ausnahme.

**Der Schaden ist ein anderer als bei der Vorauszahlung.** Die Kaltmiete geht in
keine Betriebskostenabrechnung ein; Miete ist keine Betriebskosten. Sie trägt
den Abgleich der Zahlungseingänge. Wer wissen will, ob ein Mieter im Rückstand
ist, braucht die Miete, die im fraglichen Monat galt, und nicht die von heute.
Ohne die Reihe wäre jede Rückstandsrechnung über einen Zeitraum mit Erhöhung
falsch — und zwar unauffällig falsch.

**Zwei Tabellen und nicht eine**, obwohl eine Mieterhöhung oft beides zugleich
ändert. Die Anlässe sind verschieden: die Miete steigt nach § 558 BGB oder einer
Staffel, die Vorauszahlung nach einer Abrechnung. In einer Tabelle müsste bei
jeder Änderung des einen der andere Wert mitgeschrieben werden, und wer das
vergisst, setzt ihn stillschweigend auf den alten Stand zurück.

**Warum die Kaution bleibt.** Sie wird bei Vertragsschluss vereinbart und ändert
sich danach nicht. Steigt die Miete, steigt die Kaution nicht mit — § 551 BGB
bemisst sie an der Miete bei Vertragsschluss. Eine Zeitreihe wäre Aufwand für
einen Fall, den es nicht gibt.

**Warum die IBAN und nicht mehr.** Keine BIC: im SEPA-Raum ist sie seit 2016
entbehrlich. Kein Kontoinhaber als eigenes Feld: der Mieter steht schon in
derselben Zeile. Was nicht gebraucht wird, wird nicht erhoben.

**Warum keine Prüfung in der Datenbank.** Die Prüfziffer nach ISO 7064 prüft
`lib/beleg/pruefung.ts`. Ein von Hand nachgetragener Wert soll nicht an einer
Regel scheitern, die der Nutzer nicht sieht und deren Meldung er nicht versteht.

**Warum kein `unique` auf die IBAN.** Zwei Mieter können dasselbe Konto
benutzen. Ein Ehepaar mit Gemeinschaftskonto, das zwei Wohnungen mietet, ist der
Normalfall und kein Fehler.

## Verworfene Alternativen

**Die Spalte behalten und die Zeitreihe daneben stellen.** Wäre ohne Änderung an
`lib/server/stammdaten.ts` gegangen. Ausgefallen an genau dem Satz, mit dem
Migration 0010 dieselbe Frage entschieden hat: „Nach 1 gibt es zwei Orte für
dieselbe Tatsache." Zwei Orte laufen auseinander, und niemand merkt es.

**Die Spalte als Anfangsmiete umdeuten.** Klingt sauber — die Spalte hielte, was
der Vertrag sagt, die Reihe, was gilt. Ausgefallen, weil der Anfangswert dann
doppelt stünde, in der Spalte und in der ersten Stufe der Reihe. Dieselbe Falle
mit einem besseren Namen.

**Kaltmiete und Vorauszahlung in einer Tabelle.** Eine Mieterhöhung wäre eine
Zeile statt zweier. Ausgefallen an den verschiedenen Anlässen, siehe Begründung.

**Die IBAN am Mietverhältnis statt am Mieter.** Läge näher an der Zahlung.
Ausgefallen, weil das Konto der Person gehört und nicht dem Vertrag: wer im Haus
umzieht, behält sein Konto, und `mieter` ist genau aus diesem Grund von
`mietverhaeltnis` getrennt.

**Die IBAN verschlüsselt ablegen.** Ausgefallen, weil sie dann nicht mehr zum
Abgleich taugt, und weil eine Verschlüsselung, deren Schlüssel daneben liegt,
nur so aussieht wie Schutz. Der Schutz ist die Zugriffsregel, wie bei jeder
anderen Spalte auch.

## Folgen

**`npm run pruefe` bleibt rot, bis die Migration angewendet und
`lib/database.types.ts` neu erzeugt ist.** `scripts/typen-aktuell.mjs` meldet
`kaltmiete_zeitraum` als unbekannt. Das ist die Absicherung aus ADR 0012 und
arbeitet richtig.

**Die Schnittstelle nach außen ändert sich nicht.** `kaltmiete_cent` bleibt ein
Feld am Mietverhältnis; der Server nimmt es beim Anlegen entgegen und schreibt
daraus die erste Stufe, und beim Lesen gibt er die Stufe zurück, die heute gilt.
Die Oberfläche merkt von der Änderung nichts.

**Das ist eine Verkürzung**, und sie ist bewusst. Siehe Offene Punkte.

Die Übungsdatenbank enthält ab dieser Entscheidung Kontoverbindungen von
Mietern. Das setzt fort, was ADR 0072 für Namen und Anschriften entschieden hat,
und steht unter demselben Vorbehalt: der geübte Rücksprung aus einer Sicherung
fehlt weiterhin.

2026-09-09: **ADR 0061 Regel B6 gilt für diese Spalte mit.** Beim
Zusammenführen mit `main` ist aufgefallen, dass es seit Migration 0023 schon
Bankdaten gibt: `bankkonto.iban_maskiert` speichert die IBAN des Vermieters
**nur maskiert**, weil B6 verlangt, dass die vollständige IBAN die Oberfläche
nie erreicht — und sie gar nicht erst zu speichern war der sicherste Weg
dorthin.

`mieter.iban` speichert dagegen vollständig, und das ist nötig: sie ist der
Schlüssel, gegen den ein Zahlungseingang abgeglichen wird. `kontoumsatz.
gegenpartei_iban` ist das, was ankommt; diese Spalte ist das, was erwartet
wird. Ohne eine der beiden Seiten gibt es keinen Abgleich.

Daraus folgt keine Ausnahme von B6, sondern seine Anwendung: die IBAN des
Mieters gehört nicht in Logs, nicht in Fehlerberichte, und die Oberfläche sieht
sie maskiert. Heute ist das eingehalten, weil sie nirgends nach außen geht —
`lib/vertrag.ts` führt sie nicht. Wer die Mieterbearbeitung baut, hält es ein.

2026-09-09: **Die Zugriffsregel aus Migration 0028 war lückenhaft, der eigene
Isolationstest hat es gefangen.** In der CI ist „Nutzer B kann keine Kaltmiete
an ein fremdes Mietverhältnis hängen" rot geworden: die Datenbank hat den
Einschub angenommen.

Der Fehler ist eine Wiederholung. 0028 hat die Regel von
`vorauszahlung_zeitraum` abgeschrieben, aber aus Migration **0010** — also aus
der Fassung vor Migration 0012, und genau die trug die Lücke, die 0012
geschlossen hat. `with check (benutzer_id = auth.uid())` prüft nur, wem die
neue Zeile gehört, nicht, woran sie hängt; Postgres wertet Fremdschlüssel mit
umgangener Zugriffsregel aus. Siehe ADR 0035.

**Migration 0029** trägt die Elternprüfung nach, wortgleich mit `vz_eigene` aus
0012.

Was daran zählt, ist nicht der Fehler, sondern dass er auffiel: Regel 6
verlangt Zugriffsregel **und** Isolationstest im selben Commit, und ohne den
Test wäre die Lücke mit der Einreichung durchgegangen. Bei der Vorauszahlung
hatte 2026 derselbe Test jahrelang grün gestanden, ohne die Regel je zu
berühren — dort schlug vorher der Exclusion-Constraint zu. Der neue Test zielt
deshalb auf das zweite Mietverhältnis, das noch keine Kaltmiete trägt.

## Offene Punkte

2026-09-09: **Die Schnittstelle führt einen Betrag, nicht die Reihe.** Beim
Lesen ist es der heute geltende. Wer einen Rückstand über zwei Jahre rechnet,
braucht alle Stufen — so wie `vorauszahlungen` sie schon führt. Das ist eine
Änderung an `lib/vertrag.ts` und an der Erfassungsoberfläche und gehört in
dieselbe Einreichung wie die Ansicht, die sie zeigt.

2026-09-09: **Dieser Punkt war zu freundlich formuliert, und der Schreibweg ist
der gefährlichere.** Gemeldet von Nico bei der Durchsicht von
PR #39, im Code nachgeprüft.

`ersetzeMietverhaeltnisse()` löscht die Mietverhältnisse der Wohnung und legt
sie neu an. `kaltmiete_zeitraum` hängt mit `on delete cascade` daran, also geht
die ganze Reihe mit; danach wird **eine** Stufe geschrieben, gültig ab
Vertragsbeginn. Geladen wurde die heute geltende Miete, zurückgeschrieben wird
sie als die von Anfang an.

Ein gewöhnliches Speichern der Wohnung — auch nur, um einen Namen zu
berichtigen — ebnet damit die Historie ein und macht den aktuellen Betrag
rückwirkend. Also genau der Fehler, den diese Entscheidung beheben soll, auf
einem Weg, den sie nicht betrachtet hat.

`bereits_freigegeben` fängt es nicht: die Sperre hängt an
`abrechnung_position`, und die Kaltmiete geht in keine
Betriebskostenabrechnung ein. Ihr Verbraucher ist der Zahlungsabgleich, und
der hat keine solche Sperre.

Warum die beiden anderen Zeitreihen den Umlauf überleben: sie stehen in der
Schnittstelle als **Listen von Stufen**. Was die Schnittstelle nicht führen
kann, kann sie auch nicht zurückgeben.

Heute ist der Schaden latent — über die Oberfläche entsteht keine zweite Stufe.
Er wird real, sobald etwas eine anlegt, und das ist der Zweck der Tabelle.
Festgehalten als **Issue #44**, dazu ein Kommentar über `geltendeKaltmiete()`.

Was das über diese Entscheidung sagt: sie hat den Lesepfad angesehen und den
Schreibpfad nicht. Eine Zeitreihe einzuführen heißt, **beide** Richtungen zu
prüfen — sonst steht die Historie in der Datenbank und wird beim nächsten
Speichern eingeebnet.

2026-09-09: **Die Migration ist geschrieben und nicht angewendet.** Sie löscht
eine Spalte, und `npx supabase db push` ist eine Handlung an der echten
Datenbank. Dazu kommt eine Reihenfolge: auf einem parallelen Zweig liegt
Migration 0027, und Supabase merkt sich die **Nummer**. 0028 vor 0027
anzuwenden ist genau der Fall, vor dem `ABLAUF.md` warnt. Erst 0027, dann 0028.

2026-09-09: **Eine Mieterhöhung kann noch niemand eintragen.** Die Tabelle trägt
sie, die Oberfläche hat kein Feld dafür, und aus dem Mietvertrag geht nur die
Anfangsmiete hervor. Der Weg dorthin führt über ein Nachtragsdokument, und für
das gibt es keine Dokumentart — `belegarten.md` hat in 124 Aufnahmen keine
gesehen.

2026-09-09: **Die IBAN wird gelesen und noch nicht benutzt.** Die Zuordnung
eines Zahlungseingangs ist nicht gebaut; `zahlung` trägt bis heute keine IBAN
des Absenders, weil es keine Bankanbindung gibt (ADR 0002).
