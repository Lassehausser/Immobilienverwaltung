// Die Daten zur Vorbelegung des Verteilerschluessels. ADR 0254.
//
// Liest, was lib/schluesselvorlage.ts braucht: die alten Abrechnungen eines
// Objekts mit ihren Zeilen, die bestaetigte Praxis und die vermieteten
// Einheiten. Entschieden wird dort, nicht hier; diese Datei laedt und formt.
//
// Drei Leser: die Rechnungsseite ueber `praxisstand` (GET
// /api/objekte/[id]/umlagepraxis), das Bestaetigen einer Rechnung (Herkunft
// des Schluessels) und die Liste der Abrechnungen (Durchsicht).

import type { Umlageschluessel } from '../katalog.ts';
import type { Fehler, Schluesselvorlage as Vertragsvorlage } from '../vertrag.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import {
  messdienstMitBetraegen, nenntDirektzuordnung, type Altblatt, type Belegzusammenhang, type GemerkterAnteil,
  type Schluesselvorlage, type Vorlagengrundlage,
} from '../schluesselvorlage.ts';
import { juengsteLesung } from './feldabgleich.ts';
import { ohneGaragen } from '../garage.ts';
import { wohnungenDerAbrechnungen } from './wohnung-der-abrechnung.ts';

/** Die rohen Zeilen, aus denen die Grundlage entsteht. Eine Form je Tabelle. */
export type Vorlagenrohdaten = {
  abrechnungen: readonly {
    id: string; beleg_id: string; objekt_id: string; zeitraum_bis: string;
    /** Fuer die Anteile einer Direktzuordnung (ADR 0357). Freiwillig fuer Nachbauten ohne sie. */
    zeitraum_von?: string;
  }[];
  positionen: readonly {
    id: string; eigene_abrechnung_id: string; kostenart_id: string | null;
    schluessel: Umlageschluessel | null; schluessel_text: string | null;
    /** Fuer die Anteile (ADR 0357). Freiwillig. */
    betrag_einheit_cent?: number | null;
    gesamt_cent?: number | null;
  }[];
  /**
   * Die Einheit jeder eigenen Abrechnung, je Beleg: eingetragen oder nach
   * ADR 0356 gefunden (`wohnungenDerAbrechnungen`). Null: keine eindeutige.
   * Fehlt: nicht gesucht, dann gibt es keine Anteile aus der Abrechnung.
   */
  einheitJeBeleg?: ReadonlyMap<string, string | null>;
  /** Die gemerkten Anteile (`umlagepraxis_anteil`, ADR 0357). Freiwillig. */
  gemerkt?: readonly {
    objekt_id: string; kostenart_id: string; einheit_id: string | null; anteil: number;
    herkunft: string; quelle_beleg_id: string | null; zeitraum_von: string | null; zeitraum_bis: string | null;
  }[];
  zuordnungen: readonly { eigene_abrechnung_position_id: string; kostenart_id: string }[];
  /** Die Blaetter der alten Abrechnungen, fuer den Haken des Vermieters. */
  belege: readonly { id: string; vom_nutzer_geprueft: boolean }[];
  praxis: readonly {
    objekt_id: string; kostenart_id: string; schluessel: Umlageschluessel;
    gilt_ab_jahr: number; quelle_beleg_id: string | null;
    /** Seit Migration 0088. Freiwillig fuer Nachbauten ohne die Spalte. */
    einheit_id?: string | null;
  }[];
  einheiten: readonly { id: string; objekt_id: string; wird_vermietet: boolean; nutzungsart?: string | null }[];
  kostenarten: readonly { id: string; code: string }[];
};

/**
 * Formt die rohen Zeilen zur Grundlage je Objekt. Rein, damit die Regel ohne
 * Datenbank pruefbar ist und die Probe an gesicherten Daten sie benutzt.
 *
 * **Welche Kostenart an einer alten Zeile zaehlt:** die Zuordnung je Zeile
 * (`eigene_abrechnung_position_kostenart`, Migration 0063), und nur wenn es
 * fuer die Zeile keine gibt, `kostenart_id` (der Rueckfall aus ADR 0215,
 * Punkt 8, wie in `praxisvorschlag`). `kostenart_vorschlag_id` und die
 * Kandidaten zaehlen nie: sie sind ein Vorschlag des Lesens, keine
 * Zuordnung, die der Vermieter bestaetigt hat. ADR 0254, Punkt 2.
 */
const zahlOderNull = (w: unknown): number | null => (w === null || w === undefined || w === '' || !Number.isFinite(Number(w)) ? null : Number(w));

