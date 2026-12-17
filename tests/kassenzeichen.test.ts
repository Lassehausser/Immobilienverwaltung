// Das Kassenzeichen eines Bescheids und der Doppelverdacht beim Laden.
// ADR 0314, Issue #795.
//
// Der Fall aus dem Lauf vom 2026-10-06: zwei Grundbesitzabgabenbescheide der
// Stadt, 2024 und 2025, mit demselben Buchungszeichen. Bis zum 2026-10-07
// stand es als Rechnungsnummer da, und jeder Jahresbescheid meldete den des
// Vorjahres als mögliches Doppel. Dazu kam der Verdacht erst beim Bestätigen
// und je früherem Beleg einzeln.
//
// Die Sollwerte sind Entscheidungen von Lasse (2026-10-06, 2026-10-07) und
// werden nicht angepasst, wenn ein Wert abweicht (AGENTS.md Regel 5).

import { describe, expect, it } from 'vitest';
import {
  doppelverdacht, doppelverdachtJeDokument, fruehereDateien,
  type Belegkennzeichen, type Bestandsbeleg,
} from '@/lib/doppelerfassung';
import { ordneKassenzeichenEin, pruefe, type RohBeleg } from '@/lib/beleg/pruefung';
import { alsBelegkennzeichen, alsBestandsbeleg, zaehltFuerDasDoppel } from '@/lib/server/doppelverdacht';
import schema from '@/lib/beleg/rechnung-schema.json';
import { FELDTABELLEN } from '@/lib/beleg/verankerung';

const KASSENZEICHEN = '5.432.109.876.5';

/** Ein Grundbesitzabgabenbescheid, wie er vor ADR 0314 abgelegt wurde: das Kassenzeichen als Rechnungsnummer. */
function bescheid(aenderung: Partial<Bestandsbeleg> = {}): Bestandsbeleg {
  return {
    id: 'bescheid-2025',
    lieferant: 'Stadt Musterstadt',
    rechnungsnummer: KASSENZEICHEN,
    rechnungsdatum: '2025-01-08',
    bruttobetragCent: 17_982,
    dokumentart: 'gebuehrenbescheid',
    objektId: 'haus-1',
    erstelltAm: '2026-10-06T10:00:00Z',
    ...aenderung,
  };
}

/** Eine gewöhnliche Handwerkerrechnung. */
function rechnung(aenderung: Partial<Bestandsbeleg> = {}): Bestandsbeleg {
  return {
    id: 'rechnung-1',
    lieferant: 'Sanitär Beispiel GmbH',
    rechnungsnummer: 'RE-2025-0815',
    rechnungsdatum: '2025-03-14',
    bruttobetragCent: 48_390,
    dokumentart: 'rechnung',
    objektId: 'haus-1',
    erstelltAm: '2026-10-06T09:00:00Z',
    ...aenderung,
  };
}

describe('Zwei Bescheide verschiedener Jahre mit demselben Kassenzeichen', () => {
  const vorjahr = bescheid({
    id: 'bescheid-2024', rechnungsdatum: '2024-01-10', bruttobetragCent: 23_078,
    erstelltAm: '2026-10-06T09:00:00Z',
  });
  const diesesJahr = bescheid();

  it('ergeben keinen Verdacht, auch wenn das Kassenzeichen in der Rechnungsnummer steht', () => {
    // Der Bestand von vor dem 2026-10-07: dort liegt das Kassenzeichen noch in
    // der Rechnungsnummer. An einem Bescheid zählt keine Nummer.
    expect(doppelverdacht(diesesJahr, [vorjahr])).toEqual([]);
    expect(doppelverdachtJeDokument([vorjahr, diesesJahr]).size).toBe(0);
  });

  it('ergeben keinen Verdacht, wenn das Kassenzeichen im eigenen Feld steht', () => {
    const neu = { ...diesesJahr, rechnungsnummer: null };
    const alt = { ...vorjahr, rechnungsnummer: null };
    expect(doppelverdacht(neu, [alt])).toEqual([]);
  });

  it('auch wenn nur einer der beiden als Bescheid gilt', () => {
    // Der Vermieter hat den älteren als Rechnung bestätigt, der neue ist als
    // Bescheid gelesen. Die Nummer zählt nur, wenn sie auf beiden Seiten zählt.
    expect(doppelverdacht(diesesJahr, [{ ...vorjahr, dokumentart: 'rechnung' }])).toEqual([]);
  });

  it('derselbe Bescheid zweimal ist weiter ein Verdacht, über Absender, Betrag und Datum', () => {
    const zweitesExemplar = bescheid({ id: 'bescheid-2025-kopie', erstelltAm: '2026-10-06T11:00:00Z' });
    const [t] = doppelverdacht(zweitesExemplar, [vorjahr, diesesJahr]);
    expect(t).toMatchObject({ belegId: 'bescheid-2025', grund: 'lieferant_betrag_datum' });
    expect(doppelverdacht(zweitesExemplar, [vorjahr, diesesJahr])).toHaveLength(1);
  });
});

