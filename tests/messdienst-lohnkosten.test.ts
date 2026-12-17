// Lohnkosten nach § 35a, die der Messdienst je Wohnung druckt. ADR 0403
// (aendert ADR 0381, Punkt 7), Issue #1172.
//
// Der Weg vom Blatt auf die Lohnkostenseite: lesen (Schema und
// `lohnzeilenAus`), vorbelegen, als Entwurf halten, bestaetigen und
// speichern, dem Mietverhaeltnis zuordnen (Rechenkern), in den Brief.
//
// Die Zahlen bauen eine Wohnung eines Promess-Objekts nach, ohne Namen und
// ohne Anschrift: Kaminreinigung 19,07 €, Wartung Heizung 30,01 €, Summe
// 49,08 €, Anteil Nutzer 12,26 %. Betrag und Lohnanteil des Hauses sind so
// gewaehlt, dass 12,26 % davon die gedruckten Betraege ergeben (155,55 € und
// 244,78 €); nachgerechnet wird nichts davon. Dazu ein Minol-Fall: das Blatt
// druckt keine Angabe zu § 35a, und der Brief behaelt seinen Satz.

import { describe, expect, it } from 'vitest';
import schema from '@/lib/beleg/messdienst-schema.json';
import {
  lohnartVomBlatt, lohnzeilenAus, messdienstlohnMaengel, mitLohnLesung, type RohLohnzeile,
} from '@/lib/messdienstlohn';
import { messdienstvorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import type { Paketzeile } from '@/lib/beleg/pruefung';
import { formeEntwurf, behalteQuellen } from '@/lib/belegentwurf';
import { rechneAbrechnung, type Kostenzeile, type MessdienstLohnzeile, type Mietverhaeltnis } from '@/lib/abrechnung/abrechnung';
import type { EinheitFuerUmlage } from '@/lib/abrechnung/umlage';
import {
  abrechnungsdokument, lohnkostengruppen, MESSDIENST_LOHNKOSTEN_DIESELBEN, MESSDIENST_LOHNKOSTEN_HERKUNFT,
  MESSDIENST_LOHNKOSTEN_SATZ, STANDARDTEXT_OBEN, STANDARDTEXT_UNTEN, type Abrechnungsdokumentdaten,
} from '@/lib/ausgang/betriebskostenabrechnung';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import { bestaetigeBeleg, maengel, nimmBestaetigungZurueck, uebernimmNeu, wasGeaendert } from '@/lib/server/bestaetigen';
import type { Angemeldet } from '@/lib/server/supabase';
import type { BestaetigungEingang, LohnkostenDesMessdienstesEntwurf } from '@/lib/vertrag';
import type { Fundstelle } from '@/lib/beleg/bloecke';
import { vollstaendigGezahlt } from './vollstaendig-gezahlt';
import { rpcUeber } from './schritte-nachbau';

/** Der Block einer Wohnung, wie das Lesen ihn ablegt. */
const ABSCHNITT = 'Haushaltsnahe Dienstleistungen, Leistungsart 3 §35a Abs 3 EStG';
const PROMESS: RohLohnzeile[] = [
  {
    einheit_bezeichnung: 'Whg. 3', nutzer_name: null, abschnitt_text: ABSCHNITT, kostenposition_text: 'Kaminreinigung',
    betrag: '155,55', kosten_nutzer: '19,07', anteil_nutzer_prozent: '12,26', lohnanteil: '155,55', lohnanteil_nutzer: '19,07',
    nutzungszeitraum_von: null, nutzungszeitraum_bis: null, fundstelle: 'Kaminreinigung 155,55 19,07 12,26 155,55 19,07',
  },
  {
    einheit_bezeichnung: 'Whg. 3', nutzer_name: null, abschnitt_text: ABSCHNITT, kostenposition_text: 'Wartung Heizung',
    betrag: '244,78', kosten_nutzer: '30,01', anteil_nutzer_prozent: '12,26', lohnanteil: '244,78', lohnanteil_nutzer: '30,01',
    nutzungszeitraum_von: null, nutzungszeitraum_bis: null, fundstelle: 'Wartung Heizung 244,78 30,01 12,26 244,78 30,01',
  },
];

const EINHEIT = 'e0000000-0000-4000-8000-000000000003';
const ANDERE = 'e0000000-0000-4000-8000-000000000004';
const LESUNG = 'a0000000-0000-4000-8000-000000000001';

describe('Lesen: der Block „Haushaltsnahe Dienstleistungen / § 35a“', () => {
  it('fragt den Block je Wohnung mit Fundstelle ab, ohne eine Summe', () => {
    expect(schema.schema.required).toContain('lohnkosten_35a');
    const zeile = schema.schema.properties.lohnkosten_35a.items;
    expect(Object.keys(zeile.properties).sort()).toEqual([
      'abschnitt_text', 'anteil_nutzer_prozent', 'betrag', 'einheit_bezeichnung', 'fundstelle', 'kosten_nutzer',
      'kostenposition_text', 'lohnanteil', 'lohnanteil_nutzer', 'nutzer_name', 'nutzungszeitraum_bis', 'nutzungszeitraum_von',
    ]);
    expect([...zeile.required].sort()).toEqual(Object.keys(zeile.properties).sort());
    // Summen bildet das System (Lasse, 2026-10-18, Entscheidung 23).
    expect(Object.keys(zeile.properties).some((f) => /summe/i.test(f))).toBe(false);
  });

  it('nimmt die gedruckten Betraege der Promess-Wohnung unveraendert', () => {
    expect(lohnzeilenAus({ lohnkosten_35a: PROMESS })).toEqual([
      {
        nummer: 1, einheit: 'Whg. 3', bezeichnung: 'Kaminreinigung', art: 'handwerk',
        gesamtCent: 15_555, lohnkostenCent: 15_555, anteilCent: 1_907,
        nutzungVon: null, nutzungBis: null, fundstelle: PROMESS[0].fundstelle,
      },
      {
        nummer: 2, einheit: 'Whg. 3', bezeichnung: 'Wartung Heizung', art: 'handwerk',
        gesamtCent: 24_478, lohnkostenCent: 24_478, anteilCent: 3_001,
        nutzungVon: null, nutzungBis: null, fundstelle: PROMESS[1].fundstelle,
      },
    ]);
  });

  it('Minol: ohne Block, mit leerem Block und in einer alten Lesung gibt es keine Zeile', () => {
    expect(lohnzeilenAus({ lohnkosten_35a: [] })).toEqual([]);
    expect(lohnzeilenAus({})).toEqual([]);
    expect(lohnzeilenAus(null)).toEqual([]);
  });

  it('laesst eine Zeile ohne Lohnanteil des Nutzers weg und rechnet ihn nie aus', () => {
    const ohne = { ...PROMESS[0], lohnanteil_nutzer: null };
    expect(lohnzeilenAus({ lohnkosten_35a: [ohne, PROMESS[1]] }).map((z) => [z.nummer, z.anteilCent])).toEqual([[2, 3_001]]);
  });

  it('die Art folgt dem Paragraphen, nicht der Ueberschrift', () => {
    expect(lohnartVomBlatt(ABSCHNITT)).toBe('handwerk');
    expect(lohnartVomBlatt('Haushaltsnahe Dienstleistungen nach § 35a Abs. 2 EStG')).toBe('haushaltsnah');
    expect(lohnartVomBlatt('Handwerkerleistungen')).toBe('handwerk');
    expect(lohnartVomBlatt('Haushaltsnahe Dienstleistungen')).toBe('haushaltsnah');
    // Nicht eindeutig: dann waehlt der Vermieter.
    expect(lohnartVomBlatt('§ 35a Abs. 2 und § 35a Abs. 3 EStG')).toBeNull();
    expect(lohnartVomBlatt('§ 35a EStG')).toBeNull();
    expect(lohnartVomBlatt(null)).toBeNull();
  });
});

describe('Vorbelegen und Pruefen nach Regel 9', () => {
  const kopf: Belegkopf = {
    objekt_id: 'haus', lieferant: 'Promess', rechnungsnummer: null, rechnungsdatum: '2026-03-01',
    zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
  };
  const zeile = (einheit: string, betragCent: number, nummer: number): Paketzeile => ({
    einheit, kostenart: 'Heizkosten', betragCent, nutzungVon: null, nutzungBis: null, fundstelle: null, nummer,
  });
  const wohnungen = [{ id: EINHEIT, bezeichnung: 'Whg. 3', etage: null }, { id: ANDERE, bezeichnung: 'Whg. 4', etage: null }];
  const zeitraum = { von: '2025-01-01', bis: '2025-12-31' };

  it('legt je gedruckter Zeile einen Eintrag an, an der Wohnung der Betraege, mit Quelle und Ausschnitt', () => {
    const v = messdienstvorbelegungAus(
      [zeile('Whg. 3', 80_000, 1), zeile('Whg. 4', 70_000, 2)], kopf, zeitraum, wohnungen, null, LESUNG, lohnzeilenAus({ lohnkosten_35a: PROMESS }),
    );
    expect(v!.entwurf.lohnkosten_messdienst).toEqual([
      {
        einheit_id: EINHEIT, einheit_bezeichnung: 'Whg. 3', bezeichnung: 'Kaminreinigung', art: 'handwerk',
        gesamt_cent: 15_555, lohnkosten_cent: 15_555, anteil_cent: 1_907,
        quellen: { lesung: LESUNG, zeilen: ['lohnkosten35a.1'] }, fundstelle: PROMESS[0].fundstelle,
      },
      expect.objectContaining({ einheit_id: EINHEIT, bezeichnung: 'Wartung Heizung', anteil_cent: 3_001, quellen: { lesung: LESUNG, zeilen: ['lohnkosten35a.2'] } }),
    ]);
    // Die Betraege je Einheit bleiben, wie sie ohne Lohnkosten waeren.
    const ohne = messdienstvorbelegungAus([zeile('Whg. 3', 80_000, 1), zeile('Whg. 4', 70_000, 2)], kopf, zeitraum, wohnungen, null, LESUNG);
    expect(v!.entwurf.positionen).toEqual(ohne!.entwurf.positionen);
  });

  it('Minol: ohne gedruckte Lohnkosten fehlt das Feld', () => {
    const v = messdienstvorbelegungAus([zeile('Whg. 3', 80_000, 1)], kopf, zeitraum, wohnungen, null, LESUNG, []);
    expect('lohnkosten_messdienst' in v!.entwurf).toBe(false);
  });

  it('eine Wohnung, die nicht sicher ist, bleibt offen, und die Bestaetigung nimmt sie so nicht an', () => {
    const fremd = lohnzeilenAus({ lohnkosten_35a: [{ ...PROMESS[0], einheit_bezeichnung: 'Whg. 9' }] });
    const v = messdienstvorbelegungAus([zeile('Whg. 3', 80_000, 1)], kopf, zeitraum, wohnungen, null, LESUNG, fremd);
    expect(v!.entwurf.lohnkosten_messdienst![0]).toMatchObject({ einheit_id: null, einheit_bezeichnung: 'Whg. 9' });
    expect(maengel(v!.entwurf as unknown as BestaetigungEingang)).toContain('Lohnkosten des Messdienstes 1: die Einheit fehlt.');
  });

  it('klar gelesen ist nur der unveraenderte Lohnanteil an einer klaren Fundstelle', () => {
    const zeilen = lohnzeilenAus({ lohnkosten_35a: PROMESS });
    const stelle = (sicherheit: number): Fundstelle => ({
      seite: 1, beleg_id: 'b', kasten: { links: 0, oben: 0, breite: 1, hoehe: 1 }, sicherheit,
    } as unknown as Fundstelle);
    const eintrag = (anteil: number, zeile: number): LohnkostenDesMessdienstesEntwurf => ({
      einheit_id: EINHEIT, bezeichnung: 'x', art: 'handwerk', gesamt_cent: null, lohnkosten_cent: null, anteil_cent: anteil,
      quellen: { lesung: LESUNG, zeilen: [`lohnkosten35a.${zeile}`] },
    });
    const [klar, schwach, geaendert] = mitLohnLesung(
      [eintrag(1_907, 1), eintrag(3_001, 2), eintrag(1_900, 1)], LESUNG, zeilen,
      { 'lohnkosten35a.1': stelle(0.99), 'lohnkosten35a.2': stelle(0.2) },
    );
    expect(klar.lesezustand).toBe('klar');
    expect(klar.fundstelle).toBe(PROMESS[0].fundstelle);
    expect(schwach.lesezustand).toBe('schwach');
    expect(geaendert.lesezustand).toBeUndefined();
    // Aus einer anderen Lesung: weder Ausschnitt noch Lesezustand.
    const [fremd] = mitLohnLesung([{ ...eintrag(1_907, 1), fundstelle: 'alt', lesezustand: 'klar' as const }], 'andere', zeilen, {});
    expect(fremd).not.toHaveProperty('lesezustand');
    expect(fremd).not.toHaveProperty('fundstelle');
  });

  it('der Entwurf haelt die Eintraege, auch ohne Wohnung, und nimmt fremde Quellen nicht an', () => {
    const roh = {
      positionen: [],
      lohnkosten_messdienst: [{
        einheit_id: null, einheit_bezeichnung: 'Whg. 9', bezeichnung: 'Kaminreinigung', art: 'handwerk',
        gesamt_cent: 15_555, lohnkosten_cent: 15_555, anteil_cent: 1_907,
        quellen: { lesung: LESUNG, zeilen: ['lohnkosten35a.1'] }, fundstelle: 'x', lesezustand: 'klar',
      }],
    };
    const f = formeEntwurf(roh);
    expect(f.ok).toBe(true);
    if (!f.ok) return;
    expect(f.entwurf.lohnkosten_messdienst).toEqual([{
      einheit_id: null, einheit_bezeichnung: 'Whg. 9', bezeichnung: 'Kaminreinigung', art: 'handwerk',
      gesamt_cent: 15_555, lohnkosten_cent: 15_555, anteil_cent: 1_907, quellen: { lesung: LESUNG, zeilen: ['lohnkosten35a.1'] },
    }]);
    const falsch = formeEntwurf({ ...roh, lohnkosten_messdienst: [{ ...roh.lohnkosten_messdienst[0], quellen: { lesung: LESUNG, zeilen: ['einheitsbetrag.1'] } }] });
    expect(falsch.ok).toBe(false);
    // Schickt die Seite die Quellen nicht mit, bleiben die gespeicherten.
    const ohne = formeEntwurf({ ...roh, lohnkosten_messdienst: [{ ...roh.lohnkosten_messdienst[0], quellen: undefined }] });
    if (!ohne.ok) throw new Error('Form');
    expect(behalteQuellen(ohne.entwurf, f.entwurf).lohnkosten_messdienst![0].quellen).toEqual({ lesung: LESUNG, zeilen: ['lohnkosten35a.1'] });
  });
});

describe('Bestaetigen: Maengel', () => {
  const gut = { einheit_id: EINHEIT, bezeichnung: 'Kaminreinigung', art: 'handwerk', gesamt_cent: 15_555, lohnkosten_cent: 15_555, anteil_cent: 1_907 };
  const saetze = (liste: unknown) => messdienstlohnMaengel(liste).map((m) => m.satz);

  it('nimmt die gedruckten Eintraege an, und ohne Feld gibt es nichts zu pruefen', () => {
    expect(messdienstlohnMaengel([gut, { ...gut, bezeichnung: 'Wartung Heizung', anteil_cent: 3_001, gesamt_cent: null, lohnkosten_cent: null }])).toEqual([]);
    expect(messdienstlohnMaengel(undefined)).toEqual([]);
  });

  it('nennt jede fehlende Angabe mit Kennung und Feld', () => {
    const m = messdienstlohnMaengel([{ ...gut, einheit_id: null, art: null, anteil_cent: null, bezeichnung: ' ' }]);
    expect(m.map((x) => [x.kennung, x.feld])).toEqual([
      ['angabe_fehlt', 'lohnkosten_messdienst.1.einheit_id'],
      ['angabe_fehlt', 'lohnkosten_messdienst.1.bezeichnung'],
      ['angabe_fehlt', 'lohnkosten_messdienst.1.art'],
      ['angabe_fehlt', 'lohnkosten_messdienst.1.anteil_cent'],
    ]);
  });

  it('weist einen Anteil ueber den Lohnkosten und Lohnkosten ueber dem Betrag ab', () => {
    expect(saetze([{ ...gut, anteil_cent: 20_000 }])).toEqual([
      'Lohnkosten des Messdienstes 1: der Anteil der Wohnung von 200,00 € ist höher als die Lohnkosten von 155,55 €.',
    ]);
    expect(saetze([{ ...gut, gesamt_cent: 100 }])).toEqual([
      'Lohnkosten des Messdienstes 1: die Lohnkosten von 155,55 € sind höher als der Betrag von 1,00 €.',
    ]);
    expect(saetze([{ ...gut, anteil_cent: 19.07 }])[0]).toContain('sind keine Beträge in Euro');
    expect(saetze([{ ...gut, nutzung_von: '2025-01-01' }])[0]).toContain('der Nutzungszeitraum fehlt');
    expect(saetze('keine Liste')).toEqual(['Die Lohnkosten des Messdienstes sind keine Liste aus Einheit, Kostenposition und Betrag.']);
  });

  it('ein Neuuebernehmen ohne das Feld aendert sie nicht, ein anderer Betrag schon', () => {
    const gespeichert = { bruttobetrag_cent: 1, positionen: [], lohnkosten_messdienst: [gut] } as unknown as BestaetigungEingang;
    expect(wasGeaendert(gespeichert, { ...gespeichert, lohnkosten_messdienst: undefined })).toBe('nichts');
    expect(wasGeaendert(gespeichert, { ...gespeichert, lohnkosten_messdienst: [{ ...gut, anteil_cent: 1_900 }] } as BestaetigungEingang)).toBe('mehr');
  });
});

// --- Rechenkern --------------------------------------------------------------

const JAHR = { von: '2025-01-01', bis: '2025-12-31' };
const EINHEITEN: EinheitFuerUmlage[] = [
  { id: 'w3', wohnflaecheZehntel: 600, miteigentumsanteil: 1 },
  { id: 'w4', wohnflaecheZehntel: 600, miteigentumsanteil: 1 },
];
const mv = (id: string, einheitId: string, von: string, bis: string): Mietverhaeltnis => ({
  id, einheitId, bezeichnung: id, von, bis, belegungen: [], vorauszahlungen: [{ abTag: '2020-01-01', betriebskostenCent: 0, heizkostenCent: 0 }],
});
const lohn = (bezeichnung: string, anteilCent: number, teile: Partial<MessdienstLohnzeile> = {}): MessdienstLohnzeile => ({
  belegId: 'md', einheitId: 'w3', bezeichnung, art: 'handwerk', gesamtCent: null, lohnkostenCent: null, anteilCent, nutzungVon: null, nutzungBis: null, ...teile,
});
const HEIZUNG: Kostenzeile = {
  id: 'heiz', bezeichnung: 'Heizkosten', betragCent: 150_000, schluessel: 'externe_abrechnung',
  vorgabe: { betraegeJeEinheit: { w3: 80_000, w4: 70_000 } },
};

describe('Rechenkern: zuordnen, nicht verteilen', () => {
  it('gibt die gedruckten Betraege dem einen Mietverhaeltnis der Wohnung, und ihre Summe der Art', () => {
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'w3', '2020-01-01', '9999-12-31'), mv('b', 'w4', '2020-01-01', '9999-12-31')],
      [HEIZUNG], [lohn('Kaminreinigung', 1_907), lohn('Wartung Heizung', 3_001)]);
    const w3 = a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'a')!;
    expect(w3.lohnkostenMessdienst?.map((z) => [z.bezeichnung, z.anteilCent])).toEqual([['Kaminreinigung', 1_907], ['Wartung Heizung', 3_001]]);
    expect(w3.lohnkostenJeArt).toEqual([{ art: 'handwerk', anteilCent: 4_908 }]);
    // Die Umlage selbst aendert sich nicht.
    expect(w3.summeCent).toBe(80_000);
    expect(a.jeMietverhaeltnis.find((m) => m.mietverhaeltnisId === 'b')!.lohnkostenMessdienst).toBeUndefined();
  });

  it('ohne Lohnkosten des Messdienstes rechnet der Kern wie bisher', () => {
    const mvs = [mv('a', 'w3', '2020-01-01', '9999-12-31'), mv('b', 'w4', '2020-01-01', '9999-12-31')];
    expect(rechneAbrechnung(JAHR, EINHEITEN, mvs, [HEIZUNG], [])).toEqual(rechneAbrechnung(JAHR, EINHEITEN, mvs, [HEIZUNG]));
  });

  it('teilt nichts bei einem Mieterwechsel ohne Zeitraum, und folgt einem gedruckten Zeitraum', () => {
    const mvs = [mv('alt', 'w3', '2020-01-01', '2025-06-30'), mv('neu', 'w3', '2025-07-01', '9999-12-31'), mv('b', 'w4', '2020-01-01', '9999-12-31')];
    const ohne = rechneAbrechnung(JAHR, EINHEITEN, mvs, [HEIZUNG], [lohn('Kaminreinigung', 1_907)]);
    expect(ohne.jeMietverhaeltnis.every((m) => m.lohnkostenMessdienst === undefined)).toBe(true);
    const mit = rechneAbrechnung(JAHR, EINHEITEN, mvs, [HEIZUNG], [
      lohn('Kaminreinigung', 900, { nutzungVon: '2025-01-01', nutzungBis: '2025-06-30' }),
      lohn('Kaminreinigung', 1_007, { nutzungVon: '2025-07-01', nutzungBis: '2025-12-31' }),
    ]);
    expect(mit.jeMietverhaeltnis.map((m) => m.lohnkostenMessdienst?.[0]?.anteilCent ?? null)).toEqual([900, 1_007, null]);
  });

  it('teilt nichts zu, wenn das eine Mietverhaeltnis den Zeitraum nur zum Teil abdeckt', () => {
    // Eingezogen am 01.10., davor nichts erfasst: wessen Betrag es ist, sagt das Blatt nicht sicher.
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('neu', 'w3', '2025-10-01', '9999-12-31')], [HEIZUNG], [lohn('Kaminreinigung', 1_907)]);
    expect(a.jeMietverhaeltnis[0].lohnkostenMessdienst).toBeUndefined();
  });

  it('eine eigene Zeile, die im Messdienst steckt, traegt ihre Lohnkosten nur dort nicht, wo der Messdienst welche druckt', () => {
    const schornstein: Kostenzeile = {
      id: 'kf', bezeichnung: 'Schornsteinreinigung', betragCent: 15_555, schluessel: 'wohnflaeche',
      lohnkostenCent: 12_000, lohnart: 'handwerk', lohnImMessdienst: ['md'],
    };
    const a = rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'w3', '2020-01-01', '9999-12-31'), mv('b', 'w4', '2020-01-01', '9999-12-31')],
      [HEIZUNG, schornstein], [lohn('Kaminreinigung', 1_907)]);
    const [w3, w4] = a.jeMietverhaeltnis;
    expect(w3.zeilen.find((z) => z.kostenzeileId === 'kf')!.lohnkostenAnteilCent).toBeUndefined();
    expect(w3.lohnkostenJeArt).toEqual([{ art: 'handwerk', anteilCent: 1_907 }]);
    // Fuer w4 druckt der Messdienst nichts: dort bleiben die eigenen.
    expect(w4.zeilen.find((z) => z.kostenzeileId === 'kf')!.lohnkostenAnteilCent).toBe(5_999);
  });

  it('wirft bei einem Betrag, der keine ganze Zahl ist', () => {
    expect(() => rechneAbrechnung(JAHR, EINHEITEN, [mv('a', 'w3', '2020-01-01', '9999-12-31')], [HEIZUNG], [lohn('x', 19.07)])).toThrow(/ganze Zahl/);
  });
});

