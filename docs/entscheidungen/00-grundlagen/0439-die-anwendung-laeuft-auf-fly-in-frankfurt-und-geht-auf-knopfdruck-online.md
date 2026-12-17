---
id: 0439
titel: Die Anwendung läuft als dauerhafter Server auf Fly in Frankfurt und geht nur auf Knopfdruck online, erst die Datenbank, dann die Anwendung; TypeScript und Next.js bleiben
status: entschieden
datum: 2026-10-29
bereich: grundlagen
betrifft:
  - tsconfig.json
  - next.config.ts
  - .github/workflows/
  - app/anbindung/index.ts
  - app/api/belege/route.ts
grundlage:
  - "Vercel, Functions Limits, Abschnitt Request body size (abgerufen 2026-10-06, nach ADR 0299)"
verwandt: [0005, 0017, 0088, 0092, 0298, 0396, 0438, 0440, 0441]
ersetzt: [0001, 0299]
geprueft: entfaellt
---

## Kontext

ADR 0001 hat TypeScript im `strict`-Modus, Next.js und Vercel als
Laufzeitumgebung festgelegt. ADR 0299 hat am 2026-10-06 offen gelassen, ob die
Anwendung auf Vercel laufen kann: eine Vercel-Funktion nimmt keine Anfrage über
4,5 MB an, die Ablage nimmt Belege bis 25 MiB (ADR 0298).

Die Anwendung läuft bis heute nur unter `next dev` am Rechner. Issue #705
(Gesamtprüfung vom 2026-10-05) nennt, was für einen Betrieb fehlt:

- `next build` läuft in keiner Prüfung.
- Wie eine Migration auf die Datenbank kommt, steht nirgends. Am 2026-10-06 lag
  Migration 0094 auf `main` und war nicht eingespielt; „Prüfen“ antwortete für
  jedes Objekt mit 500.
- Ohne `NEXT_PUBLIC_API_MODUS` fällt die Anwendung still auf `mock` zurück und
  speichert im Browser.

Mit dem Testnutzer-Start (ADR 0438) muss die Anwendung online laufen. Lasse am
2026-10-29: Fly; online nur auf Knopfdruck und nach den üblichen Regeln dafür
(Antwort 4); kein fremder Dienst zur Fehlerüberwachung (Antwort 5); die
Webseite ebenfalls auf Fly (Antwort 9).

## Entscheidung

**Die Anwendung bleibt TypeScript im `strict`-Modus mit Next.js (ADR 0001).
Sie läuft als dauerhafter Server auf Fly in der Region Frankfurt, nicht als
Funktion je Anfrage.**

1. **Online nur auf Knopfdruck.** Ein neuer Stand geht über einen Lauf auf
   GitHub online, den Lasse von Hand startet. Ein Zusammenführen auf `main`
   stellt nichts online.
2. **Erst die Datenbank, dann die Anwendung.** Der Lauf spielt zuerst die
   Migrationen in die Datenbank der Tester ein, nach einem Probelauf, der
   nennt, was eingespielt würde. Erst danach geht die Anwendung online.
   Scheitert der erste Schritt, kommt der zweite nicht.
3. **Eine Migration bricht den laufenden Stand nicht.** Sie wird so
   geschrieben, dass die Anwendung von vorher mit ihr weiterläuft: Neues kommt
   zuerst dazu, Altes geht erst in einem späteren Schritt weg. Nur so ist
   zwischen Schritt 1 und Schritt 2 keine Lücke.
4. **Jede Einreichung baut die Anwendung einmal** (`next build`) in der
   Prüfung auf GitHub.
5. **Ohne gesetzten Modus bricht die Anwendung im Betrieb ab**, statt auf
   `mock` zurückzufallen.
6. **Kein fremder Dienst zur Fehlerüberwachung.** Fehler am Server stehen in
   den Protokollen von Fly, Fehler im Browser kommen über die Klickspur
   (ADR 0441).
7. **Die Webseite läuft ebenfalls auf Fly**, als eigene Anwendung neben der
   App.

## Begründung

Ein dauerhafter Server hat weder die Grenze von 4,5 MB noch das Zeitlimit
einer Funktion. Der Belegweg bleibt, wie er ist; keine Seite muss das Hochladen
umbauen. Das war der zweite Kandidat aus ADR 0299.

Knopfdruck statt Automatik, weil zwischen Eröffnen und Zusammenführen im Median
sieben Minuten liegen (`ABLAUF.md`). Ginge jedes Zusammenführen online, träfe
ein Fehler einen Tester mitten in der Sitzung.

Datenbank vor Anwendung, weil der umgekehrte Fall der vom 2026-10-06 ist: neuer
Code fragt nach einer Spalte, die es noch nicht gibt. Punkt 3 macht die
Reihenfolge erst sicher. Ohne ihn liefe der alte Code für einige Minuten gegen
ein Schema, das er nicht kennt.

Abbrechen statt `mock`, weil ein stiller Übungsmodus beim Tester gespeichert
aussieht und nichts speichert.

Kein Dienst zur Fehlerüberwachung, weil er eine neue Abhängigkeit wäre
(ADR 0005) und einen weiteren Empfänger von Daten. Für fünfzehn Konten reichen
Protokolle und Klickspur.

## Verworfene Alternativen

**Auf Vercel bleiben und die Datei direkt in die Ablage laden.** Ändert das
Hochladen auf beiden Seiten und nimmt der Annahme die Prüfung der ersten
Bytes, bevor etwas abgelegt wird (ADR 0299, erster Kandidat).

**Auf Vercel bleiben und große Belege im Browser verkleinern.** Verändert das
Original, und das Original wird gelesen (ADR 0299, dritter Kandidat).

**Online bei jedem Zusammenführen.** Siehe Begründung.

**Die Webseite auf GitHub Pages.** Kostenlos nur mit einem öffentlichen
Repository, und dann wäre die ganze Geschichte des Repositorys öffentlich.

## Folgen

ADR 0001 und ADR 0299 sind ersetzt. Die Wahl der Sprache aus ADR 0001 gilt hier
unverändert weiter; ihre Begründung steht dort.

ADR 0088 und ADR 0092 begründen mit „einer Vercel-Funktion“. Ihre Wahl hängt
nicht an Vercel, nur ihre Wortwahl.

Das Konto bei Fly legt Lasse an, mit einem Zahlungsmittel. Fly rechnet nach
Verbrauch ab.

Die Zugangsdaten der Datenbank der Tester stehen als Geheimnis bei GitHub
(für Schritt 2) und bei Fly (für die Anwendung), nie im Repository und nie in
derselben `.env` wie die der Übungsdatenbank (ADR 0017).

## Offene Punkte

Ob ein Rauchtest gegen den gebauten Server in die Prüfung gehört. Der Fall des
PDF vom 2026-10-06 (#705) wäre nur mit einem echten Aufruf aufgefallen, nicht
mit einem Bau allein.

Sieben Aufrufe gibt es nur im Nachbau (#705). Im Betrieb landen sie im
Browser. Ob sie vor dem Start angebunden oder gesperrt werden, ist nicht
entschieden.

- [x] 2026-10-30: Erledigt, die sieben Aufrufe aus dem Nachbau. Im Betrieb
  gesperrt und ausgeblendet, angebunden wird, was die Generalprobe vermisst
  (Lasse, Antwort 5; ADR 0453).
