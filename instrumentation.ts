// Haken von Next bei jedem Fehler einer Anfrage. ADR 0514,
// Issue #1740.
//
// `onRequestError` ruft Next fuer jede Ausnahme, die eine Route, eine Seite
// oder eine Server-Aktion nicht selbst faengt. Was es damit tut, steht in
// lib/server/absturz.ts: eine Zeile auf der Konsole und, wenn die Anfrage ein
// Konto traegt, eine Zeile `anfrage.gescheitert` im Protokoll, die die
// naechtliche Zaehlung (.github/workflows/serverfehler.yml) mitzaehlt.
//
// Nur in Node: die Anwendung hat keinen Teil am Rand (kein `proxy.ts`), und
// der Client zur Datenbank soll dort auch nicht mitgebaut werden. Deshalb
// wird lib/server/absturz.ts erst hier geladen und nicht oben importiert.

import type { Instrumentation } from 'next';

//
// Der Import steht im Block der Bedingung, nicht hinter einem fruehen
// `return`: webpack setzt `NEXT_RUNTIME` fuer den Rand fest ein und laesst
// nur einen Zweig weg, der nie laeuft. Hinter einem `return` baute es
// lib/server/absturz.ts trotzdem fuer den Rand mit, und `next dev --webpack`
// (der Nachbau im Arbeitsbaum) brach an `node:fs/promises` ab.

export const onRequestError: Instrumentation.onRequestError = async (fehler, anfrage, ort) => {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { vermerkeAbsturz } = await import('./lib/server/absturz.ts');
    await vermerkeAbsturz(fehler, anfrage, ort);
  }
};
