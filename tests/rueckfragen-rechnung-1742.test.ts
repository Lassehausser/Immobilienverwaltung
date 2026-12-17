// Gezielte Rueckfragen an einem Kostendokument (ADR 0522, ADR 0523, Issue #1742).
//
// Die Faelle sind die Arten aus dem Testlauf vom 2026-11-10 mit genau einem
// Grund (Kostenart, Seiten fehlen, Lieferant, Rechnungsdatum, Betrag einer
// Position, Doppelverdacht), dazu die Grenze von drei, die Gegenprobe der
// Betraege und die Umlegbarkeit, die mitzaehlt. Rein: die Regel steht in
// lib/rueckfragen.ts, die Eingabe baut hier der Test so, wie
// lib/server/rechnungsrueckfragen.ts sie aus Lesung und Bestand baut.

import { describe, expect, it } from 'vitest';
import {
  antwortmangel, hausklaerungRechnung, rueckfragenZurRechnung, standAus, type Hausklaerung, type RechnungsrueckfragenEingabe,
} from '../lib/rueckfragen.ts';
import { deuteUmlagevereinbarung } from '../lib/umlagevereinbarung.ts';
import type { Vertragsmietverhaeltnis } from '../lib/vertragsklausel.ts';
import type { Hinweisantworten } from '../lib/beleg/hinweisantworten.ts';
import { readFileSync } from 'node:fs';
import { traegtRueckfrageantwort } from '../lib/server/rechnungsrueckfragen.ts';
import { feldAusSchluessel, istKostendokument, schnellePruefung } from '../lib/server/rueckfragen.ts';
import { nachRueckfrage } from '../lib/server/rechnung-ohne-karte.ts';
import type { Belegvorbelegung, PositionEntwurf, Rueckfrage, VorbelegteZeile } from '../lib/vertrag.ts';

const AM = '2026-11-17T10:00:00.000Z';
const OHNE_HAUS: Hausklaerung = { frage: null, folgefrage: null, objekt: undefined, ist_weg: undefined, nicht_fragbar: null };

type Zeile = Partial<PositionEntwurf> & { zeile?: Partial<VorbelegteZeile> };

/** Eine Vorbelegung wie aus `vorbelegungFuer`: Objekt `o`, je Position eine Zeile vom Blatt. */
function vorbelegung(zeilen: Zeile[], kopf: Partial<Belegvorbelegung['entwurf']> = {}): Pick<Belegvorbelegung, 'entwurf' | 'zeilen'> {
  return {
    entwurf: {
      objekt_id: 'o', lieferant: 'Gartenbau Muster', rechnungsnummer: 'R-1', rechnungsdatum: '2026-04-30', zahlungsdatum: null,
      bezahlt_im_jahr: null, bruttobetrag_cent: zeilen.reduce((s, z) => s + (z.betrag_cent ?? 10000), 0), nettobetrag_cent: null,
      notiz: null,
      positionen: zeilen.map((z) => {
        const p: Partial<PositionEntwurf> & { zeile?: unknown } = { ...z };
        delete p.zeile;
        return {
          kostenart_code: 'gartenpflege', betrag_cent: 10000, leistungszeitraum_von: '2026-04-01', leistungszeitraum_bis: '2026-04-30',
          umlageschluessel: null, einheit_id: null, betraege_je_einheit: [], ...p,
        };
      }),
      ...kopf,
    },
    zeilen: zeilen.map((z) => ({
      wortlaut: 'Rasen mähen', fundstelle: null, warum: null, kandidaten: [], betrag_aus: zeilen.length === 1 ? 'rechnungsbetrag' : 'zeile',
      ...z.zeile,
    } as VorbelegteZeile)),
  };
}

function eingabe(e: Partial<RechnungsrueckfragenEingabe> & Pick<RechnungsrueckfragenEingabe, 'gruende'>): RechnungsrueckfragenEingabe {
  return { vorbelegung: vorbelegung([{}]), haus: OHNE_HAUS, antworten: {}, ...e };
}

/** Eine Antwort am Kopf, wie `beantworteRueckfrage` sie speichert. */
function antwort(f: Rueckfrage, a: string, wert: string | null = null): Hinweisantworten {
  return { [f.schluessel]: wert === null ? { antwort: a, am: AM } : { antwort: a, am: AM, wert } };
}

const WARUM = 'Die Zeile nennt keine eindeutige Kostenart.';

