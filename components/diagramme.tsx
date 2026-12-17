/* ===========================================================================
   Diagramme des Bereichs Finanzen (ADR 0109). Zwei Formen aus dem eigenen
   Baum, ohne Bibliothek: eine Diagrammbibliothek waere eine Abhaengigkeit
   (Regel 7) und braechte eigene Farben und Schriften mit, die nicht die des
   Designsystems sind.

     Monatsbalken       Soll gegen Ist je Monat, zwei Saeulen je Monat
     Restschuldverlauf  die Restschuld ueber die Jahre, als Flaeche

   Gebaut aus HTML und nicht aus einem skalierten SVG: Beschriftungen bleiben
   Text in Kleintext, egal wie breit die Karte ist. Ein SVG mit festem
   viewBox schrumpfte am 2026-09-15 bei 1024px Fensterbreite auf die Haelfte,
   und die Achsen waren nicht mehr zu lesen. Nur die Linie des Verlaufs ist
   ein SVG, mit `preserveAspectRatio="none"` ueber die Flaeche gespannt und
   einem Strich, der nicht mitskaliert.

   Farben aus der Palette und nur daher: Textfarbe fuer das, was zaehlt,
   Beige fuer das Soll und fuer das, was abgeht, Gruen und Rot fuer ein
   Ergebnis mit Vorzeichen. Kein Navy - das bleibt dem primaeren Knopf. Keine
   Verlaeufe, keine Schatten, keine Rundungen an den Saeulen.

   Jedes Diagramm ist ein <figure> mit unsichtbarer Tabelle darunter: ein
   Vorlesegeraet liest die Zahlen, nicht die Rechtecke.
   =========================================================================== */

import { anzahl, betragEur, monatKurz } from "@/app/anbindung/format";
import type { Finanzmonat, Restschuldjahr } from "@/app/anbindung";

/* Eine runde Obergrenze fuer die Achse: 1, 2 oder 5 mal eine Zehnerpotenz,
   damit die Hilfslinien bei glatten Betraegen stehen. */
function obergrenze(maxCent: number): number {
  if (maxCent <= 0) return 100_00;
  const stufe = Math.pow(10, Math.floor(Math.log10(maxCent)));
  for (const f of [1, 2, 5, 10]) if (f * stufe >= maxCent) return f * stufe;
  return 10 * stufe;
}

/* Betrag ohne Nachkommastellen fuer eine Achse: 180.000 Cent -> "1.800". */
function kurz(cent: number): string {
  return anzahl(Math.round(cent / 100));
}

const ACHSE = "text-klein text-text/60 zahlen";
const PLOT_HOEHE = "h-[200px]";
const ACHSE_BREITE = "w-[64px]";

/* Die waagerechten Hilfslinien mit ihren Werten links. */
function Hilfslinien({ max, stufen }: { max: number; stufen: number[] }) {
  return (
    <>
      {stufen.map((l) => (
        <div
          key={l}
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-beige-32"
          style={{ top: `${(1 - l) * 100}%` }}
        />
      ))}
      <div className={`absolute inset-y-0 -left-[64px] ${ACHSE_BREITE}`} aria-hidden="true">
        {stufen.map((l) => (
          <span
            key={l}
            className={`absolute right-a2 -translate-y-1/2 ${ACHSE}`}
            style={{ top: `${(1 - l) * 100}%` }}
          >
            {kurz(l * max)}
          </span>
        ))}
      </div>
    </>
  );
}

// --- Monatsbalken ------------------------------------------------------------

export type Istlage = "monatlich" | "jahressumme" | "keine";

