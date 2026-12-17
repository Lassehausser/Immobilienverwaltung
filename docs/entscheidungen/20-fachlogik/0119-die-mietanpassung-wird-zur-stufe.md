---
id: 0119
titel: Eine gelesene Mietanpassung wird zur Stufe im Mietverhältnis
status: entschieden
datum: 2026-09-19
bereich: fachlogik
betrifft:
  - lib/mietanpassung.ts
  - lib/server/mietanpassung.ts
  - supabase/migrations/0042_mietanpassung.sql
  - app/api/belege/[id]/anpassungsvorschlag/route.ts
  - app/api/belege/[id]/anpassung/route.ts
  - app/api/mietanpassungen/[id]/zustimmung/route.ts
  - app/api/mietanpassungen/offen/route.ts
grundlage:
  - "§ 558 BGB"
  - "§ 558b Abs. 2 BGB"
  - "§ 559 BGB"
  - "§ 559b BGB"
  - "§ 560 Abs. 4 BGB"
  - "§ 557a BGB"
  - "§ 557b BGB"
verwandt: [0066, 0077, 0085]
ersetzt:
geprueft: nein
---

## Kontext

ADR 0085 hat die Mietanpassung als siebzehnte Dokumentart eingeführt und ihr
einen eigenen Fragebogen gegeben, der jeden Betrag zweimal abfragt — alt und
neu. Sie hält auch fest, was daraus entstehen soll: „Stufen mit Stichtag nach
ADR 0077."

Gebaut wurde das nie. Beim Testdurchlauf am 2026-09-18 fiel auf, dass ein
hochgeladenes Mieterhöhungsschreiben sauber gelesen und dann fallengelassen
wird: **kein Code außerhalb von `lib/beleg/` fasst eine geprüfte Anpassung je
an.** ADR 0085 sagt es selbst — „Was aus einer gelesenen Anpassung wird, ist
nicht gebaut."

Es fehlte weder das Lesen noch das Ziel. Die Stufenreihen gibt es seit ADR 0077,
beide Tabellen tragen sie. Es fehlte das Stück dazwischen — und ein Ort für das,
was eine Stufe nicht sagen kann: woher sie stammt, aus welchem Anlass, und ob
der Mieter ihr zugestimmt hat.

## Entscheidung

**Eine gelesene Anpassung wird zu Stufen, über drei Schritte, deren mittlerer
eine Nutzerhandlung ist:** vorschlagen, wählen lassen, schreiben.

**Sie bekommt eine eigene Tabelle** (`mietanpassung`, Migration 0042) und keine
Spalten an den Stufen. Sie trägt Herkunft, Anlass, Stichtag, die alten und
neuen Beträge und den Stand der Zustimmung.

**Die Zuordnung schlägt vor und entscheidet nie.** Verglichen werden Nachname
des Hauptmieters und Bezeichnung der Wohnung, letztere *enthaltend* statt
gleich. Zwei gleich gute Treffer bleiben beide stehen. Das einzige
Mietverhältnis im Haus wird auch ohne Treffer vorgeschlagen, aber mit eigenem
Grund. **Vorausgewählt wird allein der einzige beidseitige Treffer.**

**Der auf dem Blatt genannte bisherige Betrag ist die Gegenprobe.** Weicht er
vom gespeicherten ab, wird die Abweichung gezeigt und nie stillschweigend
übernommen.

**Ob eine Zustimmung nötig ist, entscheidet der Anlass.** Genau einer von sechs
verlangt sie: die Erhöhung auf die ortsübliche Vergleichsmiete. Die übrigen
wirken durch einseitige Erklärung oder standen schon im Vertrag. Die Zuordnung
steht in `docs/fachwissen/mietanpassung.md`, mit Fundstelle je Fall und als
**rechtlich ungeprüft** gekennzeichnet.

