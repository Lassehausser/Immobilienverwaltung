/* Die Namen, unter denen die Tour ihre Ziele findet.
 *
 * Sie stehen hier und nicht als getippte Zeichenketten an zwei Orten: die
 * Seite setzt `data-tour={ANKER.x}`, die Schrittliste sucht danach. Ein
 * Tippfehler ist damit ein Uebersetzungsfehler und kein stiller Ausfall.
 *
 * Warum `data-`-Marken und kein Kontext: Ein Provider waere gekapselter,
 * verlangt aber, dass jede Zielkomponente von der Tour weiss - und die Seiten
 * haben bewusst keinen gemeinsamen Zustand. Marken im Markup ueberstehen
 * ausserdem den Seitenwechsel, weil sie im DOM stehen und nicht im React-Baum.
 *
 * Seit dem 2026-10-01 (ADR 0248) ohne die Marken an Objektkopf, Statusmarke,
 * Belegtabelle und den vier Rechnungsspalten: die Schritte dazu sind
 * zusammengelegt. Neu sind Start und Finanzen.
 */

export const ANKER = {
  /* Die ganze Spalte einer Seite, gesetzt im Anwendungsrahmen. Fuer den
     ersten Schritt: auf dem Start ist die ganze Seite gemeint, nicht ihr
     Kopf (Projektinhaber, 2026-10-01). */
  seite: "seite",
  startNeu: "start.neu",
  startBlick: "start.blick",
  startAufgaben: "start.aufgaben",
  objekteErsteKarte: "objekte.erste-karte",
  belegeKopf: "belege.kopf",
  belegeTabelle: "belege.tabelle",
  belegeSpalteStand: "belege.spalte.stand",
  /* Die Zahl neben "Dokumente" in der Leiste. Kein Schritt zeigt mehr auf sie
     (Schritt 7 nennt sie im Text); die Marke bleibt, weil die Leiste waehrend
     der Tour an ihr die Beispielzahl zeigt. */
  belegeZaehler: "belege.zaehler",
  abrechnungenErsteKarte: "abrechnungen.erste-karte",
  finanzenKopf: "finanzen.kopf",
  einstellungenKopf: "einstellungen.kopf",
  hilfeKopf: "hilfe.kopf",
} as const;

/** Der Selektor zu einer Marke. */
export function anker(name: string): string {
  return `[data-tour="${name}"]`;
}