describe('Kostenart allein (8 von 17 im Lauf vom 2026-11-10)', () => {
  const v = vorbelegung([
    { zeile: { warum: WARUM, wortlaut: 'Rasen mähen' } },
    { zeile: { warum: WARUM, wortlaut: 'Hecke schneiden' } },
    { zeile: { warum: WARUM, wortlaut: 'Laub' } },
  ]);
  const gruende = ['position.1.kostenart', 'position.2.kostenart', 'position.3.kostenart'];

  it('drei Positionen mit derselben offenen Kostenart sind ein Punkt (Lasse 1)', () => {
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v }));
    expect(stand.weg).toBe('fragen');
    expect(stand.rueckfragen).toHaveLength(1);
    const f = stand.rueckfragen[0];
    expect(f).toMatchObject({ art: 'rueckfrage_kostenart', positionen: [1, 2, 3], gelesen: 'gartenpflege', antworten: ['stimmt', 'anders'] });
    expect(f.satz).toBe('Wir haben als Kostenart „Gartenpflege“ gelesen für 3 Positionen, aber nicht sicher. Stimmt das?');
    expect(f.begruendung).toBe(WARUM);
    expect(stand.offene_punkte?.map((p) => p.name)).toEqual(['Position 1']);
  });

  it('„stimmt“ gilt für alle drei, danach wird übernommen', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v })).stand.rueckfragen[0];
    const r = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v, antworten: antwort(f, 'stimmt') }));
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.entwurf?.positionen.map((p) => p.kostenart_code)).toEqual(['gartenpflege', 'gartenpflege', 'gartenpflege']);
  });

  it('„anders“ setzt die gewählte Kostenart an allen Positionen der Gruppe', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v })).stand.rueckfragen[0];
    const r = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v, antworten: antwort(f, 'anders', 'allgemeinstrom') }));
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.entwurf?.positionen.map((p) => p.kostenart_code)).toEqual(['allgemeinstrom', 'allgemeinstrom', 'allgemeinstrom']);
  });

  it('eine Kostenart, die nie umlagefähig ist, bekommt ihren Standardschlüssel (ADR 0495, Punkt 1)', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v })).stand.rueckfragen[0];
    const r = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v, antworten: antwort(f, 'anders', 'instandhaltung') }));
    expect(r.entwurf?.positionen.every((p) => p.umlageschluessel === 'nicht_umlagefaehig')).toBe(true);
  });

  it('ohne jeden Vorschlag ist jede Position ein eigener Punkt; vier führen auf die Maske', () => {
    const ohne = vorbelegung([1, 2, 3, 4].map(() => ({ kostenart_code: null, zeile: { warum: WARUM } })));
    const { stand } = rueckfragenZurRechnung(eingabe({
      gruende: [1, 2, 3, 4].map((n) => `position.${n}.kostenart`), vorbelegung: ohne,
    }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.felder).toEqual(['position.1.kostenart', 'position.2.kostenart', 'position.3.kostenart', 'position.4.kostenart']);
    expect(stand.sperrend).toEqual(stand.felder);
    expect(stand.gruende).toEqual(['Im Dokument sind 4 Angaben zu prüfen.']);
  });

  it('dieselben Kandidaten ohne Vorschlag sind ein Punkt, mit den Kandidaten als Auswahl', () => {
    const zwei = vorbelegung([1, 2].map(() => ({ kostenart_code: null, zeile: { kandidaten: ['hauswart', 'gartenpflege'] } })));
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.kostenart', 'position.2.kostenart'], vorbelegung: zwei }));
    expect(stand.rueckfragen).toHaveLength(1);
    expect(stand.rueckfragen[0]).toMatchObject({ gelesen: null, antworten: ['anders'], kandidaten: ['gartenpflege', 'hauswart'], positionen: [1, 2] });
  });

  it('eine Antwort mit einer Kostenart, die der Katalog nicht kennt, sagt der Server ab', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v })).stand.rueckfragen[0];
    expect(antwortmangel(f, 'anders', 'gibt_es_nicht')).toBe('Wählen Sie eine Kostenart aus der Liste.');
    expect(antwortmangel(f, 'anders', 'hauswart')).toBeNull();
    expect(antwortmangel(f, 'stimmt', 'hauswart')).toBe('Zu „stimmt“ gehört keine Angabe.');
  });
});

