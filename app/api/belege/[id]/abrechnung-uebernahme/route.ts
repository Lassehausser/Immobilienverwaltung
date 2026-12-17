// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Aus der bestaetigten eigenen Abrechnung werden Zeilen: der Kopf des Blattes
// und seine Kostenarten. **Keine Kostenzeile** — aus diesem Blatt darf nie eine
// entstehen (ADR 0040, ADR 0078, ADR 0098).
//
// Und **keine Umlagepraxis**: die entsteht erst, wenn alle Blaetter des Hauses
// vorliegen und der Vermieter die zusammengefasste Praxis bestaetigt. Dafuer
// gibt es eine eigene Route.
//
// POST und nicht PUT: es entsteht etwas, und es entsteht einmal. Ein zweiter
// Aufruf bekommt `bereits_bestaetigt` und legt nichts daneben.
//
// PATCH berichtigt einzelne gespeicherte Werte eines schon uebernommenen
// Blattes: Zeitraum, Vorauszahlung, Saldo, je Zeile die beiden Betraege. Was
// fehlt, bleibt; null leert. Es bestaetigt nichts. ADR 0240, Issue #529.
// Seit ADR 0263 (Issue #570) auch Haus und Wohnung; wechselt das Haus, faellt
// dort die Umlagepraxis aus diesem Blatt weg. Was das heisst, entscheidet
// `berichtigeAbrechnung`, nicht diese Route.
// Seit ADR 0309 (Issue #732) auch Kostenart und Schluessel einer Zeile, und
// eine fehlende Zeile wird von Hand nachgetragen; was dabei gewaehlt ist, gilt
// als Umlagepraxis des Objekts.
// Seit ADR 0391 (Issue #942) legt `objekt_id: null` die Abrechnung ins Archiv,
// und ein Objekt, zu dem die Anschrift nicht passt, verlangt beim POST wie beim
// PATCH `objekt_trotz_anschrift: true`.

import {
  berichtigeAbrechnung,
  rechnungenNachDerAbrechnung,
  uebernimmAbrechnung,
  type AbrechnungBerichtigung,
  type AbrechnungUebernahmeeingabe,
} from '@/lib/server/eigene-abrechnung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';
import { after } from 'next/server';

/**
 * Nach der Antwort: die wartenden Rechnungen des Hauses noch einmal ohne
 * Klick, denn die Abrechnung ist jetzt ihr Vorjahr (ADR 0525, Punkt 9).
 * Ausserhalb einer Anfrage wirft `after()`; dann laeuft nichts im
 * Hintergrund, wie in app/api/einrichtung/abschluss/route.ts.
 */
function danach(aufgabe: () => Promise<void>): void {
  try {
    after(aufgabe);
  } catch {
    // Ohne Anfrage kein Hintergrund.
  }
}

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as AbrechnungUebernahmeeingabe | null;
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await uebernimmAbrechnung(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'beleg.uebernommen',
      { art: 'beleg', id: ergebnis.beleg_id },
      {
        eigene_abrechnung_id: ergebnis.eigene_abrechnung_id,
        positionen: ergebnis.positionen,
        // Seit ADR 0206: falsch heisst ohne Karte, das Blatt ist ungeprueft.
        angesehen: ergebnis.angesehen ?? true,
      },
    );
    danach(() => rechnungenNachDerAbrechnung(angemeldet, [ergebnis.beleg_id]));
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}

export async function PATCH(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as AbrechnungBerichtigung | null;
  if (rumpf === null || typeof rumpf !== 'object' || Array.isArray(rumpf)) {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await berichtigeAbrechnung(angemeldet, id, rumpf);
  if (ergebnis.ok && ergebnis.geaendert.length) {
    danach(() => rechnungenNachDerAbrechnung(angemeldet, [ergebnis.beleg_id]));
    await vermerke(
      angemeldet,
      'beleg.berichtigt',
      { art: 'beleg', id: ergebnis.beleg_id },
      {
        eigene_abrechnung_id: ergebnis.eigene_abrechnung_id,
        felder: ergebnis.geaendert,
        ...(ergebnis.praxis_weggefallen !== undefined ? { praxis_weggefallen: ergebnis.praxis_weggefallen } : {}),
      },
    );
  }
  // Seit ADR 0391 legt `objekt_id: null` die Abrechnung ins Archiv.
  if (ergebnis.ok && ergebnis.im_archiv) {
    await vermerke(angemeldet, 'beleg.archiviert', { art: 'beleg', id: ergebnis.beleg_id }, {
      grund: 'kein_objekt', war_uebernommen: true, praxis_weggefallen: ergebnis.praxis_weggefallen ?? 0,
    });
  }
  if (ergebnis.ok && ergebnis.praxis && ergebnis.praxis.bestaetigt.length) {
    await vermerke(angemeldet, 'umlagepraxis.bestaetigt', { art: 'objekt', id: ergebnis.praxis.objekt_id }, {
      jahr: ergebnis.praxis.jahr, zeilen: ergebnis.praxis.bestaetigt.length, mit_beleg: ergebnis.beleg_id,
    });
  }
  return ergebnis.ok ? Response.json(ergebnis) : antwortFehler(ergebnis, anfrage);
}
