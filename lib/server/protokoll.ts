// Das Protokoll nach ADR 0068.
//
// Eine Zeile je Handlung, geschrieben aus den Routen unter app/api/. Der
// Gegenentwurf — ein Trigger je Tabelle — steht in der Migration 0026 mit
// seiner Begruendung; kurz: er faengt mehr und sagt weniger.
//
// **Diese Datei entscheidet nichts.** Sie schreibt einen Vermerk und gibt
// nichts zurueck, woran eine Route sich anders verhalten koennte. Das ist
// Absicht: ein Protokoll, das den Ablauf beeinflusst, ist ein Teil der
// Fachlogik, und dann muss es geprueft werden wie einer.

// Der Client-Typ kommt ueber ./supabase.ts herein und nicht direkt aus dem
// Paket. Diese Datei liest keinen Schluessel und soll deshalb auch nicht als
// eine der Stellen gezaehlt werden, die es tun — docs/STAND.md fuehrt genau
// das als messbare Behauptung, und scripts/pruefe-stand.mjs zaehlt nach dem
// Vorkommen des Paketnamens.
import type { Json } from '../database.types.ts';
import { clientMitToken, type Datenbankclient, type Angemeldet } from './supabase.ts';

/**
 * Das Verzeichnis der Handlungen.
 *
 * Die Datenbank prueft den Wert nicht (siehe Migration 0026), der Uebersetzer
 * schon. Wer eine Route ergaenzt, ergaenzt hier — ein Tippfehler wird damit
 * beim Bauen sichtbar und nicht erst beim Lesen des Protokolls.
 *
 * Punktschreibweise, Gegenstand vorn, Verb hinten, immer Vergangenheit: es
 * steht fest, dass es geschehen ist.
 */
