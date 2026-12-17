// Die Abrechnung des Vorjahres als zweite Quelle der Kostenart (ADR 0525,
// Issue #1744). Rein, ohne Datenbank: die Abrechnungen des Hauses stehen hier
// so, wie der Server sie liest (`vorjahresblaetter`).

import { describe, expect, it } from 'vitest';
import { pruefe, type RohBeleg } from '@/lib/beleg/pruefung';
import { vorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import {
  betragPasst, kostenartenDerAbrechnungszeile, vorjahrDesHauses, zaehltAlsVorjahr, type Vorjahresblatt,
} from '@/lib/vorjahr-kostenart';
import { deute } from '@/lib/server/eigene-abrechnung';
import { mitGemessenerKopfstelle } from '@/lib/lesezustand';
import { satzZu } from '@/lib/meldungen';
import { wortlautform, type Gemerktes } from '@/lib/gemerkte-kostenart';

const HAUS = 'b0000000-0000-4000-8000-000000000001';
const ANDERES = 'b0000000-0000-4000-8000-000000000002';

const KOPF: Belegkopf = {
  objekt_id: HAUS, lieferant: 'Stadtwerke', rechnungsnummer: 'J-2', rechnungsdatum: '2026-03-01',
  zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
};

function rechnung(zeilen: Array<[string, string]>, brutto: string, bis = '2025-12-31'): RohBeleg {
  return {
    dokumentart: 'rechnung', lieferant: 'Stadtwerke', rechnungsnummer: 'J-2', rechnungsdatum: '2026-03-01',
    bruttobetrag: brutto, nettobetrag: null, ust_satz: null, anmerkung: null,
    positionen: zeilen.map(([bezeichnung, betrag]) => ({
      bezeichnung, betrag, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: bis, fundstelle: null,
    })),
  };
}

function blatt(teil: Partial<Vorjahresblatt> = {}): Vorjahresblatt {
  return {
    beleg_id: 'c0000000-0000-4000-8000-000000000001', objekt_id: HAUS, bis: '2024-12-31',
    uebernommen: true, gelesen: false, im_archiv: false,
    zeilen: [
      { kostenart_codes: ['allgemeinstrom'], gesamt_cent: 30_000 },
      { kostenart_codes: ['grundsteuer'], gesamt_cent: 44_816 },
    ],
    ...teil,
  };
}

const vorbelegt = (roh: RohBeleg, blaetter: Vorjahresblatt[] | null, gemerkt: Gemerktes | null = null) =>
  vorbelegungAus(pruefe(roh), KOPF, null, gemerkt, blaetter === null ? null : { objekt_id: HAUS, blaetter });

describe('Welche Abrechnung zählt (Punkt 1)', () => {
  it('zählt übernommen und bloß gelesen mit bekanntem Haus, nicht im Archiv, nicht ohne Haus, nicht ein anderes Haus', () => {
    expect(zaehltAlsVorjahr(blatt(), HAUS)).toBe(true);
    expect(zaehltAlsVorjahr(blatt({ uebernommen: false, gelesen: true }), HAUS)).toBe(true);
    expect(zaehltAlsVorjahr(blatt({ uebernommen: false, gelesen: true, objekt_id: null }), HAUS)).toBe(false);
    expect(zaehltAlsVorjahr(blatt({ im_archiv: true }), HAUS)).toBe(false);
    expect(zaehltAlsVorjahr(blatt({ objekt_id: ANDERES }), HAUS)).toBe(false);
    expect(zaehltAlsVorjahr(blatt({ uebernommen: false, gelesen: false }), HAUS)).toBe(false);
  });

  it('nimmt nur die neueste Abrechnung des Hauses, gleich für welches Jahr', () => {
    const alt = blatt({ beleg_id: 'alt', bis: '2023-12-31', zeilen: [{ kostenart_codes: ['hauswart'], gesamt_cent: 1000 }] });
    const neu = blatt({ beleg_id: 'neu', bis: '2024-12-31' });
    expect([...vorjahrDesHauses([alt, neu], HAUS)!.kostenarten.keys()].sort()).toEqual(['allgemeinstrom', 'grundsteuer']);
    expect(vorjahrDesHauses([alt, neu], HAUS)!.jahr).toBe(2024);
    expect(vorjahrDesHauses([neu], null)).toBeNull();
    expect(vorjahrDesHauses([], HAUS)).toBeNull();
  });

  it('führt alle Blätter des Jahres zusammen und nimmt Beträge nur von Zeilen mit genau einer Kostenart', () => {
    const zweite = blatt({ beleg_id: 'zwei', zeilen: [{ kostenart_codes: ['heizung', 'wasserversorgung'], gesamt_cent: 90_000 }, { kostenart_codes: ['allgemeinstrom'], gesamt_cent: 30_000 }] });
    const v = vorjahrDesHauses([blatt(), zweite], HAUS)!;
    expect(v.kostenarten.get('allgemeinstrom')).toEqual([30_000]);
    expect(v.kostenarten.get('heizung')).toEqual([]);
    expect(v.kostenarten.get('wasserversorgung')).toEqual([]);
  });

  it('deutet die Zeile einer bloß gelesenen Abrechnung wie die Übernahme ohne Klick', () => {
    for (const text of ['Allgemeinstrom', 'Heizung und Wasser', 'Wartung', 'Reinigung', 'Grundsteuer', 'Gartenpflege und Winterdienst']) {
      const d = deute({ text, schluesselText: null, grundanteilHundertstel: null, gesamtCent: null, betragEinheitCent: null, bezugsgroesseGesamtText: null, bezugsgroesseEinheitText: null } as Parameters<typeof deute>[0]);
      expect(kostenartenDerAbrechnungszeile(text)).toEqual(d.kostenart_codes);
    }
  });
});

describe('Der Betrag (Punkt 3)', () => {
  it('höchstens 25 % vom Vorjahresbetrag, in ganzen Cent', () => {
    expect(betragPasst(12_500, 10_000)).toBe(true);
    expect(betragPasst(12_501, 10_000)).toBe(false);
    expect(betragPasst(7_500, 10_000)).toBe(true);
    expect(betragPasst(7_499, 10_000)).toBe(false);
    expect(betragPasst(0, 10_000)).toBe(false);
    expect(betragPasst(10_000, 0)).toBe(false);
  });
});

describe('Die Vorbelegung', () => {
  it('Strom: vorgeschlagen vom Blatt, im Vorjahr mit ähnlichem Betrag, wird klar (Punkt 2)', () => {
    const v = vorbelegt(rechnung([['Ihr Stromverbrauch', '341,20']], '341,20'), [blatt()])!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe('allgemeinstrom');
    expect(v.zeilen[0].warum).toBeNull();
    expect(v.zeilen[0].kostenart_vorjahr).toEqual({
      jahr: 2024, klar: true, betrag_cent: 30_000, satz: satzZu('kostenart_klar_durch_vorjahr', {}),
    });
  });

  it('ohne Vorjahr bleibt alles wie bisher (Punkt 10)', () => {
    const ohne = vorbelegt(rechnung([['Ihr Stromverbrauch', '341,20']], '341,20'), null)!;
    expect(ohne.zeilen[0].warum).toBe(satzZu('kostenart_strom_ohne_art', { bezeichnung: 'Ihr Stromverbrauch' }));
    expect(vorbelegt(rechnung([['Ihr Stromverbrauch', '341,20']], '341,20'), [])).toEqual(ohne);
  });

  it('auch eine Abrechnung desselben oder eines späteren Jahres zählt, wenn sie die neueste ist', () => {
    for (const bis of ['2025-12-31', '2026-12-31']) {
      const v = vorbelegt(rechnung([['Ihr Stromverbrauch', '341,20']], '341,20'), [blatt({ bis })])!;
      expect(v.zeilen[0].kostenart_vorjahr?.klar).toBe(true);
    }
  });

  it('passt der Betrag nicht, bleibt „prüfen“ mit dem Betrag des Vorjahres (Punkt 4)', () => {
    const v = vorbelegt(rechnung([['Ihr Stromverbrauch', '500,00']], '500,00'), [blatt()])!;
    const satz = satzZu('kostenart_im_vorjahr', { betrag: '300,00 €' });
    expect(v.zeilen[0].warum).toBe(satz);
    expect(v.zeilen[0].kostenart_vorjahr).toMatchObject({ klar: false, satz });
  });

  it('trägt die Rechnung zwei Kostenarten, zählt der Betrag nicht', () => {
    const v = vorbelegt(rechnung([['Ihr Stromverbrauch', '300,00'], ['Grundsteuer', '448,16']], '748,16'), [blatt()])!;
    expect(v.zeilen[0].kostenart_vorjahr?.klar).toBe(false);
    expect(v.zeilen[0].warum).toBe(satzZu('kostenart_im_vorjahr', { betrag: '300,00 €' }));
    // Die Grundsteuer war schon klar und bleibt unberührt.
    expect(v.zeilen[1].warum).toBeNull();
    expect(v.zeilen[1].kostenart_vorjahr).toBeUndefined();
  });

  it('fehlt die Kostenart im Vorjahr, ändert sich nichts, und die Zeile sagt nichts dazu (Punkt 6)', () => {
    const ohneStrom = blatt({ zeilen: [{ kostenart_codes: ['grundsteuer'], gesamt_cent: 34_120 }] });
    const roh = rechnung([['Ihr Stromverbrauch', '341,20']], '341,20');
    expect(vorbelegt(roh, [ohneStrom])).toEqual(vorbelegt(roh, null));
  });

  it('der Betrag allein schlägt nie eine Kostenart vor: eine leere bleibt leer', () => {
    const v = vorbelegt(rechnung([['Reinigung', '448,16']], '448,16'), [blatt()])!;
    expect(v.entwurf.positionen[0].kostenart_code).toBeNull();
    expect(v.zeilen[0].kostenart_vorjahr).toBeUndefined();
  });

  it('mehrdeutig: genau ein Kandidat im Vorjahr wird Vorschlag mit „prüfen“, auch bei passendem Betrag (Punkt 5)', () => {
    const wartung = blatt({ zeilen: [{ kostenart_codes: ['heizung_wartung'], gesamt_cent: 20_000 }] });
    const v = vorbelegt(rechnung([['Wartung', '200,00']], '200,00'), [wartung])!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe('heizung_wartung');
    expect(v.zeilen[0].kandidaten.length).toBeGreaterThan(1);
    expect(v.zeilen[0].kostenart_vorjahr?.klar).toBe(false);
    expect(v.zeilen[0].warum).toBe(v.zeilen[0].kostenart_vorjahr?.satz);
    // Kein Kandidat im Vorjahr: nichts ändert sich.
    const roh = rechnung([['Wartung', '200,00']], '200,00');
    expect(vorbelegt(roh, [blatt()])).toEqual(vorbelegt(roh, null));
  });

  it('eine gemerkte klare Wahl gilt vor dem Vorjahr (Punkt 8)', () => {
    const gemerkt: Gemerktes = {
      nummern: ['4711008'], objekt_id: HAUS,
      rechnungen: [{
        beleg_id: 'c0000000-0000-4000-8000-000000000009', rechnungsdatum: '2025-03-01', objekt_id: HAUS,
        kostenart_code: 'heizung', nummern: ['4711008'], wortlaute: [wortlautform('Ihr Stromverbrauch')],
      }],
    };
    const v = vorbelegt(rechnung([['Ihr Stromverbrauch', '341,20']], '341,20'), [blatt()], gemerkt)!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe('heizung');
    expect(v.zeilen[0].kostenart_gemerkt?.klar).toBe(true);
    expect(v.zeilen[0].kostenart_vorjahr).toBeUndefined();
  });

  it('eine Versicherung ohne Art wird nie klar und behält ihren Satz (Punkt 7)', () => {
    const versicherung = blatt({ zeilen: [{ kostenart_codes: ['versicherung_umlegbar'], gesamt_cent: 50_000 }] });
    const v = vorbelegt(rechnung([['Versicherung', '500,00']], '500,00'), [versicherung])!;
    expect(v.zeilen[0].warum).toBe(satzZu('kostenart_versicherung_ohne_art', { bezeichnung: 'Versicherung' }));
    expect(v.zeilen[0].kostenart_vorjahr).toMatchObject({ klar: false });
  });

  it('eine klare Kostenart aus der Überschrift gilt nach dem Vorjahr auch ohne klar gelesene Stelle', () => {
    const zeilen = [{
      wortlaut: 'Ihr Stromverbrauch', fundstelle: null, warum: null, kandidaten: [], betrag_aus: 'zeile' as const, kostenart_aus: { quelle: 'ueberschrift' as const, wortlaut: 'Strom' },
      kostenart_vorjahr: { jahr: 2024, klar: true, betrag_cent: 30_000, satz: satzZu('kostenart_klar_durch_vorjahr', {}) },
    }];
    expect(mitGemessenerKopfstelle({ zeilen }, {}).zeilen[0].warum).toBeNull();
    const ohne = [{ ...zeilen[0], kostenart_vorjahr: undefined }];
    expect(mitGemessenerKopfstelle({ zeilen: ohne }, {}).zeilen[0].warum).not.toBeNull();
  });
});
