// Was schon im Messdienst steht, an der Rechnung, und die Antwort „doch
// umlegen“. ADR 0372, Punkte 6 und 7, Issue #1066.
//
// Die Regel ist rein und steht in lib/messdienstposten.ts; angewandt wird sie
// in `zeilenDerAbrechnung` (lib/server/abrechnung.ts), fuer die Abrechnung
// eines Jahres. Die Rechnung kennt ihr Jahr nicht: hier wird dieselbe
// Auswahl fuer jedes Jahr gefragt, in das eine Messdienstabrechnung des
// Hauses fallen kann, und gesammelt, welche Kostenzeilen dabei ausgelassen
// werden. Eine zweite Fassung der Regel gibt es nicht.
//
// **Die Antworten** stehen an der Kostenzeile (Migration 0129), mit
// Zeitpunkt, und gelten, bis der Vermieter sie zuruecknimmt: „doch umlegen“
// im eindeutigen Fall (`doch_umlegen_am`, ADR 0372) und im Zweifelsfall die
// Wahl der einen Zeile, die nicht umgelegt wird (`nicht_umlegen_am`, ADR
// 0376). Gesetzt wird eine Antwort nur dort, wo sie gefragt ist: eine, die
// niemand verlangt hat, wirkte sonst still, sobald spaeter eine
// Messdienstabrechnung dazukommt (wie bei ADR 0288, `bestaetigeUmlage`).

import { OHNE_KOSTENART } from '../katalog.ts';
import { abrechnungsjahrVon, alsMonat, alsTag, type Jahresbeginn } from '../abfluss.ts';
import { satzZu } from '../meldungen.ts';
import type { Messdienstposten } from '../messdienstposten.ts';
import type { DochUmlegen, Fehler, ImMessdienstAnDerRechnung, NichtUmlegen } from '../vertrag.ts';
import {
  andereKandidaten, cent, imMessdienstWerte, ladeMessdienstposten, wirtschaftsjahr, zeilenDerAbrechnung,
  type Auswahlbeleg, type Auswahlzeile,
} from './abrechnung.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';

/** Ein Haus mit dem, was die Regel braucht. Nur bestaetigte und ohne Karte uebernommene Belege. */
export type Hausbestand = {
  prinzip: string | null;
  beginn: Jahresbeginn;
  belege: readonly (Auswahlbeleg & { lieferant: string | null })[];
  positionen: readonly (Auswahlzeile & { doch_umlegen_am: string | null; nicht_umlegen_am: string | null })[];
  codeVon: (kostenartId: string) => string;
  bezeichnungVon: (kostenartId: string) => string | null;
  /** Die Posten je Messdienstabrechnung (`ladeMessdienstposten`). */
  posten: ReadonlyMap<string, readonly Messdienstposten[]>;
};

/**
 * Die Jahre, in die eine Messdienstabrechnung des Hauses fallen kann: jedes,
 * das ein Datum an ihr oder an ihren Kostenzeilen beruehrt. Ob sie dort
 * wirklich zaehlt, entscheidet danach `zeilenDerAbrechnung`.
 */
function kandidatenjahre(h: Hausbestand): number[] {
  const jahre = new Set<number>();
  for (const b of h.belege) {
    if (b.geltende_art !== 'messdienstabrechnung' || !h.posten.has(b.id)) continue;
    const monat = alsMonat(b.bezahlt_im_monat ?? null);
    const tage = [
      b.zahlungsdatum, b.rechnungsdatum, monat === null ? null : `${monat}-01`,
      ...h.positionen.filter((p) => p.beleg_id === b.id).flatMap((p) => [p.leistungszeitraum_von, p.leistungszeitraum_bis]),
    ];
    for (const t of tage) {
      const tag = alsTag(t);
      if (tag !== null) jahre.add(abrechnungsjahrVon(tag, h.beginn));
    }
    if (typeof b.bezahlt_im_jahr === 'number') jahre.add(b.bezahlt_im_jahr);
  }
  return [...jahre].sort((a, b) => a - b);
}

