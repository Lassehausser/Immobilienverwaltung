// Aus dem gelesenen Verteilerschluessel einer Abrechnung wird ein Vorschlag
// fuer den Verbrauchsanteil eines Objekts -- und ausdruecklich kein Eintrag.
//
// Warum es diese Datei gibt. Das Objekt fragt, wie viel der Heiz- und
// Warmwasserkosten nach Verbrauch verteilt wird. Die Antwort steht auf der
// Messdienstabrechnung ("davon 50 % Grundkosten") und oft auf der eigenen
// Abrechnung. Gelesen wurde sie dort seit langem, angekommen ist sie nie
// (Issue #354). Hier wird aus dem Gelesenen eine Zahl je Art.
//
// **Vorschlag und nicht Eintrag**, wie die Heizungsart nebenan (ADR 0149):
// der Vermieter bestaetigt, und die Zahl kommt dann vom Server.
//
// Der Verbrauchsanteil ist der Rest zum Grundanteil: 30 % Grundkosten heissen
// 70 % nach Verbrauch. In Hundertstel Prozent wie `grundanteil_hundertstel`:
// 7000 sind 70 %.
//
// Reine Funktion: kein Netz, keine Datenbank, keine Uhr. → ADR 0241

import { vergleichsform } from './beleg/zuordnung.ts';
import { euroZuCent } from './geld-text.ts';

/** Fuer welche Kosten ein Verbrauchsanteil gilt. */
export type Verbrauchsart = 'heizung' | 'warmwasser';

/** Ein gelesener Anteil mit dem Wortlaut, aus dem er stammt. */
export type GelesenerAnteil = {
  /** 7000 sind 70 % nach Verbrauch. */
  verbrauchHundertstel: number;
  /** Der Wortlaut vom Blatt, Kostenart und Schluessel. Er steht im Vorschlag. */
  wortlaut: string;
  /** Ob der Wert zwischen 50 und 70 % liegt. Ausserhalb wird er nicht vorgeschlagen (ADR 0241, Punkt 6). */
  inSpanne: boolean;
};

export type Verbrauchsanteile = Record<Verbrauchsart, GelesenerAnteil | null>;

/** Die Spanne, in Hundertstel Prozent. Dieselbe wie in `lib/umlagepruefung.ts` und an der Datenbank. */
export const VERBRAUCHSANTEIL_SPANNE = { mindestens: 5_000, hoechstens: 7_000 } as const;

/**
 * Welche Kosten eine Zeile meint, an ihrem Wortlaut. Null: weder noch.
 *
 * Warmwasser vor Heizung: "Heizung und Warmwasser" ist eine verbundene Anlage
 * und gilt fuer beide, "Warmwasser" allein nur fuer das eine. "Heizungswartung"
 * oder "Wartung Heizung" ist keine Heizkostenzeile mit Schluessel, sondern
 * eine Wartung; sie faellt heraus.
 */
export function verbrauchsartenAusText(text: string | null | undefined): Verbrauchsart[] {
  const t = vergleichsform(text ?? '');
  if (t === '' || /wartung|schornstein|kaminkehrer|rauchwarn/.test(t)) return [];
  const warm = /warmwasser|warmes wasser|wassererwaermung/.test(t);
  const heiz = /heiz|waerme/.test(t.replace(/wassererwaermung/g, ''));
  if (warm && heiz) return ['heizung', 'warmwasser'];
  if (warm) return ['warmwasser'];
  if (heiz) return ['heizung'];
  return [];
}

/**
 * Der Grundanteil einer Zeile in Hundertstel Prozent, oder null.
 *
 * Zuerst das eigene Feld `grundanteil_prozent`. Fehlt es, der Schluesseltext:
 * "50 % Grundkosten" nennt den Grundanteil, "70 % nach Verbrauch" den Rest.
 * Gerechnet wird nicht, nur abgelesen und vom Ganzen abgezogen.
 */
export function grundanteilAus(grundanteilProzent: string | null | undefined, schluesselText: string | null | undefined): number | null {
  if (grundanteilProzent != null && grundanteilProzent.trim() !== '') {
    const h = euroZuCent(grundanteilProzent.replace('%', '').trim());
    if (h !== null && h >= 0 && h <= 10_000) return h;
  }
  const text = (schluesselText ?? '').toLowerCase();
  const grund = /(\d{1,3}(?:[.,]\d{1,2})?)\s*%\s*(?:der\s+)?(?:grundkosten|grundanteil|festkosten|fixkosten|nach\s+(?:wohn|nutz)?fl)/.exec(text);
  if (grund) {
    const h = euroZuCent(grund[1]);
    if (h !== null && h <= 10_000) return h;
  }
  const verbrauch = /(\d{1,3}(?:[.,]\d{1,2})?)\s*%\s*(?:der\s+)?(?:verbrauchskosten|nach\s+verbrauch|verbrauch)/.exec(text);
  if (verbrauch) {
    const h = euroZuCent(verbrauch[1]);
    if (h !== null && h <= 10_000) return 10_000 - h;
  }
  return null;
}

