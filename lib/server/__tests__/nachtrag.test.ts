// Der Nachtrag einer nachgereichten Seite an einem uebernommenen Vertrag.
// ADR 0435, Punkte 8 bis 10, Issue #1379.
//
// Ohne Datenbank: der Nachbau aus `nachbau-datenbank.ts`. Die Felder des
// Vertragsvorschlags gibt der Fall vor; wie sie gelesen werden, pruefen die
// Tests des Vertragsvorschlags.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const vorschlag = vi.hoisted(() => ({ felder: {} as Record<string, unknown> }));
vi.mock('@/lib/server/vertragsvorschlag', () => ({
  ladeVertragsfelder: async () => ({ ok: true, felder: vorschlag.felder }),
}));
/** Der gespeicherte Stand der Rechnung; wie er gelesen wird, pruefen die Tests der Bestaetigung. */
const rechnung = vi.hoisted(() => ({ eingang: null as Record<string, unknown> | null }));
vi.mock('@/lib/server/bestaetigen', () => ({
  ladeStand: async () => ({ eingang: rechnung.eingang, kopf: {}, zeilen: [], jeEinheit: [], messdienstnummern: [] }),
}));

import { Nachbau, NUTZER, type Zeile } from './nachbau-datenbank';
import {
  bildeNachtrag, bildeRechnungsnachtrag, erledigeRechnungsnachtrag, nachtragZu, rechnungsnachtragZu,
  schliesseNachtragOhneNeues, trageNachtragEin, type Bestand, type Rechnungsseite,
} from '@/lib/server/nachtrag';
import type { Vertragsfeld } from '@/lib/server/vertragsvorschlag';

const stelle = (beleg_id: string) => ({
  seite: 2, beleg_id, kasten: { links: 0, oben: 0, breite: 1, hoehe: 1 }, sicherheit: 0.9, woerter: 2, text: '', art: null,
});
const feld = (wert: number | string | null, auf: string | null): Vertragsfeld => ({
  wert, sicherheit: 0.9, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null,
  fundstelle: auf === null ? null : stelle(auf),
});
const BESTAND: Bestand = {
  mietverhaeltnisId: 'mv', beginn: '2020-01-01', ende: null, kautionCent: 0, kaltmieteCent: 65000, vorauszahlung: null,
};

describe('Was der Nachtrag zeigt', () => {
  it('ergaenzt Kaution und Vorauszahlungen, die am Mietverhaeltnis fehlen', () => {
    const n = bildeNachtrag({
      kaution_cent: feld(156000, 'p2'),
      vorauszahlung_betriebskosten_cent: feld(12000, 'p2'),
      vorauszahlung_heizkosten_cent: feld(3000, 'p2'),
    }, BESTAND, new Set(['p2']));
    expect(n.ergaenzungen.map((e) => [e.feld, e.wert])).toEqual([
      ['kaution_cent', 156000], ['vorauszahlung_betriebskosten_cent', 12000], ['vorauszahlung_heizkosten_cent', 3000],
    ]);
    expect(n.abweichungen).toEqual([]);
  });

  it('zaehlt nur, was auf einem nachgereichten Blatt steht', () => {
    const n = bildeNachtrag({ kaution_cent: feld(156000, 'v1'), kaltmiete_cent: feld(70000, null) }, BESTAND, new Set(['p2']));
    expect(n).toEqual({ ergaenzungen: [], abweichungen: [] });
  });

  it('nennt einen anderen Wert als Abweichung und ergaenzt ihn nicht', () => {
    const n = bildeNachtrag({
      kaution_cent: feld(156000, 'p2'),
      kaltmiete_cent: feld(73000, 'p2'),
      beginn: feld('2020-02-01', 'p2'),
      ende: feld('2025-12-31', 'p2'),
      vorauszahlung_betriebskosten_cent: feld(12000, 'p2'),
    }, { ...BESTAND, kautionCent: 150000, vorauszahlung: { id: 'vz', betriebskostenCent: 11000, heizkostenCent: 0 } }, new Set(['p2']));
    expect(n.ergaenzungen).toEqual([]);
    expect(n.abweichungen.map((a) => [a.feld, a.auf_der_seite, a.am_mietverhaeltnis])).toEqual([
      ['kaution_cent', 156000, 150000],
      ['vorauszahlung_betriebskosten_cent', 12000, 11000],
      ['kaltmiete_cent', 73000, 65000],
      ['beginn', '2020-02-01', '2020-01-01'],
      ['ende', '2025-12-31', null],
    ]);
  });

  it('schweigt bei gleichen Werten', () => {
    const n = bildeNachtrag({ kaltmiete_cent: feld(65000, 'p2'), beginn: feld('2020-01-01', 'p2') }, BESTAND, new Set(['p2']));
    expect(n).toEqual({ ergaenzungen: [], abweichungen: [] });
  });
});

