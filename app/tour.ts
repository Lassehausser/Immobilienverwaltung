/* Der Stand des gefuehrten Rundgangs.
 *
 * Liegt unter app/ und nicht unter components/, weil der Ort den Besitz
 * entscheidet: das hier ist Mechanik der Oberflaeche, wie app/sitzung.ts und
 * app/speicher.ts. Siehe ADR 0048.
 *
 * **Warum der Browserspeicher und nicht der Server.** Entscheidung des
 * Projektinhabers vom 2026-09-09. Ein Merker am Server braeuchte eine Spalte
 * an `profil`, also eine Migration in fremdem Eigentum, eine Route und einen
 * Eintrag im Datenvertrag. Der Preis dieser Abkuerzung wird hier genannt und
 * nicht verschwiegen: wer den Browser wechselt oder den Speicher leert,
 * bekommt den Rundgang erneut angeboten.
 *
 * **Warum die Funktionen trotzdem Versprechen zurueckgeben**, obwohl sie heute
 * ohne Warten auskommen: Damit der Umzug auf den Server diese Datei aendert
 * und sonst nichts. Die Aufrufer warten bereits.
 */

const SCHLUESSEL = "hausverwaltung.tour.v1";

/* Vier Zustaende, und der Unterschied zwischen zweien davon ist der ganze
   Punkt: **unterbrechen ist nicht abbrechen.**

     laeuft        gerade offen
     unterbrochen  mittendrin ausgestiegen - der Schritt wird gemerkt, die
                   Hilfeseite bietet das Fortsetzen an
     abgebrochen   am Angebot "Ueberspringen" gedrueckt, also nie angefangen
     fertig        durchlaufen

   Wer mitten in der Tour aussteigt, will meistens nur gerade etwas anderes
   tun. Ihn beim naechsten Mal wieder bei Schritt eins anfangen zu lassen,
   waere die unfreundlichere Auslegung derselben Handlung. */
export type Tourstand = {
  fassung: 1;
  zustand: "laeuft" | "unterbrochen" | "abgebrochen" | "fertig";
  /* Schluessel des zuletzt gezeigten Schritts, nicht sein Index: eine
     verschobene Reihenfolge soll niemanden mitten in einen fremden Schritt
     setzen. */
  schritt: string;
  zuletzt: string;
};

/**
 * `null` heisst "noch nie angeboten" — und zwar auch dann, wenn etwas
 * Unlesbares dasteht. Gelesen wird so nachsichtig wie in `app/sitzung.ts`:
 * ein kaputter Eintrag darf die Anwendung nicht aufhalten.
 */
export async function ladeTourstand(): Promise<Tourstand | null> {
  if (typeof window === "undefined") return null;
  try {
    const roh = window.localStorage.getItem(SCHLUESSEL);
    if (!roh) return null;
    const s = JSON.parse(roh) as Partial<Tourstand>;
    if (s.fassung !== 1) return null;
    const bekannt: Tourstand["zustand"][] = ["laeuft", "unterbrochen", "abgebrochen", "fertig"];
    const zustand = s.zustand;
    if (zustand === undefined || !bekannt.includes(zustand)) return null;
    if (typeof s.schritt !== "string") return null;
    return {
      fassung: 1,
      zustand,
      schritt: s.schritt,
      zuletzt: typeof s.zuletzt === "string" ? s.zuletzt : "",
    };
  } catch {
    return null;
  }
}

export async function speichereTourstand(
  zustand: Tourstand["zustand"],
  schritt: string,
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const stand: Tourstand = {
      fassung: 1,
      zustand,
      schritt,
      zuletzt: new Date().toISOString(),
    };
    window.localStorage.setItem(SCHLUESSEL, JSON.stringify(stand));
  } catch {
    /* Gesperrter Speicher darf den Rundgang nicht verhindern. Er laeuft dann
       einmal und meldet sich beim naechsten Besuch erneut - laestig, aber
       harmlos. */
  }
}

/**
 * Vergisst den Stand, etwa beim Abmelden. Er traegt wie die Entwuerfe keine
 * Kontokennung: ohne das bekaeme das naechste Konto am selben Browser den
 * Rundgang nie angeboten, und jeder Testlauf "wie ein neuer Kunde" waere
 * verfaelscht. Issue #617, Punkt 5.
 */
export async function vergissTourstand(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SCHLUESSEL);
  } catch {
    /* Gesperrter Speicher: dann gibt es auch nichts zu vergessen. */
  }
}
