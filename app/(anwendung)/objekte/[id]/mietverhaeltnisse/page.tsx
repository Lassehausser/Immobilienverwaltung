"use client";

import { useEffect, useState } from "react";
import { useNachSpeichern } from "@/app/nach-speichern";
import { useParams, useSearchParams } from "next/navigation";
import { Seitenkopf } from "@/components/seitenkopf";
import { Textverweis } from "@/components/knopf";
import { IconPfeilLinks } from "@/components/icons";
import { MietverhaeltnisseErfassung } from "@/components/mietverhaeltnisse-erfassung";
import { api } from "@/app/anbindung";
import { einheitName as lageOderNummer } from "@/app/texte/einheitwahl";

/* Mietverhaeltnisse eines Objekts nachtraeglich pflegen - derselbe Baustein
   wie Schritt 5 der Einrichtung, hier fuer ein Objekt. */
export default function ObjektMietverhaeltnisse() {
  const nachSpeichern = useNachSpeichern();
  const { id: roh } = useParams<{ id: string }>();
  const id = decodeURIComponent(roh);
  const [name, setName] = useState<string>("");
  /* `?einheit=<id>`: nur die Mietverhaeltnisse dieser Wohnung (Zeile der
     Objektseite). Ohne: alle des Hauses, wie bisher. */
  const suche = useSearchParams();
  const nurEinheit = suche.get("einheit") ?? undefined;
  /* `?mv=<id>`: dieses Mietverhaeltnis steht gleich als Formular offen. */
  const sofortBearbeiten = suche.get("mv") ?? undefined;
  const [einheitName, setEinheitName] = useState<string>("");

  useEffect(() => {
    let aktiv = true;
    api()
      .objekteLaden()
      .then((os) => {
        if (!aktiv) return;
        const o = os.find((x) => x.id === id);
        setName(o?.bezeichnung ?? "");
        const i = o?.einheiten.findIndex((e) => e.id === nurEinheit) ?? -1;
        if (o && i >= 0) setEinheitName(lageOderNummer(o.einheiten[i].bezeichnung, i + 1));
      })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, [id, nurEinheit]);

  const zurueck = `/objekte/${encodeURIComponent(id)}`;
  return (
    <>
      <Textverweis href={zurueck} className="inline-flex items-center gap-a2 text-klein">
        <IconPfeilLinks groesse={16} />
        Zum Objekt
      </Textverweis>
      <Seitenkopf
        titel={einheitName ? `Mietverhältnisse ${einheitName}` : "Mietverhältnisse"}
        unterzeile={name || undefined}
      />
      <div className="mt-a5 max-w-[760px]">
        <MietverhaeltnisseErfassung objektId={id} zurueckHref={zurueck} weiterHref={zurueck} weiterText="Speichern" nurEinheit={nurEinheit} sofortBearbeiten={sofortBearbeiten} onBlockGespeichert={() => { nachSpeichern(); }} />
      </div>
    </>
  );
}
