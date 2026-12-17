---
id: 0039
titel: E-Rechnungen werden mit einem allgemeinen XML-Leser gelesen, nicht mit einer ZUGFeRD-Bibliothek
status: entschieden
datum: 2026-09-01
bereich: betrieb
betrifft:
  - package.json
  - lib/beleg/erechnung.ts
grundlage: []
verwandt: [0005, 0036, 0037, 0038]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0038 legt fest, dass eine E-Rechnung ausgelesen und nicht von einem Modell
gelesen wird. Erkannt und herausgeloest wurde das XML bereits ohne neue
Abhaengigkeit, weil `node:zlib` eingebaut ist. Zum Deuten der Felder fehlte ein
XML-Leser; Node hat keinen.

Nach ADR 0005 ist jede neue Abhaengigkeit eine Nutzerentscheidung. Die
Kandidaten wurden am 2026-09-01 an Zahlen geprueft und nicht an ihren
Beschreibungen:

| Paket | Downloads je Woche | Abhaengigkeiten | Lizenz | Stand |
|---|---|---|---|---|
| `fast-xml-parser` | 85.000.000 | 6 | MIT | aktiv |
| `@xmldom/xmldom` | 48.700.000 | 0 | MIT | aktiv |
| `txml` | 271.000 | 0 | MIT | aktiv |
| `@stackforge-eu/factur-x` | 18.000 | 2 | EUPL-1.2 | aktiv |
| `node-zugferd` | 21.000 | 4 | MIT | 0.1.1-beta, seit August 2025 unberuehrt |

## Entscheidung

Gelesen wird mit `@xmldom/xmldom`. Die Zuordnung der Felder aus CII und UBL
steht in `lib/beleg/erechnung.ts` und ist selbst geschrieben.

Keine ZUGFeRD-Bibliothek und kein Dienst.

## Begruendung

Die spezialisierten Pakete sind auf das **Erzeugen** von E-Rechnungen gebaut.
Gebraucht wird die andere Richtung. Sie liegen ausserdem zwei bis drei
Groessenordnungen unter den allgemeinen Lesern, und `node-zugferd` steht bei
0.1.1-beta. In einem Repository, dessen Code niemand gegenliest, ist ein
Nischenpaket, das die Richtigkeit von Rechnungsbetraegen traegt, das groessere
Risiko und nicht das kleinere.

`@xmldom/xmldom` statt `fast-xml-parser` wegen der null Abhaengigkeiten gegen
sechs. Bei einer Bibliothek, durch die Geldbetraege laufen, wiegt die kleinere
Angriffsflaeche mehr als der bequemere Aufruf. Genau dafuer ist ADR 0005 da.

Gebraucht werden rund zehn Feldpfade. Das ist ueberschaubar und mit Beispielen
pruefbar; die Zuordnung traegt 95 Testfaelle.

## Verworfene Alternativen

**`fast-xml-parser`.** Der bekanntere, gibt ein einfaches Objekt statt eines
Baums zurueck und kann Namensraumpraefixe von sich aus entfernen, was die
Zuordnung kuerzer gemacht haette. Ausgefallen an den sechs weiteren Paketen im
Baum fuer eine Aufgabe, die eine Funktion braucht.

**`@stackforge-eu/factur-x`.** Nimmt die Feldzuordnung ab und wird aktiv
gepflegt. Ausgefallen an drei Punkten: 18.000 Downloads statt Millionen, auf das
Erzeugen ausgelegt, und EUPL-1.2 als Copyleft-Lizenz, die die Bereitstellung
ueber ein Netz ausdruecklich nennt. Ob das fuer ein verkauftes Produkt traegt,
ist eine Rechtsfrage und keine, die hier beantwortet wird.

**`node-zugferd`.** 0.1.1-beta, seit einem Jahr unberuehrt, zieht `pdf-lib`,
`zod` und `fast-xml-parser` mit.

**Ein Dienst: der Apify E-Invoice Parser oder `@normapi/client` fuer die
KoSIT-Pruefung.** Beide schicken die Rechnungsdaten an einen fremden Server.
Das waere eine zweite Uebermittlung neben Mistral, und ausgerechnet fuer die
Belege, die nach ADR 0038 das Haus gar nicht verlassen muessen.

**Selbst schreiben, ohne Paket.** Keine neue Abhaengigkeit, aber ein
handgeschriebener XML-Leser faellt bei der einen Rechnung um, auf die es
ankommt. Fuer die blosse Erkennung reicht `node:zlib`; fuer das Deuten nicht.

## Folgen

Gelesen wird ueber den lokalen Namen der Elemente, ohne Praefix und ohne
Namensraum. Praefixe sind frei waehlbar und CII kennt mehrere
Namensraumfassungen; ein Leser, der auf `ram:` besteht, faellt bei der ersten
Rechnung um, die `a:` schreibt. Gesucht wird entlang eines Pfades und nie im
ganzen Dokument, weil `ID` in CII an einem Dutzend Stellen vorkommt.

**Betraege aus XML werden umgeschrieben und nicht durchgereicht.** XML schreibt
Dezimalzahlen mit Punkt und ohne Tausendertrennzeichen: `1.234` heisst dort ein
Euro dreiundzwanzig, in deutscher Schreibweise heisst dasselbe
eintausendzweihundertvierunddreissig Euro. `euroZuCent` aus `lib/geld-text.ts`
auf einen XML-Wert anzuwenden waere ein stiller Fehler um den Faktor tausend.
`lib/beleg/erechnung.ts` liest deshalb streng nach XML-Regeln und schreibt in
deutscher Schreibweise wieder hin. Das ist keine zweite Fassung derselben Regel,
sondern eine andere Schreibweise.

Was sich nicht streng lesen laesst, wird null und bekommt einen Befund. Lieber
kein Betrag als ein falscher.

## Offene Punkte

**Geprueft ist gegen selbst gebaute Beispiele**, nicht gegen die offiziellen
Musterdateien des Standards. Die gehoeren nachgezogen, sobald echte E-Rechnungen
vorliegen; bis dahin ist die Zuordnung an nachgebauten und nicht an echten
Dokumenten belegt.

2026-09-01, noch am selben Tag: **Erledigt, und der Punkt hat sich gelohnt.**
Geprueft gegen den ZUGFeRD-Korpus und die KoSIT-Testsuite, 258 Dateien.
Ergebnis und Vorgehen in `docs/fachwissen/belege-messstrecke.md`,
wiederholbar mit `node scripts/pruefe-musterrechnungen.mjs`.

Der erste Lauf hat vier Fehler gefunden, alle in Code, der gegen selbst gebaute
Beispiele gruen war: den mehrere tausend Zeichen langen Nutzungsrechte-Vorspann
der Musterdateien, die Annahme dass Zeilen brutto sind statt netto, fehlende
Abschlaege und Zuschlaege auf Belegebene, und einen Faktor hundert bei Betraegen
unter einem Euro. Fuer jeden steht seitdem ein Test.

Heute: 258 von 258 gelesen, Gegenrechnung 242 von 247. Die fuenf sind benannt und
verstanden.

**Die Gueltigkeit wird nicht geprueft.** Ob eine Rechnung den Regeln der KoSIT
entspricht, sagt dieser Leser nicht. Fuer den eigenen Gebrauch reicht das; fuer
eine Aussage gegenueber Dritten nicht.

**Gutschriften werden erkannt und nicht behandelt.** `CreditNote` und der
CII-Typcode 381 laufen durch den Leser, aber der Belegweg dahinter kennt heute
nur Rechnungen. Was mit einer Gutschrift geschieht, ist nicht entschieden.
