// Die Antwort zur Eigentuemergemeinschaft ist die des Vermieters. ADR 0369,
// Punkt 6, Migration 0128.
//
// Zwei Teile. Die Regeln sind rein und laufen immer: was ein Speichern des
// Objektformulars schreibt, und wann die Abrechnung fragt. Der zweite Teil
// laeuft gegen die Uebungsdatenbank (ISOLATIONSTEST=ja), wie
// tests/stammdaten.test.ts: die Spalte aus 0128, ihre Bedingung, und dass
// Anlegen, Aendern und die Antwort in der Abrechnung sie wirklich schreiben.
// Ohne Datenbank wird er uebersprungen; er laeuft in der CI.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  eigentuemergemeinschaftBeimSpeichern, fragtNachEigentuemergemeinschaft, setzeEigentuemergemeinschaft,
} from '@/lib/server/eigentuemergemeinschaft';
import { aendereObjekt, legeObjektAn } from '@/lib/server/stammdaten';
import type { Objektaenderung } from '@/lib/server/stammdaten';

const JETZT = '2026-10-15T10:00:00.000Z';
const FRUEHER = '2026-10-12T09:00:00.000Z';

describe('Was das Speichern des Objektformulars schreibt (ADR 0369, Punkt 6)', () => {
  it('beim Anlegen: ja oder nein ist eine Antwort mit Zeitpunkt, null ist offen, ohne Angabe nichts', () => {
    expect(eigentuemergemeinschaftBeimSpeichern(true, null, JETZT))
      .toEqual({ ist_weg: true, eigentuemergemeinschaft_beantwortet_am: JETZT });
    expect(eigentuemergemeinschaftBeimSpeichern(false, null, JETZT))
      .toEqual({ ist_weg: false, eigentuemergemeinschaft_beantwortet_am: JETZT });
    expect(eigentuemergemeinschaftBeimSpeichern(null, null, JETZT)).toEqual({ ist_weg: null });
    expect(eigentuemergemeinschaftBeimSpeichern(undefined, null, JETZT)).toEqual({});
  });

  it('dieselbe Angabe wie bisher laesst Antwort und Zeitpunkt stehen', () => {
    for (const w of [true, false]) {
      expect(eigentuemergemeinschaftBeimSpeichern(w, { ist_weg: w, eigentuemergemeinschaft_beantwortet_am: FRUEHER }, JETZT))
        .toEqual({});
    }
    expect(eigentuemergemeinschaftBeimSpeichern(null, { ist_weg: null, eigentuemergemeinschaft_beantwortet_am: null }, JETZT))
      .toEqual({});
  });

  it('null setzt ein gegebenes Nein nicht zurueck: das Formular schickt null fuer ein nicht angehaktes Kaestchen', () => {
    expect(eigentuemergemeinschaftBeimSpeichern(null, { ist_weg: false, eigentuemergemeinschaft_beantwortet_am: FRUEHER }, JETZT))
      .toEqual({});
  });

  it('ein abgewaehltes Ja ist ein Nein, mit Zeitpunkt, und nie wieder offen', () => {
    expect(eigentuemergemeinschaftBeimSpeichern(null, { ist_weg: true, eigentuemergemeinschaft_beantwortet_am: FRUEHER }, JETZT))
      .toEqual({ ist_weg: false, eigentuemergemeinschaft_beantwortet_am: JETZT });
  });

  it('eine wirkliche Aenderung schreibt, mit neuem Zeitpunkt', () => {
    expect(eigentuemergemeinschaftBeimSpeichern(true, { ist_weg: false, eigentuemergemeinschaft_beantwortet_am: FRUEHER }, JETZT))
      .toEqual({ ist_weg: true, eigentuemergemeinschaft_beantwortet_am: JETZT });
    expect(eigentuemergemeinschaftBeimSpeichern(false, { ist_weg: null, eigentuemergemeinschaft_beantwortet_am: null }, JETZT))
      .toEqual({ ist_weg: false, eigentuemergemeinschaft_beantwortet_am: JETZT });
  });
});

describe('Wann die Abrechnung fragt (ADR 0369, Punkt 6)', () => {
  it('nur solange der Vermieter nicht geantwortet hat', () => {
    expect(fragtNachEigentuemergemeinschaft({ ist_weg: null, eigentuemergemeinschaft_beantwortet_am: null })).toBe(true);
    expect(fragtNachEigentuemergemeinschaft({ ist_weg: false, eigentuemergemeinschaft_beantwortet_am: FRUEHER })).toBe(false);
    expect(fragtNachEigentuemergemeinschaft({ ist_weg: true, eigentuemergemeinschaft_beantwortet_am: null })).toBe(false);
    // Eine Zeile ohne die Spalte fragt wie vor ADR 0369 nur bei null.
    expect(fragtNachEigentuemergemeinschaft({ ist_weg: null })).toBe(true);
    expect(fragtNachEigentuemergemeinschaft({})).toBe(false);
  });
});

// --- Gegen die Datenbank -----------------------------------------------------

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
type Angemeldet = { client: SupabaseClient; benutzerId: string; email: string; token: string };
const konto = { id: '', email: `weg-${kennung}@example.invalid`, passwort: `W!${kennung}aaa` };
let alsA: Angemeldet;

