"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis } from "@/components/schale";
import { Textverweis } from "@/components/knopf";
import { IconPfeilLinks } from "@/components/icons";
import { Kaufbewertungsformular, formularAus, type Kaufbewertungsformular as Formular } from "@/components/kaufbewertung-formular";
import { api, ApiFehler, type Kaufbewertungsrumpf } from "@/app/anbindung";

/* Die Angaben einer Bewertung aendern (ADR 0349). Dasselbe Formular wie
   beim Anlegen, mit den gespeicherten Eingaben darin. */

export default function KaufbewertungAendern() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const [anfang, setAnfang] = useState<Formular | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let lebt = true;
    api()
      .kaufbewertungLaden(id)
      .then((k) => { if (lebt) setAnfang(formularAus(k.bezeichnung, k.eingaben)); })
      .catch((e: unknown) => { if (lebt) setFehler(e instanceof ApiFehler ? e.message : "Die Bewertung konnte nicht geladen werden."); });
    return () => { lebt = false; };
  }, [id]);

  async function speichern(rumpf: Kaufbewertungsrumpf) {
    await api().kaufbewertungAendern(id, rumpf);
    router.push(`/finanzen/bewertungen/${encodeURIComponent(id)}`);
  }

  return (
    <>
      <Textverweis href={`/finanzen/bewertungen/${encodeURIComponent(id)}`} className="inline-flex items-center gap-a2 text-klein">
        <IconPfeilLinks groesse={16} />
        Zurück zur Bewertung
      </Textverweis>
      <div className="mt-a3">
        <Seitenkopf titel="Angaben ändern" unterzeile={anfang?.bezeichnung} />
      </div>
      {fehler ? <Hinweis art="fehler" titel="Bewertung nicht geladen" className="mt-a5">{fehler}</Hinweis> : null}
      {anfang ? <Kaufbewertungsformular anfang={anfang} knopftext="Änderungen speichern" aendern onSpeichern={speichern} /> : null}
      {!anfang && !fehler ? <p role="status" className="mt-a5 text-klein text-text/60">Die Bewertung wird geladen …</p> : null}
    </>
  );
}
