"use client";

import { useEffect, useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis } from "@/components/schale";
import { Textverweis } from "@/components/knopf";
import { IconPfeilLinks } from "@/components/icons";
import { ObjektAusUnterlagen } from "@/components/objekt-aus-unterlagen";
import { vertragZuPruefen } from "@/components/dokumentstand";
import { anzahl } from "@/app/anbindung/format";

/* ===========================================================================
   „Mietverträge prüfen“: alle gelesenen Mietverträge, die weder geprüft noch
   übernommen noch ein früherer Vertrag sind, auf einer Seite (Nico,
   2026-10-28: „Wo finde ich diese Verträge, die hochgeladen wurden, aber
   nicht geprüft oder als Einheit angelegt wurden?“).

   Bis dahin standen sie unter „Dokumente“ hinter dem Schalter „nicht
   übernommen“, und jeder musste einzeln geöffnet werden. Die Zahl „zu prüfen“
   dort zählt nur Rechnungen (Sammelprüfung unter /belege/pruefen).

   Gezeigt wird dieselbe Prüfung wie beim Anlegen aus Unterlagen
   (components/objekt-aus-unterlagen.tsx), nur ohne Lesen: die Verträge sind
   schon gelesen. Welche es sind, sagt dieselbe Regel wie der Stand „zu
   prüfen“ in der Liste (`vertragZuPruefen`).
   =========================================================================== */

export default function MietvertraegePruefen() {
  const [ids, setIds] = useState<string[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  /* Einmal beim Öffnen. Was hier übernommen wird, bleibt bis zum Verlassen
     als erledigt auf der Seite stehen, statt aus der Liste zu springen. */
  useEffect(() => {
    let aktiv = true;
    api()
      .belegeAuflisten()
      .then((alle) => {
        if (aktiv) setIds(alle.filter(vertragZuPruefen).map((b) => b.id));
      })
      .catch((f: unknown) => {
        if (aktiv) setFehler(f instanceof ApiFehler ? f.message : "Die Dokumente ließen sich nicht laden.");
      });
    return () => {
      aktiv = false;
    };
  }, []);

  return (
    <>
      <Textverweis href="/dokumente" className="inline-flex items-center gap-a2 text-klein">
        <IconPfeilLinks groesse={16} />
        Zu den Dokumenten
      </Textverweis>
      <Seitenkopf
        titel="Mietverträge prüfen"
        unterzeile={ids === null || ids.length === 0 ? undefined : ids.length === 1 ? "Ein Mietvertrag ist noch nicht übernommen." : `${anzahl(ids.length)} Mietverträge sind noch nicht übernommen.`}
      />
      {fehler ? (
        <Hinweis art="fehler" titel="Nicht geladen" className="mt-a5 max-w-[760px]">{fehler}</Hinweis>
      ) : ids === null ? null : ids.length === 0 ? (
        <p className="mt-a5 text-text">Kein Mietvertrag wartet auf Prüfung.</p>
      ) : (
        <ObjektAusUnterlagen belegIds={ids} ohneLesen />
      )}
    </>
  );
}
