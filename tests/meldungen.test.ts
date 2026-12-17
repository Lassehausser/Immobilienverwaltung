// Der Katalog der Meldungen (ADR 0334).
//
// Drei Dinge werden hier gehalten: jeder Eintrag folgt den Satzregeln aus
// ADR 0334, eine Absage mit Kennung traegt den Satz aus dem Katalog, und kein
// Satz aus dem Katalog steht noch einmal als freier Text im Server. Der dritte
// Punkt ist der wichtigste: genau so sind die fuenf Fassungen je Ursache
// entstanden, die die Durchsicht vom 2026-10-10 gezaehlt hat.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANGABE, GEGENSTAND, MELDUNGEN, mangel, satzZu, type Angabe, type Gegenstand, type Meldungskennung } from '../lib/meldungen.ts';
import { absage } from '../lib/server/supabase.ts';

/** Jeder Satz eines Eintrags, mit jedem Gegenstand und jeder Angabe, die er nehmen kann. */
function alleSaetze(kennung: Meldungskennung): string[] {
  const satz = MELDUNGEN[kennung].satz as (w: Record<string, unknown>) => string;
  const quelle = satz.toString();
  if (quelle.includes('gegenstand')) return (Object.keys(GEGENSTAND) as Gegenstand[]).map((g) => satz({ gegenstand: g }));
  if (quelle.includes('angabe')) {
    return (Object.keys(ANGABE) as Angabe[]).flatMap((a) => [satz({ angabe: a }), satz({ angabe: a, position: 2 })]);
  }
  return [satz({ position: 2, summe: '1.240,00 €', betrag: '1.000,00 €', rechnungsbetrag: '1.000,00 €', mietbeginn: '01.03.2024', lohnkosten: '1.240,00 €', kaution: '1.900,00 €', grenze: '1.800,00 €', absender: 'Muster GbR', kontoinhaber: 'Verwaltung Muster', anzahl: 2, ueberschrift: 'Rechnung über Kehrarbeiten', gewerk: 'Rohrreinigung', netto: '100,00 €', brutto: '119,00 €', blattseiten: [2], datum: '27.01.2025', eingetragen: '190,00 €', vorher: '850,00 €', vor_dem: '01.01.2025', monat: 'Januar 2025', von: 'Januar 2024', bis: 'Januar 2025', sache: 'Garage' })];
}

const KENNUNGEN = Object.keys(MELDUNGEN) as Meldungskennung[];

describe('Die Saetze im Katalog', () => {
  it.each(KENNUNGEN)('%s folgt den Satzregeln', (kennung) => {
    for (const s of alleSaetze(kennung)) {
      expect(s).not.toMatch(/undefined|null|\$\{/);
      // Hoechstens zwei Saetze.
      expect(s.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).length).toBeLessThanOrEqual(2);
      // Kein Bitte, keine Beruhigung, kein Feldname, keine Umschrift.
      expect(s).not.toMatch(/\bBitte\b|\bLeider\b|nichts verloren|noch da\b/);
      expect(s).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
      expect(s).not.toMatch(/\b\w*(fuer|ueber|ae|oe)\w*\b/);
      expect(s).toMatch(/[.?]$/);
    }
  });
});

