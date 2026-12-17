// Die kleine Suche der Zentrale: Mieter, Einheiten und Objekte (#1610,
// Punkt 5). Rein: keine Datenbank, keine Uhr. Den Bestand laedt
// lib/server/suche.ts, und der Nachbau in app/anbindung/mock.ts ruft dieselbe
// Funktion, damit er findet, was der Server findet.
//
// Gesucht wird nur in Namen, Bezeichnungen und der Anschrift des Objekts,
// nie im Text der Dokumente: die Volltextsuche (#1358) bleibt draussen.
//
// **Wie verglichen wird.** Gross und klein gleich, Akzente weg, „ß“ wie „ss“,
// und „ae“, „oe“, „ue“ wie „a“, „o“, „u“: wer „Mueller“ tippt, findet
// „Müller“, und umgekehrt. Die Ersetzung laeuft auf beiden Seiten, also
// findet „Bauer“ weiter „Bauer“. Jedes getippte Wort muss ein Wort im
// Bestand beginnen, „Mül“ findet „Müller“, „ller“ nicht: sonst faende „eg“
// jeden „Lindenweg“. Mehrere Woerter muessen alle passen, in beliebiger
// Reihenfolge: „anna müller“ findet „Müller, Anna“.
//
// **Welches Mietverhaeltnis.** Je Einheit jedes, das heute laeuft oder noch
// beginnt. Hat eine Einheit keines davon, das juengste, als beendet: wer den
// Namen eines Ausgezogenen sucht, findet noch, wo er gewohnt hat.

import { SUCHE_AB_ZEICHEN, SUCHE_HOECHSTENS, type Suchtreffer } from './vertrag.ts';

export type Suchbestand = {
  objekte: readonly { id: string; bezeichnung: string; strasse: string; hausnummer: string; plz: string; ort: string }[];
  einheiten: readonly { id: string; objekt_id: string; bezeichnung: string; wohnungsnummer?: string | null }[];
  mietverhaeltnisse: readonly {
    id: string;
    einheit_id: string;
    beginn: string;
    ende: string | null;
    /** Hauptmieter zuerst, wie `mieterJeMietverhaeltnis` sie liefert. */
    mieter: readonly { vorname: string; nachname: string }[];
  }[];
};

