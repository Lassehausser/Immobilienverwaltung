/* Postleitzahl zu Ort.
 *
 * Warum eine Datei im Projekt und kein Dienst im Netz: der Ort soll sich beim
 * Tippen fuellen, ohne dass eine eingetippte Vermieteradresse den Rechner
 * verlaesst. Eine Abfrage bei einem Dritten waere der bequemere Weg und der
 * schlechtere.
 *
 * **Herkunft und Lizenz.** Die Daten stammen unmittelbar von **geonames.org**,
 * aus dem Postleitzahl-Auszug `DE.zip` (Datei `DE.txt`), Stand 2026-09-08. Sie
 * stehen unter **Creative Commons Attribution 4.0**. Die Namensnennung ist
 * Bedingung der Nutzung; das beiliegende readme nennt einen Verweis auf
 * www.geonames.org ausdruecklich als ausreichend. Sie steht deshalb hier und im
 * Kopf von `plz-orte.json`, nicht nur in einem Commit.
 *
 * **Was drinsteht und was nicht.** 9003 von 10813 Postleitzahlen. Es fehlen
 * zwei Sorten, und beide mit Absicht:
 *
 *   - Grossempfaenger-Postleitzahlen, deren "Ort" in den Rohdaten ein
 *     Firmenname ist. Eine Wohnadresse traegt keine davon.
 *   - Postleitzahlen, die sich mehrere verschiedene Orte teilen, etwa 04910
 *     fuer Elsterwerda und Haida. Dort waere jede Vorbelegung geraten.
 *
 * Ein leeres Ergebnis heisst also nicht "Postleitzahl unbekannt", sondern
 * "hier laesst sich der Ort nicht eindeutig sagen". Der Nutzer tippt ihn dann
 * selbst; falsch ausfuellen waere schlechter als gar nicht.
 */

type Datei = { orte: Record<string, string> };

/* Erst beim ersten Bedarf geladen: die Datei ist rund 240 KB und hat auf einer
   Seite, auf der niemand eine Postleitzahl tippt, nichts verloren. */
let geladen: Promise<Record<string, string>> | null = null;

function karte(): Promise<Record<string, string>> {
  geladen ??= import("./plz-orte.json").then((m) => (m.default as Datei).orte);
  return geladen;
}

/** Der Ort zu einer Postleitzahl, oder null, wenn er nicht eindeutig ist. */
export async function ortZuPostleitzahl(plz: string): Promise<string | null> {
  const sauber = plz.trim();
  if (!/^\d{5}$/.test(sauber)) return null;
  return (await karte())[sauber] ?? null;
}

/* Die Gegenrichtung: je Ort seine Postleitzahlen. Aus derselben Tabelle beim
   ersten Bedarf gebaut, nicht als zweite Datei gefuehrt - zwei Dateien
   liefen beim naechsten Stand von geonames auseinander.

   Verglichen wird ohne Gross- und Kleinschreibung und mit einfachen
   Leerzeichen: "stuttgart" und "Stuttgart" sind derselbe Ort. */
let gegenrichtung: Promise<Map<string, string[]>> | null = null;

function schluessel(ort: string): string {
  return ort.trim().toLowerCase().replace(/\s+/g, " ");
}

function gegenkarte(): Promise<Map<string, string[]>> {
  gegenrichtung ??= karte().then((orte) => {
    const m = new Map<string, string[]>();
    for (const [plz, ort] of Object.entries(orte)) {
      const s = schluessel(ort);
      m.set(s, [...(m.get(s) ?? []), plz]);
    }
    return m;
  });
  return gegenrichtung;
}

/** Die Postleitzahl zu einem Ort, oder null, wenn der Ort mehrere hat oder
    nicht in der Tabelle steht.

    5843 der 6530 Orte in der Tabelle haben genau eine Postleitzahl - die
    meisten Gemeinden. Eine Grossstadt hat viele (Stuttgart 35), und die
    Tabelle kennt keine Stadtteile: "Stuttgart Heumaden" steht nicht darin,
    und "Stuttgart" allein laesst sich nicht auf eine Zahl bringen. Dann tippt
    der Nutzer die Postleitzahl selbst, wie bisher. Wunsch des Projektinhabers
    vom 2026-09-20. */
export async function postleitzahlZuOrt(ort: string): Promise<string | null> {
  const s = schluessel(ort);
  if (s === "") return null;
  const plz = (await gegenkarte()).get(s);
  return plz && plz.length === 1 ? plz[0] : null;
}
