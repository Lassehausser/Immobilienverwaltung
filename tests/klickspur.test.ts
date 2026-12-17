// Die Pruefung eines Pakets der Klickspur, ohne Datenbank. ADR 0441, #1428.
// Was die Datenbank selbst haelt, steht in tests/isolation.test.ts unter
// "Klickspur".

import { describe, expect, it, vi } from 'vitest';

import { legeLadezeitAb, ohnePasswort, pruefePaket, pruefeRumpf } from '@/lib/server/klickspur';
import type { Datenbankclient } from '@/lib/server/supabase';
import { KLICKSPUR_GRENZEN } from '@/lib/vertrag';

const SITZUNG = '6f9619ff-8b86-4d01-b42d-00cf4fc964ff';
const T = Date.UTC(2026, 9, 29, 10, 0, 0);

function paket(ereignisse: unknown[], weiter: Record<string, unknown> = {}) {
  return { sitzung: SITZUNG, folge: 0, ereignisse, ...weiter };
}

describe('pruefePaket', () => {
  it('nimmt ein Paket an und nennt erstes und letztes Ereignis nach der Uhr des Geraets', () => {
    const ergebnis = pruefePaket(paket([
      { t: T + 500, art: 'klick', beschriftung: 'Weiter' },
      { t: T, art: 'seite', pfad: '/einrichtung' },
    ]));
    expect(ergebnis).toMatchObject({
      sitzung: SITZUNG,
      folge: 0,
      geraetBeginn: '2026-10-29T10:00:00.000Z',
      geraetEnde: '2026-10-29T10:00:00.500Z',
    });
  });

  it('nimmt einem Ereignis an einem Passwortfeld alles ab, was ein Zeichen tragen koennte', () => {
    const ergebnis = pruefePaket(paket([
      { t: T, art: 'zeichen', feldtyp: 'password', feld: 'passwort', zeichen: 'g', wert: 'geheim', text: 'geheim' },
      { t: T + 1, art: 'zeichen', feldtyp: 'text', feld: 'name', zeichen: 'M', wert: 'M' },
    ]));
    if ('ok' in ergebnis) throw new Error('abgewiesen');
    expect(ergebnis.ereignisse[0]).toEqual({ t: T, art: 'zeichen', feldtyp: 'password', feld: 'passwort' });
    expect(ergebnis.ereignisse[1]).toMatchObject({ zeichen: 'M', wert: 'M' });
  });

  it('erkennt ein sichtbar geschaltetes Passwortfeld an der Beschriftung (#1548)', () => {
    const ergebnis = pruefePaket(paket([
      { t: T, art: 'zeichen', feldtyp: 'text', feld: 'Passwort', zeichen: 'g' },
      { t: T + 1, art: 'feld_verlassen', feldtyp: 'text', feld: 'Neues Passwort', wert: 'geheim1234' },
      { t: T + 2, art: 'abgeschickt', formular: 'Anmelden', felder: { 'E-Mail-Adresse': 'a@b.de', Passwort: 'geheim1234' } },
    ]));
    if ('ok' in ergebnis) throw new Error('abgewiesen');
    expect(ergebnis.ereignisse[0]).toEqual({ t: T, art: 'zeichen', feldtyp: 'password', feld: 'Passwort' });
    expect(ergebnis.ereignisse[1]).toEqual({ t: T + 1, art: 'feld_verlassen', feldtyp: 'password', feld: 'Neues Passwort' });
    expect(ergebnis.ereignisse[2]).toMatchObject({ felder: { 'E-Mail-Adresse': 'a@b.de' } });
    expect(JSON.stringify(ergebnis.ereignisse)).not.toContain('geheim');
  });

  it('laesst ein Ereignis ohne Passwortfeld unberuehrt', () => {
    const e = { t: T, art: 'zeichen', zeichen: 'a' };
    expect(ohnePasswort(e)).toBe(e);
  });

  it.each([
    ['kein Objekt', null],
    ['eine Liste', []],
    ['keine UUID als Sitzung', { ...paket([{ t: T, art: 'klick' }]), sitzung: 'abc' }],
    ['eine negative Folge', paket([{ t: T, art: 'klick' }], { folge: -1 })],
    ['eine halbe Folge', paket([{ t: T, art: 'klick' }], { folge: 1.5 })],
    ['keine Ereignisse', paket([])],
    ['ein Ereignis ohne Uhrzeit', paket([{ art: 'klick' }])],
    ['ein Ereignis ohne Art', paket([{ t: T }])],
    ['ein Ereignis als Text', paket(['klick'])],
  ])('weist ab: %s', (_fall, roh) => {
    expect(pruefePaket(roh)).toMatchObject({ ok: false, code: 'rumpf_ungueltig', kennung: 'angaben_unvollstaendig' });
  });

  it('weist ein Paket ueber den Grenzen ab', () => {
    const viele = Array.from({ length: KLICKSPUR_GRENZEN.ereignisseJePaket + 1 }, (_, i) => ({ t: T + i, art: 'maus' }));
    expect(pruefePaket(paket(viele))).toMatchObject({ ok: false });
    expect(pruefePaket(paket([{ t: T, art: 'klick' }]), KLICKSPUR_GRENZEN.bytesJePaket + 1)).toMatchObject({ ok: false });
  });
});

