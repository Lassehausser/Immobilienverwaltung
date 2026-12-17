#!/usr/bin/env node
/* Das Schema, wie es in der Datenbank steht — gezeigt oder geprueft.
 *
 * Zwei Fragen, eine Quelle. Bis zum 2026-09-23 gab es fuer beide keine:
 * docs/schema-README.md beschrieb den Stand von Migration 0010 und nannte 20
 * der 37 Tabellen, und wer wissen wollte, wie eine Tabelle heute aussieht,
 * musste 56 Migrationen im Kopf nacheinander einspielen. Ob die
 * Zugriffsregeln einer Form folgen, pruefte niemand; `pruefe-rls.mjs` liest
 * nur die Migrationen und sieht, dass es eine Regel gibt, nicht was sie sagt.
 *
 * Hier wird die Datenbank selbst gefragt, ueber `supabase db query`. Das
 * braucht kein Docker und keinen Schluessel im Repository: `--linked` geht
 * ueber die Verwaltungsschnittstelle an die Uebungsdatenbank, `--local` an die
 * wegwerfbare Datenbank der CI. → ADR 0193, ADR 0195
 *
 *   node scripts/schema.mjs [tabelle ...] [--linked]
 *       Die Uebersicht als Markdown: je Tabelle Spalten, Verweise mit ihrem
 *       Verhalten beim Loeschen, Zugriffsregeln, Indizes, Ausloeser und die
 *       Entscheidungen, die die Tabelle beim Namen nennen. Ohne Tabelle alle.
 *
 *   node scripts/schema.mjs --pruefe [--linked]
 *       Die Regeln aus ADR 0192 und die Pruefung von Supabase selbst
 *       (`supabase db advisors`). Bricht ab, wenn eine verletzt ist.
 *
 *   --katalog <datei>    liest einen gespeicherten Katalog statt der Datenbank
 *                        (fuer tests/schema.test.ts)
 *   --speichere <datei>  schreibt den gelesenen Katalog dorthin
 *
 * Ohne `--linked` gilt `--local`. Die Uebungsdatenbank traegt die Migrationen
 * von `main`, sobald sie eingespielt sind, und nicht die eines Zweiges: wer
 * dort nachsieht, sieht, was gilt, nicht was er gerade baut.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ARGS = process.argv.slice(2);
const MODUS = ARGS.includes('--linked') ? '--linked' : '--local';
const PRUEFEN = ARGS.includes('--pruefe');

function wert(name) {
  const i = ARGS.indexOf(name);
  return i === -1 ? null : ARGS[i + 1] ?? null;
}
const KATALOG_DATEI = wert('--katalog');
const SPEICHERN = wert('--speichere');
const TABELLEN = ARGS.filter((a, i) => !a.startsWith('--')
  && ARGS[i - 1] !== '--katalog' && ARGS[i - 1] !== '--speichere');

// --- Ausnahmen -----------------------------------------------------------------
//
// Je Eintrag ein Grund. Eine Ausnahmeliste ohne Gruende waechst, bis die
// Pruefung nichts mehr sagt — dieselbe Regel wie in pruefe-woerter.mjs.

/** Tabellen, die ohne Zugriffsregel dastehen duerfen. */
const OHNE_REGEL = {
  zaehler: 'Seit Migration 0001 ohne Zugriffsweg. Row Level Security ohne Regel '
    + 'sperrt alles, der sichere Ausgangszustand aus ADR 0007.',
  zaehlerstand: 'Wie zaehler.',
};

/** Funktionen, die nicht in einer Migration stehen und trotzdem da sein duerfen. */
const FREMDE_FUNKTIONEN = {
  'public.rls_auto_enable': 'Legt Supabase an, wenn im Dashboard das automatische '
    + 'Einschalten von Row Level Security gewaehlt ist. Steht in keiner Migration '
    + 'und nur in der gehosteten Datenbank; das Aufrufrecht entzieht Migration 0059.',
};

/**
 * Die Aufzaehlungstypen, die es am 2026-09-23 gab. Sie bleiben; ein neuer
 * kommt nicht dazu. Eine feste Werteliste wird seither eine Pruefbedingung
 * oder eine Katalogtabelle (ADR 0196): ein Aufzaehlungstyp laesst sich nur per
 * Migration erweitern, ein Wert daraus nie sicher entfernen, und ein
 * unbekannter Wert bricht beim Schreiben ab (Issue #96).
 */
