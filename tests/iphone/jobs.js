// The parts of the simulator's work, one machine each: node tests/iphone/jobs.js "<text>" prints them for the workflow.
// A text with "only: play sideways" picks parts; any other text means all of them.
'use strict';
const SAFARI = 'node -r ./tests/iphone/shim.js tests/layout.js', JOBS = [
  { what: 'play', run: 'node tests/iphone/play.js' },
  ...[['steer', 'a tap on Play|the sphere goes|a finger put down|one swipe up|three swipes|a swipe down|two thumbs|a finger that slides|steering ends'], ['pause', 'a finger held still|a tap on the pause|Resume counts|Safari’s way back|Restart after|photo mode|back to the pause'],
    ['menus', 'a screen scrolls|a slider|a text field|sections show|after the field|a menu zoomed'], ['turned', 'turned |sideways: |Share results']].map(([n, l]) => ({ what: 'fingers-' + n, run: `MINUTES=35 ONLY='^(${l}|no error)' node tests/iphone/fingers.js` })), // (one machine for all of it was lost with its log, twice)
  // (the three parts that are open, on one machine: so few of them are free at times. What it finds is told at once, see `tell` in fingers.js)
  { what: 'fingers-rest', asked: true, run: `MINUTES=72 ONLY='^(a tap on Play|the sphere goes|a finger put down|one swipe up|three swipes|a swipe down|two thumbs|a finger that slides|steering ends|a finger held still|a tap on the pause|Resume counts|Safari’s way back|Restart after|photo mode|back to the pause|turned |sideways: |Share results|no error)' node tests/iphone/fingers.js` },
  { what: 'clip', asked: true, run: 'node tests/iphone/clip.js' },
  { what: 'challenge', run: 'node tests/iphone/challenge.js' },
  { what: 'challenge-live', asked: true, run: 'LIVE=https://thetwinsagez-bit.github.io/prism-descent/ node tests/iphone/challenge.js' }, // (the links lead to the published game: only when asked for)
  { what: 'detect', asked: true, run: 'node tests/iphone/detect.js' }, // (does Apple's detector take the whole address for a link)
  { what: 'sizes', run: 'PART=sizes OLD=/tmp/old.html node tests/iphone/screens.js' },
  { what: 'upright', run: 'PART=upright node tests/iphone/screens.js' },
  { what: 'sideways', run: 'PART=sideways node tests/iphone/screens.js' },
  { what: 'turned', run: `X=0; TURN=1 PART=sizes OLD=/tmp/old.html node tests/iphone/screens.js || X=1; TURN=1 PART=sideways node tests/iphone/screens.js || X=1; TURN=1 ONLY='^844x390$' ${SAFARI} || X=1; exit $X` },
  { what: 'layout-phone', run: `X=0; ONLY='^390x844$' ${SAFARI} || X=1; FRAMES=1 ONLY='^844x390$' ${SAFARI} || X=1; exit $X` },
  { what: 'layout-small', run: `FRAMES=1 ONLY='^(320x568|568x320|375x667|667x375)$' ${SAFARI}` },
  { what: 'layout-large', run: `FRAMES=1 ONLY='^(402x874|430x932|932x430|tablet-820x1180)$' ${SAFARI}` },
  ...[['edges', '[a-h]'], ['menus', '[i-r]'], ['windows', '[s-z]']].map(([n, l]) => ({ what: 'layout-' + n, run: `FRAMES=1 ONLY='^(?!desktop|tablet|embedded|android)${l}' ${SAFARI}` })), // (the checks with a name of their own; the sizes in no part, 393x852 and those of computers, the page inside another one and the one for Android are the other suites')
];
const m = /only: *([\w -]+)/.exec(process.argv[2] || ''), want = m && m[1].trim().split(/ +/), ALL = JOBS.filter((j) => !j.asked), L = want ? JOBS.filter((j) => want.includes(j.what)) : ALL;
console.log('what=' + JSON.stringify(L.length ? L : ALL));
