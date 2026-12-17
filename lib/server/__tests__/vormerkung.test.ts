// „Es kommen keine Dokumente mehr“: der Server schickt ab, sobald das
// Hochladen fertig ist. ADR 0489, Punkt 5; #1647, Notiz 2.
//
// Ohne Datenbank, mit dem Nachbau aus `nachbau-datenbank.ts`. Gelesen wird
// hier nicht: die Arbeit, die das Abschicken anstoesst, wird nur gemerkt.
// Was sie tut, pruefen lib/server/__tests__/lesen.test.ts und
// tests/belegroute.test.ts.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Nachbau, NUTZER, type Zeile } from './nachbau-datenbank';
import { stelleUhr, type Nacharbeit } from '@/lib/server/lesen';
import {
  HOCHLADEN_HOECHSTENS_MS, hochladenBeginnt, kuerzlichHochgeladen, laedtHoch, ladeStationen, merkeVor, nachDemHochladen, NACH_DEM_HOCHLADEN_MS,
  nimmLesenWiederAufNachDemHochladen, stelleVormerkung,
} from '@/lib/server/vormerkung';

let db: Nachbau;
let angestossen: (() => Promise<void>)[];
let gewartet: number[];
let waehrendDerPause: (() => void) | null;
/** Die vorgestellte Uhr: `schlafe` stellt sie vor, statt zu warten. */
let zeit: number;
const merken: Nacharbeit = (aufgabe) => { angestossen.push(aufgabe); return true; };

beforeEach(() => {
  db = new Nachbau();
  db.tabellen.profil = [{ id: NUTZER }];
  angestossen = [];
  gewartet = [];
  waehrendDerPause = null;
  zeit = 0;
  stelleVormerkung(async (ms) => { gewartet.push(ms); waehrendDerPause?.(); zeit += ms; }, () => zeit);
  stelleUhr();
});

afterEach(() => {
  stelleVormerkung();
  stelleUhr();
});

function lege(id: string): Zeile {
  const zeile: Zeile = {
    id, benutzer_id: NUTZER, erklaerte_art: 'stammdaten', datei_pfad: `${NUTZER}/eingang/${id}.jpg`,
    teil_von: null, seite: null, erstellt_am: db.jetzt(),
  };
  db.tabellen.beleg.push(zeile);
  return zeile;
}

const abgeschickt = () => db.tabellen.upload_abschluss.map((z) => z.stufe);
const handlungen = () => (db.tabellen.protokoll ?? []).map((p) => p.handlung);

