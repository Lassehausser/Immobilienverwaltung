// Aus dem bestaetigten Vertragsvorschlag wird ein Mietverhaeltnis, ADR 0092.
//
// Geprueft wird hier die Form der Bestaetigung, ohne Datenbank: was an ihr
// fehlt und was an ihr widerspruechlich ist. Der Rest — anlegen, verknuepfen,
// abhaken — braucht Bestand und steht im Isolationstest und in der Route.
//
// Der Kern jeder dieser Pruefungen ist derselbe Satz: **der Server raet
// nicht.** Er nimmt, was der Vermieter bestaetigt hat, und weist ab, wo die
// Bestaetigung mehrdeutig ist — statt sich fuer eine Lesart zu entscheiden.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  bestaetigeUebernahme, legeAlsFruehererVertragAb, ohneBlickVertrag, rueckbauabsage, uebernahmemaengel,
  uebernimmVertrag, type Uebernahmeeingabe,
} from '@/lib/server/uebernahme';
import { ladeUndRechne } from '@/lib/server/abrechnung';
import { schliesseAbUndBestaetige } from '@/lib/server/abschluss';
import type { Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import { ersetzeMietverhaeltnisse, ladeObjektbaeume } from '@/lib/server/stammdaten';
import { heute, zuordnungAusBestand } from '@/lib/server/wiedererkennung';
import { grenzeFuer, tagDavor } from '@/lib/beleg/wiedererkennung';
import { grenzeDerSchreiben } from '@/lib/abrechnungsjahr';
import { trageAuszugEin } from '@/lib/server/vormieter';
import { legeVormieterSelbstAb } from '@/lib/server/vormieter-ablegen';
import { beantworteStichtag } from '@/lib/server/betragsherkunft';
import { vertragsvorschlag } from '@/lib/server/vertragsvorschlag';
import { beantworteHinweis } from '@/lib/server/hinweisantworten';
import { entferneBekanntenNamen, fremdeKoepfe } from '@/lib/server/bekannte-namen';
import { beantworteRueckfrage, ladeOffeneRueckfragen } from '@/lib/server/rueckfragen';
import { anpassungsvorschlag, offeneVertraege, wendeAnpassungAn } from '@/lib/server/mietanpassung';
import { AUSZUG_WIEDER_ANGEBEN, holeZurueck, ladeEinstufungen, ordneSchreibenEin } from '@/lib/server/archiv';
import { pruefeMietanpassung, type RohMietanpassung } from '@/lib/beleg/pruefung';
import type { Einheitseingabe, Mietverhaeltniseingabe, Objekteingabe } from '@/lib/vertrag';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konto = { id: '', email: `uebern-${kennung}@example.invalid`, passwort: `U!${kennung}xyz` };
let alsA: { client: SupabaseClient; benutzerId: string; email: string; token: string };

function mietverhaeltnis(
  aenderung: Partial<Mietverhaeltniseingabe> = {},
): Mietverhaeltniseingabe {
  return {
    bezeichnung: 'Gruenleswiesen 21, 2. OG links',
    hauptmieter: { vorname: 'Beate', nachname: 'Frey' },
    beginn: '2010-06-01',
    ende: null,
    kaltmiete_cent: 90_000,
    kaution_cent: 180_000,
    vorauszahlungen: [],
    personenzahlen: [],
    ...aenderung,
  };
}

function einheit(
  aenderung: Partial<Omit<Einheitseingabe, 'mietverhaeltnisse'>> = {},
): Omit<Einheitseingabe, 'mietverhaeltnisse'> {
  return {
    bezeichnung: '2. OG links',
    etage: '2',
    wohnflaeche_m2: 104,
    miteigentumsanteil: null,
    zimmer: 4,
    nutzungsart: 'wohnen',
    wird_vermietet: true,
    hat_feuerstaette: false,
    ...aenderung,
  };
}

function objekt(
  aenderung: Partial<Omit<Objekteingabe, 'einheiten'>> = {},
): Omit<Objekteingabe, 'einheiten'> {
  return {
    bezeichnung: 'Gruenleswiesen 21',
    strasse: 'Gruenleswiesen',
    hausnummer: '21',
    plz: '70619',
    ort: 'Stuttgart',
    heizungsart: 'zentral_gas',
    warmwasser_verbunden: true,
    verbrauchsanteil_heizung: 0.7,
    verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true,
    baujahr: 1978,
    ist_weg: false,
    miteigentumsanteile_gesamt: null,
    abrechnungsprinzip: 'abfluss',
    wirtschaftsjahr_beginn_monat: 1,
    wirtschaftsjahr_beginn_tag: 1,
    ...aenderung,
  };
}

/** Ein neues Haus mit einer neuen Wohnung — der Fall bei der Einrichtung. */
function neuesHaus(aenderung: Partial<Uebernahmeeingabe> = {}): Uebernahmeeingabe {
  return {
    // Seit dem 2026-10-10 Pflicht (ADR 0206, Punkt 3; Issue #617).
    angesehen: true,
    objekt_id: null,
    objekt: objekt(),
    einheit_id: null,
    einheit: einheit(),
    mietverhaeltnis: mietverhaeltnis(),
    ...aenderung,
  };
}

describe('Eine vollstaendige Bestaetigung geht durch', () => {
  it('nimmt ein neues Haus mit neuer Wohnung an', () => {
    expect(uebernahmemaengel(neuesHaus())).toEqual([]);
  });

  it('nimmt eine neue Wohnung in einem vorhandenen Haus an', () => {
    // Der zweite bis sechste Vertrag desselben Hauses. Das Haus steht, die
    // Wohnung ist neu.
    expect(uebernahmemaengel({
      objekt_id: 'haus-1', einheit_id: null, einheit: einheit(),
      mietverhaeltnis: mietverhaeltnis(),
    })).toEqual([]);
  });

  it('nimmt ein weiteres Mietverhaeltnis an einer vorhandenen Wohnung an', () => {
    // Der Vormieter, nachgereicht. Angehaengt und nicht ersetzt.
    expect(uebernahmemaengel({
      objekt_id: 'haus-1', einheit_id: 'wohnung-1',
      mietverhaeltnis: mietverhaeltnis({ ende: '2010-05-31', beginn: '2005-01-01' }),
    })).toEqual([]);
  });
});

describe('Was der Server nicht raet', () => {
  it('verlangt entweder ein vorhandenes Haus oder die Angaben eines neuen', () => {
    const gefunden = uebernahmemaengel({ mietverhaeltnis: mietverhaeltnis() });
    expect(gefunden.some((m) => m.includes('Es fehlt das Objekt'))).toBe(true);
  });

  it('weist zwei Haeuser ab, statt sich fuer eines zu entscheiden', () => {
    const gefunden = uebernahmemaengel(neuesHaus({ objekt_id: 'haus-1' }));
    expect(gefunden.some((m) => m.includes('zwei Objekte'))).toBe(true);
  });

  it('weist zwei Wohnungen ab', () => {
    const gefunden = uebernahmemaengel({
      objekt_id: 'haus-1', einheit_id: 'wohnung-1', einheit: einheit(),
      mietverhaeltnis: mietverhaeltnis(),
    });
    expect(gefunden.some((m) => m.includes('zwei Einheiten'))).toBe(true);
  });

  it('weist eine vorhandene Wohnung in einem neuen Haus ab', () => {
    // Der Tippfehler, bei dem die Wohnung eines anderen Hauses getroffen
    // wuerde. Sie kann im neuen Haus nicht liegen, weil es das noch nicht gibt.
    const gefunden = uebernahmemaengel(neuesHaus({ einheit_id: 'wohnung-1', einheit: null }));
    expect(gefunden).toContain('Eine vorhandene Einheit kann nicht in einem neuen Objekt liegen.');
  });

  it('verlangt das Mietverhaeltnis, den Grund der ganzen Uebung', () => {
    expect(uebernahmemaengel(neuesHaus({ mietverhaeltnis: null })))
      .toContain('Es fehlt das Mietverhältnis.');
  });

  it('sagt gar nichts, wenn gar nichts kommt', () => {
    expect(uebernahmemaengel(null as unknown as Uebernahmeeingabe))
      .toEqual(['Es wurde nichts geschickt.']);
  });
});

describe('Die Saetze kommen aus den Stammdaten und werden nicht nachgebaut', () => {
  it('nennt einen fehlenden Mietbeginn genauso wie die Stammdatenmaske', () => {
    const gefunden = uebernahmemaengel(neuesHaus({
      mietverhaeltnis: mietverhaeltnis({ beginn: '' }),
    }));
    expect(gefunden).toContain('Das Mietverhältnis: der Mietbeginn fehlt.');
  });

  it('weist ein Ende vor dem Beginn ab', () => {
    const gefunden = uebernahmemaengel(neuesHaus({
      mietverhaeltnis: mietverhaeltnis({ ende: '2009-01-01' }),
    }));
    expect(gefunden.join(' ')).toContain('Das Mietverhältnis: das Mietende liegt vor dem Mietbeginn');
  });

  it('verlangt Vor- und Nachnamen des Hauptmieters', () => {
    const gefunden = uebernahmemaengel(neuesHaus({
      mietverhaeltnis: mietverhaeltnis({ hauptmieter: { vorname: 'Beate', nachname: '  ' } }),
    }));
    expect(gefunden).toContain('Das Mietverhältnis: Vor- und Nachname des Hauptmieters sind Pflicht.');
  });

  it('verlangt eine Bezeichnung der Wohnung', () => {
    const gefunden = uebernahmemaengel(neuesHaus({ einheit: einheit({ bezeichnung: '' }) }));
    expect(gefunden).toContain('Die Einheit: die Bezeichnung fehlt.');
  });

  it('laesst die Wohnflaeche fehlen, weist aber eine unsinnige ab', () => {
    // Seit ADR 0090 darf sie fehlen: der verbreitete Vordruck fragt sie gar
    // nicht ab. Null Quadratmeter ist trotzdem keine Flaeche.
    expect(uebernahmemaengel(neuesHaus({ einheit: einheit({ wohnflaeche_m2: null }) }))).toEqual([]);
    const gefunden = uebernahmemaengel(neuesHaus({ einheit: einheit({ wohnflaeche_m2: 0 }) }));
    expect(gefunden.some((m) => m.includes('die Wohnfläche ist 0'))).toBe(true);
  });

  it('meldet alle Maengel auf einmal und nicht den ersten', () => {
    const gefunden = uebernahmemaengel({
      einheit: einheit({ bezeichnung: '' }),
      mietverhaeltnis: mietverhaeltnis({ beginn: 'irgendwann' }),
    });
    expect(gefunden.length).toBeGreaterThanOrEqual(3);
  });
});

describe('Die Erhoehungen, die mit dem Vertrag kommen (ADR 0226)', () => {
  const erhoehung = {
    beleg_id: 'schreiben-1', gilt_ab: '2019-07-01', kaltmiete_neu_cent: 95_000,
    vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
  };

  it('nimmt eine Erhoehung nach dem Beginn an, und keine Liste wie bisher', () => {
    expect(uebernahmemaengel(neuesHaus({ mietanpassungen: [erhoehung] }))).toEqual([]);
    expect(uebernahmemaengel(neuesHaus({ mietanpassungen: null }))).toEqual([]);
  });

  it('weist eine Erhoehung ab, die nicht nach dem Beginn gilt', () => {
    const gefunden = uebernahmemaengel(neuesHaus({ mietanpassungen: [{ ...erhoehung, gilt_ab: '2010-06-01' }] }));
    expect(gefunden.some((m) => m.includes('beginnt am 01.06.2010'))).toBe(true);
  });

  it('weist eine Erhoehung nach dem Auszug ab', () => {
    const gefunden = uebernahmemaengel(neuesHaus({ auszug: '2018-12-31', mietanpassungen: [erhoehung] }));
    expect(gefunden.some((m) => m.includes('endet am 31.12.2018'))).toBe(true);
  });
});

/* Zweite Durchsicht vom 2026-09-30, Befund E: scheitern das Abhaken des
   Vertrags und danach das Zuruecksetzen der Schreiben, bleiben das neue Objekt
   und die Schreiben darunter stehen. Die Absage sagt das, raet vom Loeschen
   ab -- die Schreiben gingen mit -- und sagt, was zu tun ist; bis dahin kam
   "versuchen Sie es noch einmal". */
describe('Die Absage, wenn sich eine Uebernahme nicht ganz zuruecknehmen liess', () => {
  const objekt = { id: 'objekt-1', bezeichnung: 'Erhoehungsweg 7' };

  it('nennt das stehen gebliebene Objekt und die Schreiben darunter und raet vom Loeschen ab', () => {
    const absage = rueckbauabsage('vertrag-1', objekt, true, ['schreiben-1', 'schreiben-2']);
    expect(absage).toMatchObject({
      ok: false, code: 'zustand_unmoeglich',
      stehen_geblieben: { beleg_id: 'vertrag-1', objekt_id: 'objekt-1', objekt_neu: true, schreiben: ['schreiben-1', 'schreiben-2'] },
    });
    expect(absage.meldung).toBe('Die Übernahme ist gescheitert und ließ sich nicht ganz zurücknehmen. '
      + 'Das neue Objekt „Erhoehungsweg 7“ ist ohne Einheit und ohne Mietverhältnis stehen geblieben. '
      + '2 Schreiben stehen darunter als geprüft, ohne dass eine Mietstufe daraus geworden ist. '
      + 'Entfernen Sie das Objekt nicht: die Schreiben würden mit ihm entfernt. '
      + 'Übernehmen Sie den Vertrag noch einmal in dieses Objekt und tragen Sie die neuen Beträge aus den Schreiben '
      + 'danach am Mietverhältnis von Hand ein.');
  });

  it('nennt ein Schreiben unter einem vorhandenen Objekt, ohne vom Loeschen zu sprechen', () => {
    const absage = rueckbauabsage('vertrag-1', objekt, false, ['schreiben-1']);
    expect(absage.meldung).toBe('Die Übernahme ist gescheitert und ließ sich nicht ganz zurücknehmen. '
      + 'Ein Schreiben steht unter dem Objekt „Erhoehungsweg 7“ als geprüft, ohne dass eine Mietstufe daraus geworden ist. '
      + 'Übernehmen Sie den Vertrag noch einmal und tragen Sie die neuen Beträge aus dem Schreiben danach am '
      + 'Mietverhältnis von Hand ein.');
  });
});

// --- Ohne Pruefbildschirm, ADR 0206 -------------------------------------------
//
// Ob der Server eine Uebernahme ohne Blick eines Menschen annimmt, entscheidet
// er an der gespeicherten Lesung. Hier die reine Haelfte: dieselben Felder,
// die der Pruefbildschirm mit Sternchen zeigt, alle klar, und nichts in der
// Anfrage, was nur ein Mensch sagen kann.

/** Ein gelesenes Feld, klar oder mit der genannten Sicherheit. */
function gelesen(wert: string | number | null, sicherheit = 0.97): Vertragsfeld {
  return { wert, sicherheit, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null };
}

/** Die Lesung zu `neuesHaus()`: jedes Pflichtfeld klar, die Kaution schwach. */
function klareLesung(aenderung: Record<string, Vertragsfeld> = {}) {
  return {
    felder: {
      beginn: gelesen('2010-06-01'),
      mieter_vorname: gelesen('Beate'),
      mieter_nachname: gelesen('Frey'),
      objekt_strasse: gelesen('Gruenleswiesen'),
      objekt_hausnummer: gelesen('21'),
      objekt_plz: gelesen('70619'),
      objekt_ort: gelesen('Stuttgart'),
      einheit_bezeichnung: gelesen('2. OG links'),
      kaution_cent: gelesen(180_000, 0.4),
      ...aenderung,
    },
    mieter: [],
  };
}

/** Kein Objekt und keine Einheit vorgeschlagen: ohne Blick nur neu. */
const KEIN_VORSCHLAG = { objekt: null, einheit: null };

describe('Eine Uebernahme ohne Pruefbildschirm (ADR 0206, Punkt 4)', () => {
  it('geht durch, wenn jedes Pflichtfeld klar ist -- ein schwaches anderes haelt nicht auf', () => {
    expect(ohneBlickVertrag(neuesHaus(), klareLesung(), KEIN_VORSCHLAG)).toEqual([]);
  });

  it('nennt jedes Pflichtfeld, das nicht klar ist', () => {
    expect(ohneBlickVertrag(neuesHaus(), klareLesung({
      beginn: gelesen('2010-06-01', 0.5), objekt_plz: gelesen(null),
    }), KEIN_VORSCHLAG)).toEqual(['beginn', 'objekt_plz']);
  });

  it('fragt nach der Anschrift nur, wenn das Haus neu entsteht', () => {
    const vorhandenesHaus = { objekt_id: 'haus-1', einheit_id: null, einheit: einheit(), mietverhaeltnis: mietverhaeltnis() };
    expect(ohneBlickVertrag(vorhandenesHaus, klareLesung({ objekt_plz: gelesen(null) }), {
      objekt: { objekt_id: 'haus-1' }, einheit: null,
    })).toEqual([]);
  });

  it('weist einen Wert ab, der nicht der gelesene ist: dann hat doch jemand geaendert', () => {
    expect(ohneBlickVertrag(
      neuesHaus({ mietverhaeltnis: mietverhaeltnis({ beginn: '2010-07-01' }) }), klareLesung(), KEIN_VORSCHLAG,
    )).toEqual(['beginn']);
  });

  it('weist ab, was nur ein Mensch sagen kann', () => {
    const gruende = ohneBlickVertrag(neuesHaus({
      zusammenlegung_bestaetigt: true,
      auszug_noch_offen: false,
      mietanpassungen: [{
        beleg_id: 'schreiben-1', gilt_ab: '2019-07-01', kaltmiete_neu_cent: 95_000,
        vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
      }],
      objekt: objekt({ anschrift_bestaetigt: true }),
    }), klareLesung(), KEIN_VORSCHLAG);
    expect(gruende).toHaveLength(4);
  });

  it('nimmt ohne Lesung nichts ohne Blick an', () => {
    expect(ohneBlickVertrag(neuesHaus(), null, KEIN_VORSCHLAG)).toEqual(['lesung']);
  });

  /* Durchsicht von #509 (2026-09-30): ohne Blick nur an die vorgeschlagene
     Einheit. Der Vorschlag ist der, den der Server selbst bildet
     (`zuordnungAusBestand`); hier steht er fest, der Abgleich mit dem
     Bestand steht darunter. */
  const OBJEKT_SATZ = 'Ein anderes Objekt als das vorgeschlagene wählt nur, wer den Vertrag gesehen hat.';
  const EINHEIT_SATZ = 'Eine andere Einheit als die vorgeschlagene wählt nur, wer den Vertrag gesehen hat.';
  const vorhanden = (objektId: string | null, einheitId: string | null): Uebernahmeeingabe => ({
    angesehen: true, objekt_id: objektId, einheit_id: einheitId, mietverhaeltnis: mietverhaeltnis(),
    ...(einheitId === null ? { einheit: einheit() } : {}),
  });
  const VORSCHLAG = { objekt: { objekt_id: 'haus-1' }, einheit: { einheit_id: 'einheit-1' } };

  it('nimmt genau die vorgeschlagene Einheit an', () => {
    expect(ohneBlickVertrag(vorhanden('haus-1', 'einheit-1'), klareLesung(), VORSCHLAG)).toEqual([]);
  });

  it('weist eine andere Einheit im vorgeschlagenen Objekt ab, auch eine neue', () => {
    expect(ohneBlickVertrag(vorhanden('haus-1', 'einheit-2'), klareLesung(), VORSCHLAG)).toEqual([EINHEIT_SATZ]);
    expect(ohneBlickVertrag(vorhanden('haus-1', null), klareLesung(), VORSCHLAG)).toEqual([EINHEIT_SATZ]);
  });

  it('weist ein anderes Objekt ab und fragt dann nicht mehr nach der Einheit', () => {
    expect(ohneBlickVertrag(vorhanden('haus-2', 'einheit-9'), klareLesung(), VORSCHLAG)).toEqual([OBJEKT_SATZ]);
    expect(ohneBlickVertrag(neuesHaus(), klareLesung(), VORSCHLAG)).toEqual([OBJEKT_SATZ]);
  });

  it('verlangt ein neues Objekt, wenn keines vorgeschlagen ist, und eine neue Einheit, wenn keine', () => {
    expect(ohneBlickVertrag(vorhanden('haus-1', 'einheit-1'), klareLesung(), KEIN_VORSCHLAG)).toEqual([OBJEKT_SATZ]);
    const nurObjekt = { objekt: { objekt_id: 'haus-1' }, einheit: null };
    expect(ohneBlickVertrag(vorhanden('haus-1', null), klareLesung(), nurObjekt)).toEqual([]);
    expect(ohneBlickVertrag(vorhanden('haus-1', 'einheit-1'), klareLesung(), nurObjekt)).toEqual([EINHEIT_SATZ]);
  });

  it('der Vorschlag kommt aus derselben Funktion wie am Bildschirm, und so wie im Datenbankfall unten', () => {
    /* Der Bestand der Faelle "Ohne Pruefbildschirm uebernommen" unten: ein
       Objekt Klarweg 1 mit "2. OG links" und einer leeren "UG", die Lesung
       mit Anschrift und Lage. Nur so traegt der Datenbankfall die Wahl, die
       er schickt. */
    const bestand = [{
      id: 'haus-1', bezeichnung: 'Klarweg 1', strasse: 'Klarweg', hausnummer: '1', plz: '70619', ort: 'Stuttgart',
      einheiten: [
        { id: 'einheit-og', bezeichnung: '2. OG links', etage: '2', mietverhaeltnisse: [] },
        { id: 'einheit-ug', bezeichnung: 'UG', etage: null, mietverhaeltnisse: [] },
      ],
    }] as unknown as Parameters<typeof zuordnungAusBestand>[0];
    const felder = klareLesung({
      objekt_strasse: gelesen('Klarweg'), objekt_hausnummer: gelesen('1'), einheit_bezeichnung: gelesen('UG'),
    }).felder;
    const vorschlag = zuordnungAusBestand(bestand, felder, '2026-09-30');
    expect(vorschlag.objekt?.objekt_id).toBe('haus-1');
    expect(vorschlag.einheit?.einheit_id).toBe('einheit-ug');
  });

  /* Issue #729, ADR 0294 Punkt 6: der Vertrag ohne Pruefbildschirm zieht
     dieselbe Grenze wie die Abrechnung ohne Karte (`hausOhnePruefseite`).
     Die Erkennung kommt aus derselben Suche wie der Vorschlag. */
  describe('dieselbe Grenze wie die Abrechnung (Issue #729)', () => {
    const bestand = (teil: Record<string, unknown> = {}) => [{
      id: 'haus-1', bezeichnung: 'Klarweg 1', strasse: 'Klarweg', hausnummer: '1', plz: '10115', ort: 'Berlin',
      einheiten: [], ...teil,
    }] as unknown as Parameters<typeof zuordnungAusBestand>[0];
    const felder = (teil: Record<string, Vertragsfeld> = {}) => klareLesung({
      objekt_strasse: gelesen('Klarweg'), objekt_hausnummer: gelesen('1'),
      objekt_plz: gelesen('10115'), objekt_ort: gelesen('Berlin'), ...teil,
    }).felder;
    const lesung = (teil: Record<string, Vertragsfeld> = {}) => ({ felder: felder(teil), mieter: [] });
    /** Ein neues Objekt mit der gelesenen Anschrift, wie ohne Blick geschickt. */
    const neuesKlarweg = () => neuesHaus({ objekt: objekt({ bezeichnung: 'Klarweg 1', strasse: 'Klarweg', hausnummer: '1', plz: '10115', ort: 'Berlin' }) });

    it('nimmt ein sicher erkanntes Objekt, auch mit abweichendem Ort', () => {
      const z = zuordnungAusBestand(bestand({ ort: 'Berlin-Mitte' }), felder(), '2026-10-05');
      expect(z.erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'haus-1' });
      expect(ohneBlickVertrag(vorhanden('haus-1', null), lesung(), z)).toEqual([]);
    });

    it('haelt bei abweichender Postleitzahl an, obwohl das Objekt vorgeschlagen ist', () => {
      const z = zuordnungAusBestand(bestand({ plz: '10117' }), felder(), '2026-10-05');
      expect(z.objekt?.objekt_id).toBe('haus-1');
      const gruende = ohneBlickVertrag(vorhanden('haus-1', null), lesung(), z);
      expect(gruende).toHaveLength(1);
      expect(gruende[0]).toMatch(/^Das Objekt ist erkannt, aber die Postleitzahl weicht ab\./);
    });

    it('haelt bei nur fast gleicher Strasse an', () => {
      // "Klarwek": die Endung verlesen, auf "weg" zurueckgefuehrt (ADR 0213).
      // Ohne Frage dasselbe Haus nur bei buchstabengleicher Strasse (ADR 0390,
      // Punkt 5, mit Lasses Antwort auf Frage 38); sonst die kurze Frage.
      const verlesen = { objekt_strasse: gelesen('Klarwek') };
      const z = zuordnungAusBestand(bestand(), felder(verlesen), '2026-10-05');
      expect(z.erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'haus-1' });
      const gruende = ohneBlickVertrag(vorhanden('haus-1', null), lesung(verlesen), z);
      expect(gruende).toHaveLength(1);
      expect(gruende[0]).toMatch(/^Das Objekt ist erkannt, aber die Straße ist nur fast gleich\./);
    });

    it('legt nicht still neu an, wenn ein Objekt mit gleicher Strasse und Hausnummer im Bestand steht', () => {
      // Postleitzahl und Ort beide anders: kein Vorschlag, aber ein Kandidat.
      const z = zuordnungAusBestand(bestand({ plz: '10117', ort: 'Berlin-Mitte' }), felder(), '2026-10-05');
      expect(z.objekt).toBeNull();
      expect(z.erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'haus-1' });
      const gruende = ohneBlickVertrag(neuesKlarweg(), lesung(), z);
      expect(gruende).toHaveLength(1);
      expect(gruende[0]).toMatch(/^Das Objekt ist nicht sicher erkannt\. /);
    });

    it('legt bei anderer Hausnummer derselben Strasse ohne Rueckfrage neu an (Lasse, 2026-10-06)', () => {
      const z = zuordnungAusBestand(bestand({ hausnummer: '3' }), felder(), '2026-10-05');
      expect(z.erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null, sonst: 'neu_anlegen' });
      expect(ohneBlickVertrag(neuesKlarweg(), lesung(), z)).toEqual([]);
    });

    it('legt neu an, wenn es keinen Kandidaten gibt (ADR 0206)', () => {
      const z = zuordnungAusBestand(bestand({ strasse: 'Parkallee' }), felder(), '2026-10-05');
      expect(z.erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
      expect(ohneBlickVertrag(neuesKlarweg(), lesung(), z)).toEqual([]);
    });

    it('haelt an, wenn zwei Objekte gleich nah liegen und keines passt (Durchsicht)', () => {
      // Musterstrasse 12 in Berlin und in Hamburg, der Vertrag nennt Muenchen.
      const zwei = [
        ...bestand({ strasse: 'Musterstraße', hausnummer: '12' }),
        ...bestand({ id: 'haus-2', strasse: 'Musterstraße', hausnummer: '12', plz: '20095', ort: 'Hamburg' }),
      ];
      const muenchen = {
        objekt_strasse: gelesen('Musterstraße'), objekt_hausnummer: gelesen('12'),
        objekt_plz: gelesen('80331'), objekt_ort: gelesen('München'),
      };
      const z = zuordnungAusBestand(zwei, felder(muenchen), '2026-10-05');
      expect(z.objekt).toBeNull();
      expect(z.erkennung).toMatchObject({ antwort: 'mehrere', kandidat: null, kandidaten: ['haus-1', 'haus-2'] });
      const neu = neuesHaus({
        objekt: objekt({ bezeichnung: 'Musterstraße 12', strasse: 'Musterstraße', hausnummer: '12', plz: '80331', ort: 'München' }),
      });
      expect(ohneBlickVertrag(neu, lesung(muenchen), z)).toEqual([
        'Die Anschrift passt zu keinem Objekt sicher, und mehrere liegen gleich nah. Vorbelegt ist deshalb keines.',
      ]);
    });

    it('haelt bei mehreren passenden Objekten an, statt neu anzulegen', () => {
      const zwei = [...bestand(), ...bestand().map((o) => ({ ...o, id: 'haus-2' }))];
      const z = zuordnungAusBestand(zwei, felder(), '2026-10-05');
      expect(z.erkennung).toMatchObject({ antwort: 'mehrere', kandidaten: ['haus-1', 'haus-2'] });
      expect(ohneBlickVertrag(neuesKlarweg(), lesung(), z)).toContain('Die Anschrift passt auf mehrere Objekte. Vorbelegt ist deshalb keines.');
    });
  });
});

