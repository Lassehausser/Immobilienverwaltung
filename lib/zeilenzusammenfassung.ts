// Zeilen einer Rechnung in der Maske zusammenfassen. ADR 0375 (ersetzt 0370),
// Issue #1039 (Abschnitt 7).
//
// Gelesen wird je Zeile des Blattes eine Kostenposition (ADR 0261, Punkt 3),
// und das bleibt so. Im Testlauf vom 2026-10-12 hat Lasse in der Maske von
// Hand zusammengelegt: die Stromrechnung von acht Zeilen auf eine, Bio- und
// Restmuell in eine Zeile Abfall. Der Knopf „Zeilen zusammenfassen“ macht
// daraus einen Klick; die Regel dahinter steht hier, im Kern und nicht in der
// Oberflaeche (ADR 0045), und ist ihr ueber `lib/rechnen.ts` zugaenglich.
//
// **Was zusammengeht** (ADR 0375, Punkt 1): dieselbe Kostenart, derselbe
// Schluessel (bei einer Direktzuordnung dieselbe Wohnung oder dieselben
// Anteile), und der Leistungszeitraum jeder Zeile liegt in einem
// Abrechnungsjahr des Objekts, demselben fuer alle, **oder** alle Zeilen haben
// genau denselben Leistungszeitraum. Der Leistungszeitraum steuert die
// Abgrenzung (ADR 0290): aus einer Dezember- und einer Januar-Zeile wuerde
// eine Zeile ueber die Jahresgrenze, und die verteilt sich anders als die
// beiden einzeln. Bei genau demselben Zeitraum teilt sich jede Zeile im selben
// Verhaeltnis auf die Jahre, die Summe also auch; deshalb gehen solche Zeilen
// auch ueber die Grenze zusammen (Lasse, 2026-10-15: der Bescheid fuer das
// Kalenderjahr in einem Haus mit Wirtschaftsjahr ab August).
//
// **Was getrennt bleibt, sagt warum** (Punkt 2), als Kennung und nicht als
// Satz; den Satz schreibt die Oberflaeche (`Trenngrund`).
//
// **Wie die Zeile entsteht** (Punkt 3): der Betrag ist die Summe in ganzen
// Cent, der Leistungszeitraum reicht von der fruehesten bis zur spaetesten
// Grenze, die Bezeichnung ist die der Kostenart. Nur Addition, keine Division
// (Regel 1). Gerechnet wird mit dem Typ der Maske, `PositionEntwurf` aus
// lib/vertrag.ts, damit die Oberflaeche nichts umformen muss.
//
// Rein: keine Datenbank, keine Uhr, kein Modell. Liegt nicht unter
// lib/abrechnung/, weil sie das Abrechnungsjahr aus lib/abfluss.ts und die
// Typen aus lib/vertrag.ts braucht (Regel 2).

import { abrechnungsjahrVon, type Jahresbeginn } from './abfluss.ts';
import { kostenart } from './katalog.ts';
import type { PositionEntwurf } from './vertrag.ts';

/**
 * Warum eine Zeile nicht mit den anderen ihrer Kostenart zusammengeht.
 *
 * - `ohne_kostenart`: die Zeile hat keine Kostenart; solche Zeilen gehen nie
 *   zusammen (ADR 0375, Punkt 1).
 * - `anderer_schluessel`: anderer Schluessel als die Hauptgruppe ihrer
 *   Kostenart, bei einer Direktzuordnung eine andere Wohnung oder andere
 *   Anteile, beim Messdienst andere Wohnungen oder Nutzungszeitraeume, oder
 *   eine andere Antwort auf die Rueckfrage zur Umlagefaehigkeit.
 * - `anderes_abrechnungsjahr`: ihr Leistungszeitraum liegt in einem anderen
 *   Abrechnungsjahr als der der Hauptgruppe, oder er reicht ueber die Grenze
 *   zweier Abrechnungsjahre und ist nicht genau derselbe wie der der
 *   Hauptgruppe (ADR 0375).
 * - `ohne_leistungszeitraum`: kein Tag „von“; ohne ihn ist das Jahr unbekannt.
 * - `ohne_betrag`: kein Betrag, oder beim Messdienst eine Wohnung ohne Betrag;
 *   eine Summe gibt es dann nicht.
 *
 * Die letzten beiden nennen ADR 0370 und 0375 nicht; sie sind der Fall, in dem die
 * Bedingungen sich gar nicht pruefen lassen.
 */
export type Trenngrund =
  | 'ohne_kostenart'
  | 'anderer_schluessel'
  | 'anderes_abrechnungsjahr'
  | 'ohne_leistungszeitraum'
  | 'ohne_betrag';

