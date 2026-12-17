"use client";

import { useEffect, useMemo, useState } from "react";
import { Seitenkopf } from "@/components/seitenkopf";
import { Hinweis } from "@/components/schale";
import { Verweisknopf } from "@/components/knopf";
import { Hinweiskarte, Umsatzliste, Umsatzzeile } from "@/components/umsatzliste";
import { VollBeleg, VollDokument, VollHaken } from "@/components/icons";
import { api, ApiFehler, type Abrechnung, type Objekt } from "@/app/anbindung";
import { Feld, Liste } from "@/components/feld";
import { objektWahltext } from "@/app/texte/objektwahl";
import { anzahl, datum, jahr } from "@/app/anbindung/format";
import { abrechnungsziel } from "@/app/abrechnungsziel";
import { ANKER } from "@/components/tour/anker";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Abrechnungen: ein Entwurf je Objekt und Jahr.

   Bis zum 2026-09-30 ein Kartengitter mit einer Summe der umlagefaehigen
   Positionen, die die Seite selbst zusammengezaehlt hat. Jetzt eine Liste je
   Wirtschaftsjahr, eine Zeile je Abrechnung, die ganze Zeile fuehrt hinein.
   Die Summe ist entfallen: die Oberflaeche rechnet nicht (ADR 0045), und der
   Server liefert sie hier nicht. So traegt die Seite ein Objekt wie hundert.

   Seit dem 2026-10-01 mit Filtern: Suche, Objekt, Mieter oder Einheit, Jahr
   (Projektinhaber, Variante A). Eine Abrechnung gibt es je Objekt und Jahr,
   nicht je Mieter - Mieter und Einheit fuehren deshalb zur Abrechnung des
   Objekts, in dem sie liegen. Beim Mieter zusaetzlich nur die Jahre, in
   denen sein Mietverhaeltnis lief. Verglichen werden nur Daten, gerechnet
   wird nichts.
   =========================================================================== */

/* Ein Eintrag der Auswahl "Mieter oder Einheit": zu welchem Objekt er fuehrt
   und, beim Mieter, in welchem Zeitraum er dort wohnte. */
type Personwahl = { wert: string; text: string; objektId: string; von?: string; bis?: string | null };


function personenwahl(objekte: readonly Objekt[]): Personwahl[] {
  const liste: Personwahl[] = [];
  for (const o of objekte) {
    o.einheiten.forEach((e, ei) => {
      const einheit = einheitName(e.bezeichnung, ei + 1);
      liste.push({ wert: `einheit:${e.id}`, text: `${einheit}, ${o.bezeichnung}`, objektId: o.id });
      for (const mv of e.mietverhaeltnisse) {
        const name = [mv.hauptmieter.vorname, mv.hauptmieter.nachname].filter((x) => x.trim()).join(" ");
        if (!name) continue;
        liste.push({
          wert: `mieter:${mv.id}`,
          text: `${name} (${einheit}, ${o.bezeichnung})`,
          objektId: o.id,
          von: mv.beginn,
          bis: mv.ende,
        });
      }
    });
  }
  return liste;
}

const stand: Record<Abrechnung["status"], { text: string }> = {
  entwurf: { text: "Entwurf" },
  geprueft: { text: "geprüft" },
  versendet: { text: "versendet" },
  ersetzt: { text: "ersetzt" },
};

