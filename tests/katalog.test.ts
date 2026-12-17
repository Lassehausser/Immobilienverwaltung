// Der Kostenartkatalog und seine Orte. → ADR 0151, ADR 0183, Issue #271
//
// `lib/katalog.ts` ist die Liste, mit der der Code arbeitet;
// `supabase/migrations/0002_kostenart_katalog.sql` legt denselben Katalog in
// der Datenbank an, spaetere Migrationen ziehen ihn nach. Beide tragen
// dieselben Aussagen ueber Recht, und bis zum 2026-09-21 hielt **keine
// Pruefung sie gegeneinander** -- dasselbe Muster, das
// `scripts/typen-aktuell.mjs` fuer die Typdatei schliesst. Der Fall weiter
// unten schliesst diese Luecke.
//
// Es gab einen **dritten** Ort: `app/anbindung/typen.ts` fuehrte den Katalog
// noch einmal, und die Oberflaeche las ihn. Von dieser Pruefung war er nicht
// erfasst, und er ist stehengeblieben -- 15 Felder in 12 Positionen wichen ab,
// darunter die Kabelposition aus ADR 0151, die dort weiter auf "ja" stand. Er
// ist mit ADR 0183 entfallen; der letzte Fall dieser Datei haelt fest, dass er
// nicht wiederkommt.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANGEBOTEN, GARAGENPAUSCHALE, KATALOG, MIETSACHEN, NICHT_ANGEBOTEN, kostenart } from '@/lib/katalog';
import { BRIEFNAME } from '@/lib/ausgang/betriebskostenabrechnung';
import { KATALOG as KATALOG_ANBINDUNG, kostenart as kostenartAnbindung } from '@/app/anbindung/typen';

const MIGRATIONEN = 'supabase/migrations';

function allesSql(): string {
  return readdirSync(MIGRATIONEN)
    .filter((d) => d.endsWith('.sql'))
    .sort()
    .map((d) => readFileSync(join(MIGRATIONEN, d), 'utf8'))
    .join('\n');
}

describe('Kabel und Breitband sind befristet umlagefaehig', () => {
  /* § 2 Nr. 15 BetrKV, Buchstaben a und b, tragen je eine Frist: bis zum
     30. Juni 2024. Der Katalog sagte bis zum 2026-09-21 schlicht "ja". */
  it('fragt, statt zu behaupten', () => {
    expect(kostenart('gemeinschaftsantenne')?.umlagefaehigkeit).toBe('klaerung_erforderlich');
  });

  /* Und zwar ausdruecklich nicht `nein`. Eine Abrechnung betrifft immer die
     Vergangenheit -- fuer den Zeitraum 2023 war die Gebuehr umlagefaehig, und
     `nein` wuerde den Vermieter beanstanden, der alles richtig gemacht hat. */
  it('steht nicht auf nein, weil alte Zeitraeume weiter tragen', () => {
    expect(kostenart('gemeinschaftsantenne')?.umlagefaehigkeit).not.toBe('nein');
  });

  it('nennt im Hinweis die Frist und das zweite Datum', () => {
    const hinweis = kostenart('gemeinschaftsantenne')?.klaerungshinweis ?? '';
    expect(hinweis).toContain('1. Juli 2024');
    expect(hinweis).toContain('1. Dezember 2021');
  });

  /* `lib/server/pruefung.ts` nimmt alle Positionen mit `ja` als erwartet und
     mahnt sie an, wenn sie fehlen. Genau das hat die Software beim
     Kabelanschluss getan -- sie hat zur Umlage aufgefordert. */
  it('wird von der Lueckenpruefung nicht mehr erwartet', () => {
    const erwartet = KATALOG.filter((k) => k.umlagefaehigkeit === 'ja').map((k) => k.code);
    expect(erwartet).not.toContain('gemeinschaftsantenne');
  });
});

