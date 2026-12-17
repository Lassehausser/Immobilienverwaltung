// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Das hier ist der Schritt aus Regel 8. Er hat eine eigene Route, damit er
// nicht nebenbei mitgesetzt werden kann.
//
// Mit `fingerabdruck` darf `[id]` auch `objekt:jahr` sein; freigegeben wird
// dann nur, was der Vermieter gesehen hat. Ohne ihn seit dem 2026-10-06 abgelehnt. ADR 0231, #701.
//
// Der Vermerk im Protokoll nennt seit ADR 0315 die Rechnungen, die mit der
// Freigabe geprueft sind, und die Belege, ohne die abgerechnet ist.

import { gibFrei, standFuerHandlung, type Freigabe } from '@/lib/server/schnappschuss';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as { status?: unknown; fingerabdruck?: unknown } | null;
  const neu = rumpf?.status;
  if (neu !== 'geprueft' && neu !== 'versendet' && neu !== 'ersetzt') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'status'), anfrage);
  }
  const abdruck = rumpf?.fingerabdruck;
  if (abdruck !== undefined && typeof abdruck !== 'string') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'fingerabdruck'), anfrage);
  }

  const stand = await standFuerHandlung(angemeldet, id, abdruck);
  if (!stand.ok) return antwortFehler(stand, anfrage);
  const fest = stand.festgehalten;
  if (fest && !fest.beibehalten) {
    await vermerke(angemeldet, 'abrechnung.festgehalten', { art: 'abrechnung', id: fest.abrechnung_id }, {
      objekt_id: fest.objekt_id, jahr: fest.jahr, positionen: fest.positionen,
    });
  }

  const ergebnis = await gibFrei(angemeldet, stand.abrechnung_id, neu as Freigabe);
  // Regel 8: der Uebergang zu geprueft ist immer eine Nutzerhandlung. Genau
  // deshalb steht er im Protokoll, und zwar mit dem Zustand, in den er ging.
  // Seit ADR 0315 dazu, beim Uebergang nach geprueft: welche ohne Karte
  // uebernommenen Rechnungen damit geprueft sind und ohne welche noch zu
  // pruefenden Belege abgerechnet ist. Nur Kennungen.
  if (ergebnis.ok) {
    await vermerke(angemeldet, 'abrechnung.freigegeben', { art: 'abrechnung', id: stand.abrechnung_id }, {
      status: neu,
      ...('rechnungen_geprueft' in ergebnis && ergebnis.rechnungen_geprueft !== undefined
        ? { rechnungen_geprueft: ergebnis.rechnungen_geprueft } : {}),
      ...('ohne_belege' in ergebnis && ergebnis.ohne_belege !== undefined
        ? { ohne_belege: ergebnis.ohne_belege } : {}),
    });
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
