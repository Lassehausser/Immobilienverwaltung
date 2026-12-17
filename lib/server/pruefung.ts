// Die Schritte Pruefen und Kosten des Abrechnungslaufs, ADR 0066.
//
// Beide haengen an **Objekt und Jahr** und nicht an einer Abrechnung: sie
// kommen vor dem Rechnen, und eine Zeile in `abrechnung` entsteht erst beim
// Festhalten (ADR 0054). Der Zeitraum entsteht aus dem Wirtschaftsjahr des
// Objekts, wie ueberall im Projekt.
//
// **Was hier geprueft wird, prueft das System.** Was der Vermieter dazu sagt,
// steht daneben und ueberschreibt es nicht: eine bestaetigte Luecke bleibt eine
// Luecke, sie ist nur beantwortet. Das ist der Unterschied zwischen einer
// Pruefung und einer Bestaetigungsabfrage, den ADR 0002 macht.

import { traegtKeineEigenenKosten } from '../abschlag.ts';
import { artenDerLetztenEigenen, vorjahresartenBelegt } from '../erstellbar.ts';
import {
  anteileAus, belegImAbrechnungszeitraum, betraegeJeEinheitAus, kostengruppen, ladeMessdienstposten, ladeUndRechne,
  nachfristEnde, umlagefaehigGesamtCent, vorwegabzugGesamtCent, wirtschaftsjahr, zeilenDerAbrechnung, zeilenNachLeistung,
  type Vorgabedaten,
} from './abrechnung.ts';
import { inStuecken } from './stuecke.ts';
import { abgeschlosseneStaende, type Fassungszustand } from '../abschluss.ts';
import { geltendePraxis } from './eigene-abrechnung.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { alsVertragsvorlage, ladeBelegzusammenhang, ladeVorlagengrundlagen } from './schluesselvorlage.ts';
import { schluesselvorlage, type Belegzusammenhang, type Schluesselherkunft } from '../schluesselvorlage.ts';
import { ersterHauptmieter, mieterJeMietverhaeltnis } from './mieter.ts';
import { ANGEBOTEN, kostenart, OHNE_KOSTENART, OHNE_KOSTENART_TEXT } from '../katalog.ts';
import { antwortAus } from '../klaerung.ts';
import { fristEnde } from '../abrechnung/zeit.ts';
import { doppelteKostenpositionen } from '../doppelerfassung.ts';
import { istImZeitraum, sollImZeitraum, zeilenFuerVorauszahlung, type Vorauszahlungsstufe, type Zahlungsrohzeile } from '../zahlungen.ts';
import { ganzBezahltImZeitraum } from './mieteingang.ts';
import {
  abflussjahr, abrechnungsjahr, abrechnungsjahrVon, alsMonat, beginnAus, leistungszeitraumDerZeilen, zahlungsmonate,
  type Jahresbeginn,
} from '../abfluss.ts';
import { buendeleHindernisse, type Buendelzusatz } from '../hindernisbuendel.ts';
import type {
  Abrechnungsentwurf, Abrechnungshinweis, Abrechnungsposition, Entwurfsliste, Fehler, Freigabe, Hindernisbuendel,
  Pruefbestaetigung, Pruefmietverhaeltnis, Pruefung, Serverhindernis, Umlageschluessel,
  Vorauszahlungsstufenherkunft, Zahlungen, Zahlungseingang, Zahlungskontovorschlag, Zahlungsmietverhaeltnis, Zahlungsstand,
} from '../vertrag.ts';
import { ohneGaragen } from '../garage.ts';
import { stufenImZeitraum, type Zeitstufe } from '../stufen-im-zeitraum.ts';
import { ladeAbrechnungenDesHauses, vorauszahlungsvergleicheDesHauses } from './wohnung-der-abrechnung.ts';
import { behaltenSchluessel, behaltenVon, nachBehaltenen } from '../vorauszahlungsvergleich.ts';
import { ladeAusgangsangaben, maengelDesHauses } from './ausgangsangaben.ts';
import { kontoinhaberAbweichung } from '../ausgang/angaben.ts';
import { kontovorschlagMitZiel, ladeZahlungskontoVorschlag } from './zahlungskonto.ts';
import { herkunftDerStufe } from '../betragsherkunft.ts';
import { herkunftDerVorauszahlung, herkunftImZeitraum, stufenschluessel } from '../vorauszahlungsherkunft.ts';
import { stufenAusEigenenAbrechnungen } from './vorauszahlungsherkunft.ts';
import { imArchiv } from '../fremde-abrechnung.ts';
import { heute, laufenderMonat } from './heute.ts';
import { faelligeJahre } from './offene-punkte.ts';
import { belegteStufen } from './bisherige-betraege-lesen.ts';

/** Die Mietverhaeltnisse, wie `belegteStufen` sie braucht (ADR 0519). */
function mvKurz(mvs: readonly Record<string, unknown>[]): { id: string; beginn: string; ende: string | null }[] {
  return mvs.map((m) => ({ id: String(m.id), beginn: String(m.beginn), ende: (m.ende as string | null) ?? null }));
}

/** Die gespeicherten Stufen der Vorauszahlung, wie `belegteStufen` sie braucht. */
function alsVzZeilen(daten: unknown): { mietverhaeltnis_id: string; gueltig_ab: string; betriebskosten_cent: number | null; heizkosten_cent: number | null }[] {
  return ((daten ?? []) as Record<string, unknown>[]).map((z) => ({
    mietverhaeltnis_id: String(z.mietverhaeltnis_id),
    gueltig_ab: String(z.gueltig_ab),
    betriebskosten_cent: z.betriebskosten_cent === null || z.betriebskosten_cent === undefined ? null : Number(z.betriebskosten_cent),
    heizkosten_cent: z.heizkosten_cent === null || z.heizkosten_cent === undefined ? null : Number(z.heizkosten_cent),
  }));
}


/** Eine Kostenzeile aus der Datenbank in der Form, die die Regel aus ADR 0290 braucht. */
function alsLeistungszeile(k: Record<string, unknown>) {
  return {
    k,
    leistungszeitraum_von: String(k.leistungszeitraum_von ?? ''),
    leistungszeitraum_bis: String(k.leistungszeitraum_bis ?? k.leistungszeitraum_von ?? ''),
    umlageschluessel: (k.umlageschluessel as string | null) ?? null,
    betrag_cent: (k.betrag_cent as number | string | null) ?? null,
  };
}

/**
 * Was die Zeile eines Mietverhaeltnisses im Schritt Pruefen ueber
 * Vorauszahlung und Personen sagt. Rein, damit es sich ohne Datenbank pruefen
 * laesst.
 *
 * Gezeigt wird, was im Abrechnungszeitraum gilt, und nicht die aelteste
 * Stufe ueberhaupt (Issue #1040, Ablauf D4). Die beiden Einzelwerte sind die
 * Stufe zu Beginn des Nutzungsteils, die Listen alle Stufen darin, damit ein
 * Wechsel im Zeitraum mit Datum zu sehen ist. Die Regel steht in
 * `stufenImZeitraum`.
 */
export function stufenDerPruefung(
  vorauszahlungen: readonly Zeitstufe[],
  personen: readonly Zeitstufe[],
  nutzung: { von: string; bis: string },
): Pick<Pruefmietverhaeltnis,
  'personen_hundertstel' | 'vorauszahlung_monat_cent' | 'personen_stufen' | 'vorauszahlung_stufen'> {
  const vz = stufenImZeitraum(vorauszahlungen, nutzung);
  const pz = stufenImZeitraum(personen, nutzung);
  return {
    personen_hundertstel: pz[0]?.wert ?? null,
    vorauszahlung_monat_cent: vz[0]?.wert ?? null,
    personen_stufen: pz.map((s) => ({ ab: s.ab, hundertstel: s.wert })),
    vorauszahlung_stufen: vz.map((s) => ({ ab: s.ab, monat_cent: s.wert })),
  };
}

export type Pruefungsantwort = Pruefung | Fehler;
export type Zahlungsantwort = Zahlungen | Fehler;
export type Entwurfsantwort = Entwurfsliste | Fehler;
export type { Pruefbestaetigung, Zahlungseingang };

const TAG = 24 * 60 * 60 * 1000;


function tageBis(ziel: string, stichtag: string = heute()): number {
  return Math.round((Date.parse(`${ziel}T00:00:00Z`) - Date.parse(`${stichtag}T00:00:00Z`)) / TAG);
}

/**
 * Die Frist zu einem Zeitraumende, wie die Pruefung und die Liste sie nennen.
 *
 * Eine Stelle fuer beide: die Objekte-Seite liest die Frist aus der Liste der
 * Entwuerfe und nicht mehr aus einer Pruefung je Haus (Issue #491). Zwei
 * Rechnungen koennten auseinanderlaufen, eine kann es nicht.
 *
 * `stichtag` ist nur fuer Tests; der Server nimmt immer heute.
 */
export function fristZu(
  bis: string,
  stichtag: string = heute(),
): Pick<Pruefung, 'frist_ende' | 'frist_abgelaufen' | 'tage_bis_frist'> {
  const frist = fristEnde(bis);
  return {
    frist_ende: frist,
    frist_abgelaufen: frist < stichtag,
    tage_bis_frist: tageBis(frist, stichtag),
  };
}

/** Objekt, Zeitraum und die Zeilen, die beide Schritte brauchen. */
async function grundlage(angemeldet: Angemeldet, objektId: string, jahr: number) {
  const { client } = angemeldet;

  const objekt = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag')
    .eq('id', objektId).maybeSingle();
  if (objekt.error) return { fehler: fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`) };
  if (!objekt.data) {
    return { fehler: absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' }) };
  }

  const o = objekt.data as Record<string, unknown>;
  const zeitraum = wirtschaftsjahr(
    Number(o.wirtschaftsjahr_beginn_monat), Number(o.wirtschaftsjahr_beginn_tag), jahr,
  );

  const alle = await client.from('einheit').select('id, bezeichnung, nutzungsart').eq('objekt_id', objektId);
  if (alle.error) {
    return { fehler: fehler('serverfehler', `Einheiten lesen: ${alle.error.message}`) };
  }
  // Ohne die Garagen: ihr Mietverhaeltnis wird nicht abgerechnet (ADR 0346).
  const einheiten = { data: ohneGaragen(alle.data) };
  const einheitIds = (einheiten.data as Record<string, unknown>[]).map((e) => String(e.id));
  const bezeichnungJeEinheit = new Map(
    (einheiten.data as Record<string, unknown>[]).map((e) => [String(e.id), String(e.bezeichnung ?? '')]),
  );

  if (einheitIds.length === 0) {
    return { zeitraum, einheitIds, bezeichnungJeEinheit, mvs: [] as Record<string, unknown>[] };
  }

  const mvs = await client.from('mietverhaeltnis')
    .select('id, einheit_id, beginn, ende').in('einheit_id', einheitIds).order('beginn');
  if (mvs.error) {
    return { fehler: fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`) };
  }

  // Nur die, die den Zeitraum beruehren. Leerstand ist die Luecke dazwischen.
  const imZeitraum = (mvs.data as Record<string, unknown>[]).filter((m) => {
    const beginn = String(m.beginn);
    const ende = (m.ende as string | null) ?? null;
    return beginn <= zeitraum.bis && (ende === null || ende >= zeitraum.von);
  });

  return { zeitraum, einheitIds, bezeichnungJeEinheit, mvs: imZeitraum };
}

// --- Schritt Pruefen ---------------------------------------------------------

/**
 * Was vor dem Rechnen zu sehen ist.
 *
 * Die Hindernisse kommen aus `ladeUndRechne`: derselbe Weg, den auch der
 * Schritt Bestaetigen geht. Sie hier noch einmal zu bestimmen hiesse, dieselbe
 * Regel an zwei Stellen zu fuehren, und die zweite waere die, die vergessen
 * wird.
 */