describe('Versicherungen in einer Zeile', () => {
  /* Die Abrechnung einer WEG-Verwaltung fuehrt Versicherungen oft als **eine**
     Position. Der Katalog kannte nur die drei Einzelarten, und eine Zeile im
     Original stand damit drei moeglichen im System gegenueber. → ADR 0189,
     Issue #357 */
  it('kennt die Sammelposition', () => {
    expect(kostenart('versicherung_gesamt')?.bezeichnung).toBe('Gesammelte Versicherungen');
  });

  /* Sie fragt, statt zu behaupten: eine Sammelzeile kann eine Police
     enthalten, die keine Betriebskosten sind -- die Rechtsschutzversicherung
     der Gemeinschaft ist der Regelfall. */
  it('steht auf Rueckfrage und nicht auf ja', () => {
    expect(kostenart('versicherung_gesamt')?.umlagefaehigkeit).toBe('klaerung_erforderlich');
  });

  /* Und ausdruecklich nicht auf `nein`. Die meisten Sammelzeilen enthalten nur
     Sach- und Haftpflichtversicherung und sind vollstaendig umlagefaehig; ein
     `nein` wuerde den Vermieter beanstanden, der alles richtig gemacht hat.
     Dasselbe Argument wie beim Kabelanschluss. */
  it('steht auch nicht auf nein', () => {
    expect(kostenart('versicherung_gesamt')?.umlagefaehigkeit).not.toBe('nein');
  });

  /* Der messbare Grund gegen `ja`: `lib/server/pruefung.ts` nimmt alle
     Positionen mit `ja` als erwartet und mahnt sie an, wenn sie fehlen. Ein
     `ja` hiesse, dass die Software jeden Vermieter auffordert, neben seinen
     drei sauber gefuehrten Einzelzeilen noch eine Sammelzeile anzulegen. */
  it('wird von der Lueckenpruefung nicht erwartet', () => {
    const erwartet = KATALOG.filter((k) => k.umlagefaehigkeit === 'ja').map((k) => k.code);
    expect(erwartet).not.toContain('versicherung_gesamt');
  });

  /* Keine BetrKV-Ziffer: welche gilt, ist genau das, was das Dokument nicht
     sagt. Nur Sach- und Haftpflicht ist § 2 Nr. 13, ein Rechtsschutzanteil ist
     nach § 1 Abs. 1 gar keine Betriebskostenposition. Muster:
     `abrechnungsdienst`, der ebenfalls null traegt und zwei Moeglichkeiten
     in `rechtsgrundlage` nennt. */
  it('traegt keine Ziffer, aber beide Moeglichkeiten als Grundlage', () => {
    expect(kostenart('versicherung_gesamt')?.betrkvZiffer).toBeNull();
    const grund = kostenart('versicherung_gesamt')?.rechtsgrundlage ?? '';
    expect(grund).toContain('§ 2 Nr. 13 BetrKV');
    expect(grund).toContain('§ 1 Abs. 1 BetrKV');
  });

  /* Eine Rueckfrage, die nicht sagt, wo die Antwort herkommt, ist keine. Die
     Aufschluesselung gibt es nur ueber Belegeinsicht. */
  it('nennt im Hinweis die Rechtsschutzpolice und die Belegeinsicht', () => {
    const hinweis = kostenart('versicherung_gesamt')?.klaerungshinweis ?? '';
    expect(hinweis).toContain('Rechtsschutzversicherung');
    expect(hinweis).toContain('§ 18 Abs. 4 WEG');
  });

  /* Die Sammelposition ist eine Ergaenzung und keine Umwidmung. Die drei
     Einzelarten bleiben, wo sie waren -- sonst braeche die Gegenueberstellung
     bei jedem Vermieter, dessen Abrechnung sie getrennt fuehrt, und genau
     dafuer wurde Migration 0006 angelegt. */
  it('laesst die drei Einzelversicherungen unangetastet', () => {
    for (const code of ['versicherung_gebaeude', 'versicherung_feuer', 'versicherung_haftpflicht']) {
      expect(kostenart(code)?.umlagefaehigkeit, code).toBe('ja');
      expect(kostenart(code)?.betrkvZiffer, code).toBe('§ 2 Nr. 13');
    }
  });

  /* Die Fachaussage steht in docs/fachwissen/umlage.md und traegt dort ihren
     Pruefstatus. Nicht anwaltlich geprueft, und das muss dort stehen -- nicht
     im Code (ADR 0034). */
  it('hat eine Fachaussage mit Pruefstatus', () => {
    const umlage = readFileSync('docs/fachwissen/umlage.md', 'utf8');
    const zeilen = umlage.split('\n').filter((z) => z.startsWith('| Gesammelte Versicherungen'));
    expect(zeilen.length).toBe(1);
    expect(zeilen[0]).toContain('ungeprueft');
  });

  /* Und die Migration traegt sie wirklich. Der Feldvergleich weiter unten
     haelt beide Orte gegeneinander; dieser Fall stellt sicher, dass es die
     Zeile in der Datenbank ueberhaupt gibt und dass sie als Systemkatalog
     angelegt ist. */
  it('kommt als Systemeintrag aus einer Migration', () => {
    expect(allesSql()).toContain("'versicherung_gesamt'");
  });
});

