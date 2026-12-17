// Die Routen der Liste bekannter Namen mit einer Kennung, die keine ist
// (ADR 0389, Durchsicht von C1, Befund 10): 404 und `name_nicht_gefunden`,
// nicht 500 aus der Datenbank. Geprueft ohne Datenbank: der Client darf gar
// nicht gefragt werden.

import { describe, expect, it } from 'vitest';
import { aendereBekanntenNamen, entferneBekanntenNamen } from '@/lib/server/bekannte-namen';
import { STATUS } from '@/lib/vertrag';
import type { Angemeldet } from '@/lib/server/supabase';

const ohneDatenbank = {
  client: { from: () => { throw new Error('Die Datenbank darf nicht gefragt werden.'); } },
  benutzerId: 'nutzer',
} as unknown as Angemeldet;

describe('Eine Kennung, die keine ist', () => {
  it('ist ein Eintrag, den es nicht gibt', async () => {
    for (const id of ['abc', '1', '00000000-0000-0000-0000-00000000000g', '']) {
      expect(await entferneBekanntenNamen(ohneDatenbank, id)).toMatchObject({ ok: false, code: 'name_nicht_gefunden', kennung: 'gibt_es_nicht_mehr' });
      expect(await aendereBekanntenNamen(ohneDatenbank, id, { rolle: 'fremd' })).toMatchObject({ ok: false, code: 'name_nicht_gefunden' });
    }
    expect(STATUS.name_nicht_gefunden).toBe(404);
  });
});
