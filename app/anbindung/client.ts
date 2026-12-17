import type {
  Abgelegt,
  Aufteilung,
  BelegAufgeteilt,
  AnschriftNachAuszug,
  DokumenteVerbunden,
  Nachtrag,
  Nachtragsergaenzung,
  NachtragEingetragen,
  SeiteNachgereicht,
  FehlendeSeite,
  FehlendeSeiteWeggeklickt,
  Rechnungsnachtrag,
  RechnungsnachtragErledigt,
  BelegEntfernt,
  BelegWiederhergestellt,
  Ablageeingabe,
  Abrechnung,
  Abrechnungsvorschlag,
  AbrechnungUebernahmeeingabe,
  AnpassungAngewendet,
  Anpassungseintrag,
  Anpassungsangaben,
  Anpassungsvorschlag,
  Vorauszahlungsaenderung,
  VorauszahlungsaenderungEingabe,
  VorauszahlungsaenderungEingetragen,
  OffeneZustimmung,
  Zustimmungsantwort,
  ZustimmungBeantwortet,
  AbrechnungArchiviert,
  AbrechnungUebernommen,
  AbrechnungBerichtigung,
  AbrechnungBerichtigt,
  BelegUmbenannt,
  Dokumentabgelegt,
  AnschriftBerichtigt,
  Abschluss,
  Bankverbindung,
  Praxisstand,
  Praxisvorschlag,
  PraxisUebernahmeeingabe,
  PraxisUebernommen,
  Beleg,
  BelegAngenommen,
  Belegeingabe,
  Vertragsfrageeingabe,
  Belegentwurf,
  BelegentwurfStand,
  BelegGespeichert,
  Belegzahlung,
  Zahlungsrumpf,
  BelegGelesen,
  Blattansicht,
  Feldabgleich,
  Belegfundstellen,
  Einnahmen,
  Einrichtungsstand,
  Einstellungen,
  Finanzierung,
  Finanzierungseingabe,
  Kaufbewertung,
  Kaufbewertungseingabe,
  Kaufbewertungseintrag,
  Kaufbewertungsergebnis,
  Kaufbewertungsrumpf,
  Finanzuebersicht,
  KontoAnlegenAnfrage,
  Laufschritt,
  Mietverhaeltniseingabe,
  Mietverhaeltnisentfernung,
  Objekt,
  Objektaenderung,
  Positionsaenderung,
  Profil,
  ProfilSpeichernAnfrage,
  Pruefbedarf,
  Stufenabschluss,
  Uploadart,
  Uploadstand,
  Vertragsvorschlag,
  Vertragsordnung,
  Zahlungskonto,
  Archiveinstufung,
  SchreibenEingeordnet,
  Zurueckgeholt,
  Verbrauchsart,
  Verbrauchsanteilvorschlaege,
  VerbrauchsanteilUebernommen,
  Wohnflaechennachzug,
  WohnflaecheUebernommen,
  Ausgangsfassung,
  Ausgangsentwurf,
  Ausgangsliste,
  Fassungsfreigabe,
  Fassungsdatei,
  Versandeingabe,
  Pruefung,
  Rechenbefund,
  Handlungsstand,
  Vorwegabzugsansicht,
  Vorwegabzugseingabe,
  Zahlungen,
  Zahlungsaenderung,
  Sitzung,
  Uebernahmeeingabe,
  Uebernommen,
  UebernahmeBestaetigt,
  ArtBestaetigt,
  Dokumentart,
  Zusammenfassung,
  Dokumentrueckfragen,
  Rueckfrageeingabe,
  Rueckfragebeantwortet,
  Ganzeshauseingabe,
  Ganzeshausgesetzt,
  OffeneRueckfragen,
  OffenePunkteJeObjekt,
  Einrichtungsvermerk,
  Umlagebestaetigt,
  Personenzahlnachtrag,
  PersonenzahlNachgetragen,
  Eigentuemergemeinschaftseingabe,
  EigentuemergemeinschaftGesetzt,
  Abrechnungsprinzipeingabe,
  AbrechnungsprinzipGesetzt,
  Auszugnachtrag,
  AuszugNachgetragen,
  Personenbestaetigungseingabe,
  Personenbestaetigt,
  Zahlungsmonatsantworten,
  BelegzahlungenGesetzt,
  FlaechenUndAnteile,
  FlaechenUndAnteileGesetzt,
  Flaechenabweichungsantworten,
  FlaechenabweichungenBeantwortet,
  SchluesselJeKostenart,
  SchluesselJeKostenartGesetzt,
  Vorauszahlungsantworten,
  VorauszahlungenEingetragen,
  Verbrauchsmengenansicht,
  Verbrauchsmengeneingaben,
  Uploadlesestand,
} from "./typen";

/* ===========================================================================
   Der Vertrag zwischen Oberflaeche und Datenquelle.

   Die Seiten kennen ausschliesslich dieses Interface. Ob dahinter lokale
   Fake-Antworten, echte HTTP-Aufrufe oder ein Supabase-Client stehen, sehen
   sie nicht. Ein Austausch ist damit eine Zeile in app/anbindung/index.ts und
   keine Aenderung an den Seiten.

   Jede Methode entspricht genau einem Endpoint aus
   lib/vertrag.ts. Wer hier etwas ergaenzt, ergaenzt dort auch.
   =========================================================================== */

export interface ApiClient {
  /* Schritt 1 */
  kontoAnlegen(anfrage: KontoAnlegenAnfrage): Promise<Sitzung>;
  anmelden(email: string, passwort: string): Promise<Sitzung>;
  /* Das Passwort ueber den Link aus `scripts/lege-person-an.mjs --link`
     setzen (ADR 0452, #699). `linkToken` ist das Token aus dem Fragment des
     Links; danach ist der Mensch angemeldet wie nach `anmelden`. */
  passwortSetzen(linkToken: string, passwort: string): Promise<Sitzung>;

