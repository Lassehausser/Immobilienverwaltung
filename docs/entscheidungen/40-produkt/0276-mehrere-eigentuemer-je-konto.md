---
id: 0276
titel: Ob ein Konto mehrere Eigentümer führt, denen je Objekte gehören, ist gewünscht und bewusst vertagt
status: offen
datum: 2026-10-04
bereich: produkt
betrifft: []
grundlage: []
verwandt: [0010, 0067, 0111, 0192, 0226]
ersetzt:
geprueft: entfaellt
---

## Kontext

Am 2026-10-04 hat Lasse die Einrichtung mit echten Unterlagen durchlaufen
(Issue #660, Notiz 6). Sein Wunsch: wer als Verwalter die Objekte mehrerer
Eigentümer führt, etwa einer Familiengesellschaft und mehrerer Holdings, soll
in einem Konto mehrere Unternehmen anlegen, ihnen Objekte zuordnen und darunter
die Einheiten verwalten können, ohne sich zwischen Konten hin und her
anzumelden.

Was heute gilt:

- **Ein Konto hat ein Profil.** Das Profil ist eine Privatperson oder eine
  Gesellschaft (`rechtsform`, Migration 0017, Typ `Rechtsform` in
  `lib/vertrag.ts`). Diese eine Person oder Gesellschaft ist Absender aller
  Schreiben und Abrechnungen.
- **Objekte hängen am Konto** (`benutzer_id`), nicht an einem Eigentümer. Jede
  Zugriffsregel trennt nach Konto (ADR 0010, Form nach ADR 0192).
- **Schon heute ist der, der das Konto führt, nicht immer der Eigentümer.** Im
  eigenen Bestand gehört das Objekt einer Gesellschaft, das Konto führt jemand
  anderes, und unterschrieben wird von einer dritten Person. Deshalb gilt bei
  der Prüfung, ob ein Schreiben vom Vermieter stammt, nie „Nutzer = Vermieter“
  (ADR 0226).

Lasse am 2026-10-04: als Wunsch und als ADR festhalten, gebaut wird später.

## Warum offen

Lasse hat die Frage bewusst vertagt. Sie ist kein Fehler im heutigen Stand,
sondern eine Erweiterung, und sie berührt fast alles, was nach außen geht:
Absender, Bankverbindung und Unterschrift je Schreiben, die Finanzen je
Eigentümer, später die steuerlichen Unterlagen je Eigentümer (ein späterer
Bereich nach ADR 0111). Welcher Schnitt richtig ist, lässt sich erst sagen,
wenn ein zweiter Eigentümer in einem Konto tatsächlich vorkommt.

Ein Wort steht im Weg: „Eigentümer“ heißt in den Zugriffsregeln bisher der,
dem eine Zeile gehört (ADR 0192), also das Konto. Ein fachlicher Eigentümer
eines Objekts braucht einen Namen, der damit nicht verwechselt wird.

## Kandidaten

**(a) Ein Gegenstand „Eigentümer“ je Konto.** Eine Person oder Gesellschaft,
beliebig viele je Konto; jedes Objekt gehört genau einem. Das heutige Profil
wird zum ersten Eigentümer. Absender, Bankverbindung und Unterschrift kommen
vom Eigentümer des Objekts, nicht vom Profil. Die Zugriffsregel bleibt je
Konto. Vorschlag aus Issue #660.

**(b) Ein Konto je Eigentümer, mit Wechsel ohne neue Anmeldung.** Das
Datenmodell bleibt, wie es ist; eine Person meldet sich einmal an und wählt
das Konto (ADR 0067 regelt die Anmeldung je Person). Hält Absender, Finanzen
und Zugriff ohne Umbau getrennt, verschiebt die Arbeit aber in Anmeldung und
Zugriffsregeln.

**(c) Nichts bauen.** Ein Konto je Eigentümer wie heute. Zumutbar, solange
Verwalter mit mehreren Eigentümern nicht zur Zielgruppe gehören.

Mehrere Personen in einem Konto sind eine eigene Frage und gehören zu keinem
der drei Kandidaten.

## Blockiert

Nichts heute.

## Nächster Schritt

Keiner, bis Lasse die Frage aufnimmt. Bis dahin gilt der Grundsatz aus
`AGENTS.md`: die Abstraktion nicht bauen, aber auch nicht verbauen. Konkret:
nichts Neues so an „ein Konto, ein Eigentümer“ hängen, dass es sich später nur
schwer lösen lässt — Absender und Bankverbindung eines Schreibens nicht an
mehr Stellen als heute direkt aus dem Profil lesen.

## Folgen

- 2026-10-05: Festgehalten ohne Code, in derselben Einreichung wie ADR 0275.
  Gebaut wird später.
- 2026-10-16: ADR 0389 nimmt die Frage nicht auf. Sie gibt dem Konto eine
  Liste bekannter Namen, darunter die Rolle „vertrete ich“; Briefe unter
  Vertretung gehen weiter mit dem Profil als Absender hinaus, und die
  Rechtsfrage bleibt hier und bei #660.

## Offene Punkte

- 2026-10-05: Welcher Kandidat, und wann. Siehe Issue #660.
