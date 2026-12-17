// Je Einheit zaehlt die neueste eigene Abrechnung (ADR 0271, Issue #633).
//
// Der Fall aus #633: Abrechnungen 2023 und 2024 desselben Objekts, beide
// ohne Pruefbildschirm uebernommen. Die Umlage zeigt nur 2024, und 2023 hielt
// den Wiedereinstieg fuer immer dort fest. Ohne Datenbank: die Regel ist rein,
// der Lader laeuft gegen einen Nachbau des Clients.

import { describe, expect, it } from 'vitest';
import { abgeloesteAbrechnungen, bezeichnungsform, type Abloesungsblatt } from '@/lib/abgeloest';
import { ladeAbgeloeste } from '@/lib/server/abgeloest';
import type { Angemeldet } from '@/lib/server/supabase';

function blatt(ueber: Partial<Abloesungsblatt> & { belegId: string }): Abloesungsblatt {
  return { objektId: 'haus', einheitId: 'eg', bis: '2024-12-31', uebernommen: true, ...ueber };
}

describe('abgeloesteAbrechnungen', () => {
  it('ohne Pruefbildschirm mit selbst erkannter Wohnung: abgeloest auch durch eine neuere ohne Wohnung (ADR 0335)', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'a2023', bis: '2023-12-31', ohneBlick: true }),
      blatt({ belegId: 'a2024', einheitId: null, bis: '2024-12-31', ohneBlick: true }),
    ]);
    expect(ab.get('a2023')).toBe(2024);
  });

  it('mit Pruefbildschirm und Wohnung: eine neuere ohne Wohnung loest sie weiter nicht ab', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'a2023', bis: '2023-12-31' }),
      blatt({ belegId: 'a2024', einheitId: null, bis: '2024-12-31', ohneBlick: true }),
    ]);
    expect(ab.has('a2023')).toBe(false);
  });

  it('2024 uebernommen loest 2023 derselben Einheit ab, uebernommen oder nicht', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'a2024' }),
      blatt({ belegId: 'a2023', bis: '2023-12-31' }),
      blatt({ belegId: 'a2022', bis: '2022-12-31', uebernommen: false }),
    ]);
    expect(ab).toEqual(new Map([['a2023', 2024], ['a2022', 2024]]));
  });

  it('die neueste selbst ist nie abgeloest', () => {
    expect(abgeloesteAbrechnungen([blatt({ belegId: 'a2024' })]).size).toBe(0);
  });

  /* ADR 0391 (#918), neue Entscheidung: eine offene neuere loest eine offene
     aeltere derselben bekannten Einheit ab. Bis zum 2026-10-16 stand hier
     „eine neuere, die noch nicht uebernommen ist, loest nichts ab“ mit
     `ab.size` 0. */
  it('eine offene neuere loest eine offene aeltere derselben Einheit ab (ADR 0391)', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'a2024', uebernommen: false }),
      blatt({ belegId: 'a2023', bis: '2023-12-31', uebernommen: false }),
    ]);
    expect(ab).toEqual(new Map([['a2023', 2024]]));
  });

  it('eine offene neuere loest keine uebernommene ab, und keine offene ohne Einheit (ADR 0391)', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'a2024', uebernommen: false }),
      blatt({ belegId: 'a2023', bis: '2023-12-31' }),
      blatt({ belegId: 'ohne2022', einheitId: null, bis: '2022-12-31', uebernommen: false }),
      blatt({ belegId: 'og2022', einheitId: 'og', bis: '2022-12-31', uebernommen: false }),
    ]);
    expect(ab.size).toBe(0);
  });

  it('eine offene ohne bekannte Einheit loest nichts ab (ADR 0391)', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'ohne2024', einheitId: null, uebernommen: false }),
      blatt({ belegId: 'a2023', bis: '2023-12-31', uebernommen: false }),
    ]);
    expect(ab.size).toBe(0);
  });

  it('eine andere Einheit loest nichts ab: 2023 ist dort die einzige', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'og2024', einheitId: 'og' }),
      blatt({ belegId: 'eg2023', bis: '2023-12-31' }),
    ]);
    expect(ab.size).toBe(0);
  });

  it('noch nicht uebernommen und ohne bekannte Einheit: nie abgeloest, sie bleibt im Pruefbildschirm', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'og2024', einheitId: 'og' }),
      blatt({ belegId: 'unbekannt2023', einheitId: null, bis: '2023-12-31', uebernommen: false }),
    ]);
    expect(ab.size).toBe(0);
  });

  it('ohne Pruefbildschirm uebernommen (immer ohne Einheit): es gilt das Objekt, wie fuer die Umlagepraxis', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'auto2024', einheitId: null }),
      blatt({ belegId: 'auto2023', einheitId: null, bis: '2023-12-31' }),
      blatt({ belegId: 'fremd2023', objektId: 'anderes', einheitId: null, bis: '2023-12-31' }),
    ]);
    expect(ab).toEqual(new Map([['auto2023', 2024]]));
  });

  it('eine uebernommene ohne Einheit loest keine mit Einheit ab', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'ohne2024', einheitId: null }),
      blatt({ belegId: 'eg2023', bis: '2023-12-31' }),
    ]);
    expect(ab.size).toBe(0);
  });

  it('zwei im selben Zeitraum loesen einander nicht ab (Mieterwechsel, ADR 0272)', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'vormieter' }),
      blatt({ belegId: 'nachmieter' }),
    ]);
    expect(ab.size).toBe(0);
  });

  it('ohne Zeitraum oder ohne Objekt und Einheit bleibt eine Abrechnung offen', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'a2024' }),
      blatt({ belegId: 'ohneZeit', bis: null, uebernommen: false }),
      blatt({ belegId: 'ohneAlles', objektId: null, einheitId: null, bis: '2023-12-31', uebernommen: false }),
    ]);
    expect(ab.size).toBe(0);
  });

  it('nennt das Jahr der juengsten, die abloest, nach dem Ende des Zeitraums', () => {
    const ab = abgeloesteAbrechnungen([
      blatt({ belegId: 'wj2025', bis: '2025-06-30' }),
      blatt({ belegId: 'a2024' }),
      blatt({ belegId: 'a2023', bis: '2023-12-31' }),
    ]);
    expect(ab.get('a2023')).toBe(2025);
    expect(ab.get('a2024')).toBe(2025);
  });
});

