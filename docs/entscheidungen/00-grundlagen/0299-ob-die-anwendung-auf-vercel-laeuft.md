---
id: 0299
titel: Ob die Anwendung auf Vercel läuft, ist offen, weil Vercel keine Anfrage über 4,5 MB annimmt
status: ersetzt
datum: 2026-10-06
bereich: grundlagen
betrifft:
  - app/api/belege/route.ts
  - next.config.ts
grundlage:
  - "Vercel, Functions Limits, Abschnitt Request body size (abgerufen 2026-10-06)"
verwandt: [0001, 0088, 0092, 0298]
ersetzt:
geprueft: entfaellt
---

## Kontext

ADR 0001 legt Vercel als Laufzeitumgebung fest. Darauf bauen ADR 0088 und
ADR 0092 Begründungen auf („eine Vercel-Funktion“). **Am 2026-10-06 läuft die
Anwendung dort nicht.** Auf GitHub gibt es keine Bereitstellung und keine
Umgebung, im Repository keine `vercel.json`. Sie läuft unter `next dev` am
Rechner.

Vercels eigene Unterlagen nennen eine feste Grenze: eine Funktion nimmt keine
Anfrage und gibt keine Antwort über **4,5 MB**. Darüber antwortet Vercel mit
413, bevor der Code der Anwendung die Anfrage sieht. Die Grenze gilt in jedem
Tarif und lässt sich nicht einstellen.

Die Ablage nimmt Belege bis 25 MiB an (ADR 0298). Ein Handyfoto als HEIC hat
zwei bis fünf MB, ein mehrseitiger Scan als PDF oft mehr. Auf Vercel scheiterte
also ein großer Teil der echten Belege beim Hochladen, und zwar mit einer
Meldung des Hosters statt mit einer Absage der Anwendung. Dasselbe gälte für
eine Antwort über 4,5 MB, etwa eine sehr lange Belegliste.

Aufgefallen ist das in der Gesamtprüfung vom 2026-10-05 (Issue #704).

## Warum offen

Nicht mehr offen. Lasse hat am 2026-10-29 Fly gewählt, einen dauerhaften
Server in Frankfurt. Es gilt ADR 0439.

## Kandidaten

**Auf Vercel bleiben und die Datei am Server vorbeischicken.** Verworfen.

**Einen Hoster ohne diese Grenze nehmen.** Gewählt, ausgeführt in ADR 0439.
ADR 0001 ist mit ihr ersetzt.

**Auf Vercel bleiben und die Grenze annehmen.** Verworfen.

## Nächster Schritt

Keiner hier. Was zu tun ist, steht in ADR 0439.
