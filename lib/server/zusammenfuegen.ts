// Ein gelesener Stapel wird zusammengefuegt. ADR 0278.
//
// Was die Regeln vorschlagen, welche Signale an jeder Grenze stehen, was das
// Modell daraus macht und was die harten Grenzen davon uebrig lassen,
// entscheiden `lib/beleg/zusammenfuegen.ts` und `lib/beleg/grenzsignale.ts`,
// rein und ohne Datenbank. Diese Datei holt dafuer den Stand der Station, ruft
// das Modell (ueber `lib/server/modell.ts`, ADR 0036) und schreibt das
// Ergebnis.
//
// Zwei Anstoesse, beide ueber `POST /api/belege/[id]/auslesen`:
//
//   1. `fuegeZusammenNachDemLesen` — nach dem Lesen des letzten Blattes einer
//      Station: ein Modellaufruf, dann die Stellen der Blaetter, der Vermerk
//      `zusammengefuegt` an jedem Kopf, und was ohne Modell an den Lesungen
//      zu richten ist. **Kein Neulesen in dieser Anfrage** (Durchsicht vom
//      2026-10-05): welche Dokumente neu zu lesen sind, sagt die Antwort
//      (`nachzulesen`).
//   2. `leseNachDemZusammenfuegen` — je Dokument, wiederholbar: liest
//      hoechstens `NACHLESEN_JE_ANSTOSS` Blaetter mit dem Fragebogen ihres
//      Dokuments und legt jede Lesung sofort ab. Bricht der Anstoss ab, setzt
//      der naechste dort fort; erst wenn alle passen, entsteht die vereinigte
//      Lesung. Was beim ersten Anstoss an den Lesungen scheiterte, setzt er
//      ebenfalls nach. Ein Blatt, dessen Neulesen dreimal scheitert, behaelt
//      seine erste Lesung, und das Dokument wird fertig.
//
// **Ein zweites Zusammenfuegen gibt es nicht.** Jeder Kopf traegt danach
// `ZUSAMMENGEFUEGT`, und solche Dokumente gehen nicht wieder ein. Geschrieben
// wird bedingt: jede Zeile nur, wenn sie noch so steht, wie sie gelesen wurde,
// oder schon so, wie sie stehen soll. Laufen zwei Anstoesse gleichzeitig, legt
// jeder, was noch keinem fremden Kopf gehoert, und keiner nimmt zurueck, was er
// geschrieben hat (zweite Durchsicht vom 2026-10-05), auch nicht nach einem
// Fehler der Datenbank (dritte Durchsicht): dann setzt der naechste
// Leseanstoss fort. So entsteht keine Kette und kein Kreis (ADR 0218,
// Entscheidung 6), und am Ende traegt jeder Kopf den Vermerk.

import { haengeRueckseitenAn, kannRueckseiteSein, RUECKSEITE } from '../beleg/rueckseite.ts';
import { bloeckeDerAntwort, lieferantVomRand } from '../zweite-quelle.ts';
import { bildeKopfNeu, BUCKET, halteFest, lieseBeleg, setzeObjekt, stelleEigeneLesungHer, type Leseantwort } from './belege.ts';
import { schreibeAntworten } from './antwortspalte.ts';
import { liesAntworten } from '../beleg/hinweisantworten.ts';
import { frageTextmodell, modellaufruf, type Aufruf } from './modell.ts';
import { zaehleLesen } from './leseverbrauch.ts';
import { absage, fehler, type Angemeldet, type Datenbankclient } from './supabase.ts';
import {
  ANTWORTFORM, ANWEISUNG, angabenDesBlatts, anDenGrenzen, artDesKopfes, grenzenDesStapels, liesModellantwort,
  modelleingabe, nachlesestand, ordneNachSeiten, ordneStapel, regelvorschlag, schneideAnHartenGrenzen,
  traegtNutzerzustand, verbindungshinweise, verbindungsreihe, wendeGrenzenAn, bindeGleicheRechnung, naechstesStueck, teileAnDerNaht,
  vorschlagImStueck, verbindeNachFestenZeichen, grenzfragen, schluesselDerGrenzfrage, HOECHSTENS_STATION, GRENZFRAGE_OFFEN,
  NACHGEREICHT, NACHLESEN_GESCHEITERT, NACHLESEN_VERSUCHE, SPRACHMODELL, VON_HAND_VERBUNDEN, ZUSAMMENGEFUEGT,
  type Grenzblatt, type Grenzfrage, type Nutzerzustand, type Verstoss,
} from '../beleg/zusammenfuegen.ts';
import { GEWICHTE_FASSUNG, type Signalblatt } from '../beleg/grenzsignale.ts';
import { erledigt, lesezustand, type Lesezustand } from '../beleg/lesezustand.ts';
import { OHNE_STATION_ZURUECK, stapelOhneStation, type Stapelzeile } from '../beleg/stapel.ts';
import { seitentexteAus } from '../beleg/seiten.ts';
import { seitenangabe, SEITENWECHSEL } from '../beleg/gruppierung.ts';
import { bogenDerLesung, istVorauswahl, schemaFuer, type Lesebogen } from '../beleg/weiche.ts';
import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import { geprueftesAus, leseMit, ordneNachBestaetigung, type Verarbeitung } from '../beleg/verarbeitung.ts';
import { artDerEinordnung, artFuerGrenzen, festeArtDesDokuments, type FesteArt } from '../beleg/art.ts';
import type { Json } from '../database.types.ts';
import type { DokumenteVerbunden, Dokumentart, Fehler, Uploadstufe, Zusammenfuegung } from '../vertrag.ts';

/** Wie die Seiten einer Datei zu einem Text werden. Wie in dokument.ts. */
const ZWISCHEN_SEITEN = `\n${SEITENWECHSEL}\n`;

/**
 * Wie viele Blaetter ein Anstoss hoechstens neu liest. Ein Blatt braucht beim
 * Anbieter rund 15 Sekunden; drei passen in jede Anfrage. Gesetzt.
 */
export const NACHLESEN_JE_ANSTOSS = 3;

/** Wie viele Kennungen eine `in`-Abfrage hoechstens traegt: die Adresse hat eine Laenge. */
const STUECK = 80;

/** Schreibt den Vermerk `stapel.zusammengefuegt`. Die Route gibt ihn mit (ADR 0068). */
export type Zusammenfuegevermerk = (einzelheiten: { [schluessel: string]: Json | undefined }) => Promise<void>;

type Zeile = Nutzerzustand & {
  id: string;
  teil_von: string | null;
  seite: number | null;
  seitenzahl: number | null;
  seiten_erwartet: number | null;
  dokumentart: string | null;
  aufgenommen_am: string | null;
  erstellt_am: string;
  anschluss_grund: string | null;
  original_dateiname: string | null;
  datei_pfad: string | null;
  objekt_id: string | null;
  entwurf_geaendert_am?: string | null;
  /** Seit wann der Server das Blatt liest, und wann er es aufgegeben hat (ADR 0311, 0310, Migration 0098). */
  lesen_seit?: string | null;
  lesen_aufgegeben_am?: string | null;
};

type Kurzlesung = { id: string; beleg_id: string; herkunft: string; fehler: string | null; erstellt_am: string };

type Lesung = Kurzlesung & {
  rohantwort: unknown;
  gelesen: Record<string, unknown> | null;
  vorschlag: unknown;
  einordnung: { dokumentart?: unknown } | null;
  einordnung_rohantwort: unknown;
};

const SPALTEN = 'id, teil_von, seite, seitenzahl, seiten_erwartet, dokumentart, bestaetigte_art, '
  + 'aufgenommen_am, erstellt_am, anschluss_grund, vom_nutzer_geprueft, original_dateiname, datei_pfad, '
  + 'objekt_id, automatisch_uebernommen_am, entwurf_geaendert_am, notiz, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, '
  + 'hinweis_antworten, frueherer_vertrag, zurueckgeholt_am, name_von_hand, lesen_seit, lesen_aufgegeben_am';

/** Eine Lesung, die beim Nachlesen gescheitert ist: sie aendert nicht, ob ein Blatt gelesen ist. */
const istNachlesefehler = (l: Pick<Kurzlesung, 'fehler'>) => l.fehler !== null && l.fehler.startsWith(NACHLESEN_GESCHEITERT);


/** Eine `in`-Abfrage in Stuecken, aufsteigend nach `erstellt_am`. */
async function inStuecken<T>(
  client: Datenbankclient, spalten: string, feld: 'beleg_id' | 'id', ids: readonly string[],
): Promise<T[] | null> {
  const alle: T[] = [];
  for (let i = 0; i < ids.length; i += STUECK) {
    const teil = await client.from('beleg_extraktion').select(spalten)
      .in(feld, ids.slice(i, i + STUECK)).order('erstellt_am', { ascending: true });
    if (teil.error || !teil.data) return null;
    alle.push(...(teil.data as unknown as T[]));
  }
  return alle.sort((a, b) => String((a as { erstellt_am: string }).erstellt_am)
    .localeCompare(String((b as { erstellt_am: string }).erstellt_am)));
}

/** Die Zeile mit dem Feld `entwurf`, wie `traegtNutzerzustand` es fragt. */
const mitEntwurf = (z: Zeile): Nutzerzustand => ({ ...z, entwurf: z.entwurf_geaendert_am ?? null });

/** Der Text einer Lesung: zweiter Durchgang, sonst Einordnung (ADR 0265). */
function textAus(l: Lesung | undefined): string {
  const seiten = seitentexteAus(l?.rohantwort ?? null);
  return (seiten.length > 0 ? seiten : seitentexteAus(l?.einordnung_rohantwort ?? null)).join(ZWISCHEN_SEITEN).trim();
}

/**
 * Fuegt die Station zusammen, wenn das eben gelesene Blatt sie fertig gemacht
 * hat. ADR 0278, Entscheidung 1.
 *
 * Null heisst: nichts zu tun — das Blatt hat keine Station, ein Blatt der
 * Station ist noch nicht fertig, die juengste Lesung der Station gehoert nicht
 * zu diesem Blatt (ein zweiter Anstoss an einem schon gelesenen Blatt), oder
 * es gibt kein Blatt, das noch nicht zusammengefuegt ist.
 *
 * Wirft nie. Was scheitert, steht im Protokoll des Servers und im Vermerk,
 * und die Antwort sagt `vollstaendig: false`.
 */
export async function fuegeZusammenNachDemLesen(
  angemeldet: Angemeldet,
  belegId: string,
  vermerk: Zusammenfuegevermerk,
  /**
   * `ohneTor`: die Arbeit im Hintergrund (ADR 0311, Punkt 6) fuegt nach dem
   * letzten Blatt zusammen, gleich an welchem Blatt die juengste Lesung haengt.
   * `belegId` nennt dann nur die Station.
   */
  wie: { ohneTor?: boolean } = {},
): Promise<Zusammenfuegung | null> {
  try {
    return await fuegeZusammen(angemeldet, belegId, vermerk, wie.ohneTor === true);
  } catch (f) {
    const grund = f instanceof Error ? f.message : String(f);
    console.error(`Zusammenfügen abgebrochen: ${JSON.stringify({ beleg: belegId, grund })}`);
    return null;
  }
}

