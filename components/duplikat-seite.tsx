"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiFehler, type Beleg, type Objekt } from "@/app/anbindung";
import { betragEur, datum, uhrzeit } from "@/app/anbindung/format";
import { Seitenkopf } from "./seitenkopf";
import { Karte, Hinweis } from "./schale";
import { Knopf, Textverweis, Verweisknopf } from "./knopf";
import { Statusmarke } from "./status";
import { Kennwerte, type Kennwert } from "./kennwerte";
import { Blattansicht, useBlatt } from "./blattpruefer";
import { IconPfeilLinks } from "./icons";
import { exemplarEntfernen } from "./duplikat-entfernen";
import { dokumentstand } from "./dokumentstand";
import {
  DUPLIKATTITEL,
  behaltenZiel,
  duplikatfall,
  kopfsatz,
  entfernenText,
  exemplare,
  type Duplikatfall,
  type Exemplar,
} from "./duplikat";

/* ===========================================================================
   Die Duplikat-Seite (ADR 0367): die Exemplare eines Duplikats auf einer
   eigenen Seite nebeneinander, ab Desktop-Breite in zwei Spalten, darunter
   untereinander. Je Exemplar Name, Stand, die Angaben, an denen das Duplikat
   erkannt ist, und das Dokument selbst (`Blattansicht` wie auf der
   Dokumentseite, ohne Rahmen).

   Je unbestaetigtem Exemplar "Behalten" (ein Verweis in seine Pruefung,
   Punkt 2) und Entfernen mit dem Wort des vorhandenen Hinweises. Bestaetigt
   wird hier nichts, und einen Ein-Klick gibt es hier nicht (Verworfene
   Alternativen). Welche Exemplare und in welcher Reihenfolge, sagt
   components/duplikat.ts.
   =========================================================================== */

