/* ========================================
   Saint-Valentin 2025 - Logique globale
   Sauvegarde, progression, navigation
   ======================================== */

const STORAGE_KEY = 'stvalentin2025_progress';

const LEVELS = [
  { id: 1, title: "La Rosée du Matin",        icon: '🔎', page: 'level1.html' },
  { id: 2, title: "L'Apres-midi Mystérieux",   icon: '🎨', page: 'level2.html' },
  { id: 3, title: 'Le Rendez-vous Gourmand',   icon: '🍽️', page: 'level3.html' },
  { id: 4, title: 'La Soirée Secrète',         icon: '🎭', page: 'level4.html' },
  { id: 5, title: 'Le Tresor Caché',           icon: '🎁', page: 'level5.html' },
];

/* ---- Sauvegarde ---- */

const SaveSystem = {
  /** Retourne l'objet de progression complet */
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.warn('Erreur lecture sauvegarde', e);
    }
    return this._default();
  },

  /** Sauvegarde l'objet complet */
  save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('Erreur ecriture sauvegarde', e);
    }
  },

  /** Marque un niveau comme termine */
  completeLevel(levelNum, extra = {}) {
    const data = this.load();
    const key = `level${levelNum}`;
    data.progress[key].completed = true;
    data.progress[key].completedAt = new Date().toISOString();
    Object.assign(data.progress[key], extra);

    // Avancer le currentLevel
    if (levelNum < 5) {
      data.currentLevel = Math.max(data.currentLevel, levelNum + 1);
    }
    this.save(data);
  },

  /** Met a jour le temps d'un niveau */
  updateTime(levelNum, seconds) {
    const data = this.load();
    data.progress[`level${levelNum}`].time = seconds;
    // Recalcul total
    data.totalTime = Object.values(data.progress).reduce((sum, l) => sum + (l.time || 0), 0);
    this.save(data);
  },

  /** Sauvegarde un choix (ex: niveau 2) */
  saveChoice(levelNum, choice) {
    const data = this.load();
    data.progress[`level${levelNum}`].choice = choice;
    this.save(data);
  },

  /** Nombre de niveaux completes */
  completedCount() {
    const data = this.load();
    return Object.values(data.progress).filter(l => l.completed).length;
  },

  /** Le niveau est-il accessible ? */
  isLevelAvailable(levelNum) {
    const data = this.load();
    return levelNum <= data.currentLevel;
  },

  /** Le niveau est-il termine ? */
  isLevelCompleted(levelNum) {
    const data = this.load();
    return data.progress[`level${levelNum}`].completed;
  },

  /** Reinitialise tout */
  reset() {
    localStorage.removeItem(STORAGE_KEY);
  },

  /** Objet par defaut */
  _default() {
    return {
      progress: {
        level1: { completed: false, time: 0 },
        level2: { completed: false, time: 0 },
        level3: { completed: false, time: 0 },
        level4: { completed: false, time: 0 },
        level5: { completed: false, time: 0 },
      },
      currentLevel: 1,
      startDate: new Date().toISOString(),
      totalTime: 0,
    };
  }
};

/* ---- Rendu page d'accueil ---- */

function renderHomePage() {
  const data = SaveSystem.load();
  const completed = SaveSystem.completedCount();

  // Progression
  const pct = Math.round((completed / 5) * 100);
  const fillEl = document.querySelector('.progress-bar-fill');
  const pctLabel = document.getElementById('progress-pct');
  const countLabel = document.getElementById('progress-count');

  if (fillEl) fillEl.style.width = pct + '%';
  if (pctLabel) pctLabel.textContent = pct + '%';
  if (countLabel) countLabel.textContent = `${completed}/5`;

  // Liste des niveaux
  const list = document.getElementById('levels-list');
  if (!list) return;

  list.innerHTML = '';
  LEVELS.forEach(lv => {
    const li = document.createElement('li');
    const isCompleted = SaveSystem.isLevelCompleted(lv.id);
    const isAvailable = SaveSystem.isLevelAvailable(lv.id);

    if (isCompleted) {
      li.className = 'level-item completed';
    } else if (isAvailable) {
      li.className = 'level-item available';
    } else {
      li.className = 'level-item locked';
    }

    let badge = '🔒';
    let statusText = 'Verrouille';
    if (isCompleted) {
      badge = '✅';
      statusText = 'Termine !';
    } else if (isAvailable) {
      badge = '🔓';
      statusText = 'Disponible';
    }

    li.innerHTML = `
      <span class="level-icon">${lv.icon}</span>
      <div class="level-info">
        <div class="level-title">${lv.title}</div>
        <div class="level-status">${statusText}</div>
      </div>
      <span class="level-badge">${badge}</span>
    `;

    if (isAvailable && !isCompleted) {
      li.addEventListener('click', () => { window.location.href = lv.page; });
    } else if (isCompleted) {
      li.addEventListener('click', () => { window.location.href = lv.page; });
    }

    list.appendChild(li);
  });

  // Bouton CTA
  const ctaBtn = document.getElementById('cta-btn');
  if (ctaBtn) {
    if (completed === 5) {
      ctaBtn.textContent = 'Tous les defis sont resolus !';
      ctaBtn.classList.add('pulse');
      ctaBtn.onclick = null;
    } else {
      const nextLevel = data.currentLevel;
      const lvInfo = LEVELS[nextLevel - 1];
      ctaBtn.textContent = completed === 0 ? 'Commencer' : 'Continuer';
      ctaBtn.onclick = () => { window.location.href = lvInfo.page; };
    }
  }
}

/* ---- Reset confirmation ---- */

function showResetConfirm() {
  const overlay = document.getElementById('reset-confirm');
  if (overlay) overlay.classList.add('active');
}

function hideResetConfirm() {
  const overlay = document.getElementById('reset-confirm');
  if (overlay) overlay.classList.remove('active');
}

function confirmReset() {
  SaveSystem.reset();
  hideResetConfirm();
  renderHomePage();
}
