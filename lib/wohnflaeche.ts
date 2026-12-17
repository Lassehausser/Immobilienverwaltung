// Welche Flaeche eines Mietvertrags die Wohnflaeche ist, und ob eine eigene
// Abrechnung eine andere nennt. ADR 0342. Seit ADR 0356 auch, welche Flaeche
// eine eigene Abrechnung fuer eine Wohnung ohne Flaeche mitbringt, und ob sie
// still eingetragen werden darf.
//
// Rein, ohne Modell: gelesen wird am Text der Erkennung, verglichen in
// Hundertsteln eines Quadratmeters. Gerechnet wird nicht.

import { flaecheZuHundertstel } from './beleg/pruefung.ts';

/** Hundertstel als Text mit Komma, "5271" als "52,71". Ohne Rechnung. */
export function hundertstelAlsText(hundertstel: number): string {
  const s = String(Math.abs(Math.trunc(hundertstel))).padStart(3, '0');
  return `${s.slice(0, -2)},${s.slice(-2)}`;
}

/**
 * Zehntel Quadratmeter als ganze Zahl, die Genauigkeit, in der die Abrechnung
 * nach Flaeche verteilt. 70,5 m² werden zu 705. Nimmt den Wert der Spalte
 * `numeric`, als Zahl oder als Text; was keine Zahl ist, zaehlt als null.
 * Die eine Stelle dafuer: `ladeUndRechne` (lib/server/abrechnung.ts) und der
 * Abgleich mit der eigenen Abrechnung (ADR 0385, Folgen) runden hier.
 */
export function flaecheZehntel(wert: string | number | null): number {
  const n = wert === null ? 0 : typeof wert === 'number' ? wert : Number(wert);
  return Math.round((Number.isFinite(n) ? n : 0) * 10);
}

/** Hundertstel in Zehntel wie `flaecheZehntel`: ueber den Text der Spalte, ohne Division. */
function zehntelAusHundertstel(hundertstel: number): number {
  return flaecheZehntel(hundertstelAlsText(hundertstel).replace(',', '.'));
}

/**
 * Ob zwei Flaechen in der Rechnung dieselbe sind, also in Zehnteln gleich
 * (ADR 0385, Folgen vom 2026-10-16). 72,50 und 72,54 m² aendern keinen Betrag.
 */
export function gleichInDerRechnung(aHundertstel: number, bHundertstel: number): boolean {
  return zehntelAusHundertstel(aHundertstel) === zehntelAusHundertstel(bHundertstel);
}

/** Eine Flaeche vom Blatt, mit ihrer Bezeichnung. */
export type Blattflaeche = {
  hundertstel: number;
  /** `wohnflaeche`, `groesse` (Groesse der Wohnung), `andere` (beheizt, Keller ...) oder `unbekannt`. */
  art: 'wohnflaeche' | 'groesse' | 'andere' | 'unbekannt';
  zeile: string;
};

/** Eine Flaeche: Zahl mit Einheit, "52,71 m²", "104 qm". */
const FLAECHE = /(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:m²|m2|qm|Quadratmeter)(?![\p{L}\d])/giu;

const BEZEICHNUNG: readonly [Blattflaeche['art'], RegExp][] = [
  // Was sicher nicht die Wohnflaeche ist, zuerst: "beheizte Wohnflaeche" ist beheizt.
  ['andere', /beheizt|Heizfl|Nutzfl|Keller|Garage|Stellplatz|Balkon|Terrasse|Garten|Grundst|Gesamt|Hof/i],
  ['wohnflaeche', /Wohnfl(?:ä|ae)che/i],
  ['groesse', /Gr(?:ö|oe)(?:ß|ss)e\s+der\s+Wohnung|Wohnungsgr(?:ö|oe)(?:ß|ss)e|Wohnung\s+(?:ist|hat)\s+(?:ca\.?\s*)?\d/i],
];

