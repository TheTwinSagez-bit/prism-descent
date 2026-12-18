// Supabase wiring for the leaderboard Edge Functions (phase 4): the service-role client, the store the shared handlers
// use (see server/handler.js), CORS and JSON responses. SUPABASE_URL and the server keys (SUPABASE_SECRET_KEYS, legacy
// SUPABASE_SERVICE_ROLE_KEY) are provided by the platform to every Edge Function; nothing here needs a secret of its own.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandlers } from './handler.mjs';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, prefer, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};

export function makeStore(url: string, serviceKey: string) {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  // an auth-service or database failure is an outage, not a run the server could not check: answered 503 with
  // retry: true, which the client does not count toward giving a run up (pass CD b-L2)
  // Only an unreachable or overloaded service is temporary: no SQLSTATE (the request failed), connection (08), resources
  // (53), operator intervention or timeout (57), transaction conflicts (40), and PostgREST's own "cannot reach the database"
  // errors PGRST000–003 (pass CF b-F2). A constraint or other permanent database
  // error answers 500, so a run is not retried for the rest of the day (pass CE b-L2).
  const down = (msg: string, code?: string) => Object.assign(new Error(msg), { transient: !code || /^(08|40|53|57|PGRST00[0-3])/.test(code) });
  return {
    async user(token: string) {
      const { data, error } = await db.auth.getUser(token);
      // only a refused token means "not signed in"; an auth-service failure answers 500, so the client keeps the session
      // and retries later instead of signing the player out (pass CC b-4)
      if (error) { const st = Number((error as { status?: number }).status) || 0; if (st === 400 || st === 401 || st === 403) return null; throw down(error.message); }
      return data?.user ? { id: data.user.id } : null;
    },
    async allowSubmit(uid: string, limit: number) {
      const { data, error } = await db.rpc('allow_submit', { p_user: uid, p_limit: limit });
      if (error) throw down(error.message, error.code);
      return data === true;
    },
    async record(r: Record<string, unknown>) {
      const { data, error } = await db.rpc('record_daily_score', {
        p_user: r.user_id, p_day: r.day_key, p_score: r.score, p_dist: r.dist, p_time: r.time_s,
        p_gen: r.gen, p_version: r.version, p_hash: r.inputs_hash, p_flagged: r.flagged,
      });
      if (error) throw down(error.message, error.code);
      const row = Array.isArray(data) ? data[0] : data;
      return { best: row.best, rank: Number(row.rank) };
    },
    async deleteUser(uid: string) {
      const { error } = await db.auth.admin.deleteUser(uid);
      if (error) throw new Error(error.message);
    },
  };
}

async function sha256(text: string) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

// the server key: the project's secret key (sb_secret_…, in SUPABASE_SECRET_KEYS) when the platform provides one, else
// the legacy service-role key, which Supabase retires at the end of 2026. Both come from the platform, never the repo.
export function serverKey(env: { get(k: string): string | undefined }): string {
  try {
    const keys = JSON.parse(env.get('SUPABASE_SECRET_KEYS') || '{}');
    const k = keys && (keys.default || Object.values(keys).find((v) => typeof v === 'string'));
    if (typeof k === 'string' && k) return k;
  } catch (_e) { /* fall back */ }
  return env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}

// verify: the game's verifier (from game.mjs) for submit-daily; delete-account checks no runs and leaves it out
// deno-lint-ignore no-explicit-any
export function handlers(verify: (sub: any, now: number) => any = () => ({ ok: false, reason: 'unavailable' })) {
  const store = makeStore(Deno.env.get('SUPABASE_URL')!, serverKey(Deno.env));
  return createHandlers({ verify, store, hash: sha256 });
}

// reads the body as text, stopping as soon as it passes the cap: a chunked body without content-length is not read in
// full first (pass BV10). Returns null when it is too large.
async function readCapped(req: Request, cap: number): Promise<string | null> {
  if (!req.body) return '';
  const reader = req.body.getReader(), parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > cap) { try { await reader.cancel(); } catch (_e) { /* ignore */ } return null; }
    parts.push(value);
  }
  const all = new Uint8Array(n); let o = 0;
  for (const p of parts) { all.set(p, o); o += p.byteLength; }
  return new TextDecoder().decode(all);
}

// the role claim of the caller's JWT, read without checking the signature: the gateway has already verified it
// (verify_jwt), and the handler still checks the user with the auth server. Only a cheap filter: the public anon key
// (role 'anon') is turned away before a large body is read (pass CB b-L5)
function roleOf(req: Request): string {
  const m = /^Bearer\s+[^.\s]+\.([^.\s]+)\./.exec(req.headers.get('authorization') || '');
  if (!m) return '';
  try {
    const b = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(b + '='.repeat((4 - (b.length % 4)) % 4)));
    return typeof claims?.role === 'string' ? claims.role : '';
  } catch (_e) { return ''; }
}

export function serve(run: (req: Request, body: string) => Promise<{ status: number; body: unknown }>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
    if (req.method !== 'POST') return json(405, { error: 'POST only', message: 'POST only' });
    if (roleOf(req) !== 'authenticated') return json(401, { error: 'not signed in', message: 'sign in first' });
    try {
      const len = Number(req.headers.get('content-length') || 0);
      if (len > 600000) return json(413, { error: 'body too large', message: 'body too large' });
      const body = await readCapped(req, 600000);
      if (body === null) return json(413, { error: 'body too large', message: 'body too large' });
      const r = await run(req, body);
      return json(r.status, r.body);
    } catch (e) {
      console.error(e);
      if (e && (e as { transient?: boolean }).transient) return json(503, { error: 'service unavailable', message: 'try again later', retry: true });
      return json(500, { error: 'server error', message: 'server error' });
    }
  });
}
