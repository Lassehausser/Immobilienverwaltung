// Die Personenzahl einer Wohnung aus ihrer alten Abrechnung. ADR 0338, die
// ADR 0323 ersetzt; Issues #915 und #485.
//
// Nennt eine eigene Abrechnung die Personenzahl einer Wohnung, traegt der
// Server sie still als Stufe ein, fuer genau den Zeitraum, fuer den das Blatt
// sie belegt: die Nutzung. Danach gilt sie nicht weiter; fuer die Zeit danach
// ist sie nur ein Vorschlag, und die Abrechnung fragt. Still heisst ohne Frage,
// und deshalb nur, wenn alles zugleich gilt:
//
//   1. Die Zahl steht auf dem Blatt: als Kopfzahl der Wohnung („Ihre Personen
//      3 (99 Tage)“) fuer den Nutzungszeitraum, oder in jeder Zeile nach
//      Personen dieselbe Zahl, auch mit Nachkommastellen, dann nur, wenn die
//      Nutzung das ganze Jahr umfasst.    → `personenzahlDerAbrechnung`
//   2. Genau ein Mietverhaeltnis der Wohnung umfasst den Nutzungszeitraum.
//   3. Keine Abrechnung des Hauses beruehrt den Nutzungszeitraum.
//   4. Im Nutzungszeitraum beginnt keine andere Stufe mit einer anderen Zahl,
//      und keine, die schon gilt, ist dort bestaetigt. → `stufeAusAbrechnung`
//
// Welche Wohnung das Blatt meint, entscheidet `waehleEinheit`
// (lib/eigene-abrechnung-zusammenfassung.ts); geladen und geschrieben wird in
// lib/server/personenzahl.ts.
//
// **Gerechnet wird nichts** (AGENTS.md Regel 3). Aus „1,00 Pers.“ werden 100
// Hundertstel, gelesen wie jede andere Zahl vom Blatt (`festkommaAus`). Die
// Zahl in den Zeilen ist zeitgewichtet (ADR 0103): bei ganzjaehriger Nutzung
// ist sie der Durchschnitt ueber das Jahr und ergibt fuer eine Verteilung nach
// Personen und Tagen denselben Anteil wie die Koepfe Tag fuer Tag. Bei
// kuerzerer Nutzung ist sie aufs ganze Jahr gerechnet und fuer die Nutzung zu
// klein; dort zaehlt nur die Kopfzahl. Umgerechnet wird nichts (ADR 0305).
//
// Rein: kein Netz, keine Uhr, kein Modell.

import { festkommaAus } from './beleg/pruefung.ts';

/** Eine gespeicherte Zeile der Abrechnung, so weit die Zahl sie braucht. */
export type Personenzeile = {
  schluessel: string | null;
  /** Die Bezugsgroesse der Wohnung, woertlich: „1,00 Pers.“. */
  bezugsgroesse_text: string | null;
};

export type AbrechnungFuerPersonen = {
  zeitraum_von: string;
  zeitraum_bis: string;
  /** Leer heisst: der ganze Abrechnungszeitraum (ADR 0272, Punkt 2). */
  nutzung_von: string | null;
  nutzung_bis: string | null;
  positionen: readonly Personenzeile[];
  /** Die Kopfzahl der Wohnung vom Blatt, in Hundertsteln (ADR 0338). Null oder fehlend: keine. */
  personen_wohnung_hundertstel?: number | null;
};

/**
 * Warum keine Stufe entsteht. Fuer Tests und Fehlersuche; der Vermieter sieht
 * davon nichts, der Eintrag ist still.
 */
export type OhnePersonenzahl =
  /** Der Abrechnungszeitraum ist kein ganzes Jahr. */
  | 'kein_ganzes_jahr'
  /** Der Nutzungszeitraum ist kuerzer als der Abrechnungszeitraum. */
  | 'nutzung_kuerzer'
  /** Keine Zeile ist nach Personen verteilt. */
  | 'keine_personenzeile'
  /** Eine Zeile nach Personen nennt keine Zahl fuer die Wohnung. */
  | 'zahl_fehlt'
  /** Eine Zeile nennt Personentage. */
  | 'personentage'
  /** Eine Zeile nennt etwas, das nicht eindeutig eine Personenzahl ist. */
  | 'zahl_unklar'
  /** Eine Zahl mit Nachkommastellen, also zeitgewichtet. Seit ADR 0338 kein Grund mehr. */
  | 'nicht_ganz'
  /** Null Personen. */
  | 'keine_personen'
  /** Die Zeilen nennen verschiedene Zahlen. */
  | 'zahlen_verschieden';

