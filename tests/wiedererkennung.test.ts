// Haus und Wohnung wiedererkennen, der Anschluss an den Bestand. ADR 0213.
//
// Ohne Datenbank: `zuordnungAusBestand` und `zuordnungszeilen` bekommen einen
// fertigen Bestand. Was sie gegen eine echte Datenbank tun, steht in
// tests/uebernahme.test.ts.

import { describe, expect, it } from 'vitest';
import {
  erkenneHaus, hauskandidatenAus, hinweiseZurZuordnung, ladeHauskandidaten, mehrereHaeuserZumVertrag, mieterName,
  passendeAus, personenDesVertrags, zuordnungAusBestand, zuordnungszeilen, type Objektzeile,
} from '@/lib/server/wiedererkennung';
import type { Angemeldet } from '@/lib/server/supabase';
import type { Einheit, Mietverhaeltnis, Objekt } from '@/lib/vertrag';

function mv(id: string, beginn: string, ende: string | null, vorname: string, nachname: string): Mietverhaeltnis {
  return { id, beginn, ende, hauptmieter: { vorname, nachname } } as unknown as Mietverhaeltnis;
}

function einheit(id: string, bezeichnung: string, etage: string | null, mvs: Mietverhaeltnis[] = []): Einheit {
  return { id, bezeichnung, etage, mietverhaeltnisse: mvs } as unknown as Einheit;
}

function haus(id: string, strasse: string, hausnummer: string, plz: string, einheiten: Einheit[]): Objekt {
  return { id, strasse, hausnummer, plz, ort: 'Stuttgart', einheiten } as unknown as Objekt;
}

const BESTAND: Objekt[] = [
  haus('brakoni', 'Brakonistraße', '5', '12345', [
    einheit('ug', 'UG', null, [mv('max', '2019-01-01', null, 'Max', 'Muster')]),
    einheit('eg', 'EG links', null),
  ]),
  haus('linden', 'Lindenstraße', '14', '40213', []),
];

/** Die Felder eines gelesenen Vertrags, wie der Vorschlag sie fuehrt. */
function felder(werte: Record<string, string | null>) {
  return Object.fromEntries(Object.entries(werte).map(([k, w]) => [k, { wert: w }]));
}

const GELESEN = felder({
  objekt_strasse: 'Barkomistrasse', objekt_hausnummer: '5', objekt_plz: '12345', objekt_ort: 'Stuttgart',
  einheit_bezeichnung: 'Untergeschoss', einheit_etage: null,
  beginn: '2026-06-01', ende: null, mieter_vorname: 'Anna', mieter_nachname: 'Beispiel',
});

describe('Der Vorschlag fuer Haus und Wohnung aus dem Bestand', () => {
  it('erkennt Haus und Wohnung und sagt, was mit dem Vormieter geschieht', () => {
    const z = zuordnungAusBestand(BESTAND, GELESEN, '2026-09-28');
    expect(z.objekt).toMatchObject({ objekt_id: 'brakoni', ungefaehr: true });
    expect(z.einheit).toMatchObject({
      einheit_id: 'ug',
      satz: 'Die Lage „Untergeschoss“ passt zur vorhandenen Einheit „UG“.',
      zusammenlegung: {
        art: 'anhaengen',
        aendert: true,
        vorgaenger: { id: 'max', ende_neu: '2026-05-31' },
        satz: 'Aktuell: Anna Beispiel, seit dem 01.06.2026. Vorher: Max Muster, bis zum 31.05.2026.',
      },
    });
  });

  it('schlaegt ohne passendes Haus auch keine Wohnung vor', () => {
    const z = zuordnungAusBestand(BESTAND, { ...GELESEN, objekt_hausnummer: { wert: '7' } }, '2026-09-28');
    expect(z).toMatchObject({ objekt: null, einheit: null });
    // Seit Issue #729 (ADR 0294) mit Erkennung. Eine andere Hausnummer ist
    // beim Vertrag ein anderes Haus und kein Kandidat (Lasse, 2026-10-06).
    expect(z.erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: null, sonst: 'neu_anlegen' });
  });

  it('plant keine Zusammenlegung fuer eine Wohnung ohne Mieter', () => {
    const z = zuordnungAusBestand(BESTAND, { ...GELESEN, einheit_bezeichnung: { wert: 'EG li.' } }, '2026-09-28');
    expect(z.einheit).toMatchObject({ einheit_id: 'eg', zusammenlegung: null });
  });
});

