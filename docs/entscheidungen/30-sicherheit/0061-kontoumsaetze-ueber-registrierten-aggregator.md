---
id: 0061
titel: Kontoumsaetze kommen ausschliesslich ueber einen registrierten Kontoinformationsdienst, mit eigenem Vertrag des Vermieters
status: entschieden
datum: 2026-09-08
bereich: sicherheit
betrifft:
  - supabase/migrations/
  - app/api/
  - .env.example
grundlage:
  - "§ 1 Abs. 1 Satz 2 Nr. 8 ZAG"
  - "§ 1 Abs. 34 ZAG"
  - "§ 34 Abs. 1 Satz 1 ZAG"
  - "§ 51 ZAG"
  - "§ 63 Abs. 1 ZAG"
  - "BaFin, Merkblatt Hinweise zum Zahlungsdiensteaufsichtsgesetz, Stand Juli 2024, zuletzt geaendert 31.03.2026, Abschnitt zum Kontoinformationsdienst"
  - "Art. 10 Delegierte Verordnung (EU) 2018/389 in der Fassung ab 25.07.2023"
  - "Art. 5 Abs. 1 lit. c DSGVO"
  - "Art. 6 Abs. 1 lit. f DSGVO"
  - "Art. 14 DSGVO"
verwandt: [0002, 0005, 0007, 0010, 0016, 0032, 0036, 0052, 0062]
ersetzt:
geprueft: nein
---

## Kontext

Die Oberflaeche hat die Bankanbindung als Attrappe fertig: den Typ
`Bankverbindung` mit maskierter IBAN, Abrufzeit und Ablauf der Zustimmung, die
Methode `bankverbindungenAuflisten()`, den Aufruf gegen `/bankverbindungen`, zwei
Beispielkonten im Mock und einen gesperrten Knopf "Bankkonto verbinden". Der
Endpunkt steht in `docs/api-onboarding-spec.md` als 3.18.

Im Backend gibt es dazu nichts. Keine der siebzehn Migrationen kennt ein
Bankkonto oder einen Kontoumsatz. `zahlung` ist eine Einzelzahlung am
Mietverhaeltnis ohne Konto, ohne Herkunft und ohne Bezug zu einem Umsatz.
`docs/schema-README.md` fuehrt die Banking-Anbindung unter "Bewusst nicht
modelliert", mit dem Hinweis "FinTS/PSD2 ist ein eigenes Projekt inklusive
Lizenzfragen" und dem vorgeschlagenen Einstieg ueber einen CSV-Import.

Der Blocker war nicht die Technik, sondern die aufsichtsrechtliche Rolle: Wer
erbringt den Kontoinformationsdienst nach § 1 Abs. 1 Satz 2 Nr. 8 ZAG, wir oder
der Aggregator? Davon haengt die Registrierungspflicht nach § 34 Abs. 1 Satz 1
ZAG ab.

Die Recherche vom 2026-09-08 hat das aufgeloest. Das BaFin-Merkblatt zum ZAG
knuepft den Tatbestand an den Erhalt der Kontozugangsdaten: wer vom Kunden
dessen Credentials erhaelt und mit ihnen auf das Konto zugreifen kann, erbringt
den Dienst. Fuer die arbeitsteilige Erbringung nennt es ausdruecklich, wer den
Tatbestand nicht erfuellt: wer nicht selbst den Kontoinformationsdienst
verspricht, nicht in den Besitz der Kontozugangsdaten gelangt und die
Kontoinformationen von einem anderen lizenzierten oder registrierten
Kontoinformationsdienstleister erhaelt. Vorausgesetzt, der Kontoinhaber geht
eine eigene vertragliche Beziehung mit diesem registrierten Dienstleister ein.

Vier Bedingungen, die alle zugleich gelten muessen. Die vierte ist die
zerbrechliche: sie laeuft dem Wunsch zuwider, den Aggregator im Onboarding
unsichtbar zu machen.

