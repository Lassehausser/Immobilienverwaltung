import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  PLOPP_FENSTER_MS,
  SATZ_NACH_ANTWORT,
  SATZ_SICHER_GELESEN,
  SATZ_WIRD_UEBERNOMMEN,
  festhalten,
  kartenansicht,
  ploppt,
  vorauszahlungImmerPruefen,
} from "../pruefbildschirm";
import { letzteAntwortKlapptZu } from "../rueckfragen";
import { neueAnfragen } from "../../app/einrichtung/upload/mietvertraege/pruefen/anfragen";

/* ===========================================================================
   Die Vertragskarte der Einrichtung, ADR 0333 (Issues #934 und #939,
   Testfaelle A2 und A3 aus dem Lauf vom 2026-10-08).

   Nico am 2026-10-09: "Wenn einfach nur eine Frage gestellt wird ... Dann
   soll die von Anfang an da sein und nicht wechseln". Nach "Stimmt" sofort
   zu, mit Haken. Allein uebernommen: "wir haben alles notwendige sicher
   gelesen mit einem grünen hacken". Die Vorauszahlung "sollte nicht mehr im
   Onboarding flow geprüft werden".
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const karte = lies("../pruefbildschirm.tsx");
const fragen = lies("../rueckfragen.tsx");
const seite = lies("../../app/einrichtung/upload/mietvertraege/pruefen/page.tsx");
const stil = lies("../../app/globals.css");
const nachbau = lies("../../app/anbindung/mock.ts");

const grund = {
  nachAntwort: false,
  weg: null,
  ohneBlick: true,
  ohneBlickAbgelehnt: false,
  allesPruefen: false,
  fest: null,
} as const;

describe("Kein Aufblitzen der Pruefseite (Notizen 8b und 16)", () => {
  it("steht der Vertrag auf 'ohne Pruefseite', ist die Karte von Anfang an zu", () => {
    expect(kartenansicht({ ...grund, weg: "ohne_pruefseite" })).toBe("zu_still");
  });
  it("ist eine Frage offen, steht sie von Anfang an da", () => {
    expect(kartenansicht({ ...grund, weg: "fragen" })).toBe("fragen");
  });
  it("lehnt der Server ab, geht die Karte mit der Pruefseite auf", () => {
    expect(kartenansicht({ ...grund, weg: "ohne_pruefseite", ohneBlickAbgelehnt: true })).toBe("pruefseite");
  });
  /* Seit ADR 0417 (#1319): klar gelesen heisst Zusammenfassung mit
     „Anlegen“, auch dort und wenn die Seite nicht von selbst uebernimmt. */
  it("wo niemand ohne Blick uebernimmt (Seite eines Dokuments), kommt die Zusammenfassung", () => {
    expect(kartenansicht({ ...grund, ohneBlick: false, weg: "ohne_pruefseite" })).toBe("zusammenfassung");
    expect(kartenansicht({ ...grund, weg: "ohne_pruefseite", ohneBlickUnmoeglich: true })).toBe("zusammenfassung");
    expect(kartenansicht({ ...grund, ohneBlick: false, nachAntwort: true, weg: "fragen" })).toBe("fragen");
  });
});

