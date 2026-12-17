// Der Hinweis auf eine fehlende Seite, fuer das ganze Dokument, und sein
// Wegklicken. ADR 0446, Punkte 12 bis 14, Issue #1464.
//
// Bis hierher stand der Hinweis nur an der Lesung (ADR 0278, Entscheidung 9)
// und damit nur im Pruefbildschirm vor der Uebernahme. Hier wird er aus den
// Seiten gebildet, die das Dokument heute hat, gleich ob es uebernommen ist.
//
// Weggeklickt wird eine Luecke, nicht der Hinweis: der Schluessel kommt aus
// ihr (`schluesselDerLuecke`) und liegt am Kopf in `beleg.hinweis_antworten`,
// wo auch die Antworten auf Hinweise liegen. Fehlt nach einem Nachreichen
// eine andere Seite, hat sie einen anderen Schluessel, und der Hinweis steht
// wieder da (Punkt 13).
//
// Seit ADR 0513 (Issue #1746): fehlen einem Bescheid nur die letzten Seiten,
// geht die Summe mit den vorhandenen auf, ist der Betrag klar und zeigt nichts
// auf weitere Betraege, steht statt des Hinweises ein leiser Satz da
// (`entbehrlich`), und die Luecke haelt keine Uebernahme an. Die Regel steht
// rein in lib/beleg/fehlende-letzte-seite.ts; hier werden Betrag und Zeilen
// geholt, und nur, wenn die Seiten allein sie schon zulassen.

import { befundFehlendeSeiten, fehlendeSeiten, schluesselDerLuecke } from '../beleg/zusammenfuegen.ts';
import { entbehrlicheSeiten, kommtOhneLetzteSeiteInFrage } from '../beleg/fehlende-letzte-seite.ts';
import { satzZu } from '../meldungen.ts';
import { liesBelegentwurf } from './belegentwurf.ts';
import { juengsteLesung } from './feldabgleich.ts';
import { liesAntworten } from '../beleg/hinweisantworten.ts';
import { fuehreZusammen } from './dokument.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type { Fehler, FehlendeSeite, FehlendeSeiteWeggeklickt } from '../vertrag.ts';

/** Die Antwort, unter der das Wegklicken liegt. */
const WEGGEKLICKT = 'weggeklickt';

type Stand =
  | {
    ok: true; kopfId: string; schluessel: string | null; text: string | null; weggeklickt: boolean;
    /** Die fehlenden Seiten, die nicht noetig sind (ADR 0513); sonst null. */
    entbehrlich: number[] | null;
  }
  | Fehler;

/**
 * Betrag und Zeilen eines Bescheids, fuer die Summenprobe aus ADR 0513. Der
 * Betrag und ob er klar ist aus derselben Vorbelegung wie die Rechnungsmaske
 * (`liesBelegentwurf`), die Zeilen aus der Lesung, wie auf dem Blatt gelesen.
 * Null, wo es nichts zu pruefen gibt: kein ungeprueftes, gelesenes Dokument
 * ohne gespeicherten Entwurf. Dann bleibt der Hinweis (ADR 0478).
 */
async function betraegeZu(
  angemeldet: Angemeldet,
  kopfId: string,
): Promise<{ betragKlar: boolean; betragCent: number | null; zeilenbetraege: (number | null)[] } | null> {
  const stand = await liesBelegentwurf(angemeldet, kopfId);
  if (!stand.ok || stand.entwurf !== null || stand.vorbelegung === null) return null;
  const unklar = stand.vorbelegung.unklar;
  if (unklar === null || unklar === undefined) return null;
  const lesung = await juengsteLesung(angemeldet.client, kopfId);
  if (lesung === null || 'ok' in lesung) return null;
  const positionen = (lesung.vorschlag as { positionen?: { betragCent?: number | null }[] } | null)?.positionen;
  if (!Array.isArray(positionen)) return null;
  return {
    betragKlar: !unklar.includes('bruttobetrag'),
    betragCent: stand.vorbelegung.entwurf.bruttobetrag_cent,
    zeilenbetraege: positionen.map((p) => p.betragCent ?? null),
  };
}