describe('Eine echte Rechnungsnummer zählt wie bisher', () => {
  it('gleiche Nummer mit anderem Betrag bleibt ein Verdacht', () => {
    // Die falsch getrennte mehrseitige Rechnung, ADR 0130.
    const zweitesBlatt = rechnung({ id: 'rechnung-2', bruttobetragCent: 4_200, erstelltAm: '2026-10-06T12:00:00Z' });
    const [t] = doppelverdacht(zweitesBlatt, [rechnung()]);
    expect(t).toMatchObject({ belegId: 'rechnung-1', grund: 'rechnungsnummer' });
  });

  it('ohne Art (etwa aus dem Nachbau der Oberfläche) zählt die Nummer', () => {
    const ohneArt = (b: Bestandsbeleg): Belegkennzeichen => ({ ...b, dokumentart: undefined });
    expect(doppelverdacht(ohneArt(rechnung({ id: 'x', bruttobetragCent: 1 })), [ohneArt(rechnung())])).toHaveLength(1);
  });
});

describe('Ein Kassenzeichen an einer gewöhnlichen Rechnung (Fehllesung)', () => {
  const roh: RohBeleg = {
    dokumentart: 'rechnung',
    lieferant: 'Sanitär Beispiel GmbH',
    rechnungsnummer: null,
    rechnungsnummer_fundstelle: null,
    kassenzeichen: 'RE-2025-0815',
    kassenzeichen_fundstelle: 'Rechnung Nr. RE-2025-0815',
    rechnungsdatum: '2025-03-14',
    bruttobetrag: '483,90',
    nettobetrag: '406,64',
    ust_satz: '19',
    positionen: [{
      bezeichnung: 'Reparatur', betrag: '406,64', leistungszeitraum_von: '2025-03-01',
      leistungszeitraum_bis: '2025-03-01', fundstelle: null,
    }],
    anmerkung: null,
  };

  it('wird als Rechnungsnummer eingeordnet, mit seiner Fundstelle', () => {
    const eingeordnet = ordneKassenzeichenEin(roh);
    expect(eingeordnet.rechnungsnummer).toBe('RE-2025-0815');
    expect(eingeordnet.rechnungsnummer_fundstelle).toBe('Rechnung Nr. RE-2025-0815');
    expect(eingeordnet.kassenzeichen).toBeNull();
    expect(eingeordnet.kassenzeichen_fundstelle).toBeNull();
  });

  it('pruefe() kommt zum selben Ergebnis, auch ohne vorheriges Einordnen', () => {
    const g = pruefe(roh);
    expect(g.rechnungsnummer).toBe('RE-2025-0815');
    expect(g.kassenzeichen).toBeNull();
  });

  it('und findet damit das Doppel, das sonst still weggefallen wäre', () => {
    const gelesen = ordneKassenzeichenEin(roh);
    const neu = rechnung({ id: 'neu', rechnungsnummer: gelesen.rechnungsnummer, bruttobetragCent: 100 });
    expect(doppelverdacht(neu, [rechnung()])).toHaveLength(1);
  });

  it('steht schon eine Rechnungsnummer da, gilt sie, und das Kassenzeichen entfällt', () => {
    const beides = ordneKassenzeichenEin({ ...roh, rechnungsnummer: 'RE-1', kassenzeichen: 'KD-99' });
    expect(beides.rechnungsnummer).toBe('RE-1');
    expect(beides.kassenzeichen).toBeNull();
  });

  it('ein leeres Feld lässt die Lesung, wie sie ist', () => {
    const ohne = { ...roh, rechnungsnummer: 'RE-1', kassenzeichen: null, kassenzeichen_fundstelle: null };
    expect(ordneKassenzeichenEin(ohne)).toBe(ohne);
  });
});