describe('Die Umlegbarkeit zählt mit (Lasse 4)', () => {
  it('eine gewählte Kostenart mit Rückfrage bringt die Frage zur Umlegbarkeit; „nicht umlagefähig“ setzt den Schlüssel', () => {
    const v = vorbelegung([{ zeile: { warum: WARUM } }]);
    const g = ['position.1.kostenart'];
    const k = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: v })).stand.rueckfragen[0];
    const nachK = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: v, antworten: antwort(k, 'anders', 'hauswart') }));
    expect(nachK.stand.weg).toBe('fragen');
    const u = nachK.stand.rueckfragen.find((f) => f.art === 'rueckfrage_umlegbar')!;
    expect(u).toMatchObject({ satz: 'Darf die Rechnung auf den Mieter umgelegt werden?', antworten: ['umlagefaehig', 'nicht_umlagefaehig'], positionen: [1] });
    const danach = rueckfragenZurRechnung(eingabe({
      gruende: g, vorbelegung: v, antworten: { ...antwort(k, 'anders', 'hauswart'), ...antwort(u, 'nicht_umlagefaehig') },
    }));
    expect(danach.stand.weg).toBe('ohne_pruefseite');
    expect(danach.entwurf?.positionen[0]).toMatchObject({
      kostenart_code: 'hauswart', klaerung_antwort: 'nicht_umlagefaehig', umlageschluessel: 'nicht_umlagefaehig',
    });
  });

  it('mit drei weiteren Punkten sind es vier, und die Maske kommt', () => {
    const v = vorbelegung([{ kostenart_code: 'hauswart' }]);
    const drei = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.kostenart', 'lieferant', 'rechnungsdatum'], vorbelegung: v }));
    expect(drei.stand.weg).toBe('fragen');
    expect(drei.stand.rueckfragen.map((f) => f.art)).toEqual(['rueckfrage_wert', 'rueckfrage_wert', 'rueckfrage_umlegbar']);
    const vier = rueckfragenZurRechnung(eingabe({
      gruende: ['position.1.kostenart', 'lieferant', 'rechnungsdatum', 'position.1.zeitraum'], vorbelegung: v,
    }));
    expect(vier.stand.weg).toBe('pruefseite');
  });

  it('eine selbst gewählte Heizungswartung fragt nicht (ADR 0495, Punkt 5)', () => {
    const v = vorbelegung([{ kostenart_code: null, zeile: { warum: WARUM } }]);
    const g = ['position.1.kostenart'];
    const k = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: v })).stand.rueckfragen[0];
    const r = rueckfragenZurRechnung(eingabe({
      gruende: g, vorbelegung: v, erlassen: ['heizung_wartung'], antworten: antwort(k, 'anders', 'heizung_wartung'),
    }));
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.entwurf?.positionen[0].klaerung_antwort).toBe('umlagefaehig');
  });

  it('eine Rückfrage, die die Vorbelegung schon mit „nicht umlagefähig“ beantwortet hat, bleibt bei der Maske', () => {
    const v = vorbelegung([{ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' }]);
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.kostenart'], vorbelegung: v }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.gruende).toEqual(['Position 1 ist als nicht umlagefähig vorbelegt.']);
  });
});

describe('Die Vertragsfrage zählt mit (Lasse 4)', () => {
  const mv = (id: string, liste: string[]): Vertragsmietverhaeltnis => {
    const d = deuteUmlagevereinbarung(liste.map((text) => ({ text })));
    return {
      id, einheit_id: `e-${id}`, einheit: `Wohnung ${id}`, beginn: '2020-01-01', ende: null, art: d.art, beleg_id: null,
      zeilen: d.kostenarten.map((k) => ({ code: k.code, quelle: 'vertrag' as const, umlegen: true, wortlaut: k.wortlaut })),
    };
  };

  it('nach „umlagefähig“ kommt sie, und ihre Antwort setzt den Ausgang', () => {
    const v = vorbelegung([{ kostenart_code: 'rohrreinigung' }]);
    const bestand = [mv('a', ['Grundsteuer', 'Rohrreinigung']), mv('b', [])];
    const g = ['position.1.kostenart'];
    const u = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: v, vertragsbestand: bestand })).stand.rueckfragen[0];
    expect(u.art).toBe('rueckfrage_umlegbar');
    const nachU = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: v, vertragsbestand: bestand, antworten: antwort(u, 'umlagefaehig') }));
    const f = nachU.stand.rueckfragen.find((x) => x.art === 'rueckfrage_vertrag')!;
    expect(f).toMatchObject({ antworten: ['umlegen', 'nicht_umlegen'], positionen: [1] });
    expect(nachU.stand.weg).toBe('fragen');
    const r = rueckfragenZurRechnung(eingabe({
      gruende: g, vorbelegung: v, vertragsbestand: bestand, antworten: { ...antwort(u, 'umlagefaehig'), ...antwort(f, 'nicht_umlegen') },
    }));
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.entwurf?.positionen[0].umlageschluessel).toBe('nicht_umlagefaehig');
  });
});

describe('Seiten fehlen (3 von 17; ADR 0523)', () => {
  const seiten = { schluessel: 'seiten|fehlen:2', text: 'Laut den Seitenzahlen fehlt Seite 2.' };

  it('eine Frage mit „nachreichen“ und „so übernehmen“', () => {
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['seiten_fehlen'], seiten }));
    expect(stand.weg).toBe('fragen');
    expect(stand.rueckfragen[0]).toMatchObject({
      art: 'rueckfrage_seiten', feld: 'seiten', antworten: ['nachreichen', 'so_uebernehmen'], schluessel: 'rueckfrage_seiten|seiten/fehlen:2',
      satz: 'Dem Dokument fehlt eine Seite. Reichen Sie sie nach, oder übernehmen Sie das Dokument so?',
      begruendung: 'Laut den Seitenzahlen fehlt Seite 2.',
    });
  });

  it('„nachreichen“ ist beantwortet und hält an: nichts wird übernommen', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['seiten_fehlen'], seiten })).stand.rueckfragen[0];
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['seiten_fehlen'], seiten, antworten: antwort(f, 'nachreichen') }));
    expect(stand.weg).toBe('fragen');
    expect(stand.offen).toBe(1);
    expect(stand.rueckfragen[0]).toMatchObject({ haelt: true, antwort: { antwort: 'nachreichen' } });
  });

  it('nach „so übernehmen“ ist die Lücke weggeklickt, und es hält nichts mehr an', () => {
    // So sieht es der Server danach: kein Hinweis, kein Grund.
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: [], seiten: null }));
    expect(stand.weg).toBe('ohne_pruefseite');
  });

  it('eine gespeicherte Antwort „so übernehmen“ gilt nicht als nachreichen', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['seiten_fehlen'], seiten })).stand.rueckfragen[0];
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['seiten_fehlen'], seiten, antworten: antwort(f, 'so_uebernehmen') }));
    expect(stand.rueckfragen[0].antwort).toBeNull();
  });
});

