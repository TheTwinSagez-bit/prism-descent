// POST /functions/v1/delete-account with the player's access token: deletes the account, its profile and its scores.
import { handlers, serve } from '../_shared/serve.ts';
const h = handlers();
serve((req) => h.deleteAccount(req.headers.get('authorization') || ''));
