// Aus sechs Blaettern wird eine Praxis, und aus ihren Widerspruechen ein Befund.
//
// Warum es das gibt. Der Vermieter laedt je Wohnung eine alte
// Betriebskostenabrechnung hoch (ADR 0098). Sechs Wohnungen sind sechs
// Blaetter, und jedes traegt dieselben Gesamtkosten und dieselben
// Verteilerschluessel — nur die Wohnungsspalte unterscheidet sich. Daraus soll
// eine Zeile je Kostenart werden, die der Vermieter bestaetigen kann.
//
// **Sechs Blaetter sind sechs Lesungen derselben gedruckten Zahl und nicht
// sechs unabhaengige Tatsachen.** Das ist der Satz, an dem der ganze Entwurf
// haengt. Ein Unterschied bei den Gesamtkosten ist deshalb fast immer ein
// Lesefehler und fast nie eine Abweichung in der Sache. Ein Mehrheitsentscheid
// wuerde einen Lesefehler mit 5:1 ueberstimmen und dabei stillschweigend
// entscheiden — genau das, was `stelleWeiche` fuer den Widerspruch zwischen
// Stufe und Einordnung verbietet.
//
// Deshalb: nicht ein Blatt setzt die Praxis, sondern die Einigkeit. Wo keine
// klare Mehrheit steht, gibt es **keine Vorbelegung**. Dieselbe Linie zieht
// objektzuordnung.ts, und mit derselben Begruendung: ein falscher Vorschlag ist
// schlechter als keiner, weil er aussieht wie eine Antwort.
//
// Rein, ohne Netz, ohne Uhr, ohne Modell. Damit ist die Zusammenfassung mit
// sechs erfundenen Blaettern pruefbar, ohne Datenbank.
//
// Die Proben hier sind Arithmetik und keine Rechtsaussage: sie stellen fest,
// dass Zahlen nicht zusammenpassen, und behaupten nichts. Sie laufen deshalb
// immer und haengen an keinem Pruefstatus (ADR 0100). Was eine Rechtsaussage
// ist, steht in lib/umlagepruefung.ts.
//
// Nach dem Muster von `hindernisse()` in lib/rechnen.ts traegt ein Befund hier
// **keinen deutschen Satz**. Er ist eine Angabe; der Satz fuer den Vermieter
// steht in der Oberflaeche. Das ist nicht Geschmack, sondern die Besitzgrenze
// aus ADR 0053: ein vermieterlesbarer Satz in lib/ macht eine Kern-Einreichung
// freigabepflichtig.

import { SAMMELPOSITIONEN, type Umlageschluessel } from '../katalog.ts';

/** Eine Kostenart, wie sie auf einem Blatt steht. */
export type Blattposition = {
  /** Woertlich vom Blatt, nicht auf einen Katalogbegriff uebersetzt (ADR 0015). */
  kostenartText: string;
  /** Der zugeordnete Katalogcode. Null: keine Zuordnung moeglich. */
  kostenartCode: string | null;
  /**
   * Die zugeordneten Katalogcodes, einer oder mehrere, sortiert. Eine
   * Sammelzeile wie "Frisch- und Abwasser" traegt beide (ADR 0215).
   *
   * Wahlweise, damit der Nachbau in `app/anbindung/mock.ts` nicht in derselben
   * Einreichung nachziehen muss. Wo sie fehlt, gilt `kostenartCode`; gelesen
   * wird beides nur ueber `kostenartCodes()` unten.
   */
  kostenartCodes?: string[];
  /** Woertlich vom Blatt: "30 % Grundkosten nach Flaeche, 70 % nach Verbrauch". */
  schluesselText: string | null;
  /** Die Deutung des Schluesseltextes. Null: keine Deutung moeglich. */
  schluessel: Umlageschluessel | null;
  /** 30 Prozent stehen als 3000. Null: kein geteilter Schluessel. */
  grundanteilHundertstel: number | null;
  /** Der Gesamtbetrag der Kostenart fuer das ganze Haus, in Cent. */
  gesamtCent: number | null;
  /** Der Anteil der Wohnung, an die dieses Blatt ging, in Cent. */
  betragEinheitCent: number | null;
  /**
   * Nur bei `direktzuordnung`: die Wohnung, der die Kostenart zugeordnet ist,
   * die Wohnung des Blattes (ADR 0280, Punkt 6). Null: keine eindeutig.
   */
  einheitId?: string | null;
  /**
   * Eine Sammelzeile, deren Kostenarten verschiedene Schluessel haben ("Direktzuord."
   * bei Grundsteuer und Heizung, ADR 0280 Punkt 6, Lasse 2026-10-05): der
   * Schluessel je Kostenart. Dann ist `schluessel` leer, und
   * `fasseBlaetterZusammen` trennt die Zeile in eine je Schluessel.
   */
  jeKostenart?: { code: string; schluessel: Umlageschluessel; einheitId: string | null }[];
};

