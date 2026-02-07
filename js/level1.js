/* ========================================
   Niveau 1 - Sudoku Narratif + Cipher

   Grille : Wikipedia Sudoku (30 indices, solution unique verifiee)
   8 cellules-lettres epelant M-O-R-A-S-H-O-N (anagramme de RASHOMON)
   Chiffre de Cesar decalage +5
   ======================================== */

(function() {
  'use strict';

  // ===== DONNEES =====

  const SOLUTION = [
    [5,3,4,6,7,8,9,1,2],
    [6,7,2,1,9,5,3,4,8],
    [1,9,8,3,4,2,5,6,7],
    [8,5,9,7,6,1,4,2,3],
    [4,2,6,8,5,3,7,9,1],
    [7,1,3,9,2,4,8,5,6],
    [9,6,1,5,3,7,2,8,4],
    [2,8,7,4,1,9,6,3,5],
    [3,4,5,2,8,6,1,7,9]
  ];

  // Cellules donnees (chiffres visibles) - cles "row,col"
  const GIVENS = new Set([
    '0,1','0,4',
    '1,0','1,3','1,4',
    '2,1','2,2','2,7',
    '3,0','3,8',
    '4,0','4,3','4,5','4,8',
    '5,4','5,8',
    '6,1','6,7',
    '7,3','7,4','7,5','7,8',
    '8,4','8,7'
  ]);

  // Cellules-lettres : position → lettre affichee
  // Ordre de lecture (haut-bas, gauche-droite) : C A P E S E
  const LETTERS = {
    '0,0': 'C', '1,5': 'A', '3,4': 'P',
    '5,0': 'E', '6,6': 'S', '8,8': 'E'
  };

  const LETTERS_ORDER = ['C','A','P','E','S','E'];
  const KEYWORD = 'ESCAPE';

  // Chiffre de Cesar (+5)
  const CIPHER_TEXT = 'WJSIJE-ATZX F 13M FZ 26 WZJ GWJLZJY 75011 UFWNX';
  const PLAIN_TEXT  = 'RENDEZ-VOUS A 13H AU 26 RUE BREGUET 75011 PARIS';

  // Messages d'encouragement contextuels
  const ENCOURAGEMENTS = [
    { threshold: 0.3, message: "Ok pas mal..." },
    { threshold: 0.5, message: "A mi-chemin. T'es trop belle (oui aucun rapport)." },
    { threshold: 0.75, message: "Plus que quelques cases..." },
    { threshold: 0.9, message: "Presque terminé." }
  ];

  // ===== ETAT =====

  let grid = Array.from({ length: 9 }, () => Array(9).fill(0));
  let selectedCell = null;
  let timer = null;
  let gameWon = false;
  let lastEncouragementIndex = -1;

  // ===== INITIALISATION =====

  function init() {
    if (!SaveSystem.isLevelAvailable(1)) {
      window.location.href = 'index.html';
      return;
    }
    if (SaveSystem.isLevelCompleted(1)) {
      showCompletedState();
      return;
    }

    // Pre-remplir la grille
    for (const key of GIVENS) {
      const [r, c] = key.split(',').map(Number);
      grid[r][c] = SOLUTION[r][c];
    }
    for (const key in LETTERS) {
      const [r, c] = key.split(',').map(Number);
      grid[r][c] = SOLUTION[r][c];
    }

    renderGrid();
    renderNumberPad();
    setupInput();

    const timerEl = document.getElementById('timer');
    timer = Utils.createTimer(timerEl);
    timer.start();
  }

  // ===== RENDU GRILLE =====

  function renderGrid() {
    const container = document.getElementById('sudoku-grid');
    if (!container) return;
    container.innerHTML = '';

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('div');
        cell.className = 'sudoku-cell';
        cell.dataset.row = r;
        cell.dataset.col = c;

        const key = `${r},${c}`;

        if (LETTERS[key]) {
          cell.classList.add('letter-cell', 'given');
          cell.innerHTML =
            `<span class="letter">${LETTERS[key]}</span>` +
            `<span class="cell-number">${SOLUTION[r][c]}</span>`;
        } else if (GIVENS.has(key)) {
          cell.classList.add('given');
          cell.textContent = SOLUTION[r][c];
        } else {
          cell.classList.add('empty');
        }

        cell.addEventListener('click', () => selectCell(r, c));
        container.appendChild(cell);
      }
    }
  }

  function renderNumberPad() {
    const pad = document.getElementById('number-pad');
    if (!pad) return;
    pad.innerHTML = '';

    for (let n = 1; n <= 9; n++) {
      const btn = document.createElement('button');
      btn.className = 'num-btn';
      btn.textContent = n;
      btn.addEventListener('click', () => placeNumber(n));
      pad.appendChild(btn);
    }

    const eraseBtn = document.createElement('button');
    eraseBtn.className = 'num-btn erase';
    eraseBtn.textContent = '\u2715';
    eraseBtn.addEventListener('click', () => placeNumber(0));
    pad.appendChild(eraseBtn);
  }

  // ===== SELECTION & SAISIE =====

  function selectCell(r, c) {
    if (gameWon) return;

    // Retirer selection precedente
    document.querySelectorAll('.sudoku-cell.selected, .sudoku-cell.highlighted')
      .forEach(el => el.classList.remove('selected', 'highlighted'));

    selectedCell = { r, c };

    const cell = getCellEl(r, c);
    if (cell) cell.classList.add('selected');

    // Surligner ligne, colonne, bloc
    highlightRelated(r, c);
  }

  function highlightRelated(r, c) {
    const boxR = Math.floor(r / 3) * 3;
    const boxC = Math.floor(c / 3) * 3;

    for (let i = 0; i < 9; i++) {
      // Ligne
      if (i !== c) addHighlight(r, i);
      // Colonne
      if (i !== r) addHighlight(i, c);
    }
    // Bloc
    for (let rr = boxR; rr < boxR + 3; rr++) {
      for (let cc = boxC; cc < boxC + 3; cc++) {
        if (rr !== r || cc !== c) addHighlight(rr, cc);
      }
    }
  }

  function addHighlight(r, c) {
    const el = getCellEl(r, c);
    if (el && !el.classList.contains('selected')) {
      el.classList.add('highlighted');
    }
  }

  function placeNumber(n) {
    if (!selectedCell || gameWon) return;
    const { r, c } = selectedCell;
    const key = `${r},${c}`;

    // Ne pas modifier les cellules fixes
    if (GIVENS.has(key) || LETTERS[key]) return;

    grid[r][c] = n;
    updateCellDisplay(r, c);
    checkConflicts();
    checkEncouragements();
  }

  function updateCellDisplay(r, c) {
    const cell = getCellEl(r, c);
    if (!cell) return;
    const val = grid[r][c];
    cell.textContent = val || '';
    cell.classList.toggle('user-input', val > 0);
  }

  function getCellEl(r, c) {
    return document.querySelector(`.sudoku-cell[data-row="${r}"][data-col="${c}"]`);
  }

  // ===== CLAVIER =====

  function setupInput() {
    document.addEventListener('keydown', handleKeydown);

    const verifyBtn = document.getElementById('verify-btn');
    if (verifyBtn) verifyBtn.addEventListener('click', verifySolution);
  }

  function handleKeydown(e) {
    if (gameWon) return;

    // Saisie chiffre
    if (e.key >= '1' && e.key <= '9') {
      if (selectedCell) placeNumber(parseInt(e.key));
      return;
    }

    if (e.key === 'Backspace' || e.key === 'Delete') {
      if (selectedCell) placeNumber(0);
      e.preventDefault();
      return;
    }

    // Navigation fleches
    if (!selectedCell) return;
    const { r, c } = selectedCell;

    switch (e.key) {
      case 'ArrowUp':    if (r > 0) selectCell(r - 1, c); e.preventDefault(); break;
      case 'ArrowDown':  if (r < 8) selectCell(r + 1, c); e.preventDefault(); break;
      case 'ArrowLeft':  if (c > 0) selectCell(r, c - 1); e.preventDefault(); break;
      case 'ArrowRight': if (c < 8) selectCell(r, c + 1); e.preventDefault(); break;
    }
  }

  // ===== DETECTION DES CONFLITS =====

  function checkConflicts() {
    document.querySelectorAll('.sudoku-cell.conflict')
      .forEach(el => el.classList.remove('conflict'));

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] === 0) continue;
        if (hasConflict(r, c)) {
          const cell = getCellEl(r, c);
          if (cell && !cell.classList.contains('given')) {
            cell.classList.add('conflict');
          }
        }
      }
    }
  }

  function hasConflict(r, c) {
    const val = grid[r][c];
    if (val === 0) return false;

    // Ligne
    for (let cc = 0; cc < 9; cc++) {
      if (cc !== c && grid[r][cc] === val) return true;
    }
    // Colonne
    for (let rr = 0; rr < 9; rr++) {
      if (rr !== r && grid[rr][c] === val) return true;
    }
    // Bloc 3x3
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let rr = br; rr < br + 3; rr++) {
      for (let cc = bc; cc < bc + 3; cc++) {
        if ((rr !== r || cc !== c) && grid[rr][cc] === val) return true;
      }
    }
    return false;
  }

  // ===== ENCOURAGEMENTS =====

  function checkEncouragements() {
    let filled = 0;
    let total = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const key = `${r},${c}`;
        if (!GIVENS.has(key) && !LETTERS[key]) {
          total++;
          if (grid[r][c] > 0) filled++;
        }
      }
    }

    const ratio = filled / total;
    for (let i = ENCOURAGEMENTS.length - 1; i >= 0; i--) {
      if (ratio >= ENCOURAGEMENTS[i].threshold && i > lastEncouragementIndex) {
        lastEncouragementIndex = i;
        Utils.showEncouragement(ENCOURAGEMENTS[i].message);
        break;
      }
    }
  }

  // ===== VERIFICATION SOLUTION =====

  function verifySolution() {
    // Verifier que tout est rempli
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] === 0) {
          Utils.showEncouragement('Quelques cases attendent encore...');
          return;
        }
      }
    }

    // Verifier la solution
    let correct = true;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (grid[r][c] !== SOLUTION[r][c]) {
          correct = false;
          break;
        }
      }
      if (!correct) break;
    }

    if (correct) {
      onSudokuSolved();
    } else {
      Utils.showEncouragement('Presque... Quelques chiffres ne sont pas a leur place.');
      const gridEl = document.getElementById('sudoku-grid');
      if (gridEl) {
        gridEl.classList.add('shake');
        setTimeout(() => gridEl.classList.remove('shake'), 400);
      }
    }
  }

  // ===== TRANSITIONS ENTRE ETAPES =====

  function onSudokuSolved() {
    gameWon = true;

    // Celebration : toutes les cellules passent en vert
    document.querySelectorAll('.sudoku-cell').forEach((cell, i) => {
      setTimeout(() => cell.classList.add('celebrating'), i * 12);
    });

    Utils.showEncouragement('Parfait. La grille est résolue.');

    // Apres la celebration, reveler l'etape 2
    setTimeout(() => {
      const sudokuStep = document.getElementById('step-sudoku');
      if (sudokuStep) sudokuStep.classList.add('faded');

      const keywordStep = document.getElementById('step-keyword');
      if (keywordStep) {
        keywordStep.classList.add('active');
        keywordStep.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      revealLetters();
    }, 2000);
  }

  function revealLetters() {
    const container = document.getElementById('letters-display');
    if (!container) return;
    container.innerHTML = '';

    LETTERS_ORDER.forEach((letter, i) => {
      const card = document.createElement('div');
      card.className = 'letter-card';
      card.textContent = letter;
      card.style.animationDelay = `${i * 0.18}s`;
      container.appendChild(card);
    });

    // Validation du mot-cle
    const input = document.getElementById('keyword-input');
    const btn = document.getElementById('keyword-btn');
    if (!input || !btn) return;

    function tryValidate() {
      validateKeyword(input.value);
    }

    btn.addEventListener('click', tryValidate);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tryValidate();
    });

    // Focus auto
    setTimeout(() => input.focus(), LETTERS_ORDER.length * 180 + 400);
  }

  function validateKeyword(value) {
    const clean = value.trim().toUpperCase();
    const feedback = document.getElementById('keyword-feedback');
    if (!feedback) return;

    if (clean === KEYWORD) {
      feedback.textContent = '';
      Utils.showEncouragement('ESCAPE... Exactement.');
      setTimeout(showCipherStep, 1000);
    } else if (clean.length === 0) {
      feedback.textContent = 'Entre le mot forme par ces lettres.';
    } else {
      feedback.textContent = 'Ce n\'est pas tout a fait ca... Essaie encore.';
    }
  }

  function showCipherStep() {
    const kwStep = document.getElementById('step-keyword');
    if (kwStep) kwStep.classList.add('faded');

    const cipherStep = document.getElementById('step-cipher');
    if (cipherStep) {
      cipherStep.classList.add('active');
      cipherStep.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const cipherTextEl = document.getElementById('cipher-text');
    if (cipherTextEl) cipherTextEl.textContent = CIPHER_TEXT;

    const decryptBtn = document.getElementById('decrypt-btn');
    if (decryptBtn) decryptBtn.addEventListener('click', decryptMessage);
  }

  function decryptMessage() {
    const decryptBtn = document.getElementById('decrypt-btn');
    if (decryptBtn) decryptBtn.style.display = 'none';

    // Fleche
    const arrowEl = document.createElement('div');
    arrowEl.className = 'cipher-arrow';
    arrowEl.textContent = '\u2193';

    const plainBlock = document.getElementById('plain-block');
    if (plainBlock && plainBlock.parentNode) {
      plainBlock.parentNode.insertBefore(arrowEl, plainBlock);
    }

    // Message dechiffre
    if (plainBlock) plainBlock.style.display = 'block';
    const plainTextEl = document.getElementById('plain-text');
    if (plainTextEl) plainTextEl.textContent = PLAIN_TEXT;

    Utils.showEncouragement('Le mystere est leve...');

    // Sauvegarder et afficher la victoire
    setTimeout(() => {
      if (timer) timer.stop();
      const time = timer ? timer.getTime() : 0;
      SaveSystem.completeLevel(1, { time: time });
      SaveSystem.updateTime(1, time);
      Utils.openModal('victory-modal');
    }, 2500);
  }

  // ===== ETAT DEJA COMPLETE =====

  function showCompletedState() {
    const area = document.getElementById('game-area');
    if (!area) return;
    area.innerHTML = `
      <div style="text-align:center; margin-top:2.5rem;">
        <p style="color: var(--vert-fonce); font-family: var(--font-titre); font-size:1.2rem; font-style:italic;">
          Ce mystere est deja resolu.
        </p>
        <div style="margin-top:1.5rem; display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap;">
          <button class="btn-secondary" onclick="Utils.openModal('victory-modal')">Revoir la surprise</button>
          <button class="btn-primary" onclick="window.location.href='level2.html'">Niveau suivant \u2192</button>
        </div>
      </div>
    `;
  }

  // ===== DEMARRAGE =====

  document.addEventListener('DOMContentLoaded', init);

})();
