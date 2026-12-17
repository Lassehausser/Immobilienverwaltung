// Der Vermieter beantwortet einen Hinweis. ADR 0256, Issue #589.
//
// Gespeichert wird am Kopf des Dokuments (`beleg.hinweis_antworten`, Migration
// 0076), je Hinweis ein Eintrag unter Art und Bezug. Was zulaessig ist, steht
// in lib/beleg/hinweisantworten.ts; hier kommt dazu, dass nur eine Frage
// beantwortet wird, die der Server in diesem Augenblick selbst stellt.

import { istNamensrolle } from '../beleg/bekannte-namen.ts';
import {
  antwortErlaubt, artAusSchluessel, gehoertInDieListe, heutigeAntwort, liesAntworten, NAMENSFRAGEN, type Hinweisantwort,
} from '../beleg/hinweisantworten.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { vertragsvorschlag } from './vertragsvorschlag.ts';
import {
  abrechnungenWegenAbsender, abrechnungsvorschlag, legeAbrechnungInsArchiv, legeFremdeAbrechnungenAb,
} from './eigene-abrechnung.ts';
import { aendereBekanntenNamen, ladeGemerkteNamen, merkeName } from './bekannte-namen.ts';
import type {
  AbrechnungArchiviert, BekannterNameGesetzt, Fehler, Hinweisantworteingabe, Hinweisbeantwortet,
} from '../vertrag.ts';

/**
 * Eine andere Rolle fuer einen Eintrag der Liste bekannter Namen,
 * `PUT /api/bekannte-namen/[id]` (ADR 0389, Punkt 3), mit derselben Wirkung
 * wie die Antwort im Fenster (ADR 0394, Punkt 1).
 *
 * Wird die Rolle `fremd`, gehen die offenen eigenen Abrechnungen dieses
 * Absenders ins Archiv, ueber denselben Weg wie nach der Antwort auf die
 * Absenderfrage (`legeFremdeAbrechnungenAb`): nur offene, nicht
 * zurueckgeholte, nur bei gleichem Schluessel. Uebernommene bleiben.
 *
 * **Erst die Rolle, dann ablegen**, anders als im Fenster: das Ablegen liest
 * die Liste und findet den Absender nur mit der neuen Rolle. Scheitert es,
 * steht die Rolle schon; dieselbe Anfrage noch einmal legt ab, was fehlt, und
 * nichts doppelt.
 *
 * **War der Name `fremd` und bekommt er eine eigene Rolle**, holt das nichts
 * still zurueck (ADR 0394, Punkt 2): die Antwort nennt, wieviele Abrechnungen
 * wegen dieses Absenders im Archiv liegen (`im_archiv_wegen_absender`), und
 * die Oberflaeche fragt. Gezaehlt wird vor dem Aendern: scheitert das Zaehlen,
 * aendert sich nichts, und die Wiederholung fragt wieder. Zurueckgeholt wird
 * mit `holeAbrechnungenDesAbsendersZurueck`.
 *
 * Steht hier und nicht in bekannte-namen.ts, weil eigene-abrechnung.ts von
 * dort liest; der Weg zurueck waere ein Kreis.
 */
export async function aendereRolleDesNamens(
  angemeldet: Angemeldet,
  id: string,
  eingabe: unknown,
): Promise<BekannterNameGesetzt> {
  const neueRolle = (eingabe as { rolle?: unknown } | null)?.rolle;
  let imArchiv: number | null = null;
  if (istNamensrolle(neueRolle) && neueRolle !== 'fremd') {
    const namen = await ladeGemerkteNamen(angemeldet);
    if (!Array.isArray(namen)) return namen;
    const vorher = namen.find((n) => n.id === id);
    if (vorher?.rolle === 'fremd') {
      const wegen = await abrechnungenWegenAbsender(angemeldet, vorher);
      if (!Array.isArray(wegen)) return wegen;
      imArchiv = wegen.length;
    }
  }

  const gesetzt = await aendereBekanntenNamen(angemeldet, id, eingabe);
  if (!gesetzt.ok) return gesetzt;
  if (gesetzt.name.rolle !== 'fremd') {
    return imArchiv === null ? gesetzt : { ...gesetzt, im_archiv_wegen_absender: imArchiv };
  }
  const archiviert = await legeFremdeAbrechnungenAb(angemeldet);
  if (!Array.isArray(archiviert)) return archiviert;
  return { ...gesetzt, abrechnungen_archiviert: archiviert };
}

