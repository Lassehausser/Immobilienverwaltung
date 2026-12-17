// Das Dokument an einen Mieter erzeugen und ablegen. ADR 0246, Migration 0072.
//
// Der Weg: der festgehaltene Stand einer Abrechnung, das Ergebnis eines
// Mietverhaeltnisses darin, die Stammdaten dazu -> die Angaben fuer das Blatt
// (`lib/ausgang/angaben.ts`) -> die Beschreibung (`lib/ausgang/
// betriebskostenabrechnung.ts`) -> das PDF (`pdf.ts`) -> die Ablage `ausgang`
// und eine Zeile in `ausgangsfassung`.
//
// **Hier entsteht nur ein Entwurf.** Er wird ersetzt, sooft er neu erzeugt
// wird, und bekommt keine Nummer; die Freigabe und alles danach ist ein
// eigener Schritt. Was freigegeben ist, haelt die Datenbank fest (0072).
//
// **Aus dem festgehaltenen Stand, nicht neu gerechnet.** Die Zahlen kommen aus
// `abrechnung.ergebnis_snapshot`; was dort steht, hat der Vermieter gesehen
// (ADR 0231). Die Route haelt den Stand vorher fest, wenn noetig.
//
// **Was fehlt, sagt der Server, statt etwas zu erfinden**: kein Zahlungskonto,
// keine Anschrift nach Auszug, ein Zeichen, das sich nicht drucken laesst.
// Dann entsteht kein Dokument, und die Antwort nennt alle Maengel auf einmal.

import { createHash } from 'node:crypto';
import { absage, fehler, mitUrsache, type Angemeldet } from './supabase.ts';
import { ladeAusgangsangaben } from './ausgangsangaben.ts';
import { anteilZehntausendstel, wirtschaftsjahr } from './abrechnung.ts';
import { entwurfGiltNochFuer, gibErgebnisFrei, leseKennung, vermerkeRechnungenDerAbrechnung } from './schnappschuss.ts';
import { heute } from './wiedererkennung.ts';
import { erzeugePdf } from './pdf.ts';
import { dateinameDerAbrechnung, dispositionskopf } from '../ausgang/dateiname.ts';
import { fristEnde, tage } from '../abrechnung/zeit.ts';
import { bezugText, fristhinweis, nichtDruckbarMangel } from '../ausgang/angaben.ts';
import {
  abrechnungsdokument, alsEntwurf, nichtDruckbar, STANDARDTEXT_OBEN, STANDARDTEXT_UNTEN,
  type Abrechnungsdokumentdaten,
} from '../ausgang/betriebskostenabrechnung.ts';
import type { Abrechnung } from '../abrechnung/abrechnung.ts';
import {
  VERSANDWEGE,
  type Ausgangsentwurf, type Ausgangsfassung, type Ausgangsliste, type Ausgangsmangel, type Ausgangsreihe,
  type AusgangsmaengelGefunden, type Fehler, type Fassungsfreigabe, type Versandweg,
} from '../vertrag.ts';
import { ohneGaragen } from '../garage.ts';

/** Der Bucket der Dokumente an Mieter (Migration 0072). */
export const AUSGANG = 'ausgang';

/**
 * Wo neben der Vorschau eines Entwurfs die Fassung ohne Vermerk liegt, die
 * mit der Freigabe gilt (ADR 0431). Nur der Server kennt diesen Pfad; die
 * Zeile zeigt bis zur Freigabe auf die Vorschau.
 */
export function freigabePfad(vorschauPfad: string): string {
  return vorschauPfad.replace(/\.pdf$/, '.freigabe.pdf');
}

/** Nach wie vielen Tagen eine Nachzahlung faellig ist. Vorschlag, ungeprueft. */
const ZAHLUNGSZIEL_TAGE = 30;

export type Entwurfsantwort = Ausgangsentwurf | AusgangsmaengelGefunden | Fehler;

const SPALTEN = 'id, art, mietverhaeltnis_id, zeitraum_von, zeitraum_bis, zustand, fassung, '
  + 'pruefsumme, groesse_bytes, erstellt_am, freigegeben_am, versendet_am, versandweg, datei_pfad';

function alsFassung(z: Record<string, unknown>): Ausgangsfassung {
  return {
    id: String(z.id),
    art: 'betriebskostenabrechnung',
    mietverhaeltnis_id: String(z.mietverhaeltnis_id),
    zeitraum_von: String(z.zeitraum_von),
    zeitraum_bis: String(z.zeitraum_bis),
    zustand: z.zustand as Ausgangsfassung['zustand'],
    fassung: (z.fassung as number | null) ?? null,
    pruefsumme: String(z.pruefsumme),
    groesse_bytes: Number(z.groesse_bytes),
    erstellt_am: String(z.erstellt_am),
    freigegeben_am: (z.freigegeben_am as string | null) ?? null,
    versendet_am: (z.versendet_am as string | null) ?? null,
    versandweg: (z.versandweg as Ausgangsfassung['versandweg']) ?? null,
  };
}

/**
 * Die Absage mit allen Maengeln: `maengel` als Saetze, wie seit ADR 0246, und
 * daneben dieselben mit Kennung (ADR 0316, Punkt 1).
 */
function maengel(gefunden: Ausgangsmangel[]): AusgangsmaengelGefunden {
  return {
    ...absage('angaben_unvollstaendig', 'dokument_nicht_erzeugbar', {}),
    code: 'angaben_unvollstaendig',
    maengel: gefunden.map((m) => m.satz),
    maengel_mit_art: gefunden,
  };
}

