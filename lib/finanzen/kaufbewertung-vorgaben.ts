// Die Eingaben einer Kaufbewertung und ihre Vorbelegung. ADR 0349.
//
// Getrennt von der Rechnung in kaufbewertung.ts, weil die Oberflaeche beides
// braucht, was hier steht -- die Form der Eingabe und die Werte, mit denen
// ein neues Formular beginnt --, aber nichts von dem, was dort gerechnet wird.
// Diese Datei importiert nichts und rechnet nichts.
//
// AGENTS.md Regel 1: Betraege in Cent, Saetze in Hundertstel Prozent (3,5 %
// als 350), Flaechen in Zehntel Quadratmetern (72,5 m² als 725).

export const BUNDESLAENDER = [
  { code: 'BW', name: 'Baden-Württemberg' },
  { code: 'BY', name: 'Bayern' },
  { code: 'BE', name: 'Berlin' },
  { code: 'BB', name: 'Brandenburg' },
  { code: 'HB', name: 'Bremen' },
  { code: 'HH', name: 'Hamburg' },
  { code: 'HE', name: 'Hessen' },
  { code: 'MV', name: 'Mecklenburg-Vorpommern' },
  { code: 'NI', name: 'Niedersachsen' },
  { code: 'NW', name: 'Nordrhein-Westfalen' },
  { code: 'RP', name: 'Rheinland-Pfalz' },
  { code: 'SL', name: 'Saarland' },
  { code: 'SN', name: 'Sachsen' },
  { code: 'ST', name: 'Sachsen-Anhalt' },
  { code: 'SH', name: 'Schleswig-Holstein' },
  { code: 'TH', name: 'Thüringen' },
] as const;

export type Bundesland = (typeof BUNDESLAENDER)[number]['code'];

/**
 * Grunderwerbsteuer je Land in Hundertstel Prozent, als **Vorbelegung**.
 *
 * Rechtlich ungeprueft (ADR 0349, `geprueft: nein`). Abgeglichen am
 * 2026-10-13 mit zwei Vergleichstabellen im Netz, nicht mit den Gesetzen der
 * Laender. Bremen steht dort seit dem 2025-07-01 auf 5,5 %, Thueringen seit
 * 2024 auf 5 %. Aendert ein Land seinen Satz, merkt es hier niemand von
 * selbst; der Vermieter kann den Satz im Formular immer ueberschreiben.
 */
export const GRUNDERWERBSTEUER_HUNDERTSTEL: Record<Bundesland, number> = {
  BW: 500, BY: 350, BE: 600, BB: 650, HB: 550, HH: 550, HE: 600, MV: 600,
  NI: 500, NW: 650, RP: 500, SL: 650, SN: 550, ST: 500, SH: 650, TH: 500,
};

/** Was je Nutzungsart gilt: Anzahl, Miete und die Kosten, die der Vermieter selbst traegt. */
export type Nutzungsartangaben = {
  /** Anzahl der Einheiten, Zimmer oder Stellplaetze. */
  anzahl: number;
  /** Zehntel m². Nur bei Wohnflaeche und sonstigen Flaechen; sonst 0. */
  flaecheZehntel: number;
  /**
   * Kaltmiete je Monat in Cent: bei Flaechen je m², bei WG-Zimmern je Zimmer,
   * bei Stellplaetzen je Stellplatz.
   */
  mieteCent: number;
  /** Verwaltung je Einheit und Monat. */
  verwaltungCent: number;
  /** Instandhaltung (Reparaturen) je Einheit und Monat. */
  instandhaltungCent: number;
  /** Ruecklage je Monat: bei Flaechen je m², sonst je Stueck. */
  ruecklageCent: number;
  /** Mietausfallwagnis in Hundertstel Prozent der Kaltmiete dieser Nutzungsart. */
  mietausfallHundertstel: number;
};

/** Was gekauft wird: eine Eigentumswohnung in einer Gemeinschaft oder ein ganzes Objekt. */
export type Objektart = 'wohnung' | 'objekt';