/** Kopf, heutige Luecke und ob sie weggeklickt ist. */
async function ladeStand(angemeldet: Angemeldet, belegId: string): Promise<Stand> {
  const { client } = angemeldet;
  const zeile = await client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Dokument nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const kopfId = String(zeile.data.teil_von ?? zeile.data.id);

  const kopf = await client.from('beleg').select('hinweis_antworten, dokumentart, bestaetigte_art, geltende_art').eq('id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Kopf nachschlagen: ${kopf.error.message}`);
  if (!kopf.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  const zusammen = await fuehreZusammen(client, kopfId);
  if (zusammen === null) return fehler('serverfehler', `Die Seiten von ${kopfId} waren nicht zu holen.`);
  const seitentexte = zusammen.seiten.map((s) => s.markdown ?? '');
  // Der Sprung in den Paragraphen nur am Mietvertrag (ADR 0446, Punkt 14).
  const k = kopf.data as {
    hinweis_antworten: unknown; dokumentart: string | null; bestaetigte_art: string | null; geltende_art?: string | null;
  };
  const wie = { paragraphen: (k.bestaetigte_art ?? k.dokumentart) === 'mietvertrag' };
  const luecke = fehlendeSeiten(seitentexte, wie);
  if (luecke === null) return { ok: true, kopfId, schluessel: null, text: null, weggeklickt: false, entbehrlich: null };

  const schluessel = schluesselDerLuecke(luecke);
  const antworten = liesAntworten(k.hinweis_antworten);
  const weggeklickt = antworten[schluessel]?.antwort === WEGGEKLICKT;
  // Die Betraege nur, wo die Seiten allein die Regel schon zulassen (ADR 0513).
  const lage = { art: k.geltende_art ?? k.bestaetigte_art ?? k.dokumentart, seiten: seitentexte, ...wie };
  let entbehrlich: number[] | null = null;
  if (!weggeklickt && kommtOhneLetzteSeiteInFrage(lage) !== null) {
    const betraege = await betraegeZu(angemeldet, kopfId);
    entbehrlich = betraege === null ? null : entbehrlicheSeiten({ ...lage, ...betraege });
  }
  return {
    ok: true, kopfId, schluessel,
    text: befundFehlendeSeiten(seitentexte, wie)?.text ?? null,
    weggeklickt,
    entbehrlich,
  };
}

/** `GET /api/belege/[id]/fehlende-seiten`. ADR 0446, Punkt 12. */
export async function fehlendeSeiteZu(angemeldet: Angemeldet, belegId: string): Promise<FehlendeSeite | Fehler> {
  const stand = await ladeStand(angemeldet, belegId);
  if (!stand.ok) return stand;
  if (stand.entbehrlich !== null) {
    // Nicht noetig: kein Hinweis, keine Sperre, nur der leise Satz (ADR 0513).
    return {
      ok: true, kopf_id: stand.kopfId, hinweis: null,
      entbehrlich: { seiten: stand.entbehrlich, text: satzZu('seite_entbehrlich', { blattseiten: stand.entbehrlich }) },
    };
  }
  const zeigen = stand.schluessel !== null && stand.text !== null && !stand.weggeklickt;
  return {
    ok: true,
    kopf_id: stand.kopfId,
    hinweis: zeigen ? { schluessel: stand.schluessel as string, text: stand.text as string } : null,
  };
}

/**
 * `POST /api/belege/[id]/fehlende-seiten` mit `{ "schluessel": "..." }`.
 * ADR 0446, Punkt 13.
 *
 * Weggeklickt wird nur die Luecke, die der Server in diesem Augenblick selbst
 * sieht. Ein alter Schluessel, etwa aus einer Seite, die vor dem Nachreichen
 * geladen war, wird abgewiesen: sonst verschwaende ein Hinweis, den der
 * Vermieter noch nicht gesehen hat.
 */
export async function klickeFehlendeSeiteWeg(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: Record<string, unknown>,
): Promise<FehlendeSeiteWeggeklickt | Fehler> {
  const schluessel = rumpf.schluessel;
  if (typeof schluessel !== 'string' || schluessel === '') {
    return absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'schluessel');
  }
  const stand = await ladeStand(angemeldet, belegId);
  if (!stand.ok) return stand;
  if (stand.schluessel !== schluessel) return absage('zustand_unmoeglich', 'frage_erledigt', {});
  if (stand.weggeklickt) return { ok: true, kopf_id: stand.kopfId, schluessel };

  // Die Zeit ausserhalb: `aendern` wird bei jedem neuen Lesen wieder gerufen
  // und muss rein sein (`schreibeAntworten`).
  const neu = { antwort: WEGGEKLICKT, am: new Date().toISOString() };
  const gesetzt = await schreibeAntworten(angemeldet, stand.kopfId, (spalte) => {
    const antworten = liesAntworten(spalte);
    antworten[schluessel] = neu;
    return { spalte: antworten };
  });
  if (!gesetzt.ok) return gesetzt;
  if (!gesetzt.gefunden) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  return { ok: true, kopf_id: stand.kopfId, schluessel };
}
