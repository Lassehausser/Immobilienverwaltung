// Ein Vormieter vor der Grenze wird von der Software selbst als frueherer
// Vertrag abgelegt. ADR 0336, Punkt 2, Issue #913.
//
// Ohne Datenbank: `abzulegendeVormieter` bekommt einen fertigen Bestand und
// die Felder der offenen Vertraege. Das Ablegen selbst rechnet
// `legeAlsFruehererVertragAb` nach (tests/uebernahme.test.ts); hier steht,
// welche Vertraege die Auswahl ueberhaupt dorthin schickt.

import { describe, expect, it } from 'vitest';
import { alsFruehererVertrag, archivsatz } from '@/lib/server/archiv';
import { fruehererVertragAusLesung } from '@/lib/server/mietanpassung';
import { auszugDerNutzung } from '@/lib/server/vormieter';
import { abzulegendeVormieter, type OffenerVertrag } from '@/lib/server/vormieter-ablegen';
import type { Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import type { Einheit, Mietverhaeltnis, Objekt } from '@/lib/vertrag';

const HEUTE = '2026-10-15';

function mv(id: string, beginn: string, beleg: string | null = null): Mietverhaeltnis {
  return { id, beginn, ende: null, beleg_id: beleg, hauptmieter: { vorname: 'Berta', nachname: 'Neu' } } as unknown as Mietverhaeltnis;
}

/** Ein Haus nach Kalenderjahr, aus den eigenen Abrechnungen: die Grenze ist der 01.01.2025. */
function haus(einheiten: Einheit[]): Objekt {
  return {
    id: 'haus', strasse: 'Musterweg', hausnummer: '7', plz: '70000', ort: 'Stuttgart', einheiten,
    wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1, wirtschaftsjahr_herkunft: 'abrechnung',
  } as unknown as Objekt;
}

function dg(nachfolgerBeginn: string): Einheit {
  return { id: 'dg', bezeichnung: 'DG', etage: 'Dachgeschoss', mietverhaeltnisse: [mv('dg-neu', nachfolgerBeginn)] } as unknown as Einheit;
}

function vertrag(id: string, werte: Record<string, string | null>, antworten: Record<string, unknown> = {}): OffenerVertrag {
  const felder = Object.fromEntries(Object.entries({
    objekt_strasse: 'Musterweg', objekt_hausnummer: '7', objekt_plz: '70000', objekt_ort: 'Stuttgart',
    einheit_bezeichnung: 'DG', einheit_etage: 'Dachgeschoss', beginn: '2015-03-01', ende: null,
    mieter_vorname: 'Anna', mieter_nachname: 'Alt', ...werte,
  }).map(([k, w]) => [k, { wert: w } as unknown as Vertragsfeld]));
  return { id, hinweis_antworten: antworten, gelesen: { felder, mieter: [{ vorname: 'Anna', nachname: 'Alt' }] as never } };
}

describe('Welche offenen Vertraege die Software selbst ablegt (ADR 0336, Punkt 2)', () => {
  it('legt den Vormieter ab, dessen Nachfolger vor der Grenze einzog', () => {
    const r = abzulegendeVormieter([vertrag('alt', {})], [haus([dg('2020-06-01')])], HEUTE);
    expect(r).toEqual([{ beleg_id: 'alt', objekt_id: 'haus', einheit_id: 'dg', beginn: '2015-03-01' }]);
  });

  it('laesst einen Vormieter stehen, dessen Nachfolger im Abrechnungsjahr einzog: er wird uebernommen (Punkt 3)', () => {
    expect(abzulegendeVormieter([vertrag('alt', {})], [haus([dg('2025-12-01')])], HEUTE)).toEqual([]);
  });

  it('legt nichts ab, wenn die Wohnung nicht ueber die Lage erkannt ist', () => {
    const r = abzulegendeVormieter([vertrag('alt', { einheit_bezeichnung: 'EG links', einheit_etage: 'Erdgeschoss' })],
      [haus([dg('2020-06-01')])], HEUTE);
    expect(r).toEqual([]);
  });

  it('legt nichts ab, wenn der Vermieter eine Rueckfrage zum Vertrag beantwortet hat', () => {
    const antworten = { 'rueckfrage_wohnung|DG|dg': { antwort: 'neu', am: '2026-10-15T10:00:00Z', wert: null } };
    expect(abzulegendeVormieter([vertrag('alt', {}, antworten)], [haus([dg('2020-06-01')])], HEUTE)).toEqual([]);
  });

  it('legt nichts ab ohne Lesung, ohne Beginn oder wenn aus dem Vertrag schon ein Mietverhaeltnis wurde', () => {
    const ohne: OffenerVertrag = { id: 'ohne', hinweis_antworten: null, gelesen: null };
    const ohneBeginn = vertrag('kein-beginn', { beginn: null });
    const einheit = { ...dg('2020-06-01'), mietverhaeltnisse: [mv('dg-neu', '2020-06-01'), mv('dg-alt', '2015-03-01', 'schon')] } as Einheit;
    expect(abzulegendeVormieter([ohne, ohneBeginn, vertrag('schon', {})], [haus([einheit])], HEUTE)).toEqual([]);
  });
});

describe('Im Archiv steht, wer abgelegt hat', () => {
  const lesung = { form: 'mietvertrag', mietbeginn: '2015-03-01', mietende: null };

  it('von der Software: „Von der Software eingeordnet“', () => {
    const v = fruehererVertragAusLesung(
      { id: 'alt', objekt_id: 'haus', geltende_art: 'mietvertrag', frueherer_vertrag_selbst_am: '2026-10-15T10:00:00Z' }, lesung, {},
    );
    const e = alsFruehererVertrag(v);
    expect(e).toMatchObject({ grund: 'vormieter_vor_grenze', eingeordnet_von: 'software' });
    expect(e.archivsatz).toBe(archivsatz('vormieter_vor_grenze'));
    expect(e.archivsatz).toMatch(/^Von der Software eingeordnet/);
  });

  it('vom Vermieter: wie bisher „Von Ihnen als früherer Vertrag markiert“', () => {
    const v = fruehererVertragAusLesung({ id: 'alt', objekt_id: 'haus', geltende_art: 'mietvertrag' }, lesung, {});
    expect(alsFruehererVertrag(v)).toMatchObject({ grund: 'von_ihnen_als_frueherer_vertrag', eingeordnet_von: 'vermieter' });
  });
});

// Nachpruefung #913, Ablauf 11: im Dachgeschoss von Haus A zog der Vormieter
// am 21.11.2025 aus, vom 22.11. bis 30.11. stand die Wohnung leer, am 01.12.
// zogen die Nachmieter ein. Abgerechnet wird Maerz bis Februar. Die
// Leerstandsabrechnung endet am 30.11. und ist trotzdem nicht sein Auszug.
describe('Der Auszug aus einer eigenen Abrechnung (ADR 0336, Punkt 4)', () => {
  const zeitraum = { zeitraum_von: '2025-03-01', zeitraum_bis: '2026-02-28' };
  const vormieter = { ...zeitraum, nutzung_von: '2025-03-01', nutzung_bis: '2025-11-21' };
  const leerstand = { ...zeitraum, nutzung_von: '2025-11-22', nutzung_bis: '2025-11-30' };

  it('nimmt den letzten Tag der Nutzung des Vormieters', () => {
    expect(auszugDerNutzung(vormieter, '2023-05-15')).toBe('2025-11-21');
  });

  it('nimmt das Ende des Leerstands danach nicht als seinen Auszug', () => {
    expect(auszugDerNutzung(leerstand, '2023-05-15')).toBeNull();
  });

  it('gilt auch fuer einen Vormieter, der erst im Zeitraum eingezogen ist', () => {
    expect(auszugDerNutzung({ ...zeitraum, nutzung_von: '2025-07-01', nutzung_bis: '2025-11-21' }, '2025-07-01')).toBe('2025-11-21');
  });

  it('ohne Beginn wie bisher, und eine Nutzung bis zum Ende des Zeitraums ist kein Auszug', () => {
    expect(auszugDerNutzung(leerstand)).toBe('2025-11-30');
    expect(auszugDerNutzung({ ...zeitraum, nutzung_von: '2025-12-01', nutzung_bis: '2026-02-28' }, '2025-12-01')).toBeNull();
  });
});
