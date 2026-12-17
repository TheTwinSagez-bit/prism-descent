// Supabase wiring for the leaderboard Edge Functions (phase 4): the service-role client, the store the shared handlers
// use (see server/handler.js), CORS and JSON responses. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the
// platform to every Edge Function; nothing here needs a secret of its own.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHandlers, verify } from './game.mjs';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, prefer, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
};

export function makeStore(url: string, serviceKey: string) {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    async user(token: string) {
      const { data, error } = await db.auth.getUser(token);
      return error || !data?.user ? null : { id: data.user.id };
    },
    async allowSubmit(uid: string, limit: number) {
      const { data, error } = await db.rpc('allow_submit', { p_user: uid, p_limit: limit });
      if (error) throw new Error(error.message);
      return data === true;
    },
    async record(r: Record<string, unknown>) {
      const { data, error } = await db.rpc('record_daily_score', {
        p_user: r.user_id, p_day: r.day_key, p_score: r.score, p_dist: r.dist, p_time: r.time_s,
        p_gen: r.gen, p_version: r.version, p_hash: r.inputs_hash, p_flagged: r.flagged,
      });
      if (error) throw new Error(error.message);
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

export function handlers() {
  const store = makeStore(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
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

export function serve(run: (req: Request, body: string) => Promise<{ status: number; body: unknown }>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });
    if (req.method !== 'POST') return json(405, { error: 'POST only', message: 'POST only' });
    try {
      const len = Number(req.headers.get('content-length') || 0);
      if (len > 600000) return json(413, { error: 'body too large', message: 'body too large' });
      const body = await readCapped(req, 600000);
      if (body === null) return json(413, { error: 'body too large', message: 'body too large' });
      const r = await run(req, body);
      return json(r.status, r.body);
    } catch (e) {
      console.error(e);
      return json(500, { error: 'server error', message: 'server error' });
    }
  });
}
