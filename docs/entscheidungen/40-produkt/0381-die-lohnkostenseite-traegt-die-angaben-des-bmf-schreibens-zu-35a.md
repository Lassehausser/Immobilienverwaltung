---
id: 0381
titel: Die Seite mit den Lohnkosten nach § 35a trägt die Angaben, die das BMF-Schreiben zu § 35a für Mieter verlangt, und sagt, dass der Vermieter unbar gezahlt hat
status: entschieden
datum: 2026-10-15
bereich: produkt
betrifft:
  - lib/beleg/rechnung-schema.json
  - lib/beleg/pruefung.ts
  - lib/belegvorbelegung.ts
  - lib/lohnkosten.ts
  - lib/vertrag.ts
  - lib/server/bestaetigen.ts
  - lib/server/abrechnung.ts
  - lib/abrechnung/abrechnung.ts
  - lib/abrechnung/zusammenfassen.ts
  - lib/server/ausgang.ts
  - lib/server/belege.ts
  - lib/server/rechnung-ohne-karte.ts
  - lib/beleg/verankerung.ts
  - lib/katalog.ts
  - lib/meldungen.ts
  - lib/ausgang/betriebskostenabrechnung.ts
  - app/anbindung/
  - components/rechnungsmaske.tsx
  - supabase/migrations/0131_kostenposition_lohnkosten.sql
  - docs/fachwissen/lohnkosten-35a.md
grundlage:
  - "§ 35a EStG"
  - "BMF-Schreiben vom 09.11.2016, BStBl I S. 1213, geändert durch BMF-Schreiben vom 01.09.2021, BStBl I S. 1494, Rdnrn. 20, 26, 27, 39, 40, 47 bis 49 und Anlage 2"
verwandt: [0004, 0025, 0056, 0111, 0246, 0306, 0380]
ersetzt: 0379
geprueft: nein
---

## Kontext

ADR 0379 hat am 2026-10-15 festgelegt, dass Lohnkosten von der Rechnung
gelesen werden und der Brief an den Mieter seinen Anteil daran auf einer
eigenen Seite ausweist. Punkt 6 dort beschrieb die Seite aus der
Objego-Abrechnung desselben Hauses, ohne am Text der Finanzverwaltung gelesen
zu haben, was eine solche Seite tragen muss.

Im Testlauf vom 2026-10-15 fragte Lasse, ob die Seite als Nachweis für die
Steuererklärung reicht. Gelesen wurden daraufhin am selben Tag:

- das BMF-Schreiben vom 09.11.2016 in der Fassung vom 01.09.2021, im
  Amtlichen Einkommensteuer-Handbuch 2025, Anhang 27b II;
- die Anlage 2, „Muster für eine Bescheinigung (zu Rdnr. 26)“, in den
  gleichlautenden Fassungen der Finanzverwaltungen Hessen und Thüringen.

Die Stellen stehen mit Wortlaut in `docs/fachwissen/lohnkosten-35a.md`. Für
diese Entscheidung zählen drei davon: nach Rdnr. 27 genügt dem Mieter die
Jahresabrechnung, wenn sein Anteil an den vom Vermieter **unbar gezahlten**
Aufwendungen aus ihr hervorgeht; nach Rdnr. 26 muss sie dafür die Beträge
getrennt nach Beschäftigungsverhältnissen, Dienstleistungen und
Handwerkerleistungen, den Anteil der Arbeits- und Fahrtkosten und den
individuell errechneten Anteil zeigen; nach Rdnr. 47 und 48 darf der Mieter
bei einem abweichenden Wirtschaftsjahr die ganzen Aufwendungen im Jahr der
Abrechnung ansetzen.

Lasse am 2026-10-15 zur Frage, wie „unbar gezahlt“ auf die Seite kommt:
„a“ — der Satz steht immer, und der Vermieter bestätigt ihn mit der Freigabe
der Abrechnung; nicht je Rechnung abgefragt. Und zum Vorschlag der Seite:
„ja“. Zur Einleitung zuvor: „Ein Teil Ihrer Betriebskosten sind Lohnkosten.
Diese können Sie …“, mit „angeben“ statt „absetzen“, weil ob der Mieter sie
absetzen kann, an ihm hängt.

Eine ADR gilt ganz oder ist ersetzt (ADR 0097). Diese ersetzt ADR 0379 und
führt mit, was von ihr weiter gilt; geändert ist nur Punkt 6, dazu kommt
Punkt 8.

## Entscheidung

**Nennt eine Rechnung Lohnkosten, liest das System sie, legt sie an die
Kostenzeile, und der Brief an den Mieter weist auf einer eigenen Seite aus,
welcher Teil davon auf ihn fällt — mit den Angaben, die Rdnr. 26 und 27 des
BMF-Schreibens zu § 35a für Mieter verlangen.**