Zwei Punkte aus demselben Merkblatt schneiden Ausweichwege ab. Es gibt kein
Nebentaetigkeitsprivileg; dass das Produkt im Kern eine Immobiliensoftware ist,
hilft nicht. Und die Aufsicht behaelt sich vor, Konstruktionen als
Gestaltungsmissbrauch zu behandeln, die erkennbar der Umgehung dienen. Eine
Vertragsbeziehung, die der Nutzer nie zu Gesicht bekommt, waere ein Kandidat.

Veroeffentlichte deutsche Rechtsprechung zu dieser Abgrenzung gibt es nicht. Das
Feld wird von Verwaltungspraxis und Untersagungsverfuegungen geformt, die meist
ohne Sachverhalt veroeffentlicht werden. Es gibt keinen Praezedenzfall, der
trifft, und keinen, auf den man sich berufen kann.

ADR 0016 schliesst in Stufe A Kontodaten ausdruecklich aus.

## Entscheidung

Kontoumsaetze kommen ausschliesslich ueber einen Dritten, der als
Kontoinformationsdienst lizenziert oder registriert ist. Wir erbringen diesen
Dienst nicht, versprechen ihn nicht und gelangen nie in den Besitz von
Kontozugangsdaten. Der Vermieter schliesst mit dem Aggregator einen eigenen
Vertrag. Wir bauen Oberflaeche, Aufbereitung und Fachlogik.

Diese Entscheidung regelt ausschliesslich den Lesezugriff. Zahlungsausloesung ist
nicht Gegenstand und nicht mitentschieden; sie ist eine eigene, offene
Entscheidung, siehe ADR 0062.

Die folgenden Regeln sind normativ. Sie gelten unabhaengig vom Anbieter, und
Code im Bereich Bankanbindung, der gegen eine von ihnen verstoesst, wird nicht
zusammengefuehrt.

### A. Aufsichtsrecht

**A1** Wir gelangen nie in den Besitz von Kontozugangsdaten. Keine Eingabemaske
fuer PIN, TAN oder Bank-Anmeldung, weder vorn noch hinten. Kein Scraping, keine
FinTS-Anbindung mit Nutzerdaten. Auch nicht als Rueckfall, auch nicht zum
Testen. Es gibt dafuer keine Spalte, keinen Zwischenspeicher und keine Logzeile.

**A2** Die Authentifizierung laeuft ueber Weiterleitung zur Bank oder zum
Aggregator, oder entkoppelt ueber deren App. Kein eingebetteter Ablauf, bei dem
Zugangsdaten durch unsere Systeme laufen.

**A3** Wir erwerben keine Kontovollmacht, in keiner Ausgestaltung.

**A4** Der Vermieter schliesst einen eigenen, sichtbaren Vertrag mit dem
Aggregator. Der Anbieter wird namentlich genannt, seine Bedingungen sind
getrennt einsehbar und werden getrennt angenommen, nicht als Unterpunkt unserer
AGB. Kein vollstaendiges White-Labeling.

**A5** Wir versprechen keinen Kontoinformationsdienst. Produkttexte, Werbung und
Oberflaeche versprechen Nebenkostenabrechnung und Zahlungsabgleich. Die
Kontoanbindung wird als Leistung des benannten Aggregators beschrieben.

**A6** Die Registrierung des Aggregators wird nachgewiesen, nicht geglaubt.
Nachweis aus dem BaFin-Institutsregister oder dem EBA-Register, mit Datum und
Registernummer im Repository, nicht von der Website des Anbieters. Bei Anbietern
aus dem uebrigen EWR zusaetzlich der Nachweis, dass Deutschland passportiert
ist. Die Pruefung wird jaehrlich wiederholt.

**A7** Zugriff nur auf Zahlungskonten. Spar-, Tagesgeld- und Depotkonten werden
nicht angebunden.

**A8** Nur der Kontoinhaber verbindet sein Konto, nicht ein Dritter in seinem
Auftrag. Bei Gemeinschaftskonten, GbR und Erbengemeinschaft wird die
Verfuegungsberechtigung im Onboarding abgefragt und festgehalten.

