// Ein Betrag, den das Lesemodell ausgerechnet statt abgelesen hat. ADR 0437.
//
// Gemessen am 2026-10-28 an 176 Lesungen von Mietvertrag und Mietanpassung:
// 17 gelesene Betraege standen nicht im erkannten Text, und 16 davon waren
// genau eine Summe oder Differenz anderer gelesener Betraege desselben
// Blattes. Jeder Erhoehungsbetrag ohne Stelle war neue minus alte Kaltmiete,
// eine Vorauszahlung von 90 € die Gesamtmiete minus die Kaltmiete. Die
// Anweisung im Fragebogen, nicht selbst zu rechnen, stand jedes Mal schon da.
//
// Erkannt wird ein solcher Betrag nur an beidem zusammen: er steht nicht auf
// dem Blatt (`Blattprobe`), und er folgt genau aus Betraegen, die dort
// stehen. Die Gleichung allein sagt nichts: eine gedruckte Gesamtmiete ist
// immer die Summe ihrer Teile.
//
// Rein, kein Modell (Regel 3), und ohne Import aus pruefung.ts, weil die
// Gegenrechnung es beim Lesen braucht.

/**
 * Ob ein gelesener Betrag auf dem Blatt steht. `feld` ist der Schluessel der
 * Verankerung, `cent` der Betrag. Gebaut von `blattprobe` in
 * lib/beleg/vertragsangaben.ts.
 */
export type Blattprobe = (feld: string, cent: number) => boolean;

/** Ein gelesener Betrag mit dem Namen, unter dem ein Satz ihn nennt. */
export type Posten = { feld: string; name: string; cent: number | null };

type Teil = Posten & { cent: number };

/** Woraus ein gerechneter Betrag genau folgt: die Summe von `plus` minus die von `minus`. */
export type Rechnung = { feld: string; plus: Teil[]; minus: Teil[] };

/** Die vier Betraege einer Seite der Miete: drei Zeilen und ihre Gesamtmiete. */
type Seite = { zeilen: readonly Posten[]; gesamt: Posten };

/**
 * Die gerechneten Betraege eines Mietvertrags, je Feld.
 *
 * - Die Gesamtmiete ist gerechnet, wenn sie genau die Summe von mindestens
 *   zwei Zeilen ist.
 * - Eine Zeile ist gerechnet, wenn sie genau die Gesamtmiete minus eine oder
 *   mehrere andere Zeilen ist.
 *
 * Gezaehlt werden nur Betraege ueber null; jeder Betrag, aus dem gerechnet
 * wird, muss selbst auf dem Blatt stehen. `zeilen` sind die Zeilen der
 * Monatsmiete, ohne Einmalzahlung (ADR 0257) und ohne Kaution.
 */
export function gerechneteMietbetraege(
  zeilen: readonly Posten[],
  gesamt: Posten,
  stehtDa: Blattprobe,
): Map<string, Rechnung> {
  return gerechnetAufSeite({ zeilen, gesamt }, stehtDa);
}

/**
 * Die gerechneten Betraege eines Anpassungsschreibens, je Feld. Je Seite,
 * alt und neu, dieselben Regeln wie beim Vertrag; dazu der Erhoehungsbetrag,
 * wenn er genau die neue minus die alte Kaltmiete ist, oder die neue minus
 * die alte Gesamtmiete.
 *
 * `betraege` traegt die Schluessel der Verankerung: `kaltmiete_alt`,
 * `vorauszahlung_betriebskosten_neu`, `gesamtmiete_neu`, `erhoehung_betrag`
 * und so fort. Was fehlt, zaehlt als nicht gelesen.
 */
