# Umwege und Rückwege

Bestandsaufnahme zu ADR 0373 („Nach jedem Umweg führt ein Knopf dorthin
zurück, wo der Vermieter war“), Issue #1041. Gezählt am Quelltext, Stand
2026-10-15 (`main` 7c2dd8e8), nicht am Bildschirm.

Jeder Verweis, der einen Ablauf verlässt, hat eine von vier Arten:

| Art | Bedeutung | Was ADR 0373 verlangt |
|---|---|---|
| **erfassbar** | Verlangt wird eine Angabe, die sich im Schritt selbst erfassen ließe (ein Feld) | Feld in den Schritt holen, Verweis entfällt (Punkt 1) |
| **rückweg** | Verlangt wird etwas, das eine eigene Seite braucht | Verweis mit Rückziel, Knopf zurück auf der Zielseite (Punkt 2) |
| **ansehen** | Zeigt nur ein Dokument, verlangt nichts | neuer Tab (Punkt 3) |
| **navigation** | Gewöhnliche Navigation, kein Teil eines Ablaufs | nichts |

Ein Fragezeichen heißt: aus dem Code nicht sicher zu entscheiden.

Die maschinelle Prüfung ist `tests/rueckweg.test.ts` mit dem Bestand
`tests/rueckweg-bestand.json`: je Datei und Zielbereich darf die Zahl der
Verweise ohne Rückziel sinken, aber nicht steigen. Am 2026-10-15 sind es 181
Verweise in 66 Dateien; darin stecken auch die Arten „ansehen“ und
„navigation“, die keinen Rückweg brauchen. Das Merkmal am Verweis heißt in der
Prüfung `rueckziel=`; wählt die Oberfläche einen anderen Namen, wird er dort
nachgezogen.

## Die Mechanismen heute

1. **`?zurueck=abschluss`** (`useRueckweg`, `app/feld-fokus.ts`, ADR 0174):
   ein einziges Ziel, `/einrichtung/abschluss`. Wirksamer Setzer ist nur
   `components/aenderungskarte.tsx`; die Setzer in
   `app/einrichtung/abschluss/vollstaendigkeit.ts` hängen an `luecken()`, das
   außer im Test nirgends aufgerufen wird (aus dem Code erschlossen).