export type OhneStufe =
  | OhnePersonenzahl
  /** Das Blatt nennt keine Wohnung, die eindeutig ist. */
  | 'keine_wohnung'
  /** Kein Mietverhaeltnis, das das ganze Jahr lief. */
  | 'kein_mietverhaeltnis'
  /** Mehr als eines im Jahr: ein Mieterwechsel. */
  | 'mieterwechsel'
  /** Eine Abrechnung des Hauses beruehrt das Jahr oder ein spaeteres, gleich in welchem Zustand. */
  | 'jahr_abgerechnet'
  /** Im Jahr beginnt schon eine Stufe, auch am ersten Tag. */
  | 'stufe_im_jahr'
  /** Am ersten Tag gilt schon dieselbe Zahl. */
  | 'gilt_schon';

/** Was nach einer Personenzahl klingt. Alles andere neben der Zahl macht sie unklar. */
const EINHEIT = /^(pers\.?|person|personen|p\.?)?$/i;

/** Die Personenzahl einer Zeile in Hundertsteln, oder warum keine. */
function zahlDerZeile(text: string | null, nurGanze = true): number | OhnePersonenzahl {
  if (text === null || text.trim() === '') return 'zahl_fehlt';
  if (/tag/i.test(text)) return 'personentage';
  const zahlen = text.match(/\d[\d.,]*/g) ?? [];
  const [zahl] = zahlen;
  if (zahl === undefined) return 'zahl_fehlt';
  // Eine Zahl und hoechstens ein Wort fuer Personen. „365 x 1,00 Pers.“ oder
  // „1,00 Pers. von 8,75 Pers.“ nennen zwei, und welche gemeint ist, waere
  // geraten.
  if (zahlen.length > 1) return 'zahl_unklar';
  const rest = text.replace(zahl, '').trim();
  if (!EINHEIT.test(rest)) return 'zahl_unklar';
  const hundertstel = festkommaAus(text, 2);
  if (hundertstel === null || hundertstel < 0) return 'zahl_unklar';
  if (nurGanze && hundertstel % 100 !== 0) return 'nicht_ganz';
  if (hundertstel === 0) return 'keine_personen';
  return hundertstel;
}

/**
 * Die Zahl der Wohnung in den Zeilen nach Personen, wie sie dasteht, auch mit
 * Nachkommastellen, in Hundertsteln. Sie steht neben der Summe des Hauses
 * („9,25“), die ebenso aufs Jahr gerechnet ist, damit diese nicht nach Koepfen
 * aussieht (ADR 0335, Punkt 4). Null, wenn keine Zeile nach Personen verteilt,
 * eine keine Zahl nennt oder die Zeilen verschiedene nennen. Nur zum Zeigen:
 * eingetragen wird daraus nichts.
 */
export function personenDerWohnungInDenZeilen(positionen: readonly Personenzeile[]): number | null {
  const zeilen = positionen.filter((p) => p.schluessel === 'personen');
  let gefunden: number | null = null;
  for (const z of zeilen) {
    const zahl = zahlDerZeile(z.bezugsgroesse_text, false);
    if (typeof zahl === 'string' && zahl !== 'keine_personen') return null;
    const wert = typeof zahl === 'string' ? 0 : zahl;
    if (gefunden !== null && gefunden !== wert) return null;
    gefunden = wert;
  }
  return gefunden;
}

/**
 * Welche Zeile die Zahl aus `personenDerWohnungInDenZeilen` traegt: die
 * erste nach Personen, als Index in `positionen`. Null, wo es die Zahl nicht
 * gibt. Ihr Rahmen ist der Rahmen der Zahl (ADR 0456, Punkt 4); jede andere
 * Zeile nach Personen nennt dieselbe.
 */
export function zeileDerPersonenDerWohnung(positionen: readonly Personenzeile[]): number | null {
  if (personenDerWohnungInDenZeilen(positionen) === null) return null;
  return positionen.findIndex((p) => p.schluessel === 'personen');
}

