---
id: 0484
titel: Die Kostenart vom Blatt — eine Leistung in Überschrift oder Betreff gilt ohne „prüfen“, ein Gewerkwort und der Briefkopf machen nie etwas klar, ein bekannter Messdienst schlägt den Messdienst vor, und zusammengefasst wird nur, was eine Kostenart trägt
status: entschieden
datum: 2026-11-11
bereich: produkt
betrifft:
  - lib/belegvorbelegung.ts
  - lib/lesezustand.ts
  - lib/beleg/zuordnung.ts
  - lib/beleg/zuordnung-worte.json
  - lib/beleg/rechnung-schema.json
  - lib/beleg/zeilen.ts
  - lib/kostenart-suchwoerter.json
  - lib/meldungen.ts
grundlage:
  - "§ 7 Abs. 2 HeizkostenV"
  - "§ 2 Nr. 4 a BetrKV"
  - "§ 5 Abs. 1 CO2KostAufG"
  - "§ 1 Abs. 2 Nr. 1 BetrKV"
  - "BGH, Urteil vom 14.11.2007 – VIII ZR 19/07"
verwandt: [0015, 0214, 0363, 0475, 0476, 0478, 0482, 0486]
ersetzt:
geprueft: nein
---

## Kontext

Testlauf „Objekt anlegen“ vom 2026-11-10, zweiter Durchlauf mit
Sammel-Upload (Issues #1639, #1642, #1643 Teil D, #1513). Von 48
Kostendokumenten des Stapels gingen 2 ohne Klick durch; bei 34 der übrigen
lag es auch an der Kostenart. Von 154 vorbelegten Positionen trugen 79 keine
Kostenart und 5 eine falsche. Nachgebaut mit den echten Funktionen an den
gesicherten Lesungen des Laufs.

Die Ursachen lagen in ADR 0475, Punkt 2 und 3:

- Das Gewerk im Briefkopf wurde über dieselbe Wortliste gedeutet wie jede
  Zeile. „Sanitär | Heizung | Klima“ ergab Heizkosten, weil nur „Heizung“ ein
  Listenwort ist. Drei Positionen eines Heizungs- und Sanitärbetriebs, ein
  Kundendienst am Durchlauferhitzer und eine Duscharmatur, standen so als
  Heizkosten da. Eine Reparatur als Heizkosten geht in die
  Heizkostenabrechnung aller Mieter.
- Eine Kostenart aus der Überschrift trug immer „prüfen“, auch wo die
  Überschrift die Leistung wörtlich nannte („Wartung der Heizungsanlage“,
  „Schornsteinfegerarbeiten“). Betreff und der Satz zur Leistung unter der
  Überschrift wurden nicht gelesen oder landeten im Feld des Gewerks.
- Beim Zusammenfassen nahm eine Zeile ohne Kostenart die der anderen an, und
  Zeilen ganz ohne Kostenart galten als „alle gleich“. Aus einer
  Wasser-und-Abwasser-Rechnung wurde so eine Position Entwässerung über den
  ganzen Betrag, aus der Dienstleistungsrechnung eines Messdienstes (zehn
  Zeilen, drei Summen auf dem Blatt) eine Position ohne Kostenart über
  832,27 Euro, und an einer Elektrikerrechnung verdeckte es eine Zeile ohne
  Preis, die den Betrag der Nachbarzeile trug.
- Einzelne Wörter fehlten („Haftpfl.“, „Kundendienstmonteur“, „Kartusche
  erneuert“, die Leistungen eines Messdienstes), und ein zusammengesetztes
  Wort auf „-bescheid“ zählte nicht.

Lasse hat am 2026-11-10 entschieden: Frage 2 („eine Kostenart, die wörtlich
in Überschrift oder Betreff steht, gilt ohne ‚prüfen‘“: „ja“), die
Briefkopf-Regel mit vier Sperren („ja so aufnehmen“), „Schornsteinfeger“
steht nicht auf der Sperrliste („ja“), die Messdienst-Rechnung in drei
Positionen wie die Rechnung summiert, die Nutzerwechselgebühr trägt der
Vermieter ohne Ausnahme bei einer Vertragsklausel („ja“), und eine Zeile ohne
Preis ist keine Position. Am 2026-11-11: ein bekannter Messdienst als
Absender schlägt den Messdienst vor, als Ausnahme von Sperre 1 („ja“); die
Nutzerwechselgebühr bekommt eine eigene Kostenart (ADR 0486); die 10,71 Euro
„Verarbeitung von vorhandenen Zwischenwerten“ sind Nutzerwechselgebühr und
nicht, wie zuerst im Testfall stand, die CO2-Aufteilung; eine Rechnung, deren
Zeilen alle Instandhaltung tragen, wird eine Position.

## Entscheidung

1. **Woher die Kostenart einer Zeile kommt**, in dieser Reihenfolge:
   1. aus ihrem eigenen Wortlaut (Wortliste, ADR 0214);
   2. aus dem Abschnitt, unter dem sie auf dem Blatt steht. Ein Abschnitt
      wirkt wie eine Überschrift, nur für seine Zeilen;
   3. aus Überschrift oder Betreff des Dokuments, dazu aus dem Satz zur
      Leistung darunter. Der Fragebogen liest den Betreff als eigene Angabe,
      getrennt vom Gewerk im Briefkopf;
   4. aus den Nachbarzeilen: Nennen die Zeilen derselben Rechnung, die ein
      eigenes Wort tragen, zusammen genau eine Kostenart, bekommt eine Zeile
      ohne eigenes Wort diese, mit „prüfen“ und einem Satz, woher;
   5. aus dem Gewerk im Briefkopf, nur über die kurze Liste in Punkt 3;
   6. aus dem Absender, nur wenn er ein bekannter Messdienst ist und das
      Dokument eine Rechnung (Punkt 4).

   Weitergegeben wird nur eine Kostenart, die eine Zeile **selbst nennt**.
   Eine Kostenart, die eine Zeile nur als Ersatzteil bekommt (ADR 0476), gilt
   für diese Zeile und geht auf keine andere über. Ergeben zwei Quellen
   derselben Stufe, oder Überschrift und Nachbarzeilen, verschiedene
   Kostenarten, gibt es keinen Vorschlag; beide stehen als Kandidaten.

2. **Ohne „prüfen“** gilt, wie bisher, eine Kostenart aus dem eigenen Wortlaut
   der Zeile. Neu gilt auch eine Kostenart aus Überschrift oder Betreff ohne
   „prüfen“, wenn alles zutrifft:
   - sie nennt eine Leistung und kein Gewerkwort (Punkt 3);
   - die Wortliste ergibt genau eine Kostenart, und diese hat keine
     Rückfrage;
   - derselbe Text ist nicht zugleich als Gewerk im Briefkopf gelesen;
   - die Stelle auf dem Blatt ist so sicher gelesen, wie es für jede klare
     Angabe gilt;
   - die Zeile ist keine Nebenzeile: Anfahrt, Material, Kleinteile,
     Entsorgung, Zuschläge, Mahn- und Säumnisgebühren;
   - die Zeile hat keine eigenen Kandidaten.

   Jede andere Herkunft, also Abschnitt, Nachbarzeilen, Briefkopf, Absender
   und Ersatzteil, trägt „prüfen“ und einen Satz, woher die Kostenart kommt.

3. **Die vier Sperren.**
   1. Ein **Gewerkwort** ergibt nie eine Kostenart ohne „prüfen“, weder im
      Briefkopf noch in Überschrift oder Betreff. Steht es dort allein, ergibt
      es gar keinen Vorschlag, außer über die Liste in Sperre 2. Gewerkwörter
      sind die Handwerke und die Sammelbegriffe eines Betriebs, besonders
      Heizung, Sanitär, Klima, Elektro, Dach, Zimmerei, Glaserei, Aufzug,
      Hausmeister, Messtechnik, Wasser, Abwasser, Strom, Entsorgung und eine
      Zeile der Form „Leistungsumfang: …“. „Schornsteinfeger“ und
      „Schornsteinfegerarbeiten“ sind keine Gewerkwörter in diesem Sinn: die
      Überschrift „Schornsteinfegerarbeiten“ gilt ohne „prüfen“ (Lasse).
   2. Das **Gewerk im Briefkopf** wird über eine eigene kurze Liste gedeutet,
      nicht über die Wortliste der Zeilen: Rohrreinigung → Rohrreinigung,
      Schornsteinfeger → Schornsteinfegerarbeiten, Gebäudereinigung →
      Gebäudereinigung, Gartenpflege → Gartenpflege, Winterdienst →
      Straßenreinigung, Brennstoffhandel und Fernwärme → Heizkosten. Immer mit
      „prüfen“. Alles andere ergibt nichts. Nennt der Briefkopf mehrere
      Gewerke, gezählt an seinen Trennzeichen (Strich, Punkt, senkrechter
      Strich, Komma, Zeilenumbruch, „und“) und nicht an den Treffern der
      Wortliste, ergibt er nichts. Mehrere Leistungen desselben Gewerks
      („Rohr- und Kanal-Inspektion, Rohrreinigung“) zählen als eines.
   3. **Anfahrt, Material und Kleinteile** werden nie allein durch Überschrift
      oder Betreff klar.
   4. **Kein stilles Entscheiden zwischen zwei Kandidaten.** Steht die
      Kostenart des Kopfes unter den Kandidaten einer Zeile, ist sie mit
      „prüfen“ vorbelegt; sonst bleibt die Zeile mit ihren Kandidaten offen.

4. **Ein bekannter Messdienst als Absender.** Ist der Lieferant einer
   Rechnung ein bekannter Messdienst (eigene kurze Liste von Namen), bekommt
   jede Zeile, die nach Punkt 1 bis 5 keine Kostenart hat, den Vorschlag
   Messdienst, immer mit „prüfen“, nie klar. Das ist eine ausdrückliche
   Ausnahme von Sperre 1 und von „der Lieferant zählt nie“ (ADR 0475, Punkt
   2): gesperrt bleibt das Gewerkwort „Messtechnik“, erlaubt ist der Name des
   Messdienstes.

5. **Die Rechnung eines Messdienstes in ihren eigenen Summen.** Steht auf dem
   Blatt eine Summenzeile der Form „Summe (… umgelegt)“, schließt sie einen
   Abschnitt: die Zeilen darüber bis zur vorigen Summe gehören zu ihm. Je
   Abschnitt entsteht eine Position mit dem Betrag der Summe, die Zeilen
   stehen aufklappbar darunter. Die Kostenart je Abschnitt kommt aus seinen
   Zeilen:
   - Ablesung, Funksystem, Fernauslesung, Wärmedienst, Liegenschaftsgebühr,
     Verbrauchsinformation und die Aufteilung der CO2-Kosten sind
     **Messdienst**, umlegbar mit den Heizkosten. Ob die CO2-Aufteilung zu den
     Kosten der Berechnung und Aufteilung zählt, ist eine Rechtsfrage,
     ungeprüft und ungeklärt: ein Urteil dazu ist nicht gefunden.
   - Der Nutzerwechsel und die Verarbeitung von Zwischenwerten sind
     **Nutzerwechselgebühr** (ADR 0486), nicht umlegbar; der Vermieter trägt
     sie, auch wenn der Mietvertrag sie nennt. Rechtsfrage, ungeprüft.

6. **Zusammengefasst wird nur, was eine Kostenart trägt** (ändert ADR 0475,
   Punkt 3). Eine Rechnung wird nur dann eine Position, wenn jede ihrer
   Zeilen eine Kostenart trägt und alle dieselbe, gleich ob aus dem eigenen
   Wortlaut, aus dem Kopf, aus den Nachbarzeilen oder als Ersatzteil. Eine
   Zeile ohne Kostenart nimmt beim Zusammenfassen keine an; „eine ohne nimmt
   die der anderen“ entfällt. Nie entsteht eine zusammengefasste Position
   ohne Kostenart. Die übrigen Bedingungen aus ADR 0475, Punkt 3, bleiben.

7. **Eine Zeile ohne eigenen Preis ist keine Position** (#1643, Teil D). Der
   Fragebogen gibt einen Betrag der Zeile, in deren Preisspalte er steht.
   Trägt eine Zeile trotzdem den Betrag einer anderen, und gehen die Zeilen
   ohne sie auf, fällt sie weg und bleibt unter „Nicht übernommen“ sichtbar,
   mit dem Grund.

8. **Die Wörter.** Was auf den Blättern des Laufs stand und fehlte, kommt in
   die Wortliste, je mit `gesehen` (ADR 0214): die Leistungen der
   Heizungswartung (Kundendienst am Gerät, Heizkessel, Brennwertgerät), der
   Instandhaltung (Dichtung, erneuert, ausgetauscht, Kartusche), des
   Messdienstes, der Hausgeldabrechnung („Strom allgemein“, „Erhaltung“,
   „Verwaltungsgebühr“), „Wasser“ als Wasserversorgung an einer Zeile, die
   Versicherungen (ADR 0486) und der E-Check (ADR 0486). „-bescheid“ kommt zu
   den Grundwörtern: „Grundsteuerbescheid“ und „Abfallgebührenbescheid“
   treffen, eine Nebenzeile darauf (Säumniszuschlag, Mahngebühr) bleibt bei
   „prüfen“, und ein Grundsteuer**mess**bescheid trifft nicht.

9. **Der Satz zu einer mehrdeutigen Kostenart** lautet ohne „Bitte“: „Wählen
   Sie die Kostenart, die der Leistung entspricht.“ (#1513, ADR 0334).

Gedeutet wird über Listen; ein Modell deutet nichts (Regel 3). Ob ein
Sprachmodell einen Vorschlag bremsen darf, entscheidet eine eigene ADR zu
#1640.

## Begründung

Der Briefkopf beschreibt den Betrieb, nicht die Rechnung. Ein Heizungs- und
Sanitärbetrieb repariert auch Duscharmaturen, und ein Hausmeisterdienst putzt
auch Treppenhäuser. Eine kurze Liste erlaubter Paare deutet nur, was eindeutig
ist, und eine neue Vokabel der Wortliste ändert nicht still die Deutung jedes
Briefkopfs.

Die Überschrift ist anders: nennt sie eine Leistung wörtlich, sagt das
Dokument selbst, was es abrechnet. Klar wird sie aber nur unter Bedingungen,
die das Lesen absichern. Ob ein Text als Überschrift oder als Gewerk gelesen
wird, entscheidet das Lesemodell, und es entscheidet nicht immer gleich.
Deshalb darf ein Gewerkwort auch in der Überschrift nichts klar machen, und
ein Text, der zugleich als Gewerk gelesen ist, auch nicht.

Nebenzeilen nennen ihr Gewerk nicht. Die Nachbarzeilen derselben Rechnung
kennen es eher als der Briefkopf, aber nur, wenn eine Zeile es selbst nennt:
eine abgeleitete Kostenart weiterzureichen hieße, eine Vermutung auf eine
Vermutung zu bauen.

Beim Zusammenfassen wird aus einem Vorschlag an einer Zeile ein Vorschlag
über den ganzen Rechnungsbetrag. Deshalb darf dort keine Zeile ohne
Kostenart mitlaufen. Wo das Dokument seine Zeilen selbst in Summen teilt,
wie die Rechnung eines Messdienstes, gilt seine Teilung.

Der Name eines bekannten Messdienstes ist anders als ein Gewerkwort: ein
Messdienst rechnet fast nur Messdienst ab. Was er sonst abrechnet, steht als
eigene Zeile mit eigenem Wort da und geht vor.

## Verworfene Alternativen

- **Das Gewerk im Briefkopf weiter über die Wortliste deuten** (ADR 0475,
  Punkt 2). Verworfen: drei falsche Heizkosten in einem Lauf, und jedes neue
  Wort ändert die Deutung jedes Briefkopfs.
- **Das Gewerk im Briefkopf gar nicht mehr deuten.** Verworfen: bei
  Rohrreinigung, Schornsteinfeger, Gebäudereinigung und Gartenpflege ist es
  eindeutig und war im Lauf richtig.
- **Jede Kostenart aus der Überschrift ohne „prüfen“.** Verworfen:
  „Leistungsumfang: Heizung“ auf der Rechnung eines Messdienstes hätte
  832,27 Euro Heizkosten ohne „prüfen“ ergeben.
- **Den Lieferanten allgemein zählen.** Verworfen wie in ADR 0363 und 0475:
  der Firmenname nennt oft ein anderes Gewerk als die Leistung. Nur der
  bekannte Messdienst ist ausgenommen, und nur als Vorschlag.
- **Abgeleitete Kostenarten weiterreichen.** Verworfen: die Heizungswartung
  des Laufs wäre über eine halbe Dose Gefäß-Füller ganz Instandhaltung
  geworden.
- **Eine eigene Kostenart für die CO2-Aufteilung.** Verworfen: die Rechnung
  legt sie selbst mit den Heizkosten um, und es sind wenige Euro.
- **Das Sprachmodell deutet die Kostenart.** Nicht hier; eine eigene ADR zu
  #1640 entscheidet, ob es bremsen darf. Machen darf es nie etwas klar.

## Folgen

- 2026-11-11: Ersetzt ADR 0475, Punkt 2, und den Satz „alle dieselbe
  Kostenart tragen oder keine (eine ohne nimmt die der anderen)“ aus Punkt 3.
  ADR 0475 bleibt sonst `entschieden`.
- 2026-11-11: Die Entscheidung kommt als eigene Einreichung vor dem Code, wie
  ADR 0482.
- 2026-11-11: Der Fragebogen der Rechnung bekommt den Betreff und eine
  Anweisung zur Preisspalte; seine Prüfsumme in der Fassung jeder Lesung
  ändert sich (ADR 0265). Lesungen von vorher tragen keinen Betreff; alles
  andere wirkt auch an ihnen.
- 2026-11-11: Drei Testfälle ändern sich mit dieser Entscheidung (Lasse,
  2026-11-11): die Messdienst-Rechnung hat zwei Positionen
  Nutzerwechselgebühr (214,19 und 10,71 Euro), und die CO2-Aufteilung steckt
  in der Position Messdienst über 607,37 Euro; die Duscharmatur ist eine
  Position Instandhaltung über 383,24 Euro statt vier; die
  Schornsteinfegerrechnung zeigt „Schornsteinfegerarbeiten“.
- 2026-11-11: Zu Punkt 6, aus der ersten Durchsicht: Eine zusammengefasste
  Position ist nur dann ohne „prüfen“, wenn jede ihrer Zeilen für sich klar
  ist. Hat eine Zeile ihre Kostenart von den Nachbarzeilen, vom Kopf, als
  Ersatzteil oder mit Vorbehalt, trägt die ganze Position „prüfen“. Vorher
  machte eine Zeile mit eigenem Wort die ganze Position klar (ADR 0475,
  Punkt 3).
- 2026-11-11: Verzugskosten (Säumniszuschlag, Mahngebühr, Verzugszinsen)
  tragen nie eine Kostenart ohne „prüfen“, auch mit eigenem Wort; ein Mess-
  oder Wertbescheid neben „Grundsteuer“ ergibt keine Kostenart.

## Offene Punkte

- 2026-11-11: Die Regel ist an einem Lauf gemessen, 48 Kopfdokumente. Lasse
  will sie an mehr Rechnungen nachmessen und überdenken: Issue #1637,
  Schwelle 300 Kostendokumente aus drei Testkonten.
- 2026-11-11: „Wartungsk. Gar./TG“ einer Hausgeldabrechnung bekommt kein
  Wort, solange offen ist, welche Kostenart gemeint ist.
- 2026-11-11: Vermutet, nicht geprüft: Dieselben Kosten können zusätzlich in
  der Messdienstabrechnung desselben Jahres stehen. Ein Abgleich gegen
  Doppelzählung fehlt.
- 2026-11-11: Ob die Kosten der CO2-Aufteilung umgelegt werden dürfen, ist
  rechtlich ungeklärt.
