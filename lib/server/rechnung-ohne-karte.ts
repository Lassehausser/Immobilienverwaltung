// Eine durchweg klar gelesene Rechnung ohne Karte uebernehmen. ADR 0315,
// Punkt 2 und Folgen vom 2026-10-07; ADR 0306, "Was der Server dafuer
// liefert".
//
// **Zwei Wege, eine Pruefung.** Direkt nach dem Lesen versucht es der Server
// selbst (`rechnungenNachDemLesen`, Lasse am 2026-10-07: "Ja, sollte direkt
// nach dem Lesen uebernommen werden."), wie die eigene Abrechnung nach ADR
// 0279. Und die Oberflaeche kann es anfragen, wenn sie eine durchweg klare
// Rechnung zeigt, die noch nicht uebernommen ist -- etwa weil sie vor dieser
// Entscheidung gelesen oder erst danach einem Objekt zugeordnet wurde. In
// beiden Faellen glaubt der Server niemandem, sondern stellt selbst fest, ob die Rechnung durchweg klar
// ist -- an der gespeicherten Lesung, mit derselben Regel und denselben
// Fundstellen, die die Oberflaeche zeigt (`liesBelegentwurf`,
// `unklaresDerRechnung`). Sonst lehnt er ab, und die Rechnung bleibt zu
// pruefen.
//
// Uebernommen wird ungeprueft (ADR 0206): die Kostenzeilen entstehen und
// zaehlen in der Abrechnung, `vom_nutzer_geprueft` bleibt falsch, und
// geprueft wird mit der Freigabe der Abrechnung (`vermerkeMitFreigabe`).
//
// Nicht ohne Menschen, auch wenn jede Angabe klar ist (ADR 0315, Punkt 2):
// dieselbe Datei liegt schon als anderes Dokument im Konto, eine andere
// Rechnung desselben Objekts sieht aus wie diese, oder am Beleg liegt ein
// gespeicherter Entwurf. Ein Doppel ohne Blick ginge still zweimal in die
// Abrechnung.

import { objektNachDemLesen } from './vorbelegtes-objekt.ts';
import { bestaetigeBeleg, sucheDoppel } from './bestaetigen.ts';
import { liesBelegentwurf } from './belegentwurf.ts';
import { dateilageZu } from './dieselbe-datei.ts';
import { laufendesJahrJetzt } from './belegzahlung.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { stationsstand } from './station.ts';
import { ZUSAMMENGEFUEGT } from '../beleg/zusammenfuegen.ts';
import { stapelstandOhneStation, type Stapelstand } from './zusammenfuegen.ts';
import { vermerke } from './protokoll.ts';
import { fehlendeSeiteZu } from './fehlende-seiten.ts';
import { rechnungsrueckfragen, traegtRueckfrageantwort } from './rechnungsrueckfragen.ts';
import { liesAntworten } from '../beleg/hinweisantworten.ts';
import type {
  Belegentwurf, BestaetigungEingang, Fehler, MaengelGefunden, NichtKlarGelesen, RechnungUebernommen,
} from '../vertrag.ts';

export type Rechnungsuebernahme = RechnungUebernommen | NichtKlarGelesen | MaengelGefunden | Fehler;

/**
 * Was der Vermerk `beleg.uebernommen` dazu traegt, wenn die Uebernahme die
 * Antworten auf Rueckfragen genommen hat (ADR 0522, Folgen): auf jedem Weg
 * derselbe Eintrag. Rein.
 */
export function nachRueckfrage(e: RechnungUebernommen): { nach_rueckfrage?: true } {
  return e.nach_rueckfrage === true ? { nach_rueckfrage: true } : {};
}

/** Die Absage, wenn die Rechnung nicht ohne Menschen uebernommen werden darf. */
function nichtKlar(unklar: string[]): NichtKlarGelesen {
  return {
    ...absage('nicht_klar_gelesen', 'nicht_klar_gelesen', { gegenstand: 'rechnung' }),
    code: 'nicht_klar_gelesen',
    unklar,
  };
}

