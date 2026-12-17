// Tests zur Weiche.
//
// Die drei Regeln aus dem Kopf von weiche.ts stehen hier je einzeln:
// die Stufe grenzt ein, die Einordnung bestimmt, und ein Widerspruch wird
// nicht still aufgeloest.

import { describe, expect, it } from 'vitest';
import {
  VORAUSWAHLEN, bogenDerLesung, erwarteteArten, istVorauswahl, neuZuLesenMit, ohneStufe, schemaFuer,
  sperrfachSatz, stelleWeiche,
  type Schemaname,
} from '@/lib/beleg/weiche';
import {
  BESTAETIGBARE_ARTEN, DOKUMENTARTEN, VERZEICHNIS, istBestaetigbar,
} from '@/lib/beleg/feldverzeichnis';
import { BESTAETIGBARE_ARTEN as IM_VERTRAG } from '@/lib/vertrag';
import { readFileSync } from 'node:fs';
import { UPLOADART_TEXT } from '@/app/anbindung/typen';
import { SCHEMATA } from '@/lib/beleg/schemata';
import einordnung from '@/lib/beleg/einordnung-schema.json';
import rechnung from '@/lib/beleg/rechnung-schema.json';

describe('Die Einordnung fragt dasselbe wie vorher, nur allein', () => {
  // Die Beschreibung ist an 124 Aufnahmen gemessen: sonstiges fiel von 32 auf
  // 10, unlesbar von 11 auf 6. Zwei Fassungen davon laufen auseinander, und
  // die schlechtere merkt niemand.
  it('beschreibt die Dokumentart woertlich wie das Rechnungsschema', () => {
    expect(einordnung.schema.properties.dokumentart)
      .toEqual(rechnung.schema.properties.dokumentart);
  });

  it('kennt genau dieselben Arten wie das Verzeichnis', () => {
    const imSchema = (einordnung.schema.properties.dokumentart as { enum: string[] }).enum;
    expect([...imSchema].sort()).toEqual([...DOKUMENTARTEN].sort());
  });

  it('fragt keinen einzigen Wert ab', () => {
    // Der ganze Grund fuer die Trennung. Wer hier nach Betraegen fragt, hat
    // ihn wieder aufgehoben.
    expect(Object.keys(einordnung.schema.properties).sort())
      .toEqual(['anmerkung', 'begruendung_fundstelle', 'dokumentart']);
  });
});

describe('Die Stufen der Oberflaeche und die hier sind dieselben', () => {
  // lib/ importiert nichts aus app/. Dieser Test darf beides und ist deshalb
  // die einzige Stelle, an der das Auseinanderlaufen auffaellt.
  it('fuehrt dieselben vier Werte', () => {
    expect([...VORAUSWAHLEN].sort()).toEqual(Object.keys(UPLOADART_TEXT).sort());
  });
});

describe('Die Stufe grenzt ein, sie bestimmt nicht', () => {
  it('laesst die Stufe fuer Vertraege den Vertrag und seine Anpassungen zu', () => {
    // Ein Erhoehungsschreiben liegt im selben Ordner wie der Vertrag, und der
    // Vermieter legt beides in dieselbe Stufe. ADR 0085.
    expect(erwarteteArten('mietvertrag')).toEqual(['mietvertrag', 'mietanpassung']);
  });

  it('laesst hinter der Betriebskostenabrechnung mehrere Arten zu', () => {
    // Drei Blaetter heissen im Alltag so und sind fachlich verschieden.
    expect(erwarteteArten('betriebskostenabrechnung').length).toBeGreaterThan(1);
  });

  it('grenzt bei Unterlagen zum Haus gar nicht ein', () => {
    expect(erwarteteArten('stammdaten')).toEqual([]);
  });

  it('nennt nur Arten, die es wirklich gibt', () => {
    for (const v of VORAUSWAHLEN) {
      for (const art of erwarteteArten(v)) expect(DOKUMENTARTEN, `${v}/${art}`).toContain(art);
    }
  });

  it('erkennt eine Stufe und weist eine erfundene ab', () => {
    expect(istVorauswahl('mietvertrag')).toBe(true);
    expect(istVorauswahl('quittung')).toBe(false);
    expect(istVorauswahl(null)).toBe(false);
  });
});