describe('Den Nachtrag eintragen', () => {
  let db: Nachbau;
  const mv = () => db.tabellen.mietverhaeltnis[0];
  beforeEach(() => {
    db = new Nachbau();
    db.tabellen.beleg.push(
      { id: 'v1', benutzer_id: NUTZER, teil_von: null, seite: 1, vom_nutzer_geprueft: true, objekt_id: 'haus', dokumentart: 'mietvertrag' },
      { id: 'p2', benutzer_id: NUTZER, teil_von: 'v1', seite: 2, anschluss_grund: 'nachgereicht', objekt_id: 'haus' },
    );
    db.tabellen.mietverhaeltnis = [{ id: 'mv', benutzer_id: NUTZER, beleg_id: 'v1', beginn: '2020-01-01', ende: null, kaution_cent: 0 }];
    db.tabellen.kaltmiete_zeitraum = [{ id: 'km', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', betrag_cent: 65000 }];
    db.tabellen.vorauszahlung_zeitraum = [];
    vorschlag.felder = {
      kaution_cent: feld(156000, 'p2'),
      vorauszahlung_betriebskosten_cent: feld(12000, 'p2'),
      vorauszahlung_heizkosten_cent: feld(3000, 'p2'),
    };
  });

  it('zeigt den offenen Nachtrag, auch am Blatt gefragt', async () => {
    expect(await nachtragZu(db.als(), 'p2')).toMatchObject({
      ok: true, kopf_id: 'v1', mietverhaeltnis_id: 'mv', offen: true, blaetter: ['p2'],
    });
  });

  it('traegt nur das Gewaehlte ein, in Luecken, und erledigt den Nachtrag', async () => {
    const r = await trageNachtragEin(db.als(), 'v1', { uebernehmen: ['kaution_cent', 'vorauszahlung_betriebskosten_cent'] });
    expect(r).toMatchObject({ ok: true, eingetragen: ['kaution_cent', 'vorauszahlung_betriebskosten_cent'], geblieben: [] });
    expect(mv().kaution_cent).toBe(156000);
    expect(db.tabellen.vorauszahlung_zeitraum).toEqual([expect.objectContaining({
      mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', gueltig_bis: null,
      betriebskosten_cent: 12000, heizkosten_cent: 0, herkunft: 'vertrag',
    })]);
    expect(db.tabellen.beleg.find((b) => b.id === 'p2')?.anschluss_grund).toBe('nachgetragen');
    expect(await nachtragZu(db.als(), 'v1')).toMatchObject({ ok: true, offen: false, ergaenzungen: [] });
  });

  it('laesst einen Wert stehen, den es inzwischen gibt', async () => {
    mv().kaution_cent = 100000;
    db.tabellen.vorauszahlung_zeitraum.push({ id: 'vz', mietverhaeltnis_id: 'mv', gueltig_ab: '2020-01-01', betriebskosten_cent: 0, heizkosten_cent: 2500 });
    const r = await trageNachtragEin(db.als(), 'v1', {
      uebernehmen: ['kaution_cent', 'vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent'],
    });
    expect(r).toMatchObject({ ok: true, eingetragen: ['vorauszahlung_betriebskosten_cent'], geblieben: ['kaution_cent', 'vorauszahlung_heizkosten_cent'] });
    expect(mv().kaution_cent).toBe(100000);
    expect(db.tabellen.vorauszahlung_zeitraum[0]).toMatchObject({ betriebskosten_cent: 12000, heizkosten_cent: 2500 });
  });

  it('schliesst auch ohne Wahl ab', async () => {
    expect(await trageNachtragEin(db.als(), 'v1', { uebernehmen: [] })).toMatchObject({ ok: true, eingetragen: [], geblieben: [] });
    expect(mv().kaution_cent).toBe(0);
    expect(db.tabellen.beleg.find((b) => b.id === 'p2')?.anschluss_grund).toBe('nachgetragen');
  });

  it('nimmt die Werte nie aus dem Rumpf und nur bekannte Felder', async () => {
    expect(await trageNachtragEin(db.als(), 'v1', { uebernehmen: ['kaltmiete_cent'] })).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(await trageNachtragEin(db.als(), 'v1', { uebernehmen: 'kaution_cent' })).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    expect(await trageNachtragEin(db.als(), 'v1', { uebernehmen: ['kaution_cent'], kaution_cent: 1 } as Zeile)).toMatchObject({ ok: true });
    expect(mv().kaution_cent).toBe(156000);
  });

  it('stellt keine Frage, wenn die Seite nichts Neues traegt (ADR 0446, Punkt 9)', async () => {
    vorschlag.felder = { kaltmiete_cent: feld(65000, 'p2') };
    expect(await nachtragZu(db.als(), 'v1')).toMatchObject({ ok: true, offen: false, blaetter: ['p2'], ergaenzungen: [], abweichungen: [] });
  });

  it('erledigt nach dem Nachreichen nur einen Nachtrag ohne Neues', async () => {
    expect(await schliesseNachtragOhneNeues(db.als(), 'v1')).toBe(true);
    expect(db.tabellen.beleg.find((b) => b.id === 'p2')?.anschluss_grund).toBe('nachgereicht');
    vorschlag.felder = {};
    expect(await schliesseNachtragOhneNeues(db.als(), 'v1')).toBe(false);
    expect(db.tabellen.beleg.find((b) => b.id === 'p2')?.anschluss_grund).toBe('nachgetragen');
  });

  it('sagt ohne uebernommenen Vertrag ab', async () => {
    db.tabellen.mietverhaeltnis = [];
    expect(await nachtragZu(db.als(), 'v1')).toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'noch_nicht_uebernommen' });
  });
});

