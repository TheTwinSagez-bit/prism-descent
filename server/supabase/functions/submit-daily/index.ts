// POST /functions/v1/submit-daily { day, gen, sim, version, inputs, clientScore } with the player's access token.
// Re-simulates the recorded Daily run with the game's own logic; only the score computed here is stored.
import { handlers, serve } from '../_shared/serve.ts';
const h = handlers();
serve((req, body) => h.submitDaily(req.headers.get('authorization') || '', body));
