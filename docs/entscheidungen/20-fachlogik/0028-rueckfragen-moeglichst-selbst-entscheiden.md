---
id: 0028
titel: Mehrdeutige Kostenarten sollen moeglichst vom System entschieden werden statt vom Nutzer
status: offen
datum: 2026-08-24
bereich: fachlogik
grundlage: []
betrifft:
  - lib/katalog.ts
  - app/erfassung.tsx
verwandt: [0002, 0015, 0021]
ersetzt:
geprueft: entfaellt
---

## Kontext

Der Kostenart-Katalog kennt vier Positionen mit dem Zustand
`klaerung_erforderlich`. Bei ihnen entscheidet der Kontoname nicht darueber, ob
die Kosten umlagefaehig sind: "Abrechnungsdienst" kann der Messdienst sein oder
die Gebuehr fuer die WEG-Jahresabrechnung.

Seit dem 2026-08-24 sperrt eine unbeantwortete Rueckfrage das Speichern einer
Rechnung. Damit ist sichergestellt, dass die Frage nicht uebergangen wird.

Der Gruender hat daraufhin ein Ziel benannt, das darueber hinausgeht: das
System soll die Frage moeglichst selbst beantworten. "Wir wollen ihn so weit
wie moeglich aus dem Prozess rausnehmen."

## Warum offen

Das Ziel steht in Spannung zu zwei bestehenden Entscheidungen, und die
Aufloesung ist noch nicht durchdacht.

**ADR 0015** begruendet den dritten Zustand ausdruecklich damit, dass er die
Frage sichtbar macht: "Der dritte Zustand ist die Entscheidung, die Frage
sichtbar zu machen." Und weiter: "Ein Produkt, das hier still entscheidet,
produziert entweder eine angreifbare Abrechnung oder einen Verlust beim
Vermieter." Im Anlassfall ging es um 202,13 Euro.

**ADR 0002 und AGENTS.md Regel 8** legen fest, dass der Uebergang zu geprueft
immer eine Handlung des Vermieters ist. Eine automatisch beantwortete
Rueckfrage, die ungeprueft in eine Abrechnung laeuft, hoehlt dieses Muster aus.

Zugleich ist das Ziel berechtigt. Ein Kleinvermieter, der zwoelf Kostenarten
erfasst und dabei viermal eine Rechtsfrage beantworten soll, wird entweder
raten oder aufgeben. Beides ist schlechter als ein begruendeter Vorschlag.

## Kandidaten

Keiner geprueft, alle vereinbar mit einer ausdruecklichen Bestaetigung.

**Aus dem Lieferanten schliessen.** Der Beleg traegt bereits ein Feld
"Von wem". Stammt die Rechnung von einem Messdienst, ist "Abrechnungsdienst"
mit hoher Wahrscheinlichkeit der Messdienst; stammt sie vom Verwalter, eher die
Jahresabrechnung. Das ist eine Regel, kein Sprachmodell, und deterministisch
nachvollziehbar.

**Aus frueheren Antworten lernen.** Wer dieselbe Position im Vorjahr schon
einmal entschieden hat, bekommt die Antwort vorgeschlagen. Setzt voraus, dass
Antworten dauerhaft gespeichert werden.

**Vorschlag durch ein Sprachmodell.** ADR 0015 sieht das fuer die Zuordnung
eines Kontonamens auf einen Code bereits vor, ausdruecklich mit Bestaetigung
durch den Nutzer. Die Rueckfrage ist derselbe Vorgang eine Stufe weiter.
AGENTS.md Regel 3 steht dem nicht entgegen, weil hier zugeordnet und nicht
gerechnet wird.

**Vollautomatisch ohne Bestaetigung.** Was der Gruender woertlich gewuenscht
hat. Widerspricht ADR 0015 und Regel 8 und muesste diese ersetzen, nicht
umgehen.

## Blockiert

Nichts. Die Rueckfrage funktioniert und sperrt korrekt. Sie ist nur muehsamer,
als sie sein muesste.

## Naechster Schritt

Gemeinsam durchdenken, wenn das erste Objekt vollstaendig erfasst ist. Bis
dahin sammelt die Erfassung die Faelle, an denen sich zeigt, wie oft eine
Rueckfrage tatsaechlich auftritt und ob der Lieferant sie zuverlaessig
beantwortet. Ohne diese Faelle waere jede Regel geraten.

Zu klaeren ist dabei zuerst die Grundsatzfrage, nicht die Technik: soll ein
Vorschlag weiterhin bestaetigt werden muessen, oder soll das Produkt in diesem
Punkt ohne den Vermieter entscheiden. Davon haengt ab, ob ADR 0015 ergaenzt
oder ersetzt wird.
