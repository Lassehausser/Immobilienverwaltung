// Feste Zeichen an der Blattgrenze, und die Frage, wo sie nicht reichen.
// ADR 0524, Issue #1777.
//
// Die Faelle stellen den Stapel vom 2026-11-16 nach, ohne Personenbezug:
// erfundene Texte in der Form, in der die Texterkennung sie geliefert hat.

import { describe, expect, it } from 'vitest';
import { festVerbunden, festVerbundenUeberArt, harteZeichen } from '@/lib/beleg/harte-zeichen';
import {
  fortsetzungImKopf, gehoertDazu, gleicheUeberschrift, kennung, neuerTitelNachFortsetzung, ueberschrift, MERKMALE,
  type Offenes,
} from '@/lib/beleg/gruppierung';
import { grenzsignale, type Signalblatt } from '@/lib/beleg/grenzsignale';
import {
  blaetterDerGrenzfrage, grenzfragen, offeneGrenzfragen, schluesselDerGrenzfrage, schneideAnHartenGrenzen,
  traegtNutzerzustand, verbindeNachFestenZeichen, verstoesse, GRENZFRAGE_OFFEN, type Grenzblatt,
} from '@/lib/beleg/zusammenfuegen';
import { haengeRueckseitenAn } from '@/lib/beleg/rueckseite';

const gb = (id: string, art: string | null, text: string, teil: Partial<Grenzblatt> = {}): Grenzblatt =>
  ({ id, art, lage: null, etage: null, text, ...teil });
const karte = (...b: Grenzblatt[]) => new Map(b.map((x) => [x.id, x]));
const sb = (id: string, text: string): Signalblatt => ({ id, text, datei: null, aufgenommen_am: null, erstellt_am: null, mieter: [] });
const offen = (seiten: string[], zusatz: Partial<Offenes> = {}): Offenes =>
  ({ seiten, seitenErwartet: null, kennung: null, wohnung: null, ...zusatz });

const VORDRUCK = 'Für die Unterlagen der Vermietung oder Verwaltung';

// --- Die Bausteine des Stapels ------------------------------------------------

/** Eine Vertragsseite mit fortlaufendem Paragraphen und der kleinen Fusszeile, wie gelesen. */
const vertragsseite = (paragraph: number, seite: number, von: number) =>
  `# § ${paragraph} Mietsache\n\nDie Mieterin mietet die Wohnung.\n\n# § ${paragraph + 1} Mietzeit\n\nDer Vertrag läuft auf unbestimmte Zeit.\n\nSeite ${seite} von ${von}`;

/** Die erste Seite einer Gesamtabrechnung des Messdiensts, und ihre Fortsetzung. */
const GESAMT = `Messdienst Beispiel\n# Gesamtabrechnung des Gebäudes für Heizung und Wasser 2025/2026\nAbrechnungszeitraum 01.10.2025 - 30.09.2026\nKosten\n${VORDRUCK}`;
const GESAMT_FORTSETZUNG = `# Gesamtabrechnung des\n# Gebäudes (Fortsetzung)\nAbrechnungszeitraum 01.10.2025 - 30.09.2026\nCO2-Kosten\n${VORDRUCK}`;
const INFORMATION = `# Information zur Abrechnung aller Nutzer 2025/2026\nSeite 1 von 2\nVerbrauch je Nutzer\n${VORDRUCK}`;
const INFORMATION_2 = `# Information zur Abrechnung aller Nutzer 2025/2026 (Fortsetzung)\nSeite 2 von 2\nAnteile\n${VORDRUCK}`;
const INFORMATION_3 = `# Information zur Abrechnung aller Nutzer 2025/2026 (Fortsetzung)\nBrennstoffmix\n${VORDRUCK}`;
const IHRE_INFORMATION = `# Ihre Information zur Abrechnung\n## 2025/2026\nIhre Nutzernummer 1\nVerbrauchsvergleich\n${VORDRUCK}`;

