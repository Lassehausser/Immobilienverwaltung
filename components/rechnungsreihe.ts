import { belegOffen, geltendeArt, kostenart, type Beleg } from "@/app/anbindung";
import { betragEur, datum } from "@/app/anbindung/format";
import { RECHNUNG_OHNE_ABSENDER } from "@/app/texte/pruefenseite";

/* ===========================================================================
   Die Reihe der offenen Rechnungen, eine Regel fuer die Sammelpruefung und
   die Einzelseite (#1036).

   - Offen ist eine Rechnung, an der `belegOffen` etwas findet, und die schon
     gelesen ist. Eine, deren Lesung noch laeuft, steht nicht in der Reihe:
     sie oeffnete sonst als leere Maske (Notiz 6).
   - Ihr Haus ist das zugeordnete, sonst das sicher erkannte (`objekt_fall`
     „sicher“ mit `vorschlag_objekt`, #794). Bis zum 2026-10-13 zaehlte nur
     das zugeordnete, und frisch gelesene Rechnungen standen bei „0 offen“
     (Notiz 13; Lasse, Frage 12).
   - Hausgeld- und Messdienstabrechnungen zuerst (#1783, Nico am
     2026-11-18: „die Abrechnungen zuerst“), danach die aelteste zuerst, wie
     gelesen wird.
   =========================================================================== */

export function wirdGelesen(b: Pick<Beleg, "status" | "lesefehler">): boolean {
  return b.status === "abgelegt" && !b.lesefehler;
}

export function hausVon(b: Pick<Beleg, "objekt_id" | "objekt_fall" | "vorschlag_objekt">): string | null {
  return b.objekt_id ?? (b.objekt_fall === "sicher" ? b.vorschlag_objekt?.objekt_id ?? null : null);
}

/* Ob ein Dokument eine Abrechnung ist, die vorn steht (#1783). */
export function abrechnungVorn(b: Pick<Beleg, "dokumentart" | "geltende_art">): boolean {
  const art = geltendeArt(b);
  return art === "hausgeldabrechnung" || art === "messdienstabrechnung";
}

/* Die offenen, gelesenen Rechnungen: Abrechnungen vorn, sonst aelteste zuerst. */
export function offeneReihe(belege: readonly Beleg[], ausser: readonly string[] = []): Beleg[] {
  return belege
    .filter((b) => b.kostenbeleg && belegOffen(b).length > 0 && !ausser.includes(b.id) && !wirdGelesen(b))
    .sort((x, y) => Number(abrechnungVorn(y)) - Number(abrechnungVorn(x)) || (x.erstellt_am < y.erstellt_am ? -1 : x.erstellt_am > y.erstellt_am ? 1 : 0));
}

/* Die naechste offene Rechnung nach dem Speichern einer (C4): erst im
   selben Haus, dann die uebrigen, jeweils die aelteste. Null, wenn keine
   mehr offen ist. */
export function naechsteOffene(belege: readonly Beleg[], gespeichert: Pick<Beleg, "id" | "objekt_id" | "objekt_fall" | "vorschlag_objekt">): Beleg | null {
  const reihe = offeneReihe(belege, [gespeichert.id]);
  const haus = hausVon(gespeichert);
  return (haus ? reihe.find((b) => hausVon(b) === haus) : undefined) ?? reihe[0] ?? null;
}

/* Kopf einer Karte in „Rechnungen prüfen“ (#1783, Notiz 34; Nico am
   2026-11-18). Oben der Lieferant, sonst die Kostenart, sonst ein fester
   Satz; nie der gebildete Name „Rechnung 32 – …“: dessen Nummer zaehlt je
   Art und rueckt nach, wenn ein anderes Dokument abgelegt wird. Darunter
   Datum, Betrag und die Kostenarten, soweit gelesen. */
export function kartenkopf(b: Pick<Beleg, "lieferant" | "rechnungsdatum" | "bruttobetrag_cent" | "positionen" | "erstellt_am">): { titel: string; zeile: string } {
  const arten = [...new Set(b.positionen.map((p) => p.kostenart_code).filter(Boolean))]
    .map((c) => kostenart(c)?.bezeichnung ?? c)
    /* Nicht mit Komma: manche Namen tragen eines („Allgemeinstrom, Beleuchtung“). */
    .join(" / ");
  const lieferant = b.lieferant.trim();
  const titel = lieferant || arten || RECHNUNG_OHNE_ABSENDER;
  const teile = [
    b.rechnungsdatum ? datum(b.rechnungsdatum) : null,
    b.bruttobetrag_cent != null ? betragEur(b.bruttobetrag_cent) : null,
    lieferant && arten ? arten : null,
  ].filter(Boolean);
  return { titel, zeile: teile.join(" · ") || `Hochgeladen am ${datum(b.erstellt_am)}` };
}