export type Kaufbewertungseingabe = {
  /** Der Tag des Kaufs. Gerechnet wird ab dem Monat danach. */
  kaufdatum: string;
  bundesland: Bundesland | null;
  objektart: Objektart;
  /** Jahr der Fertigstellung. Freiwillig; schlaegt den Satz der Gebaeudeabschreibung vor. */
  baujahr: number | null;

  /**
   * Nur bei einer Eigentumswohnung, je Monat aus dem Wirtschaftsplan: das
   * ganze Hausgeld, der Teil davon, der auf den Mieter umgelegt wird, und der
   * Teil, der in die Ruecklage geht. Bei einem ganzen Objekt 0.
   */
  hausgeldCent: number;
  hausgeldUmlagefaehigCent: number;
  hausgeldRuecklageCent: number;

  wohnungen: Nutzungsartangaben;
  wgZimmer: Nutzungsartangaben;
  sonstigeFlaechen: Nutzungsartangaben;
  stellplaetze: Nutzungsartangaben;

  /** Kaufpreis gesamt, mit Stellplaetzen. */
  kaufpreisCent: number;
  /** Davon je Stellplatz. Nur fuer den Kaufpreis je m². */
  kaufpreisStellplatzCent: number;
  maklerHundertstel: number;
  notarHundertstel: number;
  grundbuchHundertstel: number;
  grunderwerbsteuerHundertstel: number;
  /** Renovierung und sonstige Kosten beim Kauf, als Betrag. */
  renovierungCent: number;

  /** Im Kaufpreis enthalten, aber schneller abzuschreiben. */
  kuecheCent: number;
  sanitaerCent: number;
  sonstigeAusstattungCent: number;

  kontofuehrungMonatCent: number;

  kostensteigerungHundertstel: number;
  mietsteigerungHundertstel: number;
  wertsteigerungHundertstel: number;

  eigenkapitalCent: number;
  foerderungCent: number;
  zinsHundertstel: number;
  tilgungHundertstel: number;
  /**
   * Wie viele Jahre der Sollzins fest ist, ab dem ersten vollen Jahr. 0: bis
   * zum Ende der Vorschau. Danach gilt `anschlusszinsHundertstel`.
   */
  zinsbindungJahre: number;
  /** Der angenommene Sollzins nach der Zinsbindung. */
  anschlusszinsHundertstel: number;

  gebaeudeanteilHundertstel: number;
  afaGebaeudeHundertstel: number;
  afaAusstattungHundertstel: number;
  grenzsteuersatzHundertstel: number;

  /**
   * Nach wie vielen vollen Jahren verkauft wird, zum Jahresende. 0: kein
   * Verkauf, dann gibt es auch keine Gesamtrendite.
   */
  haltedauerJahre: number;
  /** Kosten beim Verkauf in Hundertstel Prozent vom Verkaufspreis, etwa der Makler. */
  verkaufskostenHundertstel: number;
};

function art(teil: Partial<Nutzungsartangaben>): Nutzungsartangaben {
  return {
    anzahl: 0, flaecheZehntel: 0, mieteCent: 0, verwaltungCent: 0,
    instandhaltungCent: 0, ruecklageCent: 0, mietausfallHundertstel: 0,
    ...teil,
  };
}

/**
 * Die Werte, mit denen gerechnet wird, wo eine Angabe fehlt (`ergaenzt`),
 * und womit ein neues Formular beginnt. Zins, Tilgung, Zinsbindung,
 * Anschlusszins und Grenzsteuersatz laesst das Formular trotzdem leer und
 * verlangt sie (components/kaufbewertung-formular.tsx, `PERSOENLICH`). Die Saetze sind die der Vorlage, aus der
 * die Bewertung stammt (ADR 0349): Notar 1 %, Grundbuch 0,5 %, Zins 3,5 %,
 * Tilgung 2 %, zehn Jahre Zinsbindung und danach ein Prozentpunkt mehr (nicht
 * aus der Vorlage, siehe ADR 0349, Folgen), Gebaeudeanteil 75 %, Abschreibung 2 % und 10 %, Grenzsteuersatz
 * 42 %, Kosten +2 %, Miete +1,5 %, Wert +2 % im Jahr, Mietausfall 3 %.
 * Betraege und Flaechen sind leer: die kennt nur der Vermieter. Auch die
 * Kontofuehrung, obwohl die Vorlage 8 Euro im Monat traegt -- sie haengt an der
 * Bank, und ein vorbelegter Betrag rechnete still mit (Nico,
 * 2026-10-13).
 */
