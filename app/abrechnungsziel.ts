import type { Laufschritt } from "@/app/anbindung";

/* Wohin ein Klick auf eine Abrechnung fuehrt (#1199, Lasse zu Frage 12):
   eine fertige Abrechnung oeffnet die Briefe im Abschluss. Fertig heisst
   `abgeschlossen` nach ADR 0283, nicht `status`. Die Kosten einer fertigen
   Abrechnung erreicht man von dort ueber „Kosten ansehen“.

   Alle anderen fuehren seit dem 2026-11-09 direkt in den Lauf, an den
   erreichten Schritt, sonst nach „Prüfen“ (Nico). Bis dahin oeffneten sie
   eine eigene Seite mit der Tabelle der Kosten und dem Knopf „Abrechnung
   erstellen“. Dieselbe Tabelle steht im Schritt „Kosten“, und die
   Positionen ohne Schluessel zeigt schon „Prüfen“; die Seite war nur der
   Knopf davor. Die Adresse /abrechnungen/{id} leitet seither weiter. */
export function abrechnungsziel(a: { id: string; abgeschlossen: boolean; lauf_schritt?: Laufschritt | null }): string {
  const basis = `/abrechnungen/${encodeURIComponent(a.id)}`;
  return a.abgeschlossen ? `${basis}/abschluss` : `${basis}/${a.lauf_schritt ?? "pruefen"}`;
}
