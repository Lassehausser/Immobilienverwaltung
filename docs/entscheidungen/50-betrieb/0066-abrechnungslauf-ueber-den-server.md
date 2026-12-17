---
id: 0066
titel: Der Abrechnungslauf haelt fest, was der Vermieter aussagt, und die Freigabe geht je Mietverhaeltnis
status: entschieden
datum: 2026-09-08
bereich: betrieb
betrifft:
  - supabase/migrations/0020_abrechnungslauf.sql
  - lib/server/pruefung.ts
  - lib/server/schnappschuss.ts
  - app/api/objekte/[id]/pruefung/
  - app/api/objekte/[id]/zahlungen/
  - app/api/abrechnungen/
grundlage: []
verwandt: [0002, 0021, 0041, 0047, 0049, 0054, 0064, 0065]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Abrechnungslauf fuehrt den Vermieter in vier Schritten: Pruefen, Kosten,
Bestaetigen, Abschluss. Die Oberflaeche hat ihn vollstaendig gebaut, und drei
Dinge, die dabei entstehen, hatten kein Gegenstueck im Schema: der erreichte
Schritt, die Bestaetigungen im Schritt Pruefen, und die eingegangene Summe je
Mietverhaeltnis.

Dazu ein vierter Unterschied. ADR 0054 fuehrt die Freigabe **je Abrechnung**:
entwurf, geprueft, versendet, mit einem Ausloeser in der Datenbank. Die
Oberflaeche laesst den Vermieter **jedes Ergebnis einzeln** als geprueft und
gelesen abhaken. Jeder Mieter bekommt einen eigenen Brief, und gelesen wird
einer nach dem anderen.

## Entscheidung

**Der erreichte Schritt bekommt keine Spalte.** Er bleibt im Browser.

**Die Bestaetigungen und die eingegangene Summe bekommen eine.** Sie haengen an
**Objekt und Jahr**, nicht an einer Abrechnung.

**Jedes Haekchen bekommt seinen Zeitstempel**, an `abrechnung_position`. Die
Abrechnung als Ganzes geht erst nach `geprueft`, wenn keine Position mehr offen
ist; das haelt ein Ausloeser.

**Ab `geprueft` ist auch die Position unveraenderlich**, ein zweiter Ausloeser.

Die Seite Abrechnungen zeigt **Entwuerfe**, die aus den Belegen abgeleitet sind
und keine Zeile in `abrechnung` haben. Ihre Kennung ist `objekt:jahr`.

## Begruendung

Der Unterschied ist der zwischen einem Notizzettel und einem Aktenvermerk.

"Ich war bei Schritt zwei" ist ein Notizzettel. Geht er verloren, faengt der
Vermieter bei Schritt eins an, und alles ist vorbelegt — der Verlust kostet
Klicks und keine Aussage. Eine Spalte dafuer waere ein zweiter Ort fuer etwas,
das sich ohnehin ableiten laesst.

"In dieser Kostenart gab es dieses Jahr keine Kosten" ist ein Aktenvermerk. Es
ist eine Aussage des Vermieters, kein Rechenergebnis; sie traegt seine
Verantwortung, sie muss datiert sein, und sie darf einen Browserwechsel nicht
ueberleben muessen, sondern schlicht ueberleben. Dasselbe gilt fuer die
eingegangene Summe: ohne Bankanbindung ist sie das Einzige, was ueber die
Zahlungen bekannt ist.

An Objekt und Jahr und nicht an einer Abrechnung, weil beide Schritte **vor**
dem Rechnen kommen. Eine Zeile in `abrechnung` entsteht erst beim Festhalten
(ADR 0054); zu dem Zeitpunkt, an dem der Vermieter bestaetigt, gibt es sie
nicht. Der Schluessel ist deshalb das, was es dann gibt.

Die Freigabe je Mietverhaeltnis, weil die Oberflaeche recht hat: der Vermieter
liest einen Brief nach dem anderen, und "alles gelesen" ist keine Handlung,
sondern die Folge von vieren. Als Zeitstempel und nicht als Wahrheitswert, weil
eine Aussage nach Regel 8 einen Zeitpunkt hat.

Die Vollstaendigkeit als Ausloeser und nicht in der Anwendung, aus demselben
Grund wie in ADR 0054: eine Anwendungsregel setzt voraus, dass jeder
Schreibweg sie kennt, und der naechste Schreibweg ist immer der, an den niemand
gedacht hat.

Ein **zweiter** Ausloeser fuer die Positionen, weil 0015 den Stand an der
Abrechnung festhaelt und die Zahlen daneben stehen. Ohne ihn liesse sich ein
Saldo aendern, waehrend die Abrechnung unberuehrt bleibt: das Dokument beim
Mieter und die Zeile in der Datenbank saehen dann verschieden aus.

Zwei Ausloeser statt eines, weil zwei mit je einer Aussage leichter zu lesen
sind und weil die Meldung dann sagt, welche Regel gegriffen hat.

