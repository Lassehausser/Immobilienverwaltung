// Der Name des Mieters vom Blatt findet die Wohnung. ADR 0324, Issue #685.
//
// Ohne Datenbank: der Vergleich der Namen, die Wahl der Wohnung aus
// Bezeichnung, Name und Einzelblatt, die Vorbelegung einer
// Messdienstabrechnung damit und die Wohnung einer eigenen Abrechnung.
//
// Alle Namen sind erfunden (ADR 0224). Der Fall aus dem Testlauf vom
// 2026-10-06 ist nachgebaut: ein Einzelblatt fuer die Wohnung im
// Dachgeschoss, zwei Mieter mit Nachnamen im Adressfeld, drei Zeilen.

import { describe, expect, it } from 'vitest';
import {
  einzigeVermietete, lageWiderspricht, mietverhaeltnisImZeitraum, nameTrifft, ordneWohnungZu, wohnungUeberNamen,
  type MietverhaeltnisMitMietern,
} from '@/lib/mietername';
import { messdienstvorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import { erkenneEinheitMitNamen, waehleEinheit } from '@/lib/eigene-abrechnung-zusammenfassung';
import { maengel } from '@/lib/server/bestaetigen';
import { paketzeilenAus, pruefeEigeneAbrechnung, pruefeMessdienst, type Paketzeile, type RohMessdienst } from '@/lib/beleg/pruefung';
import type { BestaetigungEingang, Belegvorbelegung } from '@/lib/vertrag';

const ZEITRAUM = { von: '2024-01-01', bis: '2024-12-31' };

function mv(id: string, einheit_id: string, mieter: { vorname: string | null; nachname: string }[], beginn = '2020-01-01', ende: string | null = null): MietverhaeltnisMitMietern {
  return { id, einheit_id, beginn, ende, mieter };
}

describe('Der Name vom Blatt gegen einen Mieter', () => {
  const erika = { vorname: 'Erika', nachname: 'Beispielmann' };

  it('passt mit Vor- und Familienname, gleich in welcher Reihenfolge', () => {
    expect(nameTrifft('Erika Beispielmann', erika)).toBe('voll');
    expect(nameTrifft('Beispielmann, Erika', erika)).toBe('voll');
    expect(nameTrifft({ vorname: 'Erika', nachname: 'Beispielmann' }, erika)).toBe('voll');
    expect(nameTrifft('Frau E. Beispielmann', erika)).toBe('voll');
  });

  it('passt mit dem Familiennamen allein, schwaecher, wenn das Blatt keinen Vornamen nennt', () => {
    expect(nameTrifft('Beispielmann', erika)).toBe('familienname');
    expect(nameTrifft('Familie Beispielmann', erika)).toBe('familienname');
    expect(nameTrifft('Beispielmann', { vorname: null, nachname: 'Beispielmann' })).toBe('familienname');
  });

  it('passt nicht bei gleichem Familiennamen und anderem Vornamen (Durchsicht 2026-10-07)', () => {
    expect(nameTrifft('Herrn Otto Beispielmann', erika)).toBeNull();
    expect(nameTrifft({ vorname: 'Hans', nachname: 'Beispielmann' }, erika)).toBeNull();
    // Kennt der Bestand keinen Vornamen, kann keiner widersprechen.
    expect(nameTrifft('Hans Beispielmann', { vorname: null, nachname: 'Beispielmann' })).toBe('familienname');
  });

  it('nimmt Umlaute ausgeschrieben und ohne Punkte', () => {
    const juergen = { vorname: 'Jürgen', nachname: 'Mühlbeispiel' };
    expect(nameTrifft('Juergen Muehlbeispiel', juergen)).toBe('voll');
    expect(nameTrifft('Jurgen Muhlbeispiel', juergen)).toBe('voll');
  });

  it('erkennt mehrere Personen auf einem Blatt', () => {
    expect(nameTrifft('Otto und Erika Beispielmann', erika)).toBe('voll');
    expect(nameTrifft('Musterfrau / Beispielmann', erika)).toBe('familienname');
  });

  it('nie ueber ein Teilwort', () => {
    expect(nameTrifft('Mai', { vorname: null, nachname: 'Maier' })).toBeNull();
    expect(nameTrifft('Maier', { vorname: null, nachname: 'Mai' })).toBeNull();
    expect(nameTrifft('Meier-Schulz', { vorname: null, nachname: 'Meier' })).toBeNull();
    expect(nameTrifft('Beispielmannshausen', erika)).toBeNull();
  });

  it('nimmt einen Doppelnamen ganz, auch mit Leerzeichen statt Bindestrich', () => {
    expect(nameTrifft('Meier Schulz', { vorname: null, nachname: 'Meier-Schulz' })).toBe('familienname');
  });

  it('passt nicht zu einem anderen Namen', () => {
    expect(nameTrifft('Petra Musterfrau', erika)).toBeNull();
    expect(nameTrifft('', erika)).toBeNull();
    expect(nameTrifft('Nutzer 05', erika)).toBeNull();
  });
});

describe('Welche Wohnung die Namen finden', () => {
  const haus = [
    mv('mv-dg', 'dg', [{ vorname: 'Erika', nachname: 'Beispielmann' }, { vorname: 'Otto', nachname: 'Beispielmann' }]),
    mv('mv-eg', 'eg', [{ vorname: 'Petra', nachname: 'Musterfrau' }]),
  ];

  it('genau ein Treffer: diese Wohnung', () => {
    expect(wohnungUeberNamen(['Beispielmann'], haus, ZEITRAUM)).toEqual({ einheit_id: 'dg', mietverhaeltnisse: ['mv-dg'] });
  });

  it('die Reihenfolge vertauscht: dieselbe Wohnung', () => {
    expect(wohnungUeberNamen(['Musterfrau, Petra'], haus, ZEITRAUM)?.einheit_id).toBe('eg');
  });

  it('der Name passt nicht: keine', () => {
    expect(wohnungUeberNamen(['Unbekannt'], haus, ZEITRAUM)).toBeNull();
    expect(wohnungUeberNamen([], haus, ZEITRAUM)).toBeNull();
  });

  it('zwei Mietverhaeltnisse in zwei Wohnungen mit demselben Namen: keine', () => {
    const zwei = [...haus, mv('mv-og', 'og', [{ vorname: 'Hans', nachname: 'Beispielmann' }])];
    expect(wohnungUeberNamen(['Beispielmann'], zwei, ZEITRAUM)).toBeNull();
  });

  it('derselbe Familienname in zwei Wohnungen, der Vorname entscheidet', () => {
    const zwei = [...haus, mv('mv-og', 'og', [{ vorname: 'Hans', nachname: 'Beispielmann' }])];
    expect(wohnungUeberNamen(['Hans Beispielmann'], zwei, ZEITRAUM)?.einheit_id).toBe('og');
  });

  it('zwei Vertraege desselben Mieters in einer Wohnung finden diese eine', () => {
    const zweimal = [
      mv('alt', 'dg', [{ vorname: 'Erika', nachname: 'Beispielmann' }], '2018-01-01', '2024-03-31'),
      mv('neu', 'dg', [{ vorname: 'Erika', nachname: 'Beispielmann' }], '2024-04-01'),
    ];
    expect(wohnungUeberNamen(['Beispielmann'], zweimal, ZEITRAUM)).toEqual({ einheit_id: 'dg', mietverhaeltnisse: ['alt', 'neu'] });
  });

  it('ordnet nicht zu, wenn nur der Familienname gleich ist und der Vorname ein anderer', () => {
    expect(wohnungUeberNamen(['Hans Beispielmann'], haus, ZEITRAUM)).toBeNull();
  });

  it('nimmt ohne Zeitraum kein beendetes Mietverhaeltnis (Durchsicht 2026-10-07)', () => {
    const ohne = { von: null, bis: null };
    const vormieter = [mv('frueher', 'og', [{ vorname: 'Hans', nachname: 'Altmieter' }], '2010-01-01', '2019-12-31')];
    expect(wohnungUeberNamen(['Altmieter'], vormieter, ohne)).toBeNull();
    expect(wohnungUeberNamen(['Beispielmann'], haus, ohne)?.einheit_id).toBe('dg');
  });

  it('zaehlt nur Mietverhaeltnisse, die im Zeitraum laufen', () => {
    const vormieter = [
      mv('frueher', 'og', [{ vorname: 'Hans', nachname: 'Beispielmann' }], '2010-01-01', '2019-12-31'),
      ...haus,
    ];
    expect(wohnungUeberNamen(['Beispielmann'], vormieter, ZEITRAUM)?.einheit_id).toBe('dg');
  });
});

describe('Bezeichnung, Name und Einzelblatt', () => {
  const sicher = (kandidat: string) => ({ antwort: 'sicher' as const, kandidat });
  const offen = { antwort: 'nicht_sicher' as const, kandidat: 'eg' };

  it('die sichere Bezeichnung gilt, wenn der Name nicht widerspricht', () => {
    expect(ordneWohnungZu(sicher('dg'), null, null)).toEqual({ einheit_id: 'dg', grund: 'bezeichnung' });
    expect(ordneWohnungZu(sicher('dg'), 'dg', 'eg')).toEqual({ einheit_id: 'dg', grund: 'bezeichnung' });
  });

  it('widersprechen sie sich, keine', () => {
    expect(ordneWohnungZu(sicher('dg'), 'eg', null)).toEqual({
      einheit_id: null, grund: null, widerspruch: { bezeichnung: 'dg', name: 'eg' },
    });
  });

  it('sonst der Name, auch gegen eine unsichere Bezeichnung', () => {
    expect(ordneWohnungZu(offen, 'dg', null)).toEqual({ einheit_id: 'dg', grund: 'name' });
  });

  it('der Name nicht gegen eine Lage, die seiner Wohnung eindeutig widerspricht (Durchsicht 2026-10-07)', () => {
    // "EG links", unsicherer Kandidat "EG rechts", der Name passt zum OG.
    const zu = ordneWohnungZu({ antwort: 'nicht_sicher', kandidat: 'eg-re' }, 'og', null,
      (id) => lageWiderspricht('EG links', [{ id: 'og', bezeichnung: '1. OG' }, { id: 'eg-re', bezeichnung: 'EG rechts' }].find((w) => w.id === id)));
    expect(zu).toEqual({ einheit_id: null, grund: null, widerspruch: { bezeichnung: null, name: 'og' } });
    expect(lageWiderspricht('Nutzer 05', { bezeichnung: '1. OG' })).toBe(false);
    expect(lageWiderspricht('5-DG rechts', { bezeichnung: 'DG, rechts' })).toBe(false);
  });

  it('sonst die eine vermietete Wohnung eines Einzelblattes', () => {
    expect(ordneWohnungZu(offen, null, 'dg')).toEqual({ einheit_id: 'dg', grund: 'einzelblatt' });
    expect(ordneWohnungZu(offen, null, null)).toEqual({ einheit_id: null, grund: null, widerspruch: null });
  });

  it('kennt die eine vermietete Wohnung im Zeitraum', () => {
    const wohnungen = [{ id: 'dg' }, { id: 'eg' }];
    expect(einzigeVermietete([mv('a', 'dg', [])], wohnungen, ZEITRAUM)).toBe('dg');
    expect(einzigeVermietete([mv('a', 'dg', []), mv('b', 'eg', [])], wohnungen, ZEITRAUM)).toBeNull();
    // Ein Mietverhaeltnis, das vor dem Zeitraum endete, macht keine Wohnung vermietet.
    expect(einzigeVermietete([mv('a', 'dg', []), mv('b', 'eg', [], '2010-01-01', '2015-12-31')], wohnungen, ZEITRAUM)).toBe('dg');
  });
});

// --- Die Vorbelegung der Messdienstabrechnung --------------------------------

const WOHNUNGEN = [
  { id: 'dg', bezeichnung: 'DG, rechts', etage: null },
  { id: 'eg', bezeichnung: 'EG links', etage: null },
];

function kopf(): Belegkopf {
  return {
    objekt_id: 'haus', lieferant: 'Messdienst GmbH', rechnungsnummer: null, rechnungsdatum: '2025-04-01',
    zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
  };
}

function zeile(einheit: string, kostenart: string, betragCent: number, nutzer?: string): Paketzeile {
  return { einheit, ...(nutzer === undefined ? {} : { nutzer }), kostenart, betragCent, nutzungVon: null, nutzungBis: null, fundstelle: null };
}

const verteilmaengel = (v: Belegvorbelegung) => maengel(v.entwurf as unknown as BestaetigungEingang);

describe('Die Vorbelegung einer Messdienstabrechnung mit dem Namen (ADR 0324)', () => {
  const mieter = [
    mv('mv-dg', 'dg', [{ vorname: 'Erika', nachname: 'Beispielmann' }, { vorname: 'Otto', nachname: 'Beispielmann' }]),
    mv('mv-eg', 'eg', [{ vorname: 'Petra', nachname: 'Musterfrau' }]),
  ];

  // Das Blatt aus dem Lauf, nachgebaut: die Bezeichnung passt auf keine
  // Wohnung, die Namen im Adressfeld schon.
  const blatt = [zeile('Nutzer 05', 'Heizung', 186_404), zeile('Nutzer 05', 'Warmwasser', 61_206), zeile('Nutzer 05', 'Kaltwasser', 32_753)];

  it('ordnet ein Einzelblatt ueber die Namen im Adressfeld zu, auch wenn die Bezeichnung nicht passt', () => {
    const v = messdienstvorbelegungAus(blatt, kopf(), ZEITRAUM, WOHNUNGEN, {
      mietverhaeltnisse: mieter, einzelblatt: true, nutzer: [{ vorname: null, nachname: 'Beispielmann' }],
    })!;
    // Die Bezeichnung geht mit, weil sie die Nummer des Messdienstes traegt
    // (ADR 0340, Punkt 2).
    expect(v.entwurf.positionen.map((p) => p.betraege_je_einheit)).toEqual([
      [{ einheit_id: 'dg', betrag_cent: 186_404, nutzung_von: null, nutzung_bis: null, bezeichnung: 'Nutzer 05' }],
      [{ einheit_id: 'dg', betrag_cent: 61_206, nutzung_von: null, nutzung_bis: null, bezeichnung: 'Nutzer 05' }],
      [{ einheit_id: 'dg', betrag_cent: 32_753, nutzung_von: null, nutzung_bis: null, bezeichnung: 'Nutzer 05' }],
    ]);
    expect(v.zeilen.every((z) => z.offen?.length === 0)).toBe(true);
    // Der Grund kommt mit, fuer die Messung, und ohne den Namen.
    expect(v.zeilen[0].zugeordnet).toEqual([{ bezeichnung: 'Nutzer 05', einheit_id: 'dg', grund: 'name' }]);
    expect(JSON.stringify(v)).not.toContain('Beispielmann');
    expect(verteilmaengel(v)).toEqual([]);
  });

  it('ordnet eine Zeile eines Pakets ueber ihren eigenen Namen zu', () => {
    const v = messdienstvorbelegungAus([
      zeile('Nutzer 04', 'Heizung', 40_000, 'Musterfrau'), zeile('Nutzer 05', 'Heizung', 30_000, 'Beispielmann'),
    ], kopf(), ZEITRAUM, WOHNUNGEN, { mietverhaeltnisse: mieter, einzelblatt: false, nutzer: [] })!;
    expect(v.entwurf.positionen[0].betraege_je_einheit.map((b) => [b.einheit_id, b.betrag_cent])).toEqual([
      ['eg', 40_000], ['dg', 30_000],
    ]);
  });

  it('laesst die Zeile offen, wenn der Name nicht passt', () => {
    const v = messdienstvorbelegungAus([zeile('Nutzer 05', 'Heizung', 30_000, 'Unbekannt')], kopf(), ZEITRAUM, WOHNUNGEN, {
      mietverhaeltnisse: mieter, einzelblatt: false, nutzer: [],
    })!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([]);
    expect(v.zeilen[0].offen).toHaveLength(1);
  });

  it('laesst die Zeile offen, wenn zwei Mietverhaeltnisse in zwei Wohnungen denselben Namen tragen', () => {
    const gleich = [...mieter, mv('mv-eg2', 'eg', [{ vorname: 'Hans', nachname: 'Beispielmann' }])];
    const v = messdienstvorbelegungAus([zeile('Nutzer 05', 'Heizung', 30_000, 'Beispielmann')], kopf(), ZEITRAUM, WOHNUNGEN, {
      mietverhaeltnisse: gleich, einzelblatt: false, nutzer: [],
    })!;
    expect(v.zeilen[0].offen).toHaveLength(1);
  });

  it('laesst die Zeile offen, wenn Bezeichnung und Name auf verschiedene Wohnungen zeigen, und sagt es ohne Namen', () => {
    const v = messdienstvorbelegungAus([zeile('EG links', 'Heizung', 30_000, 'Beispielmann')], kopf(), ZEITRAUM, WOHNUNGEN, {
      mietverhaeltnisse: mieter, einzelblatt: false, nutzer: [],
    })!;
    expect(v.zeilen[0].offen).toHaveLength(1);
    expect(v.zeilen[0].hinweise?.[0]).toContain('Name auf dem Blatt');
    expect(v.zeilen[0].hinweise?.[0]).not.toContain('Beispielmann');
  });

  it('nimmt die Bezeichnung, wo sie sicher ist, und sagt den Grund', () => {
    const v = messdienstvorbelegungAus([zeile('EG links', 'Heizung', 30_000, 'Musterfrau')], kopf(), ZEITRAUM, WOHNUNGEN, {
      mietverhaeltnisse: mieter, einzelblatt: false, nutzer: [],
    })!;
    expect(v.zeilen[0].zugeordnet).toEqual([{ bezeichnung: 'EG links', einheit_id: 'eg', grund: 'bezeichnung' }]);
  });

  it('ordnet ein Einzelblatt der einzigen vermieteten Wohnung zu, ohne Namen und ohne passende Bezeichnung', () => {
    const v = messdienstvorbelegungAus(blatt, kopf(), ZEITRAUM, WOHNUNGEN, {
      mietverhaeltnisse: [mieter[0]], einzelblatt: true, nutzer: [],
    })!;
    expect(v.entwurf.positionen[0].betraege_je_einheit.map((b) => b.einheit_id)).toEqual(['dg']);
    expect(v.zeilen[0].zugeordnet?.[0].grund).toBe('einzelblatt');
  });

  it('laesst ein Einzelblatt offen, dessen Name zu keinem Mieter passt (Durchsicht 2026-10-07)', () => {
    // Der Eigentuemer bewohnt das EG selbst, das Blatt nennt ihn; das DG ist
    // die einzige vermietete Wohnung.
    const v = messdienstvorbelegungAus(blatt, kopf(), ZEITRAUM, WOHNUNGEN, {
      mietverhaeltnisse: [mieter[0]], einzelblatt: true, nutzer: [{ vorname: 'Karl', nachname: 'Eigentuemer' }],
    })!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([]);
    expect(v.zeilen[0].offen).toHaveLength(1);
    expect(v.zeilen[0].hinweise?.[0]).toContain('passt zu keinem Mietverhältnis');
    expect(v.zeilen[0].hinweise?.[0]).not.toContain('Eigentuemer');
  });

  it('laesst eine Zeile offen, deren Lage der Wohnung des Namens widerspricht, und sagt es', () => {
    const v = messdienstvorbelegungAus([zeile('EG rechts', 'Heizung', 30_000, 'Beispielmann')], kopf(), ZEITRAUM,
      [{ id: 'dg', bezeichnung: 'DG, rechts', etage: null }, { id: 'eg', bezeichnung: 'EG links', etage: null }], {
        mietverhaeltnisse: mieter, einzelblatt: false, nutzer: [],
      })!;
    expect(v.zeilen[0].offen).toHaveLength(1);
    expect(v.zeilen[0].hinweise?.[0]).toContain('widerspricht ihr');
  });

  it('ein Paket fuer alle ist kein Einzelblatt, auch bei einer vermieteten Wohnung', () => {
    const v = messdienstvorbelegungAus(blatt, kopf(), ZEITRAUM, WOHNUNGEN, {
      mietverhaeltnisse: [mieter[0]], einzelblatt: false, nutzer: [],
    })!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([]);
  });

  it('haelt zwei Nutzer derselben Wohnung mit verschiedenem Namen nicht fuer strittig', () => {
    const wechsel = [
      mv('alt', 'dg', [{ vorname: 'Hans', nachname: 'Altmieter' }], '2015-01-01', '2024-06-30'),
      mv('neu', 'dg', [{ vorname: 'Erika', nachname: 'Beispielmann' }], '2024-07-01'),
    ];
    const v = messdienstvorbelegungAus([
      { ...zeile('5-DG', 'Heizung', 20_000, 'Altmieter'), nutzungVon: '2024-01-01', nutzungBis: '2024-06-30' },
      { ...zeile('7-DG rechts', 'Heizung', 10_000, 'Beispielmann'), nutzungVon: '2024-07-01', nutzungBis: '2024-12-31' },
    ], kopf(), ZEITRAUM, WOHNUNGEN, { mietverhaeltnisse: wechsel, einzelblatt: false, nutzer: [] })!;
    expect(v.entwurf.positionen[0].betraege_je_einheit.map((b) => [b.einheit_id, b.betrag_cent])).toEqual([
      ['dg', 20_000], ['dg', 10_000],
    ]);
    expect(v.zeilen[0].hinweise).toEqual([]);
  });

  it('ohne Mieter wie bis zum 2026-10-07: allein die Bezeichnung', () => {
    const v = messdienstvorbelegungAus(blatt, kopf(), ZEITRAUM, WOHNUNGEN)!;
    expect(v.entwurf.positionen[0].betraege_je_einheit).toEqual([]);
  });
});

describe('Der Fragebogen traegt den Namen in die Lesung', () => {
  it('liest die Personen eines Einzelblattes und den Namen je Zeile', () => {
    const g = pruefeMessdienst({
      dokumentart: 'messdienstabrechnung', anmerkung: null, lieferant: 'Messdienst GmbH', liegenschaft: null,
      nutzer: [{ vorname: null, nachname: 'Beispielmann', fundstelle: 'Familie Beispielmann' }, { vorname: '', nachname: '', fundstelle: null }],
      abrechnung_eines_nutzers: true,
      abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31', gesamtkosten: [],
      einheitsbetraege: [{ einheit_bezeichnung: 'Nutzer 05', nutzer_name: ' Beispielmann ', kostenart_text: 'Heizung', betrag: '1.864,04', anteil_text: null, fundstelle: 'Ihre Heizkosten 1.864,04' }],
    } as RohMessdienst);
    expect(g.nutzer).toEqual([{ vorname: null, nachname: 'Beispielmann' }]);
    expect(g.zeilen?.[0].nutzer).toBe('Beispielmann');
    expect(g.einzelblatt).toBe(true);
  });

  it('laesst den Namen weg, wo keiner steht', () => {
    const [z] = paketzeilenAus({ einheitsbetraege: [{ einheit_bezeichnung: 'DG', nutzer_name: null, kostenart_text: 'Heizung', betrag: '1,00', anteil_text: null, fundstelle: null }] });
    expect('nutzer' in z).toBe(false);
  });

  it('liest die Personen einer eigenen Abrechnung', () => {
    const g = pruefeEigeneAbrechnung({
      dokumentart: 'eigene_abrechnung', anmerkung: null, absender: 'Vermieter GbR', objekt_strasse: null,
      objekt_hausnummer: null, objekt_plz: null, objekt_ort: null, einheit_bezeichnung: null,
      mieter: [{ vorname: 'Erika', nachname: 'Beispielmann', fundstelle: 'Frau Erika Beispielmann' }],
      abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31', erstellt_am: null,
      gesamtflaeche: null, gesamt_personen: null, einheiten_gesamt: null, bezugsgroesse_einheit: null,
      vorauszahlung: null, saldo: null, kostenarten: [{ kostenart_text: 'Grundsteuer', gesamtbetrag: null, schluessel_text: null, grundanteil_prozent: null, bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '10,00', fundstelle: null }],
    });
    expect(g.mieter).toEqual([{ vorname: 'Erika', nachname: 'Beispielmann' }]);
  });
});

describe('Die Wohnung einer eigenen Abrechnung mit dem Namen (ADR 0324)', () => {
  const einheiten = [
    { id: 'dg', bezeichnung: 'DG, rechts', wird_vermietet: true },
    { id: 'eg', bezeichnung: 'EG links', wird_vermietet: true },
  ];
  const mieter = [
    mv('mv-dg', 'dg', [{ vorname: 'Erika', nachname: 'Beispielmann' }]),
    mv('mv-eg', 'eg', [{ vorname: 'Petra', nachname: 'Musterfrau' }]),
  ];
  const zeichen = (namen: { vorname: string | null; nachname: string | null }[]) => ({ namen, mietverhaeltnisse: mieter, zeitraum: ZEITRAUM });

  it('findet die Wohnung ueber den Namen, wenn die Bezeichnung nicht passt, und sagt den Grund', () => {
    const e = erkenneEinheitMitNamen(einheiten, 'Whg. 5', zeichen([{ vorname: 'Erika', nachname: 'Beispielmann' }]));
    expect(e.erkennung.antwort).toBe('sicher');
    expect(e.erkennung.kandidat).toBe('dg');
    expect(e.grund).toBe('name');
    // Der Satz nennt keinen Grund und keinen Namen (ADR 0324, Punkt 7).
    expect(e.erkennung.satz).not.toContain('Beispielmann');
    expect(e.erkennung.satz).not.toContain('Name');
    expect(waehleEinheit(einheiten, null, 'Whg. 5', zeichen([{ vorname: 'Erika', nachname: 'Beispielmann' }]))?.id).toBe('dg');
  });

  it('bleibt bei der sicheren Bezeichnung', () => {
    const e = erkenneEinheitMitNamen(einheiten, 'EG links', zeichen([{ vorname: 'Petra', nachname: 'Musterfrau' }]));
    expect([e.erkennung.kandidat, e.grund]).toEqual(['eg', 'bezeichnung']);
  });

  it('waehlt keine, wenn Bezeichnung und Name sich widersprechen', () => {
    const e = erkenneEinheitMitNamen(einheiten, 'EG links', zeichen([{ vorname: 'Erika', nachname: 'Beispielmann' }]));
    expect(e.erkennung.antwort).toBe('mehrere');
    expect(e.erkennung.kandidaten.sort()).toEqual(['dg', 'eg']);
    expect(waehleEinheit(einheiten, null, 'EG links', zeichen([{ vorname: 'Erika', nachname: 'Beispielmann' }]))).toBeNull();
  });

  it('ohne Namen wie bisher', () => {
    expect(erkenneEinheitMitNamen(einheiten, 'Whg. 5', null).grund).toBeNull();
    expect(waehleEinheit(einheiten, null, 'Whg. 5')).toBeNull();
  });

  it('der Name waehlt bei einem Mieterwechsel das Mietverhaeltnis', () => {
    const wechsel = [
      mv('alt', 'dg', [{ vorname: 'Hans', nachname: 'Altmieter' }], '2015-01-01', '2024-06-30'),
      mv('neu', 'dg', [{ vorname: 'Erika', nachname: 'Beispielmann' }], '2024-07-01'),
    ];
    expect(mietverhaeltnisImZeitraum(wechsel, 'dg', ZEITRAUM)).toBeNull();
    expect(mietverhaeltnisImZeitraum(wechsel, 'dg', ZEITRAUM, ['Beispielmann'])?.id).toBe('neu');
    expect(mietverhaeltnisImZeitraum(wechsel, 'dg', { von: '2024-07-01', bis: '2024-12-31' })?.id).toBe('neu');
  });
});