  /* Schritt "Upload" — der gefuehrte Ablauf in sechs Teilschritten.
     `art` ordnet die Datei dem Teilschritt zu, `objektId` nur bei der
     Betriebskostenabrechnung, die je Objekt hochgeladen wird. */
  uploadStandLaden(): Promise<Uploadstand>;
  uploadOptInSetzen(ja: boolean): Promise<Uploadstand>;
  uploadBestaetigen(): Promise<Uploadstand>;
  /* Ablegen und Lesen sind seit ADR 0079 zwei Aufrufe. `belegHochladen` legt
     nur ab und fragt kein Modell; die Antwort traegt die Kennung und die
     Station, sonst nichts.

     `beiFortschritt` wird waehrend der Uebertragung gerufen, mit dem Anteil
     zwischen 0 und 1. Danach kommt **einmal null**: die Bytes sind heraus, und
     jetzt legt der Server sie in Stuecken in der Ablage ab - ein Abschnitt,
     dessen Dauer von hier aus niemand kennt. Ein Balken, der in dieser Zeit
     auf 100 % stuende, behauptete, es sei fertig. */
  belegHochladen(
    datei: File,
    art?: Uploadart,
    objektId?: string,
    beiFortschritt?: (anteil: number | null) => void,
  ): Promise<BelegAngenommen>;
  /* Liest ein abgelegtes Blatt, je Beleg ein Aufruf - angestossen beim
     Abschicken der Station, und erst dann laesst der Server es zu: ein Blatt
     mit Station, deren Abschluss fehlt, bekommt `stufe_nicht_abgeschlossen`
     (ADR 0080). Zweimal gerufen liest nicht zweimal; nur ein gescheiterter
     Versuch wird wiederholt. */
  belegAuslesen(id: string): Promise<BelegGelesen>;
  /* Der gelesene Mietvertrag in der Form der Stammdatenmaske, je Feld mit
     Sicherheit (ADR 0089). Legt nichts an. Fuer ein Blatt, das kein
     Mietvertrag ist, antwortet der Server mit `falsche_art` (409). */
  vertragsvorschlag(id: string): Promise<Vertragsvorschlag>;
  /* Die Vertraege der Station "Mietvertraege" nach Haus und Wohnung (ADR
     0235). Nach jeder Uebernahme neu holen. */
  vertragsordnung(): Promise<Vertragsordnung>;
  /* Der Vorschlag aus einem gelesenen Anpassungsschreiben (ADR 0119): welches
     Mietverhaeltnis gemeint sein koennte, was sich aendert, und wie weit der
     auf dem Blatt genannte bisherige Betrag vom gespeicherten abweicht. Legt
     nichts an. Fuer ein Blatt, das keine Mietanpassung ist: `falsche_art`. */
  anpassungsvorschlag(id: string): Promise<Anpassungsvorschlag>;
  /* Die Anpassung anwenden - mit dem vom Vermieter gewaehlten
     Mietverhaeltnis, denn die Zuordnung schlaegt vor und entscheidet nie. Aus
     ihr werden Stufen; danach steht `vom_nutzer_geprueft` am Blatt. */
  /* `mietverhaeltnisId` null nur mit `ohne_stufe`: das Schreiben ohne
     Mietverhaeltnis unter seinem Objekt ablegen (ADR 0227, Issue #741). */
  anpassungAnwenden(id: string, mietverhaeltnisId: string | null, angaben?: Anpassungsangaben): Promise<AnpassungAngewendet>;
  /* Eine Anpassung ohne Schreiben eintragen, am Objekt (Issue #288, #209).
     Aus ihr werden Stufen wie beim Schreiben, und braucht der Anlass die
     Zustimmung des Mieters, steht danach die Frage am Haus. */
  anpassungEintragen(objektId: string, eintrag: Anpassungseintrag): Promise<AnpassungAngewendet>;
  /* Die Aenderung der Vorauszahlung aus einer eigenen Abrechnung als Stufe
     eintragen, auf einen Klick des Vermieters (ADR 0325). `id` ist die
     Abrechnung; das Mietverhaeltnis ist das vorgeschlagene, bei einer
     Aufgabe eines aus `waehlbar` mit `von_hand: true`. */
  vorauszahlungsaenderungBestaetigen(id: string, eingabe: VorauszahlungsaenderungEingabe): Promise<VorauszahlungsaenderungEingetragen>;
  /* Die offenen Aenderungen der Vorauszahlung aus allen eigenen
     Abrechnungen, Vorschlaege und Aufgaben (ADR 0325, Punkt 8). */
  vorauszahlungsaenderungenLesen(): Promise<Vorauszahlungsaenderung[]>;
  /* Die Anpassungen, zu denen noch "Hat der Mieter zugestimmt?" aussteht -
     die offenen Punkte am Haus. */
  offeneZustimmungen(): Promise<OffeneZustimmung[]>;
  /* Die Antwort darauf. Drei Gestalten: ja, nein mit anderer Zahl, nein und
     es bleibt beim alten Betrag. */
  zustimmungBeantworten(id: string, antwort: Zustimmungsantwort): Promise<ZustimmungBeantwortet>;
  /* Die Antwort auf einen Hinweis am Dokument speichern oder mit `null`
     zuruecknehmen (ADR 0256). `schluessel` kommt vom Befund im Vorschlag. */
  hinweisBeantworten(id: string, eingabe: import("@/lib/vertrag").Hinweisantworteingabe): Promise<import("@/lib/vertrag").Hinweisbeantwortet>;
  /* Die Liste bekannter Namen (ADR 0389, 0394; #910, #945): lesen, die Rolle
     aendern, einen Eintrag entfernen, und nach dem Wechsel weg von
     „jemand anderes“ die Abrechnungen dieses Absenders zurueckholen. */
  bekannteNamenLesen(): Promise<import("@/lib/vertrag").BekannterName[]>;
  /* Die kleine Suche der Zentrale ueber Mieter, Einheiten und Objekte
     (#1610, Punkt 5). Unter zwei Zeichen leer. */
  sucheLesen(q: string): Promise<{ treffer: import("@/lib/vertrag").Suchtreffer[]; mehr: boolean }>;
  bekannterNameAendern(id: string, rolle: import("@/lib/vertrag").Namensrolle): Promise<Extract<import("@/lib/vertrag").BekannterNameGesetzt, { ok: true }>>;
  bekannterNameEntfernen(id: string): Promise<void>;
  bekannterNameZurueckholen(id: string): Promise<string[]>;
  /* Bestaetigen, dass eine Kostenzeile verteilt wird, obwohl ihre Kostenart
     nie umlagefaehig ist (ADR 0288, Issue #670). Loest
     `nicht_umlagefaehig_verteilt`; ein Schluesselwechsel nimmt es zurueck. */
  umlageBestaetigen(positionId: string): Promise<Umlagebestaetigt>;
  /* Je Kostenart „umlegen“ oder „nicht umlegen“ an einem Mietverhaeltnis
     (ADR 0433), seit ADR 0482 auch aus der Frage an der Rechnung, wenn der
     Mietvertrag dazu nicht bekannt ist. */
  umlageBeantworten(mietverhaeltnisId: string, antworten: { kostenart_code: string; umlegen: boolean }[]): Promise<import("@/lib/vertrag").Umlagestand>;
  /* Die Antwort auf die Vertragsfrage an einer Position der Rechnung
     (ADR 0495, Punkt 4; #1645). Der Server rechnet nach, ob die Frage gestellt
     ist, und schreibt nur dann je Mietverhaeltnis mit unbekanntem Vertrag;
     sonst `vertragsfrage_nicht_gestellt`. Die Maske setzt `ausgang`. */
  vertragsfrageBeantworten(belegId: string, antwort: Vertragsfrageeingabe): Promise<import("@/lib/vertrag").Vertragsfrageantwort>;
  /* „Reparatur, trage ich selbst“ (ADR 0495, Punkt 7; #1645): Rumpf wie beim
     Uebernehmen; der Server bestaetigt mit einer Position Instandhaltung,
     nicht umlagefaehig. Nur an einer Rechnung. */
  belegSelbstTragen(id: string, eingabe: Belegeingabe): Promise<BelegGespeichert>;
  /* Was der Mietvertrag zur Umlage vereinbart, lesen und selbst setzen
     (ADR 0433, #1394). Aendert sich die Art, entfallen die Antworten. */
  umlagevereinbarungLesen(mietverhaeltnisId: string): Promise<import("@/lib/vertrag").Umlagestand>;
  umlagevereinbarungSetzen(mietverhaeltnisId: string, umlagevereinbarung: import("@/lib/vertrag").Umlagestand["umlagevereinbarung"]): Promise<import("@/lib/vertrag").Umlagestand>;
  /* Eine Kostenzeile, die schon im Messdienst steckt, doch umlegen, und die
     Antwort zuruecknehmen (ADR 0372, Punkt 7; #1066). */
  dochUmlegen(positionId: string): Promise<import("@/lib/vertrag").DochUmlegen>;
  dochUmlegenZuruecknehmen(positionId: string): Promise<import("@/lib/vertrag").DochUmlegen>;
  /* Im Zweifelsfall die eine Kostenzeile waehlen, die nicht umgelegt wird,
     und die Wahl zuruecknehmen (ADR 0376; #1066). */
  nichtUmlegen(positionId: string): Promise<import("@/lib/vertrag").NichtUmlegen>;
  nichtUmlegenZuruecknehmen(positionId: string): Promise<import("@/lib/vertrag").NichtUmlegen>;
  /* Eine Personenzahl ab einem Tag nachtragen, ohne das Mietverhaeltnis neu
     zu speichern (ADR 0288, Issue #666). Loest `keine_personenzahl`. */
  personenzahlNachtragen(mietverhaeltnisId: string, eingabe: Personenzahlnachtrag): Promise<PersonenzahlNachgetragen>;
  /* Die Personenzahlen eines Objekts fuer den Zeitraum einer Abrechnung
     bestaetigen oder ab einem Tag neu setzen (ADR 0338, Issue #915). Loest
     `personenzahl_bestaetigen`. */
  personenzahlenBestaetigen(objektId: string, eingabe: Personenbestaetigungseingabe): Promise<Personenbestaetigt>;
  /* Die Buendel der Abrechnung (ADR 0374, #976): je eine Anfrage fuer alle
     Faelle, ganz oder gar nicht. Das Jahr ist das der Abrechnung. */
  zahlungsmonateSetzen(objektId: string, eingabe: Zahlungsmonatsantworten): Promise<BelegzahlungenGesetzt>;
  /* Die abweichende Wohnflaeche in Schritt 1 (ADR 0385, #1163): je Einheit
     uebernehmen, behalten oder eine eigene Zahl, ganz oder gar nicht. */
  flaechenabweichungenBeantworten(objektId: string, eingabe: Flaechenabweichungsantworten): Promise<FlaechenabweichungenBeantwortet>;
  schluesselJeKostenartSetzen(objektId: string, jahr: string, eingabe: SchluesselJeKostenart): Promise<SchluesselJeKostenartGesetzt>;
  vorauszahlungenEintragen(objektId: string, jahr: string, eingabe: Vorauszahlungsantworten): Promise<VorauszahlungenEingetragen>;
  /* Wohnflaechen und Miteigentumsanteile je Einheit, fuer `keine_wohnflaeche`
     und `keine_miteigentumsanteile` (ADR 0374, #976). */
  flaechenUndAnteileSetzen(objektId: string, eingabe: FlaechenUndAnteile): Promise<FlaechenUndAnteileGesetzt>;
  /* Den Auszugstag eines Mietverhaeltnisses mit vorlaeufigem Ende
     nachtragen (ADR 0336, Issue #913). Loest `auszug_vorlaeufig`. */
  auszugNachtragen(mietverhaeltnisId: string, eingabe: Auszugnachtrag): Promise<AuszugNachgetragen>;
  /* Ob ein Haus in einer Eigentuemergemeinschaft liegt (ADR 0337, Issue
     #914). Beantwortet den Hinweis `eigentuemergemeinschaft_offen`. */
  eigentuemergemeinschaftSetzen(objektId: string, eingabe: Eigentuemergemeinschaftseingabe): Promise<EigentuemergemeinschaftGesetzt>;
  /* Was fuer das Abrechnungsjahr zaehlt (ADR 0353, Issue #1044). Beantwortet
     das Hindernis `abrechnungsprinzip_offen`; setzt nur diese Angabe. */
  abrechnungsprinzipSetzen(objektId: string, eingabe: Abrechnungsprinzipeingabe): Promise<AbrechnungsprinzipGesetzt>;
  /* Gezielte Rueckfragen (ADR 0297, Issue #744): der Stand je Dokument, die
     Antwort darauf (`antwort: null` nimmt sie zurueck) und alle Dokumente,
     die auf eine Antwort warten. Nach der letzten Antwort auf eine eigene
     Abrechnung uebernimmt der Server sie selbst. */
  /* Wie weit das Lesen je Station ist (ADR 0311). Seit #819 liest der Server
     nach dem Abschicken selbst; die Seite fragt nur noch ab. */
  uploadLesestand(): Promise<Uploadlesestand>;
  rueckfragen(id: string): Promise<Dokumentrueckfragen>;
  rueckfrageBeantworten(id: string, eingabe: Rueckfrageeingabe): Promise<Rueckfragebeantwortet>;
  /* Das Kaestchen „ganzes Haus“ am Mietvertrag setzen, abwaehlen oder
     zuruecknehmen (`null`). ADR 0507, #1717. */
  ganzesHausSetzen(id: string, eingabe: Ganzeshauseingabe): Promise<Ganzeshausgesetzt>;
  offeneRueckfragen(): Promise<OffeneRueckfragen>;
  /* Was der Abrechnung je Objekt noch fehlt, fuer das Jahr, das als naechstes
     faellig ist (ADR 0273, Issue #624). Startseite und Abschluss zeigen es,
     statt es selbst zu rechnen. */
  offenePunkteLesen(): Promise<OffenePunkteJeObjekt[]>;
  /* Ein Vermerk aus der Einrichtung (Issue #617). Darf nichts aufhalten:
     wer ruft, faengt jeden Fehler und zeigt nichts. `beimSchliessen`: der
     Reiter geht gerade zu oder laedt neu; die Anfrage muss das ueberleben
     (Nachpruefung zu #617). */
  einrichtungVermerken(vermerk: Einrichtungsvermerk, optionen?: { beimSchliessen?: boolean }): Promise<void>;
  /* Ein Feedback ablegen (ADR 0442, #1429). Lesen kann ein Konto es nicht. */
  feedbackSenden(eingabe: import("@/lib/vertrag").Feedbackeingang): Promise<import("@/lib/vertrag").FeedbackAngenommen>;
  /* Ein Paket der Klickspur (ADR 0441, #1428). Darf nichts aufhalten: wer
     ruft, faengt jeden Fehler und zeigt nichts. `beimSchliessen` wie oben. */
  klickspurSenden(paket: import("@/lib/vertrag").Klickpaket, optionen?: { beimSchliessen?: boolean }): Promise<import("@/lib/vertrag").KlickpaketAngenommen>;
  /* Die Seiten des Dokuments als kurzlebige signierte URLs (ADR 0092), fuer
     das Blatt neben den gelesenen Werten. Fuenfzehn Minuten gueltig, dann
     erneut rufen - das kostet nichts. */
  vertragsblatt(id: string): Promise<Blattansicht>;
  /* Eine Seite nach ihrem Inhalt drehen, der Knopf „Drehen“ am Blatt
     (ADR 0490, Punkt 5; #1648). `grad` ist die ganze Drehung der Seite, nicht
     der Schritt. Danach Blatt und Fundstellen neu holen. */
  belegDrehen(id: string, seiteInDatei: number, grad: 0 | 90 | 180 | 270): Promise<import("@/lib/vertrag").Blattdrehung>;
  /* Was aus den gelesenen Feldern dieses Dokuments bei der Uebernahme
     geworden ist (ADR 0173): je Feld gelesen, vorgelegt, uebernommen, die
     Sicherheit und die Stelle auf dem Blatt. Entsteht beim Uebernehmen von
     selbst; hier wird nur gelesen. Ohne Uebernahme eine leere Liste. */
  feldabgleich(id: string): Promise<Feldabgleich>;
  /* Wo jedes gelesene Feld eines Belegs auf dem Blatt steht, nach dem
     Fragebogen, mit dem er gelesen wurde (Issue #360). Fuer die Rahmen neben
     der Maske einer Rechnung. Ungelesen: eine leere Sammlung. */
  belegFundstellen(id: string): Promise<Belegfundstellen>;
  /* Aus dem bestaetigten Vorschlag Haus, Wohnung und Mietverhaeltnis anlegen
     (ADR 0092). Der Server nimmt, was geschickt wird, und liest den Vorschlag
     nicht noch einmal; danach steht `vom_nutzer_geprueft` am Blatt. Ein
     zweiter Aufruf antwortet `bereits_bestaetigt`, fehlende Angaben
     `angaben_unvollstaendig` mit allen Maengeln. */
  vertragUebernehmen(id: string, eingabe: Uebernahmeeingabe): Promise<Uebernommen>;
  /* Einen Mietvertrag als frueheren Vertrag ablegen, statt ihn zu
     uebernehmen (ADR 0213, Punkt 4). Es entsteht kein Mietverhaeltnis; das
     Blatt traegt danach sein Haus und `frueherer_vertrag` und bleibt
     ungeprueft. Trifft es nach der Rechnung des Servers nicht zu:
     `zustand_unmoeglich`. */
  vertragFrueherAblegen(id: string, eingabe: Ablageeingabe): Promise<Abgelegt>;
  /* Ein ohne Pruefbildschirm uebernommenes Blatt bestaetigen (ADR 0206).
     Es entsteht nichts Neues; das Blatt wird geprueft. */
  uebernahmeBestaetigen(id: string): Promise<UebernahmeBestaetigt>;
  /* Die Art eines Dokuments bestaetigen oder zuruecknehmen (ADR 0234).
     Wechselt der Fragebogen, liest der Server in derselben Anfrage neu. */
  artBestaetigen(id: string, art: Dokumentart, sperrfachGesehen?: boolean): Promise<ArtBestaetigt>;
  artZuruecknehmen(id: string): Promise<ArtBestaetigt>;
  /* Die gelesene eigene Betriebskostenabrechnung zur Durchsicht (ADR 0098):
     Kopfangaben, je Kostenart der gedeutete Schluessel, Befunde und die
     Fundstellen auf dem Blatt. Legt nichts an. Fuer ein Blatt, das keine
     eigene Abrechnung ist: `falsche_art` (409). Das Blatt selbst kommt wie
     beim Vertrag ueber `vertragsblatt` - die Route ist fuer jedes Dokument
     dieselbe. */
  abrechnungsvorschlag(id: string): Promise<Abrechnungsvorschlag>;
  /* Das bestaetigte Blatt uebernehmen: aus ihm werden Zeilen der eigenen
     Abrechnung, aber nie eine Kostenzeile (ADR 0098). Der Server nimmt, was
     geschickt wird. Zweiter Aufruf: `bereits_bestaetigt`; fehlende Angaben:
     `angaben_unvollstaendig` mit allen Maengeln. */
  abrechnungUebernehmen(id: string, eingabe: AbrechnungUebernahmeeingabe): Promise<AbrechnungUebernommen>;
  /* Eine eigene Abrechnung, die zu keinem Objekt des Vermieters gehoert, ins
     Archiv (ADR 0391, #942): keine Zeile in `eigene_abrechnung`, nie eine
     Umlagepraxis. Zurueck ueber `zurueckholen`. */
  abrechnungArchivieren(id: string): Promise<AbrechnungArchiviert>;
  /* Gespeicherte Werte einer schon uebernommenen Abrechnung berichtigen
     (ADR 0240, Issue #529), seit ADR 0263 auch Haus und Wohnung (#570). Was
     fehlt, bleibt; `null` leert. Bestaetigt nichts. Absagen:
     `angaben_unvollstaendig` mit Maengeln, `ueberschneidung`,
     `zustand_unmoeglich` (nicht uebernommen). */
  abrechnungBerichtigen(id: string, berichtigung: AbrechnungBerichtigung): Promise<AbrechnungBerichtigt>;
  /* Ein Dokument von Hand umbenennen; null oder leer setzt auf den Namen nach
     der Regel zurueck (ADR 0277, #651). Der Name gilt danach ueberall. */
  belegUmbenennen(id: string, name: string | null): Promise<BelegUmbenannt>;
  /* Ein Dokument ohne Wirkung beim Mietverhaeltnis ablegen; null nimmt die
     Ablage zurueck (ADR 0480, Punkt 6, #1609). */
  dokumentAblegen(id: string, mietverhaeltnisId: string | null): Promise<Dokumentabgelegt>;
  /* Postleitzahl und Ort eines Objekts nach einem Dokument berichtigen (ADR
     0294, #729). Nur die Kennung des Dokuments: welche Werte, entscheidet der
     Server. Nie ueber `objektSpeichern` - das ersetzt das ganze Objekt. */
  objektAnschriftBerichtigen(objektId: string, belegId: string): Promise<AnschriftBerichtigt>;
  /* Die Umlagepraxis eines Hauses fuer ein Jahr, vorgeschlagen aus den
     bestaetigten Blaettern (ADR 0097, 0099): je Kostenart Vorbelegung,
     Herkunft, Katalog-Hinweis, Auffaelligkeiten und ob ein Haken faellig ist.
     Ohne bestaetigtes Blatt leer. */
  umlagepraxisVorschlag(objektId: string, jahr: number): Promise<Praxisvorschlag>;
  /* Die Bestaetigung der Praxis - die Handlung, die ADR 0097 verlangt, bevor
     irgendwo vorbelegt werden darf. Je Zeile mit Begruendung. Ein zweiter
     Aufruf fuer dasselbe Jahr berichtigt. */
  umlagepraxisBestaetigen(objektId: string, jahr: number, eingabe: PraxisUebernahmeeingabe): Promise<PraxisUebernommen>;
  /* Was fuer dieses Haus GILT - und nicht, was die Blaetter vorschlagen. Je
     Kostenart der bestaetigte Schluessel, seit wann er gilt, woher er stammt,
     wann der Vermieter ihn bestaetigt hat, womit er es begruendet hat und auf
     welchem Blatt es stand.

     Diese vier sind die Bedingung aus ADR 0097: ohne Herkunft, Datum und Weg
     zum Beleg darf nirgends vorbelegt werden - sonst ist ein gefuelltes Feld
     von einer Modelllesung nicht zu unterscheiden (ADR 0021).

     Ohne `jahr` gilt das laufende Kalenderjahr; welches genommen wurde, sagt
     die Antwort. "Geltend" ist ohne Stichjahr nicht beantwortbar. */
  /* Mit `belegId` kommen die Vorlagen fuer diese Rechnung mit, auch die vom
     Messdienst abgerechneten (ADR 0254, `?beleg=`). */
  umlagepraxisStand(objektId: string, jahr?: number, belegId?: string): Promise<Praxisstand>;
  /* Welche Stationen des gefuehrten Uploads abgeschickt sind, und eine
     abschicken. Abschicken ist einmalig und nicht zuruecknehmbar; zweimal
     zaehlt einmal. */
  uploadStufenLesen(): Promise<Stufenabschluss[]>;
  uploadStufeAbschliessen(stufe: Uploadart): Promise<Stufenabschluss>;
  /* ALLE Belege, ungefiltert - auch Mietvertraege und Abrechnungen aus dem
     gefuehrten Upload. Jede Zeile sagt mit `kostenbeleg` selbst, ob sie in
     die Rechnungsliste gehoert; die Regel dafuer wohnt am Server und steht
     nicht noch einmal hier (ADR 0078). Wer Rechnungen will, filtert darauf. */
  belegeAuflisten(): Promise<Beleg[]>;
  /* Genau diese eine Datei (ADR 0218). `geloest` nennt, was an ihr hing. */
  belegEntfernen(id: string): Promise<BelegEntfernt>;
  /* Die Bestaetigung eines Belegs zuruecknehmen (lib/server/bestaetigen.ts,
     `nimmBestaetigungZurueck`). Vor dem Entfernen eines bestaetigten
     Dokuments: der Server entfernt nur Unbestaetigtes. Seit dem 2026-10-04. */
  /* Seit ADR 0287 (Issue #674) mit den freigegebenen Fassungen, in denen
     eine Kostenzeile des Belegs steht. Leer ist der Normalfall. */
  belegBestaetigungZuruecknehmen(id: string): Promise<import("@/lib/vertrag").GetroffeneFassung[]>;
  /* Ein Dokument aus mehreren Dateien aufteilen, am Kopf (ADR 0218). Danach
     `belegAuslesen` fuer jede Kennung in `neu_zu_lesen`. Scheitert es
     mittendrin, traegt die Absage `erledigt` in `daten`. */
  belegAufteilen(id: string, aufteilung: Aufteilung): Promise<BelegAufgeteilt>;
  /* Ein Entfernen zurueckholen, eine Viertelstunde lang (ADR 0330). `kennung`
     aus `wiederherstellen` der Antwort von `belegEntfernen` oder
     `belegAufteilen`. Danach `belegAuslesen` fuer jede Kennung in
     `neu_zu_lesen`. Zu spaet: `wiederherstellen_abgelaufen`. */
  belegWiederherstellen(kennung: string): Promise<BelegWiederhergestellt>;
  /* Das Gegenstueck: zwei Dokumente derselben Station von Hand verbinden, am
     Kopf des vorderen, `mit` ist der Kopf des zweiten (ADR 0302, #682).
     Solange `nachzulesen`, danach `belegAuslesen` am Kopf. `hinweise` sagt,
     was dagegen spricht; verbunden ist trotzdem. */
  belegeVerbinden(id: string, mit: string): Promise<DokumenteVerbunden>;
  /* Der Nachtrag am Kopf eines uebernommenen Mietvertrags, nachdem eine
     Seite angehaengt und gelesen ist (`nachgereicht`, ADR 0435, #1379). */
  belegNachtrag(id: string): Promise<Nachtrag>;
  /* Den Nachtrag abschliessen: eingetragen wird, was gewaehlt ist und am
     Mietverhaeltnis noch fehlt. Auch leer; danach ist `offen` falsch. */
  belegNachtragEintragen(id: string, uebernehmen: Nachtragsergaenzung[]): Promise<NachtragEingetragen>;
  /* Eine fehlende Seite direkt am Dokument nachreichen (ADR 0446, #1464):
     abgelegt im Schritt und beim Haus des Dokuments, gelesen mit seinem
     Fragebogen und an seiner Seitenzahl eingehaengt. Solange `nachzulesen`,
     danach `belegAuslesen` am Kopf. */
  belegNachreichen(id: string, datei: File): Promise<SeiteNachgereicht>;
  /* Der Hinweis auf eine fehlende Seite, vor und nach der Uebernahme;
     `hinweis` null, wenn nichts fehlt oder er weggeklickt ist. */
  belegFehlendeSeite(id: string): Promise<FehlendeSeite>;
  belegFehlendeSeiteWegklicken(id: string, schluessel: string): Promise<FehlendeSeiteWeggeklickt>;
  /* Was eine nachgereichte Seite einer uebernommenen Rechnung Neues liefert.
     Eingetragen wird ueber die Maske; „Erledigen“ laesst es liegen. */
  belegRechnungsnachtrag(id: string): Promise<Rechnungsnachtrag>;
  belegRechnungsnachtragErledigen(id: string): Promise<RechnungsnachtragErledigt>;
  /* Einen Beleg aus dem Eingang einem Haus zuordnen oder umhaengen. Ein Beleg
     ohne Objekt liegt im Eingang; der Server schlaegt anhand der Anschrift
     eines vor, der Nutzer bestaetigt oder waehlt. Siehe ADR 0065.
     `vorbelegt` nur fuer die Messung (Migration 0103, Issue #794): stand das
     Objekt beim Oeffnen schon im Feld (true), oder hat der Vermieter es selbst
     gesetzt oder mit einem Knopf genommen (false)? Ohne Angabe: nicht
     gemeldet. */
  belegZuordnen(id: string, objektId: string, vorbelegt?: boolean): Promise<Beleg>;
  /* Der Weg zurueck (ADR 0352): ein Dokument, das die Erkennung nach dem
     Lesen einem anderen Objekt zugeordnet hat, wieder an das Objekt legen,
     mit dem es hochgeladen wurde. Ohne Rumpf. Eine ohne Karte uebernommene
     Rechnung nimmt der Server dabei zurueck; danach die Liste neu laden.
     Geprueft: `bereits_bestaetigt`. Nichts umgehaengt: `zustand_unmoeglich`. */
  belegObjektZurueck(id: string): Promise<import("./typen").ObjektZurueckgestellt>;
  /* Die Rechnungen eines Stapels aus „Objekt anlegen“ ihrem Objekt zuordnen
     (ADR 0481). Nach jeder Entscheidung ueber einen Mietvertrag des Stapels
     rufen; ob jeder entschieden ist, prueft der Server. Danach die Liste neu
     laden. */
  stapelZuordnen(belegIds: string[]): Promise<import("./typen").StapelZugeordnet>;
  /* Der offene Stapel aus „Objekt anlegen“: nach dem Neuladen macht die Seite
     dort weiter. `wiederaufnehmen` falsch: leere Ablageflaeche. */
  stapelOffen(): Promise<import("./typen").OffenerStapel>;
  /* Rechnung erfassen oder aendern: Kopfdaten und Kostenpositionen. Mit
     `id` null entsteht ein Beleg ohne Datei; sonst bleibt die Datei. */
  /* Gibt seit dem 2026-09-21 den Beleg UND den Doppelverdacht zurueck: der
     Server meldet beim Bestaetigen, ob zu diesem Haus schon ein Beleg liegt,
     der wie dieselbe Rechnung aussieht (ADR 0130). Ein Hinweis, keine Sperre -
     gespeichert ist er, wenn die Liste ankommt. Issue #191. */
  /* `neuUebernehmen` (ADR 0359): Speichern an einer Rechnung, die in der
     Maske als uebernommen geladen ist. Dann prueft der Server den neuen Stand
     und uebernimmt neu, statt mit `bereits_bestaetigt` abzuweisen. Nur die
     Maske setzt es (Lasse in #1039); der Ein-Klick-Knopf nie. Ist die
     Rechnung inzwischen geaendert oder von anderswo uebernommen, kommt
     `bereits_bestaetigt` mit der Kennung `stand_geaendert` oder
     `schon_uebernommen`. */
  /* `neueKennung`: ohne `id` die Kennung der Rechnung ohne Datei, einmal beim
     Oeffnen der Maske erzeugt (ADR 0383, #1153). Derselbe Klick zweimal
     bucht nicht zweimal. */
  belegSpeichern(id: string | null, eingabe: Belegeingabe, optionen?: { neuUebernehmen?: boolean; neueKennung?: string }): Promise<BelegGespeichert>;
  /* Was das Formular einer Rechnung beim Oeffnen fuellt: der gespeicherte
     Entwurf, sonst die Vorbelegung aus der Lesung (ADR 0255, ADR 0261). */
  /* `objektId`, freiwillig (ADR 0324, Punkt 8): das Objekt, das die Seite
     gewaehlt hat, solange am Beleg keines steht. Die Vorbelegung einer
     Messdienstabrechnung nimmt dann dessen Wohnungen; neu laden, sobald es
     feststeht. */
  belegEntwurfLesen(id: string, objektId?: string | null): Promise<BelegentwurfStand>;
  /* "Ohne Haken speichern" (ADR 0255, Issue #580): die Angaben gehen als
     Entwurf an den Server, auch halbe. Ist der Beleg bestaetigt, wird die
     Bestaetigung erst zurueckgenommen, wenn der Entwurf die Form hat - sonst
     waeren die Kostenzeilen weg und kein Entwurf da. Absagen mit `maengel`. */
  belegEntwurfSpeichern(id: string, entwurf: Belegentwurf): Promise<BelegentwurfStand>;
  /* Der Bezahlt-Haken: nur die Zahlungsangabe, an der Bestaetigung aendert
     sich nichts (ADR 0253). Antwortet mit der Zahlungsangabe danach. */
  belegZahlungSetzen(id: string, zahlung: Zahlungsrumpf): Promise<Belegzahlung>;
  belegePruefbedarf(): Promise<Pruefbedarf>;

