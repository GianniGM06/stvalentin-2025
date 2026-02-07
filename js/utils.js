/* ========================================
   Saint-Valentin 2025 - Fonctions utilitaires
   ======================================== */

const Utils = {
  /**
   * Formate des secondes en MM:SS
   */
  formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  },

  /**
   * Affiche un message d'encouragement flirty temporaire
   */
  showEncouragement(message, duration = 3500) {
    // Retirer un existant
    const existing = document.querySelector('.encouragement');
    if (existing) existing.remove();

    const el = document.createElement('div');
    el.className = 'encouragement';
    el.textContent = message;
    document.body.appendChild(el);

    // Force reflow pour l'animation
    el.offsetHeight;
    el.classList.add('show');

    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 500);
    }, duration);
  },

  /**
   * Ouvre un modal
   */
  openModal(overlayId) {
    const overlay = document.getElementById(overlayId);
    if (overlay) {
      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  },

  /**
   * Ferme un modal
   */
  closeModal(overlayId) {
    const overlay = document.getElementById(overlayId);
    if (overlay) {
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    }
  },

  /**
   * Crée un timer qui s'incrémente chaque seconde
   * Retourne un objet { start, stop, getTime, setTime }
   */
  createTimer(displayElement, initialSeconds = 0) {
    let seconds = initialSeconds;
    let interval = null;

    function update() {
      if (displayElement) {
        displayElement.textContent = Utils.formatTime(seconds);
      }
    }

    return {
      start() {
        if (interval) return;
        update();
        interval = setInterval(() => {
          seconds++;
          update();
        }, 1000);
      },
      stop() {
        if (interval) {
          clearInterval(interval);
          interval = null;
        }
      },
      getTime() {
        return seconds;
      },
      setTime(s) {
        seconds = s;
        update();
      }
    };
  },

  /**
   * Shuffle un tableau (Fisher-Yates)
   */
  shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  },

  /**
   * Nombre aléatoire entre min et max (inclus)
   */
  randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
};