// --- Brief -------------------------------------------------------------------

describe('Brief: die Lohnkostenseite', () => {
  const daten = (aenderung: Partial<Abrechnungsdokumentdaten> = {}): Abrechnungsdokumentdaten => ({
    absender: { name: 'Muster GbR', anschrift: ['Uebungsweg 7', '34117 Uebungsstadt'], kontakt: [] },
    empfaenger: { namen: ['Anna Beispiel'], anschrift: ['Probestraße 12', '34117 Uebungsstadt'] },
    datum: '2026-10-18',
    objekt: { bezeichnung: 'Probestraße 12' },
    einheit: { bezeichnung: 'Whg. 3' },
    abrechnungszeitraum: { von: '2025-01-01', bis: '2025-12-31' },
    nutzungszeitraum: { von: '2025-01-01', bis: '2025-12-31' },
    tage: { zeitraum: 365, genutzt: 365 },
    zeilen: [
      { bezeichnung: 'Heizkosten', schluessel: 'externe_abrechnung', gesamtCent: 150_000, vorwegabzugCent: 0, umgelegtCent: 150_000, bezug: null, anteilCent: 80_000 },
      { bezeichnung: 'Wartung Rauchwarnmelder', schluessel: 'direktzuordnung', gesamtCent: 1_424, vorwegabzugCent: 0, umgelegtCent: 1_424, bezug: null, anteilCent: 1_424, lohnkosten: { gesamtCent: 1_424, anteilCent: 1_424, art: 'handwerk' } },
    ],
    summeCent: 81_424,
    vorauszahlungBetriebskostenCent: 90_000,
    vorauszahlungHeizkostenCent: 0,
    vorauszahlungCent: 90_000,
    ergebnisCent: -8_576,
    zahlungskonto: { iban: 'DE89370400440532013000', inhaber: 'Muster GbR' },
    texte: { oben: STANDARDTEXT_OBEN, unten: STANDARDTEXT_UNTEN },
    ersetzt: null,
    zahlungszielTage: 30,
    // Die Summe kommt aus dem Rechenkern: 14,24 € eigene und 49,08 € des Messdienstes.
    lohnkostenJeArt: [{ art: 'handwerk', anteilCent: 1_424 + 4_908 }],
    lohnkostenMessdienst: [
      { bezeichnung: 'Kaminreinigung', art: 'handwerk', gesamtCent: 15_555, lohnkostenCent: 15_555, anteilCent: 1_907 },
      { bezeichnung: 'Wartung Heizung', art: 'handwerk', gesamtCent: null, lohnkostenCent: null, anteilCent: 3_001 },
    ],
    ...aenderung,
  });
  const text = (d: Abrechnungsdokumentdaten) => JSON.stringify(abrechnungsdokument(d).content);

  it('Promess: die gedruckten Betraege stehen in der Gruppe ihrer Art, mit Herkunft, in der Summe einmal', () => {
    const [g] = lohnkostengruppen(daten());
    expect(g.titel).toBe('Handwerkerleistungen');
    expect(g.zeilen.map((z) => z.bezeichnung)).toEqual(['Wartung Rauchwarnmelder']);
    expect(g.messdienst.map((z) => [z.bezeichnung, z.anteilCent])).toEqual([['Kaminreinigung', 1_907], ['Wartung Heizung', 3_001]]);
    expect(g.summeCent).toBe(6_332);
    const t = text(daten());
    expect(t).toContain('19,07 €');
    expect(t).toContain('30,01 €');
    expect(t).toContain('155,55 €');
    expect(t).toContain('63,32 €');
    expect(t).toContain(MESSDIENST_LOHNKOSTEN_HERKUNFT);
    expect(t).toContain(MESSDIENST_LOHNKOSTEN_DIESELBEN);
    expect(t).not.toContain(MESSDIENST_LOHNKOSTEN_SATZ);
  });

  it('die Seite entsteht auch, wenn nur der Messdienst Lohnkosten druckt', () => {
    const d = daten({
      zeilen: [daten().zeilen[0]], lohnkostenJeArt: [{ art: 'handwerk', anteilCent: 4_908 }],
    });
    expect(lohnkostengruppen(d).map((g) => [g.titel, g.zeilen.length, g.messdienst.length, g.summeCent]))
      .toEqual([['Handwerkerleistungen', 0, 2, 4_908]]);
    expect(text(d)).toContain('49,08 €');
    expect(text(d)).toContain('Ihre Lohnkosten nach § 35a EStG');
  });

  it('Minol: ohne gedruckte Lohnkosten bleibt der Satz, auf der Seite oder unter der Aufteilung', () => {
    const minol = daten({ lohnkostenMessdienst: undefined, lohnkostenJeArt: [{ art: 'handwerk', anteilCent: 1_424 }] });
    expect(text(minol)).toContain(MESSDIENST_LOHNKOSTEN_SATZ);
    expect(text(minol)).not.toContain(MESSDIENST_LOHNKOSTEN_HERKUNFT);
    const ohneSeite = daten({ zeilen: [daten().zeilen[0]], lohnkostenMessdienst: undefined, lohnkostenJeArt: undefined });
    expect(lohnkostengruppen(ohneSeite)).toEqual([]);
    expect(text(ohneSeite)).toContain(MESSDIENST_LOHNKOSTEN_SATZ);
    expect(text(ohneSeite)).not.toContain('§ 35a');
  });
});

