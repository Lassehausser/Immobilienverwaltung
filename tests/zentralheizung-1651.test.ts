// Heizkosten direkt an den Versorger (Issue #1651, ADR 0487): was der Server
// aus den beiden Angaben an der Einheit und der Antwort am Mietverhaeltnis
// macht. Rein, ohne Datenbank; die Rechnung selbst halten die Golden Tests in
// lib/abrechnung/__tests__/zentralanlage.test.ts. Hier dazu einmal der ganze
// Weg: Antwort -> `nichtUmgelegt` -> Kern, mit denselben Zahlen.

import { describe, expect, it } from 'vitest';
import { KATALOG } from '@/lib/katalog';
import { MELDUNGEN, satzZu } from '@/lib/meldungen';
import { BLEIBT, ENTFAELLT, KOSTEN_DER_EIGENEN_THERME, UNKLAR, kreisDerKostenart } from '@/lib/zentralanlage';
import {
  alsThermeDerEinzigen, heizkostenhinweis, versorgtSichSelbst, heizkostenImZeitraum, heizungAnDerEinheit, thermeNichtUmgelegt, zentralanlagenbefunde,
  type Heizungseinheit, type Heizungsposition,
} from '@/lib/server/zentralheizung';
import { rechneAbrechnung, type Kostenzeile } from '@/lib/abrechnung/abrechnung';
import { heizkostenOhneAnschluss } from '@/lib/server/vertragsvorschlag';

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

const EINHEITEN: Heizungseinheit[] = [
  { id: 'eg', bezeichnung: 'EG', an_zentralheizung: true, warmwasser_zentral: true },
  { id: 'og', bezeichnung: 'OG', an_zentralheizung: true, warmwasser_zentral: true },
  { id: 'dg', bezeichnung: 'DG', an_zentralheizung: false, warmwasser_zentral: false },
];

function mv(id: string, einheit_id: string, wartung: string | null = null) {
  return { id, einheit_id, beginn: '2020-01-01', ende: null, wartung_eigene_therme: wartung };
}

function position(p: Partial<Heizungsposition> & Pick<Heizungsposition, 'id' | 'code'>): Heizungsposition {
  return {
    beleg_id: `b-${p.id}`, bezeichnung: null, lieferant: 'Beispiel Kehrbezirk', schluessel: 'wohnflaeche',
    einheit_id: null, betrag_cent: 10_000, ...p,
  };
}

describe('Die Liste der Kostenarten der Zentralanlage (Punkt 9)', () => {
  it('nennt nur Codes aus dem Katalog, und keinen in zwei Gruppen', () => {
    const codes = new Set(KATALOG.map((k) => k.code));
    const alle = [...Object.keys(ENTFAELLT), ...BLEIBT, ...UNKLAR];
    expect(alle.filter((c) => !codes.has(c))).toEqual([]);
    expect(new Set(alle).size).toBe(alle.length);
  });

  it('gibt Brennstoff, Warmwasser, Messgeraete, Wartung, Schornsteinfeger und Messdienst einen Kreis', () => {
    expect(['heizung', 'warmwasser', 'heizung_warmwasser_verbunden', 'messgeraetemiete_heizung',
      'messgeraetemiete_warmwasser', 'heizung_wartung', 'schornsteinfeger', 'messdienst'].map(kreisDerKostenart))
      .toEqual(['heizung', 'warmwasser', 'verbunden', 'heizung', 'warmwasser', 'anlage', 'anlage', 'anlage']);
  });

  it('laesst Wasser, Unklares und alles uebrige ohne Kreis', () => {
    for (const code of ['wasserversorgung', 'entwaesserung', 'messgeraetemiete_kaltwasser', 'wartung_unbestimmt', 'grundsteuer', null, '']) {
      expect(kreisDerKostenart(code), String(code)).toBeNull();
    }
    expect(KOSTEN_DER_EIGENEN_THERME).toEqual(['heizung_wartung', 'schornsteinfeger']);
  });
});

