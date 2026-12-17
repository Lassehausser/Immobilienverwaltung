// Was zwischen zwei aufeinanderfolgenden Blaettern eines Stapels fuer und gegen
// ein gemeinsames Dokument spricht. ADR 0278, Festlegung von Lasse vom
// 2026-10-05.
//
// Je Grenze entsteht eine Liste von Signalen — Name, Richtung, Gewicht, Wert —
// und ihre Summe. Beides geht als **Hinweis** an das Modell; entschieden wird
// dort, immer (Lasse: "Die Regel, dass zwei Signale reichen, um an der KI
// vorbeizugehen, bauen wir nicht"). Faellt das Modell aus, gilt der Vorschlag
// der Regeln, nicht die Summe. Festgehalten wird jede Grenze mit ihren
// Signalen, damit sich die Gewichte an echten Faellen verfeinern lassen.
//
// Die harten Grenzen stehen nicht hier, sondern in `zusammenfuegen.ts`: sie
// haben kein Gewicht und werden nie ueberstimmt.
//
// Rein. Kein Netz, keine Uhr, kein Modell.

import { kennung, seitenangabe, grussAufLetzterSeite, MERKMALE, SEITENWECHSEL } from './gruppierung.ts';

// --- Die Gewichte, an einer Stelle ---------------------------------------------

/**
 * Welche Fassung der Gewichte gilt. Steht in jedem Vermerk eines
 * Zusammenfuegens, damit ein spaeterer Vergleich weiss, womit gewichtet wurde
 * (ADR 0265). Wer ein Gewicht aendert, setzt hier ein neues Datum.
 */
export const GEWICHTE_FASSUNG = '2026-10-05';

/**
 * Die Gewichte der Signale, bestaetigt von Lasse am 2026-10-05. **Startwerte,
 * geschaetzt**, im Betrieb zu verfeinern (ADR 0278, Offene Punkte).
 *
 * Plus heisst: gehoert zum Blatt davor. Minus: ein neues Dokument beginnt.
 * Null: wird nur mitgeschrieben.
 */
export const GEWICHTE = {
  seitenangabe_passt: 5,
  seite_eins: -5,
  anderes_von: -4,
  gleiche_kennung: 4,
  gliederung_laeuft: 3,
  satzabbruch: 3,
  anrede_oben: -3,
  briefschluss: 2,
  seitennummer_laeuft: 2,
  anderes_briefdatum: -2,
  gleiche_fusszeile: 1,
  dieselben_mieter: 1,
  dateinummer_laeuft: 1,
  luecke_dateinummer: -1,
  aufnahmepause: -1,
  aufnahme_kurz_nacheinander: 0,
  pdf_kurz_nacheinander: 0,
} as const;

export type Signalname = keyof typeof GEWICHTE;

export type Signal = {
  name: Signalname;
  richtung: 'zusammen' | 'getrennt' | 'neutral';
  gewicht: number;
  /** Was das Signal gesehen hat, kurz und ohne Namen von Personen. */
  wert: string;
};

const signal = (name: Signalname, wert: string): Signal => {
  const gewicht = GEWICHTE[name];
  return { name, gewicht, wert, richtung: gewicht > 0 ? 'zusammen' : gewicht < 0 ? 'getrennt' : 'neutral' };
};

// --- Seitennummern ohne "von" ----------------------------------------------------

/** Die groesste Seitenzahl, die als Seitennummer gilt. Wie in gruppierung.ts. */
const HOECHSTE_SEITE = 50;

/**
 * Was neben einer einzelnen Zahl steht, wenn sie eine Menge oder ein Betrag ist
 * und keine Seitennummer. Durchsicht vom 2026-10-05: "Menge / 1", "Position /
 * 5", "Kaution / 3", "Summe / 12" ergaben vorher Seitenluecken, die es nicht
 * gibt.
 */
const MENGE_ODER_BETRAG = /\b(?:menge|anzahl|st(?:ü|ue)ck|stk|summe|betrag|gesamt|kaution|preis|pos(?:ition)?|nr|zimmer|monat(?:e|lich)?|jahr(?:e)?|tage?)\b|€|\beur\b|\bdm\b|%|:\s*$/i;

/**
 * Die Seitennummer, die eine einzelne Seite ohne "von" traegt, oder null.
 *
 * - "Fortsetzung Seite 9" am Fuss: dies ist Seite 8.
 * - Eine Zeile, die nur aus der Zahl besteht, auch "- 8 -", **unter den
 *   ersten oder letzten drei Zeilen mit Inhalt**, und nur, wenn keine
 *   Nachbarzeile sie als Menge oder Betrag ausweist und keine dieselbe Zahl
 *   traegt (ein "§ 5" darueber macht aus der 5 keine Seitennummer).
 * - Eine kurze Zeile "Seite 8".
 *
 * "Seite 3 von 11" liest `seitenangabe` und nicht diese Funktion.
 */