**Die Anpassung gilt sofort, auch mit offener Zustimmung.** Bis der Mieter
widerspricht, ist die neue Zahl die wahrscheinlichere. Sie erscheint als offener
Punkt, den der Vermieter mit ja oder nein beantwortet.

**Das Nein hat zwei Gestalten:** man hat sich auf eine andere Zahl geeinigt,
oder es bleibt beim alten Preis. Im ersten Fall wird die Stufe auf den
vereinbarten Betrag gesetzt, im zweiten fällt sie weg und die vorige läuft
weiter. Zurückgenommen wird **nur die Kaltmiete** — die Vorauszahlung brauchte
nie eine Zustimmung.

**Eine Zahlung in Höhe des neuen Betrags gilt als Zustimmung**, aber nur, wenn
sie nicht *auch* den alten Betrag trifft.

**Es gibt keine Freigabesperre.**

## Begründung

**Eine eigene Tabelle, weil eine Anpassung drei Beträge in zwei Tabellen
ändert.** Kaltmiete, Betriebskosten- und Heizkostenvorauszahlung. Die
Zustimmung gehört aber zur Anpassung und nicht zu jeder einzelnen Stufe; an den
Stufen hängend stünde sie mehrfach da und könnte auseinanderlaufen.

**Die Wahl des Mietverhältnisses lässt sich nicht wegoptimieren.** Eine falsch
zugeordnete Anpassung ändert die Miete eines **fremden** Mieters, und auffallen
würde es erst bei dessen nächster Abrechnung. Die Zugriffsregel hält den fremden
Bestand — nicht aber das falsche Mietverhältnis im eigenen Haus.

**Der Vorname zählt bei der Zuordnung nicht mit.** Auf einem Anschreiben steht
oft nur „Herrn Meier". Ein fehlender Vorname darf den richtigen Treffer nicht
verhindern.

