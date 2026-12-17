// Das Zusammenfuegen eines gelesenen Stapels, rein. ADR 0278.
//
// Die Faelle sind dem Testlauf vom 2026-10-04 nachgebildet (Issue #652), ohne
// Namen und ohne Anschrift: ein Vertrag mit "Seite x von 11", ein Vordruck mit
// Seitennummern ohne "von", ein Erhoehungsschreiben mit Zustimmungsseite. Kein
// Modell wird gerufen; seine Antworten sind erfunden.

import { describe, expect, it } from 'vitest';
import {
  angabenDesBlatts, befundFehlendeSeiten, fehlendeSeiten, liesModellantwort, modelleingabe, schluesselDerLuecke,
  ordneUm, regelvorschlag, schneideAnHartenGrenzen, seitennummer, urteileAnschluss, verstoesse,
  wendeGrenzenAn, ANWEISUNG, ANTWORTFORM, SPRACHMODELL, VON_HAND_GELOEST,
  type Grenzblatt, type Stapelblatt,
} from '@/lib/beleg/zusammenfuegen';
import { SEITENWECHSEL } from '@/lib/beleg/gruppierung';
import { artDerEinordnung, artFuerGrenzen, urteilAus, type Artantwort } from '@/lib/beleg/art';

// --- Bausteine -------------------------------------------------------------------

/** Eine Seite eines Vertrags mit "Seite x von n" im Fuss. */
const vertragsseite = (x: number, n: number, paragraph: number) =>
  `# § ${paragraph} Abschnitt\n\nText des Vordrucks zu Paragraph ${paragraph}.\n\nSeite ${x} von ${n}`;

/** Eine Seite des alten Vordrucks: Paragraphen, unten nur die Nummer. */
const vordruckseite = (x: number, paragraphen: number[], fortsetzung = true) => [
  ...paragraphen.map((p) => `# § ${p} Abschnitt ${p}\n\nDer Mieter verpflichtet sich zu diesem Abschnitt.`),
  String(x),
  ...(fortsetzung ? [`Fortsetzung Seite ${x + 1}`] : []),
].join('\n\n');

const BRIEF = 'Beispiel GbR\n\nHerrn Max Beispiel\n\n24.04.2025\n\n# Mieterhöhung zum 01. Juli 2025\n\n'
  + 'Sehr geehrter Herr Beispiel,\n\nwir bitten Sie, einer Erhöhung der Miete zuzustimmen.';
const ZUSTIMMUNG = 'Die beiliegende Zweitschrift dient als Zustimmungserklärung.\n\nFreundliche Grüße\n\n'
  + 'Erika Beispiel\n\nEinverstanden\n\nDatum: 23.05.2025\n\nMax Beispiel';

const blatt = (id: string, text: string, art: string | null): Stapelblatt => ({ id, text, art });

// --- Seitennummern und fehlende Seiten -------------------------------------------

describe('Die Seitennummer einer Seite ohne "von"', () => {
  it('liest "Fortsetzung Seite 9" als Seite 8', () => {
    expect(seitennummer('# § 20 Kaution\n\nText.\n\n8 Fortsetzung Seite 9')).toBe(8);
  });

  it('liest eine Zeile, die nur die Zahl traegt, am Rand der Seite', () => {
    expect(seitennummer('# § 2 Mietzeit\n\nDas Mietverhältnis beginnt.\n\n2')).toBe(2);
    expect(seitennummer('- 3 -\n\n# § 4 Miete\n\nText.')).toBe(3);
  });

  it('liest keine Zahl mitten im Text und keine Betraege', () => {
    expect(seitennummer('Erster.\n\nZweiter.\n\nDritter.\n\nVierter.\n\n4\n\nFünfter.\n\nSechster.\n\nSiebter.\n\nAchter.')).toBeNull();
    expect(seitennummer('Die Kaution beträgt\n\n1.800,00')).toBeNull();
    expect(seitennummer('Kosten\n\n120')).toBeNull();
  });
});

describe('Fehlende Seiten', () => {
  it('nennt die angekuendigte Seite, die kein Blatt traegt (Seite 1 bis 10 von 11)', () => {
    const seiten = Array.from({ length: 10 }, (_, i) => vertragsseite(i + 1, 11, i + 1));
    expect(fehlendeSeiten(seiten)).toEqual({ art: 'fehlen', seiten: [11] });
    expect(befundFehlendeSeiten(seiten)).toEqual({
      feld: 'seiten', gewicht: 'leicht', herkunft: 'blatt_unvollstaendig',
      text: 'Laut den Seitenzahlen fehlt Seite 11.',
    });
  });

  it('nennt die Luecke zwischen fortlaufenden Seitennummern (1, 2, 3, 8, 9 -> 4 bis 7)', () => {
    const seiten = [
      vordruckseite(1, [1]), vordruckseite(2, [2]), vordruckseite(3, [3]),
      vordruckseite(8, [20, 21, 22, 23]), vordruckseite(9, [23], false),
    ];
    expect(fehlendeSeiten(seiten)).toEqual({ art: 'fehlen', seiten: [4, 5, 6, 7] });
    expect(befundFehlendeSeiten(seiten)?.text).toBe('Laut den Seitenzahlen fehlen die Seiten 4 bis 7.');
  });

  it('meldet nichts, wenn so viele Seiten da sind wie angekuendigt, auch wenn eine Zahl nicht gelesen ist', () => {
    const seiten = [vertragsseite(1, 3, 1), '# § 2 Abschnitt\n\nOhne lesbare Seitenzahl.', vertragsseite(3, 3, 3)];
    expect(fehlendeSeiten(seiten)).toBeNull();
  });

  it('nennt nur die Anzahl, wenn nicht jede Seite eine Zahl traegt', () => {
    const seiten = [vertragsseite(1, 5, 1), '# § 2 Abschnitt\n\nOhne Zahl.', vertragsseite(4, 5, 4)];
    expect(fehlendeSeiten(seiten)).toEqual({ art: 'zu_wenige', angekuendigt: 5, erfasst: 3 });
    expect(befundFehlendeSeiten(seiten)?.text).toBe('Laut Seitenangabe hat das Dokument 5 Seiten, erfasst sind 3.');
  });

  it('nimmt keine Luecke an, wo eine Seite ohne Nummer dazwischen liegt', () => {
    expect(fehlendeSeiten([vordruckseite(1, [1]), 'Seite ohne Zahl, Anlage.', vordruckseite(3, [3])])).toBeNull();
  });

  it('nimmt keine Luecke an, wenn die Nummern nicht aufsteigen', () => {
    expect(fehlendeSeiten([vordruckseite(3, [3]), vordruckseite(1, [1])])).toBeNull();
  });

  it('teilt die Seiten einer Datei am Seitenwechsel', () => {
    const datei = [1, 2, 4].map((x) => vordruckseite(x, [x])).join(`\n${SEITENWECHSEL}\n`);
    expect(fehlendeSeiten([datei])).toEqual({ art: 'fehlen', seiten: [3] });
  });

  it('zaehlt mehrere Luecken auf', () => {
    const seiten = [1, 3, 4, 6, 7, 8, 12].map((x) => vordruckseite(x, [x], false));
    expect(befundFehlendeSeiten(seiten)?.text).toBe('Laut den Seitenzahlen fehlen die Seiten 2, 5 und 9 bis 11.');
  });

  it('meldet bei einem Blatt ohne jede Zahl nichts', () => {
    expect(befundFehlendeSeiten([BRIEF, ZUSTIMMUNG])).toBeNull();
  });
});

