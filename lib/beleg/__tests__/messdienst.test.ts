// Tests zur Messdienstabrechnung.
//
// Auf diesem Dokument stehen nach docs/fachwissen/belegarten.md 52 Prozent der
// umlagefaehigen Jahreskosten, und es traegt keinen Endbetrag. Die Probe ist
// deshalb eine andere als bei einer Rechnung: die Betraege je Einheit muessen
// sich je Kostenart auf die genannten Gesamtkosten addieren.
//
// Die Zahlen stammen aus dem eigenen Bestand: die Zeile "Heizung/Warm- und
// Kaltwasser" traegt 7.264,35 Euro von 13.871,04 Euro Jahreskosten.

import { describe, expect, it } from 'vitest';
import { paketzeilenAus, pruefeMessdienst, type RohMessdienst } from '@/lib/beleg/pruefung';
import { messdienstvorbelegungAus } from '@/lib/belegvorbelegung';
import schema from '@/lib/beleg/messdienst-schema.json';

/** Sechs Wohnungen, eine Kostenart, Summe 7.264,35. */
const SECHS = ['1.210,72', '1.210,72', '1.210,73', '1.210,73', '1.210,72', '1.210,73'];

function paket(aenderung: Partial<RohMessdienst> = {}): RohMessdienst {
  return {
    dokumentart: 'messdienstabrechnung',
    anmerkung: null,
    lieferant: 'Waermemessdienst Musterstadt GmbH',
    liegenschaft: 'Musterweg 7, 12345 Musterstadt',
    abrechnungszeitraum_von: '2024-01-01',
    abrechnungszeitraum_bis: '2024-12-31',
    gesamtkosten: [{ kostenart_text: 'Heizung', betrag: '7.264,35', fundstelle: 'Heizung 7.264,35' }],
    einheitsbetraege: SECHS.map((betrag, i) => ({
      einheit_bezeichnung: `Whg. ${i + 1}`,
      kostenart_text: 'Heizung',
      betrag,
      anteil_text: '68,40 m2',
      fundstelle: `Whg. ${i + 1} Heizung ${betrag}`,
    })),
    ...aenderung,
  };
}

describe('Das Schema und die Pruefung sagen dasselbe', () => {
  it('fragt die Felder ab, die die Pruefung braucht', () => {
    const felder = Object.keys(schema.schema.properties);
    for (const f of ['lieferant', 'abrechnungszeitraum_von', 'abrechnungszeitraum_bis', 'gesamtkosten', 'einheitsbetraege']) {
      expect(felder).toContain(f);
    }
  });

  it('liest den Namen des Nutzers in eigenen Feldern und nie in der Bezeichnung', () => {
    // Bis zum 2026-10-07 stand hier "fragt keine Mieternamen ab" (ADR 0040,
    // Datensparsamkeit nach ADR 0016). ADR 0324 ersetzt das auf Lasses
    // Entscheidung: der Name wird gelesen, weil er die Wohnung findet, wo die
    // Bezeichnung es nicht tut. Was bleibt: die Bezeichnung der Einheit nimmt
    // keinen Namen auf, und der Zaehler traegt keinen.
    const zeile = schema.schema.properties.einheitsbetraege.items.properties;
    const namensfelder = Object.keys(zeile).filter((f) => /name|mieter|person/i.test(f) && f !== 'einheit_bezeichnung');
    expect(namensfelder).toEqual(['nutzer_name']);
    expect(schema.schema.properties.einheitsbetraege.items.required).toContain('nutzer_name');
    expect(zeile.einheit_bezeichnung.description).toContain('nutzer_name');
    expect(Object.keys(schema.schema.properties.nutzer.items.properties).sort()).toEqual(['fundstelle', 'nachname', 'vorname']);
    expect(schema.schema.required).toContain('nutzer');
    const zaehler = schema.schema.properties.zaehler.items.properties;
    expect(Object.keys(zaehler).some((f) => /mieter|person/i.test(f))).toBe(false);
  });
});

