// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Die Anpassung anwenden: sie eintragen und die Mietstufen schreiben. Das
// `mietverhaeltnis_id` im Rumpf ist die Wahl des Vermieters aus den
// Vorschlaegen — sie ist der Grund, aus dem diese Route ueberhaupt getrennt
// von `.../anpassungsvorschlag` steht. Eine falsch zugeordnete Anpassung
// aendert die Miete eines fremden Mieters. ADR 0119.
//
// Seit ADR 0226 (Durchsicht vom 2026-09-30) traegt der Rumpf wahlweise auch
// `gilt_ab`, die drei neuen Betraege und `ohne_stufe`: das Schreiben ohne
// Stufe als erledigt vermerken. Geprueft wird das alles in
// lib/server/mietanpassung.ts, hier wird es nur weitergereicht.
//
// Seit ADR 0227 auch `von_hand`: ein Mietverhaeltnis, das der Vermieter selbst
// gewaehlt hat, weil die Belegseite keines vorschlaegt -- keines gefunden, oder
// das Schreiben gilt nach dem Ende des gefundenen; und `ohne_stufe` ohne
// `mietverhaeltnis_id`: das Schreiben unter seinem Objekt archivieren. Ob
// beides zulaessig ist, entscheidet lib/server/mietanpassung.ts.

import { wendeAnpassungAn } from '@/lib/server/mietanpassung';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const rumpf = await anfrage.json().catch(() => null) as
    { mietverhaeltnis_id?: unknown } | null;
  const gewaehlt = typeof rumpf?.mietverhaeltnis_id === 'string'
    ? rumpf.mietverhaeltnis_id : null;

  const { id } = await zusammenhang.params;
  const ergebnis = await wendeAnpassungAn(angemeldet, id, gewaehlt, rumpf);
  // Das Schreiben ist zu einer Stufe geworden oder ohne Stufe erledigt; beides
  // steht am Schreiben, mit Objekt, Mietverhaeltnis und Anpassung (null: ohne
  // Stufe). Derselbe Vermerk wie beim Vertrag. ADR 0226.
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'beleg.uebernommen',
      { art: 'beleg', id: ergebnis.beleg_id },
      {
        objekt_id: ergebnis.objekt_id,
        mietverhaeltnis_id: ergebnis.mietverhaeltnis_id,
        mietanpassung_id: ergebnis.mietanpassung_id,
        von_hand: ergebnis.von_hand,
      },
    );
  }
  // Das Eintragen ist gescheitert, und das Schreiben liess sich nicht
  // zuruecksetzen: es steht geprueft unter dem Objekt, ohne Stufe. Die Absage
  // sagt es; hier steht es am Schreiben. Zweite Durchsicht vom 2026-09-30.
  if (!ergebnis.ok && 'stehen_geblieben' in ergebnis) {
    await vermerke(angemeldet, 'beleg.unvollstaendig_zurueckgenommen', { art: 'beleg', id: ergebnis.stehen_geblieben.beleg_id }, {
      objekt_id: ergebnis.stehen_geblieben.objekt_id, mietverhaeltnis_id: gewaehlt,
    });
  }

  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
