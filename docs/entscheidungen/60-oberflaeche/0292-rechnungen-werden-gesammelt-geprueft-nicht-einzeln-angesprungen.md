---
id: 0292
titel: Rechnungen werden gesammelt geprüft, nicht nach dem Hochladen einzeln angesprungen
status: entschieden
datum: 2026-10-05
bereich: oberflaeche
betrifft:
  - app/(anwendung)/layout.tsx
  - app/(anwendung)/belege/[id]/page.tsx
  - components/lesevorgang.tsx
  - components/leseleiste.tsx
  - components/rechnungsstapel.tsx
  - app/(anwendung)/dokumente/page.tsx
verwandt: [0168, 0198, 0237, 0159, 0261]
ersetzt:
geprueft: nein
---

## Kontext

Rechnungen werden seit ADR 0198 und ADR 0237 nicht mehr in der Einrichtung
hochgeladen, sondern über `/belege/neu`. Der Lesevorgang aus ADR 0168 („Kein
Knopf wartet auf das Lesen“) wohnt aber weiter nur im Layout der Einrichtung.
Auf der Rechnungsseite liest die Seite selbst, verschluckt einen Lesefehler
(`catch {}`) und springt nach dem Lesen auf die Rechnung.

Am 2026-10-02 hat Lasse entschieden, wie mehrere Rechnungen geprüft werden
(Issue #579, Entscheidung 1): Nach dem Hochladen bleibt man auf der Seite. Ein
Knopf „Alle Rechnungen abarbeiten“ fragt vorab, ob für alle Objekte oder nur
für bestimmte, und öffnet dann einen Sammel-Prüfbildschirm. Bei einem
gewählten Objekt stehen die Rechnungen, deren Adresse keinem Objekt
zugeordnet werden konnte, unter der letzten zugeordneten, mit dem Hinweis
„Es gibt Rechnungen, deren Adresse nicht zugeordnet werden konnte – jetzt
prüfen?“.

Am 2026-10-04 wurde stattdessen der Rechnungsstapel gebaut
(`components/rechnungsstapel.tsx`, Commit 8703283): Die erste fertig gelesene
Rechnung öffnet sich, durch die weiteren klickt man unten mit „Vorherige“ und
„Nächste“. Beide Wege stehen seither nebeneinander, der zweite ohne
Entscheidung. Am 2026-10-05 hat der Projektinhaber gewählt: Es gilt Lasses Weg.

## Entscheidung

1. **Der Lesevorgang läuft über den Seiten der Anwendung**, nicht nur in der
   Einrichtung. ADR 0168 gilt damit auch für `/belege/*` und `/dokumente`:
   Kein Knopf wartet auf das Lesen, der Lauf überlebt den Wechsel zwischen den
   Seiten, und die Leseleiste sagt, was läuft. Ein Lesefehler steht in der
   Leiste, er wird nicht verschluckt.
2. **Nach dem Hochladen springt die Seite nicht.** Man bleibt auf der
   Upload-Seite. Darunter füllt sich im Takt des Lesens eine Liste „Gelesen,
   zu prüfen“.
3. **„Alle Rechnungen abarbeiten“** fragt zuerst: alle Objekte oder bestimmte.
   Danach öffnet sich der Sammel-Prüfbildschirm mit allen offenen Rechnungen
   der Auswahl: eine Karte je Rechnung, gruppiert nach Objekt, Offenes oben,
   Erledigtes unten. Nach dem Speichern geht es zur nächsten Karte.
4. **Bei einem gewählten Objekt** stehen die Rechnungen ohne zugeordnetes
   Objekt unter der letzten zugeordneten, mit dem Hinweis aus Lasses
   Entscheidung. Bei „alle Objekte“ stehen sie als eigene Gruppe am Ende.
5. **Die Rechnungsmaske wird ein Baustein**, der die Einzelseite
   `/belege/[id]` und die Karte im Sammel-Prüfbildschirm trägt. Die
   Einzelseite bleibt für den Weg aus der Dokumentliste.
6. **Der Rechnungsstapel entfällt.** Er wird mit dem Bau dieser Entscheidung
   entfernt, nicht vorher.

## Begründung

Der Stapel löst nur das Springen. Er führt den Vermieter durch die Rechnungen
eines einzigen Hochladens, in der Reihenfolge, in der sie fertig werden. Wer
seine Unterlagen in mehreren Durchgängen hochlädt oder ein Haus nach dem
anderen abarbeiten will, hat keinen Weg dazu.

Der Sammel-Prüfbildschirm arbeitet nach dem, was offen ist, und nicht nach dem
letzten Hochladen. Er hat dieselbe Form wie die Vertragsprüfung in der
Einrichtung, die der Vermieter schon kennt.

Den Lesevorgang über die Seiten zu heben, verlangt ADR 0168 schon dem Wortlaut
nach. Die Seite, für die er gebaut war, ist mit ADR 0198 entfallen. Der Weg
für Rechnungen ging nach `/belege/neu`, ohne dass der Lesevorgang mitkam. Der
verschluckte Lesefehler ist eine Folge davon.

## Verworfene Alternativen

**Den Stapel behalten und nur den Lesefehler sichtbar machen.** Am wenigsten
Arbeit. Verworfen, weil der Stapel an genau einem Hochladen hängt
(`sessionStorage` des Reiters) und das Abarbeiten je Objekt nicht kennt. Es
bliebe bei zwei Wegen, von denen einer entschieden ist und der andere gebaut.

**Nach dem Hochladen auf die erste Rechnung springen, wie vor dem
2026-10-04.** Verworfen schon am 2026-10-04: Wer drei Dateien hochlud, sah die
Seite dreimal wechseln, während er noch in der ersten las.

**Der Sammel-Prüfbildschirm ohne Auswahl der Objekte.** Einfacher, aber gegen
den Wortlaut von Lasses Entscheidung. Mit mehreren Häusern wird die Liste lang,
und die Rechnungen ohne Objekt stünden nicht dort, wo der Vermieter gerade
arbeitet.

## Folgen

- Gebaut wird in zwei Schritten. Zuerst der Lesevorgang über den Seiten mit
  der Liste auf der Upload-Seite, dann der Sammel-Prüfbildschirm mit dem
  Baustein der Rechnungsmaske. Beide gehören zu Issue #579.
- Die Kommentare in `components/lesevorgang.tsx` und `components/upload.tsx`,
  die auf „ADR 0165“ verweisen, meinen ADR 0168. Sie werden beim Bau
  berichtigt.
- Die Vorbelegung der Karte kommt aus der Lesung nach ADR 0261.
- 2026-10-13: Punkt 5 ist geändert und Punkt 4 ergänzt, durch ADR 0350
  (#1036): Die Einzelseite führt nach dem Speichern zur nächsten offenen
  Rechnung, und gezählt wird nach dem zugeordneten oder sicher erkannten
  Objekt.

- 2026-11-09: Punkte 3 und 4 sind geändert durch ADR 0477 (#1605): Die
  Rechnungen ohne Objekt stehen zuerst, auch bei bestimmten Objekten, und
  Erledigtes steht oben in der Reihenfolge des Übernehmens.

## Offene Punkte

- [ ] Was mit einer Rechnung geschieht, die weder einem Objekt zugeordnet
      noch bestätigt wird. Lasses Lösungsvorschlag in #579 lässt das offen.
- [ ] Die Kandidaten bei einer Anschrift mit mehreren Objekten zeigt die Karte
      erst, wenn der Server sie mit dem Beleg liefert (Issue #716).