describe('Fragen und Hinweise je Lauf', () => {
  const grundlage = {
    einheiten: EINHEITEN, mietverhaeltnisse: [mv('a', 'eg'), mv('b', 'og'), mv('c', 'dg')],
    positionen: [] as Heizungsposition[], vorauszahlungen: [], zeitraum: JAHR,
  };

  it('ohne Einheit ausserhalb der Anlage kommt nichts, wie bei jedem Objekt bisher', () => {
    const alle = EINHEITEN.map((e) => ({ ...e, an_zentralheizung: true, warmwasser_zentral: true }));
    const r = zentralanlagenbefunde({
      ...grundlage, einheiten: alle,
      positionen: [position({ id: 'k', code: 'schornsteinfeger', schluessel: 'direktzuordnung', einheit_id: 'dg' })],
      vorauszahlungen: [{ mietverhaeltnis_id: 'c', gueltig_ab: '2020-01-01', heizkosten_cent: 5_000 }],
    });
    expect(r).toEqual({ gruende: [], hinweise: [] });
    // Fehlt die Spalte (alter Stand), gilt ja.
    expect(zentralanlagenbefunde({ ...grundlage, einheiten: [{ id: 'eg', bezeichnung: 'EG' }] })).toEqual({ gruende: [], hinweise: [] });
  });

  it('fragt einmal je Mietverhaeltnis, wenn eine Rechnung der Therme direkt zugeordnet ist', () => {
    const therme = position({ id: 'k', code: 'schornsteinfeger', schluessel: 'direktzuordnung', einheit_id: 'dg' });
    const wartung = position({ id: 'w', code: 'heizung_wartung', schluessel: 'direktzuordnung', einheit_id: 'dg' });
    const r = zentralanlagenbefunde({ ...grundlage, positionen: [therme, wartung] });
    expect(r.gruende).toEqual([{
      art: 'rechenkern', kennung: 'therme_wartung_frage', werte: { einheit: 'DG' }, mietverhaeltnis_id: 'c', einheit_id: 'dg',
      meldung: 'Tragen die Mieter in „DG“ Wartung und Schornsteinfeger ihrer eigenen Therme selbst? Steht im Mietvertrag nur, '
        + 'dass sie die Heizkosten direkt zahlen, gilt im Zweifel: ja, sie tragen sie selbst.',
    }]);
    // Beantwortet, mit einer der beiden Antworten: keine Frage mehr.
    for (const antwort of ['mieter_selbst', 'vermieter_legt_um']) {
      expect(zentralanlagenbefunde({ ...grundlage, mietverhaeltnisse: [mv('c', 'dg', antwort)], positionen: [therme] }).gruende).toEqual([]);
    }
    // Ohne Rechnung der Therme fragt nichts; eine Rechnung der Zentrale auch nicht.
    expect(zentralanlagenbefunde({ ...grundlage, positionen: [position({ id: 'z', code: 'schornsteinfeger' })] }).gruende).toEqual([]);
    // Eine Direktzuordnung an mehrere Einheiten mit Anteil trifft sie auch.
    const anteil = position({ id: 'm', code: 'heizung_wartung', schluessel: 'direktzuordnung', anteile_einheiten: ['dg', 'og'] });
    expect(zentralanlagenbefunde({ ...grundlage, positionen: [anteil] }).gruende.map((g) => g.art === 'rechenkern' && g.mietverhaeltnis_id)).toEqual(['c']);
  });

  it('haelt Heiz- und Warmwasserkosten in einem Betrag an, wenn eine Einheit nur an einem haengt (Punkt 6)', () => {
    const gemischt = EINHEITEN.map((e) => (e.id === 'dg' ? { ...e, warmwasser_zentral: true } : e));
    const beides = position({ id: 'v', code: 'heizung_warmwasser_verbunden', lieferant: 'Beispiel Energie' });
    const r = zentralanlagenbefunde({ ...grundlage, einheiten: gemischt, positionen: [beides] });
    expect(r.gruende).toEqual([expect.objectContaining({
      art: 'rechenkern', kennung: 'heizkosten_verbunden_getrennt', position_id: 'v', einheit_id: 'dg',
      meldung: 'Die Rechnung von Beispiel Energie nennt Heiz- und Warmwasserkosten in einem Betrag, und „DG“ hängt nur an '
        + 'einem der beiden. Geben Sie Heizung und Warmwasser getrennt an.',
    })]);
    // Vom Messdienst verteilt: kein Halt (Punkt 8).
    expect(zentralanlagenbefunde({ ...grundlage, einheiten: gemischt, positionen: [{ ...beides, schluessel: 'externe_abrechnung' }] }).gruende).toEqual([]);
  });

  it('nennt eine Rechnung der Anlage, an der keine Einheit haengt (das Reihenhaus)', () => {
    const rh: Heizungseinheit[] = [{ id: 'rh', bezeichnung: 'Reihenhaus', an_zentralheizung: false, warmwasser_zentral: false }];
    const kehren = position({ id: 'k', code: 'schornsteinfeger', bezeichnung: 'Schornsteinreinigung', betrag_cent: 8_500 });
    const r = zentralanlagenbefunde({ ...grundlage, einheiten: rh, mietverhaeltnisse: [mv('r', 'rh')], positionen: [kehren] });
    expect(r.hinweise[0]).toEqual({
      art: 'zentralanlage_ohne_einheit', kennung: 'zentralanlage_ohne_einheit',
      werte: { lieferant: 'Beispiel Kehrbezirk', kostenart: 'Schornsteinreinigung', betrag: '85,00 €' },
      meldung: 'Schornsteinreinigung über 85,00 € von Beispiel Kehrbezirk gehört zur Zentralheizung, an der keine Einheit hängt, '
        + 'und wird nicht umgelegt. Betrifft sie die eigene Therme einer Einheit, ordnen Sie sie dieser Einheit direkt zu.',
      position_id: 'k', beleg_id: 'b-k', kostenart_code: 'schornsteinfeger', betrag_cent: 8_500,
    });
    // Der Einheit direkt zugeordnet: kein Hinweis, die Frage kommt.
    const direkt = zentralanlagenbefunde({
      ...grundlage, einheiten: rh, mietverhaeltnisse: [mv('r', 'rh')],
      positionen: [{ ...kehren, schluessel: 'direktzuordnung', einheit_id: 'rh' }],
    });
    expect(direkt.hinweise.map((h) => h.art)).toEqual(['co2_selbstversorger']);
    expect(direkt.gruende.map((g) => g.art === 'rechenkern' && g.kennung)).toEqual(['therme_wartung_frage']);
  });

  it('nennt eine Vorauszahlung Heizkosten ueber 0 € und den Anspruch auf die CO2-Kosten (Punkte 3 und 4)', () => {
    const r = zentralanlagenbefunde({
      ...grundlage,
      vorauszahlungen: [
        { mietverhaeltnis_id: 'c', gueltig_ab: '2020-01-01', heizkosten_cent: 0 },
        { mietverhaeltnis_id: 'c', gueltig_ab: '2024-07-01', heizkosten_cent: 4_000 },
        // An einer angeschlossenen Einheit ist sie richtig.
        { mietverhaeltnis_id: 'a', gueltig_ab: '2020-01-01', heizkosten_cent: 9_000 },
      ],
    });
    expect(r.gruende).toEqual([]);
    expect(r.hinweise).toEqual([
      {
        art: 'heizkosten_vorauszahlung_ohne_zentralheizung', kennung: 'heizkosten_vorauszahlung_ohne_zentralheizung',
        werte: { einheit: 'DG', betrag: '40,00 €' }, beleg_id: null, mietverhaeltnis: 'c', einheit_id: 'dg', heizkosten_cent: 4_000,
        meldung: 'Die Vorauszahlung für Heizkosten von 40,00 € passt nicht dazu, dass „DG“ nicht an der Zentralheizung hängt. '
          + 'Gutgeschrieben wird sie trotzdem.',
      },
      { art: 'co2_selbstversorger', kennung: 'co2_selbstversorger', beleg_id: null, mietverhaeltnisse: ['c'], meldung: satzZu('co2_selbstversorger', {}) },
    ]);
  });

  it('im gemischten Fall (eigene Heizung, zentrales Warmwasser) kein Widerspruch, aber der CO2-Hinweis (Lasse, 2026-11-11)', () => {
    const gemischt = EINHEITEN.map((e) => (e.id === 'dg' ? { ...e, warmwasser_zentral: true } : e));
    const r = zentralanlagenbefunde({
      ...grundlage, einheiten: gemischt,
      vorauszahlungen: [{ mietverhaeltnis_id: 'c', gueltig_ab: '2020-01-01', heizkosten_cent: 4_000 }],
    });
    expect(r.hinweise.map((h) => h.art)).toEqual(['co2_selbstversorger']);
    expect(heizkostenhinweis(gemischt[2], [{ gueltig_ab: '2020-01-01', heizkosten_cent: 4_000 }], { beginn: '2020-01-01', ende: null })).toBeNull();
    expect(versorgtSichSelbst(gemischt[2])).toBe(false);
    expect(versorgtSichSelbst(EINHEITEN[2])).toBe(true);
  });

  it('nennt eine Einheit nur am zentralen Warmwasser, die Wartung und Schornsteinfeger der Anlage voll mittraegt (Punkt 12)', () => {
    const gemischt = EINHEITEN.map((e) => (e.id === 'dg' ? { ...e, warmwasser_zentral: true } : e));
    const r = zentralanlagenbefunde({
      ...grundlage, einheiten: gemischt,
      positionen: [
        position({ id: 'k', code: 'schornsteinfeger' }), position({ id: 'w', code: 'heizung_wartung' }),
        // Der Messdienst, eine Direktzuordnung und eine Rechnung ueber 0 € nennt er nicht.
        position({ id: 'm', code: 'messdienst' }), position({ id: 'd', code: 'schornsteinfeger', schluessel: 'direktzuordnung', einheit_id: 'eg' }),
        position({ id: 'n', code: 'heizung_wartung', betrag_cent: 0 }),
      ],
    });
    expect(r.hinweise.filter((h) => h.art === 'anlage_nur_warmwasser')).toEqual([{
      art: 'anlage_nur_warmwasser', kennung: 'anlage_nur_warmwasser', werte: { einheit: 'DG' }, beleg_id: null,
      einheit_id: 'dg', position_ids: ['k', 'w'],
      meldung: '„DG“ bekommt nur das Warmwasser aus der Zentralanlage und trägt Wartung und Schornsteinfeger der Anlage voll mit. '
        + 'Weil diese Kosten auch die Heizung betreffen, trägt sie womöglich zu viel.',
    }]);
    // Bekommt sie gar nichts zentral, oder alles, kommt der Hinweis nicht.
    for (const einheiten of [EINHEITEN, EINHEITEN.map((e) => ({ ...e, an_zentralheizung: true, warmwasser_zentral: true }))]) {
      expect(zentralanlagenbefunde({ ...grundlage, einheiten, positionen: [position({ id: 'k', code: 'schornsteinfeger' })] })
        .hinweise.filter((h) => h.art === 'anlage_nur_warmwasser')).toEqual([]);
    }
  });

  it('ein Mietverhaeltnis ausserhalb des Zeitraums bekommt keinen Hinweis', () => {
    const r = zentralanlagenbefunde({
      ...grundlage, mietverhaeltnisse: [{ ...mv('c', 'dg'), ende: '2024-06-30' }],
      vorauszahlungen: [{ mietverhaeltnis_id: 'c', gueltig_ab: '2020-01-01', heizkosten_cent: 4_000 }],
    });
    expect(r.hinweise).toEqual([]);
  });
});

