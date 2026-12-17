// Die Saetze zu den Rechenproben ueber die Blaetter eines Hauses.
//
// Der Kern (lib/beleg/praxis.ts) meldet Arithmetik, keinen Satz: was er
// findet, ist ein Befund mit Art und Zahlen. Was der Vermieter liest, steht
// hier und gehoert der Oberflaeche - dasselbe Muster wie hindernisse.ts
// (ADR 0049).
//
// Vollstaendigkeit prueft der Typ: `Texte` ist ueber `Probe['art']` gebildet,
// eine Art ohne Satz ist ein Uebersetzerfehler.
//
// **Und seit dem 2026-09-20 stimmt das auch.** Bis dahin war `Probe` ein
// Spiegel in app/anbindung/typen.ts, weil lib/beleg/ fuer die Oberflaeche tabu
// ist -- eine neue Art im Kern fiel dieser Datei deshalb NICHT auf, obwohl der
// Kommentar in lib/beleg/praxis.ts genau das versprach. Der Typ kommt jetzt
// ueber lib/vertrag.ts aus dem Kern. → Issue #112, ADR 0146
//
// Ton: eine Probe, die nicht aufgeht, ist ein Hinweis zum Nachsehen, kein
// Vorwurf. `summe_unter_gesamt` ist ausdruecklich kein Fehler - der Rest ist
// der Anteil, den der Vermieter selbst traegt (Leerstand, ADR 0026).
//
// Blaetter werden nie mit ihrer Kennung genannt: der Aufrufer gibt eine
// Funktion mit, die aus der Kennung den Dateinamen macht.

import type { Probe } from "@/app/anbindung";
import { betragEur, flaeche } from "@/app/anbindung/format";

type Texte = {
  [K in Probe["art"]]: (p: Extract<Probe, { art: K }>, blatt: (id: string) => string) => string;
};

const liste = (werte: string[]) => werte.join(", ");

const TEXTE: Texte = {
  blatt_fehlt: (p) =>
    `Das Objekt hat ${p.einheiten} Einheiten, übernommen sind ${p.blaetter} ${p.blaetter === 1 ? "Abrechnung" : "Abrechnungen"}. Je Einheit gehört eine dazu. Vollständig wird die Praxis erst mit allen.`,
  summe_ueberschreitet: (p) =>
    `${p.kostenart}: die Anteile der Einheiten ergeben zusammen ${betragEur(p.summeCent)}, die Abrechnung nennt aber nur ${betragEur(p.gesamtCent)} Gesamtkosten. Verteilt werden kann nur, was da ist. Bitte sehen Sie in der Abrechnung nach.`,
  summe_unter_gesamt: (p) =>
    `${p.kostenart}: die Anteile der Einheiten bleiben ${betragEur(p.fehlbetragCent)} unter den ${betragEur(p.gesamtCent)} Gesamtkosten. Das ist kein Fehler. Der Rest ist Ihr eigener Anteil, etwa für Leerstand oder einen Wechsel im Jahr.`,
  gesamt_uneinheitlich: (p) =>
    `${p.kostenart}: die Abrechnungen nennen verschiedene Gesamtkosten (${liste(p.werteCent.map(betragEur))}). Dieselbe Kostenart sollte in jeder Abrechnung dieselbe Summe tragen.`,
  flaeche_ueberschreitet: (p) =>
    `Die Wohnflächen der Abrechnungen ergeben zusammen ${flaeche(p.summeHundertstel / 100)}, die genannte Gesamtfläche ist ${flaeche(p.gesamtHundertstel / 100)}. Bitte prüfen, welche Zahl stimmt.`,
  saldo_stimmt_nicht: (p, blatt) =>
    `${blatt(p.blatt)}: aus Anteil und Vorauszahlung ergibt sich ${betragEur(p.erwartetCent)}, die Abrechnung nennt ${betragEur(p.genanntCent)}.`,
  zeitraum_uneinheitlich: (p) =>
    `Die Abrechnungen nennen verschiedene Abrechnungszeiträume (${liste(p.zeitraeume)}). Zu einer Praxis gehören Abrechnungen desselben Zeitraums.`,
  schluessel_uneinheitlich: (p) =>
    `${p.kostenart}: die Abrechnungen verteilen nach verschiedenen Schlüsseln (${liste(p.werte)}). Welcher gilt, entscheiden Sie unten.`,
  kostenart_doppelt: (p, blatt) =>
    `${blatt(p.blatt)}: die Kostenart „${p.code}“ steht zweimal in der Abrechnung (${liste(p.texte)}).`,
  sammelposition_und_einzelposten: (p, blatt) =>
    `${blatt(p.blatt)}: neben „${p.sammelText}“ steht auch ${liste(p.einzelTexte.map((t) => `„${t}“`))}. Steckt dieser Betrag in der Summe schon drin, legen Sie ihn zweimal um. Sind es getrennte Beträge, ist alles richtig.`,
  kostenart_fehlt_auf_blatt: (p, blatt) =>
    `${p.kostenart} steht in den anderen Abrechnungen, aber nicht in ${blatt(p.blatt)}.`,
};

/** Der Satz zu einer Probe. `blatt` macht aus der Belegkennung den Dateinamen. */
export function probenText(p: Probe, blatt: (id: string) => string): string {
  // Dieselbe Umleitung wie in hindernisse.ts: TypeScript stellt den Bezug
  // zwischen `p.art` und dem passenden Eintrag bei unbekanntem `art` nicht
  // her. Die Vollstaendigkeit ist oben geprueft.
  const text = TEXTE[p.art] as (x: Probe, blatt: (id: string) => string) => string;
  return text(p, blatt);
}

/** Ob eine Probe eine Auskunft ist (neutral) oder zum Nachsehen mahnt. */
export function probeIstAuskunft(p: Probe): boolean {
  return p.art === "summe_unter_gesamt";
}
