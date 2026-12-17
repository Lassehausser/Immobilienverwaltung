---
id: 0021
titel: Stammdaten sind vollstaendig anzugeben, und eine Rechnung zaehlt erst nach ausdruecklicher Bestaetigung
status: ersetzt
datum: 2026-08-21
bereich: produkt
betrifft:
  - lib/modell.ts
  - app/erfassung.tsx
grundlage: []
verwandt: [0002, 0019, 0020]
ersetzt:
geprueft: nein
---

## Kontext

Beim Erfassen des ersten echten Objekts zeigten sich zwei Stellen, an denen die
Oberflaeche eine Pruefung nur vortaeuschte.

Der Verteilerschluessel war aus dem Katalog vorbelegt. Eine Vorbelegung sieht
aus wie eine getroffene Entscheidung, und was getroffen aussieht, wird nicht
mehr geprueft. Der Nutzer benannte das selbst: "da vergisst man drueberzuschauen".

Das Haeckchen "Ich habe diese Rechnung geprueft" liess sich jederzeit setzen,
ohne dass irgendetwas geprueft war. Es stand am Ende eines langen Formulars und
sah aus wie ein weiteres Feld. Nach ADR 0002 ist es das Pflicht-Gate vor jeder
Abrechnung. Ein Gate ohne Bedingung ist keines.

Dazu kamen unvollstaendige Stammdaten: eine fehlende Wohnflaeche faellt bei der
Eingabe nicht auf, sondern erst, wenn die Umlage nach Flaeche rechnet.

## Entscheidung

**Stammdaten sind vollstaendig anzugeben.** Alle Angaben zu Objekt und Einheit
sind Pflicht. Ausgenommen sind nur solche, die fuer den vorliegenden Fall nicht
gelten koennen: Miteigentumsanteile ohne Eigentuemergemeinschaft,
Verbrauchsanteile ohne gemeinsame Heizung, Vorauszahlungen bei einer nicht
vermieteten Einheit.

**Nichts wird vorbelegt, was eine Entscheidung ist.** Der Verteilerschluessel
startet leer. Der Katalogwert erscheint als sichtbarer Hinweis, muss aber
ausdruecklich uebernommen werden.

**Eine Rechnung zaehlt erst nach zwei getrennten Handlungen.** Ein
Ankreuzkaestchen als Erklaerung des Nutzers, dass er die Zahlen mit dem Papier
verglichen hat, und danach ein Knopf, der speichert. Beide sind gesperrt,
solange eine Pflichtangabe fehlt.

**Das Oeffnen einer bestaetigten Rechnung nimmt die Bestaetigung zurueck.** Wer
"Wieder bearbeiten" waehlt, verliert sie sofort. Bis zum erneuten Speichern
gilt die Rechnung als nicht geprueft und damit als nicht abrechnungsrelevant.

## Begruendung

Alle vier Punkte folgen demselben Gedanken: der Nutzer liest keinen Code und
kann einen Rechenfehler nicht am Ergebnis erkennen. Seine einzige wirksame
Kontrolle ist der Moment der Eingabe. Alles, was diesen Moment ueberspringbar
macht, entwertet die einzige Pruefung, die stattfindet.

Die Trennung von Kaestchen und Knopf ist nicht doppelt gemoppelt. Das Kaestchen
ist eine Aussage ueber die Wirklichkeit ("ich habe verglichen"), der Knopf eine
Handlung im System ("uebernimm das"). Ein einzelnes Bedienelement muesste beides
zugleich bedeuten, und dann bedeutet es keines von beiden verlaesslich.

Die Ruecknahme beim Oeffnen verhindert den gefaehrlichsten Fall: eine
bestaetigte Rechnung wird nachtraeglich im Betrag geaendert und behaelt ihre
Bestaetigung. Der Nutzer haette dann etwas freigegeben, das er nie gesehen hat.

## Verworfene Alternativen

**Pflichtfelder nur dort, wo die Rechenlogik sie braucht.** Waere schlanker und
verlagert die Entscheidung, was gebraucht wird, in eine Rechenlogik, die es
noch nicht gibt. Solange sie fehlt, ist Vollstaendigkeit die einzige pruefbare
Zusage.