describe('Welche Vorauszahlung im Zeitraum gilt', () => {
  const m = { beginn: '2020-01-01', ende: null };
  it('die juengste Stufe ueber 0 €, solange sie in den Zeitraum reicht', () => {
    expect(heizkostenImZeitraum([{ gueltig_ab: '2020-01-01', heizkosten_cent: 3_000 }], m, JAHR)).toBe(3_000);
    // Endet vor dem Zeitraum, weil die naechste am 01.01. beginnt.
    expect(heizkostenImZeitraum([
      { gueltig_ab: '2020-01-01', heizkosten_cent: 3_000 }, { gueltig_ab: '2025-01-01', heizkosten_cent: 0 },
    ], m, JAHR)).toBeNull();
    // Beginnt erst nach dem Zeitraum.
    expect(heizkostenImZeitraum([{ gueltig_ab: '2026-01-01', heizkosten_cent: 3_000 }], m, JAHR)).toBeNull();
    // Ohne Zeitraum (Stammdaten): die juengste ueber 0 €.
    expect(heizkostenImZeitraum([
      { gueltig_ab: '2020-01-01', heizkosten_cent: 3_000 }, { gueltig_ab: '2026-01-01', heizkosten_cent: 0 },
    ], m, null)).toBe(3_000);
  });

  it('der Hinweis am Mietverhaeltnis in den Stammdaten', () => {
    expect(heizkostenhinweis(EINHEITEN[2], [{ gueltig_ab: '2020-01-01', heizkosten_cent: 2_500 }], m)).toEqual({
      kennung: 'heizkosten_vorauszahlung_ohne_zentralheizung', werte: { einheit: 'DG', betrag: '25,00 €' }, feld: 'vorauszahlungen',
      satz: 'Die Vorauszahlung für Heizkosten von 25,00 € passt nicht dazu, dass „DG“ nicht an der Zentralheizung hängt. Gutgeschrieben wird sie trotzdem.',
    });
    expect(heizkostenhinweis(EINHEITEN[0], [{ gueltig_ab: '2020-01-01', heizkosten_cent: 2_500 }], m)).toBeNull();
    expect(heizkostenhinweis(EINHEITEN[2], [{ gueltig_ab: '2020-01-01', heizkosten_cent: 0 }], m)).toBeNull();
  });
});

