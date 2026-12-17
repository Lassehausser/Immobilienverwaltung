// Der erste echte Schreibweg der Anwendung, ADR 0051.
//
// Geprueft wird gegen die Uebungsdatenbank und **ohne Netz zum Anbieter**: der
// Beleg ist ein ZUGFeRD mit vollstaendigen Zeilen im XML, und nach ADR 0050
// laeuft dafuer kein Modell. Damit ist der Weg vom Byte bis in die Datenbank
// pruefbar, ohne dass ein Testlauf Geld kostet oder eine Datei an einen
// Dritten geht.
//
// Die drei Zusagen, auf die es ankommt:
//   1. Die Datei liegt unter {benutzer_id}/{objekt_id}/{beleg_id}.{ext} — der
//      erste Abschnitt traegt die Trennung (Migration 0011).
//   2. Es entstehen genau zwei Zeilen: beleg und beleg_extraktion — seit
//      ADR 0079 aber in zwei Schritten. Das Annehmen legt die erste an, das
//      Auslesen die zweite. Zwischen beiden steht der Beleg als 'abgelegt'.
//   3. Bestand B sieht nichts davon, weder Zeile noch Datei.
//   4. Die Uploadstufe kommt an, wird festgehalten und ein unbekannter Wert
//      abgewiesen (ADR 0074).

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { GET, POST } from '@/app/api/belege/route';
import { DELETE as BELEG_ENTFERNEN } from '@/app/api/belege/[id]/route';
import { POST as ZUORDNEN } from '@/app/api/belege/[id]/zuordnung/route';
import { POST as AUSLESEN } from '@/app/api/belege/[id]/auslesen/route';
import {
  GET as STUFEN_LESEN, POST as STUFE_ABSCHICKEN,
} from '@/app/api/einrichtung/upload/abschluss/route';
import { artUngeklaert, istKostenbeleg, istNullbetragsunterlage } from '@/lib/server/belege';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `beleg-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz`, token: '' },
  b: { id: '', email: `beleg-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz`, token: '' },
};
let objektIdA = '';
let objektIdB = '';
// Einmal angemeldet und wiederverwendet. Eine Anmeldung je Zusicherung laeuft
// beim Lauf ueber alle Dateien in die Ratenbegrenzung von Supabase: die Suite
// war einzeln gruen und zusammen rot.
const clients: Record<'a' | 'b', SupabaseClient | null> = { a: null, b: null };
function alsBestand(s: 'a' | 'b'): SupabaseClient { return clients[s]!; }
const angelegteBelege: string[] = [];

// --- Ein ZUGFeRD mit Zeilen, gebaut statt mitgeliefert -----------------------
// Ein echtes PDF im Repository waere eine echte Rechnung mit echtem
// Lieferanten; .gitignore schliesst *.pdf ohnehin aus.

const CII = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100">
  <rsm:ExchangedDocument>
    <ram:ID>R-2025-0815</ram:ID>
    <ram:IssueDateTime><udt:DateTimeString format="102"
      xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">20250314</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:SpecifiedTradeProduct><ram:Name>Hausreinigung</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeSettlement>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>100.00</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty><ram:Name>Musterdienst GmbH</ram:Name></ram:SellerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:TaxBasisTotalAmount>100.00</ram:TaxBasisTotalAmount>
        <ram:GrandTotalAmount>119.00</ram:GrandTotalAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

function zugferd(): Buffer {
  const inhalt = deflateSync(Buffer.from(CII, 'utf8'));
  return Buffer.concat([
    Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Filespec /F (factur-x.xml) >>\nendobj\n'
      + `2 0 obj\n<< /Length ${inhalt.length} /Filter /FlateDecode >>\nstream\n`),
    inhalt,
    Buffer.from('\nendstream\nendobj\n%%EOF\n'),
  ]);
}

function anfrage(
  bytes: Buffer | null,
  objektId: string | null,
  token?: string,
  dateiname = 'rechnung.pdf',
  art: string | null = null,
): Request {
  const formular = new FormData();
  // Der Umweg ueber den Speicherbereich ist eine Typfrage und keine
  // Sachfrage: Buffer traegt ArrayBufferLike, File erwartet ArrayBuffer.
  if (bytes) {
    const roh = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    formular.set('datei', new File([roh as ArrayBuffer], dateiname));
  }
  if (objektId !== null) formular.set('objekt_id', objektId);
  if (art !== null) formular.set('art', art);
  const kopf: Record<string, string> = {};
  if (token) kopf.Authorization = `Bearer ${token}`;
  return new Request('http://pruefung.invalid/api/belege', {
    method: 'POST', headers: kopf, body: formular,
  });
}

/** Den zweiten Schritt anstossen: das abgelegte Blatt lesen. ADR 0079. */
function auslesen(belegId: string, token?: string): Promise<Response> {
  const kopf: Record<string, string> = {};
  if (token) kopf.Authorization = `Bearer ${token}`;
  return AUSLESEN(
    new Request(`http://pruefung.invalid/api/belege/${belegId}/auslesen`, {
      method: 'POST', headers: kopf,
    }),
    { params: Promise.resolve({ id: belegId }) },
  );
}

/** Eine Station des gefuehrten Uploads abschicken. ADR 0080. */
function stufeAbschicken(stufe: string, token?: string): Promise<Response> {
  const kopf: Record<string, string> = { 'content-type': 'application/json' };
  if (token) kopf.Authorization = `Bearer ${token}`;
  return STUFE_ABSCHICKEN(new Request(
    'http://pruefung.invalid/api/einrichtung/upload/abschluss',
    { method: 'POST', headers: kopf, body: JSON.stringify({ stufe }) },
  ));
}

/** Ein Beleg aus der Liste, oder undefined. */
async function ausDerListe(token: string, belegId: string) {
  const antwort = await GET(new Request('http://test.invalid/api/belege', {
    headers: { Authorization: `Bearer ${token}` },
  }));
  const d = await antwort.json();
  return d.belege.find((b: { id: string }) => b.id === belegId);
}

async function melde(email: string, passwort: string): Promise<{ client: SupabaseClient; token: string }> {
  const client = createClient(url!, anonSchluessel!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password: passwort });
  if (error || !data.session) throw new Error(`Anmeldung: ${error?.message}`);
  return { client, token: data.session.access_token };
}

beforeAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[s].email, password: konten[s].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${s}: ${error.message}`);
    konten[s].id = data.user.id;
    const { error: pf } = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Belegroute ${s}` });
    if (pf) throw new Error(`Profil ${s}: ${pf.message}`);
    const angemeldet = await melde(konten[s].email, konten[s].passwort);
    konten[s].token = angemeldet.token;
    clients[s] = angemeldet.client;
  }

  for (const s of ['a', 'b'] as const) {
    const o = await dienst!.from('objekt').insert({
      benutzer_id: konten[s].id, bezeichnung: `Belegroute ${s}`, strasse: 'Teststr.',
      hausnummer: '1', plz: '12345', ort: 'Teststadt',
      heizungsart: 'zentral_gas',
    }).select('id').single();
    if (o.error) throw new Error(`Objekt ${s}: ${o.error.message}`);
    if (s === 'a') objektIdA = o.data.id; else objektIdB = o.data.id;
  }
});

