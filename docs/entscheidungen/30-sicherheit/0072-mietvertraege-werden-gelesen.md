---
id: 0072
titel: Mietverträge werden gelesen und in die Übungsdatenbank gebucht, die Sperre kehrt mit dem ersten fremden Vermieter zurück
status: entschieden
datum: 2026-09-09
bereich: sicherheit
betrifft:
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/mietvertrag-schema.json
  - lib/server/modell.ts
  - app/einrichtung/upload/mietvertraege/
grundlage:
  - "Art. 5 Abs. 1 lit. c DSGVO"
  - "Art. 28 DSGVO"
verwandt: [0002, 0016, 0032, 0036, 0037, 0040, 0042]
ersetzt:
geprueft: nein
---

## Kontext

`mietvertrag` steht seit ADR 0040 als Dokumentart im Feldverzeichnis, aber mit
leerer Feldliste. Die Begründung dort nennt zwei Sperren: ADR 0016 Stufe A
schließt hochgeladene Verträge aus, und ADR 0036 führt als offenen Punkt, ob vor
der Übertragung an Mistral etwas geschwärzt wird — ausdrücklich mit dem Satz
"Bei einer Handwerkerrechnung stellt sie sich nicht, beim Mietvertrag schon."

Die Einrichtungsoberfläche hat seit dem Zusammenzug der Repositories einen
Teilschritt "Mietverträge". Er nimmt Dateien an und legt sie ab. Gelesen wird
nichts. Der Teilschritt steht an erster Stelle mit der Begründung, aus den
Verträgen gingen Haus, Wohnung und Mietverhältnis hervor — was er nicht tut,
weil das Fach leer ist.

Damit trägt die Software einen Schritt, der verspricht, was die Fachlogik
verweigert.

## Entscheidung

Mietverträge werden gelesen. Ihre Felder stehen im Feldverzeichnis, sie
bekommen ein eigenes Ausgabeschema, und die gelesenen Werte werden in die
Übungsdatenbank gebucht.

Die Sperre aus ADR 0016 Stufe A gilt für Mietverträge nicht mehr. Sie kehrt mit
Stufe C zurück, also **mit dem ersten fremden Vermieter**. Bis dahin gilt: es
sind die Verträge des Gründers über seine eigenen Objekte.

Das Sperrfach bleibt. Aus einem Mietvertrag entsteht nie eine Kostenzeile. Was
sich ändert, ist ausschließlich die Feldliste, nicht die Kategorie.

## Begründung

Die Entscheidung ist die des Gründers und sein Argument ist das tragende: es
sind seine eigenen Mietverträge über seine eigenen Objekte. Dieselben Daten
könnte er in einer Tabellenkalkulation führen oder sich ein eigenes Werkzeug
dafür bauen. Ein Verarbeitungsverbot gegen sich selbst schützt niemanden.

Die Schutzgüter hinter der Sperre entstehen erst später und nicht gleichzeitig.
Die Trennung zwischen Mandanten braucht einen zweiten Mandanten. Die Frage nach
dem Auftragsverarbeitungsvertrag mit Mistral bleibt fällig, aber sie ist nach
ADR 0036 bereits offen und wird durch diese Entscheidung weder größer noch
kleiner: personenbezogene Daten sind am 2026-09-01 bereits übermittelt worden,
mit 124 Aufnahmen, darunter Namen, Anschriften und mindestens eine
Bankverbindung.

Der Mietvertrag ist die einzige Quelle, aus der Haus, Wohnung und
Mietverhältnis in einem Zug hervorgehen. Ohne ihn ist die Einrichtung
Handarbeit an fünf Formularen, und genau die soll die Software abnehmen.

## Verworfene Alternativen

**Vor der Übertragung schwärzen.** Der Weg, den ADR 0036 als offene Frage
stehen lässt. Ausgefallen daran, dass zu schwärzen wäre, was gelesen werden
soll: Name, Anschrift und Bankverbindung sind nicht Beiwerk des Vertrags,
sondern der Grund, ihn zu lesen. Ein geschwärzter Mietvertrag ist ein leeres
Blatt mit Quadratmetern darauf.

**Bis zum Auftragsverarbeitungsvertrag warten.** Formal die saubere Reihenfolge.
Ausgefallen an der Feststellung aus ADR 0036, dass der Damm bereits gebrochen
ist. Den Vertrag nachzuholen bleibt fällig; die Reihenfolge nachträglich
herzustellen geht nicht mehr.

