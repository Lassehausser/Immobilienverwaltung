'use client';

// Der Umschalter zwischen den beiden Testbestaenden aus ADR 0046.
//
// Bewusst so wenig Oberflaeche wie moeglich: das hier ist ein Werkzeug fuer
// zwei Leute waehrend der Entwicklung und keine Anmeldung. Es verschwindet,
// sobald es eine gibt.
//
// Er zeigt sich nur, wenn die Route ihn anbietet — steht TESTSITZUNG nicht auf
// "ja", antwortet sie mit 404 und hier bleibt es leer.

import { useEffect, useState } from 'react';
import { ladeSitzung, meldeAb, nimmBestandAn, type Bestand, type Sitzung } from './sitzung';

export default function Bestandswaehler() {
  const [sitzung, setSitzung] = useState<Sitzung | null>(null);
  const [angeboten, setAngeboten] = useState(false);
  const [laeuft, setLaeuft] = useState<Bestand | null>(null);
  const [fehler, setFehler] = useState('');

  useEffect(() => {
    // Ein GET ohne Token beantwortet zwei Fragen auf einmal: 404 heisst nicht
    // freigegeben, 401 heisst freigegeben und nicht angemeldet.
    //
    // Der Sitzungsstand wird im Rueckruf gesetzt und nicht davor: ein
    // setState unmittelbar im Effekt loest eine zweite Darstellung aus, und
    // die Regel dagegen ist in eslint eingeschaltet. localStorage ist ohnehin
    // erst im Browser da.
    fetch('/api/sitzung')
      .then((a) => {
        setAngeboten(a.status !== 404);
        setSitzung(ladeSitzung());
      })
      .catch(() => setAngeboten(false));
  }, []);

  if (!angeboten) return null;

  async function waehle(bestand: Bestand) {
    setLaeuft(bestand);
    setFehler('');
    const ergebnis = await nimmBestandAn(bestand);
    setLaeuft(null);
    if (typeof ergebnis === 'string') setFehler(ergebnis);
    else setSitzung(ergebnis);
  }

  return (
    <div className="mb-4 rounded border border-dashed border-amber-500 bg-amber-50 p-3 text-sm">
      <p className="mb-2">
        <strong>Testbestand</strong>, angemeldet:{' '}
        {sitzung ? `Bestand ${sitzung.bestand.toUpperCase()}` : 'niemand'}
      </p>
      <div className="flex gap-2">
        {(['a', 'b'] as const).map((b) => (
          <button
            key={b}
            type="button"
            disabled={laeuft !== null}
            onClick={() => waehle(b)}
            className="rounded border px-2 py-1 disabled:opacity-50"
          >
            {laeuft === b ? '…' : `Bestand ${b.toUpperCase()}`}
          </button>
        ))}
        <button
          type="button"
          disabled={sitzung === null}
          onClick={() => { meldeAb(); setSitzung(null); }}
          className="rounded border px-2 py-1 disabled:opacity-50"
        >
          abmelden
        </button>
      </div>
      {fehler ? <p className="mt-2 text-red-700">{fehler}</p> : null}
      <p className="mt-2 text-xs">
        A ist der gemeinsame Arbeitsbestand, B beweist die Trennung. Beide Personen
        können beide annehmen; das Protokoll zeigt den Bestand, nicht die Person.
      </p>
    </div>
  );
}
