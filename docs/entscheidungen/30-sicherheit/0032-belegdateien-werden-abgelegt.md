---
id: 0032
titel: Eine hochgeladene Belegdatei wird abgelegt und nicht nur zur Extraktion durchgereicht
status: entschieden
datum: 2026-08-31
bereich: sicherheit
betrifft:
  - supabase/migrations/
  - lib/modell.ts
grundlage:
  - "§ 259 BGB"
verwandt: [0002, 0003, 0007, 0016, 0019]
ersetzt:
geprueft: nein
---

## Kontext

Bis heute liegt kein einziges Dokument im System. Die Erfassung hält ihre Daten
im Browserspeicher (ADR 0019), und ADR 0016 Stufe A schließt hochgeladene
Verträge und Belege ausdrücklich aus.

Mit der geplanten Extraktion aus abfotografierten Rechnungen stellte sich die
Frage, wohin die Datei geht. Zwei Wege standen zur Wahl, und sie führen zu
verschiedenen Sperren: eine abgelegte Datei braucht die Storage-Policies aus
ADR 0007 Punkt 4, eine nur durchgereichte Datei braucht keinen Bucket und
deshalb auch keine Bucket-Policy.

Das Ausgangsschema hat die Frage bereits vorweggenommen, ohne dass eine
Entscheidung dazu abgelegt war: `beleg` führt seit Migration 0001 die Spalten
`datei_pfad` mit dem Kommentar „Supabase Storage", `original_dateiname`,
`erfassungsquelle` mit dem Wert `ocr` und `ocr_konfidenz`. Eine Festlegung, die
nur im Schema steht und in keiner Entscheidung, ist genau der Fall, den diese
Ablage verhindern soll.

## Entscheidung

Eine hochgeladene Belegdatei wird in Supabase Storage abgelegt und bleibt über
`beleg.datei_pfad` am Beleg. Sie wird nicht nach der Extraktion verworfen.

Vor dem ersten Upload steht ADR 0007 Punkt 4 vollständig: privater Bucket,
Policy je Nutzer, Isolationstest im selben Commit. Ohne diese drei wird keine
Datei geschrieben.

## Begründung

Der Beleg ist der Nachweis, nicht nur der Rohstoff für ein paar Zahlen.

Eine Abrechnung ist im Schema ein `jsonb`-Snapshot mit `engine_version`. Ohne
die Dateien, aus denen ihre Zahlen stammen, ist dieser Snapshot die halbe Akte:
er hält fest, was gerechnet wurde, aber nicht, woraus.

Widerspricht ein Mieter, muss der Vermieter die Rechnung vorlegen können. Das
Einsichtsrecht ist hier mit `§ 259 BGB` angegeben und **ungeprüft**; es ist der
Anlass, nicht die tragende Begründung. Tragend ist der einfachere Satz: eine
Abrechnung, deren Belege verschwunden sind, ist im Streitfall wertlos.

Stellt sich eine Extraktion später als falsch heraus, lässt sie sich ohne die
Datei nicht wiederholen. Bei einem Verfahren, das ein Modell benutzt und dessen
Version sich ändert, ist das keine Randbedingung, sondern der Normalfall.

Die spätere Vorbereitung der Steuerunterlagen aus ADR 0002 braucht dieselben
Dateien. Sie zweimal einzusammeln wäre die teurere Reihenfolge.

Und das Durchreichen spart die Storage-Policies nicht, es verschiebt sie nur.
Sobald jemand denselben Beleg ein zweites Mal sehen will, wird der Bucket
gebraucht — dann aber unter Zeitdruck.

## Verworfene Alternativen

**Die Datei nur durchreichen und danach verwerfen.** Browser, Route, Modell,
Felder zurück, Datei weg. Das war der Vorschlag im Gespräch und hätte ADR 0007
Punkt 4 vorerst umgangen, weil es ohne Bucket nichts zu schützen gibt. Sein
Vorteil war Geschwindigkeit, nicht Richtigkeit: das Datenschutzproblem löst er
nicht, denn die Datei verlässt den Rechner ohnehin (ADR 0003), und er erzeugt
Abrechnungen ohne Nachweis. Als **Zwischenzustand** bleibt er brauchbar, solange
die Storage-Policies noch nicht stehen. Als Zielzustand fällt er aus.

**Die Datei beim Nutzer lassen, wie ADR 0019 es für die Erfassungsdaten tut.**
Konsequent zum heutigen Stand, aber Browserspeicher ist für Dateien zu klein,
und der Bestand hinge an einem Rechner. ADR 0019 beschreibt diesen Übergang
selbst als sein eigenes Ende.

**Die Datei als `bytea` in der Datenbank.** Erspart das zweite Policy-System,
bläht dafür jedes Backup, verteuert jede Abfrage und macht aus Postgres ein
schlechtes Dateisystem. Die Trennung, die Supabase hier vorgibt, ist die
richtige.

## Folgen