/**
 * Die Vorbelegung in der Form einer Bestaetigung. Rein. Null, wenn ein
 * Pflichtwert fehlt; das kommt bei leerem `unklar` nicht vor, weil dann
 * Betrag, Kostenart und Zeitraum jeder Position klar dastehen, und wird
 * trotzdem nicht still ergaenzt.
 */
export function eingangAusVorbelegung(e: Belegentwurf): BestaetigungEingang | null {
  if (e.bruttobetrag_cent === null) return null;
  const positionen: BestaetigungEingang['positionen'] = [];
  for (const p of e.positionen) {
    if (p.kostenart_code === null || p.betrag_cent === null
      || p.leistungszeitraum_von === null || p.leistungszeitraum_bis === null) return null;
    const je = p.betraege_je_einheit.filter((b) => b.betrag_cent !== null);
    if (je.length !== p.betraege_je_einheit.length) return null;
    positionen.push({
      kostenart_code: p.kostenart_code,
      betrag_cent: p.betrag_cent,
      leistungszeitraum_von: p.leistungszeitraum_von,
      leistungszeitraum_bis: p.leistungszeitraum_bis,
      umlageschluessel: p.umlageschluessel,
      einheit_id: p.einheit_id,
      betraege_je_einheit: je.map((b) => ({
        einheit_id: b.einheit_id, betrag_cent: b.betrag_cent!,
        nutzung_von: b.nutzung_von ?? null, nutzung_bis: b.nutzung_bis ?? null,
      })),
      // Die Lohnkosten vom Blatt (ADR 0379), nur wenn es welche nennt.
      ...(p.lohnkosten_cent != null ? { lohnkosten_cent: p.lohnkosten_cent } : {}),
    });
  }
  return {
    lieferant: e.lieferant,
    rechnungsnummer: e.rechnungsnummer,
    rechnungsdatum: e.rechnungsdatum,
    zahlungsdatum: e.zahlungsdatum,
    // Nur, wenn der Entwurf ihn traegt; sonst bleibt der gespeicherte (ADR 0355).
    ...(e.bezahlt_im_monat !== undefined ? { bezahlt_im_monat: e.bezahlt_im_monat } : {}),
    bezahlt_im_jahr: e.bezahlt_im_jahr,
    bruttobetrag_cent: e.bruttobetrag_cent,
    nettobetrag_cent: e.nettobetrag_cent,
    positionen,
  };
}

/** Wie viele Kostenzeilen der Beleg hat; fuer die Antwort "schon uebernommen". */
async function zeilenzahl(angemeldet: Angemeldet, belegId: string): Promise<number> {
  const zeilen = await angemeldet.client.from('kostenposition').select('id').eq('beleg_id', belegId);
  return zeilen.error ? 0 : (zeilen.data ?? []).length;
}

/**
 * Die Uebernahme einer Rechnung ohne Karte. Die Handlung hinter `POST
 * /api/belege/[id]/rechnung-uebernahme`. ADR 0315, Punkt 2.
 *
 * Eine zweite Anfrage fuer dieselbe Rechnung uebernimmt nicht noch einmal und
 * antwortet mit `schon_uebernommen`; eine schon gepruefte bekommt
 * `bereits_bestaetigt`.
 */
