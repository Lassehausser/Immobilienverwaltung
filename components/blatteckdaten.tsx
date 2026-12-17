"use client";

import { useEffect, useState } from "react";
import { api, ApiFehler, kostenart, type AbrechnungBerichtigt, type AbrechnungBerichtigung, type Beleg, type Blatteckdaten, type Objekt, type Positionsberichtigung, type Umlageschluessel } from "@/app/anbindung";
import { anzahl, betragEur, datum } from "@/app/anbindung/format";
import { objektWahltext } from "@/app/texte/objektwahl";
import { Abschnitt, Hinweis } from "./schale";
import { Statusmarke } from "./status";
import { Knopf, Textknopf } from "./knopf";
import { Rueckfrage } from "./rueckfrage";
import { Feld, Liste } from "./feld";
import { Blattansicht, useBlatt } from "./blattpruefer";
import { AUSGELASSEN_GRUND_TEXT, eingabetext, eingabewert, schluesselText as schluesselWort, SCHLUESSELAUSWAHL } from "./abrechnungspruefung";
import { markeFuer } from "./schluesselmarke";
import { Kostenartwahl } from "./kostenartwahl";
import { einheitWahltext } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Die uebernommenen Abrechnungen im Schritt "Umlage" (ADR 0216, Issue #476).

   Je Blatt die **gespeicherten** Werte, wie der Server sie im
   Praxisvorschlag nennt (`eckdaten`): Zeitraum, Vorauszahlungen, Nachzahlung
   oder Guthaben und die Positionen mit Kostenart, Schluessel und Betrag. Nicht
   das Gelesene: hat der Vermieter beim Uebernehmen etwas berichtigt, steht
   hier seine Fassung. Dazu das Dokument zum Aufklappen.

   Die Bestaetigung der Praxis darunter gilt auch fuer diese Werte. Deshalb
   schickt sie die Kennungen der hier gezeigten Blaetter mit
   (`gesehene_blaetter`); ein Blatt, das hier nicht stand, bestaetigt der
   Server nicht.

   Die Oberflaeche rechnet nichts: jede Zahl kommt so, wie sie gespeichert ist.

   **Berichtigen** (ADR 0240, ADR 0263, Issue #529 und #570): je Blatt ein
   Formular fuer Haus, Wohnung, Zeitraum, Vorauszahlungen, Nachzahlung oder
   Guthaben und die Betraege je Zeile. Es schickt nur, was sich geaendert hat,
   und bestaetigt nichts. Danach laedt die Seite den Praxisvorschlag neu: ein
   geaenderter Zeitraum kann das Blatt in ein anderes Jahr schieben, ein
   anderes Haus nimmt es aus diesem heraus. Den Nutzungszeitraum holt das
   Formular seit #632 aus dem Gespeicherten des Vorschlags. Seit ADR 0309
   (#732, #621) auch Kostenart und Schluessel je Zeile, eine beim Lesen
   vergessene Zeile nachtragen und eine nachgetragene wieder entfernen; die
   Wahl bestaetigt die Praxis des Hauses, und was sich dadurch aendert, sagt
   der Satz danach.
   =========================================================================== */

/* Die Kennungen der Blaetter, die dieser Abschnitt zeigt - fuer
   `gesehene_blaetter`. Alle, nicht nur die ungeprueften: der Server bestaetigt
   ohnehin nur, was genannt und noch offen ist. */
export function gezeigteBlaetter(eckdaten: readonly Blatteckdaten[] | undefined): string[] {
  return (eckdaten ?? []).map((e) => e.beleg_id);
}

export function UebernommeneAbrechnungen({
  eckdaten,
  objekt,
  blaetter,
  bestaetigt = [],
  objekte,
  onBerichtigt,
}: {
  eckdaten: readonly Blatteckdaten[];
  objekt: Objekt;
  /* Die Belege des Hauses, fuer den Namen des Dokuments. */
  blaetter: readonly Beleg[];
  /* Was die Bestaetigung eben als geprueft gemeldet hat
     (`bestaetigte_blaetter`); der Vorschlag darueber ist dann veraltet. */
  bestaetigt?: readonly string[];
  /* Alle Haeuser, fuer den Wechsel des Hauses. Ohne sie bleibt das Haus fest. */
  objekte?: readonly Objekt[];
  /* Nach dem Berichtigen: die Seite laedt neu. Ohne ihn kein "Berichtigen". */
  onBerichtigt?: (r: AbrechnungBerichtigt, satz: string) => void;
}) {
  if (eckdaten.length === 0) return null;
  const ungeprueft = (e: Blatteckdaten) => e.uebernahme === "ungeprueft" && !bestaetigt.includes(e.beleg_id);
  const offen = eckdaten.filter(ungeprueft).length;
  return (
    <Abschnitt
      titel={eckdaten.length === 1 ? "Die übernommene Abrechnung" : `Die ${eckdaten.length} übernommenen Abrechnungen`}
      hilfe={
        offen > 0
          ? "So sind die Werte gespeichert. Sie wurden ohne Prüfbildschirm übernommen, weil alles klar gelesen war. Mit der Bestätigung unten gelten sie als von Ihnen geprüft."
          : "So sind die Werte gespeichert. Kostenart und Schlüssel berichtigen Sie unten in der Praxis."
      }
      className="mt-a5"
    >
      <ul className="flex flex-col gap-a4">
        {eckdaten.map((e) => (
          <Blatt
            key={e.beleg_id}
            e={e}
            ungeprueft={ungeprueft(e)}
            objekt={objekt}
            objekte={objekte ?? [objekt]}
            name={blaetter.find((b) => b.id === e.beleg_id)?.name ?? null}
            onBerichtigt={onBerichtigt}
          />
        ))}
      </ul>
    </Abschnitt>
  );
}

function schluesselText(p: Blatteckdaten["positionen"][number]): string {
  if (p.schluessel) return SCHLUESSELAUSWAHL.find((s) => s.wert === p.schluessel)?.text ?? p.schluessel;
  return p.schluessel_text ? `laut Abrechnung: ${p.schluessel_text}` : "kein Schlüssel";
}

function Blatt({ e, ungeprueft, objekt, objekte, name, onBerichtigt }: {
  e: Blatteckdaten;
  ungeprueft: boolean;
  objekt: Objekt;
  objekte: readonly Objekt[];
  name: string | null;
  onBerichtigt?: (r: AbrechnungBerichtigt, satz: string) => void;
}) {
  const [auf, setAuf] = useState(false);
  const [berichtigt, setBerichtigt] = useState(false);
  const [seite, setSeite] = useState(1);
  const { blatt, blattfehler, neuLaden } = useBlatt(e.beleg_id, auf);
  const einheit = e.einheit_id ? objekt.einheiten.find((x) => x.id === e.einheit_id)?.bezeichnung ?? null : null;

  return (
    <li className="border-b border-beige-32 pb-a4 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-a3">
        <span className="font-medium">{name ?? "Abrechnung"}</span>
        {ungeprueft ? <Statusmarke art="pruefen">noch nicht geprüft</Statusmarke> : null}
      </div>
      <p className="mt-a1 text-klein text-text/60 zahlen">
        {datum(e.zeitraum_von)} – {datum(e.zeitraum_bis)}
        {einheit ? ` · ${einheit}` : ""}
        {e.vorauszahlung_cent !== null ? ` · Vorauszahlungen der Einheit ${betragEur(e.vorauszahlung_cent)}` : ""}
        {e.saldo_cent !== null ? ` · Nachzahlung oder Guthaben ${betragEur(e.saldo_cent)}` : ""}
      </p>

      <ul className="mt-a2 divide-y divide-beige-32 border-y border-beige-32">
        {e.positionen.map((p, i) => (
          <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-a3 gap-y-a1 py-a2">
            <span className="min-w-0">
              <span className="block">{p.kostenart_text}</span>
              <span className="block text-klein text-text/60">{schluesselText(p)}</span>
            </span>
            {/* Wie auf der Karte: der Anteil der Einheit gross, der Betrag fuer
                das ganze Objekt klein darunter (Issue #356). */}
            <span className="shrink-0 text-right zahlen">
              {p.betrag_einheit_cent !== null ? betragEur(p.betrag_einheit_cent) : p.gesamt_cent !== null ? betragEur(p.gesamt_cent) : "—"}
              <span className="block text-klein text-text/60">
                {p.betrag_einheit_cent !== null
                  ? p.gesamt_cent !== null ? `Anteil der Einheit, gesamt ${betragEur(p.gesamt_cent)}` : "Anteil der Einheit"
                  : p.gesamt_cent !== null ? "für das ganze Objekt" : "kein Betrag"}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-a2 flex flex-wrap gap-x-a4">
        <Textknopf onClick={() => setAuf((x) => !x)} className="text-klein">
          {auf ? "Dokument zuklappen" : "Dokument ansehen"}
        </Textknopf>
        {onBerichtigt && !berichtigt ? (
          <Textknopf onClick={() => setBerichtigt(true)} className="text-klein">Berichtigen</Textknopf>
        ) : null}
      </div>
      {berichtigt && onBerichtigt ? (
        <Berichtigen
          e={e}
          objekt={objekt}
          objekte={objekte}
          onFertig={(r, satz) => { setBerichtigt(false); onBerichtigt(r, satz); }}
          onAbbrechen={() => setBerichtigt(false)}
        />
      ) : null}
      {auf ? (
        <div className="mt-a2">
          <Blattansicht
            ansicht={blatt}
            fehler={blattfehler}
            rahmen={[]}
            aktiv={null}
            onAktiv={() => {}}
            seite={seite}
            onSeite={setSeite}
            onNeuLaden={neuLaden}
            dokument="der Abrechnung"
          />
        </div>
      ) : null}
    </li>
  );
}

/* Das Formular zum Berichtigen eines Blattes. Vorbelegt mit dem
   Gespeicherten; hinaus geht nur, was sich geaendert hat. */
type Zeilenform = {
  gesamt: string; einheit: string;
  /* Seit ADR 0309: Kostenarten und Schluessel der Zeile, und ob eine von
     Hand nachgetragene Zeile wieder entfernt wird. Fehlen sie, bleibt die
     Zeile darin, wie sie ist. */
  codes?: string[]; schluessel?: string; entfernt?: boolean;
};
/* Eine beim Lesen vergessene Zeile, von Hand nachgetragen (ADR 0309, Punkt 3). */
export type Nachtragsform = { text: string; gesamt: string; einheit: string; codes: string[]; schluessel: string };

/* Dieselben Kostenarten, gleich in welcher Reihenfolge. */
function gleicheCodes(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((c) => b.includes(c));
}

export function berichtigungAus(
  e: Blatteckdaten,
  objektId: string,
  f: {
    hausId: string; einheitId: string; von: string; bis: string; vorauszahlung: string; saldo: string; zeilen: Zeilenform[];
    /* Der Nutzungszeitraum (ADR 0272, Issue #632), mit dem gespeicherten
       Stand; fehlt er, ist er noch nicht geladen und geht nicht mit. */
    nutzung?: { von: string; bis: string; alt: { von: string | null; bis: string | null } };
    neu?: Nachtragsform[];
  },
): { berichtigung: AbrechnungBerichtigung; fehler: string[] } {
  const fehler: string[] = [];
  const b: AbrechnungBerichtigung = {};
  const hausWechselt = f.hausId !== objektId;
  if (hausWechselt) {
    b.objekt_id = f.hausId;
    /* Wechselt das Haus, geht die Wohnung immer mit: eine des neuen Hauses
       oder keine (ADR 0263, Punkt 2). */
    b.einheit_id = f.einheitId || null;
  } else if ((f.einheitId || null) !== (e.einheit_id ?? null)) {
    b.einheit_id = f.einheitId || null;
  }
  if (!f.von || !f.bis) fehler.push("Der Abrechnungszeitraum braucht Anfang und Ende.");
  else if (f.bis < f.von) fehler.push("Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.");
  else {
    if (f.von !== e.zeitraum_von) b.zeitraum_von = f.von;
    if (f.bis !== e.zeitraum_bis) b.zeitraum_bis = f.bis;
  }
  /* Beide Daten oder keines; leer heisst der ganze Abrechnungszeitraum.
     Nur Vergleiche von Daten, wie bei der Uebernahme (#681). */
  if (f.nutzung) {
    const { von, bis, alt } = f.nutzung;
    if (!von !== !bis) fehler.push("Der Nutzungszeitraum braucht Anfang und Ende, oder er bleibt leer.");
    else if (von && bis < von) fehler.push("Das Ende des Nutzungszeitraums liegt vor seinem Anfang.");
    else if (von && f.von && f.bis && (von < f.von || bis > f.bis)) fehler.push("Der Nutzungszeitraum liegt nicht ganz im Abrechnungszeitraum.");
    else if ((von || null) !== alt.von || (bis || null) !== alt.bis) {
      b.nutzung_von = von || null;
      b.nutzung_bis = bis || null;
    }
  }
  const betrag = (form: "betrag" | "saldo", text: string, alt: number | null, name: string, setze: (w: number | null) => void) => {
    const { wert, lesbar } = eingabewert(form, text);
    if (!lesbar) fehler.push(`${name}: bitte als Betrag eintragen, etwa 1.240,00.`);
    else if ((wert as number | null) !== alt) setze(wert as number | null);
  };
  betrag("betrag", f.vorauszahlung, e.vorauszahlung_cent, "Vorauszahlungen der Einheit", (w) => { b.vorauszahlung_cent = w; });
  betrag("saldo", f.saldo, e.saldo_cent, "Nachzahlung oder Guthaben", (w) => { b.saldo_cent = w; });
  const positionen: Positionsberichtigung[] = [];
  const entfernt: string[] = [];
  e.positionen.forEach((p, i) => {
    const z = f.zeilen[i];
    if (!z) return;
    /* Entfernen und Berichtigen derselben Zeile weist der Server ab. */
    if (z.entfernt) { entfernt.push(p.kostenart_text); return; }
    const neu: Positionsberichtigung = { kostenart_text: p.kostenart_text };
    betrag("betrag", z.gesamt, p.gesamt_cent, `${p.kostenart_text}, gesamt`, (w) => { neu.gesamt_cent = w; });
    betrag("betrag", z.einheit, p.betrag_einheit_cent, `${p.kostenart_text}, Anteil der Einheit`, (w) => { neu.betrag_einheit_cent = w; });
    /* Die Kostenarten gehen ganz mit, nie nur die neu gewaehlte: der Server
       ersetzt die Liste der Zeile (#732). */
    if (z.codes && !gleicheCodes(z.codes, p.kostenart_codes)) neu.kostenart_codes = [...z.codes];
    if (z.schluessel !== undefined && (z.schluessel || null) !== (p.schluessel ?? null)) {
      neu.schluessel = (z.schluessel || null) as Umlageschluessel | null;
    }
    if (Object.keys(neu).length > 1) positionen.push(neu);
  });
  if (positionen.length) b.positionen = positionen;
  if (entfernt.length) b.entfernte_positionen = entfernt;
  const nachgetragen: NonNullable<AbrechnungBerichtigung["neue_positionen"]> = [];
  (f.neu ?? []).forEach((n, i) => {
    const name = n.text.trim() || `Nachgetragene Zeile ${i + 1}`;
    if (!n.text.trim()) { fehler.push(`${name}: bitte die Bezeichnung eintragen, wie die Kostenart heißen soll.`); return; }
    if (e.positionen.some((p) => p.kostenart_text.trim().toLowerCase() === n.text.trim().toLowerCase())) {
      fehler.push(`${name}: eine Zeile mit diesem Namen steht schon in der Abrechnung.`);
      return;
    }
    if (n.codes.length === 0) fehler.push(`${name}: bitte die Kostenart wählen.`);
    if (!n.schluessel) fehler.push(`${name}: bitte den Verteilerschlüssel wählen.`);
    const zeile: NonNullable<AbrechnungBerichtigung["neue_positionen"]>[number] = {
      kostenart_text: n.text.trim(), kostenart_codes: [...n.codes], schluessel: n.schluessel as Umlageschluessel,
    };
    betrag("betrag", n.gesamt, null, `${name}, gesamt`, (w) => { zeile.gesamt_cent = w; });
    betrag("betrag", n.einheit, null, `${name}, Anteil der Einheit`, (w) => { zeile.betrag_einheit_cent = w; });
    if (zeile.gesamt_cent == null && zeile.betrag_einheit_cent == null) fehler.push(`${name}: bitte mindestens einen Betrag eintragen.`);
    nachgetragen.push(zeile);
  });
  if (nachgetragen.length) b.neue_positionen = nachgetragen;
  return { berichtigung: b, fehler };
}

/* Was die Berichtigung an den Verteilerschluesseln des Hauses geaendert hat
   (ADR 0309, Punkt 4), in hoechstens zwei Saetzen. Nur Worte fuer das, was
   der Server sagt; die Rechenprobe ist sein Ergebnis, nicht unseres. */
export function praxisSaetze(r: AbrechnungBerichtigt): string[] {
  const saetze: string[] = [];
  const name = (code: string) => kostenart(code)?.bezeichnung ?? code;
  const geaendert = (r.praxis?.bestaetigt ?? []).filter((x) => x.vorher !== null && x.vorher !== x.schluessel);
  if (geaendert.length > 0) {
    saetze.push(`Im Objekt gilt jetzt ${geaendert.map((x) => `für ${name(x.kostenart_code)} „${schluesselWort(x.schluessel)}“ statt „${schluesselWort(x.vorher as string)}“`).join(", ")}.`);
  }
  const ausgelassen = r.praxis?.ausgelassen ?? [];
  if (ausgelassen.length > 0) {
    saetze.push(`Nicht in die Verteilerschlüssel übernommen: ${ausgelassen.map((a) => `${a.kostenart_text} (${AUSGELASSEN_GRUND_TEXT[a.grund]})`).join(", ")}.`);
  } else if ((r.praxis?.bleibt ?? []).length > 0) {
    /* Eine Kostenart, die eine Zeile verloren hat, behaelt ihren bestaetigten
       Schluessel; geaendert wird er unter Umlagepraxis (ADR 0309). */
    saetze.push(`Für ${(r.praxis?.bleibt ?? []).map(name).join(", ")} bleibt der bestätigte Verteilerschlüssel des Objekts stehen; ändern können Sie ihn unten.`);
  } else if (r.praxis?.fehler) {
    saetze.push("Die Verteilerschlüssel des Objekts ließen sich nicht mitspeichern; ändern Sie sie unter Umlagepraxis.");
  } else if (r.rechenprobe === false) {
    saetze.push("Die Zeilen ergeben jetzt nicht mehr das Ergebnis der Abrechnung; bitte sehen Sie die Beträge nach.");
  }
  return saetze.slice(0, 2);
}

function Berichtigen({ e, objekt, objekte, onFertig, onAbbrechen }: {
  e: Blatteckdaten;
  objekt: Objekt;
  objekte: readonly Objekt[];
  onFertig: (r: AbrechnungBerichtigt, satz: string) => void;
  onAbbrechen: () => void;
}) {
  const [hausId, setHausId] = useState(objekt.id);
  const [einheitId, setEinheitId] = useState(e.einheit_id ?? "");
  const [von, setVon] = useState(e.zeitraum_von);
  const [bis, setBis] = useState(e.zeitraum_bis);
  const [vorauszahlung, setVorauszahlung] = useState(eingabetext("betrag", e.vorauszahlung_cent));
  const [saldo, setSaldo] = useState(eingabetext("saldo", e.saldo_cent));
  const [zeilen, setZeilen] = useState<Zeilenform[]>(() => e.positionen.map((p) => ({
    gesamt: eingabetext("betrag", p.gesamt_cent), einheit: eingabetext("betrag", p.betrag_einheit_cent),
    codes: p.kostenart_codes, schluessel: p.schluessel ?? "",
  })));
  const aendereZeile = (i: number, teil: Partial<Zeilenform>) => setZeilen((z) => z.map((w, j) => (j === i ? { ...w, ...teil } : w)));
  /* Beim Lesen vergessene Zeilen, von Hand nachgetragen (ADR 0309). */
  const [neu, setNeu] = useState<Nachtragsform[]>([]);
  const aendereNeu = (i: number, teil: Partial<Nachtragsform>) => setNeu((z) => z.map((w, j) => (j === i ? { ...w, ...teil } : w)));
  /* Welche Zeilen von Hand nachgetragen sind: nur sie lassen sich entfernen.
     Die Eckdaten fuehren das nicht, das Gespeicherte des Vorschlags schon. */
  const [vonHand, setVonHand] = useState<ReadonlySet<string>>(new Set());
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string[]>([]);
  const haus = objekte.find((o) => o.id === hausId) ?? objekt;
  /* Den Nutzungszeitraum fuehren die Eckdaten nicht. Er kommt aus dem
     Vorschlag, der nach der Uebernahme die gespeicherten Werte traegt
     (Variante 1 von Lasse in #632, `gespeichert`). Bis er da ist, stehen die
     Felder nicht da und er geht nicht mit. */
  const [nutzungAlt, setNutzungAlt] = useState<{ von: string | null; bis: string | null } | null>(null);
  const [nutzungVon, setNutzungVon] = useState("");
  const [nutzungBis, setNutzungBis] = useState("");
  useEffect(() => {
    let aktiv = true;
    api().abrechnungsvorschlag(e.beleg_id)
      .then((v) => {
        const g = v.gespeichert;
        if (!aktiv || !g) return;
        setNutzungAlt({ von: g.nutzung_von, bis: g.nutzung_bis });
        setVonHand(new Set(g.positionen.filter((x) => x.von_hand).map((x) => x.kostenart_text)));
        setNutzungVon(g.nutzung_von ?? "");
        setNutzungBis(g.nutzung_bis ?? "");
      })
      .catch(() => { /* Ohne ihn bleibt die Berichtigung, wie sie war. */ });
    return () => { aktiv = false; };
  }, [e.beleg_id]);

  /* Wechsel zu einem Objekt, zu dem die Anschrift nicht passt (ADR 0391,
     #942): erst bestaetigen, dann `objekt_trotz_anschrift`. */
  const [anschriftFrage, setAnschriftFrage] = useState(false);
  async function speichern(trotzAnschrift = false) {
    const { berichtigung: roh, fehler: f } = berichtigungAus(e, objekt.id, {
      hausId, einheitId, von, bis, vorauszahlung, saldo, zeilen, neu,
      ...(nutzungAlt ? { nutzung: { von: nutzungVon, bis: nutzungBis, alt: nutzungAlt } } : {}),
    });
    if (f.length) { setFehler(f); return; }
    if (Object.keys(roh).length === 0) { setFehler(["Es ist nichts geändert."]); return; }
    const berichtigung = trotzAnschrift && roh.objekt_id ? { ...roh, objekt_trotz_anschrift: true } : roh;
    setFehler([]);
    setLaeuft(true);
    try {
      const r = await api().abrechnungBerichtigen(e.beleg_id, berichtigung);
      const neuesHaus = berichtigung.objekt_id ? objekte.find((o) => o.id === berichtigung.objekt_id) : null;
      const satz = neuesHaus
        ? `Die Abrechnung gehört jetzt zu ${objektWahltext(neuesHaus, objekte)}.`
          + (r.praxis_weggefallen ? ` Beim bisherigen Objekt sind ${anzahl(r.praxis_weggefallen)} ${r.praxis_weggefallen === 1 ? "Zeile" : "Zeilen"} der Umlagepraxis weggefallen. Legen Sie dort die Verteilerschlüssel neu fest.` : "")
        : r.geaendert.length === 0 ? "Es war schon so gespeichert." : ["Die Abrechnung ist berichtigt.", ...praxisSaetze(r)].join(" ");
      onFertig(r, satz);
    } catch (x) {
      if (x instanceof ApiFehler && x.code === "anschrift_weicht_ab" && !trotzAnschrift) {
        setLaeuft(false);
        setAnschriftFrage(true);
        return;
      }
      setFehler(x instanceof ApiFehler ? (x.maengel?.length ? x.maengel : [x.message]) : ["Unerwarteter Fehler."]);
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-a3 border-t border-beige-32 pt-a3">
      <div className="grid gap-a3 tablet:grid-cols-2">
        <Liste
          beschriftung="Objekt"
          moeglichkeiten={objekte.map((o) => ({ wert: o.id, text: objektWahltext(o, objekte, true) }))}
          value={hausId}
          onChange={(x) => { setHausId(x.target.value); setEinheitId(""); }}
          disabled={objekte.length < 2}
        />
        <Liste
          beschriftung="Einheit"
          moeglichkeiten={[
            { wert: "", text: haus.einheiten.length ? "Keine zuordnen" : "Dieses Objekt hat noch keine Einheit" },
            ...haus.einheiten.map((x, j) => ({ wert: x.id, text: einheitWahltext(x, j + 1) })),
          ]}
          value={einheitId}
          onChange={(x) => setEinheitId(x.target.value)}
        />
        <Feld beschriftung="Abrechnungszeitraum von" type="date" value={von} onChange={(x) => setVon(x.target.value)} />
        <Feld beschriftung="bis" type="date" value={bis} onChange={(x) => setBis(x.target.value)} />
        {nutzungAlt ? (
          <>
            <Feld
              beschriftung="Nutzungszeitraum von"
              type="date"
              value={nutzungVon}
              onChange={(x) => setNutzungVon(x.target.value)}
              info="Wann der Mieter die Einheit in diesem Zeitraum genutzt hat, etwa bei einem Auszug im Jahr. Leer heißt: den ganzen Abrechnungszeitraum."
            />
            <Feld beschriftung="bis" type="date" value={nutzungBis} onChange={(x) => setNutzungBis(x.target.value)} />
          </>
        ) : null}
        <Feld beschriftung="Vorauszahlungen der Einheit" inputMode="decimal" einheit="EUR" value={vorauszahlung} onChange={(x) => setVorauszahlung(x.target.value)} />
        <Feld
          beschriftung="Nachzahlung oder Guthaben"
          einheit="EUR"
          value={saldo}
          onChange={(x) => setSaldo(x.target.value)}
          info="Ein Guthaben des Mieters steht mit einem Minus davor. Eine geänderte Zeile unten ändert diesen Betrag nicht mit."
        />
      </div>
      <ul className="mt-a3 flex flex-col gap-a3">
        {e.positionen.map((p, i) => (
          <li key={i}>
            <div className="flex flex-wrap items-baseline justify-between gap-a2">
              <p className={zeilen[i]?.entfernt ? "text-klein font-medium text-text/50 line-through" : "text-klein font-medium"}>{p.kostenart_text}</p>
              {/* Nur eine von Hand nachgetragene Zeile laesst sich entfernen (ADR 0309). */}
              {vonHand.has(p.kostenart_text) ? (
                <Textknopf onClick={() => aendereZeile(i, { entfernt: !zeilen[i]?.entfernt })} className="text-klein">
                  {zeilen[i]?.entfernt ? "Doch behalten" : "Entfernen"}
                </Textknopf>
              ) : null}
            </div>
            {zeilen[i]?.entfernt ? null : (
            <>
            <div className="mt-a1 grid gap-a3 tablet:grid-cols-2">
              <Kostenartwahl
                beschriftung="Kostenart im Katalog"
                mehrfach
                werte={zeilen[i]?.codes ?? []}
                onAendern={(codes) => aendereZeile(i, { codes })}
              />
              <Liste
                beschriftung="Verteilerschlüssel"
                moeglichkeiten={SCHLUESSELAUSWAHL}
                value={zeilen[i]?.schluessel ?? ""}
                anzeige={markeFuer(zeilen[i]?.schluessel)}
                hilfe={p.schluessel_text ? `Laut Abrechnung: ${p.schluessel_text}` : undefined}
                onChange={(x) => aendereZeile(i, { schluessel: x.target.value })}
              />
            </div>
            <div className="mt-a3 grid gap-a3 tablet:grid-cols-2">
              <Feld
                beschriftung="Gesamt"
                inputMode="decimal"
                einheit="EUR"
                value={zeilen[i]?.gesamt ?? ""}
                onChange={(x) => setZeilen((z) => z.map((w, j) => (j === i ? { ...w, gesamt: x.target.value } : w)))}
              />
              <Feld
                beschriftung="Anteil der Einheit"
                inputMode="decimal"
                einheit="EUR"
                value={zeilen[i]?.einheit ?? ""}
                onChange={(x) => setZeilen((z) => z.map((w, j) => (j === i ? { ...w, einheit: x.target.value } : w)))}
              />
            </div>
            </>
            )}
          </li>
        ))}
        {neu.map((n, i) => (
          <li key={`neu-${i}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-a2">
              <p className="text-klein font-medium">Nachgetragene Zeile</p>
              <Textknopf onClick={() => setNeu((z) => z.filter((_, j) => j !== i))} className="text-klein">Verwerfen</Textknopf>
            </div>
            <div className="mt-a1 grid gap-a3 tablet:grid-cols-2">
              <Feld beschriftung="Bezeichnung wie in der Abrechnung" value={n.text} onChange={(x) => aendereNeu(i, { text: x.target.value })} />
              <Kostenartwahl beschriftung="Kostenart im Katalog" mehrfach werte={n.codes} onAendern={(codes) => aendereNeu(i, { codes })} />
              <Liste
                beschriftung="Verteilerschlüssel"
                moeglichkeiten={SCHLUESSELAUSWAHL}
                value={n.schluessel}
                anzeige={markeFuer(n.schluessel)}
                onChange={(x) => aendereNeu(i, { schluessel: x.target.value })}
              />
              <span aria-hidden="true" className="hidden tablet:block" />
              <Feld beschriftung="Gesamt" inputMode="decimal" einheit="EUR" value={n.gesamt} onChange={(x) => aendereNeu(i, { gesamt: x.target.value })} />
              <Feld beschriftung="Anteil der Einheit" inputMode="decimal" einheit="EUR" value={n.einheit} onChange={(x) => aendereNeu(i, { einheit: x.target.value })} />
            </div>
          </li>
        ))}
      </ul>
      <Textknopf
        onClick={() => setNeu((z) => [...z, { text: "", gesamt: "", einheit: "", codes: [], schluessel: "" }])}
        className="mt-a3 text-klein"
      >
        Zeile nachtragen
      </Textknopf>
      {fehler.length ? (
        <Hinweis art="fehler" titel="Nicht berichtigt" className="mt-a3">
          <ul className="list-disc pl-a4">{fehler.map((f, i) => <li key={i}>{f}</li>)}</ul>
        </Hinweis>
      ) : null}
      <div className="mt-a3 flex flex-wrap items-center justify-end gap-a2">
        <Knopf art="still" onClick={onAbbrechen} disabled={laeuft}>Abbrechen</Knopf>
        <Knopf art="primaer" onClick={() => void speichern()} disabled={laeuft}>
          {laeuft ? "Wird gespeichert …" : "Berichtigung speichern"}
        </Knopf>
      </div>
      {anschriftFrage ? (
        /* PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0391, #942). */
        <Rueckfrage
          titel="Gehört die Abrechnung zu diesem Objekt?"
          satz={`Die Anschrift auf der Abrechnung passt nicht zu ${objektWahltext(haus, objekte)}.`}
          jaText="Trotzdem dieses Objekt"
          zurueckText="Anderes Objekt wählen"
          fokusAufZurueck
          onJa={() => { setAnschriftFrage(false); void speichern(true); }}
          onZurueck={() => setAnschriftFrage(false)}
        />
      ) : null}
    </div>
  );
}