afterAll(async () => {
  if (!laufen) return;
  // Die Dateien haengen nicht an den Zeilen: ein geloeschter Nutzer nimmt die
  // beleg-Zeile mit, nicht das Objekt im Bucket.
  for (const id of angelegteBelege) {
    const { data } = await dienst!.from('beleg').select('datei_pfad').eq('id', id).maybeSingle();
    if (data?.datei_pfad) await dienst!.storage.from('belege').remove([data.datei_pfad]);
  }
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

describe.runIf(laufen)('Der Weg vom Byte in die Datenbank', () => {
  it('nimmt die Datei an und liest sie dabei nicht', async () => {
    const antwort = await POST(
      anfrage(zugferd(), objektIdA, konten.a.token, 'rechnung.pdf', 'rechnung'),
    );
    const d = await antwort.json();
    expect(antwort.status).toBe(201);
    expect(d.ok).toBe(true);
    angelegteBelege.push(d.beleg_id);

    // Die Stufe kommt an und kommt zurueck. Bis zum 2026-09-10 fiel sie hier
    // lautlos weg — Issue #32, ADR 0074.
    expect(d.erklaerte_art).toBe('rechnung');

    // Und die Antwort traegt nichts Gelesenes. ADR 0079.
    expect(d.herkunft).toBeUndefined();
    expect(d.vorschlag).toBeUndefined();
  });

  /* Die Datei, an der der alte Weg zerbrach.

     Bis zum 2026-09-19 ging die Datei in EINER Anfrage an die Ablage. Gemessen
     an einem gewoehnlichen Anschluss kam sie bis etwa 3 MB durch und darueber
     nicht mehr: die Gegenseite schloss mitten im Senden, und der Vermieter las
     "Ablegen gescheitert: fetch failed". Ein Handyfoto liegt bei 3 bis 8 MB,
     die Grenze lief also mitten durch den Alltag.

     Vier MiB liegen ueber der gemessenen Bruchstelle und unter den 25 MiB des
     Buckets. Der Test sagt damit genau das, was der alte Weg nicht konnte -
     und er sagt es ueber die Leitung, die der Testlauf gerade hat, nicht ueber
     eine gedachte. Dass er ein paar Sekunden dauert, ist der Preis dafuer.

     Die Groesse wird gleich mitgeprueft: sie steht seit Migration 0041 in der
     Zeile, und ohne sie zeigt die Oberflaeche wieder nichts an. */
  it('nimmt eine Datei an, die in einem Zug nicht durchgegangen waere', async () => {
    const gross = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(4 * 1024 * 1024, 0x20)]);
    const antwort = await POST(
      anfrage(gross, objektIdA, konten.a.token, 'grosser-scan.pdf', 'rechnung'),
    );
    const d = await antwort.json();
    expect(antwort.status).toBe(201);
    expect(d.ok).toBe(true);
    angelegteBelege.push(d.beleg_id);

    const client = alsBestand('a');
    const zeile = await client.from('beleg').select('groesse_bytes').eq('id', d.beleg_id).single();
    expect(zeile.error).toBeNull();
    expect(Number(zeile.data!.groesse_bytes)).toBe(gross.byteLength);
  }, 60_000);

  it('legt beim Annehmen eine Zeile an und keine Extraktion', async () => {
    const belegId = angelegteBelege[0];
    const client = alsBestand('a');

    const beleg = await client.from('beleg').select('*').eq('id', belegId).single();
    expect(beleg.error).toBeNull();
    expect(beleg.data!.vom_nutzer_geprueft).toBe(false);
    expect(beleg.data!.erklaerte_art).toBe('rechnung');
    expect(beleg.data!.original_dateiname).toBe('rechnung.pdf');
    // Nichts gelesen, also steht auch nichts Gelesenes da.
    expect(beleg.data!.dokumentart).toBeNull();
    expect(beleg.data!.bruttobetrag_cent).toBeNull();

    const extraktion = await client.from('beleg_extraktion').select('*').eq('beleg_id', belegId);
    expect(extraktion.data).toHaveLength(0);
  });

  it('zeigt ihn in der Liste als abgelegt und als Kostenbeleg', async () => {
    const gefunden = await ausDerListe(konten.a.token, angelegteBelege[0]);
    expect(gefunden.status).toBe('abgelegt');
    expect(gefunden.erklaerte_art).toBe('rechnung');
    // Ungelesen, also zaehlt die Stufe: "rechnung" traegt Kosten. ADR 0078.
    expect(gefunden.kostenbeleg).toBe(true);
  });

  it('liest nicht, solange die Station nicht abgeschickt ist', async () => {
    const antwort = await auslesen(angelegteBelege[0], konten.a.token);
    expect(antwort.status).toBe(409);
    const d = await antwort.json();
    expect(d.code).toBe('stufe_nicht_abgeschlossen');

    // Und es ist nichts entstanden. Das Tor steht vor dem Herunterladen und
    // lange vor dem Modell: eine Absage soll nichts gekostet haben.
    const client = alsBestand('a');
    const extraktion = await client.from('beleg_extraktion')
      .select('id').eq('beleg_id', angelegteBelege[0]);
    expect(extraktion.data).toHaveLength(0);
  });

  it('gibt das Lesen frei, sobald die Station abgeschickt ist', async () => {
    const antwort = await stufeAbschicken('rechnung', konten.a.token);
    expect(antwort.status).toBe(200);
    const d = await antwort.json();
    expect(d.abschluss.stufe).toBe('rechnung');
    expect(d.abschluss.abgeschlossen_am).toBeTruthy();
  });

  it('liest ihn auf Anstoss, ohne das Modell zu fragen', async () => {
    const antwort = await auslesen(angelegteBelege[0], konten.a.token);
    expect(antwort.status).toBe(200);
    const d = await antwort.json();
    expect(d.ok).toBe(true);
    // Die Zusage aus ADR 0050: alles stand im XML, kein Aufruf.
    expect(d.herkunft).toBe('xml');
    expect(d.vorschlag.lieferant).toBe('Musterdienst GmbH');
    expect(d.vorschlag.rechnungsnummer).toBe('R-2025-0815');
    expect(d.vorschlag.bruttobetragCent).toBe(11_900);
    // Welche der drei geprueften Formen dasteht, sagt sie selbst. ADR 0083.
    expect(d.vorschlag.form).toBe('rechnung');
    // Kein Blatt, kein Wort, keine Verankerung: eine E-Rechnung aus dem XML
    // hat keine Seite, auf der ein Ausschnitt zu suchen waere. Eine leere
    // Verankerung hier waere die Behauptung, es sei nachgesehen worden.
    expect(d.verankerung).toBeNull();
    // Stufe und Blatt passen zueinander.
    expect(d.widerspruch).toBe(false);
    expect(d.erklaerte_art).toBe('rechnung');
  });

  it('schreibt beim Auslesen den Beleg fort und legt die zweite Zeile an', async () => {
    const belegId = angelegteBelege[0];
    const client = alsBestand('a');

    const beleg = await client.from('beleg').select('*').eq('id', belegId).single();
    expect(beleg.data!.erfassungsquelle).toBe('import');
    expect(beleg.data!.bruttobetrag_cent).toBe(11_900);
    // Die Stufe bleibt stehen. Sie wird nie ueberschrieben. ADR 0074.
    expect(beleg.data!.erklaerte_art).toBe('rechnung');

    const extraktion = await client.from('beleg_extraktion').select('*').eq('beleg_id', belegId);
    expect(extraktion.data).toHaveLength(1);
    expect(extraktion.data![0].herkunft).toBe('xml');
    // Kein Modellaufruf, also keine Rohantwort und kein Modellname.
    expect(extraktion.data![0].rohantwort).toBeNull();
    expect(extraktion.data![0].modell).toBeNull();
    expect(extraktion.data![0].fehler).toBeNull();
    // Dieselbe Zusage wie in der Antwort, an der Spalte nachgesehen. ADR 0083.
    expect(extraktion.data![0].verankerung).toBeNull();
    expect((extraktion.data![0].vorschlag as { form: string }).form).toBe('rechnung');
  });

  it('liest zweimal gerufen nicht zweimal', async () => {
    const belegId = angelegteBelege[0];
    const antwort = await auslesen(belegId, konten.a.token);
    expect(antwort.status).toBe(200);
    const client = alsBestand('a');
    const extraktion = await client.from('beleg_extraktion').select('id').eq('beleg_id', belegId);
    expect(extraktion.data).toHaveLength(1);
  });

  it('legt die Datei unter benutzer_id/objekt_id/beleg_id ab', async () => {
    const belegId = angelegteBelege[0];
    const client = alsBestand('a');
    const { data } = await client.from('beleg').select('datei_pfad, objekt_vorbelegt_id').eq('id', belegId).single();
    expect(data!.datei_pfad).toBe(`${konten.a.id}/${objektIdA}/${belegId}.pdf`);
    // Die Vorgabe des Vermieters, fuer Hinweis und Weg zurueck (ADR 0352).
    expect(data!.objekt_vorbelegt_id).toBe(objektIdA);

    const liste = await client.storage.from('belege').list(`${konten.a.id}/${objektIdA}`);
    expect(liste.data?.map((d) => d.name)).toContain(`${belegId}.pdf`);
  });
});