describe("Kein Umschalten bei angesehener oder bearbeiteter Karte", () => {
  it("haelt die Ansicht fest, sobald die Karte im Fenster steht", () => {
    expect(festhalten({ ansicht: "pruefseite", fest: null, sichtbar: true, bearbeitet: false })).toBe("pruefseite");
    expect(festhalten({ ansicht: "fragen", fest: null, sichtbar: true, bearbeitet: false })).toBe("fragen");
  });
  it("haelt die Ansicht fest, sobald etwas eingetragen ist, auch ausser Sicht", () => {
    expect(festhalten({ ansicht: "pruefseite", fest: null, sichtbar: false, bearbeitet: true })).toBe("pruefseite");
  });
  it("eine Karte, die niemand ansieht, darf noch wechseln", () => {
    expect(festhalten({ ansicht: "pruefseite", fest: null, sichtbar: false, bearbeitet: false })).toBeNull();
  });
  it("eine zugeklappte Karte haelt nichts fest", () => {
    expect(festhalten({ ansicht: "zu_still", fest: null, sichtbar: true, bearbeitet: true })).toBeNull();
    expect(festhalten({ ansicht: "zu_nach_antwort", fest: null, sichtbar: true, bearbeitet: true })).toBeNull();
  });
  it("die festgehaltene Ansicht schlaegt den neu geholten Vorschlag", () => {
    expect(kartenansicht({ ...grund, fest: "pruefseite", weg: "fragen" })).toBe("pruefseite");
    expect(kartenansicht({ ...grund, fest: "fragen", weg: "pruefseite" })).toBe("fragen");
    expect(kartenansicht({ ...grund, fest: "pruefseite", weg: "ohne_pruefseite" })).toBe("pruefseite");
  });
  it("was der Vermieter selbst tut, geht vor", () => {
    expect(kartenansicht({ ...grund, fest: "fragen", allesPruefen: true })).toBe("pruefseite");
    expect(kartenansicht({ ...grund, fest: "fragen", nachAntwort: true })).toBe("zu_nach_antwort");
  });
  it("eine festgehaltene Karte uebernimmt die Seite nicht von selbst, und nach einer Antwort gibt die Karte sie frei", () => {
    expect(seite).toContain("|| festgehalten.current.has(b.id)) continue;");
    const nachAntwort = karte.slice(karte.indexOf("async function nachAntwort("), karte.indexOf("async function nachAntwort(") + 500);
    expect(nachAntwort).toContain("festFreigeben(r.rueckfragen);");
  });
  /* Durchsicht 1, H2: nach einer eigenen Handlung der neue Stand, nicht der
     alte; ausserhalb der Einrichtung gar nicht festgehalten. */
  it("nach einer Antwort gilt der neue Fragenstand, und erst ein neuer Vorschlag darf wieder festhalten", () => {
    expect(karte).toContain('setFest(ohneBlick !== null && neuerStand?.weg === "fragen" ? { ansicht: "fragen", stand: neuerStand } : null);');
    expect(karte).toContain("setFestSperre(gelesenJetzt.current);");
    expect(karte).toContain("const neuFest = nochOffen && !fest && (gelesen === null || gelesen !== festSperre)");
  });
  it("ausserhalb der Einrichtung haelt die Karte nichts fest", () => {
    expect(karte).toContain("const nochOffen = ohneBlick !== null && vorschlag !== null");
  });
  it("nach „Am Objekt berichtigen“ und bei einer Frage, die sich nicht mehr stellt, wird freigegeben", () => {
    const berichtigt = karte.slice(karte.indexOf("onBerichtigt={async () => {"), karte.indexOf("onBerichtigt={async () => {") + 300);
    expect(berichtigt).toContain("festFreigeben(null);");
    expect(karte).toContain('if (code !== "zustand_unmoeglich") return;');
    expect(fragen).toContain("if (e instanceof ApiFehler) onAntwortFehler?.(e.code);");
  });
  it("die Huelle merkt Sicht und Eingabe", () => {
    expect(karte).toContain("new IntersectionObserver(");
    expect(karte).toContain("onInputCapture={() => setBearbeitet(true)} onChangeCapture={() => setBearbeitet(true)}");
  });
});