1. **Gelesen, nie geschätzt.** Das Lesen einer Rechnung nimmt die Lohnkosten
   je Zeile, wenn das Blatt sie je Zeile nennt, und die Summe für die ganze
   Rechnung, wenn es nur sie nennt. Nennt das Blatt keine, gibt es keine.
   (Unverändert aus ADR 0379; Rdnr. 40 schließt eine Schätzung ausdrücklich
   aus.)
2. **An die Kostenzeile.** Jede Kostenzeile einer Rechnung trägt ihre
   Lohnkosten in Cent oder keine (`kostenposition.lohnkosten_cent`). Nennt das
   Blatt nur die Summe, bekommt sie die einzige Zeile, oder bei mehreren
   Zeilen derselben Kostenart werden sie im Verhältnis der Beträge ohne Rest
   verteilt (`verteileOhneRest`). Bei Zeilen verschiedener Kostenarten wird
   nichts verteilt. (Unverändert.)
3. **Der Vermieter sieht und ändert sie.** Die Prüfmaske der Rechnung zeigt
   Lohnkosten je Zeile als Zeile mit Haken und Stift (ADR 0306) und lässt sie
   ändern oder eintragen; bei Kostenarten, auf deren Rechnungen sie üblich
   sind (`LOHNKOSTEN_UEBLICH`), auch leer. Sie sind nie Pflicht. Eingetragene
   Lohnkosten an einer schon geprüften Rechnung sind eine Änderung und werden
   geschrieben. (Unverändert, der letzte Satz als Folge des Testlaufs.)
4. **Haushaltsnah oder Handwerk** folgt der Kostenart (`lib/lohnkosten.ts`):
   Gebäudereinigung, Gartenpflege, Hausmeister, Straßenreinigung und
   Winterdienst sind haushaltsnahe Dienstleistungen; alles andere mit
   Lohnkosten steht als Handwerkerleistung da. (Unverändert. Für die Wartung
   von Rauchwarnmeldern gestützt durch Rdnr. 20; im Übrigen ungeprüft.)
5. **Der Anteil des Mieters** ist Lohnkosten × Ihr Anteil ÷ Gesamtkosten der
   Kostenart, abgeschnitten im Rechenkern über `anteil()` (Regel 1, ADR
   0025); mehrere Rechnungen derselben Kostenart werden vor dem Verteilen
   addiert (ADR 0371). (Unverändert.)
6. **Die Seite am Ende des Briefs**, nur wenn auf den Mieter Lohnkosten
   fallen, steht für sich und trägt:
   - die Überschrift „Ihre Lohnkosten nach § 35a EStG“ und darunter „Anlage
     zur Betriebskostenabrechnung für den Zeitraum …“;
   - Vermieter mit Anschrift, Mieter mit Anschrift, Objekt und Wohnung — wie
     im Kopf des Musters der Anlage 2;
   - die Einleitung „Ein Teil Ihrer Betriebskosten sind Lohnkosten. Diese
     können Sie in Ihrer Steuererklärung angeben.“ und den Satz „Die
     aufgeführten Beträge hat der Vermieter unbar gezahlt.“;
   - je Art eine Gruppe mit der Fundstelle im Gesetz („Haushaltsnahe
     Dienstleistungen (§ 35a Abs. 2 Satz 1 Alt. 2 EStG)“, „Handwerkerleistungen
     (§ 35a Abs. 3 EStG)“), je Kostenart Gesamtbetrag, Lohnkosten und Ihr
     Anteil, darunter die Summe je Art aus dem Rechenkern;
   - Datum und Name des Vermieters;
   - den Hinweis aus dem Muster wörtlich: „Die Entscheidung darüber, welche
     Positionen im Rahmen der Einkommensteuererklärung berücksichtigt werden
     können, obliegt ausschließlich der zuständigen Finanzbehörde.“
7. **Der Messdienst bleibt beim Messdienst.** Seine Lohnkosten liest das
   System nicht; steht im Brief eine Gruppe des Messdienstes, sagt ein Satz,
   dass dessen Lohnkosten, soweit er sie ausweist, in seiner Abrechnung für
   die Wohnung stehen — auf der Seite, oder ohne Seite unter der Aufteilung.
   (Unverändert.)
8. **„Unbar gezahlt“ bestätigt der Vermieter mit der Freigabe.** Das System
   fragt es nicht je Rechnung ab. Wer eine Rechnung bar bezahlt hat, nimmt
   ihre Lohnkosten heraus, bevor er freigibt.

## Begründung

**Die Angaben aus Rdnr. 26 und 27, weil sie entscheiden, ob die Seite
reicht.** Der Mieter braucht dann keine eigene Bescheinigung, und der
Vermieter muss keine zweite ausstellen. Die Seite zeigt die Trennung nach Art,
die Arbeitskosten und den individuell errechneten Anteil; was bisher fehlte,
war die Aussage zur unbaren Zahlung.

