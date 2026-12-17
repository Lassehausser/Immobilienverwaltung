"use client";

import { useState } from "react";
import {
  ANLASS_TEXT,
  type Anpassungsbestaetigung,
  type Vertragsanpassung,
  type Zustimmungsstand,
} from "@/app/anbindung";
import { betrag, betragEur, centAus, datum } from "@/app/anbindung/format";
import { Abschnitt } from "./schale";
import { Info, Kontrollkaestchen } from "./feld";
import { Knopf, Textknopf } from "./knopf";
import { Frage, STAND_TEXT } from "./zustimmung";
import { Befundzeile, Blattansicht, useBlatt } from "./blattpruefer";
import { gemeinsamerBetrag } from "@/lib/vorauszahlung-gemeinsam";
import { ANGABEN, Anpassungsangabe, ERHOEHUNG_GERECHNET, anpassungsrahmen } from "./anpassungsangabe";

/* ===========================================================================
   Die Mieterhoehungen unter dem Vertrag (ADR 0226, Issue #472 Teil 3; aus
   #470 und #469).

   Ein Mieterhoehungsschreiben, das zu einem Vertrag passt, steht bei ihm und
   wird mit ihm bestaetigt: angehakt geht es beim Uebernehmen mit und wird zur
   Mietstufe. Vorbelegt (angehakt) ist nur, was der Server vorbelegt - wenn
   Anschrift, Empfaenger und Datum nur hier passen und es etwas zu aendern
   gibt. Alles andere steht da, ohne Haken; der Vermieter entscheidet.

   "Gilt ab" und die neuen Betraege lassen sich aendern. Fehlt eines davon im
   Schreiben, ist das Feld leer und muss vor dem Uebernehmen gefuellt werden.
   Die Oberflaeche rechnet nichts: sie liest die Felder ab und schickt sie.

   Seit dem 2026-10-23 nach Regel 9 (#1177, Punkt 2): klar gelesen mit Haken
   und Stift, unsicher mit „prüfen“, wie auf der Belegseite
   (`Anpassungsangabe`), und mit Rahmen auf dem Blatt.
   =========================================================================== */

const BETRAEGE = [
  { feld: "kaltmiete_cent", angabe: "kaltmiete_neu_cent", beschriftung: "Kaltmiete je Monat" },
  { feld: "vorauszahlung_betriebskosten_cent", angabe: "vorauszahlung_betriebskosten_neu_cent", beschriftung: "Vorauszahlung Betriebskosten" },
  { feld: "vorauszahlung_heizkosten_cent", angabe: "vorauszahlung_heizkosten_neu_cent", beschriftung: "Vorauszahlung Heizkosten" },
] as const;

/* „Betriebs- und Heizkosten zusammen“ gilt auch fuer die Mieterhoehung
   (#1649, ADR 0344 Folgen vom 2026-11-11): eine Zeile statt zwei, wie am
   Vertrag. Welcher Betrag gilt, waehlt der Server (`gemeinsamerBetrag`):
   die Betriebskosten, sonst die Heizkosten. Die Zeile zeigt deshalb das
   Feld, das der Server nimmt; gerechnet wird nichts. */
const BK = "vorauszahlung_betriebskosten_cent";
const HK = "vorauszahlung_heizkosten_cent";
export const GEMEINSAM_BESCHRIFTUNG = "Vorauszahlung Betriebs- und Heizkosten";

/* Das Feld, das beim gemeinsamen Betrag als die eine Zeile steht. Gewaehlt
   wird aus dem Gelesenen, nicht aus dem Getippten: sonst springt die Zeile
   beim Tippen auf das andere Feld und verliert den Fokus. Die Regel des
   Servers entscheidet; nimmt sie die Heizkosten, weil die Betriebskosten
   leer oder 0 sind, steht deren Feld. */
export function gemeinsamesFeld(bk: number | null, hk: number | null): typeof BK | typeof HK {
  const r = gemeinsamerBetrag(bk, hk);
  return r.betriebskostenCent !== null && r.betriebskostenCent !== bk ? HK : BK;
}

/* Die Lesung zu einem Formularfeld. */
const lesungVon = (form: string): string | undefined => ANGABEN.find((g) => g.form === form)?.lesung;

export type Anpassungsform = { an: boolean; gilt_ab: string; betraege: Record<string, string> };

/* Wie ein Schreiben im Formular anfaengt: angehakt, wenn vorbelegt und noch
   nicht angewendet; Datum und Betraege aus dem Blatt. */