export async function uebernimmRechnungOhneKarte(
  angemeldet: Angemeldet,
  belegId: string,
  /** Fuer die Spanne des Zahlungsjahrs (ADR 0253); nur Tests geben es vor. */
  laufendesJahr: number = laufendesJahrJetzt(),
  /**
   * Der Stand des Stapels ohne Station, wenn der Aufrufer ihn schon kennt
   * (`rechnungenNachDemLesen` fuer viele Rechnungen auf einmal). Sonst wird er
   * hier geholt.
   */
  stapel: Stapelstand | null = null,
): Promise<Rechnungsuebernahme> {
  const { client } = angemeldet;
  const beleg = await client.from('beleg')
    .select('id, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, teil_von, geltende_art, erklaerte_art, anschluss_grund, hinweis_antworten')
    .eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg nachschlagen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (beleg.data.vom_nutzer_geprueft) {
    return absage('bereits_bestaetigt', 'schon_geprueft', { gegenstand: 'rechnung' });
  }
  if ((beleg.data.automatisch_uebernommen_am ?? null) !== null) {
    return { ok: true, beleg_id: belegId, positionen: await zeilenzahl(angemeldet, belegId), schon_uebernommen: true };
  }

  // Ein Dokument ohne Station erst, wenn es zusammengefuegt ist (ADR 0362,
  // Punkt 6): sonst wuerde eine erste Seite uebernommen, bevor ihre zweite
  // angehaengt ist, und das Zusammenfuegen liesse sie danach aus.
  // Ebenso, solange an ihm noch nachzulesen ist: sonst gaelten die Betraege
  // der ersten Seite (Durchsicht vom 2026-10-14, Befund 3).
  if ((beleg.data as { erklaerte_art?: string | null }).erklaerte_art == null) {
    if ((beleg.data as { anschluss_grund?: string | null }).anschluss_grund !== ZUSAMMENGEFUEGT) {
      return nichtKlar(['noch_nicht_zusammengefuegt']);
    }
    const stand = stapel ?? await stapelstandOhneStation(client);
    if (stand === null || stand.nachzulesen.includes(belegId)) return nichtKlar(['noch_nicht_nachgelesen']);
  }

  // Nach gezielten Rueckfragen (ADR 0522, Issue #1742): steht am Kopf eine
  // Antwort, und ist danach nichts mehr offen, gilt die Vorbelegung mit den
  // Antworten. Dieselbe Datei, Doppelverdacht und fehlende Seite sind dann
  // selbst beantwortet; die Maengel prueft das Bestaetigen wie immer. Ohne
  // Antwort am Kopf bleibt alles darunter, wie es war: dann kann nichts
  // beantwortet sein, und die Rechnung fuer viele Dokumente nach dem Lesen
  // bleibt so billig wie bisher.
  const antworten = liesAntworten((beleg.data as { hinweis_antworten?: unknown }).hinweis_antworten);
  if (traegtRueckfrageantwort(antworten)) {
    const nach = await rechnungsrueckfragen(angemeldet, belegId, { stapel });
    if (!nach.ok) return nach;
    if (nach.stand?.weg === 'ohne_pruefseite' && nach.eingang !== null) {
      const ergebnis = await bestaetigeOhneBlick(angemeldet, belegId, nach.eingang, laufendesJahr);
      // Der Vermerk sagt auf jedem Weg, dass die Antworten galten (ADR 0522, Folgen).
      return ergebnis.ok && !ergebnis.schon_uebernommen ? { ...ergebnis, nach_rueckfrage: true } : ergebnis;
    }
  }

  // Fehlt eine Seite, nie ohne Blick, gleich in welcher Station (ADR 0478,
  // Issue #1608; Lasse: „fehlende Seiten immer in die Pruefung“). Bis zum
  // 2026-11-09 hielt nur das Zusammenfuegen ohne Station auf, und ein Bescheid
  // „Seite 1 von 8“ aus „Objekt anlegen“ waere ohne Blick uebernommen worden.
  // Eine weggeklickte Luecke hat der Vermieter gesehen; sie haelt nicht auf.
  // Ebenso nicht die fehlenden letzten Seiten eines Bescheids, dessen Summe
  // mit den vorhandenen aufgeht (ADR 0513, #1746): dann ist `hinweis` null,
  // und am Dokument steht nur der leise Satz `entbehrlich`.
  const seiten = await fehlendeSeiteZu(angemeldet, belegId);
  if (!seiten.ok) return seiten;
  if (seiten.hinweis !== null) return nichtKlar(['seiten_fehlen']);

  // Dieselbe Auskunft, die die Rechnungsmaske bekommt: ohne gespeicherten
  // Entwurf die Vorbelegung aus der Lesung, mit `unklar`. Ein angehaengtes
  // Blatt, ein gepruefter oder kein Kostenbeleg haben keine.
  const stand = await liesBelegentwurf(angemeldet, belegId);
  if (!stand.ok) return stand;
  if (stand.entwurf !== null || stand.unlesbar !== null) return nichtKlar(['entwurf_gespeichert']);
  const vorbelegung = stand.vorbelegung;
  if (vorbelegung === null || vorbelegung.unklar === null || vorbelegung.unklar === undefined) {
    return nichtKlar(['keine_vorbelegung']);
  }
  if (vorbelegung.unklar.length > 0) return nichtKlar(vorbelegung.unklar);
  const objektId = vorbelegung.entwurf.objekt_id ?? beleg.data.objekt_id;
  const eingang = eingangAusVorbelegung(vorbelegung.entwurf);
  if (eingang === null || objektId === null) return nichtKlar(['keine_vorbelegung']);

  // Was nur ein Mensch entscheiden kann (ADR 0365, Punkt 4). Bei derselben
  // Datei darf das zuerst hochgeladene Exemplar zaehlen, solange kein anderes
  // zaehlt; jedes spaetere nicht.
  const doppel: string[] = [];
  const lage = await dateilageZu(client, belegId);
  if (lage.sperrt) doppel.push('dieselbe_datei');
  // Derselbe Bestand und dieselbe Regel wie beim Bestaetigen und in der Liste,
  // mit der geltenden Art (ADR 0314: an einem Bescheid zaehlt keine Nummer).
  // Ein vermutetes Duplikat sperrt immer. Ein Dokument mit derselben Datei ist
  // keines: es ist schon der Hinweis oben, und sonst sperrte es auch das
  // erste Exemplar (ADR 0365). Das laesst `sucheDoppel` aus.
  const art = (beleg.data.geltende_art as string | null) ?? null;
  const verdacht = await sucheDoppel(angemeldet, belegId, objektId, eingang, art, lage.gleicheKoepfe);
  if (verdacht.length > 0) doppel.push('doppelverdacht');
  if (doppel.length > 0) return nichtKlar(doppel);

  return bestaetigeOhneBlick(angemeldet, belegId, eingang, laufendesJahr);
}

