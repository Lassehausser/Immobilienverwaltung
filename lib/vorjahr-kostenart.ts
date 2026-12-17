// Die Abrechnung des Vorjahres als zweite Quelle der Kostenart (ADR 0525,
// Issue #1744).
//
// Liegt fuer das Haus einer Rechnung eine eigene Abrechnung vor, sagt die
// neueste davon, welche Kostenarten es dort gab und in welcher Hoehe. „Das
// Vorjahr“ heisst hier immer diese letzte Abrechnung des Hauses, gleich fuer
// welches Jahr (Lasse, 2026-11-17).
// Daraus folgt an einer Zeile, deren Kostenart **vom Blatt** kommt:
//
// - Fuehrt das Vorjahr sie, und passt der Rechnungsbetrag auf hoechstens
//   25 % zum Vorjahresbetrag: klar, ohne „pruefen“.
// - Fuehrt das Vorjahr sie, aber der Betrag passt nicht oder zaehlt nicht:
//   „pruefen“ bleibt, mit dem Satz dazu.
// - Mehrere Kandidaten, und genau einer steht im Vorjahr: er wird Vorschlag,
//   mit „pruefen“.
// - Fehlt sie im Vorjahr: nichts aendert sich, und die Zeile sagt nichts dazu.
//
// Der Betrag allein schlaegt nie eine Kostenart vor, und die Umlegbarkeit
// folgt nie dem Vorjahr (ADR 0495).
//
// Rein: keine Datenbank, keine Uhr. Nur am Server zu benutzen: die Wortliste
// gehoert nicht in den Browser (ADR 0146). Verglichen wird in ganzen Cent,
// ohne Division (Regel 1); kein Modell entscheidet (Regel 3).

import { deuteKostenart, istVerzug, sammelzeile, vorbehaltDerKostenart, type Vorbehaltskennung } from './beleg/zuordnung.ts';
import type { GepruefterBeleg } from './beleg/pruefung.ts';
import { kostenart as kostenartImKatalog } from './katalog.ts';
import { centZuEuro } from './geld-text.ts';
import { satzZu } from './meldungen.ts';
import type { Belegvorbelegung, VorbelegteZeile } from './vertrag.ts';

/** Eine eigene Abrechnung eines Hauses, wie der Server sie liest. */
export type Vorjahresblatt = {
  beleg_id: string;
  /**
   * Das Haus: bei einer uebernommenen das gespeicherte, bei einer bloss
   * gelesenen das am Dokument oder das, zu dem die gelesene Anschrift sicher
   * passt. Null, wenn es nicht bekannt ist.
   */
  objekt_id: string | null;
  /** Ende des Abrechnungszeitraums, JJJJ-MM-TT; daran haengt das Jahr. */
  bis: string | null;
  /** Mit oder ohne Klick uebernommen (`vom_nutzer_geprueft` oder `automatisch_uebernommen_am`). */
  uebernommen: boolean;
  /** Gelesen als eigene Abrechnung, ohne Uebernahme. */
  gelesen: boolean;
  im_archiv: boolean;
  /** Je Zeile ihre Kostenarten und der Betrag fuer das ganze Haus. */
  zeilen: ReadonlyArray<{ kostenart_codes: readonly string[]; gesamt_cent: number | null }>;
};

/**
 * **Die eine Bedingung**, unter der eine Abrechnung als Vorjahr zaehlt
 * (ADR 0525, Punkt 1): sie gehoert zu diesem Haus, liegt nicht im Archiv und
 * ist uebernommen, mit oder ohne Klick, oder bloss gelesen mit bekanntem Haus.
 */
export function zaehltAlsVorjahr(b: Vorjahresblatt, objektId: string): boolean {
  return !b.im_archiv && b.objekt_id === objektId && (b.uebernommen || b.gelesen);
}

/** Was das Vorjahr eines Hauses sagt. */
export type Vorjahr = {
  /** Das Jahr der neuesten Abrechnung, das ihres Zeitraumendes. */
  jahr: number;
  /**
   * Je Kostenart, die es fuehrt, die Betraege der Zeilen, die genau diese eine
   * Kostenart fuehren, verschieden und ueber null. Leer, wenn keine Zeile
   * einen solchen Betrag traegt (etwa nur eine Sammelzeile).
   */
  kostenarten: ReadonlyMap<string, readonly number[]>;
};

