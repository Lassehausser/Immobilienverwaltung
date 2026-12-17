---
id: 0243
titel: Die Betriebskostenabrechnung wird ein PDF je Mietverhältnis, freigegeben wird das PDF selbst, und korrigiert wird über eine neue Fassung, nie durch Überschreiben
status: ersetzt
datum: 2026-10-01
bereich: produkt
betrifft:
  - lib/server/schnappschuss.ts
  - lib/vertrag.ts
  - app/api/abrechnungen/
  - app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx
  - supabase/migrations/
grundlage:
  - "§ 556 Abs. 3 BGB"
verwandt: [0002, 0017, 0027, 0066, 0111, 0145, 0205, 0231, 0244]
ersetzt:
geprueft: nein
---

## Kontext

Lasse will am 2026-10-01 die Fähigkeit, Dokumente zu erzeugen. Das erste ist
die Betriebskostenabrechnung, danach das Schreiben zur Anpassung der
Vorauszahlungen, später Mieterhöhung, Mietvertrag, Kündigung. Gebaut wird
jetzt an der Abrechnung, mit den übrigen im Blick.

Sein Ablauf in neun Schritten: Abrechnung anstoßen, die gespeicherte alte
Abrechnung mit ihren Kostenpositionen und Schlüsseln heranziehen, mit den
gelesenen Rechnungen abgleichen, die Schlüssel anwenden, zeigen, korrigieren
lassen, nach Bestätigung speichern und ein PDF erzeugen, exportieren und
versenden, und bei einem Fehler das alte PDF nicht überschreiben, sondern
duplizieren, das Duplikat bearbeiten und das alte archivieren.

Die Schritte eins bis sechs stehen weitgehend: die Umlagepraxis je Haus,
Kostenart und Jahr aus der gelesenen alten Abrechnung (ADR 0098, 0099), ihre
Vorbelegung der Schlüssel (ADR 0146), der Lauf Prüfen, Kosten, Bestätigen,
Abschluss (ADR 0066), das Festhalten als Schnappschuss mit
`entwurf -> geprueft -> versendet` und `ersetzt` (ADR 0205, 0231).

Ab Schritt sieben fehlt alles, und drei Stellen sagen es selbst:

- ADR 0066, Offene Punkte: der Abschluss zeigt eine Vorschau, ein PDF entsteht
  nirgends — „was das System verlässt, ist das Dokument und nicht der
  Bildschirm."
- ADR 0205, Offene Punkte: das fehlende Dokument macht `versendet` zu einer
  Behauptung.
- Der Haken „Geprüft und gelesen" je Mietverhältnis wird heute an der
  Bildschirmvorschau gesetzt. Was der Vermieter abhakt, ist damit nicht das,
  was der Mieter bekommt.

Dazu zwei Lücken in den Angaben: das Profil kennt keine Bankverbindung des
Vermieters, und die Bankanbindung speichert die IBAN absichtlich nur maskiert
(Migration 0023). Und `abrechnung` trägt seit Migration 0001 den Schlüssel
`unique (objekt_id, zeitraum_von, zeitraum_bis, status)` — je Zeitraum ein
einziger Stand mit `ersetzt`. Die zweite Korrektur desselben Jahres scheitert
an der Datenbank.

Lasse hat am 2026-10-01 vier Fragen beantwortet (PDF mit einer Bibliothek,
selbst versenden, Bankverbindung je Haus mit Standard im Profil, Standardtext
je Haus änderbar) und sechs Einwände kommentiert. Die Antworten sind unten
eingearbeitet und als seine gekennzeichnet.

## Entscheidung