/** Ein gelesenes Abrechnungsblatt. Je Wohnung eines. */
export type Abrechnungsblatt = {
  belegId: string;
  /** Die Wohnung, wie sie auf dem Blatt steht. Null: nicht erkannt. */
  einheitBezeichnung: string | null;
  /**
   * Die zugeordnete Einheit, wenn der Vermieter eine gewaehlt hat. Zwei
   * Blaetter derselben Einheit im selben Jahr (Mieterwechsel, ADR 0272)
   * zaehlen fuer die Vollstaendigkeit als eine.
   */
  einheitId?: string | null;
  zeitraumVon: string | null;
  zeitraumBis: string | null;
  /** Die Gesamtflaeche des Hauses laut diesem Blatt, in Hundertstel m2. */
  gesamtflaecheHundertstel: number | null;
  /** Die Flaeche der Wohnung laut diesem Blatt, in Hundertstel m2. */
  bezugsgroesseEinheitHundertstel: number | null;
  /** Die Zahl der Einheiten laut diesem Blatt. */
  einheitenGesamt: number | null;
  vorauszahlungCent: number | null;
  /** Positiv ist eine Nachforderung. */
  saldoCent: number | null;
  positionen: Blattposition[];
};

/**
 * Wie einig sich die Blaetter ueber eine Kostenart sind.
 *
 * `mehrheit` nennt die abweichenden Blaetter und nicht nur ihre Zahl: der
 * Vermieter soll nachsehen koennen, und dafuer muss er wissen, welches.
 */
export type Einigkeit =
  | { art: 'einig' }
  | { art: 'mehrheit'; abweichendeBlaetter: string[] }
  | { art: 'ohne_mehrheit'; werte: string[] };