function haus(bezeichnung: string, istWeg: boolean | null): Objektaenderung {
  return {
    bezeichnung,
    strasse: 'Uebungsweg', hausnummer: kennung, plz: '34117', ort: 'Uebungsstadt',
    heizungsart: 'zentral_gas',
    warmwasser_verbunden: true,
    verbrauchsanteil_heizung: 0.7,
    verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true,
    baujahr: 1974,
    ist_weg: istWeg,
    miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: 'leistung',
    wirtschaftsjahr_beginn_monat: 1,
    wirtschaftsjahr_beginn_tag: 1,
    einheiten: [{
      bezeichnung: 'Einheit 1',
      etage: 'EG', wohnflaeche_m2: 76, miteigentumsanteil: null, zimmer: 3,
      nutzungsart: 'wohnen', wird_vermietet: false, hat_feuerstaette: false,
      mietverhaeltnisse: [],
    }],
  };
}

async function stand(objektId: string) {
  const z = await dienst!.from('objekt')
    .select('ist_weg, eigentuemergemeinschaft_beantwortet_am').eq('id', objektId).single();
  if (z.error) throw new Error(z.error.message);
  return z.data;
}

beforeAll(async () => {
  if (!laufen) return;
  const { data, error } = await dienst!.auth.admin.createUser({
    email: konto.email, password: konto.passwort, email_confirm: true,
  });
  if (error) throw new Error(`Nutzer: ${error.message}`);
  konto.id = data.user.id;
  const pf = await dienst!.from('profil').insert({ id: data.user.id, anzeigename: 'Eigentuemergemeinschaft A' });
  if (pf.error) throw new Error(`Profil: ${pf.error.message}`);
  const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
  const an = await client.auth.signInWithPassword({ email: konto.email, password: konto.passwort });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  alsA = { client, benutzerId: konto.id, email: konto.email, token: an.data.session?.access_token ?? '' };
}, 30_000);

afterAll(async () => {
  if (!laufen) return;
  if (konto.id) await dienst!.auth.admin.deleteUser(konto.id);
});

describe.runIf(laufen)('Die Antwort steht am Haus (Migration 0128)', () => {
  it('ein neues Haus ohne Antwort ist offen, ohne Zeitpunkt', async () => {
    const neu = await legeObjektAn(alsA, haus(`Offen ${kennung}`, null));
    if (!neu.ok) throw new Error(neu.meldung);
    expect(await stand(neu.objekt.id)).toEqual({ ist_weg: null, eigentuemergemeinschaft_beantwortet_am: null });
  });

  it('die Antwort in der Abrechnung haelt Zeitpunkt fest, und ein Speichern mit null setzt sie nicht zurueck', async () => {
    const neu = await legeObjektAn(alsA, { ...haus(`Nein ${kennung}`, null), hausnummer: `${kennung}a` });
    if (!neu.ok) throw new Error(neu.meldung);
    const id = neu.objekt.id;
    const gesetzt = await setzeEigentuemergemeinschaft(alsA, id, { ist_weg: false });
    expect(gesetzt.ok).toBe(true);
    const nachAntwort = await stand(id);
    expect(nachAntwort.ist_weg).toBe(false);
    expect(nachAntwort.eigentuemergemeinschaft_beantwortet_am).not.toBeNull();

    // Das Objektformular schickt null fuer ein nicht angehaktes Kaestchen.
    const vorlage = haus(`Nein ${kennung}`, null);
    const gespeichert = await aendereObjekt(alsA, id, {
      ...vorlage, hausnummer: `${kennung}a`,
      einheiten: [{ ...vorlage.einheiten[0], id: neu.objekt.einheiten[0].id }],
    });
    if (!gespeichert.ok) throw new Error(gespeichert.meldung);
    expect(await stand(id)).toEqual(nachAntwort);
    expect(gespeichert.objekt.ist_weg_beantwortet_am).toBe(nachAntwort.eigentuemergemeinschaft_beantwortet_am);
  });

  it('ein angehaktes Ja beim Anlegen ist eine Antwort', async () => {
    const neu = await legeObjektAn(alsA, { ...haus(`Ja ${kennung}`, true), hausnummer: `${kennung}b` });
    if (!neu.ok) throw new Error(neu.meldung);
    const s = await stand(neu.objekt.id);
    expect(s.ist_weg).toBe(true);
    expect(s.eigentuemergemeinschaft_beantwortet_am).not.toBeNull();
  });

  it('die Datenbank laesst eine festgehaltene Antwort nicht auf offen zuruecksetzen', async () => {
    const neu = await legeObjektAn(alsA, { ...haus(`Regel ${kennung}`, false), hausnummer: `${kennung}c` });
    if (!neu.ok) throw new Error(neu.meldung);
    const versuch = await dienst!.from('objekt').update({ ist_weg: null }).eq('id', neu.objekt.id);
    expect(versuch.error).not.toBeNull();
    expect((await stand(neu.objekt.id)).ist_weg).toBe(false);
  });
});
