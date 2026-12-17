"use client";

import { useRef } from "react";
import { ortZuPostleitzahl, postleitzahlZuOrt } from "@/app/plz";
import { Abschnitt } from "./schale";
import { Feld, Liste } from "./feld";
import { Radio, Radiogruppe } from "./auswahl";
import { ordneMaengel } from "./maengel-am-feld";
import { maengelMitFeld } from "@/app/anbindung/meldung";
import {
  ApiFehler,
  REGISTER_JE_FORM,
  type Profil,
  type ProfilSpeichernAnfrage,
  type Rechtsform,
  type Gesellschaftsform,
} from "@/app/anbindung";

/* ===========================================================================
   Die Angaben zur Person - ein Baustein, weil sie an zwei Orten stehen:
   Schritt 2 der Einrichtung und der Abschnitt "Ihre Angaben" in den
   Einstellungen (ADR 0132). Bis zum 2026-09-19 gab es das Formular nur in
   der Einrichtung, und wer seine Anschrift nachtragen wollte, wurde von der
   Startseite dorthin geschickt - in einen Ablauf mit Fortschrittsleiste und
   "Weiter zu den Unterlagen".

   Der Baustein haelt keinen Zustand: die Seite besitzt die Werte und sagt,
   was sich aendert. So kann die Einrichtung ihren Entwurf im Browser fuehren
   (ADR 0104) und die Einstellungen einfach speichern. Was der Baustein
   selbst weiss, ist nur, ob der Ort von Hand getippt wurde.
   =========================================================================== */

/* Die Werte, wie das Formular sie fuehrt: alles als Text, die Rechtsform
   als Wahl. Dieselbe Form wie der Entwurf in app/einrichtung/profil/page.tsx -
   wer hier ein Feld aendert, zieht dort FASSUNG in app/entwurf.ts hoch. */
export type Profilwerte = {
  vorname: string;
  nachname: string;
  telefon: string;
  emailWeitere: string;
  /* Leer heisst "noch nicht gewaehlt" und ausdruecklich nicht
     "Privatperson". Bis zum 2026-09-23 stand die Wahl auf Privatperson, und
     darunter standen sofort alle Felder - wer die Seite betrat, sah einen
     Stapel und keine Frage. Jetzt entscheidet er zuerst, wer er ist, und der
     Rest klappt danach auf. Entscheidung des Projektinhabers. → ADR 0182 */
  rechtsform: Rechtsform | "";
  gesellschaftsname: string;
  /* Leer, bis der Vermieter waehlt. Bis zum 2026-09-24 stand hier „gbr"
     vor: der Rahmen der Liste war damit gruen, ohne dass jemand etwas
     gewaehlt hatte (Ampel, ADR 0208). Rueckmeldung des Projektinhabers. */
  gesellschaftsform: Gesellschaftsform | "";
  registernummer: string;
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
};

export const LEERES_PROFIL: Profilwerte = {
  vorname: "",
  nachname: "",
  telefon: "",
  emailWeitere: "",
  rechtsform: "",
  gesellschaftsname: "",
  gesellschaftsform: "",
  registernummer: "",
  strasse: "",
  hausnummer: "",
  plz: "",
  ort: "",
};

/* Reihenfolge nach Haeufigkeit beim Kleinvermieter, nicht alphabetisch. */
export const GESELLSCHAFTSFORMEN: { wert: Gesellschaftsform; text: string }[] = [
  { wert: "gbr", text: "GbR (nicht eingetragen)" },
  { wert: "egbr", text: "eGbR (im Gesellschaftsregister eingetragen)" },
  { wert: "erbengemeinschaft", text: "Erbengemeinschaft" },
  { wert: "weg", text: "WEG – Wohnungseigentümergemeinschaft" },
  { wert: "gmbh", text: "GmbH" },
  { wert: "gmbh_co_kg", text: "GmbH & Co. KG" },
  { wert: "ug", text: "UG (haftungsbeschränkt)" },
  { wert: "ag", text: "AG" },
  { wert: "sonstige", text: "Andere Rechtsform" },
];