describe('Die Messzeilen einer Uebernahme', () => {
  const vorher = zuordnungAusBestand(BESTAND, GELESEN, '2026-09-28');

  it('haelt eine bestaetigte Zuordnung fest', () => {
    const [h, w] = zuordnungszeilen(BESTAND, GELESEN, vorher, {
      objekt: BESTAND[0], objekt_neu: null, einheit: BESTAND[0].einheiten[0], einheit_neu: null,
    });
    expect(h).toMatchObject({
      art: 'haus', gelesen: 'Barkomistrasse 5, 12345 Stuttgart', vorgeschlagen: 'Brakonistraße 5, 12345 Stuttgart',
      gewaehlt: 'Brakonistraße 5, 12345 Stuttgart', eingegeben: null, ausgang: 'bestaetigt', fehler_name: 2,
    });
    expect(h.grund).toBe('Straße bis auf zwei Buchstaben gleich. Hausnummer und Postleitzahl stimmen überein.');
    expect(w).toMatchObject({
      art: 'wohnung', gelesen: 'Untergeschoss', vorgeschlagen: 'UG', gewaehlt: 'UG', ausgang: 'bestaetigt',
    });
  });

  it('haelt ein Trennen fest', () => {
    const [h, w] = zuordnungszeilen(BESTAND, GELESEN, vorher, {
      objekt: null, objekt_neu: { strasse: 'Barkomistraße', hausnummer: '5', plz: '12345', ort: 'Stuttgart' },
      einheit: null, einheit_neu: { bezeichnung: 'UG', etage: null },
    });
    expect(h).toMatchObject({ ausgang: 'getrennt', eingegeben: 'Barkomistraße 5, 12345 Stuttgart', fehler_name: 2 });
    expect(w).toMatchObject({ ausgang: 'getrennt', eingegeben: 'UG' });
  });

  it('haelt einen verpassten Vorschlag fest: wie weit lag das Gewaehlte daneben', () => {
    // Drei Fehler in sieben Buchstaben: kein Vorschlag, aber der Vermieter
    // weiss, dass es dasselbe Haus ist.
    const weit = felder({ objekt_strasse: 'Barkomustrasse', objekt_hausnummer: '5', objekt_plz: '12345' });
    const ohne = zuordnungAusBestand(BESTAND, weit, '2026-09-28');
    expect(ohne.objekt).toBeNull();
    const [h, w] = zuordnungszeilen(BESTAND, weit, ohne, {
      objekt: BESTAND[0], objekt_neu: null, einheit: null, einheit_neu: { bezeichnung: 'DG', etage: null },
    });
    expect(h).toMatchObject({ ausgang: 'ohne_vorschlag_gewaehlt', vorgeschlagen: null, fehler_name: 3 });
    expect(w).toMatchObject({ ausgang: 'ohne_vorschlag_neu' });
  });
});

// --- ADR 0223: Mieter, Zeitraum und Hinweise ----------------------------------
//
// Das Haus vom 2026-09-29, erfunden besetzt und ohne Personenbezug: im
// Dachgeschoss seit Dezember eine neue Mieterin, im ersten Stock seit November
// die Mieterin, die aus dem Dachgeschoss heruntergezogen ist. Dazu kommt der
// alte Dachgeschossvertrag.

function mvMit(
  id: string, beginn: string, ende: string | null,
  mieter: { vorname: string; nachname: string; email?: string | null; telefon?: string | null }[],
): Mietverhaeltnis {
  const liste = mieter.map((m, i) => ({ ...m, rolle: i === 0 ? 'hauptmieter' : 'mitmieter' }));
  return { id, beginn, ende, hauptmieter: liste[0], mieter: liste } as unknown as Mietverhaeltnis;
}

