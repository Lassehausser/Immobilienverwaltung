import type {
  Abrechnung,
  Beleg,
  Finanzuebersicht,
  Objekt,
  OffeneRueckfragen,
  OffeneZustimmung,
} from "@/app/anbindung";
import { plusTage, termineBilden, VORLAUF } from "./termine";
import { abrechnungsjahr, datum } from "@/app/anbindung/format";

/* ===========================================================================
   Was der Wochenrueckblick zeigt (#1043; Lasse am 2026-10-13, Frage 30,
   Wortlaut und Abschnitte Nico am 2026-10-15; neu gefasst von Lasse am
   2026-10-20).

   Der Massstab seit dem 2026-10-20 (ADR 0406): eine Zeile steht hier nur,
   wenn es Geld oder ein Recht kostet, sie vier Wochen liegen zu lassen. Alles
   andere steht auf dem Start. Drei Abschnitte, und der Rueckblick kommt nur,
   wenn einer etwas hat:

     Fristen    die Frist der Betriebskostenabrechnung ab acht Wochen vorher
                bis einen Monat danach, laenger, solange der Vermieter seit
                dem Ablauf nicht da war; ein Vertragsende ab sechs Wochen
                vorher; das Ende einer Zinsbindung ab sechs Monaten vorher.
                Nach Datum.
     Abrechnungen  eine Abrechnung, die erstellt werden kann, einmal.
     Mietverträge  ein Mietvertrag, der auf eine Antwort wartet: solange, ist
                das Mietverhaeltnis nicht angelegt.

   Weggefallen am 2026-10-20: die offenen Punkte einer Abrechnung (sie werden
   beim Erstellen geprueft), Rechnungen, Zustimmungen zu Mieterhoehungen und
   „Mieterhöhung wirksam“ (die Zustimmung gilt als erteilt),
   Mieterhoehungsschreiben (klar gelesen werden sie uebernommen), neue
   Vorauszahlungen (ebenso), Rueckfragen zu eigenen Abrechnungen. Davor, am
   2026-10-15: die eigenen Uploads und die Dauerzustaende.

   Jede Zeile hat einen Titel, darunter klein, worum es geht, und rechts
   „Öffnen“ (Lasse, 2026-10-19 und 2026-10-20). Hier wird nur ausgewaehlt und
   verglichen, nicht gerechnet: Frist und Tage kommen vom Server.
   =========================================================================== */

export type Rueckblickzeile = { schluessel: string; titel: string; text: string | null; href: string };

export type Rueckblick = {
  fristen: Rueckblickzeile[];
  /** „Kann erstellt werden“, je Abrechnung einmal; `id` zum Vermerken. */
  erstellbar: (Rueckblickzeile & { id: string })[];
  mietvertraege: Rueckblickzeile[];
};

export type Rueckblicklage = {
  objekte: Objekt[];
  abrechnungen: Abrechnung[];
  zustimmungen: OffeneZustimmung[];
  finanzen: Finanzuebersicht | null;
  /** Alle Dokumente, fuer den Namen eines wartenden Mietvertrags. */
  dokumente: Beleg[];
  rueckfragen: OffeneRueckfragen["dokumente"];
};

/* Der Vorlauf je Art steht seit dem 2026-10-23 in components/termine.ts
   (`VORLAUF`), weil der Start ihn auch nimmt (#1343; Stufen offen in #1346). Was dort fehlt,
   kommt hier nicht. */

/** Die Frist der Abrechnung: ab acht Wochen vorher, bis einen Monat danach. */
const FRIST_VORHER_TAGE = 56;
const FRIST_DANACH_TAGE = 31;

/** Ob es einen Anlass gibt. Ohne Anlass kommt kein Rueckblick (#1043). */
export function hatAnlass(r: Rueckblick): boolean {
  return r.fristen.length + r.erstellbar.length + r.mietvertraege.length > 0;
}

/**
 * Die zwei Abschnitte. `heute` als JJJJ-MM-TT; `letzterBesuch` der Tag des
 * letzten Besuchs vor diesem, null ohne frueheren Besuch in diesem Browser.
 */