export async function ladePruefung(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<Pruefungsantwort> {
  const { client } = angemeldet;
  // Grundlage und eigene Abrechnungen des Hauses haengen nicht voneinander ab
  // und laufen zugleich (#1364: gemessen 7,3 s, davon 7,0 s Warten auf die
  // Datenbank in 34 Runden nacheinander).
  const [basis, haus] = await Promise.all([
    grundlage(angemeldet, objektId, jahr),
    // Die eigenen Abrechnungen des Hauses mit ihren Wohnungen, einmal geladen
    // fuer den Vorschlag am Hindernis und den Vergleich der Vorauszahlung
    // (ADR 0356). Hier wird nur gelesen: die stillen Flaechen traegt
    // `POST /api/objekte/[id]/wohnflaechen` ein, vor diesem Aufruf.
    ladeAbrechnungenDesHauses(angemeldet, objektId),
  ]);
  if ('fehler' in basis && basis.fehler) return basis.fehler;
  const { zeitraum, bezeichnungJeEinheit, mvs } = basis as {
    zeitraum: { von: string; bis: string };
    bezeichnungJeEinheit: Map<string, string>;
    mvs: Record<string, unknown>[];
  };
  const mvIds = mvs.map((m) => String(m.id));

  // Was neben dem Lauf gelesen wird, haengt nicht an seinem Ergebnis und laeuft
  // deshalb zugleich mit ihm (#1364). Die Reihenfolge der Absagen bleibt die
  // von vorher: zuerst der Lauf, dann die Lesungen in ihrer alten Reihenfolge.
  // Gefangen wie in den anderen Aufrufern: ohne das kaeme ein Abbruch der
  // Datenbank als rohe 500 aus Next, ohne Form und ohne Protokoll.
  const lauf = ladeUndRechne(angemeldet, objektId, jahr, undefined, 'ok' in haus ? {} : { abrechnungenDesHauses: haus })
    .then((b) => ({ ok: true as const, befund: b }), (e: unknown) => ({ ok: false as const, e }));
  // Was aus der Umlagepraxis dieses Hauses weggefallen ist, weil eine
  // uebernommene Abrechnung jetzt zu einem anderen gehoert (ADR 0263, Punkt 5).
  const wegfallLesen = ladeWegfallhinweise(angemeldet, objektId);
  const mieterLesen = mieterJeMietverhaeltnis(angemeldet, mvIds);
  // Die Stufen je Mietverhaeltnis, wie sie gespeichert sind. Welche davon im
  // Zeitraum gelten, entscheidet `stufenDerPruefung` unten, je Nutzungsteil.
  // `Promise.resolve`, weil eine Abfrage erst beim Abwarten losgeht.
  const vzLesen = mvIds.length === 0 ? null : Promise.resolve(client.from('vorauszahlung_zeitraum')
    .select('mietverhaeltnis_id, gueltig_ab, betriebskosten_cent, heizkosten_cent')
    .in('mietverhaeltnis_id', mvIds).order('gueltig_ab'));
  const pzLesen = mvIds.length === 0 ? null : Promise.resolve(client.from('personenzahl_zeitraum')
    .select('mietverhaeltnis_id, gueltig_ab, personen_hundertstel')
    .in('mietverhaeltnis_id', mvIds).order('gueltig_ab'));
  // Nur die bestaetigten Luecken und die behaltenen Vorauszahlungen
  // (ADR 0488). Eine Bestaetigung je Mietverhaeltnis ("Stimmt") wird seit
  // ADR 0369, Punkt 1, nicht mehr gelesen: nichts rechnete damit, nichts
  // sperrte, und im Abschluss hiess sie wie die Freigabe. Was noch in
  // `abrechnung_pruefung` steht, bleibt liegen.
  const bestaetigungenLesen = Promise.resolve(client.from('abrechnung_pruefung')
    .select('art, schluessel').eq('objekt_id', objektId).eq('jahr', jahr).in('art', ['luecke', 'vorauszahlung_behalten']));
  const lueckenLesen = (async () => {
    const bestaetigt = await bestaetigungenLesen;
    if (bestaetigt.error) return fehler('serverfehler', `Bestaetigungen lesen: ${bestaetigt.error.message}`);
    const bestaetigteLuecken = new Set<string>();
    for (const b of (bestaetigt.data ?? []) as Record<string, unknown>[]) {
      if (b.art === 'luecke') bestaetigteLuecken.add(String(b.schluessel));
    }
    return vergleicheKostenarten(angemeldet, objektId, jahr, bestaetigteLuecken);
  })();
  // Die Vorauszahlung gegen die eigenen Abrechnungen (ADR 0356, Punkt 3).
  const vergleicheLesen = vorauszahlungsvergleicheDesHauses(angemeldet, haus, mvs.map((m) => ({
    id: String(m.id), einheit_id: String(m.einheit_id), beginn: String(m.beginn), ende: (m.ende as string | null) ?? null,
  })));
  // Was beim Erzeugen der Dokumente fehlen wuerde, schon hier (ADR 0369,
  // Punkt 3): dieselbe Pruefung wie in `erzeugeEntwurf`, als Hinweis, der
  // nichts anhaelt. Fuer die Mietverhaeltnisse des Zeitraums, am Tag der
  // Abfrage.
  const angabenLesen = ladeAusgangsangaben(angemeldet, objektId, mvIds, heute());

  const gelaufen = await lauf;
  if (!gelaufen.ok) {
    // Was daneben schon laeuft, wird abgewartet, damit kein Fehler darin
    // unbeachtet bleibt.
    await Promise.allSettled([wegfallLesen, mieterLesen, vzLesen, pzLesen, lueckenLesen, vergleicheLesen, angabenLesen]);
    const e = gelaufen.e;
    return fehler('serverfehler', `Abrechnung prüfen: ${e instanceof Error ? e.message : String(e)}`);
  }
  const befund = gelaufen.befund;
  const hindernisse = befund.ok ? [] : befund.gruende;
  // Dieselbe Frage einmal (ADR 0374): aus denselben Hindernissen, daneben.
  const [gebuendelt, wegfall, mieter, vz, pz, vollstaendigkeit, vergleiche, angaben] = await Promise.all([
    buendelDerPruefung(angemeldet, objektId, jahr, hindernisse, zeitraum),
    wegfallLesen, mieterLesen, vzLesen, pzLesen, lueckenLesen, vergleicheLesen, angabenLesen,
  ]);
  if (!Array.isArray(gebuendelt)) return gebuendelt;
  // Was nicht in die Abrechnung eingeht, und warum (ADR 0259). Aus demselben
  // Lauf wie die Hindernisse, aus demselben Grund: eine Regel, ein Ort.
  const ausgelassen = befund.ausgelassen ?? [];
  if (!Array.isArray(wegfall)) return wegfall;
  // Darin auch die abweichende Wohnflaeche (ADR 0385), aus dem Lauf, weil nur
  // er weiss, ob nach Flaeche verteilt wird. Faellt das Laden des Hauses aus,
  // fehlt sie, wie der Vergleich der Vorauszahlung.
  const hinweiseAbrechnung = [...(befund.hinweise_abrechnung ?? []), ...wegfall];
  if (!(mieter instanceof Map)) return mieter;

  const roh = { vz: new Map<string, Zeitstufe[]>(), pz: new Map<string, Zeitstufe[]>() };
  const anhaengen = (karte: Map<string, Zeitstufe[]>, id: string, s: Zeitstufe) =>
    karte.set(id, [...(karte.get(id) ?? []), s]);
  if (vz !== null) {
    if (vz.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${vz.error.message}`);
    for (const z of (vz.data ?? []) as Record<string, unknown>[]) {
      anhaengen(roh.vz, String(z.mietverhaeltnis_id), {
        ab: String(z.gueltig_ab),
        wert: Number(z.betriebskosten_cent ?? 0) + Number(z.heizkosten_cent ?? 0),
      });
    }
    // Dieselben Stufen ohne Frage wie in der Rechnung (ADR 0519, Punkt 4).
    const belegt = await belegteStufen(angemeldet, mvKurz(mvs), alsVzZeilen(vz.data), zeitraum);
    if (!Array.isArray(belegt)) return belegt;
    for (const b of belegt) {
      anhaengen(roh.vz, b.mietverhaeltnis_id, { ab: b.gueltig_ab, wert: b.betriebskosten_cent + b.heizkosten_cent });
      roh.vz.set(b.mietverhaeltnis_id, [...(roh.vz.get(b.mietverhaeltnis_id) ?? [])].sort((x, y) => x.ab.localeCompare(y.ab)));
    }
  }
  if (pz !== null) {
    if (pz.error) return fehler('serverfehler', `Personenzahlen lesen: ${pz.error.message}`);
    for (const z of (pz.data ?? []) as Record<string, unknown>[]) {
      anhaengen(roh.pz, String(z.mietverhaeltnis_id), {
        ab: String(z.gueltig_ab), wert: Number(z.personen_hundertstel ?? 0),
      });
    }
  }
  if ('code' in vollstaendigkeit) return vollstaendigkeit;
  // Ohne Fehler gelesen: sonst stuende hier schon die Absage aus den Luecken.
  const behalten = new Set(((await bestaetigungenLesen).data ?? [])
    .filter((b) => b.art === 'vorauszahlung_behalten').map((b) => String(b.schluessel)));

  const liste: Pruefmietverhaeltnis[] = mvs.map((m) => {
    const id = String(m.id);
    const beginn = String(m.beginn);
    const ende = (m.ende as string | null) ?? null;
    const nutzung = {
      von: beginn > zeitraum.von ? beginn : zeitraum.von,
      bis: ende !== null && ende < zeitraum.bis ? ende : zeitraum.bis,
    };
    return {
      id,
      einheit_bezeichnung: bezeichnungJeEinheit.get(String(m.einheit_id)) ?? '',
      hauptmieter: ersterHauptmieter(mieter.get(id)),
      beginn,
      ende,
      nutzung_von: nutzung.von,
      nutzung_bis: nutzung.bis,
      ...stufenDerPruefung(roh.vz.get(id) ?? [], roh.pz.get(id) ?? [], nutzung),
      // Veraltet (ADR 0369, Punkt 1): immer wahr, damit eine Anzeige, die
      // das Feld noch liest, nicht "nicht bestaetigt" sagt.
      bestaetigt: true,
      // Null, solange die Antwort „Eingetragene behalten“ zu genau diesen
      // beiden Betraegen steht (ADR 0488, Issue #1626).
      vorauszahlung_vergleich: nachBehaltenen(id, vergleiche.get(id) ?? null, behalten),
    };
  });

  if ('code' in angaben) return angaben;
  // Das Konto aus der alten Abrechnung als Vorschlag (ADR 0369, Punkt 4),
  // solange das Haus kein eigenes hat. Fehlt es in den Profildaten, fuer das
  // Profil; steht dort ein anderes, fuer das Haus (#1568). Gleicht es dem in
  // den Profildaten, keiner. Nur mit Profil: ohne nimmt keiner der beiden
  // Wege ein Konto an.
  let kontovorschlag: Zahlungskontovorschlag | null = null;
  if (angaben.profil !== null && angaben.konto?.herkunft !== 'objekt' && !('ok' in haus)) {
    const v = await ladeZahlungskontoVorschlag(angemeldet, haus.koepfe);
    if (v !== null && 'ok' in v) return v;
    kontovorschlag = kontovorschlagMitZiel(v, angaben.profil.zahlungskonto);
  }

  return {
    ok: true,
    objekt_id: objektId,
    jahr,
    zeitraum_von: zeitraum.von,
    zeitraum_bis: zeitraum.bis,
    zeitraum_beendet: zeitraum.bis < heute(),
    ...fristZu(zeitraum.bis),
    hindernisse,
    gebuendelt,
    ausgelassen,
    hinweise_abrechnung: hinweiseAbrechnung,
    vollstaendigkeit,
    mietverhaeltnisse: liste,
    ausgangsmaengel: maengelDesHauses(angaben, mvIds),
    zahlungskonto_vorschlag: kontovorschlag,
    // Absender und Kontoinhaber verschieden: ein Hinweis, nach der Regel des
    // Briefs (#1196). Am geltenden Konto des Hauses, Haus vor Profil.
    kontoinhaber_weicht_ab: angaben.profil ? kontoinhaberAbweichung(angaben.profil.anzeigename, angaben.konto) : null,
  };
}

/**
 * Die Buendel zu den Hindernissen der Pruefung (ADR 0374), mit dem, was die
 * Listen zum Anzeigen und Antworten brauchen: bei den Rechnungen ohne
 * Zahlungsangabe den Betrag je Rechnung und die Monate zur Wahl, beim
 * Schluessel je Kostenart das Angebot des Katalogs. Gelesen wird nur, was
 * ein Buendel braucht.
 */
async function buendelDerPruefung(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  hindernisse: readonly Serverhindernis[],
  zeitraum: { von: string; bis: string },
): Promise<Hindernisbuendel[] | Fehler> {
  const zusatz: Buendelzusatz = {};

  const ohneZahlung = hindernisse.flatMap((h) => (h.art === 'zahlungsangabe_fehlt' ? [h.beleg] : []));
  if (ohneZahlung.length > 0) {
    const belege = await angemeldet.client.from('beleg').select('id, bruttobetrag_cent').in('id', ohneZahlung);
    if (belege.error) return fehler('serverfehler', `Rechnungsbeträge lesen: ${belege.error.message}`);
    zusatz.betragJeBeleg = new Map((belege.data as { id: string; bruttobetrag_cent: number | string | null }[])
      .map((b) => [String(b.id), b.bruttobetrag_cent === null ? null : Number(b.bruttobetrag_cent)]));
    // Keine dieser Rechnungen traegt ein Rechnungsdatum (sonst fiele sie in
    // ein Jahr), also sind die Monate zur Wahl fuer alle dieselben: ab zwoelf
    // Monaten vor dem Abrechnungszeitraum bis zum laufenden Monat (#1191).
    zusatz.monate = zahlungsmonate(beginnAus(zeitraum), { rechnungsdatum: null, leistungAb: zeitraum.von }, laufenderMonat());
  }

  const ohneSchluessel = hindernisse.flatMap((h) => (h.art === 'kein_schluessel' ? [h] : []));
  if (ohneSchluessel.length > 0) {
    // Ein Angebot ist ein Knopf mehr und keine Angabe, an der etwas haengt:
    // scheitert das Lesen dafuer, steht keines da, und die Pruefung bleibt.
    const angebote = await katalogangeboteJeKostenart(angemeldet, objektId, jahr, ohneSchluessel);
    if (angebote instanceof Map) zusatz.angebotJeKostenart = angebote;
    else console.error(`Katalogangebot im Buendel: ${angebote.meldung}`);
  }
  return buendeleHindernisse(hindernisse, zusatz);
}

/**
 * Das Angebot des Katalogs je Kostenart ohne Schluessel, nach derselben Regel
 * wie an der Rechnung: `schluesselvorlage` mit der Grundlage des Objekts und
 * dem Zusammenhang der Rechnung (ADR 0368, Punkt 3, auch Frage 35: kein
 * Angebot, wo die alte Abrechnung die Kostenart uneindeutig nennt). Stehen
 * die Zeilen einer Kostenart auf mehreren Rechnungen und waere das Angebot
 * nicht an jeder dasselbe (nur „laut Messdienst“ haengt an der Rechnung),
 * gibt es keines.
 */
async function katalogangeboteJeKostenart(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  ohneSchluessel: readonly Extract<Serverhindernis, { art: 'kein_schluessel' }>[],
): Promise<Map<string, Umlageschluessel | null> | Fehler> {
  const grundlagen = await ladeVorlagengrundlagen(angemeldet, [objektId]);
  if (!(grundlagen instanceof Map)) return grundlagen;
  const grundlage = grundlagen.get(objektId);
  const raus = new Map<string, Umlageschluessel | null>();
  if (grundlage === undefined) return raus;

  const zusammenhang = new Map<string, Belegzusammenhang>();
  for (const belegId of new Set(ohneSchluessel.map((h) => h.beleg))) {
    const z = await ladeBelegzusammenhang(angemeldet, belegId, objektId);
    if ('ok' in z) return z;
    zusammenhang.set(belegId, z);
  }
  for (const code of new Set(ohneSchluessel.map((h) => h.kostenart_code))) {
    const angebote = new Set(ohneSchluessel.filter((h) => h.kostenart_code === code)
      .map((h) => schluesselvorlage(code, grundlage, jahr, zusammenhang.get(h.beleg)).katalogVorschlag));
    raus.set(code, angebote.size === 1 ? [...angebote][0] : null);
  }
  return raus;
}

// --- Der Wegfall der Umlagepraxis, ADR 0263 ----------------------------------

/** Eine Zeile aus `umlagepraxis_wegfall`, wie die Pruefung sie liest. */
export type Wegfall = {
  beleg_id: string | null;
  neues_objekt_id: string | null;
  kostenart_code: string;
  gilt_ab_jahr: number;
  weggefallen_am: string;
};

/** Was die Pruefung neben dem Wegfall braucht, um ihn zu nennen oder nicht. */
export type Wegfallstand = {
  /** Je Kostenart das juengste `gilt_ab_jahr` der heutigen Praxis des Hauses. */
  praxisBis: ReadonlyMap<string, number>;
  /** Wann zuletzt eine Abrechnung des Hauses ueber den Entwurf hinaus ging. */
  zuletztFestgehalten: string | null;
  /** Je Blatt der Satzteil, der es nennt: "vom 17.08.2026". */
  blatt: ReadonlyMap<string, string>;
  /** Je Haus sein Name. */
  objektName: ReadonlyMap<string, string>;
  /** Je Kostenart ihr Name. */
  kostenartName: ReadonlyMap<string, string>;
  /**
   * Die Belege, die heute im Archiv liegen, weil sie zu keinem Objekt gehoeren
   * (ADR 0391). Ihr Wegfall hat kein neues Objekt. Fehlt es, keine.
   */
  imArchiv?: ReadonlySet<string>;
};

/** "A", "A und B", "A, B und C". */
function aufgezaehlt(namen: string[]): string {
  return namen.length <= 1 ? namen.join('')
    : `${namen.slice(0, -1).join(', ')} und ${namen[namen.length - 1]}`;
}

function tagText(iso: string): string {
  const [j, m, t] = iso.slice(0, 10).split('-');
  return `${t}.${m}.${j}`;
}

/**
 * Wie ein Blatt im Satz heisst. **Mit dem Versanddatum, wo es gespeichert
 * ist**, sonst mit dem Zeitraum. Das Versanddatum ist das Datum des
 * Dokuments, und "die Abrechnung vom ..." meint genau das; das Ende des
 * Zeitraums ist es nicht -- eine Abrechnung ueber 2025 ist nicht "vom
 * 31.12.2025". Der Zeitraum ist dafuer immer da (er ist Pflicht), das
 * Versanddatum nur, wenn es beim Uebernehmen mitkam.
 */
export function blattText(blatt: { zeitraum_von: string; zeitraum_bis: string; versandt_am: string | null }): string {
  return blatt.versandt_am
    ? `vom ${tagText(blatt.versandt_am)}`
    : `für den Zeitraum ${tagText(blatt.zeitraum_von)} bis ${tagText(blatt.zeitraum_bis)}`;
}

/**
 * Die Hinweise auf weggefallene Umlagepraxis eines Hauses. Rein. ADR 0263,
 * Punkt 5.
 *
 * **Ein Hinweis je Blatt und neuem Haus.** Zieht dasselbe Blatt zweimal zum
 * selben Haus, oder hielt ein zweiter Versuch derselben Berichtigung den
 * Wegfall noch einmal fest, ist es derselbe Grund und ein Satz.
 *
 * **Er steht, bis** fuer das Haus eine Abrechnung ueber den Entwurf hinaus
 * ist, nach dem (juengsten) Wegfall -- ein Stand, den der Vermieter mit
 * Schluesseln freigegeben hat --, **oder** bis jede genannte Kostenart wieder
 * eine Praxis hat. "Wieder" heisst: eine Zeile, die fuer das Jahr der
 * weggefallenen oder ein spaeteres gilt. Eine aeltere, die stehen blieb
 * (Punkt 4), zaehlt nicht; sie galt schon vorher und hat das Jahr nicht
 * entschieden. Genannt werden nur die Kostenarten, die noch offen sind.
 */
export function wegfallhinweise(wegfaelle: readonly Wegfall[], stand: Wegfallstand): Abrechnungshinweis[] {
  const gruppen = new Map<string, Wegfall[]>();
  for (const w of wegfaelle) {
    const schluessel = `${w.beleg_id ?? ''}|${w.neues_objekt_id ?? ''}`;
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), w]);
  }

  const festgehalten = stand.zuletztFestgehalten === null ? null : Date.parse(stand.zuletztFestgehalten);
  const hinweise: { am: number; hinweis: Abrechnungshinweis }[] = [];
  for (const zeilen of gruppen.values()) {
    const am = Math.max(...zeilen.map((z) => Date.parse(z.weggefallen_am)));
    if (festgehalten !== null && festgehalten >= am) continue;

    // Je Kostenart das frueheste weggefallene Jahr: ab dort fehlt sie.
    const abJahr = new Map<string, number>();
    for (const z of zeilen) {
      abJahr.set(z.kostenart_code, Math.min(abJahr.get(z.kostenart_code) ?? z.gilt_ab_jahr, z.gilt_ab_jahr));
    }
    const offen = [...abJahr].filter(([code, jahr]) => (stand.praxisBis.get(code) ?? -Infinity) < jahr)
      .map(([code]) => code);
    if (offen.length === 0) continue;

    const name = (code: string) => stand.kostenartName.get(code) ?? code;
    const codes = offen.sort((a, b) => name(a).localeCompare(name(b), 'de'));
    const erste = zeilen[0];
    const blatt = erste.beleg_id === null ? undefined : stand.blatt.get(erste.beleg_id);
    const haus = erste.neues_objekt_id === null ? undefined : stand.objektName.get(erste.neues_objekt_id);
    const wessen = blatt === undefined ? 'eine übernommene Abrechnung' : `die Abrechnung ${blatt}`;
    const archiviert = erste.neues_objekt_id === null && erste.beleg_id !== null && (stand.imArchiv?.has(erste.beleg_id) ?? false);
    const wohin = archiviert ? 'zu keinem Ihrer Objekte'
      : haus === undefined ? 'zu einem anderen Objekt' : `zum Objekt „${haus}“`;

    hinweise.push({
      am,
      hinweis: {
        art: 'verteilung_zurueckgesetzt',
        meldung: `Die Verteilung für ${aufgezaehlt(codes.map(name))} wurde zurückgesetzt, weil ${wessen} `
          + `jetzt ${wohin} gehört. Legen Sie die Verteilerschlüssel neu fest.`,
        beleg_id: erste.beleg_id,
        neues_objekt_id: erste.neues_objekt_id,
        kostenart_codes: codes,
        weggefallen_am: new Date(am).toISOString(),
      },
    });
  }
  return hinweise.sort((a, b) => a.am - b.am).map((h) => h.hinweis);
}

/**
 * Liest den Wegfall eines Hauses und was ihn erledigt, und gibt die Hinweise
 * fuer die Pruefung. ADR 0263, Punkt 5; die Regel steht in `wegfallhinweise`.
 *
 * Fuer jedes Jahr der Pruefung dasselbe: der Hinweis gilt "der naechsten
 * Betriebskostenabrechnung des alten Hauses", und welche das ist, entscheidet
 * der Vermieter mit der Wahl des Jahres. Erledigt ist er erst, wenn eine
 * ueber den Entwurf hinaus ist.
 */
export async function ladeWegfallhinweise(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<Abrechnungshinweis[] | Fehler> {
  const { client } = angemeldet;

  const wegfall = await client.from('umlagepraxis_wegfall')
    .select('beleg_id, neues_objekt_id, kostenart_id, gilt_ab_jahr, weggefallen_am')
    .eq('objekt_id', objektId);
  if (wegfall.error) return fehler('serverfehler', `Wegfall der Umlagepraxis lesen: ${wegfall.error.message}`);
  const roh = (wegfall.data ?? []) as {
    beleg_id: string | null; neues_objekt_id: string | null; kostenart_id: string;
    gilt_ab_jahr: number; weggefallen_am: string;
  }[];
  if (roh.length === 0) return [];

  const praxis = await client.from('umlagepraxis').select('kostenart_id, gilt_ab_jahr').eq('objekt_id', objektId);
  if (praxis.error) return fehler('serverfehler', `Umlagepraxis lesen: ${praxis.error.message}`);
  const praxiszeilen = (praxis.data ?? []) as { kostenart_id: string; gilt_ab_jahr: number }[];

  const artIds = [...new Set([...roh.map((w) => w.kostenart_id), ...praxiszeilen.map((p) => p.kostenart_id)])];
  const arten = await client.from('kostenart').select('id, code, bezeichnung').in('id', artIds);
  if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
  const codeNach = new Map<string, string>();
  const kostenartName = new Map<string, string>();
  for (const a of (arten.data ?? []) as { id: string; code: string; bezeichnung: string | null }[]) {
    codeNach.set(a.id, a.code);
    kostenartName.set(a.code, kostenart(a.code)?.bezeichnung ?? a.bezeichnung ?? a.code);
  }

  const praxisBis = new Map<string, number>();
  for (const p of praxiszeilen) {
    const code = codeNach.get(p.kostenart_id);
    if (code !== undefined) praxisBis.set(code, Math.max(praxisBis.get(code) ?? -Infinity, Number(p.gilt_ab_jahr)));
  }

  const abrechnungen = await client.from('abrechnung').select('status, finalisiert_am').eq('objekt_id', objektId);
  if (abrechnungen.error) return fehler('serverfehler', `Abrechnungen lesen: ${abrechnungen.error.message}`);
  let zuletztFestgehalten: string | null = null;
  for (const a of (abrechnungen.data ?? []) as { status: string; finalisiert_am: string | null }[]) {
    if (a.status === 'entwurf' || a.finalisiert_am === null) continue;
    if (zuletztFestgehalten === null || Date.parse(a.finalisiert_am) > Date.parse(zuletztFestgehalten)) {
      zuletztFestgehalten = a.finalisiert_am;
    }
  }

  const belegIds = [...new Set(roh.map((w) => w.beleg_id).filter((b): b is string => b !== null))];
  const blatt = new Map<string, string>();
  // Welche davon heute im Archiv liegen (ADR 0391): ihr Wegfall ging zu keinem Objekt.
  const imArchivJetzt = new Set<string>();
  const ohneNeues = [...new Set(roh.filter((w) => w.neues_objekt_id === null && w.beleg_id !== null).map((w) => w.beleg_id as string))];
  if (ohneNeues.length) {
    const koepfe = await client.from('beleg').select('id, hinweis_antworten').in('id', ohneNeues);
    if (koepfe.error) return fehler('serverfehler', `Belege lesen: ${koepfe.error.message}`);
    for (const k of (koepfe.data ?? []) as { id: string; hinweis_antworten: unknown }[]) {
      if (imArchiv(k.hinweis_antworten)) imArchivJetzt.add(String(k.id));
    }
  }
  if (belegIds.length) {
    const blaetter = await client.from('eigene_abrechnung')
      .select('beleg_id, zeitraum_von, zeitraum_bis, versandt_am').in('beleg_id', belegIds);
    if (blaetter.error) return fehler('serverfehler', `Abrechnungen lesen: ${blaetter.error.message}`);
    for (const b of (blaetter.data ?? []) as {
      beleg_id: string; zeitraum_von: string; zeitraum_bis: string; versandt_am: string | null;
    }[]) {
      blatt.set(b.beleg_id, blattText(b));
    }
  }

  const objektIds = [...new Set(roh.map((w) => w.neues_objekt_id).filter((o): o is string => o !== null))];
  const objektName = new Map<string, string>();
  if (objektIds.length) {
    const objekte = await client.from('objekt').select('id, bezeichnung').in('id', objektIds);
    if (objekte.error) return fehler('serverfehler', `Objekte lesen: ${objekte.error.message}`);
    for (const o of (objekte.data ?? []) as { id: string; bezeichnung: string | null }[]) {
      if (o.bezeichnung) objektName.set(o.id, o.bezeichnung);
    }
  }

  const wegfaelle: Wegfall[] = roh.flatMap((w) => {
    const code = codeNach.get(w.kostenart_id);
    return code === undefined ? [] : [{
      beleg_id: w.beleg_id,
      neues_objekt_id: w.neues_objekt_id,
      kostenart_code: code,
      gilt_ab_jahr: Number(w.gilt_ab_jahr),
      weggefallen_am: w.weggefallen_am,
    }];
  });
  return wegfallhinweise(wegfaelle, { praxisBis, zuletztFestgehalten, blatt, objektName, kostenartName, imArchiv: imArchivJetzt });
}

/**
 * Welche Kostenarten fehlen.
 *
 * Drei Quellen, in dieser Rangfolge:
 *
 * **Die bestaetigte Umlagepraxis des Hauses**, wenn es sie gibt. Sie ist die
 * belastbarste Aussage ueberhaupt, weil sie nicht abgeleitet ist: der Vermieter
 * hat sie gesehen, bestaetigt und begruendet (ADR 0097). Sie nennt genau die
 * Kostenarten, nach denen dieses Haus abrechnet.
 *
 * **Das Vorjahr**, wenn es dort Positionen gab: was letztes Jahr anfiel, faellt
 * dieses Jahr vermutlich wieder an. Gut, aber schwaecher als die Praxis — die
 * Liste haengt daran, welche Rechnung zufaellig vorlag und gebucht wurde.
 *
 * **Der Katalog** als blosser Anhalt. Er nennt, was es geben **kann**, und
 * nicht, was es geben muss.
 *
 * Alle drei sind eine Warnung und keine Sperre.
 *
 * Bis zum 2026-09-15 gab es nur die beiden unteren. Die Praxis ist die Quelle,
 * die der Vermieter beim Einrichten selbst geliefert hat — sie zu uebergehen
 * hiesse, ihn nach etwas zu fragen, das er schon gesagt hat.
 *
 * **Belegt ist eine Kostenart nach derselben Regel wie die Abrechnung** (ADR
 * 0355, Punkt 6): eine ihrer Kostenzeilen zaehlt nach `zeilenDerAbrechnung`
 * in das Jahr, beim Abflussprinzip also nach der Zahlung, beim
 * Leistungsprinzip mit Tagen im Jahr (ADR 0290). Fuer dieses Jahr und fuer das
 * Vorjahr. Bis zum 2026-10-14 genuegte, dass ein Leistungszeitraum das Fenster
 * beruehrte; ein Bescheid, der nach seinem Rechnungsdatum ins Vorjahr fiel,
 * stand so in beiden Listen, und es hiess „Alle erwarteten Kostenarten sind
 * belegt“, waehrend 1.850,67 Euro in der Abrechnung fehlten (Issue #1034).
 *
 * Ist das Prinzip offen (ADR 0353), rechnet keine Abrechnung. Belegt ist
 * dann, was nach einer der beiden Regeln zaehlte, wie die Liste der Entwuerfe
 * die Jahre nach beiden Regeln sammelt: eine Warnung ueber alles waere hier
 * keine.
 */
async function vergleicheKostenarten(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  bestaetigt: Set<string>,
): Promise<Pruefung['vollstaendigkeit'] | Fehler> {
  const { client } = angemeldet;

  const [objekt, belege, positionen] = await Promise.all([
    client.from('objekt')
      .select('abrechnungsprinzip, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag')
      .eq('id', objektId).maybeSingle(),
    // Dieselbe Auswahl wie in `ladeUndRechne`: bestaetigt oder ohne Karte
    // uebernommen (ADR 0315), nur Kopfblaetter. Gefiltert wird unten, weil die
    // Nachbauten der Datenbank in den Tests `or` nicht auswerten.
    client.from('beleg')
      .select('id, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, rechnungsdatum, geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am')
      .eq('objekt_id', objektId).is('teil_von', null),
    client.from('kostenposition')
      .select('id, beleg_id, kostenart_id, betrag_cent, leistungszeitraum_von, leistungszeitraum_bis, umlageschluessel')
      .eq('objekt_id', objektId),
  ]);
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (belege.error) return fehler('serverfehler', `Belege lesen: ${belege.error.message}`);
  if (positionen.error) {
    return fehler('serverfehler', `Kostenpositionen lesen: ${positionen.error.message}`);
  }
  const o = (objekt.data ?? {}) as Record<string, unknown>;
  const monat = Number(o.wirtschaftsjahr_beginn_monat) || 1;
  const tag = Number(o.wirtschaftsjahr_beginn_tag) || 1;
  const prinzip = (o.abrechnungsprinzip as string | null) ?? null;

  const gezaehlteBelege = ((belege.data ?? []) as Record<string, unknown>[])
    .filter((b) => b.vom_nutzer_geprueft === true || (b.automatisch_uebernommen_am ?? null) !== null)
    .map((b) => ({
      id: String(b.id),
      zahlungsdatum: (b.zahlungsdatum as string | null) ?? null,
      bezahlt_im_monat: (b.bezahlt_im_monat as string | null) ?? null,
      bezahlt_im_jahr: (b.bezahlt_im_jahr as number | null) ?? null,
      rechnungsdatum: (b.rechnungsdatum as string | null) ?? null,
      geltende_art: (b.geltende_art as string | null) ?? null,
    }));
  const zeilen = ((positionen.data ?? []) as Record<string, unknown>[]).map((p) => ({
    id: String(p.id),
    beleg_id: String(p.beleg_id),
    // Ohne Kostenart (ADR 0495, Punkt 6) der leere Code, nicht nachgeschlagen.
    kostenart_id: p.kostenart_id == null ? OHNE_KOSTENART : String(p.kostenart_id),
    leistungszeitraum_von: String(p.leistungszeitraum_von ?? ''),
    leistungszeitraum_bis: String(p.leistungszeitraum_bis ?? p.leistungszeitraum_von ?? ''),
    umlageschluessel: (p.umlageschluessel as string | null) ?? null,
    betrag_cent: (p.betrag_cent as number | string | null) ?? null,
  }));

  const ids = [...new Set(zeilen.map((p) => p.kostenart_id))].filter((id) => id !== OHNE_KOSTENART);
  const codeNach = new Map<string, string>();
  if (ids.length > 0) {
    const arten = await client.from('kostenart').select('id, code').in('id', ids);
    if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
    for (const a of arten.data as Record<string, unknown>[]) codeNach.set(String(a.id), String(a.code));
  }
  const codeVon = (id: string) => codeNach.get(id) ?? '';

  /**
   * Die Kostenarten, die nach der Regel der Abrechnung in dieses Jahr zaehlen.
   *
   * Ohne die Posten der Messdienstabrechnungen (ADR 0372): eine Rechnung, die
   * schon im Messdienst steht, geht nicht zusaetzlich in die Abrechnung ein,
   * aber ihre Kostenart fehlt deshalb nicht. Mit den Posten meldete die
   * Pruefung den Schornsteinfeger als fehlend, den der Messdienst traegt.
   */
  const codesIm = (j: number): string[] => {
    const z = wirtschaftsjahr(monat, tag, j);
    const nach = (p: string | null) => zeilenDerAbrechnung(p, gezaehlteBelege, zeilen, codeVon, z).gezaehlt;
    const gezaehlt = prinzip === null ? [...nach('abfluss'), ...nach('leistung')] : nach(prinzip);
    return [...new Set(gezaehlt.map((p) => codeVon(p.kostenart_id)).filter((c) => c !== ''))];
  };

  const diesesJahr = codesIm(jahr);

  // Das Jahr eines Zeitraums ist das seines Endes — dieselbe Lesart wie bei
  // `abrechnung.frist_ende` und bei `praxisvorschlag`. Ein Wirtschaftsjahr ueber
  // den Jahreswechsel faellt damit in das Jahr, in dem es endet.
  const jahrDerPraxis = Number(wirtschaftsjahr(monat, tag, jahr).bis.slice(0, 4));
  const praxis = await geltendePraxis(angemeldet, objektId, jahrDerPraxis);
  if (!Array.isArray(praxis)) return praxis;

  // Das Vorjahr ist das Abrechnungsjahr davor, nach derselben Regel. Bis zum
  // 2026-10-14 war es das Fenster 365 Tage frueher.
  const vorjahr = praxis.length > 0 ? [] : codesIm(jahr - 1);

  const quelle: Pruefung['vollstaendigkeit']['quelle'] = praxis.length > 0
    ? 'praxis'
    : vorjahr.length > 0 ? 'vorjahr' : 'katalog';

  const erwartet = quelle === 'praxis'
    // Die bestaetigte Praxis nennt genau die Kostenarten, nach denen dieses
    // Haus abrechnet. Kein Ableiten, kein Schaetzen.
    ? praxis.map((p) => p.kostenartCode)
    : quelle === 'vorjahr'
      ? vorjahr
      // Der Katalog nennt, was es geben kann. Als Anhalt sind das die Arten, die
      // in fast jedem Haus anfallen; alles zu nennen waere eine Liste von
      // sechsunddreissig Warnungen und damit keine. Nur, was angeboten wird
      // (ADR 0486, Punkt 2): die bisherigen Versicherungsarten nicht mehr.
      : ANGEBOTEN.filter((k) => k.umlagefaehigkeit === 'ja').map((k) => k.code);

  const vorhanden = new Set(diesesJahr);
  const fehlend = erwartet.filter((code) => !vorhanden.has(code));

  return {
    quelle,
    fehlend,
    bestaetigt: fehlend.filter((code) => bestaetigt.has(code)),
  };
}

/**
 * Eine Bestaetigung setzen oder zuruecknehmen.
 *
 * Zuruecknehmen loescht die Zeile. Eine zurueckgezogene Bestaetigung mit
 * Enddatum waere keine Bestaetigung, sondern ein Verlauf, und den fuehrt
 * niemand.
 */
export async function setzePruefbestaetigung(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  eingang: Pruefbestaetigung,
): Promise<Pruefungsantwort> {
  const { client, benutzerId } = angemeldet;

  if (eingang.art !== 'luecke' && eingang.art !== 'mietverhaeltnis' && eingang.art !== 'vorauszahlung_behalten') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'art');
  }
  if (typeof eingang.schluessel !== 'string' || eingang.schluessel === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'schluessel');
  }
  if (eingang.art === 'vorauszahlung_behalten') {
    return behalteVorauszahlung(angemeldet, objektId, jahr, eingang.schluessel, Boolean(eingang.bestaetigt));
  }

  if (eingang.bestaetigt) {
    const gesetzt = await client.from('abrechnung_pruefung').upsert({
      benutzer_id: benutzerId,
      objekt_id: objektId,
      jahr,
      art: eingang.art,
      schluessel: eingang.schluessel,
      bestaetigt_am: new Date().toISOString(),
    }, { onConflict: 'objekt_id,jahr,art,schluessel' });
    if (gesetzt.error) {
      return fehler('serverfehler', `Bestätigung setzen: ${gesetzt.error.message}`);
    }
  } else {
    const weg = await client.from('abrechnung_pruefung').delete()
      .eq('objekt_id', objektId).eq('jahr', jahr)
      .eq('art', eingang.art).eq('schluessel', eingang.schluessel);
    if (weg.error) {
      return fehler('serverfehler', `Bestätigung zurücknehmen: ${weg.error.message}`);
    }
  }

  return ladePruefung(angemeldet, objektId, jahr);
}

/**
 * Die Antwort „Eingetragene behalten“ auf die Frage nach der Vorauszahlung
 * (`vorauszahlung_vergleich`) setzen oder zuruecknehmen. ADR 0488, Issue #1626.
 *
 * Der Browser nennt nur das Mietverhaeltnis. Den Schluessel bildet der Server
 * aus dem Vergleich, wie ihn die Pruefung gerade zeigt (`behaltenSchluessel`):
 * Mietverhaeltnis und beide Betraege. Je Mietverhaeltnis steht hoechstens eine
 * Antwort; eine zu anderen Betraegen faellt beim Setzen weg.
 *
 * - **Behalten**, mit offenem Vergleich: gespeichert, und die Antwort traegt
 *   fuer dieses Mietverhaeltnis keinen Vergleich mehr. Ohne offenen Vergleich
 *   gibt es nichts zu behalten, und es bleibt, wie es ist.
 * - **Zuruecknehmen**: jede Antwort zu diesem Mietverhaeltnis faellt weg, und
 *   die Frage steht wieder da, wenn die Betraege weiter abweichen.
 *
 * Ein Mietverhaeltnis, das in dieser Pruefung nicht vorkommt, ist ein Fehler
 * der Anfrage (`anfrage_ungeformt`).
 */
async function behalteVorauszahlung(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  mietverhaeltnisId: string,
  behalten: boolean,
): Promise<Pruefungsantwort> {
  const { client, benutzerId } = angemeldet;
  const zuDiesem = async (ausser: string | null): Promise<Fehler | null> => {
    const da = await client.from('abrechnung_pruefung').select('schluessel')
      .eq('objekt_id', objektId).eq('jahr', jahr).eq('art', 'vorauszahlung_behalten');
    if (da.error) return fehler('serverfehler', `Behaltene Vorauszahlungen lesen: ${da.error.message}`);
    const weg = (da.data ?? []).map((z) => String(z.schluessel))
      .filter((s) => behaltenVon(s, mietverhaeltnisId) && s !== ausser);
    if (weg.length === 0) return null;
    const geloescht = await client.from('abrechnung_pruefung').delete()
      .eq('objekt_id', objektId).eq('jahr', jahr).eq('art', 'vorauszahlung_behalten').in('schluessel', weg);
    return geloescht.error ? fehler('serverfehler', `Behaltene Vorauszahlung zurücknehmen: ${geloescht.error.message}`) : null;
  };

  if (!behalten) {
    const weg = await zuDiesem(null);
    if (weg) return weg;
    const p = await ladePruefung(angemeldet, objektId, jahr);
    if (p.ok && !p.mietverhaeltnisse.some((m) => m.id === mietverhaeltnisId)) {
      return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'schluessel');
    }
    return p;
  }

  const p = await ladePruefung(angemeldet, objektId, jahr);
  if (!p.ok) return p;
  const mv = p.mietverhaeltnisse.find((m) => m.id === mietverhaeltnisId);
  if (!mv) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'schluessel');
  const v = mv.vorauszahlung_vergleich ?? null;
  if (v === null) return p;

  const schluessel = behaltenSchluessel(mietverhaeltnisId, v);
  const alt = await zuDiesem(schluessel);
  if (alt) return alt;
  const gesetzt = await client.from('abrechnung_pruefung').upsert({
    benutzer_id: benutzerId,
    objekt_id: objektId,
    jahr,
    art: 'vorauszahlung_behalten',
    schluessel,
    bestaetigt_am: new Date().toISOString(),
  }, { onConflict: 'objekt_id,jahr,art,schluessel' });
  if (gesetzt.error) return fehler('serverfehler', `Vorauszahlung behalten: ${gesetzt.error.message}`);

  // Die Pruefung, wie ein neues Laden sie zeigte, ohne den Lauf ein zweites
  // Mal: der Schluessel passt jetzt, der Vergleich ist null.
  const jetzt = new Set([schluessel]);
  return {
    ...p,
    mietverhaeltnisse: p.mietverhaeltnisse.map((m) => (m.id === mietverhaeltnisId
      ? { ...m, vorauszahlung_vergleich: nachBehaltenen(m.id, m.vorauszahlung_vergleich ?? null, jetzt) }
      : m)),
  };
}

// --- Schritt Kosten ----------------------------------------------------------

/**
 * Soll und Ist je Mietverhaeltnis.
 *
 * **Soll** ist die Vorauszahlung laut Vertrag, aus den Stufen fuer den
 * Zeitraum summiert, tagesgenau wie im Ergebnis (`sollImZeitraum`). Bis zum
 * 2026-10-05 zaehlte hier jeder angefangene Monat ganz, mit der Begruendung,
 * der Vermieter vergleiche mit dem Kontoauszug. Beim Mieterwechsel mitten im
 * Monat stand dadurch ein anderes Soll als im Ergebnis, und der Unterschied
 * erschien als Rueckstand, den es nicht gibt (Issue #644).
 *
 * **Ist** ist, was der Vermieter bestaetigt hat. Ohne Bankanbindung gibt es
 * keine andere Quelle, und eine erfundene waere schlechter als keine.
 */
export async function ladeZahlungen(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<Zahlungsantwort> {
  const { client } = angemeldet;
  const basis = await grundlage(angemeldet, objektId, jahr);
  if ('fehler' in basis && basis.fehler) return basis.fehler;
  const { zeitraum, bezeichnungJeEinheit, mvs } = basis as {
    zeitraum: { von: string; bis: string };
    bezeichnungJeEinheit: Map<string, string>;
    mvs: Record<string, unknown>[];
  };

  const mvIds = mvs.map((m) => String(m.id));
  const mieter = await mieterJeMietverhaeltnis(angemeldet, mvIds);
  if (!(mieter instanceof Map)) return mieter;

  const sollJeMv = new Map<string, number>();
  const istJeMv = new Map<string, number>();
  const vollstaendigJeMv = new Set<string>();
  const ausMieteJeMv = new Set<string>();
  const herkunftJeMv = new Map<string, ReturnType<typeof herkunftImZeitraum>>();

  if (mvIds.length > 0) {
    const [vz, anpassungen] = await Promise.all([
      client.from('vorauszahlung_zeitraum')
        .select('mietverhaeltnis_id, gueltig_ab, gueltig_bis, betriebskosten_cent, heizkosten_cent, herkunft, herkunft_am')
        .in('mietverhaeltnis_id', mvIds).order('gueltig_ab'),
      // Woher die Vorauszahlung stammt (#919, #1150): eine Stufe aus einer
      // Anpassung, deren Dokument eine eigene Abrechnung ist, stammt aus ihr.
      client.from('mietanpassung').select('mietverhaeltnis_id, gilt_ab, beleg_id')
        .in('mietverhaeltnis_id', mvIds).eq('ausgang', 'gilt').not('beleg_id', 'is', null),
    ]);
    if (vz.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${vz.error.message}`);
    if (anpassungen.error) return fehler('serverfehler', `Mietanpassungen lesen: ${anpassungen.error.message}`);
    const ausAbrechnung = await stufenAusEigenenAbrechnungen(angemeldet, (anpassungen.data ?? []).map((a) => ({
      mietverhaeltnis_id: String(a.mietverhaeltnis_id), gilt_ab: String(a.gilt_ab), beleg_id: a.beleg_id ?? null,
    })));

    const stufenJeMv = new Map<string, Vorauszahlungsstufe[]>();
    const herkunftsstufenJeMv = new Map<string, Vorauszahlungsstufenherkunft[]>();
    for (const z of (vz.data ?? []) as Record<string, unknown>[]) {
      const id = String(z.mietverhaeltnis_id);
      stufenJeMv.set(id, [...(stufenJeMv.get(id) ?? []), {
        abTag: String(z.gueltig_ab),
        betriebskostenCent: Number(z.betriebskosten_cent ?? 0),
        heizkostenCent: Number(z.heizkosten_cent ?? 0),
      }]);
      const aus = z.herkunft === 'schreiben' ? ausAbrechnung.get(stufenschluessel(id, String(z.gueltig_ab))) ?? null : null;
      herkunftsstufenJeMv.set(id, [...(herkunftsstufenJeMv.get(id) ?? []), {
        gueltig_ab: String(z.gueltig_ab),
        herkunft: herkunftDerVorauszahlung(herkunftDerStufe(z, null).herkunft, aus),
        aus_abrechnung: aus,
      }]);
    }
    // Dieselben Stufen ohne Frage wie in der Rechnung (ADR 0519, Punkt 4).
    const belegt = await belegteStufen(angemeldet, mvKurz(mvs), alsVzZeilen(vz.data), zeitraum);
    if (!Array.isArray(belegt)) return belegt;
    for (const b of belegt) {
      stufenJeMv.set(b.mietverhaeltnis_id, [...(stufenJeMv.get(b.mietverhaeltnis_id) ?? []), {
        abTag: b.gueltig_ab, betriebskostenCent: b.betriebskosten_cent, heizkostenCent: b.heizkosten_cent,
      }].sort((x, y) => x.abTag.localeCompare(y.abTag)));
    }
    for (const m of mvs) {
      const id = String(m.id);
      const stufen = stufenJeMv.get(id) ?? [];
      if (stufen.length === 0) continue;
      herkunftJeMv.set(id, herkunftImZeitraum(
        herkunftsstufenJeMv.get(id) ?? [],
        { von: String(m.beginn), bis: (m.ende as string | null) ?? null },
        zeitraum,
      ));
      sollJeMv.set(id, sollImZeitraum(
        stufen,
        { von: String(m.beginn), bis: (m.ende as string | null) ?? '9999-12-31' },
        zeitraum,
      ));
    }

    /* Alle Zahlungen des Zeitraums, nicht die eine am Ende.
       
       Bis zum 2026-09-21 stand hier `.eq('art','vermieter_bestaetigt')` und
       `.eq('datum', zeitraum.bis)` -- genau eine Zeile. Zwoelf Monatszeilen
       oder Kontobuchungen haetten dagelegen und waeren nicht gesehen worden,
       obwohl die Tabelle sie seit jeher traegt. Welche davon zaehlen und was
       Vorrang hat, entscheidet `istImZeitraum()`. → ADR 0157 */
    const eingegangen = await client.from('zahlung')
      .select('mietverhaeltnis_id, betrag_cent, art, vorauszahlung_vollstaendig, umfang, miete_vollstaendig, miete_bestaetigt_bis')
      .in('mietverhaeltnis_id', mvIds)
      .gte('datum', zeitraum.von)
      .lte('datum', zeitraum.bis);
    if (eingegangen.error) {
      return fehler('serverfehler', `Zahlungen lesen: ${eingegangen.error.message}`);
    }

    // Ob jeder Monat des Zeitraums bezahlt ist, aus dem Fenster
    // „Mieteingänge“ (ADR 0466, Punkt 8). Nur fuer Mietverhaeltnisse, an
    // denen es etwas sagt; fuer die uebrigen bleibt ADR 0399, Punkt 5.
    const ganz = await ganzBezahltImZeitraum(angemeldet, mvIds, zeitraum);
    if (!(ganz instanceof Map)) return ganz;

    const roheJeMv = new Map<string, Zahlungsrohzeile[]>();
    for (const z of (eingegangen.data ?? []) as unknown as (Zahlungsrohzeile & { mietverhaeltnis_id: string })[]) {
      const id = String(z.mietverhaeltnis_id);
      roheJeMv.set(id, [...(roheJeMv.get(id) ?? []), z]);
    }
    /* `null` bleibt `null`: die Karte bekommt keinen Eintrag, und der Stand
       unten liest das als `offen`. Eine Null einzutragen hiesse "nachweislich
       nichts gekommen" und ergaebe einen Rueckstand in voller Hoehe.

       Eine in den Finanzen bestaetigte Miete zaehlt hier nicht als
       Vorauszahlung, ausser sie ist ueber das ganze Jahr vollstaendig gezahlt
       (ADR 0399, Punkt 5): dann steht die Vorauszahlung als gezahlt da, ohne
       Handlung, und `vorauszahlung_aus_miete` sagt, woher. */
    // Auch ein Mietverhaeltnis ohne Zeile in `zahlung`: seine Monate koennen
    // allein im Fenster bezahlt sein.
    for (const id of new Set([...roheJeMv.keys(), ...ganz.keys()])) {
      const rohe = roheJeMv.get(id) ?? [];
      const zeilen = zeilenFuerVorauszahlung(rohe, zeitraum.bis, ganz.get(id));
      if (zeilen.some((z) => z.ausMiete)) ausMieteJeMv.add(id);
      // "Vollstaendig gezahlt" folgt dem Soll von heute (ADR 0303).
      const ist = istImZeitraum(zeilen, sollJeMv.get(id) ?? 0);
      if (ist !== null) istJeMv.set(id, ist);
      if (zeilen.some((z) => z.art === 'vermieter_bestaetigt' && z.vollstaendig)) vollstaendigJeMv.add(id);
    }
  }

  const liste: Zahlungsmietverhaeltnis[] = mvs.map((m) => {
    const id = String(m.id);
    const soll = sollJeMv.get(id) ?? 0;
    const ist = istJeMv.has(id) ? istJeMv.get(id)! : null;
    const differenz = ist === null ? null : ist - soll;
    let stand: Zahlungsstand = 'offen';
    if (differenz !== null) {
      stand = differenz === 0 ? 'vollstaendig' : differenz < 0 ? 'rueckstand' : 'ueberzahlung';
    }
    return {
      mietverhaeltnis_id: id,
      einheit_bezeichnung: bezeichnungJeEinheit.get(String(m.einheit_id)) ?? '',
      hauptmieter: ersterHauptmieter(mieter.get(id)),
      soll_cent: soll,
      ist_cent: ist,
      differenz_cent: differenz,
      stand,
      vollstaendig: vollstaendigJeMv.has(id),
      vorauszahlung_aus_miete: ausMieteJeMv.has(id),
      vorauszahlung_herkunft: herkunftJeMv.get(id)?.herkunft ?? null,
      vorauszahlung_stufen: herkunftJeMv.get(id)?.stufen ?? [],
    };
  });

  return {
    ok: true,
    objekt_id: objektId,
    jahr,
    // Es gibt keine Bankanbindung. Das Feld steht hier, damit die Oberflaeche
    // den Satz "ohne Bank tragen Sie die Summe selbst ein" nicht raten muss.
    bank_angebunden: false,
    mietverhaeltnisse: liste,
  };
}

/**
 * Die eingegangene Summe eintragen oder loeschen.
 *
 * Eine Zeile je Mietverhaeltnis und Zeitraumende, durchgesetzt von einem
 * eindeutigen Index (Migration 0020). Ohne ihn legte ein zweites Bestaetigen
 * eine zweite Zeile an, und die Summe waere doppelt.
 */
export async function setzeZahlung(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  eingang: Zahlungseingang,
): Promise<Zahlungsantwort> {
  const { client, benutzerId } = angemeldet;

  if (typeof eingang.mietverhaeltnis_id !== 'string' || eingang.mietverhaeltnis_id === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'mietverhaeltnis_id');
  }
  const vollstaendig = eingang.vollstaendig === true;
  if (eingang.vollstaendig !== undefined && typeof eingang.vollstaendig !== 'boolean') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'vollstaendig');
  }
  if (vollstaendig && eingang.ist_cent !== undefined && eingang.ist_cent !== null) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'ist_cent');
  }
  const istCent = vollstaendig ? null : (eingang.ist_cent ?? null);
  if (!vollstaendig && eingang.ist_cent === undefined) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'ist_cent');
  }
  if (istCent !== null
      && (!Number.isSafeInteger(istCent) || istCent < 0)) {
    return absage('rumpf_ungueltig', 'kein_betrag', { angabe: 'eingegangene_summe' }, 'ist_cent');
  }

  const basis = await grundlage(angemeldet, objektId, jahr);
  if ('fehler' in basis && basis.fehler) return basis.fehler;
  const { zeitraum, mvs } = basis as {
    zeitraum: { von: string; bis: string };
    mvs: Record<string, unknown>[];
  };

  if (!mvs.some((m) => String(m.id) === eingang.mietverhaeltnis_id)) {
    return absage('objekt_nicht_gefunden', 'nicht_im_objekt_oder_zeitraum', { gegenstand: 'mietverhaeltnis' }, 'mietverhaeltnis_id');
  }

  if (!vollstaendig && istCent === null) {
    // Nur die Vorauszahlung: die in den Finanzen bestaetigte Miete steht am
    // selben Tag in einer eigenen Zeile und bleibt (Migration 0140).
    const weg = await client.from('zahlung').delete()
      .eq('mietverhaeltnis_id', eingang.mietverhaeltnis_id)
      .eq('art', 'vermieter_bestaetigt')
      .neq('umfang', 'miete')
      .eq('datum', zeitraum.bis);
    if (weg.error) return fehler('serverfehler', `Summe loeschen: ${weg.error.message}`);
  } else {
    // Erst aendern, dann anlegen — und ausdruecklich **kein** `upsert`.
    //
    // Der eindeutige Index aus Migration 0021 ist **partiell**: er gilt nur
    // fuer `art = 'vermieter_bestaetigt'`. Postgres nimmt einen partiellen
    // Index bei `on conflict` nur, wenn dieselbe Bedingung mitgegeben wird,
    // und das kann PostgREST nicht ausdruecken. Der Aufruf scheiterte deshalb
    // mit "there is no unique or exclusion constraint matching the ON CONFLICT
    // specification" — gefunden beim ersten Lauf gegen die Uebungsdatenbank.
    //
    // Der Index bleibt trotzdem: er verhindert die doppelte Zeile auch dann,
    // wenn ein anderer Schreibweg dazukommt.
    // Bei "vollstaendig gezahlt" traegt `betrag_cent` das Soll von jetzt, nur
    // zur Auskunft. Die Abrechnung und die Finanzen rechnen mit dem Soll, das
    // jeweils gilt (ADR 0303, Migration 0094, ADR 0399).
    let betragCent = istCent ?? 0;
    if (vollstaendig) {
      const jetzt = await ladeZahlungen(angemeldet, objektId, jahr);
      if (!jetzt.ok) return jetzt;
      betragCent = jetzt.mietverhaeltnisse.find((m) => m.mietverhaeltnis_id === eingang.mietverhaeltnis_id)?.soll_cent ?? 0;
    }
    const zeile = {
      benutzer_id: benutzerId,
      mietverhaeltnis_id: eingang.mietverhaeltnis_id,
      datum: zeitraum.bis,
      betrag_cent: betragCent,
      art: 'vermieter_bestaetigt' as const,
      vorauszahlung_vollstaendig: vollstaendig,
      verwendungszweck: vollstaendig
        ? `Vom Vermieter bestätigt: Vorauszahlung ${zeitraum.von} bis ${zeitraum.bis} vollständig gezahlt`
        : `Vom Vermieter bestätigte Summe ${zeitraum.von} bis ${zeitraum.bis}`,
    };

    const geaendert = await client.from('zahlung').update(zeile)
      .eq('mietverhaeltnis_id', eingang.mietverhaeltnis_id)
      .eq('art', 'vermieter_bestaetigt')
      .neq('umfang', 'miete')
      .eq('datum', zeitraum.bis)
      .select('id');
    if (geaendert.error) return fehler('serverfehler', `Summe ändern: ${geaendert.error.message}`);

    if (!geaendert.data?.length) {
      const angelegt = await client.from('zahlung').insert(zeile);
      if (angelegt.error) {
        return fehler('serverfehler', `Summe eintragen: ${angelegt.error.message}`);
      }
    }
  }

  return ladeZahlungen(angemeldet, objektId, jahr);
}

