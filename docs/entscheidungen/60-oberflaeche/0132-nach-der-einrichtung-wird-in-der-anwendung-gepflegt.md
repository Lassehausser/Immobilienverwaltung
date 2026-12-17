---
id: 0132
titel: Nach der Einrichtung wird in der Anwendung gepflegt, nicht in der Einrichtung
status: entschieden
datum: 2026-09-19
bereich: oberflaeche
betrifft:
  - app/(anwendung)/start/page.tsx
  - app/(anwendung)/einstellungen/page.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx
  - app/einrichtung/profil/page.tsx
  - components/profilformular.tsx
  - components/mietverhaeltnisse-erfassung.tsx
grundlage: []
verwandt: [0082, 0107, 0112, 0117, 0119, 0124]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Einrichtung ist der erste Weg durch die Software: Konto, Profil, Upload,
Objekt, Mieter, Abschluss (ADR 0112). Danach lebt der Vermieter in der
Anwendung — Start, Objekte, Belege, Abrechnungen, Einstellungen. Am 2026-09-19
stellt der Projektinhaber fest, dass die Anwendung ihn für das Nachtragen
wieder in die Einrichtung schickt, und nennt das Quatsch: „Es macht mehr Sinn,
dass ich das direkt bei den Objekten hinzufügen kann. Das Gleiche gilt für
Mieter."

Was die Durchsicht am selben Tag ergibt:

**Das Profil lässt sich in der Anwendung nirgends ändern.** Vorname, Nachname,
Telefon, weitere E-Mail, Rechtsform, Gesellschaft und Rechnungsadresse fragt nur
`app/einrichtung/profil/page.tsx` ab; `profilSpeichern` wird sonst nirgends
gerufen. Die Startseite führt den offenen Punkt „Ihre Anschrift" deshalb auf
`/einrichtung/profil` (`app/(anwendung)/start/page.tsx:164`) — mitten in den
Rahmen mit Fortschrittsleiste und dem Knopf „Weiter zu den Unterlagen", der
nach dem Speichern in den Upload-Schritt führt. Wer nur seine Anschrift
nachtragen wollte, steht danach in Schritt 3 der Einrichtung.

**Die Umlagepraxis hat nur dort einen Ort.** Die Objektseite verweist mit
„Umlagepraxis bestätigen" auf `/einrichtung/upload/abrechnung/umlage`
(`app/(anwendung)/objekte/[id]/page.tsx:264`), Teilschritt 7 von 8 mit der
Teilschrittzeile und „Weiter zu den Rechnungen".

**Die Texte der Anwendung zeigen in die Einrichtung.** „Objekte und Einheiten
entstehen in der Einrichtung, Schritt 4" (`objekte/page.tsx:125`) — obwohl
die Seite selbst den Knopf „Objekt anlegen" trägt. „Erfasst werden sie in der
Einrichtung, Schritt „Mieter"" (`abrechnungen/[id]/(lauf)/pruefen/page.tsx:229`),
„tragen Sie die Mietstufe in der Einrichtung, Schritt „Mieter", nach"
(`abschluss/page.tsx:311`), „laden Sie Unterlagen in der Einrichtung hoch"
(`belege/page.tsx:305`) — obwohl es dafür `/objekte/[id]/mietverhaeltnisse`
und die Ablagefläche der Belegseite gibt.

**Ein freiwilliges Feld fehlt.** Der Vertrag führt `kaution_cent` am
Mietverhältnis (`app/anbindung/typen.ts:1203`), die Route nimmt es an. Das
Formular schickt fest 0 (`components/mietverhaeltnisse-erfassung.tsx:305`);
erfassen lässt sich die Kaution nur beim Übernehmen eines gelesenen Vertrags.

Was dagegen schon stimmt: Haus und Wohnungen sind unter `/objekte/[id]`
vollständig änderbar, mit demselben Baustein `ObjektFormular` wie in der
Einrichtung; die Mietverhältnisse unter `/objekte/[id]/mietverhaeltnisse` mit
`MietverhaeltnisseErfassung`. Das Muster — ein Baustein, zwei Orte — ist
vorhanden. Es gilt nur nicht überall.

## Entscheidung

**Alles, was die Einrichtung erfasst, lässt sich in der Anwendung ändern, und
zwar am Ort der Sache.** Das Profil unter „Einstellungen" im Abschnitt „Ihre
Angaben". Haus und Wohnungen unter „Objekte". Mietverhältnisse und ihre Stufen
unter Objekt › „Mietverhältnisse". Die Umlagepraxis unter Objekt ›
„Umlagepraxis", auf einer eigenen Seite je Haus.

**Kein Verweis aus der Anwendung führt in die Einrichtung.** Die Startseite
führt „Ihre Anschrift" auf die Einstellungen. Die Objektseite führt
„Umlagepraxis bestätigen" auf ihre eigene Unterseite. Die Sätze, die „in der
Einrichtung, Schritt …" sagen, nennen stattdessen den Ort in der Anwendung.

