/* Мини-движок шахмат: генерация легальных ходов, SAN, шах/мат/пат. */
(function (root) {
  'use strict';

  var FILES = 'abcdefgh';
  var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  var KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  var KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  var DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  var ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function colorOf(piece) {
    return piece === piece.toUpperCase() ? 'w' : 'b';
  }

  function squareName(i) {
    return FILES[i & 7] + ((i >> 3) + 1);
  }

  function indexFromName(name) {
    return (name.charCodeAt(1) - 49) * 8 + (name.charCodeAt(0) - 97);
  }

  function onBoard(f, r) {
    return f >= 0 && f < 8 && r >= 0 && r < 8;
  }

  function fromFEN(fen) {
    var parts = String(fen).trim().split(/\s+/);
    var board = new Array(64).fill(null);
    var rank = 7;
    var file = 0;
    for (var i = 0; i < parts[0].length; i++) {
      var ch = parts[0][i];
      if (ch === '/') {
        rank--;
        file = 0;
      } else if (ch >= '1' && ch <= '8') {
        file += Number(ch);
      } else {
        board[rank * 8 + file] = ch;
        file++;
      }
    }
    return {
      board: board,
      turn: parts[1] || 'w',
      castling: !parts[2] || parts[2] === '-' ? '' : parts[2],
      ep: !parts[3] || parts[3] === '-' ? -1 : indexFromName(parts[3]),
      halfmove: Number(parts[4]) || 0,
      fullmove: Number(parts[5]) || 1
    };
  }

  function newGame() {
    return fromFEN(START_FEN);
  }

  function cloneState(state) {
    return {
      board: state.board.slice(),
      turn: state.turn,
      castling: state.castling,
      ep: state.ep,
      halfmove: state.halfmove,
      fullmove: state.fullmove
    };
  }

  function findKing(board, color) {
    var king = color === 'w' ? 'K' : 'k';
    for (var i = 0; i < 64; i++) {
      if (board[i] === king) return i;
    }
    return -1;
  }

  function isAttacked(board, target, by) {
    if (target < 0 || target > 63) return false;
    var tf = target & 7;
    var tr = target >> 3;
    var i, f, r, p, df, dr;

    var pawn = by === 'w' ? 'P' : 'p';
    var pawnRank = by === 'w' ? tr - 1 : tr + 1;
    for (df = -1; df <= 1; df += 2) {
      f = tf + df;
      if (onBoard(f, pawnRank) && board[pawnRank * 8 + f] === pawn) return true;
    }

    var knight = by === 'w' ? 'N' : 'n';
    for (i = 0; i < KNIGHT.length; i++) {
      df = KNIGHT[i][0];
      dr = KNIGHT[i][1];
      f = tf + df;
      r = tr + dr;
      if (onBoard(f, r) && board[r * 8 + f] === knight) return true;
    }

    var king = by === 'w' ? 'K' : 'k';
    for (i = 0; i < KING.length; i++) {
      df = KING[i][0];
      dr = KING[i][1];
      f = tf + df;
      r = tr + dr;
      if (onBoard(f, r) && board[r * 8 + f] === king) return true;
    }

    function ray(directions, rookLike, bishopLike) {
      for (var d = 0; d < directions.length; d++) {
        var ddf = directions[d][0];
        var ddr = directions[d][1];
        var ff = tf + ddf;
        var rr = tr + ddr;
        while (onBoard(ff, rr)) {
          var piece = board[rr * 8 + ff];
          if (piece) {
            if (colorOf(piece) === by) {
              var t = piece.toUpperCase();
              if ((rookLike && (t === 'R' || t === 'Q')) || (bishopLike && (t === 'B' || t === 'Q'))) {
                return true;
              }
            }
            break;
          }
          ff += ddf;
          rr += ddr;
        }
      }
      return false;
    }

    return ray(ORTH, true, false) || ray(DIAG, false, true);
  }

  function isInCheck(state, color) {
    var k = findKing(state.board, color);
    return k >= 0 && isAttacked(state.board, k, color === 'w' ? 'b' : 'w');
  }

  function generatePseudo(state) {
    var board = state.board;
    var turn = state.turn;
    var opp = turn === 'w' ? 'b' : 'w';
    var moves = [];

    function push(from, to, extra) {
      var move = {
        from: from,
        to: to,
        piece: board[from],
        captured: board[to] || null
      };
      if (extra) {
        for (var key in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, key)) move[key] = extra[key];
        }
      }
      moves.push(move);
    }

    function pushPawn(from, to, extra) {
      var piece = board[from];
      var captured = (extra && extra.ep) ? (piece === 'P' ? 'p' : 'P') : (board[to] || null);
      if ((to >> 3) === (piece === 'P' ? 7 : 0)) {
        var promos = ['Q', 'R', 'B', 'N'];
        for (var i = 0; i < promos.length; i++) {
          var m = { from: from, to: to, piece: piece, captured: captured, promo: promos[i] };
          if (extra) {
            for (var key in extra) {
              if (Object.prototype.hasOwnProperty.call(extra, key)) m[key] = extra[key];
            }
          }
          moves.push(m);
        }
      } else {
        moves.push({
          from: from,
          to: to,
          piece: piece,
          captured: captured,
          ep: !!(extra && extra.ep)
        });
      }
    }

    for (var from = 0; from < 64; from++) {
      var piece = board[from];
      if (!piece || colorOf(piece) !== turn) continue;
      var f = from & 7;
      var r = from >> 3;
      var type = piece.toUpperCase();
      var i, df, dr, nf, nr, to;

      if (type === 'P') {
        var dir = turn === 'w' ? 1 : -1;
        var startRank = turn === 'w' ? 1 : 6;
        var oneRank = r + dir;
        if (onBoard(f, oneRank) && !board[oneRank * 8 + f]) {
          pushPawn(from, oneRank * 8 + f, null);
          var twoRank = r + 2 * dir;
          if (r === startRank && !board[twoRank * 8 + f]) {
            push(from, twoRank * 8 + f, null);
          }
        }
        for (df = -1; df <= 1; df += 2) {
          nf = f + df;
          nr = oneRank;
          if (!onBoard(nf, nr)) continue;
          to = nr * 8 + nf;
          var target = board[to];
          if (target && colorOf(target) !== turn) {
            pushPawn(from, to, null);
          } else if (!target && to === state.ep) {
            pushPawn(from, to, { ep: true });
          }
        }
        continue;
      }

      if (type === 'N') {
        for (i = 0; i < KNIGHT.length; i++) {
          nf = f + KNIGHT[i][0];
          nr = r + KNIGHT[i][1];
          if (!onBoard(nf, nr)) continue;
          to = nr * 8 + nf;
          if (!board[to] || colorOf(board[to]) !== turn) push(from, to, null);
        }
        continue;
      }

      if (type === 'B' || type === 'R' || type === 'Q') {
        var dirs = type === 'B' ? DIAG : type === 'R' ? ORTH : DIAG.concat(ORTH);
        for (i = 0; i < dirs.length; i++) {
          df = dirs[i][0];
          dr = dirs[i][1];
          nf = f + df;
          nr = r + dr;
          while (onBoard(nf, nr)) {
            to = nr * 8 + nf;
            if (!board[to]) {
              push(from, to, null);
            } else {
              if (colorOf(board[to]) !== turn) push(from, to, null);
              break;
            }
            nf += df;
            nr += dr;
          }
        }
        continue;
      }

      if (type === 'K') {
        for (i = 0; i < KING.length; i++) {
          nf = f + KING[i][0];
          nr = r + KING[i][1];
          if (!onBoard(nf, nr)) continue;
          to = nr * 8 + nf;
          if (!board[to] || colorOf(board[to]) !== turn) push(from, to, null);
        }

        if (!isAttacked(board, from, opp)) {
          if (turn === 'w' && from === 4) {
            if (state.castling.indexOf('K') >= 0 && board[7] === 'R' &&
                !board[5] && !board[6] &&
                !isAttacked(board, 5, opp) && !isAttacked(board, 6, opp)) {
              push(4, 6, { castle: 'K' });
            }
            if (state.castling.indexOf('Q') >= 0 && board[0] === 'R' &&
                !board[1] && !board[2] && !board[3] &&
                !isAttacked(board, 3, opp) && !isAttacked(board, 2, opp)) {
              push(4, 2, { castle: 'Q' });
            }
          } else if (turn === 'b' && from === 60) {
            if (state.castling.indexOf('k') >= 0 && board[63] === 'r' &&
                !board[61] && !board[62] &&
                !isAttacked(board, 61, opp) && !isAttacked(board, 62, opp)) {
              push(60, 62, { castle: 'K' });
            }
            if (state.castling.indexOf('q') >= 0 && board[56] === 'r' &&
                !board[57] && !board[58] && !board[59] &&
                !isAttacked(board, 59, opp) && !isAttacked(board, 58, opp)) {
              push(60, 58, { castle: 'Q' });
            }
          }
        }
      }
    }

    return moves;
  }

  function applyMoveToBoard(board, move) {
    var piece = move.piece;
    board[move.from] = null;

    if (move.ep) {
      board[move.to + (piece === 'P' ? -8 : 8)] = null;
      board[move.to] = piece;
      return;
    }

    if (move.castle) {
      board[move.to] = piece;
      if (move.castle === 'K') {
        board[move.to - 1] = piece === 'K' ? 'R' : 'r';
        board[move.from + 3] = null;
      } else {
        board[move.to + 1] = piece === 'K' ? 'R' : 'r';
        board[move.from - 4] = null;
      }
      return;
    }

    if (move.promo) {
      board[move.to] = piece === 'P' ? move.promo : move.promo.toLowerCase();
    } else {
      board[move.to] = piece;
    }
  }

  function legalMoves(state) {
    var pseudo = generatePseudo(state);
    var out = [];
    var us = state.turn;
    var them = us === 'w' ? 'b' : 'w';
    for (var i = 0; i < pseudo.length; i++) {
      var board = state.board.slice();
      applyMoveToBoard(board, pseudo[i]);
      var king = findKing(board, us);
      if (king < 0 || !isAttacked(board, king, them)) out.push(pseudo[i]);
    }
    return out;
  }

  function makeMove(state, move) {
    var next = cloneState(state);
    applyMoveToBoard(next.board, move);

    var castling = next.castling;
    function drop(rights) {
      for (var i = 0; i < rights.length; i++) {
        castling = castling.replace(rights[i], '');
      }
    }

    if (move.piece === 'K') drop('KQ');
    if (move.piece === 'k') drop('kq');

    var squares = [move.from, move.to];
    for (var i = 0; i < squares.length; i++) {
      if (squares[i] === 0) drop('Q');
      else if (squares[i] === 7) drop('K');
      else if (squares[i] === 56) drop('q');
      else if (squares[i] === 63) drop('k');
    }
    next.castling = castling;

    next.ep = -1;
    if (move.piece.toUpperCase() === 'P') {
      next.halfmove = 0;
      if (Math.abs(move.to - move.from) === 16) {
        next.ep = (move.from + move.to) / 2;
      }
    } else if (move.captured) {
      next.halfmove = 0;
    } else {
      next.halfmove++;
    }

    if (state.turn === 'b') next.fullmove++;
    next.turn = state.turn === 'w' ? 'b' : 'w';
    return next;
  }

  function toSAN(state, move) {
    var piece = move.piece;
    var type = piece.toUpperCase();
    var san;

    if (move.castle) {
      san = move.castle === 'K' ? 'O-O' : 'O-O-O';
    } else if (type === 'P') {
      san = '';
      if (move.captured) san += FILES[move.from & 7] + 'x';
      san += squareName(move.to);
      if (move.promo) san += '=' + move.promo;
    } else {
      san = type;
      var all = legalMoves(state);
      var fromFile = move.from & 7;
      var fromRank = move.from >> 3;
      var rivals = [];
      for (var i = 0; i < all.length; i++) {
        var m = all[i];
        if (m.piece === piece && m.to === move.to && m.from !== move.from) rivals.push(m);
      }
      if (rivals.length) {
        var sameFile = false;
        var sameRank = false;
        for (var j = 0; j < rivals.length; j++) {
          if ((rivals[j].from & 7) === fromFile) sameFile = true;
          if ((rivals[j].from >> 3) === fromRank) sameRank = true;
        }
        if (!sameFile) san += FILES[fromFile];
        else if (!sameRank) san += String(fromRank + 1);
        else san += squareName(move.from);
      }
      if (move.captured) san += 'x';
      san += squareName(move.to);
    }

    var after = makeMove(state, move);
    if (isInCheck(after, after.turn)) {
      san += legalMoves(after).length ? '+' : '#';
    }
    return san;
  }

  function normalizeSAN(value) {
    return String(value)
      .replace(/[+#!?]+/g, '')
      .replace(/e\.p\./gi, '')
      .replace(/0/g, 'O')
      .replace(/[–—]/g, '-')
      .replace(/=+/g, '')
      .replace(/\s+/g, '');
  }

  function moveFromSAN(state, input) {
    var target = normalizeSAN(input);
    if (!target) return null;
    var moves = legalMoves(state);
    for (var i = 0; i < moves.length; i++) {
      if (normalizeSAN(toSAN(state, moves[i])) === target) return moves[i];
    }
    return null;
  }

  function status(state) {
    var moves = legalMoves(state);
    var check = isInCheck(state, state.turn);
    if (!moves.length) return check ? 'checkmate' : 'stalemate';
    return check ? 'check' : 'normal';
  }

  function perft(state, depth) {
    if (depth === 0) return 1;
    var moves = legalMoves(state);
    if (depth === 1) return moves.length;
    var total = 0;
    for (var i = 0; i < moves.length; i++) {
      total += perft(makeMove(state, moves[i]), depth - 1);
    }
    return total;
  }

  root.ChessCore = {
    START_FEN: START_FEN,
    newGame: newGame,
    fromFEN: fromFEN,
    cloneState: cloneState,
    colorOf: colorOf,
    squareName: squareName,
    indexFromName: indexFromName,
    findKing: findKing,
    isAttacked: isAttacked,
    isInCheck: isInCheck,
    generatePseudo: generatePseudo,
    legalMoves: legalMoves,
    makeMove: makeMove,
    toSAN: toSAN,
    moveFromSAN: moveFromSAN,
    status: status,
    perft: perft
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