async function fuegeZusammen(
  angemeldet: Angemeldet,
  belegId: string,
  vermerk: Zusammenfuegevermerk,
  ohneTor: boolean,
): Promise<Zusammenfuegung | null> {
  const { client } = angemeldet;

  const eigene = await client.from('beleg').select('id, teil_von, erklaerte_art').eq('id', belegId).maybeSingle();
  if (eigene.error || !eigene.data) return null;
  const rohStufe = (eigene.data.erklaerte_art as string | null) ?? null;
  // Ohne Station ist der Stapel alles ohne Station, was noch nicht
  // zusammengefuegt ist (ADR 0362, Punkt 3). Eine andere Vorauswahl gibt es
  // nicht.
  if (rohStufe !== null && !istVorauswahl(rohStufe)) return null;
  const stufe: Uploadstufe | null = rohStufe;
  const meinDokument = new Set([belegId, String(eigene.data.teil_von ?? belegId)]);

  // --- Der Stand der Station ------------------------------------------------
  // Eine mehr als die Grenze: so zeigt sich, ob die Station darueber liegt,
  // statt den Rest still auszulassen (zweite Durchsicht vom 2026-10-05).
  const zeilen = stufe !== null ? await stationszeilen(client, stufe) : await stapelzeilenOhneStation(client);
  if (zeilen === null) return null;
  const ids = zeilen.map((z) => z.id);
  const zuGross = zeilen.length > HOECHSTENS_STATION;

  // Erst nur, ob alles fertig ist: das fragt jedes Lesen, und die Lesungen
  // selbst sind gross. Geholt werden sie erst, wenn zusammengefuegt wird, und
  // nur die juengste eigene je Blatt.
  const kurz = await inStuecken<Kurzlesung>(client, 'id, beleg_id, herkunft, fehler, erstellt_am', 'beleg_id', ids);
  if (kurz === null) return null;
  const juengste = new Map<string, Kurzlesung>();
  const juengsteEigene = new Map<string, string>();
  const jeBlatt = new Map<string, Kurzlesung[]>();
  for (const l of kurz) {
    juengste.set(l.beleg_id, l);
    jeBlatt.set(l.beleg_id, [...(jeBlatt.get(l.beleg_id) ?? []), l]);
    if (l.herkunft !== 'zusammengefuehrt' && l.fehler === null) juengsteEigene.set(l.beleg_id, l.id);
  }
  // Fertig ist die Station, wenn jedes Blatt gelesen oder endgueltig
  // gescheitert ist (ADR 0310). Ein Blatt, das gerade gelesen wird oder noch
  // einen Versuch bekommt, haelt sie an.
  const jetzt = Date.now();
  // Ein Blatt ohne Datei wird nie gelesen und haelt nichts an.
  const zustand = new Map<string, Lesezustand>(zeilen.map((z) => [
    z.id, z.datei_pfad === null
      ? { zustand: 'gelesen', fehlversuche: 0, naechster_versuch: null }
      : lesezustand(jeBlatt.get(z.id) ?? [], z.lesen_seit ?? null, jetzt, z.lesen_aufgegeben_am ?? null),
  ]));
  if (!zeilen.every((z) => erledigt(zustand.get(z.id) as Lesezustand))) return null;
  // Endgueltig gescheitert: bleibt aussen vor, ohne Vermerk, ein Dokument fuer
  // sich (ADR 0310, Punkt 3). Gelingt ein spaeterer Versuch, geht es mit den
  // Nachzueglern ein wie ein ausgelassenes Blatt.
  const aufgegeben = new Set(zeilen.filter((z) => zustand.get(z.id)?.zustand === 'aufgegeben').map((z) => z.id));
  // Ein vermerktes Dokument, dessen Seiten nicht lueckenlos stehen, hat ein
  // abgebrochener Anstoss liegen lassen: es gilt nicht als fertig und geht beim
  // Fortsetzen wieder ein (dritte Durchsicht vom 2026-10-05).
  const kopfVon = (z: Zeile) => z.teil_von ?? z.id;
  const unvollstaendig = new Set(zeilen.filter((z) => z.teil_von === null && z.anschluss_grund === ZUSAMMENGEFUEGT
    && !hatLueckenloseSeiten(z, zeilen)).map((z) => z.id));
  const geschuetzt = new Set(zeilen.filter((z) => traegtNutzerzustand(mitEntwurf(
    unvollstaendig.has(z.id) ? { ...z, anschluss_grund: null } : z,
  ))).map(kopfVon));
  // Das Tor: die juengste Lesung gehoert zu diesem Dokument — es hat die
  // Station fertig gemacht. Oder ein Zusammenfuegen hat schon begonnen (ein
  // Kopf traegt den Vermerk) und ist nicht fertig geworden: ein Dokument ist
  // noch nicht darin, oder eines ist unvollstaendig. Dann setzt dieser Anstoss
  // fort, was ein abgebrochener liegen liess; zurueckgeschrieben wird nicht.
  const neueste = kurz.filter((l) => !istNachlesefehler(l)).pop();
  const begonnen = zeilen.some((z) => z.teil_von === null && z.anschluss_grund === ZUSAMMENGEFUEGT);
  const ausgelassen = zeilen.some((z) => z.teil_von === null && !geschuetzt.has(z.id)
    && juengste.get(z.id)?.herkunft !== 'abgelehnt' && !aufgegeben.has(z.id));
  const fortsetzung = begonnen && ausgelassen;
  if (!ohneTor && !fortsetzung && (!neueste || !meinDokument.has(neueste.beleg_id))) return null;

  // Mehr Blaetter als die Grenze: nichts wird zusammengefuegt, und Vermerk und
  // Antwort sagen es. Der Lesestand zaehlt dieselbe Grenze (`zu_gross`).
  if (zuGross) {
    const grund = `Mehr als ${HOECHSTENS_STATION} Dateien in der Station; zusammengefügt werden höchstens so viele.`;
    // Ohne Station bleiben die Dokumente, wie das Lesen sie hinterlassen hat,
    // tragen aber den Vermerk: sonst stuenden sie fuer immer im Stapel, und
    // jeder neue Stapel waere wieder zu gross (Durchsicht vom 2026-10-14).
    if (stufe === null) {
      const koepfe = zeilen.filter((z) => z.teil_von === null).map((z) => z.id);
      for (let i = 0; i < koepfe.length; i += 80) {
        const gesetzt = await client.from('beleg').update({ anschluss_grund: ZUSAMMENGEFUEGT })
          .in('id', koepfe.slice(i, i + 80)).is('anschluss_grund', null).is('teil_von', null);
        if (gesetzt.error) console.error(`Zusammenfügen, Vermerk ohne Station: ${gesetzt.error.message}`);
      }
    }
    await vermerk({ stufe, blaetter: zeilen.length, zu_gross: true, grund_regeln: grund, vollstaendig: false });
    return {
      stufe, blaetter: 0, dokumente: 0, quelle: 'regeln', geaendert: 0, nachzulesen: [], vollstaendig: false,
      zu_gross: true,
    };
  }

  // --- Was eingeht (Entscheidung 2) ----------------------------------------
  const offen = zeilen.filter((z) => !geschuetzt.has(kopfVon(z)) && juengste.get(z.id)?.herkunft !== 'abgelehnt'
    && !aufgegeben.has(z.id));
  if (offen.length === 0) return null;

  const schwer = await inStuecken<Lesung>(
    client, 'id, beleg_id, herkunft, fehler, erstellt_am, rohantwort, gelesen, vorschlag, einordnung, einordnung_rohantwort',
    'id', [...new Set(offen.map((z) => juengsteEigene.get(z.id)).filter((x): x is string => x !== undefined))],
  );
  if (schwer === null) return null;
  const eigeneLesung = new Map(schwer.map((l) => [l.beleg_id, l]));
  const textVon = (id: string) => textAus(eigeneLesung.get(id));
  // Die Art des Blattes: die des Textmodells, wo es geantwortet hat, sonst
  // die der Einordnung (ADR 0321), sonst die der Zeile.
  const artVon = (z: Zeile): string | null => artDerEinordnung(eigeneLesung.get(z.id)?.einordnung) ?? z.dokumentart;
  // Fuer die Grenzen und das Modell des Zusammenfuegens: die Art vor der Regel,
  // wo erst sie das Blatt zur Mietanpassung gemacht hat (`artFuerGrenzen`).
  // Die Art des Dokuments setzt weiter `artVon`.
  const artDerGrenze = (z: Zeile): string | null => artFuerGrenzen(eigeneLesung.get(z.id)?.einordnung) ?? z.dokumentart;

  // Die Reihenfolge: Fotos nach Aufnahmezeit, jede PDF zunaechst fuer sich
  // (Festlegung von Lasse vom 2026-10-05).
  const { reihenfolge, fuerSich } = ordneStapel(offen);
  const eingang = reihenfolge.filter((z) => textVon(z.id) !== '');
  const ohneText = reihenfolge.filter((z) => textVon(z.id) === '');
  const zeileVon = new Map(offen.map((z) => [z.id, z]));

  const stapel = eingang.map((z) => ({ id: z.id, text: textVon(z.id), art: artDerGrenze(z), fuer_sich: fuerSich.has(z) }));
  const blaetter = new Map<string, Grenzblatt & Signalblatt>(eingang.map((z) => {
    const angaben = angabenDesBlatts(eigeneLesung.get(z.id)?.gelesen ?? null);
    return [z.id, {
      id: z.id, art: artDerGrenze(z), lage: angaben.lage, etage: angaben.etage, text: textVon(z.id),
      objekt_id: z.objekt_id, jahr: angaben.jahr, briefdatum: angaben.briefdatum, datei: z.original_dateiname,
      rechnungsnummer: angaben.rechnungsnummer, rechnungsdatum: angaben.rechnungsdatum,
      // Ein Lieferant vom Bildrand zaehlt beim Binden als nicht gelesen (ADR 0492, Folgen 2026-11-12).
      lieferant: lieferantVomRand(angaben.lieferant, bloeckeDerAntwort(eigeneLesung.get(z.id)?.rohantwort ?? null)) ? null : angaben.lieferant,
      aufgenommen_am: z.aufgenommen_am, erstellt_am: z.erstellt_am, mieter: angaben.mieter,
    }];
  }));

  // --- Erst die Regeln, dann das Modell (Entscheidung 3 bis 6) ----------------
  const regel = regelvorschlag(stapel);
  const regelDokumente = regel.map((d) => d.blaetter);
  const grenzen = grenzenDesStapels([...blaetter.values()]);
  const modellblatt = new Map(eingang.map((z) => [z.id, {
    id: z.id, datei: z.original_dateiname, art: artDerGrenze(z), text: textVon(z.id),
    gelesen: eigeneLesung.get(z.id)?.gelesen ?? null,
  }]));
  const eingabeFuer = (ids: readonly string[]) => {
    const drin = new Set(ids);
    return modelleingabe(
      ids.map((id) => modellblatt.get(id)!),
      vorschlagImStueck(regel, ids),
      grenzen.filter((g) => drin.has(g.zwischen[0]) && drin.has(g.zwischen[1])),
    );
  };
  const eingabe = eingabeFuer(eingang.map((z) => z.id));
  const texte = new Map(eingang.map((z) => [z.id, textVon(z.id)]));
  const frageModell = (nachricht: string) => frageTextmodell(ANWEISUNG, nachricht, ANTWORTFORM as unknown as {
    name: string; strict: boolean; schema: Record<string, unknown>;
  });

  let quelle: Zusammenfuegung['quelle'] = 'regeln';
  let grundRegeln: string | null = eingang.length < 2 ? 'Weniger als zwei Dateien mit Text.' : eingabe.zuGross;
  let modellvorschlag: string[][] | null = null;
  let verstoesse: Verstoss[] = [];
  let roh: string[][];
  const aufrufe: Aufruf[] = [];
  let fassung: unknown = null;
  // Je Stueck, wenn der Stapel in Stuecken ging (ADR 0478): wie viele Blaetter,
  // ob das Modell geantwortet hat, und sonst warum nicht.
  let stuecke: { blaetter: number; quelle: 'modell' | 'regeln'; grund: string | null }[] | null = null;

  if (eingang.length >= 2 && eingabe.zuGross === null) {
    const frage = await frageModell(eingabe.nachricht);
    if (frage.aufruf) aufrufe.push(frage.aufruf);
    fassung = frage.fassung;
    const antwort = frage.ok ? liesModellantwort(frage.inhalt, eingabe.kennungen) : null;
    if (antwort !== null && antwort.ok) {
      quelle = 'modell';
      modellvorschlag = antwort.dokumente;
    } else {
      grundRegeln = frage.ok ? (antwort as { ok: false; grund: string }).grund : frage.grund;
    }
  } else if (eingang.length >= 2) {
    // Zu gross fuer einen Aufruf: in Stuecken, die Naht im naechsten Stueck
    // (ADR 0478, Issue #1608). Antwortet das Modell fuer ein Stueck nicht
    // brauchbar, gilt dort der Vorschlag der Regeln.
    stuecke = [];
    const vorschlag: string[][] = [];
    let rest = eingang.map((z) => z.id);
    let getragen: string[] = [];
    while (rest.length > 0) {
      const stueck = naechstesStueck(getragen, rest, (ids) => eingabeFuer(ids).zuGross === null);
      if (stueck === null) {
        // Nicht einmal ein Blatt passt dazu: der Rest nach den Regeln.
        const uebrig = [...getragen, ...rest];
        vorschlag.push(...vorschlagImStueck(regel, uebrig).map((d) => d.blaetter));
        stuecke.push({ blaetter: uebrig.length, quelle: 'regeln', grund: 'Keine Datei passt mehr in ein Stück.' });
        break;
      }
      rest = rest.slice(stueck.length - getragen.length);
      const e = eingabeFuer(stueck);
      const frage = await frageModell(e.nachricht);
      if (frage.aufruf) aufrufe.push(frage.aufruf);
      fassung = frage.fassung;
      const antwort = frage.ok ? liesModellantwort(frage.inhalt, e.kennungen) : null;
      const vomModell = antwort !== null && antwort.ok;
      const doks = vomModell ? antwort.dokumente : vorschlagImStueck(regel, stueck).map((d) => d.blaetter);
      stuecke.push({
        blaetter: stueck.length, quelle: vomModell ? 'modell' : 'regeln',
        grund: vomModell ? null : frage.ok ? (antwort as { ok: false; grund: string }).grund : frage.grund,
      });
      const geteilt = rest.length === 0 ? { fertig: doks, getragen: [] } : teileAnDerNaht(doks, stueck);
      vorschlag.push(...geteilt.fertig);
      getragen = geteilt.getragen;
    }
    if (stuecke.some((x) => x.quelle === 'modell')) {
      quelle = 'modell';
      modellvorschlag = vorschlag;
      grundRegeln = stuecke.every((x) => x.quelle === 'modell')
        ? null : `${stuecke.filter((x) => x.quelle === 'regeln').length} von ${stuecke.length} Stücken nach den Regeln.`;
    }
  }
  // Die Frage des Zusammenfuegens steht an keiner Lesung und wird hier
  // gezaehlt (ADR 0397, #1175); die Aufrufe des Nachlesens zaehlt `liesNeu`.
  if (aufrufe.length > 0) await zaehleLesen(angemeldet, aufrufe);

  // Innerhalb eines Dokuments gilt die gedruckte Seitenzahl (Durchsicht vom
  // 2026-10-05, Widerspruch 4 der Gewichtstabelle) — und zwar **bevor** die
  // Grenzen geprueft werden (zweite Durchsicht): sonst wird gegen den falschen
  // Kopf geprueft, und Seite 5 eines Vertrags, eingeordnet als `sonstiges`,
  // schnitt ihn ab.
  if (modellvorschlag !== null) {
    const geprueft = wendeGrenzenAn(modellvorschlag.map((d) => ordneNachSeiten(d, texte)), regelDokumente, blaetter);
    roh = geprueft.dokumente;
    verstoesse = geprueft.verstoesse;
  } else {
    roh = regelDokumente.map((d) => ordneNachSeiten(d, texte));
  }
  // Die harten Grenzen gelten am Ergebnis, auch im Rueckfall auf die Regeln
  // (Lasse, 2026-10-05: "nie ueberstimmbar"). Am Ergebnis des Modells aendert
  // das nichts mehr; es ist der letzte Riegel.
  // Danach bindet dieselbe Rechnung (Nummer mit Beschriftung und Datum), was
  // Modell oder Regeln getrennt haben, ausser eine unbedingte Grenze steht
  // dazwischen (ADR 0492, Punkt 8): Deckblatt und Einzelaufstellung der
  // Wasserrechnung im Lauf vom 2026-11-10.
  // Zuletzt haengt jede allein gebliebene Rueckseite (ein Informationsblatt
  // ohne eigene Angaben) an das Blatt, das direkt davor aufgenommen ist
  // (ADR 0512, #1722): bis 15 Sekunden danach, oder spaeter mit einem zweiten
  // Hinweis. Die harte Grenze zwischen Informationsblatt und Rechnung, die sie
  // abgeschnitten hat, gilt dafuer nicht.
  //
  // Davor gelten die festen Zeichen auf den Blaettern (ADR 0524, #1777): ein
  // neuer Titel nach einer Fortsetzung beginnt ein Dokument, und was
  // „Fortsetzung“, „Seite x+1 von y“ oder dieselbe Nummer verbindet, kommt
  // zusammen. Wo die Zeichen sich widersprechen oder nur weiche dafuer
  // sprechen, wird nicht verbunden, sondern gefragt (`grenzfragen`).
  const gebunden = bindeGleicheRechnung(roh.flatMap((d) => schneideAnHartenGrenzen(ordneNachSeiten(d, texte), blaetter)), blaetter);
  const reihe = eingang.map((z) => z.id);
  const fuerSichIds = new Set(eingang.filter((z) => fuerSich.has(z)).map((z) => z.id));
  const fest = verbindeNachFestenZeichen(gebunden, reihe, blaetter, fuerSichIds);
  const rueckseiten = new Set(eingang
    .filter((z) => kannRueckseiteSein(artDerGrenze(z), eigeneLesung.get(z.id)?.gelesen ?? null))
    .map((z) => z.id));
  const angehaengt = haengeRueckseitenAn(fest, reihe, blaetter, rueckseiten);
  const fragen = grenzfragen(angehaengt.dokumente, reihe, blaetter, fuerSichIds);
  const dokumente = [
    ...angehaengt.dokumente,
    ...ohneText.map((z) => [z.id]),
  ];

  // Je Grenze: Regeln, Modell, Ergebnis — zum Verfeinern der Gewichte.
  const regelnAn = anDenGrenzen(grenzen, regelDokumente);
  const modellAn = anDenGrenzen(grenzen, modellvorschlag);
  const ergebnisAn = anDenGrenzen(grenzen, dokumente);
  grenzen.forEach((g, i) => {
    g.regeln = regelnAn?.[i];
    g.modell = modellAn?.[i] ?? null;
    g.ergebnis = ergebnisAn?.[i];
  });

  const bericht = (rest: {
    geaendert: number; nachzulesen: string[]; vollstaendig: boolean; fehler: string | null; grenzfragen_fehler?: string | null;
  }) =>
    vermerk({
      stufe,
      blaetter: eingang.length,
      quelle,
      grund_regeln: grundRegeln,
      regelvorschlag: regelDokumente,
      modellvorschlag,
      ergebnis: dokumente,
      verstoesse: verstoesse as unknown as Json,
      gewichte_fassung: GEWICHTE_FASSUNG,
      grenzen: grenzen as unknown as Json,
      // Nur Kennungen und Namen der Zeichen, kein Text (ADR 0524).
      grenzfragen: fragen as unknown as Json,
      aufruf: (aufrufe.length === 0 ? null : aufrufe.length === 1 ? aufrufe[0] : aufrufe) as unknown as Json,
      fassung: fassung as unknown as Json,
      ...(stuecke !== null ? { stuecke: stuecke as unknown as Json } : {}),
      ...rest,
    });
  // --- Die Stellen: vorwaerts, bedingt, ohne Kette (Entscheidung 9) -----------
  //
  // Geschrieben wird in Runden. Jede Zeile nur, wenn sie noch so steht, wie
  // diese Runde sie gelesen hat; steht sie schon so, wie sie stehen soll, hat
  // ein zweiter Anstoss mit derselben Antwort sie geschrieben, und das gilt.
  // Steht sie anders, war ein zweiter Anstoss mit einer anderen Antwort
  // schneller: dann wird neu gelesen, und die naechste Runde legt nur noch, was
  // keinem fremden Kopf gehoert. **Zurueckgenommen wird nichts** (zweite und
  // dritte Durchsicht vom 2026-10-05): ein Rueckweg setzte Zeilen zurueck, auf
  // die der andere Anstoss schon gebaut hatte, und hinterliess eine Kette; und
  // gaben beide auf, trug kein Kopf den Vermerk. Jede geschriebene Zeile liegt
  // in einem Dokument, dessen Kopf ihn traegt; am Ende traegt ihn jeder Kopf.
  // Scheitert ein Schreiben an der Datenbank, bleibt das Geschriebene stehen,
  // und der naechste Leseanstoss setzt fort.
  const regelGrund = new Map<string, { nr: number; grund: string | undefined }>();
  regel.forEach((r, nr) => r.blaetter.forEach((id) => regelGrund.set(id, { nr, grund: r.gruende[id] })));
  const grundVon = (id: string, davor: string): string | null => {
    if (angehaengt.angehaengt.has(id)) return RUECKSEITE;
    const r = regelGrund.get(id);
    const vonRegeln = r !== undefined && r.nr === regelGrund.get(davor)?.nr && r.grund ? r.grund : null;
    return vonRegeln ?? (quelle === 'modell' ? SPRACHMODELL : (r?.grund ?? null));
  };
  const erwartetVon = (d: readonly string[]) =>
    d.map((id) => seitenangabe(textVon(id) || null)?.von ?? null).find((v) => v !== null) ?? null;
  const zieleVon = (plan: readonly (readonly string[])[]): Ziel[] => plan.flatMap((d) => d.map((id, platz) => (platz === 0
    ? { id, teil_von: null, seite: 1, seitenzahl: d.length, seiten_erwartet: erwartetVon(d), anschluss_grund: ZUSAMMENGEFUEGT }
    : { id, teil_von: d[0], seite: platz + 1, seitenzahl: null, seiten_erwartet: null, anschluss_grund: grundVon(id, d[platz - 1]) })));

  const offeneIds = offen.map((z) => z.id);
  const meineKoepfe = new Set<string>();
  let stand = zeileVon;
  let plan: string[][] = dokumente;
  let schreibfehler: string | null = null;
  for (let runde = 1; ; runde += 1) {
    const r = await schreibeRunde(client, zieleVon(plan), stand, meineKoepfe);
    if (r.art === 'fertig') break;
    if (r.art === 'fehler') {
      // Die Datenbank hat abgelehnt. **Zurueckgeschrieben wird nicht** (dritte
      // Durchsicht vom 2026-10-05): ein Rueckweg prueft vor dem Schreiben, ob
      // er eine Kette baut, und ein zweiter Anstoss kann genau dazwischen
      // schreiben. Vorwaerts ist jeder Zwischenstand der Schreibfolge ohne
      // Kette; was geschrieben ist, bleibt, jeder geschriebene Kopf mit
      // Vermerk, und der naechste Leseanstoss setzt fort (das Tor oben).
      await bericht({ geaendert: 0, nachzulesen: [], vollstaendig: false, fehler: r.grund });
      return {
        stufe, blaetter: eingang.length, dokumente: dokumente.length, quelle, geaendert: 0,
        nachzulesen: [], vollstaendig: false,
      };
    }
    if (runde >= offeneIds.length + 2) {
      schreibfehler = 'Die Station hat sich in jeder Runde wieder geändert; ein zweiter Anstoß legt mit.';
      break;
    }
    const neu = await ladeZeilen(client, offeneIds);
    if (neu === null) {
      schreibfehler = 'Station neu lesen';
      break;
    }
    stand = neu;
    plan = planDerRunde(dokumente, stand, meineKoepfe);
  }

  // Ein Kopf, den zwei Anstoesse mit verschiedenen Antworten beide fuer sich
  // gelten liessen, kann Blaetter aus beiden tragen: an ihm gelten die harten
  // Grenzen noch einmal, an dem, was jetzt dort haengt.
  const nachgeprueft = await pruefeMeineKoepfe(client, meineKoepfe, blaetter, texte);
  if (nachgeprueft.fehler !== null) schreibfehler = [schreibfehler, nachgeprueft.fehler].filter((x) => x).join('; ');

  // Die Fragen an den Blattgrenzen, an den Koepfen beider Dokumente, wie sie
  // jetzt stehen (ADR 0524). Eine Grenze, die ein zweiter Anstoss anders
  // gelegt hat, bleibt ohne Frage. Scheitert eine, sind die Dokumente doch
  // vollstaendig gelegt: der Vermerk sagt es, `vollstaendig` nicht.
  const gestellt = await legeGrenzfragenAn(angemeldet, fragen, nachgeprueft.dokumente);
  if (gestellt !== null) console.error(`Zusammenfügen, Fragen an den Blattgrenzen: ${gestellt}`);

  // --- Was sich geaendert hat, und die Lesungen, ohne Modell -------------------
  // Was jetzt noch scheitert, laesst die Stellen, wie sie sind: sie sind das
  // Ergebnis. `leseNachDemZusammenfuegen` setzt es beim naechsten Anstoss nach.
  const bisher = (kopfId: string): string[] => offen
    .filter((z) => z.id === kopfId || z.teil_von === kopfId)
    .sort((a, b) => (a.seite ?? 1) - (b.seite ?? 1))
    .map((z) => z.id);
  const geaendert = [...nachgeprueft.dokumente.values()].filter((d) => {
    const kopf = zeileVon.get(d[0]);
    return kopf === undefined || kopf.teil_von !== null || bisher(kopf.id).join() !== d.join();
  });
  const fehlschlaege: string[] = schreibfehler === null ? [] : [schreibfehler];
  const nachzulesen: string[] = [];
  for (const d of geaendert) {
    const kopf = zeileVon.get(d[0]);
    const art = kopf === undefined ? null : artVon(kopf);
    if (kopf !== undefined && istDokumentart(art) && art !== kopf.dokumentart) {
      const gesetzt = await client.from('beleg').update({ dokumentart: art }).eq('id', kopf.id);
      if (gesetzt.error) fehlschlaege.push(`Art ${kopf.id}: ${gesetzt.error.message}`);
    }
    const ordnung = await bringeLesungenInOrdnung(angemeldet, d[0], 0);
    if (!ordnung.ok) fehlschlaege.push(ordnung.meldung);
    else if (ordnung.offen > 0) nachzulesen.push(d[0]);
  }
  if (fehlschlaege.length > 0) console.error(`Zusammenfügen, unvollständig: ${JSON.stringify({ stufe, fehlschlaege })}`);

  const ergebnis: Zusammenfuegung = {
    stufe, blaetter: eingang.length, dokumente: dokumente.length, quelle,
    geaendert: geaendert.length, nachzulesen, vollstaendig: fehlschlaege.length === 0,
  };
  await bericht({
    geaendert: ergebnis.geaendert, nachzulesen, vollstaendig: ergebnis.vollstaendig,
    fehler: fehlschlaege.length > 0 ? fehlschlaege.join('; ') : null,
    grenzfragen_fehler: gestellt,
  });
  return ergebnis;
}

