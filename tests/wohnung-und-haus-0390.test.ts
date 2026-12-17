// Eine andere Wohnung und ein anderes Haus ohne Frage (ADR 0390, Issues #936
// und #911).
//
// Der Sollwert aus dem Lauf vom 2026-10-08 (Testfall A6): in Haus A mit
// dreizehn Wohnungen, vier je Obergeschoss (links, Mitte links, Mitte rechts,
// rechts), entstehen dreizehn Einheiten, und es kommt hoechstens eine echte
// Rueckfrage „Ist das dieselbe Einheit?“. Bis zum 2026-10-16 bekam nach dem
// Nachbau im Issue jede Wohnung ausser einer die Nachbarwohnung als
// Kandidatin. Lagen und Nummern unten sind nachgebaut, nicht die des Hauses.

import { describe, expect, it } from 'vitest';
import {
  erkenneWohnung, vereinbareLage, widersprechenEindeutig, zerlegeLage, type Lage, type Wohnungssuche,
} from '@/lib/beleg/wiedererkennung';
import { wohnungsnummerImText } from '@/lib/beleg/wohnungsnummer';
import {
  hausOhnePruefseite, hausOhnePruefseiteVertrag, plzAusDemselbenHaus, sucheHaus, vergleicheAnschrift, type Plzzeuge,
} from '@/lib/anschrift';
import { andereWohnungsnummer, gelesenesStockwerk, klareWohnungsnummer, wohnungImObjekt, zuordnungAusBestand } from '@/lib/server/wiedererkennung';
import { baueVorschlag, einheitHaeltAn, vertragsrueckfragen, type Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import { hausklaerungVertrag, rueckfragenZumVertrag, type Hausklaerung } from '@/lib/rueckfragen';
import type { Einheit, Objekt } from '@/lib/vertrag';
import type { GepruefterMietvertrag } from '@/lib/beleg/pruefung';

const VERTRAG: Wohnungssuche = { zweck: 'anlegen', wer: 'Der Vertrag', wo: 'Im Vertrag' };
const TAG = '2026-10-16';

function feld(wert: string | null, sicherheit: number | null = 0.99, verankert = true): Vertragsfeld {
  return { wert, sicherheit, verankert, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null };
}

const lage = (text: string): Lage => zerlegeLage(text)!;

/** Eine gepruefte Lesung und ihre Rohfassung, wie in tests/vertragsvorschlag.test.ts. */
const GEPRUEFT = {
  form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [], mietbeginn: '2010-06-01', mietende: null,
  wohnflaecheHundertstel: null, kaltmieteCent: 90_000, kaltmieteRechnerischCent: null,
  vorauszahlungBetriebskostenCent: 16_000, vorauszahlungHeizkostenCent: null, kautionCent: null, kautionDmPfennig: null,
  kautionAusDmCent: null, mieter: 1, hatUmlagevereinbarung: true, befunde: [], konfidenz: 1,
} as unknown as GepruefterMietvertrag;
function roh(aenderung: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    dokumentart: 'mietvertrag', vermieter: 'Muster GbR', mieter: [{ vorname: 'Erika', nachname: 'Muster', fundstelle: 'Erika Muster' }],
    objekt_strasse: 'Gruenleswiesen', objekt_hausnummer: '21', objekt_plz: '70619', objekt_ort: 'Stuttgart',
    einheit_lage: '2. OG links', einheit_etage: null, nutzungsart: 'wohnen', ...aenderung,
  };
}

