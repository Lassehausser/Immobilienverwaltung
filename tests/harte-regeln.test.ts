// Die Grenze zwischen Oberflaeche und Schluesselraum, ADR 0045.
//
// Geprueft wird das Pruefskript, nicht der Baum. Der Baum haelt die Grenze
// heute ohne Zutun ein — es gibt weder lib/server/ noch app/api/ noch ein
// einziges process.env unter app/ oder lib/. Genau deshalb entsteht die
// Pruefung jetzt: waere sie erst in drei Monaten gebaut, liefe sie beim
// ersten Mal gegen bestehenden Code rot, und dann wird sie abgeschwaecht
// statt der Code geaendert.
//
// Der Aufruf geht ueber `--text <pfad>` mit dem Inhalt auf stdin. Echte
// Verstossdateien im Baum abzulegen ginge nicht: eine Datei app/verstoss.tsx
// waere selbst ein Verstoss und machte jeden anderen Lauf rot.

import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const SKRIPT = 'scripts/pruefe-harte-regeln.mjs';

/** Exit-Code und Meldung des Skripts fuer einen gedachten Dateiinhalt. */
function pruefe(pfad: string, inhalt: string): { code: number; meldung: string } {
  try {
    // stdio ausdruecklich auf pipe: sonst landet die Fehlermeldung des
    // Skripts im Testprotokoll, und ein gruener Lauf sieht aus wie ein roter.
    execFileSync('node', [SKRIPT, '--text', pfad], {
      input: inhalt,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return { code: 0, meldung: '' };
  } catch (e) {
    const f = e as { status?: number; stderr?: string };
    return { code: f.status ?? 1, meldung: f.stderr ?? '' };
  }
}

describe('Pruefung 1: Geheimnisse nur im Schluesselraum', () => {
  it('weist process.env in der Oberflaeche ab', () => {
    const { code, meldung } = pruefe('app/einstellungen.tsx', 'const k = process.env.GEHEIM;');
    expect(code).toBe(1);
    expect(meldung).toContain('liest process.env');
  });

  it('weist process.env auch in einer Durchreiche ab', () => {
    expect(pruefe('app/api/x/route.ts', 'const k = process.env.GEHEIM;').code).toBe(1);
  });

  it('weist process.env ausserhalb des Schluesselraums unter lib/ ab', () => {
    expect(pruefe('lib/katalog.ts', 'const k = process.env.GEHEIM;').code).toBe(1);
  });

  it('laesst process.env unter lib/server/ zu', () => {
    expect(pruefe('lib/server/supabase.ts', 'const k = process.env.GEHEIM;').code).toBe(0);
  });

  // scripts/ und tests/ lesen zu Recht .env. Waeren sie im Geltungsbereich,
  // waere die Pruefung am ersten Tag rot und damit wertlos.
  it('laesst Skripte und Tests unberuehrt', () => {
    expect(pruefe('scripts/lege-testnutzer-an.mjs', 'process.env.DIENST').code).toBe(0);
    expect(pruefe('tests/isolation.test.ts', 'process.env.DIENST').code).toBe(0);
  });

  // NEXT_PUBLIC_ steht ohnehin im ausgelieferten Buendel. Eine Regel, die es
  // verbietet, schuetzt nichts und zwingt nur dazu, jede Schalterstellung
  // ueber den Server zu holen.
  it('laesst NEXT_PUBLIC_ in der Oberflaeche zu', () => {
    const inhalt = 'const m = process.env.NEXT_PUBLIC_API_MODUS ?? "mock";';
    expect(pruefe('app/anbindung/index.ts', inhalt).code).toBe(0);
    expect(pruefe('app/anbindung/http.ts', 'process.env["NEXT_PUBLIC_API_BASIS"]').code).toBe(0);
  });

  // Die Ausnahme gilt je Datei nur, wenn jede Fundstelle sie erfuellt. Sonst
  // genuegte eine oeffentliche Variable, um einen Schluessel danebenzulegen.
  it('weist eine Datei ab, in der neben NEXT_PUBLIC_ ein Schluessel steht', () => {
    const inhalt = 'const a = process.env.NEXT_PUBLIC_API_BASIS;\nconst b = process.env.MISTRAL_API_KEY;';
    const { code, meldung } = pruefe('app/anbindung/index.ts', inhalt);
    expect(code).toBe(1);
    expect(meldung).toContain('MISTRAL_API_KEY');
    expect(meldung).not.toContain('NEXT_PUBLIC_API_BASIS');
  });

  // Ein zusammengesetzter Name ist nicht lesbar. Lieber eine Absage zu viel
  // als ein Schluessel im Buendel.
  it('weist einen zusammengesetzten Namen ab', () => {
    const { code, meldung } = pruefe('app/anbindung/index.ts', 'process.env[`TESTBESTAND_${w}_EMAIL`]');
    expect(code).toBe(1);
    expect(meldung).toContain('nicht lesbar');
  });
});

describe('Pruefung 2: die Oberflaeche kennt drei Tueren', () => {
  it('laesst katalog, modell und rechnen zu', () => {
    const inhalt = [
      "import { kostenart } from '@/lib/katalog';",
      "import { ladeBestand } from '@/lib/modell';",
      "import { rechne } from '@/lib/rechnen';",
    ].join('\n');
    expect(pruefe('app/erfassung.tsx', inhalt).code).toBe(0);
  });

  it('weist den unmittelbaren Griff in den Rechenkern ab', () => {
    const { code, meldung } = pruefe(
      'app/seite.tsx',
      "import { rechneAbrechnung } from '@/lib/abrechnung/abrechnung';",
    );
    expect(code).toBe(1);
    expect(meldung).toContain('lib/abrechnung/');
  });

  it('weist den Griff in den Belegweg und in den Schluesselraum ab', () => {
    expect(pruefe('app/seite.tsx', "import { sortiere } from '@/lib/beleg/sortierung';").code).toBe(1);
    expect(pruefe('app/seite.tsx', "import { client } from '@/lib/server/supabase';").code).toBe(1);
  });

  // Der Weg app -> rechnen -> abrechnung bleibt offen. Geprueft wird der
  // unmittelbare Import, sonst waere lib/rechnen.ts als Vertrag wertlos.
  it('laesst den mittelbaren Weg ueber rechnen offen', () => {
    expect(pruefe('lib/rechnen.ts', "import { g } from './abrechnung/geld';").code).toBe(0);
  });

  it('erkennt auch die relative Schreibweise', () => {
    expect(pruefe('app/erfassung.tsx', "import { g } from '../lib/abrechnung/geld';").code).toBe(1);
  });
});

describe('Pruefung 3: Durchreichen entscheiden nichts', () => {
  it('laesst next und lib/server zu', () => {
    const inhalt = [
      "import { NextResponse } from 'next/server';",
      "import { legeBelegAn } from '@/lib/server/belege';",
    ].join('\n');
    expect(pruefe('app/api/belege/route.ts', inhalt).code).toBe(0);
  });

  it('weist jede andere Herkunft ab', () => {
    const { code, meldung } = pruefe(
      'app/api/belege/route.ts',
      "import { sortiere } from '@/lib/beleg/sortierung';",
    );
    expect(code).toBe(1);
    expect(meldung).toContain('Durchreiche');
  });

  it('weist auch den Umweg ueber lib/modell ab', () => {
    expect(pruefe('app/api/x/route.ts', "import { m } from '@/lib/modell';").code).toBe(1);
  });

  // Bewusst keine Zeilenzahlgrenze: eine Route mit Groessenpruefung und
  // Multipart hat schnell fuenfzig Zeilen und entscheidet trotzdem nichts.
  it('misst die Herkunft und nicht die Laenge', () => {
    const lang = [
      "import { NextResponse } from 'next/server';",
      "import { legeBelegAn } from '@/lib/server/belege';",
      ...Array.from({ length: 80 }, (_, i) => `// Zeile ${i}`),
    ].join('\n');
    expect(pruefe('app/api/belege/route.ts', lang).code).toBe(0);
  });
});

// Der Anlass steht in der Pruefung selbst: am 2026-09-12 kam ein rohes
// NUL-Byte in app/anbindung/mock.ts und stand vierzig Stunden auf main, ohne
// dass etwas rot wurde. Die Faelle hier sind der echte Fall und seine
// Nachbarn: Escape-Sequenzen und die drei erlaubten Steuerzeichen bleiben zu,
// sonst waere die Pruefung am ersten Tag rot.
//
// Jedes Steuerzeichen steht hier als Escape-Sequenz und nie als rohes Byte.
// Eine Testdatei, die es roh traegt, wiese diese Pruefung selbst ab. Beim
// Schreiben genau dieser Faelle ist das einmal passiert, und die Pruefung hat
// es im selben Zug gemeldet.
describe('Pruefung 4: keine rohen Steuerzeichen in einer Textdatei', () => {
  it('weist ein rohes NUL ab und nennt die Stelle', () => {
    // Die Zeile aus mock.ts, die den Anlass gab, Zeichen fuer Zeichen.
    const inhalt = 'const latin = (s) => s.replace(/[^\u0000-ÿ]/g, "?");\n';
    const { code, meldung } = pruefe('app/anbindung/mock.ts', inhalt);
    expect(code).toBe(1);
    expect(meldung).toContain('0x00');
    expect(meldung).toContain('Zeile 1');
  });

  it('laesst dieselbe Zeile als Escape-Sequenz zu', () => {
    const inhalt = 'const latin = (s) => s.replace(/[^\\x00-\\xFF]/g, "?");\n';
    expect(pruefe('app/anbindung/mock.ts', inhalt).code).toBe(0);
  });

  it('laesst Tabulator, Zeilenumbruch und Wagenruecklauf zu', () => {
    expect(pruefe('lib/katalog.ts', 'const a = 1;\n\tconst b = 2;\r\n').code).toBe(0);
  });

  it('weist auch die uebrigen Steuerzeichen ab', () => {
    expect(pruefe('lib/katalog.ts', 'const a = 1;\u0007\n').code).toBe(1);
    expect(pruefe('lib/katalog.ts', 'const a = 1;\u007f\n').code).toBe(1);
  });

  // Als einzige der vier Pruefungen gilt diese ueberall: ein solches Byte in
  // scripts/, tests/ oder docs/ macht dieselbe Datei fuer grep unauffindbar.
  it('prueft auch ausserhalb von app/ und lib/', () => {
    expect(pruefe('docs/fachwissen/umlage.md', 'Ein Satz.\u0000\n').code).toBe(1);
    expect(pruefe('scripts/karte.mjs', 'const a = 1;\u0000\n').code).toBe(1);
  });

  // app/favicon.ico traegt 14051 NUL-Bytes zu Recht.
  it('nimmt Binaerdateien an ihrer Endung aus', () => {
    expect(pruefe('app/favicon.ico', '\u0000\u0001\u0002').code).toBe(0);
    expect(pruefe('public/bild.png', '\u0000\u0001\u0002').code).toBe(0);
  });
});

// ADR 0400, Issue #1179 Punkt 3: Modellaufrufe stehen in lib/server/modell.ts,
// daneben nur in den zwei Messskripten.
describe('Pruefung 5: Modellaufrufe nur an einem Ort', () => {
  const sdk = "import { Mistral } from '@mistralai/mistralai';";

  it('laesst modell.ts und die zwei Messskripte zu', () => {
    expect(pruefe('lib/server/modell.ts', sdk).code).toBe(0);
    expect(pruefe('scripts/messe-extraktion.mjs', sdk).code).toBe(0);
    expect(pruefe('scripts/messe-einordnung.mjs', sdk).code).toBe(0);
  });

  it('weist den Import des SDK anderswo ab', () => {
    const { code, meldung } = pruefe('lib/server/belege.ts', sdk);
    expect(code).toBe(1);
    expect(meldung).toContain('ruft das Lesemodell auf');
    expect(pruefe('scripts/messe-neu.mjs', sdk).code).toBe(1);
    expect(pruefe('lib/beleg/art.ts', "const { Mistral } = await import('@mistralai/mistralai');").code).toBe(1);
  });

  it('weist die Adresse des Anbieters in einer Zeichenkette ab', () => {
    const { code, meldung } = pruefe('scripts/abfrage.mjs', "await fetch('https://api.mistral.ai/v1/ocr', {});");
    expect(code).toBe(1);
    expect(meldung).toContain('die Adresse des Anbieters');
  });

  // Das Wort allein ruft nichts auf: Modellnamen und Kommentare bleiben.
  it('laesst den Namen in Kommentaren und Modellnamen zu', () => {
    expect(pruefe('lib/beleg/bloecke.ts', "// Antwort von mistral-ocr-4-1, siehe api.mistral.ai\nconst m = 'mistral-ocr-4-1';").code).toBe(0);
  });

  it('prueft Tests nicht', () => {
    expect(pruefe('tests/modell.test.ts', sdk).code).toBe(0);
  });
});

describe('Pruefung 6: kein Dienstschluessel im Code der Anwendung (ADR 0463)', () => {
  it.each([
    ['lib/server/x.ts', 'const k = process.env.SUPABASE_SERVICE_ROLE_KEY;'],
    ['lib/server/x.ts', "const rolle = 'service_role';"],
    ['lib/server/x.ts', 'await client.auth.admin.listUsers();'],
    ['app/api/x/route.ts', 'await client.auth .admin.deleteUser(id);'],
    ['components/x.tsx', 'const k = SUPABASE_SERVICE_ROLE_KEY;'],
  ])('weist %s mit „%s“ ab', (pfad, inhalt) => {
    const { code, meldung } = pruefe(pfad, inhalt);
    expect(code).toBe(1);
    expect(meldung).toContain('ADR 0463');
  });

  it('laesst Skripte und Tests den Schluessel weiter benutzen', () => {
    expect(pruefe('scripts/x.mjs', 'const k = process.env.SUPABASE_SERVICE_ROLE_KEY;').code).toBe(0);
    expect(pruefe('tests/x.test.ts', 'const k = process.env.SUPABASE_SERVICE_ROLE_KEY;').code).toBe(0);
  });

  it('das deutsche Wort im Kommentar ist kein Treffer', () => {
    expect(pruefe('lib/server/x.ts', '// Kein Dienstschluessel hier.\nexport const x = 1;').code).toBe(0);
  });
});

describe('Bestand', () => {
  it('haelt der heutige Baum die Grenze ein', () => {
    // Kein try: schlaegt der Lauf fehl, soll die Meldung des Skripts im
    // Testprotokoll stehen.
    const ausgabe = execFileSync('node', [SKRIPT, '--alle'], { encoding: 'utf8' });
    expect(ausgabe).toContain('Grenze zum Schluesselraum eingehalten');
  });

  it('traegt keine versionierte Datei ein rohes Steuerzeichen', () => {
    const ausgabe = execFileSync('node', [SKRIPT, '--alle'], { encoding: 'utf8' });
    expect(ausgabe).toContain('keine rohen Steuerzeichen');
  });

  it('ruft das Modell nirgends ausser an den erlaubten Orten auf', () => {
    const ausgabe = execFileSync('node', [SKRIPT, '--alle'], { encoding: 'utf8' });
    expect(ausgabe).toContain('Modellaufrufe nur in modell.ts');
  });
});
