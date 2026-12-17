---
id: 0151
titel: Eine befristete Umlagefähigkeit wird zur Rückfrage, nicht zur Datumslogik
status: entschieden
datum: 2026-09-21
bereich: fachlogik
betrifft:
  - lib/katalog.ts
  - supabase/migrations/0050_kabelgebuehren_befristet.sql
  - docs/fachwissen/umlage.md
grundlage:
  - "§ 2 Nr. 15 BetrKV"
verwandt: [0015, 0100]
ersetzt:
geprueft: nein
---

## Kontext

Der Kostenartkatalog führt je Position ein Etikett `umlagefaehigkeit` mit den
Werten `ja`, `nein` und `klaerung_erforderlich`. Es steuert die Verteilung
nicht — es sagt dem Vermieter, woran er ist, und die Lückenprüfung nimmt alle
Positionen mit `ja` als erwartet.

Am 2026-09-21 ist bei einer Recherche zu Issue #87 aufgefallen, dass § 2 Nr. 15
BetrKV befristet ist. Kabelweitersendung, das Nutzungsentgelt für eine fremde
Antennenanlage und die laufende Grundgebühr für Breitbandanschlüsse sind nur
noch „bis zum 30. Juni 2024" umlagefähig; der Betriebsstrom und die regelmäßige
Prüfung bleiben es, und das Bereitstellungsentgelt einer
Glasfaser-Hausverteilung nach Buchstabe c ist unbefristet umlagefähig. Dazu
gilt für Anlagen, die ab dem 1. Dezember 2021 errichtet wurden, Buchstabe a
und b überhaupt nicht.

Der Katalog führte die Position mit einem schlichten `ja`. Damit bestätigte die
Software eine Umlage, die es seit über einem Jahr nicht mehr gibt — und mahnte
sie in der Lückenprüfung sogar an, wenn sie fehlte. Das ist der erste Fall, in
dem eine Katalogaussage nicht bloß unbelegt, sondern unrichtig war.

Die Befristung ist kein Einzelfall des Kabelanschlusses. Der Verordnungsgeber
hat § 2 BetrKV schon mehrfach geändert, und eine Abrechnung betrifft immer
einen Zeitraum in der Vergangenheit. Die Frage, wie der Katalog mit einer
Aussage umgeht, die nur für bestimmte Zeiträume gilt, stellt sich damit
grundsätzlich.

## Entscheidung

**Eine Position, deren Umlagefähigkeit von einem Datum abhängt, steht im
Katalog auf `klaerung_erforderlich`.** Der Klärungshinweis nennt die Frist, das
Datum und die Angaben, die der Vermieter beisteuern muss. Der Katalog fragt,
statt zu behaupten.

**Eine Datumslogik im Katalog entsteht nicht**, solange die Angaben, von denen
die Antwort abhängt, nicht vollständig im System stehen.

## Begründung

**Die Antwort hängt an drei Angaben, und eine fehlt.** Welcher der drei Fälle
gilt, entscheidet der Abrechnungszeitraum, der Inhalt der Rechnung
(Betriebsstrom oder Grundgebühr) und das Errichtungsdatum der Anlage. Den
Zeitraum kennt das System, den Rechnungsinhalt teilweise — das
**Errichtungsdatum der Anlage wird nirgends erhoben** und steht in keinem
Beleg, den der Vermieter hochlädt. Eine Automatik würde zwei Drittel raten.

**Ein falsches `ja` ist schlimmer als eine Frage.** Der Vermieter vertritt die
Auskunft der Software gegenüber seinem Mieter. Eine Rückfrage kostet ihn einen
Satz; eine falsche Zusage kostet ihn den Widerspruch und die Glaubwürdigkeit
der ganzen Abrechnung.

**Der Weg existiert schon.** `klaerung_erforderlich` ist kein neuer
Mechanismus, sondern der, den der Katalog bei Heizungswartung, Hauswart und
Abrechnungsdienst längst geht: eine Rückfrage, die der Vermieter beantwortet,
bevor die Abrechnung weitergeht. Diese Entscheidung erweitert ihn um einen
Anlass, sie erfindet nichts.

