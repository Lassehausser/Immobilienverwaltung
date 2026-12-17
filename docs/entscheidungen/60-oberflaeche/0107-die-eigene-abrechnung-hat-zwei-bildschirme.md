---
id: 0107
titel: Die eigene Abrechnung hat zwei Bildschirme — je Blatt prüfen, je Haus und Jahr die Praxis bestätigen
status: ersetzt
datum: 2026-09-15
bereich: oberflaeche
betrifft:
  - components/blattpruefer.tsx
  - components/abrechnungspruefung.tsx
  - components/umlagepraxis.tsx
  - app/einrichtung/upload/abrechnung/pruefen/page.tsx
  - app/einrichtung/upload/abrechnung/umlage/page.tsx
  - app/einrichtung/upload/abrechnung/page.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx
  - app/texte/proben.ts
  - app/texte/auffaelligkeiten.ts
  - components/upload.tsx
  - app/anbindung/typen.ts
  - app/anbindung/mock.ts
grundlage: []
verwandt: [0021, 0045, 0091, 0092, 0094, 0097, 0098, 0099]
ersetzt:
geprueft: nein
---

## Kontext

Seit dem 2026-09-15 liest der Server die eigene Betriebskostenabrechnung des
Vermieters (ADR 0098), fasst die Blätter eines Hauses zur Umlagepraxis zusammen
(ADR 0099) und wendet die bestätigte Praxis im Abrechnungslauf an — als erste
Quelle der Vollständigkeitsprüfung, vor Vorjahr und Katalog. Sehen konnte der
Vermieter davon nichts (Issue #105): die Upload-Stufe „Abrechnung" lud hoch und
hörte auf. Er tippte den Verteilerschlüssel weiter je Rechnung von Hand,
obwohl er ihn mit dem Hochladen längst geliefert hatte.

ADR 0097 macht die Vorbelegung aus der Praxis an Bedingungen: sie entsteht
nur durch eine Bestätigungshandlung des Vermieters, nie durch das Auslesen; an
jedem vorbelegten Feld stehen Herkunft, Datum und ein Weg zum Beleg; ein Haken
ist nur fällig, wo der Kern eine Auffälligkeit meldet; der Katalogwert ist ein
Hinweis und wird nie vorbelegt. Der Server liefert dafür zwei Zugänge je Blatt
(Vorschlag, Übernahme) und zwei je Haus und Jahr (Praxisvorschlag,
Praxisbestätigung). Wie das auf dem Bildschirm aussieht und wo es im Ablauf
liegt, war offen — und Issue #105 nennt ausdrücklich eine Frage, die der
Oberfläche gehört: wie der Vermieter das Blatt einer Wohnung zuordnet.

Entscheidungen des Projektinhabers vom 2026-09-15, im Gespräch vor dem Bauen:
der Praxis-Bildschirm lebt im Onboarding als eigener Teilschritt; die Wohnung
wird ohne Vorauswahl zugeordnet; ein vorbelegter Pflichttext wird nicht
gelesen, deshalb keine vorbelegte Begründung.

## Entscheidung

**Zwei Bildschirme, nicht einer.** Je Blatt der Prüfschritt „Blätter"
(`/einrichtung/upload/abrechnung/pruefen`): das Blatt links mit Rahmen um jede
Fundstelle, rechts die Kopfangaben und je Kostenart der gedeutete
Katalogeintrag und Verteilerschlüssel, darunter das Übernehmen. Je Haus und
Jahr der Teilschritt „Umlage" (`/einrichtung/upload/abrechnung/umlage`): eine
Zeile je Kostenart aus allen übernommenen Blättern, mit Vorbelegung, Herkunft,
Katalog-Hinweis, Auffälligkeiten und Begründung, darunter das Bestätigen. Beide
liegen im Upload-Ablauf zwischen „Abrechnung" und „Rechnungen"; wer nichts
abgelegt hat, überspringt sie.

**Auf dem Blatt-Bildschirm wird vorbelegt, was gelesen wurde.** Katalogeintrag
und Schlüssel je Kostenart stehen im Feld und lassen sich berichtigen. Das
verstößt nicht gegen ADR 0097: es ist die Lesung *dieses* Blattes, eine
Abschrift, keine Praxis. Die Praxis entsteht erst aus der Bestätigung im
nächsten Schritt. Ist die Deutung mehrdeutig, bleibt das Feld leer und die
Auswahl beschränkt sich auf die Kandidaten.

**Auf dem Praxis-Bildschirm wird nur aus der Vorlage des Kerns vorbelegt.**
Der Schlüssel steht im Feld, wenn `Vorlage.schluessel` ihn nennt, und daneben
seine Herkunft mit einem Weg zum Blatt. Der Katalog-Hinweis steht als Text mit
einem Knopf „übernehmen" — ein ausdrücklicher Griff, nie eine Vorbelegung. Ein
Haken „Geprüft" erscheint genau dort, wo `hakenFaellig` gilt, und nirgends
sonst.

**Die Begründung ist Pflicht und leer.** Kein vorbelegter Satz — dasselbe
Argument wie ADR 0021: was vorbelegt ist, wird nicht gelesen. Für die
unauffälligen Zeilen gibt es einen Knopf, der „unverändert übernommen" in alle
einträgt, die weder Haken noch geänderten Schlüssel haben: eine Handlung für
viele Zeilen statt eines Textes, der schon dasteht. Ändert der Vermieter den
Schlüssel, wird die Begründung geleert, und die Herkunft heißt `vermieter`.

**Die Wohnung wird ohne Vorauswahl zugeordnet.** Eine Auswahlliste der
Wohnungen des Hauses, „Noch nicht zuordnen" als erster Eintrag und erlaubt, der
gelesene Text vom Blatt als Anhalt daneben. Kein Vorschlag aus einem
Namensvergleich — ADR 0092 begründet für den Vertrag, warum eine Lage nur im
Haus eindeutig ist, und das gilt hier ebenso.

**Der Absender wird gezeigt, nicht gesperrt.** Weicht er vom Profilnamen ab,
sagt es ein Hinweis; entscheiden tut der Vermieter beim Übernehmen (ADR 0098,
Offene Punkte).

**Was beide Bildschirme brauchen, liegt in einem Baustein.** `Blattpruefer`
(`components/blattpruefer.tsx`) trägt das Blatt mit Rahmen, die Werteliste, die
Befunde und das Nachladen der signierten URLs; Vertrag und Abrechnung setzen
darauf auf. Was sie unterscheidet — welche Zeilen, was beim Übernehmen
entsteht — bleibt in ihrer Datei.

**Die Sätze zu Proben und Auffälligkeiten gehören der Oberfläche.**
`app/texte/proben.ts` und `app/texte/auffaelligkeiten.ts` sind über die Arten
des Kerns als `Record` gebildet: eine neue Art ohne Satz ist ein
Übersetzerfehler (Muster aus ADR 0049). `schluessel_gewechselt` ist eine Frage,
keine Beanstandung — die Grundlage dafür ist ungeprüft (ADR 0097, Offene
Punkte).

**Beim nächsten Lauf liegt das alte Blatt nicht neben der neuen Abrechnung.**
Der Schritt „Prüfen" sagt, wenn er gegen die bestätigte Praxis vergleicht, und
bietet höchstens einen Weg zur Praxis-Seite — kein Blatt daneben. Ausdrücklicher
Wunsch des Nutzers (Issue #105).

## Begründung

Zwei Bildschirme, weil es zwei Handlungen sind. Das Blatt prüfen heißt: stimmt,
was gelesen wurde. Die Praxis bestätigen heißt: so rechnet mein Haus ab. Die
erste Handlung ist je Wohnung, die zweite je Haus, und die zweite braucht alle
Blätter der ersten. Auf einem Bildschirm läge die Praxis unter sechs Blättern
— und würde von niemandem gefunden, oder sie stünde über Blättern, die noch
nicht bestätigt sind.

Vorbelegen auf dem Blatt und nicht vorbelegen bei der Praxis ist kein
Widerspruch, sondern die Grenze aus ADR 0097: die Software darf abschreiben,
was auf dem Papier steht; sie darf nicht entscheiden, was künftig gilt. Das
Feld auf dem Blatt-Bildschirm sagt „so haben wir es gelesen", das Feld auf dem
Praxis-Bildschirm sagt „so soll es sein". Beim zweiten steht deshalb die
Herkunft daneben, beim ersten die Fundstelle.

Die Begründung leer zu lassen und einen Sammelknopf anzubieten ist der
Kompromiss zwischen zwei Regeln, die sich sonst beißen: der Server verlangt je
Zeile eine Begründung, und ein vorbelegter Pflichttext wird nicht gelesen. Der
Knopf ist eine Handlung, die der Vermieter sieht und auslöst; er füllt nur die
Zeilen, bei denen es nichts zu begründen gibt.

Der Sammelbaustein ist kein Selbstzweck: ohne ihn stünden das Blatt mit
Rahmen, die Werteliste und der Nachlader zweimal im Code, und die nächste
Dokumentart (Messdienstabrechnung, Mietanpassung) ein drittes Mal. Der Umzug
aus `pruefbildschirm.tsx` ändert am Vertrag nichts — das war der Prüfpunkt.

## Verworfene Alternativen

**Praxis auf der Objektseite statt im Onboarding.** Der Nutzen des Uploads
wäre erst sichtbar, wenn jemand dorthin geht — und im Onboarding hat der
Vermieter die Blätter gerade vor Augen. Die Objektseite bekommt einen Verweis;
eine eigene Karte mit Werten braucht einen Zugang für die geltende Praxis, den
der Server noch nicht hat (Issue #115).

**Praxis im Abrechnungslauf, Schritt Prüfen.** Dort wird sie angewendet, aber
das alte Blatt läge neben der neuen Abrechnung — genau das, was der Nutzer
nicht will.

**Ein Bildschirm für beides.** Siehe Begründung: zwei Handlungen, zwei Ebenen.

**Wohnung vorbelegen bei exakter Namensgleichheit.** Bequem in den Fällen, in
denen es passt, und unsichtbar falsch in den anderen: „EG links" auf dem Blatt
und „EG links" im Bestand sind dieselbe Wohnung nur, wenn niemand umbenannt
hat. ADR 0092 hat das für den Vertrag verworfen; ein Gegengrund für die
Abrechnung ist nicht gemessen.

**Begründung vorbelegen mit „unverändert übernommen".** Verworfen mit dem
Argument aus ADR 0021. Der Sammelknopf leistet dasselbe als Handlung.

**Beim Vertrag bleiben und die Abrechnung in `pruefbildschirm.tsx` einbauen.**
Die Datei hatte 885 Zeilen, davon gut die Hälfte vertragsspezifisch; ein
zweites Dokument darin hätte jede Zeile mit einem `if` versehen.

## Folgen

2026-09-15: Der Upload hat acht Teilschritte statt sieben — „Blätter" und
„Umlage" zwischen „Abrechnung" und „Rechnungen". Ohne abgelegte Abrechnung
führt „Weiter" der Abrechnungsstufe direkt zu den Rechnungen.

2026-09-15: `components/pruefbildschirm.tsx` ist auf den Vertragsteil
geschrumpft; `SCHWELLE_KLAR` und `Lesezustand` wohnen in `blattpruefer.tsx` und
werden von dort re-exportiert. ADR 0091 nennt die alte Stelle; sie gilt über
den Re-Export weiter.

2026-09-15: Die Oberfläche spiegelt die Typen der vier Zugänge und `Probe` von
Hand in `app/anbindung/typen.ts`, weil `lib/server/` und `lib/beleg/` für sie
tabu sind; `Vorlage`, `Auffaelligkeit` und `Herkunft` kommen direkt aus
`lib/umlagepraxis.ts`. Was der Vertrag dafür noch nicht hergibt, steht als
Issues #112 bis #116.

2026-09-15: Der Mock fasst die übernommenen Blätter selbst zusammen
(Mehrheitsschlüssel, zwei Proben) und ruft dann `vorlagen()` aus dem Kern —
die Vorlage ist echt, nur das Zusammenfassen ist nachgebaut.

2026-09-15: Beim Bauen des Praxis-Bildschirms gemessen: im ersten Jahr ist jede
Kostenart „neu" und trägt einen Haken — ein Sammelknopf nur für Zeilen ohne
Haken käme dort nie zum Zug. Der Knopf füllt deshalb auch die Zeilen, deren
Haken gesetzt ist und deren Schlüssel unverändert blieb: ein gesetzter Haken
ist das verlangte Hinsehen, danach gilt die Zeile als unauffällig. Die
Entscheidung selbst („Begründung Pflicht und leer, Handlung statt
Vorbelegung") bleibt.

2026-10-05 Ersetzt durch ADR 0293: Der Verteilerschlüssel wird am Blatt geprüft und mit „Abrechnung übernehmen“ bestätigt; die Einrichtung hat keinen Umlage-Bildschirm mehr.

## Offene Punkte

2026-09-15: **Herkunft, Datum und Weg zum Beleg sind auf dem Praxis-Bildschirm
nur halb erfüllt.** Die Vorlage des Servers trägt keine Belegkennung und kein
Bestätigungsdatum; die Oberfläche zeigt Jahr und Blattzahl und verweist auf
die Blätter des Hauses, nicht auf das eine. Gestellt als Issue #115. Bis dahin
gilt die Vorbelegung im Onboarding — dort liegen die Blätter einen Schritt
zurück —, aber noch nicht je Rechnung.

2026-09-15: **Die Liste der Auffälligkeiten ist gesetzt, nicht gemessen**
(ADR 0097). Ob der Haken zu oft oder nie fällig wird, zeigt erst der Bestand.

2026-09-15: **Ein PDF als Abrechnung ist im Mock nicht darstellbar**; der Mock
liefert für die Station immer ein Bild. Am Server gilt, was ADR 0094 für das
PDF des Vertrags sagt: die Rahmen liegen ungefähr.