describe('Das saubere Paket', () => {
  it('geht auf', () => {
    const p = pruefeMessdienst(paket());
    expect(p.istMessdienstabrechnung).toBe(true);
    expect(p.befunde).toEqual([]);
    expect(p.konfidenz).toBe(1);
    expect(p.einheiten).toBe(6);
    expect(p.kostenarten).toBe(1);
    expect(p.proben[0].stimmt).toBe(true);
    expect(p.proben[0].summeCent).toBe(726435);
  });
});

describe('Die ausgelassene Wohnung', () => {
  // Der wichtigste Fall ueberhaupt. Faellt eine Zeile weg, bleibt das Ergebnis
  // fuer jede einzelne Wohnung plausibel; nur die Summe verraet es.
  const fuenf = paket({ einheitsbetraege: paket().einheitsbetraege!.slice(0, 5) });

  it('faellt auf, obwohl jede einzelne Zeile stimmig ist', () => {
    const p = pruefeMessdienst(fuenf);
    expect(p.proben[0].stimmt).toBe(false);
    expect(p.befunde.some((b) => b.gewicht === 'schwer')).toBe(true);
    expect(p.konfidenz).toBeLessThanOrEqual(0.49);
  });

  it('sagt beide Zahlen im Klartext', () => {
    const b = pruefeMessdienst(fuenf).befunde.find((x) => x.feld.startsWith('probe.'));
    // inEuro setzt keinen Tausendertrenner, die Betraege stehen ungegliedert.
    expect(b?.text).toContain('6053,62');
    expect(b?.text).toContain('7264,35');
    expect(b?.text).toContain('fehlt vermutlich eine Einheit');
  });
});

describe('Was ohne Gesamtkosten geschieht', () => {
  it('meldet, dass die Summe nicht zu pruefen ist, statt sie gutzuheissen', () => {
    const p = pruefeMessdienst(paket({ gesamtkosten: [] }));
    expect(p.proben[0].gesamtCent).toBeNull();
    expect(p.proben[0].stimmt).toBe(false);
    expect(p.befunde.some((b) => b.text.includes('Gesamtkosten stehen auf dem Dokument nicht'))).toBe(true);
  });

  it('wiegt das leicht, denn es fehlt eine Angabe und nichts stimmt nicht', () => {
    const p = pruefeMessdienst(paket({ gesamtkosten: [] }));
    expect(p.befunde.filter((b) => b.feld.startsWith('probe.'))[0].gewicht).toBe('leicht');
  });
});

describe('Mehrere Kostenarten', () => {
  it('prueft jede fuer sich', () => {
    const p = pruefeMessdienst(paket({
      gesamtkosten: [
        { kostenart_text: 'Heizung', betrag: '7.264,35', fundstelle: null },
        { kostenart_text: 'Kaltwasser', betrag: '767,87', fundstelle: null },
      ],
      einheitsbetraege: [
        ...paket().einheitsbetraege!,
        { einheit_bezeichnung: 'Whg. 1', kostenart_text: 'Kaltwasser', betrag: '400,00', anteil_text: null, fundstelle: null },
        { einheit_bezeichnung: 'Whg. 2', kostenart_text: 'Kaltwasser', betrag: '367,87', anteil_text: null, fundstelle: null },
      ],
    }));
    expect(p.kostenarten).toBe(2);
    expect(p.proben.every((x) => x.stimmt)).toBe(true);
  });

  it('vergleicht die Bezeichnung ohne Ruecksicht auf Gross- und Kleinschreibung', () => {
    const p = pruefeMessdienst(paket({
      gesamtkosten: [{ kostenart_text: 'HEIZUNG ', betrag: '7.264,35', fundstelle: null }],
    }));
    expect(p.proben[0].stimmt).toBe(true);
  });
});

describe('Was gar nicht erst geprueft wird', () => {
  it('haelt ein fremdes Blatt an', () => {
    const p = pruefeMessdienst(paket({ dokumentart: 'nicht_messdienstabrechnung' }));
    expect(p.istMessdienstabrechnung).toBe(false);
    expect(p.konfidenz).toBe(0);
    expect(p.proben).toEqual([]);
  });

  it('sagt bei unlesbar, was zu tun ist', () => {
    expect(pruefeMessdienst(paket({ dokumentart: 'unlesbar' })).befunde[0].text).toContain('Neu aufnehmen');
  });
});

