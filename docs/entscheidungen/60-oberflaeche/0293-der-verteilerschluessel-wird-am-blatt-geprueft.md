---
id: 0293
titel: Der Verteilerschlüssel wird am Blatt geprüft und bestätigt, die Einrichtung hat keinen Umlage-Bildschirm mehr
status: entschieden
datum: 2026-10-05
bereich: oberflaeche
betrifft:
  - components/abrechnungspruefung.tsx
  - components/umlagepraxis.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/umlage/page.tsx
  - components/upload.tsx
grundlage: []
verwandt: [0097, 0098, 0099, 0202, 0206, 0215, 0251, 0271, 0274, 0280]
ersetzt: [0107, 0216, 0268]
geprueft: nein
---

## Kontext

Eine alte Betriebskostenabrechnung durchläuft in der Einrichtung zwei
Bildschirme (ADR 0107):

1. **„Aus den Abrechnungen gelesen“** (`/einrichtung/upload/abrechnung/pruefen`):
   je Blatt eine Karte mit dem Blatt links und den gelesenen Werten rechts.
   Seit ADR 0268 (2026-10-03) steht dort je Kostenart nur der Katalogeintrag.
   Den gelesenen Schlüssel sieht man nur hinter dem Info-Knopf.
2. **„Umlagepraxis bestätigen“** (`/einrichtung/upload/abrechnung/umlage`): je
   Haus alle Kostenarten noch einmal, je Zeile Schlüssel, Haken und eine
   Begründung, die Pflicht und leer ist (ADR 0107). Im ersten Jahr gilt jede
   Kostenart als neu und trägt deshalb einen Haken.

Eine durchweg klar gelesene Abrechnung bekam auf dem ersten Bildschirm keine
Karte; sie wurde von selbst übernommen und auf dem zweiten bestätigt
(ADR 0216).

Am 2026-10-05 hat der Projektinhaber beim Testen gesagt: Die Schlüssel stehen
in der hochgeladenen Abrechnung, also sollen sie auf dem Prüfbildschirm der
Abrechnung geprüft werden; sie im nächsten Bildschirm noch einmal zu
bestätigen, ist doppelte Arbeit. Auf den Hinweis, dass ADR 0268 zwei Tage
vorher dieselbe Doppelarbeit in die andere Richtung gelöst hatte, hat er
entschieden, dabei zu bleiben. Begründung: Die meisten Vermieter laden eine
alte Abrechnung je Haus hoch, und dann ist ein Bildschirm weniger besser.

Im selben Gespräch hat er gefragt, wozu die Begründung je Zeile dient („wenn
man bestätigt, dann passt doch“) und ob der Umlage-Bildschirm dann noch nötig
ist. Nach der Aufstellung, was dieser Bildschirm noch leistet, hat er
entschieden: ohne Umlage-Bildschirm in der Einrichtung.

## Entscheidung

**Der Verteilerschlüssel wird auf dem Prüfbildschirm der Abrechnung geprüft,
zusammen mit der Kostenart.** Je Kostenart stehen Katalogeintrag und
Schlüssel in einer Zeile. Klar gelesen, eindeutig gedeutet und unverändert ist
die Zeile fertig, mit Haken und Stift (ADR 0251). Sonst trägt sie die Auswahl
für beides. Ohne Schlüssel lässt sich die Abrechnung nicht übernehmen.

**Jede gelesene eigene Abrechnung bekommt ihre Karte.** Die Übernahme ohne
Karte aus ADR 0216 entfällt. Der Vermieter sieht jeden Schlüssel genau einmal,
auf dem Blatt, aus dem er stammt. Eine klar gelesene Abrechnung besteht dort
aus fertigen Zeilen und ist mit einem Knopf übernommen.

**Mehrere Abrechnungen eines Hauses fragen einen Schlüssel nicht zweimal.**
Ist für eine Kostenart des Hauses schon eine Praxis bestätigt, gilt auf der
nächsten Karte:
- Ist kein Schlüssel gedeutet, wird der bestätigte vorbelegt. Die Zeile ist
  fertig, und daneben steht, woher er stammt.
- Weicht der gelesene Schlüssel vom bestätigten ab, ist die Zeile offen, und
  der Unterschied steht daneben.

**„Abrechnung übernehmen“ bestätigt zugleich die Umlagepraxis des Hauses**
für das Jahr des Blattes, mit den Kostenarten und Schlüsseln der Karte. Je
Kostenart gilt, was zuletzt bestätigt wurde. Die Begründung ist
„in der Abrechnung geprüft“, auch bei einem am Blatt geänderten Schlüssel.
Eine Begründung tippt der Vermieter nicht; ADR 0099 verlangt nur, dass sie nie
leer ist. Bestätigt wird über den vorhandenen Zugang `umlagepraxisBestaetigen`,
mit diesem Blatt als gesehen. Am Server ändert sich nichts.

**Was erst nach dem Übernehmen über das ganze Haus feststeht, steht als
Hinweis auf dem Prüfbildschirm.** Das sind:
- Rechenproben, die nicht aufgehen;
- Blätter, die sich widersprechen;
- ein Schlüssel, der vom Vorjahr abweicht;
- eine nicht umlagefähige Kostenart, die umgelegt wurde;
- fehlende Messdienstbeträge.

Ein Hinweis sperrt nichts. Ändern lässt sich die Praxis jederzeit unter Objekt
→ Umlagepraxis.

