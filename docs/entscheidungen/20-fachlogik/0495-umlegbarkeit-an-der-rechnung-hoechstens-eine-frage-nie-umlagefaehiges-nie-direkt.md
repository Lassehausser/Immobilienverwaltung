---
id: 0495
titel: Umlegbarkeit an der Rechnung — was nie umlagefähig ist, geht nie direkt auf eine Wohnung; bei „nicht umlagefähig“ gibt es keine Frage und keine Pflicht zur Kostenart; höchstens eine Frage je Zeile; eine Antwort zur Rechnung ist keine Auskunft über den Mietvertrag; eine selbst gewählte Heizungswartung gilt ohne Rückfrage als umlegbar; „Reparatur, trage ich selbst“ legt eine Rechnung mit einem Klick ab
status: entschieden
datum: 2026-11-12
bereich: fachlogik
betrifft:
  - supabase/migrations/0160_kostenposition_ohne_kostenart.sql
  - lib/belegvorbelegung.ts
  - lib/klaerung.ts
  - lib/vertragsklausel.ts
  - lib/meldungen.ts
  - lib/vertrag.ts
  - lib/server/belegentwurf.ts
  - lib/server/bestaetigen.ts
  - lib/server/umlagevereinbarung.ts
  - lib/server/abrechnung.ts
  - lib/server/finanzen.ts
  - lib/server/belege.ts
  - lib/server/pruefung.ts
  - lib/server/im-messdienst.ts
  - lib/database.types.ts
grundlage:
  - "§ 556 Abs. 1 BGB"
  - "§ 1 Abs. 2 Nr. 2 BetrKV"
  - "§ 2 Nr. 4 BetrKV"
  - "§ 2 Nr. 17 BetrKV"
verwandt: [0015, 0052, 0254, 0288, 0306, 0317, 0334, 0433, 0476, 0478, 0482, 0484, 0486, 0496]
ersetzt:
geprueft: nein
---

## Kontext

Issue #1645, aus dem Testlauf „Objekt anlegen“ vom 2026-11-10 (Notizen 19,
25, 27, 30 und 36). In der Sammelprüfung hat Lasse bei fünf von dreizehn
Rechnungen die Umlegbarkeit von Hand beantwortet, zweimal dieselbe Sache
doppelt, und dreimal die Verteilung von „direkt auf die Wohnung“ auf „nicht
umlagefähig“ gestellt.

Fünf Ursachen, alle am Server:

1. **Zwei Fragen, die nichts voneinander wissen.** Die Rückfrage aus dem
   Katalog (ADR 0317, bei `klaerung_erforderlich`) und die Vertragsfrage
   (ADR 0482, bei § 2 Nr. 17 BetrKV) stehen unabhängig an derselben Zeile,
   auch wenn die Zeile schon „nicht umlagefähig“ trägt (Rohrreinigung,
   Notiz 30).
2. **Selbst gewählt, trotzdem gefragt.** Die Rückfrage hängt an der
   Kostenart, nicht daran, wer sie gewählt hat (Kesselwartung, Notiz 27).
3. **Kostenart Pflicht auch bei „nicht umlagefähig“.** Eine Position ohne
   Kostenart ist beim Bestätigen ein Mangel (Elektrikerrechnung, Notiz 25).
4. **Eine Antwort zur Rechnung wird zur Auskunft über fünf Mietverträge.**
   „Nicht umlegen“ an der Rohrreinigung ging je Mietverhältnis nach
   `mietverhaeltnis_kostenart` mit `quelle = 'vermieter'`. Gemeint war:
   diese Rechnung ist eine Reparatur.
5. **Direkt auf die Wohnung, obwohl nie umlagefähig.** Die Wohnung aus der
   Rechnung (ADR 0475) und die eine Einheit (ADR 0478, Punkt 5) setzen
   `direktzuordnung`, ohne den Katalog zu fragen (Zimmerei, Duscharmatur,
   Elektronikversicherung, Elektrikerrechnung).

Dazu fehlt ein schneller Weg für eine Rechnung, die der Vermieter ohnehin
selbst trägt (Notiz 36).

