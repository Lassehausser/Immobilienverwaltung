"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { mitRueckziel } from "@/app/rueckziel";
import { api, ApiFehler, type Beleg, type Objekt } from "@/app/anbindung";
import { objektWahltext } from "@/app/texte/objektwahl";
import { Liste } from "./feld";
import { Knopf, Textknopf } from "./knopf";
import { entferntMelden } from "./lesevorgang";
import { meldeEntfernt } from "./entfernt-hinweise";

/* ===========================================================================
   Zu welchem Objekt ein Dokument ohne Objekt passt, schon in der Liste
   (Issue #794, Lasses Entscheidung vom 2026-10-07; Server #872).

   Lasse im Lauf vom 2026-10-06: "Ich musste trotzdem die Rechnung oeffnen, um
   zu sehen, dass es nicht um [das Haus] ging. Das sollte direkt ersichtlich
   sein im Belegsammelscreen. Das System sollte leise fragen."

   Je `objekt_fall` eine Zeile, keine Kaesten (ADR 0307, Stufe 2):
   - `sicher`: welches Objekt erkannt ist; die Maske waehlt es vor.
   - `nicht_sicher`, `mehrere`: dass es zu pruefen ist; gewaehlt wird in der
     Maske.
   - `keines`: "passt zu keinem Ihrer Objekte" mit der gelesenen Anschrift und
     den drei Wegen: diesem Objekt zuordnen, entfernen, Objekt anlegen.
   - `unbekannt` oder fehlend: nichts. Es gibt nichts zu sagen.

   "Objekt anlegen" fuehrt auf die Seite "Objekt anlegen" mit der Anschrift
   nur als Ueberschrift; in das Formular wird nichts uebernommen (Lasse). Die
   Einrichtung, die Lasse vorschlug, ist in einem eingerichteten Konto fuer
   einen zweiten Durchlauf nicht geprueft (#872, "Nicht geprueft").
   =========================================================================== */

/* Wohin "Objekt anlegen" die Ueberschrift legt. Im Sitzungsspeicher und nicht
   in der Adresse: eine Anschrift gehoert nicht in die URL. */
export const OBJEKT_NEU_FUER = "hausverwaltung.objekt-neu-fuer";

/* Der kurze Name aus der gelesenen Anschrift: bis zum ersten Komma. */
export function anschriftKurz(gelesen: string): string {
  return gelesen.split(",")[0]?.trim() || gelesen.trim();
}

export function ObjektFall({
  beleg,
  objekte,
  onZugeordnet,
  onEntfernt,
}: {
  beleg: Beleg;
  objekte: Objekt[];
  onZugeordnet: (b: Beleg) => void;
  onEntfernt: (id: string) => void;
}) {
  const router = useRouter();
  /* Ein neues Objekt anlegen ist ein Umweg vom Dokument: danach fuehrt
     „Zurück …“ hierher (ADR 0373, #1041). */
  const hier = usePathname();
  const [wahl, setWahl] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const fall = beleg.objekt_id ? undefined : beleg.objekt_fall;

  async function tue(was: () => Promise<void>, sonst: string) {
    setLaeuft(true);
    setFehler(null);
    try {
      await was();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : sonst);
      setLaeuft(false);
    }
  }

  if (fall === "sicher") {
    const o = objekte.find((x) => x.id === beleg.vorschlag_objekt?.objekt_id);
    return o ? <p className="mt-a1 text-klein text-text/70">Erkannt: {objektWahltext(o, objekte)}</p> : null;
  }
  if (fall === "nicht_sicher" || fall === "mehrere") {
    return (
      <p className="mt-a1 text-klein text-taupe">
        {fall === "mehrere" ? "Passt zu mehreren Ihrer Objekte." : "Das Objekt ist nicht sicher erkannt."} Beim Prüfen wählen Sie es aus.
      </p>
    );
  }
  if (fall !== "keines") return null;

  const anschrift = beleg.gelesene_anschrift ?? "";
  const kurz = anschriftKurz(anschrift);
  return (
    <div className="mt-a2 text-klein">
      <p className="text-taupe">
        Passt zu keinem Ihrer Objekte{anschrift ? `: ${anschrift}` : ""}.
      </p>
      <div className="mt-a2 flex flex-wrap items-end gap-a3">
        <div className="min-w-[14rem]">
          <Liste
            beschriftung="Diesem Objekt zuordnen"
            moeglichkeiten={[{ wert: "", text: "Objekt wählen" }, ...objekte.map((o) => ({ wert: o.id, text: objektWahltext(o, objekte) }))]}
            value={wahl}
            onChange={(e) => setWahl(e.target.value)}
          />
        </div>
        <Knopf
          art="sekundaer"
          groesse="klein"
          disabled={laeuft || wahl === ""}
          /* Ein Klick hier ist keine Vorbelegung (Messung, #872): false. */
          onClick={() => void tue(async () => onZugeordnet(await api().belegZuordnen(beleg.id, wahl, false)), "Das Dokument konnte nicht zugeordnet werden.")}
        >
          Zuordnen
        </Knopf>
        <Textknopf
          className="text-klein"
          onClick={() => void tue(async () => { const r = await api().belegEntfernen(beleg.id); entferntMelden(beleg.id); meldeEntfernt(beleg.name, r.wiederherstellen); onEntfernt(beleg.id); }, "Das Dokument konnte nicht entfernt werden.")}
        >
          Entfernen
        </Textknopf>
        {kurz ? (
          <Textknopf
            className="text-klein"
            onClick={() => {
              try { window.sessionStorage.setItem(OBJEKT_NEU_FUER, kurz); } catch { /* ohne Ueberschrift */ }
              router.push(mitRueckziel("/objekte/neu", hier));
            }}
          >
            {kurz} anlegen
          </Textknopf>
        ) : null}
      </div>
      {fehler ? <p role="alert" className="mt-a1 text-red">{fehler}</p> : null}
    </div>
  );
}