**Die Einrichtung hat keinen Umlage-Bildschirm mehr.** „Weiter“ führt vom
Prüfbildschirm direkt zum nächsten Schritt. Die Seite
`/einrichtung/upload/abrechnung/umlage` bleibt als Auffangseite. Der Server
schickt nur dorthin, wenn zu einer übernommenen Abrechnung keine Praxis
bestätigt ist (`naechsterSchritt` in `lib/server/profil.ts`), also nur, wenn
das Bestätigen beim Übernehmen gescheitert ist.

Wird keine alte Abrechnung hochgeladen, gibt es weder Karte noch Bestätigung.

Unverändert aus ADR 0107 gilt weiter:
- **Die Wohnung** wird ohne Vorauswahl zugeordnet.
- **Der Absender** wird gezeigt, nicht gesperrt.
- **Was Vertrag und Abrechnung zum Prüfen brauchen,** liegt im gemeinsamen
  Baustein.
- **Die Sätze zu Proben und Auffälligkeiten** gehören der Oberfläche.
- **`schluessel_gewechselt`** ist eine Frage, keine Beanstandung.

## Begründung

Der Schlüssel steht auf dem Blatt. Dort lässt er sich am Text der Abrechnung
prüfen, mit der Fundstelle im Blick. Der Umlage-Bildschirm zeigte ihn noch
einmal, ohne Blatt, und verlangte für jede Zeile einen Haken und einen Satz.
Bei einer Abrechnung je Haus, dem häufigsten Fall, war das dieselbe Prüfung
zweimal.

ADR 0268 hatte den Schlüssel an die Umlage gelegt, weil er eine Frage an das
Haus ist und nicht an ein Blatt, und weil mehrere Blätter eines Hauses sich
widersprechen können. Den Widerspruch fängt jetzt die zweite Karte ab: Sie
zeigt, was für das Haus schon bestätigt ist, und lässt dort entscheiden. Was
erst über alle Blätter feststeht, kommt als Hinweis nach dem Übernehmen. Der
Gesamtblick über alle Blätter eines Hauses auf einer Seite geht dabei
verloren; er bleibt unter Objekt → Umlagepraxis erreichbar.

Die feste Begründung widerspricht ADR 0107, die einen vorbelegten Pflichttext
ausschloss, weil er nicht gelesen wird. Hier steht kein Text in einem Feld.
Die App vermerkt eine Handlung, die stattgefunden hat: Der Vermieter hat die
Zeile am Blatt gesehen und übernommen. Ein eigener Satz je Zeile hat ihm nach
seiner Rückmeldung nichts gebracht.

Die Übernahme ohne Karte (ADR 0216) entfällt, weil ihre Bestätigung auf dem
Umlage-Bildschirm stattfand. Ohne diesen Bildschirm hätte niemand die Werte
einer solchen Abrechnung gesehen. Eine Karte aus fertigen Zeilen kostet einen
Blick und einen Knopf.

## Verworfene Alternativen

**So lassen wie ADR 0268.** Ein Bildschirm mehr für jeden, der eine alte
Abrechnung hochlädt, und auf ihm dieselben Zeilen mit Pflichtsätzen. Das ist
der Zustand, der die Rückmeldung ausgelöst hat.

**Den Umlage-Bildschirm nur zeigen, wenn etwas auffällt.** So war es zuerst
vorgeschlagen. Verworfen, weil die auffälligen Fälle sich an der Karte
entscheiden lassen und ein Bildschirm, der mal kommt und mal nicht, schwerer zu
verstehen ist als einer, den es nicht gibt.

**Eine Begründung nur bei einem geänderten Schlüssel.** Verworfen auf Wunsch
des Projektinhabers: Bestätigen genügt.

**Die Praxis erst am Ende der Einrichtung bestätigen.** Die Bestätigung gehört
an die Handlung, die sie trägt: das Übernehmen des Blattes. Später weiß niemand
mehr, was er gesehen hat.

## Folgen

2026-10-05 ADR 0107, 0216 und 0268 gehen auf `ersetzt`. Was aus ADR 0107
weiter gilt, steht oben in der Entscheidung.

2026-10-05 Die Begründungen „in der Abrechnung geprüft“ stammen aus der
Oberfläche. Lasse wird darüber unterrichtet, weil ADR 0099 die Begründung als
Aussage des Vermieters beschreibt.

2026-10-05 Am Server ändert sich nichts. `naechsterSchritt` führt weiter auf
die Umlage-Seite, wenn eine Praxis fehlt; das ist die Auffangseite.

2026-10-07 Durch ADR 0313 geändert: Eine durchweg klar gelesene eigene
Abrechnung bekommt keine offene Karte mehr, sondern wird ohne Klick
übernommen und steht zugeklappt mit Erfolgsmeldung. Sie bestätigt keine
Umlagepraxis; die bestätigt die Durchsicht der Schlüssel in der Abrechnung
(ADR 0254, 0280). Für jede andere Abrechnung gilt diese Entscheidung
unverändert.

## Offene Punkte

2026-10-05 Ob eine Abrechnung, die von einer neueren derselben Einheit
abgelöst ist (ADR 0271), ihre Praxis überhaupt bestätigen soll, ist nicht
entschieden. Gebaut wird: Sie bestätigt nur das Jahr ihres eigenen
Zeitraumendes; die Praxis des neueren Jahres bleibt davon unberührt.