**Von Lasse entschieden** (2026-11-10, im Issue; 2026-11-11 am Testfall der
Duscharmatur):

- Nie Umlagefähiges geht nie direkt auf eine Wohnung, auch nicht im Haus mit
  einer Wohnung (Testfall Zimmerei: „ja“).
- Steht schon „nicht umlagefähig“ da, gibt es keine Rückfrage und keine
  Vertragsfrage; „nicht umlegen“ an einer Rechnung wird nicht als Auskunft
  über die Mietverträge gespeichert (Testfall Rohrreinigung, bestätigt).
- Frage 5: Eine selbst gewählte Wartung gilt ohne Rückfrage als umlegbar; ein
  Vorschlag des Systems wird weiter gefragt („ja“).
- Frage 6: Bei „nicht umlagefähig“ ist die Kostenart freiwillig („ja“). Nie
  pauschal „Instandhaltung“ vorbelegen: nicht alles Nicht-Umlagefähige ist
  Instandhaltung. Vorbelegt wird nur, was Dokument, Wortliste oder Modell
  hergeben.
- Notiz 25: Der Kasten heißt „Darf die Rechnung auf den Mieter umgelegt
  werden?“ statt „Rückfrage“.
- Testfall Duscharmatur (2026-11-11): eine Position Instandhaltung über
  383,24 €, nicht umlagefähig, keine Frage, nicht „direkt auf 1. Geschoss
  mitte“.
- Der Knopf „Reparatur, trage ich selbst“ (Notiz 36) steht in der Wirkung der
  Einreichung vom 2026-11-11; dort ist er beschlossen, die Einzelheiten nicht.

Alles Weitere unten ist **von Claude beim Bau festgelegt** und so
gekennzeichnet.

Recherchiert, nicht anwaltlich geprüft: Instandsetzung ist nach § 1 Abs. 2
Nr. 2 BetrKV keine Betriebskostenposition; umlagefähig an der Heizung ist die
Wartung (§ 2 Nr. 4 BetrKV), nicht die Reparatur; sonstige Betriebskosten
(§ 2 Nr. 17 BetrKV) nur, wenn der Mietvertrag sie nennt (§ 556 Abs. 1 BGB).
Quellen in `docs/fachwissen/umlage.md` und
`docs/fachwissen/rohrreinigung-und-ersatzteile.md`.

## Entscheidung

**1. Was der Katalog nie umlagefähig führt, geht nie direkt auf eine
Wohnung.** (Lasse) An jeder Position der Vorbelegung einer Rechnung, deren
Kostenart `umlagefaehigkeit: 'nein'` trägt und die noch keinen Schlüssel hat,
steht der Standardschlüssel der Kostenart (heute bei allen
`nicht_umlagefaehig`), bevor die Wohnung aus der Rechnung (ADR 0475) oder die
eine Einheit (ADR 0478, Punkt 5) gesucht wird. Eine Wohnung wird ihr nicht
gesetzt. *Von Claude:* Die Regel steht an einer Stelle der Vorbelegung, vor
dem Zusammenfassen; damit gilt sie für die Rechnungsmaske, die Übernahme ohne
Klick (dieselbe Vorbelegung) und die zusammengefasste Position (sie trägt den
Schlüssel ihrer Zeilen). Das Bestätigen nimmt weiter jeden Schlüssel an: wer
eine Instandhaltung selbst direkt zuordnet, wird in der Abrechnung angehalten
(`nicht_umlagefaehig_verteilt`, ADR 0288).

**2. Bei „nicht umlagefähig“ keine Frage.** (Lasse) Trägt eine Position den
Schlüssel `nicht_umlagefaehig`, gleich ob vom Blatt, von einer Regel wie der
Rohrreinigung (ADR 0476) oder vom Vermieter, stellt der Server weder die
Rückfrage noch die Vertragsfrage. *Von Claude:*

- Die Rückfrage gilt dann als „nicht umlagefähig“ beantwortet. Die
  Vorbelegung trägt die Antwort; fehlt sie beim Bestätigen, setzt der Server
  sie selbst, ohne Mangel. Ein ausdrücklicher Widerspruch („umlagefähig“
  neben `nicht_umlagefaehig`) bleibt ein Mangel (ADR 0317, Punkt 4).
