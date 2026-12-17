// Die Tabelle der Postleitzahlen am Server. ADR 0479, Punkt 1.
//
// Dieselbe Datei wie in der Oberflaeche (`app/plz.ts`, `app/plz-orte.json`,
// geonames.org, CC BY 4.0, Herkunft dort). Hier gebraucht, um den gelesenen
// Ort eines Vertrags gegen die gelesene Postleitzahl zu halten. Eine zweite
// Datei liefe beim naechsten Stand auseinander; deshalb wird die eine gelesen.
//
// Erst beim ersten Bedarf geladen: die Datei ist rund 240 KB.

type Datei = { orte: Record<string, string> };

let geladen: Promise<Record<string, string>> | null = null;

function karte(): Promise<Record<string, string>> {
  geladen ??= import('../../app/plz-orte.json', { with: { type: 'json' } }).then((m) => (m.default as Datei).orte);
  return geladen;
}

/** Der Ort zu einer Postleitzahl, oder null, wenn er nicht eindeutig ist oder die Zahl keine ist. */
export async function ortZurPostleitzahl(plz: unknown): Promise<string | null> {
  if (typeof plz !== 'string') return null;
  const sauber = plz.trim();
  if (!/^\d{5}$/.test(sauber)) return null;
  try {
    return (await karte())[sauber] ?? null;
  } catch {
    // Ohne Tabelle schweigt die Probe; sie ist eine Hilfe.
    return null;
  }
}