**Vorausgewählt heißt in der Praxis bestätigt.** Ein Haken, den man wegklicken
muss, ist keine Prüfung. Deshalb nur der eindeutige Fall, und der Ausschluss
(„das einzige im Haus") ausdrücklich nicht.

**Der Anlass trägt die Rechtsfolge, nicht ein Kennzeichen auf dem Blatt.** Das
Schreiben nennt zwar selbst, ob es eine Zustimmung für nötig hält — aber das ist
die Behauptung des Absenders. Der Anlass ist die Tatsache, an der das Gesetz
anknüpft.

**Sofort gelten, auch offen: Entscheidung des Projektinhabers vom 2026-09-19.**
Bis zum Widerspruch ist die neue Zahl die wahrscheinlichere, und eine Software,
die bis zur Antwort mit der alten rechnet, zeigt dem Vermieter durchgehend
etwas, das er selbst nicht mehr glaubt.

**Keine Freigabesperre, weil es nichts zu sperren gibt.** Die Kaltmiete geht in
keine Betriebskostenabrechnung ein. Die Vorauszahlung geht ein, braucht aber
nach § 560 Abs. 4 BGB keine Zustimmung. Eine offene Frage kann die Abrechnung
also nicht falsch machen.

**Die Zahlung muss den alten Betrag ausschließen.** Schichtet eine Anpassung nur
zwischen Kaltmiete und Vorauszahlung um, bleibt die Gesamtmiete gleich. Dann
beweist die Zahlung nichts, und eine Zustimmung daraus abzuleiten wäre geraten.

## Verworfene Alternativen

**Eine Statusspalte an der Stufe — pending, in Kraft, überholt.** So war der
Entwurf des Projektinhabers. Verworfen, weil das Datum diese drei Zustände schon
trägt und zwar jeden Tag richtig: eine Spalte müsste jemand am Stichtag um
Mitternacht umstellen. Vor allem aber weiß eine Statusspalte nur, was **heute**
gilt — eine Abrechnung für ein vergangenes Jahr braucht, was **damals** galt.

**Die offene Zustimmung sperrt die Abrechnung.** Am 2026-09-19 entschieden und
nach der Recherche am selben Tag zurückgenommen: die Sorge war, eine Abrechnung
könnte mit einer Vorauszahlung rechnen, der niemand zugestimmt hat. § 560 Abs. 4
BGB löst sie auf — die Vorauszahlung wirkt durch einseitige Erklärung.

**Ein einziges Nein.** Verworfen, weil es nicht wüsste, ob der alte Preis gilt
oder ein vereinbarter Zwischenwert. Die beiden führen zu verschiedenen Stufen.

**Automatisch zuordnen, wenn nur ein Kandidat passt.** Verworfen für den Fall
„das einzige Mietverhältnis im Haus": dass nichts anderes in Frage kommt, ist
ein Ausschluss und kein Treffer.

**Den Zustimmungsbedarf aus dem Kennzeichen des Schreibens nehmen.** Der
Fragebogen liest `zustimmung_erforderlich` mit. Verworfen, weil es die Aussage
des Absenders ist und nicht die des Gesetzes — ein Vermieter, der es falsch
ankreuzt, bekäme die falsche Behandlung.

## Folgen

- 2026-09-19: `lib/mietanpassung.ts` trägt die reinen Regeln — Zustimmungsbedarf,
  Stufenarithmetik, Zuordnung, Zahlungsabgleich — mit vierzig eigenen Tests
  ohne Datenbank.
- 2026-09-19: `mitEnde` zieht aus `lib/server/stammdaten.ts` dorthin um. Reine
  Datumsarithmetik, die vorher nur über die Datenbank zu prüfen war.
- 2026-09-19: `rohfassung` in `lib/server/vertragsvorschlag.ts` ist exportiert.
  Die **geprüften** Fassungen tragen absichtlich nur Zahlen und Urteil; Namen
  und Wohnung stehen nur roh da, und die Zuordnung braucht sie.
- 2026-09-19: Vier Routen, in `ZUGANG` eingetragen. Die Oberfläche baut daraus
  den Vorschlagsbildschirm und den offenen Punkt im Dashboard — beides gehört
  nach `.github/CODEOWNERS` nicht diesem Bereich.
- 2026-09-19: Die Rechtsfolge je Anlass ist **ungeprüft** und steht damit auf
  der Liste in `docs/entscheidungen/KARTE.md`.
- 2026-09-19: `pruefeZahlungAufZustimmung` liest die Zahlung und fasst sie nicht
  an. Kommt die Bankanbindung, ruft sie dieselbe Stelle.
- 2026-09-29: **Die Zuordnung dieser Entscheidung gilt nicht mehr, die
  Entscheidung selbst schon** (ADR 0226, Issue #470). Zugeordnet wird über
  Anschrift, Empfänger und Datum statt über Nachname und Wohnung, auf der
  Belegseite wie beim Vertrag. Angeboten wird nur ein Mietverhältnis, an
  dessen Mieter das Schreiben geht; das einzige im Haus ohne Treffer nicht
  mehr. Vorausgewählt wird das Mietverhältnis, auf das alle drei Zeichen
  passen, und nur, wenn es das einzige solche ist. Für ein Schreiben, das mit
  seinem Vertrag übernommen wird, gilt der Satz „Die Zuordnung schlägt vor und
  entscheidet nie. … Vorausgewählt wird allein der einzige beidseitige
  Treffer.“ nicht mehr: dort ist es vorbelegt und wird mit dem Vertrag
  bestätigt. Die Freigabe durch den Vermieter bleibt Pflicht, und alles
  Übrige hier gilt weiter — die eigene Tabelle, der Anlass als Träger der
  Rechtsfolge, das Sofort-Gelten, die zwei Gestalten des Nein. Diese
  Entscheidung wird deshalb nicht ersetzt, dasselbe Verhältnis wie zwischen
  ADR 0156 und ADR 0172. Ihre Rechtsgrundlagen bleiben ungeprüft.
- 2026-09-30: Nach der Durchsicht von ADR 0226 zwei Einschränkungen. Die
  Vorbelegung verlangt den Empfänger mit Vor- und Familienname; derselbe
  Familienname allein macht ein Mietverhältnis an derselben Anschrift zum
  möglichen Treffer, wie hier bis zum 2026-09-29 über den Nachnamen. Und eine
  Erhöhung, die mit ihrem Vertrag bestätigt wird und vor heute gilt, fragt
  nicht nach der Zustimmung (ADR 0226, Festlegung 12); ab heute, und auf der
  Belegseite immer, fragt sie nach dem Anlass wie hier entschieden.
- 2026-09-30: Nach der zweiten Durchsicht von ADR 0226: zu einer solchen
  Mieterhöhung, die nicht fragt (`nicht_noetig`), nimmt `beantworteZustimmung`
  die Antwort des Mieters weiter an, auch das Nein, das die Kaltmiete
  zurücknimmt; die zwei Gestalten des Nein gelten dort wie hier. Bei jedem
  anderen Anlass bleibt `nicht_noetig` ohne Antwort.
- 2026-09-30: Eine Ausnahme vom Wählen unter den Vorschlägen, entschieden mit
  ADR 0227, gebaut wird in Einreichung B2b: schlägt die Belegseite kein
  Mietverhältnis vor — zu dem Schreiben wurde keines gefunden, oder es gilt
  nach dem Ende des gefundenen —, wählt der Vermieter eines aus dem Objekt,
  das die Einstufung dem Schreiben zuordnet, ausdrücklich gekennzeichnet
  (`von_hand`). Vorausgewählt wird dort nichts. In jedem anderen Fall nimmt
  die Belegseite weiter nur ein vorgeschlagenes Mietverhältnis.
- 2026-10-20: ADR 0407 schafft die Frage nach der Zustimmung ab: sie gilt als
  erteilt, gespeichert als `nicht_noetig`. Ein Nein laesst sich weiter eintragen.

## Offene Punkte

- 2026-09-19: Der Bankabgleich ist nicht angebunden. Die Tabellen dafür gibt es
  seit Migration 0023, gefüllt werden sie von nichts. Die Regel greift heute
  über den Einnahmenabgleich, in den der Vermieter von Hand einträgt.
- 2026-09-19: Während einer Staffelmiete sind Erhöhungen nach §§ 558 bis 559b
  ausgeschlossen (§ 557a Abs. 2 BGB). Ein Schreiben, das auf einem solchen
  Vertrag eine Vergleichsmietenerhöhung verlangt, wäre unwirksam — die Software
  könnte das sehen und tut es nicht.
- 2026-09-19: Ob eine Vorauszahlungsanpassung **ohne** vorausgegangene
  Abrechnung wirksam ist, ist nicht recherchiert. § 560 Abs. 4 BGB nennt die
  Abrechnung als Voraussetzung.
- 2026-09-19: Eine Anpassung lässt sich nicht von Hand eintragen, nur aus einem
  Schreiben. Wer eine Erhöhung ohne Blatt vereinbart hat, geht weiter über die
  Stammdaten.
- 2026-09-19: ~~Der Fall „das Schreiben passt zu keinem Mietverhältnis im Haus"
  endet ohne Vorschlag. Was der Vermieter dann tut, ist nicht entschieden.~~
  **Entschieden am 2026-09-30** mit ADR 0227, gebaut wird in Einreichung B2b:
  steht das Objekt des Schreibens fest, ist es eine Aufgabe „Zu diesem
  Schreiben wurde kein Mietverhältnis gefunden.“ Der Vermieter wählt das
  Mietverhältnis dort selbst (`von_hand`), lädt den Vertrag nach, archiviert
  das Schreiben ohne Mietverhältnis oder entfernt die Datei. Von selbst ins
  Archiv kommt es nur, wenn es in die Zeit eines Vertrags fällt, der als
  früherer abgelegt ist, oder wenn seine Anschrift nach ADR 0228 zu keinem
  Objekt gehört.
