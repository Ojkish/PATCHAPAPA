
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
    // Conserve le focus et la sélection du champ pendant l'utilisation du clavier
this.keyboard.addEventListener('pointerdown', e => {
  if (e.target.closest('button')) {
    e.preventDefault();
  }
});

    // Gestion des touches numériques et des actions simples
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

    // Gestion de + et − : pression immédiate puis répétition
    this.keyboard.querySelectorAll(
      '[data-action="increment"], [data-action="decrement"]'
    ).forEach(button => {
      button.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.startRepeat(button);
      });

      button.addEventListener('contextmenu', e => e.preventDefault());
    });

    // Arrêt de la répétition lorsque le doigt ou la souris est relâché
    window.addEventListener('pointerup', () => this.stopRepeat());
    window.addEventListener('pointercancel', () => this.stopRepeat());
    window.addEventListener('blur', () => this.stopRepeat());
  }

show(input) {
  this.stopRepeat();
  this.activeInput = input;
  this.replaceOnNextDigit = true;

  // Affiche le clavier
  this.keyboard.classList.remove('hidden');

  // Met en évidence le champ actif
  input.classList.add('numeric-input-active');

  // Sélectionne toute la valeur
  input.focus();
  input.select();

  // Remonte le champ pour qu'il reste visible au-dessus du clavier
  setTimeout(() => {
    input.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest'
    });
  }, 200);
}

hide() {
  this.stopRepeat();

  if (this.activeInput) {
    this.validateValue(this.activeInput);

    this.activeInput.classList.remove('numeric-input-active');

    this.activeInput.dispatchEvent(
      new Event('change', { bubbles: true })
    );
  }

  this.keyboard.classList.add('hidden');
  this.activeInput = null;
}


insertDigit(digit) {
  const input = this.activeInput;
  if (!input) return;

  if (this.replaceOnNextDigit) {
    input.value = digit;
    input.setSelectionRange(1, 1);
    this.replaceOnNextDigit = false;
  } else {
    const start = input.selectionStart;
    const end = input.selectionEnd;

    input.value =
      input.value.slice(0, start) +
      digit +
      input.value.slice(end);

    input.setSelectionRange(start + 1, start + 1);
  }

  this.notifyInput(input);
}


deleteDigit() {
  const input = this.activeInput;
  if (!input) return;

  if (this.replaceOnNextDigit) {
    input.value = '';
    input.setSelectionRange(0, 0);
    this.replaceOnNextDigit = false;
  } else {
    let start = input.selectionStart;
    let end = input.selectionEnd;

    // Si rien n'est sélectionné, efface le chiffre précédent
    if (start === end && start > 0) {
      start--;
    }

    input.value =
      input.value.slice(0, start) +
      input.value.slice(end);

    input.setSelectionRange(start, start);
  }

  this.notifyInput(input);
}


  startRepeat(button) {
    this.stopRepeat();

    this.activeButton = button;
    this.adjustValue(button.dataset.action);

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

    // Adresse DMX : recherche d'une adresse libre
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

    // Univers : recherche d'un univers disposant de place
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

    // Nombre de projecteurs et nombre de canaux
    const min = parseInt(input.getAttribute('min'), 10) || 1;
    const max = parseInt(input.getAttribute('max'), 10) || 512;

    let next = increment ? current + 1 : current - 1;
    next = Math.max(min, Math.min(max, next));

    input.value = next;
    this.notifyInput(input);
  }

  validateValue(input) {
    const min = parseInt(input.getAttribute('min'), 10) || 1;
    const max = parseInt(input.getAttribute('max'), 10) || 512;

    let value = parseInt(input.value, 10);

    if (isNaN(value)) value = min;

    input.value = Math.max(min, Math.min(max, value));
    this.notifyInput(input);
  }

  notifyInput(input) {
    if (!input) return;

    input.dispatchEvent(
      new Event('input', { bubbles: true })
    );

    this.patcher.updateAddressHint();
  }
}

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
    // Conserve le focus et la sélection du champ pendant l'utilisation du clavier
this.keyboard.addEventListener('pointerdown', e => {
  if (e.target.closest('button')) {
    e.preventDefault();
  }
});

    // Gestion des touches numériques et des actions simples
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

    // Gestion de + et − : pression immédiate puis répétition
    this.keyboard.querySelectorAll(
      '[data-action="increment"], [data-action="decrement"]'
    ).forEach(button => {
      button.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.startRepeat(button);
      });

      button.addEventListener('contextmenu', e => e.preventDefault());
    });

    // Arrêt de la répétition lorsque le doigt ou la souris est relâché
    window.addEventListener('pointerup', () => this.stopRepeat());
    window.addEventListener('pointercancel', () => this.stopRepeat());
    window.addEventListener('blur', () => this.stopRepeat());
  }

show(input) {
  this.stopRepeat();
  this.activeInput = input;
  this.replaceOnNextDigit = true;

  // Affiche le clavier
  this.keyboard.classList.remove('hidden');

  // Met en évidence le champ actif
  input.classList.add('numeric-input-active');

  // Sélectionne toute la valeur
  input.focus();
  input.select();

  // Remonte le champ pour qu'il reste visible au-dessus du clavier
  setTimeout(() => {
    input.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest'
    });
  }, 200);
}

