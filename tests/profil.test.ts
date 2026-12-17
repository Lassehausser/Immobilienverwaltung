// Das Profil und der Abschluss der Einrichtung, ADR 0064.
//
// Zwei Felder werden abgeleitet und nicht entgegengenommen: `anzeigename` und
// `ist_unternehmer`. Die Ableitung ist eine fachliche Aussage und keine
// Bequemlichkeit — eine Abrechnung im Namen der falschen Partei ist formal
// angreifbar —, deshalb steht sie hier mit ihren Faellen.
//
// Der Abschluss der Einrichtung ist die Nutzerhandlung aus Regel 8. Ohne
// ausdrueckliche Bestaetigung passiert nichts, und zwar auf dem Server: eine
// Zusicherung, die nur ein gesperrter Knopf im Browser traegt, ist keine.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  anzeigename, istUnternehmer, ladeEinrichtungsstand, ladeProfil, maengel,
  naechsterSchritt, profilErledigt, schliesseEinrichtungAb, speichereProfil,
} from '@/lib/server/profil';
import { schliesseStufeAb } from '@/lib/server/upload';
import { vermerkeEinrichtung } from '@/lib/server/einrichtungsvermerk';
import type { Einrichtungsbestand, ProfilEingang } from '@/lib/server/profil';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konto = { id: '', email: `profil-${kennung}@example.invalid`, passwort: `P!${kennung}xyz` };
let alsA: { client: SupabaseClient; benutzerId: string; email: string; token: string };

function privat(): ProfilEingang {
  return {
    vorname: 'Erfundene', nachname: 'Vermieterin',
    telefon: '+49 170 0000000', email_weitere: null,
    rechtsform: 'privatperson', gesellschaft: null,
    rechnungsadresse: { strasse: 'Uebungsweg', hausnummer: '7', plz: '34117', ort: 'Uebungsstadt' },
  };
}

function gesellschaft(form: ProfilEingang['gesellschaft'] extends null ? never : 'gmbh' | 'gbr' | 'weg' | 'gmbh_co_kg'): ProfilEingang {
  return {
    ...privat(),
    rechtsform: 'gesellschaft',
    gesellschaft: { name: 'Uebungs Immobilien', form, registernummer: form === 'gmbh' ? 'HRB 12345' : null },
  };
}

beforeAll(async () => {
  if (!laufen) return;
  // Eingeladen (ADR 0396): ohne die Kennzeichnung legt das Konto sein Profil nicht an.
  const { data, error } = await dienst!.auth.admin.createUser({
    email: konto.email, password: konto.passwort, email_confirm: true, app_metadata: { eingeladen: true },
  });
  if (error) throw new Error(`Nutzer: ${error.message}`);
  konto.id = data.user.id;

  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const an = await client.auth.signInWithPassword({ email: konto.email, password: konto.passwort });
  if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
  alsA = { client, benutzerId: konto.id, email: konto.email, token: an.data.session?.access_token ?? '' };
}, 30_000);

afterAll(async () => {
  if (!laufen) return;
  if (konto.id) await dienst!.auth.admin.deleteUser(konto.id);
});

describe('Der Anzeigename ist der Absender, nicht der Anmeldende', () => {
  it('nimmt bei einer Privatperson Vor- und Nachname', () => {
    expect(anzeigename(privat())).toBe('Erfundene Vermieterin');
  });

  it('nimmt bei einer Gesellschaft deren Namen', () => {
    expect(anzeigename(gesellschaft('gmbh'))).toBe('Uebungs Immobilien');
  });
});

describe('Unternehmer ist allein, wer Formkaufmann ist', () => {
  it('ist eine Privatperson nicht', () => {
    expect(istUnternehmer(privat())).toBe(false);
  });

  it('ist eine GmbH und eine GmbH & Co. KG', () => {
    expect(istUnternehmer(gesellschaft('gmbh'))).toBe(true);
    expect(istUnternehmer(gesellschaft('gmbh_co_kg'))).toBe(true);
  });

  // Die Vermietung von Wohnraum ist nach § 4 Nr. 12a UStG umsatzsteuerfrei.
  // Eine wohnwirtschaftlich vermietende GbR ist deshalb kein Unternehmer im
  // umsatzsteuerlichen Sinn, und eine WEG erst recht nicht. Anwaltlich
  // ungeprueft, wie alle Paragraphenverweise im Projekt.
  it('ist eine GbR und eine WEG nicht', () => {
    expect(istUnternehmer(gesellschaft('gbr'))).toBe(false);
    expect(istUnternehmer(gesellschaft('weg'))).toBe(false);
  });
});

