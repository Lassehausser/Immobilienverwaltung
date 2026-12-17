---
id: 0476
titel: Rohrreinigung ist eine Kostenart mit Rückfrage, vorgeschlagen als nicht umlegbar; Ersatzteile und der Ersatz eines Rauchwarnmelders sind Instandhaltung; die Erklärsätze stehen im Produkt ohne Zusatz „ungeprüft“
status: entschieden
datum: 2026-11-09
bereich: fachlogik
betrifft:
  - supabase/migrations/0152_kostenart_rohrreinigung.sql
  - lib/katalog.ts
  - lib/beleg/zuordnung-worte.json
  - lib/kostenart-suchwoerter.json
  - lib/belegvorbelegung.ts
  - lib/meldungen.ts
  - components/kostenartwahl.tsx
  - docs/fachwissen/rohrreinigung-und-ersatzteile.md
grundlage:
  - "§ 1 Abs. 1 BetrKV"
  - "§ 1 Abs. 2 Nr. 2 BetrKV"
  - "§ 2 Nr. 17 BetrKV"
  - "BGH, Urteil vom 07.04.2004 – VIII ZR 167/03"
  - "BGH, Urteil vom 05.10.2022 – VIII ZR 117/21"
  - "BGH, Urteil vom 11.05.2022 – VIII ZR 379/20"
  - "AG Gelsenkirchen, Urteil vom 21.05.2021 – 202 C 181/20"
  - "AG Lichtenberg, Urteil vom 30.01.2003 – 10 C 281/02"
verwandt: [0015, 0034, 0214, 0317, 0334, 0475]
ersetzt:
geprueft: nein
---

## Kontext

