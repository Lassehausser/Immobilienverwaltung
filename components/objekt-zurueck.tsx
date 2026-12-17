"use client";

import { useState } from "react";
import { api, ApiFehler, type Beleg, type Objekt } from "@/app/anbindung";
import { objektWahltext } from "@/app/texte/objektwahl";
import { Hinweis } from "./schale";
import { Knopf } from "./knopf";
import { Rueckfrage } from "./rueckfrage";

/* ===========================================================================
   Ein Dokument, das mit Objekt hochgeladen wurde und nach dem Lesen an einem
   anderen liegt (ADR 0352, Issue #1036). Der Server haengt es ohne Rueckfrage
   um, wenn das Blatt die Anschrift seines Objekts ausdruecklich nennt und sie
   sicher zu einem anderen passt; die Oberflaeche sagt es und bietet den Weg
   zurueck.

   - Nur, wo der Server `objekt_umgehaengt_von` schickt, und nur an einem
     ungeprueften Dokument: an einem geprueften sagt der Server ab
     (`bereits_bestaetigt`), dort aendert der Vermieter das Objekt in der
     Rechnung wie jedes andere.
   - Zur Kenntnis, also neutral (ADR 0307, Stufe 3). Der Satz ist ein
     Platzhalter (ADR 0334), nach dem Vorschlag im Issue.
   - Nach dem Klick zieht der Baustein einen gespeicherten Entwurf auf das
     alte Objekt nach und wartet, bis die Seite neu geladen hat
     (`onZurueck`): die Kostenzeilen einer zurueckgenommenen Uebernahme sind
     dann weg. Bis dahin bleibt der Knopf gesperrt.
   - Scheitert das Nachziehen, laedt die Seite NICHT neu: der Hinweis bliebe
     sonst nicht stehen, und mit ihm verschwaende die Meldung, waehrend der
     Entwurf weiter das andere Objekt nennt. Derselbe Knopf heisst dann
     „Wiederholen“ und zieht nur noch nach (`zuruecklegen`).
   - `warnung`: ein Satz, nach dem vorher gefragt wird, an der Rechnung,
     wenn Eingaben noch nicht gespeichert sind. Gesichert wird nichts von
     selbst (Pruefung von objekt-zurueck, Runde 3): ein Entwurf aus dem
     Formular truege Zeilen, die zum anderen Objekt gehoeren.
   - Sagt der Server ab, weil nichts (mehr) umgehaengt ist, ist das Dokument
     vielleicht schon zurueckgelegt, aus einem zweiten Fenster oder weil die
     Antwort verloren ging. Dann sieht der Baustein in der Liste nach; liegt
     es beim alten Objekt, gilt es als zurueckgelegt.
   - Scheitert der Klick, steht der Satz des Servers rot neben dem Knopf
     (ADR 0334, Punkt 5: „Rot nie ohne Satz“).
   =========================================================================== */

/**
 * Einen gespeicherten Entwurf auf das zurueckgelegte Objekt setzen, wenn er ein
 * anderes nennt. True: nichts zu tun oder nachgezogen; false: gescheitert.
 */
export async function entwurfNachziehen(belegId: string, objektId: string): Promise<boolean> {
  try {
    const stand = await api().belegEntwurfLesen(belegId);
    if (stand.entwurf && stand.entwurf.objekt_id !== objektId) {
      await api().belegEntwurfSpeichern(belegId, { ...stand.entwurf, objekt_id: objektId });
    }
    return true;
  } catch {
    return false;
  }
}

/** Ob zu diesem Dokument der Hinweis steht. */
export function zeigtObjektZurueck(b: Pick<Beleg, "objekt_umgehaengt_von" | "objekt_id" | "vom_nutzer_geprueft">): boolean {
  const von = b.objekt_umgehaengt_von ?? null;
  return von !== null && von !== b.objekt_id && !b.vom_nutzer_geprueft;
}

export const UNGESPEICHERT_WARNUNG = "Ihre Eingaben sind noch nicht gespeichert und gehen beim Zurücklegen verloren.";
/* Beim Zuruecklegen einer ohne Karte uebernommenen Rechnung nimmt der Server
   die Uebernahme zurueck, und mit ihr die Kostenzeilen samt Schluesseln
   (`nimmBestaetigungZurueck` in lib/server/bestaetigen.ts, gerufen aus
   lib/server/vorbelegtes-objekt.ts:109-111). */
export const KOSTENZEILEN_WARNUNG = "Die übernommenen Kostenzeilen werden dabei entfernt.";

