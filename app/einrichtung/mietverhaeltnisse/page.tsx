"use client";

import { Suspense } from "react";
import { Seitenrahmen } from "@/components/seitenrahmen";
import { MietverhaeltnisseErfassung } from "@/components/mietverhaeltnisse-erfassung";

/* Schritt 4 der Einrichtung: alle Objekte, danach der Abschluss. Der Inhalt
   ist der Baustein MietverhaeltnisseErfassung, der auch auf der
   Stammdaten-Seite steht.

   `umfang="einrichtung"`: hier wird eingerichtet und nicht gepflegt. Die
   Maske zeigt, was die erste Abrechnung braucht - Mieter, Laufzeit,
   Vorauszahlung -, verlangt die Vorauszahlung und stellt Kaution, Miete und
   Personenzahl hinter einen Aufklapper. Auf der Stammdatenseite steht
   derselbe Baustein ohne diese Angabe und zeigt alles. → ADR 0200, ADR 0132 */
export default function Mietverhaeltnisse() {
  return (
    <Seitenrahmen
      aktuell="mietverhaeltnisse"
      titel="Mietverhältnisse"
    >
      {/* Der Baustein liest `?feld=` und `?zurueck=` aus der Adresse
          (`app/feld-fokus.ts`). Die gibt es beim Vorab-Erzeugen der Seite
          nicht, und ohne diese Grenze bricht `next build` hier ab. Der
          Rahmen steht weiter im vorab erzeugten HTML; nur der Inhalt kommt
          erst im Browser, wo er seine Daten ohnehin erst laedt. */}
      <Suspense fallback={null}>
        <MietverhaeltnisseErfassung
          umfang="einrichtung"
          zurueckHref="/einrichtung/objekt"
          weiterHref="/einrichtung/abschluss"
          weiterText="Weiter zum Abschluss"
        />
      </Suspense>
    </Seitenrahmen>
  );
}
