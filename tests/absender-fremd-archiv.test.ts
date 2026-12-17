// Der Absender ist „jemand anderes“: die Abrechnung geht ins Archiv (ADR 0389,
// Punkt 7; ADR 0391). Ohne Datenbank: die Regel rein, das Ablegen gegen einen
// Nachbau des Clients, der mitschreibt.

import { describe, expect, it } from 'vitest';
import {
  absenderIstFremd, holeAbrechnungenDesAbsendersZurueck, legeFremdeAbrechnungenAb,
} from '../lib/server/eigene-abrechnung.ts';
import { aendereRolleDesNamens } from '../lib/server/hinweisantworten.ts';
import { archivantwort, imArchiv } from '../lib/fremde-abrechnung.ts';
import { alsArchivierteAbrechnung } from '../lib/server/archiv.ts';
import { namensschluessel } from '../lib/beleg/personen.ts';
import type { GemerkterName } from '../lib/beleg/bekannte-namen.ts';
import type { GepruefteEigeneAbrechnung } from '../lib/beleg/pruefung.ts';
import type { Angemeldet } from '../lib/server/supabase.ts';

const FREMD = 'Erika Fremdeigentümerin';
const eintrag = (name: string, rolle: GemerkterName['rolle']): GemerkterName =>
  ({ id: `n-${name}`, name, schluessel: namensschluessel(name), rolle, geaendert_am: '2026-10-16T10:00:00Z' });

describe('Ob der Absender laut Liste jemand anderes ist', () => {
  const lage = { profil: null, namen: [eintrag(FREMD, 'fremd')] };
  it('ja, bei gleichem Schluessel', () => {
    expect(absenderIstFremd({ absender: FREMD, mieter: [] }, lage)).toBe(true);
  });
  it('nein bei blosser Aehnlichkeit: ein Buchstabe anders ist nicht derselbe Name', () => {
    expect(absenderIstFremd({ absender: 'Erika Fremdeigentümerinn', mieter: [] }, lage)).toBe(false);
  });
  it('nein bei einer anderen Rolle, und nein ohne Absender', () => {
    expect(absenderIstFremd({ absender: FREMD, mieter: [] }, { profil: null, namen: [eintrag(FREMD, 'hausverwaltung')] })).toBe(false);
    expect(absenderIstFremd({ absender: null, mieter: [] }, lage)).toBe(false);
  });
});

describe('Der Eintrag im Archiv nennt, warum', () => {
  it('der Absender als jemand anderes', () => {
    expect(archivantwort({ abrechnung_archiv: { antwort: 'absender_fremd', am: 'x' } })).toBe('absender_fremd');
    const e = alsArchivierteAbrechnung('kopf', null, 'absender_fremd');
    expect(e).toMatchObject({ grund: 'von_ihnen_keinem_objekt', eingeordnet_von: 'vermieter' });
    expect(e.satz).toContain('Absender');
  });
});

// --- Gegen einen Nachbau des Clients ---------------------------------------

type Anfrage = { tabelle: string; art: string; filter: unknown[][]; daten?: unknown };

