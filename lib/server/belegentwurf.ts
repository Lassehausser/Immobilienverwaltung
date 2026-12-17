// Der Entwurf einer Rechnung auf dem Server. ADR 0255, Issue #580.
//
// Wer auf der Rechnungsseite ohne den Haken „Geprüft“ speichert, behaelt seine
// Angaben: hier, am Beleg, in `beleg.entwurf` (Migration 0079). Er findet sie
// wieder, auch an einem anderen Geraet, und die Rechnungsliste sieht an
// `entwurf_geaendert_am`, dass die Pruefung angefangen ist.
//
// **Ein Entwurf zaehlt nie.** Diese Datei schreibt und liest nur die beiden
// Spalten des Entwurfs. Keine Kostenzeile entsteht, keine Spalte des Kopfes
// aendert sich, und kein Leser der Abrechnung, der Finanzen oder der Pruefung
// waehlt die Spalte aus (ADR 0052; gehalten von tests/belegentwurf.test.ts).
//
// **Er verschwindet von selbst**, wenn er nicht mehr gebraucht wird: beim
// Bestaetigen raeumt ihn ein Ausloeser weg, gleich auf welchem der sechs Wege
// ein Beleg auf geprueft geht, und beim Entfernen geht er mit der Zeile.
//
// **Dazu das Objekt aus der Anschrift** (Issue #716, ADR 0294): an einem
// ungeprueften Beleg ohne Objekt rechnet das Lesen des Entwurfs die Erkennung
// neu, wie der Vorschlag eines Vertrags oder einer Abrechnung bei jedem Laden.
// Bis dahin stand sie nur in der Antwort auf das Lesen, und wer die Rechnung
// spaeter oeffnete, sah nicht mehr, dass mehrere Objekte in Frage kamen. Seit
// Issue #794 rechnet die Liste der Dokumente dasselbe nach derselben Regel.
//
// **Dazu, ob die vorbelegte Rechnung durchweg klar gelesen ist** (Issue #793,
// ADR 0306): `vorbelegung.unklar`. Bis dahin bildete die Oberflaeche das
// selbst aus den Fundstellen; die Regel steht jetzt in lib/lesezustand.ts.
//
// **Die Messdienstabrechnung wird neu gerechnet, sobald das Objekt
// feststeht** (ADR 0324, Punkt 8, Issue #685). Bis zum 2026-10-07 fragte die
// Vorbelegung die Wohnungen nur, wenn der Beleg schon unter einem Objekt
// stand, und das tat er erst nach dem Bestaetigen. Jetzt nimmt sie das Objekt
// am Beleg, sonst das, das die Seite beim Lesen nennt (`objekt_id`), sonst
// das, das die Anschrift sicher erkennen laesst. Dazu die Mieter des Hauses:
// ihr Name findet die Wohnung, wo die Bezeichnung es nicht tut.
//
// **Dazu an einer Hausgeldabrechnung der Vorschlag „nicht umlegen“** (ADR 0360,
// Issue #858): ergibt die Zeile Abrechnungsdienst fuer die ganze Gemeinschaft
// auf den Cent die Verbrauchserfassung der Messdienstabrechnung desselben
// Hauses, steht das an der Zeile, in der Vorbelegung wie im Entwurf. Die
// Regel ist rein und steht in lib/abrechnungsdienst.ts; hier steht, woher die
// Messdienstabrechnungen kommen. Beantwortet wird dabei nichts.

import { absage, fehler, type Angemeldet } from './supabase.ts';
import { behalteQuellen, formeEntwurf } from '../belegentwurf.ts';
import { alsMonat, leistungszeitraumDerLesung, zahlungsfrage, type Zahlungsfrage } from '../abfluss.ts';
import {
  aufDieEinzigeEinheit, messdienstvorbelegungAus, vorbelegungAus, type Belegkopf, type Messdienstbestand,
  type Rechnungsbestand,
} from '../belegvorbelegung.ts';
import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import { istVorauswahl } from '../beleg/weiche.ts';
import {
  namenAus, nummeriereZeilen, paketzeilenAus, type GepruefterBeleg, type GeprueftesPaket, type Paketzeile, type RohMessdienst,
} from '../beleg/pruefung.ts';
import { mitGemessenerKopfstelle, mitLesung, unklaresDerArt, unklaresDerRechnung, zustandAusFundstelle, type ZweiteQuelle } from '../lesezustand.ts';
import { abgeschnitteneSeiten, bloeckeDer, quelleDesLieferanten } from '../zweite-quelle.ts';
import { aufDemPapierAbgeschnitten } from '../papierkante.ts';
import { suchform } from '../suche.ts';
import { derselbeLieferant, nummernAus, wortlautform, type GemerkteRechnung, type Gemerktes } from '../gemerkte-kostenart.ts';
import { satzZu } from '../meldungen.ts';
import type { Fundstelle } from '../beleg/bloecke.ts';
import { dokumentaufbau } from './blatt.ts';
import { ladeGemerkteNamen } from './bekannte-namen.ts';
import { lohnzeilenAus, mitLohnLesung, type Lohnzeile } from '../messdienstlohn.ts';
import {
  dokumenttext, istKostenbeleg, istNullbetragsunterlage, ladeObjektzeilen, lesungFuerDenTextJeBlatt,
  objektfrageAus, objektfrageUnbekannt, type Dokumenttext, type LesungZurWahl, type Objektfrage, type Textlesung,
} from './belege.ts';
import { belegfundstellen } from './belegfundstellen.ts';
import { juengsteLesung } from './feldabgleich.ts';
import { ladeMietverhaeltnisseMitMietern } from './mietername.ts';
import type {
  Belegentwurf, BelegentwurfStand, Belegvorbelegung, Dokumentart, EntwurfAbgewiesen, Fehler, NichtUmlegenVorschlag,
} from '../vertrag.ts';
import { ohneGaragen } from '../garage.ts';
import { zeitraeumeJeMieterImObjekt, type Mieterzeitraum } from '../mieterzeitraeume.ts';
import {
  ABRECHNUNGSDIENST, nichtUmlegenVorschlag, type GelesenerGesamtposten, type GelesenerUnterposten, type Messdienstkandidat,
} from '../abrechnungsdienst.ts';
import { deuteKostenart } from '../beleg/zuordnung.ts';
import { betragVomBlattZuCent } from '../geld-text.ts';
import type { RohPosition } from '../beleg/pruefung.ts';
import type { Json } from '../database.types.ts';
import { laufenderMonat } from './heute.ts';
import { ladeVertragsbestand } from './umlagevereinbarung.ts';
import { brauchtEigeneKlausel, mitVertragslage, vertragslageDerPositionen } from '../vertragsklausel.ts';
import { antwortDerPosition } from '../klaerung.ts';
import { rueckfrageErlassenFuer } from './selbst-gewaehlt.ts';
import { kostenartenDerAbrechnungszeile, type Vorjahresblatt } from '../vorjahr-kostenart.ts';
import { anschriftDerAbrechnung, erkanntesObjekt, imArchiv } from '../fremde-abrechnung.ts';
import { erkenneHaus, hauskandidatenAus } from './wiedererkennung.ts';
import type { GepruefteEigeneAbrechnung } from '../beleg/pruefung.ts';

export type { BelegentwurfStand, Belegvorbelegung, EntwurfAbgewiesen };


/** Was die Seite beim Lesen des Entwurfs mitgeben kann. ADR 0324, Punkt 8. */
export type Entwurfswahl = {
  /**
   * Das Objekt, das die Seite gewaehlt oder vorgewaehlt hat, solange es am
   * Beleg noch keines gibt. Die Vorbelegung einer Messdienstabrechnung nimmt
   * dann dessen Wohnungen. Ein fremdes oder unbekanntes zaehlt nicht.
   */
  objekt_id?: string | null;
};

/**
 * Den Entwurf eines Belegs lesen. Ohne Entwurf ist `entwurf` null, und an
 * einem ungeprueften, gelesenen Kostenbeleg steht dann die Vorbelegung aus der
 * Lesung in `vorbelegung` (ADR 0261).
 */