**A9** Es gibt genau einen Weg zu Bankdaten: den Aggregator. Kein zweiter Pfad,
kein automatischer Rueckfall auf einen anderen Zugriffsweg bei Fehlern.

**A10** Nur Lesen. Kein Endpunkt, keine Berechtigung, keine Bibliothek, die eine
Zahlung ausloesen kann. Kein Geld fliesst ueber unsere Konten oder unter unserer
Verfuegungsbefugnis. Wer das aendern will, aendert ADR 0062, nicht diese.

### B. Datenschutz und Datenhaltung

**B1** Zweckbindung nach § 51 ZAG. Die Daten dienen der Nebenkostenabrechnung
und dem Zahlungsabgleich. Jede zweite Verwendung ist eine eigene Entscheidung
mit eigener ADR: kein Scoring, keine Produktempfehlung, kein Modelltraining,
keine Weitergabe, keine Auswertung ueber Nutzer hinweg.

**B2** Der Abruf ist im Umfang begrenzt, nach Art. 5 Abs. 1 lit. c DSGVO: auf
die Konten, die der Vermieter verbindet, und auf den Zeitraum, den die
Abrechnung braucht. Ein inhaltlicher Filter, der private von vermietungsbezogenen
Umsaetzen trennt, ist eine Klassifikation und keine Selbstverstaendlichkeit. Er
wird nicht stillschweigend eingebaut, sondern eigens entschieden.

**B3** In den Umsaetzen stehen Namen und IBANs von Mietern. Das sind Drittdaten
ohne Vertragsbeziehung zu uns. Rechtsgrundlage und Informationspflicht nach
Art. 14 DSGVO sind vor dem ersten echten Abruf geklaert und in einer eigenen ADR
festgehalten. Bis dahin findet kein echter Abruf statt.

**B4** Mieter sehen nie Kontodaten oder Umsaetze, auch nicht mittelbar ueber
eine Abrechnungsposition, einen Beleg oder eine Fehlermeldung.

**B5** Zugangstoken sind Zugangsmittel zu einem Bankkonto. Verschluesselt
abgelegt, ausschliesslich serverseitig, nie mit `NEXT_PUBLIC_`-Praefix, nie in
einem Log, einem Fehlerbericht oder einem URL-Parameter.

**B6** IBAN, Umsatztexte und Klarnamen erscheinen nicht in Logs, Traces oder
Fehlerdiensten. Fehlerobjekte werden gefiltert, bevor sie das System verlassen.
Die Oberflaeche sieht die maskierte IBAN, wie der Typ sie fuehrt.

**B7** Widerruft der Vermieter die Zustimmung oder loescht sein Konto, werden
die Rohumsaetze geloescht. Erhalten bleibt die freigegebene Abrechnung, die er
aus steuer- und mietrechtlichen Gruenden braucht, nicht der Rohbestand.

**B8** Keine echten Kontodaten in Entwicklung, Test und CI. Nur Sandbox und
erfundene Bestaende. Der erste echte Abruf ist fruehestens Stufe B nach
ADR 0016: Storage-Policies stehen, und ein Ruecksprung aus einer Sicherung wurde
einmal tatsaechlich durchgefuehrt.

**B9** Verarbeitung in der EU. Unterauftragsverarbeiter des Aggregators werden
vor Vertragsschluss geprueft. AVV und Rollenverteilung zwischen Vermieter,
uns und Aggregator sind schriftlich festgehalten.

### C. Technik

**C1** Der Aggregator liegt hinter einer eigenen Schicht. Das Fachmodell kennt
Konto, Umsatz und Zustimmung; es kennt keinen Anbieternamen. Anbietertypen,
Fehlercodes und SDKs verlassen die Adapterschicht nicht. Der Markt
konsolidiert nachweislich: finAPI ging am 18.06.2025 mehrheitlich von der
Schufa an Fabrick, Nordigen ging in GoCardless auf und nimmt keine
Neuanmeldungen mehr an, Klarna hat die Marke Kosma 2023 aufgegeben. Ein
Anbieterwechsel ist wahrscheinlich, nicht hypothetisch.