describe('Fehlende Seiten am Sprung der Paragraphen (ADR 0446, Punkt 14)', () => {
  /** Eine Seite des alten Vordrucks ohne jede Seitenzahl. */
  const ohneZahl = (...paragraphen: number[]) => paragraphen
    .map((p) => `# § ${p} Abschnitt ${p}\n\nDer Mieter verpflichtet sich zu diesem Abschnitt.`).join('\n\n');
  const amVertrag = { paragraphen: true };

  it('nennt die Seite, nach der die Gliederung springt', () => {
    const seiten = [ohneZahl(1, 2), ohneZahl(3), ohneZahl(5, 6)];
    expect(fehlendeSeiten(seiten, amVertrag)).toEqual({ art: 'paragraphen', spruenge: [{ nach: 2, von: 3, auf: 5 }] });
    expect(befundFehlendeSeiten(seiten, amVertrag)?.text)
      .toBe('Nach Seite 2 fehlt vermutlich eine Seite: die Paragraphen springen dort von § 3 auf § 5.');
  });

  it('gilt nur am Mietvertrag', () => {
    expect(fehlendeSeiten([ohneZahl(1, 2), ohneZahl(3), ohneZahl(5, 6)])).toBeNull();
  });

  it('zaehlt mehrere Spruenge auf', () => {
    const seiten = [ohneZahl(1), ohneZahl(3), ohneZahl(4), ohneZahl(7)];
    expect(befundFehlendeSeiten(seiten, amVertrag)?.text)
      .toBe('Nach den Seiten 1 und 3 fehlt vermutlich je eine Seite: die Paragraphen springen dort.');
  });

  it('nimmt eine Fortsetzung desselben Paragraphen und den naechsten nicht als Luecke', () => {
    expect(fehlendeSeiten([ohneZahl(1, 2), ohneZahl(2, 3), ohneZahl(4)], amVertrag)).toBeNull();
  });

  it('hoert auf, wo die Gliederung neu anfaengt, und behaelt, was davor sprang', () => {
    expect(fehlendeSeiten([ohneZahl(1, 2), ohneZahl(3), ohneZahl(1), ohneZahl(5)], amVertrag)).toBeNull();
    expect(fehlendeSeiten([ohneZahl(1, 2), ohneZahl(5), ohneZahl(1), ohneZahl(9)], amVertrag))
      .toEqual({ art: 'paragraphen', spruenge: [{ nach: 1, von: 2, auf: 5 }] });
  });

  it('vergleicht nur benachbarte Seiten, die beide Paragraphen tragen', () => {
    expect(fehlendeSeiten([ohneZahl(1, 2), 'Anlage ohne Gliederung.', ohneZahl(5)], amVertrag)).toBeNull();
  });

  it('gilt nicht, wo eine Seite eine Seitenzahl traegt', () => {
    expect(fehlendeSeiten([vordruckseite(1, [1]), vordruckseite(2, [5])], amVertrag)).toBeNull();
  });

  it('liest einen Verweis mitten im Satz nicht als Gliederung', () => {
    expect(fehlendeSeiten([ohneZahl(1), 'Text nach § 9 BGB und weiter.', ohneZahl(2)], amVertrag)).toBeNull();
  });
});

describe('Der Schluessel einer Luecke (ADR 0446, Punkt 13)', () => {
  it('haengt an der Luecke selbst', () => {
    expect(schluesselDerLuecke({ art: 'fehlen', seiten: [4, 5] })).toBe('seiten|fehlen:4,5');
    expect(schluesselDerLuecke({ art: 'zu_wenige', angekuendigt: 11, erfasst: 10 })).toBe('seiten|zu_wenige:11:10');
    expect(schluesselDerLuecke({ art: 'paragraphen', spruenge: [{ nach: 2, von: 3, auf: 5 }] }))
      .toBe('seiten|paragraphen:2:3>5');
  });

  it('aendert sich, wenn eine andere Seite fehlt', () => {
    expect(schluesselDerLuecke({ art: 'fehlen', seiten: [4] }))
      .not.toBe(schluesselDerLuecke({ art: 'fehlen', seiten: [4, 5] }));
  });
});

// --- Der Vorschlag der Regeln ----------------------------------------------------

