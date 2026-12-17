---
id: 0524
titel: Feste Zeichen auf dem Blatt („Fortsetzung“, „Seite x+1 von y“, dieselbe Nummer) gehen dem Jahr und, außer der Seitenangabe, der Art vor; eine eigene Überschrift hängt nicht allein über den Vordruck; wo die Zeichen sich widersprechen, wird gefragt; beim Verbinden von Hand übernimmt ein Teil ohne Objekt das des anderen
status: entschieden
datum: 2026-11-17
bereich: fachlogik
betrifft:
  - lib/beleg/harte-zeichen.ts
  - lib/beleg/gruppierung.ts
  - lib/beleg/grenzsignale.ts
  - lib/beleg/zusammenfuegen.ts
  - lib/beleg/rueckseite.ts
  - lib/server/zusammenfuegen.ts
  - lib/server/grenzfragen.ts
  - lib/server/belege.ts
  - lib/vertrag.ts
  - lib/meldungen.ts
  - app/api/belege/[id]/grenzfrage/route.ts
grundlage: []
verwandt: [0145, 0218, 0256, 0278, 0302, 0310, 0311, 0392, 0435, 0478, 0492, 0512]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-11-16 hat Lasse 142 Fotos eines Hauses nacheinander
aufgenommen, auch zwei Mietverträge mit je acht Seiten und Rechnungen mit
Folgeblatt (Issue #1777). Nach dem Zusammenfügen lag Vertrag A in vier
Dokumenten, Vertrag B in zwei, und 17 Rechnungen und Abrechnungen des
Messdiensts waren zerrissen, fast immer ein Blatt und seine „Fortsetzung“. Eine
„Information … (Fortsetzung)“ hing vorn an der Gesamtabrechnung danach. Von
Hand verbinden ging nicht, sobald ein Teil kein Objekt hatte
(`dokumente_verschiedene_objekte`).

Die Messung am gesicherten Lauf (`messung-1777.mjs`, mit den echten Funktionen
und der gespeicherten Antwort des Modells, Schritt für Schritt gleich dem
Vermerk) hat gezeigt: **Zerrissen haben unsere Regeln, nicht das Modell.** Von
141 Übergängen waren 23 falsch, 22 zu Unrecht getrennt, einer zu Unrecht
verbunden.

- Die Texterkennung las auf Vertrag A „Seite x von 8“ als „von 3“, „von 9“,
  „von 6“. `gehoertDazu` nahm jedes andere „von“ als neuen Anfang, und eine
  doppelt gelesene „Seite 5“ schnitt die unbedingte Grenze `seite_doppelt`.
- „Fortsetzung“ oben auf dem Blatt kannte keine Regel. Die Einordnung je Blatt
  las die Fortsetzung als andere Art als ihre erste Seite, und die harte
  Grenze der Art ging dem Modell als `nie_zusammen` mit. Es hielt sich daran.
- Eine Stromrechnung über den Jahreswechsel trennte die unbedingte Grenze des
  Jahres zwischen Seite 3 (2025) und Seite 4 (2026).
- Die falsche Verbindung kam über die gleiche Fußzeile: der Messdienst druckt
  „Für die Unterlagen der Vermietung oder Verwaltung“ auf fast jedes Blatt.
- Die Rückseitenregel aus ADR 0512, seit dem Lauf auf `main`, hätte am selben
  Stapel fünfmal falsch verbunden: je die erste Seite einer „Ihre Information
  zur Abrechnung“ an die Fortsetzung der Abrechnung davor, binnen 15 Sekunden
  fotografiert. Auf `main` stand der Stapel damit bei 19 falsch getrennten und
  6 falsch verbundenen Übergängen.
- `kennungenJeArt` las auf den Rechnungen des Messdiensts das Wort nach
  „Rechnungsnummer“ („Auftragsnummer“) als Nummer.

Lasse hat am 2026-11-16 das Soll bestätigt (ein Blatt mit seiner Fortsetzung
und jedes „Seite x von y“ ist ein Dokument) und am 2026-11-17 auf die Fragen
zum Bau geantwortet.

## Entscheidung

1. **Feste Zeichen.** Zwischen zwei Blättern, die im Stapel aufeinander
   folgen, zählen als feste Zeichen dafür: „Fortsetzung“ in den ersten vier
   Zeilen des zweiten Blattes (nicht „Fortsetzung auf Seite …“); „Seite x von
   y“ und danach „Seite x+1 von y“; dieselbe Rechnungs- oder Belegnummer, nur
   mit Ziffer und nur bei verträglicher Art. Als feste Zeichen dagegen: „Seite
   1“, ein anderes „von“, eine Seitenzahl, die bei gleichem „von“ nicht
   weiterläuft, eine andere Nummer. Fest verbunden sind zwei Blätter mit einem
   Zeichen dafür und keinem dagegen.
2. **Sie gehen dem Jahr vor.** Zwischen fest verbundenen Blättern gilt die
   harte Grenze `zeitraum` nicht, und auch nicht gegen ein Blatt, das mit dem
   Jahr eines solchen Bandes rechnet.
3. **„Fortsetzung“ und dieselbe Nummer gehen auch der Art vor.** Zwischen
   Blättern, die so verbunden sind, gilt die harte Grenze `art` nicht, dem
   Modell geht sie nicht als `nie_zusammen` mit, und die Regel verbindet über
   „Fortsetzung“ (`fortsetzung`), wo sonst `andere_art` oder kein Merkmal
   stünde. „Seite x+1 von y“ allein schlägt die Art nur dort, wo die Regeln
   selbst verbunden haben, wie bisher (ADR 0218); die Regel verbindet
   „Seite x+1 von y“ vor der Art.
4. **Was ein festes Zeichen verbindet, kommt zusammen**, nach dem Modell, den
   harten Grenzen und der gleichen Rechnung (ADR 0492) und vor den Rückseiten
   (ADR 0512), wenn das verbundene Dokument gegen keine harte Grenze verstößt.
   Eine Datei, die für sich steht (eine PDF neben Fotos), bleibt für sich.
5. **Die gelesene Seitenzahl entscheidet nicht allein.** Läuft die Seitenzahl
   weiter und weicht nur das „von“ ab, oder kündigt das Dokument davor kein
   „von“ an, ist das in der Regel kein neuer Anfang; es gelten die übrigen
   Merkmale. Verbunden wird dadurch nicht von selbst: es ist ein Widerspruch,
   und an ihm wird gefragt (Punkt 8).
6. **Eine eigene Überschrift hängt nicht allein über den Vordruck.** Trägt ein
   Blatt eine Überschrift ohne „Fortsetzung“, und eine andere als das Blatt
   davor, trägt die gleiche Fußzeile weder in der Regel (`fusszeile`) noch als
   Signal (`gleiche_fusszeile`). Eine Überschrift ist eine Zeile mit Raute oben
   auf der Seite, ohne Jahr und Satzzeichen; ein Paragraph („§ 4 …“, „4. …“)
   ist keine, und ein einzelnes kurzes Wort wie das Zeichen des Absenders auch
   nicht.
7. **Ein neuer Titel nach einer Fortsetzung beginnt ein Dokument.** Trägt ein
   Blatt „Fortsetzung“ und das nächste eine eigene Überschrift, wird dort
   geschnitten, außer ein festes Zeichen verbindet sie oder die Paragraphen
   laufen weiter. Dasselbe gilt für die Rückseitenregel aus ADR 0512: ein
   solches Blatt ist keine Rückseite des Blattes davor.
8. **Die Rückfrage „Gehören diese beiden Seiten zusammen?“** mit beiden
   Seiten. Gefragt wird nur an Übergängen, die das Ergebnis trennt:
   - ein festes Zeichen spricht dafür, und doch steht etwas dagegen;
   - ein weiches Zeichen spricht dafür (Seitenzahl läuft weiter bei anderem
     „von“, Paragraphen laufen weiter, Satz läuft über die Grenze, dieselbe
     Überschrift, „Seite 2“ nach einem Blatt ohne Angabe derselben Art), und
     eines dagegen (anderes „von“, dieselbe Seitenzahl, andere Wohnung, eine
     verlesene Nummer);
   - nur dieselbe Überschrift oder „Seite 2“ nach einem Blatt ohne Angabe
     spricht dafür, nichts dagegen;
   - nur eine Nummer, die wie verlesen aussieht, spricht dagegen.

   Nie gefragt wird bei „Seite 1“, einer Anrede oben, einer anderen Nummer,
   einem anderen Objekt, zwei Schreiben verschiedenen Datums, einer Zustimmung
   neben einem Vertrag und einem anderen Jahr ohne festes Zeichen. Bis zur
   Antwort bleiben die beiden getrennt. „Ja“ verbindet sie wie von Hand
   (ADR 0302), „Nein“ lässt sie getrennt; danach steht die Frage nicht mehr da,
   und auch nicht, sobald die beiden in einem Dokument stehen.
9. **Wo die Frage liegt.** An den Köpfen beider Dokumente in
   `beleg.hinweis_antworten`, unter `zusammengehoeren|<vorderes>|<hinteres>`,
   offen als `offen`, beantwortet als `ja` oder `nein`. Keine neue Tabelle,
   keine Migration. Wie das Wegklicken einer fehlenden Seite (ADR 0446,
   Punkt 13) zählt sie nicht als Angabe des Vermieters: sie sperrte sonst
   gerade das Verbinden, nach dem sie fragt.
10. **Verbinden von Hand mit einem Teil ohne Objekt.** Hat genau eines der
    beiden Dokumente ein Objekt, kommt das andere mit allen Seiten und ihren
    Dateien dorthin, wie seit ADR 0435 ein Blatt aus dem Eingang an einen
    übernommenen Vertrag. Haben beide verschiedene, bleibt die Absage
    `dokumente_verschiedene_objekte`.
11. **Eine Nummer zählt nur mit Ziffer.** Das gilt für die Kennung der Regeln
    (`kennung`), für die harte Grenze `kennung` und für die festen Zeichen.
    Zwei Rechnungsnummern mit einem Zeichen zu viel oder zu wenig, oder mit
    einem anderen Zeichen, das nicht das letzte ist, sehen wie verlesen aus; ein
    anderes letztes Zeichen ist die nächste Nummer derselben Reihe und eine
    andere Nummer.

## Begründung

Lasse, 2026-11-17, auf die Fragen zum Bau: „ja“ zu allen Empfehlungen. Zum
Verbinden von Hand: hat genau ein Teil ein Objekt, übernimmt der andere es;
beide verschieden, die Absage bleibt. Zur Rückfrage: nur bauen, wenn die
Messung zeigt, dass nach den festen Zeichen Fälle übrig bleiben. Sie zeigt es:
an den vier Schnitten in den Verträgen und an sieben Paaren ohne festes Zeichen
trägt kein Zeichen eine sichere Entscheidung. Zum Vorgehen: nach der Messung
weiterbauen und nur anhalten, wenn die Ursache im Modellaufruf liegt. Sie liegt
in den Regeln; die Anweisung an das Modell bleibt unverändert.

**Fortsetzung, Seitenangabe und Nummer** sind Aussagen des Dokuments über sich
selbst. Die Einordnung und das gelesene Jahr eines einzelnen Blattes sind
Vermutungen über einen Ausschnitt. Dasselbe Argument trägt seit ADR 0218 die
Regeln, wo die Seitenangabe und die Kennung vor der Art stehen.

**Fragen statt raten**, weil an den Verträgen das feste Zeichen selbst
falsch gelesen ist. Eine Zahl, die dem Nachbarblatt widerspricht, darf einen
Vertrag weder trennen noch zusammensetzen. Getrennt bis zur Antwort, weil ein
zu viel getrenntes Dokument der Vermieter sieht und ein zu viel
zusammengeklebtes niemand (ADR 0058, ADR 0278, Regel 8 der Anweisung).

**Am gesicherten Lauf gemessen**, mit derselben Antwort des Modells: falsch
getrennt 22 auf 10, falsch verbunden 1 auf 0 (auf `main` 19 und 6); genau
getroffene mehrseitige Dokumente 22 auf 35 von 43. Die zehn übrigen
Übergänge tragen alle eine Frage, und keine Frage steht an einem Übergang, der
getrennt bleiben soll. Mit richtigen Antworten: 0 und 0, 43 von 43, Vertrag A
und B je ein Dokument mit acht Seiten. Die Kündigung vor Vertrag B und die
einseitigen eigenen Abrechnungen je Mieterin bleiben einzeln, ohne Frage.

### Selbst festgelegt beim Bauen

- **„Seite x+1 von y“ geht nur dem Jahr vor, nicht der Art.** Lasse hat alle
  drei Zeichen vor Art und Jahr gestellt. Der Golden Test zu ADR 0218
  („schneidet Kennung, doppelte Seite und Jahr auch dort, wo die Regeln
  verbunden haben“) erwartet aber die Grenze der Art gegen das Modell, wo
  allein eine fortlaufende Seitenangabe zwei Arten verbindet und die Regeln
  nicht verbunden haben. Er bleibt, wie er ist. Am Stapel ändert das nichts:
  alle sieben Folgeseiten, an denen die Art trennte, trugen „Fortsetzung“, und
  die Regel verbindet „Seite x+1 von y“ vor der Art. Will Lasse es anders, ist
  das eine neue Entscheidung und eine Änderung an jenem Test.
- **Dieselbe Nummer zählt nur bei verträglicher Art.** Eine Mahnung oder
  Gutschrift nennt die Nummer der Rechnung, um die es geht, und ist doch ein
  eigenes Dokument (wie ADR 0492, Punkt 8).
- **Verlesen oder die nächste Nummer.** Am Stapel trugen zwei Rechnungen
  des Messdiensts, nacheinander fotografiert, …357 und …358; ohne diese Probe
  wären an zwei getrennten Rechnungen Fragen entstanden.
- **„Seiten“ statt „Blätter“ in der Frage.** „Blatt“ ist im Nutzertext nach
  ADR 0145 nicht vorgesehen. Den Wortlaut bestätigt Nico (ADR 0334).
- **Das Signal `anderes_von` an das Modell bleibt**, auch bei fortlaufender
  Seitenzahl. Es ist ein Hinweis, kein Urteil, und `grenzsignale.test.ts`
  hält es fest. Getrennt wird daran nicht mehr in der Regel, und gefragt wird.
- **Eine Frage, die nicht geschrieben werden konnte, macht das Zusammenfügen
  nicht unvollständig.** Die Dokumente sind gelegt; der Vermerk nennt den
  Fehler unter `grenzfragen_fehler`.
- **Das Objekt zieht mit der Datei um** (`setzeObjekt`), auch beim Blatt aus
  dem Eingang an einen übernommenen Vertrag, wo bis hierher nur die Spalte
  gesetzt wurde. Pfad und Spalte sagen danach dasselbe (ADR 0263, Punkt 3).

## Verworfene Alternativen

- **Die Anweisung an das Modell ändern.** Das Modell ist an allen 19 Stellen,
  an denen es zu Unrecht getrennt hat, unserer Eingabe gefolgt. Eine andere
  Anweisung hätte gegen unsere eigenen `nie_zusammen` anschreiben müssen.
- **„Seite x von y“ hart verbinden, auch bei anderem „von“.** Am Vertrag A ist
  das „von“ fünfmal falsch gelesen; die Seitenzahl selbst zweimal
  („Seite 5“ zweimal). Eine Zahl, die schon einmal falsch ist, verbindet nicht
  von selbst.
- **Eine verlesene Nummer hart trennen.** Eine zweiseitige Rechnung des
  Messdiensts, deren Nummer auf Seite 2 mit einem Zeichen anders gelesen ist,
  hat das Modell richtig verbunden; sie ginge verloren.
- **Dieselbe Überschrift als festes Zeichen.** Sie trifft am Stapel sechs
  Übergänge, alle richtig, aber nur bei einem Messdienst gemessen. Zwei
  einseitige Abrechnungen desselben Vordrucks tragen auch dieselbe
  Überschrift. Deshalb nur als Anlass zur Frage.
- **Die Frage in einer eigenen Tabelle.** Sie gehört zu zwei Dokumenten, und
  `hinweis_antworten` trägt schon Antworten, die nichts mit Befunden der
  Lesung zu tun haben (ADR 0391, ADR 0446). Eine Tabelle hieße Migration,
  Zugriffsregel und Isolationstest für einen Schlüssel und ein Wort.
- **Vor der Antwort verbinden und bei „Nein“ trennen.** Trennen von Hand
  spaltet Blätter einzeln ab und liest sie neu (ADR 0218); ein „Nein“ wäre
  teurer als ein „Ja“.

## Folgen

- `lib/beleg/harte-zeichen.ts` (rein): `harteZeichen`, `festVerbunden`,
  `festVerbundenUeberArt`.
- `lib/beleg/gruppierung.ts`: `fortsetzungImKopf`, `ueberschrift`,
  `eigeneUeberschrift`, `gleicheUeberschrift`, `neuerTitelNachFortsetzung`;
  in `gehoertDazu` der Anschluss `fortsetzung`, die fortlaufende Seitenzahl
  ohne Schnitt, die Fußzeile nicht an einer eigenen Überschrift; `KENNUNG`
  nur mit Ziffer.
- `lib/beleg/grenzsignale.ts`: `gleiche_fusszeile` nicht an einer eigenen
  Überschrift. `GEWICHTE_FASSUNG` bleibt, die Gewichte sind dieselben.
- `lib/beleg/zusammenfuegen.ts`: `festeBaender` in `verstoesse` und
  `schneideAnHartenGrenzen`; `verbindeNachFestenZeichen`, `grenzfragen`,
  `offeneGrenzfragen`, `GRENZFRAGE`; `traegtNutzerzustand` übergeht den
  Schlüssel.
- `lib/beleg/rueckseite.ts`: `gehoertZumBlattDavor` nie nach einer
  Fortsetzung mit neuem Titel.
- `lib/server/zusammenfuegen.ts`: beide Schritte in
  `fuegeZusammenNachDemLesen`, die Fragen im Vermerk und an den Köpfen;
  `verbindeVonHand` mit dem Objekt aus Punkt 10.
- `lib/server/grenzfragen.ts` und `GET`/`POST /api/belege/[id]/grenzfrage`;
  `Beleg.grenzfragen_offen` in der Liste; `seiten_zusammen_frage` im Katalog.
- Bestehende Dokumente ändern sich nicht: ein Zusammenfügen läuft je Stapel
  einmal (ADR 0278). Die festen Zeichen und die Fragen wirken beim nächsten
  Hochladen oder nach dem Zurücksetzen des Kontos.

## Offene Punkte

- [ ] 2026-11-17: Die Anzeige der Frage mit beiden Seiten und den Knöpfen „Ja“
  und „Nein“, in „Rechnungen prüfen“ und am Vertrag. Oberfläche, Nico.
- [ ] 2026-11-17: Was das Modell mit der neuen Eingabe macht (ohne
  `nie_zusammen` an den Fortsetzungen, mit den neuen Vorschlägen der Regeln),
  ist nicht gemessen; die Messung nimmt seine gespeicherte Antwort. Beim
  nächsten Lauf mit Mehrseitern nachsehen.
- [ ] 2026-11-17: Dieselbe Überschrift ist nur am Messdienst eines Hauses
  gemessen. Kommen an anderen Vordrucken Fragen an Übergängen, die getrennt
  bleiben sollen, ist das Zeichen enger zu fassen.
