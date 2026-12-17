"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Iconknopf, Knopf, Textknopf, Textverweis } from "./knopf";
import { Hinweis } from "./schale";
import { hochgeladenerName } from "./dokumentname";
import { anzahl } from "@/app/anbindung/format";
import { artVon, dieselbeDateiSatz, verweisAufAnderes } from "./dieselbe-datei";
import { IconWolke, IconDatei, IconKreuz, IconDreieck, IconKamera } from "./icons";
import { entferntMelden, useLesevorgang } from "./lesevorgang";
import { meldeEntfernt, useNachZurueckholen } from "./entfernt-hinweise";
import { haeuserVollstaendig, mietverhaeltnisseVollstaendig } from "./objektformular";
import { blaetterImBestand, mietverhaeltnisseKlar } from "./leseguete";
import { missAufnahme, type Bildhinweis } from "./bildguete-messen";
import {
  api,
  ApiFehler,
  ACCEPT_ATTRIBUT,
  DOKUMENTART_TEXT,
  amServer,
  geltendeArt,
  type Beleg,
  type BelegAngenommen,
  type Uploadart,
  type Uploadstand,
  type Objekt,
  type Feldabgleich,
} from "@/app/anbindung";

/* Eine eben hochgeladene Datei lag schon vor (ADR 0425): die Kopie ist
   wieder entfernt, und `onHochgeladen` meldet statt ihrer das vorhandene
   Exemplar. `vorhanden` ist seine Zeile aus der Liste, null, wenn sie nicht
   zu laden war. */
export type SchonDa = { vorhanden: Beleg | null };

/* **Jeder Weg, der hochlaedt, geht hierueber** (ADR 0425; Nico,
   2026-10-28: „Das soll überall sein, dass die einfach rausfliegen, wenn sie
   doppelt sind“). Meldet der Server `dieselbe_datei` mit Grund
   `hochgeladen`, wird die eben angelegte Kopie entfernt, und zurueck kommt
   das vorhandene Exemplar mit `schonDa`. Grund `uebernommen` (ein anderes
   Objekt, ADR 0130, „Viertens“) bleibt: die Kopie steht mit Hinweis.
   Scheitert das Entfernen, bleibt es ebenso beim bisherigen Weg.
   `tests`: components/__tests__/kopie-ueberall.test.ts haelt fest, dass jeder
   Aufruf von `belegHochladen` in der Oberflaeche hierdurch geht. */
export async function ohneKopie(angenommen: BelegAngenommen): Promise<{ angenommen: BelegAngenommen; schonDa?: SchonDa }> {
  const gleich = angenommen.dieselbe_datei;
  if (gleich?.grund !== "hochgeladen" || gleich.beleg_id === angenommen.beleg_id) return { angenommen };
  const weg = await api().belegEntfernen(angenommen.beleg_id).then(() => true, () => false);
  if (!weg) return { angenommen };
  const vorhanden = (await api().belegeAuflisten().catch(() => [] as Beleg[])).find((b) => b.id === gleich.beleg_id) ?? null;
  return { angenommen: { ...angenommen, beleg_id: gleich.beleg_id, dieselbe_datei: null }, schonDa: { vorhanden } };
}

/* Ist das vorhandene Exemplar schon erledigt, geht es nicht noch einmal in
   die Pruefung (ADR 0425, Zweitens). */
export function schonErledigt(b: Pick<Beleg, "vom_nutzer_geprueft" | "automatisch_uebernommen_am"> | null): boolean {
  return !!b && (b.vom_nutzer_geprueft || !!b.automatisch_uebernommen_am);
}

/* Der Satz an der Zeile, hoechstens zwei Saetze (ADR 0334). Exportiert fuer
   den Test. */
export function schonDaSatz(vorhanden: Beleg | null): string {
  return schonErledigt(vorhanden)
    ? "Diese Datei lag schon vor und ist geprüft. Die Kopie ist wieder entfernt."
    : "Diese Datei lag schon vor. Die Kopie ist wieder entfernt, weiter geht es mit dem vorhandenen Dokument.";
}

/* Was aus einem Stapel geworden ist, ueber der Liste beim Anlegen aus
   Unterlagen (ADR 0425, Drittens): „16 Dateien: 11 neu, 3 schon da und
   noch zu prüfen, 2 schon übernommen.“ Fehlt eine Gruppe, fehlt ihr Teil.
   Null, solange nichts schon da war; dann sagt die Liste alles. */
export function stapelSatz(stapel: Record<string, "neu" | "schon_da" | "uebernommen">): string | null {
  const werte = Object.values(stapel);
  const zahl = (w: string) => werte.filter((x) => x === w).length;
  const neu = zahl("neu");
  const da = zahl("schon_da");
  const fertig = zahl("uebernommen");
  if (da + fertig === 0) return null;
  const teile = [
    neu > 0 ? `${anzahl(neu)} neu` : null,
    da > 0 ? `${anzahl(da)} schon da und noch zu prüfen` : null,
    fertig > 0 ? `${anzahl(fertig)} schon übernommen` : null,
  ].filter(Boolean);
  return `${werte.length === 1 ? "1 Datei" : `${anzahl(werte.length)} Dateien`}: ${teile.join(", ")}.`;
}

/* ===========================================================================
   Bausteine des gefuehrten Uploads.

   Der Upload ist seit dem 2026-09-07 kein einzelner Schritt mehr, sondern ein
   Ablauf innerhalb des Hauptschritts "Objekt" (Entscheidung des
   Projektinhabers, ADR 0139). Seit ADR 0198 sind es fuenf Stufen:
   Mietvertraege, Pruefen, Abrechnung, Uebernehmen, Umlage - dazu die
   Objektmaske, wenn aus den Vertraegen kein vollstaendiges Haus entstanden
   ist. Zwei davon laden Dateien hoch und benutzen dieselbe Ablageflaeche; sie
   steht deshalb hier und nicht auf einer Seite.

   Was NICHT mehr an der Flaeche steht: die Groessengrenze und die Saetze zur
   Verschluesselung. Beide waren technische Selbstauskunft. Ein Hinweis, dass
   die Uebertragung verschluesselt ist, bringt den Gedanken erst auf, dass sie
   es nicht sein koennte. Wer die Grenze reisst, erfaehrt es beim Hochladen.
   =========================================================================== */

/* Null ist keine Null.

   `groesse_bytes` ist null, wenn die Groesse nie festgehalten wurde - das
   trifft jeden Beleg, der vor Migration 0041 abgelegt wurde. Bis zum
   2026-09-19 stand an beiden Aufrufstellen `?? 0`, und aus "nicht gemessen"
   wurde "0 B". Das ist keine Ungenauigkeit, sondern eine Behauptung ueber eine
   Datei, die die Ablage in dieser Groesse gar nicht angenommen haette - die
   Migration sagt denselben Satz in ihrem Kommentar.

   Deshalb nimmt die Funktion das null selbst entgegen und gibt nichts zurueck,
   statt es den Aufrufern zu ueberlassen: eine Stelle, an der die Entscheidung
   faellt, und keine Moeglichkeit, sie beim naechsten Aufruf zu vergessen. */