describe.runIf(laufen)('Die Trennung haelt', () => {
  it('sieht Bestand B weder Zeile noch Extraktion', async () => {
    const belegId = angelegteBelege[0];
    const client = alsBestand('b');
    const beleg = await client.from('beleg').select('id').eq('id', belegId);
    expect(beleg.data).toEqual([]);
    const extraktion = await client.from('beleg_extraktion').select('id').eq('beleg_id', belegId);
    expect(extraktion.data).toEqual([]);
  });

  it('sieht Bestand B die Datei nicht', async () => {
    const client = alsBestand('b');
    const liste = await client.storage.from('belege').list(`${konten.a.id}/${objektIdA}`);
    expect(liste.data ?? []).toEqual([]);
  });

  // Der Fall, gegen den die Elternpruefung in with check gebaut ist: ein
  // fremdes Objekt ist von einem nicht vorhandenen nicht zu unterscheiden.
  it('nimmt fuer ein fremdes Objekt nichts an', async () => {
    const antwort = await POST(anfrage(zugferd(), objektIdB, konten.a.token));
    expect(antwort.status).toBe(404);
  });
});

describe.runIf(laufen)('Was die Route abweist', () => {
  it('ohne Token: 401', async () => {
    expect((await POST(anfrage(zugferd(), objektIdA))).status).toBe(401);
  });

  it('ohne Datei: 422', async () => {
    expect((await POST(anfrage(null, objektIdA, konten.a.token))).status).toBe(422);
  });

  // Seit Migration 0019 ist objekt_id freiwillig: ohne Angabe geht der Beleg
  // in den Eingang. Der Fall stand hier bis zum 2026-09-08 als 422 und ist
  // jetzt der Normalfall der Einrichtung — siehe "Der Eingang" weiter unten.
  it('ohne objekt_id: angenommen, und zwar in den Eingang', async () => {
    const antwort = await POST(anfrage(zugferd(), null, konten.a.token));
    expect(antwort.status).toBe(201);
    const d = await antwort.json();
    angelegteBelege.push(d.beleg_id);
  });

  // Der Typ kommt aus den ersten Bytes und nicht aus dem Dateinamen.
  it('weist eine Textdatei ab, auch wenn sie .pdf heisst: 415', async () => {
    const antwort = await POST(anfrage(
      Buffer.from('Das ist kein Beleg.'), objektIdA, konten.a.token, 'getarnt.pdf',
    ));
    expect(antwort.status).toBe(415);
  });

  it('weist eine zu grosse Datei ab: 413', async () => {
    const zuGross = Buffer.alloc(26_214_401);
    zuGross.write('%PDF-1.7\n');
    expect((await POST(anfrage(zuGross, objektIdA, konten.a.token))).status).toBe(413);
  });

  it('weist eine leere Datei ab: 422', async () => {
    expect((await POST(anfrage(Buffer.alloc(0), objektIdA, konten.a.token))).status).toBe(422);
  });
});

// --- Der Eingang, ADR 0065 ---------------------------------------------------
//
// Ein Beleg darf ankommen, bevor er weiss, wohin er gehoert. Das ist der
// Normalfall der Einrichtung: der Vermieter laedt seine Unterlagen hoch, bevor
// er sein erstes Haus angelegt hat.

/** Eine Anfrage ohne Rumpf, fuer die Wege, die nur eine Kennung brauchen. */
function ohneRumpf(token?: string): Request {
  const kopf: Record<string, string> = {};
  if (token) kopf.Authorization = `Bearer ${token}`;
  return new Request('http://test.invalid/api/belege', { method: 'DELETE', headers: kopf });
}

function mitRumpf(koerper: unknown, token?: string): Request {
  const kopf: Record<string, string> = { 'content-type': 'application/json' };
  if (token) kopf.Authorization = `Bearer ${token}`;
  return new Request('http://test.invalid/api/belege/x/zuordnung', {
    method: 'POST', headers: kopf, body: JSON.stringify(koerper),
  });
}