const BESTEHENDE_AUFZAEHLUNGEN = new Set([
  'ablesungsart', 'abrechnungsprinzip', 'abrechnungsstatus', 'erfassungsquelle',
  'gesellschaftsform', 'heizungsart', 'mieter_rolle', 'nutzungsart', 'rechtsform',
  'umlagefaehigkeit', 'umlageschluessel', 'umsatzherkunft', 'zaehlerart',
  'zahlungsart', 'zahlungsherkunft',
]);

/** Befunde der Supabase-Pruefung, die bewusst stehen bleiben. */
const ADVISOR_AUSNAHMEN = [
  {
    name: 'extension_in_public',
    text: 'btree_gist',
    grund: 'Seit Migration 0001 in public. Eigentuemer ist supabase_admin, und das '
      + 'Verschieben verlangt Rechte, die eine Migration nicht hat. Die Erweiterung '
      + 'traegt die Ueberschneidungsbedingungen der Zeitreihen.',
  },
  {
    name: 'auth_leaked_password_protection',
    text: '',
    nurLokal: true,
    grund: 'Eine Einstellung der gehosteten Anmeldung, geschaltet im Dashboard. Die '
      + 'wegwerfbare Datenbank der CI hat sie nicht; gegen die Uebungsdatenbank '
      + '(--linked) bleibt der Befund stehen, bis sie eingeschaltet ist.',
  },
];

// --- Die Datenbank fragen --------------------------------------------------------

const KATALOG_SQL = `
select json_build_object(
  'tabellen', (select coalesce(json_agg(t order by t.name), '[]') from (
    select c.relname as name, c.relrowsecurity as rls,
      obj_description(c.oid, 'pg_class') as bedeutung,
      case when exists (select 1 from pg_roles where rolname = 'anon')
        then has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
        else false end as anon_rechte,
      case when exists (select 1 from pg_roles where rolname = 'authenticated')
        then has_table_privilege('authenticated', c.oid, 'TRUNCATE, REFERENCES, TRIGGER')
        else false end as authenticated_zu_viel
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')) t),
  'spalten', (select coalesce(json_agg(s order by s.tabelle, s.nr), '[]') from (
    select c.relname as tabelle, a.attnum as nr, a.attname as name,
      format_type(a.atttypid, a.atttypmod) as typ, not a.attnotnull as leer,
      pg_get_expr(d.adbin, d.adrelid) as vorgabe, a.attgenerated <> '' as erzeugt,
      col_description(c.oid, a.attnum) as bedeutung
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where n.nspname = 'public' and c.relkind in ('r', 'p')
      and a.attnum > 0 and not a.attisdropped) s),
  'regeln', (select coalesce(json_agg(r order by r.tabelle, r.name), '[]') from (
    select tablename as tabelle, policyname as name, cmd as vorgang,
      roles::text[] as rollen, qual as lesen, with_check as schreiben
    from pg_policies where schemaname = 'public') r),
  'verweise', (select coalesce(json_agg(v order by v.tabelle, v.name), '[]') from (
    select c.conname as name, cl.relname as tabelle,
      array(select a.attname from unnest(c.conkey) with ordinality k(nr, i)
            join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.nr
            order by k.i)::text[] as spalten,
      fns.nspname as zielschema, fcl.relname as ziel,
      c.confdeltype as beim_loeschen, c.condeferrable as aufschiebbar,
      exists (select 1 from pg_attribute a where a.attrelid = c.confrelid
              and a.attname = 'benutzer_id' and not a.attisdropped) as ziel_hat_eigentuemer,
      exists (select 1 from pg_index i where i.indrelid = c.conrelid
              and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] @> c.conkey
              and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] <@ c.conkey) as mit_index
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid join pg_namespace ns on ns.oid = cl.relnamespace
    join pg_class fcl on fcl.oid = c.confrelid join pg_namespace fns on fns.oid = fcl.relnamespace
    where c.contype = 'f' and ns.nspname = 'public') v),
  'bedingungen', (select coalesce(json_agg(b order by b.tabelle, b.name), '[]') from (
    select cl.relname as tabelle, c.conname as name, c.contype as art,
      pg_get_constraintdef(c.oid) as text
    from pg_constraint c join pg_class cl on cl.oid = c.conrelid
    join pg_namespace ns on ns.oid = cl.relnamespace
    where ns.nspname = 'public' and c.contype in ('p', 'u', 'c', 'x')) b),
  'indizes', (select coalesce(json_agg(x order by x.tabelle, x.name), '[]') from (
    select tablename as tabelle, indexname as name, indexdef as text
    from pg_indexes where schemaname = 'public') x),
  'ausloeser', (select coalesce(json_agg(g order by g.tabelle, g.name), '[]') from (
    select c.relname as tabelle, t.tgname as name, pg_get_triggerdef(t.oid) as text
    from pg_trigger t join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and not t.tgisinternal) g),
  'aufzaehlungen', (select coalesce(json_agg(e.typname order by e.typname), '[]') from (
    select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typtype = 'e') e),
  'funktionen', (select coalesce(json_agg(f order by f.schema, f.name), '[]') from (
    select n.nspname as schema, p.proname as name, p.prosecdef as definer,
      coalesce(array_to_string(p.proconfig, ','), '') as einstellungen
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'intern') and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')) f)
) as katalog`;

