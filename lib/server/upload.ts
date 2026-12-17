// Der gefuehrte Upload: welche Station der Vermieter abgeschickt hat.
//
// Eine Station abzuschicken ist die Handlung, die das Lesen freigibt — ADR 0079
// sagt, dass gelesen wird, wenn der Vermieter es anstoesst, ADR 0080 gibt dem
// Anstoss einen Ort. Sie steht deshalb in einer eigenen Datei und haengt an
// keiner anderen Schreibbewegung mit.
//
// Alles laeuft unter den Zugriffsregeln des angemeldeten Nutzers. Es gibt hier
// keinen Dienstschluessel und keine Abfrage, die einen braeuchte.

import { istVorauswahl, schemaFuer } from '../beleg/weiche.ts';
import {
  artDesKopfes, nachlesestand, traegtNutzerzustand, HOECHSTENS_STATION, ZUSAMMENGEFUEGT,
  type Nachleselesung, type Nutzerzustand,
} from '../beleg/zusammenfuegen.ts';
import { lesezustand, machtFertig, type Kurzlesung } from '../beleg/lesezustand.ts';
import { restzeit, stationszustand, type Restzeitblatt } from '../beleg/restzeit.ts';
import { lesetakt } from './lesetakt.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type { Fehler, Lesestand, Stationslesestand, Stufenabschluss, Stufenliste, Uploadstufe } from '../vertrag.ts';

export type Stufenantwort = Stufenliste | Fehler;
export type Abschlussantwort = { ok: true; abschluss: Stufenabschluss } | Fehler;

/** Eine Zeile in die Form des Vertrags bringen. */
function alsAbschluss(zeile: Record<string, unknown>): Stufenabschluss {
  return {
    stufe: zeile.stufe as Uploadstufe,
    abgeschlossen_am: String(zeile.abgeschlossen_am),
  };
}

/**
 * Welche Stationen abgeschickt sind.
 *
 * Die Oberflaeche braucht das nach jedem Neuladen: welcher Schritt steht
 * offen, welcher ist fertig. Bis ADR 0080 stand diese Auskunft nur im
 * Browserspeicher und war beim Geraetewechsel weg.
 */
export async function ladeAbgeschlosseneStufen(angemeldet: Angemeldet): Promise<Stufenantwort> {
  const { client } = angemeldet;
  const zeilen = await client.from('upload_abschluss')
    .select('stufe, abgeschlossen_am').order('abgeschlossen_am');
  if (zeilen.error) {
    return fehler('serverfehler', `Stationen lesen: ${zeilen.error.message}`);
  }
  const gefunden = (zeilen.data as unknown as Record<string, unknown>[]) ?? [];
  return { ok: true, abgeschlossen: gefunden.map(alsAbschluss) };
}

/**
 * Ob diese Station abgeschickt ist.
 *
 * Das Tor vor dem Lesen. Eine eigene Abfrage und nicht die Liste von oben,
 * weil der Aufrufer genau eine Antwort braucht und sie je Beleg braucht.
 */
export async function stufeAbgeschlossen(
  angemeldet: Angemeldet,
  stufe: Uploadstufe,
): Promise<{ ok: true; ja: boolean } | Fehler> {
  const { client } = angemeldet;
  const zeile = await client.from('upload_abschluss')
    .select('stufe').eq('stufe', stufe).maybeSingle();
  if (zeile.error) {
    return fehler('serverfehler', `Station nachschlagen: ${zeile.error.message}`);
  }
  return { ok: true, ja: zeile.data !== null };
}

/**
 * Ohne Profil eine Absage statt eines Serverfehlers (#1154): `beleg` und
 * `upload_abschluss` verweisen auf `profil`, und der Insert verletzte den
 * Fremdschluessel. Null, wenn das Profil da ist.
 */
export async function profilFehlt(angemeldet: Angemeldet): Promise<Fehler | null> {
  const profil = await angemeldet.client.from('profil').select('id').eq('id', angemeldet.benutzerId).maybeSingle();
  if (profil.error) return fehler('serverfehler', `Profil nachschlagen: ${profil.error.message}`);
  return profil.data ? null : absage('angaben_unvollstaendig', 'profil_fehlt', {});
}

