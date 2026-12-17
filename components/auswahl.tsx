"use client";

import { useId, useState } from "react";
import { Infoknopf, RAHMEN, rahmenton } from "./feld";
import { Pruefpille } from "./status";

/* ===========================================================================
   Radio.

   Das Designsystem fuehrt unter `components/forms` genau Input, Select,
   Checkbox, Radio und Switch. Einen Segment-Umschalter gibt es nicht, und
   eine navy umrandete Auswahlkarte waere ein zweites Navy-Element neben dem
   primaeren Button. Beide Faelle - "Vermietet / Leerstand" und
   "Privatperson / Gesellschaft" - laufen deshalb ueber diese Radiogruppe,
   genau wie "Nach Flaeche / Nach Personen" im Spezimen.
   =========================================================================== */

export function Radio<T extends string>({
  name,
  wert,
  gewaehlt,
  titel,
  hilfe,
  rahmen = false,
  onWaehlen,
}: {
  name: string;
  wert: T;
  /* Der leere String heisst "noch nichts gewaehlt". Eine Gruppe ohne
     Vorauswahl ist ein zulaessiger Zustand - und seit dem 2026-09-23 der
     Anfangszustand der Rechtsform im Profil. → ADR 0182 */
  gewaehlt: T | "";
  titel: string;
  hilfe?: string;
  /* Als Karte mit Rahmen statt als Zeile. Fuer wenige, gleichrangige
     Moeglichkeiten, zwischen denen der Nutzer sich entscheiden soll, statt
     eine Liste zu ueberfliegen. */
  rahmen?: boolean;
  onWaehlen: (w: T) => void;
}) {
  const id = useId();
  const ist = wert === gewaehlt;

  return (
    <label
      htmlFor={id}
      className={
        "flex items-start gap-a2 min-h-[var(--groesse-klick)] " +
        "cursor-pointer select-none uebergang-bedien " +
        (rahmen
          ? /* Der Rahmen bleibt in beiden Zustaenden 1 px. Die zweite Linie des
               gewaehlten Zustands kommt als innerer Schatten, nicht als
               dickerer Rahmen: sonst waechst die Karte beim Waehlen um ein
               Pixel und der Text darin springt. */
            "flex-1 p-a3 bg-[var(--glas-zart)] rounded-[var(--radius-behaelter)] border " +
            (ist
              ? "border-navy shadow-[inset_0_0_0_1px_var(--color-navy)] "
              : "border-beige-32 hover:border-text/50 ")
          : "py-a2 pr-a3 ")
      }
    >
      <input
        id={id}
        type="radio"
        name={name}
        checked={ist}
        onChange={() => onWaehlen(wert)}
        className={
          "mt-[3px] size-[18px] shrink-0 appearance-none rounded-full bg-[var(--glas-zart)] " +
          "border border-beige cursor-pointer " +
          "uebergang-bedien " +
          "hover:border-text " +
          "checked:border-navy checked:border-[5px] checked:hover:border-navy"
        }
      />
      <span className="min-w-0">
        {/* Der Titel einer Karte bricht nie um; wo er nicht passt, muss die
            Gruppe stapeln (`spalten={1}`), nicht der Text. Rueckmeldung des
            Projektinhabers vom 2026-09-19. */}
        <span className="block text-fliess leading-[1.4] whitespace-nowrap">{titel}</span>
        {hilfe ? (
          <span className="block mt-a1 text-klein text-text/60">{hilfe}</span>
        ) : null}
      </span>
    </label>
  );
}

/* Gruppe mit Beschriftung. `nebeneinander` legt die Optionen in eine Zeile,
   sobald der Platz reicht - auf Mobile stehen sie immer untereinander. */