  /* Schritt 3 */
  profilSpeichern(anfrage: ProfilSpeichernAnfrage): Promise<Profil>;
  profilLaden(): Promise<Profil | null>;
  /* Das Konto fuer Zahlungen der Mieter, im Profil und je Objekt (ADR 0243).
     null entfernt es; am Objekt gilt dann wieder das aus dem Profil. */
  profilZahlungskontoSetzen(konto: Zahlungskonto | null): Promise<Zahlungskonto | null>;
  objektZahlungskontoSetzen(objektId: string, konto: Zahlungskonto | null): Promise<Zahlungskonto | null>;
  /* Mieterhoehungsschreiben und fruehere Vertraege: offene Aufgabe oder im
     Archiv, berechnet gegen den heutigen Stand (ADR 0227, Issue #495). Was
     ins Archiv gehoert, sagt `archiv`. */
  schreibenEinstufen(): Promise<Archiveinstufung[]>;
  /* Das "Fertig" der Vertragspruefung: was die Software einordnet und was
     offen bleibt. Schreibt nichts. ADR 0227, Punkt 11. */
  schreibenEinordnen(): Promise<SchreibenEingeordnet>;
  /* Ein Dokument aus dem Archiv zurueckholen, gleich wer es dorthin gebracht
     hat. Danach ordnet die Software es nie wieder von selbst ein; ein Vertrag
     geht nur noch ueber den Pruefbildschirm. ADR 0227, Punkt 10. */
  zurueckholen(belegId: string): Promise<Zurueckgeholt>;
  /* Der Verbrauchsanteil aus den Abrechnungen (ADR 0241, Issue #354): je
     Heizung und Warmwasser der Wert am Objekt, der Vorschlag und der Satz
     fuer den offenen Punkt. Uebernehmen nennt das Dokument; die Zahl nimmt
     der Server aus dem, was er gelesen hat. Danach das Objekt neu laden: ein
     altes Formular wuerde den Wert sonst zuruecksetzen. */
  verbrauchsanteilVorschlag(objektId: string): Promise<Verbrauchsanteilvorschlaege>;
  verbrauchsanteilUebernehmen(objektId: string, art: Verbrauchsart, belegId: string): Promise<VerbrauchsanteilUebernommen>;
  /* Die Wohnflaechen aus den eigenen Abrechnungen (ADR 0356, Punkt 2, Issue
     #1029). `wohnflaechenNachziehen` traegt still ein, was sicher ist, und
     nennt die uebrigen Vorschlaege; einmal vor Schritt 1 der Abrechnung,
     wiederholbar. `wohnflaecheUebernehmen` nimmt einen Vorschlag am
     Hindernis; die Zahl nimmt der Server, nicht die Anfrage. Danach das
     Objekt neu laden: ein altes Formular machte die Flaeche sonst zu
     „bewusst leer“. */
  wohnflaechenNachziehen(objektId: string): Promise<Wohnflaechennachzug>;
  wohnflaecheUebernehmen(einheitId: string, belegId: string): Promise<WohnflaecheUebernommen>;