// --- An einer uebernommenen Rechnung (ADR 0446, Punkte 15 und 16) ---------------------

const GESPEICHERT = {
  lieferant: 'Stadtwerke Muster', rechnungsnummer: 'R-4711', rechnungsdatum: '2026-03-01',
  bruttobetrag_cent: 11900, nettobetrag_cent: 10000,
  positionen: [{ betrag_cent: 6000 }, { betrag_cent: 4000 }],
};
const seite = (blatt: string, gelesen: Partial<Rechnungsseite['gelesen']>): Rechnungsseite => ({
  blatt,
  gelesen: {
    lieferant: null, rechnungsnummer: null, rechnungsdatum: null, bruttobetragCent: null, nettobetragCent: null,
    positionen: [], ...gelesen,
  },
});
const zeile = (betragCent: number, bezeichnung = 'Wartung') => ({ bezeichnung, betragCent, von: null, bis: null, fundstelle: null });

describe('Was eine nachgereichte Seite einer Rechnung Neues liefert', () => {
  it('nennt ein Kopffeld, das anders oder zusaetzlich auf der Seite steht', () => {
    const n = bildeRechnungsnachtrag({ ...GESPEICHERT, nettobetrag_cent: null } as never, [
      seite('p2', { lieferant: 'stadtwerke  muster', bruttobetragCent: 15470, nettobetragCent: 13000 }),
    ]);
    expect(n.felder).toEqual([
      { feld: 'bruttobetrag_cent', auf_der_seite: 15470, gespeichert: 11900, blatt: 'p2' },
      { feld: 'nettobetrag_cent', auf_der_seite: 13000, gespeichert: null, blatt: 'p2' },
    ]);
  });

  it('nennt jede Zeile der Seite, die keine gespeicherte Zeile mit demselben Betrag deckt', () => {
    const n = bildeRechnungsnachtrag(GESPEICHERT as never, [
      seite('p2', { positionen: [zeile(4000), zeile(3000, 'Material'), zeile(3000, 'Anfahrt')] }),
    ]);
    expect(n.positionen.map((p) => [p.bezeichnung, p.betrag_cent, p.blatt])).toEqual([
      ['Material', 3000, 'p2'], ['Anfahrt', 3000, 'p2'],
    ]);
  });

  it('findet nichts Neues, wenn die Seite wiederholt, was gespeichert ist', () => {
    const n = bildeRechnungsnachtrag(GESPEICHERT as never, [seite('p2', {
      lieferant: 'Stadtwerke Muster', rechnungsnummer: 'R-4711', bruttobetragCent: 11900, positionen: [zeile(6000)],
    })]);
    expect(n).toEqual({ felder: [], positionen: [] });
  });

  it('nimmt je Feld die erste Seite, die es traegt', () => {
    const n = bildeRechnungsnachtrag(GESPEICHERT as never, [
      seite('p2', { rechnungsnummer: 'R-4712' }), seite('p3', { rechnungsnummer: 'R-4713' }),
    ]);
    expect(n.felder).toEqual([{ feld: 'rechnungsnummer', auf_der_seite: 'R-4712', gespeichert: 'R-4711', blatt: 'p2' }]);
  });
});

