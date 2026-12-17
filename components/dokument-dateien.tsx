"use client";

import { entferntMelden } from "./lesevorgang";
import { meldeEntfernt } from "./entfernt-hinweise";
import { useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiFehler, type Aufteilung, type Beleg, type Wiederherstellbar } from "@/app/anbindung";
import { Hinweis } from "./schale";
import { Knopf, Textknopf } from "./knopf";
import { IconDreieck } from "./icons";
import { useBlatt } from "./blattpruefer";
import { DokumenteVerbinden } from "./dokumente-verbinden";
import { useFenster } from "./fenster";

/* ===========================================================================
   Die Dateien eines Dokuments: entfernen oder abspalten (Issue #472, Punkte 3
   und 8; ADR 0218, Serverseite mit #481).

   Oben auf der Karte, ueber dem Blatt, und nicht mehr an ihrem Fuss: am 29.09.
   hat Lasse den Weg zum Entfernen gesucht (Notiz 17).

   **Eine Datei:** "Diese Datei entfernen", mit Rueckfrage an Ort und Stelle.

   **Mehrere Dateien:** "Dateien dieses Dokuments" oeffnet ein Fenster mit
   jeder Datei und einer kleinen Vorschau ihrer Seiten. Je Datei: behalten,
   als eigenes Dokument abspalten oder entfernen. Danach wird sofort gelesen,
   was jetzt ein Dokument ohne Lesung ist (`neu_zu_lesen`) - Lasses Beispiel:
   A, B, C als ein Dokument gelesen, A und C markiert, B wird sofort neu
   gelesen.
   =========================================================================== */

export type Wahl = "behalten" | "abspalten" | "entfernen";

/* Was an den Server geht. Behaltene Dateien werden nicht genannt; ohne jede
   Aenderung gibt es nichts zu schicken. Rein, damit es sich pruefen laesst. */
export function aufteilungAus(wahl: Record<string, Wahl>): Aufteilung | null {
  const entfernen = Object.keys(wahl).filter((id) => wahl[id] === "entfernen");
  const abspalten = Object.keys(wahl).filter((id) => wahl[id] === "abspalten");
  if (entfernen.length === 0 && abspalten.length === 0) return null;
  return {
    ...(entfernen.length ? { entfernen } : {}),
    ...(abspalten.length ? { abspalten } : {}),
  };
}

/* Welche Dateien nach der Aufteilung fuer sich stehen, ohne selbst gewaehlt
   zu sein: geht die erste Datei, werden die uebrigen frei. Fuer den Satz im
   Fenster, bevor abgeschickt wird. */
export function werdenFrei(kopf: string, wahl: Record<string, Wahl>): string[] {
  if ((wahl[kopf] ?? "behalten") === "behalten") return [];
  return Object.keys(wahl).filter((id) => id !== kopf && (wahl[id] ?? "behalten") === "behalten");
}

export function DateienDesDokuments({
  beleg,
  onGeaendert,
  leise = false,
}: {
  beleg: Beleg;
  /* Im Kopf eines Pruefbildschirms: kurze, leise Textknoepfe (#1650,
     Notiz 5), siehe `DokumenteVerbinden`. */
  leise?: boolean;
  /* Nach Entfernen oder Aufteilen: die Seite laedt ihre Liste neu. */
  onGeaendert: () => void | Promise<void>;
}) {
  const anhaenge = beleg.seiten ?? [];
  if (anhaenge.length === 0) return <EineDatei beleg={beleg} onGeaendert={onGeaendert} leise={leise} />;
  return <MehrereDateien beleg={beleg} onGeaendert={onGeaendert} leise={leise} />;
}

/* Ohne Rueckfrage seit ADR 0330 (#921): an ihre Stelle tritt der Hinweis
   „‹Name› entfernt – Zurückholen“. Bis zum 2026-10-10 stand hier „Die Datei
   und was aus ihr gelesen wurde, gehen verloren.“ mit einem zweiten Knopf. */