describe('Fortsetzung, Seite und Nummer am Blatt', () => {
  it('liest „Fortsetzung“ im Kopf, aber nicht den Verweis am Fuss', () => {
    expect(fortsetzungImKopf(GESAMT_FORTSETZUNG)).toBe(true);
    expect(fortsetzungImKopf(GESAMT)).toBe(false);
    expect(fortsetzungImKopf('Rechnung\nText\n\nFortsetzung auf Seite 2')).toBe(false);
    expect(fortsetzungImKopf('Brief\nFortsetzung auf Seite 2\nText')).toBe(false);
  });

  it('liest die Ueberschrift ohne Jahr, ohne Zeichen des Absenders und ohne Paragraphen', () => {
    expect(ueberschrift(IHRE_INFORMATION)).toBe('ihre information zur abrechnung');
    expect(ueberschrift(GESAMT_FORTSETZUNG)).toBe('gesamtabrechnung des gebäudes');
    expect(ueberschrift('# Minol\n# Dienstleistungsrechnung\nText')).toBe('dienstleistungsrechnung');
    expect(ueberschrift(vertragsseite(3, 2, 8))).toBeNull();
    expect(ueberschrift('Ohne Raute\nText')).toBeNull();
  });

  it('nimmt nur Nummern mit Ziffer: ein Wort hinter „Rechnungsnummer“ ist keine', () => {
    expect(kennung('Rechnungsnummer\nAuftragsnummer\nBetrag')).toBeNull();
    expect(kennung('Rechnungsnummer Auftragsnummer 2025-0042')).toBeNull();
    expect(MERKMALE.kennungenJeArt('Rechnungsnummer Auftragsnummer').rechnung).toBeNull();
    expect(kennung('Rechnungsnummer: 2025-0042')).toBe('2025-0042');
  });

  it('nennt die festen Zeichen dafuer und dagegen', () => {
    expect(harteZeichen(gb('a', 'x', GESAMT), gb('b', 'y', GESAMT_FORTSETZUNG)).dafuer).toEqual(['fortsetzung']);
    expect(harteZeichen(gb('a', 'rechnung', 'Seite 3 von 6'), gb('b', 'rechnung', 'Seite 4 von 6')))
      .toEqual({ dafuer: ['seite_folgt'], dagegen: [] });
    expect(harteZeichen(gb('a', 'mietvertrag', 'Seite 1 von 3'), gb('b', 'mietvertrag', 'Seite 2 von 9')))
      .toEqual({ dafuer: [], dagegen: ['anderes_von'] });
    expect(harteZeichen(gb('a', 'rechnung', 'Text', { rechnungsnummer: '9312-4315' }), gb('b', 'rechnung', 'Text', { rechnungsnummer: '93124315' })).dafuer)
      .toEqual(['gleiche_nummer']);
  });

  it('haelt eine verlesene Nummer fuer fraglich, die naechste Nummer derselben Reihe fuer eine andere', () => {
    const r = (nr: string) => gb(nr, 'rechnung', 'Text', { rechnungsnummer: nr });
    expect(harteZeichen(r('931254315'), r('9312554315')).dagegen).toEqual(['nummer_fast_gleich']);
    expect(harteZeichen(r('9403459256'), r('94034S9256')).dagegen).toEqual(['nummer_fast_gleich']);
    expect(harteZeichen(r('9403486357'), r('9403486358')).dagegen).toEqual(['andere_nummer']);
  });

  it('laesst dieselbe Nummer nicht vor die Art: eine Mahnung nennt die Nummer der Rechnung', () => {
    const z = harteZeichen(gb('a', 'rechnung', 'Text', { rechnungsnummer: 'R-2025-7' }), gb('b', 'mietvertrag', 'Text', { rechnungsnummer: 'R-2025-7' }));
    expect(z.dafuer).toEqual([]);
  });
});

