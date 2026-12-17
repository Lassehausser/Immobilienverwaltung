// Gezielte Rueckfragen an einem Kostendokument. ADR 0522 und ADR 0523,
// Issue #1742.
//
// Die Regel steht rein in lib/rueckfragen.ts (`rueckfragenZurRechnung`), an
// derselben Stelle wie fuer Vertrag und Abrechnung. Hier wird geholt, was sie
// braucht: die Vorbelegung wie in der Rechnungsmaske (`liesBelegentwurf`),
// die Antworten am Kopf, die fehlende Seite (`fehlendeSeiteZu`), dieselbe
// Datei, der Doppelverdacht mit den Werten nach den Antworten und die
// Mietverhaeltnisse fuer die Vertragslage.
//
// Uebernommen wird hier nichts. Das tut `uebernimmRechnungOhneKarte`, wenn der
// Stand `ohne_pruefseite` ist, mit der Vorbelegung nach den Antworten.

import { liesAntworten, type Hinweisantworten } from '../beleg/hinweisantworten.ts';
import { ZUSAMMENGEFUEGT } from '../beleg/zusammenfuegen.ts';
import {
  hausklaerungRechnung, rueckfragenZurRechnung, type Doppelkandidat, type Hausklaerung, type Seitenluecke,
} from '../rueckfragen.ts';
import { sucheDoppel } from './bestaetigen.ts';
import { liesBelegentwurf } from './belegentwurf.ts';
import { dateilageZu, ladeObjektnamen } from './dieselbe-datei.ts';
import { fehlendeSeiteZu } from './fehlende-seiten.ts';
import { eingangAusVorbelegung } from './rechnung-ohne-karte.ts';
import { stationsstand } from './station.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { ladeVertragsbestand } from './umlagevereinbarung.ts';
import { stapelstandOhneStation, type Stapelstand } from './zusammenfuegen.ts';
import { brauchtEigeneKlausel } from '../vertragsklausel.ts';
import type { Belegentwurf, BestaetigungEingang, Fehler, Objektwahl, Rueckfragestand } from '../vertrag.ts';

/** Die Arten der Rueckfragen an einem Kostendokument: ihre Antworten sagen, ob es zu rechnen lohnt. */
const ARTEN_DER_RECHNUNG = [
  'rueckfrage_haus', 'rueckfrage_wert', 'rueckfrage_kostenart', 'rueckfrage_umlegbar', 'rueckfrage_vertrag',
  'rueckfrage_seiten', 'rueckfrage_doppel', 'rueckfrage_doppelverdacht',
];

/**
 * Ob am Kopf eine Antwort auf eine Rueckfrage steht. Rein. Ohne eine solche
 * kann ein Dokument, das anhaelt, nach ADR 0522 nicht ohne Karte gehen: jeder
 * Grund ist dann eine offene Frage oder einer fuer die Maske. Das spart die
 * Rechnung beim Lesen vieler Rechnungen (`rechnungenNachDemLesen`).
 */
export function traegtRueckfrageantwort(antworten: Hinweisantworten): boolean {
  return Object.keys(antworten).some((k) => ARTEN_DER_RECHNUNG.includes(k.split('|', 1)[0]));
}

export type Rechnungsrueckfragen = {
  ok: true;
  beleg_id: string;
  /** Null, solange das Dokument nicht fertig gelesen ist, und wenn es uebernommen oder geprueft ist. */
  stand: Rueckfragestand | null;
  /** Die Vorbelegung nach den Antworten, die bis jetzt gelten; null ohne Vorbelegung. */
  entwurf: Belegentwurf | null;
  /**
   * Bei `ohne_pruefseite`: die Bestaetigung aus `entwurf`, mit dem Objekt der
   * Antwort, wenn am Dokument keines steht. Sonst null.
   */
  eingang: BestaetigungEingang | null;
};

/** Was der Aufrufer schon geholt hat, damit es nicht zweimal geschieht. */
export type Vorgeladen = {
  /** Der Stand des Stapels ohne Station (`rechnungenNachDemLesen`). */
  stapel?: Stapelstand | null;
};

/**
 * Wie es um ein gelesenes Kostendokument steht, das noch nicht uebernommen
 * ist: ohne Pruefseite, gezielte Rueckfragen oder die Maske. ADR 0522.
 */