describe.runIf(laufen)('Der Eingang', () => {
  let imEingang = '';

  it('legt einen Beleg ohne Objekt unter eingang/ ab', async () => {
    const antwort = await POST(anfrage(zugferd(), null, konten.a.token));
    expect(antwort.status).toBe(201);
    const d = await antwort.json();
    imEingang = d.beleg_id;
    angelegteBelege.push(imEingang);

    const zeile = await dienst!.from('beleg')
      .select('objekt_id, datei_pfad, dokumentart, objekt_vorbelegt_id').eq('id', imEingang).single();
    expect(zeile.data!.objekt_id).toBeNull();
    expect(zeile.data!.objekt_vorbelegt_id).toBeNull();
    // Der erste Abschnitt traegt die Trennung, der zweite sagt "noch ohne
    // Haus". Eine eigene Storage-Regel braucht es dafuer nicht.
    expect(zeile.data!.datei_pfad).toBe(`${konten.a.id}/eingang/${imEingang}.pdf`);
  });

  it('steht vor dem Lesen als abgelegt und danach im Eingang', async () => {
    // Zwei Zustaende, die man leicht verwechselt: "noch nicht gelesen" ist
    // eine Auskunft ueber uns, "im Eingang" eine ueber das fehlende Haus.
    const vorher = await ausDerListe(konten.a.token, imEingang);
    expect(vorher.status).toBe('abgelegt');

    const antwort = await auslesen(imEingang, konten.a.token);
    expect(antwort.status).toBe(200);

    // Ohne Station gelesen, aber noch nicht zusammengefuegt: es wird noch
    // gelesen (ADR 0362, Punkt 6). Das Zusammenfuegen laeuft nach der Antwort,
    // und die gibt es ausserhalb einer Anfrage nicht; hier steht es nach.
    expect((await ausDerListe(konten.a.token, imEingang)).status).toBe('abgelegt');
    const zusammengefuegt = await dienst!.from('beleg').update({ anschluss_grund: 'zusammengefuegt' }).eq('id', imEingang);
    expect(zusammengefuegt.error).toBeNull();

    const nachher = await ausDerListe(konten.a.token, imEingang);
    expect(nachher.status).toBe('im_eingang');
    expect(nachher.objekt_id).toBeNull();
    // Die Liste traegt das Feld, und auf dem XML-Weg steht es auf null.
    expect(nachher.verankerung).toBeNull();
  });

  it('ordnet ihn einem Haus zu und verschiebt die Datei mit', async () => {
    const antwort = await ZUORDNEN(
      mitRumpf({ objekt_id: objektIdA }, konten.a.token),
      { params: Promise.resolve({ id: imEingang }) },
    );
    expect(antwort.status).toBe(200);

    const zeile = await dienst!.from('beleg')
      .select('objekt_id, datei_pfad').eq('id', imEingang).single();
    expect(zeile.data!.objekt_id).toBe(objektIdA);
    // Der Pfad zieht mit. Bliebe er stehen, sagte er das eine und die Spalte
    // das andere, und beim naechsten Lesen wuesste niemand, welchem zu glauben.
    expect(zeile.data!.datei_pfad).toBe(`${konten.a.id}/${objektIdA}/${imEingang}.pdf`);
  });

  it('weist die Zuordnung an ein fremdes Haus ab', async () => {
    const zweiter = await POST(anfrage(zugferd(), null, konten.a.token));
    const d = await zweiter.json();
    angelegteBelege.push(d.beleg_id);

    const antwort = await ZUORDNEN(
      mitRumpf({ objekt_id: objektIdB }, konten.a.token),
      { params: Promise.resolve({ id: d.beleg_id }) },
    );
    // Ein fremdes Objekt liefert null Zeilen und ist von einem nicht
    // vorhandenen nicht zu unterscheiden. Genau so soll es sein.
    expect(antwort.status).toBe(404);
  });

  it('entfernt einen Beleg samt Datei, solange er nicht bestaetigt ist', async () => {
    const angelegt = await POST(anfrage(zugferd(), null, konten.a.token));
    const d = await angelegt.json();

    const zeile = await dienst!.from('beleg')
      .select('datei_pfad').eq('id', d.beleg_id).single();
    const pfad = zeile.data!.datei_pfad as string;

    const antwort = await BELEG_ENTFERNEN(
      ohneRumpf(konten.a.token),
      { params: Promise.resolve({ id: d.beleg_id }) },
    );
    expect(antwort.status).toBe(200);

    const nachher = await dienst!.from('beleg').select('id').eq('id', d.beleg_id).maybeSingle();
    expect(nachher.data).toBeNull();

    const datei = await dienst!.storage.from('belege').list(`${konten.a.id}/eingang`);
    const namen = (datei.data ?? []).map((f) => `${konten.a.id}/eingang/${f.name}`);
    expect(namen).not.toContain(pfad);
  });

  it('sieht Bestand B den Eingang von A nicht', async () => {
    const kopf = { Authorization: `Bearer ${konten.b.token}` };
    const antwort = await GET(new Request('http://test.invalid/api/belege', { headers: kopf }));
    const d = await antwort.json();
    expect(d.belege).toEqual([]);
  });
});

// --- Die Uploadstufe ---------------------------------------------------------
//
// Was der Vermieter beim Ablegen gesagt hat, kommt an, bleibt stehen und
// entscheidet nichts. ADR 0074. Und sie beantwortet die Frage, ob ein Blatt in
// die Rechnungsliste gehoert, solange noch niemand hineingesehen hat —
// ADR 0078.

describe.runIf(laufen)('Die erklaerte Uploadstufe', () => {
  it('weist einen unbekannten Wert ab: 422', async () => {
    const antwort = await POST(
      anfrage(zugferd(), objektIdA, konten.a.token, 'rechnung.pdf', 'teilungserklaerung'),
    );
    expect(antwort.status).toBe(422);
    const d = await antwort.json();
    expect(d.code).toBe('rumpf_ungueltig');
    // Und es entsteht nichts: weder Zeile noch Datei. Die Pruefung steht vor
    // dem Bucket.
    expect(d.ok).toBe(false);
  });

  it('nimmt eine Datei ohne Stufe an — von Hand erfasst hat keine', async () => {
    const antwort = await POST(anfrage(zugferd(), objektIdA, konten.a.token));
    expect(antwort.status).toBe(201);
    const d = await antwort.json();
    angelegteBelege.push(d.beleg_id);
    expect(d.erklaerte_art).toBeNull();

    const gefunden = await ausDerListe(konten.a.token, d.beleg_id);
    // Ohne Stufe und ungelesen: der Beleg bleibt in der Rechnungsliste. Eine
    // von Hand erfasste Rechnung traegt keine Art und faellt sonst heraus.
    expect(gefunden.kostenbeleg).toBe(true);
  });

  it('haelt ein Blatt aus der Stufe Mietvertraege aus der Rechnungsliste', async () => {
    const antwort = await POST(
      anfrage(zugferd(), objektIdA, konten.a.token, 'vertrag.pdf', 'mietvertrag'),
    );
    expect(antwort.status).toBe(201);
    const d = await antwort.json();
    angelegteBelege.push(d.beleg_id);
    expect(d.erklaerte_art).toBe('mietvertrag');

    const gefunden = await ausDerListe(konten.a.token, d.beleg_id);
    // Der Fall aus Issue #32, von der anderen Seite: der Vermieter hat einen
    // Vertrag abgelegt, und er soll deswegen nicht als ungepruefte Rechnung
    // in der Liste stehen und den Pruefbedarf erhoehen.
    expect(gefunden.kostenbeleg).toBe(false);
    expect(gefunden.status).toBe('abgelegt');
  });

  it('liest ein fremdes Blatt nicht aus: 404 fuer Bestand B', async () => {
    const antwort = await auslesen(angelegteBelege[0], konten.b.token);
    expect(antwort.status).toBe(404);
  });

  it('ohne Token: 401', async () => {
    const antwort = await auslesen(angelegteBelege[0]);
    expect(antwort.status).toBe(401);
  });
});

