// Der Hausvorschlag beim Lesen nimmt die gekennzeichnete Anschrift vor dem
// freien Text (ADR 0485, Punkt 7; #1365). Wohnt der Vermieter in einem seiner
// Objekte, steht dessen Anschrift im Briefkopf jeder Abrechnung, die er selbst
// schreibt; am 2026-11-10 bekamen so beide Abrechnungen des Laufs dieses
// Objekt `sicher` vorgeschlagen, obwohl die Felder ein anderes nannten.
// Erfundene Namen und Anschriften.

import { describe, expect, it } from 'vitest';
import { erkennungAusText, objektfrageAus, suchtextBeimLesen } from '@/lib/server/belege';
import type { Objektzeile } from '@/lib/server/wiedererkennung';

const objekt = (id: string, strasse: string, hausnummer: string, plz: string): Objektzeile => ({
  id, strasse, hausnummer, plz, ort: 'Uebungsstadt', anschrift_nr: null, bezeichnung: id,
});
/** Das Objekt, in dem der Vermieter wohnt: seine Anschrift steht im Briefkopf. */
const EIGENES = objekt('eigenes', 'Lindenallee', '7', '34117');
const ANDERES = objekt('anderes', 'Musterweg', '12', '34119');

const brief = (hausnummer: string) => 'Muster GbR · Lindenallee 7 · 34117 Uebungsstadt\n\n'
  + `Frau Erika Beispiel\nMusterweg ${hausnummer}\n34119 Uebungsstadt\n\n`
  + 'Betriebskostenabrechnung 2024\nAbrechnungszeitraum 01.01.2024 bis 31.12.2024';

/** Eine Lesung, wie das Lesen sie hat: der Text der Seite, die Felder in der Rohantwort. */
function verarbeitet(text: string, felder: Record<string, string> | null) {
  return {
    rohantwort: { pages: [{ index: 0, markdown: text }], ...(felder ? { documentAnnotation: felder } : {}) },
    sortierung: { weg: 'modell' },
    // Bei der eigenen Abrechnung steht hier nichts; ihre Werte liegen in der Rohantwort.
    gelesen: null,
    einordnung: null,
  } as unknown as Parameters<typeof suchtextBeimLesen>[0];
}

const felder = (hausnummer: string) => ({
  objekt_strasse: 'Musterweg', objekt_hausnummer: hausnummer, objekt_plz: '34119', objekt_ort: 'Uebungsstadt',
});

describe('Der Hausvorschlag beim Lesen (#1365)', () => {
  it('nennt das Objekt aus den Feldern, nicht das aus dem Briefkopf', () => {
    const v = verarbeitet(brief('12'), felder('12'));
    expect(suchtextBeimLesen(v)).toBe('Musterweg 12, 34119 Uebungsstadt');
    const z = erkennungAusText(suchtextBeimLesen(v), [EIGENES, ANDERES]);
    expect(z.erkennung?.antwort).toBe('sicher');
    expect(z.vorschlag?.objekt_id).toBe('anderes');
    // Im ganzen Text stehen beide, und es wuerde keines.
    expect(erkennungAusText(brief('12'), [EIGENES, ANDERES]).vorschlag).toBeNull();
  });

  it('schlaegt fuer ein Nachbarhaus, das nicht angelegt ist, nicht das Objekt aus dem Briefkopf vor', () => {
    const bestand = [EIGENES, objekt('reihenhaus', 'Musterweg', '12/1', '34119')];
    const v = verarbeitet(brief('12/2'), felder('12/2'));
    // So war es bis zum 2026-11-11: der ganze Text traf das eigene Objekt sicher.
    expect(erkennungAusText(brief('12/2'), bestand)).toMatchObject({ erkennung: { antwort: 'sicher' }, vorschlag: { objekt_id: 'eigenes' } });
    const z = erkennungAusText(suchtextBeimLesen(v), bestand);
    expect(z.vorschlag).toBeNull();
    expect(z.erkennung?.antwort).not.toBe('sicher');
  });

  it('sucht ohne gekennzeichnete Anschrift im ganzen Text wie bisher', () => {
    const v = verarbeitet(brief('12'), null);
    expect(suchtextBeimLesen(v)).toBe(brief('12'));
  });
});

describe('Der Satz zu einer Anschrift, die zu keinem Objekt passt (ADR 0511, #1723)', () => {
  it('nennt die Anschrift, statt zu sagen, es stehe keine da', () => {
    const f = objektfrageAus('Verbrauchsstelle: Fremdweg 3, 99999 Anderswo', null, [EIGENES]);
    expect(f.objekt_fall).toBe('keines');
    expect(f.objekt_erkennung?.satz).toBe(`Die Anschrift „${f.gelesene_anschrift}“ passt zu keinem Ihrer Objekte.`);
    expect(f.objekt_erkennung?.satz).not.toMatch(/nennt keine Anschrift/);
  });
});