**Nur die Zahlen lesen, die Namen weglassen.** Die Linie von ADR 0016 Stufe A,
konsequent fortgesetzt. Ausgefallen, weil der Name des Hauptmieters seit
ADR 0064 Pflichtfeld ist und die Abrechnung einen Empfänger braucht. Ein
Mietverhältnis ohne Mieter ist für den Zweck dieser Software unbrauchbar.

**Verträge nur lokal lesen, mit einem Verfahren im eigenen Haus.** Löst die
Übermittlungsfrage vollständig. Ausgefallen an derselben Stelle wie in
ADR 0036: an der Handschrift. Ein Mietvertrag ist das Dokument mit den meisten
handschriftlichen Eintragungen im ganzen Bestand.

## Folgen

Die Übungsdatenbank enthält ab dieser Entscheidung echte Namen, echte
Anschriften und echte Bankverbindungen von Mietern. Das ist die Verschlechterung
der Absicherung, die ADR 0016 am 2026-09-08 bereits für `mieter` festgehalten
hat, jetzt für die vollständigen Vertragsdaten.

Stufe B aus ADR 0016 ist damit für diesen Ausschnitt übersprungen und nicht
erfüllt. Ihre zweite Bedingung — eine automatische Sicherung ist eingeschaltet
und ein Rücksprung wurde einmal tatsächlich durchgeführt — bleibt offen. Sie
schützt nicht vor fremdem Zugriff, sondern vor Verlust, und dieser Schutz fehlt
ab jetzt für Daten, die von Hand nachzutragen teuer wären. Siehe Offene Punkte.

Der Prüfschritt aus ADR 0002 gilt unverändert und wird durch das Lesen nicht
kleiner. Was das Modell aus einem Vertrag liest, ist ein Vorschlag. Ein
Mietverhältnis entsteht erst, wenn der Vermieter die Werte bestätigt hat.

Die Datenschutzerklärung unter `app/datenschutz` nennt Mistral als
Auftragsverarbeiter für Belege. Sie ist um Verträge zu erweitern, bevor ein
fremder Vermieter Zugang bekommt, nicht erst mit ihm.

- 2026-09-24: Nach ADR 0203 kann ein Mietverhältnis aus einem klar gelesenen
  Vertrag entstehen, bevor der Vermieter die Werte gesehen hat. Es gilt dann
  als ungeprüft, bis er sie bestätigt; eine Betriebskostenabrechnung, in die
  es eingeht, wird bis dahin nicht berechnet. → ADR 0206

## Offene Punkte

2026-09-09: **Der geübte Rücksprung aus einer Sicherung fehlt weiterhin.** Er
war Bedingung für Stufe B und ist mit dieser Entscheidung nicht entfallen,
sondern nur nicht abgewartet worden. Er wird dadurch dringender, nicht weniger
dringend: der Bestand, der ab jetzt entsteht, ist von Hand nicht wieder
herzustellen.

2026-09-09: **Der Auftragsverarbeitungsvertrag mit Mistral ist weiterhin nicht
geschlossen und nicht gelesen.** Unverändert aus ADR 0036 übernommen. Die
Aussage "Verarbeitung in der EU" trägt bis dahin nicht und darf nicht beworben
werden.

2026-09-09: **Ob die Mieter zu unterrichten sind.** Die Rechtsfrage aus ADR 0016
ist unverändert offen und wird durch diese Entscheidung erstmals praktisch: bis
hierher ging es um Zahlen, ab jetzt um vollständige Vertragsdaten benannter
Personen.

2026-09-09: **Was mit den abgelegten Dateien geschieht, wenn ein
Mietverhältnis endet.** Das Löschkonzept ist nach ADR 0016 auf Stufe C verschoben.
Für Rechnungen trägt diese Verschiebung, weil sie zehn Jahre aufzubewahren sind.
Für Mietverträge ist sie nicht geprüft.

2026-09-11: **Erster echter Vertrag im Belegweg, und der erste gemessene
Lesefehler.** Eine handschriftliche Kaltmiete von 900,00 wurde in vier Läufen
nicht gelesen, obwohl die Texterkennung sie hatte. ADR 0084 dreht die
Summenprobe um und führt eine Synonymliste ein, die in den kommenden Wochen
mit jedem Testlauf wächst.