describe('Der Abrechnungszeitraum', () => {
  it('ist Pflicht', () => {
    const p = pruefeMessdienst(paket({ abrechnungszeitraum_von: null }));
    expect(p.befunde.some((b) => b.feld === 'abrechnungszeitraum' && b.gewicht === 'schwer')).toBe(true);
  });

  it('darf nicht rueckwaerts laufen', () => {
    const p = pruefeMessdienst(paket({ abrechnungszeitraum_von: '2024-12-31', abrechnungszeitraum_bis: '2024-01-01' }));
    expect(p.befunde.some((b) => b.text.includes('vor seinem Anfang'))).toBe(true);
  });
});

describe('Unvollstaendige Zeilen', () => {
  it('fallen einzeln auf', () => {
    const p = pruefeMessdienst(paket({
      einheitsbetraege: [
        ...paket().einheitsbetraege!.slice(0, 5),
        { einheit_bezeichnung: 'Whg. 6', kostenart_text: 'Heizung', betrag: 'keine Angabe', anteil_text: null, fundstelle: null },
      ],
    }));
    expect(p.befunde.some((b) => b.feld === 'einheitsbetrag.6')).toBe(true);
  });
});

describe('Die Form sagt, welcher Fragebogen gelesen hat', () => {
  // ADR 0083. Bis dahin fiel ein richtig gelesenes Paket in der Ablage unter
  // den Tisch, weil dort nur die Rechnungsform einen Platz hatte (Issue #37).
  it('steht am geprueften Paket', () => {
    expect(pruefeMessdienst(paket()).form).toBe('messdienstabrechnung');
  });

  it('steht auch, wenn das Blatt keines war', () => {
    expect(pruefeMessdienst(paket({ dokumentart: 'rechnung' })).form).toBe('messdienstabrechnung');
  });
});

describe('Das Blatt schlaegt die Heizungsart vor', () => {
  /* Seit ADR 0149. `brennstoff_art` stand seit jeher im Ausgabeschema, gelesen
     hat es bis zum 2026-09-21 niemand — und im Mietvertrags-Onboarding wurde
     derweil nach der Heizungsart gefragt, bevor ueberhaupt ein Blatt
     hochgeladen war. Die Reihenfolge war verkehrt. */
  it('reicht den Wortlaut durch und deutet ihn', () => {
    const p = pruefeMessdienst(paket({ brennstoff_art: 'Erdgas' }));
    expect(p.brennstoffArt).toBe('Erdgas');
    expect(p.heizungsartVorschlag).toEqual({ heizungsart: 'zentral_gas', fundstelle: 'Erdgas' });
  });

  it('schweigt, wenn das Blatt keinen Brennstoff nennt', () => {
    // Das Feld ist im Schema `["string", "null"]` und bleibt oft leer. Aus
    // einem fehlenden Wortlaut folgt keine Heizungsart — und schon gar nicht
    // die Aussage, es gebe keine Heizung.
    const p = pruefeMessdienst(paket());
    expect(p.brennstoffArt).toBeNull();
    expect(p.heizungsartVorschlag).toBeNull();
  });

  it('schweigt auch, wenn das Blatt gar keine Messdienstabrechnung war', () => {
    const p = pruefeMessdienst(paket({ dokumentart: 'rechnung', brennstoff_art: 'Erdgas' }));
    expect(p.heizungsartVorschlag).toBeNull();
  });

  it('bleibt lesbar, wenn eine aeltere Antwort das Feld nicht kennt', () => {
    // `brennstoff_art` ist am Typ optional, damit abgelegte Antworten von vor
    // dem 2026-09-21 nicht brechen. Dieselbe Vorsicht wie bei
    // `lieferant_fundstelle`.
    const alt = paket();
    delete (alt as Partial<RohMessdienst>).brennstoff_art;
    expect(pruefeMessdienst(alt).heizungsartVorschlag).toBeNull();
  });
});

// --- Das Blatt eines einzelnen Nutzers, Issue #586 ---------------------------
//
// Die Abrechnung, die ein Messdienst je Wohnung verschickt, nennt die
// Gesamtkosten der Liegenschaft und daneben nur die Betraege dieser einen
// Wohnung. Die Probe "Einzelbetraege gegen Gesamtkosten" kann dort nie
// aufgehen. Die Zahlen sind die des Laufs vom 2026-10-02, ohne Namen.