hide() {
  this.stopRepeat();

  if (this.activeInput) {
    this.validateValue(this.activeInput);

    this.activeInput.classList.remove('numeric-input-active');

    this.activeInput.dispatchEvent(
      new Event('change', { bubbles: true })
    );
  }

  this.keyboard.classList.add('hidden');
  this.activeInput = null;
}


insertDigit(digit) {
  const input = this.activeInput;
  if (!input) return;

  if (this.replaceOnNextDigit) {
    input.value = digit;
    input.setSelectionRange(1, 1);
    this.replaceOnNextDigit = false;
  } else {
    const start = input.selectionStart;
    const end = input.selectionEnd;

    input.value =
      input.value.slice(0, start) +
      digit +
      input.value.slice(end);

    input.setSelectionRange(start + 1, start + 1);
  }

  this.notifyInput(input);
}


deleteDigit() {
  const input = this.activeInput;
  if (!input) return;

  if (this.replaceOnNextDigit) {
    input.value = '';
    input.setSelectionRange(0, 0);
    this.replaceOnNextDigit = false;
  } else {
    let start = input.selectionStart;
    let end = input.selectionEnd;

    // Si rien n'est sélectionné, efface le chiffre précédent
    if (start === end && start > 0) {
      start--;
    }

    input.value =
      input.value.slice(0, start) +
      input.value.slice(end);

    input.setSelectionRange(start, start);
  }

  this.notifyInput(input);
}


  startRepeat(button) {
    this.stopRepeat();

    this.activeButton = button;
    this.adjustValue(button.dataset.action);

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

    // Adresse DMX : recherche d'une adresse libre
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

    // Univers : recherche d'un univers disposant de place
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

    // Nombre de projecteurs et nombre de canaux
    const min = parseInt(input.getAttribute('min'), 10) || 1;
    const max = parseInt(input.getAttribute('max'), 10) || 512;

    let next = increment ? current + 1 : current - 1;
    next = Math.max(min, Math.min(max, next));

    input.value = next;
    this.notifyInput(input);
  }

  validateValue(input) {
    const min = parseInt(input.getAttribute('min'), 10) || 1;
    const max = parseInt(input.getAttribute('max'), 10) || 512;

    let value = parseInt(input.value, 10);

    if (isNaN(value)) value = min;

    input.value = Math.max(min, Math.min(max, value));
    this.notifyInput(input);
  }

  notifyInput(input) {
    if (!input) return;

    input.dispatchEvent(
      new Event('input', { bubbles: true })
    );

    this.patcher.updateAddressHint();
  }
}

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

    // Gestion des touches numériques et des actions simples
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

    // Gestion de + et − : pression immédiate puis répétition
    this.keyboard.querySelectorAll(
      '[data-action="increment"], [data-action="decrement"]'
    ).forEach(button => {
      button.addEventListener('pointerdown', e => {
        e.preventDefault();
        this.startRepeat(button);
      });

      button.addEventListener('contextmenu', e => e.preventDefault());
    });

    // Arrêt de la répétition lorsque le doigt ou la souris est relâché
    window.addEventListener('pointerup', () => this.stopRepeat());
    window.addEventListener('pointercancel', () => this.stopRepeat());
    window.addEventListener('blur', () => this.stopRepeat());
  }

  show(input) {
    this.stopRepeat();
    this.activeInput = input;
    this.replaceOnNextDigit = true;
    this.keyboard.classList.remove('hidden');
  }

  hide() {
    this.stopRepeat();

    if (this.activeInput) {
      this.validateValue(this.activeInput);
      this.activeInput.dispatchEvent(
        new Event('change', { bubbles: true })
      );
    }

    this.keyboard.classList.add('hidden');
    this.activeInput = null;
  }

  insertDigit(digit) {
    const input = this.activeInput;
    if (!input) return;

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

    if (this.replaceOnNextDigit) {
      input.value = '';
      this.replaceOnNextDigit = false;
    } else {
      input.value = input.value.slice(0, -1);
    }

    this.notifyInput(input);
  }

  startRepeat(button) {
    this.stopRepeat();

    this.activeButton = button;
    this.adjustValue(button.dataset.action);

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

    // Adresse DMX : recherche d'une adresse libre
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

    // Univers : recherche d'un univers disposant de place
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

    // Nombre de projecteurs et nombre de canaux
    const min = parseInt(input.getAttribute('min'), 10) || 1;
    const max = parseInt(input.getAttribute('max'), 10) || 512;

    let next = increment ? current + 1 : current - 1;
    next = Math.max(min, Math.min(max, next));

    input.value = next;
    this.notifyInput(input);
  }

  validateValue(input) {
    const min = parseInt(input.getAttribute('min'), 10) || 1;
    const max = parseInt(input.getAttribute('max'), 10) || 512;

    let value = parseInt(input.value, 10);

    if (isNaN(value)) value = min;

    input.value = Math.max(min, Math.min(max, value));
    this.notifyInput(input);
  }

  notifyInput(input) {
    if (!input) return;

    input.dispatchEvent(
      new Event('input', { bubbles: true })
    );

    this.patcher.updateAddressHint();
  }
}