describe('Lieferant und Rechnungsdatum (3 von 17)', () => {
  it('Lieferant unter der Schwelle: „stimmt“ übernimmt den gelesenen', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['lieferant'] })).stand.rueckfragen[0];
    expect(f).toMatchObject({ art: 'rueckfrage_wert', feld: 'lieferant', gelesen: 'Gartenbau Muster', form: 'text' });
    expect(f.satz).toBe('Wir haben als Absender „Gartenbau Muster“ gelesen, aber nicht sicher. Stimmt das?');
    const r = rueckfragenZurRechnung(eingabe({ gruende: ['lieferant'], antworten: antwort(f, 'stimmt') }));
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.entwurf?.lieferant).toBe('Gartenbau Muster');
  });

  it('„anders“ setzt den genannten Lieferanten', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['lieferant'] })).stand.rueckfragen[0];
    expect(rueckfragenZurRechnung(eingabe({ gruende: ['lieferant'], antworten: antwort(f, 'anders', 'Gartenbau Muster GmbH') })).entwurf?.lieferant)
      .toBe('Gartenbau Muster GmbH');
  });

  it('das Rechnungsdatum: „anders“ mit einem Datum', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['rechnungsdatum'] })).stand.rueckfragen[0];
    expect(f).toMatchObject({ feld: 'rechnungsdatum', form: 'datum', gelesen: '2026-04-30' });
    expect(antwortmangel(f, 'anders', '30.04.2026')).toBe('Tragen Sie ein Datum ein, etwa 01.03.2024.');
    const r = rueckfragenZurRechnung(eingabe({ gruende: ['rechnungsdatum'], antworten: antwort(f, 'anders', '2026-05-02') }));
    expect(r.entwurf?.rechnungsdatum).toBe('2026-05-02');
  });

  it('derselbe Zeitraum an zwei Positionen ist ein Punkt', () => {
    const v = vorbelegung([{}, {}]);
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.zeitraum', 'position.2.zeitraum'], vorbelegung: v }));
    expect(stand.rueckfragen).toHaveLength(1);
    expect(stand.rueckfragen[0]).toMatchObject({ form: 'zeitraum', positionen: [1, 2], gelesen: '2026-04-01/2026-04-30' });
  });
});

describe('Betrag einer Position und die Gegenprobe (1 von 17)', () => {
  const v = vorbelegung([{ betrag_cent: 10000 }, { betrag_cent: 20000 }], { bruttobetrag_cent: 30000 });

  it('„stimmt“: die Positionen ergeben den Rechnungsbetrag, übernommen wird', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['position.2.betrag'], vorbelegung: v })).stand.rueckfragen[0];
    expect(f).toMatchObject({ feld: 'position.2.betrag', form: 'cent', gelesen: '20000', positionen: [2] });
    expect(rueckfragenZurRechnung(eingabe({ gruende: ['position.2.betrag'], vorbelegung: v, antworten: antwort(f, 'stimmt') })).stand.weg)
      .toBe('ohne_pruefseite');
  });

  it('ein anderer Betrag, und die Summe geht nicht mehr auf: die Maske', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['position.2.betrag'], vorbelegung: v })).stand.rueckfragen[0];
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['position.2.betrag'], vorbelegung: v, antworten: antwort(f, 'anders', '25000') }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.gruende).toEqual(['Die Positionen ergeben zusammen nicht den Rechnungsbetrag.']);
  });

  it('ergeben die Zeilen den unsicheren Rechnungsbetrag, wird nur nach ihm gefragt', () => {
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['bruttobetrag', 'position.1.betrag', 'position.2.betrag'], vorbelegung: v }));
    expect(stand.rueckfragen.map((f) => f.feld)).toEqual(['bruttobetrag']);
  });

  it('eine einzige Position mit dem Rechnungsbetrag: ein Punkt, die Antwort gilt für beide', () => {
    const eine = vorbelegung([{ betrag_cent: 12345 }], { bruttobetrag_cent: 12345 });
    const g = ['bruttobetrag', 'position.1.betrag'];
    const f = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: eine })).stand.rueckfragen;
    expect(f.map((x) => x.feld)).toEqual(['bruttobetrag']);
    const r = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: eine, antworten: antwort(f[0], 'anders', '12354') }));
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.entwurf?.bruttobetrag_cent).toBe(12354);
    expect(r.entwurf?.positionen[0].betrag_cent).toBe(12354);
  });

  it('ein gerechneter Betrag ist keine Frage', () => {
    const netto = vorbelegung([{ zeile: { betrag_aus: 'netto_auf_rechnungsbetrag' } }, { zeile: { betrag_aus: 'netto_auf_rechnungsbetrag' } }]);
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.betrag'], vorbelegung: netto }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.gruende).toEqual(['Position 1: der Betrag ist gerechnet, nicht gelesen.']);
  });
});

