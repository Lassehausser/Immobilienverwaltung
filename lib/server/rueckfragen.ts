// Gezielte Rueckfragen beantworten und auflisten. ADR 0297, Issue #744.
//
// Die Regel steht in lib/rueckfragen.ts. Hier kommt dazu, was die Datenbank
// braucht: die Frage muss der Server in diesem Augenblick selbst stellen,
// gespeichert wird am Kopf des Dokuments in `beleg.hinweis_antworten`
// (Migration 0076, ADR 0256), und nach der letzten Antwort auf eine eigene
// Abrechnung versucht der Server die Uebernahme, wie nach dem Lesen
// (ADR 0279). Beim Mietvertrag uebernimmt die Oberflaeche, wie bisher mit
// `angesehen: false`; der Server prueft dort die Antworten selbst
// (`ohneBlickVertrag`). Eine Ausnahme seit dem 2026-10-16 (#913, #1150): auf
// Ja zur Frage nach dem frueheren Vertrag legt der Server ihn selbst ab.
//
// Seit ADR 0522 (Issue #1742) auch fuer Kostendokumente: der Stand kommt aus
// lib/server/rechnungsrueckfragen.ts, und nach der letzten Antwort
// uebernimmt der Server wie ohne Karte (`uebernimmRechnungOhneKarte`).

import { liesAntworten, type Hinweisantwort, type Hinweisantworten } from '../beleg/hinweisantworten.ts';
import { antwortmangel, feldwertGueltig, FELDFRAGEN, FELDFRAGEN_RECHNUNG, istPersonenfeld, rueckfrageartAus } from '../rueckfragen.ts';
import { abrechnungsrueckfragen, legeAbrechnungInsArchiv, nachDemLesenVermerkt } from './eigene-abrechnung.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { imArchiv } from '../fremde-abrechnung.ts';
import { vertragsvorschlag, type Antwortprobe } from './vertragsvorschlag.ts';
import { legeAlsFruehererVertragAb } from './uebernahme.ts';
import { setzeGanzesHaus } from './ganzes-haus.ts';
import { ANTWORT_GANZES_HAUS } from '../beleg/ganzes-haus.ts';
import type {
  Belegentwurf, EigeneAbrechnungNachLesen, Fehler, OffeneRueckfragen, Rueckfrage, Rueckfrageantwort, Rueckfragebeantwortet,
  Rueckfrageeingabe, Rueckfragestand, AbrechnungArchiviert,
} from '../vertrag.ts';
import { fremdeKoepfe } from './bekannte-namen.ts';
import { VERZEICHNIS } from '../beleg/feldverzeichnis.ts';
import { rechnungsrueckfragen } from './rechnungsrueckfragen.ts';
import { uebernimmRechnungOhneKarte } from './rechnung-ohne-karte.ts';
import { fehlendeSeiteZu, klickeFehlendeSeiteWeg } from './fehlende-seiten.ts';
import { beantworteVertragsfrage } from './umlegbarkeit.ts';
import { vermerke } from './protokoll.ts';
import type { RechnungUebernommen } from '../vertrag.ts';
import { nachRueckfrage } from './rechnung-ohne-karte.ts';

/**
 * Die Art des Dokuments fuer die Rueckfragen. Seit ADR 0522 (Issue #1742)
 * dazu `kostendokument`: jede Art, die Kosten traegt, und eine, die noch
 * nicht feststeht.
 */
type Dokumentart = 'mietvertrag' | 'eigene_abrechnung' | 'kostendokument';

/** Ob eine geltende Art ein Kostendokument ist, nach `lib/beleg/feldverzeichnis.ts`. Rein. */
export function istKostendokument(art: string | null): boolean {
  if (art === null) return true;
  const eintrag = (VERZEICHNIS as Record<string, { kategorie: string } | undefined>)[art];
  return eintrag !== undefined && (eintrag.kategorie === 'traegt_kosten' || eintrag.kategorie === 'unklar');
}