describe('pruefeRumpf', () => {
  it('liest den Rumpf als JSON und weist kaputtes JSON ab', () => {
    expect(pruefeRumpf(JSON.stringify(paket([{ t: T, art: 'klick' }])))).toMatchObject({ folge: 0 });
    expect(pruefeRumpf('{kaputt')).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
  });
});

describe('legeLadezeitAb', () => {
  const AUSWERTUNG = { gesamtMs: 812.4, anmeldungMs: 120, datenbankMs: 600, runden: 4, fahrten: 9, restMs: 92.4 };

  function client() {
    const insert = vi.fn().mockResolvedValue({ error: null });
    return { insert, client: { from: vi.fn(() => ({ insert })) } as unknown as Datenbankclient };
  }

  it('legt die Ladezeit einer Anfrage als Paket der Art ladezeit ab, mit der Sitzung aus der Kopfzeile', async () => {
    const { insert, client: c } = client();
    const anfrage = new Request('http://localhost/api/objekte', { headers: { 'x-klickspur-sitzung': SITZUNG } });
    await legeLadezeitAb(c, 'konto-a', anfrage, '/api/objekte', '/objekte', AUSWERTUNG);
    expect(insert).toHaveBeenCalledTimes(1);
    const zeile = insert.mock.calls[0][0];
    expect(zeile).toMatchObject({ benutzer_id: 'konto-a', sitzung: SITZUNG, art: 'ladezeit', folge: 0 });
    expect(zeile.ereignisse[0]).toMatchObject({ art: 'ladezeit', pfad: '/api/objekte', gesamt_ms: 812, runden: 4 });
  });

  it('legt das Senden der Klickspur selbst nicht ab', async () => {
    const { insert, client: c } = client();
    await legeLadezeitAb(c, 'konto-a', new Request('http://localhost/api/klickspur', { method: 'POST' }), '/api/klickspur', null, AUSWERTUNG);
    expect(insert).not.toHaveBeenCalled();
  });

  it('haelt nichts auf, wenn das Ablegen scheitert', async () => {
    const insert = vi.fn().mockRejectedValue(new Error('weg'));
    const c = { from: vi.fn(() => ({ insert })) } as unknown as Datenbankclient;
    const fehler = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(legeLadezeitAb(c, 'konto-a', new Request('http://localhost/api/objekte'), '/api/objekte', null, AUSWERTUNG)).resolves.toBeUndefined();
    expect(fehler).toHaveBeenCalled();
    fehler.mockRestore();
  });
});