export function seitennummer(seite: string): number | null {
  const fortsetzung = /\bfortsetzung\s+(?:auf\s+)?(?:seite|blatt)\s+(\d{1,2})\b/i.exec(seite);
  if (fortsetzung) {
    const n = Number(fortsetzung[1]) - 1;
    return n >= 1 && n <= HOECHSTE_SEITE ? n : null;
  }
  const zeilen = seite.split('\n').map((z) => z.replace(/[*_#|`]/g, '').trim()).filter((z) => z !== '');
  const rand = new Set([...zeilen.keys()].filter((i) => i < 3 || i >= zeilen.length - 3));
  for (const i of [...rand].sort((a, b) => b - a)) {
    const zeile = zeilen[i];
    const kurzeSeite = /^(?:seite|blatt)\s+(\d{1,2})$/i.exec(zeile);
    if (kurzeSeite) {
      const n = Number(kurzeSeite[1]);
      if (n >= 1 && n <= HOECHSTE_SEITE) return n;
      continue;
    }
    const allein = /^[-–—]?\s*(\d{1,2})\s*[-–—]?$/.exec(zeile);
    if (!allein) continue;
    const n = Number(allein[1]);
    if (n < 1 || n > HOECHSTE_SEITE) continue;
    const nachbarn = [zeilen[i - 1], zeilen[i + 1]].filter((z): z is string => z !== undefined);
    const gleicheZahl = new RegExp(`(?:^|\\D)${n}(?:\\D|$)`);
    if (nachbarn.some((z) => MENGE_ODER_BETRAG.test(z) || gleicheZahl.test(z))) continue;
    return n;
  }
  return null;
}

/** Die Seiten eines Blattes einzeln: eine Datei kann mehrere tragen. */
export function seitenDesBlatts(text: string): string[] {
  return text.split(SEITENWECHSEL).map((s) => s.trim()).filter((s) => s !== '');
}

/** Die gedruckten Seitenzahlen eines Blattes, je Seite, mit oder ohne "von". */
export function gedruckteSeiten(text: string): number[] {
  return seitenDesBlatts(text)
    .map((s) => seitenangabe(s)?.seite ?? seitennummer(s))
    .filter((n): n is number => n !== null);
}

// --- Die Signale je Grenze ---------------------------------------------------------

/** Was ein Blatt fuer die Signale ueber sich sagt. */
export type Signalblatt = {
  id: string;
  text: string;
  /** Der Dateiname, wie hochgeladen. */
  datei: string | null;
  /** Aufnahmezeit aus EXIF, ISO. Null bei PDF und Bildern ohne EXIF. */
  aufgenommen_am: string | null;
  /** Ablagezeit, ISO. */
  erstellt_am: string | null;
  /** Die gelesenen Mieter oder Empfaenger. */
  mieter: string[];
};

/** "IMG_9420.HEIC" -> { vorsatz: 'img_', nummer: 9420 }. Null ohne Nummer am Ende. */
export function dateinummer(datei: string | null): { vorsatz: string; nummer: number } | null {
  if (!datei) return null;
  const ohneEndung = datei.replace(/\.[a-z0-9]{2,5}$/i, '');
  const t = /^(.*?)(\d{2,})$/.exec(ohneEndung);
  return t ? { vorsatz: t[1].toLowerCase(), nummer: Number(t[2]) } : null;
}

/** Ein Briefdatum: eine Zeile, die nur aus Ort und Datum besteht, in den ersten Zeilen. */
function briefdatum(text: string): string | null {
  const zeilen = seitenDesBlatts(text)[0]?.split('\n').map((z) => z.replace(/[*_#|`]/g, '').trim())
    .filter((z) => z !== '').slice(0, 15) ?? [];
  for (const z of zeilen) {
    const t = /^(?:[A-ZÄÖÜ][\p{L}.\- ]{1,40},\s*)?(?:den\s+)?(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{2,4})$/u.exec(z);
    if (t) return `${Number(t[1])}.${Number(t[2])}.${t[3].slice(-2)}`;
  }
  return null;
}

/** Die ersten Zeilen eines Blattes: dort steht ein Briefkopf, wenn es einer ist. */
function oben(text: string): string {
  return (seitenDesBlatts(text)[0] ?? '').split('\n').slice(0, 25).join('\n');
}

const sekunden = (a: string | null, b: string | null): number | null => {
  if (!a || !b) return null;
  const x = Date.parse(a);
  const y = Date.parse(b);
  return Number.isNaN(x) || Number.isNaN(y) ? null : Math.abs(y - x) / 1000;
};

/**
 * Die Signale an der Grenze zwischen `a` und dem Blatt danach, `b`. Rein.
 *
 * Verglichen wird die letzte Seite von `a` mit der ersten von `b`. Jedes
 * Signal kommt hoechstens einmal vor. "Dasselbe Geraet" fehlt: die Aufnahme
 * haelt kein Geraet fest (ADR 0278, Offene Punkte).
 */
export function grenzsignale(a: Signalblatt, b: Signalblatt): Signal[] {
  const s: Signal[] = [];
  const aSeiten = seitenDesBlatts(a.text);
  const bSeiten = seitenDesBlatts(b.text);
  const aLetzte = aSeiten[aSeiten.length - 1] ?? '';
  const bErste = bSeiten[0] ?? '';

  const aAngabe = seitenangabe(aLetzte);
  const bAngabe = seitenangabe(bErste);
  if (bAngabe !== null && bAngabe.seite === 1) s.push(signal('seite_eins', `Seite 1 von ${bAngabe.von}`));
  else if (aAngabe !== null && bAngabe !== null && aAngabe.von !== bAngabe.von) {
    s.push(signal('anderes_von', `von ${aAngabe.von} / von ${bAngabe.von}`));
  } else if (aAngabe !== null && bAngabe !== null && bAngabe.seite === aAngabe.seite + 1) {
    s.push(signal('seitenangabe_passt', `Seite ${aAngabe.seite} -> ${bAngabe.seite} von ${bAngabe.von}`));
  }

  const ka = kennung(a.text);
  if (ka !== null && ka === kennung(b.text)) s.push(signal('gleiche_kennung', ka));

  const aPar = MERKMALE.paragraphen(aLetzte);
  const bPar = MERKMALE.paragraphen(bErste);
  if (aPar.length > 0 && bPar.length > 0) {
    const hoechste = Math.max(...aPar);
    const niedrigste = Math.min(...bPar);
    if (niedrigste > 1 && niedrigste >= hoechste && niedrigste <= hoechste + 1) {
      s.push(signal('gliederung_laeuft', `§ ${hoechste} -> § ${niedrigste}`));
    }
  }

  if (MERKMALE.brichtAb(aLetzte) && MERKMALE.faengtMittendrinAn(bErste)) s.push(signal('satzabbruch', 'Satz läuft über die Grenze'));
  if (MERKMALE.hatAnrede(oben(b.text))) s.push(signal('anrede_oben', 'Anrede oben'));
  if (grussAufLetzterSeite(b.text) && !MERKMALE.hatAnrede(b.text) && MERKMALE.hatAnrede(a.text)) {
    s.push(signal('briefschluss', 'Gruß ohne Anrede, Anrede davor'));
  }

  const na = aAngabe === null ? seitennummer(aLetzte) : null;
  const nb = bAngabe === null ? seitennummer(bErste) : null;
  if (na !== null && nb !== null && nb === na + 1) s.push(signal('seitennummer_laeuft', `${na} -> ${nb}`));

  const da = briefdatum(a.text);
  const db = briefdatum(b.text);
  if (da !== null && db !== null && da !== db) s.push(signal('anderes_briefdatum', `${da} / ${db}`));

  // Nicht an einem Blatt mit eigener Ueberschrift (ADR 0524): der Vordruck
  // allein sagt dort nichts, er steht beim Messdienst auf fast jedem Blatt.
  const fa = MERKMALE.fusszeile(aLetzte);
  if (fa !== null && fa === MERKMALE.fusszeile(bErste) && !MERKMALE.eigeneUeberschrift(a.text, b.text)) {
    s.push(signal('gleiche_fusszeile', 'gleicher Vordruck'));
  }

  const mieter = (namen: string[]) => new Set(namen.map((n) => n.toLowerCase().replace(/\s+/g, ' ').trim()));
  const ma = mieter(a.mieter);
  if ([...mieter(b.mieter)].some((m) => ma.has(m))) s.push(signal('dieselben_mieter', 'dieselben Mieter'));

  const za = dateinummer(a.datei);
  const zb = dateinummer(b.datei);
  if (za !== null && zb !== null && za.vorsatz === zb.vorsatz) {
    if (zb.nummer === za.nummer + 1) s.push(signal('dateinummer_laeuft', `${za.nummer} -> ${zb.nummer}`));
    else if (zb.nummer > za.nummer + 1) s.push(signal('luecke_dateinummer', `${za.nummer} -> ${zb.nummer}`));
  }

  const abstand = sekunden(a.aufgenommen_am, b.aufgenommen_am);
  if (abstand !== null && abstand > 60) s.push(signal('aufnahmepause', `${Math.round(abstand)} s`));
  else if (abstand !== null && abstand < 10) s.push(signal('aufnahme_kurz_nacheinander', `${Math.round(abstand)} s`));

  if (a.aufgenommen_am === null && b.aufgenommen_am === null && /\.pdf$/i.test(a.datei ?? '') && /\.pdf$/i.test(b.datei ?? '')) {
    const ablage = sekunden(a.erstellt_am, b.erstellt_am);
    if (ablage !== null && ablage < 60) s.push(signal('pdf_kurz_nacheinander', `${Math.round(ablage)} s abgelegt`));
  }
  return s;
}

/** Die Summe der Gewichte an einer Grenze. */
export function summe(signale: readonly Signal[]): number {
  return signale.reduce((t, x) => t + x.gewicht, 0);
}
