// Die Art durch das Textmodell, ADR 0321 und ADR 0322: die Annahme der
// Antwort und die feste Regel im Code.
//
// Die Faelle der Regel sind die der Messung vom 2026-10-07 (41 Dokumente,
// `messe-art-textmodell.mjs` im Laufordner), nachgebaut mit den Merkmalen,
// die das Textmodell dort gemeldet hat, und ohne Namen oder Anschriften.

import { describe, expect, it } from 'vitest';
import EINORDNUNG from '../einordnung-schema.json' with { type: 'json' };
import {
  ART_ANTWORTFORM, ART_ANWEISUNG, ART_HOECHSTENS_ZEICHEN, ARTEN, artAusTextmodell, artDerEinordnung, artNachricht,
  artNachRegel, festeArtDesDokuments, festFuer, liesArtantwort, objektanschriftAus, textmodellAus, urteilAus,
  type Artantwort,
} from '../art.ts';
import { schemaFuer, stelleWeiche } from '../weiche.ts';

function antwort(ueber: Partial<Artantwort> = {}): Artantwort {
  return {
    dokumentart: 'eigene_abrechnung',
    absender_rolle: 'vermieter',
    empfaenger_rolle: 'mieter',
    kostenaufstellung: true,
    aenderung_ab_stichtag: false,
    objekt_anschrift: null,
    begruendung: 'Nachgebaut.',
    ...ueber,
  };
}

describe('Die feste Regel (ADR 0321, Punkt 2)', () => {
  it('macht aus dem Schreiben aus #785 eine Mietanpassung', () => {
    // Betreffzeile "Betriebskostenabrechnung 2024", keine Kostenaufstellung,
    // "Vorauszahlung bisher 250 €, ab 01.11.2025 350 €". Das Textmodell sah
    // beide Merkmale richtig und entschied nach der Betreffzeile.
    expect(artNachRegel(antwort({ kostenaufstellung: false, aenderung_ab_stichtag: true }))).toBe('mietanpassung');
  });

  it('laesst eine eigene Abrechnung mit Kostenaufstellung und Erhoehung im Anschreiben, was sie ist', () => {
    // Drei der 24 Objego-Abrechnungen tragen im Anschreiben eine Erhoehung der
    // Vorauszahlung. Die Kostenaufstellung haelt sie bei eigene_abrechnung.
    expect(artNachRegel(antwort({ kostenaufstellung: true, aenderung_ab_stichtag: true }))).toBe('eigene_abrechnung');
  });

  it('macht aus einem Begleitschreiben des Vermieters mit neuer Vorauszahlung eine Mietanpassung', () => {
    expect(artNachRegel(antwort({
      dokumentart: 'informationsblatt', kostenaufstellung: false, aenderung_ab_stichtag: true,
    }))).toBe('mietanpassung');
  });

  it('laesst die Preisaenderung der Stadtwerke ein Informationsblatt', () => {
    // Dasselbe Muster, aber der Absender ist ein Versorger. Dafuer steht die
    // Bedingung "vom Vermieter an den Mieter".
    expect(artNachRegel(antwort({
      dokumentart: 'informationsblatt', absender_rolle: 'versorger_oder_dienstleister', empfaenger_rolle: 'vermieter',
      kostenaufstellung: false, aenderung_ab_stichtag: true,
    }))).toBe('informationsblatt');
    // Auch wenn das Modell den Empfaenger als Mieter liest: der Absender reicht.
    expect(artNachRegel(antwort({
      dokumentart: 'informationsblatt', absender_rolle: 'versorger_oder_dienstleister',
      kostenaufstellung: false, aenderung_ab_stichtag: true,
    }))).toBe('informationsblatt');
  });

  it('laesst einen Wirtschaftsplan einen Wirtschaftsplan', () => {
    // Die Regel greift nur bei eigene_abrechnung und informationsblatt.
    expect(artNachRegel(antwort({
      dokumentart: 'wirtschaftsplan', absender_rolle: 'verwalter_der_weg', empfaenger_rolle: 'wohnungseigentuemer',
      kostenaufstellung: false, aenderung_ab_stichtag: true,
    }))).toBe('wirtschaftsplan');
  });

  it('laesst ein Anschreiben der WEG-Verwaltung an den Eigentuemer mit neuem Hausgeld, was es ist', () => {
    // Die Verwaltung schreibt, aber an den Eigentuemer und nicht an den Mieter.
    expect(artNachRegel(antwort({
      dokumentart: 'informationsblatt', absender_rolle: 'verwalter_der_weg', empfaenger_rolle: 'wohnungseigentuemer',
      kostenaufstellung: false, aenderung_ab_stichtag: true,
    }))).toBe('informationsblatt');
  });

  it('nimmt die Verwaltung, die fuer den Vermieter an den Mieter schreibt, wie den Vermieter', () => {
    // "auch durch seine Hausverwaltung". Die Antwortform kennt keine eigene
    // Rolle fuer die Mietverwaltung; die naechste ist die Verwaltung.
    expect(artNachRegel(antwort({
      absender_rolle: 'verwalter_der_weg', kostenaufstellung: false, aenderung_ab_stichtag: true,
    }))).toBe('mietanpassung');
  });

  it('greift nur mit allen vier Bedingungen zugleich', () => {
    const basis = { kostenaufstellung: false, aenderung_ab_stichtag: true } as const;
    expect(artNachRegel(antwort({ ...basis, aenderung_ab_stichtag: false }))).toBe('eigene_abrechnung');
    expect(artNachRegel(antwort({ ...basis, empfaenger_rolle: 'unklar' }))).toBe('eigene_abrechnung');
    expect(artNachRegel(antwort({ ...basis, absender_rolle: 'unklar' }))).toBe('eigene_abrechnung');
    expect(artNachRegel(antwort({ ...basis, dokumentart: 'rechnung' }))).toBe('rechnung');
  });

  it('haelt fest, ob die Regel gegriffen hat', () => {
    const geaendert = urteilAus(antwort({ kostenaufstellung: false, aenderung_ab_stichtag: true }));
    expect(geaendert).toMatchObject({ art: 'mietanpassung', dokumentart: 'eigene_abrechnung', regel: true });
    const gleich = urteilAus(antwort());
    expect(gleich).toMatchObject({ art: 'eigene_abrechnung', dokumentart: 'eigene_abrechnung', regel: false });
  });
});

