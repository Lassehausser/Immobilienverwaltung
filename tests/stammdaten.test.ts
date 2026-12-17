// Objekte, Wohnungen und Mietverhaeltnisse ueber den Server, ADR 0064.
//
// Zwei Dinge werden hier geprueft, und sie sind verschieden:
//
//   Der Baum kommt so zurueck, wie er hineingegangen ist. Das ist die Zusage
//   an die Oberflaeche: sie schickt eine Schachtelung, die Datenbank fuehrt
//   fuenf Tabellen, und dazwischen darf nichts verloren gehen.
//
//   Die Trennung haelt auch hier. Jede neue Tabelle, die geschrieben wird,
//   braucht nach Regel 6 den Nachweis, dass B nicht sieht und nicht schreibt,
//   was A gehoert — hier neu fuer `mieter`, dessen Zugriffsregel mit
//   Migration 0018 entsteht.
//
// Gefahren wird gegen die Uebungsdatenbank, mit denselben Voraussetzungen wie
// tests/isolation.test.ts. Fehlen sie, wirft der Lauf, statt sich still zu
// ueberspringen (ADR 0024).

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  aendereObjekt, anhangsmeldung, einheitEntfernenFrage, ersetzeMietverhaeltnisse, genauBestaetigt, ladeObjektbaeume,
  legeObjektAn, loescheObjekt, maengel, ordneZuBestand,
} from '@/lib/server/stammdaten';
import type { Mietverhaeltniseingabe, Objektaenderung } from '@/lib/server/stammdaten';
import { beantworteZustimmung, legeAnpassungAn } from '@/lib/server/mietanpassung';
import type { Mietverhaeltnis } from '@/lib/vertrag';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
type Angemeldet = { client: SupabaseClient; benutzerId: string; email: string; token: string };
const konten = {
  a: { id: '', email: `stamm-a-${kennung}@example.invalid`, passwort: `S!${kennung}aaa` },
  b: { id: '', email: `stamm-b-${kennung}@example.invalid`, passwort: `S!${kennung}bbb` },
};
let alsA: Angemeldet;
let alsB: Angemeldet;

/**
 * Ein vollstaendiges Objekt mit einer Wohnung und einem Mietverhaeltnis.
 *
 * Die Namen sind erfunden. Bis Stufe B aus ADR 0016 stehen in der
 * Uebungsdatenbank keine echten — die Zugriffsregel aus Migration 0018 erlaubt
 * das Schreiben, sie hebt die Stufe nicht auf.
 */
function beispiel(bezeichnung: string): Objektaenderung {
  return {
    bezeichnung,
    strasse: 'Uebungsweg', hausnummer: '7', plz: '34117', ort: 'Uebungsstadt',
    heizungsart: 'zentral_gas',
    warmwasser_verbunden: true,
    verbrauchsanteil_heizung: 0.7,
    verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true,
    baujahr: 1974,
    ist_weg: false,
    miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 1,
    wirtschaftsjahr_beginn_tag: 1,
    einheiten: [
      {
        bezeichnung: 'Einheit 1',
        etage: 'EG', wohnflaeche_m2: 76, miteigentumsanteil: null, zimmer: 3,
        nutzungsart: 'wohnen', wird_vermietet: true, hat_feuerstaette: false,
        mietverhaeltnisse: [
          {
            bezeichnung: 'EG links',
            hauptmieter: { vorname: 'Erfunden', nachname: 'Beispielmieter' },
            beginn: '2024-01-01', ende: null,
            kaltmiete_cent: 65_000, kaution_cent: 195_000,
            vorauszahlungen: [
              { gueltig_ab: '2024-01-01', betriebskosten_cent: 15_000, heizkosten_cent: 8_000 },
              { gueltig_ab: '2025-01-01', betriebskosten_cent: 17_000, heizkosten_cent: 9_000 },
            ],
            personenzahlen: [{ gueltig_ab: '2024-01-01', personen_hundertstel: 200 }],
          },
        ],
      },
      {
        bezeichnung: 'Einheit 2',
        etage: 'OG', wohnflaeche_m2: 104, miteigentumsanteil: null, zimmer: 4,
        nutzungsart: 'wohnen', wird_vermietet: false, hat_feuerstaette: true,
        mietverhaeltnisse: [],
      },
    ],
  };
}

async function melde(seite: 'a' | 'b'): Promise<Angemeldet> {
  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const an = await client.auth.signInWithPassword({
    email: konten[seite].email, password: konten[seite].passwort,
  });
  if (an.error) throw new Error(`Anmeldung ${seite}: ${an.error.message}`);
  return { client, benutzerId: konten[seite].id, email: konten[seite].email, token: an.data.session?.access_token ?? '' };
}

beforeAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[seite].email, password: konten[seite].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${seite}: ${error.message}`);
    konten[seite].id = data.user.id;
    const pf = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Stammdaten ${seite.toUpperCase()}` });
    if (pf.error) throw new Error(`Profil ${seite}: ${pf.error.message}`);
  }
  alsA = await melde('a');
  alsB = await melde('b');
}, 30_000);

afterAll(async () => {
  if (!laufen) return;
  for (const seite of ['a', 'b'] as const) {
    if (konten[seite].id) await dienst!.auth.admin.deleteUser(konten[seite].id);
  }
});

