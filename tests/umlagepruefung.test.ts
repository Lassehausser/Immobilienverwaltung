// Die Pruefregeln, und ihr Schweigen.
//
// **Zwei Tests je Regel, und der zweite ist der ungewoehnliche.** Der eine ruft
// die Regel unmittelbar auf und prueft, dass sie auf ihrer Eingabe anschlaegt.
// Der andere ruft den Sammelaufruf und prueft, dass **nichts** herauskommt.
//
// Ohne den ersten waere eine stumme Regel eine ungeprueffte Regel, und die
// verrottet, bis jemand sie scharf schaltet und feststellt, dass sie nie
// gelaufen ist. Ohne den zweiten koennte eine Regel ohne geprueffte Grundlage
// unbemerkt sprechen. Beide bleiben gruen, solange der Pruefstatus
// `ungeprueft` lautet — und beide werden rot, wenn jemand das Falsche tut.
//
// Die Skala ist seit ADR 0105 `belegt`, `sekundaer`, `ungeprueft`, und scharf
// ist allein `belegt`. Die Statuszellen in docs/fachwissen/ tragen seitdem
// dieselben Woerter; die frueheren Zusagen dieser Datei hingen am Wortlaut
// `ungeprüft` mit Umlaut und haetten das Nachziehen rot gemacht.

import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KATALOG } from '../lib/katalog.ts';
import type { Praxiszeile } from '../lib/beleg/praxis.ts';
import type { GeltendePraxis } from '../lib/umlagepraxis.ts';
import {
  alleRegeln,
  beanstande,
  beanstandetJeKostenart,
  istScharf,
  KOSTENARTEN_MIT_SPANNE,
  NEIN_UNGEPRUEFT,
  REGELN,
  type Beanstandung,
  type Pruefeingabe,
  umlagewarnung,
} from '../lib/umlagepruefung.ts';

function zeile(ueber: Partial<Praxiszeile> = {}): Praxiszeile {
  return {
    kostenartText: 'Müllbeseitigung',
    kostenartCode: 'muellbeseitigung',
    schluessel: 'wohnflaeche',
    grundanteilHundertstel: null,
    schluesselText: 'Fläche',
    gesamtCent: 60_000,
    aufBlaettern: 3,
    vonBlaettern: 3,
    quelleBelegIds: ['blatt-1', 'blatt-2', 'blatt-3'],
    betraegeVollstaendig: true,
    einigkeit: { art: 'einig' },
    ...ueber,
  };
}

function eingabe(ueber: Partial<Pruefeingabe> = {}): Pruefeingabe {
  return {
    zeilen: [zeile()],
    bisher: [],
    zeitraumBis: '2023-12-31',
    erstelltAm: '2024-06-30',
    vereinbartJeKostenart: null,
    ...ueber,
  };
}

const arten = (b: Beanstandung[]) => b.map((x) => x.art);

