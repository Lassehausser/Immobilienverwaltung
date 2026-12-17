import { useId } from "react";

/* Alle Status- und Bedien-Icons in einer Datei, damit Strichstaerke und Groesse
   nicht auseinanderlaufen: einheitlich 1,5px auf 20px, wie in CLAUDE.md
   festgelegt. Nie aus verschiedenen Icon-Sets mischen. */

type IconEigenschaften = {
  groesse?: number;
  className?: string;
};

function Rahmen({
  groesse = 20,
  className,
  children,
}: IconEigenschaften & { children: React.ReactNode }) {
  return (
    <svg
      width={groesse}
      height={groesse}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/* Erfolg. Nie allein ueber Farbe unterschieden - Warnung und Fehler liegen
   farbtonmaessig nah beieinander, deshalb tragen alle drei ein eigenes Icon. */
export function IconHaken(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M4 10.5 8 14.5 16 6" />
    </Rahmen>
  );
}

/* Suchen. Ein Kreis mit Griff, fuer das Suchfeld der Zentrale (#1610). */
export function IconLupe(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="8.5" cy="8.5" r="5" />
      <path d="M12.3 12.3 16.5 16.5" />
    </Rahmen>
  );
}

/* Warnung, "pruefen noetig". Dreieck. */
export function IconDreieck(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M10 3.2 18.2 16.5H1.8L10 3.2Z" />
      <path d="M10 8.4v3.4" />
      <path d="M10 14.1h.01" />
    </Rahmen>
  );
}

/* Fehler. Kreuz. */
export function IconKreuz(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M5 5l10 10M15 5L5 15" />
    </Rahmen>
  );
}

/* Menue. Drei Striche, die Form von Lucide "menu". Oeffnet die
   Hauptnavigation unterhalb der Tablet-Breite. */
export function IconMenue(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3 5h14M3 10h14M3 15h14" />
    </Rahmen>
  );
}

/* Die Waage, das Zeichen von Tectum in der Mitteilung der Webseite
   (hausverwaltung-webseite/index.html, Symbol `i-waage`). Seit dem
   2026-10-28 das Zeichen jeder Benachrichtigung (ADR 0436). */
export function IconWaage(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M10 3.5v13M5 16.5h10M4 6.5h12M4 6.5l-2 4.5h4zM16 6.5l-2 4.5h4z" />
    </Rahmen>
  );
}

export function IconInfo(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 9v4.5" />
      <path d="M10 6.6h.01" />
    </Rahmen>
  );
}

export function IconPfeilRechts(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3.5 10h13" />
      <path d="M11.5 5l5 5-5 5" />
    </Rahmen>
  );
}

/* Drehen, wie das „Rechts drehen“ von Apple: ein Blatt unten links, darueber
   ein Pfeil im Bogen nach rechts (Nico, 2026-11-12, #1648). */
export function IconDrehen(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <rect x="2.5" y="8.5" width="9" height="9" rx="1.5" />
      <path d="M7.5 5h4.5a4 4 0 0 1 4 4v3.5" />
      <path d="M14 10.5l2 2 2-2" />
    </Rahmen>
  );
}

export function IconPfeilLinks(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M16.5 10h-13" />
      <path d="M8.5 15l-5-5 5-5" />
    </Rahmen>
  );
}

export function IconWolke(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M5.6 15.5a3.6 3.6 0 0 1-.3-7.2 4.7 4.7 0 0 1 9.1-1.1A3.9 3.9 0 0 1 15 15.5" />
      <path d="M10 10.5v6" />
      <path d="M7.6 12.9 10 10.5l2.4 2.4" />
    </Rahmen>
  );
}

export function IconDatei(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M11.5 2.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 17.5h8a1.5 1.5 0 0 0 1.5-1.5V6.5l-4-4Z" />
      <path d="M11.5 2.5v4h4" />
    </Rahmen>
  );
}

