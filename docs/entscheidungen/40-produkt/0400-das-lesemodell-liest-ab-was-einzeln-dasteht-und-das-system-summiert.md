---
id: 0400
titel: Das Lesemodell liest ab, was einzeln auf dem Blatt steht, und das System bildet die Summen — Zahlbetrag nur, wenn er eigens dasteht, Abschläge und getrennte Vorauszahlungen einzeln mit Fundstelle; ein Schlüssel, den das System nicht abbilden kann, wird genannt statt falsch gewählt; die Wortprüfung findet auch ein kleines „bitte“
status: entschieden
datum: 2026-10-18
bereich: produkt
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/eigene-abrechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/beleg/verankerung.ts
  - lib/belegvorbelegung.ts
  - lib/server/eigene-abrechnung.ts
  - lib/beleg/zuordnung-worte.json
  - lib/beleg/zuordnung.ts
  - lib/vertrag.ts
  - scripts/pruefe-woerter.mjs
  - scripts/satzregeln-bestand.json
grundlage: []
verwandt: [0036, 0083, 0098, 0101, 0145, 0155, 0181, 0293, 0306, 0334, 0357, 0363]
ersetzt:
geprueft: entfaellt
---

## Kontext

**Zwei Fragebögen verlangen eine Rechnung vom Modell (Issue #1179, Punkte 1
und 2, Durchsicht der ungeprüften Regeln vom 2026-10-15).** Am Code auf
`origin/main` e6487840 nachgesehen:

- Das Feld `zahlbetrag` der Rechnung (`lib/beleg/rechnung-schema.json:257`)
  sagt: „Ist nichts abgezogen worden, ist er gleich bruttobetrag; dann
  trotzdem eintragen“ und „Es muss immer gelten: bruttobetrag minus
  bereits_gezahlt ergibt zahlbetrag.“ Genau diese Kette prüft der Kern als
  schwere Gegenprobe nach (`rechnung_zahlbetrag`, `lib/beleg/pruefung.ts:989`),
  für den Fall 368,36 gegen 38,36. Macht das Modell die drei Zahlen passend,
  besteht die Probe, weil das Modell gerechnet hat und nicht weil das Blatt
  stimmt. `bereits_gezahlt` (`:251`) ist ein einziger Wert ohne Fundstelle;
  nennt das Blatt zwei Abschläge, lässt er sich nur durch Addieren füllen.
- Die Vorauszahlung der eigenen Abrechnung
  (`lib/beleg/eigene-abrechnung-schema.json:183`) ist als eine Summe gefragt,
  ohne das „nicht selbst addieren“, das `gesamtkosten` und `saldo` tragen.
  Stehen Betriebs- und Heizkostenvorauszahlung getrennt, lässt sich das Feld
  nur durch Addieren füllen. Gemildert: der Betrag gilt nur als klar, wenn er
  im Text wiedergefunden wird (`betragKlar`, `lib/server/eigene-abrechnung.ts`).

Regel 3 sagt: kein LLM rechnet. ADR 0363 sagt: was nicht dasteht, wird nicht
erfunden.

