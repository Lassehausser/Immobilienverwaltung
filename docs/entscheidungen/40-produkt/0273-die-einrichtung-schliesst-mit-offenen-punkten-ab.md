---
id: 0273
titel: Die Einrichtung schließt mit offenen Punkten ab, was der Abrechnung fehlt, sagt der Server
status: entschieden
datum: 2026-10-04
bereich: produkt
betrifft:
  - lib/server/profil.ts
  - lib/server/pruefung.ts
  - lib/vertrag.ts
  - app/einrichtung/abschluss/
  - app/(anwendung)/start/page.tsx
grundlage:
verwandt: [0082, 0090, 0206, 0207]
ersetzt:
geprueft: nein
---

## Kontext

Beim Abschluss der Einrichtung prüft der Server nur, ob die Bestätigung
geschickt wurde und ob es ein Profil gibt (`schliesseEinrichtungAb`). Was
vollständig sein muss, rechnet die Abschlussseite im Browser aus
(`luecken()`), und erst ohne Lücke gibt sie den Knopf frei (ADR 0207). Ein
Konto ohne ein einziges Objekt kommt trotzdem durch, und jeder direkte Aufruf
auch (Issue #624).

Nach dem Abschluss rechnet die Startseite ein zweites Mal selbst aus, was
fehlt (`ohneStammdaten`, `ohneMietverhaeltnis`). Im Code steht dazu seit
ADR 0082: „Mit der echten Anbindung kommt die Liste vom Server.“ Das ist nie
geschehen. Die Abrechnung prüft unterdessen mit ihrer eigenen Liste
(`Serverhindernis`, etwa ADR 0090 und ADR 0206, Punkt 7). Drei Listen für dieselbe Frage, und nur eine
davon hält die Abrechnung wirklich an.

Der Vorschlag in #624 war, den Abschluss am Server ebenso streng zu prüfen wie
den Browser. Der Projektinhaber hat am 2026-10-04 anders entschieden: Man muss
in der Einrichtung nicht alle Angaben gemacht haben. Fertig werden muss es,
wenn die Betriebskostenabrechnung erstellt werden soll. Im laufenden Betrieb
soll hervorgehoben werden, was noch offen ist, und klar gesagt, was fehlt,
damit die Abrechnung entstehen kann. Die einzige Untergrenze für den Abschluss
ist ein Objekt.

## Entscheidung

**Erstens: die Einrichtung schließt ab, sobald es mindestens ein Objekt gibt.**
Der Server prüft das beim Abschluss und lehnt sonst mit Satz ab. Alles Weitere
darf offen sein.

**Zweitens: was einer Abrechnung fehlt, sagt der Server, je Objekt, mit
derselben Prüfung wie die Abrechnung selbst.** Es sind die `Serverhindernis`se
aus `ladeUndRechne` — ohne Einheit, ohne Mietverhältnis, ohne Vorauszahlung,
ohne Personenzahl, ohne Wohnfläche, ungeprüfte Verträge und Rechnungen, fehlende
Zahlungsangaben —, berechnet für das Abrechnungsjahr, das als nächstes fällig
ist: das zuletzt abgelaufene Wirtschaftsjahr des Objekts, solange für es keine
Abrechnung freigegeben ist und das Objekt in ihm einen Mieter hatte. Sonst das
laufende Wirtschaftsjahr, und dann nur die Punkte, die nicht an Belegen hängen
— die Rechnungen kommen dort erst noch. Ältere, nie abgerechnete Jahre zählen
nicht.

**Drittens: Startseite und Abschluss zeigen diese Liste**, statt sie selbst zu
rechnen. Jeder Punkt führt dorthin, wo er sich erledigt. Was dort nicht steht,
hält auch die Abrechnung nicht an.

## Begründung

**Warum nicht streng beim Abschluss.** Die Einrichtung ist der erste Kontakt.
Wer dort an einer Vorauszahlung hängen bleibt, die er gerade nicht zur Hand
hat, kommt nicht an. Die Angaben werden gebraucht, wenn abgerechnet wird, und
nicht früher.

**Warum ein Objekt als Untergrenze.** Ohne Objekt ist nichts eingerichtet. Ein
Konto, das als eingerichtet gilt und kein Objekt hat, führt auf eine
Startseite, die nichts zeigen kann.

**Warum dieselbe Liste wie die Abrechnung.** Steht auf der Startseite „alles
erledigt“ und die Abrechnung hält trotzdem an, hat die Startseite gelogen. Mit
einer Regel an einem Ort kann das nicht geschehen. Und die Oberfläche rechnet
nie (AGENTS.md, „Die Oberfläche rechnet nie“).

## Verworfene Alternativen

**Der Server prüft beim Abschluss dasselbe wie `luecken()`** (Vorschlag in
#624). Ausgefallen, siehe oben: es hält den Vermieter an der falschen Stelle
auf.

**Gar keine Untergrenze.** Ausgefallen: ein eingerichtetes Konto ohne Objekt
ist ein Zustand, aus dem die Anwendung nichts machen kann.

## Folgen

- `schliesseEinrichtungAb` verlangt ein Objekt.
- Eine neue lesende Route liefert je Objekt die offenen Punkte und das Jahr,
  für das sie gelten.
- Die Oberfläche löst den gesperrten Abschlussknopf (ADR 0207) und ersetzt die
  selbst gerechneten Listen auf Start und Abschluss durch diese. Das ist ihre
  Entscheidung im Ordner `60-oberflaeche/`.
- 2026-10-05: „Freigegeben“ heißt hier „abgeschlossen“ nach ADR 0283, mit
  derselben Funktion wie in der Abrechnungsliste (`abgeschlosseneStaende` in
  `lib/abschluss.ts`). Bis dahin fragte die Route den Zustand des
  Rechenstands, den seit ADR 0243 niemand mehr setzt, und ein fertiges Jahr
  blieb auf der Startseite offen (Issue #664).
- 2026-10-09: Für den Abschluss der Einrichtung gilt Punkt „Drittens“ nicht
  mehr, für die Startseite weiter: der Abschluss zeigt die Angaben und die
  Bestätigung, keine Liste offener Punkte (ADR 0327, Lasse am 2026-10-09 zu
  Issue #916). Punkt „Erstens“ gilt unverändert.
- 2026-10-21: Die Liste der Abrechnungen nennt das fällige Jahr nach dieser
  Regel immer mit, auch wenn noch keine Rechnung hineinfällt (Lasse, Issue
  #1284, Punkt 1). Bis dahin kannte sie nur Jahre mit Beleg und sonst das
  laufende: die Startseite mahnte ein Jahr an, das sich nirgends öffnen ließ,
  und der Wochenrückblick, der seine Frist aus der Liste liest (ADR 0406),
  hätte sie nie gezeigt. Beide nehmen das Jahr aus `faelligeJahre` in
  `lib/server/offene-punkte.ts`.

## Offene Punkte