describe('Maengel werden alle auf einmal gemeldet', () => {
  it('nennt jede fehlende Pflichtangabe', () => {
    const gefunden = maengel({ ...privat(), vorname: '', nachname: '' });
    expect(gefunden.length).toBeGreaterThan(1);
    expect(gefunden.join(' ')).toContain('Vorname');
    expect(gefunden.join(' ')).toContain('Nachname');
  });

  it('verlangt bei einer Gesellschaft Name und Form', () => {
    const ohne = { ...privat(), rechtsform: 'gesellschaft' as const, gesellschaft: null };
    expect(maengel(ohne).join(' ')).toContain('Gesellschaft');
  });

  it('weist Gesellschaftsangaben bei einer Privatperson ab', () => {
    const falsch = { ...gesellschaft('gmbh'), rechtsform: 'privatperson' as const };
    expect(maengel(falsch).join(' ')).toContain('Privatperson');
  });

  it('verlangt die vollstaendige Anschrift', () => {
    const ohne = { ...privat(), rechnungsadresse: { strasse: '', hausnummer: '', plz: '', ort: '' } };
    expect(maengel(ohne).length).toBe(4);
  });

  it('laesst ein vollstaendiges Profil durch', () => {
    expect(maengel(privat())).toEqual([]);
    expect(maengel(gesellschaft('gmbh'))).toEqual([]);
  });
});

/* Ein Bestand mit gesetztem Profil als Ausgangspunkt — die meisten Faelle
   liegen dahinter, und jeder Test nennt nur, was ihn ausmacht. */
function bestand(teil: Partial<Einrichtungsbestand> = {}): Einrichtungsbestand {
  return {
    abgeschlossen: false,
    profil: true,
    objekt: false,
    mietverhaeltnis: false,
    belege: false,
    stufen: [],
    /* Nichts liegt ungeprueft herum, und es gibt kein uebernommenes Blatt —
       `null` und nicht `false`: unbekannt ist nicht unbestaetigt. → ADR 0143 */
    mietvertragUngeprueft: false,
    abrechnungUngeprueft: false,
    praxisBestaetigt: null,
    ...teil,
  };
}

/* Issue #1325: Profil erst mit den Pflichtangaben erledigt, und die
   Abrechnung erst, wenn alle Vertraege gelesen oder endgueltig gescheitert
   sind. */
describe('Pflichtangaben und Lesen der Vertraege (#1325)', () => {
  const zeile = (teil: Record<string, unknown> = {}) => ({
    id: 'u1', anzeigename: 'Lasse', vorname: 'Lasse', nachname: 'Muster', rechtsform: 'privatperson',
    rechnung_strasse: 'Musterstraße', rechnung_hausnummer: '1', rechnung_plz: '76133', rechnung_ort: 'Karlsruhe',
    ...teil,
  });

  it('eine Zeile nur mit anzeigename, wie das Skript sie anlegt, ist kein erledigtes Profil (V2)', () => {
    expect(profilErledigt({ id: 'u1', anzeigename: 'Lasse' })).toBe(false);
    expect(profilErledigt(null)).toBe(false);
  });

  it('mit Vorname, Nachname, Rechtsform und Rechnungsadresse ist es erledigt', () => {
    expect(profilErledigt(zeile())).toBe(true);
    expect(profilErledigt(zeile({ rechnung_ort: '' }))).toBe(false);
  });

  it('solange Vertraege gelesen werden, fuehrt die Weiche nicht zur Abrechnung (TF15)', () => {
    const imUpload = { belege: true, stufen: ['mietvertrag'] as const, objekt: true };
    expect(naechsterSchritt(bestand({ ...imUpload, mietvertragWirdGelesen: true }))).toBe('upload/mietvertraege/pruefen');
    expect(naechsterSchritt(bestand({ ...imUpload, mietvertragWirdGelesen: false }))).toBe('upload/abrechnung');
  });
});

