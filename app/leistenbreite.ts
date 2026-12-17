// Wie breit die Navigationsleiste ist.
//
// Liegt unter app/ und nicht unter components/, weil der Ort den Besitz
// entscheidet: das hier ist Mechanik der Oberflaeche, wie app/tour.ts und
// app/speicher.ts. Siehe ADR 0048.
//
// **Eine Variable, zwei Stellen.** `--breite-navigation` bestimmt die Breite
// der Leiste (hauptnavigation.tsx) und den linken Rand des Inhalts
// (anwendungsrahmen.tsx). Wer sie am Wurzelelement setzt, verschiebt beides in
// einem Zug - deshalb wird hier eine CSS-Variable gesetzt und kein React-Zustand
// durch zwei Komponenten gereicht.
//
// **Warum der Browserspeicher.** Dieselbe Abwaegung wie beim Rundgang: eine
// Spalte an `profil` waere eine Migration in fremdem Eigentum, eine Route und
// ein Eintrag im Datenvertrag - fuer eine Zahl, die niemand ausser dem Nutzer
// selbst je liest. Der Preis steht hier und wird nicht verschwiegen: wer den
// Browser wechselt, faengt bei der Vorgabe an.

/* Seit ADR 0461 `.v2`: eine Breite von vor dem 2026-11-04 (Vorgabe damals
   260) kaeme sonst zurueck, und die schmale Vorgabe gaelte fuer niemanden,
   der die Leiste je gezogen hat. */
const SCHLUESSEL = 'hausverwaltung.leistenbreite.v2';

/* Die Grenzen.
 *
 * MINDESTENS ist gemessen und nicht gerundet gewuenscht. Die Bedingung des
 * Projektinhabers vom 2026-09-10 lautet: schmaler darf die Leiste nicht
 * werden, weil die Woerter sonst umbrechen und untereinander stehen.
 *
 * Gemessen im laufenden Browser bei 180px, also am ersten Versuch:
 *   - die fuenf Navigationspunkte passen dort bereits, "Abrechnungen" und
 *     "Einstellungen" brauchen 176px und haben 176px;
 *   - **die Wortmarke passt nicht.** "NEBENKOSTEN" in Montserrat auf der
 *     H2-Stufe misst 167px und hatte nur 148px - sie wurde beschnitten.
 *
 * Die enge Stelle ist also die Wortmarke, nicht das Menue. 167px plus zweimal
 * 16px Innenabstand sind 199; 210 laesst neun Pixel Luft fuer Schriften, die
 * beim Nachladen etwas breiter ausfallen als die gemessene.
 *
 * HOECHSTENS ist eine Setzung. Jenseits davon nimmt die Leiste dem Inhalt
 * Platz weg, ohne selbst etwas dazuzugewinnen - sie traegt fuenf Woerter.
 *
 * Seit dem 2026-11-04 (ADR 0459, Lasse): „Die Breite der Seitenleiste sollte immer
 * minimal breit sein.“ Alle drei Werte sind seither gleich, die Leiste laesst
 * sich nicht mehr verstellen, und eine gemerkte Breite wird darauf gekuerzt.
 * Neu gemessen, weil die Wortmarke seit ADR 0366 „TECTUM“ heisst und nicht
 * mehr die enge Stelle ist: das ist jetzt „Abrechnungen“, es braucht 173px
 * (bei 168 lief es fuenf Pixel in den Innenabstand). 184 laesst elf Pixel fuer
 * Schriften, die beim Nachladen breiter ausfallen.
 *
 * Seit ADR 0461 (Nico, am selben Tag): schmal ist die Vorgabe, nicht die
 * einzige Breite. „Der User soll das ändern können, wenn er will.“ Mit der
 * Spanne bis HOECHSTENS ist der Griff in hauptnavigation.tsx wieder da.
 */
export const MINDESTENS = 184;
export const HOECHSTENS = 420;
export const VORGABE = 184;

export function begrenze(breite: number): number {
  if (!Number.isFinite(breite)) return VORGABE;
  return Math.min(HOECHSTENS, Math.max(MINDESTENS, Math.round(breite)));
}

/** Die gespeicherte Breite, oder die Vorgabe. */
export function ladeLeistenbreite(): number {
  if (typeof window === 'undefined') return VORGABE;
  try {
    const roh = window.localStorage.getItem(SCHLUESSEL);
    return roh === null ? VORGABE : begrenze(Number(roh));
  } catch {
    return VORGABE;
  }
}

/**
 * Setzt die Breite am Wurzelelement und merkt sie sich.
 *
 * Das Schreiben in den Speicher darf nicht scheitern lassen: Wer in einem
 * privaten Fenster zieht, soll die Leiste trotzdem breiter bekommen - nur eben
 * nur fuer diese Sitzung.
 */
export function setzeLeistenbreite(breite: number): number {
  const wert = begrenze(breite);
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--breite-navigation', `${wert}px`);
  }
  try {
    window.localStorage.setItem(SCHLUESSEL, String(wert));
  } catch {
    /* Gesperrter Speicher aendert nichts an der Breite dieser Sitzung. */
  }
  return wert;
}

/** Die Breite, die gerade tatsaechlich gilt. Fuer alles, was daneben rechnet. */
export function geltendeLeistenbreite(): number {
  if (typeof document === 'undefined') return VORGABE;
  const roh = getComputedStyle(document.documentElement).getPropertyValue('--breite-navigation');
  const zahl = Number.parseFloat(roh);
  return Number.isFinite(zahl) ? zahl : VORGABE;
}
