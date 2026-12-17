// Die Serverwege der Flaeche aus der eigenen Abrechnung, gegen den Nachbau der
// Datenbank im Speicher. ADR 0356, Punkt 2, Issue #1029.
//
// Nachgebaut ist das Haus aus dem Testlauf vom 2026-10-12: drei Wohnungen
// "EG", "2 Geschoss", "DG" ohne Flaeche, drei ohne Karte uebernommene eigene
// Abrechnungen 01.08.2024 bis 31.07.2025 mit 181, 104 und 76 m² bei 361 m².
// Kennungen erfunden, keine Namen.

import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Nachbau, type Zeile } from '@/lib/server/__tests__/nachbau-datenbank';
import { ladeObjektbaeume } from '@/lib/server/stammdaten';
import {
  ladeAbrechnungenDesHauses, uebernimmWohnflaeche, vorauszahlungsvergleicheDesHauses, wohnflaechenNachziehen,
  zieheWohnflaechenNach,
} from '@/lib/server/wohnung-der-abrechnung';

const OBJEKT = randomUUID();
const WOHNUNG = { eg: randomUUID(), og: randomUUID(), dg: randomUUID() };
const BELEG = { eg: randomUUID(), og: randomUUID(), dg: randomUUID() };
const LAGE = { eg: '0. Erdgeschoss', og: '1. Obergeschoss', dg: '0. Dachgeschoss' };
const FLAECHE = { eg: 181, og: 104, dg: 76 };
const BESTAND = { eg: 'EG', og: '2 Geschoss', dg: 'DG' };
type Lage = keyof typeof WOHNUNG;
const LAGEN: Lage[] = ['eg', 'og', 'dg'];

let db: Nachbau;

function haus(): void {
  db = new Nachbau();
  db.tabellen.objekt.push({ id: OBJEKT, benutzer_id: 'nutzer-nachbau' });
  for (const l of LAGEN) {
    db.tabellen.einheit.push({
      id: WOHNUNG[l], objekt_id: OBJEKT, bezeichnung: BESTAND[l], etage: l === 'eg' ? 'EG' : null,
      wird_vermietet: true, nutzungsart: 'wohnen', wohnflaeche_m2: null, wohnflaeche_herkunft: null, wohnflaeche_aus_beleg_id: null,
    });
    db.tabellen.beleg.push({ id: BELEG[l], objekt_id: OBJEKT, automatisch_uebernommen_am: '2026-10-08T15:10:00Z', vom_nutzer_geprueft: false });
    const ea = randomUUID();
    (db.tabellen.eigene_abrechnung ??= []).push({
      id: ea, beleg_id: BELEG[l], objekt_id: OBJEKT, einheit_id: null,
      zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31', nutzung_von: null, nutzung_bis: null,
      gesamtflaeche_m2: 361, bezugsgroesse_einheit_m2: FLAECHE[l], vorauszahlung_cent: 100_000,
    });
    (db.tabellen.eigene_abrechnung_position ??= []).push(
      { id: randomUUID(), eigene_abrechnung_id: ea, bezugsgroesse_text: `${FLAECHE[l]},00 m²`, bezugsgroesse_gesamt_text: '361,00 m²' },
      { id: randomUUID(), eigene_abrechnung_id: ea, bezugsgroesse_text: '1,00 Pers.', bezugsgroesse_gesamt_text: '5,58 Pers.' },
    );
    db.tabellen.beleg_extraktion.push({
      id: randomUUID(), beleg_id: BELEG[l], erstellt_am: '2026-10-08T15:09:39Z',
      vorschlag: {
        form: 'eigene_abrechnung', einheitBezeichnung: LAGE[l],
        gesamtflaecheHundertstel: 36_100, bezugsgroesseEinheitHundertstel: FLAECHE[l] * 100,
      },
      verankerung: { gesamtflaeche: { gesucht: true, gefunden: true, minimum: 0.9999, mittel: 0.9999 } },
    });
  }
}

