// Die Vertraege der Einrichtung nach Haus und Wohnung, und die Mehrheit fuer
// eine verlesene Strasse. ADR 0235, Issue #522. Rein, ohne Datenbank.

import { describe, expect, it } from 'vitest';
import {
  geschossRang, mehrheitIn, ordneVertraege, type Ordnungsbestand, type Ordnungsdokument,
} from '@/lib/vertragsordnung';
import { mehrheitszeile } from '@/lib/server/wiedererkennung';
import type { Objekt } from '@/lib/vertrag';

let zaehler = 0;

/** Ein gelesener Vertrag ohne Haus im Bestand. */
function vertrag(teil: Partial<Ordnungsdokument> & { strasse?: string | null; nr?: string | null; plz?: string | null; ort?: string | null } = {}): Ordnungsdokument {
  zaehler += 1;
  const { strasse = 'Brakonistraße', nr = '5', plz = null, ort = null, ...rest } = teil;
  return {
    id: `d${String(zaehler).padStart(2, '0')}`,
    art: 'mietvertrag',
    gelesen: true,
    nicht_lesbar: false,
    erledigt: false,
    anschrift: { strasse, hausnummer: nr, plz, ort },
    lage: null,
    etage: null,
    beginn: null,
    ende: null,
    personen: [],
    bestand_objekt: null,
    bestand_mehrere: false,
    bestand_einheit: null,
    bei_vertrag: null,
    ...rest,
  };
}

const ids = (liste: { beleg_id: string }[]) => liste.map((b) => b.beleg_id);

describe('Die Mehrheit schlaegt die Schreibweise der Strasse vor (Punkt 6)', () => {
  it('fuenf gegen einen: fuer den einen die Schreibweise der fuenf, mit Grund', () => {
    const richtig = [1, 2, 3, 4, 5].map(() => vertrag());
    const verlesen = vertrag({ strasse: 'Barkomistraße' });
    const ordnung = ordneVertraege([...richtig, verlesen], []);
    expect(ordnung.haeuser).toHaveLength(1);
    expect(ordnung.mehrheit).toEqual([{
      beleg_id: verlesen.id, feld: 'objekt_strasse', gelesen: 'Barkomistraße', vorschlag: 'Brakonistraße',
      anzahl: 5, von: 6, satz: '5 von 6 Dokumenten lesen „Brakonistraße“.',
    }]);
  });

  it('verlangt mindestens zwei andere Dokumente', () => {
    const ordnung = ordneVertraege([vertrag(), vertrag({ strasse: 'Barkomistraße' })], []);
    expect(ordnung.mehrheit).toEqual([]);
  });

  it('schweigt bei zwei gegen zwei: die eigene Schreibweise muss in der Minderheit sein', () => {
    const liste = [vertrag(), vertrag(), vertrag({ strasse: 'Brakonistrasse' }), vertrag({ strasse: 'Brakonistrasse' })];
    // "Brakonistrasse" und "Brakonistraße" sind nach der Umformung dieselbe.
    expect(mehrheitIn(liste)).toEqual([]);
    const gegen = [vertrag(), vertrag(), vertrag({ strasse: 'Brakomistraße' }), vertrag({ strasse: 'Brakomistraße' })];
    expect(mehrheitIn(gegen)).toEqual([]);
  });

  it('schweigt, wenn es zwei solche Schreibweisen gibt', () => {
    const liste = [
      vertrag(), vertrag(), vertrag(),
      vertrag({ strasse: 'Brakoniestraße' }), vertrag({ strasse: 'Brakoniestraße' }), vertrag({ strasse: 'Brakoniestraße' }),
      vertrag({ strasse: 'Barkonistraße' }),
    ];
    expect(mehrheitIn(liste).find((m) => m.gelesen === 'Barkonistraße')).toBeUndefined();
  });

  it('zaehlt nur, was uebereinstimmend gelesen ist: zwei verschiedene Postleitzahlen stimmen nicht zusammen', () => {
    const liste = [
      vertrag({ plz: '12345' }), vertrag({ plz: '54321' }),
      vertrag({ strasse: 'Barkomistraße' }),
    ];
    expect(mehrheitIn(liste)).toEqual([]);
    const mitEiner = [vertrag({ plz: '12345' }), vertrag(), vertrag({ strasse: 'Barkomistraße' })];
    expect(mehrheitIn(mitEiner)).toHaveLength(1);
  });

  it('schlaegt nichts vor, was nicht innerhalb der Toleranz liegt', () => {
    const liste = [vertrag(), vertrag(), vertrag(), vertrag({ strasse: 'Goethestraße' })];
    expect(mehrheitIn(liste)).toEqual([]);
  });

  it('schweigt, sobald das Haus im Bestand ist: der Bestand geht vor', () => {
    const imBestand = (d: Ordnungsdokument) => ({ ...d, bestand_objekt: 'haus-1' });
    const liste = [vertrag(), vertrag(), vertrag(), vertrag({ strasse: 'Barkomistraße' })].map(imBestand);
    const bestand: Ordnungsbestand[] = [{
      id: 'haus-1', strasse: 'Brakonistraße', hausnummer: '5', plz: null, ort: null, einheiten: [],
    }];
    const ordnung = ordneVertraege(liste, bestand);
    expect(ordnung.mehrheit).toEqual([]);
    expect(ordnung.haeuser).toMatchObject([{ objekt_id: 'haus-1', strasse: 'Brakonistraße' }]);
  });

  it('schlaegt die Hausnummer nie vor: 14 und 41 sind zwei Haeuser', () => {
    const liste = [vertrag({ nr: '14' }), vertrag({ nr: '14' }), vertrag({ nr: '14' }), vertrag({ nr: '41' })];
    const ordnung = ordneVertraege(liste, []);
    expect(ordnung.haeuser.map((h) => h.hausnummer)).toEqual(['14', '41']);
    expect(ordnung.mehrheit).toEqual([]);
  });

  it('zaehlt ein erledigtes Dokument als Stimme', () => {
    const liste = [vertrag({ erledigt: true }), vertrag({ erledigt: true }), vertrag({ strasse: 'Barkomistraße' })];
    expect(mehrheitIn(liste)).toHaveLength(1);
  });
});