describe('Welcher Fragebogen liest was', () => {
  it('schickt den Mietvertrag und das Messdienstpaket zu ihrem eigenen', () => {
    expect(schemaFuer('mietvertrag')).toBe('mietvertrag');
    expect(schemaFuer('messdienstabrechnung')).toBe('messdienstabrechnung');
    expect(schemaFuer('mietanpassung')).toBe('mietanpassung');
  });

  it('schickt alles Kostentragende zum Rechnungsschema', () => {
    for (const art of DOKUMENTARTEN) {
      if (VERZEICHNIS[art].kategorie !== 'traegt_kosten') continue;
      if (art === 'messdienstabrechnung') continue;
      expect(schemaFuer(art), art).toBe('rechnung');
    }
  });

  it('liest ein Blatt ohne Geld trotzdem, weil es einen Lieferanten braucht', () => {
    expect(schemaFuer('leistungsnachweis')).toBe('rechnung');
    expect(schemaFuer('lieferschein')).toBe('rechnung');
  });

  it('liest nicht weiter, wo nichts zu holen ist', () => {
    // Ein zweiter Aufruf kostet Geld und braechte nichts.
    expect(schemaFuer('unlesbar')).toBe(null);
    expect(schemaFuer('sonstiges')).toBe(null);
    expect(schemaFuer('angebot')).toBe(null);
    expect(schemaFuer('kontoauszug')).toBe(null);
    expect(schemaFuer('wirtschaftsplan')).toBe(null);
  });

  it('liest die eigene Abrechnung, obwohl sie ein Sperrfach ist', () => {
    // ADR 0098. Die Sperre haengt an der Kategorie und nicht am fehlenden
    // Schema: `istKostenbeleg` fragt die Kategorie, und die bleibt sperrfach.
    // Gelesen wird das Blatt wegen einer einzigen Angabe — welcher
    // Verteilerschluessel fuer welche Kostenart benutzt wurde.
    expect(schemaFuer('eigene_abrechnung')).toBe('eigene_abrechnung');
    expect(VERZEICHNIS['eigene_abrechnung'].kategorie).toBe('sperrfach');
  });

  it('gibt zu jeder Art eine Antwort', () => {
    for (const art of DOKUMENTARTEN) expect(() => schemaFuer(art), art).not.toThrow();
  });
});

describe('Die Weiche im Einklang', () => {
  it('stellt auf den Vertragsbogen, wenn Stufe und Einordnung sich einig sind', () => {
    const w = stelleWeiche('mietvertrag', 'mietvertrag');
    expect(w.schema).toBe('mietvertrag');
    expect(w.art).toBe('mietvertrag');
    expect(w.widerspruch).toBe(false);
    expect(w.befunde).toEqual([]);
  });

  it('stellt ohne Stufe allein nach der Einordnung', () => {
    const w = stelleWeiche('rechnung', null);
    expect(w.schema).toBe('rechnung');
    expect(w.befunde).toEqual([]);
  });

  it('meldet nichts, wenn die Stufe gar nicht eingrenzt', () => {
    const w = stelleWeiche('mietvertrag', 'stammdaten');
    expect(w.widerspruch).toBe(false);
    expect(w.befunde).toEqual([]);
  });
});

describe('Der Widerspruch wird nicht still aufgeloest', () => {
  const w = stelleWeiche('rechnung', 'mietvertrag');

  it('liest nach dem Blatt und nicht nach der Stufe', () => {
    // Die Stufe ist eine Angabe ueber einen Stapel, die Einordnung eine ueber
    // dieses eine Blatt.
    expect(w.schema).toBe('rechnung');
    expect(w.art).toBe('rechnung');
  });

  it('meldet ihn und nennt beide Moeglichkeiten', () => {
    expect(w.widerspruch).toBe(true);
    expect(w.befunde).toHaveLength(1);
    expect(w.befunde[0].text).toContain('Mietvertrag');
    expect(w.befunde[0].text).toContain('falschen Stufe');
    expect(w.befunde[0].text).toContain('vertan');
  });

  it('wiegt ihn leicht, weil keine der beiden Seiten sicher falsch ist', () => {
    expect(w.befunde[0].gewicht).toBe('leicht');
  });
});