  /* Schritt 4 und Stammdaten: ein Objekt anlegen (id null) oder aendern.
     Es gibt bewusst keinen zweiten Zugang, der eine Liste auf einmal anlegt —
     er hat bis zum 2026-09-14 bestanden und den Bestand bei jedem Durchlauf
     der Einrichtung verdoppelt. Wer mehrere Haeuser speichert, schleift. */
  objektSpeichern(id: string | null, aenderung: Objektaenderung): Promise<Objekt>;
  objektLoeschen(id: string): Promise<void>;
  /* Schritt 5: Mietverhaeltnisse einer Einheit ersetzen. */
  /* Die Liste der Wohnung: jede Eingabe wird gespeichert, geloescht nur, was
     als `Mietverhaeltnisentfernung` darin steht. Was fehlt, bleibt (ADR 0331). */
  mietverhaeltnisseSpeichern(
    einheitId: string,
    eingaben: Array<Mietverhaeltniseingabe | Mietverhaeltnisentfernung>,
  ): Promise<Objekt[]>;
  objekteLaden(): Promise<Objekt[]>;

  /* Schritt 5 */
  zusammenfassungLaden(): Promise<Zusammenfassung>;
  einrichtungAbschliessen(): Promise<Abschluss>;

  /* Startseite */
  einrichtungsstandLaden(): Promise<Einrichtungsstand>;