describe('Der Vorschlag der Regeln', () => {
  it('verbindet einen Vertrag ueber "Seite x von n"', () => {
    const stapel = [1, 2, 3].map((x) => blatt(`v${x}`, vertragsseite(x, 3, x), x === 1 ? 'mietvertrag' : 'sonstiges'));
    const vorschlag = regelvorschlag(stapel);
    expect(vorschlag).toHaveLength(1);
    expect(vorschlag[0].blaetter).toEqual(['v1', 'v2', 'v3']);
    expect(vorschlag[0].gruende).toEqual({ v2: 'seitenangabe', v3: 'seitenangabe' });
  });

  it('ordnet einen rueckwaerts abgelegten Vertrag wieder richtig (ADR 0115)', () => {
    const stapel = [3, 2, 1].map((x) => blatt(`v${x}`, vertragsseite(x, 3, x), 'mietvertrag'));
    expect(regelvorschlag(stapel).map((d) => d.blaetter)).toEqual([['v1', 'v2', 'v3']]);
  });

  it('trennt den alten Vordruck dort, wo vier Seiten fehlen', () => {
    // Ueber 1 -> 2 -> 3 traegt die Gliederung, ebenso 8 -> 9 ("§ 23 ...
    // (Fortsetzung)"); zwischen 3 und 8 laeuft nichts weiter. Genau diese
    // Grenze kann keine Regel ueberbruecken.
    const stapel = [
      blatt('e1', vordruckseite(1, [1]), 'mietvertrag'),
      blatt('e2', vordruckseite(2, [2]), 'sonstiges'),
      blatt('e3', vordruckseite(3, [3]), 'sonstiges'),
      blatt('e8', vordruckseite(8, [20, 21, 22, 23]), 'sonstiges'),
      blatt('e9', vordruckseite(9, [23], false), 'sonstiges'),
    ];
    expect(regelvorschlag(stapel).map((d) => d.blaetter)).toEqual([['e1', 'e2', 'e3'], ['e8', 'e9']]);
  });

  it('haengt ein Erhoehungsschreiben nicht an einen Vertrag (ADR 0218)', () => {
    const stapel = [
      blatt('v1', vertragsseite(1, 2, 1), 'mietvertrag'),
      blatt('v2', vertragsseite(2, 2, 2), 'mietvertrag'),
      blatt('b1', BRIEF, 'mietanpassung'),
      blatt('b2', ZUSTIMMUNG, 'informationsblatt'),
    ];
    expect(regelvorschlag(stapel).map((d) => d.blaetter)).toEqual([['v1', 'v2'], ['b1', 'b2']]);
  });

  it('verbindet die Zustimmungsseite nicht, wenn sie vor ihrem Brief abgelegt ist', () => {
    // So im Lauf vom 2026-10-04: die zweite Seite kam vor der ersten.
    const stapel = [blatt('b2', ZUSTIMMUNG, 'informationsblatt'), blatt('b1', BRIEF, 'mietanpassung')];
    expect(regelvorschlag(stapel).map((d) => d.blaetter)).toEqual([['b2'], ['b1']]);
  });

  it('faellt dasselbe Urteil wie das Lesen, Blatt fuer Blatt', () => {
    // `urteileAnschluss` ist der Kern von `sucheAnschluss`; der Vorschlag ruft
    // ihn mit allem, was vor dem Blatt liegt.
    const vorher = [{
      id: 'v1', teil_von: null, seite: 1, seiten_erwartet: 2, geltende_art: 'mietvertrag',
      anschluss_grund: null, vom_nutzer_geprueft: false,
    }];
    const urteil = urteileAnschluss(vorher, new Map([['v1', vertragsseite(1, 2, 1)]]), vertragsseite(2, 2, 2), 'sonstiges');
    expect(urteil.anschluss).toMatchObject({ kopfId: 'v1', seite: 2, grund: 'seitenangabe', vorne: false });
  });

  it('bietet einen bestaetigten oder abgespaltenen Kopf nicht an', () => {
    const texte = new Map([['v1', vertragsseite(1, 2, 1)]]);
    for (const kopf of [
      { vom_nutzer_geprueft: true, anschluss_grund: null },
      { vom_nutzer_geprueft: false, anschluss_grund: VON_HAND_GELOEST },
    ]) {
      const vorher = [{ id: 'v1', teil_von: null, seite: 1, seiten_erwartet: 2, geltende_art: 'rechnung', ...kopf }];
      expect(urteileAnschluss(vorher, texte, vertragsseite(2, 2, 2), null).anschluss).toBeNull();
    }
  });

  it('ordnet um wie bisher (ordneUm ist aus dokument.ts hierher gezogen)', () => {
    const neu = ordneUm([
      { id: 'kopf', seite: 1, text: vertragsseite(2, 3, 2) },
      { id: 'neu', seite: null, text: '# § 1 Mietsache\n\nVermietet wird.' },
    ], 'neu');
    expect(neu).toEqual({ reihenfolge: ['neu', 'kopf'], seitenErwartet: 3 });
  });
});

// --- Was das Modell bekommt ------------------------------------------------------

describe('Was das Modell bekommt', () => {
  const stapel = [blatt('a', vertragsseite(1, 2, 1), 'mietvertrag'), blatt('b', BRIEF, 'mietanpassung')];
  const eingabe = modelleingabe(
    stapel.map((b) => ({
      id: b.id, datei: `${b.id}.heic`, art: b.art, text: b.text,
      gelesen: b.id === 'a'
        ? { einheit_lage: 'OG', vermieter: 'Beispiel GbR', mieter: [{ vorname: 'Max', nachname: 'Beispiel' }], mietbeginn: '2010-06-01' }
        : null,
    })),
    regelvorschlag(stapel),
  );
  const daten = JSON.parse(eingabe.nachricht);

  it('gibt jedem Blatt eine kurze Kennung und kennt den Weg zurueck', () => {
    expect([...eingabe.kennungen.entries()]).toEqual([['B01', 'a'], ['B02', 'b']]);
    expect(daten.blaetter.map((b: { kennung: string }) => b.kennung)).toEqual(['B01', 'B02']);
  });

  it('nennt Art, Seitenangabe, Wohnung, Parteien, Datum und Text, aber keine Datei selbst', () => {
    expect(daten.blaetter[0]).toMatchObject({
      datei: 'a.heic', art: 'mietvertrag', seitenangabe: 'Seite 1 von 2', wohnung: 'OG',
      parteien: ['Beispiel GbR', 'Max Beispiel'], datum: '2010-06-01',
    });
    expect(daten.blaetter[0].text).toContain('Seite 1 von 2');
    expect(eingabe.nachricht).not.toMatch(/base64|data:image/);
  });

  it('gibt den Vorschlag der Regeln mit seinen Gruenden mit', () => {
    expect(daten.vorschlag_der_regeln).toEqual([
      { blaetter: ['B01'], verbunden_ueber: {} },
      { blaetter: ['B02'], verbunden_ueber: {} },
    ]);
  });

  it('kuerzt eine lange Seite auf Anfang und Ende', () => {
    const lang = `ANFANG ${'x'.repeat(10_000)} ENDE`;
    const e = modelleingabe([{ id: 'l', datei: null, art: null, text: lang, gelesen: null }], []);
    const text = JSON.parse(e.nachricht).blaetter[0].text as string;
    expect(text.length).toBeLessThan(3100);
    expect(text.startsWith('ANFANG')).toBe(true);
    expect(text.endsWith('ENDE')).toBe(true);
  });

  it('sagt dem Modell die Regeln, die Lasse festgelegt hat, und dass es nicht rechnet', () => {
    expect(ANWEISUNG).toContain('Nie in ein Dokument gehören: Blätter verschiedener Wohnungen');
    expect(ANWEISUNG).toContain('starkes Zeichen');
    expect(ANWEISUNG).toContain('Mieterhöhung');
    expect(ANWEISUNG).toContain('Du rechnest nichts');
    expect(ANTWORTFORM.schema.required).toEqual(['dokumente']);
  });

  it('liest Parteien in den Formen der Frageboegen', () => {
    expect(angabenDesBlatts({ lieferant: 'Beispiel Heizung', rechnungsdatum: '2025-01-02' }))
      // `briefdatum` seit ADR 0392: nur das Datum eines Schreibens.
      // `rechnungsnummer` und `rechnungsdatum` seit ADR 0492, Punkt 8: fuer die Bindung „gleiche Rechnung“.
      .toEqual({
        lage: null, etage: null, parteien: ['Beispiel Heizung'], datum: '2025-01-02', mieter: [], jahr: null, briefdatum: null,
        rechnungsnummer: null, rechnungsdatum: '2025-01-02', lieferant: 'Beispiel Heizung',
      });
    expect(angabenDesBlatts(null)).toEqual({
      lage: null, etage: null, parteien: [], datum: null, mieter: [], jahr: null, briefdatum: null, rechnungsnummer: null, rechnungsdatum: null, lieferant: null,
    });
  });
});