describe('Jede Regel schlaegt auf ihrer Eingabe an', () => {
  it('nicht umlagefaehige Position verteilt', () => {
    // Die Verwaltervergütung steht im Katalog auf "nein". Wird sie trotzdem
    // nach Wohnflaeche verteilt, ist das die Beanstandung.
    const b = alleRegeln(eingabe({
      zeilen: [zeile({ kostenartText: 'Verwaltung', kostenartCode: 'verwalterverguetung' })],
    }));
    expect(arten(b)).toContain('nicht_umlagefaehig_verteilt');
    const treffer = b.find((x) => x.art === 'nicht_umlagefaehig_verteilt');
    expect(treffer && 'rechtsgrundlage' in treffer && treffer.rechtsgrundlage).toBeTruthy();
  });

  it('nicht, wenn dieselbe Position gar nicht umgelegt wird', () => {
    // Der Schluessel `nicht_umlagefaehig` sagt: sie steht auf der Abrechnung
    // und faellt dem Vermieter zu. Das ist der richtige Umgang und kein Mangel.
    const b = alleRegeln(eingabe({
      zeilen: [zeile({
        kostenartText: 'Verwaltung', kostenartCode: 'verwalterverguetung',
        schluessel: 'nicht_umlagefaehig',
      })],
    }));
    expect(arten(b)).not.toContain('nicht_umlagefaehig_verteilt');
  });

  it('Schluessel gewechselt', () => {
    const bisher: GeltendePraxis[] = [
      { kostenartCode: 'muellbeseitigung', schluessel: 'wohnflaeche', giltAbJahr: 2022 },
    ];
    const b = alleRegeln(eingabe({ zeilen: [zeile({ schluessel: 'personen' })], bisher }));
    expect(b).toContainEqual({
      art: 'schluessel_gewechselt',
      kostenart: 'Müllbeseitigung',
      kostenartCode: 'muellbeseitigung',
      bisher: 'wohnflaeche',
      jetzt: 'personen',
    });
  });

  it('Verbrauchsanteil unter der Spanne', () => {
    // Grundanteil 60 Prozent heisst Verbrauchsanteil 40 — unter den 50, die
    // § 7 Abs. 1 HeizkostenV mindestens verlangt.
    const b = alleRegeln(eingabe({
      zeilen: [zeile({
        kostenartText: 'Heizung', kostenartCode: 'heizung',
        schluessel: 'externe_abrechnung', grundanteilHundertstel: 6_000,
      })],
    }));
    expect(b).toContainEqual({
      art: 'verbrauchsanteil_ausser_spanne',
      kostenart: 'Heizung',
      kostenartCode: 'heizung',
      verbrauchsanteilHundertstel: 4_000,
    });
  });

  it('Verbrauchsanteil in der Spanne schlaegt nicht an', () => {
    // Grundanteil 30 heisst Verbrauchsanteil 70 — der obere Rand, und er ist
    // erlaubt.
    const b = alleRegeln(eingabe({
      zeilen: [zeile({
        kostenartText: 'Heizung', kostenartCode: 'heizung',
        schluessel: 'externe_abrechnung', grundanteilHundertstel: 3_000,
      })],
    }));
    expect(arten(b)).not.toContain('verbrauchsanteil_ausser_spanne');
  });

  it('Umlage ohne Vereinbarung nur bei einem ausdruecklichen Nein', () => {
    const ohne = alleRegeln(eingabe({ vereinbartJeKostenart: { muellbeseitigung: false } }));
    expect(arten(ohne)).toContain('umlage_ohne_vereinbarung');

    // Unbekannt ist nicht dasselbe wie nicht vereinbart. Heute ist es immer
    // unbekannt, weil mietverhaeltnis_kostenart totes Schema ist (ADR 0102).
    expect(arten(alleRegeln(eingabe({ vereinbartJeKostenart: null }))))
      .not.toContain('umlage_ohne_vereinbarung');
    expect(arten(alleRegeln(eingabe({ vereinbartJeKostenart: {} }))))
      .not.toContain('umlage_ohne_vereinbarung');
  });

  it('Frist abgelaufen', () => {
    const b = alleRegeln(eingabe({ zeitraumBis: '2023-12-31', erstelltAm: '2025-02-01' }));
    expect(b).toContainEqual({
      art: 'frist_abgelaufen',
      zeitraumBis: '2023-12-31',
      erstelltAm: '2025-02-01',
      fristEnde: '2024-12-31',
    });
  });

  it('Frist gewahrt, auch am letzten Tag', () => {
    expect(arten(alleRegeln(eingabe({ zeitraumBis: '2023-12-31', erstelltAm: '2024-12-31' }))))
      .not.toContain('frist_abgelaufen');
  });

  it('Frist im Schaltjahr: der 28. Februar, wie abrechnung.frist_ende (ADR 0229)', () => {
    expect(arten(alleRegeln(eingabe({ zeitraumBis: '2024-02-29', erstelltAm: '2025-02-28' }))))
      .not.toContain('frist_abgelaufen');
    expect(alleRegeln(eingabe({ zeitraumBis: '2024-02-29', erstelltAm: '2025-03-01' }))).toContainEqual({
      art: 'frist_abgelaufen',
      zeitraumBis: '2024-02-29',
      erstelltAm: '2025-03-01',
      fristEnde: '2025-02-28',
    });
  });
});

