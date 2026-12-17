"use client";

import { useEffect, useState } from "react";
import { api, type Abrechnung } from "@/app/anbindung";
import { abrechnungsjahr } from "@/app/anbindung/format";
import { abrechnungsziel } from "@/app/abrechnungsziel";
import { Verweisknopf } from "./knopf";
import { zurAbrechnung } from "@/app/texte/pruefenseite";

/* ===========================================================================
   Der Weg nach dem Pruefen der Rechnungen eines Objekts zu seiner Abrechnung
   (#1783, Punkt 5; Notiz 36: „Es gibt keinen Knopf, der mich weiterführt“).

   Welches Jahr faellig ist, sagt der Server (`offenePunkteLesen`, dasselbe
   Jahr wie auf der Objektkarte); die Abrechnung dazu ist die mit demselben
   Zeitraumbeginn, wie in der Objektliste. Findet sich keine, fuehrt der
   Knopf ohne Jahr zu den Abrechnungen dieses Objekts. Gerechnet wird nichts.
   Bis die Antwort da ist, steht nichts: sonst sprang die Beschriftung.
   =========================================================================== */

export function ZurAbrechnung({ objektId, rueckziel, className = "" }: {
  objektId: string;
  /* Woher man kam, fuer den Rueckweg aus der Abrechnung (ADR 0373). */
  rueckziel: string;
  className?: string;
}) {
  const [ziel, setZiel] = useState<{ abrechnung: Abrechnung | null } | null>(null);
  useEffect(() => {
    let aktiv = true;
    Promise.all([
      api().offenePunkteLesen().catch(() => { /* Dann ohne Jahr: der Knopf fuehrt in die Liste. */ return null; }),
      api().abrechnungenAuflisten().catch(() => { /* Dann ohne Jahr: der Knopf fuehrt in die Liste. */ return null; }),
    ])
      .then(([punkte, abrechnungen]) => {
        if (!aktiv) return;
        const p = punkte?.find((x) => x.objekt_id === objektId);
        const a = p ? abrechnungen?.find((x) => x.objekt_id === objektId && x.zeitraum_von === p.zeitraum.von) ?? null : null;
        setZiel({ abrechnung: a });
      });
    return () => {
      aktiv = false;
    };
  }, [objektId]);
  if (ziel === null) return null;
  const a = ziel.abrechnung;
  return (
    <Verweisknopf href={a ? abrechnungsziel(a) : `/abrechnungen?objekt=${encodeURIComponent(objektId)}`} rueckziel={rueckziel} art="primaer" className={className}>
      {zurAbrechnung(a ? abrechnungsjahr(a) : null)}
    </Verweisknopf>
  );
}