function EineDatei({ beleg, onGeaendert, leise }: { beleg: Beleg; onGeaendert: () => void | Promise<void>; leise: boolean }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function entfernen() {
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api().belegEntfernen(beleg.id);
      /* Nicht mehr lesen, falls es noch in der Schlange steht (#658, B3). */
      entferntMelden(beleg.id);
      meldeEntfernt(beleg.name, r.wiederherstellen, onGeaendert);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Datei konnte nicht entfernt werden.");
      setLaeuft(false);
      return;
    }
    await onGeaendert();
  }

  return (
    <span className={"flex flex-wrap items-baseline gap-y-a1 " + (leise ? "gap-x-a5" : "gap-x-a3")}>
      <DokumenteVerbinden beleg={beleg} onGeaendert={onGeaendert} leise={leise} />
      <Textknopf onClick={() => void entfernen()} disabled={laeuft} kompakt={leise} className={leise ? "text-klein text-text/70" : "text-klein"}>
        {laeuft ? "Wird entfernt …" : "Diese Datei entfernen"}
      </Textknopf>
      {fehler ? (
        <span role="alert" className="inline-flex basis-full items-start gap-a2 text-klein text-red">
          <IconDreieck groesse={16} className="mt-[2px] shrink-0" />
          {fehler}
        </span>
      ) : null}
    </span>
  );
}

/* Der Name im Hinweis, wenn beim Aufteilen einzelne Dateien entfernt wurden. */
function entferntName(name: string, anzahl: number): string {
  return `${name} (${anzahl === 1 ? "eine Datei" : `${anzahl} Dateien`})`;
}

/* Was ein abgebrochenes Aufteilen schon erledigt hat (`AufteilungAbgebrochen`,
   lib/vertrag.ts), aus dem Rumpf der Absage. Null, wenn die Absage keines
   nennt. Rein, fuer den Test. */
export function schonErledigt(f: unknown): { entfernt: string[]; neu_zu_lesen: string[]; wiederherstellen: Wiederherstellbar | null } | null {
  if (!(f instanceof ApiFehler)) return null;
  const e = (f.daten as { erledigt?: { entfernt?: string[]; neu_zu_lesen?: string[]; wiederherstellen?: Wiederherstellbar | null } } | undefined)?.erledigt;
  if (!e) return null;
  return { entfernt: e.entfernt ?? [], neu_zu_lesen: e.neu_zu_lesen ?? [], wiederherstellen: e.wiederherstellen ?? null };
}

/* Bricht das Entfernen nach der ersten Datei ab, ist diese trotzdem weg.
   Sie bekommt denselben Hinweis mit „Zurückholen“ wie ein ganzes Entfernen;
   bis dahin war sie still verschwunden (Nachpruefung zu #921, 4a). */
function meldeSchonEntfernt(name: string, erledigt: ReturnType<typeof schonErledigt>, nachher: () => void | Promise<void>) {
  if (!erledigt || erledigt.entfernt.length === 0) return;
  erledigt.entfernt.forEach(entferntMelden);
  meldeEntfernt(entferntName(name, erledigt.entfernt.length), erledigt.wiederherstellen, nachher);
}

