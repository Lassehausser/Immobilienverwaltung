// Welche eigene Abrechnung abgeloest ist, aus dem Bestand gelesen. ADR 0271.
//
// Eigene Datei und nicht in eigene-abrechnung.ts: gelesen wird es auch von
// belege.ts (die Liste) und profil.ts (der Wiedereinstieg), und
// eigene-abrechnung.ts haengt selbst an belege.ts.

import { abgeloesteAbrechnungen, type Abloesungsblatt } from '../abgeloest.ts';
import type { GepruefteEigeneAbrechnung } from '../beleg/pruefung.ts';
import { waehleEinheitStreng, type Einheitszeile } from '../eigene-abrechnung-zusammenfassung.ts';
import type { Fehler } from '../vertrag.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import { ohneGaragen } from '../garage.ts';
import { anschriftDerAbrechnung, erkanntesObjekt, imArchiv } from '../fremde-abrechnung.ts';
import { erkenneHaus, hauskandidatenAus } from './wiedererkennung.ts';

/**
 * Welche eigene Abrechnung durch eine neuere derselben Einheit abgeloest ist,
 * mit dem Jahr, das sie abloest. ADR 0271, Issue #633.
 *
 * Fuer die uebernommenen gelten Objekt, Einheit und Zeitraum aus
 * `eigene_abrechnung`. Fuer die noch nicht uebernommenen das Objekt des
 * Belegs, das Ende des Zeitraums aus der juengsten Lesung und die Einheit,
 * die die eine Regel fuer die Wohnung aus der gelesenen Bezeichnung sicher
 * erkennt, in der strengen Lesart (`waehleEinheitStreng`, ADR 0294,
 * Issue #740; bis dahin nur die genau gleiche Bezeichnung). Ohne Bezeichnung
 * oder nicht sicher ist die Einheit nicht bekannt, und die Abrechnung bleibt
 * offen (`abgeloesteAbrechnungen`): auch nicht die einzige vermietete, sonst
 * loeste die Abrechnung eines Mieters die eines Vormieters in einer anderen
 * Einheit ab.
 *
 * **Seit ADR 0391 (Issue #918)** traegt ein offenes Blatt ohne Objekt am
 * Dokument das Objekt, zu dem seine gelesene Anschrift passt
 * (`erkanntesObjekt`), und darin die Einheit nach derselben strengen Regel.
 * Bis dahin war die Einheit offener Blaetter nur bekannt, wenn das Dokument
 * ein Objekt trug -- und in der Einrichtung traegt es keines. Eine Abrechnung
 * im Archiv zaehlt nicht: sie loest nichts ab und ist nicht abgeloest.
 *
 * Vier Abfragen nebeneinander, dazu die Lesungen der noch nicht
 * uebernommenen -- unabhaengig davon, wie viele Abrechnungen es gibt.
 */
