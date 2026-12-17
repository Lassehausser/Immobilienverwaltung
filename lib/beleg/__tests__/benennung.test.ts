// Wie ein abgelegtes Dokument heisst. → ADR 0113
//
// Die Regel ist rein und wird hier ohne Datenbank geprueft. Was sie NICHT
// entscheidet, ist Sicherheit: der Server setzt ein Feld auf null, wenn es
// fehlt oder unter SCHWELLE_KLAR liegt. Hier heisst null deshalb immer nur
// "steht nicht zur Verfuegung".

import { describe, expect, it } from 'vitest';
import {
  angabenFuerDenNamen, benenne, jahresangabe, type Benennungseingang, type Lesung,
} from '@/lib/beleg/benennung';
import type { Dokumentart } from '@/lib/beleg/feldverzeichnis';
import { SCHWELLE_KLAR } from '@/lib/vertrag';

function blatt(teil: Partial<Benennungseingang> = {}): Benennungseingang {
  return {
    id: teil.id ?? 'b1',
    dokumentart: 'mietvertrag',
    adresse: null,
    geschoss: null,
    hauptmieter: null,
    einheit: null,
    mehrere_einheiten: false,
    zeitraum: null,
    ...teil,
  };
}

function name(teil: Partial<Benennungseingang>): string {
  const eingang = blatt(teil);
  return benenne([eingang]).get(eingang.id)!;
}

describe('Der Regelfall: Art, Anschrift, Wohnung', () => {
  /* Vertrag und Anpassung haengen an einem Mietverhaeltnis und damit an einer
     Person: gesucht wird "der Vertrag von Frau Berger", und wo zwei Wohnungen
     im selben Geschoss liegen, unterscheidet "1. OG" nichts.
     → ADR 0150, ersetzt 0113 */
  it('nimmt beim Mietvertrag den Hauptmieter, wenn beides dasteht', () => {
    expect(name({ adresse: 'Grünleswiesen 21', geschoss: '1. OG', hauptmieter: 'Anna Meier' }))
      .toBe('Mietvertrag – Grünleswiesen 21 – Anna Meier');
  });

  it('nimmt bei der Mietanpassung ebenso den Hauptmieter', () => {
    expect(name({
      dokumentart: 'mietanpassung',
      adresse: 'Grünleswiesen 21',
      geschoss: '1. OG',
      hauptmieter: 'Anna Meier',
    })).toBe('Mietanpassung – Grünleswiesen 21 – Anna Meier');
  });

  it('weicht beim Mietvertrag auf das Geschoss aus, wenn der Mieter fehlt', () => {
    expect(name({ adresse: 'Grünleswiesen 21', geschoss: '1. OG' }))
      .toBe('Mietvertrag – Grünleswiesen 21 – 1. OG');
  });

  /* Jedes andere Blatt haengt am Haus. Dort bleibt das Geschoss vorn: es
     aendert sich nicht, wenn jemand auszieht, und zwei Blaetter derselben
     Wohnung gehoeren zusammen, auch ueber einen Mieterwechsel hinweg. Das ist
     die Regel aus ADR 0113, unveraendert.

     Geprueft an der Mahnung, und die steht hier nicht zufaellig: sie ist die
     einzige Art, die an einen Mieter gehen KANN und trotzdem draussen bleibt,
     weil sie ebenso von einem Lieferanten kommt. */
  it('nimmt bei jedem anderen Blatt das Geschoss, wenn beides dasteht', () => {
    expect(name({
      dokumentart: 'mahnung',
      adresse: 'Grünleswiesen 21',
      geschoss: '1. OG',
      hauptmieter: 'Anna Meier',
    })).toBe('Mahnung – Grünleswiesen 21 – 1. OG');
  });

  it('weicht bei jedem anderen Blatt auf den Hauptmieter aus', () => {
    expect(name({ dokumentart: 'mahnung', adresse: 'Grünleswiesen 21', hauptmieter: 'Anna Meier' }))
      .toBe('Mahnung – Grünleswiesen 21 – Anna Meier');
  });
});

