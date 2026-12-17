// Was das Dokument an einen Mieter aus den Stammdaten braucht, und was ihm
// davon fehlt. ADR 0246, ADR 0316, seit ADR 0369 an zwei Stellen gelesen.
//
// **Eine Pruefung, zwei Leser.** `erzeugeEntwurf` (lib/server/ausgang.ts)
// sperrt mit ihr das Erzeugen des Dokuments; `ladePruefung`
// (lib/server/pruefung.ts) zeigt dieselben Maengel schon in Schritt 1, als
// Hinweis, der nichts anhaelt (ADR 0369, Punkt 3: "mit derselben Pruefung wie
// das Erzeugen"). Bis zum 2026-10-15 stand die Pruefung allein im Erzeugen,
// und das fehlende Zahlungskonto kam erst mit allen anderen Angaben beim
// Erzeugen der PDFs (Issue #1040, Notiz 31).
//
// Hier wird gelesen und zusammengesetzt; entschieden wird in den reinen
// Funktionen: `geltendesZahlungskonto` (Haus vor Profil), `empfaenger` (wohin
// das Dokument geht) und `ausgangsmaengel` (was davon fehlt).

import type { Ausgangsmangel, Fehler, GeltendesZahlungskonto, Profil } from '../vertrag.ts';
import { ausgangsmaengel, empfaenger, type Empfaenger } from '../ausgang/angaben.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { ladeProfil } from './profil.ts';
import { geltendesZahlungskonto, zahlungskontoAusZeile } from './zahlungskonto.ts';

/** Ein Mietverhaeltnis, so weit das Dokument es braucht, mit seinem Empfaenger und seinen Maengeln. */
export type Ausgangsmietverhaeltnis = {
  zeile: { id: string; einheit_id: string; beginn: string; ende: string | null };
  empfaenger: Empfaenger;
  /** Leer heisst: fuer dieses Mietverhaeltnis fehlt nichts. */
  maengel: Ausgangsmangel[];
};

export type Ausgangsangaben = {
  profil: Profil | null;
  /** Die Zeile des Hauses, ganz: das Dokument nimmt Bezeichnung, Anschrift, Anteile daraus. */
  objekt: Record<string, unknown>;
  /** Strasse mit Hausnummer, PLZ mit Ort. */
  wohnungsanschrift: string[];
  konto: GeltendesZahlungskonto | null;
  /** Je angefragtes Mietverhaeltnis, das es gibt. Ein fehlendes steht nicht darin. */
  mietverhaeltnisse: Map<string, Ausgangsmietverhaeltnis>;
};

const zeile = (...teile: Array<string | null | undefined>) => teile.map((t) => (t ?? '').trim()).filter(Boolean).join(' ');

/**
 * Liest Profil, Haus, die genannten Mietverhaeltnisse und ihre Mieter und
 * bestimmt fuer jedes, was dem Dokument fehlen wuerde, wenn es am Tag `datum`
 * entstuende. Ein fremdes oder fehlendes Haus ist die Absage
 * `objekt_nicht_gefunden`; ein
 * fehlendes Mietverhaeltnis fehlt in der Karte, und der Aufrufer entscheidet,
 * was das heisst.
 *
 * Die Maengel je Mietverhaeltnis in der Reihenfolge von `ausgangsmaengel`:
 * Profil, Zahlungskonto, Empfaenger. Was nur beim Setzen des Dokuments
 * auffaellt (Zeichen, die sich nicht drucken lassen), kennt diese Pruefung
 * nicht; das bleibt beim Erzeugen.
 */