- An einer solchen Position steht keine Vertragslage (ADR 0482): kein
  Vorschlag, keine Frage. Das gilt für den Schlüssel `nicht_umlagefaehig`
  ebenso wie für die Antwort „nicht umlagefähig“ auf die Rückfrage.

**3. Höchstens eine Frage je Zeile, die Art der Leistung zuerst.** (Lasse,
Richtung im Issue) *Von Claude, wie es gilt:*

- Die Vorbelegung trägt die Vertragslage mit ihrer Frage an jeder Position,
  deren Vertrag unbekannt ist, außer an einer Position mit
  `nicht_umlagefaehig` (Punkt 2) und im Objekt mit einer Einheit
  (ADR 0496, Punkt 4). Sie steht auch bei offener Rückfrage schon da, damit
  die Frage nach der Antwort „umlagefähig“ an der Zeile bereitsteht.
- Gestellt, also gezeigt und angenommen, ist die Vertragsfrage erst, wenn
  der Schlüssel nicht `nicht_umlagefaehig` ist und, bei einer Kostenart mit
  Rückfrage, die Rückfrage mit „umlagefähig“ beantwortet ist. Das sagt die
  Frage selbst (`frage.nach_rueckfrage`: die Kostenart hat eine Rückfrage).
  Die Bedingung steht einmal, rein, in `lib/vertragsklausel.ts`
  (`vertragsfrageGestellt`); die Oberfläche zeigt nach ihr, der Server nimmt
  nach ihr an. So stehen nie zwei Fragen zugleich an einer Zeile.
- Ein bekannter Vertrag belegt vor wie bisher (ADR 0482, unverändert).

**4. Eine Antwort zur Rechnung ist keine Auskunft über den Mietvertrag.**
(Lasse) Eine Antwort an der Position bleibt an der Position. Nach
`mietverhaeltnis_kostenart` geht nur eine Antwort auf die Vertragsfrage, und
nur, wenn sie nach Punkt 3 gestellt ist. *Von Claude:* Das erzwingt der
Server, nicht die Oberfläche:

- Die Antwort auf die Vertragsfrage nimmt der Server an der Rechnung an
  (`POST /api/belege/[id]/vertragsfrage`), mit dem Stand der Position, wie
  ihn die Maske zeigt. Er rechnet die Vertragslage selbst nach, am Haus wie
  am Entwurf (das der Maske, sonst das am Beleg) und mit den
  Mietverhältnissen von heute, und schreibt nur, wenn die
  Frage nach Punkt 3 gestellt ist, und nur an die Mietverhältnisse, deren
  Vertrag unbekannt ist. Sonst sagt er ab (`vertragsfrage_nicht_gestellt`).
  Zurück kommt der Ausgang für die Position.
- Der bisherige Weg über das Mietverhältnis
  (`POST /api/mietverhaeltnisse/[id]/umlage`) bleibt offen, bis die Anzeige
  auf die Route an der Rechnung umgestellt ist (Koordination, 2026-11-12):
  sonst bekäme bis dahin eine berechtigte Antwort eine Absage. Bis dahin
  zeigt der heutige Kasten die Frage ohne die Bedingung aus Punkt 3, an
  einer Kostenart mit Rückfrage also neben ihr, und seine Antwort kann über
  diesen Weg für alle unbekannten Mietverhältnisse gespeichert werden. Punkt 4
  ist damit erst erfüllt, wenn die Anzeige umgestellt ist. Eine Frage zu viel
  ist besser als eine Umlage ohne Frage. Bei unbekannter Vereinbarung ruft
  diesen Weg nur die Rechnung (ADR 0482); die Abrechnung fragt dort nur bei
  `einzeln` und `keine` (ADR 0433), andere Seiten rufen ihn nicht.

**5. Eine selbst gewählte Wartung der Heizungsanlage gilt ohne Rückfrage als
umlegbar.** (Lasse, Frage 5) *Von Claude:*