// --- Der ganze Weg, gegen eine echte Datenbank ------------------------------
//
// **Warum es das bis zum 2026-09-20 nicht gab.** Diese Datei prueffte
// ausschliesslich reine Funktionen; der Weg selbst -- anlegen, verknuepfen,
// abhaken -- lief nirgends gegen Bestand. Die Bedingungen an `beleg` fielen
// deshalb einzeln auf, sobald ein fremder Testfall sie zufaellig streifte:
// erst `beleg_geprueft_hat_bruttobetrag`, dann `beleg_geprueft_hat_objekt`.
// Beide lagen auf dem Weg, den der Vermieter in der Einrichtung geht.
//
// Dieser Fall geht ihn: ein gelesener Mietvertrag **ohne Haus und ohne
// Betrag** -- so liegt er nach dem Hochladen und Lesen da --, daraus ein neues
// Haus mit einer Wohnung und einem Mietverhaeltnis. Er misst, statt
// abzuleiten.

beforeAll(async () => {
  if (!laufen) return;
  const { data, error } = await dienst!.auth.admin.createUser({
    email: konto.email, password: konto.passwort, email_confirm: true,
  });
  if (error) throw new Error(`Nutzer: ${error.message}`);
  konto.id = data.user.id;

  const pf = await dienst!.from('profil')
    .insert({ id: data.user.id, anzeigename: 'Uebernahme A' });
  if (pf.error) throw new Error(`Profil: ${pf.error.message}`);

  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const an = await client.auth.signInWithPassword({
    email: konto.email, password: konto.passwort,
  });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  alsA = {
    client, benutzerId: konto.id, email: konto.email,
    token: an.data.session?.access_token ?? '',
  };
}, 30_000);

afterAll(async () => {
  if (!laufen) return;
  if (konto.id) await dienst!.auth.admin.deleteUser(konto.id);
});

/**
 * Ein Mietvertrag, wie er nach dem Hochladen und Lesen dasteht.
 *
 * **Ohne Haus und ohne Betrag**, und beides mit Absicht: ein Mietvertrag
 * traegt keinen Rechnungsbetrag (`GepruefterMietvertrag` hat gar kein solches
 * Feld), und ein Haus kann er nicht tragen, wenn es erst mit der Uebernahme
 * entsteht. Genau so kommt er aus `lib/server/belege.ts`.
 */
async function gelesenerVertrag(): Promise<string> {
  const { data, error } = await dienst!.from('beleg').insert({
    benutzer_id: konto.id,
    dokumentart: 'mietvertrag',
    vom_nutzer_geprueft: false,
    original_dateiname: 'vertrag.pdf',
    datei_pfad: `${konto.id}/vertrag-${Math.random().toString(36).slice(2, 8)}.pdf`,
  }).select('id').single();
  if (error) throw new Error(`Beleg: ${error.message}`);
  return data.id as string;
}

describe.runIf(laufen)('Aus einem gelesenen Vertrag wird ein Haus', () => {
  it('legt Haus, Wohnung und Mietverhaeltnis an und hakt den Beleg ab', async () => {
    const belegId = await gelesenerVertrag();

    const ergebnis = await uebernimmVertrag(alsA, belegId, neuesHaus());
    if (!ergebnis.ok) {
      throw new Error(`Nicht uebernommen: ${'meldung' in ergebnis ? ergebnis.meldung : 'Maengel'}`);
    }

    expect(ergebnis.objekt.bezeichnung).toBe('Gruenleswiesen 21');
    expect(ergebnis.objekt.einheiten).toHaveLength(1);
    expect(ergebnis.objekt.einheiten[0].mietverhaeltnisse).toHaveLength(1);
    /* ADR 0353, Punkt 2: das Prinzip ist noch offen, auch wenn die
       Bestaetigung eines mitschickt -- die Vertragspruefung fragt nicht danach. */
    expect(ergebnis.objekt.abrechnungsprinzip).toBeNull();
    /* Issue #387: das Mietverhaeltnis nennt sein Blatt, damit die Oberflaeche
       den Feldabgleich erreicht -- in der Antwort und beim naechsten Laden. */
    expect(ergebnis.objekt.einheiten[0].mietverhaeltnisse[0].beleg_id).toBe(belegId);
    const geladen = await ladeObjektbaeume(alsA);
    if (!geladen.ok) throw new Error(geladen.meldung);
    const mvId = ergebnis.mietverhaeltnis_id;
    const mv = geladen.objekte.flatMap((o) => o.einheiten).flatMap((e) => e.mietverhaeltnisse)
      .find((m) => m.id === mvId);
    expect(mv?.beleg_id).toBe(belegId);

    /* Der Pflichtschritt aus Regel 8 steht am Blatt. Genau dieser
       Schreibvorgang lief bis 0047 in die Betragsbedingung. */
    const beleg = await alsA.client.from('beleg')
      .select('vom_nutzer_geprueft, objekt_id').eq('id', belegId).single();
    expect(beleg.data!.vom_nutzer_geprueft).toBe(true);

    /* **Die offene Frage vom 2026-09-20, hier gemessen statt abgeleitet:**
       traegt der Beleg danach sein Haus? `uebernimmVertrag` schreibt
       `objekt_id` nirgends -- wenn die Zeile trotzdem eines hat, setzt es
       etwas anderes, und `beleg_geprueft_hat_objekt` ist erfuellt. Steht hier
       null, haette der Schreibvorgang scheitern muessen, und dieser Fall
       waere gar nicht bis hierher gekommen. */
    expect(beleg.data!.objekt_id).not.toBeNull();
  });

  it('weist denselben Vertrag beim zweiten Mal ab', async () => {
    const belegId = await gelesenerVertrag();
    /* Eigene Anschrift: der Test davor hat schon ein Haus in der
       Gruenleswiesen angelegt, und seit ADR 0147 weist der Server ein zweites
       an derselben Anschrift ohne Bestaetigung ab. Gemeint ist hier der
       doppelte **Vertrag**, nicht die doppelte Anschrift. */
    const anderswo = neuesHaus({
      objekt: objekt({ bezeichnung: 'Lindenweg 4', strasse: 'Lindenweg', hausnummer: '4' }),
    });

    const erst = await uebernimmVertrag(alsA, belegId, anderswo);
    expect(erst.ok).toBe(true);

    const nochmal = await uebernimmVertrag(alsA, belegId, anderswo);
    expect(nochmal.ok).toBe(false);
    if (!nochmal.ok) expect(nochmal.code).toBe('bereits_bestaetigt');
  });

  /* **Der Uebernahmeweg ist mitgesichert, und hier steht der Beleg dafuer.**

     Issue #276 nennt zwei Wege, die zu sichern seien. Es ist einer:
     `legeNeuesHausAn` ruft `legeObjektAn` und reicht `anschrift_bestaetigt`
     ueber den Spread durch. Ohne diesen Fall waere das eine Behauptung im
     Kommentar -- und genau solche Behauptungen bemaengelt AGENTS.md. */
  it('weist ein zweites Haus an derselben Anschrift ohne Bestaetigung ab', async () => {
    const anschrift = { bezeichnung: 'Amselweg 9', strasse: 'Amselweg', hausnummer: '9' };

    const erst = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt(anschrift),
    }));
    expect(erst.ok).toBe(true);

    const ohne = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt(anschrift),
    }));
    expect(ohne.ok).toBe(false);
    if (!ohne.ok) expect(ohne.code).toBe('anschrift_belegt');

    // Mit Bestaetigung geht es durch: Vorderhaus und Hinterhaus gibt es.
    const mit = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt({ ...anschrift, anschrift_bestaetigt: true }),
    }));
    expect(mit.ok).toBe(true);
  });

  /* **TF11 aus dem Testlauf vom 2026-10-22, Issue #1320.** Zwei Vertraege
     desselben neuen Hauses, gleichzeitig uebernommen, beide mit "neues Haus":
     danach steht an der Anschrift genau ein Haus mit beiden Wohnungen. Im
     Lauf waren es Wohnung 14 und Wohnung 15, 0,8 s auseinander. Gleich, ob
     die Datenbank die zweite Stelle abweist (Migration 0145) oder die zweite
     Anfrage das Haus schon liest: das Haus ist waehrend der Anfrage
     entstanden, und der Vertrag kommt hinein (ADR 0416). */
  it('legt bei zwei gleichzeitigen Uebernahmen an derselben neuen Anschrift ein Haus an (TF11)', async () => {
    const anschrift = { bezeichnung: 'Drosselweg 3', strasse: 'Drosselweg', hausnummer: '3' };
    // Beide Belege vorher, damit beide Uebernahmen wirklich gleichzeitig
    // starten, wie im Lauf in derselben Millisekunde. Ein `await` im Feld
    // unten liesse die erste schon laufen, waehrend der zweite Beleg entsteht.
    const [belegVierzehn, belegFuenfzehn] = [await gelesenerVertrag(), await gelesenerVertrag()];
    const [vierzehn, fuenfzehn] = await Promise.all([
      uebernimmVertrag(alsA, belegVierzehn, neuesHaus({
        objekt: objekt(anschrift),
        einheit: einheit({ bezeichnung: 'Wohnung 14' }),
        mietverhaeltnis: mietverhaeltnis({ hauptmieter: { vorname: 'Anna', nachname: 'Vierzehn' } }),
      })),
      uebernimmVertrag(alsA, belegFuenfzehn, neuesHaus({
        // Anders geschrieben, wie es zwei Lesungen tun: "Str." gilt wie "Straße",
        // hier "-Weg" wie "weg".
        objekt: objekt({ ...anschrift, strasse: 'Drossel-Weg' }),
        einheit: einheit({ bezeichnung: 'Wohnung 15' }),
        mietverhaeltnis: mietverhaeltnis({ hauptmieter: { vorname: 'Bernd', nachname: 'Fuenfzehn' } }),
      })),
    ]);
    // Das ganze Ergebnis, nicht nur `ok`: scheitert eine, steht ihr Code und
    // ihr Satz im Lauf (Issue #1320, in der CI zeitweise rot ohne sie).
    expect(vierzehn.ok ? null : vierzehn).toBeNull();
    expect(fuenfzehn.ok ? null : fuenfzehn).toBeNull();

    const haeuser = await dienst!.from('objekt').select('id, anschrift_nr')
      .eq('benutzer_id', konto.id).eq('hausnummer', '3').in('strasse', ['Drosselweg', 'Drossel-Weg']);
    expect(haeuser.error).toBeNull();
    expect(haeuser.data).toHaveLength(1);
    const wohnungen = await dienst!.from('einheit').select('id, bezeichnung').eq('objekt_id', haeuser.data![0].id);
    expect((wohnungen.data ?? []).map((w) => w.bezeichnung).sort()).toEqual(['Wohnung 14', 'Wohnung 15']);

    // Jeder Vertrag in seiner Wohnung. Gewann die zweite Uebernahme das Haus,
    // nahm sie frueher die erste Wohnung der sortierten Liste -- die der
    // anderen -- und setzte ihren Beleg an deren Mietverhaeltnis.
    const mvs = await dienst!.from('mietverhaeltnis').select('einheit_id, beleg_id')
      .in('einheit_id', (wohnungen.data ?? []).map((w) => w.id));
    expect(mvs.error).toBeNull();
    const name = new Map((wohnungen.data ?? []).map((w) => [w.id, w.bezeichnung]));
    expect((mvs.data ?? []).map((m) => [name.get(m.einheit_id), m.beleg_id]).sort()).toEqual([
      ['Wohnung 14', belegVierzehn],
      ['Wohnung 15', belegFuenfzehn],
    ]);
  });

  /* **Issue #1395.** Zwei Vertraege desselben neuen Hauses, **nacheinander**
     uebernommen, beide von derselben Pruefseite, die das Haus beim Laden noch
     nicht kannte. Ohne `bekannte_objekte` galt das erste Haus fuer die zweite
     Anfrage als vorher vorhanden, und es kam die Rueckfrage "zweites
     Gebaeude?". Mit der Liste der Seite kommt der Vertrag ins selbe Haus,
     gleich wie viel Zeit dazwischen liegt. */
  it('legt bei zwei Uebernahmen nacheinander von derselben Seite ein Haus an (#1395)', async () => {
    const anschrift = { bezeichnung: 'Finkenweg 5', strasse: 'Finkenweg', hausnummer: '5' };
    const vorher = await dienst!.from('objekt').select('id').eq('benutzer_id', konto.id);
    expect(vorher.error).toBeNull();
    const bekannt = (vorher.data ?? []).map((o) => String(o.id));

    const erst = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt(anschrift), einheit: einheit({ bezeichnung: 'Wohnung 1' }), bekannte_objekte: bekannt,
    }));
    expect(erst.ok ? null : erst).toBeNull();
    const dann = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt(anschrift), einheit: einheit({ bezeichnung: 'Wohnung 2' }), bekannte_objekte: bekannt,
    }));
    expect(dann.ok ? null : dann).toBeNull();

    const haeuser = await dienst!.from('objekt').select('id')
      .eq('benutzer_id', konto.id).eq('strasse', 'Finkenweg').eq('hausnummer', '5');
    expect(haeuser.data).toHaveLength(1);
    const wohnungen = await dienst!.from('einheit').select('bezeichnung').eq('objekt_id', haeuser.data![0].id);
    expect((wohnungen.data ?? []).map((w) => w.bezeichnung).sort()).toEqual(['Wohnung 1', 'Wohnung 2']);
  });

  it('fragt nach, wenn die Seite das Haus an der Anschrift schon kannte (#1395)', async () => {
    const anschrift = { bezeichnung: 'Starenweg 2', strasse: 'Starenweg', hausnummer: '2' };
    const erst = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({ objekt: objekt(anschrift) }));
    expect(erst.ok ? null : erst).toBeNull();
    // Die Seite wurde danach geladen: sie kennt das Haus, und "neues Haus"
    // heisst dann ein zweites an derselben Anschrift (ADR 0147).
    const jetzt = await dienst!.from('objekt').select('id').eq('benutzer_id', konto.id);
    const dann = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt(anschrift), bekannte_objekte: (jetzt.data ?? []).map((o) => String(o.id)),
    }));
    expect(dann.ok).toBe(false);
    if (!dann.ok) expect(dann.code).toBe('anschrift_belegt');
  });

  /* Die Gegenprobe zu TF11: mit dem Haekchen "zweites Gebaeude" an beiden
     entstehen zwei Haeuser, mit den Stellen 1 und 2. Die Stelle vergibt der
     Server; nimmt eine gleichzeitige Anlage sie ihm weg, liest er neu. */
  it('legt mit "zweites Gebaeude" an beiden zwei Haeuser mit den Stellen 1 und 2 an', async () => {
    const anschrift = { bezeichnung: 'Meisenweg 8', strasse: 'Meisenweg', hausnummer: '8', anschrift_bestaetigt: true };
    const [vorne, hinten] = [await gelesenerVertrag(), await gelesenerVertrag()];
    const beide = await Promise.all([
      uebernimmVertrag(alsA, vorne, neuesHaus({
        objekt: objekt(anschrift), einheit: einheit({ bezeichnung: 'Vorderhaus EG' }),
      })),
      uebernimmVertrag(alsA, hinten, neuesHaus({
        objekt: objekt(anschrift), einheit: einheit({ bezeichnung: 'Hinterhaus EG' }),
      })),
    ]);
    expect(beide.map((b) => b.ok)).toEqual([true, true]);

    const haeuser = await dienst!.from('objekt').select('anschrift_nr')
      .eq('benutzer_id', konto.id).eq('strasse', 'Meisenweg').eq('hausnummer', '8');
    expect((haeuser.data ?? []).map((h) => h.anschrift_nr).sort()).toEqual([1, 2]);
  });

  /* **TF9 aus dem Testlauf vom 2026-10-22, Issue #1318.** Drei Antworten auf
     denselben Vertrag, gleichzeitig abgeschickt (im Lauf: Vorname, Nachname,
     zweite Person der Wohnung 15). Danach stehen alle drei da, und die Fassung
     ist dreimal gezaehlt; keine Antwort hat eine andere ueberschrieben
     (ADR 0419, Migration 0146). Bis zum 2026-10-26 ging dabei der Vorname
     verloren. */
  it('verliert keine von drei gleichzeitigen Antworten auf einen Vertrag (TF9)', async () => {
    const belegId = await gelesenerVertrag();
    const schluessel = [
      'rueckfrage_wert|mieter_vorname|Anna', 'rueckfrage_wert|mieter_nachname|Muster', 'rueckfrage_wert|mieter.2|Max Muster',
    ];
    const antworten = await Promise.all(schluessel.map((s) => beantworteRueckfrage(alsA, belegId, {
      schluessel: s, antwort: 'stimmt', ohne_stand: true,
    })));
    expect(antworten.map((a) => a.ok)).toEqual([true, true, true]);
    expect(antworten.map((a) => (a.ok ? a.fassung : 0)).sort()).toEqual([1, 2, 3]);

    const zeile = await dienst!.from('beleg').select('hinweis_antworten, hinweis_antworten_fassung').eq('id', belegId).single();
    expect(zeile.error).toBeNull();
    expect(Object.keys(zeile.data!.hinweis_antworten as Record<string, unknown>).sort()).toEqual([...schluessel].sort());
    expect(zeile.data!.hinweis_antworten_fassung).toBe(3);
  });

  /* Die Eindeutigkeit selbst, an der Datenbank vorbei an jeder Pruefung des
     Servers: dieselbe Stelle an "Lerchenstraße 2" und "Lerchenstr. 2" weist
     die Datenbank ab, die naechste Stelle nimmt sie an, und ein anderes
     Konto ist davon unberuehrt (Migration 0145). */
  it('haelt je vereinheitlichter Anschrift und Stelle ein Haus', async () => {
    const zeile = (strasse: string, nr: number) => ({
      benutzer_id: konto.id, bezeichnung: `${strasse} 2`, strasse, hausnummer: '2', plz: '70619', ort: 'Stuttgart',
      anschrift_nr: nr,
    });
    const erst = await dienst!.from('objekt').insert(zeile('Lerchenstraße', 1));
    expect(erst.error).toBeNull();
    for (const strasse of ['Lerchenstr.', 'Lerchen-Strasse', ' LERCHENSTRASSE ']) {
      const doppelt = await dienst!.from('objekt').insert(zeile(strasse, 1));
      expect(doppelt.error?.code).toBe('23505');
    }
    const zweite = await dienst!.from('objekt').insert(zeile('Lerchenstr.', 2));
    expect(zweite.error).toBeNull();
    const andereNummer = await dienst!.from('objekt').insert({ ...zeile('Lerchenstraße', 1), hausnummer: '2a' });
    expect(andereNummer.error).toBeNull();
  });

  /* **Der Feldabgleich entsteht bei der Uebernahme, ADR 0173.** Ein Vertrag
     mit Lesung: die Kaltmiete stimmt, die Kaution wird berichtigt, das Ende
     ergaenzt. Danach steht je Feld eine Zeile in `feldabgleich`, mit der
     Kennung der Lesung und der Sicherheit, die die Verankerung genannt hat. */
  it('haelt je Feld fest, was gelesen wurde und was daraus geworden ist', async () => {
    const belegId = await gelesenerVertrag();
    const lesung = await dienst!.from('beleg_extraktion').insert({
      benutzer_id: konto.id, beleg_id: belegId, herkunft: 'modell', konfidenz: 1,
      vorschlag: {
        form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [],
        mietbeginn: '2010-06-01', mietende: null, wohnflaecheHundertstel: 10_400,
        kaltmieteCent: 90_000, kaltmieteRechnerischCent: null,
        vorauszahlungBetriebskostenCent: null, vorauszahlungHeizkostenCent: null,
        kautionCent: 180_000, mieter: 1, hatUmlagevereinbarung: true, befunde: [], konfidenz: 1,
      },
      verankerung: {
        kaltmiete: { gesucht: true, gefunden: true, treffer: 1, von: 0, bis: 6, minimum: 0.93, mittel: 0.95, woerter: 2 },
        kaution: { gesucht: true, gefunden: true, treffer: 1, von: 10, bis: 18, minimum: 0.61, mittel: 0.7, woerter: 2 },
      },
      gelesen: {
        dokumentart: 'mietvertrag', objekt_strasse: 'Finkenweg', objekt_hausnummer: '3',
        objekt_plz: '70619', objekt_ort: 'Stuttgart', einheit_lage: '2. OG links',
        mieter: [{ vorname: 'Beate', nachname: 'Frey' }],
      },
    }).select('id').single();
    if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);

    const ergebnis = await uebernimmVertrag(alsA, belegId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Finkenweg 3', strasse: 'Finkenweg', hausnummer: '3' }),
      mietverhaeltnis: mietverhaeltnis({ kaution_cent: 200_000, ende: '2030-12-31' }),
    }));
    expect(ergebnis.ok).toBe(true);

    const abgleich = await alsA.client.from('feldabgleich')
      .select('feld, gelesen, eingegeben, ausgang, sicherheit, extraktion_id, bogen')
      .eq('beleg_id', belegId);
    expect(abgleich.error).toBeNull();
    const je = new Map(abgleich.data!.map((z) => [z.feld, z]));

    expect(je.get('kaltmiete_cent')).toMatchObject({
      gelesen: '90000', eingegeben: '90000', ausgang: 'bestaetigt', bogen: 'mietvertrag',
      extraktion_id: lesung.data.id,
    });
    expect(Number(je.get('kaltmiete_cent')!.sicherheit)).toBe(0.93);
    expect(je.get('kaution_cent')).toMatchObject({ gelesen: '180000', eingegeben: '200000', ausgang: 'korrigiert' });
    expect(Number(je.get('kaution_cent')!.sicherheit)).toBe(0.61);
    expect(je.get('ende')).toMatchObject({ gelesen: null, eingegeben: '2030-12-31', ausgang: 'ergaenzt', sicherheit: null });
    expect(je.get('objekt_strasse')).toMatchObject({ gelesen: 'Finkenweg', ausgang: 'bestaetigt' });
  });

  it('legt ohne Lesung keinen Abgleich an', async () => {
    // Ein Vertrag ohne Extraktion -- der Fall der drei Faelle darueber. Die
    // Uebernahme geht durch, und es gibt nichts zu vergleichen.
    const belegId = await gelesenerVertrag();
    const ergebnis = await uebernimmVertrag(alsA, belegId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Drosselweg 7', strasse: 'Drosselweg', hausnummer: '7' }),
    }));
    expect(ergebnis.ok).toBe(true);
    const abgleich = await alsA.client.from('feldabgleich').select('id').eq('beleg_id', belegId);
    expect(abgleich.data).toEqual([]);
  });
});