/** Der Kopf des Dokuments und seine Art, oder ein Fehler. */
async function kopfZu(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ kopfId: string; art: Dokumentart } | Fehler> {
  const zeile = await angemeldet.client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const b = zeile.data as { id: string; teil_von: string | null };
  const kopfId = b.teil_von ?? b.id;
  const kopf = await angemeldet.client.from('beleg').select('geltende_art').eq('id', kopfId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Beleg nachschlagen: ${kopf.error.message}`);
  const art = (kopf.data as { geltende_art?: string | null } | null)?.geltende_art ?? null;
  if (art === 'mietvertrag' || art === 'eigene_abrechnung') return { kopfId, art };
  if (istKostendokument(art)) return { kopfId, art: 'kostendokument' };
  return absage('falsche_art', 'rueckfragen_nur_vertrag_abrechnung', {});
}

/**
 * Wie es um ein Dokument steht: die Rueckfragen oder die Pruefseite. Null,
 * wenn es uebernommen ist oder (bei der Abrechnung) seine Station noch gelesen
 * wird.
 */
export async function rueckfragenZu(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ ok: true; beleg_id: string; art: Dokumentart; stand: Rueckfragestand | null } | Fehler> {
  const kopf = await kopfZu(angemeldet, belegId);
  if ('ok' in kopf) return kopf;
  if (kopf.art === 'mietvertrag') {
    const v = await vertragsvorschlag(angemeldet, kopf.kopfId);
    if (!v.ok) return v;
    return { ok: true, beleg_id: v.beleg_id, art: kopf.art, stand: v.rueckfragen ?? null };
  }
  if (kopf.art === 'kostendokument') {
    const r = await rechnungsrueckfragen(angemeldet, kopf.kopfId);
    if (!r.ok) return r;
    return { ok: true, beleg_id: r.beleg_id, art: kopf.art, stand: r.stand };
  }
  const a = await abrechnungsrueckfragen(angemeldet, kopf.kopfId);
  if ('ok' in a) return a;
  return { ok: true, beleg_id: a.beleg_id, art: kopf.art, stand: a.stand };
}

/**
 * Speichert die Antwort auf eine gezielte Rueckfrage, oder nimmt sie zurueck.
 * ADR 0297.
 *
 * Eine Antwort gilt nur, wenn der Server die Frage mit genau diesem Schluessel
 * gerade stellt, und sie muss zu ihr passen: ein Objekt aus der Auswahl, ein
 * Wert in der Form der Frage (`antwortmangel`). Zuruecknehmen geht immer; die
 * Antwort zum Objekt nimmt die Folgefrage zur Eigentuemergemeinschaft mit.
 *
 * Danach, bei einer eigenen Abrechnung: der Versuch, sie zu uebernehmen, wie
 * nach dem Lesen (`nachDemLesenVermerkt`). War es die letzte Antwort, ist sie
 * damit uebernommen, ungeprueft (ADR 0206). „Keines davon“ auf die Frage nach
 * dem Objekt legt sie dagegen ins Archiv (ADR 0391).
 *
 * Gespeichert wird bedingt (`schreibeAntworten`, ADR 0419): zwei
 * gleichzeitige Antworten bleiben beide stehen. Bis zum 2026-10-26 gewann die
 * spaetere fuer die ganze Spalte (ADR 0256, Folgen), und eine Antwort ging
 * verloren (Issue #1318).
 */
export async function beantworteRueckfrage(
  angemeldet: Angemeldet,
  belegId: string,
  eingabe: unknown,
): Promise<Rueckfragebeantwortet | Fehler> {
  const e = (eingabe ?? {}) as Partial<Record<keyof Rueckfrageeingabe, unknown>>;
  if (typeof e.schluessel !== 'string' || e.schluessel === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'schluessel');
  }
  const art = rueckfrageartAus(e.schluessel);
  if (art === null) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'schluessel');
  if (e.antwort !== null && typeof e.antwort !== 'string') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'antwort');
  }
  if (e.wert !== undefined && e.wert !== null && typeof e.wert !== 'string') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'wert');
  }
  const schluessel = e.schluessel;
  const antwort = e.antwort;
  // Ein leerer Wert ist kein Wert: "neu anlegen" und "stimmt" tragen keinen.
  const roh = typeof e.wert === 'string' && e.wert.trim() !== '' ? e.wert : null;

  // „Das ganze Haus ist an einen Mieter vermietet“ als Antwort auf die Frage
  // nach der Lage (ADR 0507, Punkt 4): gespeichert als Angabe und nicht als
  // Wert dieser Frage, damit sie an einer Stelle steht. Danach ist die
  // Bezeichnung klar, und die Frage steht nicht mehr da. Steht sie schon
  // nicht mehr da, schadet das zweite Ja nicht.
  if (art === 'rueckfrage_wert' && antwort === ANTWORT_GANZES_HAUS && feldAusSchluessel(schluessel) === 'einheit_bezeichnung') {
    const g = await setzeGanzesHaus(angemeldet, belegId, { ganzes_haus: true });
    if (!g.ok) return g;
    return {
      ok: true, beleg_id: g.beleg_id, schluessel, art, feld: 'einheit_bezeichnung',
      antwort: { antwort: ANTWORT_GANZES_HAUS, wert: null, am: new Date().toISOString() },
      rueckfragen: g.rueckfragen, eigene_abrechnung: null, fassung: g.fassung,
    };
  }

  // Zuruecknehmen fragt den Stand nicht: es soll auch gehen, wenn der
  // Vorschlag gerade nicht zu bauen ist; dann genuegt der Kopf (wie bei den
  // Hinweisen, ADR 0256).
  const kopf = await kopfZu(angemeldet, belegId);
  if ('ok' in kopf) return kopf;
  const { kopfId, art: dokumentart } = kopf;

  let neu: Rueckfrageantwort | null = null;
  let feld = feldAusSchluessel(schluessel);

  // Der fruehere Vertrag (#913, #1150). Ist er abgelegt, ist das Ja
  // endgueltig: Zuruecknehmen oder Aendern lehnt der Server ab, und die
  // Ablage hebt er nicht still auf. Zurueckholen geht im Archiv und setzt
  // `zurueckgeholt` (ADR 0227, Punkt 10). Ein wiederholtes Ja ist ein
  // Erfolg; fehlt die Antwort noch (das Speichern nach dem Ablegen war
  // gescheitert), wird sie jetzt gespeichert.
  let frueher: Rueckfragebeantwortet['frueherer_vertrag'] = null;
  if (art === 'rueckfrage_frueher') {
    const ablage = await angemeldet.client.from('beleg').select('frueherer_vertrag, objekt_id').eq('id', kopfId).maybeSingle();
    if (ablage.error) return fehler('serverfehler', `Beleg lesen: ${ablage.error.message}`);
    const a = ablage.data as { frueherer_vertrag?: boolean | null; objekt_id?: string | null } | null;
    if (a?.frueherer_vertrag === true) {
      if (antwort !== 'ja') return absage('zustand_unmoeglich', 'frueherer_vertrag_abgelegt', {}, 'antwort');
      neu = { antwort: 'ja', wert: null, am: new Date().toISOString() };
      frueher = { objekt_id: a.objekt_id ?? null, einheit_id: null, nachfolger_id: null, schon_abgelegt: true };
    }
  }

  // Beim Vertrag rechnet der Vorschlag den Stand nach der Antwort gleich mit,
  // aus denselben geladenen Daten, statt ein zweites Mal gebaut zu werden
  // (Issue #934, Punkt 8). Bei der Abrechnung bleibt es beim Neulesen: dort
  // uebernimmt der Versuch danach womoeglich, und der Stand kommt von ihm.
  // Steht „keines“ zum Objekt schon gespeichert, liegt die Abrechnung aber
  // nicht im Archiv -- etwa, weil das Ablegen damals scheiterte --, fragt der
  // Stand nicht mehr danach. Dieselbe Antwort noch einmal legt sie dann ab,
  // statt mit `frage_erledigt` abzusagen (ADR 0391).
  if (dokumentart === 'eigene_abrechnung' && art === 'rueckfrage_haus' && antwort === 'keines' && frueher === null) {
    const k = await angemeldet.client.from('beleg').select('hinweis_antworten').eq('id', kopfId).maybeSingle();
    if (k.error) return fehler('serverfehler', `Antworten lesen: ${k.error.message}`);
    const spalte = (k.data as { hinweis_antworten?: unknown } | null)?.hinweis_antworten;
    const bisher = liesAntworten(spalte)[schluessel];
    if (bisher?.antwort === 'keines' && !imArchiv(spalte)) {
      const abgelegt = await legeAbrechnungInsArchiv(angemeldet, kopfId);
      if (!abgelegt.ok) return abgelegt;
      return {
        ok: true, beleg_id: kopfId, schluessel, art, feld,
        antwort: { antwort: 'keines', wert: null, am: bisher.am }, rueckfragen: null, eigene_abrechnung: null,
        abrechnung_archiviert: abgelegt,
      };
    }
  }

  // Nur speichern (ADR 0419, Issue #1318): beim Mietvertrag, fuer die Fragen,
  // auf die nichts als das Speichern folgt, geprueft an ihrem Schluessel und
  // ohne den Vorschlag neu zu rechnen. Bis zum 2026-10-26 baute jede Antwort
  // den ganzen Vorschlag (26 Runden zur Datenbank), und ein „Stimmt“ dauerte
  // im Testlauf eine halbe Minute.
  const ohneStand = e.ohne_stand === true;
  let schnell = false;
  if (ohneStand && dokumentart === 'mietvertrag' && frueher === null) {
    const p = antwort === null ? { ok: true as const, neu: null, feld } : schnellePruefung(schluessel, antwort, roh);
    if (p !== null) {
      if (!p.ok) return p;
      // Ein uebernommener oder abgelegter Vertrag fragt nichts mehr.
      const k = await angemeldet.client.from('beleg').select('vom_nutzer_geprueft, frueherer_vertrag').eq('id', kopfId).maybeSingle();
      if (k.error) return fehler('serverfehler', `Beleg lesen: ${k.error.message}`);
      const b = k.data as { vom_nutzer_geprueft?: boolean; frueherer_vertrag?: boolean } | null;
      if (b?.vom_nutzer_geprueft === true || b?.frueherer_vertrag === true) return absage('zustand_unmoeglich', 'frage_erledigt', {});
      neu = p.neu;
      feld = p.feld;
      schnell = true;
    }
  }

  let vorgerechnet: { stand: Rueckfragestand | null } | null = null;
  // Am Kostendokument die Vorbelegung, wie sie vor dieser Antwort galt: fuer
  // die Vertragsfrage (ADR 0522, Punkt 2).
  let entwurfVorher: Belegentwurf | null = null;
  // Fuer das Ablegen auf Ja zum frueheren Vertrag (#913): die Frage, wie sie
  // gestellt war, und der Beginn nach den Antworten.
  let gestellt: Rueckfrage | null = null;
  let beginn: string | null = null;
  if (antwort !== null && frueher === null && !schnell) {
    const geprueft: { ergebnis: ReturnType<typeof antwortGegenStand> | null } = { ergebnis: null };
    const pruefe = (vorher: Rueckfragestand | null) => {
      gestellt = vorher?.rueckfragen.find((f) => f.schluessel === schluessel) ?? null;
      geprueft.ergebnis = antwortGegenStand(vorher, schluessel, antwort, roh);
      return geprueft.ergebnis;
    };
    if (dokumentart === 'mietvertrag') {
      const probe: Antwortprobe = {
        nach: (vorher, bisher) => {
          const r = pruefe(vorher);
          return r.ok === false ? null : antwortenNach(bisher, schluessel, r.neu);
        },
      };
      const v = await vertragsvorschlag(angemeldet, kopfId, probe);
      if (!v.ok) return v;
      vorgerechnet = { stand: probe.stand ?? null };
      beginn = typeof v.felder?.beginn?.wert === 'string' ? v.felder.beginn.wert : null;
    } else if (dokumentart === 'kostendokument') {
      const vorher = await rechnungsrueckfragen(angemeldet, kopfId);
      if (!vorher.ok) return vorher;
      pruefe(vorher.stand);
      entwurfVorher = vorher.entwurf;
    } else {
      const vorher = await rueckfragenZu(angemeldet, kopfId);
      if (!vorher.ok) return vorher;
      pruefe(vorher.stand);
    }
    const r = geprueft.ergebnis;
    if (r === null) {
      return absage('zustand_unmoeglich', 'frage_erledigt', {});
    }
    if (r.ok === false) return r;
    neu = r.neu;
    feld = r.feld;
  }

  // Ja zum frueheren Vertrag (#913, #1150): erst abgelegt wie auf der
  // Pruefseite (`legeAlsFruehererVertragAb`), unter der Wohnung, nach der
  // gefragt war, dann die Antwort gespeichert. Ob er wirklich der fruehere
  // ist, prueft das Ablegen selbst; scheitert es, wird nichts gespeichert,
  // und die Absage geht zurueck.
  if (art === 'rueckfrage_frueher' && neu?.antwort === 'ja' && frueher === null) {
    const abgelegt = await legeAlsFrueherAb(angemeldet, kopfId, (gestellt as Rueckfrage | null)?.wohnung?.einheit_id ?? null, beginn);
    if (!abgelegt.ok) return abgelegt;
    frueher = {
      objekt_id: abgelegt.objekt_id, einheit_id: abgelegt.einheit_id, nachfolger_id: abgelegt.nachfolger_id, schon_abgelegt: false,
    };
  }

  // „Keines davon“ auf die Frage nach dem Objekt einer eigenen Abrechnung: sie
  // gehoert zu keinem Objekt des Vermieters und geht ins Archiv, ohne Umweg
  // ueber die Pruefseite (ADR 0391). **Erst ablegen, dann die Antwort
  // speichern:** stuende die Antwort und scheiterte das Ablegen, fragte
  // niemand mehr (`frage_erledigt`), und die Abrechnung bliebe ungearchiviert.
  let archiviert: AbrechnungArchiviert | null = null;
  if (dokumentart === 'eigene_abrechnung' && art === 'rueckfrage_haus' && neu?.antwort === 'keines') {
    const abgelegt = await legeAbrechnungInsArchiv(angemeldet, kopfId);
    if (!abgelegt.ok) return abgelegt;
    archiviert = abgelegt;
  }

  // Am Kostendokument (ADR 0522, ADR 0523): was eine Antwort ausser dem
  // Speichern tut, bevor gespeichert wird.
  let gespeichert = neu;
  if (dokumentart === 'kostendokument' && neu !== null) {
    const vorab = await vorDemSpeichern(angemeldet, kopfId, gestellt as Rueckfrage | null, neu, entwurfVorher);
    if (vorab !== null && !vorab.ok) return vorab;
    // „so übernehmen“ ist das Wegklicken der Luecke; eine Antwort
    // „nachreichen“ davor faellt weg (ADR 0523, Punkt 2).
    if (art === 'rueckfrage_seiten' && neu.antwort === 'so_uebernehmen') gespeichert = null;
  }

  // Bedingt geschrieben (ADR 0419): hat eine andere Antwort dazwischen
  // geschrieben, wird diese auf deren Stand gesetzt, und beide bleiben.
  const gesetzt = await schreibeAntworten(angemeldet, kopfId, (spalte) => ({
    spalte: antwortenNach(liesAntworten(spalte), schluessel, gespeichert),
  }));
  if (!gesetzt.ok) return gesetzt;
  if (!gesetzt.gefunden) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const fassung = gesetzt.fassung;

  // Abgelegt: es gibt nichts mehr zu uebernehmen.
  if (frueher !== null) {
    return {
      ok: true, beleg_id: kopfId, schluessel, art, feld, antwort: neu, rueckfragen: null, eigene_abrechnung: null,
      frueherer_vertrag: frueher, fassung,
    };
  }

  if (archiviert !== null) {
    return {
      ok: true, beleg_id: kopfId, schluessel, art, feld, antwort: neu, rueckfragen: null, eigene_abrechnung: null,
      abrechnung_archiviert: archiviert, fassung,
    };
  }

  if (schnell) {
    return { ok: true, beleg_id: kopfId, schluessel, art, feld, antwort: neu, rueckfragen: null, eigene_abrechnung: null, fassung };
  }

  // Am Kostendokument: nach der letzten Antwort uebernimmt der Server wie ohne
  // Karte, ungeprueft (ADR 0522, Punkt 7).
  if (dokumentart === 'kostendokument') {
    const danach = await nachDerAntwort(angemeldet, kopfId);
    return {
      ok: true, beleg_id: kopfId, schluessel, art, feld, antwort: neu, rueckfragen: danach.stand, eigene_abrechnung: null,
      rechnung_uebernommen: danach.uebernommen, fassung,
    };
  }

  let eigeneAbrechnung: EigeneAbrechnungNachLesen | null = null;
  let stand: Rueckfragestand | null = null;
  if (dokumentart === 'eigene_abrechnung') {
    eigeneAbrechnung = (await nachDemLesenVermerkt(angemeldet, kopfId)).stand;
    stand = eigeneAbrechnung?.rueckfragen ?? null;
  }
  // Beim Vertrag, und bei der Abrechnung, wenn der Versuch nichts sagen
  // konnte (ein Fehler dort kippt die Antwort nicht): der Stand neu gelesen.
  // Der vorgerechnete Stand gilt nur, wenn zwischen Lesen und Schreiben keine
  // andere Antwort kam; sonst kennt er sie nicht, und die Karte zeigte eine
  // beantwortete Frage wieder offen (Issue #1318).
  if (vorgerechnet !== null && !gesetzt.neu_gelesen) {
    stand = vorgerechnet.stand;
  } else if (dokumentart === 'mietvertrag' || eigeneAbrechnung === null) {
    const danach = await rueckfragenZu(angemeldet, kopfId);
    stand = danach.ok ? danach.stand : null;
  }
  return {
    ok: true, beleg_id: kopfId, schluessel, art, feld, antwort: neu, rueckfragen: stand, eigene_abrechnung: eigeneAbrechnung,
    fassung,
  };
}

/**
 * Was eine Antwort an einem Kostendokument vor dem Speichern tut, oder null,
 * wenn nichts. ADR 0522 und ADR 0523.
 *
 * - `so_uebernehmen` auf die fehlende Seite klickt die Luecke weg, die der
 *   Server gerade sieht (ADR 0446, Punkt 13).
 * - Die Vertragsfrage geht an die Mietverhaeltnisse, wie ueber
 *   `POST /api/belege/[id]/vertragsfrage` (ADR 0495, Punkt 4), mit der
 *   Position, wie sie vor dieser Antwort stand. Ob die Frage gestellt ist,
 *   rechnet `beantworteVertragsfrage` selbst nach.
 */
async function vorDemSpeichern(
  angemeldet: Angemeldet,
  kopfId: string,
  frage: Rueckfrage | null,
  neu: Rueckfrageantwort,
  entwurf: Belegentwurf | null,
): Promise<{ ok: true } | Fehler | null> {
  if (frage === null) return null;
  if (frage.art === 'rueckfrage_seiten' && neu.antwort === 'so_uebernehmen') {
    const seiten = await fehlendeSeiteZu(angemeldet, kopfId);
    if (!seiten.ok) return seiten;
    const luecke = seiten.hinweis?.schluessel ?? null;
    if (luecke === null || `rueckfrage_seiten|${luecke.replace(/\|/g, '/')}` !== frage.schluessel) {
      return absage('zustand_unmoeglich', 'frage_erledigt', {});
    }
    const weg = await klickeFehlendeSeiteWeg(angemeldet, kopfId, { schluessel: luecke });
    return weg.ok ? { ok: true } : weg;
  }
  if (frage.art === 'rueckfrage_vertrag') {
    const n = frage.positionen?.[0];
    const p = n === undefined ? undefined : entwurf?.positionen[n - 1];
    if (p === undefined || p.kostenart_code === null) return absage('zustand_unmoeglich', 'frage_erledigt', {});
    const umlegen = neu.antwort === 'umlegen';
    const antwort = await beantworteVertragsfrage(angemeldet, kopfId, {
      position: {
        kostenart_code: p.kostenart_code, umlageschluessel: p.umlageschluessel, einheit_id: p.einheit_id,
        leistungszeitraum_von: p.leistungszeitraum_von, leistungszeitraum_bis: p.leistungszeitraum_bis,
        klaerung_antwort: p.klaerung_antwort ?? null,
      },
      umlegen,
      objekt_id: entwurf?.objekt_id ?? null,
    });
    if (!antwort.ok) return antwort;
    for (const mv of antwort.mietverhaeltnis_ids) {
      await vermerke(angemeldet, 'mietverhaeltnis.umlage_beantwortet', { art: 'mietverhaeltnis', id: mv }, {
        antworten: [{ kostenart_code: antwort.kostenart_code, umlegen }], beleg_id: kopfId, nach_rueckfrage: true,
      });
    }
    return { ok: true };
  }
  return null;
}

/**
 * Der Stand eines Kostendokuments nach einer Antwort, und die Uebernahme ohne
 * Karte, wenn nichts mehr offen ist (ADR 0522, Punkt 7). Lehnt die Uebernahme
 * ab, ist der Stand die Maske mit ihrem Grund, wie bei der eigenen Abrechnung
 * (ADR 0297, gesetzt beim Bau). Ein Fehler hier kippt die Antwort nicht.
 */
async function nachDerAntwort(
  angemeldet: Angemeldet,
  kopfId: string,
): Promise<{ stand: Rueckfragestand | null; uebernommen: RechnungUebernommen | null }> {
  const danach = await rechnungsrueckfragen(angemeldet, kopfId);
  if (!danach.ok) return { stand: null, uebernommen: null };
  if (danach.stand?.weg !== 'ohne_pruefseite') return { stand: danach.stand, uebernommen: null };
  const ergebnis = await uebernimmRechnungOhneKarte(angemeldet, kopfId);
  if (ergebnis.ok) {
    if (!ergebnis.schon_uebernommen) {
      await vermerke(angemeldet, 'beleg.uebernommen', { art: 'beleg', id: kopfId }, {
        positionen: ergebnis.positionen, angesehen: false, ...nachRueckfrage(ergebnis),
      });
    }
    return { stand: null, uebernommen: ergebnis };
  }
  return {
    stand: {
      weg: 'pruefseite', rueckfragen: [], offen: 0, felder: [], sperrend: [], gruende: [ergebnis.meldung],
      sprungziele: [], offene_punkte: [],
    },
    uebernommen: null,
  };
}

/** Legt den Vertrag als frueheren der Einheit ab; das Haus kommt von der Einheit. #913, #1150. */
async function legeAlsFrueherAb(
  angemeldet: Angemeldet,
  kopfId: string,
  einheitId: string | null,
  beginn: string | null,
): ReturnType<typeof legeAlsFruehererVertragAb> {
  const einheit = einheitId === null ? null
    : await angemeldet.client.from('einheit').select('objekt_id').eq('id', einheitId).maybeSingle();
  if (einheit?.error) return fehler('serverfehler', `Einheit lesen: ${einheit.error.message}`);
  const objektId = (einheit?.data as { objekt_id?: string } | null)?.objekt_id ?? null;
  return legeAlsFruehererVertragAb(angemeldet, kopfId, { objekt_id: objektId, einheit_id: einheitId, beginn });
}

/** Die Arten, deren Antwort sich an ihrem Schluessel pruefen laesst und auf die nichts als das Speichern folgt. */
const SCHNELL: ReadonlySet<string> = new Set(['rueckfrage_wert', 'rueckfrage_doppel', 'rueckfrage_erhoehung', 'rueckfrage_weg']);

/**
 * Ob eine Antwort ohne den Vorschlag gespeichert werden darf, und wenn ja, ob
 * sie zu ihrer Frage passt (ADR 0419). Rein.
 *
 * Null: diese Frage braucht den Vorschlag (das Objekt und die Wohnung aus
 * einer Auswahl, der fruehere Vertrag). Sonst geprueft am Schluessel, wie
 * `antwortmangel` es an der Frage tut: Ja und Nein ohne Angabe; „stimmt“ nur,
 * wenn ein Wert gelesen ist; `keines` nur beim Ende und bei einer weiteren
 * Person (ADR 0345); `anders` mit einem Wert in der Form des Felds.
 *
 * Ob der Server die Frage gerade stellt, prueft das nicht. Eine Antwort auf
 * eine Frage, die nicht (mehr) gestellt ist, gilt nicht: jede Frage nimmt eine
 * gespeicherte Antwort nur, wenn sie zu ihr passt (`gueltigeAntwort` in
 * lib/rueckfragen.ts).
 */
export function schnellePruefung(
  schluessel: string,
  antwort: string,
  roh: string | null,
): { ok: true; neu: Rueckfrageantwort; feld: string } | Fehler | null {
  const art = rueckfrageartAus(schluessel);
  if (art === null || !SCHNELL.has(art)) return null;
  // Bei einer Wertfrage das Feld aus dem Schluessel, wenn es eines ist, nach
  // dem gefragt wird: die Pflichtfelder, das Ende (ADR 0345) und die weiteren
  // Personen (Issue #752). Ein anderes geht den Weg ueber den Vorschlag.
  const roherName = schluessel.split('|')[1] ?? '';
  const weiterePerson = /^mieter\.\d+$/.test(roherName);
  const feld = art !== 'rueckfrage_wert' ? feldAusSchluessel(schluessel) : roherName;
  if (art === 'rueckfrage_wert' && !Object.hasOwn(FELDFRAGEN, feld) && feld !== 'ende' && !istPersonenfeld(feld) && !weiterePerson) {
    return null;
  }
  const passt = (mangel: string | null, wert: string | null) => (mangel === null
    ? { ok: true as const, neu: { antwort, wert, am: new Date().toISOString() }, feld }
    : fehler('rumpf_ungueltig', mangel, wert === null ? 'antwort' : 'wert'));
  if (art !== 'rueckfrage_wert') {
    if (antwort !== 'ja' && antwort !== 'nein') return passt('Diese Antwort passt nicht zu dieser Frage.', null);
    return passt(roh === null ? null : 'Zu dieser Frage gehört nur Ja oder Nein.', roh);
  }
  const gelesen = schluessel.split('|').slice(2).join('|');
  const erlaubt = ['anders', ...(gelesen !== '' ? ['stimmt'] : []), ...(feld === 'ende' || weiterePerson ? ['keines'] : [])];
  if (!erlaubt.includes(antwort)) return passt('Diese Antwort passt nicht zu dieser Frage.', null);
  if (antwort === 'stimmt') return passt(roh === null ? null : 'Zu „stimmt“ gehört keine Angabe.', roh);
  if (antwort === 'keines') return passt(roh === null ? null : 'Zu dieser Antwort gehört keine Angabe.', roh);
  const form = feld === 'ende' ? 'datum' : FELDFRAGEN[feld]?.form ?? 'text';
  const wert = roh === null ? null : roh.trim();
  if (wert === null || !feldwertGueltig(feld, form, wert)) {
    // Dieselben Saetze wie `antwortmangel`.
    return passt(form === 'datum' ? 'Tragen Sie ein Datum ein, etwa 01.03.2024.'
      : form === 'cent' ? 'Tragen Sie einen Betrag in Euro ein, etwa 1.240,00.'
        : `Der Wert darf nicht leer und höchstens ${FELDFRAGEN[feld]?.hoechstens ?? 200} Zeichen lang sein.`, wert);
  }
  return passt(null, wert);
}

/**
 * Ob die Antwort zu der Frage passt, die der Server gerade stellt. Rein.
 *
 * Eine Antwort gilt nur, wenn die Frage mit genau diesem Schluessel im Stand
 * steht und die Antwort zu ihr passt (`antwortmangel`). Ein Text ohne Raender,
 * wie ihn die Pruefseite auch nimmt.
 */
export function antwortGegenStand(
  stand: Rueckfragestand | null,
  schluessel: string,
  antwort: string,
  roh: string | null,
): { ok: true; neu: Rueckfrageantwort; feld: string } | Fehler {
  const frage = stand?.weg === 'pruefseite' ? undefined : stand?.rueckfragen.find((f) => f.schluessel === schluessel);
  if (!frage) {
    return absage('zustand_unmoeglich', 'frage_erledigt', {});
  }
  const wert = roh !== null && frage.form !== null ? roh.trim() : roh;
  const mangel = antwortmangel(frage, antwort, wert);
  if (mangel !== null) return fehler('rumpf_ungueltig', mangel, wert === null ? 'antwort' : 'wert');
  return { ok: true, neu: { antwort, wert, am: new Date().toISOString() }, feld: frage.feld };
}

/**
 * Die Spalte nach einer Antwort oder ihrem Zuruecknehmen (`neu` null). Rein.
 *
 * Aendert sich die Antwort zum Objekt, oder wird sie zurueckgenommen, faellt
 * die Folgefrage zur Eigentuemergemeinschaft mit: sonst gaelte eine alte
 * Antwort wieder, sobald erneut "neu anlegen" gewaehlt ist (Durchsicht 1).
 * Dieselbe Antwort noch einmal laesst sie stehen (Durchsicht 2).
 */
export function antwortenNach(
  antworten: Hinweisantworten,
  schluessel: string,
  neu: Rueckfrageantwort | null,
): Hinweisantworten {
  const aus: Hinweisantworten = { ...antworten };
  const bisher = aus[schluessel];
  const gleich = neu !== null && bisher !== undefined && bisher.antwort === neu.antwort
    && (bisher.wert ?? null) === neu.wert;
  if (rueckfrageartAus(schluessel) === 'rueckfrage_haus' && !gleich) {
    delete aus[`rueckfrage_weg|${schluessel.slice('rueckfrage_haus|'.length)}`];
  }
  if (neu === null) {
    delete aus[schluessel];
  } else {
    const eintrag: Hinweisantwort = neu.wert === null
      ? { antwort: neu.antwort, am: neu.am } : { antwort: neu.antwort, am: neu.am, wert: neu.wert };
    aus[schluessel] = eintrag;
  }
  return aus;
}

/**
 * Das Feld einer Rueckfrage aus ihrem Schluessel, ohne den gelesenen Wert.
 * Rein. Fuer das Protokoll: der Schluessel selbst traegt den gelesenen Namen
 * oder die Anschrift und gehoert nicht hinein (Durchsicht 1, 2026-10-06).
 */
export function feldAusSchluessel(schluessel: string): string {
  const art = rueckfrageartAus(schluessel);
  if (art === 'rueckfrage_haus') return 'objekt';
  if (art === 'rueckfrage_weg') return 'ist_weg';
  // Issue #752: das Schreiben und das andere Dokument stehen im Schluessel,
  // ins Protokoll geht nur die Liste, an der die Frage haengt.
  if (art === 'rueckfrage_erhoehung') return 'mietanpassungen';
  if (art === 'rueckfrage_doppel') return 'dieselbe_datei';
  // ADR 0351: Lage und Wohnung stehen im Schluessel, ins Protokoll geht nur, woran die Frage haengt.
  if (art === 'rueckfrage_wohnung' || art === 'rueckfrage_frueher') return 'einheit';
  // ADR 0522, ADR 0523: woran die Frage am Kostendokument haengt, ohne Code und Bezug.
  if (art === 'rueckfrage_kostenart') return 'kostenart';
  if (art === 'rueckfrage_umlegbar') return 'umlegbarkeit';
  if (art === 'rueckfrage_vertrag') return 'vertragsfrage';
  if (art === 'rueckfrage_seiten') return 'seiten';
  if (art === 'rueckfrage_doppelverdacht') return 'doppelverdacht';
  // Beim Zuruecknehmen kommt der Schluessel ungeprueft vom Browser: nur ein
  // Feld, nach dem gefragt werden kann, geht ins Protokoll (Durchsicht 2).
  const feld = schluessel.split('|')[1] ?? '';
  return Object.hasOwn(FELDFRAGEN, feld) || Object.hasOwn(FELDFRAGEN_RECHNUNG, feld) || istPersonenfeld(feld) || /^position\.\d+\.(betrag|zeitraum)$/.test(feld)
    ? feld : 'unbekannt';
}

/**
 * Die Dokumente, die auf eine Antwort warten: gelesene, nicht uebernommene
 * Mietvertraege und eigene Abrechnungen, deren Stand `fragen` ist.
 * ADR 0297, Entscheidung 3: sie stehen in der Liste wie ein offener Punkt.
 *
 * Nur Koepfe, und kein frueherer Vertrag (ADR 0213): der wird nie
 * uebernommen. Die juengsten zwanzig, der Reihe nach, damit nicht jeder
 * Aufruf mit dem Bestand waechst.
 */
export async function ladeOffeneRueckfragen(angemeldet: Angemeldet): Promise<OffeneRueckfragen | Fehler> {
  const koepfe = await angemeldet.client.from('beleg').select('id, geltende_art')
    .is('teil_von', null).in('geltende_art', ['mietvertrag', 'eigene_abrechnung'])
    .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null).eq('frueherer_vertrag', false)
    .order('erstellt_am', { ascending: false });
  if (koepfe.error) return fehler('serverfehler', `Dokumente lesen: ${koepfe.error.message}`);
  // Ein Vertrag eines anderen Vermieters steht im Archiv und fragt nichts
  // (ADR 0389, Punkt 9). Er faellt vor der Grenze von zwanzig heraus, damit er
  // keinem offenen Dokument den Platz nimmt.
  const alle = koepfe.data as { id: string; geltende_art: Dokumentart }[];
  const fremd = await fremdeKoepfe(angemeldet, alle.filter((k) => k.geltende_art === 'mietvertrag').map((k) => k.id));
  if (!(fremd instanceof Set)) return fremd;

  const dokumente: OffeneRueckfragen['dokumente'] = [];
  for (const k of alle.filter((k) => !fremd.has(k.id)).slice(0, 20)) {
    const r = await rueckfragenZu(angemeldet, k.id);
    // Ein Dokument, das sich gerade nicht beurteilen laesst, fehlt in der
    // Liste; die Liste ist eine Hilfe und kein Grund zu scheitern.
    if (!r.ok) {
      console.error(`Offene Rückfragen, Dokument ${k.id}: ${r.meldung}`);
      continue;
    }
    // Nur Vertrag und Abrechnung: ein Kostendokument fragt in „Rechnungen
    // pruefen“ und nicht in dieser Liste (ADR 0522, Punkt 9).
    if (r.stand !== null && r.stand.weg === 'fragen' && r.art !== 'kostendokument') {
      dokumente.push({ beleg_id: r.beleg_id, art: r.art, stand: r.stand });
    }
  }
  return { ok: true, dokumente };
}