describe('Die Annahme der Antwort', () => {
  const alsText = (a: unknown) => JSON.stringify(a);

  it('nimmt die Antwort als Zeichenkette, auch in einem Codezaun', () => {
    expect(artAusTextmodell(alsText(antwort()))).toBe('eigene_abrechnung');
    expect(artAusTextmodell('```json\n' + alsText(antwort()) + '\n```')).toBe('eigene_abrechnung');
    expect(artAusTextmodell(antwort())).toBe('eigene_abrechnung');
  });

  it('wendet die Regel an', () => {
    expect(artAusTextmodell(alsText(antwort({ kostenaufstellung: false, aenderung_ab_stichtag: true }))))
      .toBe('mietanpassung');
  });

  it('lehnt ab, was nicht zu nehmen ist, und dann gilt die Einordnung', () => {
    expect(artAusTextmodell(null)).toBeNull();
    expect(artAusTextmodell('kein JSON')).toBeNull();
    expect(artAusTextmodell('[]')).toBeNull();
    expect(artAusTextmodell(alsText({ ...antwort(), dokumentart: 'kein_dokument' }))).toBeNull();
    expect(artAusTextmodell(alsText({ ...antwort(), absender_rolle: 'nachbar' }))).toBeNull();
    expect(artAusTextmodell(alsText({ ...antwort(), empfaenger_rolle: 'nachbar' }))).toBeNull();
    expect(artAusTextmodell(alsText({ ...antwort(), kostenaufstellung: 'ja' }))).toBeNull();
    const { aenderung_ab_stichtag: _weg, ...ohne } = antwort();
    void _weg;
    expect(artAusTextmodell(alsText(ohne))).toBeNull();
  });

  it('sagt, warum es abgelehnt hat', () => {
    const gelesen = liesArtantwort('kein JSON');
    expect(gelesen).toEqual({ ok: false, grund: 'Die Antwort ist kein JSON.' });
  });

  it('nimmt die Anschrift des Hauses mit, und laesst eine unfoermige weg, ohne die Art zu verwerfen (ADR 0322)', () => {
    const mit = liesArtantwort(antwort({
      objekt_anschrift: {
        strasse: 'Musterweg', hausnummer: '7', plz: '12345', ort: 'Musterstadt', fundstelle: 'Verbrauchsstelle: Musterweg 7',
      },
    }));
    expect(mit.ok && mit.antwort.objekt_anschrift).toEqual({
      strasse: 'Musterweg', hausnummer: '7', plz: '12345', ort: 'Musterstadt', fundstelle: 'Verbrauchsstelle: Musterweg 7',
    });
    const leer = liesArtantwort({ ...antwort(), objekt_anschrift: { strasse: null, hausnummer: null, plz: null, ort: null, fundstelle: null } });
    expect(leer.ok && leer.antwort.objekt_anschrift).toBeNull();
    const unfoermig = liesArtantwort({ ...antwort(), objekt_anschrift: 'Musterweg 7' });
    expect(unfoermig.ok).toBe(true);
    expect(unfoermig.ok && unfoermig.antwort.objekt_anschrift).toBeNull();
  });
});