export async function liesBelegentwurf(
  angemeldet: Angemeldet,
  belegId: string,
  wahl: Entwurfswahl = {},
): Promise<BelegentwurfStand | Fehler> {
  const zeile = await angemeldet.client.from('beleg')
    // Eine einzige Zeichenkette: aus ihr leitet der Client die Typen ab.
    .select('id, entwurf, entwurf_geaendert_am, objekt_id, lieferant, rechnungsnummer, rechnungsdatum, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, bruttobetrag_cent, nettobetrag_cent, notiz, vom_nutzer_geprueft, teil_von, erklaerte_art, bestaetigte_art, geltende_art')
    .eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Entwurf lesen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  const geaendert = (zeile.data.entwurf_geaendert_am as string | null) ?? null;
  const { vorschlag_objekt: erkannt, ...objektwahlOhneFrage } = await objektwahlFuer(
    angemeldet, belegId, zeile.data as Record<string, unknown>,
  );
  const frage = await frageFuerDieWahl(angemeldet, belegId, zeile.data as Record<string, unknown>, wahl.objekt_id ?? null);
  const objektwahl = frage === null ? objektwahlOhneFrage : { ...objektwahlOhneFrage, zahlungsfrage: frage };
  if (zeile.data.entwurf === null || zeile.data.entwurf === undefined) {
    const objekt = await objektFuerDieVorbelegung(
      angemeldet, (zeile.data.objekt_id as string | null) ?? null, wahl.objekt_id ?? null, erkannt?.objekt_id ?? null,
    );
    const vorbelegung = await vorbelegungFuer(angemeldet, belegId, zeile.data as Record<string, unknown>, objekt);
    if (!vorbelegung.ok) return vorbelegung;
    const haus = vorbelegung.vorbelegung?.entwurf.objekt_id ?? objekt?.id ?? (zeile.data.objekt_id as string | null) ?? null;
    const [zeitraeume, umlegbarkeit] = await Promise.all([
      vorbelegung.vorbelegung === null ? null : mieterzeitraeumeFuer(
        angemeldet, vorbelegung.vorbelegung.entwurf.objekt_id ?? objekt?.id ?? null, vorbelegung.vorbelegung.entwurf.positionen,
      ),
      umlegbarkeitAmEntwurf(angemeldet, belegId, haus),
    ]);
    return {
      ok: true, beleg_id: belegId, entwurf: null, geaendert_am: null, unlesbar: null,
      vorbelegung: vorbelegung.vorbelegung, ...objektwahl,
      ...(zeitraeume !== null ? { mieterzeitraeume: zeitraeume } : {}),
      ...umlegbarkeit,
    };
  }

  // Durch dieselbe Form wie beim Speichern. Gespeichert wurde er in ihr; passt
  // er nicht mehr, hat sich die Form seither geaendert, und dann wird das
  // gesagt statt eine Angabe zu liefern, die nicht zum Vertrag passt.
  const geformt = formeEntwurf(zeile.data.entwurf);
  if (!geformt.ok) {
    return { ok: true, beleg_id: belegId, entwurf: null, geaendert_am: geaendert, unlesbar: geformt.maengel, vorbelegung: null, ...objektwahl };
  }
  // Das Haus: das des Entwurfs, sonst das am Beleg, das gewaehlte oder das
  // erkannte, wie bei der Vorbelegung. Erst gefragt, wenn es gebraucht wird.
  const amBeleg = (zeile.data.objekt_id as string | null) ?? null;
  const nichtUmlegen = await nichtUmlegenImEntwurf(
    angemeldet, belegId, zeile.data as Record<string, unknown>, geformt.entwurf,
    async () => geformt.entwurf.objekt_id ?? (await objektFuerDieVorbelegung(
      angemeldet, amBeleg, wahl.objekt_id ?? null, erkannt?.objekt_id ?? null,
    ))?.id ?? null,
  );
  // Die Betraege je Einheit mit ihrer Lesung, wo der Entwurf ihre Quellen
  // haelt (Issue #1177), und die Zeitraeume je Mieter am Haus des Entwurfs,
  // sonst am Beleg (#1178, Punkt 5). Kein gewaehltes oder erkanntes Haus:
  // dort sind die Wohnungen, nach denen sich eine Zeile teilt, noch nicht
  // festgelegt.
  const [entwurf, zeitraeume, umlegbarkeit] = await Promise.all([
    lesungImEntwurf(angemeldet, belegId, geformt.entwurf),
    mieterzeitraeumeFuer(angemeldet, geformt.entwurf.objekt_id ?? amBeleg, geformt.entwurf.positionen),
    umlegbarkeitAmEntwurf(angemeldet, belegId, geformt.entwurf.objekt_id ?? amBeleg),
  ]);
  // Die Vertragsfrage auch am gespeicherten Entwurf (ADR 0495, Punkt 3;
  // Durchsicht 2 zu A3): sonst kaeme sie beim Wiederoeffnen nicht mehr, und
  // eine Rohrreinigung mit „umlagefaehig“ ginge ungefragt auf die Mieter.
  const haus = geformt.entwurf.objekt_id ?? amBeleg;
  const lagen = haus !== null && geformt.entwurf.positionen.some((p) => brauchtEigeneKlausel(p.kostenart_code))
    ? vertragslageDerPositionen(geformt.entwurf.positionen, await ladeVertragsbestand(angemeldet, haus),
      geformt.entwurf.rechnungsdatum, umlegbarkeit.einzige_einheit !== null)
    : [];
  // Nur, wo ein Vorschlag steht: ohne fehlt das Feld, wie an der Zeile der
  // Vorbelegung.
  return {
    ok: true, beleg_id: belegId, entwurf, geaendert_am: geaendert, unlesbar: null, vorbelegung: null,
    ...(nichtUmlegen.some((v) => v !== null) ? { nicht_umlegen: nichtUmlegen } : {}), ...objektwahl,
    ...(zeitraeume !== null ? { mieterzeitraeume: zeitraeume } : {}),
    ...(lagen.some((l) => l !== null) ? { vertragslage: lagen } : {}),
    ...umlegbarkeit,
  };
}

/**
 * Was die Maske zur Umlegbarkeit wissen muss und nicht selbst zaehlt
 * (ADR 0495, Punkt 5; ADR 0496, Punkt 1): die eine Einheit des Objekts, und
 * die Kostenarten, deren Rueckfrage an diesem Beleg entfaellt, wenn der
 * Vermieter sie waehlt.
 */
async function umlegbarkeitAmEntwurf(
  angemeldet: Angemeldet,
  belegId: string,
  objektId: string | null,
): Promise<{ einzige_einheit: string | null; rueckfrage_erlassen: string[] }> {
  const [einzige, erlassen] = await Promise.all([
    einzigeEinheitDes(angemeldet, objektId),
    rueckfrageErlassenFuer(angemeldet.client, belegId),
  ]);
  return { einzige_einheit: einzige, rueckfrage_erlassen: erlassen };
}

/**
 * Ob sich der Betrag einer Position je Mieter teilen kann: nur bei Betraegen
 * je Einheit, also beim Schluessel `externe_abrechnung` oder wo schon Betraege
 * je Einheit stehen (ADR 0291). Sonst braucht niemand die Zeitraeume, und es
 * wird nicht gefragt.
 */
function teiltSichJeMieter(p: { umlageschluessel: string | null; betraege_je_einheit?: readonly unknown[] | null }): boolean {
  return p.umlageschluessel === 'externe_abrechnung' || (p.betraege_je_einheit?.length ?? 0) > 0;
}

/**
 * Je Position die Mietverhaeltnisse jeder Einheit im Leistungszeitraum, auf
 * ihn beschnitten (ADR 0291, #1178 Punkt 5). Null ohne Objekt, ohne eine
 * Position, die sich je Mieter teilen kann (dann ohne Abfrage), wenn an
 * keiner Position ein Mietverhaeltnis im Zeitraum liegt,
 * oder wenn die Datenbank nicht antwortet: daran haengt nichts, was
 * angehalten werden muesste, und die Maske kann dieselbe Funktion selbst
 * rufen (lib/rechnen.ts).
 */
async function mieterzeitraeumeFuer(
  angemeldet: Angemeldet,
  objektId: string | null,
  positionen: ReadonlyArray<{
    leistungszeitraum_von: string | null; leistungszeitraum_bis: string | null;
    umlageschluessel: string | null; betraege_je_einheit?: readonly unknown[] | null;
  }>,
): Promise<Array<Record<string, Mieterzeitraum[]>> | null> {
  if (objektId === null || !positionen.some(teiltSichJeMieter)) return null;
  const { client } = angemeldet;
  const einheiten = await client.from('einheit').select('id').eq('objekt_id', objektId);
  if (einheiten.error || !einheiten.data) return null;
  const ids = (einheiten.data as { id: string }[]).map((e) => e.id);
  if (ids.length === 0) return null;
  const mvs = await client.from('mietverhaeltnis').select('id, einheit_id, beginn, ende').in('einheit_id', ids);
  if (mvs.error || !mvs.data) return null;
  const zeilen = mvs.data as { id: string; einheit_id: string; beginn: string; ende: string | null }[];
  const jeEinheit = ids.map((id) => ({
    id,
    mietverhaeltnisse: zeilen.filter((m) => m.einheit_id === id)
      .map((m) => ({ id: m.id, beginn: String(m.beginn), ende: m.ende ?? null })),
  }));
  const raus = positionen.map((p) => zeitraeumeJeMieterImObjekt(jeEinheit, {
    von: p.leistungszeitraum_von, bis: p.leistungszeitraum_bis,
  }));
  // Wie `nicht_umlegen`: steht an keiner Position etwas, fehlt das Feld.
  return raus.some((r) => Object.keys(r).length > 0) ? raus : null;
}

/**
 * Die Frage nach dem Monat fuer das gewaehlte Haus (#1191, B13-A), nach
 * derselben Regel wie in der Liste der Belege (`zahlungsfrage`). Nur ohne Haus
 * am Beleg und fuer ein Haus, das die Datenbank diesem Konto zeigt; sonst
 * null, und das Feld fehlt. Gefragt wird hier immer: ob die Seite die Frage
 * stellt, sagt die Liste.
 */
async function frageFuerDieWahl(
  angemeldet: Angemeldet,
  belegId: string,
  b: Record<string, unknown>,
  gewaehlt: string | null,
): Promise<Zahlungsfrage | null> {
  if (gewaehlt === null || (b.objekt_id ?? null) !== null) return null;
  const haus = await angemeldet.client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag').eq('id', gewaehlt).maybeSingle();
  if (haus.error || !haus.data) return null;
  const beginn = { monat: Number(haus.data.wirtschaftsjahr_beginn_monat) || 1, tag: Number(haus.data.wirtschaftsjahr_beginn_tag) || 1 };
  const lesung = await juengsteLesung(angemeldet.client, belegId);
  const vorschlag = lesung !== null && 'id' in lesung ? lesung.vorschlag : null;
  return zahlungsfrage(
    {
      zahlungsdatum: (b.zahlungsdatum as string | null) ?? null,
      bezahltImMonat: alsMonat(b.bezahlt_im_monat),
      bezahltImJahr: (b.bezahlt_im_jahr as number | null) ?? null,
      rechnungsdatum: (b.rechnungsdatum as string | null) ?? null,
      belegart: (b.geltende_art as string | null) ?? null,
      leistungszeitraum: leistungszeitraumDerLesung(vorschlag),
    },
    beginn, gewaehlt, true, laufenderMonat(),
  );
}

/**
 * Welches Objekt die Anschrift erkennen laesst, neu gerechnet aus dem, was die
 * Lesung abgelegt hat. Issue #716, ADR 0294.
 *
 * Nur an einem ungeprueften Kopf ohne Objekt, sonst nichts (die Felder
 * fehlen). Gerechnet wird mit derselben Regel wie beim Lesen
 * (`vorschlagAusText`) und gegen den Bestand von heute: ein Objekt, das
 * seither angelegt oder berichtigt wurde, zaehlt mit. Der Text sind die
 * Seiten aller Blaetter des Dokuments und die gelesenen Werte am Kopf. Eine
 * E-Rechnung hat keine Seiten, und ihr XML wird nicht abgelegt; dort reichen
 * die gelesenen Werte oft nicht, und `objekt_erkennung` ist null, wenn gar
 * kein Text da ist. Null heisst also "nichts zu erkennen", nicht "passt zu
 * keinem Objekt".
 *
 * Seit Issue #794 mit derselben Regel wie die Liste der Dokumente
 * (`objektfrageAus`), und dazu `objekt_fall` und `gelesene_anschrift`. Seitdem
 * fehlen die Felder nicht mehr, wenn die Datenbank nicht antwortet: dann ist
 * es `unbekannt`.
 */