// --- Die Entwuerfe, die die Seite Abrechnungen zeigt --------------------------

/**
 * Ein Entwurf je Objekt und Jahr, in das ein Beleg faellt.
 *
 * Es ist **keine Zeile in `abrechnung`**: die entsteht erst beim Festhalten
 * (ADR 0054). Der Entwurf ist die Sicht auf das, was da ist — deshalb ist
 * seine Kennung `objekt:jahr` und keine uuid, und deshalb steht er hier und
 * nicht in `schnappschuss.ts`.
 *
 * Welches Jahr ein Beleg beruehrt, entscheidet das Abrechnungsprinzip des
 * Objekts: beim Abflussprinzip, wann bezahlt wurde, beim Leistungsprinzip der
 * Leistungszeitraum. Beim Abflussprinzip gilt die eine Regel aus
 * lib/abfluss.ts (ADR 0253): Zahlungsdatum, sonst das angegebene Jahr, sonst
 * bei Hausgeld und Messdienst der Leistungszeitraum, sonst das
 * Rechnungsdatum. Bis zum 2026-10-02 stand hier nur das Zahlungsdatum,
 * und eine bestaetigte Rechnung ohne Zahlungsdatum steckte in der Berechnung,
 * ohne dass diese Liste sie einem Jahr zuordnete (B-pruef-4).
 *
 * Gibt es fuer ein Objekt keinen Beleg, steht das laufende Jahr da. Sonst
 * saehe der Vermieter eine leere Seite und wuesste nicht, wo er anfangen soll.
 */