// --- Die Station und was in ihr liegen kann ----------------------------------
//
// Zwei verschiedene Dinge, die man leicht in einen Topf wirft:
//
//   Ein **Widerspruch** ist eine Frage an den Vermieter. Die Datei kann dort
//   liegen, sie sieht nur nach etwas anderem aus. Er entscheidet. ADR 0074.
//
//   Eine **Unmoeglichkeit** ist keine Frage. Aus einer XML laesst sich kein
//   Mietvertrag lesen, weil in diesem Format keiner stehen kann — XML ist hier
//   ausschliesslich ein Rechnungsformat. ADR 0081.

describe.runIf(laufen)('Eine XML ist kein Mietvertrag', () => {
  const alsXml = () => Buffer.from(CII, 'utf8');

  it('weist sie im Schritt Mietvertraege ab: 422', async () => {
    const antwort = await POST(
      anfrage(alsXml(), objektIdA, konten.a.token, 'rechnung.xml', 'mietvertrag'),
    );
    expect(antwort.status).toBe(422);
    const d = await antwort.json();
    expect(d.ok).toBe(false);
    expect(d.code).toBe('passt_nicht_zur_stufe');
    // Der Vermieter soll wissen, wohin damit, und nicht nur, dass es hier
    // nicht geht.
    expect(d.meldung).toContain('Rechnungen');
    expect(d.feld).toBe('datei');
  });

  it('legt dabei weder Zeile noch Datei an', async () => {
    // Die Pruefung steht vor dem Bucket. Waere sie danach, laege eine Datei
    // ohne Zeile in der Ablage, von der niemand mehr wuesste.
    const client = alsBestand('a');
    const { data } = await client.from('beleg').select('id, original_dateiname');
    expect((data ?? []).map((z) => z.original_dateiname)).not.toContain('rechnung.xml');
  });

  it('nimmt dieselbe Datei im Schritt Rechnungen an', async () => {
    // Der Beweis, dass es um die Station geht und nicht um die Datei.
    const antwort = await POST(
      anfrage(alsXml(), objektIdA, konten.a.token, 'rechnung.xml', 'rechnung'),
    );
    expect(antwort.status).toBe(201);
    const d = await antwort.json();
    angelegteBelege.push(d.beleg_id);
    expect(d.erklaerte_art).toBe('rechnung');
  });

  // Issue #1174, Punkt 3; ADR 0395: XML, das keine Rechnung ist, kommt gar
  // nicht erst in die Ablage, in keinem Schritt.
  it('weist ein SVG im Schritt Rechnungen ab und legt weder Zeile noch Datei an', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="20"></svg>');
    const antwort = await POST(anfrage(svg, objektIdA, konten.a.token, 'bild-1174.svg', 'rechnung'));
    expect(antwort.status).toBe(415);
    const d = await antwort.json();
    expect(d.code).toBe('typ_nicht_erlaubt');
    expect(d.kennung).toBe('xml_keine_rechnung');
    expect(d.feld).toBe('datei');
    const client = alsBestand('a');
    const { data } = await client.from('beleg').select('id, original_dateiname');
    // Dass auch die Ablage nicht gefragt ist, haelt tests/anzeige.test.ts
    // ohne Datenbank fest: dort wirft jeder Zugriff.
    expect((data ?? []).map((z) => z.original_dateiname)).not.toContain('bild-1174.svg');
  });

  it('laesst ein ZUGFeRD im Schritt Mietvertraege durch', async () => {
    // Ein ZUGFeRD ist ein PDF und traegt sein Blatt bei sich. Es dort
    // abzulegen ist ein Widerspruch und keine Unmoeglichkeit — darueber
    // entscheidet der Vermieter und nicht diese Pruefung.
    const antwort = await POST(
      anfrage(zugferd(), objektIdA, konten.a.token, 'vertrag.pdf', 'mietvertrag'),
    );
    expect(antwort.status).toBe(201);
    const d = await antwort.json();
    angelegteBelege.push(d.beleg_id);
  });
});

describe.runIf(laufen)('Der Abschluss einer Station', () => {
  it('zaehlt nur beim ersten Mal', async () => {
    const erste = await stufeAbschicken('rechnung', konten.a.token);
    const a = await erste.json();
    const zweite = await stufeAbschicken('rechnung', konten.a.token);
    const b = await zweite.json();
    expect(zweite.status).toBe(200);
    // Sonst stuende dort nicht, wann er fertig war, sondern wann er zuletzt
    // geklickt hat.
    expect(b.abschluss.abgeschlossen_am).toBe(a.abschluss.abgeschlossen_am);
  });

  it('weist eine unbekannte Station ab: 422', async () => {
    const antwort = await stufeAbschicken('teilungserklaerung', konten.a.token);
    expect(antwort.status).toBe(422);
    const d = await antwort.json();
    expect(d.code).toBe('rumpf_ungueltig');
    expect(d.feld).toBe('stufe');
  });

  it('nennt die abgeschickten Stationen', async () => {
    const antwort = await STUFEN_LESEN(new Request(
      'http://pruefung.invalid/api/einrichtung/upload/abschluss',
      { headers: { Authorization: `Bearer ${konten.a.token}` } },
    ));
    expect(antwort.status).toBe(200);
    const d = await antwort.json();
    expect(d.abgeschlossen.map((s: { stufe: string }) => s.stufe)).toContain('rechnung');
  });

  it('sieht Bestand B die Stationen von A nicht', async () => {
    const antwort = await STUFEN_LESEN(new Request(
      'http://pruefung.invalid/api/einrichtung/upload/abschluss',
      { headers: { Authorization: `Bearer ${konten.b.token}` } },
    ));
    const d = await antwort.json();
    expect(d.abgeschlossen).toEqual([]);
  });

  it('ohne Token: 401', async () => {
    const antwort = await stufeAbschicken('rechnung');
    expect(antwort.status).toBe(401);
  });
});

