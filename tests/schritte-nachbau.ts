// Fuer die Nachbauten des Clients: ein `rpc`, das die Schritte eines Zugs
// (lib/server/schreibplan.ts, Migration 0139) ueber `from()` des Nachbaus
// ausfuehrt. Keine Testdatei.
//
// Seit ADR 0397 schreibt `nimmBestaetigungZurueck` in einem Zug, also ueber
// `rpc` statt ueber `from().delete()` und `from().update()`. Die Nachbauten
// kennen nur `from()`. Dieser Helfer fuehrt dieselben Schritte dort aus, in
// derselben Reihenfolge und mit denselben Filtern, und zaehlt die Treffer wie
// die Datenbankfunktion. Was die Faelle pruefen -- was danach in den Tabellen
// steht --, bleibt damit unveraendert.
//
// Er rollt nichts zurueck. Die Faelle, die ihn brauchen, lassen keinen
// Schritt scheitern; dass ein Zug in der Datenbank ganz oder gar nicht
// schreibt, pruefen die Faelle in tests/isolation.test.ts gegen die echte.

import type { Schritt } from '@/lib/server/schreibplan';

type Kette = Record<string, (...a: unknown[]) => Kette> & PromiseLike<{ data: unknown; error: { message: string } | null }>;
type Nachbau = { from: (tabelle: string) => unknown };

function gefiltert(kette: Kette, wo: Record<string, unknown>): Kette {
  let k = kette;
  for (const [spalte, wert] of Object.entries(wo)) {
    if (Array.isArray(wert)) k = k.in(spalte, wert);
    else if (wert === null) k = k.is(spalte, null);
    else k = k.eq(spalte, wert);
  }
  return k;
}

/** Ein `rpc` fuer einen Nachbau, der `from()` kennt. */
export function rpcUeber(nachbau: Nachbau) {
  return async (_weg: string, args: { schritte: Schritt[] }) => {
    const zeilen: number[] = [];
    for (const [i, s] of args.schritte.entries()) {
      const tabelle = nachbau.from(s.tabelle) as Kette;
      const antwort = s.art === 'anlegen'
        ? await tabelle.insert(s.zeilen)
        : s.art === 'aendern'
          ? await gefiltert(tabelle.update(s.werte), s.wo as Record<string, unknown>)
          : await gefiltert(tabelle.delete(), s.wo as Record<string, unknown>);
      if (antwort.error) {
        return { data: { ok: false, schritt: i + 1, code: null, meldung: antwort.error.message }, error: null };
      }
      zeilen.push(s.art === 'anlegen' ? s.zeilen.length : Array.isArray(antwort.data) ? antwort.data.length : 0);
    }
    return { data: { ok: true, zeilen }, error: null };
  };
}
