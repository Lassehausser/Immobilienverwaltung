/* ===========================================================================
   Was der Abschluss verlangt, bevor er den Erfolg zeigt.

   Rein und ohne Zustand: hinein gehen die Objekte, heraus kommt eine Liste
   von Lücken mit dem Weg dorthin.

   **Warum diese drei und nicht mehr.** Bis zum 2026-09-23 waren es sechs:
   dazu die Heizungsart, die Wohnfläche und die Personenzahl. Alle drei sind
   seither aus der Einrichtung herausgenommen worden, jede mit eigenem Grund:

   - die **Wohnfläche** steht im verbreiteten Mietvertrags-Vordruck gar nicht
     (ADR 0183, Issue #337);
   - die **Heizungsart** kommt von der Heizkostenabrechnung, die der Vermieter
     ohnehin hochlädt (ADR 0184, Issue #353);
   - die **Personenzahl bei Einzug** sagt nichts darüber, wer heute dort wohnt
     — wer 2013 zu zweit eingezogen ist, kann heute allein dort leben
     (Durchsicht von #362).

   Diese Datei war die letzte Stelle, die noch alle sechs verlangte. Der
   Vermieter kam damit durch die Einrichtung und stand am Ende trotzdem vor
   der Lückenliste statt vor dem Haus — dieselbe Sackgasse wie am Vormittag,
   nur eine Ebene höher.

   Was bleibt, ist das, was **jede** Abrechnung braucht, gleich nach welchem
   Schlüssel verteilt wird: die Anschrift (sie steht im Kopf), der Name des
   Hauptmieters (ohne ihn kein Empfänger) und der Mietbeginn (ohne ihn kein
   Zeitanteil). Alles andere wird dort verlangt, wo es wirkt — die Linie von
   ADR 0090. → ADR 0188, fortgeschrieben aus ADR 0169

   **Seit dem 2026-09-24 kommt eine fünfte dazu:** die vermietete Einheit ohne
   Mietverhältnis. Sie ist keine fehlende Angabe an etwas Bestehendem, sondern
   ein fehlendes Ding — aber ohne sie bekommt die Einheit keine Abrechnung, und
   der Abschluss kann sie jetzt an Ort und Stelle anlegen lassen. → ADR 0207

   Die Liste ist damit ein **Ausschnitt** der offenen Punkte und keine zweite
   Wahrheit. Was hier fehlt, fehlt auch dort; was dort fehlt, hält hier nicht
   auf. → ADR 0169
   =========================================================================== */

import type { Objekt } from "@/app/anbindung";
import { einheitName } from "@/app/texte/einheitwahl";

/**
 * Wo genau die Lücke sitzt.
 *
 * Seit dem 2026-09-24 neben `href`: die Karten auf dem Abschluss ergänzen die
 * Angabe an Ort und Stelle, statt auf eine andere Seite zu schicken, und
 * brauchen dafür das Ding selbst und nicht den Weg dorthin. `mietverhaeltnisId`
 * ist die Kennung zum Zeitpunkt des Ladens — nach einem Speichern legt der
 * Server die Mietverhältnisse einer Einheit neu an, und die Kennung ist dann
 * eine andere. Wer speichert, lädt deshalb neu und rechnet die Liste frisch.
 */
export type Lueckenziel =
  | { art: "anschrift"; objektId: string }
  /* `personenzahl` kommt nicht vom Abschluss, sondern von der Startseite
     (Karte „Vorauszahlungen und Personenzahlen", 2026-09-30). */
  | { art: "name" | "beginn" | "vorauszahlung" | "personenzahl"; objektId: string; einheitId: string; mietverhaeltnisId: string }
  | { art: "mietverhaeltnis"; objektId: string; einheitId: string }
  /* Die drei folgenden kommen nicht vom Abschluss, sondern von den offenen
     Punkten der Objektseite (Wunsch des Projektinhabers, 2026-09-30): ein
     Klick auf den Punkt öffnet die eine Frage, nicht das ganze Formular.
     Keine davon ist Pflicht - siehe den Kopf dieser Datei. */
  | { art: "heizung"; objektId: string }
  | { art: "flaeche" | "einheitname"; objektId: string; einheitId: string };

export type Luecke = {
  /** Ein Satz in Nutzersprache, der Objekt und Einheit beim Namen nennt. */
  text: string;
  /** Der Weg dorthin. `feld` hängt als Suchteil an, das Ziel springt hin. */
  href: string;
  ziel: Lueckenziel;
};

const leer = (s: string | null | undefined) => s === null || s === undefined || s.trim() === "";

/** Der Name eines Objekts: die Anschrift, sonst die Bezeichnung. */
function objektName(o: Objekt): string {
  const anschrift = `${o.strasse} ${o.hausnummer}`.trim();
  return anschrift || o.bezeichnung.trim() || "Ihr Objekt";
}

/**
 * Was fehlt, damit die erste Abrechnung entstehen kann.
 *
 * Die Reihenfolge ist die des Bildschirms: erst das Objekt, dann seine
 * Einheiten, dann deren Mietverhältnisse. Wer die Liste von oben abarbeitet,
 * läuft den Weg, den die Einrichtung ohnehin nimmt.
 */
