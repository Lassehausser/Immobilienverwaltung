// Geldbetraege als Text, hin und zurueck.
//
// Steht seit dem 2026-09-01 in einer eigenen Datei und nicht mehr in
// lib/modell.ts. Anlass: die Messstrecke der Belegextraktion
// (scripts/messe-extraktion.mjs) muss den vom Modell gelesenen Betrag in ganze
// Cent umwandeln, ist aber ein .mjs-Skript und kann lib/modell.ts nicht laden,
// weil dessen Import './katalog' ohne Dateiendung steht.
//
// Der naheliegende Ausweg waere eine zweite Fassung im Skript gewesen. Genau
// davor warnt der Kommentar an personenZuHundertstel weiter unten, und er hat
// recht: eine schludrigere Zweitfassung haette "89.90" wieder als 8.990 Euro
// gelesen, still und um den Faktor hundert daneben. Diese Datei hat deshalb
// keine Importe und laesst sich von ueberall laden.
//
// lib/modell.ts reicht alle drei unveraendert weiter, damit kein Aufrufer
// geaendert werden musste. tests/geld.test.ts prueft sie weiterhin ueber
// lib/modell.

// --- Geld -------------------------------------------------------------------
// AGENTS.md Regel 1: Geldbetraege sind ganze Cent. Hier wird nur umgewandelt,
// nicht gerechnet. Bewusst ueber Zeichenketten statt ueber Fliesskommazahlen,
// damit aus 1234,56 nie 123455,99999 wird.

export function euroZuCent(eingabe: string): number | null {
  const roh = eingabe.trim().replace(/\s/g, '');
  if (roh === '') return null;

  const negativ = roh.startsWith('-');
  const zahl = negativ ? roh.slice(1) : roh;
  if (!/^[\d.,]+$/.test(zahl)) return null;

  let ganz: string;
  let bruch: string;

  if (zahl.includes(',')) {
    // Komma ist das Dezimaltrennzeichen. Punkte sind dann Tausenderpunkte und
    // muessen es auch sein: hinter jedem stehen genau drei Ziffern.
    const teile = zahl.split(',');
    if (teile.length !== 2) return null;
    [ganz, bruch] = teile;
    if (!/^\d{1,3}(\.\d{3})*$/.test(ganz) && !/^\d+$/.test(ganz)) return null;
    if (ganz.includes('.') && !/^\d{1,3}(\.\d{3})*$/.test(ganz)) return null;
    ganz = ganz.replace(/\./g, '');
    if (!/^\d{0,2}$/.test(bruch)) return null;
  } else if (zahl.includes('.')) {
    // Kein Komma. Ein Punkt ist mehrdeutig, deshalb entscheidet die Zahl der
    // Ziffern dahinter, und zwar nur wenn sie eindeutig ist:
    //   genau drei  -> Tausenderpunkt, "1.234" sind 1234 Euro
    //   eine oder zwei -> Dezimalpunkt, "89.90" sind 89,90 Euro
    //   alles andere -> Ablehnung
    // Frueher wurde jeder Punkt geloescht. Aus "89.90" wurden dadurch
    // 8.990,00 Euro, still und um den Faktor hundert daneben.
    if (/^\d{1,3}(\.\d{3})+$/.test(zahl)) {
      ganz = zahl.replace(/\./g, '');
      bruch = '';
    } else {
      const letzter = zahl.lastIndexOf('.');
      const kopf = zahl.slice(0, letzter);
      const schwanz = zahl.slice(letzter + 1);
      if (!/^\d{1,2}$/.test(schwanz)) return null;
      if (!/^\d+$/.test(kopf)) return null;
      ganz = kopf;
      bruch = schwanz;
    }
  } else {
    if (!/^\d+$/.test(zahl)) return null;
    ganz = zahl;
    bruch = '';
  }

  if (ganz === '') return null;
  const cent = Number(ganz) * 100 + Number((bruch + '00').slice(0, 2));
  if (!Number.isSafeInteger(cent)) return null;
  return negativ ? -cent : cent;
}

/**
 * Ein Betrag vom Blatt, ohne das Waehrungszeichen dahinter oder davor.
 *
 * Steht seit dem 2026-10-02 hier und nicht mehr in lib/beleg/pruefung.ts,
 * damit die Rechnung und das Anpassungsschreiben dieselbe Fassung lesen.
 *
 * Nur Euro: "€", "EUR", "Euro". Eine Mark bleibt draussen; sie hat in
 * lib/beleg/pruefung.ts ihren eigenen Weg, weil aus ihr nie still ein
 * Eurobetrag werden darf (ADR 0219).
 */
export function ohneWaehrung(wert: string): string {
  return wert.replace(/^\s*(?:€|EUR|Euro)\s*/i, '').replace(/\s*(?:€|EUR|Euro)\s*$/i, '').trim();
}

/**
 * Ein gelesener Betrag in ganzen Cent, auch mit Euro-Zeichen davor oder
 * dahinter: "118,51 EUR", "0,00 EUR", "€ 340,00". Issue #586.
 *
 * **euroZuCent bleibt, wie sie ist.** Sie liest, was ein Mensch in ein
 * Betragsfeld tippt, und soll nichts deuten; ein Wort im Feld ist dort ein
 * Tippfehler. Ein Blatt dagegen schreibt die Waehrung dazu, und das Modell
 * schreibt ab, was dasteht. Das Abstreifen steht deshalb **vor** der Zahl und
 * nicht in ihr: was nach dem Zeichen uebrig bleibt, muss dieselbe strenge
 * Probe bestehen wie jede Eingabe, "89.90" bleibt 89,90 Euro, "12,345 EUR"
 * bleibt abgelehnt.
 *
 * Gemessen am 2026-10-02: ein Grundsteuerbescheid kam mit "118,51 EUR" in
 * Brutto, Netto, Zahlbetrag und Position zurueck, und alle vier galten als
 * unlesbar.
 */
export function betragVomBlattZuCent(wert: string | null | undefined): number | null {
  if (wert === null || wert === undefined) return null;
  return euroZuCent(ohneWaehrung(wert));
}

/**
 * Eine Dezimalzahl in Hundertsteln, fuer anteilige Personen.
 *
 * Dieselbe Umwandlung wie bei Geld, und bewusst dieselbe Funktion: beide
 * fuehren zwei Nachkommastellen, beide duerfen nicht ueber Fliesskomma laufen,
 * und zwei getrennte Fassungen derselben Regel liefen frueher oder spaeter
 * auseinander. 2,5 Personen sind 250, 2,23 sind 223.
 */
export function personenZuHundertstel(eingabe: string): number | null {
  return euroZuCent(eingabe);
}

export function centZuEuro(cent: number): string {
  const negativ = cent < 0;
  const abs = Math.abs(cent);
  const ganz = Math.floor(abs / 100);
  const rest = abs % 100;
  const text = `${ganz.toLocaleString('de-DE')},${String(rest).padStart(2, '0')}`;
  return negativ ? `-${text}` : text;
}
