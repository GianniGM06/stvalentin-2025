/* ========================================
   Niveau 2 - Demineur personnalise
   15x15, 40 mines, theme vert
   ======================================== */

(function() {
  'use strict';

  const ROWS = 15;
  const COLS = 15;
  const MINES = 40;
  const TOTAL_SAFE = ROWS * COLS - MINES;

  // Etat
  let board = [];
  let minesPlaced = false;
  let gameOver = false;
  let won = false;
  let flagCount = 0;
  let revealedCount = 0;
  let timer = null;
  let longPressTimer = null;
  let isLongPress = false;
  let lastEncIdx = -1;

  const ENCOURAGEMENTS = [
    { threshold: 0.25, message: 'Bonne intuition...' },
    { threshold: 0.5,  message: 'A mi-chemin !' },
    { threshold: 0.75, message: 'La fin approche...' },
    { threshold: 0.9,  message: 'Presque terminé. Pas de faux pas.' }
  ];

  // ===== INIT =====

  function init() {
    if (!SaveSystem.isLevelAvailable(2)) {
      window.location.href = 'index.html';
      return;
    }
    if (SaveSystem.isLevelCompleted(2)) {
      showCompletedState();
      return;
    }

    initBoard();
    renderGrid();
    updateCounter();

    document.getElementById('restart-btn').addEventListener('click', restart);

    const timerEl = document.getElementById('timer');
    timer = Utils.createTimer(timerEl);
    timer.start();
  }

  function initBoard() {
    board = [];
    for (let r = 0; r < ROWS; r++) {
      board[r] = [];
      for (let c = 0; c < COLS; c++) {
        board[r][c] = { mine: false, revealed: false, flagged: false, count: 0 };
      }
    }
    minesPlaced = false;
    gameOver = false;
    won = false;
    flagCount = 0;
    revealedCount = 0;
    lastEncIdx = -1;
  }

  function restart() {
    initBoard();
    renderGrid();
    updateCounter();
    var msg = document.getElementById('game-message');
    if (msg) msg.style.display = 'none';
  }

  // ===== PLACEMENT DES MINES =====

  function placeMines(safeR, safeC) {
    var safe = new Set();
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        var nr = safeR + dr, nc = safeC + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
          safe.add(nr * COLS + nc);
        }
      }
    }

    var placed = 0;
    while (placed < MINES) {
      var r = Math.floor(Math.random() * ROWS);
      var c = Math.floor(Math.random() * COLS);
      var idx = r * COLS + c;
      if (!safe.has(idx) && !board[r][c].mine) {
        board[r][c].mine = true;
        placed++;
      }
    }

    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (board[r][c].mine) continue;
        var count = 0;
        forNeighbors(r, c, function(nr, nc) {
          if (board[nr][nc].mine) count++;
        });
        board[r][c].count = count;
      }
    }

    minesPlaced = true;
  }

  function forNeighbors(r, c, fn) {
    for (var dr = -1; dr <= 1; dr++) {
      for (var dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        var nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
          fn(nr, nc);
        }
      }
    }
  }

  // ===== RENDU GRILLE =====

  function renderGrid() {
    var grid = document.getElementById('mine-grid');
    if (!grid) return;
    grid.innerHTML = '';

    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        (function(r, c) {
          var cell = document.createElement('div');
          cell.className = 'mine-cell';
          cell.dataset.r = r;
          cell.dataset.c = c;

          cell.addEventListener('click', function() {
            if (gameOver) return;
            revealCell(r, c);
          });

          cell.addEventListener('contextmenu', function(e) {
            e.preventDefault();
            if (gameOver) return;
            toggleFlag(r, c);
          });

          cell.addEventListener('touchstart', function() {
            isLongPress = false;
            longPressTimer = setTimeout(function() {
              isLongPress = true;
              if (!gameOver) toggleFlag(r, c);
            }, 400);
          }, { passive: true });

          cell.addEventListener('touchend', function(e) {
            clearTimeout(longPressTimer);
            if (!isLongPress && !gameOver) {
              revealCell(r, c);
            }
            e.preventDefault();
          });

          cell.addEventListener('touchmove', function() {
            clearTimeout(longPressTimer);
          }, { passive: true });

          grid.appendChild(cell);
        })(r, c);
      }
    }
  }

  function getCellEl(r, c) {
    return document.querySelector('.mine-cell[data-r="' + r + '"][data-c="' + c + '"]');
  }

  function updateCellView(r, c) {
    var cell = getCellEl(r, c);
    if (!cell) return;
    var data = board[r][c];

    cell.className = 'mine-cell';

    if (data.revealed) {
      cell.classList.add('revealed');
      if (data.mine) {
        cell.classList.add('mine-revealed');
        cell.textContent = '\uD83D\uDC9A';
      } else if (data.count > 0) {
        cell.classList.add('n' + data.count);
        cell.textContent = data.count;
      } else {
        cell.classList.add('empty');
        cell.textContent = '';
      }
    } else if (data.flagged) {
      cell.classList.add('flagged');
      cell.textContent = '\uD83D\uDEA9';
    } else {
      cell.textContent = '';
    }
  }

  function updateCounter() {
    var el = document.getElementById('mine-counter');
    if (el) el.textContent = '\uD83D\uDC9A \u00D7 ' + (MINES - flagCount);
  }

  // ===== ACTIONS =====

  function revealCell(r, c) {
    var data = board[r][c];
    if (data.revealed || data.flagged) return;

    if (!minesPlaced) {
      placeMines(r, c);
    }

    if (data.mine) {
      onLoss(r, c);
      return;
    }

    floodReveal(r, c);
    checkEncouragements();
    checkWin();
  }

  function floodReveal(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
    var data = board[r][c];
    if (data.revealed || data.flagged || data.mine) return;

    data.revealed = true;
    revealedCount++;
    updateCellView(r, c);

    if (data.count === 0) {
      forNeighbors(r, c, function(nr, nc) { floodReveal(nr, nc); });
    }
  }

  function toggleFlag(r, c) {
    var data = board[r][c];
    if (data.revealed) return;

    data.flagged = !data.flagged;
    flagCount += data.flagged ? 1 : -1;
    updateCellView(r, c);
    updateCounter();
  }

  // ===== FIN DE PARTIE =====

  function onLoss(hitR, hitC) {
    gameOver = true;

    var hitCell = getCellEl(hitR, hitC);
    if (hitCell) {
      hitCell.classList.add('exploded');
      hitCell.textContent = '\uD83D\uDC94';
    }

    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (board[r][c].mine && !(r === hitR && c === hitC)) {
          board[r][c].revealed = true;
          updateCellView(r, c);
        }
      }
    }

    Utils.showEncouragement('Un faux pas... Mais tu peux recommencer.');

    var msg = document.getElementById('game-message');
    if (msg) {
      document.getElementById('message-text').textContent = 'Un coeur brisé. Tente a nouveau.';
      document.getElementById('message-btn').textContent = 'Recommencer';
      document.getElementById('message-btn').onclick = restart;
      msg.style.display = 'block';
    }
  }

  function checkWin() {
    if (revealedCount === TOTAL_SAFE) {
      onWin();
    }
  }

  function onWin() {
    gameOver = true;
    won = true;

    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (board[r][c].mine && !board[r][c].flagged) {
          board[r][c].flagged = true;
          flagCount++;
          updateCellView(r, c);
        }
      }
    }
    updateCounter();

    Utils.showEncouragement('Top. Pas une seule erreur.');

    if (timer) timer.stop();
    var time = timer ? timer.getTime() : 0;
    SaveSystem.completeLevel(2, { time: time });
    SaveSystem.updateTime(2, time);

    setTimeout(function() {
      document.getElementById('mine-stats').style.display = 'none';
      document.getElementById('mine-grid').style.opacity = '0.3';
      var hint = document.querySelector('.mine-hint');
      if (hint) hint.style.display = 'none';
      var optSection = document.getElementById('options-section');
      if (optSection) {
        optSection.style.display = 'block';
        optSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 1500);
  }

  // ===== ENCOURAGEMENTS =====

  function checkEncouragements() {
    var ratio = revealedCount / TOTAL_SAFE;
    for (var i = ENCOURAGEMENTS.length - 1; i >= 0; i--) {
      if (ratio >= ENCOURAGEMENTS[i].threshold && i > lastEncIdx) {
        lastEncIdx = i;
        Utils.showEncouragement(ENCOURAGEMENTS[i].message);
        break;
      }
    }
  }

  // ===== OPTIONS =====

  function setupOptions() {
    document.querySelectorAll('.option-tile').forEach(function(tile) {
      tile.addEventListener('click', function() {
        var opt = tile.dataset.option;
        Utils.openModal('modal-' + opt);
      });
    });

    document.querySelectorAll('.choice-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var choice = btn.dataset.choice;
        SaveSystem.saveChoice(2, choice);
        Utils.closeModal('modal-' + choice);
        Utils.showEncouragement('Note. Hate d\'y etre.');
      });
    });

    document.querySelectorAll('.modal-back-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var modal = btn.closest('.modal-overlay');
        if (modal) modal.classList.remove('active');
        document.body.style.overflow = '';
      });
    });
  }

  // ===== ETAT DEJA COMPLETE =====

  function showCompletedState() {
    var stats = document.getElementById('mine-stats');
    if (stats) stats.style.display = 'none';
    var grid = document.getElementById('mine-grid');
    if (grid) grid.style.display = 'none';
    var hint = document.querySelector('.mine-hint');
    if (hint) hint.style.display = 'none';

    var optSection = document.getElementById('options-section');
    if (optSection) optSection.style.display = 'block';

    var area = document.getElementById('game-area');
    if (area && optSection) {
      var msg = document.createElement('div');
      msg.style.cssText = 'text-align:center; margin-bottom:1rem;';
      msg.innerHTML = '<p style="color:var(--vert-fonce); font-family:var(--font-titre); font-size:1.2rem; font-style:italic;">Terrain deja demine.</p>';
      area.insertBefore(msg, optSection);
    }

    setupOptions();
  }

  // ===== DEMARRAGE =====

  document.addEventListener('DOMContentLoaded', function() {
    init();
    setupOptions();
  });

})();
