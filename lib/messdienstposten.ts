// Eine Rechnung, die schon in der Heizkostenabrechnung steht, zaehlt einmal.
// ADR 0372, Issues #1066 und #1099.
//
// Die Messdienstabrechnung fuehrt in ihrer Aufstellung der Kosten Posten wie
// „Kaminfeger Abgaswegeprüfung … 140,25 €“ und hat sie schon auf die Wohnungen
// verteilt. Hat der Vermieter dieselbe Rechnung des Schornsteinfegers auch
// selbst hochgeladen und bestaetigt, legte die Abrechnung sie ein zweites Mal
// um. Im Lauf vom 2026-10-12 hat das niemand im System bemerkt.
//
// Entschieden von Lasse am 2026-10-15: **wie ADR 0259, der Messdienst hat
// Vorrang.** Die Kostenzeile bleibt gespeichert und geht nicht in die
// Abrechnung ein; der Vermieter sieht es und kann sie doch umlegen.
//
// Nachgetragen von Lasse am selben Tag (ADR 0376): kommt fuer einen Posten
// mehr als eine Zeile in Frage, wird keine still ausgelassen. Alle bleiben in
// der Abrechnung, und der Vermieter waehlt die eine, die nicht umgelegt wird.
//
// Hier steht nur die Regel: welche Posten eine Messdienstabrechnung traegt,
// und welche Kostenzeilen in einem davon stecken. Rein, ohne Datenbank und
// ohne Uhr. Welche Belege zaehlen, sagt der Aufrufer (`zeilenDerAbrechnung` in
// lib/server/abrechnung.ts, nach derselben Regel wie ADR 0259 Punkt 4).
//
// **Verglichen wird im Code, kein Modell entscheidet** (Regel 3). Das Modell
// hat Bezeichnung und Betrag abgeschrieben; welche Kostenart ein Posten traegt,
// sagt die Wortliste der Zuordnung, und ob er dieselben Kosten meint, der
// Betrag in ganzen Cent. Das Datum zaehlt nicht (ADR 0372, Punkt 3): der
// Messdienst rechnet oft Monate nach der Rechnung ab.
//
// Nur am Server zu benutzen, weil die Wortliste nicht in den Browser gehoert
// (ADR 0146). lib/abrechnung/ bleibt unberuehrt.

import { deuteKostenart, vergleichsform } from './beleg/zuordnung.ts';
import { betragVomBlattZuCent } from './geld-text.ts';

/** Ein Posten der Aufstellung einer Messdienstabrechnung, mit erkannter Kostenart. */
export type Messdienstposten = {
  /** Die Messdienstabrechnung, auf der er steht. */
  belegId: string;
  /** Die Bezeichnung vom Blatt, wie gelesen. */
  bezeichnung: string;
  /** Der Betrag fuer die ganze Liegenschaft, in Cent. */
  cent: number;
  kostenartCode: string;
};

/** Ein Posten, wie ihn das Lesen ablegt (`gesamtkosten`, `gesamtkosten_posten`). */
type GelesenerPosten = { kostenart_text?: unknown; bezeichnung?: unknown; betrag?: unknown };

function liste(wert: unknown): GelesenerPosten[] {
  return Array.isArray(wert) ? (wert.filter((x) => x !== null && typeof x === 'object') as GelesenerPosten[]) : [];
}

/**
 * Die Posten einer Messdienstabrechnung aus ihrer Lesung, in der Reihenfolge
 * des Blattes: zuerst die Gesamtkosten je Kostenart, dann ihre Unterposten,
 * darunter die Heiznebenkosten und die gesondert verteilten Ausgaben (ADR
 * 0372, Punkt 1). Aus einem Posten entsteht nie eine Kostenzeile; er wird nur
 * verglichen.
 *
 * Ein Posten ohne erkannte Kostenart vergleicht mit nichts (Punkt 2) und
 * steht nicht in der Liste, ebenso einer ohne lesbaren Betrag oder mit einem
 * Betrag von null oder darunter. Steht derselbe Posten mit demselben Betrag
 * unter den Gesamtkosten und den Unterposten, zaehlt er einmal, wie in
 * lib/abrechnungsdienst.ts.
 */