describe('Fehlt ein Stueck, bleibt das andere stehen', () => {
  it('nennt nur die Anschrift, wenn die Wohnung fehlt', () => {
    expect(name({ adresse: 'Grünleswiesen 21' })).toBe('Mietvertrag – Grünleswiesen 21');
  });

  it('nennt nur den Mieter, wenn die Anschrift fehlt', () => {
    expect(name({ hauptmieter: 'Anna Meier' })).toBe('Mietvertrag – Anna Meier');
  });

  /* Das ist der Fall "zu unsicher gelesen": der Server hat beide Felder
     verworfen, und uebrig bleibt eine laufende Nummer. Sie ist immer noch
     besser als IMG_4821.jpg, weil sie wenigstens die Art nennt. */
  it('nummeriert durch, wenn weder Anschrift noch Mieter zu haben sind', () => {
    const belege = [
      blatt({ id: 'a' }),
      blatt({ id: 'b' }),
      blatt({ id: 'c', adresse: 'Grünleswiesen 21' }),
      blatt({ id: 'd' }),
    ];
    const namen = benenne(belege);
    expect(namen.get('a')).toBe('Mietvertrag 1');
    expect(namen.get('b')).toBe('Mietvertrag 2');
    /* Das benannte Blatt dazwischen zieht keine Nummer und laesst auch keine
       Luecke: nummeriert wird nur, was sonst keinen Namen haette. */
    expect(namen.get('c')).toBe('Mietvertrag – Grünleswiesen 21');
    expect(namen.get('d')).toBe('Mietvertrag 3');
  });

  it('zaehlt je Art getrennt', () => {
    const namen = benenne([
      blatt({ id: 'a', dokumentart: 'mietvertrag' }),
      blatt({ id: 'b', dokumentart: 'mietanpassung' }),
      blatt({ id: 'c', dokumentart: 'mietvertrag' }),
    ]);
    expect(namen.get('a')).toBe('Mietvertrag 1');
    expect(namen.get('b')).toBe('Mietanpassung 1');
    expect(namen.get('c')).toBe('Mietvertrag 2');
  });

  it('nennt ein Blatt ohne Einordnung schlicht Dokument', () => {
    expect(name({ dokumentart: null })).toBe('Dokument 1');
  });
});

describe('Rechnungen tragen immer eine Nummer', () => {
  /* Das haeufigste Blatt im Haus. Zwanzig Rechnungen derselben Anschrift
     waeren sonst zwanzigmal derselbe Name. */
  it('nummeriert auch dann, wenn die Anschrift dasteht', () => {
    const namen = benenne([
      blatt({ id: 'a', dokumentart: 'rechnung', adresse: 'Grünleswiesen 21' }),
      blatt({ id: 'b', dokumentart: 'rechnung', adresse: 'Grünleswiesen 21' }),
    ]);
    expect(namen.get('a')).toBe('Rechnung 1 – Grünleswiesen 21');
    expect(namen.get('b')).toBe('Rechnung 2 – Grünleswiesen 21');
  });

  it('nennt die Einheit, wenn dem Vermieter mehrere im Haus gehoeren', () => {
    expect(name({
      dokumentart: 'rechnung', adresse: 'Grünleswiesen 21',
      einheit: 'W2', mehrere_einheiten: true,
    })).toBe('Rechnung 1 – Grünleswiesen 21 – W2');
  });

  /* Bei einer einzigen Wohnung unterscheidet die Kennung nichts und macht den
     Namen nur laenger. */
  it('laesst die Einheit weg, wenn ihm nur eine gehoert', () => {
    expect(name({
      dokumentart: 'rechnung', adresse: 'Grünleswiesen 21',
      einheit: 'W2', mehrere_einheiten: false,
    })).toBe('Rechnung 1 – Grünleswiesen 21');
  });
});

describe('Die Betriebskostenabrechnung traegt ihr Jahr', () => {
  it('heisst Betriebskostenabrechnung und nicht wie in der Oberflaeche', () => {
    /* Dort steht "eigene Abrechnung", weil die Anzeige sie vom Messdienst
       unterscheiden muss. Im Namen waere das die falsche Auskunft. */
    expect(name({
      dokumentart: 'eigene_abrechnung', adresse: 'Grünleswiesen 21',
      zeitraum: { von: '2024-01-01', bis: '2024-12-31' },
    })).toBe('Betriebskostenabrechnung – Grünleswiesen 21 – 2024');
  });

  it('schreibt ein abweichendes Abrechnungsjahr zweistellig', () => {
    expect(name({
      dokumentart: 'eigene_abrechnung', adresse: 'Grünleswiesen 21',
      zeitraum: { von: '2024-07-01', bis: '2025-06-30' },
    })).toBe('Betriebskostenabrechnung – Grünleswiesen 21 – 24/25');
  });

  it('schiebt die Einheit vor das Jahr, wenn ihm mehrere gehoeren', () => {
    expect(name({
      dokumentart: 'eigene_abrechnung', adresse: 'Grünleswiesen 21',
      einheit: 'W2', mehrere_einheiten: true,
      zeitraum: { von: '2024-01-01', bis: '2024-12-31' },
    })).toBe('Betriebskostenabrechnung – Grünleswiesen 21 – W2 – 2024');
  });

  it('kommt ohne Jahr aus, wenn der Zeitraum fehlt', () => {
    expect(name({ dokumentart: 'eigene_abrechnung', adresse: 'Grünleswiesen 21' }))
      .toBe('Betriebskostenabrechnung – Grünleswiesen 21');
  });

  it('nummeriert, wenn weder Anschrift noch Zeitraum zu haben sind', () => {
    expect(name({ dokumentart: 'eigene_abrechnung' })).toBe('Betriebskostenabrechnung 1');
  });
});

