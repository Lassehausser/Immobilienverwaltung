// Kostenzeilen vor dem Verteilen zusammenfassen. ADR 0371, die ADR 0347
// ersetzt.
//
// Eine Rechnung kommt als eine Kostenzeile je Zeile des Blattes herein (ADR
// 0261, Punkt 3): neun Einsaetze des Hausmeisterdienstes sind neun Zeilen.
// Einzeln verteilt und je Anteil abgeschnitten (ADR 0025) ergaeben sie je
// Wohnung 9 x 31,73 = 285,57 Euro, waehrend auf dem Blatt 856,80 Euro stehen
// und der Mieter 856,80 / 3 = 285,60 Euro nachrechnet. Deshalb gehen Zeilen,
// die zusammengehoeren, als **eine** Zeile in die Verteilung: ihre Betraege
// werden addiert, und erst die Summe wird verteilt.
//
// **Was zusammengehoert, sagt der Aufrufer** (`gruppeVon`): dieselbe
// Kostenart, gleich von welchem Lieferanten (ADR 0371; bis zum 2026-10-15
// nach ADR 0347 auch derselbe Lieferant). Beim Messdienst gilt das auch fuer
// Grund- und Verbrauchskosten derselben Kostenart: ihre Betraege je Wohnung
// werden addiert, und die Wohnung traegt die Summe, die der Messdienst ihr
// zuweist.
// Der Kern kennt keine Kostenarten (siehe `Serverzeile` in
// lib/server/abrechnung.ts). Was er selbst prueft, ist, ob sich die Zeilen
// ueberhaupt zusammen verteilen lassen: derselbe Schluessel und dieselbe
// Bezugsgroesse. Passt das nicht, bleiben sie getrennt, auch in derselben
// Gruppe.
//
// **Nur Addition, keine Division.** Betraege werden addiert, Betraege je
// Wohnung ebenso. Geteilt wird erst in umlage.ts und zeit.ts ueber geld.ts
// (Regel 1).
//
// AGENTS.md Regel 2: keine Abhaengigkeiten ausser den Nachbarmodulen.

import type { Kostenzeile } from './abrechnung';
import type { Nutzungsbetrag } from './zeit';

type Vorgabe = NonNullable<Kostenzeile['vorgabe']>;

/** Ein Wert in fester Form, ohne `undefined` und mit sortierten Schluesseln: zum Vergleichen. */
function kanonisch(wert: unknown): string {
  return JSON.stringify(wert ?? null, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).filter(([, w]) => w !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    : v));
}

/** Die Zeitraeume einer Wohnung als feste Zeichenkette, oder null ohne Zeitraeume. */
function zeitraeume(liste: readonly Nutzungsbetrag[] | undefined): string | null {
  if (!liste || liste.length === 0) return null;
  return liste.map((n) => `${n.von}|${n.bis}`).sort().join(',');
}

/**
 * Ob sich die Zeitraeume zweier Listen ganz decken oder gar nicht
 * beruehren: dann lassen sie sich zu einer Liste zusammenlegen, deren
 * Zeitraeume sich nicht ueberschneiden (ADR 0291). Teilweise ueberlappend
 * geht nicht.
 */
function zeitraeumeVereinbar(a: readonly Nutzungsbetrag[], b: readonly Nutzungsbetrag[]): boolean {
  return b.every((n) => a.some((x) => x.von === n.von && x.bis === n.bis)
    || a.every((x) => x.bis < n.von || n.bis < x.von));
}

/**
 * Ob zwei Zeilen des Messdienstes sich zusammen verteilen lassen: je Wohnung
 * dieselbe Form. Steht eine Wohnung in beiden, muss sie in beiden ohne
 * Nutzungszeitraum dastehen oder in beiden mit Zeitraeumen, die sich decken
 * oder nicht beruehren (ADR 0291, ADR 0509). Steht sie nur in einer, traegt
 * die andere fuer sie nichts bei.
 *
 * Getrennte Zeitraeume sind der Mieterwechsel mit je einer Einzelabrechnung
 * des Messdienstes je Nutzer: die Vormieterin bis zum 31.03., der Nachmieter
 * ab dem 01.04. Bis ADR 0509 blieben das zwei Zeilen derselben Kostenart,
 * und keine nannte die Kosten des Hauses (Testlauf vom 2026-11-16).
 */
function messdienstPasst(a: Vorgabe, b: Vorgabe): boolean {
  const je = (v: Vorgabe) => v.betraegeJeEinheit ?? {};
  const wohnungen = new Set([...Object.keys(je(a)), ...Object.keys(je(b))]);
  for (const id of wohnungen) {
    if (!(id in je(a)) || !(id in je(b))) continue;
    const za = a.betraegeJeNutzung?.[id] ?? [];
    const zb = b.betraegeJeNutzung?.[id] ?? [];
    if (zeitraeume(za) === zeitraeume(zb)) continue;
    if (za.length === 0 || zb.length === 0) return false;
    if (!zeitraeumeVereinbar(za, zb)) return false;
  }
  return true;
}

/** Ob sich `z` mit der schon gesammelten Zeile `sammel` zusammen verteilen laesst. */
function passt(sammel: Kostenzeile, z: Kostenzeile): boolean {
  if (sammel.schluessel !== z.schluessel) return false;
  // Ein Vorwegabzug haengt an der einzelnen Zeile; zusammengefasst wird davor.
  // Traegt eine Zeile schon einen, bleibt sie fuer sich.
  const mitAbzug = (k: Kostenzeile) => (k.vorwegabzugCent ?? 0) !== 0 || (k.vorwegabzuege ?? []).length > 0;
  if (mitAbzug(sammel) || mitAbzug(z)) return false;
  const a = sammel.vorgabe ?? {};
  const b = z.vorgabe ?? {};
  if (z.schluessel !== 'externe_abrechnung') return kanonisch(a) === kanonisch(b);
  if ((a.einheitId ?? null) !== (b.einheitId ?? null)) return false;
  return messdienstPasst(a, b);
}