/** Was neben „beheizt“ eine Flaeche sicher nicht zur Wohnflaeche macht. */
const ANDERE_ALS_BEHEIZT = /Heizfl|Nutzfl|Keller|Garage|Stellplatz|Balkon|Terrasse|Garten|Grundst|Gesamt|Hof/i;

/** Alle Flaechen auf den Seiten, je mit der Bezeichnung ihrer Zeile. */
export function flaechenDerSeiten(seitentexte: readonly string[]): Blattflaeche[] {
  const flaechen: Blattflaeche[] = [];
  for (const text of seitentexte) {
    for (const roh of text.split('\n')) {
      const zeile = roh.replace(/\*\*|__/g, '').trim();
      for (const m of zeile.matchAll(FLAECHE)) {
        const hundertstel = flaecheZuHundertstel(m[1]);
        if (hundertstel === null || hundertstel <= 0) continue;
        const art = BEZEICHNUNG.find(([, muster]) => muster.test(zeile))?.[0] ?? 'unbekannt';
        flaechen.push({ hundertstel, art, zeile: zeile.slice(0, 160) });
      }
    }
  }
  return flaechen;
}

/**
 * Die Wohnflaeche nach ADR 0342, Punkt 1 und 2. Rein.
 *
 * - `wert`: die als Wohnflaeche bezeichnete, sonst die als Groesse der Wohnung
 *   bezeichnete. Nie eine beheizte Flaeche, eine Nutzflaeche oder eine Flaeche
 *   von Keller, Garage, Balkon oder Grundstueck.
 * - `wert` auch, wenn der Vertrag genau eine Flaeche nennt und ihre Zeile
 *   „beheizt“ sagt, aber nichts anderes, das sie ausschliesst (Keller,
 *   Nutzflaeche ...): dann ist diese Zahl die Wohnflaeche (Lasse,
 *   2026-10-16, #938 und #1150; ADR 0342, Folgen). „Nie die beheizte“ gilt
 *   nur, wo es eine andere gibt.
 * - `unklar`: zwei oder mehr verschiedene Flaechen, und keine traegt eine
 *   Bezeichnung, die die Regel kennt. Dann ist die Wohnflaeche nicht klar.
 * - `keine`: nichts davon; dann bleibt es bei der Lesung.
 */
export function wohnflaecheNachRegel(
  seitentexte: readonly string[],
): { art: 'wert'; hundertstel: number; zeile: string } | { art: 'unklar'; flaechen: number[] } | { art: 'keine' } {
  const flaechen = flaechenDerSeiten(seitentexte);
  const benannt = flaechen.find((f) => f.art === 'wohnflaeche') ?? flaechen.find((f) => f.art === 'groesse');
  if (benannt) return { art: 'wert', hundertstel: benannt.hundertstel, zeile: benannt.zeile };
  // Genau eine Flaeche, als beheizt bezeichnet: es gibt keine andere, die die
  // Wohnflaeche sein koennte. Dieselbe Zahl zweimal ist eine Flaeche.
  if (new Set(flaechen.map((f) => f.hundertstel)).size === 1) {
    const beheizt = flaechen.find((f) => f.art === 'andere' && /beheizt/i.test(f.zeile) && !ANDERE_ALS_BEHEIZT.test(f.zeile));
    if (beheizt) return { art: 'wert', hundertstel: beheizt.hundertstel, zeile: beheizt.zeile };
  }
  const verschiedene = [...new Set(flaechen.filter((f) => f.art === 'unbekannt').map((f) => f.hundertstel))];
  return verschiedene.length >= 2 ? { art: 'unklar', flaechen: verschiedene } : { art: 'keine' };
}

/** Eine eigene Abrechnung einer Wohnung, so weit es fuer den Abgleich zaehlt. */
export type AbrechnungMitFlaeche = {
  beleg_id: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
  nutzung_von: string | null;
  nutzung_bis: string | null;
  /** Die Flaeche dieser Wohnung im Kopf des Blattes, in Hundertsteln. */
  flaeche_hundertstel: number | null;
};

