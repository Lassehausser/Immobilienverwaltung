// Die Personen im Objekt aus den geprueften Mietverhaeltnissen, als Vorschlag
// fuer eine eigene Abrechnung, die selbst keine Zahl nennt. Issue #731,
// ADR 0305.
//
// Entscheidung Lasse, 2026-10-05: gefragt wird nur, wenn eine Zeile nach
// Personen verteilt wird (das entscheidet die Seite an den Schluesseln), und
// dann gilt der Vorschlag aus den Vertraegen, mit Herkunft und dem Zusatz
// "nur die erfassten Einheiten". Entscheidung Nico, 2026-10-05: vorgeschlagen
// wird nur eine Summe, die an jedem Tag des Zeitraums gilt. Lasse,
// 2026-10-06 an #765: ungepruefte Vertraege zaehlen nicht und werden genannt,
// und der Zusatz gilt auch bei einer Einheit ohne geprueften Vertrag oder
// ohne Vermietung.
//
// Eigene Datei und nicht in abrechnung.ts, damit sie neben der laufenden
// Arbeit dort (#759) keinen Konflikt erzeugt. Sie liest die Stufen wie der
// Rechenkern (`alsBelegungen`).

import type { Tag, Zeitraum } from '../abrechnung/zeit.ts';
import type { GepruefterMietvertrag } from '../beleg/pruefung.ts';
import type { Abrechnungsvorschlag } from '../vertrag.ts';
import { alsBelegungen, tagDanach, ungepruefteMietverhaeltnisse } from './abrechnung.ts';
import type { Angemeldet } from './supabase.ts';
import { juengsteLesungen } from './vertragsordnung.ts';
import { baueVorschlag } from './vertragsvorschlag.ts';
import { ohneGaragen } from '../garage.ts';

type Stufe = { gueltig_ab: string; gueltig_bis: string | null; personen_hundertstel: number };
type Personenvorschlag = NonNullable<Abrechnungsvorschlag['personen_aus_vertraegen']>;
type GeleseneAnschrift = Personenvorschlag['ungepruefte'][number]['anschrift'];

/**
 * Die Summe der Personen aller Mietverhaeltnisse, die im Zeitraum laufen.
 * Rein. ADR 0305, Punkte 1 bis 4.
 *
 * **Nur eine feste Summe.** Gezaehlt wird je Tag des Zeitraums. Ist die Summe
 * an jedem Tag dieselbe, ist sie der Vorschlag (`fest`). Wechselt sie - ein
 * Auszug mit Leerstand, eine neue Stufe -, gibt es keinen (`wechselnd`): ein
 * Durchschnitt waere eine neue Rechenregel, ein Stichtag eine Zahl, die die
 * Abrechnung vielleicht nicht meint. Folgt ein Mieter am naechsten Tag auf
 * den anderen mit derselben Zahl, bleibt sie fest. Hat ein laufendes
 * Mietverhaeltnis an einem Tag keine Stufe: `luecke`. Kein Mietverhaeltnis im
 * Zeitraum: `keine`.
 *
 * Nur Additionen, keine Division: Regel 1 beruehrt das nicht.
 */
export function personenImObjektAusVertraegen(
  vertraege: Array<{ beginn: Tag; ende: Tag | null; stufen: Stufe[] }>,
  zeitraum: Zeitraum,
): { art: 'fest'; hundertstel: number; vertraege: number } | { art: 'wechselnd' | 'luecke' | 'keine' } {
  const laufend = vertraege.filter((v) => laeuftIm(v, zeitraum));
  if (laufend.length === 0 || zeitraum.von > zeitraum.bis) return { art: 'keine' };
  const belegt = laufend.map((v) => ({ ...v, belegungen: alsBelegungen(v.stufen, v.ende ?? '9999-12-31') }));

  let summe: number | null = null;
  for (let tag = zeitraum.von; tag <= zeitraum.bis; tag = tagDanach(tag)) {
    let heute = 0;
    for (const v of belegt) {
      if (v.beginn > tag || (v.ende !== null && v.ende < tag)) continue;
      const b = v.belegungen.find((x) => x.von <= tag && tag <= x.bis);
      if (!b) return { art: 'luecke' };
      heute += b.personenHundertstel;
    }
    if (summe === null) summe = heute;
    else if (heute !== summe) return { art: 'wechselnd' };
  }
  return { art: 'fest', hundertstel: summe ?? 0, vertraege: laufend.length };
}

