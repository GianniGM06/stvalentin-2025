/* ========================================
   Niveau 3 - 2048
   4x4, objectif tuile 8192, theme vert
   Slide animations + merge pulse
   ======================================== */

(function() {
  'use strict';

  var TARGET = 8192;
  var SIZE = 4;
  var ANIM_MS = 150;

  // Etat
  var grid;          // 4x4 de tile IDs (0 = vide)
  var tileMap;       // id -> {value, el}
  var nextId;
  var score;
  var bestScore;
  var gameOver;
  var won;
  var locked;        // bloque pendant animation
  var timer;
  var lastEncIdx;

  // DOM
  var container;
  var boardEl;

  var ENCOURAGEMENTS = [
    {value: 256,  msg: 'Je pense que j\aurais pu le faire\u2026'},
    {value: 512,  msg: 'Les tuiles s\'assemblent.'},
    {value: 1024, msg: 'On entre dans le vif du sujet\u2026'},
    {value: 2048, msg: 'Vas\'y montre moi comment on fait.'},
    {value: 4096, msg: 'Ok imagine que t\'es en cours là.'},
    {value: 6144, msg: 'Si près du but. Le cours est bientôt fini.'}
  ];

  // ===== INIT =====

  function init() {
    if (!SaveSystem.isLevelAvailable(3)) {
      window.location.href = 'index.html';
      return;
    }
    if (SaveSystem.isLevelCompleted(3)) {
      showCompletedState();
      return;
    }

    container = document.getElementById('tiles-container');
    boardEl = document.getElementById('board');

    renderBgGrid();
    startNewGame();

    document.getElementById('restart-btn').addEventListener('click', startNewGame);
    setupControls();

    var timerEl = document.getElementById('timer');
    timer = Utils.createTimer(timerEl);
    timer.start();
  }

  function renderBgGrid() {
    var bg = document.getElementById('grid-bg');
    if (!bg) return;
    bg.innerHTML = '';
    for (var i = 0; i < SIZE * SIZE; i++) {
      var cell = document.createElement('div');
      cell.className = 'g2048-bg-cell';
      bg.appendChild(cell);
    }
  }

  function startNewGame() {
    grid = [];
    for (var r = 0; r < SIZE; r++) {
      grid[r] = [];
      for (var c = 0; c < SIZE; c++) {
        grid[r][c] = 0;
      }
    }
    tileMap = {};
    nextId = 1;
    score = 0;
    gameOver = false;
    won = false;
    locked = false;
    lastEncIdx = -1;
    bestScore = loadBest();

    if (container) container.innerHTML = '';
    updateScoreDisplay();

    var msg = document.getElementById('game-message');
    if (msg) msg.style.display = 'none';

    addRandomTile();
    addRandomTile();
  }

  // ===== GESTION DES TUILES =====

  function cellLeft(c) { return (2 + c * 24.5) + '%'; }
  function cellTop(r)  { return (2 + r * 24.5) + '%'; }

  function createTile(value, r, c, animate) {
    var id = nextId++;
    var el = document.createElement('div');
    el.className = 'g2048-tile tile-v' + value;
    if (animate) el.classList.add('tile-new');
    el.textContent = value;
    el.style.left = cellLeft(c);
    el.style.top = cellTop(r);
    container.appendChild(el);
    tileMap[id] = {value: value, el: el};
    grid[r][c] = id;
    if (animate) {
      setTimeout(function() { el.classList.remove('tile-new'); }, 250);
    }
    return id;
  }

  function slideTile(id, r, c) {
    var t = tileMap[id];
    if (!t) return;
    t.el.style.left = cellLeft(c);
    t.el.style.top = cellTop(r);
  }

  function removeTileEl(id) {
    if (tileMap[id]) {
      tileMap[id].el.remove();
      delete tileMap[id];
    }
  }

  function upgradeTile(id, newValue) {
    var t = tileMap[id];
    if (!t) return;
    t.value = newValue;
    t.el.textContent = newValue;
    t.el.className = 'g2048-tile tile-v' + newValue + ' tile-merged';
    setTimeout(function() { t.el.classList.remove('tile-merged'); }, 250);
  }

  // ===== TUILE ALEATOIRE =====

  function addRandomTile() {
    var empty = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) empty.push({r: r, c: c});
      }
    }
    if (empty.length === 0) return;
    var cell = empty[Math.floor(Math.random() * empty.length)];
    var value = Math.random() < 0.9 ? 2 : 4;
    createTile(value, cell.r, cell.c, true);
  }

  // ===== LOGIQUE DE DEPLACEMENT =====

  /**
   * Traite une ligne de 4 IDs (glissement vers index 0).
   * Retourne {line, merges, changed}.
   */
  function processLine(ids) {
    var items = [];
    for (var i = 0; i < SIZE; i++) {
      if (ids[i] !== 0) items.push(ids[i]);
    }

    var result = [];
    var merges = [];
    var i = 0;

    while (i < items.length) {
      if (i + 1 < items.length && tileMap[items[i]].value === tileMap[items[i + 1]].value) {
        merges.push({
          survivor: items[i],
          consumed: items[i + 1],
          newValue: tileMap[items[i]].value * 2
        });
        result.push(items[i]);
        i += 2;
      } else {
        result.push(items[i]);
        i++;
      }
    }

    while (result.length < SIZE) result.push(0);

    var changed = false;
    for (var j = 0; j < SIZE; j++) {
      if (result[j] !== ids[j]) changed = true;
    }

    return {line: result, merges: merges, changed: changed};
  }

  function doMove(dir) {
    if (locked || gameOver) return false;

    var allMerges = [];
    var changed = false;
    var newGrid = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];

    for (var i = 0; i < SIZE; i++) {
      var line;

      if (dir === 'left') {
        line = [grid[i][0], grid[i][1], grid[i][2], grid[i][3]];
      } else if (dir === 'right') {
        line = [grid[i][3], grid[i][2], grid[i][1], grid[i][0]];
      } else if (dir === 'up') {
        line = [grid[0][i], grid[1][i], grid[2][i], grid[3][i]];
      } else {
        line = [grid[3][i], grid[2][i], grid[1][i], grid[0][i]];
      }

      var res = processLine(line);
      if (res.changed) changed = true;
      allMerges = allMerges.concat(res.merges);

      for (var j = 0; j < SIZE; j++) {
        var r, c;
        if (dir === 'left')       { r = i; c = j; }
        else if (dir === 'right') { r = i; c = SIZE - 1 - j; }
        else if (dir === 'up')    { r = j; c = i; }
        else                      { r = SIZE - 1 - j; c = i; }
        newGrid[r][c] = res.line[j];
      }
    }

    if (!changed) return false;

    locked = true;
    grid = newGrid;

    // Glisser les tuiles survivantes vers leur nouvelle position
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (grid[r][c] !== 0) {
          slideTile(grid[r][c], r, c);
        }
      }
    }

    // Glisser les tuiles consommees vers la position de fusion
    allMerges.forEach(function(m) {
      for (var r = 0; r < SIZE; r++) {
        for (var c = 0; c < SIZE; c++) {
          if (grid[r][c] === m.survivor) {
            slideTile(m.consumed, r, c);
            tileMap[m.consumed].el.style.zIndex = '0';
            tileMap[m.survivor].el.style.zIndex = '2';
            return;
          }
        }
      }
    });

    // Apres l'animation : fusions, score, nouvelle tuile
    setTimeout(function() {
      var addedScore = 0;
      allMerges.forEach(function(m) {
        removeTileEl(m.consumed);
        upgradeTile(m.survivor, m.newValue);
        addedScore += m.newValue;
      });

      score += addedScore;
      if (score > bestScore) {
        bestScore = score;
        saveBest(bestScore);
      }
      updateScoreDisplay();

      addRandomTile();

      if (!won) {
        checkWin();
      }

      if (!gameOver && isGameOver()) {
        onLoss();
      }

      checkEncouragements();

      locked = false;
    }, ANIM_MS);

    return true;
  }

  // ===== VICTOIRE / DEFAITE =====

  function checkWin() {
    for (var id in tileMap) {
      if (tileMap[id].value >= TARGET) {
        onWin();
        return;
      }
    }
  }

  function onWin() {
    won = true;
    gameOver = true;

    if (timer) timer.stop();
    var time = timer ? timer.getTime() : 0;
    SaveSystem.completeLevel(3, {time: time, score: score});
    SaveSystem.updateTime(3, time);

    Utils.showEncouragement('Magistral. La tuile 8192.');

    setTimeout(function() {
      Utils.openModal('victory-modal');
    }, 800);
  }

  function onLoss() {
    gameOver = true;
    Utils.showEncouragement('Plus de mouvements. Mais tu peux recommencer.');

    var msg = document.getElementById('game-message');
    if (msg) {
      document.getElementById('message-text').textContent = 'Plus de mouvements possibles.';
      document.getElementById('message-btn').textContent = 'Recommencer';
      document.getElementById('message-btn').onclick = startNewGame;
      msg.style.display = 'block';
    }
  }

  function isGameOver() {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (grid[r][c] === 0) return false;
        var v = tileMap[grid[r][c]].value;
        if (c + 1 < SIZE && grid[r][c + 1] !== 0 && tileMap[grid[r][c + 1]].value === v) return false;
        if (r + 1 < SIZE && grid[r + 1][c] !== 0 && tileMap[grid[r + 1][c]].value === v) return false;
      }
    }
    return true;
  }

  // ===== ENCOURAGEMENTS =====

  function checkEncouragements() {
    var maxValue = 0;
    for (var id in tileMap) {
      if (tileMap[id].value > maxValue) maxValue = tileMap[id].value;
    }
    for (var i = ENCOURAGEMENTS.length - 1; i >= 0; i--) {
      if (maxValue >= ENCOURAGEMENTS[i].value && i > lastEncIdx) {
        lastEncIdx = i;
        Utils.showEncouragement(ENCOURAGEMENTS[i].msg);
        break;
      }
    }
  }

  // ===== SCORE =====

  function updateScoreDisplay() {
    var el = document.getElementById('score-display');
    if (el) el.textContent = score;
    var bestEl = document.getElementById('best-display');
    if (bestEl) bestEl.textContent = bestScore;
  }

  function loadBest() {
    var b = localStorage.getItem('stvalentin_2048_best');
    return b ? parseInt(b, 10) : 0;
  }

  function saveBest(s) {
    localStorage.setItem('stvalentin_2048_best', String(s));
  }

  // ===== CONTROLES =====

  function setupControls() {
    // Clavier
    document.addEventListener('keydown', function(e) {
      var dir;
      switch (e.key) {
        case 'ArrowLeft':  dir = 'left';  break;
        case 'ArrowRight': dir = 'right'; break;
        case 'ArrowUp':    dir = 'up';    break;
        case 'ArrowDown':  dir = 'down';  break;
        default: return;
      }
      e.preventDefault();
      doMove(dir);
    });

    // Swipe tactile
    var touchStartX = null, touchStartY = null;

    boardEl.addEventListener('touchstart', function(e) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, {passive: true});

    boardEl.addEventListener('touchend', function(e) {
      if (touchStartX === null || touchStartY === null) return;
      var dx = e.changedTouches[0].clientX - touchStartX;
      var dy = e.changedTouches[0].clientY - touchStartY;
      var absDx = Math.abs(dx), absDy = Math.abs(dy);

      touchStartX = null;
      touchStartY = null;

      if (Math.max(absDx, absDy) < 20) return;

      if (absDx > absDy) {
        doMove(dx > 0 ? 'right' : 'left');
      } else {
        doMove(dy > 0 ? 'down' : 'up');
      }
    }, {passive: true});
  }

  // ===== ETAT DEJA COMPLETE =====

  function showCompletedState() {
    var scoreBar = document.getElementById('score-bar');
    if (scoreBar) scoreBar.style.display = 'none';
    var board = document.getElementById('board');
    if (board) board.style.display = 'none';
    var hint = document.querySelector('.g2048-hint');
    if (hint) hint.style.display = 'none';

    var area = document.getElementById('game-area');
    if (area) {
      var msg = document.createElement('div');
      msg.style.cssText = 'text-align:center; margin-top:2rem;';
      msg.innerHTML = '<p style="color:var(--vert-fonce); font-family:var(--font-titre); font-size:1.2rem; font-style:italic;">Tuile 8192 deja atteinte.</p>' +
        '<div style="margin-top:1rem;">' +
        '<button class="btn-secondary" onclick="Utils.openModal(\'victory-modal\')">Revoir la surprise</button>' +
        '<br><br>' +
        '<button class="btn-primary" onclick="window.location.href=\'level4.html\'">Niveau suivant &rarr;</button>' +
        '</div>';
      area.appendChild(msg);
    }
  }

  // ===== DEMARRAGE =====

  document.addEventListener('DOMContentLoaded', init);

})();