/** Eine Zeile, die dem Vermieter vorgelegt wird. */
export type Praxiszeile = {
  kostenartText: string;
  /** Der Code, wenn es genau einer ist. Sonst null, siehe `kostenartCodes`. */
  kostenartCode: string | null;
  /**
   * Die Codes der Mehrheit der Blaetter, sortiert. Leer: keine Zuordnung, oder
   * die Blaetter sind sich nicht einig. Wahlweise aus demselben Grund wie an
   * `Blattposition`. ADR 0215.
   */
  kostenartCodes?: string[];
  /**
   * Der vorbelegte Schluessel. **Null heisst ausdruecklich: keine
   * Vorbelegung** — entweder war keine Deutung moeglich oder die Blaetter sind
   * sich nicht einig genug.
   */
  schluessel: Umlageschluessel | null;
  grundanteilHundertstel: number | null;
  /** Der Schluesseltext des Mehrheitsblattes, fuer die Anzeige und ADR 0101. */
  schluesselText: string | null;
  gesamtCent: number | null;
  /** Auf wie vielen Blaettern diese Kostenart steht. */
  aufBlaettern: number;
  /** Wie viele Blaetter insgesamt vorlagen. */
  vonBlaettern: number;
  /**
   * **Welche** Blaetter das sind, in der Reihenfolge der Blaetter.
   *
   * ADR 0097 erlaubt die Vorbelegung nur, wenn ein Weg zum Beleg danebensteht:
   * der Vermieter muss sehen koennen, dass er selbst das entschieden hat und
   * auf welchem Blatt es stand. `aufBlaettern` nennt die Zahl, diese Liste die
   * Kennungen. → Issue #115, ADR 0146
   *
   * Alle Blaetter, auf denen die Kostenart steht — nicht nur die der Mehrheit.
   * Welche abweichen, sagt `einigkeit.abweichendeBlaetter`; zwei Listen mit
   * verschobener Bedeutung waeren schwerer zu lesen als eine mit klarer.
   */
  quelleBelegIds: string[];
  /**
   * Ob fuer jede Wohnung ein Betrag gelesen wurde.
   *
   * Entscheidet darueber, ob der Schluessel `externe_abrechnung` vorbelegt
   * werden darf. Jener Schluessel heisst "der Messdienst hat bereits verteilt,
   * hier wird nichts nachgerechnet" (ADR 0020) — und `bestaetigen.ts` verlangt
   * dann, dass die Betraege je Wohnung **exakt** den Gesamtbetrag ergeben. Ohne
   * sie laesst sich der Beleg nicht bestaetigen.
   *
   * Wer ihn trotzdem vorbelegte, schuefe den Hinderungsgrund selbst: der
   * Vermieter faende ein gefuelltes Feld vor, das ihn beim Speichern abweist.
   */
  betraegeVollstaendig: boolean;
  einigkeit: Einigkeit;
  /**
   * Nur bei `direktzuordnung`: die eine Wohnung, die alle Blaetter mit diesem
   * Schluessel nennen (ADR 0280, Punkt 6). Null: keine, oder verschiedene --
   * dann wird nicht vorbelegt.
   */
  einheitId?: string | null;
};

/**
 * Eine Probe, die nicht aufgegangen ist. Arithmetik, keine Rechtsaussage.
 *
 * Kein deutscher Satz, siehe Kopfkommentar. Die Texte stehen in
 * app/texte/proben.ts, und ein `Record<Probe['art'], …>` dort macht eine neue
 * Art ohne Text zu einem Uebersetzerfehler.
 *
 * **Bis zum 2026-09-20 stimmte der letzte Satz nicht.** `app/**` darf aus
 * diesem Ordner nichts holen (ADR 0045) und spiegelte die Liste deshalb von
 * Hand: eine neue Art hier machte drueben gar nichts rot. Seither reicht
 * `lib/vertrag.ts` den Typ weiter, und der Satz ist wieder wahr.
 * → Issue #112, ADR 0146
 */
export type Probe =
  | { art: 'blatt_fehlt'; blaetter: number; einheiten: number }
  /**
   * Die Betraege je Wohnung ergeben MEHR als der Gesamtbetrag. Ein Widerspruch
   * im Dokument: verteilt werden kann nur, was da ist.
   */
  | { art: 'summe_ueberschreitet'; kostenart: string; summeCent: number; gesamtCent: number }
  /**
   * Die Betraege je Wohnung ergeben WENIGER. Ausdruecklich kein Fehler: der
   * Fehlbetrag ist der Anteil, den der Vermieter selbst traegt — Leerstand oder
   * unterjaehriger Ein- und Auszug (ADR 0026). Gemeldet wird er trotzdem, weil
   * er eine Zahl ist, die der Vermieter sehen will.
   */
  | { art: 'summe_unter_gesamt'; kostenart: string; fehlbetragCent: number; gesamtCent: number }
  | { art: 'gesamt_uneinheitlich'; kostenart: string; werteCent: number[] }
  | { art: 'flaeche_ueberschreitet'; summeHundertstel: number; gesamtHundertstel: number }
  | { art: 'saldo_stimmt_nicht'; blatt: string; erwartetCent: number; genanntCent: number }
  | { art: 'zeitraum_uneinheitlich'; zeitraeume: string[] }
  | { art: 'schluessel_uneinheitlich'; kostenart: string; werte: string[] }
  | { art: 'kostenart_doppelt'; blatt: string; code: string; texte: string[] }
  /**
   * Auf demselben Blatt stehen eine Sammelposition und mindestens eine der
   * Einzelarten, die sie enthalten kann.
   *
   * **Kein Fehler, und deshalb auch keine Sperre.** Eine WEG-Verwaltung kann
   * die Haftpflicht getrennt ausweisen und den Rest zusammenfassen; dann sind
   * es zwei verschiedene Betraege und alles stimmt. Steckt die Einzelzeile
   * aber **auch** in der Summe, legt der Vermieter sie zweimal um. Welche
   * Lesart gilt, sagt nur das Dokument.
   *
   * `kostenart_doppelt` faengt diesen Fall nicht: die Zeilen tragen
   * verschiedene Codes. Die Saldoprobe faengt ihn nur, wenn das Blatt Saldo
   * und Vorauszahlung nennt und jede Zeile einen Betrag traegt -- und sie
   * sagt dann "Saldo stimmt nicht" und nicht, woran es liegt.
   *
   * Welcher Code welche enthalten kann, steht in `SAMMELPOSITIONEN` in
   * lib/katalog.ts. → ADR 0189, Issue #357
   */
  | { art: 'sammelposition_und_einzelposten'; blatt: string; sammelText: string; einzelTexte: string[] }
  | { art: 'kostenart_fehlt_auf_blatt'; kostenart: string; blatt: string };