/* Was gespeichert ist, als Formular. */
export function ausProfil(p: Profil): Profilwerte {
  return {
    vorname: p.vorname,
    nachname: p.nachname,
    telefon: p.telefon ?? "",
    emailWeitere: p.email_weitere ?? "",
    rechtsform: p.rechtsform,
    gesellschaftsname: p.gesellschaft?.name ?? "",
    gesellschaftsform: p.gesellschaft?.form ?? "",
    registernummer: p.gesellschaft?.registernummer ?? "",
    strasse: p.rechnungsadresse.strasse,
    hausnummer: p.rechnungsadresse.hausnummer,
    plz: p.rechnungsadresse.plz,
    ort: p.rechnungsadresse.ort,
  };
}

/* Die Felder, die einen Mangel tragen koennen. */
export type Profilfeld =
  | "vorname"
  | "nachname"
  | "rechtsform"
  | "gesellschaftsname"
  | "gesellschaftsform"
  | "strasse"
  | "hausnummer"
  | "plz"
  | "ort";

/* Was fehlt, Feld fuer Feld - eine Stelle, von der sowohl der Stern am Feld
   als auch die Sperre am Knopf als auch der Satz beim Druecken leben.

   Bis zum 2026-09-22 stand hier nur Vor- und Nachname, mit dem Vermerk "die
   Anschrift verlangt der Server und meldet, was fehlt". Das war richtig
   beschrieben und in der Sache falsch: die vier Adressfelder trugen keinen
   Stern, der Knopf liess sich druecken, und zurueck kam "Die Angaben sind
   nicht vollstaendig." ohne zu sagen, welche. Der Server ist die Wahrheit,
   aber er ist zu spaet. → lib/server/profil.ts, Funktion `maengel()` */
export function profilMaengel(w: Profilwerte): Partial<Record<Profilfeld, string>> {
  const m: Partial<Record<Profilfeld, string>> = {};
  if (w.vorname.trim() === "") m.vorname = "Der Vorname fehlt.";
  if (w.nachname.trim() === "") m.nachname = "Der Nachname fehlt.";
  if (w.rechtsform === "") {
    m.rechtsform = "Wählen Sie, ob Sie als Privatperson oder als Gesellschaft vermieten.";
  }
  if (w.rechtsform === "gesellschaft" && w.gesellschaftsname.trim() === "") {
    m.gesellschaftsname = "Der Name der Gesellschaft fehlt.";
  }
  if (w.rechtsform === "gesellschaft" && w.gesellschaftsform === "") {
    m.gesellschaftsform = "Die Rechtsform der Gesellschaft fehlt.";
  }
  if (w.strasse.trim() === "") m.strasse = "Die Straße fehlt.";
  if (w.hausnummer.trim() === "") m.hausnummer = "Die Hausnummer fehlt.";
  if (w.plz.trim() === "") m.plz = "Die Postleitzahl fehlt.";
  if (w.ort.trim() === "") m.ort = "Der Ort fehlt.";
  return m;
}

/* Welches Feld des Formulars ein Feld des Servers meint (ADR 0334, #983).
   Die Namen links sind die der Anfrage (`ProfilEingang`). Fehlt die ganze
   Anschrift oder die ganze Gesellschaft, steht der Satz am ersten Feld. */
const PROFILSTELLE: Record<string, Profilfeld> = {
  vorname: "vorname",
  nachname: "nachname",
  rechtsform: "rechtsform",
  gesellschaft: "gesellschaftsname",
  "gesellschaft.name": "gesellschaftsname",
  "gesellschaft.form": "gesellschaftsform",
  rechnungsadresse: "strasse",
  "rechnungsadresse.strasse": "strasse",
  "rechnungsadresse.hausnummer": "hausnummer",
  "rechnungsadresse.plz": "plz",
  "rechnungsadresse.ort": "ort",
};

/** Das Feld des Formulars zu einem Feld des Servers, oder null. */
export function profilstelle(teile: (string | number)[]): Profilfeld | null {
  return PROFILSTELLE[teile.join(".")] ?? null;
}

