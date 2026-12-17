/* ===========================================================================
   Was „Wann bezahlt wurde“ und „Wann die Leistung erbracht wurde“ bedeuten,
   hinter dem Info-Knopf der Frage „Was zählt für das Abrechnungsjahr?“
   (Issue #1064).

   Eine Quelle fuer alle Stellen der Frage: Objektformular, Aenderungskarte
   und die Frage in der Abrechnung (ADR 0353, Punkt 3). Ohne Wertung und ohne
   Empfehlung (ADR 0348, Punkt 3), und ohne Aussage dazu, ob und wann ein
   Wechsel erlaubt ist (Rechtsfrage, ungeprueft, #583).

   Absaetze sind durch eine Leerzeile getrennt; der Infotext zeigt sie als
   Absaetze (`whitespace-pre-line` in `components/feld.tsx`).

   Das Beispiel nennt feste Angaben und rechnet nichts: wie viel nach Tagen
   auf jedes Jahr faellt, sagt der Text absichtlich nicht. Die Oberflaeche
   rechnet nie (AGENTS.md, Regel 3), und eine von Hand gerechnete Zahl
   stuende hier ungeprueft.

   Die Regeln dahinter: beim Abflussprinzip `abflussstelle` in
   `lib/abfluss.ts` (ADR 0355; ohne Angabe zur Zahlung bei Hausgeld und
   Messdienst der Leistungszeitraum, sonst das Rechnungsdatum), beim
   Leistungsprinzip `zeilenNachLeistung` in `lib/server/abrechnung.ts`
   (ADR 0290: jede Kostenzeile nach Tagen; ungeteilt Hausgeld, Messdienst
   und Zeilen mit dem Schluessel `externe_abrechnung`, in dem Jahr, in dem
   ihr Zeitraum endet).

   Seit #1784 (Notiz 40, Nico am 2026-11-18) kurz: zwei Saetze und ein
   Beispiel. Die Sonderregeln fuer Hausgeld, Messdienst und „externe
   Abrechnung“ stehen nicht mehr im Text; sie gelten weiter wie oben.
   =========================================================================== */

export const PRINZIP_INFO =
  "Die Wahl legt fest, in welchem Abrechnungsjahr eine Rechnung zählt: im Jahr der Zahlung oder im Jahr der Leistung."
  + "\n\n"
  + "Beispiel: Gebäudeversicherung Juli 2025 bis Juni 2026, 600,00 EUR, bezahlt im Juli 2025. "
  + "Nach „Wann bezahlt wurde“ zählt sie ganz in 2025, nach „Wann die Leistung erbracht wurde“ zum Teil in 2025 und zum Teil in 2026.";