export type Zusammenfassung = {
  zeilen: Praxiszeile[];
  proben: Probe[];
};

/**
 * Die Kostenarten einer Position oder Zeile, als sortierte Liste.
 *
 * Die eine Stelle, die `kostenartCodes` und den einzelnen `kostenartCode`
 * zusammenliest. Wer einen der beiden direkt liest, uebersieht bei einer
 * Sammelzeile die zweite Kostenart oder beim Nachbau der Oberflaeche die
 * einzige.
 */
export function kostenartCodes(
  p: { kostenartCode: string | null; kostenartCodes?: string[] },
): string[] {
  if (p.kostenartCodes !== undefined) return [...p.kostenartCodes].sort();
  return p.kostenartCode === null ? [] : [p.kostenartCode];
}

/** Der haeufigste Wert, und ob er eine Mehrheit hat. */
function haeufigster<T>(werte: T[]): { wert: T; anzahl: number } | null {
  if (werte.length === 0) return null;
  const zaehlung = new Map<string, { wert: T; anzahl: number }>();
  for (const w of werte) {
    const schluessel = JSON.stringify(w);
    const eintrag = zaehlung.get(schluessel);
    if (eintrag) eintrag.anzahl += 1;
    else zaehlung.set(schluessel, { wert: w, anzahl: 1 });
  }
  let bester: { wert: T; anzahl: number } | null = null;
  let gleichstand = false;
  for (const eintrag of zaehlung.values()) {
    if (bester === null || eintrag.anzahl > bester.anzahl) {
      bester = eintrag;
      gleichstand = false;
    } else if (eintrag.anzahl === bester.anzahl) {
      gleichstand = true;
    }
  }
  // Ein Gleichstand ist keine Mehrheit. 3:3 und 2:2:2 liefern hier null, und
  // der Aufrufer macht daraus "keine Vorbelegung".
  return gleichstand ? null : bester;
}

/**
 * Fasst die Blaetter eines Hauses zu einer Praxis zusammen.
 *
 * Die Reihenfolge der Zeilen folgt dem ersten Blatt, in dem eine Kostenart
 * vorkommt. Sie ist damit die Reihenfolge des Papiers und keine erfundene —
 * der Vermieter legt sein Blatt daneben.
 */
/**
 * Die eine Wohnung einer Direktzuordnung ueber alle Blaetter, die sie so
 * nennen. Verschiedene Wohnungen, oder eine Zeile ohne Wohnung: keine.
 * ADR 0280, Punkt 6.
 */
