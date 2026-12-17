// Die Aenderung der Vorauszahlung, die eine eigene Abrechnung ausspricht, als
// Vorschlag einer neuen Stufe. ADR 0325, Issue #865.
//
// Eine Abrechnung aus Objego traegt im Anschreiben: "Anpassung Ihrer
// Nebenkostenvorauszahlung ab der Mietzahlung fuer August 2025 von derzeit
// 200 EUR auf neu 240 EUR". Bis zum 2026-10-07 ging das verloren. Jetzt liest
// der Fragebogen der Abrechnung die Aenderung, und hier wird entschieden, was
// daraus wird: ein Vorschlag am Mietverhaeltnis der Abrechnung, eine Aufgabe,
// wenn es keines gibt, oder nichts, wenn schon alles steht.
//
// **Eingetragen wird hier nichts.** Eine Stufe entsteht erst, wenn der
// Vermieter bestaetigt (harte Regel 8), in lib/server/vorauszahlungsaenderung.ts
// ueber dieselbe Stelle wie jede andere Anpassung.
//
// Rein: kein Netz, keine Datenbank, keine Uhr, kein Modell (Regel 3).

import type { GeleseneVorauszahlungsaenderung } from './beleg/pruefung.ts';
import { centZuEuro } from './geld-text.ts';
import { datumText, type Betraege } from './mietanpassung.ts';
import type { Vorauszahlungsaenderung, Vorauszahlungsbetraege } from './vertrag.ts';

/**
 * Ob die Aenderung vorgeschlagen werden darf, nach dem Merkmal des
 * Textmodells (ADR 0321) an den Lesungen des Dokuments. Rein. ADR 0325,
 * Punkt 2.
 *
 * Hat ein Urteil `aenderung_ab_stichtag` gemeldet: ja. Haben Urteile
 * geantwortet und keines meldet sie: nein, das Schreiben aendert nichts ab
 * einem Tag, und was der Fragebogen dafuer haelt, ist vermutlich eine Zeile
 * der Aufstellung. Hat keines geantwortet (Rueckfall, ADR 0321 Punkt 4): der
 * Fragebogen genuegt.
 */
export function ausgeloest(merkmale: readonly boolean[]): boolean {
  return merkmale.length === 0 || merkmale.includes(true);
}

/** Die neuen Betraege einer Aenderung, in der Form einer Anpassung: die Kaltmiete bleibt. */
export function neueBetraege(a: GeleseneVorauszahlungsaenderung): Betraege {
  return {
    kaltmiete_cent: null,
    vorauszahlung_betriebskosten_cent: a.betriebskostenNeuCent,
    vorauszahlung_heizkosten_cent: a.heizkostenNeuCent,
  };
}

/** Die bisherigen Betraege laut Blatt, in der Form einer Anpassung. */
export function alteBetraege(a: GeleseneVorauszahlungsaenderung): Betraege {
  return {
    kaltmiete_cent: null,
    vorauszahlung_betriebskosten_cent: a.betriebskostenAltCent,
    vorauszahlung_heizkosten_cent: a.heizkostenAltCent,
  };
}

function alsVorauszahlung(b: Betraege): Vorauszahlungsbetraege {
  return { betriebskosten_cent: b.vorauszahlung_betriebskosten_cent, heizkosten_cent: b.vorauszahlung_heizkosten_cent };
}

/** Das Mietverhaeltnis der Abrechnung, so viel wie die Entscheidung braucht. */
export type Aenderungsziel = { id: string; beginn: string; ende: string | null };

/** Was der Server zusammentraegt, bevor hier entschieden wird. */
export type Aenderungsgrundlage = {
  belegId: string;
  aenderung: GeleseneVorauszahlungsaenderung;
  objektId: string | null;
  einheitId: string | null;
  /** Das Mietverhaeltnis der Abrechnung, oder null; dann sagt `ohneZiel`, warum. */
  ziel: Aenderungsziel | null;
  ohneZiel: string | null;
  /** Die Mietverhaeltnisse des Hauses, fuer die Wahl von Hand. */
  waehlbar: readonly string[];
  /** Was am Ziel an `aenderung.giltAb` gilt; null ohne Ziel oder ohne Tag. */
  bisher: Betraege | null;
  /** Die Anpassung, die aus dieser Abrechnung schon entstanden ist. */
  eingetragen: string | null;
};