/**
 * Der Satz der Rueckfrage vor dem Zuruecklegen, oder null: ungespeicherte
 * Eingaben, eine ohne Karte uebernommene Rechnung, oder beides. Hoechstens
 * zwei Saetze (ADR 0334).
 */
export function warnungZumZuruecklegen(o: { ungespeichert: boolean; uebernahme?: string | null }): string | null {
  const saetze = [
    ...(o.ungespeichert ? [UNGESPEICHERT_WARNUNG] : []),
    ...(o.uebernahme === "ungeprueft" ? [KOSTENZEILEN_WARNUNG] : []),
  ];
  return saetze.length > 0 ? saetze.join(" ") : null;
}

/* Wie das Dokument in den Saetzen nach dem Klick heisst, nach dem Wort, das
   die Seite dafuer ohnehin verwendet (ADR 0334, Punkt 4: Gegenstand nennen). */
export const GEGENSTAND = { rechnung: "Die Rechnung", dokument: "Das Dokument" } as const;
export type Gegenstandsart = keyof typeof GEGENSTAND;

/** Die Saetze nach dem Klick, mit Gegenstand und Objekt. */
export function saetzeNachDemKlick(g: Gegenstandsart, jetzt: string) {
  return {
    /* Zurueckgelegt, aber der gespeicherte Entwurf nennt noch das andere
       Objekt. Der Titel sagt dann schon, wo das Dokument liegt. */
    nachziehen: `Ihr gespeicherter Entwurf nennt noch ${jetzt}.`,
    neuLaden: `${GEGENSTAND[g]} ließ sich danach nicht neu laden.`,
    zuruecklegen: `${GEGENSTAND[g]} ließ sich nicht zurücklegen.`,
  };
}

/** Was ein Klick auf den Knopf tut: erst nachfragen oder gleich zuruecklegen. */
export function knopfSchritt(warnung: string | null, zurueckIn: string | null, fragt: boolean): "fragen" | "zuruecklegen" {
  return warnung && zurueckIn === null && !fragt ? "fragen" : "zuruecklegen";
}

/* Die Absage, wenn nichts (mehr) umgehaengt ist (objektZurueck in
   lib/server/vorbelegtes-objekt.ts): Code `zustand_unmoeglich`, Kennung
   `stand_geaendert`. */
function nichtsUmgehaengt(f: unknown): boolean {
  if (!(f instanceof ApiFehler)) return false;
  const kennung = (f.daten as { kennung?: unknown } | undefined)?.kennung;
  return f.code === "zustand_unmoeglich" || kennung === "stand_geaendert";
}

/**
 * Ein Klick auf den Knopf, ohne Darstellung. `zurueckIn`: das Objekt, in das
 * schon zurueckgelegt ist (dann wird nur nachgezogen), sonst null. Gibt den
 * neuen Stand zurueck; `fertig` heisst: nachgezogen und neu geladen.
 * `onZurueck` laeuft nur nach gelungenem Nachziehen.
 */
export async function zuruecklegen(o: {
  belegId: string;
  /* Das Objekt, mit dem das Dokument hochgeladen wurde (`objekt_umgehaengt_von`). */
  vorgabe: string | null;
  zurueckIn: string | null;
  onZurueck: () => void | Promise<void>;
  texte: ReturnType<typeof saetzeNachDemKlick>;
}): Promise<{ zurueckIn: string | null; fehler: string | null; fertig: boolean }> {
  const satz = (f: unknown, sonst: string) => (f instanceof ApiFehler ? f.message : sonst);
  let ziel = o.zurueckIn;
  if (ziel === null) {
    try {
      ziel = (await api().belegObjektZurueck(o.belegId)).objekt_id;
    } catch (f: unknown) {
      if (!nichtsUmgehaengt(f)) return { zurueckIn: null, fehler: satz(f, o.texte.zuruecklegen), fertig: false };
      /* Vielleicht schon zurueckgelegt: nachsehen. */
      const frisch = await api().belegeAuflisten().then((bs) => bs.find((b) => b.id === o.belegId) ?? null, () => null);
      if (o.vorgabe === null || frisch?.objekt_id !== o.vorgabe) {
        /* Nicht beim alten Objekt: die Seite zeigt den heutigen Stand. */
        try {
          await o.onZurueck();
        } catch {
          /* Der Satz unten sagt genug. */
        }
        return { zurueckIn: null, fehler: satz(f, o.texte.zuruecklegen), fertig: false };
      }
      ziel = o.vorgabe;
    }
  }
  /* Der Server laesst einen gespeicherten Entwurf beim Zuruecklegen stehen,
     und der nennt noch das andere Objekt. Beim Laden geht der Entwurf vor,
     und beim Speichern haengte die Maske die Rechnung still wieder um. */
  if (!(await entwurfNachziehen(o.belegId, ziel))) return { zurueckIn: ziel, fehler: o.texte.nachziehen, fertig: false };
  try {
    await o.onZurueck();
  } catch (f: unknown) {
    return { zurueckIn: ziel, fehler: satz(f, o.texte.neuLaden), fertig: false };
  }
  return { zurueckIn: ziel, fehler: null, fertig: true };
}