// --- Mieterwechsel und Wiedererkennen, ADR 0213 ------------------------------
//
// Derselbe Weg gegen eine echte Datenbank, jetzt mit einer Wohnung, die schon
// ein Mietverhaeltnis hat. Gemessen wird, was die reinen Tests in
// lib/beleg/__tests__/wiedererkennung.test.ts nur behaupten koennen: dass die
// Datenbank das neue Mietverhaeltnis annimmt, weil der Vormieter vorher
// endet (`mv_keine_ueberlappung`), dass seine Kaltmiete mitendet, und dass
// ohne Bestaetigung nichts geaendert wird.

/** Ein Haus mit einer Wohnung und einem laufenden Mietverhaeltnis. */
async function hausMitMieter(strasse: string, beginn: string): Promise<{ objektId: string; einheitId: string; mvId: string }> {
  const ergebnis = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
    objekt: objekt({ bezeichnung: `${strasse} 1`, strasse, hausnummer: '1' }),
    mietverhaeltnis: mietverhaeltnis({ beginn, hauptmieter: { vorname: 'Max', nachname: 'Muster' } }),
  }));
  if (!ergebnis.ok) throw new Error(`Haus: ${'meldung' in ergebnis ? ergebnis.meldung : 'Maengel'}`);
  // Ein Haus, das bekannt nach Kalenderjahr abrechnet: dann ist die Grenze
  // fuer den Vormieter der Stichtag von bisher, der 1. Januar des Vorjahres
  // (ADR 0336, Punkt 1). Ein Haus nur mit der Vorgabe hat die Grenze von zwei
  // Jahren, und die haengt am heutigen Tag.
  const kalenderjahr = await dienst!.from('objekt')
    .update({ wirtschaftsjahr_herkunft: 'hand' }).eq('id', ergebnis.objekt.id);
  if (kalenderjahr.error) throw new Error(`Kalenderjahr: ${kalenderjahr.error.message}`);
  return { objektId: ergebnis.objekt.id, einheitId: ergebnis.einheit_id, mvId: ergebnis.mietverhaeltnis_id };
}

// ADR 0346: ein eigener Garagenvertrag wird ein eigenes Mietverhaeltnis an
// einer Einheit der Art Garage, verbunden mit der Wohnung desselben Mieters,
// mit Pauschale statt Vorauszahlung. Endet die Wohnung, wird gefragt.
describe.runIf(laufen)('Ein Garagenvertrag (ADR 0346)', () => {
  it('wird ein eigenes Mietverhaeltnis, verbunden mit der Wohnung, und endet nur auf Antwort mit ihr', async () => {
    const haus = objekt({ bezeichnung: 'Garagenweg 1', strasse: 'Garagenweg', hausnummer: '1' });
    const wohnung = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: haus,
      mietverhaeltnis: mietverhaeltnis({ hauptmieter: { vorname: 'Karl', nachname: 'Beispiel' }, beginn: '2019-03-01' }),
    }));
    if (!wohnung.ok) throw new Error(`Wohnung nicht uebernommen: ${JSON.stringify(wohnung)}`);

    // Der Garagenvertrag nennt den Mieter nur mit Anfangsbuchstaben (Frage 24)
    // und eine Vorauszahlung, die als Pauschale angelegt wird.
    const garage = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: wohnung.objekt.id,
      einheit_id: null,
      einheit: einheit({ bezeichnung: 'Garage 1', etage: null, wohnflaeche_m2: null, zimmer: null, nutzungsart: 'garage' }),
      mietverhaeltnis: mietverhaeltnis({
        hauptmieter: { vorname: 'K.', nachname: 'Beispiel' }, beginn: '2021-05-01', kaltmiete_cent: 8_000, kaution_cent: 0,
        vorauszahlungen: [{ gueltig_ab: '2021-05-01', betriebskosten_cent: 1_000, heizkosten_cent: 0 }],
      }),
      garage: { betriebskostenpauschale_cent: 1_500 },
    });
    if (!garage.ok) throw new Error(`Garage nicht uebernommen: ${JSON.stringify(garage)}`);
    expect(garage.einheit_neu).toBe(true);

    const mv = await dienst!.from('mietverhaeltnis').select('verbunden_mit').eq('id', garage.mietverhaeltnis_id).single();
    expect(mv.data!.verbunden_mit).toBe(wohnung.mietverhaeltnis_id);
    const vz = await dienst!.from('vorauszahlung_zeitraum').select('id').eq('mietverhaeltnis_id', garage.mietverhaeltnis_id);
    expect(vz.data).toEqual([]);
    const sachen = await dienst!.from('mietsache').select('art_code, mietsache_betrag(betrag_cent)').eq('mietverhaeltnis_id', garage.mietverhaeltnis_id);
    expect(sachen.data).toEqual([{ art_code: 'betriebskostenpauschale', mietsache_betrag: [{ betrag_cent: 1_500 }] }]);
    // „K. Beispiel“ ist der Mieter der Wohnung: eine Person (Issue #1322).
    const zwei = await dienst!.from('mietverhaeltnis_mieter').select('mieter_id')
      .in('mietverhaeltnis_id', [wohnung.mietverhaeltnis_id, garage.mietverhaeltnis_id]);
    expect(new Set((zwei.data ?? []).map((z) => z.mieter_id)).size).toBe(1);

    // Endet die Wohnung, wird gefragt (Punkt 6); mit Ja endet die Garage mit.
    const geladen = await ladeObjektbaeume(alsA);
    if (!geladen.ok) throw new Error(geladen.meldung);
    const w = geladen.objekte.find((o) => o.id === wohnung.objekt.id)!.einheiten.find((e) => e.id === wohnung.einheit_id)!;
    const mitEnde = w.mietverhaeltnisse.map((m) => ({ ...m, ende: '2026-12-31' })) as unknown as Mietverhaeltniseingabe[];
    const ohneAntwort = await ersetzeMietverhaeltnisse(alsA, w.id, mitEnde);
    expect(ohneAntwort.ok).toBe(false);
    if (!ohneAntwort.ok) expect(ohneAntwort.code).toBe('garage_frage');
    const garageDanach = await dienst!.from('mietverhaeltnis').select('ende').eq('id', garage.mietverhaeltnis_id).single();
    expect(garageDanach.data!.ende).toBeNull();

    const mitJa = await ersetzeMietverhaeltnisse(alsA, w.id, mitEnde.map((m) => ({ ...m, garage_endet_mit: true })));
    if (!mitJa.ok) throw new Error(`Nicht beendet: ${JSON.stringify(mitJa)}`);
    const beendet = await dienst!.from('mietverhaeltnis').select('ende').eq('id', garage.mietverhaeltnis_id).single();
    expect(beendet.data!.ende).toBe('2026-12-31');
  });

  /* **TF13 aus dem Testlauf vom 2026-10-22, Issue #1322.** Der Mieter hat im
     Garagenvertrag Vor- und Nachname vertauscht eingetragen. Die Garage wird
     mit seiner Wohnung verbunden, und beide haengen an **einer** Person, in
     der Schreibweise der Wohnung. Bis zum 2026-10-26 standen zwei Personen da. */
  it('haengt Garage und Wohnung desselben Mieters an eine Person, auch mit vertauschtem Namen (TF13)', async () => {
    const haus = objekt({ bezeichnung: 'Garagenweg 7', strasse: 'Garagenweg', hausnummer: '7' });
    const wohnung = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: haus,
      einheit: einheit({ bezeichnung: '1. OG rechts' }),
      mietverhaeltnis: mietverhaeltnis({ hauptmieter: { vorname: 'Jonas', nachname: 'Dreher' }, beginn: '2019-03-01' }),
    }));
    if (!wohnung.ok) throw new Error(`Wohnung nicht uebernommen: ${JSON.stringify(wohnung)}`);
    const garage = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: wohnung.objekt.id,
      einheit_id: null,
      einheit: einheit({ bezeichnung: 'Garage 7', etage: null, wohnflaeche_m2: null, zimmer: null, nutzungsart: 'garage' }),
      mietverhaeltnis: mietverhaeltnis({ hauptmieter: { vorname: 'Dreher', nachname: 'Jonas' }, beginn: '2023-10-01', kaltmiete_cent: 8_000 }),
    });
    if (!garage.ok) throw new Error(`Garage nicht uebernommen: ${JSON.stringify(garage)}`);

    const mv = await dienst!.from('mietverhaeltnis').select('verbunden_mit').eq('id', garage.mietverhaeltnis_id).single();
    expect(mv.data!.verbunden_mit).toBe(wohnung.mietverhaeltnis_id);
    const zuordnung = await dienst!.from('mietverhaeltnis_mieter').select('mietverhaeltnis_id, mieter_id')
      .in('mietverhaeltnis_id', [wohnung.mietverhaeltnis_id, garage.mietverhaeltnis_id]);
    const personen = new Set((zuordnung.data ?? []).map((z) => z.mieter_id));
    expect(personen.size).toBe(1);
    const person = await dienst!.from('mieter').select('vorname, nachname').eq('id', [...personen][0]).single();
    expect(person.data).toEqual({ vorname: 'Jonas', nachname: 'Dreher' });
    const dreher = await dienst!.from('mieter').select('id').eq('benutzer_id', konto.id).in('nachname', ['Dreher', 'Jonas']);
    expect(dreher.data).toHaveLength(1);
  });

  it('wartet nicht und verbindet nicht, wenn kein Mieter passt (Nachbar, #981)', async () => {
    const haus = objekt({ bezeichnung: 'Garagenweg 3', strasse: 'Garagenweg', hausnummer: '3' });
    const wohnung = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({ objekt: haus }));
    if (!wohnung.ok) throw new Error('Wohnung nicht uebernommen');
    const garage = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: wohnung.objekt.id,
      einheit_id: null,
      einheit: einheit({ bezeichnung: 'Stellplatz 2', etage: null, wohnflaeche_m2: null, zimmer: null, nutzungsart: 'garage' }),
      mietverhaeltnis: mietverhaeltnis({ hauptmieter: { vorname: 'Otto', nachname: 'Nachbar' }, beginn: '2022-01-01', kaltmiete_cent: 5_000 }),
    });
    if (!garage.ok) throw new Error(`Garage nicht uebernommen: ${JSON.stringify(garage)}`);
    const mv = await dienst!.from('mietverhaeltnis').select('verbunden_mit').eq('id', garage.mietverhaeltnis_id).single();
    expect(mv.data!.verbunden_mit).toBeNull();
  });

  it('nimmt die eingetragenen Betriebskosten als Pauschale und legt mit ausdruecklich keiner Verbindung ohne an', async () => {
    const haus = objekt({ bezeichnung: 'Garagenweg 5', strasse: 'Garagenweg', hausnummer: '5' });
    const wohnung = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: haus,
      mietverhaeltnis: mietverhaeltnis({ hauptmieter: { vorname: 'Karl', nachname: 'Beispiel' }, beginn: '2019-03-01' }),
    }));
    if (!wohnung.ok) throw new Error('Wohnung nicht uebernommen');
    const garage = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: wohnung.objekt.id,
      einheit_id: null,
      einheit: einheit({ bezeichnung: 'Garage 2', etage: null, wohnflaeche_m2: null, zimmer: null, nutzungsart: 'garage' }),
      mietverhaeltnis: mietverhaeltnis({
        hauptmieter: { vorname: 'Karl', nachname: 'Beispiel' }, beginn: '2021-05-01', kaltmiete_cent: 8_000, kaution_cent: 0,
        vorauszahlungen: [{ gueltig_ab: '2021-05-01', betriebskosten_cent: 1_200, heizkosten_cent: 0 }],
      }),
      garage: { verbunden_mit: null },
    });
    if (!garage.ok) throw new Error(`Garage nicht uebernommen: ${JSON.stringify(garage)}`);
    const mv = await dienst!.from('mietverhaeltnis').select('verbunden_mit').eq('id', garage.mietverhaeltnis_id).single();
    expect(mv.data!.verbunden_mit).toBeNull();
    const sachen = await dienst!.from('mietsache').select('art_code, mietsache_betrag(betrag_cent)').eq('mietverhaeltnis_id', garage.mietverhaeltnis_id);
    expect(sachen.data).toEqual([{ art_code: 'betriebskostenpauschale', mietsache_betrag: [{ betrag_cent: 1_200 }] }]);
    const vz = await dienst!.from('vorauszahlung_zeitraum').select('id').eq('mietverhaeltnis_id', garage.mietverhaeltnis_id);
    expect(vz.data).toEqual([]);
  });
});

