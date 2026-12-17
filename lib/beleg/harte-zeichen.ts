// Die festen Zeichen an der Grenze zwischen zwei Blaettern. ADR 0524, Issue #1777.
//
// Am Stapel vom 2026-11-16 (142 Fotos) hat nicht das Modell die Dokumente
// zerrissen, sondern unsere Regeln: die Folgeseite einer Gesamtabrechnung war
// fuer sich anders eingeordnet als ihre erste Seite, und die harte Grenze der
// Art verbot das Verbinden; eine Stromrechnung ueber den Jahreswechsel trennte
// die harte Grenze des Jahres. Dabei stand auf dem Blatt selbst, wohin es
// gehoert: „(Fortsetzung)“, „Seite 4 von 6“ nach „Seite 3 von 6“, dieselbe
// Rechnungsnummer.
//
// Diese Datei liest nur diese Zeichen, fuer und gegen ein gemeinsames
// Dokument. Was daraus folgt, steht in `zusammenfuegen.ts`: zwei Blaetter mit
// einem Zeichen dafuer und keinem dagegen trennt weder die Art noch das Jahr.
//
// Rein. Kein Modell rechnet hier (Regel 3).

import { artenVertraeglich, fortsetzungImKopf, MERKMALE, seitenangabe, SEITENWECHSEL } from './gruppierung.ts';

/** Was von einem Blatt gebraucht wird. */
export type Zeichenblatt = {
  /** Die eigene Einordnung. */
  art: string | null;
  text: string;
  /** Die Rechnungsnummer der eigenen Lesung, wo eine gelesen ist. */
  rechnungsnummer?: string | null;
};

/** Ein festes Zeichen dafuer, dass das zweite Blatt das erste fortsetzt. */
export type Dafuer =
  /** Das zweite Blatt traegt oben „Fortsetzung“. */
  | 'fortsetzung'
  /** „Seite x von y“ und danach „Seite x+1 von y“. */
  | 'seite_folgt'
  /** Dieselbe Rechnungs- oder Belegnummer, mit Ziffern, bei vertraeglicher Art. */
  | 'gleiche_nummer';

/** Ein festes Zeichen dagegen, aus Seitenzahl oder Nummer. */
export type Dagegen =
  /** Das zweite Blatt nennt sich Seite 1. */
  | 'seite_eins'
  /** Beide nennen „Seite x von y“, mit verschiedenem y. */
  | 'anderes_von'
  /** Dasselbe y, aber die Zahl laeuft nicht weiter. */
  | 'seite_nicht_weiter'
  /** Verschiedene Rechnungs- oder Belegnummern. */
  | 'andere_nummer'
  /** Zwei Rechnungsnummern, die wie verlesen aussehen (`wieVerlesen`): dieselbe oder nicht. */
  | 'nummer_fast_gleich';

export type Zeichen = { dafuer: Dafuer[]; dagegen: Dagegen[] };

function seiten(text: string): string[] {
  return text.split(SEITENWECHSEL).map((s) => s.trim()).filter((s) => s !== '');
}

/** Eine Nummer zum Vergleichen, nur mit mindestens einer Ziffer; sonst null. */
function nummernform(nummer: string | null | undefined): string | null {
  if (!nummer || !/\d/.test(nummer)) return null;
  const form = nummer.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return form.length >= 2 ? form : null;
}

/**
 * Ob zwei Nummern wie verlesen aussehen: ein Zeichen zu viel oder zu wenig,
 * oder ein Zeichen anders, das nicht das letzte ist. Ein anderes letztes
 * Zeichen ist dagegen die naechste Nummer derselben Reihe: am Stapel vom
 * 2026-11-16 trugen zwei Rechnungen des Messdiensts, eine nach der anderen
 * fotografiert, …357 und …358.
 */
function wieVerlesen(x: string, y: string): boolean {
  if (x === y || Math.abs(x.length - y.length) > 1) return false;
  let i = 0;
  while (i < x.length && i < y.length && x[i] === y[i]) i += 1;
  if (x.length === y.length) return i < x.length - 1 && x.slice(i + 1) === y.slice(i + 1);
  return x.slice(i + 1) === y.slice(i) || x.slice(i) === y.slice(i + 1);
}

