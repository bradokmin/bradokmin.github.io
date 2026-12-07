(function () {
  'use strict';

  var C = globalThis.ChessCore;
  if (!C) return;

  var PER_PAGE = 50;
  var GLYPHS = { K: '\u265A', Q: '\u265B', R: '\u265C', B: '\u265D', N: '\u265E', P: '\u265F' };
  var PIECE_NAMES = { P: 'пешка', N: 'конь', B: 'слон', R: 'ладья', Q: 'ферзь', K: 'король' };
  var PIECE_GENDER = { P: 'f', N: 'm', B: 'm', R: 'f', Q: 'm', K: 'm' };
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5v15L20 12z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>';

  var el = {
    board: document.getElementById('board'),
    openingList: document.getElementById('openingList'),
    search: document.getElementById('openingSearch'),
    searchClear: document.getElementById('searchClear'),
    volumeFilter: document.getElementById('volumeFilter'),
    volumeButtons: Array.prototype.slice.call(document.querySelectorAll('.volume-btn')),
    resultCount: document.getElementById('resultCount'),
    pageInfo: document.getElementById('pageInfo'),
    pageLabel: document.getElementById('pageLabel'),
    prevPage: document.getElementById('prevPage'),
    nextPage: document.getElementById('nextPage'),
    openingSide: document.getElementById('openingSide'),
    openingName: document.getElementById('openingName'),
    openingEco: document.getElementById('openingEco'),
    openingKey: document.getElementById('openingKey'),
    openingPlies: document.getElementById('openingPlies'),
    openingOriginal: document.getElementById('openingOriginal'),
    openingIdea: document.getElementById('openingIdea'),
    moveList: document.getElementById('moveList'),
    moveScroll: document.getElementById('moveScroll'),
    statusText: document.getElementById('statusText'),
    statusDot: document.getElementById('statusDot'),
    statusPly: document.getElementById('statusPly'),
    btnFirst: document.getElementById('btnFirst'),
    btnPrev: document.getElementById('btnPrev'),
    btnPlay: document.getElementById('btnPlay'),
    btnNext: document.getElementById('btnNext'),
    btnLast: document.getElementById('btnLast'),
    btnFlip: document.getElementById('btnFlip'),
    btnReset: document.getElementById('btnReset'),
    btnStartLine: document.getElementById('btnStartLine'),
    promoOverlay: document.getElementById('promoOverlay'),
    promoChoices: document.getElementById('promoChoices'),
    promoCancel: document.getElementById('promoCancel')
  };

  var ui = {
    all: [],
    filtered: [],
    dataReady: false,
    activeId: null,
    volume: 'all',
    query: '',
    page: 0,
    history: [{ state: C.newGame(), san: null, move: null }],
    current: 0,
    game: C.newGame(),
    flipped: false,
    selected: null,
    targets: [],
    pieceMoves: [],
    lastMove: null,
    promo: null,
    timer: null,
    searchTimer: null
  };

  function findOpening(id) {
    for (var i = 0; i < ui.all.length; i++) {
      if (ui.all[i].id === id) return ui.all[i];
    }
    return null;
  }

  function activeOpening() {
    return findOpening(ui.activeId);
  }

  function normalizeForSearch(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/\u0451/g, '\u0435')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u2019']/g, '');
  }

  function pluralOpenings(count) {
    var mod10 = count % 10;
    var mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return 'дебют';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дебюта';
    return 'дебютов';
  }

  function pluralPlies(count) {
    var mod10 = count % 10;
    var mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return count + ' полуход';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return count + ' полухода';
    return count + ' полуходов';
  }

  function formatLine(moves, plies) {
    var out = [];
    var limit = Math.min(moves.length, plies || 6);
    for (var i = 0; i < limit; i++) {
      out.push(i % 2 === 0 ? (i / 2 + 1) + '.' + moves[i] : moves[i]);
    }
    if (moves.length > limit) out.push('\u2026');
    return out.join(' ');
  }

  function rebuildFilter() {
    var query = normalizeForSearch(ui.query.trim());
    var volume = ui.volume;

    if (!query) {
      ui.filtered = ui.all.filter(function (op) {
        return volume === 'all' || op.volume === volume;
      });
      return;
    }

    var matched = [];
    for (var i = 0; i < ui.all.length; i++) {
      var op = ui.all[i];
      if (volume !== 'all' && op.volume !== volume) continue;

      var name = normalizeForSearch(op.name);
      var nameEn = normalizeForSearch(op.nameEn);
      var family = normalizeForSearch(op.family);
      if (
        name.indexOf(query) === -1 &&
        nameEn.indexOf(query) === -1 &&
        family.indexOf(query) === -1 &&
        op.eco.toLowerCase().indexOf(query) === -1
      ) continue;

      var score = 4;
      if (op.eco.toLowerCase() === query) score = 0;
      else if (op.eco.toLowerCase().indexOf(query) === 0) score = 1;
      else if (name.indexOf(query) === 0) score = 2;
      else if (family.indexOf(query) === 0) score = 2;
      else if (nameEn.indexOf(query) === 0) score = 3;
      matched.push({ op: op, score: score });
    }

    matched.sort(function (a, b) {
      if (a.score !== b.score) return a.score - b.score;
      if (a.op.name.length !== b.op.name.length) return a.op.name.length - b.op.name.length;
      return a.op.eco < b.op.eco ? -1 : (a.op.eco > b.op.eco ? 1 : 0);
    });
    ui.filtered = matched.map(function (item) { return item.op; });
  }

  function pageCount() {
    return Math.max(1, Math.ceil(ui.filtered.length / PER_PAGE));
  }

  function renderVolumeButtons() {
    for (var i = 0; i < el.volumeButtons.length; i++) {
      var btn = el.volumeButtons[i];
      var active = btn.dataset.volume === ui.volume;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function renderList() {
    rebuildFilter();

    var pages = pageCount();
    if (ui.page >= pages) ui.page = pages - 1;
    if (ui.page < 0) ui.page = 0;

    var start = ui.page * PER_PAGE;
    var slice = ui.filtered.slice(start, start + PER_PAGE);
    el.openingList.textContent = '';

    if (!slice.length) {
      var empty = document.createElement('p');
      empty.className = 'empty-list';
      empty.textContent = 'Ничего не найдено. Попробуйте другое название, код ECO или том.';
      el.openingList.appendChild(empty);
      return;
    }

    for (var i = 0; i < slice.length; i++) {
      var op = slice[i];
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'opening-card' + (op.id === ui.activeId ? ' is-active' : '');
      card.setAttribute('aria-pressed', op.id === ui.activeId ? 'true' : 'false');

      var rank = document.createElement('span');
      rank.className = 'card-rank';
      rank.textContent = String(start + i + 1).padStart(2, '0');

      var main = document.createElement('span');
      main.className = 'card-main';

      var top = document.createElement('span');
      top.className = 'card-top';

      var name = document.createElement('span');
      name.className = 'card-name';
      name.textContent = op.name;
      name.title = op.name;

      var eco = document.createElement('span');
      eco.className = 'card-eco';
      eco.textContent = op.eco;

      var line = document.createElement('span');
      line.className = 'card-line';
      line.textContent = formatLine(op.moves, 6);

      top.appendChild(name);
      top.appendChild(eco);
      main.appendChild(top);
      main.appendChild(line);
      card.appendChild(rank);
      card.appendChild(main);
      card.addEventListener('click', (function (opening) {
        return function () {
          if (ui.activeId !== opening.id) selectOpening(opening.id);
        };
      })(op));

      el.openingList.appendChild(card);
    }
  }

  function renderPagination() {
    var total = ui.filtered.length;
    var pages = pageCount();
    var start = total ? ui.page * PER_PAGE + 1 : 0;
    var finish = Math.min((ui.page + 1) * PER_PAGE, total);

    el.resultCount.textContent = total + ' ' + pluralOpenings(total);
    el.pageInfo.textContent = total ? start + '\u2013' + finish + ' из ' + total : '';
    el.pageLabel.textContent = (ui.page + 1) + ' / ' + pages;
    el.prevPage.disabled = ui.page <= 0;
    el.nextPage.disabled = ui.page >= pages - 1;
  }

  function renderOpeningHead() {
    var op = activeOpening();
    if (!op) return;
    el.openingSide.textContent = 'Классификация ECO \u2022 том ' + op.volume;
    el.openingName.textContent = op.name;
    el.openingEco.textContent = op.eco;
    el.openingKey.textContent = op.key;
    el.openingPlies.textContent = pluralPlies(op.moves.length);
    el.openingOriginal.textContent = op.nameEn;
    el.openingIdea.textContent = op.idea;
  }

  function scrollActiveIntoView() {
    var active = el.openingList.querySelector('.opening-card.is-active');
    if (!active) return;
    var list = el.openingList;
    var top = active.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + active.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, top - 4);
    }
  }

  function selectOpening(id) {
    stopPlay();
    hidePromotion();

    var op = findOpening(id);
    if (!op) return;

    ui.activeId = op.id;
    var game = C.newGame();
    var history = [{ state: game, san: null, move: null }];

    for (var j = 0; j < op.moves.length; j++) {
      var move = C.moveFromSAN(game, op.moves[j]);
      if (!move) {
        console.warn('Некорректный ход линии:', op.moves[j], op.eco, op.nameEn);
        break;
      }
      var san = C.toSAN(game, move);
      game = C.makeMove(game, move);
      history.push({ state: game, san: san, move: move });
    }

    ui.history = history;
    ui.current = history.length - 1;
    ui.game = game;
    ui.lastMove = history[ui.current].move;
    clearSelection(false);

    renderList();
    renderPagination();
    renderOpeningHead();
    renderBoard();
    renderMoves();
    renderStatus();
    updateControls();
    requestAnimationFrame(scrollActiveIntoView);
  }

  function goToPage(page) {
    var pages = pageCount();
    var next = Math.max(0, Math.min(pages - 1, page));
    if (next === ui.page) return;
    ui.page = next;
    renderList();
    renderPagination();
    el.openingList.scrollTop = 0;
  }

  function setVolume(volume) {
    if (ui.volume === volume) return;
    clearTimeout(ui.searchTimer);
    ui.volume = volume;
    ui.page = 0;
    renderVolumeButtons();
    renderList();
    renderPagination();
    el.openingList.scrollTop = 0;
  }

  function applySearch() {
    ui.query = el.search.value;
    ui.page = 0;
    el.searchClear.hidden = !ui.query;
    renderList();
    renderPagination();
    el.openingList.scrollTop = 0;
  }

  function setPly(index) {
    var next = Math.max(0, Math.min(ui.history.length - 1, index));
    ui.current = next;
    ui.game = ui.history[next].state;
    ui.lastMove = next > 0 ? ui.history[next].move : null;
    clearSelection(false);
    hidePromotion();

    renderBoard();
    renderMoves();
    renderStatus();
    updateControls();
  }

  function goTo(index) {
    stopPlay();
    setPly(index);
  }

  function stopPlay() {
    if (ui.timer) {
      clearInterval(ui.timer);
      ui.timer = null;
    }
    updatePlayButton();
  }

  function togglePlay() {
    if (ui.timer) {
      stopPlay();
      return;
    }
    if (ui.history.length < 2) return;
    if (ui.current >= ui.history.length - 1) setPly(0);

    ui.timer = setInterval(function () {
      if (ui.current >= ui.history.length - 1) {
        stopPlay();
        return;
      }
      setPly(ui.current + 1);
    }, 720);

    updatePlayButton();
  }

  function clearSelection(redraw) {
    ui.selected = null;
    ui.targets = [];
    ui.pieceMoves = [];
    if (redraw) renderBoard();
  }

  function squareLabel(idx, piece) {
    var text = C.squareName(idx);
    if (piece) {
      var type = piece.toUpperCase();
      var female = PIECE_GENDER[type] === 'f';
      var colorName = C.colorOf(piece) === 'w'
        ? (female ? 'белая' : 'белый')
        : (female ? 'чёрная' : 'чёрный');
      text += ', ' + colorName + ' ' + PIECE_NAMES[type];
    }
    return text;
  }

  function renderBoard() {
    var game = ui.game;
    var last = ui.lastMove;
    var checked = C.isInCheck(game, game.turn) ? C.findKing(game.board, game.turn) : -1;
    var targets = {};
    for (var t = 0; t < ui.targets.length; t++) {
      targets[ui.targets[t].to] = ui.targets[t].capture;
    }

    var fragment = document.createDocumentFragment();
    var rowElement = null;

    for (var v = 0; v < 64; v++) {
      var row = v >> 3;
      var col = v & 7;
      if (col === 0) {
        rowElement = document.createElement('div');
        rowElement.className = 'board-row';
        rowElement.setAttribute('role', 'row');
        fragment.appendChild(rowElement);
      }
      var rank = ui.flipped ? row : 7 - row;
      var file = ui.flipped ? 7 - col : col;
      var idx = rank * 8 + file;
      var piece = game.board[idx];
      var isLight = (file + rank) % 2 === 1;

      var square = document.createElement('div');
      var classes = ['square', isLight ? 'light' : 'dark'];
      if (last && (idx === last.from || idx === last.to)) classes.push('is-last');
      if (idx === ui.selected) classes.push('is-selected');
      if (idx === checked) classes.push('is-check');
      if (Object.prototype.hasOwnProperty.call(targets, idx)) {
        classes.push('is-target');
        if (targets[idx]) classes.push('is-capture');
      }
      if (piece && C.colorOf(piece) === game.turn) classes.push('is-own');
      if ((piece && C.colorOf(piece) === game.turn) || targets[idx] !== undefined) {
        square.dataset.clickable = '1';
      }
      square.className = classes.join(' ');
      square.dataset.idx = String(idx);
      square.setAttribute('role', 'gridcell');
      square.setAttribute('aria-label', squareLabel(idx, piece));

      if (piece) {
        var span = document.createElement('span');
        span.className = 'piece ' + (C.colorOf(piece) === 'w' ? 'white' : 'black');
        span.textContent = GLYPHS[piece.toUpperCase()];
        span.setAttribute('aria-hidden', 'true');
        square.appendChild(span);
      }

      if (row === 7) {
        var fileCoord = document.createElement('span');
        fileCoord.className = 'coord file';
        fileCoord.textContent = C.squareName(idx).charAt(0);
        square.appendChild(fileCoord);
      }
      if (col === 0) {
        var rankCoord = document.createElement('span');
        rankCoord.className = 'coord rank';
        rankCoord.textContent = String(rank + 1);
        square.appendChild(rankCoord);
      }

      rowElement.appendChild(square);
    }

    el.board.textContent = '';
    el.board.appendChild(fragment);
  }

  function handleSquareClick(idx) {
    if (ui.promo) return;
    stopPlay();

    var game = ui.game;
    var piece = game.board[idx];

    if (ui.selected !== null) {
      var candidates = [];
      for (var i = 0; i < ui.pieceMoves.length; i++) {
        if (ui.pieceMoves[i].to === idx) candidates.push(ui.pieceMoves[i]);
      }
      if (candidates.length) {
        if (candidates.length > 1 || candidates[0].promo) {
          openPromotion(candidates);
        } else {
          playMove(candidates[0]);
        }
        return;
      }
      if (idx === ui.selected) {
        clearSelection(true);
        return;
      }
    }

    if (piece && C.colorOf(piece) === game.turn) {
      var legal = C.legalMoves(game);
      var moves = [];
      for (var j = 0; j < legal.length; j++) {
        if (legal[j].from === idx) moves.push(legal[j]);
      }
      if (moves.length) {
        ui.selected = idx;
        ui.pieceMoves = moves;
        var seen = {};
        ui.targets = [];
        for (var k = 0; k < moves.length; k++) {
          var target = moves[k].to;
          if (!Object.prototype.hasOwnProperty.call(seen, target)) {
            seen[target] = true;
            ui.targets.push({
              to: target,
              capture: !!moves[k].captured || !!moves[k].ep
            });
          }
        }
        renderBoard();
        return;
      }
    }

    clearSelection(true);
  }

  function playMove(move) {
    stopPlay();
    hidePromotion();

    var san = C.toSAN(ui.game, move);
    ui.history = ui.history.slice(0, ui.current + 1);
    var next = C.makeMove(ui.game, move);
    ui.history.push({ state: next, san: san, move: move });

    ui.current = ui.history.length - 1;
    ui.game = next;
    ui.lastMove = move;
    clearSelection(false);

    renderBoard();
    renderMoves();
    renderStatus();
    updateControls();
  }

  function openPromotion(candidates) {
    ui.promo = { moves: candidates };
    el.promoChoices.textContent = '';
    var color = ui.game.turn;
    var order = ['Q', 'R', 'B', 'N'];

    for (var i = 0; i < order.length; i++) {
      var chosen = null;
      for (var j = 0; j < candidates.length; j++) {
        if (candidates[j].promo === order[i]) chosen = candidates[j];
      }
      if (!chosen) continue;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'promo-btn ' + (color === 'w' ? 'white' : 'black');
      btn.textContent = GLYPHS[order[i]];
      btn.setAttribute('aria-label', PIECE_NAMES[order[i]]);
      btn.addEventListener('click', (function (move) {
        return function () {
          hidePromotion();
          playMove(move);
        };
      })(chosen));
      el.promoChoices.appendChild(btn);
    }

    el.promoOverlay.hidden = false;
    var first = el.promoChoices.querySelector('button');
    if (first) first.focus();
  }

  function hidePromotion() {
    ui.promo = null;
    if (el.promoOverlay) el.promoOverlay.hidden = true;
    if (el.promoChoices) el.promoChoices.textContent = '';
  }

  function renderMoves() {
    el.moveList.textContent = '';

    if (ui.history.length <= 1) {
      var empty = document.createElement('p');
      empty.className = 'empty-moves';
      empty.textContent = 'Сделайте первый ход на доске.';
      el.moveList.appendChild(empty);
      return;
    }

    var row = null;
    for (var ply = 1; ply < ui.history.length; ply++) {
      if (ply % 2 === 1) {
        row = document.createElement('div');
        row.className = 'move-row';
        var num = document.createElement('span');
        num.className = 'move-num';
        num.textContent = Math.ceil(ply / 2) + '.';
        row.appendChild(num);
        el.moveList.appendChild(row);
      }

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'move-btn' + (ply === ui.current ? ' is-current' : '');
      btn.textContent = ui.history[ply].san;
      btn.dataset.ply = String(ply);
      btn.setAttribute('aria-label', 'Перейти к ходу ' + ui.history[ply].san);
      row.appendChild(btn);
    }

    requestAnimationFrame(function () {
      var active = el.moveList.querySelector('.is-current');
      if (!active) return;
      var box = el.moveScroll.getBoundingClientRect();
      var item = active.getBoundingClientRect();
      if (item.top < box.top + 6) {
        el.moveScroll.scrollTop -= box.top + 6 - item.top;
      } else if (item.bottom > box.bottom - 6) {
        el.moveScroll.scrollTop += item.bottom - (box.bottom - 6);
      }
    });
  }

  function renderStatus() {
    var state = C.status(ui.game);
    var whiteToMove = ui.game.turn === 'w';
    var text = whiteToMove ? 'Ход белых' : 'Ход чёрных';
    var tone = 'normal';

    if (state === 'checkmate') {
      text = 'Мат. Победа ' + (whiteToMove ? 'чёрных' : 'белых');
      tone = 'danger';
    } else if (state === 'stalemate') {
      text = 'Пат. Ничья';
      tone = 'warn';
    } else if (state === 'check') {
      text = 'Шах! Ход ' + (whiteToMove ? 'белых' : 'чёрных');
      tone = 'warn';
    }

    el.statusText.textContent = text;
    el.statusDot.dataset.tone = tone;
    el.statusPly.textContent = ui.current + ' / ' + (ui.history.length - 1);
    el.statusPly.title = 'Полуходы';
  }

  function updatePlayButton() {
    if (!el.btnPlay) return;
    var playing = !!ui.timer;
    el.btnPlay.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    el.btnPlay.title = playing ? 'Пауза' : 'Проиграть линию';
    el.btnPlay.setAttribute('aria-label', playing ? 'Пауза' : 'Проиграть линию');
  }

  function updateControls() {
    var atStart = ui.current <= 0;
    var atEnd = ui.current >= ui.history.length - 1;

    el.btnFirst.disabled = atStart;
    el.btnPrev.disabled = atStart;
    el.btnNext.disabled = atEnd;
    el.btnLast.disabled = atEnd;
    el.btnPlay.disabled = ui.history.length < 2;
    el.btnStartLine.disabled = atStart;
    el.btnStartLine.style.opacity = atStart ? '0.45' : '';

    updatePlayButton();
  }

  function resetLine() {
    stopPlay();
    var target = ui.activeId || (ui.all[0] && ui.all[0].id);
    if (target) selectOpening(target);
  }

  function loadOpeningsData() {
    return new Promise(function (resolve, reject) {
      function fallbackToScript() {
        if (globalThis.OPENINGS_DATA) {
          resolve(globalThis.OPENINGS_DATA);
          return;
        }
        var script = document.createElement('script');
        script.src = 'openings-data.js';
        script.onload = function () {
          if (globalThis.OPENINGS_DATA) resolve(globalThis.OPENINGS_DATA);
          else reject(new Error('openings-data.js did not provide OPENINGS_DATA'));
        };
        script.onerror = function () {
          reject(new Error('Не удалось загрузить openings-data.js'));
        };
        document.head.appendChild(script);
      }

      if (location.protocol === 'file:') {
        fallbackToScript();
        return;
      }

      fetch('openings.json', { cache: 'no-cache' })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(resolve)
        .catch(fallbackToScript);
    });
  }

  function startWithData(data) {
    var list = (data && data.openings) || [];
    if (!list.length) throw new Error('Пустая база дебютов');

    ui.all = list;
    ui.dataReady = true;

    var initial = null;
    for (var i = 0; i < ui.all.length; i++) {
      if (ui.all[i].nameEn === 'Italian Game') {
        initial = ui.all[i];
        break;
      }
    }
    if (!initial) initial = ui.all[0];

    ui.page = Math.floor(ui.all.indexOf(initial) / PER_PAGE);
    selectOpening(initial.id);
    el.openingList.scrollTop = 0;
  }

  function showDataError(error) {
    console.error(error);
    el.resultCount.textContent = 'База недоступна';
    el.pageInfo.textContent = '';
    el.pageLabel.textContent = '—';
    el.openingList.innerHTML = '<p class="empty-list">Не удалось загрузить openings.json. Проверьте, что файл лежит рядом с index.html, и обновите страницу.</p>';
    el.openingName.textContent = 'База недоступна';
    el.openingIdea.textContent = 'Файл openings.json не загрузился. Откройте сайт через локальный сервер или проверьте файлы проекта.';
    el.prevPage.disabled = true;
    el.nextPage.disabled = true;
  }

  function bindEvents() {
    el.board.addEventListener('click', function (event) {
      var cell = event.target.closest ? event.target.closest('.square') : null;
      if (!cell) return;
      handleSquareClick(Number(cell.dataset.idx));
    });

    el.search.addEventListener('input', function () {
      ui.query = el.search.value;
      el.searchClear.hidden = !ui.query;
      clearTimeout(ui.searchTimer);
      ui.searchTimer = setTimeout(applySearch, 170);
    });

    el.search.addEventListener('search', function () {
      clearTimeout(ui.searchTimer);
      applySearch();
    });

    el.searchClear.addEventListener('click', function () {
      el.search.value = '';
      clearTimeout(ui.searchTimer);
      applySearch();
      el.search.focus();
    });

    el.volumeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setVolume(btn.dataset.volume);
      });
    });

    el.prevPage.addEventListener('click', function () { goToPage(ui.page - 1); });
    el.nextPage.addEventListener('click', function () { goToPage(ui.page + 1); });

    el.moveList.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('.move-btn') : null;
      if (!btn) return;
      goTo(Number(btn.dataset.ply));
    });

    el.btnFirst.addEventListener('click', function () { goTo(0); });
    el.btnPrev.addEventListener('click', function () { goTo(ui.current - 1); });
    el.btnNext.addEventListener('click', function () { goTo(ui.current + 1); });
    el.btnLast.addEventListener('click', function () { goTo(ui.history.length - 1); });
    el.btnPlay.addEventListener('click', togglePlay);
    el.btnFlip.addEventListener('click', function () {
      ui.flipped = !ui.flipped;
      renderBoard();
    });
    el.btnReset.addEventListener('click', resetLine);
    el.btnStartLine.addEventListener('click', function () { goTo(0); });

    el.promoCancel.addEventListener('click', function () {
      hidePromotion();
      clearSelection(true);
    });
    el.promoOverlay.addEventListener('click', function (event) {
      if (event.target === el.promoOverlay) {
        hidePromotion();
        clearSelection(true);
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      var target = event.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        if (event.key === 'Escape' && target === el.search) {
          el.search.value = '';
          applySearch();
          el.search.blur();
        }
        return;
      }

      if (el.promoOverlay && !el.promoOverlay.hidden) {
        if (event.key === 'Escape') {
          hidePromotion();
          clearSelection(true);
        }
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(ui.current - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goTo(ui.current + 1);
      } else if (event.key === 'Home') {
        event.preventDefault();
        goTo(0);
      } else if (event.key === 'End') {
        event.preventDefault();
        goTo(ui.history.length - 1);
      } else if (event.key === 'f' || event.key === 'F' || event.key === '\u0430' || event.key === '\u0410') {
        ui.flipped = !ui.flipped;
        renderBoard();
      } else if (event.key === '/') {
        event.preventDefault();
        el.search.focus();
      }
    });

    window.addEventListener('beforeunload', function () {
      if (ui.timer) clearInterval(ui.timer);
      if (ui.searchTimer) clearTimeout(ui.searchTimer);
    });
  }

  function init() {
    bindEvents();
    renderVolumeButtons();
    renderBoard();
    renderStatus();
    updateControls();

    loadOpeningsData()
      .then(startWithData)
      .catch(showDataError);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
