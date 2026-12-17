"use client";

import { useEffect, useState } from "react";
import { Karte, Hinweis } from "./schale";
import { Knopf, Textknopf } from "./knopf";
import { Feld } from "./feld";
import { api, ApiFehler, type Objekt, type OffeneZustimmung, type Zustimmungsstand } from "@/app/anbindung";
import { betragEur, centAus, datum } from "@/app/anbindung/format";
import { heuteOrtszeit } from "@/app/tagesgruss";

/* ===========================================================================
   Der offene Punkt "Hat der Mieter zugestimmt?" (ADR 0119, Issue #155).

   Steht am Haus, unter den Mietverhaeltnissen, und nur solange die Frage
   offen ist: was keine Zustimmung braucht, ist kein Punkt, und was
   beantwortet ist, verschwindet.

   Das Nein hat zwei Gestalten, und der Unterschied ist der ganze Punkt: man
   hat sich auf eine andere Zahl geeinigt - dann wird die Stufe darauf gesetzt
   - oder es bleibt beim alten Preis - dann faellt die Stufe weg und die
   vorige laeuft weiter. Das Feld darf deshalb leer bleiben, und was leer
   heisst, steht dabei; geraten werden muss nichts.

   Eine Sperre gibt es nicht: eine offene Zustimmung haelt keine Abrechnung
   an. Die Kaltmiete geht in keine Betriebskostenabrechnung ein.
   =========================================================================== */

const heute = () => heuteOrtszeit();

export function Frage({
  punkt,
  name,
  onBeantwortet,
}: {
  punkt: OffeneZustimmung;
  name: string;
  onBeantwortet: (stand: Zustimmungsstand) => void;
}) {
  const [am, setAm] = useState(heute());
  const [nein, setNein] = useState(false);
  const [vereinbart, setVereinbart] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function antworten(zugestimmt: boolean) {
    setLaeuft(true);
    setFehler(null);
    try {
      const antwort = zugestimmt
        ? ({ zugestimmt: true, am } as const)
        : ({ zugestimmt: false, am, stattdessen_kaltmiete_cent: vereinbart.trim() === "" ? null : centAus(vereinbart) } as const);
      if (!zugestimmt && vereinbart.trim() !== "" && antwort.zugestimmt === false && antwort.stattdessen_kaltmiete_cent === null) {
        setFehler("Die vereinbarte Kaltmiete ist keine Zahl. Leer lassen heißt: es bleibt beim bisherigen Betrag.");
        return;
      }
      const ergebnis = await api().zustimmungBeantworten(punkt.mietanpassung_id, antwort);
      onBeantwortet(ergebnis.zustimmung);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Unerwarteter Fehler.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <li className="py-a4 border-t border-beige-32 first:border-t-0">
      <p className="text-fliess">
        Hat <strong>{name}</strong> der Erhöhung
        {punkt.kaltmiete_alt_cent !== null ? <> von <span className="zahlen">{betragEur(punkt.kaltmiete_alt_cent)}</span></> : null}
        {punkt.kaltmiete_neu_cent !== null ? <> auf <span className="zahlen">{betragEur(punkt.kaltmiete_neu_cent)}</span></> : null}
        {" "}ab dem <span className="zahlen">{datum(punkt.gilt_ab)}</span> zugestimmt?
      </p>

      {fehler ? (
        /* Ohne Titel: der Satz sagt selbst, was los ist (ADR 0307). */
        <Hinweis art="fehler" className="mt-a3">
          {fehler}
        </Hinweis>
      ) : null}

      <div className="mt-a3 grid gap-a3 tablet:grid-cols-[180px_1fr] tablet:items-end">
        <Feld beschriftung="Am" type="date" value={am} onChange={(e) => setAm(e.target.value)} />
        {!nein ? (
          <div className="flex flex-wrap items-center justify-end gap-a3">
            <Knopf art="sekundaer" onClick={() => setNein(true)} disabled={laeuft}>
              Nein
            </Knopf>
            <Knopf art="primaer" onClick={() => antworten(true)} disabled={laeuft || !am}>
              Ja, zugestimmt
            </Knopf>
          </div>
        ) : null}
      </div>

      {nein ? (
        <div className="mt-a3 grid gap-a3 tablet:grid-cols-[240px_1fr] tablet:items-end">
          <Feld
            beschriftung="Vereinbarte Kaltmiete"
            inputMode="decimal"
            einheit="€"
            placeholder="leer"
            value={vereinbart}
            onChange={(e) => setVereinbart(e.target.value)}
            hilfe="Leer heißt: es bleibt beim bisherigen Betrag."
          />
          <div className="flex flex-wrap items-center justify-end gap-a4">
            <Textknopf onClick={() => setNein(false)} disabled={laeuft} className="font-medium">
              Zurück
            </Textknopf>
            <Knopf art="primaer" onClick={() => antworten(false)} disabled={laeuft || !am}>
              {laeuft ? "Wird eingetragen …" : "Nein eintragen"}
            </Knopf>
          </div>
        </div>
      ) : null}
    </li>
  );
}

export const STAND_TEXT: Record<Zustimmungsstand, string> = {
  erteilt: "Die Zustimmung ist eingetragen; die neue Kaltmiete gilt.",
  verweigert: "Das Nein ist eingetragen; die Kaltmiete ist entsprechend gesetzt.",
  offen: "Die Frage bleibt offen.",
  nicht_noetig: "Für diesen Anlass ist keine Zustimmung nötig.",
};

export function Zustimmungsfragen({ objekt }: { objekt: Objekt }) {
  const [punkte, setPunkte] = useState<OffeneZustimmung[] | null>(null);
  const [beantwortet, setBeantwortet] = useState<Zustimmungsstand | null>(null);

  /* Nur die Mietverhaeltnisse dieses Hauses - die Route liefert alle. */
  const eigene = new Map<string, string>();
  for (const e of objekt.einheiten) {
    for (const mv of e.mietverhaeltnisse) {
      eigene.set(mv.id, `${mv.hauptmieter.nachname}${e.bezeichnung ? ` (${e.bezeichnung})` : ""}`);
    }
  }

  useEffect(() => {
    let aktiv = true;
    api()
      .offeneZustimmungen()
      .then((alle) => {
        if (aktiv) setPunkte(alle);
      })
      .catch(() => {
        if (aktiv) setPunkte([]);
      });
    return () => {
      aktiv = false;
    };
  }, [objekt.id]);

  const hier = (punkte ?? []).filter((p) => eigene.has(p.mietverhaeltnis_id));
  if (hier.length === 0 && !beantwortet) return null;

  return (
    <Karte className="mt-a3">
      {beantwortet ? (
        <Hinweis art="erfolg" titel="Eingetragen" className={hier.length ? "mb-a4" : ""}>
          {STAND_TEXT[beantwortet]}
        </Hinweis>
      ) : null}
      {hier.length > 0 ? (
        <>
          <h3>Zustimmung des Mieters</h3>
          <ul className="mt-a2">
            {hier.map((p) => (
              <Frage
                key={p.mietanpassung_id}
                punkt={p}
                name={eigene.get(p.mietverhaeltnis_id) ?? "der Mieter"}
                onBeantwortet={(stand) => {
                  setBeantwortet(stand);
                  setPunkte((alle) => (alle ?? []).filter((x) => x.mietanpassung_id !== p.mietanpassung_id));
                }}
              />
            ))}
          </ul>
        </>
      ) : null}
    </Karte>
  );
}