describe('Maengel werden alle auf einmal gemeldet', () => {
  /* Zwei fehlende Angaben, zwei Saetze. Die Besetzung hat zweimal gewechselt,
     und beide Male aus demselben Grund: bis zum 2026-09-19 standen hier
     Bezeichnung und Gesamtflaeche (mit ADR 0123 entfallen), danach
     Bezeichnung und Heizungsart (mit ADR 0149 keine Pflicht mehr). Jetzt
     traegt das Wirtschaftsjahr die zweite Stelle — es ist die letzte Angabe
     am Haus, die ohne Vorgabewert verlangt wird. */
  it('nennt jede fehlende Pflichtangabe', () => {
    const schlecht = {
      ...beispiel('ohne'),
      bezeichnung: '',
      wirtschaftsjahr_beginn_monat: null as never,
    };
    const gefunden = maengel(schlecht);
    expect(gefunden.length).toBeGreaterThan(1);
    expect(gefunden.join(' ')).toContain('Bezeichnung');
    expect(gefunden.join(' ')).toContain('Wirtschaftsjahres');
  });

  /* Die Gegenprobe zur Zeile darueber, und der eigentliche Gegenstand von
     ADR 0149: eine fehlende Heizungsart haelt das Speichern nicht mehr auf.
     Sie steht in keinem Mietvertrag, und kein Rechenweg liest sie — gemeldet
     wird sie als offener Punkt am Haus, nicht als Absage. */
  it('laesst eine fehlende Heizungsart durch', () => {
    const ohne = { ...beispiel('ohneheizung'), heizungsart: null as never };
    expect(maengel(ohne).join(' ')).not.toContain('Heizungsart');
  });

  // Der Check steht auch am Schema (§ 7 HeizkostenV, 0,50 bis 0,70). Hier
  // noch einmal, damit die Absage einen Satz nennt statt eines Constraints.
  it('weist einen Verbrauchsanteil ausserhalb der Spanne ab', () => {
    const e = { ...beispiel('spanne'), verbrauchsanteil_heizung: 0.9 };
    expect(maengel(e).join(' ')).toContain('0,50 und 0,70');
  });

  it('verlangt Vor- und Nachname des Hauptmieters', () => {
    const e = beispiel('mieter');
    e.einheiten[0].mietverhaeltnisse[0].hauptmieter = { vorname: 'Nur', nachname: '' };
    expect(maengel(e).join(' ')).toContain('Hauptmieters');
  });

  it('weist ein Ende vor dem Beginn ab', () => {
    const e = beispiel('zeit');
    e.einheiten[0].mietverhaeltnisse[0].ende = '2023-06-30';
    expect(maengel(e).join(' ')).toContain('Mietende liegt vor dem Mietbeginn');
  });

  /* Die Mieterliste aus ADR 0142. Steht sie da, hat sie Vorrang, und geprueft
     wird sie statt `hauptmieter` — sonst waere ein Feld Pflicht, das gar nicht
     mehr geschrieben wird. Issue #95. */
  it('prueft die Liste statt des einzelnen, wenn sie dasteht', () => {
    const e = beispiel('liste');
    const mv = e.einheiten[0].mietverhaeltnisse[0];
    mv.hauptmieter = { vorname: '', nachname: '' };
    mv.mieter = [
      { vorname: 'Anna', nachname: 'Schmidt', rolle: 'hauptmieter' },
      { vorname: 'Bernd', nachname: 'Schmidt', rolle: 'mitmieter' },
    ];
    expect(maengel(e)).toEqual([]);
  });

  it('verlangt den Namen jedes Mieters der Liste', () => {
    const e = beispiel('liste-luecke');
    const mv = e.einheiten[0].mietverhaeltnisse[0];
    mv.mieter = [
      { vorname: 'Anna', nachname: 'Schmidt', rolle: 'hauptmieter' },
      { vorname: 'Bernd', nachname: '', rolle: 'mitmieter' },
    ];
    expect(maengel(e).join(' ')).toContain('2. Mieters');
  });

  it('verlangt mindestens einen Hauptmieter', () => {
    // Sonst gibt es niemanden, den `hauptmieter` beim Lesen nennen koennte,
    // und auf der Freigabekarte stuende der Mitmieter als Hauptmieter.
    const e = beispiel('nur-mit');
    e.einheiten[0].mietverhaeltnisse[0].mieter = [
      { vorname: 'Bernd', nachname: 'Klein', rolle: 'mitmieter' },
    ];
    expect(maengel(e).join(' ')).toContain('Hauptmieter sein');
  });

  it('weist eine unbekannte Rolle ab', () => {
    const e = beispiel('rolle');
    e.einheiten[0].mietverhaeltnisse[0].mieter = [
      { vorname: 'Anna', nachname: 'Schmidt', rolle: 'untermieter' as never },
    ];
    expect(maengel(e).join(' ')).toContain('Rolle');
  });

  /* Ein Anteil mit Komma ist zulaessig, aber hoechstens auf vier Stellen:
     die Spalte ist numeric(12,4), und Postgres runde eine fuenfte still weg.
     Issue #482. */
  it('laesst einen Miteigentumsanteil mit vier Stellen nach dem Komma durch', () => {
    const e = beispiel('anteil-vier');
    e.einheiten[0].miteigentumsanteil = 207.1235;
    expect(maengel(e)).toEqual([]);
  });

  it('weist einen Miteigentumsanteil mit fuenf Stellen nach dem Komma ab', () => {
    const e = beispiel('anteil-fuenf');
    e.einheiten[0].miteigentumsanteil = 207.12345;
    expect(maengel(e).join(' ')).toContain('207,12345 hat mehr als vier Stellen nach dem Komma');
  });

  /* Wie die Wohnflaeche: eine negative Zahl ist kein Anteil. Durchsicht von
     #509 (2026-09-30); vorher stand sie beim Rechnen still als fehlend da. */
  it('weist einen negativen Miteigentumsanteil ab, null nicht', () => {
    const e = beispiel('anteil-negativ');
    e.einheiten[0].miteigentumsanteil = -207.5;
    expect(maengel(e).join(' ')).toContain('der Miteigentumsanteil ist -207,5. Ein Anteil ist nie negativ.');
    const n = beispiel('anteil-null');
    n.einheiten[0].miteigentumsanteil = 0;
    expect(maengel(n)).toEqual([]);
  });

  it('laesst ein vollstaendiges Objekt durch', () => {
    expect(maengel(beispiel('gut'))).toEqual([]);
  });
});




// Welche gespeicherte Zeile welche Eingabe meint. Rein, ohne Datenbank.
// → ADR 0191
describe('Ein gespeichertes Mietverhaeltnis wird wiedererkannt', () => {
  const bestand = [
    { id: 'a', beginn: '2020-01-01' },
    { id: 'b', beginn: '2023-04-01' },
  ];

  it('am Beginn, wenn die Eingabe keine Kennung traegt', () => {
    expect(ordneZuBestand(bestand, [{ beginn: '2023-04-01' }, { beginn: '2020-01-01' }])).toEqual({
      paare: [{ id: 'b', index: 0 }, { id: 'a', index: 1 }], neu: [], weg: [],
    });
  });

  it('an der Kennung, auch wenn sich der Beginn geaendert hat', () => {
    expect(ordneZuBestand(bestand, [{ id: 'b', beginn: '2023-05-01' }, { beginn: '2020-01-01' }])).toEqual({
      paare: [{ id: 'b', index: 0 }, { id: 'a', index: 1 }], neu: [], weg: [],
    });
  });

  it('haelt einen geaenderten Beginn ohne Kennung fuer ein neues Mietverhaeltnis', () => {
    expect(ordneZuBestand(bestand, [{ beginn: '2020-01-01' }, { beginn: '2023-05-01' }])).toEqual({
      paare: [{ id: 'a', index: 0 }], neu: [1], weg: ['b'],
    });
  });

  it('nennt ohne Gegenstueck, was in der Liste fehlt', () => {
    expect(ordneZuBestand(bestand, [])).toEqual({ paare: [], neu: [], weg: ['a', 'b'] });
  });

  // ADR 0270, Issue #631.
  describe('am Hauptmieter, wenn Kennung und Beginn nicht passen', () => {
    const mitNamen = [
      { id: 'a', beginn: '2010-01-01', name: 'Otto Vormieter' },
      { id: 'b', beginn: '2019-03-01', name: 'Erika Muster' },
    ];

    it('ein berichtigter Beginn bleibt dasselbe Mietverhaeltnis', () => {
      expect(ordneZuBestand(mitNamen, [
        { beginn: '2010-01-01', name: 'Otto Vormieter' },
        { beginn: '2019-08-01', name: 'erika  MUSTER' },
      ])).toEqual({ paare: [{ id: 'a', index: 0 }, { id: 'b', index: 1 }], neu: [], weg: [] });
    });

    it('Beginn und Hauptmieter geaendert: ein neues, das alte ohne Gegenstueck', () => {
      expect(ordneZuBestand(mitNamen, [
        { beginn: '2010-01-01', name: 'Otto Vormieter' },
        { beginn: '2024-07-01', name: 'Neue Person' },
      ])).toEqual({ paare: [{ id: 'a', index: 0 }], neu: [1], weg: ['b'] });
    });

    it('zwei gleiche Namen unter den Offenen: nicht geraten', () => {
      const zwei = [
        { id: 'a', beginn: '2010-01-01', name: 'Erika Muster' },
        { id: 'b', beginn: '2019-03-01', name: 'Erika Muster' },
      ];
      expect(ordneZuBestand(zwei, [{ beginn: '2019-08-01', name: 'Erika Muster' }]))
        .toEqual({ paare: [], neu: [0], weg: ['a', 'b'] });
    });

    it('der Beginn geht vor: ein unveraendertes Mietverhaeltnis desselben Mieters bleibt seines', () => {
      const zwei = [
        { id: 'a', beginn: '2010-01-01', name: 'Erika Muster' },
        { id: 'b', beginn: '2019-03-01', name: 'Erika Muster' },
      ];
      expect(ordneZuBestand(zwei, [
        { beginn: '2010-01-01', name: 'Erika Muster' },
        { beginn: '2019-08-01', name: 'Erika Muster' },
      ])).toEqual({ paare: [{ id: 'a', index: 0 }, { id: 'b', index: 1 }], neu: [], weg: [] });
    });

    it('ohne Namen auf einer Seite zaehlt der Name nicht', () => {
      expect(ordneZuBestand([{ id: 'b', beginn: '2019-03-01' }], [{ beginn: '2019-08-01', name: 'Erika Muster' }]))
        .toEqual({ paare: [], neu: [0], weg: ['b'] });
      expect(ordneZuBestand(mitNamen.slice(1), [{ beginn: '2019-08-01', name: '  ' }]))
        .toEqual({ paare: [], neu: [0], weg: ['b'] });
    });
  });

  it('nennt in der Absage das Mietverhaeltnis an seinem Beginn und was daran haengt', () => {
    const meldung = anhangsmeldung([
      { beginn: '2023-04-01', was: ['3 erfasste Zahlungen', 'eine Mietanpassung'] },
    ]);
    expect(meldung).toContain('Gespeichert wurde nichts.');
    expect(meldung).toContain('Das Mietverhältnis ab 01.04.2023 hat 3 erfasste Zahlungen und eine Mietanpassung.');
  });
});

