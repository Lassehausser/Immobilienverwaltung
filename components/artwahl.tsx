"use client";

import { useState } from "react";
import { api, ApiFehler, BESTAETIGBARE_ARTEN, DOKUMENTART_TEXT, geltendeArt, type Beleg, type Dokumentart } from "@/app/anbindung";
import { datum } from "@/app/anbindung/format";
import { Hinweis } from "./schale";
import { Knopf, Textknopf } from "./knopf";
import { Liste } from "./feld";

/* ===========================================================================
   Die Art eines Dokuments bestaetigen (ADR 0234, Issue #431).

   Steht an jedem Kasten, der sagt, dass ein Dokument nicht zu seinem Schritt
   passt. Erst, was gelesen wurde - auch "nicht eingeordnet" -, dann die Wahl:
   doch das, was dieser Schritt erwartet, oder ein anderes Dokument mit
   seiner Art. Entfernen steht schon oben an der Karte.

   Wechselt mit der Art der Fragebogen, liest der Server in derselben Anfrage
   neu, bei mehreren Blaettern Blatt fuer Blatt. Das dauert, und der Knopf
   sagt es. Danach laedt die Seite Liste und Vorschlag neu (`onGeaendert`).

   Aus der eigenen Abrechnung in eine Art mit Kosten antwortet der Server mit
   `sperrfach_verlassen` und einem Satz: aus der eigenen Abrechnung entsteht
   nie eine Kostenzeile. Erst mit diesem Satz vor Augen geht es weiter.
   =========================================================================== */

