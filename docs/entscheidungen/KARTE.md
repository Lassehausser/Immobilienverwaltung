<!-- ERZEUGT von scripts/karte.mjs. Nicht von Hand bearbeiten. -->

# Karte der Entscheidungen

517 Einträge, davon 437 geltend und 5 offen. Wann sich was geändert hat, steht in der Git-Historie der jeweiligen Datei.

## Offene Fragen

Diese Punkte sind erkannt und nicht entschieden. Ein Werkzeug, das hier
eine Annahme braucht, muss nachfragen statt zu raten.

- **0022** [Die Eingabemaske und die Auffindbarkeit sollen sich je Kostenart unterscheiden](20-fachlogik/0022-eingabemaske-je-kostenart.md)
- **0028** [Mehrdeutige Kostenarten sollen moeglichst vom System entschieden werden statt vom Nutzer](20-fachlogik/0028-rueckfragen-moeglichst-selbst-entscheiden.md)
- **0062** [Ob das Produkt jemals Zahlungen ausloest, ist nicht entschieden und nicht gebaut](40-produkt/0062-zahlungsausloesung-nicht-entschieden.md)
- **0276** [Ob ein Konto mehrere Eigentümer führt, denen je Objekte gehören, ist gewünscht und bewusst vertagt](40-produkt/0276-mehrere-eigentuemer-je-konto.md)
- **0197** [Ob neue Migrationen einen Zeitstempel statt einer laufenden Nummer tragen, ist nicht entschieden](50-betrieb/0197-migrationen-mit-zeitstempel-statt-laufender-nummer.md)

## Rechtlich ungeprüft

- **0003** [Postgres läuft über Supabase in der Region Frankfurt](00-grundlagen/0003-postgres-ueber-supabase.md) — Art. 44 ff. DSGVO
- **0075** [Die Kaltmiete ist eine Zeitreihe, und der Mieter trägt seine IBAN](10-datenmodell/0075-kaltmiete-als-zeitreihe-und-iban.md) — § 558 BGB, § 551 BGB, Art. 5 Abs. 1 lit. c DSGVO
- **0102** [mietverhaeltnis_kostenart wird gefuellt oder geloescht, beides ist besser als der heutige Zustand](10-datenmodell/0102-mietverhaeltnis-kostenart-fuellen-oder-loeschen.md) — § 556 Abs. 1 BGB, § 2 BetrKV
- **0106** [Die Umlageschluessel verursachung und umbauter_raum fehlen im Schema](10-datenmodell/0106-fehlende-umlageschluessel.md) — § 556a Abs. 1 S. 2 BGB, § 7 Abs. 1 S. 1 HeizkostenV, § 8 Abs. 1 HeizkostenV, § 2 Nr. 8 BetrKV
- **0142** [Ein Mietverhältnis trägt seine Mieter als Liste, sie tragen ihre Kontaktdaten, und jede Anzeige nennt sie beim Namen](10-datenmodell/0142-das-mietverhaeltnis-traegt-seine-mieter-als-liste.md) — § 421 BGB
- **0181** [Die mitvermietete Sache wird zur Liste, ihre Art kommt aus einem Katalog und ihre Lage bleibt Freitext](10-datenmodell/0181-die-mitvermietete-sache-wird-zur-liste.md) — § 2 Abs. 3 WoFlV, § 556a Abs. 1 BGB
- **0291** [Messdienstbeträge stehen je Wohnung oder je Nutzungszeitraum; je Zeitraum gehen sie an den Mieter, der dort wohnte, statt nach Tagen](10-datenmodell/0291-messdienstbetraege-je-nutzungszeitraum.md) — § 9b HeizkostenV (Zwischenablesung bei Nutzerwechsel), laut Zweitquelle
- **0426** [Erfasste Verursachung und umbauter Raum bekommen keinen eigenen Umlageschlüssel, das Enum bleibt bei acht Werten](10-datenmodell/0426-kein-schluessel-fuer-verursachung-und-umbauten-raum.md) — § 556a Abs. 1 S. 2 BGB, § 7 Abs. 1 HeizkostenV, § 2 Nr. 8 BetrKV, BGH, 06.04.2016, VIII ZR 78/15
- **0015** [Der Kostenart-Katalog wird ausgeliefert und enthält auch nicht umlagefähige Positionen](20-fachlogik/0015-kostenart-katalog.md) — § 2 BetrKV, § 1 Abs. 2 BetrKV
- **0026** [Den Leerstandsanteil traegt der Vermieter, bei Personenumlage zaehlt die leere Wohnung mit dem Hausdurchschnitt](20-fachlogik/0026-leerstand-traegt-der-vermieter.md) — BGH VIII ZR 159/05, § 556a BGB
- **0038** [Eine E-Rechnung wird ausgelesen und nicht von einem Modell gelesen](20-fachlogik/0038-e-rechnungen-gehen-nicht-ans-modell.md) — § 14 UStG
- **0056** [Ein Beleg fuehrt vier Betraege und eine Steueraufteilung, nicht einen Betrag und einen Satz](20-fachlogik/0056-vier-betraege-statt-einem.md) — EN 16931
- **0100** [Eine Pruefregel traegt ihre Rechtsgrundlage und schweigt, solange diese ungeprueft ist](20-fachlogik/0100-pruefregeln-tragen-ihre-grundlage.md) — § 2 BetrKV, § 1 Abs. 2 BetrKV, § 556 Abs. 1 BGB, § 556 Abs. 3 BGB, § 7 HeizkostenV, BGH VIII ZR 159/05
- **0101** [Eine fremde Verteilung wird uebernommen und nicht nachgerechnet, und das Enum bleibt bei acht Werten](20-fachlogik/0101-geteilter-verteilerschluessel-ohne-platz.md) — § 7 HeizkostenV, § 9 HeizkostenV
- **0119** [Eine gelesene Mietanpassung wird zur Stufe im Mietverhältnis](20-fachlogik/0119-die-mietanpassung-wird-zur-stufe.md) — § 558 BGB, § 558b Abs. 2 BGB, § 559 BGB, § 559b BGB, § 560 Abs. 4 BGB, § 557a BGB, § 557b BGB
- **0123** [Die Gesamtfläche des Hauses entfällt — der Nenner ist die Summe der Wohnungen](20-fachlogik/0123-die-gesamtflaeche-entfaellt.md) — § 556a Abs. 1 BGB, WoFlV
- **0127** [Heizung und Warmwasser tragen je eine eigene Spanne, und die beiden Prozentsätze addieren sich nicht](20-fachlogik/0127-jede-anlage-traegt-ihre-eigene-spanne.md) — § 7 Abs. 1 HeizkostenV, § 8 Abs. 1 HeizkostenV, § 9 HeizkostenV
- **0128** [Der Verbrauchsanteil wandert aus der Einrichtung heraus — er ist eine Wahl und wird erst verlangt, wo er wirkt](20-fachlogik/0128-der-verbrauchsanteil-ist-eine-wahl.md) — § 7 Abs. 1 HeizkostenV, § 8 Abs. 1 HeizkostenV
- **0148** [Der Vermieter trägt den Vorwegabzug je Kostenart ein und nennt seine Quelle](20-fachlogik/0148-der-vermieter-traegt-den-vorwegabzug-ein-und-nennt-seine-quelle.md) — BGH VIII ZR 78/05, BGH VIII ZR 251/05, § 556a Abs. 1 BGB
- **0149** [Die Heizungsart darf fehlen und kommt vom Messdienstblatt; die Eigentümergemeinschaft wird gefragt statt stillschweigend verneint](20-fachlogik/0149-die-heizungsart-darf-fehlen.md) — § 1 Abs. 1 HeizkostenV, § 1 Abs. 2 Nr. 3 HeizkostenV
- **0151** [Eine befristete Umlagefähigkeit wird zur Rückfrage, nicht zur Datumslogik](20-fachlogik/0151-befristete-umlagefaehigkeit-wird-gefragt.md) — § 2 Nr. 15 BetrKV
- **0152** [Die Spanne des Verbrauchsanteils trägt keine Beanstandung, sondern höchstens eine Frage](20-fachlogik/0152-die-spanne-traegt-keine-beanstandung.md) — § 2 HeizkostenV, § 7 Abs. 1 HeizkostenV, § 9a Abs. 2 HeizkostenV, § 10 HeizkostenV, § 11 HeizkostenV
- **0156** [Eine Mietanpassung entsteht auch ohne Schreiben — und Zahlen ist keine Zustimmung, sondern höchstens das Ausbleiben einer Frage](20-fachlogik/0156-die-anpassung-entsteht-im-system-und-zahlen-ist-keine-zustimmung.md) — § 558 BGB, § 558b BGB, § 557a BGB, § 557b BGB, § 560 Abs. 4 BGB
- **0172** [Zahlen ist Zustimmung, Nichtzahlen ist keine Ablehnung — die Achse ist unsymmetrisch](20-fachlogik/0172-zahlen-ist-zustimmung-nichtzahlen-keine-ablehnung.md) — § 558 BGB, § 558b BGB
- **0189** [Die Sammelposition Versicherung kommt in den Katalog und fragt, statt zu behaupten](20-fachlogik/0189-die-sammelposition-versicherung-fragt-statt-zu-behaupten.md) — § 2 Nr. 13 BetrKV, § 1 Abs. 1 BetrKV, § 18 Abs. 4 WEG
- **0213** [Der Server erkennt Haus und Wohnung eines Vertrags wieder, das jüngste begonnene Mietverhältnis ist das aktuelle, und zusammengelegt ist erst nach Bestätigung](20-fachlogik/0213-vertraege-einer-wohnung-werden-zusammengelegt.md) — § 556 Abs. 3 BGB
- **0223** [Haus und Wohnung werden auch über Stadtteil, Mieter und Zeitraum erkannt, dieselbe Person wird wiedererkannt, und ein ausgezogener Mieter hat einen Weg](20-fachlogik/0223-zuordnen-ueber-mieter-zeitraum-und-auszug.md) — § 556 Abs. 3 BGB
- **0227** [Ein Mieterhöhungsschreiben ohne Wirkung ordnet die Software ins Archiv ein, berechnet gegen den heutigen Stand und ohne Zuordnung zu Mieter oder Mietverhältnis, mit dem Satz, dass niemand es geprüft hat — eines, zu dem kein Mietverhältnis gefunden wird, bleibt Aufgabe, alles im Archiv lässt sich zurückholen, und was der Vermieter zurückholt, ordnet sie nie wieder ein](20-fachlogik/0227-schreiben-ohne-wirkung-kommen-ins-archiv.md) — § 556 Abs. 3 BGB
- **0229** [Die Abrechnungsfrist endet ein Jahr nach dem Zeitraum, und ein 29. Februar endet am 28. Februar](20-fachlogik/0229-abrechnungsfrist-im-schaltjahr.md) — § 556 Abs. 3 BGB
- **0236** [Miete und Vorauszahlung ohne Schreiben — wer den gelesenen Betrag überschreibt, sagt, ob er berichtigt oder ob seitdem erhöht wurde, jeder Betrag zeigt seine Herkunft, und der heutige gilt nicht still seit Einzug](20-fachlogik/0236-miete-ohne-schreiben-herkunft-und-stichtag.md) — § 556 Abs. 3 BGB, § 560 Abs. 4 BGB
- **0241** [Der Verbrauchsanteil eines Objekts wird aus Messdienstabrechnung und eigener Abrechnung vorgeschlagen, und weicht der gespeicherte Wert ab, ist das ein offener Punkt am Objekt](20-fachlogik/0241-verbrauchsanteil-wird-aus-den-abrechnungen-vorgeschlagen.md) — § 7 Abs. 1 HeizkostenV, § 8 Abs. 1 HeizkostenV
- **0253** [Beim Abflussprinzip genügt das Jahr der Zahlung, das genaue Datum ist freiwillig, und ohne jede Angabe hält die Abrechnung an](20-fachlogik/0253-beim-abflussprinzip-genuegt-das-jahr-der-zahlung.md) — BGH VIII ZR 49/07 und VIII ZR 27/07: Abflussprinzip zulässig (laut Zweitquellen, Volltext nicht gelesen)
- **0266** [Der Vorwegabzug geht an die Einheit, die ihn verursacht, und der Rest nur an die übrigen](20-fachlogik/0266-der-vorwegabzug-geht-an-die-einheit-die-ihn-verursacht.md) — § 556a Abs. 1 BGB
- **0275** [Ein selbst eingetragener Betrag ist die Berichtigung eines Lesefehlers, ohne Rückfrage — nur die Angabe „geändert ab“ legt eine spätere Stufe an](20-fachlogik/0275-ein-selbst-eingetragener-betrag-ist-eine-berichtigung.md) — § 556 Abs. 3 BGB, § 560 Abs. 4 BGB
- **0284** [Ob die Abrechnung die vereinbarte oder die geleistete Vorauszahlung abzieht, ist nicht entschieden](20-fachlogik/0284-vereinbarte-oder-geleistete-vorauszahlung-in-der-abrechnung.md) — § 556 Abs. 3 BGB, BGH, 18.05.2011, VIII ZR 240/10, BGH, 23.09.2009, VIII ZA 2/08, BGH, 16.06.2010, VIII ZR 258/09, BGH, 30.03.2011, VIII ZR 133/10, LG Aachen, 10.03.2016, 2 S 245/15
- **0288** [Fehlt eine Angabe oder passt sie nicht zur Verteilung, hält die Abrechnung an und fragt, statt still weiterzurechnen](20-fachlogik/0288-fehlt-eine-angabe-haelt-die-abrechnung-an-statt-still-weiterzurechnen.md) — § 556a Abs. 1 BGB, § 1 Abs. 2 BetrKV
- **0289** [Wasser und Abwasser gehen laut Messdienst; „Verbrauch“ heißt selbst abgelesene Kubikmeter je Wohnung](20-fachlogik/0289-wasser-laut-messdienst-verbrauch-heisst-selbst-abgelesene-kubikmeter.md) — § 556a Abs. 1 S. 2 BGB (erfasster Verbrauch verdrängt jeden anderen Maßstab), § 2 Nr. 2 und Nr. 3 BetrKV, AG Rheine, 10 C 331/14, 26.01.2015 (Abweichung Hauptzähler über 20 %), laut Zweitquelle
- **0290** [Beim Leistungsprinzip zählt eine Rechnung nur mit dem Teil, der in das Abrechnungsjahr fällt, nach Tagen; Hausgeld und Messdienst fallen ungeteilt in das Jahr, in dem ihr Zeitraum endet](20-fachlogik/0290-leistungsprinzip-teilt-nach-tagen.md) — BGH, Urteil vom 20.02.2008, VIII ZR 49/07 (Leistungs- und Abflussprinzip beide zulässig), BGH, Urteil vom 30.04.2008, VIII ZR 240/07 (Heizkostenabrechnung mit abweichendem Zeitraum ganz in das Jahr, in dem sie endet), § 556 Abs. 3 BGB (Abrechnungszeitraum höchstens ein Jahr)
- **0303** [Die Abrechnung zieht die geleistete Vorauszahlung ab; fehlt die Angabe, hält sie an und fragt](20-fachlogik/0303-die-abrechnung-zieht-die-geleistete-vorauszahlung-ab.md) — § 556 Abs. 3 BGB, BGH, 18.05.2011, VIII ZR 240/10, BGH, 23.09.2009, VIII ZA 2/08, BGH, 16.06.2010, VIII ZR 258/09, BGH, 30.03.2011, VIII ZR 133/10, LG Aachen, 10.03.2016, 2 S 245/15
- **0324** [Der Name des Mieters wird auf der Messdienstabrechnung und auf der eigenen Abrechnung gelesen und dient allein dazu, die Wohnung zu finden; gespeichert wird er nur in der Lesung](20-fachlogik/0324-der-name-des-mieters-wird-gelesen-und-findet-die-wohnung.md) — Art. 5 Abs. 1 lit. c DSGVO
- **0325** [Spricht die eigene Abrechnung eine Änderung der Vorauszahlung aus, wird sie gelesen und als neue Stufe am Mietverhältnis der Abrechnung vorgeschlagen, die der Vermieter mit einem Klick bestätigt; ohne passendes Mietverhältnis ist sie eine Aufgabe, und der Monatsbetrag ist nie die Vorauszahlung des Zeitraums](20-fachlogik/0325-eine-aenderung-der-vorauszahlung-in-der-eigenen-abrechnung-wird-als-stufe-vorgeschlagen.md) — § 560 Abs. 4 BGB
- **0341** [Eine Pacht wird als Kaltmiete gelesen und eine vereinbarte Mehrwertsteuer nur gemeldet; ein eigener Garagenvertrag wird eine Sache mit Betrag am Mietverhältnis desselben Mieters, und ohne ein solches wird er nicht angelegt](20-fachlogik/0341-pacht-ist-miete-und-ein-garagenvertrag-gehoert-an-die-wohnung-desselben-mieters.md) — § 581 BGB, § 9 UStG
- **0342** [Nennt ein Mietvertrag mehrere Flächen, ist die Wohnfläche die als Wohnfläche oder als Größe der Wohnung bezeichnete, nie die beheizte; passt keine Bezeichnung, ist sie nicht klar gelesen, und eine abweichende Fläche in einer eigenen Abrechnung wird gemeldet](20-fachlogik/0342-als-wohnflaeche-gilt-die-groesse-der-wohnung-nicht-die-beheizte-flaeche.md) — § 556a Abs. 1 BGB, BGH, Urteil vom 30.05.2018, VIII ZR 220/17
- **0343** [In einem Vertrag in Mark bekommen Kaltmiete, Vorauszahlungen und die Beträge der Sachen die Umrechnung als Vorschlag am leeren Feld, wo das Markzeichen an der Zahl steht; ohne Eingabe bleibt das Feld leer](20-fachlogik/0343-mietbetraege-in-mark-bekommen-die-umrechnung-als-vorschlag.md) — Verordnung (EG) Nr. 2866/98, Artikel 1, Verordnung (EG) Nr. 1103/97, Artikel 4 und 5
- **0347** [Kostenzeilen derselben Kostenart und desselben Lieferanten werden vor dem Verteilen zu einer Zeile zusammengefasst, beim Messdienst auch Grund- und Verbrauchskosten](20-fachlogik/0347-kostenzeilen-derselben-kostenart-und-desselben-lieferanten-werden-vor-dem-verteilen-zusammengefasst.md) — § 7 Abs. 1 HeizkostenV, § 8 Abs. 1 HeizkostenV
- **0355** [Beim Abflussprinzip wird nach dem Monat der Zahlung gefragt und nicht nach dem Abrechnungsjahr, eine Rechnung, die nach ihrem Rechnungsdatum in ein anderes Jahr fällt, wird genannt, und die Vollständigkeitsprüfung zählt nach derselben Regel wie die Abrechnung](20-fachlogik/0355-beim-abflussprinzip-wird-nach-dem-monat-der-zahlung-gefragt.md) — BGH VIII ZR 49/07 und VIII ZR 27/07: Abflussprinzip zulässig (laut Zweitquellen, Volltext nicht gelesen)
- **0371** [Kostenzeilen derselben Kostenart werden vor dem Verteilen zu einer Zeile zusammengefasst, gleich von welchem Lieferanten, der Brief an den Mieter nennt keinen Lieferanten, und sein Kopf sagt jede Angabe einmal](20-fachlogik/0371-kostenzeilen-derselben-kostenart-werden-zusammengefasst-und-der-brief-nennt-keinen-lieferanten.md) — § 7 Abs. 1 HeizkostenV, § 8 Abs. 1 HeizkostenV
- **0393** [Die Abweichung vom Soll in den Finanzen hält das Eingegangene gegen das Soll der begonnenen Monate bis heute, und in der Summe mehrerer Häuser zählen nur Häuser mit erfassten Zahlungen](20-fachlogik/0393-abweichung-vom-soll-nach-begonnenen-monaten.md) — § 556b Abs. 1 BGB
- **0402** [Ein Rabatt auf einer Rechnung ist eine eigene Kostenzeile mit Minus in derselben Kostenart, bei mehreren Kostenarten anteilig auf sie verteilt; steht nur ein Prozentsatz da, rechnet das System den Betrag im Kern und schlägt ihn mit „prüfen“ vor](20-fachlogik/0402-ein-rabatt-ist-eine-eigene-kostenzeile-mit-minus.md) — § 556 Abs. 1 BGB, § 1 Abs. 1 BetrKV
- **0421** [Ein Vertragsende aus „frühestens kündbar“ fällt weg, die Lage steht ohne Nebenräume und ohne Vordrucktext, und Pacht, Kaution und gemeinsamer Betrag werden nach Regeln am Text gelesen](20-fachlogik/0421-mietvertraege-genauer-lesen-ohne-modell.md) — § 2 BetrKV
- **0433** [Was der Mietvertrag zur Umlage vereinbart, steht am Mietverhältnis; eine Kostenart, die er nicht vereinbart, hält die Abrechnung an, bis der Vermieter sagt, ob sie umgelegt wird](20-fachlogik/0433-was-der-mietvertrag-zur-umlage-vereinbart-wird-gefuehrt-und-was-er-nicht-vereinbart-wird-gefragt.md) — § 556 Abs. 1 BGB, § 2 BetrKV
- **0466** [Die Miete eines Monats ist nach dem dritten Werktag fällig, wird je Mietverhältnis und Monat gespeichert, und die Jahresbestätigungen gelten als Monate weiter](20-fachlogik/0466-die-miete-eines-monats-ist-nach-dem-dritten-werktag-faellig-und-wird-je-monat-gespeichert.md) — § 556b Abs. 1 BGB
- **0476** [Rohrreinigung ist eine Kostenart mit Rückfrage, vorgeschlagen als nicht umlegbar; Ersatzteile und der Ersatz eines Rauchwarnmelders sind Instandhaltung; die Erklärsätze stehen im Produkt ohne Zusatz „ungeprüft“](20-fachlogik/0476-rohrreinigung-ist-eine-kostenart-mit-rueckfrage-ersatzteile-und-ersatz-von-rauchwarnmeldern-sind-instandhaltung.md) — § 1 Abs. 1 BetrKV, § 1 Abs. 2 Nr. 2 BetrKV, § 2 Nr. 17 BetrKV, BGH, Urteil vom 07.04.2004 – VIII ZR 167/03, BGH, Urteil vom 05.10.2022 – VIII ZR 117/21, BGH, Urteil vom 11.05.2022 – VIII ZR 379/20, AG Gelsenkirchen, Urteil vom 21.05.2021 – 202 C 181/20, AG Lichtenberg, Urteil vom 30.01.2003 – 10 C 281/02
- **0482** [Eine Kostenart der sonstigen Betriebskosten ist an der Rechnung vorbelegt, wie der Mietvertrag der betroffenen Mieter sie vereinbart; ist er unbekannt, fragt die Rechnung einmal, und die Antwort gilt auch der Abrechnung](20-fachlogik/0482-eine-kostenart-der-sonstigen-betriebskosten-ist-an-der-rechnung-vorbelegt-wie-der-mietvertrag-sie-vereinbart-ist-er-unbekannt-fragt-die-rechnung-einmal.md) — § 556 Abs. 1 BGB, § 2 Nr. 17 BetrKV, BGH, Urteil vom 05.10.2022 – VIII ZR 117/21
- **0486** [Versicherungen stehen als zwei Sammelarten in der Auswahl, umlegbar und nicht umlegbar; die Nutzerwechselgebühr ist eine eigene Kostenart, die der Vermieter trägt; der E-Check ist ein Suchwort der sonstigen Betriebskosten, und die Schornsteinreinigung heißt Schornsteinfegerarbeiten](20-fachlogik/0486-versicherungen-als-zwei-sammelarten-eine-kostenart-nutzerwechselgebuehr-e-check-als-suchwort-und-schornsteinfegerarbeiten.md) — § 2 Nr. 13 BetrKV, § 2 Nr. 17 BetrKV, § 1 Abs. 1 BetrKV, § 1 Abs. 2 Nr. 1 BetrKV, BGH, Urteil vom 14.11.2007 – VIII ZR 19/07, BGH VIII ZR 38/17
- **0487** [Eine Einheit ohne Anschluss an die Zentralheizung fällt aus der Verteilung der Kosten der Zentralanlage, die angeschlossenen Einheiten tragen sie; Wartung und Schornsteinfeger ihrer eigenen Therme folgen einer Antwort je Mietverhältnis](20-fachlogik/0487-eine-einheit-ohne-anschluss-an-die-zentralheizung-faellt-aus-den-kosten-der-zentralanlage-die-angeschlossenen-tragen-sie.md) — § 1 Abs. 1 HeizkostenV, § 7 Abs. 1 und 2 HeizkostenV, § 8 Abs. 1 HeizkostenV, § 9 Abs. 2 und 4 HeizkostenV, § 2 Nr. 4 a und d BetrKV, § 2 Nr. 5 BetrKV, § 2 Nr. 12 BetrKV, § 305c Abs. 2 BGB, § 6 Abs. 2 CO2KostAufG
- **0495** [Umlegbarkeit an der Rechnung — was nie umlagefähig ist, geht nie direkt auf eine Wohnung; bei „nicht umlagefähig“ gibt es keine Frage und keine Pflicht zur Kostenart; höchstens eine Frage je Zeile; eine Antwort zur Rechnung ist keine Auskunft über den Mietvertrag; eine selbst gewählte Heizungswartung gilt ohne Rückfrage als umlegbar; „Reparatur, trage ich selbst“ legt eine Rechnung mit einem Klick ab](20-fachlogik/0495-umlegbarkeit-an-der-rechnung-hoechstens-eine-frage-nie-umlagefaehiges-nie-direkt.md) — § 556 Abs. 1 BGB, § 1 Abs. 2 Nr. 2 BetrKV, § 2 Nr. 4 BetrKV, § 2 Nr. 17 BetrKV
- **0510** [Eine Einheit lässt sich bei einer einzelnen Kostenart herausnehmen, und eine Direktzuordnung mit Anteilen heißt „Nach Anzahl“ und nennt, was gezählt wird](20-fachlogik/0510-eine-einheit-laesst-sich-bei-einer-kostenart-herausnehmen-und-nach-anzahl-heisst-die-verteilung-mit-anteilen.md) — § 556a Abs. 1 BGB
- **0519** [Nennt ein Schreiben einen anderen bisherigen Betrag, merkt das Übernehmen die Vorauszahlung und trägt Kaltmiete und Mitvermietetes ab dem Monat des Schreibens ein; erst die Abrechnung fragt, und nur, wenn die Antwort etwas ändert](20-fachlogik/0519-nennt-ein-schreiben-einen-anderen-bisherigen-betrag-fragt-erst-die-abrechnung.md) — § 560 Abs. 4 BGB
- **0007** [RLS-Policies und Rollenrechte sind für die meisten Tabellen noch offen](30-sicherheit/0007-rls-policies-unvollstaendig.md) — Art. 32 DSGVO
- **0010** [Mandantentrennung liegt in der Datenbank, nicht in der Anwendung](30-sicherheit/0010-mandantentrennung-in-der-datenbank.md) — Art. 33 DSGVO
- **0016** [Echte Mieterdaten kommen in drei Stufen ins System, nicht in einem Schritt](30-sicherheit/0016-stufenmodell-echte-mieterdaten.md) — Art. 5 Abs. 1 lit. c DSGVO, Art. 32 DSGVO
- **0018** [Referenzfaelle im Repository enthalten Zahlen, aber keinen Personenbezug](30-sicherheit/0018-referenzfaelle-ohne-personenbezug.md) — Art. 4 Nr. 1 DSGVO
- **0024** [Der Isolationstest laeuft gegen eine wegwerfbare Datenbank, nicht gegen das gehostete Projekt](30-sicherheit/0024-isolationstest-gegen-wegwerfbare-datenbank.md) — Art. 32 DSGVO
- **0032** [Eine hochgeladene Belegdatei wird abgelegt und nicht nur zur Extraktion durchgereicht](30-sicherheit/0032-belegdateien-werden-abgelegt.md) — § 259 BGB
- **0035** [Zugriffsregeln pruefen beim Schreiben auch die Elternzeile](30-sicherheit/0035-zugriffsregeln-pruefen-die-elternzeile.md) — Art. 32 DSGVO
- **0061** [Kontoumsaetze kommen ausschliesslich ueber einen registrierten Kontoinformationsdienst, mit eigenem Vertrag des Vermieters](30-sicherheit/0061-kontoumsaetze-ueber-registrierten-aggregator.md) — § 1 Abs. 1 Satz 2 Nr. 8 ZAG, § 1 Abs. 34 ZAG, § 34 Abs. 1 Satz 1 ZAG, § 51 ZAG, § 63 Abs. 1 ZAG, BaFin, Merkblatt Hinweise zum Zahlungsdiensteaufsichtsgesetz, Stand Juli 2024, zuletzt geaendert 31.03.2026, Abschnitt zum Kontoinformationsdienst, Art. 10 Delegierte Verordnung (EU) 2018/389 in der Fassung ab 25.07.2023, Art. 5 Abs. 1 lit. c DSGVO, Art. 6 Abs. 1 lit. f DSGVO, Art. 14 DSGVO
- **0072** [Mietverträge werden gelesen und in die Übungsdatenbank gebucht, die Sperre kehrt mit dem ersten fremden Vermieter zurück](30-sicherheit/0072-mietvertraege-werden-gelesen.md) — Art. 5 Abs. 1 lit. c DSGVO, Art. 28 DSGVO
- **0224** [Der Name des eigenen Vermieters darf in Testdateien stehen, der Name eines Mieters nie](30-sicherheit/0224-eigener-vermietername-in-testdateien.md) — Art. 4 Nr. 1 DSGVO
- **0432** [Jede Tabelle hat eine Zugriffsregel oder ist mit Absicht gesperrt, und vor dem ersten fremden Vermieter prüft jemand von außen](30-sicherheit/0432-jede-tabelle-hat-eine-zugriffsregel-oder-ist-mit-absicht-gesperrt.md) — Art. 32 DSGVO
- **0062** [Ob das Produkt jemals Zahlungen ausloest, ist nicht entschieden und nicht gebaut](40-produkt/0062-zahlungsausloesung-nicht-entschieden.md) — § 1 Abs. 1 Satz 2 Nr. 7 ZAG, § 10 Abs. 1 ZAG, § 12 ZAG, § 63 Abs. 1 ZAG, §§ 675u ff. BGB
- **0077** [Eine Erhöhung trägt zwei Daten, und die Einnahmen bestätigt der Vermieter](40-produkt/0077-einnahmen-bestaetigt-der-vermieter.md) — § 558 BGB, § 560 BGB
- **0243** [Die Betriebskostenabrechnung wird ein PDF je Mietverhältnis, freigegeben wird das PDF selbst, und korrigiert wird über eine neue Fassung, nie durch Überschreiben](40-produkt/0243-die-abrechnung-wird-ein-dokument-je-mietverhaeltnis.md) — § 556 Abs. 3 BGB
- **0246** [Die Betriebskostenabrechnung wird ein PDF je Mietverhältnis, Brief und nach Schlüsseln gruppierte Aufteilung, ohne Belegeinsicht, und korrigiert wird über eine neue Fassung](40-produkt/0246-das-dokument-der-abrechnung-brief-und-aufteilung-nach-schluesseln.md) — § 556 Abs. 3 BGB
- **0316** [Jeder Mangel beim Erzeugen der Abrechnung an Mieter trägt eine Kennung, das Verteilen einer nie umlagefähigen Kostenart bleibt möglich und wird gewarnt, und nach dem Auszug darf die Abrechnung an die bisherige Anschrift der Wohnung gehen](40-produkt/0316-maengel-mit-kennung-warnung-beim-verteilen-und-die-wohnung-als-anschrift-nach-auszug.md) — § 556 Abs. 3 BGB (Abrechnungsfrist; ob eine an die bisherige Anschrift geschickte Abrechnung rechtzeitig zugeht), nicht nachgelesen
- **0319** [Eine Rechnung bringt ihre Abschnitte und Zwischensummen vom Blatt mit; Zeilen eines Abschnitts, den das Blatt nicht als umlegbar führt, werden als nicht umlagefähig vorgeschlagen und eingeklappt, geprüft wird zweimal, und der Katalog kennt Auslagenpauschale und Direktkosten Eigentümer](40-produkt/0319-abschnitte-und-zwischensummen-vom-blatt.md) — § 1 Abs. 2 BetrKV
- **0349** [Die Finanzen bewerten auch ein Objekt, das der Vermieter erst kaufen will](40-produkt/0349-die-finanzen-bewerten-auch-ein-haus-vor-dem-kauf.md) — § 7 Abs. 4 EStG (lineare Gebäudeabschreibung, Sätze nach Fertigstellung), § 11 GrEStG mit den Steuersätzen der Länder (Art. 105 Abs. 2a GG), § 21 EStG (Einkünfte aus Vermietung und Verpachtung), § 23 Abs. 1 Satz 1 Nr. 1 EStG (Veräußerung binnen zehn Jahren)
- **0379** [Die Lohnkosten einer Rechnung werden gelesen, wenn die Rechnung sie nennt, und der Brief an den Mieter weist seinen Anteil daran auf einer eigenen Seite aus](40-produkt/0379-lohnkosten-nach-35a-werden-von-der-rechnung-gelesen-und-im-brief-ausgewiesen.md) — § 35a EStG
- **0381** [Die Seite mit den Lohnkosten nach § 35a trägt die Angaben, die das BMF-Schreiben zu § 35a für Mieter verlangt, und sagt, dass der Vermieter unbar gezahlt hat](40-produkt/0381-die-lohnkostenseite-traegt-die-angaben-des-bmf-schreibens-zu-35a.md) — § 35a EStG, BMF-Schreiben vom 09.11.2016, BStBl I S. 1213, geändert durch BMF-Schreiben vom 01.09.2021, BStBl I S. 1494, Rdnrn. 20, 26, 27, 39, 40, 47 bis 49 und Anlage 2
- **0385** [Eine abweichende Fläche aus der eigenen Abrechnung wird beim Erstellen der Abrechnung gezeigt und dort entschieden, und die Antwort gilt, bis sich eine der beiden Zahlen ändert](40-produkt/0385-flaechenabweichung-wird-beim-erstellen-der-abrechnung-entschieden.md) — § 556a Abs. 1 BGB
- **0403** [Druckt der Messdienst Lohnkosten nach § 35a je Wohnung, stehen sie unverändert auf der Lohnkostenseite des Briefs, mit ihrer Herkunft und in der Summe nur einmal; druckt er keine, bleibt der Satz, und das System verteilt nichts selbst](40-produkt/0403-druckt-der-messdienst-lohnkosten-je-wohnung-stehen-sie-unveraendert-auf-der-lohnkostenseite.md) — § 35a EStG, BMF-Schreiben vom 09.11.2016, BStBl I S. 1213, geändert durch BMF-Schreiben vom 01.09.2021, BStBl I S. 1494, Rdnrn. 26 und 27
- **0484** [Die Kostenart vom Blatt — eine Leistung in Überschrift oder Betreff gilt ohne „prüfen“, ein Gewerkwort und der Briefkopf machen nie etwas klar, ein bekannter Messdienst schlägt den Messdienst vor, und zusammengefasst wird nur, was eine Kostenart trägt](40-produkt/0484-die-kostenart-vom-blatt-eine-leistung-in-ueberschrift-oder-betreff-gilt-ohne-pruefen-gewerkwoerter-und-briefkopf-nie-zusammengefasst-wird-nur-mit-kostenart.md) — § 7 Abs. 2 HeizkostenV, § 2 Nr. 4 a BetrKV, § 5 Abs. 1 CO2KostAufG, § 1 Abs. 2 Nr. 1 BetrKV, BGH, Urteil vom 14.11.2007 – VIII ZR 19/07
- **0494** [Beim Eintragen des Versands einer Abrechnung ist der Weg freiwillig und das Datum Pflicht; ohne Weg gilt die Fassung mit dem Datum als verschickt](40-produkt/0494-beim-eintragen-des-versands-ist-der-weg-freiwillig-das-datum-pflicht.md) — § 556 Abs. 3 BGB
- **0036** [Die Belegextraktion laeuft ueber Mistral, angebunden mit dem eigenen SDK](50-betrieb/0036-mistral-sdk-fuer-die-belegextraktion.md) — Art. 44 ff. DSGVO
- **0064** [Objekte, Profil und Mieter gehen ueber den Server, und der Baum wird beim Aendern nicht ersetzt](50-betrieb/0064-stammdaten-ueber-den-server.md) — § 4 Nr. 12a UStG, Art. 5 Abs. 1 lit. c DSGVO
- **0315** [Ein zu prüfender Beleg im Zeitraum hält die Abrechnung nicht mehr an, sondern wird gewarnt; eine durchweg klar gelesene Rechnung wird ohne Klick übernommen und mit der Freigabe der Abrechnung geprüft](50-betrieb/0315-ungepruefter-beleg-warnt-klare-rechnung-ohne-klick.md) — § 556 Abs. 3 S. 2 und 3 BGB (Abrechnungsfrist; nach ihrem Ablauf ist eine Nachforderung ausgeschlossen), nicht nachgelesen
- **0069** [Die Postleitzahl füllt den Ort aus einer Liste im Projekt](60-oberflaeche/0069-postleitzahl-fuellt-den-ort.md) — Creative Commons Attribution 4.0 (CC BY 4.0), geonames.org
- **0160** [Das Konto entsteht ohne Häkchen — ein Satz unter dem Knopf statt zweier Pflicht-Einwilligungen](60-oberflaeche/0160-das-konto-entsteht-ohne-haekchen.md) — Art. 6 Abs. 1 DSGVO, Art. 7 DSGVO
- **0167** [Einmal prüfen, und was auffällt wird gesagt](60-oberflaeche/0167-einmal-pruefen-und-was-auffaellt-wird-gesagt.md) — § 551 Abs. 1 BGB
- **0169** [Der Abschluss ist eine Belohnung, kein Formular](60-oberflaeche/0169-der-abschluss-ist-eine-belohnung.md) — § 556 Abs. 3 BGB
- **0405** [Die Tour spricht jeden Satz mit einer vorab aufgenommenen Stimme; Musik und Geräusche treten darunter zurück, "Klang aus" schaltet beides ab](60-oberflaeche/0405-die-tour-spricht-mit-vorab-aufgenommener-stimme.md) — ElevenLabs, Hilfe: What happens to my content after my subscription ends? (https://elevenlabs.io/docs/help-center/account/general/what-happens-to-my-content-after-my-subscription-ends), ElevenLabs, Voice Library Addendum (https://elevenlabs.io/vla)

## Alle Entscheidungen

### Grundlagen

| ID | Titel | Status | Entschieden | Fortgeschrieben | Betrifft |
|---|---|---|---|---|---|
| 0001 | [Anwendung wird in TypeScript geschrieben](00-grundlagen/0001-typescript-als-sprache.md) | ersetzt | 2026-08-05 | ja | `tsconfig.json` |
| 0003 | [Postgres läuft über Supabase in der Region Frankfurt](00-grundlagen/0003-postgres-ueber-supabase.md) | entschieden | 2026-08-05 | ja | `supabase/config.toml`<br>`supabase/migrations/` |
| 0005 | [Neue Abhängigkeiten brauchen eine ausdrückliche Freigabe](00-grundlagen/0005-abhaengigkeitspolitik.md) | entschieden | 2026-08-05 | ja | `package.json` |
| 0244 | [Das PDF entsteht auf dem Server mit pdfmake als PDF/A mit eingebetteter Schrift, aus einer Beschreibung, die eine reine Funktion liefert](00-grundlagen/0244-pdf-entsteht-auf-dem-server-mit-pdfmake.md) | entschieden | 2026-10-01 | ja | `package.json`<br>`lib/server/` |
| 0299 | [Ob die Anwendung auf Vercel läuft, ist offen, weil Vercel keine Anfrage über 4,5 MB annimmt](00-grundlagen/0299-ob-die-anwendung-auf-vercel-laeuft.md) | ersetzt | 2026-10-06 | — | `app/api/belege/route.ts`<br>`next.config.ts` |
| 0397 | [Was über mehrere Tabellen schreibt, geschieht in einer Funktion der Datenbank, ganz oder gar nicht, mit den Rechten des Nutzers; was der Nutzer nicht selbst schreiben darf, zählt eine Funktion, an der er nur lesen kann; gezählt wird jetzt, begrenzt später](00-grundlagen/0397-schreiben-ueber-mehrere-tabellen-geschieht-in-einer-datenbankfunktion.md) | entschieden | 2026-10-18 | — | `lib/server/stammdaten.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/lesen.ts`<br>`lib/server/modell.ts`<br>`supabase/migrations/`<br>`tests/isolation.test.ts`<br>`lib/database.types.ts` |
| 0439 | [Die Anwendung läuft als dauerhafter Server auf Fly in Frankfurt und geht nur auf Knopfdruck online, erst die Datenbank, dann die Anwendung; TypeScript und Next.js bleiben](00-grundlagen/0439-die-anwendung-laeuft-auf-fly-in-frankfurt-und-geht-auf-knopfdruck-online.md) | entschieden | 2026-10-29 | ja | `tsconfig.json`<br>`next.config.ts`<br>`.github/workflows/`<br>`app/anbindung/index.ts`<br>`app/api/belege/route.ts` |

### Datenmodell

| ID | Titel | Status | Entschieden | Fortgeschrieben | Betrifft |
|---|---|---|---|---|---|
| 0004 | [Alle Geldbeträge sind Integer in Cent](10-datenmodell/0004-geldbetraege-als-integer-cent.md) | entschieden | 2026-08-05 | ja | `lib/abrechnung/geld.ts`<br>`supabase/migrations/` |
| 0014 | [Der Systemkatalog wird über einen partiellen Index eindeutig gehalten](10-datenmodell/0014-eindeutigkeit-systemkatalog.md) | entschieden | 2026-08-07 | — | `supabase/migrations/0002_kostenart_katalog.sql` |
| 0020 | [Eine Kostenposition kann Betraege je Einheit tragen, wenn der Messdienst bereits verteilt hat](10-datenmodell/0020-betraege-je-einheit-bei-externer-abrechnung.md) | entschieden | 2026-08-21 | — | `lib/modell.ts`<br>`app/erfassung.tsx`<br>`supabase/migrations/` |
| 0030 | [Vorauszahlung und Personenzahl haengen am Mietverhaeltnis und tragen ein Gueltigkeitsdatum](10-datenmodell/0030-vorauszahlung-und-personen-am-mietverhaeltnis.md) | entschieden | 2026-08-31 | ja | `lib/modell.ts`<br>`app/erfassung.tsx`<br>`supabase/migrations/0010_vorauszahlung_und_personen_als_zeitreihe.sql` |
| 0074 | [Die erklärte Uploadstufe steht neben der gelesenen Dokumentart, nicht an ihrer Stelle](10-datenmodell/0074-erklaerte-uploadstufe-neben-gelesener-art.md) | entschieden | 2026-09-09 | ja | `supabase/migrations/0027_erklaerte_uploadstufe.sql`<br>`lib/server/belege.ts`<br>`app/api/belege/route.ts`<br>`app/anbindung/typen.ts`<br>`components/upload.tsx` |
| 0075 | [Die Kaltmiete ist eine Zeitreihe, und der Mieter trägt seine IBAN](10-datenmodell/0075-kaltmiete-als-zeitreihe-und-iban.md) | entschieden | 2026-09-09 | ja | `supabase/migrations/0028_kaltmiete_als_zeitreihe_und_iban.sql`<br>`lib/server/stammdaten.ts`<br>`tests/isolation.test.ts` |
| 0078 | [Ob ein Beleg Kosten tragen kann, sagt der Server je Zeile — nicht jede Liste für sich](10-datenmodell/0078-kostenbeleg-entscheidet-der-server.md) | entschieden | 2026-09-10 | ja | `lib/vertrag.ts`<br>`lib/server/belege.ts`<br>`app/anbindung/mock.ts`<br>`components/upload.tsx` |
| 0086 | [Der Rückweg einer Kostenposition trägt dieselbe Form wie der Hinweg](10-datenmodell/0086-der-rueckweg-traegt-die-form-des-hinwegs.md) | ersetzt | 2026-09-11 | — | `lib/vertrag.ts`<br>`lib/server/belege.ts`<br>`lib/server/bestaetigen.ts` |
| 0099 | [Die Umlagepraxis ist eine eigene Entscheidung je Haus, Kostenart und Jahr](10-datenmodell/0099-umlagepraxis-je-haus-kostenart-und-jahr.md) | entschieden | 2026-09-14 | ja | `supabase/migrations/0039_umlagepraxis_und_eigene_abrechnung.sql`<br>`lib/database.types.ts`<br>`tests/isolation.test.ts` |
| 0102 | [mietverhaeltnis_kostenart wird gefuellt oder geloescht, beides ist besser als der heutige Zustand](10-datenmodell/0102-mietverhaeltnis-kostenart-fuellen-oder-loeschen.md) | ersetzt | 2026-09-14 | — | `supabase/migrations/0001_initial_schema.sql`<br>`lib/database.types.ts`<br>`lib/beleg/mietvertrag-schema.json` |
| 0106 | [Die Umlageschluessel verursachung und umbauter_raum fehlen im Schema](10-datenmodell/0106-fehlende-umlageschluessel.md) | ersetzt | 2026-09-15 | — | `supabase/migrations/0001_initial_schema.sql`<br>`lib/katalog.ts`<br>`lib/vertrag.ts`<br>`lib/abrechnung/umlage.ts`<br>`docs/fachwissen/verteilerschluessel.md` |
| 0126 | [Die sonstige Miete wird geführt — der Betrag an der Mietstufe, die Bezeichnung am Mietverhältnis](10-datenmodell/0126-die-sonstige-miete-wird-gefuehrt.md) | ersetzt | 2026-09-19 | — | `supabase/migrations/0044_sonstige_miete.sql`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/mietanpassung.ts`<br>`lib/vertrag.ts`<br>`lib/server/einnahmen.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/mietvertrag-schema.json` |
| 0142 | [Ein Mietverhältnis trägt seine Mieter als Liste, sie tragen ihre Kontaktdaten, und jede Anzeige nennt sie beim Namen](10-datenmodell/0142-das-mietverhaeltnis-traegt-seine-mieter-als-liste.md) | entschieden | 2026-09-20 | ja | `lib/vertrag.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/einnahmen.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/uebernahme.ts` |
| 0157 | [Zahlungen werden über den Zeitraum summiert statt am Ende gesucht — und Einzelzahlungen schlagen die bestätigte Summe](10-datenmodell/0157-zahlungen-werden-summiert-und-nicht-gesucht.md) | entschieden | 2026-09-21 | — | `lib/server/pruefung.ts`<br>`lib/mietabgleich.ts`<br>`supabase/migrations/0021_zahlung_summe_einmalig.sql` |
| 0158 | [Was aus einer Anpassung geworden ist, steht nicht in der Spalte für die Antwort des Mieters](10-datenmodell/0158-der-ausgang-ist-eine-eigene-achse.md) | entschieden | 2026-09-21 | — | `supabase/migrations/0042_mietanpassung.sql`<br>`lib/mietanpassung.ts` |
| 0171 | [Zahlungen haben drei Stufen — Tag, Monat, Jahr — und nur die unterste wird gespeichert](10-datenmodell/0171-zahlungen-in-drei-stufen-gerechnet-nicht-gespeichert.md) | entschieden | 2026-09-22 | — | `supabase/migrations/0023_bankkonten_und_umsaetze.sql`<br>`supabase/migrations/0024_zahlung_regel_und_herkunft.sql`<br>`lib/finanzen/kennzahlen.ts`<br>`lib/server/finanzen.ts` |
| 0173 | [Die Übernahme hält je Feld fest, was gelesen wurde und was daraus wurde](10-datenmodell/0173-die-uebernahme-haelt-je-feld-fest-was-gelesen-und-was-daraus-wurde.md) | entschieden | 2026-09-22 | — | `supabase/migrations/0055_feldabgleich.sql`<br>`lib/beleg/abgleich.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/bestaetigen.ts`<br>`app/api/belege/[id]/feldabgleich/route.ts`<br>`components/feldabgleich.tsx` |
| 0181 | [Die mitvermietete Sache wird zur Liste, ihre Art kommt aus einem Katalog und ihre Lage bleibt Freitext](10-datenmodell/0181-die-mitvermietete-sache-wird-zur-liste.md) | entschieden | 2026-09-23 | ja | `supabase/migrations/0056_mitvermietetes.sql`<br>`lib/katalog.ts`<br>`lib/vertrag.ts`<br>`lib/modell.ts`<br>`lib/mietanpassung.ts`<br>`lib/server/einnahmen.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/beleg/mietvertrag-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/beleg/synonyme.json`<br>`components/mietverhaeltnisse-erfassung.tsx` |
| 0191 | [Was Geld oder Geschichte trägt, wird nicht mitgelöscht, und gespeicherte Zeilen werden geändert statt neu angelegt](10-datenmodell/0191-was-geld-oder-geschichte-traegt-wird-nicht-mitgeloescht.md) | entschieden | 2026-09-23 | ja | `supabase/migrations/0058_geschichte_bleibt.sql`<br>`lib/server/stammdaten.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/reihe.ts`<br>`lib/mietanpassung.ts`<br>`lib/vertrag.ts`<br>`tests/geschichte.test.ts`<br>`tests/stammdaten.test.ts`<br>`tests/mietanpassung.test.ts` |
| 0196 | [Eine neue feste Werteliste wird Prüfbedingung oder Katalogtabelle, kein Aufzählungstyp](10-datenmodell/0196-eine-neue-werteliste-wird-kein-aufzaehlungstyp.md) | entschieden | 2026-09-23 | — | `supabase/migrations/`<br>`scripts/schema.mjs` |
| 0206 | [Eine automatische Übernahme bleibt ungeprüft, bis ein Mensch sie bestätigt](10-datenmodell/0206-eine-automatische-uebernahme-bleibt-ungeprueft.md) | entschieden | 2026-09-24 | — | `supabase/migrations/0055_feldabgleich.sql`<br>`supabase/migrations/0064_ungepruefte_uebernahme.sql`<br>`lib/lesezustand.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/server/profil.ts`<br>`lib/server/abschluss.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/schnappschuss.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts` |
| 0234 | [Der Vermieter bestätigt die Art eines Dokuments als dritte Angabe neben erklärter und gelesener Art, und wo sie steht, gilt sie](10-datenmodell/0234-der-vermieter-bestaetigt-die-art-eines-dokuments.md) | entschieden | 2026-09-30 | — | `lib/server/belege.ts`<br>`lib/beleg/weiche.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/beleg/feldverzeichnis.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/abschluss.ts`<br>`lib/server/profil.ts`<br>`lib/server/protokoll.ts`<br>`lib/server/bestaetigte-art.ts`<br>`lib/server/dokument.ts`<br>`components/upload.tsx`<br>`components/pruefbildschirm.tsx`<br>`components/abrechnungspruefung.tsx`<br>`app/anbindung/typen.ts`<br>`supabase/migrations/0027_erklaerte_uploadstufe.sql` |
| 0240 | [Die Werte einer übernommenen eigenen Abrechnung berichtigt der Vermieter einzeln, jederzeit, und jede Berichtigung steht im Feldabgleich](10-datenmodell/0240-werte-einer-uebernommenen-abrechnung-einzeln-berichtigen.md) | entschieden | 2026-10-01 | — | `lib/server/eigene-abrechnung.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/abrechnung-uebernahme/route.ts` |
| 0255 | [Der Entwurf einer Rechnung liegt auf dem Server am Beleg und zählt nie](10-datenmodell/0255-der-entwurf-einer-rechnung-liegt-am-beleg-und-zaehlt-nie.md) | entschieden | 2026-10-02 | ja | `supabase/migrations/0079_entwurf_am_beleg.sql`<br>`lib/belegentwurf.ts`<br>`lib/server/belegentwurf.ts`<br>`app/api/belege/[id]/entwurf/route.ts`<br>`lib/server/belege.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`tests/belegentwurf.test.ts`<br>`tests/isolation.test.ts` |
| 0256 | [Die Antwort des Vermieters auf einen Hinweis liegt am Dokument, je Widerspruch, und gilt nur für diesen](10-datenmodell/0256-antworten-auf-hinweise-liegen-am-dokument.md) | entschieden | 2026-10-02 | ja | `supabase/migrations/0076_hinweis_antworten.sql`<br>`lib/beleg/hinweisantworten.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/server/hinweisantworten.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/wiedererkennung.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`lib/database.types.ts`<br>`app/api/belege/[id]/hinweisantwort/route.ts` |
| 0263 | [Haus und Wohnung einer übernommenen eigenen Abrechnung lassen sich berichtigen; die Verteilungsregeln aus dem Blatt fallen beim alten Haus weg, und dessen nächste Abrechnung sagt es](10-datenmodell/0263-haus-und-wohnung-einer-uebernommenen-abrechnung-berichtigen.md) | entschieden | 2026-10-02 | — | `lib/server/eigene-abrechnung.ts`<br>`lib/server/belege.ts`<br>`lib/server/pruefung.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/abrechnung-uebernahme/route.ts` |
| 0270 | [Ein Mietverhältnis wird beim Speichern an Kennung, Beginn oder Hauptmieter wiedererkannt](10-datenmodell/0270-ein-mietverhaeltnis-wird-auch-am-hauptmieter-wiedererkannt.md) | entschieden | 2026-10-04 | — | `lib/server/stammdaten.ts`<br>`lib/vertrag.ts`<br>`components/mietverhaeltnisse-erfassung.tsx`<br>`components/lueckenkarten.tsx` |
| 0272 | [Eine Einheit hat im selben Abrechnungszeitraum eine eigene Abrechnung je Nutzungszeitraum](10-datenmodell/0272-zwei-abrechnungen-einer-einheit-beim-mieterwechsel.md) | entschieden | 2026-10-04 | — | `lib/beleg/eigene-abrechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/praxis.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/` |
| 0277 | [Ein Dokument trägt neben dem Namen nach der Regel einen Namen von Hand und seinen Dateinamen; der Name von Hand gilt überall, leer setzt zurück](10-datenmodell/0277-ein-dokument-traegt-einen-namen-von-hand-neben-dem-namen-nach-der-regel.md) | entschieden | 2026-10-05 | ja | `supabase/migrations/0087_name_von_hand.sql`<br>`lib/beleg/benennung.ts`<br>`lib/server/belege.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`lib/database.types.ts`<br>`app/api/belege/[id]/name/route.ts` |
| 0291 | [Messdienstbeträge stehen je Wohnung oder je Nutzungszeitraum; je Zeitraum gehen sie an den Mieter, der dort wohnte, statt nach Tagen](10-datenmodell/0291-messdienstbetraege-je-nutzungszeitraum.md) | entschieden | 2026-10-05 | ja | `supabase/migrations/0090_messdienst_je_nutzungszeitraum.sql`<br>`lib/abrechnung/zeit.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/belege.ts`<br>`lib/belegentwurf.ts`<br>`lib/vertrag.ts`<br>`lib/mieterzeitraeume.ts`<br>`lib/server/belegentwurf.ts` |
| 0309 | [An einer übernommenen eigenen Abrechnung berichtigt der Vermieter jederzeit auch Kostenart und Schlüssel einer Zeile und trägt eine fehlende Zeile von Hand nach, und was er dabei wählt, gilt als Umlagepraxis des Hauses](10-datenmodell/0309-kostenart-und-fehlende-zeile-einer-uebernommenen-abrechnung-nachtragen.md) | entschieden | 2026-10-06 | — | `lib/server/eigene-abrechnung.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/abrechnung-uebernahme/route.ts`<br>`supabase/migrations/0097_zeile_von_hand.sql` |
| 0317 | [Die Antwort auf die Rückfrage zur Umlagefähigkeit liegt an der Kostenposition, ist beim Bestätigen Pflicht, und der Rückweg trägt weiter die Form des Hinwegs](10-datenmodell/0317-die-antwort-auf-die-rueckfrage-liegt-an-der-kostenposition.md) | entschieden | 2026-10-07 | — | `supabase/migrations/0100_klaerung_antwort.sql`<br>`lib/vertrag.ts`<br>`lib/klaerung.ts`<br>`lib/belegentwurf.ts`<br>`lib/server/belege.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/pruefung.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/mock.ts` |
| 0329 | [Ein Mietvertrag, den die Software ohne Blick übernimmt, gilt mit der Übernahme als geprüft; der Vermerk der automatischen Übernahme und der Abgleich ohne Blick bleiben, ein zweiter Abgleich entsteht nicht](10-datenmodell/0329-ein-ohne-blick-uebernommener-mietvertrag-gilt-als-geprueft.md) | entschieden | 2026-10-09 | — | `lib/server/uebernahme.ts`<br>`lib/server/abschluss.ts`<br>`tests/uebernahme.test.ts` |
| 0330 | [Ein entferntes Dokument lässt sich eine Viertelstunde lang vollständig zurückholen, und Entfernen fragt deshalb nicht mehr nach](10-datenmodell/0330-ein-entferntes-dokument-laesst-sich-zurueckholen.md) | entschieden | 2026-10-09 | — | `lib/server/belege.ts`<br>`lib/server/beiseite.ts`<br>`app/api/belege/[id]/route.ts`<br>`app/api/belege/[id]/aufteilen/route.ts` |
| 0331 | [Ein Mietverhältnis wird nur gelöscht, wenn es ausdrücklich zum Entfernen genannt ist; was in der Liste fehlt, bleibt stehen](10-datenmodell/0331-ein-mietverhaeltnis-wird-nur-auf-ausdruecklichen-wunsch-geloescht.md) | entschieden | 2026-10-09 | — | `lib/server/stammdaten.ts`<br>`app/api/einheiten/[id]/mietverhaeltnisse/route.ts` |
| 0339 | [Eine mitvermietete Sache wird nur angelegt, wenn sie eigenes Geld kostet oder eine eigene Abrechnung bekommt; alles andere wird an der Wohnung vermerkt, und vorgeschlagen wird nur, was im gelesenen Text eine Marke unmittelbar vor dem Wort trägt](10-datenmodell/0339-mitvermietetes-ohne-eigenes-geld-wird-an-der-wohnung-vermerkt.md) | entschieden | 2026-10-10 | — | `lib/beleg/pruefung.ts`<br>`lib/beleg/mietvertrag-schema.json`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/einnahmen.ts`<br>`lib/katalog.ts` |
| 0340 | [Die Wohnungsnummer aus dem Vertrag und die Nummer des Messdienstes stehen getrennt an der Wohnung, die zweite mit der Firma, die sie vergeben hat; der Name der Wohnung trägt keine Nummer und nie die Erläuterung eines Vordrucks](10-datenmodell/0340-wohnungsnummer-und-nummer-des-messdienstes-stehen-getrennt-an-der-wohnung.md) | entschieden | 2026-10-10 | — | `lib/beleg/mietvertrag-schema.json`<br>`lib/beleg/messdienst-schema.json`<br>`lib/beleg/wiedererkennung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/stammdaten.ts` |
| 0346 | [Ein eigener Garagenvertrag wird ein eigenes Mietverhältnis an einer Einheit der Art Garage, die bei keiner Verteilung zählt, und wird mit dem Mietverhältnis der Wohnung desselben Mieters verbunden](10-datenmodell/0346-ein-eigener-garagenvertrag-wird-ein-eigenes-mietverhaeltnis-verbunden-mit-dem-der-wohnung.md) | entschieden | 2026-10-12 | ja | `lib/abrechnung/umlage.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/stammdaten.ts`<br>`lib/vertrag.ts` |
| 0389 | [Vermieter im Vertrag und Absender einer Abrechnung werden gegen eine Liste bekannter Namen je Konto gehalten, jeder Name mit einer Rolle; die Antwort gilt je Name über alle Dokumente, und kein Fenster ändert das Profil](10-datenmodell/0389-bekannte-namen-je-konto-mit-rolle.md) | entschieden | 2026-10-16 | — | `lib/beleg/bekannte-namen.ts`<br>`lib/beleg/hinweisantworten.ts`<br>`lib/beleg/personen.ts`<br>`lib/server/bekannte-namen.ts`<br>`lib/server/fremde-vertraege.ts`<br>`lib/server/hinweisantworten.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/archiv.ts`<br>`lib/vertrag.ts`<br>`app/api/bekannte-namen/route.ts`<br>`app/api/bekannte-namen/[id]/route.ts`<br>`supabase/migrations/0134_bekannter_name.sql` |
| 0401 | [Ein sichtbar leeres Kästchen vor einer mitvermieteten Sache schlägt den Betrag daneben — die Sache wird nicht angelegt, und ein leichter Hinweis sagt es](10-datenmodell/0401-ein-sichtbar-leeres-kaestchen-schlaegt-den-betrag.md) | entschieden | 2026-10-18 | — | `lib/server/vertragsvorschlag.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/vertrag.ts` |
| 0416 | [An einer vereinheitlichten Anschrift trägt jede Stelle genau ein Haus, und ein während der Übernahme entstandenes Haus nimmt den Vertrag auf](10-datenmodell/0416-an-einer-anschrift-traegt-jede-stelle-genau-ein-haus.md) | entschieden | 2026-10-26 | — | `supabase/migrations/0145_eine_anschrift_je_stelle.sql`<br>`lib/anschrift.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/anschrift-berichtigen.ts`<br>`tests/uebernahme.test.ts`<br>`tests/anschrift.test.ts` |
| 0419 | [Die Antworten am Dokument werden bedingt geschrieben, nach einer Fassung, und eine Rückfrage lässt sich speichern, ohne den Vorschlag neu zu rechnen](10-datenmodell/0419-die-antworten-am-dokument-werden-bedingt-geschrieben.md) | entschieden | 2026-10-26 | — | `supabase/migrations/0146_fassung_der_antworten.sql`<br>`lib/server/antwortspalte.ts`<br>`lib/server/rueckfragen.ts`<br>`lib/server/hinweisantworten.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/archiv.ts`<br>`lib/vertrag.ts` |
| 0426 | [Erfasste Verursachung und umbauter Raum bekommen keinen eigenen Umlageschlüssel, das Enum bleibt bei acht Werten](10-datenmodell/0426-kein-schluessel-fuer-verursachung-und-umbauten-raum.md) | entschieden | 2026-10-28 | ja | `supabase/migrations/0001_initial_schema.sql`<br>`lib/katalog.ts`<br>`lib/vertrag.ts`<br>`lib/abrechnung/umlage.ts`<br>`docs/fachwissen/verteilerschluessel.md` |
| 0488 | [Die Antwort „Eingetragene behalten“ steht je Abrechnung und Mietverhältnis in abrechnung_pruefung, mit beiden verglichenen Beträgen im Schlüssel, und gilt, bis sich einer der beiden ändert](10-datenmodell/0488-eingetragene-vorauszahlung-behalten-gilt-bis-sich-ein-betrag-aendert.md) | entschieden | 2026-11-11 | — | `supabase/migrations/0157_vorauszahlung_behalten.sql`<br>`lib/vorauszahlungsvergleich.ts`<br>`lib/server/pruefung.ts`<br>`lib/vertrag.ts`<br>`app/api/objekte/[id]/pruefung/[jahr]/route.ts` |

### Fachlogik

| ID | Titel | Status | Entschieden | Fortgeschrieben | Betrifft |
|---|---|---|---|---|---|
| 0011 | [Zuweisung der Rundungsdifferenz bei der Umlage](20-fachlogik/0011-rundungsdifferenz.md) | ersetzt | 2026-08-05 | ja | `lib/abrechnung/geld.ts` |
| 0015 | [Der Kostenart-Katalog wird ausgeliefert und enthält auch nicht umlagefähige Positionen](20-fachlogik/0015-kostenart-katalog.md) | entschieden | 2026-08-07 | — | `supabase/migrations/0002_kostenart_katalog.sql`<br>`docs/fachwissen/umlage.md` |
| 0022 | [Die Eingabemaske und die Auffindbarkeit sollen sich je Kostenart unterscheiden](20-fachlogik/0022-eingabemaske-je-kostenart.md) | offen | 2026-08-21 | — | `lib/katalog.ts`<br>`app/erfassung.tsx`<br>`supabase/migrations/` |
| 0025 | [Die Rundungsdifferenz traegt der Vermieter, nicht die Mieter](20-fachlogik/0025-rundungsdifferenz-traegt-der-vermieter.md) | entschieden | 2026-08-24 | ja | `lib/abrechnung/geld.ts` |
| 0026 | [Den Leerstandsanteil traegt der Vermieter, bei Personenumlage zaehlt die leere Wohnung mit dem Hausdurchschnitt](20-fachlogik/0026-leerstand-traegt-der-vermieter.md) | entschieden | 2026-08-24 | ja | `lib/abrechnung/` |
| 0028 | [Mehrdeutige Kostenarten sollen moeglichst vom System entschieden werden statt vom Nutzer](20-fachlogik/0028-rueckfragen-moeglichst-selbst-entscheiden.md) | offen | 2026-08-24 | — | `lib/katalog.ts`<br>`app/erfassung.tsx` |
| 0029 | [Beim Einlesen von Vertraegen bleibt das alte Mietverhaeltnis stehen, der neue Mieter zieht am Folgetag ein](20-fachlogik/0029-uebergabetag-beim-einlesen.md) | entschieden | 2026-08-24 | — | `lib/abrechnung/zeit.ts` |
| 0031 | [Ein angebrochener Monat der Vorauszahlung wird nach Tagen geteilt und zugunsten des Mieters gerundet](20-fachlogik/0031-vorauszahlung-anteilig-nach-tagen.md) | entschieden | 2026-08-31 | ja | `lib/abrechnung/abrechnung.ts` |
| 0034 | [Der Pruefstatus einer Rechtsgrundlage steht an der Fachaussage, nicht als Marker im Code](20-fachlogik/0034-pruefstatus-an-der-fachaussage.md) | entschieden | 2026-09-01 | — | `AGENTS.md`<br>`docs/fachwissen/README.md`<br>`docs/entscheidungen/KARTE.md` |
| 0037 | [Die Konfidenz eines Belegs entsteht aus der Gegenrechnung, nicht aus der Selbstauskunft des Modells](20-fachlogik/0037-konfidenz-aus-der-gegenrechnung.md) | entschieden | 2026-09-01 | ja | `lib/beleg/pruefung.ts`<br>`lib/geld-text.ts`<br>`lib/beleg/messdienst-schema.json`<br>`tsconfig.json` |
| 0038 | [Eine E-Rechnung wird ausgelesen und nicht von einem Modell gelesen](20-fachlogik/0038-e-rechnungen-gehen-nicht-ans-modell.md) | entschieden | 2026-09-01 | ja | `lib/beleg/sortierung.ts` |
| 0040 | [Welche Dokumentarten das Extraktionsschema kennen soll](20-fachlogik/0040-welche-dokumentarten-das-schema-kennt.md) | ersetzt | 2026-09-02 | ja | `lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/rechnung-schema.json`<br>`lib/beleg/messdienst-schema.json`<br>`lib/beleg/pruefung.ts` |
| 0042 | [Die Sicherheit des Modells wird feldweise verankert und steht neben der Gegenrechnung, nicht in ihr](20-fachlogik/0042-feldweise-modellkonfidenz-neben-der-gegenrechnung.md) | entschieden | 2026-09-02 | ja | `lib/beleg/verankerung.ts`<br>`lib/beleg/rechnung-schema.json`<br>`scripts/messe-extraktion.mjs`<br>`scripts/vergleiche-laeufe.mjs` |
| 0056 | [Ein Beleg fuehrt vier Betraege und eine Steueraufteilung, nicht einen Betrag und einen Satz](20-fachlogik/0056-vier-betraege-statt-einem.md) | entschieden | 2026-09-02 | ja | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/pruefung.ts` |
| 0057 | [Vor dem Absenden werden Geometrie und Licht gemessen, die Bildpunkte bleiben unberuehrt](20-fachlogik/0057-bildguete-vor-dem-absenden.md) | entschieden | 2026-09-02 | ja | `lib/beleg/bildguete.ts`<br>`lib/beleg/ausrichtung.ts`<br>`lib/rechnen.ts` |
| 0058 | [Ein Stapel Aufnahmen wird an strukturellen Merkmalen zerlegt, nicht von einem Modell](20-fachlogik/0058-stapel-an-merkmalen-zerlegen.md) | ersetzt | 2026-09-02 | ja | `lib/beleg/gruppierung.ts`<br>`lib/beleg/ausrichtung.ts` |
| 0071 | [Ein Kontoauszug wird stufenweise gelesen, und was ein Modell daraus liest, ist ein Vorschlag](20-fachlogik/0071-wie-ein-kontoauszug-gelesen-wird.md) | entschieden | 2026-09-08 | ja | `lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/sortierung.ts`<br>`supabase/migrations/0025_umsatz_kennt_seinen_beleg.sql` |
| 0073 | [Die Einordnung ist ein eigener Durchgang, und eine Weiche schickt das Blatt an seinen Fragebogen](20-fachlogik/0073-einordnung-als-eigener-durchgang.md) | entschieden | 2026-09-09 | ja | `lib/beleg/weiche.ts`<br>`lib/beleg/einordnung-schema.json`<br>`lib/beleg/schemata.ts`<br>`lib/server/modell.ts`<br>`scripts/messe-extraktion.mjs` |
| 0081 | [Eine XML-Datei wird im Schritt Mietverträge abgewiesen, nicht als Widerspruch gemeldet](20-fachlogik/0081-eine-xml-ist-kein-mietvertrag.md) | entschieden | 2026-09-10 | ja | `lib/server/belege.ts`<br>`tests/belegroute.test.ts` |
| 0083 | [Die Verankerung läuft im Belegweg für jeden Fragebogen und wird je Extraktion abgelegt](20-fachlogik/0083-verankerung-fuer-jeden-fragebogen.md) | entschieden | 2026-09-11 | ja | `lib/beleg/verankerung.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/weiche.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0032_verankerung_je_extraktion.sql` |
| 0084 | [Eine nicht gelesene Kaltmiete wird von der Summenprobe gefangen, und Synonyme sagen dem Modell, wie ein Feld auf dem Blatt heißt](20-fachlogik/0084-eine-fehlende-kaltmiete-wird-gefangen.md) | entschieden | 2026-09-11 | ja | `lib/beleg/pruefung.ts`<br>`lib/beleg/summenprobe.ts`<br>`lib/beleg/synonyme.json`<br>`lib/beleg/schemata.ts`<br>`scripts/messe-extraktion.mjs` |
| 0085 | [Die Mietanpassung ist eine eigene Dokumentart mit eigenem Fragebogen, und jeder Betrag darauf wird zweimal gelesen, alt und neu](20-fachlogik/0085-die-mietanpassung-ist-eine-eigene-dokumentart.md) | entschieden | 2026-09-11 | ja | `lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/einordnung-schema.json`<br>`lib/beleg/rechnung-schema.json`<br>`lib/beleg/mietanpassung-schema.json`<br>`lib/beleg/weiche.ts`<br>`lib/beleg/schemata.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0033_dokumentart_mietanpassung.sql` |
| 0088 | [Mehrere Aufnahmen werden beim Lesen Blatt für Blatt zu einem Dokument verbunden, und was dabei entsteht, wird gezählt statt geschätzt](20-fachlogik/0088-mehrere-aufnahmen-werden-ein-dokument.md) | entschieden | 2026-09-11 | ja | `lib/beleg/gruppierung.ts`<br>`lib/beleg/seiten.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/server/dokument.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0034_beleg_seiten.sql`<br>`supabase/migrations/0035_beleg_policy_ohne_rekursion.sql` |
| 0089 | [Aus einem gelesenen Mietvertrag entsteht ein Vorschlag für die Stammdaten, und jedes Feld sagt, wie sicher es gelesen wurde](20-fachlogik/0089-aus-dem-vertrag-wird-ein-vorschlag.md) | entschieden | 2026-09-11 | ja | `lib/server/vertragsvorschlag.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/vertragsvorschlag/route.ts`<br>`supabase/migrations/0036_extraktion_gelesen.sql` |
| 0090 | [Die Wohnfläche ist am Mietvertrag kein Pflichtfeld und an der Wohnung keine Bedingung — verlangt wird sie erst dort, wo nach ihr verteilt wird](20-fachlogik/0090-die-wohnflaeche-wird-beim-rechnen-verlangt.md) | entschieden | 2026-09-11 | ja | `lib/beleg/feldverzeichnis.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0037_wohnflaeche_darf_fehlen.sql` |
| 0092 | [Der Vermieter sieht sein Blatt und bestätigt darauf — der Server zeigt die Stelle, schlägt das Haus vor und legt erst auf seine Handlung hin an](20-fachlogik/0092-der-bestaetigte-vertrag-findet-zur-wohnung.md) | ersetzt | 2026-09-12 | ja | `lib/beleg/bloecke.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/server/blatt.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/belege.ts`<br>`app/api/belege/[id]/blatt/route.ts`<br>`app/api/belege/[id]/uebernahme/route.ts`<br>`supabase/migrations/0038_blatt_und_uebernahme.sql` |
| 0095 | [Die Einnahmen des Zeitraums bekommen eine eigene Route an der Abrechnung](20-fachlogik/0095-die-einnahmen-bekommen-eine-eigene-route.md) | entschieden | 2026-09-13 | ja | `lib/server/einnahmen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`app/api/abrechnungen/[id]/einnahmen/route.ts`<br>`tests/einnahmen.test.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/index.ts` |
| 0098 | [Die eigene Betriebskostenabrechnung wird gelesen, und eine Kostenzeile entsteht aus ihr nie](20-fachlogik/0098-die-eigene-abrechnung-wird-gelesen.md) | entschieden | 2026-09-14 | ja | `lib/beleg/weiche.ts`<br>`lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/schemata.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/beleg/gruppierung.ts`<br>`lib/server/dokument.ts`<br>`lib/server/belege.ts` |
| 0100 | [Eine Pruefregel traegt ihre Rechtsgrundlage und schweigt, solange diese ungeprueft ist](20-fachlogik/0100-pruefregeln-tragen-ihre-grundlage.md) | entschieden | 2026-09-14 | ja | `lib/umlagepruefung.ts`<br>`lib/katalog.ts`<br>`docs/fachwissen/umlage.md`<br>`app/texte/hindernisse.ts` |
| 0101 | [Eine fremde Verteilung wird uebernommen und nicht nachgerechnet, und das Enum bleibt bei acht Werten](20-fachlogik/0101-geteilter-verteilerschluessel-ohne-platz.md) | entschieden | 2026-09-14 | ja | `lib/beleg/zuordnung.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/abrechnung/umlage.ts`<br>`supabase/migrations/0001_initial_schema.sql` |
| 0103 | [Eine zeitgewichtete Bezugsgroesse vom Blatt wird nie ein Stammdatum](20-fachlogik/0103-zeitgewichtete-bezugsgroesse-wird-kein-stammdatum.md) | entschieden | 2026-09-14 | ja | `lib/beleg/eigene-abrechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/praxis.ts`<br>`lib/abrechnung/abrechnung.ts` |
| 0105 | [Der Pruefstatus im Fachwissen ist belegt, sekundaer oder ungeprueft](20-fachlogik/0105-pruefstatus-dreiwertig.md) | entschieden | 2026-09-15 | ja | `docs/fachwissen/README.md`<br>`docs/fachwissen/umlage.md`<br>`docs/fachwissen/verteilerschluessel.md` |
| 0114 | [Wann ein Befund den Vermieter erreicht, entscheidet die Herkunft des Wertes](20-fachlogik/0114-wann-die-befunde-den-vermieter-erreichen.md) | entschieden | 2026-09-18 | ja | `lib/beleg/pruefung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/vertrag.ts` |
| 0115 | [Die gedruckte Seitenangabe bestimmt den Platz eines Blattes im Dokument](20-fachlogik/0115-woher-die-reihenfolge-der-blaetter-kommt.md) | entschieden | 2026-09-18 | ja | `lib/beleg/gruppierung.ts`<br>`lib/server/dokument.ts`<br>`lib/server/belege.ts`<br>`tests/dokumentreihenfolge.test.ts` |
| 0119 | [Eine gelesene Mietanpassung wird zur Stufe im Mietverhältnis](20-fachlogik/0119-die-mietanpassung-wird-zur-stufe.md) | entschieden | 2026-09-19 | — | `lib/mietanpassung.ts`<br>`lib/server/mietanpassung.ts`<br>`supabase/migrations/0042_mietanpassung.sql`<br>`app/api/belege/[id]/anpassungsvorschlag/route.ts`<br>`app/api/belege/[id]/anpassung/route.ts`<br>`app/api/mietanpassungen/[id]/zustimmung/route.ts`<br>`app/api/mietanpassungen/offen/route.ts` |
| 0123 | [Die Gesamtfläche des Hauses entfällt — der Nenner ist die Summe der Wohnungen](20-fachlogik/0123-die-gesamtflaeche-entfaellt.md) | entschieden | 2026-09-19 | — | `supabase/migrations/0043_gesamtflaeche_entfaellt.sql`<br>`lib/vertrag.ts`<br>`lib/server/stammdaten.ts`<br>`lib/modell.ts` |
| 0125 | [Die sonstige Miete wird gelesen, damit die Summenprobe stimmt — gespeichert wird sie noch nicht](20-fachlogik/0125-die-sonstige-miete-wird-gelesen.md) | entschieden | 2026-09-19 | ja | `lib/beleg/mietvertrag-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/synonyme.json` |
| 0127 | [Heizung und Warmwasser tragen je eine eigene Spanne, und die beiden Prozentsätze addieren sich nicht](20-fachlogik/0127-jede-anlage-traegt-ihre-eigene-spanne.md) | entschieden | 2026-09-19 | ja | `supabase/migrations/0001_initial_schema.sql`<br>`lib/server/stammdaten.ts`<br>`lib/umlagepruefung.ts`<br>`components/objektformular.tsx`<br>`components/pruefbildschirm.tsx`<br>`app/erfassung.tsx`<br>`docs/fachwissen/verteilerschluessel.md` |
| 0128 | [Der Verbrauchsanteil wandert aus der Einrichtung heraus — er ist eine Wahl und wird erst verlangt, wo er wirkt](20-fachlogik/0128-der-verbrauchsanteil-ist-eine-wahl.md) | entschieden | 2026-09-19 | — | `supabase/migrations/0045_verbrauchsanteil_darf_fehlen.sql`<br>`lib/modell.ts`<br>`lib/vertrag.ts`<br>`lib/umlagepruefung.ts`<br>`lib/server/stammdaten.ts`<br>`docs/fachwissen/heizkosten.md` |
| 0130 | [Eine doppelt erfasste Rechnung ist ein Hinweis und keine Sperre](20-fachlogik/0130-doppelte-rechnung-ist-ein-hinweis.md) | entschieden | 2026-09-19 | ja | `lib/doppelerfassung.ts`<br>`lib/vertrag.ts`<br>`lib/server/bestaetigen.ts` |
| 0146 | [Die bestätigte Praxis belegt den Schlüssel der Rechnung vor, und der Vermieter kann sie überstimmen](20-fachlogik/0146-die-bestaetigte-praxis-belegt-den-schluessel-der-rechnung-vor.md) | entschieden | 2026-09-20 | — | `lib/vertrag.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/umlagepraxis.ts`<br>`supabase/migrations/0046_bezugsgroesse_gesamt.sql` |
| 0148 | [Der Vermieter trägt den Vorwegabzug je Kostenart ein und nennt seine Quelle](20-fachlogik/0148-der-vermieter-traegt-den-vorwegabzug-ein-und-nennt-seine-quelle.md) | entschieden | 2026-09-21 | ja | `lib/abrechnung/umlage.ts`<br>`lib/rechnen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/vertrag.ts`<br>`docs/fachwissen/verteilerschluessel.md` |
| 0149 | [Die Heizungsart darf fehlen und kommt vom Messdienstblatt; die Eigentümergemeinschaft wird gefragt statt stillschweigend verneint](20-fachlogik/0149-die-heizungsart-darf-fehlen.md) | entschieden | 2026-09-21 | — | `supabase/migrations/0049_heizungsart_darf_fehlen.sql`<br>`lib/modell.ts`<br>`lib/vertrag.ts`<br>`lib/server/stammdaten.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/heizungsart-vorschlag.ts`<br>`components/pruefbildschirm.tsx` |
| 0151 | [Eine befristete Umlagefähigkeit wird zur Rückfrage, nicht zur Datumslogik](20-fachlogik/0151-befristete-umlagefaehigkeit-wird-gefragt.md) | entschieden | 2026-09-21 | — | `lib/katalog.ts`<br>`supabase/migrations/0050_kabelgebuehren_befristet.sql`<br>`docs/fachwissen/umlage.md` |
| 0152 | [Die Spanne des Verbrauchsanteils trägt keine Beanstandung, sondern höchstens eine Frage](20-fachlogik/0152-die-spanne-traegt-keine-beanstandung.md) | entschieden | 2026-09-21 | — | `lib/umlagepruefung.ts`<br>`docs/fachwissen/heizkosten.md` |
| 0155 | [Ein Befund sagt, worauf er beruht — und die Skala hat fünf Werte, nicht drei](20-fachlogik/0155-ein-befund-sagt-worauf-er-beruht.md) | entschieden | 2026-09-21 | — | `lib/beleg/pruefung.ts`<br>`lib/server/vertragsvorschlag.ts` |
| 0156 | [Eine Mietanpassung entsteht auch ohne Schreiben — und Zahlen ist keine Zustimmung, sondern höchstens das Ausbleiben einer Frage](20-fachlogik/0156-die-anpassung-entsteht-im-system-und-zahlen-ist-keine-zustimmung.md) | entschieden | 2026-09-21 | — | `lib/server/mietanpassung.ts`<br>`lib/mietabgleich.ts`<br>`supabase/migrations/0054_anpassung_ohne_schreiben.sql`<br>`docs/fachwissen/mietanpassung.md` |
| 0172 | [Zahlen ist Zustimmung, Nichtzahlen ist keine Ablehnung — die Achse ist unsymmetrisch](20-fachlogik/0172-zahlen-ist-zustimmung-nichtzahlen-keine-ablehnung.md) | entschieden | 2026-09-22 | — | `lib/mietanpassung.ts`<br>`lib/server/mietanpassung.ts` |
| 0189 | [Die Sammelposition Versicherung kommt in den Katalog und fragt, statt zu behaupten](20-fachlogik/0189-die-sammelposition-versicherung-fragt-statt-zu-behaupten.md) | ersetzt | 2026-09-23 | ja | `lib/katalog.ts`<br>`supabase/migrations/0057_kostenart_versicherungen_gesamt.sql`<br>`lib/beleg/praxis.ts`<br>`app/texte/proben.ts`<br>`lib/server/pruefung.ts`<br>`lib/umlagepruefung.ts`<br>`docs/fachwissen/umlage.md` |
| 0213 | [Der Server erkennt Haus und Wohnung eines Vertrags wieder, das jüngste begonnene Mietverhältnis ist das aktuelle, und zusammengelegt ist erst nach Bestätigung](20-fachlogik/0213-vertraege-einer-wohnung-werden-zusammengelegt.md) | ersetzt | 2026-09-28 | ja | `lib/beleg/wiedererkennung.ts`<br>`lib/server/wiedererkennung.ts`<br>`lib/beleg/bloecke.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/objektzuordnung.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/anschrift.ts`<br>`lib/server/blatt.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/server/belege.ts`<br>`lib/server/profil.ts`<br>`lib/vertrag.ts`<br>`components/pruefbildschirm.tsx`<br>`app/api/belege/[id]/blatt/route.ts`<br>`app/api/belege/[id]/uebernahme/route.ts`<br>`app/api/belege/[id]/frueherer-vertrag/route.ts`<br>`supabase/migrations/0038_blatt_und_uebernahme.sql`<br>`supabase/migrations/0060_zuordnungsabgleich_und_frueherer_vertrag.sql` |
| 0214 | [Die Kostenart wird auch in zusammengesetzten Wörtern erkannt, eine Sammelzeile bleibt offen, und der Vorschlag wird beim Übernehmen festgehalten](20-fachlogik/0214-kostenart-zusammensetzungen-und-gemerkter-vorschlag.md) | entschieden | 2026-09-28 | — | `lib/beleg/zuordnung.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/server/eigene-abrechnung.ts` |
| 0215 | [Eine Zeile der alten Abrechnung darf mehreren Kostenarten zugeordnet werden, mit einem Schlüssel für alle und ohne Vorankreuzen](20-fachlogik/0215-eine-zeile-mehrere-kostenarten.md) | ersetzt | 2026-09-28 | — | `lib/vertrag.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/beleg/praxis.ts`<br>`lib/umlagepraxis.ts`<br>`lib/umlagepruefung.ts` |
| 0218 | [Ein Blatt wird nur an ein Dokument gehängt, das es wirklich fortsetzt; entfernt wird genau eine Datei, und aufgeteilt wird von Hand](20-fachlogik/0218-angehaengt-wird-nur-was-fortsetzt.md) | entschieden | 2026-09-29 | ja | `lib/beleg/gruppierung.ts`<br>`lib/beleg/benennung.ts`<br>`lib/server/dokument.ts`<br>`lib/server/belege.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/route.ts`<br>`app/api/belege/[id]/aufteilen/route.ts` |
| 0219 | [Ein Wert gilt nur als gelesen, wenn er auf dem Blatt steht, und ein Hinweis sagt nur, was festgestellt ist](20-fachlogik/0219-gelesen-ist-was-auf-dem-blatt-steht.md) | ersetzt | 2026-09-29 | — | `lib/beleg/verankerung.ts`<br>`lib/beleg/bloecke.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/beleg/schreiben.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/mietvertrag-schema.json`<br>`lib/beleg/feldverzeichnis.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/mietanpassung.ts` |
| 0223 | [Haus und Wohnung werden auch über Stadtteil, Mieter und Zeitraum erkannt, dieselbe Person wird wiedererkannt, und ein ausgezogener Mieter hat einen Weg](20-fachlogik/0223-zuordnen-ueber-mieter-zeitraum-und-auszug.md) | entschieden | 2026-09-29 | — | `lib/beleg/wiedererkennung.ts`<br>`lib/beleg/personen.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/feldverzeichnis.ts`<br>`lib/server/wiedererkennung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`lib/beleg/objektzuordnung.ts`<br>`app/api/belege/[id]/uebernahme/route.ts`<br>`app/api/belege/[id]/frueherer-vertrag/route.ts`<br>`docs/fachwissen/wohnung-wiedererkennen.md` |
| 0226 | [Eine Mieterhöhung gehört zu dem Vertrag, dessen Miete sie ändert — erkannt an Anschrift, Empfänger und Datum, vorbelegt nur, wenn alle drei passen, und bestätigt mit dem Vertrag](20-fachlogik/0226-mieterhoehungen-gehoeren-zum-vertrag.md) | entschieden | 2026-09-29 | — | `lib/mietanpassung.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/vertragsanpassungen.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/rohfassung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/protokoll.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/mietanpassung-schema.json`<br>`lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/verankerung.ts`<br>`app/api/belege/[id]/anpassungsvorschlag/route.ts`<br>`app/api/belege/[id]/anpassung/route.ts`<br>`app/api/belege/[id]/uebernahme/route.ts` |
| 0227 | [Ein Mieterhöhungsschreiben ohne Wirkung ordnet die Software ins Archiv ein, berechnet gegen den heutigen Stand und ohne Zuordnung zu Mieter oder Mietverhältnis, mit dem Satz, dass niemand es geprüft hat — eines, zu dem kein Mietverhältnis gefunden wird, bleibt Aufgabe, alles im Archiv lässt sich zurückholen, und was der Vermieter zurückholt, ordnet sie nie wieder ein](20-fachlogik/0227-schreiben-ohne-wirkung-kommen-ins-archiv.md) | entschieden | 2026-09-30 | — | `lib/server/archiv.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/mietanpassung.ts`<br>`lib/anschrift.ts`<br>`lib/vertrag.ts`<br>`lib/server/protokoll.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`app/api/mietanpassungen/einstufung/route.ts`<br>`app/api/mietanpassungen/archiv/route.ts`<br>`app/api/belege/[id]/anpassung/route.ts`<br>`app/api/belege/[id]/zurueckholen/route.ts`<br>`supabase/migrations/0060_zuordnungsabgleich_und_frueherer_vertrag.sql`<br>`supabase/migrations/0069_zurueckgeholt.sql` |
| 0228 | [Anschriften werden in der ganzen Anwendung nach einer Regel verglichen — Straße und Hausnummer entscheiden, Postleitzahl und Ort bestätigen, und fremd ist eine Anschrift nur bei klar anderer Straße](20-fachlogik/0228-eine-regel-fuer-anschriften.md) | entschieden | 2026-09-30 | ja | `lib/anschrift.ts`<br>`lib/lesefehler.ts`<br>`lib/beleg/wiedererkennung.ts`<br>`lib/beleg/objektzuordnung.ts`<br>`lib/beleg/personen.ts`<br>`lib/mietanpassung.ts`<br>`lib/server/wiedererkennung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/vertrag.ts`<br>`app/api/objekte/anschrift/route.ts`<br>`docs/fachwissen/anschrift.md`<br>`docs/fachwissen/wohnung-wiedererkennen.md` |
| 0229 | [Die Abrechnungsfrist endet ein Jahr nach dem Zeitraum, und ein 29. Februar endet am 28. Februar](20-fachlogik/0229-abrechnungsfrist-im-schaltjahr.md) | entschieden | 2026-09-30 | — | `lib/abrechnung/zeit.ts`<br>`lib/server/pruefung.ts`<br>`lib/umlagepruefung.ts`<br>`supabase/migrations/0001_initial_schema.sql` |
| 0230 | [Nach Miteigentumsanteilen verteilt wird der Anteil des Vermieters, nicht der Betrag des ganzen Hauses](20-fachlogik/0230-nach-anteilen-verteilt-wird-der-anteil-des-vermieters.md) | entschieden | 2026-09-30 | — | `lib/abrechnung/umlage.ts`<br>`lib/katalog.ts` |
| 0232 | [Miteigentumsanteile dürfen vier Nachkommastellen tragen und werden genau gerechnet; fehlt einer, wo nach ihnen verteilt wird, rechnet der Server nicht](20-fachlogik/0232-miteigentumsanteile-mit-komma-werden-genau-gerechnet.md) | entschieden | 2026-09-30 | ja | `lib/server/abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/abrechnung/umlage.ts`<br>`lib/vertrag.ts`<br>`app/texte/serverhindernisse.ts` |
| 0235 | [Die Verträge der Einrichtung stehen nach Haus und Wohnung geordnet, der neueste zuerst, und ein Lesefehler der Straße wird über die Mehrheit der Dokumente vorgeschlagen](20-fachlogik/0235-vertraege-nach-haus-und-wohnung-und-mehrheit-der-anschrift.md) | entschieden | 2026-09-30 | — | `lib/server/wiedererkennung.ts`<br>`lib/beleg/wiedererkennung.ts`<br>`lib/anschrift.ts`<br>`lib/lesefehler.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/vertragsanpassungen.ts`<br>`lib/server/belege.ts`<br>`lib/vertragsordnung.ts`<br>`lib/server/vertragsordnung.ts`<br>`lib/server/uebernahme.ts`<br>`components/upload.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx` |
| 0236 | [Miete und Vorauszahlung ohne Schreiben — wer den gelesenen Betrag überschreibt, sagt, ob er berichtigt oder ob seitdem erhöht wurde, jeder Betrag zeigt seine Herkunft, und der heutige gilt nicht still seit Einzug](20-fachlogik/0236-miete-ohne-schreiben-herkunft-und-stichtag.md) | ersetzt | 2026-09-30 | — | `components/pruefbildschirm.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx`<br>`components/miete-anpassen.tsx`<br>`components/leseguete.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/server/vertragsanpassungen.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/mietanpassung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0028_kaltmiete_als_zeitreihe_und_iban.sql`<br>`supabase/migrations/0042_mietanpassung.sql`<br>`supabase/migrations/0068_herkunft_und_offener_stichtag.sql`<br>`lib/betragsherkunft.ts`<br>`lib/server/betragsherkunft.ts`<br>`lib/server/reihe.ts`<br>`app/api/objekte/[id]/abrechnung/[jahr]/vorauszahlung/route.ts` |
| 0241 | [Der Verbrauchsanteil eines Objekts wird aus Messdienstabrechnung und eigener Abrechnung vorgeschlagen, und weicht der gespeicherte Wert ab, ist das ein offener Punkt am Objekt](20-fachlogik/0241-verbrauchsanteil-wird-aus-den-abrechnungen-vorgeschlagen.md) | entschieden | 2026-10-01 | — | `lib/beleg/pruefung.ts`<br>`lib/beleg/messdienst-schema.json`<br>`lib/server/stammdaten.ts`<br>`lib/vertrag.ts` |
| 0242 | [Die Hausgeldabrechnung ist eine eigene Dokumentart, die wie eine Rechnung behandelt wird; je Zeile werden Gesamt und Anteil gelesen, und der Code rechnet nach, dass der Anteil übernommen ist](20-fachlogik/0242-hausgeldabrechnung-ist-eine-eigene-art-und-wird-wie-eine-rechnung-behandelt.md) | entschieden | 2026-10-01 | — | `lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/einordnung-schema.json`<br>`lib/beleg/rechnung-schema.json`<br>`lib/beleg/weiche.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/vertrag.ts` |
| 0245 | [Im Schritt „Betriebskostenabrechnung“ liegen nur die eigenen Abrechnungen an Mieter samt Anschreiben, alles mit Kosten gehört zu „Rechnungen“, und was dort trotzdem als Kostenart gelesen wird, ist ein Vorschlag, bis der Vermieter die Art bestätigt](20-fachlogik/0245-betriebskostenabrechnung-heisst-die-eigene-und-was-dort-kosten-traegt-wird-gefragt.md) | entschieden | 2026-10-01 | — | `lib/beleg/weiche.ts`<br>`lib/server/belege.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/bestaetigen.ts` |
| 0250 | [Der Wirtschaftsplan einer WEG ist eine eigene Dokumentart im Sperrfach; er wird als Unterlage abgelegt und nie als Kosten geführt, auch wenn er in der Stufe „Rechnungen“ hochgeladen wird](20-fachlogik/0250-der-wirtschaftsplan-ist-eine-eigene-art-und-traegt-nie-kosten.md) | entschieden | 2026-10-02 | — | `lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/einordnung-schema.json`<br>`lib/beleg/rechnung-schema.json`<br>`lib/server/belege.ts` |
| 0253 | [Beim Abflussprinzip genügt das Jahr der Zahlung, das genaue Datum ist freiwillig, und ohne jede Angabe hält die Abrechnung an](20-fachlogik/0253-beim-abflussprinzip-genuegt-das-jahr-der-zahlung.md) | ersetzt | 2026-10-02 | — | `lib/abfluss.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/finanzen.ts`<br>`lib/server/belegzahlung.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/belege.ts`<br>`lib/rechnen.ts`<br>`lib/modell.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/zahlung/route.ts`<br>`supabase/migrations/0077_bezahlt_im_jahr.sql` |
| 0257 | [Eine Einmalzahlung im Mietvertrag ist keine Miete, und eine Summe, die ohne genau eine Zeile aufgeht, ist eine Frage und kein Fehler](20-fachlogik/0257-einmalzahlungen-sind-keine-miete.md) | entschieden | 2026-10-02 | — | `lib/beleg/pruefung.ts`<br>`lib/beleg/einmalzahlung.ts`<br>`lib/beleg/mietvertrag-schema.json`<br>`lib/beleg/hinweisantworten.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`tests/einmalzahlung.test.ts` |
| 0259 | [Liegt für Objekt und Zeitraum eine Messdienstabrechnung vor, geht die Heizkostenzeile einer Hausgeldabrechnung nicht in die Betriebskostenabrechnung ein](20-fachlogik/0259-liegt-eine-messdienstabrechnung-vor-zaehlt-die-heizkostenzeile-des-hausgelds-nicht.md) | entschieden | 2026-10-02 | — | `lib/heizkostenvorrang.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/vertrag.ts` |
| 0260 | [Ein Bescheid oder eine Rechnung über 0,00 € ist eine Unterlage und kein Kostenbeleg](20-fachlogik/0260-ein-bescheid-ueber-null-euro-ist-eine-unterlage.md) | entschieden | 2026-10-02 | ja | `lib/server/belege.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/vertrag.ts` |
| 0262 | [Die Messdienstabrechnung ist in den Finanzen keine Ausgabe; sie verteilt Geld, das über andere Belege abgeflossen ist](20-fachlogik/0262-die-messdienstabrechnung-ist-in-den-finanzen-keine-ausgabe.md) | entschieden | 2026-10-02 | — | `lib/server/finanzen.ts`<br>`lib/vertrag.ts` |
| 0266 | [Der Vorwegabzug geht an die Einheit, die ihn verursacht, und der Rest nur an die übrigen](20-fachlogik/0266-der-vorwegabzug-geht-an-die-einheit-die-ihn-verursacht.md) | entschieden | 2026-10-04 | — | `lib/abrechnung/abrechnung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/vorwegabzug.ts`<br>`lib/vertrag.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts` |
| 0275 | [Ein selbst eingetragener Betrag ist die Berichtigung eines Lesefehlers, ohne Rückfrage — nur die Angabe „geändert ab“ legt eine spätere Stufe an](20-fachlogik/0275-ein-selbst-eingetragener-betrag-ist-eine-berichtigung.md) | entschieden | 2026-10-05 | — | `lib/betragsherkunft.ts`<br>`lib/server/betragsherkunft.ts`<br>`lib/server/uebernahme.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/uebernahme/route.ts`<br>`components/betragsfragen.tsx`<br>`components/pruefbildschirm.tsx` |
| 0278 | [Ist jedes Blatt einer Station gelesen, fügt ein Sprachmodell den Stapel zu Dokumenten zusammen; der Vorschlag der Regeln gilt ihm als Zeichen für das Zusammengehören, Blätter verschiedener Wohnungen kommen nie in ein Dokument, und fällt das Modell aus, gilt der Vorschlag der Regeln](20-fachlogik/0278-ein-gelesener-stapel-wird-von-einem-sprachmodell-zusammengefuegt.md) | ersetzt | 2026-10-05 | ja | `lib/beleg/zusammenfuegen.ts`<br>`lib/beleg/grenzsignale.ts`<br>`lib/beleg/gruppierung.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/server/dokument.ts`<br>`lib/server/belege.ts`<br>`lib/server/modell.ts`<br>`lib/server/upload.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/auslesen/route.ts`<br>`app/api/einrichtung/upload/lesestand/route.ts` |
| 0281 | [Ein Mietbetrag, der im gelesenen Text nicht steht, eine Stelle zweimal belegt oder die Summe anderer ist, wird nicht vorbelegt](20-fachlogik/0281-ein-betrag-eine-zeile.md) | entschieden | 2026-10-05 | — | `lib/beleg/vertragsangaben.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/server/vertragsvorschlag.ts` |
| 0284 | [Ob die Abrechnung die vereinbarte oder die geleistete Vorauszahlung abzieht, ist nicht entschieden](20-fachlogik/0284-vereinbarte-oder-geleistete-vorauszahlung-in-der-abrechnung.md) | ersetzt | 2026-10-05 | — | `lib/abrechnung/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/zahlungen.ts` |
| 0285 | [Wie sicher ein Wert gelesen ist, zählt je Zeile, an den Wörtern der Beschriftung und des Werts, nicht am Minimum über den ganzen Block](20-fachlogik/0285-lesesicherheit-je-zeile-nicht-je-block.md) | entschieden | 2026-10-05 | — | `lib/beleg/bloecke.ts`<br>`lib/lesezustand.ts`<br>`lib/server/blatt.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/beleg/wiedererkennung.ts` |
| 0286 | [Bei einer Sammelzeile sind die erkannten Kostenarten vorangekreuzt, und eine solche Zeile gilt als klar gelesen](20-fachlogik/0286-sammelzeile-ist-vorangekreuzt.md) | entschieden | 2026-10-05 | — | `lib/beleg/zuordnung.ts`<br>`lib/lesezustand.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/vertrag.ts` |
| 0288 | [Fehlt eine Angabe oder passt sie nicht zur Verteilung, hält die Abrechnung an und fragt, statt still weiterzurechnen](20-fachlogik/0288-fehlt-eine-angabe-haelt-die-abrechnung-an-statt-still-weiterzurechnen.md) | entschieden | 2026-10-05 | — | `lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/abrechnung/zeit.ts`<br>`lib/vertrag.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/personenzahl.ts`<br>`supabase/migrations/0091_umlage_trotz_nicht_umlagefaehig.sql` |
| 0289 | [Wasser und Abwasser gehen laut Messdienst; „Verbrauch“ heißt selbst abgelesene Kubikmeter je Wohnung](20-fachlogik/0289-wasser-laut-messdienst-verbrauch-heisst-selbst-abgelesene-kubikmeter.md) | entschieden | 2026-10-05 | ja | `lib/katalog.ts`<br>`supabase/migrations/0089_wasser_laut_messdienst.sql`<br>`lib/schluesselvorlage.ts`<br>`lib/umlagepraxis.ts`<br>`lib/server/abrechnung.ts`<br>`lib/abrechnung/umlage.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/abrechnung/zeit.ts`<br>`lib/server/verbrauchsmengen.ts`<br>`lib/menge.ts`<br>`lib/ausgang/angaben.ts`<br>`supabase/migrations/0092_verbrauchsmenge.sql` |
| 0290 | [Beim Leistungsprinzip zählt eine Rechnung nur mit dem Teil, der in das Abrechnungsjahr fällt, nach Tagen; Hausgeld und Messdienst fallen ungeteilt in das Jahr, in dem ihr Zeitraum endet](20-fachlogik/0290-leistungsprinzip-teilt-nach-tagen.md) | entschieden | 2026-10-05 | ja | `lib/abrechnung/zeit.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/bestaetigen.ts` |
| 0294 | [Haus, Wohnung, Mietverhältnis, Person und Vermieter werden an jeder Stelle nach derselben Regel erkannt, die Antwort ist sicher, nicht sicher oder mehrere, und nie wird still neu angelegt](20-fachlogik/0294-eine-erkennung-je-sache-ueberall-gleich.md) | entschieden | 2026-10-05 | ja | `lib/anschrift.ts`<br>`lib/beleg/wiedererkennung.ts`<br>`lib/beleg/personen.ts`<br>`lib/server/wiedererkennung.ts`<br>`lib/server/belege.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/anschrift-berichtigen.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/beleg/objektzuordnung.ts`<br>`lib/server/abgeloest.ts`<br>`lib/eigene-abrechnung-zusammenfassung.ts`<br>`lib/mietanpassung.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/vertragsordnung.ts` |
| 0296 | [Abschlagsrechnung und Mahnung tragen keine eigenen Kosten; fehlt die Rechnung, zu der sie gehören, hält die Abrechnung an](20-fachlogik/0296-abschlag-und-mahnung-tragen-keine-eigenen-kosten.md) | entschieden | 2026-10-06 | ja | `lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/abschlag.ts`<br>`lib/vertrag.ts` |
| 0300 | [Die Miteigentumsanteile werden schon aus der alten Betriebskostenabrechnung gelesen und an Haus und Wohnung als Vorschlag geführt](20-fachlogik/0300-miteigentumsanteile-aus-der-alten-abrechnung-als-vorschlag.md) | entschieden | 2026-10-06 | — | `lib/beleg/eigene-abrechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/vertrag.ts` |
| 0301 | [Eine Messdienstabrechnung wird aus der Lesung vorbelegt, je Wohnung und Nutzungszeitraum, und eine Zeile, die keiner Wohnung sicher gehört, bleibt offen](20-fachlogik/0301-messdienstabrechnung-wird-aus-der-lesung-vorbelegt.md) | entschieden | 2026-10-06 | — | `lib/beleg/messdienst-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/vertrag.ts` |
| 0302 | [Zwei Dokumente derselben Station werden von Hand verbunden; die festen Grenzen sind dabei ein Hinweis und keine Sperre](20-fachlogik/0302-zwei-dokumente-werden-von-hand-verbunden.md) | ersetzt | 2026-10-06 | — | `lib/server/zusammenfuegen.ts`<br>`app/api/belege/[id]/verbinden/route.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts` |
| 0303 | [Die Abrechnung zieht die geleistete Vorauszahlung ab; fehlt die Angabe, hält sie an und fragt](20-fachlogik/0303-die-abrechnung-zieht-die-geleistete-vorauszahlung-ab.md) | entschieden | 2026-10-06 | ja | `lib/abrechnung/abrechnung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/zahlungen.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts`<br>`lib/vertrag.ts` |
| 0304 | [Eine alte Abrechnung, die nicht übernommen ist, ist im Schritt Prüfen ein Hinweis und keine Pflicht](20-fachlogik/0304-liegengebliebene-alte-abrechnung-ist-ein-hinweis.md) | entschieden | 2026-10-06 | ja | `lib/server/abrechnung.ts`<br>`lib/vertrag.ts` |
| 0305 | [Die Personen im Objekt werden aus den geprüften Mietverträgen nur als Summe vorgeschlagen, die an jedem Tag des Zeitraums gilt](20-fachlogik/0305-personen-im-objekt-aus-den-mietvertraegen-nur-als-feste-summe.md) | entschieden | 2026-10-06 | ja | `lib/server/personen-im-objekt.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/vertrag.ts`<br>`components/abrechnungspruefung.tsx` |
| 0310 | [Ein Blatt, dessen Lesen auch nach allen Wiederholungen gescheitert ist, hält seine Station nicht mehr an; der Rest wird zusammengefügt und übernommen, und das Blatt bleibt als offener Punkt für sich stehen](20-fachlogik/0310-ein-endgueltig-gescheitertes-blatt-haelt-seine-station-nicht-an.md) | entschieden | 2026-10-06 | ja | `lib/server/upload.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/server/station.ts`<br>`lib/server/ungelesen.ts`<br>`lib/server/profil.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/auslesen/route.ts`<br>`app/api/einrichtung/upload/lesestand/route.ts` |
| 0312 | [Der Absender einer eigenen Abrechnung wird nach derselben Regel wie der Vermieter im Vertrag erkannt, und eine andere Schreibweise des eigenen Namens ändert das Profil nicht](20-fachlogik/0312-absender-der-abrechnung-wie-der-vermieter-im-vertrag-erkannt.md) | entschieden | 2026-10-06 | — | `lib/server/eigene-abrechnung.ts`<br>`lib/beleg/personen.ts`<br>`lib/beleg/hinweisantworten.ts`<br>`components/abgleich-absender.tsx` |
| 0314 | [Das Kassenzeichen eines Bescheids ist ein eigenes Feld und zählt für den Doppelverdacht nie; der Verdacht kommt gebündelt mit dem Dokument](20-fachlogik/0314-kassenzeichen-eines-bescheids-zaehlt-nicht-fuer-das-doppel.md) | ersetzt | 2026-10-07 | ja | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/doppelerfassung.ts`<br>`lib/server/doppelverdacht.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts` |
| 0321 | [Die Art eines Dokuments bestimmt ein Textmodell aus dem gelesenen Text aller Seiten; eine feste Regel macht aus einem Schreiben des Vermieters an den Mieter ohne Kostenaufstellung mit Änderung ab Stichtag eine Mietanpassung, und der Fragebogen weist nicht mehr ab](20-fachlogik/0321-die-art-eines-dokuments-bestimmt-ein-textmodell-aus-dem-gelesenen-text.md) | entschieden | 2026-10-07 | — | `lib/beleg/verarbeitung.ts`<br>`lib/beleg/weiche.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/server/modell.ts`<br>`lib/beleg/einordnung-schema.json` |
| 0322 | [Das Textmodell aus ADR 0321 nennt auch die Anschrift des Hauses, um das es im Dokument geht, nie die des Absenders oder Empfängers; liest der Fragebogen selbst eine, gilt der Fragebogen](20-fachlogik/0322-das-textmodell-nennt-auch-die-anschrift-des-hauses.md) | entschieden | 2026-10-07 | — | `lib/beleg/verarbeitung.ts`<br>`lib/server/modell.ts`<br>`lib/server/belege.ts`<br>`lib/anschrift.ts` |
| 0323 | [Nennt eine alte Abrechnung die Personenzahl einer Wohnung für ein ganzes Jahr, trägt der Server sie als Stufe ab Beginn dieses Jahres ein, vor der Zahl aus dem Vertrag, mit ihrer Herkunft und nur unter drei Bedingungen](20-fachlogik/0323-die-personenzahl-der-wohnung-aus-der-alten-abrechnung-wird-still-eingetragen.md) | ersetzt | 2026-10-07 | — | `lib/personen-aus-abrechnung.ts`<br>`lib/server/personenzahl.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/reihe.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts` |
| 0324 | [Der Name des Mieters wird auf der Messdienstabrechnung und auf der eigenen Abrechnung gelesen und dient allein dazu, die Wohnung zu finden; gespeichert wird er nur in der Lesung](20-fachlogik/0324-der-name-des-mieters-wird-gelesen-und-findet-die-wohnung.md) | entschieden | 2026-10-07 | — | `lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/rechnung-schema.json`<br>`lib/beleg/messdienst-schema.json`<br>`lib/beleg/eigene-abrechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/mietername.ts`<br>`lib/server/mietername.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/server/belegentwurf.ts`<br>`app/api/belege/[id]/entwurf/route.ts`<br>`app/anbindung/http.ts`<br>`lib/eigene-abrechnung-zusammenfassung.ts`<br>`lib/server/eigene-abrechnung.ts` |
| 0325 | [Spricht die eigene Abrechnung eine Änderung der Vorauszahlung aus, wird sie gelesen und als neue Stufe am Mietverhältnis der Abrechnung vorgeschlagen, die der Vermieter mit einem Klick bestätigt; ohne passendes Mietverhältnis ist sie eine Aufgabe, und der Monatsbetrag ist nie die Vorauszahlung des Zeitraums](20-fachlogik/0325-eine-aenderung-der-vorauszahlung-in-der-eigenen-abrechnung-wird-als-stufe-vorgeschlagen.md) | entschieden | 2026-10-07 | — | `lib/beleg/eigene-abrechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/art.ts`<br>`lib/vorauszahlungsaenderung.ts`<br>`lib/server/vorauszahlungsaenderung.ts`<br>`lib/mietername.ts`<br>`app/api/belege/[id]/vorauszahlungsaenderung/route.ts`<br>`app/api/vorauszahlungsaenderungen/route.ts`<br>`app/anbindung/http.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0106_vorauszahlung_aus_abrechnung_einmal.sql` |
| 0336 | [Ein Vormieter wird als beendetes Mietverhältnis übernommen, solange eine Abrechnung ihn brauchen kann, und sonst zugeklappt; die Grenze richtet sich nach dem Abrechnungsjahr des Hauses, und sein Auszugstag hält erst die Abrechnung auf](20-fachlogik/0336-der-vormieter-wird-uebernommen-solange-eine-abrechnung-ihn-brauchen-kann.md) | entschieden | 2026-10-10 | — | `lib/beleg/wiedererkennung.ts`<br>`lib/server/wiedererkennung.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/eigene-abrechnung.ts` |
| 0338 | [Die Personenzahl wird nicht beim Einrichten gefragt, sondern bei jeder Abrechnung, die nach Personen verteilt, einmal für alle Mietverhältnisse; eine alte Abrechnung belegt sie für genau ihren Zeitraum](20-fachlogik/0338-die-personenzahl-wird-bei-der-abrechnung-gefragt.md) | entschieden | 2026-10-10 | — | `lib/personen-aus-abrechnung.ts`<br>`lib/server/personenzahl.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/stammdaten.ts` |
| 0341 | [Eine Pacht wird als Kaltmiete gelesen und eine vereinbarte Mehrwertsteuer nur gemeldet; ein eigener Garagenvertrag wird eine Sache mit Betrag am Mietverhältnis desselben Mieters, und ohne ein solches wird er nicht angelegt](20-fachlogik/0341-pacht-ist-miete-und-ein-garagenvertrag-gehoert-an-die-wohnung-desselben-mieters.md) | entschieden | 2026-10-10 | — | `lib/beleg/mietvertrag-schema.json`<br>`lib/beleg/synonyme.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/stammdaten.ts` |
| 0342 | [Nennt ein Mietvertrag mehrere Flächen, ist die Wohnfläche die als Wohnfläche oder als Größe der Wohnung bezeichnete, nie die beheizte; passt keine Bezeichnung, ist sie nicht klar gelesen, und eine abweichende Fläche in einer eigenen Abrechnung wird gemeldet](20-fachlogik/0342-als-wohnflaeche-gilt-die-groesse-der-wohnung-nicht-die-beheizte-flaeche.md) | entschieden | 2026-10-10 | — | `lib/beleg/mietvertrag-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/eigene-abrechnung.ts` |
| 0343 | [In einem Vertrag in Mark bekommen Kaltmiete, Vorauszahlungen und die Beträge der Sachen die Umrechnung als Vorschlag am leeren Feld, wo das Markzeichen an der Zahl steht; ohne Eingabe bleibt das Feld leer](20-fachlogik/0343-mietbetraege-in-mark-bekommen-die-umrechnung-als-vorschlag.md) | entschieden | 2026-10-10 | — | `lib/beleg/pruefung.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/lesezustand.ts`<br>`lib/abrechnung/geld.ts` |
| 0344 | [Bei Betriebs- und Heizkosten in einem Betrag gilt das Betriebskostenfeld, ist es leer, das Heizkostenfeld, und nichts wird zusammengezählt; ist eine Vorauszahlung als Summe geleert, gilt die andere als nicht klar gelesen](20-fachlogik/0344-ein-gemeinsamer-betrag-nimmt-das-betriebskostenfeld-sonst-das-heizkostenfeld.md) | entschieden | 2026-10-10 | — | `lib/vertrag.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/vertragsanpassungen.ts` |
| 0347 | [Kostenzeilen derselben Kostenart und desselben Lieferanten werden vor dem Verteilen zu einer Zeile zusammengefasst, beim Messdienst auch Grund- und Verbrauchskosten](20-fachlogik/0347-kostenzeilen-derselben-kostenart-und-desselben-lieferanten-werden-vor-dem-verteilen-zusammengefasst.md) | ersetzt | 2026-10-13 | — | `lib/abrechnung/zusammenfassen.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/kostenzeilen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/schnappschuss.ts`<br>`lib/server/getroffene-fassungen.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts` |
| 0352 | [Ein Dokument, das mit Objekt hochgeladen wird, durchläuft die Erkennung trotzdem; nennt es sicher ein anderes Haus als seine Objektanschrift, wird es diesem zugeordnet, mit Hinweis und Weg zurück](20-fachlogik/0352-ein-vorbelegtes-objekt-wird-weiter-erkannt.md) | entschieden | 2026-10-13 | — | `lib/server/belege.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/anschrift.ts`<br>`lib/beleg/objektzuordnung.ts` |
| 0355 | [Beim Abflussprinzip wird nach dem Monat der Zahlung gefragt und nicht nach dem Abrechnungsjahr, eine Rechnung, die nach ihrem Rechnungsdatum in ein anderes Jahr fällt, wird genannt, und die Vollständigkeitsprüfung zählt nach derselben Regel wie die Abrechnung](20-fachlogik/0355-beim-abflussprinzip-wird-nach-dem-monat-der-zahlung-gefragt.md) | entschieden | 2026-10-14 | — | `lib/abfluss.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/finanzen.ts`<br>`lib/server/belegzahlung.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/zahlung/route.ts` |
| 0356 | [Eine eigene Abrechnung findet ihre Wohnung über den Namen des Mieters, sonst über die Lage; fehlt der Wohnung die Fläche, wird die der Abrechnung bei hoher Sicherheit still übernommen und sonst vorgeschlagen, und die Vorauszahlung wird auch ohne eingetragene Wohnung verglichen](20-fachlogik/0356-die-eigene-abrechnung-findet-ihre-wohnung-und-bringt-die-flaeche-mit.md) | entschieden | 2026-10-14 | ja | `lib/eigene-abrechnung-zusammenfassung.ts`<br>`lib/mietername.ts`<br>`lib/beleg/wiedererkennung.ts`<br>`lib/wohnflaeche.ts`<br>`lib/vorauszahlungsvergleich.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts` |
| 0357 | [Eine Direktzuordnung kann an mehrere Wohnungen gehen, jede mit ihrem Anteil; die Anteile kommen aus der alten Abrechnung derselben Kostenart, sonst vom Vermieter, und gemerkt werden sie je Haus, Kostenart und Wohnung](20-fachlogik/0357-eine-direktzuordnung-geht-an-mehrere-wohnungen-mit-anteilen.md) | entschieden | 2026-10-14 | — | `lib/abrechnung/umlage.ts`<br>`lib/abrechnung/geld.ts`<br>`lib/schluesselvorlage.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/vertrag.ts` |
| 0360 | [Ergibt der Abrechnungsdienst einer Hausgeldabrechnung auf den Cent die Verbrauchserfassung der Messdienstabrechnung desselben Zeitraums, schlägt die Rückfrage vor, ihn nicht umzulegen, und nennt beide Beträge](20-fachlogik/0360-abrechnungsdienst-gleich-der-verbrauchserfassung-wird-nicht-umgelegt.md) | entschieden | 2026-10-14 | — | `lib/abrechnungsdienst.ts`<br>`lib/beleg/messdienst-schema.json`<br>`lib/klaerung.ts`<br>`lib/beleg/zuordnung.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/vertrag.ts` |
| 0362 | [Auch Blätter ohne Station werden gleichzeitig gelesen und suchen beim Lesen keinen Anschluss; sind alle gelesen, fügt ein Sprachmodell sie zusammen wie eine Station, und vorher wird keines ohne Klick übernommen](20-fachlogik/0362-blaetter-ohne-station-werden-nach-dem-lesen-zusammengefuegt.md) | entschieden | 2026-10-14 | — | `lib/server/lesen.ts`<br>`lib/server/dokument.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/server/belege.ts`<br>`lib/beleg/zusammenfuegen.ts`<br>`lib/beleg/grenzsignale.ts`<br>`lib/beleg/gruppierung.ts`<br>`lib/beleg/lesezustand.ts`<br>`lib/server/modell.ts`<br>`lib/server/upload.ts`<br>`lib/server/ungelesen.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/auslesen/route.ts`<br>`app/api/einrichtung/upload/abschluss/route.ts`<br>`app/api/einrichtung/upload/lesestand/route.ts` |
| 0364 | [Fehlende Umlautpunkte zählen beim Vergleich von Anschriften nicht — „Lowenwiesen“ ist „Löwenwiesen“, ohne dass ein Lesefehler verbraucht ist](20-fachlogik/0364-fehlende-umlautpunkte-zaehlen-beim-anschriftvergleich-nicht.md) | entschieden | 2026-10-14 | — | `lib/anschrift.ts`<br>`docs/fachwissen/anschrift.md` |
| 0365 | [Ein Duplikat trägt seinen Hinweis an jedem Exemplar, das der Vermieter nicht bestätigt hat, nicht nur am späteren; ohne Klick zählt bei derselben Datei nur das zuerst hochgeladene, bei einem vermuteten Duplikat keines](20-fachlogik/0365-ein-duplikat-traegt-seinen-hinweis-an-jedem-unbestaetigten-exemplar.md) | entschieden | 2026-10-14 | — | `lib/doppelerfassung.ts`<br>`lib/server/dieselbe-datei.ts`<br>`lib/server/doppelverdacht.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/server/belege.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/beleg/rechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/vertrag.ts` |
| 0370 | [Zeilen einer Rechnung lassen sich in der Maske zusammenfassen, wenn sie dieselbe Kostenart und denselben Schlüssel tragen und in dasselbe Abrechnungsjahr fallen; gelesen wird weiter je Zeile des Blattes](20-fachlogik/0370-zeilen-einer-rechnung-lassen-sich-in-der-maske-zusammenfassen.md) | ersetzt | 2026-10-15 | — | `lib/rechnen.ts`<br>`lib/abfluss.ts`<br>`lib/vertrag.ts`<br>`lib/zeilenzusammenfassung.ts` |
| 0371 | [Kostenzeilen derselben Kostenart werden vor dem Verteilen zu einer Zeile zusammengefasst, gleich von welchem Lieferanten, der Brief an den Mieter nennt keinen Lieferanten, und sein Kopf sagt jede Angabe einmal](20-fachlogik/0371-kostenzeilen-derselben-kostenart-werden-zusammengefasst-und-der-brief-nennt-keinen-lieferanten.md) | entschieden | 2026-10-15 | — | `lib/abrechnung/zusammenfassen.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/kostenzeilen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/schnappschuss.ts`<br>`lib/server/getroffene-fassungen.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts` |
| 0372 | [Steht eine Rechnung schon als Posten in der Heizkostenabrechnung des Messdienstes, geht sie nicht zusätzlich in die Betriebskostenabrechnung ein; der Vermieter sieht es und kann sie doch umlegen](20-fachlogik/0372-eine-rechnung-die-schon-in-der-heizkostenabrechnung-steht-wird-nicht-zusaetzlich-umgelegt.md) | ersetzt | 2026-10-15 | — | `lib/heizkostenvorrang.ts`<br>`lib/beleg/messdienst-schema.json`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts` |
| 0375 | [Zeilen einer Rechnung lassen sich in der Maske zusammenfassen, wenn sie dieselbe Kostenart und denselben Schlüssel tragen und in dasselbe Abrechnungsjahr fallen oder genau denselben Leistungszeitraum haben](20-fachlogik/0375-zeilen-mit-demselben-leistungszeitraum-lassen-sich-auch-ueber-die-jahresgrenze-zusammenfassen.md) | entschieden | 2026-10-15 | — | `lib/zeilenzusammenfassung.ts`<br>`lib/rechnen.ts`<br>`lib/abfluss.ts`<br>`lib/vertrag.ts` |
| 0376 | [Steht eine Rechnung schon als Posten in der Heizkostenabrechnung des Messdienstes, geht sie nicht zusätzlich in die Betriebskostenabrechnung ein; im Zweifel zwischen mehreren Rechnungen wählt der Vermieter, und er kann jede doch umlegen](20-fachlogik/0376-eine-rechnung-im-messdienst-wird-nicht-doppelt-umgelegt-im-zweifel-waehlt-der-vermieter.md) | entschieden | 2026-10-15 | — | `lib/heizkostenvorrang.ts`<br>`lib/beleg/messdienst-schema.json`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts` |
| 0390 | [Eine sicher andere Wohnung und ein sicher anderes Haus entstehen beim Mietvertrag ohne Frage, gefragt wird nur, was unklar ist; die Postleitzahl kommt aus den Dokumenten desselben Hauses, ein Ortsteil derselben Stadt ist kein Hinweis, und die gelesene Etage wird nicht mehr übernommen](20-fachlogik/0390-andere-wohnung-und-anderes-haus-ohne-frage.md) | entschieden | 2026-10-16 | — | `lib/beleg/wiedererkennung.ts`<br>`lib/server/wiedererkennung.ts`<br>`lib/rueckfragen.ts`<br>`lib/server/rueckfragen.ts`<br>`lib/anschrift.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/beleg/__tests__/vertragsangaben.test.ts`<br>`lib/beleg/wohnungsnummer.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/vertragsordnung.ts`<br>`lib/server/uebernahme.ts`<br>`lib/vertragsordnung.ts`<br>`docs/fachwissen/wohnung-wiedererkennen.md`<br>`docs/fachwissen/anschrift.md` |
| 0392 | [Jeder Brief einer Mieterhöhung bleibt eine eigene Mietanpassung — zwei Briefe mit verschiedenem Datum werden nie zusammengefügt, eine Datei mit zwei Briefen bleibt ganz, und die heutige Miete wird aus dem letzten Schreiben vorbelegt; eine Erhöhung ohne Stichtag fragt immer „Ab wann?“](20-fachlogik/0392-erhoehungsschreiben-je-brief.md) | entschieden | 2026-10-16 | — | `lib/beleg/zusammenfuegen.ts`<br>`lib/beleg/seiten.ts`<br>`lib/beleg/briefe.ts`<br>`lib/beleg/mietanpassung-schema.json`<br>`lib/server/dokument.ts`<br>`lib/beleg/schreiben.ts`<br>`lib/mietanpassung.ts`<br>`lib/abrechnungsjahr.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/vertragsanpassungen.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/uebernahme.ts`<br>`lib/rueckfragen.ts`<br>`supabase/migrations/0135_brief_der_mietanpassung.sql` |
| 0393 | [Die Abweichung vom Soll in den Finanzen hält das Eingegangene gegen das Soll der begonnenen Monate bis heute, und in der Summe mehrerer Häuser zählen nur Häuser mit erfassten Zahlungen](20-fachlogik/0393-abweichung-vom-soll-nach-begonnenen-monaten.md) | entschieden | 2026-10-16 | — | `lib/finanzen/kennzahlen.ts`<br>`lib/server/finanzen.ts` |
| 0398 | [Die Finanzen teilen Kosten über die Grenze des Abrechnungsjahres wie die Abrechnung, aber ohne verlorenen Cent, zählen Abschlag und Mahnung nur, solange ihre Rechnung fehlt, nennen einen unbestätigten Vertrag, auch den einer Garage, statt ihn still mitzuzählen, und rechnen ein Darlehen im Monat der Auszahlung nur mit dem Zins ab dem Tag der Auszahlung](20-fachlogik/0398-die-finanzen-zaehlen-kosten-wie-die-abrechnung-und-ein-darlehen-ab-dem-tag-der-auszahlung.md) | entschieden | 2026-10-18 | — | `lib/server/finanzen.ts`<br>`lib/finanzen/kennzahlen.ts`<br>`lib/finanzen/__tests__/kennzahlen.test.ts`<br>`lib/server/abrechnung.ts`<br>`lib/abschlag.ts`<br>`lib/abrechnung/zeit.ts`<br>`lib/server/schnappschuss.ts`<br>`lib/vertrag.ts`<br>`lib/vertrag-unbestaetigt.ts` |
| 0402 | [Ein Rabatt auf einer Rechnung ist eine eigene Kostenzeile mit Minus in derselben Kostenart, bei mehreren Kostenarten anteilig auf sie verteilt; steht nur ein Prozentsatz da, rechnet das System den Betrag im Kern und schlägt ihn mit „prüfen“ vor](20-fachlogik/0402-ein-rabatt-ist-eine-eigene-kostenzeile-mit-minus.md) | entschieden | 2026-10-18 | — | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/abrechnung/geld.ts`<br>`lib/vertrag.ts` |
| 0407 | [Klar gelesene Mieterhöhungsschreiben und neue Vorauszahlungen werden ohne Klick übernommen, und die Zustimmung des Mieters gilt als erteilt](20-fachlogik/0407-klar-gelesene-mieterhoehungen-und-vorauszahlungen-werden-uebernommen-und-die-zustimmung-gilt-als-erteilt.md) | entschieden | 2026-10-20 | — | `lib/mietanpassung.ts`<br>`lib/server/schreiben-selbst-anwenden.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/archiv.ts`<br>`lib/server/lesen.ts`<br>`app/api/belege/[id]/uebernahme/route.ts`<br>`lib/server/vorauszahlungsaenderung.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`components/anpassungspruefung.tsx`<br>`components/miete-anpassen.tsx`<br>`app/(anwendung)/dokumente/[id]/page.tsx` |
| 0421 | [Ein Vertragsende aus „frühestens kündbar“ fällt weg, die Lage steht ohne Nebenräume und ohne Vordrucktext, und Pacht, Kaution und gemeinsamer Betrag werden nach Regeln am Text gelesen](20-fachlogik/0421-mietvertraege-genauer-lesen-ohne-modell.md) | entschieden | 2026-10-26 | — | `lib/beleg/vertragsangaben.ts`<br>`lib/beleg/wohnungsnummer.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/mietvertrag-schema.json`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/meldungen.ts` |
| 0422 | [Steht ein Wert mehrmals im Mietvertrag, zeigt der Rahmen auf die Stelle neben seiner Beschriftung, sonst auf eine Stelle im Vertrag selbst, sonst gibt es keinen; die Sicherheit bleibt beim schwächsten Vorkommen](20-fachlogik/0422-der-rahmen-zeigt-auf-die-stelle-neben-der-beschriftung.md) | ersetzt | 2026-10-26 | ja | `lib/beleg/bloecke.ts`<br>`lib/beleg/schreiben.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/blatt.ts` |
| 0423 | [Ist die gelesene Kaltmiete die Gesamtmiete und eine Vorauszahlung gelesen, bleibt sie leer, der Server schlägt Gesamtmiete minus Vorauszahlung vor und fragt danach](20-fachlogik/0423-eine-kaltmiete-die-die-gesamtmiete-ist-wird-mit-vorschlag-gefragt.md) | entschieden | 2026-10-26 | — | `lib/beleg/vertragsangaben.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/rueckfragen.ts`<br>`lib/lesezustand.ts`<br>`lib/server/uebernahme.ts`<br>`lib/meldungen.ts` |
| 0427 | [Stehen an der Stelle eines Betrags im Mietvertrag zwei, wird keiner vorbelegt und mit beiden gefragt; bei der Gesamtmiete gilt die Summenprobe mit der, die aufgeht](20-fachlogik/0427-stehen-an-der-stelle-eines-betrags-zwei-wird-keiner-vorbelegt-und-mit-beiden-gefragt.md) | entschieden | 2026-10-28 | — | `lib/beleg/zwei-betraege.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/rueckfragen.ts`<br>`lib/lesezustand.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts`<br>`lib/beleg/pruefung.ts` |
| 0428 | [Steht ein Betrag im Vertrag und in einem jüngeren Schreiben derselben Datei, zeigt der Rahmen auf das jüngere](20-fachlogik/0428-der-rahmen-zeigt-auf-den-aktuellsten-betrag-auch-in-einem-juengeren-schreiben.md) | entschieden | 2026-10-28 | — | `lib/beleg/bloecke.ts`<br>`lib/beleg/schreiben.ts` |
| 0429 | [Eine Aufstellung mehrerer Rechnungen braucht kein Rechnungsdatum; ihr Jahr kommt aus der Zahlung](20-fachlogik/0429-eine-aufstellung-braucht-kein-rechnungsdatum.md) | entschieden | 2026-10-28 | — | `lib/server/bestaetigen.ts`<br>`lib/abfluss.ts` |
| 0430 | [Die Personenzahl der Wohnung kommt aus den Zeilen nach Personen, die Kopfzahl der Abrechnung nur, wenn sich aus den Zeilen keine ergibt](20-fachlogik/0430-die-zeilen-nach-personen-gehen-der-kopfzahl-vor.md) | entschieden | 2026-10-28 | — | `lib/personen-aus-abrechnung.ts` |
| 0433 | [Was der Mietvertrag zur Umlage vereinbart, steht am Mietverhältnis; eine Kostenart, die er nicht vereinbart, hält die Abrechnung an, bis der Vermieter sagt, ob sie umgelegt wird](20-fachlogik/0433-was-der-mietvertrag-zur-umlage-vereinbart-wird-gefuehrt-und-was-er-nicht-vereinbart-wird-gefragt.md) | entschieden | 2026-10-28 | ja | `supabase/migrations/0147_umlagevereinbarung.sql`<br>`lib/umlagevereinbarung.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/umlagevereinbarung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/uebernahme.ts`<br>`lib/vertrag.ts` |
| 0434 | [Ein gelesener Betrag sucht seine Position zuletzt als Zahl, mit Punkt oder Komma; fehlt sie, sagt der Vorschlag das, und jede Lesung hält fest, auf welchem Weg die Position gefunden wurde](20-fachlogik/0434-ein-gelesener-betrag-sucht-seine-position-zuletzt-als-zahl.md) | entschieden | 2026-10-28 | — | `lib/beleg/verankerung.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`scripts/positionen.mjs` |
| 0435 | [Zwei Dokumente derselben Station werden von Hand verbunden, auch wenn eines davon ein übernommener Mietvertrag ist; gelesen wird dann nur die nachgereichte Seite, und was sie ergänzt, wird nach Prüfung eingetragen, ohne Übernommenes anzufassen](20-fachlogik/0435-eine-nachgereichte-seite-haengt-an-einem-uebernommenen-vertrag.md) | ersetzt | 2026-10-28 | — | `lib/server/zusammenfuegen.ts`<br>`lib/server/nachtrag.ts`<br>`app/api/belege/[id]/verbinden/route.ts`<br>`app/api/belege/[id]/nachtrag/route.ts`<br>`lib/vertrag.ts` |
| 0437 | [Ein Betrag, der nicht im Text steht und genau aus anderen gelesenen folgt, gilt als gerechnet und nie als gelesen; die Erhöhung eines Schreibens rechnet das System selbst](20-fachlogik/0437-ein-gerechneter-betrag-gilt-nie-als-gelesen.md) | entschieden | 2026-10-29 | — | `lib/beleg/gerechnet.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/server/belege.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/vertragsanpassungen.ts`<br>`lib/beleg/mietvertrag-schema.json`<br>`scripts/positionen.mjs` |
| 0444 | [In einer Station beginnt der Fragebogen, den die Station vermuten lässt, gleichzeitig mit der Einordnung; nennt die Einordnung einen anderen, wird wie bisher neu gelesen](20-fachlogik/0444-in-einer-station-beginnt-der-vermutete-fragebogen-gleichzeitig-mit-der-einordnung.md) | entschieden | 2026-10-29 | — | `lib/beleg/weiche.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/server/belege.ts`<br>`lib/server/modell.ts` |
| 0445 | [Steht ein Wert mehrmals in einem Dokument, zeigt der Rahmen bei jeder Dokumentart auf die Stelle neben seiner Beschriftung, sonst auf das erste Vorkommen, beim Mietvertrag nur im Vertrag selbst; die Sicherheit bleibt beim schwächsten Vorkommen](20-fachlogik/0445-der-rahmen-zeigt-bei-jeder-dokumentart-auf-die-stelle-neben-der-beschriftung.md) | entschieden | 2026-10-30 | — | `lib/beleg/bloecke.ts`<br>`lib/beleg/beschriftung.ts`<br>`lib/beleg/schreiben.ts`<br>`lib/beleg/vertragsangaben.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/blatt.ts` |
| 0446 | [Eine fehlende Seite wird am Dokument selbst nachgereicht, auch an einer bestätigten Rechnung; der Hinweis auf eine fehlende Seite bleibt nach der Übernahme stehen, lässt sich wegklicken und erkennt auch einen Sprung in den Paragraphen](20-fachlogik/0446-eine-fehlende-seite-wird-am-dokument-nachgereicht.md) | entschieden | 2026-10-30 | — | `lib/beleg/zusammenfuegen.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/server/nachreichen.ts`<br>`lib/server/fehlende-seiten.ts`<br>`lib/server/nachtrag.ts`<br>`lib/server/belege.ts`<br>`lib/server/bestaetigen.ts`<br>`app/api/belege/[id]/nachreichen/route.ts`<br>`app/api/belege/[id]/fehlende-seiten/route.ts`<br>`app/api/belege/[id]/rechnungsnachtrag/route.ts`<br>`lib/vertrag.ts` |
| 0447 | [Die Messdienstabrechnung liest ihr Ausstellungsdatum als Rechnungsdatum und eine Rechnungsnummer nur, wo eine dasteht; eine Kostenzeile zeigt die Zeile der Gesamtkosten, wenn Wortlaut und Betrag auf den Cent übereinstimmen, sonst hat die Summe keinen Rahmen](20-fachlogik/0447-messdienstabrechnung-liest-ihr-datum-und-ihre-kostenzeile-zeigt-die-gesamtkosten.md) | entschieden | 2026-10-30 | — | `lib/beleg/messdienst-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/beschriftung.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/server/belege.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/vertrag.ts` |
| 0455 | [Die Gesamtmiete geht mit ihrer Stelle als Prüfwert mit, der Hinweis zur Mark steht nur an der Kaltmiete, und die Sätze an den Mietbeträgen sagen in höchstens zwei Sätzen, was wirklich im Feld steht](20-fachlogik/0455-gesamtmiete-zeigt-ihre-stelle-und-saetze-zur-mark-sagen-nur-was-im-feld-steht.md) | entschieden | 2026-11-03 | — | `lib/server/vertragsvorschlag.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/vertragsangaben.ts` |
| 0456 | [Jede Kopfzeile der eigenen Abrechnung hat eine Stelle auf dem Blatt; Datum, Einheiten, Fläche und Personen fragen ihre Fundstelle ab, die Miteigentumsanteile teilen sich ihre, die Personen der Einheit zeigen auf ihre Kostenzeile, und ein verworfener Wert hat keinen Rahmen](20-fachlogik/0456-jede-kopfzeile-der-eigenen-abrechnung-hat-eine-stelle.md) | entschieden | 2026-11-03 | ja | `lib/beleg/eigene-abrechnung-schema.json`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/beschriftung.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/personen-aus-abrechnung.ts`<br>`lib/server/eigene-abrechnung.ts` |
| 0460 | [Der Zeichenvergleich übergeht die Formelschreibweise der Texterkennung, und ein langer Ausschnitt, der nirgends wörtlich steht, findet seine Stelle mit wenigen abweichenden Zeichen, nie mit einer anderen Ziffer und nur, wenn der gelesene Wert dort steht](20-fachlogik/0460-ein-langer-ausschnitt-findet-seine-stelle-mit-wenigen-abweichungen.md) | entschieden | 2026-11-03 | — | `lib/beleg/verankerung.ts`<br>`lib/beleg/bloecke.ts` |
| 0466 | [Die Miete eines Monats ist nach dem dritten Werktag fällig, wird je Mietverhältnis und Monat gespeichert, und die Jahresbestätigungen gelten als Monate weiter](20-fachlogik/0466-die-miete-eines-monats-ist-nach-dem-dritten-werktag-faellig-und-wird-je-monat-gespeichert.md) | entschieden | 2026-11-04 | — | `lib/finanzen/mieteingang.ts`<br>`lib/finanzen/kennzahlen.ts`<br>`lib/server/mieteingang.ts`<br>`lib/server/finanzen.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/zahlungen.ts`<br>`app/api/mieteingaenge/route.ts`<br>`app/anbindung/typen.ts`<br>`supabase/migrations/`<br>`tests/isolation.test.ts` |
| 0476 | [Rohrreinigung ist eine Kostenart mit Rückfrage, vorgeschlagen als nicht umlegbar; Ersatzteile und der Ersatz eines Rauchwarnmelders sind Instandhaltung; die Erklärsätze stehen im Produkt ohne Zusatz „ungeprüft“](20-fachlogik/0476-rohrreinigung-ist-eine-kostenart-mit-rueckfrage-ersatzteile-und-ersatz-von-rauchwarnmeldern-sind-instandhaltung.md) | entschieden | 2026-11-09 | — | `supabase/migrations/0152_kostenart_rohrreinigung.sql`<br>`lib/katalog.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/kostenart-suchwoerter.json`<br>`lib/belegvorbelegung.ts`<br>`lib/meldungen.ts`<br>`components/kostenartwahl.tsx`<br>`docs/fachwissen/rohrreinigung-und-ersatzteile.md` |
| 0478 | [Ein Stapel über 60 Blätter geht in Stücken an das Modell, die Naht im nächsten Stück; eine fehlende Seite hält jede Übernahme ohne Klick auf; ein Objekt mit einer Einheit heißt direkt zugeordnet; ein Grundsteuerbescheid an den Vermieter geht zum Haus mit derselben Hausnummer; „Objekt anlegen“ fragt nach der letzten Abrechnung](20-fachlogik/0478-ein-grosser-stapel-geht-in-stuecken-ans-modell-fehlende-seiten-halten-die-uebernahme-auf.md) | entschieden | 2026-11-09 | — | `lib/beleg/zusammenfuegen.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/server/stapel-zuordnen.ts`<br>`components/objekt-aus-unterlagen.tsx`<br>`components/pruefbildschirm.tsx`<br>`components/dokument-dateien.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/texte/objekt-anlegen.ts`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx` |
| 0479 | [Im Mietvertrag gelten Ort, Kreuz und Betrag erst gegen die Postleitzahl, das Kästchen und die Summe auf dem Blatt, Unterschriften sind keine Mieter, und die Mietanpassung kennt die mitvermieteten Sachen](20-fachlogik/0479-ort-kreuze-klammern-und-unterschriften-im-vertrag-gegen-das-blatt-und-die-garage-in-der-mietanpassung.md) | entschieden | 2026-11-09 | — | `lib/beleg/vertragsangaben.ts`<br>`lib/beleg/zwei-betraege.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/mietanpassung-schema.json`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/plz-tabelle.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/vertragsanpassungen.ts`<br>`lib/mietanpassung.ts` |
| 0480 | [Ein Mietantrag ist kein Mietvertrag und ein Preisschreiben des Versorgers keine Mietanpassung; die Art jedes Dokuments lässt sich auf seiner Seite ändern, und ein Dokument ohne Wirkung kann beim Mietverhältnis liegen](20-fachlogik/0480-was-die-lesung-als-anderes-dokument-erkennt-bleibt-kein-vertrag-jedes-dokument-laesst-sich-umeinordnen-und-beim-mietverhaeltnis-ablegen.md) | entschieden | 2026-11-09 | — | `lib/beleg/einordnung-schema.json`<br>`lib/beleg/rechnung-schema.json`<br>`lib/beleg/art.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/server/ablage.ts`<br>`app/api/belege/[id]/ablage/route.ts`<br>`supabase/migrations/0154_dokument_beim_mietverhaeltnis.sql`<br>`app/(anwendung)/dokumente/[id]/page.tsx`<br>`components/pruefbildschirm.tsx`<br>`components/artwahl.tsx`<br>`components/ablage-mietverhaeltnis.tsx` |
| 0481 | [Rechnungen, die unter „Objekt anlegen“ mit den Mietverträgen hochgeladen werden, ordnet der Server ihrem Objekt zu, sobald jeder Mietvertrag des Stapels übernommen oder verworfen ist, nach der Regel aus ADR 0352](20-fachlogik/0481-rechnungen-aus-dem-stapel-von-objekt-anlegen-gehen-nach-dem-letzten-vertrag-an-ihr-objekt.md) | entschieden | 2026-11-09 | — | `lib/server/stapel-zuordnen.ts`<br>`lib/server/belege.ts`<br>`app/api/belege/stapel-zuordnen/route.ts` |
| 0482 | [Eine Kostenart der sonstigen Betriebskosten ist an der Rechnung vorbelegt, wie der Mietvertrag der betroffenen Mieter sie vereinbart; ist er unbekannt, fragt die Rechnung einmal, und die Antwort gilt auch der Abrechnung](20-fachlogik/0482-eine-kostenart-der-sonstigen-betriebskosten-ist-an-der-rechnung-vorbelegt-wie-der-mietvertrag-sie-vereinbart-ist-er-unbekannt-fragt-die-rechnung-einmal.md) | entschieden | 2026-11-10 | ja | `lib/umlagevereinbarung.ts`<br>`lib/vertragsklausel.ts`<br>`lib/server/umlagevereinbarung.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/lesezustand.ts`<br>`lib/vertrag.ts`<br>`components/rechnungsmaske.tsx` |
| 0485 | [Abrechnungen und Mietanpassungen aus dem Stapel von „Objekt anlegen“ gehen nur dann an ein Objekt, wenn Anschrift und Mietername passen; begleitende Dokumente folgen ihrem Dokument, und je Objekt zählt der Server](20-fachlogik/0485-abrechnungen-und-mietanpassungen-aus-dem-stapel-gehen-nur-mit-anschrift-und-mietername-an-ihr-objekt.md) | entschieden | 2026-11-11 | — | `lib/server/stapel-zuordnen.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts` |
| 0486 | [Versicherungen stehen als zwei Sammelarten in der Auswahl, umlegbar und nicht umlegbar; die Nutzerwechselgebühr ist eine eigene Kostenart, die der Vermieter trägt; der E-Check ist ein Suchwort der sonstigen Betriebskosten, und die Schornsteinreinigung heißt Schornsteinfegerarbeiten](20-fachlogik/0486-versicherungen-als-zwei-sammelarten-eine-kostenart-nutzerwechselgebuehr-e-check-als-suchwort-und-schornsteinfegerarbeiten.md) | entschieden | 2026-11-11 | — | `supabase/migrations/0156_kostenart_versicherungen_nutzerwechsel.sql`<br>`lib/katalog.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/kostenart-suchwoerter.json`<br>`lib/ausgang/betriebskostenabrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/belegvorbelegung.ts`<br>`components/kostenartwahl.tsx`<br>`docs/fachwissen/umlage.md` |
| 0487 | [Eine Einheit ohne Anschluss an die Zentralheizung fällt aus der Verteilung der Kosten der Zentralanlage, die angeschlossenen Einheiten tragen sie; Wartung und Schornsteinfeger ihrer eigenen Therme folgen einer Antwort je Mietverhältnis](20-fachlogik/0487-eine-einheit-ohne-anschluss-an-die-zentralheizung-faellt-aus-den-kosten-der-zentralanlage-die-angeschlossenen-tragen-sie.md) | entschieden | 2026-11-11 | ja | `supabase/migrations/0157_vorauszahlung_behalten.sql`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/abrechnung/umlage.ts`<br>`lib/zentralanlage.ts`<br>`lib/heizung-im-vertrag.ts`<br>`lib/server/zentralheizung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/protokoll.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts`<br>`app/api/mietverhaeltnisse/[id]/therme-wartung/route.ts` |
| 0491 | [Eine eigene Abrechnung ohne Objekt findet es bei einer Einheit an der Anschrift über die Anschrift, solange kein fremder Mietername dasteht, bei mehreren nur, wenn Mietername oder Lage eindeutig zu einer passen; sauber gelesen wird sie danach ohne Karte übernommen](20-fachlogik/0491-eine-abrechnung-ohne-objekt-findet-es-bei-einer-einheit-ueber-die-anschrift-sonst-ueber-name-oder-lage.md) | entschieden | 2026-11-11 | — | `lib/server/eigene-abrechnung.ts`<br>`lib/server/stapel-zuordnen.ts`<br>`lib/rueckfragen.ts`<br>`lib/meldungen.ts` |
| 0492 | [Eine zweite Quelle macht Lieferant, Positionsbeträge und Leistungszeitraum klar; nichts vom Bildrand wird klarer Lieferant, ein Bescheid ohne Zahlung ist ein Informationsblatt, gleiche Rechnungsnummer und gleiches Datum werden nie getrennt, ein am Bildrand abgeschnittenes Blatt hält seine Beträge an, und der Beleg weiß, dass er eine Aufstellung ist](20-fachlogik/0492-eine-zweite-quelle-macht-lieferant-betraege-und-zeitraum-klar-ein-bescheid-ohne-zahlung-ist-informationsblatt-eine-rechnung-wird-nie-getrennt.md) | entschieden | 2026-11-11 | — | `lib/lesezustand.ts`<br>`lib/zweite-quelle.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/beleg/am-blatt.ts`<br>`lib/beleg/art.ts`<br>`lib/beleg/verarbeitung.ts`<br>`lib/beleg/zusammenfuegen.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/beleg/rechnung-schema.json`<br>`lib/beleg/einordnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/server/belege.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts` |
| 0495 | [Umlegbarkeit an der Rechnung — was nie umlagefähig ist, geht nie direkt auf eine Wohnung; bei „nicht umlagefähig“ gibt es keine Frage und keine Pflicht zur Kostenart; höchstens eine Frage je Zeile; eine Antwort zur Rechnung ist keine Auskunft über den Mietvertrag; eine selbst gewählte Heizungswartung gilt ohne Rückfrage als umlegbar; „Reparatur, trage ich selbst“ legt eine Rechnung mit einem Klick ab](20-fachlogik/0495-umlegbarkeit-an-der-rechnung-hoechstens-eine-frage-nie-umlagefaehiges-nie-direkt.md) | entschieden | 2026-11-12 | ja | `supabase/migrations/0160_kostenposition_ohne_kostenart.sql`<br>`lib/belegvorbelegung.ts`<br>`lib/klaerung.ts`<br>`lib/vertragsklausel.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/umlagevereinbarung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/finanzen.ts`<br>`lib/server/belege.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/im-messdienst.ts`<br>`lib/database.types.ts` |
| 0496 | [Im Haus mit genau einer Einheit fragt die Rechnung je Position nur „umlegbar ja oder nein“; der Server sagt, dass es eine Einheit ist, belegt die Antwort aus dem Katalog vor und nimmt sie als Schlüssel an](20-fachlogik/0496-im-haus-mit-einer-einheit-fragt-die-rechnung-nur-umlegbar-ja-oder-nein.md) | entschieden | 2026-11-12 | — | `lib/belegvorbelegung.ts`<br>`lib/vertragsklausel.ts`<br>`lib/vertrag.ts`<br>`lib/server/belegentwurf.ts` |
| 0507 | [Ein ganz vermietetes Haus bekommt die eine Einheit mit dem Namen aus dem Vertrag, sonst „Ganzes Haus“, und das System fragt dort nicht nach der Lage](20-fachlogik/0507-ganz-vermietetes-haus-bekommt-die-einheit-aus-dem-vertrag-ohne-frage-nach-der-lage.md) | entschieden | 2026-11-16 | — | `lib/beleg/mietvertrag-schema.json`<br>`lib/beleg/ganzes-haus.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/feldverzeichnis.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/ganzes-haus.ts`<br>`lib/server/rueckfragen.ts`<br>`lib/rueckfragen.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/ganzes-haus/route.ts`<br>`scripts/pruefe-woerter.mjs` |
| 0509 | [Zeilen des Messdienstes derselben Kostenart werden auch dann eine Zeile, wenn eine Wohnung in ihnen mit Zeiträumen steht, die sich nicht berühren](20-fachlogik/0509-messdienstzeilen-mit-getrennten-zeitraeumen-einer-wohnung-werden-eine-zeile.md) | entschieden | 2026-11-17 | — | `lib/abrechnung/zusammenfassen.ts` |
| 0510 | [Eine Einheit lässt sich bei einer einzelnen Kostenart herausnehmen, und eine Direktzuordnung mit Anteilen heißt „Nach Anzahl“ und nennt, was gezählt wird](20-fachlogik/0510-eine-einheit-laesst-sich-bei-einer-kostenart-herausnehmen-und-nach-anzahl-heisst-die-verteilung-mit-anteilen.md) | entschieden | 2026-11-17 | — | `lib/abrechnung/abrechnung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/belege.ts`<br>`lib/server/schluesselvorlage.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/ausgang/angaben.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts`<br>`lib/belegentwurf.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0161_einheiten_ausnehmen_und_anzahl.sql`<br>`components/rechnungsmaske.tsx`<br>`app/anbindung/http.ts` |
| 0511 | [Passt die Anschrift eines Dokuments zu keinem Haus genau, aber zu genau einem fast, wird es diesem Haus ohne Rückfrage zugeordnet; kommen zwei in Frage, steht es mit „prüfen“ und beiden zur Wahl](20-fachlogik/0511-anschrift-fast-passend.md) | entschieden | 2026-11-16 | — | `lib/anschrift.ts`<br>`lib/beleg/objektzuordnung.ts`<br>`lib/server/belege.ts`<br>`lib/server/stapel-zuordnen.ts`<br>`lib/vertrag.ts` |
| 0512 | [Eine Rückseite ohne eigene Angaben hängt an dem Blatt, das direkt davor aufgenommen ist, bis 15 Sekunden danach oder später mit einem zweiten Hinweis; ein Beispielsatz wie „Höhe von 464 m“ ist keine Anschrift](20-fachlogik/0512-rueckseiten-haengen-am-blatt-davor.md) | entschieden | 2026-11-16 | — | `lib/beleg/rueckseite.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/server/stapel-zuordnen.ts`<br>`lib/anschrift.ts` |
| 0513 | [Fehlen einem Bescheid nur die letzten Seiten und geht die Summe mit den vorhandenen auf, hält die Lücke die Übernahme nicht an](20-fachlogik/0513-fehlt-einem-bescheid-nur-die-letzte-seite-und-geht-die-summe-auf-haelt-die-luecke-nicht-an.md) | entschieden | 2026-11-17 | — | `lib/beleg/fehlende-letzte-seite.ts`<br>`lib/server/fehlende-seiten.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts`<br>`components/fehlende-seite.tsx` |
| 0516 | [Nennt eine Seite den Rechnungsbetrag in einer Zeile und eine spätere dieselben Kosten aufgeschlüsselt, ist es eine Position mit ihren Bausteinen zum Aufklappen; Strom und Gas ergeben ihre Kostenart nur mit „prüfen“](20-fachlogik/0516-summe-vorn-bausteine-hinten-eine-position-strom-und-gas-nur-mit-pruefen.md) | entschieden | 2026-11-17 | — | `lib/beleg/summe-und-bausteine.ts`<br>`lib/beleg/seiten.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/beleg/zuordnung.ts`<br>`lib/meldungen.ts` |
| 0517 | [Die bestätigte Kostenart einer Rechnung gilt für die nächste desselben Lieferanten und Vertrags; klar nur bei gleicher Nummer und gleichem Wortlaut, ohne Nummer nur im selben Haus, die letzte Wahl gilt](20-fachlogik/0517-bestaetigte-kostenart-gilt-fuer-die-naechste-rechnung-desselben-vertrags.md) | entschieden | 2026-11-17 | — | `lib/gemerkte-kostenart.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts` |
| 0519 | [Nennt ein Schreiben einen anderen bisherigen Betrag, merkt das Übernehmen die Vorauszahlung und trägt Kaltmiete und Mitvermietetes ab dem Monat des Schreibens ein; erst die Abrechnung fragt, und nur, wenn die Antwort etwas ändert](20-fachlogik/0519-nennt-ein-schreiben-einen-anderen-bisherigen-betrag-fragt-erst-die-abrechnung.md) | entschieden | 2026-11-17 | — | `lib/bisheriger-betrag.ts`<br>`lib/server/bisheriger-betrag.ts`<br>`lib/server/bisherige-betraege-lesen.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/vertragsanpassungen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts`<br>`app/api/objekte/[id]/abrechnung/[jahr]/bisheriger-betrag/route.ts`<br>`supabase/migrations/0162_bisheriger_betrag.sql` |
| 0520 | [Ein auf dem Papier links abgeschnittenes Blatt wird ohne Modell an Wortresten am Zeilenanfang erkannt und bekommt nur einen Hinweis; seine Beträge bleiben, wie sie gelesen sind](20-fachlogik/0520-ein-auf-dem-papier-links-abgeschnittenes-blatt-wird-an-wortresten-erkannt-und-bekommt-nur-einen-hinweis.md) | entschieden | 2026-11-17 | — | `lib/papierkante.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts` |
| 0523 | [Fehlt einem Kostendokument eine Seite, fragt die Anwendung „nachreichen“ oder „so übernehmen“ statt die Prüfmaske zu öffnen; „nachreichen“ lässt es offen, „so übernehmen“ ist das Wegklicken der Lücke](20-fachlogik/0523-fehlt-einem-kostendokument-eine-seite-fragt-die-anwendung-nachreichen-oder-so-uebernehmen.md) | entschieden | 2026-11-17 | — | `lib/rueckfragen.ts`<br>`lib/server/rueckfragen.ts`<br>`lib/server/rechnungsrueckfragen.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts` |
| 0524 | [Feste Zeichen auf dem Blatt („Fortsetzung“, „Seite x+1 von y“, dieselbe Nummer) gehen dem Jahr und, außer der Seitenangabe, der Art vor; eine eigene Überschrift hängt nicht allein über den Vordruck; wo die Zeichen sich widersprechen, wird gefragt; beim Verbinden von Hand übernimmt ein Teil ohne Objekt das des anderen](20-fachlogik/0524-feste-zeichen-auf-dem-blatt-gehen-art-und-jahr-vor.md) | entschieden | 2026-11-17 | — | `lib/beleg/harte-zeichen.ts`<br>`lib/beleg/gruppierung.ts`<br>`lib/beleg/grenzsignale.ts`<br>`lib/beleg/zusammenfuegen.ts`<br>`lib/beleg/rueckseite.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/server/grenzfragen.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts`<br>`app/api/belege/[id]/grenzfrage/route.ts` |
| 0525 | [Die letzte Abrechnung des Hauses macht eine Kostenart vom Blatt klar, wenn sie dort mit ähnlichem Betrag steht; der Betrag allein schlägt nie eine vor, und fehlt die Kostenart dort, ändert sich nichts](20-fachlogik/0525-die-abrechnung-des-vorjahres-macht-eine-kostenart-vom-blatt-klar-wenn-sie-dort-mit-aehnlichem-betrag-steht.md) | entschieden | 2026-11-17 | — | `lib/vorjahr-kostenart.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/lesezustand.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`app/api/belege/[id]/abrechnung-uebernahme/route.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts` |

### Sicherheit

| ID | Titel | Status | Entschieden | Fortgeschrieben | Betrifft |
|---|---|---|---|---|---|
| 0006 | [Geheimnisse werden lokal im pre-commit-Hook geprüft](30-sicherheit/0006-geheimnisse-lokal-pruefen.md) | entschieden | 2026-08-06 | ja | `.githooks/pre-commit`<br>`.gitignore` |
| 0007 | [RLS-Policies und Rollenrechte sind für die meisten Tabellen noch offen](30-sicherheit/0007-rls-policies-unvollstaendig.md) | ersetzt | 2026-08-06 | ja | `supabase/migrations/`<br>`tests/isolation.test.ts` |
| 0008 | [Automatisches RLS ist aktiv, Data API und automatische Tabellenfreigabe bleiben an](30-sicherheit/0008-supabase-projekteinstellungen.md) | entschieden | 2026-08-06 | ja | `supabase/migrations/` |
| 0010 | [Mandantentrennung liegt in der Datenbank, nicht in der Anwendung](30-sicherheit/0010-mandantentrennung-in-der-datenbank.md) | entschieden | 2026-08-05 | — | `supabase/migrations/`<br>`tests/isolation.test.ts` |
| 0016 | [Echte Mieterdaten kommen in drei Stufen ins System, nicht in einem Schritt](30-sicherheit/0016-stufenmodell-echte-mieterdaten.md) | entschieden | 2026-08-21 | ja | `supabase/migrations/`<br>`.gitignore` |
| 0018 | [Referenzfaelle im Repository enthalten Zahlen, aber keinen Personenbezug](30-sicherheit/0018-referenzfaelle-ohne-personenbezug.md) | entschieden | 2026-08-21 | ja | `docs/fachwissen/referenzfaelle.md`<br>`lib/abrechnung/__tests__/` |
| 0024 | [Der Isolationstest laeuft gegen eine wegwerfbare Datenbank, nicht gegen das gehostete Projekt](30-sicherheit/0024-isolationstest-gegen-wegwerfbare-datenbank.md) | entschieden | 2026-08-21 | ja | `tests/isolation.test.ts`<br>`vitest.config.ts`<br>`.github/workflows/pruefe.yml`<br>`scripts/pruefe-rls.mjs` |
| 0032 | [Eine hochgeladene Belegdatei wird abgelegt und nicht nur zur Extraktion durchgereicht](30-sicherheit/0032-belegdateien-werden-abgelegt.md) | entschieden | 2026-08-31 | ja | `supabase/migrations/`<br>`lib/modell.ts` |
| 0035 | [Zugriffsregeln pruefen beim Schreiben auch die Elternzeile](30-sicherheit/0035-zugriffsregeln-pruefen-die-elternzeile.md) | entschieden | 2026-09-01 | ja | `supabase/migrations/0011_belegablage.sql`<br>`tests/isolation.test.ts` |
| 0045 | [Servercode wohnt unter lib/server/, und drei Pruefungen halten die Grenze](30-sicherheit/0045-schluesselraum-lib-server.md) | entschieden | 2026-09-05 | — | `lib/server/README.md`<br>`scripts/pruefe-harte-regeln.mjs`<br>`tests/harte-regeln.test.ts`<br>`.claude/hooks/wache.mjs` |
| 0046 | [Testbestaende mit echter Sitzung ersetzen vorlaeufig die Anmeldung](30-sicherheit/0046-testidentitaet-statt-anmeldung.md) | entschieden | 2026-09-05 | ja | `scripts/lege-testnutzer-an.mjs`<br>`lib/server/supabase.ts`<br>`app/api/sitzung/route.ts`<br>`.env.example` |
| 0061 | [Kontoumsaetze kommen ausschliesslich ueber einen registrierten Kontoinformationsdienst, mit eigenem Vertrag des Vermieters](30-sicherheit/0061-kontoumsaetze-ueber-registrierten-aggregator.md) | entschieden | 2026-09-08 | ja | `supabase/migrations/`<br>`app/api/`<br>`.env.example` |
| 0067 | [Jede Person meldet sich mit eigener Adresse und eigenem Passwort an](30-sicherheit/0067-anmeldung-je-person.md) | entschieden | 2026-09-08 | ja | `lib/server/anmeldung.ts`<br>`app/api/anmeldung/route.ts`<br>`app/anbindung/http.ts`<br>`scripts/lege-person-an.mjs`<br>`.env.example` |
| 0072 | [Mietverträge werden gelesen und in die Übungsdatenbank gebucht, die Sperre kehrt mit dem ersten fremden Vermieter zurück](30-sicherheit/0072-mietvertraege-werden-gelesen.md) | entschieden | 2026-09-09 | ja | `lib/beleg/feldverzeichnis.ts`<br>`lib/beleg/mietvertrag-schema.json`<br>`lib/server/modell.ts`<br>`app/einrichtung/upload/mietvertraege/` |
| 0192 | [Jede Zugriffsregel hat dieselbe Form, und wessen Bestand eine Anfrage sieht, steht an einer Stelle](30-sicherheit/0192-jede-zugriffsregel-hat-dieselbe-form.md) | entschieden | 2026-09-23 | — | `supabase/migrations/0058_geschichte_bleibt.sql`<br>`supabase/migrations/0059_zugriffsregeln_in_einer_form.sql`<br>`scripts/schema.mjs`<br>`tests/isolation.test.ts` |
| 0224 | [Der Name des eigenen Vermieters darf in Testdateien stehen, der Name eines Mieters nie](30-sicherheit/0224-eigener-vermietername-in-testdateien.md) | entschieden | 2026-09-29 | — | `lib/beleg/__tests__/personen.test.ts`<br>`tests/vertragsvorschlag.test.ts`<br>`tests/feldabgleich.test.ts`<br>`lib/beleg/__tests__/seiten.test.ts`<br>`lib/beleg/__tests__/mietvertrag.test.ts`<br>`lib/beleg/__tests__/mietanpassung.test.ts`<br>`lib/beleg/__tests__/gruppierung.test.ts` |
| 0396 | [Bis zum Livegang entstehen Konten nur durch den Betreiber — ein Profil nur für ein von ihm angelegtes Konto, zehn Zeichen überall, Abmelden beendet die Sitzung am Server, die Seiten schicken Schutz-Kopfzeilen, der Testserver hört nur auf diesem Rechner; Registrierung, Zustimmung, „Passwort vergessen“ und Löschen kommen vor dem Livegang](30-sicherheit/0396-bis-zum-livegang-entstehen-konten-nur-durch-den-betreiber.md) | entschieden | 2026-10-18 | — | `supabase/config.toml`<br>`scripts/lege-person-an.mjs`<br>`lib/server/profil.ts`<br>`lib/server/anmeldung.ts`<br>`app/api/abmeldung/route.ts`<br>`next.config.ts`<br>`package.json`<br>`supabase/migrations/`<br>`tests/isolation.test.ts`<br>`app/anbindung/http.ts` |
| 0408 | [Wie die Anmeldegrenze je Absender zählt, ist offen; wann sie kommt und wie hoch sie ist, bleibt nach ADR 0396 und ADR 0397 vertagt](30-sicherheit/0408-wie-die-anmeldegrenze-je-absender-zaehlt-ist-offen.md) | ersetzt | 2026-10-21 | — | `lib/server/anmeldung.ts`<br>`supabase/config.toml` |
| 0432 | [Jede Tabelle hat eine Zugriffsregel oder ist mit Absicht gesperrt, und vor dem ersten fremden Vermieter prüft jemand von außen](30-sicherheit/0432-jede-tabelle-hat-eine-zugriffsregel-oder-ist-mit-absicht-gesperrt.md) | entschieden | 2026-10-28 | ja | `supabase/migrations/`<br>`scripts/pruefe-rls.mjs`<br>`scripts/schema.mjs`<br>`tests/isolation.test.ts` |
| 0438 | [Der Testnutzer-Start weicht befristet von Stufe C ab — höchstens fünfzehn eingeladene Konten, erst mit eigener Datenbank, geübter Sicherung und Löschskript, längstens bis zum 31.03.2027](30-sicherheit/0438-der-testnutzer-start-weicht-befristet-von-stufe-c-ab.md) | entschieden | 2026-10-29 | — | `scripts/lege-person-an.mjs` |
| 0441 | [Die Klickspur hält jede Handlung im System fest, auch jedes getippte und gelöschte Zeichen, nie den Inhalt eines Passwortfelds; sie bleibt bis zu einem Jahr und wird nur mündlich angekündigt](30-sicherheit/0441-die-klickspur-haelt-jede-handlung-fest-jedes-zeichen-ausser-im-passwortfeld.md) | entschieden | 2026-10-29 | ja | `supabase/migrations/`<br>`tests/isolation.test.ts`<br>`lib/server/messung.ts`<br>`app/api/` |
| 0451 | [In der Datenbank der Tester prüft der Server das Anmeldezeichen selbst, ohne Fahrt zu Supabase, und ein Zeichen gilt zehn Minuten; Abmelden und Sperren wirken damit spätestens nach zehn Minuten](30-sicherheit/0451-der-server-prueft-das-anmeldezeichen-selbst-und-es-gilt-zehn-minuten.md) | entschieden | 2026-10-30 | — | `lib/server/supabase.ts` |
| 0452 | [Vor dem Testnutzer-Start kommen zwei Dinge aus der Liste für den Livegang, die Anmeldegrenze je Absender und das Passwort über einen Link, den Lasse selbst verschickt; das System schickt keine E-Mail](30-sicherheit/0452-vor-dem-testnutzer-start-anmeldegrenze-je-absender-und-passwort-per-link.md) | entschieden | 2026-10-30 | ja | `app/api/anmeldung/route.ts`<br>`lib/server/anmeldung.ts`<br>`lib/server/anmeldegrenze.ts`<br>`app/api/passwort/route.ts`<br>`lib/server/passwort.ts`<br>`scripts/lege-person-an.mjs`<br>`lib/meldungen.ts` |

### Produkt

| ID | Titel | Status | Entschieden | Fortgeschrieben | Betrifft |
|---|---|---|---|---|---|
| 0002 | [Betriebskostenabrechnung ist der erste Schritt, nicht das Produkt](40-produkt/0002-produktumfang-und-reihenfolge.md) | ersetzt | 2026-08-05 | — | `supabase/migrations/`<br>`lib/abrechnung/` |
| 0021 | [Stammdaten sind vollstaendig anzugeben, und eine Rechnung zaehlt erst nach ausdruecklicher Bestaetigung](40-produkt/0021-pflichtangaben-und-bestaetigung.md) | ersetzt | 2026-08-21 | ja | `lib/modell.ts`<br>`app/erfassung.tsx` |
| 0027 | [Der mittlere Freigabezustand heisst geprueft, nicht final](40-produkt/0027-freigabezustand-heisst-geprueft.md) | entschieden | 2026-08-24 | — | `supabase/migrations/0009_abrechnungsstatus_geprueft.sql`<br>`lib/database.types.ts` |
| 0052 | [Aus einem gelesenen Beleg werden Zahlen erst durch eine ausdrueckliche Bestaetigung](40-produkt/0052-bestaetigen-ist-ein-eigener-schritt.md) | entschieden | 2026-09-05 | ja | `lib/server/bestaetigen.ts`<br>`app/api/belege/[id]/bestaetigen/route.ts` |
| 0054 | [Ein Rechenstand wird als Entwurf festgehalten und in drei Schritten freigegeben](40-produkt/0054-abrechnung-festhalten-und-freigeben.md) | ersetzt | 2026-09-05 | ja | `supabase/migrations/0015_abrechnung_festhalten.sql`<br>`supabase/migrations/0016_freigabe_erlaubt_versenden.sql`<br>`lib/server/schnappschuss.ts`<br>`app/api/abrechnungen/` |
| 0062 | [Ob das Produkt jemals Zahlungen ausloest, ist nicht entschieden und nicht gebaut](40-produkt/0062-zahlungsausloesung-nicht-entschieden.md) | offen | 2026-09-08 | — | — |
| 0070 | [Der Zahlungsstand kommt vom Vermieter, Bankdaten fuellen ihn und ersetzen ihn nicht](40-produkt/0070-zahlungsstand-kommt-vom-vermieter.md) | entschieden | 2026-09-08 | ja | `app/(anwendung)/belege/`<br>`app/(anwendung)/abrechnungen/`<br>`docs/oberflaeche/` |
| 0077 | [Eine Erhöhung trägt zwei Daten, und die Einnahmen bestätigt der Vermieter](40-produkt/0077-einnahmen-bestaetigt-der-vermieter.md) | entschieden | 2026-09-09 | ja | `lib/abrechnung/abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0030_einnahmen_bestaetigt.sql` |
| 0097 | [Vorbelegt wird aus der bestätigten Praxis des Hauses, aus dem Katalog nie](40-produkt/0097-vorbelegen-aus-der-bestaetigten-praxis.md) | ersetzt | 2026-09-14 | ja | `app/(anwendung)/belege/[id]/page.tsx`<br>`app/erfassung.tsx`<br>`lib/beleg/objektzuordnung.ts`<br>`lib/rechnen.ts` |
| 0111 | [Der Umfang ist Betriebskostenabrechnung und Finanzen, nicht die Abrechnung allein](40-produkt/0111-finanzen-gehoeren-zum-umfang.md) | entschieden | 2026-09-17 | — | `AGENTS.md`<br>`lib/finanzen/`<br>`lib/abrechnung/`<br>`supabase/migrations/` |
| 0118 | [Das Produkt duzt den Vermieter und siezt den Mieter](40-produkt/0118-das-produkt-duzt-den-vermieter-und-siezt-den-mieter.md) | ersetzt | 2026-09-19 | — | `app/texte/`<br>`components/`<br>`lib/katalog.ts`<br>`lib/abrechnung/umlage.ts`<br>`lib/abrechnung/zeit.ts`<br>`lib/server/`<br>`docs/oberflaeche/ARBEITSWEISE.md`<br>`docs/oberflaeche/designsystem.md` |
| 0120 | [Das Produkt siezt — den Vermieter wie den Mieter](40-produkt/0120-das-produkt-siezt-den-vermieter-und-den-mieter.md) | entschieden | 2026-09-19 | — | `app/`<br>`components/`<br>`lib/katalog.ts`<br>`lib/abrechnung/umlage.ts`<br>`lib/abrechnung/zeit.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/server/`<br>`docs/oberflaeche/ARBEITSWEISE.md`<br>`docs/oberflaeche/designsystem.md` |
| 0121 | [Eine Wohnung, an der etwas haengt, wird nicht geloescht](40-produkt/0121-wohnung-mit-anhang-wird-nicht-geloescht.md) | entschieden | 2026-09-19 | ja | `lib/server/stammdaten.ts`<br>`supabase/migrations/0001_initial_schema.sql` |
| 0143 | [Der Wiedereinstieg fragt nach der Umlagepraxis des jüngsten übernommenen Abrechnungsjahres](40-produkt/0143-der-wiedereinstieg-fragt-nach-dem-juengsten-abrechnungsjahr.md) | entschieden | 2026-09-20 | ja | `lib/vertrag.ts`<br>`lib/server/profil.ts` |
| 0153 | [Die Oberfläche steht auf Glas, in kühlen Farben und einer Schrift](60-oberflaeche/0153-die-oberflaeche-steht-auf-glas.md) | ersetzt | 2026-09-21 | — | `app/globals.css`<br>`app/layout.tsx`<br>`components/schale.tsx`<br>`components/hauptnavigation.tsx`<br>`components/seitenrahmen.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0154 | [Dunkel ist die Vorgabe, nicht das Gerät](60-oberflaeche/0154-dunkel-ist-die-vorgabe.md) | ersetzt | 2026-09-21 | — | `components/darstellung-skript.ts`<br>`components/darstellung.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0159 | [Alles kommt herein — was in die Abrechnung darf, entscheidet die Abrechnung und nicht das Erfassen](40-produkt/0159-alles-herein-und-erst-die-abrechnung-sortiert.md) | ersetzt | 2026-09-22 | — | `lib/server/bestaetigen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/umlagepraxis.ts`<br>`lib/katalog.ts` |
| 0205 | [Ein Rechenstand wird als Entwurf festgehalten, bleibt bei gleichem Ergebnis stehen und wird in drei Schritten freigegeben](40-produkt/0205-ein-entwurf-mit-gleichem-ergebnis-bleibt-stehen.md) | entschieden | 2026-09-24 | ja | `lib/server/schnappschuss.ts`<br>`lib/vertrag.ts`<br>`app/api/abrechnungen/`<br>`app/anbindung/http.ts`<br>`app/anbindung/typen.ts` |
| 0225 | [Die Oberfläche steht auf Marineblau, ohne Glas, mit einem Streifenschein dahinter](60-oberflaeche/0225-die-oberflaeche-steht-auf-marineblau-ohne-glas.md) | entschieden | 2026-09-29 | — | `app/globals.css`<br>`components/dunkelgrund.tsx`<br>`components/knopf.tsx`<br>`components/hauptnavigation.tsx`<br>`components/tabs.tsx`<br>`components/umsatzliste.tsx`<br>`components/finanzen-ansicht.tsx`<br>`components/objekt-ansicht.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0231 | [Anschauen einer Abrechnung rechnet einmal und schreibt nichts; festgehalten wird mit der ersten Handlung, und nur an den Zahlen, die der Vermieter gesehen hat](40-produkt/0231-anschauen-haelt-nicht-fest.md) | entschieden | 2026-09-30 | ja | `lib/server/schnappschuss.ts`<br>`lib/server/fingerabdruck.ts`<br>`lib/server/einnahmen.ts`<br>`lib/vertrag.ts`<br>`app/api/objekte/[id]/abrechnung/[jahr]/route.ts`<br>`app/api/abrechnungen/`<br>`app/anbindung/http.ts` |
| 0238 | [Die Karten sind wieder Glas, vor einem bewegten Schein in den Farben der Morrie-Variante](60-oberflaeche/0238-die-karten-sind-wieder-glas-vor-einem-bewegten-schein.md) | entschieden | 2026-09-30 | — | `app/globals.css`<br>`components/dunkelgrund.tsx`<br>`components/umsatzliste.tsx`<br>`components/objekt-ansicht.tsx`<br>`app/(anwendung)/objekte/page.tsx` |
| 0243 | [Die Betriebskostenabrechnung wird ein PDF je Mietverhältnis, freigegeben wird das PDF selbst, und korrigiert wird über eine neue Fassung, nie durch Überschreiben](40-produkt/0243-die-abrechnung-wird-ein-dokument-je-mietverhaeltnis.md) | ersetzt | 2026-10-01 | ja | `lib/server/schnappschuss.ts`<br>`lib/vertrag.ts`<br>`app/api/abrechnungen/`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx`<br>`supabase/migrations/` |
| 0246 | [Die Betriebskostenabrechnung wird ein PDF je Mietverhältnis, Brief und nach Schlüsseln gruppierte Aufteilung, ohne Belegeinsicht, und korrigiert wird über eine neue Fassung](40-produkt/0246-das-dokument-der-abrechnung-brief-und-aufteilung-nach-schluesseln.md) | entschieden | 2026-10-01 | ja | `lib/ausgang/betriebskostenabrechnung.ts`<br>`lib/server/schnappschuss.ts`<br>`lib/vertrag.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`app/api/abrechnungen/`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx`<br>`supabase/migrations/` |
| 0254 | [Der Verteilerschlüssel wird bei der Abrechnung festgelegt — die alte Abrechnung belegt vor und wird dort durchgesehen, der Katalog bietet nur an](40-produkt/0254-schluessel-wird-bei-der-abrechnung-festgelegt.md) | ersetzt | 2026-10-02 | — | `lib/schluesselvorlage.ts`<br>`lib/server/schluesselvorlage.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/finanzen.ts`<br>`lib/finanzen/kennzahlen.ts`<br>`lib/server/schnappschuss.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`app/api/objekte/[id]/schluesseldurchsicht/route.ts`<br>`app/api/kostenpositionen/[id]/route.ts`<br>`app/api/objekte/[id]/umlagepraxis/route.ts`<br>`supabase/migrations/0078_schluessel_bei_der_abrechnung.sql` |
| 0261 | [Die Rechnung wird aus der Lesung vorbelegt; bei einer Kostenart steht der ganze Rechnungsbetrag darin, und der Absender ist, wer die Forderung stellt](40-produkt/0261-die-rechnung-wird-aus-der-lesung-vorbelegt.md) | ersetzt | 2026-10-02 | — | `lib/belegvorbelegung.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/beleg/rechnung-schema.json`<br>`lib/vertrag.ts` |
| 0271 | [Je Einheit zählt die neueste eigene Abrechnung, ältere müssen nicht geprüft werden](40-produkt/0271-je-einheit-zaehlt-die-neueste-abrechnung.md) | entschieden | 2026-10-04 | — | `lib/abgeloest.ts`<br>`lib/server/abgeloest.ts`<br>`lib/server/profil.ts`<br>`lib/server/belege.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/vertrag.ts` |
| 0273 | [Die Einrichtung schließt mit offenen Punkten ab, was der Abrechnung fehlt, sagt der Server](40-produkt/0273-die-einrichtung-schliesst-mit-offenen-punkten-ab.md) | entschieden | 2026-10-04 | — | `lib/server/profil.ts`<br>`lib/server/pruefung.ts`<br>`lib/vertrag.ts`<br>`app/einrichtung/abschluss/`<br>`app/(anwendung)/start/page.tsx` |
| 0276 | [Ob ein Konto mehrere Eigentümer führt, denen je Objekte gehören, ist gewünscht und bewusst vertagt](40-produkt/0276-mehrere-eigentuemer-je-konto.md) | offen | 2026-10-04 | — | — |
| 0279 | [Eine sicher gelesene eigene Abrechnung übernimmt der Server gleich nach dem Lesen, ohne Prüfbildschirm und mit einer Zusammenfassung, und jede erkannte eigene Abrechnung führt auf ihren Weg](40-produkt/0279-sicher-gelesene-abrechnung-wird-nach-dem-lesen-uebernommen.md) | entschieden | 2026-10-05 | — | `app/api/belege/[id]/auslesen/route.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/profil.ts`<br>`lib/server/ungelesen.ts`<br>`lib/server/hinweisantworten.ts`<br>`lib/server/bestaetigte-art.ts`<br>`lib/eigene-abrechnung-zusammenfassung.ts`<br>`lib/lesezustand.ts`<br>`lib/beleg/eigene-abrechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/hinweisantworten.ts`<br>`lib/vertrag.ts` |
| 0280 | [Auch eine übernommene, noch nicht geprüfte eigene Abrechnung belegt den Verteilerschlüssel vor, „Direktzuord.“ wird eine Gewohnheit des Hauses an seiner Wohnung, und ein Schlüsselkürzel mit Punkt zählt](40-produkt/0280-auch-die-ungepruefte-abrechnung-belegt-den-schluessel-vor.md) | ersetzt | 2026-10-05 | — | `lib/schluesselvorlage.ts`<br>`lib/server/schluesselvorlage.ts`<br>`lib/beleg/zuordnung.ts`<br>`lib/beleg/praxis.ts`<br>`lib/umlagepraxis.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0088_umlagepraxis_einheit.sql` |
| 0282 | [Berichtigen ist ein Rücksprung in den Lauf und eine neue Fassung beim Mieter, keine eigene Route](40-produkt/0282-berichtigen-ist-ein-ruecksprung-in-den-lauf-keine-eigene-route.md) | entschieden | 2026-10-05 | — | `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx`<br>`app/anbindung/http.ts`<br>`components/abrechnung-an-mieter.tsx` |
| 0283 | [Eine Abrechnung ist abgeschlossen, wenn jeder Mieter eine freigegebene Fassung hat; der Versand zählt nicht](40-produkt/0283-eine-abrechnung-ist-abgeschlossen-wenn-jeder-mieter-eine-freigegebene-fassung-hat.md) | entschieden | 2026-10-05 | ja | `lib/server/pruefung.ts`<br>`lib/vertrag.ts`<br>`components/start-uebersicht.tsx`<br>`app/(anwendung)/abrechnungen/page.tsx`<br>`app/(anwendung)/abrechnungen/[id]/page.tsx` |
| 0287 | [Eine freigegebene Abrechnung sperrt keinen Beleg mehr; wer ihn ändert, erfährt, welche Fassung ihn noch trägt](40-produkt/0287-eine-freigabe-sperrt-keinen-beleg-sie-wird-genannt.md) | entschieden | 2026-10-05 | ja | `lib/server/getroffene-fassungen.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/belegzahlung.ts`<br>`lib/vertrag.ts` |
| 0297 | [Bis zu drei offene Punkte eines gelesenen Mietvertrags oder einer eigenen Abrechnung fragt die Anwendung einzeln, und erst darüber öffnet sich die Prüfseite, dort nur mit Eingaben in den unsicheren oder leeren Feldern](40-produkt/0297-gezielte-rueckfragen-statt-pruefseite.md) | entschieden | 2026-10-06 | — | `lib/rueckfragen.ts`<br>`lib/beleg/hinweisantworten.ts`<br>`lib/server/rueckfragen.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/wiedererkennung.ts`<br>`lib/server/protokoll.ts`<br>`lib/server/station.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/rueckfrage/route.ts`<br>`app/api/belege/[id]/rueckfragen/route.ts`<br>`app/api/rueckfragen/route.ts` |
| 0316 | [Jeder Mangel beim Erzeugen der Abrechnung an Mieter trägt eine Kennung, das Verteilen einer nie umlagefähigen Kostenart bleibt möglich und wird gewarnt, und nach dem Auszug darf die Abrechnung an die bisherige Anschrift der Wohnung gehen](40-produkt/0316-maengel-mit-kennung-warnung-beim-verteilen-und-die-wohnung-als-anschrift-nach-auszug.md) | entschieden | 2026-10-07 | — | `lib/vertrag.ts`<br>`lib/ausgang/angaben.ts`<br>`lib/server/ausgang.ts`<br>`lib/server/mieter.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/umlagepruefung.ts`<br>`app/api/mietverhaeltnisse/[id]/anschrift-nach-auszug/route.ts`<br>`supabase/migrations/` |
| 0318 | [Angehalten wird nur, was zum Speichern eines Dokuments oder zum Erstellen der Abrechnung fehlt, und erst dort, wo es gebraucht wird; eine fehlende Kaltmiete fehlt und ist nicht 0](40-produkt/0318-angehalten-wird-nur-was-zum-speichern-oder-abrechnen-fehlt.md) | entschieden | 2026-10-07 | ja | `lib/rueckfragen.ts`<br>`lib/lesezustand.ts`<br>`lib/vertrag.ts`<br>`lib/kaltmiete.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/server/finanzen.ts`<br>`lib/finanzen/kennzahlen.ts`<br>`app/texte/kaltmiete-fehlt.ts`<br>`app/anbindung/mock.ts`<br>`components/pruefbildschirm.tsx`<br>`app/einrichtung/abschluss/ansehen.ts`<br>`app/(anwendung)/objekte/[id]/page.tsx` |
| 0319 | [Eine Rechnung bringt ihre Abschnitte und Zwischensummen vom Blatt mit; Zeilen eines Abschnitts, den das Blatt nicht als umlegbar führt, werden als nicht umlagefähig vorgeschlagen und eingeklappt, geprüft wird zweimal, und der Katalog kennt Auslagenpauschale und Direktkosten Eigentümer](40-produkt/0319-abschnitte-und-zwischensummen-vom-blatt.md) | entschieden | 2026-10-07 | — | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/abschnitte.ts`<br>`lib/zeilensumme.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/vertrag.ts`<br>`lib/katalog.ts`<br>`lib/umlagepruefung.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/kostenart-suchwoerter.json`<br>`supabase/migrations/0104_kostenart_auslagen_direktkosten.sql`<br>`app/anbindung/typen.ts`<br>`app/anbindung/http.ts` |
| 0327 | [Die Einrichtung zeigt, was eingerichtet ist, und fragt nicht, was erst die Abrechnung braucht; was offen bleibt, steht danach auf der Startseite, und kein Verweis führt aus der Einrichtung hinaus](40-produkt/0327-die-einrichtung-fragt-nicht-was-erst-die-abrechnung-braucht.md) | entschieden | 2026-10-09 | — | `app/einrichtung/abschluss/page.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`components/willkommen.tsx`<br>`components/start-uebersicht.tsx`<br>`components/knopf.tsx`<br>`app/(anwendung)/start/page.tsx` |
| 0335 | [Das Abrechnungsjahr eines Hauses kommt aus seinen eigenen Abrechnungen, eine sicher erkannte Wohnung wird an der Abrechnung eingetragen, und ihre Vorauszahlung steht als Vergleich neben der eingetragenen](40-produkt/0335-das-abrechnungsjahr-kommt-aus-den-eigenen-abrechnungen.md) | entschieden | 2026-10-10 | — | `lib/server/eigene-abrechnung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/offene-punkte.ts`<br>`lib/server/abrechnung.ts` |
| 0337 | [Ob ein Haus zu einer Eigentümergemeinschaft gehört, ist „noch offen“, bis der Vermieter es sagt; gefragt wird nicht beim Vertrag, sondern bei der Abrechnung, und vorgeschlagen nur aus einer Hausgeldabrechnung](40-produkt/0337-die-eigentuemergemeinschaft-ist-noch-offen-bis-sie-beantwortet-ist.md) | entschieden | 2026-10-10 | — | `lib/modell.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/abrechnung.ts`<br>`lib/rueckfragen.ts`<br>`lib/server/rueckfragen.ts`<br>`lib/vertrag.ts` |
| 0345 | [Ein unsicher gelesenes Ende des Mietverhältnisses und eine unsicher gelesene weitere Person werden vor einer Übernahme ohne Blick gefragt, auch wenn sie keine Pflichtangaben sind; die Schwelle für „klar“ bleibt 0,9](40-produkt/0345-ein-unsicher-gelesenes-ende-und-eine-unsichere-weitere-person-werden-gefragt.md) | entschieden | 2026-10-10 | — | `lib/rueckfragen.ts`<br>`lib/lesezustand.ts`<br>`lib/server/vertragsvorschlag.ts` |
| 0349 | [Die Finanzen bewerten auch ein Objekt, das der Vermieter erst kaufen will](40-produkt/0349-die-finanzen-bewerten-auch-ein-haus-vor-dem-kauf.md) | entschieden | 2026-10-13 | — | `lib/finanzen/kaufbewertung.ts`<br>`lib/finanzen/kaufbewertung-vorgaben.ts`<br>`lib/server/kaufbewertung.ts`<br>`app/api/kaufbewertungen/`<br>`app/(anwendung)/finanzen/`<br>`components/kaufbewertung-formular.tsx`<br>`supabase/migrations/` |
| 0351 | [Eine Antwort aus der Kurzabfrage gilt auch auf der Prüfseite, als Vorbelegung; trifft die Lage auf eine Wohnung mit einem anderen Vertrag, fragt die Kurzabfrage, ob es dieselbe Wohnung ist](40-produkt/0351-eine-antwort-gilt-auch-auf-der-pruefseite.md) | entschieden | 2026-10-13 | — | `lib/rueckfragen.ts`<br>`lib/server/vertragsvorschlag.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/rueckfragen.ts`<br>`lib/beleg/wiedererkennung.ts` |
| 0353 | [Ein Haus aus einem Vertrag hat kein Abrechnungsprinzip, bis der Vermieter es wählt; die erste Abrechnung fragt danach und rechnet erst dann](40-produkt/0353-das-abrechnungsprinzip-ist-noch-offen-bis-es-gewaehlt-ist.md) | entschieden | 2026-10-13 | ja | `lib/modell.ts`<br>`lib/rechnen.ts`<br>`lib/server/uebernahme.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/finanzen.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/belegzahlung.ts`<br>`lib/katalog.ts` |
| 0358 | [Die Rechnung wird aus der Lesung vorbelegt; sind ihre Zeilen netto ausgewiesen, bringt der Server sie auf den Rechnungsbetrag, und der Restcent geht an die Zeile mit dem größten abgeschnittenen Bruchteil](40-produkt/0358-netto-zeilen-werden-in-der-vorbelegung-auf-brutto-gebracht.md) | entschieden | 2026-10-14 | — | `lib/belegvorbelegung.ts`<br>`lib/abrechnung/geld.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/zeilensumme.ts`<br>`lib/beleg/rechnung-schema.json`<br>`lib/vertrag.ts` |
| 0359 | [Speichern an einer übernommenen Rechnung nimmt die Übernahme zurück und übernimmt neu, in einem Schritt und erst nach der Prüfung des neuen Stands; ändert sich nur der Kopf, bleiben die Kostenzeilen unberührt](40-produkt/0359-speichern-an-einer-uebernommenen-rechnung-uebernimmt-neu.md) | entschieden | 2026-10-14 | — | `lib/server/bestaetigen.ts`<br>`lib/server/feldabgleich.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts`<br>`app/anbindung/http.ts` |
| 0363 | [Eine Rechnung wird eng am Blatt gelesen — was nicht dasteht, wird nicht erfunden, eine Aufstellung mehrerer Rechnungen trägt weder Nummer noch Datum, und eine Jahresangabe oder ein Leistungsdatum im Kopf stützt den Zeitraum jeder Zeile](40-produkt/0363-eine-rechnung-wird-eng-am-blatt-gelesen.md) | entschieden | 2026-10-14 | — | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/bloecke.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/beleg/pruefung.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/lesezustand.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/vertrag.ts` |
| 0368 | [Wer eine Rechnung übernimmt, hat ihren Verteilerschlüssel durchgesehen, und „Unser Vorschlag“ kommt nur, wo für die Kostenart kein Schlüssel bekannt ist](40-produkt/0368-wer-eine-rechnung-uebernimmt-hat-ihren-schluessel-durchgesehen.md) | entschieden | 2026-10-15 | — | `lib/schluesselvorlage.ts`<br>`lib/server/schluesselvorlage.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/offene-punkte.ts`<br>`lib/server/schnappschuss.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/klaerung.ts`<br>`lib/vertrag.ts`<br>`app/api/objekte/[id]/schluesseldurchsicht/route.ts` |
| 0369 | [Der Abrechnungslauf lässt nichts bestätigen, was nichts bewirkt, prüft das Zahlungskonto schon in Schritt 1, heißt „2025/2026“, wenn das Jahr nicht am 1. Januar beginnt, und hält die Antwort zur Eigentümergemeinschaft als die des Vermieters fest](40-produkt/0369-der-abrechnungslauf-fragt-nur-was-er-braucht-und-sagt-frueh-was-fehlt.md) | entschieden | 2026-10-15 | — | `lib/server/pruefung.ts`<br>`lib/server/abrechnung.ts`<br>`lib/server/ausgang.ts`<br>`lib/ausgang/angaben.ts`<br>`lib/server/eigentuemergemeinschaft.ts`<br>`lib/server/stammdaten.ts`<br>`lib/beleg/eigene-abrechnung-schema.json`<br>`lib/eigene-abrechnung-zusammenfassung.ts`<br>`lib/abfluss.ts`<br>`lib/vertrag.ts` |
| 0374 | [Kommt dieselbe Frage der Abrechnung mehrmals, wird sie einmal gestellt — als „Alle …“, wo die Antwort für alle gleich ist, als Liste mit einem Speichern, wo sie sich unterscheidet; einzeln nur, was selten ist und je Fall verschieden](40-produkt/0374-gleiche-fragen-der-abrechnung-werden-einmal-gestellt.md) | entschieden | 2026-10-15 | — | `lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/vertrag.ts`<br>`lib/hindernisbuendel.ts`<br>`lib/server/listenantworten.ts` |
| 0379 | [Die Lohnkosten einer Rechnung werden gelesen, wenn die Rechnung sie nennt, und der Brief an den Mieter weist seinen Anteil daran auf einer eigenen Seite aus](40-produkt/0379-lohnkosten-nach-35a-werden-von-der-rechnung-gelesen-und-im-brief-ausgewiesen.md) | ersetzt | 2026-10-15 | — | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/lohnkosten.ts`<br>`lib/vertrag.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/abrechnung/zusammenfassen.ts`<br>`lib/server/ausgang.ts`<br>`lib/server/belege.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/katalog.ts`<br>`lib/meldungen.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts`<br>`app/anbindung/`<br>`components/rechnungsmaske.tsx`<br>`supabase/migrations/0131_kostenposition_lohnkosten.sql` |
| 0380 | [Der Brief an den Mieter nennt jede Kostenart mit einem Namen, den Absender überall gleich und beim Messdienst dessen Abrechnung](40-produkt/0380-der-brief-nennt-jede-kostenart-mit-einem-namen-und-einen-absender.md) | entschieden | 2026-10-15 | — | `lib/ausgang/betriebskostenabrechnung.ts` |
| 0381 | [Die Seite mit den Lohnkosten nach § 35a trägt die Angaben, die das BMF-Schreiben zu § 35a für Mieter verlangt, und sagt, dass der Vermieter unbar gezahlt hat](40-produkt/0381-die-lohnkostenseite-traegt-die-angaben-des-bmf-schreibens-zu-35a.md) | entschieden | 2026-10-15 | ja | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/lohnkosten.ts`<br>`lib/vertrag.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/abrechnung.ts`<br>`lib/abrechnung/abrechnung.ts`<br>`lib/abrechnung/zusammenfassen.ts`<br>`lib/server/ausgang.ts`<br>`lib/server/belege.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/katalog.ts`<br>`lib/meldungen.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts`<br>`app/anbindung/`<br>`components/rechnungsmaske.tsx`<br>`supabase/migrations/0131_kostenposition_lohnkosten.sql`<br>`docs/fachwissen/lohnkosten-35a.md` |
| 0383 | [Das Produkt trägt auch ohne Lesen — jede Angabe, die ein Dokument liefert, lässt sich von Hand erfassen, eine Rechnung auch ganz ohne Datei](40-produkt/0383-das-produkt-traegt-auch-ohne-lesen.md) | entschieden | 2026-10-16 | — | `lib/server/belege.ts`<br>`app/api/belege/route.ts`<br>`app/anbindung/http.ts`<br>`lib/server/rechnung-ohne-datei.ts`<br>`app/api/belege/ohne-datei/route.ts` |
| 0384 | [Tempo vor Einzelprüfung — kein Pflichtblick außer bei schweren Befunden, die Verantwortung liegt bei der Freigabe, Ungesehenes wird weder gesperrt noch markiert](40-produkt/0384-tempo-vor-einzelpruefung.md) | entschieden | 2026-10-16 | — | `lib/umlagepraxis.ts`<br>`components/umlagepraxis.tsx`<br>`components/positionstabelle.tsx` |
| 0385 | [Eine abweichende Fläche aus der eigenen Abrechnung wird beim Erstellen der Abrechnung gezeigt und dort entschieden, und die Antwort gilt, bis sich eine der beiden Zahlen ändert](40-produkt/0385-flaechenabweichung-wird-beim-erstellen-der-abrechnung-entschieden.md) | entschieden | 2026-10-16 | — | `lib/wohnflaeche.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/abrechnung.ts` |
| 0391 | [Die Abrechnung eines fremden Hauses geht ins Archiv und ergibt nie eine Umlagepraxis; ein Haus gilt bei einer eigenen Abrechnung nur bei passender Anschrift als erkannt, und eine offene neuere Abrechnung löst eine offene ältere derselben Einheit ab](40-produkt/0391-fremde-abrechnung-ins-archiv-haus-nur-bei-passender-anschrift.md) | entschieden | 2026-10-16 | — | `lib/server/eigene-abrechnung.ts`<br>`lib/fremde-abrechnung.ts`<br>`lib/server/abgeloest.ts`<br>`lib/abgeloest.ts`<br>`lib/server/belege.ts`<br>`lib/server/archiv.ts`<br>`lib/server/rueckfragen.ts`<br>`app/api/belege/[id]/abrechnung-archiv/route.ts`<br>`lib/anschrift.ts`<br>`lib/vertrag.ts` |
| 0394 | [Wird ein Absender in der Liste bekannter Namen nachträglich „jemand anderes“, gehen seine offenen Abrechnungen sofort ins Archiv, und wird er es wieder nicht, fragt die Software, ob sie zurückkommen; die Antwort „Ab Briefdatum“ gibt es auch auf der Belegseite](40-produkt/0394-nachtraege-buendel-c-rollenwechsel-und-ab-briefdatum.md) | entschieden | 2026-10-18 | — | `lib/server/hinweisantworten.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`app/api/bekannte-namen/[id]/route.ts`<br>`app/api/bekannte-namen/[id]/zurueckholen/route.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/vertrag.ts` |
| 0399 | [Ohne Bankanbindung fragen die Finanzen dezent nach der gezahlten Miete, je Mietverhältnis und Abrechnungsjahr mit „vollständig gezahlt“ oder einem Betrag; die bestätigte Miete steht als Eingang gegen das Soll, und eine vollständig gezahlte Miete gilt auch für den Vorschuss im Schritt Kosten](40-produkt/0399-ohne-bankanbindung-fragen-die-finanzen-dezent-nach-der-gezahlten-miete.md) | ersetzt | 2026-10-18 | — | `lib/server/finanzen.ts`<br>`lib/finanzen/kennzahlen.ts`<br>`lib/server/pruefung.ts`<br>`lib/zahlungen.ts`<br>`lib/vertrag.ts`<br>`app/api/`<br>`supabase/migrations/`<br>`tests/isolation.test.ts` |
| 0400 | [Das Lesemodell liest ab, was einzeln auf dem Blatt steht, und das System bildet die Summen — Zahlbetrag nur, wenn er eigens dasteht, Abschläge und getrennte Vorauszahlungen einzeln mit Fundstelle; ein Schlüssel, den das System nicht abbilden kann, wird genannt statt falsch gewählt; die Wortprüfung findet auch ein kleines „bitte“](40-produkt/0400-das-lesemodell-liest-ab-was-einzeln-dasteht-und-das-system-summiert.md) | entschieden | 2026-10-18 | — | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/eigene-abrechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/beleg/zuordnung.ts`<br>`lib/vertrag.ts`<br>`scripts/pruefe-woerter.mjs`<br>`scripts/satzregeln-bestand.json` |
| 0403 | [Druckt der Messdienst Lohnkosten nach § 35a je Wohnung, stehen sie unverändert auf der Lohnkostenseite des Briefs, mit ihrer Herkunft und in der Summe nur einmal; druckt er keine, bleibt der Satz, und das System verteilt nichts selbst](40-produkt/0403-druckt-der-messdienst-lohnkosten-je-wohnung-stehen-sie-unveraendert-auf-der-lohnkostenseite.md) | entschieden | 2026-10-18 | — | `lib/beleg/messdienst-schema.json`<br>`lib/messdienstposten.ts`<br>`lib/lohnkosten.ts`<br>`lib/server/abrechnung.ts`<br>`lib/abrechnung/zusammenfassen.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/`<br>`docs/fachwissen/lohnkosten-35a.md` |
| 0411 | [Ob ein Entwurf der Abrechnung im PDF selbst als Entwurf erkennbar sein muss und ob die Freigabe an der Datenbank vorbei gesperrt wird, ist offen; heute gilt ADR 0246, freigegeben wird genau die gesehene Datei](40-produkt/0411-ob-ein-entwurf-der-abrechnung-als-entwurf-erkennbar-sein-muss-ist-offen.md) | ersetzt | 2026-10-22 | — | `lib/server/ausgang.ts`<br>`app/api/ausgang/[id]/route.ts`<br>`components/abrechnung-an-mieter.tsx`<br>`supabase/migrations/0072_ausgangsfassung.sql` |
| 0417 | [Ein klar gelesener Mietvertrag zeigt eine ruhige Zusammenfassung mit „Anlegen“, auch bei neuem Haus, und wo die Prüfmaske bleibt, gibt es eine Zählung für Offenes, vom Server und ohne die Grenze](40-produkt/0417-klar-gelesen-heisst-zusammenfassung-und-eine-zaehlung-fuer-offenes.md) | entschieden | 2026-10-22 | — | `lib/rueckfragen.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts`<br>`components/pruefbildschirm.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx` |
| 0424 | [„Daten herunterladen“ liefert ein ZIP mit den Originaldateien je Objekt und Jahr, den freigegebenen Abrechnungen und den Stammdaten als JSON, ohne neues Paket und als Strom](40-produkt/0424-daten-herunterladen-als-zip-mit-originalen-und-stammdaten.md) | entschieden | 2026-10-27 | — | `lib/server/export.ts`<br>`lib/server/zip.ts`<br>`app/api/export/route.ts`<br>`components/daten-herunterladen.tsx` |
| 0431 | [Der Entwurf der Abrechnung trägt im PDF das Wort ENTWURF, und freigegeben wird die im selben Schritt erzeugte Fassung ohne dieses Wort](40-produkt/0431-der-entwurf-der-abrechnung-traegt-entwurf-und-freigegeben-wird-die-zugleich-erzeugte-fassung-ohne.md) | entschieden | 2026-10-28 | ja | `lib/server/ausgang.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts`<br>`tests/ausgang.test.ts` |
| 0442 | [Feedback geht über einen Knopf an ein gewähltes Element oder allgemein, liegt in einer Tabelle und meldet sich täglich nur mit der Zahl, wöchentlich mit einem Lebenszeichen](40-produkt/0442-feedback-geht-ueber-einen-knopf-an-ein-element-oder-allgemein-und-meldet-sich-nur-mit-der-zahl.md) | entschieden | 2026-10-29 | — | `supabase/migrations/`<br>`tests/isolation.test.ts`<br>`app/api/`<br>`.github/workflows/` |
| 0443 | [Zielwerte für Wartezeiten je Art des Wartens, Klick 0,1 s, Bildschirm 1 s, Speichern 1 s, Prüfen 5 s, Lesen mit Fortschritt je Dokument, gemessen an 75 von 100 Aufrufen dort, wo die Tester arbeiten](40-produkt/0443-zielwerte-fuer-wartezeiten-je-art-des-wartens.md) | entschieden | 2026-10-29 | — | `lib/server/messung.ts`<br>`scripts/ladezeiten.mjs` |
| 0448 | [Ohne Wahl folgt die Darstellung dem Gerät, eine gespeicherte Wahl bleibt](60-oberflaeche/0448-ohne-wahl-folgt-die-darstellung-dem-geraet.md) | entschieden | 2026-10-30 | — | `components/darstellung-skript.ts`<br>`components/darstellung.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0458 | [Mieteingänge werden je Mietverhältnis und Monat in einem eigenen Fenster bestätigt, nicht in den Finanzen; was das Bankkonto zeigt, steht ohne Klick da, alles andere bestätigt ein Klick auf „bezahlt“ sofort](40-produkt/0458-mieteingaenge-werden-je-monat-in-einem-eigenen-fenster-bestaetigt-nicht-in-den-finanzen.md) | entschieden | 2026-11-04 | — | `components/mieteingaenge-karte.tsx`<br>`components/start-uebersicht.tsx`<br>`components/finanzen-ansicht.tsx`<br>`components/miete-bestaetigen.tsx`<br>`lib/server/finanzen.ts`<br>`lib/finanzen/kennzahlen.ts`<br>`lib/server/pruefung.ts`<br>`lib/zahlungen.ts`<br>`app/api/`<br>`supabase/migrations/`<br>`tests/isolation.test.ts` |
| 0475 | [Eine Handwerkerrechnung mit einem Gewerk ist eine Position; die Kostenart kommt aus der Zeile, sonst aus der gekennzeichneten Überschrift, sonst aus dem Gewerk im Briefkopf; Null-, Kulanz-, Hinweis-, Zahlungs- und Steuerzeilen werden keine Position; Wohnung, Lohnkosten und Zahlvermerk werden aus der Rechnung gelesen](40-produkt/0475-eine-handwerkerrechnung-mit-einem-gewerk-ist-eine-position-und-liest-ueberschrift-wohnung-und-zahlvermerk.md) | entschieden | 2026-11-09 | — | `lib/beleg/rechnung-schema.json`<br>`lib/beleg/pruefung.ts`<br>`lib/beleg/zeilen.ts`<br>`lib/beleg/verankerung.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/belegvorbelegung.ts`<br>`lib/lohnkosten.ts`<br>`lib/lesezustand.ts`<br>`lib/server/belegentwurf.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts`<br>`components/rechnungsmaske.tsx`<br>`components/positionswerkzeuge.ts` |
| 0484 | [Die Kostenart vom Blatt — eine Leistung in Überschrift oder Betreff gilt ohne „prüfen“, ein Gewerkwort und der Briefkopf machen nie etwas klar, ein bekannter Messdienst schlägt den Messdienst vor, und zusammengefasst wird nur, was eine Kostenart trägt](40-produkt/0484-die-kostenart-vom-blatt-eine-leistung-in-ueberschrift-oder-betreff-gilt-ohne-pruefen-gewerkwoerter-und-briefkopf-nie-zusammengefasst-wird-nur-mit-kostenart.md) | entschieden | 2026-11-11 | — | `lib/belegvorbelegung.ts`<br>`lib/lesezustand.ts`<br>`lib/beleg/zuordnung.ts`<br>`lib/beleg/zuordnung-worte.json`<br>`lib/beleg/rechnung-schema.json`<br>`lib/beleg/zeilen.ts`<br>`lib/kostenart-suchwoerter.json`<br>`lib/meldungen.ts` |
| 0493 | [Eine Einheit geht mit ihrem Mietverhältnis, nachdem der Vermieter eine Frage bestätigt hat, die die Mieter nennt; die Bestätigung gilt genau den gezeigten Mietverhältnissen, und was sonst an der Einheit hängt, sperrt weiter](40-produkt/0493-eine-einheit-geht-mit-ihrem-mietverhaeltnis-nach-einer-bestaetigung-die-die-mieter-nennt.md) | entschieden | 2026-11-11 | — | `lib/server/stammdaten.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts`<br>`tests/stammdaten.test.ts` |
| 0494 | [Beim Eintragen des Versands einer Abrechnung ist der Weg freiwillig und das Datum Pflicht; ohne Weg gilt die Fassung mit dem Datum als verschickt](40-produkt/0494-beim-eintragen-des-versands-ist-der-weg-freiwillig-das-datum-pflicht.md) | entschieden | 2026-11-11 | — | `supabase/migrations/0159_versandweg_freiwillig.sql`<br>`lib/server/ausgang.ts`<br>`lib/vertrag.ts`<br>`tests/ausgang.test.ts` |
| 0498 | [Widersprechen die Lohnkosten an den Zeilen der gelesenen Lohnsumme, gilt die Summe; ein doppelt gelesener Block von Zeilen fällt als „doppelt gelesen“](40-produkt/0498-lohnsumme-gilt-gegen-widersprechende-zeilen-und-doppelt-gelesene-bloecke-fallen.md) | entschieden | 2026-11-14 | — | `lib/lohnkosten.ts`<br>`lib/beleg/zeilen.ts`<br>`lib/vertrag.ts` |
| 0499 | [Ein Rundungscent je Zeile lässt die Lohnkosten der Zeilen stehen; beim Umrechnen auf brutto bekommt jede Zeile die gedruckte Steuer ihres Satzes](40-produkt/0499-rundungscent-bei-lohnkosten-und-steuer-je-satz-beim-umrechnen-auf-brutto.md) | entschieden | 2026-11-16 | — | `lib/lohnkosten.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/beleg/pruefung.ts` |
| 0500 | [Gilt die Lohnsumme gegen die Zeilen, geht sie nur auf die Zeilen mit Lohnkosten](40-produkt/0500-lohnsumme-geht-nur-auf-zeilen-mit-lohnkosten.md) | entschieden | 2026-11-16 | — | `lib/lohnkosten.ts` |
| 0508 | [Die heruntergeladene Abrechnung heißt nach Anschrift, Lage, Mieter und Zeitraum, der Kopf der Messdienstgruppe sagt „die Abrechnung des Messdienstes“, und der Satz zum Runden entfällt](40-produkt/0508-die-abrechnung-heisst-nach-anschrift-lage-mieter-und-zeitraum-und-traegt-zwei-saetze-weniger.md) | entschieden | 2026-11-17 | — | `lib/ausgang/dateiname.ts`<br>`lib/ausgang/betriebskostenabrechnung.ts`<br>`lib/server/ausgang.ts`<br>`app/api/ausgang/[id]/route.ts` |
| 0522 | [Bis zu drei offene Punkte eines Kostendokuments fragt die Anwendung einzeln, in „Rechnungen prüfen“ an der Stelle der Maske; mehrere Positionen mit derselben offenen Kostenart sind ein Punkt, Umlegbarkeit und Vertragsfrage zählen mit, und nach der letzten Antwort übernimmt der Server ohne Karte](40-produkt/0522-bis-zu-drei-offene-punkte-eines-kostendokuments-fragt-die-anwendung-einzeln.md) | entschieden | 2026-11-17 | — | `lib/rueckfragen.ts`<br>`lib/belegvorbelegung.ts`<br>`lib/server/rueckfragen.ts`<br>`lib/server/rechnungsrueckfragen.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/vertrag.ts`<br>`lib/meldungen.ts`<br>`app/api/belege/[id]/rueckfrage/route.ts`<br>`app/api/belege/[id]/rueckfragen/route.ts` |

### Betrieb

| ID | Titel | Status | Entschieden | Fortgeschrieben | Betrifft |
|---|---|---|---|---|---|
| 0009 | [Erzeugte Dateien, die verglichen werden, enthalten nichts Nichtreproduzierbares](50-betrieb/0009-erzeugte-dateien-deterministisch.md) | entschieden | 2026-08-07 | ja | `scripts/karte.mjs`<br>`.github/workflows/pruefe.yml` |
| 0012 | [Nach jeder Migration werden die Typen neu erzeugt und mitcommittet](50-betrieb/0012-typen-nach-jeder-migration.md) | entschieden | 2026-08-07 | — | `lib/database.types.ts`<br>`scripts/typen-aktuell.mjs`<br>`tests/typen-aktuell.test.ts`<br>`package.json` |
| 0013 | [Rückbau von --passWithNoTests und der Namensfilter in den Prüfskripten](50-betrieb/0013-passwithnotests-rueckbau.md) | entschieden | 2026-08-07 | ja | `package.json`<br>`.github/workflows/pruefe.yml` |
| 0017 | [Uebungsdaten und echte Daten liegen in getrennten Datenbanken](50-betrieb/0017-getrennte-datenbanken.md) | entschieden | 2026-08-21 | ja | `supabase/config.toml`<br>`.env.example` |
| 0019 | [Die Erfassungsoberflaeche haelt ihre Daten vorlaeufig im Browser](50-betrieb/0019-erfassung-vorlaeufig-im-browser.md) | entschieden | 2026-08-21 | ja | `lib/modell.ts`<br>`app/erfassung.tsx` |
| 0023 | [Eine ADR wird abschnittsweise geschuetzt, nicht pauschal gesperrt](50-betrieb/0023-adr-abschnittsweise-schuetzen.md) | entschieden | 2026-08-21 | ja | `scripts/adr-unveraendert.mjs`<br>`.githooks/pre-commit`<br>`.github/workflows/pruefe.yml`<br>`AGENTS.md` |
| 0033 | [Jede maschinell pruefbare harte Regel bekommt eine Absicherung, die nicht am Werkzeug haengt](50-betrieb/0033-harte-regeln-zweite-schicht.md) | entschieden | 2026-09-01 | ja | `scripts/pruefe-harte-regeln.mjs`<br>`.githooks/pre-commit`<br>`.github/workflows/pruefe.yml`<br>`AGENTS.md` |
| 0036 | [Die Belegextraktion laeuft ueber Mistral, angebunden mit dem eigenen SDK](50-betrieb/0036-mistral-sdk-fuer-die-belegextraktion.md) | entschieden | 2026-09-01 | ja | `package.json`<br>`scripts/messe-extraktion.mjs` |
| 0039 | [E-Rechnungen werden mit einem allgemeinen XML-Leser gelesen, nicht mit einer ZUGFeRD-Bibliothek](50-betrieb/0039-xmldom-fuer-e-rechnungen.md) | entschieden | 2026-09-01 | — | `package.json`<br>`lib/beleg/erechnung.ts` |
| 0041 | [Die Momentaufnahme wird nicht erzeugt, aber ihre messbaren Behauptungen werden geprueft](50-betrieb/0041-momentaufnahme-wird-geprueft.md) | entschieden | 2026-09-02 | — | `docs/STAND.md`<br>`scripts/pruefe-stand.mjs`<br>`.github/workflows/pruefe.yml` |
| 0043 | [Wer welchen Pfad aendern darf, steht in CODEOWNERS und wird in der CI geprueft](50-betrieb/0043-geschuetzte-pfade.md) | entschieden | 2026-09-02 | ja | `.github/CODEOWNERS`<br>`scripts/pruefe-geschuetzte-pfade.mjs`<br>`.github/workflows/pruefe.yml` |
| 0044 | [Die Trennung zwischen Oberflaeche und Kern laeuft ueber Berechtigungen, nicht ueber Rulesets](50-betrieb/0044-trennung-ueber-berechtigungen.md) | ersetzt | 2026-09-02 | ja | `.github/CODEOWNERS`<br>`scripts/pruefe-geschuetzte-pfade.mjs` |
| 0047 | [Die Abrechnung rechnet auf dem Server, aus Datenbankzeilen statt aus dem Browserbestand](50-betrieb/0047-rechnen-auf-dem-server.md) | entschieden | 2026-09-05 | ja | `lib/server/abrechnung.ts`<br>`lib/rechnen.ts`<br>`lib/abrechnung/abrechnung.ts` |
| 0048 | [Die Form der Fachdaten und die Mechanik ihrer Zwischenlagerung liegen in getrennten Dateien](50-betrieb/0048-form-und-mechanik-getrennt.md) | entschieden | 2026-09-05 | — | `lib/modell.ts`<br>`app/speicher.ts`<br>`app/erfassung.tsx` |
| 0049 | [Hindernisse verlassen den Kern als Befund, der Satz dazu gehoert der Oberflaeche](50-betrieb/0049-hindernisse-als-befund.md) | entschieden | 2026-09-05 | — | `lib/rechnen.ts`<br>`app/texte/hindernisse.ts`<br>`app/erfassung.tsx` |
| 0050 | [Der Belegweg steht an einer Stelle, und ohne Bildquelle laeuft kein Modell](50-betrieb/0050-verarbeitung-an-einer-stelle.md) | entschieden | 2026-09-05 | — | `lib/beleg/verarbeitung.ts`<br>`scripts/messe-extraktion.mjs` |
| 0051 | [Ein Beleg wird zuerst abgelegt und dann gelesen, ueber eine Route fuer alle Aufrufer](50-betrieb/0051-belegroute.md) | entschieden | 2026-09-05 | — | `supabase/migrations/0013_beleg_extraktion.sql`<br>`lib/server/belege.ts`<br>`lib/server/modell.ts`<br>`app/api/belege/route.ts`<br>`scripts/lade-beleg-hoch.mjs` |
| 0053 | [Beide haben Schreibrecht, die Grenze liegt in CODEOWNERS und im Pflichtcheck](50-betrieb/0053-besitz-und-vier-augen.md) | ersetzt | 2026-09-05 | ja | `.github/CODEOWNERS`<br>`scripts/pruefe-geschuetzte-pfade.mjs`<br>`scripts/karte.mjs`<br>`docs/entscheidungen/60-oberflaeche/` |
| 0055 | [Offene Punkte verlassen den Kern als Befund, die Feldnamen gehoeren der Oberflaeche](50-betrieb/0055-offene-punkte-als-befund.md) | entschieden | 2026-09-05 | — | `lib/modell.ts`<br>`app/texte/offene-punkte.ts`<br>`app/erfassung.tsx` |
| 0059 | [Die Freigabe wird an der Besitzgrenze faellig und nicht bei jeder Pull Request](50-betrieb/0059-freigabe-an-der-grenze.md) | entschieden | 2026-09-08 | ja | `.github/CODEOWNERS`<br>`docs/STAND.md`<br>`.github/workflows/zustaendigkeit.yml`<br>`.github/workflows/freigabe.yml`<br>`.github/workflows/pruefe.yml`<br>`scripts/pruefe-geschuetzte-pfade.mjs`<br>`tests/geschuetzte-pfade.test.ts` |
| 0060 | [Oberflaeche und Kern liegen in einem Repository, die Grenze zieht CODEOWNERS](50-betrieb/0060-ein-repository-fuer-oberflaeche-und-kern.md) | entschieden | 2026-09-08 | — | `app/`<br>`components/`<br>`docs/oberflaeche/`<br>`.github/CODEOWNERS`<br>`scripts/pruefe-harte-regeln.mjs` |
| 0063 | [Der Vertrag zwischen Oberflaeche und Server steht als Typdatei und wird uebersetzt, nicht gelesen](50-betrieb/0063-vertrag-zwischen-oberflaeche-und-server.md) | entschieden | 2026-09-08 | — | `lib/vertrag.ts`<br>`lib/server/`<br>`app/api/`<br>`app/anbindung/`<br>`tests/vertrag.test.ts` |
| 0064 | [Objekte, Profil und Mieter gehen ueber den Server, und der Baum wird beim Aendern nicht ersetzt](50-betrieb/0064-stammdaten-ueber-den-server.md) | entschieden | 2026-09-08 | ja | `supabase/migrations/0017_profil_absender.sql`<br>`supabase/migrations/0018_mieter_zugriffsregel.sql`<br>`lib/server/stammdaten.ts`<br>`lib/server/profil.ts`<br>`app/api/objekte/`<br>`app/api/profil/`<br>`app/anbindung/index.ts` |
| 0065 | [Ein Beleg darf ankommen, bevor er weiss, wohin er gehoert](50-betrieb/0065-belegeingang-ohne-objekt.md) | entschieden | 2026-09-08 | ja | `supabase/migrations/0019_belegeingang.sql`<br>`lib/beleg/objektzuordnung.ts`<br>`lib/server/belege.ts`<br>`lib/server/bestaetigen.ts`<br>`app/api/belege/` |
| 0066 | [Der Abrechnungslauf haelt fest, was der Vermieter aussagt, und die Freigabe geht je Mietverhaeltnis](50-betrieb/0066-abrechnungslauf-ueber-den-server.md) | entschieden | 2026-09-08 | ja | `supabase/migrations/0020_abrechnungslauf.sql`<br>`lib/server/pruefung.ts`<br>`lib/server/schnappschuss.ts`<br>`app/api/objekte/[id]/pruefung/`<br>`app/api/objekte/[id]/zahlungen/`<br>`app/api/abrechnungen/` |
| 0068 | [Handlungen werden in der Anwendung vermerkt, nicht in der Datenbank ausgelöst](50-betrieb/0068-protokoll-der-handlungen.md) | entschieden | 2026-09-08 | ja | `supabase/migrations/0026_protokoll.sql`<br>`lib/server/protokoll.ts`<br>`app/api/`<br>`tests/isolation.test.ts` |
| 0079 | [Gelesen wird auf Anstoß des Vermieters, nicht beim Annehmen der Datei](50-betrieb/0079-gelesen-wird-auf-anstoss.md) | entschieden | 2026-09-10 | ja | `lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/route.ts`<br>`app/api/belege/[id]/auslesen/route.ts`<br>`tests/belegroute.test.ts` |
| 0080 | [Die abgeschickte Station steht am Server und gibt das Lesen erst frei](50-betrieb/0080-abgeschickte-station-gibt-das-lesen-frei.md) | entschieden | 2026-09-10 | ja | `supabase/migrations/0031_upload_abschluss.sql`<br>`lib/server/upload.ts`<br>`lib/server/belege.ts`<br>`app/api/einrichtung/upload/abschluss/route.ts`<br>`tests/isolation.test.ts` |
| 0087 | [next dev schreibt nicht in die Regeldatei, der Schalter dafür steht in next.config.ts](50-betrieb/0087-next-schreibt-nicht-in-die-regeldatei.md) | entschieden | 2026-09-11 | — | `next.config.ts`<br>`AGENTS.md`<br>`CLAUDE.md` |
| 0096 | [Eine versionierte Textdatei trägt kein rohes Steuerzeichen](50-betrieb/0096-keine-rohen-steuerzeichen.md) | entschieden | 2026-09-14 | — | `scripts/pruefe-harte-regeln.mjs`<br>`tests/harte-regeln.test.ts`<br>`.githooks/pre-commit`<br>`.githooks/pre-push`<br>`.github/workflows/pruefe.yml`<br>`AGENTS.md` |
| 0122 | [Ein ungepruefter Beleg im Zeitraum haelt die Abrechnung an](50-betrieb/0122-ungepruefter-beleg-im-zeitraum-haelt-die-abrechnung-an.md) | ersetzt | 2026-09-19 | ja | `lib/server/abrechnung.ts`<br>`lib/vertrag.ts`<br>`lib/rechnen.ts` |
| 0129 | [Belege gehen in Stücken in die Ablage, und die Oberfläche zeigt, wie weit](50-betrieb/0129-belege-gehen-in-stuecken-in-die-ablage.md) | entschieden | 2026-09-19 | — | `lib/server/supabase.ts`<br>`lib/server/belege.ts`<br>`app/anbindung/http.ts`<br>`components/upload.tsx` |
| 0136 | [Die Bestätigung der Mietverhältnisse hält die Abrechnung an, und was sich geändert hat, wird dort nachgetragen](50-betrieb/0136-die-bestaetigung-der-mietverhaeltnisse-haelt-die-abrechnung-an.md) | ersetzt | 2026-09-20 | — | `lib/server/abrechnung.ts`<br>`lib/server/pruefung.ts`<br>`lib/vertrag.ts`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx` |
| 0138 | [Ein Blatt, das der Browser nicht zeigt, bekommt eine Anzeigefassung als JPEG](50-betrieb/0138-ein-blatt-das-der-browser-nicht-zeigt-bekommt-eine-anzeigefassung.md) | ersetzt | 2026-09-20 | — | `lib/server/anzeige.ts`<br>`lib/server/belege.ts`<br>`lib/server/blatt.ts`<br>`package.json`<br>`next.config.ts`<br>`tests/anzeige.test.ts` |
| 0187 | [Jedes Blatt wird ein Bild, eines je Seite, als WebP](50-betrieb/0187-jedes-blatt-wird-ein-bild-je-seite.md) | entschieden | 2026-09-23 | — | `lib/server/anzeige.ts`<br>`lib/server/blatt.ts`<br>`lib/server/belege.ts`<br>`components/blattpruefer.tsx`<br>`package.json`<br>`next.config.ts`<br>`tests/anzeige.test.ts` |
| 0190 | [Die Liste der angebundenen Aufrufe wird erzeugt, und ihre Datei gehoert beiden](50-betrieb/0190-die-anbindungsliste-wird-erzeugt.md) | entschieden | 2026-09-23 | — | `app/anbindung/index.ts`<br>`app/anbindung/http.ts`<br>`lib/vertrag.ts`<br>`scripts/angebunden.mjs`<br>`.github/CODEOWNERS` |
| 0193 | [Die Datenbank wird nach dem Einspielen geprüft und nicht nur ihre Migrationen gelesen](50-betrieb/0193-die-datenbank-wird-nach-dem-einspielen-geprueft.md) | entschieden | 2026-09-23 | — | `scripts/schema.mjs`<br>`.github/workflows/pruefe.yml`<br>`tests/schema.test.ts` |
| 0194 | [Der Datenbankclient des Servers trägt die Schemabeschreibung](50-betrieb/0194-der-datenbankclient-traegt-die-schemabeschreibung.md) | entschieden | 2026-09-23 | — | `lib/server/supabase.ts`<br>`lib/server/reihe.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/belege.ts`<br>`lib/server/protokoll.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/profil.ts`<br>`lib/database.types.ts` |
| 0195 | [Wie das Schema heute aussieht, zeigt die Datenbank selbst und keine Datei, die jemand pflegt](50-betrieb/0195-das-schema-wird-aus-der-datenbank-gezeigt.md) | entschieden | 2026-09-23 | — | `scripts/schema.mjs`<br>`docs/schema-README.md`<br>`AGENTS.md`<br>`.github/workflows/pruefe.yml` |
| 0197 | [Ob neue Migrationen einen Zeitstempel statt einer laufenden Nummer tragen, ist nicht entschieden](50-betrieb/0197-migrationen-mit-zeitstempel-statt-laufender-nummer.md) | offen | 2026-09-23 | — | `supabase/migrations/`<br>`scripts/nummern.mjs`<br>`scripts/ablauf-wache.mjs` |
| 0264 | [Ein Testlauf wird in der Datenbank archiviert, bevor das Konto geleert wird](50-betrieb/0264-ein-testlauf-wird-archiviert-bevor-das-konto-geleert-wird.md) | entschieden | 2026-10-02 | — | `supabase/migrations/0083_laeufe.sql`<br>`scripts/konto-zuruecksetzen.mjs`<br>`scripts/laeufe.mjs`<br>`tests/laeufe.test.ts`<br>`.claude/skills/testlauf/` |
| 0265 | [Was überschrieben, gelesen oder abgewiesen wird, bleibt nachvollziehbar](50-betrieb/0265-was-ein-lauf-festhaelt.md) | entschieden | 2026-10-02 | — | `supabase/migrations/0084_verlauf.sql`<br>`supabase/migrations/0103_zuordnung_vorbelegt.sql`<br>`lib/server/modell.ts`<br>`lib/server/belege.ts`<br>`lib/server/beiseite.ts`<br>`lib/server/supabase.ts`<br>`lib/server/protokoll.ts`<br>`lib/server/mietanpassung.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/beleg/verarbeitung.ts`<br>`scripts/schema.mjs`<br>`scripts/laeufe.mjs`<br>`lib/server/einrichtungsvermerk.ts`<br>`app/api/einrichtung/vermerk/route.ts`<br>`app/api/` |
| 0269 | [Eine Datenbankregel, die eine Eingabe abweist, ist eine Absage mit Satz und kein Serverfehler](50-betrieb/0269-eine-verletzte-datenbankregel-ist-eine-absage.md) | entschieden | 2026-10-04 | — | `lib/server/supabase.ts`<br>`lib/vertrag.ts`<br>`lib/server/stammdaten.ts`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/bestaetigen.ts` |
| 0295 | [Ein ungeprüfter Beleg hält die Abrechnung an, beim Leistungsprinzip gemessen am gelesenen Leistungszeitraum, ohne ihn am Rechnungsdatum bis drei Monate nach dem Zeitraum](50-betrieb/0295-ungepruefter-beleg-haelt-nach-seinem-zeitraum-an.md) | ersetzt | 2026-10-06 | — | `lib/server/abrechnung.ts`<br>`lib/vertrag.ts`<br>`lib/rechnen.ts` |
| 0298 | [Ein Beleg wird vor dem Einlesen gemessen, die Texterkennung hat ein Zeitlimit, und keine Liste wird still abgeschnitten](50-betrieb/0298-grenzen-vor-dem-einlesen-und-keine-liste-still-abgeschnitten.md) | ersetzt | 2026-10-06 | — | `app/api/belege/route.ts`<br>`lib/server/belege.ts`<br>`lib/server/anzeige.ts`<br>`lib/server/modell.ts`<br>`lib/server/supabase.ts`<br>`supabase/config.toml` |
| 0311 | [Nach dem Abschicken liest der Server die Blätter selbst, die einer Station bis zu vier gleichzeitig, versucht ein gescheitertes Lesen nach 30, 60 und 120 Sekunden noch einmal und nimmt Liegengebliebenes beim nächsten Abruf wieder auf; die Oberfläche zeigt nur noch den Fortschritt](50-betrieb/0311-der-server-liest-eine-abgeschickte-station-selbst.md) | ersetzt | 2026-10-06 | ja | `lib/server/belege.ts`<br>`lib/server/dokument.ts`<br>`lib/server/zusammenfuegen.ts`<br>`lib/server/upload.ts`<br>`lib/server/ungelesen.ts`<br>`lib/server/modell.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/auslesen/route.ts`<br>`app/api/einrichtung/upload/abschluss/route.ts`<br>`app/api/einrichtung/upload/lesestand/route.ts` |
| 0315 | [Ein zu prüfender Beleg im Zeitraum hält die Abrechnung nicht mehr an, sondern wird gewarnt; eine durchweg klar gelesene Rechnung wird ohne Klick übernommen und mit der Freigabe der Abrechnung geprüft](50-betrieb/0315-ungepruefter-beleg-warnt-klare-rechnung-ohne-klick.md) | entschieden | 2026-10-07 | ja | `lib/server/abrechnung.ts`<br>`lib/server/bestaetigen.ts`<br>`lib/server/rechnung-ohne-karte.ts`<br>`lib/server/lesen.ts`<br>`lib/server/bestaetigte-art.ts`<br>`lib/server/finanzen.ts`<br>`lib/server/pruefung.ts`<br>`lib/server/schnappschuss.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/[id]/rechnung-uebernahme/route.ts`<br>`app/api/abrechnungen/[id]/freigabe/route.ts`<br>`app/api/belege/[id]/auslesen/route.ts`<br>`lib/server/ausgang.ts`<br>`app/api/ausgang/[id]/freigabe/route.ts` |
| 0361 | [Die Zeitgrenze eines Leseversuchs gilt je Fragebogen, vier Minuten für die Abrechnung eines Messdienstes und zwei für die übrigen und die Einordnung; der Server hält jede Grenze mit einer eigenen Uhr, und nach einer Zeitüberschreitung versucht er es genau einmal von selbst](50-betrieb/0361-die-zeitgrenze-gilt-je-fragebogen-und-haelt-mit-eigener-uhr.md) | entschieden | 2026-10-14 | — | `lib/server/modell.ts`<br>`lib/server/lesen.ts`<br>`lib/beleg/lesezustand.ts`<br>`app/api/belege/[id]/auslesen/route.ts`<br>`app/api/belege/route.ts`<br>`lib/server/belege.ts`<br>`lib/server/anzeige.ts`<br>`lib/server/supabase.ts`<br>`supabase/config.toml` |
| 0387 | [Lasse kann an einem Issue im Voraus freigeben, dass Nico bestimmte Serverdateien ändert; die Freigabe gilt nur für die genannten Dateien, nur für Nico, nur solange das Issue offen ist, und nie für den Rechenkern, die Datenbank, die Abhängigkeiten und die Prüfungen selbst](50-betrieb/0387-freigabe-im-voraus-gilt-nur-fuer-die-genannten-dateien.md) | entschieden | 2026-10-16 | — | `scripts/pruefe-geschuetzte-pfade.mjs`<br>`.github/workflows/zustaendigkeit.yml`<br>`tests/geschuetzte-pfade.test.ts`<br>`ABLAUF.md` |
| 0395 | [Ein Dokument wird nur in festen Grenzen ausgepackt, durchsucht und gelesen — 2 MiB je eingebettetem Strom und 16 MiB zusammen, der Vorspann einer XML nur am Anfang, höchstens 50 Seiten fürs Lesen — und eine XML, die keine Rechnung ist, wird nicht abgelegt](50-betrieb/0395-ein-dokument-wird-nur-in-festen-grenzen-ausgepackt-durchsucht-und-gelesen.md) | entschieden | 2026-10-18 | ja | `lib/beleg/sortierung.ts`<br>`lib/beleg/__tests__/sortierung.test.ts`<br>`lib/server/belege.ts`<br>`lib/server/modell.ts`<br>`lib/server/lesen.ts`<br>`lib/server/anzeige.ts`<br>`lib/meldungen.ts` |
| 0418 | [Offene Fragen und Wünsche an den Server kommen als Issue und nicht als offene ADR, und die ADR schreibt, wer baut, beim Bauen](50-betrieb/0418-offene-fragen-kommen-als-issue-und-die-adr-schreibt-wer-baut.md) | entschieden | 2026-10-24 | — | `AGENTS.md`<br>`docs/entscheidungen/README.md` |
| 0420 | [Ein Ausfall des Lesedienstes ist ein eigener Zustand mit eigenem Satz, ohne Wiederholungen im Hintergrund, er hält die Einrichtung nicht an, und ein neuer Anstoß antwortet sofort](50-betrieb/0420-ein-ausfall-des-lesedienstes-ist-ein-eigener-zustand-ohne-wiederholung.md) | entschieden | 2026-10-26 | — | `lib/beleg/lesezustand.ts`<br>`lib/server/lesen.ts`<br>`lib/server/belege.ts`<br>`lib/server/upload.ts`<br>`lib/meldungen.ts`<br>`lib/vertrag.ts` |
| 0440 | [Die Datenbank der Tester ist ein kostenloses Supabase-Projekt in Frankfurt; Datenbank und Dateien werden jede Nacht verschlüsselt selbst gesichert, ohne Rücksprung auf die Minute, und erst ein geübter Rücksprung zählt](50-betrieb/0440-die-testerdatenbank-ist-ein-kostenloses-projekt-und-wird-jede-nacht-selbst-gesichert.md) | ersetzt | 2026-10-29 | — | `.github/workflows/`<br>`scripts/lege-person-an.mjs`<br>`scripts/konto-zuruecksetzen.mjs`<br>`scripts/lauf-sichern.mjs` |
| 0450 | [Die Datenbank der Tester ist ein kostenloses Supabase-Projekt in Frankfurt; Datenbank und Dateien werden jede Nacht mit Lasses öffentlichem Schlüssel verschlüsselt, 180 Tage bei Fly in Frankfurt aufbewahrt, und der geübte Rücksprung läuft in eine Wegwerfdatenbank im GitHub-Lauf](50-betrieb/0450-die-testerdatenbank-wird-jede-nacht-gesichert-und-180-tage-aufbewahrt.md) | entschieden | 2026-10-30 | ja | `.github/workflows/`<br>`scripts/ziel.mjs`<br>`scripts/sicherung-zaehlung.sql`<br>`scripts/lege-person-an.mjs`<br>`scripts/lege-testnutzer-an.mjs`<br>`scripts/konto-zuruecksetzen.mjs`<br>`scripts/konto-entfernen.mjs`<br>`supabase/projekte.json` |
| 0453 | [Im Betrieb gibt es keinen Nachbau; die Anwendung auf Fly läuft nur in der Stellung „http“, und was es nur im Nachbau gibt, ist dort gesperrt und ausgeblendet, angebunden wird erst, was die Generalprobe vermisst](50-betrieb/0453-im-betrieb-gibt-es-keinen-nachbau.md) | entschieden | 2026-10-30 | — | `app/anbindung/index.ts`<br>`Dockerfile`<br>`.github/workflows/` |
| 0463 | [Der Code der Anwendung nennt den Dienstschlüssel nie, maschinell geprüft; jeder fremde Baustein in den Läufen bei GitHub steht auf der Prüfsumme eines Commits](50-betrieb/0463-kein-dienstschluessel-im-code-der-anwendung-und-fremde-bausteine-auf-festem-stand.md) | entschieden | 2026-11-04 | — | `scripts/pruefe-harte-regeln.mjs`<br>`tests/harte-regeln.test.ts`<br>`tests/fremde-bausteine.test.ts`<br>`.github/workflows/` |
| 0464 | [Ein Konto hält den Server nicht für alle an; Bilder bis 80 Megapixel, eine Umwandlung zur Zeit, PDFs im eigenen Arbeitsprozess mit 60 Sekunden, ein Fehlschlag wird eine Stunde nicht wiederholt, und Tagesgrenzen je Konto für Feedback, Protokoll und Dokumente](50-betrieb/0464-ein-konto-haelt-den-server-nicht-fuer-alle-an.md) | entschieden | 2026-11-04 | ja | `lib/server/anzeige.ts`<br>`lib/server/anzeige-pdf.mjs`<br>`lib/server/blatt.ts`<br>`lib/server/belege.ts`<br>`lib/server/feedback.ts`<br>`lib/server/rechnung-ohne-datei.ts`<br>`lib/meldungen.ts`<br>`supabase/migrations/0150_tagesgrenzen.sql`<br>`supabase/migrations/0155_tagesgrenzen_zeit_vom_server.sql`<br>`lib/server/wiederherstellen.ts`<br>`.github/workflows/sicherung.yml` |
| 0465 | [Im Ernstfall wird die Sicherung in ein neues, leeres Projekt zurückgespielt, nie in die beschädigte Datenbank; die Anwendung steht dabei still, und der private Schlüssel bleibt allein bei Lasse](50-betrieb/0465-im-ernstfall-wird-in-ein-neues-projekt-zurueckgespielt-und-der-schluessel-bleibt-bei-lasse.md) | entschieden | 2026-11-04 | — | `docs/betrieb/ruecksprung-im-ernstfall.md`<br>`.github/workflows/sicherung.yml`<br>`.github/workflows/ruecksprung.yml`<br>`scripts/sicherung-zaehlung.sql` |
| 0489 | [Gelesen wird so viel zugleich, wie die Grenzen des Anbieters für alle Konten und der Speicher des Servers erlauben, kein Konto bekommt mehr als die Hälfte, solange ein anderes wartet, nach einer Absage wird langsamer gelesen, das Lesen beginnt von selbst, wenn nichts mehr kommt, und jeder Lauf misst seine Minuten je zehn Blätter](50-betrieb/0489-gelesen-wird-so-viel-zugleich-wie-anbieter-und-server-fuer-alle-konten-erlauben.md) | entschieden | 2026-11-11 | ja | `lib/beleg/lesetakt.ts`<br>`lib/server/lesetakt.ts`<br>`lib/server/lesen.ts`<br>`lib/server/modell.ts`<br>`lib/server/vormerkung.ts`<br>`lib/server/upload.ts`<br>`lib/beleg/restzeit.ts`<br>`lib/beleg/lesezustand.ts`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`app/api/belege/route.ts`<br>`app/api/einrichtung/upload/abschluss/route.ts`<br>`app/api/einrichtung/upload/lesestand/route.ts`<br>`app/api/einrichtung/abschluss/route.ts` |
| 0490 | [Ein quer fotografiertes Blatt wird nach dem Lesen aus den Kästen seiner Zeilen aufgerichtet, je Seite und in einer eigenen Angabe neben EXIF; Bild und Rahmen drehen mit, und der Vermieter kann die Drehung einer Seite selbst setzen](50-betrieb/0490-ein-quer-fotografiertes-blatt-wird-nach-dem-lesen-aus-den-kaesten-aufgerichtet.md) | entschieden | 2026-11-11 | ja | `lib/beleg/ausrichtung.ts`<br>`lib/server/aufrichten.ts`<br>`lib/server/belege.ts`<br>`lib/server/blatt.ts`<br>`lib/server/anzeige.ts`<br>`lib/server/anzeige-pdf.mjs`<br>`lib/server/protokoll.ts`<br>`lib/vertrag.ts`<br>`supabase/migrations/0158_beleg_inhaltsdrehung.sql`<br>`app/api/belege/[id]/drehung/route.ts` |
| 0497 | [Eine Rechnung, die ohne jeden Betrag zurückkommt, obwohl ihr Text Geld nennt, wird bis zu zweimal neu gelesen; die erste Lesung mit Betrag gilt](50-betrieb/0497-eine-rechnung-ohne-betrag-wird-neu-gelesen.md) | entschieden | 2026-11-13 | ja | `lib/server/modell.ts`<br>`lib/beleg/ohne-betrag.ts` |
| 0501 | [Was nach dem letzten gelesenen Blatt noch kommt, wird mit 16 Sekunden und einer Sekunde je Blatt geschätzt, nicht mit einer festen Minute](50-betrieb/0501-was-nach-dem-letzten-blatt-noch-kommt-waechst-mit-der-zahl-der-blaetter.md) | entschieden | 2026-11-16 | ja | `lib/beleg/restzeit.ts`<br>`lib/beleg/__tests__/restzeit.test.ts`<br>`lib/server/__tests__/zusammenfuegen.test.ts` |
| 0514 | [Serverfehler werden jede Nacht über alle Konten gezählt und melden sich als roter GitHub-Lauf; Abstürze an antwortFehler() vorbei fängt instrumentation.ts und schreibt sie ins Protokoll des Kontos, sofern die Anfrage eines trägt](50-betrieb/0514-serverfehler-jede-nacht-zaehlen-abstuerze-ins-protokoll.md) | entschieden | 2026-11-17 | — | `.github/workflows/serverfehler.yml`<br>`scripts/serverfehler.sql`<br>`scripts/serverfehler-zaehlen.mjs`<br>`instrumentation.ts`<br>`lib/server/absturz.ts`<br>`lib/server/supabase.ts` |

### Oberflaeche

| ID | Titel | Status | Entschieden | Fortgeschrieben | Betrifft |
|---|---|---|---|---|---|
| 0069 | [Die Postleitzahl füllt den Ort aus einer Liste im Projekt](60-oberflaeche/0069-postleitzahl-fuellt-den-ort.md) | entschieden | 2026-09-09 | ja | `app/plz.ts`<br>`app/plz-orte.json`<br>`app/einrichtung/profil/page.tsx`<br>`components/objektformular.tsx` |
| 0076 | [Der geführte Rundgang wird selbst gebaut, und sein Stand liegt im Browser](60-oberflaeche/0076-gefuehrter-rundgang.md) | entschieden | 2026-09-09 | ja | `components/tour/rundgang.tsx`<br>`components/tour/schritte.ts`<br>`components/tour/position.ts`<br>`app/tour.ts`<br>`app/(anwendung)/hilfe/page.tsx` |
| 0082 | [Die Anwendung beginnt auf einer Startseite, die zeigt, was noch fehlt](60-oberflaeche/0082-startseite-zeigt-was-fehlt.md) | ersetzt | 2026-09-10 | — | `app/page.tsx`<br>`app/(anwendung)/start/page.tsx`<br>`app/anbindung/index.ts`<br>`components/hauptnavigation.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0091 | [Der Prüfbildschirm zeigt, was gelesen wurde, und übernimmt nichts — Stufe 1 mit vier Lesezuständen und einer gesetzten Schwelle](60-oberflaeche/0091-der-pruefbildschirm-zeigt-und-uebernimmt-nicht.md) | entschieden | 2026-09-11 | ja | `components/pruefbildschirm.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/mietvertraege/page.tsx`<br>`components/upload.tsx`<br>`app/anbindung/typen.ts`<br>`app/anbindung/client.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/mock.ts`<br>`docs/oberflaeche/designsystem.md` |
| 0093 | [Die Einnahmen bestätigt der Vermieter im Schritt Abschluss, mit der Zahl vor dem Haken — gebaut gegen den Mock, in der Form der noch fehlenden Route](60-oberflaeche/0093-einnahmen-bestaetigen-im-abschluss.md) | ersetzt | 2026-09-11 | ja | `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx`<br>`app/anbindung/typen.ts`<br>`app/anbindung/client.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/mock.ts` |
| 0094 | [Der Prüfbildschirm zeigt das Blatt mit Rahmen und übernimmt auf einen Klick — Stufe 2](60-oberflaeche/0094-der-pruefbildschirm-zeigt-das-blatt-und-uebernimmt.md) | entschieden | 2026-09-12 | ja | `components/pruefbildschirm.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/objekte/page.tsx`<br>`app/einrichtung/upload/bestaetigen/page.tsx`<br>`components/objektformular.tsx`<br>`app/anbindung/typen.ts`<br>`app/anbindung/client.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/mock.ts`<br>`app/anbindung/index.ts`<br>`docs/oberflaeche/designsystem.md`<br>`docs/oberflaeche/projekt.md` |
| 0104 | [Halb ausgefüllte Einrichtungsformulare liegen im Browser, und der Entwurf schlägt den Serverstand](60-oberflaeche/0104-entwurf-der-einrichtung-im-browser.md) | entschieden | 2026-09-14 | ja | `app/entwurf.ts`<br>`app/einrichtung/profil/page.tsx`<br>`app/einrichtung/abschluss/page.tsx`<br>`app/sitzung.ts` |
| 0107 | [Die eigene Abrechnung hat zwei Bildschirme — je Blatt prüfen, je Haus und Jahr die Praxis bestätigen](60-oberflaeche/0107-die-eigene-abrechnung-hat-zwei-bildschirme.md) | ersetzt | 2026-09-15 | ja | `components/blattpruefer.tsx`<br>`components/abrechnungspruefung.tsx`<br>`components/umlagepraxis.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/umlage/page.tsx`<br>`app/einrichtung/upload/abrechnung/page.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx`<br>`app/texte/proben.ts`<br>`app/texte/auffaelligkeiten.ts`<br>`components/upload.tsx`<br>`app/anbindung/typen.ts`<br>`app/anbindung/mock.ts` |
| 0108 | [Die Oberfläche hat gerundete Ecken, 12 px für Behälter und 8 px für Bedienelemente](60-oberflaeche/0108-ecken-sind-gerundet.md) | entschieden | 2026-09-15 | — | `app/globals.css`<br>`docs/oberflaeche/designsystem.md`<br>`components/schale.tsx`<br>`components/feld.tsx`<br>`components/hauptnavigation.tsx`<br>`components/blattpruefer.tsx`<br>`components/objektformular.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx`<br>`app/(anwendung)/hilfe/page.tsx`<br>`app/(anwendung)/einstellungen/page.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/(anwendung)/belege/[id]/page.tsx`<br>`app/einrichtung/abschluss/page.tsx` |
| 0109 | [Der Bereich Finanzen zeigt, was ein Haus einbringt, und rechnet beim Lesen](60-oberflaeche/0109-finanzen-zeigen-was-das-haus-einbringt.md) | entschieden | 2026-09-15 | ja | `supabase/migrations/0040_anschaffung_und_darlehen.sql`<br>`lib/finanzen/kennzahlen.ts`<br>`lib/server/finanzen.ts`<br>`lib/vertrag.ts`<br>`app/api/finanzen/[jahr]/route.ts`<br>`app/api/objekte/[id]/finanzierung/route.ts`<br>`app/(anwendung)/finanzen/page.tsx`<br>`app/(anwendung)/finanzen/[id]/page.tsx`<br>`app/anbindung/typen.ts`<br>`components/kennzahl.tsx`<br>`components/diagramme.tsx`<br>`components/finanzkacheln.tsx`<br>`components/finanzierungsformular.tsx`<br>`components/hauptnavigation.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0110 | [Die Seiten der Anwendung treten auf, die Schritte eines Ablaufs nicht](60-oberflaeche/0110-die-seiten-der-anwendung-treten-auf.md) | ersetzt | 2026-09-15 | — | `app/globals.css`<br>`docs/oberflaeche/designsystem.md`<br>`app/(anwendung)/layout.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx` |
| 0112 | [Eine Anmeldung mitten in der Einrichtung führt dorthin, wo sie stehengeblieben ist](60-oberflaeche/0112-anmeldung-fuehrt-dorthin-wo-die-einrichtung-stehengeblieben-ist.md) | entschieden | 2026-09-18 | — | `app/page.tsx`<br>`lib/server/profil.ts`<br>`lib/vertrag.ts`<br>`app/anbindung/typen.ts`<br>`app/anbindung/mock.ts`<br>`app/anbindung/http.ts` |
| 0113 | [Ein abgelegtes Dokument heißt, was auf ihm steht](60-oberflaeche/0113-dokumente-heissen-was-auf-ihnen-steht.md) | ersetzt | 2026-09-18 | — | `lib/beleg/benennung.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`components/blattpruefer.tsx` |
| 0116 | [Jede Seite und jede Ansicht tritt gleich auf, auch die Abläufe](60-oberflaeche/0116-jede-seite-tritt-gleich-auf.md) | entschieden | 2026-09-18 | — | `app/globals.css`<br>`components/seitenrahmen.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx`<br>`app/einrichtung/fertig/page.tsx`<br>`app/anmeldung/page.tsx`<br>`app/agb/page.tsx`<br>`app/datenschutz/page.tsx`<br>`app/erfassung/page.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0117 | [Prüfen und Übernehmen sind ein Bildschirm — jeder gelesene Wert ist ein Feld](60-oberflaeche/0117-pruefen-und-uebernehmen-sind-ein-bildschirm.md) | entschieden | 2026-09-18 | ja | `components/pruefbildschirm.tsx`<br>`components/blattpruefer.tsx`<br>`components/seitenrahmen.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx` |
| 0124 | [Die Einrichtung lässt sich jederzeit verlassen und sagt, dass der Stand bleibt](60-oberflaeche/0124-die-einrichtung-laesst-sich-verlassen-und-sagt-dass-der-stand-bleibt.md) | entschieden | 2026-09-19 | — | `components/seitenrahmen.tsx`<br>`app/einrichtung/spaeter/page.tsx`<br>`app/page.tsx`<br>`lib/server/profil.ts`<br>`lib/vertrag.ts` |
| 0131 | [Der 3px-Strich links entfällt überall, wo er nichts trägt](60-oberflaeche/0131-der-strich-links-entfaellt.md) | entschieden | 2026-09-19 | — | `components/schale.tsx`<br>`components/feld.tsx`<br>`components/hauptnavigation.tsx`<br>`components/upload.tsx`<br>`app/erfassung/erfassung.css`<br>`docs/oberflaeche/designsystem.md` |
| 0132 | [Nach der Einrichtung wird in der Anwendung gepflegt, nicht in der Einrichtung](60-oberflaeche/0132-nach-der-einrichtung-wird-in-der-anwendung-gepflegt.md) | entschieden | 2026-09-19 | — | `app/(anwendung)/start/page.tsx`<br>`app/(anwendung)/einstellungen/page.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx`<br>`app/einrichtung/profil/page.tsx`<br>`components/profilformular.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx` |
| 0133 | [Die Oberfläche hat einen Dunkelmodus, der dem Gerät folgt und sich je Gerät umstellen lässt](60-oberflaeche/0133-die-oberflaeche-hat-einen-dunkelmodus.md) | entschieden | 2026-09-19 | — | `app/globals.css`<br>`app/layout.tsx`<br>`app/(anwendung)/einstellungen/page.tsx`<br>`components/darstellung.tsx`<br>`components/__tests__/dunkelmodus.test.ts`<br>`docs/oberflaeche/designsystem.md` |
| 0134 | [Die Einstellungen sind eine Liste von Bereichen, und jeder Bereich hat seine eigene Seite](60-oberflaeche/0134-die-einstellungen-sind-eine-liste-von-bereichen-mit-eigenen-seiten.md) | entschieden | 2026-09-19 | — | `app/(anwendung)/einstellungen/page.tsx`<br>`app/(anwendung)/einstellungen/konto/page.tsx`<br>`app/(anwendung)/einstellungen/darstellung/page.tsx`<br>`app/(anwendung)/einstellungen/bankverbindungen/page.tsx`<br>`app/(anwendung)/einstellungen/zuordnung/page.tsx`<br>`app/(anwendung)/einstellungen/abrechnung/page.tsx`<br>`app/(anwendung)/start/page.tsx`<br>`components/einstellungen.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0135 | [Der Erklärtext hinter dem Info-Knopf schwebt über der Seite, statt sie zu verschieben](60-oberflaeche/0135-der-erklaertext-schwebt-ueber-der-seite.md) | entschieden | 2026-09-19 | ja | `components/feld.tsx`<br>`components/schale.tsx`<br>`components/auswahl.tsx`<br>`app/globals.css`<br>`docs/oberflaeche/designsystem.md` |
| 0137 | [Ein gelesenes Dokument erscheint in dem Schritt, in den es gehört](60-oberflaeche/0137-ein-gelesenes-blatt-liegt-im-richtigen-schritt.md) | entschieden | 2026-09-20 | — | `components/upload.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx`<br>`app/einrichtung/upload/rechnungen/page.tsx`<br>`app/einrichtung/upload/objekte/page.tsx`<br>`app/anbindung/mock.ts`<br>`app/einrichtung/upload/abrechnung/umlage/page.tsx`<br>`app/(anwendung)/objekte/[id]/umlagepraxis/page.tsx` |
| 0139 | [Der Upload ist kein eigener Schritt, sondern der Weg zum Objekt](60-oberflaeche/0139-der-upload-ist-kein-eigener-schritt.md) | ersetzt | 2026-09-20 | — | `components/fortschritt.tsx`<br>`app/einrichtung/upload/page.tsx`<br>`app/einrichtung/upload/mietvertraege/page.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/objekte/page.tsx`<br>`app/einrichtung/upload/abrechnung/page.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/umlage/page.tsx`<br>`app/einrichtung/upload/rechnungen/page.tsx`<br>`app/einrichtung/upload/bestaetigen/page.tsx`<br>`docs/oberflaeche/designsystem.md`<br>`docs/oberflaeche/onboarding-texte.md`<br>`docs/oberflaeche/projekt.md` |
| 0140 | [Der Upload ist kein eigener Schritt und keine eigene Frage](60-oberflaeche/0140-die-upload-frage-steht-auf-der-ersten-upload-seite.md) | entschieden | 2026-09-20 | ja | `components/fortschritt.tsx`<br>`app/einrichtung/upload/page.tsx`<br>`app/einrichtung/upload/mietvertraege/page.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/objekte/page.tsx`<br>`app/einrichtung/upload/abrechnung/page.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/umlage/page.tsx`<br>`app/einrichtung/upload/rechnungen/page.tsx`<br>`app/einrichtung/upload/bestaetigen/page.tsx`<br>`docs/oberflaeche/onboarding-texte.md` |
| 0141 | [Alle abgelegten Dokumente haben eine eigene Seite in der Leiste](60-oberflaeche/0141-alle-abgelegten-dokumente-haben-eine-eigene-seite.md) | ersetzt | 2026-09-20 | — | `components/hauptnavigation.tsx`<br>`app/(anwendung)/dokumente/page.tsx`<br>`app/(anwendung)/dokumente/[id]/page.tsx`<br>`app/anbindung/typen.ts`<br>`docs/oberflaeche/designsystem.md` |
| 0144 | [Der Erklärsatz unter der Überschrift entfällt](60-oberflaeche/0144-der-erklaersatz-unter-der-ueberschrift-entfaellt.md) | entschieden | 2026-09-20 | — | `components/seitenrahmen.tsx`<br>`app/einrichtung/konto/page.tsx`<br>`app/einrichtung/profil/page.tsx`<br>`app/einrichtung/mietverhaeltnisse/page.tsx`<br>`app/einrichtung/abschluss/page.tsx`<br>`app/einrichtung/upload/mietvertraege/page.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/objekte/page.tsx`<br>`app/einrichtung/upload/abrechnung/page.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/umlage/page.tsx`<br>`app/einrichtung/upload/rechnungen/page.tsx`<br>`app/einrichtung/upload/bestaetigen/page.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/(anwendung)/hilfe/page.tsx`<br>`app/erfassung.tsx`<br>`app/erfassung/page.tsx`<br>`docs/oberflaeche/designsystem.md`<br>`docs/oberflaeche/onboarding-texte.md` |
| 0145 | [Ein Wort je Sache — die Wortliste des Produkts](60-oberflaeche/0145-ein-wort-je-sache.md) | entschieden | 2026-09-20 | ja | `app`<br>`components`<br>`scripts/pruefe-woerter.mjs`<br>`.githooks/pre-commit`<br>`.github/workflows/pruefe.yml`<br>`docs/oberflaeche/ARBEITSWEISE.md`<br>`docs/oberflaeche/onboarding-texte.md`<br>`components/__tests__/erklaerungen.test.ts` |
| 0147 | [Zwei Gebäude an einer Anschrift entstehen nur nach Warnung und leerem Häkchen, und der Server vergibt ihre Unterscheidungsnummer](60-oberflaeche/0147-zwei-gebaeude-an-einer-anschrift-brauchen-warnung-und-haekchen.md) | entschieden | 2026-09-21 | — | `components/objektformular.tsx`<br>`components/pruefbildschirm.tsx`<br>`app/einrichtung/objekt/page.tsx`<br>`app/einrichtung/upload/objekte/page.tsx` |
| 0150 | [Was an einem Mietverhältnis hängt, heißt nach dem Mieter, jedes andere Blatt nach der Wohnung](60-oberflaeche/0150-am-mietverhaeltnis-heisst-nach-dem-mieter.md) | entschieden | 2026-09-21 | ja | `lib/beleg/benennung.ts`<br>`lib/server/belege.ts`<br>`lib/vertrag.ts`<br>`components/blattpruefer.tsx` |
| 0160 | [Das Konto entsteht ohne Häkchen — ein Satz unter dem Knopf statt zweier Pflicht-Einwilligungen](60-oberflaeche/0160-das-konto-entsteht-ohne-haekchen.md) | entschieden | 2026-09-22 | ja | `app/einrichtung/konto/page.tsx`<br>`docs/oberflaeche/onboarding-texte.md` |
| 0161 | [Das Designsystem steht über den Werkzeugen](60-oberflaeche/0161-das-designsystem-steht-ueber-den-werkzeugen.md) | entschieden | 2026-09-22 | — | `docs/oberflaeche/ARBEITSWEISE.md`<br>`docs/oberflaeche/designsystem.md` |
| 0162 | [Die persönlichen Angaben fragen nur, was die Abrechnung braucht](60-oberflaeche/0162-die-persoenlichen-angaben-fragen-nur-das-noetige.md) | entschieden | 2026-09-22 | — | `components/profilformular.tsx`<br>`app/einrichtung/profil/page.tsx`<br>`docs/oberflaeche/onboarding-texte.md` |
| 0163 | [Der Wartebildschirm zeigt, was gefunden wird](60-oberflaeche/0163-der-wartebildschirm-zeigt-was-gefunden-wird.md) | entschieden | 2026-09-22 | — | `app/texte/fundstuecke.ts`<br>`components/upload.tsx`<br>`app/einrichtung/upload/mietvertraege/page.tsx`<br>`app/einrichtung/upload/rechnungen/page.tsx`<br>`app/einrichtung/upload/abrechnung/page.tsx` |
| 0164 | [Ein bestätigter Beleg ist aus der Einrichtung heraus](60-oberflaeche/0164-bestaetigte-belege-bleiben-aus-dem-ablauf.md) | entschieden | 2026-09-22 | — | `components/upload.tsx`<br>`components/__tests__/upload-ablauf.test.ts` |
| 0165 | [Erst das Ergebnis, dann die Arbeit](60-oberflaeche/0165-erst-das-ergebnis-dann-die-arbeit.md) | entschieden | 2026-09-22 | — | `components/pruefbildschirm.tsx`<br>`components/blattpruefer.tsx`<br>`components/abrechnungspruefung.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx` |
| 0166 | [Objektfragen stehen beim Objekt](60-oberflaeche/0166-objektfragen-stehen-beim-objekt.md) | entschieden | 2026-09-22 | — | `components/pruefbildschirm.tsx`<br>`components/objektformular.tsx` |
| 0167 | [Einmal prüfen, und was auffällt wird gesagt](60-oberflaeche/0167-einmal-pruefen-und-was-auffaellt-wird-gesagt.md) | entschieden | 2026-09-22 | — | `components/mietverhaeltnisse-erfassung.tsx` |
| 0168 | [Kein Knopf wartet auf das Lesen](60-oberflaeche/0168-kein-knopf-wartet-auf-das-lesen.md) | ersetzt | 2026-09-22 | — | `components/lesevorgang.tsx`<br>`components/leseleiste.tsx`<br>`components/upload.tsx`<br>`app/einrichtung/layout.tsx`<br>`app/einrichtung/upload/mietvertraege/page.tsx`<br>`app/einrichtung/upload/rechnungen/page.tsx`<br>`app/einrichtung/upload/abrechnung/page.tsx` |
| 0169 | [Der Abschluss ist eine Belohnung, kein Formular](60-oberflaeche/0169-der-abschluss-ist-eine-belohnung.md) | entschieden | 2026-09-22 | — | `app/einrichtung/abschluss/page.tsx`<br>`app/einrichtung/abschluss/vollstaendigkeit.ts`<br>`app/einrichtung/abschluss/naechste-abrechnung.ts`<br>`app/feld-fokus.ts`<br>`components/onboarding/drehendes-haus.tsx`<br>`components/fortschritt.tsx`<br>`components/seitenrahmen.tsx` |
| 0170 | [Die Einrichtung endet vollständig — Wohnfläche und Personenzahl werden in ihrem Schritt verlangt](60-oberflaeche/0170-die-einrichtung-endet-vollstaendig.md) | ersetzt | 2026-09-22 | — | `components/objektformular.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx`<br>`components/pruefbildschirm.tsx` |
| 0174 | [Die Heizungsart wird in der Einrichtung verlangt](60-oberflaeche/0174-die-heizungsart-wird-in-der-einrichtung-verlangt.md) | ersetzt | 2026-09-22 | — | `components/objektformular.tsx`<br>`components/feld.tsx` |
| 0175 | [Das Haus steht gerade, dreht sich ganz herum und hat Farbe](60-oberflaeche/0175-das-haus-steht-gerade-und-hat-farbe.md) | entschieden | 2026-09-22 | — | `components/onboarding/drehendes-haus.tsx`<br>`app/globals.css` |
| 0176 | [Die bestätigte Praxis belegt den Schlüssel der Rechnung vor, nennt ihre Herkunft und ihre Abweichung, und „nicht umlagefähig" ist ein Eintrag der Auswahl](60-oberflaeche/0176-die-praxis-belegt-die-rechnung-vor.md) | entschieden | 2026-09-22 | ja | `app/(anwendung)/belege/[id]/page.tsx`<br>`components/positionstabelle.tsx`<br>`components/umlagepraxis.tsx` |
| 0177 | [Zwei Objekte an einer Anschrift bekommen eine Rückfrage und einen Text, der sie auseinanderhält — an den Einheiten, nicht an einer Nummer](60-oberflaeche/0177-zwei-objekte-an-einer-anschrift-in-der-auswahl.md) | entschieden | 2026-09-22 | ja | `app/texte/objektwahl.ts`<br>`components/pruefbildschirm.tsx`<br>`components/abrechnungspruefung.tsx`<br>`app/(anwendung)/belege/[id]/page.tsx`<br>`app/(anwendung)/belege/page.tsx`<br>`app/(anwendung)/dokumente/page.tsx` |
| 0178 | [Der Doppelbefund der Abrechnung steht über der Positionstabelle, als Verdacht mit einem Weg heraus, und geht von selbst, sobald eine Position nicht mehr umgelegt wird](60-oberflaeche/0178-der-doppelbefund-steht-ueber-der-aufstellung.md) | entschieden | 2026-09-22 | ja | `components/doppelbefunde.tsx`<br>`app/texte/doppelbefund.ts`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx`<br>`app/(anwendung)/abrechnungen/[id]/page.tsx`<br>`app/anbindung/typen.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/mock.ts` |
| 0179 | [Das Abrechnungspaket des Messdienstes hat seinen Prüfbildschirm auf der Dokumentseite, und die Heizungsart daraus ist eine Rückfrage, die bestätigt oder verworfen wird](60-oberflaeche/0179-pruefbildschirm-fuer-das-messdienstpaket.md) | entschieden | 2026-09-22 | ja | `components/paketpruefung.tsx`<br>`app/(anwendung)/dokumente/[id]/page.tsx`<br>`app/anbindung/typen.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/mock.ts`<br>`components/objektformular.tsx` |
| 0180 | [Der Vorwegabzug für Gewerbe wird im Schritt Kosten eingetragen und in jeder Aufstellung ausgewiesen](60-oberflaeche/0180-vorwegabzug-im-schritt-kosten.md) | entschieden | 2026-09-22 | ja | `app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx`<br>`app/anbindung/typen.ts`<br>`app/anbindung/client.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/mock.ts`<br>`app/anbindung/index.ts` |
| 0182 | [Das Profil entfaltet sich nach der Rechtsform](60-oberflaeche/0182-das-profil-entfaltet-sich-nach-der-rechtsform.md) | entschieden | 2026-09-23 | — | `components/profilformular.tsx`<br>`components/auswahl.tsx`<br>`app/entwurf.ts` |
| 0183 | [Wohnfläche und Personenzahl halten das Anlegen nicht auf — verlangt werden sie, wo nach ihnen verteilt wird](60-oberflaeche/0183-die-wohnflaeche-haelt-das-anlegen-nicht-auf.md) | entschieden | 2026-09-23 | — | `components/objektformular.tsx`<br>`components/pruefbildschirm.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx`<br>`lib/server/abrechnung.ts`<br>`lib/rechnen.ts`<br>`app/anbindung/mock.ts` |
| 0184 | [Die Heizungsart hält die Einrichtung nicht auf, sie kommt von der Heizkostenabrechnung](60-oberflaeche/0184-die-heizungsart-haelt-die-einrichtung-nicht-auf.md) | entschieden | 2026-09-23 | — | `components/objektformular.tsx`<br>`app/einrichtung/objekt/page.tsx`<br>`app/einrichtung/upload/objekte/page.tsx` |
| 0185 | [Auf der Prüfseite lässt sich ein Blatt vor der Übernahme entfernen, und nach der Übernahme ein weiteres holen](60-oberflaeche/0185-auf-der-pruefseite-laesst-sich-ein-blatt-entfernen-und-ein-weiteres-holen.md) | entschieden | 2026-09-23 | — | `components/blatt-entfernen.tsx`<br>`components/pruefbildschirm.tsx`<br>`components/abrechnungspruefung.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx` |
| 0186 | [Ein Entwurf verfällt nach zwei Stunden](60-oberflaeche/0186-ein-entwurf-verfaellt.md) | entschieden | 2026-09-23 | — | `app/entwurf.ts`<br>`app/__tests__/entwurf.test.ts` |
| 0188 | [Der Abschluss verlangt nur noch drei Angaben](60-oberflaeche/0188-der-abschluss-verlangt-nur-noch-drei-angaben.md) | entschieden | 2026-09-23 | — | `app/einrichtung/abschluss/vollstaendigkeit.ts`<br>`app/einrichtung/abschluss/__tests__/vollstaendigkeit.test.ts`<br>`components/mietverhaeltnisse-erfassung.tsx` |
| 0198 | [Die Einrichtung zeigt keinen Schritt, der nur wiederholt oder aufschiebbar ist](60-oberflaeche/0198-einrichtung-fragt-nur-was-sie-braucht.md) | entschieden | 2026-09-24 | — | `app/einrichtung/upload/`<br>`components/upload.tsx`<br>`components/seitenrahmen.tsx`<br>`lib/server/profil.ts` |
| 0199 | [Der Weg zurück zur Anmeldung steht im Rahmen der Einrichtung](60-oberflaeche/0199-der-weg-zurueck-steht-im-rahmen.md) | entschieden | 2026-09-24 | — | `app/anbindung/sitzung.ts`<br>`app/anbindung/http.ts`<br>`components/anmeldeweg.tsx`<br>`components/seitenrahmen.tsx` |
| 0200 | [Der Mieterschritt verlangt die Vorauszahlung und stellt den Rest zurück](60-oberflaeche/0200-der-mieterschritt-fragt-die-vorauszahlung.md) | ersetzt | 2026-09-24 | — | `components/mietverhaeltnisse-erfassung.tsx`<br>`app/einrichtung/mietverhaeltnisse/page.tsx`<br>`app/einrichtung/abschluss/vollstaendigkeit.ts`<br>`lib/server/stammdaten.ts` |
| 0201 | [Der Mieterschritt wird übersprungen, wenn der Vertrag alles hergegeben hat](60-oberflaeche/0201-der-mieterschritt-wird-uebersprungen.md) | entschieden | 2026-09-24 | — | `components/upload.tsx`<br>`components/objektformular.tsx`<br>`app/einrichtung/objekt/page.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx` |
| 0202 | [Übersprungen wird nur, was klar gelesen oder selbst eingetragen ist](60-oberflaeche/0202-uebersprungen-wird-nur-was-klar-gelesen-ist.md) | entschieden | 2026-09-24 | — | `components/objektformular.tsx`<br>`components/upload.tsx`<br>`app/einrichtung/abschluss/vollstaendigkeit.ts`<br>`lib/server/stammdaten.ts` |
| 0203 | [Bei durchweg klarer Lesung zieht die Bestätigung an den Abschluss](60-oberflaeche/0203-die-bestaetigung-zieht-an-den-abschluss.md) | entschieden | 2026-09-24 | — | `components/pruefbildschirm.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/abschluss/page.tsx`<br>`lib/server/feldabgleich.ts`<br>`lib/server/uebernahme.ts` |
| 0204 | [Die Abrechnungen kommen in eine Ablagefläche, das Haus erkennt der Server](60-oberflaeche/0204-eine-ablageflaeche-fuer-die-abrechnungen.md) | entschieden | 2026-09-24 | — | `app/einrichtung/upload/abrechnung/page.tsx`<br>`components/upload.tsx`<br>`components/abrechnungspruefung.tsx` |
| 0207 | [Was fehlt, wird am Abschluss ergänzt, eine Karte nach der anderen](60-oberflaeche/0207-was-fehlt-wird-am-abschluss-ergaenzt.md) | entschieden | 2026-09-24 | — | `components/lueckenkarten.tsx`<br>`app/einrichtung/abschluss/page.tsx`<br>`app/einrichtung/abschluss/vollstaendigkeit.ts`<br>`components/objektformular.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx`<br>`app/globals.css` |
| 0208 | [Der Rahmen eines Feldes ist eine Ampel — grün, wenn es passt](60-oberflaeche/0208-der-rahmen-eines-feldes-ist-eine-ampel.md) | entschieden | 2026-09-24 | — | `components/feld.tsx`<br>`components/seitenrahmen.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx`<br>`components/pruefbildschirm.tsx`<br>`components/abrechnungspruefung.tsx`<br>`docs/oberflaeche/designsystem.md` |
| 0209 | [„Miete anpassen" steht am Objekt je laufendem Mietverhältnis, und die Stufe von Hand bleibt für die Mietgeschichte](60-oberflaeche/0209-miete-anpassen-steht-am-objekt.md) | entschieden | 2026-09-24 | ja | `components/miete-anpassen.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx`<br>`app/anbindung/client.ts`<br>`app/anbindung/http.ts`<br>`app/anbindung/mock.ts` |
| 0210 | [Objekt anlegen in der Anwendung behält den einen Kasten und liest danach, und ein Mietvertrag kommt auf den Prüfbildschirm der Einrichtung](60-oberflaeche/0210-objekt-anlegen-liest-die-unterlagen.md) | entschieden | 2026-09-24 | ja | `components/objekt-aus-unterlagen.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/anbindung/mock.ts` |
| 0211 | [Fünf Formregeln für jede Seite — Hauptkarte, Striche, Zeile, Marke, Angefangenes vorn](60-oberflaeche/0211-fuenf-formregeln-fuer-jede-seite.md) | entschieden | 2026-09-24 | — | `docs/oberflaeche/designsystem.md`<br>`app/(anwendung)/start/page.tsx`<br>`components/` |
| 0212 | [Während des Lesens steht da, wonach gesucht wird](60-oberflaeche/0212-gesucht-wird-waehrend-des-lesens.md) | entschieden | 2026-09-24 | — | `components/leseleiste.tsx`<br>`components/gesucht-wird.tsx`<br>`components/objekt-aus-unterlagen.tsx`<br>`app/texte/gesucht.ts` |
| 0216 | [Eine klar gelesene eigene Abrechnung wird in der Umlage bestätigt, nicht auf einem eigenen Prüfbildschirm](60-oberflaeche/0216-klar-gelesene-abrechnung-wird-in-der-umlage-bestaetigt.md) | ersetzt | 2026-09-29 | — | `app/einrichtung/upload/abrechnung/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/umlage/page.tsx`<br>`components/abrechnungspruefung.tsx`<br>`lib/server/eigene-abrechnung.ts` |
| 0217 | [Der Abschluss ist eine Prüfseite, die Ankunft kommt danach](60-oberflaeche/0217-der-abschluss-ist-eine-pruefseite.md) | entschieden | 2026-09-29 | — | `app/einrichtung/abschluss/page.tsx`<br>`app/einrichtung/abschluss/ansehen.ts`<br>`app/einrichtung/angekommen/page.tsx`<br>`components/aenderungskarte.tsx`<br>`app/einrichtung/abschluss/vollstaendigkeit.ts`<br>`components/onboarding/drehendes-haus.tsx`<br>`components/lueckenkarten.tsx` |
| 0220 | [Der Bestand in der Anwendung ist eine Übersicht mit Stift, ohne Lesemarken](60-oberflaeche/0220-bestand-ist-eine-uebersicht-mit-stift.md) | entschieden | 2026-09-29 | — | `app/(anwendung)/objekte/[id]/page.tsx`<br>`app/(anwendung)/objekte/[id]/mietverhaeltnisse/page.tsx`<br>`components/mietverhaeltnisse-erfassung.tsx`<br>`components/objektformular.tsx`<br>`components/icons.tsx` |
| 0221 | [Die Übersicht mit Stift gilt für alles, was der Vermieter angegeben hat](60-oberflaeche/0221-uebersicht-mit-stift-fuer-alles-angegebene.md) | entschieden | 2026-09-29 | — | `app/(anwendung)/einstellungen/konto/page.tsx`<br>`app/(anwendung)/einstellungen/abrechnung/page.tsx`<br>`app/(anwendung)/finanzen/[id]/page.tsx`<br>`components/finanzierungsformular.tsx`<br>`app/(anwendung)/belege/[id]/page.tsx`<br>`components/uebersicht.tsx` |
| 0222 | [Bei mehr als zehn Einheiten prüft der Abschluss je Haus und nur, was die eigene Abrechnung braucht](60-oberflaeche/0222-abschluss-bei-mehr-als-zehn-einheiten.md) | entschieden | 2026-09-29 | — | `app/einrichtung/abschluss/page.tsx`<br>`app/einrichtung/abschluss/ansehen.ts` |
| 0233 | [Die Startseite ist nach der Einrichtung eine Übersicht mit Aufgaben und Kennzahlen](60-oberflaeche/0233-die-startseite-ist-nach-der-einrichtung-eine-uebersicht.md) | ersetzt | 2026-09-30 | — | `app/(anwendung)/start/page.tsx`<br>`components/start-uebersicht.tsx`<br>`components/ausgaben-karte.tsx`<br>`components/lueckenkarten.tsx` |
| 0237 | [Rechnungen und alle übrigen Dokumente stehen auf einer Seite „Dokumente", gefiltert über Schalter oben](60-oberflaeche/0237-rechnungen-und-dokumente-auf-einer-seite.md) | entschieden | 2026-09-30 | — | `app/(anwendung)/dokumente/page.tsx`<br>`app/(anwendung)/belege/page.tsx`<br>`components/hauptnavigation.tsx`<br>`components/tour/schritte.ts`<br>`components/tour/anker.ts`<br>`docs/oberflaeche/designsystem.md` |
| 0239 | [Die Ankunft nach der Einrichtung ist ein Willkommensbildschirm, der sich aus dem Schwarz aufbaut](60-oberflaeche/0239-die-ankunft-ist-ein-willkommensbildschirm.md) | ersetzt | 2026-10-01 | — | `app/einrichtung/angekommen/page.tsx`<br>`components/willkommen.tsx`<br>`app/willkommensklang.ts`<br>`components/tour/rundgang.tsx`<br>`app/globals.css`<br>`components/__tests__/anmeldeweg.test.ts` |
| 0247 | [Die Anwendung grüßt beim ersten Öffnen des Tages und blickt beim ersten Öffnen der Woche zurück](60-oberflaeche/0247-die-anwendung-gruesst-taeglich-und-blickt-woechentlich-zurueck.md) | ersetzt | 2026-10-01 | — | `components/tagesgruss.tsx`<br>`app/tagesgruss.ts`<br>`components/termine.ts`<br>`components/stammdatenluecken.ts`<br>`components/start-uebersicht.tsx`<br>`components/anwendungsrahmen.tsx`<br>`components/willkommen.tsx`<br>`app/globals.css` |
| 0248 | [Die Tour beginnt auf dem Start, kommt nur nach der Einrichtung oder auf Wunsch und bewegt sich](60-oberflaeche/0248-die-tour-beginnt-auf-dem-start-und-nur-nach-der-einrichtung.md) | entschieden | 2026-10-01 | ja | `components/tour/rundgang.tsx`<br>`components/tour/schritte.ts`<br>`components/tour/anker.ts`<br>`components/start-uebersicht.tsx`<br>`app/(anwendung)/dokumente/page.tsx`<br>`app/(anwendung)/finanzen/page.tsx`<br>`app/(anwendung)/hilfe/page.tsx`<br>`app/globals.css` |
| 0249 | [Das Lesen meldet sich zuerst groß in der Mitte und zieht dann nach unten](60-oberflaeche/0249-das-lesen-meldet-sich-zuerst-in-der-mitte.md) | ersetzt | 2026-10-02 | — | `components/leseleiste.tsx`<br>`app/globals.css` |
| 0251 | [Der Prüfbildschirm zeigt Fertiges als fertig, jede Angabe endet mit Haken und Stift, und ein Widerspruch zu eigenen Angaben fragt im Fenster](60-oberflaeche/0251-der-pruefbildschirm-zeigt-fertiges-als-fertig.md) | entschieden | 2026-10-02 | — | `components/pruefbildschirm.tsx`<br>`components/klarzeile.tsx`<br>`components/abgleich-vermieter.tsx`<br>`components/blattpruefer.tsx`<br>`components/vertragsmieter.tsx`<br>`components/feldabgleich.tsx`<br>`components/dokument-dateien.tsx`<br>`app/anbindung/mock.ts` |
| 0252 | [Die Rechnung wird am Dokument geprüft — breit, mit dem Knopf „Dokument vergrößern“, mit einer Lupe auf jeder erkannten Stelle, und Feld und Stelle zeigen aufeinander](60-oberflaeche/0252-die-rechnung-wird-am-dokument-geprueft-gross-mit-lupe-und-verbunden.md) | entschieden | 2026-10-02 | — | `app/(anwendung)/belege/[id]/page.tsx`<br>`components/blattpruefer.tsx`<br>`app/texte/rechnungsstellen.ts`<br>`app/globals.css` |
| 0258 | [Das Lesen bleibt in der Mitte, bis das erste Dokument gelesen ist](60-oberflaeche/0258-das-lesen-bleibt-in-der-mitte-bis-das-erste-dokument-gelesen-ist.md) | entschieden | 2026-10-02 | — | `components/leseleiste.tsx` |
| 0267 | [„prüfen“ steht nur, wo sich etwas ändern lässt, und beide Prüfbildschirme folgen denselben Regeln, auch nach der Übernahme](60-oberflaeche/0267-pruefen-steht-nur-wo-sich-etwas-aendern-laesst.md) | entschieden | 2026-10-04 | — | `components/pruefbildschirm.tsx`<br>`components/abrechnungspruefung.tsx`<br>`components/klarzeile.tsx`<br>`components/abgleich-absender.tsx`<br>`components/abgleich-vermieter.tsx`<br>`components/kostenartwahl.tsx`<br>`components/aenderungskarte.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx` |
| 0268 | [Den Verteilerschlüssel fragt nur die Umlagepraxis, und dort lässt sich jede Kostenart berichtigen und jede Zeile weglassen](60-oberflaeche/0268-den-verteilerschluessel-fragt-nur-die-umlagepraxis.md) | ersetzt | 2026-10-04 | — | `components/abrechnungspruefung.tsx`<br>`components/umlagepraxis.tsx`<br>`app/einrichtung/upload/abrechnung/umlage/page.tsx` |
| 0274 | [Bestätigt wird beim Übernehmen mit einer Rückfrage, nicht an jeder Zeile, und ist alles klar gelesen, sagt eine Erfolgsmeldung das](60-oberflaeche/0274-bestaetigt-wird-beim-uebernehmen-nicht-an-jeder-zeile.md) | ersetzt | 2026-10-04 | — | `components/pruefbildschirm.tsx`<br>`components/abrechnungspruefung.tsx`<br>`components/vertragsmieter.tsx`<br>`components/rueckfrage.tsx`<br>`components/klarzeile.tsx` |
| 0292 | [Rechnungen werden gesammelt geprüft, nicht nach dem Hochladen einzeln angesprungen](60-oberflaeche/0292-rechnungen-werden-gesammelt-geprueft-nicht-einzeln-angesprungen.md) | entschieden | 2026-10-05 | — | `app/(anwendung)/layout.tsx`<br>`app/(anwendung)/belege/[id]/page.tsx`<br>`components/lesevorgang.tsx`<br>`components/leseleiste.tsx`<br>`components/rechnungsstapel.tsx`<br>`app/(anwendung)/dokumente/page.tsx` |
| 0293 | [Der Verteilerschlüssel wird am Blatt geprüft und bestätigt, die Einrichtung hat keinen Umlage-Bildschirm mehr](60-oberflaeche/0293-der-verteilerschluessel-wird-am-blatt-geprueft.md) | entschieden | 2026-10-05 | — | `components/abrechnungspruefung.tsx`<br>`components/umlagepraxis.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/umlage/page.tsx`<br>`components/upload.tsx` |
| 0306 | [Klar gelesen ist fertig, bei jedem Dokument; ist alles klar, wird nicht geprüft, sondern gemeldet](60-oberflaeche/0306-klar-gelesen-ist-fertig-bei-jedem-dokument.md) | entschieden | 2026-10-06 | — | `components/rechnungsmaske.tsx`<br>`components/pruefbildschirm.tsx`<br>`components/abrechnungspruefung.tsx`<br>`components/anpassungspruefung.tsx`<br>`components/feldabgleich.tsx`<br>`components/klarzeile.tsx`<br>`app/(anwendung)/belege/pruefen/page.tsx`<br>`app/(anwendung)/dokumente/[id]/page.tsx` |
| 0307 | [Meldungen haben vier Stufen; rot ist nur, was anhält, und was nur zu prüfen ist, ist keine Meldung](60-oberflaeche/0307-meldungen-haben-vier-stufen.md) | entschieden | 2026-10-06 | — | `components/schale.tsx`<br>`components/hinderniswege.tsx`<br>`components/klarzeile.tsx`<br>`components/feld.tsx`<br>`app/texte/` |
| 0313 | [Eine durchweg klar gelesene alte Abrechnung wird ohne Klick übernommen; ihre Schlüssel bestätigt die Durchsicht in der Abrechnung](60-oberflaeche/0313-klar-gelesene-alte-abrechnung-ohne-klick.md) | entschieden | 2026-10-07 | — | `components/abrechnungspruefung.tsx`<br>`app/einrichtung/upload/abrechnung/pruefen/page.tsx`<br>`components/hinderniswege.tsx`<br>`lib/server/eigene-abrechnung.ts`<br>`lib/server/profil.ts` |
| 0320 | [Der Mieterschritt zeigt die Vorauszahlung vorn und markiert sie, wenn sie fehlt, statt sie zu verlangen; den Rest stellt er weiter zurück](60-oberflaeche/0320-der-mieterschritt-markiert-die-vorauszahlung.md) | entschieden | 2026-10-07 | ja | `components/mietverhaeltnisse-erfassung.tsx`<br>`app/einrichtung/mietverhaeltnisse/page.tsx`<br>`app/einrichtung/abschluss/vollstaendigkeit.ts` |
| 0326 | [Die Prüfseite einer Station öffnet erst, wenn ihre Blätter gelesen und zusammengefügt sind; die Warteseite hält den Vermieter nicht fest, zeigt Fortschritt und eine Zeitspanne und leitet nur weiter, wenn er nichts anderes angefangen hat](60-oberflaeche/0326-die-pruefseite-oeffnet-erst-nach-dem-zusammenfuegen-das-warten-haelt-nicht-fest.md) | entschieden | 2026-10-09 | — | `app/einrichtung/layout.tsx`<br>`app/einrichtung/upload/mietvertraege/page.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/einrichtung/upload/abrechnung/page.tsx`<br>`app/einrichtung/upload/rechnungen/page.tsx`<br>`components/lesevorgang.tsx`<br>`components/leseleiste.tsx`<br>`lib/server/belege.ts`<br>`lib/server/upload.ts`<br>`lib/beleg/restzeit.ts`<br>`lib/vertragsordnung.ts` |
| 0328 | [Im Mieterschritt verschwindet kein Mietverhältnis ohne bestätigtes Entfernen, und Mietverhältnisse aus Verträgen stehen zugeklappt mit Haken](60-oberflaeche/0328-mieterschritt-entfernt-nichts-ohne-rueckfrage.md) | entschieden | 2026-10-09 | — | `components/mietverhaeltnisse-erfassung.tsx`<br>`components/leseguete.ts`<br>`components/objektformular.tsx`<br>`app/einrichtung/mietverhaeltnisse/page.tsx`<br>`app/(anwendung)/start/page.tsx`<br>`app/(anwendung)/start/frisch-laden.ts` |
| 0332 | [Unter der Ablagefläche der Abrechnungen steht keine Liste der Zuordnungen mehr; das Haus wird im nächsten Schritt vorgeschlagen und bestätigt](60-oberflaeche/0332-unter-der-ablageflaeche-der-abrechnungen-steht-keine-zuordnungsliste.md) | entschieden | 2026-10-09 | — | `app/einrichtung/upload/abrechnung/page.tsx` |
| 0333 | [Die Vertragskarte der Einrichtung wechselt nicht von selbst die Ansicht, klappt nach der letzten Antwort sofort mit Haken zu, und die Vorauszahlung Betriebskosten wird dort nach ihrer Lesesicherheit markiert wie jede Angabe](60-oberflaeche/0333-die-vertragskarte-wechselt-nicht-von-selbst-und-klappt-nach-der-letzten-antwort-sofort-zu.md) | entschieden | 2026-10-10 | ja | `components/pruefbildschirm.tsx`<br>`components/rueckfragen.tsx`<br>`app/einrichtung/upload/mietvertraege/pruefen/page.tsx`<br>`app/globals.css` |
| 0334 | [Jede Meldung hat eine Kennung, und ihr Satz steht einmal im Katalog](60-oberflaeche/0334-jede-meldung-hat-eine-kennung-und-ihren-satz-im-katalog.md) | entschieden | 2026-10-10 | — | `app/texte/`<br>`app/anbindung/http.ts`<br>`lib/server/supabase.ts`<br>`lib/rueckfragen.ts`<br>`lib/beleg/pruefung.ts`<br>`lib/anschrift.ts`<br>`scripts/pruefe-woerter.mjs`<br>`docs/oberflaeche/meldungskatalog.md` |
| 0348 | [Das Abrechnungsprinzip hat keine Vorwahl und wird beim Anlegen gewählt](60-oberflaeche/0348-das-abrechnungsprinzip-hat-keine-vorwahl.md) | entschieden | 2026-10-13 | — | `components/objektformular.tsx`<br>`components/aenderungskarte.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/einrichtung/objekt/page.tsx`<br>`app/einrichtung/upload/objekte/page.tsx`<br>`docs/oberflaeche/onboarding-texte.md`<br>`docs/oberflaeche/designsystem.md` |
| 0350 | [Offene Rechnungen zählen nach dem erkannten Objekt, und die Einzelseite führt zur nächsten](60-oberflaeche/0350-offene-rechnungen-zaehlen-nach-dem-erkannten-objekt.md) | entschieden | 2026-10-13 | ja | `components/rechnungsreihe.ts`<br>`components/naechste-rechnung.tsx`<br>`components/offene-rechnungen.tsx`<br>`components/leseleiste.tsx`<br>`components/rechnungsmaske.tsx`<br>`app/(anwendung)/belege/pruefen/page.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx` |
| 0354 | [Ist die Nutzung im Vertrag nicht gelesen, bleibt das Feld auf dem Prüfbildschirm leer und wird vor der Übernahme gewählt](60-oberflaeche/0354-die-nutzung-hat-keine-vorwahl-und-wird-vor-der-uebernahme-gewaehlt.md) | entschieden | 2026-10-13 | — | `components/pruefbildschirm.tsx` |
| 0366 | [Das Produkt heißt Tectum, die Wortmarke in der Navigation ist die Dachlinie](60-oberflaeche/0366-das-produkt-heisst-tectum-die-wortmarke-ist-die-dachlinie.md) | entschieden | 2026-10-14 | — | `components/hauptnavigation.tsx`<br>`components/seitenrahmen.tsx` |
| 0367 | [Die Exemplare eines Duplikats stehen auf einer eigenen Seite nebeneinander, der Duplikat-Seite; „Behalten“ öffnet die Prüfung des Exemplars und bestätigt nichts still](60-oberflaeche/0367-die-exemplare-eines-duplikats-stehen-auf-einer-eigenen-seite-nebeneinander.md) | entschieden | 2026-10-14 | — | `app/(anwendung)/dokumente/[id]/duplikat/page.tsx`<br>`app/(anwendung)/dokumente/page.tsx`<br>`components/doppelmarke.ts`<br>`components/dieselbe-datei.tsx`<br>`components/doppelverdacht-hinweis.tsx`<br>`components/sauber-gelesen.tsx` |
| 0373 | [Was ein Ablauf verlangt, wird im Schritt selbst erfasst; wo das nicht geht, führt nach der erledigten Handlung ein Knopf genau dorthin zurück, wo der Vermieter war, im ganzen Produkt](60-oberflaeche/0373-nach-jedem-umweg-fuehrt-ein-knopf-dorthin-zurueck-wo-der-vermieter-war.md) | entschieden | 2026-10-15 | — | `app/feld-fokus.ts`<br>`components/knopf.tsx`<br>`components/hinderniswege.tsx`<br>`lib/vertrag.ts` |
| 0377 | [Der Wochenrückblick zeigt Fristen, was die Abrechnung anhält, und was auf eine Entscheidung wartet, und kommt nur, wenn es so etwas gibt](60-oberflaeche/0377-der-wochenrueckblick-kommt-nur-mit-anlass.md) | ersetzt | 2026-10-15 | — | `components/tagesgruss.tsx`<br>`components/rueckblick.ts`<br>`app/tagesgruss.ts`<br>`components/termine.ts` |
| 0378 | [Die Marke bei einem schweren Befund heißt „prüfen“, rot, und nicht mehr „bitte kurz prüfen“](60-oberflaeche/0378-die-marke-beim-schweren-befund-heisst-pruefen.md) | entschieden | 2026-10-15 | — | `components/blattpruefer.tsx` |
| 0382 | [Die Ankunft zeigt nach dem Gruß einen Film durch die Anwendung und endet mit der Wahl zwischen Tour und Zentrale](60-oberflaeche/0382-die-ankunft-zeigt-nach-dem-gruss-einen-film-und-endet-mit-der-wahl.md) | ersetzt | 2026-10-16 | — | `components/willkommen.tsx`<br>`components/tour-film.tsx`<br>`components/tour-film.css`<br>`app/filmklang.ts`<br>`app/willkommensklang.ts`<br>`app/vorschau/tour-film/page.tsx` |
| 0386 | [Nach der Einrichtung fragt die Ankunft „Bereit für eine Tour?" – ja heißt ein Film, der jede Seite erklärt, nein die Zentrale; die geschriebene Tour gibt es unter Hilfe](60-oberflaeche/0386-die-ankunft-fragt-bereit-fuer-eine-tour.md) | entschieden | 2026-10-16 | — | `components/willkommen.tsx`<br>`components/tour-film.tsx`<br>`components/tour-film.css`<br>`app/filmklang.ts`<br>`app/willkommensklang.ts`<br>`app/vorschau/tour-film/page.tsx` |
| 0388 | [Erledigtes meldet eine Mitteilung oben rechts, die von selbst wieder geht](60-oberflaeche/0388-erledigtes-meldet-eine-mitteilung-oben-rechts.md) | entschieden | 2026-10-16 | — | `components/mitteilung.tsx`<br>`components/rechnungsmaske.tsx` |
| 0404 | [Was im Hintergrund scheitert, meldet eine rote Mitteilung oben rechts mit dem Weg zurück; nach einer Ablehnung geht sie von selbst, bleibt die Antwort aus, bleibt sie stehen](60-oberflaeche/0404-im-hintergrund-gescheitertes-meldet-eine-rote-mitteilung.md) | entschieden | 2026-10-19 | — | `components/mitteilung.tsx`<br>`components/rechnungsmaske.tsx` |
| 0405 | [Die Tour spricht jeden Satz mit einer vorab aufgenommenen Stimme; Musik und Geräusche treten darunter zurück, "Klang aus" schaltet beides ab](60-oberflaeche/0405-die-tour-spricht-mit-vorab-aufgenommener-stimme.md) | entschieden | 2026-10-20 | — | `components/tour-film.tsx`<br>`components/tour-stimme.ts`<br>`app/filmklang.ts`<br>`public/tour/stimme/` |
| 0406 | [Der Wochenrückblick zeigt nur, was Geld oder ein Recht kostet, wenn es vier Wochen liegen bleibt — Fristen der Abrechnung, Vertragsenden, Zinsbindungen, eine Abrechnung, die erstellt werden kann, und Mietverträge, die auf eine Antwort warten](60-oberflaeche/0406-der-wochenrueckblick-zeigt-nur-was-geld-oder-ein-recht-kostet.md) | entschieden | 2026-10-20 | — | `components/rueckblick.ts`<br>`components/tagesgruss.tsx`<br>`components/termine.ts` |
| 0409 | [In der Prüfmaske der Rechnung steht „prüfen“ als Pille im Feld und oben im Kasten, Erfolg heißt „Klar gelesen“](60-oberflaeche/0409-in-der-pruefmaske-der-rechnung-steht-pruefen-als-pille-im-feld-und-oben-im-kasten.md) | entschieden | 2026-10-21 | — | `components/rechnungsmaske.tsx`<br>`components/feld.tsx`<br>`components/kostenartwahl.tsx`<br>`components/status.tsx` |
| 0410 | [Verteilerschlüssel tragen Farbe und Zeichen ihrer Art, die Auswahl ist nach Art gruppiert und nennt das Vorjahr zuerst](60-oberflaeche/0410-verteilerschluessel-tragen-farbe-und-zeichen-ihrer-art.md) | ersetzt | 2026-10-21 | — | `components/schluesselmarke.tsx`<br>`components/feld.tsx`<br>`components/rechnungsmaske.tsx`<br>`components/positionstabelle.tsx`<br>`components/abrechnungspruefung.tsx`<br>`components/blatteckdaten.tsx`<br>`components/umlagepraxis.tsx`<br>`components/hindernisbuendel.tsx`<br>`app/globals.css`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/(anwendung)/abrechnungen/page.tsx` |
| 0425 | [Eine eben hochgeladene Kopie einer vorhandenen Datei wird sofort wieder entfernt, und das vorhandene Exemplar tritt an ihre Stelle](60-oberflaeche/0425-eine-eben-hochgeladene-kopie-wird-sofort-wieder-entfernt.md) | entschieden | 2026-10-28 | — | `components/upload.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`components/objekt-aus-unterlagen.tsx` |
| 0436 | [Nicht zwingend notwendige Informationen erscheinen als Benachrichtigung oben rechts, über der Seite, und bleiben, bis man sie wegklickt oder beantwortet](60-oberflaeche/0436-nicht-zwingende-informationen-erscheinen-als-benachrichtigung-oben-rechts.md) | entschieden | 2026-10-28 | — | `components/benachrichtigungen.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx`<br>`app/globals.css`<br>`components/icons.tsx` |
| 0449 | [Der Hauptknopf ist der, der am wahrscheinlichsten geklickt wird, und steht nahe der Maus; „Zurück" und bewusste Entscheidungen stehen fest](60-oberflaeche/0449-der-hauptknopf-ist-der-wahrscheinlichste-und-steht-nahe-der-maus.md) | entschieden | 2026-10-30 | — | `docs/oberflaeche/designsystem.md` |
| 0454 | [Die Zentrale zeigt nach der Einrichtung zwei Blöcke, den Überblick über die Objekte und die To-dos](60-oberflaeche/0454-die-zentrale-zeigt-ueberblick-und-to-dos.md) | ersetzt | 2026-11-03 | — | `components/start-uebersicht.tsx`<br>`components/objekt-punkte.ts`<br>`components/hauptnavigation.tsx`<br>`components/ausgaben-karte.tsx`<br>`app/(anwendung)/start/page.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/(anwendung)/dokumente/page.tsx`<br>`components/tour/schritte.ts`<br>`components/tour-film.tsx`<br>`lib/abrechnung/geld.ts`<br>`lib/rechnen.ts` |
| 0457 | [Die Zentrale zeigt im Überblick drei Kacheln, darunter den Mieteingang des letzten fälligen Monats, rückt bei Enge die Kosten neben den Mieteingang und stellt „Rechnung hinzufügen“ allein nach oben](60-oberflaeche/0457-die-zentrale-zeigt-drei-kacheln-mit-dem-mieteingang-und-rueckt-bei-enge-die-kosten-daneben.md) | entschieden | 2026-11-04 | — | `components/start-uebersicht.tsx`<br>`components/objekt-punkte.ts`<br>`components/mieteingaenge-karte.tsx`<br>`components/hauptnavigation.tsx`<br>`components/ausgaben-karte.tsx`<br>`app/(anwendung)/start/page.tsx`<br>`app/(anwendung)/objekte/[id]/page.tsx`<br>`app/(anwendung)/dokumente/page.tsx`<br>`components/tour/schritte.ts`<br>`components/tour-film.tsx`<br>`lib/abrechnung/geld.ts`<br>`lib/rechnen.ts` |
| 0459 | [Die Seitenleiste ist ab Desktop-Breite fest so schmal wie ihr längstes Wort, heute 184 Pixel, und lässt sich nicht mehr verstellen](60-oberflaeche/0459-die-seitenleiste-ist-fest-so-schmal-wie-ihr-laengstes-wort.md) | ersetzt | 2026-11-04 | — | `app/leistenbreite.ts`<br>`components/hauptnavigation.tsx`<br>`app/globals.css`<br>`components/tour/rundgang.tsx` |
| 0461 | [Die Seitenleiste steht ab Desktop-Breite zuerst so schmal wie ihr längstes Wort, heute 184 Pixel, und lässt sich mit dem Griff bis 420 Pixel breiter ziehen](60-oberflaeche/0461-die-seitenleiste-steht-schmal-und-laesst-sich-breiter-ziehen.md) | entschieden | 2026-11-04 | — | `app/leistenbreite.ts`<br>`components/hauptnavigation.tsx`<br>`app/globals.css`<br>`docs/oberflaeche/designsystem.md` |
| 0462 | [Verteilerschlüssel tragen das Zeichen ihrer Art in Grau, ohne eigene Farbe](60-oberflaeche/0462-verteilerschluessel-tragen-das-zeichen-ihrer-art-ohne-farbe.md) | entschieden | 2026-11-05 | — | `components/schluesselmarke.tsx`<br>`app/globals.css` |
| 0467 | [Der Abschluss zeigt nur die Abrechnungen an die Mieter, ohne Einnahmenbestätigung und ohne Wegweiser zum Berichtigen](60-oberflaeche/0467-der-abschluss-zeigt-nur-die-abrechnungen-an-die-mieter.md) | entschieden | 2026-11-05 | ja | `app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx` |
| 0468 | [Am Handy navigiert eine Leiste unten, Dokumente stehen als Zeilen mit eigener Leseansicht, und kein Kasten liegt in einem anderen](60-oberflaeche/0468-am-handy-eine-leiste-unten-dokumente-als-zeilen-und-kein-kasten-im-kasten.md) | entschieden | 2026-11-05 | — | `components/hauptnavigation.tsx`<br>`components/handy.tsx`<br>`components/feedback.tsx`<br>`components/upload.tsx`<br>`components/anwendungsrahmen.tsx`<br>`components/start-uebersicht.tsx`<br>`components/objekt-ansicht.tsx`<br>`components/rechnungsmaske.tsx`<br>`components/seitenkopf.tsx`<br>`app/(anwendung)/dokumente/page.tsx`<br>`app/(anwendung)/dokumente/[id]/page.tsx`<br>`app/globals.css`<br>`app/layout.tsx` |
| 0469 | [Das Feedback dunkelt die Seite ab, schließt mit einem Tipp daneben und lässt die gewählte Stelle erst bestätigen](60-oberflaeche/0469-feedback-dunkelt-ab-schliesst-mit-tipp-daneben-und-laesst-die-stelle-bestaetigen.md) | entschieden | 2026-11-05 | — | `components/feedback.tsx` |
| 0470 | [Am Handy stehen die unsicheren Angaben einer Rechnung als Karten unter dem Blatt, eine nach der anderen, und der Kostenbalken der Zentrale laesst sich antippen](60-oberflaeche/0470-am-handy-pruefkarten-fuer-unsichere-angaben-und-ein-antippbarer-kostenbalken.md) | entschieden | 2026-11-05 | — | `components/rechnungsmaske.tsx`<br>`components/blattpruefer.tsx`<br>`components/start-uebersicht.tsx`<br>`app/globals.css` |
| 0471 | [Der Tagesgruß entfällt, es bleibt der Wochenrückblick mit Anlass](60-oberflaeche/0471-der-tagesgruss-entfaellt-es-bleibt-der-wochenrueckblick-mit-anlass.md) | entschieden | 2026-11-05 | — | `components/tagesgruss.tsx`<br>`app/tagesgruss.ts` |
| 0472 | [Am Handy wird jedes Dokument hochgeladen und gelesen, Mietverträge prüft und übernimmt man am Computer oder Tablet](60-oberflaeche/0472-am-handy-wird-jedes-dokument-hochgeladen-und-gelesen-mietvertraege-prueft-man-am-computer.md) | entschieden | 2026-11-09 | — | `components/handy.tsx`<br>`components/rechnungsmaske.tsx`<br>`components/start-uebersicht.tsx`<br>`app/(anwendung)/dokumente/page.tsx`<br>`app/anbindung/mock.ts` |
| 0473 | [Speichern auf einer Zielseite mit Rückziel führt von selbst in den Ablauf zurück](60-oberflaeche/0473-speichern-auf-einer-zielseite-mit-rueckziel-fuehrt-von-selbst-in-den-ablauf-zurueck.md) | entschieden | 2026-11-09 | — | `app/rueckziel.ts`<br>`app/(anwendung)/objekte/[id]/verbrauchsmengen/[jahr]/page.tsx` |
| 0474 | [Im Ablauf steht unter einer Frage kein Erklärtext, er gehört in den Infoknopf](60-oberflaeche/0474-im-ablauf-steht-unter-einer-frage-kein-erklaertext-er-gehoert-in-den-infoknopf.md) | entschieden | 2026-11-09 | — | `app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx`<br>`app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx`<br>`components/hinderniswege.tsx`<br>`components/hindernisbuendel.tsx`<br>`components/flaechenfrage.tsx` |
| 0477 | [Übernehmen fragt nicht mehr nach, und die Sammelprüfung beginnt ohne Objekt, stapelt Erledigtes oben und geht ohne Warten weiter](60-oberflaeche/0477-uebernehmen-fragt-nicht-nach-und-die-sammelpruefung-geht-ohne-warten-weiter.md) | entschieden | 2026-11-09 | — | `components/rechnungsmaske.tsx`<br>`components/pruefbildschirm.tsx`<br>`components/abrechnungspruefung.tsx`<br>`components/rueckfrage.tsx`<br>`app/(anwendung)/belege/pruefen/page.tsx` |
| 0483 | [Jeder Prüfbildschirm trägt „Art ändern“, und „nur ablegen“ ist ein Eintrag der Wahl](60-oberflaeche/0483-jeder-pruefbildschirm-traegt-art-aendern-und-nur-ablegen-ist-ein-eintrag-der-wahl.md) | entschieden | 2026-11-10 | — | `components/artwahl.tsx`<br>`components/rechnungsmaske.tsx`<br>`components/abrechnungspruefung.tsx`<br>`components/anpassungspruefung.tsx`<br>`components/pruefbildschirm.tsx`<br>`app/(anwendung)/dokumente/[id]/page.tsx` |
| 0502 | [Unter „Objekt anlegen“ klappt die Vertragskarte nach der letzten Antwort zu und das Mietverhältnis wird sofort angelegt, wie in der Einrichtung](60-oberflaeche/0502-objekt-anlegen-legt-nach-der-letzten-antwort-sofort-an.md) | entschieden | 2026-11-16 | — | `components/objekt-aus-unterlagen.tsx`<br>`components/pruefbildschirm.tsx` |
| 0503 | [Unter „Objekt anlegen“ zeigt die Karte beim Lesen einen Zähler mit laufendem Balken statt „Gesucht wird“](60-oberflaeche/0503-objekt-anlegen-zeigt-beim-lesen-einen-zaehler-mit-balken.md) | entschieden | 2026-11-16 | — | `components/objekt-aus-unterlagen.tsx` |
| 0504 | [In „Rechnungen prüfen“ verlässt kein Knopf die Reihe, ein Dokument mit offener Arbeit öffnet im selben Tab mit Werkzeugspalte, und die Zentrale führt zurück zu „Objekt anlegen“](60-oberflaeche/0504-rechnungen-pruefen-ohne-abbrechen-und-dokument-mit-werkzeugspalte.md) | entschieden | 2026-11-16 | — | `components/rechnungsmaske.tsx`<br>`app/(anwendung)/belege/pruefen/page.tsx`<br>`app/(anwendung)/dokumente/[id]/page.tsx`<br>`app/(anwendung)/start/page.tsx`<br>`app/rueckziel.ts` |
| 0505 | [In „Rechnungen prüfen“ fliegt die übernommene Rechnung in 220 ms zur Mitteilung oben rechts, die sofort dasteht](60-oberflaeche/0505-uebernommene-rechnung-fliegt-zur-mitteilung.md) | entschieden | 2026-11-16 | — | `app/(anwendung)/belege/pruefen/page.tsx`<br>`components/rechnungsmaske.tsx`<br>`components/mitteilung.tsx`<br>`app/globals.css` |
| 0506 | [Der Hinweis zum Verteilerschlüssel an der Rechnung ist ein Satz, ohne Datum und ohne „Begründung damals“, und an keinem Paragraphen steht „nicht anwaltlich geprüft“](60-oberflaeche/0506-der-hinweis-zum-verteilerschluessel-ist-ein-satz.md) | entschieden | 2026-11-16 | — | `components/rechnungsmaske.tsx`<br>`components/umlagepraxis.tsx`<br>`components/positionstabelle.tsx` |

## Netz

```mermaid
graph LR
  subgraph Grundlagen
    A0001["0001: ~ Anwendung wird in TypeScript geschrieben"]
    A0003["0003: Postgres läuft über Supabase in der Reg..."]
    A0005["0005: Neue Abhängigkeiten brauchen eine ausdr..."]
    A0244["0244: Das PDF entsteht auf dem Server mit pdf..."]
    A0299["0299: ~ Ob die Anwendung auf Vercel läuft, ist ..."]
    A0397["0397: Was über mehrere Tabellen schreibt, ges..."]
    A0439["0439: Die Anwendung läuft als dauerhafter Ser..."]
  end
  subgraph Datenmodell
    A0004["0004: Alle Geldbeträge sind Integer in Cent"]
    A0014["0014: Der Systemkatalog wird über einen parti..."]
    A0020["0020: Eine Kostenposition kann Betraege je Ei..."]
    A0030["0030: Vorauszahlung und Personenzahl haengen ..."]
    A0074["0074: Die erklärte Uploadstufe steht neben de..."]
    A0075["0075: Die Kaltmiete ist eine Zeitreihe, und d..."]
    A0078["0078: Ob ein Beleg Kosten tragen kann, sagt d..."]
    A0086["0086: ~ Der Rückweg einer Kostenposition trägt ..."]
    A0099["0099: Die Umlagepraxis ist eine eigene Entsch..."]
    A0102["0102: ~ mietverhaeltnis_kostenart wird gefuellt..."]
    A0106["0106: ~ Die Umlageschluessel verursachung und u..."]
    A0126["0126: ~ Die sonstige Miete wird geführt — der B..."]
    A0142["0142: Ein Mietverhältnis trägt seine Mieter a..."]
    A0157["0157: Zahlungen werden über den Zeitraum summ..."]
    A0158["0158: Was aus einer Anpassung geworden ist, s..."]
    A0171["0171: Zahlungen haben drei Stufen — Tag, Mona..."]
    A0173["0173: Die Übernahme hält je Feld fest, was ge..."]
    A0181["0181: Die mitvermietete Sache wird zur Liste,..."]
    A0191["0191: Was Geld oder Geschichte trägt, wird ni..."]
    A0196["0196: Eine neue feste Werteliste wird Prüfbed..."]
    A0206["0206: Eine automatische Übernahme bleibt unge..."]
    A0234["0234: Der Vermieter bestätigt die Art eines D..."]
    A0240["0240: Die Werte einer übernommenen eigenen Ab..."]
    A0255["0255: Der Entwurf einer Rechnung liegt auf de..."]
    A0256["0256: Die Antwort des Vermieters auf einen Hi..."]
    A0263["0263: Haus und Wohnung einer übernommenen eig..."]
    A0270["0270: Ein Mietverhältnis wird beim Speichern ..."]
    A0272["0272: Eine Einheit hat im selben Abrechnungsz..."]
    A0277["0277: Ein Dokument trägt neben dem Namen nach..."]
    A0291["0291: Messdienstbeträge stehen je Wohnung ode..."]
    A0309["0309: An einer übernommenen eigenen Abrechnun..."]
    A0317["0317: Die Antwort auf die Rückfrage zur Umlag..."]
    A0329["0329: Ein Mietvertrag, den die Software ohne ..."]
    A0330["0330: Ein entferntes Dokument lässt sich eine..."]
    A0331["0331: Ein Mietverhältnis wird nur gelöscht, w..."]
    A0339["0339: Eine mitvermietete Sache wird nur angel..."]
    A0340["0340: Die Wohnungsnummer aus dem Vertrag und ..."]
    A0346["0346: Ein eigener Garagenvertrag wird ein eig..."]
    A0389["0389: Vermieter im Vertrag und Absender einer..."]
    A0401["0401: Ein sichtbar leeres Kästchen vor einer ..."]
    A0416["0416: An einer vereinheitlichten Anschrift tr..."]
    A0419["0419: Die Antworten am Dokument werden beding..."]
    A0426["0426: Erfasste Verursachung und umbauter Raum..."]
    A0488["0488: Die Antwort „Eingetragene behalten“ ste..."]
  end
  subgraph Fachlogik
    A0011["0011: ~ Zuweisung der Rundungsdifferenz bei der..."]
    A0015["0015: Der Kostenart-Katalog wird ausgeliefert..."]
    A0022{{"0022: ? Die Eingabemaske und die Auffindbarkeit..."}}
    A0025["0025: Die Rundungsdifferenz traegt der Vermie..."]
    A0026["0026: Den Leerstandsanteil traegt der Vermiet..."]
    A0028{{"0028: ? Mehrdeutige Kostenarten sollen moeglich..."}}
    A0029["0029: Beim Einlesen von Vertraegen bleibt das..."]
    A0031["0031: Ein angebrochener Monat der Vorauszahlu..."]
    A0034["0034: Der Pruefstatus einer Rechtsgrundlage s..."]
    A0037["0037: Die Konfidenz eines Belegs entsteht aus..."]
    A0038["0038: Eine E-Rechnung wird ausgelesen und nic..."]
    A0040["0040: ~ Welche Dokumentarten das Extraktionssch..."]
    A0042["0042: Die Sicherheit des Modells wird feldwei..."]
    A0056["0056: Ein Beleg fuehrt vier Betraege und eine..."]
    A0057["0057: Vor dem Absenden werden Geometrie und L..."]
    A0058["0058: ~ Ein Stapel Aufnahmen wird an strukturel..."]
    A0071["0071: Ein Kontoauszug wird stufenweise gelese..."]
    A0073["0073: Die Einordnung ist ein eigener Durchgan..."]
    A0081["0081: Eine XML-Datei wird im Schritt Mietvert..."]
    A0083["0083: Die Verankerung läuft im Belegweg für j..."]
    A0084["0084: Eine nicht gelesene Kaltmiete wird von ..."]
    A0085["0085: Die Mietanpassung ist eine eigene Dokum..."]
    A0088["0088: Mehrere Aufnahmen werden beim Lesen Bla..."]
    A0089["0089: Aus einem gelesenen Mietvertrag entsteh..."]
    A0090["0090: Die Wohnfläche ist am Mietvertrag kein ..."]
    A0092["0092: ~ Der Vermieter sieht sein Blatt und best..."]
    A0095["0095: Die Einnahmen des Zeitraums bekommen ei..."]
    A0098["0098: Die eigene Betriebskostenabrechnung wir..."]
    A0100["0100: Eine Pruefregel traegt ihre Rechtsgrund..."]
    A0101["0101: Eine fremde Verteilung wird uebernommen..."]
    A0103["0103: Eine zeitgewichtete Bezugsgroesse vom B..."]
    A0105["0105: Der Pruefstatus im Fachwissen ist beleg..."]
    A0114["0114: Wann ein Befund den Vermieter erreicht,..."]
    A0115["0115: Die gedruckte Seitenangabe bestimmt den..."]
    A0119["0119: Eine gelesene Mietanpassung wird zur St..."]
    A0123["0123: Die Gesamtfläche des Hauses entfällt — ..."]
    A0125["0125: Die sonstige Miete wird gelesen, damit ..."]
    A0127["0127: Heizung und Warmwasser tragen je eine e..."]
    A0128["0128: Der Verbrauchsanteil wandert aus der Ei..."]
    A0130["0130: Eine doppelt erfasste Rechnung ist ein ..."]
    A0146["0146: Die bestätigte Praxis belegt den Schlüs..."]
    A0148["0148: Der Vermieter trägt den Vorwegabzug je ..."]
    A0149["0149: Die Heizungsart darf fehlen und kommt v..."]
    A0151["0151: Eine befristete Umlagefähigkeit wird zu..."]
    A0152["0152: Die Spanne des Verbrauchsanteils trägt ..."]
    A0155["0155: Ein Befund sagt, worauf er beruht — und..."]
    A0156["0156: Eine Mietanpassung entsteht auch ohne S..."]
    A0172["0172: Zahlen ist Zustimmung, Nichtzahlen ist ..."]
    A0189["0189: ~ Die Sammelposition Versicherung kommt i..."]
    A0213["0213: ~ Der Server erkennt Haus und Wohnung ein..."]
    A0214["0214: Die Kostenart wird auch in zusammengese..."]
    A0215["0215: ~ Eine Zeile der alten Abrechnung darf me..."]
    A0218["0218: Ein Blatt wird nur an ein Dokument gehä..."]
    A0219["0219: ~ Ein Wert gilt nur als gelesen, wenn er ..."]
    A0223["0223: Haus und Wohnung werden auch über Stadt..."]
    A0226["0226: Eine Mieterhöhung gehört zu dem Vertrag..."]
    A0227["0227: Ein Mieterhöhungsschreiben ohne Wirkung..."]
    A0228["0228: Anschriften werden in der ganzen Anwend..."]
    A0229["0229: Die Abrechnungsfrist endet ein Jahr nac..."]
    A0230["0230: Nach Miteigentumsanteilen verteilt wird..."]
    A0232["0232: Miteigentumsanteile dürfen vier Nachkom..."]
    A0235["0235: Die Verträge der Einrichtung stehen nac..."]
    A0236["0236: ~ Miete und Vorauszahlung ohne Schreiben ..."]
    A0241["0241: Der Verbrauchsanteil eines Objekts wird..."]
    A0242["0242: Die Hausgeldabrechnung ist eine eigene ..."]
    A0245["0245: Im Schritt „Betriebskostenabrechnung“ l..."]
    A0250["0250: Der Wirtschaftsplan einer WEG ist eine ..."]
    A0253["0253: ~ Beim Abflussprinzip genügt das Jahr der..."]
    A0257["0257: Eine Einmalzahlung im Mietvertrag ist k..."]
    A0259["0259: Liegt für Objekt und Zeitraum eine Mess..."]
    A0260["0260: Ein Bescheid oder eine Rechnung über 0,..."]
    A0262["0262: Die Messdienstabrechnung ist in den Fin..."]
    A0266["0266: Der Vorwegabzug geht an die Einheit, di..."]
    A0275["0275: Ein selbst eingetragener Betrag ist die..."]
    A0278["0278: ~ Ist jedes Blatt einer Station gelesen, ..."]
    A0281["0281: Ein Mietbetrag, der im gelesenen Text n..."]
    A0284["0284: ~ Ob die Abrechnung die vereinbarte oder ..."]
    A0285["0285: Wie sicher ein Wert gelesen ist, zählt ..."]
    A0286["0286: Bei einer Sammelzeile sind die erkannte..."]
    A0288["0288: Fehlt eine Angabe oder passt sie nicht ..."]
    A0289["0289: Wasser und Abwasser gehen laut Messdien..."]
    A0290["0290: Beim Leistungsprinzip zählt eine Rechnu..."]
    A0294["0294: Haus, Wohnung, Mietverhältnis, Person u..."]
    A0296["0296: Abschlagsrechnung und Mahnung tragen ke..."]
    A0300["0300: Die Miteigentumsanteile werden schon au..."]
    A0301["0301: Eine Messdienstabrechnung wird aus der ..."]
    A0302["0302: ~ Zwei Dokumente derselben Station werden..."]
    A0303["0303: Die Abrechnung zieht die geleistete Vor..."]
    A0304["0304: Eine alte Abrechnung, die nicht übernom..."]
    A0305["0305: Die Personen im Objekt werden aus den g..."]
    A0310["0310: Ein Blatt, dessen Lesen auch nach allen..."]
    A0312["0312: Der Absender einer eigenen Abrechnung w..."]
    A0314["0314: ~ Das Kassenzeichen eines Bescheids ist e..."]
    A0321["0321: Die Art eines Dokuments bestimmt ein Te..."]
    A0322["0322: Das Textmodell aus ADR 0321 nennt auch ..."]
    A0323["0323: ~ Nennt eine alte Abrechnung die Personen..."]
    A0324["0324: Der Name des Mieters wird auf der Messd..."]
    A0325["0325: Spricht die eigene Abrechnung eine Ände..."]
    A0336["0336: Ein Vormieter wird als beendetes Mietve..."]
    A0338["0338: Die Personenzahl wird nicht beim Einric..."]
    A0341["0341: Eine Pacht wird als Kaltmiete gelesen u..."]
    A0342["0342: Nennt ein Mietvertrag mehrere Flächen, ..."]
    A0343["0343: In einem Vertrag in Mark bekommen Kaltm..."]
    A0344["0344: Bei Betriebs- und Heizkosten in einem B..."]
    A0347["0347: ~ Kostenzeilen derselben Kostenart und de..."]
    A0352["0352: Ein Dokument, das mit Objekt hochgelade..."]
    A0355["0355: Beim Abflussprinzip wird nach dem Monat..."]
    A0356["0356: Eine eigene Abrechnung findet ihre Wohn..."]
    A0357["0357: Eine Direktzuordnung kann an mehrere Wo..."]
    A0360["0360: Ergibt der Abrechnungsdienst einer Haus..."]
    A0362["0362: Auch Blätter ohne Station werden gleich..."]
    A0364["0364: Fehlende Umlautpunkte zählen beim Vergl..."]
    A0365["0365: Ein Duplikat trägt seinen Hinweis an je..."]
    A0370["0370: ~ Zeilen einer Rechnung lassen sich in de..."]
    A0371["0371: Kostenzeilen derselben Kostenart werden..."]
    A0372["0372: ~ Steht eine Rechnung schon als Posten in..."]
    A0375["0375: Zeilen einer Rechnung lassen sich in de..."]
    A0376["0376: Steht eine Rechnung schon als Posten in..."]
    A0390["0390: Eine sicher andere Wohnung und ein sich..."]
    A0392["0392: Jeder Brief einer Mieterhöhung bleibt e..."]
    A0393["0393: Die Abweichung vom Soll in den Finanzen..."]
    A0398["0398: Die Finanzen teilen Kosten über die Gre..."]
    A0402["0402: Ein Rabatt auf einer Rechnung ist eine ..."]
    A0407["0407: Klar gelesene Mieterhöhungsschreiben un..."]
    A0421["0421: Ein Vertragsende aus „frühestens kündba..."]
    A0422["0422: ~ Steht ein Wert mehrmals im Mietvertrag,..."]
    A0423["0423: Ist die gelesene Kaltmiete die Gesamtmi..."]
    A0427["0427: Stehen an der Stelle eines Betrags im M..."]
    A0428["0428: Steht ein Betrag im Vertrag und in eine..."]
    A0429["0429: Eine Aufstellung mehrerer Rechnungen br..."]
    A0430["0430: Die Personenzahl der Wohnung kommt aus ..."]
    A0433["0433: Was der Mietvertrag zur Umlage vereinba..."]
    A0434["0434: Ein gelesener Betrag sucht seine Positi..."]
    A0435["0435: ~ Zwei Dokumente derselben Station werden..."]
    A0437["0437: Ein Betrag, der nicht im Text steht und..."]
    A0444["0444: In einer Station beginnt der Fragebogen..."]
    A0445["0445: Steht ein Wert mehrmals in einem Dokume..."]
    A0446["0446: Eine fehlende Seite wird am Dokument se..."]
    A0447["0447: Die Messdienstabrechnung liest ihr Auss..."]
    A0455["0455: Die Gesamtmiete geht mit ihrer Stelle a..."]
    A0456["0456: Jede Kopfzeile der eigenen Abrechnung h..."]
    A0460["0460: Der Zeichenvergleich übergeht die Forme..."]
    A0466["0466: Die Miete eines Monats ist nach dem dri..."]
    A0476["0476: Rohrreinigung ist eine Kostenart mit Rü..."]
    A0478["0478: Ein Stapel über 60 Blätter geht in Stüc..."]
    A0479["0479: Im Mietvertrag gelten Ort, Kreuz und Be..."]
    A0480["0480: Ein Mietantrag ist kein Mietvertrag und..."]
    A0481["0481: Rechnungen, die unter „Objekt anlegen“ ..."]
    A0482["0482: Eine Kostenart der sonstigen Betriebsko..."]
    A0485["0485: Abrechnungen und Mietanpassungen aus de..."]
    A0486["0486: Versicherungen stehen als zwei Sammelar..."]
    A0487["0487: Eine Einheit ohne Anschluss an die Zent..."]
    A0491["0491: Eine eigene Abrechnung ohne Objekt find..."]
    A0492["0492: Eine zweite Quelle macht Lieferant, Pos..."]
    A0495["0495: Umlegbarkeit an der Rechnung — was nie ..."]
    A0496["0496: Im Haus mit genau einer Einheit fragt d..."]
    A0507["0507: Ein ganz vermietetes Haus bekommt die e..."]
    A0509["0509: Zeilen des Messdienstes derselben Koste..."]
    A0510["0510: Eine Einheit lässt sich bei einer einze..."]
    A0511["0511: Passt die Anschrift eines Dokuments zu ..."]
    A0512["0512: Eine Rückseite ohne eigene Angaben häng..."]
    A0513["0513: Fehlen einem Bescheid nur die letzten S..."]
    A0516["0516: Nennt eine Seite den Rechnungsbetrag in..."]
    A0517["0517: Die bestätigte Kostenart einer Rechnung..."]
    A0519["0519: Nennt ein Schreiben einen anderen bishe..."]
    A0520["0520: Ein auf dem Papier links abgeschnittene..."]
    A0523["0523: Fehlt einem Kostendokument eine Seite, ..."]
    A0524["0524: Feste Zeichen auf dem Blatt („Fortsetzu..."]
    A0525["0525: Die letzte Abrechnung des Hauses macht ..."]
  end
  subgraph Sicherheit
    A0006["0006: Geheimnisse werden lokal im pre-commit-..."]
    A0007["0007: ~ RLS-Policies und Rollenrechte sind für ..."]
    A0008["0008: Automatisches RLS ist aktiv, Data API u..."]
    A0010["0010: Mandantentrennung liegt in der Datenban..."]
    A0016["0016: Echte Mieterdaten kommen in drei Stufen..."]
    A0018["0018: Referenzfaelle im Repository enthalten ..."]
    A0024["0024: Der Isolationstest laeuft gegen eine we..."]
    A0032["0032: Eine hochgeladene Belegdatei wird abgel..."]
    A0035["0035: Zugriffsregeln pruefen beim Schreiben a..."]
    A0045["0045: Servercode wohnt unter lib/server/, und..."]
    A0046["0046: Testbestaende mit echter Sitzung ersetz..."]
    A0061["0061: Kontoumsaetze kommen ausschliesslich ue..."]
    A0067["0067: Jede Person meldet sich mit eigener Adr..."]
    A0072["0072: Mietverträge werden gelesen und in die ..."]
    A0192["0192: Jede Zugriffsregel hat dieselbe Form, u..."]
    A0224["0224: Der Name des eigenen Vermieters darf in..."]
    A0396["0396: Bis zum Livegang entstehen Konten nur d..."]
    A0408["0408: ~ Wie die Anmeldegrenze je Absender zählt..."]
    A0432["0432: Jede Tabelle hat eine Zugriffsregel ode..."]
    A0438["0438: Der Testnutzer-Start weicht befristet v..."]
    A0441["0441: Die Klickspur hält jede Handlung im Sys..."]
    A0451["0451: In der Datenbank der Tester prüft der S..."]
    A0452["0452: Vor dem Testnutzer-Start kommen zwei Di..."]
  end
  subgraph Produkt
    A0002["0002: ~ Betriebskostenabrechnung ist der erste ..."]
    A0021["0021: ~ Stammdaten sind vollstaendig anzugeben,..."]
    A0027["0027: Der mittlere Freigabezustand heisst gep..."]
    A0052["0052: Aus einem gelesenen Beleg werden Zahlen..."]
    A0054["0054: ~ Ein Rechenstand wird als Entwurf festge..."]
    A0062{{"0062: ? Ob das Produkt jemals Zahlungen ausloes..."}}
    A0070["0070: Der Zahlungsstand kommt vom Vermieter, ..."]
    A0077["0077: Eine Erhöhung trägt zwei Daten, und die..."]
    A0097["0097: ~ Vorbelegt wird aus der bestätigten Prax..."]
    A0111["0111: Der Umfang ist Betriebskostenabrechnung..."]
    A0118["0118: ~ Das Produkt duzt den Vermieter und siez..."]
    A0120["0120: Das Produkt siezt — den Vermieter wie d..."]
    A0121["0121: Eine Wohnung, an der etwas haengt, wird..."]
    A0143["0143: Der Wiedereinstieg fragt nach der Umlag..."]
    A0159["0159: ~ Alles kommt herein — was in die Abrechn..."]
    A0205["0205: Ein Rechenstand wird als Entwurf festge..."]
    A0231["0231: Anschauen einer Abrechnung rechnet einm..."]
    A0243["0243: ~ Die Betriebskostenabrechnung wird ein P..."]
    A0246["0246: Die Betriebskostenabrechnung wird ein P..."]
    A0254["0254: ~ Der Verteilerschlüssel wird bei der Abr..."]
    A0261["0261: ~ Die Rechnung wird aus der Lesung vorbel..."]
    A0271["0271: Je Einheit zählt die neueste eigene Abr..."]
    A0273["0273: Die Einrichtung schließt mit offenen Pu..."]
    A0276{{"0276: ? Ob ein Konto mehrere Eigentümer führt, ..."}}
    A0279["0279: Eine sicher gelesene eigene Abrechnung ..."]
    A0280["0280: ~ Auch eine übernommene, noch nicht geprü..."]
    A0282["0282: Berichtigen ist ein Rücksprung in den L..."]
    A0283["0283: Eine Abrechnung ist abgeschlossen, wenn..."]
    A0287["0287: Eine freigegebene Abrechnung sperrt kei..."]
    A0297["0297: Bis zu drei offene Punkte eines gelesen..."]
    A0316["0316: Jeder Mangel beim Erzeugen der Abrechnu..."]
    A0318["0318: Angehalten wird nur, was zum Speichern ..."]
    A0319["0319: Eine Rechnung bringt ihre Abschnitte un..."]
    A0327["0327: Die Einrichtung zeigt, was eingerichtet..."]
    A0335["0335: Das Abrechnungsjahr eines Hauses kommt ..."]
    A0337["0337: Ob ein Haus zu einer Eigentümergemeinsc..."]
    A0345["0345: Ein unsicher gelesenes Ende des Mietver..."]
    A0349["0349: Die Finanzen bewerten auch ein Objekt, ..."]
    A0351["0351: Eine Antwort aus der Kurzabfrage gilt a..."]
    A0353["0353: Ein Haus aus einem Vertrag hat kein Abr..."]
    A0358["0358: Die Rechnung wird aus der Lesung vorbel..."]
    A0359["0359: Speichern an einer übernommenen Rechnun..."]
    A0363["0363: Eine Rechnung wird eng am Blatt gelesen..."]
    A0368["0368: Wer eine Rechnung übernimmt, hat ihren ..."]
    A0369["0369: Der Abrechnungslauf lässt nichts bestät..."]
    A0374["0374: Kommt dieselbe Frage der Abrechnung meh..."]
    A0379["0379: ~ Die Lohnkosten einer Rechnung werden ge..."]
    A0380["0380: Der Brief an den Mieter nennt jede Kost..."]
    A0381["0381: Die Seite mit den Lohnkosten nach § 35a..."]
    A0383["0383: Das Produkt trägt auch ohne Lesen — jed..."]
    A0384["0384: Tempo vor Einzelprüfung — kein Pflichtb..."]
    A0385["0385: Eine abweichende Fläche aus der eigenen..."]
    A0391["0391: Die Abrechnung eines fremden Hauses geh..."]
    A0394["0394: Wird ein Absender in der Liste bekannte..."]
    A0399["0399: ~ Ohne Bankanbindung fragen die Finanzen ..."]
    A0400["0400: Das Lesemodell liest ab, was einzeln au..."]
    A0403["0403: Druckt der Messdienst Lohnkosten nach §..."]
    A0411["0411: ~ Ob ein Entwurf der Abrechnung im PDF se..."]
    A0417["0417: Ein klar gelesener Mietvertrag zeigt ei..."]
    A0424["0424: „Daten herunterladen“ liefert ein ZIP m..."]
    A0431["0431: Der Entwurf der Abrechnung trägt im PDF..."]
    A0442["0442: Feedback geht über einen Knopf an ein g..."]
    A0443["0443: Zielwerte für Wartezeiten je Art des Wa..."]
    A0458["0458: Mieteingänge werden je Mietverhältnis u..."]
    A0475["0475: Eine Handwerkerrechnung mit einem Gewer..."]
    A0484["0484: Die Kostenart vom Blatt — eine Leistung..."]
    A0493["0493: Eine Einheit geht mit ihrem Mietverhält..."]
    A0494["0494: Beim Eintragen des Versands einer Abrec..."]
    A0498["0498: Widersprechen die Lohnkosten an den Zei..."]
    A0499["0499: Ein Rundungscent je Zeile lässt die Loh..."]
    A0500["0500: Gilt die Lohnsumme gegen die Zeilen, ge..."]
    A0508["0508: Die heruntergeladene Abrechnung heißt n..."]
    A0522["0522: Bis zu drei offene Punkte eines Kostend..."]
    A0153["0153: ~ Die Oberfläche steht auf Glas, in kühle..."]
    A0154["0154: ~ Dunkel ist die Vorgabe, nicht das Gerät"]
    A0225["0225: Die Oberfläche steht auf Marineblau, oh..."]
    A0238["0238: Die Karten sind wieder Glas, vor einem ..."]
    A0448["0448: Ohne Wahl folgt die Darstellung dem Ger..."]
  end
  subgraph Betrieb
    A0009["0009: Erzeugte Dateien, die verglichen werden..."]
    A0012["0012: Nach jeder Migration werden die Typen n..."]
    A0013["0013: Rückbau von --passWithNoTests und der N..."]
    A0017["0017: Uebungsdaten und echte Daten liegen in ..."]
    A0019["0019: Die Erfassungsoberflaeche haelt ihre Da..."]
    A0023["0023: Eine ADR wird abschnittsweise geschuetz..."]
    A0033["0033: Jede maschinell pruefbare harte Regel b..."]
    A0036["0036: Die Belegextraktion laeuft ueber Mistra..."]
    A0039["0039: E-Rechnungen werden mit einem allgemein..."]
    A0041["0041: Die Momentaufnahme wird nicht erzeugt, ..."]
    A0043["0043: Wer welchen Pfad aendern darf, steht in..."]
    A0044["0044: ~ Die Trennung zwischen Oberflaeche und K..."]
    A0047["0047: Die Abrechnung rechnet auf dem Server, ..."]
    A0048["0048: Die Form der Fachdaten und die Mechanik..."]
    A0049["0049: Hindernisse verlassen den Kern als Befu..."]
    A0050["0050: Der Belegweg steht an einer Stelle, und..."]
    A0051["0051: Ein Beleg wird zuerst abgelegt und dann..."]
    A0053["0053: ~ Beide haben Schreibrecht, die Grenze li..."]
    A0055["0055: Offene Punkte verlassen den Kern als Be..."]
    A0059["0059: Die Freigabe wird an der Besitzgrenze f..."]
    A0060["0060: Oberflaeche und Kern liegen in einem Re..."]
    A0063["0063: Der Vertrag zwischen Oberflaeche und Se..."]
    A0064["0064: Objekte, Profil und Mieter gehen ueber ..."]
    A0065["0065: Ein Beleg darf ankommen, bevor er weiss..."]
    A0066["0066: Der Abrechnungslauf haelt fest, was der..."]
    A0068["0068: Handlungen werden in der Anwendung verm..."]
    A0079["0079: Gelesen wird auf Anstoß des Vermieters,..."]
    A0080["0080: Die abgeschickte Station steht am Serve..."]
    A0087["0087: next dev schreibt nicht in die Regeldat..."]
    A0096["0096: Eine versionierte Textdatei trägt kein ..."]
    A0122["0122: ~ Ein ungepruefter Beleg im Zeitraum hael..."]
    A0129["0129: Belege gehen in Stücken in die Ablage, ..."]
    A0136["0136: ~ Die Bestätigung der Mietverhältnisse hä..."]
    A0138["0138: ~ Ein Blatt, das der Browser nicht zeigt,..."]
    A0187["0187: Jedes Blatt wird ein Bild, eines je Sei..."]
    A0190["0190: Die Liste der angebundenen Aufrufe wird..."]
    A0193["0193: Die Datenbank wird nach dem Einspielen ..."]
    A0194["0194: Der Datenbankclient des Servers trägt d..."]
    A0195["0195: Wie das Schema heute aussieht, zeigt di..."]
    A0197{{"0197: ? Ob neue Migrationen einen Zeitstempel s..."}}
    A0264["0264: Ein Testlauf wird in der Datenbank arch..."]
    A0265["0265: Was überschrieben, gelesen oder abgewie..."]
    A0269["0269: Eine Datenbankregel, die eine Eingabe a..."]
    A0295["0295: ~ Ein ungeprüfter Beleg hält die Abrechnu..."]
    A0298["0298: ~ Ein Beleg wird vor dem Einlesen gemesse..."]
    A0311["0311: ~ Nach dem Abschicken liest der Server di..."]
    A0315["0315: Ein zu prüfender Beleg im Zeitraum hält..."]
    A0361["0361: Die Zeitgrenze eines Leseversuchs gilt ..."]
    A0387["0387: Lasse kann an einem Issue im Voraus fre..."]
    A0395["0395: Ein Dokument wird nur in festen Grenzen..."]
    A0418["0418: Offene Fragen und Wünsche an den Server..."]
    A0420["0420: Ein Ausfall des Lesedienstes ist ein ei..."]
    A0440["0440: ~ Die Datenbank der Tester ist ein kosten..."]
    A0450["0450: Die Datenbank der Tester ist ein kosten..."]
    A0453["0453: Im Betrieb gibt es keinen Nachbau; die ..."]
    A0463["0463: Der Code der Anwendung nennt den Dienst..."]
    A0464["0464: Ein Konto hält den Server nicht für all..."]
    A0465["0465: Im Ernstfall wird die Sicherung in ein ..."]
    A0489["0489: Gelesen wird so viel zugleich, wie die ..."]
    A0490["0490: Ein quer fotografiertes Blatt wird nach..."]
    A0497["0497: Eine Rechnung, die ohne jeden Betrag zu..."]
    A0501["0501: Was nach dem letzten gelesenen Blatt no..."]
    A0514["0514: Serverfehler werden jede Nacht über all..."]
  end
  subgraph Oberflaeche
    A0069["0069: Die Postleitzahl füllt den Ort aus eine..."]
    A0076["0076: Der geführte Rundgang wird selbst gebau..."]
    A0082["0082: ~ Die Anwendung beginnt auf einer Startse..."]
    A0091["0091: Der Prüfbildschirm zeigt, was gelesen w..."]
    A0093["0093: ~ Die Einnahmen bestätigt der Vermieter i..."]
    A0094["0094: Der Prüfbildschirm zeigt das Blatt mit ..."]
    A0104["0104: Halb ausgefüllte Einrichtungsformulare ..."]
    A0107["0107: ~ Die eigene Abrechnung hat zwei Bildschi..."]
    A0108["0108: Die Oberfläche hat gerundete Ecken, 12 ..."]
    A0109["0109: Der Bereich Finanzen zeigt, was ein Hau..."]
    A0110["0110: ~ Die Seiten der Anwendung treten auf, di..."]
    A0112["0112: Eine Anmeldung mitten in der Einrichtun..."]
    A0113["0113: ~ Ein abgelegtes Dokument heißt, was auf ..."]
    A0116["0116: Jede Seite und jede Ansicht tritt gleic..."]
    A0117["0117: Prüfen und Übernehmen sind ein Bildschi..."]
    A0124["0124: Die Einrichtung lässt sich jederzeit ve..."]
    A0131["0131: Der 3px-Strich links entfällt überall, ..."]
    A0132["0132: Nach der Einrichtung wird in der Anwend..."]
    A0133["0133: Die Oberfläche hat einen Dunkelmodus, d..."]
    A0134["0134: Die Einstellungen sind eine Liste von B..."]
    A0135["0135: Der Erklärtext hinter dem Info-Knopf sc..."]
    A0137["0137: Ein gelesenes Dokument erscheint in dem..."]
    A0139["0139: ~ Der Upload ist kein eigener Schritt, so..."]
    A0140["0140: Der Upload ist kein eigener Schritt und..."]
    A0141["0141: ~ Alle abgelegten Dokumente haben eine ei..."]
    A0144["0144: Der Erklärsatz unter der Überschrift en..."]
    A0145["0145: Ein Wort je Sache — die Wortliste des P..."]
    A0147["0147: Zwei Gebäude an einer Anschrift entsteh..."]
    A0150["0150: Was an einem Mietverhältnis hängt, heiß..."]
    A0160["0160: Das Konto entsteht ohne Häkchen — ein S..."]
    A0161["0161: Das Designsystem steht über den Werkzeugen"]
    A0162["0162: Die persönlichen Angaben fragen nur, wa..."]
    A0163["0163: Der Wartebildschirm zeigt, was gefunden..."]
    A0164["0164: Ein bestätigter Beleg ist aus der Einri..."]
    A0165["0165: Erst das Ergebnis, dann die Arbeit"]
    A0166["0166: Objektfragen stehen beim Objekt"]
    A0167["0167: Einmal prüfen, und was auffällt wird ge..."]
    A0168["0168: ~ Kein Knopf wartet auf das Lesen"]
    A0169["0169: Der Abschluss ist eine Belohnung, kein ..."]
    A0170["0170: ~ Die Einrichtung endet vollständig — Woh..."]
    A0174["0174: ~ Die Heizungsart wird in der Einrichtung..."]
    A0175["0175: Das Haus steht gerade, dreht sich ganz ..."]
    A0176["0176: Die bestätigte Praxis belegt den Schlüs..."]
    A0177["0177: Zwei Objekte an einer Anschrift bekomme..."]
    A0178["0178: Der Doppelbefund der Abrechnung steht ü..."]
    A0179["0179: Das Abrechnungspaket des Messdienstes h..."]
    A0180["0180: Der Vorwegabzug für Gewerbe wird im Sch..."]
    A0182["0182: Das Profil entfaltet sich nach der Rech..."]
    A0183["0183: Wohnfläche und Personenzahl halten das ..."]
    A0184["0184: Die Heizungsart hält die Einrichtung ni..."]
    A0185["0185: Auf der Prüfseite lässt sich ein Blatt ..."]
    A0186["0186: Ein Entwurf verfällt nach zwei Stunden"]
    A0188["0188: Der Abschluss verlangt nur noch drei An..."]
    A0198["0198: Die Einrichtung zeigt keinen Schritt, d..."]
    A0199["0199: Der Weg zurück zur Anmeldung steht im R..."]
    A0200["0200: ~ Der Mieterschritt verlangt die Vorausza..."]
    A0201["0201: Der Mieterschritt wird übersprungen, we..."]
    A0202["0202: Übersprungen wird nur, was klar gelesen..."]
    A0203["0203: Bei durchweg klarer Lesung zieht die Be..."]
    A0204["0204: Die Abrechnungen kommen in eine Ablagef..."]
    A0207["0207: Was fehlt, wird am Abschluss ergänzt, e..."]
    A0208["0208: Der Rahmen eines Feldes ist eine Ampel ..."]
    A0209["0209: „Miete anpassen" steht am Objekt je lau..."]
    A0210["0210: Objekt anlegen in der Anwendung behält ..."]
    A0211["0211: Fünf Formregeln für jede Seite — Hauptk..."]
    A0212["0212: Während des Lesens steht da, wonach ges..."]
    A0216["0216: ~ Eine klar gelesene eigene Abrechnung wi..."]
    A0217["0217: Der Abschluss ist eine Prüfseite, die A..."]
    A0220["0220: Der Bestand in der Anwendung ist eine Ü..."]
    A0221["0221: Die Übersicht mit Stift gilt für alles,..."]
    A0222["0222: Bei mehr als zehn Einheiten prüft der A..."]
    A0233["0233: ~ Die Startseite ist nach der Einrichtung..."]
    A0237["0237: Rechnungen und alle übrigen Dokumente s..."]
    A0239["0239: ~ Die Ankunft nach der Einrichtung ist ei..."]
    A0247["0247: ~ Die Anwendung grüßt beim ersten Öffnen ..."]
    A0248["0248: Die Tour beginnt auf dem Start, kommt n..."]
    A0249["0249: ~ Das Lesen meldet sich zuerst groß in de..."]
    A0251["0251: Der Prüfbildschirm zeigt Fertiges als f..."]
    A0252["0252: Die Rechnung wird am Dokument geprüft —..."]
    A0258["0258: Das Lesen bleibt in der Mitte, bis das ..."]
    A0267["0267: „prüfen“ steht nur, wo sich etwas änder..."]
    A0268["0268: ~ Den Verteilerschlüssel fragt nur die Um..."]
    A0274["0274: ~ Bestätigt wird beim Übernehmen mit eine..."]
    A0292["0292: Rechnungen werden gesammelt geprüft, ni..."]
    A0293["0293: Der Verteilerschlüssel wird am Blatt ge..."]
    A0306["0306: Klar gelesen ist fertig, bei jedem Doku..."]
    A0307["0307: Meldungen haben vier Stufen; rot ist nu..."]
    A0313["0313: Eine durchweg klar gelesene alte Abrech..."]
    A0320["0320: Der Mieterschritt zeigt die Vorauszahlu..."]
    A0326["0326: Die Prüfseite einer Station öffnet erst..."]
    A0328["0328: Im Mieterschritt verschwindet kein Miet..."]
    A0332["0332: Unter der Ablagefläche der Abrechnungen..."]
    A0333["0333: Die Vertragskarte der Einrichtung wechs..."]
    A0334["0334: Jede Meldung hat eine Kennung, und ihr ..."]
    A0348["0348: Das Abrechnungsprinzip hat keine Vorwah..."]
    A0350["0350: Offene Rechnungen zählen nach dem erkan..."]
    A0354["0354: Ist die Nutzung im Vertrag nicht gelese..."]
    A0366["0366: Das Produkt heißt Tectum, die Wortmarke..."]
    A0367["0367: Die Exemplare eines Duplikats stehen au..."]
    A0373["0373: Was ein Ablauf verlangt, wird im Schrit..."]
    A0377["0377: ~ Der Wochenrückblick zeigt Fristen, was ..."]
    A0378["0378: Die Marke bei einem schweren Befund hei..."]
    A0382["0382: ~ Die Ankunft zeigt nach dem Gruß einen F..."]
    A0386["0386: Nach der Einrichtung fragt die Ankunft ..."]
    A0388["0388: Erledigtes meldet eine Mitteilung oben ..."]
    A0404["0404: Was im Hintergrund scheitert, meldet ei..."]
    A0405["0405: Die Tour spricht jeden Satz mit einer v..."]
    A0406["0406: Der Wochenrückblick zeigt nur, was Geld..."]
    A0409["0409: In der Prüfmaske der Rechnung steht „pr..."]
    A0410["0410: ~ Verteilerschlüssel tragen Farbe und Zei..."]
    A0425["0425: Eine eben hochgeladene Kopie einer vorh..."]
    A0436["0436: Nicht zwingend notwendige Informationen..."]
    A0449["0449: Der Hauptknopf ist der, der am wahrsche..."]
    A0454["0454: ~ Die Zentrale zeigt nach der Einrichtung..."]
    A0457["0457: Die Zentrale zeigt im Überblick drei Ka..."]
    A0459["0459: ~ Die Seitenleiste ist ab Desktop-Breite ..."]
    A0461["0461: Die Seitenleiste steht ab Desktop-Breit..."]
    A0462["0462: Verteilerschlüssel tragen das Zeichen i..."]
    A0467["0467: Der Abschluss zeigt nur die Abrechnunge..."]
    A0468["0468: Am Handy navigiert eine Leiste unten, D..."]
    A0469["0469: Das Feedback dunkelt die Seite ab, schl..."]
    A0470["0470: Am Handy stehen die unsicheren Angaben ..."]
    A0471["0471: Der Tagesgruß entfällt, es bleibt der W..."]
    A0472["0472: Am Handy wird jedes Dokument hochgelade..."]
    A0473["0473: Speichern auf einer Zielseite mit Rückz..."]
    A0474["0474: Im Ablauf steht unter einer Frage kein ..."]
    A0477["0477: Übernehmen fragt nicht mehr nach, und d..."]
    A0483["0483: Jeder Prüfbildschirm trägt „Art ändern“..."]
    A0502["0502: Unter „Objekt anlegen“ klappt die Vertr..."]
    A0503["0503: Unter „Objekt anlegen“ zeigt die Karte ..."]
    A0504["0504: In „Rechnungen prüfen“ verlässt kein Kn..."]
    A0505["0505: In „Rechnungen prüfen“ fliegt die übern..."]
    A0506["0506: Der Hinweis zum Verteilerschlüssel an d..."]
  end
  A0001 --- A0002
  A0001 --- A0004
  A0003 --- A0001
  A0003 --- A0010
  A0005 --- A0001
  A0005 --- A0003
  A0244 --- A0005
  A0244 --- A0045
  A0244 --- A0047
  A0244 --- A0243
  A0299 --- A0001
  A0299 --- A0088
  A0299 --- A0092
  A0299 --- A0298
  A0397 --- A0003
  A0397 --- A0005
  A0397 --- A0008
  A0397 --- A0010
  A0397 --- A0045
  A0397 --- A0050
  A0397 --- A0064
  A0397 --- A0191
  A0397 --- A0192
  A0397 --- A0193
  A0397 --- A0264
  A0397 --- A0265
  A0397 --- A0395
  A0397 --- A0396
  A0439 --- A0005
  A0439 --- A0017
  A0439 --- A0088
  A0439 --- A0092
  A0439 --- A0298
  A0439 --- A0396
  A0439 --- A0438
  A0439 --- A0440
  A0439 --- A0441
  A0439 -.ersetzt.-> A0001
  A0439 -.ersetzt.-> A0299
  A0004 --- A0011
  A0014 --- A0015
  A0020 --- A0002
  A0020 --- A0019
  A0030 --- A0016
  A0030 --- A0019
  A0030 --- A0026
  A0030 --- A0029
  A0074 --- A0002
  A0074 --- A0015
  A0074 --- A0037
  A0074 --- A0040
  A0074 --- A0045
  A0074 --- A0051
  A0074 --- A0056
  A0075 --- A0010
  A0075 --- A0016
  A0075 --- A0047
  A0075 --- A0072
  A0078 --- A0002
  A0078 --- A0015
  A0078 --- A0040
  A0078 --- A0045
  A0078 --- A0051
  A0078 --- A0074
  A0086 --- A0015
  A0086 --- A0021
  A0086 --- A0045
  A0086 --- A0052
  A0086 --- A0078
  A0099 --- A0005
  A0099 --- A0010
  A0099 --- A0012
  A0099 --- A0015
  A0099 --- A0020
  A0099 --- A0026
  A0099 --- A0035
  A0099 --- A0097
  A0099 --- A0098
  A0102 --- A0015
  A0102 --- A0016
  A0102 --- A0089
  A0102 --- A0092
  A0102 --- A0100
  A0106 --- A0015
  A0106 --- A0020
  A0106 --- A0063
  A0106 --- A0101
  A0106 --- A0105
  A0126 --- A0077
  A0126 --- A0084
  A0126 --- A0095
  A0126 --- A0119
  A0126 --- A0125
  A0142 --- A0016
  A0142 --- A0045
  A0142 --- A0064
  A0142 --- A0077
  A0142 --- A0094
  A0142 --- A0117
  A0142 --- A0126
  A0157 --- A0156
  A0158 --- A0156
  A0171 --- A0095
  A0171 --- A0156
  A0171 --- A0157
  A0171 --- A0164
  A0173 --- A0037
  A0173 --- A0042
  A0173 --- A0068
  A0173 --- A0083
  A0173 --- A0091
  A0173 --- A0092
  A0181 --- A0015
  A0181 --- A0084
  A0181 --- A0100
  A0181 --- A0101
  A0181 --- A0119
  A0181 --- A0125
  A0181 --- A0148
  A0181 -.ersetzt.-> A0126
  A0191 --- A0010
  A0191 --- A0054
  A0191 --- A0119
  A0191 --- A0121
  A0191 --- A0126
  A0191 --- A0142
  A0191 --- A0181
  A0196 --- A0014
  A0196 --- A0101
  A0196 --- A0181
  A0196 --- A0193
  A0206 --- A0002
  A0206 --- A0072
  A0206 --- A0091
  A0206 --- A0094
  A0206 --- A0173
  A0206 --- A0202
  A0206 --- A0203
  A0206 --- A0205
  A0234 --- A0036
  A0234 --- A0040
  A0234 --- A0051
  A0234 --- A0073
  A0234 --- A0074
  A0234 --- A0078
  A0234 --- A0079
  A0234 --- A0080
  A0234 --- A0088
  A0234 --- A0098
  A0234 --- A0137
  A0234 --- A0218
  A0240 --- A0040
  A0240 --- A0098
  A0240 --- A0173
  A0240 --- A0206
  A0240 --- A0216
  A0255 --- A0021
  A0255 --- A0045
  A0255 --- A0052
  A0255 --- A0088
  A0255 --- A0097
  A0255 --- A0104
  A0255 --- A0186
  A0255 --- A0192
  A0256 --- A0045
  A0256 --- A0069
  A0256 --- A0111
  A0256 --- A0155
  A0256 --- A0192
  A0256 --- A0223
  A0256 --- A0257
  A0263 --- A0097
  A0263 --- A0173
  A0263 --- A0216
  A0263 --- A0240
  A0263 --- A0254
  A0270 --- A0191
  A0270 --- A0142
  A0270 --- A0206
  A0272 --- A0040
  A0272 --- A0098
  A0272 --- A0206
  A0272 --- A0240
  A0272 --- A0271
  A0277 --- A0068
  A0277 --- A0088
  A0277 --- A0113
  A0277 --- A0150
  A0277 --- A0218
  A0277 --- A0278
  A0291 --- A0008
  A0291 --- A0020
  A0291 --- A0025
  A0291 --- A0026
  A0291 --- A0272
  A0291 --- A0290
  A0309 --- A0015
  A0309 --- A0039
  A0309 --- A0097
  A0309 --- A0099
  A0309 --- A0206
  A0309 --- A0215
  A0309 --- A0240
  A0309 --- A0263
  A0309 --- A0271
  A0309 --- A0286
  A0309 --- A0293
  A0317 --- A0015
  A0317 --- A0045
  A0317 --- A0052
  A0317 --- A0078
  A0317 --- A0097
  A0317 --- A0254
  A0317 --- A0255
  A0317 --- A0288
  A0317 -.ersetzt.-> A0086
  A0329 --- A0203
  A0329 --- A0206
  A0329 --- A0297
  A0329 --- A0306
  A0329 --- A0327
  A0330 --- A0005
  A0330 --- A0187
  A0330 --- A0191
  A0330 --- A0218
  A0330 --- A0265
  A0331 --- A0064
  A0331 --- A0142
  A0331 --- A0191
  A0331 --- A0265
  A0331 --- A0270
  A0331 --- A0330
  A0339 --- A0083
  A0339 --- A0181
  A0339 --- A0219
  A0339 --- A0281
  A0339 --- A0329
  A0340 --- A0294
  A0340 --- A0301
  A0340 --- A0324
  A0340 --- A0339
  A0346 --- A0126
  A0346 --- A0181
  A0346 --- A0339
  A0346 --- A0341
  A0389 --- A0010
  A0389 --- A0024
  A0389 --- A0192
  A0389 --- A0223
  A0389 --- A0227
  A0389 --- A0256
  A0389 --- A0276
  A0389 --- A0279
  A0389 --- A0294
  A0389 --- A0312
  A0389 --- A0374
  A0389 --- A0391
  A0401 --- A0181
  A0401 --- A0219
  A0401 --- A0281
  A0401 --- A0306
  A0401 --- A0339
  A0401 --- A0343
  A0401 --- A0344
  A0416 --- A0005
  A0416 --- A0147
  A0416 --- A0177
  A0416 --- A0228
  A0416 --- A0364
  A0419 --- A0005
  A0419 --- A0256
  A0419 --- A0297
  A0419 --- A0299
  A0419 --- A0351
  A0426 --- A0020
  A0426 --- A0101
  A0426 --- A0127
  A0426 --- A0241
  A0426 --- A0418
  A0426 -.ersetzt.-> A0106
  A0488 --- A0066
  A0488 --- A0335
  A0488 --- A0356
  A0488 --- A0369
  A0022 --- A0015
  A0022 --- A0021
  A0025 --- A0004
  A0025 --- A0011
  A0025 -.ersetzt.-> A0011
  A0026 --- A0004
  A0026 --- A0025
  A0028 --- A0002
  A0028 --- A0015
  A0028 --- A0021
  A0029 --- A0026
  A0031 --- A0025
  A0031 --- A0026
  A0031 --- A0030
  A0034 --- A0015
  A0034 --- A0018
  A0034 --- A0026
  A0037 --- A0015
  A0037 --- A0021
  A0037 --- A0032
  A0037 --- A0036
  A0038 --- A0032
  A0038 --- A0036
  A0038 --- A0037
  A0040 --- A0002
  A0040 --- A0015
  A0040 --- A0016
  A0040 --- A0020
  A0040 --- A0021
  A0040 --- A0028
  A0040 --- A0032
  A0040 --- A0037
  A0040 --- A0042
  A0040 --- A0056
  A0042 --- A0015
  A0042 --- A0032
  A0042 --- A0036
  A0042 --- A0037
  A0056 --- A0004
  A0056 --- A0011
  A0056 --- A0020
  A0056 --- A0037
  A0056 --- A0038
  A0056 --- A0042
  A0057 --- A0001
  A0057 --- A0032
  A0057 --- A0036
  A0057 --- A0037
  A0057 --- A0042
  A0058 --- A0032
  A0058 --- A0036
  A0058 --- A0040
  A0058 --- A0042
  A0058 --- A0057
  A0071 --- A0036
  A0071 --- A0037
  A0071 --- A0038
  A0071 --- A0040
  A0071 --- A0052
  A0071 --- A0061
  A0073 --- A0002
  A0073 --- A0015
  A0073 --- A0037
  A0073 --- A0040
  A0073 --- A0042
  A0073 --- A0050
  A0073 --- A0056
  A0073 --- A0072
  A0081 --- A0040
  A0081 --- A0050
  A0081 --- A0072
  A0081 --- A0074
  A0081 --- A0079
  A0081 --- A0080
  A0083 --- A0037
  A0083 --- A0040
  A0083 --- A0042
  A0083 --- A0051
  A0083 --- A0056
  A0083 --- A0073
  A0083 --- A0074
  A0083 --- A0078
  A0083 --- A0079
  A0084 --- A0037
  A0084 --- A0040
  A0084 --- A0042
  A0084 --- A0056
  A0084 --- A0072
  A0084 --- A0073
  A0084 --- A0083
  A0085 --- A0040
  A0085 --- A0047
  A0085 --- A0072
  A0085 --- A0073
  A0085 --- A0077
  A0085 --- A0083
  A0085 --- A0084
  A0088 --- A0005
  A0088 --- A0035
  A0088 --- A0037
  A0088 --- A0040
  A0088 --- A0051
  A0088 --- A0058
  A0088 --- A0072
  A0088 --- A0073
  A0088 --- A0079
  A0088 --- A0083
  A0088 --- A0085
  A0089 --- A0037
  A0089 --- A0042
  A0089 --- A0045
  A0089 --- A0064
  A0089 --- A0072
  A0089 --- A0073
  A0089 --- A0083
  A0089 --- A0088
  A0090 --- A0064
  A0090 --- A0072
  A0090 --- A0088
  A0090 --- A0089
  A0092 --- A0002
  A0092 --- A0005
  A0092 --- A0032
  A0092 --- A0035
  A0092 --- A0037
  A0092 --- A0042
  A0092 --- A0045
  A0092 --- A0065
  A0092 --- A0083
  A0092 --- A0088
  A0092 --- A0089
  A0092 --- A0090
  A0092 --- A0091
  A0095 --- A0002
  A0095 --- A0010
  A0095 --- A0045
  A0095 --- A0050
  A0095 --- A0054
  A0095 --- A0061
  A0095 --- A0066
  A0095 --- A0068
  A0095 --- A0070
  A0095 --- A0077
  A0095 --- A0093
  A0098 --- A0015
  A0098 --- A0040
  A0098 --- A0042
  A0098 --- A0073
  A0098 --- A0078
  A0098 --- A0083
  A0098 --- A0085
  A0098 --- A0092
  A0098 --- A0097
  A0100 --- A0015
  A0100 --- A0034
  A0100 --- A0037
  A0100 --- A0049
  A0100 --- A0059
  A0100 --- A0097
  A0100 --- A0098
  A0101 --- A0015
  A0101 --- A0020
  A0101 --- A0084
  A0101 --- A0097
  A0101 --- A0098
  A0101 --- A0099
  A0101 --- A0100
  A0101 --- A0103
  A0103 --- A0026
  A0103 --- A0042
  A0103 --- A0047
  A0103 --- A0090
  A0103 --- A0098
  A0105 --- A0034
  A0105 --- A0015
  A0105 --- A0100
  A0114 --- A0037
  A0114 --- A0042
  A0114 --- A0083
  A0114 --- A0084
  A0114 --- A0089
  A0114 --- A0091
  A0115 --- A0058
  A0115 --- A0079
  A0115 --- A0080
  A0115 --- A0083
  A0115 --- A0085
  A0115 --- A0088
  A0115 --- A0098
  A0119 --- A0066
  A0119 --- A0077
  A0119 --- A0085
  A0123 --- A0026
  A0123 --- A0103
  A0125 --- A0072
  A0125 --- A0083
  A0125 --- A0084
  A0125 --- A0114
  A0127 --- A0049
  A0127 --- A0100
  A0127 --- A0101
  A0127 --- A0105
  A0127 --- A0106
  A0128 --- A0090
  A0128 --- A0100
  A0128 --- A0123
  A0130 --- A0052
  A0130 --- A0090
  A0130 --- A0115
  A0146 --- A0021
  A0146 --- A0045
  A0146 --- A0097
  A0146 --- A0099
  A0146 --- A0101
  A0146 --- A0111
  A0148 --- A0021
  A0148 --- A0025
  A0148 --- A0026
  A0148 --- A0097
  A0148 --- A0123
  A0148 --- A0146
  A0149 --- A0089
  A0149 --- A0090
  A0149 --- A0094
  A0149 --- A0117
  A0149 --- A0123
  A0149 --- A0128
  A0151 --- A0015
  A0151 --- A0100
  A0152 --- A0100
  A0152 --- A0105
  A0152 --- A0128
  A0155 --- A0084
  A0155 --- A0089
  A0155 --- A0091
  A0155 --- A0114
  A0156 --- A0084
  A0156 --- A0111
  A0156 --- A0132
  A0172 --- A0119
  A0172 --- A0156
  A0172 --- A0158
  A0189 --- A0015
  A0189 --- A0100
  A0189 --- A0105
  A0189 --- A0151
  A0213 --- A0026
  A0213 --- A0065
  A0213 --- A0083
  A0213 --- A0147
  A0213 --- A0173
  A0213 --- A0191
  A0213 --- A0203
  A0213 --- A0206
  A0213 -.ersetzt.-> A0092
  A0214 --- A0015
  A0214 --- A0084
  A0214 --- A0097
  A0214 --- A0098
  A0214 --- A0189
  A0215 --- A0035
  A0215 --- A0097
  A0215 --- A0098
  A0215 --- A0100
  A0215 --- A0189
  A0215 --- A0192
  A0215 --- A0214
  A0218 --- A0005
  A0218 --- A0040
  A0218 --- A0051
  A0218 --- A0058
  A0218 --- A0068
  A0218 --- A0079
  A0218 --- A0083
  A0218 --- A0088
  A0218 --- A0115
  A0218 --- A0150
  A0218 --- A0173
  A0219 --- A0042
  A0219 --- A0083
  A0219 --- A0084
  A0219 --- A0088
  A0219 --- A0114
  A0219 --- A0125
  A0219 --- A0145
  A0219 --- A0155
  A0219 --- A0181
  A0223 --- A0092
  A0223 --- A0142
  A0223 --- A0155
  A0223 --- A0213
  A0223 --- A0219
  A0226 --- A0085
  A0226 --- A0119
  A0226 --- A0156
  A0226 --- A0172
  A0226 --- A0209
  A0226 --- A0213
  A0226 --- A0218
  A0226 --- A0219
  A0226 --- A0223
  A0227 --- A0068
  A0227 --- A0073
  A0227 --- A0078
  A0227 --- A0119
  A0227 --- A0141
  A0227 --- A0145
  A0227 --- A0213
  A0227 --- A0219
  A0227 --- A0223
  A0227 --- A0226
  A0227 --- A0228
  A0227 --- A0234
  A0228 --- A0065
  A0228 --- A0147
  A0228 --- A0177
  A0228 --- A0213
  A0228 --- A0219
  A0228 --- A0223
  A0228 --- A0226
  A0229 --- A0100
  A0230 --- A0148
  A0232 --- A0004
  A0232 --- A0090
  A0232 --- A0230
  A0235 --- A0036
  A0235 --- A0045
  A0235 --- A0074
  A0235 --- A0173
  A0235 --- A0213
  A0235 --- A0219
  A0235 --- A0223
  A0235 --- A0226
  A0235 --- A0228
  A0235 --- A0234
  A0236 --- A0077
  A0236 --- A0093
  A0236 --- A0119
  A0236 --- A0156
  A0236 --- A0157
  A0236 --- A0173
  A0236 --- A0200
  A0236 --- A0202
  A0236 --- A0206
  A0236 --- A0209
  A0236 --- A0223
  A0236 --- A0226
  A0241 --- A0089
  A0241 --- A0097
  A0241 --- A0128
  A0241 --- A0149
  A0241 --- A0166
  A0242 --- A0040
  A0242 --- A0073
  A0242 --- A0078
  A0242 --- A0230
  A0242 --- A0234
  A0242 --- A0237
  A0245 --- A0040
  A0245 --- A0073
  A0245 --- A0078
  A0245 --- A0234
  A0245 --- A0242
  A0250 --- A0040
  A0250 --- A0073
  A0250 --- A0230
  A0250 --- A0234
  A0250 --- A0237
  A0250 --- A0242
  A0253 --- A0045
  A0253 --- A0070
  A0253 --- A0122
  A0253 --- A0259
  A0253 --- A0260
  A0257 --- A0084
  A0257 --- A0125
  A0257 --- A0126
  A0257 --- A0155
  A0257 --- A0181
  A0257 --- A0219
  A0259 --- A0020
  A0259 --- A0122
  A0259 --- A0130
  A0259 --- A0230
  A0259 --- A0242
  A0260 --- A0040
  A0260 --- A0052
  A0260 --- A0078
  A0260 --- A0122
  A0260 --- A0234
  A0262 --- A0111
  A0262 --- A0230
  A0262 --- A0242
  A0262 --- A0253
  A0262 --- A0259
  A0266 --- A0025
  A0266 --- A0148
  A0266 --- A0180
  A0275 --- A0173
  A0275 --- A0202
  A0275 --- A0206
  A0275 --- A0226
  A0275 --- A0274
  A0275 -.ersetzt.-> A0236
  A0278 --- A0036
  A0278 --- A0068
  A0278 --- A0079
  A0278 --- A0080
  A0278 --- A0088
  A0278 --- A0098
  A0278 --- A0115
  A0278 --- A0213
  A0278 --- A0218
  A0278 --- A0226
  A0278 --- A0234
  A0278 --- A0265
  A0278 -.ersetzt.-> A0058
  A0281 --- A0083
  A0281 --- A0084
  A0281 --- A0125
  A0281 --- A0155
  A0281 --- A0257
  A0281 --- A0275
  A0281 -.ersetzt.-> A0219
  A0284 --- A0004
  A0284 --- A0156
  A0284 --- A0157
  A0284 --- A0283
  A0285 --- A0037
  A0285 --- A0091
  A0285 --- A0092
  A0285 --- A0202
  A0285 --- A0206
  A0285 --- A0216
  A0285 --- A0279
  A0285 -.ersetzt.-> A0213
  A0286 --- A0098
  A0286 --- A0100
  A0286 --- A0214
  A0286 --- A0216
  A0286 --- A0268
  A0286 --- A0279
  A0286 -.ersetzt.-> A0215
  A0288 --- A0122
  A0288 --- A0148
  A0288 --- A0183
  A0288 --- A0254
  A0288 --- A0266
  A0288 --- A0291
  A0289 --- A0020
  A0289 --- A0026
  A0289 --- A0254
  A0289 --- A0280
  A0289 --- A0290
  A0289 --- A0291
  A0290 --- A0004
  A0290 --- A0025
  A0290 --- A0066
  A0290 --- A0253
  A0290 --- A0259
  A0294 --- A0065
  A0294 --- A0206
  A0294 --- A0213
  A0294 --- A0223
  A0294 --- A0228
  A0294 --- A0256
  A0294 --- A0279
  A0294 --- A0285
  A0296 --- A0122
  A0296 --- A0130
  A0296 --- A0218
  A0296 --- A0253
  A0296 --- A0290
  A0296 --- A0295
  A0300 --- A0098
  A0300 --- A0230
  A0300 --- A0232
  A0300 --- A0272
  A0300 --- A0294
  A0301 --- A0179
  A0301 --- A0213
  A0301 --- A0214
  A0301 --- A0254
  A0301 --- A0261
  A0301 --- A0291
  A0301 --- A0294
  A0302 --- A0068
  A0302 --- A0088
  A0302 --- A0218
  A0302 --- A0278
  A0303 --- A0004
  A0303 --- A0156
  A0303 --- A0157
  A0303 --- A0283
  A0303 -.ersetzt.-> A0284
  A0304 --- A0097
  A0304 --- A0099
  A0304 --- A0206
  A0304 --- A0254
  A0305 --- A0098
  A0305 --- A0206
  A0305 --- A0228
  A0305 --- A0294
  A0310 --- A0079
  A0310 --- A0088
  A0310 --- A0278
  A0310 --- A0279
  A0310 --- A0297
  A0310 --- A0302
  A0310 --- A0311
  A0312 --- A0098
  A0312 --- A0256
  A0312 --- A0279
  A0312 --- A0294
  A0314 --- A0040
  A0314 --- A0088
  A0314 --- A0130
  A0314 --- A0173
  A0314 --- A0234
  A0314 --- A0307
  A0321 --- A0073
  A0321 --- A0098
  A0321 --- A0226
  A0321 --- A0245
  A0321 --- A0278
  A0321 --- A0312
  A0322 --- A0228
  A0322 --- A0294
  A0322 --- A0321
  A0323 --- A0098
  A0323 --- A0206
  A0323 --- A0288
  A0323 --- A0300
  A0323 --- A0305
  A0324 --- A0016
  A0324 --- A0056
  A0324 --- A0085
  A0324 --- A0098
  A0324 --- A0224
  A0324 --- A0226
  A0324 --- A0261
  A0324 --- A0272
  A0324 --- A0279
  A0324 --- A0294
  A0324 --- A0301
  A0324 --- A0321
  A0324 -.ersetzt.-> A0040
  A0325 --- A0098
  A0325 --- A0119
  A0325 --- A0209
  A0325 --- A0226
  A0325 --- A0227
  A0325 --- A0279
  A0325 --- A0321
  A0325 --- A0324
  A0336 --- A0213
  A0336 --- A0223
  A0336 --- A0288
  A0336 --- A0297
  A0336 --- A0318
  A0336 --- A0335
  A0338 --- A0183
  A0338 --- A0219
  A0338 --- A0223
  A0338 --- A0288
  A0338 --- A0318
  A0338 --- A0327
  A0338 --- A0335
  A0338 -.ersetzt.-> A0323
  A0341 --- A0126
  A0341 --- A0181
  A0341 --- A0281
  A0341 --- A0339
  A0342 --- A0083
  A0342 --- A0090
  A0342 --- A0103
  A0342 --- A0183
  A0342 --- A0281
  A0343 --- A0004
  A0343 --- A0084
  A0343 --- A0219
  A0343 --- A0281
  A0343 --- A0318
  A0344 --- A0219
  A0344 --- A0275
  A0344 --- A0281
  A0344 --- A0318
  A0347 --- A0025
  A0347 --- A0148
  A0347 --- A0205
  A0347 --- A0231
  A0347 --- A0246
  A0347 --- A0261
  A0347 --- A0266
  A0347 --- A0290
  A0347 --- A0301
  A0352 --- A0065
  A0352 --- A0228
  A0352 --- A0292
  A0352 --- A0294
  A0352 --- A0350
  A0355 --- A0070
  A0355 --- A0122
  A0355 --- A0260
  A0355 --- A0287
  A0355 --- A0290
  A0355 --- A0352
  A0355 --- A0353
  A0355 -.ersetzt.-> A0253
  A0356 --- A0103
  A0356 --- A0271
  A0356 --- A0294
  A0356 --- A0300
  A0356 --- A0306
  A0356 --- A0324
  A0356 --- A0335
  A0356 --- A0342
  A0357 --- A0020
  A0357 --- A0025
  A0357 --- A0099
  A0357 --- A0101
  A0357 --- A0306
  A0357 --- A0356
  A0360 --- A0101
  A0360 --- A0230
  A0360 --- A0259
  A0360 --- A0301
  A0360 --- A0317
  A0360 --- A0334
  A0362 --- A0005
  A0362 --- A0036
  A0362 --- A0068
  A0362 --- A0079
  A0362 --- A0080
  A0362 --- A0088
  A0362 --- A0098
  A0362 --- A0115
  A0362 --- A0163
  A0362 --- A0168
  A0362 --- A0213
  A0362 --- A0218
  A0362 --- A0226
  A0362 --- A0234
  A0362 --- A0265
  A0362 --- A0277
  A0362 --- A0279
  A0362 --- A0299
  A0362 --- A0306
  A0362 --- A0310
  A0362 --- A0315
  A0362 --- A0361
  A0362 -.ersetzt.-> A0278
  A0362 -.ersetzt.-> A0311
  A0364 --- A0213
  A0364 --- A0223
  A0364 --- A0228
  A0364 --- A0285
  A0364 --- A0363
  A0365 --- A0040
  A0365 --- A0088
  A0365 --- A0130
  A0365 --- A0173
  A0365 --- A0206
  A0365 --- A0234
  A0365 --- A0307
  A0365 --- A0315
  A0365 --- A0329
  A0365 --- A0334
  A0365 -.ersetzt.-> A0314
  A0370 --- A0025
  A0370 --- A0159
  A0370 --- A0261
  A0370 --- A0290
  A0370 --- A0301
  A0370 --- A0347
  A0370 --- A0358
  A0370 --- A0371
  A0371 --- A0025
  A0371 --- A0148
  A0371 --- A0205
  A0371 --- A0231
  A0371 --- A0246
  A0371 --- A0261
  A0371 --- A0266
  A0371 --- A0287
  A0371 --- A0290
  A0371 --- A0301
  A0371 -.ersetzt.-> A0347
  A0372 --- A0130
  A0372 --- A0259
  A0372 --- A0290
  A0372 --- A0301
  A0372 --- A0334
  A0372 --- A0360
  A0372 --- A0365
  A0375 --- A0025
  A0375 --- A0159
  A0375 --- A0261
  A0375 --- A0290
  A0375 --- A0301
  A0375 --- A0319
  A0375 --- A0358
  A0375 --- A0371
  A0375 -.ersetzt.-> A0370
  A0376 --- A0130
  A0376 --- A0259
  A0376 --- A0290
  A0376 --- A0301
  A0376 --- A0334
  A0376 --- A0360
  A0376 --- A0365
  A0376 -.ersetzt.-> A0372
  A0390 --- A0098
  A0390 --- A0206
  A0390 --- A0213
  A0390 --- A0219
  A0390 --- A0223
  A0390 --- A0228
  A0390 --- A0235
  A0390 --- A0281
  A0390 --- A0294
  A0390 --- A0297
  A0390 --- A0334
  A0390 --- A0337
  A0390 --- A0351
  A0390 --- A0384
  A0392 --- A0218
  A0392 --- A0226
  A0392 --- A0227
  A0392 --- A0236
  A0392 --- A0275
  A0392 --- A0278
  A0392 --- A0281
  A0392 --- A0336
  A0392 --- A0362
  A0393 --- A0109
  A0393 --- A0157
  A0393 --- A0171
  A0393 --- A0318
  A0398 --- A0004
  A0398 --- A0025
  A0398 --- A0109
  A0398 --- A0111
  A0398 --- A0206
  A0398 --- A0253
  A0398 --- A0259
  A0398 --- A0262
  A0398 --- A0290
  A0398 --- A0296
  A0398 --- A0318
  A0398 --- A0329
  A0398 --- A0346
  A0398 --- A0349
  A0398 --- A0353
  A0398 --- A0355
  A0402 --- A0004
  A0402 --- A0025
  A0402 --- A0038
  A0402 --- A0083
  A0402 --- A0214
  A0402 --- A0306
  A0402 --- A0315
  A0402 --- A0363
  A0402 --- A0400
  A0407 --- A0119
  A0407 --- A0206
  A0407 --- A0213
  A0407 --- A0226
  A0407 --- A0227
  A0407 --- A0325
  A0407 --- A0329
  A0407 --- A0392
  A0407 --- A0406
  A0421 --- A0219
  A0421 --- A0281
  A0421 --- A0340
  A0421 --- A0341
  A0421 --- A0344
  A0421 --- A0345
  A0422 --- A0092
  A0422 --- A0219
  A0422 --- A0285
  A0423 --- A0084
  A0423 --- A0114
  A0423 --- A0281
  A0423 --- A0297
  A0423 --- A0318
  A0423 --- A0345
  A0427 --- A0219
  A0427 --- A0281
  A0427 --- A0339
  A0427 --- A0421
  A0427 --- A0423
  A0428 --- A0219
  A0428 --- A0392
  A0428 --- A0422
  A0429 --- A0253
  A0429 --- A0355
  A0429 --- A0363
  A0429 --- A0409
  A0430 --- A0103
  A0430 --- A0335
  A0430 --- A0338
  A0433 --- A0015
  A0433 --- A0026
  A0433 --- A0100
  A0433 --- A0102
  A0433 --- A0288
  A0433 --- A0316
  A0433 --- A0385
  A0433 -.ersetzt.-> A0102
  A0434 --- A0042
  A0434 --- A0219
  A0434 --- A0363
  A0434 --- A0422
  A0435 --- A0068
  A0435 --- A0088
  A0435 --- A0191
  A0435 --- A0218
  A0435 --- A0278
  A0435 --- A0329
  A0435 -.ersetzt.-> A0302
  A0437 --- A0155
  A0437 --- A0219
  A0437 --- A0226
  A0437 --- A0281
  A0437 --- A0402
  A0437 --- A0434
  A0444 --- A0073
  A0444 --- A0079
  A0444 --- A0080
  A0444 --- A0311
  A0444 --- A0321
  A0444 --- A0362
  A0444 --- A0443
  A0445 --- A0092
  A0445 --- A0219
  A0445 --- A0285
  A0445 --- A0428
  A0445 -.ersetzt.-> A0422
  A0446 --- A0218
  A0446 --- A0278
  A0446 --- A0287
  A0446 --- A0302
  A0446 --- A0359
  A0446 --- A0418
  A0446 -.ersetzt.-> A0435
  A0447 --- A0015
  A0447 --- A0045
  A0447 --- A0056
  A0447 --- A0301
  A0447 --- A0306
  A0447 --- A0355
  A0447 --- A0363
  A0447 --- A0445
  A0455 --- A0219
  A0455 --- A0281
  A0455 --- A0334
  A0455 --- A0343
  A0455 --- A0434
  A0456 --- A0219
  A0456 --- A0300
  A0456 --- A0306
  A0456 --- A0335
  A0456 --- A0338
  A0456 --- A0363
  A0456 --- A0447
  A0460 --- A0042
  A0460 --- A0219
  A0460 --- A0363
  A0460 --- A0422
  A0460 --- A0434
  A0460 --- A0456
  A0466 --- A0157
  A0466 --- A0303
  A0466 --- A0393
  A0466 --- A0397
  A0466 --- A0399
  A0466 --- A0457
  A0466 --- A0458
  A0476 --- A0015
  A0476 --- A0034
  A0476 --- A0214
  A0476 --- A0317
  A0476 --- A0334
  A0476 --- A0475
  A0478 --- A0278
  A0478 --- A0306
  A0478 --- A0315
  A0478 --- A0352
  A0478 --- A0362
  A0478 --- A0389
  A0478 --- A0417
  A0478 --- A0446
  A0478 --- A0481
  A0479 --- A0219
  A0479 --- A0228
  A0479 --- A0281
  A0479 --- A0339
  A0479 --- A0390
  A0479 --- A0401
  A0479 --- A0417
  A0479 --- A0427
  A0479 --- A0437
  A0480 --- A0040
  A0480 --- A0073
  A0480 --- A0213
  A0480 --- A0234
  A0480 --- A0321
  A0480 --- A0417
  A0481 --- A0065
  A0481 --- A0294
  A0481 --- A0315
  A0481 --- A0322
  A0481 --- A0352
  A0482 --- A0317
  A0482 --- A0433
  A0482 --- A0476
  A0482 --- A0306
  A0482 --- A0334
  A0485 --- A0226
  A0485 --- A0228
  A0485 --- A0294
  A0485 --- A0324
  A0485 --- A0352
  A0485 --- A0391
  A0485 --- A0481
  A0486 --- A0015
  A0486 --- A0189
  A0486 --- A0214
  A0486 --- A0240
  A0486 --- A0476
  A0486 --- A0482
  A0486 --- A0484
  A0486 -.ersetzt.-> A0189
  A0487 --- A0026
  A0487 --- A0149
  A0487 --- A0259
  A0487 --- A0334
  A0487 --- A0344
  A0487 --- A0433
  A0487 --- A0488
  A0491 --- A0204
  A0491 --- A0226
  A0491 --- A0294
  A0491 --- A0324
  A0491 --- A0346
  A0491 --- A0485
  A0492 --- A0088
  A0492 --- A0092
  A0492 --- A0218
  A0492 --- A0278
  A0492 --- A0306
  A0492 --- A0315
  A0492 --- A0363
  A0492 --- A0429
  A0492 --- A0475
  A0492 --- A0478
  A0492 --- A0484
  A0495 --- A0015
  A0495 --- A0052
  A0495 --- A0254
  A0495 --- A0288
  A0495 --- A0306
  A0495 --- A0317
  A0495 --- A0334
  A0495 --- A0433
  A0495 --- A0476
  A0495 --- A0478
  A0495 --- A0482
  A0495 --- A0484
  A0495 --- A0486
  A0495 --- A0496
  A0496 --- A0181
  A0496 --- A0230
  A0496 --- A0254
  A0496 --- A0317
  A0496 --- A0357
  A0496 --- A0433
  A0496 --- A0478
  A0496 --- A0482
  A0507 --- A0072
  A0507 --- A0219
  A0507 --- A0256
  A0507 --- A0297
  A0507 --- A0306
  A0507 --- A0351
  A0507 --- A0390
  A0507 --- A0419
  A0507 --- A0491
  A0507 --- A0496
  A0509 --- A0291
  A0509 --- A0347
  A0509 --- A0371
  A0509 --- A0508
  A0510 --- A0025
  A0510 --- A0026
  A0510 --- A0346
  A0510 --- A0357
  A0510 --- A0487
  A0510 --- A0246
  A0511 --- A0065
  A0511 --- A0228
  A0511 --- A0294
  A0511 --- A0306
  A0511 --- A0478
  A0511 --- A0485
  A0512 --- A0228
  A0512 --- A0278
  A0512 --- A0485
  A0512 --- A0492
  A0512 --- A0511
  A0513 --- A0478
  A0513 --- A0446
  A0513 --- A0306
  A0513 --- A0334
  A0516 --- A0088
  A0516 --- A0214
  A0516 --- A0358
  A0516 --- A0475
  A0516 --- A0484
  A0516 --- A0486
  A0517 --- A0306
  A0517 --- A0484
  A0517 --- A0492
  A0517 --- A0495
  A0517 --- A0516
  A0519 --- A0226
  A0519 --- A0231
  A0519 --- A0236
  A0519 --- A0275
  A0519 --- A0288
  A0519 --- A0392
  A0520 --- A0306
  A0520 --- A0334
  A0520 --- A0492
  A0523 --- A0297
  A0523 --- A0446
  A0523 --- A0478
  A0523 --- A0513
  A0523 --- A0522
  A0524 --- A0145
  A0524 --- A0218
  A0524 --- A0256
  A0524 --- A0278
  A0524 --- A0302
  A0524 --- A0310
  A0524 --- A0311
  A0524 --- A0392
  A0524 --- A0435
  A0524 --- A0478
  A0524 --- A0492
  A0524 --- A0512
  A0525 --- A0097
  A0525 --- A0279
  A0525 --- A0306
  A0525 --- A0484
  A0525 --- A0485
  A0525 --- A0486
  A0525 --- A0492
  A0525 --- A0495
  A0525 --- A0516
  A0525 --- A0517
  A0006 --- A0003
  A0006 --- A0010
  A0007 --- A0008
  A0007 --- A0010
  A0008 --- A0003
  A0008 --- A0010
  A0010 --- A0001
  A0016 --- A0003
  A0016 --- A0007
  A0016 --- A0010
  A0016 --- A0017
  A0018 --- A0013
  A0018 --- A0016
  A0024 --- A0007
  A0024 --- A0010
  A0024 --- A0012
  A0024 --- A0017
  A0032 --- A0002
  A0032 --- A0003
  A0032 --- A0007
  A0032 --- A0016
  A0032 --- A0019
  A0035 --- A0007
  A0035 --- A0010
  A0035 --- A0020
  A0035 --- A0024
  A0035 --- A0030
  A0045 --- A0006
  A0045 --- A0033
  A0045 --- A0043
  A0046 --- A0010
  A0046 --- A0016
  A0046 --- A0017
  A0046 --- A0019
  A0046 --- A0045
  A0061 --- A0002
  A0061 --- A0005
  A0061 --- A0007
  A0061 --- A0010
  A0061 --- A0016
  A0061 --- A0032
  A0061 --- A0036
  A0061 --- A0052
  A0061 --- A0062
  A0067 --- A0010
  A0067 --- A0016
  A0067 --- A0019
  A0067 --- A0045
  A0067 --- A0046
  A0067 --- A0068
  A0072 --- A0002
  A0072 --- A0016
  A0072 --- A0032
  A0072 --- A0036
  A0072 --- A0037
  A0072 --- A0040
  A0072 --- A0042
  A0192 --- A0003
  A0192 --- A0007
  A0192 --- A0010
  A0192 --- A0035
  A0192 --- A0045
  A0192 --- A0088
  A0192 --- A0111
  A0192 --- A0193
  A0224 --- A0016
  A0224 --- A0018
  A0224 --- A0223
  A0396 --- A0008
  A0396 --- A0010
  A0396 --- A0016
  A0396 --- A0045
  A0396 --- A0059
  A0396 --- A0067
  A0396 --- A0068
  A0396 --- A0112
  A0396 --- A0160
  A0396 --- A0192
  A0396 --- A0395
  A0408 --- A0045
  A0408 --- A0067
  A0408 --- A0299
  A0408 --- A0396
  A0408 --- A0397
  A0432 --- A0010
  A0432 --- A0016
  A0432 --- A0035
  A0432 --- A0192
  A0432 --- A0264
  A0432 -.ersetzt.-> A0007
  A0438 --- A0003
  A0438 --- A0007
  A0438 --- A0010
  A0438 --- A0016
  A0438 --- A0017
  A0438 --- A0396
  A0438 --- A0440
  A0438 --- A0441
  A0441 --- A0005
  A0441 --- A0068
  A0441 --- A0192
  A0441 --- A0265
  A0441 --- A0440
  A0441 --- A0442
  A0451 --- A0067
  A0451 --- A0396
  A0451 --- A0439
  A0451 --- A0443
  A0451 --- A0450
  A0452 --- A0067
  A0452 --- A0334
  A0452 --- A0396
  A0452 --- A0438
  A0452 --- A0439
  A0452 --- A0451
  A0452 -.ersetzt.-> A0408
  A0021 --- A0002
  A0021 --- A0019
  A0021 --- A0020
  A0027 --- A0002
  A0052 --- A0021
  A0052 --- A0027
  A0052 --- A0028
  A0052 --- A0037
  A0052 --- A0051
  A0054 --- A0002
  A0054 --- A0007
  A0054 --- A0027
  A0054 --- A0047
  A0054 --- A0052
  A0062 --- A0002
  A0070 --- A0002
  A0070 --- A0016
  A0070 --- A0021
  A0070 --- A0052
  A0070 --- A0061
  A0070 --- A0062
  A0077 --- A0002
  A0077 --- A0021
  A0077 --- A0025
  A0077 --- A0061
  A0077 --- A0070
  A0077 --- A0075
  A0097 --- A0002
  A0097 --- A0015
  A0097 --- A0019
  A0097 --- A0020
  A0097 --- A0028
  A0097 --- A0040
  A0097 --- A0059
  A0097 -.ersetzt.-> A0021
  A0111 --- A0001
  A0111 -.ersetzt.-> A0002
  A0118 --- A0049
  A0118 --- A0054
  A0118 --- A0059
  A0118 --- A0113
  A0120 --- A0049
  A0120 --- A0054
  A0120 --- A0059
  A0120 --- A0111
  A0120 --- A0113
  A0120 --- A0118
  A0120 -.ersetzt.-> A0118
  A0121 --- A0021
  A0121 --- A0054
  A0121 --- A0060
  A0121 --- A0066
  A0143 --- A0066
  A0143 --- A0094
  A0143 --- A0097
  A0143 --- A0099
  A0143 --- A0112
  A0143 --- A0117
  A0143 --- A0124
  A0159 --- A0097
  A0159 --- A0099
  A0159 --- A0100
  A0159 --- A0155
  A0205 --- A0002
  A0205 --- A0007
  A0205 --- A0047
  A0205 --- A0066
  A0205 --- A0111
  A0205 --- A0191
  A0205 -.ersetzt.-> A0054
  A0231 --- A0002
  A0231 --- A0047
  A0231 --- A0066
  A0231 --- A0068
  A0231 --- A0077
  A0231 --- A0095
  A0231 --- A0205
  A0243 --- A0002
  A0243 --- A0017
  A0243 --- A0027
  A0243 --- A0066
  A0243 --- A0111
  A0243 --- A0145
  A0243 --- A0205
  A0243 --- A0231
  A0246 --- A0002
  A0246 --- A0017
  A0246 --- A0027
  A0246 --- A0066
  A0246 --- A0111
  A0246 --- A0145
  A0246 --- A0148
  A0246 --- A0205
  A0246 --- A0231
  A0246 --- A0244
  A0246 -.ersetzt.-> A0243
  A0254 --- A0021
  A0254 --- A0099
  A0254 --- A0122
  A0254 --- A0146
  A0254 --- A0206
  A0254 --- A0215
  A0254 -.ersetzt.-> A0097
  A0254 -.ersetzt.-> A0159
  A0261 --- A0015
  A0261 --- A0045
  A0261 --- A0159
  A0261 --- A0173
  A0261 --- A0214
  A0261 --- A0230
  A0261 --- A0254
  A0261 --- A0255
  A0261 --- A0259
  A0261 --- A0260
  A0271 --- A0143
  A0271 --- A0206
  A0271 --- A0216
  A0271 --- A0097
  A0271 --- A0254
  A0273 --- A0082
  A0273 --- A0090
  A0273 --- A0206
  A0273 --- A0207
  A0276 --- A0010
  A0276 --- A0067
  A0276 --- A0111
  A0276 --- A0192
  A0276 --- A0226
  A0279 --- A0098
  A0279 --- A0204
  A0279 --- A0206
  A0279 --- A0216
  A0279 --- A0234
  A0279 --- A0256
  A0279 --- A0268
  A0279 --- A0271
  A0279 --- A0272
  A0279 --- A0273
  A0279 --- A0274
  A0279 --- A0280
  A0280 --- A0097
  A0280 --- A0099
  A0280 --- A0101
  A0280 --- A0159
  A0280 --- A0206
  A0280 --- A0216
  A0280 --- A0271
  A0280 --- A0285
  A0280 --- A0286
  A0280 -.ersetzt.-> A0254
  A0282 --- A0054
  A0282 --- A0066
  A0282 --- A0205
  A0282 --- A0243
  A0282 --- A0246
  A0283 --- A0045
  A0283 --- A0054
  A0283 --- A0066
  A0283 --- A0205
  A0283 --- A0243
  A0283 --- A0246
  A0283 --- A0282
  A0287 --- A0054
  A0287 --- A0205
  A0287 --- A0231
  A0287 --- A0243
  A0287 --- A0246
  A0287 --- A0253
  A0287 --- A0254
  A0287 --- A0282
  A0287 --- A0283
  A0297 --- A0149
  A0297 --- A0206
  A0297 --- A0216
  A0297 --- A0256
  A0297 --- A0279
  A0297 --- A0285
  A0297 --- A0294
  A0316 --- A0105
  A0316 --- A0246
  A0316 --- A0288
  A0316 --- A0306
  A0316 --- A0307
  A0318 --- A0077
  A0318 --- A0090
  A0318 --- A0200
  A0318 --- A0217
  A0318 --- A0273
  A0318 --- A0279
  A0318 --- A0297
  A0319 --- A0015
  A0319 --- A0100
  A0319 --- A0155
  A0319 --- A0214
  A0319 --- A0230
  A0319 --- A0242
  A0319 --- A0254
  A0319 --- A0261
  A0319 --- A0280
  A0319 --- A0301
  A0319 --- A0306
  A0319 --- A0316
  A0319 --- A0317
  A0327 --- A0217
  A0327 --- A0227
  A0327 --- A0273
  A0327 --- A0303
  A0327 --- A0320
  A0335 --- A0166
  A0335 --- A0206
  A0335 --- A0271
  A0335 --- A0273
  A0335 --- A0283
  A0335 --- A0323
  A0335 --- A0325
  A0335 --- A0327
  A0337 --- A0149
  A0337 --- A0166
  A0337 --- A0183
  A0337 --- A0288
  A0337 --- A0297
  A0337 --- A0300
  A0337 --- A0327
  A0345 --- A0091
  A0345 --- A0203
  A0345 --- A0285
  A0345 --- A0297
  A0345 --- A0318
  A0345 --- A0329
  A0349 --- A0111
  A0349 --- A0109
  A0349 --- A0004
  A0351 --- A0206
  A0351 --- A0294
  A0351 --- A0297
  A0351 --- A0336
  A0351 --- A0345
  A0353 --- A0128
  A0353 --- A0149
  A0353 --- A0253
  A0353 --- A0290
  A0353 --- A0318
  A0353 --- A0337
  A0353 --- A0348
  A0358 --- A0004
  A0358 --- A0025
  A0358 --- A0045
  A0358 --- A0155
  A0358 --- A0159
  A0358 --- A0173
  A0358 --- A0214
  A0358 --- A0230
  A0358 --- A0255
  A0358 --- A0301
  A0358 --- A0319
  A0358 --- A0347
  A0358 -.ersetzt.-> A0261
  A0359 --- A0054
  A0359 --- A0173
  A0359 --- A0255
  A0359 --- A0287
  A0359 --- A0306
  A0359 --- A0329
  A0359 --- A0334
  A0363 --- A0015
  A0363 --- A0084
  A0363 --- A0091
  A0363 --- A0130
  A0363 --- A0214
  A0363 --- A0253
  A0363 --- A0285
  A0363 --- A0306
  A0363 --- A0315
  A0363 --- A0353
  A0363 --- A0355
  A0363 --- A0358
  A0368 --- A0097
  A0368 --- A0099
  A0368 --- A0101
  A0368 --- A0159
  A0368 --- A0206
  A0368 --- A0254
  A0368 --- A0279
  A0368 --- A0315
  A0368 --- A0317
  A0368 --- A0329
  A0368 --- A0357
  A0368 -.ersetzt.-> A0280
  A0369 --- A0066
  A0369 --- A0246
  A0369 --- A0253
  A0369 --- A0307
  A0369 --- A0334
  A0369 --- A0337
  A0369 --- A0338
  A0369 --- A0368
  A0369 -.ersetzt.-> A0136
  A0374 --- A0303
  A0374 --- A0307
  A0374 --- A0338
  A0374 --- A0368
  A0374 --- A0369
  A0379 --- A0004
  A0379 --- A0025
  A0379 --- A0056
  A0379 --- A0111
  A0379 --- A0246
  A0379 --- A0306
  A0379 --- A0380
  A0380 --- A0145
  A0380 --- A0246
  A0380 --- A0371
  A0381 --- A0004
  A0381 --- A0025
  A0381 --- A0056
  A0381 --- A0111
  A0381 --- A0246
  A0381 --- A0306
  A0381 --- A0380
  A0381 -.ersetzt.-> A0379
  A0383 --- A0036
  A0383 --- A0111
  A0383 --- A0117
  A0383 --- A0218
  A0383 --- A0306
  A0383 --- A0315
  A0384 --- A0097
  A0384 --- A0206
  A0384 --- A0306
  A0384 --- A0315
  A0384 --- A0329
  A0384 --- A0368
  A0385 --- A0103
  A0385 --- A0306
  A0385 --- A0342
  A0385 --- A0373
  A0385 --- A0374
  A0385 --- A0384
  A0391 --- A0097
  A0391 --- A0098
  A0391 --- A0215
  A0391 --- A0216
  A0391 --- A0227
  A0391 --- A0228
  A0391 --- A0263
  A0391 --- A0271
  A0391 --- A0279
  A0391 --- A0294
  A0391 --- A0335
  A0391 --- A0384
  A0394 --- A0227
  A0394 --- A0236
  A0394 --- A0389
  A0394 --- A0391
  A0394 --- A0392
  A0399 --- A0077
  A0399 --- A0109
  A0399 --- A0111
  A0399 --- A0157
  A0399 --- A0171
  A0399 --- A0303
  A0399 --- A0318
  A0399 --- A0353
  A0399 --- A0393
  A0399 --- A0398
  A0400 --- A0036
  A0400 --- A0083
  A0400 --- A0098
  A0400 --- A0101
  A0400 --- A0145
  A0400 --- A0155
  A0400 --- A0181
  A0400 --- A0293
  A0400 --- A0306
  A0400 --- A0334
  A0400 --- A0357
  A0400 --- A0363
  A0403 --- A0020
  A0403 --- A0101
  A0403 --- A0259
  A0403 --- A0306
  A0403 --- A0372
  A0403 --- A0381
  A0411 --- A0111
  A0411 --- A0243
  A0411 --- A0246
  A0411 --- A0397
  A0417 --- A0297
  A0417 --- A0306
  A0417 --- A0318
  A0417 --- A0390
  A0417 --- A0416
  A0424 --- A0005
  A0424 --- A0045
  A0424 --- A0246
  A0424 --- A0387
  A0424 --- A0418
  A0431 --- A0111
  A0431 --- A0246
  A0431 --- A0397
  A0431 -.ersetzt.-> A0411
  A0442 --- A0005
  A0442 --- A0192
  A0442 --- A0334
  A0442 --- A0438
  A0442 --- A0440
  A0443 --- A0079
  A0443 --- A0080
  A0443 --- A0311
  A0443 --- A0356
  A0443 --- A0362
  A0458 --- A0061
  A0458 --- A0109
  A0458 --- A0157
  A0458 --- A0171
  A0458 --- A0303
  A0458 --- A0353
  A0458 --- A0393
  A0458 --- A0399
  A0458 --- A0457
  A0458 -.ersetzt.-> A0399
  A0475 --- A0015
  A0475 --- A0214
  A0475 --- A0306
  A0475 --- A0324
  A0475 --- A0334
  A0475 --- A0358
  A0475 --- A0363
  A0475 --- A0379
  A0475 --- A0402
  A0484 --- A0015
  A0484 --- A0214
  A0484 --- A0363
  A0484 --- A0475
  A0484 --- A0476
  A0484 --- A0478
  A0484 --- A0482
  A0493 --- A0121
  A0493 --- A0191
  A0493 --- A0330
  A0493 --- A0331
  A0493 --- A0334
  A0494 --- A0243
  A0494 --- A0246
  A0494 --- A0387
  A0498 --- A0379
  A0498 --- A0475
  A0498 --- A0484
  A0499 --- A0358
  A0499 --- A0379
  A0499 --- A0498
  A0500 --- A0379
  A0500 --- A0498
  A0500 --- A0499
  A0508 --- A0243
  A0508 --- A0244
  A0508 --- A0246
  A0508 --- A0334
  A0508 --- A0371
  A0508 --- A0379
  A0508 --- A0380
  A0508 --- A0411
  A0508 --- A0431
  A0522 --- A0206
  A0522 --- A0256
  A0522 --- A0297
  A0522 --- A0306
  A0522 --- A0315
  A0522 --- A0317
  A0522 --- A0333
  A0522 --- A0417
  A0522 --- A0478
  A0522 --- A0482
  A0522 --- A0492
  A0522 --- A0495
  A0522 --- A0496
  A0522 --- A0513
  A0012 --- A0001
  A0012 --- A0003
  A0013 --- A0004
  A0017 --- A0003
  A0019 --- A0003
  A0019 --- A0007
  A0019 --- A0016
  A0019 --- A0017
  A0023 --- A0006
  A0023 --- A0009
  A0023 --- A0021
  A0033 --- A0005
  A0033 --- A0006
  A0033 --- A0023
  A0033 --- A0024
  A0036 --- A0001
  A0036 --- A0003
  A0036 --- A0005
  A0036 --- A0032
  A0039 --- A0005
  A0039 --- A0036
  A0039 --- A0037
  A0039 --- A0038
  A0041 --- A0009
  A0041 --- A0023
  A0041 --- A0034
  A0043 --- A0005
  A0043 --- A0023
  A0043 --- A0033
  A0044 --- A0043
  A0044 --- A0005
  A0047 --- A0004
  A0047 --- A0019
  A0047 --- A0045
  A0047 --- A0046
  A0048 --- A0019
  A0048 --- A0043
  A0048 --- A0045
  A0049 --- A0043
  A0049 --- A0048
  A0050 --- A0036
  A0050 --- A0037
  A0050 --- A0038
  A0050 --- A0045
  A0051 --- A0032
  A0051 --- A0036
  A0051 --- A0037
  A0051 --- A0045
  A0051 --- A0046
  A0051 --- A0050
  A0053 --- A0043
  A0053 --- A0044
  A0053 --- A0045
  A0053 --- A0048
  A0053 --- A0049
  A0053 -.ersetzt.-> A0044
  A0055 --- A0048
  A0055 --- A0049
  A0055 --- A0053
  A0059 --- A0043
  A0059 --- A0044
  A0059 --- A0045
  A0059 --- A0048
  A0059 --- A0049
  A0059 -.ersetzt.-> A0053
  A0060 --- A0043
  A0060 --- A0045
  A0060 --- A0048
  A0060 --- A0053
  A0060 --- A0059
  A0063 --- A0041
  A0063 --- A0045
  A0063 --- A0046
  A0063 --- A0049
  A0063 --- A0054
  A0063 --- A0060
  A0064 --- A0016
  A0064 --- A0045
  A0064 --- A0047
  A0064 --- A0052
  A0064 --- A0054
  A0064 --- A0060
  A0064 --- A0063
  A0065 --- A0007
  A0065 --- A0021
  A0065 --- A0040
  A0065 --- A0051
  A0065 --- A0052
  A0065 --- A0054
  A0065 --- A0064
  A0066 --- A0002
  A0066 --- A0021
  A0066 --- A0041
  A0066 --- A0047
  A0066 --- A0049
  A0066 --- A0054
  A0066 --- A0064
  A0066 --- A0065
  A0068 --- A0010
  A0068 --- A0024
  A0068 --- A0046
  A0068 --- A0054
  A0079 --- A0002
  A0079 --- A0021
  A0079 --- A0037
  A0079 --- A0050
  A0079 --- A0051
  A0079 --- A0052
  A0079 --- A0073
  A0079 --- A0074
  A0079 --- A0078
  A0080 --- A0002
  A0080 --- A0005
  A0080 --- A0052
  A0080 --- A0068
  A0080 --- A0074
  A0080 --- A0079
  A0087 --- A0005
  A0096 --- A0005
  A0096 --- A0023
  A0096 --- A0033
  A0122 --- A0021
  A0122 --- A0047
  A0122 --- A0049
  A0122 --- A0052
  A0122 --- A0066
  A0129 --- A0045
  A0129 --- A0079
  A0136 --- A0030
  A0136 --- A0049
  A0136 --- A0066
  A0136 --- A0075
  A0136 --- A0119
  A0136 --- A0122
  A0138 --- A0005
  A0138 --- A0032
  A0138 --- A0088
  A0138 --- A0094
  A0187 --- A0005
  A0187 --- A0088
  A0187 --- A0092
  A0187 --- A0094
  A0187 --- A0111
  A0187 -.ersetzt.-> A0138
  A0190 --- A0045
  A0190 --- A0053
  A0190 --- A0059
  A0190 --- A0063
  A0190 --- A0064
  A0193 --- A0012
  A0193 --- A0024
  A0193 --- A0033
  A0193 --- A0041
  A0194 --- A0012
  A0194 --- A0045
  A0194 --- A0063
  A0195 --- A0009
  A0195 --- A0012
  A0195 --- A0041
  A0195 --- A0193
  A0197 --- A0012
  A0197 --- A0041
  A0197 --- A0193
  A0264 --- A0007
  A0264 --- A0010
  A0264 --- A0016
  A0264 --- A0046
  A0264 --- A0055
  A0264 --- A0058
  A0265 --- A0026
  A0265 --- A0051
  A0265 --- A0068
  A0265 --- A0173
  A0265 --- A0213
  A0265 --- A0264
  A0269 --- A0265
  A0269 --- A0191
  A0295 --- A0021
  A0295 --- A0047
  A0295 --- A0049
  A0295 --- A0052
  A0295 --- A0066
  A0295 --- A0253
  A0295 --- A0260
  A0295 --- A0290
  A0295 -.ersetzt.-> A0122
  A0298 --- A0001
  A0298 --- A0005
  A0298 --- A0045
  A0298 --- A0138
  A0298 --- A0187
  A0298 --- A0278
  A0311 --- A0005
  A0311 --- A0079
  A0311 --- A0080
  A0311 --- A0088
  A0311 --- A0163
  A0311 --- A0168
  A0311 --- A0278
  A0311 --- A0279
  A0311 --- A0299
  A0315 --- A0052
  A0315 --- A0122
  A0315 --- A0202
  A0315 --- A0206
  A0315 --- A0253
  A0315 --- A0260
  A0315 --- A0279
  A0315 --- A0290
  A0315 --- A0306
  A0315 --- A0307
  A0315 --- A0313
  A0315 -.ersetzt.-> A0295
  A0361 --- A0001
  A0361 --- A0005
  A0361 --- A0045
  A0361 --- A0138
  A0361 --- A0187
  A0361 --- A0265
  A0361 --- A0278
  A0361 --- A0299
  A0361 --- A0311
  A0361 -.ersetzt.-> A0298
  A0387 --- A0043
  A0387 --- A0053
  A0387 --- A0059
  A0387 --- A0334
  A0395 --- A0038
  A0395 --- A0039
  A0395 --- A0050
  A0395 --- A0079
  A0395 --- A0081
  A0395 --- A0187
  A0395 --- A0298
  A0395 --- A0334
  A0395 --- A0361
  A0418 --- A0053
  A0418 --- A0059
  A0418 --- A0387
  A0420 --- A0310
  A0420 --- A0311
  A0420 --- A0326
  A0420 --- A0334
  A0420 --- A0361
  A0420 --- A0362
  A0440 --- A0003
  A0440 --- A0005
  A0440 --- A0016
  A0440 --- A0017
  A0450 --- A0003
  A0450 --- A0005
  A0450 --- A0016
  A0450 --- A0017
  A0450 --- A0438
  A0450 --- A0439
  A0450 --- A0441
  A0450 -.ersetzt.-> A0440
  A0453 --- A0045
  A0453 --- A0439
  A0453 --- A0438
  A0463 --- A0005
  A0463 --- A0010
  A0463 --- A0045
  A0463 --- A0439
  A0463 --- A0450
  A0464 --- A0187
  A0464 --- A0298
  A0464 --- A0395
  A0464 --- A0439
  A0464 --- A0441
  A0464 --- A0442
  A0464 --- A0450
  A0465 --- A0016
  A0465 --- A0438
  A0465 --- A0450
  A0489 --- A0080
  A0489 --- A0265
  A0489 --- A0311
  A0489 --- A0326
  A0489 --- A0361
  A0489 --- A0362
  A0489 --- A0420
  A0489 --- A0439
  A0489 --- A0464
  A0490 --- A0057
  A0490 --- A0092
  A0490 --- A0138
  A0490 --- A0187
  A0490 --- A0464
  A0497 --- A0036
  A0497 --- A0037
  A0497 --- A0265
  A0497 --- A0361
  A0497 --- A0489
  A0501 --- A0326
  A0501 --- A0489
  A0514 --- A0005
  A0514 --- A0068
  A0514 --- A0265
  A0514 --- A0450
  A0069 --- A0045
  A0076 --- A0005
  A0076 --- A0045
  A0076 --- A0048
  A0082 --- A0060
  A0082 --- A0076
  A0091 --- A0002
  A0091 --- A0037
  A0091 --- A0042
  A0091 --- A0072
  A0091 --- A0073
  A0091 --- A0083
  A0091 --- A0084
  A0091 --- A0089
  A0093 --- A0002
  A0093 --- A0045
  A0093 --- A0066
  A0093 --- A0070
  A0093 --- A0077
  A0094 --- A0002
  A0094 --- A0005
  A0094 --- A0045
  A0094 --- A0072
  A0094 --- A0077
  A0094 --- A0089
  A0094 --- A0091
  A0094 --- A0092
  A0104 --- A0019
  A0104 --- A0045
  A0104 --- A0048
  A0104 --- A0076
  A0107 --- A0021
  A0107 --- A0045
  A0107 --- A0091
  A0107 --- A0092
  A0107 --- A0094
  A0107 --- A0097
  A0107 --- A0098
  A0107 --- A0099
  A0108 --- A0082
  A0109 --- A0002
  A0109 --- A0045
  A0109 --- A0047
  A0109 --- A0063
  A0109 --- A0077
  A0109 --- A0082
  A0109 --- A0093
  A0110 --- A0108
  A0112 --- A0066
  A0112 --- A0080
  A0112 --- A0082
  A0113 --- A0066
  A0113 --- A0091
  A0116 --- A0076
  A0116 --- A0110
  A0116 -.ersetzt.-> A0110
  A0117 --- A0002
  A0117 --- A0045
  A0117 --- A0072
  A0117 --- A0089
  A0117 --- A0091
  A0117 --- A0092
  A0117 --- A0094
  A0117 --- A0107
  A0124 --- A0080
  A0124 --- A0082
  A0124 --- A0104
  A0124 --- A0112
  A0124 --- A0117
  A0131 --- A0108
  A0132 --- A0082
  A0132 --- A0107
  A0132 --- A0112
  A0132 --- A0117
  A0132 --- A0119
  A0132 --- A0124
  A0133 --- A0108
  A0133 --- A0131
  A0133 --- A0132
  A0134 --- A0082
  A0134 --- A0132
  A0134 --- A0133
  A0135 --- A0108
  A0135 --- A0131
  A0137 --- A0073
  A0137 --- A0074
  A0137 --- A0078
  A0137 --- A0080
  A0137 --- A0098
  A0139 --- A0080
  A0139 --- A0091
  A0139 --- A0098
  A0139 --- A0112
  A0139 --- A0124
  A0140 --- A0080
  A0140 --- A0091
  A0140 --- A0098
  A0140 --- A0112
  A0140 --- A0124
  A0140 -.ersetzt.-> A0139
  A0141 --- A0078
  A0141 --- A0082
  A0141 --- A0109
  A0141 --- A0113
  A0144 --- A0135
  A0144 --- A0140
  A0145 --- A0113
  A0145 --- A0120
  A0147 --- A0021
  A0147 --- A0045
  A0147 --- A0094
  A0147 --- A0117
  A0147 --- A0128
  A0150 --- A0066
  A0150 --- A0091
  A0150 -.ersetzt.-> A0113
  A0153 --- A0108
  A0153 --- A0110
  A0153 --- A0131
  A0154 --- A0133
  A0154 --- A0153
  A0160 --- A0120
  A0161 --- A0005
  A0161 --- A0060
  A0161 --- A0153
  A0161 --- A0154
  A0162 --- A0132
  A0162 --- A0140
  A0162 --- A0145
  A0163 --- A0079
  A0163 --- A0080
  A0163 --- A0083
  A0163 --- A0110
  A0164 --- A0079
  A0164 --- A0080
  A0164 --- A0091
  A0164 --- A0137
  A0165 --- A0092
  A0165 --- A0117
  A0165 --- A0135
  A0165 --- A0145
  A0165 --- A0160
  A0166 --- A0123
  A0166 --- A0149
  A0166 --- A0162
  A0166 --- A0165
  A0167 --- A0117
  A0167 --- A0126
  A0167 --- A0132
  A0167 --- A0160
  A0167 --- A0165
  A0168 --- A0079
  A0168 --- A0080
  A0168 --- A0110
  A0168 --- A0163
  A0169 --- A0111
  A0169 --- A0144
  A0169 --- A0149
  A0169 --- A0160
  A0169 --- A0165
  A0169 --- A0167
  A0170 --- A0090
  A0170 --- A0128
  A0170 --- A0149
  A0170 --- A0169
  A0174 --- A0149
  A0174 --- A0166
  A0174 --- A0170
  A0175 --- A0133
  A0175 --- A0153
  A0175 --- A0161
  A0175 --- A0169
  A0176 --- A0021
  A0176 --- A0045
  A0176 --- A0097
  A0176 --- A0146
  A0177 --- A0091
  A0177 --- A0147
  A0177 --- A0155
  A0178 --- A0049
  A0178 --- A0114
  A0178 --- A0130
  A0178 --- A0146
  A0178 --- A0155
  A0179 --- A0037
  A0179 --- A0074
  A0179 --- A0083
  A0179 --- A0089
  A0179 --- A0128
  A0179 --- A0141
  A0179 --- A0149
  A0179 --- A0152
  A0180 --- A0045
  A0180 --- A0097
  A0180 --- A0132
  A0180 --- A0146
  A0180 --- A0148
  A0182 --- A0132
  A0182 --- A0149
  A0182 --- A0160
  A0182 --- A0162
  A0182 --- A0170
  A0183 --- A0090
  A0183 --- A0149
  A0183 --- A0166
  A0183 --- A0169
  A0183 --- A0184
  A0183 -.ersetzt.-> A0170
  A0184 --- A0149
  A0184 --- A0166
  A0184 --- A0169
  A0184 --- A0179
  A0184 -.ersetzt.-> A0174
  A0185 --- A0094
  A0185 --- A0117
  A0185 --- A0140
  A0186 --- A0067
  A0186 --- A0182
  A0188 --- A0090
  A0188 --- A0169
  A0188 --- A0183
  A0188 --- A0184
  A0198 --- A0080
  A0198 --- A0094
  A0198 --- A0097
  A0198 --- A0098
  A0198 --- A0124
  A0198 --- A0139
  A0198 --- A0143
  A0198 --- A0184
  A0198 --- A0188
  A0199 --- A0067
  A0199 --- A0082
  A0199 --- A0112
  A0199 --- A0165
  A0200 --- A0090
  A0200 --- A0125
  A0200 --- A0126
  A0200 --- A0132
  A0200 --- A0142
  A0200 --- A0170
  A0200 --- A0183
  A0200 --- A0188
  A0200 --- A0198
  A0201 --- A0094
  A0201 --- A0132
  A0201 --- A0173
  A0201 --- A0188
  A0201 --- A0198
  A0201 --- A0200
  A0202 --- A0021
  A0202 --- A0091
  A0202 --- A0094
  A0202 --- A0113
  A0202 --- A0117
  A0202 --- A0173
  A0202 --- A0188
  A0202 --- A0198
  A0202 --- A0200
  A0202 --- A0201
  A0203 --- A0021
  A0203 --- A0072
  A0203 --- A0094
  A0203 --- A0117
  A0203 --- A0173
  A0203 --- A0198
  A0203 --- A0201
  A0203 --- A0202
  A0204 --- A0065
  A0204 --- A0078
  A0204 --- A0080
  A0204 --- A0097
  A0204 --- A0098
  A0204 --- A0137
  A0204 --- A0198
  A0207 --- A0110
  A0207 --- A0169
  A0207 --- A0188
  A0207 --- A0200
  A0207 --- A0201
  A0207 --- A0203
  A0208 --- A0144
  A0208 --- A0160
  A0208 --- A0169
  A0208 --- A0202
  A0209 --- A0111
  A0209 --- A0119
  A0209 --- A0132
  A0209 --- A0156
  A0210 --- A0080
  A0210 --- A0094
  A0210 --- A0117
  A0210 --- A0140
  A0210 --- A0198
  A0210 --- A0204
  A0211 --- A0082
  A0211 --- A0153
  A0211 --- A0208
  A0212 --- A0163
  A0212 --- A0168
  A0216 --- A0097
  A0216 --- A0098
  A0216 --- A0099
  A0216 --- A0107
  A0216 --- A0173
  A0216 --- A0202
  A0216 --- A0203
  A0217 --- A0021
  A0217 --- A0145
  A0217 --- A0169
  A0217 --- A0173
  A0217 --- A0188
  A0217 --- A0203
  A0217 --- A0207
  A0220 --- A0132
  A0220 --- A0167
  A0220 --- A0202
  A0220 --- A0210
  A0220 --- A0217
  A0221 --- A0132
  A0221 --- A0134
  A0221 --- A0220
  A0222 --- A0097
  A0222 --- A0217
  A0222 --- A0220
  A0225 --- A0109
  A0225 --- A0133
  A0225 --- A0154
  A0225 -.ersetzt.-> A0153
  A0233 --- A0082
  A0233 --- A0109
  A0233 --- A0207
  A0233 --- A0225
  A0233 -.ersetzt.-> A0082
  A0237 --- A0070
  A0237 --- A0078
  A0237 --- A0113
  A0237 --- A0130
  A0237 --- A0141
  A0237 --- A0145
  A0237 --- A0227
  A0237 -.ersetzt.-> A0141
  A0238 --- A0225
  A0238 --- A0153
  A0239 --- A0217
  A0239 --- A0169
  A0239 --- A0076
  A0239 --- A0238
  A0247 --- A0239
  A0247 --- A0233
  A0247 --- A0076
  A0247 --- A0036
  A0248 --- A0076
  A0248 --- A0082
  A0248 --- A0110
  A0248 --- A0239
  A0248 --- A0247
  A0249 --- A0168
  A0249 --- A0212
  A0251 --- A0117
  A0251 --- A0145
  A0251 --- A0202
  A0251 --- A0208
  A0251 --- A0223
  A0252 --- A0094
  A0252 --- A0117
  A0252 --- A0153
  A0252 --- A0173
  A0258 --- A0168
  A0258 --- A0212
  A0258 -.ersetzt.-> A0249
  A0267 --- A0098
  A0267 --- A0216
  A0267 --- A0251
  A0267 --- A0256
  A0267 --- A0257
  A0267 --- A0268
  A0268 --- A0097
  A0268 --- A0098
  A0268 --- A0215
  A0268 --- A0216
  A0274 --- A0203
  A0274 --- A0216
  A0274 --- A0251
  A0274 --- A0267
  A0292 --- A0168
  A0292 --- A0198
  A0292 --- A0237
  A0292 --- A0159
  A0292 --- A0261
  A0293 --- A0097
  A0293 --- A0098
  A0293 --- A0099
  A0293 --- A0202
  A0293 --- A0206
  A0293 --- A0215
  A0293 --- A0251
  A0293 --- A0271
  A0293 --- A0274
  A0293 --- A0280
  A0293 -.ersetzt.-> A0107
  A0293 -.ersetzt.-> A0216
  A0293 -.ersetzt.-> A0268
  A0306 --- A0173
  A0306 --- A0203
  A0306 --- A0206
  A0306 --- A0251
  A0306 --- A0267
  A0306 --- A0274
  A0306 --- A0292
  A0306 --- A0293
  A0307 --- A0049
  A0307 --- A0135
  A0307 --- A0145
  A0307 --- A0155
  A0307 --- A0208
  A0307 --- A0251
  A0307 --- A0306
  A0313 --- A0097
  A0313 --- A0202
  A0313 --- A0206
  A0313 --- A0216
  A0313 --- A0254
  A0313 --- A0280
  A0313 --- A0293
  A0313 --- A0306
  A0320 --- A0090
  A0320 --- A0132
  A0320 --- A0183
  A0320 --- A0188
  A0320 --- A0273
  A0320 --- A0318
  A0320 -.ersetzt.-> A0200
  A0326 --- A0163
  A0326 --- A0168
  A0326 --- A0218
  A0326 --- A0278
  A0326 --- A0310
  A0326 --- A0311
  A0326 -.ersetzt.-> A0168
  A0328 --- A0021
  A0328 --- A0188
  A0328 --- A0191
  A0328 --- A0201
  A0328 --- A0202
  A0328 --- A0220
  A0328 --- A0273
  A0328 --- A0320
  A0328 --- A0331
  A0332 --- A0065
  A0332 --- A0204
  A0332 --- A0294
  A0333 --- A0203
  A0333 --- A0206
  A0333 --- A0267
  A0333 --- A0274
  A0333 --- A0297
  A0333 --- A0329
  A0334 --- A0049
  A0334 --- A0120
  A0334 --- A0145
  A0334 --- A0265
  A0334 --- A0306
  A0334 --- A0307
  A0348 --- A0128
  A0348 --- A0149
  A0348 --- A0166
  A0348 --- A0184
  A0348 --- A0253
  A0348 --- A0290
  A0348 --- A0337
  A0350 --- A0168
  A0350 --- A0292
  A0350 --- A0294
  A0350 --- A0315
  A0354 --- A0128
  A0354 --- A0149
  A0354 --- A0337
  A0354 --- A0341
  A0354 --- A0346
  A0354 --- A0348
  A0354 --- A0353
  A0366 --- A0145
  A0366 --- A0082
  A0366 --- A0153
  A0367 --- A0130
  A0367 --- A0306
  A0367 --- A0314
  A0367 --- A0365
  A0373 --- A0169
  A0373 --- A0174
  A0373 --- A0307
  A0373 --- A0316
  A0373 --- A0334
  A0377 --- A0247
  A0377 --- A0273
  A0377 --- A0283
  A0378 --- A0165
  A0378 --- A0251
  A0378 --- A0307
  A0378 --- A0334
  A0382 --- A0217
  A0382 --- A0239
  A0382 --- A0248
  A0382 --- A0366
  A0382 -.ersetzt.-> A0239
  A0386 --- A0217
  A0386 --- A0239
  A0386 --- A0248
  A0386 --- A0382
  A0386 -.ersetzt.-> A0382
  A0388 --- A0307
  A0388 --- A0334
  A0388 --- A0135
  A0404 --- A0307
  A0404 --- A0334
  A0404 --- A0388
  A0405 --- A0382
  A0406 --- A0247
  A0406 --- A0377
  A0406 --- A0273
  A0406 --- A0283
  A0406 -.ersetzt.-> A0377
  A0409 --- A0306
  A0409 --- A0307
  A0409 --- A0334
  A0409 --- A0363
  A0409 --- A0145
  A0410 --- A0307
  A0410 --- A0254
  A0410 --- A0145
  A0410 --- A0334
  A0425 --- A0130
  A0425 --- A0365
  A0425 --- A0367
  A0425 --- A0080
  A0436 --- A0388
  A0436 --- A0404
  A0436 --- A0307
  A0436 --- A0334
  A0448 --- A0133
  A0448 --- A0153
  A0448 -.ersetzt.-> A0154
  A0449 --- A0153
  A0454 --- A0082
  A0454 --- A0145
  A0454 --- A0273
  A0454 --- A0334
  A0454 --- A0373
  A0454 --- A0406
  A0454 -.ersetzt.-> A0233
  A0457 --- A0082
  A0457 --- A0145
  A0457 --- A0273
  A0457 --- A0334
  A0457 --- A0373
  A0457 --- A0399
  A0457 --- A0406
  A0457 -.ersetzt.-> A0454
  A0459 --- A0131
  A0459 --- A0153
  A0459 --- A0366
  A0459 --- A0457
  A0461 --- A0131
  A0461 --- A0153
  A0461 --- A0366
  A0461 --- A0457
  A0461 -.ersetzt.-> A0459
  A0462 --- A0307
  A0462 --- A0145
  A0462 --- A0334
  A0462 -.ersetzt.-> A0410
  A0467 --- A0077
  A0467 --- A0282
  A0467 --- A0061
  A0467 --- A0243
  A0467 -.ersetzt.-> A0093
  A0468 --- A0153
  A0468 --- A0306
  A0468 --- A0373
  A0468 --- A0442
  A0468 --- A0454
  A0469 --- A0442
  A0469 --- A0468
  A0470 --- A0252
  A0470 --- A0306
  A0470 --- A0274
  A0470 --- A0468
  A0470 --- A0454
  A0471 --- A0377
  A0471 --- A0406
  A0471 --- A0454
  A0471 -.ersetzt.-> A0247
  A0472 --- A0454
  A0472 --- A0468
  A0472 --- A0470
  A0473 --- A0373
  A0473 --- A0174
  A0474 --- A0144
  A0474 --- A0135
  A0477 --- A0274
  A0477 --- A0292
  A0477 --- A0306
  A0477 --- A0373
  A0477 --- A0404
  A0477 --- A0443
  A0477 --- A0472
  A0477 -.ersetzt.-> A0274
  A0483 --- A0234
  A0483 --- A0306
  A0483 --- A0480
  A0502 --- A0297
  A0502 --- A0333
  A0502 --- A0417
  A0502 --- A0419
  A0503 --- A0212
  A0503 --- A0326
  A0503 --- A0501
  A0504 --- A0221
  A0504 --- A0373
  A0504 --- A0477
  A0504 --- A0473
  A0505 --- A0116
  A0505 --- A0388
  A0505 --- A0404
  A0505 --- A0477
  A0506 --- A0176
  A0506 --- A0034
  A0506 --- A0293
  A0506 --- A0306
  A0506 --- A0334
  A0506 --- A0474
  style A0022 stroke-dasharray: 4 4
  style A0028 stroke-dasharray: 4 4
  style A0062 stroke-dasharray: 4 4
  style A0276 stroke-dasharray: 4 4
  style A0197 stroke-dasharray: 4 4
```

Rauten mit gestricheltem Rand sind offene Fragen.
