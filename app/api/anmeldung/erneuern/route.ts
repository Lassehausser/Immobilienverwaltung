// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.
//
// Die Verlaengerung der Anmeldung. Sie traegt keine Sitzung im Kopf: sie ist
// der Weg, auf dem eine abgelaufene ersetzt wird. Was sie ausweist, ist der
// Erneuerungsschein aus der Anmeldung — einmal gueltig, danach verfallen.
//
// Kein Vermerk im Protokoll: eine Erneuerung ist keine Handlung des Nutzers,
// und sie kaeme jede Stunde.

import { alsErneuerung, erneuereSitzung } from '@/lib/server/anmeldung';
import { antwortFehler, absage } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const rumpf = await anfrage.json().catch(() => null);
  const schein = alsErneuerung(rumpf);
  if (!schein) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'erneuerung'), anfrage);
  }

  const antwort = await erneuereSitzung(schein);
  return antwort.ok ? Response.json(antwort, { status: 200 }) : antwortFehler(antwort, anfrage);
}