**C2** Die Zustimmung ist ein eigenes Objekt mit Lebenslauf: erteilt, gueltig
bis, abgelaufen, widerrufen, erneuerungsbeduerftig. Kein stiller Zustand, der
nur als Nebenwirkung eines gueltigen Tokens existiert. Der Vermieter sieht sie
in unserer Oberflaeche und kann sie dort widerrufen.

**C3** Der Ablauf der Zustimmung ist ein erwarteter Normalzustand, kein Fehler:
rechtzeitiger Hinweis, sauberer Weg zur Erneuerung, kein Datenverlust. Die Frist
betraegt seit der Aenderung von Art. 10 der Delegierten Verordnung (EU) 2018/389
zum 25.07.2023 **180 Tage**, nicht 90. Der Wert wird beim Anbieter bestaetigt
und nicht angenommen. Ein Abruf mit abgelaufener Zustimmung findet nicht statt,
und eine Abrechnung, deren Zahlen darauf beruhen, sagt das an der Zahl.

**C4** Das Schema bekommt `bankkonto` und `kontoumsatz`. Betraege als Integer in
Cent nach Regel 1, als neue Migration nach Regel 4, mit Policy und
Isolationstest im selben Commit nach Regel 6.

**C5** Kein Modell rechnet, Regel 3 gilt unveraendert. Ein Modell darf einen
Umsatz einem Mietverhaeltnis vorschlagen. Die Bestaetigung ist eine
Nutzerhandlung wie in ADR 0052. Erst aus bestaetigten Zeilen entsteht
deterministisch `ist_cent` mit `quelle: bank`.

**C6** Nachweisfuehrung fuer Erteilung, Abruf, Erneuerung, Widerruf und
Statuswechsel, mit Zeitstempel und Akteur.

**C7** Das Produkt funktioniert ohne Bankanbindung. Manuelle Erfassung und
CSV-Import sind gleichwertige Eingabewege, keine Notloesung. Faellt der
Aggregator aus oder unterstuetzt eine Bank nicht, wird das Produkt kleiner, es
bricht nicht.

**C8** Der Abruf laeuft taeglich, nicht im Abstand der Deckungsgrenze. Bei einem
Takt von neunzig Tagen erzeugt ein einziger fehlgeschlagener Abruf eine Luecke,
die nie wieder zu schliessen ist, weil der Zeitraum beim naechsten Versuch aus
der Ausnahme des Art. 10 herausgelaufen ist. Bei taeglichem Abruf kostet
derselbe Ausfall nichts. Die Obergrenze fuer Abrufe ohne anwesenden Nutzer
liegt nach Art. 36 Abs. 5 der Delegierten Verordnung (EU) 2018/389 bei vier je
Tag; taeglich liegt weit darunter. Jeder Umsatz traegt die stabile Kennung des
Anbieters, mit Eindeutigkeitsbedingung, weil Institute vorgemerkte Buchungen
spaeter umschreiben.

**C9** Die Deckungsluecke wird beim Verbinden benannt, nicht spaeter entdeckt.
Beim ersten Abruf holt das System, so weit das Institut zurueckreicht; ohne
Anmeldung endet das nach Art. 10 der Delegierten Verordnung (EU) 2018/389 bei
neunzig Tagen, mit der Anmeldung des Vermieters kann es weiter reichen. Sofort
danach rechnet das System aus `objekt.wirtschaftsjahr_beginn_monat` und
`objekt.wirtschaftsjahr_beginn_tag`, welcher Zeitraum fuer die naechste faellige
Abrechnung gebraucht wird, haelt ihn gegen den abgedeckten Zeitraum des Kontos
und nennt die Differenz mit Datum: welcher Abschnitt fehlt und fuer welche
Abrechnung er fehlt. Fuer diesen Abschnitt bietet der Ablauf das Nachreichen als
Datei an, CSV oder PDF. Je Konto wird der abgedeckte Zeitraum gefuehrt; eine
Abrechnung, deren Zeitraum darin eine Luecke hat, rechnet nicht still weiter,
sondern nennt sie als Hindernis.