describe('Vertrag mit acht Blaettern und falsch gelesenem „von“', () => {
  // Gedruckt steht auf jedem Blatt „Seite x von 8“; gelesen wurden 3, 9, 9, 8, 6, 6, 8, 8.
  const von = [3, 9, 9, 8, 6, 6, 8, 8];
  const seite = [1, 2, 3, 4, 5, 5, 7, 8];
  const ids = von.map((_, i) => `v${i + 1}`);
  const b = karte(...ids.map((id, i) => gb(id, 'mietvertrag', vertragsseite(2 * i + 1, seite[i], von[i]))));

  it('eine fortlaufende Seitenzahl mit anderem „von“ trennt die Regel nicht mehr; die Paragraphen tragen', () => {
    const a = gehoertDazu(offen([vertragsseite(1, 1, 3)], { seitenErwartet: 3, art: 'mietvertrag' }), vertragsseite(3, 2, 9), 'mietvertrag');
    expect(a.trenngrund).not.toBe('eigener_anfang');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('gliederung');
  });

  it('eine Seitenzahl, die nicht weiterlaeuft, trennt die Regel weiter', () => {
    const a = gehoertDazu(offen(['Seite 1 von 11'], { seitenErwartet: 11 }), 'Seite 5 von 11');
    expect(a.trenngrund).toBe('eigener_anfang');
  });

  it('fragt an jedem Schnitt, an dem sich die Zeichen widersprechen, und verbindet nicht von selbst', () => {
    // Wie das Modell am 2026-11-16 getrennt hat: 1 | 2 3 | 4 5 | 6 7 8.
    const ergebnis = [['v1'], ['v2', 'v3'], ['v4', 'v5'], ['v6', 'v7', 'v8']];
    expect(verbindeNachFestenZeichen(ergebnis, ids, b)).toEqual(ergebnis);
    const fragen = grenzfragen(ergebnis, ids, b);
    expect(fragen.map((f) => f.blaetter)).toEqual([['v1', 'v2'], ['v3', 'v4'], ['v5', 'v6']]);
    expect(fragen.every((f) => f.grund === 'zeichen_widersprechen')).toBe(true);
    expect(fragen[0].dafuer).toContain('seite_folgt_anderes_von');
    expect(fragen[0].dagegen).toEqual(['anderes_von']);
    expect(fragen[2].dagegen).toContain('seite_doppelt');
  });

  it('nach drei Antworten „ja“ ist der Vertrag ein Dokument mit acht Seiten', () => {
    let doks = [['v1'], ['v2', 'v3'], ['v4', 'v5'], ['v6', 'v7', 'v8']];
    for (const f of grenzfragen(doks, ids, b)) {
      const i = doks.findIndex((d) => d.includes(f.blaetter[0]));
      const j = doks.findIndex((d) => d.includes(f.blaetter[1]));
      doks = [...doks.slice(0, i), [...doks[i], ...doks[j]], ...doks.slice(j + 1)];
    }
    expect(doks).toEqual([ids]);
  });
});

describe('Ein Blatt mit „Fortsetzung“ und eine Folgeseite mit anderer Art', () => {
  // Die Einordnung je Blatt las die Fortsetzung der Gesamtabrechnung als eigene Abrechnung.
  const b = karte(gb('g1', 'messdienstabrechnung', GESAMT), gb('g2', 'eigene_abrechnung', GESAMT_FORTSETZUNG));

  it('die harte Grenze der Art gilt dort nicht', () => {
    expect(festVerbundenUeberArt(b.get('g1')!, b.get('g2')!)).toBe(true);
    expect(verstoesse(['g1', 'g2'], b)).toEqual([]);
  });

  it('die Regel verbindet ueber „Fortsetzung“, gleich wie das Blatt eingeordnet ist', () => {
    const a = gehoertDazu(offen([GESAMT], { art: 'messdienstabrechnung' }), GESAMT_FORTSETZUNG, 'eigene_abrechnung');
    expect(a).toMatchObject({ anschluss: true, grund: 'fortsetzung' });
  });

  it('was das Modell getrennt hat, verbindet das Ergebnis', () => {
    expect(verbindeNachFestenZeichen([['g1'], ['g2']], ['g1', 'g2'], b)).toEqual([['g1', 'g2']]);
    expect(grenzfragen([['g1', 'g2']], ['g1', 'g2'], b)).toEqual([]);
  });

  it('eine Datei, die fuer sich steht, bleibt fuer sich', () => {
    expect(verbindeNachFestenZeichen([['g1'], ['g2']], ['g1', 'g2'], b, new Set(['g2']))).toEqual([['g1'], ['g2']]);
  });
});

describe('Eine Rechnung ueber den Jahreswechsel', () => {
  const seite = (n: number, jahr: number) => gb(`s${n}`, 'rechnung', `Jahresrechnung Strom\nVerbrauch ${jahr}\nSeite ${n} von 6`, { jahr });
  // Seite 2 hat keine Folge zu Seite 3 (Seite 1 fehlt nicht, aber 2 -> 3 ist gelesen als 2 -> 3 von 6 mit Luecke nicht).
  const b = karte(seite(2, 2025), seite(3, 2025), seite(4, 2026), seite(5, 2026));

  it('das Jahr trennt nicht, wo „Seite 4 von 6“ auf „Seite 3 von 6“ folgt', () => {
    expect(verstoesse(['s3', 's4'], b)).toEqual([]);
    expect(schneideAnHartenGrenzen(['s2', 's3', 's4', 's5'], b)).toEqual([['s2', 's3', 's4', 's5']]);
  });

  it('auch nicht gegen eine Seite davor, die mit dem Jahr des Bandes rechnet', () => {
    const ohneFolge = karte(gb('s1', 'rechnung', 'Jahresrechnung Strom\nVerbrauch 2025', { jahr: 2025 }), seite(3, 2025), seite(4, 2026));
    expect(verstoesse(['s1', 's3', 's4'], ohneFolge)).toEqual([]);
  });

  it('zwei Jahresrechnungen ohne festes Zeichen bleiben getrennt', () => {
    const zwei = karte(gb('a', 'rechnung', 'Jahresrechnung Strom 2024', { jahr: 2024 }), gb('b', 'rechnung', 'Jahresrechnung Strom 2025', { jahr: 2025 }));
    expect(schneideAnHartenGrenzen(['a', 'b'], zwei)).toEqual([['a'], ['b']]);
    expect(grenzfragen([['a'], ['b']], ['a', 'b'], zwei)).toEqual([]);
  });
});