export function IconSprechblase(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M4.5 4h11A1.5 1.5 0 0 1 17 5.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3h-1A1.5 1.5 0 0 1 3 12.5v-7A1.5 1.5 0 0 1 4.5 4Z" />
    </Rahmen>
  );
}

export function IconKamera(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h2l1.2-2h4.6l1.2 2h2A1.5 1.5 0 0 1 17 7.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5v-7Z" />
      <circle cx="10" cy="10.8" r="2.8" />
    </Rahmen>
  );
}

export function IconPlus(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M10 4.5v11M4.5 10h11" />
    </Rahmen>
  );
}

/* Stift. Oeffnet einen Block der Uebersicht zum Bearbeiten (ADR 0220). Schraeg
   von unten links nach oben rechts, mit Spitze und abgesetzter Kappe - in
   derselben Strichstaerke wie die uebrigen Zeichen, von Hand gezeichnet. */
export function IconStift(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M13.2 3.8a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3L7.6 15.4 4 16l.6-3.6 8.6-8.6Z" />
      <path d="m11.8 5.2 3 3" />
    </Rahmen>
  );
}

/* Muelleimer. Steht vor "entfernen", auf der Rechnungs- und der
   Dokumentseite (Wunsch von Nico am 2026-10-07). */
export function IconMuelleimer(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3.5 5.5h13" />
      <path d="M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5" />
      <path d="M5 5.5l.8 10.6a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L15 5.5" />
      <path d="M8.5 9v5M11.5 9v5" />
    </Rahmen>
  );
}

/* Blitz. Steht fuer die automatische Datenerfassung, also fuer Tempo. */
export function IconBlitz(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M11.2 2.5 4.5 11.2h4.3l-.9 6.3 6.7-8.7h-4.3l.9-6.3Z" />
    </Rahmen>
  );
}

export function IconAufwaerts(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M5 12.5 10 7.5l5 5" />
    </Rahmen>
  );
}

/* --- Hauptnavigation ------------------------------------------------------
   Vier Icons fuer die vier Navigationspunkte, nach der Liste "haeufig" im
   Designsystem: gauge, building, receipt, settings. Handgezeichnet im selben
   Raster wie alle anderen hier - 20px, Strich 1,5 - damit das Set eines
   bleibt. */

/* Uebersicht. Tacho: Halbkreis mit Zeiger. */
export function IconTacho(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3 14.5A7.5 7.5 0 1 1 17 14.5" />
      <path d="M10 11.8l3-3" />
    </Rahmen>
  );
}

/* Objekte. Gebaeude mit Fenstern und Tuer. */
/* Seit dem 2026-09-30 ein Mehrfamilienhaus mit Satteldach und Schornstein
   statt eines flachen Bueroturms: der wirkte amerikanisch (Rueckmeldung des
   Projektinhabers). Dasselbe Zeichen ueberall, auch in der Leiste. */
export function IconGebaeude(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3 9 10 3.5 17 9" />
      <path d="M13.5 5.8V3.5h1.8v3.7" />
      <path d="M4.8 7.8v9.2h10.4V7.8" />
      <path d="M8.6 17v-3.6h2.8V17" />
      <path d="M7.4 10.2h1.2M11.4 10.2h1.2" />
    </Rahmen>
  );
}

/* Geld: eine Muenze mit Euro-Zeichen, statt des Bankgebaeudes mit Saeulen. */
export function IconEuro(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="10" cy="10" r="7.25" />
      <path d="M12.6 7.3a3.3 3.3 0 1 0 0 5.4" />
      <path d="M6.6 9.1h4.4M6.6 10.9h4.4" />
    </Rahmen>
  );
}

/* Vermietet: ein Schluessel. */
export function IconSchluessel(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="6.5" cy="10" r="3.25" />
      <path d="M9.75 10h7.25" />
      <path d="M14.3 10v2.6M16.9 10v2" />
    </Rahmen>
  );
}

