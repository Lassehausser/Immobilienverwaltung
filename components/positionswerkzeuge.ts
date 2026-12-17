/* Karten, Entfernen mit „Rückgängig“ und „Zeilen zusammenfassen“ in der
   Rechnungsmaske (#1039, Punkte 1 und 7; Lasse, 2026-10-13).

   - Die Karte traegt den Namen der Sache statt der Zahl: Kostenart und
     Betrag, ohne Kostenart der Zeilenwortlaut, zuletzt „Position N“.
   - Entfernen ist rein lokal, bis uebernommen wird; „Rueckgaengig“ setzt die
     Karte an dieselbe Stelle zurueck (Muster wie #921, ein Hinweis je Karte).
   - Zusammenfassen rechnet nicht hier: die Regel und die Summe stehen im
     Kern (`fasseZeilenZusammen`, lib/zeilenzusammenfassung.ts, ADR 0375).
     Hier wird nur ausgewaehlt, welche Formularzeile wohin kommt, und der Satz
     zu jedem Trenngrund geschrieben. */

import { kostenart } from "@/lib/katalog";
import type { Trenngrund, Zeilenzusammenfassung } from "@/lib/rechnen";

/** Was eine Karte zum Benennen braucht. */
type Benennbar = { kostenart_code: string; betrag: string; wortlaut?: string | null };

/** Der Name einer Karte: „Gebäudereinigung · 95,20 €“, sonst der Wortlaut der Zeile, zuletzt „Position N“. */
export function kartenname(p: Benennbar, nr: number): string {
  const art = p.kostenart_code ? kostenart(p.kostenart_code)?.bezeichnung ?? null : null;
  const betrag = p.betrag.trim() ? ` · ${p.betrag.trim()} €` : "";
  if (art) return `${art}${betrag}`;
  if (p.wortlaut?.trim()) return `${p.wortlaut.trim()}${betrag}`;
  return `Position ${nr}`;
}

/** Eine entfernte Karte, solange sie sich zurueckholen laesst. */
export type Entfernte<T> = { karte: T; stelle: number; name: string };

/** Die Liste ohne die Karte mit diesem Schluessel, und was zum Zurueckholen gebraucht wird. */
export function ohneKarte<T extends { schluessel: string }>(liste: readonly T[], schluessel: string, name: (k: T, i: number) => string): { liste: T[]; entfernt: Entfernte<T> | null } {
  const stelle = liste.findIndex((k) => k.schluessel === schluessel);
  if (stelle < 0) return { liste: [...liste], entfernt: null };
  return { liste: liste.filter((_, i) => i !== stelle), entfernt: { karte: liste[stelle], stelle, name: name(liste[stelle], stelle + 1) } };
}

/** Was eine Karte beim Entfernen weitergeben kann (#1602, Punkt 3). */
type Weitergebbar = { von: string; bis: string; lohnkosten?: string };

/**
 * Die Liste nach dem Entfernen einer Karte, mit dem, was sonst verloren
 * ginge (#1602, Punkt 3; Testlauf 2026-11-09): Leistungsdatum und Lohnkosten
 * der entfernten Karte gehen an die erste verbleibende, aber nur in Felder,
 * die dort leer sind. Nichts wird zusammengezaehlt und nichts ueberschrieben;
 * steht dort schon ein Wert, bleibt er.
 */
export function nachEntfernen<T extends Weitergebbar>(liste: readonly T[], entfernt: T | null): T[] {
  if (entfernt === null || liste.length === 0) return [...liste];
  const [erste, ...rest] = liste;
  const leer = (s: string | undefined) => (s ?? "").trim() === "";
  return [{
    ...erste,
    ...(leer(erste.von) && !leer(entfernt.von) ? { von: entfernt.von } : {}),
    ...(leer(erste.bis) && !leer(entfernt.bis) ? { bis: entfernt.bis } : {}),
    ...(leer(erste.lohnkosten) && !leer(entfernt.lohnkosten) ? { lohnkosten: entfernt.lohnkosten } : {}),
  }, ...rest];
}

/** Die Karte zurueck an ihre Stelle; ist die Liste inzwischen kuerzer, ans Ende. */
export function mitKarte<T>(liste: readonly T[], e: Entfernte<T>): T[] {
  const stelle = Math.min(e.stelle, liste.length);
  return [...liste.slice(0, stelle), e.karte, ...liste.slice(stelle)];
}

/** Wie lange der Hinweis „… entfernt – Rückgängig“ steht, wie bei den Dokumenten (#921). */
export const RUECKGAENGIG_MS = 10_000;

/**
 * Die Formularzeilen nach dem Zusammenfassen. Eine zusammengefasste Zeile
 * entsteht neu aus dem Ergebnis des Kerns (`neu`), alle anderen bleiben die
 * Formularzeile, die sie waren, damit nichts von ihr verloren geht.
 */
export function nachZusammenfassen<T, E>(
  formular: readonly T[],
  ergebnis: { zeilen: readonly E[]; zusammengefasst: Zeilenzusammenfassung["zusammengefasst"] },
  neu: (zeile: E, bezeichnung: string | null, erste: T) => T,
): T[] {
  const ersteVon = new Map(ergebnis.zusammengefasst.map((z) => [z.aus[0], z]));
  const weg = new Set(ergebnis.zusammengefasst.flatMap((z) => z.aus.slice(1)));
  const raus: T[] = [];
  formular.forEach((f, i) => {
    if (weg.has(i)) return;
    const z = ersteVon.get(i);
    raus.push(z ? neu(ergebnis.zeilen[z.stelle], z.bezeichnung, f) : f);
  });
  return raus;
}

/** Ob der Knopf etwas zu tun haette: mindestens zwei Zeilen derselben Kostenart. */
export function zusammenfassbar(liste: readonly { kostenart_code: string }[]): boolean {
  const gesehen = new Set<string>();
  for (const p of liste) {
    if (!p.kostenart_code) continue;
    if (gesehen.has(p.kostenart_code)) return true;
    gesehen.add(p.kostenart_code);
  }
  return false;
}

/* Ein Satz je Trenngrund. PLATZHALTER: Wortlaut der Meldungsdurchsicht
   (ADR 0334: Gegenstand nennen, kein „Bitte“). */
export const TRENNGRUND_SATZ: Record<Trenngrund, string> = {
  ohne_kostenart: "Ohne Kostenart geht die Zeile nicht mit.",
  anderer_schluessel: "Sie wird anders verteilt als die übrigen dieser Kostenart.",
  anderes_abrechnungsjahr: "Ihr Leistungszeitraum fällt in ein anderes Abrechnungsjahr.",
  ohne_leistungszeitraum: "Ohne Leistungszeitraum ist das Abrechnungsjahr unbekannt.",
  ohne_betrag: "Ohne Betrag gibt es keine Summe.",
};

