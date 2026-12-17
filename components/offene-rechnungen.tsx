"use client";

import { useEffect, useState } from "react";
import { api, type Beleg } from "@/app/anbindung";
import { betragEur, datum } from "@/app/anbindung/format";
import { useLesevorgang } from "./lesevorgang";
import { wirdGelesen } from "./rechnungsreihe";
import { useLeseTakt } from "./lese-takt";
import { Statusmarke, type Statusart } from "./status";
import { Knopf, Verweisknopf } from "./knopf";

/* ===========================================================================
   „Gelesen, zu prüfen“ unter dem Hochladen der Rechnungen (ADR 0292, Punkt 2,
   Issue #579).

   Nach dem Hochladen springt die Seite nicht mehr. Hier steht, was offen ist:
   jede Rechnung, die noch nicht als geprueft gespeichert ist, in der
   Reihenfolge, in der gelesen wird: die aelteste oben (#1036, Notiz 6; bis
   zum 2026-10-13 die neueste zuerst, und die Liste fuellte sich von unten). Die Liste kommt vom Server und nicht aus dem, was in diesem Reiter
   hochgeladen wurde: sie ueberlebt das Neuladen, und eine Rechnung von
   gestern steht genauso da. Sie laedt im Takt des Lesevorgangs neu, damit
   eine gelesene Rechnung ihren Absender bekommt, sobald er da ist.
   =========================================================================== */

/* Am Status, nicht an der Art: ein gelesenes Blatt kann ohne erkannte Art
   dastehen, und es ist trotzdem gelesen. */
function stand(b: Beleg, wirdGelesen: boolean): { art: Statusart; text: string } {
  if (b.status === "nicht_lesbar" || b.lesefehler || b.dokumentart === "unlesbar") return { art: "fehler", text: "nicht lesbar" };
  /* `liest_gerade`: der Server liest oder fuegt den Stapel ohne Station
     noch zusammen (ADR 0362, #1035). */
  if (b.status === "abgelegt") return { art: "neutral", text: wirdGelesen || b.liest_gerade === true ? "wird gelesen" : "noch nicht gelesen" };
  return { art: "pruefen", text: "gelesen, zu prüfen" };
}

/* Am Handy so flach wie „Alle … prüfen“ auf der Dokumentseite. */
const ZEILENKNOPF = "handy:min-h-[36px]";

export function OffeneRechnungen() {
  const { takt, laeuft } = useLesevorgang();
  const [offen, setOffen] = useState<Beleg[] | null>(null);
  /* **Nachladen, solange eine Zeile noch nicht gelesen ist** (Nachpruefung
     zu #1036). Eine liegengebliebene Rechnung liest der Server im
     Hintergrund, angestossen vom Abruf der Belegliste (ADR 0362, Punkt 8);
     der Lesevorgang hier weiss davon nichts, und `takt` zaehlt nicht. Bis zum
     2026-10-15 blieb ihr „Prüfen“ deshalb grau, bis jemand neu lud. Jetzt
     fragt die Liste im Takt des Lesevorgangs nach (components/lese-takt.ts). */
  const { runde, rundeFertig } = useLeseTakt((offen ?? []).some(wirdGelesen), offen !== null);

  useEffect(() => {
    let aktiv = true;
    api().belegeAuflisten()
      .then((bs) => {
        if (!aktiv) return;
        setOffen(
          /* Ohne Klick uebernommene sind nicht zu pruefen (ADR 0315). */
          bs.filter((b) => b.kostenbeleg && !b.vom_nutzer_geprueft && b.uebernahme !== "ungeprueft")
            .sort((x, y) => (x.erstellt_am < y.erstellt_am ? -1 : 1)),
        );
      })
      /* Gescheitert: die alte Liste bleibt stehen (Pruefrunde 2; bis dahin
         verschwand sie). Nur beim ersten Laden gibt es keine. */
      .catch(() => { if (aktiv) setOffen((alt) => alt ?? []); })
      /* Erfolg oder Fehler: die naechste Runde wird gestellt. */
      .finally(() => { if (aktiv) rundeFertig(); });
    return () => { aktiv = false; };
  }, [takt, laeuft, runde, rundeFertig]);

  if (!offen || offen.length === 0) return null;

  return (
    <section className="mx-auto mt-a6 max-w-[760px]">
      <div className="mb-a2 flex flex-wrap items-baseline justify-between gap-a3">
        <h2 className="text-h3">Gelesen, zu prüfen</h2>
        {/* Der Sammel-Pruefbildschirm (ADR 0292, Punkt 3). Grau, solange
            noch gelesen wird: sonst oeffnete er Karten ohne Lesung (#1197,
            Notiz 4). Bis zum 2026-10-16 „Alle Rechnungen abarbeiten“. */}
        {laeuft || offen.some(wirdGelesen) ? (
          <Knopf art="primaer" groesse="klein" disabled>Alle Rechnungen prüfen</Knopf>
        ) : (
          <Verweisknopf href="/belege/pruefen" art="primaer" groesse="klein">
            Alle Rechnungen prüfen
          </Verweisknopf>
        )}
      </div>
      <ul className="divide-y divide-beige-32 border-y border-beige-32">
        {offen.map((b) => {
          const s = stand(b, laeuft);
          return (
            /* Ab Tablet-Breite ohne Umbruch der Zeile: ein langer Absender
               bricht im Namen um und schiebt Marke und Knopf nicht mehr unter
               das Datum (#1036, Notiz 7). Darunter stehen Marke und Knopf
               unter dem Namen: bei 375 px blieben dem Namen sonst rund 50 px,
               er brach mitten im Wort, und das Datum lief unter die Marke
               (UI-Pruefung zu #1036, 2026-10-15). */
            <li key={b.id} className="flex flex-col gap-a2 py-a3 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-a3">
              <div className="min-w-0 tablet:flex-1">
                <p className="font-medium break-words">{b.lieferant.trim() || b.name}</p>
                <p className="mt-a1 text-klein text-text/60 zahlen">
                  {[b.rechnungsdatum ? datum(b.rechnungsdatum) : null, b.bruttobetrag_cent != null ? betragEur(b.bruttobetrag_cent) : null]
                    .filter(Boolean).join(" · ") || `Hochgeladen am ${datum(b.erstellt_am)}`}
                </p>
              </div>
              {/* Unter Tablet-Breite steht der Knopf am rechten Rand, in jeder
                  Zeile an derselben Stelle, wie breit die Marke auch ist, und
                  ist flacher (Lasse, 2026-11-06). */}
              <div className="flex shrink-0 items-center justify-between gap-a3 tablet:justify-start">
                <Statusmarke art={s.art}>{s.text}</Statusmarke>
                {/* Noch nicht gelesen: grau, bis die Lesung da ist (#1036,
                    Notiz 6). Sonst oeffnete der Knopf eine leere Maske. */}
                {b.status === "abgelegt" && !b.lesefehler ? (
                  <Knopf art="sekundaer" groesse="klein" className={ZEILENKNOPF} disabled>Prüfen</Knopf>
                ) : (
                  <Verweisknopf href={`/belege/${encodeURIComponent(b.id)}`} art="sekundaer" groesse="klein" className={ZEILENKNOPF}>
                    Prüfen
                  </Verweisknopf>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