export function gerechneteAnpassungsbetraege(
  betraege: readonly Posten[],
  stehtDa: Blattprobe,
): Map<string, Rechnung> {
  const je = new Map(betraege.map((b) => [b.feld, b]));
  const posten = (feld: string): Posten => je.get(feld) ?? { feld, name: feld, cent: null };
  const raus = new Map<string, Rechnung>();
  for (const seite of ['alt', 'neu']) {
    const zeilen = ['kaltmiete', 'vorauszahlung_betriebskosten', 'vorauszahlung_heizkosten'].map((f) => posten(`${f}_${seite}`));
    for (const [feld, r] of gerechnetAufSeite({ zeilen, gesamt: posten(`gesamtmiete_${seite}`) }, stehtDa)) raus.set(feld, r);
  }
  const erhoehung = posten('erhoehung_betrag');
  if (fehltAmBlatt(erhoehung, stehtDa)) {
    for (const art of ['kaltmiete', 'gesamtmiete']) {
      const alt = posten(`${art}_alt`);
      const neu = posten(`${art}_neu`);
      if (!amBlatt(alt, stehtDa) || !amBlatt(neu, stehtDa)) continue;
      if (neu.cent - alt.cent !== erhoehung.cent) continue;
      raus.set(erhoehung.feld, { feld: erhoehung.feld, plus: [neu], minus: [alt] });
      break;
    }
  }
  return raus;
}

/**
 * Woraus der Betrag folgt, fuer einen Satz: „Gesamtmiete (740,00 Euro) minus
 * Kaltmiete (650,00 Euro)“ oder „die Summe aus Kaltmiete (780,00 Euro) und
 * Vorauszahlung Betriebskosten (160,00 Euro)“.
 */
export function rechnungAlsText(r: Rechnung, inEuro: (cent: number) => string): string {
  const teil = (t: Teil) => `${t.name} (${inEuro(t.cent)})`;
  if (r.minus.length === 0) return `die Summe aus ${liste(r.plus.map(teil))}`;
  return `${liste(r.plus.map(teil))} minus ${liste(r.minus.map(teil))}`;
}

function gerechnetAufSeite(s: Seite, stehtDa: Blattprobe): Map<string, Rechnung> {
  const raus = new Map<string, Rechnung>();
  const da = s.zeilen.filter((z): z is Teil => amBlatt(z, stehtDa));
  if (fehltAmBlatt(s.gesamt, stehtDa)) {
    const teile = auswahl(s.gesamt.cent, da, 2);
    if (teile !== null) raus.set(s.gesamt.feld, { feld: s.gesamt.feld, plus: teile, minus: [] });
  }
  if (amBlatt(s.gesamt, stehtDa)) {
    for (const z of s.zeilen) {
      if (!fehltAmBlatt(z, stehtDa)) continue;
      const teile = auswahl(s.gesamt.cent - z.cent, da, 1);
      if (teile !== null) raus.set(z.feld, { feld: z.feld, plus: [s.gesamt], minus: teile });
    }
  }
  return raus;
}

function amBlatt(p: Posten, stehtDa: Blattprobe): p is Teil {
  return p.cent !== null && p.cent > 0 && stehtDa(p.feld, p.cent);
}

function fehltAmBlatt(p: Posten, stehtDa: Blattprobe): p is Teil {
  return p.cent !== null && p.cent > 0 && !stehtDa(p.feld, p.cent);
}

/**
 * Mindestens `mindestens` der `teile`, die zusammen genau `ziel` ergeben, oder
 * null. Die kleinste Auswahl zuerst, bei gleicher Groesse die in der
 * Reihenfolge der Teile. Ein Blatt hat eine Handvoll Betraege; alle Auswahlen
 * durchzugehen kostet nichts.
 */
function auswahl(ziel: number, teile: readonly Teil[], mindestens: number): Teil[] | null {
  if (ziel <= 0) return null;
  const n = Math.min(teile.length, 12);
  let beste: Teil[] | null = null;
  for (let maske = 1; maske < 2 ** n; maske += 1) {
    const a = teile.filter((_, i) => i < n && (maske & (2 ** i)) !== 0);
    if (a.length < mindestens || a.reduce((summe, t) => summe + t.cent, 0) !== ziel) continue;
    if (beste === null || a.length < beste.length) beste = a;
  }
  return beste;
}

function liste(teile: readonly string[]): string {
  return teile.length < 2 ? teile.join('') : `${teile.slice(0, -1).join(', ')} und ${teile[teile.length - 1]}`;
}