describe('Die Antwort des Modells', () => {
  const kennungen = new Map([['B01', 'a'], ['B02', 'b'], ['B03', 'c']]);

  it('wird genommen, wenn jede Kennung genau einmal vorkommt', () => {
    const antwort = JSON.stringify({ dokumente: [{ blaetter: ['B01', 'B03'], grund: 'x' }, { blaetter: ['B02'], grund: 'y' }] });
    expect(liesModellantwort(antwort, kennungen)).toEqual({ ok: true, dokumente: [['a', 'c'], ['b']] });
  });

  it('wird abgelehnt, wenn sie ein Blatt vergisst, doppelt nennt oder erfindet', () => {
    const fall = (dokumente: unknown) => liesModellantwort({ dokumente }, kennungen);
    expect(fall([{ blaetter: ['B01', 'B02'] }])).toMatchObject({ ok: false, grund: 'Die Antwort nennt 2 von 3 Blättern.' });
    expect(fall([{ blaetter: ['B01', 'B01'] }, { blaetter: ['B02', 'B03'] }])).toMatchObject({ ok: false });
    expect(fall([{ blaetter: ['B01', 'B02', 'B03', 'B09'] }])).toMatchObject({ ok: false });
    expect(fall([{ blaetter: [] }, { blaetter: ['B01', 'B02', 'B03'] }])).toMatchObject({ ok: false });
  });

  it('wird abgelehnt, wenn sie kein JSON ist oder keine Dokumente nennt', () => {
    expect(liesModellantwort('Das sind zwei Dokumente.', kennungen)).toMatchObject({ ok: false });
    expect(liesModellantwort({ ergebnis: [] }, kennungen)).toMatchObject({ ok: false });
  });
});

// --- Die harten Grenzen ----------------------------------------------------------

describe('Die harten Grenzen', () => {
  const g = (id: string, art: string | null, lage: string | null = null, text = ''): Grenzblatt =>
    ({ id, art, lage, etage: null, text });
  const blaetter = new Map([
    ['og1', g('og1', 'mietvertrag', 'Obergeschoss')],
    ['og2', g('og2', 'sonstiges')],
    ['eg1', g('eg1', 'mietvertrag', 'EG')],
    ['eg2', g('eg2', 'sonstiges')],
    ['br1', g('br1', 'mietanpassung')],
    ['br2', g('br2', 'informationsblatt')],
  ].map(([id, b]) => [id as string, b as Grenzblatt]));

  it('lassen ein stimmiges Dokument des Modells, wie es ist', () => {
    const regel = [['eg1'], ['eg2']];
    const ergebnis = wendeGrenzenAn([['eg1', 'eg2']], regel, blaetter);
    expect(ergebnis).toEqual({ dokumente: [['eg1', 'eg2']], verstoesse: [] });
  });

  it('trennen zwei Wohnungen an einer Grenze der Regeln, und nur dort', () => {
    const regel = [['og1', 'og2'], ['eg1'], ['eg2']];
    const ergebnis = wendeGrenzenAn([['og1', 'og2', 'eg1', 'eg2']], regel, blaetter);
    // Zwischen eg1 und eg2 verstoesst nichts: dort bleibt, was das Modell sagt.
    expect(ergebnis.dokumente).toEqual([['og1', 'og2'], ['eg1', 'eg2']]);
    expect(ergebnis.verstoesse).toContainEqual({ grenze: 'wohnung', blaetter: ['og1', 'eg1'] });
  });

  it('lassen einen Vertrag ganz, wenn das Modell nur die Mieterhoehung davorstellt', () => {
    // Der Fall der Probe vom 2026-10-05: in der Reihenfolge der Ablage haben
    // die Regeln den Vertrag gar nicht verbunden. Geschnitten wird einmal,
    // zwischen Zustimmungsseite und Vertrag, und nicht an jeder Grenze.
    const regel = [['br1'], ['br2'], ['og1'], ['og2']];
    const ergebnis = wendeGrenzenAn([['br1', 'br2', 'og1', 'og2']], regel, blaetter);
    expect(ergebnis.dokumente).toEqual([['br1', 'br2'], ['og1', 'og2']]);
  });

  it('nehmen den Vorschlag der Regeln, wenn ein Dokument des Modells mehr als einen Schnitt braucht', () => {
    // "Alles ein Dokument": dem Modell ist an diesem Dokument nicht zu trauen.
    const regel = [['og1', 'og2'], ['eg1', 'eg2'], ['br1', 'br2']];
    const ergebnis = wendeGrenzenAn([['og1', 'og2', 'eg1', 'eg2', 'br1', 'br2']], regel, blaetter);
    expect(ergebnis.dokumente).toEqual([['og1', 'og2'], ['eg1', 'eg2'], ['br1', 'br2']]);
  });

  it('schneiden unmittelbar vor dem Verstoss, wo die Regeln keine Grenze haben', () => {
    const regel = [['og1', 'og2', 'eg1']];
    expect(wendeGrenzenAn([['og1', 'og2', 'eg1']], regel, blaetter).dokumente).toEqual([['og1', 'og2'], ['eg1']]);
  });

  it('legen eine Mieterhoehung nie in einen Vertrag, auch derselben Wohnung', () => {
    // Der wahrscheinlichste Fehler des Modells im Pruefall: das Schreiben des
    // OG hinter seinem Vertrag.
    const regel = [['og1', 'og2'], ['br1', 'br2']];
    const ergebnis = wendeGrenzenAn([['og1', 'og2', 'br1', 'br2']], regel, blaetter);
    expect(ergebnis.dokumente).toEqual([['og1', 'og2'], ['br1', 'br2']]);
    // Die Einordnung allein ist keine unbedingte Grenze (Lasse, 2026-10-05):
    // ohne Erhoehungsschreiben am Text bleibt es die Art gegen den Kopf.
    expect(ergebnis.verstoesse.map((v) => v.grenze)).toEqual(['art']);
  });

  it('lassen verbunden, was die Regeln selbst verbunden haben, auch ueber verschiedene Arten', () => {
    // ADR 0218: die gedruckte Seitenangabe schlaegt die Art — auch eine Seite,
    // die die Einordnung allein als Mietanpassung liest (Lasse, 2026-10-05).
    expect(verstoesse(['og1', 'br1'], blaetter, new Map([['og1', 0], ['br1', 0]]))).toEqual([]);
  });

  it('schneiden auch ein Dokument der Regeln, das zwei Wohnungen nennt', () => {
    expect(schneideAnHartenGrenzen(['og1', 'og2', 'eg1', 'eg2'], blaetter)).toEqual([['og1', 'og2'], ['eg1', 'eg2']]);
  });

  it('erkennen verschiedene Wohnungsnummern im Text', () => {
    const b = new Map([
      ['w1', g('w1', 'eigene_abrechnung', null, 'Abrechnung Wohnung Nr. 1')],
      ['w2', g('w2', 'eigene_abrechnung', null, 'Abrechnung Wohnung Nr. 2')],
    ]);
    expect(verstoesse(['w1', 'w2'], b)).toEqual([{ grenze: 'wohnung', blaetter: ['w1', 'w2'] }]);
  });

  it('nennt den Grund des Modells sprachmodell', () => {
    expect(SPRACHMODELL).toBe('sprachmodell');
  });
});

