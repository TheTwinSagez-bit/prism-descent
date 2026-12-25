// POST /functions/v1/submit-run { mode, seed, tt, week, day, gen, sim, version, inputs, clientScore, unranked } with the player's
// access token (1.17). Re-plays the recorded run of any ranked mode with the game's own logic, that of the release it was
// played on (2.1.10: _shared/older.ts); only the score computed here is stored, on the mode's board (the Daily Challenge on
// its day's board, as submit-daily; an unranked run, 2.1, on its 'u-' board).
import * as game from '../_shared/game.mjs';
import { older } from '../_shared/older.ts';
import { handlers, serve } from '../_shared/serve.ts';
const h = handlers(game.withOlder(game, older, 'verify'), game.withOlder(game, older, 'verifyRun'));
serve((req, body) => h.submitRun(req.headers.get('authorization') || '', body));
