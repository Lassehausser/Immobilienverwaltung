// Eine Kennung im Pfad, die keine uuid ist, gibt es nicht: 404 statt 500.
// Gesamtpruefung 2026-10-19, DELETE /api/objekte/[id].

import { describe, expect, it } from 'vitest';
import { alsUnbekannteKennung, antwortFehler, fehler } from '@/lib/server/supabase';

const roh = (wert: string) => fehler('serverfehler', `Objekt lesen: invalid input syntax for type uuid: "${wert}"`);

describe('alsUnbekannteKennung', () => {
  it('sagt bei einer Kennung im Pfad, dass es den Gegenstand nicht gibt', () => {
    expect(alsUnbekannteKennung(roh('abc'), '/api/objekte/abc')).toMatchObject({
      code: 'objekt_nicht_gefunden', kennung: 'gibt_es_nicht_mehr', werte: { gegenstand: 'objekt' },
      meldung: 'Dieses Objekt gibt es nicht mehr.',
    });
  });

  it('nimmt den Gegenstand aus dem Abschnitt vor dem Wert', () => {
    const id = '0b6f1f4e-0000-4000-8000-000000000000';
    expect(alsUnbekannteKennung(roh('x'), `/api/abrechnungen/${id}/dokumente/x`))
      .toMatchObject({ code: 'position_nicht_gefunden', werte: { gegenstand: 'mietverhaeltnis' } });
    expect(alsUnbekannteKennung(roh('x'), '/api/objekte/x/miete/2025'))
      .toMatchObject({ code: 'objekt_nicht_gefunden', werte: { gegenstand: 'objekt' } });
    expect(alsUnbekannteKennung(roh('x'), '/api/belege/x')).toMatchObject({ code: 'beleg_nicht_gefunden' });
  });

  it('liest den Pfad entschluesselt', () => {
    expect(alsUnbekannteKennung(roh('a b'), '/api/einheiten/a%20b'))
      .toMatchObject({ code: 'objekt_nicht_gefunden', werte: { gegenstand: 'einheit' } });
  });

  it('laesst ein falsches uuid-Feld im Rumpf als das stehen, was es war', () => {
    const id = '0b6f1f4e-0000-4000-8000-000000000000';
    expect(alsUnbekannteKennung(roh('kaputt'), `/api/objekte/${id}`)).toBeNull();
  });

  it('laesst andere Fehler und unbekannte Abschnitte stehen', () => {
    expect(alsUnbekannteKennung(fehler('serverfehler', 'timeout'), '/api/objekte/abc')).toBeNull();
    expect(alsUnbekannteKennung(fehler('rumpf_ungueltig', 'invalid input syntax for type uuid: "abc"'), '/api/objekte/abc'))
      .toBeNull();
    expect(alsUnbekannteKennung(roh('abc'), '/api/ausgang/abc/freigabe')).toBeNull();
  });

  it('kennt seit dem 2026-10-21 auch die Mietanpassung', () => {
    expect(alsUnbekannteKennung(roh('abc'), '/api/mietanpassungen/abc/zustimmung')).toMatchObject({
      code: 'beleg_nicht_gefunden', werte: { gegenstand: 'mietanpassung' },
      meldung: 'Diese Mietanpassung gibt es nicht mehr.',
    });
  });
});

describe('antwortFehler mit unbekannter Kennung', () => {
  it('antwortet 404 mit dem Satz aus dem Katalog und ohne die rohe Meldung', async () => {
    const antwort = antwortFehler(roh('abc'), new Request('http://localhost/api/objekte/abc', { method: 'DELETE' }));
    expect(antwort.status).toBe(404);
    const rumpf = await antwort.json();
    expect(rumpf).toMatchObject({ code: 'objekt_nicht_gefunden', meldung: 'Dieses Objekt gibt es nicht mehr.' });
    expect(JSON.stringify(rumpf)).not.toContain('invalid input syntax');
  });

  it('bleibt ohne Anfrage ein Serverfehler', () => {
    expect(antwortFehler(roh('abc')).status).toBe(500);
  });
});
