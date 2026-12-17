"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { flushSync } from "react-dom";
import { anzahlDokumente, problemsatz, useLesevorgang } from "./lesevorgang";
import { IconHaken, IconDreieck, IconKreuz } from "./icons";
import { Iconknopf, Verweisknopf } from "./knopf";
import { GesuchtWird } from "./gesucht-wird";
import { uhrzeit } from "@/app/anbindung/format";

/* Wie lange ein frischer Fund in der Zeile steht, bevor sie wieder nennt,
   was gesucht wird. */
const FUND_STEHT_MS = 3000;

/* ===========================================================================
   Was das Lesen gerade tut, auf jeder Seite der Einrichtung.

   Seit ADR 0168 wartet kein Knopf mehr auf das Lesen. Damit verschwindet der
   Vorgang aus dem Blick - und ein Vorgang, den niemand sieht, ist von einem,
   den es nicht gibt, nicht zu unterscheiden. Diese Leiste ist die Antwort
   darauf: sie steht im Layout der Einrichtung, ueberlebt den Seitenwechsel
   wie der Lauf selbst und nennt drei Dinge.

   **Erstens, dass etwas laeuft**, mit dem Zaehler daneben.

   **Zweitens, was gesucht und was gefunden wird.** Seit dem 2026-09-24
   nennt die Zeile unter dem Zaehler nacheinander, wonach gefragt wird
   („Gesucht wird: Kaltmiete"), und zeigt einen Fund mit Haken, sobald ein
   Dokument gelesen ist (ADR 0212). Die Fundliste kommt aus ADR 0163 und stand
   vorher auf dem Wartebildschirm. Sie wandert hierher, weil es den
   Wartebildschirm nicht mehr gibt: der Vermieter sieht weiter, was ihm
   abgenommen wird, nur eben waehrend er weiterarbeitet. Gezeigt wird der
   juengste Fund und nicht die ganze Liste - die Leiste ist ein Streifen und
   keine Seite.

   **Drittens, was nicht ging.** Eine Absage bleibt stehen, bis der Vermieter
   sie wegnimmt: eine Absage, die von allein verschwindet, hat niemand
   gesehen. Der Erfolg dagegen geht nach ein paar Sekunden von selbst - er
   verlangt nichts, und eine Erfolgsmeldung, die man wegklicken muss, ist
   eine Stoerung. Bis zum 2026-09-23 blieb auch sie stehen (Issue #334,
   ADR 0168 Folgen).

   Sie sitzt unten und nicht oben: oben stehen die Schrittfolge und die
   Ueberschrift, und die sagen, wo er ist. Die Leiste sagt, was nebenher
   passiert, und das ist das Leisere von beidem.

   Seit dem 2026-10-02 beginnt sie trotzdem in der Mitte: ein neues Lesen
   meldet sich dort groß, mit einem Satz, was passiert, und zieht nach ein
   paar Sekunden an den Rand. Am Rand allein wurde der Vorgang übersehen.
   Die Mitte erklärt, der Rand begleitet. → ADR 0249
   =========================================================================== */

/* Wie lange der Erfolg stehen bleibt, bevor er von selbst geht. Lang genug,
   um "Fertig gelesen" und die Zahl darunter zu lesen, kurz genug, dass sie
   auf der naechsten Seite nicht mehr ueber der Fusszeile liegt. */
export const ERFOLG_STEHT_MS = 4000;

/* Wie lange ein neues Lesen mindestens groß in der Mitte steht. Lang genug für
   Überschrift und Erklärsatz. An den Rand zieht die Leiste erst, wenn danach
   auch das erste Dokument gelesen ist: vorher gibt es nichts zu prüfen, und
   eine Leiste am Rand sah aus, als koenne man schon etwas tun. → ADR 0258,
   ersetzt die sechs Sekunden aus ADR 0249 */
export const MITTE_STEHT_MS = 6000;

/* Der Zug von der Mitte an den Rand. Wo der Browser View Transitions kennt,
   gleitet die Scheibe hinunter und schrumpft dabei - der Blick folgt ihr,
   und der Vermieter weiß, wo er sie wiederfindet. Sonst, und bei
   reduzierter Bewegung, springt sie. */