/* Ein Termin: Kalenderblatt. */
export function IconKalender(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <rect x="3.25" y="4.5" width="13.5" height="12.5" rx="2" />
      <path d="M3.25 8.5h13.5M7 3v3M13 3v3" />
      <path d="M7 11.8h1.2M11.8 11.8H13M7 14.3h1.2" />
    </Rahmen>
  );
}

/* Was uebrig bleibt: eine Linie, die steigt. */
/* Eine Uhr: auf spaeter gelegt (Kostenfragen, 2026-11-10). */
export function IconUhr(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6.25V10l2.5 1.75" />
    </Rahmen>
  );
}

export function IconVerlauf(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3 14.5 7.5 10l3 3L17 6.5" />
      <path d="M13 6.5h4v4" />
    </Rahmen>
  );
}

/* Belege. Rechnung mit gezacktem Abriss unten. */
export function IconBeleg(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M5 3h10v14l-1.67-1-1.67 1-1.66-1-1.67 1-1.66-1L5 17V3Z" />
      <path d="M8 7h4M8 10h4" />
    </Rahmen>
  );
}

/* Einstellungen. Zahnrad, reduziert auf Ring und acht Zaehne. */
/* Hilfe. Fragezeichen im Kreis - dasselbe Geruest wie IconInfo, damit die
   beiden als Paar erkennbar bleiben: das "i" erklaert ein Feld, das "?" fuehrt
   zur Seite mit den Antworten. */
export function IconFrage(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M7.9 8a2.1 2.1 0 1 1 2.8 2c-.5.2-.8.7-.8 1.2v.5" />
      <path d="M10 14.2h.01" />
    </Rahmen>
  );
}

export function IconEinstellungen(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="10" cy="10" r="2.2" />
      <circle cx="10" cy="10" r="5.5" />
      <path d="M10 1.5v2.5M10 16v2.5M1.5 10h2.5M16 10h2.5" />
      <path d="M4 4l1.4 1.4M14.6 14.6 16 16M16 4l-1.4 1.4M4 16l1.4-1.4" />
    </Rahmen>
  );
}

/* Abrechnungen. Dokument mit umgeknickter Ecke und zwei Textzeilen. */
export function IconDokument(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M6 2.5h5.5l4 4v11H6V2.5Z" />
      <path d="M11.5 2.5v4h4" />
      <path d="M8.5 10.5h4M8.5 13.5h4" />
    </Rahmen>
  );
}

/* Neutraler Status. Strich, nach der festen Zuordnung des Designsystems. */
export function IconMinus(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M5 10h10" />
    </Rahmen>
  );
}

/* Aktualisieren. Zwei Bogen mit Pfeilspitzen, refresh-cw. */
export function IconAktualisieren(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M16.5 10A6.5 6.5 0 1 1 5.4 14.6" />
      <path d="M3.5 10A6.5 6.5 0 1 1 14.6 5.4" />
      <path d="M14.6 2.6v2.8h-2.8" />
      <path d="M5.4 17.4v-2.8h2.8" />
    </Rahmen>
  );
}

/* Herunterladen. Pfeil nach unten auf eine Ablage. */
export function IconHerunterladen(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M10 3v9.5" />
      <path d="M6.5 9 10 12.5 13.5 9" />
      <path d="M4 14.5v2h12v-2" />
    </Rahmen>
  );
}

/* Auge: das Passwort ist verdeckt, ein Druck zeigt es. Die beiden gehoeren
   zusammen und stehen deshalb nebeneinander - wer das eine aendert, sieht das
   andere. Der Lidbogen ist zweimal derselbe Pfad, einmal gespiegelt; die
   Pupille sitzt in seiner Mitte. */
export function IconAuge(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M1.8 10S5 4.8 10 4.8 18.2 10 18.2 10 15 15.2 10 15.2 1.8 10 1.8 10Z" />
      <circle cx="10" cy="10" r="2.4" />
    </Rahmen>
  );
}