- Nur `heizung_wartung`. Dort heißt die Rückfrage „Wartung oder Reparatur“,
  und wer „Wartung“ wählt, hat sie beantwortet. Bei `wartung_unbestimmt`
  fragt sie nach dem Gewerk, bei den übrigen Kostenarten mit Rückfrage nach
  etwas, das die Wahl der Kostenart nicht sagt.
- Woher die Kostenart kommt, stellt der Server selbst fest, ohne Angabe im
  Rumpf und ohne Spalte: er rechnet die Kostenarten nach, die seine
  Vorbelegung aus den abgelegten Lesungen des Belegs vorschlägt, über alle
  Lesungen, an jeder Position, unter den Kandidaten einer Zeile und in jedem
  Text, den die Wortliste deutet. Ist `heizung_wartung` nicht darunter, ist
  sie selbst gewählt. Dann gilt die Rückfrage an jeder Position dieser
  Kostenart als „umlagefähig“ beantwortet; der Server setzt die Antwort beim
  Bestätigen und beim Neuübernehmen gleich. Schlägt eine Lesung sie irgendwo
  vor, wird an jeder solchen Position gefragt. Ohne Lesung schlägt der Server
  nichts vor. Im Zweifel wird gefragt: ist die jüngste Lesung fehlgeschlagen
  oder ohne Vorschlag, ist eine keine Rechnung, oder antwortet die Datenbank
  nicht, ist nichts selbst gewählt.
- Die Oberfläche erfährt es am Entwurf (`rueckfrage_erlassen`, die
  Kostenarten, deren Rückfrage an diesem Beleg entfällt).

**6. Bei „nicht umlagefähig“ ist die Kostenart freiwillig.** (Lasse, Frage 6)
Eine Position mit dem Schlüssel `nicht_umlagefaehig` darf ohne Kostenart
bestätigt werden. Vorbelegt wird keine Kostenart, die nicht aus Dokument,
Wortliste oder Modell kommt; nie pauschal Instandhaltung. *Von Claude:*

- `kostenposition.kostenart_id` darf leer sein, aber nur neben dem Schlüssel
  `nicht_umlagefaehig` (Bedingung in der Datenbank, Migration 0160, auch
  gegen einen leeren Schlüssel). So kann die Datenbank nie etwas ohne
  Kostenart umlegen. Die Zugriffsregel an `kostenposition` prüft die
  Kostenart nur, wo eine steht.
- Eine Position ohne Kostenart trägt keine Antwort auf eine Rückfrage, und
  die Vorbelegung setzt ihr keine Wohnung aus der Rechnung.
- Die Finanzen und die Abrechnung zeigen solche Positionen als eigene Zeile
  „Ohne Kostenart“ bei den nicht umlagefähigen Kosten; gerechnet wird nichts
  anders. Die Übernahme ohne Klick übernimmt eine Rechnung ohne Kostenart
  weiter nicht; sie bleibt zu prüfen.

**7. „Reparatur, trage ich selbst“.** (Wirkung vom 2026-11-11) *Von Claude:*
Eine Handlung des Servers an der Rechnung
(`POST /api/belege/[id]/selbst-tragen`), nur an einer gewöhnlichen Rechnung
(geltende Art `rechnung`). An einer Hausgeld- oder Messdienstabrechnung,
einem Bescheid oder einer anderen Art sagt der Server ab
(`selbst_tragen_nur_rechnung`). Sie nimmt den Rumpf des Bestätigens, wie die
Maske ihn zeigt, und bestätigt die Rechnung mit **einer** Position:

- Betrag: die Summe der Positionen, in ganzen Cent addiert.
- Kostenart Instandhaltung, Schlüssel `nicht_umlagefaehig`, keine Einheit,
  keine Frage. Instandhaltung steht dort nur, weil die Handlung sie
  ausdrücklich so nennt; vorbelegt wird sie nirgends.
- Leistungszeitraum: vom frühesten Anfang bis zum spätesten Ende der
  Positionen. Trägt keine Position einen, gilt der Mangel wie beim
  Bestätigen; erfunden wird keiner.
- Lohnkosten (§ 35a EStG, ADR 0379): die Summe der Lohnkosten der
  Positionen, die welche tragen; trägt keine welche, keine. Für eine Rechnung,
  die nicht umgelegt wird, bescheinigt der Vermieter keinem Mieter etwas;
  gezählt wird trotzdem nichts weg.
