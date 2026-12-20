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
    async recordMode(r: Record<string, unknown>) {
      const { data, error } = await db.rpc('record_mode_score', {
        p_user: r.user_id, p_board: r.board, p_gen: r.gen, p_score: r.score, p_dist: r.dist, p_time: r.time_s,
        p_seed: r.seed, p_version: r.version, p_hash: r.inputs_hash, p_flagged: r.flagged,
      });
      if (error) throw down(error.message, error.code);
      const row = Array.isArray(data) ? data[0] : data;
      return { best: row.best, rank: Number(row.rank) };
    },
    async allowSignup(hashes: string[], perIp: number, tries: number, total: number) {
      const { data, error } = await db.rpc('signup_attempt', { p_ips: hashes, p_per_ip: perIp, p_tries: tries, p_total: total });
      if (error) throw down(error.message, error.code);
      const row = Array.isArray(data) ? data[0] : data;
      return row && row.slot != null ? { slot: Number(row.slot) } : { reason: String((row && row.reason) || 'caller') };
    },
    async signupDone(slot: number) {
      const { error } = await db.rpc('signup_done', { p_slot: slot });
      if (error) throw down(error.message, error.code);
    },
    // a confirmed account (no e-mail is sent: the address is on a reserved, undeliverable domain), then its display name;
    // a name another player already shows (any case) undoes the account
    async createUser(email: string, password: string, name: string) {
      // only this admin path accepts the reserved .invalid domain: Supabase Auth's public sign-up, e-mail-link and
      // e-mail-change endpoints refuse such addresses (checked live and by tools/live-check.js each run, pass CP b-F1)
      const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) {
        const code = String((error as { code?: string }).code || ''), st = Number((error as { status?: number }).status) || 0;
        if (code === 'email_exists' || code === 'user_already_exists' || (st === 422 && /already/i.test(error.message))) return { taken: true };
        // a refusal of the request itself (a password rule set in the dashboard, weak_password, a validation error) is
        // permanent: answered 400, not an outage the player would retry forever (pass CQ b-P3-4)
        // A 401/403 is this function's own key being refused (a wrong or retired server key): an error the owner must see,
        // answered 500 and logged, not a password problem (pass CR b-P3)
        if ((st === 400 || st === 422) && (code === 'weak_password' || /password/i.test(error.message))) return { bad: true };
        // another refused request (say the address form) is this function's fault, not the player's password (pass CS b-P4-5)
        if (st === 400 || st === 422) { console.error('create-account: the auth service refused the request', st, code, error.message); throw new Error('create refused'); }
        if (st === 401 || st === 403) { console.error('create-account: the auth service refused the server key', st, error.message); throw new Error('server key refused'); }
        throw down(error.message);
      }
      const id = data.user!.id;
      const { error: e2 } = await db.rpc('name_new_account', { p_user: id, p_name: name });
      if (e2) {
        // undone; if that fails too, the account is left with its default name and the log says which (pass CQ b-P4-9)
        const { error: e3 } = await db.auth.admin.deleteUser(id);
        if (e3) console.error('create-account: could not undo account', id, e3.message);
        if (e2.code === '23505') return { taken: true };
        if (e2.code === '23514') return { reserved: true }; // the database's own name rules (pass CT b-P4-8)
        throw down(e2.message, e2.code);
      }
      return { id };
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

// verify: the game's verifier (from game.mjs) for submit-daily; verifyRun: the all-mode verifier (submit-run, 1.17);
// delete-account and create-account check no runs and leave both out
// deno-lint-ignore no-explicit-any
export function handlers(verify: (sub: any, now: number) => any = () => ({ ok: false, reason: 'unavailable' }), verifyRun?: (sub: any, now: number) => any) {
  const store = makeStore(Deno.env.get('SUPABASE_URL')!, serverKey(Deno.env));
  return createHandlers(verifyRun ? { verify, verifyRun, store, hash: sha256 } : { verify, store, hash: sha256 });
}

// the caller's address as the platform sets it, only used, hashed, for the hourly limit on new accounts. Measured on the
// live project (pass CP b-F2): Cloudflare sets cf-connecting-ip (a client-sent one is refused) and Supabase
// sb-forwarded-for; a client-sent x-forwarded-for is replaced, but it is only the last resort here
export function callerIp(req: Request): string {
  const h = req.headers;
  return (h.get('cf-connecting-ip') || h.get('sb-forwarded-for') || (h.get('x-forwarded-for') || '').split(',')[0]).trim().slice(0, 64);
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

// open: a function anyone may call without signing in (create-account); it is deployed without the gateway's JWT check
// and reads at most `cap` bytes
export function serve(run: (req: Request, body: string) => Promise<{ status: number; body: unknown }>, opt: { open?: boolean; cap?: number } = {}) {
  const cap = opt.cap || 600000;
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
    if (req.method !== 'POST') return json(405, { error: 'POST only', message: 'POST only' });
    if (!opt.open && roleOf(req) !== 'authenticated') return json(401, { error: 'not signed in', message: 'sign in first' });
    try {
      const len = Number(req.headers.get('content-length') || 0);
      if (len > cap) return json(413, { error: 'body too large', message: 'body too large' });
      const body = await readCapped(req, cap);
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
