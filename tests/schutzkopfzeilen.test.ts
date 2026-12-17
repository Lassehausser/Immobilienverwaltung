// Schutz-Kopfzeilen auf jeder Antwort. ADR 0396, Issue #699 Punkt 3.
//
// Ohne Server: gelesen wird, was next.config.ts fuer jede Seite einstellt.
// Ob der Browser mit der Inhaltsrichtlinie etwas anhaelt, sieht nur der
// Browser; durchgegangen am 2026-10-22 (next.config.ts, Kopf).

import { afterEach, describe, expect, it, vi } from 'vitest';

/** Die Einstellung, wie Next sie in einer Phase und unter einem Befehl bekommt. */
async function einstellungIn(phase: string, befehl = 'start') {
  vi.resetModules();
  const vorher = process.argv;
  process.argv = ['node', 'next', befehl];
  try {
    const { default: einstellung } = await import('../next.config.ts');
    return einstellung(phase);
  } finally {
    process.argv = vorher;
  }
}

async function kopfzeilen(umgebung: 'development' | 'production'): Promise<Map<string, string>> {
  vi.stubEnv('NODE_ENV', umgebung);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://projekt.example.test');
  const regeln = await (await einstellungIn('phase-production-server')).headers!();
  expect(regeln).toHaveLength(1);
  expect(regeln[0].source).toBe('/:path*');
  return new Map(regeln[0].headers.map((h) => [h.key, h.value]));
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Jede Seite schickt', () => {
  it('nosniff, kein Einbetten und einen knappen Verweis', async () => {
    const k = await kopfzeilen('development');
    expect(k.get('X-Content-Type-Options')).toBe('nosniff');
    expect(k.get('X-Frame-Options')).toBe('DENY');
    expect(k.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });

  it('die Inhaltsrichtlinie durchgesetzt, mit der Ablage von Supabase', async () => {
    const k = await kopfzeilen('development');
    // Seit dem 2026-10-22 durchgesetzt und nicht mehr nur beobachtet.
    expect(k.has('Content-Security-Policy-Report-Only')).toBe(false);
    const richtlinie = k.get('Content-Security-Policy') ?? '';
    expect(richtlinie).toContain("default-src 'self'");
    expect(richtlinie).toContain("img-src 'self' data: blob: https://projekt.example.test");
    expect(richtlinie).toContain("frame-src 'self' blob: https://projekt.example.test");
    expect(richtlinie).toContain("object-src 'none'");
    expect(richtlinie).toContain("frame-ancestors 'none'");
    // Unter next dev braucht das Neuladen eval und den Websocket.
    expect(richtlinie).toContain("'unsafe-eval'");
    expect(richtlinie).toContain('ws:');
  });

  it('HSTS nur in Produktion, und dort ohne eval', async () => {
    expect((await kopfzeilen('development')).has('Strict-Transport-Security')).toBe(false);
    const k = await kopfzeilen('production');
    expect(k.get('Strict-Transport-Security')).toBe('max-age=86400');
    expect(k.get('Content-Security-Policy')).not.toContain("'unsafe-eval'");
    expect(k.get('Content-Security-Policy')).not.toContain('ws:');
  });

  it('ein Produktionsbuild mit dem Server bricht ohne Adresse von Supabase ab', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_API_MODUS', 'http');
    await expect(einstellungIn('phase-production-build', 'build')).rejects.toThrow('NEXT_PUBLIC_SUPABASE_URL');
  });

  it('ausserhalb des Bauens bricht nichts ab, etwa bei next typegen in der CI', async () => {
    // Lasse an #1332: typegen laedt die Einstellung ohne Adresse.
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_API_MODUS', 'http');
    for (const phase of ['phase-info', 'phase-production-server', 'phase-development-server']) {
      await expect(einstellungIn(phase)).resolves.toBeDefined();
    }
    // typegen ruft mit derselben Phase wie der Bau, aber einem anderen Befehl.
    await expect(einstellungIn('phase-production-build', 'typegen')).resolves.toBeDefined();
  });

  it('der Nachbau braucht die Adresse auch beim Bauen nicht', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_API_MODUS', 'mock');
    await expect(einstellungIn('phase-production-build', 'build')).resolves.toBeDefined();
  });
});