describe('Das Jahr kommt aus dem Zeitraum und wird nicht gefragt', () => {
  it('nennt das Kalenderjahr vierstellig', () => {
    expect(jahresangabe('2024-01-01', '2024-12-31')).toBe('2024');
  });

  /* Auch ein verkuerzter Zeitraum innerhalb eines Jahres ist dieses Jahr —
     etwa bei einem Haus, das im Maerz gekauft wurde. */
  it('nennt auch einen Teilzeitraum im selben Jahr vierstellig', () => {
    expect(jahresangabe('2024-03-15', '2024-12-31')).toBe('2024');
  });

  it('nennt einen Zeitraum ueber den Jahreswechsel zweistellig', () => {
    expect(jahresangabe('2024-07-01', '2025-06-30')).toBe('24/25');
  });

  it('gibt null zurueck, wenn das Datum keines ist', () => {
    expect(jahresangabe('irgendwann', '2025-06-30')).toBeNull();
  });
});

// --- Die Angaben kommen aus dem, was gelesen wurde (Issue #473) -------------
//
// Der gepruefte Vorschlag eines Mietvertrags und einer Mietanpassung fuehrt
// weder Anschrift noch Geschoss, und `mieter` ist dort die Zahl der Mieter.
// Mit dem Vorschlag allein hiessen sie deshalb "Mietvertrag 1", "Mietvertrag 2"
// und nach der Uebernahme alle gleich nach dem Haus. ADR 0150 verlangt den
// Mieter; er steht in `gelesen`. Die Regeln aus ADR 0150 bleiben: die Schwelle,
// das zugeordnete Haus vorn, Nummern nur ohne Anschrift und Wohnung.

/** Eine Vertragslesung, wie sie in `beleg_extraktion` steht. */
function vertragslesung(teil: Partial<Lesung> = {}): Lesung {
  return {
    // So sieht der gepruefte Vorschlag aus: keine Anschrift, der Mieter als Zahl.
    vorschlag: { form: 'mietvertrag', mieter: 2, kaltmieteCent: 61_500 },
    gelesen: {
      dokumentart: 'mietvertrag',
      objekt_strasse: 'Beispielweg',
      objekt_hausnummer: '21',
      einheit_etage: '2. OG',
      einheit_lage: 'links',
      mieter: [
        { vorname: 'Anna', nachname: 'Meier', fundstelle: 'Anna Meier' },
        { vorname: 'Bernd', nachname: 'Klein', fundstelle: 'Bernd Klein' },
      ],
    },
    verankerung: {
      objekt_strasse: { minimum: 0.97 },
      objekt_hausnummer: { minimum: 0.97 },
      'mieter.1': { minimum: 0.95 },
    },
    ...teil,
  };
}

/** Der Name eines einzelnen Blattes aus seiner Lesung, wie `listeBelege` ihn bildet. */
function nameAus(
  dokumentart: Dokumentart | null,
  lesung: Lesung,
  anschriftDesHauses: string | null = null,
): string {
  const angaben = angabenFuerDenNamen(dokumentart, lesung, anschriftDesHauses, SCHWELLE_KLAR);
  const eingang: Benennungseingang = {
    id: 'b1', dokumentart, ...angaben, mehrere_einheiten: false,
  };
  return benenne([eingang]).get('b1')!;
}

