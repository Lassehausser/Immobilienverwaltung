/* ===========================================================================
   KeyValueList, nach den Spezimen: Beschriftung links in Kleintext bei 60 %,
   Wert rechts in Fliesstext mit Tabellenziffern, damit Zahlen in Karten
   nebeneinander fluchten. Semantisch eine Definitionsliste.
   =========================================================================== */

export type Kennwert = { beschriftung: string; wert: React.ReactNode };

export function Kennwerte({
  zeilen,
  className = "",
}: {
  zeilen: readonly Kennwert[];
  className?: string;
}) {
  return (
    <dl className={className}>
      {zeilen.map((z) => (
        <div
          key={z.beschriftung}
          className="flex items-baseline justify-between gap-a3 py-a1"
        >
          <dt className="text-klein text-text/60">{z.beschriftung}</dt>
          <dd className="zahlen text-right">{z.wert}</dd>
        </div>
      ))}
    </dl>
  );
}