/**
 * Eine Sammelzeile mit verschiedenen Schluesseln je Kostenart, getrennt in
 * eine Teilzeile je Schluessel (und Wohnung). Rein. ADR 0280, Punkt 6.
 *
 * Jede Teilzeile traegt den Text, die Betraege und den Schluesseltext der
 * ganzen Zeile, aber nur ihre Kostenarten und ihren Schluessel. `teil` ist der
 * Schluessel, unter dem sie zusammengefasst wird; ohne Trennung null.
 */
export function teileSammelzeile(p: Blattposition): (Blattposition & { teil: string | null })[] {
  const je = p.jeKostenart ?? [];
  const gruppen = new Map<string, { schluessel: Umlageschluessel; einheitId: string | null; codes: string[] }>();
  for (const k of je) {
    const g = `${k.schluessel}|${k.einheitId ?? ''}`;
    const gruppe = gruppen.get(g) ?? { schluessel: k.schluessel, einheitId: k.einheitId, codes: [] };
    gruppe.codes.push(k.code);
    gruppen.set(g, gruppe);
  }
  if (gruppen.size <= 1) return [{ ...p, teil: null }];
  return [...gruppen.values()].map((g) => {
    const codes = [...g.codes].sort();
    return {
      ...p,
      kostenartCode: codes.length === 1 ? codes[0] : null,
      kostenartCodes: codes,
      schluessel: g.schluessel,
      einheitId: g.einheitId,
      jeKostenart: undefined,
      teil: codes.join('+'),
    };
  });
}

function eineWohnung(positionen: readonly Blattposition[]): string | null {
  const direkt = positionen.filter((p) => p.schluessel === 'direktzuordnung');
  const wohnungen = new Set(direkt.map((p) => p.einheitId ?? null));
  if (wohnungen.size !== 1) return null;
  return [...wohnungen][0];
}