export function ObjektZurueck({
  beleg,
  objekte,
  wort,
  gegenstand,
  onZurueck,
  warnung = null,
  className = "",
}: {
  beleg: Beleg;
  objekte: Objekt[];
  /* Wie das Dokument im Satz heisst: an der Rechnung "Diese Rechnung", in
     der Liste mit seinem Namen. */
  wort: string;
  /* Rechnung oder Dokument, fuer die Saetze nach dem Klick. */
  gegenstand: Gegenstandsart;
  onZurueck: () => void | Promise<void>;
  warnung?: string | null;
  className?: string;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Schon zurueckgelegt, aber noch nicht nachgezogen: dann zieht der Knopf
     nur noch nach. */
  const [zurueckIn, setZurueckIn] = useState<string | null>(null);
  /* Fertig: der Knopf bleibt gesperrt, bis die neuen Daten den Hinweis
     verschwinden lassen. Sonst liesse er sich dazwischen zweimal druecken. */
  const [fertig, setFertig] = useState(false);
  /* Der Satz der Frage, festgehalten beim Oeffnen: aendert sich die Warnung,
     waehrend das Fenster offen ist (ein Speichern kommt zurueck), bleibt das
     Fenster mit seinem Satz stehen, statt zu verschwinden und den Knopf
     gesperrt zu lassen (Pruefung von objekt-zurueck, Runde 6). */
  const [frage, setFrage] = useState<string | null>(null);
  const fragt = frage !== null;
  if (!zeigtObjektZurueck(beleg)) return null;

  const name = (id: string | null | undefined) => {
    const o = objekte.find((x) => x.id === id);
    return o ? objektWahltext(o, objekte) : null;
  };
  const jetzt = name(beleg.objekt_id) ?? "ein anderes Objekt";
  const vorher = name(beleg.objekt_umgehaengt_von);
  const texte = saetzeNachDemKlick(gegenstand, jetzt);

  async function zurueck() {
    setFrage(null);
    setLaeuft(true);
    setFehler(null);
    const r = await zuruecklegen({ belegId: beleg.id, vorgabe: beleg.objekt_umgehaengt_von ?? null, zurueckIn, onZurueck, texte });
    setZurueckIn(r.zurueckIn);
    setFehler(r.fehler);
    setFertig(r.fertig);
    setLaeuft(false);
  }

  return (
    <Hinweis
      art="neutral"
      /* Schon zurueckgelegt, nur noch nicht nachgezogen: der Titel sagt den
         echten Stand. */
      titel={zurueckIn !== null
        ? `${wort} liegt wieder bei ${vorher ?? "dem Objekt vom Hochladen"}.`
        : `${wort} nennt ${jetzt} und liegt jetzt dort.`}
      className={className}
      aktion={
        <div className="flex flex-col items-end gap-a1">
          {/* Der Ausloeser bleibt, was er ist, und ist gesperrt, solange die
              Frage offen ist. Die Frage steht nicht an seiner Stelle, sondern
              als eigenes Fenster (Rueckfrage, ueber ein Portal in der Mitte),
              mit dem Fokus auf „Abbrechen“: ein Doppelklick bestaetigt sie
              nicht (Pruefung von objekt-zurueck, Runde 5). */}
          <Knopf
            art="sekundaer"
            groesse="klein"
            disabled={laeuft || fertig || fragt}
            onClick={() => (knopfSchritt(warnung, zurueckIn, fragt) === "fragen" ? setFrage(warnung) : zurueck())}
          >
            {zurueckIn !== null ? "Wiederholen" : vorher ? `Zurück zu ${vorher}` : "Zurück"}
          </Knopf>
          {fehler ? <p role="alert" className="text-klein text-red">{fehler}</p> : null}
          {frage !== null ? (
            <Rueckfrage
              titel={vorher ? `Zurück zu ${vorher}?` : "Zurücklegen?"}
              satz={frage}
              jaText="Zurücklegen"
              zurueckText="Abbrechen"
              fokusAufZurueck
              onZurueck={() => setFrage(null)}
              onJa={() => void zurueck()}
            />
          ) : null}
        </div>
      }
    />
  );
}
