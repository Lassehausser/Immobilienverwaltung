// Welches Haus ist gemeint, ADR 0065.
//
// Reiner Textvergleich, kein Netz, kein Modell — deshalb liegt dieser Test
// unter lib/beleg/__tests__/ und nicht unter tests/: er braucht keine
// Datenbank und laeuft ueberall.
//
// Die Faelle stammen aus den Belegarten, die ein Kleinvermieter tatsaechlich
// bekommt (docs/fachwissen/belegarten.md): Schornsteinfeger mit Kehrort,
// Versorger mit Verbrauchsstelle, Grundsteuerbescheid mit Lage des
// Grundstuecks.
//
// Seit ADR 0228 vergleicht die Zuordnung nach der einen Regel fuer
// Anschriften (lib/anschrift.ts, dort getestet in tests/anschrift.test.ts).
// Die eigene Vergleichsform dieser Datei ist entfallen, und mit ihr ihre
// vier Faelle; hier stehen die Faelle des freien Textes.

import { describe, expect, it } from 'vitest';
import { hinweisMehrereObjekte, ordneObjektZu, schlageObjektVor, type Zuordnungsobjekt } from '../objektzuordnung.ts';

const LINDEN: Zuordnungsobjekt = {
  id: 'obj-linden', strasse: 'Lindenstraße', hausnummer: '14', plz: '40213', ort: 'Düsseldorf',
};
const LINDEN_A: Zuordnungsobjekt = {
  id: 'obj-linden-a', strasse: 'Lindenstraße', hausnummer: '14a', plz: '40213', ort: 'Düsseldorf',
};
const AHORN: Zuordnungsobjekt = {
  id: 'obj-ahorn', strasse: 'Am Ahornplatz', hausnummer: '3', plz: '10115', ort: 'Berlin',
};

describe('Ein Haus wird erkannt, wenn seine Anschrift dasteht', () => {
  it('findet es an Strasse und Hausnummer', () => {
    const text = 'Kehrbezirk 4 — Kehrort: Lindenstr. 14, Erdgeschoss bis Dach';
    // Seit ADR 0228 mit `ungefaehr`, Satz und den Abweichungen, wie beim Vertrag.
    expect(schlageObjektVor(text, [LINDEN])).toEqual({
      objekt_id: 'obj-linden', grund: 'strasse_und_hausnummer', ungefaehr: false,
      satz: 'Straße und Hausnummer stimmen überein, Postleitzahl und Ort waren nicht gelesen.',
      ort_abweichend: null, plz_abweichend: null,
    });
  });

  it('nennt die Postleitzahl als Grund, wenn sie auch dasteht', () => {
    const text = 'Verbrauchsstelle: Lindenstraße 14, 40213 Düsseldorf';
    expect(schlageObjektVor(text, [LINDEN])).toEqual({
      objekt_id: 'obj-linden', grund: 'strasse_hausnummer_und_plz', ungefaehr: false,
      satz: 'Straße, Hausnummer und Postleitzahl stimmen überein.',
      ort_abweichend: null, plz_abweichend: null,
    });
  });

  it('findet es auch bei anderer Schreibweise', () => {
    const text = 'Lage des Grundstuecks: LINDENSTR 14';
    expect(schlageObjektVor(text, [LINDEN])?.objekt_id).toBe('obj-linden');
  });

  it('waehlt aus mehreren das richtige', () => {
    const text = 'Rechnung fuer Am Ahornplatz 3, 10115 Berlin';
    expect(schlageObjektVor(text, [LINDEN, AHORN])?.objekt_id).toBe('obj-ahorn');
  });
});

