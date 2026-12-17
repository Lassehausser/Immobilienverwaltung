"use client";

import { useEffect, useState } from "react";
import { Bereichsseite } from "@/components/einstellungen";
import { Karte, Hinweis } from "@/components/schale";
import { Liste } from "@/components/feld";
import { Textknopf } from "@/components/knopf";
import { Rueckfrage } from "@/components/rueckfrage";
import { mitteilen } from "@/components/mitteilung";
import { ROLLENWAHL, nachDemAendern, zurueckgeholtSatz, zurueckholenSatz } from "@/components/bekannte-namen";
import { api, amServer, ApiFehler } from "@/app/anbindung";
import type { BekannterName, Namensrolle } from "@/lib/vertrag";

/* Einstellungen > Bekannte Namen (ADR 0389, 0394; #918, #945).

   Je Name eine Zeile: der Name, wie er zuerst gelesen wurde, und wer er ist.
   Die Rolle aendert sich sofort beim Waehlen, wie ein Schalter. Entfernen
   fragt vorher, weil danach jedes Dokument mit dem Namen wieder fragt.

   Wechselt ein Name weg von „jemand anderes“ und liegen seinetwegen
   Abrechnungen im Archiv, fragt ein Fenster, ob sie zurueckkommen. „Im
   Archiv lassen“ schickt nichts (ADR 0394, Punkt 2). */
export default function BekannteNamenSeite() {
  const [namen, setNamen] = useState<BekannterName[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [entfernen, setEntfernen] = useState<BekannterName | null>(null);
  const [zurueck, setZurueck] = useState<{ id: string; anzahl: number } | null>(null);
  const gebaut = amServer("bekannteNamenLesen");

  useEffect(() => {
    if (!gebaut) return;
    let aktiv = true;
    api()
      .bekannteNamenLesen()
      .then((n) => {
        if (aktiv) setNamen(n);
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e.message : "Die bekannten Namen konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [gebaut]);

  async function rolleSetzen(eintrag: BekannterName, rolle: Namensrolle) {
    if (rolle === eintrag.rolle) return;
    setLaeuft(eintrag.id);
    setFehler(null);
    try {
      const antwort = await api().bekannterNameAendern(eintrag.id, rolle);
      setNamen((alt) => alt?.map((n) => (n.id === antwort.name.id ? antwort.name : n)) ?? alt);
      const folge = nachDemAendern(antwort);
      if (folge.zurueckholen > 0) setZurueck({ id: antwort.name.id, anzahl: folge.zurueckholen });
      else if (folge.satz) mitteilen(folge.satz);
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Rolle konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(null);
    }
  }

  async function entfernenBestaetigt(eintrag: BekannterName) {
    setEntfernen(null);
    setLaeuft(eintrag.id);
    setFehler(null);
    try {
      await api().bekannterNameEntfernen(eintrag.id);
      setNamen((alt) => alt?.filter((n) => n.id !== eintrag.id) ?? alt);
      mitteilen("Entfernt.");
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Der Name konnte nicht entfernt werden.");
    } finally {
      setLaeuft(null);
    }
  }

  async function zurueckholen(id: string) {
    setZurueck(null);
    setLaeuft(id);
    setFehler(null);
    try {
      mitteilen(zurueckgeholtSatz((await api().bekannterNameZurueckholen(id)).length));
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Abrechnungen konnten nicht zurückgeholt werden.");
    } finally {
      setLaeuft(null);
    }
  }

  return (
    <Bereichsseite
      titel="Bekannte Namen"
      unterzeile="Namen aus Ihren Verträgen und Abrechnungen und wer sie sind. Die Antwort gilt für jedes Dokument mit diesem Namen."
    >
      {fehler ? (
        /* Ohne Titel: der Satz sagt selbst, was los ist (ADR 0307). */
        <Hinweis art="fehler" className="mb-a4">
          {fehler}
        </Hinweis>
      ) : null}
      <Karte>
        {!gebaut ? (
          <p className="text-klein text-text/70">Diese Liste gibt es noch nicht.</p>
        ) : namen === null && !fehler ? (
          <p className="text-klein text-text/60">Namen werden geladen …</p>
        ) : namen?.length === 0 ? (
          <p className="text-klein text-text/70">
            Noch keine. Ein Name kommt hierher, sobald Sie beim Prüfen eines Vertrags oder einer Abrechnung sagen, wer er ist.
          </p>
        ) : namen ? (
          <ul className="flex flex-col divide-y divide-[var(--glas-kante)]">
            {namen.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center gap-x-a4 gap-y-a2 py-a3 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-1 basis-[12rem] break-words text-fliess font-medium">{n.name}</span>
                <Liste
                  beschriftung={`Wer ist ${n.name}?`}
                  beschriftungVersteckt
                  moeglichkeiten={ROLLENWAHL}
                  value={n.rolle}
                  disabled={laeuft !== null}
                  onChange={(e) => void rolleSetzen(n, e.target.value as Namensrolle)}
                  className="w-[18rem] max-w-full"
                />
                <Textknopf onClick={() => setEntfernen(n)} disabled={laeuft !== null} className="text-klein">
                  Entfernen
                </Textknopf>
              </li>
            ))}
          </ul>
        ) : null}
      </Karte>

      {entfernen ? (
        <Rueckfrage
          titel={`„${entfernen.name}“ entfernen?`}
          satz="Dokumente mit diesem Namen fragen danach wieder, wer er ist."
          jaText="Entfernen"
          fokusAufZurueck
          onJa={() => void entfernenBestaetigt(entfernen)}
          onZurueck={() => setEntfernen(null)}
        />
      ) : null}

      {zurueck ? (
        <Rueckfrage
          titel="Abrechnungen zurückholen?"
          satz={zurueckholenSatz(zurueck.anzahl)}
          jaText="Zurückholen"
          zurueckText="Im Archiv lassen"
          onJa={() => void zurueckholen(zurueck.id)}
          onZurueck={() => setZurueck(null)}
        />
      ) : null}
    </Bereichsseite>
  );
}