// ADR 0493: die Frage vor dem Entfernen einer Wohnung mit Mietverhaeltnis.
describe('Die Frage vor dem Entfernen einer Wohnung', () => {
  const mv = (einheit: string, einheitId: string, mieter: string[], beginn = '2024-01-01') => ({
    schluessel: `${einheitId}-mv:abc`, mietverhaeltnis_id: `${einheitId}-mv`, einheit_id: einheitId, einheit,
    beginn, ende: null, mieter, mieterIds: mieter.map((m) => `id-${m}`),
  });

  it('nennt die Mieter, bei einer Wohnung ohne ihren Namen', () => {
    const f = einheitEntfernenFrage([mv('EG', 'e1', ['Anna Muster', 'Bernd Muster'])]);
    expect(f).toMatchObject({ ok: false, code: 'einheit_entfernen_frage', kennung: 'einheit_entfernen_bestaetigen' });
    expect(f.meldung).toBe('Damit wird das Mietverhältnis mit Anna Muster und Bernd Muster entfernt. Bestätigen Sie das Entfernen.');
    expect(f.mietverhaeltnisse[0]).not.toHaveProperty('mieterIds');
  });

  it('nennt bei mehreren Wohnungen die Wohnung, ohne Namen den Beginn', () => {
    const f = einheitEntfernenFrage([mv('EG', 'e1', ['Anna Muster']), mv('OG', 'e2', [], '2023-04-01')]);
    expect(f.meldung).toBe('Damit werden die Mietverhältnisse mit Anna Muster (EG) und ab 01.04.2023 (OG) entfernt. Bestätigen Sie das Entfernen.');
  });

  it('gilt nur, wenn die Bestaetigung genau diese Schluessel nennt', () => {
    expect(genauBestaetigt(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(genauBestaetigt(['a', 'b'], ['a'])).toBe(false);
    expect(genauBestaetigt(['a'], ['a', 'c'])).toBe(false);
    expect(genauBestaetigt(['a'], undefined)).toBe(false);
    expect(genauBestaetigt(['a'], 'a')).toBe(false);
    expect(genauBestaetigt(['a'], [1])).toBe(false);
  });
});

describe.runIf(laufen)('Der Baum kommt zurueck, wie er hineingegangen ist', () => {
  let objektId = '';

  it('legt Objekt, Wohnungen, Mietverhaeltnis und Stufen an', async () => {
    const angelegt = await legeObjektAn(alsA, beispiel(`Baum ${kennung}`));
    if (!angelegt.ok) throw new Error(`Nicht angelegt: ${angelegt.meldung}`);
    objektId = angelegt.objekt.id;

    const o = angelegt.objekt;
    expect(o.bezeichnung).toBe(`Baum ${kennung}`);
    expect(o.wirtschaftsjahr_beginn_monat).toBe(1);
    expect(o.einheiten).toHaveLength(2);

    const eins = o.einheiten.find((e) => e.bezeichnung === 'Einheit 1')!;
    expect(eins.wohnflaeche_m2).toBe(76);
    expect(eins.hat_feuerstaette).toBe(false);
    expect(eins.mietverhaeltnisse).toHaveLength(1);

    const mv = eins.mietverhaeltnisse[0];
    expect(mv.kaltmiete_cent).toBe(65_000);

    /* Seit ADR 0142 traegt `Mieter` drei freiwillige Kontaktfelder, und
       `ersterHauptmieter` gibt **immer** dieselbe Form zurueck — fuenf Felder,
       die nicht angegebenen als null. Das Beispiel oben nennt keine, also
       stehen alle drei auf null. Hier ausgeschrieben statt mit
       `toMatchObject` gelockert: die Form ist die Zusage an die Oberflaeche,
       und eine gelockerte Probe bemerkt es nicht, wenn ein Feld verschwindet. */
    expect(mv.hauptmieter).toEqual({
      vorname: 'Erfunden', nachname: 'Beispielmieter',
      iban: null, email: null, telefon: null,
    });

    /* Und die Liste daneben, die seit ADR 0142 mitkommt: derselbe Mensch,
       mit seiner Rolle. `hauptmieter` ist ihr erster Eintrag der Rolle
       `hauptmieter` und keine zweite Quelle. */
    expect(mv.mieter).toEqual([{
      vorname: 'Erfunden', nachname: 'Beispielmieter',
      iban: null, email: null, telefon: null, rolle: 'hauptmieter',
    }]);

    expect(mv.personenzahlen[0].personen_hundertstel).toBe(200);
  });

  // Die Oberflaeche erhebt Stichtage, nicht Zeitraeume: der Vermieter weiss,
  // ab wann etwas gilt, nicht bis wann. Das Ende leitet der Server ab.
  it('setzt gueltig_bis auf den Tag vor der naechsten Stufe', async () => {
    const alle = await ladeObjektbaeume(alsA);
    if (!alle.ok) throw new Error(alle.meldung);
    const mv = alle.objekte.find((o) => o.id === objektId)!
      .einheiten.find((e) => e.bezeichnung === 'Einheit 1')!.mietverhaeltnisse[0];

    const stufen = [...mv.vorauszahlungen].sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab));
    expect(stufen).toHaveLength(2);
    expect(stufen[0].gueltig_bis).toBe('2024-12-31');
    expect(stufen[1].gueltig_bis).toBeNull();
  });

  it('behaelt beim Aendern die Kennung der Wohnung und ihre Mietverhaeltnisse', async () => {
    const vorher = await ladeObjektbaeume(alsA);
    if (!vorher.ok) throw new Error(vorher.meldung);
    const alt = vorher.objekte.find((o) => o.id === objektId)!;
    const eins = alt.einheiten.find((e) => e.bezeichnung === 'Einheit 1')!;

    const geaendert = await aendereObjekt(alsA, objektId, {
      ...beispiel(`Baum ${kennung} berichtigt`),
      einheiten: [
        { ...beispiel('x').einheiten[0], id: eins.id, zimmer: 4, mietverhaeltnisse: [] },
      ],
    });
    if (!geaendert.ok) throw new Error(`Nicht geaendert: ${geaendert.meldung}`);

    const jetzt = geaendert.objekt.einheiten.find((e) => e.id === eins.id)!;
    expect(geaendert.objekt.bezeichnung).toBe(`Baum ${kennung} berichtigt`);
    expect(jetzt.zimmer).toBe(4);
    // Der Kern der Sache: die Wohnung ist dieselbe Zeile geblieben, und ihr
    // Mietverhaeltnis haengt noch daran. Ein Loeschen und Neuanlegen haette es
    // mitgenommen — und mit ihm jede Abrechnungsposition.
    expect(jetzt.mietverhaeltnisse).toHaveLength(1);
    // Die zweite Wohnung stand nicht in der Liste und ist deshalb weg.
    expect(geaendert.objekt.einheiten).toHaveLength(1);
  });

  it('loescht keine Wohnung mit Mietverhaeltnis ohne Bestaetigung, die die Mieter nennt', async () => {
    // ADR 0493 (vorher ADR 0121). Die Kaskade des Schemas naehme das
    // Mietverhaeltnis samt seinen Zeitreihen mit; ohne Bestaetigung, oder mit
    // einer, die nicht genau dieses nennt, wird gefragt und nichts
    // geschrieben, auch nicht die neue Bezeichnung des Hauses.
    const vorher = await ladeObjektbaeume(alsA);
    if (!vorher.ok) throw new Error(vorher.meldung);
    const alt = vorher.objekte.find((o) => o.id === objektId)!;

    const versuch = await aendereObjekt(alsA, objektId, {
      ...beispiel(`Baum ${kennung} ohne Wohnungen`),
      einheiten: [],
    });
    expect(versuch.ok).toBe(false);
    if (versuch.ok) return;
    expect(versuch.code).toBe('einheit_entfernen_frage');
    expect(versuch.meldung).toBe('Damit wird das Mietverhältnis mit Erfunden Beispielmieter entfernt. Bestätigen Sie das Entfernen.');
    const gefragt = 'mietverhaeltnisse' in versuch ? versuch.mietverhaeltnisse : [];
    expect(gefragt.map((m) => [m.einheit, m.mieter, m.beginn])).toEqual([
      ['Einheit 1', ['Erfunden Beispielmieter'], '2024-01-01'],
    ]);

    // Eine Bestaetigung, die etwas anderes nennt, gilt nicht.
    const falsch = await aendereObjekt(alsA, objektId, {
      ...beispiel(`Baum ${kennung} ohne Wohnungen`),
      einheiten: [],
      entfernen_bestaetigt: [`${gefragt[0].mietverhaeltnis_id}:0000000000000000`],
    });
    expect(falsch).toMatchObject({ ok: false, code: 'einheit_entfernen_frage' });

    const nachher = await ladeObjektbaeume(alsA);
    if (!nachher.ok) throw new Error(nachher.meldung);
    const jetzt = nachher.objekte.find((o) => o.id === objektId)!;
    expect(jetzt.bezeichnung).toBe(alt.bezeichnung);
    expect(jetzt.einheiten).toHaveLength(alt.einheiten.length);
    expect(jetzt.einheiten[0].mietverhaeltnisse).toHaveLength(1);
  });

  // ADR 0331, Issue #933: was in der Liste fehlt, bleibt stehen.
  it('laesst ein Mietverhaeltnis stehen, das in der Liste fehlt', async () => {
    const vorher = await ladeObjektbaeume(alsA);
    if (!vorher.ok) throw new Error(vorher.meldung);
    const eins = vorher.objekte.find((o) => o.id === objektId)!.einheiten[0];
    expect(eins.mietverhaeltnisse).toHaveLength(1);

    const gespeichert = await ersetzeMietverhaeltnisse(alsA, eins.id, []);
    if (!gespeichert.ok) throw new Error(gespeichert.meldung);
    const danach = gespeichert.objekte.find((o) => o.id === objektId)!.einheiten[0].mietverhaeltnisse;
    expect(danach.map((m) => m.id)).toEqual(eins.mietverhaeltnisse.map((m) => m.id));
  });

  it('ersetzt die Mietverhaeltnisse einer Wohnung, wenn das alte ausdruecklich entfernt wird', async () => {
    const vorher = await ladeObjektbaeume(alsA);
    if (!vorher.ok) throw new Error(vorher.meldung);
    const eins = vorher.objekte.find((o) => o.id === objektId)!.einheiten[0];

    const ersetzt = await ersetzeMietverhaeltnisse(alsA, eins.id, [
      ...eins.mietverhaeltnisse.map((m) => ({ id: m.id, entfernen: true as const })),
      {
        bezeichnung: 'neu',
        hauptmieter: { vorname: 'Zweiter', nachname: 'Beispielmieter' },
        beginn: '2026-01-01', ende: null,
        kaltmiete_cent: 70_000, kaution_cent: 0,
        vorauszahlungen: [{ gueltig_ab: '2026-01-01', betriebskosten_cent: 18_000, heizkosten_cent: 0 }],
        personenzahlen: [{ gueltig_ab: '2026-01-01', personen_hundertstel: 100 }],
      },
    ]);
    if (!ersetzt.ok) throw new Error(`Nicht ersetzt: ${ersetzt.meldung}`);

    const mvs = ersetzt.objekte.find((o) => o.id === objektId)!.einheiten[0].mietverhaeltnisse;
    expect(mvs).toHaveLength(1);
    expect(mvs[0].hauptmieter.nachname).toBe('Beispielmieter');
    expect(mvs[0].beginn).toBe('2026-01-01');
  });

  it('loescht das Objekt mit allem, was daran haengt', async () => {
    const weg = await loescheObjekt(alsA, objektId);
    expect(weg.ok).toBe(true);

    const alle = await ladeObjektbaeume(alsA);
    if (!alle.ok) throw new Error(alle.meldung);
    expect(alle.objekte.find((o) => o.id === objektId)).toBeUndefined();

    // Die Kaskade des Schemas nimmt die Wohnungen mit. Ohne diese Zusage
    // koennte eine verwaiste Zeile stehenbleiben, die niemand mehr sieht,
    // weil sie zu keinem Objekt gehoert.
    const einheiten = await alsA.client.from('einheit').select('id').eq('objekt_id', objektId);
    expect(einheiten.data).toEqual([]);
  });
});