export type Handlung =
  // Zugang. Nur die geglueckte Anmeldung — eine abgelehnte laesst sich nicht
  // vermerken, weil es dafuer keine Sitzung gibt und die Zugriffsregel jede
  // Zeile ohne auth.uid() zurueckweist. Ein Protokoll fehlgeschlagener
  // Anmeldungen braeuchte einen Schreibweg an den Regeln vorbei; ADR 0068
  // fuehrt das unter Offene Punkte.
  | 'anmeldung.angenommen'
  // Eine Anfrage ist abgewiesen (4xx) oder beim Server gescheitert (5xx), mit
  // Methode, Pfad, Code, Feld und Meldung -- bei einem Serverfehler die
  // Ursache, die der Vermieter nicht zu sehen bekommt. Geschrieben von
  // `antwortFehler` in supabase.ts und nicht aus den Routen: an einer Stelle,
  // damit keine Absage fehlt. Nur mit Anmeldung. ADR 0265.
  | 'anfrage.abgewiesen'
  | 'anfrage.gescheitert'
  // Stammdaten
  | 'profil.gespeichert'
  | 'objekt.angelegt'
  | 'objekt.geaendert'
  // Der Vermieter hat den Verbrauchsanteil aus einer Abrechnung uebernommen,
  // mit Art, Dokument und Wert. Ein eigener Vermerk, weil die Zahl vom Server
  // kommt und nicht aus dem Formular. ADR 0241.
  | 'objekt.verbrauchsanteil_uebernommen'
  // Die Wohnflaeche einer Einheit aus einer eigenen Abrechnung eingetragen,
  // still oder als uebernommener Vorschlag (`still`), mit Beleg, Zeitraum und
  // Flaeche in Hundertsteln. Nie ueber eine vorhandene. ADR 0356, Issue #1029.
  | 'einheit.wohnflaeche_aus_abrechnung'
  // Wohnflaeche oder Miteigentumsanteil einer Einheit in der Abrechnung
  // eingetragen, als eine von mehreren Antworten einer Liste, mit beiden
  // Werten danach. ADR 0374.
  | 'einheit.flaeche_und_anteil_gesetzt'
  // Die Antwort auf eine abweichende Wohnflaeche aus der eigenen Abrechnung
  // (uebernehmen, behalten, eigene), mit Wohnflaeche danach, der verglichenen
  // Abrechnung und ob die Antwort gemerkt ist. ADR 0385, Issue #1163.
  | 'einheit.flaechenabweichung_beantwortet'
  // Der Beginn des Abrechnungsjahres aus den eigenen Abrechnungen des Hauses
  // eingetragen, mit neuem und bisherigem Beginn und dem Zeitraum, aus dem er
  // stammt. ADR 0335, Issue #919.
  | 'objekt.abrechnungsjahr_aus_abrechnung'
  // Ob das Haus zu einer Eigentuemergemeinschaft gehoert, beantwortet in der
  // Abrechnung, mit dem Wert. ADR 0337, Issue #914.
  | 'objekt.eigentuemergemeinschaft_gesetzt'
  // Was fuer das Abrechnungsjahr zaehlt, beantwortet in der Abrechnung, mit
  // dem Wert. ADR 0353, Issue #1044.
  | 'objekt.abrechnungsprinzip_gesetzt'
  // Postleitzahl und/oder Ort nach einem Dokument berichtigt, mit Dokument und
  // Feldern, nie den Werten. Lasse, 2026-10-06 (ADR 0294), Issue #729.
  | 'objekt.anschrift_berichtigt'
  | 'objekt.geloescht'
  // Das Zahlungskonto fuer die Dokumente an den Mieter, im Profil oder am
  // Haus gesetzt oder entfernt. Der Vermerk nennt nur, ob eine gesetzt ist,
  // nie die IBAN: sie gehoert nicht in ein Protokoll (ADR 0061, B6). ADR 0243.
  | 'profil.zahlungskonto_gesetzt'
  // Der Entwurf eines Dokuments an einen Mieter ist erzeugt oder ersetzt,
  // mit Pruefsumme. ADR 0246.
  | 'ausgang.entwurf_erzeugt'
  // Ein Dokument an den Mieter ist freigegeben (Regel 8), mit Nummer und
  // Pruefsumme, oder sein Versand ist eingetragen. ADR 0246.
  | 'ausgang.freigegeben'
  | 'ausgang.versendet'
  // Die Anschrift nach Auszug ist gesetzt oder entfernt; nur ob, nie welche.
  | 'mietverhaeltnis.anschrift_nach_auszug'
  // Der Auszugstag eines Mietverhaeltnisses mit vorlaeufigem Ende, vom
  // Vermieter oder aus einer eigenen Abrechnung (`aus`), mit dem bisherigen
  // vorlaeufigen Ende. ADR 0336, Issue #913.
  | 'mietverhaeltnis.auszug_eingetragen'
  // Die Personenzahl fuer den Zeitraum einer Abrechnung bestaetigt oder ab
  // einem Tag neu gesetzt, mit Zeitraum und Zahl. ADR 0338, Issue #915.
  | 'mietverhaeltnis.personenzahl_bestaetigt'
  // Eine Personenzahl ab einem Tag nachgetragen, als Antwort auf
  // `keine_personenzahl` (ADR 0288). Mit Tag und Zahl.
  | 'mietverhaeltnis.personenzahl_nachgetragen'
  // Eine Vorauszahlung fuer ein Mietverhaeltnis ohne jede eingetragen, als
  // eine von mehreren Antworten einer Liste in der Abrechnung, mit Stichtag
  // und Betraegen. ADR 0374.
  | 'mietverhaeltnis.vorauszahlung_eingetragen'
  // Eine Personenzahl still aus einer eigenen Abrechnung eingetragen, ab dem
  // ersten Tag ihres Zeitraums (ADR 0323). Mit Beleg, Tagen und Zahl, und dem
  // neuen Ende der Stufe, die bis dahin galt. Am Mietverhaeltnis: eine stille
  // Aenderung braucht eine Spur, damit sie sich finden und zuruecknehmen laesst.
  | 'mietverhaeltnis.personenzahl_aus_abrechnung'
  // Die Antworten auf `umlage_nicht_vereinbart`, je Kostenart umlegen oder
  // nicht, und die Art der Umlagevereinbarung von Hand. ADR 0433.
  | 'mietverhaeltnis.umlage_beantwortet'
  | 'mietverhaeltnis.umlagevereinbarung_gesetzt'
  // Die Antwort zu Wartung und Schornsteinfeger der eigenen Therme (ADR 0487).
  | 'mietverhaeltnis.therme_wartung_beantwortet'
  // Ergaenzungen einer nachgereichten Seite eingetragen, nur in Luecken
  // (ADR 0435). Mit Dokument, eingetragenen und gebliebenen Feldern, ohne Betraege.
  | 'mietverhaeltnis.nachtrag_uebernommen'
  | 'objekt.zahlungskonto_gesetzt'
  // Kein eigener Eintrag fuer das Speichern mehrerer Haeuser auf einmal: die
  // Einrichtung schleift im Browser je Haus, und jeder Aufruf vermerkt sich
  // selbst. Seit dem 2026-09-14 ist das ein 'objekt.angelegt' beim ersten
  // Durchlauf und danach 'objekt.geaendert' — vorher stand dort bei jedem
  // Durchlauf erneut 'objekt.angelegt', weil die Einrichtung immer anlegte.
  // Ein Protokoll mit vier 'objekt.angelegt' fuer dasselbe Haus war der
  // Befund, mit dem der Fehler am 2026-09-13 aufgefallen ist.
  | 'mietverhaeltnisse.gespeichert'
  | 'einrichtung.abgeschlossen'
  // Was der Vermieter in der Einrichtung tut, ohne zu speichern: eine Seite
  // besucht, eine Pruefseite verlassen, "Spaeter weitermachen" gewaehlt. Mit
  // der Seite aus einer festen Liste und hoechstens einem Dokument, nie mit
  // Eingaben. Issue #617, ADR 0265 (Folge vom 2026-10-10).
  | 'einrichtung.seite_besucht'
  | 'einrichtung.pruefseite_verlassen'
  | 'einrichtung.spaeter_weitermachen'
  // Eine Station des gefuehrten Uploads abgeschickt. Sie gibt das Lesen frei
  // und ist damit die Handlung, an der Geld ausgegeben wird. ADR 0080.
  | 'upload.stufe_abgeschlossen'
  // Der Vermieter hat gesagt, dass keine Dokumente mehr kommen, waehrend noch
  // hochgeladen wird: abgeschickt wird, sobald das Hochladen fertig ist. Mit
  // der Station. ADR 0489, Punkt 5.
  | 'upload.stufe_vorgemerkt'
  // Belege
  | 'beleg.hochgeladen'
  // Ein eigener Vermerk und nicht Teil von 'beleg.hochgeladen': seit ADR 0079
  // sind Ablegen und Lesen zwei Handlungen zu zwei Zeitpunkten, und nur die
  // zweite kostet Geld. Wer wissen will, wofuer bezahlt wurde, liest diese.
  | 'beleg.gelesen'
  // Ein Konto hat im Monat mehr Seiten oder Aufrufe beim Lesedienst
  // verbraucht als die Beobachtungsschwelle, einmal je Monat und Schwelle,
  // mit Monat, Schwelle und Summen. Haelt nichts an. ADR 0397, Issue #1175.
  | 'lesen.schwelle_erreicht'
  | 'beleg.zugeordnet'
  // Nach dem Lesen einem anderen Objekt zugeordnet als dem vorbelegten, und
  // der Weg zurueck. Mit den Objekten, nie mit der Anschrift. ADR 0352.
  | 'beleg.objekt_umgehaengt'
  | 'beleg.objekt_zurueck'
  // Eine Rechnung aus dem Stapel von „Objekt anlegen“ dem erkannten Objekt
  // zugeordnet, nachdem jeder Vertrag entschieden war. ADR 0481.
  | 'beleg.objekt_erkannt'
  | 'beleg.bestaetigt'
  // Eine Rechnung ohne Datei erfasst und mit den Angaben uebernommen, in
  // einem Schritt (ADR 0383). Ein eigener Vermerk und nicht
  // 'beleg.hochgeladen' plus 'beleg.bestaetigt': hochgeladen ist nichts.
  | 'beleg.ohne_datei_erfasst'
  // Eine Rechnung ohne Datei, deren Uebernahme scheiterte, liess sich nicht
  // wieder wegnehmen: sie steht als ungepruefte Rechnung ohne Datei da. Mit
  // dem Anlass und der Ursache, ohne Betraege.
  | 'beleg.ohne_datei_nicht_weggeraeumt'
  | 'beleg.bestaetigung_zurueckgenommen'
  // Eine uebernommene Rechnung mit neuem Stand gespeichert (ADR 0359): nur
  // der Kopf, oder zurueckgenommen und neu uebernommen. Ein eigener Vermerk
  // und nicht 'beleg.bestaetigt': die Rechnung war schon uebernommen.
  | 'beleg.neu_gespeichert'
  // Eine nachgereichte Seite lieferte einer uebernommenen Rechnung neue Werte,
  // und der Vermieter liess sie liegen (ADR 0446, Punkt 16). Nur die Blaetter.
  | 'beleg.nachtrag_liegen_gelassen'
  // Der Entwurf einer Rechnung ist gespeichert oder verworfen. Nur dass, nie
  // was: Betraege und Lieferanten gehoeren nicht ins Protokoll. ADR 0255.
  | 'beleg.entwurf_gespeichert'
  | 'beleg.entwurf_verworfen'
  | 'beleg.entfernt'
  // Ein angehaengtes Dokument steht wieder fuer sich, weil sein Kopf entfernt
  // oder abgespalten wurde, und darf sich beim naechsten Lesen wieder
  // anschliessen. Ein Vermerk je Dokument, am geloesten und nicht am Kopf —
  // bis zum 2026-09-29 verschwanden solche Dokumente beim Entfernen des Kopfes
  // ohne jede Spur (Issue #462, ADR 0218).
  | 'beleg.geloest'
  // Ein entferntes Dokument ist zurueckgeholt, innerhalb der Viertelstunde
  // aus ADR 0330. Ein Vermerk je zurueckgekommener Datei; was danach fuer sich
  // steht, nennt `eigenstaendig`. Nicht zu verwechseln mit
  // 'beleg.zurueckgeholt', dem Holen aus dem Archiv (ADR 0227).
  | 'beleg.wiederhergestellt'
  // Der Vermieter hat eine Datei von Hand aus einem Dokument abgespalten. Sie
  // steht fuer sich und wird nie wieder von selbst mit einem anderen
  // verbunden, in keiner Richtung. ADR 0218.
  | 'beleg.abgespalten'
  // Der Vermieter hat einem Dokument einen Namen von Hand gegeben oder ihn auf
  // den Namen nach der Regel zurueckgesetzt (`von_hand`). Nur dass, nie welchen:
  // ein Name kann den eines Mieters tragen, und den alten haelt der Verlauf
  // fest. ADR 0277.
  | 'beleg.umbenannt'
  | 'beleg.abgelegt'
  // Der Vermieter hat die Drehung einer Seite nach dem Inhalt gesetzt, mit
  // den Drehungen danach. Der Notweg aus ADR 0490, Punkt 5.
  | 'beleg.gedreht'
  // Ein gelesener Stapel ist zusammengefuegt: Station, Vorschlag der Regeln und
  // des Modells, Ergebnis -- als Kennungen, ohne Text --, Verstoesse gegen die
  // harten Grenzen, Aufruf und Fassung des Modells. Am Blatt, dessen Lesen die
  // Station abgeschlossen hat. ADR 0278.
  | 'stapel.zusammengefuegt'
  // Ein Lauf einer Station ist gelesen: Station, Anlass, wie viele Blaetter
  // gelesen und welche nicht (Kennungen), Beginn, Ende und Minuten je zehn
  // Blaetter. Die Messung aus ADR 0489, Punkt 6 (#1647, #659).
  | 'stapel.gelesen'
  // Zwei Dokumente derselben Station sind von Hand verbunden: vorher beide als
  // Kennungen, das Ergebnis, die harten Grenzen je Stelle (ohne Satz), die
  // Signale und die Fassung der Gewichte. Am Kopf. ADR 0302.
  | 'stapel.von_hand_verbunden'
  // Aus einem gelesenen Mietvertrag sind Haus, Wohnung und Mietverhaeltnis
  // entstanden. Ein eigener Vermerk und nicht 'beleg.bestaetigt': dort wird
  // eine Kostenzeile bestaetigt, hier entsteht Bestand. ADR 0092.
  //
  // Seit dem 2026-09-15 traegt derselbe Vermerk auch die uebernommene eigene
  // Betriebskostenabrechnung (ADR 0098). Auch dort entsteht Bestand aus einem
  // gelesenen Blatt, nur eben keine Kostenzeile — aus diesem Blatt darf nie
  // eine werden.
  //
  // Seit ADR 0226 auch ein Erhoehungsschreiben, das mit seinem Vertrag
  // bestaetigt ist: am Schreiben, mit dem Vertrag (`mit_vertrag`) und der
  // Anpassung, die daraus entstanden ist. Ebenso ein Schreiben, das auf seiner
  // Belegseite angewendet oder ohne Stufe erledigt ist -- dann ohne
  // `mit_vertrag`, und ohne Stufe mit `mietanpassung_id` null.
  //
  // Seit ADR 0315 auch eine Rechnung, die ohne Karte uebernommen ist, mit der
  // Zahl ihrer Kostenzeilen und `angesehen` falsch.
  | 'beleg.uebernommen'
  // Eine Uebernahme oder das Anwenden eines Schreibens ist gescheitert, und
  // der Rueckweg liess etwas stehen: Schreiben, die als geprueft unter einem
  // Objekt stehen, ohne dass eine Stufe aus ihnen wurde, und bei einer
  // Uebernahme das neue Objekt, an dem sie haengen. Am Vertrag mit Objekt und
  // Schreiben, an jedem Schreiben mit dem Vertrag (`mit_vertrag`). Ohne diesen
  // Vermerk saehe so ein Schreiben aus wie eines, das der Vermieter ohne
  // Stufe erledigt hat. ADR 0226, zweite Durchsicht vom 2026-09-30.
  | 'beleg.unvollstaendig_zurueckgenommen'
  // Ein Mietvertrag oder eine eigene Abrechnung, die die Software ohne
  // Pruefbildschirm uebernommen hat, ist von einem Menschen bestaetigt: auf
  // dem Pruefbildschirm (`am: 'pruefbildschirm'`), am Abschluss der
  // Einrichtung oder mit der Umlage des Hauses. ADR 0206, Punkt 6.
  | 'beleg.uebernahme_bestaetigt'
  // Ein Mietvertrag ist als frueherer Vertrag abgelegt und nicht uebernommen:
  // ein juengeres Mietverhaeltnis derselben Wohnung begann vor dem Stichtag.
  // Ein eigener Vermerk, weil kein Bestand entsteht. ADR 0213. Seit ADR 0223
  // auch, wenn der Mieter ausgezogen ist; dann nennt der Vermerk den Auszug
  // und die Antwort des Vermieters (`auszug_noch_offen`), wie der Vermerk
  // `beleg.uebernommen` bei einem Mietverhaeltnis, das mit einem Auszug endet.
  | 'beleg.frueher_abgelegt'
  | 'beleg.art_bestaetigt'
  // Einzelne gespeicherte Werte einer uebernommenen eigenen Abrechnung sind
  // berichtigt, mit den Feldern (`felder`) in der Schreibweise des
  // Feldabgleichs. Bestaetigt ist damit nichts. ADR 0240.
  | 'beleg.berichtigt'
  | 'beleg.art_zurueckgenommen'
  // Der Vermieter hat die Pruefung seiner Vertraege mit "Fertig" beendet, und
  // der Server hat die Mieterhoehungsschreiben eingestuft: wie viele im Archiv
  // stehen und wie viele Aufgabe bleiben. Geschrieben wird dabei nichts, auch
  // kein Objekt (Durchsicht vom 2026-09-30); Archiv und Zuordnung sind
  // berechnet und stehen nirgends. Dieser Vermerk haelt nur fest, was die
  // Antwort sagte. ADR 0227.
  | 'mietanpassungen.eingeordnet'
  // Eine Mietanpassung von Hand eingetragen, ohne Schreiben (ADR 0119), oder
  // die Antwort auf die Zustimmung zu einer Erhoehung. Beide hatten bis zum
  // 2026-10-02 keinen Vermerk; was vorher am Mietverhaeltnis stand, haelt
  // seither der Verlauf. ADR 0265.
  | 'mietanpassung.eingetragen'
  | 'mietanpassung.zustimmung_beantwortet'
  // Der Vermieter hat ein Dokument aus dem Archiv zurueckgeholt. `fall` sagt,
  // wer es dorthin gebracht hatte: die Software (`eingeordnet`), er selbst
  // ohne Stufe (`archiviert`) oder als frueheren Vertrag
  // (`frueherer_vertrag`). Gespeichert ist die Tatsache in
  // `beleg.zurueckgeholt_am`; der Vermerk haelt den Fall fest. ADR 0227,
  // Punkt 10.
  | 'beleg.zurueckgeholt'
  // Der Vermieter hat eine eigene Abrechnung ins Archiv gelegt, weil sie zu
  // keinem seiner Objekte gehoert (`grund`), ob sie vorher uebernommen war und
  // wie viele Zeilen der Umlagepraxis dabei weggefallen sind. Gespeichert ist
  // die Tatsache am Kopf in `beleg.hinweis_antworten`. ADR 0391.
  | 'beleg.archiviert'
  // Der Vermieter hat einen Hinweis beantwortet oder eine Antwort
  // zurueckgenommen. Gespeichert ist die Antwort in `beleg.hinweis_antworten`;
  // der Vermerk haelt Schluessel und Antwort fest. ADR 0256.
  | 'beleg.hinweis_beantwortet'
  // Der Vermieter hat eine gezielte Rueckfrage beantwortet oder eine Antwort
  // zurueckgenommen (ADR 0297). Gespeichert wie die Hinweise in
  // `beleg.hinweis_antworten`; der Vermerk haelt Art, Feld und Antwort fest,
  // bei einer eigenen Abrechnung dazu, ob sie danach uebernommen ist. Weder der
  // Wert der Antwort noch der Schluessel steht im Protokoll: beide koennen
  // einen Namen oder eine Anschrift tragen.
  | 'beleg.rueckfrage_beantwortet'
  // Der Vermieter hat gesagt, wann eine Rechnung bezahlt wurde: das
  // Abrechnungsjahr, freiwillig das Datum, oder beides geleert. Ein eigener
  // Vermerk und nicht 'beleg.bestaetigt': der Haken geht auch an einem
  // bestaetigten Beleg und verschiebt beim Abflussprinzip eine Rechnung
  // zwischen zwei Abrechnungsjahren. ADR 0253.
  | 'beleg.zahlung_gesetzt'
  // Der Vermieter hat bestaetigt, nach welchem Verteilerschluessel sein Haus
  // abrechnet. Ein eigener Vermerk, weil es keine Handlung an einem Beleg ist:
  // die Praxis gilt fuer das Haus und ein Jahr, und sie entsteht erst, wenn
  // alle Blaetter vorliegen. ADR 0097 und ADR 0099.
  | 'umlagepraxis.bestaetigt'
  // Der Vermieter hat den Verteilerschluessel einer einzelnen Kostenzeile
  // geaendert. Ein eigener Vermerk und nicht 'beleg.bestaetigt': dort entsteht
  // die Zeile, hier wird eine bestehende berichtigt -- und eine Berichtigung
  // verschiebt Geld zwischen den Wohnungen. Eine Begruendung verlangt sie
  // nicht (ADR 0146); dieser Vermerk ist die einzige Spur, die sie hinterlaesst.
  | 'kostenposition.schluessel_geaendert'
  // Der Vermieter hat einen Schluessel fuer eine Kostenart gegeben, und er
  // gilt fuer alle Zeilen dieser Kostenart im Zeitraum, die keinen hatten
  // (ADR 0374). Ein Vermerk am Objekt, mit Jahr, Kostenart, Schluessel und
  // Zeilen.
  | 'kostenposition.schluessel_je_kostenart'
  // Der Vermieter hat die Schluessel der Kostenzeilen eines Hauses in der
  // gesammelten Durchsicht der Abrechnung bestaetigt (ADR 0254). Erst danach
  // gilt ein Schluessel aus der alten Abrechnung; dieser Vermerk sagt, wann
  // und fuer welche Zeilen.
  | 'kostenposition.schluessel_durchgesehen'
  // Der Vermieter hat bestaetigt, dass eine Kostenzeile verteilt wird, obwohl
  // ihre Kostenart nie umlagefaehig ist (ADR 0288). Sie verschiebt Geld vom
  // Vermieter zu den Mietern, und dieser Vermerk sagt, wer es wann wollte.
  | 'kostenposition.umlage_bestaetigt'
  // Der Vermieter hat gesagt, eine Kostenzeile doch umzulegen, obwohl
  // dieselben Kosten schon in einer Messdienstabrechnung stehen, oder diese
  // Antwort zurueckgenommen (ADR 0372, Punkt 7). Beides verschiebt Geld vom
  // Vermieter zu den Mietern oder zurueck.
  | 'kostenposition.doch_umgelegt'
  | 'kostenposition.doch_umlegen_zurueckgenommen'
  // Im Zweifelsfall hat der Vermieter die Kostenzeile gewaehlt, die nicht
  // umgelegt wird, oder diese Wahl zurueckgenommen (ADR 0376).
  | 'kostenposition.nicht_umgelegt'
  | 'kostenposition.nicht_umlegen_zurueckgenommen'
  // Der Vermieter hat eingetragen, was auf eine gewerbliche Einheit entfaellt
  // und vor der Umlage abgezogen wird (ADR 0148). Eine eigene Handlung, weil
  // sie Geld zwischen Gewerbe und Wohnungen verschiebt -- und weil der
  // Vorgang ersetzt statt ergaenzt: ohne Vermerk waere nicht zu sehen, wann
  // ein Abzug weggenommen wurde.
  | 'vorwegabzug.gespeichert'
  // Der Vermieter hat die selbst abgelesenen Wassermengen eines Jahres
  // eingetragen (ADR 0289). Aus demselben Grund wie beim Vorwegabzug: sie
  // verschieben Geld zwischen Mietern, und der Vorgang ersetzt.
  | 'verbrauchsmengen.gespeichert'
  // Abrechnung
  | 'abrechnung.festgehalten'
  | 'abrechnung.luecke_bestaetigt'
  | 'abrechnung.mietverhaeltnis_bestaetigt'
  // „Eingetragene behalten“ auf die Frage nach der Vorauszahlung, gesetzt oder
  // zurueckgenommen (`bestaetigt`), mit dem Mietverhaeltnis (ADR 0488).
  | 'abrechnung.vorauszahlung_behalten'
  | 'abrechnung.zahlung_gesetzt'
  // Mit dem Zustand, in den sie ging. Beim Uebergang nach `geprueft` seit
  // ADR 0315 dazu die Kennungen der ohne Karte uebernommenen Rechnungen, die
  // sie als geprueft vermerkt hat (`rechnungen_geprueft`), und die der
  // Belege, die dabei noch zu pruefen waren und ohne die abgerechnet ist
  // (`ohne_belege`). Nur Kennungen, keine Betraege und keine Lieferanten.
  | 'abrechnung.freigegeben'
  | 'abrechnung.freigabe_zurueckgenommen'
  // Der Vermieter sagt aus, seine Einnahmen wie erwartet erhalten zu haben.
  // Eine eigene Handlung neben `abrechnung.zahlung_gesetzt`: dort traegt er
  // eine gemessene Summe je Mietverhaeltnis ein, hier gibt er eine Aussage
  // ueber den ganzen Zeitraum ab. ADR 0077, ADR 0095.
  | 'abrechnung.einnahmen_bestaetigt'
  | 'abrechnung.einnahmen_bestaetigung_zurueckgenommen'
  // Der Vermieter hat die Frage der Abrechnung nach einem unbekannten
  // Stichtag einer Vorauszahlung beantwortet (ADR 0236). Eine eigene
  // Handlung: sie verschiebt eine Stufe, und damit Geld zwischen Mieter und
  // Vermieter, ohne dass sonst eine Spur bliebe.
  | 'abrechnung.stichtag_beantwortet'
  // Der Vermieter hat die Frage der Abrechnung nach einem anderen bisherigen
  // Betrag aus einem Schreiben beantwortet (ADR 0519). Eigene Handlung aus
  // demselben Grund: sie traegt eine Stufe der Vorauszahlung ein.
  | 'abrechnung.bisheriger_betrag_beantwortet'
  // Finanzen. Kaufpreis und Darlehen eines Hauses ersetzt (ADR 0109). Eine
  // Handlung fuer beides, weil die Oberflaeche beides in einem Formular
  // speichert und ein Vermerk je Zeile nur die Liste wiederholte.
  | 'finanzierung.gespeichert'
  // Die gezahlte Miete eines Jahres, bestaetigt in den Finanzen (ADR 0399).
  | 'finanzen.miete_bestaetigt'
  // Monate im Fenster „Mieteingänge“ bezahlt gesetzt oder zurueckgenommen (ADR 0466).
  | 'mieteingang.gesetzt'
  | 'kaufbewertung.gespeichert'
  | 'kaufbewertung.entfernt'
  // Die Liste bekannter Namen (ADR 0389). Gemerkt wird ein Name ueber
  // `beleg.hinweis_beantwortet`; hier, was der Vermieter danach an der Liste
  // aendert. Nur die Rolle, nie der Name.
  | 'bekannter_name.geaendert'
  | 'bekannter_name.entfernt'
  // „Daten herunterladen" (Issue #1348): dass und wann, nicht was.
  | 'daten.heruntergeladen';

