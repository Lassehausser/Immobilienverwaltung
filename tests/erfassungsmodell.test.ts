// Tests zu den offenen Punkten eines Hauses in der Erfassungsmaske.
//
// `offenePunkteObjekt` hatte bis zum 2026-09-19 keinen einzigen Test, obwohl
// sie eine reine Funktion ist und entscheidet, ob die Einrichtung weitergeht.
// Angelegt wurde diese Datei, als der Verbrauchsanteil aufhoerte, ein
// Pflichtfeld zu sein — eine Verhaltensaenderung ohne Test waere eine
// Behauptung gewesen.

import { describe, expect, it } from 'vitest';
import { neuesObjekt, offenePunkteObjekt, type Objekt } from '@/lib/modell';

/** Ein Haus, an dem nur noch der Verbrauchsanteil zur Debatte steht. */
function haus(aenderung: Partial<Objekt> = {}): Objekt {
  return {
    ...neuesObjekt('o1'),
    bezeichnung: 'Musterstrasse 12a',
    strasse: 'Musterstrasse',
    hausnummer: '12a',
    plz: '76133',
    ort: 'Karlsruhe',
    baujahr: '1974',
    heizungsart: 'zentral_gas',
    ...aenderung,
  };
}

const zuFeld = (o: Objekt, feld: string) =>
  offenePunkteObjekt(o).filter((p) => 'feld' in p && p.feld === feld);

describe('Der Verbrauchsanteil darf fehlen', () => {
  // Seit ADR 0128 und Migration 0045. Bis dahin hielt ein Pflichtfeld die
  // Einrichtung auf, das kein Rechenweg liest.
  it('meldet nichts, wenn beide Felder leer sind', () => {
    const o = haus({ verbrauchsanteil_heizung: '', verbrauchsanteil_warmwasser: '' });
    expect(zuFeld(o, 'verbrauchsanteil_heizung')).toEqual([]);
    expect(zuFeld(o, 'verbrauchsanteil_warmwasser')).toEqual([]);
  });

  it('gilt auch bei zentraler Heizung — gerade dort', () => {
    // Die Abfrage haengt an `hatZentraleHeizung`. Waere sie nur bei
    // Etagenheizung still, waere nichts gewonnen.
    for (const art of ['zentral_gas', 'zentral_oel', 'fernwaerme', 'waermepumpe', 'pellets'] as const) {
      const o = haus({ heizungsart: art, verbrauchsanteil_heizung: '', verbrauchsanteil_warmwasser: '' });
      expect(zuFeld(o, 'verbrauchsanteil_heizung'), art).toEqual([]);
    }
  });

  it('legt ein neues Haus ohne Vorbelegung an', () => {
    // Bis zum 2026-09-19 stand hier '70' — das obere Ende der Spanne, das wie
    // ein gesetzlicher Normalfall aussah und keiner ist.
    const neu = neuesObjekt('o2');
    expect(neu.verbrauchsanteil_heizung).toBe('');
    expect(neu.verbrauchsanteil_warmwasser).toBe('');
  });
});