describe.runIf(laufen)('Ein Nachmieter loest den Vormieter ab (ADR 0213)', () => {
  it('fragt erst, und beendet den Vormieter nach der Bestaetigung am Tag vor dem Einzug', async () => {
    const haus = await hausMitMieter('Meisenweg', '2019-01-01');
    const nachmieter = {
      angesehen: true,
      objekt_id: haus.objektId,
      einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2026-06-01', hauptmieter: { vorname: 'Anna', nachname: 'Beispiel' } }),
    };

    const ohne = await uebernimmVertrag(alsA, await gelesenerVertrag(), nachmieter);
    expect(ohne.ok).toBe(false);
    if (!ohne.ok) {
      expect(ohne.code).toBe('zusammenlegung_unbestaetigt');
      expect(ohne.meldung).toContain('Vorher: Max Muster, bis zum 31.05.2026.');
    }
    // Ohne Bestaetigung ist nichts geaendert.
    const unberuehrt = await alsA.client.from('mietverhaeltnis').select('ende').eq('id', haus.mvId).single();
    expect(unberuehrt.data!.ende).toBeNull();

    const mit = await uebernimmVertrag(alsA, await gelesenerVertrag(), { ...nachmieter, zusammenlegung_bestaetigt: true });
    if (!mit.ok) throw new Error(`Nicht zusammengelegt: ${'meldung' in mit ? mit.meldung : 'Maengel'}`);
    expect(mit.vorgaenger_beendet).toEqual({ mietverhaeltnis_id: haus.mvId, ende: '2026-05-31' });

    const vormieter = await alsA.client.from('mietverhaeltnis').select('ende').eq('id', haus.mvId).single();
    expect(vormieter.data!.ende).toBe('2026-05-31');
    const kaltmiete = await alsA.client.from('kaltmiete_zeitraum')
      .select('gueltig_bis').eq('mietverhaeltnis_id', haus.mvId);
    expect(kaltmiete.data!.map((k) => k.gueltig_bis)).toEqual(['2026-05-31']);

    // Neuestes oben, und das begonnene ist das aktuelle.
    const baum = await ladeObjektbaeume(alsA);
    if (!baum.ok) throw new Error(baum.meldung);
    const mvs = baum.objekte.find((o) => o.id === haus.objektId)!.einheiten[0].mietverhaeltnisse;
    expect(mvs.map((m) => m.beginn)).toEqual(['2026-06-01', '2019-01-01']);
    expect(mvs.map((m) => m.aktuell)).toEqual([true, false]);
  });

  it('uebernimmt den nachgereichten Vertrag des Vormieters mit vorlaeufigem Ende', async () => {
    // Der umgekehrte Weg: der Nachmieter steht schon, der aeltere Vertrag
    // kommt danach und nennt kein Ende. Angelegt wird er mit dem Tag vor dem
    // Einzug. Vom 2026-09-29 bis zum 2026-10-10 war das eine Aenderung, die
    // bestaetigt wurde; seit ADR 0336 ist es ein vorlaeufiges Ende, nach dem
    // erst die Abrechnung fragt (Issue #913, Notiz 28).
    const haus = await hausMitMieter('Rotkehlchenweg', '2026-06-01');
    const vormieter = {
      angesehen: true,
      objekt_id: haus.objektId,
      einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2025-02-01', hauptmieter: { vorname: 'Erna', nachname: 'Frueh' } }),
    };

    const ohne = await uebernimmVertrag(alsA, await gelesenerVertrag(), vormieter);
    if (!ohne.ok) throw new Error(`Nicht angelegt: ${'meldung' in ohne ? ohne.meldung : 'Maengel'}`);
    expect(ohne.vorgaenger_beendet).toBeNull();
    const angelegt = await alsA.client.from('mietverhaeltnis')
      .select('ende, ende_vorlaeufig').eq('id', ohne.mietverhaeltnis_id).single();
    expect(angelegt.data).toEqual({ ende: '2026-05-31', ende_vorlaeufig: true });

    // Der Auszugstag kommt nachher vom Vermieter und ersetzt das vorlaeufige
    // Ende; die offenen Stufen enden mit ihm (ADR 0336, Punkte 5 und 6).
    const zu_spaet = await trageAuszugEin(alsA, ohne.mietverhaeltnis_id, { auszug: '2026-06-15' });
    expect(zu_spaet.ok).toBe(false);
    const eingetragen = await trageAuszugEin(alsA, ohne.mietverhaeltnis_id, { auszug: '2026-05-21' });
    if (!eingetragen.ok) throw new Error(`Auszug: ${eingetragen.meldung}`);
    const danach = await alsA.client.from('mietverhaeltnis')
      .select('ende, ende_vorlaeufig').eq('id', ohne.mietverhaeltnis_id).single();
    expect(danach.data).toEqual({ ende: '2026-05-21', ende_vorlaeufig: false });
    const kaltmiete = await alsA.client.from('kaltmiete_zeitraum')
      .select('gueltig_bis').eq('mietverhaeltnis_id', ohne.mietverhaeltnis_id);
    expect(kaltmiete.data!.map((k) => k.gueltig_bis)).toEqual(['2026-05-21']);
  });

  it('haengt ohne Rueckfrage an, wenn der Vormieter schon vorher ausgezogen ist', async () => {
    const haus = await hausMitMieter('Kleiberweg', '2019-01-01');
    await dienst!.from('mietverhaeltnis').update({ ende: '2026-03-31' }).eq('id', haus.mvId);
    const ergebnis = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: haus.objektId, einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2026-06-01' }),
    });
    expect(ergebnis.ok).toBe(true);
    if (ergebnis.ok) expect(ergebnis.vorgaenger_beendet).toBeNull();
  });

  it('meldet denselben Beginn als Ueberschneidung und legt nichts an', async () => {
    const haus = await hausMitMieter('Stieglitzweg', '2019-01-01');
    const ergebnis = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: haus.objektId, einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2019-01-01' }), zusammenlegung_bestaetigt: true,
    });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.code).toBe('ueberschneidung');
  });
});

describe.runIf(laufen)('Ein Vertrag vor dem Stichtag wird abgelegt, nicht uebernommen (ADR 0213)', () => {
  it('weist die Uebernahme ab und legt ihn als frueheren Vertrag ab', async () => {
    const haus = await hausMitMieter('Spatzenweg', '2020-04-01');
    const belegId = await gelesenerVertrag();

    const uebernahme = await uebernimmVertrag(alsA, belegId, {
      angesehen: true,
      objekt_id: haus.objektId, einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2015-01-01' }), zusammenlegung_bestaetigt: true,
    });
    expect(uebernahme.ok).toBe(false);
    if (!uebernahme.ok) expect(uebernahme.code).toBe('frueherer_vertrag');

    const abgelegt = await legeAlsFruehererVertragAb(alsA, belegId, {
      objekt_id: haus.objektId, einheit_id: haus.einheitId, beginn: '2015-01-01',
    });
    if (!abgelegt.ok) throw new Error(`Nicht abgelegt: ${abgelegt.meldung}`);
    expect(abgelegt.nachfolger_id).toBe(haus.mvId);

    const beleg = await alsA.client.from('beleg')
      .select('frueherer_vertrag, vom_nutzer_geprueft, objekt_id').eq('id', belegId).single();
    expect(beleg.data).toEqual({ frueherer_vertrag: true, vom_nutzer_geprueft: false, objekt_id: haus.objektId });

    // Es ist kein Mietverhaeltnis entstanden.
    const mvs = await alsA.client.from('mietverhaeltnis').select('id').eq('einheit_id', haus.einheitId);
    expect(mvs.data).toHaveLength(1);

    // Und uebernommen wird er danach auch nicht mehr.
    const nochmal = await uebernimmVertrag(alsA, belegId, {
      angesehen: true,
      objekt_id: haus.objektId, einheit_id: null, einheit: einheit({ bezeichnung: 'anders' }),
      mietverhaeltnis: mietverhaeltnis({ beginn: '2015-01-01' }),
    });
    expect(nochmal.ok).toBe(false);
    if (!nochmal.ok) expect(nochmal.code).toBe('frueherer_vertrag');
  });

  it('legt nichts ab, was noch abgerechnet werden muss', async () => {
    const haus = await hausMitMieter('Amselpfad', '2026-06-01');
    const ergebnis = await legeAlsFruehererVertragAb(alsA, await gelesenerVertrag(), {
      objekt_id: haus.objektId, einheit_id: haus.einheitId, beginn: '2019-01-01',
    });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.code).toBe('zustand_unmoeglich');
  });
});

// ADR 0336, Punkt 2, Issue #913: liegt der Einzug des Nachfolgers vor der
// Grenze, legt die Software den aelteren Vertrag selbst ab, ohne dass der
// Vermieter ihn oeffnet. Das Archiv nennt sie, und nach dem Zurueckholen legt
// sie ihn nie wieder ab.
describe.runIf(laufen)('Ein Vormieter vor der Grenze wird von selbst abgelegt (ADR 0336, Punkt 2)', () => {
  it('legt ihn ab, sagt im Archiv „Von der Software“ und laesst ihn nach dem Zurueckholen stehen', async () => {
    const haus = await hausMitMieter('Finkenweg', '2020-04-01');
    const belegId = await klarGelesenerVertrag('Finkenweg', { vorname: 'Vera', nachname: 'Vormieter' }, 0.97, '2. OG links');

    const abgelegt = await legeVormieterSelbstAb(alsA);
    if (!Array.isArray(abgelegt)) throw new Error(`Nicht abgelegt: ${abgelegt.meldung}`);
    expect(abgelegt).toContain(belegId);

    const beleg = await alsA.client.from('beleg')
      .select('frueherer_vertrag, frueherer_vertrag_selbst_am, vom_nutzer_geprueft, objekt_id').eq('id', belegId).single();
    expect(beleg.data).toMatchObject({ frueherer_vertrag: true, vom_nutzer_geprueft: false, objekt_id: haus.objektId });
    expect(beleg.data?.frueherer_vertrag_selbst_am).not.toBeNull();
    // Kein Mietverhaeltnis ist entstanden.
    const mvs = await alsA.client.from('mietverhaeltnis').select('id').eq('einheit_id', haus.einheitId);
    expect(mvs.data).toHaveLength(1);

    const archiv = await ladeEinstufungen(alsA);
    if (!archiv.ok) throw new Error(`Einstufung: ${archiv.meldung}`);
    expect(archiv.einstufungen.find((e) => e.beleg_id === belegId)).toMatchObject({
      archiv: true, grund: 'vormieter_vor_grenze', eingeordnet_von: 'software', dokumentgruppe: 'mietvertrag',
    });

    const zurueck = await holeZurueck(alsA, belegId);
    if (!zurueck.ok) throw new Error(`Zurueck: ${zurueck.meldung}`);
    const danach = await alsA.client.from('beleg')
      .select('frueherer_vertrag, frueherer_vertrag_selbst_am').eq('id', belegId).single();
    expect(danach.data).toEqual({ frueherer_vertrag: false, frueherer_vertrag_selbst_am: null });

    const nochmal = await legeVormieterSelbstAb(alsA);
    if (!Array.isArray(nochmal)) throw new Error(`Zweiter Lauf: ${nochmal.meldung}`);
    expect(nochmal).not.toContain(belegId);
  });

  it('legt einen Vormieter nicht ab, dessen Nachfolger nach der Grenze einzog', async () => {
    await hausMitMieter('Drosselweg', heute());
    const belegId = await klarGelesenerVertrag('Drosselweg', { vorname: 'Vera', nachname: 'Noch' }, 0.97, '2. OG links');
    const abgelegt = await legeVormieterSelbstAb(alsA);
    if (!Array.isArray(abgelegt)) throw new Error(`Nicht abgelegt: ${abgelegt.meldung}`);
    expect(abgelegt).not.toContain(belegId);
  });
});

describe.runIf(laufen)('Die Uebernahme haelt fest, was vorgeschlagen und was gewaehlt wurde (ADR 0213)', () => {
  it('schreibt je Haus und Wohnung eine Zeile, mit zurueckgefuehrter Endung', async () => {
    const haus = await hausMitMieter('Zaunkoenigstrasse', '2019-01-01');
    const belegId = await gelesenerVertrag();
    const lesung = await dienst!.from('beleg_extraktion').insert({
      benutzer_id: konto.id, beleg_id: belegId, herkunft: 'modell', konfidenz: 1,
      vorschlag: {
        form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [],
        mietbeginn: '2024-01-01', mietende: null, wohnflaecheHundertstel: 6_000,
        kaltmieteCent: 70_000, kaltmieteRechnerischCent: null,
        vorauszahlungBetriebskostenCent: null, vorauszahlungHeizkostenCent: null,
        kautionCent: 0, mieter: 1, hatUmlagevereinbarung: true, befunde: [], konfidenz: 1,
      },
      verankerung: {},
      gelesen: {
        dokumentart: 'mietvertrag', objekt_strasse: 'Zaunkoenigstrafse', objekt_hausnummer: '1',
        objekt_plz: '70619', objekt_ort: 'Stuttgart', einheit_lage: '1. OG li.',
        mieter: [{ vorname: 'Lena', nachname: 'Probe' }],
      },
    }).select('id').single();
    if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);

    const ergebnis = await uebernimmVertrag(alsA, belegId, {
      angesehen: true,
      objekt_id: haus.objektId, einheit_id: null,
      einheit: einheit({ bezeichnung: '1. OG links', etage: '1' }),
      // Die gelesene Kaltmiete: ein anderer Betrag fragte seit ADR 0236 nach
      // seiner Herkunft, und um die geht es hier nicht.
      mietverhaeltnis: mietverhaeltnis({ beginn: '2024-01-01', kaltmiete_cent: 70_000 }),
    });
    expect(ergebnis.ok).toBe(true);

    const zeilen = await alsA.client.from('zuordnungsabgleich')
      .select('art, gelesen, vorgeschlagen, gewaehlt, eingegeben, ausgang, fehler_name, endung_gelesen, endung_gesetzt')
      .eq('beleg_id', belegId);
    expect(zeilen.error).toBeNull();
    const je = new Map(zeilen.data!.map((z) => [z.art, z]));
    expect(je.get('haus')).toMatchObject({
      gelesen: 'Zaunkoenigstrafse 1, 70619 Stuttgart',
      vorgeschlagen: 'Zaunkoenigstrasse 1, 70619 Stuttgart',
      gewaehlt: 'Zaunkoenigstrasse 1, 70619 Stuttgart',
      ausgang: 'bestaetigt',
      fehler_name: 0,
      endung_gelesen: 'strafse',
      endung_gesetzt: 'strasse',
    });
    // "1. OG li." passt nicht zu "2. OG links": kein Vorschlag, neu angelegt.
    expect(je.get('wohnung')).toMatchObject({
      gelesen: '1. OG li.', vorgeschlagen: null, gewaehlt: null,
      // Ohne die Etage: sie geht seit ADR 0390 nicht mehr in die Einheit, die
      // Lage nennt das Geschoss schon.
      eingegeben: '1. OG links', ausgang: 'ohne_vorschlag_neu',
    });
  });
});

describe('Der ausgezogene Mieter, an der Form geprueft (ADR 0223)', () => {
  it('nimmt einen Auszug nach dem Beginn an, und ein leeres Feld als keinen', () => {
    expect(uebernahmemaengel(neuesHaus({ auszug: '2025-11-21' }))).toEqual([]);
    // Ein leeres Datumsfeld heisst: nicht ausgezogen. Es sperrt nichts.
    expect(uebernahmemaengel(neuesHaus({ auszug: '' }))).toEqual([]);
    expect(uebernahmemaengel(neuesHaus({ auszug: '  ' }))).toEqual([]);
  });

  it('weist ein Auszugsdatum ab, das keines ist oder vor dem Beginn liegt', () => {
    expect(uebernahmemaengel(neuesHaus({ auszug: '21.11.2025' }))).toContain('Der Auszug ist kein Datum.');
    expect(uebernahmemaengel(neuesHaus({ auszug: '2009-12-31' })))
      .toContain('Der Auszug liegt vor dem Beginn des Mietverhältnisses.');
  });
});


// --- Der ausgezogene Mieter und dieselbe Person, ADR 0223 ---------------------
//
// Gegen eine echte Datenbank, nur in der CI. Die Daten haengen am Stichtag,
// und der am heutigen Tag: sie werden deshalb vom Jahr aus gerechnet und
// nicht festgeschrieben.

const JAHR = new Date().getUTCFullYear();
/** Nach dem 1. Januar des Vorjahres und vor heute, an jedem Tag des Jahres. */
const NACH_STICHTAG = `${JAHR - 1}-03-31`;
/**
 * Vor jeder Grenze, auch vor der von zwei Jahren, die ein neues Haus ohne
 * bekanntes Abrechnungsjahr hat (ADR 0336, Punkt 1). Bis zum 2026-10-10 stand
 * hier der 30.06. des vorvorigen Jahres, vor dem 1. Januar des Vorjahres; mit
 * der Grenze von zwei Jahren hinge der Ausgang am Monat, in dem der Test
 * laeuft.
 */
const VOR_STICHTAG = `${JAHR - 3}-06-30`;

describe.runIf(laufen)('Ein ausgezogener Mieter hat einen Weg (ADR 0223)', () => {
  it('fragt nach dem Auszug, und legt bei Ja das Mietverhaeltnis mit ihm als Ende an', async () => {
    const belegId = await gelesenerVertrag();
    const eingabe = neuesHaus({
      objekt: objekt({ bezeichnung: 'Auszugweg 1', strasse: 'Auszugweg', hausnummer: '1' }),
      auszug: NACH_STICHTAG,
    });

    const ohne = await uebernimmVertrag(alsA, belegId, eingabe);
    expect(ohne.ok).toBe(false);
    if (!ohne.ok) {
      expect(ohne.code).toBe('auszug_frage');
      expect(ohne.meldung).toContain('Können für diese Zeit noch Rechnungen kommen oder Zahlungen des Mieters offen sein?');
    }

    const mit = await uebernimmVertrag(alsA, belegId, { ...eingabe, auszug_noch_offen: true });
    if (!mit.ok) throw new Error(`Nicht angelegt: ${'meldung' in mit ? mit.meldung : 'Maengel'}`);
    const baum = await ladeObjektbaeume(alsA);
    if (!baum.ok) throw new Error(baum.meldung);
    const mv = baum.objekte.flatMap((o) => o.einheiten).flatMap((e) => e.mietverhaeltnisse)
      .find((m) => m.id === mit.mietverhaeltnis_id);
    expect(mv?.ende).toBe(NACH_STICHTAG);
    expect(mv?.beendet).toBe(true);
    // Fuer den Vermerk: das Ende kam aus einem Auszug, nach einem Ja.
    expect(mit).toMatchObject({ auszug: NACH_STICHTAG, auszug_noch_offen: true });
  });

  it('legt bei Nein ab, auch ohne Objekt, und vor dem Stichtag ohne Frage', async () => {
    const belegId = await gelesenerVertrag();
    const nein = await uebernimmVertrag(alsA, belegId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Auszugweg 2', strasse: 'Auszugweg', hausnummer: '2' }),
      auszug: NACH_STICHTAG, auszug_noch_offen: false,
    }));
    expect(nein.ok).toBe(false);
    if (!nein.ok) expect(nein.code).toBe('frueherer_vertrag');

    const abgelegt = await legeAlsFruehererVertragAb(alsA, belegId, {
      beginn: '2010-06-01', auszug: NACH_STICHTAG, auszug_noch_offen: false,
    });
    if (!abgelegt.ok) throw new Error(`Nicht abgelegt: ${abgelegt.meldung}`);
    expect(abgelegt).toMatchObject({
      objekt_id: null, einheit_id: null, nachfolger_id: null, auszug: NACH_STICHTAG, auszug_noch_offen: false,
    });
    const beleg = await alsA.client.from('beleg').select('frueherer_vertrag, vom_nutzer_geprueft').eq('id', belegId).single();
    expect(beleg.data).toEqual({ frueherer_vertrag: true, vom_nutzer_geprueft: false });

    const alt = await gelesenerVertrag();
    const vor = await uebernimmVertrag(alsA, alt, neuesHaus({
      objekt: objekt({ bezeichnung: 'Auszugweg 3', strasse: 'Auszugweg', hausnummer: '3' }),
      auszug: VOR_STICHTAG,
    }));
    expect(vor.ok).toBe(false);
    if (!vor.ok) expect(vor.code).toBe('frueherer_vertrag');
    // Vor dem Stichtag war nicht gefragt: keine Antwort im Vermerk.
    expect(await legeAlsFruehererVertragAb(alsA, alt, { auszug: VOR_STICHTAG }))
      .toMatchObject({ ok: true, auszug: VOR_STICHTAG, auszug_noch_offen: null });
  });

  it('legt nach dem Stichtag ohne Antwort nicht ab', async () => {
    const ergebnis = await legeAlsFruehererVertragAb(alsA, await gelesenerVertrag(), { auszug: NACH_STICHTAG });
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.code).toBe('auszug_frage');
  });
});