/** Was eine eigene Abrechnung anders nennt als die Wohnung, mit Herkunft. */
export type Flaechenabweichung = {
  abrechnung_hundertstel: number;
  beleg_id: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
};

/**
 * Die gemerkte Antwort „behalten“ an einer Wohnung (ADR 0385, Punkt 3): die
 * Kombination, auf die geantwortet wurde. Gespeichert in
 * `einheit.wohnflaeche_behalten_*` (Migration 0133).
 */
export type BehalteneFlaeche = {
  /** Die eingetragene Flaeche, die behalten wurde, in Hundertsteln. */
  eingetragen_hundertstel: number;
  /** Die Flaeche, die die Abrechnung damals nannte, in Hundertsteln. */
  abrechnung_hundertstel: number;
  /** Der Beleg dieser Abrechnung. Nur Herkunft; ob die Antwort gilt, sagen die Zahlen. */
  beleg_id: string | null;
};

/**
 * Ob die juengste eigene Abrechnung einer Wohnung, die ihr Mieter den ganzen
 * Zeitraum genutzt hat, eine andere Flaeche nennt als die Wohnung. ADR 0342,
 * Punkt 3. Rein.
 *
 * Bei unterjaehriger Nutzung wird nicht verglichen: die Flaeche kann dort
 * anteilig stehen (ADR 0103). Ohne Wohnflaeche an der Wohnung auch nicht: die
 * fehlende fragt die Abrechnung (ADR 0318). Ueberschrieben wird nichts.
 *
 * Gemeldet wird nur, was sich in Zehnteln unterscheidet, der Genauigkeit der
 * Rechnung (`gleichInDerRechnung`, ADR 0385, Folgen vom 2026-10-16).
 *
 * **Hat der Vermieter seine Flaeche behalten (`behalten`), wird geschwiegen,
 * solange beide Zahlen dieselben sind wie bei der Antwort** (ADR 0385,
 * Punkt 3): die eingetragene und die der juengsten Abrechnung. Aendert sich
 * die eingetragene, oder nennt eine neuere Abrechnung eine andere Flaeche,
 * kommt die Abweichung wieder. Eine neuere Abrechnung mit derselben Flaeche
 * aendert keine der beiden Zahlen.
 */
export function flaechenabweichung(
  wohnflaecheHundertstel: number | null,
  abrechnungen: readonly AbrechnungMitFlaeche[],
  behalten: BehalteneFlaeche | null = null,
): Flaechenabweichung | null {
  if (wohnflaecheHundertstel === null || wohnflaecheHundertstel <= 0) return null;
  const juengste = juengsteGanzjaehrige(abrechnungen);
  // Verglichen in der Genauigkeit der Rechnung: eine Abweichung, die in
  // Zehnteln verschwindet, aendert keinen Betrag (ADR 0385, Folgen).
  if (!juengste || gleichInDerRechnung(juengste.flaeche_hundertstel as number, wohnflaecheHundertstel)) return null;
  // Die gemerkte Antwort dagegen genau: sie gilt der Zahl, die dastand.
  if (behalten !== null
    && behalten.eingetragen_hundertstel === wohnflaecheHundertstel
    && behalten.abrechnung_hundertstel === juengste.flaeche_hundertstel) return null;
  return {
    abrechnung_hundertstel: juengste.flaeche_hundertstel as number,
    beleg_id: juengste.beleg_id,
    zeitraum_von: juengste.zeitraum_von,
    zeitraum_bis: juengste.zeitraum_bis,
  };
}

/** Eine Wohnung des Hauses, so viel der Abgleich in der Abrechnung braucht. */
export type WohnungFuerAbgleich = {
  id: string;
  bezeichnung: string;
  flaeche_hundertstel: number | null;
  herkunft: 'hand' | 'vertrag' | 'abrechnung' | null;
  /** Bei der Herkunft `abrechnung`: deren Beleg. */
  aus_beleg_id: string | null;
  behalten: BehalteneFlaeche | null;
};

