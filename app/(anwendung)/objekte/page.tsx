"use client";

import { SATZ_OHNE_OBJEKT } from "@/components/handy";
import { useEffect, useMemo, useState } from "react";
import { Seitenkopf } from "@/components/seitenkopf";
import { Tabs } from "@/components/tabs";
import { Karte, Hinweis } from "@/components/schale";
import { Verweisknopf } from "@/components/knopf";
import { IconPlus } from "@/components/icons";
import { api, ApiFehler, type Objekt, type Abrechnung, type OffenePunkteJeObjekt } from "@/app/anbindung";
import { anzahl, jahr } from "@/app/anbindung/format";
import { Objektkarte } from "@/components/objektkarte";
import { ANKER } from "@/components/tour/anker";

/* ===========================================================================
   Objekte, nach dem Spezimen: Seitenkopf mit Zaehler und Abrechnungsjahr,
   Tabs je Jahr, darunter ein Kartengitter mit Kennwerten und Statuszeile.

   Die Jahre kommen aus den Abrechnungen (ein Entwurf je Objekt und
   Wirtschaftsjahr), nicht aus einer festen Liste - wer nur 2026 hat, sieht
   nur 2026.

   Die Karte je Haus steht in components/objektkarte.tsx (#1168): was fuer
   die faellige Abrechnung offen ist, kommt vom Server, nicht aus einer
   Zaehlung der Belege hier. Bis zum 2026-10-30 zeigte die Karte einen Stand
   aus den eigenen Belegen ("3 Belege pruefen", rot oder gruen,
   Entscheidung vom 2026-09-10) und dazu Einheiten, Flaeche und Belegzahl.

   "Objekt anlegen" und die Karte selbst fuehren auf die Stammdaten-Seite
   (/objekte/{id}), die ein einzelnes Objekt anlegt oder aendert.
   =========================================================================== */