- Die Einzelzeilen der Lesung bleiben in der Lesung, wie bei jeder
  zusammengefassten Position (ADR 0475). Eine Aufstellung mehrerer Rechnungen
  (ADR 0363) wird ebenso eine Position; der Kopf geht so durch, wie die Maske
  ihn schickt, und das Bestätigen prüft ihn wie immer.
- Es ist ein Bestätigen mit Blick: der Vermieter hat die Rechnung gesehen und
  die Handlung gewählt (Regel 8 bleibt unberührt).

**8. Der Kasten heißt „Darf die Rechnung auf den Mieter umgelegt werden?“.**
(Lasse) Als Eintrag `umlegbar_frage` im Katalog der Meldungen, bei den
Sätzen der Vertragslage (ADR 0334).

## Begründung

**Eine Frage ist so viel wert wie die Antwort, die noch fehlt.** Wer
„nicht umlagefähig“ wählt, hat beide Fragen beantwortet: die Rechnung trägt
er selbst, gleich was der Vertrag sagt. Eine zweite Frage danach lädt dazu
ein, eine Antwort zur Rechnung in einen Kasten zu schreiben, der etwas über
den Vertrag festhält, und genau das ist an der Rohrreinigung geschehen.

**Die Art der Leistung zuerst,** weil sie über die Rechnung entscheidet und
der Vertrag nur über die Kostenart. Eine Reparatur ist nie umlegbar, was
immer im Vertrag steht; die Vertragsfrage ist erst sinnvoll, wenn die
Leistung umlegbar ist. Deshalb erscheint sie erst nach der Antwort
„umlagefähig“ und nie neben einer offenen Rückfrage. Bereit liegt sie
trotzdem: fehlte sie, ginge eine Rechnung nach „umlagefähig“ ungefragt auf
die Mieter, weil die Abrechnung bei unbekanntem Vertrag nicht fragt
(ADR 0433).

**Der Server schreibt die Vertragsauskunft, nicht die Seite.** Ob eine
Antwort eine Vertragsauskunft ist, hängt an der Lage der Position, und die
kennt der Server. Dieselbe Bedingung an einer Stelle, für Anzeige und
Annahme, damit sie nicht an zwei Stellen verschieden stimmt. Am
Mietverhältnis weiß der Server ohne die Rechnung nicht, ob gefragt war;
deshalb die Route an der Rechnung, und der alte Weg schließt, sobald ihn
niemand mehr braucht.

**Selbst gewählt, am eigenen Vorschlag gemessen.** Eine Angabe im Rumpf
glaubte der Oberfläche, und eine Spalte müsste jede Stelle pflegen, die eine
Kostenart setzt. Der eigene Vorschlag lässt sich jederzeit aus der abgelegten
Lesung nachrechnen. Die Messung am ganzen Beleg statt je Zeile ist gröber,
aber sie irrt nur zur sicheren Seite: wo die Vorbelegung die Wartung
irgendwo vorgeschlagen hat, wird gefragt.

**Ohne Kostenart statt einer Ersatzkostenart.** Eine Kostenart „ohne
Kostenart“ im Katalog wäre eine Kostenart, die niemand gewählt hat, und sie
stünde in jeder Auswahl. Eine leere Kostenart ist die ehrliche Aussage; die
Bedingung neben dem Schlüssel hält sie dort, wo sie nichts umlegen kann. Die
Leser der Spalte sind gezählt (Durchsicht vor dem Bau): sechs Abfragen und die
Zugriffsregel brauchen einen Schutz vor dem leeren Wert, keine Rechnung
ändert sich, `lib/abrechnung/` liest die Kostenart nicht.

**Der schnelle Weg ist ein Bestätigen,** weil er dasselbe Ergebnis hat:
Kostenzeilen, die zählen. Ein eigener Speicherweg daneben wäre eine zweite
Stelle für dieselben Prüfungen.

## Verworfene Alternativen

**Die Oberfläche blendet die Kästen aus, der Server bleibt.** Behebt den
Bildschirm, nicht die gespeicherte Vertragsauskunft und nicht die Pflicht zur
Kostenart.

