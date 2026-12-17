---
id: 0016
titel: Echte Mieterdaten kommen in drei Stufen ins System, nicht in einem Schritt
status: entschieden
datum: 2026-08-21
bereich: sicherheit
betrifft:
  - supabase/migrations/
  - .gitignore
grundlage:
  - "Art. 5 Abs. 1 lit. c DSGVO"
  - "Art. 32 DSGVO"
verwandt: [0003, 0007, 0010, 0017]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0007 sperrt die Aufnahme echter Vermieter- und Mieterdaten, bis seine fuenf
Punkte vollstaendig erledigt und extern geprueft sind. ADR 0003 und ADR 0010
verlangen zusaetzlich ein externes Sicherheitsreview und einen geuebten
Ruecksprung aus einer Sicherung.

Diese Sperre ist als ein einziger Schwellwert formuliert. Sie unterscheidet
nicht, wogegen die einzelnen Punkte schuetzen. Das fuehrt dazu, dass am ersten
echten Objekt gar nicht gearbeitet werden kann, obwohl ein Teil der Sperre
gegen eine Gefahr schuetzt, die es noch nicht gibt.

Der Gruender will die Abrechnung an einem echten Objekt seines
Familienportfolios entwickeln. Ohne echte Flaechen, Anteile, Zeitraeume und
Betraege ist das Abnahmekriterium nicht pruefbar: die berechneten Werte sollen
gegen eine real erstellte Abrechnung des Vorjahres stehen.

## Entscheidung

Die Sperre aus ADR 0007 wird nicht aufgehoben, sondern in drei Schwellen
zerlegt. Jede Stufe hat eine Bedingung, die vorher erfuellt sein muss.

**Stufe A, ab sofort.** Echte Zahlen, ersetzte Namen. Flaechen,
Miteigentumsanteile, Zeitraeume, Vorauszahlungen und Betraege stammen
unveraendert aus den echten Unterlagen. An die Stelle von Mieternamen treten
Bezeichnungen der Einheit, etwa "Einheit 1 oben links". Keine Anschriften,
keine Kontodaten, keine hochgeladenen Vertraege oder Belege.

**Stufe B, vor echten Namen und echten Dokumenten des eigenen Portfolios.**
Zwei Bedingungen, beide erfuellt:

1. Die Storage-Policies aus ADR 0007 Punkt 4 stehen.
2. Eine automatische Sicherung ist eingeschaltet und ein Ruecksprung wurde
   einmal tatsaechlich durchgefuehrt, nicht nur konfiguriert. Das ist der
   offene Punkt aus ADR 0003.

**Stufe C, vor dem ersten fremden Vermieter.** Die Zugriffsregeln je Tabelle
aus ADR 0007 Punkt 1 bis 3 und 5 sowie das externe Sicherheitsreview aus
ADR 0007 und ADR 0010.

## Begruendung

Die fuenf Punkte aus ADR 0007 schuetzen nicht dasselbe.

Die Zugriffsregeln je Tabelle und das Sicherheitsreview sichern die Trennung
**zwischen Mandanten**. Solange genau ein Nutzer existiert, gibt es keinen
zweiten Mandanten, von dem zu trennen waere. Ihr Schutzgut entsteht erst mit
dem ersten fremden Vermieter.

Die Storage-Policies schuetzen dagegen **sofort und unabhaengig von der Zahl
der Nutzer**. Ein offener Bucket ist ein Datenleck, auch wenn nur ein Nutzer
Dateien hineinlegt. ADR 0007 sagt dazu selbst: offen waere ein Datenleck mit
Mietvertraegen und Rechnungen. Deshalb bleibt dieser Punkt vorn und wandert
nicht nach hinten.

Stufe A traegt, weil das Abnahmekriterium an Zahlen haengt und nicht an Namen.
Eine Flaeche von 74,3 Quadratmetern und ein Miteigentumsanteil von 207 zu 1000
rechnen genauso, ob die Einheit nach einem Menschen oder nach ihrer Lage im
Haus benannt ist. Die Rechenlogik laesst sich damit vollstaendig entwickeln und
gegen die reale Abrechnung pruefen, ohne dass ein einziger personenbezogener
Datensatz entsteht.

## Verworfene Alternativen

**Die Sperre unveraendert stehen lassen.** Formal am saubersten, praktisch der
Stillstand: die Rechenlogik liesse sich bis zum externen Review nicht gegen
einen realen Fall pruefen, und das Review kaeme fuer ein Produkt, das noch
nichts rechnet.