export function vorgabeKaufbewertung(kaufdatum: string): Kaufbewertungseingabe {
  return {
    kaufdatum,
    bundesland: null,
    objektart: 'objekt',
    baujahr: null,
    hausgeldCent: 0,
    hausgeldUmlagefaehigCent: 0,
    hausgeldRuecklageCent: 0,
    wohnungen: art({ mietausfallHundertstel: 300 }),
    wgZimmer: art({ mietausfallHundertstel: 300 }),
    sonstigeFlaechen: art({ mietausfallHundertstel: 300 }),
    stellplaetze: art({ mietausfallHundertstel: 300 }),
    kaufpreisCent: 0,
    kaufpreisStellplatzCent: 0,
    maklerHundertstel: 0,
    notarHundertstel: 100,
    grundbuchHundertstel: 50,
    grunderwerbsteuerHundertstel: 500,
    renovierungCent: 0,
    kuecheCent: 0,
    sanitaerCent: 0,
    sonstigeAusstattungCent: 0,
    kontofuehrungMonatCent: 0,
    kostensteigerungHundertstel: 200,
    mietsteigerungHundertstel: 150,
    wertsteigerungHundertstel: 200,
    eigenkapitalCent: 0,
    foerderungCent: 0,
    zinsHundertstel: 350,
    tilgungHundertstel: 200,
    zinsbindungJahre: 10,
    anschlusszinsHundertstel: 450,
    gebaeudeanteilHundertstel: 7500,
    afaGebaeudeHundertstel: 200,
    afaAusstattungHundertstel: 1000,
    grenzsteuersatzHundertstel: 4200,
    haltedauerJahre: 10,
    verkaufskostenHundertstel: 357,
  };
}

/** Wie viele Jahre die Vorschau reicht. Wie die Vorlage. */
export const VORSCHAU_JAHRE = 50;

/**
 * Eine gespeicherte Eingabe, aufgefuellt mit der Vorbelegung fuer jede Angabe,
 * die sie nicht traegt.
 *
 * Kommt spaeter eine Angabe dazu, fehlt sie in jeder Bewertung, die vorher
 * gespeichert wurde. Ohne das Auffuellen waere jede alte Bewertung danach
 * unlesbar. Was da ist, bleibt, wie es ist -- auch ein falscher Wert; den
 * meldet die Pruefung danach. Kein Objekt: null.
 */
export function ergaenzt(gespeichert: unknown): Kaufbewertungseingabe | null {
  if (!gespeichert || typeof gespeichert !== 'object' || Array.isArray(gespeichert)) return null;
  const g = gespeichert as Partial<Record<keyof Kaufbewertungseingabe, unknown>>;
  const kaufdatum = typeof g.kaufdatum === 'string' ? g.kaufdatum : '';
  const v = vorgabeKaufbewertung(kaufdatum);
  const art = (schluessel: 'wohnungen' | 'wgZimmer' | 'sonstigeFlaechen' | 'stellplaetze'): Nutzungsartangaben => {
    const a = g[schluessel];
    return a && typeof a === 'object' && !Array.isArray(a)
      ? { ...v[schluessel], ...(a as Partial<Nutzungsartangaben>) }
      : v[schluessel];
  };
  return {
    ...v,
    ...(g as Partial<Kaufbewertungseingabe>),
    kaufdatum,
    wohnungen: art('wohnungen'),
    wgZimmer: art('wgZimmer'),
    sonstigeFlaechen: art('sonstigeFlaechen'),
    stellplaetze: art('stellplaetze'),
  };
}

/**
 * Der Satz der linearen Gebaeudeabschreibung nach dem Jahr der
 * Fertigstellung, in Hundertstel Prozent, als Vorschlag: vor 1925 2,5 %, bis
 * 2022 2 %, ab 2023 3 %. Rechtlich ungeprueft (ADR 0349, § 7 Abs. 4 EStG).
 * Null ohne Baujahr.
 */
export function afaNachBaujahr(baujahr: number | null): number | null {
  if (baujahr === null || !Number.isInteger(baujahr)) return null;
  if (baujahr < 1925) return 250;
  if (baujahr < 2023) return 200;
  return 300;
}