describe('„links“ ist nicht „Mitte links“ (ADR 0390, Punkt 2)', () => {
  it('widerspricht eindeutig: eine andere Stelle von links nach rechts', () => {
    expect(widersprechenEindeutig(lage('2. OG links'), lage('2. OG Mitte links'))).toBe(true);
    expect(widersprechenEindeutig(lage('2. OG rechts'), lage('2. OG Mitte rechts'))).toBe(true);
    expect(widersprechenEindeutig(lage('2. OG Mitte links'), lage('2. OG Mitte rechts'))).toBe(true);
  });

  it('„1. OG links und rechts“ gegen „1. OG links“ ist unklar, eine Frage (Durchsicht, Befund 7)', () => {
    expect(widersprechenEindeutig(lage('1. OG links und rechts'), lage('1. OG links'))).toBe(false);
    const e = erkenneWohnung({ bezeichnung: '1. OG links und rechts' }, [{ id: 'a', bezeichnung: '1. OG links' }], VERTRAG);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'a' });
  });

  it('die Mitte allein und „links vorne“ bleiben unklar: kein Widerspruch, also eine Frage', () => {
    expect(vereinbareLage(lage('1. OG Mitte'), lage('1. OG Mitte links'))).toBe(true);
    expect(vereinbareLage(lage('EG links'), lage('EG links vorne'))).toBe(true);
    const e = erkenneWohnung({ bezeichnung: 'EG links' }, [{ id: 'a', bezeichnung: 'EG links vorne' }], VERTRAG);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'a' });
  });

  it('eine vorangestellte Wohnungsnummer ist kein Geschoss', () => {
    // Bis zum 2026-10-16 las `zerlegeLage` „19 2.OG links“ als OG19 und OG2.
    expect(zerlegeLage('19 2.OG links')).toMatchObject({ geschoss: 'OG2', seite: 'links' });
  });
});

describe('Die Wohnungsnummer erkennt mit (ADR 0390, Punkt 3)', () => {
  const bestand = [
    { id: 'a', bezeichnung: '2. OG links', wohnungsnummer: '19' },
    { id: 'b', bezeichnung: '2. OG Mitte links', wohnungsnummer: '18' },
  ];

  it('eine andere Nummer ist sicher eine andere Einheit, auch bei gleicher Lage', () => {
    const e = erkenneWohnung({ bezeichnung: '2. OG links', nummer: '20' }, bestand, VERTRAG);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
  });

  it('dieselbe Nummer ist nie von selbst dieselbe Einheit, sie haelt aber eine Frage offen', () => {
    // Die Lage widerspricht, die Nummer nicht: gefragt wird, nicht neu angelegt.
    const e = erkenneWohnung({ bezeichnung: '2. OG Mitte rechts', nummer: '19' }, bestand, VERTRAG);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'a' });
    expect(e.satz).toContain('Die Lagen widersprechen sich.');
  });

  it('fuehrende Nullen zaehlen nicht', () => {
    expect(andereWohnungsnummer('09', '9')).toBe(false);
    expect(andereWohnungsnummer('09', '10')).toBe(true);
    expect(andereWohnungsnummer(null, '10')).toBe(false);
  });

  it('wird aus Kopf oder § 1 gelesen, und nicht bei zwei verschiedenen', () => {
    const nr = (...texte: string[]) => wohnungsnummerImText(texte.map((text) => ({ text })))?.nummer ?? null;
    expect(nr('Mietvertrag\nWohnung Nr: 19\n§ 1 ... Wohnung 19 2.OG links')).toBe('19');
    expect(nr('Wohnungs-Nr. 09 im Erdgeschoss')).toBe('09');
    expect(nr('Wohnung Nr. 19', 'Wohnung Nr. 18')).toBeNull();
    // Eine einzelne Ziffer vor einem Obergeschoss kann das Geschoss sein.
    expect(nr('die Wohnung 2 OG links')).toBeNull();
    // Die Wohneinheit der Teilungserklaerung ist eine andere Art.
    expect(nr('WE 7, 3-Zimmer-Wohnung')).toBeNull();
  });

  it('traegt die Lesesicherheit ihrer Woerter; ohne Woerter keine (Durchsicht, Befund 3)', () => {
    const text = 'Wohnung Nr: 19';
    const woerter = (c: number) => [{ text: 'Wohnung', confidence: 0.99, startIndex: 0 }, { text: ' Nr:', confidence: 0.99, startIndex: 7 },
      { text: ' 19', confidence: c, startIndex: 11 }];
    expect(wohnungsnummerImText([{ text, woerter: woerter(0.98) }])).toEqual({ nummer: '19', sicherheit: 0.98, verankert: true });
    expect(wohnungsnummerImText([{ text, woerter: woerter(0.41) }])).toMatchObject({ sicherheit: 0.41 });
    expect(wohnungsnummerImText([{ text }])).toMatchObject({ sicherheit: null, verankert: false });
  });

  it('eine unsicher gelesene Nummer beim Erstvertrag trennt den Nachmieter nicht ab', () => {
    // Der Erstvertrag hat „18“ verlesen, unsicher: sie gilt nicht und kommt
    // nicht an die Einheit (die Uebernahme nimmt `klareWohnungsnummer`).
    expect(klareWohnungsnummer({ wohnungsnummer: feld('18', 0.41, true) })).toBeNull();
    expect(klareWohnungsnummer({ wohnungsnummer: feld('19', 0.98, true) })).toBe('19');
    const einheiten = [{
      id: 'e-1', objekt_id: 'h', bezeichnung: '2. OG links', etage: null, wohnungsnummer: null,
      mietverhaeltnisse: [{ id: 'mv-1', beginn: '2015-01-01', ende: '2019-12-31', beleg_id: 'k-1', hauptmieter: { vorname: null, nachname: 'Vor' } }],
    }] as unknown as Einheit[];
    const haus = { id: 'h', einheiten } as unknown as Objekt;
    // Der Nachmieter mit sicher gelesener „19“: dieselbe Einheit, ueber die Lage.
    const w = wohnungImObjekt(haus, {
      einheit_bezeichnung: feld('2. OG links'), wohnungsnummer: feld('19', 0.98, true), beginn: feld('2020-01-01'),
    }, TAG);
    expect(w.erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'e-1' });
    // Und eine unsicher gelesene andere Nummer trennt eine Einheit mit Nummer nicht ab.
    const mitNummer = { id: 'h', einheiten: [{ ...einheiten[0], wohnungsnummer: '19' }] } as unknown as Objekt;
    const u = wohnungImObjekt(mitNummer, { einheit_bezeichnung: feld('2. OG links'), wohnungsnummer: feld('18', 0.41, true) }, TAG);
    expect(u.erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'e-1' });
  });
});