/** Die Betraege je Wohnung und je Nutzungszeitraum zweier Zeilen des Messdienstes, addiert. */
function addiereMessdienst(a: Vorgabe, b: Vorgabe): Vorgabe {
  const jeEinheit: Record<string, number> = { ...(a.betraegeJeEinheit ?? {}) };
  for (const [id, cent] of Object.entries(b.betraegeJeEinheit ?? {})) jeEinheit[id] = (jeEinheit[id] ?? 0) + cent;

  const jeNutzung: Record<string, Nutzungsbetrag[]> = {};
  for (const [id, liste] of Object.entries(a.betraegeJeNutzung ?? {})) jeNutzung[id] = liste.map((n) => ({ ...n }));
  for (const [id, liste] of Object.entries(b.betraegeJeNutzung ?? {})) {
    const vorhanden = jeNutzung[id];
    if (!vorhanden || vorhanden.length === 0) {
      jeNutzung[id] = liste.map((n) => ({ ...n }));
      continue;
    }
    // Ein Zeitraum deckt sich mit einem vorhandenen oder beruehrt keinen,
    // das hat `messdienstPasst` geprueft (ADR 0509): gedeckt wird addiert,
    // getrennt angehaengt.
    for (const n of liste) {
      const gleich = vorhanden.find((x) => x.von === n.von && x.bis === n.bis);
      if (gleich) gleich.betragCent += n.betragCent;
      else vorhanden.push({ ...n });
    }
  }

  const hatNutzung = Object.values(jeNutzung).some((l) => l.length > 0);
  return {
    ...a,
    betraegeJeEinheit: jeEinheit,
    betraegeJeNutzung: a.betraegeJeNutzung !== undefined || b.betraegeJeNutzung !== undefined || hatNutzung
      ? jeNutzung
      : undefined,
  };
}

/**
 * Fasst die Kostenzeilen zusammen, die vor dem Verteilen eine sind. Rein.
 * ADR 0371.
 *
 * Zwei Zeilen werden eine, wenn `gruppeVon` fuer beide dasselbe sagt und sie
 * sich zusammen verteilen lassen: derselbe Schluessel und dieselbe
 * Bezugsgroesse. Dieselbe Bezugsgroesse heisst bei einer Direktzuordnung
 * dieselbe Wohnung, bei Verbrauch dieselben Mengen, beim Messdienst je Wohnung
 * dieselbe Form (ohne Zeitraum, oder dieselben Zeitraeume); nach Flaeche,
 * Wohnungen, Personen und Anteilen gibt es keine Vorgabe, die abweichen
 * koennte. Eine Zeile mit Vorwegabzug bleibt fuer sich: zusammengefasst wird
 * vor dem Abzug.
 *
 * Die zusammengefasste Zeile ist die erste ihrer Gruppe, mit der Summe der
 * Betraege, beim Messdienst den Summen je Wohnung und je Nutzungszeitraum,
 * und mit `zusammengefasstAus`: die Kennungen aller Zeilen, die eigene zuerst.
 * Eine Zeile, die allein bleibt, kommt unveraendert zurueck, ohne das Feld.
 * Die Reihenfolge ist die des ersten Auftretens.
 */
export function fasseKostenzeilenZusammen<Z extends Kostenzeile>(
  zeilen: readonly Z[],
  gruppeVon: (z: Z) => string,
): Z[] {
  const gesammelt: { gruppe: string; zeile: Z; ids: string[] }[] = [];
  for (const z of zeilen) {
    const gruppe = gruppeVon(z);
    const ziel = gesammelt.find((s) => s.gruppe === gruppe && passt(s.zeile, z));
    if (!ziel) {
      gesammelt.push({ gruppe, zeile: z, ids: [z.id] });
      continue;
    }
    const vorgabe = z.schluessel === 'externe_abrechnung'
      ? addiereMessdienst(ziel.zeile.vorgabe ?? {}, z.vorgabe ?? {})
      : ziel.zeile.vorgabe;
    // Die Lohnkosten wie die Betraege addiert (ADR 0379); traegt keine
    // der beiden welche, bleibt das Feld weg.
    const lohn = ziel.zeile.lohnkostenCent === undefined && z.lohnkostenCent === undefined
      ? undefined : (ziel.zeile.lohnkostenCent ?? 0) + (z.lohnkostenCent ?? 0);
    const lohnart = ziel.zeile.lohnart ?? z.lohnart;
    // Steckt eine der Zeilen im Messdienst (ADR 0403, Punkt 4), gilt das fuer
    // die zusammengefasste: lieber keine Lohnkosten als doppelte.
    const imMessdienst = [...new Set([...(ziel.zeile.lohnImMessdienst ?? []), ...(z.lohnImMessdienst ?? [])])];
    ziel.zeile = {
      ...ziel.zeile,
      betragCent: ziel.zeile.betragCent + z.betragCent,
      ...(vorgabe !== undefined ? { vorgabe } : {}),
      ...(lohn !== undefined ? { lohnkostenCent: lohn } : {}),
      ...(lohnart !== undefined ? { lohnart } : {}),
      ...(imMessdienst.length > 0 ? { lohnImMessdienst: imMessdienst } : {}),
    };
    ziel.ids.push(z.id);
  }
  return gesammelt.map((s) => (s.ids.length > 1 ? { ...s.zeile, zusammengefasstAus: s.ids } : s.zeile));
}