describe('Der naechste Schritt der Einrichtung', () => {
  /* Der Fall, der ADR 0112 ausgeloest hat. Vorher schickte die Startseite
     jeden, der nicht fertig war, auf "Konto erstellen" — auch den, der sich
     gerade erfolgreich angemeldet hatte. Er sah damit dasselbe Formular wie
     ein Unbekannter und musste seine gelungene Anmeldung fuer gescheitert
     halten. Wer diese Auskunft bekommt, ist angemeldet; "konto" ist deshalb
     nie die Antwort, und der Typ laesst es auch gar nicht zu. */
  it('schickt den Angemeldeten ohne Profil auf Schritt 2, nicht an den Anfang', () => {
    expect(naechsterSchritt(bestand({ profil: false }))).toBe('profil');
  });

  it('geht der Reihe nach weiter, sobald ein Schritt steht', () => {
    expect(naechsterSchritt(bestand())).toBe('objekt');
    expect(naechsterSchritt(bestand({ objekt: true }))).toBe('mietverhaeltnisse');
    expect(naechsterSchritt(bestand({ objekt: true, mietverhaeltnis: true }))).toBe('abschluss');
  });

  /* Der Bestand allein schliesst die Einrichtung nicht ab. Das ist Regel 8:
     der Uebergang ist eine Nutzerhandlung und keine Folge davon, dass genug
     Zeilen dastehen. */
  it('haelt den letzten Schritt offen, bis bestaetigt wurde', () => {
    expect(naechsterSchritt(bestand({ objekt: true, mietverhaeltnis: true }))).toBe('abschluss');
  });

  it('ist nach dem Abschluss fertig', () => {
    expect(naechsterSchritt(bestand({
      abgeschlossen: true, objekt: true, mietverhaeltnis: true,
    }))).toBeNull();
  });

  /* Wer sein einziges Haus wieder loescht, hat die Einrichtung trotzdem hinter
     sich. Ohne diesen Vorrang risse es ihn aus der Anwendung zurueck in den
     Einrichtungspfad, und zwar jedes Mal beim Aufruf der Startseite. */
  it('schickt nach dem Abschluss auch dann niemanden zurueck, wenn Daten fehlen', () => {
    expect(naechsterSchritt(bestand({ abgeschlossen: true, profil: false }))).toBeNull();
  });
});