export function vorlagengrundlagenAus(roh: Vorlagenrohdaten, objektIds: readonly string[]): Map<string, Vorlagengrundlage> {
  const codeNach = new Map(roh.kostenarten.map((k) => [k.id, k.code]));
  const geprueft = new Map(roh.belege.map((b) => [b.id, b.vom_nutzer_geprueft === true]));

  const codesJeZeile = new Map<string, string[]>();
  for (const z of roh.zuordnungen) {
    const code = codeNach.get(z.kostenart_id);
    if (code === undefined) continue;
    codesJeZeile.set(z.eigene_abrechnung_position_id, [...(codesJeZeile.get(z.eigene_abrechnung_position_id) ?? []), code]);
  }
  const zeilenJeKopf = new Map<string, Altblatt['zeilen']>();
  for (const p of roh.positionen) {
    const alt = p.kostenart_id === null ? undefined : codeNach.get(p.kostenart_id);
    const codes = codesJeZeile.get(p.id) ?? (alt === undefined ? [] : [alt]);
    zeilenJeKopf.set(p.eigene_abrechnung_id, [...(zeilenJeKopf.get(p.eigene_abrechnung_id) ?? []), {
      kostenartCodes: [...new Set(codes)].sort(),
      schluessel: p.schluessel ?? null,
      schluesselText: p.schluessel_text ?? null,
      betragEinheitCent: zahlOderNull(p.betrag_einheit_cent),
      gesamtCent: zahlOderNull(p.gesamt_cent),
    }]);
  }

  const ergebnis = new Map<string, Vorlagengrundlage>();
  for (const objektId of objektIds) {
    ergebnis.set(objektId, {
      blaetter: roh.abrechnungen
        .filter((a) => a.objekt_id === objektId)
        .map((a) => ({
          belegId: a.beleg_id,
          jahr: Number(String(a.zeitraum_bis).slice(0, 4)),
          // Ein Blatt, dessen Zustand nicht zu lesen war, gilt als ungeprueft.
          geprueft: geprueft.get(a.beleg_id) ?? false,
          zeilen: zeilenJeKopf.get(a.id) ?? [],
          ...(roh.einheitJeBeleg !== undefined ? { einheitId: roh.einheitJeBeleg.get(a.beleg_id) ?? null } : {}),
          ...(a.zeitraum_von !== undefined
            ? { zeitraumVon: String(a.zeitraum_von).slice(0, 10), zeitraumBis: String(a.zeitraum_bis).slice(0, 10) }
            : {}),
        })),
      praxis: roh.praxis
        .filter((p) => p.objekt_id === objektId && codeNach.has(p.kostenart_id))
        .map((p) => ({
          kostenartCode: codeNach.get(p.kostenart_id)!,
          schluessel: p.schluessel,
          giltAbJahr: Number(p.gilt_ab_jahr),
          quelleBelegId: p.quelle_beleg_id ?? null,
          einheitId: p.einheit_id ?? null,
        })),
      vermieteteEinheiten: roh.einheiten
        .filter((e) => e.objekt_id === objektId && e.wird_vermietet)
        .map((e) => e.id)
        .sort(),
      // `roh.einheiten` kommt schon ohne Garagen (ladeVorlagengrundlagen);
      // fuer Nachbauten hier noch einmal (ADR 0346).
      einheitenOhneGaragen: ohneGaragen(roh.einheiten.filter((e) => e.objekt_id === objektId)).map((e) => e.id).sort(),
      gemerkteAnteile: (roh.gemerkt ?? [])
        .filter((a) => a.objekt_id === objektId && codeNach.has(a.kostenart_id))
        .map((a): GemerkterAnteil => ({
          kostenartCode: codeNach.get(a.kostenart_id)!,
          einheitId: a.einheit_id ?? null,
          anteil: Number(a.anteil),
          herkunft: a.herkunft === 'abrechnung' ? 'abrechnung' : 'hand',
          quelleBelegId: a.quelle_beleg_id ?? null,
          zeitraumVon: a.zeitraum_von === null ? null : String(a.zeitraum_von).slice(0, 10),
          zeitraumBis: a.zeitraum_bis === null ? null : String(a.zeitraum_bis).slice(0, 10),
        })),
    });
  }
  return ergebnis;
}

/**
 * Liest die Grundlage der Vorbelegung fuer die genannten Objekte.
 *
 * Alle Abfragen laufen unter den Zugriffsregeln des Angemeldeten; ein fremdes
 * Objekt liefert eine leere Grundlage, also keine Vorbelegung.
 */