export function fasseBlaetterZusammen(blaetter: Abrechnungsblatt[]): Zusammenfassung {
  const proben: Probe[] = [];
  const zeilen: Praxiszeile[] = [];
  if (blaetter.length === 0) return { zeilen, proben };

  // --- Proben ueber das ganze Haus ------------------------------------------

  const zeitraeume = [...new Set(
    blaetter
      .filter((b) => b.zeitraumVon !== null && b.zeitraumBis !== null)
      .map((b) => `${b.zeitraumVon}..${b.zeitraumBis}`),
  )];
  if (zeitraeume.length > 1) proben.push({ art: 'zeitraum_uneinheitlich', zeitraeume });

  // Wie viele Wohnungen das Haus laut den Blaettern hat. Die Zahl steht auf dem
  // Blatt selbst; so bleibt diese Funktion ohne Bestand pruefbar.
  const einheitenGenannt = haeufigster(
    blaetter.map((b) => b.einheitenGesamt).filter((e): e is number => e !== null),
  );
  const einheiten = einheitenGenannt?.wert ?? null;

  // **Das Tor fuer die Summenproben.** Fehlt ein Blatt, sind alle Summen
  // zwangslaeufig zu klein, und die Proben wuerden reihenweise anschlagen, ohne
  // etwas zu zeigen, was der eine Befund oben nicht schon sagt. Ein Befund, der
  // in einer bekannten Lage immer anschlaegt, wird nach dem zweiten Mal
  // ueberlesen — dann faengt er auch den Fall nicht mehr, fuer den er da ist.
  //
  // Gezaehlt werden Einheiten, nicht Blaetter: beim Mieterwechsel hat eine
  // Einheit zwei (ADR 0272). Ein Blatt ohne zugeordnete Einheit zaehlt fuer
  // sich, wie bisher.
  const abgedeckt = new Set(blaetter.map((b, i) => b.einheitId ?? `ohne:${i}`)).size;
  const vollstaendig = einheiten !== null && abgedeckt === einheiten;
  if (einheiten !== null && abgedeckt < einheiten) {
    proben.push({ art: 'blatt_fehlt', blaetter: abgedeckt, einheiten });
  }

  if (vollstaendig) {
    const flaechen = blaetter.map((b) => b.bezugsgroesseEinheitHundertstel);
    const gesamtflaeche = haeufigster(
      blaetter.map((b) => b.gesamtflaecheHundertstel).filter((f): f is number => f !== null),
    );
    if (gesamtflaeche !== null && flaechen.every((f) => f !== null)) {
      const summe = (flaechen as number[]).reduce((s, f) => s + f, 0);
      // **Nur nach oben.** Gemessen an den echten Blaettern: die Flaeche einer
      // Wohnung wird dort taggenau gerechnet. Die Legende sagt es woertlich —
      // "Eine unterjaehrige Nutzung fuehrt zu einer Reduktion der Einheit des
      // jeweiligen Umlageschluessels (Beispiel: halbjaehrige Nutzung bei 50 qm
      // = 25 qm)". In jedem Jahr mit einem Mieterwechsel bleibt die Summe
      // deshalb rechtmaessig unter der Gesamtflaeche, und eine Gleichheitsprobe
      // schluege dort an, wo nichts falsch ist. Umgekehrt ist eine Summe UEBER
      // der Gesamtflaeche ein Widerspruch im Dokument.
      if (summe > gesamtflaeche.wert) {
        proben.push({
          art: 'flaeche_ueberschreitet',
          summeHundertstel: summe,
          gesamtHundertstel: gesamtflaeche.wert,
        });
      }
    }
  }

  // --- Proben je Blatt ------------------------------------------------------

  for (const blatt of blaetter) {
    // Zwei Texte desselben Blattes auf demselben Katalogcode. Kein Fehler der
    // Datenbank — die laesst es zu, und zwar mit Absicht —, aber eine Frage an
    // den Vermieter: "Muell" und "Muellabfuhr" sind vielleicht dasselbe und
    // vielleicht nicht.
    //
    // Seit ADR 0215 zaehlt jede Kostenart einer Zeile: steht "Abwasser" einzeln
    // und zugleich in "Frisch- und Abwasser", ist das dieselbe Frage.
    const jeCode = new Map<string, string[]>();
    for (const p of blatt.positionen) {
      for (const code of kostenartCodes(p)) {
        const texte = jeCode.get(code) ?? [];
        texte.push(p.kostenartText);
        jeCode.set(code, texte);
      }
    }
    for (const [code, texte] of jeCode) {
      if (texte.length > 1) {
        proben.push({ art: 'kostenart_doppelt', blatt: blatt.belegId, code, texte });
      }
    }

    // Eine Sammelposition und eine ihrer Einzelarten auf demselben Blatt.
    // Der woertliche Text wird gemeldet und nicht der Code: der Vermieter
    // sucht die Zeile auf seinem Blatt und nicht in unserem Katalog.
    for (const [code, enthalten] of Object.entries(SAMMELPOSITIONEN)) {
      const sammel = jeCode.get(code);
      if (sammel === undefined) continue;
      const einzelTexte = enthalten.flatMap((e) => jeCode.get(e) ?? []);
      if (einzelTexte.length > 0) {
        proben.push({
          art: 'sammelposition_und_einzelposten',
          blatt: blatt.belegId,
          sammelText: sammel[0],
          einzelTexte,
        });
      }
    }

    // Summe der Kosten dieser Wohnung minus Vorauszahlung ergibt den Saldo.
    // Nur wenn jede Zeile einen Betrag traegt: eine fehlende macht die Probe
    // unbeantwortbar, und eine unbeantwortbare Probe darf nicht anschlagen.
    const betraege = blatt.positionen.map((p) => p.betragEinheitCent);
    if (
      blatt.saldoCent !== null
      && blatt.vorauszahlungCent !== null
      && betraege.length > 0
      && betraege.every((b) => b !== null)
    ) {
      const summe = (betraege as number[]).reduce((s, b) => s + b, 0);
      const erwartet = summe - blatt.vorauszahlungCent;
      if (erwartet !== blatt.saldoCent) {
        proben.push({
          art: 'saldo_stimmt_nicht',
          blatt: blatt.belegId,
          erwartetCent: erwartet,
          genanntCent: blatt.saldoCent,
        });
      }
    }
  }

  // --- Eine Zeile je Kostenart ----------------------------------------------
  //
  // Zusammengefasst wird ueber den woertlichen Text und nicht ueber den Code.
  // Der Code kann null sein, und zwei Blaetter koennen denselben Text
  // verschieden zuordnen — beides waere ein stiller Verlust, wenn der Code die
  // Klammer waere.

  //
  // Eine Sammelzeile mit verschiedenen Schluesseln je Kostenart wird vorher
  // getrennt (`teileSammelzeile`, ADR 0280 Punkt 6): Grundsteuer und Heizung
  // in einer Zeile mit "Direktzuord." werden zwei Zeilen desselben Textes,
  // die eine Direktzuordnung, die andere laut Messdienst. Die Proben je Text
  // laufen nur am ersten Teil, damit nichts doppelt gemeldet wird.

  const geteilt = blaetter.map((b) => ({ ...b, positionen: b.positionen.flatMap(teileSammelzeile) }));
  const schluesselVon = (p: { kostenartText: string; teil: string | null }) =>
    p.teil === null ? p.kostenartText : `${p.kostenartText}\u0000${p.teil}`;
  const texte: string[] = [];
  for (const blatt of geteilt) {
    for (const p of blatt.positionen) {
      if (!texte.includes(schluesselVon(p))) texte.push(schluesselVon(p));
    }
  }
  const gemeldet = new Set<string>();

  for (const klammer of texte) {
    const text = klammer.split('\u0000')[0];
    const ersterTeil = !gemeldet.has(text);
    gemeldet.add(text);
    const treffer = geteilt
      .map((b, i) => ({ blatt: blaetter[i], position: b.positionen.find((p) => schluesselVon(p) === klammer) }))
      .filter((t): t is { blatt: Abrechnungsblatt; position: Blattposition & { teil: string | null } } =>
        t.position !== undefined);

    // Eine Kostenart, die auf einem Blatt fehlt, ist **kein** Widerspruch: eine
    // Wohnung kann eine Kostenart rechtmaessig nicht tragen, etwa bei
    // Direktzuordnung oder bei gewerblicher Nutzung. Gemeldet wird es
    // trotzdem, damit es nicht unbemerkt bleibt.
    if (ersterTeil && treffer.length < blaetter.length) {
      for (const b of blaetter) {
        if (!b.positionen.some((p) => p.kostenartText === text)) {
          proben.push({ art: 'kostenart_fehlt_auf_blatt', kostenart: text, blatt: b.belegId });
        }
      }
    }

    // Der Schluessel. Verglichen wird die Deutung samt Grundanteil, nicht der
    // Text: zwei Blaetter duerfen "30 % nach Flaeche" und "Grundkosten 30 %
    // Flaeche" schreiben und dasselbe meinen.
    const deutungen = treffer.map((t) => ({
      schluessel: t.position.schluessel,
      grundanteilHundertstel: t.position.grundanteilHundertstel,
    }));
    const mehrheit = haeufigster(deutungen);

    let einigkeit: Einigkeit;
    let schluessel: Umlageschluessel | null = null;
    let grundanteilHundertstel: number | null = null;
    let schluesselText: string | null = null;

    if (mehrheit === null) {
      // Kein klarer Mehrheitswert: 3:3 oder 2:2:2. Keine Vorbelegung, alle
      // Werte nebeneinander, der Vermieter waehlt.
      einigkeit = {
        art: 'ohne_mehrheit',
        werte: [...new Set(treffer.map((t) => t.position.schluesselText ?? ''))],
      };
    } else {
      const abweichende = treffer
        .filter((t) =>
          t.position.schluessel !== mehrheit.wert.schluessel
          || t.position.grundanteilHundertstel !== mehrheit.wert.grundanteilHundertstel)
        .map((t) => t.blatt.belegId);

      einigkeit = abweichende.length === 0
        ? { art: 'einig' }
        : { art: 'mehrheit', abweichendeBlaetter: abweichende };

      schluessel = mehrheit.wert.schluessel;
      grundanteilHundertstel = mehrheit.wert.grundanteilHundertstel;
      schluesselText = treffer.find((t) =>
        t.position.schluessel === mehrheit.wert.schluessel
        && t.position.grundanteilHundertstel === mehrheit.wert.grundanteilHundertstel,
      )?.position.schluesselText ?? null;

      if (abweichende.length > 0) {
        proben.push({
          art: 'schluessel_uneinheitlich',
          kostenart: text,
          werte: [...new Set(treffer.map((t) => t.position.schluesselText ?? ''))],
        });
      }
    }

    // Die Gesamtkosten. Verschiedene Werte sind fast immer ein Lesefehler und
    // bekommen deshalb eine eigene Probe, statt stillschweigend ueberstimmt zu
    // werden.
    const gesamtwerte = treffer
      .map((t) => t.position.gesamtCent)
      .filter((g): g is number => g !== null);
    const verschiedene = [...new Set(gesamtwerte)];
    if (ersterTeil && verschiedene.length > 1) {
      proben.push({ art: 'gesamt_uneinheitlich', kostenart: text, werteCent: verschiedene });
    }
    const gesamt = haeufigster(gesamtwerte);
    const gesamtCent = gesamt?.wert ?? null;

    // Die Summenprobe, und sie ist der eigentliche Gewinn aus sechs Blaettern:
    // sie faengt die ausgelassene Wohnung. Dieselbe Bauart wie in
    // `pruefeMessdienst`, und aus demselben Grund — eine fehlende Zeile faellt
    // sonst niemandem auf, weil das Ergebnis fuer jede einzelne Wohnung
    // plausibel bleibt.
    //
    // Sie laeuft nur, wenn ein Blatt je Wohnung vorliegt, die Kostenart auf
    // allen steht und jeder Betrag gelesen wurde. Sonst ist sie nicht
    // beantwortbar.
    const einzelbetraege = treffer.map((t) => t.position.betragEinheitCent);
    if (
      ersterTeil
      && vollstaendig
      && gesamtCent !== null
      && treffer.length === blaetter.length
      && einzelbetraege.every((b) => b !== null)
    ) {
      const summe = (einzelbetraege as number[]).reduce((s, b) => s + b, 0);
      // Auch hier zwei Richtungen und zwei Bedeutungen, aus demselben
      // gemessenen Grund wie bei der Flaeche. Weniger heisst: der Rest faellt
      // dem Vermieter zu, und das ist der Normalfall bei Leerstand oder
      // unterjaehrigem Einzug. Mehr heisst: es ist mehr verteilt als da war.
      if (summe > gesamtCent) {
        proben.push({ art: 'summe_ueberschreitet', kostenart: text, summeCent: summe, gesamtCent });
      } else if (summe < gesamtCent) {
        proben.push({
          art: 'summe_unter_gesamt',
          kostenart: text,
          fehlbetragCent: gesamtCent - summe,
          gesamtCent,
        });
      }
    }

    // Die Codes des Mehrheitsblattes, als Menge verglichen und nicht je Code
    // (ADR 0215, Punkt 6). Sind sich die Blaetter uneins, bleibt die Liste
    // leer und die Zeile gilt als nicht zugeordnet.
    const codes = haeufigster(treffer.map((t) => kostenartCodes(t.position)))?.wert ?? [];

    zeilen.push({
      kostenartText: text,
      kostenartCode: codes.length === 1 ? codes[0] : null,
      kostenartCodes: codes,
      schluessel,
      grundanteilHundertstel,
      schluesselText,
      gesamtCent,
      aufBlaettern: treffer.length,
      vonBlaettern: blaetter.length,
      quelleBelegIds: treffer.map((t) => t.blatt.belegId),
      betraegeVollstaendig: vollstaendig
        && treffer.length === blaetter.length
        && einzelbetraege.every((b) => b !== null),
      einigkeit,
      einheitId: schluessel === 'direktzuordnung' ? eineWohnung(treffer.map((t) => t.position)) : null,
    });
  }

  return { zeilen, proben };
}