describe('Der Upload-Weg wird fortgesetzt, wo er unterbrochen wurde', () => {
  /* Die Wahl zwischen Upload und eigener Eingabe ist nirgends nachlesbar
     (geschrieben an eine Adresse ohne Route, gelesen von niemandem). Erkannt
     wird der Weg deshalb an seiner Spur: ein Blatt oder eine abgeschickte
     Station. Wer selbst eingibt, hinterlaesst keine von beiden. */
  it('laesst den, der selbst eingibt, in Ruhe', () => {
    expect(naechsterSchritt(bestand())).toBe('objekt');
    expect(naechsterSchritt(bestand({ objekt: true }))).toBe('mietverhaeltnisse');
  });

  it('erkennt den Upload-Weg an einem hochgeladenen Blatt', () => {
    expect(naechsterSchritt(bestand({ belege: true }))).toBe('upload/mietvertraege');
  });

  /* Eine leere Station wird trotzdem abgeschickt (useStationAbschicken), damit
     ein spaeter nachgereichtes Blatt nicht fuer immer ungelesen bleibt. Wer
     also keine Mietvertraege hat, ist auf dem Upload-Weg ohne einen einzigen
     Beleg — daran muss er erkennbar bleiben. */
  it('erkennt ihn auch an einer leer abgeschickten Station', () => {
    expect(naechsterSchritt(bestand({ stufen: ['mietvertrag'] }))).toBe('upload/objekte');
  });

  /* Der Kern dessen, was hier gefordert war: was hochgeladen und abgeschickt
     ist, wird nicht noch einmal verlangt. */
  it('ueberspringt jede Station, die schon abgeschickt ist', () => {
    const mitHaus = { belege: true, objekt: true } as const;
    expect(naechsterSchritt(bestand({ ...mitHaus, stufen: [] })))
      .toBe('upload/mietvertraege');
    expect(naechsterSchritt(bestand({ ...mitHaus, stufen: ['mietvertrag'] })))
      .toBe('upload/abrechnung');
    // Seit ADR 0198 gibt es keinen Schritt "Rechnungen" mehr: nach der
    // Abrechnung geht es in den gemeinsamen Teil. Issue #381.
    expect(naechsterSchritt(bestand({
      ...mitHaus, stufen: ['mietvertrag', 'betriebskostenabrechnung'],
    }))).toBe('mietverhaeltnisse');
  });

  /* Die Haeuser entstehen mitten im Upload aus den gelesenen Vertraegen, und
     die Betriebskostenabrechnung danach haengt an einem Haus. Deshalb steht
     diese Station zwischen den beiden und nicht am Ende. */
  it('legt die Haeuser an, bevor es zur Abrechnung geht', () => {
    expect(naechsterSchritt(bestand({ belege: true, stufen: ['mietvertrag'] })))
      .toBe('upload/objekte');
  });

  /* Nach der letzten Station faellt die Regel in den gemeinsamen Teil durch.
     Ohne dieses Durchfallen waere der Upload eine Falle: seine Bestaetigung am
     Ende steht allein im Browser, ein Schritt also, den niemand je hinter sich
     bringen koennte. */
  it('faellt nach der letzten Station in den gemeinsamen Weg zurueck', () => {
    const durch = {
      belege: true, objekt: true,
      stufen: ['mietvertrag', 'betriebskostenabrechnung'],
    } as const;
    expect(naechsterSchritt(bestand(durch))).toBe('mietverhaeltnisse');
    expect(naechsterSchritt(bestand({ ...durch, mietverhaeltnis: true }))).toBe('abschluss');
  });

  /* Issue #381: die Station `rechnung` gibt es weiter, aber sie ist kein Ziel
     mehr. Wer sie nie abgeschickt hat, wird nicht auf den entfallenen
     Schritt geschickt, unter dem keine Seite mehr steht (ADR 0198). */
  it('nennt den entfallenen Schritt Rechnungen nie', () => {
    const ohneRechnung = {
      belege: true, objekt: true, mietverhaeltnis: true,
      stufen: ['mietvertrag', 'betriebskostenabrechnung'],
    } as const;
    expect(naechsterSchritt(bestand(ohneRechnung))).toBe('abschluss');
  });

  it('haelt auch den Upload-Weg nach dem Abschluss geschlossen', () => {
    expect(naechsterSchritt(bestand({ abgeschlossen: true, belege: true }))).toBeNull();
  });
});

/* Issue #169: bis zum 2026-09-20 galt eine Station als erledigt, sobald sie
   abgeschickt war. Wer seine Vertraege hochlud, beim Pruefen aufhoerte und drei
   Tage spaeter wiederkam, wurde gebeten, ein Haus von Hand anzulegen, das aus
   dem halb geprueften Vertrag haette entstehen sollen. → ADR 0124, ADR 0143 */