export function rueckblickBilden(
  lage: Rueckblicklage,
  heute: string,
  letzterBesuch: string | null,
  schonGemeldet: ReadonlySet<string> = new Set(),
): Rueckblick {
  /* Die Frist der Betriebskostenabrechnung, je Abrechnung. Nach dem Ablauf
     noch einen Monat; laenger nur, solange der Vermieter seit dem Ablauf
     nicht da war und sie also nicht gesehen haben kann. */
  const abrechnungsfristen = lage.abrechnungen
    .filter((a) => !a.abgeschlossen && a.zeitraum_bis < heute && a.frist_ende && a.tage_bis_frist !== undefined)
    .filter((a) => {
      const tage = a.tage_bis_frist!;
      if (tage > FRIST_VORHER_TAGE) return false;
      if (tage >= -FRIST_DANACH_TAGE) return true;
      return letzterBesuch === null || letzterBesuch <= a.frist_ende!;
    })
    .map((a) => {
      const tage = a.tage_bis_frist!;
      return {
        tag: a.frist_ende!,
        zeile: {
          schluessel: `f-${a.id}`,
          titel: a.objekt_bezeichnung,
          /* PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0334). */
          text: tage < 0
            ? `Betriebskostenabrechnung ${abrechnungsjahr(a)}, Frist am ${datum(a.frist_ende)} abgelaufen`
            : `Betriebskostenabrechnung ${abrechnungsjahr(a)}, Frist bis ${datum(a.frist_ende)}, noch ${tage === 1 ? "1 Tag" : `${tage} Tage`}`,
          href: a.lauf_schritt
            ? `/abrechnungen/${encodeURIComponent(a.id)}/${a.lauf_schritt}`
            : `/abrechnungen/${encodeURIComponent(a.id)}`,
        },
      };
    });

  /* Vertragsende und Zinsbindung, je mit eigenem Vorlauf. Die Frist der
     Abrechnung steht schon oben, je Abrechnung statt je Tag. */
  const weitesterVorlauf = Math.max(...Object.values(VORLAUF));
  const termine = termineBilden({ ...lage, von: heute, bis: plusTage(heute, weitesterVorlauf) })
    .filter((t) => VORLAUF[t.art] !== undefined && t.tag <= plusTage(heute, VORLAUF[t.art]!))
    .map((t) => ({
      tag: t.tag,
      zeile: { schluessel: `t-${t.art}-${t.tag}-${t.text}`, titel: t.text, text: `am ${datum(t.tag)}`, href: t.href },
    }));

  const fristen = [...abrechnungsfristen, ...termine]
    .sort((x, y) => x.tag.localeCompare(y.tag))
    .map((x) => x.zeile);

  /* Kann erstellt werden: das Abrechnungsjahr ist vorbei, und zu jeder
     Kostenart der letzten Abrechnung ist eine Rechnung da, spaetestens drei
     Monate nach dem Ende (der Server sagt beides). Einmal je Abrechnung, und
     nicht, wenn schon ihre Frist dasteht. */
  const mitFrist = new Set(abrechnungsfristen.map((f) => f.zeile.schluessel.slice(2)));
  const erstellbar = lage.abrechnungen
    .filter((a) => !a.abgeschlossen && a.zeitraum_bis < heute && !mitFrist.has(a.id) && !schonGemeldet.has(a.id))
    .filter((a) => a.vorjahresarten_belegt === true || (a.nachfrist_ende !== undefined && a.nachfrist_ende <= heute))
    .map((a) => ({ id: a.id, schluessel: `e-${a.id}`, titel: a.objekt_bezeichnung, ...erstellbarZeile(a, lage.objekte) }));

  /* Ein Mietvertrag mit offener Rueckfrage ist nicht uebernommen, und solange
     gibt es sein Mietverhaeltnis nicht. Die Rueckfragen zu eigenen
     Abrechnungen halten nichts an. Der Weg fuehrt auf die Dokumentseite, die
     den Vertrag zum Pruefen zeigt (Vertragspruefung). */
  const mietvertraege: Rueckblickzeile[] = lage.rueckfragen
    .filter((d) => d.art === "mietvertrag" && d.stand.weg !== "ohne_pruefseite")
    .map((d) => ({
      schluessel: `r-${d.beleg_id}`,
      titel: lage.dokumente.find((b) => b.id === d.beleg_id)?.name ?? "Mietvertrag",
      /* PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0334). */
      text: "Wartet auf Ihre Antwort, bis dahin ist das Mietverhältnis nicht angelegt",
      href: `/dokumente/${encodeURIComponent(d.beleg_id)}`,
    }));

  return { fristen, erstellbar, mietvertraege };
}

/**
 * Satz und Weg der Zeile „kann erstellt werden“. Seit #1288 nennt der Server
 * das faellige Vorjahr auch ohne Rechnung (#1284, Punkt 1); dann klingt
 * „kann erstellt werden“ schief. Ob eine Rechnung hineinfaellt, sagen die
 * `positionen` des Servers. Ohne Abrechnungsprinzip (ADR 0353) sind sie immer
 * leer, auch mit Rechnungen; dann steht der Satz, der fuer beide Faelle gilt.
 * Hier wird nur gelesen, kein Jahr abgeleitet (ADR 0045).
 */
function erstellbarZeile(a: Abrechnung, objekte: readonly Objekt[]): { text: string; href: string } {
  const jahr = abrechnungsjahr(a);
  const abrechnung = `/abrechnungen/${encodeURIComponent(a.id)}`;
  /* PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0334). */
  if ((a.positionen?.length ?? 0) > 0) return { text: `Betriebskostenabrechnung ${jahr} kann erstellt werden`, href: abrechnung };
  const prinzip = objekte.find((o) => o.id === a.objekt_id)?.abrechnungsprinzip ?? null;
  if (prinzip === null) return { text: `Betriebskostenabrechnung ${jahr} ist fällig.`, href: abrechnung };
  return {
    text: `Betriebskostenabrechnung ${jahr}: Noch keine Rechnung für dieses Jahr erfasst.`,
    href: `/belege/neu?objekt=${encodeURIComponent(a.objekt_id)}`,
  };
}
