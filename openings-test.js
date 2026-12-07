require('../js/chess.js');
require('../js/openings.js');
const C = globalThis.ChessCore;
let fail = 0;
for (const side of ['white','black']) {
  for (const op of globalThis.OPENINGS[side]) {
    let state = C.newGame();
    for (const san of op.moves) {
      const move = C.moveFromSAN(state, san);
      if (!move) { console.log('FAIL ' + side + '/' + op.id + ' на ходе ' + san); fail++; break; }
      state = C.makeMove(state, move);
    }
    const st = C.status(state);
    console.log('OK ' + side + '/' + op.id + ' — ' + (op.moves.length) + ' полуходов, статус: ' + st);
  }
}
if (fail) process.exitCode = 1;