// --- Fragen an den Blattgrenzen (ADR 0524) ------------------------------------------

/**
 * Legt die Fragen eines Zusammenfuegens an: je Frage an den Koepfen beider
 * Dokumente, wie `dokumente` (Kopf -> Blaetter) sie nach dem Schreiben nennt.
 * Eine Frage, deren Blaetter dort nicht stehen oder schon in einem Dokument,
 * entfaellt. Steht unter dem Schluessel schon etwas, bleibt es. Null heisst
 * gelungen, sonst der Grund.
 */
export async function legeGrenzfragenAn(
  angemeldet: Angemeldet,
  fragen: readonly Grenzfrage[],
  dokumente: ReadonlyMap<string, readonly string[]>,
): Promise<string | null> {
  const kopf = new Map<string, string>();
  for (const [k, ids] of dokumente) for (const id of ids) kopf.set(id, k);
  const am = new Date().toISOString();
  const fehlschlaege: string[] = [];
  for (const f of fragen) {
    const ka = kopf.get(f.blaetter[0]);
    const kb = kopf.get(f.blaetter[1]);
    if (ka === undefined || kb === undefined || ka === kb) continue;
    const schluessel = schluesselDerGrenzfrage(f.blaetter[0], f.blaetter[1]);
    for (const k of [ka, kb]) {
      const r = await schreibeAntworten(angemeldet, k, (spalte) => {
        const antworten = liesAntworten(spalte);
        if (Object.hasOwn(antworten, schluessel)) return null;
        antworten[schluessel] = { antwort: GRENZFRAGE_OFFEN, am, wert: f.grund };
        return { spalte: antworten };
      });
      if (!r.ok) fehlschlaege.push(`Frage an ${k}: ${r.meldung}`);
    }
  }
  return fehlschlaege.length > 0 ? fehlschlaege.join('; ') : null;
}