export function DuplikatSeite({ id }: { id: string }) {
  const router = useRouter();
  const [stand, setStand] = useState<{ alle: Beleg[]; objekte: Objekt[] } | null>(null);
  const [fehler, setFehler] = useState<Ladestand | null>(null);
  const [runde, setRunde] = useState(0);

  useEffect(() => {
    let aktiv = true;
    Promise.all([api().belegeAuflisten(), api().objekteLaden()])
      .then(([alle, objekte]) => {
        if (!aktiv) return;
        if (!alle.some((b) => b.id === id)) {
          setFehler({ art: "weg" });
          return;
        }
        setFehler(null);
        setStand({ alle, objekte });
      })
      .catch((f: unknown) => {
        if (aktiv) setFehler({ art: "fehler", text: f instanceof ApiFehler ? f.message : "Das Dokument konnte nicht geladen werden." });
      });
    return () => { aktiv = false; };
  }, [id, runde]);

  const neuLaden = useCallback(() => setRunde((n) => n + 1), []);
  /* Nach dem Entfernen: war es das geoeffnete, zur Liste; sonst neu laden.
     Nach „Zurückholen“ laedt die Seite ebenfalls neu (`neuLaden`). */
  const nachEntfernen = useCallback((entfernt: string) => {
    if (entfernt === id) router.push("/dokumente");
    else neuLaden();
  }, [id, router, neuLaden]);

  const beleg = stand?.alle.find((b) => b.id === id) ?? null;
  const fall = beleg ? duplikatfall(beleg) : null;
  const reihe = beleg ? exemplare(beleg, stand!.alle) : [];
  const objektname = (oid: string | null | undefined) => stand?.objekte.find((o) => o.id === oid)?.bezeichnung ?? null;

  return (
    <>
      <Seitenkopf
        titel={fall ? DUPLIKATTITEL[fall] : "Duplikat"}
        unterzeile={beleg ? [objektname(beleg.objekt_id), reihe.length > 1 ? `${reihe.length} Exemplare` : null].filter(Boolean).join(", ") || undefined : undefined}
      />

      {fehler ? <Ladehinweis stand={fehler} onErneut={neuLaden} /> : null}

      {!stand && !fehler ? <p className="mt-a5 text-klein text-text/60">Dokument wird geladen …</p> : null}

      {beleg && fall === null ? (
        <p className="mt-a5 text-klein text-text/70">
          Zu diesem Dokument ist kein Duplikat mehr bekannt.{" "}
          <Textverweis href={`/dokumente/${encodeURIComponent(id)}`}>Zum Dokument</Textverweis>
        </p>
      ) : null}

      {beleg && fall ? (
        <>
          <p className="mt-a4 max-w-[var(--breite-lesetext)] text-klein text-text/70">
            {kopfsatz(fall, beleg, reihe)}
          </p>
          {/* Zwei Spalten erst ab Desktop-Breite: darunter ist neben der
              Leiste fuer zwei Dokumentansichten mit ihren Knoepfen kein
              Platz (Probe im Nachbau bei 800 px). */}
          <ul className="mt-a5 grid items-start gap-a4 desktop:grid-cols-2">
            {reihe.map((e) => (
              <li key={e.beleg.id} className="min-w-0">
                <Exemplarkarte
                  e={e}
                  fall={fall}
                  objektname={objektname(e.beleg.objekt_id)}
                  onEntfernt={nachEntfernen}
                  onZurueckgeholt={neuLaden}
                />
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="mt-a5 flex flex-wrap items-center gap-a3">
        <Verweisknopf href="/dokumente" art="still" className="mr-auto">
          <IconPfeilLinks groesse={20} />
          Zurück zu den Dokumenten
        </Verweisknopf>
      </div>
    </>
  );
}

/* Warum die Seite nichts zeigt. `weg`: das Dokument steht nicht (mehr) in
   der Liste, ein neuer Versuch hilft nicht, und „Zurück zu den Dokumenten“
   steht darunter. Deshalb neutral und ohne „Wiederholen“ (ADR 0334,
   Punkt 5, „Knöpfe an Meldungen“). `fehler`: der Server hat abgesagt, dann
   rot mit „Wiederholen“; „Zurück“ zaehlt dort nicht als anderer Weg
   (docs/oberflaeche/ARBEITSWEISE.md). Bis zur Nachpruefung zu #1094 stand
   beides rot als „Dokument nicht geladen“ mit „Wiederholen“. */
export type Ladestand = { art: "weg" } | { art: "fehler"; text: string };

export function Ladehinweis({ stand, onErneut }: { stand: Ladestand; onErneut: () => void }) {
  if (stand.art === "weg") {
    return <Hinweis art="neutral" className="mt-a5">Dieses Dokument gibt es nicht mehr.</Hinweis>;
  }
  return (
    <Hinweis
      art="fehler"
      titel="Dokument nicht geladen"
      className="mt-a5"
      aktion={<Knopf art="sekundaer" groesse="klein" onClick={onErneut}>Wiederholen</Knopf>}
    >
      {stand.text}
    </Hinweis>
  );
}

/* Die Angaben, an denen das Duplikat erkannt ist: bei derselben Datei der
   Dateiname und, soweit gelesen, Lieferant, Nummer, Datum und Betrag; beim
   Verdacht diese vier immer. Alles, wie
   der Server es liefert, nur formatiert. */
export function merkmale(b: Beleg, fall: Duplikatfall, objektname: string | null): Kennwert[] {
  /* Mit Uhrzeit: zwei Exemplare vom selben Tag sahen sonst gleich aus;
     #1094 nennt die Hochladezeit. Form wie in der Rechnungsmaske. */
  const zeilen: Kennwert[] = [{ beschriftung: "Abgelegt am", wert: b.erstellt_am ? `${datum(b.erstellt_am)}, ${uhrzeit(b.erstellt_am)} Uhr` : "—" }];
  if (fall === "verdacht") {
    zeilen.push(
      { beschriftung: "Lieferant", wert: b.lieferant.trim() || "—" },
      { beschriftung: "Rechnungsnummer", wert: b.rechnungsnummer || "—" },
      { beschriftung: "Rechnungsdatum", wert: datum(b.rechnungsdatum) },
      { beschriftung: "Betrag", wert: betragEur(b.bruttobetrag_cent) },
    );
  } else {
    zeilen.push({ beschriftung: "Datei", wert: b.original_dateiname || "—" });
    /* Auch bei derselben Datei die gelesenen Angaben, sofern es sie gibt
       (Entscheidung von Nico, Nachpruefung zu #1094). Ohne Lesung keine
       Zeilen mit Strich: was fehlt, ist hier nicht das Merkmal. */
    const lieferant = b.lieferant.trim();
    if (lieferant) zeilen.push({ beschriftung: "Lieferant", wert: lieferant });
    if (b.rechnungsnummer) zeilen.push({ beschriftung: "Rechnungsnummer", wert: b.rechnungsnummer });
    if (b.rechnungsdatum) zeilen.push({ beschriftung: "Rechnungsdatum", wert: datum(b.rechnungsdatum) });
    if (b.bruttobetrag_cent !== null) zeilen.push({ beschriftung: "Betrag", wert: betragEur(b.bruttobetrag_cent) });
  }
  zeilen.push({ beschriftung: "Objekt", wert: objektname ?? "—" });
  return zeilen;
}

function Exemplarkarte({
  e,
  fall,
  objektname,
  onEntfernt,
  onZurueckgeholt,
}: {
  e: Exemplar<Beleg>;
  fall: Duplikatfall;
  objektname: string | null;
  onEntfernt: (id: string) => void;
  /* Nach „Zurückholen“: die Seite laedt neu. */
  onZurueckgeholt: () => void;
}) {
  const b = e.beleg;
  const { blatt, blattfehler, neuLaden } = useBlatt(b.id, true);
  const [seite, setSeite] = useState(1);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const ziel = behaltenZiel(b);
  const entfernen = entfernenText(b, fall);
  const s = dokumentstand(b);

  /* Derselbe Ablauf wie in den Hinweisen: entfernen, aus der Lesung nehmen,
     „‹Name› entfernt – Zurückholen“ (ADR 0330). */
  async function weg() {
    setLaeuft(true);
    setFehler(null);
    try {
      await exemplarEntfernen(b, { entfernt: onEntfernt, zurueckgeholt: onZurueckgeholt });
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : fall === "verdacht" ? "Die Rechnung konnte nicht entfernt werden." : "Die Kopie konnte nicht entfernt werden.");
      setLaeuft(false);
    }
  }

  return (
    <Karte>
      <h2 className="min-w-0 break-words text-h3">{b.name}</h2>
      {/* "Erstes Exemplar" neben dem Stand, nicht darueber: so beginnen die
          Angaben in beiden Spalten auf derselben Hoehe. */}
      <div className="mt-a2 flex flex-wrap items-center gap-a3">
        <Statusmarke art={s.art}>{s.text}</Statusmarke>
        {e.erstes ? <span className="text-klein text-text/60">Erstes Exemplar</span> : null}
      </div>
      <Kennwerte zeilen={merkmale(b, fall, objektname)} className="mt-a3" />
      {ziel || entfernen ? (
        <div className="mt-a4 flex flex-wrap items-center gap-a3">
          {ziel ? <Verweisknopf href={ziel} groesse="klein">Behalten</Verweisknopf> : null}
          {entfernen ? (
            <Knopf art="still" groesse="klein" onClick={() => void weg()} disabled={laeuft}>
              {laeuft ? "Wird entfernt …" : entfernen}
            </Knopf>
          ) : null}
        </div>
      ) : null}
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
      <div className="mt-a4">
        <Blattansicht
          ansicht={blatt}
          fehler={blattfehler}
          rahmen={[]}
          aktiv={null}
          onAktiv={() => {}}
          seite={seite}
          onSeite={setSeite}
          dokument="des Dokuments"
          /* Solange gelesen wird: der Balken ueber dem Blatt (Nico 2026-10-16). */
          liest={b.liest_gerade === true}
          onNeuLaden={neuLaden}
        />
      </div>
    </Karte>
  );
}
