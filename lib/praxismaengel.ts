// Was an der bestaetigten Umlagepraxis fehlt. Rein, ohne Server und ohne
// Datenbank.
//
// Warum eine eigene Datei. Bis zum 2026-10-05 stand diese Pruefung in
// lib/server/eigene-abrechnung.ts, und app/anbindung/mock.ts hatte eine
// zweite, von Hand nachgeschriebene. Als der Server die Einheit an jeder
// Direktzuordnung verlangte (ADR 0280, Punkt 6; Migration 0088), zog der
// Nachbau nicht mit: die Oberflaeche lief im Mock durch und scheiterte am
// Server an jeder Direktzuordnung (Testlauf 2026-10-05, Notiz 7 an #657).
// Hier steht die Regel einmal, und beide rufen sie.
//
// Darf deshalb nur importieren, was auch im Browser laeuft: lib/katalog.ts,
// und Typen. Nichts aus lib/server/, lib/beleg/ oder lib/abrechnung/
// (ADR 0045, geprueft von scripts/pruefe-harte-regeln.mjs).

import { kostenart, SCHLUESSEL_TEXT } from './katalog.ts';
import type { Herkunft } from './umlagepraxis.ts';
import { UMLAGESCHLUESSEL, type PraxisUebernahmeeingabe } from './vertrag.ts';

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Ein Grundanteil in Hundertstel Prozent: leer, oder 0 bis 10000. Dieselbe
 * Spanne wie `up_grundanteil_in_spanne` und `eap_grundanteil_in_spanne`; hier,
 * damit die Absage einen Satz nennt statt eines Serverfehlers (#630).
 */
export function grundanteilInSpanne(wert: number | null | undefined): boolean {
  return wert == null || (Number.isFinite(wert) && wert >= 0 && wert <= 10000);
}

const HERKUENFTE: Herkunft[] = ['eigene_abrechnung', 'vorjahr', 'katalog', 'vermieter'];

/** Die Kostenart beim Namen, den der Vermieter sieht. Der Code nur, wenn der
 *  Katalog ihn nicht kennt — dann ist er ohnehin falsch, und
 *  `uebernimmPraxis` sagt das noch einmal. */
function kostenartName(code: string): string {
  return kostenart(code)?.bezeichnung ?? `"${code}"`;
}

/** Hundertstel Prozent als Text, ohne zu teilen: 3000 -> "30", 3050 -> "30,5". */
function prozentText(hundertstel: number): string {
  const ziffern = String(Math.abs(hundertstel)).padStart(3, '0');
  const nachkomma = ziffern.slice(-2).replace(/0+$/, '');
  return `${hundertstel < 0 ? '-' : ''}${ziffern.slice(0, -2)}${nachkomma ? `,${nachkomma}` : ''}`;
}

/**
 * Eine Verteilung, so wie sie im Satz steht: "nach Wohnfläche", "zu gleichen
 * Teilen je …". Die Worte sind die aus `SCHLUESSEL_TEXT`, also die der
 * Auswahl am Bildschirm. Wo der Text kein Satzteil ist ("Kommt fertig
 * verteilt vom Messdienst"), steht er in Anfuehrungszeichen.
 */
function verteilungImSatz(schluessel: string, grundanteil: number | null, mitGrundanteil: boolean): string {
  const text = (SCHLUESSEL_TEXT as Record<string, string | undefined>)[schluessel];
  const kern = text === undefined ? `"${schluessel}"`
    : /^(Nach|Zu) /.test(text) ? text.charAt(0).toLowerCase() + text.slice(1)
      : `als „${text}“`;
  if (!mitGrundanteil) return kern;
  return grundanteil == null ? `${kern} ohne Grundanteil` : `${kern} mit ${prozentText(grundanteil)} % Grundanteil`;
}

/**
 * Was an der bestaetigten Praxis fehlt. Rein, alle Maengel auf einmal.
 *
 * **Die Saetze nennen keine Zeilennummer.** Seit ADR 0215 schickt die
 * Oberflaeche je Kostenart einer Sammelzeile eine eigene Zeile, und
 * weggelassene fehlen ganz. Die dritte geschickte Zeile ist deshalb nicht die
 * dritte am Bildschirm, und eine Nummer zeigte auf eine Zeile, die es so nicht
 * gibt. Genannt wird stattdessen die Kostenart mit ihrer Bezeichnung. → #454
 */
export function praxismaengel(eingang: PraxisUebernahmeeingabe): string[] {
  const gefunden: string[] = [];

  if (!Number.isSafeInteger(eingang.jahr) || eingang.jahr < 1900 || eingang.jahr > 2200) {
    gefunden.push('Das Jahr fehlt oder ist keines.');
  }
  const zeilen = eingang.zeilen ?? [];
  if (!Array.isArray(zeilen)) {
    gefunden.push('Die Zeilen haben nicht die erwartete Form, eine Liste.');
    return gefunden;
  }
  if (zeilen.length === 0) gefunden.push('Es ist keine einzige Kostenart bestätigt.');
  const gesehen = eingang.gesehene_blaetter;
  if (gesehen !== undefined && (!Array.isArray(gesehen) || gesehen.some((k) => typeof k !== 'string'))) {
    gefunden.push('Die gesehenen Abrechnungen haben nicht die erwartete Form, eine Liste von Kennungen.');
  }

  // Je Kostenart die Verteilungen, in der Reihenfolge ihres Auftretens, und
  // wie oft sie kam. Seit ADR 0215 kann dieselbe Kostenart aus zwei Zeilen
  // der alten Abrechnung stammen, etwa aus "Frisch- und Abwasser" und aus
  // "Wasser". Mit demselben Schluessel ist nichts zu entscheiden, und die
  // Uebernahme nimmt sie einmal. Mit einem anderen waere offen, welcher gilt.
  const verteilungen = new Map<string, { anzahl: number; je: Map<string, { schluessel: string; grundanteil: number | null }> }>();
  let ohneKostenart = 0;

  for (const z of zeilen) {
    const wer = z.kostenart_code ? kostenartName(z.kostenart_code) : 'Eine Zeile ohne Kostenart';
    if (!z.kostenart_code) ohneKostenart += 1;
    else {
      const grundanteil = z.grundanteil_hundertstel ?? null;
      const art = verteilungen.get(z.kostenart_code) ?? { anzahl: 0, je: new Map() };
      art.anzahl += 1;
      art.je.set(`${z.schluessel}|${grundanteil ?? ''}`, { schluessel: z.schluessel, grundanteil });
      verteilungen.set(z.kostenart_code, art);
    }

    // Ein unbekannter Schluessel oder eine unbekannte Herkunft kommt nicht
    // aus der Auswahl am Bildschirm, sondern aus einem Programmfehler. Der
    // Rohwert darf deshalb stehen, er hilft beim Suchen.
    if (!UMLAGESCHLUESSEL.includes(z.schluessel)) {
      gefunden.push(`${wer}: "${z.schluessel}" ist kein bekannter Verteilerschlüssel.`);
    }
    if (!HERKUENFTE.includes(z.herkunft)) {
      gefunden.push(`${wer}: "${z.herkunft}" ist keine bekannte Herkunft.`);
    }
    if (!grundanteilInSpanne(z.grundanteil_hundertstel)) {
      gefunden.push(`${wer}: der Grundanteil liegt zwischen 0 und 100 Prozent.`);
    }
    // ADR 0097: auch "unveraendert uebernommen" ist eine Begruendung, leer ist
    // keine. Die Datenbank haelt dieselbe Regel; hier steht sie, damit die
    // Absage einen Satz nennt statt einer Bedingungsverletzung.
    if (!z.begruendung || z.begruendung.trim() === '') {
      gefunden.push(`${wer}: eine Begründung fehlt. Auch "unverändert übernommen" ist eine.`);
    }
    // Eine Direktzuordnung braucht ihre Wohnung, jeder andere Schluessel hat
    // keine (ADR 0280, Punkt 6; Migration 0088).
    const wohnung = z.einheit_id ?? null;
    if (z.schluessel === 'direktzuordnung' && (typeof wohnung !== 'string' || !KENNUNG.test(wohnung))) {
      gefunden.push(`${wer}: bei einer Direktzuordnung fehlt die Einheit.`);
    }
    if (z.schluessel !== 'direktzuordnung' && wohnung !== null) {
      gefunden.push(`${wer}: eine Einheit gehört nur zu einer Direktzuordnung.`);
    }
  }

  if (ohneKostenart === 1) gefunden.push('Bei einer Zeile fehlt die Kostenart.');
  else if (ohneKostenart > 1) gefunden.push(`Bei ${ohneKostenart} Zeilen fehlt die Kostenart.`);

  // Statt einer Zeilennummer beide Verteilungen: daran erkennt der Vermieter
  // die Zeilen am Bildschirm. Der Grundanteil steht nur dabei, wenn er sich
  // unterscheidet — sonst waere er Rauschen.
  for (const [code, art] of verteilungen) {
    if (art.je.size < 2) continue;
    const je = [...art.je.values()];
    const mitGrundanteil = new Set(je.map((v) => v.grundanteil)).size > 1;
    const wie = je.map((v) => `einmal ${verteilungImSatz(v.schluessel, v.grundanteil, mitGrundanteil)}`).join(', ');
    gefunden.push(
      // „Die Kostenart …“ davor, seit #1052 auch Namen in der Mehrzahl dastehen
      // („Heizkosten“): „Heizkosten steht zweimal“ waere falsch.
      `Die Kostenart „${kostenartName(code)}“ steht ${art.anzahl === 2 ? 'zweimal' : 'mehrmals'}, ${wie}. `
      + 'Eine Kostenart wird nach einem Schlüssel verteilt, gleichen Sie die Zeilen an.',
    );
  }

  // Dieselbe Kostenart aus zwei Zeilen ergaebe sonst denselben Satz zweimal.
  return [...new Set(gefunden)];
}