ADR 0007 Punkt 4 ist damit nicht mehr einer von fünf Punkten, sondern die harte
Vorbedingung dieses Bereichs. Er wandert in der Reihenfolge nach vorn.

Der erste Upload ist zugleich der Übergang zu Stufe B aus ADR 0016. Damit wird
dessen zweite Bedingung fällig, die bisher niemanden betraf: eine automatische
Sicherung, aus der ein Rücksprung einmal tatsächlich durchgeführt wurde. Eine
eingeschaltete Sicherung genügt nicht.

Ein Löschkonzept ist ab hier nicht mehr aufschiebbar. Siehe Offene Punkte.

`beleg.datei_pfad` und `original_dateiname` bekommen zum ersten Mal einen Wert.
`erfassungsquelle` unterscheidet dann `manuell` von `ocr`, und `ocr_konfidenz`
wird gefüllt. Alles vier existiert bereits, keine Migration nötig.

`vom_nutzer_geprueft` bleibt unberührt: eine extrahierte Zahl ist ein Vorschlag,
kein Ergebnis. AGENTS.md Regel 3 und Regel 8 gelten unverändert.

## Offene Punkte

**Aufbewahrungsdauer und Löschung.** Ein Bucket ohne Löschregel ist eine
wachsende Sammlung fremder Dokumente ohne Enddatum. ADR 0016 nennt das fehlende
Löschkonzept bereits als Fälligkeit zu Stufe B; mit dieser Entscheidung wird es
konkret und betrifft Dateien, nicht nur Datensätze. Zu klären vor dem ersten
Upload, nicht danach.

2026-08-31: **Erledigt, anders entschieden als hier vorgeschlagen.** Das
Löschkonzept wird fällig, sobald fremde Nutzer auf das Produkt kommen, nicht
vorher. Begründung des Gründers: bis dahin hat ausschließlich er Zugriff, und
es sind seine eigenen Unterlagen. Das entspricht Stufe C aus ADR 0016, nicht
Stufe B. Kein Aufschub gilt dagegen für den Bucket selbst: ADR 0016 hält die
Storage-Policies ausdrücklich unabhängig von der Nutzerzahl vorn, weil ein
offener Bucket auch bei einem einzigen Nutzer ein Datenleck ist.

**Ob Mietverträge zum selben Zeitpunkt hineindürfen wie Rechnungen.** ADR 0016
nennt beide in einem Atemzug, ihr Risiko ist aber verschieden: eine
Handwerkerrechnung trägt Firmendaten, ein Mietvertrag trägt Namen, Unterschrift
und oft eine Bankverbindung. Empfehlung, nicht entschieden: Rechnungen ab
Stufe B, Verträge erst nach dem externen Sicherheitsreview aus ADR 0007 und
ADR 0010.

2026-08-31: **Erledigt, Empfehlung verworfen.** Beide Dokumentarten dürfen zum
selben Zeitpunkt hinein, es wird nicht gestaffelt. Damit bleibt ADR 0016 Stufe B
so, wie sie dort steht: Verträge und Belege des eigenen Portfolios gemeinsam,
sobald die Storage-Policies stehen und ein Rücksprung einmal geübt wurde.

**Ob die Datei zusätzlich verschlüsselt abgelegt wird**, oder ob privater Bucket
und Policy genügen.

**Wohin die Datei bei der Extraktion geht.** Diese Entscheidung regelt die
Ablage, nicht die Übertragung an ein Modell. Die Drittlandsfrage aus ADR 0003
bleibt davon unberührt und offen.

2026-09-01: **Die Vorbedingung steht, der offene Punkt bleibt offen.** Migration
0011 legt den privaten Bucket, die Regeln je Nutzer und die Zugriffsregeln für
`beleg` und `kostenposition` an, mit Isolationstest im selben Commit. Damit ist
ADR 0007 Punkt 4 erfüllt und der Satz „ohne diese drei wird keine Datei
geschrieben" nicht mehr die Sperre.

Zur Anbieterfrage selbst ist nichts entschieden. Sie wird nicht aus einer
Einschätzung beantwortet, sondern gemessen: dieselben zehn bis fünfzehn echten
Rechnungen, von Hand notierte Sollwerte, jeder Anbieter darüber, Trefferquote je
Feld. Das folgt dem Muster von Referenzfall 1. Bis das Ergebnis vorliegt, gilt
der Punkt weiter als offen.

Ein Befund aus der Recherche gehört dazu, weil er die Auswahl einschränkt: die
Anthropic-API kennt keinen EU-Regionswert, nur `us` und `global`. Claude mit
Verarbeitung in der EU gibt es nur über AWS Bedrock EU oder Google Vertex AI EU.
Mistral verarbeitet in der EU und unterliegt als französische Gesellschaft nicht
dem US-CLOUD-Act, hat aber 2025 einen US-Unterauftragnehmer aufgenommen. Beides
ist im jeweiligen Vertrag nachzulesen und nicht anzunehmen. Die abschließende
Bewertung gehört nach ADR 0003 zu einem Datenschutzberater, nicht in diese
Ablage.