/** Eine Wohnung, zwei Kostenarten, Gesamtkosten der ganzen Liegenschaft. */
function einzelblatt(aenderung: Partial<RohMessdienst> = {}): RohMessdienst {
  return paket({
    gesamtkosten: [
      { kostenart_text: 'Heizkosten', betrag: '21.243,92', fundstelle: 'Heizkosten 21.243,92 EUR' },
      { kostenart_text: 'Warmwasserkosten', betrag: '6.194,62', fundstelle: 'Warmwasserkosten 6.194,62 EUR' },
    ],
    einheitsbetraege: [
      { einheit_bezeichnung: 'Whg. 3', kostenart_text: 'Heizkosten', betrag: '403,68', anteil_text: '30,300 m2', fundstelle: 'Ihre Heizkosten 403,68 EUR' },
      { einheit_bezeichnung: 'Whg. 3', kostenart_text: 'Warmwasserkosten', betrag: '349,82', anteil_text: '6,700 m3', fundstelle: 'Ihre Warmwasserkosten 349,82 EUR' },
    ],
    ...aenderung,
  });
}

describe('Das Blatt fuer eine einzige Wohnung', () => {
  it('meldet nicht, es fehle eine Einheit', () => {
    const p = pruefeMessdienst(einzelblatt());
    expect(p.einzelblatt).toBe(true);
    expect(p.befunde.map((b) => b.art)).not.toContain('messdienst_probe_stimmt_nicht');
    expect(p.befunde.some((b) => b.gewicht === 'schwer')).toBe(false);
  });

  it('fuehrt die Proben trotzdem als Angabe', () => {
    const p = pruefeMessdienst(einzelblatt());
    expect(p.proben).toEqual([
      { kostenart: 'Heizkosten', summeCent: 40368, gesamtCent: 2124392, stimmt: false },
      { kostenart: 'Warmwasserkosten', summeCent: 34982, gesamtCent: 619462, stimmt: false },
    ]);
  });

  it('haelt die Konfidenz nicht unter die Schwelle der schweren Befunde', () => {
    expect(pruefeMessdienst(einzelblatt()).konfidenz).toBe(1);
  });

  /* Durchsicht, Befund M2: ein Paket fuer sechs Wohnungen, aus dem das
     Modell nur eine Zeile gelesen hat, sieht in der Zahl aus wie das Blatt
     eines Nutzers. Ohne Anrede und ohne ausdrueckliches Ja bleibt die Probe
     eine Pruefung, und die fehlenden Wohnungen fallen auf. */
  it('haelt ein Paket mit nur einer gelesenen Wohnung nicht fuer ein Einzelblatt', () => {
    const p = pruefeMessdienst(paket({ einheitsbetraege: paket().einheitsbetraege!.slice(0, 1) }));
    expect(p.einzelblatt).toBe(false);
    expect(p.befunde.find((b) => b.art === 'messdienst_probe_stimmt_nicht')?.gewicht).toBe('schwer');
  });

  it('nimmt ein ausdrueckliches Nein des Blattes vor der Anrede', () => {
    const p = pruefeMessdienst(einzelblatt({ abrechnung_eines_nutzers: false }));
    expect(p.einzelblatt).toBe(false);
    expect(p.befunde.map((b) => b.art)).toContain('messdienst_probe_stimmt_nicht');
  });

  /* Durchsicht, Befund N3: `null` heisst "nicht zu erkennen", und die Anrede
     ist nur der Rueckfall fuer Lesungen, in denen das Feld fehlt. */
  it('haelt ein Nicht-zu-erkennen des Modells nicht fuer ein Einzelblatt, auch mit Anrede', () => {
    const p = pruefeMessdienst(einzelblatt({ abrechnung_eines_nutzers: null }));
    expect(p.einzelblatt).toBe(false);
    expect(p.befunde.map((b) => b.art)).toContain('messdienst_probe_stimmt_nicht');
    expect(pruefeMessdienst(einzelblatt()).einzelblatt).toBe(true);
  });

  it('nimmt ein ausdrueckliches Ja auch ohne Anrede in den Zeilen', () => {
    const ohneAnrede = einzelblatt().einheitsbetraege!.map((z) => ({ ...z, fundstelle: `Whg. 3 ${z.betrag}` }));
    const p = pruefeMessdienst(einzelblatt({ einheitsbetraege: ohneAnrede, abrechnung_eines_nutzers: true }));
    expect(p.einzelblatt).toBe(true);
    expect(pruefeMessdienst(einzelblatt({ einheitsbetraege: ohneAnrede })).einzelblatt).toBe(false);
  });

  it('meldet bei sechs Wohnungen weiterhin die ausgelassene', () => {
    const ohneEine = paket({ einheitsbetraege: paket().einheitsbetraege!.slice(0, 5) });
    const p = pruefeMessdienst(ohneEine);
    expect(p.einzelblatt).toBe(false);
    expect(p.befunde.map((b) => b.art)).toContain('messdienst_probe_stimmt_nicht');
  });
});