export function luecken(objekte: Objekt[]): Luecke[] {
  const raus: Luecke[] = [];

  for (const o of objekte) {
    const name = objektName(o);

    const fehlendeTeile = (
      [
        [o.strasse, "die Straße"],
        [o.hausnummer, "die Hausnummer"],
        [o.plz, "die Postleitzahl"],
        [o.ort, "der Ort"],
      ] as const
    ).filter(([wert]) => leer(wert)).map(([, wie]) => wie);

    if (fehlendeTeile.length > 0) {
      const aufzaehlung = fehlendeTeile.length === 1
        ? fehlendeTeile[0]
        : `${fehlendeTeile.slice(0, -1).join(", ")} und ${fehlendeTeile[fehlendeTeile.length - 1]}`;
      raus.push({
        text: `${name}: In der Anschrift fehlt ${aufzaehlung}.`,
        href: `/einrichtung/objekt?feld=strasse&zurueck=abschluss`,
        ziel: { art: "anschrift", objektId: o.id },
      });
    }

    o.einheiten.forEach((e, ei) => {
      const wie = einheitName(e.bezeichnung, ei + 1);

      /* Eine vermietete Einheit ohne Mietverhältnis, seit dem 2026-09-24.

         Bis dahin stand sie nur als Hinweis unter dem fertigen Abschluss: „Ohne
         Mietverhältnis bekommt diese Einheit keine Abrechnung." Richtig, aber
         ohne Weg — und der Abschluss zeigte daneben schon das Haus, als wäre
         nichts. Der Projektinhaber hat entschieden, dass sie als Lücke zählt
         und auf dem Abschluss selbst angelegt werden kann.

         Nur, wenn sie vermietet wird. Eine selbst genutzte oder leerstehende
         Einheit hat keinen Mieter, und ein verlangtes Mietverhältnis wäre dort
         eine erfundene Pflicht. */
      if (e.wird_vermietet && e.mietverhaeltnisse.length === 0) {
        raus.push({
          text: `${name}, ${wie}: Die Einheit ist vermietet, aber es gibt noch kein Mietverhältnis.`,
          href: `/einrichtung/mietverhaeltnisse?zurueck=abschluss`,
          ziel: { art: "mietverhaeltnis", objektId: o.id, einheitId: e.id },
        });
      }

      e.mietverhaeltnisse.forEach((m, mi) => {
        const wer = [m.hauptmieter?.vorname, m.hauptmieter?.nachname]
          .filter((t) => !leer(t)).join(" ").trim();
        const mvWie = wer || `Mietverhältnis ${mi + 1}`;
        const wo = `${name}, ${wie}, ${mvWie}`;

        if (leer(m.hauptmieter?.vorname) || leer(m.hauptmieter?.nachname)) {
          raus.push({
            text: `${name}, ${wie}: Der Name des Hauptmieters ist unvollständig.`,
            href: `/einrichtung/mietverhaeltnisse?feld=vorname&zurueck=abschluss`,
            ziel: { art: "name", objektId: o.id, einheitId: e.id, mietverhaeltnisId: m.id },
          });
        }

        if (leer(m.beginn)) {
          raus.push({
            text: `${wo}: Der Mietbeginn fehlt.`,
            href: `/einrichtung/mietverhaeltnisse?feld=beginn&zurueck=abschluss`,
            ziel: { art: "beginn", objektId: o.id, einheitId: e.id, mietverhaeltnisId: m.id },
          });
        }

        /* Die vierte, und die einzige, die der Abrechnungslauf selbst schon
           abfängt: ohne Vorauszahlung verweigert er den Start
           (`keine_vorauszahlung` in lib/server/abrechnung.ts), weil
           „unbekannt" nicht „null" ist — ohne Angabe wäre die Nachzahlung um
           den ganzen vorausgezahlten Betrag zu hoch.

           Geprüft wird, **ob eine Stufe dasteht**, und nicht wie hoch sie
           ist: `betriebskosten_cent` führt der Datenvertrag als `number` ohne
           null, eine Stufe mit `0` ist also eine Angabe und heißt „nichts
           vorausgezahlt". Genau so prüft es der Server. → ADR 0200

           Die Maske verlangt sie seit ADR 0320 nicht mehr, sie markiert sie
           nur (Issue #917). Dieser Eintrag ist ein Hinweis, keine Sperre: der
           Abschluss schliesst auch mit offenen Punkten ab (ADR 0273). */
        if (m.vorauszahlungen.length === 0) {
          raus.push({
            text: `${wo}: Die Vorauszahlung der Betriebskosten fehlt.`,
            href: `/einrichtung/mietverhaeltnisse?feld=vorauszahlung&zurueck=abschluss`,
            ziel: { art: "vorauszahlung", objektId: o.id, einheitId: e.id, mietverhaeltnisId: m.id },
          });
        }

      });
    });
  }

  return raus;
}
