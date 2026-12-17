---
id: 0336
titel: Ein Vormieter wird als beendetes Mietverhältnis übernommen, solange eine Abrechnung ihn brauchen kann, und sonst zugeklappt; die Grenze richtet sich nach dem Abrechnungsjahr des Hauses, und sein Auszugstag hält erst die Abrechnung auf
status: entschieden
datum: 2026-10-10
bereich: fachlogik
betrifft:
  - lib/beleg/wiedererkennung.ts
  - lib/server/wiedererkennung.ts
  - lib/server/uebernahme.ts
  - lib/server/stammdaten.ts
  - lib/server/abrechnung.ts
  - lib/server/eigene-abrechnung.ts
grundlage:
verwandt: [0213, 0223, 0288, 0297, 0318, 0335]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-10-08 (Issue #913) lagen für die Wohnung im Dachgeschoss von
Haus A zwei Verträge vor: der des Vormieters ab 15.05.2023 und der der
Nachmieter ab 01.12.2025. Dazwischen stand die Wohnung neun Tage leer; der
Vormieter zog in eine andere Wohnung desselben Hauses.

Lasse (Notiz 28): „Das Sokument sollte also automatisch als alter Mietvertrag
zugeklappt sein so dass ich nicht den prüfbildschirm mir anschaune muss.“
Stattdessen ging der Vertrag auf die Prüfseite. Der Hinweis schickte ihn auf
„Mieter ausgezogen“; das Fenster verlangte ein Auszugsdatum, das er nicht im
Kopf hatte (Notiz 29). Er trug den 01.11.2025 ein; richtig war der 21.11.2025.
Kaltmiete, Vorauszahlung und Personenzahl des Vormieters liefen danach ohne
Ende weiter.

Nach ADR 0213, Punkt 4, wird ein älterer Vertrag zugeklappt, wenn der
Nachfolger vor einem Stichtag einzog: dem 1. Januar des Vorjahres, für jedes
Haus gleich. Zog er danach ein, wird der ältere ein vollwertiges
Mietverhältnis, mit Ende am Tag vor dem Einzug des Nachfolgers. Ein Auszug
wird nach ADR 0223, Punkt 9, an derselben Grenze gemessen. Der Stichtag setzt
das Abrechnungsjahr gleich dem Kalenderjahr; Haus A rechnet von März bis
Februar, Haus D von August bis Juli.

Lasse hat am 2026-10-09 entschieden (Frage H): Der Vormieter wird als
beendetes Mietverhältnis übernommen, „aber wenn er nicht mehr in den
abrcehnungszeitraum gehört dann kann er zugeklappt sein und muss nicht geprüft
werden“; der Einzug des Nachmieters ist ein Hinweis, nicht vorbelegt. Am
2026-10-10 dazu (Fragen 7, 8, 9 und 19 der Runde zu Bündel B): Die Grenze
richtet sich nach dem Abrechnungsjahr des Hauses, das in der Einrichtung aber
oft erst mit den alten Abrechnungen bekannt wird; und „das Auszugsdatum sollte
aber das onboarding nicht blockieren nur die erstellung der BKA falls es in
einem relevanten Zeitraum vermutet wird“.

## Entscheidung

**1. Die Grenze ist der Beginn des letzten abgelaufenen Abrechnungsjahres des
Hauses.** Bei einem Haus, das nach Kalenderjahr abrechnet, ist das wie bisher
der 1. Januar des Vorjahres. Kennt die Software das Abrechnungsjahr des Hauses
noch nicht, weil es nur auf der Vorgabe steht (ADR 0335), gilt die früheste
Grenze, die ein Abrechnungsjahr haben kann: zwei Jahre vor heute. Gemessen
wird wie bisher der Wechsel, also der Einzug des Nachfolgers oder der Tag nach
dem Auszug.

**2. Liegt der Wechsel vor der Grenze, wird der ältere Vertrag zugeklappt**,
wie der frühere Vertrag in ADR 0213, Punkt 4: kein Mietverhältnis, nicht zu
prüfen, nichts zu bestätigen.

**3. Liegt er an der Grenze oder danach, wird der Vormieter als beendetes
Mietverhältnis übernommen, ohne Prüfseite und ohne Pflichtangabe.** Eine
Prüfseite braucht er nicht deshalb, weil ein Nachfolger sein Ende bestimmt;
das ändert ADR 0213, Punkt 5, und ADR 0297 („eine Zusammenlegung, die ein
Vertragsende verschiebt“) für diesen Fall. Voraussetzung ist, dass die Wohnung
über die Lage sicher erkannt ist; ein ungefährer Vorschlag geht den Weg wie
bisher. Unsicher gelesene Felder des Vertrags werden gefragt wie bei jedem
Vertrag.

**4. Der Auszugstag wird nie aus dem Einzug des Nachfolgers abgeleitet.**
Zwischen beiden kann Leerstand liegen. Das ändert ADR 0213, Punkt 4, wo das
Ende auf den Tag vor dem Beginn des neueren gesetzt wurde. Der Auszugstag
kommt, in dieser Reihenfolge:

1. aus dem Vertrag, wenn er ein Ende nennt, das vor dem Einzug des
   Nachfolgers liegt;
2. aus einer eigenen Abrechnung des Vormieters für diese Wohnung, als letzter
   Tag ihrer Nutzung;
3. vom Vermieter.

Solange keine dieser Quellen ihn kennt, ist das Ende vorläufig: spätestens
der Tag vor dem Einzug des Nachfolgers, ohne Nachfolger spätestens der Tag
der Übernahme. Ein vorläufiges Ende ist als solches gekennzeichnet, und eine
spätere Quelle ersetzt es.

**5. Ein vorläufiges Ende hält erst die Abrechnung an.** Berührt die Mietzeit
eines Mietverhältnisses mit vorläufigem Ende den Abrechnungszeitraum, hält
die Abrechnung an und fragt nach dem Auszugstag, nach dem Muster aus
ADR 0288. Daneben steht der Einzug des Nachfolgers als Hinweis, mit dem Satz,
dass die Wohnung dazwischen leer gestanden haben kann. Das Feld ist nie
vorausgefüllt. Die Einrichtung hält deshalb nirgends an; das gilt auch für
„Mieter ausgezogen“: ein Auszugsdatum ist dort keine Pflicht mehr, ohne Datum
gilt Punkt 4.

**6. Mit dem Ende eines Mietverhältnisses enden seine offenen Stufen**
(Kaltmiete, Vorauszahlung, Personenzahl), auf jedem Weg, auch über „Mieter
ausgezogen“, und auch, wenn ein vorläufiges Ende später ersetzt wird. Bisher
galt das nur für ein schon vorhandenes älteres Mietverhältnis (ADR 0213,
Punkt 4).

**7. Der Hinweis „Gilt dieser Vertrag nicht mehr, nutzen Sie ‚Mieter
ausgezogen‘.“ erscheint nicht, wenn der Vertrag eine Wohnung meint, in der
ein Nachfolger bekannt ist.** Den Fall erledigt dann Punkt 3. Der Satz selbst
bleibt unverändert und gilt in allen anderen Fällen.

## Begründung

Ob ein Vormieter gebraucht wird, hängt am Abrechnungsjahr seines Hauses, und
das kennt die Abrechnung sicher, die Einrichtung oft noch nicht: die alten
Abrechnungen kommen in der Regel nach den Verträgen. Die Grenze von zwei
Jahren klappt deshalb nur zu, was keine Abrechnung mehr brauchen kann, gleich
wie das Haus abrechnet. Was dazwischen liegt, wird übernommen und von der
Abrechnung entschieden, die das Jahr kennt.

Zwölf Monate (Lasses erster Vorschlag zu Frage 7) wären zu kurz: Ein
Vormieter in Haus D, der am 15.09.2025 auszog, läge am 10.10.2026 mehr als
zwölf Monate zurück und wäre zugeklappt, obwohl die Abrechnung 2025/26 ihn
braucht.

Der Auszugstag hält die Einrichtung nicht auf, weil er dort nichts trägt: er
wird erst gebraucht, wenn eine Abrechnung den Zeitraum des Vormieters
abrechnet. Ein vorläufiges Ende hält den Platz frei und verhindert, dass sich
der Vormieter mit dem Nachfolger überschneidet. Abgeleitet wird der Tag nicht,
weil der Tag vor dem Einzug den Leerstand dem Vormieter zuschlüge.

Eine Prüfseite, die nur wegen der Zusammenlegung erscheint, ließ den
Vermieter einen Vertrag ansehen, dessen Werte er nicht anzweifelte. Sicher
erkannte Wohnung und klar gelesene Felder sind fertig (AGENTS.md, Regel 9).

## Verworfene Alternativen

**Den 1. Januar des Vorjahres behalten.** Bei Haus A und Haus D läge die
Grenze zwei beziehungsweise sieben Monate neben dem Abrechnungsjahr; ein
Vormieter würde zugeklappt, den die Abrechnung braucht, oder übernommen, den
sie nicht braucht.

**Zwölf Monate vor heute als Grenze, solange das Abrechnungsjahr unbekannt
ist.** Siehe Begründung: zu kurz für ein Haus, das im Sommer abrechnet.

**Mit dem Zuklappen warten, bis das Abrechnungsjahr bekannt ist.** Dann
bliebe jeder ältere Vertrag offen, bis die Abrechnungen hochgeladen sind, auch
einer von 2015.

**Das Ende auf den Tag vor dem Einzug des Nachfolgers setzen**, wie ADR 0213,
Punkt 4, und den Vermieter berichtigen lassen. Im Lauf hat er genau das nicht
getan; der Testfall verbietet es (Ablauf 11: „Auszug aus dem Einzug des
Nachmieters abgeleitet“).

**Das Auszugsdatum in der Einrichtung als Pflicht behalten.** Lasse zu
Frage 8: es soll die Einrichtung nicht aufhalten.

## Folgen

- Das Mietverhältnis braucht eine Kennzeichnung, dass sein Ende vorläufig
  ist. Die Abweisung überlappender Mietverhältnisse bleibt, weil ein
  vorläufiges Ende immer vor dem Nachfolger liegt.
- Die Grenze braucht das Haus und die Herkunft seines Abrechnungsjahres
  (ADR 0335); sie ist keine reine Funktion von heute mehr.
- Das Fenster „Mieter ausgezogen“ verliert die Pflicht und bekommt den
  Hinweis auf den Einzug des Nachfolgers; die Abrechnung bekommt die Frage
  nach dem Auszugstag. Das ist Aufgabe der Oberfläche; neue Sätze sind
  Platzhalter, ihr Wortlaut ist offen.
- Bestehende Mietverhältnisse werden nicht nachträglich geändert.
- 2026-10-15: Punkt 2 setzt die Software jetzt selbst um (Issue #913,
  Nachprüfung durch Nico). Bis hierher wusste der Vorschlag, dass ein Vertrag
  vor der Grenze liegt, abgelegt wurde er aber erst, wenn der Vermieter ihn
  öffnete. Nach dem Lesen und nach jeder Übernahme eines Vertrags legt der
  Server jeden offenen Vertrag ab, dessen Wohnung über die Lage sicher erkannt
  ist und dessen Nachfolger vor der Grenze einzog
  (`lib/server/vormieter-ablegen.ts`). Ausgenommen sind ein Vertrag mit
  beantworteter Rückfrage und ein zurückgeholter. Das Archiv nennt dann die
  Software (`vormieter_vor_grenze`, Migration 0130
  `beleg.frueherer_vertrag_selbst_am`).
- 2026-10-15: Der Hinweis auf den Einzug des Nachfolgers im Fenster „Mieter
  ausgezogen“ (dritte Folge oben) wird nicht gebaut (Lasse, 2026-10-15). Mit
  bekanntem Nachfolger braucht es das Fenster nach Punkt 3 nicht mehr; den
  Einzug als Hinweis zeigt die Abrechnung bei der Frage nach dem Auszugstag
  (Punkt 5).
- 2026-10-16: Wo die Software einen Vertrag vor der Grenze nicht selbst
  ablegt (die Wohnung kam nicht über die Lage), bricht die Übernahme nicht
  mehr mit `frueherer_vertrag` ab, und es öffnet sich keine Prüfseite. Die
  Kurzabfrage fragt: „Ist das ein früherer Vertrag dieser Einheit?“
  (`rueckfrage_frueher`, Wortlaut Platzhalter, Kennung
  `frueherer_vertrag_frage`). Auf Ja legt der Server ihn als früheren
  Vertrag ab wie auf der Prüfseite, auf Nein kommt die Prüfseite (Lasse,
  Nachprüfung #913, #1150). Ist schon nach derselben Wohnung gefragt
  (ADR 0351), deckt deren Ja den Fall, und diese Frage kommt nicht.

## Offene Punkte

- 2026-10-10: Die Abrechnungsfrist, auf der die Grenze beruht, ist eine
  Rechtsfrage und ungeprüft, wie schon in ADR 0213.