/**
 * Eine Station abschicken.
 *
 * **Zweimal gerufen aendert nichts.** Der erste Abschluss zaehlt; ein zweiter
 * Klick soll den Zeitpunkt nicht nach hinten schieben, sonst stuende dort
 * nicht mehr, wann der Vermieter fertig war, sondern wann er zuletzt geklickt
 * hat.
 *
 * Der Wert wird hier geprueft und nicht in der Route: die Stufenliste wohnt in
 * lib/beleg/weiche.ts, und von app/api/ aus ist sie nach ADR 0045 nicht
 * erreichbar. Dieselbe Aufteilung wie beim Annehmen eines Belegs.
 */
export async function schliesseStufeAb(
  angemeldet: Angemeldet,
  roh: string | null,
): Promise<Abschlussantwort> {
  const { client, benutzerId } = angemeldet;

  if (!istVorauswahl(roh)) {
    return fehler(
      'rumpf_ungueltig',
      roh === null
        ? 'stufe ist erforderlich.'
        : `"${roh}" ist kein Teilschritt des geführten Uploads.`,
      'stufe',
    );
  }
  const stufe: Uploadstufe = roh;

  const vorhanden = await client.from('upload_abschluss')
    .select('stufe, abgeschlossen_am').eq('stufe', stufe).maybeSingle();
  if (vorhanden.error) {
    return fehler('serverfehler', `Station nachschlagen: ${vorhanden.error.message}`);
  }
  if (vorhanden.data) {
    return { ok: true, abschluss: alsAbschluss(vorhanden.data as unknown as Record<string, unknown>) };
  }

  // Ohne Profil eine Absage statt eines Serverfehlers (#1154).
  const ohneProfil = await profilFehlt(angemeldet);
  if (ohneProfil !== null) return ohneProfil;

  const angelegt = await client.from('upload_abschluss')
    .insert({ benutzer_id: benutzerId, stufe })
    .select('stufe, abgeschlossen_am').single();
  if (angelegt.error) {
    // Zwei Anfragen zugleich (Issue #1586): beide fanden keine Zeile, die
    // zweite stoesst beim Anlegen auf die erste. Dann gilt die erste, wie bei
    // einem zweiten Klick oben. Bis zum 2026-11-09 kam hier „Diesen Eintrag
    // gibt es schon“, und die Seite „Objekt anlegen“ brach das Lesen ab.
    if ((angelegt.error as { code?: string }).code === '23505') {
      const erste = await client.from('upload_abschluss')
        .select('stufe, abgeschlossen_am').eq('stufe', stufe).maybeSingle();
      if (!erste.error && erste.data) {
        return { ok: true, abschluss: alsAbschluss(erste.data as unknown as Record<string, unknown>) };
      }
    }
    return fehler('serverfehler', `Station abschliessen: ${angelegt.error.message}`);
  }
  return { ok: true, abschluss: alsAbschluss(angelegt.data as unknown as Record<string, unknown>) };
}

export type Lesestandantwort = Lesestand | Fehler;

/** Wie viele Kennungen eine `in`-Abfrage hoechstens traegt: die Adresse hat eine Laenge. */
const STUECK = 80;