function laeuftIm(v: { beginn: Tag; ende: Tag | null }, zeitraum: Zeitraum): boolean {
  return v.beginn <= zeitraum.bis && (v.ende === null || v.ende >= zeitraum.von);
}

/**
 * Der Vorschlag aus dem Bestand eines Objekts. Rein. ADR 0305.
 *
 * Ungepruefte Vertraege (ADR 0206) gehen nicht in die Summe ein und stehen in
 * `ungepruefte`, mit der Anschrift aus ihrer Lesung (Punkt 5). "Nur die
 * erfassten Einheiten" (`nur_erfasste`, Punkt 6) gilt, sobald
 * - die Abrechnung nicht genau so viele Einheiten nennt wie der Bestand, auch
 *   wenn sie keine Zahl nennt,
 * - eine Einheit im Zeitraum keinen laufenden geprueften Vertrag hat,
 * - eine Einheit nicht vermietet wird,
 * - oder ein ungepruefter Vertrag vorliegt.
 *
 * Null nur, wenn im Zeitraum weder ein geprueftes noch ein ungeprueftes
 * Mietverhaeltnis laeuft: dann gibt es nichts zu sagen.
 */
export function personenvorschlag(eingang: {
  objektId: string;
  zeitraum: Zeitraum;
  einheitenGesamt: number | null;
  einheiten: Array<{ id: string; wird_vermietet: boolean }>;
  mietverhaeltnisse: Array<{ id: string; einheit_id: string; beginn: Tag; ende: Tag | null; beleg_id: string | null; stufen: Stufe[] }>;
  ungepruefte: Array<{ mietverhaeltnis_id: string; beleg_id: string; anschrift: GeleseneAnschrift }>;
}): Personenvorschlag | null {
  const { zeitraum } = eingang;
  const ungeprueft = new Set(eingang.ungepruefte.map((u) => u.mietverhaeltnis_id));
  const gepruefte = eingang.mietverhaeltnisse.filter((m) => !ungeprueft.has(m.id) && laeuftIm(m, zeitraum));
  const summe = personenImObjektAusVertraegen(gepruefte, zeitraum);
  if (summe.art === 'keine' && eingang.ungepruefte.length === 0) return null;

  const nurErfasste = eingang.einheitenGesamt !== eingang.einheiten.length
    || eingang.einheiten.some((e) => !e.wird_vermietet)
    || eingang.einheiten.some((e) => !gepruefte.some((m) => m.einheit_id === e.id))
    || eingang.ungepruefte.length > 0;

  return {
    objekt_id: eingang.objektId,
    art: summe.art,
    hundertstel: summe.art === 'fest' ? summe.hundertstel : null,
    vertraege: summe.art === 'fest' ? summe.vertraege : 0,
    nur_erfasste: nurErfasste,
    ungepruefte: eingang.ungepruefte,
  };
}

/** Die Anschrift, wie sie aus einem Mietvertrag gelesen ist (ADR 0228). */
function anschriftAusLesung(l: { vorschlag: unknown; roh: Record<string, unknown>; verankerung: Record<string, unknown> | null } | undefined): GeleseneAnschrift {
  const leer = { strasse: null, hausnummer: null, plz: null, ort: null };
  if (!l || l.vorschlag === null) return leer;
  const felder = baueVorschlag(l.vorschlag as GepruefterMietvertrag, l.roh, (l.verankerung ?? {}) as Parameters<typeof baueVorschlag>[2]).felder;
  const text = (name: string) => {
    const w = felder[name]?.wert;
    return w === null || w === undefined || w === '' ? null : String(w);
  };
  return { strasse: text('objekt_strasse'), hausnummer: text('objekt_hausnummer'), plz: text('objekt_plz'), ort: text('objekt_ort') };
}

