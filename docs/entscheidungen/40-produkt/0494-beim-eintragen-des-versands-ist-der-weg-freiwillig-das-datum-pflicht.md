---
id: 0494
titel: Beim Eintragen des Versands einer Abrechnung ist der Weg freiwillig und das Datum Pflicht; ohne Weg gilt die Fassung mit dem Datum als verschickt
status: entschieden
datum: 2026-11-11
bereich: produkt
betrifft:
  - supabase/migrations/0159_versandweg_freiwillig.sql
  - lib/server/ausgang.ts
  - lib/vertrag.ts
  - tests/ausgang.test.ts
grundlage:
  - "§ 556 Abs. 3 BGB"
verwandt: [0243, 0246, 0387]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1571. Im Abschluss der Abrechnung kann „Senden“ seit #1569 das
Teilen-Fenster des Geräts öffnen, also auch WhatsApp oder Nachrichten. Den
Versand danach eintragen konnte der Vermieter nur als Post, E-Mail oder
persönlich, und der Weg war Pflicht. Wer per Nachricht schickt, muss einen
falschen Weg wählen oder den Versand offen lassen; dann fragt die nächste
Fassung, ob die vorige schon verschickt ist. Nico am 2026-11-05: „wieso ist
das wie pflicht? Wofür nutzen wir das“.

Am Code nachgesehen: das **Datum** wird gebraucht, für die Zeile „verschickt
am …“, für die zuletzt verschickte Fassung, die eine berichtigte als ersetzt
nennt (ADR 0243), und für die Frage, ob eine freigegebene Fassung schon
hinausging. Der **Weg** wird nur angezeigt; gerechnet oder entschieden wird
damit nichts. Die Datenbank verlangte aber Datum und Weg zusammen (Regel
`ausgangsfassung_versand_vollstaendig`, Migration 0072), und ADR 0246 sagt in
ihrer Entscheidung, der Vermieter „trägt Datum und Weg ein“.

Lasse am 2026-11-11 („ja“): der Weg wird freiwillig, das Datum bleibt
Pflicht. Ein vierter Weg „per Nachricht“ kommt vorerst nicht. Die
Serverhälfte samt Migration kommt in Strang B, Einreichung B5, die Anzeige
baut Nico.

## Entscheidung

1. **Das Datum ist Pflicht, der Weg freiwillig.** Ohne Datum nimmt der
   Server den Versand nicht an. Kommt ein Weg mit, muss er einer der
   bekannten sein (Post, E-Mail, persönlich); fehlt er, gilt die Fassung mit
   dem Datum als verschickt, und der Weg bleibt leer.

2. **Die Datenbank hält dasselbe.** Ein Weg steht nur mit einem Datum, ein
   Datum auch ohne Weg. Alles andere an der Regel aus Migration 0072 bleibt:
   eine versendete Fassung hat ein Datum, und nur eine versendete oder
   ersetzte trägt eines.

3. **Kein vierter Weg.** „Per Nachricht“ kommt nicht dazu. Damit bleibt
   auch die Frage unberührt, ob eine Abrechnung per Messenger als zugegangen
   gilt und wie der Zugang zu beweisen wäre.

## Begründung

Eine Pflichtangabe, die nichts entscheidet, zwingt zu einer falschen Angabe,
sobald der wahre Weg nicht in der Liste steht. Eine falsche Angabe „per
Post“ ist schlimmer als keine: im Streit über den Zugang läse sie sich wie
ein Beleg. Das Datum dagegen trägt die Frist nach § 556 Abs. 3 BGB und die
Reihe der Fassungen; ohne es weiß die Software nicht, welche Fassung der
Mieter hat.

Die Regel in der Datenbank gelockert statt entfernt, weil sie das Datum
weiter schützt: eine versendete Fassung ohne Datum bleibt unmöglich, auch an
einem Weg vorbei, der nicht über den Server geht.

## Verworfene Alternativen

**Ein vierter Weg „per Nachricht“.** Der Vorschlag im Issue. Von Lasse am
2026-11-11 zurückgestellt. Er hätte die Rechtsfrage zum Zugang per Messenger
mitgebracht, und mit freiwilligem Weg ist er nicht nötig, damit der Versand
eingetragen werden kann.

**Den Weg ganz streichen.** Wer per Post oder persönlich verschickt, will es
festhalten, und die Anzeige „per Post“ hinter dem Datum gibt es schon.

## Folgen

- 2026-11-11: Ersetzt ADR 0246 in dem Satz, der Vermieter trage „Datum und
  Weg“ ein: er trägt das Datum ein und, wenn er will, den Weg. ADR 0246
  bleibt sonst `entschieden`.
- 2026-11-11: Die Entscheidung kommt als eigene Einreichung vor dem Code;
  die Migration 0159, die die Regel lockert, kommt mit dem Code.
- 2026-11-11: Die Anzeige baut Nico: kein Pflichtzeichen am Weg, ohne Weg
  absendbar, die leere Wahl als `null`.
- 2026-11-12: Gebaut. Migration 0159 lockert die Regel
  `ausgangsfassung_versand_vollstaendig`; `traegeVersandEin` nimmt den Weg
  `null` oder ohne das Feld an und weist einen unbekannten Weg weiter ab;
  `Versandeingabe.versandweg` ist `Versandweg | null`. Getestet in
  `tests/ausgang.test.ts`, nur in der CI.

## Offene Punkte

- 2026-11-11: **Zugang per Messenger** (§ 556 Abs. 3 BGB): ob eine Abrechnung
  per WhatsApp oder Nachricht als zugegangen gilt und wie der Zugang zu
  beweisen wäre. Rechtsfrage, ungeprüft; hier nicht gebraucht, weil kein Weg
  „per Nachricht“ dazukommt.