/** Bestaetigen ohne Blick, und was eine gleichzeitige Anfrage daraus macht. */
async function bestaetigeOhneBlick(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: BestaetigungEingang,
  laufendesJahr: number,
): Promise<Rechnungsuebernahme> {
  const { client } = angemeldet;
  const ergebnis = await bestaetigeBeleg(angemeldet, belegId, eingang, laufendesJahr, 'ohne_blick');
  if (!ergebnis.ok) {
    // Eine gleichzeitige Anfrage war schneller: dann ist sie uebernommen.
    if (ergebnis.code === 'bereits_bestaetigt') {
      const jetzt = await client.from('beleg').select('vom_nutzer_geprueft, automatisch_uebernommen_am')
        .eq('id', belegId).maybeSingle();
      if (!jetzt.error && jetzt.data && !jetzt.data.vom_nutzer_geprueft
        && (jetzt.data.automatisch_uebernommen_am ?? null) !== null) {
        return { ok: true, beleg_id: belegId, positionen: await zeilenzahl(angemeldet, belegId), schon_uebernommen: true };
      }
    }
    return ergebnis;
  }
  if (!('positionen' in ergebnis)) return fehler('serverfehler', 'Die Übernahme hat keine Antwort.');
  return { ok: true, beleg_id: belegId, positionen: ergebnis.positionen, schon_uebernommen: false };
}

// --- Nach dem Lesen ----------------------------------------------------------

/**
 * Wie viele offene Rechnungen einer Station nach ihrem letzten Blatt
 * hoechstens versucht werden, die juengsten zuerst. Was darueber liegt,
 * uebernimmt die Anfrage der Oberflaeche oder das naechste Lesen.
 */
const JE_STATION_HOECHSTENS = 50;

/** Diese Arten tragen nie eine Rechnung; ihre Wege stehen anderswo. */
const KEINE_RECHNUNG = ['eigene_abrechnung', 'mietvertrag'];

