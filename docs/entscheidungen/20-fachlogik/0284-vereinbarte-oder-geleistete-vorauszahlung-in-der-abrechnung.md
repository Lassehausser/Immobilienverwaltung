---
id: 0284
titel: Ob die Abrechnung die vereinbarte oder die geleistete Vorauszahlung abzieht, ist nicht entschieden
status: ersetzt
datum: 2026-10-05
bereich: fachlogik
betrifft:
  - lib/abrechnung/abrechnung.ts
  - lib/server/pruefung.ts
  - lib/zahlungen.ts
grundlage:
  - "§ 556 Abs. 3 BGB"
  - "BGH, 18.05.2011, VIII ZR 240/10"
  - "BGH, 23.09.2009, VIII ZA 2/08"
  - "BGH, 16.06.2010, VIII ZR 258/09"
  - "BGH, 30.03.2011, VIII ZR 133/10"
  - "LG Aachen, 10.03.2016, 2 S 245/15"
verwandt: [0004, 0156, 0157, 0283]
ersetzt:
geprueft: nein
---

## Kontext

Die Abrechnung zieht je Mietverhältnis die **vereinbarte** Vorauszahlung ab,
tagesgenau über den Nutzungszeitraum (`vorauszahlungImZeitraum` im
Rechenkern). Was tatsächlich eingegangen ist, trägt der Vermieter im Schritt
„Kosten“ ein (ADR 0157). In das Ergebnis geht es nicht ein. Hat ein Mieter
2.400 € vereinbart und 2.000 € gezahlt, steht in seiner Abrechnung
„2.400 € vorausgezahlt“, und die 400 € bleiben außerhalb.

Aufgefallen bei der Durchsicht des Abrechnungsablaufs am 2026-10-04 (Issue
#644, Punkt 2). Lasse hat am 2026-10-05 eine Recherche verlangt, „auch abseits
genau dieses Falles in verwandten Gebieten“, mit Empfehlung. Sie lief am selben
Tag über Webquellen. Die Ergebnisse unten sind **nicht anwaltlich geprüft**.
Fast alles ist aus Zweitquellen gelesen (Kanzleien, Fachverlage,
Urteilsdatenbanken), im Volltext nur das Urteil des LG Aachen.

Was die Recherche ergeben hat:

1. **Die Regel ist die geleistete Vorauszahlung.** BGH, 18.05.2011,
   VIII ZR 240/10: anzusetzen ist, was der Mieter für den Zeitraum tatsächlich
   gezahlt hat. Soll statt Ist ist ein inhaltlicher Fehler.
2. **Soll statt Ist macht die Abrechnung nicht unwirksam.** BGH, 23.09.2009,
   VIII ZA 2/08 (Beschluss über Prozesskostenhilfe): Sie ist formell wirksam,
   nur der Höhe nach falsch.
3. **Nach Ablauf der Abrechnungsfrist zählt nur noch der Saldo.** BGH,
   16.06.2010, VIII ZR 258/09, und BGH, 30.03.2011, VIII ZR 133/10: Danach
   lassen sich Vorauszahlungen nicht mehr einzeln verlangen, und ein zu hoch
   angesetzter Abzug lässt sich nicht mehr zu Lasten des Mieters berichtigen.
4. **Der Rückstand kann verloren sein.** LG Aachen, 10.03.2016, 2 S 245/15
   (ebenso nach einer Zweitquelle LG Krefeld, 10.11.2010, 2 S 34/10): Wer Soll
   ansetzt, ohne das kenntlich zu machen, hat nach Ablauf der Frist keinen
   Anspruch mehr auf die nicht gezahlten Vorauszahlungen. Das ist
   Instanzrechtsprechung und keine Linie des BGH.
5. **Im Guthabenfall zahlt der Vermieter womöglich Geld aus, das nie kam.**
   Eigene Rechnung, keine Quelle: Kosten 2.100 €, vereinbart 2.400 €, gezahlt
   2.000 €. Mit Soll ergibt sich ein Guthaben von 300 €, obwohl der Mieter
   100 € nachzahlen müsste.
6. **Mit Ist steckt der Rückstand im Saldo** und ist mit der Abrechnung
   einforderbar, wenn sie rechtzeitig zugeht.

Verwandt und ebenfalls ungeprüft:

- **Teilzahlungen** gehen ohne Bestimmung des Mieters zuerst auf die
  Betriebskostenvorauszahlung, dann auf die Nettomiete (entsprechend § 366
  Abs. 2 BGB, BGH, 21.03.2018, VIII ZR 84/17).
- **Mieterwechsel:** Dass Vorauszahlungen tagesgenau zu verteilen wären, war
  nicht zu belegen. Sie werden monatlich fällig. Was für einen angebrochenen
  Monat geschuldet ist, regelt der Mietvertrag. Der Rechenkern rechnet heute
  tagesgenau, und seit dem 2026-10-05 tut der Schritt „Kosten“ dasselbe (#644,
  Punkt 1), damit beide nicht auseinanderlaufen.
- **Anpassung der Vorauszahlung** (§ 560 Abs. 4 BGB) setzt nach einer
  Zweitquelle eine inhaltlich richtige Abrechnung voraus (BGH, 15.05.2012,
  VIII ZR 245/11). Ob eine Abrechnung mit Soll sie trägt, ist offen.

## Warum offen

Nicht mehr offen. Nico hat am 2026-10-05 Kandidat B gewählt (Issue #719),
Lasse am 2026-10-06 die Einzelheiten festgelegt. Es gilt ADR 0303.

## Kandidaten

**A. Vereinbarte Vorauszahlung, wie heute.** Verworfen.

**B. Geleistete Vorauszahlung, mit Rückfrage bei fehlender Angabe.**
Gewählt, ausgeführt in ADR 0303.

**C. Wahl je Abrechnung.** Verworfen.

## Nächster Schritt

Keiner hier. Was zu tun ist, steht in ADR 0303.

## Offene Punkte

- Rückstände, die nach dem Ende des Zeitraums, aber vor dem Zugang der
  Abrechnung gezahlt werden: zählen sie als geleistet für den alten Zeitraum?
- Teilmonat beim Mieterwechsel: tagesgenau oder nach dem, was der Vertrag für
  den angebrochenen Monat festlegt?
- Muss die App auf das Risiko von Soll ausdrücklich hinweisen, damit der
  Vermieter nicht auf eine falsche Voreinstellung vertraut?
