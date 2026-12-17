---
id: 0448
titel: Ohne Wahl folgt die Darstellung dem Gerät, eine gespeicherte Wahl bleibt
status: entschieden
datum: 2026-10-30
bereich: produkt
betrifft:
  - components/darstellung-skript.ts
  - components/darstellung.tsx
  - docs/oberflaeche/designsystem.md
grundlage: []
verwandt: [0133, 0153]
ersetzt: 0154
geprueft: entfaellt
---

## Kontext

ADR 0154 hat am 2026-09-21 festgelegt: wer nichts gewählt hat, bekommt Dunkel,
weil die Oberfläche für Dunkel entworfen ist (ADR 0153). „Gerät" blieb wählbar.

Im Testlauf vom 2026-10-22 (Lasse, Notiz 7 in #1326) war die App hell, obwohl
der Laptop dunkel eingestellt war: „Der Dark- oder Lightmode sollte sich am
System orientieren." Nach dem Nachbau lag das vermutlich an einer früher
gespeicherten Wahl „hell" im Browser, nicht an der Vorgabe. Der Wunsch richtet
sich trotzdem gegen die Vorgabe: wer nichts wählt, soll sehen, was sein Gerät
sagt.

Lasse hat am 2026-10-22 in #1326 entschieden: hell oder dunkel nach dem Gerät.
Offen blieb, was mit einer schon gespeicherten Wahl geschieht.

## Entscheidung

**Wer nichts gewählt hat, bekommt die Darstellung seines Geräts.** Die Vorgabe
`DARSTELLUNG_VORGABE` ist wieder „geraet".

**Eine schon gespeicherte Wahl bleibt.** Wer unter Einstellungen > Darstellung
„Hell" oder „Dunkel" gewählt hat, behält sie; nichts wird zurückgesetzt (Nico
am 2026-10-30).

## Begründung

Eine Vorgabe soll dem Vermieter nichts überstülpen, was er an seinem Gerät
anders eingestellt hat. Wer abends dunkel arbeitet, erwartet die App dunkel,
und wer hell arbeitet, hell. Dass die dunkle Fassung die stärkere ist (ADR
0153), bleibt wahr, ist aber kein Grund, gegen die Einstellung des Geräts zu
zeigen.

Eine gespeicherte Wahl ist eine Handlung des Vermieters. Sie stillschweigend zu
löschen, hieße, seine Einstellung zu übergehen; wer dem Gerät folgen will,
wählt „Gerät".

## Verworfene Alternativen

**Gespeicherte Wahl einmal zurücksetzen.** Hätte auch den Fall aus dem
Testlauf geheilt, aber jede bewusste Wahl mitgelöscht. Nico hat am 2026-10-30
dagegen entschieden.

**Bei Dunkel als Vorgabe bleiben.** Widerspricht der Entscheidung in #1326.

## Folgen

- `components/darstellung-skript.ts`: `DARSTELLUNG_VORGABE` auf „geraet", der
  Kommentar berichtigt. Eigene Einreichung, getrennt von dieser Entscheidung.
- `docs/oberflaeche/designsystem.md`: der Abschnitt zur Vorgabe.
- Wer prüft, ob die App dem Gerät folgt, leert vorher
  `hausverwaltung.darstellung` im Browserspeicher, sonst gilt die alte Wahl.

## Offene Punkte

- Ob die helle Darstellung auf das Niveau der dunklen gehoben wird (offener
  Punkt aus ADR 0154). Mit dieser Entscheidung sehen mehr Vermieter die helle
  Fassung zuerst.
