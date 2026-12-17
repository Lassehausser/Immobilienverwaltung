// Der Vorschlag zu einem Garagenvertrag, ADR 0346. Die Regeln stehen rein in
// lib/garage.ts; hier steht, was dafuer aus dem Bestand und den offenen
// Vertraegen geladen wird.

import { passtInEinerLesart, type Hausanschrift } from '../anschrift.ts';
import { verbindungDerGarage, type Garagenverbindung } from '../garage.ts';
import type { Namensteile } from '../mietanpassung.ts';
import type { Objekt } from '../vertrag.ts';
import { offeneVertraege } from './mietanpassung.ts';
import type { Angemeldet } from './supabase.ts';

/** Was der Vorschlag zu einem Garagenvertrag sagt. */
export type Garagenvorschlag = {
  /** Mit welchem Mietverhaeltnis die Garage verbunden wird (Punkte 4 und 5). */
  verbindung: Garagenverbindung;
  /**
   * Die Betriebskostenpauschale im Monat, vorgeschlagen aus dem Betrag, den
   * der Vertrag als Betriebskosten nennt. Null: keiner gelesen, die
   * Nebenkosten sind dann in der Miete enthalten (Punkt 3).
   */
  betriebskostenpauschale_cent: number | null;
};

/**
 * Die Verbindung eines Garagenvertrags aus dem Bestand und den offenen
 * Vertraegen.
 *
 * `objekt` ist das Haus, das der Vorschlag nennt, oder das gewaehlte; ohne
 * Haus gibt es keine Mietverhaeltnisse, an die die Garage gehen koennte, und
 * gewartet wird auf einen offenen Vertrag an der gelesenen Anschrift. Laesst
 * sich die Liste der offenen Vertraege nicht lesen, wird auf keinen gewartet:
 * eine Garage, die ohne Grund wartet, waere schlimmer als eine ohne
 * Verbindung, die der Vermieter sieht.
 */
export async function verbindungZumGaragenvertrag(
  angemeldet: Angemeldet,
  a: {
    kopfId: string;
    mieter: readonly Namensteile[];
    mietzeit: { beginn: string | null; ende: string | null };
    objekt: Objekt | null;
    gelesen: Hausanschrift;
  },
): Promise<Garagenverbindung> {
  const offen = await offeneVertraege(angemeldet);
  const haus: Hausanschrift = a.objekt ?? a.gelesen;
  // Ein Vertrag, aus dem schon ein Mietverhaeltnis entstanden ist (auch
  // ungeprueft ohne Blick, ADR 0329), ist nicht offen: auf ihn zu warten
  // hiesse warten fuer immer (Durchsicht vom 2026-10-12).
  const uebernommen = new Set((a.objekt?.einheiten ?? []).flatMap((e) => e.mietverhaeltnisse.map((m) => m.beleg_id)));
  const imHaus = Array.isArray(offen)
    ? offen.filter((v) => v.id !== a.kopfId && v.garage !== true && !uebernommen.has(v.id) && passtInEinerLesart(v, haus))
    : [];
  return verbindungDerGarage({
    mieter: a.mieter,
    mietzeit: a.mietzeit,
    einheiten: (a.objekt?.einheiten ?? []).map((e) => ({
      id: e.id,
      nutzungsart: e.nutzungsart,
      mietverhaeltnisse: e.mietverhaeltnisse.map((m) => ({
        id: m.id, beginn: m.beginn, ende: m.ende,
        mieter: m.mieter?.length ? m.mieter : (m.hauptmieter ? [m.hauptmieter] : []),
      })),
    })),
    offeneVertraege: imHaus.map((v) => ({ id: v.id, mieter: v.mieter })),
  });
}
