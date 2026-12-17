"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Hinweis } from "@/components/schale";
import { Knopf, Textknopf, Textverweis, Verweisknopf } from "@/components/knopf";
import { zeichenFlaeche } from "@/components/umsatzliste";
import { IconKreuz, IconPfeilLinks, IconUhr, VollBeleg, VollHaken, VollKreuz, VollPerson, VollWolke } from "@/components/icons";
import { api, ApiFehler, kostenart, type Pruefung, type Vollstaendigkeitsquelle } from "@/app/anbindung";
import { anzahl, betragEur, datum, jahr as jahrAus } from "@/app/anbindung/format";
import { Feld, Info, Liste } from "@/components/feld";
import { KEINE_KOSTENFRAGEN, KOSTENFRAGEN_BEANTWORTET, fragenFuerSpaeter, hochgeladenNochPruefen, kostenfragen, rechnungenPruefenPfad } from "@/app/texte/pruefenseite";
import { rechnungsname } from "@/app/texte/abrechnungshinweise";
import type { Zahlungsmonatszeile } from "@/components/hindernisbuendel";
import { ZAHLUNGSFRAGE_TEXT, monatText } from "@/components/zahlungsfrage";
import { Vorauszahlungshinweis } from "@/components/mietverhaeltnisse-erfassung";
import { tasteGehoertAnderem } from "@/components/taste-unter-fenster";
import { ohneKopie } from "@/components/upload";
import { mitRueckziel } from "@/app/rueckziel";

/* ===========================================================================
   Die Fragen zu den Kosten im Schritt „Kosten“ des Abrechnungslaufs.

   Bis zum 2026-11-09 standen sie im Schritt „Prüfen“ und erschienen dort erst,
   wenn nichts mehr das Rechnen anhielt: unter „Alles da, es kann gerechnet
   werden“ kamen dann noch „4 Fragen zu den Kosten“ (Nico: „Das bricht das
   Vertrauen des Users“). Sie halten nichts an und gehoeren zu den Kosten.
   Seit dem 2026-11-09 (Nico, Fassung „Fragen oben“) stehen sie oben im
   Schritt als ein Kasten: je Art eine Zeile, ein „Durchgehen“ fuer alle.
   Die Tabelle der Kosten und die Zahlungen sind darunter zugeklappt.
   =========================================================================== */

/* Womit verglichen wurde, in der Rangfolge des Vertrags (ADR 0097): die
   bestaetigte Praxis des Hauses, sonst das Vorjahr, sonst der Katalog. Als
   Record, damit eine vierte Quelle ohne Satz ein Uebersetzerfehler ist. */
const QUELLE_TEXT: Record<Vollstaendigkeitsquelle, string> = {
  praxis:
    "Verglichen mit der Umlagepraxis, die Sie für dieses Objekt bestätigt haben. Berichtigen "
    + "lässt sie sich beim Objekt unter „Umlagepraxis“.",
  vorjahr: "Verglichen mit den Kostenarten des Vorjahres. Das warnt und sperrt nicht.",
  katalog:
    "Kein Vorjahr vorhanden, verglichen mit dem Katalog der Betriebskostenverordnung. Das ist "
    + "ein Anhalt, keine Vorgabe, und sperrt nicht.",
};

const name = (k: string) => kostenart(k)?.bezeichnung ?? k;

