// Die Groesse eines Uploads wird geprueft, bevor der Rumpf gelesen ist.
// ADR 0298, Punkt 1; Issue #704.
//
// Ohne Datenbank: `belegformular` sieht nur die Anfrage.

import { describe, expect, it } from 'vitest';
import { belegformular } from '../belege.ts';

const MIB = 1024 * 1024;

/** Ein Rumpf, der zaehlt, wieviel gelesen wurde, und `stueck` Bytes je Lesen liefert. */
function zaehlenderRumpf(gesamt: number, stueck = MIB) {
  const stand = { gelesen: 0, abgebrochen: false };
  const rumpf = new ReadableStream<Uint8Array>({
    pull(steuerung) {
      if (stand.gelesen >= gesamt) return steuerung.close();
      const n = Math.min(stueck, gesamt - stand.gelesen);
      stand.gelesen += n;
      steuerung.enqueue(new Uint8Array(n));
    },
    cancel() { stand.abgebrochen = true; },
  }, { highWaterMark: 0 }); // sonst holt der Strom ein Stueck auf Vorrat, bevor jemand liest
  return { rumpf, stand };
}

function upload(datei: Blob): Request {
  const formular = new FormData();
  formular.append('datei', datei, 'rechnung.pdf');
  formular.append('objekt_id', 'o1');
  return new Request('http://hier.test/api/belege', { method: 'POST', body: formular });
}

describe('belegformular', () => {
  it('liest ein gewoehnliches Formular', async () => {
    const ergebnis = await belegformular(upload(new Blob([new Uint8Array(1000)])));
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    const datei = ergebnis.formular.get('datei');
    expect(datei instanceof File && datei.size).toBe(1000);
    expect(ergebnis.formular.get('objekt_id')).toBe('o1');
  });

  it('nimmt eine Datei von genau 25 MiB an: der Rahmen des Formulars zaehlt nicht mit', async () => {
    const ergebnis = await belegformular(upload(new Blob([new Uint8Array(25 * MIB)])));
    expect(ergebnis.ok).toBe(true);
  });

  it('lehnt nach der angekuendigten Laenge ab, ohne ein Byte zu lesen', async () => {
    const { rumpf, stand } = zaehlenderRumpf(1024 * MIB);
    const anfrage = new Request('http://hier.test/api/belege', {
      method: 'POST', body: rumpf, duplex: 'half',
      headers: { 'content-type': 'multipart/form-data; boundary=x', 'content-length': String(1024 * MIB) },
    } as RequestInit);
    const ergebnis = await belegformular(anfrage);
    expect(ergebnis.ok).toBe(false);
    expect(!ergebnis.ok && ergebnis.code).toBe('datei_zu_gross');
    expect(!ergebnis.ok && ergebnis.meldung).toContain('1024 MiB');
    expect(stand.gelesen).toBe(0);
  });

  it('zaehlt ohne angekuendigte Laenge mit und bricht kurz hinter der Grenze ab', async () => {
    const { rumpf, stand } = zaehlenderRumpf(1024 * MIB);
    const anfrage = new Request('http://hier.test/api/belege', {
      method: 'POST', body: rumpf, duplex: 'half',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
    } as RequestInit);
    const ergebnis = await belegformular(anfrage);
    expect(!ergebnis.ok && ergebnis.code).toBe('datei_zu_gross');
    expect(!ergebnis.ok && ergebnis.meldung).toContain('größer als 25 MiB');
    expect(stand.gelesen).toBeLessThan(28 * MIB);
    expect(stand.abgebrochen).toBe(true);
  });

  it('gibt eine Absage statt zu werfen, wenn der Absender mitten im Upload abbricht', async () => {
    let einmal = false;
    const rumpf = new ReadableStream<Uint8Array>({
      pull(steuerung) {
        if (einmal) return steuerung.error(new TypeError('terminated'));
        einmal = true;
        steuerung.enqueue(new Uint8Array(10));
      },
    }, { highWaterMark: 0 });
    const anfrage = new Request('http://hier.test/api/belege', {
      method: 'POST', body: rumpf, duplex: 'half',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
    } as RequestInit);
    const ergebnis = await belegformular(anfrage);
    expect(!ergebnis.ok && ergebnis.code).toBe('typ_nicht_erlaubt');
  });

  it('weist einen Rumpf ab, der kein Formular ist', async () => {
    const anfrage = new Request('http://hier.test/api/belege', {
      method: 'POST', body: '{"datei": 1}', headers: { 'content-type': 'application/json' },
    });
    const ergebnis = await belegformular(anfrage);
    expect(!ergebnis.ok && ergebnis.code).toBe('typ_nicht_erlaubt');
  });

  it('weist eine Anfrage ohne Rumpf ab', async () => {
    const ergebnis = await belegformular(new Request('http://hier.test/api/belege', { method: 'POST' }));
    expect(!ergebnis.ok && ergebnis.code).toBe('typ_nicht_erlaubt');
  });
});
