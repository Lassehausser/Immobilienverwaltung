// Umlegbar laut Mietvertrag, schon an der Rechnung (ADR 0482, #1604), rein.
// Die Sollwerte aus dem Issue, mit der echten Lesung der Vereinbarung.

import { describe, expect, it } from 'vitest';
import { deuteUmlagevereinbarung, nichtVereinbart } from '@/lib/umlagevereinbarung';
import { brauchtEigeneKlausel, mitVertragslage, vertragsfrageGestellt, vertragslage, type Vertragsmietverhaeltnis } from '@/lib/vertragsklausel';
import { unklaresDerRechnung } from '@/lib/lesezustand';
import type { Belegvorbelegung, PositionEntwurf } from '@/lib/vertrag';

/** Ein Mietverhaeltnis, wie die Uebernahme es aus der gelesenen Liste setzt. */
function aus(id: string, einheit: string, liste: string[], beleg: string | null = `vertrag-${id}`): Vertragsmietverhaeltnis {
  const d = deuteUmlagevereinbarung(liste.map((text) => ({ text })));
  return {
    id, einheit_id: `e-${id}`, einheit, beginn: '2020-01-01', ende: null, art: d.art, beleg_id: beleg,
    zeilen: d.kostenarten.map((k) => ({ code: k.code, quelle: 'vertrag' as const, umlegen: true, wortlaut: k.wortlaut })),
  };
}

const EINZELN_OHNE = ['Grundsteuer', 'Müllabfuhr', 'Gebäudereinigung', 'Gartenpflege'];
const EINZELN_MIT = [...EINZELN_OHNE, 'Rohrreinigung'];
const PAUSCHAL = ['Betriebskosten im Sinne der Betriebskostenverordnung'];

function vorbelegung(p: Partial<PositionEntwurf>): Belegvorbelegung {
  const position: PositionEntwurf = {
    kostenart_code: 'rohrreinigung', betrag_cent: 24217, leistungszeitraum_von: '2026-05-08', leistungszeitraum_bis: '2026-05-08',
    // Seit ADR 0495 die Zeile, an der die Vertragsfrage gestellt ist: der
    // Vermieter hat die Rueckfrage mit „umlagefaehig“ beantwortet (Punkt 3).
    // Wie `mitBestand` sie vorbelegt (ADR 0476, Punkt 1), steht unten in
    // `wieVorbelegt`: dort gibt es keine Vertragslage (Punkt 2).
    umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig', einheit_id: null, betraege_je_einheit: [], ...p,
  };
  return {
    entwurf: {
      objekt_id: 'o', lieferant: 'Rohrreinigung Muster', rechnungsnummer: '1', rechnungsdatum: '2026-05-10', zahlungsdatum: null,
      bezahlt_im_jahr: null, bruttobetrag_cent: 24217, nettobetrag_cent: null, notiz: null, positionen: [position],
    },
    zeilen: [{ wortlaut: 'Rohrreinigung', fundstelle: null, warum: null, kandidaten: [], betrag_aus: 'rechnungsbetrag' }],
  } as unknown as Belegvorbelegung;
}

describe('Welche Kostenarten eine eigene Nennung brauchen', () => {
  it('die sonstigen Betriebskosten aus dem Katalog, sonst keine', () => {
    expect(brauchtEigeneKlausel('rohrreinigung')).toBe(true);
    expect(brauchtEigeneKlausel('rauchwarnmelder_wartung')).toBe(true);
    expect(brauchtEigeneKlausel('sonstige_betriebskosten')).toBe(true);
    expect(brauchtEigeneKlausel('grundsteuer')).toBe(false);
    expect(brauchtEigeneKlausel('instandhaltung')).toBe(false);
    expect(brauchtEigeneKlausel(null)).toBe(false);
  });
});