// --- Server: speichern, zuruecknehmen, in der Abrechnung ---------------------

type Zeile = Record<string, unknown>;

/**
 * Ein Nachbau des Clients wie in tests/neu-uebernehmen.test.ts, der Filter
 * anwendet und Schreibvorgaenge ausfuehrt.
 */
function datenbank(tabellen: Record<string, Zeile[]>) {
  let naechste = 1;
  const client = {
    from(tabelle: string) {
      const alle = (tabellen[tabelle] ??= []);
      let zeilen = [...alle];
      let schreiben: { art: 'update' | 'insert' | 'delete'; werte: unknown } | null = null;
      const bedingungen: ((z: Zeile) => boolean)[] = [];
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { bedingungen.push(f); zeilen = zeilen.filter(f); return kette; };
      const ausfuehren = () => {
        if (!schreiben) return { data: zeilen.map((z) => ({ ...z })), error: null };
        zeilen = zeilen.filter((z) => alle.includes(z) && bedingungen.every((b) => b(z)));
        if (schreiben.art === 'update') {
          for (const z of zeilen) Object.assign(z, schreiben.werte);
          return { data: zeilen, error: null };
        }
        if (schreiben.art === 'delete') {
          for (const z of zeilen) alle.splice(alle.indexOf(z), 1);
          if (tabelle === 'kostenposition') {
            const weg = new Set(zeilen.map((z) => z.id));
            tabellen.kostenposition_einheit = (tabellen.kostenposition_einheit ?? []).filter((e) => !weg.has(e.kostenposition_id));
          }
          return { data: zeilen, error: null };
        }
        const neu = (Array.isArray(schreiben.werte) ? schreiben.werte : [schreiben.werte])
          .map((w) => ({ id: `neu-${naechste++}`, ...(w as Zeile) }));
        alle.push(...neu);
        return { data: neu, error: null };
      };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        limit: () => kette,
        or: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        neq: (s: string, w: unknown) => nimm((z) => z[s] !== w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        not: (s: string, _op: string, w: unknown) => nimm((z) => (z[s] ?? null) !== w),
        lte: (s: string, w: string) => nimm((z) => String(z[s]) <= w),
        gte: (s: string, w: string) => nimm((z) => String(z[s]) >= w),
        update: (werte: unknown) => { schreiben = { art: 'update', werte }; return kette; },
        insert: (werte: unknown) => { schreiben = { art: 'insert', werte }; return kette; },
        delete: () => { schreiben = { art: 'delete', werte: null }; return kette; },
        maybeSingle: async () => ({ data: ausfuehren().data?.[0] ?? null, error: null }),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) => Promise.resolve(ausfuehren()).then(fertig, fehlt),
      });
      return kette;
    },
  };
  // Seit ADR 0397 schreibt die Ruecknahme in einem Zug ueber `rpc`.
  Object.assign(client, { rpc: rpcUeber(client) });
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