export function ArtWahl({
  beleg,
  erwartet,
  knopftext,
  nurListe = false,
  onGeaendert,
}: {
  beleg: Beleg;
  /* Die Art, die dieser Schritt erwartet: "mietvertrag", "eigene_abrechnung". */
  erwartet: Dokumentart;
  /* Der Satz auf dem ersten Knopf, wo „Es ist doch …“ nicht passt: auf der
     Seite eines Dokuments wird die gelesene Art selbst bestaetigt
     (app/(anwendung)/dokumente/[id]/page.tsx). */
  knopftext?: string;
  /* Nur „Gelesen als“ und die Liste, ohne die Knoepfe davor: beim Aendern
     einer Art, die schon gilt (ADR 0483). */
  nurListe?: boolean;
  onGeaendert: () => void | Promise<void>;
}) {
  const [andere, setAndere] = useState<Dokumentart | "">("");
  const [laeuft, setLaeuft] = useState<Dokumentart | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [sperrfach, setSperrfach] = useState<{ art: Dokumentart; satz: string } | null>(null);

  async function bestaetigen(art: Dokumentart, sperrfachGesehen = false) {
    setLaeuft(art);
    setFehler(null);
    try {
      const a = await api().artBestaetigen(beleg.id, art, sperrfachGesehen);
      setSperrfach(null);
      if (a.lesen === "gescheitert" && a.lesefehler) setFehler(a.lesefehler);
      await onGeaendert();
    } catch (f) {
      if (f instanceof ApiFehler && f.code === "sperrfach_verlassen") setSperrfach({ art, satz: f.message });
      else setFehler(f instanceof ApiFehler ? f.message : "Die Art konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(null);
    }
  }

  const gelesen = beleg.dokumentart ? DOKUMENTART_TEXT[beleg.dokumentart] : "nicht eingeordnet";
  /* Die gelesene Art steht mit in der Liste und als eigener Knopf
     (Testlauf 2026-11-02, Notiz 14): gelesen als Rechnung, hochgeladen unter
     den eigenen Abrechnungen, liess sich „Rechnung“ sonst nirgends waehlen. */
  const gelesenAls = geltendeArt(beleg);
  const gelesenBestaetigbar = gelesenAls !== null && gelesenAls !== erwartet && (BESTAETIGBARE_ARTEN as readonly Dokumentart[]).includes(gelesenAls);
  const wahl = BESTAETIGBARE_ARTEN.filter((a) => a !== erwartet);

  return (
    <div className="mt-a3 flex flex-col gap-a2">
      <p className="text-klein text-text/70">Gelesen als: {gelesen}.</p>
      {nurListe ? null : <div className="flex flex-wrap items-center gap-a3">
        <Knopf art="sekundaer" groesse="klein" onClick={() => bestaetigen(erwartet)} disabled={laeuft !== null}>
          {laeuft === erwartet ? "Wird bestätigt …" : knopftext ?? ERWARTET_TEXT[erwartet] ?? `Es ist doch: ${DOKUMENTART_TEXT[erwartet]}`}
        </Knopf>
        {gelesenAls && gelesenBestaetigbar && !knopftext ? (
          <Knopf art="sekundaer" groesse="klein" onClick={() => bestaetigen(gelesenAls)} disabled={laeuft !== null}>
            {laeuft === gelesenAls ? "Wird bestätigt …" : `Als ${DOKUMENTART_TEXT[gelesenAls]} bestätigen`}
          </Knopf>
        ) : null}
      </div>}
      <div className="flex flex-wrap items-end gap-a3">
        <Liste
          className="min-w-0 flex-1"
          beschriftung={nurListe ? "Andere Art" : "Oder ein anderes Dokument"}
          moeglichkeiten={[{ wert: "", text: "Art wählen" }, ...wahl.map((a) => ({ wert: a, text: artText(a) }))]}
          value={andere}
          onChange={(e) => setAndere(e.target.value as Dokumentart | "")}
          disabled={laeuft !== null}
        />
        <Knopf art="still" groesse="klein" onClick={() => andere && bestaetigen(andere)} disabled={!andere || laeuft !== null}>
          {laeuft !== null && laeuft === andere ? "Wird bestätigt …" : "Bestätigen"}
        </Knopf>
      </div>
      {laeuft !== null ? (
        <p className="text-klein text-text/60" aria-live="polite">
          Ändert sich mit der Art, was gelesen wird, liest die Software das Dokument neu. Bei mehreren
          Seiten kann das eine Minute dauern.
        </p>
      ) : null}
      {sperrfach ? (
        <Hinweis art="pruefen" titel="Wirklich als Dokument mit Kosten?" className="mt-a1">
          <p>{sperrfach.satz}</p>
          <Knopf art="sekundaer" groesse="klein" className="mt-a2" onClick={() => bestaetigen(sperrfach.art, true)} disabled={laeuft !== null}>
            Trotzdem als {DOKUMENTART_TEXT[sperrfach.art]} bestätigen
          </Knopf>
        </Hinweis>
      ) : null}
      {fehler ? <Hinweis art="fehler" className="mt-a1">{fehler}</Hinweis> : null}
    </div>
  );
}

/* Der Knopf fuer die Art, die der Schritt erwartet, als ganzer Satz. */
const ERWARTET_TEXT: Partial<Record<Dokumentart, string>> = {
  mietvertrag: "Es ist doch ein Mietvertrag",
  eigene_abrechnung: "Es ist doch meine Abrechnung",
};

/* Die bestaetigte Art, wo sie von der gelesenen abweicht, mit dem Weg
   zurueck (ADR 0234, Punkt 5). Nur, solange aus dem Dokument nichts
   uebernommen ist; danach weist der Server ab, und der Satz sagt es. */
export function BestaetigteArt({ beleg, onGeaendert }: { beleg: Beleg; onGeaendert: () => void | Promise<void> }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  if (!beleg.bestaetigte_art || beleg.bestaetigte_art === beleg.dokumentart) return null;
  const uebernommen = beleg.vom_nutzer_geprueft || beleg.uebernahme === "ungeprueft" || beleg.frueherer_vertrag === true;

  async function zuruecknehmen() {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().artZuruecknehmen(beleg.id);
      await onGeaendert();
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Art konnte nicht zurückgenommen werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <p className="mt-a2 text-klein text-text/60">
      Von Ihnen als {DOKUMENTART_TEXT[beleg.bestaetigte_art]} bestätigt
      {beleg.art_bestaetigt_am ? ` am ${datum(beleg.art_bestaetigt_am.slice(0, 10))}` : ""}, gelesen als{" "}
      {beleg.dokumentart ? DOKUMENTART_TEXT[beleg.dokumentart] : "nicht eingeordnet"}.
      {!uebernommen ? (
        <>
          {" "}
          <Textknopf onClick={zuruecknehmen} disabled={laeuft} kompakt className="text-klein">
            {laeuft ? "Wird zurückgenommen …" : "Zurücknehmen"}
          </Textknopf>
        </>
      ) : null}
      {fehler ? <span className="block text-red">{fehler}</span> : null}
    </p>
  );
}

/* „Sonstiges“ ist „nur ablegen“ (ADR 0480, Punkt 5; ADR 0483, Punkt 3):
   nichts wird uebernommen. Die Liste sagt es, statt eines eigenen Knopfs. */
function artText(a: Dokumentart): string {
  return a === "sonstiges" ? `${DOKUMENTART_TEXT[a]} – nur ablegen, nichts übernehmen` : DOKUMENTART_TEXT[a];
}

/* Die Art eines Dokuments aendern, auf jedem Pruefbildschirm (ADR 0483;
   vorher ADR 0480, Punkt 4, Issue #1609). Zwei Teile: der kleine Verweis
   fuer die Zeile oben rechts neben „Entfernen“, und die Wahl, die
   aufgeklappt darunter ueber die ganze Breite steht. Wer den Bildschirm
   baut, setzt beide an ihre Stelle. Nur, solange nichts uebernommen ist;
   danach weist der Server ab, und sein Satz steht unter der Wahl. */
export function useArtAendern(beleg: Beleg | null, onGeaendert: () => void | Promise<void>, { aktiv = true }: { aktiv?: boolean } = {}) {
  const [offen, setOffen] = useState(false);
  const art = beleg ? geltendeArt(beleg) : null;
  const zeigen = aktiv && beleg !== null && art !== null && art !== "unlesbar" && !beleg.vom_nutzer_geprueft && !beleg.lesefehler;
  const knopf = zeigen ? (
    <Textknopf onClick={() => setOffen((x) => !x)} aria-expanded={offen} kompakt className="text-klein text-text/70">
      {offen ? "Art behalten" : "Art ändern"}
    </Textknopf>
  ) : null;
  const wahl = zeigen && offen && beleg && art ? (
    <div className="mt-a3 w-full">
      <ArtWahl beleg={beleg} erwartet={art} nurListe onGeaendert={async () => { setOffen(false); await onGeaendert(); }} />
    </div>
  ) : null;
  return { knopf, wahl };
}

/* Wo es keine Zeile oben gibt: Verweis und Wahl untereinander. */
export function ArtAendern({ beleg, onGeaendert, className = "" }: {
  beleg: Beleg;
  onGeaendert: () => void | Promise<void>;
  className?: string;
}) {
  const { knopf, wahl } = useArtAendern(beleg, onGeaendert);
  if (!knopf) return null;
  return (
    <div className={className}>
      {knopf}
      {wahl}
    </div>
  );
}