describe('Der Wiedereinstieg kennt die Pruefschritte', () => {
  const abgeschickt = { belege: true, stufen: ['mietvertrag'] } as const;

  it('fuehrt ans Pruefen zurueck, wenn ein gelesener Vertrag nicht uebernommen ist', () => {
    expect(naechsterSchritt(bestand({ ...abgeschickt, mietvertragUngeprueft: true })))
      .toBe('upload/mietvertraege/pruefen');
  });

  /* Der Pruefschritt steht **hinter** seiner Station und **vor** dem naechsten
     Ziel. Stuende er davor, fragte er nach dem Pruefen von etwas, das noch
     nicht hochgeladen ist. */
  it('verlangt erst die Station, dann das Pruefen', () => {
    expect(naechsterSchritt(bestand({ belege: true, stufen: [], mietvertragUngeprueft: true })))
      .toBe('upload/mietvertraege');
  });

  /* Und das ist der Fall aus dem Wunsch: ohne den Pruefschritt landete er
     hier bei "Haeuser" und sollte von Hand anlegen, was die Uebernahme
     erzeugt haette. */
  it('geht erst zu den Haeusern, wenn der Vertrag uebernommen ist', () => {
    expect(naechsterSchritt(bestand({ ...abgeschickt, mietvertragUngeprueft: false })))
      .toBe('upload/objekte');
  });

  it('fuehrt ans Pruefen der Abrechnung zurueck, solange sie nicht uebernommen ist', () => {
    const nachHaus = {
      belege: true, objekt: true,
      stufen: ['mietvertrag', 'betriebskostenabrechnung'],
    } as const;
    expect(naechsterSchritt(bestand({ ...nachHaus, abrechnungUngeprueft: true })))
      .toBe('upload/abrechnung/pruefen');
  });

  /* Erst uebernehmen, dann die Praxis bestaetigen. Ein Blatt, das noch nicht
     uebernommen ist, hat auch kein Jahr, nach dem zu fragen waere. */
  it('fragt nach der Praxis erst nach der Uebernahme', () => {
    const nachHaus = {
      belege: true, objekt: true,
      stufen: ['mietvertrag', 'betriebskostenabrechnung'],
    } as const;
    expect(naechsterSchritt(bestand({
      ...nachHaus, abrechnungUngeprueft: true, praxisBestaetigt: false,
    }))).toBe('upload/abrechnung/pruefen');
    expect(naechsterSchritt(bestand({
      ...nachHaus, abrechnungUngeprueft: false, praxisBestaetigt: false,
    }))).toBe('upload/abrechnung/umlage');
  });

  /* **Der Unterschied zwischen null und false ist der Kern von ADR 0143.**
     `null` heisst: es gibt kein uebernommenes Blatt, also kein Jahr, nach dem
     zu fragen waere. Wer daraus `false` machte, schickte jeden Vermieter auf
     einen Bildschirm, der nichts anzuzeigen haette. */
  it('fragt gar nicht nach der Praxis, wenn es kein uebernommenes Blatt gibt', () => {
    const nachHaus = {
      belege: true, objekt: true,
      stufen: ['mietvertrag', 'betriebskostenabrechnung'],
    } as const;
    expect(naechsterSchritt(bestand({ ...nachHaus, praxisBestaetigt: null })))
      .toBe('mietverhaeltnisse');
  });

  it('geht weiter, sobald die Praxis bestaetigt ist', () => {
    const nachHaus = {
      belege: true, objekt: true,
      stufen: ['mietvertrag', 'betriebskostenabrechnung'],
    } as const;
    expect(naechsterSchritt(bestand({ ...nachHaus, praxisBestaetigt: true })))
      .toBe('mietverhaeltnisse');
  });

  /* Ein Pruefschritt haelt niemanden auf, der gar nicht auf dem Upload-Weg
     ist: dort gibt es nichts Hochgeladenes zu pruefen. */
  it('laesst den, der selbst eingibt, auch dann in Ruhe', () => {
    expect(naechsterSchritt(bestand({ mietvertragUngeprueft: true, praxisBestaetigt: false })))
      .toBe('objekt');
  });

  it('haelt auch die Pruefschritte nach dem Abschluss geschlossen', () => {
    expect(naechsterSchritt(bestand({
      abgeschlossen: true, ...abgeschickt, mietvertragUngeprueft: true,
    }))).toBeNull();
  });
});

