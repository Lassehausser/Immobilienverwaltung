// Welche eigene Abrechnung durch eine neuere derselben Einheit abgeloest ist.
// ADR 0271, Issue #633.
//
// Rein: kein Zugriff auf die Datenbank, keine Uhr. Die Zeilen stellt
// `ladeAbgeloeste` in lib/server/eigene-abrechnung.ts zusammen.

/** Eine eigene Abrechnung, wie sie fuer die Frage gebraucht wird. */
export type Abloesungsblatt = {
  /** Der Kopf des Belegs. */
  belegId: string;
  objektId: string | null;
  /** Bei einer uebernommenen die gespeicherte, sonst die aus der Lesung erkannte. */
  einheitId: string | null;
  /** Ende des Abrechnungszeitraums, JJJJ-MM-TT. Daran haengt das Jahr (ADR 0143). */
  bis: string | null;
  /** Mit oder ohne Pruefbildschirm uebernommen. */
  uebernommen: boolean;
  /**
   * Ohne Pruefbildschirm uebernommen (`automatisch_uebernommen_am`). Seit
   * ADR 0335, Punkt 2, kann eine solche eine Wohnung tragen; abgeloest wird
   * sie trotzdem auch wie bisher ueber das Objekt. Fehlt die Angabe, gilt sie
   * als mit Pruefbildschirm.
   */
  ohneBlick?: boolean;
};

/**
 * Je abgeloester Abrechnung das Jahr, das sie abloest.
 *
 * Abgeloest ist eine Abrechnung, wenn eine **uebernommene** derselben Einheit
 * spaeter endet (ADR 0271, Punkt 2).
 *
 * **Seit ADR 0391 (Issue #918) loest auch eine noch nicht uebernommene eine
 * noch nicht uebernommene ab**, wenn beide dieselbe bekannte Einheit tragen
 * und die neuere spaeter endet. Bis zum 2026-10-16 standen die offenen
 * 2024er neben ihren offenen 2025ern derselben Wohnung aufgeklappt in der
 * Pruefung. Eine uebernommene loest eine offene derselben Einheit ab, wie
 * schon nach ADR 0271, Punkt 2. Eine offene loest keine uebernommene ab: das
 * sagt die Entscheidung nicht, also bleibt es bei ADR 0271.
 *
 * **Ohne Einheit kommt es darauf an, wo sie steht.**
 * - Noch nicht uebernommen (Pruefbildschirm): nie abgeloest. Sonst koennte die
 *   einzige Abrechnung einer Einheit der einer anderen weichen und wuerde nie
 *   vorgelegt.
 * - Ohne Pruefbildschirm uebernommen (Umlage): bestaetigt wird sie mit der
 *   Umlagepraxis des Objekts. Fuer die gilt das juengste Jahr des Objekts. Also
 *   loest jede neuere uebernommene desselben Objekts sie ab.
 *
 * Seit ADR 0335, Punkt 2, traegt eine ohne Pruefbildschirm uebernommene die
 * Wohnung, die der Server aus der Bezeichnung sicher erkennt. Bis zum
 * 2026-10-10 trug sie nie eine. Mit Wohnung loest sie eine neuere derselben
 * Wohnung ab, und weiter jede neuere desselben Objekts ohne Wohnung: sonst
 * bliebe sie offen, sobald die neuere keine sichere Wohnung hat.
 *
 * Fehlt der Zeitraum, ist eine Abrechnung nie abgeloest -- im Zweifel bleibt
 * sie eine offene Frage, statt still uebergangen zu werden.
 *
 * Eine uebernommene Abrechnung ohne Einheit loest nur Abrechnungen ohne
 * Einheit ab: von ihr weiss niemand, zu welcher Einheit sie gehoert, und die
 * einzige Abrechnung einer anderen Einheit darf sie nicht verdraengen.
 *
 * Abrechnungen mit demselben Ende loesen einander nicht ab: beim
 * Mieterwechsel gibt es zwei im selben Zeitraum, und beide zaehlen
 * (ADR 0272). Das Ende ist das des **Abrechnungszeitraums**, nie das des
 * Nutzungszeitraums: der Vormieter bis 30.06. wird vom Nachmieter bis 31.12.
 * desselben Jahres nicht abgeloest, offen oder uebernommen (ADR 0391).
 */
export function abgeloesteAbrechnungen(blaetter: readonly Abloesungsblatt[]): Map<string, number> {
  const raus = new Map<string, number>();
  const mitZeitraum = blaetter.filter((u) => u.bis !== null);

  for (const b of blaetter) {
    if (b.bis === null) continue;
    let juengstes: string | null = null;
    for (const u of mitZeitraum) {
      if (u.belegId === b.belegId || u.bis! <= b.bis) continue;
      let gleich: boolean;
      if (u.uebernommen) {
        const ueberObjekt = b.uebernommen && b.objektId !== null && u.objektId === b.objektId;
        gleich = b.einheitId !== null
          ? u.einheitId === b.einheitId || (b.ohneBlick === true && u.einheitId === null && ueberObjekt)
          : ueberObjekt;
      } else {
        // ADR 0391: offen loest offen ab, nur ueber dieselbe bekannte Einheit.
        gleich = !b.uebernommen && b.einheitId !== null && u.einheitId === b.einheitId;
      }
      if (!gleich) continue;
      if (juengstes === null || u.bis! > juengstes) juengstes = u.bis!;
    }
    if (juengstes !== null) raus.set(b.belegId, Number(juengstes.slice(0, 4)));
  }
  return raus;
}

/**
 * Eine Einheitenbezeichnung zum Vergleichen: klein, ohne Leerzeichen und
 * Satzzeichen. "EG links" und "eg-links" sind dieselbe.
 */
export function bezeichnungsform(text: string | null | undefined): string {
  return (text ?? '').toLocaleLowerCase('de-DE').replace(/[^\p{L}\p{N}]/gu, '');
}
