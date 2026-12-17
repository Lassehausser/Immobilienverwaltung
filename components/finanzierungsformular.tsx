"use client";

import { useRef, useState } from "react";
import { Feld } from "./feld";
import { Knopf, Textknopf } from "./knopf";
import { Hinweis } from "./schale";
import { Maengelliste } from "./maengelliste";
import { IconPlus } from "./icons";
import { Uebersichtszeile, Stiftknopf } from "./uebersicht";
import { ApiFehler, type Finanzierung, type Finanzierungseingabe } from "@/app/anbindung";
import { betrag, centAus, datum, hundertstelAus } from "@/app/anbindung/format";

/* ===========================================================================
   Finanzierung eines Hauses: Kaufpreis und Darlehen (ADR 0109).

   Zwei Abschnitte. Oben der Kaufpreis mit Nebenkosten und Kaufdatum, unten
   eine Karte je Darlehen mit den Angaben, wie sie im Darlehensvertrag und auf
   der Jahresmitteilung der Bank stehen. Der Vermieter tippt ab, die Software
   rechnet - nicht umgekehrt.

   Alles als Zeichenkette gehalten, wie das Objektformular: das Feld zeigt,
   was getippt wurde, und erst beim Speichern wird daraus ein Betrag in Cent.
   Fehler erscheinen erst beim Druck auf den Knopf, nie beim Laden.

   Ein Haus ohne Kaufpreis ist erlaubt (dann keine Rendite); ein Kaufpreis von
   null nicht. Leer heisst: nicht erfasst.
   =========================================================================== */

type AnschaffungForm = { kaufpreis: string; nebenkosten: string; gekauft_am: string };

type DarlehenForm = {
  /* Nur fuer React, keine Kennung der Datenquelle. */
  schluessel: string;
  bezeichnung: string;
  darlehenssumme: string;
  auszahlung_am: string;
  zins: string;
  rate_monat: string;
  restschuld: string;
  restschuld_am: string;
  zinsbindung_bis: string;
};

export type FinanzierungForm = { anschaffung: AnschaffungForm; darlehen: DarlehenForm[] };

let laufnummer = 0;
const neuerSchluessel = () => `d-${Date.now()}-${laufnummer++}`;

function neuesDarlehenForm(): DarlehenForm {
  return {
    schluessel: neuerSchluessel(),
    bezeichnung: "",
    darlehenssumme: "",
    auszahlung_am: "",
    zins: "",
    rate_monat: "",
    restschuld: "",
    restschuld_am: "",
    zinsbindung_bis: "",
  };
}

/* Hundertstel Prozent als Eingabe: 325 -> "3,25". */
function prozentText(hundertstel: number): string {
  const ganz = Math.floor(hundertstel / 100);
  const rest = hundertstel % 100;
  return rest === 0 ? String(ganz) : `${ganz},${String(rest).padStart(2, "0")}`;
}

export function ausFinanzierung(f: Finanzierung): FinanzierungForm {
  return {
    anschaffung: {
      kaufpreis: f.anschaffung ? betrag(f.anschaffung.kaufpreis_cent) : "",
      nebenkosten: f.anschaffung ? betrag(f.anschaffung.nebenkosten_cent) : "",
      gekauft_am: f.anschaffung?.gekauft_am ?? "",
    },
    darlehen: f.darlehen.map((d) => ({
      schluessel: d.id,
      bezeichnung: d.bezeichnung,
      darlehenssumme: betrag(d.darlehenssumme_cent),
      auszahlung_am: d.auszahlung_am,
      zins: prozentText(d.zins_hundertstel),
      rate_monat: betrag(d.rate_monat_cent),
      restschuld: betrag(d.restschuld_cent),
      restschuld_am: d.restschuld_am,
      zinsbindung_bis: d.zinsbindung_bis ?? "",
    })),
  };
}

export type Pruefergebnis =
  | { ok: true; eingabe: Finanzierungseingabe }
  | { ok: false; fehler: Record<string, string> };