/**
 * Nach dem Lesen: jede durchweg klare Rechnung ohne Karte uebernehmen (ADR
 * 0315, Folgen vom 2026-10-07). Fuer jeden Weg, der liest: das Lesen auf
 * Anstoss, die Wiederholungen danach, den Schluss einer Station, das neue
 * Lesen nach der Bestaetigung der Art. Gibt die Kennungen zurueck, die dieser
 * Aufruf uebernommen hat.
 *
 * - **Ohne Station** ebenso erst, wenn der Stapel ohne Station gelesen und
 *   zusammengefuegt ist (ADR 0362, Punkt 6), dann jede offene Rechnung ohne
 *   Station. Bis zum 2026-10-14 nur das gelesene Dokument selbst, gleich nach
 *   seinem Lesen.
 * - **In einer Station** erst, wenn sie fertig ist: alles gelesen,
 *   zusammengefuegt, nichts mehr nachzulesen (`stationsstand`, dieselbe Regel
 *   wie bei der eigenen Abrechnung). Dann jede offene Rechnung der Station:
 *   eine mehrseitige Rechnung ist erst nach dem Zusammenfuegen ganz, und wer
 *   nach dem ersten Blatt uebernimmt, uebernimmt eine halbe.
 *
 * Dieselbe Pruefung wie auf Anfrage (`uebernimmRechnungOhneKarte`). Was sie
 * ablehnt, bleibt still zu pruefen: eine Absage ist hier der Normalfall und
 * kein Fehler. **Wirft nie und kippt das Lesen nicht**; ein Fehler geht auf
 * die Serverkonsole. Jede Uebernahme steht im Protokoll als
 * `beleg.uebernommen` mit `angesehen` falsch.
 */
export async function rechnungenNachDemLesen(
  angemeldet: Angemeldet,
  belegId: string,
  /** Ohne Station: nur diese Koepfe, statt aller offenen (der Schluss des Stapels nennt sie). */
  nur: readonly string[] | null = null,
): Promise<string[]> {
  const uebernommen: string[] = [];
  try {
    const { client } = angemeldet;
    const zeile = await client.from('beleg').select('id, teil_von, erklaerte_art').eq('id', belegId).maybeSingle();
    if (zeile.error || !zeile.data) return uebernommen;
    const blatt = zeile.data as { id: string; teil_von: string | null; erklaerte_art: string | null };
    const kopfId = blatt.teil_von ?? blatt.id;
    const stufe = blatt.erklaerte_art ?? null;

    const station = await stationsstand(angemeldet, stufe, belegId);
    if (station === null || station.offen) return uebernommen;

    let kandidaten = [kopfId];
    {
      // Nur gelesene Rechnungen kommen ohne Karte in Frage; eine ohne Datei
      // (ADR 0383) hat keine Lesung.
      const basis = client.from('beleg').select('id, geltende_art').is('teil_von', null).not('datei_pfad', 'is', null)
        .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null)
        .order('erstellt_am', { ascending: false }).limit(JE_STATION_HOECHSTENS);
      const offen = await (stufe === null ? basis.is('erklaerte_art', null) : basis.eq('erklaerte_art', stufe));
      if (offen.error) {
        console.error(`Nach dem Lesen, offene Rechnungen: ${offen.error.message}`);
      } else {
        const weitere = (offen.data as { id: string; geltende_art: string | null }[])
          .filter((b) => !KEINE_RECHNUNG.includes(b.geltende_art ?? '')).map((b) => b.id);
        kandidaten = [...new Set([kopfId, ...weitere])];
      }
    }
    if (nur !== null) kandidaten = kandidaten.filter((k) => nur.includes(k));

    // Ohne Station einmal der Stand des Stapels fuer alle Kandidaten.
    const stapel = stufe === null ? await stapelstandOhneStation(client) : null;
    if (stufe === null && stapel === null) return uebernommen;

    for (const id of kandidaten) {
      const kopf = await client.from('beleg')
        .select('geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am, teil_von')
        .eq('id', id).maybeSingle();
      const k = kopf.data as {
        geltende_art: string | null; vom_nutzer_geprueft: boolean;
        automatisch_uebernommen_am: string | null; teil_von: string | null;
      } | null;
      if (kopf.error || k === null || k.vom_nutzer_geprueft || (k.automatisch_uebernommen_am ?? null) !== null
        || (k.teil_von ?? null) !== null || KEINE_RECHNUNG.includes(k.geltende_art ?? '')) continue;
      // Zuerst das Objekt (ADR 0352): nennt eine mit Objekt hochgeladene
      // Rechnung ausdruecklich ein anderes, wird sie dort zugeordnet, bevor
      // sie ohne Karte uebernommen wird -- sonst stuenden ihre Kostenzeilen
      // im falschen Haus.
      await objektNachDemLesen(angemeldet, id);
      const ergebnis = await uebernimmRechnungOhneKarte(angemeldet, id, laufendesJahrJetzt(), stapel);
      if (!ergebnis.ok) {
        if (ergebnis.code === 'serverfehler') console.error(`Nach dem Lesen, Rechnung ${id}: ${ergebnis.meldung}`);
        continue;
      }
      if (ergebnis.schon_uebernommen) continue;
      uebernommen.push(id);
      await vermerke(angemeldet, 'beleg.uebernommen', { art: 'beleg', id }, {
        positionen: ergebnis.positionen, angesehen: false, nach_dem_lesen: true, ...nachRueckfrage(ergebnis),
      });
    }
  } catch (ausnahme) {
    console.error(`Nach dem Lesen, Rechnung ${belegId}:`, ausnahme);
  }
  return uebernommen;
}

