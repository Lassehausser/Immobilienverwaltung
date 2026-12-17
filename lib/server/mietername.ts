// Die Mietverhaeltnisse von Wohnungen mit ihren Mietern, fuer den Vergleich
// mit dem Namen vom Blatt. ADR 0324.
//
// Drei Abfragen statt eines Verbunds: der Ergebnistyp eines Verbunds ist bei
// supabase-js nicht zuverlaessig ableitbar (ADR 0086, ADR 0317). Der
// Vergleich selbst steht rein in lib/mietername.ts.

import type { MietverhaeltnisMitMietern } from '../mietername.ts';
import type { Angemeldet } from './supabase.ts';
import { inStuecken } from './stuecke.ts';

/**
 * Die Mietverhaeltnisse dieser Wohnungen, je mit Vor- und Familiennamen ihrer
 * Mieter. Null, wenn die Datenbank nicht antwortet: dann zaehlt allein die
 * Bezeichnung, und niemand bekommt eine Absage wegen eines Zeichens, das nur
 * hilft.
 */
export async function ladeMietverhaeltnisseMitMietern(
  angemeldet: Angemeldet,
  einheitIds: readonly string[],
): Promise<MietverhaeltnisMitMietern[] | null> {
  if (einheitIds.length === 0) return [];
  const { client } = angemeldet;
  // In Stuecken: fuer alle Haeuser eines Vermieters wird die Liste lang.
  const mvs = await inStuecken<{ id: string; einheit_id: string; beginn: string; ende: string | null }>([...einheitIds],
    (stueck) => client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende').in('einheit_id', stueck));
  if (mvs.error) return null;
  const liste = mvs.data;
  if (liste.length === 0) return [];

  const verknuepft = await inStuecken<{ mietverhaeltnis_id: string; mieter_id: string }>(liste.map((m) => m.id),
    (stueck) => client.from('mietverhaeltnis_mieter').select('mietverhaeltnis_id, mieter_id').in('mietverhaeltnis_id', stueck));
  if (verknuepft.error) return null;
  const paare = verknuepft.data;

  const ids = [...new Set(paare.map((p) => p.mieter_id))];
  const personen = await inStuecken<{ id: string; vorname: string | null; nachname: string | null }>(ids,
    (stueck) => client.from('mieter').select('id, vorname, nachname').in('id', stueck));
  if (personen.error) return null;
  const name = new Map((personen.data as { id: string; vorname: string | null; nachname: string | null }[])
    .map((p) => [String(p.id), { vorname: p.vorname ?? null, nachname: p.nachname ?? null }]));

  return liste.map((m) => ({
    id: String(m.id),
    einheit_id: String(m.einheit_id),
    beginn: String(m.beginn),
    ende: m.ende ?? null,
    mieter: paare.filter((p) => p.mietverhaeltnis_id === m.id)
      .map((p) => name.get(String(p.mieter_id)))
      .filter((p): p is { vorname: string | null; nachname: string | null } => p !== undefined),
  }));
}
