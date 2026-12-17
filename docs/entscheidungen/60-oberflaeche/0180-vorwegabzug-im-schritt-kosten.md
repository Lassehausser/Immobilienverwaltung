---
id: 0180
titel: Der Vorwegabzug für Gewerbe wird im Schritt Kosten eingetragen und in jeder Aufstellung ausgewiesen
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx
  - app/anbindung/typen.ts
  - app/anbindung/client.ts
  - app/anbindung/http.ts
  - app/anbindung/mock.ts
  - app/anbindung/index.ts
grundlage: []
verwandt: [0045, 0097, 0132, 0146, 0148]
geprueft: nein
---

## Kontext

ADR 0148 hat entschieden, wie ein gemischt genutztes Objekt richtig rechnet:
Der Vermieter trägt je Kostenart ein, welcher Betrag auf das Gewerbe entfällt,
und nennt die Quelle der Zahl; der Rest wird auf die Wohneinheiten verteilt,
und die Abrechnung weist den Abzug aus. Der Server ist seit PR #263 fertig,
Migration 0048 ist angewendet, die Zugänge `GET`/`PUT
/api/objekte/[id]/vorwegabzug/[jahr]` stehen, und die Ergebniszeile trägt
`vorwegabzugCent` und `umgelegtCent`.

Die Oberfläche hatte dafür keinen Ort. Issue #158 blieb deshalb offen: ein
Objekt mit einem Laden im Erdgeschoss rechnete still falsch, und die
Abrechnung sah richtig aus.

Zwei Fragen waren zu entscheiden, die aus dem Code nicht hervorgehen: **wo**
der Vermieter den Abzug einträgt, und **wie** die Abrechnung ihn zeigt.

## Entscheidung

**Der Vorwegabzug steht im Schritt Kosten des Abrechnungslaufs**, als eigener
Abschnitt zwischen den Positionen und den Zahlungen. Dort sieht der Vermieter
die Kostenarten des Jahres mit ihrem Verteilerschlüssel, und dort gehört die
Frage hin, welcher Teil davon vorweg auf das Gewerbe geht. Der Abzug hängt an
Objekt und Jahr wie die Zahlungen; die Anbindung behandelt ihn im selben
Bündel.

**Angeboten wird der Abschnitt nur, wenn der Server `hat_gewerbe` sagt** oder
wenn schon Zeilen stehen. Die Regel, was ein gewerbliches Objekt ist, steht
am Server und nicht ein zweites Mal hier (ADR 0148). Fällt `hat_gewerbe` auf
falsch, während Zeilen stehen, bleiben sie sichtbar mit dem Hinweis, dass das
Objekt keine gewerbliche Einheit mehr führt — ein still verschwundener Abzug
wäre schlimmer als ein sichtbarer, der nicht mehr passt.

**Zur Wahl stehen nur Kostenarten mit Flächenschlüssel**, also Positionen
mit `wohnflaeche` oder `miteigentumsanteile`. Bei allen anderen bleiben die
Mehrkosten schon durch den Schlüssel beim Verursacher (ADR 0148, dritte
Festlegung). Eine gespeicherte Zeile, deren Kostenart heute keinen
Flächenschlüssel mehr trägt, bleibt wählbar, bis der Vermieter sie entfernt.

**Je Zeile: Kostenart, Betrag, Quelle, freiwillig eine Bemerkung.** Die
Quellen stehen in der Reihenfolge, die die Gerichte verlangen; wer
„Aufteilung nach Fläche" wählt, bekommt den Hinweis, dass dieser Weg nur
gilt, wenn getrennte Erfassung unmöglich war. Eine Auskunft, keine Sperre.

**Gespeichert wird die ganze Liste**, wie der Server es verlangt: Eine
entfernte Zeile ist nach dem Speichern weg, und so nimmt der Vermieter einen
Abzug zurück. Eine Zeile ohne Betrag oder mit 0 wird vor dem Senden gesagt,
nicht still verworfen.

