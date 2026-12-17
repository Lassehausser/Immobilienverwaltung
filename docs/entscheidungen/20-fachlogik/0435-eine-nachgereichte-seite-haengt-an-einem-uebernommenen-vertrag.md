---
id: 0435
titel: Zwei Dokumente derselben Station werden von Hand verbunden, auch wenn eines davon ein übernommener Mietvertrag ist; gelesen wird dann nur die nachgereichte Seite, und was sie ergänzt, wird nach Prüfung eingetragen, ohne Übernommenes anzufassen
status: ersetzt
datum: 2026-10-28
bereich: fachlogik
betrifft:
  - lib/server/zusammenfuegen.ts
  - lib/server/nachtrag.ts
  - app/api/belege/[id]/verbinden/route.ts
  - app/api/belege/[id]/nachtrag/route.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0068, 0088, 0191, 0218, 0278, 0329]
ersetzt: 0302
geprueft: entfaellt
---

## Kontext

ADR 0302 erlaubt, zwei Dokumente derselben Station von Hand zu verbinden,
aber nur, wenn keines geprüft oder übernommen ist (Punkt 2). Issue #1379
(Nico, 2026-10-27): Der Vermieter hat einen Mietvertrag übernommen und merkt
danach, dass eine Seite fehlte. Er lädt sie nach, und der Dialog sagt „Es gibt
kein weiteres ungeprüftes Dokument“, obwohl der Vertrag daliegt.

Am Code (`main` 862eb838) zeigt sich zweierlei. Erstens gibt es „geprüft,
aber nicht übernommen“ nicht: Jede Stelle, die `vom_nutzer_geprueft` setzt,
ist zugleich die Übernahme. Zweitens lässt sich eine Vertragsübernahme nicht
zurücknehmen. Sie hat ein Mietverhältnis mit Mietern, Stufen und Sachen
angelegt, an dem später Zahlungen hängen (ADR 0191). Und es gibt keinen Weg,
einem bestehenden Mietverhältnis einzelne Angaben hinzuzufügen;
`ersetzeMietverhaeltnisse` ersetzt alles.

Lasse am 2026-10-28, nach drei Wegen zur Wahl: die nachgereichte Seite an
den übernommenen Vertrag hängen, nur sie lesen und zeigen, was sie ergänzt
(„a+“). „Die ganzen Infos aus den alten Dokumenten bleiben.“

## Entscheidung

Die Punkte 1, 3, 4, 5 und 6 gelten wie in ADR 0302. Punkt 2 ist neu, die
Punkte 7 bis 10 kommen dazu.

1. **Verbunden werden zwei Dokumente derselben Station.** Gleich ist die
   Station, wenn beide im selben Schritt hochgeladen sind; Dokumente ohne
   Schritt gelten als eine Station. Beide liegen beim selben Haus oder beide
   im Eingang. Hängt ein Dokument aus dem Eingang an einem übernommenen
   Vertrag, kommt es zu dessen Haus.
2. **Höchstens eines ist übernommen, und nur ein Mietvertrag mit
   Mietverhältnis.** Das übernommene ist immer der Kopf, gleich an welchem
   der beiden verbunden wird. Das andere ist ungeprüft und trägt keine
   Angabe des Vermieters: keinen Entwurf, keine Notiz, keine
   Zahlungsangabe, keine Antwort auf einen Hinweis, keinen Namen von Hand
   und keine bestätigte Art. Am Kopf des hinteren gingen sie verloren, weil
   er danach ein angehängtes Blatt ist. Jedes andere geprüfte Dokument, etwa
   eine bestätigte Rechnung, wird wie bisher abgewiesen; dort gibt es die
   Rücknahme der Bestätigung.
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
   Fassung der Gewichte.
7. **Am übernommenen Kopf wird nur die nachgereichte Seite gelesen.** Die
   Blätter des Vertrags behalten ihre Lesungen; die vereinigte Lesung des
   Dokuments entsteht neu aus allen, ohne Modell. Die nachgereichten Blätter
   tragen danach den Anschlussgrund `nachgereicht`.
8. **Was die nachgereichte Seite enthält, steht als Nachtrag da.** Es zählt
   nur, was seine Fundstelle auf einem nachgereichten Blatt hat. Zwei Arten:
   - **Ergänzung:** Am Mietverhältnis fehlt der Wert, die Seite trägt ihn.
     Das sind die Kaution (am Mietverhältnis 0) und die Vorauszahlung für
     Betriebs- oder Heizkosten (keine Stufe, oder in der ersten Stufe 0).
     Sie steht mit „prüfen“ da.
   - **Abweichung:** Am Mietverhältnis steht ein anderer Wert als auf der
     Seite. Das sind Kaltmiete, Mietbeginn, Mietende, Kaution und die beiden
     Vorauszahlungen. Sie steht als Hinweis mit beiden Werten da und ändert
     nichts.
