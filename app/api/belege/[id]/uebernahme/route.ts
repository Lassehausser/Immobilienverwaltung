// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Aus dem bestaetigten Vertragsvorschlag entstehen Haus, Wohnung und
// Mietverhaeltnis. Der Beleg wird dabei als vom Nutzer geprueft vermerkt, und
// das Mietverhaeltnis behaelt, aus welchem Blatt es kam.
//
// POST und nicht PUT: es entsteht etwas, und es entsteht einmal. Ein zweiter
// Aufruf bekommt `bereits_bestaetigt` und legt nichts daneben.
//
// Siehe ADR 0092 und ADR 0002.

import { uebernimmVertrag, type Uebernahmeeingabe } from '@/lib/server/uebernahme';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage, absage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';
import { after } from 'next/server';
import { legeVormieterSelbstAb } from '@/lib/server/vormieter-ablegen';
import { wendeSchreibenSelbstAn } from '@/lib/server/schreiben-selbst-anwenden';

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const rumpf = await anfrage.json().catch(() => null) as Uebernahmeeingabe | null;
  if (rumpf === null || typeof rumpf !== 'object') {
    return antwortFehler(absage('rumpf_ungueltig', 'anfrage_ungeformt', {}), anfrage);
  }

  const ergebnis = await uebernimmVertrag(angemeldet, id, rumpf);
  if (ergebnis.ok) {
    await vermerke(
      angemeldet,
      'beleg.uebernommen',
      { art: 'beleg', id: ergebnis.beleg_id },
      {
        objekt_id: ergebnis.objekt.id,
        einheit_id: ergebnis.einheit_id,
        mietverhaeltnis_id: ergebnis.mietverhaeltnis_id,
        // Seit ADR 0223: ein Ende aus einem Auszug, mit der Antwort des
        // Vermieters, bleibt von einem gelesenen Ende zu unterscheiden.
        auszug: ergebnis.auszug,
        auszug_noch_offen: ergebnis.auszug_noch_offen,
        // Seit ADR 0226: die mitbestaetigten Erhoehungen.
        mietanpassungen: ergebnis.mietanpassungen,
        // Seit ADR 0236: die Angaben zu ueberschriebenen Betraegen und die
        // Erhoehungen von Hand, die daraus entstanden sind. Seit ADR 0275
        // fehlt die Angabe meist: dann war es ein Lesefehler.
        ueberschrieben: rumpf.ueberschrieben ?? null,
        von_hand: ergebnis.von_hand,
        // Seit ADR 0206: falsch heisst ohne Pruefbildschirm, der Vertrag ist
        // ungeprueft.
        angesehen: ergebnis.angesehen,
      },
    );
    // Jedes mitbestaetigte Schreiben bekommt seinen eigenen Vermerk: aus ihm
    // ist eine Stufe geworden, oder es ist als Bestaetigung ohne Aenderung
    // abgehakt. ADR 0226.
    for (const e of ergebnis.mietanpassungen) {
      await vermerke(
        angemeldet,
        'beleg.uebernommen',
        { art: 'beleg', id: e.beleg_id },
        {
          mit_vertrag: ergebnis.beleg_id,
          objekt_id: ergebnis.objekt.id,
          mietverhaeltnis_id: ergebnis.mietverhaeltnis_id,
          mietanpassung_id: e.mietanpassung_id,
        },
      );
    }
    // Das neue Mietverhaeltnis kann der Nachfolger eines offenen Vertrags
    // sein, der damit vor der Grenze liegt (ADR 0336, Punkt 2).
    await legeVormieterSelbstAb(angemeldet);
    // Ein Schreiben, das erst dieses Mietverhaeltnis trifft, wendet die
    // Software jetzt an, wenn es klar gelesen ist (ADR 0407). Nach der
    // Antwort: die Einstufung dauert, und die Uebernahme steht schon.
    try {
      after(() => wendeSchreibenSelbstAn(angemeldet).then(() => undefined));
    } catch {
      /* Ausserhalb einer Anfrage: dann beim naechsten Lesen. */
    }
  }
  // Gescheitert, und der Rueckweg liess etwas stehen: das neue Objekt und
  // Schreiben darunter, als geprueft und ohne Stufe. Die Absage sagt es dem
  // Vermieter; hier steht es am Vertrag und an jedem Schreiben, damit es sich
  // spaeter nachlesen laesst. ADR 0226, zweite Durchsicht vom 2026-09-30.
  if (!ergebnis.ok && 'stehen_geblieben' in ergebnis) {
    const rest = ergebnis.stehen_geblieben;
    await vermerke(angemeldet, 'beleg.unvollstaendig_zurueckgenommen', { art: 'beleg', id: rest.beleg_id }, {
      objekt_id: rest.objekt_id, objekt_neu: rest.objekt_neu, schreiben: rest.schreiben,
    });
    for (const schreiben of rest.schreiben) {
      await vermerke(angemeldet, 'beleg.unvollstaendig_zurueckgenommen', { art: 'beleg', id: schreiben }, {
        mit_vertrag: rest.beleg_id, objekt_id: rest.objekt_id,
      });
    }
  }
  return ergebnis.ok ? Response.json(ergebnis, { status: 201 }) : antwortFehler(ergebnis, anfrage);
}