export default function Objekte() {
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  const [abrechnungen, setAbrechnungen] = useState<Abrechnung[]>([]);
  /* Was je Haus fuer die faellige Abrechnung offen ist, vom Server (ADR
     0273). `null`, solange es fehlt; dann steht die Karte ohne „Zu tun“. */
  const [offenePunkte, setOffenePunkte] = useState<OffenePunkteJeObjekt[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  /* Die Kaltmiete je Monat und Objekt, fertig vom Server (ADR 0109). Die
     Karte rechnet nichts; fehlt die Antwort, steht die Karte ohne Miete da. */
  const [mieten, setMieten] = useState<Record<string, number>>({});

  useEffect(() => {
    let aktiv = true;
    Promise.all([api().objekteLaden(), api().abrechnungenAuflisten(), api().offenePunkteLesen().catch(() => null)])
      .then(([o, a, p]) => {
        if (!aktiv) return;
        setObjekte(o);
        setAbrechnungen(a);
        setOffenePunkte(p);
      })
      .catch((e: unknown) => {
        if (!aktiv) return;
        setFehler(
          e instanceof ApiFehler
            ? e.message
            : "Die Objekte konnten nicht geladen werden.",
        );
      });
    return () => {
      aktiv = false;
    };
  }, []);

  /* Die Jahre kommen aus den Abrechnungen: ein Entwurf je Objekt und
     Wirtschaftsjahr. Ein Objekt gehoert zu jedem Jahr, fuer das es einen
     Entwurf hat. */
  const jahre = useMemo(() => {
    const menge = new Set(abrechnungen.map((a) => jahr(a.zeitraum_von)));
    return [...menge].sort((a, b) => b.localeCompare(a));
  }, [abrechnungen]);

  const aktivesJahr = gewaehlt ?? jahre[0] ?? "";

  useEffect(() => {
    if (!aktivesJahr) return;
    let aktiv = true;
    api()
      .finanzenLaden(Number(aktivesJahr))
      .then((f) => {
        if (!aktiv) return;
        setMieten(Object.fromEntries(f.objekte.map((x) => [x.objekt_id, x.kennzahlen.monatsmieteAktuellCent])));
      })
      .catch(() => {
        /* Ohne Finanzen bleibt die Karte ohne Miete - kein Fehler auf der
           Objekte-Seite fuer etwas, das auf ihr nur Beiwerk ist. */
      });
    return () => {
      aktiv = false;
    };
  }, [aktivesJahr]);

  const imJahr = new Set(
    abrechnungen.filter((a) => jahr(a.zeitraum_von) === aktivesJahr).map((a) => a.objekt_id),
  );
  const gezeigt = (objekte ?? []).filter((o) => imJahr.has(o.id));

  /* Gezaehlt wird, was zu sehen ist: die Objekte des gewaehlten Jahres. */
  const unterzeile =
    objekte === null
      ? undefined
      : aktivesJahr
        ? `Abrechnungsjahr ${aktivesJahr}, ${anzahl(gezeigt.length)} ${gezeigt.length === 1 ? "Objekt" : "Objekte"}`
        : `${anzahl(gezeigt.length)} ${gezeigt.length === 1 ? "Objekt" : "Objekte"}`;

  return (
    <>
      <div>
        <Seitenkopf
          titel="Objekte"
          unterzeile={unterzeile}
          aktion={
            /* Am Handy wird kein Objekt angelegt (#1519). */
            <Verweisknopf href="/objekte/neu" art="primaer" className="nicht-am-handy">
              <IconPlus />
              Objekt anlegen
            </Verweisknopf>
          }
        />
      </div>

      {fehler ? (
        <Hinweis art="fehler" titel="Objekte nicht geladen" className="mt-a5">
          {fehler}
        </Hinweis>
      ) : null}

      {objekte === null && !fehler ? (
        <p className="mt-a5 text-klein text-text/60">Objekte werden geladen …</p>
      ) : null}

      {objekte !== null && objekte.length === 0 ? (
        <Karte className="mt-a5">
          <h3>Noch kein Objekt angelegt</h3>
          <p className="mt-a2 text-text/70 lesetext nicht-am-handy">
            Legen Sie das erste über „Objekt anlegen“ an — mit seinen Einheiten,
            oder aus hochgeladenen Unterlagen.
          </p>
          {/* Am Handy gibt es „Objekt anlegen“ nicht (#1519). */}
          <p className="mt-a2 hidden text-text/70 lesetext nur-am-handy">{SATZ_OHNE_OBJEKT}</p>
        </Karte>
      ) : null}

      {objekte !== null && objekte.length > 0 ? (
        <>
          <Tabs
            beschriftung="Abrechnungsjahr"
            className="mt-a5"
            tabs={jahre.map((j) => ({ schluessel: j, text: j || "—" }))}
            aktiv={aktivesJahr}
            onWechsel={setGewaehlt}
          />

          {/* Spalten nach Platz statt nach Fensterbreite (#1448, 2026-11-02):
              bei 1024px neben der Leiste blieben drei Spalten zu je 200px,
              und die Karte schnitt Hinweis und Frist ab. Jetzt so viele,
              wie je 17rem bekommen. */}
          <ul className="mt-a5 grid gap-a4 grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))]">
            {gezeigt.map((o, kartenNr) => {
              const p = offenePunkte?.find((x) => x.objekt_id === o.id);
              return (
                /* Die Marke sitzt nur an der ersten Karte: der Rundgang zeigt
                   ein Beispiel, nicht jede Karte. */
                <Objektkarte
                  key={o.id}
                  objekt={o}
                  kaltmieteCent={mieten[o.id]}
                  punkte={p}
                  abrechnung={p ? abrechnungen.find((a) => a.objekt_id === o.id && a.zeitraum_von === p.zeitraum.von) : undefined}
                  anker={kartenNr === 0 ? ANKER.objekteErsteKarte : undefined}
                />
              );
            })}
          </ul>
        </>
      ) : null}
    </>
  );
}