  /* Abrechnungen */
  abrechnungenAuflisten(): Promise<Abrechnung[]>;
  abrechnungLaden(id: string): Promise<Abrechnung>;
  abrechnungPositionAendern(
    abrechnungId: string,
    positionId: string,
    aenderung: Positionsaenderung,
  ): Promise<Abrechnung & { freigegebene_fassungen?: import("@/lib/vertrag").GetroffeneFassung[] }>;
  abrechnungLaufSetzen(abrechnungId: string, schritt: Laufschritt): Promise<Abrechnung>;

  /* Schritt "Pruefen" */
  abrechnungPruefungLaden(abrechnungId: string): Promise<Pruefung>;
  abrechnungLueckeSetzen(abrechnungId: string, kostenart: string, bestaetigt: boolean): Promise<Pruefung>;
  abrechnungMietverhaeltnisBestaetigen(abrechnungId: string, mietverhaeltnisId: string, bestaetigt: boolean): Promise<Pruefung>;
  /* „Eingetragene behalten“ auf die abweichende Vorauszahlung (ADR 0488,
     #1626): haelt, bis sich einer der beiden Betraege aendert; `false`
     nimmt die Antwort zurueck. */
  abrechnungVorauszahlungBehalten(abrechnungId: string, mietverhaeltnisId: string, behalten: boolean): Promise<Pruefung>;
  /* Die Wartungsfrage der eigenen Therme, je Mietverhaeltnis (ADR 0487,
     Punkt 2; #1651). */
  thermeWartungSetzen(mietverhaeltnisId: string, antwort: "mieter_selbst" | "vermieter_legt_um"): Promise<void>;

