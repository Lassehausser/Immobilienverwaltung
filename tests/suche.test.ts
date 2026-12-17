// Die kleine Suche der Zentrale (#1610, Punkt 5). Rein: keine Datenbank.
// Namen und Haeuser sind erfunden.

import { describe, expect, it } from 'vitest';
import { gesuchteMietverhaeltnisse, suchform, suchtreffer, suchwoerter, type Suchbestand } from '@/lib/suche';
import { suche } from '@/lib/server/suche';
import { SUCHE_HOECHSTENS } from '@/lib/vertrag';
import type { Angemeldet } from '@/lib/server/supabase';

const HEUTE = '2026-11-09';

const BESTAND: Suchbestand = {
  objekte: [
    { id: 'o1', bezeichnung: 'Reihenhaus', strasse: 'Lindenweg', hausnummer: '3', plz: '70000', ort: 'Musterstadt' },
    { id: 'o2', bezeichnung: 'Mehrfamilienhaus', strasse: 'Hauptstraße', hausnummer: '12a', plz: '70001', ort: 'Beispielheim' },
  ],
  einheiten: [
    { id: 'e1', objekt_id: 'o1', bezeichnung: 'Reihenhaus', wohnungsnummer: null },
    { id: 'e2', objekt_id: 'o2', bezeichnung: 'EG links', wohnungsnummer: '01' },
    { id: 'e3', objekt_id: 'o2', bezeichnung: 'OG rechts', wohnungsnummer: '02' },
    { id: 'e4', objekt_id: 'o2', bezeichnung: '', wohnungsnummer: '03' },
  ],
  mietverhaeltnisse: [
    { id: 'm1', einheit_id: 'e1', beginn: '2020-01-01', ende: null, mieter: [{ vorname: 'Anna', nachname: 'Müller' }, { vorname: 'Ben', nachname: 'Müller' }] },
    // e2: frueher Weiß, heute Schneider
    { id: 'm2', einheit_id: 'e2', beginn: '2015-04-01', ende: '2023-03-31', mieter: [{ vorname: 'Gerd', nachname: 'Weiß' }] },
    { id: 'm3', einheit_id: 'e2', beginn: '2023-04-01', ende: null, mieter: [{ vorname: 'Clara', nachname: 'Schneider' }] },
    // e3: nur beendete, das juengste zaehlt
    { id: 'm4', einheit_id: 'e3', beginn: '2010-01-01', ende: '2018-12-31', mieter: [{ vorname: 'Dora', nachname: 'Alt' }] },
    { id: 'm5', einheit_id: 'e3', beginn: '2019-01-01', ende: '2025-06-30', mieter: [{ vorname: 'Emil', nachname: 'Bauer' }] },
    // e4: beginnt erst
    { id: 'm6', einheit_id: 'e4', beginn: '2026-12-01', ende: null, mieter: [{ vorname: 'Frida', nachname: 'Neu' }] },
  ],
};

const finde = (q: string) => suchtreffer(q, BESTAND, HEUTE).treffer;

describe('Vergleichsform', () => {
  it('gross und klein, Umlaute, ß und Akzente gleich', () => {
    expect(suchform('Müller')).toBe(suchform('mueller'));
    expect(suchform('MÜLLER')).toBe(suchform('Muller'));
    expect(suchform('Weiß')).toBe(suchform('weiss'));
    expect(suchform('René')).toBe('rene');
  });

  it('unter zwei Zeichen kein Wort', () => {
    expect(suchwoerter('')).toEqual([]);
    expect(suchwoerter(' m ')).toEqual([]);
    expect(suchwoerter('mü')).toEqual(['mu']);
  });
});