/**
 * Speichert die Antwort des Vermieters auf einen Hinweis, oder nimmt sie
 * zurueck.
 *
 * Eine Antwort gilt nur, wenn der Vorschlag den Hinweis mit genau diesem
 * Schluessel gerade stellt. So landet nichts in der Spalte, was nie gefragt
 * war, und eine Antwort auf einen geaenderten Widerspruch -- eine andere
 * Person, ein anderer Name -- geht nicht still an den neuen. Zuruecknehmen geht
 * immer: es raeumt nur auf.
 *
 * Gefragt wird der Vorschlag der Dokumentart, die den Hinweis stellt: der
 * Vertragsvorschlag, und seit Issue #622 fuer `abrechnung_anderer_absender`
 * der Abrechnungsvorschlag (ADR 0279, Punkt 8).
 *
 * **Eine Rolle geht in die Liste bekannter Namen** (ADR 0389): auf die Frage
 * nach dem Vermieter im Vertrag oder dem Absender einer Abrechnung gelten
 * `bin_ich`, `vertrete_ich`, `hausverwaltung`, `frueherer_eigentuemer` und
 * `fremd` fuer den Namen in
 * allen Dokumenten des Accounts, nicht nur fuer dieses. Den Namen nimmt der
 * Server aus dem Vorschlag, nicht aus der Anfrage. Am Dokument bleibt nichts;
 * zurueckgenommen wird eine Rolle ueber `DELETE /api/bekannte-namen/[id]`,
 * und `antwort: null` auf eine Namensfrage wird abgewiesen.
 *
 * Zwei gleichzeitige Antworten zum selben Dokument: die spaetere gewinnt fuer
 * die ganze Spalte. Bei einem Vermieter mit einem Fenster hinnehmbar; eine
 * Bedingung auf den alten Stand braeuchte eine Datenbankfunktion, und die
 * schliesst ADR 0005 aus (ADR 0256, Folgen).
 */