/* Auge durchgestrichen: das Passwort steht im Klartext, ein Druck verdeckt es.
   Der Strich laeuft von links unten nach rechts oben und schneidet beide
   Formen, damit der Unterschied auch klein noch zu sehen ist. */
export function IconAugeZu(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M1.8 10S5 4.8 10 4.8 18.2 10 18.2 10 15 15.2 10 15.2 1.8 10 1.8 10Z" />
      <circle cx="10" cy="10" r="2.4" />
      <path d="M3.5 16.5 16.5 3.5" />
    </Rahmen>
  );
}

/* Saeulen auf einer Grundlinie (Lucide `chart-column`): der Punkt Finanzen in
   der Hauptnavigation. Drei Saeulen verschiedener Hoehe, damit es auch bei
   20px als Diagramm lesbar ist und nicht als Gitter. */
export function IconFinanzen(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3 3v13a1.5 1.5 0 0 0 1.5 1.5H17" />
      <path d="M7.5 13.5V10" />
      <path d="M11.5 13.5V6" />
      <path d="M15.5 13.5V8.5" />
    </Rahmen>
  );
}

/* --- Die Bereiche der Einstellungen (ADR 0134) ------------------------------
   Je Zeile der Liste ein Zeichen, wie in den Einstellungen von Apple: es
   sagt auf einen Blick, wovon der Bereich handelt, bevor man den Titel
   liest. Dieselben 1,5px auf 20px wie alles hier. */

/* Konto: eine Person. */
export function IconPerson(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="10" cy="7" r="3.25" />
      <path d="M4 17.5a6 6 0 0 1 12 0" />
    </Rahmen>
  );
}

/* Darstellung: ein halb gefuellter Kreis, hell und dunkel in einem. */
export function IconDarstellung(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 2.5a7.5 7.5 0 0 1 0 15Z" fill="currentColor" stroke="none" />
    </Rahmen>
  );
}

/* Bankverbindungen: ein Gebaeude mit Saeulen. */
export function IconBank(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3 7.5 10 3.5l7 4" />
      <path d="M4.5 7.5v7M8.2 7.5v7M11.8 7.5v7M15.5 7.5v7" />
      <path d="M3 16.5h14" />
    </Rahmen>
  );
}

/* Zuordnung: zwei Pfeile, die sich kreuzen - was wohin gehoert. */
export function IconZuordnung(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M3 6h4l6 8h4" />
      <path d="M3 14h4l6-8h4" />
      <path d="M15 4l2 2-2 2M15 12l2 2-2 2" />
    </Rahmen>
  );
}

/* Die Seitenleiste ein- und ausblenden (Issue #426): ein Fenster mit der
   Leiste links. Dasselbe Zeichen fuer beide Richtungen - die Beschriftung
   des Knopfs sagt, was er tut. */
export function IconLeiste(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <rect x="3" y="4" width="14" height="12" rx="2" />
      <path d="M8 4v12" />
    </Rahmen>
  );
}

/* "Dokument vergroessern" und zurueck (ADR 0252): zwei Ecken, die nach
   aussen zeigen, und zwei, die nach innen zeigen. */
export function IconAusdehnen(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M12 3h5v5M17 3l-5 5M8 17H3v-5M3 17l5-5" />
    </Rahmen>
  );
}

export function IconEinziehen(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M16 8h-4V4M12 8l5-5M4 12h4v4M8 12l-5 5" />
    </Rahmen>
  );
}

/* --- Gefuellte Zeichen ------------------------------------------------------
   Seit dem 2026-09-30 fuer die Zeilen der Listen: weiss und gefuellt auf
   einem kraeftigen Kreis, wie in Banking-Apps (Vorlage des Projektinhabers).
   Die Umrisse oben bleiben fuer Leiste und Knoepfe.

   Ausgespart wird mit einer Maske: was weiss ist, bleibt stehen, was schwarz
   ist, wird herausgeschnitten - so steht zum Beispiel das Euro-Zeichen als
   Loch in der Muenze und nimmt die Farbe des Kreises dahinter an. */
