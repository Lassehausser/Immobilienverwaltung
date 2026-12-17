---
id: 0242
titel: Die Hausgeldabrechnung ist eine eigene Dokumentart, die wie eine Rechnung behandelt wird; je Zeile werden Gesamt und Anteil gelesen, und der Code rechnet nach, dass der Anteil übernommen ist
status: entschieden
datum: 2026-10-01
bereich: fachlogik
betrifft:
  - lib/beleg/feldverzeichnis.ts
  - lib/beleg/einordnung-schema.json
  - lib/beleg/rechnung-schema.json
  - lib/beleg/weiche.ts
  - lib/beleg/pruefung.ts
  - lib/server/bestaetigen.ts
  - lib/vertrag.ts
grundlage: []
verwandt: [0040, 0073, 0078, 0230, 0234, 0237]
ersetzt:
geprueft: nein
---

## Kontext

Nach ADR 0230 ist in eine Kostenzeile mit dem Schlüssel `miteigentumsanteile`
immer die Spalte „Ihr Anteil" der Hausgeldabrechnung zu übernehmen, nie die
Spalte „Gesamt". Ob das geschehen ist, prüft die Software nicht. Am Beispiel
aus Issue #505: Hausmeister gesamt 2.419,20 €, Anteil 500,77 € bei 207 von
1.000 Anteilen. Wer die falsche Spalte nimmt, belastet den Mieter mit fast dem
Fünffachen, die Summen gehen trotzdem auf, und keine Prüfung schlägt an. Seit
PR #521 steht auf der Belegseite ein Hinweis auf die richtige Spalte, aber ein
Hinweis prüft nichts.