/**
 * Wie weit das Lesen je Station ist. ADR 0278, Entscheidung 12.
 *
 * Fuer den Zaehler, mit dem die Einrichtung wartet, bis alles gelesen und
 * zusammengefuegt ist: je Station alle Blaetter (eine Datei je Blatt), wie
 * viele gelesen sind — fehlerfrei oder als nicht in Frage kommend abgelehnt —,
 * wie viele gerade gelesen werden, wie viele gescheitert sind und noch einen
 * Versuch bekommen, welche endgueltig gescheitert sind (ADR 0310, 0311),
 * wie viele noch nie gelesen wurden, ob die
 * Station zusammengefuegt ist, und **was an ihren zusammengefuegten Dokumenten
 * noch nachzulesen ist** — aus dem Stand der Datenbank, mit demselben
 * Massstab wie das Nachlesen selbst (`nachlesestand`). Bis zur zweiten
 * Durchsicht vom 2026-10-05 stand das nur in der Antwort des Anstosses, der
 * zusammengefuegt hatte; ging die verloren, galt die Station als fertig.
 *
 * Es zaehlt die juengste Lesung jedes Blattes; ein gescheitertes Nachlesen
 * nimmt einem Blatt nicht, dass es gelesen ist (es steht unter
 * `nachzulesen`). Nur Blaetter mit Station. Gelesen werden Kennungen,
 * Herkunft und Fehler, und nur an zusammengefuegten Dokumenten Einordnung und
 * Form des Vorschlags. Die Kennungen gehen in Stuecken hinaus, weil sie in
 * der Adresse der Abfrage stehen.
 *
 * Seit ADR 0326 dazu je Station der Zustand (lesen, zusammenfuegen, bereit)
 * und die Restzeit (`lib/beleg/restzeit.ts`), aus dem Abschicken der Station
 * und den Zeitpunkten, zu denen ihre Blaetter hochgeladen und fertig wurden.
 */