**Die Beanstandungsregel fängt den Fall nicht.**
`nicht_umlagefaehig_verteilt` feuert allein bei `umlagefaehigkeit === 'nein'`.
Eine befristete Position auf `nein` zu setzen wäre deshalb auch technisch
falsch: sie würde den Vermieter beanstanden, der für 2023 abrechnet und alles
richtig gemacht hat.

## Verworfene Alternativen

**Ein Gültigkeitszeitraum je Katalogzeile**, etwa `gilt_bis`. Der saubere Weg
für den Teil der Frage, den das System beantworten kann — er kostet eine
Spalte, eine Migration und eine Auswertung je Abrechnungszeitraum. Verworfen,
weil er nur ein Drittel löst: er trennt nicht, was auf der Rechnung steht, und
er kennt das Errichtungsdatum nicht. Eine halbe Automatik, die zwei Drittel
rät, sieht aus wie eine ganze. Bleibt möglich, sobald der Katalog Positionen
feiner führt.

**Die Position in mehrere Codes aufteilen** — Betriebsstrom, Grundgebühr,
Glasfaser-Bereitstellungsentgelt. Fachlich das Richtige und am Ende
wahrscheinlich nötig. Verworfen für jetzt, weil es die Belegzuordnung, die
Vorjahresvergleiche und die bestätigte Praxis aller bestehenden Häuser
berührt — eine Umstellung, die neben der Berichtigung eines falschen Etiketts
herliefe und sie verzögern würde. Steht als offener Punkt.

**Die Position auf `nein` setzen.** Wäre für Zeiträume ab Juli 2024 richtig und
für alle früheren falsch. Eine Abrechnung betrifft immer die Vergangenheit;
`nein` würde jeden Vermieter beanstanden, der 2023 nachträglich abrechnet.

**Nichts tun und auf Issue #87 warten.** Die Beanstandungsregeln sind stumm,
und selbst scharf geschaltet fängt keine diesen Fall. Der Fehler sitzt im
Katalog, nicht in der Prüfung.

## Folgen

- 2026-09-21: Wer eine Kabel- oder Breitbandgebühr führt, bekommt bei der
  nächsten Abrechnung eine offene Rückfrage, die vorher nicht da war. Das ist
  gewollt.
- 2026-09-21: Die Position fällt aus der Liste der erwarteten Kostenarten in
  `lib/server/pruefung.ts` heraus — die nimmt nur `umlagefaehigkeit === 'ja'`.
  Die Lückenprüfung mahnt sie also nicht mehr an. Ebenfalls gewollt.
- 2026-09-21: Migration 0050 zieht den Systemkatalog in der Datenbank nach.
  `lib/katalog.ts` und die Migration tragen denselben Wortlaut; ein Test, der
  beide gegeneinander hält, existiert nicht.
- 2026-09-21: `docs/fachwissen/umlage.md` führt die Position erstmals
  überhaupt — sie fehlte in der Tabelle, obwohl der Katalog sie kennt.

## Offene Punkte

- 2026-09-21: **Drei weitere Positionen mit `umlagefaehigkeit: 'ja'` fehlen in
  `docs/fachwissen/umlage.md`**: `aufzug`, `gebaeudereinigung`, `waschkueche`.
  Alle drei stehen im Wortlaut der Verordnung und wären sofort belegbar. Die
  Tabelle liest sich als vollständig und ist es nicht.
- 2026-09-21: **Die Aufteilung der Position in mehrere Codes** bleibt fachlich
  richtig und ist nur vertagt, siehe Verworfene Alternativen.
- 2026-09-21: ~~**Kein Test hält `lib/katalog.ts` gegen den Systemkatalog der
  Migrationen.**~~ Erledigt am selben Tag mit Issue #275.
  `tests/katalog.test.ts` liest den Systemkatalog aus allen Migrationen —
  vier `insert`, die `update`, und die Umbenennung aus 0004 — und hält jedes
  Feld gegen `KATALOG`. Beim ersten scharfen Lauf waren **zehn Felder**
  abweichend: acht, in denen der Code ärmer war, und zwei, in denen die
  Datenbank falsch lag (Migration 0052).
- 2026-09-21: Ob weitere Positionen des Katalogs eine Befristung tragen, die
  hier noch niemand gesehen hat, ist nicht geprüft. § 2 BetrKV ist mehrfach
  geändert worden.