/**
 * Laedt Einheiten, Mietverhaeltnisse, Stufen und die ungeprueften Vertraege
 * samt Lesung und bildet daraus `Abrechnungsvorschlag.personen_aus_vertraegen`.
 * Null ohne Objekt oder Zeitraum, bei einem Lesefehler, und wenn im Zeitraum
 * kein Mietverhaeltnis laeuft.
 */
export async function personenDerVertraege(
  angemeldet: Angemeldet,
  objektId: string | null,
  abrechnung: { von: string | null; bis: string | null; einheitenGesamt: number | null },
): Promise<Abrechnungsvorschlag['personen_aus_vertraegen']> {
  const { von, bis } = abrechnung;
  if (objektId === null || !von || !bis) return null;
  const alle = await angemeldet.client.from('einheit').select('id, wird_vermietet, nutzungsart').eq('objekt_id', objektId);
  if (alle.error || !alle.data) return null;
  // Ohne die Garagen: nach ihren Personen wird nicht gefragt (ADR 0346).
  const einheiten = { data: ohneGaragen(alle.data) };
  const mvs = await angemeldet.client.from('mietverhaeltnis')
    .select('id, einheit_id, beginn, ende, beleg_id')
    .in('einheit_id', einheiten.data.map((e) => e.id))
    .lte('beginn', bis)
    .or(`ende.is.null,ende.gte.${von}`);
  if (mvs.error || !mvs.data) return null;
  const stufen = await angemeldet.client.from('personenzahl_zeitraum')
    .select('mietverhaeltnis_id, gueltig_ab, gueltig_bis, personen_hundertstel')
    .in('mietverhaeltnis_id', mvs.data.map((m) => m.id));
  if (stufen.error || !stufen.data) return null;

  let ungeprueft: { mietverhaeltnis: string; beleg: string }[];
  try {
    ungeprueft = (await ungepruefteMietverhaeltnisse(angemeldet, mvs.data.map((m) => ({ id: m.id as string, beleg_id: (m.beleg_id as string | null) ?? null }))))
      .flatMap((h) => (h.art === 'mietverhaeltnis_ungeprueft' ? [h] : []));
  } catch {
    return null;
  }
  const lesungen = await juengsteLesungen(angemeldet, [...new Set(ungeprueft.map((u) => u.beleg))]);
  if (!(lesungen instanceof Map)) return null;

  return personenvorschlag({
    objektId,
    zeitraum: { von, bis },
    einheitenGesamt: abrechnung.einheitenGesamt,
    einheiten: einheiten.data.map((e) => ({ id: e.id as string, wird_vermietet: e.wird_vermietet !== false })),
    mietverhaeltnisse: mvs.data.map((m) => ({
      id: m.id as string,
      einheit_id: m.einheit_id as string,
      beginn: m.beginn as string,
      ende: (m.ende as string | null) ?? null,
      beleg_id: (m.beleg_id as string | null) ?? null,
      stufen: stufen.data.filter((s) => s.mietverhaeltnis_id === m.id).map((s) => ({
        gueltig_ab: s.gueltig_ab as string,
        gueltig_bis: (s.gueltig_bis as string | null) ?? null,
        personen_hundertstel: Number(s.personen_hundertstel),
      })),
    })),
    ungepruefte: ungeprueft.map((u) => ({
      mietverhaeltnis_id: u.mietverhaeltnis,
      beleg_id: u.beleg,
      anschrift: anschriftAusLesung(lesungen.get(u.beleg)),
    })),
  });
}
