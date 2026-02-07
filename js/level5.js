/* ========================================
   Niveau 5 - Mots Croises
   20 mots romantiques dans une grille,
   message cache : AU FOND DU PLACARD A JEUX
   ======================================== */

(function() {
  'use strict';

  var ROWS = 20;
  var COLS = 14;

  var WORDS = [
    // Horizontalement
    {word:'TENDRESSE', clue:'Douceur affectueuse',               dir:'a', row:2,  col:0,  num:2,  msgIdx:14, mark:3},
    {word:'PARFUM',    clue:'Il embaume et laisse un souvenir',   dir:'a', row:3,  col:8,  num:4,  msgIdx:2,  mark:3},
    {word:'ESCAPADE',  clue:'Petite fugue romantique',            dir:'a', row:5,  col:0,  num:7,  msgIdx:12, mark:3},
    {word:'DOUX',      clue:'Comme un murmure amoureux',          dir:'a', row:7,  col:10, num:8,  msgIdx:18, mark:2},
    {word:'COMPLICE',  clue:'Partenaire de toutes les aventures', dir:'a', row:9,  col:0,  num:11, msgIdx:11, mark:0},
    {word:'FONDUE',    clue:'Plat convivial, ideal a deux',       dir:'a', row:11, col:8,  num:13, msgIdx:7,  mark:4},
    {word:'PASSION',   clue:'Sentiment intense et devorant',      dir:'a', row:12, col:2,  num:14, msgIdx:4,  mark:6},
    {word:'BAISER',    clue:'Il se donne sur les levres',         dir:'a', row:14, col:7,  num:16, msgIdx:15, mark:1},
    {word:'CHARME',    clue:'Ce qui rend quelqu\'un irresistible',dir:'a', row:15, col:0,  num:17, msgIdx:0,  mark:2},
    {word:'CARESSE',   clue:'Geste tendre sur la peau',           dir:'a', row:19, col:0,  num:19, msgIdx:10, mark:1},
    // Verticalement
    {word:'FLEUR',     clue:'Rose, tulipe ou marguerite',         dir:'d', row:0,  col:5,  num:1,  msgIdx:9,  mark:1},
    {word:'JALOUX',    clue:'Qui ne veut pas partager l\'etre aime', dir:'d', row:2, col:9, num:3,  msgIdx:16, mark:0},
    {word:'DESIR',     clue:'Envie irresistible de l\'autre',     dir:'d', row:4,  col:7,  num:5,  msgIdx:5,  mark:0},
    {word:'JEUX',      clue:'On y joue pour s\'amuser',           dir:'d', row:4,  col:13, num:6,  msgIdx:19, mark:3},
    {word:'PLAISIR',   clue:'Ce que procure un moment a deux',    dir:'d', row:8,  col:4,  num:9,  msgIdx:8,  mark:0},
    {word:'COEUR',     clue:'Organe des sentiments',              dir:'d', row:8,  col:12, num:10, msgIdx:3,  mark:1},
    {word:'CADEAU',    clue:'On l\'emballe avec amour',           dir:'d', row:9,  col:0,  num:11, msgIdx:6,  mark:2},
    {word:'REVE',      clue:'On le fait les yeux fermes',         dir:'d', row:10, col:13, num:12, msgIdx:17, mark:1},
    {word:'BIJOU',     clue:'Ornement precieux qu\'on offre',     dir:'d', row:13, col:9,  num:15, msgIdx:1,  mark:4},
    {word:'AMOUR',     clue:'Le plus beau des sentiments',        dir:'d', row:15, col:2,  num:18, msgIdx:13, mark:4}
  ];

  var MSG_SPACES = [1, 5, 7, 14, 15];
  var MSG_LEN = 20;

  // State
  var grid;        // grid[r][c] = null | {letter, wordIds, num, msgMark}
  var inputs;      // inputs[r][c] = DOM input | null
  var solved;      // boolean per word
  var activeWord;  // current word index
  var activeDir;   // 'a' or 'd'
  var lastClickR, lastClickC;
  var timer;
  var lastEncIdx;

  var ENCOURAGEMENTS = [
    {count: 5,  msg: 'Cinq mots trouvés\u2026'},
    {count: 10, msg: 'La moitié'},
    {count: 15, msg: 'Plus que quelques mots\u2026'},
    {count: 19, msg: 'Dernier mot !'}
  ];

  function normalize(str) {
    return str.toUpperCase()
      .replace(/[\u00C0\u00C2\u00C4\u00C3]/g, 'A')
      .replace(/[\u00C9\u00C8\u00CA\u00CB]/g, 'E')
      .replace(/[\u00CE\u00CF\u00CC]/g, 'I')
      .replace(/[\u00D4\u00D6\u00D2]/g, 'O')
      .replace(/[\u00D9\u00DB\u00DC\u00DA]/g, 'U')
      .replace(/\u00C7/g, 'C');
  }

  // Row, col of position i in word wi
  function cellRC(wi, pos) {
    var w = WORDS[wi];
    if (w.dir === 'a') return [w.row, w.col + pos];
    return [w.row + pos, w.col];
  }

  // Position of (r,c) within word wi
  function posInWord(wi, r, c) {
    var w = WORDS[wi];
    if (w.dir === 'a') return c - w.col;
    return r - w.row;
  }

  // Is this cell locked (part of a solved word)?
  function isLocked(r, c) {
    var cell = grid[r][c];
    if (!cell) return true;
    for (var i = 0; i < cell.wordIds.length; i++) {
      if (solved[cell.wordIds[i]]) return true;
    }
    return false;
  }

  // Find best unsolved word at (r,c) preferring given direction
  function findWord(r, c, dir) {
    var cell = grid[r][c];
    if (!cell) return -1;
    // Prefer given direction
    for (var i = 0; i < cell.wordIds.length; i++) {
      if (WORDS[cell.wordIds[i]].dir === dir && !solved[cell.wordIds[i]]) return cell.wordIds[i];
    }
    // Fallback: any unsolved
    for (var i = 0; i < cell.wordIds.length; i++) {
      if (!solved[cell.wordIds[i]]) return cell.wordIds[i];
    }
    return cell.wordIds.length > 0 ? cell.wordIds[0] : -1;
  }

  // ===== Init =====

  function init() {
    if (!SaveSystem.isLevelAvailable(5)) {
      window.location.href = 'index.html';
      return;
    }
    if (SaveSystem.isLevelCompleted(5)) {
      showCompletedState();
      return;
    }

    buildGridData();
    solved = new Array(WORDS.length).fill(false);
    activeWord = 0;
    activeDir = 'a';
    lastClickR = -1;
    lastClickC = -1;
    lastEncIdx = -1;

    renderGrid();
    renderClues();
    renderMessage();

    var timerEl = document.getElementById('timer');
    timer = Utils.createTimer(timerEl);
    timer.start();

    // Select first word
    highlightWord(0);
    var rc = cellRC(0, 0);
    if (inputs[rc[0]][rc[1]]) {
      setTimeout(function() { inputs[rc[0]][rc[1]].focus(); }, 100);
    }
  }

  function buildGridData() {
    grid = [];
    for (var r = 0; r < ROWS; r++) {
      grid[r] = [];
      for (var c = 0; c < COLS; c++) grid[r][c] = null;
    }
    for (var wi = 0; wi < WORDS.length; wi++) {
      var w = WORDS[wi];
      for (var i = 0; i < w.word.length; i++) {
        var rc = cellRC(wi, i);
        var r = rc[0], c = rc[1];
        if (!grid[r][c]) {
          grid[r][c] = {letter: w.word[i], wordIds: [], num: 0, msgMark: -1};
        }
        grid[r][c].wordIds.push(wi);
        if (i === 0 && grid[r][c].num === 0) grid[r][c].num = w.num;
        if (i === w.mark) grid[r][c].msgMark = w.msgIdx;
      }
    }
  }

  // ===== Rendering =====

  function renderGrid() {
    var container = document.getElementById('cw-grid');
    container.innerHTML = '';
    container.style.gridTemplateColumns = 'repeat(' + COLS + ', var(--cw-cell))';

    inputs = [];
    for (var r = 0; r < ROWS; r++) {
      inputs[r] = [];
      for (var c = 0; c < COLS; c++) {
        var div = document.createElement('div');
        var cell = grid[r][c];

        if (cell) {
          div.className = 'cw-cell cw-white';
          div.dataset.r = r;
          div.dataset.c = c;

          if (cell.num > 0) {
            var ns = document.createElement('span');
            ns.className = 'cw-num';
            ns.textContent = cell.num;
            div.appendChild(ns);
          }
          if (cell.msgMark >= 0) {
            div.classList.add('cw-marked');
          }

          var inp = document.createElement('input');
          inp.type = 'text';
          inp.maxLength = 1;
          inp.className = 'cw-input';
          inp.autocomplete = 'off';
          inp.autocapitalize = 'characters';
          inp.autocorrect = 'off';
          inp.spellcheck = false;
          inp.dataset.r = r;
          inp.dataset.c = c;
          inp.addEventListener('click', onClick);
          inp.addEventListener('focus', onFocus);
          inp.addEventListener('input', onInput);
          inp.addEventListener('keydown', onKeyDown);
          div.appendChild(inp);
          inputs[r][c] = inp;
        } else {
          div.className = 'cw-cell cw-black';
          inputs[r][c] = null;
        }
        container.appendChild(div);
      }
    }
  }

  function renderClues() {
    var acrossEl = document.getElementById('clues-across');
    var downEl = document.getElementById('clues-down');
    acrossEl.innerHTML = '';
    downEl.innerHTML = '';

    for (var i = 0; i < WORDS.length; i++) {
      var w = WORDS[i];
      var li = document.createElement('li');
      li.className = 'cw-clue-item';
      li.dataset.wi = i;
      li.innerHTML = '<strong>' + w.num + '.</strong> ' + w.clue;
      li.addEventListener('click', (function(idx) {
        return function() {
          activeDir = WORDS[idx].dir;
          highlightWord(idx);
          var rc = cellRC(idx, 0);
          if (inputs[rc[0]][rc[1]]) inputs[rc[0]][rc[1]].focus();
        };
      })(i));
      if (w.dir === 'a') acrossEl.appendChild(li);
      else downEl.appendChild(li);
    }
  }

  function renderMessage() {
    var display = document.getElementById('message-display');
    display.innerHTML = '';
    for (var i = 0; i < MSG_LEN; i++) {
      var box = document.createElement('span');
      box.className = 'cw-msg-letter';
      box.id = 'msg-' + i;
      box.textContent = '\u00A0';
      display.appendChild(box);
      if (MSG_SPACES.indexOf(i) !== -1) {
        var space = document.createElement('span');
        space.className = 'cw-msg-space';
        display.appendChild(space);
      }
    }
  }

  // ===== Highlighting =====

  function highlightWord(wi) {
    // Clear previous
    var prev = document.querySelectorAll('.cw-highlight');
    for (var i = 0; i < prev.length; i++) prev[i].classList.remove('cw-highlight');
    var ac = document.querySelector('.cw-clue-active');
    if (ac) ac.classList.remove('cw-clue-active');

    activeWord = wi;
    var w = WORDS[wi];

    // Highlight cells of this word
    for (var i = 0; i < w.word.length; i++) {
      var rc = cellRC(wi, i);
      if (inputs[rc[0]][rc[1]]) inputs[rc[0]][rc[1]].parentElement.classList.add('cw-highlight');
    }

    // Highlight clue
    var clueEl = document.querySelector('.cw-clue-item[data-wi="' + wi + '"]');
    if (clueEl) {
      clueEl.classList.add('cw-clue-active');
      clueEl.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    }
  }

  // ===== Events =====

  function onClick(e) {
    var r = parseInt(e.target.dataset.r);
    var c = parseInt(e.target.dataset.c);
    var cell = grid[r][c];
    if (!cell) return;

    // Toggle direction if clicking same cell again at intersection
    if (r === lastClickR && c === lastClickC && cell.wordIds.length > 1) {
      activeDir = activeDir === 'a' ? 'd' : 'a';
    }
    lastClickR = r;
    lastClickC = c;

    var wi = findWord(r, c, activeDir);
    if (wi >= 0) {
      activeDir = WORDS[wi].dir;
      highlightWord(wi);
    }
  }

  function onFocus(e) {
    // Update cursor visual
    var prev = document.querySelectorAll('.cw-cursor');
    for (var i = 0; i < prev.length; i++) prev[i].classList.remove('cw-cursor');
    e.target.parentElement.classList.add('cw-cursor');
  }

  function onInput(e) {
    var inp = e.target;
    var r = parseInt(inp.dataset.r);
    var c = parseInt(inp.dataset.c);

    if (isLocked(r, c)) {
      inp.value = grid[r][c].letter;
      return;
    }

    var val = normalize(inp.value).replace(/[^A-Z]/g, '');
    inp.value = val.slice(-1);

    if (inp.value.length === 1 && activeWord >= 0) {
      var pos = posInWord(activeWord, r, c);
      advanceInWord(activeWord, pos);
      checkWord(activeWord);
    }
  }

  function onKeyDown(e) {
    var inp = e.target;
    var r = parseInt(inp.dataset.r);
    var c = parseInt(inp.dataset.c);

    if (e.key === 'Backspace') {
      if (isLocked(r, c)) { e.preventDefault(); return; }
      if (inp.value === '' && activeWord >= 0) {
        e.preventDefault();
        var pos = posInWord(activeWord, r, c);
        retreatInWord(activeWord, pos);
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      var dir = e.shiftKey ? -1 : 1;
      for (var i = 1; i <= WORDS.length; i++) {
        var idx = (activeWord + i * dir + WORDS.length) % WORDS.length;
        if (!solved[idx]) {
          activeDir = WORDS[idx].dir;
          highlightWord(idx);
          var rc = cellRC(idx, 0);
          if (inputs[rc[0]][rc[1]]) inputs[rc[0]][rc[1]].focus();
          break;
        }
      }
    } else if (e.key === 'Enter') {
      if (activeWord >= 0) checkWord(activeWord);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      if (activeWord >= 0 && WORDS[activeWord].dir === 'a') {
        var pos = posInWord(activeWord, r, c);
        var np = e.key === 'ArrowRight' ? pos + 1 : pos - 1;
        if (np >= 0 && np < WORDS[activeWord].word.length) {
          var nrc = cellRC(activeWord, np);
          if (inputs[nrc[0]][nrc[1]]) inputs[nrc[0]][nrc[1]].focus();
        }
      } else {
        // Try switching to across word
        var wi = findWord(r, c, 'a');
        if (wi >= 0 && WORDS[wi].dir === 'a') {
          activeDir = 'a';
          highlightWord(wi);
        }
      }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (activeWord >= 0 && WORDS[activeWord].dir === 'd') {
        var pos = posInWord(activeWord, r, c);
        var np = e.key === 'ArrowDown' ? pos + 1 : pos - 1;
        if (np >= 0 && np < WORDS[activeWord].word.length) {
          var nrc = cellRC(activeWord, np);
          if (inputs[nrc[0]][nrc[1]]) inputs[nrc[0]][nrc[1]].focus();
        }
      } else {
        // Try switching to down word
        var wi = findWord(r, c, 'd');
        if (wi >= 0 && WORDS[wi].dir === 'd') {
          activeDir = 'd';
          highlightWord(wi);
        }
      }
    } else if (e.key.length === 1 && /[a-zA-Z\u00C0-\u00FF]/.test(e.key)) {
      if (isLocked(r, c)) {
        e.preventDefault();
        if (activeWord >= 0) {
          advanceInWord(activeWord, posInWord(activeWord, r, c));
        }
      }
    }
  }

  function advanceInWord(wi, fromPos) {
    var w = WORDS[wi];
    for (var i = fromPos + 1; i < w.word.length; i++) {
      var rc = cellRC(wi, i);
      if (!isLocked(rc[0], rc[1])) {
        if (inputs[rc[0]][rc[1]]) inputs[rc[0]][rc[1]].focus();
        return;
      }
    }
  }

  function retreatInWord(wi, fromPos) {
    var w = WORDS[wi];
    for (var i = fromPos - 1; i >= 0; i--) {
      var rc = cellRC(wi, i);
      if (!isLocked(rc[0], rc[1])) {
        var inp = inputs[rc[0]][rc[1]];
        if (inp) {
          inp.value = '';
          inp.focus();
        }
        return;
      }
    }
  }

  // ===== Checking =====

  function checkWord(wi) {
    if (solved[wi]) return;
    var w = WORDS[wi];
    var answer = '';
    for (var i = 0; i < w.word.length; i++) {
      var rc = cellRC(wi, i);
      var inp = inputs[rc[0]][rc[1]];
      var letter = inp ? inp.value : '';
      if (!letter && isLocked(rc[0], rc[1])) letter = grid[rc[0]][rc[1]].letter;
      answer += letter;
    }
    if (answer.length < w.word.length) return;
    if (answer === w.word) {
      onCorrect(wi);
    } else {
      onWrong(wi);
    }
  }

  function onCorrect(wi) {
    var w = WORDS[wi];
    solved[wi] = true;

    // Lock cells
    for (var i = 0; i < w.word.length; i++) {
      var rc = cellRC(wi, i);
      var inp = inputs[rc[0]][rc[1]];
      if (inp) {
        inp.value = w.word[i];
        inp.parentElement.classList.add('cw-solved');
        // Disable only if all words at this cell are solved
        var cell = grid[rc[0]][rc[1]];
        var allDone = true;
        for (var j = 0; j < cell.wordIds.length; j++) {
          if (!solved[cell.wordIds[j]]) { allDone = false; break; }
        }
        if (allDone) inp.readOnly = true;
      }
    }

    // Mark clue
    var clueEl = document.querySelector('.cw-clue-item[data-wi="' + wi + '"]');
    if (clueEl) clueEl.classList.add('cw-clue-solved');

    // Reveal message letter
    var markRC = cellRC(wi, w.mark);
    var msgBox = document.getElementById('msg-' + w.msgIdx);
    if (msgBox) {
      msgBox.textContent = grid[markRC[0]][markRC[1]].letter;
      msgBox.classList.add('cw-msg-revealed');
    }

    // Count & encourage
    var count = 0;
    for (var i = 0; i < WORDS.length; i++) { if (solved[i]) count++; }
    checkEncouragements(count);

    if (count === WORDS.length) {
      onWin();
    } else {
      // Move to next unsolved word
      for (var i = 1; i <= WORDS.length; i++) {
        var idx = (wi + i) % WORDS.length;
        if (!solved[idx]) {
          activeDir = WORDS[idx].dir;
          highlightWord(idx);
          var rc = cellRC(idx, 0);
          if (inputs[rc[0]][rc[1]]) inputs[rc[0]][rc[1]].focus();
          return;
        }
      }
    }
  }

  function onWrong(wi) {
    var w = WORDS[wi];
    for (var i = 0; i < w.word.length; i++) {
      var rc = cellRC(wi, i);
      var el = inputs[rc[0]][rc[1]];
      if (el) {
        el.parentElement.classList.add('cw-shake');
        (function(parent) {
          setTimeout(function() { parent.classList.remove('cw-shake'); }, 500);
        })(el.parentElement);
      }
    }
  }

  function checkEncouragements(count) {
    for (var i = ENCOURAGEMENTS.length - 1; i >= 0; i--) {
      if (count >= ENCOURAGEMENTS[i].count && i > lastEncIdx) {
        lastEncIdx = i;
        Utils.showEncouragement(ENCOURAGEMENTS[i].msg);
        break;
      }
    }
  }

  // ===== Victory =====

  function onWin() {
    if (timer) timer.stop();
    var time = timer ? timer.getTime() : 0;
    SaveSystem.completeLevel(5, {time: time});
    SaveSystem.updateTime(5, time);

    Utils.showEncouragement('Tous les mots trouves !');

    setTimeout(function() {
      Utils.openModal('victory-modal');
    }, 800);
  }

  // ===== Completed state =====

  function showCompletedState() {
    var gridEl = document.getElementById('cw-grid');
    if (gridEl) gridEl.style.display = 'none';
    var clues = document.querySelector('.cw-clues');
    if (clues) clues.style.display = 'none';
    var msgSection = document.getElementById('message-section');
    if (msgSection) msgSection.style.display = 'none';

    var area = document.getElementById('game-area');
    if (area) {
      var msg = document.createElement('div');
      msg.style.cssText = 'text-align:center; margin-top:2rem;';
      msg.innerHTML = '<p style="color:var(--vert-fonce); font-family:var(--font-titre); font-size:1.2rem; font-style:italic;">Message deja decouvert.</p>' +
        '<p style="margin-top:0.5rem; font-size:1.1rem; font-weight:700; color:var(--vert-tres-fonce);">AU FOND DU PLACARD A JEUX</p>' +
        '<div style="margin-top:1rem;">' +
        '<button class="btn-secondary" onclick="Utils.openModal(\'victory-modal\')">Revoir le message</button>' +
        '<br><br>' +
        '<button class="btn-primary" onclick="window.location.href=\'index.html\'">Retour a l\'accueil</button>' +
        '</div>';
      area.appendChild(msg);
    }
  }

  // ===== Start =====

  document.addEventListener('DOMContentLoaded', init);

})();
