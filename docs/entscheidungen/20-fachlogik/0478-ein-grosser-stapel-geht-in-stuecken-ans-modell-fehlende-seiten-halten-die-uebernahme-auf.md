---
id: 0478
titel: Ein Stapel über 60 Blätter geht in Stücken an das Modell, die Naht im nächsten Stück; eine fehlende Seite hält jede Übernahme ohne Klick auf; ein Objekt mit einer Einheit heißt direkt zugeordnet; ein Grundsteuerbescheid an den Vermieter geht zum Haus mit derselben Hausnummer; „Objekt anlegen“ fragt nach der letzten Abrechnung
status: entschieden
datum: 2026-11-09
bereich: fachlogik
betrifft:
  - lib/beleg/zusammenfuegen.ts
  - lib/server/zusammenfuegen.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/server/belegentwurf.ts
  - lib/belegvorbelegung.ts
  - lib/server/stapel-zuordnen.ts
  - components/objekt-aus-unterlagen.tsx
  - components/pruefbildschirm.tsx
  - components/dokument-dateien.tsx
  - app/(anwendung)/objekte/[id]/page.tsx
  - app/texte/objekt-anlegen.ts
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
grundlage: []
verwandt: [0278, 0306, 0315, 0352, 0362, 0389, 0417, 0446, 0481]
ersetzt:
geprueft: entfaellt
---

## Kontext

Issues #1608 und #1610, dazu #1588. Am 2026-11-09 hat Lasse unter „Objekt
anlegen“ einen ganzen Ordner in einem Stapel hochgeladen, 126 Blätter, und
danach die Rechnungen geprüft. Vier Befunde am Server:

1. **Das Modell wurde nie gefragt.** Über 60 Blättern galt nach ADR 0278,
   Entscheidung 6 (in ADR 0362 übernommen), der Vorschlag der Regeln. Die
   Regeln verbinden nur über „Seite n von m“, Kennung, Gliederung,
   Satzabbruch und Briefschluss. Eine dreiseitige Messdienstrechnung, eine
   dreiseitige Stromrechnung und zwei vierseitige Hausgeldabrechnungen
   zerfielen in Einzelseiten; 38 Folgeseiten standen als eigene Dokumente da,
   viele ohne Objekt. Unter „Objekt anlegen“ ist der ganze Upload eine
   Station, ein gewöhnlicher Ordner liegt damit über der Grenze.
2. **Fehlende Seiten hielten nichts auf.** `uebernimmRechnungOhneKarte`
   prüfte das Zusammenfügen nur bei Dokumenten ohne Station. Seit dem
   2026-11-09 (ADR 0481, Folgen) übernimmt der Stapel aus „Objekt anlegen“
   klar Gelesenes ohne Klick; ein Grundsteuerbescheid „Seite 1 von 8“ wäre
   ohne Blick übernommen worden.
3. **Eine Wohnung, kein Schlüssel.** Die Vorbelegung setzte nie einen
   Schlüssel, auch nicht, wenn das Objekt nur eine Einheit hat.
4. **Grundsteuer ohne Haus.** Die Stadt nennt das Grundstück eines
   Reihenhauses mit der Hausnummer ohne Unternummer („18“ statt „18/1“) und
   einer Wohnung dazu. Die Erkennung fand `keines`.