Nicht automatisierbar ist dabei das Beschaffen der Datei. Weder die
Schnittstelle noch der Aggregator liefert einen Kontoauszug als CSV, und ein
eigener Weg ins Online-Banking ist nach A1 ausgeschlossen. Automatisch ist die
Rechnung und der Hinweis; das Hochladen bleibt eine Handlung des Vermieters. Er
laedt die Datei an derselben Stelle hoch, an der die Luecke genannt wird, und
nicht in einem getrennten Bereich, den er erst finden muss. Nach dem Hochladen
wird der abgedeckte Zeitraum neu berechnet und die Luecke verschwindet oder
schrumpft sichtbar. Wie das Fenster aussieht, entscheidet nicht diese ADR,
sondern `docs/designsystem.md` und der Bereich `60-oberflaeche/`.

**C10** Eine hochgeladene Auszugsdatei wird geparst, nicht gedeutet. Ein
Kontoauszug ist strukturiert; er geht nach derselben Ueberlegung wie ADR 0038
nicht an ein Modell, sondern durch einen deterministischen Leser. Fuer die
zugeordneten Umsaetze gilt das Ergebnis gleichrangig mit dem Abruf ueber die
Schnittstelle, unterschieden nur durch die Herkunft. Eine eingescannte oder als
PDF gedruckte Auszugsseite ist etwas anderes als eine Datenexportdatei und
faellt nicht unter diese Regel; ob sie ueberhaupt angenommen wird, ist offen.

### Ablauf

1. Der Vermieter waehlt in den Einstellungen "Bankkonto verbinden".
2. Wir zeigen einen eigenen Schritt: wer der Aggregator ist, was er tut, welche
   Daten fliessen, wie lange die Zustimmung gilt, wie sie widerrufen wird. Dort
   nimmt der Vermieter die Bedingungen des Aggregators an, sichtbar getrennt von
   unseren AGB. Ohne diesen Schritt geht es nicht weiter (A4, A5).
3. Weiterleitung zum Aggregator. Bankauswahl, Anmeldung und starke
   Kundenauthentifizierung laufen ausserhalb unseres Systems (A1, A2).
4. Rueckkehr mit einer Referenz, nicht mit Zugangsdaten. Der Server tauscht sie
   gegen ein Token und legt es serverseitig ab (B5).
5. Erster Abruf, serverseitig, so tief das Institut reicht. Konto nach
   `bankkonto`, Umsaetze nach `kontoumsatz`, beide mit Policy und
   Isolationstest (C4).
6. Deckung pruefen und Luecke zeigen: welcher Zeitraum fuer die naechste
   faellige Abrechnung fehlt, mit Datum, und an derselben Stelle das Fenster zum
   Hochladen der Auszugsdatei (C9, C10). Dieser Schritt gehoert ins Onboarding,
   nicht in eine spaetere Fehlermeldung.
7. Zuordnung: je Umsatz ein Vorschlag, die Bestaetigung ist Nutzerhandlung (C5).
8. Laufender Abruf, taeglich (C8).
9. Erneuerung vor Ablauf der Zustimmung, weiter ab Schritt 3 (C2, C3).

In keinem Schritt kommt vor: ein Feld fuer PIN oder TAN, das Speichern von
Zugangsdaten, die volle IBAN im Browser, ein Abruf ohne gueltige Zustimmung, ein
Vorgang, der Geld bewegt.

## Begruendung

Die vier Merkmale aus dem Merkblatt sind keine Auslegung, sondern der Wortlaut
der Verwaltungspraxis. Da es keine Rechtsprechung gibt, an der man sich
ausrichten koennte, ist die woertliche Befolgung dieses Wortlauts die billigste
Absicherung, die zu haben ist. Die Regeln oben sind nichts anderes als diese
vier Merkmale, uebersetzt in Saetze, gegen die man eine Migration, einen Screen
und einen Werbetext pruefen kann.