describe('Und trotzdem schweigt fast alles', () => {
  it('liefert heute allein die nicht umlagefaehige Position', () => {
    // Der Zustand aus ADR 0100, mit einer Ausnahme seit dem 2026-09-21: scharf
    // ist, was `belegt` ist, und das ist eine von fuenf Regeln -- §§ 1 und 2
    // BetrKV, im Wortlaut gelesen (Issue #87, Zeile 2). Die Verwaltung unten
    // steht im Katalog auf `nein` und wird trotzdem verteilt.
    const alles = eingabe({
      zeilen: [
        zeile({ kostenartText: 'Verwaltung', kostenartCode: 'verwalterverguetung' }),
        zeile({
          kostenartText: 'Heizung', kostenartCode: 'heizung',
          schluessel: 'externe_abrechnung', grundanteilHundertstel: 6_000,
        }),
      ],
      bisher: [{ kostenartCode: 'muellbeseitigung', schluessel: 'personen', giltAbJahr: 2022 }],
      erstelltAm: '2025-02-01',
      vereinbartJeKostenart: { verwalterverguetung: false },
    });

    // Ungefiltert schlagen mehrere an — sonst pruefte der Test nichts.
    expect(alleRegeln(alles).length).toBeGreaterThan(2);
    expect(arten(beanstande(alles))).toEqual(['nicht_umlagefaehig_verteilt']);
  });

  it('nennt sie auch je Kostenart', () => {
    expect(beanstandetJeKostenart(eingabe({
      zeilen: [zeile({ kostenartText: 'Verwaltung', kostenartCode: 'verwalterverguetung' })],
    }))).toEqual([{ kostenartCode: 'verwalterverguetung', regel: 'nicht_umlagefaehig_verteilt' }]);
  });

  /* Die Gegenprobe: eine Kostenart, deren Regel stumm ist, bleibt leer. Ohne
     diesen Fall hiesse der Test darueber nur, dass der Weg irgendetwas
     liefert. */
  it('bleibt je Kostenart leer, wo die Regel stumm ist', () => {
    expect(beanstandetJeKostenart(eingabe({
      zeilen: [zeile({
        kostenartText: 'Heizung', kostenartCode: 'heizung',
        schluessel: 'externe_abrechnung', grundanteilHundertstel: 6_000,
      })],
    }))).toEqual([]);
  });

  it('die Frist betrifft das Blatt und keine Kostenart', () => {
    // Sie taucht in der Liste je Kostenart auch dann nicht auf, wenn sie
    // scharf waere. Ein Haken an einer Kostenart waere dort die falsche Stelle.
    const b = alleRegeln(eingabe({ erstelltAm: '2025-02-01' }));
    expect(arten(b)).toContain('frist_abgelaufen');
    expect(beanstandetJeKostenart(eingabe({ erstelltAm: '2025-02-01' }))).toEqual([]);
  });
});