describe('Bei Zweifel wird nichts vorgeschlagen', () => {
  it('schlaegt nichts vor, wenn keine Anschrift passt', () => {
    expect(schlageObjektVor('Rechnung ohne jede Anschrift', [LINDEN, AHORN])).toBeNull();
  });

  it('schlaegt nichts vor, wenn der Text leer ist', () => {
    expect(schlageObjektVor('', [LINDEN])).toBeNull();
  });

  it('schlaegt nichts vor, wenn es keine Objekte gibt', () => {
    expect(schlageObjektVor('Lindenstr. 14', [])).toBeNull();
  });

  // Der wichtigste Fall. Dieselbe Strasse, dieselbe Hausnummer, zwei Orte —
  // und auf dem Blatt steht keine Postleitzahl. Zu raten waere hier schlimmer
  // als zu schweigen: der Betrag fiele in die falsche Abrechnung.
  it('schlaegt nichts vor, wenn zwei Haeuser gleich gut passen', () => {
    const woanders: Zuordnungsobjekt = { ...LINDEN, id: 'obj-fern', plz: '99999', ort: 'Fernstadt' };
    expect(schlageObjektVor('Kehrort: Lindenstr. 14', [LINDEN, woanders])).toBeNull();
  });

  // Die Hausnummer wird als ganzes Wort verglichen: "14" trifft nicht auf
  // "14a" zu. Deshalb bleiben 14 und 14a derselben Strasse unterscheidbar,
  // und der Beleg findet sein Haus.
  it('unterscheidet 14 und 14a derselben Strasse', () => {
    expect(schlageObjektVor('Lindenstr. 14a, 40213 Düsseldorf', [LINDEN, LINDEN_A])?.objekt_id)
      .toBe('obj-linden-a');
    expect(schlageObjektVor('Lindenstr. 14, 40213 Düsseldorf', [LINDEN, LINDEN_A])?.objekt_id)
      .toBe('obj-linden');
  });

  // Dieselbe Strasse, verschiedene Orte, aber die Postleitzahl steht da:
  // dann darf sie entscheiden, weil sie genau eines uebrig laesst.
  it('laesst die Postleitzahl entscheiden, wenn sie genau eines uebrig laesst', () => {
    const woanders: Zuordnungsobjekt = { ...LINDEN, id: 'obj-fern', plz: '99999', ort: 'Fernstadt' };
    const text = 'Lindenstr. 14, 40213 Düsseldorf';
    expect(schlageObjektVor(text, [LINDEN, woanders])?.objekt_id).toBe('obj-linden');
  });

  // Ohne die Naehebedingung faende "Lindenstr." aus dem Briefkopf die "14"
  // aus einer Betragszeile weiter unten.
  it('verbindet nicht, was weit auseinandersteht', () => {
    const text = 'Lindenstr. Hausverwaltung Musterfirma GmbH Musterweg Position 3 Betrag 14 Euro';
    expect(schlageObjektVor(text, [LINDEN])).toBeNull();
  });
});

// --- Seit ADR 0228: dieselbe Regel wie beim Vertrag ----------------------------

describe('Die Rechnung erkennt ihr Objekt nach der einen Regel fuer Anschriften', () => {
  const BARKOMI: Zuordnungsobjekt = {
    id: 'obj-barkomi', strasse: 'Barkomistraße', hausnummer: '12', plz: '70000', ort: 'Musterstadt',
  };
  const LINDEN_41: Zuordnungsobjekt = { ...LINDEN, id: 'obj-linden-41', hausnummer: '41' };

  // Bis zum 2026-09-30 kein Vorschlag: die Vergleichsform kannte keine Lesefehler.
  it('findet eine verlesene Strasse als ungefaehr, mit Satz', () => {
    const v = schlageObjektVor('Verbrauchsstelle: Brakonistr. 12, 70000 Musterstadt', [BARKOMI]);
    expect(v).toMatchObject({ objekt_id: 'obj-barkomi', grund: 'strasse_hausnummer_und_plz', ungefaehr: true });
    expect(v!.satz).toBe('Straße bis auf zwei Buchstaben gleich. Hausnummer und Postleitzahl stimmen überein.');
  });

  it('haelt die Hausnummer genau: Lindenstr. 14 ist nicht Lindenstraße 41', () => {
    expect(schlageObjektVor('Kehrort: Lindenstr. 14', [LINDEN_41])).toBeNull();
  });

  it('nimmt aus dem Briefkopf "Lindenweg 14" nicht die Lindenstraße 14', () => {
    expect(schlageObjektVor('Hausverwaltung Muster, Lindenweg 14, Rechnung Nr. 5', [LINDEN])).toBeNull();
  });

  it('nimmt nichts, wenn Postleitzahl und Ort direkt dahinter beide anders sind', () => {
    expect(schlageObjektVor('Lindenstr. 14, 99999 Anderswo', [LINDEN])).toBeNull();
  });

  it('nennt eine abweichende Postleitzahl direkt hinter der Anschrift, wenn der Ort stimmt', () => {
    const v = schlageObjektVor('Lindenstr. 14, 40231 Düsseldorf', [LINDEN]);
    // `ungefaehr` meint nur die Strasse und ist hier falsch: die Abweichung steht
    // in `plz_abweichend` und im Satz (ADR 0228, Befund 4 der Durchsicht).
    expect(v).toMatchObject({
      objekt_id: 'obj-linden', grund: 'strasse_und_hausnummer', ungefaehr: false,
      plz_abweichend: { gelesen: '40231', bestand: '40213' },
    });
  });

  it('liest "14 a" als 14a und einen Bereich "14-16" nicht als 14', () => {
    expect(schlageObjektVor('Lindenstr. 14 a, 40213 Düsseldorf', [LINDEN, LINDEN_A])?.objekt_id).toBe('obj-linden-a');
    expect(schlageObjektVor('Lindenstr. 14–16', [LINDEN])).toBeNull();
  });

  it('laesst eine Postleitzahl irgendwo im Text weiter zwischen gleichnamigen Objekten entscheiden', () => {
    const woanders: Zuordnungsobjekt = { ...LINDEN, id: 'obj-fern', plz: '99999', ort: 'Fernstadt' };
    const text = 'Kehrort: Lindenstr. 14\nBezirk Nord\nPostanschrift 40213 Düsseldorf';
    expect(schlageObjektVor(text, [LINDEN, woanders])?.objekt_id).toBe('obj-linden');
  });
});

