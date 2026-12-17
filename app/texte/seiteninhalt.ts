import type { Seiteninhalt } from "@/app/anbindung";

/* ===========================================================================
   Was vorliegt, wenn aus einem Vertrag wenig oder nichts gelesen wurde
   (Issue #314, ADR 0165). Der Server zaehlt je Seite Paragraphen,
   Ueberschriften und ob ein Vertragskopf dasteht, ohne Modell
   (`Vertragsvorschlag.seiten_inhalt`, `vertragskopf`). Den Satz bildet die
   Oberflaeche (ADR 0049).

   Nur eine Aussage, wenn es eine gibt: fehlt der Vertragskopf auf jeder
   Seite mit Text, sagt der Satz, was stattdessen dasteht. Steht er da oder
   traegt keine Seite Text, gibt es hier keinen Satz.
   =========================================================================== */

/** Der Satz, wenn der Vertragsanfang fehlt, sonst null. */
export function seitensatz(
  seiten: readonly Seiteninhalt[] | undefined,
  vertragskopf: boolean | null | undefined,
): string | null {
  if (vertragskopf !== false || !seiten) return null;
  const mitText = seiten.filter((s) => s.mit_text);
  const paragraphen = [...new Set(mitText.flatMap((s) => s.paragraphen))].sort((a, b) => a - b);
  if (paragraphen.length > 0) {
    const von = paragraphen[0];
    const bis = paragraphen[paragraphen.length - 1];
    return `Wir sehen nur Seiten mit ${von === bis ? `§ ${von}` : `§ ${von} bis § ${bis}`}, der Vertragsanfang fehlt.`;
  }
  const ueberschriften = mitText.flatMap((s) => s.ueberschriften).slice(0, 2);
  if (ueberschriften.length > 0) {
    return `Wir sehen nur Seiten mit ${ueberschriften.map((u) => `„${u}“`).join(" und ")}, der Vertragsanfang fehlt.`;
  }
  return "Auf keiner Seite steht der Vertragsanfang.";
}