describe.runIf(laufen)('Auszug und Stichtag an den Grenzen (ADR 0223, Durchsicht vom 2026-09-29)', () => {
  /** Der Tag vor dem Stichtag und der Tag davor, vom Jahr aus gerechnet. */
  const TAG_VOR_STICHTAG = `${JAHR - 2}-12-31`;
  /**
   * Dasselbe fuer ein neues Haus, das noch kein bekanntes Abrechnungsjahr hat:
   * seine Grenze liegt zwei Jahre vor heute (ADR 0336, Punkt 1).
   */
  const GRENZE_NEUES_HAUS = grenzeFuer(heute(), null);
  const TAG_VOR_GRENZE = tagDavor(GRENZE_NEUES_HAUS);
  const ZWEI_TAGE_VOR_GRENZE = tagDavor(TAG_VOR_GRENZE);

  it('meldet einen Auszug nach dem Einzug eines Nachfolgers als Ueberschneidung, statt im Kreis zu schicken', async () => {
    // Der Nachfolger zog vor dem Stichtag ein, der Auszug liegt danach. Bis zur
    // Durchsicht sagte die Uebernahme mit Ja "ablegen", die Ablage mit Ja
    // "uebernehmen".
    const haus = await hausMitMieter('Wiedehopfweg', `${JAHR - 2}-06-01`);
    const belegId = await gelesenerVertrag();
    const eingabe = {
      angesehen: true,
      objekt_id: haus.objektId, einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2015-01-01' }), auszug: NACH_STICHTAG,
    };

    const ohne = await uebernimmVertrag(alsA, belegId, eingabe);
    expect(ohne.ok).toBe(false);
    if (!ohne.ok) expect(ohne.code).toBe('auszug_frage');

    const ja = await uebernimmVertrag(alsA, belegId, { ...eingabe, auszug_noch_offen: true, zusammenlegung_bestaetigt: true });
    expect(ja.ok).toBe(false);
    if (!ja.ok) {
      expect(ja.code).toBe('ueberschneidung');
      expect(ja.meldung).toBe(`Der Auszug am 31.03.${JAHR - 1} liegt nach dem Einzug von Max Muster `
        + `am 01.06.${JAHR - 2}. Prüfen Sie Auszug und Einheit.`);
    }
    const mvs = await alsA.client.from('mietverhaeltnis').select('id').eq('einheit_id', haus.einheitId);
    expect(mvs.data).toHaveLength(1);

    const ablageJa = await legeAlsFruehererVertragAb(alsA, belegId, {
      objekt_id: haus.objektId, einheit_id: haus.einheitId, beginn: '2015-01-01',
      auszug: NACH_STICHTAG, auszug_noch_offen: true,
    });
    expect(ablageJa.ok).toBe(false);
    if (!ablageJa.ok) expect(ablageJa.code).toBe('zustand_unmoeglich');

    const ablageNein = await legeAlsFruehererVertragAb(alsA, belegId, {
      objekt_id: haus.objektId, einheit_id: haus.einheitId, beginn: '2015-01-01',
      auszug: NACH_STICHTAG, auszug_noch_offen: false,
    });
    expect(ablageNein).toMatchObject({ ok: true, objekt_id: haus.objektId, auszug: NACH_STICHTAG, auszug_noch_offen: false });
  });

  it('uebernimmt einen Vormieter bis zum Tag vor dem Stichtag, ob der Nachfolger bekannt ist oder der Auszug', async () => {
    // Ueber den Nachfolger (ADR 0213): Einzug am Stichtag.
    const haus = await hausMitMieter('Pirolweg', `${JAHR - 1}-01-01`);
    const vormieter = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: haus.objektId, einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2015-01-01' }), zusammenlegung_bestaetigt: true,
    });
    if (!vormieter.ok) throw new Error(`Nicht angelegt: ${'meldung' in vormieter ? vormieter.meldung : 'Maengel'}`);
    const angelegt = await alsA.client.from('mietverhaeltnis').select('ende').eq('id', vormieter.mietverhaeltnis_id).single();
    expect(angelegt.data!.ende).toBe(TAG_VOR_STICHTAG);

    // Ueber den Auszug (ADR 0223): Auszug am Tag vor dem Stichtag. Gefragt
    // wird wie bei jedem Auszug danach, und nicht abgelegt.
    const auszug = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt({ bezeichnung: 'Pirolweg 2', strasse: 'Pirolweg', hausnummer: '2' }),
      auszug: TAG_VOR_GRENZE,
    }));
    expect(auszug.ok).toBe(false);
    if (!auszug.ok) expect(auszug.code).toBe('auszug_frage');
  });

  it('legt einen Vormieter bis zwei Tage vor dem Stichtag ab, ob der Nachfolger bekannt ist oder der Auszug', async () => {
    const haus = await hausMitMieter('Kiebitzweg', TAG_VOR_STICHTAG);
    const vormieter = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: haus.objektId, einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2015-01-01' }), zusammenlegung_bestaetigt: true,
    });
    expect(vormieter.ok).toBe(false);
    if (!vormieter.ok) expect(vormieter.code).toBe('frueherer_vertrag');

    const auszug = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt({ bezeichnung: 'Kiebitzweg 2', strasse: 'Kiebitzweg', hausnummer: '2' }),
      auszug: ZWEI_TAGE_VOR_GRENZE,
    }));
    expect(auszug.ok).toBe(false);
    if (!auszug.ok) expect(auszug.code).toBe('frueherer_vertrag');
  });
});

describe.runIf(laufen)('Dieselbe Person wird wiedererkannt statt doppelt angelegt (ADR 0223)', () => {
  it('haengt dieselbe Mieterin an zwei Mietverhaeltnisse und ergaenzt, was leer war', async () => {
    const erste = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt({ bezeichnung: 'Personenweg 5', strasse: 'Personenweg', hausnummer: '5' }),
      mietverhaeltnis: mietverhaeltnis({
        beginn: '2025-11-01',
        hauptmieter: {
          vorname: 'Dora', nachname: 'Doppel', email: 'dora.doppel@example.invalid',
          telefon: null, iban: 'DE89 3704 0044 0532 0130 00',
        },
      }),
    }));
    if (!erste.ok) throw new Error(`Erste: ${'meldung' in erste ? erste.meldung : 'Maengel'}`);

    const zweite = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: erste.objekt.id, einheit_id: null, einheit: einheit({ bezeichnung: 'DG', etage: null }),
      mietverhaeltnis: mietverhaeltnis({
        beginn: '2023-05-15',
        hauptmieter: { vorname: 'Dora', nachname: 'Doppel', email: 'Dora.Doppel@example.invalid', telefon: '0711-1234567', iban: null },
      }),
    });
    if (!zweite.ok) throw new Error(`Zweite: ${'meldung' in zweite ? zweite.meldung : 'Maengel'}`);

    const zuordnung = await alsA.client.from('mietverhaeltnis_mieter').select('mieter_id')
      .in('mietverhaeltnis_id', [erste.mietverhaeltnis_id, zweite.mietverhaeltnis_id]);
    const ids = [...new Set((zuordnung.data ?? []).map((z) => z.mieter_id as string))];
    expect(ids).toHaveLength(1);
    const person = await alsA.client.from('mieter').select('email, telefon, iban').eq('id', ids[0]).single();
    expect(person.data).toEqual({
      email: 'dora.doppel@example.invalid', telefon: '0711-1234567', iban: 'DE89 3704 0044 0532 0130 00',
    });
  });

  it('verschmilzt nicht, wenn eine Angabe widerspricht', async () => {
    const person = (iban: string) => ({ vorname: 'Emil', nachname: 'Eigen', email: 'emil.eigen@example.invalid', telefon: null, iban });
    const erste = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt({ bezeichnung: 'Personenweg 7', strasse: 'Personenweg', hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({ hauptmieter: person('DE89370400440532013000') }),
    }));
    if (!erste.ok) throw new Error(`Erste: ${'meldung' in erste ? erste.meldung : 'Maengel'}`);
    const zweite = await uebernimmVertrag(alsA, await gelesenerVertrag(), {
      angesehen: true,
      objekt_id: erste.objekt.id, einheit_id: null, einheit: einheit({ bezeichnung: 'EG', etage: null }),
      mietverhaeltnis: mietverhaeltnis({ hauptmieter: person('DE02120300000000202051') }),
    });
    if (!zweite.ok) throw new Error(`Zweite: ${'meldung' in zweite ? zweite.meldung : 'Maengel'}`);
    const zuordnung = await alsA.client.from('mietverhaeltnis_mieter').select('mieter_id')
      .in('mietverhaeltnis_id', [erste.mietverhaeltnis_id, zweite.mietverhaeltnis_id]);
    expect(new Set((zuordnung.data ?? []).map((z) => z.mieter_id)).size).toBe(2);
  });
});


// --- Erhoehungen kommen mit dem Vertrag, ADR 0226 -----------------------------
//
// Der Weg aus Issue #470 gegen eine echte Datenbank: ein gelesener Vertrag,
// zwei gelesene Schreiben an seine Mieterin -- eine Erhoehung von 2019 und eine
// Bestaetigung der Miethoehe von 2025 ohne Stichtag. Der Vorschlag belegt
// beide vor, die Uebernahme legt sie als Stufen an, die Bestaetigung nur mit
// dem Betrag, der abweicht, und die Schreiben gehoeren danach zum Objekt.

const MIETERIN = { vorname: 'Clara', nachname: 'Beispielfrau' };

/** Ein gelesener Vertrag mit Lesung: Anschrift, Mieter, Beginn und Betraege, wie der Vorschlag sie braucht. */
async function vertragMitLesung(strasse: string, mieter: { vorname: string; nachname: string }): Promise<string> {
  const belegId = await gelesenerVertrag();
  const lesung = await dienst!.from('beleg_extraktion').insert({
    benutzer_id: konto.id, beleg_id: belegId, herkunft: 'modell', konfidenz: 1,
    vorschlag: {
      form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [],
      mietbeginn: '2013-03-01', mietende: null, wohnflaecheHundertstel: null,
      kaltmieteCent: 30_000, kaltmieteRechnerischCent: null,
      vorauszahlungBetriebskostenCent: 5_000, vorauszahlungHeizkostenCent: null,
      kautionCent: null, mieter: 1, hatUmlagevereinbarung: false, befunde: [], konfidenz: 1,
    },
    verankerung: {},
    gelesen: {
      dokumentart: 'mietvertrag', objekt_strasse: strasse, objekt_hausnummer: '7',
      objekt_plz: '70619', objekt_ort: 'Stuttgart', einheit_lage: 'UG', mieter: [mieter],
    },
  }).select('id').single();
  if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);
  return belegId;
}

/** Ein gelesenes Schreiben an diese Anschrift, mit der Gegenrechnung, wie das Lesen sie ablegt. */
async function schreibenMitLesung(
  strasse: string,
  mieter: { vorname: string; nachname: string },
  roh: Partial<RohMietanpassung>,
): Promise<string> {
  const { data, error } = await dienst!.from('beleg').insert({
    benutzer_id: konto.id,
    dokumentart: 'mietanpassung',
    vom_nutzer_geprueft: false,
    original_dateiname: 'erhoehung.pdf',
    datei_pfad: `${konto.id}/erhoehung-${Math.random().toString(36).slice(2, 8)}.pdf`,
  }).select('id').single();
  if (error) throw new Error(`Schreiben: ${error.message}`);
  const gelesen = {
    dokumentart: 'mietanpassung', anlass: 'mieterhoehung', mieter: [{ ...mieter, fundstelle: null }],
    objekt_strasse: strasse, objekt_hausnummer: '7', objekt_plz: '70619', objekt_ort: 'Stuttgart',
    ...roh,
  } as RohMietanpassung;
  const lesung = await dienst!.from('beleg_extraktion').insert({
    benutzer_id: konto.id, beleg_id: data.id, herkunft: 'modell', konfidenz: 1,
    vorschlag: pruefeMietanpassung(gelesen), verankerung: {}, gelesen,
  });
  if (lesung.error) throw new Error(`Lesung des Schreibens: ${lesung.error.message}`);
  return data.id as string;
}