describe("Nach der letzten Antwort sofort zu (Notizen 8b und 17)", () => {
  it("zu, ohne auf Antwort oder Uebernahme zu warten, auch wenn der Vorschlag noch die Frage traegt", () => {
    expect(kartenansicht({ ...grund, nachAntwort: true, weg: "fragen" })).toBe("zu_nach_antwort");
  });
  it("nur die letzte offene Frage, und nicht, wo es absehbar weitergeht", () => {
    expect(letzteAntwortKlapptZu(true, "rueckfrage_wert", "stimmt")).toBe(true);
    expect(letzteAntwortKlapptZu(true, "rueckfrage_wert", "anders")).toBe(true);
    expect(letzteAntwortKlapptZu(true, "rueckfrage_haus", "dieses")).toBe(true);
    expect(letzteAntwortKlapptZu(false, "rueckfrage_wert", "stimmt")).toBe(false);
    expect(letzteAntwortKlapptZu(true, "rueckfrage_haus", "keines")).toBe(false);
    /* Neues Objekt: danach kommt die Frage nach der Eigentuemergemeinschaft. */
    expect(letzteAntwortKlapptZu(true, "rueckfrage_haus", "neu")).toBe(false);
  });
  it("die Karte klappt vor dem Abschicken zu, nicht danach", () => {
    const antworte = fragen.slice(fragen.indexOf("async function antworte("), fragen.indexOf("async function kopieEntfernen("));
    expect(antworte.indexOf("if (sofortZu) onLetzteAntwort();")).toBeGreaterThan(-1);
    expect(antworte.indexOf("if (sofortZu) onLetzteAntwort();")).toBeLessThan(antworte.indexOf("await senden(f, antwort, wert)"));
  });
  it("die Seite rollt sanft zum naechsten offenen Vertrag, und der eben zugeklappte zaehlt nicht mehr als offen", () => {
    expect(seite).toContain("requestAnimationFrame(() => zumNaechsten());");
    expect(seite).toContain("onLetzteAntwort: () => zuNachAntwort(b.id),");
    expect(seite).toContain('behavior: ruhig ? "auto" : "smooth"');
    expect(seite).toContain('data-offener-vertrag={wartetAufNutzer(b) ? "" : undefined}');
    expect(seite).toContain("|| (nachAntwort.has(b.id) && !unmoeglich(b))) return false;");
  });
});