Und an der Seite „Objekt anlegen“: kein Schritt für die letzte
Betriebskostenabrechnung (Notiz 23), ein Satz mit dem Beispiel „Heizungsart“
(Notiz 14), das Blatt eines Vertrags in der Zusammenfassung nicht zu öffnen
(Notiz 11), nach dem Zuordnen kein Weg zur Prüfung der Rechnungen (Notiz 25),
und unter der Ablagefläche zwei Dokumentarten, die nicht gelesen werden
(#1588).

Lasse hat am 2026-11-09 entschieden: Stücke von 60, das Modell entscheidet
auch an den Nahtstellen („ja“); fehlende Seiten immer in die Prüfung („ja“);
bei einer Wohnung von selbst direkt („ja“); „der grundsteuerbescheid kommt
drauf an wer addressiert ist“; ein eigener, überspringbarer Schritt „Letzte
Betriebskostenabrechnung“ („ja“); die übrigen Punkte der Seite mit der
Bündelung.

## Entscheidung

**1. Über 60 Blättern in Stücken.** Passt ein Stapel nicht in einen Aufruf
(mehr als 60 Blätter oder mehr als 200 000 Zeichen), geht er der Reihe nach
in Stücken an das Modell, jedes unter beiden Grenzen. Ein Stück wird so groß,
wie es passt. Die Grenzen selbst bleiben.

**2. Die Naht im nächsten Stück.** Jedes Dokument, das ein Blatt unter den
letzten fünf eines Stücks hat, geht ganz ins nächste Stück mit und wird dort
mit den Blättern danach noch einmal zugeordnet. Höchstens 20 Blätter gehen
so mit; ein Dokument, das darüber hinausginge, gilt, wie das Stück es
zugeordnet hat. So sieht das Modell jede Naht mit Blättern beider Seiten,
und jedes Blatt bekommt sein Dokument von genau einem Stück.

**3. Antwortet das Modell für ein Stück nicht brauchbar,** gilt dort der
Vorschlag der Regeln, beschränkt auf das Stück. Hat wenigstens ein Stück
eine Antwort des Modells, ist die Quelle `modell`; danach gelten die harten
Grenzen am Ganzen wie bisher. Der Vermerk `stapel.zusammengefuegt` nennt je
Stück die Zahl der Blätter, die Quelle und den Grund.

**4. Eine fehlende Seite hält jede Übernahme ohne Klick auf,** gleich in
welcher Station. Maßgeblich ist derselbe Hinweis, den der Vermieter am
Dokument sieht (`fehlendeSeiteZu`, ADR 0446). Hat er die Lücke weggeklickt,
hält sie nicht mehr auf. Die Absage nennt `seiten_fehlen`.

**5. Ein Objekt mit genau einer Einheit:** die Vorbelegung jeder Position ohne
Schlüssel ist `direktzuordnung` auf diese Einheit. Eine Position, die schon
einen Schlüssel trägt (etwa `nicht_umlagefaehig` laut Blatt), bleibt.

**6. Der Grundsteuerbescheid nach dem Adressaten**, im Stapel aus „Objekt
anlegen“. Findet die Regel aus ADR 0352 kein Objekt, ist das Dokument ein
Bescheid oder eine Rechnung, die Grundsteuer nennt, und ist der Empfänger
der Vermieter (Profildaten, oder ein bekannter Name mit der Rolle „bin ich“
oder „vertrete ich“, ADR 0389), wird noch einmal erkannt, mit offener
Unternummer: „18/1“ gilt als „18“. Passt dann genau ein Objekt `sicher`,
gehört er dorthin. Sonst bleibt er ohne Objekt.

**7. „Objekt anlegen“ fragt nach der letzten Abrechnung.** Sind alle
Verträge des Stapels entschieden und ist ein Objekt angelegt, steht ein
eigener Schritt „Letzte Betriebskostenabrechnung“ mit eigener Ablagefläche
(Station `betriebskostenabrechnung`). „Überspringen“ lässt ihn fallen. Mit
Datei geht es in die Prüfung der Einrichtung
(`/einrichtung/upload/abrechnung/pruefen`) mit Rückziel „Objekt anlegen“;
„Weiter“ führt von dort zurück (Speichern mit Rückziel, `useNachSpeichern`).

**8. Und die Seite sonst:** nach dem Anlegen kein Beispiel im Satz; in der
Zusammenfassung eines Vertrags „Dokument ansehen“ ohne „Ändern“, und die
Vorschaubilder unter „Dateien dieses Dokuments“ öffnen die Seite groß;
„Rechnungen prüfen“ führt in die Sammelprüfung
(`/belege/pruefen?von=objekt-neu&alle=1`), sobald jeder Vertrag entschieden
ist und Dokumente mit Kosten aus dem Stapel zu prüfen sind, und ebenso über
der Ablagefläche, wenn „Objekt anlegen“ mit offenen Rechnungen im Konto
geöffnet wird; unter
der Ablagefläche nur, was gelesen wird. Die Sätze stehen in
`app/texte/objekt-anlegen.ts`.

## Begründung

Zu 1 und 2 (Lasse): Die Signale, die über die Regeln hinausgehen
(fortlaufende Dateinummer, dieselben Mieter, derselbe Vordruck), wertet nur
das Modell. Ohne Modell zerfällt jedes mehrseitige Dokument ohne
Seitenangabe. Eine einzige größere Grenze wäre der falsche Hebel: sie
verschiebt nur, ab wann der Ordner zerfällt, und die Zeichengrenze schützt
die Antwortzeit. Die Naht im nächsten Stück statt einer Überlappung beider
Stücke: so gibt es nie zwei Antworten für dasselbe Blatt, die sich
widersprechen und gegeneinander abgewogen werden müssten.

Zu 4 (Lasse): Ein Dokument mit fehlender Seite kann einen Betrag oder einen
Zeitraum auf der fehlenden Seite tragen. Wer es ohne Blick übernimmt,
übernimmt vielleicht eine halbe Rechnung. Die Prüfung am Hinweis des
Dokuments und nicht an `seiten_erwartet`: eine PDF mit acht Seiten ist eine
Datei, und an der Zahl der Dateien gemessen fehlten ihr sieben.

Zu 5 (Lasse): Bei einer Einheit gibt es nichts zu verteilen. Ohne Schlüssel
hielte die Abrechnung später bei jeder dieser Rechnungen an (`kein_schluessel`).

Zu 6 (Lasse, Lesart aus dem Issue): Wer eine Unternummer offen lässt, kann
das Haus des Nachbarn treffen. Der Adressat ist die Probe dagegen: ein
Bescheid an den Vermieter, für sein Grundstück, gehört zu seinem Haus. Nur
im Stapel aus „Objekt anlegen“, weil nur dort die Zuordnung ohne Blick
geschieht und der Fall dort aufgetreten ist.

Zu 7 (Lasse): Aus der letzten Abrechnung lernt das System die Umlagepraxis.
In der Einrichtung gibt es den Schritt, unter „Objekt anlegen“ fehlte er.
Dieselbe Prüfung wie in der Einrichtung statt einer zweiten.

## Verworfene Alternativen

**Die Grenze von 60 Blättern anheben.** Verschiebt den Fall, löst ihn nicht,
und die Antwortzeit eines Aufrufs wächst mit.

**Überlappende Stücke, deren Antworten zusammengeführt werden.** Zwei
Antworten für dasselbe Blatt; wo sie sich widersprechen, müsste eine Regel
entscheiden, die es nicht gibt.

**Fehlende Seiten an `seiten_erwartet` gegen `seitenzahl` messen.** Zählt
Dateien, nicht Seiten (siehe Begründung).

**Die Unternummer für jede Rechnung offen lassen.** Ohne den Adressaten als
Probe träfe eine Rechnung für „18“ ein Haus „18/1“, auch wenn sie dem
Nachbarn gilt.

**Den Abrechnungsschritt als eigene Seite unter „Objekt anlegen“.** Dieselbe
Prüfung ein zweites Mal gebaut; die der Einrichtung trägt die Umlagepraxis
schon.

## Folgen

- `naechstesStueck`, `teileAnDerNaht` und `vorschlagImStueck` in
  `lib/beleg/zusammenfuegen.ts`, rein. `lib/server/zusammenfuegen.ts` fragt
  in einer Schleife, ein Aufruf je Stück; jeder Aufruf zählt im
  Leseverbrauch. Bei 126 Blättern sind es drei Aufrufe, je bis zu einer
  Minute.
- `uebernimmRechnungOhneKarte` ruft `fehlendeSeiteZu` vor der Vorbelegung.
- `aufDieEinzigeEinheit` in `lib/belegvorbelegung.ts`, angewendet in
  `vorbelegungFuer` (`lib/server/belegentwurf.ts`). Gilt für jede Rechnung,
  nicht nur im Stapel, und damit auch in der Rechnungsmaske.
- `istGrundsteuerbescheid`, `anDenVermieter` und `ohneUnternummer` in
  `lib/server/stapel-zuordnen.ts`.
- Keine Migration.
- Die Anzeige (Punkte 7 und 8) hat diesmal die Sitzung gebaut, die auch den
  Server gebaut hat (Lasse, Weg 1); Nico sieht sie durch.
- Die Suche nach Mietern und Einheiten und die Schalter „Alle“/„offen“ aus
  #1610 haben keine eigene Festlegung hier.
- 2026-11-12: Punkt 5 ist eingeschränkt durch ADR 0495 und ADR 0496. Was der
  Katalog nie umlagefähig führt, steht auch im Objekt mit einer Einheit auf
  `nicht_umlagefaehig`; „direkt auf die Einheit“ gilt nur noch für
  umlagefähige Kostenarten, deren Umlage nicht von einer offenen Antwort
  abhängt. Eine Position ohne Kostenart oder mit offener Rückfrage bleibt ohne
  Schlüssel.
- 2026-11-17: Punkt 4 ist eingeschränkt durch ADR 0513. Fehlen einem
  Bescheid nur die letzten Seiten, ist der Betrag klar, ergeben die gelesenen
  Zeilen ihn auf den Cent und zeigt nichts auf weitere Beträge, hält die Lücke
  keine Übernahme an; am Dokument steht statt des Hinweises ein Satz zur
  Kenntnis (`entbehrlich`, #1746).
- 2026-11-17: Hält eine fehlende Seite ein Kostendokument an, fragt die
  Anwendung „nachreichen“ oder „so übernehmen“ statt die Prüfmaske zu öffnen
  (ADR 0523). „so übernehmen“ ist das Wegklicken der Lücke; ohne Antwort hält
  Punkt 4 weiter an.

## Offene Punkte

- 2026-11-09: Der Grundsteuerbescheid außerhalb des Stapels (hochgeladen
  über die Rechnungsseite) wird weiter nur nach ADR 0352 erkannt.
- 2026-11-09: Ein Druckvermerk wie „Blatt 00005 von 00008“ wird als
  Seitenangabe gelesen (#1608, S-B2) und hält mit Punkt 4 eine Übernahme
  auf, auch wenn nichts fehlt.