function ziehe(aendere: () => void) {
  const still =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || typeof document.startViewTransition !== "function") {
    aendere();
    return;
  }
  document.startViewTransition(() => flushSync(aendere));
}

/* Wohin „Jetzt prüfen“ führt, je Station der Einrichtung (ADR 0326). */
const PRUEFSEITE: Record<string, { name: string; href: string | null }> = {
  mietvertrag: { name: "Mietverträge", href: "/einrichtung/upload/mietvertraege/pruefen" },
  betriebskostenabrechnung: { name: "Abrechnungen", href: "/einrichtung/upload/abrechnung/pruefen" },
  /* „Objekt anlegen“ nimmt seinen offenen Stapel nach dem Neuladen wieder
     auf (ADR 0481, Folgen vom 2026-11-09). */
  stammdaten: { name: "Objekt anlegen", href: "/objekte/neu" },
};

/**
 * Wohin ein Klick auf „Wird gelesen“ fuehrt: zur Seite, die auf diese
 * Station wartet (Lasse, 2026-11-09). Null, wenn es keine gibt oder der
 * Vermieter schon dort steht. Rein, fuer den Test.
 */
export function warteseiteFuer(stufe: string | null, pfad: string | null): string | null {
  const href = stufe ? PRUEFSEITE[stufe]?.href ?? null : null;
  return href !== null && href !== pfad ? href : null;
}

export type BereiteStation = { st: string; name: string; href: string };

/**
 * Wo „bereit zum Prüfen“ steht (ADR 0326, Punkte 5 und 6; Nachpruefung zu
 * #904). Rein, fuer den Test.
 *
 * Bis zum 2026-10-15 stand der Knopf nur, wenn nichts mehr lief und kein
 * Dokument gescheitert war. Waren die Vertraege bereit und die Abrechnungen
 * noch im Lesen, gab es keinen Weg zur Pruefseite der Vertraege; war ein
 * Dokument endgueltig nicht lesbar, ebenso nicht, obwohl ein gescheitertes
 * Blatt die Station nicht aufhaelt (Punkt 6).
 *
 * Jetzt: laeuft nichts und ist nichts gescheitert, steht die erste bereite
 * Station in der Ueberschrift, wie bisher. Jede andere bekommt eine eigene
 * Zeile mit Knopf darunter, auch neben einem laufenden Lesen und neben einem
 * Problem.
 */
export function bereitAnzeige(
  bereitHin: readonly BereiteStation[],
  laeuft: boolean,
  problemeDa: boolean,
): { imTitel: BereiteStation | null; zeilen: BereiteStation[] } {
  const imTitel = !laeuft && !problemeDa ? bereitHin[0] ?? null : null;
  return { imTitel, zeilen: imTitel ? bereitHin.slice(1) : [...bereitHin] };
}

/* `mitSeitenleiste`: im Rahmen der Anwendung steht links die Seitenleiste.
   Dann sitzt die Anzeige ab Desktop-Breite ueber dem Inhalt und nicht in der
   Fenstermitte (#1036, Notizen 4 und 5): bis zum 2026-10-13 lag sie dort um
   die halbe Breite der Leiste neben der Ablageflaeche. Dieselbe Groesse wie
   der Inhalt, `--leiste-belegt` (app/globals.css). In der Einrichtung gibt es
   keine Seitenleiste, dort bleibt es bei der Fenstermitte. */