describe('Mietvertrag und Mietanpassung heissen nach dem Mieter, auch ohne ihn im Vorschlag', () => {
  it('nimmt Anschrift und Hauptmieter aus dem Gelesenen', () => {
    expect(nameAus('mietvertrag', vertragslesung()))
      .toBe('Mietvertrag – Beispielweg 21 – Anna Meier');
  });

  it('tut dasselbe fuer die Mietanpassung', () => {
    const anpassung = vertragslesung({
      vorschlag: { form: 'mietanpassung', mieter: 1 },
      gelesen: {
        dokumentart: 'mietanpassung', objekt_strasse: 'Beispielweg', objekt_hausnummer: '21',
        einheit_lage: 'EG links', mieter: [{ vorname: 'Anna', nachname: 'Meier' }],
      },
    });
    expect(nameAus('mietanpassung', anpassung)).toBe('Mietanpassung – Beispielweg 21 – Anna Meier');
  });

  it('unterscheidet zwei Vertraege desselben Hauses, auch nach der Zuordnung', () => {
    // Der Fall aus Issue #473: vier Karten trugen denselben Namen.
    const zweite = vertragslesung({
      gelesen: { ...vertragslesung().gelesen, mieter: [{ vorname: 'Carla', nachname: 'Neu' }] },
    });
    const angaben = [vertragslesung(), zweite].map((l, i) => ({
      id: `v${i}`,
      dokumentart: 'mietvertrag' as const,
      ...angabenFuerDenNamen('mietvertrag', l, 'Beispielweg 21', SCHWELLE_KLAR),
      mehrere_einheiten: true,
    }));
    const namen = benenne(angaben);
    expect(namen.get('v0')).toBe('Mietvertrag – Beispielweg 21 – Anna Meier');
    expect(namen.get('v1')).toBe('Mietvertrag – Beispielweg 21 – Carla Neu');
  });

  it('nimmt die Anschrift des zugeordneten Hauses vor der gelesenen', () => {
    expect(nameAus('mietvertrag', vertragslesung(), 'Beispielweg 21 (2)'))
      .toBe('Mietvertrag – Beispielweg 21 (2) – Anna Meier');
  });

  it('laesst einen nachweislich schwach gelesenen Mieter weg und nimmt das Geschoss', () => {
    const lesung = vertragslesung({
      verankerung: { ...vertragslesung().verankerung, 'mieter.1': { minimum: 0.4 } },
    });
    expect(nameAus('mietvertrag', lesung)).toBe('Mietvertrag – Beispielweg 21 – 2. OG');
  });

  it('laesst eine schwach gelesene Anschrift weg', () => {
    const lesung = vertragslesung({
      verankerung: { ...vertragslesung().verankerung, objekt_strasse: { minimum: 0.5 } },
    });
    expect(nameAus('mietvertrag', lesung)).toBe('Mietvertrag – Anna Meier');
  });

  it('nimmt ein Feld ohne Verankerung, wie bisher', () => {
    // Ein Vertrag aus einer PDF mit Textebene hat keine Wortsicherheiten.
    expect(nameAus('mietvertrag', vertragslesung({ verankerung: null })))
      .toBe('Mietvertrag – Beispielweg 21 – Anna Meier');
  });

  it('nummeriert nur, wenn auch im Gelesenen weder Anschrift noch Wohnung stehen', () => {
    expect(nameAus('mietvertrag', vertragslesung({ gelesen: { dokumentart: 'mietvertrag', mieter: [] } })))
      .toBe('Mietvertrag 1');
  });

  it('laesst den Vorschlag vorgehen, wo er die Angabe fuehrt', () => {
    const lesung = vertragslesung({
      vorschlag: { form: 'mietvertrag', mieter: [{ vorname: 'Dora', nachname: 'Vorn' }], objekt_strasse: 'Am Hang' },
    });
    expect(nameAus('mietvertrag', lesung)).toBe('Mietvertrag – Am Hang 21 – Dora Vorn');
  });

  it('liest fuer jede andere Art weiter nur den Vorschlag', () => {
    // Die Erweiterung gilt den Arten am Mietverhaeltnis. Eine Rechnung traegt
    // ihre Nummer und die Anschrift aus dem Vorschlag oder dem Haus, wie bisher.
    const rechnung: Lesung = {
      vorschlag: { form: 'rechnung', lieferant: 'Beispiel GmbH' },
      gelesen: { objekt_strasse: 'Beispielweg', objekt_hausnummer: '21' },
      verankerung: null,
    };
    expect(nameAus('rechnung', rechnung)).toBe('Rechnung 1');
  });
});
