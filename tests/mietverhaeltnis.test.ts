// Mietverhaeltnisse: Pflichtangaben, Zeitreihen und der Umzug aus Fassung 1.
//
// Anlass: Vorauszahlung und Personenzahl hingen an der Einheit. Eine Wohnung
// ueberlebt ihre Mieter, also blieb beim Wechsel der Betrag des Vorgaengers
// stehen und wurde stillschweigend dem Nachfolger zugerechnet. Beide Angaben
// gehoeren an das Mietverhaeltnis und dort an einen Stichtag.
//
// Weicht ein erwarteter Wert ab, ist das ein Fachlogikfehler oder eine neue
// Entscheidung, nie eine Testanpassung (AGENTS.md Regel 5).

import { describe, expect, it } from 'vitest';
import { ausSicherung } from '@/app/speicher';
import { offenePunkteTexte } from '@/app/texte/offene-punkte';
import {
  neueEinheit,
  neuePersonenstufe,
  neuesMietverhaeltnis,
  neueVorauszahlung,
  offenePunkteMietverhaeltnis as offenePunkteRoh,
  type Einheit,
  type Mietverhaeltnis,
} from '@/lib/modell';

/**
 * Die Saetze zu den offenen Punkten, wie die Oberflaeche sie anzeigt.
 *
 * Seit ADR 0055 gibt der Kern Befunde zurueck und keine Saetze. Die
 * Zusicherungen unten pruefen weiterhin den Wortlaut: sie sind der Nachweis,
 * dass der Umzug der Texte nach app/texte/ nichts veraendert hat.
 */
function offenePunkteMietverhaeltnis(
  mv: Mietverhaeltnis, einheiten: Einheit[], alle: Mietverhaeltnis[] = [],
): string[] {
  return offenePunkteTexte(offenePunkteRoh(mv, einheiten, alle), 'mietverhaeltnis');
}

/** Ein Mietverhaeltnis, an dem nichts fehlt. Basis fuer die Abweichungen. */
function vollstaendig(id = 'mv1', einheitId = 'e1'): Mietverhaeltnis {
  const mv = neuesMietverhaeltnis(id, 'o1', einheitId);
  mv.bezeichnung = 'Einheit 1 oben links';
  mv.beginn = '2024-08-01';
  mv.ende = '';
  const vz = neueVorauszahlung('vz1');
  vz.gueltig_ab = '2024-08-01';
  vz.betriebskosten_euro = '120,00';
  mv.vorauszahlungen = [vz];
  const pz = neuePersonenstufe('pz1');
  pz.gueltig_ab = '2024-08-01';
  pz.personen = '2';
  mv.personenstufen = [pz];
  return mv;
}

const EINHEITEN: Einheit[] = [
  { ...neueEinheit('e1', 'o1'), bezeichnung: 'EG links' },
  { ...neueEinheit('e2', 'o1'), bezeichnung: 'OG rechts' },
];

describe('Pflichtangaben', () => {
  it('ein vollstaendiges Mietverhaeltnis hat keine offenen Punkte', () => {
    expect(offenePunkteMietverhaeltnis(vollstaendig(), EINHEITEN)).toEqual([]);
  });

  it('ein frisch angelegtes nennt jede fehlende Angabe', () => {
    const offen = offenePunkteMietverhaeltnis(neuesMietverhaeltnis('x', 'o1', ''), EINHEITEN);
    expect(offen).toContain('Bezeichnung des Mietverhältnisses');
    expect(offen).toContain('Einheit auswählen');
    expect(offen).toContain('Beginn des Mietverhältnisses');
    expect(offen).toContain('Mindestens eine Vorauszahlung mit Gültigkeitsdatum');
    expect(offen).toContain('Mindestens eine Angabe zur Personenzahl mit Gültigkeitsdatum');
  });

  it('eine geloeschte Wohnung faellt auf, statt still weiterzuzeigen', () => {
    const mv = vollstaendig('mv1', 'geloescht');
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN).join(' '))
      .toContain('gibt es nicht mehr');
  });

  it('ein Ende vor dem Beginn wird abgewiesen', () => {
    const mv = { ...vollstaendig(), ende: '2024-07-31' };
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN).join(' '))
      .toContain('liegt vor dem Beginn');
  });

  it('ein Datum, das es nicht gibt, wird abgewiesen', () => {
    // 2025-02-30 besteht jede Mustererkennung und ist trotzdem kein Datum.
    const mv = { ...vollstaendig(), beginn: '2025-02-30' };
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN)).toContain('Beginn: kein gültiges Datum');
  });

  it('ein leeres Ende heisst laufend und ist kein Mangel', () => {
    expect(offenePunkteMietverhaeltnis({ ...vollstaendig(), ende: '' }, EINHEITEN)).toEqual([]);
  });
});