describe('Steht ein Verbrauchsanteil da, wird er geprueft', () => {
  it('nimmt die Spanne von 50 bis 70 an, an beiden Enden', () => {
    for (const wert of ['50', '60', '70']) {
      const o = haus({ verbrauchsanteil_heizung: wert, verbrauchsanteil_warmwasser: wert });
      expect(zuFeld(o, 'verbrauchsanteil_heizung'), wert).toEqual([]);
    }
  });

  it('meldet, was ausserhalb der Spanne liegt', () => {
    // § 7 Abs. 1 und § 8 Abs. 1 HeizkostenV. Die Datenbank wiese es ohnehin
    // ab, aber erst beim Speichern.
    for (const wert of ['49', '71', '100', '0']) {
      const o = haus({ verbrauchsanteil_heizung: wert });
      const [p] = zuFeld(o, 'verbrauchsanteil_heizung');
      expect(p, wert).toMatchObject({ art: 'bereich', von: 50, bis: 70 });
    }
  });

  it('meldet, was keine Zahl ist', () => {
    const o = haus({ verbrauchsanteil_heizung: '70 %' });
    const [p] = zuFeld(o, 'verbrauchsanteil_heizung');
    expect(p).toMatchObject({ art: 'form', erwartet: 'zahl_ohne_prozent' });
  });

  it('prueft Heizung und Warmwasser getrennt', () => {
    // Beim Warmwasser gibt es keinen zwingenden Satz (§ 8 Abs. 1), bei der
    // Heizung in einem Fall schon — die Wahl ist also wirklich eine je Feld.
    const o = haus({ verbrauchsanteil_heizung: '50', verbrauchsanteil_warmwasser: '80' });
    expect(zuFeld(o, 'verbrauchsanteil_heizung')).toEqual([]);
    expect(zuFeld(o, 'verbrauchsanteil_warmwasser')).toHaveLength(1);
  });
});

describe('Ohne zentrale Heizung wird gar nicht gefragt', () => {
  it('schweigt bei Etagenheizung und ohne Heizung', () => {
    for (const art of ['dezentral_etagenheizung', 'keine'] as const) {
      const o = haus({ heizungsart: art, verbrauchsanteil_heizung: '', verbrauchsanteil_warmwasser: '' });
      expect(zuFeld(o, 'verbrauchsanteil_heizung'), art).toEqual([]);
    }
  });

  it('meldet auch einen unsinnigen Wert nicht, wenn es keine Heizung gibt', () => {
    const o = haus({ heizungsart: 'keine', verbrauchsanteil_heizung: '90' });
    expect(zuFeld(o, 'verbrauchsanteil_heizung')).toEqual([]);
  });
});

describe('Die Heizungsart darf fehlen', () => {
  // Seit ADR 0149 und Migration 0049. Sie steht in keinem Mietvertrag, und
  // kein Rechenweg liest sie — sie hielt das Onboarding auf, ohne etwas zu
  // tragen. Dasselbe Muster wie beim Verbrauchsanteil oben.
  it('legt ein neues Haus ohne Vorbelegung an', () => {
    // Bis zum 2026-09-21 stand hier 'zentral_gas'. Wer die Maske
    // durchgeklickt hat, hatte danach eine Gasheizung im Bestand, die er nie
    // gewaehlt hat.
    expect(neuesObjekt('o3').heizungsart).toBe('');
  });

  it('meldet sie als offenen Punkt statt das Speichern zu sperren', () => {
    const o = haus({ heizungsart: '' });
    expect(zuFeld(o, 'heizungsart')).toEqual([{ art: 'fehlt', feld: 'heizungsart' }]);
  });

  it('fragt ohne sie nicht nach dem Verbrauchsanteil', () => {
    /* Der Unterschied zu 'keine' ist der Grund, nicht das Ergebnis. Dort ist
       die Frage gegenstandslos, hier fehlt ihre Grundlage — gestellt wird sie
       in beiden Faellen nicht, denn eine Frage auf unbekannter Grundlage
       hiesse, die Antwort zu erraten. */
    const o = haus({ heizungsart: '', verbrauchsanteil_heizung: '', verbrauchsanteil_warmwasser: '' });
    expect(zuFeld(o, 'verbrauchsanteil_heizung')).toEqual([]);
    expect(zuFeld(o, 'verbrauchsanteil_warmwasser')).toEqual([]);
  });

  it('haelt leer und "keine" auseinander', () => {
    // Beide schweigen zum Verbrauchsanteil, und nur eines von beiden ist eine
    // Aussage ueber das Gebaeude. Leer wird gemeldet, 'keine' nicht.
    expect(zuFeld(haus({ heizungsart: 'keine' }), 'heizungsart')).toEqual([]);
    expect(zuFeld(haus({ heizungsart: '' }), 'heizungsart')).toHaveLength(1);
  });
});
