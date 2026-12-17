"use client";

/* ===========================================================================
   Der Feldabgleich eines Dokuments: was gelesen wurde, was daraus wurde.

   Seit ADR 0173 haelt der Server bei jeder Uebernahme je Feld fest, was das
   Modell gelesen hat, was dem Vermieter vorgelegt wurde, was er uebernommen
   hat, wie sicher das Feld gelesen war und wo es auf dem Blatt steht. Dieser
   Baustein zeigt das nach der Uebernahme auf der Dokumentseite: das Blatt
   links mit einem Rahmen je Feld, die Zeilen rechts.

   Er entscheidet nichts und rechnet nichts (ADR 0045). Die Werte kommen als
   Text in der Form des Vorschlags -- Cent, Hundertstel, JJJJ-MM-TT -- und
   werden hier nur formatiert. Ohne Uebernahme gibt es keine Zeilen, und dann
   steht der Abschnitt gar nicht da: ein leerer Abschnitt "Abgleich" sagt
   nichts und kostet einen Blick.
   =========================================================================== */

import { useEffect, useState, type ReactNode } from "react";
import { Abschnitt, Hinweis } from "@/components/schale";
import { Blattansicht, useBlatt, SCHWELLE_KLAR, type Lesezustand, type Rahmen } from "@/components/blattpruefer";
import { api, ApiFehler, kostenart, type Feldabgleichzeile } from "@/app/anbindung";
import { betragEur } from "@/app/anbindung/format";
import { Klarzeile } from "@/components/klarzeile";
import { EINHEIT_BESCHRIFTUNG } from "@/app/texte/einheit";

/* Wie ein Feld heisst, wenn ein Mensch es liest. Dieselben Beschriftungen
   wie auf den Pruefbildschirmen; ein Feld, das hier fehlt, zeigt seinen
   Namen aus dem Vorschlag. */
const BESCHRIFTUNG: Record<string, string> = {
  objekt_strasse: "Straße",
  objekt_hausnummer: "Hausnummer",
  objekt_plz: "Postleitzahl",
  objekt_ort: "Ort",
  einheit_bezeichnung: EINHEIT_BESCHRIFTUNG,
  zimmer: "Zimmer",
  wohnflaeche_hundertstel: "Wohnfläche",
  nutzungsart: "Nutzung",
  beginn: "Mietbeginn",
  ende: "Mietende",
  kaltmiete_cent: "Kaltmiete je Monat",
  kaution_cent: "Kaution",
  vorauszahlung_betriebskosten_cent: "Vorauszahlung Betriebskosten",
  vorauszahlung_heizkosten_cent: "Vorauszahlung Heizkosten",
  mieter_vorname: "Vorname des Mieters",
  mieter_nachname: "Nachname des Mieters",
  mieter_iban: "IBAN des Mieters",
  mieter_email: "E-Mail des Mieters",
  mieter_telefon: "Telefon des Mieters",
  personenzahl_bei_einzug: "Personen bei Einzug",
  zeitraum_von: "Abrechnungszeitraum von",
  zeitraum_bis: "Abrechnungszeitraum bis",
  lieferant: "Lieferant",
  rechnungsnummer: "Rechnungsnummer",
  rechnungsdatum: "Rechnungsdatum",
  bruttobetrag_cent: "Gesamtbetrag",
  nettobetrag_cent: "Nettobetrag",
};

/* Der Name eines Feldes. Die weiteren Mieter kommen seit ADR 0223 als
   `mieter.2.vorname`, `mieter.2.nachname` usw.; ohne diese Regel stuende auf
   der Dokumentseite der rohe Schluessel (#467). */
export function beschriftung(feld: string): string {
  const mieter = /^mieter\.(\d+)\.(vorname|nachname)$/.exec(feld);
  if (mieter) return `${mieter[2] === "vorname" ? "Vorname" : "Nachname"} des ${mieter[1]}. Mieters`;
  /* Die Kostenzeilen einer Rechnung (ADR 0261, Punkt 8). Ohne diese Regel
     stand `position.1.kostenart_code` auf dem Bildschirm (Issue #791). */
  const zeile = /^position\.(\d+)\.(kostenart_code|betrag_cent)$/.exec(feld);
  if (zeile) return `${zeile[2] === "kostenart_code" ? "Kostenart" : "Betrag"} der Zeile ${zeile[1]}`;
  return BESCHRIFTUNG[feld] ?? feld;
}