describe.runIf(laufen)('Erhoehungen kommen mit dem Vertrag (ADR 0226)', () => {
  it('belegt sie vor, legt sie als Stufen an und haengt die Schreiben an das Objekt', async () => {
    const strasse = 'Erhoehungsweg';
    const vertragId = await vertragMitLesung(strasse, MIETERIN);
    const erhoehung = await schreibenMitLesung(strasse, MIETERIN, {
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
      kaltmiete_neu: '340,00', kaltmiete_neu_fundstelle: 'beträgt € 340,00 zusätzlich Nebenkosten.',
    });
    // ADR 0392, Punkt 7: eine Bestaetigung ohne Stichtag im noch nicht
    // abgerechneten Zeitraum fragt „Seit wann?“ und ist nicht vorbelegt. Das
    // Haus ist neu, rechnet nach Kalenderjahr und hat keine Abrechnung: die
    // Grenze ist der 1. Januar des Vorjahres. Bis zum 2026-10-16 stand hier der
    // 28.10.2025, und das Ergebnis hing am Kalender; ein Datum in diesem Jahr
    // liegt immer hinter der Grenze.
    const briefdatum = `${heute().slice(0, 4)}-01-02`;
    expect(briefdatum >= grenzeDerSchreiben(heute(), null)).toBe(true);
    const bestaetigung = await schreibenMitLesung(strasse, MIETERIN, {
      anlass: null, nur_bestaetigung: true, schreiben_datum: briefdatum, gilt_ab: null,
      kaltmiete_neu: '340,00', vorauszahlung_betriebskosten_neu: '95,00',
    });

    const vorschlag = await vertragsvorschlag(alsA, vertragId);
    if (!vorschlag.ok) throw new Error(`Vorschlag: ${vorschlag.meldung}`);
    // Issue #314: die Lesung hier traegt keinen Seitentext, also keine Aussage
    // ueber den Vertragskopf -- null und nicht "kein Kopf".
    expect(vorschlag.seiten_inhalt.length).toBeGreaterThan(0);
    expect(vorschlag.seiten_inhalt.every((s) => !s.mit_text)).toBe(true);
    expect(vorschlag.vertragskopf).toBeNull();
    expect(vorschlag.mietanpassungen.map((e) => [e.beleg_id, e.vorbelegt, e.gilt_ab, e.frage, e.ab_briefdatum])).toEqual([
      [erhoehung, true, '2019-07-01', null, false],
      // ADR 0392, Punkt 7 und Frage 37: „Seit wann?“, mit dem Knopf „Ab Briefdatum“.
      [bestaetigung, false, null, 'seit_wann', true],
    ]);

    const ergebnis = await uebernimmVertrag(alsA, vertragId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Erhoehungsweg 7', strasse, hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({
        beginn: '2013-03-01', hauptmieter: MIETERIN, kaltmiete_cent: 30_000,
        vorauszahlungen: [{ gueltig_ab: '2013-03-01', betriebskosten_cent: 5_000, heizkosten_cent: 0 }],
      }),
      // Die vorbelegte Erhoehung, und die Bestaetigung mit der Antwort „Ab
      // Briefdatum“ (ADR 0392, Frage 37).
      mietanpassungen: vorschlag.mietanpassungen.map((e) => ({
        beleg_id: e.beleg_id, schreiben_id: e.schreiben_id,
        gilt_ab: e.gilt_ab ?? e.schreiben_datum!,
        ...(e.frage === 'seit_wann' ? { gilt_ab_briefdatum: true } : {}),
        kaltmiete_neu_cent: e.neu.kaltmiete_cent,
        vorauszahlung_betriebskosten_neu_cent: e.neu.vorauszahlung_betriebskosten_cent,
        vorauszahlung_heizkosten_neu_cent: e.neu.vorauszahlung_heizkosten_cent,
      })),
    }));
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${'meldung' in ergebnis ? ergebnis.meldung : 'Maengel'}`);
    expect(ergebnis.mietanpassungen.map((e) => e.beleg_id)).toEqual([erhoehung, bestaetigung]);
    expect(ergebnis.mietanpassungen.every((e) => e.mietanpassung_id !== null)).toBe(true);

    const mv = ergebnis.objekt.einheiten.flatMap((e) => e.mietverhaeltnisse)
      .find((m) => m.id === ergebnis.mietverhaeltnis_id)!;
    const kalt = (mv.kaltmieten ?? []).map((k) => [k.gueltig_ab, Number(k.betrag_cent)]).sort();
    expect(kalt).toEqual([['2013-03-01', 30_000], ['2019-07-01', 34_000]]);
    const vz = mv.vorauszahlungen.map((v) => [v.gueltig_ab, Number(v.betriebskosten_cent)]).sort();
    expect(vz).toEqual([['2013-03-01', 5_000], [briefdatum, 9_500]]);
    // „Spaetestens seit“ bleibt an der Stufe: fruehestens am Tag nach dem
    // Beginn der Stufe davor (ADR 0392, Form aus ADR 0236).
    const stufe = await alsA.client.from('vorauszahlung_zeitraum').select('gueltig_ab_fruehestens')
      .eq('mietverhaeltnis_id', mv.id).eq('gueltig_ab', briefdatum).single();
    expect(stufe.data?.gueltig_ab_fruehestens).toBe('2013-03-02');

    const zeilen = await alsA.client.from('mietanpassung')
      .select('beleg_id, gilt_ab, kaltmiete_neu_cent, vorauszahlung_betriebskosten_neu_cent, anlass, zustimmung')
      .eq('mietverhaeltnis_id', mv.id).order('gilt_ab');
    expect(zeilen.error).toBeNull();
    expect(zeilen.data!.map((z) => [z.beleg_id, z.gilt_ab, z.kaltmiete_neu_cent === null ? null : Number(z.kaltmiete_neu_cent),
      z.vorauszahlung_betriebskosten_neu_cent === null ? null : Number(z.vorauszahlung_betriebskosten_neu_cent), z.anlass, z.zustimmung]))
      .toEqual([
        // Vor heute und mit dem Vertrag bestaetigt: keine Frage nach der
        // Zustimmung (festgelegt von Lasse, ADR 0226). Der Anlass bleibt.
        [erhoehung, '2019-07-01', 34_000, null, 'mieterhoehung', 'nicht_noetig'],
        // Die Bestaetigung aendert nur die Vorauszahlung und fragt nicht.
        [bestaetigung, briefdatum, null, 9_500, 'sonstiges', 'nicht_noetig'],
      ]);

    const schreiben = await alsA.client.from('beleg').select('id, vom_nutzer_geprueft, objekt_id')
      .in('id', [erhoehung, bestaetigung]);
    expect(schreiben.data!.every((b) => b.vom_nutzer_geprueft && b.objekt_id === ergebnis.objekt.id)).toBe(true);
  });

  /* Issue #1649, Notiz 8: Betriebs- und Heizkosten in einem Betrag gelten
     auch fuer die Erhoehung zum Vertrag (ADR 0344, Folgen vom 2026-11-11).
     Nennt das Schreiben beide Vorauszahlungen, geht der gemeinsame Betrag als
     Betriebskosten in die Stufe, die Heizkosten mit 0, wie am Vertrag. */
  it('legt mit einem gemeinsamen Betrag die Erhoehung mit dem Betrag als Betriebskosten und Heizkosten 0 an', async () => {
    const strasse = 'Gemeinsamweg';
    const mieter = { vorname: 'Gesa', nachname: 'Beispielmieterin' };
    const vertragId = await vertragMitLesung(strasse, mieter);
    const erhoehung = await schreibenMitLesung(strasse, mieter, {
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01',
      kaltmiete_neu: '340,00', vorauszahlung_betriebskosten_neu: '95,00', vorauszahlung_heizkosten_neu: '40,00',
    });

    const vorschlag = await vertragsvorschlag(alsA, vertragId);
    if (!vorschlag.ok) throw new Error(`Vorschlag: ${vorschlag.meldung}`);
    expect(vorschlag.mietanpassungen.map((e) => [e.beleg_id, e.vorbelegt, e.neu])).toEqual([[erhoehung, true, {
      kaltmiete_cent: 34_000, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: 4_000,
    }]]);

    const ergebnis = await uebernimmVertrag(alsA, vertragId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Gemeinsamweg 7', strasse, hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({
        beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000,
        vorauszahlungen: [{ gueltig_ab: '2013-03-01', betriebskosten_cent: 5_000, heizkosten_cent: 0 }],
      }),
      vorauszahlung_gemeinsam: true,
      mietanpassungen: vorschlag.mietanpassungen.map((e) => ({
        beleg_id: e.beleg_id, schreiben_id: e.schreiben_id, gilt_ab: e.gilt_ab!,
        kaltmiete_neu_cent: e.neu.kaltmiete_cent,
        vorauszahlung_betriebskosten_neu_cent: e.neu.vorauszahlung_betriebskosten_cent,
        vorauszahlung_heizkosten_neu_cent: e.neu.vorauszahlung_heizkosten_cent,
      })),
    }));
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${'meldung' in ergebnis ? ergebnis.meldung : 'Maengel'}`);

    const vz = await alsA.client.from('vorauszahlung_zeitraum')
      .select('gueltig_ab, betriebskosten_cent, heizkosten_cent')
      .eq('mietverhaeltnis_id', ergebnis.mietverhaeltnis_id).order('gueltig_ab');
    expect(vz.error).toBeNull();
    expect(vz.data!.map((v) => [v.gueltig_ab, Number(v.betriebskosten_cent), Number(v.heizkosten_cent)])).toEqual([
      ['2013-03-01', 5_000, 0],
      ['2019-07-01', 9_500, 0],
    ]);
    const zeile = await alsA.client.from('mietanpassung')
      .select('vorauszahlung_betriebskosten_neu_cent, vorauszahlung_heizkosten_neu_cent')
      .eq('mietverhaeltnis_id', ergebnis.mietverhaeltnis_id).single();
    expect(zeile.error).toBeNull();
    expect([Number(zeile.data!.vorauszahlung_betriebskosten_neu_cent), Number(zeile.data!.vorauszahlung_heizkosten_neu_cent)])
      .toEqual([9_500, 0]);
  });

  it('nimmt kein Schreiben, das nicht unter den Erhoehungen dieses Vertrags steht, und legt dann nichts an', async () => {
    const vertragId = await vertragMitLesung('Anpassungsgasse', { vorname: 'Dieter', nachname: 'Fremdmann' });
    const fremdes = await schreibenMitLesung('Lindenhof', { vorname: 'Olga', nachname: 'Anders' }, {
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '500,00',
    });

    const ergebnis = await uebernimmVertrag(alsA, vertragId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Anpassungsgasse 7', strasse: 'Anpassungsgasse', hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: { vorname: 'Dieter', nachname: 'Fremdmann' } }),
      mietanpassungen: [{
        beleg_id: fremdes, gilt_ab: '2019-07-01', kaltmiete_neu_cent: 50_000,
        vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
      }],
    }));
    expect(ergebnis.ok).toBe(false);
    if (!ergebnis.ok) expect(ergebnis.code).toBe('rumpf_ungueltig');

    const haeuser = await alsA.client.from('objekt').select('id').eq('strasse', 'Anpassungsgasse');
    expect(haeuser.data).toEqual([]);
    const vertragsbeleg = await alsA.client.from('beleg').select('vom_nutzer_geprueft').eq('id', vertragId).single();
    expect(vertragsbeleg.data!.vom_nutzer_geprueft).toBe(false);
    const schreiben = await alsA.client.from('beleg').select('vom_nutzer_geprueft, objekt_id').eq('id', fremdes).single();
    expect(schreiben.data).toEqual({ vom_nutzer_geprueft: false, objekt_id: null });
  });

  /* Die Belegseite: ein Schreiben, das spaeter kommt, einzeln hochgeladen und
     noch ohne Objekt. Seit ADR 0226 wird es ueber dieselben drei Zeichen in
     jedem Objekt gesucht, vorausgewaehlt, wenn alle drei bei genau einem
     passen, und erst auf Bestaetigung angewendet -- und nur einmal. */
  it('schlaegt auf der Belegseite das Mietverhaeltnis vor und wendet es einmal an', async () => {
    const strasse = 'Belegseitenweg';
    const mieter = { vorname: 'Berta', nachname: 'Beispielhaus' };
    const vertragId = await vertragMitLesung(strasse, mieter);
    const haus = await uebernimmVertrag(alsA, vertragId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Belegseitenweg 7', strasse, hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000 }),
    }));
    if (!haus.ok) throw new Error(`Haus: ${'meldung' in haus ? haus.meldung : 'Maengel'}`);

    const spaeter = await schreibenMitLesung(strasse, mieter, {
      schreiben_datum: '2026-03-02', gilt_ab: '2026-06-01', kaltmiete_neu: '360,00',
    });
    const vorschlag = await anpassungsvorschlag(alsA, spaeter);
    if (!vorschlag.ok) throw new Error(`Vorschlag: ${vorschlag.meldung}`);
    expect(vorschlag.vorauswahl).toBe(haus.mietverhaeltnis_id);
    const kandidat = vorschlag.kandidaten.find((k) => k.mietverhaeltnis_id === haus.mietverhaeltnis_id);
    expect(kandidat?.zeichen).toEqual({ anschrift: true, empfaenger: true, empfaenger_genau: true, datum: true });
    expect(kandidat?.grund).toBe('mieter_und_wohnung');
    expect(kandidat?.aendert_nichts).toBe(false);

    const angewendet = await wendeAnpassungAn(alsA, spaeter, haus.mietverhaeltnis_id);
    if (!angewendet.ok) throw new Error(`Angewendet: ${angewendet.meldung}`);
    const beleg = await alsA.client.from('beleg').select('vom_nutzer_geprueft, objekt_id').eq('id', spaeter).single();
    expect(beleg.data).toEqual({ vom_nutzer_geprueft: true, objekt_id: haus.objekt.id });

    const nochmal = await wendeAnpassungAn(alsA, spaeter, haus.mietverhaeltnis_id);
    expect(nochmal.ok).toBe(false);
    if (!nochmal.ok) expect(nochmal.code).toBe('bereits_bestaetigt');
  });

  /* Durchsicht vom 2026-09-30, Befunde 3 und 4: eine Bestaetigung, die nichts
     aendert, ist nicht vorausgewaehlt und laesst sich ohne Stufe erledigen --
     einmal; ein Schreiben mit Stichtag am Beginn wird abgewiesen, und die
     Anfangsmiete bleibt. */
  it('erledigt auf der Belegseite eine Bestaetigung ohne Stufe und weist einen Stichtag am Beginn ab', async () => {
    const strasse = 'Erledigtweg';
    const mieter = { vorname: 'Greta', nachname: 'Bestandsfrau' };
    const vertragId = await vertragMitLesung(strasse, mieter);
    const haus = await uebernimmVertrag(alsA, vertragId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Erledigtweg 7', strasse, hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({
        beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000,
        vorauszahlungen: [{ gueltig_ab: '2013-03-01', betriebskosten_cent: 5_000, heizkosten_cent: 0 }],
      }),
    }));
    if (!haus.ok) throw new Error(`Haus: ${'meldung' in haus ? haus.meldung : 'Maengel'}`);
    const mvId = haus.mietverhaeltnis_id;

    const bestaetigung = await schreibenMitLesung(strasse, mieter, {
      anlass: null, nur_bestaetigung: true, schreiben_datum: '2025-10-28', gilt_ab: null,
      kaltmiete_neu: '300,00', vorauszahlung_betriebskosten_neu: '50,00',
    });
    const vorschlag = await anpassungsvorschlag(alsA, bestaetigung);
    if (!vorschlag.ok) throw new Error(`Vorschlag: ${vorschlag.meldung}`);
    expect(vorschlag.vorauswahl).toBeNull();
    expect(vorschlag.kandidaten.find((k) => k.mietverhaeltnis_id === mvId)?.aendert_nichts).toBe(true);

    // ADR 0392, Punkt 7: das Haus rechnet nach Kalenderjahr ohne Abrechnung,
    // die Grenze ist der 1. Januar des Vorjahres. Liegt der 28.10.2025 nicht
    // davor, fragt die Bestaetigung „Seit wann?“: ohne Tag ist sie nicht
    // anzuwenden (`gilt_ab` fehlt), mit ihrem Datum bestaetigt sie, was schon
    // gilt. Liegt er davor (ab 2027), gilt sie spaetestens ab ihrem Datum.
    const fragt = '2025-10-28' >= grenzeDerSchreiben(heute(), null);
    expect(vorschlag.gilt_ab).toBe(fragt ? null : '2025-10-28');
    const anwenden = await wendeAnpassungAn(alsA, bestaetigung, mvId);
    expect(anwenden.ok ? 'ok' : [anwenden.code, anwenden.feld ?? null])
      .toEqual(fragt ? ['rumpf_ungueltig', 'gilt_ab'] : ['zustand_unmoeglich', null]);
    const mitTag = await wendeAnpassungAn(alsA, bestaetigung, mvId, { gilt_ab: '2025-10-28' });
    expect(mitTag.ok ? 'ok' : mitTag.code).toBe('zustand_unmoeglich');
    const erledigt = await wendeAnpassungAn(alsA, bestaetigung, mvId, { mietverhaeltnis_id: mvId, ohne_stufe: true });
    if (!erledigt.ok) throw new Error(`Erledigt: ${erledigt.meldung}`);
    expect(erledigt.mietanpassung_id).toBeNull();
    const beleg = await alsA.client.from('beleg').select('vom_nutzer_geprueft, objekt_id').eq('id', bestaetigung).single();
    expect(beleg.data).toEqual({ vom_nutzer_geprueft: true, objekt_id: haus.objekt.id });
    const nochmal = await wendeAnpassungAn(alsA, bestaetigung, mvId, { ohne_stufe: true });
    expect(nochmal.ok ? 'ok' : nochmal.code).toBe('bereits_bestaetigt');

    const amBeginn = await schreibenMitLesung(strasse, mieter, {
      schreiben_datum: '2013-02-01', gilt_ab: '2013-03-01', kaltmiete_neu: '320,00',
    });
    const abgewiesen = await wendeAnpassungAn(alsA, amBeginn, mvId);
    expect(abgewiesen.ok ? 'ok' : [abgewiesen.code, abgewiesen.feld]).toEqual(['rumpf_ungueltig', 'gilt_ab']);

    const zeilen = await alsA.client.from('mietanpassung').select('id').eq('mietverhaeltnis_id', mvId);
    expect(zeilen.data).toEqual([]);
    const kalt = await alsA.client.from('kaltmiete_zeitraum').select('gueltig_ab, betrag_cent').eq('mietverhaeltnis_id', mvId);
    expect((kalt.data ?? []).map((k) => [k.gueltig_ab, Number(k.betrag_cent)])).toEqual([['2013-03-01', 30_000]]);
  });

  /* Zweite Durchsicht vom 2026-09-30, Befund B: ein Schreiben ohne Stichtag
     bekommt auf der Belegseite seinen Vorschlag, ohne Vorauswahl, und wird nur
     mit einem "gilt ab" des Vermieters angewendet. Bis dahin endete es mit
     `angaben_unvollstaendig`, vor jeder Angabe, und blieb im Eingang. */
  it('wendet auf der Belegseite ein Schreiben ohne Stichtag nur mit angegebenem "gilt ab" an', async () => {
    const strasse = 'Stichtagsweg';
    const mieter = { vorname: 'Irma', nachname: 'Ohnedatum' };
    const vertragId = await vertragMitLesung(strasse, mieter);
    const haus = await uebernimmVertrag(alsA, vertragId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Stichtagsweg 7', strasse, hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000 }),
    }));
    if (!haus.ok) throw new Error(`Haus: ${'meldung' in haus ? haus.meldung : 'Maengel'}`);
    const mvId = haus.mietverhaeltnis_id;

    const brief = await schreibenMitLesung(strasse, mieter, {
      schreiben_datum: '2019-03-26', gilt_ab: null, kaltmiete_neu: '360,00',
    });
    const vorschlag = await anpassungsvorschlag(alsA, brief);
    if (!vorschlag.ok) throw new Error(`Vorschlag: ${vorschlag.meldung}`);
    expect([vorschlag.gilt_ab, vorschlag.vorauswahl, vorschlag.betrag_fehlt]).toEqual([null, null, false]);
    expect(vorschlag.kandidaten.map((k) => k.mietverhaeltnis_id)).toEqual([mvId]);

    const ohneTag = await wendeAnpassungAn(alsA, brief, mvId);
    expect(ohneTag.ok ? 'ok' : [ohneTag.code, ohneTag.feld]).toEqual(['rumpf_ungueltig', 'gilt_ab']);
    const mitTag = await wendeAnpassungAn(alsA, brief, mvId, { mietverhaeltnis_id: mvId, gilt_ab: '2019-07-01' });
    if (!mitTag.ok) throw new Error(`Angewendet: ${mitTag.meldung}`);
    const kalt = await alsA.client.from('kaltmiete_zeitraum').select('gueltig_ab, betrag_cent').eq('mietverhaeltnis_id', mvId);
    expect((kalt.data ?? []).map((k) => [k.gueltig_ab, Number(k.betrag_cent)]).sort())
      .toEqual([['2013-03-01', 30_000], ['2019-07-01', 36_000]]);
  });

  /* ADR 0394, Punkt 3: die Antwort „Ab Briefdatum“ auf „Seit wann?“ gibt es
     auch auf der Belegseite, mit denselben Regeln wie in der Einrichtung
     (ADR 0392, Frage 37): nur bei einer Bestaetigung, nur mit dem Datum des
     Schreibens, und die Stufe traegt den fruehesten Beginn. */
  it('nimmt auf der Belegseite „Ab Briefdatum“ nur auf „Seit wann?“ und nur mit dem Briefdatum', async () => {
    const strasse = 'Briefdatumweg';
    const mieter = { vorname: 'Ida', nachname: 'Briefdatum' };
    const vertragId = await vertragMitLesung(strasse, mieter);
    const haus = await uebernimmVertrag(alsA, vertragId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Briefdatumweg 7', strasse, hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({
        beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000,
        vorauszahlungen: [{ gueltig_ab: '2013-03-01', betriebskosten_cent: 5_000, heizkosten_cent: 0 }],
      }),
    }));
    if (!haus.ok) throw new Error(`Haus: ${'meldung' in haus ? haus.meldung : 'Maengel'}`);
    const mvId = haus.mietverhaeltnis_id;

    // Eine Erhoehung ohne Stichtag fragt „Ab wann?“: dort gibt es die Antwort nicht.
    const erhoehung = await schreibenMitLesung(strasse, mieter, {
      schreiben_datum: '2019-03-26', gilt_ab: null, kaltmiete_neu: '360,00',
    });
    const abWann = await anpassungsvorschlag(alsA, erhoehung);
    if (!abWann.ok) throw new Error(`Vorschlag: ${abWann.meldung}`);
    expect([abWann.frage, abWann.ab_briefdatum]).toEqual(['ab_wann', false]);
    const nichtAbWann = await wendeAnpassungAn(alsA, erhoehung, mvId, { gilt_ab: '2019-03-26', gilt_ab_briefdatum: true });
    expect(nichtAbWann.ok ? 'ok' : [nichtAbWann.code, nichtAbWann.kennung, nichtAbWann.feld])
      .toEqual(['rumpf_ungueltig', 'ab_briefdatum_nur_seit_wann', 'gilt_ab']);

    // Eine Bestaetigung in diesem Jahr liegt hinter der Grenze und fragt „Seit wann?“.
    const briefdatum = `${heute().slice(0, 4)}-01-02`;
    expect(briefdatum >= grenzeDerSchreiben(heute(), null)).toBe(true);
    const bestaetigung = await schreibenMitLesung(strasse, mieter, {
      anlass: null, nur_bestaetigung: true, schreiben_datum: briefdatum, gilt_ab: null,
      kaltmiete_neu: '300,00', vorauszahlung_betriebskosten_neu: '95,00',
    });
    const seitWann = await anpassungsvorschlag(alsA, bestaetigung);
    if (!seitWann.ok) throw new Error(`Vorschlag: ${seitWann.meldung}`);
    expect([seitWann.frage, seitWann.ab_briefdatum, seitWann.gilt_ab]).toEqual(['seit_wann', true, null]);

    // Nur mit dem Datum des Schreibens.
    const andererTag = await wendeAnpassungAn(alsA, bestaetigung, mvId, { gilt_ab: `${heute().slice(0, 4)}-01-05`, gilt_ab_briefdatum: true });
    expect(andererTag.ok ? 'ok' : [andererTag.code, andererTag.kennung]).toEqual(['rumpf_ungueltig', 'ab_briefdatum_nur_seit_wann']);

    const angewendet = await wendeAnpassungAn(alsA, bestaetigung, mvId, { gilt_ab: briefdatum, gilt_ab_briefdatum: true });
    if (!angewendet.ok) throw new Error(`Angewendet: ${angewendet.meldung}`);
    expect(angewendet.mietanpassung_id).not.toBeNull();
    // Nur die Vorauszahlung weicht ab; „spaetestens seit“ bleibt an der Stufe:
    // fruehestens am Tag nach dem Beginn der Stufe davor (ADR 0392, Form aus ADR 0236).
    const stufe = await alsA.client.from('vorauszahlung_zeitraum').select('betriebskosten_cent, gueltig_ab_fruehestens')
      .eq('mietverhaeltnis_id', mvId).eq('gueltig_ab', briefdatum).single();
    expect([Number(stufe.data?.betriebskosten_cent), stufe.data?.gueltig_ab_fruehestens]).toEqual([9_500, '2013-03-02']);
    const kalt = await alsA.client.from('kaltmiete_zeitraum').select('gueltig_ab').eq('mietverhaeltnis_id', mvId);
    expect((kalt.data ?? []).map((k) => k.gueltig_ab)).toEqual(['2013-03-01']);
  });

  /* Durchsicht vom 2026-09-30, Befund 6: ein Schreiben, das auf der
     Belegseite schon angewendet ist, ergibt mit einem anderen Vertrag 409
     `bereits_bestaetigt` und nicht 422 -- und es entsteht nichts. */
  it('weist ein schon angewendetes Schreiben in der Uebernahme mit bereits_bestaetigt ab', async () => {
    const strasse = 'Zweimalweg';
    const mieter = { vorname: 'Hilde', nachname: 'Doppelfeld' };
    const ersterVertrag = await vertragMitLesung(strasse, mieter);
    const haus = await uebernimmVertrag(alsA, ersterVertrag, neuesHaus({
      objekt: objekt({ bezeichnung: 'Zweimalweg 7', strasse, hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000 }),
    }));
    if (!haus.ok) throw new Error(`Haus: ${'meldung' in haus ? haus.meldung : 'Maengel'}`);
    const schreiben = await schreibenMitLesung(strasse, mieter, {
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '340,00',
    });
    const angewendet = await wendeAnpassungAn(alsA, schreiben, haus.mietverhaeltnis_id);
    if (!angewendet.ok) throw new Error(`Angewendet: ${angewendet.meldung}`);

    const zweiterVertrag = await vertragMitLesung('Zweimalgasse', mieter);
    const ergebnis = await uebernimmVertrag(alsA, zweiterVertrag, neuesHaus({
      objekt: objekt({ bezeichnung: 'Zweimalgasse 7', strasse: 'Zweimalgasse', hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000 }),
      mietanpassungen: [{
        beleg_id: schreiben, gilt_ab: '2019-07-01', kaltmiete_neu_cent: 34_000,
        vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
      }],
    }));
    expect(ergebnis.ok ? 'ok' : ergebnis.code).toBe('bereits_bestaetigt');
    const haeuser = await alsA.client.from('objekt').select('id').eq('strasse', 'Zweimalgasse');
    expect(haeuser.data).toEqual([]);
  });
});


// --- Mehrere mitvermietete Sachen, Issue #96 ---------------------------------
describe.runIf(laufen)('Mehrere mitvermietete Sachen kommen mit dem Vertrag (Issue #96)', () => {
  it('legt jede Sache mit ihrem Betrag an der ersten Mietstufe an', async () => {
    const ergebnis = await uebernimmVertrag(alsA, await gelesenerVertrag(), neuesHaus({
      objekt: objekt({ bezeichnung: 'Garagenhof 3', strasse: 'Garagenhof', hausnummer: '3' }),
      mietverhaeltnis: mietverhaeltnis({
        kaltmieten: [{ gueltig_ab: '2010-06-01', betrag_cent: 90_000 }],
        mietsachen: [
          // Die Nummer getrennt von der Bezeichnung (Migration 0132, #927, #1150).
          { art_code: 'garage', bezeichnung: null, nummer: '4', betraege: [{ gueltig_ab: '2010-06-01', betrag_cent: 4_500 }] },
          { art_code: 'keller', bezeichnung: null, betraege: [{ gueltig_ab: '2010-06-01', betrag_cent: 1_500 }] },
        ],
      }),
    }));
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    const mv = ergebnis.objekt.einheiten.flatMap((e) => e.mietverhaeltnisse).find((m) => m.id === ergebnis.mietverhaeltnis_id)!;
    expect(mv.mietsachen).toEqual([
      { art_code: 'garage', bezeichnung: null, nummer: '4', betraege: [{ gueltig_ab: '2010-06-01', betrag_cent: 4_500 }] },
      { art_code: 'keller', bezeichnung: null, nummer: null, betraege: [{ gueltig_ab: '2010-06-01', betrag_cent: 1_500 }] },
    ]);
  });
});


