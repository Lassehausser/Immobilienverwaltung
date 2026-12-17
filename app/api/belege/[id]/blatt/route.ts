// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045.
//
// Der Weg zum eingescannten Blatt: je Seite des Dokuments eine kurzlebige,
// signierte URL auf die Datei, die der Vermieter hochgeladen hat. Der Bucket
// ist privat (Migration 0011), und ohne diese Route kam der Browser nicht an
// seine eigene Aufnahme heran.
//
// GET und nicht POST: ein zweiter Aufruf gibt dieselben Seiten mit frischen
// Signaturen und kostet keinen Modellaufruf.
//
// Bis zum 2026-09-20 stand hier "es entsteht nichts". Seit ADR 0138 stimmt
// das nicht mehr: fehlt einem Blatt die Anzeigefassung - Belege von vor der
// Entscheidung -, legt dieser Aufruf sie an. Ein GET bleibt es trotzdem.
// Was entsteht, ist dieselbe Datei in einem Format, das der Browser zeigt,
// und ein zweiter Aufruf legt sie nicht noch einmal an. Der Satz steht hier,
// weil das eine Ausnahme ist und keine Regel: was diese Route sonst noch
// anlegen soll, gehoert in eine eigene.
//
// Siehe ADR 0092 und ADR 0138.

import { blattansicht } from '@/lib/server/blatt';
import { antwortFehler, antwortNichtAngemeldet, clientFuerAnfrage } from '@/lib/server/supabase';

export async function GET(
  anfrage: Request,
  zusammenhang: { params: Promise<{ id: string }> },
): Promise<Response> {
  const angemeldet = await clientFuerAnfrage(anfrage);
  if (!angemeldet) return antwortNichtAngemeldet(anfrage);

  const { id } = await zusammenhang.params;
  const ergebnis = await blattansicht(angemeldet, id);

  return ergebnis.ok ? Response.json(ergebnis, { status: 200 }) : antwortFehler(ergebnis, anfrage);
}