// --- Durchsicht vom 2026-10-05: die neuen "Darf nicht" -----------------------------

import {
  abrechnungsjahr, grenzenDesStapels, istErhoehungsblatt, istPdf, nachlesestand, ordneNachSeiten, ordneStapel,
  traegtNutzerzustand, HOECHSTENS_BLAETTER, NACHLESEN_GESCHEITERT, type Nachleselesung,
} from '@/lib/beleg/zusammenfuegen';
import { nameVonHand } from '@/lib/beleg/benennung';

const gb = (id: string, art: string | null, text: string, teil: Partial<Grenzblatt> = {}): Grenzblatt =>
  ({ id, art, lage: null, etage: null, text, ...teil });
const karte = (...b: Grenzblatt[]) => new Map(b.map((x) => [x.id, x]));
const RECHNUNG = (nr: string) => `Beispiel Stadtwerke\nRechnung\nRechnungsnummer: ${nr}\nGesamtbetrag 120,00 EUR`;

describe('Durchsicht: die harten Grenzen', () => {
  it('(1) zwei Rechnungen verschiedener Nummer nie in einem Dokument', () => {
    const b = karte(gb('r1', 'rechnung', RECHNUNG('2025-0001')), gb('r2', 'rechnung', RECHNUNG('2025-0002')),
      gb('r3', 'rechnung', RECHNUNG('2025-0003')));
    const ergebnis = wendeGrenzenAn([['r1', 'r2', 'r3']], [['r1'], ['r2'], ['r3']], b);
    expect(ergebnis.dokumente).toEqual([['r1'], ['r2'], ['r3']]);
    expect(ergebnis.verstoesse.map((v) => v.grenze)).toContain('kennung');
  });

  it('(1) Abrechnungen derselben Art aus verschiedenen Jahren nie in einem Dokument', () => {
    const H = (j: string) => `Hausgeldabrechnung ${j}\nWohnung 12\nZeitraum 01.01.${j} - 31.12.${j}`;
    expect(abrechnungsjahr(H('2022'))).toBe(2022);
    expect(abrechnungsjahr('Der Mietvertrag beginnt am 01.07.1998.')).toBeNull();
    const b = karte(gb('h1', 'hausgeldabrechnung', H('2022')), gb('h2', 'hausgeldabrechnung', H('2023')));
    expect(wendeGrenzenAn([['h1', 'h2']], [['h1'], ['h2']], b).dokumente).toEqual([['h1'], ['h2']]);
  });

  it('(2) dieselbe gedruckte Seitennummer zweimal: Schnitt (Fall G, EG-Seiten am OG-Vertrag)', () => {
    const b = karte(
      gb('og1', 'mietvertrag', '# Mietvertrag\n\nSeite 1 von 3', { lage: 'Obergeschoss' }),
      gb('og2', 'sonstiges', '# § 2\n\nSeite 2 von 3'),
      gb('og3', 'sonstiges', '# § 3\n\nSeite 3 von 3'),
      gb('eg2', 'sonstiges', '# § 2 Mietzeit\n\nDas Mietverhältnis beginnt.\n\n2'),
    );
    const ergebnis = wendeGrenzenAn([['og1', 'og2', 'og3', 'eg2']], [['og1', 'og2', 'og3'], ['eg2']], b);
    expect(ergebnis.dokumente).toEqual([['og1', 'og2', 'og3'], ['eg2']]);
    expect(ergebnis.verstoesse).toContainEqual({ grenze: 'seite_doppelt', blaetter: ['og2', 'eg2'] });
  });

  it('(3) ein Zustimmungs- oder Erhoehungsblatt nie in einem Vertrag (Fall F), wie auch immer eingeordnet', () => {
    const zustimmung = 'Die beiliegende Zweitschrift dient als Zustimmungserklärung.\n\nFreundliche Grüße\n\nEinverstanden\n\nDatum: 23.5.2025';
    expect(istErhoehungsblatt(zustimmung)).toBe(true);
    expect(istErhoehungsblatt('# § 2 Mietzeit\n\nDer Vermieter ist berechtigt, alle Mieterhöhungen vorzunehmen.')).toBe(false);
    const b = karte(
      gb('og1', 'mietvertrag', '# Mietvertrag\n\nSeite 1 von 2'), gb('og2', 'sonstiges', '# § 2\n\nSeite 2 von 2'),
      gb('zu', 'informationsblatt', zustimmung),
    );
    // Auch die Regeln duerfen es nicht: die Grenze ist unbedingt.
    expect(wendeGrenzenAn([['og1', 'og2', 'zu']], [['og1', 'og2', 'zu']], b).dokumente).toEqual([['og1', 'og2'], ['zu']]);
    expect(schneideAnHartenGrenzen(['og1', 'og2', 'zu'], b)).toEqual([['og1', 'og2'], ['zu']]);
  });

  it('haelt Blaetter verschiedener Haeuser auseinander, und ein zugeordnetes von einem ohne Haus', () => {
    const b = karte(gb('a', 'rechnung', 'Blatt a.', { objekt_id: 'o1' }), gb('b', 'rechnung', 'Blatt b.', { objekt_id: null }));
    expect(verstoesse(['a', 'b'], b).map((v) => v.grenze)).toContain('objekt');
  });
});

