// The earlier releases whose waiting runs are still accepted, newest first (2.1.10; see withOlder in server/verify-core.js):
// their packaged game logic, from the release commits on GitHub, so nothing old is kept in this folder. A release that
// changes the game logic (SIM_REV) puts the one before it on top. Leave a release out if a run could score in it in a
// way the current rules do not allow; drop the last ones when their runs are no longer worth the size.
import * as v217 from 'https://raw.githubusercontent.com/TheTwinSagez-bit/prism-descent/fb04c22c0f3ce99cf986446b4ecca4bdae1196da/server/supabase/functions/_shared/game.mjs'; // 2.1.7 to 2.1.9, SIM_REV d0c39f4f92d3ebb0
import * as v216 from 'https://raw.githubusercontent.com/TheTwinSagez-bit/prism-descent/017782df8c4844e2116200b15c92bd0b3e956735/server/supabase/functions/_shared/game.mjs'; // 2.1.0 to 2.1.6, SIM_REV df9f91a9f18ef9eb
export const older = [v217, v216];