describe('Haus A: dreizehn Vertraege, hoechstens eine echte Rueckfrage (Sollwert A6)', () => {
  const VERTRAEGE: { nummer: string; lage: string }[] = [
    { nummer: '9', lage: 'EG links' },
    { nummer: '10', lage: 'EG Mitte links' },
    { nummer: '11', lage: 'EG rechts' },
    { nummer: '12', lage: '1.OG links' },
    { nummer: '13', lage: '1.OG Mitte links' },
    { nummer: '14', lage: '1.OG Mitte rechts' },
    { nummer: '15', lage: '1.OG rechts' },
    { nummer: '16', lage: '2. OG links' },
    { nummer: '17', lage: '2. OG Mitte links' },
    { nummer: '18', lage: '2. OG Mitte rechts' },
    { nummer: '19', lage: '2. OG rechts' },
    { nummer: '20', lage: 'DG rechts' },
    { nummer: '21', lage: 'DG' },
  ];

  /**
   * Die Vertraege der Reihe nach, wie die Uebernahme sie nimmt: sicher heisst
   * dieselbe Einheit, haelt die Einheit an, ist es eine Rueckfrage (beantwortet
   * mit „neue Einheit“), sonst entsteht die Einheit ohne Frage.
   */
  function lauf(reihe: readonly { nummer: string | null; lage: string }[]): { fragen: string[]; einheiten: Einheit[] } {
    const einheiten: Einheit[] = [];
    const fragen: string[] = [];
    reihe.forEach((v, i) => {
      const haus = { id: 'haus-a', einheiten } as unknown as Objekt;
      const felder = {
        einheit_bezeichnung: feld(v.lage), wohnungsnummer: feld(v.nummer, null),
        beginn: feld(`20${String(10 + i).padStart(2, '0')}-01-01`), mieter_nachname: feld(`Mieter ${i}`),
      };
      const w = wohnungImObjekt(haus, felder, TAG, [], `kopf-${i}`);
      expect(w.erkennung.antwort, `${v.lage}: ${w.erkennung.satz}`).not.toBe('sicher');
      if (einheitHaeltAn(w.erkennung)) fragen.push(`${v.lage}: ${w.erkennung.satz}`);
      einheiten.push({
        id: `e-${i}`, objekt_id: 'haus-a', bezeichnung: v.lage, etage: null, wohnungsnummer: v.nummer,
        mietverhaeltnisse: [{ id: `mv-${i}`, beginn: felder.beginn.wert, ende: null, beleg_id: `kopf-${i}`, hauptmieter: { vorname: null, nachname: `Mieter ${i}` } }],
      } as unknown as Einheit);
    });
    return { fragen, einheiten };
  }

  it('mit gelesener Wohnungsnummer: dreizehn Einheiten, keine Frage', () => {
    const { fragen, einheiten } = lauf(VERTRAEGE);
    expect(einheiten).toHaveLength(13);
    expect(fragen).toEqual([]);
  });

  it('ohne Wohnungsnummer: dreizehn Einheiten, eine Frage, und nur bei „DG“ gegen „DG rechts“', () => {
    const { fragen, einheiten } = lauf(VERTRAEGE.map((v) => ({ ...v, nummer: null })));
    expect(einheiten).toHaveLength(13);
    expect(fragen).toHaveLength(1);
    expect(fragen[0]).toContain('„DG“');
  });

  it('in umgekehrter Reihenfolge ebenso', () => {
    expect(lauf([...VERTRAEGE].reverse().map((v) => ({ ...v, nummer: null }))).fragen.length).toBeLessThanOrEqual(1);
    expect(lauf([...VERTRAEGE].reverse()).fragen).toEqual([]);
  });

  it('dieselbe Wohnung wird weiter erkannt: ein zweiter Vertrag ueber „2. OG Mitte links“', () => {
    const { einheiten } = lauf(VERTRAEGE);
    const haus = { id: 'haus-a', einheiten } as unknown as Objekt;
    const w = wohnungImObjekt(haus, { einheit_bezeichnung: feld('2.OG Mitte links'), wohnungsnummer: feld('17', null) }, TAG);
    expect(w.erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'e-8' });
  });
});

