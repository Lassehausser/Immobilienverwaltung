// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Steht eine Anschrift schon im Bestand, auch anders geschrieben oder bis auf
// Lesefehler? Fuer die Warnung beim Anlegen eines Objekts (ADR 0147), nach der
// einen Regel fuer Anschriften (ADR 0228). Legt nichts an und sperrt nichts.
//
// POST und nicht GET: die Anschrift steht im Rumpf und nie in der
// Adresszeile, wo sie in Protokollen und im Verlauf des Browsers landete.
//
// Die Laenge je Feld begrenzt lib/server/stammdaten.ts (`pruefeAnschriftsfrage`:
// Strasse und Ort 200, Hausnummer 20, Postleitzahl 10 Zeichen); ein zu langes
// Feld antwortet wie ein ungueltiger Rumpf (`rumpf_ungueltig`, 422).

import { aehnlicheAnschriftenImBestand, type Anschriftsfrage } from '@/lib/server/stammdaten';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null);
  if (!rumpf || typeof rumpf !== 'object' || Array.isArray(rumpf)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await aehnlicheAnschriftenImBestand(angemeldet, rumpf as Anschriftsfrage);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
