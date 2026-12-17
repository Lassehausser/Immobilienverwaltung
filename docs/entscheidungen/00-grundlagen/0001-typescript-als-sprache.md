---
id: 0001
titel: Anwendung wird in TypeScript geschrieben
status: ersetzt
datum: 2026-08-05
bereich: grundlagen
betrifft:
  - tsconfig.json
grundlage: []
verwandt: [0002, 0004]
ersetzt:
geprueft: entfaellt
---

## Kontext

Gründer ohne Programmiererfahrung. Bisherige Automatisierungen wurden vollständig
von KI-Werkzeugen erzeugt, ohne dass Code gelesen oder geschrieben wurde. Zwölf
Wochen Vollzeit bis zum MVP. Ein Senior Engineer soll später dazukommen.

## Entscheidung

Die Anwendung wird in TypeScript im `strict`-Modus geschrieben, mit Next.js
(App Router) und Vercel als Laufzeitumgebung.

## Begründung

Zwei Kriterien entscheiden, weil der Gründer Code nicht liest und die Werkzeuge
damit die gesamte Ingenieursschicht stellen.

Erstens: Next.js mit TypeScript und Supabase ist die am dichtesten dokumentierte
Kombination. Agentische Werkzeuge haben dort die engsten Korrekturschleifen. Das
bestimmt direkt, ob der MVP in zwölf Wochen steht.

Zweitens: `strict` läuft standardmäßig und ersetzt einen Teil des Code-Reviews,
das nicht stattfinden kann. Eine Prüfung, die von sich aus läuft, ist hier mehr
wert als eine bessere, die eingeschaltet werden muss.

Dazu eine Sprache für Frontend, Backend und Skripte statt zwei Ökosysteme.

## Verworfene Alternativen

**Python (FastAPI).** Besser bei Geldarithmetik (`Decimal` in der
Standardbibliothek) und deutlich besser bei Dokumentenverarbeitung (pdfplumber,
OpenCV, camelot). Ausgefallen, weil ein Vision-Modell die Extraktion übernimmt und
damit beide Vorteile für die MVP-Phase entwertet, und weil die Typkopplung zum
Datenbankschema schwächer ist als `supabase gen types`.

**C# / .NET.** Beste Geldarithmetik der Kandidaten, erstklassige Migrationen.
Ausgefallen wegen schwächerer KI-Unterstützung und weil Supabase-Auth, Storage und
RLS-Integration selbst gebaut werden müssten.

**PHP / Laravel.** Schnellster Weg zu CRUD-Oberflächen (Filament), größter
Talentpool. Ausgefallen wegen fehlender Typprüfung im Kern, was bei
KI-generiertem Code schwerer wiegt als bei handgeschriebenem.

## Folgen

JavaScript hat keinen Dezimaltyp. Daraus folgt ADR 0004.

Werkzeugkettenfehler (Modulauflösung, ESM/CommonJS, Versionskonflikte) sind in
diesem Ökosystem häufig. Sie scheitern laut und sind damit das kleinere Übel
gegenüber stillen Typfehlern.

HEIC-Verarbeitung ist in Node schwächer als in Python. Konvertierung erfolgt im
Browser vor dem Upload.

2026-10-29: Ersetzt durch ADR 0439. Die Laufzeitumgebung ist Fly statt
Vercel. TypeScript im `strict`-Modus und Next.js gelten dort unverändert
weiter.

## Offene Punkte

Falls die Modellextraktion bei realen Verwalterformaten zu unzuverlässig ist,
kommt ein separater Python-Dienst für deterministische Tabellenextraktion daneben.
Die Schnittstelle (Bytes rein, JSON raus) ist dafür sauber zu halten.

2026-09-01: **Die HEIC-Frage ist konkret geworden.** Der gewählte Anbieter
(ADR 0036) nimmt PDF, PNG, JPEG, TIFF, BMP, GIF, WEBP und AVIF direkt an, HEIC
nicht. Damit ist es genau ein Format, das umgewandelt werden muss, und nicht
viele — ein allgemeiner Umwandler wird nicht gebraucht.

Der Satz oben, die Umwandlung geschehe im Browser, bleibt richtig, braucht aber
eine Bibliothek: Safari decodiert HEIC von sich aus, Chrome und Firefox nicht.
Die Wahl ist nach ADR 0005 freigabepflichtig und fällt mit dem Upload-Weg an,
nicht vorher.

Die Messstrecke wandelt bis dahin mit `sips` um, das macOS mitbringt. Das ist
ausdrücklich kein Produktweg: es läuft nur auf einem Mac und nur auf der
Kommandozeile.