/**
 * Die Personenzahl der Wohnung, die eine Abrechnung belegt, in Hundertsteln,
 * und fuer welchen Zeitraum. ADR 0338, Punkt 2.
 *
 * - **Die Zeilen nach Personen**: jede nennt dieselbe Zahl, auch mit
 *   Nachkommastellen. Nur wenn der Abrechnungszeitraum zwoelf Monate dauert
 *   und die Nutzung ihn ganz umfasst; bei kuerzerer Nutzung ist die Zahl aufs
 *   Jahr gerechnet (3 Personen fuer 99 Tage stehen dort als 0,81).
 * - **Sonst die Kopfzahl** („Ihre Personen 3 (99 Tage)“), fuer den
 *   Nutzungszeitraum, und ohne Nutzungszeitraum fuer den Abrechnungszeitraum.
 *   Seit ADR 0430 (Lasse, 2026-10-27, #919) nur noch als Rueckfall; bis dahin
 *   ging sie den Zeilen vor (ADR 0338, Punkt 2).
 *
 * **Null Personen** geben nichts. Fuer eine Wohnung, die vermietet war, ist
 * „0,00 Pers.“ eher ein Schluessel, der nicht passt, als eine leere Wohnung.
 */
export function personenzahlDerAbrechnung(
  a: AbrechnungFuerPersonen,
): { hundertstel: number; von: string; bis: string } | { grund: OhnePersonenzahl } {
  const von = a.nutzung_von ?? a.zeitraum_von;
  const bis = a.nutzung_bis ?? a.zeitraum_bis;

  const ausZeilen = personenzahlDerZeilen(a, von, bis);
  if (typeof ausZeilen === 'number') return { hundertstel: ausZeilen, von, bis };

  const kopf = a.personen_wohnung_hundertstel ?? null;
  if (kopf !== null) {
    if (kopf <= 0) return { grund: 'keine_personen' };
    return { hundertstel: kopf, von, bis };
  }
  return { grund: ausZeilen };
}

/** Die Zahl aus den Zeilen nach Personen, oder warum sich keine ergibt. */
function personenzahlDerZeilen(a: AbrechnungFuerPersonen, von: string, bis: string): number | OhnePersonenzahl {
  if (a.zeitraum_bis !== tagDavor(einJahrSpaeter(a.zeitraum_von))) return 'kein_ganzes_jahr';
  if (von !== a.zeitraum_von || bis !== a.zeitraum_bis) return 'nutzung_kuerzer';

  const zeilen = a.positionen.filter((p) => p.schluessel === 'personen');
  if (zeilen.length === 0) return 'keine_personenzeile';

  let gefunden: number | null = null;
  for (const z of zeilen) {
    const zahl = zahlDerZeile(z.bezugsgroesse_text, false);
    if (typeof zahl === 'string') return zahl;
    if (gefunden !== null && gefunden !== zahl) return 'zahlen_verschieden';
    gefunden = zahl;
  }
  return gefunden!;
}

/** Ein Mietverhaeltnis der Wohnung, so weit die Bedingung es braucht. */
export type Mietzeit = { id: string; beginn: string; ende: string | null };

/** Eine gespeicherte Stufe der Personenzahl. */
export type Personenstufe = {
  id: string;
  mietverhaeltnis_id: string;
  gueltig_ab: string;
  gueltig_bis: string | null;
  personen_hundertstel: number;
  /** Bis wann der Vermieter die Zahl bestaetigt hat (ADR 0338). Fehlt in aelteren Aufrufen. */
  bestaetigt_bis?: string | null;
};

/** Was einzutragen ist, damit die Stufe aus der Abrechnung in der Reihe steht. */
export type Stufenplan =
  | {
    art: 'anlegen';
    mietverhaeltnis_id: string;
    /** Die neue Stufe: genau der belegte Zeitraum, als bestaetigt bis zu seinem Ende. */
    neu: { gueltig_ab: string; gueltig_bis: string; personen_hundertstel: number; bestaetigt_bis: string };
    /**
     * Die Stufe, die am ersten Tag galt: sie endet am Tag davor. `vorher` ist
     * ihr bisheriges Ende, fuer den Rueckweg, falls das Anlegen scheitert.
     * Null, wenn am ersten Tag keine galt.
     */
    verkuerzt: { id: string; gueltig_bis: string; vorher: string | null } | null;
  }
  | {
    /** Dieselbe Zahl gilt schon: sie ist fuer den belegten Zeitraum bestaetigt. */
    art: 'bestaetigen';
    mietverhaeltnis_id: string;
    stufe_id: string;
    bestaetigt_bis: string;
    vorher: string | null;
  };