describe('Es kommen keine Dokumente mehr (ADR 0489, Punkt 5)', () => {
  it('schickt gleich ab, wenn nichts mehr hochgeladen wird und die Station Blaetter hat', async () => {
    lege('a');
    const antwort = await merkeVor(db.als(), 'stammdaten', true, merken);
    expect(antwort).toMatchObject({ ok: true, vorgemerkt: false, gestartet: true, abschluss: { stufe: 'stammdaten' } });
    expect(abgeschickt()).toEqual(['stammdaten']);
    expect(handlungen()).toContain('upload.stufe_abgeschlossen');
    // Das Lesen ist angestossen.
    expect(angestossen).toHaveLength(1);
  });

  it('merkt vor, solange hochgeladen wird, und schickt nach dem letzten Hochladen von selbst ab', async () => {
    lege('a');
    const ende = hochladenBeginnt(NUTZER);
    const antwort = await merkeVor(db.als(), 'stammdaten', true, merken);
    expect(antwort).toMatchObject({ ok: true, vorgemerkt: true, gestartet: false, abschluss: null });
    expect(abgeschickt()).toEqual([]);
    expect(handlungen()).toEqual(['upload.stufe_vorgemerkt']);
    expect(await ladeStationen(db.als())).toMatchObject({ ok: true, abgeschlossen: [], vorgemerkt: ['stammdaten'] });

    // Waehrend noch hochgeladen wird, geschieht nichts.
    await nachDemHochladen(db.als(), merken);
    expect(abgeschickt()).toEqual([]);

    ende();
    await nachDemHochladen(db.als(), merken);
    expect(gewartet).toEqual([NACH_DEM_HOCHLADEN_MS]);
    expect(abgeschickt()).toEqual(['stammdaten']);
    const vermerk = (db.tabellen.protokoll ?? []).find((p) => p.handlung === 'upload.stufe_abgeschlossen');
    expect(vermerk?.einzelheiten).toEqual({ stufe: 'stammdaten', von_selbst: true });
    expect(angestossen).toHaveLength(1);
    expect(await ladeStationen(db.als())).toMatchObject({ vorgemerkt: [] });

    // Ein weiteres Hochladen schickt nicht noch einmal ab.
    await nachDemHochladen(db.als(), merken);
    expect(angestossen).toHaveLength(1);
  });

  it('wartet weiter, wenn in der Pause das naechste Hochladen beginnt', async () => {
    lege('a');
    const erstes = hochladenBeginnt(NUTZER);
    await merkeVor(db.als(), 'stammdaten', true, merken);
    erstes();
    let zweites: (() => void) | null = null;
    waehrendDerPause = () => { zweites = hochladenBeginnt(NUTZER); };
    await nachDemHochladen(db.als(), merken);
    expect(zweites).not.toBeNull();
    expect(abgeschickt()).toEqual([]);
    // Nach dem zweiten geht es.
    waehrendDerPause = null;
    zweites!();
    await nachDemHochladen(db.als(), merken);
    expect(abgeschickt()).toEqual(['stammdaten']);
  });

  it('schickt eine leere Station nicht ab, sondern wartet auf ihr erstes Blatt', async () => {
    const antwort = await merkeVor(db.als(), 'stammdaten', true, merken);
    expect(antwort).toMatchObject({ vorgemerkt: true, gestartet: false });
    expect(abgeschickt()).toEqual([]);
    lege('a');
    await nachDemHochladen(db.als(), merken);
    expect(abgeschickt()).toEqual(['stammdaten']);
  });

  it('nimmt eine Vormerkung zurueck', async () => {
    lege('a');
    const ende = hochladenBeginnt(NUTZER);
    await merkeVor(db.als(), 'stammdaten', true, merken);
    expect(await merkeVor(db.als(), 'stammdaten', false, merken)).toMatchObject({ vorgemerkt: false, gestartet: false });
    ende();
    await nachDemHochladen(db.als(), merken);
    expect(abgeschickt()).toEqual([]);
    expect(angestossen).toHaveLength(0);
  });

  it('nennt eine schon einmal abgeschickte Station, startet aber auch dort erst nach dem Hochladen', async () => {
    db.tabellen.upload_abschluss.push({ stufe: 'stammdaten', benutzer_id: NUTZER, abgeschlossen_am: '2026-11-09T14:39:51Z' });
    lege('a');
    const ende = hochladenBeginnt(NUTZER);
    const antwort = await merkeVor(db.als(), 'stammdaten', true, merken);
    expect(antwort).toMatchObject({ vorgemerkt: true, gestartet: false, abschluss: { abgeschlossen_am: '2026-11-09T14:39:51Z' } });
    ende();
    await nachDemHochladen(db.als(), merken);
    expect(angestossen).toHaveLength(1);
  });

  it('sagt ab, wenn die Station keine ist', async () => {
    const antwort = await merkeVor(db.als(), 'gibt-es-nicht', true, merken);
    expect(antwort).toMatchObject({ ok: false, code: 'rumpf_ungueltig', kennung: 'anfrage_ungeformt', feld: 'stufe' });
  });

  it('wartet nach dem letzten Hochladen 20 Sekunden', () => {
    expect(NACH_DEM_HOCHLADEN_MS).toBe(20_000);
    const ende = hochladenBeginnt(NUTZER);
    ende();
    expect(kuerzlichHochgeladen(NUTZER)).toBe(true);
    expect(kuerzlichHochgeladen(NUTZER, NACH_DEM_HOCHLADEN_MS, zeit + NACH_DEM_HOCHLADEN_MS)).toBe(false);
  });

  it('vergisst die Vormerkung nicht, wenn das Abschicken scheitert', async () => {
    lege('a');
    db.tabellen.profil = [];
    const ende = hochladenBeginnt(NUTZER);
    await merkeVor(db.als(), 'stammdaten', true, merken);
    ende();
    await nachDemHochladen(db.als(), merken);
    // Ohne Profil sagt das Abschicken ab (#1154): die Vormerkung steht wieder da.
    expect(abgeschickt()).toEqual([]);
    expect(await ladeStationen(db.als())).toMatchObject({ vorgemerkt: ['stammdaten'] });

    db.tabellen.profil = [{ id: NUTZER }];
    hochladenBeginnt(NUTZER)();
    await nachDemHochladen(db.als(), merken);
    expect(abgeschickt()).toEqual(['stammdaten']);
  });

  it('nimmt eine schon abgeschickte Station beim Abruf nicht wieder auf, solange hochgeladen wird oder eben wurde', async () => {
    db.tabellen.upload_abschluss.push({ stufe: 'stammdaten', benutzer_id: NUTZER, abgeschlossen_am: '2026-11-09T14:39:51Z' });
    lege('a');
    const ende = hochladenBeginnt(NUTZER);
    await nimmLesenWiederAufNachDemHochladen(db.als(), merken);
    expect(angestossen).toHaveLength(0);
    ende();
    await nimmLesenWiederAufNachDemHochladen(db.als(), merken);
    expect(angestossen).toHaveLength(0);

    // Ohne Hochladen in diesem Prozess: wie bisher (ADR 0311, Punkt 5).
    stelleVormerkung(async () => undefined);
    await nimmLesenWiederAufNachDemHochladen(db.als(), merken);
    expect(angestossen).toHaveLength(1);
  });

  it('schickt erst nach dem letzten Hochladen ab: endet in der Pause noch eines, gilt dessen Wecker', async () => {
    lege('a');
    const erstes = hochladenBeginnt(NUTZER);
    await merkeVor(db.als(), 'stammdaten', true, merken);
    erstes();
    // Zehn Sekunden spaeter beginnt und endet ein zweites Hochladen.
    waehrendDerPause = () => { zeit += 10_000; hochladenBeginnt(NUTZER)(); zeit -= 10_000; };
    await nachDemHochladen(db.als(), merken);
    expect(zeit).toBe(NACH_DEM_HOCHLADEN_MS);
    expect(abgeschickt()).toEqual([]);
    // Der Wecker des zweiten, 20 Sekunden nach dessen Ende.
    waehrendDerPause = null;
    zeit = 10_000;
    await nachDemHochladen(db.als(), merken);
    expect(zeit).toBe(10_000 + NACH_DEM_HOCHLADEN_MS);
    expect(abgeschickt()).toEqual(['stammdaten']);
  });

  it('zaehlt ein Hochladen, das nie zu Ende gemeldet wird, nach fuenf Minuten nicht mehr', () => {
    hochladenBeginnt(NUTZER);
    expect(laedtHoch(NUTZER)).toBe(true);
    zeit = HOCHLADEN_HOECHSTENS_MS - 1;
    expect(laedtHoch(NUTZER)).toBe(true);
    zeit = HOCHLADEN_HOECHSTENS_MS;
    expect(laedtHoch(NUTZER)).toBe(false);
  });

  it('versucht eine wieder eingetragene Vormerkung beim Abruf des Lesestands noch einmal', async () => {
    lege('a');
    db.tabellen.profil = [];
    const ende = hochladenBeginnt(NUTZER);
    await merkeVor(db.als(), 'stammdaten', true, merken);
    ende();
    await nachDemHochladen(db.als(), merken);
    expect(abgeschickt()).toEqual([]);

    db.tabellen.profil = [{ id: NUTZER }];
    // Solange hochgeladen wird und kurz danach versucht der Abruf nichts.
    const naechstes = hochladenBeginnt(NUTZER);
    await nimmLesenWiederAufNachDemHochladen(db.als(), merken);
    naechstes();
    await nimmLesenWiederAufNachDemHochladen(db.als(), merken);
    expect(abgeschickt()).toEqual([]);
    zeit += NACH_DEM_HOCHLADEN_MS;
    await nimmLesenWiederAufNachDemHochladen(db.als(), merken);
    expect(abgeschickt()).toEqual(['stammdaten']);
    expect(await ladeStationen(db.als())).toMatchObject({ vorgemerkt: [] });
  });
});