export function anfangsform(a: Vertragsanpassung): Anpassungsform {
  return {
    an: a.vorbelegt && !a.angewendet,
    gilt_ab: a.gilt_ab ?? "",
    betraege: Object.fromEntries(BETRAEGE.map((b) => [b.feld, a.neu[b.feld] === null ? "" : betrag(a.neu[b.feld])])),
  };
}

/* Der Schluessel eines Schreibens: der Brief (ADR 0392). Eine Datei mit zwei
   Briefen traegt zweimal dieselbe `beleg_id`; ohne `schreiben_id` (aeltere
   Staende) gilt die Datei (#905). */
export function briefVon(a: Pick<Vertragsanpassung, "beleg_id" | "schreiben_id">): string {
  return a.schreiben_id ?? a.beleg_id;
}

/* Wie ein Schreiben im Satz heisst: nach seinem Datum, sonst nach seinem Anlass. */
export function schreibenName(a: Vertragsanpassung): string {
  return a.schreiben_datum ? `Schreiben vom ${datum(a.schreiben_datum)}` : a.anlass ? ANLASS_TEXT[a.anlass] : "Schreiben";
}

/* Was vor dem Uebernehmen fehlt, je angehaktem Schreiben. Der Server prueft
   dasselbe noch einmal (`bestaetigungsmaengel`) und nennt alles auf einmal. */
export function anpassungsmaengel(liste: readonly Vertragsanpassung[], formen: Record<string, Anpassungsform>): string[] {
  const maengel: string[] = [];
  for (const a of liste) {
    const f = formen[briefVon(a)];
    if (!f?.an) continue;
    if (f.gilt_ab.trim() === "") maengel.push(`${schreibenName(a)}: Ab wann gilt die neue Miete? Bitte das Datum eintragen.`);
    if (BETRAEGE.every((b) => (f.betraege[b.feld] ?? "").trim() === "")) {
      maengel.push(`${schreibenName(a)}: Bitte den neuen Betrag in Euro eintragen.`);
    }
  }
  return maengel;
}

/* Was mit dem Vertrag zur Uebernahme geht: jedes angehakte Schreiben, mit
   Datum und Betraegen, wie sie im Formular stehen. Ein leeres Betragsfeld
   heisst: dieser Betrag aendert sich nicht. */
export function bestaetigungen(liste: readonly Vertragsanpassung[], formen: Record<string, Anpassungsform>): Anpassungsbestaetigung[] {
  return liste
    .filter((a) => formen[briefVon(a)]?.an)
    .map((a) => {
      const f = formen[briefVon(a)];
      const cent = (feld: string) => {
        const text = (f.betraege[feld] ?? "").trim();
        return text === "" ? null : centAus(text);
      };
      return {
        beleg_id: a.beleg_id,
        /* Der Brief, sonst sagt der Server `brief_nicht_genannt` (#905). */
        ...(a.schreiben_id ? { schreiben_id: a.schreiben_id } : {}),
        gilt_ab: f.gilt_ab.trim(),
        kaltmiete_neu_cent: cent("kaltmiete_cent"),
        vorauszahlung_betriebskosten_neu_cent: cent("vorauszahlung_betriebskosten_cent"),
        vorauszahlung_heizkosten_neu_cent: cent("vorauszahlung_heizkosten_cent"),
      };
    });
}

export function MieterhoehungenZumVertrag({
  anpassungen,
  formen,
  onAendern,
  gezeigt = null,
  onAnsehen,
  gemeinsam = false,
}: {
  anpassungen: readonly Vertragsanpassung[];
  /* Am Vertrag „Betriebs- und Heizkosten zusammen“ angehakt (#1649). */
  gemeinsam?: boolean;
  formen: Record<string, Anpassungsform>;
  onAendern: (belegId: string, form: Anpassungsform) => void;
  /* Welches Schreiben gerade links statt des Vertrags steht (#920, Notiz 15;
     Wahl Nico am 2026-10-12). Mit `onAnsehen` zeigt der Knopf das Schreiben
     dort; ohne bleibt es beim Blatt in der Karte. */
  gezeigt?: string | null;
  onAnsehen?: (a: Vertragsanpassung | null) => void;
}) {
  /* Abgeloeste und vor dem Abrechnungsjahr liegende Schreiben stehen
     zugeklappt unter den uebrigen (#905; die Grenze rechnet der Server,
     ADR 0392 Punkt 6). Ein angehaktes bleibt immer sichtbar. */
  const [aelterAuf, setAelterAuf] = useState(false);
  if (anpassungen.length === 0) return null;
  const zugeklappt = (a: Vertragsanpassung) => (a.abgeloest || a.vor_dem_abrechnungsjahr) && !(formen[briefVon(a)] ?? anfangsform(a)).an;
  const vorne = anpassungen.filter((a) => !zugeklappt(a));
  const aelter = anpassungen.filter(zugeklappt);
  const zeile = (a: Vertragsanpassung) => (
    <Schreiben
      key={briefVon(a)}
      a={a}
      form={formen[briefVon(a)] ?? anfangsform(a)}
      onAendern={(f) => onAendern(briefVon(a), f)}
      gemeinsam={gemeinsam}
      links={onAnsehen ? { gezeigt: gezeigt === a.beleg_id, umschalten: () => onAnsehen(gezeigt === a.beleg_id ? null : a) } : null}
    />
  );
  return (
    <Abschnitt
      titel="Mieterhöhungen zu diesem Vertrag"
      className="mt-a4"
    >
      <ul className="flex flex-col gap-a4">
        {vorne.map(zeile)}
        {aelter.length > 0 && aelterAuf ? aelter.map(zeile) : null}
      </ul>
      {aelter.length > 0 ? (
        <Textknopf className="mt-a3 text-klein" aria-expanded={aelterAuf} onClick={() => setAelterAuf((x) => !x)}>
          {aelterAuf ? "Ältere Schreiben zuklappen" : `Ältere Schreiben (${aelter.length})`}
        </Textknopf>
      ) : null}
    </Abschnitt>
  );
}