describe('bezeichnungsform', () => {
  it('vergleicht ohne Gross- und Kleinschreibung, Leerzeichen und Satzzeichen', () => {
    expect(bezeichnungsform('EG links')).toBe(bezeichnungsform('eg-links'));
    expect(bezeichnungsform('Whg. 2')).toBe('whg2');
    expect(bezeichnungsform(null)).toBe('');
  });
});

type Zeile = Record<string, unknown>;

/** Ein Nachbau des Clients, der die Filter selbst anwendet. Liest nur. */
function datenbank(tabellen: Record<string, Zeile[]>): Angemeldet {
  const client = {
    from(tabelle: string) {
      let zeilen = [...(tabellen[tabelle] ?? [])];
      const kette: Record<string, unknown> = {};
      const nimm = (f: (z: Zeile) => boolean) => { zeilen = zeilen.filter(f); return kette; };
      Object.assign(kette, {
        select: () => kette,
        order: () => kette,
        eq: (s: string, w: unknown) => nimm((z) => z[s] === w),
        in: (s: string, w: unknown[]) => nimm((z) => w.includes(z[s])),
        is: (s: string, w: unknown) => nimm((z) => (z[s] ?? null) === w),
        then: (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
          Promise.resolve({ data: zeilen, error: null }).then(fertig, fehlt),
      });
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

describe('ladeAbgeloeste', () => {
  const lesung = (bis: string, einheit: string | null) => ({
    form: 'eigene_abrechnung', bis, einheitBezeichnung: einheit,
  });

  it('der Fall aus #633: 2024 uebernommen, 2023 ungeprueft uebernommen und 2022 gar nicht', async () => {
    const ab = await ladeAbgeloeste(datenbank({
      beleg: [
        { id: 'b2024', objekt_id: 'haus', teil_von: null, geltende_art: 'eigene_abrechnung' },
        { id: 'b2023', objekt_id: 'haus', teil_von: null, geltende_art: 'eigene_abrechnung' },
        { id: 'b2022', objekt_id: 'haus', teil_von: null, geltende_art: 'eigene_abrechnung' },
        { id: 'seite2', objekt_id: 'haus', teil_von: 'b2022', geltende_art: 'eigene_abrechnung' },
        { id: 'vertrag', objekt_id: 'haus', teil_von: null, geltende_art: 'mietvertrag' },
      ],
      eigene_abrechnung: [
        { beleg_id: 'b2024', objekt_id: 'haus', einheit_id: 'eg', zeitraum_bis: '2024-12-31' },
        { beleg_id: 'b2023', objekt_id: 'haus', einheit_id: 'eg', zeitraum_bis: '2023-12-31' },
      ],
      einheit: [
        { id: 'eg', objekt_id: 'haus', bezeichnung: 'EG links' },
        { id: 'og', objekt_id: 'haus', bezeichnung: 'OG' },
      ],
      beleg_extraktion: [
        { beleg_id: 'b2022', vorschlag: lesung('2021-12-31', 'eg links'), erstellt_am: '1' },
        // Die juengste Lesung gilt.
        { beleg_id: 'b2022', vorschlag: lesung('2022-12-31', 'eg-links'), erstellt_am: '2' },
      ],
    }));
    expect(ab).toEqual(new Map([['b2023', 2024], ['b2022', 2024]]));
  });

  it('erkennt die Einheit einer nicht uebernommenen nur bei genau einem Treffer', async () => {
    const ab = await ladeAbgeloeste(datenbank({
      beleg: [
        { id: 'og2024', objekt_id: 'haus', teil_von: null, geltende_art: 'eigene_abrechnung' },
        { id: 'eg2023', objekt_id: 'haus', teil_von: null, geltende_art: 'eigene_abrechnung' },
      ],
      eigene_abrechnung: [
        { beleg_id: 'og2024', objekt_id: 'haus', einheit_id: 'og', zeitraum_bis: '2024-12-31' },
      ],
      einheit: [
        { id: 'eg', objekt_id: 'haus', bezeichnung: 'EG' },
        { id: 'og', objekt_id: 'haus', bezeichnung: 'OG' },
      ],
      beleg_extraktion: [{ beleg_id: 'eg2023', vorschlag: lesung('2023-12-31', 'EG'), erstellt_am: '1' }],
    }));
    // Die einzige Abrechnung der Einheit EG, nicht abgeloest durch die des OG.
    expect(ab).toEqual(new Map());
  });

  it('eine Abrechnung, deren Beleg nicht mehr als eigene Abrechnung gilt, loest nichts ab', async () => {
    const ab = await ladeAbgeloeste(datenbank({
      beleg: [
        { id: 'umgeordnet', objekt_id: 'haus', teil_von: null, geltende_art: 'messdienstabrechnung' },
        { id: 'b2023', objekt_id: 'haus', teil_von: null, geltende_art: 'eigene_abrechnung' },
      ],
      eigene_abrechnung: [
        { beleg_id: 'umgeordnet', objekt_id: 'haus', einheit_id: 'eg', zeitraum_bis: '2024-12-31' },
        { beleg_id: 'b2023', objekt_id: 'haus', einheit_id: 'eg', zeitraum_bis: '2023-12-31' },
      ],
      einheit: [{ id: 'eg', objekt_id: 'haus', bezeichnung: 'EG' }],
    }));
    expect(ab).toEqual(new Map());
  });

  /* ADR 0391 (#918): offene Blaetter ohne Objekt am Dokument tragen das
     Objekt, zu dem ihre Anschrift passt, und darin die Einheit. Eine
     Abrechnung im Archiv zaehlt nicht. */
  describe('offene Blaetter ohne Objekt (ADR 0391)', () => {
    const anschrift = { objektStrasse: 'Musterweg', objektHausnummer: '12', objektPlz: '12345', objektOrt: 'Musterstadt' };
    const objekt = [{ id: 'haus', strasse: 'Musterweg', hausnummer: '12', plz: '12345', ort: 'Musterstadt' }];
    const einheit = [{ id: 'eg', objekt_id: 'haus', bezeichnung: 'EG' }, { id: 'og', objekt_id: 'haus', bezeichnung: 'OG' }];
    const koepfe = (archiv: boolean) => [
      { id: 'o2025', objekt_id: null, teil_von: null, geltende_art: 'eigene_abrechnung', hinweis_antworten: {} },
      {
        id: 'o2024', objekt_id: null, teil_von: null, geltende_art: 'eigene_abrechnung',
        hinweis_antworten: {},
      },
      {
        id: 'fremd2026', objekt_id: null, teil_von: null, geltende_art: 'eigene_abrechnung',
        hinweis_antworten: archiv ? { abrechnung_archiv: { antwort: 'kein_objekt', am: '2026-10-16T10:00:00Z' } } : {},
      },
    ];
    const lesungen = [
      { beleg_id: 'o2025', vorschlag: { ...lesung('2025-12-31', 'EG'), ...anschrift }, erstellt_am: '1' },
      { beleg_id: 'o2024', vorschlag: { ...lesung('2024-12-31', 'EG'), ...anschrift }, erstellt_am: '1' },
      { beleg_id: 'fremd2026', vorschlag: { ...lesung('2026-12-31', 'EG'), ...anschrift }, erstellt_am: '1' },
    ];

    it('die offene 2025 loest die offene 2024 derselben Einheit ab, ueber die Anschrift', async () => {
      const ab = await ladeAbgeloeste(datenbank({ beleg: koepfe(true), objekt, einheit, beleg_extraktion: lesungen }));
      expect(ab).toEqual(new Map([['o2024', 2025]]));
    });

    it('ohne Archiv loest auch die juengste ab: der Vermerk ist, was sie herausnimmt', async () => {
      const ab = await ladeAbgeloeste(datenbank({ beleg: koepfe(false), objekt, einheit, beleg_extraktion: lesungen }));
      expect(ab).toEqual(new Map([['o2024', 2026], ['o2025', 2026]]));
    });

    /* Befund 5 der Durchsicht, der Fall von Haus A: im selben Abrechnungsjahr
       Mietpartei bis 30.06., Leerstand, Nachmieter ab 01.08. Abgeloest wird
       am Ende des Abrechnungszeitraums, nie am Ende des Nutzungszeitraums:
       keine der drei loest eine andere ab, nur die des Vorjahres faellt. */
    it('Mieterwechsel im selben Jahr: Vormieter, Leerstand und Nachmieter loesen einander nicht ab', async () => {
      const jahr = (id: string, nutzungVon: string, nutzungBis: string) => ({
        beleg_id: id, erstellt_am: '1',
        vorschlag: { ...lesung('2026-02-28', 'EG'), ...anschrift, von: '2025-03-01', nutzungVon, nutzungBis },
      });
      const kopf = (id: string) => ({ id, objekt_id: null, teil_von: null, geltende_art: 'eigene_abrechnung', hinweis_antworten: {} });
      const ab = await ladeAbgeloeste(datenbank({
        beleg: [kopf('vormieter'), kopf('leerstand'), kopf('nachmieter'), kopf('vorjahr')],
        objekt, einheit,
        beleg_extraktion: [
          jahr('vormieter', '2025-03-01', '2025-06-30'),
          jahr('leerstand', '2025-07-01', '2025-07-31'),
          jahr('nachmieter', '2025-08-01', '2026-02-28'),
          { beleg_id: 'vorjahr', erstellt_am: '1', vorschlag: { ...lesung('2025-02-28', 'EG'), ...anschrift } },
        ],
      }));
      expect(ab).toEqual(new Map([['vorjahr', 2026]]));
    });

    it('ohne passende Anschrift ist kein Objekt und keine Einheit bekannt, und nichts ist abgeloest', async () => {
      const fremd = [{ id: 'haus', strasse: 'Beispielweg', hausnummer: '3', plz: '54321', ort: 'Anderswo' }];
      const ab = await ladeAbgeloeste(datenbank({ beleg: koepfe(true), objekt: fremd, einheit, beleg_extraktion: lesungen }));
      expect(ab).toEqual(new Map());
    });
  });

  it('ohne eigene Abrechnung eine leere Abbildung', async () => {
    expect(await ladeAbgeloeste(datenbank({}))).toEqual(new Map());
  });
});