**Für sich stehend, weil der Mieter nur diese Seite braucht.** Nach Rdnr. 49
legt er Nachweise nur auf Verlangen vor; dann soll die eine Seite genügen,
ohne dass der Brief davor beiliegen muss. Darum Vermieter, Mieter, Objekt
und Zeitraum auf der Seite selbst, wie im Kopf des Musters.

**Gesamtbetrag dazu, eine Spalte „Materialkosten“ nicht.** Rdnr. 26 verlangt
den Anteil der begünstigten Kosten, nicht die nicht begünstigten. Der
Gesamtbetrag lässt den Mieter sehen, wovon die Lohnkosten ein Teil sind; eine
fünfte Spalte machte die Seite breiter, ohne eine verlangte Angabe zu tragen.

**„Lohnkosten“ statt „Arbeitskosten“**, obwohl das Schreiben „Arbeitskosten“
sagt: der Brief, die Prüfmaske und die Rechnungen sagen „Lohnkosten“, und ein
Wort je Sache (ADR 0145) wiegt hier schwerer als das Wort der Verwaltung.
Gemeint ist dasselbe.

**Unbar gezahlt mit der Freigabe (Lasse, „a“)**, weil Rechnungen eines
Vermieters praktisch immer überwiesen werden und die Freigabe ohnehin die
Bestätigung des Vermieters ist, dass das Dokument stimmt (Regel 8). Eine
Abfrage je Rechnung kostete eine Angabe für einen Fall, der kaum vorkommt.

**„Angeben“ statt „absetzen“**, weil ob der Mieter sie absetzen kann, an
seinen Verhältnissen hängt (Höchstbeträge, Haushalt), die der Vermieter nicht
kennt; der Hinweis des Musters sagt dasselbe von Amts wegen.

## Verworfene Alternativen

**Je Rechnung „bar bezahlt“ markierbar** (Lasses Weg b). Genauer, aber eine
weitere Angabe für einen seltenen Fall.

**Eine eigene Bescheinigung nach Anlage 2 neben dem Brief.** Nach Rdnr. 27
nicht nötig, wenn die Abrechnung die Angaben trägt; zwei Dokumente mit
denselben Zahlen können auseinanderlaufen.

**Die Spalte „nicht zu berücksichtigende Materialkosten“ aus dem Muster.**
Siehe Begründung.

**Die Beträge nach Kalenderjahren teilen.** Nach Rdnr. 47 und 48 darf der
Mieter die ganzen Aufwendungen eines abweichenden Wirtschaftsjahres im Jahr
der Abrechnung ansetzen; eine andere zeitanteilige Aufteilung ist dort sogar
ausgeschlossen. Welchen Weg er nimmt, entscheidet er.

## Folgen

- 2026-10-15: Fahrtkosten zählen nach Rdnr. 39 zu den Arbeitskosten. Das
  Lesen nimmt heute nur, was als Lohnkosten dasteht; eine eigens
  ausgewiesene Anfahrt fehlt dem Mieter dann. Das ist ein eigener nächster
  Schritt.
- 2026-10-15: Ein festgehaltener Stand und eine schon erzeugte Fassung tragen
  die alte Seite; erst eine neue Fassung zeigt die neue.
- 2026-10-18: Punkt 7 gilt nur noch für einen Messdienst, der keine Lohnkosten
  je Wohnung druckt. Druckt er sie (Promess), stehen sie unverändert auf der
  Seite, mit dem Vermerk „aus der Abrechnung des Messdienstes“ und in der
  Summe nur einmal (ADR 0403, Issue #1172). Selbst verteilt wird nichts.

## Offene Punkte

- [x] 2026-10-15: Lohnkosten einmal je Rechnung eintragen und vom System auf die
  Positionen verteilen lassen, auch an einer schon geprüften Rechnung mit
  Positionen verschiedener Kostenarten (Testlauf 2026-10-15, Notizen 18 und
  30). Nicht entschieden.
  2026-10-16: Entschieden von Lasse in #1193 und am Server gebaut: ein Feld
  „Lohnkosten der Rechnung“; bei Zeilen derselben Kostenart verteilt das
  System im Verhältnis der Beträge, bei verschiedenen verteilt es nichts und
  fragt einmal (`lohnkostenDerRechnung`). Die Anzeige liegt bei Nico.
- 2026-10-15: Ob die Zuordnung zu haushaltsnah oder Handwerk über die Wartung
  der Rauchwarnmelder hinaus stimmt; Anlage 1 des Schreibens (Beispiele) ist
  noch nicht gelesen (Issue #1065, Punkt 3).
- 2026-10-15: Abschnitt A des Musters (sozialversicherungspflichtige
  Beschäftigung, etwa ein angestellter Hausmeister) kennt das System nicht.