/**
 * Je Rechnung des Hauses die Kostenzeilen, die in einem Posten einer
 * Messdienstabrechnung stecken, mit dem Jahr, in dem sie deshalb ausgelassen
 * werden. Dieselbe Auswahl wie die Abrechnung des Jahres. Rein.
 */
export function imMessdienstDesHauses(h: Hausbestand): Map<string, ImMessdienstAnDerRechnung[]> {
  const jeBeleg = new Map<string, ImMessdienstAnDerRechnung[]>();
  if (h.posten.size === 0 || h.prinzip === null) return jeBeleg;
  const positionNach = new Map(h.positionen.map((p) => [p.id, p]));
  const lieferantNach = new Map(h.belege.map((b) => [b.id, b.lieferant]));
  for (const jahr of kandidatenjahre(h)) {
    const z = wirtschaftsjahr(h.beginn.monat, h.beginn.tag, jahr);
    const { imMessdienst } = zeilenDerAbrechnung(h.prinzip, h.belege, h.positionen, h.codeVon, z, h.posten);
    for (const m of imMessdienst) {
      const p = positionNach.get(m.positionId)!;
      const betrag = cent(p.betrag_cent ?? null);
      const werte = imMessdienstWerte(m, betrag, h.bezeichnungVon(p.kostenart_id), lieferantNach.get(m.belegId) ?? null);
      const kennung = m.zweifel !== null
        ? (m.zweifel.nichtUmlegenAm === null ? 'im_messdienst_zweifel' as const : 'im_messdienst_enthalten' as const)
        : (m.dochUmlegenAm === null ? 'im_messdienst_enthalten' as const : 'im_messdienst_doch_umgelegt' as const);
      jeBeleg.set(m.belegId, [...(jeBeleg.get(m.belegId) ?? []), {
        position_id: m.positionId,
        beleg_id: m.belegId,
        kostenart_code: h.codeVon(p.kostenart_id),
        betrag_cent: betrag,
        messdienst_beleg_id: m.messdienstBelegId,
        posten_bezeichnung: m.posten.bezeichnung,
        posten_cent: m.posten.cent,
        ueber_summe: m.ueberSumme,
        andere_kandidaten: andereKandidaten(m, positionNach),
        jahr,
        doch_umlegen_am: m.dochUmlegenAm,
        nicht_umlegen_am: m.zweifel?.nichtUmlegenAm ?? null,
        kennung,
        werte,
        satz: satzZu(kennung, werte),
      }]);
    }
  }
  return jeBeleg;
}

/**
 * Liest ein Haus fuer `imMessdienstDesHauses`: die bestaetigten und ohne
 * Karte uebernommenen Belege, ihre Kostenzeilen, die Kostenarten und die
 * Posten der Messdienstabrechnungen. Wirft, wenn die Datenbank nicht
 * antwortet.
 */