export function Monatsbalken({
  monate,
  ist,
  beschriftung,
}: {
  monate: Finanzmonat[];
  /* Ohne erfasste Zahlungen steht nur das Soll; eine Ist-Saeule bei null
     saehe aus wie ein Ausfall. Steht das Ist nur als Jahressumme da
     (bestaetigt auf das Ende des Zeitraums), ebenfalls nur das Soll: eine
     Saeule im Dezember, die zwoelf Monate traegt, saehe aus wie elf
     Ausfaelle und ein Geldsegen. */
  ist: Istlage;
  beschriftung: string;
}) {
  const istErfasst = ist === "monatlich";
  const max = obergrenze(Math.max(0, ...monate.map((m) => Math.max(m.sollCent, istErfasst ? m.istCent : 0))));
  const hoehe = (cent: number) => `${(Math.max(0, cent) / max) * 100}%`;

  return (
    <figure aria-label={beschriftung}>
      <div className={`relative ml-[64px] ${PLOT_HOEHE}`}>
        <Hilfslinien max={max} stufen={[0, 0.25, 0.5, 0.75, 1]} />
        <div className="absolute inset-0 flex items-end" aria-hidden="true">
          {monate.map((m) => (
            <div key={m.monat} className="flex h-full flex-1 items-end justify-center gap-[2px] px-[3px]">
              <div className="w-full max-w-[24px] bg-beige" style={{ height: hoehe(m.sollCent) }} />
              {istErfasst ? (
                <div className="w-full max-w-[24px] bg-text" style={{ height: hoehe(m.istCent) }} />
              ) : null}
            </div>
          ))}
        </div>
      </div>
      {/* Unterhalb der Tablet-Breite steht nur jeder zweite Monat an der
          Achse. Zwoelf Namen passen dort nicht: bei 375px hat jeder rund
          19px, "Dez" braucht 24 - die Namen liefen ineinander und der
          letzte aus dem Fenster. Die Stelle bleibt stehen, damit die
          uebrigen unter ihrer Saeule bleiben. Dieselbe Geste wie die
          hoechstens acht Jahreszahlen am Restschuldverlauf. */}
      <div className="ml-[64px] mt-a1 flex" aria-hidden="true">
        {monate.map((m, i) => (
          <span
            key={m.monat}
            className={`min-w-0 flex-1 text-center ${ACHSE} ${i % 2 === 1 ? "max-tablet:invisible" : ""}`}
          >
            {monatKurz(m.monat)}
          </span>
        ))}
      </div>
      <figcaption className="mt-a3 flex flex-wrap gap-a3 text-klein text-text/60">
        <span className="inline-flex items-center gap-a2">
          <span aria-hidden="true" className="inline-block size-[10px] bg-beige" />
          Soll laut Vertrag
        </span>
        {istErfasst ? (
          <span className="inline-flex items-center gap-a2">
            <span aria-hidden="true" className="inline-block size-[10px] bg-text" />
            eingegangen
          </span>
        ) : ist === "jahressumme" ? (
          <span>eingegangene Zahlungen nur als Jahressumme erfasst, siehe oben</span>
        ) : (
          <span>eingegangene Zahlungen nicht erfasst</span>
        )}
        <span>Beträge in EUR</span>
      </figcaption>
      {/* Die Tabelle fuer Vorlesegeraete steht in einem versteckten Behaelter
          und traegt `sr-only` nicht selbst: eine Tabelle haelt sich nicht an
          `width: 1px`, sie wird so breit wie ihr Inhalt. Absolut gesetzt
          ragte sie mit 414 und 499px seitlich aus dem Fenster und liess die
          Finanzen auf dem Handy seitlich scrollen (2026-09-23). */}
      <div className="sr-only">
        <table>
          <caption>{beschriftung}</caption>
          <thead>
            <tr><th>Monat</th><th>Soll</th>{istErfasst ? <th>Eingegangen</th> : null}</tr>
          </thead>
          <tbody>
            {monate.map((m) => (
              <tr key={m.monat}>
                <td>{m.monat}</td>
                <td>{betragEur(m.sollCent)}</td>
                {istErfasst ? <td>{betragEur(m.istCent)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

// --- Restschuldverlauf -------------------------------------------------------

export function Restschuldverlauf({
  punkte,
  beschriftung,
}: {
  punkte: Restschuldjahr[];
  beschriftung: string;
}) {
  const max = obergrenze(Math.max(0, ...punkte.map((p) => p.restschuldCent)));
  const n = punkte.length;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 0);
  const y = (cent: number) => 100 - (Math.max(0, cent) / max) * 100;
  const linie = punkte.map((p, i) => `${x(i)},${y(p.restschuldCent)}`).join(" ");
  const flaeche = `0,100 ${linie} ${x(n - 1)},100`;
  /* Hoechstens acht Jahreszahlen an der Achse, sonst laufen sie ineinander.
     Das letzte Jahr steht nur dann zusaetzlich, wenn es weit genug vom
     letzten regulaeren entfernt ist - "2046" und "2047" uebereinander waren
     am 2026-09-15 nicht zu lesen. */
  const jederNte = Math.max(1, Math.ceil(n / 8));
  const zeige = (i: number) =>
    i % jederNte === 0 || (i === n - 1 && (n - 1) % jederNte > jederNte / 2);

  return (
    <figure aria-label={beschriftung}>
      <div className={`relative ml-[64px] ${PLOT_HOEHE}`}>
        <Hilfslinien max={max} stufen={[0, 0.5, 1]} />
        {n > 1 ? (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 h-full w-full"
          >
            <polygon points={flaeche} className="fill-beige-16" />
            <polyline
              points={linie}
              fill="none"
              className="stroke-text"
              strokeWidth={1.5}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : null}
      </div>
      <div className="relative ml-[64px] mt-a1 h-[20px]" aria-hidden="true">
        {punkte.map((p, i) =>
          zeige(i) ? (
            <span
              key={p.jahr}
              className={`absolute -translate-x-1/2 ${ACHSE}`}
              style={{ left: `${x(i)}%` }}
            >
              {p.jahr}
            </span>
          ) : null,
        )}
      </div>
      <figcaption className="mt-a3 text-klein text-text/60">
        Restschuld am Jahresende in EUR, bei gleichbleibender Rate und gleichem Zins
      </figcaption>
      <div className="sr-only">
        <table>
          <caption>{beschriftung}</caption>
          <tbody>
            {punkte.map((p) => (
              <tr key={p.jahr}><th scope="row">{p.jahr}</th><td>{betragEur(p.restschuldCent)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

// --- Bewertung vor dem Kauf (ADR 0349) ---------------------------------------
//
// Drei Formen fuer die Vorschau ueber die Jahre. Dieselben Farben wie oben:
// Gruen und Rot fuer ein Ergebnis mit Vorzeichen, Textfarbe fuer das, was
// zaehlt, Beige fuer das, was abgeht. Gerechnet wird nur die Lage auf der
// Flaeche, nie eine Zahl, die irgendwo steht.

/* Hoechstens acht Jahreszahlen an der Achse, wie beim Restschuldverlauf. */
function Jahresachse({ jahre }: { jahre: number[] }) {
  const n = jahre.length;
  const jederNte = Math.max(1, Math.ceil(n / 8));
  return (
    <div className="ml-[64px] mt-a1 flex" aria-hidden="true">
      {jahre.map((j, i) => (
        <span key={j} className={`min-w-0 flex-1 text-center ${ACHSE} ${i % jederNte === 0 ? "" : "invisible"}`}>
          {i % jederNte === 0 ? j : ""}
        </span>
      ))}
    </div>
  );
}

export type Jahreswert = { jahr: number; cent: number };

/** Saeulen je Jahr um eine Nulllinie: oben gruen, unten rot. */
export function Jahressaeulen({
  werte,
  beschriftung,
  legende,
}: {
  werte: Jahreswert[];
  beschriftung: string;
  legende: string;
}) {
  const oben = obergrenze(Math.max(0, ...werte.map((w) => w.cent)));
  const tiefe = Math.min(0, ...werte.map((w) => w.cent));
  const unten = tiefe < 0 ? obergrenze(-tiefe) : 0;
  const spanne = oben + unten;
  const null_ = (oben / spanne) * 100;

  return (
    <figure aria-label={beschriftung}>
      <div className={`relative ml-[64px] ${PLOT_HOEHE}`}>
        <div aria-hidden="true" className="absolute inset-x-0 border-t border-beige-32" style={{ top: "0%" }} />
        <div aria-hidden="true" className="absolute inset-x-0 border-t border-beige" style={{ top: `${null_}%` }} />
        <div aria-hidden="true" className="absolute inset-x-0 border-t border-beige-32" style={{ top: "100%" }} />
        <div className={`absolute inset-y-0 -left-[64px] ${ACHSE_BREITE}`} aria-hidden="true">
          <span className={`absolute right-a2 -translate-y-1/2 ${ACHSE}`} style={{ top: "0%" }}>{kurz(oben)}</span>
          <span className={`absolute right-a2 -translate-y-1/2 ${ACHSE}`} style={{ top: `${null_}%` }}>0</span>
          {unten > 0 ? (
            <span className={`absolute right-a2 -translate-y-1/2 ${ACHSE}`} style={{ top: "100%" }}>−{kurz(unten)}</span>
          ) : null}
        </div>
        <div className="absolute inset-0 flex" aria-hidden="true">
          {werte.map((w) => (
            <div key={w.jahr} className="relative h-full flex-1 px-[1px]">
              {w.cent >= 0 ? (
                <div
                  className="absolute inset-x-[1px] bg-green"
                  style={{ bottom: `${100 - null_}%`, height: `${(w.cent / spanne) * 100}%` }}
                />
              ) : (
                <div
                  className="absolute inset-x-[1px] bg-red"
                  style={{ top: `${null_}%`, height: `${(-w.cent / spanne) * 100}%` }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      <Jahresachse jahre={werte.map((w) => w.jahr)} />
      <figcaption className="mt-a3 flex flex-wrap gap-a3 text-klein text-text/60">
        <span className="inline-flex items-center gap-a2">
          <span aria-hidden="true" className="inline-block size-[10px] bg-green" />
          Überschuss
        </span>
        <span className="inline-flex items-center gap-a2">
          <span aria-hidden="true" className="inline-block size-[10px] bg-red" />
          Zuzahlung
        </span>
        <span>{legende}</span>
      </figcaption>
      <div className="sr-only">
        <table>
          <caption>{beschriftung}</caption>
          <tbody>
            {werte.map((w) => (
              <tr key={w.jahr}><th scope="row">{w.jahr}</th><td>{betragEur(w.cent)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export type Vermoegensjahr = { jahr: number; wertCent: number; restschuldCent: number; nettovermoegenCent: number };

/** Wert des Objekts als Linie, Restschuld als Flaeche darunter. Dazwischen liegt das Nettovermoegen. */
export function Vermoegensverlauf({
  punkte,
  beschriftung,
}: {
  punkte: Vermoegensjahr[];
  beschriftung: string;
}) {
  const max = obergrenze(Math.max(0, ...punkte.map((p) => Math.max(p.wertCent, p.restschuldCent))));
  const n = punkte.length;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 0);
  const y = (cent: number) => 100 - (Math.max(0, cent) / max) * 100;
  const wert = punkte.map((p, i) => `${x(i)},${y(p.wertCent)}`).join(" ");
  const schuld = punkte.map((p, i) => `${x(i)},${y(p.restschuldCent)}`).join(" ");
  const schuldFlaeche = `0,100 ${schuld} ${x(n - 1)},100`;
  const zwischen = `${wert} ${[...punkte].map((p, i) => `${x(i)},${y(p.restschuldCent)}`).reverse().join(" ")}`;

  return (
    <figure aria-label={beschriftung}>
      <div className={`relative ml-[64px] ${PLOT_HOEHE}`}>
        <Hilfslinien max={max} stufen={[0, 0.5, 1]} />
        {n > 1 ? (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
            <polygon points={zwischen} className="fill-green-08" />
            <polygon points={schuldFlaeche} className="fill-beige-16" />
            <polyline points={schuld} fill="none" className="stroke-beige" strokeWidth={1.5}
              strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            <polyline points={wert} fill="none" className="stroke-text" strokeWidth={1.5}
              strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
        ) : null}
      </div>
      <Jahresachse jahre={punkte.map((p) => p.jahr)} />
      <figcaption className="mt-a3 flex flex-wrap gap-a3 text-klein text-text/60">
        <span className="inline-flex items-center gap-a2">
          <span aria-hidden="true" className="inline-block h-[2px] w-[12px] bg-text" />
          Wert des Objekts
        </span>
        <span className="inline-flex items-center gap-a2">
          <span aria-hidden="true" className="inline-block size-[10px] bg-beige" />
          Restschuld
        </span>
        <span className="inline-flex items-center gap-a2">
          <span aria-hidden="true" className="inline-block size-[10px] bg-green-08" />
          Ihr Vermögen
        </span>
        <span>Jahresende, Beträge in EUR</span>
      </figcaption>
      <div className="sr-only">
        <table>
          <caption>{beschriftung}</caption>
          <thead><tr><th>Jahr</th><th>Wert</th><th>Restschuld</th><th>Vermögen</th></tr></thead>
          <tbody>
            {punkte.map((p) => (
              <tr key={p.jahr}>
                <th scope="row">{p.jahr}</th>
                <td>{betragEur(p.wertCent)}</td>
                <td>{betragEur(p.restschuldCent)}</td>
                <td>{betragEur(p.nettovermoegenCent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export type Anteilsteil = { name: string; cent: number; ton: "text" | "beige" | "gruen" | "blass" };

const ANTEIL_FLAECHE: Record<Anteilsteil["ton"], string> = {
  text: "bg-text",
  beige: "bg-beige",
  gruen: "bg-green",
  blass: "bg-beige-32",
};

/** Ein Balken, in Teile geschnitten: woraus sich eine Summe zusammensetzt. */
export function Anteilsbalken({ teile, beschriftung }: { teile: Anteilsteil[]; beschriftung: string }) {
  const sichtbar = teile.filter((t) => t.cent > 0);
  const summe = sichtbar.reduce((s, t) => s + t.cent, 0);
  return (
    <figure aria-label={beschriftung}>
      <div className="flex h-[16px] w-full overflow-hidden rounded-full" aria-hidden="true">
        {sichtbar.map((t) => (
          <div key={t.name} className={ANTEIL_FLAECHE[t.ton]} style={{ width: `${(t.cent / summe) * 100}%` }} />
        ))}
      </div>
      <figcaption className="mt-a2 flex flex-wrap gap-x-a3 gap-y-a1 text-klein text-text/60">
        {sichtbar.map((t) => (
          <span key={t.name} className="inline-flex items-center gap-a2">
            <span aria-hidden="true" className={`inline-block size-[10px] ${ANTEIL_FLAECHE[t.ton]}`} />
            {t.name} {betragEur(t.cent)}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