describe('Gleiche Fusszeile mit eigener Ueberschrift', () => {
  const b = karte(
    gb('i1', 'informationsblatt', INFORMATION), gb('i2', 'informationsblatt', INFORMATION_2),
    gb('i3', 'messdienstabrechnung', INFORMATION_3),
    gb('g1', 'messdienstabrechnung', GESAMT), gb('g2', 'messdienstabrechnung', GESAMT_FORTSETZUNG),
  );

  it('die Regel verbindet nicht ueber den Vordruck allein', () => {
    expect(MERKMALE.eigeneUeberschrift(INFORMATION_3, GESAMT)).toBe(true);
    const a = gehoertDazu(offen([INFORMATION_3]), GESAMT);
    expect(a.grund).not.toBe('fusszeile');
    expect(a.anschluss).toBe(false);
    expect(grenzsignale(sb('i3', INFORMATION_3), sb('g1', GESAMT)).map((s) => s.name)).not.toContain('gleiche_fusszeile');
  });

  it('ein Blatt ohne eigene Ueberschrift haengt weiter ueber den Vordruck', () => {
    const a = gehoertDazu(offen([`Erste Seite\n${VORDRUCK}`]), `Zweite Seite\n${VORDRUCK}`);
    expect(a.grund).toBe('fusszeile');
  });

  it('die Fortsetzung kommt an ihre Information, nicht an die Gesamtabrechnung danach', () => {
    // Wie das Modell am 2026-11-16: die Fortsetzung vorn an der Gesamtabrechnung.
    const ergebnis = verbindeNachFestenZeichen([['i1', 'i2'], ['i3', 'g1', 'g2']], ['i1', 'i2', 'i3', 'g1', 'g2'], b);
    expect(ergebnis).toEqual([['i1', 'i2', 'i3'], ['g1', 'g2']]);
    expect(neuerTitelNachFortsetzung(INFORMATION_3, GESAMT)).toBe(true);
  });

  it('die Rueckseitenregel (ADR 0512) haengt eine Seite mit neuem Titel nicht an eine Fortsetzung', () => {
    const r = karte(
      gb('g2', 'messdienstabrechnung', GESAMT_FORTSETZUNG, {}),
      gb('ii', 'informationsblatt', IHRE_INFORMATION),
    );
    const blaetter = new Map([...r.values()].map((x) => [x.id, { ...x, aufgenommen_am: '2026-11-16T19:10:30Z' }]));
    const dokumente = haengeRueckseitenAn([['g2'], ['ii']], ['g2', 'ii'], blaetter, new Set(['ii'])).dokumente;
    expect(dokumente).toEqual([['g2'], ['ii']]);
  });
});

describe('Was einzeln bleibt', () => {
  it('die Kuendigung vor dem Vertrag bleibt einzeln, ohne Frage', () => {
    const kuendigung = 'Anna Beispiel\nBeispielweg 1\n\nSehr geehrte Damen und Herren,\nhiermit kündige ich die Wohnung.\nMit freundlichen Grüßen';
    const b = karte(gb('v8', 'mietvertrag', vertragsseite(23, 8, 8)), gb('k', 'kuendigung', kuendigung), gb('w1', 'mietvertrag', vertragsseite(1, 1, 8)));
    const reihe = ['v8', 'k', 'w1'];
    expect(verbindeNachFestenZeichen([['v8'], ['k'], ['w1']], reihe, b)).toEqual([['v8'], ['k'], ['w1']]);
    expect(grenzfragen([['v8'], ['k'], ['w1']], reihe, b)).toEqual([]);
  });

  it('einseitige Abrechnungen je Mieterin bleiben einzeln, ohne Frage', () => {
    const abrechnung = (wohnung: string) => `# Betriebskostenabrechnung 2024\n\nSehr geehrte Frau Beispiel,\nanbei die Abrechnung.\nWohnung Nr. ${wohnung}\nMit freundlichen Grüßen`;
    const b = karte(...['1', '2', '3'].map((w) => gb(`e${w}`, 'eigene_abrechnung', abrechnung(w), { lage: `${w}. OG` })));
    const reihe = ['e1', 'e2', 'e3'];
    expect(gleicheUeberschrift(abrechnung('1'), abrechnung('2'))).toBe(true);
    expect(verbindeNachFestenZeichen([['e1'], ['e2'], ['e3']], reihe, b)).toEqual([['e1'], ['e2'], ['e3']]);
    expect(grenzfragen([['e1'], ['e2'], ['e3']], reihe, b)).toEqual([]);
  });

  it('zwei Rechnungen derselben Reihe, eine nach der anderen, ohne Frage', () => {
    const r = (id: string, nr: string) => gb(id, 'rechnung', `# Dienstleistungsrechnung\nRechnungsnummer: ${nr}`, { rechnungsnummer: nr });
    const b = karte(r('a', '9403486357'), r('b', '9403486358'));
    expect(grenzfragen([['a'], ['b']], ['a', 'b'], b)).toEqual([]);
  });
});

