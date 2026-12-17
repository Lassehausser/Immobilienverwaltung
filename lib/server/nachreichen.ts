// Eine fehlende Seite am Dokument selbst nachreichen. ADR 0446, Punkt 11,
// Issue #1464.
//
// Bis hierher lud der Vermieter die Seite im allgemeinen Upload hoch und
// verband sie danach von Hand; von selbst fand sie ihr Dokument nie, und aus
// einem anderen Schritt liess sie sich gar nicht anhaengen (#1461). Hier steht
// das Ziel fest, bevor die Datei da ist: nichts wird zugeordnet.
//
// Drei Schritte, in dieser Reihenfolge:
//
//   1. **Ablegen** wie jedes Hochladen (`nimmBelegAn`), aber im Schritt und
//      beim Haus des Dokuments und mit `VON_HAND_GELOEST`: bis zum Anhaengen
//      fasst die Seite kein Zusammenfuegen und kein Anhaengen beim Lesen an.
//   2. **Lesen** mit dem Fragebogen des Dokuments. Erst damit kennt die Reihe
//      ihre gedruckte Seitenzahl, und eine fehlende Seite 4 kommt zwischen 3
//      und 5 statt ans Ende. Scheitert es, geht es trotzdem weiter: die Seite
//      kommt ans Ende, und `nachzulesen` sagt der Oberflaeche, dass sie am Kopf
//      lesen laesst, wie nach jedem Verbinden.
//   3. **Anhaengen** ueber das Verbinden von Hand (`verbindeVonHand`), mit
//      allem, was dort gilt: Reihe, Hinweise, `NACHGEREICHT` an einem
//      uebernommenen Kopf, Vermerk.
//
// Scheitert Schritt 3, steht die Seite als eigenes Dokument in der Ablage, und
// der Vermieter kann sie dort von Hand verbinden oder entfernen. Weggeworfen
// wird nichts, was hochgeladen ist.

import { nimmBelegAn, type Nacharbeit } from './belege.ts';
import { kopfZumNachreichen, liesMitDemFragebogenDesKopfes, verbindeVonHand, type Zusammenfuegevermerk } from './zusammenfuegen.ts';
import { VON_HAND_GELOEST } from '../beleg/zusammenfuegen.ts';
import { schliesseNachtragOhneNeues } from './nachtrag.ts';
import type { Angemeldet } from './supabase.ts';
import type { Fehler, SeiteNachgereicht } from '../vertrag.ts';

/** `POST /api/belege/[id]/nachreichen`. ADR 0446, Punkt 11. */
export async function reicheSeiteNach(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: { daten: Uint8Array; dateiname: string },
  nachher: Nacharbeit,
  vermerk: Zusammenfuegevermerk,
): Promise<SeiteNachgereicht | (Fehler & {
  /** Abgelegt, aber nicht angehaengt: das Blatt steht fuer sich in der Ablage. */
  beleg_id?: string;
})> {
  // Vor dem Ablegen: eine Datei fuer ein Dokument, das sie nicht nimmt, laege
  // sonst als eigenes Dokument herum.
  const ziel = await kopfZumNachreichen(angemeldet, belegId);
  if (!ziel.ok) return ziel;
  const { kopf } = ziel;

  const angenommen = await nimmBelegAn(angemeldet, {
    ...eingang,
    objektId: kopf.objekt_id,
    art: kopf.erklaerte_art,
    anschlussGrund: VON_HAND_GELOEST,
  }, nachher);
  if (!angenommen.ok) return angenommen;

  const gelesen = await liesMitDemFragebogenDesKopfes(angemeldet, kopf.id, angenommen.beleg_id);
  if (!gelesen.ok) console.error(`Nachreichen ${kopf.id}: ${gelesen.grund}`);

  const verbunden = await verbindeVonHand(angemeldet, kopf.id, { mit: angenommen.beleg_id }, vermerk);
  // Die Seite liegt dann fuer sich in der Ablage; die Kennung sagt, welche.
  if (!verbunden.ok) return { ...verbunden, beleg_id: angenommen.beleg_id };
  // Nichts Neues, keine Frage: erst wenn fertig gelesen ist, laesst sich das sagen.
  if (verbunden.nachgereicht && !verbunden.nachzulesen) await schliesseNachtragOhneNeues(angemeldet, kopf.id);
  return {
    ...verbunden,
    beleg_id: angenommen.beleg_id,
    gelesen: gelesen.ok,
    dieselbe_datei: angenommen.dieselbe_datei ?? null,
  };
}
