// Betreff und Text der Mail, mit der der Vermieter die freigegebene
// Abrechnung an den Mieter schickt (#1349). Neutral, ohne Link und ohne Bitte
// um Bestaetigung (Lasse, 2026-10-24). „Betriebskostenabrechnung“ und nicht
// „Abrechnung“: die Mail geht an den Mieter, der die Woerter der App nicht
// kennt; die Anrede mit Vor- und Nachnamen, weil keine Anrede gefuehrt wird
// (beides Nico, 2026-10-27). Nur Schreibweise, nichts gerechnet.

import { datum } from "@/app/anbindung/format";

/** „2025“ fuer ein Kalenderjahr, sonst „01.03.2024 – 28.02.2025“. */
export function zeitraumImBetreff(z: { von: string; bis: string }): string {
  const ganzesJahr = z.von.slice(5) === "01-01" && z.bis.slice(5) === "12-31" && z.von.slice(0, 4) === z.bis.slice(0, 4);
  return ganzesJahr ? z.von.slice(0, 4) : `${datum(z.von)} – ${datum(z.bis)}`;
}

export function mailBetreff(z: { von: string; bis: string }, einheit: string): string {
  return `Betriebskostenabrechnung ${zeitraumImBetreff(z)}${einheit.trim() ? `, ${einheit.trim()}` : ""}`;
}

export function mailText(e: { mieter: string; zeitraum: { von: string; bis: string }; absender: string | null }): string {
  const anrede = e.mieter.trim() ? `Guten Tag ${e.mieter.trim()},` : "Guten Tag,";
  return [
    anrede,
    "",
    `anbei erhalten Sie die Betriebskostenabrechnung für den Zeitraum ${datum(e.zeitraum.von)} bis ${datum(e.zeitraum.bis)}.`,
    "",
    "Bei Fragen melden Sie sich gern.",
    "",
    "Mit freundlichen Grüßen",
    ...(e.absender?.trim() ? [e.absender.trim()] : []),
  ].join("\n");
}

/** Die Adresse fuer das Mailprogramm: Empfaenger, Betreff und Text, kodiert. */
export function mailtoAdresse(an: string, betreff: string, text: string): string {
  /* Zeilenumbruch als CRLF, wie es RFC 6068 fuer `mailto` vorsieht: Outlook
     zieht ein blosses LF sonst zu einer Zeile zusammen. */
  return `mailto:${encodeURIComponent(an)}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(text.replace(/\r?\n/g, "\r\n"))}`;
}