describe('Versicherungen als zwei Sammelarten (ADR 0486, #1644)', () => {
  /* Lasse, Notiz 22: zwoelf Arten sind zu viel. In der Auswahl stehen zwei:
     umlegbar und nicht umlegbar, jede Versicherungsart ist ein Suchwort. */
  it('fuehrt beide Sammelarten, die eine umlegbar, die andere nicht', () => {
    expect(kostenart('versicherung_umlegbar')).toMatchObject({
      bezeichnung: 'Versicherung umlegbar', betrkvZiffer: '§ 2 Nr. 13', umlagefaehigkeit: 'ja', standardSchluessel: 'wohnflaeche',
    });
    expect(kostenart('versicherung_nicht_umlegbar')).toMatchObject({
      bezeichnung: 'Versicherung nicht umlegbar', umlagefaehigkeit: 'nein', standardSchluessel: 'nicht_umlagefaehig',
    });
  });

  /* Die bisherigen Arten bleiben im Katalog, damit Abgelegtes und die
     Rechentests weiter stimmen, und werden nicht mehr angeboten. */
  it('bietet die bisherigen Versicherungsarten nicht mehr an und behaelt sie', () => {
    const alt = ['versicherung_gebaeude', 'versicherung_feuer', 'versicherung_haftpflicht', 'versicherung_gesamt'];
    expect([...NICHT_ANGEBOTEN].sort()).toEqual([...alt].sort());
    for (const code of alt) {
      expect(kostenart(code), code).toBeDefined();
      expect(ANGEBOTEN.map((k) => k.code), code).not.toContain(code);
    }
    expect(ANGEBOTEN.map((k) => k.code)).toEqual(KATALOG.map((k) => k.code).filter((c) => !NICHT_ANGEBOTEN.has(c)));
  });

  /* `lib/server/pruefung.ts` erwartet im Fall ohne Praxis und Vorjahr die
     angebotenen Arten mit `ja`: die Sammelart, nicht mehr die drei alten. */
  it('laesst die Lueckenpruefung nur Angebotenes erwarten', () => {
    const erwartet = ANGEBOTEN.filter((k) => k.umlagefaehigkeit === 'ja').map((k) => k.code);
    expect(erwartet).toContain('versicherung_umlegbar');
    for (const code of NICHT_ANGEBOTEN) expect(erwartet).not.toContain(code);
    expect(readFileSync('lib/server/pruefung.ts', 'utf8')).toMatch(/ANGEBOTEN\.filter\(\(k\) => k\.umlagefaehigkeit === 'ja'\)/);
  });

  /* Im Brief an den Mieter heisst die umlegbare Sammelart „Versicherungen“. */
  it('heisst im Brief „Versicherungen“', () => {
    expect(BRIEFNAME['Versicherung umlegbar']).toBe('Versicherungen');
  });
});