/** Eine Zeile, die aus mehreren entstanden ist. */
export type ZusammengefassteZeile = {
  /** Wo sie in `zeilen` des Ergebnisses steht. */
  stelle: number;
  /** Die Stellen der Zeilen der Eingabe, aus denen sie besteht, in deren Folge. */
  aus: number[];
  /**
   * Die Bezeichnung der Kostenart aus dem Katalog (ADR 0375, Punkt 3). Null
   * bei einer eigenen Kostenart des Vermieters, die der Katalog nicht kennt;
   * dann nennt die Oberflaeche sie, wie sie sie fuehrt.
   */
  bezeichnung: string | null;
};

/** Eine Zeile der Eingabe, die nicht mit den uebrigen ihrer Kostenart zusammengeht. */
export type GetrennteZeile = {
  /** Ihre Stelle in der Eingabe. */
  aus: number;
  /**
   * Wo sie im Ergebnis steht. Bilden mehrere getrennte Zeilen untereinander
   * eine Gruppe (etwa zwei Zeilen mit anderem Schluessel), stehen sie dort
   * zusammengefasst, und alle nennen dieselbe Stelle.
   */
  stelle: number;
  grund: Trenngrund;
};

export type Zeilenzusammenfassung = {
  /**
   * Die Zeilen der Maske danach: eine zusammengefasste Zeile steht an der
   * Stelle ihrer ersten, die uebrigen fallen weg, alle anderen stehen
   * unveraendert in ihrer Folge. Ist nichts zusammenzufassen, sind es die
   * Zeilen der Eingabe.
   */
  zeilen: PositionEntwurf[];
  zusammengefasst: ZusammengefassteZeile[];
  /**
   * Jede Zeile, die neben einer anderen derselben Kostenart getrennt bleibt,
   * und jede Zeile ohne Kostenart, nach ihrer Stelle in der Eingabe. Eine
   * Kostenart mit nur einer Zeile kommt hier nicht vor.
   */
  getrennt: GetrennteZeile[];
};

/** Was an einer Zeile fuer das Zusammenfassen zaehlt, oder warum sie nicht pruefbar ist. */
type Gelesen =
  /**
   * `fenster` ist, wonach gruppiert wird: das Abrechnungsjahr, wenn der
   * Zeitraum in einem liegt, sonst der Zeitraum selbst (ADR 0375, Punkt 1).
   */
  | { ok: true; code: string; schluessel: string; fenster: string; von: string; bis: string }
  | { ok: false; code: string | null; grund: Trenngrund; schluessel: string | null; jahr: number | null };

/** Ein Wert in fester Form zum Vergleichen. */
const fest = (wert: unknown) => JSON.stringify(wert);

/**
 * Woran sich der Schluessel einer Zeile vergleicht: der Schluessel selbst und
 * die Antwort auf die Rueckfrage; bei einer Direktzuordnung die Wohnung oder
 * die Anteile, beim Messdienst die Wohnungen mit ihren Nutzungszeitraeumen
 * (dieselbe Bezugsgroesse, wie in lib/abrechnung/zusammenfassen.ts). Ein
 * leerer Schluessel ist ein Schluessel: zwei Zeilen ohne gehen zusammen, und
 * gewaehlt wird er danach einmal.
 */
function schluesselVon(p: PositionEntwurf): string {
  const grund = [p.umlageschluessel ?? null, p.klaerung_antwort ?? null];
  if (p.umlageschluessel === 'direktzuordnung') {
    const anteile = (p.anteile_je_einheit ?? [])
      .map((a) => [a.einheit_id, a.anteil] as const)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return fest([...grund, anteile.length > 0 ? anteile : p.einheit_id ?? null]);
  }
  if (p.umlageschluessel === 'externe_abrechnung') {
    const form = p.betraege_je_einheit
      .map((b) => `${b.einheit_id}|${b.nutzung_von ?? ''}|${b.nutzung_bis ?? ''}`)
      .sort();
    return fest([...grund, form]);
  }
  return fest(grund);
}

/** Das Abrechnungsjahr eines Zeitraums, oder null, wenn er ueber die Grenze reicht. */
function jahrVon(von: string, bis: string, beginn: Jahresbeginn): number | null {
  const erstes = abrechnungsjahrVon(von, beginn);
  return abrechnungsjahrVon(bis, beginn) === erstes ? erstes : null;
}

