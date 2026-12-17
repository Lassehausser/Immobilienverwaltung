// Durchreiche. Entscheidet nichts, prueft nichts, rechnet nichts.
// Erlaubt sind hier nur Importe aus lib/server/ und next/ — ADR 0045,
// Pruefung 3 haelt das maschinell.
//
// Die echte Anmeldung nach ADR 0067. Anders als /api/sitzung haengt sie an
// keiner Umgebungsvariablen und keiner Freigabe: sie ist der Weg, auf dem ein
// Mensch mit seiner eigenen Adresse hereinkommt, und der soll auch in einer
// produktiven Umgebung offen sein.

import { absenderDer } from '@/lib/server/anmeldegrenze';
import { alsAnmeldedaten, meldeAnMitGrenze } from '@/lib/server/anmeldung';
import { vermerkeMitToken } from '@/lib/server/protokoll';
import { antwortFehler, absage } from '@/lib/server/supabase';

export async function POST(anfrage: Request): Promise<Response> {
  const rumpf = await anfrage.json().catch(() => null);
  const daten = alsAnmeldedaten(rumpf);
  if (!daten) {
    return antwortFehler(absage('rumpf_ungueltig', 'anmeldung_unvollstaendig', {}, 'email'), anfrage);
  }

  // Mit der Grenze je Absender und je Adresse (ADR 0452, #699).
  const antwort = await meldeAnMitGrenze(absenderDer(anfrage), daten.email, daten.passwort);
  if (!antwort.ok) return antwortFehler(antwort, anfrage);

  // Der Vermerk haengt am frisch erhaltenen Token und nicht an der Anfrage:
  // die trug noch keine Sitzung. Er wird nicht abgewartet in dem Sinne, dass
  // sein Scheitern die Anmeldung kippen koennte — vermerke() wirft nie.
  await vermerkeMitToken(antwort.token, antwort.benutzer_id, 'anmeldung.angenommen', undefined, {
    email: antwort.email,
  });

  return Response.json(antwort, { status: 200 });
}