Die Entwuerfe aus den Belegen abgeleitet, weil die Seite Abrechnungen zeigen
soll, **was da ist**, und nicht, was schon gerechnet wurde. Wer eine Abrechnung
anfangen will, findet sie sonst nicht: es gibt sie ja noch nicht.

Die Hindernisse im Schritt Pruefen kommen aus `ladeUndRechne` — derselbe Weg,
den auch der Schritt Bestaetigen geht. Sie ein zweites Mal zu bestimmen hiesse,
dieselbe Regel an zwei Stellen zu fuehren, und die zweite waere die, die
vergessen wird.

Die Vollstaendigkeit vergleicht mit dem **Vorjahr**, wenn es eines gibt: was
letztes Jahr anfiel, faellt dieses Jahr vermutlich wieder an, und das ist die
belastbarste Aussage ohne Zutun. Sonst dient der Katalog als **Anhalt** — er
nennt, was es geben kann. Beides warnt und sperrt nicht.

Das Soll rechnet je angefangenem Monat und nicht tagesgenau, weil der Vermieter
es mit seinem Kontoauszug vergleicht und dort eine Zahl je Monat steht. Fuer
die Abrechnung selbst rechnet der Kern tagesgenau; das hier ist ein Vergleich
und keine Abrechnung.

Eine eigene Zahlungsart `vermieter_bestaetigt`, damit sich eine Aussage von
einer spaeter aus dem Kontoauszug gelesenen Messung unterscheiden laesst. Ohne
den Unterschied waere mit der Bankanbindung nicht mehr zu sagen, welche Zeile
gemessen und welche behauptet ist.

## Verworfene Alternativen

**Dem Lauf-Schritt eine Spalte geben.** Wurde erwogen und verworfen: siehe
Begruendung. Ein Notizzettel in der Datenbank ist eine Spalte, die bei jedem
Klick geschrieben wird und nichts aussagt.

**Die Bestaetigungen an die Abrechnung haengen** und die Zeile beim Betreten
des Laufs anlegen. Haette einen Fremdschluessel gespart und dafuer verlangt,
dass ein Rechenstand entsteht, bevor gerechnet wurde. ADR 0054 sagt, dass ein
Stand immer als Entwurf entsteht — ein leerer Entwurf ohne Ergebnis waere ein
Stand ueber nichts.

**Die Bestaetigungen als `jsonb` an einer Zeile.** Kuerzer und nicht
abfragbar: "welche Kostenarten hat der Vermieter dieses Jahr als leer erklaert"
waere eine Suche im Dokument. Dasselbe Argument wie in ADR 0054 gegen den
Schnappschuss allein als `jsonb`.

**Die Freigabe je Mietverhaeltnis nur im Browser halten**, und erst wenn alle
Haekchen gesetzt sind, die Abrechnung als Ganzes freigeben. Das war die
Empfehlung; der Gruender hat sie am 2026-09-08 verworfen. Sein Argument traegt:
mit Zeitstempeln ist spaeter zu sehen, wann welcher Brief freigegeben wurde,
und ein Versand je Mieter statt je Haus braucht diese Koernung ohnehin.

**Die Vollstaendigkeit gegen den ganzen Katalog pruefen.** Sechsunddreissig
Arten ergeben sechsunddreissig Warnungen und damit keine. Genommen werden die
umlagefaehigen als Anhalt.

**Das Soll tagesgenau rechnen**, wie der Rechenkern. Waere genauer und fuer
diesen Zweck falsch: der Vermieter vergleicht mit Ueberweisungen.

**Die Seite Abrechnungen die festgehaltenen Staende zeigen lassen.** Der
naheliegende Weg, und er zeigt eine leere Seite, solange nichts gerechnet ist.
Eine Funktion dafuer war geschrieben und ist wieder entfernt worden, weil keine
Seite sie brauchte.

## Folgen

Sieben Zugaenge mehr, siebenundzwanzig insgesamt. Vier neue Routendateien
beziehungsweise Methoden; `GET` kommt an `/api/abrechnungen` dazu.

Eine neue Tabelle `abrechnung_pruefung` mit Zugriffsregel und Isolationstest im
selben Commit (Regel 6). `zahlung` bekommt ihre Regel — die dritte der vier
Tabellen aus ADR 0007, die noch keine hatte. Es sind jetzt zwei: `zaehler` und
`zaehlerstand`.

`abrechnung_position` hat eine Spalte mehr und zwei Ausloeser, die sie halten.

`lib/server/pruefung.ts` fuehrt drei Dinge: die Pruefung, die Zahlungen und die
Entwuerfe. Alle drei rechnen den Zeitraum aus dem Wirtschaftsjahr, ueber
dieselbe Funktion wie der Rechenkern.

Die Oberflaeche hat neun Aufrufe mehr am Server, sechsundzwanzig von
vierunddreissig. `abrechnungRechnen` rechnet **und haelt fest**: erst dann gibt
es Positionen, an denen ein Haekchen haengen kann. Wer neu rechnet, bekommt
einen neuen Entwurf, und die Freigaben fallen dabei weg — das ist die
"Aenderungsstelle waehlen" des Boards, ohne eigenen Zugang.

