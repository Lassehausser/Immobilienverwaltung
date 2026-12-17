"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis } from "@/components/schale";
import { api, ApiFehler } from "@/app/anbindung";
import { abrechnungsziel } from "@/app/abrechnungsziel";

/* ===========================================================================
   Eine Abrechnung: nur noch die Weiterleitung in den Lauf.

   Bis zum 2026-11-09 stand hier eine eigene Seite: die Tabelle der Kosten,
   die Doppelbefunde und der Knopf, der den Lauf
   startete. Dieselbe Tabelle und dieselben Doppelbefunde stehen im Schritt
   „Kosten“, und die Positionen ohne Schluessel zeigt schon „Prüfen“ als
   Hindernis. Der Vermieter sah dieselben Zeilen bis zu dreimal, und die
   Seite war nur der Knopf davor (Nico: „dann nehm sie raus“).

   Die Adresse bleibt, weil Verweise und Lesezeichen auf sie zeigen: sie
   fuehrt an denselben Ort wie ein Klick in der Liste (app/abrechnungsziel.ts).
   =========================================================================== */

export default function AbrechnungSeite() {
  /* Der Routenparameter kommt URL-kodiert an (":" als %3A); die Kennung
     der Abrechnung ist die dekodierte Form. */
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const router = useRouter();
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    api()
      .abrechnungLaden(id)
      .then((a) => {
        if (aktiv) router.replace(abrechnungsziel(a));
      })
      .catch((e: unknown) => {
        if (!aktiv) return;
        setFehler(e instanceof ApiFehler ? e.message : "Die Abrechnung konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id, router]);

  return fehler ? (
    <>
      <Seitenkopf titel="Abrechnung" />
      <Hinweis art="fehler" titel="Abrechnung nicht geladen" className="mt-a5">
        {fehler}
      </Hinweis>
    </>
  ) : (
    <p className="text-klein text-text/60">Abrechnung wird geladen …</p>
  );
}