describe('Nutzerwechselgebuehr, Schornsteinfegerarbeiten und sonstige Betriebskosten (ADR 0486)', () => {
  /* Der Vermieter traegt sie, auch wenn der Mietvertrag sie nennt (BGH VIII
     ZR 19/07, recherchiert, nicht geprueft). */
  it('fuehrt die Nutzerwechselgebuehr als nicht umlagefaehig', () => {
    expect(kostenart('nutzerwechselgebuehr')).toMatchObject({
      bezeichnung: 'Nutzerwechselgebühr', umlagefaehigkeit: 'nein', standardSchluessel: 'nicht_umlagefaehig',
    });
    expect(kostenart('nutzerwechselgebuehr')?.rechtsgrundlage).toContain('VIII ZR 19/07');
  });

  it('nennt die Schornsteinreinigung Schornsteinfegerarbeiten und behaelt den Code', () => {
    expect(kostenart('schornsteinfeger')?.bezeichnung).toBe('Schornsteinfegerarbeiten');
  });

  it('sagt bei den sonstigen Betriebskosten, dass der Mietvertrag sie einzeln nennen muss', () => {
    expect(kostenart('sonstige_betriebskosten')?.klaerungshinweis)
      .toBe('Sonstige Betriebskosten lassen sich nur umlegen, wenn der Mietvertrag sie einzeln nennt. Steht nur eine Summe ohne Aufschlüsselung da, ist keine Umlage möglich.');
  });

  it('hat zu jeder neuen Art eine Fachaussage mit Pruefstatus', () => {
    const umlage = readFileSync('docs/fachwissen/umlage.md', 'utf8').split('\n');
    for (const name of ['| Versicherung umlegbar', '| Versicherung nicht umlegbar', '| Nutzerwechselgebühr']) {
      const zeilen = umlage.filter((z) => z.startsWith(name));
      expect(zeilen.length, name).toBe(1);
      expect(zeilen[0], name).toContain('ungeprueft');
    }
  });
});

describe('Eine Rueckfrage ohne Frage ist keine', () => {
  it('gibt jeder Position mit Klaerungsbedarf einen Hinweis', () => {
    for (const k of KATALOG.filter((k) => k.umlagefaehigkeit === 'klaerung_erforderlich')) {
      expect(k.klaerungshinweis, k.code).not.toBeNull();
      expect((k.klaerungshinweis ?? '').length, k.code).toBeGreaterThan(20);
    }
  });
});

/**
 * Der Systemkatalog, wie die Migrationen ihn anlegen.
 *
 * Bewusst nachgebaut und nicht aus einer Bibliothek geholt: es ist genau so
 * viel SQL, wie `0002` bis `0052` brauchen -- vier `insert`, ein paar
 * `update`, und eine Umbenennung (Migration 0004 zieht einen Tippfehler
 * gerade). Mehr kann dieser Leser nicht, und mehr steht dort auch nicht.
 *
 * Faellt er ueber neues SQL, ist das kein stilles Durchwinken: die Zahl der
 * gelesenen Positionen wird unten gegen KATALOG gehalten, und eine Position,
 * die er nicht sieht, fehlt dort sofort.
 */