/** `supabase` aus der CI, sonst das aus dem Projekt. */
function cli(argumente) {
  const direkt = spawnSync('supabase', ['--version'], { encoding: 'utf8' });
  const [befehl, vorne] = direkt.status === 0 ? ['supabase', []] : ['npx', ['--no-install', 'supabase']];
  const lauf = spawnSync(befehl, [...vorne, ...argumente], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (lauf.status !== 0) {
    console.error(`supabase ${argumente.slice(0, 2).join(' ')} ist gescheitert:\n${lauf.stderr || lauf.stdout}`);
    process.exit(2);
  }
  return lauf.stdout;
}

/** Die Zeilen einer Antwort, egal ob als Liste oder unter `rows`. */
function zeilen(roh) {
  const d = JSON.parse(roh);
  return Array.isArray(d) ? d : (d.rows ?? d.results ?? []);
}

function liesKatalog() {
  if (KATALOG_DATEI) return JSON.parse(readFileSync(KATALOG_DATEI, 'utf8'));
  // --read-only nur gegen das verknuepfte Projekt: dort verlangt die CLI ab 3.x
  // im Agentenmodus sonst eine Bestaetigung. Die CI faehrt --local mit 2.117.0,
  // und die kennt den Schalter nicht.
  const nurLesen = MODUS === '--linked' ? ['--read-only'] : [];
  const [zeile] = zeilen(cli(['db', 'query', MODUS, ...nurLesen, '--output-format', 'json', KATALOG_SQL]));
  const katalog = typeof zeile.katalog === 'string' ? JSON.parse(zeile.katalog) : zeile.katalog;
  if (PRUEFEN) {
    katalog.advisor = zeilen(cli([
      'db', 'advisors', MODUS, '--type', 'all', '--level', 'warn', '--output-format', 'json',
    ]));
  }
  return katalog;
}

// --- Die Regeln ------------------------------------------------------------------

/** Nennt ein Ausdruck die Spalte? Unqualifiziert oder als `tabelle.spalte`. */
function nennt(ausdruck, tabelle, spalte) {
  if (!ausdruck) return false;
  return new RegExp(`(^|[^.\\w])${spalte}\\b`).test(ausdruck)
    || new RegExp(`\\b${tabelle}\\.${spalte}\\b`).test(ausdruck);
}

/**
 * Was am Katalog gegen ADR 0192 verstoesst. Eine Liste von Saetzen, leer wenn
 * nichts. Ohne Datenbank pruefbar ueber `--katalog` (tests/schema.test.ts).
 */
function befunde(katalog) {
  const raus = [];
  const regelnJe = new Map();
  for (const r of katalog.regeln) {
    if (!regelnJe.has(r.tabelle)) regelnJe.set(r.tabelle, []);
    regelnJe.get(r.tabelle).push(r);
  }

  // ADR 0265: auf jeder Tabelle ausser dem Verlauf selbst der Ausloeser, der
  // den Stand vor einer Aenderung festhaelt. Eine Tabelle ohne ihn verliert
  // still, was ueberschrieben wird -- genau die Luecke, die er schliesst.
  const mitVerlauf = new Set((katalog.ausloeser ?? [])
    .filter((a) => a.name === 'verlauf_haelt_fest').map((a) => a.tabelle));

  for (const t of katalog.tabellen) {
    if (!t.rls) raus.push(`${t.name}: Row Level Security ist aus.`);
    // Entscheidung 8 vom 2026-10-18, Migration 0136: wer nicht angemeldet ist,
    // hat auf keiner Tabelle ein Recht, auch nicht auf einer kuenftigen.
    if (t.anon_rechte) raus.push(`${t.name}: anon hat Rechte auf der Tabelle (Migration 0136 entzieht sie).`);
    // Migration 0142: TRUNCATE umgeht Row Level Security, und Ausloeser oder
    // Verweise legt nur die Migration an.
    if (t.authenticated_zu_viel) {
      raus.push(`${t.name}: authenticated hat TRUNCATE, TRIGGER oder REFERENCES (Migration 0142 entzieht sie).`);
    }
    if (t.name !== 'verlauf' && !mitVerlauf.has(t.name)) {
      raus.push(`${t.name}: ohne den Ausloeser verlauf_haelt_fest. Was hier ueberschrieben oder `
        + 'geloescht wird, haelt dann niemand fest (ADR 0265).');
    }
    if (!regelnJe.has(t.name) && !(t.name in OHNE_REGEL)) {
      raus.push(`${t.name}: keine Zugriffsregel. Ohne Regel liefert jede Abfrage null Zeilen.`);
    }
  }

  for (const r of katalog.regeln) {
    const wo = `${r.tabelle}.${r.name}`;
    const rollen = [...(r.rollen ?? [])].sort().join(',');
    if (rollen !== 'authenticated') {
      raus.push(`${wo}: gilt fuer ${rollen || 'public'} statt nur fuer authenticated.`);
    }
    const beide = `${r.lesen ?? ''} ${r.schreiben ?? ''}`;
    if (/auth\.(uid|jwt)\(\)/.test(beide)) {
      raus.push(`${wo}: fragt auth.uid() direkt statt ueber (select intern.mandant()).`);
    }
    const offen = (beide.match(/intern\.mandant\(\)/g) ?? []).length;
    const eingepackt = (beide.match(/SELECT intern\.mandant\(\)/gi) ?? []).length;
    if (offen > eingepackt) {
      raus.push(`${wo}: intern.mandant() ohne (select ...) wird je Zeile ausgewertet.`);
    }
  }

  for (const v of katalog.verweise) {
    const wo = `${v.tabelle}(${v.spalten.join(', ')}) -> ${v.ziel}`;
    if (!v.mit_index) raus.push(`${wo}: kein Index vorn auf den Spalten des Verweises.`);

    // ADR 0035: wer schreibt, zeigt nur auf eigenen Bestand. Gilt fuer jedes
    // Ziel, das einen Eigentuemer hat; `profil` hat keinen, es ist er.
    if (v.zielschema !== 'public' || !v.ziel_hat_eigentuemer) continue;
    const schreibend = (regelnJe.get(v.tabelle) ?? [])
      .filter((r) => ['ALL', 'INSERT', 'UPDATE'].includes(r.vorgang));
    for (const r of schreibend) {
      const pruefung = r.schreiben ?? r.lesen;
      const fehlt = v.spalten.filter((s) => !nennt(pruefung, v.tabelle, s));
      if (fehlt.length) {
        raus.push(`${wo}: ${r.name} prueft beim Schreiben nicht, wem ${fehlt.join(', ')} gehoert (ADR 0035).`);
      }
    }
  }

  for (const f of katalog.funktionen) {
    const wo = `${f.schema}.${f.name}`;
    if (wo in FREMDE_FUNKTIONEN) continue;
    if (f.definer && f.schema !== 'intern') {
      raus.push(`${wo}: security definer ausserhalb von intern ist ueber /rest/v1/rpc aufrufbar.`);
    }
    if (!/(^|,)search_path=/.test(f.einstellungen)) {
      raus.push(`${wo}: ohne festen Suchpfad.`);
    } else if (f.definer && !/(^|,)search_path=""(,|$)/.test(f.einstellungen)) {
      // Issue #1176, Punkt 3; Migration 0136: eine Funktion mit den Rechten
      // ihres Eigentuemers sucht nirgends nach, sie nennt jedes Objekt mit
      // Schema. Sonst entscheidet, wer im Suchpfad ein gleichnamiges Objekt
      // anlegen kann, was sie liest.
      raus.push(`${wo}: security definer mit Suchpfad ${f.einstellungen}, statt leer.`);
    }
  }

  for (const name of katalog.aufzaehlungen ?? []) {
    if (!BESTEHENDE_AUFZAEHLUNGEN.has(name)) {
      raus.push(`${name}: ein neuer Aufzaehlungstyp. Eine feste Werteliste wird eine Pruefbedingung `
        + 'oder eine Katalogtabelle (ADR 0196).');
    }
  }

  for (const a of katalog.advisor ?? []) {
    const text = `${a.detail ?? a.description ?? ''}`;
    if (ADVISOR_AUSNAHMEN.some((x) => x.name === a.name && text.includes(x.text)
      && (!x.nurLokal || MODUS === '--local'))) continue;
    // Der erste Satz sagt, was los ist; der Rest ist Anleitung und steht
    // unter dem Verweis, den Supabase mitschickt.
    const satz = text.replace(/\\`/g, '`').split(/\.\s/)[0].replace(/\.$/, '');
    raus.push(`Supabase (${a.name}, ${a.level}): ${satz}.`);
  }

  return raus;
}

// --- Die Uebersicht ---------------------------------------------------------------

/** Was passiert, wenn die Zeile geloescht wird, auf die verwiesen wird. */
const BEIM_LOESCHEN = {
  a: 'wird verweigert', r: 'wird sofort verweigert', c: 'geht diese Zeile mit',
  n: 'wird der Verweis leer', d: 'faellt der Verweis auf die Vorgabe',
};
const VORGANG = { ALL: 'alle', SELECT: 'lesen', INSERT: 'anlegen', UPDATE: 'aendern', DELETE: 'loeschen' };

/** Welche Entscheidungen eine Tabelle beim Namen nennen, in Backticks. */
function entscheidungenJe() {
  const je = new Map();
  const wurzel = 'docs/entscheidungen';
  for (const ordner of readdirSync(wurzel, { withFileTypes: true })) {
    if (!ordner.isDirectory()) continue;
    for (const datei of readdirSync(join(wurzel, ordner.name))) {
      const nr = /^(\d{4})-/.exec(datei)?.[1];
      if (!nr) continue;
      const text = readFileSync(join(wurzel, ordner.name, datei), 'utf8');
      for (const m of text.matchAll(/`([a-z_]+)(?:\.[a-z_]+)?`/g)) {
        if (!je.has(m[1])) je.set(m[1], new Set());
        je.get(m[1]).add(nr);
      }
    }
  }
  return je;
}

function zelle(text) {
  return String(text ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}

function uebersicht(katalog, auswahl = [], adrs = new Map()) {
  const zeilen = [];
  const tabellen = katalog.tabellen.filter((t) => auswahl.length === 0 || auswahl.includes(t.name));
  if (auswahl.length === 0) {
    zeilen.push('# Schema', '', `${tabellen.length} Tabellen in \`public\`, gelesen aus der Datenbank `
      + 'mit `node scripts/schema.mjs`. Nicht von Hand bearbeiten, neu erzeugen. ADR 0195.', '');
  }
  for (const t of tabellen) {
    zeilen.push(`## ${t.name}`, '');
    if (t.bedeutung) zeilen.push(zelle(t.bedeutung), '');
    if (!t.rls) zeilen.push('**Row Level Security ist aus.**', '');

    zeilen.push('| Spalte | Typ | leer | Vorgabe | Bedeutung |', '|---|---|---|---|---|');
    for (const s of katalog.spalten.filter((x) => x.tabelle === t.name)) {
      zeilen.push(`| ${s.name} | ${zelle(s.typ)}${s.erzeugt ? ' (erzeugt)' : ''} | ${s.leer ? 'ja' : ''} `
        + `| ${zelle(s.vorgabe)} | ${zelle(s.bedeutung)} |`);
    }
    zeilen.push('');

    const aus = katalog.verweise.filter((v) => v.tabelle === t.name);
    if (aus.length) {
      zeilen.push('**Verweist auf**', '');
      for (const v of aus) {
        zeilen.push(`- ${v.spalten.join(', ')} -> ${v.zielschema === 'public' ? '' : `${v.zielschema}.`}${v.ziel}`
          + `; faellt die Zeile dort, ${BEIM_LOESCHEN[v.beim_loeschen] ?? v.beim_loeschen}`
          + `${v.aufschiebbar ? ' (geprueft am Ende der Transaktion)' : ''}${v.mit_index ? '' : '; **ohne Index**'}`);
      }
      zeilen.push('');
    }
    const ein = katalog.verweise.filter((v) => v.ziel === t.name && v.zielschema === 'public');
    if (ein.length) {
      zeilen.push('**Wird verwiesen von**', '');
      for (const v of ein) {
        zeilen.push(`- ${v.tabelle}.${v.spalten.join(', ')}; faellt eine Zeile hier, `
          + `${(BEIM_LOESCHEN[v.beim_loeschen] ?? v.beim_loeschen).replace('diese Zeile', 'die dortige')}`);
      }
      zeilen.push('');
    }

    const bed = katalog.bedingungen.filter((b) => b.tabelle === t.name);
    if (bed.length) {
      zeilen.push('**Bedingungen**', '');
      for (const b of bed) zeilen.push(`- ${b.name}: \`${zelle(b.text)}\``);
      zeilen.push('');
    }

    const regeln = katalog.regeln.filter((r) => r.tabelle === t.name);
    zeilen.push('**Zugriffsregeln**', '');
    if (regeln.length === 0) zeilen.push('- keine: jede Abfrage liefert null Zeilen');
    for (const r of regeln) {
      zeilen.push(`- ${r.name} (${VORGANG[r.vorgang] ?? r.vorgang}, fuer ${(r.rollen ?? []).join(', ')})`);
      if (r.lesen) zeilen.push(`  - sieht: \`${zelle(r.lesen)}\``);
      if (r.schreiben) zeilen.push(`  - schreibt: \`${zelle(r.schreiben)}\``);
    }
    zeilen.push('');

    const idx = katalog.indizes.filter((x) => x.tabelle === t.name);
    if (idx.length) {
      zeilen.push('**Indizes**', '');
      for (const x of idx) zeilen.push(`- ${x.name}: \`${zelle(x.text.replace(/^CREATE (UNIQUE )?INDEX \S+ ON \S+ USING /, '$1'))}\``);
      zeilen.push('');
    }

    const aul = katalog.ausloeser.filter((g) => g.tabelle === t.name);
    if (aul.length) {
      zeilen.push('**Ausloeser**', '');
      for (const g of aul) zeilen.push(`- ${g.name}: \`${zelle(g.text.replace(/^CREATE TRIGGER \S+ /, ''))}\``);
      zeilen.push('');
    }

    const nrn = [...(adrs.get(t.name) ?? [])].sort();
    if (nrn.length) zeilen.push(`**Entscheidungen, die sie nennen:** ${nrn.join(', ')}`, '');
  }
  return zeilen.join('\n');
}

// --- Ablauf ----------------------------------------------------------------------

const katalog = liesKatalog();
if (SPEICHERN) writeFileSync(SPEICHERN, JSON.stringify(katalog, null, 2));

if (PRUEFEN) {
  const gefunden = befunde(katalog);
  const quelle = KATALOG_DATEI ?? (MODUS === '--linked' ? 'die verlinkte Datenbank' : 'die lokale Datenbank');
  if (gefunden.length === 0) {
    console.log(`Schema: ${katalog.tabellen.length} Tabellen, ${katalog.regeln.length} Regeln, `
      + `${katalog.verweise.length} Verweise, nichts gefunden (${quelle}).`);
    process.exit(0);
  }
  console.error(`Schema: ${gefunden.length} Befunde (${quelle}).\n`);
  for (const b of gefunden) console.error(`  ${b}`);
  console.error('\nDie Regeln stehen in ADR 0192. Eine Ausnahme bekommt einen Eintrag mit Grund in scripts/schema.mjs.');
  process.exit(1);
}

let adrs = new Map();
try {
  adrs = entscheidungenJe();
} catch {
  // Ohne docs/entscheidungen, etwa ausserhalb des Repositorys: dann ohne.
}
process.stdout.write(`${uebersicht(katalog, TABELLEN, adrs)}\n`);