describe('Zweite Durchsicht: harte Grenzen nie ueberstimmbar (D, F)', () => {
  const RN = (rn: string | null, kn: string | null) =>
    ['Beispiel Stadtwerke', rn ? `Rechnungsnummer: ${rn}` : '', kn ? `Kundennummer: ${kn}` : '', 'Positionen'].join('\n');

  it('vergleicht nur Nummern derselben Art (D)', () => {
    // Seite 1 traegt Rechnungs- und Kundennummer, Seite 2 nur die Kundennummer:
    // eine Rechnung. Vorher galt die erste gefundene Nummer, und die Grenze schnitt.
    const b = karte(gb('r1', 'rechnung', RN('2025-0001', 'K-77001')), gb('r2', 'rechnung', RN(null, 'K-77001')));
    expect(verstoesse(['r1', 'r2'], b)).toEqual([]);
    // Zwei Rechnungen desselben Kunden: verschiedene Rechnungsnummern.
    const c = karte(gb('r1', 'rechnung', RN('2025-0001', 'K-77001')), gb('r3', 'rechnung', RN('2025-0002', 'K-77001')));
    expect(verstoesse(['r1', 'r3'], c).map((v) => v.grenze)).toEqual(['kennung']);
    // Rechnungsnummer gegen Kundennummer ist kein Widerspruch.
    const d = karte(gb('x', 'rechnung', RN('2025-0001', null)), gb('y', 'rechnung', RN(null, 'K-1234')));
    expect(verstoesse(['x', 'y'], d)).toEqual([]);
  });

  it('nimmt den Wirtschaftsplan nicht als Abrechnungsjahr (D)', () => {
    expect(abrechnungsjahr('Hausgeldabrechnung 2024\nWohnung 12')).toBe(2024);
    expect(abrechnungsjahr('Wirtschaftsplan 2025\nGesamtkosten')).toBeNull();
    expect(abrechnungsjahr('Wirtschaftsplan 2025\nZeitraum 01.01.2025 - 31.12.2025')).toBeNull();
    expect(abrechnungsjahr('Hausgeldabrechnung 2024 mit Wirtschaftsplan 2025')).toBe(2024);
    const b = karte(
      gb('a', 'hausgeldabrechnung', 'Hausgeldabrechnung 2024\nZeitraum 01.01.2024 - 31.12.2024'),
      gb('w', 'hausgeldabrechnung', 'Wirtschaftsplan 2025\nZeitraum 01.01.2025 - 31.12.2025'),
    );
    expect(verstoesse(['a', 'w'], b)).toEqual([]);
  });

  it('schneidet Kennung, doppelte Seite und Jahr auch dort, wo die Regeln verbunden haben (F)', () => {
    // Lasse, 2026-10-05: harte Grenzen sind nie ueberstimmbar — auch nicht
    // durch den Vorschlag der Regeln und nicht im Rueckfall auf sie.
    const b = karte(
      gb('r1', 'rechnung', RN('2025-0001', null)), gb('r2', 'rechnung', RN('2025-0002', null)),
      gb('p1', 'mietvertrag', '# § 2 Mietzeit\n\nDas Mietverhaeltnis beginnt.\n\n2'),
      gb('p2', 'mietvertrag', '# § 3 Miete\n\nDie Miete ist im Voraus zu zahlen.\n\n2'),
      gb('h1', 'hausgeldabrechnung', 'Hausgeldabrechnung 2022'), gb('h2', 'hausgeldabrechnung', 'Hausgeldabrechnung 2023'),
    );
    const gemeinsam = new Map([['r1', 0], ['r2', 0], ['p1', 1], ['p2', 1], ['h1', 2], ['h2', 2]]);
    expect(verstoesse(['r1', 'r2'], b, gemeinsam).map((v) => v.grenze)).toEqual(['kennung']);
    expect(verstoesse(['p1', 'p2'], b, gemeinsam).map((v) => v.grenze)).toEqual(['seite_doppelt']);
    expect(verstoesse(['h1', 'h2'], b, gemeinsam).map((v) => v.grenze)).toEqual(['zeitraum']);
    expect(schneideAnHartenGrenzen(['r1', 'r2'], b)).toEqual([['r1'], ['r2']]);
    expect(schneideAnHartenGrenzen(['p1', 'p2'], b)).toEqual([['p1'], ['p2']]);
    expect(schneideAnHartenGrenzen(['h1', 'h2'], b)).toEqual([['h1'], ['h2']]);
    // Nur die Art bleibt eine Grenze gegen das Modell: was die Regeln ueber eine
    // Seitenangabe verbunden haben, bleibt verbunden (ADR 0218).
    const art = karte(gb('v', 'rechnung', 'Seite 1 von 2'), gb('s', 'mietvertrag', 'Seite 2 von 2'));
    expect(verstoesse(['v', 's'], art, new Map([['v', 0], ['s', 0]]))).toEqual([]);
    expect(verstoesse(['v', 's'], art).map((v) => v.grenze)).toEqual(['art']);
  });
});

describe('Dritte Durchsicht: Vertrag und Mieterhoehung (Lasse, 2026-10-05)', () => {
  const seite = (n: number, extra = '') => `# § ${n * 2 - 1} Abschnitt\n\nText des Vertrags.${extra}\n\n# § ${n * 2} Abschnitt\n\nWeiter.\n\nSeite ${n} von 6`;
  const vertrag = (art3: string) => karte(...[1, 2, 3, 4, 5, 6].map((n) => gb(`v${n}`, n === 1 ? 'mietvertrag'
    : n === 3 ? art3 : 'sonstiges', seite(n, n === 3 ? '\n\nDie Miete erhoeht sich jaehrlich (Staffelmiete).' : ''))));
  const ids = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'];

  it('laesst einen sechsseitigen Vertrag ganz, dessen Seite 3 allein als Mietanpassung eingeordnet ist', () => {
    const b = vertrag('mietanpassung');
    // Mit dem Modell, und die Regeln haben die Seiten getrennt (Reihenfolge der Ablage).
    expect(wendeGrenzenAn([ids], ids.map((id) => [id]), b)).toEqual({ dokumente: [ids], verstoesse: [] });
    // Im Rueckfall auf die Regeln.
    expect(schneideAnHartenGrenzen(ids, b)).toEqual([ids]);
    // Nur ueber die Paragraphenfolge, ohne Seitenangabe.
    const ohne = new Map([...b].map(([id, x]) => [id, { ...x, text: x.text.replace(/\n\nSeite \d von 6/, '') }]));
    expect(wendeGrenzenAn([ids], ids.map((id) => [id]), ohne).dokumente).toEqual([ids]);
  });

  it('trennt ein Erhoehungsschreiben am Text vom Vertrag, auch wenn die Regeln es anhaengen', () => {
    const brief = 'Sehr geehrte Frau Beispiel,\n\nwir bitten um Ihre Zustimmung zur Mieterhöhung ab dem 01.07.2025.\n\nMit freundlichen Grüßen';
    const b = new Map([...vertrag('sonstiges'), ['e', gb('e', 'mietanpassung', brief)]]);
    expect(istErhoehungsblatt(brief)).toBe(true);
    expect(schneideAnHartenGrenzen([...ids, 'e'], b)).toEqual([ids, ['e']]);
    expect(wendeGrenzenAn([[...ids, 'e']], [[...ids, 'e']], b).dokumente).toEqual([ids, ['e']]);
  });
});