function lies(p: PositionEntwurf, beginn: Jahresbeginn): Gelesen {
  const code = p.kostenart_code !== null && p.kostenart_code.trim() !== '' ? p.kostenart_code : null;
  if (code === null) return { ok: false, code, grund: 'ohne_kostenart', schluessel: null, jahr: null };
  const schluessel = schluesselVon(p);
  const von = p.leistungszeitraum_von;
  // „bis“ leer heisst: an einem Tag (die Maske nimmt dann „von“).
  const bis = p.leistungszeitraum_bis ?? von;
  const jahr = von !== null && bis !== null ? jahrVon(von, bis, beginn) : null;
  const ohneBetrag = p.betrag_cent === null
    || (p.umlageschluessel === 'externe_abrechnung' && p.betraege_je_einheit.some((b) => b.betrag_cent === null));
  if (ohneBetrag) return { ok: false, code, grund: 'ohne_betrag', schluessel, jahr };
  if (von === null || bis === null) return { ok: false, code, grund: 'ohne_leistungszeitraum', schluessel, jahr: null };
  const fenster = jahr !== null ? `jahr:${jahr}` : `zeitraum:${von}|${bis}`;
  return { ok: true, code, schluessel, fenster, von, bis };
}

/** Die Betraege je Wohnung des Messdienstes, je Wohnung und Nutzungszeitraum addiert. */
function addiereJeEinheit(zeilen: readonly PositionEntwurf[]): PositionEntwurf['betraege_je_einheit'] {
  const summe = new Map<string, PositionEntwurf['betraege_je_einheit'][number]>();
  for (const p of zeilen) {
    for (const b of p.betraege_je_einheit) {
      const wo = `${b.einheit_id}|${b.nutzung_von ?? ''}|${b.nutzung_bis ?? ''}`;
      const da = summe.get(wo);
      if (!da) {
        summe.set(wo, { ...b });
        continue;
      }
      // Kein Betrag ohne Wert: `lies` hat solche Zeilen schon ausgenommen.
      da.betrag_cent = (da.betrag_cent ?? 0) + (b.betrag_cent ?? 0);
      if (!da.bezeichnung && b.bezeichnung) da.bezeichnung = b.bezeichnung;
    }
  }
  return [...summe.values()];
}

/**
 * Die spaeteste Grenze. Leer, wenn alle Zeilen an demselben einen Tag liegen
 * und keine ein „bis“ traegt: so sieht eine Leistung an einem Tag in der Maske
 * aus.
 */
function bisVon(zeilen: readonly PositionEntwurf[], gelesen: readonly Extract<Gelesen, { ok: true }>[]): string | null {
  const bis = gelesen.map((g) => g.bis).reduce((a, b) => (b > a ? b : a));
  const einTag = zeilen.every((p) => p.leistungszeitraum_bis === null) && gelesen.every((g) => g.von === bis);
  return einTag ? null : bis;
}

/** Die eine Zeile aus mehreren: Summe, Spanne, alles andere von der ersten. */
function zusammen(zeilen: readonly PositionEntwurf[], gelesen: readonly Extract<Gelesen, { ok: true }>[]): PositionEntwurf {
  const erste = zeilen[0];
  const zeile: PositionEntwurf = {
    ...erste,
    betrag_cent: zeilen.reduce((s, p) => s + (p.betrag_cent ?? 0), 0),
    leistungszeitraum_von: gelesen.map((g) => g.von).reduce((a, b) => (b < a ? b : a)),
    leistungszeitraum_bis: bisVon(zeilen, gelesen),
    betraege_je_einheit: erste.umlageschluessel === 'externe_abrechnung'
      ? addiereJeEinheit(zeilen)
      : erste.betraege_je_einheit.map((b) => ({ ...b })),
  };
  // Der Betrag vom Blatt (ADR 0358): tragen ihn alle Zeilen, traegt die
  // zusammengefasste die Summe, in ganzen Cent. Fehlt er an einer, fehlt er
  // auch hier; eine halbe Summe waere ein falscher Betrag vom Blatt.
  const gelesenCent = zeilen.map((p) => p.betrag_gelesen_cent);
  if (gelesenCent.every((c): c is number => typeof c === 'number')) {
    zeile.betrag_gelesen_cent = gelesenCent.reduce((s, c) => s + c, 0);
  } else {
    delete zeile.betrag_gelesen_cent;
  }
  // Die Lohnkosten (ADR 0379): die Summe dessen, was die Zeilen tragen; eine
  // ohne traegt nichts bei. Traegt keine welche, fehlt das Feld.
  const lohn = zeilen.map((p) => p.lohnkosten_cent).filter((c): c is number => typeof c === 'number');
  if (lohn.length > 0) zeile.lohnkosten_cent = lohn.reduce((s, c) => s + c, 0);
  else delete zeile.lohnkosten_cent;
  return zeile;
}

