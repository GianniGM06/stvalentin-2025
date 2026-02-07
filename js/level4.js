/* ========================================
   Niveau 4 - Klondike Solitaire
   52 cartes, tirage 3 par defaut
   Apres 3 defaites -> propose tirage 1
   ======================================== */

(function() {
  'use strict';

  // --- Constantes ---
  var SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
  var SUIT_SYMBOLS = {hearts: '\u2665', diamonds: '\u2666', clubs: '\u2663', spades: '\u2660'};
  var SUIT_COLORS = {hearts: 'red', diamonds: 'red', clubs: 'black', spades: 'black'};
  var RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  var LOSS_THRESHOLD = 3;
  var LS_LOSSES = 'stvalentin_sol_losses';
  var LS_MODE = 'stvalentin_sol_mode';

  // --- Etat ---
  var drawCount = 3;
  var maxRecycles = Infinity; // draw-3 = illimite, draw-1 = 2
  var recycleCount = 0;
  var stock = [];
  var waste = [];
  var foundations = [[], [], [], []];
  var tableau = [[], [], [], [], [], [], []];
  var selected = null; // {source, index, cardIdx}
  var gameOver = false;
  var timer = null;
  var lastEncIdx = -1;
  var lossCount = 0;

  var ENCOURAGEMENTS = [
    {count: 10, msg: 'Je connais même pas les règles\u2026'},
    {count: 24, msg: 'Presque la moitié. Je crois'},
    {count: 36, msg: 'Normalement t\'as presque gagné\u2026'},
    {count: 46, msg: 'SHEEESH (je sais pas, je connais toujours pas les règles'}
  ];

  // --- Deck ---

  function createDeck() {
    var deck = [];
    for (var s = 0; s < 4; s++) {
      for (var r = 0; r < 13; r++) {
        deck.push({suit: SUITS[s], rank: r, faceUp: false});
      }
    }
    return deck;
  }

  function shuffleDeck(deck) {
    for (var i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
    }
    return deck;
  }

  // --- Init ---

  function init() {
    if (!SaveSystem.isLevelAvailable(4)) {
      window.location.href = 'index.html';
      return;
    }
    if (SaveSystem.isLevelCompleted(4)) {
      showCompletedState();
      return;
    }

    loadSettings();
    startNewGame();

    document.getElementById('restart-btn').addEventListener('click', startNewGame);
    document.getElementById('easy-yes').addEventListener('click', function() {
      switchToEasyMode();
    });
    document.getElementById('easy-no').addEventListener('click', function() {
      document.getElementById('easy-offer').style.display = 'none';
    });

    var timerEl = document.getElementById('timer');
    timer = Utils.createTimer(timerEl);
    timer.start();
  }

  function loadSettings() {
    try {
      var losses = parseInt(localStorage.getItem(LS_LOSSES), 10);
      lossCount = isNaN(losses) ? 0 : losses;
      var mode = localStorage.getItem(LS_MODE);
      if (mode === 'draw1') {
        drawCount = 1;
        maxRecycles = 2;
      } else {
        drawCount = 3;
        maxRecycles = Infinity;
      }
    } catch(e) {
      lossCount = 0;
      drawCount = 3;
      maxRecycles = Infinity;
    }
  }

  function switchToEasyMode() {
    drawCount = 1;
    maxRecycles = 2;
    try { localStorage.setItem(LS_MODE, 'draw1'); } catch(e) {}
    document.getElementById('easy-offer').style.display = 'none';
    startNewGame();
  }

  function startNewGame() {
    var deck = shuffleDeck(createDeck());

    stock = [];
    waste = [];
    foundations = [[], [], [], []];
    tableau = [[], [], [], [], [], [], []];
    selected = null;
    gameOver = false;
    recycleCount = 0;
    lastEncIdx = -1;

    // Distribuer les colonnes du tableau
    var idx = 0;
    for (var c = 0; c < 7; c++) {
      for (var r = 0; r <= c; r++) {
        var card = deck[idx++];
        card.faceUp = (r === c);
        tableau[c].push(card);
      }
    }

    // Le reste va dans la pioche
    for (var i = idx; i < 52; i++) {
      deck[i].faceUp = false;
      stock.push(deck[i]);
    }

    updateModeLabel();
    renderAll();

    var msg = document.getElementById('game-message');
    if (msg) msg.style.display = 'none';
    document.getElementById('easy-offer').style.display = 'none';

    if (timer) { timer.stop(); timer.setTime(0); timer.start(); }
  }

  // --- Rendu ---

  function updateModeLabel() {
    var label = document.getElementById('mode-label');
    if (label) label.textContent = 'Tirage ' + drawCount + ' carte' + (drawCount > 1 ? 's' : '');
  }

  function updateStockInfo() {
    var el = document.getElementById('stock-info');
    if (!el) return;
    if (drawCount === 1 && maxRecycles !== Infinity) {
      var passesLeft = maxRecycles - recycleCount;
      el.textContent = 'Passes restantes : ' + passesLeft;
    } else {
      el.textContent = stock.length + ' en pioche';
    }
  }

  function renderAll() {
    renderStock();
    renderWaste();
    for (var f = 0; f < 4; f++) renderFoundation(f);
    for (var c = 0; c < 7; c++) renderColumn(c);
    updateStockInfo();
  }

  function makeCardEl(card, clickable) {
    var el = document.createElement('div');
    if (!card.faceUp) {
      el.className = 'sol-card sol-card-back';
      return el;
    }
    var color = SUIT_COLORS[card.suit];
    el.className = 'sol-card sol-card-front sol-' + color;
    el.innerHTML =
      '<span class="sol-card-rank sol-card-tl">' + RANKS[card.rank] + SUIT_SYMBOLS[card.suit] + '</span>' +
      '<span class="sol-card-suit">' + SUIT_SYMBOLS[card.suit] + '</span>' +
      '<span class="sol-card-rank sol-card-br">' + RANKS[card.rank] + SUIT_SYMBOLS[card.suit] + '</span>';
    if (clickable) el.classList.add('sol-clickable');
    return el;
  }

  function renderStock() {
    var el = document.getElementById('stock');
    el.innerHTML = '';
    el.onclick = onStockClick;
    if (stock.length > 0) {
      var back = document.createElement('div');
      back.className = 'sol-card sol-card-back sol-clickable';
      el.appendChild(back);
    } else {
      var empty = document.createElement('div');
      empty.className = 'sol-card sol-card-empty';
      empty.innerHTML = '<span class="sol-recycle">\u21BB</span>';
      el.appendChild(empty);
    }
  }

  function renderWaste() {
    var el = document.getElementById('waste');
    el.innerHTML = '';
    el.style.minWidth = '';

    if (waste.length === 0) return;

    // Calculer la largeur d'une carte (= largeur du stock pile)
    var stockEl = document.getElementById('stock');
    var cardW = stockEl ? stockEl.offsetWidth : 80;
    var offset = Math.round(cardW * 0.35); // 35% de la largeur carte

    // Afficher les dernieres cartes visibles (max drawCount)
    var start = Math.max(0, waste.length - drawCount);
    var count = waste.length - start;
    for (var i = start; i < waste.length; i++) {
      var card = waste[i];
      card.faceUp = true;
      var cardEl = makeCardEl(card, i === waste.length - 1);
      cardEl.style.position = 'absolute';
      cardEl.style.width = cardW + 'px';
      cardEl.style.left = ((i - start) * offset) + 'px';
      cardEl.style.zIndex = i - start + 1;
      if (i === waste.length - 1) {
        cardEl.onclick = function() { onWasteClick(); };
      }
      el.appendChild(cardEl);
    }
  }

  function renderFoundation(fIdx) {
    var el = document.getElementById('found-' + fIdx);
    el.innerHTML = '';
    var pile = foundations[fIdx];
    if (pile.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'sol-card sol-card-empty sol-found-empty';
      el.appendChild(empty);
    } else {
      var top = pile[pile.length - 1];
      top.faceUp = true;
      var cardEl = makeCardEl(top, true);
      el.appendChild(cardEl);
    }
    el.onclick = function() { onFoundationClick(fIdx); };
  }

  function renderColumn(cIdx) {
    var el = document.getElementById('col-' + cIdx);
    el.innerHTML = '';
    var col = tableau[cIdx];

    if (col.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'sol-card sol-card-empty sol-col-empty';
      el.appendChild(empty);
      el.onclick = function() { onColumnClick(cIdx, -1); };
      return;
    }

    // Offset : face-down = petit, face-up = plus grand pour voir la carte
    var OFFSET_DOWN = 16;
    var OFFSET_UP = 28;
    var yPos = 0;

    for (var i = 0; i < col.length; i++) {
      var card = col[i];
      var cardEl = makeCardEl(card, card.faceUp);
      cardEl.classList.add('sol-stacked');
      cardEl.style.top = yPos + 'px';
      cardEl.style.zIndex = i + 1;

      if (card.faceUp) {
        (function(ci, cardIndex) {
          cardEl.onclick = function(e) {
            e.stopPropagation();
            onColumnClick(ci, cardIndex);
          };
        })(cIdx, i);
      }

      el.appendChild(cardEl);
      yPos += card.faceUp ? OFFSET_UP : OFFSET_DOWN;
    }
    // Hauteur dynamique
    el.style.minHeight = (yPos + 100) + 'px';
  }

  // --- Selection visuelle ---

  function clearSelection() {
    selected = null;
    var els = document.querySelectorAll('.sol-selected');
    for (var i = 0; i < els.length; i++) els[i].classList.remove('sol-selected');
  }

  function highlightSelection(source, index, cardIdx) {
    if (source === 'waste') {
      var wasteEl = document.getElementById('waste');
      var last = wasteEl.lastElementChild;
      if (last) last.classList.add('sol-selected');
    } else if (source === 'column') {
      var colEl = document.getElementById('col-' + index);
      var cards = colEl.querySelectorAll('.sol-card');
      for (var i = cardIdx; i < cards.length; i++) {
        cards[i].classList.add('sol-selected');
      }
    } else if (source === 'foundation') {
      var fEl = document.getElementById('found-' + index);
      var c = fEl.querySelector('.sol-card');
      if (c) c.classList.add('sol-selected');
    }
  }

  // --- Actions ---

  function onStockClick() {
    if (gameOver) return;
    clearSelection();

    if (stock.length > 0) {
      // Piocher drawCount cartes
      var count = Math.min(drawCount, stock.length);
      for (var i = 0; i < count; i++) {
        var card = stock.pop();
        card.faceUp = true;
        waste.push(card);
      }
    } else {
      // Recycler
      if (maxRecycles !== Infinity && recycleCount >= maxRecycles) {
        // Plus de recyclage possible
        checkLoss();
        return;
      }
      recycleCount++;
      // Remettre toute la defausse dans la pioche
      while (waste.length > 0) {
        var c = waste.pop();
        c.faceUp = false;
        stock.push(c);
      }
    }
    renderAll();
  }

  function onWasteClick() {
    if (gameOver || waste.length === 0) return;

    if (selected && selected.source === 'waste') {
      // Double-clic -> tenter fondation
      if (tryAutoFoundation(waste[waste.length - 1])) {
        waste.pop();
        clearSelection();
        renderAll();
        checkWin();
        return;
      }
      clearSelection();
      renderAll();
      return;
    }

    clearSelection();
    selected = {source: 'waste', index: 0, cardIdx: waste.length - 1};
    highlightSelection('waste', 0, 0);
  }

  function onFoundationClick(fIdx) {
    if (gameOver) return;

    if (!selected) {
      // Selectionner la carte du dessus de la fondation
      if (foundations[fIdx].length > 0) {
        clearSelection();
        selected = {source: 'foundation', index: fIdx, cardIdx: 0};
        highlightSelection('foundation', fIdx, 0);
      }
      return;
    }

    // Tenter de poser sur cette fondation
    var card = getSelectedCard();
    if (!card) { clearSelection(); return; }

    if (canPlaceOnFoundation(card, fIdx)) {
      moveToFoundation(fIdx);
      clearSelection();
      renderAll();
      checkEncouragements();
      checkWin();
    } else {
      clearSelection();
      renderAll();
    }
  }

  function onColumnClick(cIdx, cardIndex) {
    if (gameOver) return;

    var col = tableau[cIdx];

    // Clic sur colonne vide sans selection
    if (col.length === 0 && !selected) return;

    if (!selected) {
      // Selectionner
      if (cardIndex < 0 || !col[cardIndex] || !col[cardIndex].faceUp) return;
      clearSelection();
      selected = {source: 'column', index: cIdx, cardIdx: cardIndex};
      highlightSelection('column', cIdx, cardIndex);
      return;
    }

    // Meme colonne, meme carte -> double-clic = tenter fondation
    if (selected.source === 'column' && selected.index === cIdx && selected.cardIdx === cardIndex) {
      var topCard = col[col.length - 1];
      if (cardIndex === col.length - 1 && tryAutoFoundation(topCard)) {
        col.pop();
        flipLastCard(cIdx);
        clearSelection();
        renderAll();
        checkEncouragements();
        checkWin();
        return;
      }
      clearSelection();
      renderAll();
      return;
    }

    // Tenter le deplacement
    if (selected.source === 'waste') {
      var wasteCard = waste[waste.length - 1];
      if (canPlaceOnColumn(wasteCard, cIdx)) {
        waste.pop();
        tableau[cIdx].push(wasteCard);
        clearSelection();
        renderAll();
        return;
      }
    } else if (selected.source === 'column') {
      var srcCol = selected.index;
      var srcIdx = selected.cardIdx;
      var moving = tableau[srcCol].slice(srcIdx);

      if (moving.length > 0 && canPlaceOnColumn(moving[0], cIdx)) {
        tableau[srcCol] = tableau[srcCol].slice(0, srcIdx);
        for (var i = 0; i < moving.length; i++) {
          tableau[cIdx].push(moving[i]);
        }
        flipLastCard(srcCol);
        clearSelection();
        renderAll();
        return;
      }
    } else if (selected.source === 'foundation') {
      var fPile = foundations[selected.index];
      if (fPile.length > 0) {
        var fCard = fPile[fPile.length - 1];
        if (canPlaceOnColumn(fCard, cIdx)) {
          fPile.pop();
          tableau[cIdx].push(fCard);
          clearSelection();
          renderAll();
          return;
        }
      }
    }

    // Echec -> re-selectionner si on clique sur une carte face-up
    clearSelection();
    if (cardIndex >= 0 && col[cardIndex] && col[cardIndex].faceUp) {
      selected = {source: 'column', index: cIdx, cardIdx: cardIndex};
      highlightSelection('column', cIdx, cardIndex);
    } else {
      renderAll();
    }
  }

  // --- Regles ---

  function getSelectedCard() {
    if (!selected) return null;
    if (selected.source === 'waste') {
      return waste.length > 0 ? waste[waste.length - 1] : null;
    }
    if (selected.source === 'column') {
      var col = tableau[selected.index];
      return col[selected.cardIdx] || null;
    }
    if (selected.source === 'foundation') {
      var pile = foundations[selected.index];
      return pile.length > 0 ? pile[pile.length - 1] : null;
    }
    return null;
  }

  function canPlaceOnFoundation(card, fIdx) {
    var pile = foundations[fIdx];
    if (pile.length === 0) {
      return card.rank === 0; // As
    }
    var top = pile[pile.length - 1];
    return card.suit === top.suit && card.rank === top.rank + 1;
  }

  function canPlaceOnColumn(card, cIdx) {
    var col = tableau[cIdx];
    if (col.length === 0) {
      return card.rank === 12; // Roi
    }
    var top = col[col.length - 1];
    if (!top.faceUp) return false;
    return SUIT_COLORS[card.suit] !== SUIT_COLORS[top.suit] && card.rank === top.rank - 1;
  }

  function flipLastCard(cIdx) {
    var col = tableau[cIdx];
    if (col.length > 0 && !col[col.length - 1].faceUp) {
      col[col.length - 1].faceUp = true;
    }
  }

  function tryAutoFoundation(card) {
    for (var f = 0; f < 4; f++) {
      if (canPlaceOnFoundation(card, f)) {
        foundations[f].push(card);
        return true;
      }
    }
    return false;
  }

  function moveToFoundation(fIdx) {
    if (!selected) return;
    if (selected.source === 'waste') {
      var card = waste.pop();
      foundations[fIdx].push(card);
    } else if (selected.source === 'column') {
      var col = tableau[selected.index];
      // Seulement la carte du dessus
      if (selected.cardIdx === col.length - 1) {
        foundations[fIdx].push(col.pop());
        flipLastCard(selected.index);
      }
    } else if (selected.source === 'foundation') {
      var srcPile = foundations[selected.index];
      if (srcPile.length > 0) {
        foundations[fIdx].push(srcPile.pop());
      }
    }
  }

  // --- Auto-complete ---

  function canAutoComplete() {
    // Toutes les cartes du tableau sont face visible
    if (stock.length > 0 || waste.length > 0) return false;
    for (var c = 0; c < 7; c++) {
      for (var i = 0; i < tableau[c].length; i++) {
        if (!tableau[c][i].faceUp) return false;
      }
    }
    return true;
  }

  function autoComplete() {
    if (gameOver) return;
    var moved = true;
    while (moved) {
      moved = false;
      // D'abord waste
      if (waste.length > 0) {
        var wc = waste[waste.length - 1];
        for (var f = 0; f < 4; f++) {
          if (canPlaceOnFoundation(wc, f)) {
            foundations[f].push(waste.pop());
            moved = true;
            break;
          }
        }
      }
      // Puis tableau
      for (var c = 0; c < 7; c++) {
        if (tableau[c].length > 0) {
          var top = tableau[c][tableau[c].length - 1];
          for (var f = 0; f < 4; f++) {
            if (canPlaceOnFoundation(top, f)) {
              foundations[f].push(tableau[c].pop());
              moved = true;
              break;
            }
          }
        }
      }
    }
    renderAll();
    checkWin();
  }

  // --- Victoire / Defaite ---

  function foundationTotal() {
    var total = 0;
    for (var f = 0; f < 4; f++) total += foundations[f].length;
    return total;
  }

  function checkWin() {
    if (foundationTotal() === 52) {
      onWin();
      return;
    }
    if (canAutoComplete()) {
      autoComplete();
    }
  }

  function onWin() {
    gameOver = true;
    if (timer) timer.stop();
    var time = timer ? timer.getTime() : 0;
    SaveSystem.completeLevel(4, {time: time});
    SaveSystem.updateTime(4, time);

    // Reset losses on win
    try { localStorage.setItem(LS_LOSSES, '0'); } catch(e) {}

    Utils.showEncouragement('Victoire ! Magnifique.');

    setTimeout(function() {
      Utils.openModal('victory-modal');
    }, 600);
  }

  function checkLoss() {
    // Verifier s'il y a des mouvements possibles
    if (hasMovesAvailable()) return;

    gameOver = true;
    lossCount++;
    try { localStorage.setItem(LS_LOSSES, String(lossCount)); } catch(e) {}

    var msg = document.getElementById('game-message');
    if (msg) {
      document.getElementById('message-text').textContent = 'Plus de coups possibles.';
      document.getElementById('message-btn').textContent = 'Nouvelle partie';
      document.getElementById('message-btn').onclick = startNewGame;
      msg.style.display = 'block';
    }

    // Proposer le mode facile apres LOSS_THRESHOLD defaites
    if (drawCount === 3 && lossCount >= LOSS_THRESHOLD) {
      document.getElementById('easy-offer').style.display = 'block';
    }
  }

  function hasMovesAvailable() {
    // Pioche non vide
    if (stock.length > 0) return true;

    // Recyclage possible
    if (waste.length > 0 && (maxRecycles === Infinity || recycleCount < maxRecycles)) return true;

    // Carte waste jouable
    if (waste.length > 0) {
      var wc = waste[waste.length - 1];
      for (var f = 0; f < 4; f++) {
        if (canPlaceOnFoundation(wc, f)) return true;
      }
      for (var c = 0; c < 7; c++) {
        if (canPlaceOnColumn(wc, c)) return true;
      }
    }

    // Mouvements tableau
    for (var c1 = 0; c1 < 7; c1++) {
      var col = tableau[c1];
      if (col.length === 0) continue;

      // Carte du dessus -> fondation
      var top = col[col.length - 1];
      if (top.faceUp) {
        for (var f = 0; f < 4; f++) {
          if (canPlaceOnFoundation(top, f)) return true;
        }
      }

      // Sequences face-up -> autre colonne
      for (var i = 0; i < col.length; i++) {
        if (!col[i].faceUp) continue;
        for (var c2 = 0; c2 < 7; c2++) {
          if (c2 === c1) continue;
          if (canPlaceOnColumn(col[i], c2)) {
            // Eviter les mouvements inutiles (roi sur colonne vide si deja en base de colonne)
            if (col[i].rank === 12 && i === 0 && tableau[c2].length === 0) continue;
            return true;
          }
        }
      }
    }

    return false;
  }

  // --- Encouragements ---

  function checkEncouragements() {
    var total = foundationTotal();
    for (var i = ENCOURAGEMENTS.length - 1; i >= 0; i--) {
      if (total >= ENCOURAGEMENTS[i].count && i > lastEncIdx) {
        lastEncIdx = i;
        Utils.showEncouragement(ENCOURAGEMENTS[i].msg);
        break;
      }
    }
  }

  // --- Etat deja complete ---

  function showCompletedState() {
    var toolbar = document.getElementById('sol-toolbar');
    if (toolbar) toolbar.style.display = 'none';
    var board = document.getElementById('sol-board');
    if (board) board.style.display = 'none';
    var hint = document.querySelector('.sol-hint-text');
    if (hint) hint.style.display = 'none';

    var area = document.getElementById('game-area');
    if (area) {
      var msg = document.createElement('div');
      msg.style.cssText = 'text-align:center; margin-top:2rem;';
      msg.innerHTML = '<p style="color:var(--vert-fonce); font-family:var(--font-titre); font-size:1.2rem; font-style:italic;">Solitaire deja remporte.</p>' +
        '<div style="margin-top:1rem;">' +
        '<button class="btn-secondary" onclick="Utils.openModal(\'victory-modal\')">Revoir la surprise</button>' +
        '<br><br>' +
        '<button class="btn-primary" onclick="window.location.href=\'level5.html\'">Dernier niveau &rarr;</button>' +
        '</div>';
      area.appendChild(msg);
    }
  }

  // --- Demarrage ---

  document.addEventListener('DOMContentLoaded', init);

})();