/* Aus dem Formular die Eingabe fuer die Datenquelle, oder die Fehler je Feld.
   Alle auf einmal, damit der Nutzer nicht dreimal auf den Knopf drueckt. */
export function pruefe(form: FinanzierungForm): Pruefergebnis {
  const fehler: Record<string, string> = {};
  const a = form.anschaffung;
  const anschaffungLeer = !a.kaufpreis.trim() && !a.nebenkosten.trim() && !a.gekauft_am.trim();

  let anschaffung: Finanzierungseingabe["anschaffung"] = null;
  if (!anschaffungLeer) {
    const kaufpreis = centAus(a.kaufpreis);
    const nebenkosten = a.nebenkosten.trim() ? centAus(a.nebenkosten) : 0;
    if (kaufpreis === null || kaufpreis <= 0) fehler["anschaffung.kaufpreis"] = "Der Kaufpreis ist ein Betrag über null, etwa 285.000,00.";
    if (nebenkosten === null) fehler["anschaffung.nebenkosten"] = "Die Betriebskosten sind ein Betrag, etwa 28.500,00.";
    if (kaufpreis !== null && kaufpreis > 0 && nebenkosten !== null) {
      anschaffung = { kaufpreis_cent: kaufpreis, nebenkosten_cent: nebenkosten, gekauft_am: a.gekauft_am.trim() || null };
    }
  }

  const darlehen: Finanzierungseingabe["darlehen"] = [];
  form.darlehen.forEach((d) => {
    const s = d.schluessel;
    const summe = centAus(d.darlehenssumme);
    const zins = hundertstelAus(d.zins);
    const rate = centAus(d.rate_monat);
    const restschuld = centAus(d.restschuld);
    if (!d.bezeichnung.trim()) fehler[`${s}.bezeichnung`] = "Die Bezeichnung fehlt, etwa der Name der Bank.";
    if (summe === null || summe <= 0) fehler[`${s}.darlehenssumme`] = "Die Darlehenssumme ist ein Betrag über null.";
    if (!d.auszahlung_am.trim()) fehler[`${s}.auszahlung_am`] = "Der Auszahlungstag fehlt.";
    if (zins === null || zins > 10_000) fehler[`${s}.zins`] = "Der Sollzins steht in Prozent, etwa 3,25.";
    if (rate === null) fehler[`${s}.rate_monat`] = "Die Rate ist ein Betrag je Monat.";
    if (restschuld === null) fehler[`${s}.restschuld`] = "Die Restschuld ist ein Betrag.";
    else if (summe !== null && restschuld > summe) fehler[`${s}.restschuld`] = "Die Restschuld ist nicht höher als die Darlehenssumme.";
    if (!d.restschuld_am.trim()) fehler[`${s}.restschuld_am`] = "Der Stichtag der Restschuld fehlt.";
    else if (d.auszahlung_am.trim() && d.restschuld_am < d.auszahlung_am) fehler[`${s}.restschuld_am`] = "Der Stichtag liegt nicht vor der Auszahlung.";

    if (summe !== null && summe > 0 && zins !== null && zins <= 10_000 && rate !== null && restschuld !== null
        && restschuld <= summe && d.auszahlung_am.trim() && d.restschuld_am.trim() && d.restschuld_am >= d.auszahlung_am
        && d.bezeichnung.trim()) {
      darlehen.push({
        bezeichnung: d.bezeichnung.trim(),
        darlehenssumme_cent: summe,
        auszahlung_am: d.auszahlung_am,
        zins_hundertstel: zins,
        rate_monat_cent: rate,
        restschuld_cent: restschuld,
        restschuld_am: d.restschuld_am,
        zinsbindung_bis: d.zinsbindung_bis.trim() || null,
      });
    }
  });

  if (Object.keys(fehler).length > 0) return { ok: false, fehler };
  return { ok: true, eingabe: { anschaffung, darlehen } };
}