const HAUS = 'b0000000-0000-4000-8000-000000000001';

describe('Bestaetigen: gespeichert je Messdienstabrechnung und Wohnung', () => {
  const tabellen = (): Record<string, Zeile[]> => ({
    objekt: [{ id: HAUS, wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 }],
    einheit: [
      { id: EINHEIT, objekt_id: HAUS, nutzungsart: 'wohnen', bezeichnung: 'Whg. 3' },
      { id: ANDERE, objekt_id: 'anderes-haus', nutzungsart: 'wohnen', bezeichnung: 'Whg. 1' },
    ],
    kostenart: [{ id: 'k-heiz', code: 'heizung', benutzer_id: null }],
    beleg: [{
      id: 'md', objekt_id: HAUS, datei_pfad: 'x.pdf', vom_nutzer_geprueft: false, automatisch_uebernommen_am: null,
      geltende_art: 'messdienstabrechnung', bestaetigte_art: null, erklaerte_art: null,
      zahlungsdatum: null, bezahlt_im_monat: null, bezahlt_im_jahr: null,
    }],
    kostenposition: [],
    kostenposition_einheit: [],
    messdienst_lohnkosten: [],
  });
  const eingang = (teile: Partial<BestaetigungEingang> = {}): BestaetigungEingang => ({
    lieferant: 'Promess', rechnungsdatum: '2026-03-01', bruttobetrag_cent: 80_000,
    positionen: [{
      kostenart_code: 'heizung', betrag_cent: 80_000, leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
      umlageschluessel: 'externe_abrechnung', einheit_id: null, betraege_je_einheit: [{ einheit_id: EINHEIT, betrag_cent: 80_000 }],
    }],
    lohnkosten_messdienst: [
      { einheit_id: EINHEIT, einheit_bezeichnung: 'Whg. 3', bezeichnung: 'Kaminreinigung', art: 'handwerk', gesamt_cent: 15_555, lohnkosten_cent: 15_555, anteil_cent: 1_907, quellen: { lesung: LESUNG, zeilen: ['lohnkosten35a.1'] }, lesezustand: 'klar' },
      { einheit_id: EINHEIT, bezeichnung: 'Wartung Heizung', art: 'handwerk', gesamt_cent: 24_478, lohnkosten_cent: 24_478, anteil_cent: 3_001 },
    ],
    ...teile,
  });

  it('schreibt die Eintraege in der Folge des Blattes, ohne Lesung und Anzeige', async () => {
    const t = tabellen();
    const antwort = await bestaetigeBeleg(datenbank(t), 'md', eingang(), 2026);
    expect(antwort).toMatchObject({ ok: true });
    expect(t.messdienst_lohnkosten.map((z) => Object.fromEntries(Object.entries(z).filter(([k]) => k !== 'id')))).toEqual([
      { benutzer_id: 'nutzer-1', beleg_id: 'md', reihe: 0, einheit_id: EINHEIT, bezeichnung: 'Kaminreinigung', art: 'handwerk', gesamt_cent: 15_555, lohnkosten_cent: 15_555, anteil_cent: 1_907, nutzung_von: null, nutzung_bis: null },
      { benutzer_id: 'nutzer-1', beleg_id: 'md', reihe: 1, einheit_id: EINHEIT, bezeichnung: 'Wartung Heizung', art: 'handwerk', gesamt_cent: 24_478, lohnkosten_cent: 24_478, anteil_cent: 3_001, nutzung_von: null, nutzung_bis: null },
    ]);
  });

  it('Minol: ohne das Feld entsteht nichts', async () => {
    const t = tabellen();
    expect(await bestaetigeBeleg(datenbank(t), 'md', eingang({ lohnkosten_messdienst: undefined }), 2026)).toMatchObject({ ok: true });
    expect(t.messdienst_lohnkosten).toEqual([]);
  });

  it('weist eine Wohnung eines anderen Objekts und ein anderes Dokument ab, ohne zu schreiben', async () => {
    const t = tabellen();
    const fremd = await bestaetigeBeleg(datenbank(t), 'md', eingang({
      lohnkosten_messdienst: [{ ...eingang().lohnkosten_messdienst![1], einheit_id: ANDERE }],
    }), 2026);
    expect(fremd).toMatchObject({ ok: false, code: 'angaben_unvollstaendig', maengel_mit_kennung: [expect.objectContaining({ kennung: 'messdienstlohn_einheit_fremd' })] });
    expect(t.kostenposition).toEqual([]);
    const rechnung = tabellen();
    Object.assign(rechnung.beleg[0], { geltende_art: 'rechnung' });
    const antwort = await bestaetigeBeleg(datenbank(rechnung), 'md', eingang(), 2026);
    expect(antwort).toMatchObject({ ok: false, maengel_mit_kennung: [expect.objectContaining({ kennung: 'messdienstlohn_nur_am_messdienst' })] });
  });

  it('das Zuruecknehmen entfernt sie mit den Kostenzeilen', async () => {
    const t = tabellen();
    const d = datenbank(t);
    await bestaetigeBeleg(d, 'md', eingang(), 2026);
    expect(t.messdienst_lohnkosten).toHaveLength(2);
    expect(await nimmBestaetigungZurueck(d, 'md')).toMatchObject({ ok: true });
    expect(t.messdienst_lohnkosten).toEqual([]);
  });

  it('beim Neuuebernehmen ohne das Feld bleiben sie, mit neuem Anteil werden sie ersetzt', async () => {
    const t = tabellen();
    const d = datenbank(t);
    await bestaetigeBeleg(d, 'md', eingang(), 2026);
    const ohne = await uebernimmNeu(d, 'md', { ...eingang({ lohnkosten_messdienst: undefined }), modus: 'neu_uebernehmen', bruttobetrag_cent: 80_000 }, 2026);
    expect(ohne).toMatchObject({ ok: true });
    expect(t.messdienst_lohnkosten.map((z) => z.anteil_cent)).toEqual([1_907, 3_001]);
    const anders = await uebernimmNeu(d, 'md', {
      ...eingang({ lohnkosten_messdienst: [{ ...eingang().lohnkosten_messdienst![0], anteil_cent: 1_900 }] }), modus: 'neu_uebernehmen',
    }, 2026);
    expect(anders).toMatchObject({ ok: true, aenderung: 'neu_uebernommen' });
    expect(t.messdienst_lohnkosten.map((z) => z.anteil_cent)).toEqual([1_900]);
    expect(t.beleg[0].vom_nutzer_geprueft).toBe(true);
  });
});