const DATUM = /^(\d{4})-\d{2}-\d{2}$/;
const jahrVon = (d: string | null | undefined): number | null => {
  const m = typeof d === 'string' ? DATUM.exec(d) : null;
  return m === null ? null : Number(m[1]);
};

/**
 * Das Vorjahr der Rechnungen eines Hauses (ADR 0525, Punkt 1): die neueste
 * zaehlende Abrechnung des Hauses, mit allen Blaettern ihres Jahres, gleich
 * fuer welches Jahr, auch fuer dasselbe wie die Rechnung oder ein spaeteres.
 * Ohne eine, und wenn sie keine Kostenart fuehrt, null.
 */
export function vorjahrDesHauses(blaetter: readonly Vorjahresblatt[], objektId: string | null): Vorjahr | null {
  if (objektId === null) return null;
  const zaehlend = blaetter.filter((b) => zaehltAlsVorjahr(b, objektId) && jahrVon(b.bis) !== null);
  if (zaehlend.length === 0) return null;
  const jahr = Math.max(...zaehlend.map((b) => jahrVon(b.bis) as number));
  const kostenarten = new Map<string, number[]>();
  for (const b of zaehlend.filter((x) => jahrVon(x.bis) === jahr)) {
    for (const z of b.zeilen) {
      for (const code of z.kostenart_codes) {
        const liste = kostenarten.get(code) ?? [];
        // Ein Betrag nur von einer Zeile mit genau dieser einen Kostenart (Punkt 3).
        if (z.kostenart_codes.length === 1 && z.gesamt_cent !== null && z.gesamt_cent > 0 && !liste.includes(z.gesamt_cent)) {
          liste.push(z.gesamt_cent);
        }
        kostenarten.set(code, liste);
      }
    }
  }
  return kostenarten.size === 0 ? null : { jahr, kostenarten };
}

/**
 * Ob der Rechnungsbetrag zum Vorjahresbetrag passt: hoechstens 25 %
 * Abweichung, bezogen auf den Vorjahresbetrag (ADR 0525, Punkt 3). Nur ganze
 * Cent, ohne Division: `4 · |R − V| ≤ V`. Beide ueber null.
 */
export function betragPasst(rechnungCent: number, vorjahrCent: number): boolean {
  if (!Number.isSafeInteger(rechnungCent) || !Number.isSafeInteger(vorjahrCent)) return false;
  if (rechnungCent <= 0 || vorjahrCent <= 0) return false;
  return 4 * Math.abs(rechnungCent - vorjahrCent) <= vorjahrCent;
}

/**
 * Die Kostenarten, die eine gelesene Zeile einer eigenen Abrechnung bei der
 * Uebernahme ohne Klick bekaeme: das eindeutig gedeutete Wort, an einer
 * Sammelzeile jede erkannte Kostenart (ADR 0286), nie ein mehrdeutiges.
 * Dieselbe Deutung wie `deute` in lib/server/eigene-abrechnung.ts; ein Test
 * haelt beide gleich.
 */
export function kostenartenDerAbrechnungszeile(text: string | null): string[] {
  const d = deuteKostenart(text);
  return d.code !== null ? [d.code] : sammelzeile(text);
}

/** Die Vorbehalte, bei denen die Kostenart selbst die Umlegbarkeit ist (ADR 0486); sie werden durch das Vorjahr nie klar. */
const NIE_KLAR_DURCH_VORJAHR: ReadonlySet<Vorbehaltskennung> = new Set([
  'kostenart_versicherung_ohne_art', 'kostenart_haftpflicht_ohne_art', 'kostenart_elektronikversicherung',
]);

/**
 * Die Kostenart jeder Zeile gegen das Vorjahr (ADR 0525, Punkte 2 bis 8).
 * Rein. Nach Blatt und gemerkter Kostenart, vor dem Bestand.
 *
 * - Nur an einer Zeile, die „pruefen“ traegt oder deren Kostenart aus
 *   Ueberschrift oder Betreff noch an ihrer Stelle gemessen wird
 *   (`kostenart_aus`). Eine schon klare bleibt, wie sie ist, ebenso eine
 *   gemerkte klare Wahl.
 * - Nicht an einem Rabatt, einer eingeklappten Zeile, einem Ersatzteil und an
 *   Verzugskosten.
 * - Klar nur, wenn das Vorjahr die Kostenart fuehrt, die Rechnung nur diese
 *   eine traegt und der Rechnungsbetrag zu jedem Betrag des Vorjahres passt.
 * - Eine leere Kostenart bleibt leer.
 */