/* Im Infoknopf am Kaestchen (#1650, Notiz 11). */
export const HAKEN_INFO = "Angehakt wird das Schreiben mit diesem Vertrag übernommen und zur Mietstufe. Ohne Haken wird es nicht mit diesem Vertrag übernommen und bleibt, wo es ist.";

function Schreiben({ a, form, onAendern, gemeinsam = false, links = null }: {
  a: Vertragsanpassung;
  gemeinsam?: boolean;
  form: Anpassungsform;
  onAendern: (f: Anpassungsform) => void;
  /* Das Blatt links statt in der Karte (#920): ob es gerade dort steht. */
  links?: { gezeigt: boolean; umschalten: () => void } | null;
}) {
  const [blattAuf, setBlattAuf] = useState(false);
  const [seite, setSeite] = useState(1);
  const { blatt, blattfehler, neuLaden } = useBlatt(a.beleg_id, blattAuf && links === null);
  const [offen, setOffen] = useState<ReadonlySet<string>>(new Set());
  const [aktiverRahmen, setAktiverRahmen] = useState<string | null>(null);

  /* Beim gemeinsamen Betrag eine Zeile: das Feld, das der Server nimmt,
     unter dem gemeinsamen Namen; das andere faellt weg (#1649). */
  const eine = gemeinsam ? gemeinsamesFeld(a.neu[BK] ?? null, a.neu[HK] ?? null) : null;
  const andere = eine === null ? null : eine === BK ? HK : BK;
  /* Was am weggefallenen Feld gelesen ist (prüfen, Fundstelle), steht an der
     einen Zeile, wenn sie selbst nichts traegt, wie am Vertrag
     (`befundfelderDerZeile`). */
  const feldDerZeile = (lesung: string, form: string) =>
    a.felder?.[lesung] ?? (form === eine && andere !== null ? a.felder?.[lesungVon(andere) ?? ""] : undefined);
  /* Ein Rahmen fuer die eine Zeile: ihrer, sonst der des weggefallenen
     Feldes, unter ihrem Schluessel, damit Zeile und Rahmen sich gegenseitig
     hervorheben. */
  const alle = anpassungsrahmen(a.felder);
  const eigenerDa = eine !== null && alle.some((r) => r.schluessel === lesungVon(eine));
  const rahmen = eine === null || andere === null ? alle : alle
    .filter((r) => r.schluessel !== lesungVon(andere) || !eigenerDa)
    .map((r) => (r.schluessel === lesungVon(BK) || r.schluessel === lesungVon(HK)
      ? { ...r, schluessel: lesungVon(eine) ?? r.schluessel, beschriftung: GEMEINSAM_BESCHRIFTUNG }
      : r));
  const angaben = ANGABEN
    .filter((g) => eine === null || (g.form !== BK && g.form !== HK) || g.form === eine)
    .map((g) => (eine !== null && g.form === eine ? { ...g, beschriftung: GEMEINSAM_BESCHRIFTUNG } : g));
  const betraegeKurz = BETRAEGE
    .filter((b) => eine === null || (b.feld !== BK && b.feld !== HK) || b.feld === eine)
    .map((b) => (eine !== null && b.feld === eine ? { ...b, beschriftung: GEMEINSAM_BESCHRIFTUNG } : b));

  if (a.angewendet) {
    return (
      <li className="border-b border-beige-32 pb-a3 last:border-b-0">
        <p className="font-medium">{schreibenName(a)}</p>
        <p className="mt-a1 text-klein text-text/60">Schon als Mietstufe übernommen.</p>
        <MieterAntwort a={a} />
      </li>
    );
  }

  return (
    <li className="border-b border-beige-32 pb-a4 last:border-b-0">
      {/* Das Kaestchen sagt, was es tut; „vorbelegt“ ist weg (#1650,
          Notiz 11; Entwurf mit Nico am 2026-11-11). Was ohne Haken
          geschieht, steht im Infoknopf daneben, nicht als Satz darunter
          (Nico: „unnötig“). Bis dahin stand es nur am Abschnitt. */}
      <div className="flex items-start gap-a2">
        <Kontrollkaestchen
          beschriftung={`${schreibenName(a)} gehört zu diesem Vertrag`}
          checked={form.an}
          onChange={(e) => onAendern({ ...form, an: e.target.checked })}
        />
        <span className="mt-a2"><Info beschriftung="Was der Haken bewirkt" text={HAKEN_INFO} /></span>
      </div>
      <p className="mt-a1 text-klein text-text/60">
        {a.anlass ? `${ANLASS_TEXT[a.anlass]}. ` : ""}
        {a.satz}
        {a.erhoehung_cent !== null ? ` Erhöhung um ${betragEur(a.erhoehung_cent)}.` : ""}
        {a.erhoehung_cent === null && a.erhoehung_gerechnet_cent != null
          ? ` Erhöhung um ${betragEur(a.erhoehung_gerechnet_cent)}, ${ERHOEHUNG_GERECHNET}.`
          : ""}
        {a.nur_bestaetigung ? " Das Schreiben bestätigt die geltende Miete." : ""}
      </p>
      {a.befunde.length > 0 ? (
        <div className="mt-a2 flex flex-col gap-a1">
          {a.befunde.map((b, i) => <Befundzeile key={i} b={b} />)}
        </div>
      ) : null}

      {form.an ? (
        <div className="mt-a3">
          {angaben.map((g) => {
            const datumsangabe = g.form === "gilt_ab";
            const geladen = datumsangabe ? a.gilt_ab ?? "" : a.neu[g.form] === null ? "" : betrag(a.neu[g.form]);
            const text = datumsangabe ? form.gilt_ab : form.betraege[g.form] ?? "";
            return (
              <div key={g.form}>
                <Anpassungsangabe
                  beschriftung={g.beschriftung}
                  art={g.art}
                  text={text}
                  geladen={geladen}
                  feld={feldDerZeile(g.lesung, g.form)}
                  offen={offen.has(g.form)}
                  onOeffnen={() => setOffen((o) => new Set(o).add(g.form))}
                  onText={(t) => onAendern(datumsangabe ? { ...form, gilt_ab: t } : { ...form, betraege: { ...form.betraege, [g.form]: t } })}
                  /* Ohne gelesenen Betrag ist die Kaltmiete Pflicht, wie auf der Belegseite. */
                  pflicht={datumsangabe || (g.lesung === "kaltmiete_neu" && a.betrag_fehlt)}
                  bisherCent={datumsangabe ? null : a.alt_laut_blatt[g.form]}
                  aktiv={aktiverRahmen === g.lesung}
                  onAktiv={(an) => setAktiverRahmen(an ? g.lesung : null)}
                />
                {datumsangabe && a.gilt_ab === null ? (
                  <p className="mt-a1 text-klein text-text/60">Das Schreiben nennt keinen Stichtag.</p>
                ) : datumsangabe && a.stichtag_aus_schreiben && a.stichtag_satz ? (
                  <p className="mt-a1 text-klein text-text/60">{a.stichtag_satz}</p>
                ) : null}
                {!datumsangabe && a.unveraendert?.[g.form] ? (
                  <p className="mt-a1 text-klein text-text/60">Unverändert gegenüber dem, was vorher gilt.</p>
                ) : null}
              </div>
            );
          })}
          {a.betrag_fehlt ? (
            <p className="mt-a2 text-klein text-text/60">
              Aus dem Schreiben ist kein Betrag in Euro gelesen. Bitte tragen Sie die neue Miete ein.
            </p>
          ) : null}
        </div>
      ) : (
        /* Auch ohne Haken: was das Schreiben aendert, ab wann (#905).
           PLATZHALTER: Wortlaut offen, Meldungsdurchsicht. */
        <p className="mt-a2 text-klein">
          {form.gilt_ab ? <>Ab <span className="zahlen">{datum(form.gilt_ab)}</span>: </> : "Ohne Stichtag: "}
          {betraegeKurz.filter((b) => (form.betraege[b.feld] ?? "").trim() !== "")
            .map((b) => `${b.beschriftung} ${form.betraege[b.feld]} €`)
            .join(", ") || "kein Betrag gelesen"}
        </p>
      )}

      {links ? (
        /* Ein Knopf statt eines Textknopfs (#920, Notiz 15: „übersehen“). */
        <Knopf art="sekundaer" groesse="klein" className="mt-a3" onClick={links.umschalten} aria-pressed={links.gezeigt}>
          {links.gezeigt ? "Vertrag ansehen" : "Schreiben ansehen"}
        </Knopf>
      ) : (
        <Textknopf onClick={() => setBlattAuf((x) => !x)} className="mt-a2 text-klein">
          {blattAuf ? "Schreiben zuklappen" : "Schreiben ansehen"}
        </Textknopf>
      )}
      {blattAuf && links === null ? (
        <div className="mt-a2">
          <Blattansicht
            ansicht={blatt}
            fehler={blattfehler}
            rahmen={rahmen}
            aktiv={aktiverRahmen}
            onAktiv={setAktiverRahmen}
            seite={seite}
            onSeite={setSeite}
            onNeuLaden={neuLaden}
            dokument="des Schreibens"
          />
        </div>
      ) : null}
    </li>
  );
}