describe('Der CO2-Anteil der Wohnung', () => {
  it('nimmt den Anteil der Wohnung, wie er auf dem Blatt steht', () => {
    const p = pruefeMessdienst(einzelblatt({
      co2_kostenanteil_vermieter: '48,76 EUR', co2_kostenanteil_mieter: '2,57',
    }));
    expect(p.co2Anteil).toEqual({ vermieterCent: 4876, mieterCent: 257 });
    expect(p.befunde).toEqual([]);
  });

  it('nimmt den Wert der ganzen Liegenschaft nicht als Anteil der Wohnung', () => {
    // So kam er am 2026-10-02 zurueck: 1.856,57 Euro gegen 753,50 Euro Heiz-
    // und Warmwasserkosten der Wohnung.
    const p = pruefeMessdienst(einzelblatt({ co2_kostenanteil_vermieter: '1.856,57' }));
    expect(p.co2Anteil?.vermieterCent).toBeNull();
    const befund = p.befunde.find((b) => b.art === 'messdienst_co2_ueber_kosten');
    expect(befund?.gewicht).toBe('leicht');
    expect(befund?.text).toContain('1856,57 Euro');
    expect(befund?.text).toContain('753,50 Euro');
  });

  it('nennt auf einem Paket fuer alle Wohnungen keinen Anteil einer Wohnung', () => {
    const p = pruefeMessdienst(paket({ co2_kostenanteil_vermieter: '48,76' }));
    expect(p.co2Anteil).toEqual({ vermieterCent: null, mieterCent: null });
  });

  it('bleibt lesbar, wenn eine aeltere Antwort die Felder nicht kennt', () => {
    expect(pruefeMessdienst(einzelblatt()).co2Anteil).toEqual({ vermieterCent: null, mieterCent: null });
  });

  it('fragt im Schema nach dem Anteil der Einheit und getrennt nach dem der Liegenschaft', () => {
    const felder = schema.schema.properties as Record<string, { description: string }>;
    expect(felder.co2_kostenanteil_vermieter.description).toMatch(/NICHT der Vermieteranteil der ganzen Liegenschaft/);
    expect(felder.co2_kostenanteil_vermieter_liegenschaft).toBeDefined();
    expect(schema.schema.required).toContain('abrechnung_eines_nutzers');
    expect(schema.schema.required).toContain('co2_kostenanteil_vermieter_liegenschaft');
  });
});

