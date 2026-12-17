"use client";

import { useParams } from "next/navigation";
import { Rechnungsmaske } from "@/components/rechnungsmaske";

/* Eine Rechnung erfassen oder pruefen. Die Maske selbst ist seit dem
   2026-10-05 ein Baustein (components/rechnungsmaske.tsx, ADR 0292, Punkt
   5): sie traegt auch die Karten des Sammel-Pruefbildschirms. */
export default function BelegSeite() {
  const { id: roh } = useParams<{ id: string }>();
  return <Rechnungsmaske id={decodeURIComponent(roh)} />;
}