describe.runIf(laufen)('Das Profil entsteht mit dem ersten Speichern', () => {
  it('gibt vorher null zurueck, und das ist kein Fehler', async () => {
    const vorher = await ladeProfil(alsA);
    if (!vorher.ok) throw new Error(vorher.meldung);
    expect(vorher.profil).toBeNull();
  });

  it('legt die Zeile an und leitet beide Felder ab', async () => {
    const gespeichert = await speichereProfil(alsA, privat());
    if (!gespeichert.ok) throw new Error(`Nicht gespeichert: ${gespeichert.meldung}`);
    expect(gespeichert.profil.anzeigename).toBe('Erfundene Vermieterin');
    expect(gespeichert.profil.ist_unternehmer).toBe(false);
    expect(gespeichert.profil.rechnungsadresse.plz).toBe('34117');
  });

  it('aendert die Zeile beim zweiten Speichern statt eine zweite anzulegen', async () => {
    const gespeichert = await speichereProfil(alsA, gesellschaft('gmbh'));
    if (!gespeichert.ok) throw new Error(`Nicht gespeichert: ${gespeichert.meldung}`);
    expect(gespeichert.profil.anzeigename).toBe('Uebungs Immobilien');
    expect(gespeichert.profil.ist_unternehmer).toBe(true);
    expect(gespeichert.profil.gesellschaft?.registernummer).toBe('HRB 12345');

    const alle = await dienst!.from('profil').select('id').eq('id', konto.id);
    expect(alle.data).toHaveLength(1);
  });

  it('raeumt die Gesellschaftsangaben, wenn wieder Privatperson gewaehlt wird', async () => {
    const gespeichert = await speichereProfil(alsA, privat());
    if (!gespeichert.ok) throw new Error(`Nicht gespeichert: ${gespeichert.meldung}`);
    expect(gespeichert.profil.gesellschaft).toBeNull();
    expect(gespeichert.profil.ist_unternehmer).toBe(false);
  });

  it('weist unvollstaendige Angaben mit allen Maengeln ab', async () => {
    const versuch = await speichereProfil(alsA, { ...privat(), vorname: '' });
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) {
      expect(versuch.code).toBe('angaben_unvollstaendig');
      expect('maengel' in versuch && versuch.maengel.length).toBeGreaterThan(0);
    }
  });

  // ADR 0396, Migration 0137: ohne Kennzeichnung kein Profil, mit eigener Absage.
  it('legt fuer ein Konto ohne Einladung kein Profil an und sagt es', async () => {
    const ohne = { email: `profil-ohne-${kennung}@example.invalid`, passwort: `O!${kennung}xyz` };
    const { data, error } = await dienst!.auth.admin.createUser({
      email: ohne.email, password: ohne.passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer: ${error.message}`);
    try {
      const client = createClient(url!, anonSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } });
      const an = await client.auth.signInWithPassword({ email: ohne.email, password: ohne.passwort });
      if (an.error) throw new Error(`Anmeldung: ${an.error.message}`);
      const als = { client, benutzerId: data.user.id, email: ohne.email, token: an.data.session?.access_token ?? '' };
      const versuch = await speichereProfil(als as unknown as typeof alsA, privat());
      expect(versuch).toMatchObject({ ok: false, code: 'nicht_eingeladen', kennung: 'account_nicht_freigeschaltet' });
      const zeilen = await dienst!.from('profil').select('id').eq('id', data.user.id);
      expect(zeilen.data).toEqual([]);
    } finally {
      await dienst!.auth.admin.deleteUser(data.user.id);
    }
  });
});

// #617, #1150: „Spaeter weitermachen“ merkt sich der Server am Profil
// (Migration 0132), nicht nur der Browser.
describe.runIf(laufen)('Der Wiedereinstieg nach „Spaeter weitermachen“', () => {
  it('steht im Einrichtungsstand, bis wieder eine Seite offen ist', async () => {
    const gemerkt = await vermerkeEinrichtung(alsA, { art: 'spaeter_weitermachen', seite: '/einrichtung/upload/abrechnung' });
    expect(gemerkt).toEqual({ ok: true });
    const stand = await ladeEinrichtungsstand(alsA);
    if (!stand.ok) throw new Error(stand.meldung);
    expect(stand.spaeter_weitermachen?.seite).toBe('/einrichtung/upload/abrechnung');

    await vermerkeEinrichtung(alsA, { art: 'seite_besucht', seite: '/einrichtung/upload/abrechnung' });
    const danach = await ladeEinrichtungsstand(alsA);
    if (!danach.ok) throw new Error(danach.meldung);
    expect(danach.spaeter_weitermachen).toBeNull();
  });
});

describe.runIf(laufen)('Der Abschluss ist eine Handlung, keine Abfrage', () => {
  it('ist vorher nicht abgeschlossen', async () => {
    const stand = await ladeEinrichtungsstand(alsA);
    if (!stand.ok) throw new Error(stand.meldung);
    expect(stand.abgeschlossen_am).toBeNull();
    /* Das Profil steht aus dem Block darueber, Haeuser gibt es keine, und
       hochgeladen wurde nichts. Damit ist hier die Verdrahtung geprueft und
       nicht nur die Regel: die fuenf Abfragen greifen die richtigen Tabellen
       ab, und ohne Spur des Uploads fuehrt der Weg an ihm vorbei. */
    expect(stand.weiter).toBe('objekt');
  });

  /* Die Regel selbst haengt nebenan an reinen Tests. Was nur hier zu pruefen
     ist, ist die Uebersetzung: dass aus einer Zeile in `upload_abschluss`
     wirklich die Stufe wird, nach der die Regel fragt. Ein falsch gelesenes
     Feld faende kein reiner Test. */
  it('nimmt eine abgeschickte Station vom Server und ueberspringt sie', async () => {
    const abgeschickt = await schliesseStufeAb(alsA, 'mietvertrag');
    if (!abgeschickt.ok) throw new Error(abgeschickt.meldung);

    const stand = await ladeEinrichtungsstand(alsA);
    if (!stand.ok) throw new Error(stand.meldung);
    /* Mietvertraege sind durch, Haeuser fehlen: also die Station, an der sie
       entstehen — und nicht mehr das manuelle Formular. */
    expect(stand.weiter).toBe('upload/objekte');
  });

  /* **Der Fall, der #169 nach dem Zusammenfuehren beinahe unbrauchbar gemacht
     haette.** Ein Mietvertrag aus zwei Blaettern: die Uebernahme hakt nur den
     Kopf ab, die Folgeseite bleibt auf `vom_nutzer_geprueft = false`. Zaehlte
     der Pruefschritt jede Zeile, bliebe er fuer immer offen, und der
     Vermieter kaeme bei jedem Wiedereinstieg dorthin zurueck -- waehrend der
     Bildschirm daneben "alle uebernommen" sagt, weil die Oberflaeche nur
     Koepfe zaehlt.

     Rein nicht pruefbar: es haengt an `teil_von` in der Abfrage und nicht an
     der Regel. Gefunden am 2026-09-20 beim Durchsehen. */
  it('zaehlt beim Pruefschritt nur Kopfblaetter, nicht jede Seite', async () => {
    /* `bruttobetrag_cent` steht hier, weil die Bedingung
       `beleg_geprueft_hat_bruttobetrag` aus Migration 0013 es verlangt: ein
       Beleg mit `vom_nutzer_geprueft = true` muss einen Betrag tragen.

       **Ein Mietvertrag traegt keinen** -- `GepruefterMietvertrag` hat gar
       kein solches Feld, und `belege.ts` schreibt deshalb null. Dieser
       Bestand ist also ueber den Server heute nicht herstellbar: die
       Uebernahme setzt nur `vom_nutzer_geprueft` und laeuft in dieselbe
       Bedingung. Die Zahl hier ist eine Kruecke fuer diesen Fall und **kein
       Beleg dafuer, dass der Weg traegt** -- siehe den Befund vom 2026-09-20
       zur Uebernahme. Faellt der, faellt auch diese Zeile. */
    /* Ein Haus, weil ein gepruefter Beleg eines tragen muss
       (`beleg_geprueft_hat_objekt`, Migration 0019). */
    const haus = await dienst!.from('objekt').insert({
      benutzer_id: konto.id, bezeichnung: `Kopfblatt ${kennung}`,
      strasse: 'Uebungsweg', hausnummer: '9', plz: '34117', ort: 'Uebungsstadt',
      heizungsart: 'zentral_gas',
    }).select('id').single();
    if (haus.error) throw new Error(`Haus: ${haus.error.message}`);

    const kopf = await dienst!.from('beleg').insert({
      benutzer_id: konto.id, objekt_id: haus.data.id, dokumentart: 'mietvertrag',
      vom_nutzer_geprueft: true, bruttobetrag_cent: 0,
      teil_von: null, seite: 1, seitenzahl: 2,
      original_dateiname: 'vertrag-1.pdf', datei_pfad: `${konto.id}/vertrag-1.pdf`,
    }).select('id').single();
    if (kopf.error) throw new Error(`Kopfblatt: ${kopf.error.message}`);

    // Die Folgeseite: uebernommen ist das Dokument, abgehakt nur der Kopf.
    const seite = await dienst!.from('beleg').insert({
      benutzer_id: konto.id, objekt_id: haus.data.id, dokumentart: 'mietvertrag',
      vom_nutzer_geprueft: false, teil_von: kopf.data.id, seite: 2,
      original_dateiname: 'vertrag-2.pdf', datei_pfad: `${konto.id}/vertrag-2.pdf`,
    }).select('id').single();
    if (seite.error) throw new Error(`Folgeseite: ${seite.error.message}`);

    try {
      const stand = await ladeEinrichtungsstand(alsA);
      if (!stand.ok) throw new Error(stand.meldung);
      expect(stand.weiter).not.toBe('upload/mietvertraege/pruefen');
    } finally {
      await dienst!.from('beleg').delete().eq('id', seite.data.id);
      await dienst!.from('beleg').delete().eq('id', kopf.data.id);
      await dienst!.from('objekt').delete().eq('id', haus.data.id);
    }
  });

  // Der Server prueft das selbst. Verliesse er sich darauf, dass die
  // Oberflaeche einen Knopf gesperrt haelt, waere die Zusicherung aus Regel 8
  // eine Eigenschaft des Browsers.
  it('passiert ohne Bestaetigung nichts', async () => {
    const versuch = await schliesseEinrichtungAb(alsA, false);
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) expect(versuch.feld).toBe('bestaetigt');

    const stand = await ladeEinrichtungsstand(alsA);
    if (!stand.ok) throw new Error(stand.meldung);
    expect(stand.abgeschlossen_am).toBeNull();
  });

  // ADR 0273, Issue #624: ein Objekt ist die einzige Untergrenze. Bis zum
  // 2026-10-04 schloss auch ein Konto ohne jedes Objekt ab.
  it('schliesst ohne ein einziges Objekt nicht ab, und sagt, was fehlt', async () => {
    const versuch = await schliesseEinrichtungAb(alsA, true);
    expect(versuch.ok).toBe(false);
    if (!versuch.ok) {
      expect(versuch.code).toBe('angaben_unvollstaendig');
      expect(versuch.meldung).toContain('mindestens ein Objekt');
    }
    const stand = await ladeEinrichtungsstand(alsA);
    if (!stand.ok) throw new Error(stand.meldung);
    expect(stand.abgeschlossen_am).toBeNull();
  });

  it('setzt mit Bestaetigung den Zeitpunkt', async () => {
    // Ein Objekt ohne Einheit genuegt: alles Weitere darf offen sein (ADR 0273).
    const haus = await dienst!.from('objekt').insert({
      benutzer_id: konto.id, bezeichnung: 'Abschluss ohne Einheit',
      strasse: 'Uebungsweg', hausnummer: '11', plz: '34117', ort: 'Uebungsstadt',
    }).select('id').single();
    if (haus.error) throw new Error(`Haus: ${haus.error.message}`);
    const fertig = await schliesseEinrichtungAb(alsA, true);
    if (!fertig.ok) throw new Error(`Nicht abgeschlossen: ${fertig.meldung}`);
    expect(fertig.abgeschlossen_am).not.toBeNull();
    expect(fertig.weiter).toBeNull();

    /* Und die Auskunft danach sagt dasselbe: von hier geht es in die
       Anwendung, nicht zurueck in die Einrichtung. */
    const stand = await ladeEinrichtungsstand(alsA);
    if (!stand.ok) throw new Error(stand.meldung);
    expect(stand.weiter).toBeNull();
  });

  it('ueberschreibt den Zeitpunkt beim zweiten Mal nicht', async () => {
    const erst = await ladeEinrichtungsstand(alsA);
    if (!erst.ok) throw new Error(erst.meldung);
    const nochmal = await schliesseEinrichtungAb(alsA, true);
    if (!nochmal.ok) throw new Error(nochmal.meldung);
    expect(nochmal.abgeschlossen_am).toBe(erst.abgeschlossen_am);
  });
});
