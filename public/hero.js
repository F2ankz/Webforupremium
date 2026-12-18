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