describe("Ruecksprung, wenn es nicht zur Uebernahme kommt", () => {
  it("geht es hier ohne Blick nicht, steht die Zusammenfassung statt einer Karte, die zu bleibt (ADR 0417)", () => {
    expect(seite).toContain('v?.rueckfragen?.weg === "ohne_pruefseite" && vertragOhneBlick(v, objekte) === null;');
    expect(seite).toContain("nachAntwort: nachAntwort.has(b.id) && !unmoeglich(b),");
    expect(seite).toContain("abgelehnt: abgelehnt.has(b.id),");
    expect(seite).toContain("unmoeglich: unmoeglich(b),");
  });
  it("lehnt der Server die Uebernahme ab, ist die Karte wieder auf, mit der Pruefseite und dem Grund", () => {
    const fang = seite.slice(seite.indexOf(".catch((f: unknown) => {"), seite.indexOf(".finally(() => {\n          laeuftAutomatisch"));
    expect(fang).toContain("setAbgelehnt((m) => mit(m, b.id));");
    expect(fang).toContain("wiederAuf(b.id, f instanceof ApiFehler ? f.message : GRUND_OHNE_BLICK, true);");
    expect(kartenansicht({ ...grund, nachAntwort: false, weg: "ohne_pruefseite", ohneBlickAbgelehnt: true })).toBe("pruefseite");
  });
  /* Durchsicht 2, N1: der Rueckruf der Karte stammt aus dem Bild vor dem
     Zuklappen; ob sie zu ist, prueft die Seite, sonst kaemen die genauen
     Gruende nie an. */
  it("fuehrt die Antwort auf weitere Fragen oder die Pruefseite, geht die Karte mit dem genauen Grund auf", () => {
    expect(karte).toContain('if (r.rueckfragen && r.rueckfragen.weg !== "ohne_pruefseite" && ohneBlick) {');
    expect(karte).not.toContain("&& ohneBlick?.nachAntwort) {");
    const zurueck = seite.slice(seite.indexOf("onAntwortZurueck: (text: string) => {"), seite.indexOf("onAntwortZurueck: (text: string) => {") + 120);
    expect(zurueck).toContain("if (nachAntwortJetzt.current.has(b.id)) wiederAuf(b.id, text);");
  });
  it("wer wieder aufgeht, zu dem rollt die Seite zurueck, und der Grund steht in der Karte", () => {
    const auf = seite.slice(seite.indexOf("function wiederAuf("), seite.indexOf("function wiederAuf(") + 300);
    expect(auf).toContain("if (warZu || zurueck) zurKarte(id);");
    expect(seite).toContain('document.querySelector(`[data-vertrag="${CSS.escape(id)}"]`)?.scrollIntoView(');
    expect(karte).toContain("...(ohneBlick?.grund ? [ohneBlick.grund] : []),");
    expect(karte).toContain("meldung={antwortfehler ?? ohneBlick?.grund ?? null}");
  });
  /* Durchsicht 1, M1: nie dauerhaft zu, wenn nichts uebernommen wird. */
  it("scheitert das Neuladen oder passt der neue Vorschlag nicht, geht die Karte auf", () => {
    const neu = seite.slice(seite.indexOf("async function vorschlagNeu("), seite.indexOf("async function vorschlagNeu(") + 1800);
    expect(neu).toContain('if (v.rueckfragen?.weg !== "ohne_pruefseite") wiederAuf(belegId, GRUND_NOCH_BLICK);');
    expect(neu).toContain("vertragOhneBlick(v, objekteJetzt.current) === null) wiederAuf(belegId, GRUND_OHNE_BLICK);");
    expect(neu).toContain("if (anfragen.current.gilt(belegId, nummer) && nachAntwortJetzt.current.has(belegId)) wiederAuf(belegId, GRUND_NICHT_GELADEN);");
  });
  /* Durchsicht 2, M-B. */
  it("nur die zuletzt gestartete Anfrage je Vertrag gilt", () => {
    const a = neueAnfragen();
    const alt = a.starte("b");
    const neu = a.starte("b");
    const andere = a.starte("c");
    expect(a.gilt("b", alt)).toBe(false);
    expect(a.gilt("b", neu)).toBe(true);
    expect(a.gilt("c", andere)).toBe(true);
    expect(a.gilt("d", 1)).toBe(false);
  });
  it("eine veraltete Antwort bringt keinen alten Fragenstand zurueck", () => {
    expect(seite).toContain("if (anfragen.current.gilt(b.id, nummer)) setVorschlaege(");
    expect(seite).toContain("if (!anfragen.current.gilt(belegId, nummer)) return;");
    expect(seite).toContain("erledigt(b) || nachAntwortJetzt.current.has(b.id)) continue;");
  });
  /* Durchsicht 2, N2 und N3. */
  it("beim Abbau gibt die Karte frei, und die Sperre gilt dem Vorschlag, der jetzt gilt", () => {
    expect(karte).toContain("useEffect(() => () => freigebenBeimAbbau.current?.(false), []);");
    expect(karte).toContain("setFestSperre(gelesenJetzt.current);");
  });
  it("ein frueherer Versuch haelt die Uebernahme nach einer Antwort nicht auf", () => {
    const zu = seite.slice(seite.indexOf("function zuNachAntwort("), seite.indexOf("function zuNachAntwort(") + 300);
    expect(zu).toContain("versucht.current.delete(id);");
    expect(zu).toContain("setAbgelehnt((m) => ohne(m, id));");
  });
  it("die Abrechnung nennt beim Entfernen der Kopie den Namen des Dokuments", () => {
    expect(lies("../abrechnungspruefung.tsx")).toContain("stand={rueckfragen}\n                  name={beleg.name}");
  });
  it("„Trotzdem weiter“ nennt die Vertraege, die nicht uebernommen sind", () => {
    expect(seite).toContain('Nicht übernommen: {offeneVertraege.map((b) => b.name).join(", ")}.');
  });
  /* Durchsicht 1, M3. */
  it("die Karten stehen in einer flachen Liste mit der Kennung des Dokuments als Schluessel", () => {
    expect(seite).toContain('<div key={b.id} data-vertrag={b.id} data-dokument={b.id} tabIndex={-1} data-offener-vertrag={wartetAufNutzer(b) ? "" : undefined} className="scroll-mt-a4">');
    expect(seite).not.toContain("<section key={g.schluessel}");
  });
  it("laesst sich die Antwort nicht speichern, geht die Karte auf und sagt es", () => {
    expect(fragen).toContain("if (sofortZu) onLetzteFehlgeschlagen?.(meldung);");
    expect(karte).toContain('setAntwortfehler(meldung);\n                    ohneBlick?.onAntwortZurueck("Ihre Antwort ließ sich nicht speichern.");');
    expect(fragen).toContain('{meldung ? <p className="mb-a3 text-klein text-red" role="alert">{meldung}</p> : null}');
  });
});