// --- Ueberschriebene Betraege, ADR 0236 und 0275 ------------------------------
//
// Der Vertrag aus `vertragMitLesung` ist mit 300 Euro Kaltmiete und 50 Euro
// Betriebskostenvorauszahlung gelesen, ab dem 01.03.2013. Seit ADR 0275 fragt
// die Uebernahme nicht mehr: ohne Angabe ist ein ersetzter Betrag ein
// Lesefehler, und nur "geaendert ab" legt eine spaetere Stufe an. Die
// Antwortform aus ADR 0236 bleibt als Eingang erlaubt; die letzten beiden
// Faelle schicken sie weiter.
describe.runIf(laufen)('Ueberschriebene Betraege und ihre Herkunft (ADR 0236 und 0275)', () => {
  const ueberschrieben = (strasse: string, mieter: { vorname: string; nachname: string }) => neuesHaus({
    objekt: objekt({ bezeichnung: `${strasse} 7`, strasse, hausnummer: '7' }),
    mietverhaeltnis: mietverhaeltnis({
      beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 34_000,
      vorauszahlungen: [{ gueltig_ab: '2013-03-01', betriebskosten_cent: 6_000, heizkosten_cent: 0 }],
    }),
  });
  const reihe = async (tabelle: 'kaltmiete_zeitraum' | 'vorauszahlung_zeitraum', mvId: string, spalte: string) => {
    const z = await alsA.client.from(tabelle).select(`id, gueltig_ab, gueltig_bis, gueltig_ab_fruehestens, herkunft, ${spalte}`)
      .eq('mietverhaeltnis_id', mvId).order('gueltig_ab');
    if (z.error) throw new Error(z.error.message);
    return (z.data as unknown as Record<string, unknown>[]).map((s) => ({
      id: String(s.id), ab: s.gueltig_ab, bis: s.gueltig_bis, fruehestens: s.gueltig_ab_fruehestens,
      herkunft: s.herkunft, betrag: Number(s[spalte]),
    }));
  };

  // Bis ADR 0275 hiess dieser Fall "fragt ohne Antwort und legt nichts an"
  // und erwartete 409 `betrag_frage` (ADR 0236, Punkt 1).
  it('ohne Angabe: keine Rueckfrage, beide Betraege gelten ab Beginn als Lesefehler', async () => {
    const mieter = { vorname: 'Frieda', nachname: 'Fragemann' };
    const vertragId = await vertragMitLesung('Frageweg', mieter);
    const ergebnis = await uebernimmVertrag(alsA, vertragId, ueberschrieben('Frageweg', mieter));
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    const mvId = ergebnis.mietverhaeltnis_id;
    expect((await reihe('kaltmiete_zeitraum', mvId, 'betrag_cent')).map((s) => [s.ab, s.betrag, s.herkunft]))
      .toEqual([['2013-03-01', 34_000, 'lesefehler']]);
    expect((await reihe('vorauszahlung_zeitraum', mvId, 'betriebskosten_cent')).map((s) => [s.ab, s.bis, s.betrag, s.herkunft]))
      .toEqual([['2013-03-01', null, 6_000, 'lesefehler']]);
    expect(ergebnis.von_hand).toEqual([]);
    const anpassung = await alsA.client.from('mietanpassung').select('id').eq('mietverhaeltnis_id', mvId);
    expect(anpassung.data).toEqual([]);
  });

  it('ohne Angabe ein Lesefehler ab Beginn, "geaendert ab" wird eine Anpassung von Hand', async () => {
    const mieter = { vorname: 'Lotte', nachname: 'Lesefehler' };
    const vertragId = await vertragMitLesung('Lesefehlerweg', mieter);
    const ergebnis = await uebernimmVertrag(alsA, vertragId, {
      ...ueberschrieben('Lesefehlerweg', mieter),
      ueberschrieben: {
        vorauszahlung_betriebskosten_cent: { geaendert_ab: '2019-01-01' },
      },
    });
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    const mvId = ergebnis.mietverhaeltnis_id;

    expect((await reihe('kaltmiete_zeitraum', mvId, 'betrag_cent')).map((s) => [s.ab, s.betrag, s.herkunft]))
      .toEqual([['2013-03-01', 34_000, 'lesefehler']]);
    expect((await reihe('vorauszahlung_zeitraum', mvId, 'betriebskosten_cent')).map((s) => [s.ab, s.bis, s.betrag, s.herkunft, s.fruehestens]))
      .toEqual([['2013-03-01', '2018-12-31', 5_000, 'vertrag', null], ['2019-01-01', null, 6_000, 'hand', null]]);

    const anpassung = await alsA.client.from('mietanpassung').select('beleg_id, gilt_ab, anlass, zustimmung')
      .eq('mietverhaeltnis_id', mvId);
    expect(anpassung.data).toEqual([{ beleg_id: null, gilt_ab: '2019-01-01', anlass: 'vorauszahlungsanpassung', zustimmung: 'nicht_noetig' }]);
    expect(ergebnis.von_hand.map((h) => [h.gilt_ab, h.gilt_ab_fruehestens, h.felder])).toEqual([
      ['2019-01-01', null, ['vorauszahlung_betriebskosten_cent']],
    ]);

    // Die Antwort traegt die Herkunft an jeder Stufe.
    const stufen = ergebnis.objekt.einheiten.flatMap((e) => e.mietverhaeltnisse).find((m) => m.id === mvId)!;
    expect(stufen.kaltmieten?.[0].herkunft).toEqual({ art: 'lesefehler', datum: null });
    expect(stufen.vorauszahlungen.map((v) => v.herkunft?.art)).toEqual(['vertrag', 'hand']);
  });

  it('"weiss ich nicht": die Abrechnung fragt, und die Antwort setzt den Stichtag', async () => {
    const mieter = { vorname: 'Wanda', nachname: 'Weissnicht' };
    const vertragId = await vertragMitLesung('Weissnichtweg', mieter);
    const ergebnis = await uebernimmVertrag(alsA, vertragId, {
      ...ueberschrieben('Weissnichtweg', mieter),
      ueberschrieben: {
        kaltmiete_cent: { art: 'lesefehler' },
        vorauszahlung_betriebskosten_cent: { art: 'erhoeht', gilt_ab: null },
      },
    });
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    const mvId = ergebnis.mietverhaeltnis_id;
    const vorher = await reihe('vorauszahlung_zeitraum', mvId, 'betriebskosten_cent');
    expect(vorher.map((s) => [s.ab, s.fruehestens, s.betrag])).toEqual([
      ['2013-03-01', null, 5_000], [heute(), '2013-03-02', 6_000],
    ]);

    const gerechnet = await ladeUndRechne(alsA, ergebnis.objekt.id, 2025);
    expect(gerechnet.ok).toBe(false);
    const frage = !gerechnet.ok
      ? gerechnet.gruende.find((g) => g.art === 'vorauszahlung_stichtag_offen')
      : undefined;
    expect(frage).toMatchObject({ mietverhaeltnis: mvId, stufe: vorher[1].id, von: '2025-01-01', bis: '2025-12-31' });

    const beantwortet = await beantworteStichtag(alsA, ergebnis.objekt.id, 2025, { stufe_id: vorher[1].id, antwort: 'ab', ab: '2025-07-01' });
    if (!beantwortet.ok) throw new Error(beantwortet.meldung);
    expect((await reihe('vorauszahlung_zeitraum', mvId, 'betriebskosten_cent')).map((s) => [s.ab, s.bis, s.fruehestens]))
      .toEqual([['2013-03-01', '2025-06-30', null], ['2025-07-01', null, null]]);
    const anpassung = await alsA.client.from('mietanpassung').select('gilt_ab').eq('mietverhaeltnis_id', mvId);
    expect(anpassung.data).toEqual([{ gilt_ab: '2025-07-01' }]);

    const wieder = await ladeUndRechne(alsA, ergebnis.objekt.id, 2025);
    expect(!wieder.ok && wieder.gruende.some((g) => g.art === 'vorauszahlung_stichtag_offen')).toBe(false);
  });

  it('zwei unbekannte: die Antwort zur Vorauszahlung laesst die Kaltmiete stehen', async () => {
    const mieter = { vorname: 'Zora', nachname: 'Zweifach' };
    const vertragId = await vertragMitLesung('Zweifachweg', mieter);
    const ergebnis = await uebernimmVertrag(alsA, vertragId, {
      ...ueberschrieben('Zweifachweg', mieter),
      ueberschrieben: {
        kaltmiete_cent: { art: 'erhoeht', gilt_ab: null },
        vorauszahlung_betriebskosten_cent: { art: 'erhoeht', gilt_ab: null },
      },
    });
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    const mvId = ergebnis.mietverhaeltnis_id;
    expect(ergebnis.von_hand).toHaveLength(1);
    const vz = await reihe('vorauszahlung_zeitraum', mvId, 'betriebskosten_cent');

    // 2025: noch die fruehere. Die Spanne rueckt, die Stufe bleibt.
    const frueher = await beantworteStichtag(alsA, ergebnis.objekt.id, 2025, { stufe_id: vz[1].id, antwort: 'frueher' });
    if (!frueher.ok) throw new Error(frueher.meldung);
    expect([frueher.gueltig_ab, frueher.gueltig_ab_fruehestens]).toEqual([heute(), '2026-01-01']);

    // 2026: ab dem 1. Maerz. Die Anpassung wird geteilt.
    const ab = await beantworteStichtag(alsA, ergebnis.objekt.id, 2026, { stufe_id: vz[1].id, antwort: 'ab', ab: '2026-03-01' });
    if (!ab.ok) throw new Error(ab.meldung);
    const anpassungen = await alsA.client.from('mietanpassung')
      .select('gilt_ab, anlass, kaltmiete_neu_cent, vorauszahlung_betriebskosten_neu_cent')
      .eq('mietverhaeltnis_id', mvId).order('gilt_ab');
    expect(anpassungen.data!.map((a) => [a.gilt_ab, a.anlass, a.kaltmiete_neu_cent === null ? null : Number(a.kaltmiete_neu_cent),
      a.vorauszahlung_betriebskosten_neu_cent === null ? null : Number(a.vorauszahlung_betriebskosten_neu_cent)]))
      .toEqual([['2026-03-01', 'vorauszahlungsanpassung', null, 6_000], [heute(), 'mieterhoehung', 34_000, null]]);
    // Die Kaltmiete behaelt ihren unbekannten Stichtag.
    expect((await reihe('kaltmiete_zeitraum', mvId, 'betrag_cent')).map((s) => [s.ab, s.fruehestens, s.betrag]))
      .toEqual([['2013-03-01', null, 30_000], [heute(), '2013-03-02', 34_000]]);
  });
});


// --- Ohne Pruefbildschirm uebernommen (ADR 0206, ADR 0329) ---------------------
//
// Derselbe Weg gegen eine Datenbank: der Server nimmt eine klar gelesene
// Uebernahme ohne Blick an und setzt seit ADR 0329 den Haken gleich mit. Der
// Vermerk der automatischen Uebernahme steht daneben, der Abgleich bleibt bei
// `angesehen` falsch, eine zweite Uebernahme ist gesperrt, und die Abrechnung
// haelt nicht an. Ein Vertrag aus der Zeit davor (Haken falsch, Vermerk
// gesetzt) bleibt ungeprueft, haelt die Abrechnung an, und die Bestaetigung
// hebt das auf, ohne dass ein zweites Mietverhaeltnis entsteht.

const KLAR = { gesucht: true, gefunden: true, treffer: 1, von: 0, bis: 8, minimum: 0.97, mittel: 0.98, woerter: 2 };

/**
 * Ein gelesener Vertrag, dessen Pflichtfelder klar sind, wenn Haus und Wohnung schon dastehen.
 *
 * Mit Anschrift und Lage: ohne Blick darf die Uebernahme nur an das Objekt und
 * die Einheit, die der Server selbst vorschlaegt (Durchsicht von #509), und
 * der Vorschlag entsteht aus diesen beiden. `strasse` ist die aus
 * `leereWohnung`, die Lage "UG" deren leere Einheit.
 */
async function klarGelesenerVertrag(
  strasse: string, mieter: { vorname: string; nachname: string }, mieterSicherheit = 0.97,
  lage = 'UG', mietbeginn = '2013-03-01',
): Promise<string> {
  const belegId = await gelesenerVertrag();
  const lesung = await dienst!.from('beleg_extraktion').insert({
    benutzer_id: konto.id, beleg_id: belegId, herkunft: 'modell', konfidenz: 1,
    vorschlag: {
      form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [],
      mietbeginn, mietende: null, wohnflaecheHundertstel: null,
      kaltmieteCent: 30_000, kaltmieteRechnerischCent: null,
      vorauszahlungBetriebskostenCent: 5_000, vorauszahlungHeizkostenCent: null,
      kautionCent: null, mieter: 1, hatUmlagevereinbarung: false, befunde: [], konfidenz: 1,
    },
    verankerung: { mietbeginn: KLAR, 'mieter.1': { ...KLAR, minimum: mieterSicherheit } },
    gelesen: {
      dokumentart: 'mietvertrag', einheit_lage: lage, mieter: [mieter],
      objekt_strasse: strasse, objekt_hausnummer: '1', objekt_plz: '70619', objekt_ort: 'Stuttgart',
    },
  }).select('id').single();
  if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);
  return belegId;
}

/** Die Uebernahme in eine vorhandene Wohnung ohne Mietverhaeltnis, so wie gelesen. */
async function leereWohnung(strasse: string): Promise<{ objektId: string; einheitId: string }> {
  const haus = await hausMitMieter(strasse, '2019-01-01');
  const wohnung = await alsA.client.from('einheit').insert({
    benutzer_id: konto.id, objekt_id: haus.objektId, bezeichnung: 'UG', nutzungsart: 'wohnen',
    wird_vermietet: true, hat_feuerstaette: false,
  }).select('id').single();
  if (wohnung.error) throw new Error(`Wohnung: ${wohnung.error.message}`);
  return { objektId: haus.objektId, einheitId: wohnung.data.id as string };
}

/**
 * Den Haken an einem ohne Blick uebernommenen Vertrag wieder wegnehmen: so
 * steht ein Vertrag da, der vor ADR 0329 uebernommen und nie bestaetigt wurde.
 * Der Bestand wird nicht nachgezogen (ADR 0329, Punkt 3).
 */
async function wieVorDem0910(belegId: string): Promise<void> {
  const zurueck = await dienst!.from('beleg').update({ vom_nutzer_geprueft: false }).eq('id', belegId);
  if (zurueck.error) throw new Error(`Haken zuruecksetzen: ${zurueck.error.message}`);
}

describe.runIf(laufen)('Ohne Pruefbildschirm uebernommen (ADR 0206, ADR 0329)', () => {
  const MIETER = { vorname: 'Klara', nachname: 'Ohneblick' };

  it('legt geprueft an, mit Vermerk und Abgleich ohne Blick, sperrt die Wiederholung, und die Abrechnung haelt nicht an', async () => {
    const wohnung = await leereWohnung('Klarweg');
    const belegId = await klarGelesenerVertrag('Klarweg', MIETER);
    const eingabe: Uebernahmeeingabe = {
      objekt_id: wohnung.objektId, einheit_id: wohnung.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: MIETER, kaltmiete_cent: 30_000 }),
      angesehen: false,
    };

    const ergebnis = await uebernimmVertrag(alsA, belegId, eingabe);
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    expect(ergebnis.angesehen).toBe(false);

    // ADR 0329, Punkt 1 und 2: der Haken, und daneben der Vermerk.
    const beleg = await alsA.client.from('beleg')
      .select('vom_nutzer_geprueft, automatisch_uebernommen_am, objekt_id').eq('id', belegId).single();
    expect(beleg.data!.vom_nutzer_geprueft).toBe(true);
    expect(beleg.data!.automatisch_uebernommen_am).not.toBeNull();
    expect(beleg.data!.objekt_id).toBe(wohnung.objektId);

    // Jede Zeile des Abgleichs sagt, dass niemand hingesehen hat, und eine
    // zweite mit Blick gibt es nicht.
    const abgleich = await alsA.client.from('feldabgleich').select('feld, angesehen').eq('beleg_id', belegId);
    expect(abgleich.data!.length).toBeGreaterThan(0);
    expect(abgleich.data!.every((z) => z.angesehen === false)).toBe(true);

    // ADR 0206, Punkt 5: kein zweites Mal, auch nicht mit Blick.
    const nochmal = await uebernimmVertrag(alsA, belegId, { ...eingabe, angesehen: true });
    expect(nochmal.ok ? 'ok' : nochmal.code).toBe('bereits_bestaetigt');

    // Die Abrechnung haelt an diesem Vertrag nicht an.
    const gerechnet = await ladeUndRechne(alsA, wohnung.objektId, 2026);
    expect(!gerechnet.ok && gerechnet.gruende.some((g) => g.art === 'mietverhaeltnis_ungeprueft')).toBe(false);

    // Zu bestaetigen gibt es nichts mehr.
    const bestaetigt = await bestaetigeUebernahme(alsA, belegId, true);
    expect(bestaetigt.ok ? 'ok' : bestaetigt.code).toBe('bereits_bestaetigt');
    const mvs = await alsA.client.from('mietverhaeltnis').select('id').eq('beleg_id', belegId);
    expect(mvs.data).toEqual([{ id: ergebnis.mietverhaeltnis_id }]);
  });

  it('ein Vertrag aus der Zeit davor bleibt ungeprueft, haelt die Abrechnung an, und die Bestaetigung hebt beides auf', async () => {
    const wohnung = await leereWohnung('Altbestandweg');
    const belegId = await klarGelesenerVertrag('Altbestandweg', MIETER);
    const eingabe: Uebernahmeeingabe = {
      objekt_id: wohnung.objektId, einheit_id: wohnung.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: MIETER, kaltmiete_cent: 30_000 }),
      angesehen: false,
    };
    const ergebnis = await uebernimmVertrag(alsA, belegId, eingabe);
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    await wieVorDem0910(belegId);

    // ADR 0206, Punkt 5: auch der ungepruefte Zustand sperrt die Wiederholung.
    const nochmal = await uebernimmVertrag(alsA, belegId, { ...eingabe, angesehen: true });
    expect(nochmal.ok ? 'ok' : nochmal.code).toBe('bereits_bestaetigt');

    // ADR 0206, Punkt 7: die Abrechnung haelt an und nennt das Mietverhaeltnis.
    const gerechnet = await ladeUndRechne(alsA, wohnung.objektId, 2026);
    expect(gerechnet.ok).toBe(false);
    if (!gerechnet.ok) {
      expect(gerechnet.gruende).toContainEqual({
        art: 'mietverhaeltnis_ungeprueft', mietverhaeltnis: ergebnis.mietverhaeltnis_id, beleg: belegId,
      });
    }

    // ADR 0206, Punkt 6: ohne ausdrueckliche Bestaetigung nichts, mit ihr der Haken.
    const ohne = await bestaetigeUebernahme(alsA, belegId, false);
    expect(ohne.ok ? 'ok' : ohne.code).toBe('rumpf_ungueltig');
    const bestaetigt = await bestaetigeUebernahme(alsA, belegId, true);
    if (!bestaetigt.ok) throw new Error(`Nicht bestaetigt: ${bestaetigt.meldung}`);
    expect(bestaetigt).toMatchObject({ dokumentart: 'mietvertrag', mietverhaeltnis_id: ergebnis.mietverhaeltnis_id });

    const danach = await alsA.client.from('beleg').select('vom_nutzer_geprueft').eq('id', belegId).single();
    expect(danach.data!.vom_nutzer_geprueft).toBe(true);
    const zweiter = await alsA.client.from('feldabgleich').select('feld, eingegeben, ausgang')
      .eq('beleg_id', belegId).eq('angesehen', true);
    expect(zweiter.data!.find((z) => z.feld === 'beginn')).toMatchObject({ eingegeben: '2013-03-01', ausgang: 'bestaetigt' });

    // Kein zweites Mietverhaeltnis, und die Sperre ist weg.
    const mvs = await alsA.client.from('mietverhaeltnis').select('id').eq('beleg_id', belegId);
    expect(mvs.data).toEqual([{ id: ergebnis.mietverhaeltnis_id }]);
    const wieder = await ladeUndRechne(alsA, wohnung.objektId, 2026);
    expect(!wieder.ok && wieder.gruende.some((g) => g.art === 'mietverhaeltnis_ungeprueft')).toBe(false);

    const zweimal = await bestaetigeUebernahme(alsA, belegId, true);
    expect(zweimal.ok ? 'ok' : zweimal.code).toBe('bereits_bestaetigt');
  });

  it('lehnt ab, was nicht klar gelesen ist, und legt dann nichts an', async () => {
    const wohnung = await leereWohnung('Unklarweg');
    const belegId = await klarGelesenerVertrag('Unklarweg', MIETER, 0.5);

    const ergebnis = await uebernimmVertrag(alsA, belegId, {
      objekt_id: wohnung.objektId, einheit_id: wohnung.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: MIETER, kaltmiete_cent: 30_000 }),
      angesehen: false,
    });
    expect(ergebnis.ok ? 'ok' : ergebnis.code).toBe('nicht_klar_gelesen');
    if (!ergebnis.ok && 'unklar' in ergebnis) expect(ergebnis.unklar).toEqual(['mieter_vorname', 'mieter_nachname']);

    const beleg = await alsA.client.from('beleg')
      .select('vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', belegId).single();
    expect(beleg.data).toEqual({ vom_nutzer_geprueft: false, automatisch_uebernommen_am: null });
    const mvs = await alsA.client.from('mietverhaeltnis').select('id').eq('beleg_id', belegId);
    expect(mvs.data).toEqual([]);
  });

  /* Zuletzt, weil er die Einrichtung dieses Kontos abschliesst. */
  it('der Abschluss bestaetigt jeden Vertrag aus der Zeit davor, der noch ungeprueft ist', async () => {
    const wohnung = await leereWohnung('Abschlussweg');
    const belegId = await klarGelesenerVertrag('Abschlussweg', MIETER);
    const ergebnis = await uebernimmVertrag(alsA, belegId, {
      objekt_id: wohnung.objektId, einheit_id: wohnung.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: MIETER, kaltmiete_cent: 30_000 }),
      angesehen: false,
    });
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    await wieVorDem0910(belegId);

    const abgeschlossen = await schliesseAbUndBestaetige(alsA, true);
    if (!abgeschlossen.ok) throw new Error(`Nicht abgeschlossen: ${abgeschlossen.meldung}`);
    expect(abgeschlossen.bestaetigte_vertraege).toContain(belegId);
    const beleg = await alsA.client.from('beleg').select('vom_nutzer_geprueft').eq('id', belegId).single();
    expect(beleg.data!.vom_nutzer_geprueft).toBe(true);
  });
});


// --- Schreiben ohne Wirkung und ohne Mietverhaeltnis, ADR 0227 ---------------------
//
// Gegen eine echte Datenbank: die Einstufung ist berechnet, das "Fertig"
// schreibt nichts -- kein Objekt, keinen Haken, keine Stufe (Durchsicht vom
// 2026-09-30) --; ein Schreiben ohne Mietverhaeltnis laesst sich an einem von
// Hand gewaehlten Mietverhaeltnis anwenden oder ohne Mietverhaeltnis
// archivieren, und erst dann traegt es sein Objekt. Alles im Archiv laesst
// sich zurueckholen, und die Software ordnet es danach nie wieder ein; ein
// zurueckgeholter Vertrag geht nie ohne Pruefbildschirm durch (Punkt 10).
// Steht am Ende der Datei: das "Fertig" stuft jedes ungepruefte Schreiben des
// Kontos ein, auch die der Faelle davor.

/** Der Text der Seite, wie ihn das Lesen ablegt: ohne ihn bleibt ein Schreiben aus dem Archiv. */
async function mitSeitentext(belegId: string, text: string): Promise<void> {
  const gesetzt = await dienst!.from('beleg_extraktion')
    .update({ rohantwort: { pages: [{ index: 0, markdown: text }] } }).eq('beleg_id', belegId);
  if (gesetzt.error) throw new Error(`Seitentext: ${gesetzt.error.message}`);
}