A4 ist die teuerste Regel und die wichtigste. Ein Onboarding, in dem der
Aggregator sichtbar wird, ist unbequemer als eines, in dem er verschwindet.
Genau dieses Verschwinden zerstoert aber die vierte Bedingung und rueckt die
Konstruktion in die Naehe des Gestaltungsmissbrauchs. Der eigentliche Abgleich
lautet: Bequemlichkeit im Onboarding gegen Erlaubnisrisiko. Er wird zugunsten
der Sichtbarkeit aufgeloest, weil das unerlaubte Erbringen nach § 63 Abs. 1 ZAG
mit Freiheitsstrafe bis zu fuenf Jahren bewehrt ist und eine Untersagung das
Produkt sofort beendet, waehrend ein unbequemes Onboarding sich verbessern
laesst.

A10 steht hier, obwohl niemand Zahlungen bauen will, weil der Preis der
spaeteren Umkehr hoch ist. Solange nur gelesen wird, bleibt das Produkt im
milden Umfeld der Registrierung. Es ist billiger, jetzt so zu bauen, dass der
andere Weg gar nicht offensteht, als spaeter eine Architektur zurueckzubauen,
die ihn offenlaesst.

B1 und B3 sind nicht Beiwerk der Lizenzfrage, sondern eine zweite, unabhaengige
Pflichtenlage. Die Zweckbindung reicht der Aggregator vertraglich weiter. Die
Drittdaten treffen ausgerechnet die Zielgruppe: ein privater Kleinvermieter ist
fuer die Daten seiner Mieter selbst Verantwortlicher.

C1 ist keine vorsorgliche Eleganz. Von den Anbietern, die vor drei Jahren
naheliegend waren, hat einer den Eigentuemer gewechselt, einer den Zugang
geschlossen und einer die Marke aufgegeben. Eine Schicht, die den Namen des
Anbieters aus dem Fachmodell haelt, ist hier die guenstigste Versicherung.

## Verworfene Alternativen

**Eigene Registrierung als Kontoinformationsdienst nach § 34 ZAG.** Verlangt
Berufshaftpflicht, laufende Aufsicht und eIDAS-Zertifikate, deren Kosten die
Recherche mit 3.000 bis 8.000 EUR im Jahr angibt, alles vor der ersten Zeile
Code. Fuer ein Produkt, das Kontoumsaetze liest und einer Wohnung zuordnet,
unverhaeltnismaessig.

**White-Label, bei dem der Aggregator nirgends auftaucht.** Die bequemste
Variante und die einzige, die zwei der vier Merkmale zugleich verletzt: wer den
Dienst allein unter eigener Marke anbietet, verspricht ihn selbst, und ein
Vertragspartner, den der Nutzer nie sieht, ist keine eigene vertragliche
Beziehung.

**Zugriff mit den Zugangsdaten des Vermieters**, also eigene FinTS-Anbindung
oder Scraping. Genau der Fall, an den das Merkblatt den Tatbestand knuepft.

**Kontovollmacht wie bei einer klassischen Hausverwaltung.** Nach dem Merkblatt
ist ein Zugriff aufgrund einer Vollmacht mit eigenen Credentials vom
kontofuehrenden Institut zwar kein Kontoinformationsdienst, also formal ein
Ausweg. Verworfen, weil er das Ziel verfehlt: wir haetten dann einen eigenen
Kontozugang, statt keinen zu haben, und eine Vollmacht begruendet eine
eigenstaendige Befugnis zu Geldtransfers. Die Analogie zur Hausverwaltung traegt
ohnehin nicht: die arbeitet ueber ein zweckgebundenes Konto, ein Vermieter mit
privatem Girokonto ist ein anderer Sachverhalt, und die Beweislast laege bei
uns.

**Direkte PSD2-Anbindung an einzelne Banken mit eigenem eIDAS-Zertifikat.**
Setzt die eigene Registrierung voraus und kostet zusaetzlich eine Anbindung je
Institut.

**Dem Anbieter seine Registrierung glauben.** Eine Angabe auf einer
Anbieterseite ist kein Nachweis. Faellt der Nachweis weg, faellt die ganze
Konstruktion.

## Folgen