async function objektwahlFuer(
  angemeldet: Angemeldet,
  belegId: string,
  b: Record<string, unknown>,
): Promise<Omit<Objektfrage, 'vorschlag_objekt'> & { vorschlag_objekt?: Objektfrage['vorschlag_objekt'] }
  | { vorschlag_objekt?: undefined }> {
  if (b.vom_nutzer_geprueft || (b.teil_von ?? null) !== null || (b.objekt_id ?? null) !== null) return {};
  // Antwortet die Datenbank nicht, ist es `unbekannt`, wie in der Liste.
  const dokument = await textDerLesungen(angemeldet, belegId);
  const zeilen = dokument === null ? null
    // Ohne Text wird der Bestand gar nicht erst gelesen.
    : dokument.text.trim() === '' && dokument.gelesen === null ? [] : await ladeObjektzeilen(angemeldet);
  const f = dokument === null || zeilen === null ? objektfrageUnbekannt()
    : objektfrageAus(dokument.text, dokument.gelesen, zeilen, dokument.objekt_anschrift);
  // Der Vorschlag geht nicht an die Seite (die Felder dort sind die aus
  // #716 und #794), aber an die Vorbelegung (ADR 0324, Punkt 8).
  return {
    objekt_erkennung: f.objekt_erkennung, passende_objekte: f.passende_objekte,
    objekt_fall: f.objekt_fall, gelesene_anschrift: f.gelesene_anschrift,
    vorschlag_objekt: f.objekt_fall === 'sicher' ? f.vorschlag_objekt : null,
  };
}

/** Das Objekt, dessen Wohnungen die Vorbelegung nimmt, und woher es kommt. ADR 0324, Punkt 8. */
type ObjektDerVorbelegung = { id: string; aus: 'beleg' | 'gewaehlt' | 'erkannt' } | null;

/**
 * Das Objekt am Beleg, sonst das gewaehlte, sonst das sicher erkannte.
 *
 * Das gewaehlte zaehlt nur, wenn es eines des Vermieters ist: die
 * Zugriffsregel liefert ein fremdes nicht, und ein unbekanntes faellt so
 * ebenfalls weg. Antwortet die Datenbank nicht, zaehlt es nicht; eine Absage
 * wegen einer Vorbelegung waere schlimmer als keine Vorbelegung.
 */
async function objektFuerDieVorbelegung(
  angemeldet: Angemeldet,
  amBeleg: string | null,
  gewaehlt: string | null,
  erkannt: string | null,
): Promise<ObjektDerVorbelegung> {
  if (amBeleg !== null) return { id: amBeleg, aus: 'beleg' };
  if (gewaehlt !== null && gewaehlt.trim() !== '') {
    const da = await angemeldet.client.from('objekt').select('id').eq('id', gewaehlt).maybeSingle();
    if (!da.error && da.data) return { id: gewaehlt, aus: 'gewaehlt' };
  }
  return erkannt !== null ? { id: erkannt, aus: 'erkannt' } : null;
}

/**
 * Der Text eines Dokuments aus seinen abgelegten Lesungen, nach derselben
 * Regel wie in der Liste (`lesungFuerDenTextJeBlatt`, `dokumenttext`). Null,
 * wenn die Datenbank nicht antwortet.
 */
export async function textDerLesungen(
  angemeldet: Angemeldet,
  kopfId: string,
): Promise<Dokumenttext | null> {
  const { client } = angemeldet;
  const blaetter = await client.from('beleg').select('id, seite').or(`id.eq.${kopfId},teil_von.eq.${kopfId}`);
  if (blaetter.error || !blaetter.data) return null;
  const liste = blaetter.data as { id: string; seite: number | null }[];
  const lesungen = await client.from('beleg_extraktion')
    .select('id, beleg_id, fehler, modell, rohantwort, einordnung_rohantwort, einordnung, erstellt_am')
    .in('beleg_id', liste.map((z) => z.id)).order('erstellt_am', { ascending: true });
  if (lesungen.error || !lesungen.data) return null;
  const zeilen = lesungen.data as unknown as (LesungZurWahl & Textlesung)[];
  const gewaehlt = lesungFuerDenTextJeBlatt(zeilen);
  const jeBlatt = new Map<string, Textlesung>();
  for (const z of zeilen) if (gewaehlt.get(z.beleg_id) === z.id) jeBlatt.set(z.beleg_id, z);
  return dokumenttext(liste, jeBlatt, kopfId);
}

/**
 * Den Entwurf speichern. Ersetzt den vorigen ganz.
 *
 * Nur am Kopf eines Dokuments und nur, solange es nicht bestaetigt ist. Ein
 * bestaetigter Beleg traegt seine Zahlen; wer daran wieder arbeiten will,
 * nimmt die Bestaetigung zurueck (ADR 0021), und das ist ein eigener Schritt
 * mit eigener Sperre (`nimmBestaetigungZurueck`). Ihn hier nebenbei zu gehen,
 * hiesse, dass ein Speichern Kostenzeilen loescht.
 *
 * **Die Form zuerst, auch am bestaetigten Beleg.** Ein Entwurf, der die Form
 * nicht hat, bekommt 422, bevor nach dem Beleg gefragt wird; erst ein
 * stimmiger bekommt 409 `bereits_bestaetigt`. Darauf steht die Reihenfolge
 * der Seite: erst speichern, nur nach 409 die Bestaetigung zuruecknehmen und
 * noch einmal speichern. So loescht ein Entwurf, den der Server nicht annaehme,
 * nie die Kostenzeilen. Wer die Reihenfolge hier umstellt, bricht das.
 */
export async function speichereBelegentwurf(
  angemeldet: Angemeldet,
  belegId: string,
  roh: unknown,
): Promise<BelegentwurfStand | EntwurfAbgewiesen | Fehler> {
  const geformt = formeEntwurf(roh);
  if (!geformt.ok) {
    return {
      ...absage('rumpf_ungueltig', 'anfrage_ungeformt', {}),
      code: 'rumpf_ungueltig',
      maengel: geformt.maengel,
    };
  }

  const { client } = angemeldet;
  const beleg = await client.from('beleg')
    .select('id, teil_von, vom_nutzer_geprueft, entwurf').eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg nachschlagen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  if (beleg.data.teil_von !== null) {
    return absage('zustand_unmoeglich', 'angehaengte_seite', {});
  }
  if (beleg.data.vom_nutzer_geprueft) return bestaetigt();

  // Die Quellen der Betraege je Einheit bleiben, wo die Seite sie nicht
  // mitschickt (Issue #1177). Ist der gespeicherte Entwurf nicht mehr lesbar,
  // gibt es keine zu behalten.
  const bisher = beleg.data.entwurf === null || beleg.data.entwurf === undefined ? null : formeEntwurf(beleg.data.entwurf);
  const entwurf = behalteQuellen(geformt.entwurf, bisher?.ok ? bisher.entwurf : null);

  const geaendert = new Date().toISOString();
  // `vom_nutzer_geprueft = false` auch in der Bedingung: wird der Beleg
  // zwischen Lesen und Schreiben bestaetigt, trifft das Schreiben nichts, und
  // die Antwort sagt es, statt einen Entwurf neben die Zahlen zu legen. Die
  // Datenbank haelt dasselbe noch einmal als Bedingung (Migration 0079).
  const gesetzt = await client.from('beleg')
    .update({ entwurf, entwurf_geaendert_am: geaendert })
    .eq('id', belegId).eq('vom_nutzer_geprueft', false)
    .select('id').maybeSingle();
  if (gesetzt.error) return fehler('serverfehler', `Entwurf speichern: ${gesetzt.error.message}`);
  if (!gesetzt.data) return bestaetigt();

  // Ausschnitt und Lesezustand der Betraege je Einheit kaemen nur mit
  // Lesung und Seiten, also mit weiteren Abfragen; die Antwort traegt sie
  // deshalb nicht, erst das Lesen (Issue #1177).
  return {
    ok: true, beleg_id: belegId, entwurf, geaendert_am: geaendert,
    unlesbar: null, vorbelegung: null,
  };
}

/**
 * Den Entwurf verwerfen. Gibt es keinen, geschieht nichts. Die Antwort ist die
 * des Lesens danach: ohne Entwurf gilt wieder die Vorbelegung (ADR 0261,
 * Punkt 2), und die Seite bekommt sie, ohne noch einmal zu fragen.
 */
