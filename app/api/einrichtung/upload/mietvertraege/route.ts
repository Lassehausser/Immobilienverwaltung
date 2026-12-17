// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Dokumente der Station "Mietvertraege" nach Haus und Wohnung geordnet,
// in der Wohnung der neueste Vertrag zuerst, jedes Schreiben hinter seinem
// Vertrag, und fuer eine verlesene Strasse die Schreibweise der Mehrheit als
// Vorschlag. Die Oberflaeche zeigt die Ordnung an und bildet sie nicht.
// Legt nichts an und fragt kein Modell.
//
// Siehe ADR 0235, Issue #522.

import { vertragsordnung } from '@/lib/server/vertragsordnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const ergebnis = await vertragsordnung(angemeldet);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
