"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Seitenkopf } from "@/components/seitenkopf";
import { Textverweis } from "@/components/knopf";
import { IconPfeilLinks } from "@/components/icons";
import { Kaufbewertungsformular, leeresFormular } from "@/components/kaufbewertung-formular";
import { api, type Kaufbewertungsrumpf } from "@/app/anbindung";
import { heuteOrtszeit } from "@/app/tagesgruss";

/* ===========================================================================
   Ein Objekt vor dem Kauf bewerten (ADR 0349): die Angaben in sechs
   Schritten, danach die Uebersicht. Gespeichert wird erst am Ende.
   =========================================================================== */

export default function NeueKaufbewertung() {
  const router = useRouter();
  /* Das Kaufdatum beginnt mit heute. Einmal beim ersten Zeichnen bestimmt. */
  const [anfang] = useState(() => leeresFormular(heuteOrtszeit()));

  async function speichern(rumpf: Kaufbewertungsrumpf) {
    const k = await api().kaufbewertungAnlegen(rumpf);
    router.push(`/finanzen/bewertungen/${encodeURIComponent(k.id)}`);
  }

  return (
    <>
      <Textverweis href="/finanzen" className="inline-flex items-center gap-a2 text-klein">
        <IconPfeilLinks groesse={16} />
        Zurück zu Finanzen
      </Textverweis>
      <div className="mt-a3">
        <Seitenkopf
          titel="Objekt vor dem Kauf bewerten"
          unterzeile="Sechs Schritte. Was gesetzlich oder üblich festliegt, ist vorbelegt. Ihre Bankkonditionen und Ihr Steuersatz nicht."
        />
      </div>
      <Kaufbewertungsformular anfang={anfang} knopftext="Bewertung erstellen" entwurf onSpeichern={speichern} />
    </>
  );
}
