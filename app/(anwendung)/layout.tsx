import { Anwendungsrahmen } from "@/components/anwendungsrahmen";
import { Leseprovider } from "@/components/lesevorgang";
import { Leseleiste } from "@/components/leseleiste";
import { Suspense } from "react";
import { EntferntHinweise } from "@/components/entfernt-hinweise";
import { Rueckknopf } from "@/components/rueckknopf";
import { Aufblende } from "@/components/aufblende";
import { Handysperre } from "@/components/handy";
import { NachOben } from "@/components/nach-oben";

/* Routengruppe "(anwendung)": alle Seiten nach der Einrichtung teilen sich
   diesen Rahmen. Die Klammern halten den Namen aus der Adresse heraus -
   /objekte bleibt /objekte. */
export default function AnwendungsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    /* Der Lesevorgang auch hier, nicht nur in der Einrichtung (ADR 0292,
       ADR 0168): wer Rechnungen hochlaedt und die Seite wechselt, nimmt das
       Lesen mit, und die Leiste sagt, was laeuft und was nicht lesbar war. */
    <Leseprovider>
    <Anwendungsrahmen>
      {/* Der Auftritt der Seite: die obersten Bloecke steigen beim Oeffnen von
          unten an ihren Platz. Die Klasse sitzt hier und nicht in jeder Seite,
          weil sie fuer die ganze Anwendung gilt - und weil eine neue Seite sie
          dann von allein bekommt, statt dass jemand daran denken muss.

          Bewegt werden die direkten Kinder dieses Behaelters, also genau das,
          was eine Seite als oberste Bloecke zurueckgibt.

          Der Abrechnungslauf liegt ebenfalls unter (anwendung) und schaltet
          ihn in seinem eigenen Layout mit `auftritt-aus` wieder ab. Die
          Einrichtung haengt an einem anderen Rahmen und ist nicht betroffen.
          → ADR 0110 */}
      <div className="auftritt">
        {/* Nach einem Umweg der Knopf zurueck, auf jeder Zielseite (ADR 0373,
            #1041). In Suspense, weil er die Adresse liest. */}
        <Suspense fallback={null}>
          <Rueckknopf />
        </Suspense>
        {/* Am Handy nur die Seiten zum Schauen und Einwerfen (#1519). */}
        <Handysperre>{children}</Handysperre>
      </div>
    </Anwendungsrahmen>
    <Leseleiste mitSeitenleiste />
    {/* Eine neue Seite beginnt oben, Zurueck behaelt die Hoehe. */}
    <NachOben />
    {/* „‹Name› entfernt – Zurückholen“, über den Wechsel der Seite hinweg
        (ADR 0330, #921). */}
    <EntferntHinweise />
    {/* Nach der Tour hell aus dem Schwarz, sonst nichts (components/aufblende.tsx). */}
    <Aufblende />
    </Leseprovider>
  );
}
