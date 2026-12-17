---
id: 0378
titel: Die Marke bei einem schweren Befund heißt „prüfen“, rot, und nicht mehr „bitte kurz prüfen“
status: entschieden
datum: 2026-10-15
bereich: oberflaeche
betrifft:
  - components/blattpruefer.tsx
grundlage: []
verwandt: [0165, 0251, 0307, 0334]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0165 hat festgelegt, dass die Marke an einer Angabe mit schwerem Befund
der Gegenrechnung „bitte kurz prüfen“ heißt. Ein leichter Hinweis an
derselben Stelle zeigt seit ADR 0251 „prüfen“, gelb.

ADR 0334 hat am 2026-10-10 in Punkt 4 die Satzregeln für alles festgelegt,
was der Vermieter liest: kein „Bitte“. Die Marke aus ADR 0165 verstieß
dagegen, und sie war eine zweite Fassung desselben Worts: zwei Marken für
denselben Auftrag, die sich nur im Höflichkeitsgrad unterschieden.

Bei der Nachprüfung vom 2026-10-15 ist das auf dem Prüfbildschirm der
Verträge aufgefallen. Der Code ist mit PR #1156 schon umgestellt; diese
Entscheidung hält fest, was dort gilt, damit ADR 0165 nicht weiter das
Gegenteil sagt.

## Entscheidung

**Die Marke bei einem schweren Befund heißt „prüfen“, in Rot.** Es ist
dasselbe Wort wie beim leichten Hinweis. Den schweren Fall unterscheidet die
Farbe, nicht ein zweiter Wortlaut.

Der Rest von ADR 0165 gilt unverändert. Ob die Überschrift „Was Sie kurz
prüfen sollten“ der Befundliste bleibt, entscheidet diese ADR nicht: sie
trägt kein „Bitte“ und verstößt nicht gegen ADR 0334.

## Begründung

**Ein Auftrag, ein Wort.** Der Vermieter soll an beiden Stellen dasselbe tun:
die Angabe ansehen und bestätigen oder berichtigen. Zwei Wortlaute für
dieselbe Handlung lassen ihn fragen, ob „bitte kurz prüfen“ etwas anderes
verlangt als „prüfen“. Das ist die Regel aus ADR 0145, ein Wort je Sache.

**Die Farbe trägt die Dringlichkeit schon.** Rot steht im Prüfbildschirm für
das, was nicht stimmen kann; gelb für das, was unsicher ist (ADR 0251,
Regel 4). Ein „Bitte“ fügt dem nichts hinzu, es macht die Marke nur länger.

## Verworfene Alternativen

**„bitte kurz prüfen“ behalten und ADR 0334 hier eine Ausnahme machen
lassen.** Eine Ausnahme an der Stelle, an der der Vermieter am häufigsten
liest, hätte die Satzregel dort außer Kraft gesetzt, wo sie am meisten zählt.

**Ein eigenes Wort für den schweren Fall, etwa „stimmt das?“.** Ein zweites
Wort wäre wieder eine zweite Marke für denselben Auftrag. Die Frage gehört in
den Hinweis hinter dem Info-Knopf, nicht in die Marke.

## Folgen

- `components/blattpruefer.tsx`: die Marke beim schweren Befund ist
  `{ art: "fehler", text: "prüfen" }`, seit PR #1156.
- `docs/oberflaeche/onboarding-texte.md` nennt die Marke an beiden Stellen
  mit dem neuen Wortlaut.

## Offene Punkte

- Keine.