/**
 * Die Eingabe, die die Erfassungsmaske aus einem gelesenen Mietverhaeltnis
 * zurueckschickt: ohne Kennung, die Kaltmiete als Reihe mit der sonstigen
 * Miete je Stufe, die Liste der mitvermieteten Sachen nicht.
 */
function wieDieMaske(mv: Mietverhaeltnis, aenderung: Partial<Mietverhaeltniseingabe> = {}): Mietverhaeltniseingabe {
  return {
    bezeichnung: '',
    hauptmieter: mv.hauptmieter,
    mieter: mv.mieter,
    beginn: mv.beginn,
    ende: mv.ende,
    sonstige_miete_bezeichnung: mv.sonstige_miete_bezeichnung,
    kaltmiete_cent: 0,
    kaltmieten: (mv.kaltmieten ?? []).map((k) => ({
      gueltig_ab: k.gueltig_ab, betrag_cent: k.betrag_cent, sonstige_miete_cent: k.sonstige_miete_cent,
    })),
    kaution_cent: mv.kaution_cent,
    vorauszahlungen: mv.vorauszahlungen.map((v) => ({
      gueltig_ab: v.gueltig_ab, betriebskosten_cent: v.betriebskosten_cent, heizkosten_cent: v.heizkosten_cent,
    })),
    personenzahlen: mv.personenzahlen.map((p) => ({
      gueltig_ab: p.gueltig_ab, personen_hundertstel: p.personen_hundertstel,
    })),
    ...aenderung,
  };
}