// --- Welche Blaetter eingehen -------------------------------------------------------

/** Die Blaetter einer Station, eines mehr als die Grenze. */
async function stationszeilen(client: Datenbankclient, stufe: Uploadstufe): Promise<Zeile[] | null> {
  const station = await client.from('beleg').select(SPALTEN).eq('erklaerte_art', stufe)
    .order('erstellt_am', { ascending: true }).limit(HOECHSTENS_STATION + 1);
  return station.error || !station.data ? null : station.data as unknown as Zeile[];
}

/** Wie es um den Stapel ohne Station steht. */
export type Stapelstand = {
  /** Koepfe und Seiten, die noch zusammengefuegt werden (`stapelOhneStation`). */
  stapel: Set<string>;
  /** Zusammengefuegte, noch unbestaetigte Dokumente, an denen noch nachzulesen ist (Koepfe). */
  nachzulesen: string[];
};

/**
 * Der Stand des Stapels ohne Station, aus der Datenbank und nicht aus der
 * Antwort eines Anstosses (ADR 0362, Punkt 4 und 6): was noch zusammengefuegt
 * wird, und an welchem zusammengefuegten Dokument noch nachzulesen ist, mit
 * demselben Massstab wie das Nachlesen selbst (`nachlesestand`), wie der
 * Lesestand einer Station. So setzt ein spaeterer Anstoss das Nachlesen fort,
 * wenn ein frueherer nach dem Zusammenfuegen abbrach (Durchsicht vom
 * 2026-10-14, Befund 3). Null: die Datenbank hat nicht geantwortet.
 */
export async function stapelstandOhneStation(
  client: Datenbankclient,
  /**
   * `frisch`: neu aus der Datenbank, und der Merker wird ersetzt. Sonst gilt
   * ein Stand derselben Verbindung, der hoechstens `STAPELSTAND_GILT_MS` alt
   * ist: eine Anfrage, die viele Dokumente prueft (offene Rueckfragen, die
   * Uebernahme nach dem Schluss), holt ihn so nur einmal (Durchsicht vom
   * 2026-10-14, Befund 2 der zweiten Runde). Wer selbst schreibt, holt frisch.
   */
  wie: { frisch?: boolean } = {},
): Promise<Stapelstand | null> {
  const gemerkt = gemerkterStand.get(client);
  if (!wie.frisch && gemerkt !== undefined && Date.now() - gemerkt.am < STAPELSTAND_GILT_MS) return gemerkt.stand;
  const stand = await stapelstandAusDerDatenbank(client);
  if (stand !== null) gemerkterStand.set(client, { am: Date.now(), stand });
  return stand;
}

/** Wie lange ein gemerkter Stapelstand derselben Verbindung gilt. */
const STAPELSTAND_GILT_MS = 2000;
/** Je Verbindung, also je Anfrage oder Arbeit im Hintergrund, der zuletzt geholte Stand. */
const gemerkterStand = new WeakMap<object, { am: number; stand: Stapelstand }>();

async function stapelstandAusDerDatenbank(client: Datenbankclient): Promise<Stapelstand | null> {
  // Nur mit Datei: eine Rechnung ohne Datei gehoert zu keinem Stapel (ADR 0383).
  const alle = await client.from('beleg').select(SPALTEN).is('erklaerte_art', null).not('datei_pfad', 'is', null)
    .order('erstellt_am', { ascending: false }).limit(OHNE_STATION_ZURUECK);
  if (alle.error || !alle.data) return null;
  const zeilen = (alle.data as unknown as Zeile[]).reverse();
  const kurz = await inStuecken<Kurzlesung>(
    client, 'id, beleg_id, herkunft, fehler, erstellt_am', 'beleg_id', zeilen.map((z) => z.id),
  );
  if (kurz === null) return null;
  const jeBlatt = new Map<string, Kurzlesung[]>();
  for (const l of kurz) jeBlatt.set(l.beleg_id, [...(jeBlatt.get(l.beleg_id) ?? []), l]);
  const stapel = stapelOhneStation(zeilen as unknown as Stapelzeile[], jeBlatt, Date.now());

  // Zusammengefuegt und sonst ohne Nutzerzustand: daran kann noch nachzulesen sein.
  const offeneKoepfe = zeilen.filter((z) => z.teil_von === null && z.anschluss_grund === ZUSAMMENGEFUEGT
    && !traegtNutzerzustand(mitEntwurf({ ...z, anschluss_grund: null })));
  const blaetterVon = (kopf: Zeile) => [kopf.id, ...zeilen.filter((b) => b.teil_von === kopf.id)
    .sort((a, b) => ((a.seite ?? 1) - (b.seite ?? 1)) || a.erstellt_am.localeCompare(b.erstellt_am))
    .map((b) => b.id)];
  const ids = offeneKoepfe.flatMap(blaetterVon);
  const schwer = ids.length === 0 ? [] : await inStuecken<Lesung>(
    client, 'id, beleg_id, herkunft, fehler, erstellt_am, vorschlag, einordnung', 'beleg_id', ids,
  );
  if (schwer === null) return null;
  schwer.sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am));
  const nachzulesen: string[] = [];
  for (const kopf of offeneKoepfe) {
    const blaetter = blaetterVon(kopf);
    const lesungen = schwer.filter((l) => blaetter.includes(l.beleg_id));
    const art = artDesKopfes(kopf.dokumentart, lesungen.filter((l) => l.beleg_id === kopf.id));
    const stand = nachlesestand(blaetter, art === null ? null : schemaFuer(art), lesungen);
    if (stand.falsch.length > 0 || stand.zuRichten) nachzulesen.push(kopf.id);
  }
  return { stapel, nachzulesen };
}

/**
 * Die Zeilen des Stapels ohne Station (ADR 0362, Punkt 3), in der Reihenfolge
 * des Hochladens. Welche das sind, sagt allein `stapelOhneStation`
 * (lib/beleg/stapel.ts), dieselbe Regel wie in der Belegliste.
 */