function systemkatalog(): Map<string, Record<string, string | null>> {
  const katalog = new Map<string, Record<string, string | null>>();

  /** Ueberspringt eine Zeichenkette ab dem oeffnenden Apostroph. */
  function stringEnde(t: string, i: number): number {
    let j = i + 1;
    while (j < t.length) {
      if (t[j] === "'" && t[j + 1] === "'") { j += 2; continue; }
      if (t[j] === "'") return j;
      j++;
    }
    return t.length - 1;
  }

  /** Teilt an Kommas, die nicht in Klammern oder Zeichenketten stehen. */
  function teileOben(t: string): string[] {
    const raus: string[] = [];
    let jetzt = '';
    let tiefe = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === "'") { const j = stringEnde(t, i); jetzt += t.slice(i, j + 1); i = j; continue; }
      if (c === '(') tiefe++;
      if (c === ')') tiefe--;
      if (c === ',' && tiefe === 0) { raus.push(jetzt.trim()); jetzt = ''; continue; }
      jetzt += c;
    }
    raus.push(jetzt.trim());
    return raus;
  }

  /** Schneidet ein Tupel an seiner schliessenden Klammer ab. Ohne das
   *  verschluckt das letzte Tupel jedes `insert` das `on conflict do nothing`
   *  dahinter -- und der Vergleich meldet eine Abweichung, die keine ist. */
  function bisKlammerZu(t: string): string {
    let tiefe = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === "'") { i = stringEnde(t, i); continue; }
      if (c === '(') tiefe++;
      else if (c === ')') { if (tiefe === 0) return t.slice(0, i); tiefe--; }
    }
    return t;
  }

  function entpacke(v: string): string | null {
    const w = v.trim();
    if (w.toLowerCase() === 'null') return null;
    if (w.startsWith("'")) return w.slice(1, -1).replaceAll("''", "'");
    return w;
  }

  for (const datei of readdirSync(MIGRATIONEN).filter((d) => d.endsWith('.sql')).sort()) {
    const sql = readFileSync(join(MIGRATIONEN, datei), 'utf8').replace(/--[^\n]*/g, '');

    for (const m of sql.matchAll(/insert into kostenart \(\s*([\s\S]*?)\s*\) values([\s\S]*?);/gi)) {
      const spalten = m[1].replace(/\s+/g, ' ').split(',').map((s) => s.trim());
      for (const roh of m[2].split(/\)\s*,\s*\(/)) {
        const felder = teileOben(bisKlammerZu(roh.replace(/^[\s(]+/, '')));
        if (felder.length !== spalten.length) continue;
        const zeile: Record<string, string | null> = {};
        spalten.forEach((s, i) => { zeile[s] = entpacke(felder[i]); });
        if (zeile.benutzer_id === null) katalog.set(zeile.code as string, zeile);
      }
    }

    for (const u of sql.matchAll(/update kostenart\s+set\s+([\s\S]*?)\s+where\s+([\s\S]*?);/gi)) {
      const wo = /code\s*=\s*'([a-z_]+)'/i.exec(u[2]);
      if (!wo || !katalog.has(wo[1])) continue;
      const zeile = katalog.get(wo[1])!;
      let neuerCode: string | null = null;
      for (const z of u[1].matchAll(/(\w+)\s*=\s*('(?:[^']|'')*'|null)/gi)) {
        const wert = entpacke(z[2]);
        if (z[1] === 'code') neuerCode = wert;
        zeile[z[1]] = wert;
      }
      if (neuerCode !== null) { katalog.delete(wo[1]); katalog.set(neuerCode, zeile); }
    }
  }
  return katalog;
}

