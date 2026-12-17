// Der Verbrauchsanteil eines Objekts, vorgeschlagen aus den Abrechnungen, die
// zu ihm vorliegen. ADR 0241, Issue #354.
//
// Zwei Quellen: die Messdienstabrechnung (ihr Verteilerschluessel, aus der
// abgelegten Rohfassung neu gedeutet, damit auch aeltere Lesungen tragen) und
// die uebernommenen eigenen Abrechnungen (der Grundanteil ihrer Zeilen zu
// Heizung und Warmwasser). Es gilt die juengste, bei gleichem Zeitraum der
// Messdienst: er rechnet die Aufteilung, die eigene Abrechnung schreibt sie ab.
//
// **Hier wird nichts still geschrieben.** `verbrauchsanteilVorschlag` liest
// nur. `uebernimmVerbrauchsanteil` schreibt auf Handlung des Vermieters, und
// die Zahl kommt aus dem Dokument, nicht aus dem Browser -- die Oberflaeche
// nennt nur, welches.

import { MIT_VERBRAUCHSANTEIL } from '../umlagepraxis.ts';
import {
  anteilAusGrund, verbrauchsanteileAusSchluessel, type GelesenerAnteil,
} from '../verbrauchsanteil-vorschlag.ts';
import type {
  Fehler, Verbrauchsanteilquelle, VerbrauchsanteilJeArt, Verbrauchsanteiluebernahme,
  VerbrauchsanteilUebernommen, Verbrauchsanteilvorschlaege, Verbrauchsart,
} from '../vertrag.ts';
import { juengsteLesung } from './feldabgleich.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';

export type Verbrauchsanteilantwort = Verbrauchsanteilvorschlaege | Fehler;
export type { Verbrauchsanteiluebernahme } from '../vertrag.ts';

const ARTEN: readonly Verbrauchsart[] = ['heizung', 'warmwasser'];

/** Welche Verbrauchsarten ein Katalogcode traegt. */
function artenVonCode(code: string): Verbrauchsart[] {
  if (code === 'heizung_warmwasser_verbunden') return ['heizung', 'warmwasser'];
  if (code === 'heizung') return ['heizung'];
  if (code === 'warmwasser') return ['warmwasser'];
  return [];
}

function alsQuelle(
  beleg_id: string, art: Verbrauchsanteilquelle['art'], zeitraum_bis: string | null, a: GelesenerAnteil,
): Verbrauchsanteilquelle {
  return {
    beleg_id, art, zeitraum_bis,
    verbrauch_hundertstel: a.verbrauchHundertstel, wortlaut: a.wortlaut, in_spanne: a.inSpanne,
  };
}

function prozent(hundertstel: number): string {
  const ganz = Math.trunc(hundertstel / 100);
  const rest = hundertstel % 100;
  return rest === 0 ? `${ganz} %` : `${ganz},${String(rest).padStart(2, '0').replace(/0$/, '')} %`;
}

const NAME: Record<Verbrauchsart, string> = { heizung: 'Heizkosten', warmwasser: 'Warmwasserkosten' };
const DOKUMENT: Record<Verbrauchsanteilquelle['art'], string> = {
  messdienstabrechnung: 'Die Abrechnung des Messdienstes',
  eigene_abrechnung: 'Ihre Betriebskostenabrechnung',
};

/**
 * Aus den Quellen einer Art der Vorschlag und der offene Punkt. Rein.
 * ADR 0241, Punkte 2 bis 6.
 */
export function ordneQuellen(
  art: Verbrauchsart,
  amObjektHundertstel: number | null,
  quellen: readonly Verbrauchsanteilquelle[],
): VerbrauchsanteilJeArt {
  const geordnet = [...quellen].sort((a, b) => {
    const za = a.zeitraum_bis ?? '';
    const zb = b.zeitraum_bis ?? '';
    if (za !== zb) return za < zb ? 1 : -1;
    if (a.art !== b.art) return a.art === 'messdienstabrechnung' ? -1 : 1;
    return 0;
  });
  const juengste = geordnet[0] ?? null;
  const vorschlag = juengste && juengste.in_spanne ? juengste : null;
  const uneinig = new Set(geordnet.map((q) => q.verbrauch_hundertstel)).size > 1;

  let offener_punkt: string | null = null;
  if (juengste) {
    const quelle = `${DOKUMENT[juengste.art]}${juengste.zeitraum_bis ? ` bis ${datum(juengste.zeitraum_bis)}` : ''}`;
    const gelesen = `${quelle} verteilt ${prozent(juengste.verbrauch_hundertstel)} der ${NAME[art]} nach Verbrauch`;
    if (!juengste.in_spanne) {
      offener_punkt = `${gelesen}. Erlaubt sind 50 bis 70 %. Sehen Sie im Dokument nach.`;
    } else if (amObjektHundertstel === null) {
      offener_punkt = `${gelesen}. Am Objekt ist dazu noch nichts eingetragen.`;
    } else if (amObjektHundertstel !== juengste.verbrauch_hundertstel) {
      offener_punkt = `${gelesen}, am Objekt stehen ${prozent(amObjektHundertstel)}.`;
    }
  }

  return { am_objekt_hundertstel: amObjektHundertstel, vorschlag, quellen: geordnet, uneinig, offener_punkt };
}