// Dieselbe Datei zweimal, Issue #436 (entschieden von Lasse am 2026-09-30).
// Eigene Bytes je Fall, damit die ZUGFeRD-Dateien der Faelle oben nicht
// mitzaehlen: die sind alle gleich und tragen untereinander ebenfalls den
// Hinweis.
describe.runIf(laufen)('Dieselbe Datei zweimal', () => {
  const bytes = (fall: string) => Buffer.from(`%PDF-1.7\n% ${fall} ${kennung}\n%%EOF\n`);
  let zweitesObjekt = '';

  beforeAll(async () => {
    const o = await dienst!.from('objekt').insert({
      benutzer_id: konten.a.id, bezeichnung: 'Belegroute a, zweites', strasse: 'Teststr.',
      hausnummer: '2', plz: '12345', ort: 'Teststadt',
      heizungsart: 'zentral_gas',
    }).select('id').single();
    if (o.error) throw new Error(`Zweites Objekt: ${o.error.message}`);
    zweitesObjekt = o.data.id;
  });

  async function hochladen(b: Buffer, objektId: string | null, name: string, token = konten.a.token) {
    const antwort = await POST(anfrage(b, objektId, token, name));
    expect(antwort.status).toBe(201);
    const d = await antwort.json();
    angelegteBelege.push(d.beleg_id);
    return d as { beleg_id: string; dieselbe_datei: Record<string, unknown> | null };
  }

  describe('ohne Objekt', () => {
    let ersteId = '';
    let zweiteId = '';

    it('traegt beim ersten Hochladen keinen Hinweis und haelt den Fingerabdruck fest', async () => {
      const d = await hochladen(bytes('eingang'), objektIdA, 'erste.pdf');
      ersteId = d.beleg_id;
      expect(d.dieselbe_datei).toBeNull();

      const zeile = await alsBestand('a').from('beleg').select('datei_sha256').eq('id', ersteId).single();
      expect(zeile.data!.datei_sha256).toBe(createHash('sha256').update(bytes('eingang')).digest('hex'));
    });

    it('nennt beim zweiten Hochladen ohne Objekt das fruehere Dokument', async () => {
      // Ein Hinweis, keine Sperre: angenommen ist die Datei trotzdem (201 in hochladen).
      const d = await hochladen(bytes('eingang'), null, 'kopie.pdf');
      zweiteId = d.beleg_id;
      expect(d.dieselbe_datei).toMatchObject({
        grund: 'hochgeladen', beleg_id: ersteId, name: null, original_dateiname: 'erste.pdf',
        objekt_id: objektIdA, objekt_name: 'Teststr. 1',
      });
      expect(typeof d.dieselbe_datei!.hochgeladen_am).toBe('string');
    });

    it('zeigt den Hinweis in der Liste an beiden unbestaetigten Exemplaren, mit Namen (ADR 0365)', async () => {
      const zweite = await ausDerListe(konten.a.token, zweiteId);
      expect(zweite.dieselbe_datei).toMatchObject({ grund: 'hochgeladen', beleg_id: ersteId, erstes_exemplar: false });
      expect(typeof zweite.dieselbe_datei.name).toBe('string');
      const erste = await ausDerListe(konten.a.token, ersteId);
      expect(erste.dieselbe_datei).toMatchObject({ grund: 'hochgeladen', beleg_id: zweiteId, erstes_exemplar: true });
    });

    it('sieht in einem fremden Konto nichts davon', async () => {
      const d = await hochladen(bytes('eingang'), objektIdB, 'fremd.pdf', konten.b.token);
      expect(d.dieselbe_datei).toBeNull();
    });

    it('laesst den Hinweis fallen, wenn das fruehere entfernt ist', async () => {
      const antwort = await BELEG_ENTFERNEN(ohneRumpf(konten.a.token), { params: Promise.resolve({ id: ersteId }) });
      expect(antwort.status).toBe(200);
      const zweite = await ausDerListe(konten.a.token, zweiteId);
      expect(zweite.dieselbe_datei).toBeNull();
    });
  });

  it('nennt dieselbe Datei im selben Objekt', async () => {
    const erste = await hochladen(bytes('selbes'), objektIdA, 'selbes.pdf');
    const zweite = await hochladen(bytes('selbes'), objektIdA, 'selbes-kopie.pdf');
    expect(zweite.dieselbe_datei).toMatchObject({ grund: 'hochgeladen', beleg_id: erste.beleg_id, objekt_id: objektIdA });
    expect((await ausDerListe(konten.a.token, zweite.beleg_id)).dieselbe_datei)
      .toMatchObject({ grund: 'hochgeladen', beleg_id: erste.beleg_id });
  });

  describe('in einem anderen Objekt', () => {
    let hierId = '';
    let dortId = '';

    // ADR 0130, Viertens: je Haus einmal hochgeladen ist kein Doppel.
    it('schweigt, solange keines der beiden uebernommen ist', async () => {
      hierId = (await hochladen(bytes('zwei-haeuser'), objektIdA, 'grundsteuer.pdf')).beleg_id;
      const dort = await hochladen(bytes('zwei-haeuser'), zweitesObjekt, 'grundsteuer.pdf');
      dortId = dort.beleg_id;
      expect(dort.dieselbe_datei).toBeNull();
      expect((await ausDerListe(konten.a.token, hierId)).dieselbe_datei).toBeNull();
      expect((await ausDerListe(konten.a.token, dortId)).dieselbe_datei).toBeNull();
    });

    it('warnt am noch zu pruefenden, sobald das andere bestaetigt ist', async () => {
      const bestaetigt = await dienst!.from('beleg')
        .update({ vom_nutzer_geprueft: true, bruttobetrag_cent: 11_900 }).eq('id', hierId);
      expect(bestaetigt.error).toBeNull();

      expect((await ausDerListe(konten.a.token, dortId)).dieselbe_datei).toMatchObject({
        grund: 'uebernommen', beleg_id: hierId, objekt_id: objektIdA, objekt_name: 'Teststr. 1',
      });
      // Das bestaetigte selbst traegt nichts.
      expect((await ausDerListe(konten.a.token, hierId)).dieselbe_datei).toBeNull();
    });
  });
});

// --- Der Waechter fuer ADR 0078, seit ADR 0098 ------------------------------
//
// Die eigene Betriebskostenabrechnung wird seit dem 2026-09-14 gelesen. Ihre
// Sperre gegen die Doppelbuchung haengt seither an einer einzigen Zeile: an
// der Kategorie `sperrfach`, die `istKostenbeleg` abfragt. Faellt sie, kann aus
// dem Blatt eine Kostenzeile werden — und im gemessenen Bestand stehen darauf
// 345,20 Euro Heizungswartung und 382,03 Euro Gebaeudeversicherung, die beide
// zusaetzlich als Eingangsrechnung vorliegen.
//
// Der Test steht hier und nicht in lib/beleg/, weil die Sperre am Server sitzt:
// ADR 0078 hat sie ausdruecklich dorthin gelegt, damit keine Liste sie
// nachbauen muss.

