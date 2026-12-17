/* ===========================================================================
   Seitenkopf: H1, darunter eine Unterzeile in Kleintext mit den Eckdaten der
   Seite ("3 Objekte · Abrechnungsjahr 2025"), daneben Platz fuer genau eine
   Aktion.

   Die Aktion ist der einzige Ort auf der Seite, an dem ein primaerer Button
   stehen darf - wer hier den Akzent setzt, setzt ihn sonst nirgends.

   Die Ueberschrift lief bis zum 2026-09-21 in Versalien. Sie laeuft jetzt
   gemischt und eng, wie alle Ueberschriften. → ADR 0153
   =========================================================================== */
export function Seitenkopf({
  titel,
  unterzeile,
  aktion,
  kurzAmHandy = false,
  unterzeileNichtAmHandy = false,
  kleinAmHandy = false,
}: {
  titel: React.ReactNode;
  unterzeile?: string;
  aktion?: React.ReactNode;
  /* Am Handy hoechstens zwei Zeilen, wenn der volle Titel weiter unten noch
     einmal steht, etwa der Lieferant einer Rechnung (ADR 0468). */
  kurzAmHandy?: boolean;
  /* Am Handy ohne Unterzeile, wenn die Knoepfe darunter schon sagen, was
     zu tun ist (ADR 0468). */
  unterzeileNichtAmHandy?: boolean;
  /* Am Handy klein und einzeilig, wo der Platz einer Arbeit gehoert, etwa
     den Pruefkarten (ADR 0470). */
  kleinAmHandy?: boolean;
}) {
  return (
    /* Trennlinie unter dem Kopf. Auf Glas braucht der Uebergang vom Kopf
         zum Inhalt eine Kante: beide stehen auf demselben Schimmer, und
         ein blosser Abstand liest sich als Zufall statt als Gliederung. */
    /* Bis zum 2026-09-21 stand hier eine einzige Zeile mit
       `justify-between`. Auf schmalen Breiten war das ein Fehler: die
       Ueberschrift hat `min-w-0` und gibt deshalb nach, die Aktion daneben
       `shrink-0` und gibt nicht nach - aus "Objekte" wurde ein "O", und der
       Knopf schob sich darueber.

       Jetzt stehen beide untereinander, solange der Platz nicht reicht, und
       erst ab Tablet nebeneinander. `items-start` bleibt fuer den Fall, dass
       die Ueberschrift zweizeilig wird: die Aktion soll dann oben stehen und
       nicht in der Mitte schweben. */
    <header className="flex flex-col items-start gap-a3 pb-a2 tablet:flex-row tablet:items-center tablet:justify-between tablet:gap-a4">
      <div className="min-w-0 max-w-full">
        <h1 className={"break-words hyphens-auto" + (kleinAmHandy ? " handy:line-clamp-1 handy:text-h3 handy:font-semibold" : kurzAmHandy ? " handy:line-clamp-2" : "")}>{titel}</h1>
        {unterzeile ? (
          <p className={"mt-a2 text-klein text-text/60" + (unterzeileNichtAmHandy ? " handy:hidden" : "")}>{unterzeile}</p>
        ) : null}
      </div>
      {aktion ? <div className="shrink-0 handy:w-full">{aktion}</div> : null}
    </header>
  );
}