// Bis zum 2026-09-23 hat jedes Speichern die Mietverhaeltnisse einer Wohnung
// geloescht und neu angelegt. Die Kaskade des Schemas nahm dabei erfasste
// Zahlungen, Mietanpassungen und die Betraege fuer Garage und Keller still mit,
// und eine Mietanpassung setzte die Garage ab ihrem Stichtag auf nichts.
// → ADR 0191
describe.runIf(laufen)('Was erfasst ist, geht beim Speichern nicht verloren', () => {
  let objektId = '';
  let einheitId = '';
  let mvId = '';

  async function lade(): Promise<Mietverhaeltnis> {
    const alle = await ladeObjektbaeume(alsA);
    if (!alle.ok) throw new Error(alle.meldung);
    const einheit = alle.objekte.find((o) => o.id === objektId)!.einheiten.find((e) => e.id === einheitId)!;
    expect(einheit.mietverhaeltnisse).toHaveLength(1);
    return einheit.mietverhaeltnisse[0];
  }

  beforeAll(async () => {
    // Eine eigene Hausnummer: dieses Objekt bleibt stehen, weil es sich mit
    // seinen Zahlungen nicht loeschen laesst, und die Anschrift aus
    // `beispiel` braucht der naechste Block frei (ADR 0147).
    const o = { ...beispiel(`Geschichte ${kennung}`), hausnummer: '9' };
    const mv = o.einheiten[0].mietverhaeltnisse[0];
    // Wie die Maske: die Garage steht als sonstige Miete je Stufe.
    o.einheiten[0].mietverhaeltnisse[0] = {
      ...mv,
      kaltmiete_cent: 0,
      kaltmieten: [{ gueltig_ab: '2024-01-01', betrag_cent: 65_000, sonstige_miete_cent: 4_500 }],
      sonstige_miete_bezeichnung: 'Garage',
    };
    const angelegt = await legeObjektAn(alsA, o);
    if (!angelegt.ok) throw new Error(`Nicht angelegt: ${angelegt.meldung}`);
    objektId = angelegt.objekt.id;
    einheitId = angelegt.objekt.einheiten.find((e) => e.bezeichnung === 'Einheit 1')!.id;
    mvId = angelegt.objekt.einheiten.find((e) => e.id === einheitId)!.mietverhaeltnisse[0].id;

    const zahlung = await alsA.client.from('zahlung').insert({
      benutzer_id: konten.a.id, mietverhaeltnis_id: mvId, datum: '2024-02-01',
      betrag_cent: 92_500, art: 'miete',
    });
    if (zahlung.error) throw new Error(`Zahlung: ${zahlung.error.message}`);
  }, 40_000);

  it('legt die Garage aus der sonstigen Miete je Stufe an', async () => {
    const mv = await lade();
    expect(mv.mietsachen).toEqual([
      { art_code: 'sonstiges', bezeichnung: 'Garage', nummer: null, betraege: [{ gueltig_ab: '2024-01-01', betrag_cent: 4_500 }] },
    ]);
  });

  it('nimmt die Garage bei einer Mieterhoehung in die neue Stufe mit', async () => {
    const angepasst = await legeAnpassungAn(alsA, objektId, {
      mietverhaeltnis_id: mvId, anlass: 'staffelmiete', gilt_ab: '2025-07-01',
      kaltmiete_neu_cent: 68_000, vorauszahlung_betriebskosten_neu_cent: null,
      vorauszahlung_heizkosten_neu_cent: null,
    });
    if (!angepasst.ok) throw new Error(`Nicht angepasst: ${angepasst.meldung}`);

    const mv = await lade();
    expect(mv.kaltmieten!.map((k) => [k.gueltig_ab, k.gueltig_bis, k.betrag_cent])).toEqual([
      ['2024-01-01', '2025-06-30', 65_000],
      ['2025-07-01', null, 68_000],
    ]);
    expect(mv.mietsachen![0].betraege).toEqual([
      { gueltig_ab: '2024-01-01', betrag_cent: 4_500 },
      { gueltig_ab: '2025-07-01', betrag_cent: 4_500 },
    ]);
  });

  it('behaelt beim Speichern Zahlung, Anpassung, Garage und Eintragungsdatum', async () => {
    const vorher = await lade();
    const gespeichert = await ersetzeMietverhaeltnisse(alsA, einheitId, [
      wieDieMaske(vorher, { kaution_cent: 200_000 }),
    ]);
    if (!gespeichert.ok) throw new Error(`Nicht gespeichert: ${gespeichert.meldung}`);

    const nachher = await lade();
    // Dieselbe Zeile, nicht eine neue mit demselben Inhalt.
    expect(nachher.id).toBe(vorher.id);
    expect(nachher.kaution_cent).toBe(200_000);
    expect(nachher.kaltmieten!.map((k) => [k.id, k.erfasst_am]))
      .toEqual(vorher.kaltmieten!.map((k) => [k.id, k.erfasst_am]));
    expect(nachher.mietsachen).toEqual(vorher.mietsachen);

    const zahlungen = await alsA.client.from('zahlung').select('id').eq('mietverhaeltnis_id', mvId);
    expect(zahlungen.data).toHaveLength(1);
    const anpassungen = await alsA.client.from('mietanpassung').select('id').eq('mietverhaeltnis_id', mvId);
    expect(anpassungen.data).toHaveLength(1);
  });

  it('laesst keinen Mieter ohne Mietverhaeltnis zurueck', async () => {
    const zugeordnet = async () => ((await alsA.client.from('mietverhaeltnis_mieter')
      .select('mieter_id').eq('mietverhaeltnis_id', mvId)).data ?? []).map((z) => z.mieter_id as string);
    const vorher = await zugeordnet();
    expect(vorher).toHaveLength(1);

    const gespeichert = await ersetzeMietverhaeltnisse(alsA, einheitId, [wieDieMaske(await lade())]);
    if (!gespeichert.ok) throw new Error(gespeichert.meldung);

    const nachher = await zugeordnet();
    expect(nachher).toHaveLength(1);
    const alt = await alsA.client.from('mieter').select('id').in('id', vorher);
    const neu = await alsA.client.from('mieter').select('nachname').in('id', nachher);
    // Die Person von vorher ist weg, und die neue traegt denselben Namen.
    expect(alt.data).toEqual([]);
    expect(neu.data).toEqual([{ nachname: 'Beispielmieter' }]);
  });

  it('uebernimmt eine geaenderte Garagenmiete aus der Maske', async () => {
    const mv = await lade();
    const gespeichert = await ersetzeMietverhaeltnisse(alsA, einheitId, [wieDieMaske(mv, {
      kaltmieten: mv.kaltmieten!.map((k) => ({
        gueltig_ab: k.gueltig_ab, betrag_cent: k.betrag_cent,
        sonstige_miete_cent: k.gueltig_ab === '2025-07-01' ? 5_000 : k.sonstige_miete_cent,
      })),
    })]);
    if (!gespeichert.ok) throw new Error(gespeichert.meldung);
    const nachher = await lade();
    expect(nachher.mietsachen![0].betraege).toEqual([
      { gueltig_ab: '2024-01-01', betrag_cent: 4_500 },
      { gueltig_ab: '2025-07-01', betrag_cent: 5_000 },
    ]);
  });

  // Migration 0132 (#927, #1150): die Nummer einer Sache. Eine Maske, die das
  // Feld nicht kennt und es deshalb nicht schickt, loescht sie nicht.
  it('behaelt die Nummer der Garage, wenn die Maske sie nicht schickt', async () => {
    const mv = await lade();
    const mitNummer = await ersetzeMietverhaeltnisse(alsA, einheitId, [wieDieMaske(mv, {
      mietsachen: mv.mietsachen!.map((s) => ({ ...s, nummer: '7' })),
    })]);
    if (!mitNummer.ok) throw new Error(mitNummer.meldung);
    const vorher = await lade();
    expect(vorher.mietsachen!.map((s) => s.nummer)).toEqual(['7']);

    const ohne = await ersetzeMietverhaeltnisse(alsA, einheitId, [wieDieMaske(vorher, {
      mietsachen: vorher.mietsachen!.map((s) => ({ art_code: s.art_code, bezeichnung: s.bezeichnung, betraege: s.betraege })),
    })]);
    if (!ohne.ok) throw new Error(ohne.meldung);
    expect((await lade()).mietsachen!.map((s) => s.nummer)).toEqual(['7']);
  });

  // #1370: Am Vermerk „Garage Nr. 4“ traegt der Vermieter einen Betrag ein.
  // Danach steht die Garage einmal da, als Sache, und nicht noch als Vermerk.
  // Ein gewoehnliches Speichern danach verbraucht keinen weiteren.
  it('macht aus dem Vermerk eine Sache, und nur einmal', async () => {
    const vermerke = async () => ((await alsA.client.from('einheit_vermerk')
      .select('art_code, nummer, anzahl').eq('einheit_id', einheitId).order('art_code')).data ?? []);
    const geschrieben = await alsA.client.from('einheit_vermerk').insert([
      { benutzer_id: konten.a.id, einheit_id: einheitId, art_code: 'garage', nummer: '4' },
      { benutzer_id: konten.a.id, einheit_id: einheitId, art_code: 'stellplatz', anzahl: 2 },
    ]);
    if (geschrieben.error) throw new Error(`Vermerke: ${geschrieben.error.message}`);

    const mv = await lade();
    const garage = { art_code: 'garage', bezeichnung: null, nummer: '4', betraege: [{ gueltig_ab: '2024-01-01', betrag_cent: 5_000 }] };
    const mitBetrag = await ersetzeMietverhaeltnisse(alsA, einheitId, [wieDieMaske(mv, { mietsachen: [...mv.mietsachen!, garage] })]);
    if (!mitBetrag.ok) throw new Error(mitBetrag.meldung);
    expect(await vermerke()).toEqual([{ art_code: 'stellplatz', nummer: null, anzahl: 2 }]);

    // Wie die Maske heute: sie schickt die Liste mit, auch unveraendert.
    const gespeichert = await lade();
    const wieder = await ersetzeMietverhaeltnisse(alsA, einheitId, [wieDieMaske(gespeichert, { mietsachen: gespeichert.mietsachen })]);
    if (!wieder.ok) throw new Error(wieder.meldung);
    expect(await vermerke()).toEqual([{ art_code: 'stellplatz', nummer: null, anzahl: 2 }]);
    expect((await lade()).mietsachen!.filter((s) => s.art_code === 'garage')).toHaveLength(1);

    const stellplatz = { art_code: 'stellplatz', bezeichnung: null, nummer: null, betraege: [{ gueltig_ab: '2024-01-01', betrag_cent: 2_000 }] };
    const vorher = await lade();
    const einer = await ersetzeMietverhaeltnisse(alsA, einheitId, [wieDieMaske(vorher, { mietsachen: [...vorher.mietsachen!, stellplatz] })]);
    if (!einer.ok) throw new Error(einer.meldung);
    expect(await vermerke()).toEqual([{ art_code: 'stellplatz', nummer: null, anzahl: 1 }]);

    // Zurueck auf den Stand des Blocks: die beiden Sachen fallen wieder weg.
    const zurueck = await lade();
    const ohne = await ersetzeMietverhaeltnisse(alsA, einheitId, [wieDieMaske(zurueck, {
      mietsachen: zurueck.mietsachen!.filter((s) => s.art_code === 'sonstiges'),
    })]);
    if (!ohne.ok) throw new Error(ohne.meldung);
  });

  // ADR 0493, Punkt 3: Geschichte am Mietverhaeltnis sperrt auch das
  // Entfernen der Wohnung, vor jeder Frage und auch mit Bestaetigung.
  it('entfernt keine Wohnung, an deren Mietverhaeltnis eine Zahlung haengt', async () => {
    const mv = await lade();
    const alle = await ladeObjektbaeume(alsA);
    if (!alle.ok) throw new Error(alle.meldung);
    const objekt = alle.objekte.find((o) => o.id === objektId)!;
    const bleibt = objekt.einheiten.filter((e) => e.id !== einheitId)
      .map((e) => ({ ...beispiel('x').einheiten[1], id: e.id, bezeichnung: e.bezeichnung }));

    const versuch = await aendereObjekt(alsA, objektId, {
      ...beispiel(`Geschichte ${kennung}`), hausnummer: '9', einheiten: bleibt,
      entfernen_bestaetigt: [`${mv.id}:egal`],
    });
    expect(versuch).toMatchObject({ ok: false, code: 'wohnung_hat_anhang' });
    if (versuch.ok) return;
    expect('maengel' in versuch ? versuch.maengel : []).toEqual([
      'Einheit 1: das Mietverhältnis ab 01.01.2024 hat eine erfasste Zahlung und eine Mietanpassung.',
    ]);
    expect((await lade()).id).toBe(mv.id);
  });

  it('entfernt ein Mietverhaeltnis mit Zahlungen nicht, und schreibt dann gar nichts', async () => {
    const mv = await lade();
    // Ausdruecklich zum Entfernen genannt (ADR 0331). An ihm haengen eine
    // Zahlung und eine Anpassung (ADR 0191, Drittens).
    const versuch = await ersetzeMietverhaeltnisse(alsA, einheitId, [{ id: mv.id, entfernen: true }]);
    expect(versuch.ok).toBe(false);
    if (versuch.ok) return;
    expect(versuch.code).toBe('mietverhaeltnis_hat_anhang');
    expect(versuch.meldung).toContain('Das Mietverhältnis ab 01.01.2024 hat eine erfasste Zahlung und eine Mietanpassung.');

    const nachher = await lade();
    expect(nachher.id).toBe(mv.id);
    expect(nachher.kaution_cent).toBe(mv.kaution_cent);
  });

  it('laesst das alte stehen, wenn Beginn und Hauptmieter ohne Kennung geaendert sind', async () => {
    const mv = await lade();
    // Bis ADR 0331 fiel das alte weg, und die Absage kam nur, weil daran Geld
    // hing. Jetzt bleibt es, und das neue ueberschneidet sich mit ihm.
    const anderer = { vorname: 'Neue', nachname: 'Person', iban: null, email: null, telefon: null };
    const versuch = await ersetzeMietverhaeltnisse(alsA, einheitId, [
      wieDieMaske(mv, {
        beginn: '2024-02-01', kaution_cent: 1,
        hauptmieter: anderer, mieter: [{ ...anderer, rolle: 'hauptmieter' }],
      }),
    ]);
    expect(versuch.ok).toBe(false);
    if (versuch.ok) return;
    expect(versuch.code).toBe('ueberschneidung');

    const nachher = await lade();
    expect(nachher.id).toBe(mv.id);
    expect(nachher.kaution_cent).toBe(mv.kaution_cent);
  });

  it('aendert mit Kennung auch den Beginn, ohne etwas zu verlieren', async () => {
    const mv = await lade();
    const gespeichert = await ersetzeMietverhaeltnisse(alsA, einheitId, [
      wieDieMaske(mv, { id: mv.id, beginn: '2023-12-01' }),
    ]);
    if (!gespeichert.ok) throw new Error(gespeichert.meldung);
    const nachher = await lade();
    expect(nachher.id).toBe(mv.id);
    expect(nachher.beginn).toBe('2023-12-01');
    const zahlungen = await alsA.client.from('zahlung').select('id').eq('mietverhaeltnis_id', mvId);
    expect(zahlungen.data).toHaveLength(1);
  });

  // Issue #631, ADR 0270: die Maske schickt keine Kennung. Ein berichtigter
  // Beginn bei gleichem Hauptmieter ist trotzdem dasselbe Mietverhaeltnis.
  it('erkennt ohne Kennung am Hauptmieter, wenn der Beginn berichtigt ist', async () => {
    const mv = await lade();
    const gespeichert = await ersetzeMietverhaeltnisse(alsA, einheitId, [
      wieDieMaske(mv, { beginn: '2023-11-01' }),
    ]);
    if (!gespeichert.ok) throw new Error(gespeichert.meldung);
    const nachher = await lade();
    expect(nachher.id).toBe(mv.id);
    expect(nachher.beginn).toBe('2023-11-01');
    const zahlungen = await alsA.client.from('zahlung').select('id').eq('mietverhaeltnis_id', mvId);
    expect(zahlungen.data).toHaveLength(1);
    const anpassungen = await alsA.client.from('mietanpassung').select('id').eq('mietverhaeltnis_id', mvId);
    expect(anpassungen.data).toHaveLength(1);
  });

  it('loescht ein Objekt mit erfassten Zahlungen nicht, auch keine Datei', async () => {
    const versuch = await loescheObjekt(alsA, objektId);
    expect(versuch.ok).toBe(false);
    if (versuch.ok) return;
    expect(versuch.code).toBe('objekt_hat_anhang');
    expect(versuch.meldung).toContain('eine erfasste Zahlung und eine Mietanpassung');

    const alle = await ladeObjektbaeume(alsA);
    if (!alle.ok) throw new Error(alle.meldung);
    expect(alle.objekte.some((o) => o.id === objektId)).toBe(true);
  });

  async function erhoehe(giltAb: string, cent: number): Promise<string> {
    const angepasst = await legeAnpassungAn(alsA, objektId, {
      mietverhaeltnis_id: mvId, anlass: 'mieterhoehung', gilt_ab: giltAb,
      kaltmiete_neu_cent: cent, vorauszahlung_betriebskosten_neu_cent: null,
      vorauszahlung_heizkosten_neu_cent: null,
    });
    if (!angepasst.ok) throw new Error(`Nicht angepasst: ${angepasst.meldung}`);
    return angepasst.mietanpassung_id;
  }

  // Der Mieter stimmt nicht zu, es bleibt beim alten Preis. Die Stufe faellt
  // mit ihren eigenen Betraegen; die vorige laeuft mit den ihren weiter.
  it('nimmt eine verweigerte Erhoehung zurueck und laesst die vorige Stufe, wie sie war', async () => {
    const vorher = await lade();
    const id = await erhoehe('2026-01-01', 70_000);
    const mitStufe = await lade();
    expect(mitStufe.mietsachen![0].betraege.at(-1)).toEqual({ gueltig_ab: '2026-01-01', betrag_cent: 5_000 });

    const beantwortet = await beantworteZustimmung(alsA, id, {
      art: 'verweigert', am: '2026-01-20', stattdessen_kaltmiete_cent: null,
    });
    if (!beantwortet.ok) throw new Error(beantwortet.meldung);

    const nachher = await lade();
    expect(nachher.kaltmieten!.map((k) => [k.id, k.gueltig_bis])).toEqual(vorher.kaltmieten!.map((k) => [k.id, k.gueltig_bis]));
    expect(nachher.mietsachen).toEqual(vorher.mietsachen);
  });

  // Man einigt sich auf eine andere Zahl. Die Stufe bleibt dieselbe Zeile, und
  // mit ihr die Garage, die sie geerbt hat.
  it('setzt bei einer Einigung den vereinbarten Betrag in dieselbe Stufe', async () => {
    const id = await erhoehe('2026-03-01', 71_000);
    const vorher = await lade();
    const stufe = vorher.kaltmieten!.find((k) => k.gueltig_ab === '2026-03-01')!;

    const beantwortet = await beantworteZustimmung(alsA, id, {
      art: 'verweigert', am: '2026-03-20', stattdessen_kaltmiete_cent: 69_500,
    });
    if (!beantwortet.ok) throw new Error(beantwortet.meldung);

    const nachher = await lade();
    const jetzt = nachher.kaltmieten!.find((k) => k.gueltig_ab === '2026-03-01')!;
    expect(jetzt.id).toBe(stufe.id);
    expect(jetzt.betrag_cent).toBe(69_500);
    expect(nachher.mietsachen![0].betraege.at(-1)).toEqual({ gueltig_ab: '2026-03-01', betrag_cent: 5_000 });
  });
});