describe('Aus einem Sperrfach wird nie ein Kostenbeleg', () => {
  it('nicht aus der eigenen Abrechnung, auch nicht mit ihrer Uploadstufe', () => {
    expect(istKostenbeleg('eigene_abrechnung', 'betriebskostenabrechnung')).toBe(false);
    expect(istKostenbeleg('eigene_abrechnung', 'rechnung')).toBe(false);
    expect(istKostenbeleg('eigene_abrechnung', null)).toBe(false);
  });

  it('aus keinem anderen Sperrfach', () => {
    for (const art of ['mietvertrag', 'mietanpassung', 'angebot', 'kontoauszug', 'wirtschaftsplan'] as const) {
      expect(istKostenbeleg(art, 'rechnung'), art).toBe(false);
    }
  });

  it('wohl aber aus dem Messdienstpaket, das Kosten traegt', () => {
    // Die Gegenprobe. Sie steht daneben, damit der Test oben nicht dadurch
    // gruen bleibt, dass istKostenbeleg immer falsch liefert. Seit ADR 0245
    // unter "Rechnungen"; im Schritt "Betriebskostenabrechnung" erst, wenn
    // der Vermieter die Art bestaetigt hat.
    expect(istKostenbeleg('messdienstabrechnung', 'rechnung')).toBe(true);
    expect(istKostenbeleg('messdienstabrechnung', 'betriebskostenabrechnung', true)).toBe(true);
    expect(istKostenbeleg('rechnung', 'rechnung')).toBe(true);
  });

  it('und eine Kostenart im Schritt Betriebskostenabrechnung ist ein Vorschlag, bis die Art bestaetigt ist (ADR 0245)', () => {
    // Der Fall vom 2026-10-01: eine eigene Abrechnung mit Anschreiben, als
    // Hausgeldabrechnung gelesen.
    for (const art of ['hausgeldabrechnung', 'rechnung', 'messdienstabrechnung'] as const) {
      expect(istKostenbeleg(art, 'betriebskostenabrechnung'), art).toBe(false);
      expect(artUngeklaert(art, 'betriebskostenabrechnung'), art).toBe(true);
      expect(artUngeklaert(art, 'betriebskostenabrechnung', true), art).toBe(false);
      expect(artUngeklaert(art, 'rechnung'), art).toBe(false);
    }
    expect(artUngeklaert('eigene_abrechnung', 'betriebskostenabrechnung')).toBe(false);
    expect(artUngeklaert('informationsblatt', 'betriebskostenabrechnung')).toBe(false);
  });
});

// --- Ein Bescheid ueber 0,00 Euro, ADR 0260 -----------------------------------
//
// Lasse am 2026-10-02, Entscheidung 4: "ja", nur als Unterlage. Keine
// Kostenzeile, kein Schluessel, kein Zahlungsdatum, und er haelt keine
// Abrechnung an. Dieselbe Regel steht in der Liste (`kostenbeleg`), beim
// Bestaetigen und in der Abrechnung; deshalb wird sie hier an der einen
// Stelle geprueft, die alle drei fragen.

describe('Ein Bescheid oder eine Rechnung ueber 0,00 Euro', () => {
  /** Ein geprueffter Vorschlag, wie ihn die Lesung ablegt, nur die Felder der Regel. */
  const lesung = (teile: Record<string, unknown> = {}) => ({
    form: 'rechnung', bruttobetragCent: 0, zahlbetragCent: 0,
    positionen: [{ betragCent: 0 }], befunde: [{ gewicht: 'leicht' }], ...teile,
  });
  const ungeprueft = (vorschlag: unknown) => ({ geprueft: false, vorschlag });

  it('ist eine Unterlage, wenn die Lesung stimmig null ist', () => {
    expect(istNullbetragsunterlage('gebuehrenbescheid', 0, ungeprueft(lesung()))).toBe(true);
    expect(istNullbetragsunterlage('rechnung', 0, ungeprueft(lesung({ zahlbetragCent: null, positionen: [] })))).toBe(true);
    expect(istKostenbeleg('gebuehrenbescheid', 'rechnung', false, true)).toBe(false);
  });

  /* Durchsicht, Befund E2: die aufgehende Endabrechnung. Kosten 368,36,
     Abschlaege 368,36, zu zahlen 0,00 -- und das Modell schreibt die 0,00
     ins Brutto. Das ist kein Blatt ohne Kosten. */
  it('ist keine Unterlage, wenn eine Position oder der Zahlbetrag dagegen steht', () => {
    expect(istNullbetragsunterlage('rechnung', 0, ungeprueft(lesung({ positionen: [{ betragCent: 36_836 }] })))).toBe(false);
    expect(istNullbetragsunterlage('rechnung', 0, ungeprueft(lesung({ zahlbetragCent: 36_836 })))).toBe(false);
  });

  /* Durchsicht, Befund N1: Netto, bereits Gezahltes und Steuer stehen
     ebenso dagegen. Die Faelle aus dem Bericht, je mit Brutto 0,00, einer
     Zeile 0,00, Zahlbetrag nicht gelesen und ohne schweren Befund. */
  it('ist keine Unterlage, wenn Netto, bereits Gezahltes oder eine Steuer dagegen steht', () => {
    const ohneZahlbetrag = (teile: Record<string, unknown>) => lesung({ zahlbetragCent: null, ...teile });
    expect(istNullbetragsunterlage('rechnung', 0, ungeprueft(ohneZahlbetrag({ nettobetragCent: 30_600 })))).toBe(false);
    expect(istNullbetragsunterlage('rechnung', 0, ungeprueft(ohneZahlbetrag({ bereitsGezahltCent: 36_836 })))).toBe(false);
    const mitSteuer = { steueraufteilung: [{ satz: '19', art: 'umsatzsteuer', bemessungsgrundlage: '306,00', steuerbetrag: '58,14 EUR' }] };
    expect(istNullbetragsunterlage('rechnung', 0, { geprueft: false, vorschlag: ohneZahlbetrag({}), gelesen: mitSteuer })).toBe(false);
    const steuerNull = { steueraufteilung: [{ satz: '0', art: 'steuerfrei', bemessungsgrundlage: '0,00', steuerbetrag: '0,00' }] };
    expect(istNullbetragsunterlage('rechnung', 0, { geprueft: false, vorschlag: ohneZahlbetrag({ nettobetragCent: 0 }), gelesen: steuerNull })).toBe(true);
  });

  it('ist keine Unterlage bei einem schweren Befund', () => {
    expect(istNullbetragsunterlage('rechnung', 0, ungeprueft(lesung({ befunde: [{ gewicht: 'schwer' }] })))).toBe(false);
  });

  it('ist keine Unterlage ohne Lesung, solange niemand bestaetigt hat', () => {
    expect(istNullbetragsunterlage('rechnung', 0, ungeprueft(null))).toBe(false);
  });

  it('nach dem Bestaetigen zaehlt der bestaetigte Betrag', () => {
    expect(istNullbetragsunterlage('rechnung', 0, { geprueft: true })).toBe(true);
    expect(istNullbetragsunterlage('rechnung', 1, { geprueft: true })).toBe(false);
  });

  it('ein Betrag, der nicht zu lesen war, ist nicht null', () => {
    expect(istNullbetragsunterlage('gebuehrenbescheid', null, ungeprueft(lesung({ bruttobetragCent: null })))).toBe(false);
    expect(istKostenbeleg('gebuehrenbescheid', 'rechnung')).toBe(true);
  });

  it('gilt nur fuer Rechnung und Bescheid, nicht fuer Hausgeld oder Messdienst', () => {
    // Ein Paket oder eine Jahresabrechnung ueber null waere ein Lesefehler,
    // kein Blatt ohne Kosten.
    for (const art of ['hausgeldabrechnung', 'messdienstabrechnung', 'abschlagsrechnung', 'versicherungsbeitrag'] as const) {
      expect(istNullbetragsunterlage(art, 0, { geprueft: true }), art).toBe(false);
    }
  });

  it('aendert nichts an einem Sperrfach', () => {
    expect(istKostenbeleg('eigene_abrechnung', 'rechnung', false, false)).toBe(false);
  });
});