function Voll({
  groesse = 20,
  className,
  voll,
  aus,
  rand = true,
}: IconEigenschaften & { voll: React.ReactNode; aus?: React.ReactNode; rand?: boolean }) {
  const maske = `voll-${useId().replace(/:/g, "")}`;
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 20 20" className={className} aria-hidden="true" focusable="false">
      {aus ? (
        <mask id={maske}>
          <g fill="white" stroke={rand ? "white" : "none"} strokeWidth={1.2} strokeLinejoin="round">{voll}</g>
          <g fill="none" stroke="black" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">{aus}</g>
        </mask>
      ) : null}
      <g
        fill="currentColor"
        /* Ohne Rand bei Zeichen mit feinen Luecken (Haus, Muenzen): der Rand
           wuerde sie zulaufen lassen. */
        stroke={rand ? "currentColor" : "none"}
        strokeWidth={1.2}
        strokeLinejoin="round"
        mask={aus ? `url(#${maske})` : undefined}
      >
        {voll}
      </g>
    </svg>
  );
}

/* Das Dach als eigener Winkel, mit einer schmalen Luecke ueber dem Haus -
   das Detail, das die Vorlage des Projektinhabers hochwertiger machte. */
export function VollHaus(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      rand={false}
      voll={
        <>
          <path d="M10 1.9 1.6 8.5a1.05 1.05 0 0 0 1.3 1.65L10 4.55l7.1 5.6a1.05 1.05 0 0 0 1.3-1.65Z" />
          <path d="M4.4 10.9 10 6.5l5.6 4.4v5.2a1.6 1.6 0 0 1-1.6 1.6h-2.35v-3.3a1.65 1.65 0 0 0-3.3 0v3.3H6a1.6 1.6 0 0 1-1.6-1.6Z" />
        </>
      }
    />
  );
}

/* Geld: zwei Stapel aus einzelnen Muenzen, zwischen den Scheiben je eine
   schmale Luecke (Vorlage des Projektinhabers). Heisst weiter VollEuro, weil
   es ueberall steht, wo es um Geld geht. */
export function VollEuro(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      rand={false}
      voll={
        <>
          <ellipse cx="6.6" cy="3.2" rx="4.2" ry="1.8" />
          <path d="M2.4 3.8A4.2 1.8 0 0 0 10.8 3.8V6.0A4.2 1.8 0 0 1 2.4 6.0Z" />
          <path d="M2.4 6.6A4.2 1.8 0 0 0 10.8 6.6V8.8A4.2 1.8 0 0 1 2.4 8.8Z" />
          <path d="M2.4 9.4A4.2 1.8 0 0 0 10.8 9.4V11.6A4.2 1.8 0 0 1 2.4 11.6Z" />
          <path d="M2.4 12.2A4.2 1.8 0 0 0 10.8 12.2V14.4A4.2 1.8 0 0 1 2.4 14.4Z" />
          <ellipse cx="15" cy="8.2" rx="3.4" ry="1.5" />
          <path d="M11.6 8.8A3.4 1.5 0 0 0 18.4 8.8V11.0A3.4 1.5 0 0 1 11.6 11.0Z" />
          <path d="M11.6 11.6A3.4 1.5 0 0 0 18.4 11.6V13.8A3.4 1.5 0 0 1 11.6 13.8Z" />
          <path d="M11.6 14.4A3.4 1.5 0 0 0 18.4 14.4V16.6A3.4 1.5 0 0 1 11.6 16.6Z" />
        </>
      }
    />
  );
}

export function VollSchluessel(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={
        <>
          <circle cx="6.4" cy="10" r="4" />
          <path d="M9.5 9.1h8v1.8h-8Z" />
          <path d="M13.8 10.6h1.8v2.6h-1.8ZM16 10.6h1.5v2h-1.5Z" />
        </>
      }
      aus={<circle cx="6.4" cy="10" r="1.2" />}
    />
  );
}

