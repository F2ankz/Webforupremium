// Interactive Hero Visual Switcher
document.querySelectorAll('[data-hero-switcher]').forEach(stage => {
  const buttons = [...stage.querySelectorAll('[data-hero-switch]')];
  const slides = [...stage.querySelectorAll('[data-hero-slide]')];
  function activate(id) {
    buttons.forEach(btn => {
      const on = btn.dataset.heroSwitch === id;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    slides.forEach(slide => {
      const on = slide.dataset.heroSlide === id;
      slide.hidden = !on;
      slide.classList.toggle('is-active', on);
    });
  }
  buttons.forEach(btn => btn.addEventListener('click', () => activate(btn.dataset.heroSwitch)));
});

function addSnow(hero) {
  const snow = document.createElement('div');
  snow.className = 'holiday-snow';
  snow.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 60; i++) {
    const flake = document.createElement('span');
    const depth = Math.random();
    const duration = 19 - depth * 9;
    flake.style.left = Math.random() * 100 + '%';
    flake.style.width = 2 + depth * 3 + 'px';
    flake.style.opacity = 0.35 + depth * 0.55;
    flake.style.setProperty('--drift', (Math.random() - 0.5) * 60 + 'px');
    flake.style.animationDuration = duration + 's';
    flake.style.animationDelay = -Math.random() * duration + 's';
    snow.append(flake);
  }

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'snow-toggle';
  const thai = document.documentElement.lang === 'th';
  let paused = false;
  let inView = false;
  function syncSnow() {
    snow.classList.toggle('falling', inView && !document.hidden && !paused);
    toggle.classList.toggle('paused', paused);
    toggle.title = paused ? (thai ? 'เปิดหิมะตก' : 'Resume snowfall') : (thai ? 'หยุดหิมะตก' : 'Pause snowfall');
    toggle.setAttribute('aria-label', toggle.title);
  }
  toggle.addEventListener('click', () => {
    paused = !paused;
    syncSnow();
  });
  document.addEventListener('visibilitychange', syncSnow);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    syncSnow();
  }).observe(hero);
  syncSnow();
  hero.append(snow, toggle);
}

const holidayHero = document.querySelector('.holiday');
if (holidayHero && 'IntersectionObserver' in window && CSS.supports('height', '1cqh')) {
  addSnow(holidayHero);
}