describe('Am Bescheid bleibt das Kassenzeichen, wo es ist', () => {
  const roh: RohBeleg = {
    dokumentart: 'gebuehrenbescheid',
    lieferant: 'Stadt Musterstadt',
    rechnungsnummer: null,
    kassenzeichen: KASSENZEICHEN,
    kassenzeichen_fundstelle: `Buchungszeichen ${KASSENZEICHEN}`,
    rechnungsdatum: '2025-01-08',
    bruttobetrag: '179,82',
    nettobetrag: null,
    ust_satz: null,
    steueraufteilung: [],
    positionen: [{
      bezeichnung: 'Grundsteuer B', betrag: '179,82', leistungszeitraum_von: '2025-01-01',
      leistungszeitraum_bis: '2025-12-31', fundstelle: null,
    }],
    anmerkung: null,
  };

  it('wird nicht umgeordnet', () => {
    expect(ordneKassenzeichenEin(roh)).toBe(roh);
  });

  it('pruefe() gibt es mit und fragt nach ihm statt nach einer Rechnungsnummer', () => {
    const g = pruefe(roh);
    expect(g.kassenzeichen).toBe(KASSENZEICHEN);
    expect(g.rechnungsnummer).toBeNull();
    expect(g.befunde.map((b) => b.text)).not.toContain('Keine Rechnungsnummer gelesen.');
    expect(g.befunde.map((b) => b.feld)).not.toContain('kassenzeichen');
    const ohne = pruefe({ ...roh, kassenzeichen: null, kassenzeichen_fundstelle: null });
    expect(ohne.befunde.map((b) => b.text)).toContain('Kein Kassenzeichen gelesen.');
  });
});

describe('Der Verdacht beim Laden, einmal je Dokument', () => {
  it('zwei frühere Belege ergeben einen Verdacht mit beiden', () => {
    const erstes = rechnung({ id: 'a', erstelltAm: '2026-10-01T00:00:00Z' });
    const zweites = rechnung({ id: 'b', erstelltAm: '2026-10-02T00:00:00Z', bruttobetragCent: 1_000 });
    const drittes = rechnung({ id: 'c', erstelltAm: '2026-10-03T00:00:00Z', bruttobetragCent: 2_000 });
    const verdacht = doppelverdachtJeDokument([drittes, erstes, zweites]);
    expect(verdacht.get('c')?.fruehere.map((t) => t.belegId)).toEqual(['a', 'b']);
  });

  it('jedes unbestätigte trägt ihn, das bestätigte nicht (ADR 0365, #1037)', () => {
    const erstes = rechnung({ id: 'a', erstelltAm: '2026-10-01T00:00:00Z' });
    const zweites = rechnung({ id: 'b', erstelltAm: '2026-10-02T00:00:00Z' });
    const verdacht = doppelverdachtJeDokument([erstes, zweites]);
    expect([...verdacht.keys()].sort()).toEqual(['a', 'b']);
    expect(verdacht.get('b')).toEqual({ fruehere: doppelverdacht(zweites, [erstes]) });
    expect(verdacht.get('a')).toEqual({ fruehere: doppelverdacht(erstes, [zweites]) });

    const aBestaetigt = doppelverdachtJeDokument([{ ...erstes, bestaetigt: true }, zweites]);
    expect([...aBestaetigt.keys()]).toEqual(['b']);
    const bBestaetigt = doppelverdachtJeDokument([erstes, { ...zweites, bestaetigt: true }]);
    expect([...bBestaetigt.keys()]).toEqual(['a']);
  });

  it('die anderen stehen in der Reihenfolge des Hochladens, bei gleichem Zeitpunkt nach der Kennung', () => {
    const verdacht = doppelverdachtJeDokument([rechnung({ id: 'z' }), rechnung({ id: 'a' }), rechnung({ id: 'm' })]);
    expect(verdacht.get('z')?.fruehere.map((t) => t.belegId)).toEqual(['a', 'm']);
    expect(verdacht.get('a')?.fruehere.map((t) => t.belegId)).toEqual(['m', 'z']);
  });

  it('nur im selben Objekt, und ohne Objekt gar nicht', () => {
    const erstes = rechnung({ id: 'a', erstelltAm: '2026-10-01T00:00:00Z' });
    expect(doppelverdachtJeDokument([erstes, rechnung({ id: 'b', objektId: 'haus-2' })]).size).toBe(0);
    expect(doppelverdachtJeDokument([erstes, rechnung({ id: 'b', objektId: null })]).size).toBe(0);
    expect(doppelverdachtJeDokument([rechnung({ id: 'a', objektId: null }), rechnung({ id: 'b', objektId: null })]).size)
      .toBe(0);
  });

  it('dieselbe Datei zweimal ergibt genau einen Hinweis, über die Prüfsumme', () => {
    // Issue #795, Testfall 2: das Zweitexemplar trägt `dieselbe_datei` und
    // keinen Doppelverdacht für dasselbe frühere Dokument.
    const original = bescheid({ id: 'original', erstelltAm: '2026-10-06T09:00:00Z', abdruecke: ['abc'] });
    const kopie = bescheid({ id: 'kopie', erstelltAm: '2026-10-06T10:00:00Z', abdruecke: ['abc'] });
    expect(doppelverdachtJeDokument([original, kopie]).size).toBe(0);

    const datei = fruehereDateien([original, kopie].map((b) => ({
      id: b.id, teilVon: null, sha256: 'abc', erstelltAm: b.erstelltAm, objektId: b.objektId, uebernommen: false,
    })));
    expect([...datei.keys()].sort()).toEqual(['kopie', 'original']);
  });

  it('ein drittes Dokument mit anderer Datei bleibt im Verdacht, die Kopie nicht', () => {
    const original = bescheid({ id: 'original', erstelltAm: '2026-10-06T09:00:00Z', abdruecke: ['abc'] });
    const scan = bescheid({ id: 'scan', erstelltAm: '2026-10-06T09:30:00Z', abdruecke: ['def'] });
    const kopie = bescheid({ id: 'kopie', erstelltAm: '2026-10-06T10:00:00Z', abdruecke: ['abc'] });
    const verdacht = doppelverdachtJeDokument([original, scan, kopie]);
    expect(verdacht.get('kopie')?.fruehere.map((t) => t.belegId)).toEqual(['scan']);
    expect(verdacht.get('original')?.fruehere.map((t) => t.belegId)).toEqual(['scan']);
    expect(verdacht.get('scan')?.fruehere.map((t) => t.belegId)).toEqual(['original', 'kopie']);
  });

  it('der Lauf vom 2026-10-06: Zweitexemplar des Bescheids 2025 neben 2024 und 2025', () => {
    const b2024 = bescheid({
      id: '2024', rechnungsdatum: '2024-01-10', bruttobetragCent: 23_078,
      erstelltAm: '2026-10-06T09:00:00Z', abdruecke: ['s2024'],
    });
    const b2025 = bescheid({ id: '2025', erstelltAm: '2026-10-06T09:01:00Z', abdruecke: ['s2025'] });
    const kopie2024 = { ...b2024, id: '2024-kopie', erstelltAm: '2026-10-06T09:02:00Z' };
    const kopie2025 = { ...b2025, id: '2025-kopie', erstelltAm: '2026-10-06T09:03:00Z' };
    // Kein Doppelverdacht: der falsche Alarm zwischen den Jahren ist weg, und
    // die echten Kopien nennt `dieselbe_datei`.
    expect(doppelverdachtJeDokument([b2024, b2025, kopie2024, kopie2025]).size).toBe(0);
  });
});

