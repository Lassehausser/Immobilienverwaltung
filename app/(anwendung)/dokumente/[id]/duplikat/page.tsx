"use client";

import { useParams } from "next/navigation";
import { DuplikatSeite } from "@/components/duplikat-seite";

/* Die Duplikat-Seite eines Dokuments (ADR 0367, Punkt 1): seine Exemplare
   nebeneinander. Der Baustein ist components/duplikat-seite.tsx, der reine
   Teil components/duplikat.ts. */
export default function Duplikat() {
  const { id: roh } = useParams<{ id: string }>();
  return <DuplikatSeite id={decodeURIComponent(roh)} />;
}