// --- Durchsicht von Einreichung 6: die Faelle aus den Befunden 1, 2, 5 und 7 ---------
//
// Alle Anschriften erfunden. Die Beispiele sind die der Durchsicht; jedes hat
// vor der Korrektur ein falsches oder gar kein Ergebnis gegeben.

describe('Fehlende Umlautpunkte halten den Vorschlag nicht auf (ADR 0364)', () => {
  // Erfundene Namen derselben Form wie im Testlauf vom 2026-10-12 (Issue
  // #1038, Punkt 7): die Texterkennung liest "o" statt "ö", einmal unter einem
  // Textmarker. Der Name ohne Endung bekam bis dahin keinen Vorschlag.
  const LOEWEN: Zuordnungsobjekt = { id: 'obj-loewen', strasse: 'Löwenwiesen', hausnummer: '7', plz: '12345', ort: 'Löwenau' };
  const WOEHLER: Zuordnungsobjekt = { id: 'obj-woehler', strasse: 'Kählerweg', hausnummer: '3', plz: '12345', ort: 'Löwenau' };

  it('findet Löwenwiesen in "Lowenwiesen" und "Loewenwiesen", als ungefaehr nur bei fehlenden Punkten', () => {
    const v = schlageObjektVor('Kehrort: Lowenwiesen 7, 12345 Lowenau', [LOEWEN, WOEHLER]);
    expect(v).toMatchObject({ objekt_id: 'obj-loewen', grund: 'strasse_hausnummer_und_plz', ungefaehr: true });
    expect(v!.satz).toBe('Straße bis auf die Punkte eines Umlauts gleich. Hausnummer und Postleitzahl stimmen überein.');
    expect(schlageObjektVor('Objekt: Loewenwiesen 7', [LOEWEN, WOEHLER]))
      .toMatchObject({ objekt_id: 'obj-loewen', ungefaehr: false });
  });

  it('findet Kählerweg in "Kahlerweg", auch mit einem echten Lesefehler daneben', () => {
    expect(schlageObjektVor('Verbrauchsstelle: Kahlerweg 3', [LOEWEN, WOEHLER])?.objekt_id).toBe('obj-woehler');
    expect(schlageObjektVor('Verbrauchsstelle: Kahlarweg 3', [LOEWEN, WOEHLER])?.objekt_id).toBe('obj-woehler');
  });

  it('laesst ohne Endung keinen echten Lesefehler durch, auch neben einem fehlenden Punkt', () => {
    expect(schlageObjektVor('Kehrort: Lowenwlesen 7', [LOEWEN])).toBeNull();
  });
});