Eine Hausgeldabrechnung hat heute keine eigene Dokumentart, sie wird als
`rechnung` gelesen. ADR 0073 hat das am 2026-09-09 als Lücke vermerkt und die
Entscheidung an echte Blätter gebunden. Am 2026-09-30 wurden zwei Verwalter
angesehen (#482, ADR 0230). Beide führen je Zeile „Gesamt | Ihr Anteil" und
dazu die Abrechnungsmengen.

Lasse hat am 2026-10-01 entschieden: die Hausgeldabrechnung wird in der Stufe
„Rechnungen" hochgeladen und wie eine Rechnung behandelt, weil sie der Logik
nach eine ist. In der Ablage steht sie aber als eigene Kategorie mit eigenem
Namen.

## Entscheidung

**Die Hausgeldabrechnung ist eine eigene Dokumentart, `hausgeldabrechnung`,
Kategorie `traegt_kosten`. Gelesen wird sie mit dem Fragebogen der Rechnung,
behandelt wie eine Rechnung. Je Zeile werden neben dem Anteil der
Gesamtbetrag und die beiden Mengen gelesen, und der Code rechnet nach, dass
der Anteil übernommen ist.**

Im Einzelnen:

1. **Eine Rechnung mit eigenem Namen.** Die Art wird in der Stufe „Rechnungen"
   erwartet, ist Kostenbeleg wie jede Rechnung (ADR 0078), steht unter dem
   Schalter „Rechnungen" und bekommt auf der Seite „Dokumente" ihren eigenen
   Schalter „Hausgeldabrechnung" (ADR 0237). Der Vermieter kann sie wie jede
   andere Art bestätigen (ADR 0234).
2. **Die Felder der Rechnung tragen die Hausgeldabrechnung.** Rechnungsbetrag
   sind die eigenen Gesamtkosten, also die Summe der Spalte „Ihr Anteil".
   Bereits gezahlt sind die Hausgeldvorauszahlungen, und der Zahlbetrag ist die
   Nachzahlung oder das Guthaben. Der Betrag jeder Zeile ist „Ihr Anteil".
3. **Je Zeile drei Zahlen mehr, wo sie dastehen:** der Gesamtbetrag, die
   Gesamtmenge und die eigene Menge, wörtlich vom Blatt. Das Modell liest sie,
   es rechnet nicht (Regel 3). Der Fragebogen der Rechnung bekommt die drei
   Felder für jede Rechnung, ausgewertet werden sie nur bei einer
   Hausgeldabrechnung.
4. **Der Code rechnet nach:** Gesamtbetrag mal eigene Menge geteilt durch
   Gesamtmenge, über `anteil()` in `lib/abrechnung/geld.ts`. Die Mengen werden
   dafür auf gleich viele Nachkommastellen gebracht. Eine Abweichung bis zu
   einem Cent gilt als Rundung des Verwalters. Alles darüber ist ein schwerer
   Befund an der Zeile. Steht als Anteil der Gesamtbetrag, obwohl die eigene
   Menge kleiner ist als die Gesamtmenge, sagt der Befund genau das.
5. **Die Gesamtmenge kommt von derselben Zeile**, nie vom Objekt
   (`miteigentumsanteile_gesamt`). Ein Verwalter, der nur einen Teilbereich
   abrechnet, teilt durch eine andere Zahl (ADR 0230).
6. **Beim Bestätigen wird abgewiesen**, wenn eine Kostenzeile einer
   Hausgeldabrechnung genau den Gesamtbetrag einer gelesenen Zeile trägt und
   nicht deren Anteil. Der Satz nennt beide Zahlen. Bei einer Zeile, in der
   Gesamt und Anteil gleich sind, greift das nicht.
7. **Nicht umlagefähige Zeilen** wie Instandhaltungsrücklage oder
   Verwaltervergütung liest das Modell wie jede andere Zeile mit. Ob sie
   umgelegt werden, entscheidet wie bei jeder Rechnung die Kostenart.

## Begründung

**Rechnung, weil sie es ist.** Der Verwalter stellt dem Eigentümer seine
Kosten in Rechnung, mit Betrag, Vorauszahlung und Rest. Jede Folge einer
Rechnung (Kostenbeleg, Kostenzeilen, Zuordnung, Ablage) passt unverändert.
Ein eigener Fragebogen wäre ein zweiter, der gepflegt werden muss, für ein
Dokument, das die Felder der Rechnung schon hat.

**Eigene Art, weil die Prüfung wissen muss, wann sie greift.** Gelesen als
`rechnung` stünden die drei Zahlen auch auf einer Handwerkerrechnung mit Menge,
Einzelpreis und Gesamt, und die Nachrechnung schlüge dort grundlos an. Und nur
eine eigene Art trägt den eigenen Namen in der Ablage, den Lasse will.

**Nachrechnen statt hinweisen.** Ein Hinweis verlässt sich darauf, dass ihn
jemand liest. Die Nachrechnung braucht nur, was auf dem Blatt steht, und
schlägt genau in dem Fall an, den #505 beschreibt.

**Ein Cent Spielraum.** Verwalter runden ihren Anteil, manche über einen
gerundeten Betrag je Einheit. Ein Cent fängt das, der Fehler aus #505 liegt um
Größenordnungen darüber.

## Verworfene Alternativen

**Weiter als `rechnung` lesen, ohne eigene Art.** Kein eigener Name in der
Ablage, und die Nachrechnung wüsste nicht, wann sie greifen darf.

**Ein eigener Fragebogen für die Hausgeldabrechnung.** Genauer zugeschnitten,
aber doppelt zu pflegen, und es ginge der Vorteil verloren, dass alles Weitere
sie wie eine Rechnung behandelt.

**Die Art in die Gruppe `sperrfach`, wie die eigene Abrechnung.** Dann entstünde
aus ihr nie eine Kostenzeile. Beim vermieteten Wohnungseigentum ist sie aber
der einzige Beleg über die Kosten der Wohnung.

**Die Gesamtmenge vom Objekt nehmen.** Am zweiten angesehenen Objekt steht
„1000/1000" als Schlüssel, gerechnet wird mit 586. Siehe ADR 0230.

## Folgen

- Die neue Art braucht eine Migration: `beleg_dokumentart_bekannt` und
  `beleg_bestaetigte_art_bekannt` kennen sie sonst nicht.
- Einordnung und Fragebogen der Rechnung ändern ihren Text. Das trifft jedes
  Blatt, das gelesen wird. Vor dem Zusammenführen wird an echten Blättern
  gemessen, dass gewöhnliche Rechnungen gleich gelesen werden und die drei
  neuen Felder leer bleiben.
- Die eigene Kategorie auf der Seite „Dokumente" folgt aus der Art und gehört
  der Oberfläche.

## Offene Punkte

- Die beiden Hausgeldabrechnungen vom 2026-09-30 liegen nicht im Repository.
  Ob die Einordnung sie als `hausgeldabrechnung` erkennt und die drei Zahlen
  je Zeile liest, ist an ihnen zu messen.
- Ein Verwalter, der nur Gesamtbeträge ausweist, bleibt möglich (ADR 0230).
  Dann gibt es nichts nachzurechnen, und die Zeile bleibt ohne Befund.
