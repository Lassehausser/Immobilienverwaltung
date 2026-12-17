---
id: 0027
titel: Der mittlere Freigabezustand heisst geprueft, nicht final
status: entschieden
datum: 2026-08-24
bereich: produkt
grundlage: []
betrifft:
  - supabase/migrations/0009_abrechnungsstatus_geprueft.sql
  - lib/database.types.ts
verwandt: [0002]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0002 legt drei Zustaende fest, die jeder nach aussen gehende Artefakt
durchlaeuft, und nennt sie zweimal woertlich: entwurf, geprueft, versendet. Der
Uebergang zu geprueft ist dort ausdruecklich eine Handlung des Vermieters, nie
eine Folge einer Systemaktion und nie eine wegklickbare Bestaetigungsabfrage.
AGENTS.md Regel 8 wiederholt das.

Das Ausgangsschema fuehrte stattdessen den Wert `final`, dazu einen vierten
Wert `ersetzt`, den ADR 0002 nicht kennt.

Bemerkt wurde die Abweichung bei der Bestandsaufnahme in `docs/STAND.md`,
Befund 4.4. Sie ist kein Widerspruch in der Sache, aber ein Widerspruch im
Namen genau der Zusage, die die Haftungsgrenze des Produkts traegt.

## Entscheidung

Der mittlere Zustand heisst `geprueft`.

Der vierte Zustand `ersetzt` bleibt bestehen. Er ist kein Freigabeschritt,
sondern ein Vermerk an einer abgeloesten Abrechnung: eine Korrektur erzeugt
eine neue Abrechnung und setzt die alte auf ersetzt. ADR 0002 beschreibt den
Weg nach aussen, nicht den Umgang mit Korrekturen.

Die Zustaende heissen im Schema durchgehend ohne Umlaut, wie die uebrigen
Aufzaehlungswerte auch. Der Nutzer sieht in der Oberflaeche "geprüft".

## Begruendung

`final` beschreibt einen Systemzustand: etwas ist fertig gerechnet. `geprueft`
beschreibt eine Handlung: ein Mensch hat hingesehen und die Verantwortung
uebernommen. Das Produkt haengt an der zweiten Bedeutung, nicht an der ersten.

Der Unterschied ist nicht nur sprachlich. Wer den Code liest und `final` sieht,
wird die Frage stellen, wann das System einen Zustand fuer final haelt. Wer
`geprueft` liest, muss fragen, wer geprueft hat. Nur die zweite Frage fuehrt
zur richtigen Umsetzung.

Der Zeitpunkt ist der guenstigste: heute verweist keine Zeile auf den Wert.
Nach der ersten echten Abrechnung waere die Umbenennung eine Migration auf
einem Aufzaehlungstyp mit vorhandenen Daten.

## Verworfene Alternativen

**`final` behalten und ADR 0002 anpassen.** Waere die kleinere Aenderung am
Code und die groessere an der Sache: ADR 0002 begruendet den Namen aus dem
Produkt heraus, das Schema hat ihn ohne Begruendung anders gefasst. Bei einem
Widerspruch zwischen begruendeter Entscheidung und unbegruendeter Umsetzung
gewinnt die Entscheidung.

**Beide Namen fuehren, einen als Anzeige.** Zwei Namen fuer denselben Zustand
sind auf Dauer teurer als eine Umbenennung zum guenstigsten Zeitpunkt.

## Folgen

`lib/database.types.ts` ist neu erzeugt und kennt den Wert nicht mehr als
`final`. Code, der ihn verwendet, gibt es noch nicht.

Die Erfassungsoberflaeche spricht bereits von "geprüft und gespeichert" und
bleibt unveraendert.

Der Weg einer Abrechnung lautet damit durchgehend: entwurf, geprueft,
versendet. Daneben ersetzt fuer abgeloeste Faelle.

## Offene Punkte

Ob der Uebergang von geprueft nach versendet ebenfalls eine ausdrueckliche
Handlung ist oder ob er mit dem Versand von selbst eintritt. ADR 0002 sagt das
fuer den Uebergang zu geprueft, nicht fuer den danach.