/**
 * Ob ein Mietverhaeltnis am Tag der Aenderung laeuft und vorher begonnen hat,
 * oder warum nicht. Wie bei jeder Stufe einer Anpassung (ADR 0226, Punkt 7):
 * eine Stufe am Beginn ersetzte die Miete des Vertrags selbst. Rein.
 */
export function stichtagspruefung(tag: string, ziel: Aenderungsziel): string | null {
  if (tag <= ziel.beginn) {
    return `Die Abrechnung ändert die Vorauszahlung ab dem ${datumText(tag)}, das Mietverhältnis beginnt erst am ${datumText(ziel.beginn)}.`;
  }
  if (ziel.ende !== null && tag > ziel.ende) {
    return `Die Abrechnung ändert die Vorauszahlung ab dem ${datumText(tag)}, das Mietverhältnis endet am ${datumText(ziel.ende)}.`;
  }
  return null;
}

/** "240,00 €", oder mit beiden "240,00 € auf die Betriebskosten und 60,00 € auf die Heizkosten". */
function betraegeText(b: Vorauszahlungsbetraege): string {
  const beide = b.betriebskosten_cent !== null && b.heizkosten_cent !== null;
  const teile: string[] = [];
  if (b.betriebskosten_cent !== null) {
    teile.push(`${centZuEuro(b.betriebskosten_cent)} €${beide ? ' auf die Betriebskosten' : ''}`);
  }
  if (b.heizkosten_cent !== null) teile.push(`${centZuEuro(b.heizkosten_cent)} € auf die Heizkosten`);
  return teile.join(' und ');
}

/**
 * Was aus einer gelesenen Aenderung wird. Rein. ADR 0325, Punkte 4 bis 8.
 *
 * Der Reihe nach:
 * 1. Ist aus dieser Abrechnung schon eine Anpassung entstanden: `eingetragen`.
 * 2. Kein Mietverhaeltnis, oder es laeuft am Tag nicht: `aufgabe`.
 * 3. Gilt am Tag schon genau das Neue: `schon_erfasst`.
 * 4. Sonst `vorschlag`, mit einem Hinweis, wo der bisherige Betrag laut Blatt
 *    von dem am Mietverhaeltnis abweicht.
 */