describe('Eine Absage mit Kennung', () => {
  it('traegt den Satz aus dem Katalog, die Kennung und die Werte', () => {
    expect(absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' })).toEqual({
      ok: false,
      code: 'beleg_nicht_gefunden',
      meldung: 'Dieses Dokument gibt es nicht mehr.',
      kennung: 'gibt_es_nicht_mehr',
      werte: { gegenstand: 'dokument' },
    });
  });

  it('nennt das Feld, wenn es eines gibt', () => {
    expect(absage('zustand_unmoeglich', 'frage_erledigt', {}, 'antwort').feld).toBe('antwort');
  });

  it('setzt Angabe, Position und Mehrzahl richtig', () => {
    expect(satzZu('angabe_fehlt', { angabe: 'rechnungsdatum' })).toBe('Das Rechnungsdatum fehlt.');
    expect(satzZu('angabe_fehlt', { angabe: 'kostenart_code', position: 2 })).toBe('Position 2: die Kostenart fehlt.');
    expect(satzZu('angabe_fehlt', { angabe: 'betraege_je_einheit', position: 1 })).toBe('Position 1: die Beträge je Einheit fehlen.');
    expect(mangel('kein_datum', { angabe: 'zahlungsdatum' }, 'zahlungsdatum')).toEqual({
      kennung: 'kein_datum', werte: { angabe: 'zahlungsdatum' }, feld: 'zahlungsdatum', satz: 'Das Zahlungsdatum ist kein Datum.',
    });
  });

  it('nimmt fuer jeden Gegenstand den passenden Artikel', () => {
    expect(satzZu('gibt_es_nicht_mehr', { gegenstand: 'abrechnung' })).toBe('Diese Abrechnung gibt es nicht mehr.');
    // #1154: ohne Profil beim Hochladen.
    expect(satzZu('profil_fehlt', {})).toBe('Zuerst Ihre Profildaten.');
    expect(satzZu('schon_uebernommen', { gegenstand: 'mietvertrag' })).toBe('Dieser Mietvertrag ist schon übernommen.');
  });
});

describe('Kein Satz aus dem Katalog steht noch einmal frei im Server', () => {
  const dateien = ['lib/server', 'app/api'].flatMap((ordner) =>
    (readdirSync(ordner, { recursive: true }) as string[])
      .filter((p) => p.endsWith('.ts') && !p.includes('__tests__'))
      .map((p) => join(ordner, p)),
  );
  const quellen = dateien.map((d) => [d, readFileSync(d, 'utf8')] as const);

  it.each(KENNUNGEN)('%s', (kennung) => {
    for (const satz of alleSaetze(kennung)) {
      const frei = quellen.filter(([, q]) => q.includes(`'${satz}'`) || q.includes(`"${satz}"`) || q.includes(`\`${satz}\``));
      expect(frei.map(([d]) => d), satz).toEqual([]);
    }
  });
});

describe('Absagen des Rechenkerns, lesbar gemacht (Schritt 2.6)', () => {
  it('nennt Einheiten und Mietverhaeltnisse beim Namen und Tage als TT.MM.JJJJ', async () => {
    const { rechenkernLesbar } = await import('../lib/server/abrechnung.ts');
    const namen = new Map([['5f1c-einheit', 'EG links'], ['9a2b-mv', 'EG links (Müller)'], ['77-leer', '']]);
    expect(rechenkernLesbar('In der Einheit 5f1c-einheit überschneiden sich zwei Angaben vom 2024-08-01 an.', namen))
      .toBe('In der Einheit „EG links“ überschneiden sich zwei Angaben vom 01.08.2024 an.');
    expect(rechenkernLesbar('Die Mietverhältnisse 9a2b-mv und 77-leer überschneiden sich.', namen))
      .toBe('Die Mietverhältnisse „EG links (Müller)“ und ohne Namen überschneiden sich.');
  });
});

describe('Mängel am Objekt nennen die Einheit beim Namen (#983)', () => {
  it('mit Bezeichnung und Mietbeginn, die Nummer nur ohne Namen', async () => {
    const { maengelMitKennung } = await import('../lib/server/stammdaten.ts');
    const eingang = {
      bezeichnung: 'Haus am Park',
      einheiten: [
        { bezeichnung: 'EG links', mietverhaeltnisse: [{ beginn: '2024-03-01', ende: '2024-02-01' }] },
        { bezeichnung: '', mietverhaeltnisse: [] },
      ],
    } as unknown as Parameters<typeof maengelMitKennung>[0];
    const saetze = maengelMitKennung(eingang).filter((m) => m.feld?.startsWith('einheiten.')).map((m) => m.satz);
    expect(saetze).toContain('Einheit „EG links“, Mietverhältnis ab 01.03.2024: das Mietende liegt vor dem Mietbeginn.');
    expect(saetze).toContain('Einheit 2: die Bezeichnung fehlt.');
    expect(saetze.join(' ')).not.toMatch(/Einheit 1\b/);
  });

  it('meldet, was es nicht mehr gibt, zur Kenntnis und nicht als Panne', () => {
    expect(MELDUNGEN.gibt_es_nicht_mehr.stufe).toBe('zur_kenntnis');
  });
});