/* Ob eine Zeile auf dem Bildschirm steht. Der Nettobetrag einer Rechnung
   nicht: die Maske hat kein Feld dafuer und schickt ihn immer leer, und der
   Server zaehlte das als "von Ihnen gelöscht" (Issue #791). Bis er ihn nicht
   mehr vergleicht, laesst die Anzeige ihn weg. Exportiert fuer den Test. */
export function zeileZeigen(z: Pick<Feldabgleichzeile, "feld" | "eingegeben">): boolean {
  return !(z.feld === "nettobetrag_cent" && z.eingegeben === null);
}

/* Was unter dem Wert steht, wenn er nicht so uebernommen wurde, wie er
   gelesen war. Bei "bestaetigt" steht nichts: das ist der Normalfall, und bis
   zum 2026-10-05 stand er an jeder Zeile ("uebernommen wie gelesen") und
   machte die Ausnahme unsichtbar. */
export function abweichung(z: Pick<Feldabgleichzeile, "feld" | "ausgang" | "gelesen" | "eingegeben">): string | null {
  switch (z.ausgang) {
    case "bestaetigt":
      return null;
    case "korrigiert":
      /* Der Server vergleicht mit dem, was vorgelegt war, nicht mit dem, was
         gelesen war (lib/server/feldabgleich.ts:170-173, lib/beleg/abgleich.ts:104):
         las das Modell "garage", legte der Bildschirm "wohnen" vor, und wer
         "garage" eintraegt, hat "berichtigt" -- gegenueber dem Vorgelegten.
         Zeigt die Zeile denselben Text wie gelesen, gibt es nichts zu sagen. */
      if (lesbar(z.feld, z.gelesen) === lesbar(z.feld, z.eingegeben)) return null;
      return `Gelesen war ${lesbar(z.feld, z.gelesen)}, von Ihnen berichtigt.`;
    case "ergaenzt":
      return "Nicht gelesen, von Ihnen ergänzt.";
    case "geleert":
      /* Eine Kostenzeile fehlt auch, wenn die Maske sie ohne Kostenart beim
         Speichern weglaesst; "gelöscht" behauptet dann zu viel (#791). */
      return z.feld.startsWith("position.")
        ? `Gelesen war ${lesbar(z.feld, z.gelesen)}, nicht übernommen.`
        : `Gelesen war ${lesbar(z.feld, z.gelesen)}, von Ihnen gelöscht.`;
  }
}

/* Ein Wert in der Form des Vorschlags, lesbar gemacht. Der Feldname sagt,
   welche Form es ist: `_cent` ist ein Betrag, `_hundertstel` eine Flaeche
   oder eine Personenzahl in Hundertsteln. `personenzahl_bei_einzug` traegt
   die Endung nicht und ist trotzdem in Hundertsteln abgelegt -- der Server
   vergleicht in der Form des Rumpfes (lib/server/feldabgleich.ts). */
export function lesbar(feld: string, wert: string | null): string {
  if (wert === null) return "—";
  /* Eine Kostenart: eingegeben ist der Code aus dem Katalog, gelesen der
     Wortlaut der Zeile. Ein Code wird zur Bezeichnung (Issue #791). */
  if (feld.endsWith(".kostenart_code")) return kostenart(wert)?.bezeichnung ?? wert;
  if (feld.endsWith("_cent")) {
    const cent = Number(wert);
    return Number.isInteger(cent) ? betragEur(cent) : wert;
  }
  if (feld.endsWith("_hundertstel") || feld === "personenzahl_bei_einzug") {
    const h = Number(wert);
    if (!Number.isInteger(h)) return wert;
    const text = (h / 100).toFixed(2).replace(".", ",");
    return feld === "personenzahl_bei_einzug" ? text.replace(/,00$/, "") : `${text} m²`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(wert)) {
    const [j, m, t] = wert.split("-");
    return `${t}.${m}.${j}`;
  }
  return wert;
}

/* Der Lesezustand einer Zeile, mit derselben Schwelle wie auf dem
   Pruefbildschirm: die Sicherheit des ganzen Blockes, wenn es einen gibt,
   sonst die des Feldes. Ohne Aussage bleibt es bei "ohne_aussage". */
function zustandVon(z: Feldabgleichzeile): Lesezustand {
  if (z.gelesen === null) return "nicht_gefunden";
  const massgeblich = z.fundstelle?.sicherheit ?? z.sicherheit;
  if (massgeblich === null) return z.verankert ? "klar" : "ohne_aussage";
  return massgeblich >= SCHWELLE_KLAR ? "klar" : "schwach";
}