export async function beantworteHinweis(
  angemeldet: Angemeldet,
  belegId: string,
  eingabe: unknown,
): Promise<Hinweisbeantwortet | Fehler> {
  const e = (eingabe ?? {}) as Partial<Record<keyof Hinweisantworteingabe, unknown>>;
  if (typeof e.schluessel !== 'string' || e.schluessel === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'schluessel');
  }
  const art = artAusSchluessel(e.schluessel);
  if (art === null) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'schluessel');
  }
  // Eine Rolle gilt fuer den Namen in allen Dokumenten (ADR 0389) und liegt
  // nicht am Dokument: zurueckgenommen wird sie in der Liste bekannter Namen.
  if (e.antwort === null && (NAMENSFRAGEN as readonly string[]).includes(art)) {
    return absage('zustand_unmoeglich', 'rolle_in_der_liste_entfernen', {}, 'antwort');
  }
  if (e.antwort !== null && typeof e.antwort !== 'string') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antwort');
  }
  // Antworten aus der Zeit vor ADR 0389 in ihrer heutigen Form, bis die
  // Oberflaeche die neuen schickt.
  const antwort = e.antwort === null ? null : heutigeAntwort(art, e.antwort);
  if (antwort !== null && !antwortErlaubt(art, antwort)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antwort');
  }
  const schluessel = e.schluessel;

  // Die Frage muss gerade gestellt sein. Der Vorschlag findet dabei auch den
  // Kopf, wenn eine Folgeseite genannt ist (ADR 0088). Zuruecknehmen fragt ihn
  // nicht: es soll auch gehen, wenn der Vorschlag gerade nicht zu bauen ist
  // (Durchsicht vom 2026-10-02); dann genuegt der Kopf.
  let kopfId: string;
  if (antwort === null) {
    const kopf = await angemeldet.client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
    if (kopf.error) return fehler('serverfehler', `Beleg nachschlagen: ${kopf.error.message}`);
    if (!kopf.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
    const k = kopf.data as { id: string; teil_von: string | null };
    kopfId = k.teil_von ?? k.id;
  } else {
    const vorschlag = art.startsWith('abrechnung_')
      ? await abrechnungsvorschlag(angemeldet, belegId)
      : await vertragsvorschlag(angemeldet, belegId);
    if (!vorschlag.ok) return vorschlag;
    const befunde: readonly { schluessel?: string }[] = vorschlag.befunde;
    if (!befunde.some((b) => b.schluessel === schluessel)) {
      return absage('zustand_unmoeglich', 'frage_erledigt', {});
    }
    kopfId = vorschlag.beleg_id;

    if (gehoertInDieListe(art, antwort)) {
      const abgleich = 'vermieter_abgleich' in vorschlag ? vorschlag.vermieter_abgleich
        : 'absender_abgleich' in vorschlag ? vorschlag.absender_abgleich : null;
      const name = abgleich?.gelesen ?? null;
      if (name === null) return absage('zustand_unmoeglich', 'frage_erledigt', {});
      // „Jemand anderes, nicht meine Abrechnung“ (ADR 0389, Punkt 7): diese
      // Abrechnung geht ins Archiv (ADR 0391). **Erst ablegen, dann merken**,
      // wie bei „keines“ in der Rueckfrage: scheitert das Ablegen, ist nichts
      // gemerkt, und dieselbe Antwort laesst sich wiederholen. Scheitert das
      // Merken, liegt sie schon im Archiv, und die Wiederholung legt nichts
      // doppelt ab.
      const fremdeAbrechnung = art === 'abrechnung_anderer_absender' && antwort === 'fremd';
      const archiviert: AbrechnungArchiviert[] = [];
      if (fremdeAbrechnung) {
        const diese = await legeAbrechnungInsArchiv(angemeldet, kopfId, 'absender_fremd');
        if (!diese.ok) return diese;
        archiviert.push(diese);
      }
      const gemerkt = await merkeName(angemeldet, name, antwort);
      if (!gemerkt.ok) return gemerkt;
      // Die Antwort gilt fuer den Absender in allen Abrechnungen: die anderen
      // offenen desselben Absenders gehen mit (gleicher Schluessel).
      if (fremdeAbrechnung) {
        const weitere = await legeFremdeAbrechnungenAb(angemeldet);
        if (!Array.isArray(weitere)) return weitere;
        archiviert.push(...weitere.filter((a) => a.beleg_id !== kopfId));
      }
      return {
        ok: true, beleg_id: kopfId, schluessel, antwort: { antwort, am: gemerkt.name.geaendert_am }, name: gemerkt.name,
        ...(fremdeAbrechnung ? { abrechnungen_archiviert: archiviert } : {}),
      };
    }
  }

  // Bedingt geschrieben (ADR 0419): eine gleichzeitige Antwort auf eine
  // Rueckfrage oder einen anderen Hinweis bleibt stehen.
  const neu: Hinweisantwort | null = antwort === null ? null : { antwort, am: new Date().toISOString() };
  const gesetzt = await schreibeAntworten(angemeldet, kopfId, (spalte) => {
    const antworten = liesAntworten(spalte);
    if (neu === null) delete antworten[schluessel];
    else antworten[schluessel] = neu;
    return { spalte: antworten };
  });
  if (!gesetzt.ok) return gesetzt;
  if (!gesetzt.gefunden) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  return { ok: true, beleg_id: kopfId, schluessel, antwort: neu };
}
