// Exporte la partition (score.js) en ../reel/timeline.json : le montage lit ce fichier, la musique lit score.js.
//   node exporte-minutage.js
const fs = require('fs');
const path = require('path');
const S = require('./score');
const tl = { FPS: S.FPS, W: S.W, H: S.H, DURATION: S.DURATION, BAR: S.BEAT * 4, SHOTS: S.SHOTS, TEXTS: S.TEXTS, VO: S.VO, VO_TAKES: S.VO_TAKES, ev: S.ev, S: S.S };
fs.writeFileSync(path.join(__dirname, '..', 'reel', 'timeline.json'), JSON.stringify(tl, null, 1));
console.log('timeline.json écrit');
