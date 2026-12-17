/* Rueckziel nach einem Umweg (ADR 0373, Punkte 2 und 4; Issue #1041).

   Ein Verweis, der einen Ablauf verlaesst, haengt an seine Adresse an, wo der
   Vermieter war: `?rueckziel=/abrechnungen/<id>/pruefen`. Die Zielseite liest
   es und bietet einen Knopf dorthin zurueck (components/rueckknopf.tsx, im
   Rahmen der Anwendung, also auf jeder Zielseite zugleich).

   Ein Rueckziel ist nur ein Pfad im Produkt, nie eine freie Adresse: es muss
   mit „/“ und einem bekannten Bereich beginnen; „//“ und „\“ werden
   verworfen. Ein Doppelpunkt bleibt erlaubt, die Kennung einer Abrechnung
   traegt einen („o1:2025“). Sonst liesse sich ueber einen praeparierten Verweis auf eine
   fremde Seite weiterleiten.

   `?zurueck=abschluss` (ADR 0174) geht darin auf: es ist dasselbe wie
   `?rueckziel=/einrichtung/abschluss`. */

const BEREICHE = ["abrechnungen", "belege", "dokumente", "einrichtung", "einstellungen", "finanzen", "objekte", "start"] as const;

/* Was in einem Rueckziel nie vorkommt: Punkt-Abschnitte („.“ und „..“, auch
   als %2e), ein doppelter Schraegstrich irgendwo im Pfad, Steuerzeichen.
   Bis zum 2026-10-22 galt nur „//“ am Anfang, und „/start/../..//boese.example“
   ging als Rueckziel durch. Der Browser loest die Punkte auf; als Verweis
   bleibt er auf diesem Host, aber der Pfad heisst danach „//boese.example“,
   und wer ihn weiterreicht, etwa an `router.push` oder `location`, reicht eine
   fremde Herkunft weiter. Befund 10 der zweiten Sicherheitspruefung. Geprueft wird der Pfad vor „?“ und „#“, einmal so,
   wie er steht, und einmal dekodiert. */
function hatUnsicherenAbschnitt(pfad: string): boolean {
  const teil = pfad.split(/[?#]/)[0];
  let dekodiert: string;
  try {
    dekodiert = decodeURIComponent(teil);
  } catch {
    return true;
  }
  return [teil, dekodiert].some((p) =>
    p.includes("//") || p.includes("\\") || /[\u0000-\u001f\u007f]/.test(p)
    || p.split("/").some((abschnitt) => abschnitt === "." || abschnitt === ".."));
}

/** Ob ein Pfad als Rueckziel taugt. Rein, fuer den Test. */
export function gueltigesRueckziel(pfad: string | null | undefined): string | null {
  if (!pfad || !pfad.startsWith("/") || pfad.startsWith("//") || pfad.includes("\\")) return null;
  if (hatUnsicherenAbschnitt(pfad)) return null;
  const bereich = pfad.slice(1).split(/[/?#]/)[0];
  return (BEREICHE as readonly string[]).includes(bereich) ? pfad : null;
}

/** Das Rueckziel aus der Adresse der Zielseite, oder null. */
export function rueckzielAus(suche: URLSearchParams | null): string | null {
  if (!suche) return null;
  if (suche.get("zurueck") === "abschluss") return "/einrichtung/abschluss";
  return gueltigesRueckziel(suche.get("rueckziel"));
}

/** Der Verweis mit angehaengtem Rueckziel. Ein ungueltiges Rueckziel aendert nichts. */
export function mitRueckziel(href: string, rueckziel: string): string {
  const ziel = gueltigesRueckziel(rueckziel);
  if (!ziel) return href;
  const [ohneAnker, anker] = href.split("#", 2);
  const trenner = ohneAnker.includes("?") ? "&" : "?";
  return `${ohneAnker}${trenner}rueckziel=${encodeURIComponent(ziel)}${anker !== undefined ? `#${anker}` : ""}`;
}

/** Wie der Knopf heisst: nach dem Bereich, in den er zurueckfuehrt. PLATZHALTER. */
export function rueckzielText(pfad: string): string {
  const bereich = pfad.slice(1).split(/[/?#]/)[0];
  /* Die Sammelpruefung ist keine einzelne Rechnung (ADR 0504, Punkt 4). */
  if (pfad.split(/[?#]/)[0] === "/belege/pruefen") return "Zurück zu Rechnungen prüfen";
  switch (bereich) {
    case "abrechnungen": return "Zurück zur Abrechnung";
    case "einrichtung": return "Zurück zur Einrichtung";
    case "start": return "Zurück zur Übersicht";
    case "belege": return "Zurück zur Rechnung";
    case "dokumente": return "Zurück zum Dokument";
    case "objekte": return "Zurück zum Objekt";
    case "finanzen": return "Zurück zu den Finanzen";
    case "einstellungen": return "Zurück zu den Einstellungen";
    default: return "Zurück";
  }
}
