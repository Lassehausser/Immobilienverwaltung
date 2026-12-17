/* ===========================================================================
   Eine Seite, die am Bildrand abgeschnitten ist (ADR 0492, Punkt 9; #1648).
   Der Server schickt die Seiten und einen eigenen Satz
   (`vorbelegung.abgeschnitten`). Gezeigt wird dieser kuerzere: abgeschnitten
   und ein neues Foto, sonst nichts (Nico, 2026-11-12). Dass die Betraege
   „prüfen“ tragen, sagt die Pille am Feld.
   =========================================================================== */

/* Die Seiten als Wort, damit die erste anklickbar werden kann. */
export function abgeschnitteneSeiten(seiten: readonly number[]): string {
  if (seiten.length === 1) return `Seite ${seiten[0]}`;
  return `Seiten ${seiten.slice(0, -1).join(", ")} und ${seiten[seiten.length - 1]}`;
}

export function abgeschnittenSatz(seiten: readonly number[]): string {
  const wer = abgeschnitteneSeiten(seiten);
  return seiten.length === 1
    ? `${wer} ist abgeschnitten. Ein neues Foto wäre besser.`
    : `Die ${wer} sind abgeschnitten. Ein neues Foto wäre besser.`;
}

/* Ein Blatt, das auf dem Papier links abgeschnitten ist: kopiert oder
   gescannt, bevor es fotografiert wurde (ADR 0520, #1747). Der Server
   erkennt es an Wortresten am Zeilenanfang und schickt
   `vorbelegung.papierkante`. Gezeigt wird ein kurzer Satz wie zur
   Bildkante (Nico, 2026-11-18). Ein Hinweis, keine Sperre: anders als an
   der Bildkante bleibt jeder Betrag, wie er gelesen ist. */
export function papierkanteSatz(seiten: readonly number[]): string {
  const wer = abgeschnitteneSeiten(seiten);
  return seiten.length === 1
    ? `${wer} ist auf dem Papier abgeschnitten. Neu kopieren wäre besser.`
    : `Die ${wer} sind auf dem Papier abgeschnitten. Neu kopieren wäre besser.`;
}

/* Name des Knopfs in der Leiste über dem Blatt. */
export const DREHEN = "Drehen";

/* Name des Knopfs, der das Blatt auf 100 % zuruecksetzt. Vorher „Einpassen“,
   das nach „ans Fenster anpassen“ klang (#1785, Notiz 21). */
export const ORIGINALGROESSE = "Originalgröße";

/* Wenn das Drehen scheitert und der Server keinen Satz schickt. */
export const DREHEN_FEHLER = "Die Seite konnte nicht gedreht werden.";