async function stapelzeilenOhneStation(client: Datenbankclient): Promise<Zeile[] | null> {
  // Nur mit Datei: eine Rechnung ohne Datei gehoert zu keinem Stapel (ADR 0383).
  const alle = await client.from('beleg').select(SPALTEN).is('erklaerte_art', null).not('datei_pfad', 'is', null)
    .order('erstellt_am', { ascending: false }).limit(OHNE_STATION_ZURUECK);
  if (alle.error || !alle.data) return null;
  const zeilen = (alle.data as unknown as Zeile[]).reverse();
  const kurz = await inStuecken<Kurzlesung>(
    client, 'id, beleg_id, herkunft, fehler, erstellt_am', 'beleg_id', zeilen.map((z) => z.id),
  );
  if (kurz === null) return null;
  const jeBlatt = new Map<string, Kurzlesung[]>();
  for (const l of kurz) jeBlatt.set(l.beleg_id, [...(jeBlatt.get(l.beleg_id) ?? []), l]);
  const stapel = stapelOhneStation(zeilen as unknown as Stapelzeile[], jeBlatt, Date.now());
  return zeilen.filter((z) => stapel.has(z.id));
}

// --- Schreiben in Runden ------------------------------------------------------------

/** Wo ein Blatt nach dem Zusammenfuegen stehen soll. */
type Ziel = {
  id: string;
  teil_von: string | null;
  seite: number;
  seitenzahl: number | null;
  seiten_erwartet: number | null;
  anschluss_grund: string | null;
};

/** Ob eine Zeile schon so steht, wie sie stehen soll. */
const steht = (v: Pick<Zeile, 'teil_von' | 'seite' | 'seitenzahl' | 'seiten_erwartet' | 'anschluss_grund'>, z: Ziel) =>
  v.teil_von === z.teil_von && (v.seite ?? 1) === z.seite && v.seitenzahl === z.seitenzahl
  && v.seiten_erwartet === z.seiten_erwartet && v.anschluss_grund === z.anschluss_grund;

/** Die Zeilen der Station nach Kennung, frisch gelesen; null, wenn das scheitert. */
async function ladeZeilen(client: Datenbankclient, ids: readonly string[]): Promise<Map<string, Zeile> | null> {
  const stand = new Map<string, Zeile>();
  for (let i = 0; i < ids.length; i += STUECK) {
    const teil = await client.from('beleg').select(SPALTEN).in('id', ids.slice(i, i + STUECK));
    if (teil.error || !teil.data) return null;
    for (const z of teil.data as unknown as Zeile[]) stand.set(z.id, z);
  }
  return stand;
}

/**
 * Eine Runde: schreibt jedes Ziel, das noch nicht steht, in der Reihenfolge aus
 * ADR 0218, Entscheidung 6 — zuerst jeder kuenftige Kopf, dann was schon
 * angehaengt war, zuletzt die bisherigen Koepfe —, jede Zeile bedingt auf den
 * Stand `stand`. `koepfe` sammelt jeden Kopf, der so steht, wie er soll.
 *
 * `fertig`: alles steht. `konflikt`: eine Zeile steht weder wie gelesen noch
 * wie sie soll — ein anderer Anstoss hat anders entschieden. `fehler`: die
 * Datenbank hat abgelehnt; weitergeschrieben wird nicht, und der naechste
 * Leseanstoss setzt fort.
 */
async function schreibeRunde(
  client: Datenbankclient,
  ziele: readonly Ziel[],
  stand: ReadonlyMap<string, Zeile>,
  koepfe: Set<string>,
): Promise<{ art: 'fertig' | 'konflikt' } | { art: 'fehler'; grund: string }> {
  const zuSchreiben = ziele.filter((z) => {
    const v = stand.get(z.id);
    if (v !== undefined && steht(v, z) && z.teil_von === null) koepfe.add(z.id);
    return v !== undefined && !steht(v, z);
  });
  const war = (z: Ziel) => stand.get(z.id) as Zeile;
  const schreibfolge = [
    ...zuSchreiben.filter((z) => z.teil_von === null),
    ...zuSchreiben.filter((z) => z.teil_von !== null && war(z).teil_von !== null),
    ...zuSchreiben.filter((z) => z.teil_von !== null && war(z).teil_von === null),
  ];
  for (const z of schreibfolge) {
    const v = war(z);
    let abfrage = client.from('beleg').update({
      teil_von: z.teil_von, seite: z.seite, seitenzahl: z.seitenzahl,
      seiten_erwartet: z.seiten_erwartet, anschluss_grund: z.anschluss_grund,
    }).eq('id', z.id);
    // Bedingt: nur, wenn die Zeile noch so steht, wie sie gelesen wurde.
    abfrage = v.teil_von === null ? abfrage.is('teil_von', null) : abfrage.eq('teil_von', v.teil_von);
    abfrage = v.seite === null ? abfrage.is('seite', null) : abfrage.eq('seite', v.seite);
    abfrage = v.anschluss_grund === null ? abfrage.is('anschluss_grund', null) : abfrage.eq('anschluss_grund', v.anschluss_grund);
    const gesetzt = await abfrage.select('id');
    if (gesetzt.error) return { art: 'fehler', grund: `Umschreiben: ${gesetzt.error.message}` };
    if ((gesetzt.data as unknown[] | null)?.length !== 1) {
      // Steht sie schon, wie sie soll, hat ein Anstoss mit derselben Antwort
      // sie geschrieben. Sonst hat ein anderer anders entschieden.
      const jetzt = await client.from('beleg').select(SPALTEN).eq('id', z.id).maybeSingle();
      if (jetzt.error) return { art: 'fehler', grund: `Zeile nachsehen: ${jetzt.error.message}` };
      if (!jetzt.data || !steht(jetzt.data as unknown as Zeile, z)) return { art: 'konflikt' };
    }
    if (z.teil_von === null) koepfe.add(z.id);
  }
  return { art: 'fertig' };
}

/**
 * Was eine weitere Runde legt: die Dokumente der Entscheidung, ohne die
 * Blaetter, die inzwischen an einem fremden Kopf haengen oder selbst einer
 * sind. Rein. Ein Kopf, den diese Anfrage geschrieben hat, bleibt Kopf; faellt
 * der Kopf eines Dokuments weg, wird das naechste Blatt sein Kopf. Jedes
 * Blatt, das niemandem gehoert, liegt in einem Dokument dieser Runde: so ist
 * nie ein Blatt ausgelassen, an dem ein anderes noch haengt.
 */
function planDerRunde(
  dokumente: readonly (readonly string[])[],
  stand: ReadonlyMap<string, Zeile>,
  meineKoepfe: ReadonlySet<string>,
): string[][] {
  const fremd = new Set([...stand.values()].filter((z) => traegtNutzerzustand(mitEntwurf(z))).map((z) => z.teil_von ?? z.id));
  const frei = (id: string) => {
    const z = stand.get(id);
    if (z === undefined) return false;
    const kopf = z.teil_von ?? z.id;
    return meineKoepfe.has(kopf) || (stand.has(kopf) && !fremd.has(kopf));
  };
  return dokumente.map((d) => d.filter(frei)).filter((d) => d.length > 0);
}

/**
 * Haelt jedes Dokument, dessen Kopf diese Anfrage gelegt hat, gegen die
 * harten Grenzen, an dem, was jetzt dort haengt, und nummeriert es
 * lueckenlos. Zwei Anstoesse mit verschiedenen Antworten koennen denselben Kopf
 * mit derselben Seitenzahl gelegt und jeder seine Blaetter daran gehaengt
 * haben. Ein Stueck, das abgeschnitten wird, bekommt sein erstes Blatt als
 * Kopf mit Vermerk; jedes Blatt darin ist ein angehaengtes, also haengt an ihm
 * nichts, und zuerst wird der neue Kopf geschrieben. Bedingt wie oben; eine
 * Zeile, die inzwischen anders steht, bleibt, wie sie ist.
 *
 * Gibt je Kopf das Dokument zurueck, wie es danach steht.
 */
async function pruefeMeineKoepfe(
  client: Datenbankclient,
  koepfe: ReadonlySet<string>,
  blaetter: ReadonlyMap<string, Grenzblatt>,
  texte: ReadonlyMap<string, string>,
): Promise<{ dokumente: Map<string, string[]>; fehler: string | null }> {
  const dokumente = new Map<string, string[]>();
  const fehler: string[] = [];
  for (const kopfId of koepfe) {
    const zeilen = await client.from('beleg').select(SPALTEN).or(`id.eq.${kopfId},teil_von.eq.${kopfId}`);
    if (zeilen.error || !zeilen.data) {
      fehler.push(`Dokument ${kopfId} nachsehen`);
      continue;
    }
    const alle = zeilen.data as unknown as Zeile[];
    const kopf = alle.find((z) => z.id === kopfId);
    if (!kopf || kopf.teil_von !== null) continue;
    const angehaengt = alle.filter((z) => z.id !== kopfId)
      .sort((a, b) => ((a.seite ?? 1) - (b.seite ?? 1)) || a.erstellt_am.localeCompare(b.erstellt_am));
    // Nach der gedruckten Seitenzahl geordnet; der Kopf bleibt Kopf.
    const reihe = ordneNachSeiten(angehaengt.map((z) => z.id), texte);
    const stuecke = schneideAnHartenGrenzen([kopfId, ...reihe], blaetter);
    const zeileVon = new Map(alle.map((z) => [z.id, z]));
    const ziele: Ziel[] = [];
    for (const [nr, stueck] of stuecke.entries()) {
      stueck.forEach((id, platz) => {
        const v = zeileVon.get(id) as Zeile;
        ziele.push(platz === 0
          ? { id, teil_von: null, seite: 1, seitenzahl: stueck.length,
            seiten_erwartet: nr === 0 ? v.seiten_erwartet : null, anschluss_grund: ZUSAMMENGEFUEGT }
          : { id, teil_von: stueck[0], seite: platz + 1, seitenzahl: null, seiten_erwartet: null,
            anschluss_grund: v.anschluss_grund });
      });
      dokumente.set(stueck[0], stueck);
    }
    const r = await schreibeRunde(client, ziele, zeileVon, new Set());
    if (r.art === 'fehler') fehler.push(r.grund);
  }
  return { dokumente, fehler: fehler.length > 0 ? fehler.join('; ') : null };
}

// --- Die Lesungen eines zusammengefuegten Dokuments --------------------------------

/**
 * `getan`: ob ohne Neulesen etwas nachgesetzt wurde — eine vereinigte oder die
 * eigene Lesung. `aufgegeben`: wie viele Blaetter nach `NACHLESEN_VERSUCHE`
 * Fehlversuchen nicht mehr nachgelesen werden.
 */
type Ordnung =
  | { ok: true; offen: number; aufgegeben: number; gelesen: number; getan?: boolean }
  | { ok: false; meldung: string; gelesen: number };

type Leselesung = Kurzlesung & { vorschlag: unknown; einordnung: { dokumentart?: unknown } | null };