describe('Wenn die Einordnung nichts hergibt', () => {
  it('haelt an, wenn keine Art genannt wurde', () => {
    const w = stelleWeiche(null, 'rechnung');
    expect(w.schema).toBe(null);
    expect(w.art).toBe(null);
    expect(w.befunde[0].gewicht).toBe('schwer');
  });

  it('haelt an bei einer Art, die es nicht gibt', () => {
    const w = stelleWeiche('quittung', null);
    expect(w.schema).toBe(null);
    expect(w.befunde[0].text).toContain('quittung');
  });

  it('nennt einen unlesbaren Beleg nicht als Widerspruch', () => {
    // Unlesbar ist eine ehrliche Antwort und kein Streit mit der Stufe. Dem
    // Vermieter zu sagen, die Datei liege vielleicht in der falschen Stufe,
    // waere hier schlicht falsch.
    const w = stelleWeiche('unlesbar', 'rechnung');
    expect(w.schema).toBe(null);
    expect(w.widerspruch).toBe(false);
    expect(w.befunde).toEqual([]);
  });

  it('nennt auch sonstiges nicht als Widerspruch', () => {
    const w = stelleWeiche('sonstiges', 'mietvertrag');
    expect(w.widerspruch).toBe(false);
    expect(w.befunde).toEqual([]);
  });
});

describe('Was ueber keine Stufe hereinkommt', () => {
  it('kommt nur ueber die Stufe fuer Unterlagen zum Haus', () => {
    // Diese Liste ist kein Fehler, sondern eine Auskunft: fuer diese Arten hat
    // die Oberflaeche keine eigene Ablage, und sie muessen ueber die
    // uneingegrenzte Stufe kommen.
    // Seit ADR 0245 kommt das Informationsblatt als Anschreiben zur eigenen
    // Abrechnung auch ueber "Betriebskostenabrechnung" herein.
    expect(ohneStufe()).toEqual([
      'leistungsnachweis', 'lieferschein', 'eigene_notiz',
      'angebot', 'kontoauszug', 'wirtschaftsplan', 'sonstiges', 'unlesbar',
    ]);
  });
});

// Ein neuer Fragebogen kommt an drei Stellen dazu: die Schemadatei, der
// Eintrag in schemata.ts und schemaFuer() hier. Wird eine vergessen, faellt es
// erst im Betrieb auf — und zwar als Aufruf gegen ein Schema, das es nicht
// gibt. ADR 0073.
describe('Die Fragebogen und die Weiche kennen dieselben Namen', () => {
  it('hat zu jedem Namen, auf den die Weiche stellt, ein Schema', () => {
    for (const art of DOKUMENTARTEN) {
      const name = schemaFuer(art);
      if (name === null) continue;
      expect(SCHEMATA[name], `${art} -> ${name}`).toBeDefined();
      expect(SCHEMATA[name].name, `${art} -> ${name}`).toBeTruthy();
    }
  });

  it('fuehrt kein Schema, auf das niemand stellt', () => {
    const gestellt = new Set<Schemaname>(
      DOKUMENTARTEN.map((a) => schemaFuer(a)).filter((n) => n !== null),
    );
    // Die Einordnung steht nicht in dieser Liste: auf sie stellt die Weiche
    // nicht, sie kommt vor ihr.
    gestellt.add('einordnung');
    expect(Object.keys(SCHEMATA).sort()).toEqual([...gestellt].sort());
  });

  it('gibt jedes Schema in der Drahtform des Anbieters aus', () => {
    for (const [name, bogen] of Object.entries(SCHEMATA)) {
      expect(bogen.strict, name).toBe(true);
      expect(bogen.schema, name).toBeTypeOf('object');
    }
  });
});

describe('Neu lesen nach einer bestaetigten Art (ADR 0234, Punkt 4)', () => {
  it('liest den Fragebogen einer Lesung an der Form ihres Vorschlags ab', () => {
    expect(bogenDerLesung({ form: 'mietvertrag' })).toBe('mietvertrag');
    expect(bogenDerLesung({ form: 'rechnung' })).toBe('rechnung');
    expect(bogenDerLesung({ form: 'einordnung' })).toBeNull();
    expect(bogenDerLesung(null)).toBeNull();
    expect(bogenDerLesung({})).toBeNull();
  });

  it('liest genau dann, wenn der Fragebogen wechselt', () => {
    expect(neuZuLesenMit('mietvertrag', null)).toBe('mietvertrag');
    expect(neuZuLesenMit('mietvertrag', 'rechnung')).toBe('mietvertrag');
    expect(neuZuLesenMit('mietvertrag', 'mietvertrag')).toBeNull();
    // Derselbe Fragebogen: Rechnung und Abschlagsrechnung.
    expect(neuZuLesenMit('abschlagsrechnung', 'rechnung')).toBeNull();
    // Keiner: sonstiges und ein Sperrfach ohne Feldliste.
    expect(neuZuLesenMit('sonstiges', 'mietvertrag')).toBeNull();
    expect(neuZuLesenMit('angebot', 'rechnung')).toBeNull();
    expect(neuZuLesenMit(null, 'rechnung')).toBeNull();
  });
});