/**
 * Ob und wie die Personenzahl einer Abrechnung als Stufe einzutragen ist.
 * ADR 0338, Punkt 2.
 *
 * `von` und `bis` sind der belegte Zeitraum (`personenzahlDerAbrechnung`),
 * `mietverhaeltnisse` die der Wohnung, `abrechnungen` die Zeitraeume aller
 * Abrechnungen des Hauses, gleich in welchem Zustand, `stufen` die
 * Personenzahlen der Mietverhaeltnisse der Wohnung.
 *
 * Die Stufe endet mit dem belegten Zeitraum. Die Stufe, die an seinem ersten
 * Tag galt, endet am Tag davor und gilt danach nicht wieder auf: was nach der
 * Nutzung gilt, belegt das Blatt nicht, und die Abrechnung fragt danach.
 */
export function stufeAusAbrechnung(e: {
  von: string;
  bis: string;
  personen_hundertstel: number;
  mietverhaeltnisse: readonly Mietzeit[];
  abrechnungen: readonly { zeitraum_von: string; zeitraum_bis: string }[];
  stufen: readonly Personenstufe[];
}): Stufenplan | { grund: OhneStufe } {
  const { von, bis } = e;

  // Punkt 2: genau eines im Zeitraum, und das an jedem seiner Tage.
  const imZeitraum = e.mietverhaeltnisse.filter((m) => m.beginn <= bis && (m.ende === null || m.ende >= von));
  if (imZeitraum.length > 1) return { grund: 'mieterwechsel' };
  const mv = imZeitraum[0];
  if (mv === undefined || mv.beginn > von || (mv.ende !== null && mv.ende < bis)) {
    return { grund: 'kein_mietverhaeltnis' };
  }

  // Punkt 3: schon gerechnet, entworfen oder verschickt fuer eine Zeit, die
  // der belegte Zeitraum beruehrt. Spaetere Jahre stoert die Stufe nicht mehr:
  // sie endet mit der Nutzung.
  if (e.abrechnungen.some((a) => a.zeitraum_von <= bis && a.zeitraum_bis >= von)) {
    return { grund: 'jahr_abgerechnet' };
  }

  const stufen = e.stufen
    .filter((s) => s.mietverhaeltnis_id === mv.id)
    .sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab));

  // Punkt 4: eine andere Zahl, die jemand fuer einen Tag dieses Zeitraums
  // gesetzt hat, wird nicht still uebergangen.
  if (stufen.some((s) => s.gueltig_ab >= von && s.gueltig_ab <= bis && s.personen_hundertstel !== e.personen_hundertstel)) {
    return { grund: 'stufe_im_jahr' };
  }

  const geltend = stufen.find((s) => s.gueltig_ab <= von && (s.gueltig_bis === null || s.gueltig_bis >= von));
  // Gilt am ersten Tag schon dieselbe Zahl bis zum letzten, belegt das Blatt sie.
  if (geltend !== undefined && geltend.personen_hundertstel === e.personen_hundertstel
    && (geltend.gueltig_bis === null || geltend.gueltig_bis >= bis)) {
    if (geltend.bestaetigt_bis != null && geltend.bestaetigt_bis >= bis) return { grund: 'gilt_schon' };
    return {
      art: 'bestaetigen', mietverhaeltnis_id: mv.id, stufe_id: geltend.id,
      bestaetigt_bis: bis, vorher: geltend.bestaetigt_bis ?? null,
    };
  }
  // Eine Zahl, die der Vermieter fuer einen Tag dieses Zeitraums bestaetigt
  // hat, ueberschreibt das Blatt nicht.
  if (geltend !== undefined && geltend.bestaetigt_bis != null && geltend.bestaetigt_bis >= von) {
    return { grund: 'stufe_im_jahr' };
  }
  // Eine Stufe mit derselben Zahl, die erst im Zeitraum beginnt, laesst sich
  // nicht einfach verlaengern; sie bleibt, und die Abrechnung fragt.
  if (stufen.some((s) => s.gueltig_ab > von && s.gueltig_ab <= bis)) return { grund: 'stufe_im_jahr' };
  if (geltend !== undefined && geltend.gueltig_ab === von) return { grund: 'stufe_im_jahr' };

  return {
    art: 'anlegen',
    mietverhaeltnis_id: mv.id,
    neu: { gueltig_ab: von, gueltig_bis: bis, personen_hundertstel: e.personen_hundertstel, bestaetigt_bis: bis },
    verkuerzt: geltend === undefined
      ? null
      : { id: geltend.id, gueltig_bis: tagDavor(von), vorher: geltend.gueltig_bis },
  };
}

// --- Kalendertage, als JJJJ-MM-TT ---------------------------------------------

function tagDavor(t: string): string {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Derselbe Tag ein Jahr spaeter. Ein 29. Februar wird zum 1. Maerz. */
function einJahrSpaeter(t: string): string {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString().slice(0, 10);
}