/**
 * Eine Wohnung, deren Flaeche von der juengsten ganzjaehrigen eigenen
 * Abrechnung abweicht, mit beiden Zahlen und ihrer Herkunft (ADR 0385,
 * Punkt 1). Ein Eintrag im Hinweis `wohnflaeche_weicht_ab`.
 */
export type Flaechenabweichungseinheit = Flaechenabweichung & {
  einheit_id: string;
  bezeichnung: string;
  /** Die eingetragene Flaeche, mit der gerechnet wird, in Hundertsteln. */
  eingetragen_hundertstel: number;
  /** Woher die eingetragene stammt; null: unbekannt, aus der Zeit davor. */
  wohnflaeche_herkunft: 'hand' | 'vertrag' | 'abrechnung' | null;
  /** Bei der Herkunft `abrechnung`: aus welcher, sonst null. */
  wohnflaeche_aus_beleg_id: string | null;
};

/**
 * Die Abweichungen aller genannten Wohnungen eines Hauses, je Wohnung nach
 * `flaechenabweichung`, in der Reihenfolge von `wohnungen`. Rein.
 *
 * `abrechnungen` sind die eigenen Abrechnungen des Hauses mit ihrer Wohnung
 * (eingetragen oder nach ADR 0356, Punkt 1 gefunden); eine ohne Wohnung
 * zaehlt fuer keine.
 */
export function flaechenabweichungenDesHauses(
  wohnungen: readonly WohnungFuerAbgleich[],
  abrechnungen: readonly (AbrechnungMitFlaeche & { einheit_id: string | null })[],
): Flaechenabweichungseinheit[] {
  const raus: Flaechenabweichungseinheit[] = [];
  for (const w of wohnungen) {
    const a = flaechenabweichung(w.flaeche_hundertstel, abrechnungen.filter((x) => x.einheit_id === w.id), w.behalten);
    if (a === null) continue;
    raus.push({
      einheit_id: w.id,
      bezeichnung: w.bezeichnung,
      eingetragen_hundertstel: w.flaeche_hundertstel as number,
      wohnflaeche_herkunft: w.herkunft,
      wohnflaeche_aus_beleg_id: w.herkunft === 'abrechnung' ? w.aus_beleg_id : null,
      ...a,
    });
  }
  return raus;
}

/**
 * Ob der Mieter die Wohnung den ganzen Abrechnungszeitraum genutzt hat. Ohne
 * eigenen Nutzungszeitraum auf dem Blatt gilt der Abrechnungszeitraum.
 */
export function ganzjaehrig(a: Pick<AbrechnungMitFlaeche, 'zeitraum_von' | 'zeitraum_bis' | 'nutzung_von' | 'nutzung_bis'>): boolean {
  return (a.nutzung_von === null || a.nutzung_von <= a.zeitraum_von)
    && (a.nutzung_bis === null || a.nutzung_bis >= a.zeitraum_bis);
}

/**
 * Die juengste ganzjaehrige Abrechnung mit einer Flaeche, oder keine. Ist die
 * juengste nicht ganzjaehrig, gilt die naechstaeltere, die es ist (ADR 0356,
 * Punkt 2): bei kurzer Nutzung kann die Flaeche anteilig stehen (ADR 0103).
 */
function juengsteGanzjaehrige<T extends AbrechnungMitFlaeche>(abrechnungen: readonly T[]): T | undefined {
  return abrechnungen
    .filter((a) => a.flaeche_hundertstel !== null && a.flaeche_hundertstel > 0 && ganzjaehrig(a))
    .sort((a, b) => (a.zeitraum_bis < b.zeitraum_bis ? 1 : a.zeitraum_bis > b.zeitraum_bis ? -1 : 0))[0];
}