describe('Postleitzahl und Ort entscheiden nur zwischen gleichnamigen Haeusern (Befund 1)', () => {
  const WOHNHAUS: Zuordnungsobjekt = { id: 'obj-wohnhaus', strasse: 'Gartenweg', hausnummer: '5', plz: '70000', ort: 'Musterstadt' };
  const MARKT: Zuordnungsobjekt = { id: 'obj-markt', strasse: 'Am Markt', hausnummer: '3', plz: '70000', ort: 'Musterstadt' };

  // Der Vermieter wohnt im eigenen Haus, und der Empfaengerblock nennt es samt
  // Postleitzahl; die Objektzeile ("Kehrort") nennt das andere Haus, ohne. Bis
  // zur Korrektur gewann das Wohnhaus, weil hinter ihm eine Postleitzahl stand.
  it('gibt keinen Vorschlag, wenn der Empfaengerblock das eigene Wohnhaus nennt und die Objektzeile ein anderes Haus', () => {
    const text = 'Herrn Max Vermieter\nGartenweg 5\n70000 Musterstadt\n\nKehrort: Am Markt 3\nRechnung Nr. 88';
    expect(schlageObjektVor(text, [WOHNHAUS, MARKT])).toBeNull();
  });

  it('gibt auch keinen, wenn hinter beiden Postleitzahl und Ort stehen', () => {
    const text = 'Herrn Max Vermieter, Gartenweg 5, 70000 Musterstadt\nKehrort: Am Markt 3, 70000 Musterstadt';
    expect(schlageObjektVor(text, [WOHNHAUS, MARKT])).toBeNull();
  });

  it('findet das Haus der Objektzeile, wenn nur eines der Haeuser im Text steht', () => {
    const text = 'Herrn Max Vermieter\nGartenweg 5\n70000 Musterstadt\n\nKehrort: Am Markt 3';
    expect(schlageObjektVor(text, [MARKT])?.objekt_id).toBe('obj-markt');
  });

  // Der Lieferant im Briefkopf steht mit seiner Postleitzahl da, eine Strasse
  // mit einem Buchstaben Unterschied zum Objekt. Die genaue Objektzeile ohne
  // Postleitzahl sticht ihn: genau vor ungefaehr.
  it('laesst die genaue Objektzeile die verlesene Strasse des Lieferanten stechen', () => {
    const BERG: Zuordnungsobjekt = { id: 'obj-berg', strasse: 'Bergstraße', hausnummer: '5', plz: '70000', ort: 'Musterstadt' };
    const text = 'Schornsteinfeger Muster, Burgstraße 5, 70000 Musterstadt\nKehrort: Am Markt 3';
    expect(schlageObjektVor(text, [BERG, MARKT])).toMatchObject({ objekt_id: 'obj-markt', ungefaehr: false });
  });

  it('laesst die Postleitzahl im Text nicht zwischen verschiedenen Strassen entscheiden', () => {
    const FERN: Zuordnungsobjekt = { ...MARKT, id: 'obj-fern', plz: '99999', ort: 'Fernstadt' };
    const text = 'Empfaenger: Gartenweg 5, 70000 Musterstadt\nKehrort: Am Markt 3';
    expect(schlageObjektVor(text, [WOHNHAUS, FERN])).toBeNull();
  });
});