**Die Sperre ganz aufheben, weil es nur einen Nutzer gibt.** Nimmt die
Storage-Policies mit, und die schuetzen sofort. Die naheliegende Abkuerzung ist
hier die gefaehrliche.

**Erfundene Zahlen statt echter Zahlen.** Loest das Datenschutzproblem und
zerstoert das Abnahmekriterium. Eine Abrechnung, die gegen ausgedachte Werte
stimmt, sagt nichts darueber, ob sie gegen die Wirklichkeit stimmt.

**Anonymisierte Zahlen, also skalierte oder verrauschte Betraege.** Erhaelt den
Personenbezug nicht und zerstoert trotzdem den Abgleich, weil die Zielwerte
nicht mehr die echten sind.

## Folgen

Bis Stufe B erreicht ist, enthaelt kein Datenbestand des Projekts einen
Personennamen, eine Anschrift oder eine Kontoverbindung.

Die Bezeichnung einer Einheit wird damit zum fachlichen Bezeichner und muss
ohne Personennamen eindeutig sein. Das Feld `einheit.bezeichnung` traegt diese
Last bereits.

Stufe B ist eine Handlung, kein Zeitpunkt. Der Ruecksprung aus einer Sicherung
muss tatsaechlich einmal ausgefuehrt worden sein. Eine eingeschaltete Sicherung
ohne geuebten Ruecksprung erfuellt die Bedingung nicht.

ADR 0007 bleibt offen. Diese Entscheidung ordnet seine Punkte zeitlich, sie
erledigt keinen davon.

2026-09-08: **`mieter` hat jetzt eine Zugriffsregel** (Migration 0018). Das
hebt Stufe B nicht auf und erleichtert sie nicht: die Bedingung bleibt die
einmal tatsaechlich durchgefuehrte Ruecksicherung. Was sich geaendert hat, ist
die Art der Sperre. Bis hierher war sie technisch — die Tabelle lieferte null
Zeilen, es ging schlicht nicht. Ab jetzt ist sie eine Verhaltensregel: in der
Uebungsdatenbank stehen erfundene Namen, und ob "Maria Schulz" erfunden ist,
sieht die Datenbank nicht. Das ist eine Verschlechterung der Absicherung und
war der Preis dafuer, dass der Name des Hauptmieters Pflichtfeld ist
(Entscheidung des Gruenders, ADR 0064). Ein Kommentar an der Tabelle sagt es
dort, wo jemand hinsieht.

2026-10-29: **Befristete Ausnahme von Stufe C für den Testnutzer-Start**
(ADR 0438). Höchstens fünfzehn eingeladene Konten, längstens bis zum
2027-03-31. Stufe B Punkt 2 wird dafür vorher erfüllt (ADR 0440). Diese
Entscheidung bleibt in Kraft.

## Offene Punkte

Ob und was die Mieter darueber erfahren muessen, dass ihre Daten ab Stufe B in
diesem System verarbeitet werden. Das ist eine Rechtsfrage und wurde hier nicht
entschieden. Zu klaeren vor Stufe B, nicht danach.

Ein Loeschkonzept und ein Verzeichnis der Verarbeitungstaetigkeiten fehlen
weiterhin. Beide sind in `docs/schema-README.md` als offen benannt und werden
spaetestens mit Stufe B faellig.

2026-08-31: **Das Loeschkonzept rueckt von Stufe B auf Stufe C.** Entscheidung
des Gruenders im Zuge von ADR 0032: solange ausschliesslich er Zugriff hat und
es seine eigenen Unterlagen sind, ist eine Loeschregel gegenstandslos. Faellig
wird sie mit dem ersten fremden Nutzer. Das Verzeichnis der
Verarbeitungstaetigkeiten ist davon nicht beruehrt und bleibt offen.

Unberuehrt bleibt ebenso die Reihenfolge innerhalb von Stufe B: Belege und
Vertraege des eigenen Portfolios kommen gemeinsam herein, nicht gestaffelt. Ein
Vorschlag, Vertraege bis nach dem externen Sicherheitsreview zurueckzuhalten,
wurde am selben Tag verworfen (ADR 0032, Offene Punkte).

Ob der Gruender als Verarbeiter seiner eigenen Mieterdaten anders zu behandeln
ist als ein fremder Vermieter. ADR 0003 spricht von Design-Partnern, deren
Daten mit ihrem Wissen verarbeitet werden; die Mieter gehoeren nicht zu diesem
Kreis.