describe('Der Bestand am Server', () => {
  it('nur Köpfe mit einem Betrag', () => {
    expect(zaehltFuerDasDoppel({ id: 'a', teil_von: null, bruttobetrag_cent: 0 })).toBe(true);
    expect(zaehltFuerDasDoppel({ id: 'a', teil_von: 'kopf', bruttobetrag_cent: 100 })).toBe(false);
    expect(zaehltFuerDasDoppel({ id: 'a', teil_von: null, bruttobetrag_cent: null })).toBe(false);
  });

  it('die geltende Art geht als Art in das Kennzeichen', () => {
    const k = alsBelegkennzeichen({
      id: 'a', lieferant: 'Stadt', rechnungsnummer: KASSENZEICHEN, rechnungsdatum: '2025-01-08',
      bruttobetrag_cent: 17_982, geltende_art: 'gebuehrenbescheid', dokumentart: 'rechnung',
    });
    expect(k).toEqual({
      id: 'a', lieferant: 'Stadt', rechnungsnummer: KASSENZEICHEN, rechnungsdatum: '2025-01-08',
      bruttobetragCent: 17_982, dokumentart: 'gebuehrenbescheid',
    });
    expect(alsBestandsbeleg({ id: 'a', objekt_id: 'h', erstellt_am: '2026-10-06T00:00:00Z' }, ['x']))
      .toMatchObject({ id: 'a', objektId: 'h', erstelltAm: '2026-10-06T00:00:00Z', abdruecke: ['x'] });
  });
});

describe('Der Fragebogen', () => {
  it('fragt das Kassenzeichen mit Fundstelle ab', () => {
    expect(schema.schema.required).toEqual(expect.arrayContaining(['kassenzeichen', 'kassenzeichen_fundstelle']));
    expect(FELDTABELLEN.rechnung.kopf.map((f) => f.schluessel)).toContain('kassenzeichen');
  });

  it('sagt bei der Rechnungsnummer, dass das Kassenzeichen nicht dorthin gehört', () => {
    const beschreibung = schema.schema.properties.rechnungsnummer.description;
    expect(beschreibung).toContain('Kassenzeichen NICHT hierher');
    expect(beschreibung).not.toContain('Bei einem Gebuehrenbescheid das Kassenzeichen.');
  });
});