export function VollKalender(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={
        <>
          <rect x="3" y="4.4" width="14" height="12.6" rx="2.2" />
          <path d="M6.3 2.6h1.4v3.4H6.3ZM12.3 2.6h1.4v3.4h-1.4Z" />
        </>
      }
      aus={<path d="M3.5 8.6h13M6.8 11.8h1M11.8 11.8h1M6.8 14.3h1" />}
    />
  );
}

export function VollVerlauf(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={<rect x="2.6" y="3.2" width="14.8" height="13.6" rx="2.6" />}
      aus={
        <>
          <path d="M5.4 13.2 8.6 10l2.2 2.2 4-4" />
          <path d="M12.2 8.2h2.6v2.6" />
        </>
      }
    />
  );
}

/* Zeichen aus Strichen, kraeftiger als die Umrisse (2,2 statt 1,5), damit
   sie auf dem gefuellten Kreis so viel Gewicht haben wie die gefuellten. */
function Strich({ groesse = 20, className, children }: IconEigenschaften & { children: React.ReactNode }) {
  return (
    <svg
      width={groesse}
      height={groesse}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function VollBeleg(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={<path d="M4.6 2.6h10.8v14.8l-1.8-1.2-1.8 1.2-1.8-1.2-1.8 1.2-1.8-1.2-1.8 1.2Z" />}
      aus={<path d="M7.4 6.8h5.2M7.4 9.8h5.2M7.4 12.8h3" />}
    />
  );
}

export function VollDokument(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={<path d="M5 2.6h6.4l3.8 3.8v11H5Z" />}
      aus={<path d="M7.6 10.2h4.8M7.6 13.2h4.8M11.2 3v3.6h3.6" />}
    />
  );
}

export function VollPerson(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={
        <>
          <circle cx="10" cy="6.6" r="3.3" />
          <path d="M3.9 17.2a6.1 6.1 0 0 1 12.2 0Z" />
        </>
      }
    />
  );
}

export function VollDreieck(p: IconEigenschaften) {
  return <Voll {...p} voll={<path d="M10 3 17.6 16.6H2.4Z" />} aus={<path d="M10 8.2v3.4M10 14.1v.1" />} />;
}

export function VollWolke(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={<path d="M6.2 15.6a3.6 3.6 0 0 1-.7-7.1 4.7 4.7 0 0 1 9.1-.9 3.9 3.9 0 0 1 .1 8Z" />}
      aus={<path d="M10 14.2V9.6M8 11.5l2-2 2 2" />}
    />
  );
}

export function VollUhr(p: IconEigenschaften) {
  return <Voll {...p} voll={<circle cx="10" cy="10" r="7.6" />} aus={<path d="M10 6.2V10l2.6 1.7" />} />;
}

export function VollDarstellung(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={<circle cx="10" cy="10" r="7.6" />}
      aus={<path d="M10 4.4a5.6 5.6 0 0 1 0 11.2Z" fill="black" stroke="none" />}
    />
  );
}

export function VollHaken(p: IconEigenschaften) {
  return <Strich {...p}><path d="M4.5 10.4 8.3 14l7.2-8" /></Strich>;
}

export function VollKreuz(p: IconEigenschaften) {
  return <Strich {...p}><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" /></Strich>;
}

export function VollMinus(p: IconEigenschaften) {
  return <Strich {...p}><path d="M5 10h10" /></Strich>;
}

export function VollZuordnung(p: IconEigenschaften) {
  return (
    <Strich {...p}>
      <path d="M3 6h4l6 8h4" />
      <path d="M3 14h4l6-8h4" />
      <path d="M15 4l2 2-2 2M15 12l2 2-2 2" />
    </Strich>
  );
}

/* --- Gefuellte Zeichen fuer die Leiste --------------------------------------
   Der gewaehlte Punkt der Leiste zeigt sein Zeichen gefuellt, die uebrigen
   den Umriss (wie bei Apple und in Banking-Apps; Wunsch des Projektinhabers
   vom 2026-09-30). Ohne Kreis: in der Leiste waeren sieben dunkle Kreise zu
   schwer. */