function datum(iso: string): string {
  const [j, m, t] = iso.split('-');
  return `${t}.${m}.${j}`;
}

/** Ein Anteil am Objekt (0,5 bis 0,7) in Hundertstel Prozent. */
function inHundertstel(wert: unknown): number | null {
  if (wert === null || wert === undefined || wert === '') return null;
  const zahl = Number(wert);
  return Number.isFinite(zahl) ? Math.round(zahl * 10_000) : null;
}

/** Alle Quellen eines Objekts, je Art. */
async function quellenDesObjekts(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<Record<Verbrauchsart, Verbrauchsanteilquelle[]> | Fehler> {
  const { client } = angemeldet;
  const je: Record<Verbrauchsart, Verbrauchsanteilquelle[]> = { heizung: [], warmwasser: [] };

  // 1. Der Messdienst. Die geltende Art (ADR 0234), nur Koepfe (ADR 0088).
  const pakete = await client.from('beleg').select('id')
    .eq('objekt_id', objektId).is('teil_von', null).eq('geltende_art', 'messdienstabrechnung');
  if (pakete.error) return fehler('serverfehler', `Dokumente lesen: ${pakete.error.message}`);
  for (const { id } of pakete.data as { id: string }[]) {
    const lesung = await juengsteLesung(client, id);
    if (lesung === null) continue;
    if ('ok' in lesung) return lesung;
    const roh = (lesung.gelesen ?? {}) as Record<string, unknown>;
    const anteile = verbrauchsanteileAusSchluessel(
      Array.isArray(roh.verteilerschluessel) ? roh.verteilerschluessel as never : null,
    );
    const bis = typeof roh.abrechnungszeitraum_bis === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(roh.abrechnungszeitraum_bis)
      ? roh.abrechnungszeitraum_bis : null;
    for (const art of ARTEN) {
      const a = anteile[art];
      if (a) je[art].push(alsQuelle(id, 'messdienstabrechnung', bis, a));
    }
  }

  // 2. Die uebernommenen eigenen Abrechnungen.
  const koepfe = await client.from('eigene_abrechnung')
    .select('id, beleg_id, zeitraum_bis').eq('objekt_id', objektId);
  if (koepfe.error) return fehler('serverfehler', `Abrechnungen lesen: ${koepfe.error.message}`);
  const blaetter = koepfe.data as { id: string; beleg_id: string; zeitraum_bis: string }[];
  if (blaetter.length) {
    const zeilen = await client.from('eigene_abrechnung_position')
      .select('id, eigene_abrechnung_id, kostenart_id, kostenart_text, schluessel_text, grundanteil_hundertstel')
      .in('eigene_abrechnung_id', blaetter.map((b) => b.id))
      .not('grundanteil_hundertstel', 'is', null);
    if (zeilen.error) return fehler('serverfehler', `Kostenarten lesen: ${zeilen.error.message}`);
    const positionen = zeilen.data as Record<string, unknown>[];
    if (positionen.length) {
      const katalog = await client.from('kostenart').select('id, code').in('code', [...MIT_VERBRAUCHSANTEIL]);
      if (katalog.error) return fehler('serverfehler', `Katalog lesen: ${katalog.error.message}`);
      const codeNach = new Map((katalog.data as { id: string; code: string }[]).map((k) => [k.id, k.code]));
      const zuordnung = await client.from('eigene_abrechnung_position_kostenart')
        .select('eigene_abrechnung_position_id, kostenart_id')
        .in('eigene_abrechnung_position_id', positionen.map((p) => String(p.id)));
      if (zuordnung.error) return fehler('serverfehler', `Kostenarten lesen: ${zuordnung.error.message}`);
      const codesJeZeile = new Map<string, string[]>();
      for (const z of zuordnung.data as { eigene_abrechnung_position_id: string; kostenart_id: string }[]) {
        const code = codeNach.get(z.kostenart_id);
        if (!code) continue;
        codesJeZeile.set(z.eigene_abrechnung_position_id, [...(codesJeZeile.get(z.eigene_abrechnung_position_id) ?? []), code]);
      }
      for (const p of positionen) {
        // Rueckfall auf die alte Spalte, wie ueberall seit Migration 0063.
        const alt = p.kostenart_id == null ? undefined : codeNach.get(String(p.kostenart_id));
        const codes = codesJeZeile.get(String(p.id)) ?? (alt ? [alt] : []);
        const arten = new Set(codes.flatMap(artenVonCode));
        if (arten.size === 0) continue;
        const blatt = blaetter.find((b) => b.id === p.eigene_abrechnung_id)!;
        const wortlaut = [p.kostenart_text, p.schluessel_text].filter((t) => typeof t === 'string' && t.trim() !== '').join(': ');
        const a = anteilAusGrund(Number(p.grundanteil_hundertstel), wortlaut);
        for (const art of arten) je[art].push(alsQuelle(blatt.beleg_id, 'eigene_abrechnung', blatt.zeitraum_bis, a));
      }
    }
  }
  return je;
}

/** Der Vorschlag je Art, mit Quellen und offenem Punkt. Liest nur. */
export async function verbrauchsanteilVorschlag(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<Verbrauchsanteilantwort> {
  const objekt = await angemeldet.client.from('objekt')
    .select('id, verbrauchsanteil_heizung, verbrauchsanteil_warmwasser').eq('id', objektId).maybeSingle();
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  const o = objekt.data as Record<string, unknown>;

  const quellen = await quellenDesObjekts(angemeldet, objektId);
  if (!('heizung' in quellen)) return quellen;

  return {
    ok: true,
    objekt_id: objektId,
    heizung: ordneQuellen('heizung', inHundertstel(o.verbrauchsanteil_heizung), quellen.heizung),
    warmwasser: ordneQuellen('warmwasser', inHundertstel(o.verbrauchsanteil_warmwasser), quellen.warmwasser),
  };
}

/**
 * Den Verbrauchsanteil aus einem Dokument ans Objekt schreiben. ADR 0241,
 * Punkt 5. Die Anfrage nennt das Dokument; der Wert kommt aus dem, was der
 * Server selbst daraus liest. Ein Wert ausserhalb der Spanne wird nicht
 * uebernommen -- die Datenbank wiese ihn ohnehin ab.
 */
export async function uebernimmVerbrauchsanteil(
  angemeldet: Angemeldet,
  objektId: string,
  eingang: Verbrauchsanteiluebernahme,
): Promise<VerbrauchsanteilUebernommen | Fehler> {
  if (!ARTEN.includes(eingang?.art) || typeof eingang?.beleg_id !== 'string' || eingang.beleg_id === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  }
  const stand = await verbrauchsanteilVorschlag(angemeldet, objektId);
  if (!stand.ok) return stand;
  const quelle = stand[eingang.art].quellen.find((q) => q.beleg_id === eingang.beleg_id);
  if (!quelle) {
    return absage('falsche_art', 'kein_verbrauchsanteil', {});
  }
  if (!quelle.in_spanne) {
    return absage('angaben_unvollstaendig', 'verbrauchsanteil_ausserhalb', { anteil: prozent(quelle.verbrauch_hundertstel) });
  }
  // Die Spalte ist `numeric(3,2)` (Migration 0001): ganze Prozent. Ein Anteil
  // mit Nachkommastelle wuerde beim Speichern still gerundet, und dann stuende
  // am Objekt etwas anderes als auf dem Blatt.
  if (quelle.verbrauch_hundertstel % 100 !== 0) {
    return absage('angaben_unvollstaendig', 'verbrauchsanteil_nicht_ganz', { anteil: prozent(quelle.verbrauch_hundertstel) });
  }
  // Ein Anteil und kein Geldbetrag: 5000 Hundertstel Prozent sind 0,50. Aus
  // der zweistelligen Schreibweise gelesen, damit kein Fliesskomma rechnet.
  const wert = Number(`0.${String(quelle.verbrauch_hundertstel / 100).padStart(2, '0')}`);
  const geschrieben = await angemeldet.client.from('objekt')
    .update(eingang.art === 'heizung' ? { verbrauchsanteil_heizung: wert } : { verbrauchsanteil_warmwasser: wert })
    .eq('id', objektId);
  if (geschrieben.error) return fehler('serverfehler', `Objekt speichern: ${geschrieben.error.message}`);
  return { ok: true, objekt_id: objektId, art: eingang.art, verbrauch_hundertstel: quelle.verbrauch_hundertstel };
}