export function postenDerMessdienstabrechnung(belegId: string, gelesen: unknown): Messdienstposten[] {
  const g = (gelesen !== null && typeof gelesen === 'object' ? gelesen : {}) as Record<string, unknown>;
  const posten: Messdienstposten[] = [];
  const nimm = (bezeichnung: unknown, betrag: unknown) => {
    if (typeof bezeichnung !== 'string' || bezeichnung.trim() === '') return;
    const cent = betragVomBlattZuCent(typeof betrag === 'string' ? betrag : null);
    if (cent === null || cent <= 0) return;
    const code = deuteKostenart(bezeichnung).code;
    if (code === null) return;
    const name = bezeichnung.trim();
    if (posten.some((p) => p.cent === cent && vergleichsform(p.bezeichnung) === vergleichsform(name))) return;
    posten.push({ belegId, bezeichnung: name, cent, kostenartCode: code });
  };
  for (const p of liste(g.gesamtkosten)) nimm(p.kostenart_text, p.betrag);
  for (const p of liste(g.gesamtkosten_posten)) nimm(p.bezeichnung, p.betrag);
  return posten;
}

/** Eine bestaetigte Kostenzeile, soweit die Regel sie braucht. */
export type Vergleichszeile = {
  id: string;
  belegId: string;
  /** Die geltende Art des Belegs (ADR 0234). */
  belegart: string | null;
  kostenartCode: string;
  /** Der Betrag der Zeile, wie gespeichert, in Cent. */
  betragCent: number;
  /** Wann der Vermieter gesagt hat, sie doch umzulegen; null, wenn nicht. */
  dochUmlegenAm: string | null;
  /**
   * Wann der Vermieter im Zweifelsfall diese Zeile als die gewaehlt hat, die
   * nicht umgelegt wird (ADR 0376); null, wenn nicht.
   */
  nichtUmlegenAm: string | null;
};

/**
 * Der Zweifelsfall (ADR 0376): fuer denselben Posten gibt es mehr als einen
 * Kandidaten, also mehrere einzelne Zeilen mit seinem Betrag, oder eine
 * einzelne und daneben die Summe.
 */
export type Zweifel = {
  /** Die anderen Kostenzeilen, die fuer denselben Posten in Frage kommen. */
  andere: string[];
  /**
   * Null: noch nicht gewaehlt, die Zeile geht in die Abrechnung ein. Gesetzt:
   * der Vermieter hat diese Zeile gewaehlt, sie bleibt draussen wie im
   * eindeutigen Fall, und die anderen gelten als nicht enthalten.
   */
  nichtUmlegenAm: string | null;
};

/** Eine Kostenzeile, die schon in einem Posten einer Messdienstabrechnung steckt oder stecken kann. */
export type ImMessdienst = {
  positionId: string;
  belegId: string;
  /** Die Messdienstabrechnung, die dieselben Kosten traegt. */
  messdienstBelegId: string;
  posten: { bezeichnung: string; cent: number };
  /**
   * Ob erst die Summe aller Kostenzeilen dieser Kostenart den Posten ergibt
   * (Punkt 3, zweiter Strich), und nicht die Zeile allein.
   */
  ueberSumme: boolean;
  /**
   * Die Antwort „doch umlegen“ (Punkt 7), nur im eindeutigen Fall. Null: die
   * Zeile bleibt aus der Abrechnung. Gesetzt: sie geht ein, und genannt wird
   * sie trotzdem, damit die Antwort zu sehen ist und sich zuruecknehmen laesst.
   */
  dochUmlegenAm: string | null;
  /** Null im eindeutigen Fall. */
  zweifel: Zweifel | null;
};

/**
 * Ob eine erkannte Zeile aus der Abrechnung bleibt: im eindeutigen Fall ohne
 * die Antwort „doch umlegen“, im Zweifelsfall nur die gewaehlte.
 */
export function bleibtDraussen(m: Pick<ImMessdienst, 'dochUmlegenAm' | 'zweifel'>): boolean {
  return m.zweifel === null ? m.dochUmlegenAm === null : m.zweifel.nichtUmlegenAm !== null;
}

