---
id: 0064
titel: Objekte, Profil und Mieter gehen ueber den Server, und der Baum wird beim Aendern nicht ersetzt
status: entschieden
datum: 2026-09-08
bereich: betrieb
betrifft:
  - supabase/migrations/0017_profil_absender.sql
  - supabase/migrations/0018_mieter_zugriffsregel.sql
  - lib/server/stammdaten.ts
  - lib/server/profil.ts
  - app/api/objekte/
  - app/api/profil/
  - app/anbindung/index.ts
grundlage:
  - "§ 4 Nr. 12a UStG"
  - "Art. 5 Abs. 1 lit. c DSGVO"
verwandt: [0016, 0045, 0047, 0052, 0054, 0060, 0063]
ersetzt:
geprueft: nein
---

## Kontext

Mit ADR 0063 steht der Vertrag, und es haengt nichts daran. Die Oberflaeche
holt alles aus dem Mock, und `ANGEBUNDEN` ist leer.

Der erste Schritt der Einrichtung, den der Server tragen kann, sind die
Stammdaten. Sie sind die Voraussetzung fuer alles Weitere: eine Belegdatei wird
unter der Kennung ihres Objekts abgelegt, eine Abrechnung braucht Wohnflaechen
und Zeitraeume, und der Rechenkern verlangt je Mietverhaeltnis eine
Vorauszahlung und eine Personenzahl.

Drei Dinge fehlten dafuer.

`profil` hatte drei Spalten: `id`, `anzeigename`, `ist_unternehmer`. Auf einer
Betriebskostenabrechnung steht ein Absender mit Namen und Anschrift.

`mieter` stand seit 0001 mit Row Level Security und ohne Regel da — eine von
vier verbliebenen. Die Einrichtung fragt seit dem 2026-09-07 Vor- und Nachname
des Hauptmieters als Pflichtfeld ab.

Und es gab keine Route: `api_routen` waren sechs, keine davon fuer Objekte.

## Entscheidung

Objekte, Wohnungen, Mietverhaeltnisse, Profil und der Abschluss der Einrichtung
gehen ueber Routen unter `app/api/`. Neun Zugaenge, alle im Vertrag.

Die Oberflaeche schickt und bekommt einen **Baum**; der Server loest ihn in
Zeilen auf.

**Eine Wohnung mit Kennung bleibt dieselbe Zeile.** Beim Aendern wird
abgeglichen und nicht ersetzt: mit `id` geaendert, ohne `id` angelegt, fehlende
geloescht.

**Zwei Felder des Profils werden abgeleitet und nicht entgegengenommen.**
`anzeigename` ist bei einer Gesellschaft deren Name, sonst Vor- und Nachname;
`ist_unternehmer` ist wahr allein fuer Formkaufleute.

**Die Steuernummer wird nicht erhoben.**

`mieter` bekommt seine Zugriffsregel. Sie ist nicht die Erlaubnis, echte Namen
einzutragen — das bleibt an Stufe B aus ADR 0016 gebunden.

## Begruendung

Der Baum, weil die Einrichtung fachlich **ein** Vorgang ist. Ein Objekt ohne
seine Wohnungen ist kein halbes Objekt, sondern ein unbrauchbares, und der
Nutzer traegt sie in einem Formular ein. Fuenf Aufrufe daraus zu machen hiesse,
ihm die Fremdschluessel der Datenbank vorzuhalten.

Abgleichen statt ersetzen, weil `mietverhaeltnis` an der Wohnung haengt und
`abrechnung_position` am Mietverhaeltnis. Loeschen und Neuanlegen waere kuerzer
zu schreiben und wuerde einen freigegebenen Stand mitnehmen, weil jemand eine
Zimmerzahl berichtigt. ADR 0054 haelt fest, dass ein zugegangenes Dokument
nicht zurueckgenommen, sondern ersetzt wird; das gilt auch fuer die Grundlage
darunter.

Rueckbau statt Transaktion, weil der Client ueber PostgREST spricht und das
keine Transaktion ueber mehrere Aufrufe kennt. Geht ein Schritt schief, faellt
das Objekt, und die Kaskade nimmt alles mit. Ein halbes Objekt waere schlimmer
als keines: der Nutzer saehe es in der Liste und wuesste nicht, was fehlt.
Dasselbe Muster steht in ADR 0052.

`anzeigename` abgeleitet, weil eine Abrechnung im Namen der falschen Partei
formal angreifbar ist und wer sich anmeldet nicht zwingend ist, wer vermietet.
`ist_unternehmer` abgeleitet, weil "Gesellschaft" als Grundlage nicht traegt:
die Vermietung von Wohnraum ist nach § 4 Nr. 12a UStG umsatzsteuerfrei, eine
wohnwirtschaftlich vermietende GbR also kein Unternehmer im
umsatzsteuerlichen Sinn und eine WEG erst recht nicht.