export async function ladeVorlagengrundlagen(
  angemeldet: Angemeldet,
  objektIds: readonly string[],
): Promise<Map<string, Vorlagengrundlage> | Fehler> {
  const { client } = angemeldet;
  const ids = [...new Set(objektIds)];
  if (ids.length === 0) return new Map();

  const [abrechnungen, praxis, einheiten, kostenarten, gemerkt] = await Promise.all([
    client.from('eigene_abrechnung')
      .select('id, beleg_id, objekt_id, einheit_id, zeitraum_von, zeitraum_bis, nutzung_von, nutzung_bis')
      .in('objekt_id', ids).order('id'),
    client.from('umlagepraxis').select('objekt_id, kostenart_id, schluessel, gilt_ab_jahr, quelle_beleg_id, einheit_id').in('objekt_id', ids),
    client.from('einheit').select('id, objekt_id, bezeichnung, etage, wird_vermietet, nutzungsart').in('objekt_id', ids),
    client.from('kostenart').select('id, code'),
    client.from('umlagepraxis_anteil')
      .select('objekt_id, kostenart_id, einheit_id, anteil, herkunft, quelle_beleg_id, zeitraum_von, zeitraum_bis')
      .in('objekt_id', ids).order('einheit_id'),
  ]);
  if (abrechnungen.error) return fehler('serverfehler', `Alte Abrechnungen lesen: ${abrechnungen.error.message}`);
  if (praxis.error) return fehler('serverfehler', `Umlagepraxis lesen: ${praxis.error.message}`);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  if (kostenarten.error) return fehler('serverfehler', `Katalog lesen: ${kostenarten.error.message}`);
  if (gemerkt.error) return fehler('serverfehler', `Gemerkte Anteile lesen: ${gemerkt.error.message}`);

  const kopfIds = abrechnungen.data.map((a) => a.id);
  const [positionen, belege] = await Promise.all([
    client.from('eigene_abrechnung_position')
      .select('id, eigene_abrechnung_id, kostenart_id, schluessel, schluessel_text, betrag_einheit_cent, gesamt_cent')
      .in('eigene_abrechnung_id', kopfIds).order('id'),
    client.from('beleg').select('id, vom_nutzer_geprueft')
      .in('id', [...new Set(abrechnungen.data.map((a) => a.beleg_id))]),
  ]);
  if (positionen.error) return fehler('serverfehler', `Zeilen der alten Abrechnungen lesen: ${positionen.error.message}`);
  if (belege.error) return fehler('serverfehler', `Blaetter lesen: ${belege.error.message}`);

  const zuordnungen = await client.from('eigene_abrechnung_position_kostenart')
    .select('eigene_abrechnung_position_id, kostenart_id')
    .in('eigene_abrechnung_position_id', positionen.data.map((p) => p.id));
  if (zuordnungen.error) return fehler('serverfehler', `Kostenarten der alten Abrechnungen lesen: ${zuordnungen.error.message}`);

  // Die Einheit jeder alten Abrechnung (ADR 0356, Punkt 1), nur gesucht, wo
  // eine Zeile eine Direktzuordnung nennt: nur dafuer braucht die Vorlage sie
  // (die Anteile, ADR 0357). Ein reiner Leseweg; faellt die Suche aus, gilt
  // die eingetragene Einheit.
  const mitDirektzuordnung = positionen.data.some((p) => p.schluessel === 'direktzuordnung' || nenntDirektzuordnung(p.schluessel_text));
  const stand = mitDirektzuordnung
    // Ohne die Garagen (ADR 0346): eine Abrechnung soll nie auf eine Garage
    // fallen und ihr so einen Anteil vorbelegen.
    ? await wohnungenDerAbrechnungen(angemeldet, abrechnungen.data, ohneGaragen(einheiten.data))
    : null;

  return vorlagengrundlagenAus({
    abrechnungen: abrechnungen.data,
    positionen: positionen.data,
    zuordnungen: zuordnungen.data,
    belege: belege.data,
    praxis: praxis.data,
    // Ohne die Garagen: sie zaehlen bei keiner Verteilung (ADR 0346).
    einheiten: ohneGaragen(einheiten.data),
    kostenarten: kostenarten.data,
    gemerkt: gemerkt.data,
    ...(stand !== null ? { einheitJeBeleg: new Map([...stand].map(([beleg, w]) => [beleg, w.einheit_id])) } : {}),
  }, ids);
}