export async function ladeLesestand(angemeldet: Angemeldet): Promise<Lesestandantwort> {
  const { client } = angemeldet;
  const belege = await client.from('beleg').select(
    'id, teil_von, erklaerte_art, dokumentart, anschluss_grund, vom_nutzer_geprueft, automatisch_uebernommen_am, '
    + 'bestaetigte_art, entwurf_geaendert_am, notiz, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, hinweis_antworten, '
    + 'frueherer_vertrag, zurueckgeholt_am, name_von_hand, seite, erstellt_am, lesen_seit, lesen_aufgegeben_am, '
    + 'datei_pfad, original_dateiname, groesse_bytes',
  );
  if (belege.error) return fehler('serverfehler', `Belege lesen: ${belege.error.message}`);
  type Zeile = Nutzerzustand & { id: string; teil_von: string | null; erklaerte_art: string | null;
    dokumentart: string | null; seite: number | null; erstellt_am: string; entwurf_geaendert_am?: string | null;
    lesen_seit?: string | null; lesen_aufgegeben_am?: string | null; datei_pfad?: string | null;
    original_dateiname?: string | null; groesse_bytes?: number | null };
  const zeilen = (belege.data as unknown as Zeile[]).filter((z) => istVorauswahl(z.erklaerte_art));
  const ids = zeilen.map((z) => z.id);
  const vermerkt = new Set(zeilen.filter((z) => z.teil_von === null && z.anschluss_grund === ZUSAMMENGEFUEGT).map((z) => z.id));
  const imVermerkten = new Set(zeilen.filter((z) => vermerkt.has(z.teil_von ?? z.id)).map((z) => z.id));

  type Lesung = Nachleselesung & { einordnung?: unknown };
  const alle: Lesung[] = [];
  for (let i = 0; i < ids.length; i += STUECK) {
    const lesungen = await client.from('beleg_extraktion')
      .select('beleg_id, herkunft, fehler, erstellt_am').in('beleg_id', ids.slice(i, i + STUECK))
      .order('erstellt_am', { ascending: true });
    if (lesungen.error) return fehler('serverfehler', `Lesungen lesen: ${lesungen.error.message}`);
    alle.push(...(lesungen.data as unknown as Lesung[]).filter((l) => !imVermerkten.has(l.beleg_id)));
  }
  // An zusammengefuegten Dokumenten dazu, womit gelesen wurde.
  const vermerkteIds = [...imVermerkten];
  for (let i = 0; i < vermerkteIds.length; i += STUECK) {
    const lesungen = await client.from('beleg_extraktion')
      .select('beleg_id, herkunft, fehler, erstellt_am, vorschlag, einordnung')
      .in('beleg_id', vermerkteIds.slice(i, i + STUECK)).order('erstellt_am', { ascending: true });
    if (lesungen.error) return fehler('serverfehler', `Lesungen lesen: ${lesungen.error.message}`);
    alle.push(...(lesungen.data as unknown as Lesung[]));
  }
  alle.sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am));
  const juengste = new Map<string, Lesung>();
  const jeBlatt = new Map<string, Lesung[]>();
  for (const l of alle) {
    juengste.set(l.beleg_id, l);
    jeBlatt.set(l.beleg_id, [...(jeBlatt.get(l.beleg_id) ?? []), l]);
  }

  const geschuetzt = (z: Zeile) => traegtNutzerzustand({ ...z, anschluss_grund: z.anschluss_grund === ZUSAMMENGEFUEGT
    ? null : z.anschluss_grund, entwurf: z.entwurf_geaendert_am ?? null });
  const jetzt = Date.now();
  const jeStation = new Map<Uploadstufe, Stationslesestand>();
  // Fuer die Restzeit (ADR 0326, Punkt 4): je Station wann jedes Blatt
  // hochgeladen und wann es erledigt war.
  const zeitenJeStation = new Map<Uploadstufe, Restzeitblatt[]>();
  for (const z of zeilen) {
    const stufe = z.erklaerte_art as Uploadstufe;
    const stand = jeStation.get(stufe) ?? {
      stufe, insgesamt: 0, gelesen: 0, gescheitert: 0, offen: 0, wird_gelesen: 0, nicht_lesbar: [],
      nicht_lesbar_dokumente: [], ausgefallen: [],
      offene_blaetter: [], zusammengefuegt: true,
      nachzulesen: [], noch_nachzulesen: 0, nicht_nachgelesen: 0, zu_gross: false, fertig: false,
      zustand: 'lesen', restzeit: null, abgeschickt: false, abgeschickt_am: null,
    };
    const l = juengste.get(z.id);
    // Der Zustand des Blattes, wie das Zusammenfuegen ihn sieht (ADR 0310, 0311).
    // Ein Blatt ohne Datei wird nie gelesen und haelt nichts an.
    const blatt = z.datei_pfad === null
      ? { zustand: 'gelesen' as const, naechster_versuch: null }
      : lesezustand((jeBlatt.get(z.id) ?? []) as Kurzlesung[], z.lesen_seit ?? null, jetzt, z.lesen_aufgegeben_am ?? null);
    stand.insgesamt += 1;
    if (blatt.zustand === 'gelesen') stand.gelesen += 1;
    else if (blatt.zustand === 'ungelesen') stand.offen += 1;
    else if (blatt.zustand === 'wird_gelesen') stand.wird_gelesen += 1;
    else if (blatt.zustand === 'gescheitert') stand.gescheitert += 1;
    else {
      stand.nicht_lesbar.push(z.id);
      // Fuer das Ergebnis am Ende der Warteseite, mit Namen (ADR 0420,
      // Issue #1321): welche Dokumente nicht lesbar sind, und ob der
      // Lesedienst ausgefallen war statt am Dokument zu scheitern.
      const ausfall = 'ausfall_am' in blatt && blatt.ausfall_am !== undefined;
      stand.nicht_lesbar_dokumente!.push({ beleg_id: z.id, name: z.name_von_hand ?? z.original_dateiname ?? null, ausfall });
      if (ausfall) stand.ausgefallen!.push(z.id);
    }
    if (blatt.zustand !== 'gelesen') {
      stand.offene_blaetter.push({
        beleg_id: z.id, zustand: blatt.zustand, naechster_versuch: blatt.naechster_versuch,
        ...('ausfall_am' in blatt && blatt.ausfall_am !== undefined ? { ausfall: true as const } : {}),
      });
    }
    // Ein Blatt ohne Datei wird nie gelesen und zaehlt fuer die Restzeit nicht.
    if (z.datei_pfad !== null) {
      const erstesFertig = (jeBlatt.get(z.id) ?? []).find((x) => machtFertig(x as Kurzlesung))?.erstellt_am ?? null;
      const erledigtAm = blatt.zustand === 'gelesen' ? erstesFertig
        : blatt.zustand === 'aufgegeben' ? z.lesen_aufgegeben_am ?? null : null;
      zeitenJeStation.set(stufe, [...(zeitenJeStation.get(stufe) ?? []),
        { hochgeladen: z.erstellt_am, erledigt: erledigtAm }]);
    }
    // Ein endgueltig gescheitertes Blatt bleibt ein Dokument fuer sich und
    // haelt das Zusammenfuegen nicht an (ADR 0310, Punkt 3).
    const offenerKopf = z.teil_von === null && l?.herkunft !== 'abgelehnt' && !geschuetzt(z)
      && z.anschluss_grund !== ZUSAMMENGEFUEGT && blatt.zustand !== 'aufgegeben';
    if ((l === undefined && blatt.zustand !== 'aufgegeben' && z.datei_pfad !== null) || offenerKopf) {
      stand.zusammengefuegt = false;
    }

    // Ein zusammengefuegtes Dokument: was daran noch nachzulesen ist.
    if (vermerkt.has(z.id)) {
      const blaetter = [z.id, ...zeilen.filter((b) => b.teil_von === z.id)
        .sort((a, b) => ((a.seite ?? 1) - (b.seite ?? 1)) || a.erstellt_am.localeCompare(b.erstellt_am))
        .map((b) => b.id)];
      const art = artDesKopfes(z.dokumentart, jeBlatt.get(z.id) ?? []);
      const offenHier = nachlesestand(blaetter, art === null ? null : schemaFuer(art),
        blaetter.flatMap((id) => jeBlatt.get(id) ?? []).sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am)));
      if (offenHier.falsch.length > 0 || offenHier.zuRichten) stand.nachzulesen.push(z.id);
      stand.noch_nachzulesen += offenHier.falsch.length;
      stand.nicht_nachgelesen += offenHier.aufgegeben.length;
    }
    jeStation.set(stufe, stand);
  }
  // Die mittlere Dateigroesse je Station, fuer die Zahl, die zugleich gelesen
  // wird (ADR 0489, Restzeit).
  const groessen = new Map<Uploadstufe, number[]>();
  for (const z of zeilen) {
    if (typeof z.groesse_bytes === 'number' && z.groesse_bytes > 0) {
      const stufe = z.erklaerte_art as Uploadstufe;
      groessen.set(stufe, [...(groessen.get(stufe) ?? []), z.groesse_bytes]);
    }
  }
  const mittlereGroesse = new Map([...groessen].map(([stufe, g]) => [stufe, g.reduce((s, x) => s + x, 0) / g.length]));
  const abgeschickt = await client.from('upload_abschluss').select('stufe, abgeschlossen_am');
  if (abgeschickt.error) return fehler('serverfehler', `Stationen lesen: ${abgeschickt.error.message}`);
  const abgeschicktAm = new Map((abgeschickt.data as { stufe: string; abgeschlossen_am: string }[])
    .map((a) => [a.stufe, a.abgeschlossen_am]));
  for (const stand of jeStation.values()) {
    stand.abgeschickt = abgeschicktAm.has(stand.stufe);
    stand.abgeschickt_am = abgeschicktAm.get(stand.stufe) ?? null;
    stand.zu_gross = stand.insgesamt > HOECHSTENS_STATION;
    if (stand.nachzulesen.length > 0) stand.zusammengefuegt = false;
    stand.fertig = stand.offen === 0 && stand.gescheitert === 0 && stand.wird_gelesen === 0
      && (stand.zusammengefuegt || stand.zu_gross);
    stand.zustand = stationszustand(stand);
    stand.restzeit = restzeit({
      zustand: stand.zustand,
      blaetter: zeitenJeStation.get(stand.stufe) ?? [],
      abgeschickt: stand.abgeschickt_am,
      noch_nachzulesen: stand.noch_nachzulesen,
      jetzt,
      // Seit ADR 0489: so viele zugleich, wie der Takt diesem Konto gibt, und
      // gemessen ab dem Beginn dieses Laufs, nicht ab dem ersten Abschicken.
      gleichzeitig: lesetakt.gleichzeitigFuer(angemeldet.benutzerId, mittlereGroesse.get(stand.stufe) ?? null),
      lesebeginn: lesetakt.laufbeginnVon(angemeldet.benutzerId, stand.stufe),
    });
  }
  return { ok: true, stationen: [...jeStation.values()] };
}