export function Feldabgleichansicht({
  belegId,
  /* Wie das Dokument im Alt-Text heisst: "des Vertrags", "der Abrechnung". */
  dokument = "des Dokuments",
  /* Und wie es im Satz zu den fehlenden Angaben heisst: "im Mietvertrag", "in der Abrechnung". */
  im = "im Dokument",
  onGeladen,
  onBearbeiten,
  fuss,
  zusatzRahmen = [],
  zusatzAktiv = null,
}: {
  belegId: string;
  /* Rahmen von aussen, etwa der Nachtrag einer nachgereichten Seite (ADR
     0435, #1379). Ist einer davon gewaehlt (`zusatzAktiv`), gilt er. */
  zusatzRahmen?: Rahmen[];
  zusatzAktiv?: string | null;
  /* Was unter den Angaben steht, etwa "Dokument entfernen" (2026-10-07). */
  fuss?: ReactNode;
  /* Wohin der Stift an jeder Zeile fuehrt: dorthin, wo die Werte heute
     leben (Mietverhaeltnis, Umlagepraxis, Rechnung). Ohne: kein Stift. */
  onBearbeiten?: () => void;
  dokument?: string;
  im?: string;
  /* Sagt der Seite, ob der Baustein steht und damit sein eigenes Blatt
     zeigt. Die Belegseite zeigt das Blatt sonst selbst neben der Maske
     (Issue #360) und stuende damit doppelt da. Bei einem Fehler: false. */
  onGeladen?: (zeigtBlatt: boolean) => void;
}) {
  const [zeilen, setZeilen] = useState<Feldabgleichzeile[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [aktiv, setAktiv] = useState<string | null>(null);
  /** Was ein Klick festgehalten hat. Ueberlebt das Verlassen mit der Maus. */
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [seite, setSeite] = useState(1);
  const { blatt, blattfehler, neuLaden } = useBlatt(belegId, zeilen !== null && zeilen.length > 0);

  useEffect(() => {
    let lebt = true;
    api()
      .feldabgleich(belegId)
      .then((a) => {
        if (!lebt) return;
        setZeilen(a.zeilen);
        onGeladen?.(a.zeilen.length > 0);
      })
      .catch((f: unknown) => {
        if (!lebt) return;
        setFehler(f instanceof ApiFehler ? f.message : "Der Abgleich konnte nicht geladen werden.");
        onGeladen?.(false);
      });
    return () => {
      lebt = false;
    };
    // onGeladen absichtlich nicht als Abhaengigkeit: eine neue Funktion je
    // Zeichnen der Seite soll den Abgleich nicht erneut holen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [belegId]);

  if (fehler) {
    return (
      <Hinweis art="fehler" titel="Abgleich" className="mt-a5">
        {fehler}
      </Hinweis>
    );
  }
  if (zeilen === null || zeilen.length === 0) return null;

  /* Mehrere Uebernahmen desselben Dokuments legen mehrere Abgleiche an. Es
     zaehlt der juengste: die Zeilen sind aelteste zuerst sortiert, die letzte
     Uebernahme steht also am Ende. Genommen wird alles ab dem ersten Feld,
     das ein zweites Mal vorkommt, von hinten gerechnet. */
  const juengste = (() => {
    const gesehen = new Set<string>();
    const raus: Feldabgleichzeile[] = [];
    for (let i = zeilen.length - 1; i >= 0; i -= 1) {
      if (gesehen.has(zeilen[i].feld)) break;
      gesehen.add(zeilen[i].feld);
      raus.unshift(zeilen[i]);
    }
    return raus.filter(zeileZeigen);
  })();

  const berichtigt = juengste.filter((z) => z.ausgang !== "bestaetigt").length;
  /* Was weder gelesen noch eingetragen wurde, bekommt keine eigene Zeile,
     sondern steht gesammelt am Ende. Bis zum 2026-10-05 hatte jedes solche
     Feld drei Zeilen mit "—", "—" und "nicht gefunden". */
  const leer = (z: Feldabgleichzeile) => z.gelesen === null && z.eingegeben === null;
  const gezeigt = juengste.filter((z) => !leer(z));
  const fehlend = juengste.filter(leer);
  const rahmen: Rahmen[] = juengste
    .filter((z) => z.fundstelle)
    .map((z) => ({
      schluessel: z.feld,
      beschriftung: beschriftung(z.feld),
      seite: z.fundstelle!.seite,
      kasten: z.fundstelle!.kasten,
      zustand: zustandVon(z),
    }));

  function zeige(z: Feldabgleichzeile) {
    setAktiv(z.feld);
    /* Ein Klick haelt fest, ein Zeigen nicht. Bis zur Durchsicht von #336 gab
       es nur `aktiv`, und `onMouseLeave` raeumte es auch dann weg, wenn die
       Zeile vorher angeklickt worden war -- der Rahmen sprang also genau dann
       vom Blatt, wenn man mit der Maus hinueberfuhr, um ihn anzusehen. Der
       Klick war damit fuer die Maus wirkungslos. */
    setGewaehlt(z.feld);
    if (z.fundstelle) setSeite(z.fundstelle.seite);
  }

  return (
    <Abschnitt
      titel="Gelesen und übernommen"
      hilfe={
        berichtigt === 0
          ? "Alles so übernommen, wie es gelesen wurde."
          : `${berichtigt} ${berichtigt === 1 ? "Angabe" : "Angaben"} bei der Übernahme geändert, der Rest so, wie gelesen.`
      }
      info="Je Angabe steht hier, was Sie übernommen haben. Weicht es von dem ab, was im Dokument gelesen wurde, steht das Gelesene darunter. Ein Rahmen im Dokument zeigt, woher die Angabe kommt; seine Farbe, wie sicher sie zu lesen war."
      className="mt-a5"
    >
      <div className="pruefraster grid gap-a5 lg:grid-cols-2">
        <div>
          <Blattansicht
            ansicht={blatt}
            fehler={blattfehler}
            rahmen={zusatzRahmen.length > 0 ? [...rahmen, ...zusatzRahmen] : rahmen}
            aktiv={zusatzAktiv ?? aktiv}
            onAktiv={setAktiv}
            seite={seite}
            onSeite={setSeite}
            dokument={dokument}
            onNeuLaden={neuLaden}
          />
        </div>
        {/* Je Angabe eine fertige Zeile mit Haken und Stift, paarweise
            nebeneinander, wo die Spalte breit genug ist (ADR 0306). Bis zum
            2026-10-06 eine Liste mit dem Namen links und dem Wert rechts.
            Davor stand jeder Wert zweimal da, als "Gelesen" und
            "Uebernommen" (Rueckmeldung von Nico am 2026-10-05: "Alles steht
            doppelt"). Der gelesene Wert erscheint nur, wo er abweicht. Wie
            sicher eine Stelle gelesen war, zeigt die Farbe ihres Rahmens im
            Dokument. Ein Klick auf die Zeile zeigt die Stelle. */}
        <div className="@container">
          <ul className="m-0 grid list-none gap-x-a5 p-0 @[26rem]:grid-cols-2">
            {gezeigt.map((z) => {
              const ist = gewaehlt === z.feld || aktiv === z.feld;
              const anders = abweichung(z);
              return (
                <li
                  key={z.id}
                  className={
                    "border-b border-beige-32 py-a3 px-a2 -mx-a2 uebergang-bedien " +
                    (ist ? "bg-navy-08" : z.fundstelle ? "cursor-pointer hover:bg-beige-08" : "")
                  }
                  onMouseEnter={() => setAktiv(z.feld)}
                  /* Mit der Tastatur erreichbar, wo es eine Stelle zu zeigen
                     gibt: bis zum 2026-10-06 war der Name dafuer ein Knopf. */
                  tabIndex={z.fundstelle ? 0 : undefined}
                  /* Klick und Fokus halten fest und blaettern, seit "Seite N"
                     an der Lesemarke weggefallen ist (2026-10-02). */
                  onFocus={() => zeige(z)}
                  onClick={() => zeige(z)}
                  onMouseLeave={() => setAktiv((a) => (a === z.feld ? null : a))}
                >
                  <Klarzeile
                    beschriftung={beschriftung(z.feld)}
                    /* Kein Haken an einem Gedankenstrich (2026-10-02). */
                    wert={z.eingegeben === null ? null : lesbar(z.feld, z.eingegeben)}
                    bestaetigt
                    onBearbeiten={onBearbeiten}
                  />
                  {anders ? <p className="mt-a1 text-klein text-text/60">{anders}</p> : null}
                </li>
              );
            })}
          </ul>
          {fehlend.length > 0 ? (
            <p className="mt-a3 text-klein text-text/60">
              Nicht {im} gefunden: {fehlend.map((z) => beschriftung(z.feld)).join(", ")}.
            </p>
          ) : null}
          {fuss ? <div className="mt-a4">{fuss}</div> : null}
        </div>
      </div>
    </Abschnitt>
  );
}