**Die Formulare der Anwendung zeigen jedes Feld, das der Vertrag führt — auch
die freiwilligen.** Am Mietverhältnis kommt die Kaution dazu, als freiwilliges
Feld mit Erklärung. Was der Vertrag nicht führt (IBAN, E-Mail und Telefon des
Mieters, Issue #163), kommt in die Formulare, sobald er es tut; die Oberfläche
erfindet kein Feld, dessen Inhalt beim Speichern verfällt.

**Die Einrichtung bleibt der erste Weg, nicht der einzige.** Ihre Seiten
ändern sich nicht in dem, was sie fragen. Formulare, die an beiden Orten
stehen, sind ein Baustein: `ObjektFormular` und `MietverhaeltnisseErfassung`
sind es schon, das Profil wird es (`components/profilformular.tsx`). Kopiert
wird nichts.

## Begründung

Am Ort der Sache, weil der Vermieter dort steht, wenn ihm etwas auffällt. Wer
auf der Objektseite sieht, dass die Kaution fehlt, trägt sie zwei Zeilen
weiter unten ein — nicht in einem Ablauf, der ihn danach fragt, ob er zu den
Unterlagen weiter will.

Die Einrichtung ist ein Ablauf, die Anwendung ein Ort. Ein Ablauf hat ein
Vorher und ein Nachher: Fortschrittsleiste, „Zurück", „Weiter zu …", und am Ende
den Abschluss. Wer nur eine Anschrift nachträgt, hat kein Nachher. Ihn in den
Ablauf zu schicken heißt, ihm einen Weg zu zeigen, den er nicht gehen will,
und ihn am Ende an einer Stelle abzusetzen, die er nicht gesucht hat.

Alle Felder, auch die freiwilligen, weil die Anwendung der Ort der Pflege ist
und Pflege heißt, dass man nachtragen kann, was man beim ersten Mal ausgelassen
hat. Ein Feld, das nur beim ersten Erfassen erscheint, ist eine Frage, die man
genau einmal beantworten darf.

Ein Baustein an zwei Orten, weil zwei Formulare für dieselbe Sache auseinander
laufen — nach der dritten Änderung fragt das eine, was das andere nicht kennt.
ADR 0117 und die Objektseite haben das Muster vorgemacht.

Die Einrichtung selbst bleibt unverändert, weil sie funktioniert. Die
Entscheidung nimmt ihr keine Aufgabe weg; sie nimmt der Anwendung die Lücke.

## Verworfene Alternativen

**Die Einrichtung als Pflegeort behalten und nach dem Speichern zurückspringen.**
Also: Start → `/einrichtung/profil` → Speichern → zurück zum Start. Das
behebt das Absetzen in Schritt 3, nicht den Rahmen: Fortschrittsleiste,
Schritt 2 von 6 und ein Knopf, der „Weiter zu den Unterlagen" heißt und etwas
anderes tut. Ein Formular, das je nach Herkunft anders weitergeht, lügt in
einer der beiden Richtungen.

**Eine eigene Seite „Profil" in der Hauptnavigation.** Sechs Einträge sind
genug; das Profil ist eine Einstellung unter anderen, und die Seite dafür gibt
es schon. Bei mehr Angaben zur Person — Abmelden, Passwort — kann sie eine
eigene Seite werden; heute wäre das eine Seite mit einem Formular.

**Die Einrichtung nach dem Abschluss sperren.** Dann führte kein Weg mehr
dorthin, und der Fehler wäre weg — zusammen mit dem Upload-Weg für Verträge und
Abrechnungen, den die Anwendung noch nicht vollständig hat (die Prüfschritte
mit Blatt und Übernahme stehen nur dort). Sperren, was noch gebraucht wird, ist
kein Aufräumen.

**Die Umlagepraxis auf der Objektseite selbst zeigen statt auf einer Unterseite.**
Die Karte je Haus (`Praxisbestaetigung`) ist eine Tabelle mit einer Zeile je
Kostenart und einem eigenen Bestätigen; unter dem Objektformular mit seinem
eigenen Speichern wären zwei Knöpfe auf einer Seite, die Verschiedenes tun.
Die Mietverhältnisse haben aus demselben Grund ihre eigene Seite.

## Folgen

- 2026-09-19: Die Oberfläche kommt in einer eigenen Einreichung: das Profil
  als Baustein und der Abschnitt „Ihre Angaben" in den Einstellungen; die Seite
  `/objekte/[id]/umlagepraxis`; die Kaution im Mietverhältnis; die Verweise und
  Sätze der Anwendung. Die Einrichtungsseiten fragen weiter dasselbe.
- 2026-09-19: Die Zahl der Seiten in `docs/STAND.md` steigt um eins.

## Offene Punkte

- [ ] 2026-09-19: „Blätter ansehen" in der Praxiskarte (`components/umlagepraxis.tsx:299`)
  führt weiter auf den Prüfschritt der Einrichtung, weil die Blattansicht mit
  Rahmen nur dort steht. Sobald die Belegseite der Anwendung ein Blatt zeigt,
  zieht der Verweis um.
- [ ] 2026-09-19: Die Seite `/objekte/[id]/umlagepraxis` fragt wie der
  Einrichtungsschritt die letzten vier Jahre ab, bis eines Blätter hat
  (Issue #115). Ein Zugang, der das Jahr nennt, macht das überflüssig.
- [ ] 2026-09-19: IBAN, E-Mail und Telefon des Mieters (Issue #163) kommen in
  das Mietverhältnis, sobald der Vertrag sie führt.