describe('Anweisung und Antwortform', () => {
  const schema = (EINORDNUNG as unknown as {
    schema: { properties: { dokumentart: { enum: string[]; description: string } } };
  }).schema.properties.dokumentart;

  it('beschreibt die Arten woertlich wie die Einordnung', () => {
    expect(ART_ANWEISUNG.endsWith(`Die Arten:\n${schema.description}`)).toBe(true);
  });

  it('waehlt aus denselben Arten wie die Einordnung', () => {
    expect([...ARTEN]).toEqual(schema.enum);
    expect(ART_ANTWORTFORM.schema.properties.dokumentart.enum).toEqual(schema.enum);
  });

  it('verlangt alle sieben Felder der Messung, die Anschrift eingeschlossen', () => {
    expect([...ART_ANTWORTFORM.schema.required].sort()).toEqual([
      'absender_rolle', 'aenderung_ab_stichtag', 'begruendung', 'dokumentart', 'empfaenger_rolle',
      'kostenaufstellung', 'objekt_anschrift',
    ]);
  });

  it('nummeriert die Seiten wie die Messung und kuerzt auf die Grenze', () => {
    expect(artNachricht(['Erste', 'Zweite'])).toBe('--- Seite 1 ---\nErste\n--- Seite 2 ---\nZweite');
    expect(artNachricht(['x'.repeat(ART_HOECHSTENS_ZEICHEN * 2)])).toHaveLength(ART_HOECHSTENS_ZEICHEN);
  });
});

describe('Was an der Lesung steht', () => {
  const urteil = urteilAus(antwort({ kostenaufstellung: false, aenderung_ab_stichtag: true }));

  it('liest die Art des Textmodells vor der der Einordnung', () => {
    expect(artDerEinordnung({ dokumentart: 'eigene_abrechnung', textmodell: urteil })).toBe('mietanpassung');
  });

  it('nimmt die Einordnung, wo das Textmodell ausgefallen ist oder nicht gefragt wurde', () => {
    expect(artDerEinordnung({ dokumentart: 'eigene_abrechnung', textmodell: null })).toBe('eigene_abrechnung');
    expect(artDerEinordnung({ dokumentart: 'rechnung' })).toBe('rechnung');
    expect(artDerEinordnung(null)).toBeNull();
  });

  it('nimmt kein unfoermiges Urteil', () => {
    expect(textmodellAus({ textmodell: { art: 'kein_dokument', absender_rolle: 'vermieter' } })).toBeNull();
    expect(textmodellAus({ textmodell: { art: 'rechnung', absender_rolle: 'nachbar' } })).toBeNull();
  });
});