**Ein Dokument je Mietverhältnis, Brief und Abrechnung in einem.** Das PDF
trägt Absender, Empfänger, Zeitraum, einen kurzen Text oben, die Aufschlüsselung
als Tabelle, einen kurzen Text unten und die Bankverbindung. Ein getrenntes
Anschreiben gibt es nicht (Lasse: „ein zusammenhängendes Dokument").

**Das ausgehende Dokument ist eine eigene Sache neben dem Rechenstand.** Der
Rechenstand (`abrechnung`) hält die Zahlen je Haus und Zeitraum. Das Dokument
hält je Mietverhältnis eine Fassung: Art, Fassungsnummer, Zustand, die
gespeicherte PDF-Datei, ihre Prüfsumme und den Verweis auf die Fassung, die
es ablöst. Die Art ist zunächst nur
`betriebskostenabrechnung`; spätere Arten kommen als weitere Werte hinzu.
Was nur die Abrechnung betrifft — Tabelle, Schlüssel, Saldo — bleibt in der
Abrechnung und gehört nicht zum gemeinsamen Teil.

**Freigegeben wird das PDF, nicht der Bildschirm.** Erst entsteht das PDF und
wird gespeichert, dann sieht der Vermieter genau diese Datei, dann setzt er den
Haken. Der Haken trägt die Prüfsumme der Datei, die er gesehen hat.
Herunterladen geht erst danach, und heruntergeladen wird dieselbe Datei — sie
wird nicht neu erzeugt.

**Ein Entwurf ist noch kein Dokument.** Solange nichts freigegeben ist, wird
das PDF bei jeder Änderung der Zahlen oder Texte neu erzeugt und ersetzt,
ohne Fassungsnummer. Die Fassung beginnt mit der Freigabe.

**Was freigegeben ist, wird nie geändert.** Ein Fehler darin führt zu einer
**neuen Fassung**. Die alte bleibt vollständig erhalten, als abgelöst
markiert und weiter einsehbar. Beliebig viele Korrekturen sind möglich, jede
verweist auf ihren unmittelbaren Vorgänger (Lasse: „so viele Korrekturen
erstellen können, wie man möchte").

**Eine Korrektur fragt nach keinem Grund.** Was sich geändert hat, zeigt der
Vergleich der beiden Fassungen, die beide erhalten bleiben (Lasse: „das ist
nur Friction für den User"). Ist die abgelöste Fassung schon versendet, trägt
die neue **einen Satz**, welche sie ersetzt, mit dem Datum und ohne Beträge:
„Diese Abrechnung ersetzt unsere Abrechnung vom 05.10.2026." Eine
Gegenüberstellung von altem und neuem Ergebnis steht nicht auf dem Blatt; für
den Mieter gilt das neueste Dokument, und Fragen klärt er mit dem Vermieter
(Lasse, 2026-10-01).

**Ob der Satz kommt, hängt daran, was der Mieter schon bekommen hat**, nicht
daran, wie viele Fassungen es gibt (Lasse: „wenn der Vermieter die alte noch
nicht rausgeschickt hat, hat er noch keine bekommen").
- War noch keine Fassung versendet, trägt die neue keinen Satz. Für den Mieter
  ist sie die erste Abrechnung.
- Sonst nennt der Satz die **zuletzt versendete** Fassung — nicht die
  unmittelbare Vorgängerin, wenn diese nie hinausging. Wer Fassung 1 verschickt,
  Fassung 2 freigibt, aber nicht verschickt, und dann Fassung 3 erzeugt, bekommt
  in Fassung 3 das Datum von Fassung 1.
- Eine abgelöste Fassung lässt sich nicht mehr als versendet eintragen und nicht
  mehr als gültige herunterladen; einsehbar bleibt sie, als abgelöst gekennzeichnet.
- Wurde die abgelöste Fassung heruntergeladen, aber nicht als versendet
  eingetragen, weiß die Software nicht, ob der Mieter sie hat. Dann fragt sie
  beim Korrigieren einmal: „Haben Sie die Abrechnung vom … schon verschickt?"
  Ein Ja trägt den Versand nach, mit dem Datum, das der Vermieter nennt.

**Zwei Arten von Fehler, zwei Wege.**
- Ein Fehler, der nur das Dokument betrifft (Name, Anschrift, Text), ergibt
  eine neue Fassung für dieses eine Mietverhältnis. Der Rechenstand bleibt.
- Ein Fehler in den Zahlen ergibt einen neuen Rechenstand. Neue Fassungen
  bekommen nur die Mietverhältnisse, deren Ergebnis sich geändert hat; die
  übrigen behalten ihr Dokument.

**Eine späte Korrektur warnt und sperrt nicht.** Liegt die Korrektur nach dem
Ende der Abrechnungsfrist und verlangt sie mehr, als der Mieter bisher in der
Hand hat — mehr als die zuletzt versendete Fassung, oder überhaupt eine
Nachzahlung, wenn noch keine versendet war —, sagt die
Software das mit Begründung: nach § 556 Abs. 3 BGB ist eine Nachforderung nach
Fristablauf in der Regel ausgeschlossen (anwaltlich ungeprüft). Der Vermieter
kann die Korrektur trotzdem freigeben (Lasse: „warnen ja, mit Begründung, aber
nicht blocken").

**Versendet wird vom Vermieter selbst.** Die Software verschickt nichts. Der
Vermieter lädt das PDF herunter, verschickt es auf seinem Weg und trägt Datum
und Weg ein (Post, E-Mail, persönlich übergeben). Erst diese Angabe macht die
Fassung `versendet`.

**Absender ist der Vermieter laut Profil, nicht die angemeldete Person.** Bei
einer Gesellschaft deren Name (Migration 0017). Lasse hat bestätigt, dass
Eigentümer, Profilinhaber und Unterzeichner verschiedene Personen sein können.

**Die Bankverbindung steht als Standard im Profil, jedes Haus kann eine eigene
haben.** Sie wird vollständig gespeichert, weil sie gedruckt wird. Fehlt sie
für ein Haus und im Profil, entsteht kein PDF, und die Software sagt, was
fehlt.

**Empfänger ist der Mieter unter der Anschrift der Wohnung — außer der
Vermieter hat erklärt, dass er ausgezogen ist.** Dann gilt die Anschrift nach
Auszug (`mieter.adresse_nach_auszug`, seit Migration 0001). Fehlt sie, wird
sie beim Erzeugen abgefragt und nie geraten (Lasse: „nur wenn der Vermieter
gesagt hat, dass sie ausgezogen sind").

**Die Texte oben und unten kommen aus einer Vorlage.** Die Software liefert
einen Standardtext, den der Vermieter je Haus anpassen kann. Pflichtteile —
Zahlungsziel, Hinweis auf die Belegeinsicht, Bankverbindung — stehen fest im
Dokument und nicht im änderbaren Text. Kein Modell schreibt oder ergänzt Text,
in dem eine Zahl steht.

## Begründung

**Der Haken gilt dem, was hinausgeht.** Regel 8 verlangt, dass der Übergang
nach `geprueft` eine Handlung des Vermieters ist. Gilt der Haken einem
Bildschirm, gilt er einer Darstellung, die mit dem PDF übereinstimmen soll,
aber nicht muss: ein Seitenumbruch, eine abgeschnittene Zeile, ein Text, der
nur im PDF steht. Mit der Prüfsumme ist beweisbar, welche Datei freigegeben
wurde, und der Download liefert genau diese.

**Die Regeln der Rechnungsschreibung, auf die Abrechnung übertragen.** Lasse
hat auf die gängige Praxis aus Buchhaltungs- und Rechnungssoftware verwiesen.
Dort gilt: ein ausgestelltes Dokument wird nie geändert, eine Korrektur ist ein
neues Dokument mit Verweis auf das alte, die Kette ist lückenlos, und bis zur
Ausstellung ist ein Entwurf frei änderbar. Diese Entscheidung übernimmt diese
Punkte. Ausgestellt heißt hier freigegeben, weil ab dort der Vermieter für den
Inhalt einsteht.

**Kein Grund und keine Gegenüberstellung, aber ein Satz.** Rechnungssoftware
verlangt oft einen Korrekturgrund. Hier wäre er eine Pflichtangabe, die der
Vermieter bei jeder Korrektur tippt, obwohl die erhaltene alte Fassung dasselbe
zeigt. Eine Gegenüberstellung auf dem Blatt macht das Dokument für den Mieter
schwerer zu lesen, nicht leichter. Ganz ohne Hinweis aber hielte der Mieter zwei
gültig aussehende Abrechnungen für dasselbe Jahr mit verschiedenen Beträgen in
der Hand und könnte die falsche oder beide zahlen; im Streit stünde auf keinem
Blatt, welche gilt. Der eine Satz sagt genau das und nichts darüber hinaus.

**Kein Storno-Dokument.** Rechnungssoftware storniert, weil eine
Umsatzsteuerrechnung erst durch eine Gegenbuchung aufgehoben ist. Eine
Abrechnung an einen Wohnraummieter weist keine Umsatzsteuer aus (Migration
0017). Die neue Fassung, die in einem Satz sagt, welche sie ersetzt, leistet
für den Mieter dasselbe mit einem Blatt weniger. Das Board hat
für den Abschluss bereits so entschieden („Kein Storno-Dokument").

**Fassungen je Mietverhältnis, nicht je Haus.** Ein Tippfehler im Namen eines
Mieters ist kein Grund, vier anderen eine zweite Abrechnung zu schicken. Der
Mieter erhält Post, wenn sich für ihn etwas geändert hat, und nur dann.

**Das Dokument neben dem Rechenstand, nicht in ihm.** Ein Rechenstand gilt
einem Haus, ein Dokument einem Mieter. Sie altern verschieden: der Rechenstand
ändert sich mit den Zahlen, das Dokument auch mit einem Komma im Text. Und
nach ADR 0111 ist das Freigabemuster gemeinsame Grundlage aller Bereiche — an
`abrechnung` gebaut, wäre es abrechnungsspezifisch.

**Selbst versenden.** Den Zugang muss der Vermieter beweisen können, und das
geht mit einem Einwurf-Einschreiben besser als mit einer E-Mail. Ein eigener
Versand bräuchte einen Maildienst, die E-Mail-Adresse jedes Mieters und einen
Zugangsnachweis — drei Dinge für einen Weg, der den schwächeren Beweis liefert.

**Warnen statt sperren.** Ob eine Nachforderung nach Fristablauf ausnahmsweise
zulässig ist, hängt davon ab, ob der Vermieter die Verspätung zu vertreten hat.
Das weiß die Software nicht. Sie sagt, was sie sieht, und die Entscheidung
bleibt bei dem, der sie verantwortet.

**Die Bankverbindung je Haus.** Bei Lasse gehört der Bestand einer GbR; ein
weiteres Haus kann einer anderen Partei mit anderem Konto gehören. Ein
einziges Feld im Profil reicht dann nicht, eines je Haus ohne Standard wäre
Tipparbeit für den Normalfall.

## Verworfene Alternativen

**Das PDF überschreiben, wenn ein Fehler auffällt.** Einfacher, aber dann
lässt sich nicht mehr sagen, was der Mieter in der Hand hält. Lasse hat es
selbst ausgeschlossen.

**Den Haken an der Bildschirmvorschau lassen und das PDF beim Herunterladen
erzeugen.** So ist es heute angelegt. Freigegeben wäre eine Darstellung, und
jeder Download wäre eine neue Erzeugung, die von der vorigen abweichen kann,
sobald sich Vorlage oder Bibliothek ändern.

**Fassungen je Haus.** Eine Korrektur für einen Mieter erzeugte neue
Dokumente für alle. Siehe Begründung.

**Ein Storno-Dokument und eine neue Abrechnung.** Siehe Begründung.

**Die Software verschickt per E-Mail.** Von Lasse am 2026-10-01 zugunsten des
eigenen Versands abgewählt. Bleibt als späterer Schritt möglich; der Zustand
`versendet` trägt den Weg schon.

**Jede späte Korrektur sperren.** Siehe Begründung. Von Lasse ausdrücklich
abgewählt.

**Die Anschrift nach Auszug immer abfragen** oder aus dem Ende des
Mietverhältnisses schließen, ohne dass der Vermieter den Auszug erklärt hat.
Ein eingetragenes Vertragsende ist keine Aussage darüber, wo der Mieter heute
wohnt.

**Ein Grund je Korrektur, in einem Satz des Vermieters.** Stand im ersten
Entwurf dieser Entscheidung. Von Lasse am 2026-10-01 gestrichen: Reibung für
den Vermieter, und der Vergleich der Fassungen zeigt, was sich geändert hat.

**Altes und neues Ergebnis auf dem Blatt gegenüberstellen.** Stand ebenfalls
im ersten Entwurf. Von Lasse gestrichen: es macht das Dokument für den Mieter
undurchsichtig.

**Gar kein Hinweis auf die ersetzte Fassung.** Von Lasse erwogen und nach dem
Einwand zugunsten des einen Satzes abgewählt; siehe Begründung.

**Text je Schreiben frei.** Bei jeder Abrechnung Arbeit für jeden Mieter, und
der Pflichtteil wäre nicht mehr sicher im Dokument. Je Haus änderbar ist der
Mittelweg, den Lasse gewählt hat.

**Ein Modell formuliert den Text.** Regel 3 verbietet das Rechnen, nicht das
Schreiben. Aber ein Text mit Zahlen, den ein Modell geschrieben hat, ist eine
Zahl, die niemand nachgerechnet hat. Die Vorlage hat Platzhalter, und die
Zahlen kommen vom Server.

## Folgen

2026-10-01: **Entschieden, noch nicht gebaut.** Die Umsetzung in vier
Einreichungen nach dieser:

- Bankverbindung im Profil und je Haus, Abfrage der Anschrift nach Auszug.
- Tabelle für die Fassungen samt Isolationstest, Ablage der PDF-Dateien,
  Erzeugen des PDF auf dem Server aus dem festgehaltenen Stand (ADR 0244).
- Der Abschluss zeigt das PDF, der Haken gilt ihm, danach Herunterladen und
  „versendet" mit Datum und Weg.
- Korrigieren über eine neue Fassung mit dem Satz, welche sie ersetzt, und der
  Warnung nach Fristablauf.

Die vierte braucht eine Migration gegen den Eindeutigkeitsschlüssel aus 0001,
der je Zeitraum nur einen ersetzten Stand zulässt. Er ist seit ADR 0054 als
offener Punkt geführt.

2026-10-01: **Ersetzt durch ADR 0246.** Die Belegeinsicht steht nicht mehr auf
dem Blatt, und der Aufbau des Dokuments ist dazugekommen; alles Übrige gilt
unverändert in 0246 weiter.

## Offene Punkte

2026-10-01: **Das Wort für das ausgehende Dokument.** „Dokument" heißt nach
ADR 0145 das hochgeladene, und „Archiv" führt ADR 0227 für eingegangene
Schreiben. Die Oberfläche spricht deshalb von der Abrechnung und ihren
Fassungen; ein Oberbegriff für alle ausgehenden Arten ist nicht entschieden.

2026-10-01: **Der Unterzeichner.** Das Profil kennt keinen Verwalter, der für
den Eigentümer unterschreibt. Ob das Dokument eine Unterschriftszeile trägt
und wessen Namen, ist nicht entschieden.

2026-10-01: **Wie der Haken am PDF und der Haken an der Position zueinander
stehen.** Heute trägt `abrechnung_position.freigegeben_am` die Freigabe, und
ein Auslöser hebt die Abrechnung nach `geprueft`, wenn keine offen ist
(ADR 0066). Ob die Freigabe der Fassung diesen Zeitstempel setzt oder ihn
ablöst, klärt die Einreichung, die die Fassungen baut.

2026-10-01: **Das Schreiben zur Anpassung der Vorauszahlungen** gehört zur
Abrechnung und kann dieselbe Grundlage nutzen. Mieterhöhung, Mietvertrag und
Kündigung sind nach ADR 0111 ein neuer Bereich und brauchen vorher eine eigene
Entscheidung.