describe('Die Antwort geht als „nicht umgelegt“ in den Kern (Punkt 2)', () => {
  // Dieselben Zahlen wie der Golden Test: Zentrale 140,00 € nach Wohnflaeche
  // (EG 60,00 €, OG 80,00 €), Therme im DG 90,00 € direkt zugeordnet.
  const zeilen: (Kostenzeile & { kostenartId: string })[] = [
    { id: 'kehren', kostenartId: 'k-sf', bezeichnung: 'Schornsteinreinigung', betragCent: 14_000, schluessel: 'wohnflaeche', kreis: 'anlage' },
    { id: 'therme', kostenartId: 'k-sf', bezeichnung: 'Schornsteinreinigung', betragCent: 9_000, schluessel: 'direktzuordnung', kreis: 'anlage', vorgabe: { einheitId: 'dg' } },
    { id: 'grund', kostenartId: 'k-gs', bezeichnung: 'Grundsteuer', betragCent: 0, schluessel: 'direktzuordnung', vorgabe: { einheitId: 'dg' } },
  ];
  const code = (id: string) => (id === 'k-sf' ? 'schornsteinfeger' : 'grundsteuer');
  const kern = [
    { id: 'eg', wohnflaecheZehntel: 600, miteigentumsanteil: 1 },
    { id: 'og', wohnflaecheZehntel: 800, miteigentumsanteil: 1 },
    { id: 'dg', wohnflaecheZehntel: 400, miteigentumsanteil: 1, zentralheizung: false, warmwasserZentral: false },
  ];
  const mieter = (id: string, einheitId: string, nichtUmgelegt?: string[]) => ({
    id, einheitId, bezeichnung: `Beispiel ${id}`, von: JAHR.von, bis: JAHR.bis, belegungen: [],
    vorauszahlungen: [{ abTag: JAHR.von, betriebskostenCent: 0, heizkostenCent: 0 }], ...(nichtUmgelegt ? { nichtUmgelegt } : {}),
  });

  it.each([
    ['mieter_selbst', ['therme'], [6_000, 8_000, 0], 9_000],
    ['vermieter_legt_um', undefined, [6_000, 8_000, 9_000], 0],
    [null, undefined, [6_000, 8_000, 9_000], 0],
  ] as const)('Antwort %s', (antwort, erwartet, summen, vermieter) => {
    const nicht = thermeNichtUmgelegt(zeilen, [mv('a', 'eg'), mv('b', 'og'), mv('c', 'dg', antwort)], EINHEITEN, code);
    expect(nicht.get('c')).toEqual(erwartet);
    expect(nicht.has('a') || nicht.has('b')).toBe(false);
    const a = rechneAbrechnung(JAHR, kern, [mieter('a', 'eg'), mieter('b', 'og'), mieter('c', 'dg', nicht.get('c'))], zeilen);
    expect(a.jeMietverhaeltnis.map((m) => m.summeCent)).toEqual(summen);
    expect(a.vermieterCent).toBe(vermieter);
  });

  it('gilt nicht mehr, sobald die Einheit wieder an der Zentralheizung haengt', () => {
    const angeschlossen = EINHEITEN.map((e) => ({ ...e, an_zentralheizung: true }));
    expect(thermeNichtUmgelegt(zeilen, [mv('c', 'dg', 'mieter_selbst')], angeschlossen, code).size).toBe(0);
  });
});