async function ladeHaus(angemeldet: Angemeldet, objektId: string): Promise<Hausbestand | null> {
  const { client } = angemeldet;
  const objekt = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag, abrechnungsprinzip')
    .eq('id', objektId).maybeSingle();
  if (objekt.error) throw new Error(`Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return null;
  // Wie in `ladeUndRechne`: der Filter steht in der Abfrage und danach.
  const roh = await client.from('beleg')
    .select('id, lieferant, rechnungsdatum, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am')
    .eq('objekt_id', objektId).or('vom_nutzer_geprueft.eq.true,automatisch_uebernommen_am.not.is.null')
    .order('erstellt_am').order('id');
  if (roh.error) throw new Error(`Belege lesen: ${roh.error.message}`);
  const belege = roh.data.filter((b) => b.vom_nutzer_geprueft === true || (b.automatisch_uebernommen_am ?? null) !== null);
  const positionen = await client.from('kostenposition')
    .select('id, beleg_id, kostenart_id, betrag_cent, leistungszeitraum_von, leistungszeitraum_bis, umlageschluessel, doch_umlegen_am, nicht_umlegen_am')
    .in('beleg_id', belege.map((b) => b.id)).order('id');
  if (positionen.error) throw new Error(`Positionen lesen: ${positionen.error.message}`);
  // Eine Zeile ohne Kostenart (ADR 0495, Punkt 6) traegt den leeren Code und
  // wird nicht nachgeschlagen.
  const arten = await client.from('kostenart').select('id, code, bezeichnung')
    .in('id', [...new Set(positionen.data.map((p) => p.kostenart_id).filter((id): id is string => id !== null))]).order('id');
  if (arten.error) throw new Error(`Kostenarten lesen: ${arten.error.message}`);
  const artNach = new Map(arten.data.map((a) => [a.id, a]));
  const posten = await ladeMessdienstposten(
    client, belege.filter((b) => b.geltende_art === 'messdienstabrechnung').map((b) => b.id),
  );
  return {
    prinzip: objekt.data.abrechnungsprinzip ?? null,
    beginn: { monat: objekt.data.wirtschaftsjahr_beginn_monat, tag: objekt.data.wirtschaftsjahr_beginn_tag },
    belege,
    positionen: positionen.data.map((p) => ({
      ...p, kostenart_id: p.kostenart_id ?? OHNE_KOSTENART,
      doch_umlegen_am: p.doch_umlegen_am ?? null, nicht_umlegen_am: p.nicht_umlegen_am ?? null,
    })),
    codeVon: (id) => artNach.get(id)?.code ?? '',
    bezeichnungVon: (id) => artNach.get(id)?.bezeichnung ?? null,
    posten,
  };
}

// --- Die Antworten, ADR 0372 Punkt 7 und ADR 0376 --------------------------

/** Die Kostenzeile, soweit die Antworten sie brauchen, oder die Absage. */
async function zeileZurAntwort(
  angemeldet: Angemeldet,
  positionId: string,
): Promise<{
  id: string; beleg_id: string; objekt_id: string; doch_umlegen_am: string | null; nicht_umlegen_am: string | null;
} | Fehler> {
  const zeile = await angemeldet.client.from('kostenposition')
    .select('id, beleg_id, objekt_id, doch_umlegen_am, nicht_umlegen_am').eq('id', positionId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Position lesen: ${zeile.error.message}`);
  if (!zeile.data) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  return { ...zeile.data, doch_umlegen_am: zeile.data.doch_umlegen_am ?? null, nicht_umlegen_am: zeile.data.nicht_umlegen_am ?? null };
}

/**
 * Was die Regel an dieser Zeile erkennt, in irgendeinem Jahr: nach dem, was
 * gespeichert ist, und wie es ohne jede Wahl im Zweifelsfall waere. Null,
 * wenn das Haus nicht zu lesen ist. Wirft, wenn die Datenbank nicht antwortet.
 */
async function befundDerZeile(
  angemeldet: Angemeldet,
  zeile: { id: string; beleg_id: string; objekt_id: string },
): Promise<{ jetzt: ImMessdienstAnDerRechnung[]; ohneWahl: ImMessdienstAnDerRechnung[] } | null> {
  const haus = await ladeHaus(angemeldet, zeile.objekt_id);
  if (haus === null) return null;
  const nurDiese = (m: Map<string, ImMessdienstAnDerRechnung[]>) =>
    (m.get(zeile.beleg_id) ?? []).filter((x) => x.position_id === zeile.id);
  const ohneWahl = { ...haus, positionen: haus.positionen.map((p) => ({ ...p, nicht_umlegen_am: null })) };
  return { jetzt: nurDiese(imMessdienstDesHauses(haus)), ohneWahl: nurDiese(imMessdienstDesHauses(ohneWahl)) };
}