/** Die Vergleichsform eines Textes, siehe Kopf. */
export function suchform(text: string | null | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Die Woerter einer Eingabe; leer, solange sie zu kurz ist. */
export function suchwoerter(eingabe: string): string[] {
  const form = suchform(eingabe);
  if (form.replace(/ /g, '').length < SUCHE_AB_ZEICHEN) return [];
  return form.split(' ').filter((w) => w !== '');
}

/** Jedes gesuchte Wort ist der Anfang eines Wortes in einem der Felder. */
function passt(woerter: readonly string[], ...felder: (string | null | undefined)[]): boolean {
  const vorhanden = felder.flatMap((f) => suchform(f).split(' ')).filter((w) => w !== '');
  return woerter.every((w) => vorhanden.some((v) => v.startsWith(w)));
}

/** „Strasse Nr, PLZ Ort“, ohne leere Teile. */
export function anschriftzeile(o: Suchbestand['objekte'][number]): string {
  const strasse = [o.strasse, o.hausnummer].map((t) => t.trim()).filter((t) => t !== '').join(' ');
  const ort = [o.plz, o.ort].map((t) => t.trim()).filter((t) => t !== '').join(' ');
  return [strasse, ort].filter((t) => t !== '').join(', ');
}

function einheitsname(e: Suchbestand['einheiten'][number]): string {
  const b = e.bezeichnung.trim();
  if (b !== '') return b;
  const nr = (e.wohnungsnummer ?? '').trim();
  return nr !== '' ? `Wohnung ${nr}` : 'Einheit ohne Bezeichnung';
}

type Mv = Suchbestand['mietverhaeltnisse'][number];

function standVon(m: Mv, heute: string): 'laufend' | 'kuenftig' | 'beendet' {
  if (m.ende !== null && m.ende < heute) return 'beendet';
  return m.beginn > heute ? 'kuenftig' : 'laufend';
}

/** Je Einheit die Mietverhaeltnisse, in denen gesucht wird, siehe Kopf. */
export function gesuchteMietverhaeltnisse(mvs: readonly Mv[], heute: string): Mv[] {
  const jeEinheit = new Map<string, Mv[]>();
  for (const m of mvs) jeEinheit.set(m.einheit_id, [...(jeEinheit.get(m.einheit_id) ?? []), m]);
  const ergebnis: Mv[] = [];
  for (const liste of jeEinheit.values()) {
    const offen = liste.filter((m) => standVon(m, heute) !== 'beendet');
    if (offen.length > 0) {
      ergebnis.push(...offen);
      continue;
    }
    const juengstes = liste.reduce((a, b) => (b.beginn > a.beginn ? b : a));
    ergebnis.push(juengstes);
  }
  return ergebnis;
}

const RANG: Record<Suchtreffer['art'], number> = { mieter: 0, einheit: 1, objekt: 2 };

/**
 * Die Treffer zu einer Eingabe: erst Mieter, dann Einheiten, dann Objekte,
 * innerhalb nach Objekt, Einheit und Name. Unter `SUCHE_AB_ZEICHEN` Zeichen
 * keine.
 */
export function suchtreffer(
  eingabe: string,
  bestand: Suchbestand,
  heute: string,
): { treffer: Suchtreffer[]; mehr: boolean } {
  const woerter = suchwoerter(eingabe);
  if (woerter.length === 0) return { treffer: [], mehr: false };

  const objekte = new Map(bestand.objekte.map((o) => [o.id, o]));
  const einheiten = new Map(bestand.einheiten.map((e) => [e.id, e]));
  const alle: Suchtreffer[] = [];

  const leer = { einheit_id: null, einheit: null, mieter: null, mietverhaeltnis_id: null, beginn: null, ende: null, stand: null };

  for (const o of bestand.objekte) {
    if (!passt(woerter, o.bezeichnung, o.strasse, o.hausnummer, o.ort)) continue;
    alle.push({ ...leer, art: 'objekt', objekt_id: o.id, objekt: o.bezeichnung, anschrift: anschriftzeile(o) });
  }

  for (const e of bestand.einheiten) {
    const o = objekte.get(e.objekt_id);
    if (!o || !passt(woerter, e.bezeichnung, e.wohnungsnummer)) continue;
    alle.push({
      ...leer, art: 'einheit', objekt_id: o.id, objekt: o.bezeichnung, anschrift: anschriftzeile(o),
      einheit_id: e.id, einheit: einheitsname(e),
    });
  }

  for (const m of gesuchteMietverhaeltnisse(bestand.mietverhaeltnisse, heute)) {
    const e = einheiten.get(m.einheit_id);
    const o = e ? objekte.get(e.objekt_id) : undefined;
    if (!e || !o || m.mieter.length === 0) continue;
    const namen = m.mieter.map((p) => `${p.vorname} ${p.nachname}`.trim()).filter((n) => n !== '');
    if (namen.length === 0 || !passt(woerter, ...namen)) continue;
    alle.push({
      art: 'mieter', objekt_id: o.id, objekt: o.bezeichnung, anschrift: anschriftzeile(o),
      einheit_id: e.id, einheit: einheitsname(e), mieter: namen.join(', '),
      mietverhaeltnis_id: m.id, beginn: m.beginn, ende: m.ende, stand: standVon(m, heute),
    });
  }

  alle.sort((a, b) =>
    RANG[a.art] - RANG[b.art]
    || a.objekt.localeCompare(b.objekt, 'de')
    || (a.einheit ?? '').localeCompare(b.einheit ?? '', 'de', { numeric: true })
    || (a.mieter ?? '').localeCompare(b.mieter ?? '', 'de'));

  return { treffer: alle.slice(0, SUCHE_HOECHSTENS), mehr: alle.length > SUCHE_HOECHSTENS };
}