export async function rechnungsrueckfragen(
  angemeldet: Angemeldet,
  kopfId: string,
  vorgeladen: Vorgeladen = {},
): Promise<Rechnungsrueckfragen | Fehler> {
  const { client } = angemeldet;
  const zeile = await client.from('beleg')
    .select('id, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, erklaerte_art, anschluss_grund, geltende_art, hinweis_antworten')
    .eq('id', kopfId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const b = zeile.data as {
    objekt_id: string | null; vom_nutzer_geprueft: boolean; automatisch_uebernommen_am: string | null;
    erklaerte_art: string | null; anschluss_grund: string | null; geltende_art: string | null; hinweis_antworten: unknown;
  };
  const nichts: Rechnungsrueckfragen = { ok: true, beleg_id: kopfId, stand: null, entwurf: null, eingang: null };
  if (b.vom_nutzer_geprueft || (b.automatisch_uebernommen_am ?? null) !== null) return nichts;

  // Gefragt wird erst an der fertigen Fassung (ADR 0297, Punkt 10; ADR 0522, Punkt 10).
  if ((b.erklaerte_art ?? null) === null) {
    if (b.anschluss_grund !== ZUSAMMENGEFUEGT) return nichts;
    const stapel = vorgeladen.stapel ?? await stapelstandOhneStation(client);
    if (stapel === null || stapel.nachzulesen.includes(kopfId)) return nichts;
  } else {
    const station = await stationsstand(angemeldet, b.erklaerte_art, kopfId);
    if (station === null || station.offen) return nichts;
  }

  const antworten = liesAntworten(b.hinweis_antworten);
  const gruende: string[] = [];

  const seiten = await fehlendeSeiteZu(angemeldet, kopfId);
  if (!seiten.ok) return seiten;
  const luecke: Seitenluecke | null = seiten.hinweis;
  if (luecke !== null) gruende.push('seiten_fehlen');

  const basis = await liesBelegentwurf(angemeldet, kopfId);
  if (!basis.ok) return basis;
  let stand = basis;
  const leeresHaus: Hausklaerung = { frage: null, folgefrage: null, objekt: undefined, ist_weg: undefined, nicht_fragbar: null };
  let haus = leeresHaus;
  if (basis.entwurf !== null || basis.unlesbar !== null) {
    gruende.push('entwurf_gespeichert');
  } else if (basis.vorbelegung === null || basis.vorbelegung.unklar === null || basis.vorbelegung.unklar === undefined) {
    gruende.push('keine_vorbelegung');
  } else {
    const unklar = basis.vorbelegung.unklar;
    // Das Objekt zuerst: ist es beantwortet, kommen die uebrigen Punkte aus
    // der Vorbelegung mit diesem Objekt (ADR 0522, Punkt 2).
    if (unklar.includes('objekt') && b.objekt_id === null) {
      const namen = await ladeObjektnamen(client);
      const haeuser: Objektwahl[] | null = namen === null ? null
        : [...namen.entries()].map(([objekt_id, name]) => ({ objekt_id, name }));
      haus = hausklaerungRechnung(basis.objekt_erkennung ?? null, basis.gelesene_anschrift ?? null, haeuser, antworten);
      if (typeof haus.objekt === 'string') {
        const mit = await liesBelegentwurf(angemeldet, kopfId, { objekt_id: haus.objekt });
        if (!mit.ok) return mit;
        stand = mit;
      }
    }
    const nach = stand.vorbelegung?.unklar ?? null;
    if (stand.vorbelegung === null || nach === null || nach === undefined) {
      gruende.push('keine_vorbelegung');
    } else {
      // `objekt` bleibt Grund, solange am Beleg keines steht: gefragt ist danach.
      gruende.push(...(unklar.includes('objekt') ? ['objekt'] : []), ...nach.filter((g) => g !== 'objekt'));
    }
  }
  const vorbelegung = stand.vorbelegung ?? null;
  const ohneVorbelegung = gruende.includes('entwurf_gespeichert') || gruende.includes('keine_vorbelegung');

  // Dieselbe Datei: frei ist nur das zuerst hochgeladene Exemplar (ADR 0365).
  const lage = await dateilageZu(client, kopfId);
  if (lage.sperrt) gruende.push('dieselbe_datei');

  const objektId = typeof haus.objekt === 'string' ? haus.objekt : b.objekt_id ?? vorbelegung?.entwurf.objekt_id ?? null;
  // Die Mietverhaeltnisse nur, wo eine Kostenart der sonstigen
  // Betriebskosten in Frage kommt: gelesen, vorgeschlagen oder beantwortet.
  const einzige = stand.einzige_einheit ?? null;
  const kommtInFrage = vorbelegung !== null && (vorbelegung.entwurf.positionen.some((p) => brauchtEigeneKlausel(p.kostenart_code))
    || Object.entries(antworten).some(([k, a]) => k.startsWith('rueckfrage_kostenart|') && brauchtEigeneKlausel(a.wert ?? null)));
  const vertragsbestand = objektId !== null && einzige === null && kommtInFrage ? await ladeVertragsbestand(angemeldet, objektId) : [];

  const eingabe = {
    gruende,
    vorbelegung: ohneVorbelegung ? null : vorbelegung,
    haus,
    seiten: luecke,
    dieselbeDatei: lage.hinweis,
    vertragsbestand,
    einzigeEinheit: einzige,
    erlassen: stand.rueckfrage_erlassen ?? [],
    antworten,
  };
  let ergebnis = rueckfragenZurRechnung(eingabe);

  // Der Doppelverdacht mit den Werten nach den Antworten (ADR 0522, Punkt 2),
  // wie `uebernimmRechnungOhneKarte` ihn sucht.
  if (objektId !== null && ergebnis.entwurf !== null) {
    const e = ergebnis.entwurf;
    const verdacht = await sucheDoppel(angemeldet, kopfId, objektId, {
      lieferant: e.lieferant, rechnungsnummer: e.rechnungsnummer, rechnungsdatum: e.rechnungsdatum,
      bruttobetrag_cent: e.bruttobetrag_cent,
    } as BestaetigungEingang, b.geltende_art ?? null, lage.gleicheKoepfe);
    if (verdacht.length > 0) {
      const doppel: Doppelkandidat[] = verdacht.map((d) => ({
        beleg_id: d.belegId, lieferant: d.lieferant, rechnungsdatum: d.rechnungsdatum, bruttobetrag_cent: d.bruttobetragCent,
      }));
      ergebnis = rueckfragenZurRechnung({ ...eingabe, gruende: [...gruende, 'doppelverdacht'], doppel });
    }
  }

  let eingang: BestaetigungEingang | null = null;
  if (ergebnis.stand.weg === 'ohne_pruefseite' && ergebnis.entwurf !== null && objektId !== null) {
    const aus = eingangAusVorbelegung(ergebnis.entwurf);
    eingang = aus === null ? null : b.objekt_id === null ? { ...aus, objekt_id: objektId } as BestaetigungEingang : aus;
  }
  return { ok: true, beleg_id: kopfId, stand: ergebnis.stand, entwurf: ergebnis.entwurf, eingang };
}