export function Finanzierungsformular({
  anfang,
  onSpeichern,
  neuesDarlehen = false,
}: {
  anfang: Finanzierung;
  onSpeichern: (eingabe: Finanzierungseingabe) => Promise<void>;
  /* Das Formular für ein neues Darlehen steht gleich offen: der Weg
     „Darlehen erfassen“ (components/darlehen-weg.ts). Gilt beim Aufbau; die
     Seite baut das Formular neu, wenn es später wahr wird (Schlüssel). */
  neuesDarlehen?: boolean;
}) {
  /* Seit dem 2026-09-29 eine Übersicht mit Stift je Block (ADR 0221): der
     Kaufpreis ist ein Block, jedes Darlehen einer. Gespeichert wird je Block -
     geschickt wird der gespeicherte Stand mit nur diesem Block ersetzt, denn
     `onSpeichern` nimmt die ganze Finanzierung. Ist noch nichts erfasst, steht
     der Kaufpreis gleich als Formular offen: dort ist etwas anzulegen. */
  const kaufpreisLeer = (f: FinanzierungForm) =>
    !f.anschaffung.kaufpreis.trim() && !f.anschaffung.nebenkosten.trim() && !f.anschaffung.gekauft_am.trim();
  /* Der Anfang: der gespeicherte Stand, und mit `neuesDarlehen` darin schon
     ein offenes, leeres Darlehen. Einmal gebildet, damit Formular und offener
     Block denselben Schlüssel tragen. */
  const [anfangsform] = useState<{ form: FinanzierungForm; offen: string | null }>(() => {
    const f = ausFinanzierung(anfang);
    if (neuesDarlehen) {
      const neu = neuesDarlehenForm();
      return { form: { ...f, darlehen: [...f.darlehen, neu] }, offen: neu.schluessel };
    }
    return { form: f, offen: kaufpreisLeer(f) ? "kaufpreis" : null };
  });
  const [stand, setStand] = useState<FinanzierungForm>(() => ausFinanzierung(anfang));
  const [form, setForm] = useState<FinanzierungForm>(anfangsform.form);
  /* Welcher Block offen ist: "kaufpreis", der Schlüssel eines Darlehens, oder
     null für keinen. */
  const [offen, setOffen] = useState<string | null>(anfangsform.offen);
  const [entfernen, setEntfernen] = useState(false);
  const [fehler, setFehler] = useState<Record<string, string>>({});
  const [absage, setAbsage] = useState<ApiFehler | string | null>(null);
  const [gespeichert, setGespeichert] = useState(false);

  const setzeAnschaffung = (feld: keyof AnschaffungForm, wert: string) => {
    setGespeichert(false);
    setForm((f) => ({ ...f, anschaffung: { ...f.anschaffung, [feld]: wert } }));
  };
  const setzeDarlehen = (schluessel: string, feld: keyof DarlehenForm, wert: string) => {
    setGespeichert(false);
    setForm((f) => ({
      ...f,
      darlehen: f.darlehen.map((d) => (d.schluessel === schluessel ? { ...d, [feld]: wert } : d)),
    }));
  };

  function oeffnen(block: string) {
    setForm(stand);
    setOffen(block);
    setEntfernen(false);
    setFehler({});
    setAbsage(null);
    setGespeichert(false);
  }

  function abbrechen() {
    setForm(stand);
    setOffen(kaufpreisLeer(stand) && offen === "kaufpreis" ? "kaufpreis" : null);
    setEntfernen(false);
    setFehler({});
    setAbsage(null);
  }

  function darlehenHinzu() {
    const neu = neuesDarlehenForm();
    setForm({ ...stand, darlehen: [...stand.darlehen, neu] });
    setOffen(neu.schluessel);
    setEntfernen(false);
    setFehler({});
    setAbsage(null);
    setGespeichert(false);
  }

  /* Gespeichert wird im Hintergrund, nacheinander (2026-09-30, Wunsch des
     Projektinhabers). Der Block klappt sofort zu und zeigt den neuen Stand;
     scheitert der Aufruf, kehrt der alte Stand zurück und der Block steht
     mit der Eingabe und dem Grund wieder offen. Jeder Aufruf schickt die
     ganze Finanzierung - der jüngste Stand trägt also alle früheren. */
  const kette = useRef<Promise<void>>(Promise.resolve());

  function speichern(ohneDarlehen = false) {
    if (offen === null) return;
    /* Der gespeicherte Stand, darin nur der offene Block aus dem Formular. */
    let ziel: FinanzierungForm;
    if (offen === "kaufpreis") {
      ziel = { ...stand, anschaffung: form.anschaffung };
    } else {
      const d = form.darlehen.find((x) => x.schluessel === offen);
      const vorhanden = stand.darlehen.some((x) => x.schluessel === offen);
      ziel = {
        ...stand,
        darlehen: ohneDarlehen || !d
          ? stand.darlehen.filter((x) => x.schluessel !== offen)
          : vorhanden
            ? stand.darlehen.map((x) => (x.schluessel === offen ? d : x))
            : [...stand.darlehen, d],
      };
    }
    const ergebnis = pruefe(ziel);
    if (!ergebnis.ok) {
      setFehler(ergebnis.fehler);
      setAbsage(null);
      return;
    }
    setFehler({});
    setAbsage(null);
    const vorher = stand;
    const block = offen;
    setStand(ziel);
    setForm(ziel);
    setOffen(null);
    setEntfernen(false);
    kette.current = kette.current.then(async () => {
      try {
        await onSpeichern(ergebnis.eingabe);
        setGespeichert(true);
      } catch (e: unknown) {
        setStand(vorher);
        setForm(ziel);
        setOffen(block);
        setAbsage(e instanceof ApiFehler ? e : "Die Finanzierung konnte nicht gespeichert werden.");
      }
    });
  }

  const knoepfe = (
    <div className="mt-a4 flex items-center justify-end gap-a4">
      {!(offen === "kaufpreis" && kaufpreisLeer(stand)) ? (
        <Textknopf onClick={abbrechen} className="font-medium">Abbrechen</Textknopf>
      ) : null}
      <Knopf art="primaer" type="button" onClick={() => speichern()}>
        Speichern
      </Knopf>
    </div>
  );

  const a = stand.anschaffung;
  /* Neue Darlehen stehen nur im Formular, nicht im Stand: sie erscheinen,
     solange sie offen sind. */
  const neuesOffen = offen !== null && offen !== "kaufpreis" && !stand.darlehen.some((d) => d.schluessel === offen)
    ? form.darlehen.find((d) => d.schluessel === offen) ?? null
    : null;
  const liste = [...stand.darlehen.map((d) => (d.schluessel === offen ? form.darlehen.find((x) => x.schluessel === offen) ?? d : d)), ...(neuesOffen ? [neuesOffen] : [])];

  return (
    <div>
      {offen === "kaufpreis" ? (
        <>
          <h3>Kaufpreis</h3>
          <div className="mt-a3 grid gap-a3 grid-cols-1 tablet:grid-cols-3">
            <Feld
              beschriftung="Kaufpreis"
              einheit="EUR"
              inputMode="decimal"
              value={form.anschaffung.kaufpreis}
              onChange={(e) => setzeAnschaffung("kaufpreis", e.target.value)}
              fehler={fehler["anschaffung.kaufpreis"]}
              info="Der Kaufpreis laut notariellem Kaufvertrag, ohne Betriebskosten. Ohne ihn gibt es keine Rendite."
            />
            <Feld
              beschriftung="Erwerbsnebenkosten"
              einheit="EUR"
              inputMode="decimal"
              value={form.anschaffung.nebenkosten}
              onChange={(e) => setzeAnschaffung("nebenkosten", e.target.value)}
              fehler={fehler["anschaffung.nebenkosten"]}
              info="Grunderwerbsteuer, Notar, Grundbuch und Makler als eine Summe. Sie gehen in die Nettomietrendite und das Eigenkapital ein."
            />
            <Feld
              beschriftung="Kaufdatum"
              type="date"
              value={form.anschaffung.gekauft_am}
              onChange={(e) => setzeAnschaffung("gekauft_am", e.target.value)}
            />
          </div>

          {knoepfe}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-a3">
            <h3>Kaufpreis</h3>
            <Stiftknopf was="Kaufpreis" onClick={() => oeffnen("kaufpreis")} />
          </div>
          <dl className="mt-a2">
            <Uebersichtszeile bezeichnung="Kaufpreis" wert={a.kaufpreis ? `${a.kaufpreis} EUR` : "—"} />
            <Uebersichtszeile bezeichnung="Erwerbsnebenkosten" wert={a.nebenkosten ? `${a.nebenkosten} EUR` : "—"} />
            <Uebersichtszeile bezeichnung="Kaufdatum" wert={a.gekauft_am ? datum(a.gekauft_am) : "—"} />
          </dl>
        </>
      )}

      <div className="mt-a5 flex items-center justify-between gap-a3">
        <h3>Darlehen</h3>
        {/* Auch ohne Kaufpreis: steht der Kaufpreis nur offen, weil noch nichts
            erfasst ist, und ist nichts eingetippt, geht nichts verloren. Bis
            zum 2026-10-19 fehlte der Knopf dann, und ein Darlehen liess sich
            ohne Kaufpreis nicht eintragen (Gesamtpruefung). */}
        {offen === null || (offen === "kaufpreis" && kaufpreisLeer(stand) && kaufpreisLeer(form)) ? (
          <Knopf type="button" groesse="klein" onClick={darlehenHinzu}>
            <IconPlus groesse={16} />
            Darlehen hinzufügen
          </Knopf>
        ) : null}
      </div>

      {liste.length === 0 ? (
        <p className="mt-a2 text-klein text-text/60">
          Kein Darlehen erfasst. Ohne Darlehen ist der Cashflow der Nettomietertrag.
        </p>
      ) : null}

      <ul className="mt-a3 flex flex-col gap-a4">
        {liste.map((d, nr) => (
          <li key={d.schluessel} className="border-t border-beige-32 pt-a4">
            {offen === d.schluessel ? (
              <>
            <p className="text-klein font-medium">Darlehen {nr + 1}</p>
            <div className="mt-a3 grid gap-a3 grid-cols-[repeat(auto-fit,minmax(230px,1fr))]">
              <Feld
                beschriftung="Bezeichnung"
                pflicht
                value={d.bezeichnung}
                placeholder="Hausbank"
                onChange={(e) => setzeDarlehen(d.schluessel, "bezeichnung", e.target.value)}
                fehler={fehler[`${d.schluessel}.bezeichnung`]}
              />
              <Feld
                beschriftung="Darlehenssumme"
                pflicht
                einheit="EUR"
                inputMode="decimal"
                value={d.darlehenssumme}
                onChange={(e) => setzeDarlehen(d.schluessel, "darlehenssumme", e.target.value)}
                fehler={fehler[`${d.schluessel}.darlehenssumme`]}
              />
              <Feld
                beschriftung="Auszahlung am"
                pflicht
                type="date"
                value={d.auszahlung_am}
                onChange={(e) => setzeDarlehen(d.schluessel, "auszahlung_am", e.target.value)}
                fehler={fehler[`${d.schluessel}.auszahlung_am`]}
              />
              <Feld
                beschriftung="Sollzins"
                pflicht
                einheit="%"
                inputMode="decimal"
                value={d.zins}
                onChange={(e) => setzeDarlehen(d.schluessel, "zins", e.target.value)}
                fehler={fehler[`${d.schluessel}.zins`]}
                info="Der gebundene Sollzins je Jahr laut Vertrag, etwa 3,25. Nicht der Effektivzins."
              />
              <Feld
                beschriftung="Rate je Monat"
                pflicht
                einheit="EUR"
                inputMode="decimal"
                value={d.rate_monat}
                onChange={(e) => setzeDarlehen(d.schluessel, "rate_monat", e.target.value)}
                fehler={fehler[`${d.schluessel}.rate_monat`]}
                info="Was die Bank monatlich abbucht, Zins und Tilgung zusammen. Aus Rate und Zins folgt die Tilgung."
              />
              <Feld
                beschriftung="Restschuld"
                pflicht
                einheit="EUR"
                inputMode="decimal"
                value={d.restschuld}
                onChange={(e) => setzeDarlehen(d.schluessel, "restschuld", e.target.value)}
                fehler={fehler[`${d.schluessel}.restschuld`]}
                info="Der Stand laut letzter Jahresmitteilung der Bank. Von diesem Tag aus wird vorwärts und rückwärts gerechnet; einmal im Jahr nachtragen genügt."
              />
              <Feld
                beschriftung="Restschuld am"
                pflicht
                type="date"
                value={d.restschuld_am}
                onChange={(e) => setzeDarlehen(d.schluessel, "restschuld_am", e.target.value)}
                fehler={fehler[`${d.schluessel}.restschuld_am`]}
              />
              <Feld
                beschriftung="Zinsbindung bis"
                type="date"
                value={d.zinsbindung_bis}
                onChange={(e) => setzeDarlehen(d.schluessel, "zinsbindung_bis", e.target.value)}
              />
            </div>
            {entfernen ? (
              <div className="mt-a4 flex flex-wrap items-center justify-end gap-a4">
                <p className="mr-auto text-klein">Dieses Darlehen wird entfernt.</p>
                <Textknopf onClick={() => setEntfernen(false)} className="font-medium">Doch nicht</Textknopf>
                <Knopf art="sekundaer" type="button" onClick={() => speichern(true)}>
                  Wirklich entfernen
                </Knopf>
              </div>
            ) : (
              <>
                {/* Unter den Feldern, nicht daneben: eine Zeile mit
                    Eingabefeldern traegt keine Knoepfe als zusaetzliche
                    Spalte (Designsystem). Ein neues Darlehen verschwindet
                    mit „Abbrechen"; entfernt wird nur ein gespeichertes. */}
                {stand.darlehen.some((x) => x.schluessel === d.schluessel) ? (
                  <Textknopf className="mt-a2 text-klein" onClick={() => setEntfernen(true)}>
                    Darlehen entfernen
                  </Textknopf>
                ) : null}
                {knoepfe}
              </>
            )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-a3">
                  <p className="font-medium truncate">{d.bezeichnung || `Darlehen ${nr + 1}`}</p>
                  {offen === null ? <Stiftknopf was={d.bezeichnung || `Darlehen ${nr + 1}`} onClick={() => oeffnen(d.schluessel)} /> : null}
                </div>
                <dl className="mt-a2">
                  <Uebersichtszeile bezeichnung="Darlehenssumme" wert={`${d.darlehenssumme} EUR`} />
                  <Uebersichtszeile bezeichnung="Auszahlung am" wert={datum(d.auszahlung_am)} />
                  <Uebersichtszeile bezeichnung="Sollzins" wert={`${d.zins} %`} />
                  <Uebersichtszeile bezeichnung="Rate je Monat" wert={`${d.rate_monat} EUR`} />
                  <Uebersichtszeile bezeichnung="Restschuld" wert={`${d.restschuld} EUR am ${datum(d.restschuld_am)}`} />
                  <Uebersichtszeile bezeichnung="Zinsbindung bis" wert={d.zinsbindung_bis ? datum(d.zinsbindung_bis) : "—"} />
                </dl>
              </>
            )}
          </li>
        ))}
      </ul>

      <Maengelliste fehler={absage} titel="Nicht gespeichert" className="mt-a4" />
      {gespeichert ? (
        <Hinweis art="erfolg" titel="Finanzierung gespeichert" className="mt-a4">
          Die Kennzahlen oben sind neu gerechnet.
        </Hinweis>
      ) : null}
    </div>
  );
}