export function VollTacho(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={<path d="M2.7 15.2A7.6 7.6 0 1 1 17.3 15.2Z" />}
      aus={<path d="M10 12.2l3.3-3.3M10 12.2h.01" />}
    />
  );
}

export function VollDatei(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={<path d="M5.6 2.5h6l3.9 3.9v9.6a1.5 1.5 0 0 1-1.5 1.5H5.6A1.5 1.5 0 0 1 4.1 16V4a1.5 1.5 0 0 1 1.5-1.5Z" />}
      aus={<path d="M11.4 2.9v3.8h3.8" />}
    />
  );
}

export function VollFinanzen(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      rand={false}
      voll={
        <>
          <rect x="3.2" y="10.2" width="3.4" height="7.3" rx="1.2" />
          <rect x="8.3" y="3.2" width="3.4" height="14.3" rx="1.2" />
          <rect x="13.4" y="7" width="3.4" height="10.5" rx="1.2" />
        </>
      }
    />
  );
}

export function VollZahnrad(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      rand={false}
      voll={
        <>
          <circle cx="10" cy="10" r="5.9" />
          <rect x="8.6" y="1.6" width="2.8" height="3.4" rx="0.8" transform="rotate(0 10 10)" />
          <rect x="8.6" y="1.6" width="2.8" height="3.4" rx="0.8" transform="rotate(45 10 10)" />
          <rect x="8.6" y="1.6" width="2.8" height="3.4" rx="0.8" transform="rotate(90 10 10)" />
          <rect x="8.6" y="1.6" width="2.8" height="3.4" rx="0.8" transform="rotate(135 10 10)" />
          <rect x="8.6" y="1.6" width="2.8" height="3.4" rx="0.8" transform="rotate(180 10 10)" />
          <rect x="8.6" y="1.6" width="2.8" height="3.4" rx="0.8" transform="rotate(225 10 10)" />
          <rect x="8.6" y="1.6" width="2.8" height="3.4" rx="0.8" transform="rotate(270 10 10)" />
          <rect x="8.6" y="1.6" width="2.8" height="3.4" rx="0.8" transform="rotate(315 10 10)" />
        </>
      }
      aus={<circle cx="10" cy="10" r="2.3" fill="black" stroke="none" />}
    />
  );
}

export function VollFrage(p: IconEigenschaften) {
  return (
    <Voll
      {...p}
      voll={<circle cx="10" cy="10" r="7.6" />}
      aus={<path d="M7.9 8a2.1 2.1 0 1 1 2.8 2c-.5.2-.8.7-.8 1.2v.4M10 14.1h.01" />}
    />
  );
}

/* Brief: „Per E-Mail“ (#1349). Umschlag mit Lasche. */
export function IconBrief(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <rect x="2.75" y="4.75" width="14.5" height="10.5" rx="1.5" />
      <path d="M3.25 5.5 10 11l6.75-5.5" />
    </Rahmen>
  );
}

/* Teilen: Kasten mit Pfeil nach oben, wie das Teilen-Fenster der Geraete
   (Nico, 2026-11-05). */
export function IconTeilen(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M7 7.5H5.75A1.25 1.25 0 0 0 4.5 8.75v7A1.25 1.25 0 0 0 5.75 17h8.5a1.25 1.25 0 0 0 1.25-1.25v-7A1.25 1.25 0 0 0 14.25 7.5H13" />
      <path d="M10 12V2.75M6.75 6 10 2.75 13.25 6" />
    </Rahmen>
  );
}

/* Winkel nach unten: ein Knopf, der ein Menue oeffnet (#1349). */
export function IconRunter(p: IconEigenschaften) {
  return (
    <Rahmen {...p}>
      <path d="M5.5 8 10 12.5 14.5 8" />
    </Rahmen>
  );
}