describe('Haeuser (Punkt 2 und 5)', () => {
  it('steht nach Strasse und Hausnummer, natuerlich gezaehlt', () => {
    const ordnung = ordneVertraege([
      vertrag({ strasse: 'Zeppelinweg', nr: '2' }),
      vertrag({ strasse: 'Amselweg', nr: '10' }),
      vertrag({ strasse: 'Amselweg', nr: '2' }),
    ], []);
    expect(ordnung.haeuser.map((h) => `${h.strasse} ${h.hausnummer}`))
      .toEqual(['Amselweg 2', 'Amselweg 10', 'Zeppelinweg 2']);
  });

  it('stellt ohne Zuordnung, was keine Anschrift hat, keine Art, nicht gelesen ist oder zu zwei Haeusern passt', () => {
    const ohne = vertrag({ strasse: null });
    const anderes = vertrag({ art: 'anderes', gelesen: true });
    // Wie der Server ein frisch hochgeladenes Blatt liefert: ohne geltende
    // Art, also `anderes` (Issue #904, Notiz 4). Bis zum 2026-10-09 baute
    // dieser Fall `art: 'mietvertrag'` und war deshalb gruen.
    const ungelesen = vertrag({ art: 'anderes', gelesen: false, anschrift: { strasse: null, hausnummer: null, plz: null, ort: null } });
    const zwei = vertrag({ bestand_mehrere: true });
    const gut = vertrag();
    const ordnung = ordneVertraege([ohne, anderes, gut, ungelesen, zwei], []);
    expect(ordnung.ohne_zuordnung).toEqual([
      { beleg_id: ohne.id, grund: 'ohne_anschrift' },
      { beleg_id: anderes.id, grund: 'andere_art' },
      { beleg_id: ungelesen.id, grund: 'nicht_gelesen' },
      { beleg_id: zwei.id, grund: 'mehrere_haeuser' },
    ]);
    expect(ordnung.reihenfolge).toEqual([gut.id, ohne.id, anderes.id, ungelesen.id, zwei.id]);
  });

  it('nennt ein ungelesenes Blatt ungelesen und ein unlesbares unlesbar, gleich welcher Art (Issue #904, Notiz 4)', () => {
    const leer = { strasse: null, nr: null } as const;
    const ungelesenesBlatt = vertrag({ ...leer, art: 'anderes', gelesen: false });
    const ungelesenerVertrag = vertrag({ ...leer, art: 'mietvertrag', gelesen: false });
    const unlesbaresBlatt = vertrag({ ...leer, art: 'anderes', gelesen: false, nicht_lesbar: true });
    const unlesbarerVertrag = vertrag({ ...leer, art: 'mietvertrag', gelesen: false, nicht_lesbar: true });
    const anderes = vertrag({ art: 'anderes', gelesen: true });
    const ordnung = ordneVertraege([ungelesenesBlatt, ungelesenerVertrag, unlesbaresBlatt, unlesbarerVertrag, anderes], []);
    expect(ordnung.ohne_zuordnung).toEqual([
      { beleg_id: ungelesenesBlatt.id, grund: 'nicht_gelesen' },
      { beleg_id: ungelesenerVertrag.id, grund: 'nicht_gelesen' },
      { beleg_id: unlesbaresBlatt.id, grund: 'nicht_lesbar' },
      { beleg_id: unlesbarerVertrag.id, grund: 'nicht_lesbar' },
      { beleg_id: anderes.id, grund: 'andere_art' },
    ]);
  });

  it('stellt ohne Zuordnung, was zu zwei Ankern passt', () => {
    // Zwei gleichnamige Haeuser in zwei Orten, und ein Blatt ohne Ort.
    const a = [1, 2].map(() => vertrag({ strasse: 'Hauptstraße', nr: '1', plz: '12345', ort: 'Adorf' }));
    const b = [1, 2].map(() => vertrag({ strasse: 'Hauptstraße', nr: '1', plz: '99999', ort: 'Bestadt' }));
    const unklar = vertrag({ strasse: 'Hauptstrasse', nr: '1' });
    const ordnung = ordneVertraege([...a, ...b, unklar], []);
    expect(ordnung.haeuser).toHaveLength(2);
    expect(ordnung.ohne_zuordnung).toEqual([{ beleg_id: unklar.id, grund: 'mehrere_haeuser' }]);
  });

  it('nennt ein Haus, dessen Dokumente alle erledigt sind', () => {
    const ordnung = ordneVertraege([vertrag({ erledigt: true }), vertrag({ strasse: 'Amselweg', erledigt: false })], []);
    expect(ordnung.haeuser.map((h) => h.alle_erledigt)).toEqual([false, true]);
  });
});

