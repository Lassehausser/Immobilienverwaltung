// Die Zeile je Mietverhaeltnis in Schritt 1 der Abrechnung („Prüfen“), eine
// reine Anzeige ohne Knopf (#1040, Frage 24). Bis zum 2026-10-14 stand die
// Funktion in der Seite selbst; sie liegt hier, damit ein Test sie aufrufen
// kann (eine Seite von Next darf nur ihre Standardausgabe exportieren).

import type { Pruefmietverhaeltnis, Pruefung } from "@/app/anbindung";
import { betragEur, datum } from "@/app/anbindung/format";

/* Die Angaben eines Mietverhaeltnisses in einer Zeile. Verglichen wird nur
   das Datum mit dem Zeitraum, gerechnet wird nichts. */
export function mvZeile(m: Pruefmietverhaeltnis, p: Pick<Pruefung, "zeitraum_von" | "zeitraum_bis">): string {
  const zeit =
    m.nutzung_von === p.zeitraum_von && m.nutzung_bis === p.zeitraum_bis
      ? "ganzer Zeitraum"
      : `${datum(m.nutzung_von)} bis ${datum(m.nutzung_bis)}`;
  /* Wechselt eine Angabe im Zeitraum, stehen alle Stufen da, jede weitere
     mit ihrem Beginn (#1040, D4; Lasse am 2026-10-14). Die Stufen schickt
     der Server schon auf den Zeitraum beschraenkt, die erste ist der
     Einzelwert; gleiche Werte hintereinander hat er zusammengelegt (#1080).
     Ohne Liste (Nachbau) oder bei leerer Liste bleibt es beim Einzelwert. */
  /* Beginnt die erste Stufe nach dem Nutzungsbeginn, traegt auch sie ihr
     Datum: sonst laese sich eine Stufe ab Januar wie eine ab August. Nur ein
     Vergleich zweier Tage, gerechnet wird nichts. */
  const ab = (s: { ab: string }, i: number) => (i > 0 || s.ab !== m.nutzung_von ? `ab ${datum(s.ab)} ` : "");
  const pStufen = m.personen_stufen ?? [];
  const personen =
    pStufen.length > 0
      ? pStufen.map((s, i) => `${ab(s, i)}${personenText(s.hundertstel)}`).join(", ")
      : m.personen_hundertstel == null
        ? "Personen fehlen"
        : personenText(m.personen_hundertstel);
  /* "Vorauszahlung" ausdruecklich davor: die Zahl allein las sich wie die
     Miete (Lasse, #1040, Nachtrag vom 2026-10-13). Welche Stufe sie nennt,
     sagt der Server: die im Zeitraum, nicht die aelteste (#1080). */
  const vStufen = m.vorauszahlung_stufen ?? [];
  const vz =
    vStufen.length > 0
      ? `Vorauszahlung ${vStufen.map((s, i) => `${ab(s, i)}${betragEur(s.monat_cent)}`).join(", ")} im Monat`
      : m.vorauszahlung_monat_cent == null
        ? "Vorauszahlung fehlt"
        : `Vorauszahlung ${betragEur(m.vorauszahlung_monat_cent)} im Monat`;
  return `${zeit}, ${personen}, ${vz}`;
}

/* Hundertstel Personen als „2 Personen“, „1,5 Personen“. Nur Schreibweise. */
function personenText(hundertstel: number): string {
  return `${String(hundertstel / 100).replace(".", ",")} ${hundertstel === 100 ? "Person" : "Personen"}`;
}
