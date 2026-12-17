// Was der Mietvertrag zur Umlage vereinbart (ADR 0433), rein.

import { describe, expect, it } from 'vitest';
import { deuteUmlagevereinbarung, inEinzelliste, nichtVereinbart } from '@/lib/umlagevereinbarung';

const t = (...texte: string[]) => texte.map((text) => ({ text }));

describe('Die Art aus dem Mietvertrag', () => {
  it('leer ist unbekannt, nicht keine', () => {
    expect(deuteUmlagevereinbarung([]).art).toBeNull();
    expect(deuteUmlagevereinbarung(null).art).toBeNull();
    expect(deuteUmlagevereinbarung(t('', '  ')).art).toBeNull();
  });

  it('ein Verweis auf die Verordnung ist pauschal, auch mit Beispielen daneben', () => {
    expect(deuteUmlagevereinbarung(t('Betriebskosten im Sinne der Betriebskostenverordnung')).art).toBe('pauschal');
    expect(deuteUmlagevereinbarung(t('Betriebskosten gem. § 2 BetrKV', 'Grundsteuer')).art).toBe('pauschal');
    expect(deuteUmlagevereinbarung(t('Anlage 3 zu § 27 der II. Berechnungsverordnung')).art).toBe('pauschal');
  });

  it('eine Einzelliste, die je Eintrag den Paragraphen nennt, bleibt einzeln', () => {
    const d = deuteUmlagevereinbarung(t('Wasserversorgung (§ 2 Nr. 2 BetrKV)', 'Grundsteuer (§ 2 Nr. 1 BetrKV)'));
    expect(d.art).toBe('einzeln');
    expect(d.kostenarten.map((k) => k.code)).toEqual(['wasserversorgung', 'grundsteuer']);
  });

  it('eine Aufzaehlung ist einzeln, mit Wortlaut und ohne Doppel', () => {
    const d = deuteUmlagevereinbarung(t('Wasserversorgung', 'Straßenreinigung und Müllabfuhr', 'Grundsteuer', 'Wasser'));
    expect(d.art).toBe('einzeln');
    expect(d.kostenarten.map((k) => k.code)).toEqual(['wasserversorgung', 'muellbeseitigung', 'strassenreinigung', 'grundsteuer']);
    expect(d.kostenarten[0].wortlaut).toBe('Wasserversorgung');
  });

  it('raet nicht, was keiner Kostenart zugeordnet werden kann', () => {
    const d = deuteUmlagevereinbarung(t('Grundsteuer', 'Xylophon'));
    expect(d.kostenarten.map((k) => k.code)).toEqual(['grundsteuer']);
    expect(d.ohneKostenart).toEqual(['Xylophon']);
  });
});

describe('Was eine Einzelliste deckt', () => {
  it('dieselbe Ziffer des § 2 BetrKV', () => {
    expect(inEinzelliste('messgeraetemiete_heizung', ['heizung'])).toBe(true);
    expect(inEinzelliste('messgeraetemiete_kaltwasser', ['wasserversorgung'])).toBe(true);
    expect(inEinzelliste('aufzug', ['heizung'])).toBe(false);
  });

  it('verbundene Heizung und Warmwasser', () => {
    expect(inEinzelliste('heizung_warmwasser_verbunden', ['heizung', 'warmwasser'])).toBe(true);
    expect(inEinzelliste('heizung_warmwasser_verbunden', ['heizung'])).toBe(false);
    expect(inEinzelliste('warmwasser', ['heizung_warmwasser_verbunden'])).toBe(true);
  });

  it('sonstige Betriebskosten nur, wenn genannt', () => {
    expect(inEinzelliste('rauchwarnmelder_wartung', ['sonstige_betriebskosten'])).toBe(false);
    expect(inEinzelliste('rauchwarnmelder_wartung', ['rauchwarnmelder_wartung'])).toBe(true);
  });
});

describe('Nicht vereinbart', () => {
  const CODES = ['grundsteuer', 'hauswart', 'gartenpflege', 'verwalterverguetung'];

  it('pauschal und unbekannt fragen nichts', () => {
    expect(nichtVereinbart('pauschal', [], CODES)).toEqual({ offen: [], nichtUmlegen: [] });
    expect(nichtVereinbart(null, [], CODES)).toEqual({ offen: [], nichtUmlegen: [] });
  });

  it('einzeln fragt, was nicht genannt ist; nie Umlagefaehiges fragt ADR 0316', () => {
    const zeilen = [{ code: 'grundsteuer', quelle: 'vertrag' as const, umlegen: true }];
    expect(nichtVereinbart('einzeln', zeilen, CODES)).toEqual({ offen: ['hauswart', 'gartenpflege'], nichtUmlegen: [] });
  });

  it('keine fragt alles', () => {
    expect(nichtVereinbart('keine', [], CODES).offen).toEqual(['grundsteuer', 'hauswart', 'gartenpflege']);
  });

  it('eine Antwort beendet die Frage, „nicht umlegen“ nimmt die Kostenart heraus', () => {
    const zeilen = [
      { code: 'grundsteuer', quelle: 'vertrag' as const, umlegen: true },
      { code: 'hauswart', quelle: 'vermieter' as const, umlegen: false },
      { code: 'gartenpflege', quelle: 'vermieter' as const, umlegen: true },
    ];
    expect(nichtVereinbart('einzeln', zeilen, CODES)).toEqual({ offen: [], nichtUmlegen: ['hauswart'] });
  });

  it('Heizung und Warmwasser fragt es nicht', () => {
    expect(nichtVereinbart('einzeln', [], ['heizung', 'warmwasser', 'messgeraetemiete_heizung', 'heizung_warmwasser_verbunden']).offen)
      .toEqual([]);
  });

  it('bei keine zaehlt eine Zeile aus dem Vertrag nicht', () => {
    const zeilen = [{ code: 'grundsteuer', quelle: 'vertrag' as const, umlegen: true }];
    expect(nichtVereinbart('keine', zeilen, ['grundsteuer']).offen).toEqual(['grundsteuer']);
  });
});