// --- Die Flaeche aus der eigenen Abrechnung, ADR 0356, Punkt 2 ---------------

/** Eine Flaeche mit Einheit als Text ("181,00 m²"), in Hundertsteln, oder null. Ohne m² keine Flaeche. */
function flaecheImText(text: string | null | undefined): number | null {
  const treffer = [...(text ?? '').matchAll(new RegExp(FLAECHE.source, FLAECHE.flags))];
  if (treffer.length !== 1) return null;
  return flaecheZuHundertstel(treffer[0][1]);
}

/** Eine Kostenzeile der eigenen Abrechnung, so weit sie die Flaeche bestaetigt. */
export type Flaechenzeile = { bezugsgroesse_text: string | null; bezugsgroesse_gesamt_text: string | null };

/**
 * Ob die Flaeche einer eigenen Abrechnung klar gelesen ist. Rein.
 *
 * Die Flaeche der Wohnung hat im Fragebogen keine eigene Fundstelle; gemessen
 * wird die Gesamtflaeche daneben (`gesamtflaeche` in der Verankerung). Klar
 * heisst deshalb hier (Festlegung vom 2026-10-14, zu ADR 0356):
 *
 * - die Gesamtflaeche ist klar gelesen (`zustandAusMessung`, wie jedes Feld),
 * - mindestens eine Kostenzeile desselben Blattes nennt nach Flaeche genau
 *   diese Flaeche der Wohnung gegen genau diese Gesamtflaeche, beide in m²,
 * - und keine Kostenzeile nennt gegen dieselbe Gesamtflaeche eine andere.
 *
 * Damit steht die Zahl an zwei Stellen des Blattes, die getrennt gelesen sind.
 */
export function flaecheKlarGelesen(a: {
  flaeche_hundertstel: number | null;
  gesamtflaeche_hundertstel: number | null;
  gesamtflaeche_klar: boolean;
  zeilen: readonly Flaechenzeile[];
}): boolean {
  if (a.flaeche_hundertstel === null || a.flaeche_hundertstel <= 0) return false;
  if (a.gesamtflaeche_hundertstel === null || !a.gesamtflaeche_klar) return false;
  const gegenGesamt = a.zeilen
    .map((z) => ({ einheit: flaecheImText(z.bezugsgroesse_text), gesamt: flaecheImText(z.bezugsgroesse_gesamt_text) }))
    .filter((z) => z.einheit !== null && z.gesamt === a.gesamtflaeche_hundertstel);
  return gegenGesamt.length > 0 && gegenGesamt.every((z) => z.einheit === a.flaeche_hundertstel);
}

/** Eine eigene Abrechnung des Hauses, so weit sie eine Flaeche mitbringt. */
export type AbrechnungFuerFlaeche = AbrechnungMitFlaeche & {
  /** Die Wohnung: eingetragen, oder nach ADR 0356, Punkt 1 gefunden. Null: keine eindeutige. */
  einheit_id: string | null;
  /** Woran die Wohnung feststeht. */
  wohnung: 'eingetragen' | 'name' | 'bezeichnung' | 'geschosszahl' | null;
  gesamtflaeche_hundertstel: number | null;
  /** Nach `flaecheKlarGelesen`. */
  flaeche_klar: boolean;
};

/** Warum eine Flaeche nicht still eingetragen wird. */
export type Flaechenbedenken = 'nicht_klar' | 'keine_gesamtflaeche' | 'summe_offen' | 'summe_weicht_ab' | 'bewusst_leer';