/** Ein Grundanteil als gelesener Verbrauchsanteil. */
export function anteilAusGrund(grundHundertstel: number, wortlaut: string): GelesenerAnteil {
  const verbrauchHundertstel = 10_000 - grundHundertstel;
  return {
    verbrauchHundertstel,
    wortlaut,
    inSpanne: verbrauchHundertstel >= VERBRAUCHSANTEIL_SPANNE.mindestens
      && verbrauchHundertstel <= VERBRAUCHSANTEIL_SPANNE.hoechstens,
  };
}

/**
 * Die Verbrauchsanteile aus dem Verteilerschluessel eines Messdienstpakets.
 *
 * Je Art gilt die erste Zeile mit einem lesbaren Grundanteil. Steht dieselbe
 * Art mit zwei verschiedenen Anteilen da, wird keiner genommen: das Blatt
 * laesst es offen, und offen ist keine Vorlage fuer einen Vorschlag.
 */
export function verbrauchsanteileAusSchluessel(
  zeilen: readonly { kostenart_text?: string | null; schluessel_text?: string | null; grundanteil_prozent?: string | null }[] | null | undefined,
): Verbrauchsanteile {
  const gefunden: Record<Verbrauchsart, GelesenerAnteil[]> = { heizung: [], warmwasser: [] };
  for (const z of zeilen ?? []) {
    const arten = verbrauchsartenAusText(z.kostenart_text);
    if (arten.length === 0) continue;
    const grund = grundanteilAus(z.grundanteil_prozent, z.schluessel_text);
    if (grund === null) continue;
    const wortlaut = [z.kostenart_text, z.schluessel_text].filter((t) => t && t.trim() !== '').join(': ');
    for (const art of arten) gefunden[art].push(anteilAusGrund(grund, wortlaut));
  }
  const eindeutig = (liste: GelesenerAnteil[]): GelesenerAnteil | null => {
    if (liste.length === 0) return null;
    return liste.every((a) => a.verbrauchHundertstel === liste[0].verbrauchHundertstel) ? liste[0] : null;
  };
  return { heizung: eindeutig(gefunden.heizung), warmwasser: eindeutig(gefunden.warmwasser) };
}

/** Eine Zeile der Aufteilung nach Grund- und Verbrauchskosten, in Hundertstel Prozent. */
export type Aufteilungszeile = {
  art: Verbrauchsart;
  grund_hundertstel: number;
  verbrauch_hundertstel: number;
  wortlaut: string;
};

/**
 * Die Aufteilung einer Messdienstabrechnung nach Grund- und Verbrauchskosten,
 * aus ihrer abgelegten Lesung. Issue #586.
 *
 * Zuerst die gepruefte Form (`vorschlag.verbrauchsanteile`, seit ADR 0241);
 * fehlt sie, weil die Lesung aelter ist, der Verteilerschluessel der
 * Rohfassung (`gelesen`), nach derselben Regel. Jede andere Lesung ergibt die
 * leere Liste.
 *
 * Eine Angabe vom Blatt und keine Zahl, mit der gerechnet wird: die Spanne
 * aus ADR 0241, Punkt 6, gilt fuer den Vorschlag am Objekt und hier nicht.
 */
export function aufteilungAusLesung(
  vorschlag: unknown,
  gelesen: unknown,
): Aufteilungszeile[] {
  const v = vorschlag as { form?: unknown; verbrauchsanteile?: Partial<Verbrauchsanteile> } | null;
  if (v?.form !== 'messdienstabrechnung') return [];
  const anteile: Partial<Verbrauchsanteile> = v.verbrauchsanteile
    ?? verbrauchsanteileAusSchluessel(
      ((gelesen as { verteilerschluessel?: unknown } | null)?.verteilerschluessel ?? null) as
        Parameters<typeof verbrauchsanteileAusSchluessel>[0],
    );
  const zeilen: Aufteilungszeile[] = [];
  for (const art of ['heizung', 'warmwasser'] as const) {
    const a = anteile[art];
    if (!a || !Number.isSafeInteger(a.verbrauchHundertstel)) continue;
    zeilen.push({
      art,
      grund_hundertstel: 10_000 - a.verbrauchHundertstel,
      verbrauch_hundertstel: a.verbrauchHundertstel,
      wortlaut: a.wortlaut,
    });
  }
  return zeilen;
}
