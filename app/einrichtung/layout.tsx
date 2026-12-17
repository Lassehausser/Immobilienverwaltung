import type { Metadata } from "next";
import { Leseprovider } from "@/components/lesevorgang";
import { Leseleiste } from "@/components/leseleiste";
import { EntferntHinweise } from "@/components/entfernt-hinweise";
import { Einrichtungssperre } from "@/components/handy";

/* Der Rahmen um die ganze Einrichtung.

   Er gibt es erst seit dem 2026-09-22, und er hat genau einen Zweck: ein
   Layout ueberlebt den Wechsel zwischen den Seiten darunter, eine Seite
   nicht. Der Lesevorgang wohnt deshalb hier. Ohne diese Datei waere
   "kein Knopf wartet mehr" nicht zu halten - der Lauf stuerbe bei jedem
   Weiter. → ADR 0168

   Sonst tut er nichts: kein Markup, keine Gestaltung. Die Seiten bringen
   ihren `Seitenrahmen` weiterhin selbst mit. */
/* Reitertitel der Einrichtung. Das Layout ist ein Server-Bauteil, deshalb
   genuegt `metadata`; es ueberschreibt den Titel aus app/layout.tsx. */
export const metadata: Metadata = { title: "Einrichtung · Tectum" };

export default function EinrichtungLayout({ children }: { children: React.ReactNode }) {
  return (
    <Leseprovider>
      {/* Am Handy nur „Konto erstellen“, danach am Computer oder Tablet (#1519). */}
      <Einrichtungssperre>{children}</Einrichtungssperre>
      <Leseleiste />
      <EntferntHinweise />
    </Leseprovider>
  );
}
