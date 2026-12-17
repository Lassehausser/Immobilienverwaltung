// Wie die Datei einer Betriebskostenabrechnung heisst, wenn der Vermieter sie
// herunterlaedt. ADR 0508.
//
// Reihenfolge nach Lasse, 2026-11-17: erst die Anschrift, dann die Lage, dann
// der Mieter, dann der Zeitraum der Abrechnung --
// „Probestraße 12 - EG links - Beispiel - Betriebskostenabrechnung 2025-26.pdf“.
// Hinten steht „Entwurf“ fuer die Vorschau und „Fassung 2“ ab der zweiten
// Fassung; die erste freigegebene Fassung traegt nichts.
//
// Rein: was hereinkommt, hat der Server schon gelesen. Dazu der Kopf
// `Content-Disposition`, weil ein Kopf nur Zeichen bis U+00FF tragen darf und
// der Name sonst an einem Mieternamen mit „ș“ scheitert.

/** Was im Namen steht. Leere Teile fallen weg. */
export type Dateinamenteile = {
  /** Strasse und Hausnummer, oder die Bezeichnung des Hauses, wo keine Strasse steht. */
  anschrift: string;
  /** Die Lage der Wohnung, wie sie im Haus heisst ("EG links"). */
  lage: string;
  /** Die Familiennamen der Mieter, in der Reihenfolge des Mietverhaeltnisses. */
  nachnamen: readonly string[];
  /** Der Abrechnungszeitraum als JJJJ-MM-TT. */
  zeitraum: { von: string; bis: string };
  /** Entwurf, oder die Nummer der freigegebenen Fassung. */
  stand: { entwurf: true } | { entwurf: false; fassung: number };
};

/** Trennt die Teile. Ein Halbgeviertstrich ginge nicht in den Kopf (siehe `dispositionskopf`). */
const TRENNER = ' - ';

/**
 * Ein Teil, so dass er in jedem Dateisystem geht: der Schraegstrich (oft in
 * Hausnummern, "104/1") wird ein Bindestrich, die uebrigen verbotenen
 * Zeichen von Windows und Steuerzeichen werden ein Leerzeichen, Leerraum
 * schrumpft auf eines, und Punkte am Ende fallen weg (Windows streicht sie).
 */
export function dateinamenteil(roh: string): string {
  return roh
    .replace(/[/\\]/g, '-')
    // eslint-disable-next-line no-control-regex
    .replace(/[:*?"<>|\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/, '');
}

/** "2025" fuer ein Kalenderjahr, "2025-26" fuer ein Jahr ueber den Jahreswechsel. */
export function zeitraumImNamen(zeitraum: { von: string; bis: string }): string {
  const von = zeitraum.von.slice(0, 4);
  const bis = zeitraum.bis.slice(0, 4);
  return von === bis ? von : `${von}-${bis.slice(2)}`;
}

/** Die Familiennamen, jeder einmal: "Beispiel", "Beispiel und Muster", "A, B und C". */
function mieterImNamen(nachnamen: readonly string[]): string {
  const einmal = [...new Set(nachnamen.map(dateinamenteil).filter((n) => n !== ''))];
  if (einmal.length <= 1) return einmal[0] ?? '';
  return `${einmal.slice(0, -1).join(', ')} und ${einmal[einmal.length - 1]}`;
}

/** Der Name der Datei, mit ".pdf". */
export function dateinameDerAbrechnung(t: Dateinamenteile): string {
  const zusatz = t.stand.entwurf ? 'Entwurf' : t.stand.fassung >= 2 ? `Fassung ${t.stand.fassung}` : '';
  const teile = [
    dateinamenteil(t.anschrift),
    dateinamenteil(t.lage),
    mieterImNamen(t.nachnamen),
    `Betriebskostenabrechnung ${zeitraumImNamen(t.zeitraum)}`,
    zusatz,
  ].filter((x) => x !== '');
  return `${teile.join(TRENNER)}.pdf`;
}

/**
 * Der Kopf `Content-Disposition` fuer diesen Namen (RFC 6266). `filename`
 * traegt ihn mit Zeichen bis U+00FF -- Umlaute und ß bleiben, was darueber
 * liegt, verliert sein Zeichen ("ș" wird "s") oder wird "_" --, `filename*`
 * traegt ihn vollstaendig in UTF-8. Die Oberflaeche liest heute `filename`
 * (app/anbindung/http.ts); ein Browser, der die Datei selbst speichert,
 * nimmt `filename*`.
 */
export function dispositionskopf(art: 'inline' | 'attachment', dateiname: string): string {
  const einfach = [...dateiname.normalize('NFC')].map((z) => {
    if (z.codePointAt(0)! <= 0xff) return z;
    const ohneZeichen = z.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return [...ohneZeichen].every((c) => c.codePointAt(0)! <= 0xff) && ohneZeichen !== '' ? ohneZeichen : '_';
  }).join('').replace(/["\\]/g, '_');
  const voll = encodeURIComponent(dateiname.normalize('NFC')).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${art}; filename="${einfach}"; filename*=UTF-8''${voll}`;
}