describe("Die Saetze der zugeklappten Karte (Testfaelle A2 und A3)", () => {
  it("nach einer Antwort: erst „Wird übernommen …“, „Übernommen“ und die Marke erst nach dem Server", () => {
    expect(SATZ_WIRD_UEBERNOMMEN).toBe("Wird übernommen …");
    expect(SATZ_NACH_ANTWORT).toBe("Übernommen – Ihre Antwort ist eingetragen.");
    expect(karte).toContain("const istUebernommen = beleg.vom_nutzer_geprueft || uebernommen !== null;");
    expect(karte).toContain("<Erfolgszeile satz={istUebernommen ? SATZ_NACH_ANTWORT : SATZ_WIRD_UEBERNOMMEN} seit={zugegangenAm} />");
    expect(karte).toContain('{istUebernommen ? <Statusmarke art="erfolg" className="shrink-0">übernommen</Statusmarke> : null}');
  });
  /* Durchsicht 2, M-A: dieselbe Regel wie nach einer Antwort. */
  it("still zugeklappt: erst „Wird übernommen …“ ohne Marke, „sicher gelesen“ erst nach dem Server; bei Ablehnung zurueck zur Karte", () => {
    expect(karte).toContain("const stillUebernommen = beleg.vom_nutzer_geprueft || uebernommen !== null;");
    expect(karte).toContain("<Erfolgszeile satz={stillUebernommen ? SATZ_SICHER_GELESEN : SATZ_WIRD_UEBERNOMMEN} />");
    expect(seite).toContain("wiederAuf(b.id, f instanceof ApiFehler ? f.message : GRUND_OHNE_BLICK, true);");
    expect(seite).toContain("if (warZu || zurueck) zurKarte(id);");
  });
  it("allein uebernommen, mit gruenem Haken, nur wenn der Server ihn als geprueft fuehrt", () => {
    expect(SATZ_SICHER_GELESEN).toBe("Wir haben alles Notwendige sicher gelesen.");
    expect(karte).toContain('const alleinUebernommen = ansicht === "zu_still"\n    || (beleg.vom_nutzer_geprueft && (beleg.automatisch_uebernommen_am ?? null) !== null);');
    expect(karte).toContain("(beleg.automatisch_uebernommen_am ?? null) !== null");
    expect(karte).toContain('className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-green-08 text-green');
  });
  it("nirgends mehr 'klar gelesen' an der zugeklappten Karte", () => {
    expect(karte).not.toContain(">klar gelesen</Statusmarke>");
    expect(karte).not.toContain("Alles Wichtige ist klar gelesen, der Vertrag ist übernommen.");
  });
  /* Durchsicht 1, M2 (Nico, 2026-10-10): der Bestand von vor ADR 0329
     zeigt weiter "Noch nicht bestätigt" mit Knopf, auch in der Einrichtung. */
  it("ungepruefter Bestand: „Noch nicht bestätigt“ mit „Angaben bestätigen“, zugeklappt und aufgeklappt", () => {
    expect(karte).toContain('<Statusmarke art="pruefen" className="shrink-0">noch nicht bestätigt</Statusmarke>');
    expect(karte).toContain("<NochNichtBestaetigt fehler={bestaetigungsfehler} laeuft={bestaetigt} onBestaetigen={bestaetigen} className=\"mt-a3\" />");
    expect(karte).toContain("{ungeprueft ? (\n                    <NochNichtBestaetigt");
    expect(karte).not.toContain("ungeprueft && !einrichtung");
    expect(seite).toContain("ohneBlick={ohneBlickFuer(b)}");
    expect(seite).toMatch(/zugegangenAm=\{zugegangenAm\[b\.id\] \?\? null\}\n\s+einrichtung\n/);
  });
  it("der Nachbau folgt ADR 0329: ohne Blick uebernommen ist geprueft, mit Vermerk", () => {
    expect(nachbau).toContain('? { vom_nutzer_geprueft: true, uebernahme: "geprueft" as const, automatisch_uebernommen_am: new Date().toISOString() }');
  });
});