/** Die Saetze des Servers je Feld des Formulars, aus `maengel_mit_kennung`. */
export function profilfehlerVomServer(fehler: unknown): Partial<Record<Profilfeld, string>> {
  const { amFeld } = ordneMaengel(maengelMitFeld(fehler), profilstelle);
  return Object.fromEntries(Object.entries(amFeld).map(([f, saetze]) => [f, saetze.join(" ")]));
}

/* Die Reihenfolge, in der die Felder auf dem Bildschirm stehen. Wer drueckt,
   soll im ersten fehlenden landen und nicht im alphabetisch ersten. */
export const PROFILFELDER: Profilfeld[] = [
  "vorname",
  "nachname",
  "rechtsform",
  "gesellschaftsname",
  "gesellschaftsform",
  "strasse",
  "hausnummer",
  "plz",
  "ort",
];

/* Das Formular, wie der Server es nimmt. */
export function alsProfilanfrage(w: Profilwerte): ProfilSpeichernAnfrage {
  /* Laut und nicht still: `profilMaengel` haelt die Seite auf, solange die
     Wahl offen ist. Kaeme hier trotzdem eine leere Rechtsform an, waere ein
     stillschweigendes "privatperson" eine Behauptung ueber den Vermieter,
     die niemand getroffen hat - derselbe Fehler wie die vorbelegte
     Gasheizung vor ADR 0149. */
  if (w.rechtsform === "") {
    throw new Error("alsProfilanfrage ohne Rechtsform - profilMaengel haette das fangen muessen.");
  }
  const istGesellschaft = w.rechtsform === "gesellschaft";
  /* Dasselbe fuer die Form der Gesellschaft: eine stillschweigende GbR waere
     eine Behauptung, die niemand getroffen hat. */
  if (istGesellschaft && w.gesellschaftsform === "") {
    throw new Error("alsProfilanfrage ohne Gesellschaftsform - profilMaengel haette das fangen muessen.");
  }
  const form = w.gesellschaftsform === "" ? null : w.gesellschaftsform;
  const registerhinweis = form ? REGISTER_JE_FORM[form] : undefined;
  return {
    vorname: w.vorname.trim(),
    nachname: w.nachname.trim(),
    telefon: w.telefon.trim() || null,
    email_weitere: w.emailWeitere.trim() || null,
    rechtsform: w.rechtsform,
    gesellschaft: istGesellschaft
      ? {
          name: w.gesellschaftsname.trim(),
          form: form as Gesellschaftsform,
          /* Ohne Register kein Eintrag - kein leerer String, der spaeter
             als "erfasst, aber leer" missverstanden wird. */
          registernummer: registerhinweis ? w.registernummer.trim() || null : null,
        }
      : null,
    rechnungsadresse: {
      strasse: w.strasse.trim(),
      hausnummer: w.hausnummer.trim(),
      plz: w.plz.trim(),
      ort: w.ort.trim(),
    },
  };
}