const HAUS_2026 = haus('hoelzle', 'Grünleswiesenstr.', '21', '70619', [
  einheit('dg', 'DG Geschoss mitte', 'Dachgeschoss', [
    mvMit('dg-neu', '2025-12-01', null, [{ vorname: 'Berta', nachname: 'Neu', email: 'berta@example.invalid' }]),
  ]),
  einheit('og1', '1 Geschoss mitte', '1. OG', [
    mvMit('og1-jetzt', '2025-11-01', null, [
      { vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid', telefon: '0711 1234567' },
      { vorname: 'Carl', nachname: 'Meier' },
    ]),
  ]),
]);

const ALTER_DG = felder({
  objekt_strasse: 'Grünleswiesenstrasse', objekt_hausnummer: '21', objekt_plz: null, objekt_ort: 'Stuttgart-Degerloch',
  einheit_bezeichnung: 'DG', einheit_etage: 'Dachgeschoss', beginn: '2023-05-15', ende: null,
  mieter_vorname: 'Anna', mieter_nachname: 'Meier', mieter_email: 'anna.meier@example.invalid',
  mieter_telefon: '0711-1234567', mieter_iban: null,
});

describe('Die Mieter des Vertrags fuer den Abgleich (ADR 0223)', () => {
  it('gibt jedem Mieter die Kontaktangaben des Vertrags mit', () => {
    const personen = personenDesVertrags([{ vorname: 'Anna', nachname: 'Meier' }, { vorname: 'Carl', nachname: 'Meier' }], ALTER_DG);
    expect(personen).toHaveLength(2);
    expect(personen[1]).toMatchObject({ vorname: 'Carl', email: 'anna.meier@example.invalid', telefon: '0711-1234567' });
  });

  it('nennt den ersten Hauptmieter der Liste, sonst den Hauptmieter', () => {
    expect(mieterName({ hauptmieter: { vorname: '', nachname: '' }, mieter: [
      { vorname: 'Carl', nachname: 'Meier', rolle: 'mitmieter' }, { vorname: 'Anna', nachname: 'Meier', rolle: 'hauptmieter' },
    ] })).toBe('Anna Meier');
    expect(mieterName({ hauptmieter: { vorname: 'Max', nachname: 'Muster' } })).toBe('Max Muster');
    expect(mieterName({})).toBe('ohne Namen');
  });
});

describe('Die Wohnung ueber dieselbe Person oder den Zeitraum (ADR 0223)', () => {
  const personen = personenDesVertrags([{ vorname: 'Anna', nachname: 'Meier' }], ALTER_DG);

  it('schlaegt das Haus trotz Stadtteil vor, aber keine Wohnung, in die die Mieterin umgezogen ist', () => {
    const z = zuordnungAusBestand([HAUS_2026], ALTER_DG, '2026-09-29', personen);
    // Der Stadtteil setzt `ungefaehr` nicht mehr (ADR 0228, Befund 4 der
    // Durchsicht): die Strasse ist gleich, der Ort steht im Satz.
    expect(z.objekt).toMatchObject({ objekt_id: 'hoelzle', ungefaehr: false });
    // "DG" gegen "DG Geschoss mitte" reicht nach ADR 0213 nicht, und der
    // erste Stock widerspricht der Lage.
    expect(z.einheit).toBeNull();
  });

  it('schlaegt die Wohnung ueber dieselbe Person vor, wenn die Lage nicht widerspricht', () => {
    const bestand = [haus('hoelzle', 'Grünleswiesenstr.', '21', '70619', [
      einheit('dg', 'DG Geschoss mitte', 'Dachgeschoss', [
        mvMit('dg-jetzt', '2025-12-01', null, [{ vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid' }]),
      ]),
    ])];
    const z = zuordnungAusBestand(bestand, ALTER_DG, '2026-09-29', personen);
    expect(z.einheit).toMatchObject({
      einheit_id: 'dg',
      grund: 'mieter',
      // Der Nachfolger begann nach dem Stichtag: der alte Vertrag wird ein
      // Mietverhaeltnis mit Ende, und das braucht die Bestaetigung.
      zusammenlegung: { art: 'anhaengen', ende: '2025-11-30', aendert: true },
    });
    expect(z.einheit!.satz).toContain('Ein früherer Vertrag dieser Einheit?');
  });

  it('nennt den Grund auch beim Vorschlag ueber die Lage', () => {
    expect(zuordnungAusBestand(BESTAND, GELESEN, '2026-09-28').einheit).toMatchObject({ grund: 'lage' });
  });
});

describe('Die Hinweise vor dem Uebernehmen (ADR 0223)', () => {
  const personen = personenDesVertrags([{ vorname: 'Anna', nachname: 'Meier' }], ALTER_DG);
  const z = zuordnungAusBestand([HAUS_2026], ALTER_DG, '2026-09-29', personen);
  const hinweise = hinweiseZurZuordnung([HAUS_2026], ALTER_DG, personen, z, '2026-09-29');

  it('sagt, dass dieselbe Person schon ein laufendes Mietverhaeltnis hat', () => {
    const h = hinweise.find((b) => b.art === 'vertrag_mieter_laeuft_schon');
    expect(h).toMatchObject({ feld: 'mieter', gewicht: 'leicht', herkunft: 'nur_auffaellig' });
    expect(h!.text).toBe('Anna Meier hat bereits ein laufendes Mietverhältnis: Einheit „1 Geschoss mitte“, '
      + 'Grünleswiesenstr. 21, seit dem 01.11.2025. Mit diesem Vertrag hätte Anna Meier zwei. '
      + 'Gilt dieser Vertrag nicht mehr, nutzen Sie ‚Mieter ausgezogen‘.');
  });

  it('sagt, dass eine Einheit mit dieser Lage schon besteht, und wer dort wohnt (ADR 0256, Punkt 7)', () => {
    const h = hinweise.find((b) => b.art === 'vertrag_lage_vorhanden');
    expect(h).toMatchObject({ feld: 'einheit', gewicht: 'leicht', herkunft: 'nur_auffaellig', bezug: 'dg' });
    expect(h!.text).toBe('In „DG Geschoss mitte“ wohnt laut einem bereits bestätigten Mietvertrag derzeit Berta Neu.');
  });

  it('bezieht den Hinweis auf dasselbe Mietverhaeltnis, nicht auf die Person allein (ADR 0256)', () => {
    expect(hinweise.find((b) => b.art === 'vertrag_mieter_laeuft_schon')?.bezug).toBe('og1-jetzt');
  });

  it('schweigt ueber ein Mietverhaeltnis, das schon beendet ist oder sich nicht ueberschneidet', () => {
    const beendet = haus('b', 'Amselweg', '1', '70619', [einheit('e', 'EG', null, [
      mvMit('alt', '2015-01-01', '2020-12-31', [{ vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid' }]),
    ])]);
    const ohne = hinweiseZurZuordnung([beendet], ALTER_DG, personen, { objekt: null, einheit: null }, '2026-09-29');
    expect(ohne).toEqual([]);
  });

  it('schweigt ueber die Einheit, die ueber die Lage vorgeschlagen ist: dort regelt es die Zusammenlegung', () => {
    const bestand = [haus('hoelzle', 'Grünleswiesenstr.', '21', '70619', [
      einheit('dg', 'DG', 'Dachgeschoss', [
        mvMit('dg-jetzt', '2025-12-01', null, [{ vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid' }]),
      ]),
    ])];
    const mit = zuordnungAusBestand(bestand, ALTER_DG, '2026-09-29', personen);
    expect(mit.einheit).toMatchObject({ einheit_id: 'dg', grund: 'lage' });
    expect(hinweiseZurZuordnung(bestand, ALTER_DG, personen, mit, '2026-09-29')).toEqual([]);
  });

  it('nennt das laufende Mietverhaeltnis auch dort, wohin der Mieter selbst gefuehrt hat', () => {
    // Kam der Vorschlag ueber die Person, ist der Hinweis die Probe auf ihn
    // (Durchsicht vom 2026-09-29): trifft der Vorschlag die Wohnung, in die die
    // Person umgezogen ist, sagt es der Hinweis.
    const bestand = [haus('hoelzle', 'Grünleswiesenstr.', '21', '70619', [
      einheit('dg', 'DG Geschoss mitte', 'Dachgeschoss', [
        mvMit('dg-jetzt', '2025-12-01', null, [{ vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid' }]),
      ]),
    ])];
    const mit = zuordnungAusBestand(bestand, ALTER_DG, '2026-09-29', personen);
    expect(mit.einheit).toMatchObject({ einheit_id: 'dg', grund: 'mieter' });
    expect(hinweiseZurZuordnung(bestand, ALTER_DG, personen, mit, '2026-09-29').map((h) => h.art))
      .toEqual(['vertrag_mieter_laeuft_schon']);
  });

  it('erkennt ohne Kontaktangabe niemanden wieder', () => {
    const ohneKontakt = personenDesVertrags([{ vorname: 'Anna', nachname: 'Meier' }], felder({ ...Object.fromEntries(
      Object.entries(ALTER_DG).map(([k, f]) => [k, f.wert]),
    ), mieter_email: null, mieter_telefon: null }));
    const h = hinweiseZurZuordnung([HAUS_2026], ALTER_DG, ohneKontakt, z, '2026-09-29');
    expect(h.some((b) => b.art === 'vertrag_mieter_laeuft_schon')).toBe(false);
  });
});

// --- Die Durchsicht vom 2026-09-29 --------------------------------------------
//
// Zwei Umzuege im Haus, in denen das zweite Zeichen bis dahin die falsche
// Wohnung waehlte, und ein uebernommener Vertrag, der sich selbst als zweites
// laufendes Mietverhaeltnis meldete.

describe('Das zweite Zeichen bestaetigt, es waehlt nie (ADR 0223, Punkt 2)', () => {
  const ANNA = { vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid' };
  const personen = personenDesVertrags([{ vorname: 'Anna', nachname: 'Meier' }], ALTER_DG);

  it('fuehrt den alten Vertrag nicht in die neue Wohnung, wenn die Einheiten nur Nummern tragen (Fall A)', () => {
    const bestand = [haus('hoelzle', 'Grünleswiesenstr.', '21', '70619', [
      einheit('w1', 'Wohnung 1', null, [mvMit('m1', '2019-01-01', null, [{ vorname: 'Max', nachname: 'Muster' }])]),
      einheit('w2', 'Wohnung 2', null, [mvMit('m2', '2025-11-01', null, [ANNA])]),
      einheit('w3', 'Wohnung 3', null, [mvMit('m3', '2025-12-01', null, [{ vorname: 'Berta', nachname: 'Neu' }])]),
    ])];
    const z = zuordnungAusBestand(bestand, ALTER_DG, '2026-09-29', personen);
    expect(z.objekt).toMatchObject({ objekt_id: 'hoelzle' });
    expect(z.einheit).toBeNull();
    // Statt des Vorschlags der Hinweis, und "neu anlegen" bleibt vorbelegt.
    const hinweise = hinweiseZurZuordnung(bestand, ALTER_DG, personen, z, '2026-09-29');
    expect(hinweise.map((h) => h.art)).toEqual(['vertrag_mieter_laeuft_schon']);
    expect(hinweise[0].text).toContain('Einheit „Wohnung 2“');
  });

  it('fuehrt den neuen Vertrag nicht in die alte Wohnung auf demselben Geschoss (Fall A2)', () => {
    const bestand = [haus('hoelzle', 'Grünleswiesenstr.', '21', '70619', [
      einheit('links', 'EG links', null, [mvMit('a', '2015-01-01', '2020-12-31', [ANNA])]),
      einheit('rechts', 'EG rechts', null, [mvMit('b', '2012-01-01', '2020-12-31', [{ vorname: 'Otto', nachname: 'Other' }])]),
    ])];
    const neu = felder({
      ...Object.fromEntries(Object.entries(ALTER_DG).map(([k, f]) => [k, f.wert])),
      einheit_bezeichnung: 'EG', einheit_etage: null, beginn: '2021-01-01',
    });
    const z = zuordnungAusBestand(bestand, neu, '2026-09-29', personenDesVertrags([ANNA], neu));
    expect(z.einheit).toBeNull();
    expect(hinweiseZurZuordnung(bestand, neu, personenDesVertrags([ANNA], neu), z, '2026-09-29'))
      .toMatchObject([{
        art: 'vertrag_lage_vorhanden',
        // Beide Mietverhaeltnisse sind beendet: niemand wohnt dort.
        bezug: 'links,rechts',
        text: '„EG links“ gibt es schon, laut Ihren Angaben ist sie derzeit nicht vermietet. '
          + '„EG rechts“ gibt es schon, laut Ihren Angaben ist sie derzeit nicht vermietet.',
      }]);
  });
});

describe('Das eigene Mietverhaeltnis ist kein zweites laufendes (ADR 0223)', () => {
  // Der Vertrag ist uebernommen; sein Mietverhaeltnis traegt ihn als
  // `beleg_id`. Die Lage ist verlesen, wie am 2026-09-29 ("21 Geschoss").
  const KOPF = 'kopf-1';
  const eigenes = { ...mvMit('eigen', '2025-11-01', null, [
    { vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid' },
  ]), beleg_id: KOPF } as Mietverhaeltnis;
  const bestand = [haus('hoelzle', 'Grünleswiesenstr.', '21', '70619', [einheit('og1', '1 Geschoss mitte', '1. OG', [eigenes])])];
  const uebernommen = felder({
    ...Object.fromEntries(Object.entries(ALTER_DG).map(([k, f]) => [k, f.wert])),
    einheit_bezeichnung: '21 Geschoss', einheit_etage: '1. OG', beginn: '2025-11-01',
  });
  const personen = personenDesVertrags([{ vorname: 'Anna', nachname: 'Meier' }], uebernommen);

  it('meldet nach der Uebernahme das Mietverhaeltnis aus demselben Vertrag nicht', () => {
    const z = zuordnungAusBestand(bestand, uebernommen, '2026-09-29', personen, KOPF);
    expect(hinweiseZurZuordnung(bestand, uebernommen, personen, z, '2026-09-29', KOPF)).toEqual([]);
    // Ohne den Kopf waere es das eigene "zweite" gewesen.
    expect(hinweiseZurZuordnung(bestand, uebernommen, personen, z, '2026-09-29').map((h) => h.art))
      .toEqual(['vertrag_mieter_laeuft_schon']);
  });

  it('nimmt das eigene Mietverhaeltnis nicht als Zeichen fuer die Wohnung', () => {
    // "1. OG" passt zu "1. OG mitte" nicht ueber die Lage allein (ADR 0213);
    // das einzige zweite Zeichen waere der eigene Mieter.
    const lesbar = felder({
      ...Object.fromEntries(Object.entries(uebernommen).map(([k, f]) => [k, f.wert])),
      einheit_bezeichnung: '1. OG', einheit_etage: null,
    });
    const andere = [haus('hoelzle', 'Grünleswiesenstr.', '21', '70619', [einheit('og1', '1. OG mitte', null, [eigenes])])];
    expect(zuordnungAusBestand(andere, lesbar, '2026-09-29', personen).einheit).toMatchObject({ grund: 'mieter' });
    const z = zuordnungAusBestand(andere, lesbar, '2026-09-29', personen, KOPF);
    expect(z.einheit).toBeNull();

    // Und kein Hinweis, die Einheit derselben Lage zu waehlen: der Vertrag
    // liegt schon dort (zweite Durchsicht vom 2026-09-29). Ohne den Kopf kaeme er.
    expect(z.objekt).toMatchObject({ objekt_id: 'hoelzle' });
    expect(hinweiseZurZuordnung(andere, lesbar, personen, z, '2026-09-29', KOPF)).toEqual([]);
    expect(hinweiseZurZuordnung(andere, lesbar, personen, z, '2026-09-29').map((h) => h.art))
      .toContain('vertrag_lage_vorhanden');
  });
});

// --- Warum kein Haus vorgeschlagen ist, Issue #86 Punkt 2 ---------------------

describe('Zwei Haeuser an der Anschrift des Vertrags', () => {
  const ZWEI: Objekt[] = [
    haus('hoelz-1', 'Grünleswiesen', '21', '70619', []),
    haus('hoelz-2', 'Grünleswiesen', '21', '70619', []),
    haus('linden', 'Lindenstraße', '14', '40213', []),
  ];
  const vertrag = felder({
    objekt_strasse: 'Gruenleswiesen', objekt_hausnummer: '21', objekt_plz: '70619', objekt_ort: 'Stuttgart',
  });

  it('schlaegt weiter keines vor, und die Liste nennt beide', () => {
    expect(zuordnungAusBestand(ZWEI, vertrag, '2026-09-30').objekt).toBeNull();
    expect(mehrereHaeuserZumVertrag(ZWEI, vertrag)).toEqual(['hoelz-1', 'hoelz-2']);
  });

  it('nennt keine, wenn ein Haus vorgeschlagen ist', () => {
    expect(mehrereHaeuserZumVertrag(BESTAND, GELESEN)).toEqual([]);
  });

  const zeile = (id: string, strasse: string, hausnummer: string, plz: string, ort: string, nr: number, bezeichnung: string): Objektzeile =>
    ({ id, strasse, hausnummer, plz, ort, anschrift_nr: nr, bezeichnung });

  it('benennt sie wie die Dokumentnamen, mit der Stelle', () => {
    const bestand = [
      zeile('hoelz-1', 'Grünleswiesen', '21', '70619', 'Stuttgart', 1, 'Vorderhaus'),
      zeile('hoelz-2', 'Grünleswiesen', '21', '70619', 'Stuttgart', 2, 'Hinterhaus'),
      zeile('linden', 'Lindenstraße', '14', '40213', 'Düsseldorf', 1, 'Linden'),
    ];
    expect(passendeAus(['hoelz-1', 'hoelz-2'], bestand)).toEqual([
      { objekt_id: 'hoelz-1', name: 'Grünleswiesen 21 (1)', bezeichnung: 'Vorderhaus' },
      { objekt_id: 'hoelz-2', name: 'Grünleswiesen 21 (2)', bezeichnung: 'Hinterhaus' },
    ]);
  });

  it('setzt Postleitzahl und Ort dazu, wenn zwei gleichnamige in zwei Orten liegen', () => {
    const bestand = [
      zeile('hier', 'Lindenstraße', '14', '40213', 'Düsseldorf', 1, 'Linden D'),
      zeile('dort', 'Lindenstraße', '14', '70619', 'Stuttgart', 1, 'Linden S'),
    ];
    expect(passendeAus(['hier', 'dort'], bestand).map((p) => p.name)).toEqual([
      'Lindenstraße 14, 40213 Düsseldorf', 'Lindenstraße 14, 70619 Stuttgart',
    ]);
  });
});

// --- Das Objekt gegen den Bestand aus der Datenbank, Issue #729 -----------------
//
// Der Weg der Abrechnung (`hausOhneKarte`, `objektErkennungDerKarte`): die
// Zeilen `objekt`, wie die Datenbank sie liefert, und dieselbe Suche wie beim
// Vertrag. Rein bis auf `ladeHauskandidaten`, dem hier eine Attrappe den
// Bestand gibt.

describe('Das Objekt einer gelesenen Anschrift gegen den Bestand (erkenneHaus)', () => {
  const zeilen = [
    { id: 'musterhaus', strasse: 'Musterstraße', hausnummer: '12', plz: '10117', ort: 'Berlin-Mitte', bezeichnung: 'egal' },
  ];

  it('macht aus den Zeilen Kandidaten, leere Felder als null', () => {
    expect(hauskandidatenAus([{ id: 7, strasse: 'Musterweg', hausnummer: null, plz: undefined, ort: '' }])).toEqual([
      { id: '7', strasse: 'Musterweg', hausnummer: null, plz: null, ort: '' },
    ]);
  });

  it('antwortet wie die Regel, mit dem Namen dessen, der die Anschrift nennt', () => {
    const e = erkenneHaus(
      { strasse: 'Musterstrasse', hausnummer: '12', plz: '10115', ort: 'Berlin' }, hauskandidatenAus(zeilen), 'Die Abrechnung',
    );
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'musterhaus', berichtigen: true });
    expect(e.satz).toContain('Die Abrechnung nennt „10115 Berlin“');
  });

  /* Lasse, 2026-10-06: beim Zuordnen ist eine andere Hausnummer ein Hinweis. */
  it('nennt beim Zuordnen eine andere Hausnummer als Kandidaten mit Frage', () => {
    const e = erkenneHaus(
      { strasse: 'Musterstraße', hausnummer: '14', plz: '10117', ort: 'Berlin-Mitte' }, hauskandidatenAus(zeilen), 'Die Abrechnung',
    );
    expect(e).toMatchObject({
      antwort: 'nicht_sicher', kandidat: 'musterhaus', berichtigen: false, sonst: 'anderes_waehlen',
      abweichungen: [{ feld: 'hausnummer', gelesen: '14', bestand: '12' }],
    });
    expect(e.satz).toMatch(/ Meinten Sie „Musterstraße 12“\?$/);
  });

  it('sagt ohne gelesene Anschrift "nicht sicher" mit Grund, nicht null', () => {
    expect(erkenneHaus(null, hauskandidatenAus(zeilen), 'Die Abrechnung'))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: null, satz: 'Eine Straße war nicht gelesen.' });
  });

  it('holt den Bestand, und gibt null, wenn er sich nicht lesen laesst', async () => {
    const mit = (antwort: { data: unknown; error: unknown }) => ({
      client: { from: () => ({ select: async () => antwort }) },
    }) as unknown as Angemeldet;
    expect(await ladeHauskandidaten(mit({ data: zeilen, error: null }))).toEqual([
      { id: 'musterhaus', strasse: 'Musterstraße', hausnummer: '12', plz: '10117', ort: 'Berlin-Mitte' },
    ]);
    const fehler = console.error;
    console.error = () => {};
    try {
      expect(await ladeHauskandidaten(mit({ data: null, error: { message: 'weg' } }))).toBeNull();
    } finally {
      console.error = fehler;
    }
  });
});