**Die Wortprüfung übersieht ein kleines „bitte“ (#1179, Punkt 4).**
`scripts/pruefe-woerter.mjs:151` prüft `/\bBitte\b/`, `:152` `/\bLeider\b/`,
beide ohne Schalter für Groß- und Kleinschreibung. 49 Zeilen Nutzertext mit
kleinem „bitte“ laufen durch (etwa „— bitte wählen —“ neunmal), und die
Sperrklinke in `scripts/satzregeln-bestand.json` (ADR 0334) hält eine zu
kleine Zahl fest.

**Zwei Messskripte rufen das Modell selbst auf (#1179, Punkt 3).**
`scripts/messe-extraktion.mjs` und `scripts/messe-einordnung.mjs`; ADR 0036
nennt unter `betrifft` nur das erste. Abgesichert durch einen Test, der den
Server-Standort aller drei gleich hält (`lib/server/modell.ts:46-50`). Ohne
Wirkung im Produkt.

**Schlüssel aus der eigenen Abrechnung (Issue #941, Testlauf vom
2026-10-08).** `deuteSchluessel` (`lib/beleg/zuordnung.ts:293`) vergleicht
ganze Wörter mit der Wortliste (`lib/beleg/zuordnung-worte.json`, Abschnitt
`schluessel`). Dort steht „wohneinheiten“ (`:28`), nicht „Wohneinheit“; „Einh.“
und „Heizk. Abr.“ fehlen. „Verteilt nach Garage“ — 5 von 13 Einheiten mit
Anteil 1 — lässt sich mit keinem der acht Werte des Enums abbilden; der
Vermieter musste einen falschen wählen, um weiterzukommen, und das Haus hat
ihn als Praxis gelernt.

Lasse am 2026-10-18 (Antworten 23 bis 25): das Lesemodell liest nur ab, was
einzeln dasteht; Summen bildet das System (Zahlbetrag = brutto − bereits
gezahlt, Summe der Abschläge, Summe getrennter Vorauszahlungen). Die
Wortprüfung findet auch kleines „bitte“. #941 jetzt nur die Wörter und ein
Hinweis „Schlüssel noch nicht möglich“ statt einer falschen Auswahl; die
Teilmenge später.

## Entscheidung

**Das Lesemodell liest ab, was einzeln auf dem Blatt steht. Jede Summe, die
sich aus Einzelnem ergibt, bildet das System im Kern.**

1. **Der Zahlbetrag nur, wenn er eigens dasteht.** Der Fragebogen fragt den
   Zahlbetrag nur, wenn das Blatt ihn als eigenen Betrag nennt („Restbetrag“,
   „noch zu zahlen“, „Zahlbetrag“); sonst bleibt er leer. Steht keiner da,
   rechnet das System: Bruttobetrag minus bereits gezahlt. Die Kette wird nur
   nachgeprüft, wenn alle drei Zahlen vom Blatt stammen.
2. **Abschläge einzeln, mit Fundstelle.** „Bereits gezahlt“ wird als Liste
   gelesen, je Abschlag oder Anzahlung ein Betrag mit seiner Fundstelle. Die
   Summe bildet das System.
3. **Getrennte Vorauszahlungen einzeln.** Nennt die eigene Abrechnung
   Betriebs- und Heizkostenvorauszahlung getrennt, werden beide einzeln mit
   Fundstelle gelesen; die Summe bildet das System. Eine Summe wird nur dann
   gelesen, wenn sie selbst so auf dem Blatt steht.
4. **Die Wortprüfung findet „Bitte“ und „Leider“ in jeder Schreibweise.** Die
   Sperrklinke (ADR 0334) wächst dafür einmalig um die Stellen, die heute
   schon dastehen; danach darf keine dazukommen. Die Stellen selbst sind
   Nicos Bereich.
5. **Ein Schlüssel, den das System nicht abbilden kann, wird genannt, nicht
   falsch gewählt.** Steht auf der eigenen Abrechnung ein Schlüssel, der keinem
   der acht Werte entspricht (etwa „nach Garage“ für einen Teil der
   Einheiten), bleibt das Feld leer, und die Zeile sagt, dass dieser Schlüssel
   im System noch nicht möglich ist. Nichts wird vorbelegt. Die Wortliste
   kennt dazu „Wohneinheit“ (Einzahl) als Einheiten und „Heizk. Abr.“ als
   externe Abrechnung; „Einh.“ ist mehrdeutig und belegt nichts vor.

## Begründung

**Eine Gegenprobe prüft nur, was das Modell nicht selbst gerechnet hat.** Die
Kette Brutto − gezahlt = Zahlbetrag soll einen Faktor-zehn-Fehler fangen.
Darf das Modell die dritte Zahl aus den beiden anderen bilden, ist die Probe
immer grün. Steht der Zahlbetrag nicht eigens da, gibt es auch nichts
nachzuprüfen: dann ist er eine Rechnung, und Rechnungen macht der Kern
(Regel 3).

**Einzeln mit Fundstelle**, weil nur eine Zahl mit Fundstelle am Blatt geprüft
werden kann (ADR 0083, ADR 0363). Eine Summe zweier Abschläge steht nirgends
und hat keine Fundstelle.

**Kleines „bitte“**, weil die Prüfung sonst eine Regel vortäuscht, die sie nicht
hält: 49 Stellen sind an ihr vorbeigegangen. Die Sperrklinke wächst einmal,
weil die Stellen schon dastehen; sonst würde die schärfere Prüfung jede
Einreichung rot machen, bis Nico alle 49 geändert hat.

**Genannt statt gewählt (Lasse, Antwort 25).** Ein still gewählter falscher
Schlüssel wird als Praxis des Hauses gelernt (ADR 0293) und im nächsten Jahr
wieder vorgeschlagen. Ein leeres Feld mit Satz lässt den Vermieter wissen,
dass er den Schlüssel selbst setzen muss. „Einh.“ steht auf Blättern für
Einheiten wie für Einheiten eines Verbrauchs; ein Kürzel, das zwei Dinge heißen
kann, belegt nichts vor (ADR 0101: bei Zweifel kein Vorschlag).

## Verworfene Alternativen

**Den Satz „Es muss immer gelten …“ stehen lassen und die Probe abschwächen.**
Dann wäre die schwerste Gegenprobe der Rechnung eine Formsache.

**`bereits_gezahlt` als eine Zahl mit einer Fundstelle.** Trägt den Fall mit
einem Abschlag und lässt den mit zweien beim Addieren.

**„Nicht selbst addieren“ in die Beschreibung der Vorauszahlung schreiben und
sonst nichts.** Das Feld bliebe bei getrennten Beträgen leer, und die
Vorauszahlung fehlte, obwohl beide Teile dastehen.

**Die Wortprüfung schärfen, ohne die Sperrklinke zu bewegen.** Jede
Einreichung wäre rot, bis alle Stellen geändert sind.

**Für „nach Garage“ jetzt einen Kreis von Einheiten oder einen neunten
Schlüssel bauen** (Vorschlag 2 in #941). Lasse: Teilmenge später. ADR 0101
verlangt für einen neuen Wert einen Beleg aus echten Abrechnungen; der liegt
jetzt vor, entschieden ist damit aber nichts.

## Folgen

- `rechnung-schema.json`: `zahlbetrag` nur, wenn er eigens dasteht, sonst
  null; „Es muss immer gelten …“ und „dann trotzdem eintragen“ entfallen;
  `bereits_gezahlt` wird eine Liste mit Fundstelle je Eintrag. Die Gegenprobe
  `rechnung_zahlbetrag` in `pruefung.ts` läuft nur, wenn der Zahlbetrag vom
  Blatt kommt; sonst rechnet der Kern ihn aus. Die Verankerung
  (`lib/beleg/verankerung.ts`) prüft jede Fundstelle der Liste.
- `eigene-abrechnung-schema.json`: eine Liste `vorauszahlungen`, je Eintrag
  mit Fundstelle (Betriebs- und Heizkostenvorauszahlung und weitere getrennt
  genannte Posten); die Summe im Kern. Stehen Summe und Teile da, prüft eine
  leichte Probe beide gegeneinander.
- Alte Lesungen tragen `bereits_gezahlt` als eine Zahl. Sie werden nicht
  umgewandelt (die Testkonten werden vor jedem Durchlauf geleert); gelesen
  werden beide Formen.
- `pruefe-woerter.mjs` mit `/\b[Bb]itte\b/` und `/\b[Ll]eider\b/`, dann
  `node scripts/pruefe-woerter.mjs --alle --bestand`; die neue Zahl steht im
  selben Commit in `satzregeln-bestand.json`.
- `zuordnung-worte.json`: „wohneinheit“ zu Einheiten, „heizk. abr.“ zu
  externer Abrechnung, „einh.“ als mehrdeutig. Ein Hinweis im Vertrag
  (`lib/vertrag.ts`) für einen gelesenen, nicht abbildbaren Schlüssel; der
  Satz ist ein Platzhalter für Nico.
- Vor dem Bau von Punkt 1 an den archivierten Lesungen zählen
  (`node scripts/laeufe.mjs`), wie oft die Fundstelle des Zahlbetrags auf
  dieselbe Stelle zeigt wie die des Bruttobetrags (Vorschlag in #1179). Die
  Zahl sagt, wie oft die Probe heute nichts geprüft hat.
- 2026-10-28: Punkt 5 gilt nur noch für Rechnungen. In der eigenen Abrechnung
  ist ein Schlüssel wie „nach Garage“ eine Direktzuordnung mit den Anteilen
  aus den Einzelblättern (ADR 0357, Folgen vom 2026-10-28; #941).

## Offene Punkte

- [x] 2026-10-18: **Eine Regel in `scripts/pruefe-harte-regeln.mjs`**: kein
  Import des Modell-SDK außerhalb von `lib/server/modell.ts` und den zwei
  Messskripten (#1179, „Dauerhaft“). Im Issue vorgeschlagen; gebaut am
  2026-10-18 nach Empfehlung (Frage 47 an Lasse).
- [x] 2026-10-18: **Ein Test über `lib/beleg/*-schema.json`**, der Wendungen wie
  „muss immer gelten“ verbietet und bei jeder Summe „nur, wenn … dasteht“
  verlangt (#1179, „Dauerhaft“). Gebaut am 2026-10-18 nach Empfehlung
  (Frage 47); er fand einen dritten Rechenauftrag im Fragebogen des
  Messdienstes, der ersetzt ist.
- 2026-10-18: Ob die Vorgabe „Knöpfe ein bis zwei Wörter“ auch für
  Textknöpfe mitten im Satz gilt (#1179, Punkt 5). Lasse entscheidet später.
- 2026-10-18: **Die Teilmenge der Einheiten** („nach Garage“: diese fünf).
  ADR 0357 erlaubt seit dem 2026-10-14 eine Direktzuordnung an mehrere
  Wohnungen mit Anteilen; ob „nach Garage“ damit abgebildet wird (fünf
  Wohnungen mit je Anteil 1) oder einen eigenen Kreis bekommt, ist nicht
  entschieden. Ob Kosten der Tiefgarage nur auf ihre Nutzer verteilt werden
  dürfen, ist eine Rechtsfrage und ungeprüft.
- 2026-10-18: Was die Praxis lernt, wenn mehrere Zeilen derselben Kostenart
  verschiedene Schlüssel tragen (#941, Punkt 3, ADR 0215 Punkt 4), ist nicht
  entschieden.