/** Ob ein Beleg ohne Karte uebernommen und noch ungeprueft ist (ADR 0315). Rein. */
function ohneKarteUebernommen(b: Record<string, unknown> | undefined): boolean {
  return b !== undefined && b.vom_nutzer_geprueft !== true && (b.automatisch_uebernommen_am ?? null) !== null;
}

/**
 * Der Zeitpunkt der Durchsicht, wie die Liste ihn an einer Kostenzeile
 * schickt. Rein.
 *
 * Seit ADR 0368 gilt ein Schluessel als durchgesehen, sobald die Rechnung
 * uebernommen ist, gleich ob mit Karte bestaetigt oder ohne Karte
 * uebernommen. Gelesen wird das Feld vom Server nicht mehr; geschickt wird es
 * nur, damit eine Anzeige, die es noch liest, an einer uebernommenen Rechnung
 * nicht "bitte durchsehen" sagt. Der gespeicherte Zeitpunkt geht vor, sonst
 * der der Uebernahme ohne Karte, sonst der der Bestaetigung der Umlage, sonst
 * `jetzt`. Null nur an einer Rechnung, die noch nicht uebernommen ist.
 */
export function durchgesehenFuerAnzeige(
  k: { schluessel_durchgesehen_am?: unknown; umlage_bestaetigt_am?: unknown },
  b: { vom_nutzer_geprueft?: unknown; automatisch_uebernommen_am?: unknown } | undefined,
  jetzt: string,
): string | null {
  const text = (w: unknown) => (typeof w === 'string' && w !== '' ? w : null);
  const gespeichert = text(k.schluessel_durchgesehen_am);
  if (gespeichert !== null) return gespeichert;
  if (b === undefined) return null;
  const ohneKarte = text(b.automatisch_uebernommen_am);
  if (b.vom_nutzer_geprueft !== true && ohneKarte === null) return null;
  return ohneKarte ?? text(k.umlage_bestaetigt_am) ?? jetzt;
}