const einheit = (l: Lage): Zeile => db.tabellen.einheit.find((e) => e.id === WOHNUNG[l])!;
const vermerkt = () => (db.tabellen.protokoll ?? []).filter((p) => p.handlung === 'einheit.wohnflaeche_aus_abrechnung');

beforeEach(haus);

describe('wohnflaechenNachziehen', () => {
  it('traegt im Lauf alle drei Flaechen still ein, mit Herkunft und Vermerk', async () => {
    const nachzug = await wohnflaechenNachziehen(db.als(), OBJEKT);
    expect('ok' in nachzug).toBe(false);
    if ('ok' in nachzug) return;
    expect(nachzug.eingetragen.map((v) => v.einheit_id)).toEqual(LAGEN.map((l) => WOHNUNG[l]));
    expect(nachzug.vorschlaege).toEqual([]);
    for (const l of LAGEN) {
      expect(einheit(l)).toMatchObject({
        wohnflaeche_m2: FLAECHE[l], wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: BELEG[l],
        // Migration 0132 (#1150): still, ohne Bedenken.
        wohnflaeche_still: true, wohnflaeche_bedenken: [],
      });
    }
    expect(vermerkt()).toHaveLength(3);
    expect(vermerkt()[0].einzelheiten).toMatchObject({ still: true, hundertstel: 18_100 });
  });

  it('ist wiederholbar: beim zweiten Mal kommt nichts dazu', async () => {
    await wohnflaechenNachziehen(db.als(), OBJEKT);
    const zweiter = await wohnflaechenNachziehen(db.als(), OBJEKT);
    expect(zweiter).toEqual({ eingetragen: [], vorschlaege: [] });
    expect(vermerkt()).toHaveLength(3);
  });

  it('schreibt nie ueber eine vorhandene Flaeche, und die Summe haelt die anderen an', async () => {
    einheit('eg').wohnflaeche_m2 = 180;
    const nachzug = await wohnflaechenNachziehen(db.als(), OBJEKT);
    if ('ok' in nachzug) throw new Error(nachzug.meldung);
    expect(nachzug.eingetragen).toEqual([]);
    expect(nachzug.vorschlaege.map((v) => [v.einheit_id, v.bedenken])).toEqual([
      [WOHNUNG.og, ['summe_weicht_ab']], [WOHNUNG.dg, ['summe_weicht_ab']],
    ]);
    expect(einheit('eg').wohnflaeche_m2).toBe(180);
    expect(einheit('og').wohnflaeche_m2).toBeNull();
    expect(vermerkt()).toEqual([]);
  });

  it('laesst eine von Hand geleerte Flaeche leer und schlaegt sie nur vor', async () => {
    einheit('eg').wohnflaeche_herkunft = 'hand';
    const nachzug = await wohnflaechenNachziehen(db.als(), OBJEKT);
    if ('ok' in nachzug) throw new Error(nachzug.meldung);
    expect(nachzug.vorschlaege).toMatchObject([{ einheit_id: WOHNUNG.eg, still: false, bedenken: ['bewusst_leer'] }]);
    expect(einheit('eg')).toMatchObject({ wohnflaeche_m2: null, wohnflaeche_herkunft: 'hand' });
    expect(nachzug.eingetragen.map((v) => v.einheit_id)).toEqual([WOHNUNG.og, WOHNUNG.dg]);
  });

  it('sucht nicht, wo die Abrechnung mit Karte ohne Wohnung uebernommen ist', async () => {
    db.tabellen.beleg.find((b) => b.id === BELEG.eg)!.automatisch_uebernommen_am = null;
    const nachzug = await wohnflaechenNachziehen(db.als(), OBJEKT);
    if ('ok' in nachzug) throw new Error(nachzug.meldung);
    // Ohne Flaeche fuer das EG geht die Summe nicht auf: nichts still.
    expect(nachzug.eingetragen).toEqual([]);
    expect(nachzug.vorschlaege.map((v) => v.einheit_id)).toEqual([WOHNUNG.og, WOHNUNG.dg]);
    expect(nachzug.vorschlaege.every((v) => v.bedenken.includes('summe_offen'))).toBe(true);
  });

  it('nimmt nur Lesungen einer eigenen Abrechnung', async () => {
    const lesung = db.tabellen.beleg_extraktion.find((e) => e.beleg_id === BELEG.og)!;
    lesung.vorschlag = { ...(lesung.vorschlag as Zeile), form: 'rechnung' };
    const geladen = await ladeAbrechnungenDesHauses(db.als(), OBJEKT);
    if ('ok' in geladen) throw new Error(geladen.meldung);
    expect(geladen.stand.get(BELEG.og)).toEqual({ einheit_id: null, wohnung: null });
    expect(geladen.stand.get(BELEG.eg)).toEqual({ einheit_id: WOHNUNG.eg, wohnung: 'bezeichnung' });
  });

  it('meldet einen Fehler beim Laden, statt ihn zu verschlucken', async () => {
    db.scheitert = (tabelle) => (tabelle === 'eigene_abrechnung_position' ? 'Verbindung abgerissen' : null);
    const nachzug = await wohnflaechenNachziehen(db.als(), OBJEKT);
    expect(nachzug).toMatchObject({ ok: false, code: 'serverfehler' });
    expect(einheit('eg').wohnflaeche_m2).toBeNull();
  });
});