describe('Code und Datenbank tragen denselben Katalog', () => {
  /* **Der Abgleich, den Issue #275 verlangt.**

     `lib/katalog.ts` ist die Liste der Oberflaeche, der Systemkatalog in der
     Datenbank die des Servers. Beide tragen dieselben Aussagen ueber Recht --
     und bis zum 2026-09-21 wichen sie in **zehn** Feldern voneinander ab, ohne
     dass jemals etwas angeschlagen haette. Acht davon waren im Code aermer:
     beim Anlegen der Datei am 21.08. sind die Texte neu geschrieben statt
     uebernommen worden und haben dabei die Namen der Messdienste, die
     Belegeinsicht nach § 18 Abs. 4 WEG und den Satz verloren, dass § 2 Nr. 17
     BetrKV eine Vereinbarung voraussetzt. Zwei gingen in die andere Richtung
     und sind mit Migration 0052 berichtigt.

     Dieser Fall ersetzt den Abzaehltest, der bis dahin hier stand: der zaehlte
     vier bekannte Abweichungen ab und liess alles andere durch. */
  it('haelt jedes Feld gegeneinander', () => {
    const db = systemkatalog();

    expect([...db.keys()].sort(), 'Codes').toEqual(KATALOG.map((k) => k.code).sort());

    const paare: [string, keyof (typeof KATALOG)[number]][] = [
      ['bezeichnung', 'bezeichnung'],
      ['betrkv_ziffer', 'betrkvZiffer'],
      ['umlagefaehigkeit', 'umlagefaehigkeit'],
      ['rechtsgrundlage', 'rechtsgrundlage'],
      ['klaerungshinweis', 'klaerungshinweis'],
      ['standard_schluessel', 'standardSchluessel'],
    ];

    const abweichend: string[] = [];
    for (const k of KATALOG) {
      const zeile = db.get(k.code)!;
      for (const [spalte, feld] of paare) {
        const ausDb = zeile[spalte] ?? null;
        const ausCode = (k[feld] as string | null) ?? null;
        if (ausDb !== ausCode) abweichend.push(`${k.code}.${String(feld)}: DB=${ausDb} Code=${ausCode}`);
      }
    }
    expect(abweichend).toEqual([]);
  });

  /* Die Gegenprobe: der Leser oben findet wirklich etwas. Ohne sie hiesse ein
     leeres Ergebnis auch dann "gleich", wenn er gar nichts gelesen haette. */
  it('liest den Systemkatalog ueberhaupt', () => {
    const db = systemkatalog();
    expect(db.size).toBeGreaterThan(30);
    // Migration 0004 zieht einen Tippfehler gerade: verwaltervverguetung.
    expect(db.has('verwalterverguetung')).toBe(true);
    expect(db.has('verwaltervverguetung')).toBe(false);
    // Migration 0050 setzt die Kabelposition auf Rueckfrage.
    expect(db.get('gemeinschaftsantenne')?.umlagefaehigkeit).toBe('klaerung_erforderlich');
  });
});

describe('Der Katalog hat einen Ort, und die Oberflaeche liest ihn', () => {
  /* **Der dritte Ort.**

     `app/anbindung/typen.ts` spiegelt das Schema der Datenbank, und aus
     demselben Reflex ist dort der Katalog ein zweites Mal abgeschrieben
     worden. Die Oberflaeche las diese Fassung -- also nicht die, die der Fall
     oben gegen die Migrationen haelt. Am 2026-09-23 wichen 15 Felder in 12
     Positionen ab. Das schwerste: `gemeinschaftsantenne` stand auf "ja", wo
     ADR 0151 zwei Tage zuvor `klaerung_erforderlich` gesetzt hatte. Die
     Oberflaeche hat damit zu einer Umlage aufgefordert, die es seit dem
     1. Juli 2024 nicht mehr gibt.

     Ein Feldvergleich wie oben haette den Fall gemeldet und den Ort gelassen.
     Deshalb steht hier ein anderer Test: nicht "stimmen die Kopien ueberein",
     sondern "es gibt keine Kopie". */
  it('reicht dieselbe Liste durch und schreibt sie nicht ab', () => {
    expect(KATALOG_ANBINDUNG).toBe(KATALOG);
    expect(kostenartAnbindung).toBe(kostenart);
  });

  /* Die Gegenprobe zum Identitaetsvergleich oben: der faellt erst, wenn eine
     Kopie unter demselben Namen ausgefuehrt wird. Eine Kopie daneben -- in
     `mock.ts`, in einer Seite, in einem Baustein -- saehe er nicht. Gesucht ist
     deshalb die Form und nicht der Name: eine Katalogzeile traegt
     `umlagefaehigkeit`, und ausserhalb von `lib/katalog.ts` schreibt dieses
     Feld niemand hin. */
  it('laesst unter app/ und components/ keinen zweiten Katalog zu', () => {
    const gefunden: string[] = [];
    const sehen = (ordner: string) => {
      for (const eintrag of readdirSync(ordner)) {
        if (eintrag === 'node_modules' || eintrag === '.next') continue;
        const pfad = join(ordner, eintrag);
        if (statSync(pfad).isDirectory()) { sehen(pfad); continue; }
        if (!/\.tsx?$/.test(eintrag)) continue;
        const text = readFileSync(pfad, 'utf8');
        // Eine Katalogzeile setzt das Feld; eine Anzeige liest es nur.
        if (/\bumlagefaehigkeit\s*:/.test(text)) gefunden.push(`${pfad}: setzt umlagefaehigkeit`);
        if (/\b(const|let|var)\s+KATALOG\b/.test(text)) gefunden.push(`${pfad}: deklariert KATALOG`);
      }
    };
    sehen('app');
    sehen('components');
    expect(gefunden).toEqual([]);
  });
});