export async function verwirfBelegentwurf(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<BelegentwurfStand | Fehler> {
  const gesetzt = await angemeldet.client.from('beleg')
    .update({ entwurf: null, entwurf_geaendert_am: null })
    .eq('id', belegId)
    .select('id').maybeSingle();
  if (gesetzt.error) return fehler('serverfehler', `Entwurf verwerfen: ${gesetzt.error.message}`);
  if (!gesetzt.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  return liesBelegentwurf(angemeldet, belegId);
}

function bestaetigt(): Fehler {
  return fehler(
    'bereits_bestaetigt',
    'Diese Rechnung ist als geprüft gespeichert. Nehmen Sie die Bestätigung zurück, '
      + 'bevor Sie einen Entwurf speichern.',
  );
}

// --- Die Vorbelegung aus der Lesung, ADR 0261 ------------------------------
//
// Issue #584. Was die Lesung schon weiss, steht im Formular, statt
// abgetippt zu werden. Gebildet hier und nicht in der Oberflaeche: die
// Umrechnung in Cent ist beim Lesen geschehen (`betragCent`), die Kostenart
// kommt aus der Wortliste, und die Wahl des Betrags ist eine Regel
// (ADR 0045, die Oberflaeche rechnet nie).
//
// **Ein Vorschlag, der nichts bestaetigt.** Hier wird nichts geschrieben.
// Zahlen macht nur die Bestaetigung (harte Regel 8). Die Regel selbst ist
// rein und steht in lib/belegvorbelegung.ts; hier steht, wann sie gilt.

/** Eine Art aus einer Spalte, oder null. */
function artAus(wert: unknown): Dokumentart | null {
  return typeof wert === 'string' && istDokumentart(wert) ? wert : null;
}

/**
 * Die Vorbelegung zu einem Beleg ohne Entwurf, oder null.
 *
 * Nur am Kopf, nur ungeprueft, und nur an einem Kostenbeleg nach derselben
 * Regel wie die Rechnungsliste (`istKostenbeleg`, mit der Unterlage ueber
 * 0,00 Euro aus ADR 0260). Ein bestaetigter Beleg traegt seine Positionen,
 * und die gelten (Punkt 2).
 */
async function vorbelegungFuer(
  angemeldet: Angemeldet,
  belegId: string,
  b: Record<string, unknown>,
  objekt: ObjektDerVorbelegung = null,
): Promise<{ ok: true; vorbelegung: Belegvorbelegung | null } | Fehler> {
  if (b.vom_nutzer_geprueft || (b.teil_von ?? null) !== null) return { ok: true, vorbelegung: null };

  const lesung = await juengsteLesung(angemeldet.client, belegId);
  if (lesung !== null && 'ok' in lesung) return lesung;
  const g = lesung?.vorschlag as GepruefterBeleg | GeprueftesPaket | null | undefined;
  if (!lesung || !g || (g.form !== 'rechnung' && g.form !== 'messdienstabrechnung')) {
    return { ok: true, vorbelegung: null };
  }

  const rohStufe = (b.erklaerte_art as string | null) ?? null;
  const geltend = artAus(b.geltende_art);
  const brutto = b.bruttobetrag_cent === null || b.bruttobetrag_cent === undefined
    ? null : Number(b.bruttobetrag_cent);
  const kosten = istKostenbeleg(
    geltend,
    istVorauswahl(rohStufe) ? rohStufe : null,
    artAus(b.bestaetigte_art) !== null,
    istNullbetragsunterlage(geltend, brutto, { geprueft: false, vorschlag: g, gelesen: lesung.gelesen }),
  );
  if (!kosten) return { ok: true, vorbelegung: null };

  const text = (w: unknown) => (typeof w === 'string' ? w : null);
  const zahl = (w: unknown) => (w === null || w === undefined ? null : Number(w));
  const kopf: Belegkopf = {
    objekt_id: text(b.objekt_id),
    lieferant: text(b.lieferant),
    rechnungsnummer: text(b.rechnungsnummer),
    rechnungsdatum: text(b.rechnungsdatum),
    zahlungsdatum: text(b.zahlungsdatum),
    // Nur, wenn einer gespeichert ist (ADR 0355); sonst bleibt der Kopf, wie er war.
    ...(alsMonat(b.bezahlt_im_monat) !== null ? { bezahlt_im_monat: alsMonat(b.bezahlt_im_monat) } : {}),
    bezahlt_im_jahr: zahl(b.bezahlt_im_jahr),
    bruttobetrag_cent: brutto,
    nettobetrag_cent: zahl(b.nettobetrag_cent),
    notiz: text(b.notiz),
  };

  // Die Messdienstabrechnung wird seit ADR 0301 ebenfalls vorbelegt, je
  // Wohnung und Nutzungszeitraum. Bis dahin hatte sie nur ihren Weg ueber das
  // gepruefte Paket (ADR 0261, Punkt 7).
  // Nur, solange die Art nicht etwas anderes sagt: als Rechnung bestaetigt,
  // ist die Messdienstlesung veraltet, wie umgekehrt unten.
  if (g.form === 'messdienstabrechnung') {
    if (geltend !== null && geltend !== 'messdienstabrechnung') return { ok: true, vorbelegung: null };
    const md = await messdienstvorbelegung(angemeldet, belegId, g, lesung, kopf, objekt);
    // Was an einer Messdienstabrechnung klar heisst, ist nicht festgelegt
    // (ADR 0306, offener Punkt): keine Aussage, statt einer erfundenen. Mit
    // einer Ausnahme, die feststeht: sind Textmodell und Fragebogen uneins,
    // ob es eine Messdienstabrechnung ist (ADR 0321, schwerer Befund), ist
    // sie nicht klar. Heute haelt schon `null` die Uebernahme ohne Klick an;
    // der Schluessel bleibt, wenn ADR 0306 einmal festlegt, was klar heisst.
    const art = unklaresDerArt(g.befunde);
    return { ok: true, vorbelegung: md === null ? null : { ...md, unklar: art.length > 0 ? art : null } };
  }
  // Hat der Vermieter eine als Rechnung gelesene Datei als
  // Messdienstabrechnung bestaetigt, ist die Rechnungslesung veraltet und
  // wird nicht vorgelegt.
  if (geltend === 'messdienstabrechnung') return { ok: true, vorbelegung: null };
  // Die Einheiten des Hauses und ihre Mieter: an ihnen findet die Rechnung
  // ihre Wohnung (ADR 0475, #1601). Ohne Haus oder ohne Antwort der
  // Datenbank wird nichts zugeordnet; eine Absage waere schlimmer.
  // Die Kostenart, die der Vermieter an einer frueheren Rechnung desselben
  // Lieferanten und Vertrags bestaetigt hat (ADR 0517, #1745).
  // Die eigenen Abrechnungen desselben Hauses, fuer das Vorjahr (ADR 0525, #1744).
  const hausDerRechnung = objekt?.id ?? kopf.objekt_id;
  const [bestandDesHauses, gemerkt, vorjahre] = await Promise.all([
    rechnungsbestand(angemeldet, hausDerRechnung),
    gemerktFuer(angemeldet, belegId, g.lieferant ?? kopf.lieferant, hausDerRechnung, g.kassenzeichen ?? null),
    vorjahresblaetter(angemeldet, hausDerRechnung),
  ]);
  const vorbelegt = vorbelegungAus(g, kopf, bestandDesHauses, gemerkt, { objekt_id: hausDerRechnung, blaetter: vorjahre });
  if (vorbelegt === null) return { ok: true, vorbelegung: null };
  const nachHausgeld = istHausgeld(geltend, g)
    ? await mitNichtUmlegen(angemeldet, belegId, vorbelegt, lesung.gelesen, objekt?.id ?? kopf.objekt_id)
    : vorbelegt;
  const haus = nachHausgeld.entwurf.objekt_id ?? objekt?.id ?? kopf.objekt_id;
  const einzige = await einzigeEinheitDes(angemeldet, haus);
  // Umlegbar laut Mietvertrag, bei den sonstigen Betriebskosten (ADR 0482),
  // nur wo die Frage gestellt ist (ADR 0495, Punkt 3), im Objekt mit einer
  // Einheit nie als Frage (ADR 0496, Punkt 4). Vor der einen Einheit: deren
  // Vorbelegung liest den Vorschlag der Vertraege.
  const mitVertrag = nachHausgeld.entwurf.positionen.some((p) => brauchtEigeneKlausel(p.kostenart_code))
    ? mitVertragslage(nachHausgeld, await ladeVertragsbestand(angemeldet, haus),
      nachHausgeld.entwurf.rechnungsdatum ?? kopf.rechnungsdatum, einzige !== null)
    : nachHausgeld;
  // Eine Einheit im Objekt: „umlegbar ja oder nein“ aus dem Katalog (ADR 0496,
  // Punkt 3; vorher ADR 0478, Punkt 5).
  const aufEinheit = einzige === null ? mitVertrag : aufDieEinzigeEinheit(mitVertrag, einzige);
  // Bei `nicht_umlagefaehig` ist die Rueckfrage beantwortet (ADR 0495, Punkt 2).
  const vorbelegung = mitAntwortBeiNichtUmlagefaehig(aufEinheit);
  // Eine Kostenart aus Ueberschrift oder Betreff gilt nur ohne „pruefen“, wo
  // ihre Stelle klar gelesen ist (ADR 0484, Punkt 2). Ohne Fundstellen ist
  // das nicht zu sagen, und sie traegt „pruefen“.
  const stellen = await belegfundstellen(angemeldet, belegId);
  const gemessen = mitGemessenerKopfstelle(vorbelegung, stellen.ok ? stellen.fundstellen : {});
  // Was die Bloecke des Blattes und die bestaetigten Lieferanten des
  // Accounts dazu sagen (ADR 0492): eine zweite Quelle, der Bildrand, eine
  // abgeschnittene Seite. Dazu, nur als Hinweis, eine auf dem Papier
  // abgeschnittene Seite (ADR 0520); sie geht nicht in die Messung.
  const { papierkante, ...zweite }: ZweiteQuelle & { papierkante?: number[] } = stellen.ok
    ? { ...await zweiteQuelleFuer(angemeldet, belegId, gemessen.entwurf.lieferant, stellen.fundstellen, g.empfaenger), zeilenbetraege: g.positionen.map((p) => p.betragCent) }
    : {};
  const { unklar, ohne } = await unklarFuer(angemeldet, gemessen, g, stellen, zweite);
  // Dazu die Kostenarten, die das Vorjahr klar macht (ADR 0525, Punkt 2): sie
  // sind schon in der Vorbelegung klar, deshalb zeigt sie der Vergleich nicht.
  const durchVorjahr = gemessen.zeilen.flatMap((z, i) => (z.kostenart_vorjahr?.klar === true ? [`position.${i + 1}.kostenart`] : []));
  const zweiteQuelle = unklar === null || ohne === null ? []
    : [...new Set([...ohne.filter((k) => !unklar.includes(k)), ...durchVorjahr.filter((k) => !unklar.includes(k))])];
  const nichtKlar = unklar === null || ohne === null ? [] : unklar.filter((k) => !ohne.includes(k));
  const seiten = zweite.abgeschnitten ?? [];
  const papier = papierkante ?? [];
  return {
    ok: true,
    vorbelegung: {
      ...gemessen,
      unklar,
      ...(zweiteQuelle.length > 0 ? { zweite_quelle: zweiteQuelle } : {}),
      ...(nichtKlar.length > 0 ? { nicht_klar: nichtKlar } : {}),
      ...(seiten.length > 0 ? { abgeschnitten: { seiten: [...seiten], satz: satzZu('blatt_abgeschnitten', { blattseiten: [...seiten] }) } } : {}),
      ...(papier.length > 0 ? { papierkante: { seiten: [...papier], satz: satzZu('blatt_auf_papier_abgeschnitten', { blattseiten: [...papier] }) } } : {}),
    },
  };
}

/**
 * Was ausser den Fundstellen in die Messung der Rechnung eingeht (ADR 0492):
 * die Bloecke des Dokuments fuer den Lieferanten (mehrfach auf dem Blatt,
 * Bildrand) und fuer abgeschnittene Seiten, am Bildrand und, nur als
 * Hinweis, auf dem Papier (ADR 0520), und, nur wenn das Blatt den
 * Lieferanten nicht schon traegt, die Lieferanten der Dokumente, die der
 * Vermieter selbst bestaetigt hat. Laesst sich nichts holen, leer: dann gilt
 * die Fundstelle allein, wie bisher.
 */
async function zweiteQuelleFuer(
  angemeldet: Angemeldet,
  belegId: string,
  lieferant: string | null,
  fundstellen: Readonly<Record<string, Fundstelle>>,
  /** Der gelesene Empfaenger: sein Name ist nie der Lieferant (ADR 0492, Folgen 2026-11-12). */
  empfaenger: string | null = null,
): Promise<ZweiteQuelle & { papierkante?: number[] }> {
  // Den Dokumentaufbau holt `belegfundstellen` schon einmal; ihn von dort
  // weiterzureichen hiesse, lib/server/blatt.ts umzubauen. Bis dahin zweimal.
  const aufbau = await dokumentaufbau(angemeldet.client, belegId);
  if (aufbau === null) return {};
  const bloecke = bloeckeDer(aufbau.seiten);
  const abgeschnitten = abgeschnitteneSeiten(bloecke);
  const papierkante = aufDemPapierAbgeschnitten(bloecke);
  // Der gelesene Empfaenger und der Block seiner Fundstelle, das Anschriftfeld:
  // was von dort stammt, ist nie der Lieferant (Durchsicht 2 zu A2, Befund 4).
  const fremde = { empfaenger: [empfaenger], anschriftfeld: [fundstellen.empfaenger?.text ?? null] };
  const vomBlatt = quelleDesLieferanten(lieferant, fundstellen.lieferant, bloecke, new Set(), fremde);
  // Gefragt wird der Account nur, wo es etwas aendert: ohne Antwort vom Blatt
  // und ohne klare Fundstelle.
  const schonKlar = zustandAusFundstelle(lieferant, fundstellen.lieferant ?? null) === 'klar';
  const bekannte = vomBlatt !== null || schonKlar || lieferant === null || fundstellen.lieferant === undefined
    ? new Set<string>() : await bestaetigteLieferanten(angemeldet, belegId);
  const vorlaeufig = bekannte.size === 0 ? vomBlatt : quelleDesLieferanten(lieferant, fundstellen.lieferant, bloecke, bekannte, fremde);
  // Der eigene Name des Vermieters macht nie einen Lieferanten klar; gefragt
  // nur, wenn eine zweite Quelle es sonst taete.
  const quelle = vorlaeufig === 'blatt' || vorlaeufig === 'bekannt'
    ? quelleDesLieferanten(lieferant, fundstellen.lieferant, bloecke, bekannte, { ...fremde, eigene: await eigeneNamen(angemeldet) })
    : vorlaeufig;
  return {
    lieferant: quelle,
    ...(abgeschnitten.length > 0 ? { abgeschnitten } : {}),
    ...(papierkante.length > 0 ? { papierkante } : {}),
  };
}

/**
 * Die Namen, die der Vermieter als seine eigenen gemerkt hat (`bin_ich`,
 * `vertrete_ich`, ADR 0389). Laesst sich die Liste nicht lesen, keine.
 */
async function eigeneNamen(angemeldet: Angemeldet): Promise<string[]> {
  const namen = await ladeGemerkteNamen(angemeldet);
  if (!Array.isArray(namen)) return [];
  return namen.filter((n) => n.rolle === 'bin_ich' || n.rolle === 'vertrete_ich').map((n) => n.name);
}

/**
 * Die eigenen Abrechnungen eines Hauses, fuer das Vorjahr einer Rechnung
 * (ADR 0525, Punkt 1): die uebernommenen mit ihren gespeicherten Zeilen und
 * Kostenarten, und die bloss gelesenen mit den Zeilen ihrer juengsten Lesung,
 * deren Haus am Dokument steht oder aus der gelesenen Anschrift sicher folgt
 * (wie `ladeAbgeloeste`, ADR 0391). Welche davon zaehlt, entscheidet
 * `zaehltAlsVorjahr`. Antwortet die Datenbank nicht, keine: dann gilt die
 * Vorbelegung wie bisher.
 */
export async function vorjahresblaetter(angemeldet: Angemeldet, objektId: string | null): Promise<Vorjahresblatt[]> {
  if (objektId === null) return [];
  const { client } = angemeldet;
  const [koepfe, gespeichert] = await Promise.all([
    client.from('beleg').select('id, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, hinweis_antworten')
      .is('teil_von', null).eq('geltende_art', 'eigene_abrechnung'),
    client.from('eigene_abrechnung').select('id, beleg_id, objekt_id, zeitraum_bis').eq('objekt_id', objektId),
  ]);
  if (koepfe.error || gespeichert.error) return [];
  type Kopf = { id: string; objekt_id: string | null; vom_nutzer_geprueft: boolean; automatisch_uebernommen_am: string | null; hinweis_antworten: unknown };
  const kopfNach = new Map(((koepfe.data ?? []) as Kopf[]).map((k) => [k.id, k]));
  const uebernommen = (k: Kopf | undefined) => k !== undefined && (k.vom_nutzer_geprueft === true || k.automatisch_uebernommen_am !== null);
  const abrechnungen = ((gespeichert.data ?? []) as { id: string; beleg_id: string; objekt_id: string; zeitraum_bis: string | null }[])
    .filter((a) => kopfNach.has(a.beleg_id));
  const mitZeile = new Set(abrechnungen.map((a) => a.beleg_id));
  // Bloss gelesen: ohne gespeicherte Abrechnung und nicht uebernommen, am
  // Dokument dieses Haus oder noch keines.
  const offen = [...kopfNach.values()].filter((k) => !mitZeile.has(k.id) && !uebernommen(k)
    && !imArchiv(k.hinweis_antworten) && (k.objekt_id === objektId || k.objekt_id === null));

  const [positionen, arten, lesungen, objekte] = await Promise.all([
    abrechnungen.length === 0 ? { data: [], error: null }
      : client.from('eigene_abrechnung_position').select('id, eigene_abrechnung_id, kostenart_id, gesamt_cent')
        .in('eigene_abrechnung_id', abrechnungen.map((a) => a.id)),
    client.from('kostenart').select('id, code'),
    offen.length === 0 ? { data: [], error: null }
      : client.from('beleg_extraktion').select('beleg_id, vorschlag, erstellt_am').in('beleg_id', offen.map((k) => k.id)).order('erstellt_am'),
    offen.some((k) => k.objekt_id === null) ? client.from('objekt').select('id, strasse, hausnummer, plz, ort') : { data: [], error: null },
  ]);
  if (positionen.error || arten.error) return [];
  const code = new Map(((arten.data ?? []) as { id: string; code: string }[]).map((a) => [a.id, a.code]));
  const zeilen = (positionen.data ?? []) as { id: string; eigene_abrechnung_id: string; kostenart_id: string | null; gesamt_cent: number | null }[];
  const zuordnungen = zeilen.length === 0 ? { data: [], error: null }
    : await client.from('eigene_abrechnung_position_kostenart').select('eigene_abrechnung_position_id, kostenart_id')
      .in('eigene_abrechnung_position_id', zeilen.map((z) => z.id));
  if (zuordnungen.error) return [];
  const codesJeZeile = new Map<string, string[]>();
  for (const z of (zuordnungen.data ?? []) as { eigene_abrechnung_position_id: string; kostenart_id: string }[]) {
    const c = code.get(z.kostenart_id);
    if (c !== undefined) codesJeZeile.set(z.eigene_abrechnung_position_id, [...(codesJeZeile.get(z.eigene_abrechnung_position_id) ?? []), c]);
  }

  const blaetter: Vorjahresblatt[] = abrechnungen.map((a) => {
    const k = kopfNach.get(a.beleg_id);
    return {
      beleg_id: a.beleg_id, objekt_id: a.objekt_id, bis: a.zeitraum_bis, uebernommen: uebernommen(k), gelesen: false,
      im_archiv: k === undefined || imArchiv(k.hinweis_antworten),
      zeilen: zeilen.filter((z) => z.eigene_abrechnung_id === a.id).map((z) => {
        // Der Rueckfall fuer Zeilen vor Migration 0063 (ADR 0215, Punkt 8), wie `praxisvorschlag`.
        const alt = z.kostenart_id === null ? undefined : code.get(z.kostenart_id);
        return { kostenart_codes: codesJeZeile.get(z.id) ?? (alt === undefined ? [] : [alt]), gesamt_cent: z.gesamt_cent };
      }),
    };
  });

  if (!lesungen.error) {
    // Aufsteigend, also gewinnt die juengste Lesung.
    const lesung = new Map<string, GepruefteEigeneAbrechnung>();
    for (const e of (lesungen.data ?? []) as { beleg_id: string; vorschlag: unknown }[]) {
      const v = e.vorschlag as GepruefteEigeneAbrechnung | null;
      if (v && v.form === 'eigene_abrechnung') lesung.set(e.beleg_id, v);
    }
    const kandidaten = objekte.error ? [] : hauskandidatenAus((objekte.data ?? []) as Record<string, unknown>[]);
    for (const k of offen) {
      const v = lesung.get(k.id);
      if (v === undefined) continue;
      const anschrift = anschriftDerAbrechnung(v);
      const haus = k.objekt_id
        ?? (anschrift === null || kandidaten.length === 0 ? null : erkanntesObjekt(anschrift, erkenneHaus(anschrift, kandidaten, 'Die Abrechnung')));
      blaetter.push({
        beleg_id: k.id, objekt_id: haus, bis: v.bis, uebernommen: false, gelesen: true, im_archiv: false,
        zeilen: v.kostenarten.map((z) => ({ kostenart_codes: kostenartenDerAbrechnungszeile(z.text), gesamt_cent: z.gesamtCent })),
      });
    }
  }
  return blaetter;
}

/** Wie viele bestaetigte Rechnungen desselben Lieferanten gefragt werden, die juengsten zuerst. */
const GEMERKT_HOECHSTENS = 5;

/**
 * Die bestaetigten Rechnungen desselben Lieferanten, zum Merken der
 * Kostenart (ADR 0517, #1745): selbst bestaetigt, nie ohne Klick
 * uebernommen (wie ADR 0492, Punkt 1b), nie dieses Dokument, nur mit einer
 * einzigen Kostenart in ihren Kostenpositionen, die juengste zuerst. Dazu
 * die Nummern im Text der neuen Rechnung. Antwortet die Datenbank nicht,
 * nichts: dann gilt die Vorbelegung wie bisher.
 */
async function gemerktFuer(
  angemeldet: Angemeldet,
  belegId: string,
  lieferant: string | null,
  objektId: string | null,
  kassenzeichen: string | null,
): Promise<Gemerktes | null> {
  if (lieferant === null || suchform(lieferant) === '') return null;
  const { client } = angemeldet;
  const belege = await client.from('beleg').select('id, lieferant, rechnungsdatum, objekt_id, automatisch_uebernommen_am')
    .eq('vom_nutzer_geprueft', true).is('teil_von', null).is('automatisch_uebernommen_am', null);
  if (belege.error) return null;
  const gleiche = ((belege.data ?? []) as { id: string; lieferant: string | null; rechnungsdatum: string | null; objekt_id: string | null }[])
    .filter((b) => b.id !== belegId && derselbeLieferant(b.lieferant, lieferant))
    .sort((a, b) => (b.rechnungsdatum ?? '').localeCompare(a.rechnungsdatum ?? ''))
    .slice(0, GEMERKT_HOECHSTENS);
  if (gleiche.length === 0) return null;

  const [zeilen, arten] = await Promise.all([
    client.from('kostenposition').select('beleg_id, kostenart_id').in('beleg_id', gleiche.map((b) => b.id)),
    client.from('kostenart').select('id, code'),
  ]);
  if (zeilen.error || arten.error) return null;
  const code = new Map(((arten.data ?? []) as { id: string; code: string }[]).map((a) => [a.id, a.code]));
  const jeBeleg = new Map<string, Set<string>>();
  for (const z of (zeilen.data ?? []) as { beleg_id: string; kostenart_id: string }[]) {
    const c = code.get(z.kostenart_id);
    if (c !== undefined) jeBeleg.set(z.beleg_id, new Set([...(jeBeleg.get(z.beleg_id) ?? []), c]));
  }

  // Nebeneinander gefragt, damit die Vorbelegung nicht je Rechnung wartet (ADR 0443).
  const gelesen = await Promise.all(gleiche.map(async (b): Promise<GemerkteRechnung | null> => {
    const codes = jeBeleg.get(b.id);
    if (codes === undefined || codes.size !== 1) return null;
    const [lesung, text] = await Promise.all([juengsteLesung(client, b.id), textDerLesungen(angemeldet, b.id)]);
    const vorschlag = lesung !== null && !('ok' in lesung) ? lesung.vorschlag as GepruefterBeleg | null : null;
    const positionen = vorschlag?.form === 'rechnung' ? vorschlag.positionen : [];
    return {
      beleg_id: b.id,
      rechnungsdatum: b.rechnungsdatum,
      objekt_id: b.objekt_id,
      kostenart_code: [...codes][0],
      nummern: nummernAus(text?.text, vorschlag?.form === 'rechnung' && vorschlag.kassenzeichen ? `Kassenzeichen ${vorschlag.kassenzeichen}` : null),
      wortlaute: [...new Set(positionen.map((p) => wortlautform(p.bezeichnung)).filter((w) => w !== ''))],
    };
  }));
  const rechnungen = gelesen.filter((r): r is GemerkteRechnung => r !== null);
  if (rechnungen.length === 0) return null;
  const eigener = await textDerLesungen(angemeldet, belegId);
  return {
    nummern: nummernAus(eigener?.text, kassenzeichen ? `Kassenzeichen ${kassenzeichen}` : null),
    objekt_id: objektId,
    rechnungen,
  };
}

/**
 * Die Lieferanten der Dokumente, die der Vermieter selbst bestaetigt hat, in
 * Suchform (ADR 0492, Punkt 1b). Ohne Klick uebernommene zaehlen nicht, auch
 * bestaetigt nicht, nur
 * Koepfe, nie dieses Dokument. Die Zugriffsregel haelt es im Account.
 * Antwortet die Datenbank nicht, keiner.
 */
async function bestaetigteLieferanten(angemeldet: Angemeldet, belegId: string): Promise<Set<string>> {
  // Die Freigabe einer ohne Klick uebernommenen Rechnung setzt auch
  // `vom_nutzer_geprueft`; sie zaehlt trotzdem nicht (Durchsicht 1, Befund 3).
  const zeilen = await angemeldet.client.from('beleg').select('id, lieferant, automatisch_uebernommen_am')
    .eq('vom_nutzer_geprueft', true).is('teil_von', null).is('automatisch_uebernommen_am', null);
  if (zeilen.error) return new Set();
  return new Set(((zeilen.data ?? []) as { id: string; lieferant: string | null; automatisch_uebernommen_am?: string | null }[])
    .filter((z) => z.id !== belegId && typeof z.lieferant === 'string' && (z.automatisch_uebernommen_am ?? null) === null)
    .map((z) => suchform(z.lieferant)).filter((n) => n !== ''));
}

/**
 * An jeder Position mit `nicht_umlagefaehig` und einer Kostenart mit
 * Rueckfrage die Antwort „nicht umlagefaehig“, wo keine steht (ADR 0495,
 * Punkt 2): gleich ob der Schluessel vom Blatt, von einer Regel oder aus dem
 * Vertrag kommt. Rein.
 */
export function mitAntwortBeiNichtUmlagefaehig(v: Belegvorbelegung): Belegvorbelegung {
  let geaendert = false;
  const positionen = v.entwurf.positionen.map((p) => {
    const antwort = antwortDerPosition(p);
    if (antwort === (p.klaerung_antwort ?? null)) return p;
    geaendert = true;
    return { ...p, klaerung_antwort: antwort };
  });
  return geaendert ? { ...v, entwurf: { ...v.entwurf, positionen } } : v;
}

/** Die eine Einheit des Objekts, oder null, wenn es keine oder mehrere hat. ADR 0478, ADR 0496. */
export async function einzigeEinheitDes(angemeldet: Angemeldet, objektId: string | null): Promise<string | null> {
  if (objektId === null) return null;
  const einheiten = await angemeldet.client.from('einheit').select('id').eq('objekt_id', objektId).limit(2);
  if (einheiten.error) return null;
  const zeilen = (einheiten.data ?? []) as { id: string }[];
  return zeilen.length === 1 ? zeilen[0].id : null;
}

/**
 * Die Einheiten eines Hauses mit ihren Mietverhaeltnissen und Mietern, fuer
 * die Wohnung aus der Rechnung (ADR 0475, #1601). Null ohne Haus oder wenn
 * die Datenbank nicht antwortet.
 */
async function rechnungsbestand(angemeldet: Angemeldet, objektId: string | null): Promise<Rechnungsbestand | null> {
  if (objektId === null) return null;
  const gefunden = await angemeldet.client.from('einheit').select('id, bezeichnung, etage').eq('objekt_id', objektId);
  if (gefunden.error) return null;
  const wohnungen = (gefunden.data ?? []).map((w) => ({
    id: String(w.id), bezeichnung: String(w.bezeichnung ?? ''), etage: (w.etage as string | null) ?? null,
  }));
  if (wohnungen.length === 0) return null;
  const mietverhaeltnisse = await ladeMietverhaeltnisseMitMietern(angemeldet, wohnungen.map((w) => w.id));
  return mietverhaeltnisse === null ? null : { wohnungen, mietverhaeltnisse };
}

/**
 * Was an der vorbelegten Rechnung nicht durchweg klar ist (ADR 0306, Issue
 * #793), gemessen an denselben Fundstellen, die die Maske ueber
 * `belegFundstellen` bekommt -- deshalb dieselbe Funktion und keine zweite
 * Suche. Sind sie nicht zu holen, null: keine Aussage. Eine Absage der
 * Vorbelegung wegen der Fundstellen waere schlimmer als keine Aussage, und
 * "durchweg klar" ohne sie waere falsch.
 */
async function unklarFuer(
  angemeldet: Angemeldet,
  vorbelegung: Belegvorbelegung,
  /** Die geprueffte Lesung: ihr Befund zur Art (ADR 0321) macht sie unklar. */
  geprueft: GepruefterBeleg,
  /** Die Fundstellen des Belegs, einmal geholt (`belegfundstellen`). */
  stellen: Awaited<ReturnType<typeof belegfundstellen>>,
  /** Was die Bloecke und der Account dazu sagen (ADR 0492). */
  zweite: ZweiteQuelle,
): Promise<{ unklar: string[] | null; ohne: string[] | null }> {
  if (!stellen.ok) return { unklar: null, ohne: null };
  // Das Prinzip des Objekts: beim Abflussprinzip haelt der Leistungszeitraum
  // nichts auf (ADR 0363, Punkt 7). Laesst es sich nicht lesen, gilt er wie
  // beim Leistungsprinzip, also strenger.
  const objektId = vorbelegung.entwurf.objekt_id;
  const prinzip = objektId === null ? null : await angemeldet.client.from('objekt')
    .select('abrechnungsprinzip').eq('id', objektId).maybeSingle();
  const abfluss = (prinzip?.data as { abrechnungsprinzip?: string | null } | null)?.abrechnungsprinzip === 'abfluss';
  // `ohne`: dieselbe Messung an den Fundstellen allein, fuer `zweite_quelle`
  // und `nicht_klar` an der Vorbelegung (ADR 0492, Punkt 11).
  const art = unklaresDerArt(geprueft.befunde);
  return {
    unklar: [...art, ...unklaresDerRechnung(vorbelegung, stellen.fundstellen, { abfluss }, zweite)],
    ohne: [...art, ...unklaresDerRechnung(vorbelegung, stellen.fundstellen, { abfluss })],
  };
}

/**
 * Die Vorbelegung einer Messdienstabrechnung, mit den Wohnungen ihres Hauses.
 * ADR 0301.
 *
 * Die Zeilen je Nutzer stehen seit ADR 0301 im geprueften Paket. Eine
 * aeltere Lesung hat sie dort nicht; dann kommen sie aus der abgelegten
 * Lesung, ohne Zeitraum, weil der damals nicht gefragt war. Ohne Haus wird
 * keine Wohnung erkannt, und jede Zeile bleibt offen.
 *
 * Das Haus ist seit ADR 0324 das am Beleg, sonst das gewaehlte, sonst das
 * sicher erkannte (`objektFuerDieVorbelegung`). Steht es nicht am Beleg, steht
 * es in der Vorbelegung als Objekt, damit Wohnungen und Objekt
 * zusammenpassen. Dazu die Mietverhaeltnisse des Hauses mit ihren Mietern:
 * deren Name findet die Wohnung, wo die Bezeichnung es nicht tut. Die Namen
 * vom Blatt kommen aus der Lesung und gehen nur in diesen Vergleich.
 */
async function messdienstvorbelegung(
  angemeldet: Angemeldet,
  belegId: string,
  paket: GeprueftesPaket,
  lesung: Lesungsbezug,
  kopf: Belegkopf,
  gegeben: ObjektDerVorbelegung,
): Promise<Belegvorbelegung | null> {
  // Das Objekt am Beleg gilt immer, auch wenn der Aufrufer keines nennt.
  const objekt: ObjektDerVorbelegung = gegeben ?? (kopf.objekt_id !== null ? { id: kopf.objekt_id, aus: 'beleg' } : null);
  const gelesen = lesung.gelesen;
  const zeilen = messdienstzeilen(paket, gelesen);
  let wohnungen: { id: string; bezeichnung: string; etage: string | null }[] = [];
  let bestand: Messdienstbestand | null = null;
  if (objekt !== null) {
    const gefunden = await angemeldet.client.from('einheit')
      .select('id, bezeichnung, etage, nutzungsart').eq('objekt_id', objekt.id);
    // Ohne Wohnungen bleibt jede Zeile offen; eine Absage wegen einer
    // Vorbelegung waere schlimmer als keine Vorbelegung. Ohne die Garagen:
    // der Messdienst rechnet sie nicht ab (ADR 0346).
    if (!gefunden.error) {
      wohnungen = ohneGaragen(gefunden.data).map((w) => ({
        id: String(w.id), bezeichnung: String(w.bezeichnung ?? ''), etage: (w.etage as string | null) ?? null,
      }));
    }
    // Ebenso ohne Mieter: dann zaehlt allein die Bezeichnung, wie bis zum
    // 2026-10-07.
    const mietverhaeltnisse = wohnungen.length === 0 ? [] : await ladeMietverhaeltnisseMitMietern(angemeldet, wohnungen.map((w) => w.id));
    if (mietverhaeltnisse !== null) {
      bestand = { mietverhaeltnisse, einzelblatt: paket.einzelblatt === true, nutzer: paket.nutzer ?? namenAus((gelesen as Pick<RohMessdienst, 'nutzer'> | null)?.nutzer) };
    }
  }
  const mitObjekt: Belegkopf = objekt !== null && kopf.objekt_id === null ? { ...kopf, objekt_id: objekt.id } : kopf;
  // Die Lohnkosten nach § 35a je Wohnung, wenn das Blatt sie druckt (ADR 0403).
  const lohnzeilen = lohnzeilenAus(gelesen as { lohnkosten_35a?: unknown } as Parameters<typeof lohnzeilenAus>[0]);
  // Die Gesamtkosten vom Blatt, fuer den Rahmen an der Position (ADR 0447).
  const gesamtkosten = (gelesen as Pick<RohMessdienst, 'gesamtkosten'> | null)?.gesamtkosten;
  const v = messdienstvorbelegungAus(
    zeilen, mitObjekt, { von: paket.von, bis: paket.bis }, wohnungen, bestand, lesung.id, lohnzeilen,
    Array.isArray(gesamtkosten) ? gesamtkosten : [],
  );
  if (v === null) return null;
  const entwurf = await mitLesungDesEntwurfs(angemeldet, belegId, v.entwurf, lesung, zeilen, lohnzeilen);
  return { ...v, entwurf, objekt_aus: objekt?.aus ?? null };
}

/** Die juengste Lesung, so weit die Betraege je Einheit sie brauchen. */
type Lesungsbezug = { id: string; gelesen: Record<string, unknown> | null };

/**
 * Der gespeicherte Entwurf, an jedem Betrag je Einheit mit `quellen` dessen
 * Ausschnitt und Lesezustand, wie in der Vorbelegung (Issue #1177).
 * Gemessen an der juengsten Lesung, wenn sie eine Messdienstabrechnung ist;
 * Quellen aus einer frueheren Lesung bekommen keinen (`mitLesung`). Sonst,
 * und wenn die Lesung nicht zu holen ist, bleibt er, wie er ist. Ein Entwurf
 * ohne Quellen kostet keine Abfrage; die Lesung wird einmal geholt und an
 * `belegfundstellen` weitergegeben.
 */
async function lesungImEntwurf(angemeldet: Angemeldet, belegId: string, entwurf: Belegentwurf): Promise<Belegentwurf> {
  if (!mitQuellen(entwurf)) return entwurf;
  const lesung = await juengsteLesung(angemeldet.client, belegId);
  if (lesung === null || 'ok' in lesung) return entwurf;
  const paket = lesung.vorschlag as GeprueftesPaket | null;
  if (paket === null || paket.form !== 'messdienstabrechnung') return entwurf;
  const zeilen = messdienstzeilen(paket, lesung.gelesen);
  const lohnzeilen = lohnzeilenAus(lesung.gelesen as Parameters<typeof lohnzeilenAus>[0]);
  return mitLesungDesEntwurfs(angemeldet, belegId, entwurf, lesung, zeilen, lohnzeilen);
}

/** Ob ein Betrag je Einheit oder ein Eintrag der Lohnkosten des Messdienstes Quellen traegt. */
function mitQuellen(entwurf: Belegentwurf): boolean {
  return entwurf.positionen.some((p) => p.betraege_je_einheit.some((b) => b.quellen !== undefined))
    || (entwurf.lohnkosten_messdienst ?? []).some((l) => l.quellen !== undefined);
}

/**
 * Der Entwurf mit dem Lesezustand an jedem Betrag je Einheit (Issue #1177,
 * Punkt 3, `mitLesung`) und seit ADR 0403 an jedem Eintrag der Lohnkosten des
 * Messdienstes (`mitLohnLesung`), gemessen an denselben Fundstellen, die die
 * Maske ueber `belegFundstellen` bekommt -- wie `unklarFuer` an der Rechnung,
 * nur mit der schon geholten Lesung, einmal geholt. Sind sie nicht zu holen,
 * bleibt er, wie er ist: ohne Lesezustand ist nichts klar, und eine Absage
 * wegen der Fundstellen waere schlimmer.
 */
async function mitLesungDesEntwurfs(
  angemeldet: Angemeldet,
  belegId: string,
  entwurf: Belegentwurf,
  lesung: Lesungsbezug,
  zeilen: readonly Paketzeile[],
  lohnzeilen: readonly Lohnzeile[],
): Promise<Belegentwurf> {
  if (!mitQuellen(entwurf)) return entwurf;
  const stellen = await belegfundstellen(angemeldet, belegId, { art: 'messdienstabrechnung', gelesen: lesung.gelesen });
  if (!stellen.ok) return entwurf;
  return {
    ...entwurf,
    positionen: mitLesung(entwurf.positionen, lesung.id, zeilen, stellen.fundstellen),
    ...(entwurf.lohnkosten_messdienst !== undefined
      ? { lohnkosten_messdienst: mitLohnLesung(entwurf.lohnkosten_messdienst, lesung.id, lohnzeilen, stellen.fundstellen) }
      : {}),
  };
}

/**
 * Die gelesenen Zeilen einer Messdienstabrechnung, jede mit ihrer Nummer in
 * der Lesung: die im Paket abgelegten, sonst aus der Lesung gebildet. Eine
 * Ablage von vor dem 2026-10-16 traegt keine Nummer; `nummeriereZeilen` holt
 * sie aus der Lesung nach (Issue #1177).
 */
function messdienstzeilen(paket: GeprueftesPaket, gelesen: Record<string, unknown> | null): Paketzeile[] {
  const roh = gelesen as Pick<RohMessdienst, 'einheitsbetraege'> | null;
  return paket.zeilen ? nummeriereZeilen(paket.zeilen, roh) : paketzeilenAus(roh);
}

// --- Der Vorschlag „nicht umlegen“, ADR 0360 ----------------------------------
//
// Issue #858. An einer Zeile Abrechnungsdienst einer Hausgeldabrechnung, wenn
// ihr Betrag fuer die ganze Gemeinschaft auf den Cent die Verbrauchserfassung
// der Messdienstabrechnung desselben Hauses ergibt. Die Regel steht in
// lib/abrechnungsdienst.ts; hier steht, woher Zeile und Messdienstabrechnung
// kommen.
//
// **Woher die Betraege kommen.** Der Betrag der Spalte „Gesamt“ steht nur in
// der Lesung (`gesamtbetrag`, ADR 0242), nicht in den Positionen des
// Formulars, und die Gesamtkosten der Liegenschaft nur in der Lesung der
// Messdienstabrechnung. Wie in ADR 0360, Folgen: fehlt eins, kein Vorschlag.
//
// **Antwortet die Datenbank nicht, kein Vorschlag.** Eine Absage wegen eines
// Vorschlags waere schlimmer als keiner, wie bei der Vorbelegung.

/** Ob der Beleg als Hausgeldabrechnung gilt: nach der geltenden Art, sonst nach der gelesenen. */
function istHausgeld(geltend: Dokumentart | null, g: { dokumentart?: string | null }): boolean {
  return (geltend ?? g.dokumentart ?? null) === 'hausgeldabrechnung';
}

/** Die gelesenen Zeilen einer Rechnungslesung, roh. */
function roheZeilen(gelesen: Record<string, unknown> | null): RohPosition[] {
  const p = gelesen?.positionen;
  return Array.isArray(p) ? (p as RohPosition[]) : [];
}

/** Ob an einer gelesenen Zeile ein Betrag der Spalte „Gesamt“ steht. */
function mitGesamtbetrag(z: RohPosition | undefined): boolean {
  return typeof z?.gesamtbetrag === 'string' && z.gesamtbetrag.trim() !== '';
}

/**
 * Die Vorbelegung, an jeder Zeile Abrechnungsdienst mit dem Vorschlag, wo
 * einer ist. `entwurf.positionen` steht parallel zu den gelesenen Zeilen
 * (`vorbelegungAus`: eine Position je Zeile, bei hoechstens einer Zeile die
 * eine), also gehoert der Betrag „Gesamt“ der Zeile i zur Position i.
 */
async function mitNichtUmlegen(
  angemeldet: Angemeldet,
  belegId: string,
  v: Belegvorbelegung,
  gelesen: Record<string, unknown> | null,
  objektId: string | null,
): Promise<Belegvorbelegung> {
  const roh = roheZeilen(gelesen);
  const betroffen = v.entwurf.positionen.some((p, i) => p.kostenart_code === ABRECHNUNGSDIENST && mitGesamtbetrag(roh[i]));
  if (!betroffen || objektId === null) return v;
  const messdienste = await messdiensteDesHauses(angemeldet, objektId, belegId);
  if (messdienste === null || messdienste.length === 0) return v;
  let geaendert = false;
  const zeilen = v.zeilen.map((z, i) => {
    const p = v.entwurf.positionen[i];
    if (!p) return z;
    const vorschlag = nichtUmlegenVorschlag({
      kostenart_code: p.kostenart_code, gesamtbetrag: roh[i]?.gesamtbetrag ?? null,
      von: p.leistungszeitraum_von, bis: p.leistungszeitraum_bis,
    }, messdienste);
    if (vorschlag === null) return z;
    geaendert = true;
    return { ...z, nicht_umlegen: vorschlag };
  });
  return geaendert ? { ...v, zeilen } : v;
}

/**
 * Je Position eines gespeicherten Entwurfs der Vorschlag oder null.
 *
 * Ein Entwurf traegt keine Zeilen der Lesung, und der Vermieter kann Zeilen
 * angelegt, entfernt oder umgestellt haben. Die Zeile der Lesung zu einer
 * Position Abrechnungsdienst ist deshalb die eine gelesene Zeile derselben
 * Kostenart nach der Wortliste, deren Anteil auf den Cent der Betrag der
 * Position ist. Passen keine oder mehrere, gibt es keinen Vorschlag: welche
 * gemeint ist, waere geraten. Ohne Position Abrechnungsdienst wird nichts
 * gelesen.
 */
async function nichtUmlegenImEntwurf(
  angemeldet: Angemeldet,
  belegId: string,
  b: Record<string, unknown>,
  entwurf: Belegentwurf,
  hausDesEntwurfs: () => Promise<string | null>,
): Promise<Array<NichtUmlegenVorschlag | null>> {
  const keine = entwurf.positionen.map(() => null);
  if (!entwurf.positionen.some((p) => p.kostenart_code === ABRECHNUNGSDIENST)) return keine;
  if (b.vom_nutzer_geprueft || (b.teil_von ?? null) !== null) return keine;
  const lesung = await juengsteLesung(angemeldet.client, belegId);
  if (lesung === null || 'ok' in lesung) return keine;
  const g = lesung.vorschlag as { form?: string; dokumentart?: string | null } | null;
  if (g?.form !== 'rechnung' || !istHausgeld(artAus(b.geltende_art), g)) return keine;
  const zeilen = roheZeilen(lesung.gelesen)
    .filter((z) => mitGesamtbetrag(z) && deuteKostenart(z.bezeichnung ?? null).code === ABRECHNUNGSDIENST);
  if (zeilen.length === 0) return keine;
  const objektId = await hausDesEntwurfs();
  if (objektId === null) return keine;
  const messdienste = await messdiensteDesHauses(angemeldet, objektId, belegId);
  if (messdienste === null || messdienste.length === 0) return keine;
  return entwurf.positionen.map((p) => {
    if (p.kostenart_code !== ABRECHNUNGSDIENST || p.betrag_cent === null) return null;
    const passend = zeilen.filter((z) => betragVomBlattZuCent(z.betrag) === p.betrag_cent);
    if (passend.length !== 1) return null;
    return nichtUmlegenVorschlag({
      kostenart_code: p.kostenart_code, gesamtbetrag: passend[0].gesamtbetrag ?? null,
      von: p.leistungszeitraum_von, bis: p.leistungszeitraum_bis,
    }, messdienste);
  });
}

/**
 * Die Messdienstabrechnungen des Hauses mit Zeitraum und Gesamtkosten aus
 * ihrer juengsten Lesung, ohne den Beleg selbst. Null, wenn die Datenbank
 * nicht antwortet.
 *
 * Gezaehlt wird jeder Kopf am Objekt, der als Messdienstabrechnung gilt
 * (`geltende_art`), bestaetigt oder nicht: die Gesamtkosten der Liegenschaft
 * stehen ohnehin nur in der Lesung (ADR 0259, Verworfene Alternativen). Eine
 * Messdienstabrechnung, die noch im Eingang liegt, zaehlt nicht: welches Haus
 * sie meint, steht dann nicht fest.
 */
async function messdiensteDesHauses(
  angemeldet: Angemeldet,
  objektId: string,
  ausser: string,
): Promise<Messdienstkandidat[] | null> {
  const { client } = angemeldet;
  const belege = await client.from('beleg').select('id')
    .eq('objekt_id', objektId).eq('geltende_art', 'messdienstabrechnung').is('teil_von', null);
  if (belege.error || !belege.data) return null;
  const ids = (belege.data as { id: string }[]).map((z) => String(z.id)).filter((id) => id !== ausser);
  if (ids.length === 0) return [];
  const lesungen = await client.from('beleg_extraktion').select('beleg_id, gelesen, erstellt_am')
    .in('beleg_id', ids).order('erstellt_am', { ascending: false });
  if (lesungen.error || !lesungen.data) return null;
  const juengste = new Map<string, Record<string, unknown> | null>();
  for (const l of lesungen.data as { beleg_id: string; gelesen: unknown }[]) {
    if (!juengste.has(l.beleg_id)) juengste.set(l.beleg_id, (l.gelesen ?? null) as Record<string, unknown> | null);
  }
  const text = (w: unknown) => (typeof w === 'string' ? w : null);
  return ids.filter((id) => juengste.has(id)).map((id) => {
    const gelesen = juengste.get(id) ?? null;
    const gesamtkosten = gelesen?.gesamtkosten;
    // Seit ADR 0360, Folgen 2026-10-14: die Unterposten der Gesamtkosten.
    // Nur fuer den Vergleich; die Vorbelegung des Messdienstes liest sie nicht.
    const unterposten = gelesen?.gesamtkosten_posten;
    return {
      beleg_id: id,
      von: text(gelesen?.abrechnungszeitraum_von),
      bis: text(gelesen?.abrechnungszeitraum_bis),
      gesamtkosten: Array.isArray(gesamtkosten) ? (gesamtkosten as GelesenerGesamtposten[]) : null,
      unterposten: Array.isArray(unterposten) ? (unterposten as GelesenerUnterposten[]) : null,
    };
  });
}

/**
 * Der gespeicherte Entwurf eines Belegs mit neuen Zahlungsfeldern, oder null,
 * wenn keiner gespeichert ist. Fuer `setzeBelegzahlung` (ADR 0355, Punkt 7;
 * Durchsicht, Befund 3): der Entwurf traegt Datum, Monat und Jahr
 * ausdruecklich, auch als null, und wer danach aus ihm bestaetigt, schickte
 * sonst die alte Angabe. Nur diese drei Felder werden gesetzt; geschrieben
 * wird beim Aufrufer, im selben Schreibweg wie die Zahlung.
 *
 * Hier und nicht dort, weil nur diese Datei die Spalte `entwurf` liest (ADR
 * 0255, tests/belegentwurf.test.ts): ein Entwurf zaehlt nie.
 */
export async function entwurfMitZahlung(
  angemeldet: Angemeldet,
  belegId: string,
  zahlung: { zahlungsdatum: string | null; bezahlt_im_monat: string | null; bezahlt_im_jahr: number | null },
): Promise<{ entwurf: Json | null } | Fehler> {
  const b = await angemeldet.client.from('beleg').select('entwurf').eq('id', belegId).maybeSingle();
  if (b.error) return fehler('serverfehler', `Entwurf lesen: ${b.error.message}`);
  const entwurf = (b.data as { entwurf?: Json } | null)?.entwurf ?? null;
  if (entwurf === null || typeof entwurf !== 'object' || Array.isArray(entwurf)) return { entwurf: null };
  return { entwurf: { ...entwurf, ...zahlung } };
}

/**
 * Wie `entwurfMitZahlung`, fuer mehrere Belege in einer Abfrage und mit dem,
 * was ein Schreibbefehl ueber alle Zeilen braucht (ADR 0374,
 * `setzeBelegzahlungen`): je Beleg `entwurf` und `entwurf_geaendert_am`, wie
 * sie danach stehen sollen. Ein gespeicherter Entwurf bekommt die neuen
 * Zahlungsfelder; ohne Entwurf, oder bei einem, der kein Objekt ist, bleiben
 * beide, wie sie sind. `entwurf_geaendert_am` bleibt immer: der Vermieter hat
 * am Entwurf nichts getan.
 *
 * Fehlt ein Beleg in der Antwort, fehlt er auch in der Karte; der Aufrufer
 * prueft das.
 */
export async function entwuerfeMitZahlung(
  angemeldet: Angemeldet,
  zahlungen: ReadonlyMap<string, { zahlungsdatum: string | null; bezahlt_im_monat: string | null; bezahlt_im_jahr: number | null }>,
): Promise<Map<string, { entwurf: Json | null; entwurf_geaendert_am: string | null }> | Fehler> {
  const ids = [...zahlungen.keys()];
  if (ids.length === 0) return new Map();
  const b = await angemeldet.client.from('beleg').select('id, entwurf, entwurf_geaendert_am').in('id', ids);
  if (b.error) return fehler('serverfehler', `Entwürfe lesen: ${b.error.message}`);
  const raus = new Map<string, { entwurf: Json | null; entwurf_geaendert_am: string | null }>();
  for (const zeile of (b.data ?? []) as { id: string; entwurf: Json | null; entwurf_geaendert_am: string | null }[]) {
    const entwurf = zeile.entwurf ?? null;
    const zahlung = zahlungen.get(String(zeile.id));
    const neu = entwurf !== null && typeof entwurf === 'object' && !Array.isArray(entwurf) && zahlung !== undefined
      ? { ...entwurf, ...zahlung } : entwurf;
    raus.set(String(zeile.id), { entwurf: neu, entwurf_geaendert_am: zeile.entwurf_geaendert_am ?? null });
  }
  return raus;
}