2. **Neuer Tab aus der Einrichtung** (`verlaesstEinrichtung` in
   `components/knopf.tsx`, PR #925): nur `Textverweis`, nicht `Verweisknopf`
   und kein rohes `Link` oder `a`.
3. **`?von=dokumente`**: von der Dokumentenliste in die Sammelprüfung und
   zurück, nur in diese Richtung.
4. **Ein fester Rückweg**: die Wassermengen
   (`objekte/[id]/verbrauchsmengen/[jahr]`) führen immer „Zur Abrechnung“ auf
   Schritt Prüfen, gleich woher man kam.

Keine Seite unter `/einstellungen` liest einen Rückweg. Alle tragen über
`Bereichsseite` (`components/einstellungen.tsx`) nur „Zu den Einstellungen“.
Dort kann ein Rückknopf für alle Einstellungsseiten zugleich sitzen.

## 1. Abrechnungslauf

Pfad `app/(anwendung)/abrechnungen/[id]/(lauf)/`, dazu
`components/hinderniswege.tsx` und `components/abrechnung-an-mieter.tsx`. Der
Lauf öffnet sich auf dem erreichten Schritt; ein Rückziel `/abrechnungen/<id>/<schritt>`
trägt also schon heute, nur kennt es keine Zielseite.

| Schritt | Anlass | Ziel | Art |
|---|---|---|---|
| 1 | Miteigentumsanteile fehlen | `/objekte/<id>?einheit=` | erfassbar |
| 1 | Wohnfläche fehlt (ohne Vorschlag) | `/objekte/<id>` | erfassbar |
| 1 | Objekt fehlt, keine Wohnung | `/objekte/<id>` | rückweg |
| 1 | Kein Mietverhältnis | `/objekte/<id>/mietverhaeltnisse` | rückweg |
| 1 | Vorauszahlung fehlt | `/objekte/<id>/mietverhaeltnisse` | erfassbar |
| 1 | Keine Rechnung, Rechnung fehlt zu Abschlag/Mahnung, Vorwegabzug ohne Zeile | `/belege/neu` | rückweg |
| 1 | Keine geprüfte Rechnung, Kostenarten ohne geprüfte Rechnung: „Rechnungen prüfen“ (seit 2026-10-28) | `/belege/pruefen?objekt=` | rückweg |
| 1 | Rechnung ungeprüft | `/belege/<id>` | rückweg |
| 1 | Monat der Zahlung fehlt | `/belege/<id>` | erfassbar? |
| 1 | Kein Verteilerschlüssel | `/belege/<id>` | erfassbar |
| 1 | „laut Messdienst“ ohne Beträge | `/belege/<id>` | rückweg |
| 1 | Abschlag oder Mahnung öffnen | `/dokumente/<id>` | erfassbar? |
| 1 | Wassermengen eintragen oder ändern | `/objekte/<id>/verbrauchsmengen/<jahr>` | rückweg (fester Rückweg, s. o.) |
| 1 | Alte Abrechnung nicht übernommen | `/einrichtung/upload/abrechnung/pruefen` | rückweg |
| 1 | Zu den Mietverhältnissen (unter der Personenzahl) | `/objekte/<id>/mietverhaeltnisse` | navigation? |
| 1 | Vertrag, Abrechnung, Hausgeldabrechnung, Quelle eines Vorschlags ansehen | `/dokumente/<id>` | ansehen |
| 1 | Rechnung öffnen (Hinweis, Ausgelassenes, nicht umlagefähig) | `/belege/<id>` | ansehen |
| 4 | Einnahmen nicht bestimmbar, nichts berechenbar, Mietstufe fehlt, Mieter fehlt | `/objekte/<id>/mietverhaeltnisse` | rückweg |
| 4 | Konto für Zahlungen fehlt | `/einstellungen/zahlungskonto` | erfassbar (ADR 0369: in Schritt 1) |
| 4 | Profil fehlt | `/einstellungen/konto` | erfassbar? |

32 Anlässe, wo das Issue elf nannte. Neu gegenüber dem Issue: der Vorwegabzug
ohne Zeile, der Verweis unter der Personenzahl, die Quelle des
Personenzahl-Vorschlags, die Flächenvorschläge, der Vorauszahlungshinweis und
die fehlende Mietstufe im Abschluss.

## 2. Einrichtung

Fast alles hier ist **ansehen** und geht schon in einen neuen Tab (Verträge,
Schreiben, Duplikate, Abrechnungen ansehen, AGB, Datenschutz). Ausnahmen:

| Anlass | Ziel | Art | Heute |
|---|---|---|---|
| „Berichtigen“ (Abrechnungsprüfung), „Objekt → Umlagepraxis“ | `/objekte/<id>/umlagepraxis` | rückweg | neuer Tab |
| „Öffnen“ im Hinweis „… ist wieder da“ (`components/entfernt-hinweise.tsx`) | `/dokumente/<id>` | ansehen | seit `nachpruefung-einrichtung` `Textverweis`, neuer Tab; auf den Prüfseiten der Einrichtung springt er zur Karte |
| „Anmelden“ auf „Konto erstellen“ | `/anmeldung` | navigation | seit `nachpruefung-einrichtung` gleicher Tab (`weiterfuehrend`) |
| „Hausgeldabrechnung ansehen“ unter der Eigentümergemeinschaft im Objektformular | `/dokumente/<id>` | ansehen | neuer Tab; derselbe Baustein wie in der Abrechnung (`HausgeldVerweis`) |

## 3. Belege, Dokumente, Sammelprüfung

| Von | Anlass | Ziel | Art |
|---|---|---|---|
| Dokument | „Zum Mietverhältnis“, „Zur Umlagepraxis“, Stift an einer Angabe | `/objekte/<id>/…` | rückweg |
| Dokument | „Zum Objekt“ (andere Heizungsart) | `/objekte/<id>` | erfassbar? |
| Mietanpassung | Zustimmung offen, „die Frage steht beim Objekt“ | `/objekte/<id>` | rückweg? |
| Dokument ohne Objekt | „… anlegen“ | `/objekte/neu` | rückweg (danach heute auf `/objekte`) |
| überall | „Jetzt prüfen“ in der Leseleiste | `/einrichtung/upload/…/pruefen` | rückweg? |
| Sammelprüfung | Rechnung öffnen, Den anderen ansehen, Nebeneinander ansehen | `/belege/<id>`, `…/duplikat` | ansehen (Issue #793) |
| Sammelprüfung | Ansehen eines Dokuments ohne Objekt | `/dokumente/<id>?rueckziel=/belege/pruefen?…` | rückweg, selber Tab, mit Abfrage (ADR 0504, #1721) |
| überall | „Wird gelesen“ in der Leseleiste, zur Seite, die auf die Station wartet | `/objekte/neu` und die Prüfseiten | navigation (ADR 0481) |
| „Dateien dieses Dokuments“ | Vorschaubild einer Seite | die Seite selbst, signierte Adresse | ansehen, neuer Tab (Issue #1610) |
| Objekt anlegen | „Rechnungen prüfen“ | `/belege/pruefen?von=objekt-neu&alle=1` | rückweg über `von` (Issue #1610) |
| Objekt anlegen | „Abrechnung lesen lassen“ | `/einrichtung/upload/abrechnung/pruefen?rueckziel=/objekte/neu` | rückweg (ADR 0478) |

## 4. Objektseite

Die Karten für fehlende Angaben (`components/lueckenkarten.tsx`) speichern
selbst und haben keinen Verweis: das ist das Muster für „erfassbar“.

| Anlass | Ziel | Art |
|---|---|---|
| „n Rechnungen sind noch zu prüfen“ | `/dokumente?art=rechnung` | rückweg |
| „Rechnung hochladen“ | `/belege/neu?objekt=` | rückweg |
| „Abrechnungen ansehen“ (Umlagepraxis) | `/einrichtung/upload/abrechnung/pruefen` | ansehen? |
| Dokument ansehen | `/dokumente/<id>` | ansehen |
| Alle Rechnungen, Abrechnungen, Finanzen | | navigation |

## 5. Startseite

Kein Ablauf, sondern die Zentrale. Jeder Aufgabenverweis ist ein Umweg, von
dem man zurück auf die Startseite will; heute kennt keine Zielseite `/start`.

| Anlass | Ziel | Art |
|---|---|---|
| Rechnungen prüfen, Rechnung hochladen/erfassen | `/belege/…`, `/dokumente?art=rechnung` | rückweg |
| Dokument wartet auf Antwort | `/einrichtung/upload/…/pruefen` | rückweg |
| Zustimmung zur Mieterhöhung eintragen | `/objekte/<id>` | erfassbar? |
| Schreiben braucht Entscheidung, Vorauszahlungsänderung zuordnen | `/dokumente/<id>` | rückweg |
| Einheit steht leer, Mietverhältnis erfassen, Angaben ergänzen | `/objekte/<id>/mietverhaeltnisse` | rückweg bzw. erfassbar |
| Objekt anlegen, Einheiten erfassen | `/objekte…` | rückweg |
| Anschrift eintragen | `/einstellungen/konto` | erfassbar? |
| Bank verbinden | `/einstellungen/bankverbindungen` | rückweg |
| Abrechnung beginnen oder fortsetzen, Termine, Auf einen Blick | | navigation |

Der Wochenrückblick (`components/tagesgruss.tsx`) zeigt dieselben Aufgaben
mit denselben Zielen.

## 6. Finanzen

| Anlass | Ziel | Art |
|---|---|---|
| „Bank verbinden“ | `/einstellungen/bankverbindungen` | rückweg |
| „Kaltmiete eintragen“ | `/objekte/<id>/mietverhaeltnisse` | erfassbar? |
| „Rechnung hochladen“ | `/belege/neu` | rückweg |

## 7. Am Handy

Seit dem 2026-11-05 (ADR 0468). Die Sperre ist kein Ablauf, aus dem man
fortgeht und zurueckkehrt: von ihr gibt es nichts, wohin man zurueckwollte.

| Anlass | Ziel | Art |
|---|---|---|
| „Zur Zentrale“ auf der Sperre einer Seite, die es am Handy nicht gibt (`components/handy.tsx`) | `/start` | navigation |
| „Zur Zentrale“ in der Einrichtung, wenn der Account schon eingerichtet ist | `/start` | navigation |
| Leiste unten: Zentrale, Objekte, Hochladen, Dokumente | `/start`, `/objekte`, `/belege/neu`, `/dokumente` | navigation |

## Zielseiten, die einen Rückknopf brauchen

1. `/objekte/[id]` und `/objekte/neu`
2. `/objekte/[id]/mietverhaeltnisse`
3. `/objekte/[id]/umlagepraxis`
4. `/objekte/[id]/verbrauchsmengen/[jahr]` (den festen Rückweg ersetzen)
5. `/belege/neu` und `/belege/[id]`
6. `/dokumente/[id]` und `/dokumente` (aus „Prüfen“); `/dokumente/[id]` aus „Rechnungen prüfen“ seit ADR 0504 gebaut, auch unten
7. `/einstellungen/*` über `Bereichsseite`
8. `/einrichtung/upload/abrechnung/pruefen` und `…/mietvertraege/pruefen`

Reines Ansehen braucht keinen, es geht in einen neuen Tab (ADR 0373, Punkt 3).