describe('zieheWohnflaechenNach (POST /api/objekte/[id]/wohnflaechen)', () => {
  it('antwortet mit dem, was eingetragen ist', async () => {
    const antwort = await zieheWohnflaechenNach(db.als(), OBJEKT);
    expect(antwort).toMatchObject({ ok: true, objekt_id: OBJEKT, vorschlaege: [] });
    if (antwort.ok) expect(antwort.eingetragen).toHaveLength(3);
  });

  it('kennt eine ungueltige oder fremde Kennung nicht, ohne Serverfehler', async () => {
    for (const id of ['kein-objekt', randomUUID()]) {
      expect(await zieheWohnflaechenNach(db.als(), id))
        .toMatchObject({ ok: false, code: 'objekt_nicht_gefunden', kennung: 'gibt_es_nicht_mehr' });
    }
  });
});

describe('uebernimmWohnflaeche (POST /api/einheiten/[id]/wohnflaeche)', () => {
  it('uebernimmt den Vorschlag fuer eine von Hand geleerte Flaeche', async () => {
    einheit('eg').wohnflaeche_herkunft = 'hand';
    const antwort = await uebernimmWohnflaeche(db.als(), WOHNUNG.eg, { beleg_id: BELEG.eg });
    // Seit Migration 0132 mit der Art der Uebernahme (#1150): vom Vermieter, mit den Bedenken.
    expect(antwort).toEqual({
      ok: true, einheit_id: WOHNUNG.eg, wohnflaeche_m2: 181, wohnflaeche_herkunft: 'abrechnung', beleg_id: BELEG.eg,
      wohnflaeche_uebernahme: { still: false, bedenken: ['bewusst_leer'] },
    });
    expect(einheit('eg')).toMatchObject({
      wohnflaeche_m2: 181, wohnflaeche_herkunft: 'abrechnung', wohnflaeche_aus_beleg_id: BELEG.eg,
      wohnflaeche_still: false, wohnflaeche_bedenken: ['bewusst_leer'],
    });
    expect(vermerkt()[0].einzelheiten).toMatchObject({ still: false, beleg_id: BELEG.eg });
  });

  it('schreibt nie ueber eine vorhandene Flaeche', async () => {
    einheit('eg').wohnflaeche_m2 = 180;
    expect(await uebernimmWohnflaeche(db.als(), WOHNUNG.eg, { beleg_id: BELEG.eg }))
      .toMatchObject({ ok: false, code: 'zustand_unmoeglich', kennung: 'wohnflaeche_schon_eingetragen' });
    expect(einheit('eg').wohnflaeche_m2).toBe(180);
  });

  it('nimmt nur, was der Server selbst vorschlaegt', async () => {
    expect(await uebernimmWohnflaeche(db.als(), WOHNUNG.eg, { beleg_id: BELEG.dg }))
      .toMatchObject({ ok: false, code: 'stand_geaendert', kennung: 'wohnflaeche_vorschlag_entfallen' });
    expect(einheit('eg').wohnflaeche_m2).toBeNull();
  });

  it('sagt, was fehlt, und kennt eine ungueltige Kennung nicht', async () => {
    expect(await uebernimmWohnflaeche(db.als(), WOHNUNG.eg, {}))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', kennung: 'angabe_fehlt', feld: 'beleg_id' });
    expect(await uebernimmWohnflaeche(db.als(), 'keine-kennung', { beleg_id: BELEG.eg }))
      .toMatchObject({ ok: false, code: 'objekt_nicht_gefunden', kennung: 'gibt_es_nicht_mehr' });
    expect(await uebernimmWohnflaeche(db.als(), randomUUID(), { beleg_id: BELEG.eg }))
      .toMatchObject({ ok: false, code: 'objekt_nicht_gefunden', kennung: 'gibt_es_nicht_mehr' });
  });
});

