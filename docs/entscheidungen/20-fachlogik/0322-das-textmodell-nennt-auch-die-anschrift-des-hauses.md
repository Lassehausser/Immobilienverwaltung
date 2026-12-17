---
id: 0322
titel: Das Textmodell aus ADR 0321 nennt auch die Anschrift des Hauses, um das es im Dokument geht, nie die des Absenders oder Empfängers; liest der Fragebogen selbst eine, gilt der Fragebogen
status: entschieden
datum: 2026-10-07
bereich: fachlogik
betrifft:
  - lib/beleg/verarbeitung.ts
  - lib/server/modell.ts
  - lib/server/belege.ts
  - lib/anschrift.ts
grundlage: []
verwandt: [0228, 0294, 0321]
ersetzt:
geprueft: entfaellt
---

## Kontext

Die Liste der Belege soll bei einem Dokument zu einem fremden Haus dessen
Anschrift zeigen (#794). Der Fragebogen der Rechnung fragt keine Anschrift
des Objekts ab; heute nimmt `genannteObjektanschrift` (`lib/anschrift.ts`)
sie deshalb nur aus beschrifteten Stellen („Verbrauchsstelle:“,
„Liegenschaft:“, „Objekt:“) und lässt sie sonst leer, damit nie die
Anschrift des Absenders oder Empfängers dasteht. Lasse am 2026-10-07: das
Textmodell aus ADR 0321 soll diese Antwort übernehmen.

Gemessen am selben Tag, mit demselben Aufruf wie in ADR 0321 und einer
Anweisung, die die Anschrift von Absender und Empfänger ausdrücklich
ausschließt: in allen 41 Dokumenten (17 aus den Testläufen, 24 eigene
Abrechnungen aus Objego) nannte das Textmodell das Haus, um das es geht, aus
„Verbrauchsstelle:“, „Liegenschaft:“, „Objekt 1:“, „Abrechnungseinheit:“
oder dem Feld „Adresse“ einer Abrechnung. Nie die des Absenders, nie die, an
die der Brief ging, auch nicht bei Rechnungen an den Vermieter. Unvollständig
war sie, wo das Blatt sie unvollständig nennt (Bescheide ohne
Postleitzahl), und verlesen nur auf einem handschriftlichen Mietvertrag.

## Entscheidung

Das Textmodell aus ADR 0321 antwortet zusätzlich mit der Anschrift des
Hauses, um das es im Dokument geht: Straße, Hausnummer, Postleitzahl, Ort und
die Stelle, an der sie steht, oder nichts, wenn keine dasteht. Ausdrücklich
nie die Anschrift des Absenders und nie die, an die der Brief geht, außer das
Blatt sagt, dass es um genau dieses Haus geht.

Liest der Fragebogen einer Art selbst eine Anschrift des Objekts (eigene
Abrechnung, Mietvertrag, Messdienstabrechnung, Mietanpassung), gilt der
Fragebogen. Die Anschrift des Textmodells füllt nur die Lücke: bei
Rechnungen, Bescheiden und jeder Art ohne eigenes Feld.

Verglichen wird sie wie jede andere Anschrift nach ADR 0228.

## Begründung

Derselbe Aufruf liest ohnehin den ganzen Text; die Frage, um welches Haus es
geht, kostet darin keinen weiteren Aufruf. Ein Modell, das den ganzen Brief
liest, unterscheidet das Haus von Absender und Empfänger besser als eine
Liste von Beschriftungen, die nur greift, wo eine Beschriftung steht.

Der Fragebogen geht vor, weil seine Anschrift verankert ist: sie trägt die
Sicherheit jedes Wortes und ihre Stelle auf dem Blatt (ADR 0042). Das
Textmodell liest den Text ohne diese Sicherheit, und auf dem
handschriftlichen Vertrag lag es daneben, wo der Fragebogen richtig lag.

## Verworfene Alternativen

- **Ein Feld „Anschrift des Objekts“ im Fragebogen der Rechnung.** Eine
  Änderung an einem Fragebogen hat in #783 das Urteil über die Art gekippt;
  jede neue Frage dort ist ein Risiko für die übrigen. Das Textmodell fragt
  ohnehin.
- **Das Textmodell immer gewinnen lassen.** Seine Anschrift ist nicht
  verankert und auf Handschrift schwächer.
- **Bei den beschrifteten Stellen bleiben.** Greift nur, wo eine Beschriftung
  steht, und lässt die Liste bei allen anderen Dokumenten leer.

## Folgen

- Die Antwortform des Textmodells (ADR 0321) bekommt das Feld für die
  Anschrift; es steht an der Lesung neben der Art.
- `gelesene_anschrift` in `lib/server/belege.ts` (#794, Bündel A) nimmt sie,
  wo der Fragebogen keine liest.
- Fällt das Textmodell aus, bleibt es bei den beschrifteten Stellen.
- 2026-10-07, beim Bauen (Issue #794): **Welche Quelle wann gilt.**
  `genannteObjektanschrift` nimmt in dieser Reihenfolge: erstens die Felder des
  Fragebogens (`objekt_strasse` mit Hausnummer, Postleitzahl und Ort,
  `liegenschaft`), zweitens die Anschrift des Textmodells
  (`einordnung.textmodell.objekt_anschrift`), wenn sie eine Straße nennt,
  drittens die beschriftete Stelle im Text. Das Textmodell steht damit auch
  vor einer Beschriftung im Seitentext: es liest den ganzen Brief; die
  Beschriftung bleibt der Rückfall, wo es ausgefallen ist, nichts nannte oder
  die Lesung von vor dieser Entscheidung ist. Bei einem Dokument aus mehreren
  Blättern gilt die erste Anschrift in der Reihenfolge der Seiten. Die
  Anschrift kommt mit derselben Abfrage wie der Text (Spalte `einordnung` der
  je Blatt gewählten Lesung), nicht mit einer weiteren je Beleg. Sie ist die
  eine gelesene Anschrift für Liste und Öffnen der Rechnung: auch
  `objektfrageAus` erkennt nur sie, so dass eine Rechnung eines fremden Hauses,
  die an den Vermieter in seinem Haus gerichtet ist, `keines` ergibt und nie
  `sicher`. `keines` gibt es weiter nur mit gelesener Anschrift.

## Offene Punkte

- Ob die Anschrift des Textmodells auch die Wiedererkennung des Hauses
  (ADR 0294) speist, wo der Fragebogen keine liest. Nicht Teil dieser
  Entscheidung.
- 2026-10-07: Für die Liste und das Öffnen der Rechnung (`objektfrageAus`)
  speist sie die Wiedererkennung, siehe Folgen. Für andere Wege (Abrechnung,
  Vertrag, Zuordnen) bleibt es offen.