/**
 * Bringt die Lesungen eines zusammengefuegten Dokuments in Ordnung, und
 * liest dafuer hoechstens `hoechstens` Blaetter neu. ADR 0278, Entscheidung 9.
 *
 * Was offen ist, sagt `nachlesestand` (rein, derselbe Massstab wie im
 * Lesestand): jedes Blatt, dessen juengste eigene Lesung mit einem anderen
 * Fragebogen entstanden ist als dem seines Dokuments, wird neu gelesen — nur
 * der zweite Durchgang (ADR 0234) — und seine Lesung **sofort** abgelegt:
 * bricht der Anstoss danach ab, ist sie da, und der naechste liest nur noch,
 * was fehlt.
 *
 * **Scheitert das Neulesen**, steht es als Lesung mit Fehler am Blatt
 * (`NACHLESEN_GESCHEITERT`). Nach `NACHLESEN_VERSUCHE` solchen Versuchen wird
 * das Blatt nicht mehr nachgelesen: seine eigene Lesung gilt wieder — als
 * Abschrift, damit sie die juengste ist —, und das Dokument wird fertig, mit
 * dem Hinweis `nicht_nachgelesen`. Vorher lief das Nachlesen ohne Ende
 * (zweite Durchsicht vom 2026-10-05).
 *
 * Erst wenn nichts mehr neu zu lesen ist:
 * - ein Dokument aus mehreren Blaettern bekommt seine vereinigte Lesung, wenn
 *   seine juengste nicht schon eine ist, die neuer ist als jede eigene;
 * - ein Blatt fuer sich bekommt seine eigene Lesung zurueck; hat seine Art
 *   keinen Fragebogen und traegt es eine Lesung mit einem, gilt fuer es
 *   `nur-eingeordnet`.
 *
 * `offen` sagt, wie viele Blaetter danach noch neu zu lesen sind.
 */
async function bringeLesungenInOrdnung(angemeldet: Angemeldet, kopfId: string, hoechstens: number): Promise<Ordnung> {
  const { client, benutzerId } = angemeldet;
  const zeilen = await client.from('beleg')
    .select('id, teil_von, seite, dokumentart, bestaetigte_art, erklaerte_art, original_dateiname, datei_pfad')
    .or(`id.eq.${kopfId},teil_von.eq.${kopfId}`);
  if (zeilen.error || !zeilen.data) return { ok: false, meldung: `Dokument ${kopfId} lesen`, gelesen: 0 };
  const blaetter = (zeilen.data as unknown as (Zeile & { erklaerte_art: string | null })[])
    .sort((a, b) => (a.seite ?? 1) - (b.seite ?? 1));
  const kopf = blaetter.find((b) => b.id === kopfId);
  if (!kopf || kopf.teil_von !== null) return { ok: false, meldung: `${kopfId} ist kein Kopf`, gelesen: 0 };
  const kennungen = [kopfId, ...blaetter.filter((b) => b.id !== kopfId).map((b) => b.id)];

  const ladeLesungen = async (): Promise<Leselesung[] | null> => {
    const lesungen = await client.from('beleg_extraktion')
      .select('id, beleg_id, herkunft, fehler, vorschlag, einordnung, erstellt_am')
      .in('beleg_id', kennungen).order('erstellt_am', { ascending: true });
    return lesungen.error || !lesungen.data ? null : lesungen.data as unknown as Leselesung[];
  };
  let liste = await ladeLesungen();
  if (liste === null) return { ok: false, meldung: `Lesungen ${kopfId}`, gelesen: 0 };

  const art = geltendeArtDesKopfes(kopf, liste.filter((l) => l.beleg_id === kopfId));
  const bogen: Lesebogen | null = art === null ? null : schemaFuer(art);
  const stufe = istVorauswahl(kopf.erklaerte_art) ? kopf.erklaerte_art : null;
  // Fest ist die Art des Dokuments nur mit einem Urteil des Textmodells zu
  // genau dieser Art am Kopf (ADR 0321, Punkt 3; Durchsicht vom 2026-10-07).
  // Dann weist der Fragebogen nicht mehr ab, und die Rolle des Absenders
  // kommt aus diesem Urteil. Ohne Urteil gilt der Rueckfall: der Fragebogen
  // sperrt wie bisher. Bestaetigte Dokumente liest dieser Weg nicht; sie gehen
  // ueber `leseNachGeltenderArt`.
  const feste: FesteArt | null = festeArtDesDokuments(
    art, liste.filter((l) => l.beleg_id === kopfId).reverse().map((l) => l.einordnung),
  );

  // Ein angehaengtes Blatt traegt keine vereinigte Lesung eines Dokuments,
  // das es so nicht mehr gibt: sie stammt aus der Zeit, als es Kopf war.
  for (const b of blaetter) {
    if (b.id === kopfId || !liste.some((l) => l.beleg_id === b.id && l.herkunft === 'zusammengefuehrt')) continue;
    const weg = await client.from('beleg_extraktion').delete().eq('beleg_id', b.id).eq('herkunft', 'zusammengefuehrt');
    if (weg.error) return { ok: false, meldung: `Vereinigte Lesung an ${b.id}: ${weg.error.message}`, gelesen: 0 };
  }

  // Neu zu lesen: nur mit einem Fragebogen, und nur, was mit einem anderen gelesen ist.
  let stand = nachlesestand(kennungen, bogen, liste);
  let gelesen = 0;
  let aufgegebenJetzt = false;
  for (const id of stand.falsch.slice(0, hoechstens)) {
    const b = blaetter.find((x) => x.id === id) as Zeile;
    const neu = await liesNeu(angemeldet, b, art as Dokumentart, bogen as Lesebogen, stufe, feste);
    if (!neu.ok) {
      const fehlversuch = await client.from('beleg_extraktion').insert({
        benutzer_id: benutzerId, beleg_id: id, herkunft: 'nachlesen', modell: null, rohantwort: null, gelesen: null,
        vorschlag: null, befunde: null, konfidenz: null, verankerung: null,
        fehler: `${NACHLESEN_GESCHEITERT}${neu.grund}`,
      });
      if (fehlversuch.error) return { ok: false, meldung: `Fehlversuch ${id}: ${fehlversuch.error.message}`, gelesen };
      const versuche = liste.filter((l) => l.beleg_id === id && istNachlesefehler(l)).length + 1;
      if (versuche < NACHLESEN_VERSUCHE) return { ok: false, meldung: neu.grund, gelesen };
      const her = await schreibeEigeneLesungAb(client, id);
      if (her !== null) return { ok: false, meldung: `Eigene Lesung ${id}: ${her}`, gelesen };
      aufgegebenJetzt = true;
      continue;
    }
    const festgehalten = await halteFest(client, benutzerId, id, neu.verarbeitet, null, neu.aufrufe);
    if (!festgehalten.ok) return { ok: false, meldung: `Lesung ${id}: ${festgehalten.meldung}`, gelesen };
    gelesen += 1;
  }
  if (gelesen > 0 || aufgegebenJetzt) {
    liste = await ladeLesungen();
    if (liste === null) return { ok: false, meldung: `Lesungen ${kopfId}`, gelesen };
    stand = nachlesestand(kennungen, bogen, liste);
  }
  const aufgegeben = stand.aufgegeben.length;
  if (stand.falsch.length > 0) return { ok: true, offen: stand.falsch.length, aufgegeben, gelesen };
  if (!stand.zuRichten && gelesen === 0) return { ok: true, offen: 0, aufgegeben, gelesen, getan: aufgegebenJetzt };

  // Alles passt: die Lesung am Kopf.
  if (blaetter.length > 1) {
    if (bogen === null) {
      const weg = await client.from('beleg_extraktion').delete().eq('beleg_id', kopfId).eq('herkunft', 'zusammengefuehrt');
      return weg.error
        ? { ok: false, meldung: `Vereinigte Lesung ${kopfId}: ${weg.error.message}`, gelesen }
        : { ok: true, offen: 0, aufgegeben, gelesen, getan: true };
    }
    const amKopf = await bildeKopfNeu(client, benutzerId, kopfId, bogen);
    return amKopf.ok
      ? { ok: true, offen: 0, aufgegeben, gelesen, getan: true }
      : { ok: false, meldung: `Vereinigte Lesung ${kopfId}: ${amKopf.meldung}`, gelesen };
  }
  const eigeneBogen = bogenDerLesung(liste.filter((l) => l.beleg_id === kopfId && l.herkunft !== 'zusammengefuehrt'
    && l.fehler === null).pop()?.vorschlag ?? null);
  if (bogen === null && eigeneBogen !== null) {
    const eingeordnet = await client.from('beleg_extraktion').insert({
      benutzer_id: benutzerId, beleg_id: kopfId, herkunft: 'nur-eingeordnet', modell: null,
      rohantwort: null, gelesen: null, vorschlag: null, befunde: null, konfidenz: null, verankerung: null, fehler: null,
    });
    if (eingeordnet.error) return { ok: false, meldung: `Einordnung ${kopfId}: ${eingeordnet.error.message}`, gelesen };
  }
  const her = await stelleEigeneLesungHer(client, kopfId);
  if (her !== null) return { ok: false, meldung: `Eigene Lesung ${kopfId}: ${her.meldung}`, gelesen };
  return { ok: true, offen: 0, aufgegeben, gelesen, getan: true };
}

/**
 * Legt die juengste fehlerfreie eigene Lesung eines Blattes noch einmal ab,
 * als juengste. Fuer ein Blatt, dessen Nachlesen aufgegeben ist: danach gilt
 * es wieder als gelesen, mit dem Fragebogen, mit dem es zuerst gelesen wurde.
 * Ohne Aufrufe — bezahlt wurden sie mit der ersten. Gibt null zurueck oder den
 * Grund, warum es nicht ging.
 */
async function schreibeEigeneLesungAb(client: Datenbankclient, belegId: string): Promise<string | null> {
  const alle = await client.from('beleg_extraktion').select('*').eq('beleg_id', belegId)
    .order('erstellt_am', { ascending: true });
  if (alle.error || !alle.data) return alle.error?.message ?? 'keine Lesungen';
  const eigene = (alle.data as unknown as (Record<string, unknown> & { herkunft: string; fehler: string | null })[])
    .filter((l) => l.herkunft !== 'zusammengefuehrt' && l.fehler === null).pop();
  if (eigene === undefined) return 'keine eigene Lesung';
  const { id: _id, erstellt_am: _am, aufrufe: _aufrufe, ...abschrift } = eigene;
  void _id; void _am; void _aufrufe;
  const neu = await client.from('beleg_extraktion').insert({ ...abschrift, aufrufe: null } as never);
  return neu.error ? neu.error.message : null;
}

/**
 * Der zweite Anstoss: liest ein zusammengefuegtes Dokument nach. ADR 0278.
 *
 * Null heisst: dieses Blatt gehoert zu keinem zusammengefuegten Dokument, oder
 * an ihm ist nichts nachzuholen — dann liest der gewohnte Weg (`lieseBeleg`),
 * und seine Antwort traegt kein `noch_nachzulesen`: **das heisst fertig.** Sonst
 * die Antwort des gewohnten Weges auf den Kopf, mit `noch_nachzulesen` und,
 * wo Blaetter aufgegeben sind, `nicht_nachgelesen`. Ein Fehlversuch antwortet
 * `nicht_lesbar`; nach `NACHLESEN_VERSUCHE` davon wird das Blatt aufgegeben.
 */
export async function leseNachDemZusammenfuegen(angemeldet: Angemeldet, belegId: string): Promise<Leseantwort | null> {
  const { client } = angemeldet;
  const zeile = await client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error || !zeile.data) return null;
  const kopfId = String(zeile.data.teil_von ?? belegId);
  const kopf = await client.from('beleg').select('id, anschluss_grund').eq('id', kopfId).maybeSingle();
  if (kopf.error || !kopf.data || kopf.data.anschluss_grund !== ZUSAMMENGEFUEGT) return null;

  const stand = await bringeLesungenInOrdnung(angemeldet, kopfId, NACHLESEN_JE_ANSTOSS);
  if (!stand.ok) {
    console.error(`Nachlesen ${kopfId}: ${stand.meldung}`);
    return {
      ...absage('nicht_lesbar', 'lesen_gescheitert', {}),
      beleg_id: kopfId,
    };
  }
  if (stand.gelesen === 0 && stand.offen === 0 && !stand.getan) return null;
  const antwort = await lieseBeleg(angemeldet, kopfId);
  if (!antwort.ok) return antwort;
  return { ...antwort, noch_nachzulesen: stand.offen, ...(stand.aufgegeben > 0 ? { nicht_nachgelesen: stand.aufgegeben } : {}) };
}