describe('Der Schalter und seine Fundstelle', () => {
  it('fuehrt zu jeder Beanstandungsart eine Regel', () => {
    // Den Waechter erzwingt schon der Uebersetzer ueber
    // Record<Beanstandung['art'], Regel>. Hier steht die Gegenprobe, dass keine
    // Regel ohne Grundlage dasteht.
    for (const [art, regel] of Object.entries(REGELN)) {
      expect(regel.grundlage, art).not.toBe('');
    }
  });

  it('nennt genau die Regeln, zu denen es noch keine Fachaussage gibt', () => {
    // Abzaehlbar statt vergessen.
    //
    // Bis zum 2026-09-19 standen hier zwei. `verbrauchsanteil_ausser_spanne`
    // ist herausgefallen, weil docs/fachwissen/heizkosten.md geschrieben
    // wurde -- keine Testanpassung, sondern eine neue Entscheidung (ADR 0128).
    // Uebrig bleibt `frist_abgelaufen`; docs/fachwissen/README.md fuehrt die
    // zugehoerige Datei weiterhin als "geplant und nicht vorhanden".
    const ohneFachwissen = Object.entries(REGELN)
      .filter(([, r]) => r.fachwissen === null)
      .map(([art]) => art)
      .sort();
    expect(ohneFachwissen).toEqual(['frist_abgelaufen']);
  });

  it('findet jede genannte Fundstelle wirklich', () => {
    // Eine Fundstelle, die ins Leere zeigt, ist schlechter als keine: sie sieht
    // aus wie ein Beleg.
    for (const [art, regel] of Object.entries(REGELN)) {
      if (regel.fachwissen === null) continue;
      expect(existsSync(regel.fachwissen.datei), `${art}: ${regel.fachwissen.datei}`).toBe(true);
      const inhalt = readFileSync(regel.fachwissen.datei, 'utf8');
      expect(inhalt, art).toContain(regel.fachwissen.zeile);
    }
  });

  it('laesst keine Regel sprechen, deren Fachaussage nicht belegt ist', () => {
    // **Die eigentliche Zusage dieses Tests.** Er faengt die gefaehrliche
    // Richtung: jemand schaltet im Code scharf, waehrend docs/fachwissen/
    // weiterhin `ungeprueft` oder `sekundaer` sagt. Die harmlose Richtung —
    // Fachwissen belegt, Code vergessen — laesst die Regel nur stumm bleiben.
    for (const [art, regel] of Object.entries(REGELN)) {
      if (!istScharf(regel.status)) continue;
      expect(regel.fachwissen, `${art} ist scharf, nennt aber keine Fachaussage`).not.toBeNull();
      const inhalt = readFileSync(regel.fachwissen!.datei, 'utf8');
      const zeilen = inhalt.split('\n').filter((z) => z.includes(regel.fachwissen!.zeile));
      for (const z of zeilen) {
        expect(z, `${art}: die Fachaussage steht auf ungeprueft`).not.toContain('ungeprueft');
        expect(z, `${art}: die Fachaussage steht nur auf sekundaer`).not.toContain('sekundaer');
      }
    }
  });

  it('haette Zaehne bei jeder Regel, die noch stumm ist', () => {
    // Der Test darueber greift seit dem 2026-09-21 bei einer Regel. Hier steht
    // der Nachweis, dass er dann auch etwas faende: die genannte Zeile traegt
    // wirklich `ungeprueft`. Ohne diesen Fall waere der Waechter eine Zusage,
    // die niemand geprueft hat — genau das, was AGENTS.md an jeder Regel
    // bemaengelt, zu der keine maschinelle Absicherung steht.
    for (const [art, regel] of Object.entries(REGELN)) {
      if (regel.fachwissen === null || istScharf(regel.status)) continue;
      const inhalt = readFileSync(regel.fachwissen.datei, 'utf8');
      const zeilen = inhalt.split('\n').filter((z) => z.includes(regel.fachwissen!.zeile));
      expect(zeilen.length, art).toBeGreaterThan(0);
      expect(zeilen.some((z) => z.includes('ungeprueft')), art).toBe(true);
    }
  });

  it('schaltet allein bei belegt scharf, nicht schon bei sekundaer', () => {
    // Die Schwelle, als Zusage statt als Kommentar. `sekundaer` ist mit
    // ADR 0105 dazugekommen und hatte in der alten Skala kein Gegenstueck;
    // eine Verneinung im Filter haette ihn stillschweigend scharf gestellt.
    expect(istScharf('belegt')).toBe(true);
    expect(istScharf('sekundaer')).toBe(false);
    expect(istScharf('ungeprueft')).toBe(false);
  });

  it('zaehlt die Regeln, die noch stumm sind', () => {
    // Die Zahl hier ist keine Zierde: sie faellt mit jeder gelesenen
    // Grundlage, und der Diff ist dann genau diese Zeile plus ein Wort in
    // REGELN. Am 2026-09-14 waren es fuenf; am 2026-09-21 ist
    // `nicht_umlagefaehig_verteilt` herausgefallen (Issue #87, Zeile 2).
    const stumm = Object.values(REGELN).filter((r) => r.status === 'ungeprueft');
    expect(stumm).toHaveLength(4);

    const scharf = Object.entries(REGELN)
      .filter(([, r]) => istScharf(r.status))
      .map(([art]) => art);
    expect(scharf).toEqual(['nicht_umlagefaehig_verteilt']);
  });

  /* **Der Waechter, den das Scharfschalten noetig macht.**
  
     `fachwissen` zeigt auf EINE Zeile ('Verwaltervergütung'), und deren
     Pruefstatus steht fuer alle Positionen, die der Katalog auf `nein` fuehrt.
     Wer morgen eine achte dazunimmt, macht sie scharf, ohne dass ihre
     Grundlage je angesehen wurde.
  
     Dieser Fall zaehlt die sieben ab und verlangt fuer jede eine Zeile in
     docs/fachwissen/umlage.md, die nicht `ungeprueft` und nicht `sekundaer`
     traegt. Eine achte Position macht ihn rot, und das ist der Zweck. */
  /* **Die Sammelposition Versicherung faellt ausdruecklich nicht darunter.**
     Sie steht auf `klaerung_erforderlich` und laeuft an der Regel vorbei --
     wie Heizungswartung, Hauswart und Abrechnungsdienst. Ueber eine Zeile,
     deren Inhalt unbekannt ist, laesst sich nicht sagen, der Vermieter haette
     sie nicht umlegen duerfen; in der Mehrzahl der Faelle waere der Satz
     falsch. Die Warnung traegt der Klaerungshinweis, nicht die Pruefregel.
     → ADR 0189, Issue #357 */
  it('beanstandet eine verteilte Sammelposition Versicherung nicht', () => {
    const zeilen = [zeile({
      kostenartText: 'Versicherung',
      kostenartCode: 'versicherung_gesamt',
      schluessel: 'wohnflaeche',
    })];
    expect(arten(alleRegeln(eingabe({ zeilen })))).not.toContain('nicht_umlagefaehig_verteilt');
    expect(beanstande(eingabe({ zeilen }))).toEqual([]);
  });

  it('haelt jede nicht umlagefaehige Position gegen eine belegte Fachaussage', () => {
    const nein = KATALOG.filter((k) => k.umlagefaehigkeit === 'nein');
    expect(nein.map((k) => k.code).sort()).toEqual([
      'auslagenpauschale',
      'bankgebuehren',
      'direktkosten_eigentuemer',
      'instandhaltung',
      'instandhaltungsruecklage',
      'nutzerwechselgebuehr',
      'rauchwarnmelder_miete',
      'rechtsverfolgung',
      'versicherung_nicht_umlegbar',
      'verwalterverguetung',
      'weg_jahresabrechnung',
    ]);

    const fachwissen = readFileSync('docs/fachwissen/umlage.md', 'utf8').split('\n');
    // Die ungeprueften (ADR 0319, seit Migration 0156 auch ADR 0486) haben ihren eigenen Fall darunter.
    for (const k of nein.filter((x) => !NEIN_UNGEPRUEFT.includes(x.code))) {
      const zeilen = fachwissen.filter((z) => z.startsWith(`| ${k.bezeichnung} |`));
      expect(zeilen.length, `${k.code}: Zeile in umlage.md`).toBe(1);
      expect(zeilen[0], `${k.code}: steht auf ungeprueft`).not.toContain('ungeprueft');
      expect(zeilen[0], `${k.code}: steht nur auf sekundaer`).not.toContain('sekundaer');
      expect(zeilen[0], `${k.code}: Grundlage`).toContain(k.rechtsgrundlage);
    }
  });

  /* **Die zwei auf `nein` mit ungepruefter Grundlage.** ADR 0319, Punkt 7.

     Lasse hat Auslagenpauschale und Direktkosten Eigentuemer am 2026-10-07
     als nicht umlagefaehig festgelegt, ohne dass ihre Grundlage gelesen ist.
     Sie stehen in der Fachaussage auf `ungeprueft`, und genau solange
     schweigt die Regel fuer sie. Steht ihre Zeile eines Tages auf `belegt`,
     wird dieser Fall rot und verlangt, sie aus `NEIN_UNGEPRUEFT` zu nehmen. */
  it('laesst die Regel fuer die ungeprueften Positionen auf nein schweigen', () => {
    expect([...NEIN_UNGEPRUEFT].sort()).toEqual(['auslagenpauschale', 'direktkosten_eigentuemer', 'nutzerwechselgebuehr', 'versicherung_nicht_umlegbar']);
    const fachwissen = readFileSync('docs/fachwissen/umlage.md', 'utf8').split('\n');
    for (const code of NEIN_UNGEPRUEFT) {
      const k = KATALOG.find((x) => x.code === code)!;
      expect(k.umlagefaehigkeit, code).toBe('nein');
      expect(k.standardSchluessel, code).toBe('nicht_umlagefaehig');
      const zeilen = fachwissen.filter((z) => z.startsWith(`| ${k.bezeichnung} |`));
      expect(zeilen.length, `${code}: Zeile in umlage.md`).toBe(1);
      expect(zeilen[0], `${code}: steht auf ungeprueft`).toContain('ungeprueft');
      expect(zeilen[0], `${code}: Grundlage`).toContain(k.rechtsgrundlage);

      const zeilenDerAbrechnung = [zeile({ kostenartText: k.bezeichnung, kostenartCode: code, schluessel: 'wohnflaeche' })];
      // Gerechnet wird sie, verworfen auch.
      expect(arten(alleRegeln(eingabe({ zeilen: zeilenDerAbrechnung })))).toContain('nicht_umlagefaehig_verteilt');
      expect(beanstande(eingabe({ zeilen: zeilenDerAbrechnung }))).toEqual([]);

      expect(umlagewarnung({ code, umlagefaehigkeit: 'nein', rechtsgrundlage: k.rechtsgrundlage })).toEqual({
        nie_umlagefaehig: true,
        rechtsgrundlage: { text: k.rechtsgrundlage, pruefstatus: 'ungeprueft', geprueft: false },
      });
    }
    // Die Gegenprobe: eine belegte Position bleibt scharf.
    const verwaltung = [zeile({ kostenartText: 'Verwaltervergütung', kostenartCode: 'verwalterverguetung', schluessel: 'wohnflaeche' })];
    expect(arten(beanstande(eingabe({ zeilen: verwaltung })))).toEqual(['nicht_umlagefaehig_verteilt']);
    expect(umlagewarnung({ code: 'verwalterverguetung', umlagefaehigkeit: 'nein', rechtsgrundlage: '§ 1 Abs. 2 Nr. 1 BetrKV' })
      .rechtsgrundlage?.pruefstatus).toBe('belegt');
  });

  /* **Die Grenzen, an denen das Scharfschalten am 2026-09-21 gescheitert ist.**

     Der erste Anlauf an Issue #87 Zeile 1 hat `verbrauchsanteil_ausser_spanne`
     scharf geschaltet, nachdem §§ 7, 8 und 11 HeizkostenV gelesen waren. Eine
     Gegenpruefung hat vier weitere Vorschriften gefunden, die die Spanne
     oeffnen oder aufheben -- darunter § 10, der einen vereinbarten Anteil ueber
     70 Prozent ausdruecklich unberuehrt laesst, und § 2, der das
     Zweifamilienhaus mit dem Vermieter darin vom Vorrang der Verordnung
     ausnimmt. Beides sind keine Randfaelle.

     Wer die Regel eines Tages scharf schaltet, soll an diesen Paragraphen
     nicht vorbeikommen. Faellt einer aus der Fachaussage heraus, wird es rot.
     → ADR 0152 */
  it('haelt die Grenzen der Spanne in der Fachaussage fest', () => {
    const heizkosten = readFileSync('docs/fachwissen/heizkosten.md', 'utf8');
    for (const norm of ['§ 2 HeizkostenV', '§ 7 Abs. 3', '§ 9a Abs. 2', '§ 10', '§ 11 Abs. 1']) {
      expect(heizkosten.includes(norm), `Grenze ${norm} fehlt in heizkosten.md`).toBe(true);
    }
  });
});