describe('Die Rueckfrage „Gehören diese beiden Seiten zusammen?“', () => {
  it('fragt bei derselben Ueberschrift ohne festes Zeichen, und bei einer verlesenen Nummer', () => {
    const b = karte(
      gb('i1', 'informationsblatt', IHRE_INFORMATION), gb('i2', 'messdienstabrechnung', `${IHRE_INFORMATION}\nZusätzliche Angaben`),
      gb('r1', 'rechnung', '# Dienstleistungsrechnung\nText', { rechnungsnummer: '931254315' }),
      gb('r2', 'rechnung', 'Dienstleistungsrechnung / Datum\nText', { rechnungsnummer: '9312554315' }),
    );
    const fragen = grenzfragen([['i1'], ['i2'], ['r1'], ['r2']], ['i1', 'i2', 'r1', 'r2'], b);
    expect(fragen.map((f) => [f.blaetter, f.grund])).toEqual([
      [['i1', 'i2'], 'ohne_festes_zeichen'],
      [['r1', 'r2'], 'zeichen_widersprechen'],
    ]);
  });

  it('fragt nicht, wo die beiden schon in einem Dokument stehen', () => {
    const b = karte(gb('i1', 'informationsblatt', IHRE_INFORMATION), gb('i2', 'informationsblatt', IHRE_INFORMATION));
    expect(grenzfragen([['i1', 'i2']], ['i1', 'i2'], b)).toEqual([]);
  });

  it('liegt unter einem Schluessel am Kopf und gilt nur, solange die beiden getrennt stehen', () => {
    const s = schluesselDerGrenzfrage('a', 'b');
    expect(blaetterDerGrenzfrage(s)).toEqual(['a', 'b']);
    expect(blaetterDerGrenzfrage('seiten|a')).toBeNull();
    const spalte = { [s]: { antwort: GRENZFRAGE_OFFEN, am: '2026-11-17T10:00:00Z', wert: 'ohne_festes_zeichen' } };
    const getrennt = new Map([['a', 'a'], ['b', 'b']]);
    expect(offeneGrenzfragen(spalte, (id) => getrennt.get(id))).toEqual([{ schluessel: s, blaetter: ['a', 'b'], grund: 'ohne_festes_zeichen' }]);
    expect(offeneGrenzfragen(spalte, () => 'k')).toEqual([]);
    expect(offeneGrenzfragen({ [s]: { antwort: 'ja', am: '2026-11-17T10:00:00Z' } }, (id) => getrennt.get(id))).toEqual([]);
  });

  it('zaehlt nicht als Angabe des Vermieters: sonst sperrte sie das Verbinden', () => {
    const s = schluesselDerGrenzfrage('a', 'b');
    expect(traegtNutzerzustand({ hinweis_antworten: { [s]: { antwort: GRENZFRAGE_OFFEN, am: 'x' } } })).toBe(false);
    expect(traegtNutzerzustand({ hinweis_antworten: { 'vertrag_lage_vorhanden|x': { antwort: 'andere_einheit', am: 'x' } } })).toBe(true);
  });

  it('festVerbunden verlangt ein Zeichen dafuer und keines dagegen', () => {
    expect(festVerbunden(gb('a', null, 'Seite 1 von 2'), gb('b', null, 'Seite 2 von 2'))).toBe(true);
    expect(festVerbunden(gb('a', null, 'Seite 1 von 2'), gb('b', null, '# Text (Fortsetzung)\nSeite 1 von 2'))).toBe(false);
  });
});