2026-09-08: Zwei neue Tabellen, `bankkonto` und `kontoumsatz`, und eine Policy
fuer `zahlung`, die heute noch fehlt. `zahlung` braucht zusaetzlich ein Feld fuer
die Herkunft (`vermieter` oder `bank`), passend zum `quelle`-Feld aus Abschnitt
3.24 der Spec.

2026-09-08: Es entsteht eine serverseitige Route fuer den Aggregator und ein
Anbietergeheimnis in `.env.example` ohne `NEXT_PUBLIC_`-Praefix. Die vorgesehene
Architektur "Oberflaeche spricht direkt mit Supabase" traegt fuer Bankdaten
nicht. Das ist nach der Belegroute der zweite Fall, der Servercode erzwingt, und
er beruehrt den offenen Dissens aus ADR 0043 ueber ein oder zwei Repositories.

2026-09-08: Die Adapterschicht und das Fachmodell werden festgelegt, bevor der
erste Anbieter angebunden wird, nicht danach.

2026-09-08: Der Weg ueber CSV- oder PDF-Import von Kontoauszuegen, den
`docs/schema-README.md` vorschlaegt, bleibt offen und beruehrt keine der vier
Bedingungen, weil dabei niemand auf ein Konto zugreift. Er ist der billigste
erste Schritt. Nach C9 ist er zugleich fester Teil des Onboardings und keine
Ausweichloesung: die Bankanbindung deckt den kuenftigen Zeitraum ab, die
nachgereichte Datei den vergangenen. B1 bis B8 gelten dort trotzdem, weil die Drittdaten dieselben
sind.

2026-09-08: Werbe- und Produkttexte werden vor der Freischaltung gegen A5
gelesen. Der Satz in den Einstellungen, "Die Software liest Kontobewegungen
ueber einen lizenzierten Open-Banking-Anbieter. Zahlungen koennen nicht
ausgeloest werden", entspricht dem bereits.

2026-09-08: Der Vertrag mit dem Aggregator wird kurz kuendbar und anpassbar
gehalten, mit Datenausfuhr beim Ausstieg.

2026-09-09: **Der Dateiweg ist kein Pflichtschritt mehr.** ADR 0070 dreht die
Reihenfolge um: der Zahlungsstand einer Rechnung ist zuerst eine Angabe des
Vermieters, und der Kontoauszug ist ein freiwilliges Angebot fuer zwei Faelle —
kein Bankzugriff gewuenscht, oder der Zugriff reicht zeitlich nicht zurueck.
Damit gilt der Satz aus C9, der Schritt gehoere ins Onboarding, nicht mehr; das
Angebot steht im Abrechnungslauf. Der tragende Teil von C9 bleibt: die Deckung
wird gefuehrt, und eine Abrechnung mit einer Luecke im Zeitraum rechnet nicht
still weiter. Die Deckungsluecke ist ab jetzt der Anlass fuer das Angebot statt
fuer eine Meldung.

2026-09-09: **Der Aggregator bleibt unveraendert das Ziel.** Er ist der beste
Weg und wird durch 0070 nicht zurueckgestellt; auf ihn darf auch weiterhin
hingewiesen werden. Ihm allein vorbehalten bleibt die eingehende Seite:
Mieteingaenge anzuzeigen oder zu melden, setzt eine bestehende Anbindung
voraus. Die Auszugsdatei gleicht nur die ausgehende Seite ab, also die Belege.

## Offene Punkte

2026-09-08: **Historientiefe.** Die Jahresabrechnung braucht zwoelf Monate
Umsaetze. Ohne Anmeldung des Nutzers endet der Abruf nach neunzig Tagen, und
wie viel ein Institut beim ersten Abruf mit Anmeldung darueber hinaus liefert,
ist institutsgenau zu erheben und nicht anzunehmen. C8 und C9 machen daraus
keinen Fehler mehr, sondern eine benannte Luecke, aber sie schaffen keine
Vergangenheit: wer heute verbindet, hat fuer das laufende Abrechnungsjahr im
Regelfall neunzig Tage und nicht zwoelf Monate. Das erste Abrechnungsjahr eines
neuen Kunden laeuft daher ueber die nachgereichte Datei, nicht ueber die
Schnittstelle. Die Bankanbindung verbessert das zweite Jahr, sie rettet nicht
das erste.