/**
 * Nach einer eigenen Abrechnung: die wartenden Rechnungen derselben Haeuser
 * noch einmal durch die Uebernahme ohne Klick (ADR 0525, Punkt 9). Die
 * Abrechnung kann eine Kostenart klar machen (das Vorjahr); so wirkt auch eine,
 * die nach den Rechnungen kommt.
 *
 * Je Station derselbe Weg wie nach dem Lesen (`rechnungenNachDemLesen`), mit
 * genau diesen Rechnungen: eine Station, die noch liest, uebernimmt nichts.
 * Hoechstens `JE_STATION_HOECHSTENS` je Haus, die juengsten zuerst. **Wirft
 * nie**; gibt die uebernommenen Kennungen zurueck.
 */
export async function rechnungenDerHaeuserNachDerAbrechnung(
  angemeldet: Angemeldet,
  objektIds: readonly (string | null)[],
): Promise<string[]> {
  const haeuser = [...new Set(objektIds.filter((o): o is string => typeof o === 'string' && o !== ''))];
  const uebernommen: string[] = [];
  if (haeuser.length === 0) return uebernommen;
  try {
    for (const haus of haeuser) {
      const offen = await angemeldet.client.from('beleg').select('id, erklaerte_art, geltende_art')
        .eq('objekt_id', haus).is('teil_von', null).not('datei_pfad', 'is', null)
        .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null)
        .order('erstellt_am', { ascending: false }).limit(JE_STATION_HOECHSTENS);
      if (offen.error) {
        console.error(`Nach der Abrechnung, offene Rechnungen: ${offen.error.message}`);
        continue;
      }
      const jeStation = new Map<string, string[]>();
      for (const b of (offen.data ?? []) as { id: string; erklaerte_art: string | null; geltende_art: string | null }[]) {
        if (KEINE_RECHNUNG.includes(b.geltende_art ?? '')) continue;
        const stufe = b.erklaerte_art ?? '';
        jeStation.set(stufe, [...(jeStation.get(stufe) ?? []), b.id]);
      }
      for (const ids of jeStation.values()) uebernommen.push(...await rechnungenNachDemLesen(angemeldet, ids[0], ids));
    }
  } catch (ausnahme) {
    console.error('Nach der Abrechnung, Rechnungen:', ausnahme);
  }
  return uebernommen;
}