describe('Die gelesene Etage (ADR 0390, Punkt 9)', () => {
  it('nennt die Lage kein Geschoss, kommt das der Etage in die Bezeichnung (Durchsicht, Befund 4)', () => {
    const { felder } = baueVorschlag(GEPRUEFT, roh({ einheit_lage: 'links', einheit_etage: '2. Obergeschoss' }), {});
    expect(felder.einheit_bezeichnung.wert).toBe('2. OG links');
    // Nennt die Lage ein Geschoss, gilt sie, und die Etage bleibt draussen.
    const zwei = baueVorschlag(GEPRUEFT, roh({ einheit_lage: 'DG rechts', einheit_etage: '21. Obergeschoss' }), {});
    expect(zwei.felder.einheit_bezeichnung.wert).toBe('DG rechts');
  });

  it('zaehlt zum Erkennen nur, wo die Lage kein Geschoss nennt', () => {
    expect(gelesenesStockwerk({ einheit_bezeichnung: feld('1. OG Mitte'), einheit_etage: feld('21. Obergeschoss') })).toBeNull();
    expect(gelesenesStockwerk({ einheit_bezeichnung: feld('links'), einheit_etage: feld('2. Obergeschoss') })).toBe('2. Obergeschoss');
  });
});

describe('Die Postleitzahl aus den Dokumenten desselben Hauses (ADR 0390, Punkt 6)', () => {
  const gelesen = { strasse: 'Grünleswiesen', hausnummer: '21', plz: null, ort: 'Musterstadt-Nord' };
  const zeuge = (plz: string, mehr: Partial<Plzzeuge> = {}, anschrift: Partial<Plzzeuge['anschrift']> = {}): Plzzeuge => ({
    beleg_id: `b-${plz}`, plz_klar: true, ausschnitt: `Grünleswiesen 21, ${plz} Musterstadt`,
    ...mehr,
    anschrift: { strasse: 'Grünleswiesen', hausnummer: '21', plz, ort: 'Musterstadt', ...anschrift },
  });

  it('schlaegt die eine klar gelesene vor, mit dem Dokument', () => {
    expect(plzAusDemselbenHaus(gelesen, [zeuge('70619'), zeuge('70619', { beleg_id: 'b-2' })]))
      .toMatchObject({ plz: '70619', zeuge: { beleg_id: 'b-70619' } });
  });

  it('ueberstimmt keine gelesene, und schweigt bei zwei verschiedenen oder unsicheren', () => {
    expect(plzAusDemselbenHaus({ ...gelesen, plz: '70771' }, [zeuge('70619')])).toBeNull();
    expect(plzAusDemselbenHaus(gelesen, [zeuge('70619'), zeuge('70617')])).toBeNull();
    expect(plzAusDemselbenHaus(gelesen, [zeuge('70619', { plz_klar: false })])).toBeNull();
  });

  it('eine Doppelnummer ist nicht dasselbe Haus (Sollwert A7), ein anderer Ort auch nicht', () => {
    expect(plzAusDemselbenHaus({ ...gelesen, hausnummer: '21/23' }, [zeuge('70619')])).toBeNull();
    expect(plzAusDemselbenHaus(gelesen, [zeuge('70619', {}, { ort: 'Esslingen' })])).toBeNull();
  });
});

