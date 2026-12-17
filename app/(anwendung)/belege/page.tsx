import { redirect } from "next/navigation";

/* ===========================================================================
   Belege sind seit dem 2026-09-30 Teil der Dokumente: dieselbe Seite mit dem
   Schalter "Rechnungen" (Entscheidung des Projektinhabers). Diese Adresse
   bleibt, damit alte Verweise, Lesezeichen und `?objekt=` weiter tragen - sie
   leitet nur weiter. Die Erfassung (/belege/neu) und die einzelne Rechnung
   (/belege/[id]) bleiben, wo sie sind.
   =========================================================================== */
export default async function Belege({ searchParams }: { searchParams: Promise<{ objekt?: string }> }) {
  const { objekt } = await searchParams;
  redirect(`/dokumente?art=rechnung${objekt ? `&objekt=${encodeURIComponent(objekt)}` : ""}`);
}
