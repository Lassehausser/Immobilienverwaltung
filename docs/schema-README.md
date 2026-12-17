# Datenmodell Hausverwaltung für Kleinvermieter

Postgres-Schema für ein Tool zur Betriebs- und Heizkostenabrechnung, gerichtet an
private Vermieter mit zwei bis fünf Einheiten, die ihre Verwaltung selbst machen.

Dateien: `supabase/migrations/`, von `0001_initial_schema.sql` an fortgeschrieben.
Zielplattform: Postgres 14+ / Supabase

**Diese Datei beschreibt die Grundregeln und das Fachliche, nicht den Bestand.**
Welche Tabellen es gibt, wie ihre Spalten heißen, was beim Löschen passiert und
welche Zugriffsregel gilt, steht in der Datenbank und wird dort gelesen
(ADR 0195):

```bash
node scripts/schema.mjs mietverhaeltnis --linked   # eine Tabelle
node scripts/schema.mjs --linked                   # alle
```

Bis zum 2026-09-23 stand hier ein Baum der Tabellen. Er nannte den Stand von
Migration 0010 und 20 der damals 37 Tabellen.

---

## Zweck und Abgrenzung

Der erste Workflow war die **Betriebskostenabrechnung an den Mieter**, und sie ist
weiterhin der mit dem größten Gewicht. Seit ADR 0111 gehören die Finanzen dazu,
und Zahlungsabgleich und Mietanpassung sind seither ins Schema gekommen.
Mahnwesen und Anlage V sind weiterhin ausgeklammert (AGENTS.md, „Was das
Produkt ist").

Das Produkt erstellt **keine verbindlichen Dokumente**. Es bereitet vor, der
Vermieter prüft und verantwortet. Diese Grenze ist im Schema abgebildet
(`beleg.vom_nutzer_geprueft`) und darf nicht aufgeweicht werden, ohne die
Haftungsfrage neu zu klären.

Ein wichtiger Sonderfall ist von Anfang an mitgedacht: Vermieter, die eine
**Eigentumswohnung in einer WEG** besitzen. Für diese Gruppe entfällt fast die
gesamte Umlagerechnung, weil der WEG-Verwalter sie schon gemacht hat. Übrig
bleibt eine Übersetzungsaufgabe, die weiter unten beschrieben ist.

---

## Die fünf Grundregeln

Jede Designentscheidung im Schema folgt aus einer dieser fünf Regeln. Wer das
Schema erweitert, sollte sie einhalten.

**1. Alle Geldbeträge sind `bigint` in Cent.**
Keine Fließkommazahlen, keine gemischten `numeric`-Typen. Bei Umlagen mit
gerundeten Anteilen entstehen zwangsläufig Rundungsdifferenzen von wenigen Cent.
Die müssen sichtbar und deterministisch behandelt werden, indem die Differenz
einer festgelegten Einheit zugeschlagen wird. Mit Floats ist das nicht möglich.

**2. Alles, was sich über die Zeit ändert, ist ein Zeitraum.**
Mietverhältnisse, Personenzahlen und Leistungszeiträume sind Intervalle. Ein
Feld `anzahl_personen` am Mietverhältnis macht jede Abrechnung falsch, in der ein
Kind geboren wird oder ein Mitbewohner auszieht.

**3. Beleg und Kostenposition sind getrennt.**
Eine Stadtwerke-Rechnung enthält Wasser, Entwässerung und Grundgebühr. Eine
Hausmeisterrechnung enthält umlagefähige Pflege und nicht umlagefähige Reparatur.
Ein Beleg mit einem Betrag und einer Kostenart kann das nicht abbilden. Das ist
der häufigste Modellierungsfehler in selbstgebauten Tools.

**4. Der Leistungszeitraum steuert die Abgrenzung.**
Er steht an der Kostenposition, nicht am Beleg. Eine Rechnung vom Januar 2026 für
Leistungen aus 2025 fällt in die 2025er Abrechnung. Das Rechnungsdatum ist
Metadatum. Das Objekt trägt zusätzlich ein Flag für Abfluss- oder
Leistungsprinzip, weil der Vermieter wählen darf, dabei aber konsistent bleiben
muss. Heizkosten sind davon ausgenommen und immer verbrauchsbezogen abzugrenzen.

**5. Eine geprüfte Abrechnung ist unveränderlich.**
Sobald sie beim Mieter ist, dürfen sich ihre Zahlen nie wieder ändern, auch wenn
später ein Beleg korrigiert wird. Das vollständige Rechenergebnis wird als
`jsonb` eingefroren, zusammen mit der `engine_version`. Eine Korrektur erzeugt
eine neue Abrechnung mit Verweis auf die ersetzte.

---

## Was keine Tabelle ist

Zwei Dinge, nach denen man im Schema vergeblich sucht:

- **Leerstand** ist die Lücke zwischen zwei Mietverhältnissen auf derselben
  Einheit. Deshalb garantiert ein Exclusion-Constraint mit `daterange` und
  `gist`, dass sich Mietverhältnisse nie überlappen. Ohne diese Garantie wird der
  Leerstandsanteil falsch und der Vermieter zahlt zu viel oder zu wenig selbst.
- **Der Verbrauch** ist die Differenz zweier Zählerstände, anteilig verteilt über
  Mieterwechsel. Er wird gerechnet, nicht gespeichert.

---

## Der Kern: WEG-Abrechnung wird zu Mieterabrechnung

Ein Vermieter mit Eigentumswohnung bekommt vom WEG-Verwalter eine
Einzelabrechnung. Daraus muss eine völlig andere Abrechnung für den Mieter
entstehen: andere Kostenbasis, anderer Schlüssel, andere Frist, andere
Formvorschriften.

Die Transformation besteht aus **genau drei Operationen**:

| Operation | Beispiel | Steuerung im Schema |
|---|---|---|
| Übernehmen mit Umbenennung | "Hausmeisterkosten" wird "Hauswart" | Mapping auf `kostenart.code` |
| Streichen | Verwaltervergütung, Instandhaltungsrücklage | `kostenart.umlagefaehigkeit = 'nein'` |
| Ergänzen aus externer Quelle | Grundsteuer, Heizkosten vom Messdienst | `kostenart.quelle_ausserhalb_weg` |

Die dritte Operation ist die, die naive Tools vergessen. Wer nur die
WEG-Abrechnung einliest und filtert, verliert die Grundsteuer, und das sind im
Referenzfall unten 230,78 Euro zulasten des Vermieters.

Eine **WEG-Einzelabrechnung ist kein Beleg.** Sie enthält bereits fertig
verteilte Beträge. Deshalb existiert der Umlageschlüssel `externe_abrechnung`:
der Betrag wird übernommen und nicht neu verteilt.

### Umlagefähigkeit ist dreiwertig

`kostenart.umlagefaehigkeit` kennt `ja`, `nein` und `klaerung_erforderlich`, mit
Default auf Klärung. Mehrdeutige Kontonamen sind der Normalfall, und genau dort
sitzt das Geld. Ein Tool, das hier still entscheidet, produziert entweder eine
angreifbare Abrechnung oder einen Verlust beim Vermieter.

Der `klaerungshinweis` ist dabei das eigentliche Produkt. Bei einem Konto
"Abrechnungsdienst" steht dort die Frage, ob es der Messdienst ist (umlagefähig
nach § 7 Abs. 2 HeizkostenV) oder die Gebühr für die Erstellung der
WEG-Jahresabrechnung (Verwaltungskosten, ausgeschlossen nach § 1 Abs. 2 Nr. 1
BetrKV), mit dem Hinweis auf die Belegeinsicht nach § 18 Abs. 4 WEG.

Eine Abrechnung lässt sich erst auf `geprueft` setzen, wenn keine Position mehr
auf `klaerung_erforderlich` steht. Im Referenzfall unten betraf das drei von zwölf
Positionen. Mit dieser Quote sollte man rechnen.

### Umlagefähig ist nicht gleich umlegbar

Der BetrKV-Katalog ist die notwendige Bedingung. Die hinreichende ist die
Vereinbarung im Mietvertrag. Dafür existiert `mietverhaeltnis_kostenart`. Fehlt
dort ein Eintrag, fällt die Position heraus, auch wenn sie umlagefähig wäre.

---

## Fachliche Fallen

Diese Punkte haben sich an einem echten Dokument gezeigt und sind der Grund für
jeweils eine Designentscheidung.

**MEA und Wohnfläche fallen fast nie zusammen.** Der Miteigentumsanteil aus der
Teilungserklärung gewichtet Keller, Stellplätze und Balkone anders. Wenn im
Mietvertrag Wohnfläche vereinbart ist und der Vermieter den MEA-Betrag ungeprüft
übernimmt, ist der Anteil falsch. Deshalb liegen `einheit.wohnflaeche_m2` und
`einheit.miteigentumsanteil` getrennt vor.

**Heizkosten dürfen nie selbst verteilt werden.** Sie kommen verbrauchsabhängig
vom Messdienst und folgen nicht dem MEA. Im Referenzfall lag der Heizungsanteil
bei 25,6 Prozent gegenüber 20,7 Prozent MEA. Nach MEA gerechnet wären 540,93 Euro
zu wenig angesetzt worden.

**HeizkostenV verlangt eine ausgewiesene Aufteilung.** 50 bis 70 Prozent
verbrauchsabhängig, Rest nach Fläche, bei verbundener Anlage Trennung von
Warmwasser nach § 9. Eine Position "Heizung/Warmwasser/Kaltwasser" als ein
Sammelbetrag ist formal angreifbar. Kaltwasser fällt zudem gar nicht unter die
HeizkostenV, sondern ist eine eigene Betriebskostenposition mit eigenem
Schlüssel.

**CO2-Kostenaufteilung ab Abrechnungsjahr 2023.** Bei fossil beheizten
Wohngebäuden trägt der Vermieter nach dem Zehn-Stufen-Modell 0 bis 95 Prozent der
CO2-Kosten. Wird häufig vergessen, und zwar zulasten des Vermieters. Dafür
existieren `kostenposition.co2_menge_kg` und `co2_kosten_cent`, die der
Brennstoffrechnung entnommen werden müssen.

**Die Abrechnungsfrist ist scharf.** Zwölf Monate nach Ende des
Abrechnungszeitraums, § 556 Abs. 3 S. 2 BGB. Danach ist die Nachforderung
grundsätzlich ausgeschlossen. Verspätung des WEG-Verwalters entschuldigt in der
Regel nicht, der Vermieter muss notfalls auf eigener Grundlage abrechnen. Deshalb
ist `abrechnung.frist_ende` eine generierte Spalte und Grundlage der
Fristenüberwachung.

**Prüfung muss in beide Richtungen laufen.** Ein Filter, der nur nicht
umlagefähige Positionen entfernt, findet nie das Gegenteil. Es braucht zusätzlich
eine Vollständigkeitsprüfung gegen den BetrKV-Katalog, die fragt, warum
Positionen fehlen, die bei diesem Gebäudetyp normalerweise vorkommen:
Grundsteuer, Wasser, Abwasser, Schornsteinfeger, Straßenreinigung. Genau diese
Lücken bezahlt der Vermieter sonst selbst.

---

## Referenzfall für den Golden Test

Reales Objekt, Abrechnungszeitraum 2024, ein Vermieter mit einer Einheit in einer
WEG. MEA 207 von 1000.

| | Betrag |
|---|---|
| WEG-Einzelabrechnung, Anteil des Eigentümers | 4.374,79 |
| abzüglich Abrechnungsdienst (Klärung offen) | −202,13 |
| zuzüglich Grundsteuer aus separatem Bescheid | +230,78 |
| **Mieterabrechnung** | **4.403,44** |
| Vorauszahlungen, 160,00 × 12 | 1.920,00 |
| **Nachforderung** | **2.483,44** |

Die Nachforderung entspricht mehr als fünfzehn Monatsvorauszahlungen. Bei dieser
Größenordnung ist mit Widerspruch zu rechnen, wodurch die Formfehler oben aus
akademisch zu relevant werden.

Dieser Fall gehört als Golden Test in die Testsuite des Rechenkerns.

---

## Testen des Rechenkerns

Die Umlagelogik gehört in ein isoliertes Modul mit Unit Tests, und jede
Referenzabrechnung wird als Golden Test hinterlegt: Eingabedaten rein,
erwartetes Ergebnis pro Position hinterlegt, Test läuft bei jeder Änderung.

Der Grund ist die Arbeitsweise. KI-Coding-Tools refactoren breitflächig und
brechen dabei still Rechenlogik. Bei UI fällt das sofort auf, bei einer Umlage
nach Fläche mit Leerstandsanteil erst, wenn ein Mieter widerspricht. Die
Testsuite ist das, was bei Rechenlogik überhaupt handlungsfähig macht.

Klare Trennung, die eingehalten werden muss:

| Aufgabe | Umsetzung |
|---|---|
| Belege lesen, Kostenart vorschlagen | LLM, Ergebnis muss bestätigt werden |
| Kontonamen auf Katalog mappen | LLM, Ergebnis muss bestätigt werden |
| Umlage, Abgrenzung, HeizkostenV, CO2 | deterministischer Code, immer |
| Anschreiben, Mahnungen | Vorlagen mit Platzhaltern |

Ein LLM, das Nebenkosten rechnet, ist ein Produkt ohne Haftungsgrundlage.

---

## Row Level Security

RLS ist ab der ersten Tabelle aktiv. Nachträglich einzuführen ist deutlich
teurer, und Mieterdaten sind personenbezogene Daten nach DSGVO.

Jede fachliche Tabelle führt `benutzer_id` **direkt** mit, auch wo sie über
Fremdschlüssel herleitbar wäre. Die Redundanz ist bewusst: sie erlaubt Regeln
ohne mehrstufige Joins. Der Preis ist, dass Inserts die `benutzer_id`
konsistent setzen müssen.

Jede Regel hat seit ADR 0192 dieselbe Form, und `scripts/schema.mjs --pruefe`
hält sie in der CI gegen die eingespielte Datenbank:

- wessen Bestand eine Anfrage sieht, sagt `intern.mandant()`, abgefragt als
  `(select intern.mandant())`, damit es einmal je Abfrage geschieht;
- jede Regel gilt `to authenticated`;
- jeder Verweis auf eine Zeile mit Eigentümer wird beim Schreiben geprüft
  (ADR 0035), auch der auf dieselbe Tabelle, dann über eine Funktion in `intern`;
- jeder Fremdschlüssel hat einen Index.

Join-Tabellen ohne eigene `benutzer_id` (`mietverhaeltnis_mieter`,
`mietverhaeltnis_kostenart`) prüfen über `exists` auf die Elterntabelle.

`kostenart` ist zweigeteilt: Zeilen mit `benutzer_id is null` sind der
ausgelieferte Systemkatalog und für alle Angemeldeten lesbar. Eigene Einträge
sind privat.

Weiter zu klären, bevor echte Mieterdaten ins System kommen: EU-Hosting,
Auftragsverarbeitungsvertrag mit dem Hoster, Löschkonzept, Verzeichnis der
Verarbeitungstätigkeiten.

---

## Einspielen

Migrationen spielt `npx supabase db push` in die Übungsdatenbank ein, nach dem
Ablauf in ABLAUF.md. Eine lokale Datenbank gibt es auf den Rechnern ohne Docker
nicht; die CI startet für jeden Lauf eine wegwerfbare (ADR 0024).

Voraussetzungen: die Erweiterung `btree_gist` für die Exclusion-Constraints
(wird in Migration 0001 angelegt) und ein vorhandenes `auth.users`, das
Supabase mitbringt. Bei einem reinen Postgres ohne Supabase muss `profil.id`
auf eine eigene Benutzertabelle zeigen und `intern.mandant()` etwas anderes als
`auth.uid()` zurückgeben; das ist seit ADR 0192 die einzige Stelle.

Der `kostenart`-Katalog ist seit Migration `0002_kostenart_katalog.sql` befüllt,
orientiert an den siebzehn Ziffern des § 2 BetrKV, jeweils mit
`rechtsgrundlage` und, wo mehrdeutig, mit `klaerungshinweis`. Spätere
Migrationen haben ihn ergänzt und berichtigt.

---

## Bewusst nicht modelliert

| Weggelassen | Grund | Migrationspfad |
|---|---|---|
| Flächenhistorie | Umbauten sind selten | Tabelle `einheit_flaeche_zeitraum` mit `daterange`, plus View für den aktuellen Stand |
| Mieterportal, App | erst wenn der Kernworkflow trägt | eigene Ausbaustufe |
| Mehrbenutzerfähigkeit | Zielgruppe verwaltet allein | `intern.mandant()` ist seit ADR 0192 die eine Stelle, die sagt, wessen Bestand eine Anfrage sieht |
| WEG-Verwaltung selbst | anderes Produkt, andere Zielgruppe | nicht vorgesehen |

Zwei Zeilen standen hier bis zum 2026-09-23 und sind längst modelliert: die
Bankanbindung (Migrationen 0018 und 0023, ADR 0061) und die Mietanpassung
(Migration 0042, ADR 0119).

---

## Anschaffung und Darlehen (Migration 0040)

Seit dem 2026-09-15 trägt das Schema die Finanzierungsseite eines Hauses,
für den Bereich Finanzen (ADR 0109). Zwei Tabellen, beide mit `benutzer_id`
und Zugriffsregel, die den Elternteil `objekt` ausdrücklich prüft:

| Tabelle | Inhalt | Eindeutig |
|---|---|---|
| `anschaffung` | Kaufpreis, Erwerbsnebenkosten (eine Summe), Kaufdatum | eine Zeile je `objekt_id` |
| `darlehen` | Bezeichnung, Darlehenssumme, Auszahlungstag, Sollzins in Hundertstel Prozent, Rate je Monat, Restschuld mit Stichtag, Ende der Zinsbindung | beliebig viele je Haus |

Bewusst keine Spalten an `objekt`: das Objektformular fragt, was die
Abrechnung braucht, und der Kaufpreis gehört nicht dazu. Bewusst keine
gerechnete Spalte — Zins, Tilgung, Rendite und Cashflow entstehen beim Lesen
in `lib/finanzen/` aus diesen Angaben und den Mietstufen, Vorauszahlungen,
Zahlungen und Kostenpositionen, die es längst gibt.

Der Zinssatz steht als ganze Zahl in Hundertstel Prozent (Regel 1: keine
Fließkommazahl im Schema); 3,25 % sind 325.

---

## Offene Punkte

- Umgang mit Schätzung bei fehlender Zwischenablesung beim Mieterwechsel
- Formatvorlage für das Abrechnungs-PDF, die die formellen Anforderungen erfüllt:
  Gesamtkosten, Angabe und Erläuterung des Umlageschlüssels, Berechnung des
  Anteils, Abzug der Vorauszahlungen
- Vorauszahlungs-Check gegen das Vorjahresergebnis, mit Hinweis auf § 560 Abs. 4
  BGB. Achtung: bei der Grundsteuer liefert ein reiner Vorjahresvergleich für
  2025 falsche Warnungen, weil die Grundsteuerreform ab 01.01.2025 greift

---

## Rechtlicher Hinweis

Alle Paragraphenverweise in Schema und README sind aus dem Arbeitskontext
notiert und **nicht anwaltlich geprüft**. Vor der Implementierung der
Rechenlogik sind die Wortlaute am Gesetzestext gegenzulesen, insbesondere bei
§ 1 Abs. 2 und § 2 BetrKV, §§ 7 bis 9 HeizkostenV, § 556 Abs. 3 BGB, § 16 Abs. 2
WEG und beim CO2KostAufG. Für die Einordnung strittiger Positionen wie
Rauchwarnmeldermiete oder Hausmeisteranteile ist die aktuelle
BGH-Rechtsprechung maßgeblich.
