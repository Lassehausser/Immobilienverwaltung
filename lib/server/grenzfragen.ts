// Die Frage „Gehören diese beiden Seiten zusammen?“ an einer Blattgrenze.
// ADR 0524, Issue #1777.
//
// Wo die Zeichen auf zwei Blaettern sich widersprechen, oder nur weiche
// dafuer sprechen, verbindet das Zusammenfuegen nicht, sondern fragt
// (`grenzfragen`, lib/beleg/zusammenfuegen.ts). Die Frage liegt an den Koepfen
// beider Dokumente in `beleg.hinweis_antworten`, unter
// `zusammengehoeren|<vorderes Blatt>|<hinteres Blatt>`, wie das Wegklicken
// einer fehlenden Seite (ADR 0446, Punkt 13). Sie zaehlt nicht als Angabe des
// Vermieters (`traegtNutzerzustand`), sonst sperrte sie gerade das Verbinden.
//
// Die Antwort ist kein Vermerk allein (ADR 0256, Punkt 6): „ja“ verbindet die
// beiden Dokumente ueber `verbindeVonHand`, „nein“ laesst sie getrennt. Danach
// steht die Frage nicht mehr da. Erledigt ist sie auch, sobald die beiden
// Blaetter in einem Dokument stehen.

import { liesAntworten } from '../beleg/hinweisantworten.ts';
import { GRENZFRAGE_ANTWORTEN, offeneGrenzfragen, type Grenzfrageantwort } from '../beleg/zusammenfuegen.ts';
import { satzZu } from '../meldungen.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { verbindeVonHand, type Zusammenfuegevermerk } from './zusammenfuegen.ts';
import type { Fehler, Grenzfragebeantwortet, Grenzfragen } from '../vertrag.ts';

type Stand = { kopfId: string; spalte: unknown; kopfVon: Map<string, string>; seiteVon: Map<string, number | null> };

/** Der Kopf zu `belegId`, seine Antworten und, fuer jedes Blatt einer Frage, dessen Kopf und Seite. */
async function ladeStand(angemeldet: Angemeldet, belegId: string): Promise<Stand | Fehler> {
  const { client } = angemeldet;
  const zeile = await client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Dokument nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const kopfId = String(zeile.data.teil_von ?? zeile.data.id);
  const kopf = await client.from('beleg').select('id, hinweis_antworten').eq('id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Kopf nachschlagen: ${kopf.error.message}`);
  if (!kopf.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const spalte = (kopf.data as { hinweis_antworten?: unknown }).hinweis_antworten ?? null;

  // Die Blaetter aller Fragen an diesem Kopf, offen oder nicht.
  const ids = new Set<string>();
  for (const f of offeneGrenzfragen(spalte, (id) => id)) for (const id of f.blaetter) ids.add(id);
  const kopfVon = new Map<string, string>();
  const seiteVon = new Map<string, number | null>();
  if (ids.size > 0) {
    const blaetter = await client.from('beleg').select('id, teil_von, seite').in('id', [...ids]);
    if (blaetter.error) return fehler('serverfehler', `Seiten nachschlagen: ${blaetter.error.message}`);
    for (const b of (blaetter.data ?? []) as { id: string; teil_von: string | null; seite: number | null }[]) {
      kopfVon.set(b.id, b.teil_von ?? b.id);
      seiteVon.set(b.id, b.seite ?? null);
    }
  }
  return { kopfId, spalte, kopfVon, seiteVon };
}

/** `GET /api/belege/[id]/grenzfrage`: die offenen Fragen am Dokument. ADR 0524. */
export async function grenzfragenZu(angemeldet: Angemeldet, belegId: string): Promise<Grenzfragen | Fehler> {
  const stand = await ladeStand(angemeldet, belegId);
  if ('ok' in stand) return stand;
  const fragen = offeneGrenzfragen(stand.spalte, (id) => stand.kopfVon.get(id));
  const satz = satzZu('seiten_zusammen_frage', {});
  return {
    ok: true,
    kopf_id: stand.kopfId,
    fragen: fragen.map((f) => ({
      schluessel: f.schluessel,
      grund: f.grund,
      satz,
      blaetter: f.blaetter.map((id) => ({
        id, kopf_id: stand.kopfVon.get(id) as string, seite: stand.seiteVon.get(id) ?? null,
      })) as Grenzfragen['fragen'][number]['blaetter'],
    })),
  };
}

/**
 * `POST /api/belege/[id]/grenzfrage` mit `{ "schluessel": "...", "antwort": "ja" | "nein" }`.
 * ADR 0524.
 *
 * Beantwortet wird nur eine Frage, die an diesem Dokument gerade offen ist.
 * „ja“ verbindet die Dokumente der beiden Blaetter (`verbindeVonHand`, mit
 * seinen Absagen); erst wenn das gelungen ist, steht die Antwort an beiden
 * Koepfen. „nein“ legt nur die Antwort ab.
 */
export async function beantworteGrenzfrage(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: Record<string, unknown>,
  vermerk: Zusammenfuegevermerk,
): Promise<Grenzfragebeantwortet | Fehler> {
  const schluessel = rumpf.schluessel;
  if (typeof schluessel !== 'string' || schluessel === '') {
    return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'schluessel');
  }
  const antwort = rumpf.antwort;
  if (typeof antwort !== 'string' || !(GRENZFRAGE_ANTWORTEN as readonly string[]).includes(antwort)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antwort');
  }
  const stand = await ladeStand(angemeldet, belegId);
  if ('ok' in stand) return stand;
  const frage = offeneGrenzfragen(stand.spalte, (id) => stand.kopfVon.get(id)).find((f) => f.schluessel === schluessel);
  if (frage === undefined) return absage('zustand_unmoeglich', 'frage_erledigt', {});
  const [ka, kb] = frage.blaetter.map((id) => stand.kopfVon.get(id) as string);

  let verbunden: Grenzfragebeantwortet['verbunden'] = null;
  if (antwort === 'ja') {
    const r = await verbindeVonHand(angemeldet, ka, { mit: kb }, vermerk);
    if (!r.ok) return r;
    verbunden = r;
  }
  const neu = { antwort: antwort as Grenzfrageantwort, am: new Date().toISOString() };
  for (const k of [ka, kb]) {
    const r = await schreibeAntworten(angemeldet, k, (spalte) => {
      const antworten = liesAntworten(spalte);
      if (antworten[schluessel]?.antwort === neu.antwort) return null;
      antworten[schluessel] = neu;
      return { spalte: antworten };
    });
    if (!r.ok) return r;
  }
  return {
    ok: true, kopf_id: verbunden?.kopf_id ?? stand.kopfId, schluessel, antwort: neu.antwort, verbunden,
  };
}