describe.runIf(laufen)('Ein halbes Objekt entsteht nicht', () => {
  it('baut zurueck, wenn eine Wohnung nicht angelegt werden kann', async () => {
    const vorher = await ladeObjektbaeume(alsA);
    if (!vorher.ok) throw new Error(vorher.meldung);
    const anzahlVorher = vorher.objekte.length;

    // Zwei Mietverhaeltnisse auf derselben Wohnung mit ueberlappendem
    // Zeitraum. Die Datenbank weist das mit dem Exclusion-Constraint ab —
    // Leerstand ist die Luecke zwischen zwei Mietverhaeltnissen, eine
    // Doppelbelegung gibt es nicht.
    const kaputt = beispiel(`Rueckbau ${kennung}`);
    const mv = kaputt.einheiten[0].mietverhaeltnisse[0];
    kaputt.einheiten[0].mietverhaeltnisse = [mv, { ...mv, bezeichnung: 'zweiter' }];

    const versuch = await legeObjektAn(alsA, kaputt);
    expect(versuch.ok).toBe(false);

    const nachher = await ladeObjektbaeume(alsA);
    if (!nachher.ok) throw new Error(nachher.meldung);
    expect(nachher.objekte.length).toBe(anzahlVorher);
    expect(nachher.objekte.some((o) => o.bezeichnung === `Rueckbau ${kennung}`)).toBe(false);
  });
});

