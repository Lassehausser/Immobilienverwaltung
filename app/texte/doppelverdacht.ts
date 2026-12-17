// Die Saetze zu einem Doppelverdacht (ADR 0130, Issue #191).
//
// Der Kern (lib/doppelerfassung.ts) sagt, WARUM zwei Belege sich aehnlich
// sehen — zwei Gruende, als Befund mit Feldern, ohne deutschen Satz. Was der
// Vermieter liest, steht hier und gehoert der Oberflaeche (ADR 0049).
//
// **Drei Dinge, die der Satz nicht tun darf:**
//
// Er darf nicht behaupten, es sei dieselbe Rechnung. Bei `rechnungsnummer`
// schlaegt die Regel auch dann an, wenn die Summen auseinandergehen — und das
// ist kein Fehler der Regel, sondern ihr Zweck: die falsch getrennte
// mehrseitige Rechnung traegt auf beiden Blaettern dieselbe Nummer und
// verschiedene Betraege.
//
// Er darf nicht wie eine Sperre klingen. Der Beleg ist bestaetigt, wenn dieser
// Satz erscheint. Er haelt nichts auf.
//
// Er nennt die Angaben des **anderen** Dokuments, nicht die des eben
// bestaetigten. Sonst liest der Vermieter seine eigene Eingabe noch einmal
// und weiss nicht, wonach er suchen soll.
//
// Und seit ADR 0365 (#1100): er sagt nicht, welches zuerst kam. Der Verdacht
// steht an jedem unbestaetigten Exemplar, und die Oberflaeche kennt die
// Reihenfolge nicht. Kein "bereits", kein "schon"; das andere ist ein
// "weiteres" Dokument. So stimmt der Satz an beiden Exemplaren und nach dem
// Bestaetigen. Aufbau nach dem Meldungskatalog (U71): die Angaben des
// anderen, dann die Frage; hoechstens zwei Saetze, kein "Bitte" (ADR 0334).

import { betragEur, datum } from "@/app/anbindung/format";
import type { Doppelverdacht } from "@/app/anbindung";

/* Der zweite Satz bei gleicher Nummer, wenn der Betrag abweicht (Nico am
   2026-10-14): so sieht eine mehrseitige Rechnung aus, die beim Einlesen
   falsch getrennt wurde. Nicos Wortlaut sagte „ein Blatt derselben
   Rechnung“; „Blatt“ ist nach ADR 0145 im Nutzertext verboten und wird von
   scripts/pruefe-woerter.mjs abgelehnt. Hier deshalb „eine Seite“, bis Nico
   das Wort bestaetigt. */
const BETRAG_WEICHT_AB = "Der Betrag weicht ab; vielleicht ist es eine Seite derselben Rechnung.";

/**
 * Titel und Satz zu einem Verdacht. Der Titel steht fett darueber.
 *
 * `eigenerBetragCent` ist der Bruttobetrag des Dokuments, an dem der Hinweis
 * steht, wie der Server ihn liefert (`Beleg.bruttobetrag_cent`). Ob der
 * Betrag abweicht, sagt der Server nicht: `Doppelverdacht` (lib/vertrag.ts,
 * lib/doppelerfassung.ts) traegt nur den Betrag des anderen, und der Grund
 * `rechnungsnummer` unterscheidet nicht. Die Oberflaeche vergleicht deshalb
 * die beiden Cent-Werte des Servers auf Gleichheit, und nur das; sie
 * rechnet nichts (Regel 3). Fehlt der eigene Betrag, bleibt die Frage. Der
 * Betrag des anderen ist nie leer: in den Bestand kommen nur Dokumente mit
 * Betrag (`zaehltFuerDasDoppel` in lib/server/doppelverdacht.ts).
 */
export function doppelverdachtText(
  d: Doppelverdacht,
  eigenerBetragCent: number | null = null,
): { titel: string; satz: string } {
  /* Was von dem anderen Beleg bekannt ist, in der Reihenfolge, in der man
     danach sucht: wer, wann, wie viel. Fehlt etwas, faellt es weg statt als
     Gedankenstrich dazustehen. */
  const teile = [
    d.lieferant,
    d.rechnungsdatum ? datum(d.rechnungsdatum) : null,
    betragEur(d.bruttobetragCent),
  ].filter((x): x is string => x !== null && x !== "");

  if (d.grund === "rechnungsnummer") {
    return {
      titel: "Gleiche Rechnungsnummer",
      satz: `Zu diesem Objekt liegt ein weiteres Dokument mit der Nummer `
        + `„${d.rechnungsnummer ?? "—"}“ vor: ${teile.join(", ")}. `
        + (betragWeichtAb(eigenerBetragCent, d.bruttobetragCent) ? BETRAG_WEICHT_AB : "Ist es dieselbe Rechnung?"),
    };
  }
  return {
    titel: "Gleicher Lieferant, gleiches Datum, gleicher Betrag",
    satz: `Zu diesem Objekt liegt ein weiteres Dokument mit demselben Lieferanten, `
      + `demselben Datum und demselben Betrag vor: ${teile.join(", ")}. `
      + "Ist es dieselbe Rechnung?",
  };
}

/* Ein reiner Gleichheitsvergleich zweier Cent-Werte vom Server. Ohne
   eigenen Betrag keine Aussage. */
function betragWeichtAb(eigener: number | null, anderer: number | null): boolean {
  return typeof eigener === "number" && typeof anderer === "number" && eigener !== anderer;
}

/* Das Kassenzeichen eines Gebuehrenbescheids, nur zum Ansehen (ADR 0314,
   Issue #795). Es zaehlt nicht fuer das Doppel und laesst sich nicht
   berichtigen; der Satz sagt das, damit niemand es als Rechnungsnummer
   nachtraegt. */
export const KASSENZEICHEN_INFO =
  "Steht auf dem Bescheid. Es zählt nicht als Rechnungsnummer und nicht für die Erkennung doppelter Rechnungen.";

export function kassenzeichenHilfe(kassenzeichen: string): string {
  return `Kassenzeichen laut Bescheid: ${kassenzeichen}. Es zählt nicht als Rechnungsnummer.`;
}