describe('Zweite Durchsicht: was nachzulesen ist (B)', () => {
  const l = (beleg_id: string, erstellt_am: string, teil: Partial<Nachleselesung> = {}): Nachleselesung =>
    ({ beleg_id, herkunft: 'modell', fehler: null, erstellt_am, vorschlag: { form: 'mietvertrag' }, ...teil });

  it('nennt die Blaetter mit anderem Fragebogen und gibt nach drei Fehlversuchen auf', () => {
    const lesungen = [
      l('k', '01'), l('b', '02', { herkunft: 'nur-eingeordnet', vorschlag: null }),
      l('k', '03', { herkunft: 'zusammengefuehrt' }),
    ];
    expect(nachlesestand(['k', 'b'], 'mietvertrag', lesungen)).toEqual({ falsch: ['b'], aufgegeben: [], zuRichten: false });
    const fehl = (n: string) => l('b', n, { herkunft: 'nachlesen', vorschlag: null, fehler: `${NACHLESEN_GESCHEITERT}abgesagt` });
    expect(nachlesestand(['k', 'b'], 'mietvertrag', [...lesungen, fehl('04'), fehl('05')]).falsch).toEqual(['b']);
    // Nach dem dritten: aufgegeben. Die Abschrift der eigenen Lesung ist neuer als
    // die vereinigte, also ist am Kopf noch etwas zu richten.
    const drei = [...lesungen, fehl('04'), fehl('05'), fehl('06'), l('b', '07', { herkunft: 'nur-eingeordnet', vorschlag: null })];
    expect(nachlesestand(['k', 'b'], 'mietvertrag', drei)).toEqual({ falsch: [], aufgegeben: ['b'], zuRichten: true });
    // Mit einer neuen vereinigten Lesung ist nichts mehr offen.
    expect(nachlesestand(['k', 'b'], 'mietvertrag', [...drei, l('k', '08', { herkunft: 'zusammengefuehrt' })]))
      .toEqual({ falsch: [], aufgegeben: ['b'], zuRichten: false });
  });

  it('richtet ein Blatt fuer sich, das noch die vereinigte Lesung traegt', () => {
    const lesungen = [l('k', '01'), l('k', '02', { herkunft: 'zusammengefuehrt' })];
    expect(nachlesestand(['k'], 'mietvertrag', lesungen).zuRichten).toBe(true);
    expect(nachlesestand(['k'], 'mietvertrag', [lesungen[0]]).zuRichten).toBe(false);
  });
});

describe('Durchsicht: Reihenfolge und Kopf', () => {
  it('(7) Kopf eines Modelldokuments ist die niedrigste gedruckte Seite (Fall H: Seite 5 zuerst)', () => {
    const texte = new Map([1, 2, 3, 4, 5].map((n) => [`s${n}`, `# § ${n}\n\nSeite ${n} von 5`]));
    expect(ordneNachSeiten(['s5', 's1', 's2', 's3', 's4'], texte)).toEqual(['s1', 's2', 's3', 's4', 's5']);
  });

  it('laesst Blaetter ohne Zahl, wo das Modell sie hinstellt: der Brief bleibt vor seiner Zustimmung', () => {
    const texte = new Map([['brief', BRIEF], ['zu', ZUSTIMMUNG]]);
    expect(ordneNachSeiten(['brief', 'zu'], texte)).toEqual(['brief', 'zu']);
  });

  it('ordnet einen gemischten Stapel: Fotos nach Aufnahmezeit, jede PDF fuer sich dahinter', () => {
    const z = (id: string, aufgenommen_am: string | null, erstellt_am: string, endung = 'heic') =>
      ({ id, aufgenommen_am, erstellt_am, datei_pfad: `n/eingang/${id}.${endung}` });
    const { reihenfolge, fuerSich } = ordneStapel([
      z('pdf', null, '2026-10-04T18:43:57Z', 'pdf'), z('f2', '2026-09-18T17:47:40Z', '2026-10-04T18:43:31Z'),
      z('f1', '2026-09-18T17:47:30Z', '2026-10-04T18:43:50Z'),
    ]);
    expect(reihenfolge.map((x) => x.id)).toEqual(['f1', 'f2', 'pdf']);
    expect([...fuerSich].map((x) => x.id)).toEqual(['pdf']);
    // Nur PDF: wie bisher nach Ablagezeit, und keines steht fuer sich.
    expect(ordneStapel([z('b', null, '2026-10-04T18:44:00Z', 'pdf'), z('a', null, '2026-10-04T18:43:00Z', 'pdf')])
      .fuerSich.size).toBe(0);
  });

  it('erkennt den gemischten Stapel an der PDF, nicht an einer fehlenden Aufnahmezeit (zweite Durchsicht)', () => {
    // Ein Bildschirmfoto ohne EXIF in einem reinen Fotostapel: wie bisher gilt
    // fuer alle Fotos die Ablagezeit (ADR 0088), und keines steht fuer sich.
    const z = (id: string, aufgenommen_am: string | null, erstellt_am: string, endung = 'jpg') =>
      ({ id, aufgenommen_am, erstellt_am, datei_pfad: `n/eingang/${id}.${endung}` });
    const nurFotos = ordneStapel([
      z('f1', '2026-09-18T17:47:30Z', '2026-10-04T18:43:31Z'), z('bild', null, '2026-10-04T18:43:40Z', 'png'),
      z('f2', '2026-09-18T17:47:40Z', '2026-10-04T18:43:50Z'),
    ]);
    expect(nurFotos.reihenfolge.map((x) => x.id)).toEqual(['f1', 'bild', 'f2']);
    expect(nurFotos.fuerSich.size).toBe(0);
    // Mit einer PDF dazu: die Fotos nach ihrer einen Uhr (hier die Ablagezeit,
    // weil eines keine Aufnahmezeit traegt), die PDF dahinter und fuer sich.
    const gemischt = ordneStapel([
      z('pdf', null, '2026-10-04T18:43:00Z', 'pdf'), z('f2', '2026-09-18T17:47:40Z', '2026-10-04T18:43:50Z'),
      z('bild', null, '2026-10-04T18:43:40Z', 'png'), z('f1', '2026-09-18T17:47:30Z', '2026-10-04T18:43:31Z'),
    ]);
    expect(gemischt.reihenfolge.map((x) => x.id)).toEqual(['f1', 'bild', 'f2', 'pdf']);
    expect([...gemischt.fuerSich].map((x) => x.id)).toEqual(['pdf']);
    // Ohne Pfad zaehlt der Dateiname.
    expect(istPdf({ datei_pfad: null, original_dateiname: 'Vertrag.PDF' })).toBe(true);
    expect(istPdf({ datei_pfad: null, original_dateiname: 'IMG_1.HEIC' })).toBe(false);
  });

  it('eine PDF neben Fotos sucht in den Regeln keinen Anschluss', () => {
    const stapel = [blatt('v1', vertragsseite(1, 2, 1), 'mietvertrag'), { ...blatt('pdf', vertragsseite(2, 2, 2), 'mietvertrag'), fuer_sich: true }];
    expect(regelvorschlag(stapel).map((d) => d.blaetter)).toEqual([['v1'], ['pdf']]);
  });
});

