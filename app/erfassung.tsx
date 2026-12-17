'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  ANGEBOTEN, SCHLUESSEL_TEXT, SCHLUESSEL_HILFE, kostenart,
  type Umlageschluessel,
} from '@/lib/katalog';
import {
  euroZuCent, centZuEuro,
  positionBetragCent, offenePunkte, offenePunkteObjekt, offenePunkteEinheit,
  offenePunkteMietverhaeltnis,
  neuesObjekt, neueEinheit, neuerBeleg, neuePosition,
  neuesMietverhaeltnis, neueVorauszahlung, neuePersonenstufe,
  LEERER_BESTAND,
  type Bestand, type Objekt, type Einheit, type Beleg, type Kostenposition,
  type Mietverhaeltnis, type Vorauszahlungsstufe, type Personenstufe,
} from '@/lib/modell';
import {
  ladeBestand, speichereBestand, neueId,
  alsSicherung, ausSicherung, type Sicherungsbefund,
} from './speicher';
import { abrechnungszeitraum, rechne } from '@/lib/rechnen';
import { hindernisText } from './texte/hindernisse';
import { offenePunkteTexte } from './texte/offene-punkte';
import Bestandswaehler from './bestandswaehler';
import { heuteOrtszeit } from './tagesgruss';

/* localStorage ist ein externer Speicher, kein React-Zustand. Diese Abfrage
   liefert bei der Auslieferung vom Server false und danach true. Damit
   stimmt die erste Darstellung im Browser mit der vom Server ueberein,
   ohne dass ein Effekt Zustand setzen muss. */
const nieAendern = () => () => {};

/* ---------------------------------------------------------------- Hilfe --- */

function Hilfe({ text }: { text: string }) {
  const [offen, setOffen] = useState(false);
  return (
    // Verlaesst die Maus das Fragezeichen, schliesst sich die Erklaerung
    // immer, auch wenn sie zuvor angeklickt wurde. Ohne das bleibt ein
    // versehentlicher Klick (z.B. Trackpad-Tippen) dauerhaft offen stehen.
    <span className="hilfe" onMouseLeave={() => setOffen(false)}>
      {/* Bewusst kein <button>: ein gesperrtes <fieldset> deaktiviert jedes
          Bedienelement darin. Die Erklärung muss aber auch dann erreichbar
          bleiben, wenn die Rechnung gespeichert und gesperrt ist. */}
      <span
        role="button"
        tabIndex={0}
        className="hilfe-knopf"
        aria-expanded={offen}
        aria-label="Erklärung anzeigen"
        onClick={() => setOffen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOffen((o) => !o);
          }
        }}
      >
        ?
      </span>
      <span className="hilfe-text" data-offen={offen ? 'ja' : 'nein'}>{text}</span>
    </span>
  );
}

function Feld({
  label, hilfe, children, hinweis,
}: {
  label: string; hilfe: string; children: React.ReactNode; hinweis?: string;
}) {
  return (
    <p className="feld">
      <label>
        <span className="feld-label">{label} <Hilfe text={hilfe} /></span>
        {children}
      </label>
      {hinweis ? <span className="feld-hinweis">{hinweis}</span> : null}
    </p>
  );
}

/** JJJJ-MM-TT als TT.MM.JJJJ. Nur Darstellung. */
function alsDatumDeutsch(iso: string): string {
  const t = iso.split('-');
  return t.length === 3 ? `${t[2]}.${t[1]}.${t[0]}` : iso;
}

/* ------------------------------------------------------------ Oberfläche --- */

