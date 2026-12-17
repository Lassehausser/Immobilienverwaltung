import { defineConfig } from 'vitest/config';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Vitest liest .env nicht von selbst. Eine Bibliothek dafuer waere nach
// ADR 0005 freigabepflichtig, also wird die Datei hier von Hand gelesen.
// Die Werte landen ausschliesslich im Testprozess.
function ladeEnv(datei: string) {
  if (!existsSync(datei)) return;
  for (const zeile of readFileSync(datei, 'utf8').split('\n')) {
    const treffer = zeile.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!treffer) continue;
    const [, name, roh] = treffer;
    if (process.env[name] !== undefined) continue; // Umgebung schlaegt Datei
    process.env[name] = roh.trim().replace(/^["']|["']$/g, '');
  }
}

ladeEnv('.env.test');
ladeEnv('.env');

// Auch Tests direkt neben dem Code, nicht nur unter __tests__. Sonst
// findet der Waechter eine Datei, die vitest anschliessend ignoriert.
//
// `components/` und `app/` stehen seit dem 2026-09-15 mit drin. Vorher
// sammelte diese Liste allein aus `tests/` und `lib/`, und beide gehoeren
// nach CODEOWNERS dem Gruender: eine Pruefung der Oberflaeche liess sich
// damit nirgends ablegen, wo sie auch laeuft. Ein Test unter `components/`
// war nicht verboten, er war tot. Jetzt gehoert jede Pruefung der
// Oberflaeche dem, der die Oberflaeche baut.
//
// `scripts/pruefe-stand.mjs` zaehlt `testdateien` weiterhin nur unter
// `lib/` und `tests/`. Das ist Absicht und bleibt: die Momentaufnahme
// zaehlt den Kern, nicht die Oberflaeche.
//
// Seit dem 2026-10-06 steht hier die Liste der Ordner und nicht mehr ein
// `include` im Kopf: die Gruppen unten erben den Kopf, und Vitest haengt Listen
// beim Erben aneinander. Jede Gruppe saehe sonst wieder alle Dateien.
const TESTORDNER = ['tests', 'lib', 'components', 'app'];

// Die Gruppe ergibt sich aus dem Inhalt der Datei, nicht aus einer Liste:
// eine neue Testdatei landet ohne Zutun in der richtigen.
//
// datenbank: jeder Test, der die Datenbank anfasst, verlangt ISOLATIONSTEST=ja
//   (ADR 0016, 0017). Er laeuft in der CI erst, wenn die Datenbank steht.
// isoliert: ersetzt Module, Umgebungsvariablen, Zeit oder globale Werte. Das
//   bliebe im Prozess fuer die naechste Datei stehen, also eigener Prozess.
// rein: alles andere. Laeuft ohne Isolation, laedt das Programm also einmal je
//   Testlaeufer statt einmal je Datei. Gemessen am 2026-10-06 auf einem M2:
//   Laden 44 s statt 4,5 s ueber alle Dateien; ohne die Gruppe `isoliert`
//   scheiterten dabei drei Dateien mit vi.mock.
// Gesucht wird der Zugriff auf die Variable, nicht das Wort: ein Kommentar
// darf sie nennen, ohne die Datei zum Datenbanktest zu machen.
const DATENBANK = /process\.env\.ISOLATIONSTEST\b/;
const GLOBAL =
  /vi\.(mock|doMock|stubEnv|stubGlobal|useFakeTimers|spyOn|resetModules|setSystemTime)\b|process\.env\.[A-Z_]+\s*=[^=]|delete process\.env|globalThis\.\w+\s*=[^=]/;

function testdateien(): string[] {
  return TESTORDNER.filter((ordner) => existsSync(ordner)).flatMap((ordner) =>
    (readdirSync(ordner, { recursive: true }) as string[])
      .filter((pfad) => pfad.endsWith('.test.ts') && !pfad.split(sep).includes('node_modules'))
      .map((pfad) => join(ordner, pfad).split(sep).join('/')),
  );
}

const gruppen = { rein: [] as string[], isoliert: [] as string[], datenbank: [] as string[] };
for (const datei of testdateien()) {
  const text = readFileSync(datei, 'utf8');
  if (DATENBANK.test(text)) gruppen.datenbank.push(datei);
  else if (GLOBAL.test(text)) gruppen.isoliert.push(datei);
  else gruppen.rein.push(datei);
}

// Ein Pfad als Muster: Klammern wie in app/api/belege/[id]/ waeren sonst
// Zeichenklassen. Eine leere Gruppe bekommt ein Muster, das nichts trifft,
// weil eine leere Liste die Voreinstellung zurueckholt.
function alsMuster(dateien: string[]): string[] {
  if (dateien.length === 0) return ['__keine_datei__'];
  return dateien.map((d) => d.replace(/[[\]{}()*?!+@]/g, '\\$&'));
}

export default defineConfig({
  // Dasselbe Kuerzel wie in tsconfig.json, damit Tests und Anwendung gleich
  // importieren.
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  test: {
    // Anmeldungen und Aufraeumen brauchen mehr als die Voreinstellung.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Drei Gruppen, damit die CI die Tests ohne Datenbank laufen lassen kann,
    // waehrend die Datenbank noch startet. `npx vitest run` ohne `--project`
    // faehrt alle drei, lokal aendert sich also nichts. Siehe die Schritte
    // "Tests ohne Datenbank" und "Tests mit Datenbank" in pruefe.yml.
    projects: [
      { extends: true, test: { name: 'rein', include: alsMuster(gruppen.rein), isolate: false } },
      { extends: true, test: { name: 'isoliert', include: alsMuster(gruppen.isoliert) } },
      // Vor jeder Datei: nie gegen die Datenbank der Tester (#1425).
      { extends: true, test: { name: 'datenbank', include: alsMuster(gruppen.datenbank), setupFiles: ['tests/datenbank-ziel.mjs'] } },
    ],
  },
});