function MehrereDateien({ beleg, onGeaendert, leise }: { beleg: Beleg; onGeaendert: () => void | Promise<void>; leise: boolean }) {
  const [offen, setOffen] = useState(false);
  const [wahl, setWahl] = useState<Record<string, Wahl>>({});
  const [laeuft, setLaeuft] = useState(false);
  const [lesen, setLesen] = useState<{ fertig: number; von: number } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const { blatt } = useBlatt(beleg.id, offen);
  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ offen, onEscape: laeuft ? null : () => setOffen(false) });

  const dateien = [beleg.id, ...(beleg.seiten ?? []).map((s) => s.id)];
  const frei = werdenFrei(beleg.id, wahl);
  const auftrag = aufteilungAus(wahl);

  /* Was jetzt ein Dokument ohne Lesung ist, der Reihe nach lesen - wie der
     Lesevorgang der Einrichtung, aber hier, weil der Pruefbildschirm auch
     ausserhalb der Einrichtung steht ("Objekt aus Unterlagen"). */
  async function neuLesen(ids: string[]) {
    if (ids.length === 0) return;
    setLesen({ fertig: 0, von: ids.length });
    for (const [i, id] of ids.entries()) {
      try {
        await api().belegAuslesen(id);
      } catch {
        /* Eine Datei, die nicht zu lesen ist, steht danach mit ihrem Grund auf
           ihrer eigenen Karte; die uebrigen laufen weiter. */
      }
      setLesen({ fertig: i + 1, von: ids.length });
    }
  }

  async function aufteilen() {
    if (!auftrag) return;
    setLaeuft(true);
    setFehler(null);
    try {
      const a = await api().belegAufteilen(beleg.id, auftrag);
      /* Was dabei entfernt wurde, nicht mehr lesen (#658, B3). */
      a.entfernt.forEach(entferntMelden);
      if (a.entfernt.length > 0) meldeEntfernt(entferntName(beleg.name, a.entfernt.length), a.wiederherstellen, onGeaendert);
      setOffen(false);
      await onGeaendert();
      await neuLesen(a.neu_zu_lesen);
    } catch (f) {
      /* Mittendrin gescheitert: was schon geschehen ist, bleibt geschehen, und
         der Server nennt es unter `erledigt` (AufteilungAbgebrochen). Die
         Liste kommt neu, und was frei wurde, wird trotzdem gelesen. */
      const erledigt = schonErledigt(f);
      setFehler(f instanceof ApiFehler ? f.message : "Das Dokument konnte nicht aufgeteilt werden.");
      meldeSchonEntfernt(beleg.name, erledigt, onGeaendert);
      if (erledigt) {
        await onGeaendert();
        await neuLesen(erledigt.neu_zu_lesen ?? []);
      }
    } finally {
      setLaeuft(false);
      setLesen(null);
      await onGeaendert();
    }
  }

  /* Alle Dateien auf einmal entfernen (Issue #921, Notiz 30): ein Aufruf
     wie beim Aufteilen, mit allen Dateien unter `entfernen`; der Kopf geht
     dabei zuletzt. Bis zum 2026-10-09 musste jede Datei einzeln auf
     "Entfernen" gestellt werden. Ohne Rueckfrage seit ADR 0330: danach
     steht „‹Name› entfernt – Zurückholen“. */
  async function ganzEntfernen() {
    setLaeuft(true);
    setFehler(null);
    try {
      const a = await api().belegAufteilen(beleg.id, { entfernen: dateien });
      a.entfernt.forEach(entferntMelden);
      meldeEntfernt(beleg.name, a.wiederherstellen, onGeaendert);
      setOffen(false);
      await onGeaendert();
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Das Dokument konnte nicht entfernt werden.");
      meldeSchonEntfernt(beleg.name, schonErledigt(f), onGeaendert);
      await onGeaendert();
    } finally {
      setLaeuft(false);
    }
  }

  const nummer = (id: string) => dateien.indexOf(id) + 1;
  const vorschau = (id: string) => (blatt?.seiten ?? []).filter((s) => s.beleg_id === id);

  return (
    <>
      <span className={"flex flex-wrap items-baseline gap-y-a1 " + (leise ? "gap-x-a5" : "gap-x-a3")}>
        <DokumenteVerbinden beleg={beleg} onGeaendert={onGeaendert} leise={leise} />
        <Textknopf onClick={() => { setOffen(true); setWahl({}); setFehler(null); }} kompakt={leise} className={leise ? "text-klein text-text/70" : "text-klein"}>
          {leise ? `Dateien (${dateien.length})` : `Dateien dieses Dokuments (${dateien.length})`}
        </Textknopf>
      </span>
      {lesen ? (
        <p className="mt-a1 basis-full text-klein text-text/60" aria-live="polite">
          Wird neu gelesen: {lesen.fertig} von {lesen.von}
        </p>
      ) : null}

      {/* Ueber ein Portal am <body>: die Karte darunter hat einen
          Weichzeichner, und der macht sie zum Bezugsrahmen fuer `fixed` - das
          Fenster laege sonst nur ueber der Karte statt ueber der Seite. */}
      {offen ? createPortal(
        <div
          ref={ref}
          className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center overflow-hidden p-a4 backdrop-blur-md"
          style={{ background: "var(--color-abdunklung)" }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titelId}
            /* Ohne Feld mit autoFocus nimmt die Karte selbst den Fokus
               (components/fenster.ts); ohne Ring, sie ist kein Bedienelement. */
            tabIndex={-1}
            className="outline-none w-[640px] max-w-full max-h-full overflow-y-auto bg-[var(--glas-schwebend)] border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] p-a5 shadow-[var(--shadow-schwebend)]"
          >
            <h2 id={titelId} className="text-h3">Dateien dieses Dokuments</h2>
            <p className="mt-a2 text-fliess text-text/70">
              Diese {dateien.length} Dateien wurden als ein Dokument gelesen. Was nicht dazugehört,
              spalten Sie als eigenes Dokument ab oder entfernen es. Danach wird neu gelesen.
            </p>

            <ul className="mt-a4 flex flex-col gap-a3">
              {dateien.map((id) => {
                const seiten = vorschau(id);
                const jetzt = wahl[id] ?? "behalten";
                return (
                  <li key={id} className="flex items-start gap-a3 border-b border-beige-32 pb-a3 last:border-b-0">
                    <span className="flex shrink-0 gap-a1">
                      {/* Ein Klick oeffnet die Seite gross im neuen Tab (#1610, Punkt 3). */}
                      {seiten.slice(0, 2).map((s) => s.url ? (
                        <a key={s.nummer} href={s.url} target="_blank" rel="noopener noreferrer" title={`Seite ${s.nummer} ansehen`}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- signierte URL auf einen privaten Bucket */}
                          <img src={s.url} alt={`Seite ${s.nummer}`} className="h-[72px] w-auto rounded-[2px] border border-beige-32 bg-grund hover:border-navy" />
                        </a>
                      ) : null)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        Datei {nummer(id)}{id === beleg.id ? " (Anfang)" : ""}
                      </span>
                      <span className="block text-klein text-text/60 zahlen">
                        {seiten.length === 0
                          ? "Seiten werden geladen …"
                          : seiten.length === 1 ? `Seite ${seiten[0].nummer}` : `Seiten ${seiten[0].nummer}–${seiten[seiten.length - 1].nummer}`}
                        {frei.includes(id) ? ", steht danach für sich" : ""}
                      </span>
                      <span role="radiogroup" aria-label={`Datei ${nummer(id)}`} className="mt-a2 flex flex-wrap gap-a2">
                        {(["behalten", "abspalten", "entfernen"] as const).map((w) => (
                          <button
                            key={w}
                            type="button"
                            role="radio"
                            aria-checked={jetzt === w}
                            onClick={() => setWahl((x) => ({ ...x, [id]: w }))}
                            className={
                              "min-h-[var(--groesse-klick)] px-a3 rounded-[var(--radius-bedien)] border text-klein cursor-pointer uebergang-bedien " +
                              (jetzt === w
                                ? w === "entfernen" ? "border-red text-red font-medium" : "border-navy text-navy font-medium"
                                : "border-beige-32 text-text hover:border-text")
                            }
                          >
                            {w === "behalten" ? "Behalten" : w === "abspalten" ? "Eigenes Dokument" : "Entfernen"}
                          </button>
                        ))}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>

            {frei.length > 0 ? (
              <p className="mt-a3 text-klein text-text/70">
                Ohne die erste Datei {frei.length === 1 ? "steht die übrige" : "stehen die übrigen"} danach für sich und {frei.length === 1 ? "wird" : "werden"} neu gelesen.
              </p>
            ) : null}
            {fehler ? <Hinweis art="fehler" className="mt-a3">{fehler}</Hinweis> : null}

            <div className="mt-a5 flex flex-wrap items-center justify-end gap-a3">
              <Textknopf onClick={() => void ganzEntfernen()} disabled={laeuft} className="mr-auto text-klein text-red">
                Ganzes Dokument entfernen
              </Textknopf>
              <Knopf art="still" onClick={() => setOffen(false)} disabled={laeuft}>Abbrechen</Knopf>
              <Knopf art="primaer" onClick={aufteilen} disabled={laeuft || !auftrag}>
                {laeuft ? "Wird aufgeteilt …" : "Aufteilen"}
              </Knopf>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