describe('Abrechnung: angeschlossen, und eine eigene Rechnung nicht doppelt', () => {
  const ZEITRAUM = { von: '2025-08-01', bis: '2026-07-31' };
  const posten = {
    abrechnungszeitraum_von: ZEITRAUM.von, abrechnungszeitraum_bis: ZEITRAUM.bis,
    gesamtkosten: [{ kostenart_text: 'Heizkosten', betrag: '1.500,00', fundstelle: null }],
    gesamtkosten_posten: [{ gruppe: 'Heiznebenkosten', bezeichnung: 'Kaminfeger Abgaswegeprüfung', betrag: '155,55', fundstelle: null }],
  };
  const bestand = (mitLohn: boolean, dochUmlegen: boolean): Record<string, Zeile[]> => ({
    objekt: [{ id: 'haus', bezeichnung: 'Testhaus', wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1, abrechnungsprinzip: 'leistung', ist_weg: false }],
    einheit: ['w3', 'w4'].map((id) => ({ id, objekt_id: 'haus', bezeichnung: id, wohnflaeche_m2: '60.0', miteigentumsanteil: null, nutzungsart: 'wohnen' })),
    mietverhaeltnis: ['w3', 'w4'].map((id) => ({ id: `mv-${id}`, einheit_id: id, beginn: '2020-01-01', ende: null, beleg_id: null })),
    vorauszahlung_zeitraum: ['w3', 'w4'].map((id) => ({
      id: `vz-${id}`, mietverhaeltnis_id: `mv-${id}`, gueltig_ab: '2020-01-01', gueltig_ab_fruehestens: null, betriebskosten_cent: 10_000, heizkosten_cent: 0,
    })),
    zahlung: vollstaendigGezahlt(['mv-w3', 'mv-w4']),
    personenzahl_zeitraum: [],
    mietverhaeltnis_mieter: [],
    beleg: [
      { id: 'md', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'messdienstabrechnung', bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: 'Promess', rechnungsdatum: '2026-07-31', zahlungsdatum: null, bruttobetrag_cent: 1, automatisch_uebernommen_am: null, erstellt_am: '1' },
      { id: 'kf', objekt_id: 'haus', teil_von: null, vom_nutzer_geprueft: true, geltende_art: 'rechnung', bestaetigte_art: null, erklaerte_art: 'rechnung', lieferant: 'Schornsteinfeger', rechnungsdatum: '2026-04-16', zahlungsdatum: null, bruttobetrag_cent: 1, automatisch_uebernommen_am: null, erstellt_am: '2' },
    ],
    kostenposition: [
      { id: 'md-heiz', beleg_id: 'md', objekt_id: 'haus', kostenart_id: 'heizung', betrag_cent: 150_000, leistungszeitraum_von: ZEITRAUM.von, leistungszeitraum_bis: ZEITRAUM.bis, umlageschluessel: 'externe_abrechnung', einheit_id: null, doch_umlegen_am: null, nicht_umlegen_am: null, lohnkosten_cent: null },
      { id: 'kf-1', beleg_id: 'kf', objekt_id: 'haus', kostenart_id: 'schornsteinfeger', betrag_cent: 15_555, leistungszeitraum_von: '2026-04-16', leistungszeitraum_bis: '2026-04-16', umlageschluessel: 'wohnflaeche', einheit_id: null, doch_umlegen_am: dochUmlegen ? '2026-10-18T08:00:00Z' : null, nicht_umlegen_am: null, lohnkosten_cent: 12_000 },
    ],
    kostenposition_einheit: [
      { id: 'je-3', kostenposition_id: 'md-heiz', einheit_id: 'w3', betrag_cent: 80_000, nutzung_von: null, nutzung_bis: null },
      { id: 'je-4', kostenposition_id: 'md-heiz', einheit_id: 'w4', betrag_cent: 70_000, nutzung_von: null, nutzung_bis: null },
    ],
    beleg_extraktion: [{ id: 'l-md', beleg_id: 'md', gelesen: posten, erstellt_am: '2026-10-12T10:00:00Z' }],
    messdienst_lohnkosten: mitLohn ? [
      { id: 'ml-1', beleg_id: 'md', einheit_id: 'w3', reihe: 0, bezeichnung: 'Kaminreinigung', art: 'handwerk', gesamt_cent: 15_555, lohnkosten_cent: 15_555, anteil_cent: 1_907, nutzung_von: null, nutzung_bis: null },
      { id: 'ml-2', beleg_id: 'md', einheit_id: 'w3', reihe: 1, bezeichnung: 'Wartung Heizung', art: 'handwerk', gesamt_cent: null, lohnkosten_cent: null, anteil_cent: 3_001, nutzung_von: null, nutzung_bis: null },
    ] : [],
    kostenart: [
      { id: 'heizung', code: 'heizung', bezeichnung: 'Heizkosten', umlagefaehigkeit: 'ja' },
      { id: 'schornsteinfeger', code: 'schornsteinfeger', bezeichnung: 'Schornsteinreinigung', umlagefaehigkeit: 'ja' },
    ].map((a) => ({ ...a, benutzer_id: null, rechtsgrundlage: null, klaerungshinweis: null })),
    vorwegabzug: [],
    abrechnung_pruefung: [],
    umlagepraxis: [],
  });
  const gerechnet = async (b: Record<string, Zeile[]>) => {
    const befund = await ladeUndRechne(datenbank(b), 'haus', 2025, '2026-10-18');
    if (!befund.ok) throw new Error(`nicht gerechnet: ${JSON.stringify(befund.gruende)}`);
    return befund.abrechnung.jeMietverhaeltnis;
  };

  it('die gespeicherten Zeilen kommen beim Mietverhaeltnis der Wohnung an, in der Summe ihrer Art', async () => {
    const [w3, w4] = await gerechnet(bestand(true, false));
    expect(w3.lohnkostenMessdienst?.map((z) => z.anteilCent)).toEqual([1_907, 3_001]);
    expect(w3.lohnkostenJeArt).toEqual([{ art: 'handwerk', anteilCent: 4_908 }]);
    expect(w4.lohnkostenMessdienst).toBeUndefined();
  });

  it('eine eigene Rechnung, die im Messdienst steckt und doch umgelegt ist, bringt ihre Lohnkosten nicht noch einmal', async () => {
    const [w3, w4] = await gerechnet(bestand(true, true));
    const kf = w3.zeilen.find((z) => z.kostenzeileId === 'kf-1');
    expect(kf).toBeDefined();
    expect(kf!.lohnkostenAnteilCent).toBeUndefined();
    expect(w3.lohnkostenJeArt).toEqual([{ art: 'handwerk', anteilCent: 4_908 }]);
    // Fuer w4 druckt der Messdienst keine: dort bleiben die der eigenen Rechnung.
    expect(w4.zeilen.find((z) => z.kostenzeileId === 'kf-1')!.lohnkostenAnteilCent).toBe(5_999);
  });

  it('Minol: druckt der Messdienst nichts, behaelt die umgelegte eigene Rechnung ihre Lohnkosten, und nichts wird verteilt', async () => {
    const [w3, w4] = await gerechnet(bestand(false, true));
    expect(w3.lohnkostenMessdienst).toBeUndefined();
    // 120,00 € Lohnkosten zur Haelfte nach Flaeche, abgeschnitten (ADR 0025).
    expect(w3.zeilen.find((z) => z.kostenzeileId === 'kf-1')!.lohnkostenAnteilCent).toBe(5_999);
    expect(w4.lohnkostenJeArt).toEqual([{ art: 'handwerk', anteilCent: 5_999 }]);
  });
});
