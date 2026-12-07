const fs = require('fs');
const path = require('path');
require('../chess.js');
const C = globalThis.ChessCore;

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'openings.json'), 'utf8'));
const openings = data.openings;
let fail = 0;

for (const op of openings) {
  let state = C.newGame();
  for (const san of op.moves) {
    const move = C.moveFromSAN(state, san);
    if (!move) {
      console.log('FAIL ' + op.eco + ' / ' + op.nameEn + ' на ходе ' + san);
      fail++;
      break;
    }
    state = C.makeMove(state, move);
  }
}

console.log(
  (fail ? 'ОШИБКИ: ' + fail : 'OK') +
  ' — проверено линий: ' + openings.length +
  ' (A: ' + openings.filter((o) => o.volume === 'A').length +
  ', B: ' + openings.filter((o) => o.volume === 'B').length +
  ', C: ' + openings.filter((o) => o.volume === 'C').length +
  ', D: ' + openings.filter((o) => o.volume === 'D').length +
  ', E: ' + openings.filter((o) => o.volume === 'E').length + ')'
);

if (fail) process.exitCode = 1;