/**
 * Setzt `doch_umlegen_am` an einer Kostenzeile: sie geht doch in die
 * Abrechnung ein, obwohl dieselben Kosten schon im Messdienst stehen.
 *
 * Nur im eindeutigen Fall. Verweigert an einer Zeile, die in keinem Posten
 * einer Messdienstabrechnung steckt, die in einem Jahr zaehlt
 * (`nicht_im_messdienst`), und im Zweifelsfall (`im_messdienst_zu_waehlen`):
 * dort geht die Zeile ohnehin ein, und eine Wahl nimmt `DELETE` an
 * `nicht-umlegen` zurueck. Ein Zeitpunkt, der schon steht, bleibt stehen;
 * das erste Mal ist die Spur.
 */
export async function setzeDochUmlegen(angemeldet: Angemeldet, positionId: string): Promise<DochUmlegen | Fehler> {
  const zeile = await zeileZurAntwort(angemeldet, positionId);
  if ('code' in zeile) return zeile;
  if (zeile.doch_umlegen_am !== null) {
    return { ok: true, id: zeile.id, beleg_id: zeile.beleg_id, doch_umlegen_am: zeile.doch_umlegen_am };
  }

  let befund: Awaited<ReturnType<typeof befundDerZeile>>;
  try {
    befund = await befundDerZeile(angemeldet, zeile);
  } catch (e) {
    return fehler('serverfehler', e instanceof Error ? e.message : String(e));
  }
  const jetzt = befund?.jetzt ?? [];
  if (jetzt.length === 0) return absage('zustand_unmoeglich', 'nicht_im_messdienst', {});
  if (!jetzt.some((m) => m.andere_kandidaten.length === 0 && m.nicht_umlegen_am === null)) {
    return absage('zustand_unmoeglich', 'im_messdienst_zu_waehlen', {});
  }

  const gesetzt = await angemeldet.client.from('kostenposition')
    .update({ doch_umlegen_am: new Date().toISOString() })
    .eq('id', positionId)
    .select('id, beleg_id, doch_umlegen_am').maybeSingle();
  if (gesetzt.error) return fehler('serverfehler', `Position ändern: ${gesetzt.error.message}`);
  if (!gesetzt.data || gesetzt.data.doch_umlegen_am === null) {
    return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  }
  return { ok: true, id: gesetzt.data.id, beleg_id: gesetzt.data.beleg_id, doch_umlegen_am: gesetzt.data.doch_umlegen_am };
}

/**
 * Nimmt die Antwort zurueck: `doch_umlegen_am` wird leer, und steckt die
 * Zeile im Messdienst, bleibt sie wieder aus der Abrechnung. Geht immer, auch
 * an einer Zeile ohne Antwort; dann aendert sich nichts.
 */
export async function nimmDochUmlegenZurueck(angemeldet: Angemeldet, positionId: string): Promise<DochUmlegen | Fehler> {
  const zeile = await zeileZurAntwort(angemeldet, positionId);
  if ('code' in zeile) return zeile;
  if (zeile.doch_umlegen_am === null) return { ok: true, id: zeile.id, beleg_id: zeile.beleg_id, doch_umlegen_am: null };

  const geleert = await angemeldet.client.from('kostenposition')
    .update({ doch_umlegen_am: null })
    .eq('id', positionId)
    .select('id, beleg_id, doch_umlegen_am').maybeSingle();
  if (geleert.error) return fehler('serverfehler', `Position ändern: ${geleert.error.message}`);
  if (!geleert.data) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  return { ok: true, id: geleert.data.id, beleg_id: geleert.data.beleg_id, doch_umlegen_am: geleert.data.doch_umlegen_am ?? null };
}