/** Die Vorlage in der Form des Vertrags. */
export function alsVertragsvorlage(v: Schluesselvorlage): Vertragsvorlage {
  return {
    kostenart_code: v.kostenartCode,
    vorbelegung: v.vorbelegung === null ? null : {
      schluessel: v.vorbelegung.schluessel,
      einheit_id: v.vorbelegung.einheitId,
      herkunft: v.vorbelegung.herkunft,
      jahr: v.vorbelegung.jahr,
      quelle_beleg_ids: v.vorbelegung.quelleBelegIds,
      noch_nicht_geprueft: v.vorbelegung.nochNichtGeprueft,
    },
    ohne_vorbelegung: v.ohneVorbelegung,
    katalog_vorschlag: v.katalogVorschlag,
    anteile: v.anteile == null ? null : {
      anteile: v.anteile.anteile.map((a) => ({ einheit_id: a.einheitId, anteil: a.anteil })),
      herkunft: v.anteile.herkunft,
      gemerkt: v.anteile.gemerkt,
      zeitraum_von: v.anteile.zeitraumVon,
      zeitraum_bis: v.anteile.zeitraumBis,
      quelle_beleg_ids: v.anteile.quelleBelegIds,
      noch_nicht_geprueft: v.anteile.nochNichtGeprueft,
    },
  };
}

/**
 * Was die Vorbelegung ueber einen Beleg wissen muss (Heizung und Warmwasser,
 * ADR 0254 Punkt 2a): ob er eine Messdienstabrechnung mit Betraegen je
 * Einheit ist. Ein fremder oder fehlender Beleg ist ein Fehler, kein "nein";
 * ebenso eine Kennung, die keine ist (422 statt eines Datenbankfehlers), und
 * ein Beleg eines anderen Objekts. Ein Beleg im Eingang (ohne Objekt) zaehlt.
 */
export async function ladeBelegzusammenhang(
  angemeldet: Angemeldet,
  belegId: string,
  objektId: string,
): Promise<Belegzusammenhang | Fehler> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(belegId)) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'beleg');
  }
  const beleg = await angemeldet.client.from('beleg').select('id, objekt_id, geltende_art').eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg lesen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' }, 'beleg');
  if (beleg.data.objekt_id !== null && beleg.data.objekt_id !== objektId) {
    return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'dokument' }, 'beleg');
  }
  if (beleg.data.geltende_art !== 'messdienstabrechnung') return { belegId, messdienstMitBetraegen: false };
  const lesung = await juengsteLesung(angemeldet.client, belegId);
  if (lesung !== null && 'ok' in lesung) return lesung;
  return { belegId, messdienstMitBetraegen: messdienstMitBetraegen(beleg.data.geltende_art, lesung?.vorschlag ?? null) };
}

/**
 * Je Kostenart, was ihre juengste Rechnung im Objekt herausgenommen und
 * gezaehlt hat (ADR 0510, Punkt 4). Rein. Die juengste ist die mit dem
 * spaetesten Ende des Leistungszeitraums, bei Gleichstand die erste der
 * Liste. Eine Einheit, die es nicht mehr gibt, faellt weg; was danach
 * nichts mehr sagt, steht nicht da.
 */
export function zuletztJeKostenart(
  zeilen: readonly {
    kostenart_id: string | null; leistungszeitraum_bis: string;
    ohne_einheiten: readonly string[] | null; anteile_bezeichnung: string | null;
  }[],
  codeNach: ReadonlyMap<string, string>,
  einheitIds: ReadonlySet<string>,
): Map<string, { ohne_einheiten: string[]; anteile_bezeichnung: string | null }> {
  const juengste = new Map<string, (typeof zeilen)[number]>();
  for (const z of zeilen) {
    const code = z.kostenart_id === null ? undefined : codeNach.get(z.kostenart_id);
    if (code === undefined) continue;
    const da = juengste.get(code);
    if (!da || z.leistungszeitraum_bis > da.leistungszeitraum_bis) juengste.set(code, z);
  }
  const raus = new Map<string, { ohne_einheiten: string[]; anteile_bezeichnung: string | null }>();
  for (const [code, z] of juengste) {
    const ohne = [...new Set(z.ohne_einheiten ?? [])].filter((id) => einheitIds.has(id)).sort();
    const bezeichnung = z.anteile_bezeichnung?.trim() || null;
    if (ohne.length > 0 || bezeichnung !== null) raus.set(code, { ohne_einheiten: ohne, anteile_bezeichnung: bezeichnung });
  }
  return raus;
}