**Warnen statt sperren.** Eine Warnung, die man wegklicken kann, ist am Ende
dasselbe wie die Vorbelegung: sie sieht nach Pruefung aus und ist keine.

**Die Bestaetigung beim Bearbeiten stehen lassen und nur bei Unvollstaendigkeit
verfallen.** Deckt genau den Fall nicht ab, um den es geht: eine Aenderung, die
vollstaendig bleibt und trotzdem den Betrag verschiebt.

## Folgen

Der Nutzer kann eine Rechnung nicht halb erfassen und spaeter fortsetzen, ohne
dass das sichtbar bleibt. Das ist gewollt.

Die Erfassungsoberflaeche fuehrt zwei neue Angaben, die das Schema nicht kennt:
eine eigene Feuerstaette je Einheit, weil Schornsteinfegerleistungen sonst
nicht zuzuordnen sind, und die Unterscheidung zwischen einer Leistung an einem
Tag und einer ueber einen Zeitraum. Die zweite ist reine Darstellung: in der
Datenbank bleibt es ein Zeitraum, dessen Enden zusammenfallen. Die erste wird
eine Spalte an `einheit`.

Das Ankreuzkaestchen ist Sitzungszustand und wird nicht gespeichert. Nach einem
Neuladen ist es leer, auch wenn die Rechnung gespeichert ist. Das ist richtig:
es ist eine Erklaerung im Moment des Speicherns, kein Merkmal der Rechnung.

2026-09-14: **Ersetzt durch ADR 0097.** Geaendert hat sich genau ein Satz: aus
der bestaetigten Praxis des Hauses wird seither vorbelegt. Aus dem Katalog
weiterhin nie — das war der gemessene Anlass hier, und er gilt unveraendert. Die
drei uebrigen Festlegungen dieser Entscheidung stehen in ADR 0097 wortgleich
weiter; sie ist die geltende Fassung.

2026-10-02: ADR 0097, die diese Entscheidung ersetzt hat, ist ihrerseits durch
ADR 0254 ersetzt. Der Satz „Beide sind gesperrt, solange eine Pflichtangabe
fehlt“ gilt weiter, aber der Verteilerschlüssel zählt nicht mehr zu den
Pflichtangaben einer Rechnung: er wird bei der Abrechnung festgelegt. Aus dem
Katalog wird weiterhin nie vorbelegt.

## Offene Punkte

2026-08-21: **Erledigt.** Eine gespeicherte Rechnung sperrt ihre Felder. Der
Nutzer entschied so, nachdem er bemerkt hatte, dass sich Betraege nach dem
Speichern still aendern liessen, ohne die Bestaetigung zu verlieren. Frei
bleiben nur "Wieder bearbeiten" und die Erklaerungen am Fragezeichen; letztere
mussten dafuer von einem button auf ein span mit role button umgestellt werden,
weil ein gesperrtes fieldset jedes Bedienelement darin deaktiviert.

2026-08-24: **Erledigt.** Eine Kostenart mit Rueckfrage sperrt das Speichern,
bis sie beantwortet ist. Die Antwort steht als eigenes Feld an der Kostenzeile
und lautet, ob die Kosten umgelegt werden duerfen. Nachgewiesen: unbeantwortet
ist der Knopf gesperrt, auch mit gesetztem Haeckchen; nach der Antwort ist er
frei.

Offen bleibt daran: das Feld gibt es im Schema noch nicht, und eine Antwort
"darf nicht umgelegt werden" muss beim Rechnen dazu fuehren, dass die Zeile
wie eine nicht umlagefaehige behandelt wird. Beides gehoert zum Zusammenbau
der Abrechnung.

2026-08-31: **Halb erledigt.** Eine Antwort "darf nicht umgelegt werden"
schlaegt beim Rechnen den gewaehlten Verteilerschluessel: die Zeile wird
behandelt wie eine nicht umlagefaehige, bleibt aber in der Abrechnung sichtbar
und faellt dem Vermieter zu. `wirksamerSchluessel` in `lib/rechnen.ts`, mit
Test. Vorher war die Antwort erfasst und beim Rechnen wirkungslos.

Weiter offen bleibt das Feld im Schema. Die Erfassung schreibt noch in den
Browserspeicher (ADR 0019), deshalb faellt es erst mit dem Umzug in die
Datenbank an.