/**
 * Im Zweifelsfall (ADR 0376): waehlt diese Kostenzeile als die, die nicht
 * umgelegt wird. Gesetzt wird `nicht_umlegen_am` an ihr; an den anderen
 * Kandidaten desselben Postens wird dieselbe Wahl geleert (eine Wahl je
 * Posten, so laesst sich auch umwaehlen), und eine Antwort „doch umlegen“ an
 * dieser Zeile ebenso.
 *
 * Ob es ein Zweifelsfall ist, wird ohne jede gespeicherte Wahl gemessen: ist
 * schon eine andere Zeile gewaehlt, gilt diese fuer den Posten als nicht
 * enthalten und waere sonst nicht mehr waehlbar. Verweigert, wo nichts zu
 * waehlen ist (`im_messdienst_ohne_wahl`). Ein Zeitpunkt, der schon steht,
 * bleibt stehen.
 */
export async function setzeNichtUmlegen(angemeldet: Angemeldet, positionId: string): Promise<NichtUmlegen | Fehler> {
  const zeile = await zeileZurAntwort(angemeldet, positionId);
  if ('code' in zeile) return zeile;

  let befund: Awaited<ReturnType<typeof befundDerZeile>>;
  try {
    befund = await befundDerZeile(angemeldet, zeile);
  } catch (e) {
    return fehler('serverfehler', e instanceof Error ? e.message : String(e));
  }
  const zweifel = (befund?.ohneWahl ?? []).filter((m) => m.andere_kandidaten.length > 0);
  if (zweifel.length === 0) return absage('zustand_unmoeglich', 'im_messdienst_ohne_wahl', {});

  const andere = [...new Set(zweifel.flatMap((m) => m.andere_kandidaten.map((k) => k.position_id)))];
  if (andere.length > 0) {
    const geleert = await angemeldet.client.from('kostenposition')
      .update({ nicht_umlegen_am: null }).in('id', andere).select('id');
    if (geleert.error) return fehler('serverfehler', `Positionen ändern: ${geleert.error.message}`);
  }
  if (zeile.nicht_umlegen_am !== null && zeile.doch_umlegen_am === null) {
    return { ok: true, id: zeile.id, beleg_id: zeile.beleg_id, nicht_umlegen_am: zeile.nicht_umlegen_am };
  }

  const gesetzt = await angemeldet.client.from('kostenposition')
    .update({ nicht_umlegen_am: zeile.nicht_umlegen_am ?? new Date().toISOString(), doch_umlegen_am: null })
    .eq('id', positionId)
    .select('id, beleg_id, nicht_umlegen_am').maybeSingle();
  if (gesetzt.error) return fehler('serverfehler', `Position ändern: ${gesetzt.error.message}`);
  if (!gesetzt.data || gesetzt.data.nicht_umlegen_am === null) {
    return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  }
  return { ok: true, id: gesetzt.data.id, beleg_id: gesetzt.data.beleg_id, nicht_umlegen_am: gesetzt.data.nicht_umlegen_am };
}

/**
 * Nimmt die Wahl zurueck: `nicht_umlegen_am` wird leer, und im
 * Zweifelsfall geht die Zeile wieder ein, mit dem Hinweis. Geht immer, auch
 * an einer Zeile ohne Wahl; dann aendert sich nichts.
 */
export async function nimmNichtUmlegenZurueck(angemeldet: Angemeldet, positionId: string): Promise<NichtUmlegen | Fehler> {
  const zeile = await zeileZurAntwort(angemeldet, positionId);
  if ('code' in zeile) return zeile;
  if (zeile.nicht_umlegen_am === null) return { ok: true, id: zeile.id, beleg_id: zeile.beleg_id, nicht_umlegen_am: null };

  const geleert = await angemeldet.client.from('kostenposition')
    .update({ nicht_umlegen_am: null })
    .eq('id', positionId)
    .select('id, beleg_id, nicht_umlegen_am').maybeSingle();
  if (geleert.error) return fehler('serverfehler', `Position ändern: ${geleert.error.message}`);
  if (!geleert.data) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  return { ok: true, id: geleert.data.id, beleg_id: geleert.data.beleg_id, nicht_umlegen_am: geleert.data.nicht_umlegen_am ?? null };
}