// ADR 0493, Issue #1554: die doppelt angelegte Wohnung geht mit ihrem
// Mietverhaeltnis in einem Schritt, nach einer Bestaetigung, die genau
// dieses Mietverhaeltnis mit genau diesen Mietern nennt.
describe.runIf(laufen)('Eine Wohnung geht mit ihrem Mietverhaeltnis, wenn bestaetigt', () => {
  const eingabe = (einheiten: Objektaenderung['einheiten'], bestaetigt?: string[]): Objektaenderung => ({
    ...beispiel(`Doppelt ${kennung}`), hausnummer: '13', einheiten,
    ...(bestaetigt ? { entfernen_bestaetigt: bestaetigt } : {}),
  });

  it('fragt, fragt nach einer Aenderung der Mieter neu und entfernt erst mit der passenden Bestaetigung', async () => {
    const angelegt = await legeObjektAn(alsA, { ...beispiel(`Doppelt ${kennung}`), hausnummer: '13' });
    if (!angelegt.ok) throw new Error(`Nicht angelegt: ${angelegt.meldung}`);
    const objektId = angelegt.objekt.id;
    const eins = angelegt.objekt.einheiten.find((e) => e.bezeichnung === 'Einheit 1')!;
    const zwei = angelegt.objekt.einheiten.find((e) => e.bezeichnung === 'Einheit 2')!;
    const mvId = eins.mietverhaeltnisse[0].id;
    const nurZwei = [{ ...beispiel('x').einheiten[1], id: zwei.id }];
    const zuordnung = await dienst!.from('mietverhaeltnis_mieter').select('mieter_id').eq('mietverhaeltnis_id', mvId);
    const mieterId = String(zuordnung.data![0].mieter_id);

    const frage = await aendereObjekt(alsA, objektId, eingabe(nurZwei));
    expect(frage).toMatchObject({ ok: false, code: 'einheit_entfernen_frage' });
    const alterSchluessel = 'mietverhaeltnisse' in frage ? frage.mietverhaeltnisse[0].schluessel : '';
    expect(alterSchluessel.startsWith(`${mvId}:`)).toBe(true);

    // Zwischen Frage und Antwort heisst der Mieter anders: die alte
    // Bestaetigung gilt nicht, die neue Frage nennt den neuen Namen.
    await dienst!.from('mieter').update({ vorname: 'Anders' }).eq('id', mieterId);
    const veraltet = await aendereObjekt(alsA, objektId, eingabe(nurZwei, [alterSchluessel]));
    expect(veraltet).toMatchObject({ ok: false, code: 'einheit_entfernen_frage' });
    const neu = 'mietverhaeltnisse' in veraltet ? veraltet.mietverhaeltnisse[0] : null;
    expect(neu?.mieter).toEqual(['Anders Beispielmieter']);
    expect(neu?.schluessel).not.toBe(alterSchluessel);
    const stehtNoch = await dienst!.from('mietverhaeltnis').select('id').eq('id', mvId);
    expect(stehtNoch.data).toHaveLength(1);

    // Ein als bezahlt markierter Monat im Mieteingang sperrt, auch bestaetigt.
    const monat = await dienst!.from('miete_monat')
      .insert({ benutzer_id: konten.a.id, mietverhaeltnis_id: mvId, monat: '2024-03-01', bezahlt: true }).select('id').single();
    if (monat.error) throw new Error(`Monat: ${monat.error.message}`);
    const mitMonat = await aendereObjekt(alsA, objektId, eingabe(nurZwei, [neu!.schluessel]));
    expect(mitMonat).toMatchObject({ ok: false, code: 'wohnung_hat_anhang' });
    expect('maengel' in mitMonat ? mitMonat.maengel : []).toEqual([
      'Einheit 1: das Mietverhältnis ab 01.01.2024 hat einen als bezahlt markierten Monat.',
    ]);
    await dienst!.from('miete_monat').delete().eq('id', monat.data.id);

    const entfernt = await aendereObjekt(alsA, objektId, eingabe(nurZwei, [neu!.schluessel]));
    if (!entfernt.ok) throw new Error(`Nicht entfernt: ${entfernt.meldung}`);
    expect(entfernt.objekt.einheiten.map((e) => e.id)).toEqual([zwei.id]);
    const mvDanach = await dienst!.from('mietverhaeltnis').select('id').eq('id', mvId);
    expect(mvDanach.data).toEqual([]);
    // Der Mieter hing an keinem anderen Mietverhaeltnis und ist mitgegangen.
    const mieterDanach = await dienst!.from('mieter').select('id').eq('id', mieterId);
    expect(mieterDanach.data).toEqual([]);

    const weg = await loescheObjekt(alsA, objektId);
    expect(weg.ok).toBe(true);
  }, 40_000);
});