describe('Vorauszahlung als Zeitreihe', () => {
  it('eine zweite Stufe mit spaeterem Datum ist zulaessig', () => {
    const mv = vollstaendig();
    const zweite = neueVorauszahlung('vz2');
    zweite.gueltig_ab = '2025-01-01';
    zweite.betriebskosten_euro = '140,00';
    mv.vorauszahlungen = [...mv.vorauszahlungen, zweite];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN)).toEqual([]);
  });

  it('zwei Stufen mit demselben Datum sind ein Widerspruch', () => {
    const mv = vollstaendig();
    const zweite = neueVorauszahlung('vz2');
    zweite.gueltig_ab = '2024-08-01';
    zweite.betriebskosten_euro = '140,00';
    mv.vorauszahlungen = [...mv.vorauszahlungen, zweite];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN).join(' '))
      .toContain('gibt es schon eine Vorauszahlung');
  });

  it('beginnt die erste Stufe nach dem Mietbeginn, fehlt ein Zeitraum', () => {
    // Sonst gaebe es Miettage, fuer die kein Betrag bekannt ist, und die
    // Abrechnung rechnete stillschweigend mit null.
    const mv = vollstaendig();
    mv.vorauszahlungen = [{ ...mv.vorauszahlungen[0], gueltig_ab: '2024-09-01' }];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN).join(' '))
      .toContain('Für die Zeit dazwischen ist kein Betrag bekannt');
  });

  it('eine Stufe vor dem Mietbeginn wird abgewiesen', () => {
    const mv = vollstaendig();
    mv.vorauszahlungen = [{ ...mv.vorauszahlungen[0], gueltig_ab: '2024-07-01' }];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN).join(' '))
      .toContain('vor dem Beginn des Mietverhältnisses');
  });

  it('Heizkosten duerfen leer bleiben, aber nicht unsinnig sein', () => {
    const mv = vollstaendig();
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN)).toEqual([]);
    mv.vorauszahlungen = [{ ...mv.vorauszahlungen[0], heizkosten_euro: '80 Euro' }];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN).join(' '))
      .toContain('Heizkosten sind kein gültiger Betrag');
  });
});

describe('Personenzahl als Zeitreihe', () => {
  it('zwei Nachkommastellen sind zugelassen', () => {
    const mv = vollstaendig();
    mv.personenstufen = [{ ...mv.personenstufen[0], personen: '2,23' }];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN)).toEqual([]);
  });

  it('drei Nachkommastellen nicht', () => {
    // Dieselbe Pruefung wie die spaetere Umrechnung. Frueher nahm die Maske
    // mehr an, als das Rechnen verarbeiten konnte.
    const mv = vollstaendig();
    mv.personenstufen = [{ ...mv.personenstufen[0], personen: '2,229' }];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN).join(' '))
      .toContain('höchstens zwei Nachkommastellen');
  });

  it('null Personen sind eine Angabe, kein fehlender Wert', () => {
    // Leerstand innerhalb eines laufenden Mietverhaeltnisses, etwa waehrend
    // eines langen Auslandsaufenthalts. Unbekannt und null sind verschieden.
    const mv = vollstaendig();
    mv.personenstufen = [{ ...mv.personenstufen[0], personen: '0' }];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN)).toEqual([]);
  });

  it('ein Zuzug mitten im Jahr ist eine zweite Stufe', () => {
    const mv = vollstaendig();
    const zweite = neuePersonenstufe('pz2');
    zweite.gueltig_ab = '2025-03-15';
    zweite.personen = '3';
    mv.personenstufen = [...mv.personenstufen, zweite];
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN)).toEqual([]);
  });
});

describe('Ueberschneidungen derselben Wohnung (ADR 0029)', () => {
  it('zwei laufende Mietverhaeltnisse derselben Wohnung gehen nicht', () => {
    const alt = vollstaendig('mv1', 'e1');
    const neu = vollstaendig('mv2', 'e1');
    neu.bezeichnung = 'Einheit 1 ab 2025';
    neu.beginn = '2025-01-01';
    neu.vorauszahlungen = [{ ...neu.vorauszahlungen[0], gueltig_ab: '2025-01-01' }];
    neu.personenstufen = [{ ...neu.personenstufen[0], gueltig_ab: '2025-01-01' }];
    const offen = offenePunkteMietverhaeltnis(neu, EINHEITEN, [alt, neu]);
    expect(offen.join(' ')).toContain('überschneidet sich');
  });

  it('die Meldung nennt beide Auswege, nicht nur einen', () => {
    const alt = vollstaendig('mv1', 'e1');
    const neu = vollstaendig('mv2', 'e1');
    neu.beginn = '2025-01-01';
    neu.vorauszahlungen = [{ ...neu.vorauszahlungen[0], gueltig_ab: '2025-01-01' }];
    neu.personenstufen = [{ ...neu.personenstufen[0], gueltig_ab: '2025-01-01' }];
    const text = offenePunkteMietverhaeltnis(neu, EINHEITEN, [alt, neu]).join(' ');
    expect(text).toContain('einen Tag früher');
    expect(text).toContain('einen Tag später');
  });

  it('der Uebergabetag selbst ist schon eine Ueberschneidung', () => {
    // Vertraege nennen haeufig denselben Tag: der alte endet am 30.06., der
    // neue beginnt am 30.06. Fuer eine Datumsrechnung ist das ein Tag mit
    // zwei Mietern.
    const alt = { ...vollstaendig('mv1', 'e1'), ende: '2025-06-30' };
    const neu = vollstaendig('mv2', 'e1');
    neu.beginn = '2025-06-30';
    neu.vorauszahlungen = [{ ...neu.vorauszahlungen[0], gueltig_ab: '2025-06-30' }];
    neu.personenstufen = [{ ...neu.personenstufen[0], gueltig_ab: '2025-06-30' }];
    expect(offenePunkteMietverhaeltnis(neu, EINHEITEN, [alt, neu]).join(' '))
      .toContain('überschneidet sich');
  });

  it('ein Tag Abstand genuegt', () => {
    const alt = { ...vollstaendig('mv1', 'e1'), ende: '2025-06-29' };
    const neu = vollstaendig('mv2', 'e1');
    neu.beginn = '2025-06-30';
    neu.vorauszahlungen = [{ ...neu.vorauszahlungen[0], gueltig_ab: '2025-06-30' }];
    neu.personenstufen = [{ ...neu.personenstufen[0], gueltig_ab: '2025-06-30' }];
    expect(offenePunkteMietverhaeltnis(neu, EINHEITEN, [alt, neu])).toEqual([]);
  });

  it('dieselben Zeitraeume in verschiedenen Wohnungen sind der Normalfall', () => {
    const eins = vollstaendig('mv1', 'e1');
    const zwei = vollstaendig('mv2', 'e2');
    expect(offenePunkteMietverhaeltnis(zwei, EINHEITEN, [eins, zwei])).toEqual([]);
  });

  it('ein Mietverhaeltnis ueberschneidet sich nicht mit sich selbst', () => {
    const mv = vollstaendig();
    expect(offenePunkteMietverhaeltnis(mv, EINHEITEN, [mv])).toEqual([]);
  });
});