**Jede Aufstellung weist den Abzug aus.** In der Kostentabelle des Schritts
Bestätigen und im Dokument des Abschlusses steht in der Spalte „Gesamt" der
umgelegte Betrag, darunter in klein „von X, vorweg Y Gewerbe", sobald ein
Abzug greift. Ohne Abzug bleibt die Spalte, wie sie war. Beide Zahlen kommen
vom Server; die Seite rechnet nichts (ADR 0045).

## Begründung

Im Schritt Kosten und nicht auf der Objektseite, weil der Abzug je Jahr gilt
und an den Positionen dieses Jahres hängt: Welche Kostenarten überhaupt
infrage kommen, weiß erst die Abrechnung. Auf der Objektseite stünde er ohne
die Zahlen, auf die er sich bezieht, und ADR 0132 nennt dort Profil,
Umlagepraxis und Kaution — Dinge, die über Jahre gelten.

Ein eigener Abschnitt und keine Spalte in der Positionstabelle, weil der
Abzug je Kostenart gilt und nicht je Position: Drei Müllrechnungen sind eine
Kostenart mit einem Abzug. Eine Spalte an der Position hätte den Betrag
dreimal gefragt oder dreimal verteilt.

Nur bei `hat_gewerbe` anbieten, weil das Feld sonst bei jedem Wohnhaus
stünde und wie eine Aufforderung aussähe. ADR 0148 hat entschieden, dass die
Software nie von sich aus einen Abzug nahelegt.

Ausweisen in beiden Aufstellungen, weil ein vorgenommener, aber nicht
ausgewiesener Vorwegabzug ein formeller Fehler der Abrechnung ist (ADR 0148,
Folgen). Der umgelegte Betrag genügt nach der Rechtsprechung; die Rechenschritte
müssen nicht offengelegt werden. Deshalb steht er groß und der Weg dorthin
klein darunter.

## Verworfene Alternativen

**Eine Pflegeseite je Objekt**, nach dem Muster der Umlagepraxis. Ausgefallen,
weil der Abzug je Jahr und je Kostenart der Abrechnung gilt; die Seite hätte
das Jahr raten müssen, wie es die Umlagepraxis-Seite heute mit vier Jahren
rückwärts tut.

**Den Abzug an der Position eintragen.** Ausgefallen, siehe Begründung: Er gilt
je Kostenart, nicht je Rechnung.

**Den Abzug in der Aufstellung nur als Fußnote nennen.** Ausgefallen, weil die
Zeile, die verteilt wird, dann einen Betrag zeigte, der nicht verteilt wurde.
Wer prüft, muss den umgelegten Betrag in der Zeile lesen können.

**Selbst vorschlagen, wo ein Abzug nahe läge** — etwa bei jeder Müllposition
eines gewerblichen Objekts. Ausgefallen nach ADR 0148, vierte Festlegung: Ob
die Mehrbelastung ins Gewicht fällt, ist eine Rechtsfrage, die die Software
nicht beurteilt.

## Folgen

`client.ts` hat zwei Methoden mehr, `vorwegabzugLaden` und
`vorwegabzugSchreiben`, beide in `ANGEBUNDEN`; der Mock hält den Stand je
Abrechnung und weist dasselbe ab wie der Server. Die Typen kommen aus
`lib/vertrag.ts` und werden nicht abgeschrieben.

Der Mock rechnet den Abzug nicht in seine Beispielrechnung ein — sie ist der
Referenzfall des Golden Tests und bleibt es. Ob der Abzug wirkt, ist am
Server zu prüfen, dort steht der Fall als Test (ADR 0148).

Die Absage des Servers, wenn ein Abzug größer ist als die Kosten der
Kostenart, kommt als Hindernis des Abrechnungslaufs an; der Schritt Prüfen
zeigt sie wie jedes andere Hindernis.

## Offene Punkte

2026-09-22: **Ob der Vorwegabzug eines Jahres in das nächste übernommen
wird**, ist in ADR 0148 offen und bleibt es hier. Der Schritt Kosten beginnt
jedes Jahr leer.

2026-09-22: **Mehrere gewerbliche Einheiten** — ob der Abzug je Einheit
aufzuteilen ist — offen aus ADR 0148. Die Oberfläche fragt einen Betrag je
Kostenart, wie der Server ihn nimmt.