describe('Die Listen stimmen mit ihren anderen Orten ueberein', () => {
  it('kennt nur Kostenarten, die es im Katalog gibt', () => {
    const codes = KATALOG.map((k) => k.code);
    for (const code of KOSTENARTEN_MIT_SPANNE) expect(codes, code).toContain(code);
  });

  it('haelt die Spanne an denselben Werten wie Datenbank und Servercode', () => {
    // Migration 0001 fuehrt `check (verbrauchsanteil_heizung between 0.50 and
    // 0.70)`, lib/server/stammdaten.ts denselben Satz. Diese Regel ist die
    // dritte Stelle, und der Test ist der Grund, aus dem sie es sein darf.
    const migration = readFileSync('supabase/migrations/0001_initial_schema.sql', 'utf8');
    expect(migration).toContain('between 0.50 and 0.70');

    const knapp = alleRegeln(eingabe({
      zeilen: [zeile({
        kostenartText: 'Heizung', kostenartCode: 'heizung',
        schluessel: 'externe_abrechnung', grundanteilHundertstel: 5_000,
      })],
    }));
    expect(arten(knapp)).not.toContain('verbrauchsanteil_ausser_spanne');

    const knappDarunter = alleRegeln(eingabe({
      zeilen: [zeile({
        kostenartText: 'Heizung', kostenartCode: 'heizung',
        schluessel: 'externe_abrechnung', grundanteilHundertstel: 5_001,
      })],
    }));
    expect(arten(knappDarunter)).toContain('verbrauchsanteil_ausser_spanne');
  });
});

