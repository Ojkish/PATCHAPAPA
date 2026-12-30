
/**
 * js/numericKeyboard.js
 * Clavier numérique personnalisé pour PATCHAPAPA.
 */

export class NumericKeyboard {
  constructor(patcher) {
    this.patcher = patcher;
    this.activeInput = null;
    this.keyboard = null;
    this.replaceOnNextDigit = false;

    this.timer = null;
    this.initialTimer = null;
    this.interval = 250;
    this.activeButton = null;
  }

  init() {
    this.keyboard = document.createElement('div');
    this.keyboard.id = 'numeric-keyboard';
    this.keyboard.className = 'numeric-keyboard hidden';

    this.keyboard.innerHTML = `
      <div class="numeric-keyboard-grid">
        <button type="button" data-key="1">1</button>
        <button type="button" data-key="2">2</button>
        <button type="button" data-key="3">3</button>

        <button type="button" data-key="4">4</button>
        <button type="button" data-key="5">5</button>
        <button type="button" data-key="6">6</button>

        <button type="button" data-key="7">7</button>
        <button type="button" data-key="8">8</button>
        <button type="button" data-key="9">9</button>

        <button type="button" data-action="decrement">−</button>
        <button type="button" data-key="0">0</button>
        <button type="button" data-action="increment">+</button>

        <button type="button" data-action="delete">⌫</button>
        <button type="button" data-action="enter" class="enter-key">Entrée</button>
      </div>
    `;

    document.body.appendChild(this.keyboard);

    // Ferme le clavier quand on touche ailleurs (un défilement ne déclenche pas de clic).
    document.addEventListener('click', e => {
      if (!this.activeInput) return;
      if (this.keyboard.contains(e.target)) return;
      if (e.target.matches('input[readonly]')) return;
      this.hide();
    }, true);

    // Conserve le focus du champ pendant l'utilisation du clavier.
    this.keyboard.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) {
        e.preventDefault();
      }
    });

    // Gestion des touches numériques et des actions simples.
    this.keyboard.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button || !this.activeInput) return;

      if (button.dataset.key !== undefined) {
        this.insertDigit(button.dataset.key);

      } else if (button.dataset.action === 'delete') {
        this.deleteDigit();

      } else if (button.dataset.action === 'enter') {
        this.hide();
      }
    });

    // Gestion de + et − : pression immédiate puis répétition.
    this.keyboard.querySelectorAll(
      '[data-action="increment"], [data-action="decrement"]'
    ).forEach(button => {

      button.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.startRepeat(button);
      });

      button.addEventListener('contextmenu', e => e.preventDefault());
    });

    // Arrêt de la répétition lorsque le doigt ou la souris est relâché.
    window.addEventListener('pointerup', () => this.stopRepeat());
    window.addEventListener('pointercancel', () => this.stopRepeat());
    window.addEventListener('blur', () => this.stopRepeat());
  }

  show(input) {
    if (!input || !this.keyboard) return;

    this.stopRepeat();

    // Si un autre champ était actif, on le désélectionne proprement.
    if (this.activeInput && this.activeInput !== input) {
      this.activeInput.removeAttribute('data-active');
      this.validateValue(this.activeInput);
      this.activeInput.dispatchEvent(
        new Event('change', { bubbles: true })
      );
    }

    if (this.activeInput !== input) input.dataset.initial = input.value;
    this.activeInput = input;
    this.replaceOnNextDigit = true;

    // Affiche le clavier et réserve de la place en bas de l'écran.
    this.keyboard.classList.remove('hidden');
    document.body.classList.add('numeric-keyboard-open');

    // Met uniquement le contour du champ actif en évidence.
    input.setAttribute('data-active', '');
    input.setAttribute('data-replace', '');
    // Conserve le focus et sélectionne la valeur existante.
    if (document.activeElement !== input) {
      input.focus();
    }

    input.select();

    // Réserve la hauteur réelle du clavier, puis défile seulement si nécessaire.
    const kbHeight = this.keyboard.offsetHeight;
    document.body.style.setProperty('--kb-h', kbHeight + 'px');

    requestAnimationFrame(() => {
      if (this.activeInput !== input) return;
      const rect = (input.closest('.form-group') || input).getBoundingClientRect();
      const limit = this.keyboard.getBoundingClientRect().top - 8;

      if (rect.bottom > limit) {
        window.scrollBy({ top: rect.bottom - limit, behavior: 'smooth' });
      } else if (rect.top < 8) {
        window.scrollBy({ top: rect.top - 8, behavior: 'smooth' });
      }
    });
  
  }

  hide() {
    this.stopRepeat();

    if (this.activeInput) {
      this.validateValue(this.activeInput);

      this.activeInput.removeAttribute('data-active');
      
      this.activeInput.dispatchEvent(
        new Event('change', { bubbles: true })
      );
    }

    this.keyboard.classList.add('hidden');
    document.body.classList.remove('numeric-keyboard-open');

    this.activeInput = null;
    this.replaceOnNextDigit = false;
  }

  insertDigit(digit) {
    const input = this.activeInput;
    if (!input) return;

    // Première touche : remplace la valeur sélectionnée.
    if (this.replaceOnNextDigit) {
      input.value = digit;
      this.replaceOnNextDigit = false;

    } else {
      input.value += digit;
    }

    this.notifyInput(input);
  }

  deleteDigit() {
    const input = this.activeInput;
    if (!input) return;

    // Première touche d'effacement : vide entièrement le champ.
    if (this.replaceOnNextDigit) {
      input.value = '';
      this.replaceOnNextDigit = false;

    } else {
      // Supprime le dernier chiffre.
      input.value = input.value.slice(0, -1);
    }

    this.notifyInput(input);
  }

  startRepeat(button) {
    this.stopRepeat();

    this.activeButton = button;

    // Première modification immédiate.
    this.adjustValue(button.dataset.action);

    // Répétition après un délai initial.
    this.initialTimer = setTimeout(() => {

      const repeat = () => {
        if (!this.activeButton) return;

        this.adjustValue(this.activeButton.dataset.action);

        this.interval = Math.max(70, this.interval * 0.9);
        this.timer = setTimeout(repeat, this.interval);
      };

      repeat();

    }, 450);
  }

  stopRepeat() {
    clearTimeout(this.timer);
    clearTimeout(this.initialTimer);

    this.timer = null;
    this.initialTimer = null;
    this.activeButton = null;
    this.interval = 250;
  }

  adjustValue(action) {
    const input = this.activeInput;
    if (!input) return;

    this.replaceOnNextDigit = false;

    const current = parseInt(input.value, 10) || 1;
    const increment = action === 'increment';

    // Adresse DMX : recherche d'une adresse libre.
    if (input.id === 'address') {
      const method = increment
        ? 'findNextValidAddress'
        : 'findPrevValidAddress';

      const next = this.patcher[method](current);

      if (next !== null) {
        input.value = next;

        this.notifyInput(this.patcher.univ);
        this.notifyInput(input);
      }

      return;
    }

    // Univers : recherche d'un univers disposant de place.
    if (input.id === 'universe') {
      const method = increment
        ? 'findNextValidUniverse'
        : 'findPrevValidUniverse';

      const next = this.patcher[method](current);

      if (next !== null) {
        input.value = next;

        this.notifyInput(this.patcher.addr);
        this.notifyInput(input);
      }

      return;
    }

    // Nombre de projecteurs et nombre de canaux.
    const min = parseInt(input.getAttribute('min'), 10) || 1;
    const max = parseInt(input.getAttribute('max'), 10) || 512;

    let next = increment ? current + 1 : current - 1;
    next = Math.max(min, Math.min(max, next));

    input.value = next;
    this.notifyInput(input);
  }

  validateValue(input) {
    if (!input) return;

    const min = parseInt(input.getAttribute('min'), 10) || 1;
    const max = parseInt(input.getAttribute('max'), 10) || 512;

    let value = parseInt(input.value, 10);

    if (isNaN(value)) value = min;

    input.value = Math.max(min, Math.min(max, value));

    this.notifyInput(input);
  }

  notifyInput(input) {
    if (!input) return;
    input.removeAttribute('data-replace');
    input.dispatchEvent(
      new Event('input', { bubbles: true })
    );

    this.patcher.updateAddressHint();
  }
}