describe('Der Ortsteil derselben Stadt (ADR 0390, Punkt 7)', () => {
  it('zaehlt als nicht abweichend, nicht als bestaetigt', () => {
    const v = vergleicheAnschrift(
      { strasse: 'Musterweg', hausnummer: '12', plz: null, ort: 'Berlin-Mitte' },
      { strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin' },
    );
    expect(v.plz_ort).toMatchObject({ stufe: 'nicht_gelesen', ort: 'fehlt', stadtteil: true });
  });

  it('bleibt ein Hinweis, wenn die Postleitzahl abweicht', () => {
    const v = vergleicheAnschrift(
      { strasse: 'Musterweg', hausnummer: '12', plz: '10117', ort: 'Berlin-Mitte' },
      { strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin' },
    );
    expect(v.plz_ort).toMatchObject({ plz: 'abweichend', ort: 'abweichend' });
  });
});

describe('Ein aehnliches Haus nach der Regel aus ADR 0228 (ADR 0390, Punkt 5)', () => {
  const HAUS = { id: 'h1', strasse: 'Brakonistraße', hausnummer: '7', plz: '70619', ort: 'Stuttgart' };
  const haeuser = [{ objekt_id: 'h1', name: 'Brakonistraße 7' }];
  const erkenne = (a: { strasse: string; hausnummer: string; plz: string | null; ort: string | null }) =>
    sucheHaus(a, [HAUS], { wer: 'Der Vertrag', zweck: 'anlegen' }).erkennung;

  // Lasses Antwort auf Frage 38 (a): ohne Frage nur bei buchstabengleicher
  // Strasse; innerhalb der Staffel der Lesefehler die kurze Frage.
  const fall = (strasse: string, bestand: string) => {
    const haus = { id: 'h1', strasse: bestand, hausnummer: '3', plz: '70619', ort: 'Stuttgart' };
    const gelesen = { strasse, hausnummer: '3', plz: '70619', ort: 'Stuttgart' };
    const e = sucheHaus(gelesen, [haus], { wer: 'Der Vertrag', zweck: 'anlegen' }).erkennung;
    return { e, k: hausklaerungVertrag(e, gelesen, [{ objekt_id: 'h1', name: bestand }], {}) };
  };

  it('buchstabengleich (Abkuerzung, Umlautpunkte): dasselbe Haus, ohne Frage', () => {
    expect(fall('Hauptstr.', 'Hauptstraße').k).toMatchObject({ frage: null, objekt: 'h1' });
    expect(fall('Kahlerweg', 'Kählerweg').k).toMatchObject({ frage: null, objekt: 'h1' });
  });

  it('nur innerhalb der Staffel der Lesefehler: die kurze Frage', () => {
    for (const [gelesen, bestand] of [['Bergstraße', 'Burgstraße'], ['Kirchenweg', 'Lerchenweg']]) {
      const { k } = fall(gelesen, bestand);
      expect(k.objekt, `${gelesen}/${bestand}`).toBeUndefined();
      expect(k.frage?.dasselbe_objekt, `${gelesen}/${bestand}`).toBe(true);
      expect(k.frage?.kandidat?.objekt_id).toBe('h1');
    }
  });

  it('die Abrechnung bleibt, wie sie war', () => {
    const { e } = fall('Bergstraße', 'Burgstraße');
    expect(hausOhnePruefseite(e)).toMatchObject({ darf: false });
    expect(hausOhnePruefseiteVertrag(e)).toEqual(hausOhnePruefseite(e));
    // Die Umlautpunkte halten die Abrechnung weiter an, den Vertrag nicht.
    const umlaut = fall('Kahlerweg', 'Kählerweg').e;
    expect(hausOhnePruefseite(umlaut)).toMatchObject({ darf: false });
    expect(hausOhnePruefseiteVertrag(umlaut)).toEqual({ darf: true, objekt_id: 'h1' });
  });

  it('eine abweichende Postleitzahl haelt den Vertrag weiter an', () => {
    const e = erkenne({ strasse: 'Barkonistraße', hausnummer: '7', plz: '70771', ort: 'Stuttgart' });
    expect(hausOhnePruefseiteVertrag(e)).toMatchObject({ darf: false });
  });

  it('verschieden (andere Hausnummer): neues Haus ohne Frage; unklar: die kurze Frage', () => {
    const anders = { strasse: 'Brakonistraße', hausnummer: '9', plz: '70619', ort: 'Stuttgart' };
    expect(hausklaerungVertrag(erkenne(anders), anders, haeuser, {})).toMatchObject({ frage: null, objekt: null, objekt_neu: true });
    const unklar = { strasse: 'Brakonistraße', hausnummer: '7', plz: '14467', ort: 'Potsdam' };
    expect(hausklaerungVertrag(erkenne(unklar), unklar, haeuser, {}).frage?.dasselbe_objekt).toBe(true);
  });
});

describe('Ein neues Objekt nur mit sicher gelesener Anschrift (Durchsicht zu ADR 0390, Befund 2)', () => {
  const objekte = [{ id: 'haus-1', strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin', einheiten: [] }] as unknown as Objekt[];
  const felder = {
    beginn: feld('2020-01-01'), mieter_vorname: feld('Erika'), mieter_nachname: feld('Muster'),
    objekt_strasse: feld('Musterweg'), objekt_hausnummer: feld('21', 0.4, true), objekt_plz: feld('10115'), objekt_ort: feld('Berlin'),
    einheit_bezeichnung: feld('EG links'),
  };
  const rueckfragen = (antworten: Record<string, { antwort: string; wert?: string; am: string }>) => vertragsrueckfragen({
    felder, mieter: [], objekte, haeuser: [{ objekt_id: 'haus-1', name: 'Musterweg 12' }],
    zuordnung: zuordnungAusBestand(objekte, felder, TAG), tag: TAG, personen: [], kopfId: 'k',
    antworten, zurueckgeholt: false, mietanpassungen: 0, lesung: true,
  });
  const schluessel = 'rueckfrage_wert|objekt_hausnummer|21';

  it('legt bei unsicher gelesener Hausnummer nichts neu an, sondern fragt nach ihr', () => {
    const r = rueckfragen({});
    expect(r.stand.weg).toBe('fragen');
    expect(r.stand.objekt_neu).toBeUndefined();
    expect(r.stand.rueckfragen.map((f) => f.schluessel)).toContain(schluessel);
  });

  it('sucht mit der beantworteten Hausnummer noch einmal: das Objekt steht schon im Bestand', () => {
    const r = rueckfragen({ [schluessel]: { antwort: 'anders', wert: '12', am: 'x' } });
    expect(r.klaerung.objekt).toBe('haus-1');
    expect(r.nach_anschrift?.haus?.objekt_id).toBe('haus-1');
    expect(r.stand.objekt_neu).toBeUndefined();
    expect(r.stand.weg).toBe('ohne_pruefseite');
  });

  it('bleibt es nach der Antwort ein anderes Haus, entsteht es neu, ohne weitere Frage', () => {
    const r = rueckfragen({ [schluessel]: { antwort: 'stimmt', am: 'x' } });
    expect(r.klaerung.objekt).toBeNull();
    expect(r.stand.objekt_neu).toBe(true);
  });
});

describe('Die Kurzabfrage zur Anschrift und zur Lage (ADR 0390, Punkte 6 und 8)', () => {
  const neu: Hausklaerung = { frage: null, folgefrage: null, objekt: null, ist_weg: undefined, nicht_fragbar: null, objekt_neu: true };
  const felder = {
    beginn: feld('2020-01-01'), mieter_vorname: feld('Erika'), mieter_nachname: feld('Muster'),
    objekt_strasse: feld('Grünleswiesen'), objekt_hausnummer: feld('21'), objekt_ort: feld('Musterstadt'),
    objekt_plz: {
      ...feld(null, null, false),
      vorschlag_aus_dokument: { wert: '70619', beleg_id: 'b-1', ausschnitt: null, satz: 'Ein anderes Dokument mit derselben Anschrift nennt die Postleitzahl 70619.' },
    },
    einheit_bezeichnung: { ...feld('UG', 0.99, false), seite_offen: ['links', 'rechts'] },
  };

  it('fragt nach der Postleitzahl mit dem Vorschlag und nach der offenen Seite, ohne Pruefseite', () => {
    const s = rueckfragenZumVertrag({ felder, haus: neu, einheitNeu: true, nichtFragbar: [], antworten: {} });
    expect(s.weg).toBe('fragen');
    expect(s.objekt_neu).toBe(true);
    const plz = s.rueckfragen.find((f) => f.feld === 'objekt_plz')!;
    expect(plz.vorschlag?.wert).toBe('70619');
    expect(plz.gelesen).toBeNull();
    const lageFrage = s.rueckfragen.find((f) => f.feld === 'einheit_bezeichnung')!;
    expect(lageFrage.seiten).toEqual(['links', 'rechts']);
    expect(lageFrage.satz).toBe('Bei „UG“ war nicht zu erkennen, welche Seite gilt. Welche ist es: links oder rechts?');
  });

  it('ohne Vorschlag bleibt die Postleitzahl eine offene Frage, nie geraten', () => {
    const ohne = { ...felder, objekt_plz: feld(null, null, false) };
    const s = rueckfragenZumVertrag({ felder: ohne, haus: neu, einheitNeu: true, nichtFragbar: [], antworten: {} });
    const plz = s.rueckfragen.find((f) => f.feld === 'objekt_plz')!;
    expect(plz.vorschlag).toBeUndefined();
    expect(plz.antworten).toEqual(['anders']);
  });
});