describe('Ein Strich und eine fuenfstellige Nummer verwerfen keine Anschrift (Befund 2)', () => {
  const H: Zuordnungsobjekt = { id: 'obj-linden', strasse: 'Lindenstraße', hausnummer: '14', plz: '70000', ort: 'Musterstadt' };
  const findet = (text: string, haeuser = [H]) => schlageObjektVor(text, haeuser)?.objekt_id ?? null;

  it('liest "14 - 70000" nicht als ein Wort: Strich, auch ohne Leerzeichen und als Halbgeviert', () => {
    for (const text of [
      'Kehrort: Lindenstr. 14 - 70000 Musterstadt',
      'Kehrort: Lindenstr. 14 – 70000 Musterstadt',
      'Kehrort: Lindenstr. 14-70000 Musterstadt',
    ]) expect(findet(text), text).toBe('obj-linden');
    expect(schlageObjektVor('Kehrort: Lindenstr. 14 - 70000 Musterstadt', [H])).toMatchObject({
      grund: 'strasse_hausnummer_und_plz', ungefaehr: false,
    });
  });

  it('haelt ein Datum mit Strichen hinter der Strasse nicht fuer eine Hausnummer', () => {
    expect(findet('lieferant: Muster GmbH Lindenstraße\nrechnungsdatum: 2021-05-14')).toBeNull();
  });

  it('haelt einen Bereich weiter zusammen: "14-16" ist keine 14', () => {
    expect(findet('Kehrort: Lindenstr. 14-16')).toBeNull();
  });

  // Eine fuenfstellige Nummer, die nicht unmittelbar hinter der Hausnummer steht,
  // darf bestaetigen, aber keine Anschrift verwerfen: sonst wird aus
  // "Kundennummer 12345 Rechnung" ein anderer Ort.
  it('verwirft die Anschrift nicht wegen einer Kunden- oder Auftragsnummer dahinter', () => {
    for (const text of [
      'Kehrort: Lindenstr. 14, Kundennummer 12345 Rechnung folgt',
      'Objekt Lindenstr. 14 Vertrag 12345 vom 03.05.2021',
      'Verbrauchsstelle Lindenstr. 14 Auftrag Nr 44711 Wartung',
    ]) expect(findet(text), text).toBe('obj-linden');
  });

  it('haelt die Postleitzahl des naechsten Ortes hinter der naechsten Anschrift nicht fuer die dieser', () => {
    const MARKT: Zuordnungsobjekt = { id: 'obj-markt', strasse: 'Am Markt', hausnummer: '3', plz: '70000', ort: 'Musterstadt' };
    expect(findet('Kehrort: Am Markt 3 Kirchweg 9 50000 Beispielhausen', [MARKT])).toBe('obj-markt');
  });

  it('nimmt unmittelbar dahinter weiter Postleitzahl und Ort dieser Anschrift: beide falsch, kein Vorschlag', () => {
    expect(findet('Kehrort: Lindenstr. 14, 10115 Berlin')).toBeNull();
    expect(findet('Kehrort: Lindenstr. 14 12345 Rechnung')).toBeNull();
  });

  it('nennt eine unmittelbar dahinter stehende Postleitzahl, die nicht stimmt, als Abweichung', () => {
    expect(schlageObjektVor('Kehrort: Lindenstr. 14, 70001 Musterstadt', [H])).toMatchObject({
      objekt_id: 'obj-linden', ungefaehr: false, plz_abweichend: { gelesen: '70001', bestand: '70000' },
    });
  });
});

describe('Grund und Satz sagen dasselbe ueber die Postleitzahl (Befund 5)', () => {
  const H: Zuordnungsobjekt = { id: 'obj-linden', strasse: 'Lindenstraße', hausnummer: '14', plz: '70000', ort: 'Musterstadt' };

  it('nennt die Postleitzahl nicht, wenn sie nur an anderer Stelle im Text steht', () => {
    // Die Postleitzahl des Absenders im selben Ort, nicht bei der Anschrift.
    const text = 'Kehrort: Lindenstr. 14\nRechnung Nr. 5\nAbsender: Muster GmbH, Kirchweg 9, 70000 Musterstadt';
    const v = schlageObjektVor(text, [H])!;
    expect(v.grund).toBe('strasse_und_hausnummer');
    expect(v.satz).toBe('Straße und Hausnummer stimmen überein, Postleitzahl und Ort waren nicht gelesen.');
  });

  it('nennt sie, wenn sie unmittelbar hinter der Anschrift steht und stimmt', () => {
    const v = schlageObjektVor('Kehrort: Lindenstr. 14, 70000 Musterstadt', [H])!;
    expect(v.grund).toBe('strasse_hausnummer_und_plz');
    expect(v.satz).toBe('Straße, Hausnummer und Postleitzahl stimmen überein.');
  });
});

