require('../js/chess.js');
const C = globalThis.ChessCore;

function test(name, actual, expected) {
  const ok = actual === expected;
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name + ': ' + actual + ' (ожидалось ' + expected + ')');
  if (!ok) process.exitCode = 1;
}

test('perft start depth 1', C.perft(C.newGame(), 1), 20);
test('perft start depth 2', C.perft(C.newGame(), 2), 400);
test('perft start depth 3', C.perft(C.newGame(), 3), 8902);
test('perft start depth 4', C.perft(C.newGame(), 4), 197281);

const kiwipete = C.fromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
test('perft kiwipete depth 1', C.perft(kiwipete, 1), 48);
test('perft kiwipete depth 2', C.perft(kiwipete, 2), 2039);
test('perft kiwipete depth 3', C.perft(kiwipete, 3), 97862);

const pos3 = C.fromFEN('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
test('perft endgame depth 1', C.perft(pos3, 1), 14);
test('perft endgame depth 2', C.perft(pos3, 2), 191);
test('perft endgame depth 3', C.perft(pos3, 3), 2812);

const pos4 = C.fromFEN('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
test('perft pos4 depth 1', C.perft(pos4, 1), 6);
test('perft pos4 depth 2', C.perft(pos4, 2), 264);
test('perft pos4 depth 3', C.perft(pos4, 3), 9467);

// SAN round-trip
let state = C.newGame();
const line = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O'];
for (const san of line) {
  const move = C.moveFromSAN(state, san);
  if (!move) { console.log('FAIL SAN: ' + san); process.exitCode = 1; break; }
  const back = C.toSAN(state, move);
  if (back !== san) { console.log('FAIL SAN roundtrip: ' + san + ' -> ' + back); process.exitCode = 1; }
  state = C.makeMove(state, move);
}
console.log('SAN тест завершён, ходов в партии: ' + state.fullmove);