/** Die Flaeche, die eine eigene Abrechnung einer Wohnung ohne Flaeche mitbringt. ADR 0356, Punkt 2. */
export type Flaechenvorschlag = {
  einheit_id: string;
  hundertstel: number;
  /** Die eigene Abrechnung, aus der sie stammt. */
  beleg_id: string | null;
  zeitraum_von: string;
  zeitraum_bis: string;
  /** Woran die Wohnung der Abrechnung feststeht. */
  wohnung: NonNullable<AbrechnungFuerFlaeche['wohnung']>;
  /** Wahr: wird ohne Rueckfrage eingetragen. Falsch: ein Vorschlag mit „prüfen“. */
  still: boolean;
  /** Leer, wenn still; sonst jeder Grund, der dagegen spricht. */
  bedenken: Flaechenbedenken[];
  /** Die Summe der Flaechen aller Wohnungen des Hauses mit diesem Vorschlag, wenn jede eine hat. */
  summe_hundertstel: number | null;
  gesamtflaeche_hundertstel: number | null;
};

/**
 * Was die eigenen Abrechnungen eines Hauses den Wohnungen ohne Flaeche
 * mitbringen. ADR 0356, Punkt 2. Rein.
 *
 * Je Wohnung ohne Flaeche die Flaeche aus ihrer juengsten ganzjaehrigen
 * Abrechnung. Still wird sie eingetragen, wenn sie klar gelesen ist und die
 * Flaechen aller Wohnungen des Hauses, vorhandene und mitgebrachte, die
 * Gesamtflaeche desselben Blattes ergeben. Verglichen wird in Hundertsteln,
 * also ganzen Zahlen. Die Wohnung ist eindeutig, sonst gaebe es den Vorschlag
 * nicht. Eine Wohnung mit Flaeche bekommt keinen: eine vorhandene wird nie
 * ueberschrieben (dafuer `flaechenabweichung`).
 *
 * `wohnungen` sind die Wohnungen des Hauses ohne die Garagen (ADR 0346).
 *
 * Hat der Vermieter die Flaeche einer Wohnung von Hand geleert
 * (`bewusst_leer`), wird sie nie still eingetragen, nur vorgeschlagen.
 */
export function flaechenvorschlaege(
  wohnungen: readonly { id: string; flaeche_hundertstel: number | null; bewusst_leer?: boolean }[],
  abrechnungen: readonly AbrechnungFuerFlaeche[],
): Flaechenvorschlag[] {
  const ohne = (w: { flaeche_hundertstel: number | null }) => w.flaeche_hundertstel === null || w.flaeche_hundertstel <= 0;
  const quelle = new Map<string, AbrechnungFuerFlaeche>();
  for (const w of wohnungen.filter(ohne)) {
    const a = juengsteGanzjaehrige(abrechnungen.filter((x) => x.einheit_id === w.id && x.wohnung !== null));
    if (a) quelle.set(w.id, a);
  }
  const jeWohnung = wohnungen.map((w) => (ohne(w) ? quelle.get(w.id)?.flaeche_hundertstel ?? null : w.flaeche_hundertstel));
  const bekannt = jeWohnung.filter((f): f is number => f !== null);
  const summe = bekannt.length === jeWohnung.length ? bekannt.reduce((s, f) => s + f, 0) : null;

  return [...quelle.entries()].map(([einheitId, a]) => {
    const bedenken: Flaechenbedenken[] = [];
    if (wohnungen.find((w) => w.id === einheitId)?.bewusst_leer === true) bedenken.push('bewusst_leer');
    if (!a.flaeche_klar) bedenken.push('nicht_klar');
    if (a.gesamtflaeche_hundertstel === null) bedenken.push('keine_gesamtflaeche');
    else if (summe === null) bedenken.push('summe_offen');
    else if (summe !== a.gesamtflaeche_hundertstel) bedenken.push('summe_weicht_ab');
    return {
      einheit_id: einheitId,
      hundertstel: a.flaeche_hundertstel as number,
      beleg_id: a.beleg_id,
      zeitraum_von: a.zeitraum_von,
      zeitraum_bis: a.zeitraum_bis,
      wohnung: a.wohnung!,
      still: bedenken.length === 0,
      bedenken,
      summe_hundertstel: summe,
      gesamtflaeche_hundertstel: a.gesamtflaeche_hundertstel,
    };
  });
}