/**
 * Fasst die Zeilen einer Rechnung zusammen, die nach ADR 0375 eine sind. Rein.
 *
 * `beginn` ist der Beginn des Wirtschaftsjahrs des Objekts, dem die Rechnung
 * zugeordnet ist (`wirtschaftsjahr_beginn_monat` und `_tag`); ohne Objekt
 * `KALENDERJAHR` aus lib/abfluss.ts.
 *
 * Je Kostenart bilden die Zeilen mit demselben Schluessel im selben
 * Abrechnungsjahr, oder mit genau demselben Zeitraum ueber die Grenze, eine
 * Gruppe, und jede Gruppe aus mehr als einer Zeile wird
 * eine Zeile. Die groesste Gruppe einer Kostenart ist ihre Hauptgruppe (bei
 * gleicher Groesse die fruehere); jede andere Zeile dieser Kostenart steht in
 * `getrennt`, mit dem Grund, warum sie nicht zur Hauptgruppe gehoert. Gruppen
 * verschiedener Schluessel oder Jahre werden so jede fuer sich eine Zeile,
 * aber nie eine gemeinsame.
 */
export function fasseZeilenZusammen(zeilen: readonly PositionEntwurf[], beginn: Jahresbeginn): Zeilenzusammenfassung {
  const gelesen = zeilen.map((p) => lies(p, beginn));

  // Gruppen je Kostenart, Schluessel und Jahr (oder genau gleichem Zeitraum
  // ueber die Grenze), in der Folge ihrer ersten Zeile.
  const gruppen = new Map<string, number[]>();
  gelesen.forEach((g, i) => {
    if (!g.ok) return;
    const wo = fest([g.code, g.schluessel, g.fenster]);
    gruppen.set(wo, [...(gruppen.get(wo) ?? []), i]);
  });

  // Die Hauptgruppe je Kostenart.
  const haupt = new Map<string, number[]>();
  for (const glieder of gruppen.values()) {
    const code = (gelesen[glieder[0]] as Extract<Gelesen, { ok: true }>).code;
    const bisher = haupt.get(code);
    if (!bisher || glieder.length > bisher.length) haupt.set(code, glieder);
  }

  // Die Zeilen danach: eine Gruppe steht an der Stelle ihrer ersten Zeile.
  const ersteVon = new Map<number, number[]>();
  for (const glieder of gruppen.values()) if (glieder.length > 1) ersteVon.set(glieder[0], glieder);
  const weg = new Set([...ersteVon.values()].flatMap((g) => g.slice(1)));
  const raus: PositionEntwurf[] = [];
  const stelleVon = new Map<number, number>();
  const zusammengefasst: ZusammengefassteZeile[] = [];
  zeilen.forEach((p, i) => {
    if (weg.has(i)) return;
    const glieder = ersteVon.get(i);
    stelleVon.set(i, raus.length);
    if (!glieder) {
      raus.push(p);
      return;
    }
    for (const g of glieder) stelleVon.set(g, raus.length);
    zusammengefasst.push({ stelle: raus.length, aus: glieder, bezeichnung: kostenart(p.kostenart_code!)?.bezeichnung ?? null });
    raus.push(zusammen(glieder.map((g) => zeilen[g]), glieder.map((g) => gelesen[g] as Extract<Gelesen, { ok: true }>)));
  });

  // Was getrennt bleibt, und warum.
  const jeKostenart = new Map<string, number>();
  for (const g of gelesen) if (g.code !== null) jeKostenart.set(g.code, (jeKostenart.get(g.code) ?? 0) + 1);
  const getrennt: GetrennteZeile[] = [];
  gelesen.forEach((g, i) => {
    const stelle = stelleVon.get(i)!;
    if (g.code === null) {
      getrennt.push({ aus: i, stelle, grund: 'ohne_kostenart' });
      return;
    }
    if ((jeKostenart.get(g.code) ?? 0) < 2) return;
    const hauptgruppe = haupt.get(g.code);
    if (hauptgruppe?.includes(i)) return;
    if (!g.ok && g.grund !== 'anderes_abrechnungsjahr') {
      getrennt.push({ aus: i, stelle, grund: g.grund });
      return;
    }
    // Gegen die Hauptgruppe: erst der Schluessel, dann das Jahr. Gibt es keine,
    // ist keine Zeile dieser Kostenart pruefbar, und die eigene sagt warum.
    const vorbild = hauptgruppe ? gelesen[hauptgruppe[0]] as Extract<Gelesen, { ok: true }> : null;
    const grund: Trenngrund = vorbild && vorbild.schluessel !== g.schluessel
      ? 'anderer_schluessel'
      : 'anderes_abrechnungsjahr';
    getrennt.push({ aus: i, stelle, grund });
  });

  return { zeilen: raus, zusammengefasst, getrennt };
}