export function groesseLesbar(bytes: number | null): string {
  if (bytes === null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

/* --- Wohin eine Datei gehoert ----------------------------------------------

   Bis zum 2026-09-24 stand hier die Liste der acht Teilschritte und die Zeile,
   die sie unter der Ueberschrift aufzaehlte. Beide sind weg: die Zeile war
   eine zweite Fortschrittsanzeige neben der ersten, und drei der acht
   Schritte verlangten nichts, was die Einrichtung nicht schon hatte.
   → ADR 0198

   Geblieben ist der Teil, den `Umgelegt` braucht: wo eine Datei hingehoert,
   die woanders abgelegt wurde. Vier Arten, vier Ziele - und eines davon ist
   seit ADR 0198 kein Schritt mehr, sondern die Belegseite nach der
   Einrichtung. Deshalb `pfad: null` statt eines erfundenen Verweises: der
   Vermieter steht mitten im Ablauf, und ein Verweis hinaus waere ein Ausgang
   an der falschen Stelle. Der Satz nennt den Ort trotzdem, denn still darf
   die Umordnung nach ADR 0074 nicht sein. */
type Ziel = { text: string; pfad: string | null };

const ZIEL_JE_ART: Record<Uploadart, Ziel> = {
  mietvertrag: { text: "Mietverträge", pfad: "/einrichtung/upload/mietvertraege" },
  betriebskostenabrechnung: { text: "Abrechnung", pfad: "/einrichtung/upload/abrechnung" },
  /* Die Stammdaten liegen unter den Objekten. */
  stammdaten: { text: "Objekte", pfad: "/einrichtung/upload/objekte" },
  rechnung: { text: "Belege", pfad: null },
};

/* In welchem Schritt eine Datei liegt - nicht, wo sie abgelegt wurde.

   Der Vermieter legt eine Rechnung unter "Mietvertraege" ab. Der Server liest
   sie als Rechnung (ADR 0073) und haelt den Widerspruch fest; die erklaerte
   Stufe bleibt daneben stehen und wird nicht ueberschrieben (ADR 0074). Was
   fehlte, war die Folge daraus: die Datei blieb im falschen Schritt liegen,
   und der Pruefbildschirm konnte nur sagen, man finde sie spaeter unter
   "Belege".

   Seit ADR 0137 zeigt die Oberflaeche sie in dem Schritt, in den sie gehoert,
   und sagt es am Herkunftsschritt (`Umgelegt` weiter unten). Still ist das
   nicht - und nur still waere es nach ADR 0074 verboten. Am Server aendert
   sich nichts: `erklaerte_art` bleibt, was der Vermieter erklaert hat.

   Drei Ziele, und jedes nur dann, wenn es mit der Datei etwas anfangen kann:

   - Was Kosten traegt, gehoert zu den Rechnungen. Ob es das tut, sagt der
     Server mit `kostenbeleg` (ADR 0078). Die Regel wird hier nicht nachgebaut.
   - Ein Mietvertrag gehoert zu den Mietvertraegen.
   - Eine eigene Abrechnung gehoert zur Abrechnung - aber nur mit einem Haus
     daran, denn dort steht sie je Haus. Ohne Haus bleibt sie liegen und der
     Pruefbildschirm sagt es.

   Was noch nicht gelesen ist, bleibt liegen: ohne Lesung gibt es keinen
   Widerspruch, nur eine Angabe. Und ausserhalb des gefuehrten Uploads
   (`erklaerte_art` null) gibt es keine Station, in die etwas rutschen
   koennte - diese Belege gehoeren auf die Belegseite und in keinen Schritt. */
export function station(b: Beleg): Uploadart | null {
  /* Mit der geltenden Art: eine vom Vermieter bestaetigte geht der gelesenen
     vor (ADR 0234). Sonst bekaeme ein als Mietvertrag bestaetigtes Dokument
     nie seinen Vorschlag. */
  const art = geltendeArt(b);
  /* Eine Rechnung ohne Datei hat keine erklaerte Art (ADR 0383); nach dem
     Zuruecknehmen steht sie mit den anderen im Schritt der Rechnungen (#1153). */
  if (b.ohne_datei && b.kostenbeleg) return "rechnung";
  if (b.erklaerte_art === null || art === null) return b.erklaerte_art;
  if (b.kostenbeleg) return "rechnung";
  if (art === "mietvertrag") return "mietvertrag";
  if (art === "eigene_abrechnung" && b.objekt_id) return "betriebskostenabrechnung";
  /* Im Archiv hat sie kein Objekt mehr (ADR 0391, #942), bleibt aber im
     Schritt der Abrechnungen, damit sie dort zurueckzuholen ist. */
  if (art === "eigene_abrechnung" && b.abrechnung_im_archiv) return "betriebskostenabrechnung";
  return b.erklaerte_art;
}

/* Ob dieser Beleg im gefuehrten Upload noch etwas zu suchen hat.

   **Ein bestaetigter Beleg hat es nicht.** Wer ihn bestaetigt hat, hat ihn
   geprueft und seine Kostenpositionen entstehen lassen; er gehoert damit in
   die Anwendung und nicht mehr in einen Einrichtungsschritt. Stand er hier
   trotzdem, bot die Station eine Handlung an, die der Server verweigern muss:
   das Kreuz neben der Zeile rief `belegEntfernen`, und die Antwort war „Dieser
   Beleg ist bestaetigt und traegt Kostenpositionen. Nehmen Sie die
   Bestaetigung zurueck, bevor Sie ihn entfernen." (`lib/server/belege.ts`).
   Ein Fehler, den man nur auslesen kann, indem man etwas Verbotenes anbietet,
   ist ein Fehler der Oberflaeche und nicht des Nutzers. Rueckmeldung des
   Projektinhabers vom 2026-09-22.

   `vom_nutzer_geprueft` und nicht `status === 'geprueft'`: der Status ist
   daraus abgeleitet (`lib/server/belege.ts`, `if (beleg.vom_nutzer_geprueft)
   return 'geprueft'`), das Feld ist die Quelle. Wer die Bestaetigung
   zuruecknimmt, sieht den Beleg im Ablauf wieder - die Regel sperrt nichts,
   sie blendet nur aus, was fertig ist. */
export function imAblauf(b: Beleg): boolean {
  return !b.vom_nutzer_geprueft;
}

/* Was aus diesem Schritt hinausgewandert ist, am Schritt selbst gesagt.

   Ohne diesen Kasten waere die Umordnung genau das, was ADR 0074 verbietet:
   eine stille Aufloesung des Widerspruchs. Hier steht sie als Satz, mit
   Dateinamen, gelesener Art und dem Weg dorthin.

   Bestaetigte Belege bleiben auch hier aussen vor: sie sind im Ablauf nicht
   mehr sichtbar, und ein Satz ueber den Weg einer Datei, die nirgends steht,
   waere eine Auskunft ohne Gegenstand. */
export function Umgelegt({ belege, aus }: { belege: Beleg[] | null; aus: Uploadart }) {
  const weg = (belege ?? []).filter((b) => imAblauf(b) && b.erklaerte_art === aus && station(b) !== aus);
  if (weg.length === 0) return null;
  const ziele = [...new Set(weg.map((b) => station(b)!))];
  return (
    <Hinweis
      art="neutral"
      titel={weg.length === 1 ? "Eine Datei liegt jetzt woanders" : `${weg.length} Dateien liegen jetzt woanders`}
      className="mb-a4"
    >
      <ul className="list-disc pl-a4">
        {weg.map((b) => {
          const ziel = ZIEL_JE_ART[station(b)!];
          return (
            <li key={b.id}>
              {hochgeladenerName(b)} — {b.bestaetigte_art ? "von Ihnen bestätigt als" : "gelesen als"}{" "}
              {DOKUMENTART_TEXT[geltendeArt(b)!]}, abgelegt war sie hier.{" "}
              {ziel.pfad === null
                ? "Sie steht nach der Einrichtung unter „Belege“."
                : `Sie liegt jetzt im Schritt „${ziel.text}“.`}
            </li>
          );
        })}
      </ul>
      {/* Ein Verweis nur dorthin, wo es einen Schritt gibt. Die Belegseite
          liegt hinter der Einrichtung; ein Verweis darauf waere ein Ausgang
          mitten im Ablauf. Der Satz oben nennt sie trotzdem. → ADR 0198 */}
      <p className="mt-a2 flex flex-wrap gap-x-a4">
        {ziele
          .filter((z) => ZIEL_JE_ART[z].pfad !== null)
          .map((z) => (
            <Textverweis key={z} href={ZIEL_JE_ART[z].pfad!} className="text-klein">
              Zum Schritt „{ZIEL_JE_ART[z].text}“
            </Textverweis>
          ))}
      </p>
    </Hinweis>
  );
}

/* --- Die Ablageflaeche ------------------------------------------------------ */

/* Eine abgewiesene Datei. `unmoeglich` heisst: sie kann in diesem Schritt
   nicht liegen - der Server hat sie vor dem Ablegen abgewiesen, es entstand
   weder Zeile noch Datei (ADR 0081, Code `passt_nicht_zur_stufe`). Alles
   andere ist eine Stoerung, bei der ein zweiter Versuch Sinn hat. */
/* Seit Issue #459 mit der Datei selbst, solange sie im Browser liegt: dann
   laesst sie sich noch einmal hochladen. Null bei einer Absage, die keine
   Datei betrifft, etwa beim Entfernen. */
export type Absage = { schluessel: number; dateiname: string; unmoeglich: boolean; text: string; datei: File | null };

/* Der Code entscheidet, nicht der Text. `f.message` kommt vom Server und darf
   umformuliert werden; `f.code` nicht - darauf wird geprueft. */
function absage(schluessel: number, dateiname: string, datei: File | null, f: unknown, sonst: string): Absage {
  if (f instanceof ApiFehler) {
    return { schluessel, dateiname, datei, unmoeglich: f.code === "passt_nicht_zur_stufe", text: f.message };
  }
  return { schluessel, dateiname, datei, unmoeglich: false, text: sonst };
}

/* Wie viele Dateien nicht hochgeladen sind: jede Absage mit einer Datei.
   Auch eine, die in diesem Schritt nicht liegen kann - sie fehlt ebenso, nur
   gehoert sie woanders hin. Eine Absage beim Entfernen zaehlt nicht. */
export function nichtHochgeladen(absagen: readonly Absage[]): number {
  return absagen.filter((a) => a.datei !== null).length;
}

/* Die Nachfrage vor "Weiter", solange eine Datei nicht hochgeladen ist
   (Issue #459). Kein Verbot: die Datei kann kaputt sein oder in einen
   anderen Schritt gehoeren. Aber still durchgelassen wird sie nicht mehr -
   am 29.09. fehlte so ein ganzer Vertrag, und niemand merkte es. */
export function FehlendeDateien({ anzahl, onTrotzdem }: { anzahl: number; onTrotzdem: () => void }) {
  return (
    <Hinweis
      art="pruefen"
      titel={anzahl === 1 ? "Eine Datei wurde nicht hochgeladen" : `${anzahl} Dateien wurden nicht hochgeladen`}
      className="mt-a4"
      aktion={<Knopf art="sekundaer" onClick={onTrotzdem}>Trotzdem weiter</Knopf>}
    >
      {anzahl === 1 ? "Sie steht oben mit dem Grund." : "Sie stehen oben mit dem Grund."} Laden Sie
      sie erneut hoch, oder gehen Sie ohne sie weiter.
    </Hinweis>
  );
}

/* Wie viele Dateien zugleich hochgehen (Issue #330). Drei, wie im Issue
   vorgeschlagen: genug, dass ein Stapel sichtbar vorankommt, wenig genug,
   dass eine langsame Leitung nicht zehn halbe Uebertragungen traegt statt
   drei ganzer. Gelesen wird davon unberuehrt der Reihe nach. */
export const GLEICHZEITIG = 3;

export function Ablageflaeche({
  art,
  objektId,
  beschriftung,
  hilfe,
  aufforderung,
  flach = false,
  dateien,
  onGeaendert,
  onHochgeladen,
  onNichtHochgeladen,
  onInArbeit,
}: {
  /* Die Station des gefuehrten Uploads. Ohne `art` liegt die Datei
     ausserhalb davon (etwa eine Rechnung ueber die Belegseite): keine
     Station, kein Tor vor dem Lesen, Kostenbeleg per Voreinstellung. */
  art?: Uploadart;
  objektId?: string;
  /* Fehlt sie, traegt die Flaeche nur die Aufforderung - so sieht der Kasten
     aus, solange noch keine Datei liegt (ADR 0140, Folgen vom 2026-09-20). */
  beschriftung?: React.ReactNode;
  hilfe?: string;
  /* Eine Aufforderung in der Mitte der Flaeche, die aussieht wie der primaere
     Knopf. Kein eigener Knopf: die Flaeche IST schon einer, und ein Knopf im
     Knopf ist ungueltiges HTML. Wer darauf drueckt, trifft die Flaeche, und
     die oeffnet die Dateiauswahl - dasselbe, was ein Klick daneben tut.

     Seit dem 2026-09-20 und nur dort, wo noch keine Datei liegt: der
     Projektinhaber wollte die Entscheidung als Knopf in der Mitte des
     Kastens sehen, so wie auf der frueheren Frageseite. Liegt schon eine
     Datei, traegt die Fusszeile wieder den primaeren Knopf - zwei Navy-Knoepfe
     auf einer Seite laesst das Designsystem nicht zu. */
  aufforderung?: string;
  /* Weniger hoch: 24 statt 64 px ueber und unter dem Inhalt. Auf
     „Rechnung erfassen“, wo die Flaeche allein in ihrer Karte steht und
     keine Dateiliste traegt (Lasse, 2026-11-06). */
  flach?: boolean;
  dateien: Beleg[];
  /* Darf eine Zusage zurueckgeben, und `aufnehmen` wartet sie ab: die laufende
     Zeile faellt erst, wenn die fertige dasteht (Issue #212). Die drei
     Uploadseiten uebergeben mit `laden` schon eine solche Funktion; die beiden
     Aufrufer mit `() => {}` passen unveraendert. */
  onGeaendert: () => void | Promise<void>;
  /* Wird je abgelegter Datei gerufen, mit Kennung und Station - mehr weiss
     der Server in diesem Moment nicht (ADR 0079). Darf eine Zusage
     zurueckgeben: solange sie laeuft, steht "Datei wird gelesen" - fuer
     Aufrufer, die das Blatt gleich lesen lassen und dann weitergehen. */
  /* Mit der Datei: wer gleich liest, will wissen, ob sie ein PDF ist
     (#1035: PDFs werden nebeneinander gelesen, Fotos nacheinander). */
  /* Seit ADR 0425 mit `schonDa`: lag die Datei schon vor, ist die Kopie
     entfernt, und `angenommen.beleg_id` ist das vorhandene Exemplar. */
  onHochgeladen?: (angenommen: BelegAngenommen, datei: File, schonDa?: SchonDa) => void | Promise<void>;
  /* Wie viele Dateien gerade nicht hochgeladen sind (Issue #459). Die Seite
     fragt damit vor "Weiter" nach, statt eine fehlende Datei still
     durchzulassen. */
  onNichtHochgeladen?: (anzahl: number) => void;
  /* Wie viele Dateien gerade hochgehen oder warten. Eine Datei zaehlt, bis
     auch `onHochgeladen` und `onGeaendert` fuer sie durch sind: bei 0 kennt
     die Seite jede angenommene Datei. Fuer Seiten, deren Knopf mit genau
     diesen Dateien weitermacht (Nico, 2026-10-28: gelesen wurden zwei, und
     vierzehn kamen danach). */
  onInArbeit?: (anzahl: number) => void;
}) {
  const eingabe = useRef<HTMLInputElement>(null);
  const kamera = useRef<HTMLInputElement>(null);
  const meldungId = useId();
  const [ueber, setUeber] = useState(false);
  /* Welche Dateien gerade hochgehen, mit Namen.

     Bis zum 2026-09-18 stand hier ein einzelnes `laeuft` und darunter der Satz
     "Datei wird gelesen …". Wer fuenf Vertraege auswaehlte, sah eine Zeile und
     sonst nichts, bis alle fuenf durch waren - und die Liste der Dateien kam
     erst danach auf einen Schlag. Fuer den Vermieter sah es aus, als passiere
     nichts. Jetzt steht jede Datei sofort mit ihrem Namen da, mit einem
     drehenden Ring daneben, und wird zur fertigen Zeile, sobald der Server sie
     angenommen hat. Rueckmeldung des Projektinhabers. */
  const [inArbeit, setInArbeit] = useState<
    { schluessel: number; name: string; anteil: number | null }[]
  >([]);
  /* Eine Absage je Datei, nicht ein Text fuer alle: bis zum 2026-09-11 stand
     hier ein einzelner String, und bei drei Dateien, von denen zwei abgewiesen
     wurden, ueberschrieb die zweite Absage die erste. Der Nutzer sah eine
     Meldung und hatte zwei Dateien verloren. */
  const [absagen, setAbsagen] = useState<Absage[]>([]);
  useEffect(() => {
    onInArbeit?.(inArbeit.length);
    // Nur bei neuer Zahl, wie bei den Absagen darunter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inArbeit.length]);
  /* Die Seite erfaehrt jede Aenderung. Im Effekt und nicht beim Setzen: so
     zaehlt immer der Stand, der auch dasteht. */
  useEffect(() => {
    onNichtHochgeladen?.(nichtHochgeladen(absagen));
    // Nur bei neuen Absagen; eine neue Funktion je Zeichnen der Seite soll
    // nicht jedes Mal melden.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [absagen]);

  /* **Eine Absage bleibt stehen, bis sie erledigt ist** (Issue #459). Bis zum
     2026-09-30 raeumte jede neue Auswahl und jedes Entfernen sie weg, und
     beim Durchlauf vom 29.09. stand die Meldung zu einem gescheiterten
     Vertrag rund zehn Sekunden da - dann war er still verloren. Weg ist sie
     jetzt nur, wenn die Datei doch hochgeht oder der Vermieter sie
     ausblendet. */
  const legeAb = (a: Absage) =>
    setAbsagen((alt) => [...alt.filter((x) => x.schluessel !== a.schluessel), a].sort((x, y) => x.schluessel - y.schluessel));
  /* Schluessel fuer Absagen beim Entfernen, negativ, damit sie keiner Datei
     einer Auswahl in die Quere kommen. */
  const entfernZaehler = useRef(0);
  /* Entfernen mit sofortiger Rueckmeldung (Issue #921, Notiz 1): beim Klick
     steht die Zeile ausgegraut und gesperrt da ("wird entfernt …"), und mit
     der Antwort des Servers verschwindet sie, ohne auf das Neuladen der Liste
     zu warten. Bis zum 2026-10-09 stand sie bis dahin unveraendert und
     drueckbar da, rund vier bis fuenf Sekunden, und ein zweiter Klick schickte
     ein zweites Entfernen. */
  const [wirdEntfernt, setWirdEntfernt] = useState<ReadonlySet<string>>(new Set());
  const [entfernt, setEntfernt] = useState<ReadonlySet<string>>(new Set());
  const ausblenden = (schluessel: number) => setAbsagen((alt) => alt.filter((x) => x.schluessel !== schluessel));
  /* Dateien, die schon vorlagen (ADR 0425), mit dem vorhandenen Exemplar.
     Steht es in `dateien`, traegt seine Zeile den Satz; sonst steht eine
     eigene Zeile da, damit die Datei nicht still verschwindet. */
  const [schonDa, setSchonDa] = useState<{ schluessel: number; name: string; id: string; vorhanden: Beleg | null }[]>([]);
  /* Die Bildguete je hochgeladener Datei, nach ihrer Kennung (#1648 Teil A):
     gemessen im Browser, waehrend sie hochgeht. Nur fuer diese Sitzung der
     Seite; nach dem Neuladen steht kein Satz mehr da. */
  const [bildhinweise, setBildhinweise] = useState<ReadonlyMap<string, Bildhinweis>>(new Map());

  async function aufnehmen(auswahl: FileList | null) {
    if (!auswahl || auswahl.length === 0) return;
    await hochladen(Array.from(auswahl).map((datei, i) => ({
      datei,
      /* Ein eigener Schluessel je Auswahl, nicht der Name: zwei Dateien
         duerfen gleich heissen, und dann verschwaende ein Filter nach Namen
         beide Zeilen auf einmal. */
      schluessel: Date.now() + i,
    })));
  }

  /* Eine gescheiterte Datei noch einmal, mit demselben Schluessel: geht sie
     durch, faellt ihre Absage weg; scheitert sie wieder, steht die neue an
     derselben Stelle. */
  async function erneut(a: Absage) {
    if (!a.datei) return;
    /* Solange sie hochgeht, steht sie in der Liste darunter und nicht mehr
       als Meldung; scheitert sie wieder, kommt die Meldung zurueck. */
    ausblenden(a.schluessel);
    await hochladen([{ datei: a.datei, schluessel: a.schluessel }]);
  }

  async function hochladen(gewaehlt: { datei: File; schluessel: number }[]) {
    /* Wartende Dateien stehen mit 0 % da und nicht mit dem drehenden Ring: sie
       sind noch gar nicht an der Reihe - es gehen hoechstens GLEICHZEITIG
       auf einmal hoch -, und ein Ring an zehn Zeilen sagte, an zehn Stellen
       passiere etwas. */
    setInArbeit((liste) => [...liste, ...gewaehlt.map(({ schluessel, datei }) => ({
      schluessel, name: datei.name, anteil: 0,
    }))]);
    /* **Was nach dem Ablegen kommt, laeuft der Reihe nach**, auch wenn das
       Ablegen selbst nebeneinander laeuft (Issue #330). Aus zwei Gruenden:

       - `onHochgeladen` laesst bei manchen Aufrufern das Blatt gleich lesen,
         und der Lesedienst drosselt (Issue #318). Drei Lesungen zugleich
         waeren drei Anfragen an die Engstelle.
       - `onGeaendert` laedt die Liste neu. Zwei Ladevorgaenge nebeneinander
         koennen in falscher Reihenfolge ankommen, und dann ueberschreibt der
         aeltere Stand den neueren - die fertige Zeile verschwaende, genau der
         Fehler aus Issue #212.

       Die Kette haelt beides in der Reihenfolge, in der die Dateien fertig
       werden. Ein Fehler in einem Glied haelt die naechsten nicht auf. */
    let kette: Promise<void> = Promise.resolve();
    const danach = (angenommen: BelegAngenommen, datei: File, da?: SchonDa) => {
      const glied = kette.then(async () => {
        await onHochgeladen?.(angenommen, datei, da);
        /* Nach JEDER Datei, nicht erst am Ende: so erscheint die fertige Zeile
           in dem Moment, in dem sie fertig ist.

           **Abgewartet, und das ist der ganze Punkt.** Bis zum 2026-09-21 lief
           der Aufruf ohne `await`: das `finally` nahm die laufende Zeile
           sofort weg, die fertige kam erst mit der Antwort von
           `GET /api/belege` - gemessen 0,6 bis 1,5 s. In dieser Luecke stand
           das Dokument nirgends, und der Vermieter sah seinen Mietvertrag
           verschwinden. Issue #212. */
        await onGeaendert();
      });
      kette = glied.catch(() => {});
      return glied;
    };

    const eine = async ({ datei, schluessel }: { datei: File; schluessel: number }) => {
      /* Die Messung laeuft neben dem Hochladen und haelt es nie auf (#1648
         Teil A): hochgeladen wird trotzdem, der Satz kommt danach an die
         Zeile. */
      const messung = missAufnahme(datei);
      try {
        const angenommen = await api().belegHochladen(datei, art, objektId, (anteil) => {
          setInArbeit((liste) => liste.map(
            (e) => (e.schluessel === schluessel ? { ...e, anteil } : e),
          ));
        });
        /* **Lag die Datei schon vor, geht die Kopie gleich wieder** (ADR
           0425, Nico 2026-10-28), ueber `ohneKopie` wie jeder Weg, der
           hochlaedt. */
        const ohne = await ohneKopie(angenommen);
        if (ohne.schonDa) {
          const vorhanden = ohne.schonDa.vorhanden;
          const id = ohne.angenommen.beleg_id;
          setSchonDa((alt) => [...alt.filter((x) => x.id !== id), { schluessel, name: datei.name, id, vorhanden }]);
          await danach(ohne.angenommen, datei, ohne.schonDa);
          ausblenden(schluessel);
          return;
        }
        void messung.then((hinweis) => {
          if (hinweis) setBildhinweise((alt) => new Map(alt).set(angenommen.beleg_id, hinweis));
        });
        await danach(angenommen, datei);
        ausblenden(schluessel);
      } catch (f) {
        /* Sofort und nicht erst, wenn der ganze Stapel durch ist: bis zum
           2026-09-30 kam die Meldung am Ende, und die Zeile der Datei war da
           schon still verschwunden (Issue #459). */
        legeAb(absage(schluessel, datei.name, datei, f, "Die Datei konnte nicht hochgeladen werden."));
      } finally {
        setInArbeit((liste) => liste.filter((e) => e.schluessel !== schluessel));
      }
    };

    /* Hoechstens GLEICHZEITIG Dateien auf der Leitung, damit ein Stapel von
       fuenfzig nicht fuenfzig Verbindungen oeffnet. Jeder Arbeiter nimmt sich
       die naechste Datei aus der Reihe, bis keine mehr da ist; die Reihenfolge
       der Auswahl bleibt damit die Reihenfolge, in der sie losgehen. */
    const reihe = [...gewaehlt];
    const arbeiter = async () => {
      for (let naechste = reihe.shift(); naechste; naechste = reihe.shift()) {
        await eine(naechste);
      }
    };
    await Promise.all(Array.from({ length: Math.min(GLEICHZEITIG, reihe.length) }, arbeiter));
    if (eingabe.current) eingabe.current.value = "";
    if (kamera.current) kamera.current.value = "";
    await onGeaendert();
  }

  async function entfernen(id: string, name: string) {
    if (wirdEntfernt.has(id)) return;
    setWirdEntfernt((s) => new Set(s).add(id));
    try {
      const r = await api().belegEntfernen(id);
      /* Nicht mehr lesen, falls es noch in der Schlange steht (#658, B3). */
      entferntMelden(id);
      /* „‹Name› entfernt – Zurückholen“ (ADR 0330, #921). Kommt es zurück,
         steht die Zeile wieder da, und die Liste lädt neu. */
      meldeEntfernt(name, r.wiederherstellen, () => {
        const ohne = (s: ReadonlySet<string>) => { const n = new Set(s); n.delete(id); return n; };
        setEntfernt(ohne);
        setWirdEntfernt(ohne);
        return onGeaendert();
      });
    } catch (f) {
      /* Ohne dieses Auffangen passiert beim Druck auf das Kreuz sichtbar
         nichts: die Zusage bricht ab, `onGeaendert` bleibt aus, die Datei steht
         weiter da, und niemand erfaehrt warum. Der Weg zum Hochladen daneben
         faengt seit jeher ab - der zum Entfernen nicht. */
      legeAb(absage(-(++entfernZaehler.current), name, null, f, "Die Datei konnte nicht entfernt werden."));
      setWirdEntfernt((s) => { const n = new Set(s); n.delete(id); return n; });
      return;
    }
    /* Weg, sobald der Server es bestaetigt hat; die Liste zieht im
       Hintergrund nach. Anders als beim Hochladen (#212) entsteht hier keine
       Luecke: die Zeile soll ja verschwinden. */
    setEntfernt((s) => new Set(s).add(id));
    void onGeaendert();
  }

  return (
    <div>
      {/* Die Flaeche ist zugleich ein Knopf, damit sie ohne Maus erreichbar
          bleibt.

          Farbe: im Ruhezustand Beige 16 % mit 2px gestricheltem Rahmen. Bis
          zum 2026-09-14 waren es 8 % und 1px - im Nutzertest hob sich die
          Flaeche kaum von der Karte ab. Kein Muster, keine Schraffur: das
          Designsystem laesst keine Texturen zu, die Tiefe kommt aus der
          kraeftigeren Toenung und dem dickeren Strich. Navy kommt erst in dem
          Moment, in dem eine Datei ueber der Flaeche haengt: durchgezogener
          Rahmen, Navy 8 % als Grund. Das ist eine Zustandsanzeige wie bei den
          Formularelementen und nimmt dem primaeren Knopf der Seite sein Navy
          nicht weg.

          KEIN Schatten: das Designsystem laesst ihn nur fuer schwebende Ebenen
          zu (Dialog, Toast). Die Tiefe kommt aus der Flaeche, nicht aus einem
          Schlagschatten. */}
      <button
        type="button"
        onClick={() => eingabe.current?.click()}
        aria-describedby={absagen.length > 0 ? meldungId : undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setUeber(true);
        }}
        onDragLeave={() => setUeber(false)}
        onDrop={(e) => {
          e.preventDefault();
          setUeber(false);
          aufnehmen(e.dataTransfer.files);
        }}
        className={
          /* Am Handy gibt es nichts zu ziehen: dort stehen statt der Flaeche
             die zwei Knoepfe darunter (ADR 0468). */
          "handy:hidden w-full flex flex-col items-center gap-a3 px-a5 cursor-pointer " +
          (flach ? "py-a4 " : "py-a7 ") +
          "rounded-[var(--radius-behaelter)] uebergang-bedien " +
          "focus:outline-none focus:ring-[3px] focus:ring-navy/32 " +
          (ueber
            ? "border-2 border-navy bg-[var(--color-navy-08)]"
            : "border-2 border-dashed border-beige bg-[var(--glas-zart)] hover:border-navy hover:bg-[var(--glas-navy-12)]")
        }
      >
        <span
          className={
            "grid place-items-center size-[56px] rounded-full shrink-0 uebergang-bedien " +
            (ueber ? "bg-navy text-grund" : "bg-grund text-navy")
          }
        >
          <IconWolke groesse={28} />
        </span>
        {aufforderung ? (
          <span
            className={
              "inline-flex items-center justify-center gap-a2 px-a4 min-h-[var(--hoehe-standard)] " +
              "rounded-[var(--radius-bedien)] text-fliess font-medium select-none " +
              "bg-navy text-grund border border-navy uebergang-bedien"
            }
          >
            {aufforderung}
          </span>
        ) : null}
        {beschriftung ? (
          <span className="max-w-full text-fliess font-medium text-center text-balance">
            {beschriftung}
          </span>
        ) : null}
        {hilfe ? (
          <span className="max-w-full text-klein text-text/70 text-center text-balance">
            {hilfe}
          </span>
        ) : null}
        {/* Die Aufzaehlung der erlaubten Dateiarten stand bis zum 2026-09-18
            hier. Sie deckte ohnehin alles ab, was ein Vermieter in der Hand
            hat - PDF, die gaengigen Bildformate, XML -, und beantwortete
            damit eine Frage, die sich niemand stellt. Was wirklich nicht
            durchgeht, sagt die Absage am Feld, und zwar an der Datei, um die
            es geht. Rueckmeldung des Projektinhabers. */}
      </button>

      {/* Am Handy zwei Wege statt der Flaeche (ADR 0468, wie bei Ramp): die
          Kamera direkt, und die Auswahl aus Fotos und Dateien. `capture`
          verlangt die Kamera; wo ein Browser es nicht kennt, oeffnet er die
          gewoehnliche Auswahl. */}
      <div className="hidden handy:flex flex-col gap-a3">
        <Knopf art="primaer" onClick={() => kamera.current?.click()}>
          <IconKamera groesse={20} />
          Kamera
        </Knopf>
        <Knopf art="sekundaer" onClick={() => eingabe.current?.click()}>
          <IconWolke groesse={20} />
          Foto oder Datei wählen
        </Knopf>
      </div>

      <input
        ref={eingabe}
        type="file"
        multiple
        accept={ACCEPT_ATTRIBUT}
        className="sr-only"
        onChange={(e) => aufnehmen(e.target.files)}
      />
      <input
        ref={kamera}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => aufnehmen(e.target.files)}
      />


      {/* Die Absage steht AM FELD, nicht als Seitenbanner: die Antwort traegt
          `feld: 'datei'`, und der Vermieter ist noch bei der Datei, wenn er sie
          liest. Zwei Sorten, die nicht gleich aussehen duerfen (ADR 0081):

          Eine Stoerung - der Server war nicht zu erreichen, die Datei war nicht
          zu lesen. Da darf man es noch einmal versuchen.

          Eine Unmoeglichkeit - die Datei KANN in diesem Schritt nicht liegen,
          etwa eine XML unter den Mietvertraegen. Da gibt es nichts zu
          versuchen und nichts zu entscheiden; sie wurde nicht abgelegt, und
          der Satz sagt, wohin sie stattdessen gehoert. Erkannt wird das am
          Code der Antwort, nie am Wortlaut - der darf sich aendern.

          Was hier ausdruecklich NICHT steht: eine Rueckfrage. Der Widerspruch
          (die Datei kann hier liegen, sieht nur nach etwas anderem aus) gehoert
          auf den Pruefbildschirm, Issue #40. Wer gewoehnt wird, Rueckfragen
          wegzuklicken, klickt auch die weg, auf die es ankommt. */}
      {absagen.length > 0 ? (
        <ul id={meldungId} role="alert" className="mt-a3 flex flex-col gap-a2">
          {absagen.map((a) => (
            <li key={a.schluessel} className="flex items-start gap-a2 text-klein text-red">
              <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
              {/* Mit dem Dateinamen vorn: bis zum 2026-09-30 stand nur der
                  Satz des Servers da, und bei fuenfzehn Dateien wusste niemand,
                  welche gemeint war (Issue #459). */}
              <span className="min-w-0 flex-1">
                {a.datei ? (
                  <span className="font-medium">
                    {a.dateiname}: {a.unmoeglich ? "nicht abgelegt." : "nicht hochgeladen."}{" "}
                  </span>
                ) : a.unmoeglich ? <span className="font-medium">Nicht abgelegt. </span> : null}
                {a.text}
                {a.datei && !a.unmoeglich ? (
                  <>
                    {" "}
                    <Textknopf onClick={() => erneut(a)} className="text-klein">Erneut hochladen</Textknopf>
                  </>
                ) : null}
              </span>
              <Iconknopf beschriftung={`Meldung zu ${a.dateiname} ausblenden`} onClick={() => ausblenden(a.schluessel)} className="-my-a2">
                <IconKreuz groesse={16} />
              </Iconknopf>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Eine Zeile je Datei, einzeilig.

          Bis zum 2026-09-18 trug jede Zeile Name und Groesse untereinander und
          dazu `py-a3` - bei fuenf Vertraegen ein Block, der die halbe Seite
          einnahm. Jetzt stehen beide nebeneinander, die Groesse rechts an der
          Zahlenspalte, und der Abstand ist eine Stufe kleiner. Rueckmeldung
          des Projektinhabers. */}
      {dateien.length > 0 || inArbeit.length > 0 || schonDa.length > 0 ? (
        <ul className="mt-a4 border-t border-beige-32">
          {dateien.filter((d) => !entfernt.has(d.id)).map((d) => (
            <li
              key={d.id}
              aria-busy={wirdEntfernt.has(d.id) || undefined}
              className={
                "flex flex-wrap items-center gap-a3 py-a2 border-b border-beige-32 " +
                (wirdEntfernt.has(d.id) ? "opacity-50 " : "") +
                /* Bis zum 2026-09-19 trug jede Zeile links einen gruenen
                   3px-Strich. Er stand an jeder Datei gleich und sagte
                   deshalb nichts; entfallen mit dem Strich ueberall sonst.
                   → ADR 0131 */
                "pl-a3 " +
                "uebergang-bedien hover:bg-beige-08"
              }
            >
              <IconDatei groesse={20} className="shrink-0 text-text/60" />
              {/* Beim Hochladen der Dateiname, wie der Vermieter die Datei
                  genannt hat (Lasse, 2026-10-04, #651; ADR 0277). Bis zum
                  2026-10-06 stand hier der gebildete Name (ADR 0113, seit dem
                  2026-09-20), und im Testlauf vom 2026-10-05 (Notiz 1) sah
                  das aus, als wuerden die Dateien beim Hochladen umbenannt.
                  Die Ueberschrift nach der Regel steht ab dem Pruefen. */}
              <span className="min-w-0 flex-1 truncate text-fliess">
                {hochgeladenerName(d)}
              </span>
              <span className="shrink-0 text-klein text-text/60 zahlen">
                {wirdEntfernt.has(d.id) ? "wird entfernt …" : groesseLesbar(d.groesse_bytes)}
              </span>
              <Iconknopf
                onClick={() => entfernen(d.id, hochgeladenerName(d))}
                beschriftung={`${hochgeladenerName(d)} entfernen`}
                disabled={wirdEntfernt.has(d.id)}
              >
                <IconKreuz groesse={20} />
              </Iconknopf>
              {/* Dieselbe Datei liegt schon im Konto (Issue #436, ADR 0130):
                  ein Satz unter der Zeile, entfernt wird mit dem Kreuz. Nur
                  `hochgeladen`; `uebernommen` sagt die Pruefung. */}
              {/* Die Bildguete (#1648 Teil A): schwer mit Warndreieck und
                  „Neu aufnehmen“, das das Foto entfernt und gleich die
                  Auswahl oeffnet; die Auswahl zuerst, solange der Klick noch
                  als Handlung des Vermieters gilt. Leicht nur ein grauer
                  Satz. */}
              {bildhinweise.has(d.id) && !schonDa.some((x) => x.id === d.id) ? (
                bildhinweise.get(d.id)?.art === "schwer" ? (
                  <span className="basis-full pl-[32px] pr-a3 flex items-start gap-a2 text-klein text-taupe">
                    <IconDreieck groesse={16} className="shrink-0 mt-[2px]" />
                    <span>
                      {bildhinweise.get(d.id)?.text}{" "}
                      <Textknopf
                        kompakt
                        className="text-klein"
                        disabled={wirdEntfernt.has(d.id)}
                        onClick={() => {
                          eingabe.current?.click();
                          void entfernen(d.id, hochgeladenerName(d));
                        }}
                      >
                        Neu aufnehmen
                      </Textknopf>
                    </span>
                  </span>
                ) : (
                  <span className="basis-full pl-[32px] pr-a3 text-klein text-text/60">
                    {bildhinweise.get(d.id)?.text}
                  </span>
                )
              ) : null}
              {schonDa.some((x) => x.id === d.id) ? (
                <span className="basis-full pl-[32px] pr-a3 text-klein text-text/60">
                  {schonDaSatz(schonDa.find((x) => x.id === d.id)?.vorhanden ?? d)}
                </span>
              ) : d.dieselbe_datei?.grund === "hochgeladen" ? (
                <span className="basis-full pl-[32px] pr-a3 text-klein text-taupe">
                  {dieselbeDateiSatz(d.dieselbe_datei, artVon(d))}{" "}
                  <Textverweis href={`/dokumente/${encodeURIComponent(d.dieselbe_datei.beleg_id)}`} className="text-klein">
                    {verweisAufAnderes(d.dieselbe_datei)}
                  </Textverweis>
                </span>
              ) : null}
            </li>
          ))}

          {/* Die Zeile einer Datei, die gerade hochgeht.

              Bis zum 2026-09-19 stand hier nur "wird hochgeladen …" neben
              einem drehenden Ring. Bei einer Datei von 200 KB war das genug;
              bei einem Handyfoto von 6,7 MB ueber eine langsame Leitung steht
              der Satz eine halbe Minute unveraendert da, und der Vermieter
              weiss nicht, ob es laeuft oder haengt. Rueckmeldung des
              Projektinhabers.

              Bis zum 2026-09-21 waren es zwei Anzeigen fuer einen Vorgang:
              Balken mit Prozentzahl, solange Bytes hinausgingen, danach der
              drehende Ring, solange der Server ablegte. Bei einem PDF von
              wenigen MB sah man den Balken kaum; bei einer grossen Datei
              wechselte die Anzeige mitten im Vorgang, ohne dass irgendetwas
              sagte, warum. Rueckmeldung vom 2026-09-20, Issue #212.

              Jetzt ist es **ein** Baustein an einer Stelle, der seine Form
              wechselt statt seinen Platz. Solange Bytes hinausgehen, ist der
              Anteil bekannt: gefuellter Balken und Prozentzahl. Danach legt
              der Server ab, und wie lange das dauert, weiss hier niemand -
              dann laeuft ein Streifen durch denselben Balken, `aria-valuenow`
              faellt weg, und die Prozentspalte bleibt leer. Ein Balken, der in
              dieser Zeit auf 100 % stuende, waere eine Behauptung; eine Zahl,
              die stehenbliebe, auch.

              Den Namen des Abschnitts traegt nur noch `aria-label`. Sichtbar
              ihn zu nennen hiesse, an derselben Stelle ein Wort ein- und
              auszublenden - und damit wieder zwei Anzeigen fuer einen
              Vorgang. */}
          {/* Lag schon vor und steht nicht in der Liste der Seite, etwa weil
              das vorhandene Exemplar zu einer anderen Station gehoert oder
              schon geprueft ist (ADR 0425). */}
          {schonDa.filter((x) => !dateien.some((d) => d.id === x.id)).map((x) => (
            <li key={`schon-${x.id}`} className="flex flex-wrap items-center gap-a3 py-a2 pl-a3 border-b border-beige-32">
              <IconDatei groesse={20} className="shrink-0 text-text/60" />
              <span className="min-w-0 flex-1 truncate text-fliess">{x.name}</span>
              <Textverweis href={`/dokumente/${encodeURIComponent(x.id)}`} rueckziel="hier" className="shrink-0 text-klein">
                Ansehen
              </Textverweis>
              <span className="basis-full pl-[32px] pr-a3 text-klein text-text/60">{schonDaSatz(x.vorhanden)}</span>
            </li>
          ))}
          {inArbeit.map((e) => (
            <li
              key={e.schluessel}
              className="flex items-center gap-a3 py-a2 border-b border-beige-32 pl-a3 -ml-[3px]"
            >
              <IconDatei groesse={20} className="shrink-0 text-text/60" />
              <span className="min-w-0 flex-1 truncate text-fliess text-text/70">{e.name}</span>
              {/* Der Balken ist bewusst schmal und steht in der Zeile, nicht
                  darunter: bei fuenf Dateien nebeneinander waere sonst je
                  Zeile eine zweite Hoehe im Spiel, und die Liste spraenge
                  bei jedem Schritt. */}
              <span
                className="shrink-0 w-[120px] h-[6px] rounded-full bg-beige-32 overflow-hidden"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                /* Ohne `aria-valuenow` ist der Fortschritt unbestimmt - genau
                   das ist die Aussage, solange der Server ablegt. */
                aria-valuenow={e.anteil === null ? undefined : Math.round(e.anteil * 100)}
                aria-label={e.anteil === null ? `${e.name} wird abgelegt` : `${e.name} wird hochgeladen`}
              >
                {e.anteil === null ? (
                  <span className="laeuft block h-full w-1/3 rounded-full bg-navy" />
                ) : (
                  /* Gestaucht statt verbreitert: `uebergang-bedien` bewegt nur
                     `transform`, keine Breite - mit `width` sprang der Balken
                     bei jedem Schritt. Die Stauchung laeuft ausserdem ohne
                     Neuberechnung des Layouts. */
                  <span
                    className="block h-full w-full bg-navy origin-left uebergang-bedien"
                    style={{ transform: `scaleX(${e.anteil})` }}
                  />
                )}
              </span>
              <span className="shrink-0 text-klein text-text/60 zahlen w-[44px] text-right">
                {e.anteil === null ? "" : `${Math.round(e.anteil * 100)} %`}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* --- Gemeinsames Laden der hochgeladenen Dateien ---------------------------
   Jede Upload-Seite braucht dieselben zwei Dinge: den Uploadstand und die
   Dateien dazu.

   Die Dateien kommen seit dem 2026-09-11 aus EINER Quelle: `belegeAuflisten`
   liefert alle Belege, und jede Zeile traegt ihre Station (`erklaerte_art`)
   und sagt selbst, ob sie eine Rechnung ist (ADR 0078). Bis dahin hing der
   Upload an zwei Listen - der gefilterten vom Server und einer ungefilterten
   aus dem Browserspeicher (Issue #32) -, und in der Stellung gemischt fehlten
   ihm die eigenen Mietvertraege.

   Die Listen des Uploadstands (welche Kennung in welcher Station liegt)
   werden deshalb nicht mehr gespeichert, sondern aus den Belegen abgeleitet.
   Was vom Stand bleibt, ist das, was nur er weiss: ob der Nutzer hochladen
   wollte und wann er bestaetigt hat. Solange dafuer keine Route steht, kommt
   das aus dem Mock. */
function standAusBelegen(stand: Uploadstand, belege: Beleg[]): Uploadstand {
  /* `station` statt `erklaerte_art`: was gelesen ist, liegt in dem Schritt, in
     den es gehoert (ADR 0137). */
  const ids = (art: Uploadart) => belege.filter((b) => station(b) === art).map((b) => b.id);
  const abrechnungen: Record<string, string[]> = {};
  for (const b of belege) {
    if (station(b) === "betriebskostenabrechnung" && b.objekt_id) {
      (abrechnungen[b.objekt_id] ??= []).push(b.id);
    }
  }
  return {
    ...stand,
    mietvertraege: ids("mietvertrag"),
    rechnungen: ids("rechnung"),
    stammdaten: ids("stammdaten"),
    abrechnungen,
  };
}

/* Ohne Route am Server (ADR 0453, #705) gilt ein leerer Stand: die Listen
   kommen ohnehin aus den Belegen, und `opt_in` und `bestaetigt_am` liest
   keine Seite. Bis zum 2026-11-02 scheiterte im Betrieb jede Upload-Seite an
   diesem einen Aufruf mit 404. */
const OHNE_STAND: Uploadstand = { opt_in: null, bestaetigt_am: null, mietvertraege: [], abrechnungen: {}, rechnungen: [], stammdaten: [] };

async function dateienLaden(): Promise<[Beleg[], Uploadstand]> {
  const [belege, stand] = await Promise.all([
    api().belegeAuflisten(),
    amServer("uploadStandLaden") ? api().uploadStandLaden() : Promise.resolve(OHNE_STAND),
  ]);
  return [belege, standAusBelegen(stand, belege)];
}

export function useUpload() {
  const [belege, setBelege] = useState<Beleg[] | null>(null);
  const [stand, setStand] = useState<Uploadstand | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Der Takt des Lesevorgangs: er zaehlt nach jedem fertigen Blatt eins
     hoch. Seit ADR 0168 laeuft das Lesen neben der Seite her, und ohne diese
     Zeile zeigte jede Seite den Stand vom Augenblick ihres Aufrufs - die
     Pruefen-Seite also leere Karten fuer Blaetter, die inzwischen gelesen
     sind. Hier und nicht in den Seiten, aus demselben Grund wie `mit()`:
     alle gehen hier durch. */
  const { takt } = useLesevorgang();

  async function laden() {
    try {
      const [b, s] = await dateienLaden();
      setBelege(b);
      setStand(s);
      setFehler(null);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Unterlagen konnten nicht geladen werden.");
      setBelege([]);
    }
  }
  /* Nach „Zurückholen“ unten links neu laden, gleich wo entfernt wurde:
     auf der Pruefseite auch aus einer Rueckfrage oder dem Hinweis zur
     selben Datei, die selbst nicht neu laden (#921). */
  useNachZurueckholen(laden);

  /* Der erste Lauf steht als eigener Effekt da und ruft nicht `laden`:
     ein direkter setState im Effekt-Rumpf ist ein Lint-Fehler, der Weg ueber
     das Versprechen nicht. `aktiv` verhindert, dass eine spaet ankommende
     Antwort in eine abgeraeumte Komponente schreibt. */
  useEffect(() => {
    let aktiv = true;
    dateienLaden()
      .then(([b, s]) => {
        if (!aktiv) return;
        setBelege(b);
        setStand(s);
      })
      .catch((f) => {
        if (!aktiv) return;
        setFehler(
          f instanceof ApiFehler ? f.message : "Die Unterlagen konnten nicht geladen werden.",
        );
        setBelege([]);
      });
    return () => {
      aktiv = false;
    };
  }, []);

  /* Nach jedem gelesenen Blatt neu holen. Derselbe Bau wie oben, und aus
     demselben Grund kein Aufruf von `laden`.

     `takt` und nicht `laeuft`: bei `laeuft` gaebe es genau zwei Ladungen, am
     Anfang und am Ende, und dazwischen stuende die Seite still. Der Takt
     zaehlt je Blatt, also laedt die Seite je Blatt - genau dann, wenn es
     etwas Neues zu zeigen gibt. Die Null am Anfang laedt nicht: das tut
     schon der Effekt darueber. */
  useEffect(() => {
    if (takt === 0) return;
    let aktiv = true;
    dateienLaden()
      .then(([b, s]) => {
        if (!aktiv) return;
        setBelege(b);
        setStand(s);
        /* Hat das Nachladen geklappt, ist ein frueherer Ladefehler
           ueberholt. Bis zum 2026-10-13 blieb sein roter Kasten stehen,
           obwohl die Liste wieder da war (Pruefung von #983). */
        setFehler(null);
      })
      .catch(() => {
        /* Ein misslungenes Nachladen ist kein Fehler der Seite: sie zeigt
           weiter den letzten Stand, und das naechste Blatt versucht es
           erneut. Eine rote Meldung dafuer waere lauter als der Anlass. */
      });
    return () => {
      aktiv = false;
    };
  }, [takt]);

  /* Die eine Stelle, an der der Ablauf seine Dateien bekommt: alle Stationen
     gehen hier durch. Deshalb steht der Filter hier und nicht neben jeder
     einzelnen - eine Station, die ihn vergisst, gaebe es sonst wieder. */
  function mit(kennungen: string[]): Beleg[] {
    return (belege ?? []).filter((b) => kennungen.includes(b.id) && imAblauf(b));
  }

  return { belege, stand, fehler, laden, mit };
}

/* --- Eine Station abschicken ------------------------------------------------
   Seit ADR 0079 und 0080 liest der Server ein Blatt erst, wenn seine Station
   abgeschickt ist, und dann je Beleg auf Anstoss. Der Weiter-Knopf tut das
   Abschicken deshalb weiterhin selbst und wartet es ab - es dauert einen
   Wimpernschlag, und ohne es bekaeme das Lesen 409.

   **Auf das Lesen wartet er seit dem 2026-09-22 nicht mehr.** Bis dahin lief
   die Schleife ueber die Blaetter hier, die Station trat hinter einen
   Wartebildschirm zurueck, und bei zwoelf Vertraegen stand der Vermieter
   Minuten vor einem drehenden Ring. Entscheidung des Projektinhabers: kein
   Knopf wartet mehr auf das Lesen. Die Schleife wohnt jetzt im Lesevorgang
   ueber den Seiten (`components/lesevorgang.tsx`), und was sie tut, steht in
   der Leseleiste. → ADR 0168

   Geblieben ist die Absage: geht das Abschicken nicht, bleibt die Seite
   stehen und nennt es. Ein Blatt, das nicht lesbar war, haelt dagegen
   niemanden mehr auf - es steht in der Leiste und auf der Pruefen-Seite. */
const ABSCHICKEN_GESCHEITERT = "Der Schritt konnte nicht abgeschickt werden.";

export function useStationAbschicken() {
  const { starte } = useLesevorgang();
  const [schickt, setSchickt] = useState(false);
  const [probleme, setProbleme] = useState<string[]>([]);
  /* **Einmal, nicht zweimal** (Issue #658, B5). Als Ref und nicht als
     Zustand: ein Doppelklick kommt an, bevor React den gesperrten Knopf
     zeigt. Und nach dem Abschicken bleibt es gesperrt, denn die Seite geht
     danach weiter - bis zum 2026-10-05 wurde der Knopf dazwischen wieder frei,
     und waehrend die Seite noch Objekte lud, schickte ein zweiter Druck die
     Station erneut ab (im Testlauf vom 04.10. dreimal in drei Sekunden). Frei
     wird er nur, wenn das Abschicken gescheitert ist. */
  const schicktRef = useRef(false);

  /* Wahr, wenn abgeschickt ist und es weitergehen darf. Falsch auch, wenn
     schon abgeschickt wird; dann geschieht nichts. */
  async function abschicken(stufe: Uploadart, belegIds: string[]): Promise<boolean> {
    if (schicktRef.current) return false;
    schicktRef.current = true;
    setSchickt(true);
    setProbleme([]);
    const ging = await starte(stufe, belegIds);
    if (!ging) {
      schicktRef.current = false;
      setSchickt(false);
      setProbleme([ABSCHICKEN_GESCHEITERT]);
    }
    return ging;
  }

  /* Der Text fuer den Weiter-Knopf, solange abgeschickt wird; sonst null.
     Ohne Zahl: gezaehlt wird jetzt in der Leiste, und hier ist ohnehin nur
     der eine Augenblick zu ueberbruecken. */
  const knopftext = schickt ? "Wird abgeschickt \u2026" : null;

  return { laeuft: schickt, knopftext, probleme, abschicken };
}


/* --- Der Ausgang aus dem gefuehrten Upload ----------------------------------

   Zwei Seiten fuehren aus dem Upload heraus: die Umlage am regulaeren Ende
   und die Abrechnung, wenn dort kein Blatt liegt. Beide muessen dasselbe tun,
   und deshalb steht es hier und nicht zweimal daneben.

   **Erstens die Station "rechnung" leer abschicken.** Den Schritt dazu gibt
   es seit ADR 0198 nicht mehr, aber der Server fuehrt ihn weiter in seiner
   Kette (`naechsterSchritt` in lib/server/profil.ts) und schickte jeden, der
   wiederkommt, dorthin zurueck. Die Datei gehoert nicht der Oberflaeche; die
   Aenderung ist als Wunsch gestellt. Leer abschicken heisst hier genau, was
   es sagt: in dieser Station liegt nichts, und es kann dort auch nichts mehr
   landen - was spaeter an Rechnungen kommt, kommt ueber die Belegseite und
   traegt gar keine Stufe (lib/server/belege.ts, "Ohne Stufe gibt es keine
   Station, auf die zu warten waere").

   Geht das Abschicken schief, wird trotzdem weitergegangen. Eine leere
   Station ist kein Ergebnis, das der Vermieter verlieren koennte, und wer
   wiederkommt, laeuft ueber die Weiterleitung unter dem alten Pfad, die es
   erneut versucht. Ihn am Ende des Ablaufs fuer eine Formalie stehen zu
   lassen waere der groessere Schaden.

   **Zweitens ueberspringen, was nichts mehr einzuholen hat.** Die Weiche fuer
   den Objektschritt stand bis zum 2026-09-24 auf der Bestaetigen-Seite (seit
   dem 2026-09-14) und ist mit ihr hierher gewandert; die fuer den
   Mieterschritt ist am selben Tag dazugekommen (ADR 0201). */
/**
 * Wohin es nach dem Upload geht: Objekt, Mieter oder gleich der Abschluss.
 *
 * Die Reihenfolge der Zeilen **ist** die Regel, wie in `naechsterSchritt` am
 * Server: der erste Schritt, an dem noch etwas einzuholen ist, gewinnt. Steht
 * alles, bleibt der Abschluss - und der ist kein uebersprungener Schritt,
 * sondern das Ziel.
 *
 * Rein und ohne Zustand, damit die Regel an einer Stelle steht und von zwei
 * Aufrufern geteilt werden kann: dem Ausgang aus dem Upload und dem
 * Weiter-Knopf der Objektmaske. → ADR 0198, ADR 0201
 */
export function naechsterSchrittNachUpload(
  objekte: Objekt[] | null,
  abgleiche: Map<string, Feldabgleich>,
): string {
  if (!haeuserVollstaendig(objekte)) return "/einrichtung/objekt";
  /* Zwei Fragen, und beide muessen mit ja beantwortet sein: stehen die
     Angaben da (ADR 0201), und kann man ihnen trauen (ADR 0202). */
  if (!mietverhaeltnisseVollstaendig(objekte)) return "/einrichtung/mietverhaeltnisse";
  if (!mietverhaeltnisseKlar(objekte, abgleiche)) return "/einrichtung/mietverhaeltnisse";
  return "/einrichtung/abschluss";
}

/**
 * Die Feldabgleiche zu allen Blaettern im Bestand, nach Belegkennung.
 *
 * Je Blatt ein Aufruf, nebeneinander. Ein misslungener faellt **aus** der
 * Karte heraus und nicht als leerer Abgleich hinein: `mietverhaeltnisseKlar`
 * liest einen fehlenden Eintrag als "nicht feststellbar" und haelt den Schritt
 * an. Ein Netzfehler darf nicht wie eine Unbedenklichkeit aussehen.
 * → ADR 0202
 */
export async function abgleicheLaden(objekte: Objekt[] | null): Promise<Map<string, Feldabgleich>> {
  const karte = new Map<string, Feldabgleich>();
  const ids = blaetterImBestand(objekte);
  if (ids.length === 0) return karte;
  const antworten = await Promise.all(
    ids.map((id) => api().feldabgleich(id).then((a) => [id, a] as const).catch(() => null)),
  );
  for (const eintrag of antworten) if (eintrag) karte.set(eintrag[0], eintrag[1]);
  return karte;
}

export function useUploadVerlassen() {
  const router = useRouter();
  const { abschicken } = useStationAbschicken();

  return async function verlassen() {
    await abschicken("rechnung", []);
    const objekte = await api().objekteLaden().catch(() => null);
    router.push(naechsterSchrittNachUpload(objekte, await abgleicheLaden(objekte)));
  };
}

/* Die Meldung unter einer Station, wenn nicht alle Blaetter lesbar waren.
   Steht hier und nicht dreimal auf den Seiten. */
export function Leseprobleme({ probleme }: { probleme: string[] }) {
  if (probleme.length === 0) return null;
  return (
    <div role="alert" className="mt-a4 flex items-start gap-a2 text-klein text-red">
      <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
      <div>
        {probleme.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {/* Der Satz passt nur, wenn einzelne Dateien nicht lesbar waren. Ging
            das Abschicken selbst schief, ist nichts gelesen (2026-10-04). */}
        {probleme.some((p) => p !== ABSCHICKEN_GESCHEITERT) ? (
          <p className="mt-a1 text-text/70">
            Die übrigen Dateien sind gelesen. „Weiter“ versucht nur diese noch einmal.
          </p>
        ) : (
          <p className="mt-a1 text-text/70">Bitte drücken Sie noch einmal auf „Weiter“.</p>
        )}
      </div>
    </div>
  );
}