const zeile = (...teile: Array<string | null | undefined>) => teile.map((t) => (t ?? '').trim()).filter(Boolean).join(' ');

/**
 * Erzeugt den Entwurf des Dokuments fuer ein Mietverhaeltnis aus einem
 * festgehaltenen Stand und legt ihn ab. Ein vorhandener Entwurf derselben
 * Reihe wird ersetzt, samt Datei.
 */
export async function erzeugeEntwurf(
  angemeldet: Angemeldet,
  abrechnungId: string,
  mietverhaeltnisId: string,
): Promise<Entwurfsantwort> {
  const { client, benutzerId } = angemeldet;

  const stand = await client.from('abrechnung')
    .select('id, objekt_id, zeitraum_von, zeitraum_bis, status, ergebnis_snapshot')
    .eq('id', abrechnungId).maybeSingle();
  if (stand.error) return fehler('serverfehler', `Abrechnung lesen: ${stand.error.message}`);
  if (!stand.data) return absage('abrechnung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'abrechnung' });
  if (stand.data.status === 'ersetzt') {
    return absage('zustand_unmoeglich', 'abrechnung_im_zustand', { zustand: 'ersetzt' });
  }
  const ergebnis = stand.data.ergebnis_snapshot as unknown as Abrechnung | null;
  const meins = ergebnis?.jeMietverhaeltnis?.find((m) => m.mietverhaeltnisId === mietverhaeltnisId);
  if (!ergebnis || !meins) {
    return absage('position_nicht_gefunden', 'nicht_in_der_abrechnung', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis');
  }
  const zeitraum = { von: String(stand.data.zeitraum_von), bis: String(stand.data.zeitraum_bis) };
  const objektId = String(stand.data.objekt_id);

  const datum = heute();
  // Profil, Haus, Mietverhaeltnis, Mieter und was davon fehlt: dieselbe
  // Pruefung, die Schritt 1 der Abrechnung als Hinweis zeigt (ADR 0369,
  // Punkt 3). Hier sperrt sie.
  const [angaben, einheiten] = await Promise.all([
    ladeAusgangsangaben(angemeldet, objektId, [mietverhaeltnisId], datum),
    client.from('einheit').select('id, bezeichnung, miteigentumsanteil, nutzungsart').eq('objekt_id', objektId),
  ]);
  if ('code' in angaben) return angaben;
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  const meinMv = angaben.mietverhaeltnisse.get(mietverhaeltnisId);
  if (!meinMv) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis');
  const verhaeltnis = meinMv.zeile;
  const o = angaben.objekt;
  const wohnungsanschrift = angaben.wohnungsanschrift;
  const p = angaben.profil;
  const konto = angaben.konto;
  const an = meinMv.empfaenger;
  if (!p || !konto || !an.ok) return maengel(meinMv.maengel);

  // Die Miteigentumsanteile, wie sie in den Stammdaten stehen (ADR 0232).
  const einheit = einheiten.data.find((e) => String(e.id) === String(verhaeltnis.einheit_id));
  const mea = {
    // Ohne die Garagen, wie in der Abrechnung (ADR 0346).
    gesamt: ohneGaragen(einheiten.data).reduce((s, e) => s + anteilZehntausendstel(e.miteigentumsanteil as string | number | null), 0),
    wohnung: anteilZehntausendstel((einheit?.miteigentumsanteil as string | number | null) ?? null),
    haus: anteilZehntausendstel((o.miteigentumsanteile_gesamt as string | number | null) ?? null),
  };
  const zeitraumTage = tage(zeitraum);

  const nutzungVon = String(verhaeltnis.beginn) > zeitraum.von ? String(verhaeltnis.beginn) : zeitraum.von;
  const ende = (verhaeltnis.ende as string | null) ?? null;
  const nutzungBis = ende !== null && ende < zeitraum.bis ? ende : zeitraum.bis;

  const bisher = await zuletztVersendet(angemeldet, mietverhaeltnisId, zeitraum);
  if (bisher !== null && 'ok' in bisher) return bisher;
  const ersetzt = bisher ? bisher.datum : null;

  const daten: Abrechnungsdokumentdaten = {
    absender: {
      name: p.anzeigename,
      anschrift: [
        zeile(p.rechnungsadresse.strasse, p.rechnungsadresse.hausnummer),
        zeile(p.rechnungsadresse.plz, p.rechnungsadresse.ort),
      ].filter(Boolean),
      kontakt: [p.telefon, p.email_weitere].filter((t): t is string => Boolean(t && t.trim())),
    },
    empfaenger: { namen: an.namen, anschrift: an.anschrift },
    datum,
    objekt: { bezeichnung: String(o.bezeichnung ?? '') },
    // Ohne Anschrift: die steht beim Empfaenger und beim Objekt (ADR 0371, Punkt 7).
    einheit: { bezeichnung: String(einheit?.bezeichnung ?? meins.bezeichnung) },
    abrechnungszeitraum: zeitraum,
    nutzungszeitraum: { von: nutzungVon, bis: nutzungBis },
    tage: { zeitraum: zeitraumTage, genutzt: meins.tage },
    // Alle Zeilen des Stands, auch die, an denen der Mieter 0,00 € traegt,
    // und die nicht umlagefaehigen: `inhalt` haelt fest, woraus gesetzt
    // wurde. Was davon gedruckt wird, entscheidet `gruppen()` (#433, #568).
    zeilen: meins.zeilen.map((z) => ({
      bezeichnung: z.bezeichnung,
      schluessel: z.schluessel,
      gesamtCent: z.betragGesamtCent,
      vorwegabzugCent: z.vorwegabzugCent,
      umgelegtCent: z.umgelegtCent,
      anteilCent: z.anteilCent,
      bezug: bezugText({
        schluessel: z.schluessel,
        gesamt: z.bezugGesamt,
        wohnung: z.bezugWohnung,
        personenSkala: ergebnis.personenSkala,
        zeitraumTage,
        miteigentum: mea,
        // Eine Direktzuordnung an mehrere Einheiten (ADR 0357).
        ...(z.anteileHerkunft !== undefined ? { anteileHerkunft: z.anteileHerkunft } : {}),
        ...(z.anteilHundertstelProzent !== undefined ? { anteilHundertstelProzent: z.anteilHundertstelProzent } : {}),
        ...(z.anteileBezeichnung !== undefined ? { anteileBezeichnung: z.anteileBezeichnung } : {}),
      }),
      ...(z.vorwegZugeordnet ? { vorwegZugeordnet: true } : {}),
      // Der Mietvertrag vereinbart sie nicht (ADR 0433, Punkt 7; #1685).
      ...(z.nichtUmgelegtCent !== undefined ? { nichtUmgelegt: true } : {}),
      ...(z.nachZwischenablesung ? { nachZwischenablesung: true } : {}),
      // Die Lohnkosten nach § 35a (ADR 0379), wie der Rechenkern sie gerechnet hat.
      ...(z.lohnkostenAnteilCent !== undefined && z.lohnkostenGesamtCent !== undefined
        ? { lohnkosten: { gesamtCent: z.lohnkostenGesamtCent, anteilCent: z.lohnkostenAnteilCent, art: z.lohnart ?? '' } }
        : {}),
    })),
    summeCent: meins.summeCent,
    vorauszahlungBetriebskostenCent: meins.vorauszahlungBetriebskostenCent,
    vorauszahlungHeizkostenCent: meins.vorauszahlungHeizkostenCent,
    vorauszahlungCent: meins.vorauszahlungCent,
    ...(meins.vorauszahlungGeleistetCent !== undefined
      ? { vorauszahlungGeleistetCent: meins.vorauszahlungGeleistetCent } : {}),
    ergebnisCent: meins.ergebnisCent,
    ...(meins.lohnkostenJeArt ? { lohnkostenJeArt: meins.lohnkostenJeArt.map((x) => ({ ...x })) } : {}),
    // Die Lohnkosten, die der Messdienst fuer diese Wohnung druckt (ADR 0403), wie der Kern sie zugeordnet hat.
    ...(meins.lohnkostenMessdienst ? { lohnkostenMessdienst: meins.lohnkostenMessdienst.map((x) => ({ ...x })) } : {}),
    zahlungskonto: { iban: konto.iban, inhaber: konto.inhaber_gedruckt },
    texte: { oben: STANDARDTEXT_OBEN, unten: STANDARDTEXT_UNTEN },
    ersetzt,
    zahlungszielTage: ZAHLUNGSZIEL_TAGE,
  };

  const zeichen = nichtDruckbar(daten);
  if (zeichen.length) {
    return maengel([nichtDruckbarMangel(zeichen)]);
  }

  // Zwei Dateien aus denselben Angaben (ADR 0431): die Vorschau mit dem Wort
  // ENTWURF, die der Vermieter sieht und deren Pruefsumme die Zeile traegt,
  // und daneben die Fassung ohne Vermerk, die mit der Freigabe gilt. Die
  // Beschreibung je Datei neu, weil pdfmake sie beim Setzen veraendert (pdf.ts).
  const bytes = await erzeugePdf(alsEntwurf(abrechnungsdokument(daten)));
  const ohneVermerk = await erzeugePdf(abrechnungsdokument(daten));
  const pruefsumme = createHash('sha256').update(bytes).digest('hex');
  const pfad = `${benutzerId}/abrechnung/${zeitraum.von}/${mietverhaeltnisId}/${pruefsumme.slice(0, 16)}.pdf`;

  // Liegt unter einem Pfad schon eine Datei, hat sie dieselbe Pruefsumme,
  // also denselben Inhalt -- ein zweiter Aufruf in derselben Sekunde. Dann
  // gilt sie; ueberschreiben duerfte ohnehin niemand.
  const ablegen = async (wohin: string, was: Buffer) => {
    const abgelegt = await client.storage.from(AUSGANG)
      .upload(wohin, was, { contentType: 'application/pdf', upsert: false });
    const schonDa = Boolean(abgelegt.error && /exists|duplicate/i.test(abgelegt.error.message));
    return { schonDa, fehlt: abgelegt.error && !schonDa ? abgelegt.error.message : null };
  };
  const vorschau = await ablegen(pfad, bytes);
  const fassung = vorschau.fehlt ? null : await ablegen(freigabePfad(pfad), ohneVermerk);
  if (vorschau.fehlt || fassung?.fehlt) {
    if (fassung && !vorschau.schonDa) await client.storage.from(AUSGANG).remove([pfad]);
    return mitUrsache(
      absage('ablage_gescheitert', 'abrechnungsdokument_nicht_gespeichert', {}),
      `Dokument ablegen: ${vorschau.fehlt ?? fassung?.fehlt}`,
    );
  }

  const felder = {
    abrechnung_id: abrechnungId,
    datei_pfad: pfad,
    pruefsumme,
    groesse_bytes: bytes.byteLength,
    inhalt: JSON.parse(JSON.stringify(daten)),
    erstellt_am: new Date().toISOString(),
  };

  const vorher = await client.from('ausgangsfassung').select('id, datei_pfad')
    .eq('art', 'betriebskostenabrechnung').eq('mietverhaeltnis_id', mietverhaeltnisId)
    .eq('zeitraum_von', zeitraum.von).eq('zeitraum_bis', zeitraum.bis).eq('zustand', 'entwurf')
    .maybeSingle();
  if (vorher.error) return fehler('serverfehler', `Entwurf lesen: ${vorher.error.message}`);

  const geschrieben = vorher.data
    ? await client.from('ausgangsfassung').update(felder).eq('id', vorher.data.id).eq('zustand', 'entwurf')
      .select(SPALTEN).single()
    : await client.from('ausgangsfassung').insert({
      ...felder,
      benutzer_id: benutzerId,
      art: 'betriebskostenabrechnung',
      mietverhaeltnis_id: mietverhaeltnisId,
      zeitraum_von: zeitraum.von,
      zeitraum_bis: zeitraum.bis,
    }).select(SPALTEN).single();
  if (geschrieben.error) {
    // Die Dateien liegen, die Zeile nicht: aufraeumen, damit nichts verwaist --
    // ausser eine lag schon vorher da und gehoert einer anderen Zeile.
    const weg = [...(vorschau.schonDa ? [] : [pfad]), ...(fassung?.schonDa ? [] : [freigabePfad(pfad)])];
    if (weg.length) await client.storage.from(AUSGANG).remove(weg);
    return fehler('serverfehler', `Entwurf speichern: ${geschrieben.error.message}`);
  }
  // Die Dateien des ersetzten Entwurfs gehen erst, wenn die neue Zeile steht.
  // Scheitert das, liegen Dateien ohne Zeile im Ordner des Kontos; das
  // Zuruecksetzen findet sie (konto.ts), und sonst stoeren sie niemanden.
  if (vorher.data && vorher.data.datei_pfad !== pfad) {
    const alt = String(vorher.data.datei_pfad);
    await client.storage.from(AUSGANG).remove([alt, freigabePfad(alt)]);
  }

  const hinweis = fristhinweis({
    fristEnde: fristEnde(zeitraum.bis), heute: datum, ergebnisCent: meins.ergebnisCent, bisherCent: bisher?.ergebnisCent ?? null,
  });
  const offen = await freigegebenOhneVersand(angemeldet, mietverhaeltnisId, zeitraum);
  if (offen !== null && 'ok' in offen) return offen;
  return {
    ok: true,
    fassung: alsFassung(geschrieben.data as unknown as Record<string, unknown>),
    hinweise: hinweis ? [hinweis] : [],
    offen_ob_versendet: offen,
  };
}

/**
 * Die juengste freigegebene Fassung derselben Reihe, deren Versand nicht
 * eingetragen ist, oder null. Ob der Mieter sie hat, weiss die Software
 * nicht; die Oberflaeche fragt einmal nach (ADR 0243, in 0246 weitergefuehrt).
 */
async function freigegebenOhneVersand(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  zeitraum: { von: string; bis: string },
): Promise<{ fassung_id: string; fassung: number; datum: string } | null | Fehler> {
  const gelesen = await angemeldet.client.from('ausgangsfassung').select('id, fassung, inhalt')
    .eq('art', 'betriebskostenabrechnung').eq('mietverhaeltnis_id', mietverhaeltnisId)
    .eq('zeitraum_von', zeitraum.von).eq('zeitraum_bis', zeitraum.bis)
    .eq('zustand', 'geprueft').order('fassung', { ascending: false }).limit(1);
  if (gelesen.error) return fehler('serverfehler', `Fassungen lesen: ${gelesen.error.message}`);
  const z = gelesen.data[0];
  if (!z) return null;
  const datum = (z.inhalt as { datum?: unknown } | null)?.datum;
  return { fassung_id: String(z.id), fassung: Number(z.fassung), datum: typeof datum === 'string' ? datum : '' };
}

/**
 * Die zuletzt versendete Fassung dieser Reihe -- das Datum, das auf ihrem
 * Blatt stand, und ihr Ergebnis --, oder null, wenn der Mieter noch keine
 * bekommen hat. ADR 0243, in 0246 weitergefuehrt.
 */
async function zuletztVersendet(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  zeitraum: { von: string; bis: string },
): Promise<{ datum: string; ergebnisCent: number | null } | null | Fehler> {
  const gelesen = await angemeldet.client.from('ausgangsfassung').select('inhalt, versendet_am')
    .eq('art', 'betriebskostenabrechnung').eq('mietverhaeltnis_id', mietverhaeltnisId)
    .eq('zeitraum_von', zeitraum.von).eq('zeitraum_bis', zeitraum.bis)
    .not('versendet_am', 'is', null)
    .order('fassung', { ascending: false }).limit(1);
  if (gelesen.error) return fehler('serverfehler', `Fassungen lesen: ${gelesen.error.message}`);
  const letzte = gelesen.data[0];
  if (!letzte) return null;
  const inhalt = letzte.inhalt as { datum?: unknown; ergebnisCent?: unknown } | null;
  return {
    datum: typeof inhalt?.datum === 'string' ? inhalt.datum : String(letzte.versendet_am),
    ergebnisCent: typeof inhalt?.ergebnisCent === 'number' ? inhalt.ergebnisCent : null,
  };
}

/** Die Datei einer Fassung, zum Ansehen oder Herunterladen. */
export async function ladeFassungsdatei(
  angemeldet: Angemeldet,
  fassungId: string,
): Promise<{ ok: true; bytes: ArrayBuffer; dateiname: string; disposition: string } | Fehler> {
  // Eine Kennung, die keine uuid ist, gibt es nicht -- und die Datenbank
  // antwortete sonst mit einem Typfehler statt mit "nicht gefunden".
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fassungId)) {
    return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  }
  const gelesen = await angemeldet.client.from('ausgangsfassung')
    .select('datei_pfad, zeitraum_von, zeitraum_bis, fassung, zustand, mietverhaeltnis_id, inhalt').eq('id', fassungId).maybeSingle();
  if (gelesen.error) return fehler('serverfehler', `Fassung lesen: ${gelesen.error.message}`);
  if (!gelesen.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const datei = await angemeldet.client.storage.from(AUSGANG).download(String(gelesen.data.datei_pfad));
  if (datei.error || !datei.data) {
    return fehler('serverfehler', `Dokument laden: ${datei.error?.message ?? 'leer'}`);
  }
  const f = gelesen.data;
  const dateiname = dateinameDerAbrechnung({
    ...(await namensteileDerFassung(angemeldet, String(f.mietverhaeltnis_id), f.inhalt)),
    zeitraum: { von: String(f.zeitraum_von), bis: String(f.zeitraum_bis) },
    stand: f.zustand === 'entwurf' ? { entwurf: true } : { entwurf: false, fassung: Number(f.fassung ?? 1) },
  });
  return {
    ok: true,
    bytes: await datei.data.arrayBuffer(),
    dateiname,
    disposition: dispositionskopf('inline', dateiname),
  };
}

/**
 * Anschrift, Lage und Familiennamen fuer den Dateinamen (ADR 0508), so wie
 * sie heute im Konto stehen. Was die Datenbank nicht hergibt, kommt aus dem,
 * was auf dem Blatt steht (`inhalt`): Haus und Wohnung, wie gedruckt, und
 * statt der Familiennamen nichts. Am Namen scheitert kein Herunterladen.
 */
async function namensteileDerFassung(
  angemeldet: Angemeldet,
  mietverhaeltnisId: string,
  inhalt: unknown,
): Promise<{ anschrift: string; lage: string; nachnamen: string[] }> {
  const { client } = angemeldet;
  const blatt = (inhalt ?? {}) as { objekt?: { bezeichnung?: unknown }; einheit?: { bezeichnung?: unknown } };
  const text = (w: unknown) => (typeof w === 'string' ? w.trim() : '');
  let anschrift = text(blatt.objekt?.bezeichnung);
  let lage = text(blatt.einheit?.bezeichnung);
  let nachnamen: string[] = [];

  const mv = await client.from('mietverhaeltnis').select('einheit_id').eq('id', mietverhaeltnisId).maybeSingle();
  const einheit = mv.data
    ? await client.from('einheit').select('bezeichnung, objekt_id').eq('id', String(mv.data.einheit_id)).maybeSingle()
    : null;
  if (einheit?.data) {
    lage = text(einheit.data.bezeichnung) || lage;
    const o = await client.from('objekt').select('bezeichnung, strasse, hausnummer')
      .eq('id', String(einheit.data.objekt_id)).maybeSingle();
    if (o.data) {
      const strasse = [text(o.data.strasse), text(o.data.hausnummer)].filter(Boolean).join(' ');
      anschrift = text(o.data.strasse) ? strasse : (text(o.data.bezeichnung) || anschrift);
    }
  }
  const paare = await client.from('mietverhaeltnis_mieter').select('mieter_id').eq('mietverhaeltnis_id', mietverhaeltnisId);
  const ids = (paare.data ?? []).map((p) => String(p.mieter_id));
  if (ids.length > 0) {
    const personen = await client.from('mieter').select('id, vorname, nachname').in('id', ids);
    const je = new Map((personen.data ?? []).map((p) => [String(p.id), text(p.nachname) || text(p.vorname)]));
    nachnamen = ids.map((id) => je.get(id) ?? '').filter(Boolean);
  }
  return { anschrift, lage, nachnamen };
}

// --- Liste, Freigabe, Versand ---------------------------------------------------

/**
 * Die Fassungen einer Abrechnung je Mietverhaeltnis. `roh` ist ein Stand oder
 * `objekt:jahr`; gelesen wird ueber den Zeitraum und die Mietverhaeltnisse
 * des Objekts, denn eine Fassung ueberlebt den Stand, aus dem sie kam.
 */
export async function listeFassungen(angemeldet: Angemeldet, roh: string): Promise<Ausgangsliste | Fehler> {
  const { client } = angemeldet;
  const kennung = leseKennung(roh);
  if (!kennung) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'id');

  let objektId: string;
  let zeitraum: { von: string; bis: string };
  if (kennung.art === 'stand') {
    const stand = await client.from('abrechnung').select('objekt_id, zeitraum_von, zeitraum_bis')
      .eq('id', kennung.abrechnungId).maybeSingle();
    if (stand.error) return fehler('serverfehler', `Abrechnung lesen: ${stand.error.message}`);
    if (!stand.data) return absage('abrechnung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'abrechnung' });
    objektId = String(stand.data.objekt_id);
    zeitraum = { von: String(stand.data.zeitraum_von), bis: String(stand.data.zeitraum_bis) };
  } else {
    const objekt = await client.from('objekt').select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag')
      .eq('id', kennung.objektId).maybeSingle();
    if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
    if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
    objektId = String(objekt.data.id);
    zeitraum = wirtschaftsjahr(objekt.data.wirtschaftsjahr_beginn_monat, objekt.data.wirtschaftsjahr_beginn_tag, kennung.jahr);
  }

  const einheiten = await client.from('einheit').select('id').eq('objekt_id', objektId);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  const mvs = einheiten.data.length
    ? await client.from('mietverhaeltnis').select('id').in('einheit_id', einheiten.data.map((e) => e.id))
    : { data: [], error: null };
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  const ids = (mvs.data ?? []).map((m) => String(m.id));
  if (ids.length === 0) return { ok: true, zeitraum, reihen: [] };

  const fassungen = await client.from('ausgangsfassung').select(SPALTEN)
    .eq('art', 'betriebskostenabrechnung').in('mietverhaeltnis_id', ids)
    .eq('zeitraum_von', zeitraum.von).eq('zeitraum_bis', zeitraum.bis);
  if (fassungen.error) return fehler('serverfehler', `Fassungen lesen: ${fassungen.error.message}`);

  const je = new Map<string, Ausgangsreihe>();
  for (const roh of fassungen.data as unknown as Record<string, unknown>[]) {
    const f = alsFassung(roh);
    const reihe = je.get(f.mietverhaeltnis_id) ?? { mietverhaeltnis_id: f.mietverhaeltnis_id, entwurf: null, fassungen: [] };
    if (f.zustand === 'entwurf') reihe.entwurf = f;
    else reihe.fassungen.push(f);
    je.set(f.mietverhaeltnis_id, reihe);
  }
  for (const r of je.values()) r.fassungen.sort((a, b) => (b.fassung ?? 0) - (a.fassung ?? 0));
  return { ok: true, zeitraum, reihen: [...je.values()] };
}

/**
 * Die Fassung ohne Vermerk neben der Vorschau eines Entwurfs, mit der
 * Pruefsumme, die der Server selbst bildet (ADR 0431). null, wenn es keine
 * gibt: ein Entwurf von vor 0431 geht frei, wie er ist.
 */
async function ladeOhneVermerk(
  angemeldet: Angemeldet,
  vorschauPfad: string,
): Promise<{ pfad: string; pruefsumme: string; groesse: number } | null | Fehler> {
  const pfad = freigabePfad(vorschauPfad);
  if (pfad === vorschauPfad) return null;
  const ablage = angemeldet.client.storage.from(AUSGANG);
  try {
    // Unterscheidet „liegt nicht da“ (400, 404) von jedem anderen Fehler, der wirft.
    const da = await ablage.exists(pfad);
    if (!da.data) return null;
  } catch (e) {
    return fehler('serverfehler', `Fassung ohne Vermerk suchen: ${e instanceof Error ? e.message : String(e)}`);
  }
  const datei = await ablage.download(pfad);
  if (datei.error || !datei.data) {
    return fehler('serverfehler', `Fassung ohne Vermerk laden: ${datei.error?.message ?? 'leer'}`);
  }
  const bytes = Buffer.from(await datei.data.arrayBuffer());
  return { pfad, pruefsumme: createHash('sha256').update(bytes).digest('hex'), groesse: bytes.byteLength };
}

/**
 * Gibt einen Entwurf frei. Regel 8: das ist eine Handlung des Vermieters, und
 * sie gilt genau der Datei, die er gesehen hat -- `pruefsumme` muss die der
 * abgelegten Datei sein, sonst wird nichts gesetzt.
 *
 * Was dabei geschieht, in dieser Reihenfolge:
 * 1. Der Stand muss noch da sein. Ist er ersetzt worden, weil sich die Zahlen
 *    geaendert haben, steht `abrechnung_id` auf null, und der Entwurf zeigt
 *    nicht mehr, was gilt; er wird neu erzeugt. Ist er noch ein Entwurf, wird
 *    neu gerechnet: kommt etwas anderes heraus, gilt dasselbe (Issue #701).
 * 2. Ist der Stand noch ein Entwurf, wird das Ergebnis dieses Mietverhaeltnisses
 *    dort abgehakt, wie es der Haken im Abschluss bisher tat (ADR 0066): der
 *    Haken am PDF ersetzt ihn, statt neben ihm zu stehen (ADR 0246, offener
 *    Punkt dort).
 * 3. Die Fassung bekommt die naechste Nummer der Reihe und verweist auf die
 *    juengste freigegebene, die nicht ersetzt ist. Diese wird danach ersetzt.
 * 4. Die Zeile zeigt danach auf die Datei ohne Vermerk, die beim Erstellen
 *    neben der Vorschau abgelegt wurde, und die Vorschau geht (ADR 0431).
 */
export async function gibFassungFrei(
  angemeldet: Angemeldet,
  fassungId: string,
  pruefsumme: unknown,
): Promise<Fassungsfreigabe | Fehler> {
  const { client } = angemeldet;
  if (typeof pruefsumme !== 'string' || !/^[0-9a-f]{64}$/.test(pruefsumme)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'pruefsumme');
  }
  const gelesen = await client.from('ausgangsfassung')
    .select('id, art, mietverhaeltnis_id, zeitraum_von, zeitraum_bis, zustand, pruefsumme, abrechnung_id, inhalt, datei_pfad')
    .eq('id', fassungId).maybeSingle();
  if (gelesen.error) return fehler('serverfehler', `Fassung lesen: ${gelesen.error.message}`);
  if (!gelesen.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const f = gelesen.data;
  if (f.zustand !== 'entwurf') {
    return absage('bereits_freigegeben', 'dokument_schon_freigegeben', {});
  }
  if (f.pruefsumme !== pruefsumme) {
    return absage('stand_geaendert', 'stand_geaendert', { gegenstand: 'dokument' });
  }
  if (!f.abrechnung_id) {
    return absage('stand_geaendert', 'zahlen_seit_erzeugen_geaendert', {});
  }

  // Mit allem, was `entwurfGiltNochFuer` braucht: so liest die Freigabe den
  // Stand einmal statt zweimal (Issue #1194).
  const stand = await client.from('abrechnung')
    .select('id, objekt_id, zeitraum_von, status, ergebnis_snapshot, engine_version')
    .eq('id', f.abrechnung_id).maybeSingle();
  if (stand.error) return fehler('serverfehler', `Abrechnung lesen: ${stand.error.message}`);
  if (!stand.data || stand.data.status === 'ersetzt') {
    return absage('stand_geaendert', 'zahlen_seit_erzeugen_geaendert', {});
  }
  // Gelesen, bevor irgendetwas gesetzt wird: scheitert es, bleibt alles, wie es war.
  const ohneVermerk = await ladeOhneVermerk(angemeldet, String(f.datei_pfad));
  if (ohneVermerk !== null && 'ok' in ohneVermerk) return ohneVermerk;
  let gerechnet: string[] | undefined;
  if (stand.data.status === 'entwurf') {
    // Der Entwurf muss noch tragen, was jetzt herauskommt: wurde nach dem
    // Erzeugen ein Beleg berichtigt und hat niemand festgehalten, steht er
    // noch da, und mit ihm das Dokument mit den alten Zahlen (Issue #701).
    const gilt = await entwurfGiltNochFuer(angemeldet, stand.data);
    if (!gilt.ok) return gilt;
    if (!gilt.gilt) {
      return absage('stand_geaendert', 'zahlen_seit_erzeugen_geaendert', {});
    }
    gerechnet = gilt.ungeprueft_uebernommen;
    const abgehakt = await gibErgebnisFrei(angemeldet, String(f.abrechnung_id), String(f.mietverhaeltnis_id), true);
    if (!abgehakt.ok) return abgehakt;
  }

  const reihe = await client.from('ausgangsfassung').select('id, fassung, zustand, versendet_am, inhalt')
    .eq('art', f.art).eq('mietverhaeltnis_id', f.mietverhaeltnis_id)
    .eq('zeitraum_von', f.zeitraum_von).eq('zeitraum_bis', f.zeitraum_bis)
    .neq('zustand', 'entwurf').order('fassung', { ascending: false });
  if (reihe.error) return fehler('serverfehler', `Fassungen lesen: ${reihe.error.message}`);
  const naechste = (reihe.data[0]?.fassung ?? 0) + 1;
  const vorgaenger = reihe.data.find((z) => z.zustand !== 'ersetzt') ?? null;

  const freigegeben = await client.from('ausgangsfassung').update({
    zustand: 'geprueft',
    fassung: naechste,
    freigegeben_am: new Date().toISOString(),
    vorgaenger_id: vorgaenger ? vorgaenger.id : null,
    ...(ohneVermerk
      ? { datei_pfad: ohneVermerk.pfad, pruefsumme: ohneVermerk.pruefsumme, groesse_bytes: ohneVermerk.groesse }
      : {}),
  }).eq('id', fassungId).eq('zustand', 'entwurf').select(SPALTEN).maybeSingle();
  if (freigegeben.error) return fehler('serverfehler', `Freigabe setzen: ${freigegeben.error.message}`);
  if (!freigegeben.data) {
    // Zwischen Lesen und Setzen war ein anderer Aufruf schneller: die Fassung
    // ist schon freigegeben oder entfernt. Bis zum 2026-10-21 mit `.single()`,
    // und das kam als Serverfehler an (offene Frage an PR #1269).
    const nun = await client.from('ausgangsfassung').select('zustand').eq('id', fassungId).maybeSingle();
    return mitUrsache(
      nun.data
        ? absage('bereits_freigegeben', 'dokument_schon_freigegeben', {})
        : absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' }),
      `Fassung zwischen Lesen und Setzen geändert: jetzt ${nun.data?.zustand ?? 'nicht mehr da'}.`,
    );
  }

  if (vorgaenger) {
    const abgeloest = await client.from('ausgangsfassung').update({ zustand: 'ersetzt' }).eq('id', vorgaenger.id);
    if (abgeloest.error) return fehler('serverfehler', `Vorgaenger ablösen: ${abgeloest.error.message}`);
  }
  // Die Vorschau gilt nicht mehr. Scheitert das Entfernen, bleibt eine Datei
  // ohne Zeile im Ordner des Kontos, wie beim Ersetzen eines Entwurfs.
  if (ohneVermerk) await client.storage.from(AUSGANG).remove([String(f.datei_pfad)]);

  // Mit dem Dokument geht der Betrag hinaus: die ohne Karte uebernommenen
  // Rechnungen dieser Abrechnung sind damit geprueft (ADR 0315, Folge vom
  // 2026-10-10). Nach der Freigabe und nicht davor: eine gescheiterte
  // bestaetigt nichts. Nur, solange der Stand ein Entwurf ist: dann ist oben
  // geprueft, dass er noch traegt, was herauskommt. Ein schon freigegebener
  // Stand hat seine Rechnungen mit `gibFrei` vermerkt, und eine spaeter
  // hinzugekommene stuende nicht in seinen Zahlen (Durchsicht, Befund 3).
  // Mit dem Ergebnis von eben, ohne zweites Rechnen (Issue #1194).
  const rechnungenGeprueft = stand.data.status === 'entwurf'
    ? await vermerkeRechnungenDerAbrechnung(angemeldet, String(f.abrechnung_id), gerechnet) : [];

  // Der Fristhinweis noch einmal, an der Stelle, an der entschieden wird.
  const inhalt = f.inhalt as { ergebnisCent?: unknown } | null;
  const zuletzt = reihe.data.find((z) => z.versendet_am !== null);
  const bisher = (zuletzt?.inhalt as { ergebnisCent?: unknown } | null)?.ergebnisCent;
  const hinweis = typeof inhalt?.ergebnisCent === 'number'
    ? fristhinweis({
      fristEnde: fristEnde(String(f.zeitraum_bis)), heute: heute(),
      ergebnisCent: inhalt.ergebnisCent, bisherCent: typeof bisher === 'number' ? bisher : null,
    })
    : null;

  return {
    ok: true,
    fassung: alsFassung(freigegeben.data as unknown as Record<string, unknown>),
    abgeloest: vorgaenger ? String(vorgaenger.id) : null,
    hinweise: hinweis ? [hinweis] : [],
    rechnungen_geprueft: rechnungenGeprueft,
  };
}

/**
 * Traegt den Versand einer freigegebenen Fassung ein: den Tag und, wenn er
 * mitkommt, den Weg (ADR 0494: der Weg ist freiwillig, der Tag Pflicht). Nur
 * aus `geprueft`, nie fuer einen Entwurf oder eine ersetzte Fassung; der Tag
 * liegt nicht in der Zukunft und nicht vor der Freigabe.
 */
export async function traegeVersandEin(
  angemeldet: Angemeldet,
  fassungId: string,
  eingabe: unknown,
): Promise<{ ok: true; fassung: Ausgangsfassung } | Fehler> {
  const roh = (eingabe ?? {}) as { versendet_am?: unknown; versandweg?: unknown };
  const tag = roh.versendet_am;
  // Im Rundlauf statt nur `Date.parse`: das nimmt den 31.02. an und macht den
  // 03.03. daraus, und Postgres lehnte den Tag dann als Serverfehler ab.
  if (typeof tag !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(tag) || Number.isNaN(Date.parse(`${tag}T00:00:00Z`))
    || new Date(`${tag}T00:00:00Z`).toISOString().slice(0, 10) !== tag) {
    return absage('rumpf_ungueltig', 'kein_datum', { angabe: 'versandtag' }, 'versendet_am');
  }
  // Fehlt der Weg oder ist er null, bleibt er leer. Ein anderer Wert als die
  // bekannten Wege ist kein fehlender Weg, sondern eine kaputte Anfrage.
  if (roh.versandweg !== undefined && roh.versandweg !== null && !VERSANDWEGE.includes(roh.versandweg as Versandweg)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'versandweg');
  }
  const weg = (roh.versandweg ?? null) as Versandweg | null;
  if (tag > heute()) {
    return absage('angaben_unvollstaendig', 'versand_in_zukunft', {}, 'versendet_am');
  }

  const gelesen = await angemeldet.client.from('ausgangsfassung').select('zustand, freigegeben_am')
    .eq('id', fassungId).maybeSingle();
  if (gelesen.error) return fehler('serverfehler', `Fassung lesen: ${gelesen.error.message}`);
  if (!gelesen.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (gelesen.data.zustand !== 'geprueft') {
    return fehler(
      'zustand_unmoeglich',
      gelesen.data.zustand === 'entwurf'
        ? 'Ein Entwurf wird erst freigegeben, dann verschickt.'
        : gelesen.data.zustand === 'versendet'
          ? 'Der Versand ist schon eingetragen.'
          : 'Diese Fassung ist durch eine neuere ersetzt und wird nicht mehr verschickt.',
    );
  }
  if (gelesen.data.freigegeben_am && tag < String(gelesen.data.freigegeben_am).slice(0, 10)) {
    return absage('angaben_unvollstaendig', 'versand_vor_freigabe', {}, 'versendet_am');
  }

  const gesetzt = await angemeldet.client.from('ausgangsfassung')
    .update({ zustand: 'versendet', versendet_am: tag, versandweg: weg })
    .eq('id', fassungId).eq('zustand', 'geprueft').select(SPALTEN).single();
  if (gesetzt.error) return fehler('serverfehler', `Versand eintragen: ${gesetzt.error.message}`);
  return { ok: true, fassung: alsFassung(gesetzt.data as unknown as Record<string, unknown>) };
}