/**
 * Welche Kostenzeilen in einem Posten der Messdienstabrechnungen stecken.
 * ADR 0372, Punkt 3, und ADR 0376 fuer den Zweifelsfall.
 *
 * Je Posten, in der Reihenfolge der Eingabe, sind Kandidaten
 *
 * - jede einzelne Kostenzeile mit derselben Kostenart, deren Betrag dem
 *   Posten auf den Cent gleicht, und
 * - die Summe aller Kostenzeilen dieser Kostenart, wenn es mindestens zwei
 *   sind und sie dem Posten auf den Cent gleicht; dann zusammen.
 *
 * **Ein Kandidat:** eindeutig, seine Zeilen gelten als enthalten (ADR 0372).
 * **Mehrere:** ein Posten deckt seinen Betrag hoechstens einmal, und welche
 * Zeile es ist, waere geraten (Lasse, 2026-10-15). Dann wird keine still
 * ausgelassen: jede traegt den Zweifel mit den anderen, bis der Vermieter eine
 * waehlt (`nichtUmlegenAm`). Danach bleibt die gewaehlte draussen, und die
 * anderen gelten fuer diesen Posten als nicht enthalten.
 *
 * Eine Zeile, die ein frueherer Posten schon deckt, steht fuer die spaeteren
 * nicht mehr zur Wahl, auch nicht in deren Summe. Eine Zeile nennt den ersten
 * Posten, fuer den sie in Frage kommt.
 *
 * Verglichen werden nur Kostenzeilen von Belegen, die keine
 * Messdienstabrechnung sind: deren eigene Kostenzeilen (ADR 0301) sind die
 * verteilten Kosten selbst. Ein Datum zaehlt nicht.
 *
 * Die Antwort „doch umlegen“ aendert nicht, was erkannt wird, nur was daraus
 * folgt (`bleibtDraussen`): eine Zeile, die der Vermieter umlegt, bleibt in der
 * Summe, sonst kaeme mit ihrer Antwort die andere Haelfte derselben Rechnung
 * zurueck.
 *
 * Welche Zeilen und Posten hineingehen, sagt der Aufrufer: nur bestaetigte,
 * nur desselben Objekts, und nur von Belegen, die in diesem
 * Abrechnungszeitraum selbst zaehlen. Ohne Posten bleibt jede Zeile, wie sie
 * ist. Die Ausgabe steht in der Reihenfolge der Zeilen.
 */
export function imMessdienstEnthalten(
  zeilen: readonly Vergleichszeile[],
  posten: readonly Messdienstposten[],
): ImMessdienst[] {
  if (posten.length === 0) return [];
  const rechnungen = zeilen.filter((z) => z.belegart !== 'messdienstabrechnung' && z.kostenartCode !== '');
  const treffer = new Map<string, Omit<ImMessdienst, 'positionId' | 'belegId' | 'dochUmlegenAm'>>();
  /** Zeilen, die ein Posten schon deckt. */
  const gedeckt = new Set<string>();
  const halte = (z: Vergleichszeile, p: Messdienstposten, ueberSumme: boolean, zweifel: Zweifel | null) => {
    if (treffer.has(z.id)) return;
    treffer.set(z.id, { messdienstBelegId: p.belegId, posten: { bezeichnung: p.bezeichnung, cent: p.cent }, ueberSumme, zweifel });
  };

  for (const p of posten) {
    const frei = rechnungen.filter((z) => z.kostenartCode === p.kostenartCode && !gedeckt.has(z.id));
    const kandidaten = frei.filter((z) => z.betragCent === p.cent).map((z) => ({ zeilen: [z], ueberSumme: false }));
    // Eine Summe ganzer Cent, keine Division (Regel 1).
    if (frei.length >= 2 && frei.reduce((n, z) => n + z.betragCent, 0) === p.cent) {
      kandidaten.push({ zeilen: frei, ueberSumme: true });
    }
    if (kandidaten.length === 0) continue;

    if (kandidaten.length === 1) {
      for (const z of kandidaten[0].zeilen) {
        halte(z, p, kandidaten[0].ueberSumme, null);
        gedeckt.add(z.id);
      }
      continue;
    }

    const alle = [...new Set(kandidaten.flatMap((k) => k.zeilen))];
    const ueberSumme = (z: Vergleichszeile) => !kandidaten.some((k) => !k.ueberSumme && k.zeilen[0] === z);
    const andere = (z: Vergleichszeile) => alle.filter((x) => x !== z).map((x) => x.id);
    const gewaehlt = alle.filter((z) => z.nichtUmlegenAm !== null);
    if (gewaehlt.length > 0) {
      for (const z of gewaehlt) {
        halte(z, p, ueberSumme(z), { andere: andere(z), nichtUmlegenAm: z.nichtUmlegenAm });
        gedeckt.add(z.id);
      }
      continue;
    }
    for (const z of alle) halte(z, p, ueberSumme(z), { andere: andere(z), nichtUmlegenAm: null });
  }

  return rechnungen.flatMap((z) => {
    const t = treffer.get(z.id);
    return t ? [{ positionId: z.id, belegId: z.belegId, ...t, dochUmlegenAm: z.dochUmlegenAm }] : [];
  });
}