2026-09-08: **Dateiformat des Auszugs.** Deutsche Institute exportieren
Umsaetze in mehreren Formaten, unter anderem als hausgemachtes CSV, als MT940
und als CAMT.053. Die CSV-Spalten unterscheiden sich je Institut, die beiden
anderen sind genormt. Welche Formate angenommen werden, ist nicht entschieden
und bestimmt, wie zuverlaessig C9 im Onboarding traegt. Zu klaeren, bevor das
Fenster gebaut wird.

2026-09-08: **Aufbewahrungsdauer.** C8 fuehrt dazu, dass ueber Jahre der
vollstaendige Bestand eines privaten Girokontos bei uns liegt, von dem die
Abrechnung nur einen Bruchteil braucht. Wie lange Rohumsaetze aufbewahrt werden
und ab wann sie zugunsten der abgeleiteten Werte verfallen, ist nicht
entschieden. Art. 5 Abs. 1 lit. c DSGVO, zusammen mit B2 und B7. Zu entscheiden,
bevor das erste echte Konto verbunden wird.

2026-09-08: Anbieter nicht gewaehlt, eigene ADR. Erste Frage in jedem
Erstkontakt: Ist der Anbieter selbst der registrierte Dienstleister und geht
unser Kunde eine eigene Vertragsbeziehung mit ihm ein, oder setzt das Angebot
voraus, dass wir selbst reguliert sind? Beim zweiten Fall ist das Gespraech
beendet. Danach: Abdeckung bei Sparkassen und Volksbanken, Historientiefe,
App-zu-App-Weiterleitung, Preismodell bei wenig Volumen je Nutzer,
Kuendigungsfrist und Anpassungsklauseln.

2026-09-08: DSGVO-Rollenverteilung im Dreieck Vermieter, Software, Aggregator
sowie Rechtsgrundlage und Art.-14-Information fuer die Mieterdaten. Eigene ADR,
blockiert nach B3 den ersten echten Abruf.

2026-09-08: Sechs Fragen an einen Aufsichtsrechtler. Erstens, ob ein
Klick-Consent auf die Bedingungen des Aggregators die geforderte eigene
Vertragsbeziehung begruendet oder ob es mehr Sichtbarkeit braucht. Zweitens, ob
White-Labeling mit dieser Voraussetzung ueberhaupt vereinbar ist. Drittens, wie
sich das Agentenmodell nach § 25 ZAG dazu verhaelt. Viertens, ab welcher
Verarbeitungstiefe aus Bereitstellung ein eigener versprochener Dienst wird,
konkret bei Kategorisierung, Mieteingangsabgleich und Mahnvorschlaegen.
Fuenftens, das Risiko einer Einordnung als einbezogenes Unternehmen nach § 7 ZAG
und die Absicherung im Vertrag. Sechstens, ob eine formlose Anfrage bei der
BaFin sinnvoll ist. Die ersten beiden entscheiden das Onboarding und werden
zuerst gestellt.

2026-09-08: Die Fassung des Merkblatts ist Stand Juli 2024, zuletzt geaendert am
31.03.2026. Aendert sie sich, ist der zitierte Abschnitt neu zu lesen; diese
Entscheidung haengt an seinem Wortlaut.

2026-09-08: PSD3 und PSR. Politische Einigung am 27.11.2025, formale
Veroeffentlichung im Amtsblatt stand Anfang August 2026 noch aus, Anwendung in
der Regel einundzwanzig Monate nach Veroeffentlichung. FIDA ist offen. Die
Erneuerungsfrist und die Abgrenzung koennen sich damit aendern; vor dem
Vertragsschluss neu pruefen.

2026-09-08: `geprueft: nein`. Kein Paragraph und keine Merkblattstelle hier ist
anwaltlich geprueft. Sie sind an der Quelle nachgelesen, nicht aus dem
Gedaechtnis notiert, und das ist etwas anderes.