describe('Doppelverdacht (1 von 17)', () => {
  const doppel = [{ beleg_id: 'b-alt', lieferant: 'Gartenbau Muster', rechnungsdatum: '2026-04-30', bruttobetrag_cent: 10000 }];

  it('„Ist es dasselbe Dokument?“; „nein“ übernimmt', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['doppelverdacht'], doppel })).stand.rueckfragen[0];
    expect(f).toMatchObject({ art: 'rueckfrage_doppelverdacht', antworten: ['ja', 'nein'], dokument_id: 'b-alt' });
    expect(f.satz).toBe('Ein anderes Dokument sieht aus wie dieses (Gartenbau Muster vom 30.04.2026 über 100,00 €). Ist es dasselbe Dokument?');
    expect(rueckfragenZurRechnung(eingabe({ gruende: ['doppelverdacht'], doppel, antworten: antwort(f, 'nein') })).stand.weg).toBe('ohne_pruefseite');
  });

  it('„ja“ heißt dasselbe Dokument: nicht übernehmen, die Maske', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['doppelverdacht'], doppel })).stand.rueckfragen[0];
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['doppelverdacht'], doppel, antworten: antwort(f, 'ja') }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.gruende).toEqual(['Nach Ihrer Antwort liegt dieses Dokument schon vor. Entfernen Sie die Kopie, oder ändern Sie Ihre Antwort.']);
  });

  it('dieselbe Datei im Konto fragt wie beim Vertrag', () => {
    const datei = {
      grund: 'hochgeladen' as const, beleg_id: 'b-kopie', name: null, original_dateiname: 'scan.pdf',
      hochgeladen_am: '2026-11-10T09:00:00Z', objekt_name: null,
    };
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['dieselbe_datei'], dieselbeDatei: datei }));
    expect(stand.rueckfragen[0]).toMatchObject({ art: 'rueckfrage_doppel', dokument_id: 'b-kopie' });
  });
});

describe('Was keine Frage ist', () => {
  it.each([
    ['summe.gesamt', 'Die Summen der Abschnitte auf dem Dokument gehen nicht auf.'],
    ['positionen', 'Auf dem Dokument ist keine Position gelesen.'],
    ['dokumentart', 'Ob das Dokument Kosten trägt, war nicht sicher zu erkennen.'],
    ['ein_neuer_grund', 'Dieses Dokument braucht eine Durchsicht.'],
  ])('%s führt auf die Maske, auch als einziger Grund', (grund, satz) => {
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: [grund] }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.gruende).toEqual([satz]);
    expect(stand.felder).toEqual([grund]);
  });

  it('keine Vorbelegung (eine Messdienstabrechnung, 1 von 17): die Maske', () => {
    const { stand, entwurf } = rueckfragenZurRechnung(eingabe({ gruende: ['keine_vorbelegung'], vorbelegung: null }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.gruende).toEqual(['Das Dokument ließ sich nicht vorbelegen.']);
    expect(entwurf).toBeNull();
  });

  it('eine Frage neben einem Grund, der keine ist: die Maske, mit beiden Feldern', () => {
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['lieferant', 'summe.umlegbar'] }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.felder).toEqual(['lieferant', 'summe.umlegbar']);
    expect(stand.sperrend).toEqual(['lieferant']);
  });
});

