---
id: 0389
titel: Vermieter im Vertrag und Absender einer Abrechnung werden gegen eine Liste bekannter Namen je Konto gehalten, jeder Name mit einer Rolle; die Antwort gilt je Name über alle Dokumente, und kein Fenster ändert das Profil
status: entschieden
datum: 2026-10-16
bereich: datenmodell
betrifft:
  - lib/beleg/bekannte-namen.ts
  - lib/beleg/hinweisantworten.ts
  - lib/beleg/personen.ts
  - lib/server/bekannte-namen.ts
  - lib/server/fremde-vertraege.ts
  - lib/server/hinweisantworten.ts
  - lib/server/vertragsvorschlag.ts
  - lib/server/eigene-abrechnung.ts
  - lib/server/archiv.ts
  - lib/vertrag.ts
  - app/api/bekannte-namen/route.ts
  - app/api/bekannte-namen/[id]/route.ts
  - supabase/migrations/0134_bekannter_name.sql
grundlage: []
verwandt: [0010, 0024, 0192, 0223, 0227, 0256, 0276, 0279, 0294, 0312, 0374, 0391]
ersetzt:
geprueft: entfaellt
---

## Kontext

Zu jedem Mietvertrag, dessen Vermieter nicht zum Profil passt, geht ein
Fenster „Uns ist etwas aufgefallen“ auf (ADR 0223, Punkt 8), und zu jeder
eigenen Abrechnung, deren Absender nicht passt, ein zweites (ADR 0279,
Punkt 8; ADR 0312). Die Antwort liegt am Dokument und gilt nur für den
Widerspruch dieses einen Dokuments (ADR 0256, Punkte 1 und 2; ADR 0312,
Punkt 6: „Gemerkt wird am Dokument, nicht am Profil“).

In den Läufen vom 2026-10-08 ging das an vier Stellen schief:

- **Dieselbe Frage je Dokument.** Nico musste sich durch jeden Vertrag
  einzeln klicken (Issue #945, Notiz 2): „Anstatt das ich jetzt einmal anpassen
  muss muss ich das mehrfach machen“. Lasse beantwortete dieselbe
  Absenderfrage viermal, für vier Abrechnungen desselben fremden Absenders
  (Issue #918, Notiz 37).
- **Das Profil wurde überschrieben.** „Das bin ich“ im Vertragsfenster belegte
  das Profil mit dem Namen vom Blatt vor. Im Lauf von Nico wurde das Profil so
  vierzehnmal in gut zwei Minuten gespeichert, zuletzt mit „vertreten durch“
  und dem Namen der Verwaltung im Vornamen (Issue #910, Kommentar vom
  2026-10-09). ADR 0312 hatte das nur für das Absenderfenster behoben.
- **Für Vertretung gab es keine Antwort.** Auf dem Papier steht der Vermieter
  oft „vertreten durch“ eine Verwaltung oder einen Bevollmächtigten. Wer für
  den Vermieter verwaltet, konnte nur falsch antworten: als er selbst, als
  „früherer Eigentümer“ oder mit „Später“ (#945). Der Vergleich schneidet den
  Vertreter heute still ab (`vermieterteil`, lib/beleg/personen.ts), und eine
  Lesung hat eine Mieterin in den Vermieter gezogen.
- **Die Fußzeile eines Vordruckverlags wurde als Vermieter gelesen** (#910,
  Notiz 6). Die Probe prüfte das Vorkommen des Namens, nicht seine Rolle.

Dazu zwei fast gleiche Antworten im Vertragsfenster, „früherer Eigentümer, der
Mieter wohnt noch dort“ und „… ist ausgezogen“, und ein Fenster, das weder
Datei noch Mieter noch Anschrift nennt (#910, Notiz 3).

Lasse am 2026-10-09 zum Fenster: „datei mieter und addresse und mann kann
sich die datei anshehen wenn man auf den dateinamen klickt.“ Nicos Sollwert
vom 2026-10-09 (Testfall A1): ein Hinweis für alle Verträge, das Profil nie mit
Vertragstext überschreiben, höchstens eine Speicherung des Profils. Die Frage,
wie eine Antwort über Dokumente hinweg gilt und was mit Vertretung geschieht,
hat Nico an Lasse gegeben („soll an lasse“).

Lasse hat am 2026-10-16 entschieden (Bündel C, Punkt C1): eine Liste bekannter
Namen je Konto mit einer Rolle je Name, die Antwort je Name statt je
Dokument, für Verträge und Abrechnungen; das Fenster ändert das Profil nie
(Frage 15: „nein“); die Fußzeile eines Vordrucks ist nie der Vermieter; der
Vertreter wird erkannt statt abgeschnitten. Mehrere Eigentümer je Konto
(ADR 0276, Issue #660) bleiben vertagt.

## Entscheidung

**1. Eine Liste bekannter Namen je Konto.** Jeder Eintrag ist ein Name, wie
er auf Dokumenten steht, und genau eine Rolle:

- **„bin ich“**: der Vermieter selbst, nur anders geschrieben;
- **„vertrete ich“**: jemand, für den das Konto handelt. Die Rolle steht am
  Namen des Vertretenen, in dessen Namen der Vertrag geschlossen ist;
- **„meine Hausverwaltung“**: wer für den Vermieter verwaltet oder schreibt;
- **„früherer Eigentümer“**: der Vertrag bleibt gültig, Vermieter ist heute
  der im Profil; gilt über alle Verträge;
- **„jemand anderes“**: nicht mein Vertrag, nicht meine Abrechnung.

Die Liste ist eine eigene Tabelle mit Zugriffsregel in der Form aus
ADR 0192 und Isolationstest im selben Commit (Regel 6).

**2. Die Antwort gilt je Name, über alle Dokumente.** Wer einen Namen einmal
einer Rolle zugeordnet hat, wird zu diesem Namen nicht wieder gefragt, weder
bei einem anderen Vertrag noch bei einer Abrechnung. Das ersetzt für die
Frage nach Vermieter und Absender die Ablage am Dokument aus ADR 0256
(Punkte 1 und 2) und ADR 0312, Punkt 6. Die Liste merkt nur, was keine Regel
wissen kann (ADR 0294, Punkt 4).

**Bekannt ist ein Name nur mit gleichem Schlüssel**, für jede Rolle: dieselben
Namenswörter, gleich in welcher Reihenfolge und mit welchem Bindewort („Anna
und Bernd Beispiel GbR“ und „Bernd & Anna Beispiel“). Ein nur ähnlicher Name,
den die Regel aus ADR 0312, Punkt 2 (`vergleicheVermieter`), als denselben
erkennen würde (ein Lesefehler, ein Gesellschafter mehr oder weniger), gilt
nicht als bekannt: gefragt wird, mit dem ähnlichen Eintrag als Vorbelegung,
und still übernommen wird seine Rolle nie. Gleichen mehrere ähnliche
Einträge mit verschiedener Rolle, gibt es keine Vorbelegung. Eine Antwort auf
einen ähnlichen Namen legt einen eigenen Eintrag an und ändert den ähnlichen
nicht. Gegen das Profil vergleicht weiter `vergleicheVermieter`.

**3. Der Vermieter sieht die Liste und kann jeden Eintrag ändern oder
entfernen**, über eine Route unter `app/api/`. Ein entfernter Name fragt beim
nächsten Dokument wieder. Zurückgenommen wird eine Rolle nur dort: die
Antwort `null` auf die Frage nach einem Namen nimmt nichts zurück und wird
abgewiesen. Neu in die Liste kommt ein Name nur als Antwort auf eine
gestellte Frage, mit dem Namen, den der Server selbst gelesen hat.

**4. Kein Fenster ändert das Profil.** Der Name vom Blatt überschreibt das
Profil nie, auch nicht als Vorbelegung. Das Fenster verweist auf die
Profildaten, wo der Vermieter sein Profil selbst ändert. Das gilt für den
Vermieter im Vertrag (Lasse, Frage 15: „nein“) und für den Absender einer
Abrechnung, der dieselben Antworten bekommt (Punkt 7).

**5. Der Server vergleicht und sagt das Ergebnis.** Zum Vermieter eines
Vertrags liefert der Vorschlag, ob er passt oder sich unterscheidet, den
Namen im Profil und den gelesenen Namen, dazu Datei, Mieter und Anschrift mit
Wohnung des Vertrags. Mit ihm gehen der Vertreter, ob er zum Profil passt und
seine Rolle, wenn er in der Liste steht, die Rolle des Namens samt Eintrag,
die Vorbelegung aus einem ähnlichen Eintrag (Punkt 2) und ob das Dokument
nach der Liste einem anderen gehört. Für den Absender einer Abrechnung gilt
dasselbe. Die Oberfläche vergleicht nicht selbst.

**6. „Früherer Eigentümer“ ist eine Rolle je Name statt zweier Antworten am
Vertrag.** Die beiden Antworten zu `vertrag_anderer_vermieter`
(`HINWEISANTWORTEN`, lib/beleg/hinweisantworten.ts) werden diese eine Rolle.
Ob der Mieter ausgezogen ist, sagt weiter der eigene Weg „Mieter
ausgezogen“ (ADR 0223, Punkt 9).

**7. Der Absender einer Abrechnung wird gegen dieselbe Liste gehalten**, mit
denselben fünf Antworten wie der Vermieter im Vertrag, „früherer Eigentümer“
eingeschlossen, und gemerkt in derselben Liste. Ohne „früherer Eigentümer“
bliebe für die Abrechnung eines Voreigentümers nur „jemand anderes“, und das
legte auch alle seine Verträge ins Archiv (Punkt 9). Ein Absender, dessen
Rolle bekannt ist, fragt nicht wieder. Steht als Absender nur ein Verwalter,
der als „meine Hausverwaltung“ bekannt ist, wird nicht gefragt. Ist der
Absender „jemand anderes“, gehört die Abrechnung nicht dem Vermieter und geht
ins Archiv, wie ADR 0391 es für die Abrechnung eines fremden Hauses festlegt.

**8. Vertretung wird erkannt, nicht abgeschnitten.** Bei „Y vertreten durch
X“ ist Y der Vermieter, wie bisher (ADR 0223, Punkt 8), und Y trägt in der
Liste die Rolle „vertrete ich“, wenn das Konto ihn vertritt. X wird als
Vertreter erkannt und geht nicht mehr still verloren, wird aber nie als
Vermieter gespeichert und bekommt von selbst keine Rolle. Mieter und
Bevollmächtigte werden nie als Vermieter gespeichert; eine Partei im
Vermieterfeld, die einen Mieter desselben Vertrags mit Vor- und Familienname
nennt, fällt weg.

Einen Vertreter kennzeichnen „vertreten durch“, „gesetzlich vertreten
durch“, „handelnd durch“, „bevollmächtigt“ und „Bevollmächtigte(r)“,
„Verwalter(in)“, „c/o“, „z. Hd.“, „i. A.“ und „im Auftrag“, dazu
„Hausverwaltung“ als eigene Partei nach Komma, Punkt oder Klammer (dann bleibt
das Wort Teil seines Namens). Vor dem Vermieter steht der Vertreter bei
„X für Y“, wenn X eine Verwaltung oder eine Gesellschaft mit Rechtsform ist.
Ein solches Wort am Anfang des Feldes trennt nichts ab.

**9. Ein Vertrag, dessen Vermieter „jemand anderes“ ist, geht ins Archiv**,
wie die Abrechnung (Punkt 7). Aus ihm entsteht kein Mietverhältnis, und er
zählt nirgends als offen: nicht im Stand der Einrichtung, nicht in den
Rückfragen, nicht in der Ordnung der Verträge, nicht als Ziel eines
Schreibens und nicht als früherer Vertrag zum Ablegen. Die Einordnung ist
berechnet und nicht gespeichert, wie das Archiv der Schreiben (ADR 0227):
zurück kommt er nur über die Liste, wenn der Eintrag eine andere Rolle
bekommt oder entfernt wird, nicht über das Zurückholen aus dem Archiv. Ein
schon übernommener oder als früherer abgelegter Vertrag bleibt, wo er ist.

**10. Die Fußzeile eines Vordruckverlags ist nie der Vermieter.** Beim Lesen
und Zuordnen prüft eine Probe die Rolle des Namens, nicht nur sein Vorkommen.
Ein Name, der nur im Rand- oder Fußaufdruck des Vordrucks steht, ist kein
Vermieter und löst keinen Hinweis aus. Die Probe kennt nur ganze Wörter
(Verlag, Copyright, Nachdruck, Vordruck, Formular, Bestell- und Seriennummer,
©, eine Adresse im Netz), gesucht neben dem Namen und nicht in ihm; eine Zeile
mit dem Wort „Vermieter“ ist nie Aufdruck. „Version“ und „Ausgabe“ allein
kennzeichnen nichts. Im Zweifel ist es kein Vordruck.

**11. Mehrere Eigentümer je Konto bleiben vertagt** (ADR 0276, #660). Briefe
an Mieter gehen unter Vertretung hinaus wie heute, mit dem Profil als
Absender; ob sie im Namen des Vertretenen hinausgehen müssen, ist eine
Rechtsfrage, ungeprüft.

## Begründung

**Je Name, weil der Name die Frage ist.** Ob eine Gesellschaft der Vermieter
ist, eine Verwaltung oder ein fremder Eigentümer, hängt am Namen und nicht am
Dokument. Wer für einen Vermieter mit einundzwanzig Verträgen verwaltet,
beantwortet sonst einundzwanzigmal dieselbe Frage (Nico: „Sonst muss man 1000
mal bestätigen“). ADR 0312 hatte die Liste verworfen, weil die tolerante Regel
kaum einen Fall übrig ließe, und vorbehalten: „Zeigt sich im Betrieb, dass
dieselbe Schreibweise immer wieder fragt, wird das hier nachgeholt.“ Das hat
sich gezeigt, an Vertretern und fremden Absendern, die keine Schreibweise des
eigenen Namens sind.

**Mehrere Rollen, weil eine nicht reicht.** Eine Antwort „das bin ich“ je Name
hätte für einen fremden Absender gegolten (#918: Lasse antwortete „Das bin
ich, nur anders geschrieben“ für eine andere Eigentümerin, weil es keine
passende Antwort gab). Mit der Rolle sagt die Liste, was der Name ist, und
jede Stelle kann danach handeln: fragen, schweigen oder ablegen.

**Eine Tabelle und nicht die Spalte am Dokument**, weil die Liste jetzt quer
über Dokumente gelesen wird. Genau das war in ADR 0256 der Grund gegen eine
Tabelle („niemand fragt quer über Dokumente“), und er ist entfallen.

**Das Profil nur in den Profildaten**, weil es auf jedem Schreiben an die
Mieter steht (ADR 0312, Begründung). Vierzehn Speicherungen in zwei Minuten
zeigen, dass schon eine Vorbelegung zu viel ist.

**Den Vertreter erkennen statt abschneiden**, weil er sonst nicht in die Liste
kommt und der Verwalter keinen Weg hat, sich als Verwalter zu erkennen zu
geben. Für die Gegenprobe bleibt der Vertretene maßgeblich.

## Verworfene Alternativen

**Die Antwort weiter am Dokument, nur das Fenster einmal für alle Verträge.**
Löst Nicos Sollwert für die Einrichtung, nicht aber die Abrechnung des
nächsten Jahres und nicht die Absenderfrage, die über Wochen kommt.

**Einen ähnlichen Namen als bekannt nehmen**, nach der toleranten Regel aus
ADR 0312, Punkt 2. „Hans Meier“ und „Hans Maier“, „Anna Müller“ und „Hans
und Anna Müller“ können zwei Menschen sein; eine Rolle wie „jemand anderes“
legte dann still den Vertrag eines anderen ins Archiv. Der ähnliche Eintrag
belegt die Frage nur vor (Durchsicht des Baus, 2026-10-16).

**Eine Liste bekannter Schreibweisen am Profil** (ADR 0312, Verworfene
Alternativen). Sie kennt nur „bin ich“ und keinen Verwalter, keinen
Vertretenen und keinen fremden Absender.

**Das Profil im Fenster ändern lassen, mit dem Profilnamen vorbelegt**, wie
ADR 0312, Punkt 5, für den Absender. Lasse hat das für den Vertrag verneint
(Frage 15), und eine zweite Regel für den Absender wäre die doppelte Regel,
die ADR 0294 abschafft.

**Mehrere Eigentümer je Konto jetzt bauen** (ADR 0276, Kandidat a). Das würde
Vertretung sauber tragen, berührt aber Absender, Bankverbindung und Finanzen
aller Schreiben. Bewusst vertagt.

## Folgen

- Migration 0134 legt die Tabelle `bekannter_name` an (Name, Schlüssel,
  Rolle; je Konto ein Eintrag je Schlüssel), mit Zugriffsregel nach ADR 0192
  und Isolationstest im selben Commit. Kein Verweis auf das Dokument, an dem
  zuerst gefragt wurde: ein entferntes Dokument nimmt die Antwort nicht mit.
- Routen `GET /api/bekannte-namen`, `PUT` und `DELETE
  /api/bekannte-namen/[id]` (Punkt 3); gemerkt wird über
  `POST /api/belege/[id]/hinweisantwort`.
- `lib/beleg/hinweisantworten.ts`: die Antworten zu
  `vertrag_anderer_vermieter` und `abrechnung_anderer_absender` sind die fünf
  Rollen aus Punkt 1 und werden in der Liste gespeichert, nicht in
  `beleg.hinweis_antworten`. Die alten Antworten
  (`frueherer_eigentuemer_wohnt`, `frueherer_eigentuemer_ausgezogen`,
  `schreibt_fuer_mich`) nimmt der Server für den Übergang als
  `frueherer_eigentuemer` und `hausverwaltung`, bis die Oberfläche die neuen
  schickt; gespeicherte Antworten werden nicht umgeschrieben. Eine Antwort, die
  schon am Dokument liegt, gilt dort weiter vor der Liste.
- Das Archiv (ADR 0227) nimmt den Vertrag aus Punkt 9 auf
  (`lib/server/fremde-vertraege.ts`, Grund `vermieter_ist_jemand_anderes`);
  die Übernahme eines solchen Vertrags wird abgewiesen.
- `lib/server/vertragsvorschlag.ts` und `lib/server/eigene-abrechnung.ts`
  fragen die Liste, bevor sie einen Hinweis stellen, und liefern das
  Vergleichsergebnis aus Punkt 5 (`vermieter_abgleich`, `absender_abgleich`).
  Lässt sich die Liste nicht lesen, wird gefragt wie ohne sie.
- `lib/beleg/personen.ts`: der Vertreter wird erkannt und zurückgegeben statt
  verworfen; der Vergleich mit dem Profil nimmt weiter den Vertretenen.
- Die Probe nach der Rolle (`stehtNurImVordruck`) läuft beim Vertragsvorschlag
  am Seitentext; stand der Name nur im Aufdruck, bleibt das Feld Vermieter
  leer, und es gibt keinen Hinweis.
- 2026-10-16: Beim Bau in der Durchsicht nachgeschärft, nicht eigens von
  Lasse entschieden: bekannt nur bei gleichem Schlüssel (Punkt 2), fünf
  Antworten auch beim Absender (Punkt 7), die Wörter für einen Vertreter
  (Punkt 8), ein fremder Vertrag nirgends offen und zurück nur über die Liste
  (Punkt 9), die Probe nur mit ganzen Wörtern (Punkt 10).
- 2026-10-16: **Noch nicht gebaut:** die Abrechnung, deren Absender als
  „jemand anderes“ bekannt ist, geht noch nicht ins Archiv (Punkt 7). Die
  Abrechnung zeigt dann nur `absender_abgleich.nicht_meins`. Das Archivieren
  hängt an `legeAbrechnungInsArchiv` aus ADR 0391 und wird in der Einreichung
  der fremden Abrechnung angedockt.
- Die offenen Punkte zur Rolle des Vertreters, zum früheren Eigentümer und
  zum Vertrag eines anderen hat Claude am 2026-10-16 für Lasse im Rahmen
  seiner Antworten festgelegt (Punkte 1, 6, 8 und 9).
- In ADR 0223, 0227, 0256, 0276, 0294 und 0312 steht unter „Folgen“ ein datierter
  Verweis hierher.
- 2026-10-18: Die Abrechnung eines als „jemand anderes“ bekannten Absenders
  geht inzwischen ins Archiv, bei der Antwort im Fenster und nach dem Lesen.
  Seit ADR 0394 auch, wenn der Vermieter die Rolle in der Liste nachträglich
  auf „jemand anderes“ setzt. Bekommt der Name wieder eine eigene Rolle,
  fragt die Software, ob die Abrechnungen dieses Absenders zurückkommen
  (ADR 0394, Punkt 2).

## Offene Punkte

- 2026-10-16: **Briefe unter Vertretung.** Unter wessen Namen Schreiben und
  Abrechnungen hinausgehen, wenn das Konto einen Vermieter vertritt, ist eine
  Rechtsfrage und bleibt bei #660 (ADR 0276).