Beides als Funktion und nicht als generierte Spalte, weil die Regel fuer
`ist_unternehmer` eine Naeherung ist, die sich aendern wird, sobald jemand nach
§ 9 UStG zur Umsatzsteuer optiert. Eine generierte Spalte waere schwerer zu
berichtigen.

Keine Steuernummer, weil eine Betriebskostenabrechnung an einen Wohnraummieter
keine Umsatzsteuer ausweist und sie deshalb nicht braucht. Sie ohne
Verarbeitungszweck zu erheben widerspraeche Art. 5 Abs. 1 lit. c DSGVO, den
ADR 0016 selbst als Grundlage fuehrt.

`gueltig_bis` der Stufen leitet der Server ab, weil die Oberflaeche Stichtage
erhebt und keine Zeitraeume: der Vermieter weiss, ab wann etwas gilt, nicht bis
wann. Die Datenbank leitet es nicht ab; sie prueft nur, dass sich nichts
ueberschneidet.

Der Abschluss der Einrichtung wird auf dem Server geprueft und nicht nur im
Browser, weil eine Zusicherung nach Regel 8, die ein gesperrter Knopf traegt,
eine Eigenschaft des Browsers ist und keine des Systems.

Alle Maengel auf einmal statt des ersten, wie in ADR 0052: wer ein Formular
ausfuellt, will nicht siebenmal hintereinander eine einzelne Absage.

## Verworfene Alternativen

**Je Tabelle ein Zugang, flach.** Waere naeher an der Datenbank und weiter von
der Sache weg. Die Oberflaeche muesste die Reihenfolge kennen, den Rueckbau
selbst machen und bei einem Abbruch entscheiden, was von einem halben Objekt
zu halten ist.

**Beim Aendern loeschen und neu anlegen.** Deutlich kuerzer. Faellt aus, weil
es Mietverhaeltnisse und ueber sie Abrechnungspositionen mitnimmt.

**Eine Datenbankfunktion, die den ganzen Baum in einer Transaktion schreibt.**
Loeste den Rueckbau sauber und verlegt Fachlogik nach SQL, wo sie weder
getestet noch gelesen wird. ADR 0005 haelt Supabase-Funktionen jenseits Auth,
Storage und RLS ausdruecklich fern.

**`anzeigename` und `ist_unternehmer` als generierte Spalten.** Waeren nicht zu
umgehen und sind zu starr, siehe Begruendung.

**Einen Ausloeser an `auth.users` die Profilzeile anlegen lassen.** Der uebliche
Weg. Faellt aus, weil der Ausloeser in einem Schema entstuende, das dem Projekt
nicht gehoert und bei einem Wechsel des Anbieters nicht mitkommt. Die Zeile
entsteht stattdessen mit dem ersten Speichern.

**Die Steuernummer trotzdem erheben**, weil sie spaeter gebraucht wird. Siehe
Begruendung: ein Feld dauerhaft zu fuehren, bevor klar ist wofuer, ist genau
das, was die Datenminimierung meint.

**`mieter` weiter gesperrt lassen** und den Namen als Bezeichnung der Wohnung
fuehren. War der Vorschlag und ist vom Gruender ausdruecklich verworfen worden:
der Name des Hauptmieters ist Pflicht. Die Sperre der Stufe bleibt davon
unberuehrt — sie wirkt jetzt als Verhaltensregel und nicht mehr als fehlende
Regel.

## Folgen

Neun neue Zugaenge, fuenf neue Routendateien. `tests/vertrag.test.ts` haelt sie
gegen den Vertrag; die Liste ist ohne Zutun gewachsen und beide Richtungen
stimmen.

`ANGEBUNDEN` in `app/anbindung/index.ts` ist nicht mehr leer. Elf Aufrufe
haengen am Server: Anmeldung, Profil zweimal, Objekte viermal,
Mietverhaeltnisse, Zusammenfassung und der Abschluss zweimal. Sie schalten nur
gemeinsam um, weil sie einander lesen.

`zusammenfassungLaden` bekommt **keinen** eigenen Zugang. Sie ist der Bestand,
den die Oberflaeche ohnehin holt, plus drei gezaehlte Zahlen; eine Route, die
nichts hinzufuegt, waere eine mehr, die auseinanderlaufen kann.

