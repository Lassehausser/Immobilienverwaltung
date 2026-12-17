/* Halb ausgefuellte Formulare der Einrichtung, im Browser gemerkt.
 *
 * Liegt unter app/ und nicht unter components/, weil der Ort den Besitz
 * entscheidet: das hier ist Mechanik der Oberflaeche, wie app/tour.ts und
 * app/sitzung.ts. Siehe ADR 0048.
 *
 * **Wogegen das hilft.** Jeder "Zurueck" in der Einrichtung ist ein Verweis,
 * kein Knopf mit Handler - und die erledigten Schritte in der Fortschrittsleiste
 * sind es auch. Wer auf einer Seite tippt und zurueckgeht, verliert alles seit
 * dem Betreten. Beim Durchgang mit einer Vermieterin am 2026-09-13 ist genau
 * das viermal passiert.
 *
 * **Warum ein Spiegel und keine Handler an den Knoepfen.** Ein Handler muesste
 * an jeden Zurueck-Knopf und an jeden Verweis der Leiste, und er bekaeme den
 * Browser-Zurueck, das Neuladen und den geschlossenen Reiter trotzdem nicht
 * mit. Ein Effekt, der den Formularzustand spiegelt, deckt alle diese Faelle
 * mit einem Mechanismus ab und laesst components/knopf.tsx und
 * components/fortschritt.tsx unberuehrt.
 *
 * **Warum der Browserspeicher und nicht der Server.** Ein Entwurf ist per
 * Konstruktion unvollstaendig, und der Server nimmt Unvollstaendiges nicht an:
 * `maengel()` in lib/server/stammdaten.ts verlangt Bezeichnung, Flaechen und
 * Namen, bevor irgendetwas gespeichert wird. Dort etwas abzulegen hiesse, diese
 * Pruefung aufzuweichen - fuer Daten, die Minuten leben. Der Preis wird hier
 * genannt und nicht verschwiegen: wer den Browser wechselt oder den Speicher
 * leert, faengt auf der Seite neu an.
 *
 * **Warum die Funktionen trotzdem Versprechen zurueckgeben**, obwohl sie heute
 * ohne Warten auskommen: Damit ein spaeterer Umzug auf den Server diese Datei
 * aendert und sonst nichts. Die Aufrufer warten bereits. Dasselbe Muster wie
 * in app/tour.ts.
 *
 * **Kein Import.** Diese Datei kennt weder components/ noch app/anbindung/.
 * Die Nutzlast ist deshalb offen, und welche Form sie hat, weiss allein die
 * Seite, der sie gehoert. Ein Import aus components/ oeffnete eine Richtung,
 * die es heute nicht gibt.
 */

/* Die Fassung ist der ganze Vertrag ueber die Form der Nutzlast.
 *
 * Gelesen wird ein Entwurf nur bei genau passender Fassung; alles andere gilt
 * als "nie gespeichert". Damit braucht es keine Wandlung alter Staende und
 * keine Vorlage, die fehlende Felder auffuellt - beides waere eine zweite
 * Stelle, an der die Form der Formulare steht, und beim naechsten neuen Feld
 * vergisst sie jemand.
 *
 * **Regel: Wer ein Feld in einem Einrichtungsformular hinzufuegt, umdeutet
 * oder entfernt, zieht diese Zahl hoch.** Der Preis ist, dass offene Entwuerfe
 * dabei verfallen. Sie leben Stunden, nicht Wochen - siehe HALTBARKEIT_MS,
 * und seit dem 2026-09-23 ist das eine Regel und keine Behauptung mehr. Das
 * ist billiger als eine Wandlung, die stillschweigend falsch liegt.
 */
/* 2 seit dem 2026-09-23: die Rechtsform im Profil darf offen sein und ist
   nicht mehr auf "privatperson" vorbelegt (ADR 0182). Ein Entwurf aus der
   Fassung 1 traegt "privatperson", ohne dass jemand es gewaehlt haette - und
   genau diese stille Behauptung ist der Grund fuer die Aenderung. Er verfaellt
   deshalb, statt sie mitzubringen. */
const FASSUNG = 2;

/* "kaufbewertung" seit dem 2026-10-13: die neue Bewertung vor dem Kauf, sechs
   Schritte und rund fuenfzig Angaben (ADR 0349). Kein Einrichtungsschritt,
   aber derselbe Fall: wer die Seite verlaesst, verlor bis dahin alles. Ihre
   Nutzlast fuellt die Seite beim Lesen selbst mit der Vorbelegung auf. */
export type Entwurfsschritt = "profil" | "objekt" | "mietverhaeltnisse" | "kaufbewertung";

/* Vollstaendig aufgezaehlt, damit das Raeumen nichts vergisst. Ein Schritt,
   der hier fehlt, behaelt seinen Entwurf ueber das Ende der Einrichtung
   hinaus.

   Benutzt wird der Speicher heute nur vom Profil. "objekt" und
   "mietverhaeltnisse" stehen trotzdem schon hier: Beide Seiten werden ihn
   bekommen, und das Raeumen soll ihre Schluessel dann nicht uebersehen. Ein
   Schluessel, den niemand schreibt, kostet beim Raeumen einen Aufruf ins
   Leere - ein vergessener kostet den Nutzer sein Formular. */
export const ENTWURFSSCHRITTE: readonly Entwurfsschritt[] = [
  "profil",
  "objekt",
  "mietverhaeltnisse",
  "kaufbewertung",
];

const schluessel = (schritt: Entwurfsschritt) => `hausverwaltung.entwurf.${schritt}.v1`;