describe('vorauszahlungsvergleicheDesHauses', () => {
  it('vergleicht mit der gefundenen Wohnung, aus dem einmal geladenen Haus', async () => {
    const mv = randomUUID();
    (db.tabellen.vorauszahlung_zeitraum ??= []).push(
      { id: randomUUID(), mietverhaeltnis_id: mv, gueltig_ab: '1998-07-01', betriebskosten_cent: 15_000, heizkosten_cent: 0 },
    );
    const geladen = await ladeAbrechnungenDesHauses(db.als(), OBJEKT);
    const vergleich = await vorauszahlungsvergleicheDesHauses(db.als(), geladen,
      [{ id: mv, einheit_id: WOHNUNG.og, beginn: '1998-07-01', ende: null }]);
    expect(vergleich.get(mv)).toEqual({
      beleg_id: BELEG.og, von: '2024-08-01', bis: '2025-07-31', abrechnung_cent: 100_000, eingetragen_cent: 180_000,
    });
  });
});

// Migration 0132 (#1150): die Oberflaeche unterscheidet klar gelesen (still)
// und vom Vermieter uebernommen, mit den Bedenken. Von Hand sagt die Herkunft.
describe('Wie die Flaeche an die Einheit kam, im Objektbaum', () => {
  it('still, vom Vermieter mit Bedenken, oder nichts bei anderer Herkunft', async () => {
    einheit('eg').wohnflaeche_herkunft = 'hand';
    await wohnflaechenNachziehen(db.als(), OBJEKT);
    await uebernimmWohnflaeche(db.als(), WOHNUNG.eg, { beleg_id: BELEG.eg });
    // Eine Flaeche, die danach von Hand geaendert ist, behaelt alte Werte in
    // der Zeile nicht als Aussage: die Herkunft entscheidet.
    Object.assign(einheit('dg'), { wohnflaeche_herkunft: 'hand', wohnflaeche_aus_beleg_id: null });
    const liste = await ladeObjektbaeume(db.als());
    if (!liste.ok) throw new Error(liste.meldung);
    const je = new Map(liste.objekte[0].einheiten.map((e) => [e.id, e.wohnflaeche_uebernahme]));
    expect(je.get(WOHNUNG.og)).toEqual({ still: true, bedenken: [] });
    expect(je.get(WOHNUNG.eg)).toEqual({ still: false, bedenken: ['bewusst_leer'] });
    expect(je.get(WOHNUNG.dg)).toBeNull();
  });
});