/* ===========================================================================
   Die Antwort des Mieters auf eine schon übernommene Erhöhung (Issue #472,
   ADR 0226). Steht an jedem angewendeten Schreiben, dessen Anpassung noch
   eine Antwort annimmt (`anpassung.antwort_moeglich`), auch wenn keine
   Zustimmung nötig war. Eingetragen wird wie bei der offenen Zustimmung am
   Objekt (`Frage` aus zustimmung.tsx): Ja mit Datum, oder Nein mit dem
   vereinbarten Betrag. Ein Nein nimmt die Kaltmietstufe zurück oder setzt
   den vereinbarten Betrag (ADR 0119); deshalb erst ein zweiter Schritt mit
   „Nein eintragen“, nicht ein einzelner Knopf (Lasse, #472).
   =========================================================================== */
function MieterAntwort({ a }: { a: Vertragsanpassung }) {
  const [offen, setOffen] = useState(false);
  const [stand, setStand] = useState<Zustimmungsstand | null>(null);
  const anpassung = a.anpassung;
  if (stand) return <p className="mt-a2 text-klein text-green">{STAND_TEXT[stand]}</p>;
  if (!anpassung?.antwort_moeglich) return null;
  if (!offen) {
    return (
      <Textknopf onClick={() => setOffen(true)} className="mt-a1 text-klein">
        Antwort des Mieters eintragen
      </Textknopf>
    );
  }
  return (
    <ul className="mt-a2">
      <Frage
        punkt={{
          mietanpassung_id: anpassung.mietanpassung_id,
          mietverhaeltnis_id: "",
          gilt_ab: a.gilt_ab ?? "",
          anlass: a.anlass ?? "",
          kaltmiete_alt_cent: a.alt_laut_blatt.kaltmiete_cent,
          kaltmiete_neu_cent: a.neu.kaltmiete_cent,
        }}
        name="der Mieter"
        onBeantwortet={setStand}
      />
    </ul>
  );
}

/** Die übernommenen Erhöhungen eines Vertrags, die noch eine Antwort des Mieters annehmen, für die Dokumentseite. */
export function antwortbareErhoehungen(anpassungen: readonly Vertragsanpassung[]): Vertragsanpassung[] {
  return anpassungen.filter((a) => a.angewendet && a.anpassung?.antwort_moeglich);
}

export function ErhoehungenNachUebernahme({ anpassungen }: { anpassungen: readonly Vertragsanpassung[] }) {
  const liste = antwortbareErhoehungen(anpassungen);
  if (liste.length === 0) return null;
  return (
    <Abschnitt titel="Mieterhöhungen zu diesem Vertrag" className="mt-a5">
      <ul className="flex flex-col gap-a3">
        {liste.map((a) => (
          <li key={briefVon(a)} className="border-b border-beige-32 pb-a3 last:border-b-0">
            <p className="font-medium">{schreibenName(a)}</p>
            <p className="mt-a1 text-klein text-text/60">
              Als Mietstufe übernommen{a.gilt_ab ? ` ab ${datum(a.gilt_ab)}` : ""}.
            </p>
            <MieterAntwort a={a} />
          </li>
        ))}
      </ul>
    </Abschnitt>
  );
}
