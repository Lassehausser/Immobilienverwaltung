// Die Liste bekannter Namen und der Abgleich am Dokument. ADR 0389, Issues
// #910, #945, #918. Rein: keine Datenbank. Die Namen sind erfunden, nach dem
// Muster der Laeufe vom 2026-10-08.

import { describe, expect, it } from 'vitest';
import {
  namensschluessel, ohneMieter, stehtNurImVordruck, vergleicheVermieter, vermieterUndVertreter,
} from '@/lib/beleg/personen';
import { findeName, gleicheNamenAb, NAMENSROLLEN, type GemerkterName } from '@/lib/beleg/bekannte-namen';
import {
  antwortErlaubt, gehoertInDieListe, heutigeAntwort, HINWEISANTWORTEN, mitNamensrolle,
} from '@/lib/beleg/hinweisantworten';
import {
  anschriftzeile, lesungIstFremd, namensabgleichAus, profilnameAus, vertragIstFremd,
} from '@/lib/server/bekannte-namen';
import { dokumentangabenDesVertrags, vermieterbefund, vermieterhinweis } from '@/lib/server/vertragsvorschlag';
import { alsFremderVertrag, archivsatz } from '@/lib/server/archiv';
import { fruehererVertragAusLesung } from '@/lib/server/mietanpassung';

const PROFIL = {
  anzeigename: 'Johann und Petra Beispiel GbR', gesellschaft_name: 'Johann und Petra Beispiel GbR',
  vorname: 'Petra', nachname: 'Beispiel',
};

function eintrag(name: string, rolle: GemerkterName['rolle'], id = `id-${name}`): GemerkterName {
  return { id, name, schluessel: namensschluessel(name), rolle, geaendert_am: '2026-10-16T10:00:00Z' };
}

const OHNE = { datei: null, mieter: [], anschrift: null, lage: null };