describe('Wohnungen und Reihenfolge (Punkt 3 und 4)', () => {
  it('ordnet Wohnungen von unten nach oben, ohne erkannte Lage ans Ende, und den neuesten Vertrag zuerst', () => {
    const dg = vertrag({ lage: 'DG', beginn: '2020-01-01' });
    const og = vertrag({ lage: '1. OG', beginn: '2019-01-01' });
    const egAlt = vertrag({ lage: 'EG', beginn: '2010-05-01' });
    const egNeu = vertrag({ lage: 'EG', beginn: '2021-03-01' });
    const egOhne = vertrag({ lage: 'Erdgeschoss', beginn: null });
    const ohneLage = vertrag({ lage: null, beginn: '2022-01-01' });
    const ordnung = ordneVertraege([dg, og, egAlt, ohneLage, egNeu, egOhne], []);
    const [haus] = ordnung.haeuser;
    expect(haus.wohnungen.map((w) => [w.bezeichnung, w.ohne_lage])).toEqual([
      ['EG', false], ['1. OG', false], ['DG', false], [null, true],
    ]);
    expect(ids(haus.wohnungen[0].belege)).toEqual([egNeu.id, egAlt.id, egOhne.id]);
    expect(ordnung.reihenfolge).toEqual([egNeu.id, egAlt.id, egOhne.id, og.id, dg.id, ohneLage.id]);
  });

  it('findet die Wohnung ueber dieselbe Person, wenn die Lage anders geschrieben ist (ADR 0223)', () => {
    const anna = { vorname: 'Anna', nachname: 'Meier', email: 'anna@example.invalid' };
    const neu = vertrag({ lage: 'DG mitte', beginn: '2022-01-01', personen: [anna] });
    const alt = vertrag({ lage: 'DG', beginn: '2015-01-01', personen: [anna] });
    const fremd = vertrag({ lage: 'EG links', beginn: '2016-01-01' });
    const [haus] = ordneVertraege([alt, fremd, neu], []).haeuser;
    expect(haus.wohnungen.map((w) => ids(w.belege))).toEqual([[fremd.id], [neu.id, alt.id]]);
  });

  it('findet die Wohnung ueber anschliessende Zeitraeume', () => {
    const neu = vertrag({ lage: 'DG mitte', beginn: '2022-01-01' });
    const alt = vertrag({ lage: 'DG', beginn: '2015-01-01', ende: '2021-12-31' });
    const [haus] = ordneVertraege([alt, neu], []).haeuser;
    expect(haus.wohnungen.map((w) => ids(w.belege))).toEqual([[neu.id, alt.id]]);
  });

  it('stellt ein Schreiben hinter den Vertrag, bei dem es vorbelegt ist', () => {
    const v = vertrag({ lage: 'EG', beginn: '2018-01-01' });
    const aelter = vertrag({ lage: 'EG', beginn: '2010-01-01' });
    const s = vertrag({ art: 'mietanpassung', beginn: '2020-01-01', bei_vertrag: v.id, strasse: null });
    const ohneVertrag = vertrag({ art: 'mietanpassung', beginn: '2021-01-01' });
    const ordnung = ordneVertraege([s, aelter, ohneVertrag, v], []);
    const [haus] = ordnung.haeuser;
    expect(haus.wohnungen[0].belege).toEqual([
      { beleg_id: v.id, art: 'mietvertrag', beginn: '2018-01-01', erledigt: false, bei_vertrag: null },
      { beleg_id: s.id, art: 'mietanpassung', beginn: '2020-01-01', erledigt: false, bei_vertrag: v.id },
      { beleg_id: aelter.id, art: 'mietvertrag', beginn: '2010-01-01', erledigt: false, bei_vertrag: null },
    ]);
    // Ein Schreiben ohne Vertrag steht am Ende seines Hauses.
    expect(haus.wohnungen.at(-1)).toMatchObject({ ohne_lage: true, belege: [{ beleg_id: ohneVertrag.id }] });
  });

  it('stellt Dokumente mit Wohnung im Bestand dorthin, und die uebrigen daneben', () => {
    const bestand: Ordnungsbestand[] = [{
      id: 'haus-1', strasse: 'Brakonistraße', hausnummer: '5', plz: null, ort: null,
      einheiten: [
        { id: 'e-og', bezeichnung: '1. OG', etage: null, mietzeiten: [] },
        { id: 'e-eg', bezeichnung: 'EG', etage: null, mietzeiten: [] },
      ],
    }];
    const erledigt = vertrag({ bestand_objekt: 'haus-1', bestand_einheit: 'e-og', erledigt: true, beginn: '2019-01-01' });
    const vorgeschlagen = vertrag({ bestand_objekt: 'haus-1', bestand_einheit: 'e-eg', beginn: '2020-01-01' });
    const neu = vertrag({ bestand_objekt: 'haus-1', lage: 'DG', beginn: '2021-01-01' });
    const [haus] = ordneVertraege([neu, erledigt, vorgeschlagen], bestand).haeuser;
    expect(haus.objekt_id).toBe('haus-1');
    expect(haus.wohnungen.map((w) => [w.einheit_id, ids(w.belege)])).toEqual([
      ['e-eg', [vorgeschlagen.id]], ['e-og', [erledigt.id]], [null, [neu.id]],
    ]);
  });
});

