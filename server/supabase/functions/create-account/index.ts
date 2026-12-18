// POST /functions/v1/create-account { username, password } (1.17): a username account for the online boards, with no
// e-mail address. Open to callers who are not signed in (deployed with verify_jwt off); limited per caller and per hour.
// The game then signs in with the username and password (Supabase Auth's password grant).
import { handlers, serve, callerIp } from '../_shared/serve.ts';
const h = handlers();
serve((req, body) => h.createAccount(body, callerIp(req)), { open: true, cap: 2000 });