describe("Der Erfolgsmoment und weniger Bewegung", () => {
  it("der Haken ploppt nur gleich nach dem Zugehen, nicht bei einem spaeteren Neuaufbau", () => {
    expect(ploppt(1000, 1000)).toBe(true);
    expect(ploppt(1000, 1000 + PLOPP_FENSTER_MS - 1)).toBe(true);
    expect(ploppt(1000, 1000 + PLOPP_FENSTER_MS)).toBe(false);
    expect(ploppt(null, 1000)).toBe(false);
    expect(PLOPP_FENSTER_MS).toBeLessThanOrEqual(2500);
  });
  it("unter einer Sekunde, und bei reduzierter Bewegung gar nicht", () => {
    const regel = stil.slice(stil.indexOf("@keyframes haken-ploppt"));
    expect(regel).toContain("animation: haken-ploppt 480ms var(--kurve) backwards;");
    expect(regel).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.haken-ploppt \{\s*animation: none !important;/);
  });
  it("nach dem Ende faellt die Klasse weg", () => {
    expect(karte).toContain("onAnimationEnd={() => setLaeuft(false)}");
  });
});

describe("Die Vorauszahlung Betriebskosten in der Einrichtung (#939)", () => {
  it("steht dort nicht mehr von selbst auf 'prüfen'", () => {
    expect(vorauszahlungImmerPruefen(["vorauszahlung_betriebskosten_cent"], true)).toBe(false);
  });
  it("ausserhalb der Einrichtung gilt ADR 0267, Punkt 4, weiter", () => {
    expect(vorauszahlungImmerPruefen(["vorauszahlung_betriebskosten_cent"], false)).toBe(true);
    expect(vorauszahlungImmerPruefen(["kaltmiete_cent"], false)).toBe(false);
  });
  it("die Pruefseite fragt dieselbe Regel, und das Haekchen steht auch unter der fertigen Zeile", () => {
    expect(karte).toContain("const mussBestaetigtWerden = (g: Gelesen) => vorauszahlungImmerPruefen(g.z.felder, einrichtung);");
    expect(karte).toContain("einrichtung={einrichtung}");
    /* Seit dem 2026-10-28 hinter „Anders?“ (weitereMoeglichkeiten), unter
       der fertigen Zeile wie unter dem Feld. */
    expect(karte).toContain("{istVorauszahlung(g) ? weitereMoeglichkeiten(g.z.felder[0], true) : null}");
    const weitere = karte.slice(karte.indexOf("function weitereMoeglichkeiten"), karte.indexOf("function betragGeaendert("));
    expect(weitere).toContain('beschriftung="Betriebs- und Heizkosten in einem Betrag"');
    expect(weitere).toContain("onChange={(e) => gemeinsamSetzen(e.target.checked)}");
  });
});
