---
id: 0474
titel: Im Ablauf steht unter einer Frage kein Erklärtext, er gehört in den Infoknopf
status: entschieden
datum: 2026-11-09
bereich: oberflaeche
betrifft:
  - app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/bestaetigen/page.tsx
  - app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx
  - components/hinderniswege.tsx
  - components/hindernisbuendel.tsx
  - components/flaechenfrage.tsx
grundlage: []
verwandt: [0144, 0135]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0144 hat den Erklärsatz unter der Seitenüberschrift gestrichen und an
seine Stelle den Infoknopf gesetzt. Innerhalb der Seiten ist der graue
Untertext geblieben: unter Fragen, unter Zeilen, unter Feldern. In den vier
Schritten der Abrechnung (Prüfen, Kosten, Bestätigen, Abschluss) stehen am
2026-11-09 rund 35 Stellen in kleiner grauer Schrift, davon etwa zwölf
Erklärungen oder Herkunftsangaben.

Nico hat am 2026-11-09 bei der Frage nach der Personenzahl gesagt, die
Untertexte seien „erdrückend und können immer in einen Infobutton gepackt
werden“, und danach: „Das sollte in dem Flow immer so sein“. Die
Personenfrage ist mit #1592 schon so umgebaut.

## Entscheidung

**Im Ablauf steht unter einer Frage, einer Zeile oder einem Feld kein
Erklärtext. Was erklärt, steht hinter einem Infoknopf** neben der Frage oder
am Feld (`info` an `Feld`, sonst `Infoknopf` aus `components/feld.tsx`).

Erklärtext heißt: ein Satz, den man zum Antworten nicht lesen muss. Dazu
gehören Regeln („Gespeichert wird die ganze Liste …“), Begründungen, Hinweise
auf spätere Folgen, Zeiträume, die nur einordnen, und die Herkunft einer
vorgeschlagenen Zahl („aus Ihrer Abrechnung 2024“, „laut Mietvertrag“).

**Sichtbar bleibt, was kein Erklärtext ist:**

1. Ladezeilen („Prüfung läuft …“).
2. Zähler („2 von 5“).
3. Angaben, die man zum Antworten braucht: Beträge, Namen, die Liste der
   betroffenen Rechnungen.
4. Fehler am Feld und der Stand-Kasten über den Angaben.

Ein Verweis, der nur im Untertext stand (etwa „ansehen“ zum Dokument),
entfällt mit ihm; ein Infoknopf trägt Text, keinen Verweis. Wird der Weg
gebraucht, steht er als eigener Verweis an der Frage, nicht als Satz.

Die Regel gilt für die Schritte der Abrechnung und für jeden Ablauf, der
später dazukommt.

## Begründung

Dieselbe wie in ADR 0144: Erklärungen, die jeder liest, kosten alle Zeit, die
nur manche brauchen. Im Ablauf wiegt es schwerer, weil dort viele Fragen
untereinander stehen und jede ihren grauen Satz mitbringt. Was bleibt, ist
das, ohne das sich die Frage nicht beantworten lässt.

## Verworfene Alternativen

- **Je Bildschirm einzeln entscheiden.** So ist der heutige Zustand
  entstanden; jede neue Frage brachte ihren Satz wieder mit.
- **Die Herkunft einer Zahl in Klammern stehen lassen.** Nico hatte sie am
  2026-11-05 so gewollt (Personen- und Flächenfrage). Sie ist aber eine
  Einordnung, keine Angabe zum Antworten; eine Ausnahme dafür hätte die Regel
  wieder aufgeweicht.
- **Untertexte ganz streichen.** Manche Erklärung braucht ein Teil der
  Vermieter; hinter dem Knopf bleibt sie erreichbar.

## Folgen

- 2026-11-09: Die Personenliste ist mit #1592 umgebaut. Die übrigen Stellen
  in den vier Schritten folgen in einer eigenen Einreichung.