// Issue #287: der Katalog des Mitvermieteten liegt in der Tabelle
// `mietsache_art` (Migration 0056) und fuer die Maske in `MIETSACHEN`. Dieselbe
// Klammer wie beim Kostenartkatalog: eine Art, die nur an einem Ort steht,
// ist entweder nicht waehlbar oder wird vom Server abgewiesen.
describe('Der Katalog des Mitvermieteten steht im Code wie in der Datenbank', () => {
  /** Die Arten aus 0056 und aus jeder spaeteren Migration, die eine anfuegt (0113). */
  function ausMigration(): { code: string; bezeichnung: string; gruppe: string; sortierung: number }[] {
    const dateien = readdirSync(MIGRATIONEN).filter((d) => d.endsWith('.sql') && d >= '0056_mitvermietetes.sql').sort();
    const arten = dateien.flatMap((d) => {
      const sql = readFileSync(join(MIGRATIONEN, d), 'utf8');
      const block = /insert into mietsache_art \(code, bezeichnung, gruppe, sortierung\) values([\s\S]*?);/.exec(sql);
      if (!block && d === '0056_mitvermietetes.sql') throw new Error('Der Katalog steht nicht mehr in 0056.');
      return block ? [...block[1].matchAll(/\(\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*(\d+)\s*\)/g)] : [];
    }).map(([, code, bezeichnung, gruppe, sortierung]) => ({ code, bezeichnung, gruppe, sortierung: Number(sortierung) }));
    return arten.sort((x, y) => x.sortierung - y.sortierung);
  }

  it('fuehrt dieselben Arten mit derselben Bezeichnung, Gruppe und Reihenfolge', () => {
    // Die Pauschale der Garage steht getrennt, nicht in der Auswahl (ADR 0346).
    expect([...MIETSACHEN, GARAGENPAUSCHALE].sort((x, y) => x.sortierung - y.sortierung)).toEqual(ausMigration());
  });

  it('hat vierzehn Arten, sonstiges zuletzt', () => {
    expect(MIETSACHEN).toHaveLength(14);
    expect(MIETSACHEN[MIETSACHEN.length - 1].code).toBe('sonstiges');
  });

  /* Eine spaetere Migration, die den Katalog aendert, faellt hier auf, statt
     still an MIETSACHEN vorbeizugehen. Anfuegen liest `ausMigration` mit
     (seit 0113, ADR 0346); aendern und loeschen bleibt verboten. */
  it('wird von keiner spaeteren Migration geaendert', () => {
    const spaeter = readdirSync(MIGRATIONEN)
      .filter((d) => d.endsWith('.sql') && d > '0056_mitvermietetes.sql')
      .filter((d) => /update mietsache_art|delete from mietsache_art/i
        .test(readFileSync(join(MIGRATIONEN, d), 'utf8')));
    expect(spaeter).toEqual([]);
  });
});