describe('Die feste Art', () => {
  it('gilt nur fuer den Fragebogen, zu dem sie fuehrt', () => {
    expect(festFuer({ art: 'eigene_abrechnung', absenderRolle: 'vermieter' }, 'eigene_abrechnung')).not.toBeNull();
    expect(festFuer({ art: 'eigene_abrechnung', absenderRolle: 'vermieter' }, 'rechnung')).toBeNull();
    expect(festFuer({ art: 'hausgeldabrechnung', absenderRolle: 'verwalter_der_weg' }, 'rechnung')).not.toBeNull();
    expect(festFuer(null, 'rechnung')).toBeNull();
  });

  it('schickt einen Wirtschaftsplan an keinen Fragebogen', () => {
    // Am 2026-10-02 las der Rechnungsfragebogen einen Einzelwirtschaftsplan
    // als Hausgeldabrechnung. Mit der Art des Textmodells kommt er gar nicht
    // erst dorthin: ein Sperrfach ohne Feldliste.
    expect(schemaFuer('wirtschaftsplan')).toBeNull();
    expect(stelleWeiche('wirtschaftsplan', 'rechnung').schema).toBeNull();
  });

  it('steht am Dokument nur fest mit einem Urteil des Textmodells zu genau dieser Art', () => {
    const vermieter = { textmodell: urteilAus(antwort()) };
    const messdienst = { textmodell: urteilAus(antwort({ dokumentart: 'messdienstabrechnung', absender_rolle: 'messdienst' })) };
    expect(festeArtDesDokuments('eigene_abrechnung', [messdienst, vermieter]))
      .toEqual({ art: 'eigene_abrechnung', absenderRolle: 'vermieter' });
    // Die Rolle aus dem juengsten passenden Urteil.
    const spaeter = { textmodell: urteilAus(antwort({ absender_rolle: 'verwalter_der_weg' })) };
    expect(festeArtDesDokuments('eigene_abrechnung', [spaeter, vermieter])?.absenderRolle).toBe('verwalter_der_weg');
  });

  it('steht nicht fest mit der blossen Art des Kopfes, ohne Urteil oder mit einem Urteil zu einer anderen Art', () => {
    // Durchsicht vom 2026-10-07: dann gilt der Rueckfall, der Fragebogen sperrt wie bisher.
    expect(festeArtDesDokuments('mietvertrag', [{ textmodell: urteilAus(antwort()) }])).toBeNull();
    expect(festeArtDesDokuments('eigene_abrechnung', [{ dokumentart: 'eigene_abrechnung' }])).toBeNull();
    expect(festeArtDesDokuments('eigene_abrechnung', [{ dokumentart: 'eigene_abrechnung', textmodell: null }])).toBeNull();
    expect(festeArtDesDokuments(null, [{ textmodell: urteilAus(antwort()) }])).toBeNull();
  });
});

describe('Die Anschrift des Hauses am Urteil (ADR 0322)', () => {
  const anschrift = {
    strasse: 'Musterweg', hausnummer: '12', plz: '34119', ort: 'Uebungsstadt', fundstelle: 'Verbrauchsstelle: Musterweg 12',
  };

  it('kommt aus dem festgehaltenen Urteil', () => {
    const einordnung = { dokumentart: 'rechnung', textmodell: urteilAus(antwort({ objekt_anschrift: anschrift })) };
    expect(objektanschriftAus(einordnung)).toEqual(anschrift);
  });

  it('fehlt, wo das Textmodell ausgefallen ist, nichts nannte, nicht gefragt wurde oder die Lesung aelter ist', () => {
    expect(objektanschriftAus({ dokumentart: 'rechnung', textmodell: null })).toBeNull();
    expect(objektanschriftAus({ dokumentart: 'rechnung' })).toBeNull();
    expect(objektanschriftAus(null)).toBeNull();
    expect(objektanschriftAus({ textmodell: urteilAus(antwort({ objekt_anschrift: null })) })).toBeNull();
    // Eine Lesung von vor ADR 0322 traegt das Feld gar nicht.
    const alt = urteilAus(antwort()) as unknown as Record<string, unknown>;
    delete alt.objekt_anschrift;
    expect(objektanschriftAus({ textmodell: alt })).toBeNull();
  });

  it('nimmt nichts, was nicht in Form ist', () => {
    const urteil = urteilAus(antwort()) as unknown as Record<string, unknown>;
    expect(objektanschriftAus({ textmodell: { ...urteil, objekt_anschrift: 'Musterweg 12' } })).toBeNull();
    expect(objektanschriftAus({ textmodell: { ...urteil, objekt_anschrift: { strasse: 12, ort: '  ' } } })).toBeNull();
  });
});