export function Leseleiste({ mitSeitenleiste = false }: { mitSeitenleiste?: boolean } = {}) {
  const { stufe, fertig, von, funde, probleme, hinweise, laeuft, quittiere, bereitGesehen, naechsterVersuch, wiederaufgenommen, bereit, aufWarteseite } = useLesevorgang();
  /* „Bereit zum Prüfen“ mit einem Knopf zur Prüfseite (ADR 0326, Punkt 5),
     nur fuer Stationen mit einer Pruefseite in der Einrichtung und nicht,
     wenn der Vermieter schon dort steht: seine Warteseite zeigt die
     Pruefseite dann von selbst. */
  const pfad = usePathname();
  const bereitHin = bereit
    .map((st) => ({ st, ...PRUEFSEITE[st] }))
    .filter((b): b is BereiteStation & { st: typeof b.st } => Boolean(b.href) && b.href !== pfad);
  const { imTitel, zeilen: bereitZeilen } = bereitAnzeige(bereitHin, laeuft, probleme.length > 0);
  const zurWarteseite = warteseiteFuer(stufe, pfad);
  /* Solange der Zeiger auf der Leiste liegt, haelt die Uhr an: wer gerade
     liest, dem soll der Text nicht unter der Hand verschwinden. */
  const [gehalten, setGehalten] = useState(false);

  /* Beginnt ein Lesen, steht die Leiste zuerst in der Mitte (ADR 0249).
     Gemerkt wird der Übergang von „läuft nicht" zu „läuft", nicht der
     Zustand: wer die Seite wechselt, während gelesen wird, bekommt die Mitte
     nicht ein zweites Mal. */
  const [mitte, setMitte] = useState(false);
  const [lief, setLief] = useState(laeuft);
  if (laeuft !== lief) {
    setLief(laeuft);
    /* Nach dem Neuladen nicht noch einmal: das Lesen hat nicht gerade
       begonnen, es laeuft nur weiter (Issue #311). */
    if (laeuft && !wiederaufgenommen) setMitte(true);
  }

  const anDenRand = useCallback(() => ziehe(() => setMitte(false)), []);
  /* Auf der Warteseite nie in der Mitte: dort stuende sie ueber der halben
     Karte, die dasselbe sagt (UI-Pruefung zu #904). Sie geht gleich an den
     Rand, damit sie nach dem Verlassen nicht wieder gross dasteht. */
  useEffect(() => {
    if (!aufWarteseite || !mitte) return;
    const uhr = window.setTimeout(() => setMitte(false), 0);
    return () => window.clearTimeout(uhr);
  }, [aufWarteseite, mitte]);

  /* Ob die Mindestzeit in der Mitte um ist. Jedes neue Lesen beginnt sie von
     vorn. */
  const [mindestensUm, setMindestensUm] = useState(false);
  if (laeuft !== lief && laeuft && mindestensUm) setMindestensUm(false);
  useEffect(() => {
    if (!mitte || mindestensUm) return;
    const uhr = window.setTimeout(() => setMindestensUm(true), MITTE_STEHT_MS);
    return () => window.clearTimeout(uhr);
  }, [mitte, mindestensUm]);

  /* An den Rand, wenn die Mindestzeit um ist und das erste Dokument gelesen
     ist - oder sofort, wenn das Lesen endet: das Ergebnis gehoert dorthin, wo
     es stehen bleibt. → ADR 0258 */
  const erstesGelesen = fertig >= 1;
  useEffect(() => {
    if (!mitte) return;
    if (laeuft && !(mindestensUm && erstesGelesen)) return;
    const uhr = window.setTimeout(anDenRand, 0);
    return () => window.clearTimeout(uhr);
  }, [mitte, laeuft, mindestensUm, erstesGelesen, anDenRand]);

  /* Steht der Vermieter auf der Pruefseite einer bereiten Station, ist die
     Meldung erledigt: sie kaeme sonst wieder, sobald er die Seite verlaesst.
     Die Station geht aus `bereit`, auch waehrend anderswo gelesen wird;
     laeuft nichts mehr, ist die ganze Meldung erledigt. */
  const hierBereit = bereit.find((st) => PRUEFSEITE[st]?.href === pfad) ?? null;
  useEffect(() => {
    if (hierBereit === null) return;
    bereitGesehen(hierBereit);
    if (!laeuft) quittiere();
  }, [hierBereit, laeuft, bereitGesehen, quittiere]);

  const fertigGelesen = !laeuft && (funde.length > 0 || probleme.length > 0 || hinweise.length > 0 || bereitHin.length > 0);
  /* Ein Hinweis haelt die Leiste wie ein Problem: er geht nicht von selbst,
     sonst haette ihn niemand gelesen (Issue #652). Ebenso „bereit zum
     Prüfen“: der Knopf soll nicht verschwinden, bevor jemand hinsieht. */
  const nurErfolg = fertigGelesen && probleme.length === 0 && hinweise.length === 0 && bereitHin.length === 0;

  /* Die Uhr beginnt erst, wenn das Lesen zu Ende ist - nicht mit dem letzten
     Fund. Jede Aenderung (ein neuer Lauf, der Zeiger auf der Leiste) setzt
     sie zurueck. */
  useEffect(() => {
    if (!nurErfolg || gehalten) return;
    const uhr = window.setTimeout(quittiere, ERFOLG_STEHT_MS);
    return () => window.clearTimeout(uhr);
  }, [nurErfolg, gehalten, quittiere]);

  /* Ein frischer Fund verdraengt „Gesucht wird" fuer ein paar Sekunden: das
     Echte geht vor. Danach laeuft die Liste weiter, solange gelesen wird. */
  const juengster = funde.length > 0 ? funde[funde.length - 1] : null;
  /* Frisch ist ein Fund, bis seine Zeit abgelaufen ist. Gemerkt wird der
     Fund selbst und nicht die Anzahl: nach dem Wegnehmen beginnt ein neuer
     Lauf wieder bei null. */
  const [abgelaufen, setAbgelaufen] = useState<typeof juengster>(null);
  const fundFrisch = juengster !== null && juengster !== abgelaufen;
  useEffect(() => {
    if (juengster === null) return;
    const uhr = window.setTimeout(() => setAbgelaufen(juengster), FUND_STEHT_MS);
    return () => window.clearTimeout(uhr);
  }, [juengster]);

  if (!laeuft && !fertigGelesen) return null;

  /* **Auf der Warteseite nur, was dort nicht steht** (UI-Pruefung zu #904):
     bereite andere Stationen mit ihrem Knopf, am Rand. Zaehler, Fund und
     naechster Versuch zeigt die Warteseite selbst, mit der Zahl des Servers
     fuer diese Station; die Leiste zaehlte alle beobachteten Stationen und
     nannte deshalb eine andere Zahl. */
  if (aufWarteseite) {
    if (bereitHin.length === 0) return null;
    return (
      <div
        role="status"
        aria-live="polite"
        className={
          "pointer-events-none fixed inset-x-0 bottom-0 handy:bottom-[var(--handyleiste-hoehe)] z-[var(--ebene-schwebend)] flex justify-center p-a4"
          + (mitSeitenleiste ? " desktop:left-[var(--leiste-belegt)]" : "")
        }
      >
        <div className="glas glas-deckt glas-hebt pointer-events-auto flex w-full max-w-[560px] flex-col gap-a2 rounded-[var(--radius-behaelter)] px-a4 py-a3">
          {bereitHin.map((b, i) => (
            <div key={b.st} className={`flex w-full items-center gap-a3 ${i > 0 ? "border-t border-beige-32 pt-a2" : ""}`}>
              <IconHaken groesse={20} className="shrink-0 text-green" />
              <p className="min-w-0 flex-1 text-klein font-medium">{`${b.name}: bereit zum Prüfen`}</p>
              <JetztPruefen nach={b.href} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      /* `pointer-events-none` am Rahmen, `auto` an der Scheibe: die Leiste
         liegt ueber der Seite, und ein unsichtbarer Streifen ueber der
         Fusszeile fienge sonst Klicks ab, die dem Knopf darunter gelten. */
      className={
        (mitte
          ? "pointer-events-none fixed inset-0 z-[var(--ebene-schwebend)] flex items-center justify-center p-a4"
          : "pointer-events-none fixed inset-x-0 bottom-0 handy:bottom-[var(--handyleiste-hoehe)] z-[var(--ebene-schwebend)] flex justify-center p-a4")
        + (mitSeitenleiste ? " desktop:left-[var(--leiste-belegt)] transition-[left] duration-[var(--uebergang)] ease-[var(--kurve)] motion-reduce:transition-none" : "")
      }
    >
      {/* `glas-deckt`: die Leiste liegt ueber wechselndem Inhalt, auch ueber
          der weissen Seite eines Dokuments, und braucht deshalb einen Grund,
          der nicht von dem abhaengt, was darunter steht (Issue #335). */}
      {/* In der Mitte größer und untereinander, am Rand der Streifen von
          bisher. Der Name hält beide Lagen für den Zug zusammen: für die
          View Transition ist es dieselbe Scheibe, die sich bewegt. */}
      <div
        className={
          mitte
            ? "glas glas-deckt glas-hebt pointer-events-auto flex w-full max-w-[520px] flex-col items-center gap-a3 rounded-[var(--radius-behaelter)] px-a5 py-a5 text-center"
            : "glas glas-deckt glas-hebt pointer-events-auto flex w-full max-w-[560px] flex-col gap-a2 rounded-[var(--radius-behaelter)] px-a4 py-a3"
        }
        style={{ viewTransitionName: "leseleiste" }}
        onMouseEnter={() => setGehalten(true)}
        onMouseLeave={() => setGehalten(false)}
      >
        {/* Am Rand eine Zeile wie bisher, darunter je weitere bereite
            Station eine eigene. In der Mitte fuegt sich die Zeile ohne
            eigenen Kasten in die Spalte (`contents`). */}
        <div className={mitte ? "contents" : "flex w-full items-center gap-a3"}>
          {laeuft ? (
            <span
              aria-hidden="true"
              className={
                mitte
                  ? "dreht size-[40px] shrink-0 rounded-full border-[3px] border-beige-32 border-t-navy"
                  : "dreht size-[20px] shrink-0 rounded-full border-2 border-beige-32 border-t-navy"
              }
            />
          ) : probleme.length > 0 ? (
            <IconDreieck groesse={mitte ? 40 : 20} className="shrink-0 text-red" />
          ) : (
            <IconHaken groesse={mitte ? 40 : 20} className="shrink-0 text-green" />
          )}

          <div className={mitte ? "min-w-0 w-full" : "min-w-0 flex-1"}>
            <p className={mitte ? "text-h3 font-semibold" : "text-klein font-medium"}>
              {laeuft
                ? von > 0
                  ? zurWarteseite
                    ? <Link href={zurWarteseite} className="underline-offset-2 hover:underline">{`Wird gelesen — ${fertig} von ${von}`}</Link>
                    : `Wird gelesen — ${fertig} von ${von}`
                  : "Wird abgeschickt"
                /* Gezaehlt werden Dokumente, nicht Absagen (#1035): ein
                   Dokument mit zwei Absagen ist eines. */
                : probleme.length > 0
                  ? anzahlDokumente(probleme) === 1
                    ? "Ein Dokument konnte nicht gelesen werden"
                    : `${anzahlDokumente(probleme)} Dokumente konnten nicht gelesen werden`
                  : imTitel
                    ? `${imTitel.name}: bereit zum Prüfen`
                    : "Fertig gelesen"}
            </p>
            {/* Nur in der Mitte: was hier passiert und dass niemand warten
                muss. Am Rand ist das schon gesagt. */}
            {mitte && laeuft ? (
              <p className="mt-a2 text-fliess text-text/70">
                Wir lesen Ihre Dokumente und tragen die Angaben für Sie ein. Sie können währenddessen
                weitermachen.
              </p>
            ) : null}
            {/* Eine Zeile, immer dieselbe Hoehe: der juengste Fund, solange es
                laeuft, danach die Bilanz. Zwei Zeilen wuerden die Leiste bei
                jedem Blatt springen lassen. */}
            <p className={mitte ? "mt-a3 truncate text-fliess text-text/60" : "truncate text-klein text-text/60"}>
              {laeuft && juengster && fundFrisch ? (
                <span key={funde.length} className="einblenden">
                  <IconHaken groesse={14} className="mr-a1 inline-block align-[-2px] text-green" />
                  {`${juengster.feld}: ${juengster.wert}`}
                </span>
              ) : laeuft && naechsterVersuch ? (
                /* Ein Blatt wartet auf den naechsten Versuch des Servers
                   (ADR 0311, Issue #311). Die Uhrzeit kommt vom Server. */
                /* „Dokument“, nicht „Foto“: es kann auch ein PDF sein (Nicos
                   Wortlaut zu #922, Befund A-B1; gebaut mit #904). */
                `Ein Dokument ließ sich nicht lesen. Wir versuchen es um ${uhrzeit(naechsterVersuch)} Uhr noch einmal.`
              ) : laeuft && stufe ? (
                /* Solange gelesen wird und kein frischer Fund dasteht: wonach
                   gefragt wird. Nie „gefunden" - das kommt erst mit dem
                   Ergebnis. → ADR 0212 */
                /* Je fertig gelesenem Dokument von vorn (#472): sie laeuft
                   einmal durch und steht dann. */
                <GesuchtWird key={fertig} station={stufe} />
              ) : laeuft && juengster
                ? `${juengster.feld}: ${juengster.wert}`
                /* Ein Hinweis vor der Zahl der Funde: die Zahl ist auch spaeter
                   noch klar, der Hinweis nur hier zu lesen (Issue #652). */
                : hinweise.length > 0 && probleme.length === 0
                  ? hinweise[0]
                  /* Ein Problem vor der Zahl der Funde (#1035, Lasse, Frage 9):
                     welches Dokument und warum, statt der Zahl der Funde,
                     wenn eines nicht gelesen wurde. „‹Dokument›: ‹Grund›“,
                     oder mit der Uhrzeit, solange der Server es noch einmal
                     versucht. */
                  : probleme.length > 0
                    ? problemsatz(probleme[0], uhrzeit)
                    /* Ohne die Zahl der Funde, auch im Erfolgsfall (#1035,
                       Lasse, Frage 15: „ja“). */
                    : "Sie können weitermachen."}
            </p>
          </div>

          {/* Wegnehmen erst, wenn nichts mehr laeuft: einen laufenden Vorgang
              wegzuklicken hiesse, ihn zu verbergen, und nicht, ihn zu beenden.
              Auch der Erfolg behaelt das Kreuz - wer nicht warten will, nimmt
              ihn selbst weg. */}
          {!mitte && imTitel ? (
            <JetztPruefen nach={imTitel.href} />
          ) : null}
          {laeuft || mitte ? null : (
            <Iconknopf beschriftung="Meldung schließen" onClick={quittiere}>
              <IconKreuz groesse={16} />
            </Iconknopf>
          )}
          {/* Nur fuer Vorlesehilfen: welche Station gerade laeuft. Auf dem
              Bildschirm steht es nicht, dort ist der Ort schon klar. */}
          {stufe ? <span className="sr-only">{`Station ${stufe}`}</span> : null}
        </div>
        {/* Jede weitere bereite Station mit eigenem Knopf, auch waehrend
            gelesen wird und neben einem Problem (ADR 0326, Punkte 5 und 6).
            Derselbe Wortlaut wie in der Ueberschrift. */}
        {mitte
          ? null
          : bereitZeilen.map((b) => (
              <div key={b.st} className="flex w-full items-center gap-a3 border-t border-beige-32 pt-a2">
                <IconHaken groesse={20} className="shrink-0 text-green" />
                <p className="min-w-0 flex-1 text-klein font-medium">{`${b.name}: bereit zum Prüfen`}</p>
                <JetztPruefen nach={b.href} />
              </div>
            ))}
      </div>
    </div>
  );
}

/* „Jetzt prüfen“ an einer bereiten Station, an allen drei Stellen der Leiste
   derselbe Knopf: einmal je bereiter Station, im Titel und in der Liste
   darunter. Eine Stelle, damit Wortlaut und Weg nicht auseinanderlaufen und
   der Verweis in der Bestandsaufnahme zu ADR 0373 einer ist
   (docs/oberflaeche/umwege.md, „Jetzt prüfen“ in der Leseleiste). */
function JetztPruefen({ nach }: { nach: string }) {
  /* Ausserhalb der Einrichtung mit Rueckweg dorthin, wo man war (ADR 0373,
     #1041). Innerhalb fuehrt die Leiste der Schritte zurueck; ein „Zurück zur
     Einrichtung“ dort waere doppelt. */
  const hier = usePathname();
  return (
    <Verweisknopf href={nach} rueckziel={hier.startsWith("/einrichtung") ? undefined : "hier"} art="sekundaer" groesse="klein">
      Jetzt prüfen
    </Verweisknopf>
  );
}