/**
 * Liest ein Blatt mit dem Fragebogen seines Dokuments, nur den zweiten
 * Durchgang (ADR 0234). Schreibt nichts.
 */
async function liesNeu(
  angemeldet: Angemeldet,
  zeile: Pick<Zeile, 'id' | 'datei_pfad' | 'original_dateiname'>,
  art: Dokumentart,
  bogen: Lesebogen,
  stufe: Uploadstufe | null,
  /** Ob die Art feststeht (ADR 0321): nur mit einem Urteil des Textmodells zu ihr. */
  feste: FesteArt | null,
): Promise<{ ok: true; verarbeitet: Verarbeitung; aufrufe: Aufruf[] } | { ok: false; grund: string }> {
  if (zeile.datei_pfad === null) return { ok: false, grund: `Zu ${zeile.id} liegt keine Datei.` };
  const herunter = await angemeldet.client.storage.from(BUCKET).download(zeile.datei_pfad);
  if (herunter.error || !herunter.data) {
    return { ok: false, grund: `Datei ${zeile.id}: ${herunter.error?.message ?? 'nicht zu holen'}` };
  }
  const daten = new Uint8Array(await herunter.data.arrayBuffer());
  let modellfehler: string | null = null;
  const aufrufe: Aufruf[] = [];
  const modell = modellaufruf((grund) => { modellfehler = grund; }, (a) => aufrufe.push(a));
  const vorlauf = ordneNachBestaetigung(daten, zeile.original_dateiname ?? 'ohne-namen', art, stufe, feste);
  const verarbeitet = await leseMit(vorlauf, bogen, modell);
  // Gezaehlt, sobald die Aufrufe bezahlt sind, auch wenn das Nachlesen scheitert (ADR 0397).
  await zaehleLesen(angemeldet, aufrufe);
  if (verarbeitet.herkunft === 'modellfehler' || bogenDerLesung(geprueftesAus(verarbeitet)) !== bogen) {
    return { ok: false, grund: `Neu lesen ${zeile.id}: ${modellfehler ?? 'mit diesem Fragebogen nicht zu lesen'}` };
  }
  return { ok: true, verarbeitet, aufrufe };
}

// --- Von Hand verbinden (ADR 0302) --------------------------------------------------

/**
 * Die Art, nach der die Blaetter eines Dokuments gelesen werden: die vom
 * Vermieter bestaetigte, sonst die gelesene (`artDesKopfes`). Mit der
 * bestaetigten liest `leseNachGeltenderArt` (ADR 0234); eine nachgereichte
 * Seite an einem solchen Dokument wird so mit demselben Fragebogen gelesen
 * wie seine uebrigen Blaetter (Durchsicht vom 2026-10-30, Befund 1).
 */
function geltendeArtDesKopfes(
  kopf: Pick<Zeile, 'dokumentart' | 'bestaetigte_art'>,
  lesungenDesKopfes: Parameters<typeof artDesKopfes>[1],
): Dokumentart | null {
  const bestaetigt = kopf.bestaetigte_art ?? null;
  return istDokumentart(bestaetigt) ? bestaetigt : artDesKopfes(kopf.dokumentart, lesungenDesKopfes);
}

/** Ob ein Dokument uebernommen ist, mit oder ohne Klick (ADR 0206). */
const uebernommen = (z: Pick<Zeile, 'vom_nutzer_geprueft' | 'automatisch_uebernommen_am'>) => z.vom_nutzer_geprueft === true
  || (z.automatisch_uebernommen_am ?? null) !== null;

/** Die Absage an ein geprueftes oder uebernommenes Dokument, das nichts nachnimmt. */
const gesperrt = () => absage('bereits_bestaetigt', 'verbinden_gesperrt', {});

/**
 * Ob ein uebernommenes Dokument eine nachgereichte Seite nimmt (ADR 0446,
 * Punkt 2): ein Mietvertrag mit Mietverhaeltnis, oder ein Dokument mit dem
 * Fragebogen der Rechnung. Null heisst ja, sonst die Absage.
 */
async function nimmtNachgereichtes(
  client: Datenbankclient,
  kopf: Pick<Zeile, 'id' | 'dokumentart' | 'bestaetigte_art'>,
): Promise<Fehler | null> {
  const art = kopf.bestaetigte_art ?? kopf.dokumentart;
  if (istDokumentart(art) && schemaFuer(art) === 'rechnung') return null;
  const mv = await client.from('mietverhaeltnis').select('id').eq('beleg_id', kopf.id).limit(1);
  if (mv.error) return fehler('serverfehler', `Mietverhältnis zum Vertrag: ${mv.error.message}`);
  return (mv.data ?? []).length === 0 ? gesperrt() : null;
}

/**
 * Ob an diesem Dokument nachgereicht werden kann, bevor eine Datei dafuer
 * hochgeladen ist (ADR 0446, Punkt 11): sein Kopf, und dieselbe Absage wie
 * beim Verbinden, wenn es nichts nimmt. Ein Blatt nennt seinen Kopf.
 */