/** Rechnungs- und Belegnummer eines Blattes: die gelesene, sonst die aus dem Text. */
function nummern(b: Zeichenblatt): { rechnung: string | null; beleg: string | null } {
  const k = MERKMALE.kennungenJeArt(b.text || null);
  return { rechnung: nummernform(b.rechnungsnummer) ?? nummernform(k.rechnung), beleg: nummernform(k.beleg) };
}

/**
 * Die festen Zeichen zwischen `a` und dem Blatt danach, `b`. Rein. ADR 0524.
 *
 * Verglichen wird die letzte Seite von `a` mit der ersten von `b`, wie bei den
 * Signalen (`grenzsignale`). Die Nummer zaehlt nur bei vertraeglicher Art: eine
 * Mahnung oder Gutschrift nennt die Nummer der Rechnung, um die es geht, und
 * ist doch ein eigenes Dokument.
 */
export function harteZeichen(a: Zeichenblatt, b: Zeichenblatt): Zeichen {
  const dafuer: Dafuer[] = [];
  const dagegen: Dagegen[] = [];
  const aSeiten = seiten(a.text);
  const bSeiten = seiten(b.text);
  const sa = seitenangabe(aSeiten[aSeiten.length - 1] ?? null);
  const sb = seitenangabe(bSeiten[0] ?? null);

  if (fortsetzungImKopf(b.text)) dafuer.push('fortsetzung');
  if (sb !== null && sb.seite === 1) dagegen.push('seite_eins');
  else if (sa !== null && sb !== null) {
    if (sa.von !== sb.von) dagegen.push('anderes_von');
    else if (sb.seite === sa.seite + 1) dafuer.push('seite_folgt');
    else dagegen.push('seite_nicht_weiter');
  }

  const na = nummern(a);
  const nb = nummern(b);
  const vertraeglich = artenVertraeglich(a.art, b.art) || artenVertraeglich(b.art, a.art);
  for (const art of ['rechnung', 'beleg'] as const) {
    const x = na[art];
    const y = nb[art];
    if (x === null || y === null) continue;
    if (x === y) {
      if (vertraeglich && !dafuer.includes('gleiche_nummer')) dafuer.push('gleiche_nummer');
    } else if (art === 'rechnung' && wieVerlesen(x, y)) {
      if (!dagegen.includes('nummer_fast_gleich')) dagegen.push('nummer_fast_gleich');
    } else if (!dagegen.includes('andere_nummer')) {
      dagegen.push('andere_nummer');
    }
  }
  return { dafuer, dagegen };
}

/** Ob ein festes Zeichen dafuer und keines dagegen spricht. Rein. ADR 0524. */
export function festVerbunden(a: Zeichenblatt, b: Zeichenblatt): boolean {
  const z = harteZeichen(a, b);
  return z.dafuer.length > 0 && z.dagegen.length === 0;
}

/**
 * Ob die festen Zeichen auch vor der Art gelten: „Fortsetzung“ oder dieselbe
 * Nummer, und keines dagegen. Rein. ADR 0524.
 *
 * „Seite x+1 von y“ allein nicht: dass eine fortlaufende Seitenangabe die Art
 * nur dort schlaegt, wo die Regeln selbst verbunden haben, haelt ADR 0218 fest
 * (lib/beleg/__tests__/zusammenfuegen.test.ts, „schneidet Kennung, doppelte
 * Seite und Jahr …“). Die Regeln verbinden „Seite x+1 von y“ vor der Art
 * (`gehoertDazu`), also aendert das am Ergebnis selten etwas.
 */
export function festVerbundenUeberArt(a: Zeichenblatt, b: Zeichenblatt): boolean {
  const z = harteZeichen(a, b);
  return z.dagegen.length === 0 && (z.dafuer.includes('fortsetzung') || z.dafuer.includes('gleiche_nummer'));
}