export function Kostenfragen({
  abrechnungId,
  pruefung: p,
  zahlungen,
  onNeu,
  zusatz,
  className = "",
}: {
  abrechnungId: string;
  pruefung: Pruefung;
  /* Die Rechnungen mit „Wann bezahlt?“, je mit ihren Monaten
     (`useZahlungszeilen`); null, solange sie laden. */
  zahlungen: Zahlungsmonatszeile[] | null;
  /* Der neue Stand der Pruefung nach einer Antwort (der Setter der Seite). */
  onNeu: Dispatch<SetStateAction<Pruefung | null>>;
  /* Was sonst zu den Fragen gehoert und eigene Knoepfe hat: die
     Doppelbefunde (components/doppelbefunde.tsx). */
  zusatz?: React.ReactNode;
  className?: string;
}) {
  const [durchgang, setDurchgang] = useState<Durchgangskarte[] | null>(null);
  const [bestaetigteOffen, setBestaetigteOffen] = useState(false);
  /* Was in diesem Besuch beantwortet ist, der Server aber noch fragt: eine
     hochgeladene Rechnung zaehlt erst geprueft. Ohne das kam nach dem
     Durchgang derselbe Kasten wieder, ohne jedes Erfolgsgefuehl (Nico,
     2026-11-10). Schluessel: die Kostenart. „Eingetragene behalten“ haelt
     seit #1626 der Server (ADR 0488) und steht hier nicht mehr. */
  /* Gemerkt im Tab, je Abrechnung (Nico, 2026-11-10: nach dem Neuladen
     standen beide Fragen wieder da). Die Fragen stehen erst, wenn die
     Pruefung im Browser geladen ist, deshalb liest der erste Zustand den
     Speicher gleich. Ohne Speicher - ein privates Fenster, ein anderer Tab -
     gilt es nur fuer diesen Besuch. */
  const merkschluessel = `kostenfragen:${abrechnungId}`;
  const [gemerkt, setGemerkt] = useState<Merkzettel>(() => merkzettelLesen(merkschluessel));
  const beantwortet = new Map(gemerkt.beantwortet);
  const durchgegangen = gemerkt.durchgegangen;
  function merkzettelSetzen(aendern: (m: Merkzettel) => Merkzettel) {
    setGemerkt((m) => {
      const neu = aendern(m);
      try {
        sessionStorage.setItem(merkschluessel, JSON.stringify(neu));
      } catch {
        /* ohne Speicher nur dieser Besuch */
      }
      return neu;
    });
  }
  const [fehler, setFehler] = useState<string | null>(null);
  const kette = useRef<Promise<void>>(Promise.resolve());
  /* Die Antwort des Servers gilt nur, wenn kein Speichern mehr nach ihr
     kommt; sonst sprang ein zweites „Gab es nicht“ zurueck (wie bisher im
     Schritt „Prüfen“, 2026-09-30). */
  const unterwegs = useRef(0);
  const objektId = abrechnungId.split(":")[0] ?? "";

  /* „Gab es nicht“ sofort zeigen, dann speichern, der Reihe nach. Die
     Antwort des Servers ist der Stand; scheitert der Aufruf, wird neu
     geladen statt geraten (wie bisher im Schritt „Prüfen“). */
  function lueckeSetzen(k: string, bestaetigt: boolean) {
    setFehler(null);
    onNeu((x) => x && {
      ...x,
      vollstaendigkeit: {
        ...x.vollstaendigkeit,
        bestaetigt: bestaetigt
          ? [...x.vollstaendigkeit.bestaetigt.filter((b) => b !== k), k]
          : x.vollstaendigkeit.bestaetigt.filter((b) => b !== k),
      },
    });
    unterwegs.current += 1;
    kette.current = kette.current.then(async () => {
      try {
        const antwort = await api().abrechnungLueckeSetzen(abrechnungId, k, bestaetigt);
        if (unterwegs.current === 1) onNeu(antwort);
      } catch (e: unknown) {
        setFehler(e instanceof ApiFehler ? e.message : "Die Änderung konnte nicht gespeichert werden.");
        try {
          onNeu(await api().abrechnungPruefungLaden(abrechnungId));
        } catch {
          /* Der Stand von vorhin bleibt stehen; der Fehler steht darueber. */
        }
      } finally {
        unterwegs.current -= 1;
      }
    });
  }

  /* „Eingetragene behalten“ speichern (ADR 0488, #1626), der Reihe nach
     wie „Gab es nicht“. Die Karte bleibt im offenen Durchgang stehen: er
     arbeitet auf seiner eigenen Reihe, und die Liste bildet sich erst mit
     der Antwort des Servers neu. `false` nimmt es mit „Zurück“ zurueck. */
  function vorauszahlungBehalten(mietverhaeltnisId: string, behalten: boolean) {
    setFehler(null);
    unterwegs.current += 1;
    kette.current = kette.current.then(async () => {
      try {
        const antwort = await api().abrechnungVorauszahlungBehalten(abrechnungId, mietverhaeltnisId, behalten);
        if (unterwegs.current === 1) onNeu(antwort);
      } catch (e: unknown) {
        setFehler(e instanceof ApiFehler ? e.message : "Die Änderung konnte nicht gespeichert werden.");
        try {
          onNeu(await api().abrechnungPruefungLaden(abrechnungId));
        } catch {
          /* Der Stand von vorhin bleibt stehen; der Fehler steht darueber. */
        }
      } finally {
        unterwegs.current -= 1;
      }
    });
  }

  /* Nach dem Durchgang neu laden: eine eingetragene Zahlung oder eine
     hochgeladene Rechnung aendert, was der Server fragt. */
  async function schliessen() {
    setDurchgang(null);
    merkzettelSetzen((m) => ({ ...m, durchgegangen: true }));
    await kette.current;
    try {
      onNeu(await api().abrechnungPruefungLaden(abrechnungId));
    } catch {
      /* Der Stand von vorhin bleibt stehen. */
    }
  }

  const bestaetigt = p.vollstaendigkeit.fehlend.filter((k) => p.vollstaendigkeit.bestaetigt.includes(k));
  const offeneLuecken = p.vollstaendigkeit.fehlend.filter((k) => !p.vollstaendigkeit.bestaetigt.includes(k));
  const vorauszahlungen = p.mietverhaeltnisse.filter((m) => m.vorauszahlung_vergleich);
  const wannBezahlt = zahlungen ?? [];
  /* Eine Reihe fuer alle Fragen, ein „Durchgehen“ (Nico, 2026-11-09): die
     Kostenarten ohne Rechnung, wann Rechnungen bezahlt wurden, und die
     abweichenden Vorauszahlungen. */
  const reihe: Durchgangskarte[] = [
    ...offeneLuecken.filter((code) => !beantwortet.has(code)).map((code) => ({ art: "kostenart" as const, code })),
    ...wannBezahlt.map((zeile) => ({ art: "zahlung" as const, zeile })),
    ...vorauszahlungen.map((m) => ({ art: "vorauszahlung" as const, mv: m })),
  ];
  /* Nur die, nach denen der Server noch fragt: ist die Rechnung geprueft,
     faellt sie hier von selbst heraus. */
  /* Nach dem Durchgang ist nur noch Zurueckgelegtes offen: dann „für
     später“ und ein Knopf, der genau diese Fragen oeffnet. */
  const spaeterSet = new Set(gemerkt.spaeter);
  const nurSpaeter = durchgegangen && reihe.length > 0 && reihe.every((k) => spaeterSet.has(kartenschluessel(k)));
  function spaeterSetzen(schluessel: string, ja: boolean) {
    merkzettelSetzen((m) => ({ ...m, spaeter: ja ? [...m.spaeter.filter((x) => x !== schluessel), schluessel] : m.spaeter.filter((x) => x !== schluessel) }));
  }
  const nochPruefen = offeneLuecken.filter((code) => beantwortet.get(code) === "hochgeladen").length;
  function merken(schluessel: string, was: "hochgeladen" | null) {
    merkzettelSetzen((m) => {
      const neu = new Map(m.beantwortet);
      if (was) neu.set(schluessel, was);
      else neu.delete(schluessel);
      return { ...m, beantwortet: [...neu] };
    });
  }

  return (
    <div className={className}>
      {fehler ? (
        <Hinweis art="fehler" titel="Nicht gespeichert" className="mb-a3">
          {fehler}
        </Hinweis>
      ) : null}
      {durchgang ? (
        <Kostendurchgang
          reihe={durchgang}
          objektPfad={`/objekte/${encodeURIComponent(objektId)}`}
          jahr={jahrAus(p.zeitraum_von)}
          objektId={objektId}
          vergleich={QUELLE_TEXT[p.vollstaendigkeit.quelle]}
          onGabEsNicht={(k) => lueckeSetzen(k, true)}
          onGabEsDoch={(k) => lueckeSetzen(k, false)}
          onMerken={merken}
          onBehalten={vorauszahlungBehalten}
          onSpaeter={spaeterSetzen}
          onSchliessen={() => void schliessen()}
        />
      ) : (
        /* Dieselbe Glaskarte wie die Klappzeilen darunter (Nico, 2026-11-10:
           „die Kästen sehen verschieden aus“, dann Variante B: Glasflaeche
           statt Haarlinie), gleiche Hoehe und Einrueckung. */
        <div className="flex min-h-[56px] flex-col justify-center glas rounded-[var(--radius-behaelter)] px-a4 py-a2">
          {/* Erst zaehlen, wenn auch die Zahlungen da sind: vorher stand
              kurz „4 Fragen“ und sprang dann auf „7“ (2026-11-10). */}
          {zahlungen === null ? (
            <p className="text-fliess text-text/60">Fragen zu den Kosten werden geladen …</p>
          ) : nurSpaeter ? (
            <div className="flex flex-wrap items-center gap-x-a3 gap-y-a2">
              <span aria-hidden="true" className="grid size-[32px] shrink-0 place-items-center rounded-full bg-beige-16 text-text/75">
                <IconUhr groesse={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-fliess font-medium text-text">{fragenFuerSpaeter(reihe.length)}</p>
                <p className="truncate text-klein text-text/60">{reihe.map(kartenname).join(" · ")}</p>
              </div>
              <Knopf groesse="klein" className="px-a3 text-klein" onClick={() => setDurchgang(reihe)}>
                Jetzt beantworten
              </Knopf>
            </div>
          ) : reihe.length > 0 ? (
            <>
              {/* Ein Satz und ein Knopf (Nico, 2026-11-09: „B ist besser ohne
                  Unterschrift“). Bis dahin stand je Art eine Zeile darunter,
                  mit den ersten Namen; das las sich wie drei zufaellige
                  Fragen. Was gefragt wird, zeigt der Durchgang. */}
              <div className="flex flex-wrap items-center justify-between gap-x-a3 gap-y-a2">
                <p className="text-fliess font-medium text-text">{kostenfragen(reihe.length)}</p>
                <Knopf groesse="klein" className="px-a3 text-klein" onClick={() => setDurchgang(reihe)}>
                  Durchgehen
                </Knopf>
              </div>
            </>
          ) : (
            /* Erfolg: ein gruener Kreis mit Haken, wie am Ende des
               Durchgangs. Liegt eine hochgeladene Rechnung noch ungeprueft,
               steht der Weg dahin darunter. */
            <div className="flex flex-wrap items-center gap-x-a3 gap-y-a2">
              <span aria-hidden="true" className={`grid size-[32px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.gruen}`}>
                <VollHaken groesse={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-fliess font-medium text-text">{durchgegangen ? KOSTENFRAGEN_BEANTWORTET : KEINE_KOSTENFRAGEN}</p>
                {nochPruefen > 0 ? <p className="text-klein text-text/60">{hochgeladenNochPruefen(nochPruefen)}</p> : null}
              </div>
              {nochPruefen > 0 ? (
                <Verweisknopf href={rechnungenPruefenPfad(objektId)} rueckziel="hier" groesse="klein" className="px-a3 text-klein">
                  Prüfen
                </Verweisknopf>
              ) : null}
            </div>
          )}

          {zusatz}

          {/* Was „gab es nicht“ heisst, bleibt zuruecknehmbar: klein darunter,
              die Namen erst mit „Ändern“. */}
          {bestaetigt.length > 0 ? (
            <ul className="mt-a2 flex flex-col border-t border-beige-32 pt-a1 text-klein text-text/70">
              <li className="flex min-h-[40px] items-center gap-a2">
                <span>{`${anzahl(bestaetigt.length)} ${bestaetigt.length === 1 ? "Kostenart gab" : "Kostenarten gab"} es nicht`}</span>
                <span aria-hidden="true">·</span>
                <Textknopf className="text-klein" onClick={() => setBestaetigteOffen((o) => !o)} aria-expanded={bestaetigteOffen}>
                  {bestaetigteOffen ? "Zuklappen" : "Ändern"}
                </Textknopf>
              </li>
              {bestaetigteOffen
                ? bestaetigt.map((k) => (
                    <li key={k} className="flex min-h-[40px] items-center justify-between gap-a3 pl-a4">
                      <span className="min-w-0">{name(k)}</span>
                      <Textknopf className="shrink-0 text-klein" onClick={() => lueckeSetzen(k, false)}>
                        Zurücknehmen
                      </Textknopf>
                    </li>
                  ))
                : null}
            </ul>
          ) : null}
        </div>
      )}
    </div>
  );
}

/* ===========================================================================
   Die fehlenden Kostenarten, eine Karte nach der anderen.

   Seit dem 2026-09-30 als Frage mit zwei grossen Antworten (Rueckmeldung des
   Projektinhabers: "haesslich, muss mehr interaktiv sein"):
     Ja    oeffnet gleich hier die Dateiauswahl; die Rechnung liegt danach
           unter Belege und wird dort erfasst. Man verlaesst den Ablauf nicht.
     Nein  haelt fest "gab es nicht" (im Hintergrund gespeichert).
     Spaeter  geht weiter, ohne etwas zu sagen.
   Oben ein Balken, der sich fuellt; jede neue Karte gleitet herein
   (karte-herein, wie die Lueckenkarten). Tasten: J, N, Pfeil rechts, Esc.
   Am Ende eine Karte mit dem, was geschehen ist.

   Hochgeladen wird ohne Station und ohne Auslesen: die Datei liegt danach als
   Rechnung "zu erfassen" unter Belege, wie nach "Rechnung erfassen".
   =========================================================================== */
/* Eine Karte im Durchgang: eine Kostenart ohne gepruefte Rechnung, oder ein
   Mietverhaeltnis, dessen Vorauszahlung von der eigenen Abrechnung abweicht. */
/* Was die Seite im Tab ueber den Server hinaus weiss (siehe Kostenfragen). */
type Merkzettel = {
  beantwortet: [string, "hochgeladen"][];
  durchgegangen: boolean;
  /* Auf „Später“ gelegt: diese Fragen bleiben offen, der Kasten sagt nach
     dem Durchgang aber „für später“ statt wieder „N Fragen“ (Nico,
     2026-11-10). */
  spaeter: string[];
};

/* Der Schluessel einer Karte im Merkzettel. */
function kartenschluessel(k: Durchgangskarte): string {
  return k.art === "kostenart" ? k.code : k.art === "zahlung" ? `beleg:${k.zeile.beleg}` : `mv:${k.mv.id}`;
}

/* Wovon die Karte handelt, in einer Zeile. */
function kartenname(k: Durchgangskarte): string {
  return k.art === "kostenart" ? name(k.code) : k.art === "zahlung" ? rechnungsname(k.zeile.lieferant) : `${k.mv.einheit_bezeichnung}, ${k.mv.bezeichnung}`;
}

function merkzettelLesen(schluessel: string): Merkzettel {
  try {
    const roh = typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(schluessel);
    if (roh) {
      const m = JSON.parse(roh) as Partial<Merkzettel>;
      return {
        /* Ein „behalten“ aus der Zeit vor #1626 faellt weg: das haelt
           jetzt der Server. */
        beantwortet: (m.beantwortet ?? []).filter((x): x is [string, "hochgeladen"] => x[1] === "hochgeladen"),
        durchgegangen: m.durchgegangen === true,
        spaeter: (m.spaeter ?? []).filter((x) => typeof x === "string"),
      };
    }
  } catch {
    /* ohne Speicher oder unlesbar: leer */
  }
  return { beantwortet: [], durchgegangen: false, spaeter: [] };
}

type Antwort = "nein" | "hochgeladen" | "eingetragen" | "behalten" | "spaeter";

type Durchgangskarte =
  | { art: "kostenart"; code: string }
  | { art: "zahlung"; zeile: Zahlungsmonatszeile }
  | { art: "vorauszahlung"; mv: Pick<Pruefung["mietverhaeltnisse"][number], "id" | "einheit_bezeichnung" | "bezeichnung" | "vorauszahlung_vergleich"> };

function Kostendurchgang({
  reihe,
  objektPfad,
  jahr,
  objektId,
  vergleich,
  onGabEsNicht,
  onGabEsDoch,
  onMerken,
  onBehalten,
  onSpaeter,
  onSchliessen,
}: {
  reihe: Durchgangskarte[];
  objektPfad: string;
  jahr: string;
  objektId: string;
  /* Womit die Kostenarten verglichen wurden, im Infoknopf an der Karte. */
  vergleich?: string;
  onGabEsNicht: (kostenart: string) => void;
  /* „Zurück“ ueber ein Nein nimmt das „gab es nicht“ wieder zurueck. */
  onGabEsDoch: (kostenart: string) => void;
  /* Was beantwortet ist, der Server aber noch fragt (hochgeladen); null
     nimmt es mit „Zurück“ wieder heraus. */
  onMerken: (schluessel: string, was: "hochgeladen" | null) => void;
  /* „Eingetragene behalten“ am Server (#1626); false mit „Zurück“. */
  onBehalten: (mietverhaeltnisId: string, behalten: boolean) => void;
  /* Auf „Später“ gelegt (true) oder anders beantwortet (false). */
  onSpaeter: (schluessel: string, ja: boolean) => void;
  onSchliessen: () => void;
}) {
  const [stelle, setStelle] = useState(0);
  /* Je beantworteter Karte, was geschah - in der Reihenfolge der Karten.
     Daraus die Bilanz am Ende, und „Zurück“ weiss, was zurueckzunehmen ist
     (Nico, 2026-11-10: „falls ich was falsches eingebe kann ich nicht
     zurück“). */
  const [antworten, setAntworten] = useState<Antwort[]>([]);
  const bilanz = {
    nein: antworten.filter((a) => a === "nein").length,
    hochgeladen: antworten.filter((a) => a === "hochgeladen").length,
    eingetragen: antworten.filter((a) => a === "eingetragen").length,
    behalten: antworten.filter((a) => a === "behalten").length,
    spaeter: antworten.filter((a) => a === "spaeter").length,
  };
  const [laedt, setLaedt] = useState(false);
  const [uploadFehler, setUploadFehler] = useState<string | null>(null);
  const dateiwahl = useRef<HTMLInputElement>(null);
  const fertig = stelle >= reihe.length;
  const karte = reihe[stelle];
  const router = useRouter();
  const pfad = usePathname();
  /* Die Vorauszahlung wird am Mietverhaeltnis berichtigt, nicht hier: der
     Weg dorthin, mit Rueckweg auf diese Seite. „Eingetragene behalten“
     speichert der Server seit #1626 (ADR 0488). */
  const aendernPfad = karte?.art === "vorauszahlung"
    ? mitRueckziel(`${objektPfad}/mietverhaeltnisse?mv=${encodeURIComponent(karte.mv.id)}`, pfad)
    : null;

  function weiter(was: Antwort) {
    if (karte) onSpaeter(kartenschluessel(karte), was === "spaeter");
    setAntworten((a) => [...a.slice(0, stelle), was]);
    setUploadFehler(null);
    setStelle((x) => x + 1);
  }
  /* Eine Karte zurueck. Ein Nein wird dabei zurueckgenommen, die Karte
     fragt wieder. Eine hochgeladene Rechnung bleibt liegen (sie ist ein
     Dokument und wird unter „Dokumente“ entfernt); eine eingetragene
     Zahlung laesst sich auf der Karte neu eintragen. */
  function zurueck() {
    if (stelle === 0 || laedt) return;
    const vorige = reihe[stelle - 1];
    if (antworten[stelle - 1] === "nein" && vorige?.art === "kostenart") onGabEsDoch(vorige.code);
    if (vorige?.art === "kostenart") onMerken(vorige.code, null);
    if (antworten[stelle - 1] === "behalten" && vorige?.art === "vorauszahlung") onBehalten(vorige.mv.id, false);
    if (vorige) onSpaeter(kartenschluessel(vorige), false);
    setAntworten((a) => a.slice(0, stelle - 1));
    setUploadFehler(null);
    setStelle(stelle - 1);
  }
  function nein() {
    if (fertig || laedt) return;
    /* Bei „Wann bezahlt?“ gibt es kein Nein: gespeichert wird mit dem Knopf
       an der Karte. */
    if (karte.art === "zahlung") return;
    /* „Eingetragene behalten“: gespeichert am Server (#1626). */
    if (karte.art === "vorauszahlung") {
      onBehalten(karte.mv.id, true);
      return weiter("behalten");
    }
    if (karte.art !== "kostenart") return spaeter();
    onGabEsNicht(karte.code);
    weiter("nein");
  }
  function spaeter() {
    if (fertig || laedt) return;
    weiter("spaeter");
  }
  function ja() {
    if (fertig || laedt) return;
    if (karte.art === "zahlung") return;
    if (aendernPfad) return router.push(aendernPfad);
    dateiwahl.current?.click();
  }
  async function hochladen(datei: File | undefined) {
    if (!datei) return;
    setLaedt(true);
    setUploadFehler(null);
    try {
      /* Lag die Rechnung schon vor, geht die Kopie gleich wieder (ADR 0425);
         weiter geht es so oder so, das vorhandene Dokument ist da. */
      await ohneKopie(await api().belegHochladen(datei, undefined, objektId));
      if (karte.art === "kostenart") onMerken(karte.code, "hochgeladen");
      weiter("hochgeladen");
    } catch (e: unknown) {
      setUploadFehler(e instanceof ApiFehler ? e.message : "Die Datei konnte nicht hochgeladen werden.");
    } finally {
      setLaedt(false);
      if (dateiwahl.current) dateiwahl.current.value = "";
    }
  }

  /* Tasten, solange der Durchgang offen ist. Nicht in Eingabefeldern. Bei
     jedem Zeichnen neu angemeldet, damit sie den aktuellen Stand kennen. */
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      const ziel = e.target as HTMLElement | null;
      if (ziel && /^(INPUT|TEXTAREA|SELECT)$/.test(ziel.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      /* Liegt ein Fenster darueber, etwa die Anmeldung nach gefallener
         Sitzung, gehoeren ihm alle Tasten: Escape schloesse sonst auch den
         Durchgang, und ein N auf einem Knopf im Fenster meldete die naechste
         Kostenart als „gab es nicht“. Seit dem 2026-10-14. */
      if (tasteGehoertAnderem(e)) return;
      if (e.key === "Escape") onSchliessen();
      else if (e.key === "j" || e.key === "J") ja();
      else if (e.key === "n" || e.key === "N") nein();
      else if (e.key === "ArrowRight") spaeter();
      else if (e.key === "ArrowLeft") zurueck();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  });

  const anteil = Math.min(stelle, reihe.length) / reihe.length;

  return (
    /* overflow-hidden: die Karte gleitet von rechts herein und soll dabei
       keinen waagerechten Rollbalken aufmachen. */
    <div className="overflow-hidden rounded-[var(--radius-behaelter)]">
      <div key={stelle} className="karte-herein glas rounded-[var(--radius-behaelter)] p-a4 tablet:p-a5">
        {/* Fortschritt: ein Balken, der sich fuellt, die Zahl und das Kreuz. */}
        <div className="flex items-center gap-a3">
          {/* Zurueck links, wie das Kreuz rechts: immer an derselben Stelle,
              auf der ersten Karte ausgegraut. */}
          <button
            type="button"
            onClick={zurueck}
            disabled={stelle === 0 || laedt}
            aria-label="Zurück zur vorigen Frage"
            className="-ml-a2 grid size-[var(--groesse-klick)] shrink-0 place-items-center rounded-full text-text/60 cursor-pointer uebergang-bedien hover:bg-beige-08 hover:text-text disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <IconPfeilLinks groesse={18} />
          </button>
          <div
            className="h-[6px] flex-1 overflow-hidden rounded-full bg-beige-16"
            role="progressbar"
            aria-label="Fortschritt"
            aria-valuemin={0}
            aria-valuemax={reihe.length}
            aria-valuenow={Math.min(stelle, reihe.length)}
          >
            <div className="h-full rounded-full bg-navy uebergang-bedien" style={{ width: `${anteil * 100}%` }} />
          </div>
          <span className="shrink-0 text-klein text-text/60 zahlen">
            {fertig ? anzahl(reihe.length) : anzahl(stelle + 1)} von {anzahl(reihe.length)}
          </span>
          <button
            type="button"
            onClick={onSchliessen}
            aria-label="Durchgang schließen"
            className="-mr-a2 grid size-[var(--groesse-klick)] shrink-0 place-items-center rounded-full text-text/60 cursor-pointer uebergang-bedien hover:bg-beige-08 hover:text-text"
          >
            <IconKreuz groesse={18} />
          </button>
        </div>

        {fertig ? (
          <div className="py-a5 text-center">
            <span aria-hidden="true" className={`mx-auto grid size-[56px] place-items-center rounded-full ${zeichenFlaeche.gruen}`}>
              <VollHaken groesse={28} />
            </span>
            <h3 className="mt-a3">Durchgegangen</h3>
            <p className="mt-a1 text-text/70">
              {[
                bilanz.nein > 0 ? `${anzahl(bilanz.nein)} gab es nicht` : null,
                bilanz.hochgeladen > 0 ? `${anzahl(bilanz.hochgeladen)} hochgeladen` : null,
                bilanz.eingetragen > 0 ? `${anzahl(bilanz.eingetragen)} Zahlung${bilanz.eingetragen === 1 ? "" : "en"} eingetragen` : null,
                bilanz.behalten > 0 ? `${anzahl(bilanz.behalten)} Vorauszahlung${bilanz.behalten === 1 ? "" : "en"} behalten` : null,
                bilanz.spaeter > 0 ? `${anzahl(bilanz.spaeter)} für später` : null,
              ].filter(Boolean).join(", ")}
              .
            </p>
            {/* Hochgeladen heisst noch nicht geprueft: erst die gepruefte
                Rechnung zaehlt. Der Weg dahin steht seit dem 2026-11-04 hier
                und nicht mehr neben „Durchgehen“. */}
            {bilanz.hochgeladen > 0 ? (
              <p className="mt-a2 flex items-center gap-a2">
                <Textverweis rueckziel="hier" href={rechnungenPruefenPfad(objektId)}>Hochgeladene Rechnungen prüfen</Textverweis>
                <Info beschriftung="Wann zählen hochgeladene Rechnungen?" text="Hochgeladene Rechnungen zählen, sobald sie geprüft sind." />
              </p>
            ) : null}
            <div className="mt-a4">
              <Knopf art="primaer" onClick={onSchliessen}>
                Fertig
              </Knopf>
            </div>
          </div>
        ) : (
          <>
            {karte.art === "zahlung" ? (
              <Zahlungskarte key={karte.zeile.beleg} zeile={karte.zeile} objektId={objektId} onEingetragen={() => weiter("eingetragen")} />
            ) : karte.art === "vorauszahlung" ? (
              <>
                <div className="mt-a5 flex items-center gap-a3">
                  <span aria-hidden="true" className={`grid size-[48px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.gelb}`}>
                    <VollPerson groesse={24} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="break-words">{karte.mv.einheit_bezeichnung}, {karte.mv.bezeichnung}</h3>
                    <p className="text-text/70">Stimmt die eingetragene Vorauszahlung?</p>
                  </div>
                </div>
                <Vorauszahlungshinweis v={karte.mv.vorauszahlung_vergleich ?? null} />
                <div className="mt-a5 grid gap-a3 tablet:grid-cols-2">
                  <Antwortflaeche
                    zeichen={<VollPerson groesse={22} />}
                    titel="Ändern"
                    text="Vorauszahlung am Mietverhältnis berichtigen."
                    taste="J"
                    onClick={ja}
                  />
                  <Antwortflaeche
                    zeichen={<VollHaken groesse={22} />}
                    titel="Eingetragene behalten"
                    text="Gerechnet wird mit der eingetragenen Summe."
                    taste="N"
                    onClick={nein}
                  />
                </div>
              </>
            ) : (
              <>
            <div className="mt-a5 flex items-center gap-a3">
              <span aria-hidden="true" className={`grid size-[48px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.gelb}`}>
                <VollBeleg groesse={24} />
              </span>
              <div className="min-w-0">
                <h3 className="break-words">{name(karte.code)}</h3>
                <p className="flex items-center gap-a2 text-text/70">
                  Gab es {jahr} Kosten dafür?
                  {vergleich ? <Info beschriftung="Warum diese Frage?" text={vergleich} /> : null}
                </p>
              </div>
            </div>

            {uploadFehler ? (
              <Hinweis art="fehler" titel="Nicht hochgeladen" className="mt-a4">
                {uploadFehler}
              </Hinweis>
            ) : null}

            <input
              ref={dateiwahl}
              type="file"
              accept="application/pdf,image/*"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => hochladen(e.target.files?.[0])}
            />
            <div className="mt-a5 grid gap-a3 tablet:grid-cols-2">
              <Antwortflaeche
                zeichen={<VollWolke groesse={22} />}
                titel={laedt ? "Wird hochgeladen …" : "Ja"}
                text="Rechnung hochladen. Sie liegt danach unter „Dokumente“."
                taste="J"
                disabled={laedt}
                onClick={ja}
              />
              <Antwortflaeche
                zeichen={<VollKreuz groesse={22} />}
                titel="Nein"
                text="Gab es nicht. Die Kostenart fehlt mit Absicht."
                taste="N"
                disabled={laedt}
                onClick={nein}
              />
            </div>
              </>
            )}
            <div className="mt-a3 text-center">
              <Textknopf className="text-klein" onClick={spaeter} disabled={laedt}>
                Später entscheiden
              </Textknopf>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* „Wann bezahlt?“ als Karte im Durchgang (2026-11-09): die Rechnung, die
   Monatswahl, im Grenzmonat der Tag, und „Eintragen“. Gespeichert ueber
   dieselbe Anfrage wie die Liste beim Buendel `zahlungsmonate_fehlen`. */
function Zahlungskarte({
  zeile,
  objektId,
  onEingetragen,
}: {
  zeile: Zahlungsmonatszeile;
  objektId: string;
  onEingetragen: () => void;
}) {
  const [monat, setMonat] = useState("");
  const [tag, setTag] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const grenz = zeile.monate.find((m) => m.monat === monat)?.grenzmonat ?? false;
  const bereit = monat !== "" && (!grenz || tag !== "");
  const name = rechnungsname(zeile.lieferant);

  async function eintragen() {
    if (!bereit || laeuft) return;
    setLaeuft(true);
    setFehler(null);
    try {
      await api().zahlungsmonateSetzen(objektId, {
        antworten: [grenz ? { beleg_id: zeile.beleg, bezahlt_im_monat: monat, zahlungsdatum: tag } : { beleg_id: zeile.beleg, bezahlt_im_monat: monat }],
      });
      onEingetragen();
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Zahlung konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <>
      <div className="mt-a5 flex items-center gap-a3">
        <span aria-hidden="true" className={`grid size-[48px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.gelb}`}>
          <VollBeleg groesse={24} />
        </span>
        <div className="min-w-0">
          <h3 className="break-words">
            <Textverweis rueckziel="hier" href={`/belege/${encodeURIComponent(zeile.beleg)}`}>{name}</Textverweis>
          </h3>
          <p className="flex flex-wrap items-center gap-x-a2 text-text/70 zahlen">
            {[zeile.rechnungsdatum ? `vom ${datum(zeile.rechnungsdatum)}` : null, zeile.betrag_cent !== null ? betragEur(zeile.betrag_cent) : null].filter(Boolean).join(" · ")}
            {zeile.info ? <Info beschriftung="Warum diese Frage?" text={zeile.info} /> : null}
          </p>
        </div>
      </div>
      {zeile.monate.length === 0 ? (
        /* Ohne Monate zur Wahl bleibt der Weg zur Rechnung (oben, der Name). */
        <p className="mt-a4 text-text/70">Wann sie bezahlt wurde, tragen Sie an der Rechnung ein.</p>
      ) : (
        <div className="mt-a5 flex flex-wrap items-end gap-a3">
          <Liste
            beschriftung="Wann wurde sie bezahlt?"
            moeglichkeiten={[{ wert: "", text: "Monat wählen" }, ...zeile.monate.map((m) => ({ wert: m.monat, text: monatText(m.monat) }))]}
            value={monat}
            disabled={laeuft}
            onChange={(e) => setMonat(e.target.value)}
            className="w-[16rem] max-w-full"
          />
          {grenz ? (
            <div className="w-[16rem] max-w-full">
              <Feld
                beschriftung="Tag der Zahlung"
                info={ZAHLUNGSFRAGE_TEXT.grenzmonat}
                type="date"
                value={tag}
                disabled={laeuft}
                onChange={(e) => setTag(e.target.value)}
              />
            </div>
          ) : null}
          <Knopf art="primaer" disabled={!bereit || laeuft} onClick={() => void eintragen()}>
            {laeuft ? "Wird gespeichert …" : "Eintragen"}
          </Knopf>
        </div>
      )}
      {fehler ? (
        <Hinweis art="fehler" titel="Nicht gespeichert" className="mt-a4">
          {fehler}
        </Hinweis>
      ) : null}
    </>
  );
}

/* Eine der beiden Antworten: eine grosse Flaeche statt eines Knopfes, damit
   die Entscheidung das Wichtigste auf der Karte ist. */
function Antwortflaeche({
  zeichen,
  titel,
  text,
  taste,
  disabled,
  onClick,
}: {
  zeichen: React.ReactNode;
  titel: string;
  text: string;
  taste: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={
        "group flex w-full items-start gap-a3 rounded-[16px] border border-beige-32 bg-[var(--glas-zart)] p-a4 text-left "
        + "cursor-pointer uebergang-bedien hover:border-navy hover:bg-navy-08 active:scale-[0.99] "
        + "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy "
        + "disabled:cursor-wait disabled:opacity-60"
      }
    >
      <span aria-hidden="true" className={`grid size-[40px] shrink-0 place-items-center rounded-full ${zeichenFlaeche.voll}`}>
        {zeichen}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-h3 font-semibold">{titel}</span>
        <span className="mt-[2px] block text-klein text-text/60">{text}</span>
      </span>
      <kbd aria-hidden="true" className="hidden shrink-0 rounded-[6px] border border-beige-32 px-[6px] text-klein text-text/60 desktop:inline-block">
        {taste}
      </kbd>
    </button>
  );
}