export function Profilformular({
  werte,
  onAendern,
  fehler,
  feldfehler,
  knapp = false,
}: {
  werte: Profilwerte;
  onAendern: (teil: Partial<Profilwerte>) => void;
  /* Nur die Angaben, ohne die es nicht weitergeht. Die Einrichtung setzt es:
     dort zaehlt jedes Feld, das jemand ueberspringen koennte, als Huerde.
     Unter "Einstellungen" bleibt das Formular vollstaendig - dort hat der
     Vermieter Zeit und sucht gezielt, was er aendern will.

     Freiwillig ist nicht dasselbe wie kostenlos: ein Feld, das niemand
     ausfuellen muss, kostet trotzdem einen Blick und die Ueberlegung, ob es
     wichtig ist. Rueckmeldung des Projektinhabers vom 2026-09-22:
     "erzeugen aber trotzdem Aufwand. Raus damit." (ADR 0162) */
  knapp?: boolean;
  /* Ein Fehler des Servers mit Feldbezug wird an seinem Feld gezeigt; die
     Seite zeigt die uebrigen. */
  fehler: ApiFehler | null;
  /* Was die Seite selbst schon bemerkt hat, je Feld. Sie entscheidet, wann
     ein Mangel sichtbar wird - beim Verlassen des Feldes oder beim ersten
     Druck auf den Knopf -, dieser Baustein zeigt ihn nur an. Der Fehler vom
     Server hat Vorrang: er weiss Dinge, die das Formular nicht wissen kann. */
  feldfehler?: Partial<Record<Profilfeld, string>>;
}) {
  /* Der Ort wird nur gefuellt, solange ihn niemand von Hand angefasst hat.
     Wer "Koeln" durch "Koeln-Ehrenfeld" ersetzt, soll es behalten duerfen,
     auch wenn er danach die Postleitzahl korrigiert. Ein geladener Ort ist
     ein Ort von Hand: er stand so in den gespeicherten Angaben. Entschieden
     wird das beim ersten Tippen in die Postleitzahl - bis dahin steht der
     Ort so da, wie die Seite ihn geladen hat. */
  const ortVonHand = useRef<boolean | null>(null);
  /* Und umgekehrt: eine Postleitzahl, die diese Funktion eingesetzt hat, darf
     sie beim naechsten Ort wieder ersetzen; eine getippte nicht. */
  const plzVonUns = useRef<string | null>(null);

  async function postleitzahlGetippt(wert: string) {
    onAendern({ plz: wert });
    if (ortVonHand.current === null) ortVonHand.current = werte.ort.trim() !== "";
    if (ortVonHand.current) return;

    /* Erst bei fuenf Ziffern etwas tun. Waehrend des Tippens von "1", "10",
       "101" waere jede Reaktion Flackern. */
    if (!/^\d{5}$/.test(wert.trim())) return;

    const gefunden = await ortZuPostleitzahl(wert);
    /* Solange niemand das Feld von Hand angefasst hat, gehoert es dieser
       Funktion - und dann wird es auch geleert, wenn nichts gefunden wird.
       Sonst stuende nach der Korrektur von 80331 auf 04910 weiter "Muenchen"
       da: ein Ort, den niemand getippt hat und der zur Postleitzahl nicht
       passt. Nichts gefunden heisst, dass sich mehrere Orte die Postleitzahl
       teilen oder sie keine Wohnadresse ist; dann tippt der Nutzer selbst. */
    onAendern({ ort: gefunden ?? "" });
  }

  /* Die Gegenrichtung (Wunsch des Projektinhabers vom 2026-09-20): wer den Ort
     tippt, bekommt die Postleitzahl, wenn der Ort genau eine hat. Nur in ein
     leeres oder von uns gefuelltes Feld - eine getippte Zahl bleibt. */
  async function ortGetippt(wert: string) {
    ortVonHand.current = true;
    onAendern({ ort: wert });
    const unser = werte.plz.trim() === "" || werte.plz === plzVonUns.current;
    if (!unser) return;
    /* Nichts gefunden heisst auch: eine Zahl von uns zu einem frueheren Ort
       gilt nicht mehr und wird geleert - wie der Ort in der Gegenrichtung. */
    const gefunden = (await postleitzahlZuOrt(wert)) ?? "";
    plzVonUns.current = gefunden;
    onAendern({ plz: gefunden });
  }

  /* Der Fehler vom Server hat Vorrang vor dem eigenen Befund: erst eine
     einzelne Absage mit Feld, dann ein Mangel aus seiner Liste (ADR 0334,
     #983), dann was die Seite selbst bemerkt hat. */
  const vomServer = profilfehlerVomServer(fehler);
  const zeige = (feld: Profilfeld): string | undefined =>
    fehler?.feld === feld ? fehler.message : vomServer[feld] ?? feldfehler?.[feld];

  const istGesellschaft = werte.rechtsform === "gesellschaft";
  /* Nur eingetragene Formen bekommen das Feld ueberhaupt zu sehen. */
  const registerhinweis = werte.gesellschaftsform ? REGISTER_JE_FORM[werte.gesellschaftsform] : undefined;

  return (
    <>
      {/* Der klassische Beispielname, und kein "z. B." davor.

          Erst stand hier "Nico"/"Weber" - das las sich wie ein schon
          ausgefuellter Wert. Dann "z. B. Maria"/"z. B. Musterfrau" - und weil
          die beiden Felder nebeneinander stehen, stand die Vorrede zweimal
          untereinander. Alle uebrigen Felder der Anwendung tragen den nackten
          Beispielwert ("Lindenallee", "40474", "HRB 12345"); die Vorrede war
          die Abweichung, nicht die Regel. "Musterfrau" traegt dasselbe Signal
          ohne Ansage. Rueckmeldung des Projektinhabers vom 2026-09-22,
          ADR 0162. */}
      <div className="grid gap-a4 tablet:grid-cols-2">
        <Feld
          beschriftung="Vorname"
          pflicht
          name="vorname"
          autoComplete="given-name"
          placeholder="Maria"
          value={werte.vorname}
          onChange={(e) => onAendern({ vorname: e.target.value })}
          fehler={zeige("vorname")}
        />
        <Feld
          beschriftung="Nachname"
          pflicht
          name="nachname"
          autoComplete="family-name"
          placeholder="Musterfrau"
          value={werte.nachname}
          onChange={(e) => onAendern({ nachname: e.target.value })}
          fehler={zeige("nachname")}
        />
      </div>

      {knapp ? null : (
        <>
        <Feld
          className="mt-a4"
          beschriftung="Telefonnummer"
          name="telefon"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          placeholder="+49 170 1234567"
          value={werte.telefon}
          onChange={(e) => onAendern({ telefon: e.target.value })}
          info="Dieses Feld ist freiwillig. Wenn Sie möchten, informieren wir Sie später per SMS über wichtige Schritte, etwa wenn eine Abrechnung zur Prüfung bereitliegt. Ohne Ihre Zustimmung geschieht das nicht."
        />

        <Feld
          className="mt-a4"
          beschriftung="Weitere E-Mail-Adresse"
          name="email_weitere"
          type="email"
          inputMode="email"
          placeholder="verwaltung@beispiel.de"
          value={werte.emailWeitere}
          onChange={(e) => onAendern({ emailWeitere: e.target.value })}
          info="Eine zweite Adresse neben der, mit der Sie sich anmelden, etwa die einer Hausverwaltung oder eines Angehörigen. Sie steht als Kontakt auf Ihren Abrechnungen; anmelden kann sich damit niemand. Diese Angabe ist freiwillig und jederzeit änderbar."
        />
        </>
      )}

      {/* Die Frage, an der sich der Rest entscheidet. Sie steht ohne
          Vorauswahl da: erst sagt der Vermieter, wer er ist, dann klappt
          auf, was dazu gehoert. Was DARUEBER steht - Vor- und Nachname -
          bleibt sichtbar; die Seite faengt nicht leer an.
          Entscheidung des Projektinhabers vom 2026-09-23. → ADR 0182 */}
      <Radiogruppe
        beschriftung="Rechtsform"
        pflicht
        fehler={zeige("rechtsform")}
        rahmen
        className="mt-a4"
      >
        <Radio
          name="rechtsform"
          wert="privatperson"
          gewaehlt={werte.rechtsform}
          onWaehlen={(rechtsform: Rechtsform) => onAendern({ rechtsform })}
          rahmen
          titel="Privatperson"
          hilfe="Einzeleigentümer"
        />
        <Radio
          name="rechtsform"
          wert="gesellschaft"
          gewaehlt={werte.rechtsform}
          onWaehlen={(rechtsform: Rechtsform) => onAendern({ rechtsform })}
          rahmen
          titel="Gesellschaft"
          hilfe="GbR, GmbH, WEG"
        />
      </Radiogruppe>

      {/* Ab hier klappt es auf. Ohne getroffene Wahl steht nichts davon da -
          und ohne die Wahl waere es auch nicht zu beantworten: bei einer
          Gesellschaft ist es ihre Anschrift, bei einer Privatperson die
          eigene, und die Ueberschrift sagt das auch so. → ADR 0182 */}
      {werte.rechtsform === "" ? null : (
      <>

      {/* Nur bei "Gesellschaft". Vier Felder waren angefragt, drei sind
          es geworden - die Begruendung zur Steuernummer steht in
          lib/vertrag.ts. */}
      {istGesellschaft ? (
        <Abschnitt
          titel="Angaben zur Gesellschaft"
          info="Unter diesem Namen erscheint die Gesellschaft auf jeder Abrechnung. Er muss mit dem Namen im Mietvertrag übereinstimmen. Ihre eigenen Angaben bleiben als Ansprechpartner gespeichert. An den Mieter geht die Abrechnung im Namen der Gesellschaft."
          className="mt-a5"
        >
          <Feld
            beschriftung="Name der Gesellschaft"
            pflicht
            name="gesellschaftsname"
            autoComplete="organization"
            placeholder="Musterfrau Immobilien GbR"
            value={werte.gesellschaftsname}
            onChange={(e) => onAendern({ gesellschaftsname: e.target.value })}
            fehler={zeige("gesellschaftsname")}
          />

          <Liste
            className="mt-a4"
            beschriftung="Rechtsform der Gesellschaft"
            pflicht
            name="gesellschaftsform"
            moeglichkeiten={[
              { wert: "", text: "Rechtsform wählen" },
              ...GESELLSCHAFTSFORMEN.map((f) => ({ wert: f.wert, text: f.text })),
            ]}
            value={werte.gesellschaftsform}
            onChange={(e) => onAendern({ gesellschaftsform: e.target.value as Gesellschaftsform | "" })}
            fehler={zeige("gesellschaftsform")}
          />

          {/* Erscheint nur bei eingetragenen Formen. Eine einfache GbR und
              eine WEG haben keinen Registereintrag; ein leeres Pflichtfeld
              waere dort eine Frage ohne Antwort. */}
          {registerhinweis ? (
            <Feld
              className="mt-a4"
              beschriftung="Registernummer"
              name="registernummer"
              placeholder="HRB 12345"
              value={werte.registernummer}
              onChange={(e) => onAendern({ registernummer: e.target.value })}
              info={`${registerhinweis}. Die Nummer steht in Ihrem Registerauszug.`}
            />
          ) : null}
        </Abschnitt>
      ) : null}

      {/* "Ihre Anschrift", nicht "Rechnungsadresse".

          Die Felder bleiben dieselben und das Datenfeld heisst am Server
          weiter `rechnungsadresse` - der Name war aber falsch: Diese Anschrift
          steht im Kopf jeder Abrechnung, die der Vermieter versendet
          (app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx). Eine
          Rechnungsadresse waere die, an die WIR ihm eine Rechnung schicken -
          die braucht es erst beim Bezahlen und gehoert dorthin.
          Rueckmeldung des Projektinhabers vom 2026-09-22 (ADR 0162). */}
      <Abschnitt
        titel={istGesellschaft ? "Anschrift der Gesellschaft" : "Ihre Anschrift"}
        info="Sie steht im Kopf jeder Abrechnung, die Sie versenden."
        className="mt-a5"
      >
        <div className="grid gap-a4 tablet:grid-cols-[1fr_140px]">
          <Feld
            beschriftung="Straße"
            pflicht
            name="strasse"
            autoComplete="address-line1"
            placeholder="Musterstraße"
            value={werte.strasse}
            onChange={(e) => onAendern({ strasse: e.target.value })}
            fehler={zeige("strasse")}
          />
          <Feld
            beschriftung="Hausnummer"
            pflicht
            name="hausnummer"
            placeholder="z. B. 12"
            value={werte.hausnummer}
            onChange={(e) => onAendern({ hausnummer: e.target.value })}
            fehler={zeige("hausnummer")}
          />
        </div>
        <div className="mt-a4 grid gap-a4 tablet:grid-cols-[140px_1fr]">
          <Feld
            beschriftung="PLZ"
            pflicht
            name="plz"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="z. B. 12345"
            value={werte.plz}
            onChange={(e) => postleitzahlGetippt(e.target.value)}
          />
          <Feld
            beschriftung="Ort"
            pflicht
            name="ort"
            autoComplete="address-level2"
            placeholder="Musterstadt"
            value={werte.ort}
            onChange={(e) => ortGetippt(e.target.value)}
          />
        </div>
      </Abschnitt>

      </>
      )}
    </>
  );
}