describe('Was die Uebernahme an der Einheit setzt (Punkt 3)', () => {
  it('nur was die Maske schickt; der Vorschlag der Probe geht nie still an die Einheit', () => {
    expect(heizungAnDerEinheit(null)).toBeNull();
    expect(heizungAnDerEinheit({})).toBeNull();
    expect(heizungAnDerEinheit({ an_zentralheizung: false })).toEqual({ an_zentralheizung: false });
    expect(heizungAnDerEinheit({ an_zentralheizung: true, warmwasser_zentral: false })).toEqual({ an_zentralheizung: true, warmwasser_zentral: false });
    // Ein Wert, der kein Ja oder Nein ist, zaehlt nicht als geschickt.
    expect(heizungAnDerEinheit({ an_zentralheizung: 'nein' })).toBeNull();
  });
});

describe('Die Vorauszahlung Heizkosten am Vertrag einer gespeicherten Einheit ohne Anschluss (Punkt 10)', () => {
  const feld = (wert: number | null) => ({
    wert, sicherheit: null, verankert: false, fehlt: 'getrennt geführt', rechnerisch: null, aus_dm_pfennig: null, fundstelle: null,
  });
  it('ohne Betrag faellt „fehlt“ weg, mit Betrag ueber 0 € steht ein Befund, angeschlossen bleibt alles', () => {
    expect(heizkostenOhneAnschluss({ vorauszahlung_heizkosten_cent: feld(null) }, true).felder.vorauszahlung_heizkosten_cent.fehlt).toBeNull();
    const mit = heizkostenOhneAnschluss({ vorauszahlung_heizkosten_cent: feld(4_000) }, true);
    expect(mit.befunde).toEqual([{
      feld: 'vorauszahlung_heizkosten', gewicht: 'leicht',
      text: 'Die Vorauszahlung für Heizkosten von 40,00 € passt nicht dazu, dass die Einheit nicht an der Zentralheizung hängt. Gutgeschrieben wird sie trotzdem.',
    }]);
    const angeschlossen = heizkostenOhneAnschluss({ vorauszahlung_heizkosten_cent: feld(null) }, false);
    expect(angeschlossen.felder.vorauszahlung_heizkosten_cent.fehlt).toBe('getrennt geführt');
    expect(angeschlossen.befunde).toEqual([]);
  });
});