describe('Das Objekt eines Kostendokuments', () => {
  const haeuser = [{ objekt_id: 'o1', name: 'Hauptstr. 5' }, { objekt_id: 'o2', name: 'Lindenweg 2' }];
  const erkennung = {
    antwort: 'nicht_sicher' as const, kandidat: 'o1', kandidaten: ['o1'], satz: 'Straße bis auf einen Buchstaben gleich.',
    abweichungen: [], bestaetigt: [], berichtigen: false, sonst: 'anderes_waehlen' as const,
  };

  it('mit Kandidat: „Gehört das Dokument zum Objekt …?“, der Kandidat vorn', () => {
    const haus = hausklaerungRechnung(erkennung, 'Hauptstr. 5, 70619 Stuttgart', haeuser, {});
    expect(haus.frage).toMatchObject({ art: 'rueckfrage_haus', antworten: ['dieses', 'keines'], satz: 'Gehört das Dokument zum Objekt „Hauptstr. 5“?' });
    expect(haus.frage?.auswahl.map((o) => o.objekt_id)).toEqual(['o1', 'o2']);
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['objekt'], haus }));
    expect(stand.weg).toBe('fragen');
  });

  it('die Antwort setzt das Objekt in die Vorbelegung', () => {
    const f = hausklaerungRechnung(erkennung, 'Hauptstr. 5', haeuser, {}).frage!;
    const haus = hausklaerungRechnung(erkennung, 'Hauptstr. 5', haeuser, antwort(f, 'dieses', 'o2'));
    expect(haus.objekt).toBe('o2');
    const r = rueckfragenZurRechnung(eingabe({ gruende: ['objekt'], haus, vorbelegung: vorbelegung([{}], { objekt_id: null }) }));
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.entwurf?.objekt_id).toBe('o2');
  });

  it('„keines“ und ein Dokument ohne Kandidaten führen auf die Maske', () => {
    const f = hausklaerungRechnung(erkennung, 'Hauptstr. 5', haeuser, {}).frage!;
    const keines = hausklaerungRechnung(erkennung, 'Hauptstr. 5', haeuser, antwort(f, 'keines'));
    expect(rueckfragenZurRechnung(eingabe({ gruende: ['objekt'], haus: keines })).stand.gruende)
      .toEqual(['Das Dokument gehört nach Ihrer Antwort zu keinem Ihrer Objekte.']);
    const ohne = hausklaerungRechnung({ ...erkennung, kandidat: null, kandidaten: [] }, 'Irgendwo 1', haeuser, {});
    expect(ohne.frage).toBeNull();
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['objekt'], haus: ohne }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.sperrend).toEqual(['objekt']);
  });
});

describe('Am Rand', () => {
  it('die Grenze: drei Punkte sind Fragen, vier die Maske', () => {
    const v = vorbelegung([{}, {}]);
    expect(rueckfragenZurRechnung(eingabe({ gruende: ['lieferant', 'rechnungsdatum', 'position.1.zeitraum'], vorbelegung: v })).stand.weg)
      .toBe('fragen');
    const { stand } = rueckfragenZurRechnung(eingabe({
      gruende: ['lieferant', 'rechnungsdatum', 'position.1.zeitraum', 'position.2.kostenart'],
      vorbelegung: vorbelegung([{}, { zeile: { warum: WARUM } }]),
    }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.felder).toEqual(['lieferant', 'rechnungsdatum', 'position.1.zeitraum', 'position.2.kostenart']);
  });

  it('ohne Grund ist nichts offen', () => {
    expect(rueckfragenZurRechnung(eingabe({ gruende: [] })).stand.weg).toBe('ohne_pruefseite');
  });

  it('eine anhaltende Antwort zählt als offen (standAus)', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['seiten_fehlen'], seiten: { schluessel: 'seiten|x', text: 'Seite 2 fehlt.' } })).stand.rueckfragen[0];
    expect(standAus([{ ...f, antwort: { antwort: 'nachreichen', wert: null, am: AM }, haelt: true }], []).offen).toBe(1);
  });

  it('nur eine Antwort auf eine Rückfrage am Kopf lohnt die Rechnung beim Übernehmen', () => {
    expect(traegtRueckfrageantwort({})).toBe(false);
    expect(traegtRueckfrageantwort({ 'seiten|fehlen:2': { antwort: 'weggeklickt', am: AM } })).toBe(false);
    expect(traegtRueckfrageantwort({ 'rueckfrage_kostenart|-||1': { antwort: 'anders', am: AM, wert: 'hauswart' } })).toBe(true);
  });

  it('Kostendokument heißt jede Art, die Kosten trägt oder offen ist', () => {
    expect(['rechnung', 'gebuehrenbescheid', 'versicherungsbeitrag', 'hausgeldabrechnung', 'messdienstabrechnung', null].every(istKostendokument)).toBe(true);
    expect(['mietanpassung', 'angebot', 'kontoauszug'].some(istKostendokument)).toBe(false);
  });

  it('ins Protokoll geht nur, woran die Frage hängt', () => {
    expect(feldAusSchluessel('rueckfrage_kostenart|hauswart||1,2')).toBe('kostenart');
    expect(feldAusSchluessel('rueckfrage_seiten|seiten/fehlen:2')).toBe('seiten');
    expect(feldAusSchluessel('rueckfrage_wert|lieferant|Muster')).toBe('lieferant');
    expect(feldAusSchluessel('rueckfrage_wert|position.2.betrag|20000')).toBe('position.2.betrag');
  });
});

// --- Die Befunde der Durchsicht vom 2026-11-17 (ADR 0522 und 0523, Folgen) -----------