  /* Schritt "Kosten" */
  abrechnungZahlungenLaden(abrechnungId: string): Promise<Zahlungen>;
  abrechnungZahlungSetzen(abrechnungId: string, mietverhaeltnisId: string, aenderung: Zahlungsaenderung): Promise<Zahlungen>;
  /* Selbst abgelesene Wassermengen je Objekt und Jahr (ADR 0289, Issue
     #710). Speichern ersetzt den ganzen Stand des Jahres. */
  verbrauchsmengenLaden(objektId: string, jahr: number): Promise<Verbrauchsmengenansicht>;
  verbrauchsmengenSpeichern(objektId: string, jahr: number, eingaben: Verbrauchsmengeneingaben): Promise<Verbrauchsmengenansicht>;
  /* Der Vorwegabzug fuer gewerbliche Einheiten, je Objekt und Jahr (ADR 0148,
     Issue #158). Schreiben ERSETZT den ganzen Stand des Jahres, wie bei den
     Mietverhaeltnissen: eine leere Liste nimmt alle Abzuege zurueck. Der
     Server weist einen Betrag von 0 ab - eine Zeile, die nichts bewirkt,
     saehe aus wie eine Entscheidung. */
  vorwegabzugLaden(abrechnungId: string): Promise<Vorwegabzugsansicht>;
  vorwegabzugSchreiben(abrechnungId: string, zeilen: Vorwegabzugseingabe[]): Promise<Vorwegabzugsansicht>;