describe('Vermieter und Vertreter (ADR 0389, Punkt 8; #945)', () => {
  it('trennt den Vertreter ab, statt ihn zu verwerfen', () => {
    expect(vermieterUndVertreter('Erich Vormann, vertreten durch Muster Hausverwaltung GmbH'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Muster Hausverwaltung GmbH' });
    expect(vermieterUndVertreter('Muster Hausverwaltung GmbH für Erich Vormann'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Muster Hausverwaltung GmbH' });
    expect(vermieterUndVertreter('Erich Vormann c/o Kurt Muster, Musterweg 3, 70000 Stadt'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Kurt Muster' });
  });

  it('kennt auch Bevollmaechtigte, Verwalter, die Hausverwaltung und „handelnd durch“ (Durchsicht von C1, Befund 3)', () => {
    expect(vermieterUndVertreter('Erich Vormann, gesetzlich vertreten durch Kurt Muster'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Kurt Muster' });
    expect(vermieterUndVertreter('Erich Vormann, bevollmächtigt: Kurt Muster'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Kurt Muster' });
    expect(vermieterUndVertreter('Erich Vormann, Bevollmächtigter Kurt Muster'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Kurt Muster' });
    expect(vermieterUndVertreter('Erich Vormann, Verwalterin Petra Muster'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Petra Muster' });
    expect(vermieterUndVertreter('Erich Vormann, Hausverwaltung Muster GmbH'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Hausverwaltung Muster GmbH' });
    expect(vermieterUndVertreter('Vormann GmbH, handelnd durch Kurt Muster'))
      .toEqual({ vermieter: 'Vormann GmbH', vertreter: 'Kurt Muster' });
    // Am Anfang trennt das Wort nichts ab: dort nennt es den Vertreter zuerst.
    expect(vermieterUndVertreter('Hausverwaltung Muster GmbH für Erich Vormann'))
      .toEqual({ vermieter: 'Erich Vormann', vertreter: 'Hausverwaltung Muster GmbH' });
    expect(vermieterUndVertreter('Hausverwaltung Muster GmbH'))
      .toEqual({ vermieter: 'Hausverwaltung Muster GmbH', vertreter: null });
  });

  it('laesst einen Namen ohne Vertreter, wie er ist, ohne Anschrift', () => {
    expect(vermieterUndVertreter('Johann und Petra Beispiel GbR, Musterweg 3, 70000 Stadt'))
      .toEqual({ vermieter: 'Johann und Petra Beispiel GbR', vertreter: null });
    expect(vermieterUndVertreter('Gesellschaft für Wohnen GmbH')).toEqual({ vermieter: 'Gesellschaft für Wohnen GmbH', vertreter: null });
    expect(vermieterUndVertreter(null)).toEqual({ vermieter: '', vertreter: null });
  });

  it('vergleicht mit dem Profil weiter den Vertretenen', () => {
    expect(vergleicheVermieter('Johan Beispiel GbR, vertreten durch Erich Vormann', PROFIL)?.passt).toBe(true);
    expect(vergleicheVermieter('Erich Vormann, vertreten durch Johann und Petra Beispiel GbR', PROFIL)?.passt).toBe(false);
  });
});

describe('Ein Mieter ist nie der Vermieter (#945, Nebenbefund)', () => {
  const mieter = [{ vorname: 'Anna', nachname: 'Meier' }];

  it('nimmt eine Partei heraus, die genau einen Mieter nennt', () => {
    expect(ohneMieter('Erich Vormann und Anna Meier', mieter)).toBe('Erich Vormann');
    expect(ohneMieter('Erich Vormann, Anna Meier', mieter)).toBe('Erich Vormann');
    expect(ohneMieter('Anna Meier', mieter)).toBe('');
  });

  it('laesst einen Vermieter stehen, der nur den Familiennamen teilt', () => {
    expect(ohneMieter('Kurt Meier', mieter)).toBe('Kurt Meier');
    expect(ohneMieter('Erich Vormann', [])).toBe('Erich Vormann');
  });
});

describe('Die Fusszeile des Vordrucks ist nie der Vermieter (ADR 0389, Punkt 10; #910, Notiz 6)', () => {
  const fusszeile = 'Mietvertrag des Verlags Muster Formulare GmbH, Version 07/2009';

  it('erkennt einen Namen, der nur im Aufdruck steht', () => {
    const seite = ['§ 4 Miete', 'Die Miete beträgt monatlich 500 Euro.', fusszeile].join('\n');
    expect(stehtNurImVordruck('Muster Formulare GmbH', [seite, `Seite 3\n${fusszeile}`])).toBe(true);
  });

  it('nicht, wenn der Name auch als Vermieter dasteht', () => {
    const seite = ['Zwischen', 'Muster Formulare GmbH (Vermieter)', 'und Anna Meier (Mieter)', fusszeile].join('\n');
    expect(stehtNurImVordruck('Muster Formulare GmbH', [seite])).toBe(false);
    expect(stehtNurImVordruck('Muster Formulare GmbH', ['Muster Formulare GmbH\nMusterweg 3'])).toBe(false);
  });

  it('nur ganze Woerter, und „Ausgabe“ oder „Version“ allein machen keinen Vordruck (Befund 9)', () => {
    expect(stehtNurImVordruck('Müller Immobilien GmbH', ['Müller Immobilien GmbH · Ausgabe 2024'])).toBe(false);
    expect(stehtNurImVordruck('Müller Immobilien GmbH', ['Müller Immobilien GmbH, Version 2'])).toBe(false);
    expect(stehtNurImVordruck('Müller Immobilien GmbH', ['Müller Immobilien GmbH, Bestellerweg 4'])).toBe(false);
    expect(stehtNurImVordruck('Müller Immobilien GmbH', ['© Müller Immobilien GmbH, Bestell-Nr. 12'])).toBe(true);
  });

  it('sagt ohne Text und ohne Namen nichts', () => {
    expect(stehtNurImVordruck('Muster Formulare GmbH', [])).toBe(false);
    expect(stehtNurImVordruck('Muster Formulare GmbH', ['Anderer Text'])).toBe(false);
    expect(stehtNurImVordruck(null, [fusszeile])).toBe(false);
  });
});

describe('Die Liste bekannter Namen (ADR 0389, Punkte 1 und 2)', () => {
  it('kennt fuenf Rollen', () => {
    expect(NAMENSROLLEN).toEqual(['bin_ich', 'vertrete_ich', 'hausverwaltung', 'frueherer_eigentuemer', 'fremd']);
  });

  it('kennt einen Namen nur mit demselben Schluessel: Reihenfolge und Bindewort zaehlen nicht', () => {
    const namen = [eintrag('Anna und Bernd Vormann GbR', 'vertrete_ich')];
    expect(namensschluessel('Bernd & Anna Vormann')).toBe(namensschluessel('Anna und Bernd Vormann GbR'));
    expect(findeName('Bernd & Anna Vormann', namen).genau?.rolle).toBe('vertrete_ich');
  });

  // Durchsicht von C1, Befund 1: nur aehnlich ist nie bekannt, fuer keine Rolle.
  it('nimmt einen nur aehnlichen Namen nie als bekannt, sondern als Vorbelegung', () => {
    for (const [gelesen, gemerkt] of [
      ['Hans Meier', 'Hans Maier'],
      ['Anna Müller', 'Hans und Anna Müller'],
      ['Hans und Anna Müller', 'Anna Müller'],
      ['Müller GbR', 'Hans Müller'],
    ] as const) {
      const namen = [eintrag(gemerkt, 'fremd')];
      expect(findeName(gelesen, namen), gelesen).toEqual({ genau: null, aehnlich: namen[0] });
      expect(gleicheNamenAb(gelesen, PROFIL, namen), gelesen).toEqual({ ergebnis: 'unterschied', eintrag: null, aehnlich: namen[0] });
      expect(vertragIstFremd(gelesen, [], { profil: PROFIL, namen }), gelesen).toBe(false);
      const { abgleich } = namensabgleichAus({ wortlaut: gelesen, profil: PROFIL, namen, dokument: OHNE });
      expect(abgleich, gelesen).toMatchObject({
        ergebnis: 'unterschied', rolle: null, name_id: null, nicht_meins: false,
        vorbelegung: { name_id: namen[0].id, name: gemerkt, rolle: 'fremd' },
      });
    }
  });

  it('nimmt einen anderen Namen nicht fuer einen gemerkten', () => {
    expect(findeName('Kurt Vormann', [eintrag('Vormann GbR', 'fremd')]).genau).toBeNull();
    expect(findeName('Stadtwerke Musterstadt GmbH', [eintrag('Erich Vormann', 'fremd')])).toEqual({ genau: null, aehnlich: null });
    expect(findeName('', [eintrag('Erich Vormann', 'fremd')])).toEqual({ genau: null, aehnlich: null });
  });

  it('belegt nichts vor, wenn zwei aehnliche Eintraege verschiedene Rollen tragen', () => {
    const namen = [eintrag('Anna Vormann', 'fremd'), eintrag('Bernd Vormann', 'vertrete_ich')];
    expect(findeName('Anna und Bernd Vormann', namen)).toEqual({ genau: null, aehnlich: null });
  });

  it('passt vor bekannt vor unterschied, und null ohne Profil und Eintrag', () => {
    const namen = [eintrag('Erich Vormann', 'vertrete_ich')];
    expect(gleicheNamenAb('Johan Beispiel GbR', PROFIL, namen).ergebnis).toBe('passt');
    expect(gleicheNamenAb('Erich Vormann', PROFIL, namen)).toMatchObject({ ergebnis: 'bekannt', eintrag: { rolle: 'vertrete_ich' } });
    expect(gleicheNamenAb('Kurt Muster', PROFIL, namen)).toEqual({ ergebnis: 'unterschied', eintrag: null, aehnlich: null });
    expect(gleicheNamenAb('Kurt Muster', null, namen)).toEqual({ ergebnis: null, eintrag: null, aehnlich: null });
    expect(gleicheNamenAb('Erich Vormann', null, namen).ergebnis).toBe('bekannt');
  });
});

describe('Antworten auf die Namensfrage (ADR 0389, Punkte 6 und 7)', () => {
  it('sind bei Vertrag und Abrechnung dieselben fuenf Rollen', () => {
    expect(HINWEISANTWORTEN.vertrag_anderer_vermieter).toEqual(NAMENSROLLEN);
    expect(HINWEISANTWORTEN.abrechnung_anderer_absender).toEqual(NAMENSROLLEN);
    expect(gehoertInDieListe('vertrag_anderer_vermieter', 'frueherer_eigentuemer')).toBe(true);
    expect(gehoertInDieListe('vertrag_lage_vorhanden', 'andere_einheit')).toBe(false);
  });

  it('nehmen die alten Antworten in ihrer heutigen Form an', () => {
    expect(heutigeAntwort('vertrag_anderer_vermieter', 'frueherer_eigentuemer_wohnt')).toBe('frueherer_eigentuemer');
    expect(heutigeAntwort('vertrag_anderer_vermieter', 'frueherer_eigentuemer_ausgezogen')).toBe('frueherer_eigentuemer');
    expect(heutigeAntwort('abrechnung_anderer_absender', 'schreibt_fuer_mich')).toBe('hausverwaltung');
    expect(heutigeAntwort('abrechnung_anderer_absender', 'constructor')).toBe('constructor');
    expect(antwortErlaubt('vertrag_anderer_vermieter', heutigeAntwort('vertrag_anderer_vermieter', 'frueherer_eigentuemer_wohnt'))).toBe(true);
  });

  it('die Rolle aus der Liste steht an der Frage, eine Antwort am Dokument geht vor', () => {
    const frage = { art: 'vertrag_anderer_vermieter', antwort: null };
    const rolle = { rolle: 'vertrete_ich', geaendert_am: '2026-10-16T10:00:00Z' };
    expect(mitNamensrolle([frage], rolle)).toEqual([{ ...frage, antwort: { antwort: 'vertrete_ich', am: '2026-10-16T10:00:00Z' } }]);
    const alt = { art: 'vertrag_anderer_vermieter', antwort: { antwort: 'frueherer_eigentuemer_wohnt', am: 'x' } };
    expect(mitNamensrolle([alt], rolle)).toEqual([alt]);
    expect(mitNamensrolle([{ art: 'vertrag_lage_vorhanden', antwort: null }], rolle)[0].antwort).toBeNull();
    expect(mitNamensrolle([frage], null)).toEqual([frage]);
  });
});

describe('Der Abgleich am Dokument (ADR 0389, Punkt 5; #910)', () => {
  const dokument = { datei: 'vertrag-eg.pdf', mieter: ['Anna Meier'], anschrift: 'Musterweg 3, 70000 Stadt', lage: 'EG' };

  it('nennt gelesenen Namen, Vertreter, Profilnamen, Ergebnis und das Dokument', () => {
    const { abgleich } = namensabgleichAus({
      wortlaut: 'Erich Vormann, vertreten durch Johann und Petra Beispiel GbR',
      profil: PROFIL, namen: [], mieter: [{ vorname: 'Anna', nachname: 'Meier' }], dokument,
    });
    expect(abgleich).toEqual({
      ergebnis: 'unterschied', gelesen: 'Erich Vormann',
      wortlaut: 'Erich Vormann, vertreten durch Johann und Petra Beispiel GbR',
      vertreter: 'Johann und Petra Beispiel GbR', vertreter_wie_profil: true, vertreter_rolle: null,
      profilname: 'Johann und Petra Beispiel GbR', rolle: null, name_id: null, vorbelegung: null, nicht_meins: false, vordruck: false,
      ...dokument,
    });
  });

  it('bei einem bekannten Namen mit Rolle und Kennung des Eintrags', () => {
    const { abgleich, eintrag: e } = namensabgleichAus({
      wortlaut: 'Erich Vormann', profil: PROFIL, namen: [eintrag('Erich Vormann', 'fremd', 'n-7')], dokument: OHNE,
    });
    expect(abgleich).toMatchObject({ ergebnis: 'bekannt', rolle: 'fremd', name_id: 'n-7', nicht_meins: true });
    expect(e?.id).toBe('n-7');
  });

  it('der Vertreter bekommt von selbst keine Rolle und wird nie der Name', () => {
    const { abgleich } = namensabgleichAus({
      wortlaut: 'Erich Vormann vertreten durch Muster Hausverwaltung GmbH', profil: PROFIL,
      namen: [eintrag('Muster Hausverwaltung GmbH', 'hausverwaltung')], dokument: OHNE,
    });
    expect(abgleich).toMatchObject({
      ergebnis: 'unterschied', gelesen: 'Erich Vormann', vertreter: 'Muster Hausverwaltung GmbH',
      vertreter_rolle: 'hausverwaltung', rolle: null,
    });
  });

  it('ein Name nur im Vordruck ist nichts zu vergleichen', () => {
    const { abgleich } = namensabgleichAus({ wortlaut: 'Muster Formulare GmbH', profil: PROFIL, namen: [], vordruck: true, dokument: OHNE });
    expect(abgleich).toMatchObject({ ergebnis: null, gelesen: null, vordruck: true, wortlaut: 'Muster Formulare GmbH' });
    expect(vermieterbefund(abgleich)).toBeNull();
  });

  it('der Hinweis steht da bei einem Unterschied und bei einem bekannten Namen, nicht bei passt', () => {
    const unterschied = namensabgleichAus({ wortlaut: 'Erich Vormann', profil: PROFIL, namen: [], dokument: OHNE }).abgleich;
    expect(vermieterbefund(unterschied)).toMatchObject({ art: 'vertrag_anderer_vermieter', bezug: 'erich vormann' });
    const bekannt = namensabgleichAus({ wortlaut: 'Erich Vormann', profil: PROFIL, namen: [eintrag('Erich Vormann', 'vertrete_ich')], dokument: OHNE }).abgleich;
    expect(vermieterbefund(bekannt)?.art).toBe('vertrag_anderer_vermieter');
    const passt = namensabgleichAus({ wortlaut: 'Johan Beispiel GbR', profil: PROFIL, namen: [], dokument: OHNE }).abgleich;
    expect(vermieterbefund(passt)).toBeNull();
  });

  it('der Hinweis ohne Liste fragt nicht mehr, wenn nur ein Mieter den Vermieter fremd machte', () => {
    const profil = { anzeigename: '', vorname: 'Petra', nachname: 'Beispiel', gesellschaft: null } as unknown as Parameters<typeof vermieterhinweis>[1];
    expect(vermieterhinweis('Petra Beispiel, vertreten durch Kurt Muster', profil)).toBeNull();
  });

  it('nennt Anschrift, Profilname und Dokument in einer Zeile', () => {
    expect(anschriftzeile('Musterweg', '3', '70000', 'Stadt')).toBe('Musterweg 3, 70000 Stadt');
    expect(anschriftzeile(null, null, null, 'Stadt')).toBe('Stadt');
    expect(anschriftzeile(null, '', null, undefined)).toBeNull();
    expect(profilnameAus({ anzeigename: '', gesellschaft_name: null, vorname: 'Petra', nachname: 'Beispiel' })).toBe('Petra Beispiel');
    expect(profilnameAus(null)).toBeNull();
    expect(dokumentangabenDesVertrags('a.pdf', [{ vorname: 'Anna', nachname: 'Meier' }], {
      objekt_strasse: { wert: 'Musterweg' }, objekt_hausnummer: { wert: '3' }, einheit_bezeichnung: { wert: ' EG ' },
    } as never)).toEqual({ datei: 'a.pdf', mieter: ['Anna Meier'], anschrift: 'Musterweg 3', lage: 'EG' });
  });
});

describe('Ein Vertrag eines anderen Vermieters geht ins Archiv (ADR 0389, Punkt 9)', () => {
  const lage = { profil: PROFIL, namen: [eintrag('Erich Vormann', 'fremd')] };
  const lesung = {
    vorschlag: { form: 'mietvertrag', mietbeginn: '2001-04-01' },
    roh: {
      vermieter: 'Erich Vormann', mieter: [{ vorname: 'Anna', nachname: 'Meier' }],
      objekt_strasse: 'Musterweg', objekt_hausnummer: '3',
    },
  };

  it('nur, wenn der Name in der Liste fremd ist und nicht zum Profil passt', () => {
    expect(lesungIstFremd(lesung, lage)).toBe(true);
    expect(lesungIstFremd(lesung, { profil: PROFIL, namen: [eintrag('Erich Vormann', 'frueherer_eigentuemer')] })).toBe(false);
    expect(lesungIstFremd(lesung, { profil: PROFIL, namen: [] })).toBe(false);
    expect(vertragIstFremd('Johan Beispiel GbR', [], { profil: PROFIL, namen: [eintrag('Johan Beispiel GbR', 'fremd')] })).toBe(false);
    expect(lesungIstFremd({ vorschlag: { form: 'eigene_abrechnung' }, roh: { vermieter: 'Erich Vormann' } }, lage)).toBe(false);
    // Der Vermieter wird aus der Rohfassung gelesen, wie im Vertragsvorschlag;
    // im geprueften Vertrag gibt es ihn nicht (CI von #1232).
    expect(lesungIstFremd({ vorschlag: { form: 'mietvertrag', vermieter: 'Erich Vormann' }, roh: {} }, lage)).toBe(false);
    expect(lesungIstFremd(null, lage)).toBe(false);
  });

  it('urteilt mit der Sicherheit des Vermieterfeldes wie der Vorschlag (Befund 8)', () => {
    // Ein unsicher gelesenes Wort macht den eigenen Vermieter nicht fremd,
    // solange der Familienname des Profils dasteht: dann ist er auch nicht als fremd archiviert.
    const unsicher = { profil: PROFIL, namen: [eintrag('Erika Mcrtu Beispiel', 'fremd')] };
    const l = (minimum: number) => ({
      vorschlag: { form: 'mietvertrag' }, roh: { vermieter: 'Erika + Mcrtu Beispiel' }, verankerung: { vermieter: { minimum } },
    });
    expect(lesungIstFremd(l(0.5), unsicher)).toBe(false);
    expect(lesungIstFremd(l(0.99), unsicher)).toBe(true);
  });

  it('steht im Archiv als vom Vermieter eingeordnet', () => {
    const v = fruehererVertragAusLesung({ id: 'k-1', objekt_id: null, geltende_art: 'mietvertrag' }, lesung.vorschlag, lesung.roh);
    expect(alsFremderVertrag(v)).toMatchObject({
      beleg_id: 'k-1', archiv: true, grund: 'vermieter_ist_jemand_anderes', eingeordnet_von: 'vermieter',
      archivsatz: archivsatz('vermieter_ist_jemand_anderes'), datum: '2001-04-01',
    });
  });
});