describe('Die Rohrreinigung an der Rechnung', () => {
  it('Einzelliste ohne Rohrreinigung: nicht umlegbar', () => {
    const v = mitVertragslage(vorbelegung({}), [aus('a', 'Wohnung 1', EINZELN_OHNE)], null);
    expect(v.entwurf.positionen[0]).toMatchObject({ umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' });
    expect(v.zeilen[0].vertragslage?.satz).toBe('„Rohrreinigung“ ist laut Mietvertrag nicht vereinbart und wird nicht umgelegt.');
    expect(v.zeilen[0].vertragslage?.frage).toBeUndefined();
  });

  it('Einzelliste mit Rohrreinigung: umlegbar, mit Fundstelle und Vertrag, auf die Wohnfläche', () => {
    const v = mitVertragslage(vorbelegung({}), [aus('a', 'Wohnung 1', EINZELN_MIT), aus('b', 'Wohnung 2', ['Grundsteuer', 'Kosten der Rohr- und Kanalreinigung'])], null);
    expect(v.entwurf.positionen[0]).toMatchObject({ umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig' });
    const lage = v.zeilen[0].vertragslage!;
    expect(lage.satz).toBe('„Rohrreinigung“ ist laut Mietvertrag vereinbart und wird umgelegt.');
    expect(lage.mietvertraege.map((m) => [m.einheit, m.stand, m.wortlaut, m.beleg_id])).toEqual([
      ['Wohnung 1', 'vereinbart', 'Rohrreinigung', 'vertrag-a'],
      ['Wohnung 2', 'vereinbart', 'Kosten der Rohr- und Kanalreinigung', 'vertrag-b'],
    ]);
    // Klar gelesen: die Rueckfrage beantwortet der Vertrag (Regel 9).
    expect(unklaresDerRechnung(v, {})).not.toContain('position.1.kostenart');
  });

  it('pauschaler Verweis: bei Nr. 17 nicht vereinbart', () => {
    const v = mitVertragslage(vorbelegung({}), [aus('a', 'Wohnung 1', PAUSCHAL)], null);
    expect(v.entwurf.positionen[0].umlageschluessel).toBe('nicht_umlagefaehig');
    expect(v.zeilen[0].vertragslage?.mietvertraege[0].stand).toBe('nicht_vereinbart');
  });

  it('eine Mischung schlägt das Sichere vor und nennt, wo es fehlt', () => {
    const v = mitVertragslage(vorbelegung({}), [aus('a', 'Wohnung 1', EINZELN_MIT), aus('b', 'Wohnung 2', PAUSCHAL)], null);
    expect(v.entwurf.positionen[0].umlageschluessel).toBe('nicht_umlagefaehig');
    expect(v.zeilen[0].vertragslage?.satz).toBe('„Rohrreinigung“ ist laut Mietvertrag für Wohnung 2 nicht vereinbart und wird nicht umgelegt.');
  });

  it.each([
    ['mit „umlagefähig“ beantwortet', {}, 'wohnflaeche'],
    ['mit offener Rückfrage', { umlageschluessel: null, klaerung_antwort: null }, null],
  ] as const)('unbekannt, %s: genau eine Frage mit beiden Ausgängen, die Vorbelegung bleibt', (_, teil, schluessel) => {
    const v = mitVertragslage(vorbelegung(teil), [aus('a', 'Wohnung 1', EINZELN_MIT), aus('b', 'Wohnung 2', []), aus('c', 'Wohnung 3', [])], null);
    expect(v.entwurf.positionen[0].umlageschluessel).toBe(schluessel);
    const lage = v.zeilen[0].vertragslage!;
    expect(lage.vorschlag).toBeNull();
    expect(lage.satz).toBe('Ob der Mietvertrag für Wohnung 2 und Wohnung 3 „Rohrreinigung“ nennt, ist nicht bekannt. Umlegen?');
    expect(lage.frage?.mietverhaeltnis_ids).toEqual(['b', 'c']);
    expect(lage.frage?.umlegen).toMatchObject({ umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig' });
    expect(lage.frage?.nicht_umlegen).toMatchObject({ umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' });
    expect(unklaresDerRechnung(v, {})).toContain('position.1.kostenart');
  });

  it('nach der Antwort fragt die nächste Rechnung nicht noch einmal', () => {
    const b = aus('b', 'Wohnung 2', []);
    const beantwortet = { ...b, zeilen: [{ code: 'rohrreinigung', quelle: 'vermieter' as const, umlegen: true, wortlaut: null }] };
    const v = mitVertragslage(vorbelegung({}), [aus('a', 'Wohnung 1', EINZELN_MIT), beantwortet], null);
    expect(v.zeilen[0].vertragslage?.frage).toBeUndefined();
    expect(v.entwurf.positionen[0].klaerung_antwort).toBe('umlagefaehig');
  });

  it('und die Abrechnung hält sich an „nicht umlegen“, auch ohne bekannte Vereinbarung', () => {
    const zeilen = [{ code: 'rohrreinigung', quelle: 'vermieter' as const, umlegen: false }];
    expect(nichtVereinbart(null, zeilen, ['rohrreinigung', 'grundsteuer'])).toEqual({ offen: [], nichtUmlegen: ['rohrreinigung'] });
    expect(nichtVereinbart('pauschal', [], ['rohrreinigung'])).toEqual({ offen: [], nichtUmlegen: [] });
  });
});

const wieVorbelegt = { umlageschluessel: 'nicht_umlagefaehig' as const, klaerung_antwort: 'nicht_umlagefaehig' as const };
const UNBEKANNT = [aus('a', 'Wohnung 1', []), aus('b', 'Wohnung 2', [])];

describe('Höchstens eine Frage je Zeile (ADR 0495, Punkte 2 und 3)', () => {
  it('bei „nicht umlagefähig“ keine Vertragslage, auch nicht bei bekanntem Vertrag (Testfall Rohrreinigung)', () => {
    for (const mvs of [UNBEKANNT, [aus('a', 'Wohnung 1', EINZELN_MIT)]]) {
      const v = mitVertragslage(vorbelegung(wieVorbelegt), mvs, null);
      expect(v.zeilen[0].vertragslage).toBeUndefined();
      expect(v.entwurf.positionen[0]).toMatchObject(wieVorbelegt);
    }
  });

  it('bei offener Rückfrage steht die Frage schon da, erscheint aber erst nach „umlagefähig“ (Durchsicht 1, Befund 1)', () => {
    const v = mitVertragslage(vorbelegung({ umlageschluessel: null, klaerung_antwort: null }), UNBEKANNT, null);
    const frage = v.zeilen[0].vertragslage?.frage;
    expect(frage?.mietverhaeltnis_ids).toEqual(['a', 'b']);
    expect(frage?.nach_rueckfrage).toBe(true);
    // Die Vorbelegung bleibt offen; die Maske zeigt den Kasten erst nach der Antwort.
    expect(v.entwurf.positionen[0]).toMatchObject({ umlageschluessel: null, klaerung_antwort: null });
    expect(vertragsfrageGestellt(v.entwurf.positionen[0])).toBe(false);
    expect(vertragsfrageGestellt({ ...v.entwurf.positionen[0], klaerung_antwort: 'umlagefaehig' })).toBe(true);
  });

  it('eine gespeicherte Antwort „nicht umlagefähig“ ohne Schlüssel: keine Lage', () => {
    const v = mitVertragslage(vorbelegung({ umlageschluessel: null, klaerung_antwort: 'nicht_umlagefaehig' }), UNBEKANNT, null);
    expect(v.zeilen[0].vertragslage).toBeUndefined();
  });

  it('ohne Rückfrage (Wartung der Rauchwarnmelder) steht die Vertragsfrage gleich', () => {
    const v = mitVertragslage(vorbelegung({ kostenart_code: 'rauchwarnmelder_wartung', umlageschluessel: 'wohnflaeche', klaerung_antwort: null }), UNBEKANNT, null);
    expect(v.zeilen[0].vertragslage?.frage?.mietverhaeltnis_ids).toEqual(['a', 'b']);
    expect(v.zeilen[0].vertragslage?.frage?.nach_rueckfrage).toBe(false);
  });

  it('im Objekt mit einer Einheit nie eine Vertragsfrage (ADR 0496, Punkt 4)', () => {
    const v = mitVertragslage(vorbelegung({}), [aus('a', 'Wohnung 1', [])], null, true);
    expect(v.zeilen[0].vertragslage).toBeUndefined();
    // Ein bekannter Vertrag belegt auch dort vor.
    const bekannt = mitVertragslage(vorbelegung({}), [aus('a', 'Wohnung 1', EINZELN_OHNE)], null, true);
    expect(bekannt.entwurf.positionen[0].umlageschluessel).toBe('nicht_umlagefaehig');
  });

  it('vertragsfrageGestellt', () => {
    expect(vertragsfrageGestellt({ kostenart_code: 'rohrreinigung', umlageschluessel: 'wohnflaeche', klaerung_antwort: 'umlagefaehig' })).toBe(true);
    expect(vertragsfrageGestellt({ kostenart_code: 'rohrreinigung', umlageschluessel: null, klaerung_antwort: null })).toBe(false);
    expect(vertragsfrageGestellt({ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: null })).toBe(false);
    expect(vertragsfrageGestellt({ kostenart_code: 'rauchwarnmelder_wartung', umlageschluessel: null })).toBe(true);
    expect(vertragsfrageGestellt({ kostenart_code: 'rauchwarnmelder_wartung', umlageschluessel: 'nicht_umlagefaehig' })).toBe(false);
    expect(vertragsfrageGestellt({ kostenart_code: 'grundsteuer', umlageschluessel: null })).toBe(false);
    expect(vertragsfrageGestellt({ kostenart_code: null, umlageschluessel: null })).toBe(false);
  });
});

describe('Welche Mietverhältnisse die Position trifft', () => {
  it('bei einer Direktzuordnung nur die der Einheit, und nur die im Leistungszeitraum', () => {
    const alt = { ...aus('x', 'Wohnung 1', []), ende: '2025-12-31', einheit_id: 'e-a' };
    const v = mitVertragslage(
      vorbelegung({ umlageschluessel: 'direktzuordnung', einheit_id: 'e-a' }),
      [aus('a', 'Wohnung 1', EINZELN_MIT), aus('b', 'Wohnung 2', []), alt],
      null,
    );
    expect(v.zeilen[0].vertragslage?.mietvertraege.map((m) => m.mietverhaeltnis_id)).toEqual(['a']);
  });

  it('ohne Mietverhältnis oder bei einer anderen Kostenart: nichts', () => {
    expect(vertragslage('rohrreinigung', [], null)).toBeNull();
    expect(vertragslage('grundsteuer', [aus('a', 'Wohnung 1', EINZELN_OHNE)], null)).toBeNull();
  });

  it('die Wartung der Rauchwarnmelder hat keine Rückfrage: nur der Schlüssel', () => {
    const v = mitVertragslage(vorbelegung({ kostenart_code: 'rauchwarnmelder_wartung', umlageschluessel: 'einheiten', klaerung_antwort: undefined }), [aus('a', 'Wohnung 1', PAUSCHAL)], null);
    expect(v.entwurf.positionen[0].umlageschluessel).toBe('nicht_umlagefaehig');
    expect(v.entwurf.positionen[0].klaerung_antwort).toBeUndefined();
    const ja = mitVertragslage(vorbelegung({ kostenart_code: 'rauchwarnmelder_wartung', umlageschluessel: 'einheiten', klaerung_antwort: undefined }), [aus('a', 'Wohnung 1', ['Prüfung der Rauchwarnmelder'])], null);
    expect(ja.entwurf.positionen[0].umlageschluessel).toBe('einheiten');
  });
});