  /* Schritt "Bestaetigen" */
  abrechnungRechnen(abrechnungId: string): Promise<Rechenbefund>;
  /* Die gesammelte Durchsicht der Schluessel aus der alten Abrechnung
     bestaetigen (Hindernis `schluessel_nicht_durchgesehen`, ADR 0254). Seit
     dem 2026-10-04 angebunden; vorher gab es keinen Weg. */
  schluesseldurchsichtBestaetigen(objektId: string, positionIds: string[]): Promise<void>;
  /* Die Frage nach einem unbekannten Stichtag einer Vorauszahlung
     beantworten (Hindernis `vorauszahlung_stichtag_offen`, ADR 0236). */
  vorauszahlungStichtag(abrechnungId: string, antwort: import("@/lib/vertrag").Stichtagsantwort): Promise<void>;
  /* Die Frage nach einem anderen bisherigen Betrag aus einem Schreiben
     beantworten (Hindernis `bisheriger_betrag_offen`, ADR 0519). Danach neu
     rechnen. */
  bisherigerBetragBeantworten(
    abrechnungId: string, antwort: import("@/lib/vertrag").BisherigerBetragAntwort,
  ): Promise<import("@/lib/vertrag").BisherigerBetragBeantwortet>;
  abrechnungMietverhaeltnisFreigeben(abrechnungId: string, mietverhaeltnisId: string, freigegeben: boolean, stand: Handlungsstand): Promise<Rechenbefund>;