/* #1154: ohne Profil eine Absage mit Kennung statt eines Serverfehlers. Ein
   eigenes Konto, dem das Profil fehlt, wie nach dem Zuruecksetzen. */
describe.runIf(laufen)('Ohne Profil', () => {
  const ohne = { email: `stamm-ohne-profil-${kennung}@example.invalid`, passwort: `S!${kennung}ohne`, id: '' };
  beforeAll(async () => {
    const { data, error } = await dienst!.auth.admin.createUser({ email: ohne.email, password: ohne.passwort, email_confirm: true });
    if (error) throw new Error(`Nutzer ohne Profil: ${error.message}`);
    ohne.id = data.user.id;
  });
  afterAll(async () => {
    if (ohne.id) await dienst!.auth.admin.deleteUser(ohne.id);
  });

  it('Objekt anlegen: „Zuerst Ihre Profildaten.“', async () => {
    const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
    const an = await client.auth.signInWithPassword({ email: ohne.email, password: ohne.passwort });
    if (an.error) throw new Error(`Anmeldung ohne Profil: ${an.error.message}`);
    const als = { client, benutzerId: ohne.id, email: ohne.email, token: an.data.session?.access_token ?? '' };

    const versuch = await legeObjektAn(als, beispiel(`Ohne Profil ${kennung}`));
    expect(versuch.ok).toBe(false);
    if (versuch.ok) return;
    expect(versuch.kennung).toBe('profil_fehlt');
    expect(versuch.meldung).toBe('Zuerst Ihre Profildaten.');
  });
});

describe.runIf(laufen)('Die Trennung haelt auch hier', () => {
  let objektVonA = '';

  beforeAll(async () => {
    const angelegt = await legeObjektAn(alsA, beispiel(`Trennung ${kennung}`));
    if (!angelegt.ok) throw new Error(`Nicht angelegt: ${angelegt.meldung}`);
    objektVonA = angelegt.objekt.id;
  }, 30_000);

  it('sieht B nichts von A', async () => {
    const alle = await ladeObjektbaeume(alsB);
    if (!alle.ok) throw new Error(alle.meldung);
    expect(alle.objekte).toEqual([]);
  });

  // Der eigentliche Nachweis fuer Migration 0018: `mieter` hatte bis dahin
  // keine Zugriffsregel und lieferte jede Abfrage als null Zeilen. Jetzt gibt
  // es eine, und sie muss trennen statt zu oeffnen.
  it('sieht B die Mieter von A nicht', async () => {
    const { data, error } = await alsB.client.from('mieter').select('id, nachname');
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('sieht A seine eigenen Mieter', async () => {
    const { data, error } = await alsA.client.from('mieter').select('id, nachname');
    expect(error).toBeNull();
    expect((data ?? []).length).toBeGreaterThan(0);
  });

  it('kann B keinen Mieter unter der Kennung von A anlegen', async () => {
    const { error } = await alsB.client.from('mieter')
      .insert({ benutzer_id: konten.a.id, vorname: 'Fremd', nachname: 'Untergeschoben' });
    expect(error).not.toBeNull();
  });

  it('kann B das Objekt von A nicht aendern', async () => {
    const versuch = await aendereObjekt(alsB, objektVonA, beispiel('uebernommen'));
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.code).toBe('objekt_nicht_gefunden');
  });

  it('kann B das Objekt von A nicht loeschen', async () => {
    const versuch = await loescheObjekt(alsB, objektVonA);
    expect(versuch.ok).toBe(false);

    const beiA = await ladeObjektbaeume(alsA);
    if (!beiA.ok) throw new Error(beiA.meldung);
    expect(beiA.objekte.some((o) => o.id === objektVonA)).toBe(true);
  });
});
