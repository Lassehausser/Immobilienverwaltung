"use client";

import { useEffect, useState } from "react";
import { api, type Pruefung } from "@/app/anbindung";
import type { Abrechnungshinweis, Zahlungsmonat } from "@/lib/vertrag";
import { rechnungInAnderemJahrInfo, zahlungNaheZeitraumendeInfo } from "@/app/texte/abrechnungshinweise";
import type { Zahlungsmonatszeile } from "@/components/hindernisbuendel";

/* ===========================================================================
   „Wann bezahlt?“ im Schritt „Kosten“, seit dem 2026-11-09.

   Beim Abflussprinzip zaehlt eine Rechnung in dem Jahr, in dem sie bezahlt
   wurde. Zwei Hinweise des Servers fragen danach (ADR 0355, Punkte 4 und 5):
   eine Rechnung kurz vor Ende des Zeitraums (`zahlung_nahe_zeitraumende`)
   und eine, die nach ihrem Datum in ein anderes Jahr faellt, obwohl ihre
   Leistung in dieses reicht (`rechnung_in_anderem_jahr`). Bis hierher
   standen sie unter „Zur Kenntnis“ im Schritt „Prüfen“, und beantworten
   liess sich nur an der Rechnung. Jetzt je Rechnung eine Karte im
   Durchgang der Kostenfragen (components/kostenfragen.tsx) mit der
   Monatswahl; die Monate liefert der Server an der Rechnung
   (`zahlungsfrage.monate`). Mit einem Monat (im Grenzmonat mit dem Tag) ist
   der Hinweis am Server weg.
   =========================================================================== */

type Frage = Extract<Abrechnungshinweis, { art: "rechnung_in_anderem_jahr" | "zahlung_nahe_zeitraumende" }>;

const istFrage = (h: Abrechnungshinweis): h is Frage =>
  h.art === "rechnung_in_anderem_jahr" || h.art === "zahlung_nahe_zeitraumende";

/** Die Rechnungen mit „Wann bezahlt?“, je Rechnung einmal, in der Reihenfolge des Servers. */
export function wannBezahltFragen(p: Pruefung): Frage[] {
  const gesehen = new Set<string>();
  return (p.hinweise_abrechnung ?? []).filter(istFrage).filter((h) => {
    if (gesehen.has(h.beleg_id)) return false;
    gesehen.add(h.beleg_id);
    return true;
  });
}

/**
 * Die Rechnungen mit „Wann bezahlt?“ als Zeilen fuer den Durchgang, je mit
 * den Monaten zur Wahl und dem Betrag aus der Liste der Belege. Null, solange
 * die Liste laedt; scheitert sie, ohne Monate (die Karte nennt dann den Weg
 * zur Rechnung).
 */
export function useZahlungszeilen(p: Pruefung | null): Zahlungsmonatszeile[] | null {
  const fragen = p ? wannBezahltFragen(p) : [];
  const braucht = fragen.length > 0;
  const [jeBeleg, setJeBeleg] = useState<Map<string, { monate: Zahlungsmonat[]; betrag_cent: number | null }> | null>(null);

  useEffect(() => {
    if (!braucht || jeBeleg !== null) return;
    let aktiv = true;
    api()
      .belegeAuflisten()
      .then((belege) => {
        if (aktiv) setJeBeleg(new Map(belege.map((b) => [b.id, { monate: b.zahlungsfrage?.monate ?? [], betrag_cent: b.bruttobetrag_cent ?? null }])));
      })
      .catch(() => {
        if (aktiv) setJeBeleg(new Map());
      });
    return () => {
      aktiv = false;
    };
  }, [braucht, jeBeleg]);

  if (p === null) return null;
  if (!braucht) return [];
  if (jeBeleg === null) return null;
  return fragen.map((h) => ({
    beleg: h.beleg_id,
    lieferant: h.lieferant,
    rechnungsdatum: h.rechnungsdatum,
    betrag_cent: h.art === "rechnung_in_anderem_jahr" ? h.betrag_cent : jeBeleg.get(h.beleg_id)?.betrag_cent ?? null,
    monate: jeBeleg.get(h.beleg_id)?.monate ?? [],
    info: h.art === "rechnung_in_anderem_jahr" ? rechnungInAnderemJahrInfo(h) : zahlungNaheZeitraumendeInfo(h),
  }));
}