export default function Abrechnungen() {
  const [liste, setListe] = useState<Abrechnung[] | null>(null);
  const [objekte, setObjekte] = useState<Objekt[]>([]);
  const [fehler, setFehler] = useState<string | null>(null);
  const [suche, setSuche] = useState("");
  /* Vom Objekt her (#1199) beginnt die Liste auf dieses Objekt gefiltert,
     aus der Adresse gelesen wie auf der Seite „Dokumente“. */
  const [objektFilter, setObjektFilter] = useState(() =>
    typeof window === "undefined" ? "" : (new URLSearchParams(window.location.search).get("objekt") ?? ""),
  );
  const [personFilter, setPersonFilter] = useState("");
  const [jahrFilter, setJahrFilter] = useState("");

  useEffect(() => {
    let aktiv = true;
    api()
      .abrechnungenAuflisten()
      .then((a) => {
        if (aktiv) setListe(a);
      })
      .catch((e: unknown) => {
        if (!aktiv) return;
        setFehler(
          e instanceof ApiFehler
            ? e.message
            : "Die Abrechnungen konnten nicht geladen werden.",
        );
      });
    /* Die Objekte nur fuer die Auswahl. Scheitern sie, fehlen nur die
       Filter nach Mieter und Einheit, die Liste steht trotzdem. */
    api()
      .objekteLaden()
      .then((o) => {
        if (aktiv) setObjekte(o);
      })
      .catch(() => {});
    return () => {
      aktiv = false;
    };
  }, []);

  const personen = useMemo(() => personenwahl(objekte), [objekte]);
  const person = personen.find((p) => p.wert === personFilter) ?? null;
  const alleJahre = useMemo(
    () => [...new Set((liste ?? []).map((a) => jahr(a.zeitraum_von)).filter(Boolean))].sort((x, y) => y.localeCompare(x)),
    [liste],
  );

  const gefiltert = useMemo(() => {
    const q = suche.trim().toLowerCase();
    return (liste ?? []).filter((a) => {
      if (objektFilter && a.objekt_id !== objektFilter) return false;
      if (jahrFilter && jahr(a.zeitraum_von) !== jahrFilter) return false;
      if (person) {
        if (a.objekt_id !== person.objektId) return false;
        /* Beim Mieter nur Zeitraeume, die sein Mietverhaeltnis beruehren.
           ISO-Daten, als Text verglichen. */
        if (person.von && a.zeitraum_bis < person.von) return false;
        if (person.bis && a.zeitraum_von > person.bis) return false;
      }
      if (q && !a.objekt_bezeichnung.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [liste, suche, objektFilter, jahrFilter, person]);
  const filterAktiv = Boolean(suche.trim() || objektFilter || personFilter || jahrFilter);

  /* Zuerst die Abrechnungen, deren Zeitraum zu Ende ist, ob fertig oder
     nicht, darunter die laufenden; in beiden nach Zeitraumende aufsteigend,
     die dringendste oben (#1040, ADR 0369 Punkt 5; Lasse, Notiz 23). Ob ein
     Zeitraum zu Ende ist, sagt der Server (`zeitraum_beendet`); die Seite
     vergleicht nicht mit der Uhr des Browsers. Bis zum 2026-10-29 nach Jahr,
     neuestes zuerst: die faellige Abrechnung stand unter den Entwuerfen des
     laufenden Jahres. Geordnet, nicht gerechnet. */
  const jahre = useMemo(() => {
    const nachEnde = (liste: Abrechnung[]) => [...liste].sort((x, y) =>
      x.zeitraum_bis.localeCompare(y.zeitraum_bis) || x.objekt_bezeichnung.localeCompare(y.objekt_bezeichnung, "de"));
    const beendet = nachEnde(gefiltert.filter((a) => a.zeitraum_beendet === true));
    const laufend = nachEnde(gefiltert.filter((a) => a.zeitraum_beendet !== true));
    return [["Zeitraum beendet", beendet], ["Laufend", laufend]]
      .filter(([, a]) => a.length > 0) as [string, Abrechnung[]][];
  }, [gefiltert]);

  const ersteId = jahre[0]?.[1][0]?.id;

  return (
    <>
      <div>
        <Seitenkopf
          titel="Abrechnungen"
          unterzeile={
            liste === null
              ? undefined
              : `${anzahl(liste.length)} ${liste.length === 1 ? "Abrechnung" : "Abrechnungen"}`
          }
        />
      </div>

      {fehler ? (
        <Hinweis art="fehler" titel="Abrechnungen nicht geladen" className="mt-a5">
          {fehler}
        </Hinweis>
      ) : null}

      {liste === null && !fehler ? (
        <p className="mt-a5 text-klein text-text/60">Abrechnungen werden geladen …</p>
      ) : null}

      {liste !== null && liste.length === 0 ? (
        <div data-tour={ANKER.abrechnungenErsteKarte} className="mt-a5">
          <Hinweiskarte
            zeichen={<VollBeleg groesse={22} />}
            titel="Noch keine Abrechnung"
            text="Abrechnungen entstehen je Objekt und Jahr, sobald ein Objekt angelegt ist."
            aktion={
              <Verweisknopf href="/objekte" art="sekundaer">
                Objekte ansehen
              </Verweisknopf>
            }
          />
        </div>
      ) : null}

      {liste !== null && liste.length > 0 ? (
        <div className="mt-a5 grid gap-a3 grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]">
          {/* Spalten nach Platz (#1448, 2026-11-02): bei 1024px neben der
              Leiste standen vier Filter zu je 150px. */}
          <Feld
            beschriftung="Suchen"
            type="search"
            placeholder="Objekt"
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
          />
          <Liste
            beschriftung="Objekt"
            value={objektFilter}
            onChange={(e) => setObjektFilter(e.target.value)}
            moeglichkeiten={[{ wert: "", text: "Alle Objekte" }, ...objekte.map((o) => ({ wert: o.id, text: objektWahltext(o, objekte) }))]}
          />
          <Liste
            beschriftung="Mieter oder Einheit"
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
            moeglichkeiten={[{ wert: "", text: "Alle" }, ...personen.map((p) => ({ wert: p.wert, text: p.text }))]}
          />
          <Liste
            beschriftung="Jahr"
            value={jahrFilter}
            onChange={(e) => setJahrFilter(e.target.value)}
            moeglichkeiten={[{ wert: "", text: "Alle Jahre" }, ...alleJahre.map((j) => ({ wert: j, text: j }))]}
          />
        </div>
      ) : null}

      {liste !== null && liste.length > 0 && gefiltert.length === 0 && filterAktiv ? (
        <p className="mt-a5 text-klein text-text/60">Keine Abrechnung passt zu Suche und Filter.</p>
      ) : null}

      {jahre.map(([j, abrechnungen]) => (
        <Umsatzliste buendig key={j} titel={j} className="mt-a6">
          {abrechnungen.map((a) => (
            <Umsatzzeile
              key={a.id}
              anker={a.id === ersteId ? ANKER.abrechnungenErsteKarte : undefined}
              href={abrechnungsziel(a)}
              /* Das Zeichen zeigt den Stand, nicht das Objekt (seit dem
                 2026-10-05). Vorher stand dort ein Kuerzel aus Strasse und
                 Hausnummer - "Fiechelstrasse 54" wurde "B5" -, das nichts
                 sagte. Ein Haken heisst fertig, ein Blatt heisst Entwurf, wie
                 auf der Karte im Abschluss. */
              zeichen={a.abgeschlossen || a.status === "geprueft" || a.status === "versendet"
                ? <VollHaken groesse={20} />
                : <VollDokument groesse={20} />}
              ton={a.abgeschlossen || a.status === "geprueft" || a.status === "versendet"
                ? "gruen"
                : a.status === "ersetzt" ? "grau" : "gelb"}
              umbrechen
              /* Mit dem Namen der Abrechnung („2025“, „2025/2026“), seit die
                 Ueberschrift nach Jahr weg ist (#1040). Der Name kommt vom
                 Server (ADR 0369, Punkt 5). */
              titel={`${a.objekt_bezeichnung} · ${a.jahr_bezeichnung ?? jahr(a.zeitraum_von)}`}
              unterzeile={`${anzahl(a.anzahl_einheiten)} ${a.anzahl_einheiten === 1 ? "Einheit" : "Einheiten"}, ${datum(a.zeitraum_von)} bis ${datum(a.zeitraum_bis)}`}
              /* "Abgeschlossen", sobald jeder Mieter eine freigegebene
                 Fassung hat (ADR 0283, #643); `status` bliebe "Entwurf".
                 Seit dem 2026-10-05 nur noch im Zeichen links und als Text
                 dazu; die Statusmarke rechts sagte dasselbe ein zweites Mal
                 (Wunsch von Nico). */
              zeichenText={a.abgeschlossen ? "abgeschlossen" : stand[a.status].text}
            />
          ))}
        </Umsatzliste>
      ))}
    </>
  );
}