/** Wie viele Kostenzeilen je Abfrage nach Betraegen oder Anteilen je Wohnung (#1196). */
const STUECK_GRUPPEN = 20;

export async function ladeEntwuerfe(angemeldet: Angemeldet): Promise<Entwurfsantwort> {
  const { client } = angemeldet;
  const jetzt = new Date().toISOString();

  // Zehn voneinander unabhaengige Abfragen, gleichzeitig gestellt
  // (Wunsch #449). Die Fehler werden in der bisherigen Reihenfolge geprueft.
  const [objekte, einheiten, belege, positionen, arten, staende, abzuege, ergebnisse, fassungen, mvs] = await Promise.all([
    client.from('objekt')
      .select('id, bezeichnung, abrechnungsprinzip, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag')
      .order('bezeichnung'),
    client.from('einheit').select('id, objekt_id, nutzungsart'),
    client.from('beleg')
      .select('id, objekt_id, lieferant, rechnungsdatum, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am'),
    client.from('kostenposition')
      .select('id, beleg_id, objekt_id, kostenart_id, einheit_id, betrag_cent, leistungszeitraum_von, '
        + 'leistungszeitraum_bis, umlageschluessel, schluessel_herkunft, schluessel_durchgesehen_am, '
        + 'umlage_bestaetigt_am, klaerung_antwort, doch_umlegen_am, nicht_umlegen_am'),
    client.from('kostenart').select('id, code, bezeichnung, umlagefaehigkeit, klaerungshinweis, rechtsgrundlage'),
    client.from('abrechnung')
      .select('id, objekt_id, zeitraum_von, zeitraum_bis, status'),
    // Die Vorwegabzuege (ADR 0148), fuer `vorwegabzug_gesamt_cent` (Issue #511).
    // Sortiert wie in `ladeUndRechne`.
    client.from('vorwegabzug')
      .select('objekt_id, jahr, kostenart_id, betrag_cent')
      .order('kostenart_id').order('id'),
    // Fuer `abgeschlossen` (ADR 0283): die Mietverhaeltnisse je Stand und die
    // Fassungen an die Mieter.
    client.from('abrechnung_position').select('abrechnung_id, mietverhaeltnis_id'),
    client.from('ausgangsfassung')
      .select('mietverhaeltnis_id, abrechnung_id, zustand')
      .eq('art', 'betriebskostenabrechnung'),
    // Fuer das faellige Jahr (#1284, Punkt 1): der frueheste Mietbeginn.
    client.from('mietverhaeltnis').select('einheit_id, beginn'),
  ]);

  if (objekte.error) return fehler('serverfehler', `Objekte lesen: ${objekte.error.message}`);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  if (belege.error) return fehler('serverfehler', `Belege lesen: ${belege.error.message}`);
  if (positionen.error) {
    return fehler('serverfehler', `Kostenpositionen lesen: ${positionen.error.message}`);
  }
  if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
  if (staende.error) return fehler('serverfehler', `Abrechnungen lesen: ${staende.error.message}`);
  if (abzuege.error) return fehler('serverfehler', `Vorwegabzuege lesen: ${abzuege.error.message}`);
  if (ergebnisse.error) return fehler('serverfehler', `Ergebnisse lesen: ${ergebnisse.error.message}`);
  if (fassungen.error) return fehler('serverfehler', `Fassungen lesen: ${fassungen.error.message}`);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);

  // Welche Staende abgeschlossen sind (ADR 0283), mit derselben Regel wie
  // die offenen Punkte der Startseite (Issue #664).
  const abgeschlossen = abgeschlosseneStaende(
    (staende.data as Record<string, unknown>[]).map((a) => String(a.id)),
    (ergebnisse.data as Record<string, unknown>[]).map((p) => ({
      abrechnung_id: String(p.abrechnung_id), mietverhaeltnis_id: String(p.mietverhaeltnis_id),
    })),
    (fassungen.data as Record<string, unknown>[]).map((f) => ({
      abrechnung_id: f.abrechnung_id === null ? null : String(f.abrechnung_id),
      mietverhaeltnis_id: String(f.mietverhaeltnis_id),
      zustand: f.zustand as Fassungszustand,
    })),
  );

  // Das faellige Jahr je Objekt, nach derselben Regel wie die offenen Punkte
  // (ADR 0273, #1284): es steht in der Liste, auch wenn noch keine Rechnung
  // hineinfaellt. Sonst mahnte die Startseite ein Jahr an, das sich nirgends
  // oeffnen laesst, und der Wochenrueckblick saehe seine Frist nie.
  const faellig = faelligeJahre(
    objekte.data as { id: string; wirtschaftsjahr_beginn_monat: number; wirtschaftsjahr_beginn_tag: number }[],
    (staende.data as { id: string; objekt_id: string; zeitraum_von: string; zeitraum_bis: string; status: string }[])
      .filter((a) => a.status !== 'ersetzt' && abgeschlossen.has(String(a.id))),
    einheiten.data as { id: string; objekt_id: string; nutzungsart: string | null }[],
    mvs.data as { einheit_id: string; beginn: string }[],
    heute(),
  );

  const artJeId = new Map(
    (arten.data as Record<string, unknown>[]).map((a) => [String(a.id), {
      code: String(a.code), bezeichnung: String(a.bezeichnung ?? ''),
      umlagefaehigkeit: alsUmlagefaehigkeit(a.umlagefaehigkeit),
      klaerungshinweis: (a.klaerungshinweis as string | null) ?? null,
      rechtsgrundlage: (a.rechtsgrundlage as string | null) ?? null,
    }]),
  );
  const belegJeId = new Map(
    (belege.data as Record<string, unknown>[]).map((b) => [String(b.id), b]),
  );

  // Die Posten der Messdienstabrechnungen, die zaehlen koennen (ADR 0372):
  // dieselbe Auswahl wie in der Abrechnung, damit die Summe der
  // umlagefaehigen Kosten unten dieselbe Zahl ist (Issue #511).
  let messdienstposten: Awaited<ReturnType<typeof ladeMessdienstposten>>;
  try {
    messdienstposten = await ladeMessdienstposten(client, (belege.data as Record<string, unknown>[])
      .filter((b) => b.geltende_art === 'messdienstabrechnung'
        && (b.vom_nutzer_geprueft === true || ohneKarteUebernommen(b)))
      .map((b) => String(b.id)));
  } catch (e) {
    return fehler('serverfehler', e instanceof Error ? e.message : String(e));
  }
  const positionenJeBeleg = new Map<string, Record<string, unknown>[]>();
  for (const k of positionen.data as unknown as Record<string, unknown>[]) {
    const id = String(k.beleg_id);
    positionenJeBeleg.set(id, [...(positionenJeBeleg.get(id) ?? []), k]);
  }

  // Die Vorlagen der Schluessel je Objekt, fuer die gesammelte Durchsicht
  // (ADR 0254): was fuer eine Kostenart vorbelegt waere und was der Katalog
  // anbietet, vor allem fuer Zeilen ohne Schluessel.
  const grundlagen = await ladeVorlagengrundlagen(
    angemeldet, (objekte.data as Record<string, unknown>[]).map((o) => String(o.id)),
  );
  if (!(grundlagen instanceof Map)) return grundlagen;

  // Fuer die Gruppen der Kostenliste (#1196): die Betraege je Wohnung der
  // Zeilen laut Messdienst und die Anteile einer Direktzuordnung ohne
  // Wohnung, wie `ladeUndRechne` sie liest. Nur fuer Zeilen, die sie haben;
  // ohne solche Zeilen keine Abfrage. Die Wassermengen gelten je Haus und
  // Jahr fuer jede Zeile nach Verbrauch gleich und trennen nichts.
  const alle = positionen.data as unknown as Record<string, unknown>[];
  const externeIds = alle.filter((k) => k.umlageschluessel === 'externe_abrechnung').map((k) => String(k.id));
  const anteilIds = alle.filter((k) => k.umlageschluessel === 'direktzuordnung' && (k.einheit_id ?? null) === null).map((k) => String(k.id));
  // In kleinen Stuecken: ueber alle Haeuser waechst die Liste mit dem
  // Bestand, und je Zeile kommen mehrere Wohnungen und Zeitraeume. Mit
  // `STUECK_GRUPPEN` Zeilen bleibt jede Antwort unter der Grenze von 1000
  // Zeilen, die der Server je Abfrage liefert, und die Adresse kurz
  // (Pruefung zu #1196).
  const inKleinenStuecken = async <Z,>(ids: string[], frage: (st: string[]) => PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    const teile: string[][] = [];
    for (let i = 0; i < ids.length; i += STUECK_GRUPPEN) teile.push(ids.slice(i, i + STUECK_GRUPPEN));
    const antworten = await Promise.all(teile.map((t) => inStuecken<Z>(t, frage)));
    const fehlschlag = antworten.find((a) => a.error)?.error ?? null;
    return { data: fehlschlag ? [] : antworten.flatMap((a) => a.data), error: fehlschlag };
  };
  const [jeEinheitDaten, anteilDaten] = await Promise.all([
    inKleinenStuecken(externeIds, (st) => client.from('kostenposition_einheit')
      .select('kostenposition_id, einheit_id, betrag_cent, nutzung_von, nutzung_bis')
      .in('kostenposition_id', st)
      .order('kostenposition_id').order('einheit_id').order('nutzung_von', { nullsFirst: true }).order('id')),
    inKleinenStuecken(anteilIds, (st) => client.from('kostenposition_anteil')
      .select('kostenposition_id, einheit_id, anteil, herkunft')
      .in('kostenposition_id', st).order('kostenposition_id').order('einheit_id')),
  ]);
  if (jeEinheitDaten.error) return fehler('serverfehler', `Beträge je Einheit lesen: ${jeEinheitDaten.error.message}`);
  if (anteilDaten.error) return fehler('serverfehler', `Anteile je Einheit lesen: ${anteilDaten.error.message}`);
  const vorgabedaten: Vorgabedaten = {
    ...betraegeJeEinheitAus(jeEinheitDaten.data as { kostenposition_id: string; einheit_id: string; betrag_cent: number | null; nutzung_von: string | null; nutzung_bis: string | null }[]),
    ...anteileAus(anteilDaten.data as { kostenposition_id: string; einheit_id: string; anteil: number; herkunft: string }[]),
    mengeJeEinheit: {},
    mengeJeNutzung: {},
  };
  const kostenpositionJeId = new Map(alle.map((k) => [String(k.id), k]));

  const entwuerfe: Abrechnungsentwurf[] = [];

  for (const o of objekte.data as Record<string, unknown>[]) {
    const objektId = String(o.id);
    const monat = Number(o.wirtschaftsjahr_beginn_monat);
    const tag = Number(o.wirtschaftsjahr_beginn_tag);
    const nachAbfluss = o.abrechnungsprinzip === 'abfluss';
    // Ohne Prinzip (ADR 0353) faellt keine Rechnung in ein Jahr; die Entwuerfe
    // stehen trotzdem da, mit den Jahren nach beiden Regeln, damit der
    // Vermieter die Abrechnung oeffnen und die Frage beantworten kann.
    const offen = (o.abrechnungsprinzip ?? null) === null;
    // Ohne die Garagen: abgerechnet werden die Wohnungen (ADR 0346).
    const anzahlEinheiten = ohneGaragen(einheiten.data as { objekt_id: string; nutzungsart: string | null }[])
      .filter((e) => String(e.objekt_id) === objektId).length;

    const beginn: Jahresbeginn = { monat, tag };
    /** In welches Wirtschaftsjahr ein Tag faellt. */
    const jahrFuer = (tagText: string): number => abrechnungsjahrVon(tagText, beginn);
    /** Beim Abflussprinzip: in welches Jahr der Beleg faellt, oder null. */
    const abflussjahrVon = (b: Record<string, unknown>): number | null => abflussjahr({
      zahlungsdatum: (b.zahlungsdatum as string | null) ?? null,
      bezahltImMonat: alsMonat(b.bezahlt_im_monat),
      bezahltImJahr: (b.bezahlt_im_jahr as number | null) ?? null,
      rechnungsdatum: (b.rechnungsdatum as string | null) ?? null,
      belegart: (b.geltende_art as string | null) ?? null,
      leistungszeitraum: leistungszeitraumDerZeilen(positionenJeBeleg.get(String(b.id)) ?? []),
    }, beginn);

    /** Beim Leistungsprinzip: ob der Beleg in diesen Zeitraum faellt, nach ADR 0290. */
    const faelltNachLeistung = (
      b: Record<string, unknown>, meine: readonly Record<string, unknown>[], zeitraum: { von: string; bis: string },
    ): boolean => belegImAbrechnungszeitraum('leistung', {
      zahlungsdatum: null, bezahlt_im_jahr: null, rechnungsdatum: null,
      geltende_art: (b.geltende_art as string | null) ?? null,
    }, meine.map(alsLeistungszeile), zeitraum);

    const jahre = new Set<number>();
    const meineBelege = (belege.data as Record<string, unknown>[])
      .filter((b) => String(b.objekt_id) === objektId);

    for (const b of meineBelege) {
      const meine = positionenJeBeleg.get(String(b.id)) ?? [];
      if (nachAbfluss || offen) {
        // Nur ein Beleg mit Kostenzeilen bringt ein Jahr mit, wie beim
        // Leistungsprinzip: seit das Rechnungsdatum ersatzweise zaehlt, braechte
        // sonst jeder Mietvertrag und jeder Wirtschaftsplan mit Datum einen
        // leeren Entwurf hervor.
        const j = meine.length > 0 ? abflussjahrVon(b) : null;
        if (j !== null) jahre.add(j);
      }
      if (!nachAbfluss) {
        // Jedes Jahr, das eine Zeile beruehrt, und davon die, in die der
        // Beleg nach ADR 0290 tatsaechlich faellt: eine Versicherung von Juli
        // bis Juni bringt beide Jahre mit, eine Messdienstabrechnung nur das,
        // in dem sie endet. Bis hierher zaehlte nur der Beginn jeder Zeile,
        // und der Teil im zweiten Jahr hatte keinen Entwurf.
        for (const k of meine) {
          const von = (k.leistungszeitraum_von as string | null) ?? null;
          const bis = (k.leistungszeitraum_bis as string | null) ?? von;
          if (!von || !bis || bis < von) continue;
          for (let j = jahrFuer(von); j <= jahrFuer(bis); j++) {
            if (faelltNachLeistung(b, meine, wirtschaftsjahr(monat, tag, j))) jahre.add(j);
          }
        }
      }
    }
    if (jahre.size === 0) jahre.add(jahrFuer(heute()));
    // Dazu das faellige Vorjahr, solange es offen ist, auch ohne Rechnung
    // (#1284). Das laufende Jahr bleibt daneben stehen.
    const faelligesVorjahr = faellig.get(objektId);
    if (faelligesVorjahr && !faelligesVorjahr.laufend) jahre.add(faelligesVorjahr.jahr);

    // Die gezaehlten Kostenarten je Jahr und ob es fuer das Jahr einen Stand
    // gibt, fuer `vorjahresarten_belegt` (ADR 0406, Punkt 2). Gefuellt wird
    // nach der Schleife, weil sie vom juengsten Jahr abwaerts laeuft.
    const artenJeJahr = new Map<number, Set<string>>();
    const mitStand = new Set<number>();
    const dieseEntwuerfe: Abrechnungsentwurf[] = [];

    for (const jahr of [...jahre].sort((a, b) => b - a)) {
      const zeitraum = wirtschaftsjahr(monat, tag, jahr);

      const zeilen: Abrechnungsposition[] = [];
      for (const b of meineBelege) {
        const meine = positionenJeBeleg.get(String(b.id)) ?? [];
        const faelltRein = offen ? false : nachAbfluss
          ? abflussjahrVon(b) === jahr
          : faelltNachLeistung(b, meine, zeitraum);
        if (!faelltRein) continue;
        // Abschlag und Mahnung zaehlen nicht (ADR 0296), also stehen ihre
        // Zeilen nicht in der Tabelle, deren Summe die Abrechnung ist. Fehlt
        // ihre Rechnung, sagt es das Hindernis `rechnung_fehlt`.
        if (traegtKeineEigenenKosten((b.geltende_art as string | null) ?? null)) continue;

        // Beim Leistungsprinzip nur die Zeilen, die in diesem Jahr zaehlen,
        // mit dem Teil, der hineinfaellt (ADR 0290) -- sonst zeigte die
        // Tabelle 1.200 Euro, wo die Abrechnung mit 604,93 Euro rechnet.
        const anzuzeigen = nachAbfluss ? meine : zeilenNachLeistung(
          (b.geltende_art as string | null) ?? null, meine.map(alsLeistungszeile), zeitraum,
        ).map((z): Record<string, unknown> => ({ ...z.k, betrag_cent: z.betrag_cent }));

        for (const k of anzuzeigen) {
          const art = k.kostenart_id == null ? undefined : artJeId.get(String(k.kostenart_id));
          const schluessel = (k.umlageschluessel as Umlageschluessel | null) ?? null;
          zeilen.push({
            id: String(k.id),
            beleg_id: String(b.id),
            kostenart_code: art?.code ?? '',
            kostenart: art?.bezeichnung ?? (k.kostenart_id == null ? OHNE_KOSTENART_TEXT : ''),
            lieferant: (b.lieferant as string | null) ?? '',
            leistungszeitraum_von: String(k.leistungszeitraum_von ?? ''),
            leistungszeitraum_bis: String(k.leistungszeitraum_bis ?? ''),
            betrag_cent: Number(k.betrag_cent ?? 0),
            umlageschluessel: schluessel,
            umlagefaehig: schluessel !== null && schluessel !== 'nicht_umlagefaehig',
            geprueft: Boolean(belegJeId.get(String(b.id))?.vom_nutzer_geprueft),
            // Ohne Karte uebernommen, noch ungeprueft, und doch mitgerechnet
            // (ADR 0315, Punkt 2).
            ungeprueft_uebernommen: ohneKarteUebernommen(belegJeId.get(String(b.id))),
            // Woher der Schluessel stammt, und was vorbelegt waere oder
            // angeboten wird. Die Durchsicht ist mit ADR 0368 entfallen; der
            // Zeitpunkt steht nur noch fuer eine Anzeige, die ihn liest.
            schluessel_herkunft: (k.schluessel_herkunft as Schluesselherkunft | null) ?? null,
            schluessel_durchgesehen_am: durchgesehenFuerAnzeige(k, belegJeId.get(String(b.id)), jetzt),
            vorlage: alsVertragsvorlage(schluesselvorlage(art?.code ?? '', grundlagen.get(objektId)!, jahr)),
            // Die Umlagefaehigkeit der Kostenart und ihr Pruefhinweis (ADR
            // 0288, Issue #670): ein Hinweis an der Zeile, der nichts sperrt.
            // Gesperrt wird nur eine nie umlagefaehige Kostenart, die
            // verteilt wird, und das sagt die Abrechnung selbst.
            ...(art?.umlagefaehigkeit ? { kostenart_umlagefaehigkeit: art.umlagefaehigkeit } : {}),
            pruefhinweis: art?.klaerungshinweis
              ? { text: art.klaerungshinweis, rechtsgrundlage: art.rechtsgrundlage, geprueft: false as const }
              : null,
            umlage_bestaetigt_am: (k.umlage_bestaetigt_am as string | null) ?? null,
            // Die Antwort auf die Rueckfrage, neben dem Pruefhinweis, der sie
            // gestellt hat (ADR 0317): die Durchsicht zeigt, was der Vermieter
            // beim Pruefen der Rechnung geantwortet hat.
            klaerung_antwort: antwortAus(k.klaerung_antwort) ?? null,
          });
        }
      }

      // Die umlagefaehigen Kosten aus derselben Auswahl wie die Abrechnung
      // (Issue #511): bestaetigte Belege und ohne Karte uebernommene
      // Rechnungen (ADR 0315), und die vom Messdienst gedeckte Heizzeile des
      // Hausgelds bleibt draussen (ADR 0259). Nicht aus `zeilen` oben: die
      // zeigen alles, was da ist, auch was nicht eingeht.
      const bestaetigt = meineBelege
        .filter((b) => b.vom_nutzer_geprueft === true || ohneKarteUebernommen(b))
        .map((b) => ({
          id: String(b.id),
          zahlungsdatum: (b.zahlungsdatum as string | null) ?? null,
          bezahlt_im_monat: (b.bezahlt_im_monat as string | null) ?? null,
          bezahlt_im_jahr: (b.bezahlt_im_jahr as number | null) ?? null,
          rechnungsdatum: (b.rechnungsdatum as string | null) ?? null,
          geltende_art: (b.geltende_art as string | null) ?? null,
        }));
      const ihreZeilen = bestaetigt.flatMap((b) => (positionenJeBeleg.get(b.id) ?? []).map((k) => ({
        id: String(k.id),
        beleg_id: b.id,
        kostenart_id: k.kostenart_id == null ? OHNE_KOSTENART : String(k.kostenart_id),
        leistungszeitraum_von: String(k.leistungszeitraum_von ?? ''),
        leistungszeitraum_bis: String(k.leistungszeitraum_bis ?? ''),
        betrag_cent: k.betrag_cent as number | string | null,
        umlageschluessel: (k.umlageschluessel as string | null) ?? null,
        doch_umlegen_am: (k.doch_umlegen_am as string | null) ?? null,
        nicht_umlegen_am: (k.nicht_umlegen_am as string | null) ?? null,
      })));
      const { gezaehlt } = zeilenDerAbrechnung(
        (o.abrechnungsprinzip as string | null) ?? null, bestaetigt, ihreZeilen,
        (id) => artJeId.get(id)?.code ?? '', zeitraum, messdienstposten,
      );

      // Die Gruppen der Kostenliste, nach der Regel des Briefs (#1196).
      const gruppen = kostengruppen(
        zeilen.map((z) => {
          const k = kostenpositionJeId.get(z.id);
          return {
            id: z.id, kostenart_id: k?.kostenart_id == null ? OHNE_KOSTENART : String(k.kostenart_id), kostenart_code: z.kostenart_code, kostenart: z.kostenart,
            betrag_cent: z.betrag_cent, umlageschluessel: z.umlageschluessel, einheit_id: (k?.einheit_id as string | null) ?? null,
          };
        }),
        new Set(gezaehlt.map((g) => g.id)),
        vorgabedaten,
      );
      for (const z of zeilen) z.gruppe = gruppen.get(z.id) ?? null;

      const stand = (staende.data as Record<string, unknown>[]).find(
        (a) => String(a.objekt_id) === objektId
          && String(a.zeitraum_von) === zeitraum.von
          && a.status !== 'ersetzt',
      );

      artenJeJahr.set(jahr, new Set(gezaehlt.map((g) => (g.kostenart_id == null ? undefined : artJeId.get(String(g.kostenart_id)))?.code ?? '').filter(Boolean)));
      if (stand !== undefined) mitStand.add(jahr);

      dieseEntwuerfe.push({
        id: `${objektId}:${jahr}`,
        objekt_id: objektId,
        objekt_bezeichnung: String(o.bezeichnung ?? ''),
        jahr,
        // Der Name, "2025/2026", wenn der Zeitraum nicht am 1. Januar
        // beginnt (ADR 0369, Punkt 5). Kennung und Jahr bleiben.
        jahr_bezeichnung: abrechnungsjahr(zeitraum.von, zeitraum.bis) ?? String(jahr),
        anzahl_einheiten: anzahlEinheiten,
        zeitraum_von: zeitraum.von,
        zeitraum_bis: zeitraum.bis,
        // Dieselbe Rechnung wie in der Pruefung, Issue #491. Aus dem Zeitraum
        // und nicht aus `abrechnung.frist_ende`: auch ein Entwurf ohne
        // festgehaltenen Stand hat eine Frist.
        ...fristZu(zeitraum.bis),
        // Dieselbe Rechnung wie `Pruefung.zeitraum_beendet` (#1040).
        zeitraum_beendet: zeitraum.bis < heute(),
        status: (stand?.status as Freigabe) ?? 'entwurf',
        // Nur Fassungen aus dem geltenden Stand. Aendert sich das Ergebnis nach
        // der Freigabe, entsteht ein neuer Stand, und die alten Fassungen
        // verlieren ihren Verweis (set null, Migration 0072): sie tragen dann
        // Zahlen, die nicht mehr gelten, und schliessen nichts ab.
        abgeschlossen: stand !== undefined && abgeschlossen.has(String(stand.id)),
        abrechnung_id: stand ? String(stand.id) : null,
        positionen: zeilen,
        umlagefaehig_gesamt_cent: umlagefaehigGesamtCent(gezaehlt),
        vorwegabzug_gesamt_cent: vorwegabzugGesamtCent(
          gezaehlt,
          (abzuege.data as Record<string, unknown>[])
            .filter((a) => String(a.objekt_id) === objektId && Number(a.jahr) === jahr)
            .map((a) => ({ kostenart_id: String(a.kostenart_id), betrag_cent: a.betrag_cent as number | string | null })),
        ),
        // Issue #137, Punkt 3: die Regel war gebaut und von hier aus nie
        // aufgerufen. Ueber alle Zeilen, auch die nicht umgelegten — die
        // Oberflaeche laesst den Befund gehen, sobald nur noch eine davon
        // umgelegt wird (ADR 0178). Ein leerer Zeitraum gilt als
        // ueberlappend, wie in der Regel selbst.
        doppelbefunde: doppelteKostenpositionen(zeilen.map((z) => ({
          id: z.id,
          belegId: z.beleg_id,
          // Zwei Zeilen ohne Kostenart sind nicht schon darum dieselbe (ADR 0495).
          kostenartId: z.kostenart_code || `ohne:${z.id}`,
          betragCent: z.betrag_cent,
          vonDatum: z.leistungszeitraum_von || null,
          bisDatum: z.leistungszeitraum_bis || null,
        }))),
        vorjahresarten_belegt: null,
        nachfrist_ende: nachfristEnde(zeitraum.bis),
      });
    }

    // Die letzte Abrechnung: die des Vorjahres in der Anwendung, sonst die
    // juengste hochgeladene, die vor diesem Zeitraum endet.
    for (const e of dieseEntwuerfe) {
      const vorher = mitStand.has(e.jahr - 1)
        ? artenJeJahr.get(e.jahr - 1) ?? null
        : artenDerLetztenEigenen(grundlagen.get(objektId)?.blaetter ?? [], e.zeitraum_von);
      e.vorjahresarten_belegt = vorjahresartenBelegt(vorher, artenJeJahr.get(e.jahr) ?? new Set());
    }
    entwuerfe.push(...dieseEntwuerfe);
  }

  return { ok: true, entwuerfe };
}

/** Die Umlagefaehigkeit einer Kostenart, wie sie in der Datenbank steht, oder undefined. */
function alsUmlagefaehigkeit(wert: unknown): 'ja' | 'nein' | 'klaerung_erforderlich' | undefined {
  return wert === 'ja' || wert === 'nein' || wert === 'klaerung_erforderlich' ? wert : undefined;
}
