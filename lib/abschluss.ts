// Wann die Abrechnung eines Hauses fuer ein Jahr abgeschlossen ist. ADR 0283.
//
// Abgeschlossen heisst: jedes Mietverhaeltnis des geltenden Rechenstands hat
// eine freigegebene Fassung, und bei keinem ist eine neue in Arbeit. Ob
// verschickt wurde, zaehlt nicht; das verantwortet der Vermieter (Lasse,
// 2026-10-05).
//
// Abgeleitet und nie gespeichert. Eine Berichtigung (ADR 0282) legt einen
// Entwurf an und oeffnet die Abrechnung damit von selbst; mit seiner Freigabe
// ist sie wieder abgeschlossen. Ein gespeicherter Merker muesste jeder
// Schreibweg zuruecksetzen, und der naechste vergisst es.
//
// Rein und ohne Datenbank. Die Fassungen sind schon auf die Art und auf den
// geltenden Rechenstand eingegrenzt; das ist Sache dessen, der sie holt. Eine
// Fassung aus einem frueheren Stand traegt Zahlen, die nicht mehr gelten.

/** Der Zustand einer Fassung, wie `ausgangsfassung.zustand` ihn fuehrt. */
export type Fassungszustand = 'entwurf' | 'geprueft' | 'versendet' | 'ersetzt';

export type Fassungsstand = {
  mietverhaeltnis_id: string;
  zustand: Fassungszustand;
};

/** Was als freigegeben gilt. Eine abgeloeste Fassung gilt nicht mehr. */
const FREIGEGEBEN: ReadonlySet<Fassungszustand> = new Set(['geprueft', 'versendet']);

/**
 * Ob die Abrechnung abgeschlossen ist.
 *
 * `mietverhaeltnisse` sind die des geltenden Rechenstands. Ohne eines ist
 * nichts abgeschlossen: ein Haus ohne Mieter im Jahr hat keine Abrechnung, die
 * man abschliessen koennte, und ein fehlender Rechenstand heisst, dass noch
 * nichts gerechnet ist.
 */
export function istAbgeschlossen(
  mietverhaeltnisse: readonly string[],
  fassungen: readonly Fassungsstand[],
): boolean {
  if (mietverhaeltnisse.length === 0) return false;
  return mietverhaeltnisse.every((id) => {
    const seine = fassungen.filter((f) => f.mietverhaeltnis_id === id);
    return seine.some((f) => FREIGEGEBEN.has(f.zustand))
      && !seine.some((f) => f.zustand === 'entwurf');
  });
}

/** Eine Zeile aus `abrechnung_position`, soweit der Abschluss sie braucht. */
export type Standposition = { abrechnung_id: string; mietverhaeltnis_id: string };

/** Eine Fassung an einen Mieter, mit dem Stand, aus dem sie erzeugt ist. */
export type Standfassung = Fassungsstand & { abrechnung_id: string | null };

/**
 * Welche der genannten Rechenstaende abgeschlossen sind.
 *
 * Die eine Stelle, an der Abrechnungsliste und offene Punkte der Startseite
 * die Regel aus `istAbgeschlossen` anwenden (Issue #664). Bis zum 2026-10-05
 * fragte die Startseite den Zustand des Rechenstands, den seit ADR 0243
 * niemand mehr setzt, und zeigte ein fertiges Jahr weiter als offen.
 *
 * Je Stand zaehlen seine Mietverhaeltnisse und nur die Fassungen, die aus
 * ihm erzeugt sind. Eine Fassung ohne Stand (ihr Stand ist durch einen neuen
 * ersetzt, Migration 0072) zaehlt fuer keinen.
 */
export function abgeschlosseneStaende(
  staende: readonly string[],
  positionen: readonly Standposition[],
  fassungen: readonly Standfassung[],
): Set<string> {
  return new Set(staende.filter((id) => istAbgeschlossen(
    positionen.filter((p) => p.abrechnung_id === id).map((p) => p.mietverhaeltnis_id),
    fassungen.filter((f) => f.abrechnung_id === id),
  )));
}