describe('Kleinigkeiten beim Lesen des Textes (Befund 7)', () => {
  const H: Zuordnungsobjekt = { id: 'obj-linden', strasse: 'Lindenstraße', hausnummer: '14', plz: '70000', ort: 'Musterstadt' };
  const JUNI: Zuordnungsobjekt = { id: 'obj-juni', strasse: 'Straße des 17. Juni', hausnummer: '5', plz: '70000', ort: 'Musterstadt' };
  const PLATZ: Zuordnungsobjekt = { id: 'obj-platz', strasse: 'Platz der Republik', hausnummer: '1', plz: '70000', ort: 'Musterstadt' };

  it('liest "14ab" nicht als Hausnummer 14', () => {
    expect(schlageObjektVor('Kehrort: Lindenstr. 14ab', [H])).toBeNull();
    expect(schlageObjektVor('Kehrort: Lindenstr. 14a', [H])).toBeNull();
    expect(schlageObjektVor('Kehrort: Lindenstr. 14', [H])?.objekt_id).toBe('obj-linden');
  });

  it('findet "Str. des 17. Juni 5" und "Pl. der Republik 1" auch vorn abgekuerzt', () => {
    expect(schlageObjektVor('Objekt: Str. des 17. Juni 5', [JUNI])).toMatchObject({ objekt_id: 'obj-juni', ungefaehr: false });
    expect(schlageObjektVor('Objekt: Pl. der Republik 1', [PLATZ])).toMatchObject({ objekt_id: 'obj-platz', ungefaehr: false });
    expect(schlageObjektVor('Objekt: Straße des 17. Juni 5, 70000 Musterstadt', [JUNI])?.objekt_id).toBe('obj-juni');
  });
});

// --- Warum kein Objekt vorgeschlagen ist, Issue #86 Punkt 2 -------------------

describe('Zwei Objekte an einer Anschrift: kein Vorschlag, aber ein Grund', () => {
  const VORDER: Zuordnungsobjekt = { ...LINDEN, id: 'obj-vorder' };
  const HINTER: Zuordnungsobjekt = { ...LINDEN, id: 'obj-hinter' };
  const text = 'Kehrort: Lindenstr. 14, 40213 Düsseldorf';

  it('schlaegt keines vor und nennt beide', () => {
    expect(schlageObjektVor(text, [VORDER, HINTER, AHORN])).toBeNull();
    expect(ordneObjektZu(text, [VORDER, HINTER, AHORN])).toMatchObject({
      vorschlag: null, mehrere: ['obj-vorder', 'obj-hinter'],
      erkennung: { antwort: 'mehrere', kandidat: null, kandidaten: ['obj-vorder', 'obj-hinter'] },
    });
  });

  it('nennt keine, wenn eines vorgeschlagen ist oder nichts dasteht', () => {
    expect(ordneObjektZu(text, [LINDEN, AHORN]).mehrere).toEqual([]);
    expect(ordneObjektZu('Rechnung ohne Anschrift', [VORDER, HINTER])).toMatchObject({
      vorschlag: null, mehrere: [], erkennung: { antwort: 'nicht_sicher', kandidat: null },
    });
  });

  it('sagt im Hinweis, welche Objekte passen, am Feld objekt', () => {
    expect(hinweisMehrereObjekte(['Grünleswiesen 21 (1)', 'Grünleswiesen 21 (2)'])).toEqual({
      feld: 'objekt',
      gewicht: 'leicht',
      art: 'zuordnung_mehrere_objekte',
      herkunft: 'nur_auffaellig',
      text: 'Die Anschrift passt auf „Grünleswiesen 21 (1)“ und „Grünleswiesen 21 (2)“. '
        + 'Vorgeschlagen ist deshalb keines; wählen Sie das richtige Objekt aus.',
    });
    expect(hinweisMehrereObjekte(['A 1', 'A 1 (2)', 'A 1 (3)'])!.text)
      .toContain('„A 1“, „A 1 (2)“ und „A 1 (3)“');
  });

  it('gibt bei weniger als zwei Namen keinen Hinweis', () => {
    expect(hinweisMehrereObjekte([])).toBeNull();
    expect(hinweisMehrereObjekte(['Lindenstraße 14'])).toBeNull();
  });
});

// --- Die Antwort nach ADR 0294, Issue #729 -----------------------------------------

