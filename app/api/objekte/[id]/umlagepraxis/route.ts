// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Was fuer dieses Haus **gilt**, und nicht, was die Blaetter vorschlagen.
//
// Der Unterschied zur Route ein Verzeichnis tiefer ist der ganze Zweck: jene
// liest die bestaetigten Abrechnungsblaetter eines Jahres und schlaegt daraus
// eine Praxis vor, diese liest die bestaetigte Praxis selbst. Bis zum
// 2026-09-20 gab es fuer die zweite Frage keinen Zugang — `geltendePraxis()`
// stand, war aber nur innerhalb des Servers erreichbar, und die Objektseite
// konnte nicht zeigen, was der Vermieter selbst entschieden hat.
//
// Das Jahr steht im Abfrageteil und nicht im Pfad, und es ist freiwillig:
// "was gilt" ist die haeufige Frage, "was galt 2023" die seltene. Welches Jahr
// die Antwort genommen hat, sagt sie selbst.
//
// Seit ADR 0254 dazu je Kostenart die Vorlage des Verteilerschluessels; mit
// `?beleg=` auch fuer Heizung und Warmwasser einer Messdienstabrechnung.
//
// Siehe Issue #115 und ADR 0146.

import { praxisstand } from '@/lib/server/eigene-abrechnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;

  const roh = new URL(anfrage.url).searchParams.get('jahr');
  if (roh !== null && !/^\d{4}$/.test(roh)) {
    return antwortFehler(absage('rumpf_ungueltig', 'kein_jahr', { jahr: roh }, 'jahr'), anfrage);
  }

  // Der Beleg, auf dem vorbelegt wird, freiwillig (ADR 0254): nur fuer
  // Heizung und Warmwasser einer Messdienstabrechnung von Belang.
  const beleg = new URL(anfrage.url).searchParams.get('beleg');
  const ergebnis = await praxisstand(angemeldet, id, roh === null ? undefined : Number(roh), beleg ?? undefined);
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
