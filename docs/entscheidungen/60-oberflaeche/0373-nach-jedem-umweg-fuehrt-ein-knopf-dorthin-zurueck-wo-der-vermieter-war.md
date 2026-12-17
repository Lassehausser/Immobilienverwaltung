---
id: 0373
titel: Was ein Ablauf verlangt, wird im Schritt selbst erfasst; wo das nicht geht, führt nach der erledigten Handlung ein Knopf genau dorthin zurück, wo der Vermieter war, im ganzen Produkt
status: entschieden
datum: 2026-10-15
bereich: oberflaeche
betrifft:
  - app/feld-fokus.ts
  - components/knopf.tsx
  - components/hinderniswege.tsx
  - lib/vertrag.ts
grundlage: []
verwandt: [0169, 0174, 0307, 0316, 0334]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Testlauf vom 2026-10-12 hat Lasse in Schritt 4 der Abrechnung erfahren,
dass das Konto für Zahlungen fehlt, ist dem Verweis gefolgt, hat das Konto
eingetragen und fand nicht zurück; er kam über die Zurück-Taste des Browsers
wieder in die Abrechnung (Issue #1041, Notiz 35). Er schrieb dazu, es sei „ein
grundsätzliches Problem im Produkt“, das „sauber geprüft werden muss“.

Nachgezählt am Code führen im Abrechnungslauf elf Anlässe auf andere Seiten,
und keiner trägt einen Rückweg. Es gibt drei Mechanismen nebeneinander, jeder
für einen Fall: `?zurueck=abschluss` mit einem einzigen Ziel in der
Einrichtung (ADR 0174), der neue Tab für Verweise aus der Einrichtung heraus
(PR #925, Issue #906), und die Hindernisse, die im Schritt selbst gelöst
werden. ADR 0307 verlangt für jede Meldung der Stufe 1 einen Weg; von einem
Weg zurück sagt sie nichts.

Lasse hat am 2026-10-13 entschieden (Frage 26): „Rückweg grundsätzlich: Was
verlangt wird, wird im Schritt selbst erfasst, und wo das nicht geht, gibt es
einen Knopf ‚Zurück zur Abrechnung, Schritt X‘. Gilt fürs ganze Produkt, also
eine neue ADR.“ Am 2026-10-15 (Fragen 11 und 12): ein Dokument nur ansehen geht
weiter in einem neuen Tab; die Entscheidung, die Bestandsaufnahme aller Umwege
in allen Bereichen und eine maschinelle Prüfung kommen in dieser Runde.

## Entscheidung

**Was ein Ablauf vom Vermieter verlangt, erfasst er im Schritt selbst. Wo das
nicht geht, führt ein Verweis aus dem Ablauf auf eine andere Seite, und nach
der dort erledigten Handlung bringt ein Knopf ihn genau dorthin zurück, wo er
war: in denselben Ablauf, denselben Schritt, an denselben Punkt. Das gilt im
ganzen Produkt.**

1. **Erst im Schritt selbst.** Lässt sich eine verlangte Angabe dort
   erfassen, wo sie fehlt (ein Feld, eine Frage, ein Knopf), gibt es keinen
   Verweis. Das ist der Normalfall; die Hindernisse in Schritt 1 der
   Abrechnung sind das Muster.
2. **Sonst ein Verweis mit Rückweg.** Ein Verweis, der einen Ablauf verlässt,
   trägt sein Rückziel mit: den Pfad des Ablaufs mit Schritt und, wo es ihn
   gibt, dem Punkt. Die Zielseite zeigt nach der erledigten Handlung einen
   Knopf, der dorthin führt, beschriftet mit dem Ziel („Zurück zur
   Abrechnung“ oder ähnlich; Wortlaut nach ADR 0334). Ohne Rückziel zeigt sie
   ihre gewohnten Wege.
3. **Nur ansehen geht in einen neuen Tab.** Ein Verweis, der nur ein Dokument
   zeigt (einen Vertrag, eine Rechnung, ein Schreiben) und nichts verlangt,
   öffnet es in einem neuen Tab, wie heute aus der Einrichtung. Der Ablauf
   bleibt im alten Tab stehen.
4. **Ein Mechanismus.** Der Rückweg aus ADR 0174 (`?zurueck=abschluss`) geht
   in diesem auf. Das Rückziel ist immer ein Pfad innerhalb des Produkts; eine
   freie Adresse wird nie angenommen.
5. **Das Ziel liefert der Server, den Rückweg die Oberfläche.** Wo ein Verweis
   aus einer Meldung des Servers kommt (Hindernis, Mangel), nennt der Server
   das Ziel. Wohin es zurückgeht, weiß nur die Seite, auf der der Vermieter
   steht.
6. **Eine Liste und eine Prüfung.** Jeder Verweis, der einen Ablauf verlässt,
   steht in einer Bestandsaufnahme mit seiner Art: im Schritt erfassbar,
   Rückweg, oder nur ansehen. Eine maschinelle Prüfung hält fest, dass kein
   Verweis auf einen anderen Bereich ohne Rückziel dazukommt, außer er steht
   als Ausnahme in der Liste.

## Begründung

**Der Ablauf kennt seinen Stand, der Vermieter weiß es nicht.** Der
Abrechnungslauf öffnet sich auf dem erreichten Schritt. Wer ihn verlassen hat,
sucht ihn aber in der Navigation und öffnet im ungünstigen Fall ein anderes
Jahr. Ein Knopf, der dorthin führt, kostet nichts und nimmt die Suche weg.

**Erst im Schritt**, weil jeder Umweg einer zu viel ist. Der Rückweg ist die
zweitbeste Lösung, nicht der Normalfall.

**Nur Ansehen im neuen Tab**, weil dort nichts erledigt wird, nach dem es
zurückginge. Der alte Tab ist dann der Rückweg.

**Ein Mechanismus statt drei**, weil jeder bisher für einen Fall gebaut wurde
und keiner für den nächsten galt. Am 2026-10-12 traf es einen Fall, den keiner
kannte.

**Eine Prüfung**, weil die Regel sonst ein Versprechen bleibt: jeder neue
Verweis ist eine neue Gelegenheit, sie zu vergessen.

## Verworfene Alternativen

**Alles in einem neuen Tab öffnen.** Dann stehen nach einer Abrechnung fünf
Tabs offen, und der, in dem das Konto eingetragen wurde, weiß nichts davon,
dass die Abrechnung es braucht.

**Ein Fenster über der Seite für jede verlangte Angabe.** Für ein Feld ist das
Punkt 1; für eine ganze Seite (Mietverhältnisse, Objekt) wäre es eine zweite
Fassung derselben Seite.

**Den Rückweg in den Verlauf des Browsers legen**, also „Zurück“ empfehlen.
Das ist der Zustand, den Lasse am 2026-10-12 als Fehler erlebt hat.

## Folgen

- 2026-10-15: Die Bestandsaufnahme liegt in `docs/oberflaeche/`; die Prüfung
  als Test im Repository. Den Mechanismus und die Knöpfe baut die Oberfläche
  (Nico).
- 2026-10-15: ADR 0174 bleibt in der Sache, ihr Rückweg geht in diesen
  Mechanismus auf, sobald er gebaut ist.

- 2026-11-16: Für ein Dokument mit offener Arbeit in „Rechnungen prüfen“
  gilt statt Punkt 3 ADR 0504, Punkt 4: selber Tab, Rückziel mit Abfrage.

## Offene Punkte

- 2026-10-15: Ob ein Rückweg auch über mehrere Umwege trägt (vom Objekt weiter
  zu den Mietverhältnissen), ist nicht entschieden. Bis dahin führt der Knopf
  zum ersten Ablauf zurück.
