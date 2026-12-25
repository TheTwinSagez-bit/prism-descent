// POST /functions/v1/submit-daily { day, gen, sim, version, inputs, clientScore } with the player's access token.
// Re-simulates the recorded Daily run with the game's own logic, that of the release it was played on (2.1.10:
// _shared/older.ts); only the score computed here is stored.
import * as game from '../_shared/game.mjs';
import { older } from '../_shared/older.ts';
import { handlers, serve } from '../_shared/serve.ts';
const h = handlers(game.withOlder(game, older, 'verify'));
serve((req, body) => h.submitDaily(req.headers.get('authorization') || '', body));