/**
 * Wie lange ein Entwurf gilt.
 *
 * **Zwei Stunden, und das ist die Regel, die oben seit jeher behauptet wird.**
 * Der Text bei FASSUNG sagt „Sie leben Minuten, nicht Wochen" — nur hielt das
 * bis zum 2026-09-23 nichts ein. Der Entwurf liegt im `localStorage`, und der
 * überlebt das Schließen des Browsers: ein halb getipptes Formular von
 * vorgestern kam wieder hoch, als wäre es von eben. Der Zeitstempel dafür
 * wurde die ganze Zeit geschrieben und nie gelesen.
 *
 * Warum zwei Stunden und nicht zwanzig Minuten: das Zugangstoken gilt eine
 * Stunde und erneuert sich (ADR 0067). Wer innerhalb einer Sitzung arbeitet,
 * bleibt darunter. Wer danach wiederkommt, hat die Seite verlassen — und für
 * ihn ist ein alter Entwurf verwirrender als ein leeres Feld, weil er nicht
 * weiß, woher die Werte kommen.
 *
 * Warum nicht `sessionStorage`: „Später weitermachen" ist ein eigener Weg in
 * diesem Ablauf, und der soll einen Tabwechsel überleben.
 * → ADR 0186
 */
export const HALTBARKEIT_MS = 2 * 60 * 60 * 1000;

/**
 * Ist dieser Entwurf noch frisch?
 *
 * Rein und ohne Browser, damit es prüfbar ist: hinein gehen der Zeitstempel
 * aus der Hülle und das Jetzt, heraus kommt ja oder nein. Ein fehlender oder
 * unlesbarer Zeitstempel gilt als **nicht** frisch — ein Eintrag, der sein
 * Alter nicht nennt, kann jedes haben.
 */
export function istFrisch(gespeichert: unknown, jetzt: number): boolean {
  if (typeof gespeichert !== "string") return false;
  const dann = Date.parse(gespeichert);
  if (Number.isNaN(dann)) return false;
  /* Ein Zeitstempel aus der Zukunft ist eine verstellte Uhr, kein frischer
     Entwurf. Er faellt wie ein zu alter. */
  if (dann > jetzt) return false;
  return jetzt - dann <= HALTBARKEIT_MS;
}

/* Ein Schluessel je Schritt, nicht ein Klumpen: ein unlesbarer Eintrag reisst
   die anderen nicht mit, und jede Seite schreibt nur, was ihr gehoert. */
type Huelle = {
  fassung: number;
  schritt: Entwurfsschritt;
  /* Seit dem 2026-09-23 ausgewertet: `istFrisch` laesst einen Entwurf nach
     HALTBARKEIT_MS verfallen. Davor stand er hier und wurde nie gelesen -
     die Regel "Entwuerfe leben Minuten, nicht Wochen" war ein Versprechen
     ohne Durchsetzung. → ADR 0186 */
  gespeichert: string;
  daten: unknown;
};

/**
 * `null` heisst "kein brauchbarer Entwurf" - auch dann, wenn etwas Unlesbares
 * oder etwas aus einer fremden Fassung dasteht. So nachsichtig wie
 * `ladeTourstand`: ein kaputter Eintrag darf die Einrichtung nicht aufhalten.
 *
 * Die Nutzlast wird nicht geprueft, sondern der Fassung geglaubt. Was das
 * bedeutet, steht oben bei FASSUNG.
 */
export async function ladeEntwurf<T>(schritt: Entwurfsschritt): Promise<T | null> {
  if (typeof window === "undefined") return null;
  try {
    const roh = window.localStorage.getItem(schluessel(schritt));
    if (!roh) return null;
    const h = JSON.parse(roh) as Partial<Huelle>;
    if (h.fassung !== FASSUNG) return null;
    if (h.schritt !== schritt) return null;
    if (h.daten === null || typeof h.daten !== "object") return null;
    /* Zu alt: weg damit, nicht nur ignorieren. Ein Eintrag, der bei jedem
       Aufruf verworfen wird, liegt sonst fuer immer im Speicher und taucht
       beim Nachsehen als "da ist ja doch etwas" wieder auf. */
    if (!istFrisch(h.gespeichert, Date.now())) {
      void loescheEntwurf(schritt);
      return null;
    }
    return h.daten as T;
  } catch {
    return null;
  }
}

export async function speichereEntwurf<T>(schritt: Entwurfsschritt, daten: T): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const h: Huelle = {
      fassung: FASSUNG,
      schritt,
      gespeichert: new Date().toISOString(),
      daten,
    };
    window.localStorage.setItem(schluessel(schritt), JSON.stringify(h));
  } catch {
    /* Gesperrter oder voller Speicher darf die Einrichtung nicht anhalten.
       Der Nutzer verliert dann beim Zurueckgehen seine Eingabe - also genau
       so viel wie vorher, und nicht mehr. */
  }
}

/**
 * Nach dem erfolgreichen Speichern eines Schritts aufzurufen.
 *
 * Ein Entwurf bedeutet "noch nicht gespeichert". Ihn nach dem Speichern stehen
 * zu lassen hiesse, beim naechsten Zurueckgehen den frischen Serverstand mit
 * einem ueberholten Formular zu ueberdecken.
 */
export async function loescheEntwurf(schritt: Entwurfsschritt): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(schluessel(schritt));
  } catch {
    /* Siehe oben. */
  }
}

/** Am Ende der Einrichtung und beim Abmelden. */
export async function loescheAlleEntwuerfe(): Promise<void> {
  for (const schritt of ENTWURFSSCHRITTE) await loescheEntwurf(schritt);
}