`abrechnungLaufSetzen` und `abrechnungKorrigieren` bleiben im Mock. Der erste
hat kein Gegenstueck, der zweite ist beim Server das erneute Rechnen.

2026-09-08, beim ersten Lauf gegen die Uebungsdatenbank gefunden:

**`upsert` traegt bei einem partiellen Index nicht.** `setzeZahlung` schrieb die
bestaetigte Summe mit `upsert` und `onConflict`. Der eindeutige Index gilt aber
nur fuer `art = 'vermieter_bestaetigt'`, und Postgres nimmt einen partiellen
Index bei `on conflict` nur, wenn dieselbe Bedingung mitgegeben wird — was
PostgREST nicht ausdruecken kann. Die Absage lautete "there is no unique or
exclusion constraint matching the ON CONFLICT specification". Jetzt wird erst
geaendert und nur bei null betroffenen Zeilen angelegt. Der Index bleibt: er
verhindert die doppelte Zeile auch dann, wenn ein anderer Schreibweg dazukommt.

**Drei Faelle in `tests/schnappschuss.test.ts` kannten die neue Regel nicht.**
Sie gingen von `entwurf` nach `geprueft`, ohne ein Ergebnis abzuhaken, und das
laesst der Ausloeser aus 0020 nicht mehr zu. Sie haken jetzt vorher ab. Das ist
eine Anpassung an eine **neue Entscheidung** und nicht an einen abweichenden
Wert; Regel 5 bleibt unberuehrt, und der Grund steht im Test.

2026-09-24: **Die Freigaben fallen beim Neurechnen nur noch weg, wenn sich das
Ergebnis geändert hat.** Die Oberfläche hält nach jedem Haken und beim Öffnen
von „Bestätigen" und „Abschluss" fest, und jedes Festhalten ersetzte den
Entwurf samt Haken (Issue #382). Nach ADR 0205 bleibt ein Entwurf mit gleichem
Ergebnis stehen. Entschieden, noch nicht gebaut.

2026-09-24: Gebaut, siehe ADR 0205 unter Folgen.

## Offene Punkte

**Der Lauf-Schritt geht beim Browserwechsel verloren.** Das ist die Folge der
Entscheidung und kein Versehen. Ob der Vermieter das als Verlust erlebt, ist
nicht gemessen. Zu beobachten am ersten echten Lauf.

**Die Trennung in Betriebs- und Heizkosten fehlt weiterhin.** `halteFest`
schreibt die Summe in `summe_betriebskosten_cent` und null in
`summe_heizkosten_cent`, weil das Ergebnis des Rechenkerns sie nicht getrennt
fuehrt. Steht schon in ADR 0054 und ist hier nicht angefasst.

**Eine Rechnung ueber die Jahresgrenze faellt ganz in ein Jahr.** Die Entwuerfe
uebernehmen die Regel aus `belegImZeitraum`: beim Leistungsprinzip genuegt es,
dass der Leistungszeitraum den Abrechnungszeitraum beruehrt. Eine anteilige
Aufteilung gibt es nicht, und dieselbe Rechnung erscheint deshalb in zwei
Entwuerfen. Der offene Punkt steht in `lib/rechnen.ts` und ist damit einer
mehr geworden.

2026-10-05: **Erledigt durch ADR 0290** (Issue #667). Beim Leistungsprinzip
zaehlt eine Zeile nur mit dem Teil ihres Leistungszeitraums, der in das Jahr
faellt, nach Tagen; Hausgeld- und Messdienstabrechnungen fallen ungeteilt in
das Jahr mit den meisten ihrer Tage. Die alte Erfassung (`lib/rechnen.ts`)
teilt weiterhin nicht.

**Die Frist wird berechnet und nicht gelesen.** `abrechnung.frist_ende` ist
eine generierte Spalte, aber es gibt keine Zeile, solange nichts festgehalten
ist. Die Pruefung rechnet deshalb selbst zwoelf Monate. Zwei Orte fuer dieselbe
Regel; sie stimmen heute ueberein und koennen auseinanderlaufen.

**Der Vergleich mit dem Vorjahr sucht ueber ein verschobenes Datum**, nicht
ueber das Wirtschaftsjahr des Vorjahres. Bei einem Wirtschaftsjahr, das nicht
am 1. Januar beginnt, verschiebt sich das Fenster um einen Tag, wenn ein
Schaltjahr dazwischenliegt. Fuer einen Vergleich, der ohnehin nur warnt, ist
das hingenommen.

**Der Export fehlt.** Der Schritt Abschluss zeigt eine Dokumentvorschau, und
ein PDF entsteht nirgends. Das ist der naechste Schritt nach dieser
Entscheidung und beruehrt Regel 8 unmittelbar: was das System verlaesst, ist
das Dokument und nicht der Bildschirm.