**Die Rückfrage bei „nicht umlagefähig“ bleibt Pflicht, die Oberfläche füllt
sie.** Eine Antwort, die niemand gegeben hat, stünde als Antwort da; der
Server setzt sie stattdessen selbst und sagt es hier.

**„Nicht umlegen“ an der Rechnung nie speichern, auch nicht auf die
Vertragsfrage.** Dann fragte jede weitere Rechnung derselben Kostenart noch
einmal, obwohl der Vermieter über den Vertrag Auskunft gegeben hat.
Gespeichert wird, was über den Vertrag gesagt ist, und nur das.

**Eine Angabe `kostenart_selbst_gewaehlt` im Rumpf.** Glaubt der Seite;
genau der teuerste Fehler wäre eine vorgeschlagene Wartung, die als selbst
gewählt ankommt.

**Je Zeile mit dem Vorschlag vergleichen.** Positionen lassen sich anlegen,
entfernen und umstellen; die Zuordnung Zeile zu Vorschlag wäre geraten.

**Eine Katalogkostenart „ohne Kostenart“.** Siehe Begründung.

**Instandhaltung als Vorbelegung, wo „nicht umlagefähig“ steht.** Verworfen
von Lasse (Frage 6).

**Der schnelle Weg setzt nur Schlüssel und Kostenart und lässt die Maske
offen.** Die Notiz 36 sagt das Gegenteil: die Rechnung soll nicht eingepflegt
werden müssen.

## Folgen

- Die Entscheidung geht als eigene Einreichung vor dem Code (Zweig
  `umlegbarkeit-adr`); der Code folgt im Zweig `umlegbarkeit`, mit
  Migration 0160 im selben Commit.
- ADR 0478, Punkt 5 ist durch diese Entscheidung und ADR 0496 eingeschränkt;
  dort fortgeschrieben.
- Die Anzeige baut Nico: der Titel aus `umlegbar_frage`, kein Kasten an einer
  Zeile mit `nicht_umlagefaehig`, die Vertragsfrage nach Punkt 3, kein
  Pflichtzeichen an der Kostenart bei `nicht_umlagefaehig`, der Knopf für
  Punkt 7, die Antwort auf die Vertragsfrage über die Route an der Rechnung.
- 2026-11-13: Der Weg über das Mietverhältnis nimmt bei unbekannter
  Vereinbarung keine Antwort mehr an. Gerufen wird er nur noch vom Hindernis
  `umlage_nicht_vereinbart` der Abrechnung, und das steht nur bei `einzeln`
  und `keine` (ADR 0433). Die Auskunft aus ADR 0482, Punkt 5, die über diesen
  Weg lief, nimmt seither die Route an der Rechnung an.

## Offene Punkte

- [x] 2026-11-12: Den Weg über das Mietverhältnis für Mietverhältnisse mit
  unbekannter Vereinbarung schließen, sobald der Kasten der Vertragsfrage die
  Route an der Rechnung ruft (Koordination, 2026-11-12). Bis dahin erzwingt der
  Server Punkt 4 nur an der neuen Route; Empfehlung: vor dem
  Testnutzer-Start umstellen.
  2026-11-13: Erledigt. Der Kasten ruft die Route an der Rechnung (#1696,
  #1697); der Weg über das Mietverhältnis sagt bei unbekannter Vereinbarung
  jetzt ab (`frage_erledigt`) und schreibt nichts (Lasse: „wenn es nicht mehr
  gebraucht wird, dann schließen wir“). Punkt 4 erzwingt damit allein der
  Server.
- 2026-11-12: Ob die übrigen Kostenarten mit Rückfrage (Hauswart,
  Rohrreinigung, sonstige Betriebskosten) eine Wahl kennen, die die Rückfrage
  beantwortet, ist nicht entschieden; heute fragt nur die selbst gewählte
  Heizungswartung nicht.
- 2026-11-12: Ein vor dieser Entscheidung gespeicherter Entwurf kann eine
  nie umlagefähige Position mit `direktzuordnung` tragen; er wird nicht
  umgeschrieben. Das Testkonto wird ohnehin geleert.