describe('Die Rechnung antwortet in derselben Form wie Vertrag und Abrechnung (ADR 0294)', () => {
  it('nennt bei sicher dasselbe Objekt wie der Vorschlag', () => {
    const z = ordneObjektZu('Kehrort: Lindenstr. 14, 40213 Düsseldorf', [LINDEN, AHORN]);
    expect(z.vorschlag?.objekt_id).toBe('obj-linden');
    expect(z.erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'obj-linden', abweichungen: [] });
  });

  it('nennt bei anderer Postleitzahl und anderem Ort den Kandidaten, schlaegt ihn aber nicht vor', () => {
    const z = ordneObjektZu('Verbrauchsstelle: Lindenstr. 14, 50667 Köln', [LINDEN, AHORN]);
    expect(z.vorschlag).toBeNull();
    expect(z.erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'obj-linden' });
    expect(z.erkennung.abweichungen.map((a) => a.feld)).toEqual(['plz', 'ort']);
    // Der Ort steht aus dem freien Text nur in der Grundform da ("koeln"):
    // zum Berichtigen am Objekt taugt er nicht.
    expect(z.erkennung.berichtigen).toBe(false);
  });

  /* Lasse, 2026-10-06: berichtigt wird nur ueber eine eigene Route, die die
     Erkennung fuer das Dokument neu rechnet. Am freien Text einer Rechnung
     geht das nach dem Lesen nicht verlaesslich; die Rechnung bietet es nicht an. */
  it('bietet das Berichtigen nie an, auch nicht bei nur abweichender Postleitzahl', () => {
    const z = ordneObjektZu('Verbrauchsstelle: Lindenstr. 14, 40215 Düsseldorf', [LINDEN]);
    expect(z.erkennung).toMatchObject({
      antwort: 'sicher', kandidat: 'obj-linden', berichtigen: false, sonst: 'anderes_waehlen',
      abweichungen: [{ feld: 'plz', gelesen: '40215', bestand: '40213' }],
    });
  });

  it('sagt, warum es keinen Kandidaten gibt, wenn keine Anschrift dasteht', () => {
    expect(ordneObjektZu('Rechnung ohne Anschrift', [LINDEN]).erkennung).toMatchObject({
      antwort: 'nicht_sicher', kandidat: null,
      // Bis zum 2026-11-16: „Das Dokument nennt keine Anschrift, die zu einem
      // Ihrer Objekte passt.“ Er stand auch bei Dokumenten mit Anschrift (ADR 0511).
      satz: 'Auf dem Dokument steht keine Anschrift eines Ihrer Objekte.',
    });
    expect(ordneObjektZu('Kehrort: Lindenstr. 14', []).erkennung.satz).toBe('Es ist noch kein Objekt angelegt.');
  });
});

describe('Eine Hausnummer mit Unternummer bleibt eine (Issue #1593)', () => {
  const haeuser: Zuordnungsobjekt[] = [
    { id: 'unter', strasse: 'Ahornweg', hausnummer: '18/1', plz: '71000', ort: 'Musterstadt' },
  ];
  it('„18/1“ und „18 / 1“ erkennen das Haus mit „18/1“', () => {
    expect(ordneObjektZu('Verbrauchsstelle: Ahornweg 18/1, 71000 Musterstadt', haeuser).vorschlag?.objekt_id).toBe('unter');
    expect(ordneObjektZu('Ahornweg 18 / 1, 71000 Musterstadt', haeuser).vorschlag?.objekt_id).toBe('unter');
  });
  it('„18/1“ ist nicht das Haus „18“, und „18“ allein ist seit ADR 0511 das einzige Haus mit diesem Stamm', () => {
    // Bis zum 2026-11-16 war „18“ allein ein anderes Haus (#1593). Lasse hat
    // entschieden: passt genau ein angelegtes Haus, ohne Rueckfrage (ADR 0511).
    expect(ordneObjektZu('Ahornweg 18, 71000 Musterstadt', haeuser).vorschlag?.objekt_id).toBe('unter');
    const achtzehn: Zuordnungsobjekt[] = [{ ...haeuser[0], id: 'achtzehn', hausnummer: '18' }];
    expect(ordneObjektZu('Ahornweg 18/1, 71000 Musterstadt', achtzehn).vorschlag).toBeNull();
  });
  it('ein Datum mit Schraegstrich wird keine Hausnummer', () => {
    expect(ordneObjektZu('Ahornweg 18, Rechnung 12/2025', [{ ...haeuser[0], id: 'achtzehn', hausnummer: '18' }]).vorschlag?.objekt_id).toBe('achtzehn');
  });
});