export default function Erfassung() {
  const istClient = useSyncExternalStore(nieAendern, () => true, () => false);
  // Das Ankreuzkaestchen ist eine Erklaerung des Nutzers vor dem Speichern und
  // gehoert deshalb nicht in den gespeicherten Bestand. Gespeichert wird erst
  // beim Druck auf den Knopf.
  const [haken, setHakenZustand] = useState<Record<string, boolean>>({});
  // Eine eingelesene Datei wird erst geprueft und angezeigt, dann uebernommen.
  const [einlesen, setEinlesen] = useState<Sicherungsbefund | null>(null);
  // Das Wirtschaftsjahr, das gerechnet wird. Leer heisst: noch nicht gewaehlt.
  const [jahr, setJahr] = useState<string>('');
  const [bestand, setBestand] = useState<Bestand>(
    () => (typeof window === 'undefined' ? LEERER_BESTAND : ladeBestand()),
  );

  useEffect(() => {
    if (istClient) speichereBestand(bestand);
  }, [bestand, istClient]);

  if (!istClient) return <p>Wird geladen …</p>;

  const objekt: Objekt | undefined = bestand.objekte[0];
  const einheiten = bestand.einheiten.filter((e) => e.objekt_id === objekt?.id);
  const belege = bestand.belege.filter((b) => b.objekt_id === objekt?.id);
  const mietverhaeltnisse = bestand.mietverhaeltnisse.filter((m) => m.objekt_id === objekt?.id);

  const setzeObjekt = (aend: Partial<Objekt>) =>
    setBestand((b) => ({ ...b, objekte: b.objekte.map((o) => (o.id === objekt!.id ? { ...o, ...aend } : o)) }));

  const setzeEinheit = (id: string, aend: Partial<Einheit>) =>
    setBestand((b) => ({ ...b, einheiten: b.einheiten.map((e) => (e.id === id ? { ...e, ...aend } : e)) }));

  const setzeMietverhaeltnis = (id: string, aend: Partial<Mietverhaeltnis>) =>
    setBestand((b) => ({
      ...b,
      mietverhaeltnisse: b.mietverhaeltnisse.map((m) => (m.id === id ? { ...m, ...aend } : m)),
    }));

  /* Beide Zeitreihen eines Mietverhaeltnisses verhalten sich gleich, haben
     aber verschiedene Felder. Zwei Setzer statt eines generischen: der Typ
     bleibt damit an jeder Aufrufstelle geprueft. */
  const setzeVorauszahlung = (mvId: string, stufeId: string, aend: Partial<Vorauszahlungsstufe>) =>
    setBestand((b) => ({
      ...b,
      mietverhaeltnisse: b.mietverhaeltnisse.map((m) =>
        m.id === mvId
          ? {
              ...m,
              vorauszahlungen: m.vorauszahlungen.map((x) =>
                (x.id === stufeId ? { ...x, ...aend } : x)),
            }
          : m),
    }));

  const setzePersonenstufe = (mvId: string, stufeId: string, aend: Partial<Personenstufe>) =>
    setBestand((b) => ({
      ...b,
      mietverhaeltnisse: b.mietverhaeltnisse.map((m) =>
        m.id === mvId
          ? {
              ...m,
              personenstufen: m.personenstufen.map((x) =>
                (x.id === stufeId ? { ...x, ...aend } : x)),
            }
          : m),
    }));

  const entferneStufe = (
    mvId: string,
    feld: 'vorauszahlungen' | 'personenstufen',
    stufeId: string,
  ) =>
    setBestand((b) => ({
      ...b,
      mietverhaeltnisse: b.mietverhaeltnisse.map((m) =>
        m.id === mvId
          ? { ...m, [feld]: (m[feld] as Array<{ id: string }>).filter((x) => x.id !== stufeId) }
          : m),
    }));

  const setzeHaken = (id: string, wert: boolean) =>
    setHakenZustand((h) => ({ ...h, [id]: wert }));

  const setzeBeleg = (id: string, aend: Partial<Beleg>) =>
    setBestand((b) => ({ ...b, belege: b.belege.map((x) => (x.id === id ? { ...x, ...aend } : x)) }));

  const setzePosition = (belegId: string, posId: string, aend: Partial<Kostenposition>) =>
    setBestand((b) => ({
      ...b,
      belege: b.belege.map((x) =>
        x.id === belegId
          ? { ...x, positionen: x.positionen.map((p) => (p.id === posId ? { ...p, ...aend } : p)) }
          : x),
    }));

  /* ---------- Kein Objekt: Startpunkt ---------- */

  // Ein und derselbe Bereich, oben wie unten: eine Sicherung muss sich gerade
  // dann einlesen lassen, wenn noch nichts erfasst ist.
  const sicherung = (
    <>
    <h3>Daten sichern</h3>
    <p>
      Alles liegt nur in diesem Browser. Leeren Sie den Browserspeicher, ist
      es weg. Legen Sie sich deshalb regelmäßig eine Sicherungsdatei an und
      bewahren Sie sie außerhalb dieses Projektordners auf.
    </p>

    <button
      type="button"
      onClick={() => {
        const heute = heuteOrtszeit();
        const datei = new Blob([alsSicherung(bestand, heute)], { type: 'application/json' });
        const url = URL.createObjectURL(datei);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hausverwaltung-sicherung-${heute}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      Sicherung herunterladen
    </button>

    <h3>Sicherung einlesen</h3>
    <p>
      Eine zuvor heruntergeladene Datei zurückspielen. Sie wird erst geprüft
      und Ihnen angezeigt, bevor etwas ersetzt wird.
    </p>
    <input
      type="file"
      accept="application/json,.json"
      onChange={(e) => {
        const datei = e.target.files?.[0];
        if (!datei) return;
        datei.text().then((text) => setEinlesen(ausSicherung(text)));
        e.target.value = '';
      }}
    />

    {einlesen && !einlesen.ok ? (
      <p className="fehlt">Die Datei wurde nicht eingelesen: {einlesen.grund}</p>
    ) : null}

    {einlesen && einlesen.ok ? (
      <div className="einlesen">
        <p>
          Die Datei <strong>{einlesen.name ?? 'ohne Namen'}</strong> enthält{' '}
          <strong>{einlesen.objekte} Objekt</strong>,{' '}
          <strong>{einlesen.einheiten} Einheiten</strong>,{' '}
          <strong>{einlesen.mietverhaeltnisse} Mietverhältnisse</strong> und{' '}
          <strong>{einlesen.belege} Rechnungen</strong>.
        </p>
        <p>
          <strong>Achtung:</strong> Das Einlesen ersetzt alles, was gerade
          erfasst ist, derzeit {objekt ? '1 Objekt' : 'kein Objekt'},{' '}
          {einheiten.length} Einheiten, {mietverhaeltnisse.length} Mietverhältnisse
          und {belege.length} Rechnungen. Das
          lässt sich nicht rückgängig machen.
        </p>
        <button
          type="button"
          onClick={() => {
            setBestand(einlesen.bestand);
            setHakenZustand({});
            setEinlesen(null);
          }}
        >
          Jetzt einlesen und ersetzen
        </button>
        <button type="button" onClick={() => setEinlesen(null)}>Abbrechen</button>
      </div>
    ) : null}
    </>
  );

  if (!objekt) {
    return (
      <>
        <StufeHinweis />
        <Bestandswaehler />
        <h2>Noch nichts erfasst</h2>
        <p>
          Fangen Sie mit dem Objekt an. Danach die Einheiten, dann wer wann in
          ihnen gewohnt hat, und zuletzt die Rechnungen eines Jahres.
        </p>
        <button
          type="button"
          onClick={() => setBestand((b) => ({ ...b, objekte: [neuesObjekt(neueId())] }))}
        >
          Objekt anlegen
        </button>

        <section>
          {sicherung}
        </section>
      </>
    );
  }

  /* ---------- Kennzahlen für die Übersicht ---------- */

  const summeWohnflaeche = einheiten.reduce((s, e) => s + (Number(e.wohnflaeche_m2.replace(',', '.')) || 0), 0);
  const gesamtflaeche = Number(objekt.gesamtflaeche_m2.replace(',', '.')) || 0;
  const flaecheWeichtAb = gesamtflaeche > 0 && Math.abs(summeWohnflaeche - gesamtflaeche) > 0.01;

  const alleUmlagen = new Map<string, number>();
  let summeAlleBelege = 0;
  for (const b of belege) {
    for (const p of b.positionen) {
      const cent = positionBetragCent(p);
      summeAlleBelege += cent;
      alleUmlagen.set(p.kostenart_code, (alleUmlagen.get(p.kostenart_code) ?? 0) + cent);
    }
  }
  const offeneKlaerungen = belege.flatMap((b) =>
    b.positionen.filter((p) => kostenart(p.kostenart_code)?.umlagefaehigkeit === 'klaerung_erforderlich'));
  const ungeprueft = belege.filter((b) => !b.vom_nutzer_geprueft || offenePunkte(b, objekt, einheiten).length > 0).length;
  const unvollstaendigeMv = mietverhaeltnisse.filter(
    (m) => offenePunkteMietverhaeltnis(m, einheiten, mietverhaeltnisse).length > 0,
  ).length;

  /* Zur Auswahl stehen die Wirtschaftsjahre, in denen ueberhaupt etwas liegt:
     bezahlte Rechnungen und begonnene Mietverhaeltnisse. Eine freie
     Jahreszahl waere eine Einladung, ein leeres Jahr zu rechnen und die
     Meldung fuer einen Fehler zu halten. */
  const jahresvorschlaege = (() => {
    if (!objekt) return [];
    const jahre = new Set<number>();
    const merke = (datum: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) return;
      const kalenderjahr = Number(datum.slice(0, 4));
      // Ein Datum kann in das Wirtschaftsjahr desselben oder des Vorjahres
      // fallen, je nachdem wo der Jahresbeginn liegt.
      for (const j of [kalenderjahr - 1, kalenderjahr]) {
        const z = abrechnungszeitraum(objekt, j);
        if (datum >= z.von && datum <= z.bis) jahre.add(j);
      }
    };
    belege.forEach((b) => merke(b.zahlungsdatum.trim()));
    belege.forEach((b) => b.positionen.forEach((p) => merke(p.leistungszeitraum_von.trim())));
    mietverhaeltnisse.forEach((m) => merke(m.beginn.trim()));
    return [...jahre].sort((a, b) => b - a);
  })();

  const zeitraum = objekt && jahr !== '' ? abrechnungszeitraum(objekt, Number(jahr)) : null;
  const gerechnet = objekt && jahr !== '' ? rechne(bestand, objekt, Number(jahr)) : null;

  return (
    <>
      <StufeHinweis />
      <Bestandswaehler />

      {/* ============================ 1. HAUS ============================ */}
      <section>
        <h2>1. Das Objekt</h2>

        <Feld label="Bezeichnung" hilfe="Ein Name, unter dem Sie das Objekt wiedererkennen. Er erscheint später im Kopf jeder Abrechnung. Zum Beispiel „Musterstraße 12“ oder „Objekt Nord“.">
          <input value={objekt.bezeichnung} onChange={(e) => setzeObjekt({ bezeichnung: e.target.value })} />
        </Feld>

        <div className="zeile">
          <Feld label="Straße" hilfe="Die Straße, in der das Objekt steht.">
            <input value={objekt.strasse} onChange={(e) => setzeObjekt({ strasse: e.target.value })} />
          </Feld>
          <Feld label="Hausnummer" hilfe="Die Hausnummer, gegebenenfalls mit Zusatz wie „12a“.">
            <input value={objekt.hausnummer} onChange={(e) => setzeObjekt({ hausnummer: e.target.value })} />
          </Feld>
          <Feld label="Postleitzahl" hilfe="Die Postleitzahl des Objekts.">
            <input value={objekt.plz} onChange={(e) => setzeObjekt({ plz: e.target.value })} />
          </Feld>
          <Feld label="Ort" hilfe="Der Ort, in dem das Objekt steht.">
            <input value={objekt.ort} onChange={(e) => setzeObjekt({ ort: e.target.value })} />
          </Feld>
        </div>

        <Feld
          label="Gesamtfläche in m²"
          hilfe="Die Fläche, durch die geteilt wird, wenn Kosten nach Wohnfläche verteilt werden. Das ist nicht zwingend die Summe der Einheiten: Gewerbeflächen oder nie vermietete Bereiche können dazukommen. Schauen Sie in Ihre letzte Abrechnung, welche Zahl dort als Bezugsgröße steht. Ein falscher Wert verschiebt jeden einzelnen Betrag."
          hinweis={flaecheWeichtAb
            ? `Achtung: Die Summe Ihrer Einheiten ergibt ${summeWohnflaeche.toLocaleString('de-DE')} m². Das weicht ab. Beides kann richtig sein, aber prüfen Sie es.`
            : undefined}
        >
          <input value={objekt.gesamtflaeche_m2} onChange={(e) => setzeObjekt({ gesamtflaeche_m2: e.target.value })} inputMode="decimal" />
        </Feld>

        <Feld label="Was zählt für das Abrechnungsjahr?" hilfe="Zwei Möglichkeiten, und der Unterschied entscheidet, in welches Jahr eine Rechnung fällt. Beim Abflussprinzip zählt, wann Sie bezahlt haben. Beim Leistungsprinzip zählt, wann die Leistung erbracht wurde. Eine Rechnung vom Januar 2026 für Heizöl aus 2025 fällt je nach Wahl in ein anderes Jahr. Ihre letzte Abrechnung verrät, was bisher verwendet wurde. Bleiben Sie dabei, sonst fehlt oder doppelt sich ein Jahr.">
          <select value={objekt.abrechnungsprinzip} onChange={(e) => setzeObjekt({ abrechnungsprinzip: e.target.value as Objekt['abrechnungsprinzip'] })}>
            <option value="abfluss">Wann ich bezahlt habe (Abflussprinzip)</option>
            <option value="leistung">Wann die Leistung erbracht wurde (Leistungsprinzip)</option>
          </select>
        </Feld>

        <Feld label="Heizungsart" hilfe="Womit das Objekt beheizt wird. Steuert, ob nach der Heizkostenverordnung gerechnet werden muss. Bei Etagenheizungen, die jeder Mieter selbst bezahlt, entfällt die Heizkostenabrechnung. Die Angabe darf offen bleiben. Laden Sie später die Heizkostenabrechnung Ihres Messdienstes hoch, schlagen wir sie Ihnen daraus vor.">
          <select value={objekt.heizungsart} onChange={(e) => setzeObjekt({ heizungsart: e.target.value as Objekt['heizungsart'] })}>
            {/* Leer heisst "noch nicht gewaehlt" und ist etwas anderes als
                "Keine gemeinsame Heizung" ganz unten. → ADR 0149 */}
            <option value="">Weiß ich noch nicht</option>
            <option value="zentral_gas">Zentralheizung mit Gas</option>
            <option value="zentral_oel">Zentralheizung mit Öl</option>
            <option value="fernwaerme">Fernwärme</option>
            <option value="waermepumpe">Wärmepumpe</option>
            <option value="pellets">Pellets</option>
            <option value="dezentral_etagenheizung">Etagenheizung, jeder Mieter zahlt selbst</option>
            <option value="keine">Keine gemeinsame Heizung</option>
          </select>
        </Feld>

        <Feld label="Warmwasser kommt aus derselben Anlage" hilfe="Wenn Heizung und Warmwasser aus einer Quelle kommen, muss der Warmwasseranteil rechnerisch herausgelöst werden. Steht meist in der Heizkostenabrechnung des Messdienstes.">
          <input type="checkbox" checked={objekt.warmwasser_verbunden} onChange={(e) => setzeObjekt({ warmwasser_verbunden: e.target.checked })} />
        </Feld>

        <div className="zeile">
          <Feld label="Verbrauchsanteil Heizung in %" hilfe="Der Anteil der Heizkosten, der nach gemessenem Verbrauch verteilt wird. Der Rest geht nach Wohnfläche. Erlaubt ist ein Wert zwischen 50 und 70. Welcher gilt, steht in Ihrer Heizkostenabrechnung oder im Mietvertrag. Raten Sie nicht.">
            <input value={objekt.verbrauchsanteil_heizung} onChange={(e) => setzeObjekt({ verbrauchsanteil_heizung: e.target.value })} inputMode="decimal" />
          </Feld>
          <Feld label="Verbrauchsanteil Warmwasser in %" hilfe="Dasselbe für das Warmwasser. Ebenfalls zwischen 50 und 70. Beide Werte dürfen auf 70 stehen, sie beziehen sich auf verschiedene Kosten.">
            <input value={objekt.verbrauchsanteil_warmwasser} onChange={(e) => setzeObjekt({ verbrauchsanteil_warmwasser: e.target.value })} inputMode="decimal" />
          </Feld>
        </div>

        <Feld label="Das Objekt liegt in einer Eigentümergemeinschaft" hilfe="Ankreuzen, wenn es sich um eine Eigentumswohnung in einer WEG handelt. Dann kommt Ihre Kostenaufstellung vom Verwalter, und verteilt wird nach Miteigentumsanteilen.">
          <input type="checkbox" checked={objekt.ist_weg} onChange={(e) => setzeObjekt({ ist_weg: e.target.checked })} />
        </Feld>

        {objekt.ist_weg ? (
          <Feld label="Miteigentumsanteile insgesamt" hilfe="Der Nenner aus der Teilungserklärung, meist 1000 oder 10000. Ihre Einheit hat davon einen Anteil, den Sie bei der Einheit eintragen.">
            <input value={objekt.miteigentumsanteile_gesamt} onChange={(e) => setzeObjekt({ miteigentumsanteile_gesamt: e.target.value })} inputMode="decimal" />
          </Feld>
        ) : null}

        <div className="zeile">
          <Feld label="Abrechnungsjahr beginnt am Tag" hilfe="Bei den allermeisten Vermietern der 1. Januar. Nur ändern, wenn Ihr Abrechnungszeitraum tatsächlich abweicht.">
            <input value={objekt.wirtschaftsjahr_beginn_tag} onChange={(e) => setzeObjekt({ wirtschaftsjahr_beginn_tag: e.target.value })} inputMode="numeric" />
          </Feld>
          <Feld label="im Monat" hilfe="1 für Januar. Nur ändern, wenn Ihr Abrechnungszeitraum abweicht.">
            <input value={objekt.wirtschaftsjahr_beginn_monat} onChange={(e) => setzeObjekt({ wirtschaftsjahr_beginn_monat: e.target.value })} inputMode="numeric" />
          </Feld>
        </div>

        {offenePunkteObjekt(objekt).length > 0 ? (
          <p className="fehlt">
            Es fehlt noch: {offenePunkteTexte(offenePunkteObjekt(objekt), 'objekt').join(', ')}.
          </p>
        ) : (
          <p className="vollstaendig">Alle Angaben zum Objekt sind vorhanden.</p>
        )}
      </section>

      {/* ============================ 2. WOHNUNGEN ============================ */}
      <section>
        <h2>2. Die Einheiten</h2>

        {einheiten.length === 0 ? <p>Noch keine Einheit angelegt.</p> : null}

        {einheiten.map((e, i) => (
          <fieldset key={e.id}>
            <legend>Einheit {i + 1}{e.bezeichnung ? `: ${e.bezeichnung}` : ''}</legend>

            <Feld label="Bezeichnung" hilfe="Wie Sie die Einheit im Objekt benennen, zum Beispiel „EG links“ oder „Einheit 3“. Verwenden Sie bewusst keinen Mieternamen: solange wir üben, gehören keine echten Namen ins System.">
              <input value={e.bezeichnung} onChange={(x) => setzeEinheit(e.id, { bezeichnung: x.target.value })} />
            </Feld>

            <div className="zeile">
              <Feld label="Etage" hilfe="Erdgeschoss, 1. OG, Dachgeschoss. Nur zur Orientierung, wirkt sich auf keine Berechnung aus.">
                <input value={e.etage} onChange={(x) => setzeEinheit(e.id, { etage: x.target.value })} />
              </Feld>
              <Feld label="Wohnfläche in m²" hilfe="Die Fläche aus dem Mietvertrag. Der wichtigste Wert überhaupt: die meisten Kosten werden danach verteilt. Nehmen Sie die Zahl aus dem Vertrag, nicht aus einer eigenen Messung, sonst weicht Ihre Abrechnung von der Vereinbarung ab.">
                <input value={e.wohnflaeche_m2} onChange={(x) => setzeEinheit(e.id, { wohnflaeche_m2: x.target.value })} inputMode="decimal" />
              </Feld>
              {objekt.ist_weg ? (
                <Feld label="Miteigentumsanteil" hilfe="Der Anteil dieser Einheit aus der Teilungserklärung, zum Beispiel 207. Er passt fast nie zur Wohnfläche, weil Keller, Balkone und Stellplätze anders gewichtet werden.">
                  <input value={e.miteigentumsanteil} onChange={(x) => setzeEinheit(e.id, { miteigentumsanteil: x.target.value })} inputMode="decimal" />
                </Feld>
              ) : null}
            </div>

            <Feld label="Nutzung" hilfe="Wohnen oder Gewerbe. Bei Gewerbe gelten teilweise andere Regeln, zum Beispiel bei den Verwaltungskosten.">
              <select value={e.nutzungsart} onChange={(x) => setzeEinheit(e.id, { nutzungsart: x.target.value as Einheit['nutzungsart'] })}>
                <option value="wohnen">Wohnen</option>
                <option value="gewerbe">Gewerbe</option>
                <option value="gemischt">Gemischt</option>
              </select>
            </Feld>

            <Feld label="In dieser Einheit gibt es einen Kamin oder Ofen" hilfe="Ankreuzen, wenn die Einheit eine eigene Feuerstätte hat, etwa einen Kamin, Kachelofen oder Holzofen. Das ist wichtig beim Schornsteinfeger: Leistungen, die nur diese Feuerstätte betreffen, dürfen nicht auf alle Einheiten verteilt werden.">
              <input type="checkbox" checked={e.hat_feuerstaette} onChange={(x) => setzeEinheit(e.id, { hat_feuerstaette: x.target.checked })} />
            </Feld>

            <Feld label="Diese Einheit ist vermietet" hilfe="Abwählen, wenn Sie die Einheit selbst bewohnen oder sie leer steht und Sie sie nicht abrechnen. Sie zählt bei der Verteilung weiterhin mit, bekommt aber keine Abrechnung. Wichtig, damit Ihr eigener Anteil nicht versehentlich auf die Mieter fällt.">
              <input type="checkbox" checked={e.wird_vermietet} onChange={(x) => setzeEinheit(e.id, { wird_vermietet: x.target.checked })} />
            </Feld>

            {offenePunkteEinheit(e, objekt).length > 0 ? (
              <p className="fehlt">
                Es fehlt noch: {offenePunkteTexte(offenePunkteEinheit(e, objekt), 'einheit').join(', ')}.
              </p>
            ) : null}

            <button
              type="button"
              onClick={() => setBestand((b) => ({
                ...b,
                einheiten: b.einheiten.filter((y) => y.id !== e.id),
                // Das Mietverhaeltnis bleibt bestehen, verliert aber seine
                // Wohnung. Loeschen waere bequemer und wuerde Vorauszahlungen
                // und Personenzeitraeume stillschweigend mitnehmen.
                mietverhaeltnisse: b.mietverhaeltnisse.map((m) =>
                  m.einheit_id === e.id ? { ...m, einheit_id: '' } : m),
                // Verweise auf die entfernte Wohnung mitraeumen. Bleibt ein
                // Betrag je Einheit stehen, zaehlt er weiter in die Summe der
                // Kostenzeile, ist aber nirgends mehr sichtbar oder
                // korrigierbar. Die Rechnung galt dann weiter als geprueft,
                // obwohl sich ihr Inhalt geaendert hat.
                belege: b.belege.map((beleg) => {
                  const betroffen = beleg.positionen.some(
                    (p) => p.einheit_id === e.id || e.id in (p.betraege_je_einheit ?? {}),
                  );
                  if (!betroffen) return beleg;
                  return {
                    ...beleg,
                    // Der Inhalt hat sich geaendert, also verfaellt die
                    // Freigabe. Der Vermieter muss die neuen Zahlen erneut
                    // gegen das Papier halten (Regel 8, ADR 0021).
                    vom_nutzer_geprueft: false,
                    positionen: beleg.positionen.map((p) => {
                      const rest = { ...(p.betraege_je_einheit ?? {}) };
                      delete rest[e.id];
                      return {
                        ...p,
                        betraege_je_einheit: rest,
                        einheit_id: p.einheit_id === e.id ? '' : p.einheit_id,
                      };
                    }),
                  };
                }),
              }))}
            >
              Diese Einheit entfernen
            </button>
          </fieldset>
        ))}

        <button type="button" onClick={() => setBestand((b) => ({ ...b, einheiten: [...b.einheiten, neueEinheit(neueId(), objekt.id)] }))}>
          Einheit hinzufügen
        </button>
      </section>

      {/* ========================= 3. MIETVERHÄLTNISSE ========================= */}
      <section>
        <h2>3. Die Mietverhältnisse</h2>

        {einheiten.length === 0 ? (
          <p>Legen Sie zuerst mindestens eine Einheit an.</p>
        ) : null}

        {einheiten.length > 0 && mietverhaeltnisse.length === 0 ? (
          <p>Noch kein Mietverhältnis angelegt.</p>
        ) : null}

        {mietverhaeltnisse.map((m, i) => {
          const fehlt = offenePunkteTexte(
            offenePunkteMietverhaeltnis(m, einheiten, mietverhaeltnisse), 'mietverhaeltnis');
          return (
            <fieldset key={m.id}>
              <legend>
                Mietverhältnis {i + 1}{m.bezeichnung ? `: ${m.bezeichnung}` : ''}
              </legend>

              <Feld label="Bezeichnung" hilfe="Wie Sie dieses Mietverhältnis wiedererkennen. Solange wir üben, gehört hier kein echter Name hinein, sondern die Einheit, zum Beispiel „Einheit 1 oben links“. Bei einem Mieterwechsel unterscheiden Sie die beiden, etwa „EG links bis 2024“ und „EG links ab 2024“.">
                <input value={m.bezeichnung} onChange={(x) => setzeMietverhaeltnis(m.id, { bezeichnung: x.target.value })} />
              </Feld>

              <Feld label="Einheit" hilfe="Welche der oben angelegten Einheiten gemietet ist. Ändern Sie das nur, wenn Sie sich vertan haben. Ein Umzug innerhalb des Objekts ist kein geändertes Mietverhältnis, sondern ein beendetes und ein neues.">
                <select value={m.einheit_id} onChange={(x) => setzeMietverhaeltnis(m.id, { einheit_id: x.target.value })}>
                  <option value="">Einheit wählen</option>
                  {einheiten.map((e) => (
                    <option key={e.id} value={e.id}>{e.bezeichnung || 'Ohne Bezeichnung'}</option>
                  ))}
                </select>
              </Feld>

              <div className="zeile">
                <Feld label="Beginn" hilfe="Der erste Tag, an dem der Mieter die Einheit hatte, aus dem Mietvertrag. Dieser Tag zählt mit. Er entscheidet, welchen Anteil an den Kosten dieses Mietverhältnis trägt: wer am 1. Juli einzieht, trägt ungefähr die Hälfte des Jahres.">
                  <input type="date" value={m.beginn} onChange={(x) => setzeMietverhaeltnis(m.id, { beginn: x.target.value })} />
                </Feld>
                <Feld label="Ende" hilfe="Der letzte Tag des Mietverhältnisses. Auch dieser Tag zählt noch mit. Leer lassen, solange der Mieter noch wohnt." hinweis="Leer lassen, wenn das Mietverhältnis noch läuft.">
                  <input type="date" value={m.ende} onChange={(x) => setzeMietverhaeltnis(m.id, { ende: x.target.value })} />
                </Feld>
              </div>

              {/* ---------- Vorauszahlungen als Zeitreihe ---------- */}
              <h3>
                Vorauszahlungen{' '}
                <Hilfe text="Was der Mieter monatlich im Voraus zahlt. Am Ende wird diese Summe von den tatsächlichen Kosten abgezogen; daraus ergibt sich Nachzahlung oder Guthaben. Haben Sie den Betrag mitten im Mietverhältnis angepasst, tragen Sie eine zweite Zeile mit dem neuen Datum ein. Die alte bleibt stehen und gilt bis zum Tag davor." />
              </h3>

              {m.vorauszahlungen.length === 0 ? (
                <p>Noch keine Vorauszahlung eingetragen.</p>
              ) : null}

              {m.vorauszahlungen.map((v, j) => (
                <div className="zeile" key={v.id}>
                  <Feld label="Gilt ab" hilfe="Ab welchem Tag dieser Betrag gezahlt wird. Bei der ersten Zeile ist das der Beginn des Mietverhältnisses. Bei einer Anpassung der Tag, ab dem der neue Betrag fällig ist.">
                    <input
                      type="date"
                      value={v.gueltig_ab}
                      onChange={(x) => setzeVorauszahlung(m.id, v.id, { gueltig_ab: x.target.value })}
                    />
                  </Feld>
                  <Feld label="Betriebskosten je Monat (€)" hilfe="Der monatliche Betrag für Betriebskosten aus dem Vertrag. Nennt Ihr Vertrag nur eine Gesamtsumme für alle Betriebskosten, tragen Sie sie hier ein und lassen das Feld für Heizkosten leer.">
                    <input
                      value={v.betriebskosten_euro}
                      inputMode="decimal"
                      onChange={(x) => setzeVorauszahlung(m.id, v.id, { betriebskosten_euro: x.target.value })}
                    />
                  </Feld>
                  <Feld label="Heizkosten je Monat (€)" hilfe="Nur ausfüllen, wenn Ihr Vertrag die Heizkostenvorauszahlung getrennt ausweist. Sonst leer lassen.">
                    <input
                      value={v.heizkosten_euro}
                      inputMode="decimal"
                      onChange={(x) => setzeVorauszahlung(m.id, v.id, { heizkosten_euro: x.target.value })}
                    />
                  </Feld>
                  <button type="button" onClick={() => entferneStufe(m.id, 'vorauszahlungen', v.id)}>
                    Zeile {j + 1} entfernen
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setzeMietverhaeltnis(m.id, {
                  vorauszahlungen: [...m.vorauszahlungen, neueVorauszahlung(neueId())],
                })}
              >
                Vorauszahlung hinzufügen
              </button>

              {/* ---------- Personenzahl als Zeitreihe ---------- */}
              <h3>
                Personenzahl{' '}
                <Hilfe text="Wie viele Menschen in der Einheit leben. Nur nötig, wenn mindestens eine Kostenart nach Personen verteilt wird, etwa Müll. Ändert sich die Zahl mitten im Jahr, weil jemand einzieht oder auszieht, tragen Sie eine zweite Zeile mit dem Datum ein. Bruchteile mit höchstens zwei Nachkommastellen sind möglich: Wohnt ein Kind nur ungefähr die Hälfte des Jahres daheim, tragen Sie 2,5 statt 3 ein." />
              </h3>

              {m.personenstufen.length === 0 ? (
                <p>Noch keine Personenzahl eingetragen.</p>
              ) : null}

              {m.personenstufen.map((pz, j) => (
                <div className="zeile" key={pz.id}>
                  <Feld label="Gilt ab" hilfe="Ab welchem Tag diese Personenzahl gilt. Bei der ersten Zeile der Beginn des Mietverhältnisses, danach der Tag des Einzugs oder Auszugs.">
                    <input
                      type="date"
                      value={pz.gueltig_ab}
                      onChange={(x) => setzePersonenstufe(m.id, pz.id, { gueltig_ab: x.target.value })}
                    />
                  </Feld>
                  <Feld label="Anzahl Personen" hilfe="Die Zahl der Personen ab diesem Tag. Höchstens zwei Nachkommastellen, etwa 2 oder 2,23.">
                    <input
                      value={pz.personen}
                      inputMode="decimal"
                      onChange={(x) => setzePersonenstufe(m.id, pz.id, { personen: x.target.value })}
                    />
                  </Feld>
                  <button type="button" onClick={() => entferneStufe(m.id, 'personenstufen', pz.id)}>
                    Zeile {j + 1} entfernen
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setzeMietverhaeltnis(m.id, {
                  personenstufen: [...m.personenstufen, neuePersonenstufe(neueId())],
                })}
              >
                Personenzahl hinzufügen
              </button>

              {fehlt.length > 0 ? (
                <div className="fehlt">
                  {/* Als Liste, nicht als ein Satz mit Kommas: bei einer
                      Ueberschneidung steht hier ein ganzer Absatz, und der
                      ging in der Aufzaehlung unter. "Noch zu klären" statt
                      "Es fehlt noch", weil eine Ueberschneidung keine
                      fehlende Angabe ist, sondern ein Widerspruch. */}
                  <p>Noch zu klären:</p>
                  <ul>
                    {fehlt.map((punkt) => <li key={punkt}>{punkt}</li>)}
                  </ul>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => setBestand((b) => ({
                  ...b,
                  mietverhaeltnisse: b.mietverhaeltnisse.filter((y) => y.id !== m.id),
                }))}
              >
                Dieses Mietverhältnis entfernen
              </button>
            </fieldset>
          );
        })}

        {einheiten.length > 0 ? (
          <button
            type="button"
            onClick={() => setBestand((b) => ({
              ...b,
              mietverhaeltnisse: [
                ...b.mietverhaeltnisse,
                neuesMietverhaeltnis(neueId(), objekt.id, einheiten.length === 1 ? einheiten[0].id : ''),
              ],
            }))}
          >
            Mietverhältnis hinzufügen
          </button>
        ) : null}
      </section>

      {/* ============================ 4. RECHNUNGEN ============================ */}
      <section>
        <h2>4. Die Rechnungen</h2>

        {belege.length === 0 ? <p>Noch keine Rechnung erfasst.</p> : null}

        {belege.map((b, i) => {
          const summePos = b.positionen.reduce((s, p) => s + positionBetragCent(p), 0);
          const brutto = euroZuCent(b.bruttobetrag_euro);
          const differenz = brutto === null ? null : brutto - summePos;
          const offen = offenePunkteTexte(offenePunkte(b, objekt, einheiten), 'beleg');
          // Eine einmal gesetzte Bestaetigung gilt nur, solange die Rechnung
          // vollstaendig bleibt. Wer nachtraeglich ein Feld leert, verliert sie.
          const istBestaetigt = b.vom_nutzer_geprueft && offen.length === 0;
          const geprueftAngekreuzt = haken[b.id] ?? false;
          return (
            <fieldset key={b.id}>
              <legend>Rechnung {i + 1}{b.lieferant ? `: ${b.lieferant}` : ''}</legend>

              {/* Ein gesperrtes fieldset deaktiviert alle Felder darin. Der
                  Bestätigungsblock steht bewusst ausserhalb, damit "Wieder
                  bearbeiten" erreichbar bleibt. */}
              <fieldset disabled={istBestaetigt} className="felder">
              <div className="zeile">
                <Feld label="Von wem" hilfe="Wer die Rechnung gestellt hat, zum Beispiel „Stadtwerke“ oder „Hausmeister Müller“.">
                  <input value={b.lieferant} onChange={(x) => setzeBeleg(b.id, { lieferant: x.target.value })} />
                </Feld>
                <Feld label="Rechnungsnummer" hilfe="Zum Wiederfinden im Ordner. Für die Berechnung ohne Bedeutung.">
                  <input value={b.rechnungsnummer} onChange={(x) => setzeBeleg(b.id, { rechnungsnummer: x.target.value })} />
                </Feld>
              </div>

              <div className="zeile">
                <Feld label="Rechnungsdatum" hilfe="Das Datum, das auf der Rechnung steht.">
                  <input type="date" value={b.rechnungsdatum} onChange={(x) => setzeBeleg(b.id, { rechnungsdatum: x.target.value })} />
                </Feld>
                <Feld label="Bezahlt am" hilfe="Wann Sie das Geld überwiesen haben. Wichtig, wenn Sie oben das Abflussprinzip gewählt haben: dann entscheidet dieses Datum, in welches Abrechnungsjahr die Rechnung fällt.">
                  <input type="date" value={b.zahlungsdatum} onChange={(x) => setzeBeleg(b.id, { zahlungsdatum: x.target.value })} />
                </Feld>
                <Feld
                  label="Gesamtbetrag brutto (€)"
                  hilfe="Der Endbetrag der Rechnung inklusive Mehrwertsteuer. Er dient als Kontrolle: die Summe der Kostenarten darunter muss diesen Betrag ergeben."
                  hinweis={differenz !== null && differenz !== 0 && b.positionen.length > 0
                    ? `Die Zeilen darunter ergeben ${centZuEuro(summePos)} €. Es fehlen ${centZuEuro(differenz)} €.`
                    : undefined}
                >
                  <input value={b.bruttobetrag_euro} onChange={(x) => setzeBeleg(b.id, { bruttobetrag_euro: x.target.value })} inputMode="decimal" />
                </Feld>
              </div>

              <Feld label="Notiz" hilfe="Platz für alles, was Sie sich merken wollen, etwa „Rückfrage beim Verwalter offen“.">
                <input value={b.notiz} onChange={(x) => setzeBeleg(b.id, { notiz: x.target.value })} />
              </Feld>

              <h3>Was steht auf dieser Rechnung?</h3>
              {b.positionen.map((p, j) => {
                const ka = kostenart(p.kostenart_code);
                return (
                  <div key={p.id} className="position">
                    <div className="zeile">
                      <Feld label={`Kostenart ${j + 1}`} hilfe="Wählen Sie aus, worum es sich handelt. Die Liste stammt aus der Betriebskostenverordnung und ist fest vorgegeben, damit später eindeutig gerechnet werden kann.">
                        <select
                          value={p.kostenart_code}
                          onChange={(x) => setzePosition(b.id, p.id, { kostenart_code: x.target.value })}
                        >
                          <option value="">Kostenart wählen</option>
                          {/* Zur Wahl steht, was angeboten wird (ADR 0486, #1644). Ein
                              abgelegter alter Code, etwa aus dem Vorjahr, steht
                              weiter mit Namen da statt leer. */}
                          {[...(ka && !ANGEBOTEN.includes(ka) ? [ka] : []), ...ANGEBOTEN].map((k) => (
                            <option key={k.code} value={k.code}>
                              {k.bezeichnung}{k.umlagefaehigkeit === 'nein' ? ', nicht umlagefähig' : ''}
                              {k.umlagefaehigkeit === 'klaerung_erforderlich' ? ', Rückfrage' : ''}
                            </option>
                          ))}
                        </select>
                      </Feld>
                      {p.umlageschluessel === 'externe_abrechnung' ? (
                        <Feld label="Betrag (€)" hilfe="Wird aus den Beträgen je Einheit unten zusammengezählt und kann hier nicht eingetragen werden. So kann die Summe nicht von den Einzelbeträgen abweichen.">
                          <input value={centZuEuro(positionBetragCent(p))} readOnly aria-readonly="true" />
                        </Feld>
                      ) : (
                        <Feld label="Betrag (€)" hilfe="Der Teilbetrag dieser Rechnung, der auf diese Kostenart entfällt.">
                          <input value={p.betrag_euro} onChange={(x) => setzePosition(b.id, p.id, { betrag_euro: x.target.value })} inputMode="decimal" />
                        </Feld>
                      )}
                    </div>

                    {ka?.umlagefaehigkeit === 'klaerung_erforderlich' ? (
                      <div className="klaerung">
                        <p><strong>Rückfrage:</strong> {ka.klaerungshinweis}</p>
                        <Feld
                          label="Ihre Antwort"
                          hilfe="Diese Kostenart ist mehrdeutig. Erst wenn Sie entschieden haben, ob die Kosten auf die Mieter umgelegt werden dürfen, lässt sich die Rechnung speichern. Prüfen Sie den Beleg oder fordern Sie beim Verwalter eine Aufschlüsselung an."
                          hinweis={!p.klaerung_antwort ? 'Ohne Antwort lässt sich diese Rechnung nicht speichern.' : undefined}
                        >
                          <select
                            value={p.klaerung_antwort}
                            onChange={(x) => setzePosition(b.id, p.id, {
                              klaerung_antwort: x.target.value as Kostenposition['klaerung_antwort'],
                            })}
                          >
                            <option value="">Bitte entscheiden …</option>
                            <option value="umlagefaehig">Darf umgelegt werden</option>
                            <option value="nicht_umlagefaehig">Darf nicht umgelegt werden</option>
                          </select>
                        </Feld>
                        {p.klaerung_antwort === 'nicht_umlagefaehig' ? (
                          <p>
                            Diese Zeile bleibt damit bei Ihnen und erscheint in keiner
                            Mieterabrechnung. Sie wird trotzdem erfasst, damit die Rechnung
                            vollständig bleibt.
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                    {ka?.umlagefaehigkeit === 'nein' ? (
                      <p className="klaerung"><strong>Hinweis:</strong> Diese Kosten dürfen nicht auf die Mieter umgelegt werden{ka.rechtsgrundlage ? ` (${ka.rechtsgrundlage})` : ''}. Sie werden erfasst, erscheinen aber in keiner Mieterabrechnung.</p>
                    ) : null}

                    <div className="zeile">
                      <Feld label="Für welchen Zeitraum gilt diese Position?" hilfe="Manches läuft über einen Zeitraum: Gartenpflege übers Jahr, eine Versicherung über ihr Policenjahr, die Grundsteuer über das Kalenderjahr. Anderes fällt auf einen einzigen Tag, etwa der Besuch des Schornsteinfegers. Diese Angabe entscheidet mit, in welches Abrechnungsjahr die Zeile fällt.">
                        <select
                          value={p.leistung_einzeltag ? 'tag' : 'zeitraum'}
                          onChange={(x) => setzePosition(b.id, p.id, {
                            leistung_einzeltag: x.target.value === 'tag',
                            leistungszeitraum_bis: x.target.value === 'tag' ? p.leistungszeitraum_von : p.leistungszeitraum_bis,
                          })}
                        >
                          <option value="zeitraum">Über einen Zeitraum</option>
                          <option value="tag">An einem einzigen Tag</option>
                        </select>
                      </Feld>
                      <Feld
                        label={p.leistung_einzeltag ? 'Datum' : 'Gilt ab'}
                        hilfe={p.leistung_einzeltag
                          ? 'Der Tag, auf den die Position entfällt, etwa das Datum der Schornsteinfegerarbeit.'
                          : 'Ab wann die Position gilt. Bei der Grundsteuer für 2024 also der 1. Januar 2024, bei einer Versicherung der Beginn des Policenjahres.'}
                      >
                        <input
                          type="date"
                          value={p.leistungszeitraum_von}
                          onChange={(x) => setzePosition(b.id, p.id, {
                            leistungszeitraum_von: x.target.value,
                            leistungszeitraum_bis: p.leistung_einzeltag ? x.target.value : p.leistungszeitraum_bis,
                          })}
                        />
                      </Feld>
                      {!p.leistung_einzeltag ? (
                        <Feld label="bis" hilfe="Bis wann die Position gilt. Bei der Grundsteuer für 2024 also der 31. Dezember 2024.">
                          <input type="date" value={p.leistungszeitraum_bis} onChange={(x) => setzePosition(b.id, p.id, { leistungszeitraum_bis: x.target.value })} />
                        </Feld>
                      ) : null}
                      <Feld
                        label="Wie wird verteilt?"
                        hilfe={p.umlageschluessel
                          ? SCHLUESSEL_HILFE[p.umlageschluessel]
                          : 'Legt fest, wer diese Kosten trägt. Bewusst nicht vorausgefüllt: eine Voreinstellung sieht aus wie eine getroffene Entscheidung und wird dann nicht mehr geprüft. Wählen Sie hier immer selbst.'}
                        hinweis={!p.umlageschluessel && ka
                          ? `Bei dieser Kostenart üblich: ${SCHLUESSEL_TEXT[ka.standardSchluessel]}. Prüfen Sie, ob das für Ihr Objekt stimmt.`
                          : undefined}
                      >
                        <select value={p.umlageschluessel} onChange={(x) => setzePosition(b.id, p.id, { umlageschluessel: x.target.value as Umlageschluessel | '' })}>
                          <option value="">Schlüssel wählen</option>
                          {(Object.keys(SCHLUESSEL_TEXT) as Umlageschluessel[]).map((s) => (
                            <option key={s} value={s}>{SCHLUESSEL_TEXT[s]}</option>
                          ))}
                        </select>
                      </Feld>
                    </div>

                    {p.umlageschluessel === 'externe_abrechnung' ? (
                      <div className="verteilung">
                        <p className="verteilung-kopf">
                          Beträge je Einheit
                          <Hilfe text="Der Messdienst hat die Kosten bereits auf die Einheiten verteilt. Übernehmen Sie die Beträge einfach aus dem Dokument, Zeile für Zeile. Es wird nichts nachgerechnet. Einheiten, für die dort nichts steht, lassen Sie leer." />
                        </p>
                        {einheiten.length === 0 ? (
                          <p>Legen Sie zuerst oben unter Punkt 2 die Einheiten an.</p>
                        ) : (
                          <table>
                            <thead>
                              <tr><th>Einheit</th><th>Betrag (€)</th></tr>
                            </thead>
                            <tbody>
                              {einheiten.map((e) => (
                                <tr key={e.id}>
                                  <td>{e.bezeichnung || 'ohne Bezeichnung'}</td>
                                  <td>
                                    <input
                                      value={p.betraege_je_einheit[e.id] ?? ''}
                                      onChange={(x) => setzePosition(b.id, p.id, {
                                        betraege_je_einheit: {
                                          ...p.betraege_je_einheit,
                                          [e.id]: x.target.value,
                                        },
                                      })}
                                      inputMode="decimal"
                                      aria-label={`Betrag für ${e.bezeichnung || 'Einheit ohne Bezeichnung'}`}
                                    />
                                  </td>
                                </tr>
                              ))}
                              <tr>
                                <th>Summe</th>
                                <td>{centZuEuro(positionBetragCent(p))} €</td>
                              </tr>
                            </tbody>
                          </table>
                        )}
                      </div>
                    ) : null}

                    {p.umlageschluessel === 'direktzuordnung' ? (
                      <Feld label="Welche Einheit?" hilfe="Diese Kosten treffen genau eine Einheit und werden nicht verteilt.">
                        <select value={p.einheit_id} onChange={(x) => setzePosition(b.id, p.id, { einheit_id: x.target.value })}>
                          <option value="">Einheit wählen</option>
                          {einheiten.map((e) => <option key={e.id} value={e.id}>{e.bezeichnung || 'ohne Bezeichnung'}</option>)}
                        </select>
                      </Feld>
                    ) : null}

                    <button type="button" onClick={() => setzeBeleg(b.id, { positionen: b.positionen.filter((y) => y.id !== p.id) })}>
                      Zeile entfernen
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setzeBeleg(b.id, {
                  positionen: [...b.positionen, neuePosition(neueId())],
                })}
              >
                Kostenart hinzufügen
              </button>

              </fieldset>

              <div className="bestaetigen">
                {istBestaetigt ? (
                  <>
                    <p className="gespeichert">
                      Diese Rechnung ist geprüft und gespeichert. Sie darf in eine
                      Abrechnung einfließen.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        // Die Bestaetigung wird zurueckgenommen, sobald die
                        // Rechnung wieder geoeffnet wird. Sie zaehlt erst
                        // wieder, wenn erneut gespeichert wurde.
                        setzeBeleg(b.id, { vom_nutzer_geprueft: false });
                        setzeHaken(b.id, false);
                      }}
                    >
                      Wieder bearbeiten
                    </button>
                  </>
                ) : (
                  <>
                    {offen.length > 0 ? (
                      <>
                        <p>
                          <strong>Noch nicht vollständig.</strong> Solange etwas
                          fehlt, lässt sich die Rechnung nicht speichern:
                        </p>
                        <ul className="offen">
                          {offen.map((punkt) => <li key={punkt}>{punkt}</li>)}
                        </ul>
                      </>
                    ) : (
                      <p>
                        <strong>Alle Pflichtangaben sind vorhanden.</strong> Mit dem
                        Speichern bestätigen Sie, dass Sie die Zahlen mit dem Papier
                        verglichen haben.
                      </p>
                    )}
                    <Feld
                      label="Ich habe diese Rechnung geprüft und die Zahlen stimmen"
                      hilfe="Kreuzen Sie an, wenn Sie die Beträge mit dem Papier verglichen haben. Erst danach lässt sich die Rechnung speichern."
                    >
                      <input
                        type="checkbox"
                        checked={geprueftAngekreuzt}
                        onChange={(x) => setzeHaken(b.id, x.target.checked)}
                      />
                    </Feld>
                    <button
                      type="button"
                      className="speichern"
                      disabled={offen.length > 0 || !geprueftAngekreuzt}
                      onClick={() => setzeBeleg(b.id, { vom_nutzer_geprueft: true })}
                    >
                      Rechnung speichern
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                disabled={istBestaetigt}
                onClick={() => setBestand((s) => ({ ...s, belege: s.belege.filter((y) => y.id !== b.id) }))}
              >
                Diese Rechnung entfernen
              </button>
            </fieldset>
          );
        })}

        <button type="button" onClick={() => setBestand((s) => ({ ...s, belege: [...s.belege, neuerBeleg(neueId(), objekt.id)] }))}>
          Rechnung hinzufügen
        </button>
      </section>

      {/* ============================ 5. ÜBERSICHT ============================ */}
      <section>
        <h2>5. Übersicht</h2>

        <table>
          <tbody>
            <tr><th>Einheiten</th><td>{einheiten.length}</td></tr>
            <tr><th>Summe Wohnfläche</th><td>{summeWohnflaeche.toLocaleString('de-DE')} m²</td></tr>
            <tr><th>Angegebene Gesamtfläche</th><td>{gesamtflaeche.toLocaleString('de-DE')} m²</td></tr>
            <tr><th>Mietverhältnisse</th><td>{mietverhaeltnisse.length}</td></tr>
            <tr><th>davon unvollständig</th><td>{unvollstaendigeMv}</td></tr>
            <tr><th>Rechnungen</th><td>{belege.length}</td></tr>
            <tr><th>davon noch nicht geprüft</th><td>{ungeprueft}</td></tr>
            <tr><th>Summe aller Kostenzeilen</th><td>{centZuEuro(summeAlleBelege)} €</td></tr>
            <tr><th>Offene Rückfragen</th><td>{offeneKlaerungen.length}</td></tr>
          </tbody>
        </table>

        {alleUmlagen.size > 0 ? (
          <>
            <h3>Summe je Kostenart</h3>
            <table>
              <thead><tr><th>Kostenart</th><th>Betrag</th><th>Umlagefähig</th></tr></thead>
              <tbody>
                {[...alleUmlagen.entries()].map(([code, cent]) => {
                  const ka = kostenart(code);
                  return (
                    <tr key={code}>
                      <td>{ka?.bezeichnung ?? '(nicht gewählt)'}</td>
                      <td>{centZuEuro(cent)} €</td>
                      <td>{ka?.umlagefaehigkeit === 'ja' ? 'ja' : ka?.umlagefaehigkeit === 'nein' ? 'nein' : 'Rückfrage offen'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        ) : null}

      </section>

      {/* ============================ 6. ABRECHNUNG ============================ */}
      <section>
        <h2>6. Die Abrechnung</h2>

        <Feld label="Wirtschaftsjahr beginnend im Jahr" hilfe="Das Jahr, in dem der Abrechnungszeitraum anfängt. Beginnt Ihr Wirtschaftsjahr am 1. August, steht 2024 für den Zeitraum 01.08.2024 bis 31.07.2025.">
          <select value={jahr} onChange={(x) => setJahr(x.target.value)}>
            <option value="">Jahr wählen</option>
            {jahresvorschlaege.map((j) => (
              <option key={j} value={String(j)}>{j}</option>
            ))}
          </select>
        </Feld>

        {jahr === '' ? (
          <p>Wählen Sie ein Jahr, dann wird gerechnet.</p>
        ) : null}

        {gerechnet && zeitraum ? (
          <>
            <p>
              Abrechnungszeitraum {alsDatumDeutsch(zeitraum.von)} bis{' '}
              {alsDatumDeutsch(zeitraum.bis)}.
            </p>

            {!gerechnet.ok ? (
              <div className="fehlt">
                {/* Kein Teilergebnis. Einer halben Abrechnung ist nicht
                    anzusehen, was fehlt. */}
                <p>So lässt sich noch nicht rechnen:</p>
                <ul>
                  {gerechnet.gruende.map(hindernisText).map((g) => <li key={g}>{g}</li>)}
                </ul>
              </div>
            ) : (
              <>
                {gerechnet.abrechnung.jeMietverhaeltnis.map((m) => (
                  <fieldset key={m.mietverhaeltnisId}>
                    <legend>{m.bezeichnung || 'Ohne Bezeichnung'}</legend>
                    <p>{m.tage} Tage im Abrechnungszeitraum.</p>
                    <table>
                      <thead>
                        <tr>
                          <th>Kostenart</th>
                          <th>Rechnungsbetrag</th>
                          <th>davon auf die Einheit</th>
                          <th>davon auf diese Mietzeit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {m.zeilen.map((z) => (
                          <tr key={z.kostenzeileId}>
                            <td>{z.bezeichnung}</td>
                            <td>{centZuEuro(z.betragGesamtCent)} €</td>
                            <td>{centZuEuro(z.anteilWohnungCent)} €</td>
                            <td>{centZuEuro(z.anteilCent)} €</td>
                          </tr>
                        ))}
                        <tr>
                          <th colSpan={3}>Summe der umgelegten Kosten</th>
                          <td>{centZuEuro(m.summeCent)} €</td>
                        </tr>
                        <tr>
                          <th colSpan={3}>abzüglich Vorauszahlungen</th>
                          <td>{centZuEuro(m.vorauszahlungCent)} €</td>
                        </tr>
                        <tr>
                          <th colSpan={3}>
                            {m.ergebnisCent >= 0 ? 'Nachzahlung' : 'Guthaben'}
                          </th>
                          <td>{centZuEuro(Math.abs(m.ergebnisCent))} €</td>
                        </tr>
                      </tbody>
                    </table>
                  </fieldset>
                ))}

                <h3>
                  Was der Vermieter trägt{' '}
                  <Hilfe text="Kosten, die kein Mieter trägt: Leerstandszeiten, nicht umlagefähige Positionen und die Rundungsdifferenzen. Diese Zahl ist kein Fehler, sondern der Teil, der bei Ihnen bleibt. Zusammen mit den Mieteranteilen ergibt sie genau die Summe aller Rechnungen." />
                </h3>
                <table>
                  <tbody>
                    <tr>
                      <th>Summe aller Rechnungen im Zeitraum</th>
                      <td>{centZuEuro(gerechnet.abrechnung.gesamtCent)} €</td>
                    </tr>
                    <tr>
                      <th>davon auf die Mieter umgelegt</th>
                      <td>
                        {centZuEuro(gerechnet.abrechnung.gesamtCent
                          - gerechnet.abrechnung.vermieterCent)} €
                      </td>
                    </tr>
                    <tr>
                      <th>davon beim Vermieter</th>
                      <td>{centZuEuro(gerechnet.abrechnung.vermieterCent)} €</td>
                    </tr>
                    <tr>
                      <th>darunter nicht umlagefähig</th>
                      <td>{centZuEuro(gerechnet.abrechnung.nichtUmlagefaehigCent)} €</td>
                    </tr>
                  </tbody>
                </table>

                <p>
                  Diese Abrechnung ist ein Entwurf. Sie geht nirgendwohin,
                  bevor Sie sie geprüft und freigegeben haben.
                </p>
              </>
            )}
          </>
        ) : null}

        {sicherung}
      </section>
    </>
  );
}

function StufeHinweis() {
  return (
    <p className="stufe">
      <strong>Übungsbetrieb.</strong> Echte Zahlen, aber keine echten Namen,
      Anschriften oder Kontodaten. Alles bleibt in diesem Browser und geht
      nirgendwo hin.
    </p>
  );
}
