---
id: 0302
titel: Zwei Dokumente derselben Station werden von Hand verbunden; die festen Grenzen sind dabei ein Hinweis und keine Sperre
status: ersetzt
datum: 2026-10-06
bereich: fachlogik
betrifft:
  - lib/server/zusammenfuegen.ts
  - app/api/belege/[id]/verbinden/route.ts
  - lib/server/protokoll.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0068, 0088, 0218, 0278]
ersetzt:
geprueft: entfaellt
---

## Kontext

Seit ADR 0278 fügt die Software einen gemeinsam hochgeladenen Stapel mit
Regeln und Sprachmodell zu Dokumenten zusammen. Einige Grenzen gelten dabei
unbedingt: eine andere Wohnung, ein anderes Haus, ein Erhöhungsschreiben neben
dem Vertrag, eine andere Rechnungsnummer, dieselbe Seitenzahl zweimal, ein
anderes Abrechnungsjahr.

Schneidet die Software falsch, kann der Vermieter das nicht beheben. Es gibt
nur das Aufteilen von Hand (ADR 0218), kein Gegenstück. Aufgefallen ist das in
der Durchsicht der Einreichung zu #652: Ein sechsseitiger Vertrag, dessen
dritte Seite für sich als Mieterhöhung gelesen wird, wäre in zwei Dokumente
zerfallen (Issue #682).

Lasse hat am 2026-10-06 entschieden: Verbunden wird nur innerhalb derselben
Station, und danach wird sofort neu gelesen.

## Entscheidung

1. **Verbunden werden zwei Dokumente derselben Station.** Gleich ist die
   Station, wenn beide im selben Schritt hochgeladen sind; Dokumente ohne
   Schritt gelten als eine Station. Beide liegen beim selben Haus oder beide
   im Eingang.
2. **Keines ist geprüft oder übernommen.** Das hintere trägt keine Angabe des
   Vermieters: keinen Entwurf, keine Notiz, keine Zahlungsangabe, keine
   Antwort auf einen Hinweis, keinen Namen von Hand und keine bestätigte Art.
   Am Kopf des hinteren gingen sie verloren, weil er danach ein angehängtes
   Blatt ist.
3. **Kopf bleibt das Dokument, an dem verbunden wird.** Die übrigen Blätter
   beider Dokumente folgen ihm nach der gedruckten Seitenzahl; ohne
   Seitenzahl in ihrer bisherigen Reihenfolge, das vordere Dokument zuerst.
4. **Die festen Grenzen sperren nicht.** Spricht eine von ihnen gegen die
   Verbindung, wird trotzdem verbunden, und die Antwort nennt sie als
   Hinweis, etwa: „Dieses Blatt nennt eine andere Wohnung.“
5. **Das Ergebnis ist ein zusammengefügtes Dokument** (ADR 0278): Es trägt den
   Vermerk und wird von keinem späteren Zusammenfügen mehr angefasst. Was mit
   einem anderen Fragebogen gelesen ist als dem des Kopfes, wird neu gelesen,
   sofort und nach denselben Regeln wie dort (ADR 0278, Entscheidung 9).
6. **Jede Verbindung wird festgehalten**, im Protokoll (ADR 0068), mit den
   Signalen und harten Grenzen an jeder Stelle des neuen Dokuments und der
   Fassung der Gewichte. Damit lässt sich im Betrieb sehen, wo Regeln und
   Modell danebenlagen.

## Begründung

**Warum nur innerhalb einer Station.** Dort entsteht ein falscher Schnitt:
das Zusammenfügen arbeitet je Station. Zwei Dokumente aus verschiedenen
Schritten hat die Software nie für eines gehalten, und sie zu verbinden wäre
eine andere Frage, nämlich ob der Vermieter im falschen Schritt hochgeladen
hat.

**Warum dasselbe Haus.** Die Datei eines Blattes liegt unter dem Haus ihres
Dokuments. Zwei Häuser zu verbinden hieße, Dateien umzuziehen, und ein
Dokument, dessen Blätter zwei Häusern gehören, ist kein Fall eines falschen
Schnitts, sondern einer falschen Zuordnung, und die hat ihren eigenen Weg.

**Warum der Kopf bleibt.** Am Kopf steht alles, was der Vermieter am Dokument
schon getan hat. Ein Kopf, der durch die Seitenzahl nach hinten rückt, nähme
es mit an eine Stelle, an der es niemand mehr sieht.

**Warum die Grenzen nur ein Hinweis sind.** Sie gelten unbedingt, wenn die
Software allein entscheidet: lieber zwei Dokumente zu viel als eines, das
zwei Wohnungen vermischt. Verbindet der Vermieter, weiß er etwas, das die
Regel nicht weiß, und genau dafür gibt es diesen Weg. Ein Hinweis sagt ihm,
worauf er sich einlässt.

**Warum sofort neu lesen.** Ohne Neulesen passen die gelesenen Werte nicht zum
Ganzen, und die Seite nach dem Verbinden zeigte die Lesung eines Teils.
Lasse am 2026-10-06.

## Verworfene Alternativen

**Neu lesen erst auf Knopfdruck.** Bis dahin stünde ein Dokument da, dessen
Werte zu einem Teil gehören.

**Beliebige ungeprüfte Dokumente verbinden.** Siehe Begründung.

**Die festen Grenzen auch hier unbedingt gelten lassen.** Dann bliebe genau
der Fall aus #682 unbehebbar, sobald eine Regel falsch anschlägt.

## Folgen

- Die Oberfläche braucht auf der Dokumentseite „Mit anderem Dokument
  zusammenfügen“ mit der Auswahl der Dokumente derselben Station, und danach
  das Lesen wie nach dem Zusammenfügen einer Station. Das ist Nicos Hälfte.

## Offene Punkte

- Das Aufteilen von Hand (ADR 0218) hält die Signale an der Schnittstelle noch
  nicht fest. Erst mit beidem zeigt das Protokoll jede Korrektur des
  Vermieters an den Regeln.
