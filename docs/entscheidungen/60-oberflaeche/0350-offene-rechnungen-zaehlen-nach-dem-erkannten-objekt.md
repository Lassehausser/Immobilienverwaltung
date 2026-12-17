---
id: 0350
titel: Offene Rechnungen zählen nach dem erkannten Objekt, und die Einzelseite führt zur nächsten
status: entschieden
datum: 2026-10-13
bereich: oberflaeche
betrifft:
  - components/rechnungsreihe.ts
  - components/naechste-rechnung.tsx
  - components/offene-rechnungen.tsx
  - components/leseleiste.tsx
  - components/rechnungsmaske.tsx
  - app/(anwendung)/belege/pruefen/page.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
grundlage: []
verwandt: [0168, 0292, 0294, 0315]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0292 hat am 2026-10-02 festgelegt, wie Rechnungen nach dem Hochladen
abgearbeitet werden: eine Liste „Gelesen, zu prüfen“, die Sammelprüfung
„Alle Rechnungen abarbeiten“ mit der Wahl „alle Objekte oder bestimmte“, und
die Einzelseite „für den Weg aus der Dokumentliste“ (Punkt 5).

Im Testlauf vom 2026-10-12 hat Lasse acht Rechnungen für ein Haus
hochgeladen (#1036). Die Wahl „Nur bestimmte“ zeigte hinter dem Haus „0
offen“. Der Grund: das Lesen legt das Haus nur als Vorschlag ab
(`objekt_fall`, `vorschlag_objekt`, seit #794), zugeordnet wird erst beim
Bestätigen. Gezählt wurde nur das zugeordnete Haus. Lasse arbeitete die
Rechnungen deshalb einzeln ab und kam auf der Einzelseite nach dem Speichern
nur zurück zur Liste (Notizen 13 und 16).

Dazu: Die Liste stand neueste zuerst, gelesen wird älteste zuerst; „Prüfen“
öffnete auch eine Rechnung, deren Lesung noch lief; und die leere Karte
„Letzte Rechnungen“ am Objekt führte nirgends hin (Notizen 3 und 6).

## Entscheidung

Lasse am 2026-10-13 auf die Fragen 10, 12, 14, 31 und C4 der Auswertung:
„Ja zu Teil 2“, alle Empfehlungen angenommen, C4 „Ja (Empfohlen)“.

1. **Das Objekt einer offenen Rechnung** ist das zugeordnete, sonst das
   sicher erkannte (`objekt_fall` „sicher“ mit `vorschlag_objekt`). Danach
   wird in der Sammelprüfung gezählt und gruppiert. Alles andere steht als
   „Objekt nicht erkannt“. Ergänzt ADR 0292, Punkt 4.
2. **Nur gelesene Rechnungen** stehen in der Reihe. Eine, deren Lesung noch
   läuft, wird daneben gezählt („N werden noch gelesen“), und ihr „Prüfen“
   ist grau.
3. **Die Reihenfolge ist die des Lesens**, die älteste zuerst, in der Liste
   und in der Sammelprüfung.
4. **Die Einzelseite führt nach dem Speichern zur nächsten offenen
   Rechnung**: erst im selben Objekt, sonst die älteste. Ist keine mehr
   offen, bleibt „Zu den Rechnungen“. Ändert ADR 0292, Punkt 5.
5. **Die leere Karte „Letzte Rechnungen“** am Objekt hat den Knopf
   „Rechnung hochladen“; die Rechnung wird an diesem Objekt abgelegt.

Die Regel für 1 bis 4 steht an einer Stelle, `components/rechnungsreihe.ts`.

## Begründung

Das erkannte Objekt ist dieselbe Angabe, die die Karte der Sammelprüfung
schon zeigt (`ObjektFall`, #794). Dass die Wahl davor sie nicht kannte, war
eine Lücke, keine Abwägung. „Sicher“ und nicht mehr, weil ADR 0294 nur bei
sicherer Erkennung vorbelegt; eine vermutete Zuordnung soll die Zählung nicht
füllen.

Die Einzelseite war nach ADR 0292 der Weg aus der Dokumentliste. Wer dort
anfängt, weil die Sammelprüfung ihm „0 offen“ sagte, soll nicht nach jeder
Rechnung zurück zur Liste müssen.

## Verworfene Alternativen

- **Auch nicht sicher erkannte Objekte zählen.** Dann stünde unter einem
  Haus, was vielleicht zu einem anderen gehört.
- **Die neueste zuerst lesen statt die Liste umzudrehen** (zweite Lesart von
  Notiz 6). Lasse hat die erste Lesart bestätigt (Frage 10).
- **Den Rechnungsstapel zurückholen.** ADR 0292, Punkt 6 hat ihn abgeschafft;
  „Nächste offene Rechnung“ reicht.

## Folgen

- 2026-10-13: Gebaut mit der Einreichung zu #1036.
- Die Warteanzeige der Leseleiste sitzt in der Anwendung über dem Inhalt,
  neben der Seitenleiste (`mitSeitenleiste`, `--leiste-belegt`), und nicht
  mehr in der Fenstermitte. In der Einrichtung bleibt sie mittig.

## Offene Punkte

- [x] 2026-10-13: Eine Rechnung, die von der Objektseite mit Objekt hochgeladen
  wird, durchläuft die Erkennung nicht mehr (`objekt_fall` gibt es nur ohne
  Objekt). Gehört sie zu einem anderen Haus, sieht das niemand. Empfehlung im
  Issue: das Objekt als Vorgabe, die Erkennung läuft weiter, eine Abweichung
  als Hinweis. Entscheidet Lasse (#1036, „Noch offen“ 1).
  2026-10-14: entschieden mit ADR 0352. Die Erkennung läuft auch mit Objekt;
  nennt das Dokument eine gekennzeichnete Objektanschrift, die sicher zu einem
  anderen Haus passt, wird es diesem zugeordnet, mit Hinweis und Weg zurück.
- 2026-10-13: Ob die Sammelprüfung nachlädt, während noch gelesen wird
  (#1036, „Noch offen“ 3). Heute lädt sie die Liste einmal beim Öffnen.
  2026-10-15: entschieden von Nico: Sie lädt nach, im selben Takt wie die
  Liste „Gelesen, zu prüfen“, solange noch Rechnungen gelesen werden. Auswahl
  und offene Karte bleiben stehen; im versteckten Reiter fragt sie nicht nach.