describe('Umzug aus einer Sicherung der Fassung 1', () => {
  // In Fassung 1 standen Vorauszahlung und Personenzahl an der Einheit. Die
  // Angaben duerfen beim Einlesen nicht verloren gehen.
  const alteDatei = JSON.stringify({
    fassung: 1,
    erstellt: '2026-08-24T10:00:00.000Z',
    objekte: [],
    einheiten: [
      {
        id: 'e1',
        objekt_id: 'o1',
        bezeichnung: 'EG links',
        etage: 'EG',
        wohnflaeche_m2: '65',
        wird_vermietet: true,
        vorauszahlung_betriebskosten_euro: '120,00',
        vorauszahlung_heizkosten_euro: '80,00',
        personen: '2',
      },
      {
        id: 'e2',
        objekt_id: 'o1',
        bezeichnung: 'Eigene Wohnung',
        wird_vermietet: false,
        vorauszahlung_betriebskosten_euro: '',
        vorauszahlung_heizkosten_euro: '',
        personen: '',
      },
    ],
    belege: [],
  });

  it('macht aus den Angaben an der Einheit ein Mietverhaeltnis', () => {
    const befund = ausSicherung(alteDatei);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.mietverhaeltnisse).toBe(1);
    const mv = befund.bestand.mietverhaeltnisse[0];
    expect(mv.einheit_id).toBe('e1');
    expect(mv.objekt_id).toBe('o1');
    expect(mv.vorauszahlungen[0].betriebskosten_euro).toBe('120,00');
    expect(mv.vorauszahlungen[0].heizkosten_euro).toBe('80,00');
    expect(mv.personenstufen[0].personen).toBe('2');
  });

  it('erfindet keinen Beginn, sondern meldet ihn als offen', () => {
    // Der Beginn stand in Fassung 1 nirgends. Ein geratenes Datum waere
    // schlimmer als eine sichtbare Luecke: es verteilte Kosten falsch, ohne
    // dass es jemand bemerkt.
    const befund = ausSicherung(alteDatei);
    if (!befund.ok) return;
    const mv = befund.bestand.mietverhaeltnisse[0];
    expect(mv.beginn).toBe('');
    expect(offenePunkteMietverhaeltnis(mv, befund.bestand.einheiten))
      .toContain('Beginn des Mietverhältnisses');
  });

  it('legt fuer eine Wohnung ohne Angaben kein Mietverhaeltnis an', () => {
    const befund = ausSicherung(alteDatei);
    if (!befund.ok) return;
    expect(befund.bestand.mietverhaeltnisse.some((m) => m.einheit_id === 'e2')).toBe(false);
  });

  it('legt beim erneuten Einlesen nichts doppelt an', () => {
    const einmal = ausSicherung(alteDatei);
    if (!einmal.ok) return;
    const zweimal = ausSicherung(JSON.stringify({ fassung: 2, ...einmal.bestand }));
    expect(zweimal.ok).toBe(true);
    if (!zweimal.ok) return;
    expect(zweimal.mietverhaeltnisse).toBe(1);
  });

  it('eine Datei aus einer neueren Fassung wird abgewiesen', () => {
    const befund = ausSicherung(JSON.stringify({
      fassung: 3, objekte: [], einheiten: [], mietverhaeltnisse: [], belege: [],
    }));
    expect(befund.ok).toBe(false);
  });
});