export async function kopfZumNachreichen(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<{ ok: true; kopf: { id: string; objekt_id: string | null; erklaerte_art: string | null } } | Fehler> {
  const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!KENNUNG.test(belegId)) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const { client } = angemeldet;
  const zeile = await client.from('beleg').select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Dokument nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const kopfId = String(zeile.data.teil_von ?? zeile.data.id);
  const k = await client.from('beleg')
    .select('id, objekt_id, erklaerte_art, dokumentart, bestaetigte_art, vom_nutzer_geprueft, automatisch_uebernommen_am')
    .eq('id', kopfId).maybeSingle();
  if (k.error) return fehler('serverfehler', `Kopf nachschlagen: ${k.error.message}`);
  if (!k.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const kopf = k.data as unknown as Pick<Zeile, 'id' | 'objekt_id' | 'dokumentart' | 'bestaetigte_art'
    | 'vom_nutzer_geprueft' | 'automatisch_uebernommen_am'> & { erklaerte_art: string | null };
  if (uebernommen(kopf)) {
    const nimmt = await nimmtNachgereichtes(client, kopf);
    if (nimmt !== null) return nimmt;
  }
  return { ok: true, kopf: { id: kopf.id, objekt_id: kopf.objekt_id ?? null, erklaerte_art: kopf.erklaerte_art ?? null } };
}

/**
 * Liest ein Blatt mit dem Fragebogen des Dokuments, an das es kommt, und legt
 * die Lesung ab. Fuer eine nachgereichte Seite vor dem Anhaengen (ADR 0446,
 * Punkt 11): so kennt `verbindungsreihe` ihre gedruckte Seitenzahl, und
 * `bringeLesungenInOrdnung` hat an ihr nichts mehr nachzulesen. Dieselben
 * Groessen wie dort: Art, Fragebogen, Station und feste Art des Kopfes.
 */
export async function liesMitDemFragebogenDesKopfes(
  angemeldet: Angemeldet,
  kopfId: string,
  blattId: string,
): Promise<{ ok: true } | { ok: false; grund: string }> {
  const { client, benutzerId } = angemeldet;
  const zeilen = await client.from('beleg').select('id, dokumentart, bestaetigte_art, erklaerte_art, datei_pfad, original_dateiname')
    .in('id', [kopfId, blattId]);
  if (zeilen.error || !zeilen.data) return { ok: false, grund: `Dokument ${kopfId}: ${zeilen.error?.message ?? 'nicht zu lesen'}` };
  const z = zeilen.data as unknown as (Pick<Zeile, 'id' | 'dokumentart' | 'bestaetigte_art' | 'datei_pfad' | 'original_dateiname'>
    & { erklaerte_art: string | null })[];
  const kopf = z.find((x) => x.id === kopfId);
  const blatt = z.find((x) => x.id === blattId);
  if (!kopf || !blatt) return { ok: false, grund: `Zu ${kopfId} oder ${blattId} gibt es nichts.` };
  const lesungen = await client.from('beleg_extraktion').select('herkunft, fehler, einordnung, erstellt_am')
    .eq('beleg_id', kopfId).order('erstellt_am', { ascending: true });
  if (lesungen.error) return { ok: false, grund: `Lesungen ${kopfId}: ${lesungen.error.message}` };
  const amKopf = (lesungen.data ?? []) as unknown as { herkunft: string; fehler: string | null; einordnung: unknown }[];
  const art = geltendeArtDesKopfes(kopf, amKopf);
  const bogen: Lesebogen | null = art === null ? null : schemaFuer(art);
  if (art === null || bogen === null) return { ok: false, grund: `${kopfId} hat keinen Fragebogen.` };
  const stufe = istVorauswahl(kopf.erklaerte_art) ? kopf.erklaerte_art : null;
  const feste = festeArtDesDokuments(art, [...amKopf].reverse().map((l) => l.einordnung));
  const neu = await liesNeu(angemeldet, blatt, art, bogen, stufe, feste);
  if (!neu.ok) return neu;
  const festgehalten = await halteFest(client, benutzerId, blattId, neu.verarbeitet, null, neu.aufrufe);
  return festgehalten.ok ? { ok: true } : { ok: false, grund: `Lesung ${blattId}: ${festgehalten.meldung}` };
}

/**
 * Verbindet zwei Dokumente derselben Station von Hand: das an `kopfId` und das
 * unter `mit`. Das Gegenstueck zum Aufteilen (ADR 0218). Issue #682.
 *
 * Seit ADR 0435 (Issue #1379) darf eines davon ein uebernommener Mietvertrag
 * sein, seit ADR 0446 auch eine uebernommene Rechnung. Es ist dann immer der Kopf, auch wenn an `mit` verbunden wird, und
 * die Blaetter des anderen tragen `NACHGEREICHT`: an ihnen haengt der
 * Nachtrag (`lib/server/nachtrag.ts`). Ein Dokument aus dem Eingang kommt
 * dabei zum Haus des Vertrags.
 *
 * Abgewiesen wird, bevor etwas geschrieben ist: ein Blatt statt eines Kopfes,
 * zwei Schritte oder zwei Haeuser, ein geprueftes oder uebernommenes Dokument,
 * und ein zweites, an dem schon Angaben des Vermieters stehen — an seinem
 * Kopf gingen sie verloren (Punkte 1 und 2).
 *
 * Der Kopf bleibt; die uebrigen Blaetter folgen nach der gedruckten
 * Seitenzahl (Punkt 3, `verbindungsreihe`). Die harten Grenzen sperren nicht,
 * sie stehen als Hinweise in der Antwort (Punkt 4). Geschrieben wird wie beim
 * Zusammenfuegen bedingt (`schreibeRunde`), und der Kopf traegt danach
 * `ZUSAMMENGEFUEGT`: kein spaeteres Zusammenfuegen fasst das Dokument an.
 * Neu gelesen wird nicht in dieser Anfrage; `nachzulesen` sagt, ob die
 * Oberflaeche das Lesen am Kopf anstossen muss (Punkt 5). Der Vermerk traegt
 * Signale und Grenzen an jeder Stelle (Punkt 6).
 */
export async function verbindeVonHand(
  angemeldet: Angemeldet,
  kopfId: string,
  rumpf: Record<string, unknown>,
  vermerk: Zusammenfuegevermerk,
): Promise<DokumenteVerbunden | Fehler> {
  const { client } = angemeldet;
  const mit = rumpf.mit;
  if (typeof mit !== 'string' || mit.trim() === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'mit');
  }
  if (mit === kopfId) return absage('rumpf_ungueltig', 'nicht_mit_sich_selbst', {}, 'mit');
  // Beide Kennungen gehen in einen Filter: nur in der Form einer Kennung, sonst
  // aenderte ein Komma die Abfrage, und eine andere Form endete als Serverfehler.
  const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!KENNUNG.test(mit)) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'mit');
  if (!KENNUNG.test(kopfId)) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  type Blattzeile = Zeile & { erklaerte_art: string | null };
  const lade = async (): Promise<Blattzeile[] | null> => {
    const r = await client.from('beleg').select(`${SPALTEN}, erklaerte_art`)
      .or(`id.eq.${kopfId},teil_von.eq.${kopfId},id.eq.${mit},teil_von.eq.${mit}`);
    return r.error || !r.data ? null : r.data as unknown as Blattzeile[];
  };
  const alle = await lade();
  if (alle === null) return fehler('serverfehler', 'Die beiden Dokumente waren nicht zu lesen.');

  // --- Was verbunden werden darf (Punkte 1 und 2) ----------------------------
  const vorneKopf = alle.find((z) => z.id === kopfId);
  const hintenKopf = alle.find((z) => z.id === mit);
  if (!vorneKopf || !hintenKopf) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (vorneKopf.teil_von !== null || hintenKopf.teil_von !== null) {
    // Derselbe Code wie beim Aufteilen an einem angehaengten Blatt (ADR 0218).
    return absage('zustand_unmoeglich', 'angehaengte_seite', {}, hintenKopf.teil_von !== null ? 'mit' : undefined);
  }
  // Ein uebernommener Mietvertrag ist immer der Kopf: an ihm haengt das
  // Mietverhaeltnis (ADR 0435, Punkt 2). Zwei uebernommene nie, und jedes
  // andere gepruefte Dokument wie bisher nicht.
  if (uebernommen(vorneKopf) && uebernommen(hintenKopf)) return gesperrt();
  const kopf = uebernommen(hintenKopf) ? hintenKopf : vorneKopf;
  const anhang = kopf === hintenKopf ? vorneKopf : hintenKopf;
  const nachgereicht = uebernommen(kopf);
  if (nachgereicht) {
    const nimmt = await nimmtNachgereichtes(client, kopf);
    if (nimmt !== null) return nimmt;
  }
  if ((vorneKopf.erklaerte_art ?? null) !== (hintenKopf.erklaerte_art ?? null)) {
    return fehler('rumpf_ungueltig', 'Die beiden Dokumente sind in verschiedenen Schritten hochgeladen. '
      + 'Verbunden wird nur innerhalb eines Schritts.', 'mit');
  }
  // Hat nur eines der beiden ein Objekt, kommt das andere dorthin (ADR 0524,
  // Issue #1777; wie seit ADR 0435 ein Blatt aus dem Eingang an einen
  // uebernommenen Vertrag). Nur zwei verschiedene Objekte sperren.
  const objektVorne = vorneKopf.objekt_id ?? null;
  const objektHinten = hintenKopf.objekt_id ?? null;
  if (objektVorne !== null && objektHinten !== null && objektVorne !== objektHinten) {
    return absage('rumpf_ungueltig', 'dokumente_verschiedene_objekte', {}, 'mit');
  }
  const gemeinsamesObjekt = objektVorne ?? objektHinten;
  const vorne = alle.filter((z) => z.id === kopf.id || z.teil_von === kopf.id);
  const hinten = alle.filter((z) => z.id === anhang.id || z.teil_von === anhang.id);
  // Am uebernommenen Vertrag ist der Kopf geprueft; gepruefte Blaetter
  // darf nur das neue Dokument nicht haben.
  if ((nachgereicht ? hinten : [...vorne, ...hinten]).some(uebernommen)) return gesperrt();
  // Der Vermerk aus einem Zusammenfuegen oder Abspalten ist keine Angabe des
  // Vermieters an diesem Dokument; alles andere schon.
  if (hinten.some((z) => traegtNutzerzustand(mitEntwurf({ ...z, anschluss_grund: null })))) {
    return fehler('rumpf_ungueltig', 'Am zweiten Dokument stehen schon Angaben von Ihnen, etwa ein Entwurf, eine Notiz '
      + 'oder eine bestätigte Art. Beim Verbinden gingen sie verloren.', 'mit');
  }

  // --- Reihenfolge und Hinweise (Punkte 3 und 4) ------------------------------
  const ids = [...vorne, ...hinten].map((z) => z.id);
  const lesungen = await inStuecken<Lesung>(
    client, 'id, beleg_id, herkunft, fehler, erstellt_am, rohantwort, gelesen, vorschlag, einordnung, einordnung_rohantwort',
    'beleg_id', ids,
  );
  if (lesungen === null) return fehler('serverfehler', 'Die Lesungen der beiden Dokumente waren nicht zu lesen.');
  const eigene = new Map<string, Lesung>();
  for (const l of lesungen) if (l.herkunft !== 'zusammengefuehrt' && l.fehler === null) eigene.set(l.beleg_id, l);
  const texte = new Map(ids.map((id) => [id, textAus(eigene.get(id))]));
  const reihe = verbindungsreihe(vorne, hinten, texte);

  const zeileVon = new Map<string, Zeile>(alle.map((z) => [z.id, z]));
  const blaetter = reihe.map((id): Grenzblatt & Signalblatt => {
    const z = zeileVon.get(id) as Zeile;
    const angaben = angabenDesBlatts(eigene.get(id)?.gelesen ?? null);
    const eingeordnet = artFuerGrenzen(eigene.get(id)?.einordnung);
    return {
      id, art: eingeordnet ?? z.dokumentart, lage: angaben.lage, etage: angaben.etage,
      text: texte.get(id) ?? '', objekt_id: z.objekt_id, jahr: angaben.jahr, briefdatum: angaben.briefdatum,
      datei: z.original_dateiname,
      aufgenommen_am: z.aufgenommen_am, erstellt_am: z.erstellt_am, mieter: angaben.mieter,
    };
  });
  const grenzen = grenzenDesStapels(blaetter);
  const hinweise = verbindungshinweise(grenzen, reihe, (id) => zeileVon.get(id)?.original_dateiname ?? 'ohne Namen');

  // --- Schreiben (Punkt 5) --------------------------------------------------------
  const erwartet = reihe.map((id) => seitenangabe(texte.get(id) || null)?.von ?? null).find((v) => v !== null) ?? null;
  // Ein schon angehaengtes Blatt behaelt seinen Grund (Migration 0034 haelt ihn
  // fuer spaetere Messungen fest); `VON_HAND_VERBUNDEN` traegt nur der Kopf
  // des hinteren Dokuments, die Stelle, an der der Vermieter verbunden hat.
  // Am uebernommenen Vertrag traegt jedes Blatt des neuen Dokuments
  // `NACHGEREICHT`, damit der Nachtrag weiss, welche Blaetter neu sind.
  const hintenIds = new Set(hinten.map((z) => z.id));
  const grundVon = (id: string) => (nachgereicht && hintenIds.has(id) ? NACHGEREICHT
    : (zeileVon.get(id)?.teil_von ?? null) !== null
      ? (zeileVon.get(id)?.anschluss_grund ?? null) : VON_HAND_VERBUNDEN);
  const ziele: Ziel[] = reihe.map((id, platz) => (platz === 0
    ? { id, teil_von: null, seite: 1, seitenzahl: reihe.length, seiten_erwartet: erwartet, anschluss_grund: ZUSAMMENGEFUEGT }
    : { id, teil_von: reihe[0], seite: platz + 1, seitenzahl: null, seiten_erwartet: null, anschluss_grund: grundVon(id) }));
  // Bedingt geschrieben, ein Durchgang. Hat ein anderer Anstoss dazwischen
  // geschrieben, wird abgesagt statt gegen ihn anzuschreiben: ein neuer Aufruf
  // prueft alles noch einmal, auch was sich inzwischen geaendert hat. Was
  // schon geschrieben war, bleibt, ohne Kette (wie `schreibeRunde` es haelt),
  // und derselbe Aufruf noch einmal macht es fertig.
  const r = await schreibeRunde(client, ziele, zeileVon, new Set());
  if (r.art === 'fehler') return fehler('serverfehler', `Verbinden: ${r.grund}`);
  if (r.art === 'konflikt') {
    // Ein neuer Aufruf prueft alles noch einmal; deshalb vorübergehend.
    return { ...fehler('serverfehler', 'Verbinden: die Dokumente haben sich dazwischen geändert'), voruebergehend: true };
  }

  // Die vereinigte Lesung des vorderen Kopfes gilt nur fuer seine bisherigen
  // Seiten. Bleibt sie stehen und ist sie juenger als jede eigene Lesung, gilt
  // das Dokument als fertig gelesen, und die neuen Seiten fehlen darin
  // (Durchsicht vom 2026-10-06). Weg damit; `bringeLesungenInOrdnung` bildet
  // sie aus allen Seiten neu oder sagt, was erst nachzulesen ist.
  // Das Objekt fuer jedes Blatt ohne, mit seiner Datei (`setzeObjekt`); die
  // angehaengten zuerst, der Kopf zuletzt.
  if (gemeinsamesObjekt !== null) {
    const ohne = [...vorne, ...hinten].filter((z) => (z.objekt_id ?? null) === null)
      .sort((a, b) => Number(a.id === reihe[0]) - Number(b.id === reihe[0]));
    for (const z of ohne) {
      const umgezogen = await setzeObjekt(angemeldet, z.id, z.datei_pfad, gemeinsamesObjekt);
      if (umgezogen !== null) return umgezogen;
    }
  }

  const veraltet = await client.from('beleg_extraktion').delete().eq('beleg_id', kopf.id).eq('herkunft', 'zusammengefuehrt');
  if (veraltet.error) return fehler('serverfehler', `Vereinigte Lesung ${kopf.id}: ${veraltet.error.message}`);

  const ordnung = await bringeLesungenInOrdnung(angemeldet, kopf.id, 0);
  const nachzulesen = !ordnung.ok || ordnung.offen > 0;
  await vermerk({
    vorne: vorne.map((z) => z.id), hinten: hinten.map((z) => z.id), ergebnis: reihe,
    // Nur Kennungen und Grenzen, kein Satz: ein Dateiname kann den Namen
    // eines Mieters tragen (wie `stapel.zusammengefuegt`, ADR 0278).
    hinweise: hinweise.map((h) => ({ blatt: h.blatt, seite: h.seite, grenze: h.grenze })),
    grenzen: grenzen as unknown as Json,
    gewichte_fassung: GEWICHTE_FASSUNG, nachzulesen, nachgereicht,
    fehler: ordnung.ok ? null : ordnung.meldung,
  });
  return { ok: true, kopf_id: kopf.id, blaetter: reihe, hinweise, nachzulesen, ...(nachgereicht ? { nachgereicht: true as const } : {}) };
}

/** Ob die angehaengten Blaetter eines Kopfes die Seiten 2 bis n tragen und der Kopf n. */
function hatLueckenloseSeiten(kopf: Zeile, zeilen: readonly Zeile[]): boolean {
  const seiten = zeilen.filter((z) => z.teil_von === kopf.id).map((z) => z.seite ?? 0).sort((a, b) => a - b);
  return seiten.every((n, i) => n === i + 2) && kopf.seitenzahl === seiten.length + 1;
}