describe('Durchsicht: Schutz, Groesse, Antwort, Name', () => {
  it('(6) schuetzt, was der Vermieter angefasst oder die Software uebernommen hat', () => {
    expect(traegtNutzerzustand({ automatisch_uebernommen_am: '2026-10-05T09:00:00Z' })).toBe(true);
    expect(traegtNutzerzustand({ entwurf: { lieferant: 'x' } })).toBe(true);
    expect(traegtNutzerzustand({ hinweis_antworten: { a: 1 } })).toBe(true);
    expect(traegtNutzerzustand({ hinweis_antworten: {} })).toBe(false);
    // Ein weggeklickter Hinweis auf eine fehlende Seite ist keine Angabe am Dokument (ADR 0446).
    expect(traegtNutzerzustand({ hinweis_antworten: { 'seiten|fehlen:4': { antwort: 'weggeklickt', am: 'x' } } })).toBe(false);
    expect(traegtNutzerzustand({
      hinweis_antworten: { 'seiten|fehlen:4': { antwort: 'weggeklickt', am: 'x' }, 'vertrag_lage_vorhanden|1': { antwort: 'andere_einheit', am: 'x' } },
    })).toBe(true);
    expect(traegtNutzerzustand({ anschluss_grund: 'zusammengefuegt' })).toBe(true);
    expect(traegtNutzerzustand({ anschluss_grund: 'seitenangabe' })).toBe(false);
  });

  it('(8) sagt, wann die Eingabe zu gross fuer das Modell ist', () => {
    const viele = Array.from({ length: HOECHSTENS_BLAETTER + 1 }, (_, i) => ({ id: `x${i}`, datei: null, art: null, text: 'Zeile', gelesen: null }));
    expect(modelleingabe(viele, []).zuGross).toBe('61 Blätter, höchstens 60 gehen an das Modell.');
    const lang = Array.from({ length: 60 }, (_, i) => ({ id: `y${i}`, datei: null, art: null, text: 'Zeile\n'.repeat(700), gelesen: null }));
    expect(modelleingabe(lang, []).zuGross).toMatch(/Zeichen, höchstens 200000/);
  });

  it('nimmt JSON im Codezaun und Kennungen in Kleinschreibung an', () => {
    const k = new Map([['B01', 'a'], ['B02', 'b']]);
    expect(liesModellantwort('```json\n{"dokumente":[{"blaetter":["B01","b02"],"grund":"x"}]}\n```', k))
      .toEqual({ ok: true, dokumente: [['a', 'b']] });
  });

  it('(10) weist einen Namen mit Umkehr- oder Nullbreitenzeichen ab', () => {
    expect(nameVonHand('Vertrag‮txt')).toMatchObject({ ok: false });
    expect(nameVonHand('Ver​trag')).toMatchObject({ ok: false });
    expect(nameVonHand('﻿Vertrag')).toMatchObject({ ok: false });
  });

  it('gibt dem Modell je Grenze Signale, Summe und harte Grenzen', () => {
    const b = [
      { ...gb('a', 'mietvertrag', 'Text\n\nSeite 1 von 2'), datei: 'IMG_0001.HEIC', aufgenommen_am: null, erstellt_am: null, mieter: [] },
      { ...gb('b', 'sonstiges', 'Text\n\nSeite 2 von 2'), datei: 'IMG_0002.HEIC', aufgenommen_am: null, erstellt_am: null, mieter: [] },
    ];
    const grenzen = grenzenDesStapels(b);
    expect(grenzen).toEqual([{
      zwischen: ['a', 'b'], summe: 6, hart: [],
      signale: [
        { name: 'seitenangabe_passt', richtung: 'zusammen', gewicht: 5, wert: 'Seite 1 -> 2 von 2' },
        { name: 'dateinummer_laeuft', richtung: 'zusammen', gewicht: 1, wert: '1 -> 2' },
      ],
    }]);
    const daten = JSON.parse(modelleingabe(b.map((x) => ({ id: x.id, datei: x.datei, art: x.art, text: x.text, gelesen: null })), [], grenzen).nachricht);
    expect(daten.gewichte_fassung).toBe('2026-10-05');
    expect(daten.grenzen[0]).toMatchObject({ zwischen: ['B01', 'B02'], summe: 6, nie_zusammen: [] });
  });
});

/* Kein Abspalten nur wegen der Regel (ADR 0321 Punkt 2; Entscheidung im Rahmen
   der ADR nach der Durchsicht vom 2026-10-07). Die letzte Seite einer
   fotografierten eigenen Abrechnung traegt fuer sich das Muster der Regel:
   keine Kostenaufstellung, aber eine neue Vorauszahlung ab Stichtag. Fuer das
   Grenzsignal "andere Art" zaehlt dort die Art vor der Regel. */
describe('Ein Blatt, das erst die Regel zur Mietanpassung macht', () => {
  const urteil = (ueber: Partial<Artantwort>) => urteilAus({
    dokumentart: 'eigene_abrechnung', absender_rolle: 'vermieter', empfaenger_rolle: 'mieter',
    kostenaufstellung: true, aenderung_ab_stichtag: false, objekt_anschrift: null, begruendung: '', ...ueber,
  });
  const einordnungen = {
    s1: { dokumentart: 'eigene_abrechnung', textmodell: urteil({}) },
    s2: { dokumentart: 'eigene_abrechnung', textmodell: urteil({}) },
    s3: { dokumentart: 'informationsblatt', textmodell: urteil({ kostenaufstellung: false, aenderung_ab_stichtag: true }) },
  };
  const texte = {
    s1: 'Betriebskostenabrechnung 2024\nGrundsteuer 312,00\nMüllabfuhr 188,00',
    s2: 'Wasser 240,00\nHausstrom 60,00\nSumme Ihr Anteil 800,00',
    s3: 'Nachzahlung 200,00 EUR\nIhre Vorauszahlung beträgt ab 01.01.2026 neu 120,00 EUR monatlich.',
  };
  const blaetter = (artVon: (e: unknown) => string | null) => (['s1', 's2', 's3'] as const).map((id, i) => ({
    ...gb(id, artVon(einordnungen[id]), texte[id]),
    datei: `IMG_000${i + 1}.HEIC`, aufgenommen_am: null, erstellt_am: null, mieter: [],
  }));

  it('ist fuer das Dokument eine Mietanpassung, fuer die Grenze eine eigene Abrechnung', () => {
    expect(einordnungen.s3.textmodell.regel).toBe(true);
    expect(artDerEinordnung(einordnungen.s3)).toBe('mietanpassung');
    expect(artFuerGrenzen(einordnungen.s3)).toBe('eigene_abrechnung');
    expect(artFuerGrenzen(einordnungen.s1)).toBe('eigene_abrechnung');
  });

  it('loest im dreiseitigen Fotostapel das Grenzsignal Artwechsel nicht aus', () => {
    const b = blaetter(artFuerGrenzen);
    expect(verstoesse(['s1', 's2', 's3'], karte(...b)).map((v) => v.grenze)).not.toContain('art');
    expect(grenzenDesStapels(b).flatMap((g) => g.hart)).not.toContain('art');
  });

  it('haette es mit der Art nach der Regel ausgeloest', () => {
    // Die Gegenprobe: ohne diese Ausnahme schnitte die harte Grenze `art` die
    // letzte Seite gegen das Modell ab.
    const b = blaetter(artDerEinordnung);
    expect(verstoesse(['s1', 's2', 's3'], karte(...b)).map((v) => v.grenze)).toContain('art');
  });
});