describe('Der Rechnungsnachtrag am Dokument', () => {
  let db: Nachbau;
  const lesung = (beleg_id: string, vorschlag: unknown, herkunft = 'modell') => db.tabellen.beleg_extraktion.push({
    id: `l-${db.tabellen.beleg_extraktion.length}`, benutzer_id: NUTZER, beleg_id, herkunft, fehler: null, vorschlag,
    erstellt_am: db.jetzt(),
  });
  beforeEach(() => {
    db = new Nachbau();
    db.tabellen.beleg.push(
      { id: 'r1', benutzer_id: NUTZER, teil_von: null, seite: 1, vom_nutzer_geprueft: true, objekt_id: 'haus', dokumentart: 'rechnung', bruttobetrag_cent: 11900 },
      { id: 'p2', benutzer_id: NUTZER, teil_von: 'r1', seite: 2, anschluss_grund: 'nachgereicht', objekt_id: 'haus' },
    );
    rechnung.eingang = GESPEICHERT;
    lesung('p2', { form: 'rechnung', ...seite('p2', { positionen: [zeile(1900, 'Zuschlag')] }).gelesen });
  });

  it('zeigt die neue Zeile, auch am Blatt gefragt', async () => {
    expect(await rechnungsnachtragZu(db.als(), 'p2')).toMatchObject({
      ok: true, kopf_id: 'r1', offen: true, blaetter: ['p2'], felder: [],
      positionen: [{ bezeichnung: 'Zuschlag', betrag_cent: 1900, blatt: 'p2' }],
    });
  });

  it('ist nicht offen, wenn die Seite nichts Neues traegt', async () => {
    rechnung.eingang = { ...GESPEICHERT, positionen: [...GESPEICHERT.positionen, { betrag_cent: 1900 }] };
    expect(await rechnungsnachtragZu(db.als(), 'r1')).toMatchObject({ ok: true, offen: false, positionen: [] });
  });

  it('zaehlt nur die eigene Lesung der Seite, nicht die vereinigte und keine gescheiterte', async () => {
    db.tabellen.beleg_extraktion.length = 0;
    lesung('p2', { form: 'rechnung', ...seite('p2', { bruttobetragCent: 1 }).gelesen }, 'zusammengefuehrt');
    expect(await rechnungsnachtragZu(db.als(), 'r1')).toMatchObject({ ok: true, offen: false });
  });

  it('erledigt den Nachtrag, wenn der Vermieter die Werte liegen laesst, und aendert sonst nichts', async () => {
    expect(await erledigeRechnungsnachtrag(db.als(), 'r1')).toMatchObject({ ok: true, kopf_id: 'r1', blaetter: ['p2'] });
    expect(db.tabellen.beleg.find((b) => b.id === 'p2')?.anschluss_grund).toBe('nachgetragen');
    expect(db.tabellen.beleg.find((b) => b.id === 'r1')).toMatchObject({ vom_nutzer_geprueft: true, bruttobetrag_cent: 11900 });
    expect(await rechnungsnachtragZu(db.als(), 'r1')).toMatchObject({ ok: true, offen: false, blaetter: [] });
  });

  it('erledigt nach dem Nachreichen an der Rechnung nur einen Nachtrag ohne Neues', async () => {
    expect(await schliesseNachtragOhneNeues(db.als(), 'r1')).toBe(true);
    rechnung.eingang = { ...GESPEICHERT, positionen: [...GESPEICHERT.positionen, { betrag_cent: 1900 }] };
    expect(await schliesseNachtragOhneNeues(db.als(), 'r1')).toBe(false);
    expect(db.tabellen.beleg.find((b) => b.id === 'p2')?.anschluss_grund).toBe('nachgetragen');
  });

  it('sagt an einer Rechnung ab, die nicht uebernommen ist', async () => {
    db.tabellen.beleg[0].vom_nutzer_geprueft = false;
    expect(await rechnungsnachtragZu(db.als(), 'r1')).toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'noch_nicht_uebernommen' });
  });
});
