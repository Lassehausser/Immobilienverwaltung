---
id: 0380
titel: Der Brief an den Mieter nennt jede Kostenart mit einem Namen, den Absender überall gleich und beim Messdienst dessen Abrechnung
status: entschieden
datum: 2026-10-15
bereich: produkt
betrifft:
  - lib/ausgang/betriebskostenabrechnung.ts
grundlage:
verwandt: [0145, 0246, 0371]
ersetzt:
geprueft: nein
---

## Kontext

Lasse hat die drei Abrechnungen des Testhauses Grünleswiesen 21 (Fassung vom
2026-10-13) seinem Vater geschickt. Der verwaltet seit Jahren Häuser mit
WinCasa und Objego und hat am 2026-10-15 schriftlich geantwortet. Drei seiner
Punkte betreffen, was auf dem Blatt steht. Den Lieferanten hatte ADR 0371
da schon herausgenommen.

1. **Zwei Namen für eine Kostenart.** „Warum erwähnt ihr Niederschlagswasser,
   Regenwasser - da würde ich nur eine Bezeichnung ausweisen (alles andere
   kann zu Nachfragen führen)“. Der Brief druckt den Namen des Katalogs, und
   der ist an mehreren Stellen eine Aufzählung oder eine Auswahl:
   „Gebäudereinigung und Ungezieferbekämpfung“, „Allgemeinstrom,
   Beleuchtung“, „Miete Heizkostenverteiler oder Wärmezähler“, „Messdienst:
   Ablesung, Berechnung, Aufteilung“. WinCasa und Objego schreiben in den
   mitgeschickten Abrechnungen „Allgemeinstrom“, „Treppenhausreinigung“,
   „Entwässerung“.
2. **Zwei Namen für den Absender.** Kopf und Gruß sagten „Erika und
   Max Mustermann GbR“, die Fußzeile „Max und Erika Mustermann eGbR“. Der
   Kopf kommt aus dem Profil (`anzeigename`), die Fußzeile aus dem
   Bankkonto (`inhaber_gedruckt`). Beide Angaben waren in den Daten falsch;
   dass der Brief zwei Quellen für denselben Namen hat, ist der Fehler des
   Produkts.
3. **Beim Messdienst fehlt der Verweis.** Die Gruppe „Vom Messdienst je
   Wohnung abgerechnet“ nennt Gesamtkosten und Anteil, aber nicht, wo die
   Aufteilung steht. WinCasa schreibt „Heizkosten siehe Heizk.-Abr.“ und
   „Promess: Heizkosten lt. Anlage“. Die Abrechnung des Messdienstes ist
   nach den Worten des Vaters der eine Beleg, den der Mieter ohnehin bekommt.

Lasse hat am 2026-10-15 die Umsetzung freigegeben und will sie am Produkt
abnehmen; diese Entscheidung gilt, sobald die Einreichung zusammengeführt
ist.

## Entscheidung

**Der Brief an den Mieter nennt jede Kostenart mit einem Namen, den Absender
an jeder Stelle mit demselben Namen und bei den Kosten des Messdienstes, wo
deren Aufteilung steht.**

1. **Ein Name je Kostenart.** Wo der Katalog mehr als einen Namen trägt,
   steht im Brief ein kurzer (`BRIEFNAME`): Niederschlagswasser,
   Schmutzwasser, Gebäudereinigung, Allgemeinstrom, Hausmeister,
   Gebäudeversicherung, Ablesung und Abrechnung, Gerätemiete Heizung,
   Gerätemiete Warmwasser, Gerätemiete Kaltwasser. Nur auf dem Blatt; der
   Stand, die gespeicherten Daten der Fassung und die Oberfläche behalten
   den Namen des Katalogs.
2. **Ein Absender.** Kopf, Rücksendeangabe, Gruß und Fußzeile nennen den
   Namen aus dem Profil. Heißt das Bankkonto anders, steht in der Fußzeile
   „Kontoinhaber …“ ausdrücklich dahinter, statt dass der Name des Kontos
   wie ein zweiter Name des Absenders dasteht. Bei einer Nachzahlung nennt
   der Brief über der IBAN weiter den Kontoinhaber, denn an ihn geht die
   Überweisung.
3. **Beim Messdienst der Verweis.** Der Kopf der Gruppe heißt „Vom
   Messdienst je Wohnung abgerechnet, siehe seine Abrechnung für Ihre
   Wohnung“.

## Begründung

**Ein Name, weil der Mieter jede Aufzählung als Behauptung liest.** Wer
„Ungezieferbekämpfung“ liest, fragt, welches Ungeziefer; wer „Niederschlagswasser,
Regenwasser“ liest, fragt, ob er zweimal zahlt. Der Vermieter dagegen braucht
die Aufzählung beim Zuordnen einer Rechnung: sie sagt ihm, dass der Kammerjäger
unter Gebäudereinigung gehört. Deshalb nur im Brief.

**Ein Absender, weil ein Widerspruch im Kopf eines Briefs nach einem Fehler
aussieht** und eine Abrechnung mit einem Fehler im Kopf auch im Rest
angezweifelt wird. Den Kontoinhaber ganz wegzulassen ginge nicht: er kann
berechtigt ein anderer sein, und dann muss er bei der Überweisung stimmen.

**Der Verweis beim Messdienst, weil der Anteil ohne ihn nicht nachzurechnen
ist.** Bei allen anderen Gruppen steht im Kopf, wonach verteilt wurde; beim
Messdienst stand bisher nur, dass er es getan hat.

## Verworfene Alternativen

**Den Katalog selbst umbenennen**, wie bei „Heizkosten“ mit Migration 0121.
Nicht gewählt, weil die Aufzählung dem Vermieter beim Zuordnen hilft und weil
eine Migration erst nach `db push` wirkt. Wenn Lasse ein Wort für beide Seiten
will, ist das eine neue Entscheidung; dieser Punkt fiele dann weg.

**Den Namen des Kontos überall drucken** oder ihn beim Erzeugen gegen den des
Profils prüfen und sperren. Ein abweichender Kontoinhaber ist erlaubt; sperren
hieße, eine richtige Abrechnung aufzuhalten.

**Die Abrechnung des Messdienstes dem PDF anhängen.** Wäre das Beste, verlangt
aber, die Seite je Wohnung aus dem gelesenen Dokument herauszulösen. Siehe
Offene Punkte.

**Den Satz zur Belegeinsicht wieder aufnehmen**, wie ihn WinCasa trägt. Lasse
hat ihn am 2026-10-01 gestrichen (ADR 0246). Diese Entscheidung ändert daran
nichts.

## Folgen

- 2026-10-15: Ein Brief, der schon erzeugt ist, bleibt, wie er ist. Erst eine
  neue Fassung trägt die kurzen Namen.
- 2026-10-15: Kommt eine Kostenart in den Katalog, deren Name eine Aufzählung
  ist, gehört sie in `BRIEFNAME`. Der Test prüft nur, dass jeder Eintrag einen
  Katalognamen trifft und kein Briefname doppelt ist, nicht, dass jede
  Aufzählung einen Eintrag hat.
- 2026-11-17: Der Kopf der Messdienstgruppe lautet seit ADR 0508 „Vom
  Messdienst abgerechnet, siehe die Abrechnung des Messdienstes für Ihre
  Wohnung“.

## Offene Punkte

- 2026-10-15: Ob die Abrechnung des Messdienstes für die Wohnung dem Brief
  als Anlage beigefügt werden soll, und dann vom System.
- 2026-10-15: Ob die Sätze rechtlich genügen, ist ungeprüft wie alle Texte des
  Briefs (ADR 0246).