// --- Mehrere Kostenarten in einer Zeile (ADR 0215) ---------------------------

describe('Eine Zeile mit mehreren Kostenarten', () => {
  /* „Gerätemiete“: die Zaehlermiete ist umlagefaehig, die Miete der
     Rauchwarnmelder nach dem Katalog nicht. Beanstandet wird nur die zweite,
     als stuende sie allein (ADR 0215, Punkt 5). */
  const geraetemiete = zeile({
    kostenartText: 'Gerätemiete',
    kostenartCode: null,
    kostenartCodes: ['messgeraetemiete_kaltwasser', 'rauchwarnmelder_miete'],
    schluessel: 'wohnflaeche',
  });

  it('prueft jede Kostenart fuer sich', () => {
    const b = alleRegeln(eingabe({ zeilen: [geraetemiete] }));
    const verteilt = b.filter((x) => x.art === 'nicht_umlagefaehig_verteilt');
    expect(verteilt).toHaveLength(1);
    expect(verteilt[0]).toMatchObject({
      kostenart: 'Gerätemiete', kostenartCode: 'rauchwarnmelder_miete',
    });
  });

  it('nennt den Wechsel an der Kostenart, die gewechselt hat', () => {
    const bisher: GeltendePraxis[] = [
      { kostenartCode: 'messgeraetemiete_kaltwasser', schluessel: 'wohnflaeche', giltAbJahr: 2022 },
      { kostenartCode: 'rauchwarnmelder_miete', schluessel: 'personen', giltAbJahr: 2022 },
    ];
    const b = alleRegeln(eingabe({ zeilen: [geraetemiete], bisher }));
    expect(b.filter((x) => x.art === 'schluessel_gewechselt')).toEqual([{
      art: 'schluessel_gewechselt', kostenart: 'Gerätemiete',
      kostenartCode: 'rauchwarnmelder_miete', bisher: 'personen', jetzt: 'wohnflaeche',
    }]);
  });
});