// Der Doppelverdacht kommt mit der Liste, ADR 0314 (Issue #795), seit
// ADR 0365 an jedem unbestaetigten Exemplar. Die Regel ist rein in
// tests/kassenzeichen.test.ts geprueft; hier die Verdrahtung: kommt er an,
// einmal je Dokument, an jedem unbestaetigten, und schweigt er zwischen
// zwei Jahresbescheiden mit demselben Kassenzeichen?
describe.runIf(laufen)('Der Doppelverdacht beim Laden', () => {
  async function beleg(felder: Record<string, unknown>): Promise<string> {
    const { data, error } = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektIdA, ...felder,
    }).select('id').single();
    if (error) throw new Error(`Beleg: ${error.message}`);
    return data.id as string;
  }

  it('schweigt zwischen zwei Bescheiden verschiedener Jahre mit demselben Kassenzeichen', async () => {
    // Der Bestand von vor ADR 0314: das Kassenzeichen in der Rechnungsnummer.
    const gemeinsam = { dokumentart: 'gebuehrenbescheid', lieferant: `Stadt ${kennung}`, rechnungsnummer: `KZ-${kennung}-1` };
    const vorjahr = await beleg({
      ...gemeinsam, rechnungsdatum: '2024-01-10', bruttobetrag_cent: 23_078, erstellt_am: '2026-10-06T09:00:00Z',
    });
    const diesesJahr = await beleg({
      ...gemeinsam, rechnungsdatum: '2025-01-08', bruttobetrag_cent: 17_982, erstellt_am: '2026-10-06T10:00:00Z',
    });
    expect((await ausDerListe(konten.a.token, vorjahr)).doppelverdacht).toBeNull();
    expect((await ausDerListe(konten.a.token, diesesJahr)).doppelverdacht).toBeNull();
  });

  it('meldet bei zwei anderen Belegen einen Verdacht mit beiden, an jedem unbestaetigten (ADR 0365)', async () => {
    const gemeinsam = { dokumentart: 'rechnung', lieferant: `Doppel ${kennung} GmbH`, rechnungsnummer: `RE-${kennung}-9` };
    const erste = await beleg({ ...gemeinsam, bruttobetrag_cent: 11_900, erstellt_am: '2026-10-07T08:00:00Z' });
    const zweite = await beleg({ ...gemeinsam, bruttobetrag_cent: 4_200, erstellt_am: '2026-10-07T08:01:00Z' });
    const dritte = await beleg({ ...gemeinsam, bruttobetrag_cent: 7_700, erstellt_am: '2026-10-07T08:02:00Z' });

    const spaeteste = await ausDerListe(konten.a.token, dritte);
    expect(spaeteste.doppelverdacht.fruehere.map((t: { belegId: string }) => t.belegId)).toEqual([erste, zweite]);
    expect(spaeteste.doppelverdacht.fruehere[0]).toMatchObject({ grund: 'rechnungsnummer', bruttobetragCent: 11_900 });
    // Seit ADR 0365 auch am frueheren, mit allen anderen in der Reihenfolge des Hochladens.
    expect((await ausDerListe(konten.a.token, zweite)).doppelverdacht.fruehere.map((t: { belegId: string }) => t.belegId))
      .toEqual([erste, dritte]);
    expect((await ausDerListe(konten.a.token, erste)).doppelverdacht.fruehere.map((t: { belegId: string }) => t.belegId))
      .toEqual([zweite, dritte]);
  });

  it('liefert das Kassenzeichen nur an einem Bescheid', async () => {
    const id = await beleg({ dokumentart: 'gebuehrenbescheid', lieferant: `Stadt ${kennung} 2`, bruttobetrag_cent: 100 });
    const lesung = await dienst!.from('beleg_extraktion').insert({
      benutzer_id: konten.a.id, beleg_id: id, herkunft: 'modell',
      vorschlag: { form: 'rechnung', kassenzeichen: '1.234.567' },
    });
    if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);
    expect((await ausDerListe(konten.a.token, id)).kassenzeichen).toBe('1.234.567');
    const bestaetigt = await dienst!.from('beleg')
      .update({ bestaetigte_art: 'rechnung', art_bestaetigt_am: new Date().toISOString() }).eq('id', id);
    expect(bestaetigt.error).toBeNull();
    expect((await ausDerListe(konten.a.token, id)).kassenzeichen).toBeNull();
  });
});

/* #1154: ohne Profil eine Absage mit Kennung, kein Serverfehler. Ein eigenes
   Konto, dem das Profil fehlt, wie nach dem Zuruecksetzen. */
describe.runIf(laufen)('Ohne Profil', () => {
  const ohne = { email: `belegroute-ohne-profil-${Date.now()}@example.invalid`, passwort: 'Ohne-Profil-1154!', id: '', token: '' };
  beforeAll(async () => {
    const { data, error } = await dienst!.auth.admin.createUser({ email: ohne.email, password: ohne.passwort, email_confirm: true });
    if (error) throw new Error(`Nutzer ohne Profil: ${error.message}`);
    ohne.id = data.user.id;
    ohne.token = (await melde(ohne.email, ohne.passwort)).token;
  });
  afterAll(async () => {
    if (ohne.id) await dienst!.auth.admin.deleteUser(ohne.id);
  });

  it('Hochladen: 422 mit „Zuerst Ihre Profildaten.“', async () => {
    const antwort = await POST(anfrage(zugferd(), null, ohne.token));
    expect(antwort.status).toBe(422);
    const d = await antwort.json();
    expect(d.kennung).toBe('profil_fehlt');
    expect(d.meldung).toBe('Zuerst Ihre Profildaten.');
  });

  it('Station abschicken: dieselbe Absage', async () => {
    const antwort = await stufeAbschicken('rechnung', ohne.token);
    expect(antwort.status).toBe(422);
    expect((await antwort.json()).kennung).toBe('profil_fehlt');
  });
});