export function entscheideAenderung(g: Aenderungsgrundlage): Vorauszahlungsaenderung {
  const a = g.aenderung;
  const neu = alsVorauszahlung(neueBetraege(a));
  const alt = alsVorauszahlung(alteBetraege(a));
  const grund = {
    beleg_id: g.belegId, gilt_ab: a.giltAb, neu, alt_laut_blatt: alt, fundstelle: a.fundstelle,
    objekt_id: g.objektId, einheit_id: g.einheitId, waehlbar: [...g.waehlbar],
  };

  if (g.eingetragen !== null) {
    return {
      ...grund, stand: 'eingetragen', bisher: null, mietverhaeltnis_id: g.ziel?.id ?? null,
      satz: 'Die Änderung der Vorauszahlung aus dieser Abrechnung ist eingetragen.', hinweise: [],
      mietanpassung_id: g.eingetragen,
    };
  }

  const ausserhalb = g.ziel !== null && a.giltAb !== null ? stichtagspruefung(a.giltAb, g.ziel) : null;
  if (g.ziel === null || ausserhalb !== null) {
    return {
      ...grund, stand: 'aufgabe', bisher: null, mietverhaeltnis_id: null,
      satz: `${ausserhalb ?? g.ohneZiel ?? 'Zu dieser Abrechnung wurde kein Mietverhältnis gefunden.'} `
        + 'Wählen Sie das Mietverhältnis, dessen Vorauszahlung sich ändert.',
      hinweise: [], mietanpassung_id: null,
    };
  }

  const bisher = g.bisher === null ? null : alsVorauszahlung(g.bisher);
  const schonDa = bisher !== null
    && (neu.betriebskosten_cent === null || neu.betriebskosten_cent === bisher.betriebskosten_cent)
    && (neu.heizkosten_cent === null || neu.heizkosten_cent === bisher.heizkosten_cent);
  if (schonDa) {
    return {
      ...grund, stand: 'schon_erfasst', bisher, mietverhaeltnis_id: g.ziel.id,
      satz: 'Am Mietverhältnis gilt an diesem Tag schon die neue Vorauszahlung.', hinweise: [],
      mietanpassung_id: null,
    };
  }

  const hinweise: string[] = [];
  if (bisher !== null) {
    const weicht = (blatt: number | null, bestand: number | null) => blatt !== null && bestand !== null && blatt !== bestand;
    if (weicht(alt.betriebskosten_cent, bisher.betriebskosten_cent) || weicht(alt.heizkosten_cent, bisher.heizkosten_cent)) {
      // Verglichen und genannt wird nur, was das Blatt nennt.
      const amMietverhaeltnis: Vorauszahlungsbetraege = {
        betriebskosten_cent: alt.betriebskosten_cent !== null ? bisher.betriebskosten_cent : null,
        heizkosten_cent: alt.heizkosten_cent !== null ? bisher.heizkosten_cent : null,
      };
      hinweise.push(
        `Laut Abrechnung galten bisher ${betraegeText(alt)} im Monat, am Mietverhältnis stehen an diesem Tag `
          + `${betraegeText(amMietverhaeltnis)}.`,
      );
    }
  }
  // Groessenordnung (Durchsicht vom 2026-10-07): mehr als das Dreifache oder
  // weniger als ein Drittel des Bisherigen ist der Verdacht, dass ein
  // Jahresbetrag oder ein Betrag des Zeitraums gelesen ist. Ein Hinweis,
  // keine Sperre. Nur Multiplikation, keine Division (Regel 1).
  const vergleich = bisher ?? alt;
  const auffaellig = (n: number | null, b: number | null) => n !== null && b !== null && b > 0 && (n > 3 * b || 3 * n < b);
  if (auffaellig(neu.betriebskosten_cent, vergleich.betriebskosten_cent)
    || auffaellig(neu.heizkosten_cent, vergleich.heizkosten_cent)) {
    hinweise.push(
      `Die neue Vorauszahlung von ${betraegeText(neu)} weicht stark von den bisherigen ${betraegeText(vergleich)} ab. `
        + 'Prüfen Sie, ob ein Monatsbetrag gelesen ist und nicht der Betrag eines Jahres.',
    );
  }
  const ab = a.giltAb === null ? 'Die Abrechnung nennt nicht, ab wann. ' : `Ab dem ${datumText(a.giltAb)}: `;
  return {
    ...grund, stand: 'vorschlag', bisher, mietverhaeltnis_id: g.ziel.id,
    satz: `${ab}${betraegeText(neu)} Vorauszahlung im Monat, laut Abrechnung.`,
    hinweise, mietanpassung_id: null,
  };
}

/** Ob eine Aenderung offen ist: ein Vorschlag oder eine Aufgabe. ADR 0325, Punkt 8. */
export function istOffen(v: Pick<Vorauszahlungsaenderung, 'stand'>): boolean {
  return v.stand === 'vorschlag' || v.stand === 'aufgabe';
}

/**
 * Was beim Bestaetigen fehlt oder nicht stimmt, alles auf einmal. Rein.
 * ADR 0325, Punkt 5 und 7. Leer: die Eingabe hat die Form.
 */
export function eingabemaengel(roh: unknown): string[] {
  if (roh === null || typeof roh !== 'object' || Array.isArray(roh)) return ['Der Rumpf ist kein Objekt.'];
  const e = roh as Record<string, unknown>;
  const maengel: string[] = [];
  if (typeof e.mietverhaeltnis_id !== 'string' || e.mietverhaeltnis_id.trim() === '') {
    maengel.push('mietverhaeltnis_id fehlt.');
  }
  if (e.von_hand !== undefined && typeof e.von_hand !== 'boolean') maengel.push('von_hand ist ja oder nein.');
  if (e.gilt_ab !== undefined && (typeof e.gilt_ab !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(e.gilt_ab))) {
    maengel.push('gilt_ab ist ein Datum JJJJ-MM-TT.');
  }
  for (const feld of ['betriebskosten_neu_cent', 'heizkosten_neu_cent'] as const) {
    const w = e[feld];
    if (w !== undefined && w !== null && !(Number.isSafeInteger(w) && (w as number) >= 0)) {
      maengel.push(`${feld} ist ein Betrag in ganzen Cent, nicht negativ.`);
    }
  }
  return maengel;
}