describe('Das Geschoss', () => {
  it('steht von unten nach oben', () => {
    const r = (l: string) => geschossRang(l, null);
    expect(r('Keller')).toBeLessThan(r('UG')!);
    expect(r('UG')).toBeLessThan(r('Souterrain')!);
    expect(r('Souterrain')).toBeLessThan(r('EG links')!);
    expect(r('EG links')).toBeLessThan(r('Hochparterre')!);
    expect(r('Hochparterre')).toBeLessThan(r('1. OG')!);
    expect(r('1. OG')).toBeLessThan(r('2. Obergeschoss')!);
    expect(r('2. Obergeschoss')).toBeLessThan(r('DG')!);
    expect(r('Whg 3')).toBeNull();
    expect(geschossRang(null, null)).toBeNull();
  });
});

describe('Die Messung zur Mehrheit (ADR 0235, Festlegung)', () => {
  const mehrheit = { gelesen: 'Barkomistraße', vorschlag: 'Brakonistraße', satz: '3 von 4 Dokumenten lesen „Brakonistraße“.' };

  it('haelt fest, dass der Vermieter die Schreibweise der Mehrheit genommen hat', () => {
    const [zeile] = mehrheitszeile(mehrheit, {
      objekt: null, objekt_neu: { strasse: 'Brakonistrasse', hausnummer: '5', plz: '', ort: '' },
    });
    expect(zeile).toMatchObject({
      art: 'mehrheit', gelesen: 'Barkomistraße', vorgeschlagen: 'Brakonistraße', gewaehlt: null,
      eingegeben: 'Brakonistrasse', ausgang: 'bestaetigt', grund: mehrheit.satz,
    });
    expect(zeile.fehler_name).toBeGreaterThan(0);
  });

  it('und dass er sie nicht genommen hat', () => {
    const [zeile] = mehrheitszeile(mehrheit, {
      objekt: { strasse: 'Barkomistraße' } as Objekt, objekt_neu: null,
    });
    expect(zeile).toMatchObject({ gewaehlt: 'Barkomistraße', eingegeben: null, ausgang: 'anders_gewaehlt' });
  });

  it('schreibt ohne Vorschlag keine Zeile', () => {
    expect(mehrheitszeile(null, { objekt: null, objekt_neu: null })).toEqual([]);
  });
});