describe.runIf(laufen)('Schreiben ohne Wirkung und ohne Mietverhaeltnis (ADR 0227)', () => {
  it('stuft ein, schreibt beim Fertig nichts, nimmt die Wahl von Hand und archiviert', async () => {
    const strasse = 'Archivweg';
    const mieter = { vorname: 'Wilma', nachname: 'Beispielmieterin' };
    const vertragId = await vertragMitLesung(strasse, mieter);
    const haus = await uebernimmVertrag(alsA, vertragId, neuesHaus({
      objekt: objekt({ bezeichnung: 'Archivweg 7', strasse, hausnummer: '7' }),
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000 }),
    }));
    if (!haus.ok) throw new Error(`Haus: ${'meldung' in haus ? haus.meldung : 'Maengel'}`);

    const aufgabe = await schreibenMitLesung(strasse, mieter, {
      schreiben_datum: '2026-03-02', gilt_ab: '2026-06-01', kaltmiete_neu: '360,00',
    });
    const vormieterin = await schreibenMitLesung(strasse, { vorname: 'Hanna', nachname: 'Vorherig' }, {
      schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '320,00',
    });
    const zweite = await schreibenMitLesung(strasse, { vorname: 'Hilde', nachname: 'Frueherig' }, {
      schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete_neu: '280,00',
    });
    const fremd = await schreibenMitLesung('Nirgendwoweg', { vorname: 'Otto', nachname: 'Fremdling' }, {
      schreiben_datum: '2026-03-02', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00',
    });
    for (const id of [aufgabe, vormieterin, zweite, fremd]) await mitSeitentext(id, 'Sehr geehrte Damen und Herren, ...');

    const eingestuft = await ladeEinstufungen(alsA);
    if (!eingestuft.ok) throw new Error(`Einstufung: ${eingestuft.meldung}`);
    const je = (id: string) => eingestuft.einstufungen.find((e) => e.beleg_id === id);
    expect(je(aufgabe)).toMatchObject({
      archiv: false, grund: 'aendert_miete', objekt_id: haus.objekt.id, mietverhaeltnis_id: haus.mietverhaeltnis_id,
    });
    expect(je(vormieterin)).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis', objekt_id: haus.objekt.id });
    // Eine Anschrift, die nach ADR 0228 zu keinem Objekt gehoert: im Archiv,
    // ohne Objekt und ohne Zuordnung (ADR 0227, Punkte 2 und 7).
    expect(je(fremd)).toMatchObject({
      archiv: true, grund: 'fremde_anschrift', eingeordnet_von: 'software', objekt_id: null,
      dokumentgruppe: 'mietschreiben', empfaenger: ['Otto Fremdling'], datum: '2026-03-02',
      anschrift: { strasse: 'Nirgendwoweg', hausnummer: '7', plz: '70619', ort: 'Stuttgart' },
    });
    expect(je(fremd)).not.toHaveProperty('mietverhaeltnis_id');

    const fertig = await ordneSchreibenEin(alsA);
    if (!fertig.ok) throw new Error(`Fertig: ${fertig.meldung}`);
    expect(fertig.eingeordnet.map((e) => e.beleg_id)).toContain(fremd);
    expect(fertig.offen.map((e) => e.beleg_id)).toEqual(expect.arrayContaining([aufgabe, vormieterin, zweite]));
    expect(fertig.offen.find((e) => e.beleg_id === vormieterin)).toMatchObject({ objekt_id: haus.objekt.id });
    const nachFertig = await alsA.client.from('beleg').select('id, objekt_id, vom_nutzer_geprueft')
      .in('id', [aufgabe, vormieterin, zweite, fremd]);
    expect(nachFertig.data).toHaveLength(4);
    for (const z of nachFertig.data ?? []) expect(z).toMatchObject({ objekt_id: null, vom_nutzer_geprueft: false });

    // Von Hand: zur Vormieterin wurde kein Mietverhaeltnis gefunden, der
    // Vermieter waehlt das der Mieterin im selben Objekt.
    const vorschlag = await anpassungsvorschlag(alsA, vormieterin);
    if (!vorschlag.ok) throw new Error(`Vorschlag: ${vorschlag.meldung}`);
    expect(vorschlag.kandidaten).toEqual([]);
    expect(vorschlag.von_hand?.objekt_id).toBe(haus.objekt.id);
    expect(vorschlag.von_hand?.mietverhaeltnisse.map((m) => m.mietverhaeltnis_id)).toContain(haus.mietverhaeltnis_id);
    // Seit #741: woran es scheitert, je Merkmal mit beiden Werten.
    expect(vorschlag.ohne_kandidat?.objekt_id).toBe(haus.objekt.id);
    expect(vorschlag.ohne_kandidat?.objekt_satz).toBeNull();
    expect(vorschlag.ohne_kandidat?.gelesen.empfaenger).toEqual(['Hanna Vorherig']);
    expect(vorschlag.ohne_kandidat?.mietverhaeltnis).toMatchObject({ antwort: 'nicht_sicher', kandidat: haus.mietverhaeltnis_id });
    expect(vorschlag.ohne_kandidat?.mietverhaeltnis.abweichungen).toContainEqual(
      { feld: 'empfaenger', gelesen: 'Hanna Vorherig', bestand: 'Wilma Beispielmieterin' },
    );
    const mitVorschlag = await anpassungsvorschlag(alsA, aufgabe);
    if (!mitVorschlag.ok) throw new Error(`Vorschlag: ${mitVorschlag.meldung}`);
    expect(mitVorschlag.von_hand).toBeNull();
    expect(mitVorschlag.ohne_kandidat).toBeNull();

    const ohneKennzeichen = await wendeAnpassungAn(alsA, vormieterin, haus.mietverhaeltnis_id);
    expect(ohneKennzeichen.ok ? 'ok' : ohneKennzeichen.code).toBe('rumpf_ungueltig');
    const vonHand = await wendeAnpassungAn(alsA, vormieterin, haus.mietverhaeltnis_id, { von_hand: true });
    if (!vonHand.ok) throw new Error(`Von Hand: ${vonHand.meldung}`);
    expect(vonHand).toMatchObject({ von_hand: true, objekt_id: haus.objekt.id, mietverhaeltnis_id: haus.mietverhaeltnis_id });
    expect(vonHand.mietanpassung_id).not.toBeNull();

    // Archivieren ohne Mietverhaeltnis: geprueft, unter dem Objekt, ohne Stufe.
    const archiviert = await wendeAnpassungAn(alsA, zweite, null, { ohne_stufe: true });
    if (!archiviert.ok) throw new Error(`Archiviert: ${archiviert.meldung}`);
    expect(archiviert).toMatchObject({ mietanpassung_id: null, mietverhaeltnis_id: null, objekt_id: haus.objekt.id, von_hand: false });
    const ohneObjekt = await wendeAnpassungAn(alsA, fremd, null, { ohne_stufe: true });
    expect(ohneObjekt.ok ? 'ok' : ohneObjekt.code).toBe('zustand_unmoeglich');
    // Seit #741 mit der gelesenen Anschrift.
    expect(ohneObjekt).toMatchObject({ kein_objekt: { anschrift: { strasse: 'Nirgendwoweg', hausnummer: '7', plz: '70619', ort: 'Stuttgart' } } });
    expect(ohneObjekt.ok ? '' : ohneObjekt.meldung).toContain('„Nirgendwoweg 7, 70619 Stuttgart“');

    const danach = await ladeEinstufungen(alsA);
    if (!danach.ok) throw new Error(`Danach: ${danach.meldung}`);
    expect(danach.einstufungen.find((e) => e.beleg_id === zweite)).toMatchObject({
      archiv: true, grund: 'von_ihnen_archiviert', eingeordnet_von: 'vermieter', objekt_id: haus.objekt.id,
    });
    expect(danach.einstufungen.find((e) => e.beleg_id === vormieterin)).toBeUndefined();

    // Zurueckholen, was die Software eingeordnet hat: nur die Spalte, und nie
    // wieder von selbst im Archiv.
    const zurueckFremd = await holeZurueck(alsA, fremd);
    if (!zurueckFremd.ok) throw new Error(`Zurueck: ${zurueckFremd.meldung}`);
    expect(zurueckFremd).toMatchObject({ fall: 'eingeordnet', hinweis: null });
    // Zurueckholen, was der Vermieter archiviert hat: der Haken geht zurueck, das Objekt bleibt.
    const zurueckZweite = await holeZurueck(alsA, zweite);
    if (!zurueckZweite.ok) throw new Error(`Zurueck: ${zurueckZweite.meldung}`);
    expect(zurueckZweite).toMatchObject({ fall: 'archiviert' });
    // Was eine Aufgabe ist, steht nicht im Archiv.
    const keine = await holeZurueck(alsA, aufgabe);
    expect(keine.ok ? 'ok' : keine.code).toBe('zustand_unmoeglich');

    const zurueck = await alsA.client.from('beleg').select('id, objekt_id, vom_nutzer_geprueft, zurueckgeholt_am')
      .in('id', [fremd, zweite, aufgabe]);
    const zeile = (id: string) => (zurueck.data ?? []).find((z) => z.id === id);
    expect(zeile(fremd)).toMatchObject({ objekt_id: null, vom_nutzer_geprueft: false });
    expect(zeile(fremd)?.zurueckgeholt_am).not.toBeNull();
    expect(zeile(zweite)).toMatchObject({ objekt_id: haus.objekt.id, vom_nutzer_geprueft: false });
    expect(zeile(zweite)?.zurueckgeholt_am).not.toBeNull();
    expect(zeile(aufgabe)?.zurueckgeholt_am).toBeNull();

    const nachZurueck = await ladeEinstufungen(alsA);
    if (!nachZurueck.ok) throw new Error(`Nach dem Zurueckholen: ${nachZurueck.meldung}`);
    expect(nachZurueck.einstufungen.find((e) => e.beleg_id === fremd)).toMatchObject({ archiv: false, grund: 'zurueckgeholt' });
    expect(nachZurueck.einstufungen.find((e) => e.beleg_id === zweite)).toMatchObject({ archiv: false });
    // Und wieder archivieren geht: das ist seine Handlung.
    const wieder = await wendeAnpassungAn(alsA, zweite, null, { ohne_stufe: true });
    expect(wieder.ok).toBe(true);

    const anpassungen = await alsA.client.from('mietanpassung').select('beleg_id').in('beleg_id', [aufgabe, zweite, fremd]);
    expect(anpassungen.data).toEqual([]);
  });

  it('holt einen frueheren Vertrag zurueck, und er geht danach nur ueber den Pruefbildschirm', async () => {
    const MIETER = { vorname: 'Rita', nachname: 'Zurueckgeholt' };
    const wohnung = await leereWohnung('Rueckweg');
    const belegId = await klarGelesenerVertrag('Rueckweg', MIETER);
    const abgelegt = await legeAlsFruehererVertragAb(alsA, belegId, { auszug: VOR_STICHTAG });
    if (!abgelegt.ok) throw new Error(`Nicht abgelegt: ${abgelegt.meldung}`);

    const vorher = await ladeEinstufungen(alsA);
    if (!vorher.ok) throw new Error(`Einstufung: ${vorher.meldung}`);
    expect(vorher.einstufungen.find((e) => e.beleg_id === belegId)).toMatchObject({
      archiv: true, grund: 'von_ihnen_als_frueherer_vertrag', eingeordnet_von: 'vermieter', dokumentgruppe: 'mietvertrag',
      empfaenger: ['Rita Zurueckgeholt'], datum: '2013-03-01',
    });

    const zurueck = await holeZurueck(alsA, belegId);
    if (!zurueck.ok) throw new Error(`Zurueck: ${zurueck.meldung}`);
    expect(zurueck).toMatchObject({ beleg_id: belegId, fall: 'frueherer_vertrag', hinweis: AUSZUG_WIEDER_ANGEBEN });
    const beleg = await alsA.client.from('beleg').select('frueherer_vertrag, vom_nutzer_geprueft, zurueckgeholt_am')
      .eq('id', belegId).single();
    expect(beleg.data).toMatchObject({ frueherer_vertrag: false, vom_nutzer_geprueft: false });
    expect(beleg.data?.zurueckgeholt_am).not.toBeNull();
    const nachher = await ladeEinstufungen(alsA);
    if (!nachher.ok) throw new Error(`Einstufung: ${nachher.meldung}`);
    expect(nachher.einstufungen.find((e) => e.beleg_id === belegId)).toBeUndefined();

    const vorschlag = await vertragsvorschlag(alsA, belegId);
    if (!vorschlag.ok) throw new Error(`Vorschlag: ${vorschlag.meldung}`);
    expect(vorschlag.zurueckgeholt).toBe(true);

    // Ohne Blick nie, auch wenn der Vertrag klar gelesen ist.
    const eingabe: Uebernahmeeingabe = {
      objekt_id: wohnung.objektId, einheit_id: wohnung.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: MIETER, kaltmiete_cent: 30_000 }),
      angesehen: false,
    };
    const ohneBlick = await uebernimmVertrag(alsA, belegId, eingabe);
    expect(ohneBlick.ok ? 'ok' : ohneBlick.code).toBe('nicht_klar_gelesen');
    const mvs = await alsA.client.from('mietverhaeltnis').select('id').eq('beleg_id', belegId);
    expect(mvs.data).toEqual([]);
    // Mit dem Pruefbildschirm geht es.
    const mitBlick = await uebernimmVertrag(alsA, belegId, { ...eingabe, angesehen: true });
    if (!mitBlick.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(mitBlick)}`);
  });
});

// ADR 0351 (#912, Frage 29): Trifft die Lage auf eine Wohnung mit einem anderen
// Vertrag, fragt die Kurzabfrage nach derselben Wohnung. Ein Ja traegt die
// Zusammenlegung ohne Pruefseite, wenn der bisherige Mieter nur ein vorlaeufiges
// Ende bekommt.
describe.runIf(laufen)('Die Frage nach derselben Wohnung (ADR 0351)', () => {
  it('Ja: der neuere Vertrag geht ohne Blick hinein, der bisherige Mieter endet vorlaeufig am Tag davor', async () => {
    const haus = await hausMitMieter('Wohnungsfrageweg', '2019-01-01');
    const mieter = { vorname: 'Erika', nachname: 'Neu' };
    const belegId = await klarGelesenerVertrag('Wohnungsfrageweg', mieter, 0.97, 'Wohnung 3', '2025-03-01');
    const eingabe: Uebernahmeeingabe = {
      objekt_id: haus.objektId, einheit_id: haus.einheitId,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2025-03-01', hauptmieter: mieter, kaltmiete_cent: 30_000 }),
      angesehen: false,
    };

    // Ohne Antwort haelt die Frage die Uebernahme an.
    const ohne = await uebernimmVertrag(alsA, belegId, eingabe);
    expect(ohne.ok).toBe(false);

    const antwort = await dienst!.from('beleg').update({
      hinweis_antworten: { [`rueckfrage_wohnung|Wohnung 3|${haus.einheitId}`]: { antwort: 'ja', am: '2026-10-14T10:00:00Z' } },
    }).eq('id', belegId);
    if (antwort.error) throw new Error(`Antwort: ${antwort.error.message}`);

    const ergebnis = await uebernimmVertrag(alsA, belegId, eingabe);
    if (!ergebnis.ok) throw new Error(`Nicht uebernommen: ${JSON.stringify(ergebnis)}`);
    expect(ergebnis.angesehen).toBe(false);
    const vorher = await alsA.client.from('mietverhaeltnis').select('ende, ende_vorlaeufig').eq('id', haus.mvId).single();
    expect(vorher.data).toEqual({ ende: '2025-02-28', ende_vorlaeufig: true });
  });
});

// ADR 0389, Punkt 9 (#945): ein Vertrag, dessen Vermieter der Vermieter als
// „jemand anderes“ beantwortet hat, steht im Archiv, fragt nichts mehr und
// wird nie zum Mietverhaeltnis. Die Antwort gilt fuer den Namen, nicht fuer
// das Dokument; ein entfernter Eintrag gibt den Vertrag wieder frei.
describe.runIf(laufen)('Ein Vertrag eines anderen Vermieters (ADR 0389, Punkt 9)', () => {
  it('geht nach der Antwort „jemand anderes“ ins Archiv und wird nicht uebernommen', async () => {
    const MIETER = { vorname: 'Olga', nachname: 'Fremdmieterin' };
    const wohnung = await leereWohnung('Fremdweg');
    const belegId = await klarGelesenerVertrag('Fremdweg', MIETER);
    // Der Vermieter steht in der Rohfassung (`gelesen`), wie beim Lesen; der
    // gepruefte Vertrag (`vorschlag`) traegt ihn nicht.
    const lesung = await dienst!.from('beleg_extraktion').select('id, gelesen').eq('beleg_id', belegId).single();
    if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);
    const gesetzt = await dienst!.from('beleg_extraktion')
      .update({ gelesen: { ...(lesung.data.gelesen as object), vermieter: 'Erich Fremdmann, vertreten durch Olga Fremdmieterin' } })
      .eq('id', lesung.data.id);
    if (gesetzt.error) throw new Error(`Vermieter: ${gesetzt.error.message}`);

    const vorher = await vertragsvorschlag(alsA, belegId);
    if (!vorher.ok) throw new Error(`Vorschlag: ${vorher.meldung}`);
    // Der Vertreter ist erkannt, aber die Mieterin wird nie Vermieter.
    expect(vorher.vermieter_abgleich).toMatchObject({
      ergebnis: 'unterschied', gelesen: 'Erich Fremdmann', vertreter: null, profilname: 'Uebernahme A',
      datei: 'vertrag.pdf', mieter: ['Olga Fremdmieterin'], lage: 'UG', nicht_meins: false,
    });
    const frage = vorher.befunde.find((b) => b.art === 'vertrag_anderer_vermieter');
    expect(frage?.antworten).toEqual(['bin_ich', 'vertrete_ich', 'hausverwaltung', 'frueherer_eigentuemer', 'fremd']);

    const antwort = await beantworteHinweis(alsA, belegId, { schluessel: frage!.schluessel!, antwort: 'fremd' });
    if (!antwort.ok) throw new Error(`Antwort: ${JSON.stringify(antwort)}`);
    expect(antwort.name).toMatchObject({ name: 'Erich Fremdmann', rolle: 'fremd' });

    const nachher = await vertragsvorschlag(alsA, belegId);
    if (!nachher.ok) throw new Error(`Vorschlag: ${nachher.meldung}`);
    expect(nachher.vermieter_abgleich).toMatchObject({ ergebnis: 'bekannt', rolle: 'fremd', nicht_meins: true });
    expect(nachher.befunde.find((b) => b.art === 'vertrag_anderer_vermieter')?.antwort?.antwort).toBe('fremd');
    expect(nachher.rueckfragen).toBeNull();

    const archiv = await ladeEinstufungen(alsA);
    if (!archiv.ok) throw new Error(`Einstufung: ${archiv.meldung}`);
    expect(archiv.einstufungen.find((e) => e.beleg_id === belegId)).toMatchObject({
      archiv: true, grund: 'vermieter_ist_jemand_anderes', eingeordnet_von: 'vermieter', empfaenger: ['Olga Fremdmieterin'],
    });

    const uebernahme = await uebernimmVertrag(alsA, belegId, {
      objekt_id: wohnung.objektId, einheit_id: wohnung.einheitId, angesehen: true,
      mietverhaeltnis: mietverhaeltnis({ beginn: '2013-03-01', hauptmieter: MIETER, kaltmiete_cent: 30_000 }),
    });
    expect(uebernahme.ok ? 'ok' : (uebernahme as { kennung?: string }).kennung).toBe('vermieter_ist_jemand_anderes');
    const mvs = await alsA.client.from('mietverhaeltnis').select('id').eq('beleg_id', belegId);
    expect(mvs.data).toEqual([]);

    // Nirgends zaehlt er als offen (Durchsicht von C1, Befund 4).
    const ziele = await offeneVertraege(alsA);
    if (!Array.isArray(ziele)) throw new Error(`Ziele: ${ziele.meldung}`);
    expect(ziele.map((z) => z.id)).not.toContain(belegId);
    const offen = await ladeOffeneRueckfragen(alsA);
    if (!offen.ok) throw new Error(`Rückfragen: ${offen.meldung}`);
    expect(offen.dokumente.map((d) => d.beleg_id)).not.toContain(belegId);
    const abgelegt = await legeVormieterSelbstAb(alsA);
    if (!Array.isArray(abgelegt)) throw new Error(`Ablegen: ${abgelegt.meldung}`);
    expect(abgelegt).not.toContain(belegId);
    const anderer = await klarGelesenerVertrag('Fremdweg', { vorname: 'Paul', nachname: 'Eigenmieter' });
    const koepfe = await fremdeKoepfe(alsA, [belegId, anderer]);
    if (!(koepfe instanceof Set)) throw new Error(`Köpfe: ${koepfe.meldung}`);
    expect([...koepfe]).toEqual([belegId]);

    // Zurueck nur ueber die Liste (Befund 8).
    expect(await holeZurueck(alsA, belegId)).toMatchObject({ ok: false, kennung: 'im_archiv_ueber_die_liste' });

    // Ein nur aehnlicher Name ist nicht bekannt: er fragt, mit dem Eintrag als
    // Vorbelegung, und geht nicht ins Archiv (Befund 1).
    const aehnlich = await klarGelesenerVertrag('Fremdweg', { vorname: 'Ida', nachname: 'Nachbarin' });
    const al = await dienst!.from('beleg_extraktion').select('id, gelesen').eq('beleg_id', aehnlich).single();
    if (al.error) throw new Error(`Lesung: ${al.error.message}`);
    await dienst!.from('beleg_extraktion')
      .update({ gelesen: { ...(al.data.gelesen as object), vermieter: 'Erich Fremdman' } }).eq('id', al.data.id);
    const vorschlagAehnlich = await vertragsvorschlag(alsA, aehnlich);
    if (!vorschlagAehnlich.ok) throw new Error(`Vorschlag: ${vorschlagAehnlich.meldung}`);
    expect(vorschlagAehnlich.vermieter_abgleich).toMatchObject({
      ergebnis: 'unterschied', rolle: null, nicht_meins: false,
      vorbelegung: { name_id: antwort.name!.id, name: 'Erich Fremdmann', rolle: 'fremd' },
    });
    const archivAehnlich = await ladeEinstufungen(alsA);
    if (!archivAehnlich.ok) throw new Error(`Einstufung: ${archivAehnlich.meldung}`);
    expect(archivAehnlich.einstufungen.find((e) => e.beleg_id === aehnlich)).toBeUndefined();

    // Entfernt der Vermieter den Eintrag, ist der Vertrag wieder offen.
    expect(await entferneBekanntenNamen(alsA, antwort.name!.id)).toMatchObject({ ok: true });
    const danach = await ladeEinstufungen(alsA);
    if (!danach.ok) throw new Error(`Einstufung: ${danach.meldung}`);
    expect(danach.einstufungen.find((e) => e.beleg_id === belegId)).toBeUndefined();
  });
});