Testlauf vom 2026-11-09 (Issue #1603). Für eine Rechnung eines
Rohrreinigungsbetriebs hatte der Katalog keine Kostenart; der Vermieter
fragte, was das für eine sei, und nahm „Instandhaltung“. An einer Rechnung
über den Austausch eines defekten Rauchwarnmelders („Gerätepauschale mit
Ersatzgerät“) passte der Hinweis „Miete ist nicht umlegbar“ nicht. Auf einer
Sanitärrechnung standen Ersatzteile, die nichts erkannte. Und die Suche der
Kostenartwahl fand die Wohngebäudeversicherung unter diesem Wort nicht.

Recherchiert am 2026-11-09, nicht anwaltlich geprüft; die Aussagen mit
Quelle und Prüfstatus stehen in
`docs/fachwissen/rohrreinigung-und-ersatzteile.md`.

Lasse hat am 2026-11-09 entschieden: die Frage zur Rohrreinigung erklärt,
wann umgelegt werden darf, und bietet „umlegbar“ und „nicht umlegbar“ an;
ohne andere Angabe im Dokument wird aufs ganze Haus verteilt; die
Rohrreinigung „als nicht umlegbar abstempeln“; Ersatzteile erkennen, wenn
möglich, und als nicht umlegbar betiteln; beim Rauchwarnmelder beide Zeilen
Instandhaltung. Zum Erklärtext: „wir schreiben es so rein, als ob es
rechtlich geprüft ist“ — im Produkt ohne den Zusatz „ungeprüft“.

## Entscheidung

1. **Rohrreinigung** ist eine eigene Kostenart (`rohrreinigung`, sonstige
   Betriebskosten, § 2 Nr. 17 BetrKV) mit Rückfrage
   (`klaerung_erforderlich`, ADR 0317) und dem Erklärsatz: „Eine Verstopfung
   zu beseitigen ist eine Reparatur und wird nie umgelegt. Regelmäßige,
   vorbeugende Reinigung lässt sich nur umlegen, wenn der Mietvertrag die
   Rohrreinigung ausdrücklich nennt, und auch dann ist sie umstritten.“ Die
   Vorbelegung beantwortet die Rückfrage mit „nicht umlegbar“; der Vermieter
   stellt um. Als umlegbar verteilt der Standardschlüssel aufs ganze Haus
   (Wohnfläche). Wörter: Rohrreinigung, Kanalreinigung, Abflussreinigung,
   Rohr- und Kanalreinigung, Rohr- und Kanalspülung, Verstopfung.
   Migration 0152.
2. **Ersatzteile** sind Instandhaltung. Eine Zeile, die der Fragebogen als
   Material führt (Artikelnummer, Stückzahl mit Einzelpreis, Abschnitt
   Material), wird als Instandhaltung vorgeschlagen, mit „prüfen“ und dem
   Satz: „Ersatzteile gehören zur Reparatur, und Reparaturen zahlt der
   Vermieter selbst. Umlegbar ist nur die Wartung, also Prüfen, Reinigen und
   Einstellen.“ Ein Verschleißteil einer Wartung stellt der Vermieter selbst
   um. Die Wörter Ersatzteil, Ersatzgerät, Austauschgerät, defekt und
   Störungsbeseitigung deuten auf Instandhaltung.
3. **Rauchwarnmelder**: das Ersatzgerät ist Instandhaltung, nie die Miete der
   Geräte. Der Hinweis an der Wartung der Rauchwarnmelder und an jeder
   Instandhaltung von Rauchwarnmeldern lautet: „Die jährliche Prüfung der
   Rauchwarnmelder kann umgelegt werden, wenn der Mietvertrag sie nennt.
   Kauf, Miete und Ersatz eines defekten Melders werden nie umgelegt.“ Die
   Funktionsprüfung „gemäß DIN 14676“ ist Wartung.
4. **Die Erklärsätze stehen im Produkt ohne den Zusatz „ungeprüft“.** Intern
   bleiben sie als recherchiert, nicht anwaltlich geprüft geführt: in
   `docs/fachwissen/` und an dieser Entscheidung (`geprueft: nein`), damit
   sie in der Karte unter „Rechtlich ungeprüft“ stehen (ADR 0034).
5. **Die Suche** der Kostenartwahl findet in beide Richtungen und ohne
   Bindestrich und Leerraum: „Wohngebäude“, „wohngeb“ und
   „Wohngebäude-Versicherung“ finden die Sachversicherung Gebäude.

## Begründung

Eine Verstopfung zu beseitigen ist nach § 1 Abs. 2 Nr. 2 BetrKV
Instandsetzung; das sagen alle gefundenen Quellen. Vorbeugende Reinigung ist
streitig: ein Amtsgericht lehnt sie ab, die Linie des BGH zur Dachrinne und
zur Prüfung der Rauchwarnmelder lässt sie als sonstige Betriebskosten zu,
wenn der Vertrag sie nennt und sie wirklich wiederkehrend anfällt. Die
Software weiß nicht, ob eine Rechnung eine turnusmäßige Reinigung oder einen
Einsatz nach einer Störung betrifft; deshalb fragt sie und schlägt die
sichere Antwort vor.

Beim Rauchwarnmelder trennt der BGH die regelmäßige Prüfung (umlegbar, wenn
vereinbart) von Anschaffung und Miete (nie). Der Ersatz eines defekten Geräts
ist Mangelbeseitigung. Ersatzteile, die einen Defekt beheben, sind nie
umlegbar; Verschleißteile einer Wartung überwiegend schon. Die Software kann
beides nicht unterscheiden, also schlägt sie das Sichere vor und lässt
umstellen.

Ein Satz mit „ungeprüft“ im Produkt sagt dem Vermieter nicht, was er tun
soll; die Prüfung gehört an die Entscheidung, nicht an die Karte (Lasse).

## Verworfene Alternativen

- **Rohrreinigung unter Entwässerung (§ 2 Nr. 3 BetrKV).** Nr. 3 nennt sie
  nicht; die Quellen ordnen sie, wenn überhaupt, unter Nr. 17 ein.
- **Rohrreinigung ohne Rückfrage als nicht umlegbar.** Verworfen: vorbeugende
  Reinigung kann umlegbar sein, und dann muss der Vermieter es sagen können.
- **Verschleißteile bis 25 Euro als Wartung erkennen.** Verworfen: die Grenze
  stammt aus einem einzelnen Amtsgericht, und den Preis je Teil liest der
  Fragebogen nicht verlässlich.
- **Den Zusatz „ungeprüft“ an jeden Satz.** Verworfen von Lasse.

## Folgen

- 2026-11-09: Katalog in `lib/katalog.ts` und Migration 0152 gleich;
  `tests/katalog.test.ts` hält beide gegeneinander. Der Hinweis an
  `rauchwarnmelder_wartung` ist ersetzt.
- 2026-11-09: An der Rechnung der Rohrreinigung des Testlaufs: Kostenart
  Rohrreinigung aus dem Gewerk im Briefkopf (ADR 0475, Punkt 2), „nicht
  umlegbar“ vorgeschlagen, eine Position, Leistungstag 08.05.2026.
- 2026-11-09: Die Wortliste der Müllbeseitigung kennt Restmüll, Biomüll,
  Restabfall, Bioabfall und Leerungsgebühr (Teil von #1192).

## Offene Punkte

- Eine Entscheidung des BGH oder eines Landgerichts zur Rohrreinigung selbst
  ist nicht gefunden; ein Kommentar zu § 2 Nr. 17 BetrKV würde zeigen, ob es
  eine herrschende Meinung gibt.
- Ob der Mietvertrag die Rohrreinigung als sonstige Betriebskosten nennt,
  liest die Software noch nicht; dann ließe sich die Rückfrage aus dem
  Vertrag vorbelegen (Issue zur Vorbelegung aus dem Mietvertrag).
- Kamerabefahrung und Dichtheitsprüfung von Grundleitungen sind nicht
  eingeordnet.