describe('Befund 1: der Bezug der Kostenart nennt den Wortlaut der Zeile', () => {
  const gruende = ['position.1.kostenart', 'position.2.kostenart'];
  const v = (zweite: string) => vorbelegung([
    { zeile: { warum: WARUM, wortlaut: 'Rasen mähen' } }, { zeile: { warum: WARUM, wortlaut: zweite } },
  ]);

  it('der Schlüssel trägt je Position die Zeile in Suchform', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v('Hecke schneiden') })).stand.rueckfragen[0];
    expect(f.schluessel).toBe('rueckfrage_kostenart|gartenpflege||1:rasen mahen,2:hecke schneiden');
  });

  it('wird die Zeile anders gelesen, gilt die alte Antwort nicht mehr', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v('Hecke schneiden') })).stand.rueckfragen[0];
    const neu = rueckfragenZurRechnung(eingabe({ gruende, vorbelegung: v('Dachrinne reinigen'), antworten: antwort(f, 'anders', 'hauswart') }));
    expect(neu.stand.rueckfragen[0].antwort).toBeNull();
    expect(neu.entwurf?.positionen[1].kostenart_code).toBe('gartenpflege');
  });
});

describe('Befund 2: zusammengefasst wird nur ein gleich gelesener Zeitraum', () => {
  it('ungelesene und halb gelesene Zeiträume sind je ein Punkt', () => {
    const v = vorbelegung([
      { leistungszeitraum_von: null, leistungszeitraum_bis: null },
      { leistungszeitraum_von: null, leistungszeitraum_bis: null },
      { leistungszeitraum_von: '2026-04-01', leistungszeitraum_bis: null },
    ]);
    const { stand } = rueckfragenZurRechnung(eingabe({
      gruende: ['position.1.zeitraum', 'position.2.zeitraum', 'position.3.zeitraum'], vorbelegung: v,
    }));
    expect(stand.rueckfragen.map((f) => f.positionen)).toEqual([[1], [2], [3]]);
    expect(stand.rueckfragen.every((f) => f.gelesen === null && f.antworten.join() === 'anders')).toBe(true);
  });

  it('der Schlüssel nennt alle Positionen der Frage', () => {
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.zeitraum', 'position.2.zeitraum'], vorbelegung: vorbelegung([{}, {}]) }));
    expect(stand.rueckfragen[0].schluessel).toBe('rueckfrage_wert|position.1.zeitraum|2026-04-01/2026-04-30|@1,2');
  });

  it('eine Antwort für eine andere Gruppe gilt nicht', () => {
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.zeitraum', 'position.2.zeitraum'], vorbelegung: vorbelegung([{}, {}]) }))
      .stand.rueckfragen[0];
    const nurEine = rueckfragenZurRechnung(eingabe({
      gruende: ['position.1.zeitraum'], vorbelegung: vorbelegung([{}, {}]), antworten: antwort(f, 'stimmt'),
    }));
    expect(nurEine.stand.rueckfragen[0].antwort).toBeNull();
  });
});

describe('Befund 3: ohne rechenbare Gegenprobe keine Frage nach dem Betrag', () => {
  it('ein Betrag fehlt an einer anderen Position: die Maske, keine Frage', () => {
    const v = vorbelegung([{ betrag_cent: 10000 }, { betrag_cent: null }], { bruttobetrag_cent: 30000 });
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.betrag'], vorbelegung: v }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.gruende).toEqual(['Die Beträge lassen sich nicht gegen den Rechnungsbetrag prüfen.']);
    expect(stand.felder).toEqual(['position.1.betrag']);
  });

  it('ein gezahlter Betrag statt des Rechnungsbetrags: die Maske', () => {
    const v = vorbelegung([{ betrag_cent: 9000, zeile: { betrag_aus: 'gezahlt' } }, {}], { bruttobetrag_cent: 19000 });
    expect(rueckfragenZurRechnung(eingabe({ gruende: ['position.1.betrag'], vorbelegung: v })).stand.weg).toBe('pruefseite');
  });

  it('ein gerechneter Nachlass neben der Zeile: die Maske, auch für den Rechnungsbetrag', () => {
    const v = vorbelegung([{ betrag_cent: 10000 }, { betrag_cent: -1000, zeile: { nachlass: { gerechnet: true } } }], { bruttobetrag_cent: 9000 });
    const { stand } = rueckfragenZurRechnung(eingabe({ gruende: ['bruttobetrag'], vorbelegung: v }));
    expect(stand.weg).toBe('pruefseite');
    expect(stand.felder).toEqual(['bruttobetrag']);
  });

  it('ein gelesener Nachlass zählt mit: Frage, und die Probe rechnet ihn ein', () => {
    const v = vorbelegung([{ betrag_cent: 10000 }, { betrag_cent: -1000, zeile: { nachlass: { gerechnet: false } } }], { bruttobetrag_cent: 9000 });
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['position.1.betrag'], vorbelegung: v })).stand.rueckfragen[0];
    expect(f.feld).toBe('position.1.betrag');
    expect(rueckfragenZurRechnung(eingabe({ gruende: ['position.1.betrag'], vorbelegung: v, antworten: antwort(f, 'stimmt') })).stand.weg)
      .toBe('ohne_pruefseite');
  });
});