describe('Die bestaetigbaren Arten (ADR 0234)', () => {
  it('sind alle bis auf unlesbar, im Verzeichnis und im Vertrag dieselben', () => {
    expect([...BESTAETIGBARE_ARTEN].sort()).toEqual(DOKUMENTARTEN.filter((a) => a !== 'unlesbar').sort());
    expect([...IM_VERTRAG]).toEqual([...BESTAETIGBARE_ARTEN]);
    expect(istBestaetigbar('unlesbar')).toBe(false);
    expect(istBestaetigbar('mietvertrag')).toBe(true);
    expect(istBestaetigbar(null)).toBe(false);
  });

  it('stehen genau so in der juengsten Pruefregel, Migration 0080', () => {
    // Bis zur Hausgeldabrechnung (ADR 0242) stand die Regel in 0066, bis zum
    // Wirtschaftsplan (ADR 0250) in 0070.
    const sql = readFileSync('supabase/migrations/0080_wirtschaftsplan.sql', 'utf8');
    const regel = sql.slice(sql.indexOf('add constraint beleg_bestaetigte_art_bekannt'));
    const liste = regel.slice(regel.indexOf('in ('), regel.indexOf('));'));
    const inRegel = [...liste.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(inRegel.sort()).toEqual([...BESTAETIGBARE_ARTEN].sort());
  });

  it('nennt beim Sperrfach denselben Satz wie die Weiche', () => {
    const weiche = stelleWeiche('angebot', null);
    expect(weiche.befunde.map((b) => b.text)).toContain(sperrfachSatz('angebot'));
  });
});

describe('Der Wirtschaftsplan ist eine eigene Art und traegt nie Kosten (ADR 0250)', () => {
  it('steht im Sperrfach und wird nach der Einordnung nicht weiter gelesen', () => {
    expect(VERZEICHNIS.wirtschaftsplan.kategorie).toBe('sperrfach');
    expect(schemaFuer('wirtschaftsplan')).toBe(null);
  });

  it('bleibt in der Stufe Rechnungen, was auf dem Blatt steht', () => {
    // Punkt 4: die Lesung geht vor der Stufe (ADR 0073). Kein Fragebogen der
    // Rechnung, und der Satz zum Sperrfach geht mit.
    const w = stelleWeiche('wirtschaftsplan', 'rechnung');
    expect(w.art).toBe('wirtschaftsplan');
    expect(w.schema).toBe(null);
    expect(w.befunde.map((b) => b.text)).toContain(sperrfachSatz('wirtschaftsplan'));
  });

  it('nennt die Hausgeldabrechnung nicht mehr am Wort Wirtschaftsplan', () => {
    // Punkt 2. Die Beschreibung nannte "Wirtschaftsplan" als Merkmal der
    // Hausgeldabrechnung, und keine neue Art konnte dagegen gewinnen. Das
    // Wort darf dort nur noch als Erwaehnung und als Verweis stehen.
    const text = (einordnung.schema.properties.dokumentart as { description: string }).description;
    const hausgeld = text.slice(text.indexOf('hausgeldabrechnung ('), text.indexOf('\n\nTraegt nie Geld'));
    expect(hausgeld).not.toMatch(/Hausgeld, Wirtschaftsplan/);
    expect(hausgeld).toContain('(das ist wirtschaftsplan)');
    expect(hausgeld).toContain('abgelaufenes Jahr');
    expect(text).toContain('| wirtschaftsplan (');
  });

  it('steht in der Pruefregel der gelesenen Art, Migration 0080', () => {
    const sql = readFileSync('supabase/migrations/0080_wirtschaftsplan.sql', 'utf8');
    const regel = sql.slice(sql.indexOf('add constraint beleg_dokumentart_bekannt'));
    const liste = regel.slice(regel.indexOf('in ('), regel.indexOf('));'));
    const inRegel = [...liste.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(inRegel).toEqual([...DOKUMENTARTEN]);
  });
});