function nachbau(antwort: (a: Anfrage) => unknown) {
  const protokoll: Anfrage[] = [];
  const client = {
    from(tabelle: string) {
      const a: Anfrage = { tabelle, art: 'select', filter: [] };
      const kette: Record<string, unknown> = {};
      const fertig = () => { protokoll.push(a); return { data: antwort(a) ?? null, error: null }; };
      kette.select = () => kette;
      for (const art of ['insert', 'update', 'delete', 'upsert']) {
        kette[art] = (daten?: unknown) => { a.art = art; a.daten = daten; return kette; };
      }
      for (const name of ['eq', 'neq', 'is', 'in', 'order', 'limit', 'not']) {
        kette[name] = (...args: unknown[]) => { a.filter.push([name, ...args]); return kette; };
      }
      kette.maybeSingle = async () => fertig();
      kette.single = async () => fertig();
      kette.then = (weiter: (x: unknown) => unknown, abbruch?: (x: unknown) => unknown) =>
        Promise.resolve().then(fertig).then(weiter, abbruch);
      return kette;
    },
    storage: { from: () => ({ move: async () => ({ error: null }) }) },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
  return { angemeldet, protokoll, geschrieben: () => protokoll.filter((a) => a.art !== 'select') };
}

const hat = (a: Anfrage, ...filter: unknown[]) => a.filter.some((f) => JSON.stringify(f) === JSON.stringify(filter));

/** Zwei offene Abrechnungen: eine des fremden Absenders, eine eines aehnlich geschriebenen. */
function bestand(rolle: GemerkterName['rolle'] = 'fremd') {
  const lesung = (absender: string) => ({ form: 'eigene_abrechnung', absender, mieter: [] } as unknown as GepruefteEigeneAbrechnung);
  return (a: Anfrage): unknown => {
    switch (a.tabelle) {
      case 'profil': return null;
      case 'bekannter_name': {
        const e = eintrag(FREMD, rolle);
        return [{ ...e, erstellt_am: e.geaendert_am }];
      }
      case 'beleg':
        // Das bedingte Schreiben der Antworten trifft seine Zeile (ADR 0419).
        if (a.art === 'update') return [{ id: 'fremd-1' }];
        if (a.art !== 'select') return null;
        if (hat(a, 'eq', 'geltende_art', 'eigene_abrechnung')) {
          return [{ id: 'fremd-1', hinweis_antworten: {} }, { id: 'aehnlich-1', hinweis_antworten: {} }];
        }
        if (hat(a, 'eq', 'teil_von', 'fremd-1')) return [];
        return {
          id: 'fremd-1', teil_von: null, geltende_art: 'eigene_abrechnung', objekt_id: null,
          vom_nutzer_geprueft: false, automatisch_uebernommen_am: null, hinweis_antworten: {}, datei_pfad: null,
        };
      case 'beleg_extraktion':
        return [
          { beleg_id: 'fremd-1', vorschlag: lesung(FREMD) },
          { beleg_id: 'aehnlich-1', vorschlag: lesung('Erika Fremdeigentümerinn') },
        ];
      default:
        return a.art === 'select' ? [] : null;
    }
  };
}

describe('Die gemerkte Antwort legt offene Abrechnungen ab (ADR 0389, Punkt 7)', () => {
  it('nur die mit gleichem Schluessel, offene, nicht zurueckgeholte, und mit dem Grund im Vermerk', async () => {
    const n = nachbau(bestand());
    const ab = await legeFremdeAbrechnungenAb(n.angemeldet);
    if (!Array.isArray(ab)) throw new Error(JSON.stringify(ab));
    expect(ab.map((a) => a.beleg_id)).toEqual(['fremd-1']);

    const gefragt = n.protokoll.find((a) => a.tabelle === 'beleg' && hat(a, 'eq', 'geltende_art', 'eigene_abrechnung'))!;
    expect(hat(gefragt, 'eq', 'vom_nutzer_geprueft', false)).toBe(true);
    expect(hat(gefragt, 'is', 'automatisch_uebernommen_am', null)).toBe(true);
    expect(hat(gefragt, 'is', 'zurueckgeholt_am', null)).toBe(true);

    const vermerk = n.geschrieben().find((a) => a.tabelle === 'beleg'
      && JSON.stringify(a.daten ?? null).includes('abrechnung_archiv'))!;
    const spalte = (vermerk.daten as { hinweis_antworten: unknown }).hinweis_antworten;
    expect(imArchiv(spalte)).toBe(true);
    expect(archivantwort(spalte)).toBe('absender_fremd');
  });

  it('nach dem Lesen nur das eine Dokument', async () => {
    const n = nachbau(bestand());
    await legeFremdeAbrechnungenAb(n.angemeldet, 'fremd-1');
    const gefragt = n.protokoll.find((a) => a.tabelle === 'beleg' && hat(a, 'eq', 'geltende_art', 'eigene_abrechnung'))!;
    expect(hat(gefragt, 'eq', 'id', 'fremd-1')).toBe(true);
  });

  it('ohne Eintrag „fremd“ in der Liste liest es keine Abrechnung und legt nichts ab', async () => {
    const n = nachbau(bestand('hausverwaltung'));
    expect(await legeFremdeAbrechnungenAb(n.angemeldet)).toEqual([]);
    expect(n.protokoll.some((a) => a.tabelle === 'beleg')).toBe(false);
    expect(n.geschrieben()).toEqual([]);
  });
});

/* ADR 0394, Punkt 1: setzt der Vermieter einen Namen in der Liste spaeter auf
   „jemand anderes“, gehen dessen offene Abrechnungen sofort ins Archiv, ueber
   denselben Weg wie nach der Antwort im Fenster. Punkt 2: eine andere Rolle
   holt nichts zurueck und legt nichts ab. */
describe('Die Rolle „jemand anderes“ nachtraeglich in der Liste (ADR 0394)', () => {
  const ID = '0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f';

  /** Der Bestand von oben, mit einem Eintrag, dessen Rolle sich aendern laesst. */
  function mitRolle(anfang: GemerkterName['rolle']) {
    let rolle = anfang;
    const rest = (r: GemerkterName['rolle']) => bestand(r);
    return (a: Anfrage): unknown => {
      if (a.tabelle === 'bekannter_name' && a.art === 'update') {
        rolle = (a.daten as { rolle: GemerkterName['rolle'] }).rolle;
        const e = { ...eintrag(FREMD, rolle), id: ID };
        return { ...e, erstellt_am: e.geaendert_am };
      }
      return rest(rolle)(a);
    };
  }

  it('legt die offenen Abrechnungen dieses Absenders ab und nennt sie', async () => {
    const n = nachbau(mitRolle('hausverwaltung'));
    const r = await aendereRolleDesNamens(n.angemeldet, ID, { rolle: 'fremd' });
    if (!r.ok) throw new Error(r.meldung);
    expect(r.name.rolle).toBe('fremd');
    // Nur die mit gleichem Schluessel; die aehnlich geschriebene bleibt offen.
    expect(r.abrechnungen_archiviert?.map((a) => a.beleg_id)).toEqual(['fremd-1']);
    const vermerk = n.geschrieben().find((a) => a.tabelle === 'beleg'
      && JSON.stringify(a.daten ?? null).includes('abrechnung_archiv'))!;
    expect(archivantwort((vermerk.daten as { hinweis_antworten: unknown }).hinweis_antworten)).toBe('absender_fremd');
    // Erst die Rolle, dann das Ablegen: sonst faende es den Absender nicht.
    const reihe = n.geschrieben().map((a) => a.tabelle);
    expect(reihe.indexOf('bekannter_name')).toBeLessThan(reihe.indexOf('beleg'));
  });

  it('fragt nur offene, nicht zurueckgeholte Abrechnungen', async () => {
    const n = nachbau(mitRolle('bin_ich'));
    await aendereRolleDesNamens(n.angemeldet, ID, { rolle: 'fremd' });
    const gefragt = n.protokoll.find((a) => a.tabelle === 'beleg' && hat(a, 'eq', 'geltende_art', 'eigene_abrechnung'))!;
    expect(hat(gefragt, 'eq', 'vom_nutzer_geprueft', false)).toBe(true);
    expect(hat(gefragt, 'is', 'automatisch_uebernommen_am', null)).toBe(true);
    expect(hat(gefragt, 'is', 'zurueckgeholt_am', null)).toBe(true);
  });

  it('eine andere Rolle legt nichts ab und holt nichts zurueck', async () => {
    const n = nachbau(mitRolle('fremd'));
    const r = await aendereRolleDesNamens(n.angemeldet, ID, { rolle: 'hausverwaltung' });
    if (!r.ok) throw new Error(r.meldung);
    expect('abrechnungen_archiviert' in r).toBe(false);
    expect(n.protokoll.some((a) => a.tabelle === 'beleg')).toBe(false);
    expect(n.geschrieben().map((a) => a.tabelle)).toEqual(['bekannter_name']);
  });

  it('eine ungueltige Rolle aendert nichts', async () => {
    const n = nachbau(mitRolle('hausverwaltung'));
    const r = await aendereRolleDesNamens(n.angemeldet, ID, { rolle: 'irgendwer' });
    expect(r.ok).toBe(false);
    expect(n.geschrieben()).toEqual([]);
  });
});

/* ADR 0394, Punkt 2 (Lasse, 2026-10-18): bekommt ein Name, der „jemand
   anderes“ war, wieder eine eigene Rolle, holt das nichts still zurueck. Die
   Antwort nennt die Anzahl, und „Zurueckholen“ holt genau die Abrechnungen,
   die wegen dieses Absenders im Archiv liegen. */
describe('Der Weg zurueck nach „jemand anderes“ (ADR 0394, Punkt 2)', () => {
  const ID = '0b6c2f3e-1d2a-4c5b-9e8f-7a6b5c4d3e2f';
  const vermerk = (antwort: string) => ({ abrechnung_archiv: { antwort, am: '2026-10-17T09:00:00Z' } });

  /**
   * Drei Abrechnungen im Archiv und eine offene: `wegen-1` wegen dieses
   * Absenders, `keinobjekt-1` vom selben Absender, aber nach „keines“,
   * `anderer-1` wegen eines anderen Absenders.
   */
  function archiv(anfang: GemerkterName['rolle']) {
    let rolle = anfang;
    const lesung = (absender: string) => ({ form: 'eigene_abrechnung', absender, mieter: [] } as unknown as GepruefteEigeneAbrechnung);
    return (a: Anfrage): unknown => {
      switch (a.tabelle) {
        case 'profil': return null;
        case 'bekannter_name': {
          if (a.art === 'update') rolle = (a.daten as { rolle: GemerkterName['rolle'] }).rolle;
          const e = { ...eintrag(FREMD, rolle), id: ID };
          const z = { ...e, erstellt_am: e.geaendert_am };
          return a.art === 'update' ? z : [z];
        }
        case 'beleg': {
          if (a.art !== 'select') return [{ id: 'x' }];
          const zeilen = [
            { id: 'wegen-1', hinweis_antworten: { ...vermerk('absender_fremd'), andere: { antwort: 'ja', am: 'y' } } },
            { id: 'keinobjekt-1', hinweis_antworten: vermerk('kein_objekt') },
            { id: 'anderer-1', hinweis_antworten: vermerk('absender_fremd') },
            { id: 'offen-1', hinweis_antworten: {} },
          ];
          // Das bedingte Schreiben liest seine eine Zeile neu (ADR 0419).
          const nurEine = a.filter.length === 1 && a.filter[0][0] === 'eq' && a.filter[0][1] === 'id';
          return nurEine ? zeilen.find((z) => z.id === a.filter[0][2]) ?? null : zeilen;
        }
        case 'beleg_extraktion':
          return [
            { beleg_id: 'wegen-1', vorschlag: lesung(FREMD) },
            { beleg_id: 'keinobjekt-1', vorschlag: lesung(FREMD) },
            { beleg_id: 'anderer-1', vorschlag: lesung('Otto Ganzanders') },
            { beleg_id: 'offen-1', vorschlag: lesung(FREMD) },
          ];
        default:
          return a.art === 'select' ? [] : null;
      }
    };
  }

  it('nennt beim Wechsel weg von „jemand anderes“ die Anzahl und holt nichts still zurueck', async () => {
    const n = nachbau(archiv('fremd'));
    const r = await aendereRolleDesNamens(n.angemeldet, ID, { rolle: 'hausverwaltung' });
    if (!r.ok) throw new Error(r.meldung);
    expect(r.im_archiv_wegen_absender).toBe(1);
    expect(n.geschrieben().map((a) => a.tabelle)).toEqual(['bekannter_name']);
  });

  it('fragt nicht, wenn der Name vorher nicht „jemand anderes“ war', async () => {
    const n = nachbau(archiv('hausverwaltung'));
    const r = await aendereRolleDesNamens(n.angemeldet, ID, { rolle: 'bin_ich' });
    if (!r.ok) throw new Error(r.meldung);
    expect('im_archiv_wegen_absender' in r).toBe(false);
  });

  it('holt genau die wegen dieses Absenders zurueck, ohne Vermerk, mit den anderen Antworten, wie vor dem Archiv', async () => {
    const n = nachbau(archiv('hausverwaltung'));
    const r = await holeAbrechnungenDesAbsendersZurueck(n.angemeldet, ID);
    if (!r.ok) throw new Error(r.meldung);
    expect(r).toEqual({ ok: true, name_id: ID, zurueckgeholt: ['wegen-1'] });
    const geschrieben = n.geschrieben();
    expect(geschrieben).toHaveLength(1);
    expect(hat(geschrieben[0], 'eq', 'id', 'wegen-1')).toBe(true);
    const daten = geschrieben[0].daten as Record<string, unknown>;
    expect(imArchiv(daten.hinweis_antworten)).toBe(false);
    expect(daten.hinweis_antworten).toEqual({ andere: { antwort: 'ja', am: 'y' } });
    // Kein `zurueckgeholt_am`: wird der Name wieder fremd, gehen sie wieder mit.
    // Die Fassung zaehlt jedes Schreiben der Spalte (ADR 0419).
    expect(Object.keys(daten).sort()).toEqual(['hinweis_antworten', 'hinweis_antworten_fassung']);
  });

  it('holt nichts zurueck, solange der Name „jemand anderes“ ist', async () => {
    const n = nachbau(archiv('fremd'));
    const r = await holeAbrechnungenDesAbsendersZurueck(n.angemeldet, ID);
    expect(r.ok ? 'ok' : [r.code, r.kennung]).toEqual(['zustand_unmoeglich', 'frage_erledigt']);
    expect(n.geschrieben()).toEqual([]);
  });

  it('kennt einen Namen nicht, der nicht in der Liste steht', async () => {
    const n = nachbau(archiv('hausverwaltung'));
    const r = await holeAbrechnungenDesAbsendersZurueck(n.angemeldet, 'gibt-es-nicht');
    expect(r.ok ? 'ok' : [r.code, r.kennung]).toEqual(['name_nicht_gefunden', 'gibt_es_nicht_mehr']);
  });
});
