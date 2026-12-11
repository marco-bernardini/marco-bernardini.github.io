(() => {
  'use strict';
  const object = document.getElementById('joyce');
  const position = document.getElementById('dog-position');
  const facing = document.getElementById('dog-facing');
  const follow = document.getElementById('follow');
  const pause = document.getElementById('pause');
  const state = document.getElementById('state');
  const hint = document.getElementById('hint');
  const motions = [...document.querySelectorAll('[data-motion]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const names = { idle: 'Resting', run: 'Running', jump: 'Jumping', bow: 'Play bow' };
  let svg, motion = 'run', timer, paused = false, frame = 0, last = 0, clicks = 0;
  let x = 30, y = 120, targetX = x, targetY = y;
  const clamp = (n, low, high) => Math.max(low, Math.min(n, Math.max(low, high)));

  function renderState() {
    state.textContent = reduced.matches ? 'Reduced motion · still portrait' : paused ? 'Paused' : names[motion];
    motions.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.motion === motion)));
    pause.setAttribute('aria-pressed', String(paused));
    pause.textContent = paused ? 'Resume' : 'Pause';
    if (svg) { svg.dataset.motion = motion; svg.dataset.paused = String(paused || document.hidden); }
  }
  function setMotion(next) {
    clearTimeout(timer);
    motion = next;
    // Restart one-shot animations, including repeated clicks of the same button.
    if (svg) { svg.dataset.motion = ''; void svg.getBoundingClientRect(); }
    renderState();
    if (next === 'jump' || next === 'bow') {
      // Track active time; browsers differ in reporting animations inside SVGs.
      let remaining = next === 'jump' ? 950 : 1500;
      let previous = performance.now();
      const finish = () => {
        const now = performance.now();
        if (!paused && !document.hidden) remaining -= now - previous;
        previous = now;
        if (remaining > 0) { timer = setTimeout(finish, 50); return; }
        setMotion('idle');
      };
      timer = setTimeout(finish, 50);
    }
  }
  function stopLoop() { cancelAnimationFrame(frame); frame = 0; last = 0; }
  function tick(now) {
    frame = 0;
    if (!follow.checked || paused || document.hidden || reduced.matches) return;
    const dt = Math.min((now - (last || now)) / 1000, .04); last = now;
    const dx = targetX - x, dy = targetY - y, distance = Math.hypot(dx, dy);
    const step = Math.min(distance, 420 * dt);
    if (distance > 1) {
      x += dx / distance * step; y += dy / distance * step;
      if (Math.abs(dx) > 2) facing.style.transform = dx > 0 ? '' : 'scaleX(-1)';
    }
    position.style.transform = `translate3d(${x}px,${y}px,0)`;
    if (motion !== 'jump' && motion !== 'bow') {
      const next = distance > 8 ? 'run' : 'idle';
      if (next !== motion) setMotion(next);
    }
    if (distance > 1 || motion === 'jump' || motion === 'bow') frame = requestAnimationFrame(tick);
    else last = 0;
  }
  function wake() { if (!frame && follow.checked && !paused && !reduced.matches && !document.hidden) frame = requestAnimationFrame(tick); }
  function setTarget(clientX, clientY) {
    // Leave a gap between the dog's nose and the cursor, in either direction.
    targetX = clamp(clientX - (clientX > x + 75 ? 167 : -17), 0, innerWidth - 150);
    targetY = clamp(clientY - 86, 0, innerHeight - 125);
    wake();
  }
  function setFollow(enabled, remember = true) {
    follow.checked = enabled && !reduced.matches;
    if (follow.checked) {
      const bounds = position.getBoundingClientRect();
      x = targetX = clamp(bounds.left, 0, innerWidth - 150);
      y = targetY = clamp(bounds.top, 0, innerHeight - 125);
      document.body.classList.add('following');
      position.style.transform = `translate3d(${x}px,${y}px,0)`;
      setMotion('idle');
    } else {
      document.body.classList.remove('following');
      position.style.transform = ''; facing.style.transform = ''; stopLoop();
    }
    if (remember) { try { localStorage.setItem('joyce-follow', String(follow.checked)); } catch {} }
  }
  motions.forEach(button => button.addEventListener('click', () => { setMotion(button.dataset.motion); wake(); }));
  pause.addEventListener('click', () => { paused = !paused; renderState(); if (paused) stopLoop(); else wake(); });
  follow.addEventListener('change', () => setFollow(follow.checked));
  document.addEventListener('pointermove', event => { if (follow.checked && event.pointerType !== 'touch') setTarget(event.clientX, event.clientY); });
  document.addEventListener('click', event => {
    if (!follow.checked || event.target.closest('a,button,input,label,select,textarea') || event.detail === 0) return;
    setTarget(event.clientX, event.clientY); setMotion(clicks++ % 2 ? 'bow' : 'jump'); wake();
  });
  document.addEventListener('visibilitychange', () => { renderState(); if (document.hidden) stopLoop(); else wake(); });
  addEventListener('resize', () => { x = clamp(x, 0, innerWidth - 150); y = clamp(y, 0, innerHeight - 125); targetX = clamp(targetX, 0, innerWidth - 150); targetY = clamp(targetY, 0, innerHeight - 125); wake(); });
  function applyReducedMotion() {
    follow.disabled = pause.disabled = reduced.matches;
    if (reduced.matches) { setFollow(false, false); setMotion('idle'); }
    hint.textContent = reduced.matches ? 'Your reduced-motion preference is enabled, so Joyce stays still.' : 'Try the movements above, or let him follow you. Click empty space to make him jump; the next click gets a play bow.';
    renderState();
  }
  reduced.addEventListener('change', applyReducedMotion);
  function loaded() {
    if (svg) return;
    svg = object.contentDocument?.documentElement;
    if (!svg || svg.tagName.toLowerCase() !== 'svg') { svg = null; return; }
    applyReducedMotion();
    try { if (localStorage.getItem('joyce-follow') === 'true') setFollow(true, false); } catch {}
    renderState();
  }
  object.addEventListener('load', loaded);
  object.addEventListener('error', () => { document.getElementById('error').hidden = false; });
  loaded();
})();