  /* Schritt "Abschluss": die Einnahmen des Zeitraums bestaetigen (ADR 0077).
     Das Soll je Mietverhaeltnis kommt von der Datenquelle; der Vermieter hakt
     ab, dass es eingegangen ist. Setzen und Zuruecknehmen ueber denselben
     Aufruf, wie bei der Freigabe je Mietverhaeltnis. */
  abrechnungEinnahmenLaden(abrechnungId: string): Promise<Einnahmen>;
  abrechnungEinnahmenBestaetigen(abrechnungId: string, bestaetigt: boolean, stand: Handlungsstand): Promise<Einnahmen>;

  /* Schritt "Abschluss": die Abrechnung je Mietverhaeltnis als PDF (ADR 0246,
     Issue #559). Erzeugt wird aus den Zahlen, die die Seite zeigt (`stand`,
     ADR 0231); fehlt etwas, kommt `angaben_unvollstaendig` mit allen
     Maengeln. Freigegeben wird mit der Pruefsumme der Datei, die der
     Vermieter gesehen hat (Regel 8). Den Versand traegt er selbst ein; die
     Software verschickt nichts. */
  abrechnungsfassungenLaden(abrechnungId: string): Promise<Ausgangsliste>;
  abrechnungsdokumentErzeugen(mietverhaeltnisId: string, stand: Handlungsstand): Promise<Ausgangsentwurf>;
  ausgangsfassungLaden(fassungId: string): Promise<Fassungsdatei>;
  /** Alle Dokumente und Stammdaten als ZIP (Issue #1348). */
  datenHerunterladen(): Promise<Fassungsdatei>;
  ausgangsfassungFreigeben(fassungId: string, pruefsumme: string): Promise<Fassungsfreigabe>;
  ausgangsfassungVersendet(fassungId: string, versand: Versandeingabe): Promise<Ausgangsfassung>;
  /* Wohin die Abrechnung an ausgezogene Mieter geht. Mehrzeilig, null entfernt. */
  anschriftNachAuszugSetzen(mietverhaeltnisId: string, anschrift: string | null): Promise<string | null>;
  /* Statt einer Anschrift: die Abrechnung geht an die bisherige Anschrift
     der Wohnung (ADR 0316, Punkt 3, #797). `false` nimmt die Wahl zurueck.
     `ohne_ende` in der Antwort: gespeichert, aber das Mietverhaeltnis hat
     kein Ende; daran wird gewarnt. */
  anschriftNachAuszugWohnung(mietverhaeltnisId: string, an: boolean): Promise<AnschriftNachAuszug>;

  /* `abrechnungKorrigieren` ist seit dem 2026-10-05 weg: berichtigt wird
     ueber den Lauf, ohne eigene Route (ADR 0282, Issue #642). Die Route
     `…/korrektur`, die er aufrief, gab es nie. */

  /* Finanzen (ADR 0109): die Uebersicht eines Jahres ueber alle Haeuser, mit
     den Zahlen je Haus darin - Einnahmen, Kosten, Kapitaldienst, Cashflow,
     Renditen. Alles gerechnet von der Datenquelle; die Seite addiert nichts.
     `jahr` ist das Jahr, in dem das Wirtschaftsjahr beginnt, wie bei der
     Abrechnung. */
  finanzenLaden(jahr: number): Promise<Finanzuebersicht>;
  /* Die gezahlte Miete eines Mietverhaeltnisses fuer ein Abrechnungsjahr
     bestaetigen, ohne Bankanbindung (ADR 0399, #702). `jahr` ist das
     Beginnjahr des Wirtschaftsjahres. Antwort: die Finanzen des Jahres. */
  mieteBestaetigen(objektId: string, jahr: number, eingabe: import("@/lib/vertrag").Mietbestaetigungseingabe): Promise<Finanzuebersicht>;
  /* Die Mieteingaenge je Mietverhaeltnis und Monat, ueber alle Objekte, und
     die Kachel der Zentrale (ADR 0458, ADR 0466, #1539). Setzen: ganz oder
     gar nicht, die Antwort ist wieder der ganze Stand. */
  mieteingaengeLesen(): Promise<import("@/lib/vertrag").Mieteingaenge>;
  mieteingaengeSetzen(eingabe: import("@/lib/vertrag").Mieteingangseingabe): Promise<import("@/lib/vertrag").Mieteingaenge>;
  /* Kaufpreis und Darlehen eines Hauses ersetzen. Die Liste kommt als Ganzes;
     zurueck kommt, was gespeichert ist, mit Kennungen. */
  finanzierungSpeichern(objektId: string, eingabe: Finanzierungseingabe): Promise<Finanzierung>;
  /* Bewertung eines Objekts vor dem Kauf (ADR 0349). Gespeichert werden die
     Eingaben, das Ergebnis rechnet die Datenquelle bei jedem Abruf. Die Liste
     traegt je Bewertung drei Zahlen fuer den Vergleich. */
  kaufbewertungenLaden(): Promise<Kaufbewertungseintrag[]>;
  kaufbewertungLaden(id: string): Promise<Kaufbewertung>;
  kaufbewertungAnlegen(rumpf: Kaufbewertungsrumpf): Promise<Kaufbewertung>;
  kaufbewertungAendern(id: string, rumpf: Kaufbewertungsrumpf): Promise<Kaufbewertung>;
  kaufbewertungEntfernen(id: string): Promise<void>;
  /* Nur rechnen, nichts speichern: die Vorschau beim Tippen. */
  kaufbewertungRechnen(eingaben: Kaufbewertungseingabe): Promise<Kaufbewertungsergebnis>;

  /* Einstellungen */
  bankverbindungenAuflisten(): Promise<Bankverbindung[]>;
  einstellungenLaden(): Promise<Einstellungen>;
  einstellungenSpeichern(aenderung: Partial<Einstellungen>): Promise<Einstellungen>;
}