**Ein Fund beim Bauen, der nicht gesucht war.** `mvm_eigene` an
`mietverhaeltnis_mieter` stand seit 0001 mit `for all` und nur einem
`using`-Ausdruck. Postgres nimmt den dann auch fuer das Schreiben — die Seite
des Mieters wurde also nirgends geprueft. Solange niemand in die Tabelle
schrieb, war das folgenlos; mit dieser Entscheidung nicht mehr. B haette den
Mieter von A an ein eigenes Mietverhaeltnis haengen koennen, und B haette durch
Ausprobieren feststellen koennen, ob eine Kennung ein Mieter ist, weil der
Fremdschluessel intern mit umgangener Zugriffsregel geprueft wird. Migration
0018 setzt ein `with check` auf beide Seiten; zwei Faelle im Isolationstest
halten es fest, einer davon prueft, dass beide Absagen denselben Code tragen.

`profil` hat vierzehn Spalten mehr und einen Check, der Rechtsform und
Gesellschaftsangaben zusammenhaelt. Der Check steht an der Tabelle **und** als
Satz in `lib/server/profil.ts`: die Datenbank haelt die Regel, die Anwendung
sagt sie in einem Satz, den ein Vermieter lesen kann.

Zwei neue Aufzaehlungen, `rechtsform` und `gesellschaftsform`. Sie stehen als
Enum und nicht als Text mit Check, damit ein neuer Wert eine Migration braucht
und keine Zeichenkette irgendwo.

Es sind jetzt drei Tabellen ohne Zugriffsregel statt vier: `zaehler`,
`zaehlerstand`, `zahlung`. Das ist Punkt 2 aus ADR 0007, ein weiteres Stueck
abgetragen.

## Offene Punkte

2026-09-08, erledigt: die Migrationen sind angewendet, `lib/database.types.ts`
ist neu erzeugt, und die beiden Zusagen stehen in `lib/vertrag.ts` — `Rechtsform`
und `Gesellschaftsform` gegen die Enums der Datenbank. Der Absatz darunter
beschreibt den Stand davor.

~~**`lib/database.types.ts` ist gegenueber diesen Migrationen veraltet.**~~ Die
Typdatei wird mit `npx supabase gen types typescript --linked` erzeugt und
braucht dafuer eine angewendete Datenbank; im Arbeitsbaum, in dem diese
Aenderung entstanden ist, gab es keine Verknuepfung. Faellig sind deshalb, in
dieser Reihenfolge: `npx supabase db push`, dann `npx supabase gen types
typescript --linked > lib/database.types.ts`.

Danach gehoeren zwei Zusagen in `lib/vertrag.ts`, wie sie fuer die
Umlageschluessel und die Heizungsart schon stehen: `Rechtsform` und
`Gesellschaftsform` gegen die Enums der Datenbank.

**`scripts/typen-aktuell.mjs` faengt das nicht.** Es prueft ausschliesslich, ob
zu jeder `create table`-Anweisung ein Eintrag in der Typdatei steht, und sagt
das selbst. Eine neue Spalte und eine neue Aufzaehlung gehen still durch. Genau
dieser Fall ist jetzt eingetreten. Die Pruefung um Enums zu erweitern waere
billig und wuerde sofort rot — deshalb steht es hier und nicht im Code: es ist
eine eigene Aenderung mit einer eigenen Absicht.

**`mvk_eigene` an `mietverhaeltnis_kostenart` hat dieselbe Form** wie
`mvm_eigene` vor dieser Entscheidung: `for all` mit nur einem `using`. Sie ist
nicht mitgeaendert worden, weil in diese Tabelle nichts geschrieben wird und
ihr zweiter Elternteil `kostenart` ohnehin einen fuer alle lesbaren
Systemkatalog fuehrt. Zu berichtigen, bevor der erste Schreibweg dorthin
entsteht.

**Die Bezeichnung eines Mietverhaeltnisses geht verloren.** Sie hat keine
Spalte und kommt beim Lesen als leere Zeichenkette zurueck. Die Oberflaeche
fuehrt sie als Merkzettel; ob sie eine Spalte bekommt oder faellt, sobald der
Name des Hauptmieters da ist, ist nicht entschieden.

**Ein Mieter entsteht je Mietverhaeltnis neu.** Zieht dieselbe Person im Haus
um, steht sie zweimal in der Tabelle. Eine Zusammenfuehrung braeuchte ein
Merkmal, das zwei Menschen sicher unterscheidet, und Vor- und Nachname sind es
nicht. Hingenommen, nicht geloest.

2026-09-29: Geloest in ADR 0223, soweit eine Kontaktangabe die Person
ausweist: gleicher Name nach der Umformung und dieselbe E-Mail, IBAN oder
Telefonnummer, dann wird die vorhandene Person wiederverwendet. Ohne
Kontaktangabe entsteht sie weiter je Mietverhaeltnis neu.

**Der Durchstich im Browser steht aus.** Die Aufrufe sind angebunden und
uebersetzt, die Routen sind getestet, aber niemand hat die Einrichtung einmal
von Hand durchlaufen. Das ist der naechste Schritt und braucht eine angewendete
Datenbank.