// ADR 0321, Punkt 3: steht die Art fest, weist der Fragebogen nicht mehr ab.
describe('Mit fester Art (ADR 0321)', () => {
  const fest = { art: 'messdienstabrechnung', absenderRolle: 'messdienst' } as const;

  it('behaelt die gelesenen Werte, aber der Befund ist schwer', () => {
    // Die gefaehrliche Richtung aus ADR 0098 und ADR 0245: sagt der
    // Fragebogen "keine Messdienstabrechnung", kann es die eigene Abrechnung
    // sein, und hier truege sie Kosten je Einheit (Durchsicht vom 2026-10-07).
    const p = pruefeMessdienst(paket({ dokumentart: 'nicht_messdienstabrechnung' }), fest);
    expect(p.istMessdienstabrechnung).toBe(true);
    expect((p.zeilen ?? []).length).toBeGreaterThan(0);
    const hinweis = p.befunde.filter((b) => b.art === 'fragebogen_art_weicht_ab');
    expect(hinweis.map((b) => b.gewicht)).toEqual(['schwer']);
    expect(hinweis[0].text).toContain('Art des Dokuments');
    expect(p.konfidenz).toBeLessThan(0.5);
  });

  it('gibt keinen Hinweis, wenn das Feld dieselbe Art nennt, und sperrt ein unlesbares Paket weiter', () => {
    expect(pruefeMessdienst(paket(), fest).befunde.some((b) => b.art === 'fragebogen_art_weicht_ab')).toBe(false);
    const p = pruefeMessdienst(paket({ dokumentart: 'unlesbar' }), fest);
    expect(p.istMessdienstabrechnung).toBe(false);
    expect(p.befunde[0].text).toContain('Neu aufnehmen');
  });
});

// ADR 0360, Folgen 2026-10-14. Lasse: „ja unterposten mitlesen aber in der
// kostenaufstellung zusammenlegen“. Gelesen wird je Gruppe, was das Blatt
// innerhalb der Gesamtkosten einzeln ausweist; verteilt wird weiter je Gruppe.
describe('Die Unterposten der Gesamtkosten', () => {
  const UNTERPOSTEN: NonNullable<RohMessdienst['gesamtkosten_posten']> = [
    { gruppe: 'Heizung', bezeichnung: 'Brennstoffkosten', betrag: '6.399,84', fundstelle: 'Brennstoffkosten 6.399,84' },
    { gruppe: 'Heizung', bezeichnung: 'Verbrauchserfassung', betrag: '864,51', fundstelle: 'Verbrauchserfassung 864,51' },
  ];

  it('stehen im Fragebogen in einem eigenen Feld, neben den Gesamtkosten', () => {
    const feld = schema.schema.properties.gesamtkosten_posten;
    expect(schema.schema.required).toContain('gesamtkosten_posten');
    expect(schema.schema.required).toContain('gesamtkosten');
    expect(feld.type).toBe('array');
    expect(feld.items.additionalProperties).toBe(false);
    expect([...feld.items.required].sort()).toEqual(['betrag', 'bezeichnung', 'fundstelle', 'gruppe']);
    expect(Object.keys(feld.items.properties).sort()).toEqual(['betrag', 'bezeichnung', 'fundstelle', 'gruppe']);
    // Nur abschreiben, leer ohne Unterposten, und der Betrag als Text.
    expect(feld.description).toContain('nichts ausrechnen');
    expect(feld.description).toContain('Leer lassen, wenn das Blatt keine Unterposten nennt');
    expect(feld.items.properties.betrag.type).toEqual(['string', 'null']);
  });

  it('aendern an der Pruefung nichts: dieselben Proben, Zeilen und Befunde', () => {
    expect(pruefeMessdienst(paket({ gesamtkosten_posten: UNTERPOSTEN }))).toEqual(pruefeMessdienst(paket()));
  });

  it('werden nie zu einer Kostenzeile oder einem Betrag je Wohnung', () => {
    const mit = paket({ gesamtkosten_posten: UNTERPOSTEN });
    expect(paketzeilenAus(mit)).toEqual(paketzeilenAus(paket()));
    const kopf = {
      objekt_id: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null, zahlungsdatum: null,
      bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null, notiz: null,
    };
    const zeitraum = { von: '2024-01-01', bis: '2024-12-31' };
    const v = messdienstvorbelegungAus(pruefeMessdienst(mit).zeilen ?? [], kopf, zeitraum, [], null);
    expect(v).toEqual(messdienstvorbelegungAus(pruefeMessdienst(paket()).zeilen ?? [], kopf, zeitraum, [], null));
    // Eine Position je Gruppe, mit der Summe der Zeilen, nicht je Unterposten.
    expect(v?.entwurf.positionen).toHaveLength(1);
    expect(v?.entwurf.positionen[0].betrag_cent).toBe(726_435);
  });
});