describe('Befund 4: Gutschriften mit Vorzeichen', () => {
  it('ein negativer Rechnungsbetrag ist gelesen und lässt sich mit Minus beantworten', () => {
    const v = vorbelegung([{ betrag_cent: -5000 }], { bruttobetrag_cent: -5000 });
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['bruttobetrag'], vorbelegung: v })).stand.rueckfragen[0];
    expect(f.gelesen).toBe('-5000');
    expect(f.antworten).toEqual(['stimmt', 'anders']);
    expect(antwortmangel(f, 'anders', '-4500')).toBeNull();
    const r = rueckfragenZurRechnung(eingabe({ gruende: ['bruttobetrag'], vorbelegung: v, antworten: antwort(f, 'anders', '-4500') }));
    expect(r.entwurf?.positionen[0].betrag_cent).toBe(-4500);
  });

  it('der Betrag einer Position darf negativ sein', () => {
    const v = vorbelegung([{ betrag_cent: 10000 }, { betrag_cent: -2000 }], { bruttobetrag_cent: 8000 });
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['position.2.betrag'], vorbelegung: v })).stand.rueckfragen[0];
    expect(f.gelesen).toBe('-2000');
    expect(antwortmangel(f, 'anders', '-2500')).toBeNull();
    expect(antwortmangel(f, 'anders', '-x')).toBe('Tragen Sie einen Betrag in Euro ein, etwa 1.240,00.');
  });
});

describe('Befund 5: „anders: Rohrreinigung“ (ADR 0522, Punkt 5)', () => {
  it('bekommt den Stempel der Vorbelegung und keine Frage zur Umlegbarkeit', () => {
    const v = vorbelegung([{ kostenart_code: null, zeile: { warum: WARUM } }]);
    const g = ['position.1.kostenart'];
    const k = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: v })).stand.rueckfragen[0];
    const r = rueckfragenZurRechnung(eingabe({ gruende: g, vorbelegung: v, antworten: antwort(k, 'anders', 'rohrreinigung') }));
    expect(r.stand.rueckfragen.map((f) => f.art)).toEqual(['rueckfrage_kostenart']);
    expect(r.entwurf?.positionen[0]).toMatchObject({ kostenart_code: 'rohrreinigung', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig' });
  });
});

describe('Befund 6: die Felder gelten je Dokumentart', () => {
  it('der schnelle Weg des Mietvertrags nimmt die Felder eines Kostendokuments nicht an', () => {
    expect(schnellePruefung('rueckfrage_wert|lieferant|Muster', 'stimmt', null)).toBeNull();
    expect(schnellePruefung('rueckfrage_wert|bruttobetrag|5000', 'anders', '-1')).toBeNull();
    expect(schnellePruefung('rueckfrage_wert|position.2.betrag|20000', 'stimmt', null)).toBeNull();
    // Die des Vertrags weiter.
    expect(schnellePruefung('rueckfrage_wert|beginn|2024-03-01', 'stimmt', null)).toMatchObject({ ok: true, feld: 'beginn' });
  });

  it('am Kostendokument bleibt der Name im Protokoll', () => {
    expect(feldAusSchluessel('rueckfrage_wert|rechnungsdatum|2026-04-30')).toBe('rechnungsdatum');
  });
});

describe('Befund 7: Vermerk auf jedem Weg, Satz der Seitenfrage', () => {
  it('nachRueckfrage trägt den Eintrag nur, wenn die Antworten galten', () => {
    expect(nachRueckfrage({ ok: true, beleg_id: 'b', positionen: 1, schon_uebernommen: false, nach_rueckfrage: true }))
      .toEqual({ nach_rueckfrage: true });
    expect(nachRueckfrage({ ok: true, beleg_id: 'b', positionen: 1, schon_uebernommen: false })).toEqual({});
  });

  it.each([
    'lib/server/rechnung-ohne-karte.ts', 'lib/server/rueckfragen.ts', 'lib/server/stapel-zuordnen.ts',
    'app/api/belege/[id]/rechnung-uebernahme/route.ts',
  ])('%s vermerkt eine Übernahme mit nachRueckfrage', (datei) => {
    const quelle = readFileSync(datei, 'utf8');
    const vermerke = quelle.split("'beleg.uebernommen'").slice(1);
    expect(vermerke.length).toBeGreaterThan(0);
    for (const v of vermerke) expect(v.slice(0, 200)).toContain('nachRueckfrage(ergebnis)');
  });

  it('die Seitenfrage hat höchstens zwei Sätze, auch bei langem Hinweis', () => {
    const lang = 'Nach Seite 2 fehlt vermutlich eine Seite: die Paragraphen springen dort von § 4 auf § 6.';
    const f = rueckfragenZurRechnung(eingabe({ gruende: ['seiten_fehlen'], seiten: { schluessel: 'seiten|x', text: lang } })).stand.rueckfragen[0];
    expect(f.satz.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).length).toBeLessThanOrEqual(2);
    expect(f.begruendung).toBe(lang);
  });
});