export type Gegenstand = {
  /** Der Tabellenname, etwa 'objekt' oder 'beleg'. */
  art: string;
  id?: string | null;
};

/** Was in `protokoll.einzelheiten` steht: ein JSON-Objekt, wie die Spalte es fuehrt. */
type Einzelheiten = { [schluessel: string]: Json | undefined };

/**
 * Schreibt einen Vermerk. Schlaegt nie fehl.
 *
 * Der Vermerk ist die Nebensache und die Handlung die Hauptsache. Wenn das
 * Schreiben scheitert — die Verbindung, eine Zugriffsregel, ein Feld —, darf
 * der Vermieter davon nichts merken: seine Abrechnung ist trotzdem
 * freigegeben. Der Fehler geht deshalb auf die Serverkonsole und nicht in die
 * Antwort.
 *
 * Der umgekehrte Weg — die Handlung scheitern lassen, wenn der Vermerk
 * scheitert — waere die strengere Auslegung eines Protokolls. Sie ist hier
 * falsch: dieses Protokoll ist ein Arbeitsmittel fuer zwei Leute und keine
 * aufbewahrungspflichtige Aufzeichnung. Steht so in ADR 0068.
 */
export async function vermerke(
  angemeldet: Pick<Angemeldet, 'client' | 'benutzerId'>,
  handlung: Handlung,
  gegenstand?: Gegenstand,
  einzelheiten?: Einzelheiten,
): Promise<void> {
  await schreibe(angemeldet.client, angemeldet.benutzerId, handlung, gegenstand, einzelheiten);
}

