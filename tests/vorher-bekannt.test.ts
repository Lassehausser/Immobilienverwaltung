// Welche Haeuser der Vermieter sehen konnte, als er "neues Haus" waehlte
// (ADR 0416, Issue #1395). Ohne Datenbank; den Weg mit ihr pruefen die Faelle
// unter #1395 in tests/uebernahme.test.ts.

import { describe, expect, it } from 'vitest';
import { vorherBekannt } from '@/lib/server/uebernahme';

const ZU_BEGINN = [{ id: 'a' }, { id: 'b' }];

describe('vorherBekannt', () => {
  it('nimmt die Liste der Pruefseite, wenn sie eine schickt', () => {
    expect(vorherBekannt({ bekannte_objekte: ['a'] }, ZU_BEGINN)).toEqual(['a']);
  });

  it('nimmt auch eine leere Liste: die Seite kannte noch kein Haus', () => {
    expect(vorherBekannt({ bekannte_objekte: [] }, ZU_BEGINN)).toEqual([]);
  });

  it('nimmt ohne Liste, was die Anfrage zu Beginn las', () => {
    expect(vorherBekannt({}, ZU_BEGINN)).toEqual(['a', 'b']);
    expect(vorherBekannt({ bekannte_objekte: null }, ZU_BEGINN)).toEqual(['a', 'b']);
  });

  it('nimmt eine Liste mit etwas anderem als Kennungen nicht an', () => {
    expect(vorherBekannt({ bekannte_objekte: [1 as unknown as string] }, ZU_BEGINN)).toEqual(['a', 'b']);
  });
});