export async function ladeAbgeloeste(
  angemeldet: Angemeldet,
  /**
   * Die Objekte, schon geladen: die Liste der Dokumente liest sie ohnehin und
   * soll sie nicht zweimal holen (#794). Sonst wird hier geladen.
   */
  objekteGeladen?: PromiseLike<{ data: unknown; error: unknown }>,
): Promise<Map<string, number> | Fehler> {
  const { client } = angemeldet;
  const [alleKoepfe, uebernommen, einheiten, objekte] = await Promise.all([
    client.from('beleg').select('id, objekt_id, automatisch_uebernommen_am, hinweis_antworten').is('teil_von', null).eq('geltende_art', 'eigene_abrechnung'),
    client.from('eigene_abrechnung').select('beleg_id, objekt_id, einheit_id, zeitraum_bis'),
    client.from('einheit').select('id, objekt_id, bezeichnung, wird_vermietet, etage, nutzungsart'),
    objekteGeladen ?? client.from('objekt').select('id, strasse, hausnummer, plz, ort'),
  ]);
  if (alleKoepfe.error) return fehler('serverfehler', `Abrechnungen lesen: ${alleKoepfe.error.message}`);
  if (uebernommen.error) return fehler('serverfehler', `Übernommene Abrechnungen lesen: ${uebernommen.error.message}`);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  // Ohne lesbare Objekte erkennt die Anschrift keines, wie vor ADR 0391.
  const kandidaten = objekte.error ? [] : hauskandidatenAus((objekte.data ?? []) as Record<string, unknown>[]);

  // Nur Abrechnungen, deren Beleg noch als eigene Abrechnung gilt: ist er
  // inzwischen anders eingeordnet, loest er nichts mehr ab. Und keine im
  // Archiv (ADR 0391).
  const koepfe = { data: (alleKoepfe.data as { id: string; hinweis_antworten?: unknown }[]).filter((k) => !imArchiv(k.hinweis_antworten)) };
  const kopfIds = new Set((koepfe.data as { id: string }[]).map((k) => k.id));
  const gespeichert = new Map(
    (uebernommen.data as { beleg_id: string; objekt_id: string; einheit_id: string | null; zeitraum_bis: string }[])
      .filter((z) => kopfIds.has(z.beleg_id))
      .map((z) => [z.beleg_id, z]),
  );
  const offen = (koepfe.data as { id: string; objekt_id: string | null }[]).filter((k) => !gespeichert.has(k.id));
  const ohneBlick = new Set((koepfe.data as { id: string; automatisch_uebernommen_am: string | null }[])
    .filter((k) => k.automatisch_uebernommen_am !== null).map((k) => k.id));

  const lesung = new Map<string, GepruefteEigeneAbrechnung>();
  if (offen.length) {
    const ex = await client.from('beleg_extraktion').select('beleg_id, vorschlag, erstellt_am')
      .in('beleg_id', offen.map((k) => k.id)).order('erstellt_am');
    if (ex.error) return fehler('serverfehler', `Lesungen lesen: ${ex.error.message}`);
    // Aufsteigend, also gewinnt die juengste.
    for (const e of ex.data as { beleg_id: string; vorschlag: unknown }[]) {
      const v = e.vorschlag as GepruefteEigeneAbrechnung | null;
      if (v && v.form === 'eigene_abrechnung') lesung.set(e.beleg_id, v);
    }
  }

  const jeObjekt = new Map<string, Einheitszeile[]>();
  // Ohne die Garagen: eine Abrechnung gehoert nie zu einer Garage (ADR 0346).
  for (const e of ohneGaragen(einheiten.data as { id: string; objekt_id: string; bezeichnung: string | null; wird_vermietet: boolean | null; etage: string | null; nutzungsart: string | null }[])) {
    const liste = jeObjekt.get(e.objekt_id) ?? [];
    liste.push({ id: e.id, bezeichnung: e.bezeichnung ?? '', wird_vermietet: e.wird_vermietet === true, etage: e.etage ?? null });
    jeObjekt.set(e.objekt_id, liste);
  }
  const einheitAus = (objektId: string | null, text: string | null): string | null => {
    if (!objektId) return null;
    return waehleEinheitStreng(jeObjekt.get(objektId) ?? [], text)?.id ?? null;
  };

  const blaetter: Abloesungsblatt[] = [
    ...[...gespeichert.values()].map((z) => ({
      belegId: z.beleg_id, objektId: z.objekt_id, einheitId: z.einheit_id ?? null,
      bis: z.zeitraum_bis ?? null, uebernommen: true, ohneBlick: ohneBlick.has(z.beleg_id),
    })),
    ...offen.map((k) => {
      const v = lesung.get(k.id) ?? null;
      // Das Objekt am Dokument, sonst das, zu dem die Anschrift passt (ADR 0391).
      const anschrift = v === null ? null : anschriftDerAbrechnung(v);
      const objektId = k.objekt_id
        ?? (anschrift === null || kandidaten.length === 0 ? null
          : erkanntesObjekt(anschrift, erkenneHaus(anschrift, kandidaten, 'Die Abrechnung')));
      return {
        belegId: k.id, objektId,
        einheitId: einheitAus(objektId, v?.einheitBezeichnung ?? null),
        bis: v?.bis ?? null, uebernommen: false,
      };
    }),
  ];
  return abgeloesteAbrechnungen(blaetter);
}
