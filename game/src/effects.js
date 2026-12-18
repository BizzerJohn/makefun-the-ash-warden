// The Ash Warden — table effects: floating damage numbers, ember bursts,
// turn banners and screen shake. All DOM/CSS, layered over the table and
// removed when their animation ends.

export function stagePoint(element, stage) {
  const box = element.getBoundingClientRect();
  const stageBox = stage.getBoundingClientRect();
  const scale = stageBox.width / 1280;
  return {
    x: (box.left + box.width / 2 - stageBox.left) / scale,
    y: (box.top + box.height / 2 - stageBox.top) / scale,
  };
}

export function floatText(layer, x, y, text, className = '') {
  const el = document.createElement('div');
  el.className = `float-text ${className}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
  setTimeout(() => el.remove(), 1600);
}

export function emberBurst(layer, x, y, color = '#ffb347', count = 16) {
  for (let i = 0; i < count; i += 1) {
    const spark = document.createElement('div');
    spark.className = 'spark';
    const angle = Math.random() * Math.PI * 2;
    const distance = 34 + Math.random() * 78;
    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    spark.style.background = color;
    spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    spark.style.setProperty('--dy', `${Math.sin(angle) * distance - 26}px`);
    spark.style.animationDelay = `${Math.random() * 0.08}s`;
    layer.appendChild(spark);
    spark.addEventListener('animationend', () => spark.remove());
    setTimeout(() => spark.remove(), 1300);
  }
}

export function showBanner(layer, text, className = '') {
  const banner = document.createElement('div');
  banner.className = `turn-banner ${className}`;
  banner.textContent = text;
  layer.appendChild(banner);
  banner.addEventListener('animationend', () => banner.remove());
  setTimeout(() => banner.remove(), 1900);
}

export function shakeStage(stage, strength = 1) {
  stage.classList.remove('shake');
  stage.style.setProperty('--shake', `${5 * strength}px`);
  // Restart the animation even if a shake is already running.
  void stage.offsetWidth;
  stage.classList.add('shake');
  setTimeout(() => stage.classList.remove('shake'), 420);
}

// A slow rain of embers for the title and victory screens.
export function ambientEmbers(layer, count = 26) {
  layer.innerHTML = '';
  for (let i = 0; i < count; i += 1) {
    const ember = document.createElement('div');
    ember.className = 'ambient-ember';
    ember.style.left = `${Math.random() * 100}%`;
    ember.style.animationDuration = `${6 + Math.random() * 8}s`;
    ember.style.animationDelay = `${-Math.random() * 10}s`;
    ember.style.setProperty('--drift', `${(Math.random() - 0.5) * 90}px`);
    const size = 2 + Math.random() * 4;
    ember.style.width = `${size}px`;
    ember.style.height = `${size}px`;
    layer.appendChild(ember);
  }
}
