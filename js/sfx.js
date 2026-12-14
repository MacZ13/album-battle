/* Petits sons d'interface : survol (souris) et clic (souris + tactile).
   Bouton 🔊/🔇 en haut pour les couper, choix mémorisé sur l'appareil. */
(() => {
  const KEY = 'ab_sfx';
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch { }
  let ctx = null, lastHover = null, lastT = 0;

  // Le navigateur n'autorise le son qu'après un premier geste (clic / toucher)
  function audio() {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume().catch(() => { });
    return ctx;
  }
  function tone(f1, f2, len, vol, type = 'sine', delay = 0) {
    const a = ctx; if (!a || a.state !== 'running') return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + len + 0.02);
  }
  const S = {
    hover: () => tone(1250, 1450, 0.045, 0.035),
    pop: () => tone(520, 860, 0.075, 0.09, 'triangle'),
    pick: () => { tone(660, 700, 0.09, 0.08, 'triangle'); tone(990, 1040, 0.12, 0.07, 'triangle', 0.07); },
    off: () => tone(500, 300, 0.09, 0.06, 'triangle')
  };

  const BIG = '.mode,.cat,.alb,.pl,.opt,.vbtn,.hbtn,.slot,#artists button,.tabs button';
  const ANY = 'button,a.btn,summary,select,.cat,.alb,.pl,.opt,.slot';

  // Survol : uniquement à la souris, sur les grandes cartes et choix
  document.addEventListener('pointerover', e => {
    if (!on || e.pointerType !== 'mouse' || !ctx) return;
    const el = e.target.closest?.(BIG);
    if (!el || el === lastHover || el.disabled) return;
    lastHover = el;
    const now = performance.now(); if (now - lastT < 60) return; lastT = now;
    S.hover();
  }, { passive: true });
  document.addEventListener('pointerout', e => { if (lastHover && !lastHover.contains(e.relatedTarget)) lastHover = null; }, { passive: true });

  // Clic : à la souris dès l'appui ; au doigt seulement sur un vrai toucher
  // (pas quand on glisse pour faire défiler la page)
  let lastType = 'mouse';
  document.addEventListener('pointerdown', e => { lastType = e.pointerType || 'mouse'; if (lastType === 'mouse') press(e); }, { passive: true });
  document.addEventListener('click', e => { if (lastType !== 'mouse' && e.isTrusted && e.detail !== 0) press(e); });
  function press(e) {
    if (!on) return;
    const el = e.target.closest?.(ANY);
    if (!el || el.disabled || el.id === 'sfxBtn' || el.id === 'leo') { audio(); return; }
    if (!audio()) return;
    const play = () => (el.matches(BIG) ? S.pick : S.pop)();
    ctx.state === 'running' ? play() : ctx.resume().then(play).catch(() => { });
  }

  function render() {
    const b = document.getElementById('sfxBtn'); if (!b) return;
    b.textContent = on ? '🔊' : '🔇';
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Couper les sons des boutons' : 'Activer les sons des boutons');
    b.title = b.getAttribute('aria-label');
  }
  function init() {
    const b = document.getElementById('sfxBtn');
    b?.addEventListener('click', () => {
      on = !on;
      try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { }
      render();
      if (audio()) (on ? S.pick : S.off)();
    });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
