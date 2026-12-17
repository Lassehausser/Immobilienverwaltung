// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Eine fehlende Seite am Dokument selbst nachreichen, als Formular mit
// `datei`. Der Server legt sie ab, liest sie mit dem Fragebogen des Dokuments
// und haengt sie an ihrer Seitenzahl ein. ADR 0446, Punkt 11, Issue #1464.
//
// Die Antwort ist die des Verbindens von Hand, dazu das neue Blatt. Sagt sie
// `nachzulesen`, stoesst die Oberflaeche `POST /api/belege/[kopf]/auslesen`
// an, bis `noch_nachzulesen` null ist.

import { after } from 'next/server';
import { belegformular, bereinigterDateiname, type Nacharbeit } from '@/lib/server/belege';
import { reicheSeiteNach } from '@/lib/server/nachreichen';
import { absage, antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';
import { vermerke } from '@/lib/server/protokoll';

/** Lesen in der Anfrage, wie in der Lese-Route. */
export const maxDuration = 300;

/** Die Anzeigefassung nach der Antwort, wie beim Hochladen (ADR 0138). */
const nachDerAntwort: Nacharbeit = (aufgabe) => {
  try {
    after(aufgabe);
  } catch {
    return aufgabe();
  }
};

export async function POST(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);
  const { id } = await zusammenhang.params;

  // Die Groesse wird geprueft, bevor der Rumpf gelesen ist (ADR 0298).
  const gelesen = await belegformular(anfrage);
  if (!gelesen.ok) return antwortFehler(gelesen, anfrage);
  const datei = gelesen.formular.get('datei');
  if (!(datei instanceof File)) {
    return antwortFehler(absage('rumpf_ungueltig', 'angaben_unvollstaendig', {}, 'datei'), anfrage);
  }
  const dateiname = bereinigterDateiname(datei.name);

  const ergebnis = await reicheSeiteNach(
    angemeldet, id, { daten: new Uint8Array(await datei.arrayBuffer()), dateiname }, nachDerAntwort,
    (einzelheiten) => vermerke(angemeldet, 'stapel.von_hand_verbunden', { art: 'beleg', id }, { ...einzelheiten, nachreichen: true }),
  );
  if (!ergebnis.ok) return antwortFehler(ergebnis, anfrage);
  await vermerke(angemeldet, 'beleg.hochgeladen', { art: 'beleg', id: ergebnis.beleg_id }, {
    dateiname, groesse_bytes: datei.size, nachgereicht_an: ergebnis.kopf_id, gelesen: ergebnis.gelesen,
  });
  return Response.json(ergebnis, { status: 201 });
}
