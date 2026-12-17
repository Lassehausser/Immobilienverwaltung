---
id: 0328
titel: Im Mieterschritt verschwindet kein Mietverhältnis ohne bestätigtes Entfernen, und Mietverhältnisse aus Verträgen stehen zugeklappt mit Haken
status: entschieden
datum: 2026-10-09
bereich: oberflaeche
betrifft:
  - components/mietverhaeltnisse-erfassung.tsx
  - components/leseguete.ts
  - components/objektformular.tsx
  - app/einrichtung/mietverhaeltnisse/page.tsx
  - app/(anwendung)/start/page.tsx
  - app/(anwendung)/start/frisch-laden.ts
grundlage:
verwandt: [0021, 0188, 0191, 0201, 0202, 0220, 0273, 0320, 0331]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Einrichtungslauf vom 2026-10-08 standen im Mieterschritt fünf Karten offen,
weil ihnen die Personenzahl fehlte. Nach „Weiter“ waren alle fünf
Mietverhältnisse gelöscht, darunter ein Gewerbe, ohne dass der Vermieter es
bemerkte (#933). Belegt ist: „Weiter“ schickt je Einheit die Liste, die im
Formular steht, und der Server löscht, was darin fehlt (ADR 0191). Der Knopf
„Entfernen“ nahm im Umfang der Einrichtung ein schon gespeichertes
Mietverhältnis sofort und ohne Rückfrage aus dieser Liste; in der Anwendung
fragte derselbe Baustein nach. Nach Auskunft des Vermieters hat er
„Entfernen“ in diesem Lauf nicht geklickt; einen anderen Weg, auf dem eine
Karte aus dem Formular verschwindet, kennt der Code nicht (Befund B9). Wie die
Karten verschwanden, ist nicht geklärt.

Für diesen Teil ist am 2026-10-09 PR #946 zusammengeführt worden: „Entfernen“
zeigt auch in der Einrichtung unter der Karte den Streifen „Dieses
Mietverhältnis wird entfernt, wenn Sie weitergehen.“ mit „Abbrechen“ und
„Entfernen bestätigen“; erst die Bestätigung vermerkt das Entfernen. Und
„Weiter“ speichert nichts, sobald ein gespeichertes Mietverhältnis ohne
bestätigtes Entfernen in der Liste fehlt (`fehlenOhneEntfernen`), und sagt das.

Zugleich standen Mietverhältnisse offen, die der Vermieter auf dem
Prüfbildschirm schon erledigt hatte, und er prüfte sie ein zweites Mal
(Notiz 23 des Laufs, #943). ADR 0202 hält einen Schritt auf, solange eine
Angabe nicht `klar` gelesen ist; ADR 0201 zeigt im Mieterschritt alle
Mietverhältnisse. Eine fehlende Personenzahl hielt jede Karte offen, und ein
Feld für sie stand erst da, wenn es schon eine Stufe gab (Notiz 24: „Ich kann
hier nichts machen“). Auf der Zentrale erschien die Übersicht nach dem
Ergänzen erst beim zweiten Aufruf (Notiz 28). Und der Schritt erschien auch
wegen einer unsicher gelesenen Vorauszahlung, obwohl sie dort seit ADR 0320
keine Pflicht mehr ist; mit zugeklappten Karten stünde er dann ohne
erkennbaren Grund da (Durchsicht vom 2026-10-10).

Der Projektinhaber am 2026-10-09: alle Mietverhältnisse aus Verträgen stehen
zugeklappt mit Haken, offen nur von Hand angelegte oder solche, denen eine
Pflichtangabe fehlt; eine fehlende Personenzahl erscheint im zugeklappten
Eintrag als Verweis, der die Karte öffnet und ins Feld springt; nach dem
Ergänzen auf der Zentrale erscheint sie sofort. Für Entfernen und „Weiter“:
auf #946 aufsetzen. Am 2026-10-10: die Vorauszahlung ist kein Grund mehr für
den Schritt; erscheint er aus einem anderen Grund, bleibt genau die Karte
offen, die ihn auslöst, und nennt ihn; eine fehlende Vorauszahlung steht wie
die Personenzahl als Verweis im zugeklappten Eintrag. Und, nachdem eine Probe
an den Daten des Laufs 15 von 21 Verträgen wegen schwach gelesener, aber
bestätigter Angaben wieder offen zeigte: eine auf dem Prüfbildschirm
bestätigte Angabe gilt im Mieterschritt als erledigt. Und auf die Frage, ob
die fehlende Vorauszahlung den Schritt noch herbeiholen soll: „Ja, raus“.

## Entscheidung

**1. „Entfernen“ wirkt nur nach Bestätigung, auch in der Einrichtung.** Es
gilt das von #946 gebaute Verhalten: der Streifen unter der Karte, „Abbrechen“
oder „Entfernen bestätigen“. Ohne Bestätigung bleibt das Mietverhältnis im
Formular. Das gilt auch an einer zugeklappten Karte.

**2. „Weiter“ löscht nie still.** Es gilt das von #946 gebaute Verhalten:
fehlt in der Liste einer Einheit ein gespeichertes Mietverhältnis, dessen
Entfernen nicht bestätigt ist, speichert „Weiter“ nichts und sagt es. Ein
bestätigtes Entfernen wird nicht ein zweites Mal erfragt.

**3. Mietverhältnisse aus übernommenen Verträgen stehen zugeklappt, mit
grünem Haken und Namen.** Aus einem Vertrag heißt: das Mietverhältnis hängt an
einem Dokument (`beleg_id`). Offen steht ein Mietverhältnis nur, wenn es von
Hand angelegt ist oder ihm eine Pflichtangabe fehlt. Hinweise und die fehlende
Vorauszahlung halten es nicht offen. Fehlt die Vorauszahlung, steht im
zugeklappten Eintrag der Verweis „Vorauszahlung eintragen“, der die Karte
öffnet und ins Feld springt. Der Vermieter kann jedes zugeklappte öffnen.

**4. Eine fehlende Personenzahl hält keine Karte offen.** Sie steht im
zugeklappten Eintrag als Verweis „Personenzahl eintragen“; der Verweis öffnet
die Karte und „Weitere Angaben“ und setzt den Fokus in das Feld für die
Personenzahl. Das Feld steht auch ohne vorhandene Stufe da.

**5. Nach dem Ergänzen auf der Zentrale** lädt die Zentrale auch die offenen
Punkte neu und zeigt sich sofort, wenn nichts mehr fehlt. Die neuen offenen
Punkte gelten erst, wenn die Ergänzungskarten zu sind.

**6. Die Lesegüte der Vorauszahlung hält den Mieterschritt nicht mehr auf.**
Aufhalten können ihn nur noch unsicher gelesene Pflichtangaben: Vorname,
Nachname, Beginn, soweit sie nach Punkt 7 nicht erledigt sind. Ein
Mietverhältnis mit einer solchen Angabe steht offen und nennt sie: „Nicht
bestätigt: Beginn. Bitte vergleichen Sie mit dem Vertrag.“ Die Karten stehen
erst da, wenn die Abgleiche geladen sind.

**7. Eine auf dem Prüfbildschirm bestätigte Angabe ist im Mieterschritt
erledigt, gleich wie sicher sie gelesen war.** Bestätigt heißt: die letzte
Abgleichzeile des Feldes trägt `bestaetigt`, `korrigiert` oder `ergaenzt`.
Offen bleiben nur eine geleerte Angabe und eine ohne Abgleichzeile. Das gilt
für das Zuklappen der Karte und für die Frage, ob der Schritt erscheint: er
erscheint wegen der Lesegüte nur noch, wenn eine Karte wirklich offen stünde.
**Das ändert ADR 0202 für den Mieterschritt**; für die Objektmaske gilt sie
unverändert. Die Marke „prüfen“ am Feld bleibt.

**8. Auch eine fehlende Vorauszahlung holt den Mieterschritt nicht mehr
herbei.** Ob an den Mietverhältnissen etwas einzuholen ist
(`mietverhaeltnisseVollstaendig`), fragt nur noch nach Name und Mietbeginn
und nach der vermieteten Einheit ohne Mietverhältnis. Der Schritt erscheint
nur, wenn eine Karte wirklich offen stünde; sonst wird er übersprungen
(ADR 0201). Mieterschritt und Abschluss haben damit dieselbe Regel: die
Vorauszahlung ist ein Hinweis, keine Sperre. Die Bindung an die Lückenliste
aus ADR 0188 entfällt für den Mieterschritt.

## Begründung

**Ein Datenverlust darf nicht von einem einzigen Klick oder einem unbekannten
Weg abhängen.** Bis ADR 0331 löschte der Server, was in der Liste fehlte
(ADR 0191); seitdem bleibt stehen, was fehlt, und gelöscht wird nur, was die
Seite ausdrücklich zum Entfernen nennt. Die Seite ist die Stelle, die weiß, was
der Vermieter wollte: sie nennt nur bestätigtes Entfernen. Punkt 1 schließt den bekannten Weg, Punkt 2 auch den, den der
Lauf nicht aufklären konnte. #946 hatte beides schon gebaut; ein zweiter Bau
derselben Sicherung hätte zwei Wege für dieselbe Sache ergeben.

**Was der Vermieter auf dem Prüfbildschirm erledigt hat, ist erledigt.** Ein
zweites Prüfen derselben Angaben kostet Aufmerksamkeit, die an den wirklich
offenen Stellen fehlt. Ein ungeprüfter Wert verschwindet trotzdem nicht: das
Mietverhältnis lässt sich öffnen, und wo etwas Pflichtiges fehlt, bleibt es
offen. Für den Mieterschritt tritt das an die Stelle von ADR 0202; für die
Objektmaske gilt ADR 0202 weiter. `beleg_id` ist das Merkmal, weil der Server
es nur beim Übernehmen eines Vertrags setzt und ein von Hand angelegtes
Mietverhältnis keines trägt. Auch ein ohne Blick automatisch übernommener
Vertrag trägt `beleg_id` und steht deshalb zugeklappt, ohne dass ein Mensch
ihn gesehen hat; das ist gewollt, denn nach ADR 0329 gilt er als geprüft, und
der Projektinhaber hat in #943 auch die still übernommenen gemeint.

**Ein Schritt muss sagen, warum er erscheint** (ADR 0202). Eine Seite voller
Haken ohne offene Karte wäre ein Schritt ohne Grund. Deshalb ist der Grund
an der Karte zu sehen, und die Vorauszahlung, die keine Pflicht mehr ist,
ruft den Schritt nicht mehr herbei.

**Wer bestätigt hat, hat geprüft** (Punkt 7). Die Lesegüte sagt, wie sicher
die Maschine war; die Bestätigung, dass der Vermieter hingesehen hat. Nach der
Bestätigung noch einmal zu fragen, ist die doppelte Prüfung aus Notiz 23.

**Die Sackgasse aus ADR 0188 gibt es nicht mehr** (Punkt 8). Sie entstand,
weil der Abschluss am Ende eine Lückenliste verlangte. Seit ADR 0273 schliesst
er auch mit offenen Punkten ab, seit #916 nennt er sie nicht mehr; die
fehlende Vorauszahlung nennen die Startseite und der Abrechnungslauf. Ein
Schritt, der nur ihretwegen erschiene, stünde mit lauter zugeklappten Karten
da.

## Verworfene Alternativen

**Ein Rückfrage-Fenster „Mietverhältnis entfernen?“ beim Entfernen und eine
Liste der wegfallenden Mietverhältnisse vor dem Speichern.** So stand es im
ersten Entwurf dieser Entscheidung. Der Projektinhaber hat am 2026-10-09
entschieden, auf #946 aufzusetzen: der Streifen statt des Fensters, und
„Weiter“ speichert nicht, statt aufzulisten und nach Bestätigung zu speichern.

**„Entfernt – zurückholen“ statt Rückfrage** (wie #921 für Dokumente). Schneller,
aber wer den Hinweis übersieht, verliert das Mietverhältnis; der Projektinhaber
hat die Bestätigung gewählt.

**Nur die vom Vermieter angesehenen Mietverhältnisse zuklappen.** Dann stünden
die allein übernommenen offen. Der Projektinhaber hat entschieden, alle aus
Verträgen zuzuklappen.

**Den Server eine leere Liste ablehnen lassen.** Das wäre ein zweites Netz an
der Grenze, gehört aber Lasse; in #933 als Frage an ihn gestellt. Beantwortet
durch ADR 0331, anders als gefragt: der Server lehnt nicht ab, sondern löscht
nur noch ausdrücklich genannte Mietverhältnisse.

## Folgen

- 2026-10-09: Entscheidung und Code stehen in derselben Einreichung, als von
  Lasse festgelegte Ausnahme aus dem Testlauf-Kreislauf (Bau aus den Issues
  #933 und #943). Die Punkte 1 und 2 baut #946; diese Einreichung baut 3 bis 8.
- 2026-10-09: Eine Karte aus einem Vertrag mit fehlender Vorauszahlung steht
  jetzt zugeklappt; die Marke aus ADR 0320 steht weiter am Feld, sobald die
  Karte geöffnet ist.
- 2026-10-10: Seit ADR 0331 löscht der Server ein Mietverhältnis nur, wenn die
  Liste es ausdrücklich zum Entfernen nennt. Die Seite schickt dafür die
  bestätigten Entfernungen aus Punkt 1 (`entfernungenFuer`); was sonst fehlt,
  bleibt stehen.

## Offene Punkte

- [ ] 2026-10-09: Wie die fünf Karten im Lauf vom 2026-10-08 aus dem Formular
  verschwanden, ist ungeklärt (#933).
- [ ] 2026-10-09: Hinweise wie „Kaution höher als drei Kaltmieten“ stehen an
  einer zugeklappten Karte nicht mehr sichtbar da, erst nach dem Öffnen. Ob
  sie im zugeklappten Eintrag erscheinen sollen, ist nicht entschieden.
- [ ] 2026-10-10: Trägt der Vermieter im Mieterschritt eine Angabe ein, zu der
  es keine oder nur eine geleerte Abgleichzeile gibt, gilt sie nur in dieser
  Sitzung als erledigt. Der Mieterschritt schreibt keine Abgleichzeile; beim
  nächsten Besuch steht die Karte wieder offen mit „Nicht bestätigt“, und der
  Schritt wird nicht übersprungen. Selten (im Lauf vom 2026-10-08 kein Fall);
  eine dauerhafte Lösung braucht den Server.
- [ ] 2026-10-10: Die Karten der Einrichtung warten auf die langsamste
  Abfrage der Lesedaten. Ein Zeitlimit gibt es nicht; hängt eine Abfrage,
  steht „Einheiten werden geladen …“ ohne „Erneut versuchen“. Nicht
  nachgestellt.
- [ ] 2026-10-10: Ein von Hand angelegtes, vollständiges Mietverhältnis steht
  im Mieterschritt offen, der Schritt wird trotzdem übersprungen. „Erscheint
  nur, wenn eine Karte wirklich offen stünde“ (Punkt 8) gilt für
  Mietverhältnisse aus Verträgen.