describe('Mieter', () => {
  it('ein Familienname nennt Objekt und Einheit', () => {
    const t = finde('müller');
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({
      art: 'mieter', objekt_id: 'o1', objekt: 'Reihenhaus', anschrift: 'Lindenweg 3, 70000 Musterstadt',
      einheit_id: 'e1', einheit: 'Reihenhaus', mieter: 'Anna Müller, Ben Müller', mietverhaeltnis_id: 'm1', stand: 'laufend',
    });
  });

  it('ein Teil des Namens reicht, auch ohne Umlaut getippt', () => {
    expect(finde('muel').map((t) => t.mietverhaeltnis_id)).toEqual(['m1']);
    expect(finde('schnei').map((t) => t.einheit)).toEqual(['EG links']);
  });

  it('mehrere Woerter in beliebiger Reihenfolge', () => {
    expect(finde('müller anna').map((t) => t.mietverhaeltnis_id)).toEqual(['m1']);
    expect(finde('müller clara')).toEqual([]);
  });

  it('ein frueherer Mieter neben einem heutigen zaehlt nicht', () => {
    expect(finde('weiß')).toEqual([]);
  });

  it('ohne laufendes das juengste Mietverhaeltnis, als beendet', () => {
    expect(finde('bauer')).toMatchObject([{ mietverhaeltnis_id: 'm5', stand: 'beendet', ende: '2025-06-30' }]);
    expect(finde('dora')).toEqual([]);
  });

  it('ein kuenftiges zaehlt, die Einheit ohne Bezeichnung heisst nach ihrer Nummer', () => {
    expect(finde('frida')).toMatchObject([{ mietverhaeltnis_id: 'm6', stand: 'kuenftig', einheit: 'Wohnung 03' }]);
  });

  it('gesucht wird je Einheit in den offenen, sonst im juengsten', () => {
    expect(gesuchteMietverhaeltnisse(BESTAND.mietverhaeltnisse, HEUTE).map((m) => m.id).sort())
      .toEqual(['m1', 'm3', 'm5', 'm6']);
  });
});

describe('Einheiten und Objekte', () => {
  it('eine Einheit nennt ihr Objekt', () => {
    expect(finde('eg li')).toMatchObject([{ art: 'einheit', einheit_id: 'e2', objekt: 'Mehrfamilienhaus' }]);
  });

  it('ein Objekt ueber Bezeichnung, Strasse oder Ort', () => {
    expect(finde('mehrfam')).toMatchObject([{ art: 'objekt', objekt_id: 'o2', einheit_id: null, mieter: null }]);
    expect(finde('hauptstrasse 12').map((t) => t.objekt_id)).toEqual(['o2']);
    expect(finde('linden').map((t) => t.art)).toEqual(['objekt']);
  });

  it('erst Mieter, dann Einheiten, dann Objekte', () => {
    expect(finde('reihen').map((t) => t.art)).toEqual(['einheit', 'objekt']);
  });

  it('hoechstens SUCHE_HOECHSTENS Treffer, `mehr` sagt, ob weitere da sind', () => {
    const viele: Suchbestand = {
      ...BESTAND,
      einheiten: Array.from({ length: SUCHE_HOECHSTENS + 3 }, (_, i) => ({ id: `x${i}`, objekt_id: 'o2', bezeichnung: `Zimmer ${i + 1}` })),
    };
    const { treffer, mehr } = suchtreffer('zimmer', viele, HEUTE);
    expect(treffer).toHaveLength(SUCHE_HOECHSTENS);
    expect(mehr).toBe(true);
    expect(treffer[1].einheit).toBe('Zimmer 2');
    expect(suchtreffer('zimmer 1', BESTAND, HEUTE)).toEqual({ treffer: [], mehr: false });
  });
});

describe('Am Server', () => {
  const ohneDatenbank = {
    client: { from: () => { throw new Error('Die Datenbank darf nicht gefragt werden.'); } },
    benutzerId: 'nutzer',
  } as unknown as Angemeldet;

  it('unter zwei Zeichen fragt er die Datenbank gar nicht', async () => {
    expect(await suche(ohneDatenbank, null)).toEqual({ ok: true, treffer: [], mehr: false });
    expect(await suche(ohneDatenbank, 'a')).toEqual({ ok: true, treffer: [], mehr: false });
  });
});
