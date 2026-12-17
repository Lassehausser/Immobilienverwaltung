// Die kleine Suche der Zentrale, `GET /api/suche?q=…` (#1610, Punkt 5).
//
// Liest mit dem Client des Angemeldeten, die Zugriffsregeln filtern also wie
// ueberall. Geladen werden nur die Spalten, in denen gesucht wird, und die
// Mieter ueber `alleMieter` (keine vierte Kopie derselben Abfrage, ADR 0142).
// Wer passt, entscheidet `suchtreffer` in lib/suche.ts.
//
// Warum nicht `GET /api/objekte`: der Baum dort traegt fuenfzehn Abfragen
// und alles, was die Objektseite braucht. Fuer eine Eingabe je Tastendruck
// reichen vier.

import { suchtreffer, suchwoerter, type Suchbestand } from '../suche.ts';
import { heute } from './heute.ts';
import { alleMieter } from './mieter.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import type { Suchergebnis } from '../vertrag.ts';

/** So lang darf eine Eingabe sein; was darueber steht, wird abgeschnitten. */
const LAENGSTENS = 100;

export async function suche(angemeldet: Angemeldet, eingabe: string | null): Promise<Suchergebnis> {
  const q = (eingabe ?? '').slice(0, LAENGSTENS);
  if (suchwoerter(q).length === 0) return { ok: true, treffer: [], mehr: false };

  const { client } = angemeldet;
  const [objekte, einheiten, mvs, mieter] = await Promise.all([
    client.from('objekt').select('id, bezeichnung, strasse, hausnummer, plz, ort'),
    client.from('einheit').select('id, objekt_id, bezeichnung, wohnungsnummer'),
    client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende'),
    alleMieter(angemeldet),
  ]);
  if (objekte.error) return fehler('serverfehler', `Objekte lesen: ${objekte.error.message}`);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  if (!(mieter instanceof Map)) return mieter;

  const bestand: Suchbestand = {
    objekte: objekte.data ?? [],
    einheiten: einheiten.data ?? [],
    mietverhaeltnisse: (mvs.data ?? []).map((m) => ({ ...m, mieter: mieter.get(m.id) ?? [] })),
  };
  return { ok: true, ...suchtreffer(q, bestand, heute()) };
}