export function mitVorjahr(
  v: Belegvorbelegung,
  g: Pick<GepruefterBeleg, 'dokumentart' | 'positionen'>,
  vorjahr: Vorjahr | null,
  rechnungsbetragCent: number | null,
): Belegvorbelegung {
  if (vorjahr === null) return v;
  const positionen = [...v.entwurf.positionen];
  const zeilen = [...v.zeilen];
  const codes = positionen.map((p) => p.kostenart_code);
  const eineKostenart = codes.length > 0 && codes.every((c) => c !== null && c === codes[0]);
  const ersatzteil = satzZu('ersatzteil_nicht_umlegbar', {});
  let geaendert = false;

  positionen.forEach((p, i) => {
    const z = zeilen[i];
    if (z === undefined || z.nachlass !== undefined || z.eingeklappt === true || istVerzug(z.wortlaut)) return;
    if (z.kostenart_gemerkt?.klar === true) return;
    if (p.kostenart_code === 'instandhaltung' && z.warum === ersatzteil) return;
    const pruefen = z.warum !== null || z.kandidaten.length > 0;
    const wirdGemessen = !pruefen && z.kostenart_aus !== undefined;
    if (!pruefen && !wirdGemessen) return;

    const feld = (klar: boolean, satz: string, betrag: number | null = null): VorbelegteZeile['kostenart_vorjahr'] => ({
      jahr: vorjahr.jahr, klar, betrag_cent: betrag, satz,
    });

    // Mehrere Kandidaten: genau einer im Vorjahr wird Vorschlag, nie klar (Punkt 5).
    if (z.kandidaten.length > 0) {
      const imVorjahr = z.kandidaten.filter((c) => vorjahr.kostenarten.has(c));
      if (imVorjahr.length === 1) {
        const satz = satzZu('kostenart_einzige_im_vorjahr', {
          kostenart: kostenartImKatalog(imVorjahr[0])?.bezeichnung ?? imVorjahr[0],
        });
        positionen[i] = { ...p, kostenart_code: imVorjahr[0] };
        zeilen[i] = { ...z, warum: satz, kostenart_vorjahr: feld(false, satz) };
        geaendert = true;
      }
      return;
    }

    const code = p.kostenart_code;
    if (code === null) return;
    const betraege = vorjahr.kostenarten.get(code);
    // Fehlt sie im Vorjahr: nichts aendert sich, kein Satz (Punkt 6).
    if (betraege === undefined) return;
    const vorbehalt = vorbehaltDerKostenart(deuteKostenart(z.wortlaut), g.dokumentart);
    const nieKlar = vorbehalt !== null && NIE_KLAR_DURCH_VORJAHR.has(vorbehalt);
    const passt = eineKostenart && rechnungsbetragCent !== null && betraege.length > 0
      && betraege.every((b) => betragPasst(rechnungsbetragCent, b));
    const einBetrag = betraege.length === 1 ? betraege[0] : null;
    if (passt && !nieKlar) {
      zeilen[i] = { ...z, warum: null, kostenart_vorjahr: feld(true, satzZu('kostenart_klar_durch_vorjahr', {}), einBetrag) };
      geaendert = true;
      return;
    }
    // Ohne passenden Betrag bleibt „pruefen“ (Punkt 4); was an seiner Stelle
    // noch gemessen wird, bleibt unberuehrt: nichts wird unklar, was klar war.
    if (!pruefen) return;
    const satz = satzZu('kostenart_im_vorjahr', { betrag: einBetrag === null ? null : `${centZuEuro(einBetrag)} €` });
    // Bei einer Versicherung bleibt der Satz zur Umlegbarkeit stehen (Punkt 7).
    zeilen[i] = { ...z, ...(nieKlar ? {} : { warum: satz }), kostenart_vorjahr: feld(false, satz, einBetrag) };
    geaendert = true;
  });
  return geaendert ? { ...v, entwurf: { ...v.entwurf, positionen }, zeilen } : v;
}