describe('umlagewarnung: die Daten der Warnung beim Verteilen trotz „nie umlagefaehig“ (ADR 0316)', () => {
  it('bei `nein` das Kennzeichen und die Grundlage mit dem Pruefstatus des Schalters, nie anwaltlich geprueft', () => {
    const miete = KATALOG.find((k) => k.code === 'rauchwarnmelder_miete')!;
    expect(umlagewarnung(miete)).toEqual({
      nie_umlagefaehig: true,
      rechtsgrundlage: { text: miete.rechtsgrundlage, pruefstatus: REGELN.nicht_umlagefaehig_verteilt.status, geprueft: false },
    });
  });

  it('bei `nein` ohne Grundlage: Kennzeichen ja, Grundlage null', () => {
    expect(umlagewarnung({ umlagefaehigkeit: 'nein', rechtsgrundlage: '  ' })).toEqual({ nie_umlagefaehig: true, rechtsgrundlage: null });
  });

  it('bei `ja` und `klaerung_erforderlich` nichts zu warnen', () => {
    for (const k of KATALOG.filter((x) => x.umlagefaehigkeit !== 'nein')) {
      expect(umlagewarnung(k)).toEqual({ nie_umlagefaehig: false, rechtsgrundlage: null });
    }
    expect(umlagewarnung(null)).toEqual({ nie_umlagefaehig: false, rechtsgrundlage: null });
  });

  /* Punkt 3 aus #796: Lasse hat am 2026-10-06 entschieden, die Miete der
     Rauchwarnmelder bleibt nicht umlegbar, die Wartung ist umlegbar. Der
     Katalog fuehrt es so; dieser Fall haelt es fest. */
  it('Rauchwarnmelder: die Miete nie, die Wartung ja', () => {
    expect(KATALOG.find((k) => k.code === 'rauchwarnmelder_miete')?.umlagefaehigkeit).toBe('nein');
    expect(KATALOG.find((k) => k.code === 'rauchwarnmelder_wartung')?.umlagefaehigkeit).toBe('ja');
  });
});