9. **Eingetragen wird nur, was der Vermieter übernimmt, und nur in eine
   Lücke.** Der Server bildet den Nachtrag beim Übernehmen neu und trägt
   jede gewählte Ergänzung nur ein, wo der Wert noch fehlt. Ein Wert, den es
   inzwischen gibt, bleibt. Danach ist der Nachtrag erledigt, auch wenn
   nichts übernommen wurde; die Blätter tragen dann den Anschlussgrund
   `nachgetragen`.
10. **Rücknahme der Übernahme gibt es weiter nicht.** Eine nachgereichte
    Seite ändert nie, was übernommen ist.

Punkt 8 im Einzelnen (welche Felder Ergänzung, welche Abweichung) und die
Anschlussgründe in Punkt 7 und 9 hat Claude festgelegt, zur Bestätigung.

## Begründung

**Warum der Kopf übernommen bleibt.** Am Kopf hängt das Mietverhältnis
(`mietverhaeltnis.beleg_id`). Ein übernommener Vertrag, der durch die
Seitenzahl nach hinten rückte, nähme seine Übernahme mit an ein Blatt, das
kein Dokument mehr ist.

**Warum nur Lücken gefüllt werden.** Lasse: Was aus den alten Dokumenten
übernommen ist, bleibt. Eine nachgereichte Seite kann einen Wert ergänzen, den
der Vertrag ohne sie nicht hatte. Steht dort ein anderer Wert, ist das ein
Widerspruch, den der Vermieter sehen soll. Auflösen kann ihn nur er, über die
Maske des Mietverhältnisses.

**Warum nur Kaution und Vorauszahlungen als Ergänzung.** Sie fehlen am
häufigsten, wenn eine Seite fehlt: Beide stehen in den Vordrucken oft auf
einer eigenen Seite (§ 3, § 20). Kaltmiete und Mietbeginn sind Pflicht beim
Übernehmen, also nie eine Lücke. Mietende, Mieter und Sachen verändern
Zeiträume und Personen; das ist mehr als eine Lücke und bleibt der Maske.

**Warum die vereinigte Lesung neu entsteht.** Ohne sie zeigte die Seite des
Dokuments die Lesung ohne die neue Seite. Neu gelesen wird dabei nur, was mit
einem anderen Fragebogen gelesen war, also höchstens die nachgereichte Seite.

**Warum der Nachtrag danach erledigt ist.** Sonst stünde er nach jedem
Übernehmen wieder da, und ein Nachtrag ohne Ergänzung hätte kein Ende.
Vermerkt wird das am Anschlussgrund und nicht als geprüftes Blatt: Ein
geprüftes Blatt braucht nach Migration 0047 je nach Art einen Bruttobetrag,
und den hat eine Vertragsseite nicht.

## Verworfene Alternativen

**Die Übernahme zurücknehmen und neu prüfen (Weg b).** Lasse am 2026-10-28:
nein. Es entfernte das Mietverhältnis samt Mietern, Stufen und Vermerken, und
an einem Mietverhältnis mit Zahlungen geht es nicht (ADR 0191).

**Bei der Sperre bleiben und nur den Satz im Dialog berichtigen (Weg c).**
Bleibt als Anzeige richtig, löst aber den Fall nicht.

**Anheften ohne Lesen (Weg a).** Der Vermieter müsste die Seite selbst
durchsehen und jeden Wert von Hand nachtragen.

**Die nachgereichte Seite mit dem ganzen Vertrag neu lesen.** Kostet das
Lesen aller Seiten und änderte Werte, die übernommen sind.

## Folgen

- 2026-10-28: Die Oberfläche bietet „Mit anderem Dokument zusammenfügen“
  auch an einem übernommenen Mietvertrag an, und die Auswahl nennt
  übernommene Verträge. Danach zeigt die Dokumentseite den Nachtrag
  (`GET /api/belege/[id]/nachtrag`) mit „Übernehmen“. Das ist Nicos Hälfte
  (#1379).
- 2026-10-28: Wird beim Verbinden die vereinigte Lesung eines übernommenen
  Vertrags neu gebildet, zeigt `feldabgleich.extraktion_id` danach auf keine
  Lesung mehr (`on delete set null`, Migration 0055). Der Feldabgleich selbst
  bleibt.

## Offene Punkte

- [ ] Weitere Mieter, Sachen und das Mietende als Ergänzung, wenn sich im
      Betrieb zeigt, dass nachgereichte Seiten sie tragen.