export async function ladeAusgangsangaben(
  angemeldet: Angemeldet,
  objektId: string,
  mietverhaeltnisIds: readonly string[],
  datum: string,
): Promise<Ausgangsangaben | Fehler> {
  const { client } = angemeldet;
  const ids = [...new Set(mietverhaeltnisIds)];

  const [profil, objekt, mvs, zuordnung] = await Promise.all([
    ladeProfil(angemeldet),
    client.from('objekt').select('*').eq('id', objektId).maybeSingle(),
    ids.length > 0
      ? client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende, nach_auszug_an_wohnungsanschrift').in('id', ids)
      : Promise.resolve({ data: [] as Record<string, unknown>[], error: null }),
    ids.length > 0
      ? client.from('mietverhaeltnis_mieter').select('mietverhaeltnis_id, mieter_id, rolle').in('mietverhaeltnis_id', ids)
      : Promise.resolve({ data: [] as Record<string, unknown>[], error: null }),
  ]);
  if (!profil.ok) return profil;
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnis lesen: ${mvs.error.message}`);
  if (zuordnung.error) return fehler('serverfehler', `Mieter lesen: ${zuordnung.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });

  const zuordnungen = (zuordnung.data ?? []) as Record<string, unknown>[];
  const mieterIds = [...new Set(zuordnungen.map((z) => String(z.mieter_id)))];
  const personen = mieterIds.length > 0
    ? await client.from('mieter').select('id, vorname, nachname, adresse_nach_auszug').in('id', mieterIds)
    : { data: [] as Record<string, unknown>[], error: null };
  if (personen.error) return fehler('serverfehler', `Mieter lesen: ${personen.error.message}`);
  const personJeId = new Map((personen.data ?? []).map((m) => [String((m as Record<string, unknown>).id), m as Record<string, unknown>]));

  const o = objekt.data as Record<string, unknown>;
  const wohnungsanschrift = [
    zeile(o.strasse as string, o.hausnummer as string),
    zeile(o.plz as string, o.ort as string),
  ].filter(Boolean);
  const p = profil.profil;
  const konto = p ? geltendesZahlungskonto(p, { zahlungskonto: zahlungskontoAusZeile(o) }) : null;

  const mietverhaeltnisse = new Map<string, Ausgangsmietverhaeltnis>();
  for (const v of (mvs.data ?? []) as Record<string, unknown>[]) {
    const id = String(v.id);
    // Hauptmieter zuerst, dann nach Nachnamen: dieselbe Reihenfolge wie bis
    // zum 2026-10-15 in `erzeugeEntwurf`.
    const reihenfolge = new Map(zuordnungen
      .filter((z) => String(z.mietverhaeltnis_id) === id)
      .map((z) => [String(z.mieter_id), z.rolle === 'hauptmieter' ? 0 : 1]));
    const mieter = [...reihenfolge.keys()]
      .map((mid) => personJeId.get(mid))
      .filter((m): m is Record<string, unknown> => m !== undefined)
      .sort((a, b) => (reihenfolge.get(String(a.id))! - reihenfolge.get(String(b.id))!)
        || String(a.nachname).localeCompare(String(b.nachname), 'de'))
      .map((m) => ({
        id: String(m.id),
        vorname: String(m.vorname ?? ''),
        nachname: String(m.nachname ?? ''),
        adresse_nach_auszug: (m.adresse_nach_auszug as string | null) ?? null,
      }));
    const ende = (v.ende as string | null) ?? null;
    const an = empfaenger({
      mieter, wohnungsanschrift, ende, datum,
      anWohnungsanschrift: v.nach_auszug_an_wohnungsanschrift === true,
    });
    mietverhaeltnisse.set(id, {
      zeile: { id, einheit_id: String(v.einheit_id), beginn: String(v.beginn), ende },
      empfaenger: an,
      maengel: ausgangsmaengel({
        profil: Boolean(p), zahlungskonto: Boolean(konto), empfaenger: an, objekt: objektId, mietverhaeltnis: id,
      }),
    });
  }

  return { profil: p, objekt: o, wohnungsanschrift, konto, mietverhaeltnisse };
}

/**
 * Die Maengel mehrerer Mietverhaeltnisse als eine Liste, fuer Schritt 1 der
 * Abrechnung. Rein.
 *
 * Profil und Zahlungskonto gelten fuer das ganze Haus und stehen je
 * Mietverhaeltnis gleich da; sie kommen einmal. Die Maengel am Empfaenger
 * bleiben je Mietverhaeltnis. Reihenfolge: wie `ausgangsmaengel`, die
 * Mietverhaeltnisse in der gegebenen Folge.
 */
export function maengelDesHauses(angaben: Pick<Ausgangsangaben, 'mietverhaeltnisse'>, ids: readonly string[]): Ausgangsmangel[] {
  const gesehen = new Set<string>();
  const raus: Ausgangsmangel[] = [];
  for (const id of ids) {
    for (const m of angaben.mietverhaeltnisse.get(id)?.maengel ?? []) {
      const schluessel = m.art === 'profil_fehlt' || m.art === 'kein_zahlungskonto' ? m.art : JSON.stringify(m);
      if (gesehen.has(schluessel)) continue;
      gesehen.add(schluessel);
      raus.push(m);
    }
  }
  return raus;
}