describe('Eine einzige Einheit mit eigener Therme (Punkt 16, das Reihenhaus)', () => {
  const RH: Heizungseinheit[] = [{ id: 'rh', bezeichnung: 'Reihenhaus', an_zentralheizung: false, warmwasser_zentral: false }];
  const pos = (umlageschluessel: string | null, einheit_id: string | null = null) => ({ id: 'k', umlageschluessel, einheit_id });

  it('Wartung und Schornsteinfeger nach einer Groesse gelten als der Einheit direkt zugeordnet', () => {
    expect(alsThermeDerEinzigen(pos('wohnflaeche'), 'schornsteinfeger', RH)).toEqual({ id: 'k', umlageschluessel: 'direktzuordnung', einheit_id: 'rh' });
    expect(alsThermeDerEinzigen(pos('einheiten'), 'heizung_wartung', RH)).toEqual({ id: 'k', umlageschluessel: 'direktzuordnung', einheit_id: 'rh' });
    // Andere Kostenarten, andere Schluessel, angeschlossene oder mehrere Einheiten: unveraendert.
    expect(alsThermeDerEinzigen(pos('wohnflaeche'), 'heizung', RH)).toEqual(pos('wohnflaeche'));
    expect(alsThermeDerEinzigen(pos('nicht_umlagefaehig'), 'schornsteinfeger', RH)).toEqual(pos('nicht_umlagefaehig'));
    expect(alsThermeDerEinzigen(pos('externe_abrechnung'), 'schornsteinfeger', RH)).toEqual(pos('externe_abrechnung'));
    expect(alsThermeDerEinzigen(pos('wohnflaeche'), 'schornsteinfeger', [{ ...RH[0], an_zentralheizung: true }])).toEqual(pos('wohnflaeche'));
    expect(alsThermeDerEinzigen(pos('wohnflaeche'), 'schornsteinfeger', [...RH, { id: 'x', bezeichnung: 'X' }])).toEqual(pos('wohnflaeche'));
  });

  it('dann fragt die Wartungsfrage, statt die Rechnung still an den Vermieter zu geben', () => {
    const kehren = position({ id: 'k', code: 'schornsteinfeger', betrag_cent: 8_500 });
    const umgestellt = { ...kehren, ...alsThermeDerEinzigen({ umlageschluessel: kehren.schluessel, einheit_id: kehren.einheit_id }, kehren.code, RH) };
    const r = zentralanlagenbefunde({
      einheiten: RH, mietverhaeltnisse: [mv('r', 'rh')], vorauszahlungen: [], zeitraum: JAHR,
      positionen: [{ ...umgestellt, schluessel: umgestellt.umlageschluessel as Heizungsposition['schluessel'] }],
    });
    expect(r.gruende.map((g) => g.art === 'rechenkern' && g.kennung)).toEqual(['therme_wartung_frage']);
    expect(r.hinweise.map((h) => h.art)).toEqual(['co2_selbstversorger']);
  });

  // Golden Test nach Regel 5: Schornsteinfeger 85,00 € und Wartung 150,00 €
  // nach Wohnflaeche, Grundsteuer 600,00 €, eine Einheit mit eigener Therme.
  it.each([
    // Vermieter legt um: 600 + 85 + 150 = 835,00 €, beim Vermieter nichts.
    ['vermieter_legt_um', 83_500, 0],
    // Mieter tragen selbst: 600,00 €, beim Vermieter 85 + 150 = 235,00 €.
    ['mieter_selbst', 60_000, 23_500],
  ] as const)('Golden: Antwort %s', (antwort, summe, vermieter) => {
    const roh = [
      { id: 'grund', kostenartId: 'gs', umlageschluessel: 'wohnflaeche', einheit_id: null, betragCent: 60_000 },
      { id: 'kehren', kostenartId: 'sf', umlageschluessel: 'wohnflaeche', einheit_id: null, betragCent: 8_500 },
      { id: 'wartung', kostenartId: 'hw', umlageschluessel: 'wohnflaeche', einheit_id: null, betragCent: 15_000 },
    ];
    const code = (id: string) => ({ gs: 'grundsteuer', sf: 'schornsteinfeger', hw: 'heizung_wartung' })[id] ?? '';
    const zeilen = roh.map((r) => alsThermeDerEinzigen(r, code(r.kostenartId), RH)).map((r): Kostenzeile & { kostenartId: string } => ({
      id: r.id, kostenartId: r.kostenartId, bezeichnung: r.id, betragCent: r.betragCent,
      schluessel: r.umlageschluessel as Kostenzeile['schluessel'],
      ...(r.einheit_id ? { vorgabe: { einheitId: r.einheit_id } } : {}),
    }));
    const nicht = thermeNichtUmgelegt(zeilen, [mv('r', 'rh', antwort)], RH, code);
    const a = rechneAbrechnung(
      JAHR, [{ id: 'rh', wohnflaecheZehntel: 1_200, miteigentumsanteil: 1, zentralheizung: false, warmwasserZentral: false }],
      [{
        id: 'r', einheitId: 'rh', bezeichnung: 'Beispiel', von: JAHR.von, bis: JAHR.bis, belegungen: [],
        vorauszahlungen: [{ abTag: JAHR.von, betriebskostenCent: 12_000, heizkostenCent: 0 }],
        ...(nicht.get('r') ? { nichtUmgelegt: nicht.get('r') } : {}),
      }],
      zeilen,
    );
    expect(a.jeMietverhaeltnis[0].summeCent).toBe(summe);
    expect(a.vermieterCent).toBe(vermieter);
    expect(a.ohneVersorgteEinheit).toBeUndefined();
  });
});

describe('Die Saetze im Katalog', () => {
  it('stehen am Ende und tragen ihre Stufe', () => {
    const kennungen = Object.keys(MELDUNGEN);
    expect(kennungen.slice(-6)).toEqual([
      'therme_wartung_frage', 'heizkosten_verbunden_getrennt', 'zentralanlage_ohne_einheit',
      'heizkosten_vorauszahlung_ohne_zentralheizung', 'co2_selbstversorger', 'anlage_nur_warmwasser',
    ]);
    expect(MELDUNGEN.anlage_nur_warmwasser.stufe).toBe('zur_kenntnis');
    expect(MELDUNGEN.therme_wartung_frage.stufe).toBe('frage');
    expect(MELDUNGEN.heizkosten_verbunden_getrennt.stufe).toBe('haelt_an');
    expect(satzZu('therme_wartung_frage', {})).toBe('Tragen die Mieter Wartung und Schornsteinfeger ihrer eigenen Therme selbst? '
      + 'Steht im Mietvertrag nur, dass sie die Heizkosten direkt zahlen, gilt im Zweifel: ja, sie tragen sie selbst.');
  });
});