describe('Anschrift fast passend (ADR 0511, Issue #1723)', () => {
  const VORNE: Zuordnungsobjekt = { id: 'vorne', strasse: 'Karpatenstraße', hausnummer: '18/1', plz: '70000', ort: 'Musterstadt' };
  const HINTEN: Zuordnungsobjekt = { ...VORNE, id: 'hinten', hausnummer: '18/2' };
  const OLGA: Zuordnungsobjekt = { id: 'olga', strasse: 'Olgastraße', hausnummer: '17', plz: '73760', ort: 'Ostfildern' };
  const POLICE = 'Versicherungsschein\nVersicherungsort: Karpatenstraße 18/18.1+18.2, 70010 Musterstat\nBeitrag 412,00 EUR';
  const ZIMMEREI = 'Rechnung Nr. 2025-114\nBauvorhaben: Karpatenstraße 18 in Musterstadt\nSumme 1.240,00 EUR';
  const WIRTSCHAFTSPLAN = 'Wirtschaftsplan 2025\nWEG Orgastr. 1/1, 73760 Ostfildern\nHausgeld je Monat 310,00 EUR';

  it('nur 18/1 angelegt: die Police mit Sammelnummer, falscher Postleitzahl und Tippfehler im Ort ist sicher 18/1', () => {
    const z = ordneObjektZu(POLICE, [VORNE, OLGA]);
    expect(z.vorschlag?.objekt_id).toBe('vorne');
    expect(z.vorschlag?.fast_passend).toBe(true);
    expect(z.erkennung).toMatchObject({ antwort: 'sicher', kandidat: 'vorne' });
  });

  it('nur 18/1 angelegt: die Rechnung mit „18“ ohne Zusatz ist sicher 18/1', () => {
    expect(ordneObjektZu(ZIMMEREI, [VORNE, OLGA]).vorschlag?.objekt_id).toBe('vorne');
  });

  it('18/1 und 18/2 angelegt: dieselben Dokumente stehen mit beiden zur Wahl, keines vorbelegt', () => {
    for (const text of [POLICE, ZIMMEREI]) {
      const z = ordneObjektZu(text, [VORNE, HINTEN, OLGA]);
      expect(z.vorschlag).toBeNull();
      expect(z.erkennung.antwort).toBe('mehrere');
      expect(z.erkennung.kandidaten.sort()).toEqual(['hinten', 'vorne']);
    }
  });

  it('der Wirtschaftsplan mit verlesener Strasse und Hausnummer: das einzige Haus an Postleitzahl und Ort', () => {
    const z = ordneObjektZu(WIRTSCHAFTSPLAN, [VORNE, HINTEN, OLGA]);
    expect(z.vorschlag?.objekt_id).toBe('olga');
    expect(z.erkennung.antwort).toBe('sicher');
  });

  it('eine klar andere Strasse am selben Ort ist nicht das Haus (das Nachbarhaus ist nicht angelegt)', () => {
    expect(ordneObjektZu('Betriebskostenabrechnung 2024\nLindenweg 4, 73760 Ostfildern', [OLGA]).vorschlag).toBeNull();
  });

  it('eine Nachbarnummer derselben Strasse ist nicht das Haus, auch nicht am selben Ort', () => {
    expect(ordneObjektZu('Olgastraße 19, 73760 Ostfildern', [OLGA]).vorschlag).toBeNull();
  });

  it('eine eigene Unternummer steht nicht fuer das andere Haus: „18/3“ ist nicht 18/1', () => {
    expect(ordneObjektZu('Karpatenstraße 18/3, 70000 Musterstadt', [VORNE]).vorschlag).toBeNull();
  });

  it('genau passend geht vor fast passend: „18/2“ ist 18/2, auch wenn 18/1 angelegt ist', () => {
    expect(ordneObjektZu('Karpatenstraße 18/2, 70000 Musterstadt', [VORNE, HINTEN]).vorschlag?.objekt_id).toBe('hinten');
  });
});