/**
 * Derselbe Vermerk, aber mit einem gerade erst erhaltenen Token.
 *
 * Nur die Anmeldung braucht das: sie hat noch keine Anfrage mit Kopfzeile, an
 * der ein Client haengen koennte, und sie ist zugleich die Handlung, deren
 * Vermerk am meisten wert ist.
 */
export async function vermerkeMitToken(
  token: string,
  benutzerId: string,
  handlung: Handlung,
  gegenstand?: Gegenstand,
  einzelheiten?: Einzelheiten,
): Promise<void> {
  await schreibe(clientMitToken(token), benutzerId, handlung, gegenstand, einzelheiten);
}

async function schreibe(
  client: Datenbankclient,
  benutzerId: string,
  handlung: Handlung,
  gegenstand?: Gegenstand,
  einzelheiten?: Einzelheiten,
): Promise<void> {
  try {
    const { error } = await client.from('protokoll').insert({
      benutzer_id: benutzerId,
      handlung,
      gegenstand: gegenstand?.art ?? null,
      gegenstand_id: gegenstand?.id ?? null,
      einzelheiten: einzelheiten ?? {},
    });
    if (error) console.error(`Protokoll: ${handlung} nicht vermerkt — ${error.message}`);
  } catch (f) {
    console.error(`Protokoll: ${handlung} nicht vermerkt — ${f instanceof Error ? f.message : String(f)}`);
  }
}