export function Radiogruppe({
  beschriftung,
  hilfe,
  fehler,
  pflicht,
  info,
  ton,
  nebeneinander = false,
  rahmen = false,
  spalten = 2,
  className = "",
  children,
}: {
  beschriftung: string;
  hilfe?: string;
  /* Wie beim Feld und bei der Liste: der rote Satz unter der Gruppe, und er
     verdraengt `hilfe`. Eine Auswahl, die getroffen werden muss, sagt es
     sonst nirgends. → Designsystem, "Pflichtfelder" */
  fehler?: string;
  pflicht?: boolean;
  /* Erklaerung hinter einem Info-Knopf neben der Beschriftung, wie beim
     Feld. Seit dem 2026-09-14 der Regelfall fuer Erklaerungen. */
  info?: string;
  /* „prüfen“ wie am Feld: Pille neben der Beschriftung und ein Rahmen um
     die Wahl, gelb solange offen, rot mit `fehler` (#1724, Notiz 16). Ohne
     `ton` und ohne `fehler` bleibt die Gruppe ohne Rahmen wie bisher. */
  ton?: "pruefen";
  nebeneinander?: boolean;
  /* Karten statt Zeilen: gleich breit nebeneinander, unter 640 px
     untereinander. Setzt `rahmen` an den Radios voraus. */
  rahmen?: boolean;
  /* Nur mit `rahmen`: zwei Karten nebeneinander (Vorgabe) oder eine je
     Zeile. In einer schmalen Spalte - der Pruefbildschirm neben dem Blatt -
     passt "Ein vorhandenes Haus" nicht in eine halbe Karte, und ein Titel
     bricht nie um. Drei seit dem 2026-09-19 fuer die Darstellung
     (ADR 0133): drei kurze Titel, die zusammengehoeren wie ein Schalter. */
  spalten?: 1 | 2 | 3;
  className?: string;
  children: React.ReactNode;
}) {
  const id = useId();
  const infoId = `${id}-info`;
  const fehlerId = `${id}-fehler`;
  const [infoOffen, setInfoOffen] = useState(false);
  return (
    <fieldset
      className={className}
      aria-invalid={fehler ? true : undefined}
      /* Wie am Feld: auf den offenen Info-Text zeigen, seit er nicht mehr in
         der Legende haengt (Nachpruefung, Runde 2). */
      aria-describedby={[info && infoOffen ? infoId : null, fehler ? fehlerId : null].filter(Boolean).join(" ") || undefined}
    >
      {/* Der Knopf steht IN der Legende: ein Element ausserhalb waere im
          fieldset nach der Legende und damit unter ihr, nicht daneben. */}
      <legend className={"mb-a2 flex items-center gap-a2 min-h-[20px] text-klein font-medium text-text" + (ton === "pruefen" ? " w-full" : "")}>
        {beschriftung}
        {pflicht ? <span aria-hidden="true"> *</span> : null}
        {info ? (
          <Infoknopf
            offen={infoOffen}
            onUmschalten={() => setInfoOffen((o) => !o)}
            ziel={infoId}
            beschriftung={`Wozu dient ${beschriftung.replace(/\?\s*$/, "")}?`}
            text={info}
          />
        ) : null}
        {ton === "pruefen" ? <Pruefpille className="ml-auto" /> : null}
      </legend>
      <div
        className={
          (ton || fehler
            ? `rounded-[var(--radius-bedien)] border px-a3 py-a2 ${RAHMEN[rahmenton({ ampel: false, fehler: Boolean(fehler), ton, gueltig: false, nurLesen: false })]} `
            : "") +
          (rahmen
            ? spalten === 3 ? "grid gap-a3 tablet:grid-cols-3" : spalten === 2 ? "grid gap-a3 tablet:grid-cols-2" : "grid gap-a3"
            : nebeneinander
              ? "flex flex-col tablet:flex-row tablet:flex-wrap tablet:gap-a5"
              : "flex flex-col")
        }
      >
        {children}
      </div>
      {/* Der Fehler hat Vorrang vor der Hilfszeile: beide zugleich waeren zwei
          Saetze an derselben Stelle. Wie am Feld und an der Liste. */}
      {fehler ? (
        <p id={fehlerId} className="mt-a2 text-klein text-red">{fehler}</p>
      ) : hilfe ? (
        <p className="mt-a2 text-klein text-text/60">{hilfe}</p>
      ) : null}
    </fieldset>
  );
}
